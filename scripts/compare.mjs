/**
 * Puts a picture of every stop next to the matching picture of the prototype, in docs/comparison.
 * Start the site first (npm run build, then npm start), then run: node scripts/compare.mjs [address]
 */
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const site = process.argv[2] ?? 'http://localhost:3000';
const REFERENCES = 'jackson-horan-site-starter/reference';
const RESULTS = 'docs/comparison';

/** The picture's name, and where on the road he stands. */
const LAPTOP = {
  '00-intro': null,
  '01-profile-boston': 0,
  '02-scenery-fenway': 1,
  '03-foreman-medway': 2,
  '04-scenery-mount-washington': 3,
  '05-scenery-atlantic': 4,
  '06-heading-west': 5,
  '07-education-loyola-chicago': 6.5,
  '08-route-setter': 8,
  '09-leadership': 9,
  '10-pennygate': 10,
  '11-internship': 11,
  '12-skills': 12,
  '13-airport': 13,
  '14-whats-next': 14,
  '15-resume-panel': 'résumé',
};
const PHONE = {
  'mobile-00-intro': null,
  'mobile-foreman': 2,
  'mobile-loyola-chicago': 6.5,
  'mobile-whats-next': 14,
};

const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu'] });

async function compare(width, height, stops) {
  const page = await browser.newPage({ viewport: { width, height } });
  const sheet = await browser.newPage({ viewport: { width: width * 2 + 12, height: height + 44 } });
  await page.goto(site);
  await page.waitForFunction(() => window.__ride);
  await page.waitForTimeout(800);
  for (const [name, stop] of Object.entries(stops)) {
    if (stop !== null)
      await page
        .locator('button.start')
        .click({ timeout: 200 })
        .catch(() => {});
    if (typeof stop === 'number')
      await page.evaluate((at) => {
        window.__ride.hold(at);
        for (let i = 0; i < 90; i++) window.__ride.step(0.05, 10 + i * 0.05);
      }, stop);
    if (stop === 'résumé') await page.locator('.site-header .dark').click();
    await page.waitForTimeout(1000);
    const picture = (png) => `<img src="data:image/png;base64,${png.toString('base64')}" width="${width}">`;
    await sheet.setContent(`<style>
      body { margin: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 0 12px; background: #16243f; }
      h1 { margin: 0; color: #fff; font: 600 20px/44px system-ui; text-align: center; }
      img { display: block; }
    </style><h1>Prototype</h1><h1>New site</h1>
    ${picture(readFileSync(`${REFERENCES}/${name}.png`))}${picture(await page.screenshot())}`);
    await sheet.screenshot({ path: `${RESULTS}/${name}.jpg`, type: 'jpeg', quality: 82 });
  }
}

await Promise.all([compare(1280, 720, LAPTOP), compare(390, 780, PHONE)]);
await browser.close();
