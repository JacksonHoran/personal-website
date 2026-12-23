import 'server-only';
import { readLocalSite, writeLocalFile } from './local-files';
import { ConflictError, PlainError } from './plain-error';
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
    const text = contentFile(content);
    await writeLocalFile('content/site.json', text);
    return fileVersion(text);
  },
  history: async () => [],
  async readOld() {
    throw new PlainError('History comes from GitHub, so it only works on the live site.', 404);
  },
};
