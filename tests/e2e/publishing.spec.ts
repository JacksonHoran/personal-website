import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { setAt } from '../../src/content/paths';
import { control } from '../support/ride';
import { GITHUB, LIVE } from '../support/servers';

/** The whole publishing path in the production build, against the stand-in for GitHub. */

// The stand-in is shared, so these take turns.
test.describe.configure({ mode: 'default' });

const original = JSON.parse(readFileSync('content/site.json', 'utf8')) as object;
const file = (content: object) => `${JSON.stringify(content, null, 2)}\n`;
const github = (command: object = {}) => control(GITHUB, command);

test.beforeEach(() => github({ reset: file(original), user: 'owner', failWith: null }));

async function signIn(page: Page) {
  await page.goto('/edit');
  await page.getByRole('button', { name: 'Sign in with GitHub' }).click();
}
async function openEditor(page: Page) {
  await signIn(page);
  await expect(page.getByLabel('Opening line')).toBeVisible();
}
/** Pretends the new version finished deploying the second time the editor asks. */
async function deploySoon(page: Page) {
  let version = '';
  let asked = 0;
  page.on('response', async (r) => {
    if (r.url().endsWith('/api/edit/publish') && r.ok())
      version = ((await r.json()) as { version: string }).version;
  });
  await page.route('**/api/edit/live', (route) =>
    route.fulfill({ json: { version: ++asked > 1 ? version : 'the old one' } }),
  );
}

test('a stranger who signs in is refused by every page and endpoint', async ({ page }) => {
  await github({ user: 'stranger' });
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'You do not have access' })).toBeVisible();
  for (const path of ['/edit', '/edit/preview']) {
    const response = (await page.goto(path))!;
    expect(response.status()).toBe(403);
    await expect(page.locator('.editor, iframe')).toHaveCount(0);
  }
  const id = 'a'.repeat(40);
  const answers = await page.evaluate(
    async (paths) =>
      Promise.all(
        paths.map(async ([method, path]) => {
          const headers = { 'content-type': 'application/json' };
          const response = await fetch(path!, {
            method,
            headers,
            body: method === 'POST' ? '{}' : undefined,
          });
          return [response.status, Object.keys((await response.json()) as object).join()];
        }),
      ),
    [
      ['GET', '/api/edit/history'],
      ['GET', `/api/edit/history/${id}`],
      ['GET', '/api/edit/live'],
      ['POST', '/api/edit/publish'],
      ['POST', '/api/edit/uploads?path=/uploads/a-0123456789.png'],
    ],
  );
  expect(answers).toEqual(Array(5).fill([403, 'error']));
  await page.goto('/edit');
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('button', { name: 'Sign in with GitHub' })).toBeVisible();
});

test('the owner edits, uploads an image, publishes and waits until it is live', async ({ page }) => {
  await openEditor(page);
  await deploySoon(page);
  await page.getByLabel('Opening line').fill('Published from the editor');
  await page.getByRole('button', { name: 'Files', exact: true }).click();
  await page.getByRole('button', { name: 'Choose a project image' }).click();
  await expect(page.getByText('must end up under 4 MB')).toBeVisible();
  await page.locator('input[type=file]').setInputFiles('jackson-horan-site-starter/reference/00-intro.png');
  await expect(page.getByText('This cannot be empty')).toBeVisible();
  const review = page.getByRole('button', { name: 'Review and publish' });
  await review.click();
  await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Product screen: card image description' }).click();
  await page.getByLabel('What the image shows').fill('The planet');
  await review.click();
  await expect(page.getByText('2 changes since the last publish.')).toBeVisible();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText('Waiting for the new version to go live')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your changes are live' })).toBeVisible({ timeout: 20_000 });
  const repository = await github();
  expect(repository.content).toContain('Published from the editor');
  expect(repository.files).toContainEqual(
    expect.stringMatching(/^public\/uploads\/00-intro-[0-9a-f]{10}\.webp$/),
  );
  expect(repository.messages[0]).toContain('Edit site: ');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('No unpublished changes')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Opening line')).toHaveValue('Published from the editor');
});

test('a change made elsewhere is never overwritten, and I choose what to keep', async ({ page }) => {
  await openEditor(page);
  await deploySoon(page);
  await page.getByLabel('Name', { exact: true }).fill('My Name');
  await page.getByLabel('Opening line').fill('My line');
  let elsewhere = setAt(original, 'person.tagline', 'Their line');
  elsewhere = setAt(elsewhere, 'person.location', 'Their town');
  await github({ edit: file(elsewhere) });
  await page.getByRole('button', { name: 'Review and publish' }).click();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'The site changed somewhere else' });
  await expect(dialog).toBeVisible();
  expect((await github()).content).toBe(file(elsewhere));
  // What I typed starts as mine. What I never touched starts as theirs.
  const choice = (label: string, side: string) =>
    dialog.getByRole('group', { name: label }).getByRole('radio', { name: side });
  await expect(choice('Profile: name', 'Your draft')).toBeChecked();
  await expect(choice('Profile: opening line', 'Your draft')).toBeChecked();
  await expect(choice('Profile: location', 'Published')).toBeChecked();
  await expect(dialog.getByText('Their line')).toBeVisible();
  await choice('Profile: opening line', 'Published').check();
  await dialog.getByRole('button', { name: 'Continue with these' }).click();
  await page.getByRole('button', { name: 'Review and publish' }).click();
  await expect(page.getByText('One change since the last publish.')).toBeVisible();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your changes are live' })).toBeVisible({ timeout: 20_000 });
  expect((await github()).content).toBe(file(setAt(elsewhere, 'person.name', 'My Name')));
});

test('a draft from before a change elsewhere asks as soon as the editor opens', async ({ page }) => {
  await openEditor(page);
  await page.getByLabel('Name', { exact: true }).fill('My Name');
  await expect(page.getByText('1 unpublished change')).toBeVisible();
  await page.waitForTimeout(500);
  await github({ edit: file(setAt(original, 'person.tagline', 'Their line')) });
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'The site changed somewhere else' })).toBeVisible();
});

test('history restores an older version', async ({ page }) => {
  await github({ edit: file(setAt(original, 'person.tagline', 'A mistake')) });
  await openEditor(page);
  await deploySoon(page);
  await expect(page.getByLabel('Opening line')).toHaveValue('A mistake');
  await page.getByRole('button', { name: 'History' }).click();
  await expect(page.getByText('Edited somewhere else')).toBeVisible();
  await page.getByRole('button', { name: 'Restore' }).click();
  await expect(page.getByText('One change since the last publish.')).toBeVisible();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Your changes are live' })).toBeVisible({ timeout: 20_000 });
  const repository = await github();
  expect(repository.content).toBe(file(original));
  expect(repository.messages).toHaveLength(3);
});

test('a failed save says why in plain words and keeps the draft', async ({ page }) => {
  await openEditor(page);
  await page.getByLabel('Opening line').fill('Do not lose me');
  await github({ failWith: 401 });
  await page.getByRole('button', { name: 'Review and publish' }).click();
  const publish = page.getByRole('button', { name: 'Publish', exact: true });
  await publish.click();
  await expect(page.getByRole('alert').filter({ hasText: 'access token' })).toContainText(
    'It has probably expired. The README explains how to replace it. Your draft is safe in this browser.',
  );
  await page.route('**/api/edit/publish', (route) => route.abort());
  await publish.click();
  await expect(page.getByRole('alert').filter({ hasText: 'cannot be reached' })).toBeVisible();
  await github({ failWith: null });
  await page.reload();
  await expect(page.getByLabel('Opening line')).toHaveValue('Do not lose me');
});

test('the save endpoints refuse bad content, other paths, large files and other sites', async ({ page }) => {
  await openEditor(page);
  const before = await github();
  const cookies = await page.context().cookies();
  const cookie = cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  const post = async (path: string, body: BodyInit, headers: Record<string, string> = {}) => {
    const all = { cookie, origin: LIVE, 'content-type': 'application/json', ...headers };
    const response = await fetch(`${LIVE}/api/edit/${path}`, { method: 'POST', headers: all, body });
    return [response.status, ((await response.json()) as { error?: string }).error ?? ''] as const;
  };
  const base = 'a'.repeat(40);
  const save = (content: object, uploads: object[] = []) =>
    post('publish', JSON.stringify({ content, base, uploads }));
  const png = Buffer.from('89504e470d0a1a0a0000', 'hex');

  const unsafe = { heading: 'x', links: [{ label: 'x', url: 'javascript:alert(1)' }] };
  expect(await save(setAt(original, 'stops.9.card', unsafe))).toEqual([
    422,
    expect.stringContaining('https'),
  ]);
  expect(await save({ ...original, extra: true })).toEqual([422, expect.any(String)]);
  expect((await post('publish', 'not json'))[0]).toBe(400);
  expect((await post('publish', '{}', { 'content-type': 'text/plain' }))[0]).toBe(415);
  expect((await post('publish', 'x'.repeat(600 * 1024)))[0]).toBe(413);

  const escape = { path: '/../package.json', blob: 'b', receipt: 'r' };
  expect(await save(original, [escape])).toEqual([422, expect.stringContaining('uploads folder')]);
  const unchecked = { path: '/uploads/a-0123456789.png', blob: 'b', receipt: 'r' };
  expect(await save(original, [unchecked])).toEqual([400, expect.stringContaining('not checked')]);

  for (const path of ['/content/site.json', '/uploads/../../x.png', '/uploads/page.html'])
    expect((await post(`uploads?path=${encodeURIComponent(path)}`, png))[0]).toBe(400);
  const target = 'uploads?path=/uploads/a-0123456789.png';
  expect(await post(target, '<script>')).toEqual([415, expect.stringContaining('not a real PNG')]);
  expect((await post(target, new Uint8Array(4 * 1024 * 1024 + 1)))[0]).toBe(413);

  for (const origin of ['https://evil.example', 'null', '', 'http://localhost:9999'])
    expect(
      (await post('publish', JSON.stringify({ content: original, base, uploads: [] }), { origin }))[0],
    ).toBe(403);
  expect((await post(target, png, { 'sec-fetch-site': 'cross-site' }))[0]).toBe(403);
  expect((await github()).head).toBe(before.head);
});

test('the access token never reaches the browser', async ({ page }) => {
  const bodies: string[] = [];
  page.on('response', async (r) => bodies.push(await r.text().catch(() => '')));
  await openEditor(page);
  await page.getByRole('button', { name: 'History' }).click();
  await expect(page.getByText('First version')).toBeVisible();
  expect(bodies.length).toBeGreaterThan(5);
  for (const secret of ['test-content-token', 'test-client-secret', 'a-made-up-secret'])
    expect(bodies.filter((b) => b.includes(secret))).toEqual([]);
});
