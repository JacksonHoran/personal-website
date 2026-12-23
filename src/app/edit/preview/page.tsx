import type { Metadata } from 'next';
import { forbidden, unauthorized } from 'next/navigation';
import { Preview } from '@/editor/Preview';
import { editorAccess } from '@/server/access';

export const metadata: Metadata = { title: 'Preview', robots: { index: false, follow: false } };

export default async function PreviewPage() {
  const access = await editorAccess();
  if (access === 'stranger') forbidden();
  if (access !== 'owner') unauthorized();
  return <Preview />;
}
