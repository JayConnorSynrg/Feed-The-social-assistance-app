// apps/web/e2e/mobile-sections-events.spec.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The Events section as variant D (docs/design/mobile/sections) for a logged-out visitor on touch
// phones (320x568, 390x844, 844x390) and at 1280x800: Events opens from the ☰ drawer; a search
// filters the loaded list with a persistent result count; the category chips appear when the
// search is focused; the Calendar tab lists dates by day and a day pick lands on its heading; a
// tile's Details opens in place; Check in opens the inline step (tap 1) — for a logged-out
// visitor the sign-in link — with every check_in request route-mocked and none sent; a deep link
// lands on the event's open tile in the Search tab. No sideways scroll; primary targets ≥44px,
// every target ≥24px; Arabic runs right-to-left with the arrow keys following it.
import { test, expect, type Page } from '@playwright/test'

const PHONES = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]
const PRIMARY = ['tab-search', 'tab-calendar', 'search', 'checkin', 'tile-details', 'day', 'hh-minus', 'hh-plus', 'checkin-cancel', 'checkin-submit', 'checkin-signin', 'retry']

async function settled(page: Page) {
  await expect(page.locator('[data-control="b-top-signin"]:visible, [data-control="b-side-signin"]:visible').first()).toBeVisible({ timeout: 45_000 })
}

/** Count every check_in request (mocked: nothing reaches the database). */
async function mockCheckin(page: Page) {
  const hits: string[] = []
  await page.route('**/rest/v1/rpc/check_in*', (route) => {
    hits.push(route.request().url())
    return route.fulfill({ status: 200, contentType: 'application/json', body: '"confirmed"' })
  })
  return hits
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

async function targets(page: Page) {
  const bad = await page.locator('#feed-panel-events [data-control]').evaluateAll((els, primary) =>
    els
      .map((el) => ({ c: (el as HTMLElement).dataset.control!, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && r.height > 0)
      .filter(({ c, r }) => (primary.includes(c) ? r.width < 44 || r.height < 44 : r.width < 24 || r.height < 24))
      .map(({ c, r }) => `${c} ${Math.round(r.width)}x${Math.round(r.height)}`),
  PRIMARY)
  expect(bad, 'targets under size').toEqual([])
}

async function openEvents(page: Page, viaDrawer: boolean) {
  await page.goto('/#feed')
  await settled(page)
  if (viaDrawer) {
    await page.locator('[data-control="b-menu"]').tap()
    // The drawer (its name is translated, so it is found as the open dialog).
    await page.locator('dialog[open] [data-control="b-dr-section-events"]').tap()
  } else {
    await page.locator('[data-control="b-side-section-events"]').click()
  }
  const panel = page.locator('#feed-panel-events')
  await expect(panel).toBeVisible()
  await expect(panel.locator('article[data-event-id], [data-testid="events-no-match"], p:has-text("No upcoming events")').first()).toBeVisible({ timeout: 45_000 })
  return panel
}

async function journey(page: Page, viaDrawer: boolean) {
  const hits = await mockCheckin(page)
  const panel = await openEvents(page, viaDrawer)
  const tap = (sel: string) => (viaDrawer ? panel.locator(sel).first().tap() : panel.locator(sel).first().click())
  await expect(panel.getByRole('tab', { name: 'Search' })).toHaveAttribute('aria-selected', 'true')
  await noOverflow(page)
  await targets(page)
  const total = await panel.locator('[data-events-panel="search"] article[data-event-id]').count()
  expect(total, 'production lists at least one event').toBeGreaterThan(0)
  const firstTitle = (await panel.locator('[data-events-panel="search"] article h4').first().textContent())!.trim()

  // Search: a no-match term empties the list and the count says so; the title finds its event.
  const search = panel.getByRole('searchbox', { name: 'Search events' })
  await search.fill('zzqx-no-such-event')
  await expect(panel.getByTestId('events-no-match')).toBeVisible()
  await expect(panel.getByTestId('events-result-count')).toHaveText(`0 of ${total} events`)
  await search.fill(firstTitle.slice(0, 6))
  await expect(panel.locator('[data-events-panel="search"] article h4').first()).toHaveText(firstTitle)
  await search.fill('')

  // Chips: shown once the search was focused, a radio group with All checked.
  const chips = panel.getByRole('radiogroup', { name: 'Category' })
  await expect(chips).toBeVisible()
  await expect(chips.getByRole('radio', { name: 'All' })).toHaveAttribute('aria-checked', 'true')
  const chip = chips.getByRole('radio').nth(1)
  await (viaDrawer ? chip.tap() : chip.click())
  await expect(chip).toHaveAttribute('aria-checked', 'true')
  await expect(panel.getByTestId('events-result-count')).toHaveText(/ of \d+ events/)
  await noOverflow(page)
  await targets(page)
  await (viaDrawer ? chips.getByRole('radio', { name: 'All' }).tap() : chips.getByRole('radio', { name: 'All' }).click())

  // Calendar: the day strip; a day with dates lands on its heading.
  await tap('[data-control="tab-calendar"]')
  await expect(panel.getByRole('tab', { name: 'Calendar' })).toHaveAttribute('aria-selected', 'true')
  await expect(panel.locator('[data-events-panel="search"]')).toBeHidden()
  const strip = panel.getByRole('list', { name: 'Choose a day' })
  await expect(strip).toBeVisible({ timeout: 30_000 })
  const dayKey = await panel.locator('[data-events-panel="calendar"] h3[id^="events-day-"]').first().getAttribute('id')
  const day = strip.locator(`[data-day="${dayKey!.replace('events-day-', '')}"]`)
  await (viaDrawer ? day.tap() : day.click())
  await expect(day).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator(`#${dayKey}`)).toBeFocused()
  await expect(strip.locator('[aria-current="date"]')).toHaveCount(1)
  await noOverflow(page)
  await targets(page)

  // Details opens in place (Search tab).
  await tap('[data-control="tab-search"]')
  const tile = panel.locator('[data-events-panel="search"] article[data-event-id]').first()
  const details = tile.locator('[data-control="tile-details"]')
  await (viaDrawer ? details.tap() : details.click())
  await expect(details).toHaveAttribute('aria-expanded', 'true')
  await expect(details).toContainText('Hide details')

  // Check in: tap 1 opens the step; a logged-out visitor gets the sign-in link; nothing is sent.
  const checkin = panel.locator('[data-events-panel="search"] [data-control="checkin"]').first()
  if (await checkin.count()) {
    await (viaDrawer ? checkin.tap() : checkin.click())
    const step = panel.getByTestId('checkin-step')
    await expect(step).toBeVisible()
    await expect(step.locator('[data-control="checkin-signin"]')).toHaveAttribute('href', '/login')
    await targets(page)
    await noOverflow(page)
  }
  expect(hits, 'no check_in request').toEqual([])

  // Deep link: lands in the Search tab on the event's open tile, filters cleared.
  const eventId = await tile.getAttribute('data-event-id')
  await search.fill('zzqx')
  await tap('[data-control="tab-calendar"]')
  await page.evaluate((id) => (window.location.hash = `#events?focus=event:${id}`), eventId)
  const landed = panel.locator(`[data-events-panel="search"] article[data-event-id="${eventId}"]`)
  await expect(landed).toBeFocused({ timeout: 30_000 })
  await expect(panel.getByRole('tab', { name: 'Search' })).toHaveAttribute('aria-selected', 'true')
  await expect(search).toHaveValue('')
  await expect(landed.locator('[data-control="tile-details"]')).toHaveAttribute('aria-expanded', 'true')
}

for (const viewport of PHONES) {
  test.describe(`events section ${viewport.width}x${viewport.height} (touch)`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true })

    test('D1 search, chip, calendar day, details, check-in step, deep link', async ({ page }) => {
      await journey(page, true)
    })

    test('D2 Arabic: right-to-left, no overflow, arrow keys follow reading direction', async ({ page, baseURL }) => {
      const base = new URL(baseURL!)
      await page.context().addCookies([{ name: 'feed_locale', value: 'ar', domain: base.hostname, path: '/' }])
      const panel = await openEvents(page, true)
      await expect(panel.locator('section[dir]').first()).toHaveAttribute('dir', 'rtl')
      await noOverflow(page)
      const tabs = panel.getByRole('tab')
      await tabs.first().focus()
      await page.keyboard.press('ArrowLeft') // next tab in right-to-left
      await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
      await expect(tabs.nth(1)).toBeFocused()
      await noOverflow(page)
    })
  })
}

test.describe('events section 390x844 double tap (touch)', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('D4 double-tapping Check in opens the step and sends nothing; nothing actionable lands under the second tap', async ({ page }) => {
    const hits = await mockCheckin(page)
    const panel = await openEvents(page, true)
    const checkin = panel.locator('[data-events-panel="search"] [data-control="checkin"]').first()
    test.skip((await checkin.count()) === 0, 'no event offers Check in right now')
    await checkin.scrollIntoViewIfNeeded()
    const box = (await checkin.boundingBox())!
    const x = box.x + box.width / 2
    const y = box.y + box.height / 2
    await page.touchscreen.tap(x, y)
    await page.touchscreen.tap(x, y)
    const step = panel.getByTestId('checkin-step')
    await expect(step).toBeVisible()
    // What sits under the tapped point once the step is open: never a submit, a link or a control
    // that closes the step.
    const under = await page.evaluate(([px, py]) => {
      const el = document.elementFromPoint(px, py)?.closest('[data-control], a, button')
      return el ? (el as HTMLElement).dataset.control ?? el.tagName : null
    }, [x, y])
    expect(['checkin-submit', 'checkin-signin', 'checkin-cancel', 'tile-details', 'A']).not.toContain(under)
    await expect(page).not.toHaveURL(/\/login/)
    expect(hits, 'no check_in request').toEqual([])
  })
})

test.describe('events section 1280x800', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('D3 desktop: same journey; tiles in two columns, the open tile spans both', async ({ page }, info) => {
    await journey(page, false)
    const grid = page.locator('#feed-panel-events [data-events-panel="search"] .grid').first()
    const cols = await grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
    expect(cols).toBe(2)
    await page.screenshot({ path: info.outputPath('events-1280.png'), mask: [page.locator('.mapboxgl-canvas')] })
  })
})
