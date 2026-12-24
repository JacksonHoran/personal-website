import { expect, test, type CDPSession, type Page } from '@playwright/test';
import site from '../../content/site.json' with { type: 'json' };
import { atStop, info, openRide } from '../support/ride';

/** Real touches, which take the same way through the browser as a finger. */

/** Only movement counts here. Without a graphics card, drawing would hold it up. */
async function openWithoutPicture(page: Page) {
  await openRide(page);
  await expect(page.locator('.ride.ready')).toBeVisible();
  await page.evaluate(() => {
    const { renderer } = window.__ride as unknown as { renderer: { render(): void } };
    renderer.render = () => {};
  });
}
async function startWithoutPicture(page: Page) {
  await openWithoutPicture(page);
  await page.locator('button.start').click();
}

type Spot = readonly [x: number, y: number];

const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', ...spots: Spot[]) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: spots.map(([x, y], id) => ({ x, y, id })) });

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

test.describe('the whole planet', () => {
  test.use({ hasTouch: true });

  test('nothing covers it, whatever the shape of the window', async ({ page }) => {
    await openWithoutPicture(page);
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
          ...document.querySelectorAll('.words h1, .words p, .intro .actions > *, .site-header > .btn'),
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
          over: over.map((e) => e.textContent),
          off: off.map((e) => e.textContent),
        };
      });
      expect(covered, `${width} by ${height}`).toMatchObject({ inside: true, over: [], off: [] });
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
