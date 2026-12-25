import { mkdirSync, copyFileSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';
import { GITHUB, LIVE, LOCAL, LOCAL_ROOT, OWNER_ID, ownerSettings } from './tests/support/servers.ts';

// The local editor writes files, so its tests get a folder of their own.
mkdirSync(`${LOCAL_ROOT}/content`, { recursive: true });
if (!process.env.TEST_WORKER_INDEX) copyFileSync('content/site.json', `${LOCAL_ROOT}/content/site.json`);

const gpu = process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [];
const chrome = { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } };
const chromium = { ...chrome, channel: 'chromium', launchOptions: { args: gpu } };
const everywhere = /browsers\.spec/;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  forbidOnly: true,
  reporter: [['list']],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: { baseURL: LIVE },
  projects: [
    {
      name: 'site',
      testMatch: /site\.spec|access\.spec|a11y\.spec|night\.spec|email\.spec|hands\.spec|zoom\.spec/,
      use: chromium,
    },
    { name: 'publishing', testMatch: /publishing\.spec/, use: chromium },
    { name: 'local', testMatch: /local\.spec/, use: { ...chromium, baseURL: LOCAL } },
    { name: 'safari', testMatch: everywhere, use: { ...devices['Desktop Safari'] } },
    { name: 'iphone', testMatch: everywhere, use: { ...devices['iPhone 15'] } },
    { name: 'firefox', testMatch: everywhere, use: { ...devices['Desktop Firefox'] } },
    { name: 'chrome', testMatch: everywhere, use: chromium },
  ],
  // `npm run build` has to run first. These tests check the real production build.
  webServer: [
    {
      command: `node tests/support/start-fake-github.ts ${new URL(GITHUB).port}`,
      port: +new URL(GITHUB).port,
    },
    {
      command: `npx next start -H localhost -p ${new URL(LIVE).port}`,
      url: `${LIVE}/robots.txt`,
      env: { ...ownerSettings, EDITOR_GITHUB_ID: OWNER_ID },
    },
    {
      command: `npx next dev -H localhost -p ${new URL(LOCAL).port}`,
      url: `${LOCAL}/robots.txt`,
      env: { NEXT_DIST_DIR: '.next-local', LOCAL_CONTENT_ROOT: LOCAL_ROOT },
    },
  ],
});
