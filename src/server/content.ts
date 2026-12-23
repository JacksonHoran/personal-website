import 'server-only';
import bundled from '@content/site.json';
import { siteSchema, type SiteContent } from '@/content/schema';

/**
 * The published content. It is built into the site, so a bad file fails the build and never reaches a visitor.
 * In development it is read from disk on every request, so local edits show up at once.
 */
export async function loadContent(): Promise<SiteContent> {
  if (process.env.NODE_ENV === 'development') {
    const { readLocalSite } = await import('./local-files');
    return siteSchema.parse(JSON.parse(await readLocalSite()));
  }
  return siteSchema.parse(bundled);
}
