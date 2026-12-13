import { photoApi, readingApi } from '../services/api'
import { photoPath } from './photo'
import type { MeterReading } from '../types'

type Row = Pick<MeterReading, 'warga_id' | 'bulan' | 'tahun' | 'meteran'>

/**
 * Upload the photo (if any), then write the reading. The reading row only
 * references the photo once the upload succeeded; a failed write removes the orphan upload.
 */
export async function sendReading(row: Row, photo?: Blob, oldPhotoPath?: string | null): Promise<MeterReading> {
  const foto_path = photo ? await photoApi.upload(photoPath(row), photo) : undefined
  let saved: MeterReading
  try {
    saved = await readingApi.upsert({ ...row, ...(foto_path ? { foto_path } : {}) })
  } catch (e) {
    if (foto_path) photoApi.remove(foto_path).catch(() => {})
    throw e
  }
  // The replaced photo is no longer referenced; clean it up (best effort).
  if (foto_path && oldPhotoPath && oldPhotoPath !== foto_path) photoApi.remove(oldPhotoPath).catch(() => {})
  return saved
}
