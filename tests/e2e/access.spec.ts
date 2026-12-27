import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { encode } from '@auth/core/jwt';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { LIVE, OWNER_ID, ownerSettings } from '../support/servers';

const content = readFileSync('content/site.json', 'utf8');
const VERSION = 'a'.repeat(40);

/** Every way into the editor. */
const ENDPOINTS = [
  ['GET', '/api/edit/history'],
  ['GET', `/api/edit/history/${VERSION}`],
  ['GET', '/api/edit/live'],
  ['POST', '/api/edit/publish'],
  ['POST', '/api/edit/resume-pdf'],
  ['POST', '/api/edit/letter-pdf'],
  ['POST', '/api/edit/uploads?path=/uploads/a-0123456789.png'],
] as const;

async function expectShut(request: APIRequestContext, address: string, status: number) {
  for (const [method, path] of ENDPOINTS) {
    const response = await request.fetch(address + path, {
      method,
      headers: { origin: address, 'content-type': 'application/json' },
      data: method === 'POST' ? `{"content":${content},"base":"${VERSION}","uploads":[]}` : undefined,
    });
    expect(response.status(), `${method} ${path}`).toBe(status);
    expect(Object.keys((await response.json()) as object)).toEqual(['error']);
  }
}

test('someone who is not signed in gets nothing', async ({ page, request }) => {
  await expectShut(request, LIVE, 401);
  for (const path of ['/edit', '/edit/preview']) {
    const response = (await page.goto(path))!;
    expect(response.status()).toBe(401);
    expect(response.headers()['x-robots-tag']).toContain('noindex');
    await expect(page.getByRole('button', { name: 'Sign in with GitHub' })).toBeVisible();
    await expect(page.locator('.editor, iframe')).toHaveCount(0);
  }
});

test('a made-up session is not a session', async ({ page, request, context }) => {
  await context.addCookies([
    { name: 'authjs.session-token', value: 'eyJhbGciOiJub25lIn0..e30.', url: LIVE },
    { name: '__Secure-authjs.session-token', value: 'made-up', url: LIVE.replace('http', 'https') },
  ]);
  expect((await page.goto('/edit'))!.status()).toBe(401);
  expect((await request.get('/api/edit/history')).status()).toBe(401);
});

test('a session cannot be renewed past twelve hours', async ({ playwright }) => {
  const name = 'authjs.session-token';
  const visit = async (hoursAgo: number) => {
    const token = { githubId: OWNER_ID, signedInAt: Date.now() - hoursAgo * 60 * 60 * 1000 };
    const value = await encode({ token, secret: ownerSettings.AUTH_SECRET, salt: name });
    const request = await playwright.request.newContext({ extraHTTPHeaders: { cookie: `${name}=${value}` } });
    const session = await request.get(`${LIVE}/api/auth/session`);
    const live = await request.get(`${LIVE}/api/edit/live`);
    return [await session.json(), live.status()] as const;
  };
  expect(await visit(11)).toEqual([expect.objectContaining({ githubId: OWNER_ID }), 200]);
  expect(await visit(13)).toEqual([null, 401]);
});

test('pages carry the security headers, and only the preview can be framed', async ({ request }) => {
  for (const path of ['/', '/resume', '/edit']) {
    const headers = (await request.get(path)).headers();
    const policy = headers['content-security-policy']!;
    expect(policy).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'(;|$)/);
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['strict-transport-security']).toBeTruthy();
    expect(headers['x-powered-by']).toBeUndefined();
  }
  const preview = (await request.get('/edit/preview')).headers();
  expect(preview['content-security-policy']).toContain("frame-ancestors 'self'");
});

test('local editing cannot be switched on in a production build', async ({ playwright }) => {
  test.setTimeout(40_000);
  // The build is told it is development in every way an environment can, and has no sign-in settings.
  const port = 4100 + 50;
  const address = `http://localhost:${port}`;
  const server = spawn(
    'node',
    ['node_modules/next/dist/bin/next', 'start', '-H', 'localhost', '-p', `${port}`],
    {
      env: {
        PATH: process.env.PATH,
        NODE_ENV: 'development',
        LOCAL_CONTENT_ROOT: '.tmp/should-never-exist',
      } as unknown as NodeJS.ProcessEnv,
      stdio: 'ignore',
    },
  );
  try {
    const request = await playwright.request.newContext();
    await expect
      .poll(
        () =>
          request.get(`${address}/robots.txt`).then(
            (r) => r.status(),
            () => 0,
          ),
        { timeout: 20_000 },
      )
      .toBe(200);
    await expectShut(request, address, 401);
    const page = await request.get(`${address}/edit`);
    expect(page.status()).toBe(401);
    expect(await page.text()).toContain('Editing is not set up');
    expect((await request.get(`${address}/api/auth/providers`)).status()).toBe(404);
  } finally {
    server.kill();
  }
});
