// apps/web/src/components/feed/feed-digest.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The today digest (variant C): every post_type lands in exactly one group, the feed's order holds
// inside each group, and a realtime insert / update / delete changes only the group it belongs to.

import { describe, it, expect } from 'vitest'
import { POST_TYPE_VALUES, type FeedItem, type Post, type PostType, type EventFeedItem } from './post-model'
import { DIGEST_GROUPS, digestGroupForPostType, digestGroupOf, groupFeedItems, type DigestGroup } from './feed-digest'

const NOW = Date.parse('2026-12-19T12:00:00Z')
const LATER = '2026-12-20T12:00:00Z'
const EARLIER = '2026-12-18T12:00:00Z'

function post(id: string, postType: PostType, startsAt?: string): FeedItem {
  const p: Post = {
    id,
    author: { id: 'u', name: 'U', role: 'Community Member', harmonyScore: null, harmonyReviewsCount: 0, badgeSummary: null },
    content: '', timestamp: new Date(0), likes: 0, comments: 0, isLiked: false,
    category: 'update', resourceId: null, resourceName: null, resourceCategory: null,
    maxSeekers: null, slotsRemaining: null, postType, petitionId: null,
    isHidden: false, imageUrl: null, imageAlt: null, version: 1, editedAt: null, editCount: 0, hiddenReason: null,
    eventMeta: startsAt ? { startsAt, endsAt: null, location: null, isOnline: false, timeZone: null } : null,
    requestCategories: [],
  }
  return { kind: 'post', post: p }
}

function event(occId: string, startsAt: string): FeedItem {
  const e: EventFeedItem = {
    occurrenceId: occId, eventId: 'e-' + occId, title: 'T', eventType: 'meal', orgName: null,
    startsAt, endsAt: startsAt, timeZone: 'America/New_York',
    locationName: null, city: null, state: null, status: 'upcoming', requiresRegistration: false,
    capacity: null, notes: null, recurrence: null, isExtraDate: false, cancelledStartsAt: null, cancelledShown: null,
    score: 1, distanceBucket: 'unknown',
  }
  return { kind: 'event', event: e }
}

const ids = (items: FeedItem[]) => items.map((i) => (i.kind === 'post' ? i.post.id : i.event.occurrenceId))

describe('digest grouping (variant C)', () => {
  it('maps every post_type to one of the five groups', () => {
    const expected: Record<PostType, DigestGroup> = {
      seeker_request: 'asking',
      source_offer: 'offers',
      event_post: 'coming_up',
      poll: 'have_your_say',
      petition: 'have_your_say',
      feed: 'updates',
      resource_post: 'updates',
    }
    for (const t of POST_TYPE_VALUES) expect(digestGroupForPostType(t, true)).toBe(expected[t])
    expect(Object.keys(expected).sort()).toEqual([...POST_TYPE_VALUES].sort())
  })

  it('puts an event in Coming up while it is ahead, and a past member event in Updates', () => {
    expect(digestGroupOf(event('o1', LATER), NOW)).toBe('coming_up')
    expect(digestGroupOf(post('p1', 'event_post', LATER), NOW)).toBe('coming_up')
    expect(digestGroupOf(post('p2', 'event_post', EARLIER), NOW)).toBe('updates')
  })

  it('keeps each row exactly once, groups in digest order, the feed order inside every group', () => {
    const items = [
      post('u1', 'feed'), post('a1', 'seeker_request'), event('e1', LATER), post('o1', 'source_offer'),
      post('h1', 'poll'), post('a2', 'seeker_request'), post('u2', 'resource_post'), post('h2', 'petition'),
      post('c1', 'event_post', LATER), post('o2', 'source_offer'),
    ]
    const groups = groupFeedItems(items, NOW)
    expect(groups.map((g) => g.group)).toEqual(DIGEST_GROUPS)
    expect(groups.map((g) => ids(g.items))).toEqual([['a1', 'a2'], ['o1', 'o2'], ['e1', 'c1'], ['h1', 'h2'], ['u1', 'u2']])
    expect(groups.flatMap((g) => ids(g.items)).sort()).toEqual(ids(items).sort())
  })

  it('leaves out empty groups', () => {
    expect(groupFeedItems([post('h1', 'poll')], NOW).map((g) => g.group)).toEqual(['have_your_say'])
    expect(groupFeedItems([], NOW)).toEqual([])
  })

  it('a realtime insert, update or delete changes only its own group', () => {
    const base = [post('a1', 'seeker_request'), post('o1', 'source_offer'), post('u1', 'feed')]
    const before = groupFeedItems(base, NOW)
    const others = (gs: ReturnType<typeof groupFeedItems>, g: DigestGroup) => gs.filter((s) => s.group !== g).map((s) => ids(s.items))

    // Live insert (prepended, as the realtime path does): lands at the top of Offers only.
    const inserted = groupFeedItems([post('o2', 'source_offer'), ...base], NOW)
    expect(ids(inserted.find((g) => g.group === 'offers')!.items)).toEqual(['o2', 'o1'])
    expect(others(inserted, 'offers')).toEqual(others(before, 'offers'))

    // Update in place: same row object replaced; its group keeps its position.
    const updated = base.map((i) => (i.kind === 'post' && i.post.id === 'a1' ? { kind: 'post' as const, post: { ...i.post, content: 'x' } } : i))
    const afterUpdate = groupFeedItems(updated, NOW)
    expect((afterUpdate[0].items[0] as { post: Post }).post.content).toBe('x')
    expect(others(afterUpdate, 'asking')).toEqual(others(before, 'asking'))

    // Delete: only Updates loses its row (and disappears when empty).
    const deleted = groupFeedItems(base.filter((i) => !(i.kind === 'post' && i.post.id === 'u1')), NOW)
    expect(deleted.map((g) => g.group)).toEqual(['asking', 'offers'])
    expect(deleted.map((g) => ids(g.items))).toEqual([['a1'], ['o1']])
  })
})
