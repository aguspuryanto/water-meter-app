import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { readingApi, wargaApi } from '../services/api'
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

/**
 * Save one reading. Online: written to Supabase and confirmed. Offline or on a
 * network failure: stored in the device queue and reported as *queued*, not saved.
 */
export function useSaveReading() {
  const qc = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: async (input: QueueInput): Promise<{ outcome: SaveOutcome; row?: MeterReading }> => {
      if (!navigator.onLine) {
        readingQueue.enqueue(input)
        return { outcome: 'queued' }
      }
      try {
        const row = await readingApi.upsert({
          warga_id: input.warga_id,
          bulan: input.bulan,
          tahun: input.tahun,
          meteran: input.meteran,
        })
        readingQueue.remove(queueKey(input)) // a newer server value supersedes any older queued one
        return { outcome: 'server', row }
      } catch (e) {
        if (isNetworkError(e)) {
          readingQueue.enqueue(input)
          return { outcome: 'queued' }
        }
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
