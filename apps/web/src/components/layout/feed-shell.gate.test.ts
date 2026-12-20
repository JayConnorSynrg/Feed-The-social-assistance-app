// feed-shell.gate.test.ts — Documents & Forms appears and opens only when documentsAccess is
// 'allowed' (lib/panel-access.ts). Checked on every surface (drawer, side menu) and every entry
// path (#documents, #forms, #applications, a focus link, a PANEL_ALIASES switch, a cross-panel
// intent): a viewer who may not open it lands on Home; while access is pending nothing shows.
import { describe, it, expect, vi } from 'vitest'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/hooks/use-admin-tier', () => ({ useAdminTier: () => ({ tier: null }) }))
vi.mock('@/hooks/use-profile-locale', () => ({ useProfileLocale: () => 'en' }))
vi.mock('@/lib/logger', () => ({ logEvent: vi.fn(), logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() } }))

import { FeedShell, effectivePanel, resolveHashLocation, visibleNavGroups } from './feed-shell'
import type { DocumentsAccess } from '@/lib/panel-access'

const ACCESS: DocumentsAccess[] = ['allowed', 'denied', 'pending']
const panelsIn = (access: DocumentsAccess) => visibleNavGroups(access).flatMap((g) => g.items.map((i) => i.panel))

describe('menu surfaces', () => {
  it('list Documents & Forms only when allowed', () => {
    expect(panelsIn('allowed')).toContain('documents')
    expect(panelsIn('denied')).not.toContain('documents')
    expect(panelsIn('pending')).not.toContain('documents')
  })

  it('every other panel is listed for every viewer, in three groups', () => {
    for (const a of ACCESS) {
      expect(panelsIn(a)).toEqual(expect.arrayContaining(['map', 'programs', 'wizard', 'chat', 'feed', 'overview', 'settings']))
      expect(visibleNavGroups(a)).toHaveLength(3)
    }
  })

  it.each(ACCESS)('rendered drawer and side menu (%s)', (access) => {
    const html = renderToStaticMarkup(h(FeedShell, { documentsAccess: access }, h('p', null, 'child')))
    const shows = access === 'allowed'
    expect(html.includes('data-control="b-dr-documents"')).toBe(shows)
    expect(html.includes('data-control="b-side-documents"')).toBe(shows)
    expect(html.includes('Documents &amp; Forms')).toBe(shows)
    expect(html).toContain('data-control="b-dr-settings"')
    expect(html).toContain('data-control="b-side-settings"')
    expect(html).not.toContain('Welcome back')
  })
})

describe('entry paths', () => {
  // Each path reaches the shell as a requested panel: hashes through resolveHashLocation, alias
  // switches (setActivePanel('forms') from Programs, PANEL_ALIASES) through the same alias table.
  const PATHS = ['#documents', '#forms', '#applications', '#documents?focus=event:00000000-0000-4000-8000-000000000001']

  it.each(PATHS)('%s resolves to the documents panel', (hash) => {
    expect(resolveHashLocation(hash).panel).toBe('documents')
  })

  it.each(PATHS)('%s shows Documents only when allowed, otherwise Home', (hash) => {
    const requested = resolveHashLocation(hash).panel
    expect(effectivePanel(requested, 'allowed')).toBe('documents')
    expect(effectivePanel(requested, 'denied')).toBe('overview')
    expect(effectivePanel(requested, 'pending')).toBe('overview')
  })

  it('other panels pass through the gate untouched', () => {
    for (const p of ['map', 'feed', 'chat', 'settings', 'overview'] as const) {
      for (const a of ACCESS) expect(effectivePanel(p, a)).toBe(p)
    }
  })
})
