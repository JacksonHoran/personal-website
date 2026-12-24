import { describe, expect, test } from 'vitest';
import site from '@content/site.json';
import { fieldLabel, findChanges, valueText } from '@/content/changes';
import {
  DAYLIGHT_LUMINANCE,
  LARGE_TEXT_CONTRAST,
  contrast,
  luminance,
  nightSky,
  skyContrast,
} from '@/content/color';
import { getAt, setAt } from '@/content/paths';
import { siteSchema, type SiteContent } from '@/content/schema';
import { STOP_IDS } from '@/content/stops';
import { careerStops, mailAddress, publicContent } from '@/content/view';
import { uploadPath, usedUploads } from '@/content/uploads';

const content = siteSchema.parse(site);
const stopAt = (id: (typeof STOP_IDS)[number]) => STOP_IDS.indexOf(id);
const refused = (path: string, value: unknown) => {
  const result = siteSchema.safeParse(setAt(content, path, value));
  return result.success ? null : result.error.issues[0]!.message;
};

describe('the published content', () => {
  test('is in the exact form the editor saves, so the first publish only shows real changes', () => {
    expect(JSON.stringify(siteSchema.parse(site))).toBe(JSON.stringify(site));
  });
  test('gives the scenery stops no banner and no card', () => {
    for (const id of ['fenway', 'washington', 'atlantic'] as const) {
      expect(content.stops[stopAt(id)]!.banner).toBeUndefined();
      expect(content.stops[stopAt(id)]!.card).toBeUndefined();
    }
  });
  test('has readable banners on every sky', () => {
    for (const { sky } of content.stops) expect(skyContrast(sky)).toBeGreaterThanOrEqual(LARGE_TEXT_CONTRAST);
  });
});

describe('the night sky', () => {
  test('is dark with readable words, whatever the color by day', () => {
    const steps = ['00', '40', '80', 'c0', 'ff'];
    const colors = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));
    const allowed = colors.filter((color) => luminance(color) >= DAYLIGHT_LUMINANCE);
    expect(allowed.length).toBeGreaterThan(20);
    for (const top of allowed) {
      const night = nightSky({ top });
      expect(luminance(night.bottom), top).toBeLessThan(0.12);
      expect(skyContrast(night), top).toBeGreaterThanOrEqual(LARGE_TEXT_CONTRAST);
    }
  });
});

describe('older versions of the content', () => {
  test('open even though they have no words for the newest buttons', () => {
    const { night, emailCopied, ...ui } = site.ui;
    expect(siteSchema.parse({ ...site, ui }).ui).toMatchObject({ night, emailCopied });
  });
  test('but every other label is still needed', () => {
    const ui: Partial<typeof site.ui> = { ...site.ui };
    delete ui.close;
    expect(siteSchema.safeParse({ ...site, ui }).success).toBe(false);
  });
});

describe('what the rules refuse', () => {
  test.each([
    ['javascript:alert(1)'],
    ['http://example.com'],
    ['data:text/html,hi'],
    ['//example.com'],
    ['not a link'],
    [' javascript:alert(1)'],
  ])('the link %s', (url) => {
    const links = [{ label: 'Demo', url }];
    expect(refused(`stops.${stopAt('pennygate')}.card.links`, links)).toMatch(/https/);
    expect(refused('person.linkedin', url)).toMatch(/https/);
    expect(refused('resume.projects.0.link', url)).toMatch(/https/);
  });
  test('but https and mailto links pass', () => {
    const at = `stops.${stopAt('pennygate')}.card.links`;
    expect(refused(at, [{ label: 'Demo', url: 'https://example.com/a?b=c' }])).toBeNull();
    expect(refused(at, [{ label: 'Write', url: 'mailto:someone@example.com' }])).toBeNull();
    expect(refused('resume.projects.0.link', 'https://example.com/a?b=c')).toBeNull();
  });
  test.each([['617-555-0134'], ['(617) 555-0134'], ['+1 617 555 0134'], ['Call 617.555.0134 now']])(
    'the phone number in "%s"',
    (text) => expect(refused('resume.interests', text)).toMatch(/phone/),
  );
  test('a phone number with formatting inside it', () => {
    expect(refused('resume.interests', '617-**555**-0134')).toMatch(/phone/);
    expect(refused(`stops.${stopAt('medway')}.card.body`, '*617* 555-0134')).toMatch(/phone/);
  });
  test('night skies', () => expect(refused('stops.0.sky.top', '#101a3a')).toMatch(/daylight/));
  test('missing words, unknown fields and moved places', () => {
    expect(refused('person.name', '  ')).toMatch(/empty/);
    expect(refused('person.phone', 'x')).not.toBeNull();
    expect(refused('stops', [...content.stops].reverse())).toMatch(/order/);
  });
  test('images without a description, and images from anywhere but the uploads folder', () => {
    const at = `stops.${stopAt('pennygate')}.card.image`;
    expect(refused(at, { src: '/uploads/a-1.webp', alt: '' })).toMatch(/empty/);
    expect(refused(at, { src: '/uploads/../secret.png', alt: 'x' })).toMatch(/uploaded/);
    expect(refused(at, { src: 'https://example.com/a.png', alt: 'x' })).toMatch(/uploaded/);
    expect(refused(at, { src: '/uploads/a-1.webp', alt: 'A screenshot' })).toBeNull();
  });
});

describe('what visitors receive', () => {
  test('contains nothing from a hidden stop or a hidden résumé entry', () => {
    let draft = setAt(content, `stops.${stopAt('wall')}.visible`, false);
    draft = setAt(draft, 'resume.experience.0.visible', false);
    draft = setAt(draft, 'resume.experience.0.bullets.0', 'SECRET BULLET');
    draft = setAt(draft, `stops.${stopAt('wall')}.card.heading`, 'SECRET HEADING');
    const sent = JSON.stringify(publicContent(draft));
    expect(sent).not.toContain('SECRET');
    expect(careerStops(publicContent(draft))).not.toContain(stopAt('wall'));
  });
  test('keeps every place on the planet, so the road has no hole', () => {
    expect(publicContent(content).stops.map((s) => s.id)).toEqual([...STOP_IDS]);
  });
});

describe('the address in a link', () => {
  test.each([
    ['mailto:me@example.com', 'me@example.com'],
    [' MAILTO:me+site@example.com?subject=Hello', 'me+site@example.com'],
    ['mailto:', undefined],
    ['mailto:?subject=Hello', undefined],
    ['https://example.com/mailto:me@example.com', undefined],
  ])('"%s"', (url, address) => expect(mailAddress(url)).toBe(address));
});

describe('reading and changing fields', () => {
  test('changes one field in a copy', () => {
    const next = setAt(content, 'stops.2.card.stats.0.value', '95%');
    expect(getAt(next, 'stops.2.card.stats.0.value')).toBe('95%');
    expect(getAt(content, 'stops.2.card.stats.0.value')).not.toBe('95%');
    expect(next.resume).toBe(content.resume);
  });
  test('removes a field that is set to nothing', () => {
    expect(setAt(content, 'person.github', undefined).person).not.toHaveProperty('github');
  });
  test('lists changes in plain words', () => {
    let next: SiteContent = setAt(content, 'person.tagline', 'New line');
    next = setAt(next, 'stops.2.card.stats.0.value', '95%');
    next = setAt(next, 'resume.skills', ['Python']);
    next = setAt(next, 'signs.rockWall', 'Wall');
    const changes = findChanges(content, next);
    expect(changes.map((c) => c.label)).toEqual([
      'Profile: opening line',
      'Medway house: card stat 1 value',
      'Sign: Climbing wall sign',
      'Résumé: skills',
    ]);
    // Applying the listed changes one by one gives exactly the new version.
    expect(changes.reduce((c, { path, to }) => setAt(c, path, to), content)).toEqual(next);
    expect(findChanges(content, content)).toEqual([]);
  });
  test('names nested fields and shows values as text', () => {
    expect(fieldLabel('resume.experience.1.bullets.0', content)).toBe('Résumé, Rock Wall Lead: bullet 1');
    expect(fieldLabel('stops.2.sky.text', content)).toBe('Medway house: banner color');
    expect(valueText([{ value: '94%', label: 'on time' }])).toBe('94%, on time');
    expect(valueText(undefined)).toBe('(empty)');
  });
});

test('contrast follows the WCAG formula', () => {
  expect(contrast('#000000', '#ffffff')).toBeCloseTo(21);
  expect(contrast('#777777', '#ffffff')).toBeCloseTo(4.48, 1);
});

test('uploads get a safe name, and the content knows which ones it uses', async () => {
  const path = await uploadPath('../../Mon Résumé (final).PDF', 'pdf', new ArrayBuffer(4));
  expect(path).toMatch(/^\/uploads\/mon-re-sume-final-[0-9a-f]{10}\.pdf$/);
  expect(usedUploads(setAt(content, 'resume.pdf', path))).toEqual([path]);
});
