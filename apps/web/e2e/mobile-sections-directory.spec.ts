// apps/web/e2e/mobile-sections-directory.spec.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The Businesses and Organizations sections as variant D (docs/design/mobile/sections) for a
// logged-out visitor on touch phones (320x568, 390x844, 844x390) and at 1280x800, on route-mocked
// data (zero writes): the section opens from the ☰ drawer; a search filters the list with a
// persistent result count; focusing it shows the category / type chips; a chip filters; Details
// opens the tile in place; Call is tel:, Website is an https link in a new tab, Open full page links
// to the /s page. The business cover and hours come from one batched read each. With no category on
// any business (production today) there is no chip row. No sideways scroll; primary targets ≥44px,
// every target ≥24px; Arabic runs right-to-left with the chip arrow keys following it.
import { test, expect, type Page } from '@playwright/test'

const PHONES = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]
const PRIMARY = ['search', 'tile-details', 'call', 'website', 'email', 'open-page', 'add-business', 'add-org', 'cat-chip']

const B1 = '11111111-1111-4111-8111-111111111111'
const B2 = '22222222-2222-4222-8222-222222222222'
const B3 = '33333333-3333-4333-8333-333333333333'
const O1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const O2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const O3 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'

const PIXEL = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='
function business(id: string, name: string, over: Record<string, unknown>) {
  return {
    id, name, description: null, org_type: 'business', address: null, city: 'Rutland', state: 'VT', zip_code: null,
    phone: null, email: null, website: null, business_category: null, cost_model: null, service_radius_miles: null,
    attributes: {}, social_links: {}, location: null, resource_id: null, business_photos: [], ...over,
  }
}
function org(id: string, name: string, over: Record<string, unknown>) {
  return { id, name, description: null, org_type: 'community', address: null, city: 'Rutland', state: 'VT', zip_code: null, phone: null, email: null, website: null, location: null, resource_id: null, is_active: true, ...over }
}
const BUSINESSES = [
  business(B1, 'Corner Cafe', { business_category: 'food', phone: '802-555-0100', website: 'cornercafe.example', email: 'hi@cornercafe.example', description: 'Soup and bread every day.' }),
  business(B2, 'Bike Co-op', { business_category: 'transportation', address: '1 Main St' }),
  business(B3, 'Thrift Shop', {}),
]
const ORGS = [
  org(O1, 'Food Shelf', { org_type: 'food_bank', phone: '802-555-0111', website: 'https://foodshelf.example' }),
  org(O2, 'Shelter House', { org_type: 'shelter' }),
  org(O3, 'Neighbors Hub', { org_type: 'community', website: 'neighbors.example' }),
]
const ALL_WEEK = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ org_id: B1, day_of_week: d, open_time: '00:00:00', close_time: '23:59:00' }))

async function mockData(page: Page, opts: { businesses?: unknown[] } = {}) {
  const hits = { lists: 0, photos: 0, hours: 0, writes: [] as string[] }
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  await page.route('**/rest/v1/**', (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const table = url.pathname.split('/rest/v1/')[1]
    if (!['organizations', 'business_photos', 'business_hours'].includes(table)) return route.fallback()
    if (req.method() !== 'GET' && req.method() !== 'HEAD') {
      hits.writes.push(`${req.method()} ${table}`)
      return route.abort()
    }
    if (table === 'business_photos') {
      hits.photos++
      return route.fulfill(json([{ org_id: B1, url: PIXEL }]))
    }
    if (table === 'business_hours') {
      hits.hours++
      return route.fulfill(json(ALL_WEEK))
    }
    const type = url.searchParams.get('org_type') ?? ''
    if (type === 'eq.business') {
      hits.lists++
      return route.fulfill(json(opts.businesses ?? BUSINESSES))
    }
    if (type.startsWith('in.')) return route.fulfill(json(ORGS))
    return route.fallback()
  })
  return hits
}

async function settled(page: Page) {
  await expect(page.locator('[data-control="b-top-signin"]:visible, [data-control="b-side-signin"]:visible').first()).toBeVisible({ timeout: 45_000 })
}

type Section = 'businesses' | 'organizations'

async function openSection(page: Page, section: Section, viaDrawer: boolean) {
  await page.goto('/#feed')
  await settled(page)
  if (viaDrawer) {
    await page.locator('[data-control="b-menu"]').tap()
    await page.locator(`dialog[open] [data-control="b-dr-section-${section}"]`).tap()
  } else {
    await page.locator(`[data-control="b-side-section-${section}"]`).click()
  }
  const panel = page.locator(`#feed-panel-${section}`)
  await expect(panel.locator('article').first()).toBeVisible({ timeout: 45_000 })
  return panel
}

async function noOverflow(page: Page, section: Section) {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }))
  expect(sw, 'page scrolls sideways').toBeLessThanOrEqual(cw)
  const clipped = await page.evaluate((id) => {
    const region = document.querySelector<HTMLElement>(id)?.firstElementChild as HTMLElement | null
    return region ? region.scrollWidth - region.clientWidth : 0
  }, `#feed-panel-${section}`)
  expect(clipped, 'section wider than its slot').toBeLessThanOrEqual(0)
}

async function targets(page: Page, section: Section) {
  const bad = await page.locator(`#feed-panel-${section} [data-control]`).evaluateAll((els, primary) =>
    els
      .map((el) => ({ c: (el as HTMLElement).dataset.control!, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0)
      .filter(({ c, r }) => (primary.includes(c) ? r.width < 44 || r.height < 44 : r.width < 24 || r.height < 24))
      .map(({ c, r }) => `${c} ${Math.round(r.width)}x${Math.round(r.height)}`),
  PRIMARY)
  expect(bad, 'targets under size').toEqual([])
}

const CASE = {
  businesses: { heading: 'Local Businesses', search: 'Search businesses', query: 'soup', match: 'Corner Cafe', chip: 'Food', unit: 'businesses', first: 'Corner Cafe', href: `/s/business/${B1}`, tel: 'tel:802-555-0100', web: 'https://cornercafe.example' },
  organizations: { heading: 'Local Organizations', search: 'Search organizations', query: 'shelter', match: 'Shelter House', chip: 'Food bank', unit: 'organizations', first: 'Food Shelf', href: `/s/organization/${O1}`, tel: 'tel:802-555-0111', web: 'https://foodshelf.example' },
} as const

async function journey(page: Page, section: Section, touch: boolean) {
  const c = CASE[section]
  const hits = await mockData(page)
  const panel = await openSection(page, section, touch)
  const tap = (loc: ReturnType<Page['locator']>) => (touch ? loc.tap() : loc.click())
  await expect(panel.getByRole('heading', { level: 2, name: c.heading })).toBeVisible()
  await expect(panel.locator('article')).toHaveCount(3)
  await noOverflow(page, section)
  await targets(page, section)

  // Search: the list filters; the count names the result once typing pauses.
  const search = panel.getByRole('searchbox', { name: c.search })
  await tap(search)
  await search.fill(c.query)
  await expect(panel.locator('article')).toHaveCount(1)
  await expect(panel.locator('article h3')).toHaveText(c.match)
  await expect(panel.getByTestId(`${section}-result-count`)).toHaveText(`1 of 3 ${c.unit}`)
  await search.fill('')
  await expect(panel.locator('article')).toHaveCount(3)

  // Chips: shown once the search was focused; a chip filters and is the checked radio.
  const group = panel.getByRole('radiogroup')
  await expect(group).toBeVisible()
  const chip = group.getByRole('radio', { name: c.chip })
  await tap(chip)
  await expect(chip).toHaveAttribute('aria-checked', 'true')
  await expect(panel.locator('article')).toHaveCount(1)
  await expect(panel.getByTestId(`${section}-result-count`)).toHaveText(`1 of 3 ${c.unit}`)
  await noOverflow(page, section)
  await targets(page, section)
  await tap(group.getByRole('radio', { name: 'All' }))
  await expect(panel.locator('article')).toHaveCount(3)

  // The tile: Call / Website in the bar, Details opens in place, Open full page to the /s page.
  const tile = panel.locator('article', { hasText: c.first })
  await expect(tile.getByRole('link', { name: `Call, ${c.first}` })).toHaveAttribute('href', c.tel)
  const web = tile.getByRole('link', { name: `Website, ${c.first}` })
  await expect(web).toHaveAttribute('href', c.web)
  await expect(web).toHaveAttribute('target', '_blank')
  await expect(web).toHaveAttribute('rel', /noopener/)
  const details = tile.getByRole('button', { name: `Details, ${c.first}` })
  await tap(details)
  await expect(details).toHaveAttribute('aria-expanded', 'true')
  await expect(tile.getByRole('link', { name: `Open full page, ${c.first}` })).toHaveAttribute('href', c.href)
  await noOverflow(page, section)
  await targets(page, section)
  // A row without phone or website has neither link.
  const bare = panel.locator('article', { hasText: section === 'businesses' ? 'Thrift Shop' : 'Shelter House' })
  await expect(bare.locator('[data-control="call"], [data-control="website"]')).toHaveCount(0)

  if (section === 'businesses') {
    await expect(tile.getByTestId('business-cover')).toBeVisible()
    await expect(tile.getByText(/^Open now/)).toBeVisible()
    // One batched read per table per list load (dev StrictMode may load the list twice), never per tile.
    expect(hits.lists).toBeGreaterThan(0)
    expect(hits.photos, 'one batched photos read per list load').toBe(hits.lists)
    expect(hits.hours, 'one batched hours read per list load').toBe(hits.lists)
  }
  expect(hits.writes, 'no writes').toEqual([])
}

for (const viewport of PHONES) {
  test.describe(`directory sections ${viewport.width}x${viewport.height} (touch)`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true })
    for (const section of ['businesses', 'organizations'] as const) {
      test(`${section}: search, chip, details, call / website, open full page`, async ({ page }) => {
        await journey(page, section, true)
      })
    }
  })
}

test.describe('directory sections 320x568 extras (touch)', () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true })

  test('businesses with no category (production today): no chip row; search still filters', async ({ page }) => {
    await mockData(page, { businesses: BUSINESSES.map((b) => ({ ...b, business_category: null })) })
    const panel = await openSection(page, 'businesses', true)
    const search = panel.getByRole('searchbox', { name: 'Search businesses' })
    await search.tap()
    await search.fill('thrift')
    await expect(panel.locator('article')).toHaveCount(1)
    await expect(panel.getByRole('radiogroup')).toHaveCount(0)
  })

  test('Arabic: right-to-left, no overflow, chip arrow keys follow reading direction', async ({ page, baseURL }) => {
    const base = new URL(baseURL!)
    await page.context().addCookies([{ name: 'feed_locale', value: 'ar', domain: base.hostname, path: '/' }])
    await mockData(page)
    const panel = await openSection(page, 'organizations', true)
    await expect(panel.locator('div[dir]').first()).toHaveAttribute('dir', 'rtl')
    await noOverflow(page, 'organizations')
    await panel.getByRole('searchbox').focus()
    const radios = panel.getByRole('radio')
    await radios.first().focus()
    await page.keyboard.press('ArrowLeft') // next chip in right-to-left
    await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true')
    await expect(radios.nth(1)).toBeFocused()
    await noOverflow(page, 'organizations')
  })
})

test.describe('directory sections 1280x800', () => {
  test.use({ viewport: { width: 1280, height: 800 } })
  for (const section of ['businesses', 'organizations'] as const) {
    test(`${section}: same journey; two columns, the open tile spans both`, async ({ page }) => {
      await journey(page, section, false)
      const panel = page.locator(`#feed-panel-${section}`)
      const items = panel.locator('ul > li')
      const open = await items.filter({ has: page.locator('[aria-expanded="true"]') }).boundingBox()
      const list = await panel.locator('ul').first().boundingBox()
      expect(open!.width).toBeGreaterThan(list!.width * 0.9)
    })
  }
})
