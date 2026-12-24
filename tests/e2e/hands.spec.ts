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

  test('a finger turns the planet in every direction, and the words step aside', async ({ page }) => {
    await openWithoutPicture(page);
    const words = page.locator('.intro h1');
    let before = 0;
    for (const path of [
      line([195, 520], 0, -110),
      line([195, 340], 0, 110),
      line([130, 370], 110, 0),
      (k: number): Spot => [195 + 170 * Math.sin(k * 3), 422 - 170 * Math.cos(k * 3)],
    ]) {
      await swipe(page, path);
      const { turned } = await info(page);
      expect(Math.abs(turned - before)).toBeGreaterThan(0.4);
      before = turned;
      await expect(page.locator('.ride')).toHaveClass(/from-space/);
    }
    const cdp = await page.context().newCDPSession(page);
    await touch(cdp, 'touchStart', [195, 520]);
    await touch(cdp, 'touchMove', [195, 500]);
    await touch(cdp, 'touchMove', [195, 480]);
    await expect(words).toHaveCSS('opacity', '0');
    await expect(page.locator('button.start')).toBeVisible();
    await touch(cdp, 'touchEnd');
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
