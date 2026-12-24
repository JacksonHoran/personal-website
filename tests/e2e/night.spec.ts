import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import site from '../../content/site.json' with { type: 'json' };
import { DAYLIGHT_LUMINANCE, luminance } from '../../src/content/color';
import { atStop, openRide, standAt, startRide } from '../support/ride';

const NIGHT_PAPER = 'rgb(19, 28, 49)';
const DAY_PAPER = 'rgb(255, 255, 255)';

const button = (page: Page) => page.getByRole('button', { name: site.ui.night, exact: true });
const pageColor = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
const themeColors = (page: Page) =>
  page
    .locator('meta[name="theme-color"]')
    .evaluateAll((metas) => metas.map((m) => (m as HTMLMetaElement).content));

/** How light the sky is where it is darkest and where it is lightest, from 0 for black to 1 for white. */
async function skyLight(page: Page) {
  const sky = await page.locator('.sky').evaluate((el) => getComputedStyle(el).backgroundImage);
  const light = sky.match(/rgb\([^)]+\)/g)!.map((color) => {
    const channels = color.match(/\d+/g)!.map((n) => Number(n).toString(16).padStart(2, '0'));
    return luminance(`#${channels.join('')}`);
  });
  return { darkest: Math.min(...light), lightest: Math.max(...light) };
}
const lightest = async (page: Page) => (await skyLight(page)).lightest;
const darkest = async (page: Page) => (await skyLight(page)).darkest;
/** No part of a night sky is lighter than this. The brightest one on the site is at 0.08. */
const NIGHT_LUMINANCE = 0.12;

test('the button turns day into night on every page, and the site remembers', async ({ page }) => {
  await openRide(page);
  await expect(button(page)).toHaveAttribute('aria-pressed', 'false');
  expect(await darkest(page)).toBeGreaterThan(DAYLIGHT_LUMINANCE);
  await button(page).click();
  await expect(button(page)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => lightest(page)).toBeLessThan(NIGHT_LUMINANCE);
  expect(await themeColors(page)).toEqual(['#131630', '#131630']);

  // The server already knows, so the first drawing of the next page is dark.
  const html = await (await page.request.get('/resume')).text();
  expect(html).toMatch(/<html[^>]*data-theme="dark"/);
  await page.goto('/resume');
  expect(await pageColor(page)).toBe(NIGHT_PAPER);
  await expect(button(page)).toHaveAttribute('aria-pressed', 'true');

  await button(page).click();
  expect(await pageColor(page)).toBe(DAY_PAPER);
  // Day is what this system asks for, so there is nothing left to remember.
  expect((await page.context().cookies()).filter((c) => c.name === 'theme')).toEqual([]);
});

test('a choice reaches every open tab', async ({ page, context }) => {
  await page.goto('/resume');
  const other = await context.newPage();
  await other.goto('/resume');
  await expect(button(other)).toBeEnabled();
  await button(page).click();
  await expect.poll(() => pageColor(other)).toBe(NIGHT_PAPER);
  await expect(button(other)).toHaveAttribute('aria-pressed', 'true');
});

test('a made-up choice in the cookie is ignored', async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: 'theme', value: 'x"><script>', url: baseURL! }]);
  const html = await (await page.request.get('/resume')).text();
  expect(html).not.toMatch(/<html[^>]*data-theme/);
});

test.describe('when the system is dark', () => {
  test.use({ colorScheme: 'dark' });

  test('it is night from the start, and the button brings the day', async ({ page }) => {
    await openRide(page);
    await expect(button(page)).toHaveAttribute('aria-pressed', 'true');
    expect(await lightest(page)).toBeLessThan(NIGHT_LUMINANCE);
    await button(page).click();
    await expect.poll(() => darkest(page)).toBeGreaterThan(DAYLIGHT_LUMINANCE);
    await page.reload();
    await expect(button(page)).toHaveAttribute('aria-pressed', 'false');
  });

  test('the site follows the system while it is open', async ({ page }) => {
    await page.goto('/resume');
    await expect(button(page)).toHaveAttribute('aria-pressed', 'true');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect(button(page)).toHaveAttribute('aria-pressed', 'false');
    expect(await pageColor(page)).toBe(DAY_PAPER);
  });

  test('the sky is dark all the way round', async ({ page }) => {
    await startRide(page);
    for (let at = 0; at < 15; at += 1.5) {
      await standAt(page, at);
      expect(await lightest(page), `at ${at}`).toBeLessThan(NIGHT_LUMINANCE);
    }
  });

  test('the résumé still prints on white paper', async ({ page }) => {
    await page.goto('/resume');
    expect(await pageColor(page)).toBe(NIGHT_PAPER);
    await page.emulateMedia({ media: 'print', colorScheme: 'dark' });
    expect(await pageColor(page)).toBe(DAY_PAPER);
    await page.emulateMedia({ media: 'screen', colorScheme: 'light' });
    await button(page).click();
    expect(await pageColor(page)).toBe(NIGHT_PAPER);
    await page.emulateMedia({ media: 'print', colorScheme: 'light' });
    expect(await pageColor(page)).toBe(DAY_PAPER);
  });

  test('every page is readable', async ({ page }) => {
    const check = async (where: string) => {
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze();
      const found = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
      expect(found, where).toEqual([]);
    };
    for (const path of ['/resume', '/nowhere', '/edit']) {
      await page.goto(path);
      await check(path);
    }
    await openRide(page);
    await check('the opening view');
    await page.locator('button.start').click();
    for (const [id, at] of [
      ['medway', 2],
      ['skills', 12],
      ['next', 14],
    ] as const) {
      await standAt(page, at);
      await atStop(page, id);
      await page.waitForTimeout(900);
      await check(id);
    }
    await page.locator('.site-header').getByRole('link').first().click();
    await page.waitForTimeout(600);
    await check('the résumé panel');
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false, colorScheme: 'dark' });
  test('the colors follow the system, and there is no button', async ({ page }) => {
    await page.goto('/resume');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.locator('html')).toHaveCSS('background-color', NIGHT_PAPER);
    await expect(page.locator('.theme-toggle')).toBeHidden();
  });
});
