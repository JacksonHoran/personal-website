import 'server-only';
import { editorAccess } from './access';
import { openStore } from './open-store';
import { ConflictError, PlainError } from './plain-error';
import type { ContentStore } from './store';

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

/** Wraps an editor endpoint. Nothing inside runs until the person and the request have been checked. */
export function editorRoute<Context>(
  handle: (store: ContentStore, request: Request, context: Context) => Promise<unknown>,
) {
  return async (request: Request, context: Context) => {
    try {
      const access = await editorAccess();
      if (access === 'stranger') return json({ error: 'You do not have access.' }, 403);
      if (access !== 'owner') return json({ error: 'Sign in again to continue.' }, 401);
      if (request.method !== 'GET' && !isFromThisSite(request))
        return json({ error: 'This request did not come from the editor.' }, 403);
      return json(await handle(await openStore(), request, context));
    } catch (error) {
      if (error instanceof ConflictError) return json({ error: error.message, current: error.current }, 409);
      if (error instanceof PlainError) return json({ error: error.message }, error.status);
      console.error(error);
      return json({ error: 'Something went wrong on the site. Try again in a minute.' }, 500);
    }
  };
}

/** Browsers always say where a save came from. Another website cannot fake these headers. */
function isFromThisSite(request: Request) {
  const origin = request.headers.get('origin');
  const site = request.headers.get('sec-fetch-site');
  if (!origin || !URL.canParse(origin)) return false;
  return new URL(origin).host === request.headers.get('host') && (site === null || site === 'same-origin');
}

/** Reads a request body, and stops as soon as it is larger than allowed. */
export async function readBody(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const tooLarge = new PlainError('This is too large to save.', 413);
  if (Number(request.headers.get('content-length')) > limit) throw tooLarge;
  const parts: Uint8Array[] = [];
  let size = 0;
  if (request.body)
    for await (const part of request.body as unknown as AsyncIterable<Uint8Array>) {
      size += part.length;
      if (size > limit) throw tooLarge;
      parts.push(part);
    }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    body.set(part, offset);
    offset += part.length;
  }
  return body;
}
