// apps/web/e2e/mobile-sections-petitions.spec.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The Petitions section as variant D (docs/design/mobile/sections) for a logged-out visitor on
// touch phones (320x568, 390x844, 844x390) and at 1280x800, on route-mocked data (zero writes):
// the section opens from the ☰ drawer without loading petitions again (the feed's one load serves
// it); a search filters the tiles with a persistent result count; focusing it shows the cause
// chips; a chip filters; All / Signed switches the view; Details opens the tile in place with focus
// kept on it; Sign is shown as the sign-in prompt (no Sign button); the FAQ opens. No sideways
// scroll; primary targets ≥44px, every target ≥24px; Arabic runs right-to-left. A signed-in member
// (session + profile route-mocked) sees "Signing as" and the retention notice next to Sign on load.
import { test, expect, type Page } from '@playwright/test'

const PHONES = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]
const PRIMARY = ['search', 'cat-chip', 'pet-tab', 'tile-details', 'sign', 'withdraw', 'faq', 'signin-prompt']

const P1 = '11111111-1111-4111-8111-111111111111'
const P2 = '22222222-2222-4222-8222-222222222222'
const P3 = '33333333-3333-4333-8333-333333333333'
function petition(id: string, title: string, summary: string, cause_category: string | null, target_signatures: number) {
  return {
    id, title, summary, body: summary, cause_category, external_ref: null, target_signatures, body_version_hash: 'h',
    status: 'approved', created_by: null, created_at: '2026-12-01T00:00:00Z', updated_at: null, exported_at: null, exported_by: null,
  }
}
const PETITIONS = [
  petition(P1, 'Add a lighted crosswalk at Pine & Maple', 'Families walking to the school bus cross four lanes with no signal.', 'infrastructure', 100),
  petition(P2, 'Keep the Intervale community gardens open', 'The garden plots feed forty households every summer.', 'land_rights', 50),
  petition(P3, 'Longer library hours on Saturdays', 'Open the branch until six.', null, 0),
]
const COUNTS: Record<string, number> = { [P1]: 38, [P2]: 1, [P3]: 7 }

async function mockData(page: Page) {
  const hits = { lists: 0, writes: [] as string[] }
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  await page.route('**/api/petitions/sign', (route) => {
    hits.writes.push('POST /api/petitions/sign')
    return route.abort()
  })
  await page.route('**/rest/v1/**', (route) => {
    const req = route.request()
    const path = new URL(req.url()).pathname.split('/rest/v1/')[1]
    if (path === 'rpc/get_petition_signature_count') {
      const id = (req.postDataJSON() as { p_petition_id: string }).p_petition_id
      return route.fulfill(json(COUNTS[id] ?? 0))
    }
    if (path === 'rpc/has_signed_petition') return route.fulfill(json(false))
    if (path === 'rpc/withdraw_petition_signature') {
      hits.writes.push('withdraw_petition_signature')
      return route.abort()
    }
    if (path !== 'petitions') return route.fallback()
    if (req.method() !== 'GET' && req.method() !== 'HEAD') {
      hits.writes.push(`${req.method()} petitions`)
      return route.abort()
    }
    hits.lists++
    return route.fulfill(json(PETITIONS))
  })
  return hits
}

async function settled(page: Page) {
  await expect(page.locator('[data-control="b-top-signin"]:visible, [data-control="b-side-signin"]:visible').first()).toBeVisible({ timeout: 45_000 })
}

async function noOverflow(page: Page) {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }))
  expect(sw, 'page scrolls sideways').toBeLessThanOrEqual(cw)
  const clipped = await page.evaluate(() => {
    const region = document.querySelector<HTMLElement>('#feed-panel-petitions')?.firstElementChild as HTMLElement | null
    return region ? region.scrollWidth - region.clientWidth : 0
  })
  expect(clipped, 'section wider than its slot').toBeLessThanOrEqual(0)
}

async function targets(page: Page) {
  const bad = await page.locator('#feed-panel-petitions [data-control]').evaluateAll((els, primary) =>
    els
      .map((el) => ({ c: (el as HTMLElement).dataset.control!, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0)
      .filter(({ c, r }) => (primary.includes(c) ? r.width < 44 || r.height < 44 : r.width < 24 || r.height < 24))
      .map(({ c, r }) => `${c} ${Math.round(r.width)}x${Math.round(r.height)}`),
  PRIMARY)
  expect(bad, 'targets under size').toEqual([])
}

async function openPetitions(page: Page, touch: boolean, hits: { lists: number }) {
  await page.goto('/#feed')
  await settled(page)
  // The feed's one usePetitions() has loaded; opening the section must not load again.
  await expect.poll(() => hits.lists, { timeout: 30_000 }).toBeGreaterThan(0)
  await page.waitForTimeout(500)
  const before = hits.lists
  if (touch) {
    await page.locator('[data-control="b-menu"]').tap()
    await page.locator('dialog[open] [data-control="b-dr-section-petitions"]').tap()
  } else {
    await page.locator('[data-control="b-side-section-petitions"]').click()
  }
  const panel = page.locator('#feed-panel-petitions')
  await expect(panel.locator('article').first()).toBeVisible({ timeout: 45_000 })
  await page.waitForTimeout(500)
  expect(hits.lists, 'opening Petitions loaded the list again').toBe(before)
  return panel
}

async function journey(page: Page, touch: boolean) {
  const hits = await mockData(page)
  const panel = await openPetitions(page, touch, hits)
  const tap = (loc: ReturnType<Page['locator']>) => (touch ? loc.tap() : loc.click())
  await expect(panel.getByRole('heading', { level: 2, name: 'Community Petitions' })).toBeVisible()
  await expect(panel.locator('article')).toHaveCount(3)
  await expect(panel.locator('article h3').first()).toHaveText(PETITIONS[0].title)
  // The large count and the sentence.
  const first = panel.locator('article', { hasText: 'lighted crosswalk' })
  await expect(first).toContainText('38 of 100 signatures')
  await expect(first.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '38')
  await noOverflow(page)
  await targets(page)

  // Search: title or summary; the count names the result once typing pauses.
  const search = panel.getByRole('searchbox', { name: 'Search petitions' })
  await tap(search)
  await search.fill('garden')
  await expect(panel.locator('article')).toHaveCount(1)
  await expect(panel.locator('article h3')).toHaveText(PETITIONS[1].title)
  await expect(panel.getByTestId('petitions-result-count')).toHaveText('1 of 3 petitions')
  await search.fill('')
  await expect(panel.locator('article')).toHaveCount(3)

  // Chips: the two causes present, in vocabulary order; a chip filters.
  const group = panel.getByRole('radiogroup', { name: 'Category' })
  await expect(group.getByRole('radio')).toHaveText(['All', 'Land Rights', 'Infrastructure'])
  const chip = group.getByRole('radio', { name: 'Infrastructure' })
  await tap(chip)
  await expect(chip).toHaveAttribute('aria-checked', 'true')
  await expect(panel.locator('article')).toHaveCount(1)
  await expect(panel.getByTestId('petitions-result-count')).toHaveText('1 of 3 petitions')
  await noOverflow(page)
  await targets(page)

  // All / Signed: nothing signed yet; the filter applies inside the view.
  const signedTab = panel.getByRole('tab', { name: 'Signed' })
  await tap(signedTab)
  await expect(signedTab).toHaveAttribute('aria-selected', 'true')
  await expect(panel.locator('#petitions-panel-signed')).toContainText('No signed petitions yet')
  await tap(panel.getByRole('tab', { name: 'All petitions' }))
  await tap(group.getByRole('radio', { name: 'All' }))
  await expect(panel.locator('article')).toHaveCount(3)

  // Details opens in place; focus stays on it; the summary shows once.
  const details = first.getByRole('button', { name: `Details, ${PETITIONS[0].title}` })
  await tap(details)
  await expect(details).toHaveAttribute('aria-expanded', 'true')
  await expect(first.getByRole('button', { name: `Hide details, ${PETITIONS[0].title}` })).toBeFocused()
  await expect(first.getByText(PETITIONS[0].summary)).toBeVisible()
  await noOverflow(page)
  await targets(page)

  // A logged-out visitor: Sign is the sign-in prompt, never a Sign button.
  await expect(panel.locator('[data-control="sign"], [data-control="withdraw"]')).toHaveCount(0)
  await expect(panel.getByText('Sign in to add your verified signature of support to any petition.')).toBeVisible()
  await expect(panel.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')

  // FAQ.
  const faq = panel.getByTestId('petition-faq-toggle')
  await tap(faq)
  await expect(faq).toHaveAttribute('aria-expanded', 'true')
  await expect(panel.getByTestId('petition-faq-content')).toBeVisible()
  await noOverflow(page)
  await targets(page)
  expect(hits.writes, 'no writes').toEqual([])
}

for (const viewport of PHONES) {
  test.describe(`petitions section ${viewport.width}x${viewport.height} (touch)`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true })
    test('search, chip, All / Signed, Details, sign-in prompt, FAQ; no second load', async ({ page }) => {
      await journey(page, true)
    })
  })
}

// A signed-in member, with the session and profile route-mocked in the browser (no sign-in, zero
// writes): what a signature records is visible on load next to Sign, with Details still closed.
async function mockMember(page: Page) {
  const ref = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).hostname.split('.')[0]
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const exp = Math.floor(Date.now() / 1000) + 3600
  const user = {
    id: '99999999-9999-4999-8999-999999999999', aud: 'authenticated', role: 'authenticated', email: 'member@example.test',
    is_anonymous: false, app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-12-01T00:00:00Z',
  }
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, role: 'authenticated', aud: 'authenticated', exp, is_anonymous: false })}.x`
  const session = { access_token: token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user }
  await page.context().addCookies([{ name: `sb-${ref}-auth-token`, value: encodeURIComponent(JSON.stringify(session)), domain: 'localhost', path: '/' }])
  await page.route('**/auth/v1/user', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(user) }))
  await page.route('**/rest/v1/rpc/get_my_profile', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: user.id, full_name: 'Rosa Diaz', user_role: 'seeking', preferred_language: 'en' }) }))
}

for (const viewport of PHONES.slice(0, 2)) {
  test.describe(`petitions sign disclosure ${viewport.width}x${viewport.height} (touch, signed in)`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true })
    test('"Signing as" and the retention notice are visible next to Sign on load', async ({ page }) => {
      const hits = await mockData(page)
      await mockMember(page)
      await page.goto('/#feed')
      await expect.poll(() => hits.lists, { timeout: 45_000 }).toBeGreaterThan(0)
      await page.locator('[data-control="b-menu"]').tap()
      await page.locator('dialog[open] [data-control="b-dr-section-petitions"]').tap()
      const tile = page.locator(`[data-testid="petition-card-${P1}"]`)
      const sign = tile.locator('[data-control="sign"]')
      await expect(sign).toBeVisible({ timeout: 30_000 })
      await expect(tile.locator('[data-control="tile-details"]')).toHaveAttribute('aria-expanded', 'false')
      const disclosure = tile.locator(`[data-testid="sign-disclosure-${P1}"]`)
      await expect(disclosure.getByText('Rosa Diaz')).toBeVisible()
      await expect(disclosure.getByText('are kept as your verified signature of support')).toBeVisible()
      // Directly above the action bar that holds Sign.
      const [d, b] = [await disclosure.boundingBox(), await sign.boundingBox()]
      expect(b!.y - (d!.y + d!.height)).toBeLessThan(24)
      await noOverflow(page)
      await targets(page)
      await page.screenshot({ path: test.info().outputPath(`sign-disclosure-${viewport.width}.png`) })
      expect(hits.writes, 'no writes').toEqual([])
    })
  })
}

test.describe('petitions section 320x568 Arabic (touch)', () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true })
  test('right-to-left, no overflow, tab arrow keys follow reading direction', async ({ page, baseURL }) => {
    const base = new URL(baseURL!)
    await page.context().addCookies([{ name: 'feed_locale', value: 'ar', domain: base.hostname, path: '/' }])
    const hits = await mockData(page)
    const panel = await openPetitions(page, true, hits)
    await expect(panel.locator('div[dir]').first()).toHaveAttribute('dir', 'rtl')
    await noOverflow(page)
    const tabs = panel.getByRole('tab')
    await tabs.first().focus()
    await page.keyboard.press('ArrowLeft') // next tab in right-to-left
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
    await expect(tabs.nth(1)).toBeFocused()
    await noOverflow(page)
  })
})

test.describe('petitions section 1280x800', () => {
  test.use({ viewport: { width: 1280, height: 800 } })
  test('same journey; two columns, the open tile spans both', async ({ page }) => {
    await journey(page, false)
    const panel = page.locator('#feed-panel-petitions')
    const open = await panel.locator('ul > li').filter({ has: page.locator('[aria-expanded="true"]') }).boundingBox()
    const list = await panel.locator('ul').first().boundingBox()
    expect(open!.width).toBeGreaterThan(list!.width * 0.9)
  })
})
