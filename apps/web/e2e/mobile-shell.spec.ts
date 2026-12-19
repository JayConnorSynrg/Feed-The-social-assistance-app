// apps/web/e2e/mobile-shell.spec.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The app shell (approved variant B) for a logged-out visitor at 320x568, 390x844, 844x390 (touch
// phones) and 1280x800: every allowed panel is reachable from the ☰ drawer (phones) or the side
// menu (desktop); Documents & Forms appears nowhere and #documents / #forms land on Home without
// rendering it; no sideways scroll; touch targets; the drawer is a modal dialog (focus in, kept,
// Escape closes, focus back on ☰) and opens from the reading-start edge in Arabic.
import { test, expect, type Page } from '@playwright/test'

const PANELS: Array<[string, string]> = [
  ['map', 'Resource Map'],
  ['programs', 'Browse Programs'],
  ['wizard', 'Get Help Finding Resources'],
  ['chat', 'AI Assistant'],
  ['feed', 'Community & Messages'],
  ['overview', 'Home'],
  ['settings', 'Settings'],
]

const PHONES = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]

async function settled(page: Page) {
  // The visitor's account controls render once auth has settled.
  await expect(page.locator('[data-control="b-top-signin"]:visible, [data-control="b-side-signin"]:visible').first()).toBeVisible({ timeout: 45_000 })
}

async function noOverflow(page: Page) {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }))
  expect(sw, 'page scrolls sideways').toBeLessThanOrEqual(cw)
}

async function targets(page: Page) {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-control]')]
      .filter((el) => el.dataset.control !== 'b-scrim' && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden')
      .map((el) => ({ c: el.dataset.control!, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && (r.width < 44 || r.height < 44))
      .map(({ c, r }) => `${c} ${Math.round(r.width)}x${Math.round(r.height)}`),
  )
  expect(small, 'primary targets under 44x44').toEqual([])
}

const regionName = (page: Page) => page.locator('[role="region"][aria-label]').first().getAttribute('aria-label')

for (const viewport of PHONES) {
  test.describe(`shell ${viewport.width}x${viewport.height} (touch)`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true })

    test('S1 every allowed panel in ≤2 taps from the drawer; Documents nowhere; no overflow; targets', async ({ page }) => {
      await page.goto('/#overview')
      await settled(page)
      await expect(page.getByRole('heading', { level: 1, name: 'Welcome to FEED' })).toBeVisible()
      await expect(page.getByText(/Welcome back/)).toHaveCount(0)
      await noOverflow(page)
      await targets(page)
      for (const [panel, name] of PANELS) {
        await page.locator('[data-control="b-menu"]').tap()
        const drawer = page.getByRole('dialog', { name: 'Main menu' })
        await expect(drawer).toBeVisible()
        await expect(drawer.locator('[data-control="b-dr-documents"]')).toHaveCount(0)
        await targets(page)
        await drawer.locator(`[data-control="b-dr-${panel}"]`).tap()
        await expect(drawer).toBeHidden()
        await expect.poll(() => regionName(page)).toBe(name)
        await noOverflow(page)
      }
      await expect(page.getByText('Documents & Forms')).toHaveCount(0)
    })

    test('S3 drawer is a modal dialog: focus in and kept, Escape closes, focus back on ☰', async ({ page }) => {
      await page.goto('/#overview')
      await settled(page)
      await page.locator('[data-control="b-menu"]').tap()
      const drawer = page.getByRole('dialog', { name: 'Main menu' })
      await expect(drawer).toBeVisible()
      const inDrawer = () => page.evaluate(() => !!document.activeElement?.closest('dialog[open]'))
      expect(await inDrawer()).toBe(true)
      for (let i = 0; i < 16; i++) {
        await page.keyboard.press('Tab')
        expect(await inDrawer(), `focus left the drawer after ${i + 1} Tab`).toBe(true)
      }
      await page.keyboard.press('Escape')
      await expect(drawer).toBeHidden()
      await expect(page.locator('[data-control="b-menu"]')).toBeFocused()
    })

    test('S2 #documents / #forms / #applications land on Home without rendering Documents', async ({ page }) => {
      // Records whether the Documents panel is ever in the page, even for one frame.
      await page.addInitScript(() => {
        const w = window as unknown as { __docsSeen?: boolean }
        w.__docsSeen = false
        new MutationObserver(() => {
          if (document.querySelector('[data-testid="documents-panel"]')) w.__docsSeen = true
        }).observe(document, { childList: true, subtree: true })
      })
      const dataReads: string[] = []
      page.on('request', (r) => {
        if (/\/rest\/v1\/(documents|user_documents|applications|form_)|\/storage\/v1\/object\/.*documents/.test(r.url())) dataReads.push(r.url())
      })
      for (const hash of ['#documents', '#forms', '#applications']) {
        await page.goto(`/${hash}`)
        await settled(page)
        await expect.poll(() => regionName(page)).toBe('Home')
        await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#overview')
        await expect(page.getByText('Documents & Forms')).toHaveCount(0)
        expect(await page.evaluate(() => (window as unknown as { __docsSeen?: boolean }).__docsSeen), `${hash} rendered Documents`).toBe(false)
      }
      expect(dataReads).toEqual([])
    })

    test('S3 Arabic: RTL shell, drawer from the start (right) edge, no overflow', async ({ page, baseURL }) => {
      // A visitor's language before any profile: the feed_locale cookie the language picker writes.
      const base = new URL(baseURL!)
      await page.context().addCookies([{ name: 'feed_locale', value: 'ar', domain: base.hostname, path: '/' }])
      await page.goto('/#overview')
      await expect(page.locator('[data-control="b-top-signin"]')).toBeVisible({ timeout: 45_000 })
      await expect(page.locator('[lang="ar"][dir="rtl"]').first()).toBeAttached()
      await noOverflow(page)
      await page.locator('[data-control="b-menu"]').tap()
      const nav = page.getByRole('dialog').locator('nav')
      await expect(nav).toBeVisible()
      const box = (await nav.boundingBox())!
      expect(Math.round(box.x + box.width)).toBe(viewport.width)
      await noOverflow(page)
    })
  })
}

test.describe('shell 1280x800 (desktop side menu)', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('S1 every allowed panel from the side menu; no ☰; Documents nowhere', async ({ page }) => {
    await page.goto('/#overview')
    await settled(page)
    await expect(page.locator('[data-control="b-menu"]')).toBeHidden()
    const side = page.getByRole('navigation', { name: 'Main menu' })
    await expect(side).toBeVisible()
    await expect(side.locator('[data-control="b-side-documents"]')).toHaveCount(0)
    for (const [panel, name] of PANELS) {
      await side.locator(`[data-control="b-side-${panel}"]`).click()
      await expect.poll(() => regionName(page)).toBe(name)
      await noOverflow(page)
    }
    await page.goto('/#documents')
    await settled(page)
    await expect.poll(() => regionName(page)).toBe('Home')
    await expect(page.getByText('Documents & Forms')).toHaveCount(0)
  })
})
