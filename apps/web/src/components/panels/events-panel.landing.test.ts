// apps/web/src/components/panels/events-panel.landing.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// A deep link (#events?focus=event:<id>) always lands in variant D: whatever tab, search or chip
// the member had, the arrival opens the Search tab, clears the search and the chip and opens the
// event's tile — once per arrival (one nav.deeplink.resolve row, the focus cleared). The real
// EventsPanel on the mini hook runtime with a Supabase double.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('react', async (orig) => (await import('@/test/mini-react')).miniReact(await orig()))
const h = vi.hoisted(() => ({
  logs: [] as Array<[string, Record<string, unknown>]>,
  params: {} as Record<string, unknown>,
  client: null as unknown,
}))
vi.mock('@/lib/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  logEvent: (n: string, a: Record<string, unknown>) => h.logs.push([n, a]),
  withMetric: (_op: string, _a: unknown, fn: () => unknown) => fn(),
}))
const E1 = '11111111-1111-4111-8111-111111111111'
const OCC = {
  id: 'occ-1', starts_at: '2099-10-20T14:00:00Z', ends_at: '2099-10-20T18:00:00Z', status: 'upcoming', notes: null, capacity: null, source: 'manual',
  event: { id: E1, org_id: 'o', title: 'Pantry', event_type: 'pantry', location_name: null, city: null, state: null, requires_registration: false, time_zone: 'America/New_York', recurrence: null, organization: null },
}
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => (h.client ??= {
    rpc: () => {
      const answer = Promise.resolve({ data: [{ event_id: E1, occurrence_id: 'occ-1', starts_at: OCC.starts_at, ends_at: OCC.ends_at, cancelled_occurrence_id: null, cancelled_starts_at: null }], error: null })
      return Object.assign(answer, { abortSignal: () => answer })
    },
    from: (table: string) => {
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'in', 'eq', 'gte', 'lte', 'order', 'limit', 'abortSignal']) chain[m] = () => chain
      chain.then = (res: (v: unknown) => unknown) => Promise.resolve({ data: table === 'event_occurrences' ? [OCC] : [], error: null }).then(res)
      return chain
    },
  }),
}))
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ isAnonymous: false, user: null, loading: false, profile: null }) }))
vi.mock('@/hooks/use-profile-locale', () => ({ useProfileLocale: () => 'en' }))
vi.mock('@/components/layout/feed-shell', () => ({
  usePanelContext: () => ({
    panelParams: h.params,
    setPanelParams: (fn: (p: Record<string, unknown>) => Record<string, unknown>) => {
      h.params = fn(h.params)
    },
  }),
}))

import { mount } from '@/test/mini-react'
import { EventsPanel, type EventsTabViewProps } from './events-panel'

const g = globalThis as unknown as { requestAnimationFrame?: unknown; cancelAnimationFrame?: unknown }
beforeEach(() => {
  h.logs = []
  h.params = {}
  g.requestAnimationFrame = () => 0
  g.cancelAnimationFrame = () => {}
})
afterEach(() => {
  delete g.requestAnimationFrame
  delete g.cancelAnimationFrame
})

const props = (m: { tree: () => unknown }) => (m.tree() as { props: EventsTabViewProps }).props

describe('deep link landing (variant D)', () => {
  it('opens Search, clears the search and the chip, opens the tile — once per arrival', async () => {
    const m = mount(() => EventsPanel())
    await m.flush()
    // The member was on the Calendar with a search and a chip.
    props(m).onTabChange!('calendar')
    props(m).onQueryChange!('zzz')
    props(m).onCategoryChange!('meal')
    await m.flush()
    expect(props(m)).toMatchObject({ tab: 'calendar', query: 'zzz', category: 'meal' })

    const focus = { kind: 'event', id: E1 }
    h.params = { focus }
    m.rerender()
    await m.flush()
    expect(props(m)).toMatchObject({ tab: 'search', query: '', filterQuery: '', category: 'all', expandedKey: `search:${E1}` })
    const resolves = () => h.logs.filter(([n]) => n === 'nav.deeplink.resolve')
    expect(resolves()).toEqual([['nav.deeplink.resolve', { kind: 'event', outcome: 'found', panel: 'events' }]])
    expect(h.params.focus).toBeUndefined()

    // Settled: more renders write nothing more.
    m.rerender()
    await m.flush()
    expect(resolves()).toHaveLength(1)
  })
})
