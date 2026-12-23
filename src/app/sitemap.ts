import type { MetadataRoute } from 'next';
import { siteUrl } from '@/server/site-url';

export default function sitemap(): MetadataRoute.Sitemap {
  const url = siteUrl();
  return ['/', '/resume'].map((path) => ({ url: new URL(path, url).href }));
}
