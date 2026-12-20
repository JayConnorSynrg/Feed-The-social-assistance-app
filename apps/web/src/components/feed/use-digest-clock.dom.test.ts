// @vitest-environment jsdom
// apps/web/src/components/feed/use-digest-clock.dom.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// An event that ends while the feed is open moves from Coming up to Updates at its venue end
// instant, in the same mounted tree, from one timer set for that boundary (no polling).

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, createElement as el } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { FeedItem, Post } from './post-model'
import { groupFeedItems } from './feed-digest'
import { useDigestClock } from './use-digest-clock'

const END = Date.parse('2026-11-05T19:00:00Z')

function venueEvent(id: string, endsAt: string): FeedItem {
  const p = {
    id, postType: 'event_post',
    eventMeta: { startsAt: '2026-11-05T12:00', endsAt, location: null, isOnline: false, timeZone: 'America/New_York' },
  } as unknown as Post
  return { kind: 'post', post: p }
}

function Digest({ items }: { items: FeedItem[] }) {
  const now = useDigestClock(items)
  return el('ul', null, ...groupFeedItems(items, now).map((g) => el('li', { key: g.group, 'data-group': g.group }, g.items.length)))
}

let root: Root
let host: HTMLDivElement
const groups = () => [...host.querySelectorAll('li')].map((l) => l.getAttribute('data-group'))

beforeEach(() => {
  ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'Date'] })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

describe('useDigestClock', () => {
  it('moves the event at its end instant without a remount, from one timer', () => {
    vi.setSystemTime(END - 5 * 60_000)
    const items = [venueEvent('a', '2026-11-05T14:00'), venueEvent('b', '2026-11-05T15:00')]
    act(() => root.render(el(Digest, { items })))
    const list = host.querySelector('ul')
    expect(groups()).toEqual(['coming_up'])
    expect(vi.getTimerCount()).toBe(1)
    act(() => vi.advanceTimersByTime(5 * 60_000 - 1))
    expect(groups()).toEqual(['coming_up'])
    act(() => vi.advanceTimersByTime(1))
    expect(groups()).toEqual(['coming_up', 'updates'])
    expect(host.querySelector('ul')).toBe(list) // same mounted tree
    // The next boundary (b at 20:00Z) is the only timer now.
    expect(vi.getTimerCount()).toBe(1)
    act(() => vi.advanceTimersByTime(60 * 60_000))
    expect(groups()).toEqual(['updates'])
    expect(vi.getTimerCount()).toBe(0)
  })
})
