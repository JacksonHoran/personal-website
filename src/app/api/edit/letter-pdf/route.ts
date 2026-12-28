import { z } from 'zod';
import { letterSchema } from '@/content/letter';
import { siteSchema } from '@/content/schema';
import { editorRoute, readJson } from '@/server/editor-route';
import { letterResponse } from '@/server/letter-pdf';
import { PlainError } from '@/server/plain-error';

const letterContent = z.strictObject({ person: siteSchema.shape.person, letter: letterSchema });

/** Makes a PDF of the cover letter. Nothing is saved. */
export const POST = editorRoute(async (_store, request) => {
  const content = letterContent.safeParse(await readJson(request));
  if (!content.success) {
    const { path, message } = content.error.issues[0]!;
    throw new PlainError(`The PDF cannot be made yet. ${path.join('.')}: ${message}.`, 422);
  }
  return letterResponse(content.data);
});
