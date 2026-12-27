import type { Letter } from '@/content/letter';
import type { SiteContent } from '@/content/schema';
import type { HistoryEntry, StoredUpload } from '@/server/store';
import type { Published } from './state';

/** Every request the editor makes. Failures come back as sentences that can be shown as they are. */

export class EditorError extends Error {
  constructor(
    message: string,
    /** What is on the site now, when it changed somewhere else in the meantime. */
    readonly current?: Published,
  ) {
    super(message);
  }
}

async function ask(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(`/api/edit/${path}`, init).catch(() => {
    throw new EditorError('The site cannot be reached. Check your internet connection and try again.');
  });
  if (response.ok) return response;
  const { error, current } = (await response.json().catch(() => ({}))) as {
    error?: string;
    current?: Published;
  };
  throw new EditorError(error ?? 'Something went wrong on the site. Try again in a minute.', current);
}

const call = async <T>(path: string, init?: RequestInit) =>
  (await (await ask(path, init)).json().catch(() => ({}))) as T;

const asJson = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

type Receipt = StoredUpload & { receipt: string };

export const uploadFile = (path: string, file: Blob) =>
  call<Receipt>(`uploads?path=${encodeURIComponent(path)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/octet-stream' },
    body: file,
  });

export const publish = (content: SiteContent, base: string, uploads: Receipt[]) =>
  call<{ version: string }>('publish', asJson({ content, base, uploads }));

/** Makes a PDF of the draft, without publishing it. */
export const makeResumePdf = async ({ person, ui, resume }: SiteContent) =>
  (await ask('resume-pdf', asJson({ person, ui, resume }))).blob();

/** Makes a PDF of the cover letter. This is the only request that has the letter in it, and nothing keeps it. */
export const makeLetterPdf = async ({ person, letter }: Pick<SiteContent, 'person'> & { letter: Letter }) =>
  (await ask('letter-pdf', asJson({ person, letter }))).blob();

export const readHistory = () => call<HistoryEntry[]>('history');
export const readOldVersion = (id: string) => call<Published>(`history/${id}`);

const ASK_EVERY_MS = 4000;
const GIVE_UP_AFTER_MS = 6 * 60 * 1000;

/** Waits until visitors get this version. Returns false when that takes unusually long. */
export async function waitUntilLive(version: string, signal: AbortSignal) {
  const start = Date.now();
  while (Date.now() - start < GIVE_UP_AFTER_MS && !signal.aborted) {
    // The site may be out of reach for a moment while the new version takes over.
    const live = await call<{ version: string }>('live').catch(() => null);
    if (live?.version === version) return true;
    await new Promise((resolve) => setTimeout(resolve, ASK_EVERY_MS));
  }
  return false;
}
