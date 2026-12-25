import { expect, test, type Page } from '@playwright/test';
import site from '../../content/site.json' with { type: 'json' };
import { atStop, fingers, info, openWithoutPicture, touch, type Spot } from '../support/ride';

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
/** Two fingers with a spot in the middle between them. */
const around = ([x, y]: Spot, distance: number, angle = 0.4): [Spot, Spot] => {
  const [dx, dy] = [(Math.cos(angle) * distance) / 2, (Math.sin(angle) * distance) / 2];
  return [
    [x - dx, y - dy],
    [x + dx, y + dy],
  ];
};

test.describe('with two fingers', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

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
    const both = (d: number) => ({ 1: around(spot, d)[0], 2: around(spot, d)[1] });
    await fingers(cdp, 'touchStart', { 1: both(80)[1] });
    await fingers(cdp, 'touchStart', both(80));
    for (let d = 90; d <= 200; d += 10) await fingers(cdp, 'touchMove', both(d));
    const { 1: stays, 2: leaves } = both(200);
    await fingers(cdp, 'touchEnd', { 2: leaves });
    const before = await under(page, spot);
    await page.waitForTimeout(400);
    expect(apart(await under(page, spot), before)).toBeLessThan(0.02);
    for (let i = 1; i <= 10; i++) await fingers(cdp, 'touchMove', { 1: [stays[0] + i * 10, stays[1]] });
    await expect.poll(async () => apart(await under(page, spot), before)).toBeGreaterThan(0.1);
    await fingers(cdp, 'touchEnd', { 1: stays });
    await expect(ride(page)).toHaveClass(/from-space/);
  });

  test('the planet does not jump when one of three fingers leaves', async ({ page }) => {
    await openWithoutPicture(page);
    const [x, y] = await middle(page);
    const cdp = await page.context().newCDPSession(page);
    const [a, b, c] = [
      [x - 50, y - 100],
      [x + 50, y - 100],
      [x - 60, y + 160],
    ] as const;
    await fingers(cdp, 'touchStart', { 1: a });
    await fingers(cdp, 'touchStart', { 1: a, 2: b });
    await fingers(cdp, 'touchMove', { 1: a, 2: [b[0] + 2, b[1]] });
    await fingers(cdp, 'touchStart', { 1: a, 2: [b[0] + 2, b[1]], 3: c });
    const [zoom, spot] = [await zoomOf(page), await under(page, [x, y])];
    await fingers(cdp, 'touchEnd', { 1: a });
    await fingers(cdp, 'touchMove', { 2: b, 3: c });
    await page.waitForTimeout(200);
    expect(Math.abs((await zoomOf(page)) - zoom)).toBeLessThan(0.05);
    expect(apart(await under(page, [x, y]), spot)).toBeLessThan(0.05);
    // The two that are left still zoom.
    for (let i = 1; i <= 8; i++)
      await fingers(cdp, 'touchMove', { 2: [b[0], b[1] - i * 10], 3: [c[0], c[1] + i * 10] });
    await expect.poll(() => zoomOf(page)).toBeGreaterThan(zoom + 0.1);
    await fingers(cdp, 'touchEnd', { 2: b, 3: c });
  });

  test('a pinch that the mouse interrupts does not hold him back later', async ({ page }) => {
    await openWithoutPicture(page);
    const spot = await middle(page);
    const cdp = await page.context().newCDPSession(page);
    await touch(cdp, 'touchStart', around(spot, 80)[0]);
    await touch(cdp, 'touchStart', ...around(spot, 80));
    await touch(cdp, 'touchMove', ...around(spot, 90));
    await page.locator('canvas').evaluate((el) => {
      const mouse = { pointerId: 99, pointerType: 'mouse', isPrimary: true, bubbles: true };
      el.dispatchEvent(new PointerEvent('pointerdown', { ...mouse, clientX: 30, clientY: 200, buttons: 1 }));
      el.dispatchEvent(new PointerEvent('pointerup', { ...mouse, clientX: 30, clientY: 200 }));
    });
    await touch(cdp, 'touchEnd');
    await page.locator('button.start').tap();
    await atStop(page, 'boston');
    await expect.poll(async () => (await info(page)).along).toBeGreaterThan(0.05);
  });

  test('the page shows one set of buttons for the whole planet and another one close by', async ({
    page,
  }) => {
    await openWithoutPicture(page);
    const wide = page.locator('.intro h1, .intro .actions .start, .intro .actions .btn');
    const near = page.locator('.home, .zoom');
    const opacities = (parts: typeof wide) =>
      parts.evaluateAll((all) => all.map((el) => (el.checkVisibility({ opacityProperty: true }) ? 1 : 0)));
    await expect.poll(() => opacities(wide)).toEqual([1, 1, 1]);
    // The globe is not even in the page then.
    await expect.poll(() => opacities(near)).toEqual([0]);

    const spot = await middle(page);
    const cdp = await page.context().newCDPSession(page);
    await touch(cdp, 'touchStart', around(spot, 80)[0]);
    await touch(cdp, 'touchStart', ...around(spot, 80));
    for (let d = 90; d <= 200; d += 10) await touch(cdp, 'touchMove', ...around(spot, d));
    await touch(cdp, 'touchEnd');
    await expect.poll(() => opacities(wide)).toEqual([0, 0, 0]);
    await expect.poll(() => opacities(near)).toEqual([1, 1]);
    // Everything at the top fits next to each other, also on the narrowest phone.
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 700 });
      const boxes = await page.locator('.site-header > :not(.copied)').evaluateAll((all) =>
        all
          .map((el) => el.getBoundingClientRect())
          .filter((b) => b.width)
          .map((b) => [b.left, b.right]),
      );
      expect(boxes[0]![0]).toBeGreaterThanOrEqual(0);
      expect(boxes.at(-1)![1]).toBeLessThanOrEqual(width);
      for (let i = 1; i < boxes.length; i++) expect(boxes[i]![0]).toBeGreaterThanOrEqual(boxes[i - 1]![1]!);
    }

    // One tap too many must not reach whatever lies under the button.
    const out = (await page.locator('.home').boundingBox())!;
    for (let i = 0; i < 3; i++) await page.touchscreen.tap(out.x + out.width / 2, out.y + out.height / 2);
    await expect.poll(() => opacities(wide)).toEqual([1, 1, 1]);
    // The globe is not even in the page then.
    await expect.poll(() => opacities(near)).toEqual([0]);
    await expect.poll(() => zoomOf(page)).toBe(0);
    await expect(ride(page)).toHaveClass(/from-space/);
  });
});

test('the buttons go from one end to the other, with the keyboard too', async ({ page }) => {
  await openWithoutPicture(page);
  const [closer, away] = [button(page, site.ui.zoomIn), button(page, site.ui.zoomOut)];
  await expect(away).toHaveAttribute('aria-disabled', 'true');
  // Nobody sees them yet, but the keyboard finds them and brings them up.
  const shown = () => page.locator('.zoom').evaluate((el) => getComputedStyle(el).opacity);
  expect(await shown()).toBe('0');
  await page.locator('.intro .actions .btn').focus();
  await page.keyboard.press('Tab');
  await expect(closer).toBeFocused();
  await expect.poll(shown).toBe('1');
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

/** What the page looks like, as far as a visitor can change it. */
const view = async (page: Page) => {
  const { along, turned, zoom, riding, facing } = await info(page);
  const spin = await page.evaluate(() => (window.__ride as unknown as { spin: number }).spin);
  const lap = 2 * Math.PI;
  return {
    classes: await ride(page).getAttribute('class'),
    start: await page.locator('button.start').innerText(),
    stop: await page.locator('canvas').getAttribute('data-stop'),
    along: Math.round(along * 20) / 20,
    upright: turned < 0.02,
    // It turns slowly by itself from where it starts.
    spun: Math.abs(((((spin + 0.4 + lap / 2) % lap) + lap) % lap) - lap / 2) < 0.3,
    zoom,
    riding,
    facing,
  };
};

test.describe('the globe button', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  const swipe = async (page: Page) => {
    const [x, y] = await middle(page);
    const cdp = await page.context().newCDPSession(page);
    await touch(cdp, 'touchStart', [x - 60, y + 60]);
    for (let i = 1; i <= 12; i++) await touch(cdp, 'touchMove', [x - 60 + i * 10, y + 60 - i * 9]);
    await touch(cdp, 'touchEnd');
  };
  const pinch = async (page: Page) => {
    const spot = await middle(page);
    const cdp = await page.context().newCDPSession(page);
    await touch(cdp, 'touchStart', around(spot, 60)[0]);
    await touch(cdp, 'touchStart', ...around(spot, 60));
    for (let d = 70; d <= 190; d += 10) await touch(cdp, 'touchMove', ...around(spot, d));
    await touch(cdp, 'touchEnd');
  };
  const rideFar = async (page: Page) => {
    await page.locator('button.start').tap();
    await atStop(page, 'boston');
    await page.locator('.track button').nth(5).tap();
    await expect.poll(async () => (await info(page)).along, { timeout: 15_000 }).toBeGreaterThan(8);
  };
  const ways = {
    'turning the planet': swipe,
    zooming: pinch,
    'zooming and turning': async (page: Page) => {
      await pinch(page);
      await swipe(page);
    },
    riding: rideFar,
    'riding, and looking at the whole planet': async (page: Page) => {
      await rideFar(page);
      await page.locator('.bar .map').tap();
      await swipe(page);
    },
  };
  for (const [name, wander] of Object.entries(ways))
    test(`brings back the first view after ${name}, and is gone there`, async ({ page }) => {
      await openWithoutPicture(page);
      const home = page.locator('.home');
      const first = await view(page);
      await expect(home).toHaveCount(0);
      // Twice, because the second time must be no different.
      for (let i = 0; i < 2; i++) {
        await wander(page);
        await expect(home).toBeVisible();
        expect(await view(page)).not.toEqual(first);
        const color = await home.evaluate((el) => getComputedStyle(el).backgroundColor);
        expect(color, 'it does not look pressed').toBe('rgb(255, 255, 255)');
        const box = (await home.boundingBox())!;
        // An impatient visitor taps more than once. That must not reach the planet behind it.
        for (let k = 0; k < 4; k++) {
          await page.touchscreen.tap(box.x + 22, box.y + 22);
          await page.waitForTimeout(150);
        }
        await expect(home).toHaveCount(0);
        await expect.poll(() => view(page)).toEqual(first);
        await expect(page.locator('.intro h1')).toBeVisible();
        await expect(page.locator('.controls')).toBeHidden();
      }
      // And the ride starts from the beginning.
      await page.locator('button.start').tap();
      await atStop(page, 'boston');
      expect((await info(page)).riding).toBe(true);
    });

  test('works on the first press, even right after a swipe or with a finger that slips', async ({ page }) => {
    await openWithoutPicture(page);
    const home = page.locator('.home');
    const first = await view(page);
    const cdp = await page.context().newCDPSession(page);
    const staysHome = async () => {
      await expect(home).toHaveCount(0);
      await expect.poll(() => view(page)).toEqual(first);
      await page.waitForTimeout(800);
      await expect(home).toHaveCount(0);
    };
    // The planet still rolls. A browser may not even report a click this soon.
    await swipe(page);
    await touch(cdp, 'touchStart', [32, 30]);
    await touch(cdp, 'touchEnd');
    await staysHome();

    await swipe(page);
    await expect(home).toBeVisible();
    await touch(cdp, 'touchStart', [32, 30]);
    for (let i = 1; i <= 10; i++) await touch(cdp, 'touchMove', [32 + i * 2, 30 + i * 2]);
    await touch(cdp, 'touchEnd');
    await staysHome();

    // Whoever slides far away from it has changed their mind.
    await swipe(page);
    await expect(home).toBeVisible();
    await touch(cdp, 'touchStart', [32, 30]);
    for (let i = 1; i <= 10; i++) await touch(cdp, 'touchMove', [32 + i * 12, 30 + i * 12]);
    await touch(cdp, 'touchEnd');
    await page.waitForTimeout(500);
    await expect(home).toBeVisible();
  });

  // An iPhone went on showing the button after a fade, with everything else back at the start.
  test('is gone the moment the finger lifts, without a fade', async ({ page }) => {
    await openWithoutPicture(page);
    const home = page.locator('.home');
    await swipe(page);
    await expect(home).toBeVisible();
    const style = await home.evaluate((el) => {
      const { transitionDuration, animationName, opacity } = getComputedStyle(el);
      return { transitionDuration, animationName, opacity };
    });
    expect(style).toEqual({ transitionDuration: '0s', animationName: 'none', opacity: '1' });
    const left = await home.evaluate((el) => {
      const lift = { pointerType: 'touch', clientX: 32, clientY: 30, bubbles: true };
      el.dispatchEvent(new PointerEvent('pointerup', lift));
      return new Promise((resolve) => setTimeout(() => resolve(document.querySelectorAll('.home').length)));
    });
    expect(left).toBe(0);
  });

  test('stays away while nobody has touched anything', async ({ page }) => {
    await openWithoutPicture(page);
    // The planet sways by itself in that time.
    await expect(page.getByText(site.ui.hintSpin)).toBeVisible();
    for (let i = 0; i < 10; i++) {
      await expect(page.locator('.home')).toHaveCount(0);
      await page.waitForTimeout(250);
    }
  });
});

test('a wheel that is still gliding does not bring the globe button back', async ({ page }) => {
  await openWithoutPicture(page);
  const home = page.locator('.home');
  /** A glide, the way a trackpad sends it, for about a second and a half. */
  const glide = () =>
    page.locator('canvas').evaluate((el) => {
      let left = 90;
      const timer = setInterval(() => {
        const spin = { clientX: 640, clientY: 380, deltaY: 60, bubbles: true, cancelable: true };
        el.dispatchEvent(new WheelEvent('wheel', spin));
        if (!--left) clearInterval(timer);
      }, 16);
    });
  await glide();
  await expect(home).toBeVisible();
  await home.click();
  await expect(home).toHaveCount(0);
  await page.waitForTimeout(2000);
  await expect(home).toHaveCount(0);
  await expect.poll(async () => (await info(page)).turned).toBeLessThan(0.02);
  // A new turn of the wheel counts again.
  await glide();
  await expect(home).toBeVisible();
});

test('the globe leads back out, and the keyboard goes on from the start button', async ({ page }) => {
  await openWithoutPicture(page);
  for (let i = 0; i < 3; i++) await button(page, site.ui.zoomIn).press('Enter');
  const out = page.locator('.home');
  await expect(out).toBeVisible();
  await expect(out).toHaveAccessibleName(site.ui.startOver);
  await out.focus();
  await page.keyboard.press('Enter');
  await expect(out).toHaveCount(0);
  await expect.poll(() => zoomOf(page)).toBe(0);
  await expect(page.locator('button.start')).toBeFocused();
  await page.keyboard.press('Enter');
  await atStop(page, 'boston');
  await expect(page.locator('.site-header').getByText(site.person.name)).toHaveCount(0);
});

test('setting off from close by ends up on the road like any other start', async ({ page }) => {
  await openWithoutPicture(page);
  for (let i = 0; i < 3; i++) await button(page, site.ui.zoomIn).press('Enter');
  await expect.poll(() => zoomOf(page)).toBeGreaterThan(0.8);
  // This is what a tap on a landmark by the road does.
  await page.evaluate(() => (window.__ride as unknown as { go(stop: number): void }).go(0));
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
  await page.locator('.home').click();
  await page.locator('button.start').click();
  expect(await pinch(-20)).toBe(true);
});

test('leaving the planet in the middle of a pinch in Safari does not hold him back', async ({ page }) => {
  await openWithoutPicture(page);
  const [x, y] = await middle(page);
  const send = (type: string, scale: number) =>
    page.locator('canvas').evaluate(
      (el, { type, ...more }) =>
        void el.dispatchEvent(
          Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true }), {
            rotation: 0,
            scale: more.scale,
          }),
        ),
      { type, scale, x, y },
    );
  await send('gesturestart', 1);
  await send('gesturechange', 1.05);
  await page.locator('button.start').press('Enter');
  await send('gestureend', 1.05);
  await atStop(page, 'boston');
  await expect.poll(async () => (await info(page)).along).toBeGreaterThan(0.05);
});

for (const [width, height] of [
  [360, 294],
  [500, 1800],
] as const)
  test(`the planet and the sky around it are in the picture at ${width} by ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await openWithoutPicture(page);
    await page.waitForTimeout(300);
    const away = await page.evaluate(() => {
      type Body = { position: { distanceTo(to: unknown): number }; getWorldPosition(v: unknown): unknown };
      const { camera, heavens } = window.__ride as unknown as {
        camera: { far: number; position: { length(): number } };
        heavens: { sun: Body; stars: { geometry: { attributes: { position: { array: Float32Array } } } } };
      };
      const [x, y, z] = heavens.stars.geometry.attributes.position.array;
      return {
        planet: camera.position.length() + 30,
        sun: heavens.sun.position.distanceTo(camera.position),
        stars: Math.hypot(x!, y!, z!),
        far: camera.far,
      };
    });
    // From front to back.
    expect(away.sun).toBeGreaterThanOrEqual(away.planet - 1);
    expect(away.stars).toBeGreaterThan(away.sun);
    expect(away.far).toBeGreaterThan(away.stars);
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
