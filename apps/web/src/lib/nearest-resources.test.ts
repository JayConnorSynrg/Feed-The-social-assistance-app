import { describe, expect, it } from 'vitest'
import { fetchNearest, haversineKm, type Box } from './nearest-resources'

type Row = { id: string; name: string; category: string; latitude: number; longitude: number }
// resources_in_bounds: inside the box, ORDER BY name LIMIT n.
const rpcOver = (all: Row[]) => async (b: Box, limit: number) =>
  all
    .filter((r) => r.longitude >= b.west && r.longitude <= b.east && r.latitude >= b.south && r.latitude <= b.north)
    .sort((a, b2) => a.name.localeCompare(b2.name))
    .slice(0, limit)

// A point `km` from `o` on bearing `deg` (great circle, R = 6371 km).
const at = (o: { lng: number; lat: number }, km: number, deg: number) => {
  const R = 6371, d = km / R, b = (deg * Math.PI) / 180, p = (o.lat * Math.PI) / 180
  const lat2 = Math.asin(Math.sin(p) * Math.cos(d) + Math.cos(p) * Math.sin(d) * Math.cos(b))
  const lng2 = (o.lng * Math.PI) / 180 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p), Math.cos(d) - Math.sin(p) * Math.sin(lat2))
  return { latitude: (lat2 * 180) / Math.PI, longitude: (lng2 * 180) / Math.PI }
}

describe('nearest-first with resources_in_bounds (ORDER BY name LIMIT n)', () => {
  it('returns the true nearest resources in distance order, not the alphabetical page', async () => {
    const origin = { lng: -73.21, lat: 44.48 }
    // Names are alphabetical in the reverse of distance, as ORDER BY name would cut them.
    const all: Row[] = Array.from({ length: 400 }, (_, i) => ({
      id: `g${i}`,
      name: `r${String(999 - i).padStart(3, '0')}`,
      category: 'food',
      latitude: origin.lat + ((i % 20) - 10) * 0.02,
      longitude: origin.lng + (Math.floor(i / 20) - 10) * 0.02,
    }))
    const { rows } = await fetchNearest(rpcOver(all), origin, { limit: 50 })
    const truth = all.map((r) => haversineKm(origin, { lng: r.longitude, lat: r.latitude })).sort((a, b) => a - b)
    expect(rows).toHaveLength(all.length)
    rows.forEach((r, i) => expect(r.distanceKm).toBeCloseTo(truth[i], 6))
  })

  it('a dense other category never hides a sparse chosen category inside the radius (Los Angeles shape)', async () => {
    const origin = { lng: -118.0, lat: 34.1 }
    // 600 "aaa…" housing rows within 8 km sort ahead of everything; 3 food rows sit 20–38 km out.
    const dense: Row[] = Array.from({ length: 600 }, (_, i) => ({
      id: `h${i}`, name: `aaa housing ${String(i).padStart(3, '0')}`, category: 'housing', ...at(origin, 0.5 + (i % 15) * 0.5, (i * 37) % 360),
    }))
    const food: Row[] = [20, 31, 38].map((km, i) => ({ id: `f${i}`, name: `zz food ${i}`, category: 'food', ...at(origin, km, 90 * i + 10) }))
    const { rows, radiusKm } = await fetchNearest(rpcOver([...dense, ...food]), origin)
    expect(radiusKm).toBe(40)
    expect(rows.filter((r) => r.category === 'food').map((r) => r.id)).toEqual(['f0', 'f1', 'f2'])
    expect(rows).toHaveLength(603)
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length)
  })

  it('keeps a resource just inside the radius near the box edge', async () => {
    const origin = { lng: -72.6, lat: 44.0 }
    const edge: Row[] = [
      { id: 'north_39.97', name: 'a', category: 'food', ...at(origin, 39.97, 0) },
      { id: 'ne_39.99', name: 'b', category: 'food', ...at(origin, 39.99, 45) },
    ]
    const { rows } = await fetchNearest(rpcOver(edge), origin)
    expect(rows.map((r) => r.id)).toEqual(['north_39.97', 'ne_39.99'])
  })
})
