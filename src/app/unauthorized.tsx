import { Suspense } from 'react';
import { SignInProblem } from '@/editor/SignInProblem';
import { editorAccess } from '@/server/access';
import { signIn } from '@/server/auth';

/** Shown at /edit to anyone who is not signed in. */
export default async function Unauthorized() {
  if ((await editorAccess()) === 'not-set-up')
    return (
      <main className="notice">
        <h1>Editing is not set up</h1>
        <p>The guide in docs/owner-guide.md explains how to turn on sign-in.</p>
      </main>
    );
  const start = async () => {
    'use server';
    await signIn('github', { redirectTo: '/edit' });
  };
  return (
    <main className="notice">
      <h1>Edit this site</h1>
      <p>Only the owner of this site can get in.</p>
      <Suspense>
        <SignInProblem />
      </Suspense>
      <form className="notice-actions" action={start}>
        <button className="go">Sign in with GitHub</button>
      </form>
    </main>
  );
}
