import { loadContent } from '@/server/content';
import { editorRoute } from '@/server/editor-route';
import { contentFile, fileVersion } from '@/server/version';

/** The version visitors get right now. The editor asks for this until its publish is live. */
export const GET = editorRoute(async () => ({ version: fileVersion(contentFile(await loadContent())) }));
