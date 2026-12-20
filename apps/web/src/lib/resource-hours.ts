// apps/web/src/lib/resource-hours.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// Reads resources.hours_of_operation into a seven-day schedule and an open/closed answer.
// Live shapes (read 2026-12-19): {monday..sunday: "8:00 AM - 5:00 PM" | "Closed" | "24 hours"},
// {raw: "Mo-Th 05:00-20:00; Fr-Sa 05:00-21:00"} (OSM opening_hours) and {weekly_hours: "3120"}.
// weekly_hours is a total, not a schedule, so it (and anything unreadable) gives null: no hours
// block and no Open/Closed badge. Despite its key, weekly_hours holds the IMLS Public Libraries
// Survey outlet HOURS field — public-service hours per YEAR (supabase/functions/imls-sync/index.ts
// copies the outlet CSV's HOURS column; 1508 is about 29 a week). approxWeeklyHours turns it into
// a rounded weekly figure for an "About N hours a week" line, never a schedule.

/** 0 = Monday … 6 = Sunday. A day is closed, open all day, a list of [open, close) minute ranges, or unknown. */
export type DayHours = 'closed' | 'all_day' | Array<[number, number]> | null
export type WeekSchedule = DayHours[]

const DAY_KEYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
const OSM_DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

function parseClock12(s: string): number | null {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i.exec(s.trim())
  if (!m) return null
  const h = Number(m[1]) % 12 + (m[3].toUpperCase() === 'PM' ? 12 : 0)
  return h * 60 + Number(m[2] ?? 0)
}

function parseClock24(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim())
  return m && Number(m[1]) <= 24 ? Number(m[1]) * 60 + Number(m[2]) : null
}

function parseDayValue(v: unknown): DayHours | undefined {
  if (typeof v !== 'string') return undefined
  const t = v.trim().toLowerCase()
  if (t === 'closed') return 'closed'
  if (t === '24 hours' || t === 'open 24 hours') return 'all_day'
  const ranges: Array<[number, number]> = []
  for (const part of v.split(',')) {
    const [a, b] = part.split(/\s*[-–]\s*/)
    const open = a ? parseClock12(a) : null
    const close = b ? parseClock12(b) : null
    if (open == null || close == null) return undefined
    ranges.push([open, close])
  }
  return ranges.length ? ranges : undefined
}

function parseOsm(raw: string): WeekSchedule | null {
  const week: WeekSchedule = Array(7).fill('closed')
  // Rules split on ';' and on ', ' before a day token ("Tu 15:00-17:00, Th 17:00-19:00").
  const rules = raw.split(/;\s*|,\s*(?=(?:Mo|Tu|We|Th|Fr|Sa|Su)\b)/).map((r) => r.trim()).filter(Boolean)
  if (!rules.length) return null
  for (const rule of rules) {
    const m = /^([A-Za-z,-]+)\s+(.+)$/.exec(rule)
    if (!m) return null
    const days = new Set<number>()
    for (const span of m[1].split(',')) {
      const [a, b] = span.split('-').map((d) => OSM_DAYS.indexOf(d))
      if (a < 0 || (b !== undefined && b < 0)) return null
      for (let d = a; ; d = (d + 1) % 7) { days.add(d); if (b === undefined || d === b) break }
    }
    let value: DayHours
    if (/^(off|closed)$/i.test(m[2])) value = 'closed'
    else if (m[2] === '00:00-24:00') value = 'all_day'
    else {
      const ranges: Array<[number, number]> = []
      for (const r of m[2].split(',')) {
        const [a, b] = r.split('-')
        const open = parseClock24(a ?? ''), close = parseClock24(b ?? '')
        if (open == null || close == null) return null
        ranges.push([open, close])
      }
      value = ranges
    }
    for (const d of days) week[d] = value
  }
  return week
}

/** A seven-day schedule (Monday first), or null when the row carries no readable schedule. */
export function parseHours(hours: unknown): WeekSchedule | null {
  if (!hours || typeof hours !== 'object' || Array.isArray(hours)) return null
  const h = hours as Record<string, unknown>
  if (typeof h.raw === 'string') return parseOsm(h.raw)
  const week = DAY_KEYS.map((k) => parseDayValue(h[k]))
  if (week.every((d) => d === undefined)) return null
  return week.map((d) => d ?? null)
}

/** Monday-first index of a date's weekday. */
export function mondayIndex(now: Date): number {
  return (now.getDay() + 6) % 7
}

/** 'open' / 'closed' right now, or null when today's hours are unknown. Overnight ranges (close ≤ open) run past midnight. */
export function openStatus(week: WeekSchedule | null, now: Date): 'open' | 'closed' | null {
  if (!week) return null
  const today = mondayIndex(now)
  const minute = now.getHours() * 60 + now.getMinutes()
  const inRange = (d: DayHours, t: number, spill: boolean) =>
    Array.isArray(d) && d.some(([o, c]) => (spill ? c <= o && t < c : c > o ? t >= o && t < c : t >= o))
  const yesterday = week[(today + 6) % 7]
  if (inRange(yesterday, minute, true)) return 'open'
  const d = week[today]
  if (d === null) return null
  if (d === 'all_day') return 'open'
  if (d === 'closed') return 'closed'
  return inRange(d, minute, false) ? 'open' : 'closed'
}

/** "8:00 AM" style time in the viewer's locale. */
export function formatMinute(minute: number, locale: string): string {
  const d = new Date(Date.UTC(2024, 0, 1, Math.floor(minute / 60) % 24, minute % 60))
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(d)
}

/** Weekday name (Monday-first index) in the viewer's locale. */
export function weekdayName(index: number, locale: string): string {
  // 2024-01-01 was a Monday.
  return new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + index)))
}

/** IMLS annual public-service hours ({weekly_hours: "1508"}) → about how many hours a week (rounded),
 *  or null when absent, non-numeric, the survey's negative missing-value codes, or outside 1..168. */
export function approxWeeklyHours(hours: unknown): number | null {
  if (!hours || typeof hours !== 'object') return null
  const raw = (hours as { weekly_hours?: unknown }).weekly_hours
  const annual = typeof raw === 'number' ? raw : typeof raw === 'string' && /^\s*\d+(\.\d+)?\s*$/.test(raw) ? Number(raw) : NaN
  if (!Number.isFinite(annual) || annual <= 0) return null
  const weekly = Math.round(annual / 52)
  return weekly >= 1 && weekly <= 168 ? weekly : null
}
