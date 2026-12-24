import type { SiteContent } from './schema';

/** Vercel refuses requests above 4.5 MB, so uploads stop a little below that. */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_UPLOAD_TEXT = '4 MB';

/** An uploaded file is named after itself and its own bytes, so two files never share an address. */
export async function uploadPath(name: string, extension: string, data: ArrayBuffer) {
  const slug = name
    .replace(/\.[^.]*$/, '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  return `/uploads/${slug || 'file'}-${await fingerprint(data)}.${extension}`;
}

export async function fingerprint(data: ArrayBuffer) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return Array.from(digest.slice(0, 5), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Every uploaded file the content points to. */
export function usedUploads(content: SiteContent): string[] {
  const images = content.stops.map((stop) => stop.card?.image?.src);
  const all = [...images, content.seo.shareImage, content.resume.pdf];
  return [...new Set(all.filter((path) => path !== undefined))];
}

/** The uploaded files that one version points to and another does not. */
export function uploadsOnlyIn(content: SiteContent, other: SiteContent): string[] {
  const elsewhere = new Set(usedUploads(other));
  return usedUploads(content).filter((path) => !elsewhere.has(path));
}
