import { describe, expect, test } from 'vitest';
import site from '@content/site.json';
import { setAt } from '@/content/paths';
import { siteSchema } from '@/content/schema';
import { resumeFileName } from '@/content/view';
import { drawResume } from '@/server/resume-pdf';

const content = siteSchema.parse(site);
const pages = (pdf: Buffer) => pdf.toString('latin1').match(/\/Type \/Page\b/g)!.length;
const job = {
  title: 'Job',
  organization: 'Company',
  bullets: ['**Bold** *italic* __underlined__ '.repeat(8)],
  visible: true,
};

describe('the résumé as a PDF', () => {
  test('is a PDF on one or two pages', async () => {
    const pdf = await drawResume(content);
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pages(pdf)).toBeLessThanOrEqual(2);
  });
  test('leaves out hidden entries', async () => {
    const hidden = setAt(content, 'resume.experience', [job, { ...job, title: 'Secret', visible: false }]);
    const without = setAt(content, 'resume.experience', [job]);
    expect((await drawResume(hidden)).length).toBe((await drawResume(without)).length);
  });
  test('links an entry that has a link, however long it is', async () => {
    const url = 'https://example.com/code';
    const withJob = (extra: object) =>
      drawResume(setAt(content, 'resume.projects', [{ ...job, organization: '', ...extra }]));
    expect((await withJob({})).toString('latin1')).not.toContain(url);
    expect((await withJob({ link: url })).toString('latin1')).toContain(`/URI (${url})`);
    const long = `${url}/${'x'.repeat(400)}`;
    expect((await withJob({ organization: 'Company', link: long })).toString('latin1')).toContain(long);
  });
  test('shrinks a little to stay on one page, and otherwise goes on to the next', async () => {
    const withJobs = (count: number) =>
      drawResume(setAt(content, 'resume.experience', Array(count).fill(job)));
    const counts = await Promise.all([1, 20].map(async (n) => pages(await withJobs(n))));
    expect(counts[0]).toBe(1);
    expect(counts[1]).toBeGreaterThan(1);
  });
  test('copes with signs that the fonts do not have, very long words and nothing at all', async () => {
    const odd = setAt(content, 'resume.interests', `🚲 → Łódź 中 ${'x'.repeat(200)}`);
    expect(pages(await drawResume(odd))).toBeGreaterThan(0);
    const none = { education: [], experience: [], projects: [], leadership: [], skills: [], interests: '' };
    expect(pages(await drawResume({ ...content, resume: none }))).toBe(1);
  });
  test('gets a file name that works everywhere', () => {
    const named = (name: string, resume: string) =>
      resumeFileName(setAt(setAt(content, 'person.name', name), 'ui.resume', resume));
    expect(named('Jackson Horan', 'Résumé')).toBe('Jackson-Horan-Resume.pdf');
    expect(named('"; x=/../', '李')).toBe('x.pdf');
    expect(named('李', '李')).toBe('resume.pdf');
  });
});
