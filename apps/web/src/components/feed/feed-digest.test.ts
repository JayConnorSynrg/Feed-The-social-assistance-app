// apps/web/src/components/feed/feed-digest.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The today digest (variant C): every post_type lands in exactly one group, the feed's order holds
// inside each group, and a realtime insert / update / delete changes only the group it belongs to.

import { describe, it, expect, afterEach } from 'vitest'
import { POST_TYPE_VALUES, type FeedItem, type Post, type PostType, type EventFeedItem } from './post-model'
import { DIGEST_GROUPS, digestBoundaryOf, digestGroupForPostType, digestGroupOf, groupFeedItems, nextDigestBoundary, type DigestGroup } from './feed-digest'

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

/** A member event exactly as production stores it: venue wall clock + the venue's zone. */
function venueEvent(id: string, meta: { starts_at: string; ends_at?: string; time_zone?: string }): FeedItem {
  const item = post(id, 'event_post', meta.starts_at)
  if (item.kind !== 'post') throw new Error('post')
  item.post.eventMeta = { startsAt: meta.starts_at, endsAt: meta.ends_at ?? null, location: null, isOnline: false, timeZone: meta.time_zone ?? null }
  return item
}

describe('Coming up ends at the venue instant, whatever the viewer\'s zone', () => {
  // Production shape (posts.metadata): ends_at "2026-11-05T14:00", time_zone "America/New_York" (EST,
  // UTC-5) -> the event ends at 19:00Z for everyone.
  const row = venueEvent('ny', { starts_at: '2026-11-05T12:00', ends_at: '2026-11-05T14:00', time_zone: 'America/New_York' })
  const END = Date.parse('2026-11-05T19:00:00Z')
  const savedTz = process.env.TZ
  afterEach(() => {
    process.env.TZ = savedTz
  })

  it.each([
    ['Europe/Berlin', -60],
    ['America/Los_Angeles', 480],
    ['Asia/Tokyo', -540],
    ['UTC', 0],
  ])('viewer in %s: moves to Updates at 19:00Z, not before', (tz, offset) => {
    process.env.TZ = tz
    // The viewer's zone is really in force (a naive Date.parse of the wall clock would follow it).
    expect(new Date(END).getTimezoneOffset()).toBe(offset)
    expect(digestBoundaryOf(row)).toBe(END)
    expect(digestGroupOf(row, END - 1)).toBe('coming_up')
    expect(digestGroupOf(row, END)).toBe('updates')
  })

  it('no end time: it stays in Coming up until its start at the venue', () => {
    const noEnd = venueEvent('ne', { starts_at: '2026-11-05T12:00', time_zone: 'America/New_York' })
    const START = Date.parse('2026-11-05T17:00:00Z')
    process.env.TZ = 'Europe/Berlin'
    expect(digestGroupOf(noEnd, START - 1)).toBe('coming_up')
    expect(digestGroupOf(noEnd, START)).toBe('updates')
    // An end that is not after the start is no end (the card ignores it too).
    const badEnd = venueEvent('be', { starts_at: '2026-11-05T12:00', ends_at: '2026-11-05T11:00', time_zone: 'America/New_York' })
    expect(digestBoundaryOf(badEnd)).toBe(START)
  })

  it('a community event (timestamptz) leaves at its end instant', () => {
    const e = event('o9', '2026-11-05T17:00:00+00:00')
    if (e.kind === 'event') e.event.endsAt = '2026-11-05T19:00:00+00:00'
    expect(digestGroupOf(e, END - 1)).toBe('coming_up')
    expect(digestGroupOf(e, END)).toBe('updates')
  })

  it('nextDigestBoundary: the soonest boundary still ahead (one timer), null when none', () => {
    const later = venueEvent('l', { starts_at: '2026-11-06T12:00', ends_at: '2026-11-06T14:00', time_zone: 'America/New_York' })
    expect(nextDigestBoundary([later, row, post('u', 'feed')], END - 60_000)).toBe(END)
    expect(nextDigestBoundary([later, row], END)).toBe(Date.parse('2026-11-06T19:00:00Z'))
    expect(nextDigestBoundary([row, post('u', 'feed')], END)).toBeNull()
  })
})

