import { expect, test } from 'vitest';
import site from '@content/site.json';
import { siteSchema } from '@/content/schema';
import { editorReducer, startEditing, type EditorAction } from '@/editor/state';

const content = siteSchema.parse(site);
const start = startEditing({ content, version: 'v1' });
const run = (...actions: EditorAction[]) => actions.reduce(editorReducer, start);
const type = (value: string, time: number, path = 'person.name'): EditorAction => ({
  type: 'set',
  path,
  value,
  time,
});

test('a burst of typing undoes in one step, and a pause starts a new one', () => {
  const typed = run(type('A', 0), type('AB', 200), type('ABC', 400), type('ABCD', 5000));
  const once = editorReducer(typed, { type: 'undo' });
  expect(once.draft.person.name).toBe('ABC');
  const twice = editorReducer(once, { type: 'undo' });
  expect(twice.draft).toBe(content);
  expect(editorReducer(twice, { type: 'undo' })).toBe(twice);
  const again = editorReducer(editorReducer(twice, { type: 'redo' }), { type: 'redo' });
  expect(again.draft.person.name).toBe('ABCD');
});

test('a change that stands alone is its own step, even in the middle of typing', () => {
  const bold: EditorAction = { type: 'set', path: 'person.name', value: '**AB**', time: 300, alone: true };
  const typed = run(type('A', 0), type('AB', 200), bold, type('**ABC**', 400));
  const once = editorReducer(typed, { type: 'undo' });
  expect(once.draft.person.name).toBe('**AB**');
  expect(editorReducer(once, { type: 'undo' }).draft.person.name).toBe('AB');
});

test('typing in another field is a separate step', () => {
  const typed = run(type('A', 0), type('B', 100, 'person.tagline'));
  const undone = editorReducer(typed, { type: 'undo' });
  expect(undone.draft.person).toMatchObject({ name: 'A', tagline: content.person.tagline });
});

test('a new edit clears redo, and an edit that changes nothing is not a step', () => {
  const undone = editorReducer(run(type('A', 0)), { type: 'undo' });
  expect(editorReducer(undone, type('B', 9000)).future).toEqual([]);
  expect(run(type(content.person.name, 0))).toBe(start);
});

test('publishing moves the starting point and keeps what was typed meanwhile', () => {
  const typed = run(type('A', 0));
  const published = { content: typed.draft, version: 'v2' };
  const later = [type('AB', 5000), { type: 'published', base: published } as const].reduce(
    editorReducer,
    typed,
  );
  expect(later.base.version).toBe('v2');
  expect(later.draft.person.name).toBe('AB');
});

test('loading an old version can be undone', () => {
  const old = { ...content, person: { ...content.person, name: 'Old' } };
  const loaded = run(type('Mine', 0), { type: 'load', draft: old });
  expect(loaded.draft.person.name).toBe('Old');
  expect(editorReducer(loaded, { type: 'undo' }).draft.person.name).toBe('Mine');
});

const image = 'stops.9.card.image';
const finished = (src: string): EditorAction => ({
  type: 'update',
  path: image,
  change: (value) => ({ src, alt: (value as { alt: string } | undefined)?.alt ?? '' }),
});

test('an image that is ready late keeps the description typed meanwhile', () => {
  const alt = { type: 'set', path: `${image}.alt`, value: 'Typed meanwhile', time: 0 } as const;
  const { draft } = run(finished('/uploads/a-1.webp'), alt, finished('/uploads/b-2.webp'));
  expect(draft.stops[9]!.card!.image).toEqual({ src: '/uploads/b-2.webp', alt: 'Typed meanwhile' });
});

test('an image that is ready after its card was removed changes nothing', () => {
  const removed = run({ type: 'set', path: 'stops.9.card', value: undefined, time: 0 });
  expect(editorReducer(removed, finished('/uploads/a-1.webp'))).toBe(removed);
});

test('following another tab takes over its draft, and undo brings back what was here', () => {
  const theirs = { ...content, person: { ...content.person, name: 'Theirs' } };
  const base = { content, version: 'v2' };
  const followed = run(type('Mine', 0), { type: 'follow', base, draft: theirs });
  expect(followed.base).toBe(base);
  expect(followed.draft).toBe(theirs);
  expect(editorReducer(followed, { type: 'undo' }).draft.person.name).toBe('Mine');
});
