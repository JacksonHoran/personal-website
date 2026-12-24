import 'server-only';
import NextAuth from 'next-auth';
import GitHub from 'next-auth/providers/github';
import { SESSION_SECONDS, continueSession, startSession } from './session';
import { githubStandIn, signInSettings } from './settings';

declare module 'next-auth' {
  interface Session {
    githubId?: string;
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth(() => {
  const settings = signInSettings();
  const standIn = githubStandIn();
  return {
    secret: settings?.secret,
    providers: [
      GitHub({
        clientId: settings?.clientId,
        clientSecret: settings?.clientSecret,
        // No scope means GitHub shares the public profile and nothing else.
        authorization: { params: { scope: '' } },
        profile: ({ id }) => ({ id: String(id) }),
        ...(standIn && { enterprise: { baseUrl: standIn } }),
      }),
    ],
    session: { strategy: 'jwt', maxAge: SESSION_SECONDS },
    pages: { signIn: '/edit', error: '/edit' },
    callbacks: {
      jwt: ({ token, account }) =>
        account ? startSession(account.providerAccountId) : continueSession(token),
      session: ({ session, token }) => ({
        expires: session.expires,
        githubId: typeof token.githubId === 'string' ? token.githubId : undefined,
      }),
    },
  };
});
