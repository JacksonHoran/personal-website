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

export const forgetFiles = (paths: string[]) =>
  withStore('readwrite', (s) => paths.forEach((path) => s.delete(path)));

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
