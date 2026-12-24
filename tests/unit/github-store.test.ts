import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import site from '@content/site.json';
import { setAt } from '@/content/paths';
import { siteSchema, type SiteContent } from '@/content/schema';
import { githubStore } from '@/server/github-store';
import { ConflictError } from '@/server/plain-error';
import { contentFile } from '@/server/version';
import { FakeGitHub, REPOSITORY, TOKEN } from '../support/fake-github';

const content = siteSchema.parse(site);
const first = contentFile(content);
const named = (name: string): SiteContent => setAt(content, 'person.name', name);
const github = new FakeGitHub(first);

beforeAll(async () => {
  vi.stubEnv('GITHUB_STAND_IN', await github.listen());
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
beforeEach(() => github.reset(first));
afterAll(() => github.close());

const open = () => githubStore({ repository: REPOSITORY, branch: 'main', token: TOKEN });

test('publishes content and uploads together in one commit, and touches nothing else', async () => {
  const live = open();
  const { version } = await live.read();
  const before = github.head;
  const upload = await live.upload('/uploads/photo-1a2b3c4d5e.webp', Buffer.from('picture'));
  const next = setAt(named('New Name'), 'stops.9.card.image', { src: upload.path, alt: 'A picture' });
  const published = await live.publish(next, version, [upload]);
  expect(github.commits.get(github.head)!.parent).toBe(before);
  expect(github.read('content/site.json')!.toString()).toBe(contentFile(next));
  expect(github.read('public/uploads/photo-1a2b3c4d5e.webp')!.toString()).toBe('picture');
  expect(Object.keys(github.files()).sort()).toEqual([
    'README.md',
    'content/site.json',
    'public/uploads/photo-1a2b3c4d5e.webp',
  ]);
  expect((await live.read()).version).toBe(published);
  expect(github.commits.get(github.head)!.message).toContain('Edit site: Profile: name and 1 more');
});

test('deletes uploads the site no longer uses, in the same commit, and no other file', async () => {
  const live = open();
  const pdf = '/uploads/resume-0123456789.pdf';
  const photo = '/uploads/photo-1a2b3c4d5e.webp';
  let version = (await live.read()).version;
  const uploads = [
    await live.upload(pdf, Buffer.from('pdf')),
    await live.upload(photo, Buffer.from('photo')),
  ];
  const both = setAt(setAt(content, 'resume.pdf', pdf), 'stops.9.card.image', { src: photo, alt: 'A photo' });
  version = await live.publish(both, version, uploads);
  // Someone put this one there by hand, so it is not the editor's to delete.
  github.commitFiles({ 'public/uploads/by-hand.txt': 'Mine' }, 'By hand');
  const before = github.head;
  version = await live.publish(setAt(both, 'resume.pdf', undefined), version, []);
  expect(github.commits.get(github.head)!.parent).toBe(before);
  expect(github.read(`public${pdf}`)).toBeNull();
  expect(github.read(`public${photo}`)!.toString()).toBe('photo');
  expect(github.read('public/uploads/by-hand.txt')!.toString()).toBe('Mine');
  // A file that is already gone does not stop a publish.
  const files = { ...github.files() };
  delete files[`public${photo}`];
  github.trees.set(github.commits.get(github.head)!.tree, files);
  await live.publish(content, version, []);
  expect(github.read('content/site.json')!.toString()).toBe(first);
});

test('refuses to overwrite a change made somewhere else, and hands back that version', async () => {
  const live = open();
  const { version } = await live.read();
  github.commitFiles({ 'content/site.json': contentFile(named('Someone Else')) }, 'Elsewhere');
  const head = github.head;
  const attempt = live.publish(named('Mine'), version, []);
  await expect(attempt).rejects.toBeInstanceOf(ConflictError);
  await attempt.catch((e: ConflictError) => expect(e.current.content.person.name).toBe('Someone Else'));
  expect(github.head).toBe(head);
});

test('notices a change that lands in the middle of a publish', async () => {
  const live = open();
  const { version } = await live.read();
  github.beforeMove = () =>
    github.commitFiles({ 'content/site.json': contentFile(named('Just In Time')) }, 'Race');
  await expect(live.publish(named('Mine'), version, [])).rejects.toBeInstanceOf(ConflictError);
  expect(github.read('content/site.json')!.toString()).toContain('Just In Time');
});

test('keeps other work that lands in the middle of a publish', async () => {
  const live = open();
  const { version } = await live.read();
  github.beforeMove = () => github.commitFiles({ 'README.md': 'Changed meanwhile' }, 'Unrelated');
  await live.publish(named('Mine'), version, []);
  expect(github.read('README.md')!.toString()).toBe('Changed meanwhile');
  expect(github.read('content/site.json')!.toString()).toContain('Mine');
});

test('lists the last 20 publishes and reads any of them back', async () => {
  const live = open();
  for (let i = 1; i <= 23; i++) {
    const { version } = await live.read();
    await live.publish(named(`Name ${i}`), version, []);
  }
  github.commitFiles({ 'README.md': 'Not a publish' }, 'Docs');
  const history = await live.history();
  expect(history).toHaveLength(20);
  expect(history[0]!.message).toBe('Edit site: Profile: name');
  expect((await live.readOld(history[0]!.id)).content.person.name).toBe('Name 23');
  expect((await live.readOld(history[19]!.id)).content.person.name).toBe('Name 4');
});

test('refuses content that points to a file nobody uploaded', async () => {
  const live = open();
  const { version } = await live.read();
  const broken = setAt(content, 'resume.pdf', '/uploads/lost-0123456789.pdf');
  await expect(live.publish(broken, version, [])).rejects.toThrow('lost-0123456789.pdf is missing');
});

test.each([
  [401, 'expired'],
  [403, 'may write contents'],
  [500, 'having trouble'],
])('explains a %i from GitHub in plain words', async (status, words) => {
  github.failWith = status;
  await expect(open().read()).rejects.toThrow(words);
});

test('explains a broken content file', async () => {
  github.commitFiles({ 'content/site.json': '{ "oops": ' }, 'Broken by hand');
  await expect(open().read()).rejects.toThrow('not valid JSON');
});

test('only talks to a stand-in on this computer', async () => {
  const { githubStandIn } = await import('@/server/settings');
  const address = process.env.GITHUB_STAND_IN!;
  expect(githubStandIn()).toBe(address);
  for (const bad of ['https://evil.example', 'http://127.0.0.1.evil.example:80', 'http://10.0.0.1:80']) {
    vi.stubEnv('GITHUB_STAND_IN', bad);
    expect(githubStandIn()).toBeNull();
  }
  vi.stubEnv('GITHUB_STAND_IN', address);
});
