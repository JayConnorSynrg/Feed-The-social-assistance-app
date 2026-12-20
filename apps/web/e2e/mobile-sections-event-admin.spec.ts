// apps/web/e2e/mobile-sections-event-admin.spec.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// Sections PR-4 (variant C/D): an organization admin manages an event from its Events tile on a
// phone. ⋯ opens C's popover; Edit event, Add dates and Cancel date open in-panel views under the
// section heading (an h3, Back, a pinned footer — no dialog), and Back or a save returns to the
// agenda with focus on the same ⋯. The session, the admin's organization and every read are
// route-mocked; every write is mocked and counted (zero real writes): one admin_update_event per
// Save, none on Back, one cancel_event_occurrence per confirmation. 320 / 390 / 844×390 (touch) and
// 1280; Arabic right-to-left at 320; a member sees no ⋯.

import { test, expect, type Page, type Locator } from '@playwright/test'

const E1 = '11111111-1111-4111-8111-111111111111'
const ORG = '22222222-2222-4222-8222-222222222222'
const OCC_ID = '33333333-3333-4333-8333-333333333333'
const DAY = 24 * 3600_000
const START = new Date(Math.ceil((Date.now() + 2 * DAY) / 3600_000) * 3600_000).toISOString()
const END = new Date(Date.parse(START) + 2 * 3600_000).toISOString()
const EVENT = {
  id: E1, org_id: ORG, title: 'Saturday Food Pantry', event_type: 'pantry', description: 'Fresh produce and staples.',
  location_name: 'Riverside Center', city: 'Burlington', state: 'VT', requires_registration: false, time_zone: 'America/New_York',
  recurrence: null, organization: { id: ORG, name: 'Riverside Mutual Aid' }, announce_days_before: 7, is_active: true,
  series_start_local: null, series_duration: null,
}
const OCC = {
  id: OCC_ID, event_id: E1, starts_at: START, ends_at: END, status: 'upcoming', cancel_reason: null, notes: null, capacity: 60, source: 'manual',
  event: EVENT,
}

type Role = 'org_admin' | 'platform_admin' | 'member'

async function mockAll(page: Page, role: Role, lang = 'en') {
  const writes: string[] = []
  const logs: string[] = []
  const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })
  const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0]
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const exp = Math.floor(Date.now() / 1000) + 3600
  const user = {
    id: '99999999-9999-4999-8999-999999999999', aud: 'authenticated', role: 'authenticated', email: 'admin@example.test',
    is_anonymous: false, app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-12-01T00:00:00Z',
  }
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, role: 'authenticated', aud: 'authenticated', exp, is_anonymous: false })}.x`
  const session = { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user }
  await page.context().addCookies([{ name: `sb-${ref}-auth-token`, value: encodeURIComponent(JSON.stringify(session)), domain: 'localhost', path: '/' }])
  await page.route('**/auth/v1/**', (route) => route.fulfill(json(user)))
  await page.route('**/api/client-log', (route) => {
    logs.push(route.request().postData() ?? '')
    return route.fulfill({ status: 204, body: '' })
  })
  await page.route('**/rest/v1/**', (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname.split('/rest/v1/')[1]
    const select = url.searchParams.get('select') ?? ''
    if (path.startsWith('rpc/')) {
      const fn = path.slice(4)
      switch (fn) {
        case 'upcoming_events':
          return route.fulfill(json([{ event_id: E1, occurrence_id: OCC_ID, starts_at: START, ends_at: END, cancelled_occurrence_id: null, cancelled_starts_at: null }]))
        case 'get_my_profile':
          return route.fulfill(json({ id: user.id, full_name: 'Rosa Diaz', user_role: 'providing', preferred_language: lang }))
        case 'current_user_tier':
          return route.fulfill(json(role === 'platform_admin' ? 'platform_admin' : 'member'))
        case 'is_founder':
          return route.fulfill(json(false))
        case 'get_admin_org_list':
          return route.fulfill(json(role === 'org_admin' ? [{ id: ORG, name: 'Riverside Mutual Aid' }] : []))
        case 'my_anonymous_claims':
        case 'preview_event_recurrence':
          return route.fulfill(json([]))
        case 'admin_update_event':
          writes.push(fn)
          return route.fulfill(json(E1))
        case 'add_event_dates':
          writes.push(fn)
          return route.fulfill(json(1))
        case 'cancel_event_occurrence':
          writes.push(fn)
          return route.fulfill(json(null))
        default:
          // Any other function: answered empty (reads) — nothing reaches the database.
          return route.fulfill(json(null))
      }
    }
    if (req.method() !== 'GET' && req.method() !== 'HEAD') {
      writes.push(`${req.method()} ${path}`)
      return route.fulfill(json(null, 201))
    }
    const single = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
    if (path === 'assistance_events') {
      if (select.includes('series_start_local')) {
        const row = { ...EVENT, next: [{ starts_at: START, ends_at: END }] }
        return route.fulfill(json(single ? row : [row]))
      }
      return route.fulfill(json([{ id: E1, next: [{ id: OCC_ID, starts_at: START, ends_at: END, status: 'upcoming' }] }]))
    }
    if (path === 'event_occurrences') return route.fulfill(json([OCC]))
    return route.fulfill(json(single ? null : []))
  })
  return { writes, logs }
}

async function noOverflow(page: Page) {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }))
  expect(sw, 'page scrolls sideways').toBeLessThanOrEqual(cw)
  const clipped = await page.evaluate(() => {
    const region = document.querySelector<HTMLElement>('#feed-panel-events')
    return region ? region.scrollWidth - region.clientWidth : 0
  })
  expect(clipped, 'section wider than its slot').toBeLessThanOrEqual(0)
}

async function openEvents(page: Page, touch: boolean) {
  await page.goto('/#feed')
  if (touch) {
    await page.locator('[data-control="b-menu"]').tap({ timeout: 45_000 })
    await page.locator('dialog[open] [data-control="b-dr-section-events"]').tap()
  } else {
    await page.locator('[data-control="b-side-section-events"]').click({ timeout: 45_000 })
  }
  const panel = page.locator('#feed-panel-events')
  await expect(panel.locator(`article[data-occurrence-id="${OCC_ID}"]`).first()).toBeVisible({ timeout: 45_000 })
  return panel
}

/** The pinned footer is on screen, its buttons ≥44px, nothing sideways. */
async function footerPinned(page: Page, view: Locator) {
  const footer = view.locator('[data-testid="event-form-footer"]')
  await expect(footer).toBeVisible()
  const vh = page.viewportSize()!.height
  const box = await footer.boundingBox()
  expect(box!.y + box!.height, 'footer bottom on screen').toBeLessThanOrEqual(vh + 1)
  expect(box!.y, 'footer top on screen').toBeGreaterThanOrEqual(0)
  for (const b of await footer.locator('button').all()) {
    const r = (await b.boundingBox())!
    expect(r.height, 'footer button height').toBeGreaterThanOrEqual(44)
    expect(r.width).toBeGreaterThanOrEqual(44)
  }
  await noOverflow(page)
}

async function choose(page: Page, panel: Locator, touch: boolean, item: string) {
  const trigger = panel.locator(`[data-testid="event-menu-${E1}"]`).first()
  await expect(trigger).toBeVisible({ timeout: 30_000 })
  const t = (await trigger.boundingBox())!
  expect(Math.round(t.width)).toBeGreaterThanOrEqual(44)
  expect(Math.round(t.height)).toBeGreaterThanOrEqual(44)
  await (touch ? trigger.tap() : trigger.click())
  const menu = page.getByRole('menu')
  await expect(menu).toBeVisible()
  await expect(page.locator('[data-control="menu-scrim"]')).toHaveCount(1)
  const mi = menu.getByRole('menuitem', { name: item })
  const r = (await mi.boundingBox())!
  expect(r.height).toBeGreaterThanOrEqual(44)
  await (touch ? mi.tap() : mi.click())
  return trigger
}

async function journey(page: Page, touch: boolean) {
  const hits = await mockAll(page, 'org_admin')
  const panel = await openEvents(page, touch)
  const tap = (l: Locator) => (touch ? l.tap() : l.click())

  // Edit event → change the title → Save: exactly one admin_update_event; back on the agenda, focus on ⋯.
  const trigger = await choose(page, panel, touch, 'Edit event')
  const view = panel.locator('[data-testid="event-admin-view"]')
  await expect(view).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('[role="dialog"]:visible, [role="alertdialog"]:visible')).toHaveCount(0)
  await expect(panel.getByRole('heading', { level: 2 })).toBeVisible()
  await expect(view.getByRole('heading', { level: 3, name: 'Edit event' })).toBeFocused()
  await expect(panel.locator('[data-testid="events-agenda"]')).toBeHidden()
  await footerPinned(page, view)
  await page.screenshot({ path: test.info().outputPath('edit-view.png') })
  const title = view.getByLabel('Title', { exact: false }).first()
  await title.fill('Saturday Food Pantry (moved inside)')
  const save = view.getByRole('button', { name: 'Save changes' })
  await footerPinned(page, view)
  await tap(save)
  await expect(view).toHaveCount(0, { timeout: 15_000 })
  expect(hits.writes).toEqual(['admin_update_event'])
  await expect(trigger).toBeFocused()

  // Add dates → Back: nothing saved, focus on ⋯.
  await choose(page, panel, touch, 'Add dates')
  await expect(view.getByRole('heading', { level: 3 })).toBeFocused()
  await footerPinned(page, view)
  await tap(view.locator('[data-control="view-back"]'))
  await expect(view).toHaveCount(0)
  await expect(trigger).toBeFocused()
  expect(hits.writes).toEqual(['admin_update_event'])

  // Cancel date → confirm: exactly one cancel_event_occurrence.
  await choose(page, panel, touch, 'Cancel date')
  await expect(view.getByRole('heading', { level: 3, name: 'Cancel this date?' })).toBeFocused()
  await footerPinned(page, view)
  await tap(view.locator('[data-testid="event-form-footer"]').getByRole('button', { name: 'Cancel date' }))
  await expect(view).toHaveCount(0, { timeout: 15_000 })
  expect(hits.writes).toEqual(['admin_update_event', 'cancel_event_occurrence'])
  // One community.admin.view.open row per view (labels only: no title, no ids of people).
  await expect.poll(() => hits.logs.filter((l) => l.includes('community.admin.view.open')).length, { timeout: 10_000 }).toBe(3)
  const opens = hits.logs.filter((l) => l.includes('community.admin.view.open')).join('\n')
  for (const v of ['edit', 'dates', 'cancel']) expect(opens).toContain(`"view":"${v}"`)
  expect(opens).not.toContain('Saturday Food Pantry')
  return hits
}

const PHONES = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]

for (const viewport of PHONES) {
  test.describe(`event admin views ${viewport.width}x${viewport.height} (touch, org admin)`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true })
    test('⋯ popover → Edit / Add dates / Cancel date as in-panel views; one write per confirmed save', async ({ page }) => {
      await journey(page, true)
    })
  })
}

test.describe('event admin views 1280x800 (org admin)', () => {
  test.use({ viewport: { width: 1280, height: 800 } })
  test('same journey with a mouse', async ({ page }) => {
    await journey(page, false)
  })
})

test.describe('event admin views 390x844 (touch)', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  test('a platform admin gets the same menu', async ({ page }) => {
    await mockAll(page, 'platform_admin')
    const panel = await openEvents(page, true)
    await expect(panel.locator(`[data-testid="event-menu-${E1}"]`).first()).toBeVisible({ timeout: 30_000 })
  })
  test('a member gets no ⋯', async ({ page }) => {
    await mockAll(page, 'member')
    const panel = await openEvents(page, true)
    await page.waitForTimeout(1500)
    await expect(panel.locator(`[data-testid="event-menu-${E1}"]`)).toHaveCount(0)
  })
})

test.describe('event admin views 320x568 Arabic (touch)', () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true })
  test('the view runs right-to-left with no overflow; Escape is Back', async ({ page, baseURL }) => {
    await page.context().addCookies([{ name: 'feed_locale', value: 'ar', domain: new URL(baseURL!).hostname, path: '/' }])
    const hits = await mockAll(page, 'org_admin', 'ar')
    const panel = await openEvents(page, true)
    const trigger = panel.locator(`[data-testid="event-menu-${E1}"]`).first()
    await expect(trigger).toBeVisible({ timeout: 30_000 })
    await trigger.tap()
    await page.getByRole('menuitem').nth(1).tap()
    const view = panel.locator('[data-testid="event-admin-view"]')
    await expect(view).toHaveAttribute('dir', 'rtl')
    await footerPinned(page, view)
    await page.screenshot({ path: test.info().outputPath('dates-view-ar.png') })
    await page.keyboard.press('Escape')
    await expect(view).toHaveCount(0)
    await expect(trigger).toBeFocused()
    expect(hits.writes).toEqual([])
  })
})
