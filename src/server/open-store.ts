import 'server-only';
import { isLocalEditing } from './access';
import { githubStore } from './github-store';
import { PlainError } from './plain-error';
import { repositorySettings } from './settings';
import type { ContentStore } from './store';

/** Picks where content is saved. Callers have already checked who is asking. */
export async function openStore(): Promise<ContentStore> {
  if (process.env.NODE_ENV === 'development' && (await isLocalEditing()))
    return (await import('./local-store')).localStore;
  const settings = repositorySettings();
  if (!settings)
    throw new PlainError(
      'Publishing is not set up. Add GITHUB_REPOSITORY and GITHUB_CONTENT_TOKEN, as docs/owner-guide.md explains.',
      503,
    );
  return githubStore(settings);
}
