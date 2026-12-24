import 'server-only';
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

// Only the development server ever imports this file. Production builds drop it.
// Tests point the root at a scratch folder so they never touch the real content.
const root = () => path.resolve(process.env.LOCAL_CONTENT_ROOT || process.cwd());

export const readLocalSite = () => readFile(path.join(root(), 'content/site.json'), 'utf8');

/** Writes a file inside the project. Callers have already checked that the path is allowed. */
export async function writeLocalFile(relative: string, data: string | Uint8Array) {
  const file = path.join(root(), relative);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, data);
}

export const localFileExists = (relative: string) =>
  access(path.join(root(), relative)).then(
    () => true,
    () => false,
  );

/** Deletes a file inside the project, if it is there. */
export const deleteLocalFile = (relative: string) => rm(path.join(root(), relative), { force: true });
