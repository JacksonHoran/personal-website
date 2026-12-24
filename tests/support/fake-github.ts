import { createHash } from 'node:crypto';
import { createServer, type IncomingMessage, type Server } from 'node:http';

/**
 * A small stand-in for GitHub, for tests. It signs people in and keeps one repository in memory, with real
 * Git rules where they matter: a branch only moves forward, and every file has the mark Git would give it.
 */

export const TOKEN = 'test-content-token';
export const REPOSITORY = 'tester/site';
export const OWNER = { id: 1001, login: 'owner' };
export const STRANGER = { id: 2002, login: 'stranger' };

type Files = Record<string, string>;
interface Commit {
  sha: string;
  parent: string | null;
  tree: string;
  message: string;
  date: string;
}

const sha1 = (data: Buffer | string) => createHash('sha1').update(data).digest('hex');
export const gitMark = (data: Buffer) => sha1(Buffer.concat([Buffer.from(`blob ${data.length}\0`), data]));

export class FakeGitHub {
  readonly blobs = new Map<string, Buffer>();
  readonly trees = new Map<string, Files>();
  readonly commits = new Map<string, Commit>();
  head = '';
  /** Whoever signs in next. */
  user = OWNER;
  /** Makes requests fail, for testing what the editor says. */
  failWith: number | null = null;
  /** Runs once, just before the branch would move. */
  beforeMove: (() => void) | null = null;
  readonly log: string[] = [];
  private server: Server | null = null;

  constructor(content: string) {
    this.reset(content);
  }

  reset(content: string) {
    this.commits.clear();
    this.head = '';
    this.user = OWNER;
    this.failWith = null;
    this.beforeMove = null;
    this.log.length = 0;
    this.commitFiles({ 'content/site.json': content, 'README.md': 'Hello' }, 'First version');
  }

  /** Commits straight to the branch, the way someone working outside the editor would. */
  commitFiles(files: Record<string, string>, message: string) {
    const tree = { ...this.files() };
    for (const [path, text] of Object.entries(files)) tree[path] = this.addBlob(Buffer.from(text));
    this.head = this.addCommit(this.addTree(tree), this.head || null, message);
  }

  files(commit = this.head): Files {
    const found = this.commits.get(commit);
    return found ? this.trees.get(found.tree)! : {};
  }

  read(path: string, commit = this.head) {
    const mark = this.files(commit)[path];
    return mark === undefined ? null : this.blobs.get(mark)!;
  }

  private addBlob(data: Buffer) {
    const mark = gitMark(data);
    this.blobs.set(mark, data);
    return mark;
  }

  private addTree(files: Files) {
    const sha = sha1(JSON.stringify(Object.entries(files).sort()));
    this.trees.set(sha, files);
    return sha;
  }

  private addCommit(tree: string, parent: string | null, message: string) {
    const date = new Date(Date.UTC(2026, 0, 1, 12, this.commits.size)).toISOString();
    const sha = sha1(JSON.stringify([tree, parent, message, date]));
    this.commits.set(sha, { sha, parent, tree, message, date });
    return sha;
  }

  private history(from: string) {
    const list: Commit[] = [];
    for (let c = this.commits.get(from); c; c = c.parent ? this.commits.get(c.parent) : undefined)
      list.push(c);
    return list;
  }

  /** Answers one API request. */
  api(method: string, url: URL, body: Record<string, unknown>, token: string): [number, unknown] {
    if (token !== `Bearer ${TOKEN}`) return [401, { message: 'Bad credentials' }];
    if (this.failWith) return [this.failWith, { message: 'Failing on purpose' }];
    const prefix = `/repos/${REPOSITORY}/`;
    if (!url.pathname.startsWith(prefix)) return [404, { message: 'Not Found' }];
    const path = decodeURIComponent(url.pathname.slice(prefix.length));
    this.log.push(`${method} ${path}`);
    const ref = url.searchParams.get('ref') ?? this.head;

    if (method === 'GET' && path === 'git/ref/heads/main') return [200, { object: { sha: this.head } }];
    if (method === 'GET' && path === 'commits') {
      const wanted = url.searchParams.get('path')!;
      const touched = this.history(this.head).filter(
        (c) => this.files(c.sha)[wanted] !== (c.parent ? this.files(c.parent)[wanted] : undefined),
      );
      const page = touched.slice(0, Number(url.searchParams.get('per_page')));
      return [
        200,
        page.map((c) => ({ sha: c.sha, commit: { message: c.message, committer: { date: c.date } } })),
      ];
    }
    if (method === 'GET' && path.startsWith('git/commits/')) {
      const commit = this.commits.get(path.slice(12));
      return commit ? [200, { sha: commit.sha, tree: { sha: commit.tree } }] : [404, {}];
    }
    if (method === 'GET' && path.startsWith('contents/')) {
      if (!this.commits.has(ref)) return [404, { message: 'No commit found' }];
      const file = path.slice(9);
      const data = this.read(file, ref);
      if (data) return [200, { sha: gitMark(data), content: data.toString('base64') }];
      const inside = Object.keys(this.files(ref)).filter((p) => p.startsWith(`${file}/`));
      return inside.length ? [200, inside.map((p) => ({ name: p.split('/').pop() }))] : [404, {}];
    }
    if (method === 'POST' && path === 'git/blobs')
      return [201, { sha: this.addBlob(Buffer.from(String(body.content), 'base64')) }];
    if (method === 'POST' && path === 'git/trees') {
      const files = { ...this.trees.get(String(body.base_tree)) };
      for (const entry of body.tree as { path: string; content?: string; sha?: string | null }[]) {
        if (entry.sha === null) {
          if (!(entry.path in files)) return [422, { message: 'GitRPC::BadObjectState' }];
          delete files[entry.path];
          continue;
        }
        const mark = entry.content === undefined ? entry.sha! : this.addBlob(Buffer.from(entry.content));
        if (!this.blobs.has(mark)) return [422, { message: 'Unknown blob' }];
        files[entry.path] = mark;
      }
      return [201, { sha: this.addTree(files) }];
    }
    if (method === 'POST' && path === 'git/commits') {
      const [parent = null] = body.parents as string[];
      return [201, { sha: this.addCommit(String(body.tree), parent, String(body.message)) }];
    }
    if (method === 'PATCH' && path === 'git/refs/heads/main') {
      this.beforeMove?.();
      this.beforeMove = null;
      const next = String(body.sha);
      if (!this.history(next).some((c) => c.sha === this.head))
        return [422, { message: 'Update is not a fast forward' }];
      this.head = next;
      return [200, { object: { sha: next } }];
    }
    return [404, { message: 'Not Found' }];
  }

  /** Starts it as a server. Port 0 picks a free one. */
  async listen(port = 0) {
    this.server = createServer(async (request, response) => {
      const url = new URL(request.url!, 'http://127.0.0.1');
      const text = await readText(request);
      const send = (status: number, body: unknown, headers: Record<string, string> = {}) => {
        response.writeHead(status, { 'content-type': 'application/json', ...headers });
        response.end(JSON.stringify(body));
      };
      if (url.pathname === '/login/oauth/authorize') {
        const back = new URL(url.searchParams.get('redirect_uri')!);
        back.searchParams.set('code', 'one-time-code');
        const state = url.searchParams.get('state');
        if (state) back.searchParams.set('state', state);
        return send(302, {}, { location: back.href });
      }
      if (url.pathname === '/login/oauth/access_token')
        return send(200, { access_token: 'someone', token_type: 'bearer', scope: '' });
      if (url.pathname === '/api/v3/user')
        return send(200, { ...this.user, name: this.user.login, email: null, avatar_url: '' });
      if (url.pathname === '/control') {
        this.control(JSON.parse(text) as Control);
        return send(200, {
          head: this.head,
          content: this.read('content/site.json')!.toString(),
          files: Object.keys(this.files()),
          messages: this.history(this.head).map((c) => c.message),
        });
      }
      if (url.pathname.startsWith('/api/v3/')) {
        const inner = new URL(url.pathname.slice(7) + url.search, 'http://127.0.0.1');
        const body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
        return send(...this.api(request.method!, inner, body, request.headers.authorization ?? ''));
      }
      return send(404, {});
    });
    await new Promise<void>((resolve) => this.server!.listen(port, '127.0.0.1', resolve));
    const address = this.server.address();
    return `http://127.0.0.1:${typeof address === 'object' && address ? address.port : port}`;
  }

  close() {
    this.server?.close();
  }

  private control({ reset, user, failWith, edit }: Control) {
    if (reset) this.reset(reset);
    if (user) this.user = user === 'owner' ? OWNER : STRANGER;
    if (failWith !== undefined) this.failWith = failWith;
    if (edit) this.commitFiles({ 'content/site.json': edit }, 'Edited somewhere else');
  }
}

export interface Control {
  reset?: string;
  user?: 'owner' | 'stranger';
  failWith?: number | null;
  edit?: string;
}

async function readText(request: IncomingMessage) {
  const parts: Buffer[] = [];
  for await (const part of request) parts.push(part as Buffer);
  return Buffer.concat(parts).toString();
}
