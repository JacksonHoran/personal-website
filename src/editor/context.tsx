'use client';

import { createContext, useContext } from 'react';
import { getAt } from '@/content/paths';
import type { SiteContent } from '@/content/schema';
import type { PreparedFile } from './prepare-file';

export interface EditorTools {
  draft: SiteContent;
  /** Changes a field. A change that stands alone is its own step for undo. */
  edit(path: string, value: unknown, alone?: boolean): void;
  /** What is wrong with each field, by its address. */
  problems: Map<string, string>;
  /** A field got the keyboard, so the preview should show it. */
  focus(path: string): void;
  /** Opens a field in the panel, whichever section it is in. */
  open(path: string): void;
  /** Keeps a chosen file until the next publish. */
  keep(prepared: PreparedFile): Promise<void>;
  /** Where to load a file from. A file that is not published yet has a temporary address. */
  fileUrl(path: string): string;
}

export const EditorContext = createContext<EditorTools | null>(null);

export function useEditor() {
  const tools = useContext(EditorContext);
  if (!tools) throw new Error('This only works inside the editor');
  return tools;
}

export function useField<T>(path: string) {
  const { draft, edit, problems, focus } = useEditor();
  return {
    value: getAt(draft, path) as T | undefined,
    problem: problems.get(path),
    set: (value: T | undefined, alone?: boolean) => edit(path, value, alone),
    onFocus: () => focus(path),
  };
}

export const fieldId = (path: string) => `field:${path}`;
