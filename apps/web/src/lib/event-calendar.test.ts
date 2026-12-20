// apps/web/src/lib/event-calendar.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The Events Calendar shows a date if and only if event_feed_next's per-date rule would (through
// event-feed-window's dateListed — no second copy of the rule), by venue day, a cancelled-but-
// listed date as cancelled; and its dates come from ONE event_occurrences read for all events.

import { describe, it, expect } from 'vitest'
import { buildCalendarDays, loadCalendarOccurrences, stripDays, type CalendarOccurrenceRow } from './event-calendar'
import { dateListed } from './event-feed-window'
import type { EventCardItem } from '@/components/feed/post-model'

const NY = 'America/New_York'
const NOW = Date.parse('2026-12-20T05:00:00Z') // 00:00 EST Dec 20
const base = (eventId: string, announce = 7): [EventCardItem, CalendarOccurrenceRow['event']] => [
  {
    occurrenceId: `${eventId}-shown`, eventId, orgId: 'o', title: eventId, eventType: 'distribution', orgName: null,
    startsAt: '2026-12-20T14:00:00Z', endsAt: '2026-12-20T19:00:00Z', timeZone: NY, locationName: null, city: null,
    state: null, status: 'upcoming', requiresRegistration: false, capacity: null, notes: null,
    recurrence: { frequency: 'weekly' } as unknown as EventCardItem['recurrence'], isExtraDate: false,
    cancelledStartsAt: null, cancelledShown: null,
  },
  { time_zone: NY, announce_days_before: announce },
]
const row = (id: string, eventId: string, starts: string, ev: CalendarOccurrenceRow['event'], over: Partial<CalendarOccurrenceRow> = {}): CalendarOccurrenceRow => ({
  id, event_id: eventId, starts_at: starts, ends_at: new Date(Date.parse(starts) + 5 * 3600_000).toISOString(),
  status: 'upcoming', cancel_reason: null, source: 'rule', notes: null, capacity: null, event: ev, ...over,
})

describe('buildCalendarDays', () => {
  const [a, aEv] = base('a')
  const [b, bEv] = base('b', 0)
  const rows = [
    row('a20', 'a', '2026-12-20T14:00:00Z', aEv),
    row('a27', 'a', '2026-12-27T14:00:00Z', aEv), // announced Dec 20 00:00 (27 − 7)
    row('a03', 'a', '2027-01-03T14:00:00Z', aEv), // not yet (announced Dec 27)
    row('a22', 'a', '2026-12-22T14:00:00Z', aEv, { status: 'cancelled', cancel_reason: 'admin' }),
    row('a23', 'a', '2026-12-23T14:00:00Z', aEv, { status: 'cancelled', cancel_reason: 'retired' }),
    row('a24', 'a', '2026-12-24T14:00:00Z', aEv, { source: 'manual', notes: 'Extra', capacity: 9 }),
    row('b21', 'b', '2026-12-21T14:00:00Z', bEv), // lead 0: not until Dec 21
    row('b20', 'b', '2026-12-20T04:00:00Z', bEv, { ends_at: '2026-12-20T04:59:59Z' }), // ended
    row('x20', 'gone', '2026-12-20T15:00:00Z', aEv), // not a listed event
  ]
  const days = buildCalendarDays([a, b], rows, NOW)

  it('a date shows if and only if dateListed accepts it, for a listed event', () => {
    const shown = new Set(days.flatMap((d) => d.items.map((i) => i.occurrenceId)))
    for (const r of rows) {
      const listed = (r.event_id === 'a' || r.event_id === 'b') && dateListed(r.event!, r, new Date(NOW))
      expect(shown.has(r.id), r.id).toBe(listed)
    }
    expect([...shown].sort()).toEqual(['a20', 'a22', 'a24', 'a27'])
  })
  it('by venue day, in date order; each date is its own card (its id, times, notes, extra-date mark)', () => {
    expect(days.map((d) => d.day)).toEqual(['2026-12-20', '2026-12-22', '2026-12-24', '2026-12-27'])
    const extra = days[2].items[0]
    expect(extra).toMatchObject({ occurrenceId: 'a24', startsAt: '2026-12-24T14:00:00.000Z'.replace('.000', ''), notes: 'Extra', capacity: 9, isExtraDate: true })
  })
  it('an admin-cancelled date is listed as cancelled, with no check-in', () => {
    expect(days[1].items[0]).toMatchObject({ occurrenceId: 'a22', status: 'cancelled', cancelledShown: 'none', cancelledStartsAt: '2026-12-22T14:00:00Z' })
  })
  it('the strip runs from today through the last listed day', () => {
    const s = stripDays('2026-12-20', days)
    expect(s[0]).toBe('2026-12-20')
    expect(s.at(-1)).toBe('2026-12-27')
    expect(s).toHaveLength(8)
  })
})

describe('loadCalendarOccurrences', () => {
  it('one read for every event (event_id in …), not ended, inside the 32-day scan', async () => {
    const calls: Array<[string, unknown[]]> = []
    const chain: Record<string, unknown> = {}
    for (const m of ['select', 'in', 'gte', 'lte', 'order', 'limit', 'abortSignal']) {
      chain[m] = (...args: unknown[]) => {
        calls.push([m, args])
        return chain
      }
    }
    chain.then = (res: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(res)
    const from: string[] = []
    const supabase = { from: (t: string) => (from.push(t), chain) } as never
    await loadCalendarOccurrences(supabase, ['a', 'b', 'a'], NOW, 1000)
    expect(from).toEqual(['event_occurrences'])
    expect(calls.find(([m]) => m === 'in')![1]).toEqual(['event_id', ['a', 'b']])
    expect(calls.find(([m]) => m === 'gte')![1]).toEqual(['ends_at', new Date(NOW).toISOString()])
    expect(calls.find(([m]) => m === 'lte')![1]).toEqual(['starts_at', new Date(NOW + 32 * 86_400_000).toISOString()])
    expect(calls.find(([m]) => m === 'limit')![1]).toEqual([1000])
    expect(String(calls.find(([m]) => m === 'select')![1][0])).toMatch(/cancel_reason.*announce_days_before/)
  })
})
