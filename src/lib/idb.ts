/**
 * Shared IndexedDB database, also opened by the service worker (public/sw.js).
 * Keep DB_NAME, DB_VERSION and STORES in sync with sw.js.
 *   photos: photo blobs waiting for upload (key = queue key)
 *   queue:  mirror of the offline reading queue, for Background Sync
 *   meta:   'auth' → { access_token, expires_at } for Background Sync
 */
export const DB_NAME = 'wm-photos'
export const DB_VERSION = 2
const STORES = ['photos', 'queue', 'meta'] as const
export type StoreName = (typeof STORES)[number]

export function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Penyimpanan perangkat tidak tersedia.'))
  })
}

export async function idbTx<T>(store: StoreName, mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest | void): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const t = db.transaction(store, mode)
      const req = run(t.objectStore(store))
      t.oncomplete = () => resolve((req ? req.result : undefined) as T)
      t.onerror = () => reject(t.error ?? new Error('Gagal menyimpan di perangkat.'))
      t.onabort = () => reject(t.error ?? new Error('Gagal menyimpan di perangkat.'))
    })
  } finally {
    db.close()
  }
}
