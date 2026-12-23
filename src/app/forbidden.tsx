import { signOut } from '@/server/auth';

/** Shown at /edit to anyone who signed in with a different GitHub account. */
export default function Forbidden() {
  const leave = async () => {
    'use server';
    await signOut({ redirectTo: '/edit' });
  };
  return (
    <main className="notice">
      <h1>You do not have access</h1>
      <p>Only the owner of this site can edit it.</p>
      <form className="notice-actions" action={leave}>
        <button>Sign out</button>
      </form>
    </main>
  );
}
