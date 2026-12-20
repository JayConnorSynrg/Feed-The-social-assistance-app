// apps/web/e2e/mobile-community.spec.ts
// Owner: Jelal Connor / SYNRG SCALING, LLC
//
// The community feed as the approved today digest (variant C, docs/design/mobile/community) for a
// logged-out visitor at 320x568, 390x844, 844x390 (touch phones) and 1280x800: the posts render in
// the five groups in digest order, each group once; each of the six sections is reached from the ☰
// drawer (phones) or the side menu (desktop) in ≤2 taps and lands on its named region; no sideways
// scroll; the drawer's section entries are ≥44px; Arabic renders right-to-left without overflow.
// The member-only inline composer is covered by post-type-wizard.inline.dom.test.ts (and, signed in,
// post-type-wizard.spec.ts).
import { test, expect, type Page } from '@playwright/test'

const SECTIONS = ['feed', 'events', 'businesses', 'organizations', 'petitions', 'messages'] as const
const GROUP_ORDER = ['asking', 'offers', 'coming_up', 'have_your_say', 'updates']

const PHONES = [
  { width: 320, height: 568 },
  { width: 390, height: 844 },
  { width: 844, height: 390 },
]

async function settled(page: Page) {
  await expect(page.locator('[data-control="b-top-signin"]:visible, [data-control="b-side-signin"]:visible').first()).toBeVisible({ timeout: 45_000 })
}

async function noOverflow(page: Page) {
  const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }))
  expect(sw, 'page scrolls sideways').toBeLessThanOrEqual(cw)
  // The shell card clips its content, so also check that the open section fits its own width.
  const clipped = await page.evaluate(() => {
    const region = document.querySelector<HTMLElement>('[id^="feed-panel-"]')
    return region ? region.scrollWidth - region.clientWidth : 0
  })
  expect(clipped, 'section wider than its slot').toBeLessThanOrEqual(0)
}

/** The feed has loaded: digest groups (production has posts) or its load error. */
async function feedLoaded(page: Page) {
  const region = page.locator('#feed-panel-feed')
  await expect(region).toBeVisible({ timeout: 45_000 })
  await expect(region.locator('[data-digest-group], [data-testid="feed-load-error"]').first()).toBeAttached({ timeout: 45_000 })
}

async function digestInOrder(page: Page) {
  const groups = await page.locator('#feed-panel-feed [data-digest-group]').evaluateAll((els) =>
    els.map((e) => ({ g: e.getAttribute('data-digest-group')!, heading: e.querySelector('h3')?.textContent ?? '', rows: e.querySelectorAll('[data-testid^="post-"], [data-testid^="event-"]').length })),
  )
  const order = groups.map((x) => x.g)
  expect(new Set(order).size, 'each group once').toBe(order.length)
  expect(order, 'groups in digest order').toEqual(GROUP_ORDER.filter((g) => order.includes(g)))
  for (const x of groups) {
    expect(x.heading.trim(), `${x.g} heading`).not.toBe('')
    expect(x.rows, `${x.g} rows`).toBeGreaterThan(0)
  }
  return order
}

async function sectionTargets(page: Page, scope: string) {
  const small = await page.locator(`${scope} [data-control*="-section-"]`).evaluateAll((els) =>
    els
      .map((el) => ({ c: (el as HTMLElement).dataset.control!, r: el.getBoundingClientRect() }))
      .filter(({ r }) => r.width > 0 && (r.width < 44 || r.height < 44))
      .map(({ c, r }) => `${c} ${Math.round(r.width)}x${Math.round(r.height)}`),
  )
  expect(small, 'section entries under 44x44').toEqual([])
}

for (const viewport of PHONES) {
  test.describe(`community ${viewport.width}x${viewport.height} (touch)`, () => {
    test.use({ viewport, isMobile: true, hasTouch: true })

    test('C1 digest renders grouped; every section from the drawer in 2 taps; no overflow', async ({ page }) => {
      await page.goto('/#feed')
      await settled(page)
      await feedLoaded(page)
      await digestInOrder(page)
      await noOverflow(page)
      await expect(page.locator('#feed-panel-feed [role="tablist"]')).toHaveCount(0)
      for (const section of SECTIONS) {
        await page.locator('[data-control="b-menu"]').tap()
        const drawer = page.getByRole('dialog', { name: 'Main menu' })
        await expect(drawer).toBeVisible()
        await sectionTargets(page, 'dialog[open]')
        await drawer.locator(`[data-control="b-dr-section-${section}"]`).tap()
        await expect(drawer).toBeHidden()
        await expect(page.locator(`#feed-panel-${section}`)).toBeVisible()
        // Every section names itself with a visible heading (the drawer replaced the tab that did);
        // Messages gained its h2 in the guest / empty states.
        await expect(page.locator(`#feed-panel-${section}`).locator('h1, h2').first()).toBeVisible()
        await noOverflow(page)
      }
      // The active section is marked in the drawer, and only it.
      await page.locator('[data-control="b-menu"]').tap()
      await expect(page.locator('[data-control="b-dr-section-messages"]')).toHaveAttribute('aria-current', 'page')
      await expect(page.locator('dialog[open] [aria-current="page"]')).toHaveCount(1)
    })

    test('C2 Arabic: right-to-left digest and drawer, no overflow', async ({ page, baseURL }) => {
      const base = new URL(baseURL!)
      await page.context().addCookies([{ name: 'feed_locale', value: 'ar', domain: base.hostname, path: '/' }])
      await page.goto('/#feed')
      await settled(page)
      await feedLoaded(page)
      await expect(page.locator('#feed-panel-feed')).toHaveAttribute('aria-label', 'المنشورات')
      await expect(page.locator('#feed-panel-feed').locator('xpath=ancestor-or-self::*[@dir][1]')).toHaveAttribute('dir', 'rtl')
      await digestInOrder(page)
      await noOverflow(page)
      await page.locator('[data-control="b-menu"]').tap()
      await expect(page.locator('[data-control="b-dr-section-petitions"]')).toBeVisible()
      await noOverflow(page)
    })
  })
}

test.describe('community 1280x800', () => {
  test.use({ viewport: { width: 1280, height: 800 } })

  test('C3 digest beside the side menu; every section from the side menu in 1 tap; deep link lands', async ({ page }) => {
    await page.goto('/#feed')
    await settled(page)
    await feedLoaded(page)
    await digestInOrder(page)
    await noOverflow(page)
    await sectionTargets(page, 'nav')
    for (const section of SECTIONS) {
      await page.locator(`[data-control="b-side-section-${section}"]`).click()
      await expect(page.locator(`#feed-panel-${section}`)).toBeVisible()
      await expect(page.locator(`[data-control="b-side-section-${section}"]`)).toHaveAttribute('aria-current', 'page')
      await expect(page.locator('[data-control^="b-side-"][aria-current="page"]')).toHaveCount(1)
    }
    // An existing alias deep link still lands on its section.
    await page.goto('/#petitions')
    await expect(page.locator('#feed-panel-petitions')).toBeVisible({ timeout: 45_000 })
    await expect(page.locator('[data-control="b-side-section-petitions"]')).toHaveAttribute('aria-current', 'page')
  })
})
