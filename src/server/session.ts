/** How long someone stays signed in to the editor. After that they sign in again, however busy they were. */
export const SESSION_SECONDS = 12 * 60 * 60;

/** The number is the only thing kept about a person. Names and emails can change hands. The number cannot. */
export const startSession = (githubId: string, now = Date.now()) => ({ githubId, signedInAt: now });

/**
 * Auth.js gives a session a new end date every time it is read, so without this a copied cookie could be kept
 * alive forever. The time of signing in never moves. Null ends the session.
 */
export function continueSession<T extends Record<string, unknown>>(token: T, now = Date.now()): T | null {
  const { signedInAt } = token;
  const isCurrent = typeof signedInAt === 'number' && now - signedInAt < SESSION_SECONDS * 1000;
  return isCurrent ? token : null;
}
