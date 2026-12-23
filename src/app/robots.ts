import type { MetadataRoute } from 'next';
import { siteUrl } from '@/server/site-url';

// The editor is left out on purpose. It sends its own noindex header, and naming it here would only
// point people to it.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/' }, sitemap: new URL('/sitemap.xml', siteUrl()).href };
}
