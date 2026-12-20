// @vitest-environment jsdom
// apps/web/src/components/panels/events-panel.admin-view.dom.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// Variant C/D's in-panel admin views on the real EventsPanel (react-dom + jsdom, Supabase double):
// a choice from a tile's ⋯ replaces the agenda with the view under the section h2 (h3 focused, no
// dialog); a save runs exactly once however often it is pressed, a refused save keeps the view and
// the typed input, a successful one returns to the agenda with focus on the same ⋯ and reports the
// change once; Back and Escape return without saving; a deep link closes the view unsaved. The ⋯
// menu itself is a stub that asks the section for the view, as the real one does.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const h = vi.hoisted(() => ({
  logs: [] as Array<[string, Record<string, unknown>]>,
  params: {} as Record<string, unknown>,
  client: null as unknown,
  adds: [] as unknown[],
  cancels: [] as unknown[],
  resolve: null as null | ((v: unknown) => void),
  changed: [] as unknown[],
  loads: [] as Promise<unknown>[],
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
      for (const m of ['select', 'in', 'eq', 'gte', 'lte', 'order', 'limit', 'abortSignal', 'maybeSingle', 'single']) chain[m] = () => chain
      chain.then = (res: (v: unknown) => unknown) => Promise.resolve({ data: table === 'event_occurrences' ? [OCC] : [], error: null }).then(res)
      return chain
    },
  }),
}))
vi.mock('@/lib/event-admin-rpc', () => ({
  addEventDates: (_sb: unknown, input: unknown) => {
    h.adds.push(input)
    return new Promise((res) => (h.resolve = res))
  },
  cancelEventOccurrence: (_sb: unknown, input: unknown) => {
    h.cancels.push(input)
    return new Promise((res) => (h.resolve = res))
  },
  updateEvent: vi.fn(),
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
// The section's lazy view, loaded at once.
vi.mock('next/dynamic', async () => {
  const { createElement } = await import('react')
  return {
    default: (loader: () => Promise<(p: object) => unknown>) => {
      let C: ((p: object) => unknown) | null = null
      h.loads.push(loader().then((c) => (C = c)))
      return (props: object) => (C ? createElement(C as never, props) : null)
    },
  }
})
// The ⋯ menu: the real context, a stub trigger per tile that asks the section for a view.
vi.mock('@/components/events/event-card-admin-menu', async (orig) => {
  const real = await orig<typeof import('@/components/events/event-card-admin-menu')>()
  const { createElement, useContext } = await import('react')
  function EventCardAdminMenu({ event, onChanged }: { event: { eventId: string }; onChanged?: (id: string, c: unknown) => void }) {
    const open = useContext(real.EventAdminViewContext)
    const ask = (view: unknown) =>
      open?.({ event: event as never, view: view as never, onChanged: (c) => (h.changed.push(c), onChanged?.(event.eventId, c)) })
    return createElement(
      'span',
      null,
      createElement('button', { type: 'button', 'data-testid': `event-menu-${event.eventId}` }, '⋯'),
      createElement('button', { type: 'button', 'data-testid': 'pick-dates', onClick: () => ask({ kind: 'dates', initialDate: '2099-10-21' }) }),
      createElement('button', { type: 'button', 'data-testid': 'pick-cancel', onClick: () => ask({ kind: 'cancel' }) }),
    )
  }
  return { ...real, EventCardAdminMenu }
})

import { act, createElement as el } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { EventsPanel } from './events-panel'

let root: Root
let host: HTMLDivElement
const q = <T extends HTMLElement = HTMLElement>(sel: string) => host.querySelector<T>(sel)
const flush = async () => {
  for (let i = 0; i < 6; i++) await act(async () => {})
}

beforeEach(async () => {
  ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  // jsdom has no CSS.escape (the ids here need none).
  const g = globalThis as unknown as { CSS?: { escape?: (s: string) => string } }
  g.CSS ??= {}
  g.CSS.escape ??= (s: string) => s
  window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })) as never
  Element.prototype.scrollIntoView ??= () => {}
  await Promise.all(h.loads)
  h.logs = []
  h.params = {}
  h.adds = []
  h.cancels = []
  h.changed = []
  h.resolve = null
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root.render(el(EventsPanel)))
  await flush()
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const agendaHidden = () => q('[data-testid="events-agenda"]')!.hidden
const trigger = () => q(`[data-testid="event-menu-${E1}"]`)!

describe('in-panel admin views (Events section)', () => {
  it('Add dates: the view replaces the agenda under the h2 (h3 focused, no dialog); a double submit saves once; focus returns to ⋯; the change is reported once', async () => {
    act(() => q('[data-testid="pick-dates"]')!.click())
    await flush()
    const view = q('[data-testid="event-admin-view"]')!
    expect(view.dataset.view).toBe('dates')
    expect(agendaHidden()).toBe(true)
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    const h3 = view.querySelector('h3')!
    expect(document.activeElement).toBe(h3)
    expect(q('h2#events-tab-title')).not.toBeNull()

    const submit = view.querySelector<HTMLButtonElement>('[data-testid="event-form-footer"] button[type="submit"]')!
    act(() => {
      submit.click()
      submit.click()
    })
    act(() => submit.click())
    expect(h.adds).toHaveLength(1)
    await act(async () => h.resolve!({ ok: true, changed: 1 }))
    await flush()
    expect(q('[data-testid="event-admin-view"]')).toBeNull()
    expect(agendaHidden()).toBe(false)
    expect(document.activeElement).toBe(trigger())
    expect(h.changed).toEqual([{ kind: 'dates_added', changed: 1 }])
    expect(h.adds).toHaveLength(1)
  })

  it('a refused save keeps the view open with the message and the typed input', async () => {
    act(() => q('[data-testid="pick-dates"]')!.click())
    await flush()
    const date = q<HTMLInputElement>('[data-testid="event-admin-view"] input[type="date"]')!
    expect(date.value).toBe('2099-10-21')
    act(() => q<HTMLButtonElement>('[data-testid="event-form-footer"] button[type="submit"]')!.click())
    await act(async () => h.resolve!({ ok: false, code: 'P0001', errorKey: 'errGeneric', field: null, localTime: null }))
    await flush()
    expect(q('[data-testid="event-admin-view"]')).not.toBeNull()
    expect(q('[data-testid="event-admin-view"] [role="alert"]')).not.toBeNull()
    expect(q<HTMLInputElement>('[data-testid="event-admin-view"] input[type="date"]')!.value).toBe('2099-10-21')
    expect(h.changed).toEqual([])
  })

  it('Back and Escape return to the agenda without saving, focus on ⋯', async () => {
    act(() => q('[data-testid="pick-dates"]')!.click())
    await flush()
    act(() => q('[data-control="view-back"]')!.click())
    await flush()
    expect(q('[data-testid="event-admin-view"]')).toBeNull()
    expect(document.activeElement).toBe(trigger())

    act(() => q('[data-testid="pick-cancel"]')!.click())
    await flush()
    const h3 = q('[data-testid="event-admin-view"] h3')!
    act(() => {
      h3.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    await flush()
    expect(q('[data-testid="event-admin-view"]')).toBeNull()
    expect(document.activeElement).toBe(trigger())
    expect(h.adds).toEqual([])
    expect(h.cancels).toEqual([])
    expect(h.changed).toEqual([])
  })

  it('Cancel date: confirm cancels once and reports date_cancelled once', async () => {
    act(() => q('[data-testid="pick-cancel"]')!.click())
    await flush()
    const confirm = Array.from(host.querySelectorAll<HTMLButtonElement>('[data-testid="event-form-footer"] button')).find((b) => b.textContent === 'Cancel date')!
    act(() => {
      confirm.click()
      confirm.click()
    })
    expect(h.cancels).toEqual([{ occurrenceId: 'occ-1', eventId: E1, orgId: 'o', surface: 'feed_card' }])
    await act(async () => h.resolve!({ ok: true }))
    await flush()
    expect(q('[data-testid="event-admin-view"]')).toBeNull()
    expect(h.changed).toEqual([{ kind: 'date_cancelled' }])
  })

  it('a deep link arriving while a view is open closes it, unsaved', async () => {
    act(() => q('[data-testid="pick-dates"]')!.click())
    await flush()
    h.params = { focus: { kind: 'event', id: E1 } }
    act(() => root.render(el(EventsPanel)))
    await flush()
    expect(q('[data-testid="event-admin-view"]')).toBeNull()
    expect(h.adds).toEqual([])
  })

  const escape = (init: KeyboardEventInit = {}) =>
    act(() => {
      q('[data-testid="event-admin-view"] h3')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, ...init }))
    })

  it.each([
    ['dates', 'pick-dates', 'button[type="submit"]', { ok: false, code: 'P0001', errorKey: 'errGeneric', field: null, localTime: null }],
    ['cancel', 'pick-cancel', 'button:last-child', { ok: false, errorKey: 'errGeneric' }],
  ])('%s: while the call runs, Back and Escape wait (Back aria-disabled, focus kept); a refusal then shows in the still-open view', async (_k, pick, submitSel, refusal) => {
    act(() => q(`[data-testid="${pick}"]`)!.click())
    await flush()
    act(() => q<HTMLButtonElement>(`[data-testid="event-form-footer"] ${submitSel}`)!.click())
    expect(h.adds.length + h.cancels.length).toBe(1)
    const back = q<HTMLButtonElement>('[data-control="view-back"]')!
    expect(back.getAttribute('aria-disabled')).toBe('true')
    expect(back.disabled).toBe(false)
    back.focus()
    act(() => back.click())
    escape()
    await flush()
    expect(q('[data-testid="event-admin-view"]')).not.toBeNull()
    expect(document.activeElement).toBe(back)
    await act(async () => h.resolve!(refusal))
    await flush()
    expect(q('[data-testid="event-admin-view"]')).not.toBeNull()
    expect(q('[data-testid="event-admin-view"] [role="alert"]')).not.toBeNull()
    expect(back.hasAttribute('aria-disabled')).toBe(false)
    expect(h.changed).toEqual([])
    act(() => back.click())
    await flush()
    expect(q('[data-testid="event-admin-view"]')).toBeNull()
  })

  it('a save that lands after a deep link closed the view is reported exactly once', async () => {
    act(() => q('[data-testid="pick-dates"]')!.click())
    await flush()
    act(() => q<HTMLButtonElement>('[data-testid="event-form-footer"] button[type="submit"]')!.click())
    h.params = { focus: { kind: 'event', id: E1 } }
    act(() => root.render(el(EventsPanel)))
    await flush()
    expect(q('[data-testid="event-admin-view"]')).toBeNull()
    await act(async () => h.resolve!({ ok: true, changed: 2 }))
    await flush()
    expect(h.changed).toEqual([{ kind: 'dates_added', changed: 2 }])
    expect(h.adds).toHaveLength(1)
  })

  it('Escape during an IME composition keeps the view; a plain Escape then closes it', async () => {
    act(() => q('[data-testid="pick-dates"]')!.click())
    await flush()
    escape({ isComposing: true })
    await flush()
    expect(q('[data-testid="event-admin-view"]')).not.toBeNull()
    escape()
    await flush()
    expect(q('[data-testid="event-admin-view"]')).toBeNull()
  })
})
