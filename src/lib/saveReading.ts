import { photoApi, readingApi } from '../services/api'
import { photoPath } from './photo'
import type { MeterReading } from '../types'

type Row = Pick<MeterReading, 'warga_id' | 'bulan' | 'tahun' | 'meteran'>
export type ExistingRow = Pick<MeterReading, 'meteran'> & Partial<Pick<MeterReading, 'foto_path' | 'dicek_at'>>

/**
 * Upload the photo (if any), then write the reading. The reading row only
 * references the photo once the upload succeeded; a failed write removes the orphan upload.
 * A "sudah dicek" mark is cleared when the number changes, so the new value gets checked again.
 */
export async function sendReading(row: Row, photo?: Blob, existing?: ExistingRow | null): Promise<MeterReading> {
  const foto_path = photo ? await photoApi.upload(photoPath(row), photo) : undefined
  const resetCheck = existing?.dicek_at && existing.meteran !== row.meteran
  let saved: MeterReading
  try {
    saved = await readingApi.upsert({
      ...row,
      ...(foto_path ? { foto_path } : {}),
      ...(resetCheck ? { dicek_at: null, dicek_oleh: null, catatan_cek: null } : {}),
    })
  } catch (e) {
    if (foto_path) photoApi.remove(foto_path).catch(() => {})
    throw e
  }
  // The replaced photo is no longer referenced; clean it up (best effort).
  const old = existing?.foto_path
  if (foto_path && old && old !== foto_path) photoApi.remove(old).catch(() => {})
  return saved
}
