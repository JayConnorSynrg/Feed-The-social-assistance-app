// @vitest-environment jsdom
// apps/web/src/components/panels/post-type-wizard.create.dom.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// Every post type created from the inline composer's chips sends exactly the create_post call the
// sheet wizard sent on #262 (p_post_type, p_fields from createFields, p_resource_id, p_lang), once
// per double submit, and says the result in the feed's polite region (CreatePostCard's onAnnounce).
// The petition chip keeps its own draft path; its success message takes focus. The quick update
// sends the photo's description (image_alt) with its photo.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, createElement as el } from 'react'
import { createRoot, type Root } from 'react-dom/client'

const h = vi.hoisted(() => ({
  rpc: vi.fn(),
  insert: vi.fn(),
  logEvent: vi.fn(),
  release: null as null | (() => void),
}))
vi.mock('@/lib/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  logEvent: (...a: unknown[]) => h.logEvent(...a),
  withMetric: (_op: string, _l: unknown, fn: () => unknown) => fn(),
}))
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    rpc: (name: string, args: Record<string, unknown>) => {
      h.rpc(name, args)
      // Held open until the test releases it, so a second submit lands while the first is in flight.
      return new Promise((resolve) => {
        h.release = () => resolve({ data: 'new-post', error: null })
      })
    },
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) },
    from: (table: string) => ({
      insert: (row: unknown) => {
        h.insert(table, row)
        return { abortSignal: () => new Promise((resolve) => { h.release = () => resolve({ error: null }) }) }
      },
    }),
  }),
}))

import { InlineComposer } from './post-type-wizard'
import { petitionBodyHash } from '@/lib/petition-hash'
import { browserTimeZone } from '@/lib/event-time'

let root: Root
let host: HTMLDivElement
const onCreated = vi.fn()
const onAnnounce = vi.fn()

beforeEach(() => {
  ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  Element.prototype.scrollIntoView = () => {}
  window.matchMedia = ((q: string) => ({ matches: false, media: q })) as unknown as typeof window.matchMedia
  window.requestAnimationFrame = (cb: FrameRequestCallback) => { cb(0); return 0 }
  h.rpc.mockReset(); h.insert.mockReset(); onCreated.mockReset(); onAnnounce.mockReset(); h.release = null
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root.render(el(InlineComposer, { onCreated, onAnnounce, resourceOptions: [{ id: 'r1', name: 'Pantry' }], onSafetyAlertClick: () => {}, locale: 'en' })))
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const $ = <T extends Element>(sel: string) => {
  const e = host.querySelector<T>(sel)
  if (!e) throw new Error(`missing ${sel}`)
  return e
}
/** Type into a controlled field the way a browser does (native setter + input/change event). */
function fill(sel: string, value: string) {
  const e = $<HTMLInputElement>(sel)
  const proto = e instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : e instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
  act(() => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(e, value)
    e.dispatchEvent(new Event(e instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
  })
}
const tap = (sel: string) => act(() => $<HTMLElement>(sel).click())
/** Two submits in the same tick (a double tap), then the server answers. */
async function doubleSubmit() {
  const form = $<HTMLFormElement>('#inline-composer-form form')
  act(() => {
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0))
    h.release?.()
    await new Promise((r) => setTimeout(r, 0))
  })
}

describe('a chip creates the same create_post call as #262, once per double submit', () => {
  it.each([
    ['seeker_request', () => fill('#wizard-seeker_request-content', 'Need a ride Tuesday'),
      { p_post_type: 'seeker_request', p_fields: { content: 'Need a ride Tuesday', categories: [] }, p_resource_id: undefined, p_lang: 'en' }],
    ['source_offer', () => { fill('#wizard-source_offer-content', 'Extra bread'); fill('#wizard-offer-resource', 'r1') },
      { p_post_type: 'source_offer', p_fields: { content: 'Extra bread', categories: [] }, p_resource_id: 'r1', p_lang: 'en' }],
    ['resource', () => fill('#wizard-resource', 'r1'),
      { p_post_type: 'feed', p_fields: { content: 'Pantry' }, p_resource_id: 'r1', p_lang: 'en' }],
    ['poll', () => { fill('#wizard-poll-content', 'Which day works?'); fill('#wizard-poll-options-0', 'Mon'); fill('#wizard-poll-options-1', 'Tue') },
      { p_post_type: 'poll', p_fields: { content: 'Which day works?', options: ['Mon', 'Tue'] }, p_resource_id: undefined, p_lang: 'en' }],
    ['event', () => { fill('#wizard-event-content', 'Garden day'); fill('#wizard-event-starts_at', '2027-05-01T10:00'); fill('#wizard-event-ends_at', '2027-05-01T12:00') },
      { p_post_type: 'event_post', p_fields: { content: 'Garden day', starts_at: '2027-05-01T10:00', ends_at: '2027-05-01T12:00', time_zone: browserTimeZone(), is_online: false }, p_resource_id: undefined, p_lang: 'en' }],
  ] as const)('%s', async (key, fillForm, expected) => {
    tap(`[data-testid="wizard-type-${key}"]`)
    fillForm()
    await doubleSubmit()
    expect(h.rpc).toHaveBeenCalledTimes(1)
    expect(h.rpc).toHaveBeenCalledWith('create_post', expected)
    expect(onCreated.mock.calls).toEqual([['new-post']])
    // G5: the created post is said in the feed's polite region.
    expect(onAnnounce.mock.calls).toEqual([['Your post is in the feed.']])
    expect(host.querySelector('#inline-composer-form')).toBeNull()
  })
})

describe('petition draft (its own path)', () => {
  it('inserts one draft per double submit; the success message takes focus and is a status', async () => {
    tap('[data-testid="wizard-type-petition"]')
    fill('#petition-title', 'Fix the bus stop')
    fill('#petition-summary', 'A shelter')
    fill('#petition-description', 'The stop on Main St needs a shelter.')
    await doubleSubmit()
    expect(h.rpc).not.toHaveBeenCalled()
    expect(h.insert).toHaveBeenCalledTimes(1)
    const body = 'The stop on Main St needs a shelter.'
    expect(h.insert).toHaveBeenCalledWith('petitions', {
      created_by: 'u1', status: 'draft', title: 'Fix the bus stop', body, body_version_hash: petitionBodyHash(body), summary: 'A shelter',
    })
    const done = $<HTMLElement>('[data-testid="petition-submitted"]')
    expect(done.getAttribute('role')).toBe('status')
    expect(done.tabIndex).toBe(-1)
    expect(document.activeElement).toBe(done)
  })
})

describe('chip logging', () => {
  it('one feed.composer.open per open; closing by tapping the open chip logs nothing', () => {
    h.logEvent.mockReset()
    tap('[data-testid="wizard-type-poll"]')
    tap('[data-testid="wizard-type-poll"]')
    expect(host.querySelector('#inline-composer-form')).toBeNull()
    expect(h.logEvent.mock.calls.filter((c) => c[0] === 'feed.composer.open')).toHaveLength(1)
  })

  it('no General chip: the quick update is the plain post', () => {
    expect(host.querySelector('[data-testid="wizard-type-general"]')).toBeNull()
  })
})

describe('motion', () => {
  it("FEED's own Reduce motion setting makes the scroll to the form instant", () => {
    const calls: unknown[] = []
    Element.prototype.scrollIntoView = function (arg?: unknown) { calls.push(arg) }
    document.documentElement.dataset.motion = 'reduce'
    try {
      tap('[data-testid="wizard-type-poll"]')
      expect(calls[0]).toEqual({ block: 'nearest', behavior: 'auto' })
    } finally {
      delete document.documentElement.dataset.motion
    }
    tap('[data-testid="wizard-type-poll"]')
    tap('[data-testid="wizard-type-event"]')
    expect(calls.at(-1)).toEqual({ block: 'nearest', behavior: 'smooth' })
  })
})
