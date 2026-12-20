// @vitest-environment jsdom
// apps/web/src/components/panels/petitions-panel.dom.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The Petitions tile for a signed-in member: what a signature records ("Signing as <name>" and the
// retention notice) is visible on load next to Sign, outside the collapsed Details region; and a
// double tap on the shared Sign / Withdraw button signs once and never withdraws.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, createElement as el, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { PetitionWithMeta, PetitionsState } from '@/hooks/use-petitions'

vi.mock('@/hooks/use-auth', () => ({
  useAuth: () => ({ isAuthenticated: true, isAnonymous: false, profile: { full_name: 'Rosa Diaz' } }),
}))
vi.mock('@/hooks/use-profile-locale', () => ({ useProfileLocale: () => 'en' }))
vi.mock('@/lib/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  logEvent: vi.fn(),
}))

const { PetitionsPanel } = await import('./petitions-panel')

const ID = '11111111-1111-4111-8111-111111111111'
const PETITION = {
  id: ID, title: 'Add a lighted crosswalk', summary: 'Four lanes, no signal.', body: '', cause_category: 'infrastructure',
  external_ref: null, target_signatures: 100, body_version_hash: 'h', status: 'approved', created_by: null,
  created_at: '2026-12-01T00:00:00Z', updated_at: null, exported_at: null, exported_by: null,
  signatureCount: 3, hasSigned: false, isLocked: false,
} as unknown as PetitionWithMeta

const signSpy = vi.fn()
const withdrawSpy = vi.fn()
const calls = () => ({ sign: signSpy.mock.calls.length, withdraw: withdrawSpy.mock.calls.length })

// Holds petition state like usePetitions: sign / withdraw settle on the next microtask (a fast POST).
function Harness() {
  const [p, setP] = useState(PETITION)
  const [signingId, setSigningId] = useState<string | null>(null)
  const settle = async (hasSigned: boolean) => {
    setSigningId(ID)
    await Promise.resolve()
    setP((x) => ({ ...x, hasSigned, signatureCount: x.signatureCount + (hasSigned ? 1 : -1) }))
    setSigningId(null)
  }
  const data = {
    petitions: [p], loading: false, error: null, signingId, signError: null, refresh: vi.fn(),
    sign: (id: string) => { signSpy(id); return settle(true) },
    withdraw: (id: string) => { withdrawSpy(id); return settle(false) },
  } as unknown as PetitionsState
  return el(PetitionsPanel, { data })
}

let root: Root
let host: HTMLDivElement
const wait = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)))

beforeEach(async () => {
  signSpy.mockReset()
  withdrawSpy.mockReset()
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  await act(async () => root.render(el(Harness)))
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const tile = () => host.querySelector<HTMLElement>(`[data-testid="petition-card-${ID}"]`)!
const actionButton = () => tile().querySelector<HTMLButtonElement>('[data-control="sign"], [data-control="withdraw"]')!

/** True when the element and every ancestor up to the tile are not hidden. */
function shown(node: Element): boolean {
  for (let n: Element | null = node; n && n !== host; n = n.parentElement) if ((n as HTMLElement).hidden) return false
  return true
}

describe('PetitionTile sign disclosure', () => {
  it('shows "Signing as <name>" and the retention notice on load, next to Sign, outside Details', () => {
    const signingAs = [...tile().querySelectorAll('p')].find((p) => p.textContent?.startsWith('Signing as'))
    const retention = [...tile().querySelectorAll('p')].find((p) => /are kept as your verified signature of support/.test(p.textContent ?? ""))
    expect(signingAs?.textContent).toContain('Rosa Diaz')
    expect(signingAs && shown(signingAs)).toBe(true)
    expect(retention && shown(retention)).toBe(true)
    const details = tile().querySelector('[data-control="tile-details"]')!
    expect(details.getAttribute('aria-expanded')).toBe('false')
    // Directly before the action bar holding Sign.
    const disclosure = tile().querySelector(`[data-testid="sign-disclosure-${ID}"]`)!
    expect(disclosure.contains(signingAs!) && disclosure.contains(retention!)).toBe(true)
    expect(disclosure.nextElementSibling?.contains(actionButton())).toBe(true)
  })
})

describe('PetitionTile double tap', () => {
  it('a second tap 100 ms after a fast sign neither withdraws nor signs again', async () => {
    const btn = actionButton()
    btn.focus()
    await act(async () => btn.click())
    await wait(100)
    expect(actionButton()).toBe(btn) // same element, so focus stayed on it
    expect(document.activeElement).toBe(btn)
    expect(btn.dataset.control).toBe('withdraw')
    expect(btn.getAttribute('aria-disabled')).toBe('true')
    await act(async () => btn.click())
    await wait(10)
    expect(calls()).toEqual({ sign: 1, withdraw: 0 })
  })

  it('after the window Withdraw works, and the guard applies after a withdraw too', async () => {
    const btn = actionButton()
    await act(async () => btn.click())
    await wait(650)
    expect(btn.getAttribute('aria-disabled')).toBeNull()
    await act(async () => btn.click())
    await wait(100)
    expect(btn.dataset.control).toBe('sign')
    await act(async () => btn.click())
    await wait(10)
    expect(calls()).toEqual({ sign: 1, withdraw: 1 })
  })
})
