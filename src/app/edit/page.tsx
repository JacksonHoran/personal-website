import type { Metadata } from 'next';
import { forbidden, unauthorized } from 'next/navigation';
import { Editor } from '@/editor/Editor';
import { editorAccess, isLocalEditing } from '@/server/access';
import { signOut } from '@/server/auth';
import { openStore } from '@/server/open-store';
import { PlainError } from '@/server/plain-error';

export const metadata: Metadata = { title: 'Edit the site', robots: { index: false, follow: false } };

export default async function EditPage() {
  const access = await editorAccess();
  if (access === 'stranger') forbidden();
  if (access !== 'owner') unauthorized();
  const published = await openStore()
    .then((store) => store.read())
    .catch((error: unknown) => {
      if (error instanceof PlainError) return error.message;
      throw error;
    });
  if (typeof published === 'string')
    return (
      <main className="notice">
        <h1>The editor cannot open</h1>
        <p>{published}</p>
      </main>
    );
  const local = await isLocalEditing();
  const leave = async () => {
    'use server';
    await signOut({ redirectTo: '/edit' });
  };
  return <Editor initial={published} local={local} signOut={local ? undefined : leave} />;
}
