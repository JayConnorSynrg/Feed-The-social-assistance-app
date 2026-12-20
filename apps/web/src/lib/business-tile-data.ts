// apps/web/src/lib/business-tile-data.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// What a Businesses tile shows beyond the shared list row (docs/design/mobile/sections D): the
// cover photo and the weekly hours (for "open now"). Two batched reads for the whole list — one
// business_photos read and one business_hours read, each `org_id=in.(…)` — never one per tile.
// Both tables are readable to anon. The shared list projection (fetchApprovedBusinesses, also used
// by /s pages, OG routes, moderation and the map) is left as it is.
//
// Each read has an explicit row limit; its metric row carries at_cap so a list that outgrows the
// limit shows up in app_logs.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@feed/database'
import type { BusinessHours } from './business'
import { withMetric } from './logger'

/** At most one cover per business (partial-unique index), so one row per id. */
export const TILE_PHOTOS_LIMIT_PER_ID = 1
/** Up to two intervals a day, seven days. */
export const TILE_HOURS_LIMIT_PER_ID = 14

export interface BusinessTileExtras {
  coverUrl: string | null
  hours: BusinessHours[]
}

export const NO_TILE_EXTRAS: BusinessTileExtras = { coverUrl: null, hours: [] }

/** Takes the next number from a load's request sequence and returns its setter, which applies a
 *  result only while that load is still the newest one — an older overlapping load that resolves
 *  last never overwrites a newer load's result. */
export function latestLoadSetter<T>(seq: { current: number }, apply: (value: T) => void): (value: T) => void {
  const mine = ++seq.current
  return (value) => {
    if (seq.current === mine) apply(value)
  }
}

/** Cover photo and hours for every listed business: one photos read, one hours read. A failed
 *  read leaves its part empty (its metric row records the error); the tiles still render. */
export async function fetchBusinessTileExtras(
  supabase: SupabaseClient<Database>,
  ids: readonly string[]
): Promise<Map<string, BusinessTileExtras>> {
  const out = new Map<string, BusinessTileExtras>()
  if (ids.length === 0) return out
  const entry = (id: string) => {
    let e = out.get(id)
    if (!e) out.set(id, (e = { coverUrl: null, hours: [] }))
    return e
  }

  const photosLimit = ids.length * TILE_PHOTOS_LIMIT_PER_ID
  const photosAttrs = { limit: photosLimit, at_cap: false }
  const hoursLimit = ids.length * TILE_HOURS_LIMIT_PER_ID
  const hoursAttrs = { limit: hoursLimit, at_cap: false }

  // Settled separately: a failed hours read still leaves the photos (and the reverse).
  const [photos, hours] = await Promise.allSettled([
    withMetric('business.tile.photos.load', photosAttrs, async () => {
      const { data, error } = await supabase
        .from('business_photos')
        .select('org_id, url')
        .in('org_id', [...ids])
        .eq('kind', 'cover')
        .limit(photosLimit)
      if (error) throw new Error(error.message)
      photosAttrs.at_cap = (data ?? []).length >= photosLimit
      return data ?? []
    }),
    withMetric('business.tile.hours.load', hoursAttrs, async () => {
      const { data, error } = await supabase
        .from('business_hours')
        .select('org_id, day_of_week, open_time, close_time')
        .in('org_id', [...ids])
        .order('day_of_week', { ascending: true })
        .limit(hoursLimit)
      if (error) throw new Error(error.message)
      hoursAttrs.at_cap = (data ?? []).length >= hoursLimit
      return data ?? []
    }),
  ])

  if (photos.status === 'fulfilled') for (const p of photos.value) if (p.url) entry(p.org_id).coverUrl = p.url
  if (hours.status === 'fulfilled') for (const h of hours.value) entry(h.org_id).hours.push({ day_of_week: h.day_of_week, open_time: h.open_time, close_time: h.close_time })
  return out
}
