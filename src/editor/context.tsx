'use client';

import { createContext, useContext } from 'react';
import type { Letter } from '@/content/letter';
import type { SiteContent } from '@/content/schema';
import type { PreparedFile } from './prepare-file';
import { getField } from './state';

export interface EditorTools {
  draft: SiteContent;
  letter: Letter;
  /** Changes a field. A change that stands alone is its own step for undo. */
  edit(path: string, value: unknown, alone?: boolean): void;
  /** Changes a field from what it holds at that moment, for work that takes a while. */
  update(path: string, change: (value: unknown) => unknown): void;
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
  const { draft, letter, edit, update, problems, focus } = useEditor();
  return {
    value: getField({ draft, letter }, path) as T | undefined,
    problem: problems.get(path),
    set: (value: T | undefined, alone?: boolean) => edit(path, value, alone),
    /** Like `set`, for work that takes a while. The field may have changed or gone in the meantime. */
    update: (change: (value: T | undefined) => T | undefined) =>
      update(path, (value) => change(value as T | undefined)),
    onFocus: () => focus(path),
  };
}

export const fieldId = (path: string) => `field:${path}`;
