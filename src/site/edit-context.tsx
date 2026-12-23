'use client';

import { createContext, useContext } from 'react';

/** Only the editor's preview provides this. On the public site it is null and leaves no trace in the page. */
export interface EditMode {
  /** Uploaded files that are not published yet, by the path they will have. */
  files: Record<string, string>;
}

export const EditContext = createContext<EditMode | null>(null);

/** Tags an element with the content field it shows, so a click in the editor can open that field. */
export function useMark() {
  const editing = useContext(EditContext) !== null;
  return (field: string) => (editing ? { 'data-field': field } : {});
}

export function useFile() {
  const edit = useContext(EditContext);
  return (path: string) => edit?.files[path] ?? path;
}
