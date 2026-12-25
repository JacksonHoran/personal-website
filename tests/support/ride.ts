import { expect, type CDPSession, type Page } from '@playwright/test';

/** Helpers for driving the ride in a browser. The ride puts itself on the window for this. */

interface RideHook {
  hold(stretch: number): void;
  release(): void;
  step(dt: number, t: number): void;
  toggleAuto(): void;
  dispose(): void;
  info: { along: number; velocity: number; facing: string; riding: boolean; turned: number; zoom: number };
}
declare global {
  interface Window {
    __ride?: RideHook;
  }
}

export async function openRide(page: Page, path = '/') {
  await page.goto(path);
  await page.waitForFunction(() => window.__ride && document.querySelector('.ride.ready'), null, {
    timeout: 40_000,
  });
}

/** Only movement counts here. Without a graphics card, drawing would hold it up. */
export async function openWithoutPicture(page: Page) {
  await openRide(page);
  await expect(page.locator('.ride.ready')).toBeVisible();
  await page.evaluate(() => {
    const { renderer } = window.__ride as unknown as { renderer: { render(): void } };
    renderer.render = () => {};
  });
}
export async function startRide(page: Page) {
  await openRide(page);
  await page.locator('button.start').click();
}

export const info = (page: Page) => page.evaluate(() => window.__ride!.info);

/** Stands him at one point of the road and lets the page catch up. */
export async function standAt(page: Page, stretch: number) {
  await page.evaluate((at) => {
    window.__ride!.hold(at);
    for (let i = 0; i < 40; i++) window.__ride!.step(0.05, 10 + i * 0.05);
  }, stretch);
}

export const atStop = (page: Page, id: string) =>
  expect(page.locator('canvas')).toHaveAttribute('data-stop', id, { timeout: 20_000 });

export async function control(github: string, command: object) {
  const response = await fetch(`${github}/control`, { method: 'POST', body: JSON.stringify(command) });
  return (await response.json()) as { head: string; content: string; files: string[]; messages: string[] };
}

export type Spot = readonly [x: number, y: number];

/** Real touches, which take the same way through the browser as a finger. */
export const touch = (cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', ...spots: Spot[]) =>
  cdp.send('Input.dispatchTouchEvent', { type, touchPoints: spots.map(([x, y], id) => ({ x, y, id })) });
