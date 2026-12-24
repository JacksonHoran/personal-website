import { loadContent } from '@/server/content';
import { resumeResponse } from '@/server/resume-pdf';

/** The published résumé as a PDF. It is made once, while the site is being built. */
export const dynamic = 'force-static';

export const GET = async () => resumeResponse(await loadContent());
