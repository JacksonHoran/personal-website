import 'server-only';
import { findChanges, fieldLabel } from '@/content/changes';
import { siteSchema, type SiteContent } from '@/content/schema';
import { uploadsOnlyIn, usedUploads } from '@/content/uploads';
import type { Published } from '@/editor/state';
import { ConflictError, MissingFileError, PlainError } from './plain-error';
import { githubStandIn, type RepositorySettings } from './settings';
import type { ContentStore, HistoryEntry, StoredUpload } from './store';
import { contentFile, fileVersion, parseContentFile } from './version';

const CONTENT = 'content/site.json';
const HISTORY_LENGTH = 20;
const PATIENCE_MS = 20_000;

/** Reads and saves content as commits in one GitHub repository. The token never leaves the server. */
export function githubStore({ repository, branch, token }: RepositorySettings): ContentStore {
  const standIn = githubStandIn();
  const base = `${standIn ? `${standIn}/api/v3` : 'https://api.github.com'}/repos/${repository}`;

  async function ask<T>(path: string, body?: unknown, method = body ? 'POST' : 'GET'): Promise<T> {
    const response = await fetch(`${base}/${path}`, {
      method,
      cache: 'no-store',
      signal: AbortSignal.timeout(PATIENCE_MS),
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${token}`,
        'user-agent': 'site-editor',
        'x-github-api-version': '2022-11-28',
      },
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => {
      throw new PlainError('GitHub did not answer. Try again in a minute.', 502);
    });
    if (response.ok) return (await response.json()) as T;
    throw new GitHubError(response.status, path);
  }

  const headCommit = async () =>
    (await ask<{ object: { sha: string } }>(`git/ref/heads/${encodeURIComponent(branch)}`)).object.sha;

  async function readAt(ref: string): Promise<Published> {
    const file = await ask<{ content: string }>(`contents/${CONTENT}?ref=${ref}`);
    return parseContentFile(Buffer.from(file.content, 'base64').toString('utf8'));
  }

  async function storedUploads(commit: string) {
    const files = await ask<{ name: string }[]>(`contents/public/uploads?ref=${commit}`).catch((error) => {
      if (error instanceof GitHubError && error.answer === 404) return [];
      throw error;
    });
    return new Set(files.map((file) => `/uploads/${file.name}`));
  }

  /** Checks that every file the content points to is there, and finds the ones this publish leaves unused. */
  async function sortUploads(from: SiteContent, to: SiteContent, uploads: StoredUpload[], commit: string) {
    const arriving = new Set(uploads.map((u) => u.path));
    const expected = usedUploads(to).filter((path) => !arriving.has(path));
    const dropped = uploadsOnlyIn(from, to);
    if (!expected.length && !dropped.length) return [];
    const stored = await storedUploads(commit);
    const missing = expected.find((path) => !stored.has(path));
    if (missing) throw new MissingFileError(missing);
    // GitHub refuses to delete a file that is not there.
    return dropped.filter((path) => stored.has(path));
  }

  async function publish(content: SiteContent, baseVersion: string, uploads: StoredUpload[]) {
    const text = contentFile(content);
    // Something else can reach the branch between reading and saving. Then the whole check runs again.
    for (let attempt = 0; attempt < 3; attempt++) {
      const parent = await headCommit();
      const current = await readAt(parent);
      if (current.version !== baseVersion) throw new ConflictError(current);
      const unused = await sortUploads(current.content, content, uploads, parent);
      const { tree } = await ask<{ tree: { sha: string } }>(`git/commits/${parent}`);
      const file = (path: string) => ({ path, mode: '100644', type: 'blob' });
      const newTree = await ask<{ sha: string }>('git/trees', {
        base_tree: tree.sha,
        tree: [
          { ...file(CONTENT), content: text },
          ...uploads.map((u) => ({ ...file(`public${u.path}`), sha: u.blob })),
          // Without a blob, GitHub deletes the file.
          ...unused.map((path) => ({ ...file(`public${path}`), sha: null })),
        ],
      });
      const commit = await ask<{ sha: string }>('git/commits', {
        message: describe(current.content, content),
        tree: newTree.sha,
        parents: [parent],
      });
      try {
        await ask(`git/refs/heads/${encodeURIComponent(branch)}`, { sha: commit.sha, force: false }, 'PATCH');
        return fileVersion(text);
      } catch (error) {
        if (!(error instanceof GitHubError && error.answer === 422)) throw error;
      }
    }
    throw new PlainError('The repository is changing too quickly. Try again in a minute.', 503);
  }

  return {
    read: async () => readAt(await headCommit()),
    readOld: (id) => readAt(id),
    publish,
    async upload(path, data) {
      const content = Buffer.from(data).toString('base64');
      const { sha } = await ask<{ sha: string }>('git/blobs', { content, encoding: 'base64' });
      return { path, blob: sha };
    },
    async history() {
      const query = `sha=${encodeURIComponent(branch)}&path=${CONTENT}&per_page=${HISTORY_LENGTH}`;
      const commits = await ask<{ sha: string; commit: { message: string; committer: { date: string } } }[]>(
        `commits?${query}`,
      );
      return commits.map(({ sha, commit }): HistoryEntry => ({
        id: sha,
        date: commit.committer.date,
        message: commit.message.split('\n')[0]!,
      }));
    },
  };
}

/** A commit message that says what changed, for the history list. */
function describe(before: SiteContent, after: SiteContent) {
  const labels = findChanges(before, siteSchema.parse(after)).map(({ path }) => fieldLabel(path, after));
  const [first = 'No text changes', ...rest] = labels;
  const title = rest.length ? `${first} and ${rest.length} more` : first;
  return [`Edit site: ${title}`, ...(rest.length ? ['', ...labels] : [])].join('\n');
}

/** Turns GitHub's answer into something to act on. */
class GitHubError extends PlainError {
  constructor(
    readonly answer: number,
    path: string,
  ) {
    super(
      answer === 401
        ? 'GitHub did not accept the access token. It has probably expired. The guide in docs/owner-guide.md explains how to replace it.'
        : answer === 403 || answer === 404
          ? 'GitHub refused. Check that the access token covers this repository and may write contents.'
          : answer === 429 || answer >= 500
            ? 'GitHub is having trouble right now. Try again in a few minutes.'
            : 'GitHub could not save this. Try again in a minute.',
      502,
    );
    console.error(`GitHub answered ${answer} to ${path}`);
  }
}
