import type { Letter } from '@/content/letter';
import type { SiteContent } from '@/content/schema';

/** What the editor and the live preview inside it say to each other. */

export type View =
  { kind: 'planet' } | { kind: 'stop'; stop: number } | { kind: 'resume' } | { kind: 'letter' };

export type ToPreview =
  | { type: 'content'; content: SiteContent; letter: Letter; files: Record<string, string> }
  | { type: 'view'; view: View }
  | { type: 'highlight'; field: string | null };

export type FromPreview =
  | { type: 'ready' }
  | { type: 'select'; field: string }
  | { type: 'undo' }
  | { type: 'redo' }
  /** The résumé panel opened and pulled the keyboard into the preview. The editor takes it back. */
  | { type: 'took-focus' };

export const undoKey = (e: KeyboardEvent | React.KeyboardEvent): 'undo' | 'redo' | null => {
  if (!(e.metaKey || e.ctrlKey) || e.altKey) return null;
  const key = e.key.toLowerCase();
  if (key === 'z') return e.shiftKey ? 'redo' : 'undo';
  return key === 'y' && e.ctrlKey ? 'redo' : null;
};
