// Pictures you take are kept on the device, in IndexedDB. Nothing is uploaded.

export interface Shot { id: number; at: number; blob: Blob; thumb: Blob; what: string[]; caption: string }
/** Oldest pictures make room after this many, except those in the field guide. */
export const ALBUM_MAX = 240;

let db: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  return (db ??= new Promise((res, rej) => {
    const q = indexedDB.open('moodgarden', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('shots', { keyPath: 'id', autoIncrement: true });
    q.onsuccess = () => res(q.result);
    q.onerror = () => {
      db = null;
      rej(q.error);
    };
  }));
}
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await open();
  return new Promise((res, rej) => {
    const t = d.transaction('shots', mode), q = f(t.objectStore('shots'));
    t.oncomplete = () => res(q.result);
    t.onabort = t.onerror = () => rej(t.error ?? q.error);
  });
}

async function shrink(blob: Blob, px: number): Promise<Blob> {
  const im = await createImageBitmap(blob);
  const k = px / Math.min(im.width, im.height), c = document.createElement('canvas');
  c.width = c.height = px;
  c.getContext('2d')!.drawImage(im, (px - im.width * k) / 2, (px - im.height * k) / 2, im.width * k, im.height * k);
  im.close();
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('no thumbnail'))), 'image/jpeg', 0.82));
}

export async function addShot(blob: Blob, what: string[], caption: string, keep: Set<number>): Promise<number> {
  const id = (await run('readwrite', (s) => s.add({ at: Date.now(), blob, thumb: blob, what, caption }) as IDBRequest<IDBValidKey>)) as number;
  try {
    const thumb = await shrink(blob, 320);
    await run('readwrite', (s) => s.put({ id, at: Date.now(), blob, thumb, what, caption }));
  } catch {
    /* the full picture stands in for its thumbnail */
  }
  const ids = (await run('readonly', (s) => s.getAllKeys())) as number[];
  let over = ids.length - ALBUM_MAX;
  for (const q of ids) if (over > 0 && !keep.has(q) && q !== id) {
    await dropShot(q);
    over--;
  }
  return id;
}
export const allShots = () => run<Shot[]>('readonly', (s) => s.getAll()).then((l) => l.reverse());
export const getShot = (id: number) => run<Shot | undefined>('readonly', (s) => s.get(id));
export const dropShot = (id: number) => run('readwrite', (s) => s.delete(id));
export const clearShots = () => run('readwrite', (s) => s.clear()).catch(() => undefined);
