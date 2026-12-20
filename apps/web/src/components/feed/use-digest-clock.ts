// apps/web/src/components/feed/use-digest-clock.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The today digest's clock. An event row is Coming up until its boundary instant (feed-digest.ts);
// this hook holds "now" for the grouping and sets it again with ONE timer at the next boundary still
// ahead, so an event that ends while the feed is open moves to Updates then — no polling, no remount.

import { useEffect, useState } from 'react'
import type { FeedItem } from './post-model'
import { nextDigestBoundary } from './feed-digest'

/** setTimeout's largest delay; a longer one would fire at once, so a far boundary waits in steps. */
const MAX_DELAY = 2_147_483_647

export function useDigestClock(items: readonly FeedItem[]): number {
  const [now, setNow] = useState(() => Date.now())
  const next = nextDigestBoundary(items, now)
  useEffect(() => {
    if (next == null) return
    const delay = Math.max(0, next - Date.now())
    const id = setTimeout(() => setNow(delay > MAX_DELAY ? Date.now() : Math.max(Date.now(), next)), Math.min(delay, MAX_DELAY))
    return () => clearTimeout(id)
  }, [next, now])
  return now
}
