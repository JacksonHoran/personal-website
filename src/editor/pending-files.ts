/** Files chosen in the editor that are not published yet. They stay in this browser until then. */

const STORE = 'files';

function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('site-editor', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore(mode: IDBTransactionMode, work: (store: IDBObjectStore) => void) {
  const db = await open();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      transaction.oncomplete = () => resolve();
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
      work(transaction.objectStore(STORE));
    });
  } finally {
    db.close();
  }
}

export const keepFile = (path: string, file: Blob) => withStore('readwrite', (s) => void s.put(file, path));

/**
 * Deletes every file except the ones a draft still needs. Otherwise a file that was dropped, perhaps because it
 * has a phone number in it, would stay in this browser for whoever uses it next. A needed file that is not there
 * is put back, because undo can bring back a file that was dropped.
 */
export const keepOnly = (needed: string[], files: ReadonlyMap<string, { file: Blob }> = new Map()) =>
  withStore('readwrite', (store) => {
    const request = store.getAllKeys();
    request.onsuccess = () => {
      const stored = new Set(request.result.map(String));
      for (const path of stored) if (!needed.includes(path)) store.delete(path);
      for (const path of needed) {
        const kept = files.get(path);
        if (kept && !stored.has(path)) store.put(kept.file, path);
      }
    };
  });

export async function keptFiles(): Promise<Map<string, Blob>> {
  const files = new Map<string, Blob>();
  await withStore('readonly', (store) => {
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      files.set(String(cursor.key), cursor.value as Blob);
      cursor.continue();
    };
  });
  return files;
}
