import { useMemo } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { readingApi, settingsApi, wargaApi } from '../services/api'
import { sendReading, type ExistingRow } from '../lib/saveReading'
import { pendingPhotos } from '../lib/photo'
import { DEFAULT_NO_WATER, DEFAULT_SPIKE, ReadingIndex, getBlokNumber, normalizeNoWater, normalizeSpike, sortByBlok, type SpikeConfig } from '../lib/usage'
import { isNetworkError } from '../lib/errors'
import { queueKey, readingQueue, type QueueInput } from '../lib/offlineQueue'
import type { MeterReading, MeterReadingWithWarga, Warga } from '../types'

export const useWargaList = () =>
  useQuery({ queryKey: ['warga'], queryFn: wargaApi.getAll, select: sortByBlok })

export const useReadings = () => useQuery({ queryKey: ['readings'], queryFn: readingApi.getAll })

/** Shared app settings. Falls back to defaults if the table is missing or unreachable. */
export const useSettings = () =>
  useQuery({ queryKey: ['settings'], queryFn: settingsApi.getAll, retry: 1, staleTime: 10 * 60 * 1000 })

export function useSpikeConfig(): SpikeConfig {
  const { data } = useSettings()
  const raw = data?.find((s) => s.key === 'deteksi_lonjakan')?.value
  return useMemo(() => (raw ? normalizeSpike(raw) : DEFAULT_SPIKE), [raw])
}

/** Blok numbers of houses that do not use water (Akun → Rumah tidak memakai air). */
export function useNoWaterBloks(): number[] {
  const { data } = useSettings()
  const raw = data?.find((s) => s.key === 'rumah_tanpa_air')?.value
  return useMemo(() => (raw ? normalizeNoWater(raw) : DEFAULT_NO_WATER), [raw])
}

/** Predicate: does this warga's house use no water? */
export function useIsNoWater() {
  const bloks = useNoWaterBloks()
  return useMemo(() => {
    const set = new Set(bloks)
    return (w: Pick<Warga, 'blok'>) => set.has(getBlokNumber(w.blok))
  }, [bloks])
}

/** Readings indexed per warga/period; consumption and spike helpers live on the index. */
export function useReadingIndex() {
  const { data } = useReadings()
  const spike = useSpikeConfig()
  return useMemo(() => new ReadingIndex(data ?? [], spike), [data, spike])
}

export const useWargaMap = (wargas: Warga[] | undefined) =>
  useMemo(() => new Map((wargas ?? []).map((w) => [w.id, w])), [wargas])

export type SaveOutcome = 'server' | 'queued'

export interface SaveInput extends Omit<QueueInput, 'hasPhoto'> {
  /** New photo (already compressed); optional. */
  photo?: Blob
  /** Current server row for this reading (photo to replace, check mark to reset). */
  existing?: ExistingRow | null
}

/**
 * Save one reading (with optional photo). Online: written to Supabase and confirmed.
 * Offline or on a network failure: stored on the device and reported as *queued*, not saved.
 */
export function useSaveReading() {
  const qc = useQueryClient()
  return useMutation({
    networkMode: 'always',
    mutationFn: async ({ photo: newPhoto, existing, ...input }: SaveInput): Promise<{ outcome: SaveOutcome; row?: MeterReading }> => {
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
        const row = await sendReading(input, photo, existing)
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

/** Mark / unmark a flagged reading as checked. Needs a connection. */
export function useSetChecked() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, check }: { id: string; check: { dicek_oleh: string; catatan_cek: string | null } | null }) =>
      readingApi.setChecked(id, check),
    onSuccess: (row) => {
      qc.setQueryData<MeterReadingWithWarga[]>(['readings'], (old) => old?.map((r) => (r.id === row.id ? { ...r, ...row } : r)))
      qc.invalidateQueries({ queryKey: ['readings'] })
    },
  })
}
