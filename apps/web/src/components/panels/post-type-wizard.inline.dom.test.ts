// @vitest-environment jsdom
// apps/web/src/components/panels/post-type-wizard.inline.dom.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The inline composer (approved feed variant C): a type chip expands that type's form in place,
// scrolls it into view and focuses its first field; × and Escape collapse it and return focus to the
// chip; every structured type the sheet wizard had is a chip; Safety hands off to the map; one
// registered feed.composer.open row per chip tap with closed labels only.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, createElement as el } from 'react'
import { createRoot, type Root } from 'react-dom/client'

const h = vi.hoisted(() => ({ logEvent: vi.fn() }))
vi.mock('@/lib/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  logEvent: (...a: unknown[]) => h.logEvent(...a),
}))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }))

import { InlineComposer } from './post-type-wizard'

let root: Root
let host: HTMLDivElement
const scrolled: Element[] = []
const onSafety = vi.fn()

beforeEach(() => {
  ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
  Element.prototype.scrollIntoView = function (this: Element) { scrolled.push(this) }
  window.matchMedia = ((q: string) => ({ matches: false, media: q })) as unknown as typeof window.matchMedia
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root.render(el(InlineComposer, { onCreated: () => {}, resourceOptions: [{ id: 'r1', name: 'Pantry' }], onSafetyAlertClick: onSafety, locale: 'en', onAnnounce: () => {} })))
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  scrolled.length = 0
  h.logEvent.mockReset()
  onSafety.mockReset()
})

const chip = (key: string) => host.querySelector<HTMLButtonElement>(`[data-testid="wizard-type-${key}"]`)!
const region = () => host.querySelector<HTMLElement>('[data-testid="inline-composer"]')

describe('inline composer (variant C)', () => {
  it('offers every structured type as a chip, plus Safety', () => {
    for (const key of ['seeker_request', 'source_offer', 'resource', 'poll', 'event', 'petition']) expect(chip(key), key).not.toBeNull()
    expect(host.querySelector('[data-testid="composer-safety-alert-btn"]')).not.toBeNull()
  })

  it('a chip expands its form in place, in view, focused; Escape collapses and returns focus to the chip', () => {
    act(() => chip('poll').click())
    const r = region()!
    expect(r).not.toBeNull()
    expect(chip('poll').getAttribute('aria-expanded')).toBe('true')
    expect(r.querySelector('h3')!.textContent).toBe('Community Poll')
    expect(scrolled).toContain(r)
    expect(r.contains(document.activeElement)).toBe(true)
    expect(h.logEvent).toHaveBeenCalledWith('feed.composer.open', { post_type: 'poll', width_bucket: 'lg' })
    act(() => r.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    expect(region()).toBeNull()
    expect(document.activeElement).toBe(chip('poll'))
  })

  it('× collapses; the petition chip shows the petition draft form', () => {
    act(() => chip('petition').click())
    expect(region()!.querySelector('#petition-title')).not.toBeNull()
    act(() => host.querySelector<HTMLButtonElement>('[data-control="composer-collapse"]')!.click())
    expect(region()).toBeNull()
    expect(document.activeElement).toBe(chip('petition'))
  })

  it('Safety hands off to the map without expanding a form', () => {
    act(() => host.querySelector<HTMLButtonElement>('[data-testid="composer-safety-alert-btn"]')!.click())
    expect(onSafety).toHaveBeenCalledTimes(1)
    expect(region()).toBeNull()
    expect(h.logEvent).toHaveBeenCalledWith('feed.composer.open', { post_type: 'safety', width_bucket: 'lg' })
  })
})
