import { letterSchema, type Letter } from '@/content/letter';
import { siteSchema, SCHEMA_VERSION, type SiteContent } from '@/content/schema';
import type { Published } from './state';

/**
 * The unpublished draft and the cover letter, kept in this browser so a refresh or a crash never loses work.
 * They have a place each, because only the draft is ever published.
 */

const DRAFT_KEY = 'site-editor-draft';
const LETTER_KEY = 'site-editor-letter';

export interface SavedDraft {
  base: Published;
  draft: SiteContent;
}

export function readDraft(): SavedDraft | null {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as SavedDraft | null;
    // The draft itself may be half finished, so only the version it started from has to be valid.
    if (saved?.draft?.schemaVersion !== SCHEMA_VERSION) return null;
    const { success, data } = siteSchema.safeParse(saved.base.content);
    if (!success) return null;
    // A draft from before a label existed gets that label's usual words.
    const draft = { ...saved.draft, ui: { ...data.ui, ...saved.draft.ui } };
    return { base: { ...saved.base, content: data }, draft };
  } catch {
    return null;
  }
}

export function readLetter(): Letter | null {
  try {
    return letterSchema.parse(JSON.parse(localStorage.getItem(LETTER_KEY) ?? 'null'));
  } catch {
    return null;
  }
}

/** Calls back when another tab changed one of them, or removed it. Tabs of one browser share both. */
export function onOtherTab(changed: {
  draft(saved: SavedDraft | null): void;
  letter(saved: Letter | null): void;
}) {
  const listen = (e: StorageEvent) => {
    if (e.storageArea !== localStorage) return;
    // Without a key, everything was removed at once.
    if (e.key === DRAFT_KEY || e.key === null) changed.draft(readDraft());
    if (e.key === LETTER_KEY || e.key === null) changed.letter(readLetter());
  };
  window.addEventListener('storage', listen);
  return () => window.removeEventListener('storage', listen);
}

/** Returns false when the browser has no room or does not allow storage. */
function write(key: string, value: object | null): boolean {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
export const writeDraft = (saved: SavedDraft | null) => write(DRAFT_KEY, saved);
export const writeLetter = (letter: Letter | null) => write(LETTER_KEY, letter);
