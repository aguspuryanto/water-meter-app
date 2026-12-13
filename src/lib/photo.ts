import { idbTx } from './idb'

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

// ---------- Photos waiting to be uploaded (IndexedDB, shared with the service worker) ----------

export const pendingPhotos = {
  /** Throws when the device refuses to store: callers must not report success. */
  put: (key: string, blob: Blob) => idbTx<IDBValidKey>('photos', 'readwrite', (s) => s.put(blob, key)),
  get: (key: string) => idbTx<Blob | undefined>('photos', 'readonly', (s) => s.get(key)),
  remove: (key: string) => idbTx<undefined>('photos', 'readwrite', (s) => s.delete(key)),
}
