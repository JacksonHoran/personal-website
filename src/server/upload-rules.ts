import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { IMAGE_PATH, PDF_PATH } from '@/content/schema';
import { fingerprint } from '@/content/uploads';
import { PlainError } from './plain-error';

/** The first bytes of every file type the site accepts. A file name proves nothing. */
const TYPES: Record<string, (data: Buffer) => boolean> = {
  pdf: (d) => d.subarray(0, 5).equals(Buffer.from('%PDF-')),
  png: (d) => d.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')),
  jpg: (d) => d.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')),
  webp: (d) => d.toString('latin1', 0, 4) === 'RIFF' && d.toString('latin1', 8, 12) === 'WEBP',
};

/** Only files in the uploads folder can be written, under a name made from their own bytes. */
export const isUploadPath = (path: string) => IMAGE_PATH.test(path) || PDF_PATH.test(path);

export async function checkUpload(path: string, data: Uint8Array<ArrayBuffer>) {
  if (!isUploadPath(path)) throw new PlainError('Files can only be saved in the uploads folder.');
  const extension = path.split('.').pop()!;
  if (!TYPES[extension]?.(Buffer.from(data)))
    throw new PlainError(`This file is not a real ${extension.toUpperCase()} file.`, 415);
  if (!path.endsWith(`-${await fingerprint(data.buffer)}.${extension}`))
    throw new PlainError('This file was damaged on the way. Choose it again.');
}

/** A receipt proves that this server checked an upload, so publishing cannot be handed anything else. */
export function signReceipt(path: string, blob: string) {
  const secret = process.env.AUTH_SECRET || 'local editing has no secret and needs none';
  return createHmac('sha256', secret).update(`${path}\n${blob}`).digest('hex');
}

export function isReceipt(path: string, blob: string, receipt: string) {
  const expected = Buffer.from(signReceipt(path, blob));
  const given = Buffer.from(receipt);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
