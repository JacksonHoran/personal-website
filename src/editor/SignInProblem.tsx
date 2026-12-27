'use client';

import { useSearchParams } from 'next/navigation';

export function SignInProblem() {
  const error = useSearchParams().get('error');
  if (!error) return null;
  return (
    <p role="alert">
      {error === 'Configuration'
        ? 'GitHub sign-in is not set up correctly. Check the client ID, the client secret and the callback address, as docs/owner-guide.md explains.'
        : 'Signing in did not work. Try again.'}
    </p>
  );
}
