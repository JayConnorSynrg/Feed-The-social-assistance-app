// apps/web/src/components/feed/feed-digest.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The Community Feed as a today digest (approved mobile variant C, docs/design/mobile/community):
// the loaded feed rows are shown in five groups — Neighbors asking · Offers · Coming up · Have your
// say · Updates. A row's group is a pure function of its post_type (and, for events, whether the
// event is still ahead); every post_type maps to exactly one group (assertNever makes a new type a
// compile error here). Within a group the feed's own order (ranked_feed_v2 or chronological) is kept
// exactly. The groups are derived from the feed rows on every render, so a realtime insert, update
// or delete changes the rows of the one group it belongs to and no other.

import { assertNever, type FeedItem, type PostType } from './post-model'

export const DIGEST_GROUPS = ['asking', 'offers', 'coming_up', 'have_your_say', 'updates'] as const
export type DigestGroup = (typeof DIGEST_GROUPS)[number]

/** The group a post_type belongs to; `eventAhead` only matters for a member event post. */
export function digestGroupForPostType(postType: PostType, eventAhead: boolean): DigestGroup {
  switch (postType) {
    case 'seeker_request':
      return 'asking'
    case 'source_offer':
      return 'offers'
    case 'event_post':
      return eventAhead ? 'coming_up' : 'updates'
    case 'poll':
    case 'petition':
      return 'have_your_say'
    case 'feed':
    case 'resource_post':
      return 'updates'
    default:
      return assertNever(postType)
  }
}

/** An event is ahead until it ends (or, with no end time, until it starts). */
function isAhead(startsAt: string, endsAt: string | null | undefined, now: number): boolean {
  const t = Date.parse(endsAt || startsAt)
  return Number.isNaN(t) ? true : t >= now
}

/** The group of one feed row. Community events (from the ranked feed) are always Coming up while ahead. */
export function digestGroupOf(item: FeedItem, now: number): DigestGroup {
  if (item.kind === 'event') return isAhead(item.event.startsAt, item.event.endsAt, now) ? 'coming_up' : 'updates'
  const meta = item.post.eventMeta
  return digestGroupForPostType(item.post.postType, meta ? isAhead(meta.startsAt, meta.endsAt, now) : true)
}

export interface DigestSection {
  group: DigestGroup
  items: FeedItem[]
}

/** The non-empty groups, in digest order, each holding its rows in the input order. */
export function groupFeedItems(items: readonly FeedItem[], now: number): DigestSection[] {
  const byGroup = new Map<DigestGroup, FeedItem[]>(DIGEST_GROUPS.map((g) => [g, []]))
  for (const item of items) byGroup.get(digestGroupOf(item, now))!.push(item)
  return DIGEST_GROUPS.filter((g) => byGroup.get(g)!.length > 0).map((group) => ({ group, items: byGroup.get(group)! }))
}
