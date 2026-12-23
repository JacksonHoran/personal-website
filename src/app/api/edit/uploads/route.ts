import { MAX_UPLOAD_BYTES } from '@/content/uploads';
import { editorRoute, readBody } from '@/server/editor-route';
import { checkUpload, signReceipt } from '@/server/upload-rules';

/** Stores one file. It only becomes part of the site when the next publish includes its receipt. */
export const POST = editorRoute(async (store, request) => {
  const path = new URL(request.url).searchParams.get('path') ?? '';
  const data = await readBody(request, MAX_UPLOAD_BYTES);
  await checkUpload(path, data);
  const upload = await store.upload(path, data);
  return { ...upload, receipt: signReceipt(upload.path, upload.blob) };
});
