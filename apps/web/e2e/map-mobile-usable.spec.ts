/**
 * map-mobile-usable.spec.ts — Resource Map on phones and desktop (logged out).
 *
 * Approved design: docs/design/mobile/map/ (variant A + variant B's Map/List switch, owner 2026-12-19).
 * User outcome: a person opens Resource Map, sees the map with pins, taps a pin or a list row and reads
 * that resource's details (hours included when the row has them), goes back to the same map, switches
 * to the List view (nearest first from a place they typed) and back. Every sheet drag has a tap path.
 *
 *   M1 Map view: the map fills the slot; a pin tap opens its details exactly once; Back leaves the pin
 *      where it was (same camera). List view: rows are nearest first from the chosen place.
 *   M2 no location (logged out: Share Location is off) → the "choose a place" entry, not a US view.
 *   M3 details render hours as a seven-day table with today marked (deep link to a row with hours).
 *   S1 phones: the sheet handle is a >=44px button that cycles peek → half → full → peek.
 *   S2 reduced motion: a handle tap lands on the new state with no animation.
 *   I7 no horizontal page overflow; tabs, handle and Back are >=44x44.
 *   P2 the map telemetry rows carry exactly their registered context keys.
 *
 * Read-only: every non-GET is aborted except the map's STABLE in-bounds read RPCs, and
 * /api/client-log is answered locally (its bodies are recorded to check the telemetry events).
 *
 * Run: npx playwright test apps/web/e2e/map-mobile-usable.spec.ts --workers=1 (root config, port 3000)
 */
import { test, expect, type Page, type Locator } from '@playwright/test'
import { EVENT_REGISTRY } from '../src/lib/event-registry'

const READ_RPCS =
  /\/rest\/v1\/rpc\/(resources_in_bounds|businesses_in_bounds|organizations_in_bounds|snap_retailers_in_bounds|safety_alerts_in_view|search_resources)\b/

type LogRow = { event: string; context?: Record<string, unknown> }

// P2: every captured row of the map's own phone events carries exactly its registered keys.
const MAP_EVENTS = ['map.resource.open', 'map.view_mode.change', 'map.sheet.change', 'map.location.resolve']
let capturedLogs: LogRow[] = []

async function guard(page: Page): Promise<{ logs: LogRow[]; resourceIds: string[] }> {
  const logs: LogRow[] = []
  capturedLogs = logs
  const resourceIds: string[] = []
  await page.route('**/*', async (route) => {
    const req = route.request()
    const url = req.url()
    if (url.includes('/api/client-log')) {
      try {
        logs.push(JSON.parse(req.postData() ?? '{}'))
      } catch {
        /* not JSON */
      }
      return route.fulfill({ status: 204, body: '' })
    }
    if (req.method() === 'GET' || req.method() === 'OPTIONS') return route.continue()
    if (READ_RPCS.test(url)) {
      if (url.includes('resources_in_bounds')) {
        let res
        try {
          res = await route.fetch()
        } catch {
          return // the page closed mid-request (test teardown)
        }
        try {
          const rows = (await res.json()) as Array<{ id?: string; is_volunteer_resource?: boolean }>
          for (const r of rows) if (r.id && !r.is_volunteer_resource) resourceIds.push(r.id)
        } catch {
          /* non-JSON error body */
        }
        return route.fulfill({ response: res })
      }
      return route.continue()
    }
    return route.abort()
  })
  return { logs, resourceIds }
}

test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: 'ignoreErrors' })
  for (const row of capturedLogs.filter((l) => MAP_EVENTS.includes(l.event))) {
    expect(Object.keys(row.context ?? {}).sort(), row.event).toEqual([...EVENT_REGISTRY[row.event]].sort())
  }
  capturedLogs = []
})

async function openMap(page: Page) {
  await page.goto('/#map')
  await expect(page.locator('#map-view-panel .mapboxgl-canvas')).toBeVisible({ timeout: 45_000 })
}

/** Index of a resource marker inside the map column whose centre hit-tests to itself, at or below
 *  minYFrac of the column's height (so a popup above it fits); -1 when none. */
function findTappable(page: Page, minYFrac: number): Promise<number> {
  return page.evaluate((frac) => {
    const panel = document.querySelector('#map-view-panel')!.getBoundingClientRect()
    const all = Array.from(document.querySelectorAll<HTMLElement>('#map-view-panel button[data-marker-kind="resource"]'))
    return all.findIndex((b) => {
      const r = b.getBoundingClientRect()
      const x = r.x + r.width / 2
      const y = r.y + r.height / 2
      if (x < panel.x || x > panel.right || y < panel.y + panel.height * frac || y > Math.min(panel.bottom, window.innerHeight)) return false
      const hit = document.elementFromPoint(x, y)
      return !!hit && b.contains(hit)
    })
  }, minYFrac)
}

/** A tappable resource marker. When the current zoom shows only clusters, tap the cluster nearest the
 *  map's centre (what a person does) and look again. */
async function tappableResourceMarker(page: Page, minYFrac = 0): Promise<Locator> {
  await expect(page.locator('#map-view-panel .mapboxgl-marker').first()).toBeAttached({ timeout: 45_000 })
  await page.waitForTimeout(3000) // the GPS fly-in settles
  for (let attempt = 0; attempt < 4; attempt++) {
    let index = -1
    try {
      await expect.poll(() => findTappable(page, minYFrac), { timeout: 8_000 }).toBeGreaterThanOrEqual(0)
      index = await findTappable(page, minYFrac)
    } catch {
      index = -1
    }
    if (index >= 0) return page.locator('#map-view-panel button[data-marker-kind="resource"]').nth(index)
    const cluster = await page.evaluate(() => {
      const panel = document.querySelector('#map-view-panel')!.getBoundingClientRect()
      const cx = panel.x + panel.width / 2
      const cy = panel.y + Math.min(panel.height, window.innerHeight - panel.y) / 2
      let best: { x: number; y: number; d: number } | null = null
      for (const el of Array.from(document.querySelectorAll<HTMLElement>('#map-view-panel .mapboxgl-marker > div.rounded-full'))) {
        const r = el.getBoundingClientRect()
        const x = r.x + r.width / 2
        const y = r.y + r.height / 2
        const hit = document.elementFromPoint(x, y)
        if (!hit || !el.contains(hit)) continue
        const d = Math.hypot(x - cx, y - cy)
        if (!best || d < best.d) best = { x, y, d }
      }
      return best
    })
    if (!cluster) break
    await page.touchscreen.tap(cluster.x, cluster.y)
    await page.waitForTimeout(2500)
  }
  throw new Error('no tappable resource marker in the map column')
}

async function expectTouchTarget(button: Locator) {
  const box = await button.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.width).toBeGreaterThanOrEqual(44)
  expect(box!.height).toBeGreaterThanOrEqual(44)
}

async function expectNoHorizontalOverflow(page: Page) {
  const ovf = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(ovf).toBeLessThanOrEqual(0)
}


// A live resource whose hours_of_operation is a seven-day map (read 2026-12-19; Los Angeles).
const HOURS_RESOURCE = 'b4bf62ee-b05e-4978-b7d0-6e27e0c72ec9'

/** Parses "0.4 mi" / "300 ft" into miles. */
const miles = (s: string) => (/ft$/.test(s.trim()) ? parseFloat(s) / 5280 : parseFloat(s))

const VIEWPORTS = [
  { width: 320, height: 568, phone: true },
  { width: 390, height: 844, phone: true },
  { width: 844, height: 390, phone: false },
  { width: 1280, height: 800, phone: false },
]

for (const vp of VIEWPORTS) {
  test.describe(`Resource Map at ${vp.width}x${vp.height}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.phone, hasTouch: true })
    const details = (page: Page) =>
      page.locator(vp.phone ? '[data-testid="map-sheet"] [data-testid="resource-detail"]' : '[data-testid="map-side-panel"] [data-testid="resource-detail"]')

    test('M1 pin → details once → Back keeps the map; M2 choose-place entry; no overflow', async ({ page }) => {
      await guard(page)
      await openMap(page)
      // M2: logged out (no location) → the choose-a-place entry, in the sheet / side panel.
      await expect(page.getByTestId('map-choose-place')).toBeVisible()
      // M1: the map is the largest block in the slot.
      // M1: the map fills the panel slot (phones: all of it, under the sheet; md+: all but the side panel).
      const slot = (await page.locator('[data-view-mode]').boundingBox())!
      const map = (await page.locator('#map-view-panel').boundingBox())!
      const side = vp.phone ? 0 : (await page.getByTestId('map-side-panel').boundingBox())!.width + 12
      expect(map.width).toBeGreaterThanOrEqual(slot.width - side - 1)
      if (vp.phone) await expect(page.getByTestId('map-sheet')).toHaveAttribute('data-snap', 'peek')
      const marker = await tappableResourceMarker(page)
      const before = await marker.boundingBox()
      await marker.tap()
      await expect(details(page)).toHaveCount(1)
      await expect(page.locator('[data-testid="resource-detail"]')).toHaveCount(1)
      const back = page.locator('[data-control="detail-back"]')
      await expectTouchTarget(back)
      await back.tap()
      await expect(page.locator('[data-testid="resource-detail"]')).toHaveCount(0)
      const after = await marker.boundingBox()
      expect(Math.abs(after!.x - before!.x)).toBeLessThanOrEqual(1)
      expect(Math.abs(after!.y - before!.y)).toBeLessThanOrEqual(1)
      await expectNoHorizontalOverflow(page)
    })

    test('M3 deep link opens details once with a seven-day hours table, today marked', async ({ page }) => {
      await guard(page)
      await page.goto(`/#map?focus=resource:${HOURS_RESOURCE}`)
      await expect(details(page)).toHaveCount(1, { timeout: 45_000 })
      const hours = details(page).getByTestId('resource-hours')
      await expect(hours.locator('tr')).toHaveCount(7)
      await expect(hours.locator('tr[aria-current="date"]')).toHaveCount(1)
      await expect(details(page)).not.toContainText('weekly_hours')
      await expectNoHorizontalOverflow(page)
    })

    test('M1 List view is nearest first from a chosen place; Map/List switch', async ({ page }) => {
      const { logs } = await guard(page)
      await openMap(page)
      await page.locator('[data-control="denied-zip"]').first().fill('05401')
      await page.locator('[data-control="denied-go"]').first().tap()
      const listTab = page.getByRole('tab', { name: /List/ })
      await expectTouchTarget(listTab)
      await listTab.tap()
      await expect(listTab).toHaveAttribute('aria-selected', 'true')
      await expect(page.locator('#map-view-panel')).toBeHidden()
      const rows = page.locator('#map-list-panel [data-control="list-row"]')
      await expect(rows.first()).toBeVisible({ timeout: 30_000 })
      const d = await rows.evaluateAll((els) => els.slice(0, 30).map((e) => e.querySelector('.shrink-0.text-xs')?.textContent ?? ''))
      const mi = d.map(miles)
      expect(mi.length).toBeGreaterThan(1)
      for (let i = 1; i < mi.length; i++) expect(mi[i]).toBeGreaterThanOrEqual(mi[i - 1])
      await rows.first().tap()
      await expect(page.locator('#map-list-panel [data-testid="resource-detail"]')).toHaveCount(1)
      await page.getByRole('tab', { name: /Map/ }).tap()
      await expect(page.locator('#map-view-panel')).toBeVisible()
      expect(logs.some((l) => l.event === 'map.location.resolve' && l.context?.outcome === 'place_chosen')).toBe(true)
      await expectNoHorizontalOverflow(page)
    })

    if (vp.phone) {
      test('S1 handle button cycles peek → half → full → peek', async ({ page }) => {
        await guard(page)
        await openMap(page)
        const sheet = page.getByTestId('map-sheet')
        const handle = page.locator('[data-control="sheet-handle"]')
        await expectTouchTarget(handle)
        for (const s of ['half', 'full', 'peek']) {
          await handle.tap()
          await expect(sheet).toHaveAttribute('data-snap', s)
        }
        await handle.focus()
        await page.keyboard.press('Enter')
        await expect(sheet).toHaveAttribute('data-snap', 'half')
      })

      test('S2 reduced motion: a handle tap lands at once', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await guard(page)
        await openMap(page)
        const slot = (await page.locator('#map-view-panel').boundingBox())!
        await page.locator('[data-control="sheet-handle"]').tap()
        await page.waitForTimeout(40)
        const top = (await page.getByTestId('map-sheet').boundingBox())!.y
        expect(Math.abs(top - (slot.y + slot.height / 2))).toBeLessThanOrEqual(2)
      })
    }
  })
}
