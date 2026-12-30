import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import site from '../../content/site.json' with { type: 'json' };
import { atStop, openRide, standAt, startRide } from '../support/ride';

const RULES = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function check(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test('the résumé page', async ({ page }) => {
  await page.goto('/resume');
  await check(page);
});

test('the opening view, a stop and the résumé panel', async ({ page }) => {
  await openRide(page);
  await check(page);
  await page.getByRole('button', { name: site.ui.zoomIn }).press('Enter');
  await expect(page.locator('.home')).toBeVisible();
  await page.waitForTimeout(500);
  await check(page);
  await page.locator('.home').click();
  await page.locator('button.start').click();
  for (const [id, at] of [
    ['medway', 2],
    ['skills', 12],
    ['next', 14],
  ] as const) {
    await standAt(page, at);
    await atStop(page, id);
    await page.waitForTimeout(900);
    await check(page);
  }
  await page.locator('.site-header').getByRole('link').first().click();
  await page.waitForTimeout(600);
  await check(page);
});

test('the page that is not there, and the sign-in page', async ({ page }) => {
  await page.goto('/nowhere');
  await check(page);
  await page.goto('/edit');
  await check(page);
});

test('the whole site works from the keyboard', async ({ page }) => {
  await startRide(page);
  const reached = new Set<string>();
  for (let i = 0; i < 24; i++) {
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const { outlineStyle, outlineWidth } = getComputedStyle(el);
      return {
        name: el.getAttribute('aria-label') ?? el.textContent ?? '',
        outlined: outlineStyle !== 'none' && parseFloat(outlineWidth) >= 2,
      };
    });
    if (!focused) continue;
    expect(focused.outlined, `${focused.name} shows no focus`).toBe(true);
    reached.add(focused.name);
  }
  for (const name of [
    site.ui.resume,
    site.ui.linkedin,
    site.ui.email,
    site.ui.github,
    site.ui.map,
    'Ride to Education',
    "Ride to What's next",
  ])
    expect([...reached]).toContain(name);
});
