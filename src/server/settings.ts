import 'server-only';

/** Everything the live editor needs from the environment. `.env.example` explains each one. */

export interface SignInSettings {
  secret: string;
  clientId: string;
  clientSecret: string;
  /** The numeric GitHub ID of the only person who may edit. */
  ownerId: string;
}

/** Returns null unless every setting is present and sound. The editor stays shut in that case. */
export function signInSettings(): SignInSettings | null {
  const { AUTH_SECRET, AUTH_GITHUB_ID, AUTH_GITHUB_SECRET, EDITOR_GITHUB_ID } = process.env;
  if (!AUTH_SECRET || AUTH_SECRET.length < 32 || !AUTH_GITHUB_ID || !AUTH_GITHUB_SECRET) return null;
  if (!/^[1-9]\d*$/.test(EDITOR_GITHUB_ID ?? '')) return null;
  return {
    secret: AUTH_SECRET,
    clientId: AUTH_GITHUB_ID,
    clientSecret: AUTH_GITHUB_SECRET,
    ownerId: EDITOR_GITHUB_ID!,
  };
}

export interface RepositorySettings {
  repository: string;
  branch: string;
  token: string;
}

export function repositorySettings(): RepositorySettings | null {
  const { GITHUB_REPOSITORY, GITHUB_CONTENT_TOKEN, GITHUB_BRANCH = 'main' } = process.env;
  if (!GITHUB_CONTENT_TOKEN || !/^[\w.-]+\/[\w.-]+$/.test(GITHUB_REPOSITORY ?? '')) return null;
  return { repository: GITHUB_REPOSITORY!, branch: GITHUB_BRANCH, token: GITHUB_CONTENT_TOKEN };
}

/** Tests run against a stand-in for GitHub. It can only ever be a server on the same computer. */
export function githubStandIn(): string | null {
  const address = process.env.GITHUB_STAND_IN;
  return address && /^http:\/\/127\.0\.0\.1:\d+$/.test(address) ? address : null;
}
