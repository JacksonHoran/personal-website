import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { publicContent } from '@/content/view';
import { loadContent } from '@/server/content';
import { ResumeBody } from '@/site/Resume';

export async function generateMetadata(): Promise<Metadata> {
  const { person, ui } = await loadContent();
  return { title: `${person.name} | ${ui.resume}`, alternates: { canonical: '/resume' } };
}

export default async function ResumePage() {
  // Reading the request keeps this page dynamic, so its scripts carry a fresh nonce.
  await headers();
  const content = publicContent(await loadContent());
  return (
    <main className="resume-page">
      <nav className="resume-actions">
        <Link className="btn" href="/" prefetch={false}>
          {content.ui.backToRide}
        </Link>
        {content.resume.pdf && (
          <a className="btn dark" href={content.resume.pdf} download>
            {content.ui.downloadPdf}
          </a>
        )}
      </nav>
      <ResumeBody content={content} />
    </main>
  );
}
