import { expect, test } from '@playwright/test';
import site from '../../content/site.json' with { type: 'json' };
import { plainText } from '../../src/content/rich-text';

/** A short visit, repeated in every browser. */
test('opens, rides and shows the résumé', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(m.text());
  });
  // Only Vercel has the script that counts visits. Here its address would be an error in the console.
  await page.route('**/_vercel/insights/script.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: '' }),
  );
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.person.name);
  await expect(page.locator('.ride.ready, .no-3d')).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('.ride.ready'), 'the 3D ride should start').toBeVisible();
  await page.locator('button.start').click();
  await page.getByRole('button', { name: 'Ride to Foreman' }).click();
  await expect(page.locator('.card h2')).toHaveText('Foreman', { timeout: 30_000 });
  await expect(page.locator('canvas')).toHaveAttribute('data-facing', 'left');
  await page.locator('.site-header').getByRole('link', { name: site.ui.resume, exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: site.ui.close }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.goto('/resume');
  await expect(page.getByText(plainText(site.resume.experience[0]!.bullets[0]!))).toBeVisible();

  // The clipboard belongs to whoever runs these tests, so what would be copied is written down instead.
  const { email } = site.person;
  await page.evaluate(() => {
    navigator.clipboard.writeText = (text) => {
      document.documentElement.dataset.copied = text;
      return Promise.resolve();
    };
  });
  await page.locator('.resume').getByRole('button', { name: email }).click();
  await expect(page.locator('.copied > span')).toHaveText(`${site.ui.emailCopied} ${email}`);
  await expect(page.locator('html')).toHaveAttribute('data-copied', email);
  // Copying the whole résumé by hand still brings the address along.
  const all = await page.evaluate(() => {
    getSelection()!.selectAllChildren(document.querySelector('.resume')!);
    return getSelection()!.toString();
  });
  expect(all).toContain(email);
  expect(problems).toEqual([]);
});
