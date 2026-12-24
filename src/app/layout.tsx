import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import { Analytics } from '@vercel/analytics/next';
import { loadContent } from '@/server/content';
import { siteUrl } from '@/server/site-url';
import { THEMES, THEME_COLORS, THEME_COOKIE, readTheme } from '@/site/theme-choice';
import { body, bodyItalic, display } from './fonts';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const { person, seo } = await loadContent();
  const images = [{ url: seo.shareImage ?? '/share-image', width: 1200, height: 630, alt: person.name }];
  return {
    metadataBase: siteUrl(),
    title: seo.title,
    description: seo.description,
    authors: [{ name: person.name }],
    openGraph: {
      type: 'website',
      siteName: person.name,
      title: seo.title,
      description: seo.description,
      images,
    },
    twitter: { card: 'summary_large_image', title: seo.title, description: seo.description, images },
  };
}

/** Day or night, if the visitor chose one. Without a choice, the styles follow their system. */
const chosenTheme = async () => readTheme((await cookies()).get(THEME_COOKIE)?.value);

export async function generateViewport(): Promise<Viewport> {
  const chosen = await chosenTheme();
  const themeColor = chosen
    ? THEME_COLORS[chosen]
    : THEMES.map((theme) => ({ media: `(prefers-color-scheme: ${theme})`, color: THEME_COLORS[theme] }));
  return { width: 'device-width', initialScale: 1, themeColor };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      data-theme={await chosenTheme()}
      className={`${display.variable} ${body.variable} ${bodyItalic.variable}`}
    >
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
