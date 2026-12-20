// @vitest-environment jsdom
// apps/web/src/components/events/event-checkin-step.dom.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// Variant D's inline check-in (owner decision 1a), on the real Events-section tile: the first tap
// only opens the step (no write); the submit records exactly once however often it is tapped
// before the answer (one check_in call, one events.checkin.submit row); success moves focus to the
// success message and reports the answer once. A guest gets the create-account prompt in the step.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const h = vi.hoisted(() => ({
  calls: [] as Array<Record<string, unknown>>,
  metrics: [] as Array<[string, Record<string, unknown>]>,
  resolve: null as null | ((v: { data: unknown; error: null }) => void),
  auth: { user: { id: 'u1' } as null | { id: string }, isAnonymous: false },
}))
vi.mock('@/lib/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  logEvent: vi.fn(),
  withMetric: async (op: string, attrs: Record<string, unknown>, fn: () => Promise<unknown>) => {
    const out = await fn()
    h.metrics.push([op, { ...attrs }])
    return out
  },
}))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    rpc: (_name: string, args: Record<string, unknown>) => {
      h.calls.push(args)
      return new Promise((res) => (h.resolve = res))
    },
  }),
}))
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ ...h.auth, loading: false, profile: null }) }))
vi.mock('@/components/events/event-card-admin-menu', () => ({ EventCardAdminMenu: () => null }))
vi.mock('next/link', async () => {
  const { createElement } = await import('react')
  return { default: ({ href, children, ...rest }: { href: string; children: unknown }) => createElement('a', { href, ...rest }, children as never) }
})

import { act, createElement as el, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { EventCard } from '@/components/feed/event-card'
import type { EventCardItem } from '@/components/feed/post-model'

const START = Date.parse('2026-12-19T19:00:00Z')
const item: EventCardItem = {
  occurrenceId: 'occ-1', eventId: 'ev-1', orgId: 'org-1', title: 'Saturday Food Pantry', eventType: 'pantry',
  orgName: 'Riverside', startsAt: new Date(START).toISOString(), endsAt: new Date(START + 2 * 3600_000).toISOString(),
  timeZone: 'America/New_York', locationName: 'Riverside Center', city: 'Burlington', state: 'VT', status: 'upcoming',
  requiresRegistration: false, capacity: 60, notes: 'Bring a bag.', recurrence: null, isExtraDate: false,
  cancelledStartsAt: null, cancelledShown: null,
}

let root: Root
let host: HTMLDivElement
let reported: Array<[string, string | null]>

function Tile() {
  const [open, setOpen] = useState(false)
  return el(EventCard, {
    event: item, locale: 'en', surface: 'events-tab', headingLevel: 4, myStatus: 'none', anonymousClaimed: false,
    now: START + 10 * 60_000, viewerTz: 'America/New_York',
    onCheckedIn: (id: string, r: string | null) => reported.push([id, r]),
    expanded: open, onExpandedChange: (next: boolean) => setOpen(next),
  })
}
const q = (sel: string) => host.querySelector<HTMLElement>(sel)

beforeEach(() => {
  ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  h.calls = []
  h.metrics = []
  h.auth = { user: { id: 'u1' }, isAnonymous: false }
  reported = []
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root.render(el(Tile)))
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('inline check-in on the Events tile', () => {
  it('reads "Check in" in the window; tap 1 opens the step in place and writes nothing', () => {
    const btn = q('[data-control="checkin"]')!
    expect(btn.textContent).toBe('Check in')
    act(() => btn.click())
    expect(h.calls).toHaveLength(0)
    expect(q('[data-testid="checkin-step"]')).not.toBeNull()
    expect(q('[data-control="tile-details"]')!.getAttribute('aria-expanded')).toBe('true')
    // One check-in control: the bar's button is replaced by the step.
    expect(host.querySelectorAll('[data-control="checkin"]')).toHaveLength(0)
    expect(document.activeElement?.textContent).toBe('Check in')
    // Household 1..20 and the in-window anonymous option, as before.
    for (let i = 0; i < 25; i++) act(() => q('[data-control="hh-plus"]')!.click())
    expect(host.querySelector('output')!.textContent).toBe('20')
    expect(q('[data-control="anon"]')).not.toBeNull()
  })

  it('a double submit records one check-in and one log row; success takes focus and is reported once', async () => {
    act(() => q('[data-control="checkin"]')!.click())
    const submit = q('[data-control="checkin-submit"]')!
    act(() => {
      submit.click()
      submit.click()
    })
    act(() => submit.click())
    expect(h.calls).toHaveLength(1)
    expect(h.calls[0]).toEqual({ p_occurrence: 'occ-1', p_household_size: 1, p_anonymous: false })
    await act(async () => {
      h.resolve!({ data: 'confirmed', error: null })
    })
    expect(h.calls).toHaveLength(1)
    expect(h.metrics).toEqual([['events.checkin.submit', { state: 'in_window', outcome: 'confirmed', error_class: 'none' }]])
    expect(reported).toEqual([['occ-1', 'confirmed']])
    const done = q('[data-testid="checkin-done"] p[tabindex="-1"]')!
    expect(document.activeElement).toBe(done)
    expect(q('[data-control="checkin-submit"]')).toBeNull()
  })

  it('a guest gets the create-account prompt in the step, and no submit', () => {
    h.auth = { user: { id: 'g1' }, isAnonymous: true }
    act(() => root.render(el(Tile)))
    act(() => q('[data-control="checkin"]')!.click())
    expect(q('[data-testid="create-account-prompt"]')).not.toBeNull()
    expect(q('[data-control="checkin-submit"]')).toBeNull()
  })

  it('Details expands the capacity and notes in place; the header tap does the same', () => {
    const details = q('[data-control="tile-details"]')!
    // The exact accessible name: no space before the comma (aria-label, one string).
    expect(details.getAttribute('aria-label')).toBe('Details, Saturday Food Pantry')
    expect(document.getElementById(details.getAttribute("aria-controls")!)!.hidden).toBe(true)
    act(() => (q('[data-tile-header] h4') as HTMLElement).click())
    expect(details.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(details)
    expect(host.textContent).toContain('Capacity: 60')
    act(() => details.click())
    expect(details.getAttribute('aria-expanded')).toBe('false')
  })
})

// The feed digest's card: the step is the card's only expansion, so the step itself must close in
// every branch, focus must come back to Check in, and an unknown answer must reach the feed (which
// re-reads) exactly once when the step closes.
describe('inline check-in on the feed card', () => {
  const renderFeed = () =>
    act(() =>
      root.render(
        el(EventCard, {
          event: item, locale: 'en', surface: 'feed', myStatus: 'none', anonymousClaimed: false,
          now: START + 10 * 60_000, viewerTz: 'America/New_York',
          onCheckedIn: (id: string, r: string | null) => reported.push([id, r]),
        }),
      ),
    )

  it('a guest closes the step and focus returns to Check in', () => {
    h.auth = { user: { id: 'g1' }, isAnonymous: true }
    renderFeed()
    act(() => q('[data-control="checkin"]')!.click())
    expect(q('[data-testid="create-account-prompt"]')).not.toBeNull()
    act(() => q('[data-control="checkin-cancel"]')!.click())
    expect(q('[data-testid="checkin-step"]')).toBeNull()
    expect(document.activeElement).toBe(q('[data-control="checkin"]'))
  })

  it('a signed-out visitor closes the step and focus returns to Check in', () => {
    h.auth = { user: null, isAnonymous: false }
    renderFeed()
    act(() => q('[data-control="checkin"]')!.click())
    expect(q('[data-control="checkin-signin"]')).not.toBeNull()
    act(() => q('[data-control="checkin-cancel"]')!.click())
    expect(document.activeElement).toBe(q('[data-control="checkin"]'))
  })

  it('an unknown answer is reported once, when the step closes', async () => {
    renderFeed()
    act(() => q('[data-control="checkin"]')!.click())
    act(() => q('[data-control="checkin-submit"]')!.click())
    await act(async () => {
      h.resolve!({ data: null, error: null })
    })
    expect(q('[data-testid="checkin-done"]')).not.toBeNull()
    expect(reported).toEqual([])
    act(() => q('[data-control="checkin-close"]')!.click())
    expect(q('[data-testid="checkin-done"]')).toBeNull()
    renderFeed()
    expect(reported).toEqual([['occ-1', null]])
    expect(document.activeElement).toBe(q('[data-control="checkin"]'))
  })

  it('household − at 1 keeps focus on the button and the size at 1', () => {
    renderFeed()
    act(() => q('[data-control="checkin"]')!.click())
    const minus = q('[data-control="hh-minus"]')!
    minus.focus()
    act(() => minus.click())
    expect(minus.getAttribute('aria-disabled')).toBe('true')
    expect(document.activeElement).toBe(minus)
    expect(q('output')!.textContent).toBe('1')
  })

  it('an unknown answer still open when the card unmounts is reported once, on the way out', async () => {
    renderFeed()
    act(() => q('[data-control="checkin"]')!.click())
    act(() => q('[data-control="checkin-submit"]')!.click())
    await act(async () => {
      h.resolve!({ data: null, error: null })
    })
    expect(reported).toEqual([])
    act(() => root.render(null))
    expect(reported).toEqual([['occ-1', null]])
    // A later unmount (afterEach) reports nothing more.
    act(() => root.render(null))
    expect(reported).toEqual([['occ-1', null]])
  })

  it('a known answer is reported once on success and not again on Close or unmount', async () => {
    renderFeed()
    act(() => q('[data-control="checkin"]')!.click())
    act(() => q('[data-control="checkin-submit"]')!.click())
    await act(async () => {
      h.resolve!({ data: 'confirmed', error: null })
    })
    expect(reported).toEqual([['occ-1', 'confirmed']])
    act(() => q('[data-control="checkin-close"]')!.click())
    expect(q('[data-testid="checkin-done"]')).toBeNull()
    act(() => root.render(null))
    expect(reported).toEqual([['occ-1', 'confirmed']])
  })
})
