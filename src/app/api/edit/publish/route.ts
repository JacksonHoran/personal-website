import { z } from 'zod';
import { siteSchema } from '@/content/schema';
import { editorRoute, readJson } from '@/server/editor-route';
import { PlainError } from '@/server/plain-error';
import { isReceipt, isUploadPath } from '@/server/upload-rules';

const bodySchema = z.strictObject({
  content: siteSchema,
  base: z.string().regex(/^[0-9a-f]{40}$/),
  uploads: z
    .array(
      z.strictObject({
        path: z.string().refine(isUploadPath, 'Files can only be saved in the uploads folder'),
        blob: z.string().max(100),
        receipt: z.string().max(100),
      }),
    )
    .max(30),
});

export const POST = editorRoute(async (store, request) => {
  const body = bodySchema.safeParse(await readJson(request));
  if (!body.success) {
    const { path, message } = body.error.issues[0]!;
    throw new PlainError(`This cannot be published. ${path.join('.')}: ${message}.`, 422);
  }
  const { content, base, uploads } = body.data;
  if (!uploads.every((u) => isReceipt(u.path, u.blob, u.receipt)))
    throw new PlainError('One of the files was not checked by this site. Choose it again.');
  return { version: await store.publish(content, base, uploads) };
});
