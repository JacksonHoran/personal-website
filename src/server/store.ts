import 'server-only';
import type { SiteContent } from '@/content/schema';
import type { Published } from '@/editor/state';

export interface StoredUpload {
  /** The public address, such as /uploads/photo-1a2b3c.webp. */
  path: string;
  /** How the store finds the file again when it publishes. */
  blob: string;
}

export interface HistoryEntry {
  id: string;
  date: string;
  message: string;
}

/** Where the content lives: a GitHub repository on the live site, or this computer's disk in development. */
export interface ContentStore {
  read(): Promise<Published>;
  upload(path: string, data: Uint8Array): Promise<StoredUpload>;
  /**
   * Saves everything at once. Throws a ConflictError if `base` is no longer the current version. Uploads that
   * the site no longer uses are deleted, because anyone who knows the address could still open them.
   */
  publish(content: SiteContent, base: string, uploads: StoredUpload[]): Promise<string>;
  history(): Promise<HistoryEntry[]>;
  readOld(id: string): Promise<Published>;
}
