import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, expect, test, vi } from 'vitest';
import site from '@content/site.json';
import { setAt } from '@/content/paths';
import { siteSchema } from '@/content/schema';
import { writeLocalFile } from '@/server/local-files';
import { localStore } from '@/server/local-store';
import { contentFile } from '@/server/version';

const folder = mkdtempSync(path.join(tmpdir(), 'site-'));
vi.stubEnv('LOCAL_CONTENT_ROOT', folder);
afterAll(() => rmSync(folder, { recursive: true }));

test('saving on this computer deletes files the site no longer uses, and refuses lost ones', async () => {
  const content = siteSchema.parse(site);
  const pdf = '/uploads/resume-0123456789.pdf';
  await writeLocalFile('content/site.json', contentFile(content));
  await writeLocalFile('public/uploads/by-hand.txt', 'Mine');
  const { version } = await localStore.read();
  const withPdf = setAt(content, 'resume.pdf', pdf);
  await expect(localStore.publish(withPdf, version, [])).rejects.toThrow('resume-0123456789.pdf is missing');
  const upload = await localStore.upload(pdf, Buffer.from('pdf'));
  const next = await localStore.publish(withPdf, version, [upload]);
  expect(existsSync(path.join(folder, 'public', pdf))).toBe(true);
  await localStore.publish(content, next, []);
  expect(existsSync(path.join(folder, 'public', pdf))).toBe(false);
  expect(existsSync(path.join(folder, 'public/uploads/by-hand.txt'))).toBe(true);
});
