/**
 * post-type-wizard.spec.ts — E2E regression guard for the inline composer (feed variant C).
 *
 * Verifies: the type chips under the quick-update field, a chip expanding its form in place,
 * × collapsing it, and per-type compose form fields.
 *
 * Requires: E2E_TEST_EMAIL + E2E_TEST_PASSWORD in apps/web/.env.local
 * Run with: npx playwright test e2e/post-type-wizard.spec.ts
 */

import { test, expect, type Page } from '@playwright/test'

// ─── Auth helper ─────────────────────────────────────────────────────────────

async function signIn(page: Page): Promise<void> {
  await page.goto('/login')
  await page.fill('[name="email"]', process.env.E2E_TEST_EMAIL ?? '')
  await page.fill('[name="password"]', process.env.E2E_TEST_PASSWORD ?? '')
  await page.click('[type="submit"]')
  await page.waitForURL('/', { timeout: 20_000 })
}

// ─── Suite ───────────────────────────────────────────────────────────────────

test.describe('Inline composer type chips', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page)
    await page.waitForSelector('[data-testid="wizard-type-poll"]', { timeout: 15_000 })
  })

  test('shows a chip per structured type plus Safety', async ({ page }) => {
    for (const key of ['seeker_request', 'source_offer', 'resource', 'poll', 'event', 'petition']) {
      await expect(page.getByTestId(`wizard-type-${key}`)).toBeVisible()
    }
    await expect(page.getByTestId('composer-safety-alert-btn')).toBeVisible()
  })

  test('a chip expands its form in place and × collapses it', async ({ page }) => {
    await page.getByTestId('wizard-type-poll').click()
    const form = page.getByTestId('inline-composer')
    await expect(form).toBeInViewport()
    await expect(page.getByTestId('wizard-type-poll')).toHaveAttribute('aria-expanded', 'true')
    await form.locator('[data-control="composer-collapse"]').click()
    await expect(form).toHaveCount(0)
    await expect(page.getByTestId('wizard-type-poll')).toBeFocused()
  })

  test('community poll shows question + options; add option adds a field', async ({ page }) => {
    await page.getByTestId('wizard-type-poll').click()
    await expect(page.getByPlaceholder(/ask the community/i)).toBeVisible()
    const optionInputs = page.getByTestId('inline-composer').getByPlaceholder(/option/i)
    await expect(optionInputs).toHaveCount(2)
    await page.getByRole('button', { name: /add option/i }).click()
    await expect(optionInputs).toHaveCount(3)
  })

  test('seeker request shows category chips', async ({ page }) => {
    await page.getByTestId('wizard-type-seeker_request').click()
    const form = page.getByTestId('inline-composer')
    await expect(form.getByRole('button', { name: /food/i })).toBeVisible()
    await expect(form.getByRole('button', { name: /housing/i })).toBeVisible()
  })

  test('community event shows date fields', async ({ page }) => {
    await page.getByTestId('wizard-type-event').click()
    await expect(page.getByPlaceholder(/event name/i)).toBeVisible()
    await expect(page.locator('input[type="datetime-local"]').first()).toBeVisible()
  })

  test('Safety hands off to the map', async ({ page }) => {
    await page.getByTestId('composer-safety-alert-btn').click()
    await expect(page).toHaveURL(/#map/)
  })
})
