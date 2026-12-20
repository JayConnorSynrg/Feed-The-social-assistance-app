// @vitest-environment jsdom
// apps/web/src/hooks/use-nearest-resources.dom.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// While a new place loads, the old place's rows never show under the new place's label.

import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, createElement as el } from 'react'
import { createRoot } from 'react-dom/client'

const pending: Array<{ box: { west: number }; resolve: (v: { data: unknown[]; error: null }) => void }> = []
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    rpc: (_fn: string, args: { west: number }) =>
      new Promise((resolve) => pending.push({ box: args, resolve })),
  }),
}))
vi.mock('@/lib/logger', () => ({ withMetric: (_n: string, _l: unknown, fn: () => unknown) => fn() }))

import { useNearestResources } from './use-nearest-resources'
import type { Origin } from '@/lib/nearest-resources'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const row = (id: string, lng: number, lat: number) => ({
  id, name: id, description: null, category: 'food', address_line1: null, city: null, state: null, phone: null,
  website: null, hours_of_operation: null, location: { coordinates: [lng, lat] as [number, number] }, is_volunteer_resource: false, geocode_accuracy: null,
})

function Probe({ origin }: { origin: Origin }) {
  const r = useNearestResources(origin)
  return el('output', { 'data-ids': r.rows.map((x) => x.id).join(','), 'data-loading': String(r.loading) })
}
const host = document.createElement('div')
const seen = () => {
  const o = host.querySelector('output')!
  return { ids: o.dataset.ids ? o.dataset.ids.split(',') : [], loading: o.dataset.loading === 'true' }
}

afterEach(() => { pending.length = 0 })

describe('useNearestResources', () => {
  it("hides the previous place's rows while the next place loads", async () => {
    const root = createRoot(host)
    const a = { lng: -72.6, lat: 44.0 }
    await act(async () => root.render(el(Probe, { origin: a })))
    await act(async () => { pending.shift()!.resolve({ data: [row('near-a', a.lng + 0.01, a.lat)], error: null }) })
    expect(seen()).toEqual({ ids: ['near-a'], loading: false })

    await act(async () => root.render(el(Probe, { origin: { lng: -118.0, lat: 34.1 } })))
    expect(seen()).toEqual({ ids: [], loading: true })
    act(() => root.unmount())
  })
})
