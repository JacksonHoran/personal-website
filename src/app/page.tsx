import { headers } from 'next/headers';
import type { Metadata } from 'next';
import { publicContent } from '@/content/view';
import { loadContent } from '@/server/content';
import { siteUrl } from '@/server/site-url';
import { Site } from '@/site/Site';

export const metadata: Metadata = { alternates: { canonical: '/' } };

export default async function Home() {
  const nonce = (await headers()).get('x-nonce') ?? undefined;
  const content = publicContent(await loadContent());
  const { person } = content;
  const structured = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: person.name,
    description: person.tagline,
    url: siteUrl().href,
    email: `mailto:${person.email}`,
    sameAs: [person.linkedin, person.github].filter(Boolean),
  };
  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        // The escape keeps any text in the content from closing this tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structured).replaceAll('<', '\\u003c') }}
      />
      <Site content={content} />
    </>
  );
}
