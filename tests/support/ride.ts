import { expect, type Page } from '@playwright/test';

/** Helpers for driving the ride in a browser. The ride puts itself on the window for this. */

interface RideHook {
  hold(stretch: number): void;
  release(): void;
  step(dt: number, t: number): void;
  toggleAuto(): void;
  dispose(): void;
  info: { along: number; velocity: number; facing: string; riding: boolean; turned: number };
}
declare global {
  interface Window {
    __ride?: RideHook;
  }
}

export async function openRide(page: Page, path = '/') {
  await page.goto(path);
  await page.waitForFunction(() => window.__ride, null, { timeout: 40_000 });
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
