// apps/web/src/lib/event-calendar.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The Events section's Calendar tab (docs/design/mobile/sections D): every date of the listed
// events that the server's visibility rule would show right now, by venue day. The rule is NOT
// restated here — each date goes through lib/event-feed-window.ts dateListed (the clause-by-clause
// mirror of event_feed_next). The dates come from ONE read of event_occurrences for all listed
// events (RLS-readable), never one per event. A date cancelled by an admin or a rule change is
// listed as cancelled (as the feed lists it), with no check-in.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@feed/database'
import { dateListed, SCAN_CAP_MS } from './event-feed-window'
import { isKnownTimeZone, venueDateKey } from './event-time'
import type { EventCardItem } from '@/components/feed/post-model'

/** The calendar read's row limit (PostgREST's max_rows): a read that returns this many rows may
 *  be missing dates, and the load logs at_cap. */
export const CALENDAR_ROW_LIMIT = 1000

export const CALENDAR_OCCURRENCE_SELECT =
  'id, event_id, starts_at, ends_at, status, cancel_reason, source, notes, capacity, event:assistance_events(time_zone, announce_days_before)'

export interface CalendarOccurrenceRow {
  id: string
  event_id: string
  starts_at: string
  ends_at: string
  status: string
  cancel_reason: string | null
  source: string | null
  notes: string | null
  capacity: number | null
  event: { time_zone: string; announce_days_before: number } | null
}

export interface CalendarDay {
  /** Venue-local date 'YYYY-MM-DD'. */
  day: string
  items: EventCardItem[]
}

/** One date of a listed event as a card: its own id, times, status, notes and capacity; a cancelled
 *  date reads "<date> cancelled" (its next date is on its own day). */
export function calendarItem(base: EventCardItem, row: CalendarOccurrenceRow): EventCardItem {
  const cancelled = row.status === 'cancelled'
  return {
    ...base,
    occurrenceId: row.id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    notes: row.notes ?? null,
    capacity: row.capacity ?? null,
    isExtraDate: base.recurrence !== null && row.source === 'manual',
    cancelledStartsAt: cancelled ? row.starts_at : null,
    cancelledShown: cancelled ? 'none' : null,
  }
}

/** The Calendar's days, in date order: the rows dateListed accepts at `nowMs`, of the listed events. */
export function buildCalendarDays(items: readonly EventCardItem[], rows: readonly CalendarOccurrenceRow[], nowMs: number): CalendarDay[] {
  const byEvent = new Map(items.map((i) => [i.eventId, i]))
  const now = new Date(nowMs)
  const listed = rows
    .filter((r) => {
      const base = byEvent.get(r.event_id)
      return base && r.event && dateListed(r.event, r, now)
    })
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const days = new Map<string, EventCardItem[]>()
  for (const r of listed) {
    const tz = r.event && isKnownTimeZone(r.event.time_zone) ? r.event.time_zone : 'UTC'
    const key = venueDateKey(r.starts_at, tz)
    const list = days.get(key) ?? []
    list.push(calendarItem(byEvent.get(r.event_id)!, r))
    days.set(key, list)
  }
  return [...days.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, dayItems]) => ({ day, items: dayItems }))
}

/** 'YYYY-MM-DD' + n days. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

/** Whole days from `from` to `to` ('YYYY-MM-DD'). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

/** The day strip: every day from today through the last listed day (today alone when none). */
export function stripDays(today: string, days: readonly CalendarDay[]): string[] {
  const last = days.length > 0 ? days[days.length - 1].day : today
  const out: string[] = []
  for (let d = today; d <= last; d = addDays(d, 1)) out.push(d)
  return out
}

/** The listed events' dates in one read (not ended, inside the scan cap). */
export async function loadCalendarOccurrences(
  supabase: SupabaseClient<Database>,
  eventIds: readonly string[],
  nowMs: number,
  timeoutMs: number,
): Promise<CalendarOccurrenceRow[]> {
  if (eventIds.length === 0) return []
  const { data, error } = await supabase
    .from('event_occurrences')
    .select(CALENDAR_OCCURRENCE_SELECT)
    .in('event_id', [...new Set(eventIds)])
    .gte('ends_at', new Date(nowMs).toISOString())
    .lte('starts_at', new Date(nowMs + SCAN_CAP_MS).toISOString())
    .order('starts_at', { ascending: true })
    .limit(CALENDAR_ROW_LIMIT)
    .abortSignal(AbortSignal.timeout(timeoutMs))
  if (error) throw error
  return (data ?? []) as unknown as CalendarOccurrenceRow[]
}
