import { expect, test, type Page } from '@playwright/test';
import site from '../../content/site.json' with { type: 'json' };
import { atStop, info, openWithoutPicture, touch, type Spot } from '../support/ride';

const zoomOf = async (page: Page) => (await info(page)).zoom;
const ride = (page: Page) => page.locator('.ride');
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const middle = async (page: Page): Promise<Spot> => {
  const box = (await page.locator('.planet').boundingBox())!;
  return [box.x + box.width / 2, box.y + box.height / 2];
};

/** The part of the planet that lies under a spot of the window, as a direction from its center. */
const under = (page: Page, [x, y]: Spot) =>
  page.evaluate(
    ([x, y]) => {
      type Way = { applyQuaternion(q: unknown): Way; toArray(): number[] };
      const { globe, groundAt } = window.__ride as unknown as {
        globe: { object: { quaternion: { clone(): { invert(): unknown } } } };
        groundAt(at: { x: number; y: number }): Way;
      };
      const way = groundAt.call(window.__ride, { x: x!, y: y! });
      return way.applyQuaternion(globe.object.quaternion.clone().invert()).toArray();
    },
    [x, y],
  );
const apart = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]!));

test.describe('with two fingers', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  const around = ([x, y]: Spot, distance: number, angle = 0.4): [Spot, Spot] => {
    const [dx, dy] = [(Math.cos(angle) * distance) / 2, (Math.sin(angle) * distance) / 2];
    return [
      [x - dx, y - dy],
      [x + dx, y + dy],
    ];
  };

  test('the planet grows around the spot between them, and shrinks again', async ({ page }) => {
    await openWithoutPicture(page);
    const [x, y] = await middle(page);
    const spot: Spot = [x - 50, y - 40];
    const cdp = await page.context().newCDPSession(page);
    const [a, b] = around(spot, 60);
    await touch(cdp, 'touchStart', a);
    await touch(cdp, 'touchStart', a, b);
    const held = await under(page, spot);
    for (let d = 70; d <= 220; d += 10) await touch(cdp, 'touchMove', ...around(spot, d));
    await expect.poll(() => zoomOf(page)).toBeGreaterThan(0.4);
    expect(apart(await under(page, spot), held)).toBeLessThan(0.03);
    for (let d = 220; d >= 30; d -= 10) await touch(cdp, 'touchMove', ...around(spot, d));
    // It gives a little past the end, and comes back when the fingers leave.
    await expect.poll(() => zoomOf(page)).toBeLessThan(0);
    await touch(cdp, 'touchEnd');
    await expect.poll(() => zoomOf(page)).toBe(0);
    await expect(ride(page)).toHaveClass(/from-space/);
  });

  test('a finger that stays goes on turning it, without a jump and without a tap', async ({ page }) => {
    await openWithoutPicture(page);
    const spot = await middle(page);
    const cdp = await page.context().newCDPSession(page);
    const [a, b] = around(spot, 80);
    await touch(cdp, 'touchStart', a);
    await touch(cdp, 'touchStart', a, b);
    for (let d = 90; d <= 200; d += 10) await touch(cdp, 'touchMove', ...around(spot, d));
    const [stays] = around(spot, 200);
    await touch(cdp, 'touchEnd', stays);
    const before = await under(page, spot);
    await page.waitForTimeout(400);
    expect(apart(await under(page, spot), before)).toBeLessThan(0.02);
    for (let i = 1; i <= 10; i++) await touch(cdp, 'touchMove', [stays[0] + i * 10, stays[1]]);
    await expect.poll(async () => apart(await under(page, spot), before)).toBeGreaterThan(0.1);
    await touch(cdp, 'touchEnd');
    await expect(ride(page)).toHaveClass(/from-space/);
  });

  test('close by, the big name makes room and the small one leads back out', async ({ page }) => {
    await openWithoutPicture(page);
    await expect(page.locator('.who')).toBeHidden();
    await button(page, site.ui.zoomIn).tap();
    await expect(page.locator('.intro h1')).toBeHidden();
    await expect(page.locator('.intro .actions .start')).toBeVisible();
    await page.locator('.who').tap();
    await expect(page.locator('.intro h1')).toBeVisible();
    await expect(page.locator('.who')).toBeHidden();
    await expect.poll(() => zoomOf(page)).toBe(0);
  });
});

test('the buttons go from one end to the other, with the keyboard too', async ({ page }) => {
  await openWithoutPicture(page);
  const [closer, away] = [button(page, site.ui.zoomIn), button(page, site.ui.zoomOut)];
  await expect(away).toHaveAttribute('aria-disabled', 'true');
  await closer.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('Enter');
  await expect(closer).toHaveAttribute('aria-disabled', 'true');
  await expect(closer).toBeFocused();
  await expect.poll(() => zoomOf(page)).toBe(1);
  // The middle of the planet is water at first. By now a landmark has to be there.
  const sight = await page.evaluate(() => {
    const ride = window.__ride as unknown as {
      nearestSight(): { matrixWorld: { elements: number[] } } | null;
    };
    const [x, y, z] = ride.nearestSight()!.matrixWorld.elements.slice(12, 15) as [number, number, number];
    return z / Math.hypot(x, y, z);
  });
  expect(sight).toBeGreaterThan(0.99);
  // A visitor may well press on at the end, where Playwright would wait.
  for (let i = 0; i < 5; i++) await away.click({ force: true });
  await expect(away).toHaveAttribute('aria-disabled', 'true');
  await expect.poll(() => zoomOf(page)).toBe(0);
});

test('setting off from close by ends up on the road like any other start', async ({ page }) => {
  await openWithoutPicture(page);
  for (let i = 0; i < 3; i++) await button(page, site.ui.zoomIn).click();
  await expect.poll(() => zoomOf(page)).toBeGreaterThan(0.8);
  await page.locator('button.start').click();
  await atStop(page, 'boston');
  await expect(ride(page)).not.toHaveClass(/zoomed/);
  await expect.poll(async () => (await info(page)).turned).toBeLessThan(0.01);
  await expect.poll(() => zoomOf(page), { timeout: 10_000 }).toBe(0);
});

test('a pinch on a trackpad zooms the planet, and on the road it is left to the browser', async ({
  page,
}) => {
  await openWithoutPicture(page);
  const [x, y] = await middle(page);
  const spot: Spot = [x + 60, y - 50];
  await page.mouse.move(...spot);
  /** Sends one step of a pinch and tells whether the browser would still enlarge the page. */
  const pinch = (deltaY: number) =>
    page.locator('canvas').evaluate(
      (el, [x, y, deltaY]) =>
        el.dispatchEvent(
          new WheelEvent('wheel', {
            clientX: x!,
            clientY: y!,
            deltaY: deltaY!,
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
          }),
        ),
      [...spot, deltaY],
    );
  expect(await pinch(-20)).toBe(false);
  const held = await under(page, spot);
  for (let i = 0; i < 4; i++) await pinch(-20);
  await expect.poll(() => zoomOf(page)).toBeGreaterThan(0.4);
  expect(apart(await under(page, spot), held)).toBeLessThan(0.05);
  await page.locator('button.start').click();
  expect(await pinch(-20)).toBe(true);
});

test('Safari on a Mac pinches in its own way', async ({ page }) => {
  await openWithoutPicture(page);
  const [x, y] = await middle(page);
  await page.locator('canvas').evaluate(
    (el, [clientX, clientY]) => {
      const send = (type: string, scale: number, rotation: number) =>
        el.dispatchEvent(
          Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
            clientX,
            clientY,
            scale,
            rotation,
          }),
        );
      send('gesturestart', 1, 0);
      for (let i = 1; i <= 10; i++) send('gesturechange', 1 + i / 10, i * 3);
      send('gestureend', 2, 30);
    },
    [x, y],
  );
  const { zoom, turned } = await info(page);
  expect(zoom).toBeGreaterThan(0.25);
  expect(turned).toBeCloseTo(Math.PI / 6, 1);
});
