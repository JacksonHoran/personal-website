import 'server-only';
import NextAuth from 'next-auth';
import GitHub from 'next-auth/providers/github';
import { githubStandIn, signInSettings } from './settings';

declare module 'next-auth' {
  interface Session {
    githubId?: string;
  }
}

const TWELVE_HOURS = 12 * 60 * 60;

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
    session: { strategy: 'jwt', maxAge: TWELVE_HOURS },
    pages: { signIn: '/edit', error: '/edit' },
    callbacks: {
      // The number is the only thing kept. Names and emails can change hands. The number cannot.
      jwt: ({ token, account }) => (account ? { githubId: account.providerAccountId } : token),
      session: ({ session, token }) => ({
        expires: session.expires,
        githubId: typeof token.githubId === 'string' ? token.githubId : undefined,
      }),
    },
  };
});
