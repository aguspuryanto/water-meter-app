import { readingApi } from '../services/api'
import { errorMessage, isNetworkError } from './errors'
import { readingQueue, type QueuedReading } from './offlineQueue'
import { pendingPhotos } from './photo'
import { sendReading } from './saveReading'

export interface SyncResult {
  synced: number
  conflicts: number
  /** Items still waiting (network down or server rejected). */
  remaining: number
}

let running: Promise<SyncResult> | null = null

const toRow = (i: QueuedReading) => ({ warga_id: i.warga_id, bulan: i.bulan, tahun: i.tahun, meteran: i.meteran })

const queuedPhoto = async (i: QueuedReading) => (i.hasPhoto ? await pendingPhotos.get(i.key).catch(() => undefined) : undefined)

function done(item: QueuedReading) {
  readingQueue.remove(item.key)
  if (item.hasPhoto) pendingPhotos.remove(item.key).catch(() => {})
}

async function run(): Promise<SyncResult> {
  let synced = 0
  let conflicts = 0
  for (const item of readingQueue.getSnapshot().filter((i) => i.status === 'pending')) {
    try {
      const server = await readingApi.getOne(item.warga_id, item.bulan, item.tahun)
      const serverValue = server?.meteran ?? null
      // Someone else changed this reading after the operator entered theirs: let a person decide.
      if (serverValue !== null && serverValue !== item.meteran && serverValue !== item.base) {
        readingQueue.update(item.key, { status: 'conflict', serverValue, lastError: undefined })
        conflicts++
        continue
      }
      const photo = await queuedPhoto(item)
      if (serverValue !== item.meteran || photo) await sendReading(toRow(item), photo, server?.foto_path)
      done(item)
      synced++
    } catch (e) {
      if (isNetworkError(e)) break
      readingQueue.update(item.key, { lastError: errorMessage(e) })
    }
  }
  const remaining = readingQueue.getSnapshot().filter((i) => i.status === 'pending').length
  return { synced, conflicts, remaining }
}

/** Sends queued readings (and their photos) to the server. Concurrent calls share one run. */
export function syncReadingQueue(): Promise<SyncResult> {
  if (!running) running = run().finally(() => (running = null))
  return running
}

/** Resolve a conflict by keeping the local value (overwrite server) or the server value (discard local). */
export async function resolveConflict(item: QueuedReading, keep: 'local' | 'server') {
  if (keep === 'local') {
    const server = await readingApi.getOne(item.warga_id, item.bulan, item.tahun)
    await sendReading(toRow(item), await queuedPhoto(item), server?.foto_path)
  }
  done(item)
}
