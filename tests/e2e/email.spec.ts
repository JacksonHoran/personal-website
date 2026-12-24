import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import site from '../../content/site.json' with { type: 'json' };
import { atStop, openRide, standAt } from '../support/ride';

const { email } = site.person;
const message = (page: Page) => page.locator('.copied > span');
const inHeader = (page: Page) => page.locator('.site-header').getByRole('button', { name: site.ui.email });
const inResume = (page: Page) => page.locator('.resume').getByRole('button', { name: email });

test.describe('with a clipboard', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('every email button copies the address and says so', async ({ page }) => {
    const copies = async (button: Locator) => {
      await page.evaluate(() => navigator.clipboard.writeText('something else'));
      await button.click();
      await expect(message(page)).toHaveText(`${site.ui.emailCopied} ${email}`);
      await expect(message(page)).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(email);
      await expect(message(page), 'the message leaves again').toHaveCount(0);
      await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
    };
    await openRide(page);
    await copies(inHeader(page));
    await page.locator('button.start').click();
    await standAt(page, 14);
    await atStop(page, 'next');
    await copies(page.locator('.card').getByRole('button', { name: site.ui.emailMe }));
    await page.locator('.site-header').getByRole('link', { name: site.ui.resume, exact: true }).click();
    await copies(inResume(page));
    await page.goto('/resume');
    await copies(inResume(page));
  });

  test('the message is announced, and is readable by day and at night', async ({ page }) => {
    await page.goto('/resume');
    await expect(page.locator('.copied')).toHaveAttribute('aria-live', 'polite');
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
      await inResume(page).click();
      await expect(message(page)).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
    }
  });

  test('it still copies where the usual way is refused', async ({ page }) => {
    await page.goto('/resume');
    await page.evaluate(async () => {
      await navigator.clipboard.writeText('something else');
      navigator.clipboard.writeText = () => Promise.reject(new DOMException('No', 'NotAllowedError'));
    });
    await inResume(page).click();
    await expect(message(page)).toContainText(site.ui.emailCopied);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(email);
  });
});

test('when nothing can be copied, it shows the address and does not claim otherwise', async ({ page }) => {
  await openRide(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
    document.execCommand = () => false;
  });
  await inHeader(page).click();
  await expect(message(page)).toHaveText(email);
  await message(page).locator('.address').click();
  expect(await page.evaluate(() => getSelection()!.toString())).toBe(email);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the address is there to read, and no button is there to do nothing', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.site-header .copy-email')).toBeHidden();
    await page.goto('/resume');
    await expect(page.locator('.resume').getByText(email)).toBeVisible();
    await expect(page.locator('.resume .copy-email svg')).toBeHidden();
  });
});
