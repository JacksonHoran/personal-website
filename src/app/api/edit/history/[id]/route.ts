import { editorRoute } from '@/server/editor-route';
import { PlainError } from '@/server/plain-error';

/** The content as it was at one publish. */
export const GET = editorRoute(async (store, _, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!/^[0-9a-f]{40}$/.test(id)) throw new PlainError('There is no such version.', 404);
  return store.readOld(id);
});
