// apps/web/src/lib/nearest-resources.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// Nearest-first with the existing resources_in_bounds RPC (ORDER BY name LIMIT max_results, no
// distance order). A box of half-width r around the origin contains every resource within r of it,
// so when the box returns fewer than max_results rows the answer is complete inside that radius:
// sorting by distance and keeping rows within r is the exact nearest-first list. A full box (the
// alphabetical cut-off hit) is retried at half the radius. No DB change is needed.

export interface Origin { lng: number; lat: number }
export interface Box { west: number; south: number; east: number; north: number }

const KM_PER_DEG_LAT = 111.32

export function haversineKm(a: Origin, b: Origin): number {
  const rad = Math.PI / 180
  const dLat = (b.lat - a.lat) * rad
  const dLng = (b.lng - a.lng) * rad
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
  return 2 * 6371 * Math.asin(Math.sqrt(h))
}

/** Box whose inscribed circle (radius km) is fully covered. */
export function boxAround(o: Origin, km: number): Box {
  const dLat = km / KM_PER_DEG_LAT
  const dLng = km / (KM_PER_DEG_LAT * Math.max(0.01, Math.cos((o.lat * Math.PI) / 180)))
  return { west: o.lng - dLng, south: o.lat - dLat, east: o.lng + dLng, north: o.lat + dLat }
}

/** Rows within `radiusKm` of the origin, nearest first, each with its distance. */
export function nearestFirst<T extends { latitude: number; longitude: number }>(
  rows: T[],
  origin: Origin,
  radiusKm: number
): Array<T & { distanceKm: number }> {
  return rows
    .filter((r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude))
    .map((r) => ({ ...r, distanceKm: haversineKm(origin, { lng: r.longitude, lat: r.latitude }) }))
    .filter((r) => r.distanceKm <= radiusKm)
    .sort((a, b) => a.distanceKm - b.distanceKm)
}

/**
 * Exact nearest-first list: start at `radiusKm`, halve while the RPC returns a full page (the
 * alphabetical cut-off), at most `maxSteps` fetches.
 */
export async function fetchNearest<T extends { latitude: number; longitude: number }>(
  fetchBox: (box: Box, limit: number) => Promise<T[]>,
  origin: Origin,
  { radiusKm = 40, limit = 200, maxSteps = 5 } = {}
): Promise<{ rows: Array<T & { distanceKm: number }>; radiusKm: number }> {
  let r = radiusKm
  for (let step = 0; ; step++) {
    const rows = await fetchBox(boxAround(origin, r), limit)
    if (rows.length < limit || step === maxSteps - 1) return { rows: nearestFirst(rows, origin, r), radiusKm: r }
    r /= 2
  }
}
