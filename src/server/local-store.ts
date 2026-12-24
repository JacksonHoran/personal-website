import 'server-only';
import { uploadsOnlyIn, usedUploads } from '@/content/uploads';
import { deleteLocalFile, localFileExists, readLocalSite, writeLocalFile } from './local-files';
import { ConflictError, MissingFileError, PlainError } from './plain-error';
import type { ContentStore } from './store';
import { contentFile, fileVersion, parseContentFile } from './version';

/** Saves straight to the files on this computer. Only the development server can reach this code. */
export const localStore: ContentStore = {
  read: async () => parseContentFile(await readLocalSite()),
  async upload(path, data) {
    await writeLocalFile(`public${path}`, data);
    return { path, blob: 'on-disk' };
  },
  async publish(content, base) {
    const current = await this.read();
    if (current.version !== base) throw new ConflictError(current);
    for (const path of usedUploads(content))
      if (!(await localFileExists(`public${path}`))) throw new MissingFileError(path);
    const text = contentFile(content);
    await writeLocalFile('content/site.json', text);
    for (const path of uploadsOnlyIn(current.content, content)) await deleteLocalFile(`public${path}`);
    return fileVersion(text);
  },
  history: async () => [],
  async readOld() {
    throw new PlainError('History comes from GitHub, so it only works on the live site.', 404);
  },
};
