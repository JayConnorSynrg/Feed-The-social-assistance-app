/**
 * map-mobile-usable.spec.ts — Resource Map on phones (logged out).
 *
 * User outcome: on a phone, a person opens Resource Map, sees the map with markers, taps one, reads
 * its details, closes them, and switches to the list and back. At 768 the two-column layout stays.
 *
 *   I1 below md, Map view: the canvas spans the region's content width, is the largest block in the
 *      card, and nothing outside the map column sits on top of it; resource markers hit-test.
 *   I2 the toggle shows exactly what is pressed (map or list on phones).
 *   I3 marker / list row / #map?focus= deep link open details once, inside the viewport, closable by a
 *      >=44px control, and closing returns to the same view.
 *   I4 a map popup's Close control hit-tests across a 44x44 square, and that square covers no text
 *      or control of the popup.
 *   I7 no horizontal page overflow.
 *   A1 the phone details sheet is a modal dialog named after the resource: focus moves in on open,
 *      Tab stays inside, Escape closes, focus returns to the marker or list row that opened it.
 *   A3 a phone marker's aria-expanded follows the sheet for that resource; no Mapbox popup mounts.
 *   A4 an arrow key on the Map/List tabs selects the other tab and moves focus to it.
 *   A5 each tab's aria-controls names the tabpanel shown for it.
 *   A6 the Map/List tabs are at least 44x44 on phones.
 *   P2 the map telemetry rows carry exactly their registered context keys.
 *
 * Read-only: every non-GET is aborted except the map's STABLE in-bounds read RPCs, and
 * /api/client-log is answered locally (its bodies are recorded to check the telemetry events).
 *
 * Run: npx playwright test apps/web/e2e/map-mobile-usable.spec.ts --workers=1 (root config)
 */
import { test, expect, type Page, type Locator } from '@playwright/test'
import { EVENT_REGISTRY } from '../src/lib/event-registry'

const READ_RPCS =
  /\/rest\/v1\/rpc\/(resources_in_bounds|businesses_in_bounds|organizations_in_bounds|snap_retailers_in_bounds|safety_alerts_in_view|search_resources)\b/

type LogRow = { event: string; context?: Record<string, unknown> }

// P2: every captured row of the map's own phone events carries exactly its registered keys.
const MAP_EVENTS = ['map.resource.open', 'map.view_mode.change']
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

/** Whether focus is inside the element. */
const holdsFocus = (el: Locator) => el.evaluate((node) => node.contains(document.activeElement))

/** A1: the sheet is the named modal dialog, focus is inside it, and Tab cannot leave it. */
async function expectModalSheet(page: Page, name: string) {
  const sheet = page.getByTestId('map-resource-sheet')
  await expect(page.getByRole('dialog', { name, exact: true })).toHaveCount(1)
  await expect(sheet).toHaveAttribute('role', 'dialog')
  // Modal: Radix hides the rest of the page from the accessibility tree while the sheet is open.
  await expect(page.getByRole('tab', { name: 'List view' })).toHaveCount(0)
  await expect.poll(() => holdsFocus(sheet)).toBe(true)
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    expect(await holdsFocus(sheet), `Tab ${i + 1} left the sheet`).toBe(true)
  }
  return sheet
}

const opens = (logs: LogRow[]) => logs.filter((l) => l.event === 'map.resource.open')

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

async function expectInViewport(page: Page, box: { x: number; y: number; width: number; height: number } | null) {
  const vp = page.viewportSize()!
  expect(box).not.toBeNull()
  expect(box!.x).toBeGreaterThanOrEqual(0)
  expect(box!.y).toBeGreaterThanOrEqual(0)
  expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width + 0.5)
  expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height + 0.5)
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

const PHONES = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
]

for (const viewport of PHONES) {
  test.describe(`Resource Map on a ${viewport.width}x${viewport.height} phone`, () => {
    test.use({
      viewport,
      isMobile: true,
      hasTouch: true,
      geolocation: { latitude: 44.4759, longitude: -73.2121 },
      permissions: ['geolocation'],
    })

    test('I1/I2/I7 map fills the card, toggle switches exactly, no overflow', async ({ page }) => {
      const { logs } = await guard(page)
      await openMap(page)
      const mapTab = page.getByRole('tab', { name: 'Map view' })
      const listTab = page.getByRole('tab', { name: 'List view' })
      const panel = page.locator('#map-view-panel')
      const list = page.getByTestId('map-resource-list')

      // I1: full content width, dominant, nothing foreign on top.
      const region = await page.getByRole('region').first().evaluate((el) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return { x: r.x + parseFloat(cs.paddingLeft) + 1, width: r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2, height: r.height }
      })
      const box = (await panel.boundingBox())!
      expect(Math.abs(box.width - region.width)).toBeLessThanOrEqual(2)
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width)
      expect(box.height).toBeGreaterThanOrEqual(0.5 * region.height)
      // A usable map, not a strip: most of the screen's width and a large share of its height.
      expect(box.width).toBeGreaterThanOrEqual(0.75 * viewport.width)
      expect(Math.min(box.y + box.height, viewport.height) - box.y).toBeGreaterThanOrEqual(0.4 * viewport.height)
      await expect(list).toBeHidden()
      const foreign = await panel.evaluate((el) => {
        const r = el.getBoundingClientRect()
        const out: string[] = []
        for (let i = 1; i <= 5; i++)
          for (let j = 1; j <= 5; j++) {
            const x = r.x + (r.width * i) / 6
            const y = r.y + (r.height * j) / 6
            if (y > window.innerHeight) continue
            const hit = document.elementFromPoint(x, y)
            if (!hit || !el.contains(hit)) out.push(`${Math.round(x)},${Math.round(y)}:${hit?.tagName}.${hit?.className}`)
          }
        return out
      })
      expect(foreign).toEqual([])
      await tappableResourceMarker(page)
      await expectNoHorizontalOverflow(page)

      // A6: the tabs are full touch targets on phones.
      await expectTouchTarget(mapTab)
      await expectTouchTarget(listTab)
      // A5: each tab controls the panel that its selection shows.
      for (const [tab, panelId] of [
        [mapTab, 'map-view-panel'],
        [listTab, 'map-list-panel'],
      ] as const) {
        await expect(tab).toHaveAttribute('aria-controls', panelId)
        const controlled = page.locator(`#${panelId}`)
        await expect(controlled).toHaveAttribute('role', 'tabpanel')
        await expect(controlled).toHaveAttribute('aria-labelledby', (await tab.getAttribute('id'))!)
      }
      await expect(page.locator('#map-view-panel')).toBeVisible()

      // I2: List view shows the list only; Map view brings the map back.
      await listTab.tap()
      await expect(listTab).toHaveAttribute('aria-selected', 'true')
      await expect(panel).toBeHidden()
      await expect(list).toBeVisible()
      await expectNoHorizontalOverflow(page)
      await mapTab.tap()
      await expect(mapTab).toHaveAttribute('aria-selected', 'true')
      await expect(panel).toBeVisible()
      await expect(list).toBeHidden()
      expect((await panel.boundingBox())!.width).toBeGreaterThan(viewport.width * 0.7)

      // A4: arrow keys select the other tab and move focus with the selection; A5 the shown panel
      // is the selected tab's aria-controls target.
      await mapTab.focus()
      await page.keyboard.press('ArrowRight')
      await expect(listTab).toHaveAttribute('aria-selected', 'true')
      await expect(listTab).toBeFocused()
      await expect(page.locator(`#${await listTab.getAttribute('aria-controls')}`)).toBeVisible()
      await expect(panel).toBeHidden()
      await page.keyboard.press('ArrowLeft')
      await expect(mapTab).toHaveAttribute('aria-selected', 'true')
      await expect(mapTab).toBeFocused()
      await expect(page.locator(`#${await mapTab.getAttribute('aria-controls')}`)).toBeVisible()

      const changes = logs.filter((l) => l.event === 'map.view_mode.change')
      expect(changes.map((l) => l.context?.to)).toEqual(['list', 'map', 'list', 'map'])
      expect(changes[0].context?.width_bucket).toBe(viewport.width < 360 ? 'xs' : viewport.width < 430 ? 'sm' : 'md')
    })

    test('I3 marker tap opens details once in the viewport; close returns to the map', async ({ page }) => {
      const { logs } = await guard(page)
      await openMap(page)
      const found = await tappableResourceMarker(page)
      // The tap recentres the map (re-clustering can reorder markers): follow this marker by its id.
      const id = (await found.getAttribute('data-resource-id'))!
      const name = (await found.getAttribute('aria-label'))!.replace(/ \(approximate location\)$/, '')
      const marker = page.locator(`#map-view-panel button[data-marker-kind="resource"][data-resource-id="${id}"]`)
      await expect(marker).toHaveAttribute('aria-expanded', 'false')
      await found.tap()
      const sheet = page.getByTestId('map-resource-sheet')
      await expect(sheet).toHaveCount(1)
      await expect(sheet).toBeVisible()
      await expectInViewport(page, await sheet.boundingBox())
      // A3: one details view — no Mapbox popup mounts on phones; the marker reports the open sheet.
      await expect(page.locator('.mapboxgl-popup')).toHaveCount(0)
      await expect(marker).toHaveAttribute('aria-expanded', 'true')
      // Details exist once: the sheet, not also the md+ side column.
      await expect(page.getByRole('button', { name: 'Close details' })).toHaveCount(1)
      const close = sheet.getByRole('button', { name: 'Close details' })
      await expectTouchTarget(close)
      await expectModalSheet(page, name)
      // A1: Escape closes; focus goes back to the marker.
      await page.keyboard.press('Escape')
      await expect(sheet).toHaveCount(0)
      await expect(marker).toBeFocused()
      await expect(marker).toHaveAttribute('aria-expanded', 'false')
      await expect(page.locator('#map-view-panel')).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Map view' })).toHaveAttribute('aria-selected', 'true')
      expect(opens(logs).map((l) => l.context?.source)).toEqual(['marker'])
    })

    test('I3 list row opens details; close returns to the list', async ({ page }) => {
      const { logs } = await guard(page)
      await openMap(page)
      await page.getByRole('tab', { name: 'List view' }).tap()
      const list = page.getByTestId('map-resource-list')
      const row = list.locator('button[data-resource-id]').first()
      await expect(row).toBeVisible({ timeout: 30_000 })
      const name = (await row.locator('h3').textContent())!.trim()
      await row.tap()
      const sheet = page.getByTestId('map-resource-sheet')
      await expect(sheet).toBeVisible()
      await expectInViewport(page, await sheet.boundingBox())
      await expectModalSheet(page, name)
      // Details exist once: the sheet, not also the md+ side column.
      await expect(page.getByRole('button', { name: 'Close details' })).toHaveCount(1)
      const close = sheet.getByRole('button', { name: 'Close details' })
      await expectTouchTarget(close)
      await close.tap()
      await expect(sheet).toHaveCount(0)
      // A1: focus returns to the row that opened the details.
      await expect(row).toBeFocused()
      await expect(list).toBeVisible()
      await expect(page.locator('#map-view-panel')).toBeHidden()
      expect(opens(logs).map((l) => l.context?.source)).toEqual(['list'])
    })

    test('I3 #map?focus= deep link opens details once; close returns to the map', async ({ page }) => {
      const { logs, resourceIds } = await guard(page)
      await openMap(page)
      await expect.poll(() => resourceIds.length, { timeout: 30_000 }).toBeGreaterThan(0)
      const id = resourceIds[0]
      await page.goto(`/#map?focus=resource:${id}`)
      const sheet = page.getByTestId('map-resource-sheet')
      await expect(sheet).toBeVisible({ timeout: 45_000 })
      await expect(sheet).toHaveCount(1)
      await expectInViewport(page, await sheet.boundingBox())
      await expect(page.locator('.mapboxgl-popup')).toBeHidden()
      await sheet.getByRole('button', { name: 'Close details' }).tap()
      await expect(sheet).toHaveCount(0)
      await expect(page.locator('#map-view-panel')).toBeVisible()
      expect(opens(logs).filter((l) => l.context?.source === 'deeplink')).toHaveLength(1)
    })
  })
}

test.describe('Resource Map at 768x1024 (md: two columns, popup close target)', () => {
  test.use({
    viewport: { width: 768, height: 1024 },
    isMobile: true,
    hasTouch: true,
    geolocation: { latitude: 44.4759, longitude: -73.2121 },
    permissions: ['geolocation'],
  })

  test('I2 both columns stay; I4 popup Close hit-tests across 44x44; I7', async ({ page }) => {
    const { logs } = await guard(page)
    await openMap(page)
    await expect(page.getByTestId('map-resource-list')).toBeVisible()
    await expect(page.locator('#map-view-panel')).toBeVisible()
    const marker = await tappableResourceMarker(page, 0.5)
    await marker.tap()
    // md keeps today's three columns; with the details column open the map is squeezed to ~0px and
    // the column covers the popup (pre-existing at 768). Close the column; the popup stays open.
    await page.getByRole('button', { name: 'Close details' }).tap()
    const close = page.locator('.mapboxgl-popup [role="dialog"] > button[aria-label="Close"]')
    await expect(close).toBeVisible()
    // The tap also recentres the camera on the resource; read the box once the popup stops moving.
    let b = (await close.boundingBox())!
    await expect
      .poll(async () => {
        await page.waitForTimeout(400)
        const next = (await close.boundingBox())!
        const still = Math.abs(next.x - b.x) < 0.5 && Math.abs(next.y - b.y) < 0.5
        b = next
        return still
      }, { timeout: 15_000 })
      .toBe(true)
    const cx = b.x + b.width / 2
    const cy = b.y + b.height / 2
    const hits = await page.evaluate(
      ([x, y]) =>
        [
          [x - 21, y - 21],
          [x + 21, y - 21],
          [x - 21, y + 21],
          [x + 21, y + 21],
        ].map(([px, py]) => {
          const el = document.elementFromPoint(px, py)
          return el?.closest('.mapboxgl-popup [role="dialog"] > button[aria-label="Close"]')
            ? true
            : `${Math.round(px)},${Math.round(py)}:${el?.tagName}.${String(el?.className).slice(0, 50)}`
        }),
      [cx, cy]
    )
    expect(hits).toEqual([true, true, true, true])
    // The 44x44 hit area (the button plus 10px each side) stays clear of the popup's content box, so
    // it can never cover the title, a link or a button, whatever their length.
    const clearance = await page.evaluate(() => {
      const dialog = document.querySelector('.mapboxgl-popup [role="dialog"]')!
      const btn = dialog.querySelector(':scope > button[aria-label="Close"]')!.getBoundingClientRect()
      const d = dialog.getBoundingClientRect()
      const contentRight = d.right - parseFloat(getComputedStyle(dialog).paddingRight)
      return btn.left - 10 - contentRight
    })
    expect(clearance).toBeGreaterThanOrEqual(0)
    await page.touchscreen.tap(cx + 19, cy + 19)
    await expect(page.locator('.mapboxgl-popup')).toHaveCount(0)
    await expectNoHorizontalOverflow(page)
    expect(opens(logs).map((l) => l.context?.width_bucket)).toEqual(['lg'])
  })
})
