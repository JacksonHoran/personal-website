import 'server-only';
import { isLocalEditing } from './access';
import { PlainError } from './plain-error';
import type { ContentStore } from './store';

export async function openStore(): Promise<ContentStore> {
  if (process.env.NODE_ENV === 'development' && (await isLocalEditing()))
    return (await import('./local-store')).localStore;
  throw new PlainError('Publishing is not set up yet.', 503);
}
