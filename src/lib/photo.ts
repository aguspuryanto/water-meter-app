/**
 * Meter photos: compressed on the phone before upload, and kept in IndexedDB
 * while offline (localStorage is too small for images).
 */

const MAX_SIDE = 1280
const QUALITY = 0.72

/** Resize and re-encode as JPEG (~150–250 KB). Respects EXIF orientation. */
export async function compressImage(file: Blob): Promise<Blob> {
  let source: ImageBitmap | HTMLImageElement
  try {
    source = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    source = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('File bukan gambar yang valid.'))
      img.src = URL.createObjectURL(file)
    })
  }
  const w = source.width
  const h = source.height
  const scale = Math.min(1, MAX_SIDE / Math.max(w, h))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Browser tidak dapat memproses gambar.')
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  if ('close' in source) source.close()
  else URL.revokeObjectURL(source.src)
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', QUALITY))
  if (!blob) throw new Error('Gagal memproses foto.')
  return blob
}

export const PHOTO_BUCKET = 'meter-photos'

/** Unique name per upload so a replaced photo is never served from cache. */
export const photoPath = (r: { warga_id: string; tahun: number; bulan: number }) =>
  `${r.tahun}/${String(r.bulan).padStart(2, '0')}/${r.warga_id}-${Date.now()}.jpg`

// ---------- IndexedDB store for photos waiting to be uploaded ----------

const DB_NAME = 'wm-photos'
const STORE = 'photos'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Penyimpanan perangkat tidak tersedia.'))
  })
}

async function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const t = db.transaction(STORE, mode)
      const req = run(t.objectStore(STORE))
      t.oncomplete = () => resolve(req.result as T)
      t.onerror = () => reject(t.error ?? new Error('Gagal menyimpan foto di perangkat.'))
      t.onabort = () => reject(t.error ?? new Error('Gagal menyimpan foto di perangkat.'))
    })
  } finally {
    db.close()
  }
}

export const pendingPhotos = {
  /** Throws when the device refuses to store: callers must not report success. */
  put: (key: string, blob: Blob) => tx<IDBValidKey>('readwrite', (s) => s.put(blob, key)),
  get: (key: string) => tx<Blob | undefined>('readonly', (s) => s.get(key)),
  remove: (key: string) => tx<undefined>('readwrite', (s) => s.delete(key)),
}
