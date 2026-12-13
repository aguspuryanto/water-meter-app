import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { readingApi, wargaApi } from '../services/api'
import { sendReading } from '../lib/saveReading'
import { pendingPhotos } from '../lib/photo'
import { ReadingIndex, sortByBlok } from '../lib/usage'
import { isNetworkError } from '../lib/errors'
import { queueKey, readingQueue, type QueueInput } from '../lib/offlineQueue'
import type { MeterReading, MeterReadingWithWarga, Warga } from '../types'

export const useWargaList = () =>
  useQuery({ queryKey: ['warga'], queryFn: wargaApi.getAll, select: sortByBlok })

export const useReadings = () => useQuery({ queryKey: ['readings'], queryFn: readingApi.getAll })

/** Readings indexed per warga/period; consumption helpers live on the index. */
export function useReadingIndex() {
  const { data } = useReadings()
  return useMemo(() => new ReadingIndex(data ?? []), [data])
}

export const useWargaMap = (wargas: Warga[] | undefined) =>
  useMemo(() => new Map((wargas ?? []).map((w) => [w.id, w])), [wargas])

export type SaveOutcome = 'server' | 'queued'

export interface SaveInput extends Omit<QueueInput, 'hasPhoto'> {
  /** New photo (already compressed); optional. */
  photo?: Blob
  /** Photo currently on the server for this reading, replaced when a new photo is sent. */
  oldPhotoPath?: string | null
}

/**
 * Save one reading (with optional photo). Online: written to Supabase and confirmed.
 * Offline or on a network failure: stored on the device and reported as *queued*, not saved.
 */
export function useSaveReading() {
  const qc = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: async ({ photo: newPhoto, oldPhotoPath, ...input }: SaveInput): Promise<{ outcome: SaveOutcome; row?: MeterReading }> => {
      const key = queueKey(input)
      const earlier = readingQueue.getSnapshot().find((q) => q.key === key)
      // Keep a photo that was queued earlier for this reading if no new one is attached.
      const photo = newPhoto ?? (earlier?.hasPhoto ? await pendingPhotos.get(key).catch(() => undefined) : undefined)

      const queue = async () => {
        if (newPhoto) await pendingPhotos.put(key, newPhoto) // throws if the device refuses: never report success then
        readingQueue.enqueue({ ...input, hasPhoto: !!newPhoto })
        return { outcome: 'queued' as const }
      }

      if (!navigator.onLine) return queue()
      try {
        const row = await sendReading(input, photo, oldPhotoPath)
        readingQueue.remove(key) // a newer server value supersedes any older queued one
        if (earlier?.hasPhoto) pendingPhotos.remove(key).catch(() => {})
        return { outcome: 'server', row }
      } catch (e) {
        if (isNetworkError(e)) return queue()
        throw e
      }
    },
    onSuccess: ({ outcome, row }) => {
      if (outcome !== 'server' || !row) return
      // Reflect the confirmed row immediately, then refetch in the background.
      qc.setQueryData<MeterReadingWithWarga[]>(['readings'], (old) => {
        if (!old) return old
        const warga = old.find((r) => r.warga_id === row.warga_id)?.warga ?? null
        const rest = old.filter(
          (r) => !(r.warga_id === row.warga_id && r.bulan === row.bulan && r.tahun === row.tahun),
        )
        return [...rest, { ...row, warga }]
      })
      qc.invalidateQueries({ queryKey: ['readings'] })
    },
  })
}
