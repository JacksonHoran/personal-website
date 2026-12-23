import 'server-only';

/** The public address of the site, used in the sitemap, share links and structured data. */
export function siteUrl() {
  const { SITE_URL, VERCEL_PROJECT_PRODUCTION_URL } = process.env;
  if (SITE_URL) return new URL(SITE_URL);
  if (VERCEL_PROJECT_PRODUCTION_URL) return new URL(`https://${VERCEL_PROJECT_PRODUCTION_URL}`);
  return new URL('http://localhost:3000');
}
