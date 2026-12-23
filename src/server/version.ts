import 'server-only';
import { createHash } from 'node:crypto';
import { siteSchema, type SiteContent } from '@/content/schema';
import type { Published } from '@/editor/state';
import { PlainError } from './plain-error';

/** The one way content is written to a file. Equal content always gives an equal file. */
export const contentFile = (content: SiteContent) => `${JSON.stringify(content, null, 2)}\n`;

/** The mark Git gives a file. It changes whenever the file does. */
export const fileVersion = (text: string) => {
  const data = Buffer.from(text);
  return createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex');
};

/** Reads a stored content file and says in plain words when it is broken. */
export function parseContentFile(text: string): Published {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new PlainError('content/site.json is not valid JSON, so the editor cannot open it.', 500);
  }
  const result = siteSchema.safeParse(data);
  if (result.success) return { content: result.data, version: fileVersion(text) };
  const { path, message } = result.error.issues[0]!;
  throw new PlainError(`This version does not fit the editor. ${path.join('.')}: ${message}.`, 422);
}
