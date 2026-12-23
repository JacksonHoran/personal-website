import 'server-only';
import { headers } from 'next/headers';
import { auth } from './auth';
import { signInSettings } from './settings';

export type Access = 'owner' | 'stranger' | 'signed-out' | 'not-set-up';

const THIS_COMPUTER = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/;

/**
 * True only for the development server, opened on the computer it runs on. A production build replaces
 * NODE_ENV while building, so everything behind this check is removed from it.
 */
export async function isLocalEditing(): Promise<boolean> {
  if (process.env.NODE_ENV !== 'development') return false;
  return THIS_COMPUTER.test((await headers()).get('host') ?? '');
}

/** Who is asking. Every editor page and every editor endpoint checks this on the server. */
export async function editorAccess(): Promise<Access> {
  if (await isLocalEditing()) return 'owner';
  const settings = signInSettings();
  if (!settings) return 'not-set-up';
  const session = await auth();
  if (!session?.githubId) return 'signed-out';
  return session.githubId === settings.ownerId ? 'owner' : 'stranger';
}
