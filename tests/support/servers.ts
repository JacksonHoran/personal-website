import { OWNER, REPOSITORY, TOKEN } from './fake-github.ts';

/** The servers the browser tests run against. All of them are on this computer. */
export const LIVE = 'http://localhost:4100';
export const LOCAL = 'http://localhost:4200';
export const GITHUB = 'http://127.0.0.1:4300';
export const LOCAL_ROOT = '.tmp/local-site';
export const OWNER_ID = String(OWNER.id);

/** Made-up values. They only work with the stand-in for GitHub. */
export const ownerSettings = {
  SITE_URL: LIVE,
  AUTH_SECRET: 'a-made-up-secret-that-only-the-tests-use',
  AUTH_TRUST_HOST: 'true',
  AUTH_GITHUB_ID: 'test-client',
  AUTH_GITHUB_SECRET: 'test-client-secret',
  GITHUB_REPOSITORY: REPOSITORY,
  GITHUB_CONTENT_TOKEN: TOKEN,
  GITHUB_STAND_IN: GITHUB,
};
