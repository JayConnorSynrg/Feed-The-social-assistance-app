// apps/web/src/lib/nearest-resources.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// Nearest-first with the existing resources_in_bounds RPC (ORDER BY name LIMIT max_results, no
// distance order, no category argument). A box of half-width r around the origin contains every
// resource within r of it, and a box that returns fewer than max_results rows is complete. A full
// box (the alphabetical cut-off hit) is split into four quadrants, recursively, until no box is
// full; the merged rows are then the complete set inside the radius, so a category filter applied
// afterwards sees every row of that category however dense the others are. No DB change is needed.

export interface Origin { lng: number; lat: number }
export interface Box { west: number; south: number; east: number; north: number }

// Exact for the haversine sphere below (6371 km): a larger figure would draw the box inside the
// circle and drop rows near its edge.
const KM_PER_DEG_LAT = (6371 * Math.PI) / 180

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

/** Box split into four quadrants (SW, SE, NW, NE). */
export function quadrants(b: Box): Box[] {
  const mx = (b.west + b.east) / 2
  const my = (b.south + b.north) / 2
  return [
    { west: b.west, south: b.south, east: mx, north: my },
    { west: mx, south: b.south, east: b.east, north: my },
    { west: b.west, south: my, east: mx, north: b.north },
    { west: mx, south: my, east: b.east, north: b.north },
  ]
}

/**
 * Exact nearest-first list within `radiusKm`: fetch the box around the origin; a full page is split
 * into quadrants until none is full (at most `maxDepth` splits deep). Rows on a shared quadrant edge
 * are de-duplicated by id. Against production data (2026-12) the densest origin needs 13 fetches.
 */
export async function fetchNearest<T extends { id: string; latitude: number; longitude: number }>(
  fetchBox: (box: Box, limit: number) => Promise<T[]>,
  origin: Origin,
  { radiusKm = 40, limit = 200, maxDepth = 4 } = {}
): Promise<{ rows: Array<T & { distanceKm: number }>; radiusKm: number}> {
  const collect = async (box: Box, depth: number): Promise<T[]> => {
    const rows = await fetchBox(box, limit)
    if (rows.length < limit) return rows
    if (depth >= maxDepth) return rows
    return (await Promise.all(quadrants(box).map((q) => collect(q, depth + 1)))).flat()
  }
  const byId = new Map<string, T>()
  for (const r of await collect(boxAround(origin, radiusKm), 0)) byId.set(r.id, r)
  return { rows: nearestFirst([...byId.values()], origin, radiusKm), radiusKm }
}
