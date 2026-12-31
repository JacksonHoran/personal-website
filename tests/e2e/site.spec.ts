import { expect, test } from '@playwright/test';
import site from '../../content/site.json' with { type: 'json' };
import { plainText } from '../../src/content/rich-text';
import { atStop, info, openRide, standAt, startRide } from '../support/ride';

const career = site.stops.filter((s) => s.visible && 'card' in s);
const labels = career.map((s) => ('timelineLabel' in s ? s.timelineLabel! : ''));

test('the name, line and buttons are there before any 3D has loaded', async ({ page }) => {
  // The scene never arrives, so everything on screen comes from the server.
  await page.route('**/_next/static/chunks/**', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.person.name);
  await expect(page.getByText(site.person.tagline)).toBeVisible();
  await expect(page.getByRole('link', { name: site.ui.readResume })).toBeVisible();
});

test('the flat planet waits behind the picture, so it can never cover the real one', async ({ page }) => {
  // Only the scripts stay away. The styles have to arrive.
  await page.route('**/_next/static/chunks/**/*.js', (route) => route.abort());
  await page.goto('/');
  const order = await page.evaluate(() => {
    const flat = document.querySelector<HTMLElement>('.ocean')!;
    flat.style.pointerEvents = 'auto';
    const { x, y, width, height } = flat.getBoundingClientRect();
    return document.elementsFromPoint(x + width / 2, y + height / 2).map((el) => el.className || el.tagName);
  });
  expect(order.slice(0, 3)).toEqual(['CANVAS', 'ocean', 'sky']);
});

test('the scene is fetched along with the page, and only once', async ({ page }) => {
  // Held back long enough to show that the scene does not wait for the scripts that will use it.
  const [first] = (await (await page.request.get('/')).text()).match(/\/_next\/static\/chunks\/[^"]+\.js/)!;
  let released = false;
  await page.route(`**${first}`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    released = true;
    await route.continue();
  });
  const scripts: { url: string; early: boolean; size: Promise<number> }[] = [];
  page.on('response', (response) => {
    if (!response.url().includes('/_next/static/chunks/')) return;
    const size = response.body().then((body) => body.length);
    scripts.push({ url: response.url(), early: !released, size });
  });
  await openRide(page);
  const sizes = await Promise.all(scripts.map((s) => s.size));
  // The scene is by far the largest file.
  const scene = scripts[sizes.indexOf(Math.max(...sizes))]!;
  expect(scene.early).toBe(true);
  expect(scripts.filter((s) => s.url === scene.url)).toHaveLength(1);
  expect(await (await page.request.get('/resume')).text()).not.toContain(new URL(scene.url).pathname);
});

test('the planet has its own place from the first moment it shows', async ({ page }) => {
  await page.addInitScript(() => {
    const seen = window as unknown as { __ride?: { planetFrame: unknown }; __first?: unknown };
    new MutationObserver((_, watching) => {
      if (!document.querySelector('.ride.growing')) return;
      watching.disconnect();
      seen.__first = { ...(seen.__ride!.planetFrame as object) };
    }).observe(document, { subtree: true, attributeFilter: ['class'] });
  });
  await openRide(page);
  await expect(page.locator('.ride.ready')).toBeVisible();
  const first = await page.evaluate(() => (window as unknown as { __first?: unknown }).__first);
  expect(first).toEqual(await page.locator('.planet').boundingBox());
});

test('the planet shows while its landmarks are still being built, and the ride waits for them', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const seen: string[] = [];
    Object.assign(window, { __states: seen });
    new MutationObserver(() => {
      const state = document.querySelector('.ride')?.className.match(/loading|growing|ready/)?.[0];
      if (!state) return;
      const line = `${state}, start ${document.querySelector('.start')!.matches(':disabled') ? 'off' : 'on'}`;
      if (seen.at(-1) !== line) seen.push(line);
    }).observe(document, { subtree: true, attributeFilter: ['class', 'disabled'] });
  });
  await openRide(page);
  await expect(page.locator('.ride.ready')).toBeVisible();
  const states = await page.evaluate(() => (window as unknown as { __states: string[] }).__states);
  expect(states).toEqual(['growing, start off', 'ready, start on']);
});

test('the flat planet is gone once the real one is there', async ({ page }) => {
  await openRide(page);
  await expect(page.locator('.ride.ready')).toBeVisible();
  await expect(page.locator('.ocean')).toHaveCount(0);
  await expect(page.locator('.ride canvas')).toHaveCSS('opacity', '1');
});

test('rides from the first stop to the last with the timeline', async ({ page }) => {
  await startRide(page);
  await atStop(page, 'boston');
  for (const [i, stop] of career.entries()) {
    await page.getByRole('button', { name: `Ride to ${labels[i]}`, exact: true }).click();
    await atStop(page, stop.id);
    await expect(page.locator('.card h2')).toHaveText(stop.card!.heading);
    await expect(page.locator('.card')).toBeVisible();
    await expect(page.locator('canvas')).toHaveAttribute('data-facing', 'left');
  }
});

test('rides there and back with the arrow keys, and faces the way he goes', async ({ page }) => {
  await startRide(page);
  await atStop(page, 'boston');
  // Autopilot would carry on after each stop. Pausing it leaves only the keys.
  await page.getByRole('button', { name: site.ui.pause, exact: true }).click();
  for (const stop of career.slice(1)) {
    await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => (await info(page)).facing).toBe('left');
    await atStop(page, stop.id);
    await expect.poll(async () => Math.abs((await info(page)).velocity)).toBeLessThan(0.2);
  }
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await info(page)).facing).toBe('right');
  await atStop(page, career.at(-2)!.id);
});

test('autopilot rides the whole way, passes every place in order and stops at the end', async ({ page }) => {
  await startRide(page);
  // The clock runs fast here. The ride itself is the same as for a visitor.
  const seen = await page.evaluate(async () => {
    const ride = window.__ride!;
    const canvas = document.querySelector('canvas')!;
    const stops: string[] = [];
    const faces = new Set<string>();
    for (let i = 0; i < 12_000 && ride.info.riding; i++) {
      ride.step(0.05, i * 0.05);
      faces.add(ride.info.facing);
      if (i % 40) continue;
      await new Promise((resolve) => setTimeout(resolve));
      const stop = canvas.dataset.stop!;
      if (stop && stops.at(-1) !== stop) stops.push(stop);
    }
    return { stops, faces: [...faces], riding: ride.info.riding, along: ride.info.along };
  });
  expect(seen.riding).toBe(false);
  expect(seen.along).toBeCloseTo(14, 0);
  expect(seen.faces).toEqual(['left']);
  await atStop(page, 'next');
  expect([...new Set([...seen.stops, 'next'])]).toEqual(site.stops.map((s) => s.id));
});

test('the wheel scrolls a tall card first, and Ctrl with the wheel is left to the browser', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 260 });
  await startRide(page);
  await atStop(page, 'boston');
  await page.getByRole('button', { name: site.ui.pause, exact: true }).click();
  const stop = career.find((s) => s.id === 'pennygate')!;
  await page.getByRole('button', { name: `Ride to ${labels[career.indexOf(stop)]}`, exact: true }).click();
  await atStop(page, stop.id);
  const card = page.locator('.card');
  await expect(card.getByRole('heading')).toHaveText(stop.card!.heading);
  await expect.poll(async () => Math.abs((await info(page)).velocity)).toBeLessThan(0.01);
  const room = await card.evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(room, 'the card has to be too tall for this test').toBeGreaterThan(20);
  const top = () => card.evaluate((el) => el.scrollTop);
  const { along } = await info(page);
  const isStill = async () => expect((await info(page)).along).toBeCloseTo(along, 1);

  const box = (await card.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  // One long turn of the wheel goes past the end of the card, and he still waits.
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, room / 3);
  await expect.poll(top).toBeGreaterThan(room - 2);
  await page.waitForTimeout(300);
  await isStill();

  // The page is not told to stay as it is, so the browser is free to zoom.
  const wheel = (ctrlKey: boolean) =>
    page.locator('canvas').evaluate((el, ctrlKey) => {
      const event = new WheelEvent('wheel', { deltaY: 40, ctrlKey, bubbles: true, cancelable: true });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    }, ctrlKey);
  expect(await wheel(true)).toBe(false);
  await page.waitForTimeout(300);
  await isStill();
  // The next turn starts at the end of the card, so it moves him on.
  await page.mouse.wheel(0, 600);
  await expect.poll(async () => (await info(page)).along).toBeGreaterThan(along + 0.1);
});

test('scenery stops show no banner and no card', async ({ page }) => {
  await startRide(page);
  for (const [id, at] of [
    ['fenway', 1],
    ['washington', 3],
    ['atlantic', 4],
  ] as const) {
    await standAt(page, at);
    await atStop(page, id);
    await page.waitForTimeout(900);
    await expect(page.locator('.banner')).toHaveCSS('opacity', '0');
    await expect(page.locator('.banner')).toHaveText('');
    await expect(page.locator('.card')).toBeHidden();
  }
});

test('on a phone held sideways the card covers neither the banner nor the timeline', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await startRide(page);
  await standAt(page, 8);
  await atStop(page, 'wall');
  await page.waitForTimeout(900);
  const card = (await page.locator('.card').boundingBox())!;
  const bar = (await page.locator('.bar').boundingBox())!;
  const wordsEnd = await page.locator('.banner').evaluate((banner) => {
    const words = document.createRange();
    words.selectNodeContents(banner);
    return words.getBoundingClientRect().right;
  });
  expect(wordsEnd).toBeGreaterThan(0);
  expect(wordsEnd).toBeLessThan(card.x);
  expect(card.y + card.height).toBeLessThanOrEqual(bar.y);
});

test('by day the sky is always light, all the way round', async ({ page }) => {
  await startRide(page);
  const darkest = await page.evaluate(() => {
    const light = (rgb: string) => {
      const [r = 0, g = 0, b = 0] = rgb.match(/[\d.]+/g)!.map((n) => {
        const c = Number(n) / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const sky = document.querySelector<HTMLElement>('.sky')!;
    let least = 1;
    for (let at = 0; at < 15; at += 0.1) {
      window.__ride!.hold(at);
      window.__ride!.step(0.05, at);
      for (const color of getComputedStyle(sky).backgroundImage.match(/rgb\([^)]+\)/g)!)
        least = Math.min(least, light(color));
    }
    return least;
  });
  expect(darkest).toBeGreaterThan(0.3);
});

test('clicking a landmark from space rides there and clears the opening text', async ({ page }) => {
  await openRide(page);
  const box = (await page.locator('canvas').boundingBox())!;
  // The planet turns slowly, so try along its rim until something is hit.
  const { x, y, width, height } = box;
  for (let a = 0; a < 40 && !(await page.locator('.ride:not(.from-space)').count()); a++) {
    const angle = (a / 40) * Math.PI * 2;
    const r = height * 0.42;
    await page.mouse.click(x + width / 2 + Math.cos(angle) * r, y + height / 2 + Math.sin(angle) * r);
  }
  await expect(page.locator('.intro')).toBeHidden();
  await expect(page.locator('.bar')).toBeVisible();
});

test('rests while the tab is hidden, and gives the graphics memory back when it closes', async ({ page }) => {
  await startRide(page);
  const frames = () =>
    page.evaluate(async () => {
      const ride = window.__ride!;
      const step = ride.step.bind(ride);
      let count = 0;
      ride.step = (dt, t) => {
        count++;
        step(dt, t);
      };
      await new Promise((resolve) => setTimeout(resolve, 600));
      ride.step = step;
      return count;
    });
  const hide = (hidden: boolean) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { value, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  expect(await frames()).toBeGreaterThan(5);
  await hide(true);
  expect(await frames()).toBe(0);
  await hide(false);
  expect(await frames()).toBeGreaterThan(5);
  const freed = await page.evaluate(async () => {
    const context = document.querySelector('canvas')!.getContext('webgl2')!;
    window.__ride!.dispose();
    await new Promise((resolve) => setTimeout(resolve, 100));
    return context.isContextLost();
  });
  expect(freed).toBe(true);
});

test('the résumé panel opens, closes and gives the keyboard back', async ({ page }) => {
  await startRide(page);
  const button = page.locator('.site-header').getByRole('link', { name: site.ui.resume, exact: true });
  await button.click();
  const panel = page.getByRole('dialog', { name: site.ui.resume });
  await expect(panel).toBeVisible();
  await expect(panel.getByText(site.resume.experience[0]!.title)).toBeVisible();
  await expect(panel.getByRole('link', { name: site.ui.downloadPdf })).toHaveAttribute(
    'href',
    'pdf' in site.resume ? (site.resume.pdf as string) : '/resume.pdf',
  );
  for (let i = 0; i < 12; i++) await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();
  await expect(page).toHaveURL('/');
});

test('the header leads to my profiles, and leaves room for my name', async ({ page }) => {
  await page.goto('/');
  const header = page.locator('.site-header');
  for (const profile of ['linkedin', 'github'] as const)
    await expect(header.getByRole('link', { name: site.ui[profile], exact: true })).toHaveAttribute(
      'href',
      site.person[profile],
    );
  // From 1200 pixels on, the name stands on the same line as the buttons.
  for (const width of [1200, 1440]) {
    await page.setViewportSize({ width, height: 720 });
    // The heading is as wide as the line below it, so this measures the letters.
    const name = await page.locator('.words h1').evaluate((heading) => {
      const letters = document.createRange();
      letters.selectNodeContents(heading);
      const { top, right } = letters.getBoundingClientRect();
      return { top, right };
    });
    const first = (await header.getByRole('link').first().boundingBox())!;
    expect(name.top).toBeLessThan(first.y + first.height);
    expect(name.right).toBeLessThan(first.x);
  }
});

test('every button in the header answers to the mouse', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startRide(page);
  await atStop(page, 'boston');
  const buttons = await page.locator('.site-header').locator('a, button').all();
  // Home, résumé, LinkedIn, email, GitHub and night
  expect(buttons).toHaveLength(6);
  const paint = (el: Element) => getComputedStyle(el).backgroundColor;
  for (const button of buttons) {
    await page.mouse.move(0, 400);
    const atRest = await button.evaluate(paint);
    await button.hover();
    expect(await button.evaluate(paint), (await button.getAttribute('aria-label')) ?? '').not.toBe(atRest);
  }
});

test('announces each stop once', async ({ page }) => {
  await startRide(page);
  await atStop(page, 'boston');
  await expect(page.getByRole('status')).toHaveText('Now at Profile');
  await page.evaluate(() => {
    const heard: string[] = [];
    Object.assign(window, { heard });
    const live = document.querySelector('[role=status]')!;
    new MutationObserver(() => {
      if (live.textContent) heard.push(live.textContent);
    }).observe(live, { childList: true, characterData: true, subtree: true });
  });
  await page.getByRole('button', { name: 'Ride to Foreman' }).click();
  await atStop(page, 'medway');
  await page.waitForTimeout(3000);
  expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).toEqual([
    'Now at Foreman',
  ]);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the home page leads to a résumé that reads in full', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('button.start')).toBeHidden();
    await page.getByRole('link', { name: site.ui.readResume }).click();
    await expect(page).toHaveURL('/resume');
    const text = await page.locator('main').innerText();
    for (const section of ['education', 'experience', 'projects', 'leadership'] as const)
      for (const entry of site.resume[section]) {
        expect(text).toContain(entry.title);
        for (const bullet of entry.bullets) expect(text).toContain(plainText(bullet));
      }
    for (const skill of site.resume.skills) expect(text).toContain(skill);
  });
});

test('without WebGL the home page shows the name, the line and the résumé', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.getByText(site.ui.no3d)).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.person.name);
  await expect(page.getByText(site.person.tagline)).toBeVisible();
  await expect(page.locator('.no-3d-resume')).toContainText(
    plainText(site.resume.experience[0]!.bullets[0]!),
  );
});

test.describe('when the visitor asks for less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('nothing moves until they ask', async ({ page }) => {
    await startRide(page);
    await atStop(page, 'boston');
    await page.waitForTimeout(2500);
    const first = await page.locator('canvas').screenshot();
    await page.waitForTimeout(1200);
    expect((await info(page)).riding).toBe(false);
    expect((await page.locator('canvas').screenshot()).equals(first)).toBe(true);
  });
});

test('the résumé downloads as a PDF, and opens in the browser at its own address', async ({
  page,
  request,
}) => {
  await page.goto('/resume');
  const saved = page.waitForEvent('download');
  await page.getByRole('link', { name: site.ui.downloadPdf }).click();
  expect((await saved).suggestedFilename()).toMatch(/\.pdf$/);
  const pdf = await request.get('/resume.pdf');
  expect(pdf.headers()['content-type']).toBe('application/pdf');
  expect(pdf.headers()['content-disposition']).toMatch(/^inline; filename="[\w-]+\.pdf"$/);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-');
});

test('the résumé prints on one or two pages', async ({ page }) => {
  await page.goto('/resume');
  const pdf = (await page.pdf({ format: 'Letter' })).toString('latin1');
  const pages = pdf.match(/\/Type\s*\/Page[^s]/g)!.length;
  expect(pages).toBeLessThanOrEqual(2);
});

test('fits a 360 pixel phone with no sideways scrolling and with buttons big enough to tap', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const check = async () => {
    const { overflow, small } = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      small: [...document.querySelectorAll('button, a.btn')]
        .filter((b) => b.checkVisibility({ visibilityProperty: true, opacityProperty: true }))
        .filter((b) => b.getBoundingClientRect().height < 44)
        .map((b) => b.textContent),
    }));
    expect(overflow).toBeLessThanOrEqual(0);
    expect(small).toEqual([]);
  };
  await page.goto('/resume');
  await check();
  const row = await page
    .locator('.resume-actions > *')
    .evaluateAll((buttons) => buttons.map((b) => b.getBoundingClientRect().top));
  expect(new Set(row).size, 'the buttons share one line').toBe(1);
  await startRide(page);
  for (const [i, stop] of career.entries()) {
    await page.getByRole('button', { name: `Ride to ${labels[i]}`, exact: true }).click();
    await atStop(page, stop.id);
    await expect(page.locator('.card h2')).toHaveText(stop.card!.heading);
    await page.waitForTimeout(450); // The card slides in.
    await check();
    const card = (await page.locator('.card').boundingBox())!;
    const bar = (await page.locator('.bar').boundingBox())!;
    const link = (await page.locator('.site-header a').first().boundingBox())!;
    expect(link.x).toBeGreaterThanOrEqual(0);
    expect(card.y).toBeGreaterThan(60);
    expect(card.y + card.height).toBeLessThanOrEqual(bar.y);
  }
});

test('search engines and link previews get what they need', async ({ page, request }) => {
  await page.goto('/');
  await expect(page).toHaveTitle(site.seo.title);
  const meta = (name: string) =>
    page.locator(`meta[property="${name}"], meta[name="${name}"]`).getAttribute('content');
  expect(await meta('description')).toBe(site.seo.description);
  expect(await meta('og:title')).toBe(site.seo.title);
  const image = await request.get((await meta('og:image'))!);
  expect(image.headers()['content-type']).toBe('image/png');
  const person = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').textContent())!,
  ) as object;
  expect(person).toMatchObject({ '@type': 'Person', name: site.person.name });
  const map = await (await request.get('/sitemap.xml')).text();
  expect(map).toContain('/resume');
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots + map + (await page.content())).not.toContain('/edit');
});
