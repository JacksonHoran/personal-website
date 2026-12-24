import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import site from '../../content/site.json' with { type: 'json' };
import { hasPhoneNumber } from '../../src/content/phone';
import { ownerSettings } from '../support/servers';

/** Searches everything a visitor can download: the built files, and each public page as it is served. */

const files = (folder: string): string[] =>
  readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
const PAGES = ['/', '/resume', '/nowhere', '/edit', '/edit/preview', '/sitemap.xml', '/robots.txt'];

async function everythingPublic(get: (path: string) => Promise<{ text(): Promise<string> }>) {
  const found = new Map<string, string>();
  for (const path of files('.next/static'))
    if (!/\.woff2$/.test(path)) found.set(path, readFileSync(path, 'utf8'));
  for (const page of PAGES) found.set(page, await (await get(page)).text());
  return found;
}
const placesWith = (found: Map<string, string>, wanted: string | RegExp) =>
  [...found]
    .filter(([, text]) => (typeof wanted === 'string' ? text.includes(wanted) : wanted.test(text)))
    .map(([k]) => k);

test('visitors cannot download a phone number, a draft or a secret', async ({ request }) => {
  const found = await everythingPublic((path) => request.get(path));
  expect(found.size).toBeGreaterThan(PAGES.length + 5);
  // Proof that the search works: public words are found.
  expect(placesWith(found, 'M.J. Coakley Landscape')).toContain('/');

  expect(
    placesWith(
      found,
      /(?<![\w.])(\+?1[-. ])?\(?[2-9]\d{2}\)?[-. \u00a0\u2010-\u2015]{1,3}\d{3}[-. \u00a0\u2010-\u2015]{1,3}\d{4}(?![\w.])/,
    ),
    'phone numbers',
  ).toEqual([]);
  // Ten digits in a row are common in code, so those are only looked for in what people read.
  for (const page of ['/', '/resume']) {
    const words = found.get(page)!.replace(/<(script|style)\b.*?<\/\1>|<[^>]*>/gs, '\n');
    expect(words).toContain(site.person.name);
    expect(hasPhoneNumber(words), `a phone number on ${page}`).toBe(false);
  }
  expect(placesWith(found, /["'(]tel:\+?\d/), 'phone links').toEqual([]);

  const shown = JSON.stringify([
    site.stops.filter((s) => s.visible),
    [...site.resume.experience, ...site.resume.projects].filter((e) => e.visible),
    site.signs,
    site.ui,
  ]);
  const hidden = site.stops
    .filter((s) => !s.visible)
    .flatMap((s) => [s.banner, ...Object.values(s.card ?? {})])
    .filter((text): text is string => typeof text === 'string' && !shown.includes(text));
  expect(hidden.length).toBeGreaterThan(0);
  for (const text of hidden) expect(placesWith(found, text), `hidden text: ${text}`).toEqual([]);
  expect(
    placesWith(found, /lorem ipsum|\bTODO\b|\bTBD\b|\bFIXME\b|draft note|\[PASTE/i),
    'draft notes',
  ).toEqual([]);

  for (const name of ['AUTH_SECRET', 'AUTH_GITHUB_SECRET', 'GITHUB_CONTENT_TOKEN'] as const) {
    expect(placesWith(found, ownerSettings[name]), `value of ${name}`).toEqual([]);
    expect(placesWith(found, `process.env.${name}`), name).toEqual([]);
  }
  expect(
    placesWith(found, /gh[pousr]_[A-Za-z0-9]{20,}|github_pat_\w{20,}|-----BEGIN [A-Z ]*PRIVATE KEY/),
    'keys',
  ).toEqual([]);
});

test('the code that saves to local files is not in the production build at all', () => {
  const server = files('.next/server').filter((path) => path.endsWith('.js'));
  const withText = (text: RegExp) => server.filter((path) => text.test(readFileSync(path, 'utf8')));
  // Proof that the search works: the GitHub store is there.
  expect(withText(/Publishing is not set up/)).not.toEqual([]);
  // Only the local store calls a saved file 'on-disk'.
  const localStore = /blob:\s*["']on-disk["']/;
  expect(readFileSync('src/server/local-store.ts', 'utf8')).toMatch(localStore);
  expect(withText(localStore)).toEqual([]);
});
