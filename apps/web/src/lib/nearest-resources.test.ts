import { describe, expect, it } from 'vitest'
import { fetchNearest, haversineKm, type Box } from './nearest-resources'

const origin = { lng: -73.21, lat: 44.48 }
// A grid of resources; names are alphabetical in the reverse of distance, as ORDER BY name would cut them.
const all = Array.from({ length: 400 }, (_, i) => ({
  name: `r${String(999 - i).padStart(3, '0')}`,
  latitude: origin.lat + ((i % 20) - 10) * 0.02,
  longitude: origin.lng + (Math.floor(i / 20) - 10) * 0.02,
}))
const rpc = async (b: Box, limit: number) =>
  all
    .filter((r) => r.longitude >= b.west && r.longitude <= b.east && r.latitude >= b.south && r.latitude <= b.north)
    .sort((a, b2) => a.name.localeCompare(b2.name))
    .slice(0, limit)

describe('nearest-first with resources_in_bounds (ORDER BY name LIMIT n)', () => {
  it('returns the true nearest resources in distance order, not the alphabetical page', async () => {
    const { rows } = await fetchNearest(rpc, origin, { limit: 50 })
    const truth = all
      .map((r) => haversineKm(origin, { lng: r.longitude, lat: r.latitude }))
      .sort((a, b) => a - b)
    expect(rows.length).toBeGreaterThan(0)
    rows.forEach((r, i) => expect(r.distanceKm).toBeCloseTo(truth[i], 6))
  })
})
