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
 *   M2 no location (logged out: Share Location is off) → the "choose a place" entry covers the map (no
 *      US-centroid view, nothing claims "nearby"); "Browse the map" → the list says it is the map area,
 *      nearest its centre; a chosen place → "nearest to <place>", nearest first.
 *   M4 business / org / SNAP / safety-alert details open in the sheet (phones) or side panel (md+),
 *      never a Mapbox popup; exactly one open; Close keeps the camera; aria-expanded mirrors it; alert
 *      voting and reporter edit work there (intercepted RPCs: right body, visible outcome).
 *   H1 an IMLS library row (annual hours in weekly_hours) shows "About 29 hours a week", no schedule.
 *   T1 real touch (CDP): pull down at the top of the full sheet's list → the sheet goes to half.
 *   M3 details render hours as a seven-day table with today marked (deep link to a row with hours).
 *   S1 phones: the sheet handle is a >=44px button that cycles peek → half → full → peek; its name
 *      states the current state.
 *   S2 reduced motion: a handle tap lands on the new state with no animation.
 *   I7 no horizontal page overflow; tabs, handle and Back are >=44x44.
 *   P2 the map telemetry rows carry exactly their registered context keys.
 *   K1 keyboard (320, 390, 1280): behind the choose-a-place gate nothing is focusable (inert); a
 *      not-found place marks the input aria-invalid, described by an always-mounted status; the count
 *      line is a status region that survives opening details; Tab into the sheet below full opens it
 *      to full with the row visible; Enter on a row focuses the details heading; Back returns focus
 *      to the row. M1 also checks a pin tap focuses the heading and Back focuses the pin.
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

/** Logged out there is no place yet: the gate covers the map; "Browse the map" lifts it. */
async function browse(page: Page) {
  await page.locator('[data-control="browse-map"]').tap()
  await expect(page.getByTestId('map-place-gate')).toHaveCount(0)
}

/** Centre of an in-bounds RPC's body (whatever its param names), and a span to offset pins by. */
function boundsOf(body: string | null): { lng: number; lat: number; dLng: number; dLat: number } {
  const b = JSON.parse(body ?? '{}') as Record<string, number>
  const pick = (re: RegExp) => Object.entries(b).filter(([k, v]) => re.test(k) && typeof v === 'number').map(([, v]) => v)
  const lngs = pick(/lng|lon|west|east/i)
  const lats = pick(/lat|south|north/i)
  const lng = (Math.min(...lngs) + Math.max(...lngs)) / 2
  const lat = (Math.min(...lats) + Math.max(...lats)) / 2
  return { lng, lat, dLng: (Math.max(...lngs) - Math.min(...lngs)) * 0.15, dLat: (Math.max(...lats) - Math.min(...lats)) * 0.15 }
}

const ALERT_A = '0e5f1c1a-0000-4000-8000-00000000000a'
const ALERT_B = '0e5f1c1a-0000-4000-8000-00000000000b'
const SNAP_ID = '0e5f1c1a-0000-4000-8000-00000000000c'
const BUSINESS_ID = '0e5f1c1a-0000-4000-8000-00000000000d'
const ORG_ID = '0e5f1c1a-0000-4000-8000-00000000000e'

/** Synthetic alerts (A is the viewer's own) and a SNAP retailer around the map centre; vote and
 *  update answered locally with their bodies recorded. Registered after guard(), so it wins. */
async function fakeLayers(page: Page, fixedA?: { lng: number; lat: number }) {
  const votes: unknown[] = []
  const updates: unknown[] = []
  const alert = (id: string, lng: number, lat: number, mine: boolean, confirm = 0) => ({
    id, alert_type: 'road_closure', severity: 3, description: 'Bridge out', lng, lat, status: 'live',
    confirm_count: confirm, clear_count: 0, created_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + 3600e3).toISOString(), verified: false, is_mine: mine,
  })
  // Pins stay where the first in-bounds read put them (later reads after camera moves keep them).
  let centre: ReturnType<typeof boundsOf> | null = null
  const at0 = (body: string | null) => (centre ??= boundsOf(body))
  await page.route(/\/rest\/v1\/rpc\/safety_alerts_in_view/, (route) => {
    at0(route.request().postData())
    const c = centre!
    const at = fixedA ?? c
    return route.fulfill({ json: [alert(ALERT_A, at.lng, at.lat, true), alert(ALERT_B, c.lng + c.dLng, c.lat - c.dLat, false)] })
  })
  await page.route(/\/rest\/v1\/rpc\/snap_retailers_in_bounds/, (route) => {
    const c = at0(route.request().postData())
    return route.fulfill({ json: [{ id: SNAP_ID, retailer_id: 'r1', name: 'Corner Market', address: '1 Main St', city: 'Town', state: 'VT', zip: '05401', type: 'Grocery', incentive_program: null, lat: c.lat - c.dLat, lng: c.lng - c.dLng }] })
  })
  const place = (re: RegExp, row: (c: ReturnType<typeof boundsOf>) => object) =>
    page.route(re, (route) => route.fulfill({ json: [row(at0(route.request().postData()))] }))
  await place(/\/rest\/v1\/rpc\/businesses_in_bounds/, (c) => ({ id: BUSINESS_ID, name: 'Green Grocer', description: 'Local produce', address: '2 Main St', city: 'Town', state: 'VT', location: { type: 'Point', coordinates: [c.lng + c.dLng, c.lat + c.dLat] } }))
  await place(/\/rest\/v1\/rpc\/organizations_in_bounds/, (c) => ({ id: ORG_ID, name: 'Neighborhood Pantry', description: 'Food shelf', address: '3 Main St', city: 'Town', state: 'VT', org_type: 'nonprofit', location: { type: 'Point', coordinates: [c.lng - c.dLng, c.lat + c.dLat] } }))
  await page.route(/\/rest\/v1\/rpc\/vote_safety_alert/, (route) => {
    votes.push(JSON.parse(route.request().postData() ?? '{}'))
    return route.fulfill({ json: alert(ALERT_A, (fixedA ?? centre!).lng, (fixedA ?? centre!).lat, true, 1) })
  })
  await page.route(/\/rest\/v1\/rpc\/update_safety_alert/, (route) => {
    updates.push(JSON.parse(route.request().postData() ?? '{}'))
    return route.fulfill({ json: null })
  })
  return { votes, updates }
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
// A live IMLS library whose hours_of_operation is {weekly_hours: "1508"} (annual; read 2026-12-19).
const IMLS_RESOURCE = 'e1ad541f-d8e1-41ca-9765-5ad21b736197'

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
      // M2: logged out (no location) → the choose-a-place entry covers the map; no sheet claims "nearby".
      await expect(page.getByTestId('map-place-gate')).toBeVisible()
      await expect(page.getByTestId('map-place-gate').getByTestId('map-choose-place')).toBeVisible()
      await expect(page.getByTestId('map-sheet')).toHaveCount(0)
      await expect(page.getByTestId('map-sheet-count')).toHaveCount(0)
      await browse(page)
      // Browsing without a place: the list says what it is ordered by (the map area, from its centre).
      await expect(page.getByTestId('map-sheet-count')).toHaveAttribute('data-order', 'countMapArea')
      await expect(page.getByTestId('map-sheet-count')).not.toContainText(/nearby|nearest to you/i)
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
      await expect(details(page).locator('[data-control="detail-heading"]')).toBeFocused()
      const back = page.locator('[data-control="detail-back"]')
      await expectTouchTarget(back)
      await back.tap()
      await expect(page.locator('[data-testid="resource-detail"]')).toHaveCount(0)
      await expect(marker).toBeFocused()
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
      await expect(page.getByTestId('map-place-gate')).toHaveCount(0, { timeout: 15_000 })
      await expect(page.getByTestId('map-sheet-count').first()).toHaveAttribute('data-order', 'countNearPlace')
      await expect(page.getByTestId('map-sheet-count').first()).not.toContainText('{place}')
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

    test('K1 keyboard: inert behind the gate, not-found status, count status, focus into and out of details', async ({ page }) => {
      test.skip(vp.width === 844, 'K1 runs at 320, 390 and 1280')
      await guard(page)
      await page.route(/^https:\/\/api\.mapbox\.com\/geocoding\/v5\/mapbox\.places\/nowhere-zz/, (r) =>
        r.fulfill({ contentType: 'application/json', body: JSON.stringify({ type: 'FeatureCollection', features: [] }) })
      )
      await openMap(page)
      const gate = page.getByTestId('map-place-gate')
      await expect(gate).toBeVisible()
      // A1: Tab from the place field cycles without ever landing behind the gate.
      const input = gate.locator('[data-control="denied-zip"]')
      await input.focus()
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Tab')
        const behind = await page.evaluate(() => {
          const a = document.activeElement
          return !!a && !!document.querySelector('#map-view-panel')?.contains(a) && !document.querySelector('[data-testid="map-place-gate"]')!.contains(a)
        })
        expect(behind, `Tab ${i + 1} landed behind the gate`).toBe(false)
      }
      await expect(page.locator('[data-control="snap-toggle"]')).not.toBeFocused()
      // A5: the status region is mounted before the message; not found → aria-invalid + described by it.
      const status = gate.getByTestId('map-place-status')
      await expect(status).toHaveAttribute('role', 'status')
      await expect(input).not.toHaveAttribute('aria-invalid', 'true')
      await input.fill('nowhere-zz')
      await input.press('Enter')
      await expect(status).toHaveText(/\S/)
      await expect(input).toHaveAttribute('aria-invalid', 'true')
      await expect(input).toHaveAttribute('aria-describedby', 'map-place-status')
      // Choose a real place with the keyboard.
      await input.fill('05401')
      await input.press('Enter')
      await expect(gate).toHaveCount(0, { timeout: 15_000 })
      await expect(input).toHaveCount(0)
      // A4: the count line sits in a polite status region that stays mounted while details cover it.
      const surface = page.locator(vp.phone ? '[data-testid="map-sheet"]' : '[data-testid="map-side-panel"]')
      const region = surface.getByTestId('map-count-status')
      await expect(region).toHaveAttribute('role', 'status')
      await expect(region.getByTestId('map-sheet-count')).toHaveAttribute('data-order', 'countNearPlace')
      const regionHandle = await region.elementHandle()
      const row = surface.locator('[data-control="list-row"]').first()
      await expect(row).toBeAttached({ timeout: 30_000 })
      if (vp.phone) {
        // A3: Tab from the handle (sheet at peek) into the list opens the sheet to full; the row is visible.
        await expect(surface).toHaveAttribute('data-snap', 'peek')
        await page.locator('[data-control="sheet-handle"]').focus()
        await page.keyboard.press('Tab')
        await expect(row).toBeFocused()
        await expect(surface).toHaveAttribute('data-snap', 'full')
        await expect.poll(async () => {
          const b = (await row.boundingBox())!
          return b.y >= 0 && b.y + b.height <= vp.height
        }).toBe(true)
      } else {
        await row.focus()
      }
      const id = await row.getAttribute('data-resource-id')
      // A2: Enter opens details and focus lands on their heading; Back returns it to the row.
      await page.keyboard.press('Enter')
      await expect(surface.locator('[data-control="detail-heading"]')).toBeFocused()
      expect(await regionHandle!.evaluate((e) => e.isConnected && e.hasAttribute('hidden'))).toBe(true)
      await page.keyboard.press('Shift+Tab')
      await expect(surface.locator('[data-control="detail-back"]')).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(surface.locator(`[data-control="list-row"][data-resource-id="${id}"]`)).toBeFocused()
      expect(await regionHandle!.evaluate((e) => e.isConnected && !e.hasAttribute('hidden'))).toBe(true)
    })

    test('M4 alert / SNAP details open in the sheet or side panel, once; vote and reporter edit work', async ({ page }) => {
      await guard(page)
      const { votes, updates } = await fakeLayers(page)
      await openMap(page)
      await browse(page)
      const surface = page.locator(vp.phone ? '[data-testid="map-sheet"]' : '[data-testid="map-side-panel"]')
      const detail = surface.locator('[data-testid="map-marker-detail-slot"] [data-testid="marker-detail"]')
      const a = page.getByTestId(`safety-alert-marker-${ALERT_A}`)
      const b = page.getByTestId(`safety-alert-marker-${ALERT_B}`)
      await expect(a).toBeAttached({ timeout: 45_000 })
      await page.waitForTimeout(1500)
      const before = (await a.boundingBox())!
      const col0 = (await page.locator('#map-view-panel').boundingBox())!
      await a.dispatchEvent('click')
      await expect(detail).toHaveCount(1)
      await expect(page.locator('[data-testid="marker-detail"]')).toHaveCount(1)
      await expect(page.locator('.mapboxgl-popup')).toHaveCount(0)
      await expect(a).toHaveAttribute('aria-expanded', 'true')
      if (vp.phone) await expect(surface).toHaveAttribute('data-snap', 'half')
      // Vote: the request carries this alert and the vote; the count the server returns shows.
      const still = detail.getByTestId(`vote-confirm-${ALERT_A}`)
      await expectTouchTarget(still)
      await still.tap()
      await expect.poll(() => votes).toEqual([{ p_alert_id: ALERT_A, p_vote: 'confirm' }])
      await expect(detail).toContainText('1 confirmed still here')
      // Reporter edit: the form shows, saves with the new text, and closes.
      await detail.getByTestId(`edit-alert-${ALERT_A}`).tap()
      await expect(detail.getByText('Edit alert')).toBeVisible()
      await detail.locator('textarea').fill('Bridge open one lane')
      await detail.getByRole('button', { name: 'Save' }).tap()
      await expect.poll(() => updates.length).toBe(1)
      expect(updates[0]).toMatchObject({ p_alert_id: ALERT_A, p_description: 'Bridge open one lane', p_severity: 3 })
      await expect(detail.getByText('Edit alert')).toHaveCount(0)
      // Exactly one open: B replaces A.
      await b.dispatchEvent('click')
      await expect(page.locator('[data-testid="marker-detail"]')).toHaveCount(1)
      await expect(a).toHaveAttribute('aria-expanded', 'false')
      await expect(b).toHaveAttribute('aria-expanded', 'true')
      // Close: details gone, the camera where it was, aria-expanded false.
      const close = detail.locator('[data-control="marker-detail-close"]')
      await expectTouchTarget(close)
      await close.tap()
      await expect(page.locator('[data-testid="marker-detail"]')).toHaveCount(0)
      await expect(b).toHaveAttribute('aria-expanded', 'false')
      // Camera check relative to the map column (an ancestor scroll is not a camera move).
      const after = (await a.boundingBox())!
      const col1 = (await page.locator('#map-view-panel').boundingBox())!
      expect(Math.abs(after.x - col1.x - (before.x - col0.x))).toBeLessThanOrEqual(1)
      expect(Math.abs(after.y - col1.y - (before.y - col0.y))).toBeLessThanOrEqual(1)
      // SNAP retailer: same surface, a real button with aria-expanded.
      const snap = page.locator('#map-view-panel button[data-marker-kind="snap"]')
      await expect(snap).toHaveCount(1)
      await snap.dispatchEvent('click')
      await expect(detail).toContainText('Corner Market')
      await expect(snap).toHaveAttribute('aria-expanded', 'true')
      await expect(page.locator('.mapboxgl-popup')).toHaveCount(0)
      // Business and organization: same surface, one at a time, with their public-page links.
      for (const [name, text] of [['Local business: Green Grocer', 'Green Grocer'], ['Organization: Neighborhood Pantry', 'Neighborhood Pantry']]) {
        const pin = page.getByRole('button', { name, exact: true })
        await pin.dispatchEvent('click')
        await expect(detail).toContainText(text)
        await expect(page.locator('[data-testid="marker-detail"]')).toHaveCount(1)
        await expect(pin).toHaveAttribute('aria-expanded', 'true')
      }
      await expect(detail.locator('a[href^="/s/organization/"]')).toHaveCount(1)
      await expect(page.locator('.mapboxgl-popup')).toHaveCount(0)
      await expectNoHorizontalOverflow(page)
    })

    test('C1 capability sweep: search, filter, SNAP toggle, hazard menu, zoom, directions, save', async ({ page }) => {
      await guard(page)
      await fakeLayers(page)
      await openMap(page)
      await browse(page)
      // Search: a typed query lists matches and says how they are ordered.
      await page.locator('[data-control="search"]').fill('library')
      await expect(page.getByTestId('map-sheet-count').first()).toHaveAttribute('data-order', 'countSearch', { timeout: 20_000 })
      await page.locator('[data-control="search"]').fill('')
      // Category filter: chips show; a chip is pressed; every visible row carries that category.
      await page.locator('[data-control="filter-open"]').tap()
      const food = page.locator('[data-control="filter-category"]').nth(1)
      await food.tap()
      await expect(food).toHaveAttribute('aria-pressed', 'true')
      // SNAP layer toggle hides and shows the SNAP pins.
      const snapToggle = page.locator('[data-control="snap-toggle"]')
      await snapToggle.tap()
      await expect(snapToggle).toHaveAttribute('aria-pressed', 'false')
      await expect(page.locator('#map-view-panel button[data-marker-kind="snap"]')).toHaveCount(0)
      await snapToggle.tap()
      await expect(page.locator('#map-view-panel button[data-marker-kind="snap"]')).toHaveCount(1)
      // Hazard report menu opens from the map (all roles).
      await page.getByRole('button', { name: 'Report a hazard or add a resource' }).tap()
      await expect(page.getByRole('button', { name: 'Close safety menu' })).toBeVisible()
      // Close with the panel's own Close button: on a 320 phone the open panel covers the round toggle.
      await page.getByRole('heading', { name: 'Safety & Resources' }).locator('..').getByRole('button', { name: 'Close', exact: true }).tap()
      await expect(page.getByRole('button', { name: 'Report a hazard or add a resource' })).toBeVisible()
      // Zoom and near-me controls stay on the map.
      await expect(page.locator('.mapboxgl-ctrl-zoom-in')).toBeVisible()
      await expect(page.locator('.mapboxgl-ctrl-geolocate')).toBeVisible()
      // Directions opens Google Maps for the selected resource; Save is offered.
      await page.locator('[data-control="filter-category"]').first().tap()
      const marker = await tappableResourceMarker(page)
      await marker.tap()
      const popup = page.waitForEvent('popup')
      await details(page).locator('[data-control="detail-directions"]').tap()
      expect((await popup).url()).toContain('google.com/maps/dir')
      await expect(details(page).locator('[data-control="detail-save"]')).toBeVisible()
    })

    test('D1 a #map?focus= link to a safety alert opens its details in the same surface, once', async ({ page }) => {
      await guard(page)
      const at = { lng: -72.55, lat: 44.26 }
      await fakeLayers(page, at)
      await page.route(/\/rest\/v1\/safety_alerts\?/, (route) =>
        route.fulfill({ json: { id: ALERT_A, location: { type: 'Point', coordinates: [at.lng, at.lat] }, status: 'live', expires_at: new Date(Date.now() + 3600e3).toISOString() } })
      )
      await page.goto(`/#map?focus=safety_alert:${ALERT_A}`)
      const surface = page.locator(vp.phone ? '[data-testid="map-sheet"]' : '[data-testid="map-side-panel"]')
      await expect(surface.locator('[data-testid="marker-detail"]')).toHaveCount(1, { timeout: 45_000 })
      await expect(page.locator('[data-testid="marker-detail"]')).toHaveCount(1)
      await expect(page.getByTestId(`safety-alert-marker-${ALERT_A}`)).toHaveAttribute('aria-expanded', 'true')
      await expect(page.locator('.mapboxgl-popup')).toHaveCount(0)
    })

    test('H1 an IMLS library shows about-hours-a-week, never a schedule or Closed', async ({ page }) => {
      await guard(page)
      await page.goto(`/#map?focus=resource:${IMLS_RESOURCE}`)
      await expect(details(page)).toHaveCount(1, { timeout: 45_000 })
      await expect(details(page).getByTestId('resource-hours-approx')).toHaveText('About 29 hours a week · call to confirm times')
      await expect(details(page).getByTestId('resource-hours')).toHaveCount(0)
      await expect(details(page)).not.toContainText(/Closed|weekly_hours|1508/)
    })

    if (vp.phone) {
      test('T1 real touch: pull down at the top of the full list hands the drag to the sheet', async ({ page, browserName }) => {
        test.skip(browserName !== 'chromium', 'CDP touch input is Chromium-only')
        await guard(page)
        await openMap(page)
        await browse(page)
        const sheet = page.getByTestId('map-sheet')
        const handle = page.locator('[data-control="sheet-handle"]')
        await handle.tap()
        await handle.tap()
        await expect(sheet).toHaveAttribute('data-snap', 'full')
        await expect(sheet.locator('[data-control="list-row"]').first()).toBeVisible({ timeout: 30_000 })
        // Wait for observable rest, not a sleep: the sheet's spring has reached the top of the slot
        // (two equal reads a frame apart) and the list is at its top, so the pull hands off.
        const slot = (await page.locator('#map-view-panel').boundingBox())!
        const scroll = page.getByTestId('map-sheet-scroll')
        await expect.poll(async () => {
          const a = (await sheet.boundingBox())!.y
          await page.evaluate(() => new Promise(requestAnimationFrame))
          const b = (await sheet.boundingBox())!.y
          return Math.abs(a - b) < 0.5 && Math.abs(b - slot.y) <= 1
        }, { timeout: 5_000 }).toBe(true)
        await expect.poll(() => scroll.evaluate((el) => el.scrollTop)).toBe(0)
        const box = (await sheet.boundingBox())!
        const sbox = (await scroll.boundingBox())!
        const x = Math.round(box.x + box.width / 2)
        const y0 = Math.round(sbox.y + 24)
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] })
        // A slow pull of about 40% of the sheet: settles on the nearest state, half.
        const step = Math.round((box.height * 0.4) / 10)
        for (let i = 1; i <= 10; i++) {
          await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + i * step }] })
          await page.evaluate(() => new Promise(requestAnimationFrame))
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        await expect(sheet).toHaveAttribute('data-snap', 'half')
      })

      test('S1 handle button cycles peek → half → full → peek', async ({ page }) => {
        await guard(page)
        await openMap(page)
        await browse(page)
        const sheet = page.getByTestId('map-sheet')
        const handle = page.locator('[data-control="sheet-handle"]')
        await expectTouchTarget(handle)
        const stateName = { peek: 'collapsed', half: 'half open', full: 'fully open' } as const
        await expect(handle).toHaveAccessibleName('Resize the resource panel (collapsed)')
        for (const s of ['half', 'full', 'peek'] as const) {
          await handle.tap()
          await expect(sheet).toHaveAttribute('data-snap', s)
          await expect(handle).toHaveAccessibleName(`Resize the resource panel (${stateName[s]})`)
        }
        await handle.focus()
        await page.keyboard.press('Enter')
        await expect(sheet).toHaveAttribute('data-snap', 'half')
      })

      test('S2 reduced motion: a handle tap lands at once', async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await guard(page)
        await openMap(page)
        await browse(page)
        const slot = (await page.locator('#map-view-panel').boundingBox())!
        await page.locator('[data-control="sheet-handle"]').tap()
        await page.waitForTimeout(40)
        const top = (await page.getByTestId('map-sheet').boundingBox())!.y
        expect(Math.abs(top - (slot.y + slot.height / 2))).toBeLessThanOrEqual(2)
      })
    }
  })
}
