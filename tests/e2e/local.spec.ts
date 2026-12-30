import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type FrameLocator, type Page } from '@playwright/test';
import type site from '../../content/site.json';
import { MARKER, markerContent } from '../support/markers';
import { atStop, openRide, standAt, startRide } from '../support/ride';
import { LOCAL_ROOT } from '../support/servers';

/** Runs against the development server, which reads and writes files in a folder made for these tests. */

// They share that folder, so they take turns.
test.describe.configure({ mode: 'default', timeout: 90_000 });

const FILE = `${LOCAL_ROOT}/content/site.json`;
const saved = () => JSON.parse(readFileSync(FILE, 'utf8')) as typeof site;
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

test.beforeEach(() => copyFileSync('content/site.json', FILE));

test('every word on the site comes from the content file', async ({ page }) => {
  writeFileSync(FILE, JSON.stringify(markerContent()));
  await page.addInitScript(() => {
    // Signs in the 3D world are painted, so what is painted gets written down.
    const painted = new Set<string>();
    Object.assign(window, { painted });
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
      painted.add(text);
      return fillText.call(this, text, ...rest);
    };
  });
  const words = () =>
    page.evaluate(() => {
      const found: string[] = [document.title];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const parent = walker.currentNode.parentElement!;
        if (!parent.closest('script, style, noscript, nextjs-portal'))
          found.push(walker.currentNode.nodeValue!);
      }
      for (const el of document.querySelectorAll('body *'))
        for (const name of ['aria-label', 'alt', 'title', 'placeholder'])
          found.push(el.getAttribute(name) ?? '');
      for (const el of document.querySelectorAll('meta[name=description], meta[property^="og:"]'))
        if (!/image|type|url/.test(el.getAttribute('property') ?? ''))
          found.push(el.getAttribute('content')!);
      return found;
    });
  const leftovers = (texts: string[]) =>
    texts.map((t) => t.replace(MARKER, '').trim()).filter((t) => /[\p{L}\p{N}]/u.test(t));

  await openRide(page);
  expect(leftovers(await words())).toEqual([]);
  for (let at = 0; at < 15; at++) {
    await standAt(page, at);
    await page.waitForTimeout(450);
    expect(leftovers(await words()), `at stretch ${at}`).toEqual([]);
  }
  const painted = await page.evaluate(() => [...(window as unknown as { painted: Set<string> }).painted]);
  // Scoreboards paint one character at a time, so those are pieces of a marker.
  expect(leftovers(painted).filter((t) => !/^[zq\d]$/i.test(t))).toEqual([]);
  const { signs, billboards } = markerContent();
  const all = painted.join('\n').toLowerCase();
  for (const [key, text] of Object.entries(signs)) if (!/Score$/.test(key)) expect(all).toContain(text);
  for (const board of billboards) for (const t of [board.heading, ...board.lines]) expect(all).toContain(t);

  await page.goto('/resume');
  expect(leftovers(await words())).toEqual([]);
  await page.goto('/nowhere');
  expect(leftovers(await words())).toEqual([]);
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      return type.startsWith('webgl')
        ? null
        : (real as (...a: unknown[]) => unknown).call(this, type, ...rest);
    } as typeof real;
  });
  await page.goto('/');
  await page.locator('.no-3d').waitFor();
  expect(leftovers(await words())).toEqual([]);
});

async function openEditor(page: Page) {
  await page.goto('/edit');
  const preview = page.frameLocator('iframe');
  await expect(preview.locator('.ride.ready')).toBeVisible({ timeout: 60_000 });
  return preview;
}
const previewStop = (preview: FrameLocator, id: string) =>
  expect(preview.locator('canvas')).toHaveAttribute('data-stop', id, { timeout: 20_000 });

test('a banner, a stat, a bullet and a 3D sign all change live, then save to disk', async ({ page }) => {
  const preview = await openEditor(page);
  await button(page, 'Stops').click();
  await page.getByRole('button', { name: /Medway house/ }).click();
  await previewStop(preview, 'medway');
  await page.getByLabel('Banner', { exact: false }).first().fill('New banner');
  await expect(preview.locator('.banner')).toHaveText('New banner');
  await page.getByLabel('Number').first().fill('97%');
  await expect(preview.locator('.card dt').first()).toHaveText('97%');

  await button(page, 'Résumé').click();
  await expect(preview.getByRole('dialog')).toBeVisible();
  await page.locator('summary', { hasText: 'Rock Wall Lead' }).click();
  await page.getByRole('textbox', { name: 'Bullet 1' }).locator('visible=true').fill('A brand new bullet');
  await expect(preview.getByRole('dialog').getByText('A brand new bullet')).toBeVisible();

  await button(page, 'Signs and billboards').click();
  await page.getByLabel('Climbing wall sign').focus();
  await previewStop(preview, 'wall');
  await page.waitForTimeout(2500);
  const scene = () =>
    preview.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
      const ride = window.__ride!;
      ride.hold(8);
      for (let i = 0; i < 20; i++) ride.step(0.05, 10);
      return canvas.toDataURL();
    });
  const before = await scene();
  expect(await scene()).toBe(before);
  await page.getByLabel('Climbing wall sign').fill('Changed');
  await expect.poll(scene).not.toBe(before);

  // Nothing is saved until I say so.
  expect(readFileSync(FILE, 'utf8')).toBe(readFileSync('content/site.json', 'utf8'));
  await expect(page.getByText('4 unsaved changes')).toBeVisible();
  await button(page, 'Review and save').click();
  await button(page, 'Save to this computer').click();
  await expect(page.getByRole('heading', { name: 'Saved' })).toBeVisible();
  const { stops, resume, signs } = saved();
  expect(stops[2]!.banner).toBe('New banner');
  expect(stops[2]!.card!.stats![0]!.value).toBe('97%');
  expect(resume.experience[1]!.bullets[0]).toBe('A brand new bullet');
  expect(signs.rockWall).toBe('Changed');
  await page.goto('/resume');
  await expect(page.getByText('A brand new bullet')).toBeVisible();
});

test('clicking anything on the site opens its field', async ({ page }) => {
  const preview = await openEditor(page);
  const focused = (id: string) => expect(page.locator(`[id="field:${id}"]`)).toBeFocused();
  await preview.locator('.intro h1').click();
  await focused('person.name');
  await preview.locator('.site-header').getByRole('link', { name: 'LinkedIn' }).click();
  await focused('ui.linkedin');
  await preview.locator('.site-header').getByRole('link', { name: 'GitHub' }).click();
  await focused('ui.github');
  await preview.locator('button.start').click();
  await focused('ui.start');
  await preview.getByRole('button', { name: 'Ride to Foreman' }).click();
  await focused('stops.2.timelineLabel');
  await previewStop(preview, 'medway');
  await expect(preview.locator('.card h2')).toHaveText('Foreman');
  await preview.locator('.card dt').first().click();
  await focused('stops.2.card.stats.0.value');
  // The sign hangs on the wall, so its place on screen has to be found first.
  await button(page, 'Stops').click();
  await page.getByRole('button', { name: /Product screen/ }).click();
  await previewStop(preview, 'pennygate');
  await page.waitForTimeout(3000);
  // The banner is behind the 3D scene, so the click goes to the canvas in front of it.
  await expect(preview.locator('.banner')).toHaveCSS('opacity', '1');
  const banner = (await preview.locator('.banner').boundingBox())!;
  await page.mouse.click(banner.x + banner.width * 0.72, banner.y + banner.height * 0.2);
  await focused('stops.9.banner');
  const box = (await preview.locator('canvas').boundingBox())!;
  const sign = page.locator('[id="field:signs.pennygateScreen"]');
  for (let i = 0; i < 60 && !(await sign.count()); i++) {
    const x = box.x + box.width * (0.12 + (i % 10) * 0.07);
    const y = box.y + box.height * (0.25 + Math.floor(i / 10) * 0.05);
    await page.mouse.click(x, y);
    await page.waitForTimeout(60);
  }
  await expect(sign).toBeFocused();
});

test('lists can be added to, reordered and trimmed, and undo brings everything back', async ({ page }) => {
  await openEditor(page);
  await button(page, 'Résumé').click();
  const skills = page.getByRole('region', { name: 'Skills' });
  const values = () =>
    skills.getByRole('textbox').evaluateAll((all) => all.map((i) => (i as HTMLInputElement).value));
  const first = await values();
  await skills.getByRole('button', { name: 'Add skill' }).click();
  await expect(skills.getByRole('textbox').last()).toBeFocused();
  await page.keyboard.type('Rust');
  expect(await values()).toEqual([...first, 'Rust']);
  // Reorder from the keyboard, which is also how it works without a mouse.
  await skills.getByRole('button', { name: 'Move skill 1', exact: true }).focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(250);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(250);
  await page.keyboard.press('Space');
  await expect.poll(values).toEqual([first[1], first[0], ...first.slice(2), 'Rust']);
  await skills.getByRole('button', { name: 'Remove skill 3', exact: true }).click();
  await expect.poll(values).toEqual([first[1], first[0], ...first.slice(3), 'Rust']);
  for (let i = 0; i < 8; i++) await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(values).toEqual(first);
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect.poll(values).toEqual([...first, 'Rust']);
});

test('reorders by dragging', async ({ page }) => {
  await openEditor(page);
  await button(page, 'Résumé').click();
  const jobs = page.getByRole('region', { name: 'Experience' });
  const titles = () => jobs.locator('summary b').allInnerTexts();
  const [a, b, c] = await titles();
  const from = (await jobs.getByRole('button', { name: 'Move job 1', exact: true }).boundingBox())!;
  const to = (await jobs.getByRole('button', { name: 'Move job 3', exact: true }).boundingBox())!;
  await page.mouse.move(from.x + 8, from.y + 10);
  await page.mouse.down();
  await page.mouse.move(from.x + 8, from.y + 30, { steps: 5 });
  await page.mouse.move(to.x + 8, to.y + 24, { steps: 12 });
  await page.mouse.up();
  await expect.poll(titles).toEqual([b, c, a]);
});

test('a refresh keeps the draft', async ({ page }) => {
  await openEditor(page);
  await page.getByLabel('Opening line').fill('Still here');
  await page.reload();
  await expect(page.getByLabel('Opening line')).toHaveValue('Still here');
  await expect(page.getByText('1 unsaved change')).toBeVisible();
  await button(page, 'Review and save').click();
  await button(page, 'Discard all changes').click();
  await expect(page.getByText('Everything is saved to this computer')).toBeVisible();
});

test('hiding a stop removes its words, and colors warn when they are hard to read', async ({ page }) => {
  const preview = await openEditor(page);
  await button(page, 'Stops').click();
  await page.getByRole('button', { name: /Medway house/ }).click();
  await previewStop(preview, 'medway');
  await expect(preview.locator('.card')).toBeVisible();
  await page.getByLabel('Banner, as a code').fill('#cfeef0');
  await expect(page.getByText('hard to read on this sky')).toBeVisible();
  await page.getByLabel('Sky at the top, as a code').fill('#0a1030');
  await expect(page.getByText('This sky is too dark')).toBeVisible();
  await page.getByRole('switch', { name: 'Show this stop' }).click();
  await expect(preview.locator('.card')).toBeHidden();
  await expect(preview.getByRole('button', { name: 'Ride to Foreman' })).toHaveCount(0);
  await expect(preview.locator('canvas')).toHaveAttribute('data-stop', 'medway');
  // Its signs go blank with it, and the editor says so. What was typed stays for later.
  await button(page, 'All stops').click();
  await page.getByRole('button', { name: /^Office/ }).click();
  await page.getByRole('switch', { name: 'Show this stop' }).click();
  await button(page, 'Signs and billboards').click();
  await expect(page.getByText('Blank for now, because Office is switched off.')).toBeVisible();
  await expect(page.locator('[id="field:signs.internship"]')).toHaveValue(saved().signs.internship);
});

test('shows the site at phone size', async ({ page }) => {
  await openEditor(page);
  await button(page, 'Phone size').click();
  await expect.poll(() => page.locator('iframe').evaluate((f) => f.clientWidth)).toBe(390);
  await button(page, 'Hide').click();
  await expect(page.getByLabel('Opening line')).toHaveCount(0);
  await button(page, 'Show').click();
  await expect(page.getByLabel('Opening line')).toBeVisible();
});

test('words can be bold, italic and underlined, and the draft downloads as a PDF', async ({ page }) => {
  const preview = await openEditor(page);
  await button(page, 'Résumé').click();
  await page.locator('summary', { hasText: 'Rock Wall Lead' }).click();
  const field = page.locator('.field', { has: page.locator('[id="field:resume.experience.1.bullets.0"]') });
  const box = field.getByRole('textbox');
  const shown = preview.locator('[data-field="resume.experience.1.bullets.0"]');
  const select = (from: number, to: number) =>
    box.evaluate((el: HTMLTextAreaElement, [a, b]) => el.setSelectionRange(a!, b!), [from, to]);
  await box.fill('Big news today');
  await select(0, 3);
  await field.getByRole('button', { name: 'Bold' }).click();
  await expect(box).toHaveValue('**Big** news today');
  await expect(field.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
  await expect(shown.locator('strong')).toHaveText('Big');
  // The words are still selected, so the next style goes on top.
  await page.keyboard.press('ControlOrMeta+u');
  await expect(box).toHaveValue('**__Big__** news today');
  await expect(shown.locator('strong u')).toHaveText('Big');
  await select(12, 16);
  await page.keyboard.press('ControlOrMeta+i');
  await expect(box).toHaveValue('**__Big__** *news* today');
  await expect(shown.locator('em')).toHaveText('news');
  await expect(shown).toHaveText('Big news today');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(box).toHaveValue('**__Big__** news today');
  await page.keyboard.press('ControlOrMeta+Shift+z');

  // The PDF is made from the draft, which has not been saved.
  const download = page.waitForEvent('download');
  await button(page, 'Download as PDF').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Jackson-Horan-Resume.pdf');
  expect(readFileSync(await file.path(), 'latin1')).toMatch(/^%PDF-/);
  expect(readFileSync(FILE, 'utf8')).toBe(readFileSync('content/site.json', 'utf8'));

  await button(page, 'Review and save').click();
  await button(page, 'Save to this computer').click();
  await expect(page.getByRole('heading', { name: 'Saved' })).toBeVisible();
  expect(saved().resume.experience[1]!.bullets[0]).toBe('**__Big__** *news* today');
  await page.goto('/resume');
  await expect(page.locator('li strong u')).toHaveText('Big');
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveAttribute('href', '/resume.pdf');
});

test('a cover letter is written and downloaded like the résumé, and never reaches the content', async ({
  page,
}) => {
  const preview = await openEditor(page);
  await button(page, 'Cover letter').click();
  const letter = preview.getByRole('article', { name: 'Cover letter' });
  await expect(letter.getByRole('heading', { level: 1 })).toHaveText(saved().person.name);
  const field = (path: string) => page.locator(`[id="field:letter.${path}"]`);
  const headings = letter.getByRole('heading', { level: 2 });

  // Words are typed and formatted as on the résumé, and the letter follows.
  await field('recipient').fill('**Zyxcorp**\nJo Smith');
  await expect(letter.locator('strong')).toHaveText('Zyxcorp');
  await expect(letter.getByText('Jo Smith')).toBeVisible();
  const [starter, second] = await headings.allInnerTexts();
  await letter.getByText('Describe one project').click();
  const paragraph = field('sections.1.paragraphs.0');
  await expect(paragraph).toBeFocused();
  await paragraph.fill('Zyxwork that went well');
  await paragraph.evaluate((el: HTMLTextAreaElement) => el.setSelectionRange(0, 7));
  await page.keyboard.press('ControlOrMeta+b');
  await expect(paragraph).toHaveValue('**Zyxwork** that went well');
  await expect(letter.locator('strong', { hasText: 'Zyxwork' })).toBeVisible();

  const body = page.getByRole('region', { name: 'Body' });
  await body.getByRole('button', { name: 'Add section' }).click();
  await field('sections.5.heading').fill('Zyxheading');
  await field('sections.5.paragraphs.0').fill('Zyxlast');
  await expect(headings.last()).toHaveText('Zyxheading');
  await expect(letter.getByText('Zyxlast')).toBeVisible();
  // The first section with a heading moves below the second one, and the new one is hidden.
  await body.locator('summary', { hasText: starter }).click();
  await body.getByRole('button', { name: 'Move section 2', exact: true }).focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(250);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(250);
  await page.keyboard.press('Space');
  await expect
    .poll(() => headings.allInnerTexts())
    .toEqual([second, starter, expect.any(String), 'Zyxheading']);
  await field('sections.5.visible').click();
  await expect(letter.getByText('Zyxheading')).toHaveCount(0);
  await expect(letter.getByText('Zyxlast')).toHaveCount(0);

  const download = page.waitForEvent('download');
  await button(page, 'Download as PDF').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Jackson-Horan-Cover-Letter.pdf');
  expect(readFileSync(await file.path(), 'latin1')).toMatch(/^%PDF-/);

  // Starting over is one step, and undo brings all of it back.
  await button(page, 'Start over').click();
  await expect(letter.getByText('Zyx')).toHaveCount(0);
  await button(page, 'Undo').click();
  await expect(letter.locator('strong').first()).toHaveText('Zyxcorp');

  await expect(page.getByText('Everything is saved to this computer')).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.stringify(localStorage))).toContain('Zyxwork');
  await page.reload();
  await button(page, 'Cover letter').click();
  await expect(field('recipient')).toHaveValue('**Zyxcorp**\nJo Smith');
  await expect(letter.getByText('Zyxwork that went well')).toBeVisible();

  // Saving a change to the site sends and saves none of it.
  const sent = page.waitForRequest((request) => request.url().endsWith('/api/edit/publish'));
  await button(page, 'Profile').click();
  await page.getByLabel('Opening line').fill('An unrelated change');
  await button(page, 'Review and save').click();
  await button(page, 'Save to this computer').click();
  expect((await sent).postData()).not.toMatch(/zyx/i);
  await expect(page.getByRole('heading', { name: 'Saved' })).toBeVisible();
  expect(saved().person.tagline).toBe('An unrelated change');
  expect(readFileSync(FILE, 'utf8')).not.toMatch(/zyx|recipient/i);
  await button(page, 'Close').click();
  await button(page, 'Cover letter').click();
  await expect(field('recipient')).toHaveValue('**Zyxcorp**\nJo Smith');
});

test('the letter lies over the site only while it is being worked on', async ({ page }) => {
  const preview = await openEditor(page);
  const letter = preview.getByRole('article', { name: 'Cover letter' });
  const start = preview.locator('button.start');
  for (const name of ['Signs and billboards', 'Files', 'Résumé', 'Profile']) {
    await button(page, 'Cover letter').click();
    await expect(letter).toBeVisible();
    // Nothing behind the letter can be reached.
    await expect(preview.locator('main')).toHaveAttribute('inert');
    await button(page, name).click();
    await expect(letter).toHaveCount(0);
    await expect(preview.locator('main')).not.toHaveAttribute('inert');
  }
  await expect(start).toBeVisible();

  // Paper is white, also at night.
  await page.emulateMedia({ colorScheme: 'dark' });
  await button(page, 'Cover letter').click();
  await expect(letter).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  await expect(letter).toHaveCSS('color', 'rgb(23, 38, 63)');

  // The name at the top is the one in the profile, and the letter stays to show it.
  await letter.getByText(saved().person.email).click();
  await expect(page.locator('[id="field:person.email"]')).toBeFocused();
  await letter.getByRole('heading', { level: 1 }).click();
  const name = page.locator('[id="field:person.name"]');
  await expect(name).toBeFocused();
  await name.fill('Somebody Else');
  await expect(letter.getByRole('heading', { level: 1 })).toHaveText('Somebody Else');
  await button(page, 'Cover letter').click();
  await button(page, 'Go to Profile').click();
  await expect(name).toBeFocused();
  await expect(letter).toBeVisible();
  await button(page, 'Profile').click();
  await expect(letter).toHaveCount(0);
  await expect(start).toBeVisible();
});

test('a résumé entry can have a link', async ({ page }) => {
  const preview = await openEditor(page);
  await button(page, 'Résumé').click();
  await page.locator('summary', { hasText: 'Rock Wall Lead' }).click();
  const box = page.locator('[id="field:resume.experience.1.link"]');
  const shown = preview.locator('[data-field="resume.experience.1.link"]');
  await expect(shown).toHaveCount(0);
  await box.fill('example.com/wall');
  await expect(page.getByText('This must be a full address starting with https://')).toBeVisible();
  await box.fill('https://www.example.com/wall/');
  await expect(shown).toHaveText('example.com/wall');
  // In the editor a click opens the field instead of the address.
  await page.getByRole('textbox', { name: 'Title' }).locator('visible=true').focus();
  await shown.click();
  await expect(box).toBeFocused();

  await button(page, 'Review and save').click();
  await expect(page.getByText('Résumé, Rock Wall Lead: link')).toBeVisible();
  await button(page, 'Save to this computer').click();
  await expect(page.getByRole('heading', { name: 'Saved' })).toBeVisible();
  await page.goto('/resume');
  const link = page.getByRole('link', { name: 'example.com/wall' });
  await expect(link).toHaveAttribute('href', 'https://www.example.com/wall/');
  // An empty field takes the link away again, and leaves nothing behind in the content.
  await page.goto('/edit');
  await button(page, 'Résumé').click();
  await page.locator('summary', { hasText: 'Rock Wall Lead' }).click();
  await box.fill('');
  await button(page, 'Review and save').click();
  await button(page, 'Save to this computer').click();
  await expect(page.getByRole('heading', { name: 'Saved' })).toBeVisible();
  expect(saved().resume.experience[1]).not.toHaveProperty('link');
});

test('a card link to an email address becomes a copy button', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const file = saved();
  const stop = file.stops.find((s) => s.id === 'pennygate')!;
  stop.card!.links = [{ label: 'Write to us', url: 'mailto:hello@example.com?subject=Hi' }];
  writeFileSync(FILE, JSON.stringify(file));
  await startRide(page);
  await standAt(page, 10);
  await atStop(page, 'pennygate');
  await page.locator('.card').getByRole('button', { name: 'Write to us' }).click();
  await expect(page.locator('.copied > span')).toContainText('hello@example.com');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('hello@example.com');
  await page.evaluate(() => navigator.clipboard.writeText('what the owner copied'));

  // In the editor a click opens the field and leaves the clipboard alone.
  const preview = await openEditor(page);
  await preview.locator('.site-header .copy-email').click();
  await expect(page.locator('[id="field:ui.email"]')).toBeFocused();
  await expect(preview.locator('.copied > span')).toHaveCount(0);
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('what the owner copied');
});

test('the PDF button says what to fix first', async ({ page }) => {
  await openEditor(page);
  await page.getByLabel('Email').fill('not an email');
  await button(page, 'Résumé').click();
  await button(page, 'Download as PDF').click();
  await expect(page.getByRole('alert').filter({ hasText: 'Fix this first' })).toContainText('Profile: email');
});

test('an uploaded résumé PDF replaces the one the site makes, and a fake one is refused', async ({
  page,
}) => {
  await openEditor(page);
  await button(page, 'Files').click();
  const picker = page.locator('input[type=file]');
  await expect(page.getByText('up to 4 MB')).toBeVisible();
  await picker.setInputFiles({
    name: 'resume.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('nope'),
  });
  await expect(page.getByText('This file is not a PDF')).toBeVisible();
  const large = Buffer.concat([Buffer.from('%PDF-1.7'), Buffer.alloc(4 * 1024 * 1024)]);
  await picker.setInputFiles({ name: 'big.pdf', mimeType: 'application/pdf', buffer: large });
  await expect(page.getByText('This file is larger than 4 MB')).toBeVisible();
  const real = Buffer.from('%PDF-1.7\n%%EOF\n');
  await picker.setInputFiles({ name: 'My Résumé.pdf', mimeType: 'application/pdf', buffer: real });
  await expect(page.getByRole('link', { name: /^my-re-sume-[0-9a-f]{10}\.pdf$/ })).toBeVisible();
  await button(page, 'Review and save').click();
  await button(page, 'Save to this computer').click();
  await expect(page.getByRole('heading', { name: 'Saved' })).toBeVisible();
  const { pdf } = saved().resume as { pdf?: string };
  expect(readFileSync(`${LOCAL_ROOT}/public${pdf}`).equals(real)).toBe(true);
  await page.goto('/resume');
  await expect(page.getByRole('link', { name: 'Download PDF' })).toHaveAttribute('href', pdf!);
});
