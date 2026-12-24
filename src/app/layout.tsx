import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { loadContent } from '@/server/content';
import { siteUrl } from '@/server/site-url';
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

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffd05c' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${bodyItalic.variable}`}>
      <body>{children}</body>
    </html>
  );
}
