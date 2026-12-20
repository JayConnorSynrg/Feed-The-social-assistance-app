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

import { checkLocalTime } from '@/lib/event-time'
import { assertNever, memberEventWhen, type FeedItem, type PostType } from './post-model'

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

/**
 * The instant (ms) an event row leaves Coming up, or null when it has no readable time (it stays).
 * The rule, for every viewer in every zone:
 *  - a member event's times are wall clock AT THE VENUE ("2026-11-05T14:00" in its time_zone); they
 *    become instants through memberEventWhen + checkLocalTime, the same conversion its card shows;
 *  - it leaves at its end; with no end (or an end not after the start) it leaves at its start;
 *  - a legacy member event with no time_zone has no venue zone to read, so its wall clock is read in
 *    the viewer's zone (the card shows it "as entered", labelled local time);
 *  - a community event (ranked feed) carries real instants (timestamptz).
 */
export function digestBoundaryOf(item: FeedItem): number | null {
  let iso: string
  if (item.kind === 'event') {
    iso = item.event.endsAt || item.event.startsAt
  } else {
    const meta = item.post.eventMeta
    if (item.post.postType !== 'event_post' || !meta) return null
    const when = memberEventWhen(meta, checkLocalTime)
    iso = when.kind === 'zoned' ? (when.endIso ?? when.startIso) : (when.end ?? when.start)
  }
  const t = Date.parse(iso)
  return Number.isNaN(t) ? null : t
}

/** The group of one feed row at `now`: an event is Coming up strictly before its boundary instant. */
export function digestGroupOf(item: FeedItem, now: number): DigestGroup {
  const boundary = digestBoundaryOf(item)
  const ahead = boundary == null || now < boundary
  if (item.kind === 'event') return ahead ? 'coming_up' : 'updates'
  return digestGroupForPostType(item.post.postType, ahead)
}

/** The next instant after `now` at which some row changes group (for one timer), or null. */
export function nextDigestBoundary(items: readonly FeedItem[], now: number): number | null {
  let next: number | null = null
  for (const item of items) {
    const b = digestBoundaryOf(item)
    if (b != null && b > now && (next == null || b < next)) next = b
  }
  return next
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
