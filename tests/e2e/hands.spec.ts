import { expect, test, type Page } from '@playwright/test';
import site from '../../content/site.json' with { type: 'json' };
import { atStop, fingers, ground, info, openWithoutPicture, touch, type Spot } from '../support/ride';

/** Real touches, which take the same way through the browser as a finger. */

async function startWithoutPicture(page: Page) {
  await openWithoutPicture(page);
  await page.locator('button.start').click();
}

/** Rests at the end, so nothing rolls on. */
async function swipe(page: Page, path: (k: number) => Spot) {
  const cdp = await page.context().newCDPSession(page);
  await touch(cdp, 'touchStart', path(0));
  for (let i = 1; i <= 20; i++) await touch(cdp, 'touchMove', path(i / 20));
  await page.waitForTimeout(200);
  await touch(cdp, 'touchEnd');
  await cdp.detach();
}
const line =
  ([x, y]: Spot, dx: number, dy: number) =>
  (k: number): Spot => [x + dx * k, y + dy * k];

const pause = (page: Page) => page.getByRole('button', { name: site.ui.pause, exact: true }).click();
const isStill = (page: Page) =>
  expect.poll(async () => Math.abs((await info(page)).velocity)).toBeLessThan(0.01);
const rideTo = async (page: Page, id: string) => {
  const stop = site.stops.find((s) => s.id === id)!;
  await page.getByRole('button', { name: `Ride to ${stop.timelineLabel}`, exact: true }).click();
  await atStop(page, id);
  await expect(page.locator('.card h2')).toHaveText(stop.card!.heading);
};

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a finger turns the planet in every direction, and the words stay where they are', async ({
    page,
  }) => {
    await openWithoutPicture(page);
    const words = page.locator('.intro h1');
    const planet = (await page.locator('.planet').boundingBox())!;
    const [x, y] = [planet.x + planet.width / 2, planet.y + planet.height / 2];
    let before = 0;
    for (const path of [
      line([x, y + 70], 0, -110),
      line([x, y - 80], 0, 110),
      line([x - 65, y - 50], 110, 0),
      (k: number): Spot => [x + 170 * Math.sin(k * 3), y - 170 * Math.cos(k * 3)],
    ]) {
      await swipe(page, path);
      const { turned } = await info(page);
      expect(Math.abs(turned - before)).toBeGreaterThan(0.4);
      before = turned;
      await expect(page.locator('.ride')).toHaveClass(/from-space/);
    }
    await expect(words).toBeVisible();
    await expect(words).toHaveCSS('opacity', '1');

    // Down on the road it has to stand upright.
    await page.locator('button.start').tap();
    await atStop(page, 'boston');
    await expect.poll(async () => (await info(page)).turned).toBeLessThan(0.01);
  });

  test('a swipe that starts on a button does not press it', async ({ page }) => {
    await openWithoutPicture(page);
    const box = (await page.locator('button.start').boundingBox())!;
    await swipe(page, line([box.x + 20, box.y + 25], 60, 0));
    await page.waitForTimeout(300);
    await expect(page.locator('.ride')).toHaveClass(/from-space/);
    await page.locator('button.start').tap();
    await expect(page.locator('.ride')).not.toHaveClass(/from-space/);
  });

  test('he rides as far as the finger moves, up or sideways, from the scene or the card', async ({
    page,
  }) => {
    await startWithoutPicture(page);
    await pause(page);
    await rideTo(page, 'medway');
    await isStill(page);
    const card = (await page.locator('.card').boundingBox())!;
    const rode = async (path: (k: number) => Spot) => {
      const { along } = await info(page);
      await swipe(page, path);
      return (await info(page)).along - along;
    };
    const right = await rode(line([120, 300], 120, 0));
    expect(right).toBeGreaterThan(0.15);
    expect(await rode(line([240, 300], -120, 0))).toBeCloseTo(-right, 1);
    expect(await rode(line([195, 420], 0, -120))).toBeCloseTo(right, 1);
    expect(await rode(line([195, 300], 0, 120))).toBeCloseTo(-right, 1);
    expect(await rode(line([195, card.y + 30], 0, -120))).toBeCloseTo(right, 1);
    expect(await rode(line([240, card.y + 30], -120, 0))).toBeCloseTo(-right, 1);
  });

  test('a swipe takes over from the autopilot, and the button brings it back', async ({ page }) => {
    await startWithoutPicture(page);
    await rideTo(page, 'medway');
    expect((await info(page)).riding).toBe(true);
    await swipe(page, line([240, 300], -80, 0));
    const { along, riding } = await info(page);
    expect(riding).toBe(false);
    await page.waitForTimeout(2500);
    expect((await info(page)).along).toBeCloseTo(along, 2);
    await page.getByRole('button', { name: site.ui.play, exact: true }).tap();
    await expect.poll(async () => (await info(page)).along).toBeGreaterThan(along + 0.02);
  });

  test('a second finger does not throw him about', async ({ page }) => {
    await startWithoutPicture(page);
    await pause(page);
    await rideTo(page, 'medway');
    await isStill(page);
    const { along } = await info(page);
    const cdp = await page.context().newCDPSession(page);
    await touch(cdp, 'touchStart', [100, 300]);
    await touch(cdp, 'touchStart', [100, 300], [300, 300]);
    for (let i = 0; i < 12; i++) {
      await touch(cdp, 'touchMove', [100 + (i % 2) * 2, 300], [300 + (i % 2) * 2, 300]);
      expect((await info(page)).along).toBeCloseTo(along, 1);
    }
    await touch(cdp, 'touchEnd');
  });
});

test.describe('a finger on the whole planet', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  const middle = async (page: Page): Promise<Spot> => {
    const box = (await page.locator('.planet').boundingBox())!;
    return [box.x + box.width / 2, box.y + box.height / 2];
  };
  const hold = async (page: Page) => {
    const [x, y] = await middle(page);
    const cdp = await page.context().newCDPSession(page);
    await touch(cdp, 'touchStart', [x, y]);
    for (let i = 1; i <= 5; i++) await touch(cdp, 'touchMove', [x + i * 4, y]);
    await expect.poll(async () => (await info(page)).turned).toBeGreaterThan(0.01);
    return cdp;
  };

  test('that stops it from rolling is not a tap as well', async ({ page }) => {
    await openWithoutPicture(page);
    const [x, y] = await middle(page);
    await page.evaluate(() => {
      const ride = window.__ride as unknown as { tap(x: number, y: number): void };
      Object.assign(window, { taps: 0 });
      ride.tap = () => void (window as unknown as { taps: number }).taps++;
    });
    const taps = () => page.evaluate(() => (window as unknown as { taps: number }).taps);
    await page.touchscreen.tap(x, y);
    expect(await taps()).toBe(1);

    const cdp = await page.context().newCDPSession(page);
    await touch(cdp, 'touchStart', [x - 60, y]);
    for (let i = 1; i <= 10; i++) await touch(cdp, 'touchMove', [x - 60 + i * 12, y]);
    await touch(cdp, 'touchEnd');
    await touch(cdp, 'touchStart', [x, y]);
    await touch(cdp, 'touchEnd');
    expect(await taps()).toBe(1);
    const { turned } = await info(page);
    await page.waitForTimeout(300);
    expect((await info(page)).turned).toBeCloseTo(turned, 2);
    // Now that it rests, a tap is a tap again.
    await page.touchscreen.tap(x, y);
    expect(await taps()).toBe(2);
  });

  test('keeps the ground still while he rides on', async ({ page }) => {
    await openWithoutPicture(page);
    await page.locator('button.start').tap();
    await atStop(page, 'boston');
    await page.locator('.track button').last().tap();
    await page.locator('.bar .map').tap();
    const cdp = await hold(page);
    const held = await ground(page);
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(100);
      expect(Math.abs((await ground(page)) - held)).toBeLessThan(0.01);
    }
    await touch(cdp, 'touchEnd');
    await expect.poll(async () => (await info(page)).along, { timeout: 15_000 }).toBeCloseTo(14, 1);
  });

  test('keeps the ground still right after the globe button, and afterwards too', async ({ page }) => {
    await openWithoutPicture(page);
    await page.locator('button.start').tap();
    await atStop(page, 'boston');
    await page.locator('.track button').nth(4).tap();
    await expect.poll(async () => (await info(page)).along, { timeout: 15_000 }).toBeGreaterThan(5);
    await page.locator('.home').tap();
    const cdp = await hold(page);
    const held = await ground(page);
    await page.waitForTimeout(400);
    expect(Math.abs((await ground(page)) - held)).toBeLessThan(0.01);
    await touch(cdp, 'touchEnd');
    // All that is left then is the slow turn it always makes.
    await page.waitForTimeout(400);
    expect(Math.abs((await ground(page)) - held)).toBeLessThan(0.05);
    // And the ride still starts at the beginning.
    await expect.poll(async () => Math.min(14.99, (await info(page)).along) % 14.95).toBeLessThan(0.1);
  });
});

test.describe('on an enlarged page', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('one finger moves the page and does not send him off', async ({ page }) => {
    await startWithoutPicture(page);
    await pause(page);
    await rideTo(page, 'medway');
    await isStill(page);
    const cdp = await page.context().newCDPSession(page);
    const card = (await page.locator('.card').boundingBox())!;
    const [x, y] = [card.x + card.width / 2, card.y + card.height / 2];
    const apart = (d: number) => ({ 1: [x - d, y] as const, 2: [x + d, y] as const });
    await fingers(cdp, 'touchStart', apart(30));
    for (let d = 35; d <= 110; d += 5) {
      await fingers(cdp, 'touchMove', apart(d));
      await page.waitForTimeout(16);
    }
    await fingers(cdp, 'touchEnd', apart(110));
    /** Which part of the page the window shows, and how much larger. */
    const part = () =>
      page.evaluate(() => {
        const { scale, offsetLeft, offsetTop } = window.visualViewport!;
        return { scale, left: offsetLeft, top: offsetTop };
      });
    await expect.poll(async () => (await part()).scale).toBeGreaterThan(1.5);
    await isStill(page);
    const { along } = await info(page);
    for (const [dx, dy] of [
      [-60, 0],
      [60, 0],
      [0, 60],
    ] as const) {
      // On an enlarged page, touches count from the corner of the part that shows.
      const before = await part();
      await swipe(page, line([x - before.left, y - before.top], dx, dy));
      const after = await part();
      expect(Math.abs(after.left - before.left) + Math.abs(after.top - before.top)).toBeGreaterThan(8);
      expect((await info(page)).along).toBeCloseTo(along, 3);
    }
    // The scene beside the card still follows a finger.
    await page.evaluate(() => window.scrollTo(0, 0));
    const now = await part();
    await swipe(page, line([x - now.left, card.y - 20 - now.top], -40, 0));
    await expect.poll(async () => Math.abs((await info(page)).along - along)).toBeGreaterThan(0.02);
  });
});

/** The middle of a dot, and of the spots between two of them. */
async function dots(page: Page) {
  const line = (await page.locator('.track').boundingBox())!;
  const last = (await page.locator('.track button').count()) - 1;
  return (k: number): Spot => [line.x + line.width * (1 - k / last), line.y + 13];
}
const knob = async (page: Page) => {
  const box = (await page.locator('.knob').boundingBox())!;
  return box.x + box.width / 2;
};
const labelled = (page: Page, k: number) => page.locator('.track button span').nth(k).innerText();

test.describe('the timeline on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a finger slides him along it, and he ends up at the closest stop', async ({ page }) => {
    await startWithoutPicture(page);
    await atStop(page, 'boston');
    const dot = await dots(page);
    const names = await page.locator('.track button').evaluateAll((all) => all.map((b) => b.textContent));
    const cdp = await page.context().newCDPSession(page);
    const card = page.locator('.card');
    await touch(cdp, 'touchStart', dot(0));
    for (let k = 0.25; k <= 5.3; k += 0.25) await touch(cdp, 'touchMove', dot(k));
    // The knob is under the finger, the name above it, and the card is out of the way.
    await expect.poll(async () => Math.abs((await knob(page)) - dot(5.25)[0])).toBeLessThan(2);
    await expect(page.locator('.knob')).toHaveText(names[5]!);
    await expect(card).toBeHidden();
    // Nobody can see him pass the stops in between, but he must have been quick.
    const far = async () => (await info(page)).along;
    await expect.poll(far, { timeout: 2500 }).toBeGreaterThan(6);
    // The finger may drift off the bar. It still leads.
    const [x] = dot(3.7);
    for (let i = 1; i <= 10; i++)
      await touch(cdp, 'touchMove', [dot(5.25)[0] + ((x - dot(5.25)[0]) * i) / 10, 600]);
    await expect(page.locator('.knob')).toHaveText(names[4]!);
    await touch(cdp, 'touchEnd');

    await expect(page.locator('.track [aria-current]')).toHaveText(names[4]!);
    await expect.poll(async () => Math.abs((await knob(page)) - dot(4)[0])).toBeLessThan(0.5);
    await expect(card).toBeVisible();
    await expect(page.locator('.knob')).toHaveText('');
    // He stays there. The autopilot is off, and no dot was pressed.
    expect((await info(page)).riding).toBe(false);
    const stretch = 9;
    await expect.poll(far).toBe(stretch);
    await page.waitForTimeout(1200);
    expect(await far()).toBe(stretch);

    // A tap still picks a stop.
    await page.touchscreen.tap(...dot(1));
    await expect(page.locator('.track [aria-current]')).toHaveText(names[1]!, { timeout: 15_000 });
  });

  test('it goes from one end to the other and never past them', async ({ page }) => {
    await startWithoutPicture(page);
    await atStop(page, 'boston');
    const dot = await dots(page);
    const last = (await page.locator('.track button').count()) - 1;
    const cdp = await page.context().newCDPSession(page);
    for (const [from, to, end] of [
      [0, last + 2, last],
      [last, -2, 0],
    ] as const) {
      await touch(cdp, 'touchStart', dot(from));
      for (let i = 1; i <= 12; i++) await touch(cdp, 'touchMove', dot(from + ((to - from) * i) / 12));
      await touch(cdp, 'touchEnd');
      await expect(page.locator('.track button').nth(end)).toHaveAttribute('aria-current', 'step');
      await expect.poll(async () => Math.abs((await knob(page)) - dot(end)[0])).toBeLessThan(0.5);
    }
    await expect.poll(async () => (await info(page)).along).toBe(0);
  });
});

test('the mouse slides along the timeline too, and a click between two dots picks the closest', async ({
  page,
}) => {
  await startWithoutPicture(page);
  await atStop(page, 'boston');
  const dot = await dots(page);
  await page.mouse.move(...dot(0));
  await page.mouse.down();
  await page.mouse.move(...dot(3.2), { steps: 12 });
  await expect(page.locator('.knob')).toHaveText(await labelled(page, 3));
  await page.mouse.up();
  await expect(page.locator('.track button').nth(3)).toHaveAttribute('aria-current', 'step');
  await isStill(page);
  await page.mouse.click(...dot(4.4));
  await expect(page.locator('.track button').nth(4)).toHaveAttribute('aria-current', 'step');
  await page.locator('.track button').nth(2).press('Enter');
  await expect(page.locator('.track button').nth(2)).toHaveAttribute('aria-current', 'step');
});

test.describe('the whole planet', () => {
  test.use({ hasTouch: true });

  test('nothing covers it, whatever the shape of the window', async ({ page }) => {
    await openWithoutPicture(page);
    // The globe button only comes up once something has changed, and it must not cover the planet either.
    await page.evaluate(() => (window.__ride as unknown as { setHome(home: boolean): void }).setHome(false));
    await expect(page.locator('.home')).toBeVisible();
    for (const [width, height] of [
      [390, 844],
      [375, 600],
      [320, 568],
      [740, 340],
      [568, 320],
      [820, 1180],
      [1024, 768],
      [1100, 700],
      [1280, 720],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(150);
      const covered = await page.evaluate(() => {
        const ride = window.__ride as unknown as {
          camera: { position: { clone(): { set(x: number, y: number, z: number): Point } } };
        };
        type Point = { project(camera: unknown): { x: number; y: number } };
        const at = (x: number, y: number) => {
          const p = ride.camera.position.clone().set(x, y, 0).project(ride.camera);
          return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight] as const;
        };
        const [x, y] = at(0, 0);
        // The ground reaches 21.5 from the middle, and nearly every landmark ends within 27.
        const radius = Math.hypot(at(27, 0)[0] - x, at(27, 0)[1] - y);
        const inside = x - radius >= -1 && x + radius <= innerWidth + 1 && y + radius <= innerHeight + 1;
        const parts = [
          ...document.querySelectorAll(
            '.words h1, .words p, .intro .actions > *, .site-header > .btn, .home',
          ),
        ];
        const over = parts.filter((el) => {
          const box = el.getBoundingClientRect();
          const near = [
            Math.max(box.left, Math.min(x, box.right)),
            Math.max(box.top, Math.min(y, box.bottom)),
          ] as const;
          return Math.hypot(near[0] - x, near[1] - y) < radius;
        });
        const off = parts.filter((el) => {
          const box = el.getBoundingClientRect();
          return box.left < 0 || box.right > innerWidth || box.top < 0 || box.bottom > innerHeight;
        });
        return {
          inside,
          radius: Math.round(radius),
          over: over.map((e) => e.textContent || e.getAttribute('aria-label')),
          off: off.map((e) => e.textContent),
        };
      });
      expect.soft(covered, `${width} by ${height}`).toMatchObject({ inside: true, over: [], off: [] });
      // The notes come up right under the planet.
      const [planet, notes] = await Promise.all(
        ['.planet', '.notes'].map(async (part) => (await page.locator(part).boundingBox())!),
      );
      const middle = (box: typeof planet) => box!.x + box!.width / 2;
      expect(Math.abs(middle(notes) - middle(planet)), `${width} by ${height}`).toBeLessThan(12);
      expect(Math.abs(notes!.y - planet!.y - planet!.height), `${width} by ${height}`).toBeLessThan(12);
      expect(covered.radius, `${width} by ${height}`).toBeGreaterThan(Math.min(width, height) * 0.25);
    }
  });

  test('says that it can be turned and tapped, until the visitor has done both', async ({ page }) => {
    await openWithoutPicture(page);
    const spin = page.getByText(site.ui.hintSpin);
    const tap = page.getByText(site.ui.hintTap);
    await expect(spin).toBeVisible();
    await expect(tap).toBeHidden();
    const box = (await page.locator('.planet').boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await swipe(page, line([x, y], 90, 0));
    await expect(spin).toBeHidden();
    await expect(tap).toBeVisible();
    // The note lies over the scene, but a finger goes through it.
    expect(await tap.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe('none');
    await page.touchscreen.tap(x, y);
    await expect(tap).toBeHidden();
    await page.waitForTimeout(1500);
    await expect(tap).toBeHidden();
    await expect(spin).toBeHidden();
  });

  test('the notes go away by themselves', async ({ page }) => {
    await openWithoutPicture(page);
    await expect(page.getByText(site.ui.hintSpin)).toBeVisible();
    await expect(page.getByText(site.ui.hintTap)).toBeVisible({ timeout: 12_000 });
    await expect(page.getByText(site.ui.hintTap)).toBeHidden({ timeout: 12_000 });
  });
});

test.describe('on a phone held sideways', () => {
  test.use({ viewport: { width: 740, height: 300 }, hasTouch: true, isMobile: true });

  test('a tall card keeps upright swipes, and sideways ones still ride', async ({ page }) => {
    await startWithoutPicture(page);
    await pause(page);
    await rideTo(page, 'pennygate');
    await isStill(page);
    const card = page.locator('.card');
    await expect(card).toHaveAttribute('data-tall');
    const { along } = await info(page);
    const box = (await card.boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await swipe(page, line([x, y + 40], 0, -100));
    await expect.poll(() => card.evaluate((el) => el.scrollTop)).toBeGreaterThan(10);
    expect((await info(page)).along).toBeCloseTo(along, 2);
    await swipe(page, line([x - 50, y], 100, 0));
    expect((await info(page)).along).toBeGreaterThan(along + 0.1);
  });
});

test('with a trackpad the scene goes the way the fingers go, and the planet turns too', async ({ page }) => {
  await openWithoutPicture(page);
  await page.mouse.move(640, 200);
  await page.mouse.wheel(0, 200);
  await expect.poll(async () => (await info(page)).turned).toBeGreaterThan(0.4);
  await page.locator('button.start').click();
  await pause(page);
  await rideTo(page, 'medway');
  await isStill(page);
  const { along } = await info(page);
  await page.mouse.move(400, 300);
  const settled = async (at: number) => expect.poll(async () => (await info(page)).along).toBeCloseTo(at, 1);
  // Fingers to the right scroll to the left. The land goes right with them, so he goes on.
  await page.mouse.wheel(-300, 0);
  await expect.poll(async () => (await info(page)).along).toBeGreaterThan(along + 0.4);
  await page.waitForTimeout(400);
  await page.mouse.wheel(300, 0);
  await settled(along);
  await page.waitForTimeout(400);
  await page.mouse.wheel(0, 300);
  await expect.poll(async () => (await info(page)).along).toBeGreaterThan(along + 0.4);
});

test('one notch of the wheel stays one notch for visitors who asked for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startWithoutPicture(page);
  await atStop(page, 'boston');
  const { along } = await info(page);
  await page.mouse.move(300, 300);
  await page.mouse.wheel(0, 100);
  await expect.poll(async () => (await info(page)).along).toBeGreaterThan(along + 0.1);
  await page.waitForTimeout(1000);
  // One stretch is 9 units long, and this was not even 2.
  expect((await info(page)).along).toBeLessThan(along + 0.3);
});

test('Keep riding leads on from the last stop too', async ({ page }) => {
  await startWithoutPicture(page);
  await atStop(page, 'boston');
  await page.locator('.track button').last().click();
  await expect.poll(async () => (await info(page)).along, { timeout: 20_000 }).toBeCloseTo(14, 1);
  await isStill(page);
  await page.locator('.bar .map').click();
  await page.locator('button.start').click();
  await expect.poll(async () => (await info(page)).along).toBeGreaterThan(14.1);
  expect((await info(page)).riding).toBe(true);
});

test('past the last stop he rides on to the first ones, and not all the way back', async ({ page }) => {
  await startWithoutPicture(page);
  await atStop(page, 'boston');
  await page.evaluate(() => {
    window.__ride!.hold(14.6);
    window.__ride!.release();
  });
  await page.locator('.track button').nth(1).click();
  const passed: number[] = [];
  await expect
    .poll(async () => passed[passed.push((await info(page)).along) - 1], { timeout: 15_000, intervals: [50] })
    .toBeCloseTo(2, 1);
  expect(passed.filter((along) => along > 2.5 && along < 14.5)).toEqual([]);
});

test('the arrow keys count from the first stop right after starting over', async ({ page }) => {
  await startWithoutPicture(page);
  await atStop(page, 'boston');
  const goal = () =>
    page.evaluate(() => {
      const { goal } = window.__ride as unknown as { goal: number | null };
      return goal === null ? null : Math.round((goal / 9.006) * 2) / 2;
    });
  for (const [key, next] of [
    ['ArrowLeft', 2],
    // There is nothing before the first stop, so he keeps going there.
    ['ArrowRight', 15],
  ] as const) {
    await page.evaluate(() => window.__ride!.hold(9));
    await page.evaluate(() => window.__ride!.release());
    await page.locator('.home').click();
    await page.locator('button.start').click();
    await page.keyboard.press(key);
    expect(await goal(), key).toBe(next);
  }
});
