// @vitest-environment jsdom
// apps/web/src/app/page.access.dom.test.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// Documents & Forms gate, end to end through HomePage (page.tsx → FeedShell → panels) with useAuth
// driven through real sequences: a pending profile read settles to seeking / both / providing / a
// failed read, and a role changes under an open Documents panel. Also the Programs "Start
// application" entry, which reads documentsAccess from the shell context. Panels other than
// Programs are stubs that record their mounts.

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, createElement as el } from 'react'
import { createRoot, type Root } from 'react-dom/client'

type Auth = {
  loading: boolean
  profileSettled: boolean
  isAuthenticated: boolean
  isAnonymous: boolean
  user: { id: string; email: string } | null
  profile: { full_name: string; user_role: string } | null
  signOut: () => void
}
const h = vi.hoisted(() => ({
  auth: null as unknown as Auth,
  homeMounts: 0,
  docsMounts: 0,
  logEvent: vi.fn(),
}))

vi.mock('@/hooks/use-auth', () => ({ useAuth: () => h.auth }))
vi.mock('@/hooks/use-profile-locale', () => ({ useProfileLocale: () => 'en' }))
vi.mock('@/hooks/use-admin-tier', () => ({ useAdminTier: () => ({ tier: null }) }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('next/dynamic', () => ({ default: () => () => null }))
vi.mock('@/lib/logger', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
  logEvent: (...a: unknown[]) => h.logEvent(...a),
}))

vi.mock('@/components/panels/overview-panel', async () => {
  const { createElement, useEffect } = await import('react')
  return {
    OverviewPanel: () => {
      useEffect(() => { h.homeMounts++ }, [])
      return createElement('div', { 'data-testid': 'home' })
    },
  }
})
vi.mock('@/components/panels/documents-panel', async () => {
  const { createElement, useEffect } = await import('react')
  return {
    DocumentsPanel: () => {
      useEffect(() => { h.docsMounts++ }, [])
      return createElement('div', { 'data-testid': 'docs' })
    },
  }
})
vi.mock('@/components/panels/chat-panel', () => ({ ChatPanel: () => null }))
vi.mock('@/components/panels/feed-panel', () => ({ FeedPanel: () => null }))
vi.mock('@/components/panels/settings-panel', () => ({ SettingsPanel: () => null }))
vi.mock('@/components/panels/wizard-panel', () => ({ WizardPanel: () => null }))

// Programs is real; its data hooks return one program with an application form (food) and a phone.
const PROGRAM = {
  id: 'p1', name: 'Pantry', description: 'Groceries', category: 'food', city: 'Oakland', state: 'CA',
  is_verified: true, eligibility_requirements: null, services_offered: [], phone: '+1 510 555 0100',
  email: null, website: null, hours_of_operation: null, application_url: null, application_form_url: null, address_line1: null,
}
vi.mock('@/hooks/use-program-browser', () => ({
  useProgramBrowser: () => ({
    programs: [PROGRAM], categories: [{ name: 'food', count: 1 }], isLoading: false, error: null,
    filters: { category: null, search: '', state: 'CA' }, setFilters: vi.fn(), totalCount: 1,
  }),
}))
vi.mock('@/hooks/use-resource-search', () => ({ useResourceSearch: () => ({ results: [], loading: false, error: null }), searchRowToResourceRow: (r: unknown) => r }))
vi.mock('@/hooks/use-saved-resources', () => ({
  useSavedResources: () => ({ savedResources: [], isLoading: false, error: null, removeResource: vi.fn(), saveResource: vi.fn(), isResourceSaved: () => false }),
}))
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({}) }))
vi.mock('@/lib/post-rpc', () => ({ createPost: async () => ({ ok: true }) }))

import HomePage from './page'

const signedIn = (profile: Auth['profile'], profileSettled = true): Auth => ({
  loading: false, profileSettled, isAuthenticated: true, isAnonymous: false,
  user: { id: 'u1', email: 'jo@example.org' }, profile, signOut: vi.fn(),
})
const PENDING = signedIn(null, false)
const seeker = (role: string) => signedIn({ full_name: 'Jo', user_role: role })

let container: HTMLDivElement
let root: Root
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/** Render HomePage with the given auth state; every call is a new useAuth answer. */
async function show(auth: Auth) {
  h.auth = auth
  await act(async () => root.render(el(HomePage)))
}
const q = (id: string) => container.querySelector(`[data-testid="${id}"]`)
const title = () => document.querySelector('header p')?.textContent
const region = () => document.querySelector('[role="region"]')?.getAttribute('aria-label')
const deeplinkRows = () =>
  h.logEvent.mock.calls.filter(([name, labels]) => name === 'nav.panel.switch' && (labels as { source: string }).source === 'deeplink')

beforeEach(() => {
  h.homeMounts = 0
  h.docsMounts = 0
  h.logEvent.mockReset()
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.removeAttribute('open') }
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.restoreAllMocks()
})

describe('HomePage: #documents while the profile read settles', () => {
  it.each(['seeking', 'both'])('(a/b) pending → %s: Documents opens, hash stays, Home never renders', async (role) => {
    window.history.replaceState(null, '', '/#documents')
    await show(PENDING)
    expect(q('docs')).toBeNull()
    expect(q('home')).toBeNull()
    // F3(3): while pending the top bar and region name the requested panel, not Home.
    expect(title()).toBe('Documents & Forms')
    expect(region()).toBe('Documents & Forms')
    expect(container.querySelector('[data-control="b-cta-map"]')).toBeNull()
    expect(deeplinkRows()).toHaveLength(0)

    await show(seeker(role))
    expect(q('docs')).not.toBeNull()
    expect(window.location.hash).toBe('#documents')
    expect(h.homeMounts).toBe(0)
    // F4: one deeplink row for the page load, naming the panel shown.
    expect(deeplinkRows()).toHaveLength(1)
    expect(deeplinkRows()[0][1]).toMatchObject({ panel: 'documents', source: 'deeplink' })
  })

  it('(c) pending → providing → failed read: Home, #overview, one deeplink row naming overview', async () => {
    window.history.replaceState(null, '', '/#documents')
    const replace = vi.spyOn(window.history, 'replaceState')
    await show(PENDING)
    await show(seeker('providing'))
    expect(q('home')).not.toBeNull()
    expect(q('docs')).toBeNull()
    expect(replace.mock.calls.some((c) => c[2] === '#overview')).toBe(true)
    expect(window.location.hash).toBe('#overview')

    await show(signedIn(null, true)) // the profile read failed: settled with no row
    expect(q('home')).not.toBeNull()
    expect(h.docsMounts).toBe(0)
    expect(deeplinkRows()).toHaveLength(1)
    expect(deeplinkRows()[0][1]).toMatchObject({ panel: 'overview', source: 'deeplink' })
  })

  it('(d) a seeker on Documents whose role becomes providing: Documents unmounts', async () => {
    window.history.replaceState(null, '', '/#documents')
    await show(seeker('seeking'))
    expect(q('docs')).not.toBeNull()
    await show(seeker('providing'))
    expect(q('docs')).toBeNull()
    expect(q('home')).not.toBeNull()
  })
})

describe('HomePage: Programs "Start application" follows documentsAccess', () => {
  const startButton = () => container.querySelector('[data-testid="program-start-application-p1"]')
  const contactLink = () => [...container.querySelectorAll('a')].find((a) => a.textContent?.trim() === 'Contact Directly')
  async function openTile() {
    await act(async () => (container.querySelector('[data-testid="program-card-p1"] button') as HTMLButtonElement).click())
  }

  it('(e) present when allowed', async () => {
    window.history.replaceState(null, '', '/#programs')
    await show(seeker('both'))
    await openTile()
    expect(startButton()).not.toBeNull()
  })

  it.each([
    ['providing', seeker('providing')],
    ['logged out', { ...signedIn(null), isAuthenticated: false, user: null }],
    ['anonymous guest', { ...signedIn(null), isAnonymous: true }],
  ])('(e) absent when denied (%s): the phone branch shows instead', async (_label, auth) => {
    window.history.replaceState(null, '', '/#programs')
    await show(auth as Auth)
    await openTile()
    expect(startButton()).toBeNull()
    expect(contactLink()).toBeDefined()
  })

  it('pending → allowed: neither the phone link nor the button flashes out', async () => {
    window.history.replaceState(null, '', '/#programs')
    await show(PENDING)
    await openTile()
    expect(startButton()).toBeNull()
    expect(contactLink()).toBeUndefined()
    await show(seeker('seeking'))
    expect(startButton()).not.toBeNull()
  })
})

describe('drawer opener (F3)', () => {
  it('the avatar names the member, says it opens a dialog, and gets focus back on close', async () => {
    window.history.replaceState(null, '', '/#overview')
    await show(seeker('seeking'))
    const avatar = container.querySelector<HTMLButtonElement>('[data-control="b-top-avatar"]')!
    expect(avatar.getAttribute('aria-label')).toMatch(/^Jo, /)
    expect(avatar.getAttribute('aria-haspopup')).toBe('dialog')
    expect(avatar.getAttribute('aria-expanded')).toBe('false')
    await act(async () => avatar.click())
    expect(avatar.getAttribute('aria-expanded')).toBe('true')
    const dialog = document.querySelector('dialog')!
    expect(dialog.querySelector('nav')?.hasAttribute('aria-label')).toBe(false)
    await act(async () => {
      dialog.close()
      dialog.dispatchEvent(new Event('close'))
    })
    expect(document.activeElement).toBe(avatar)
    expect(avatar.getAttribute('aria-expanded')).toBe('false')
  })
})
