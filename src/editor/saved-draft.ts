import { siteSchema, SCHEMA_VERSION, type SiteContent } from '@/content/schema';
import type { Published } from './state';

/** The unpublished draft, kept in this browser so a refresh or a crash never loses work. */

const KEY = 'site-editor-draft';

export interface SavedDraft {
  base: Published;
  draft: SiteContent;
}

export function readDraft(): SavedDraft | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as SavedDraft | null;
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

/** Calls back when another tab changed the draft, or removed it. Tabs of one browser share a single draft. */
export function onOtherTab(changed: (saved: SavedDraft | null) => void) {
  const listen = (e: StorageEvent) => {
    // Without a key, everything was removed at once.
    if (e.storageArea === localStorage && (e.key === KEY || e.key === null)) changed(readDraft());
  };
  window.addEventListener('storage', listen);
  return () => window.removeEventListener('storage', listen);
}

/** Returns false when the browser has no room or does not allow storage. */
export function writeDraft(saved: SavedDraft | null): boolean {
  try {
    if (saved) localStorage.setItem(KEY, JSON.stringify(saved));
    else localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}
