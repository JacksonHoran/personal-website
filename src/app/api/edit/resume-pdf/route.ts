import { siteSchema } from '@/content/schema';
import { editorRoute, readJson } from '@/server/editor-route';
import { PlainError } from '@/server/plain-error';
import { resumeResponse } from '@/server/resume-pdf';

const resumeSchema = siteSchema.pick({ person: true, ui: true, resume: true });

/** Makes a PDF of a draft. Nothing is saved. */
export const POST = editorRoute(async (_store, request) => {
  const content = resumeSchema.safeParse(await readJson(request));
  if (!content.success) {
    const { path, message } = content.error.issues[0]!;
    throw new PlainError(`The PDF cannot be made yet. ${path.join('.')}: ${message}.`, 422);
  }
  return resumeResponse(content.data);
});
