import type { Warga } from '../types'
import { periodIndex, fromIndex, type Period } from './period'

export interface ReadingRow {
  id?: string
  warga_id: string
  bulan: number
  tahun: number
  meteran: number
  created_at?: string
  foto_path?: string | null
  dicek_at?: string | null
  dicek_oleh?: string | null
  catatan_cek?: string | null
}

/** Spike rule, configurable in Akun → Deteksi pemakaian tidak wajar. */
export interface SpikeConfig {
  /** Flag when usage ≥ average × kali … */
  kali: number
  /** … and usage − average ≥ min_m3. */
  min_m3: number
}

export const DEFAULT_SPIKE: SpikeConfig = { kali: 2, min_m3: 10 }

/** Houses that do not use water: their meter stays the same every month. */
export const DEFAULT_NO_WATER = [16, 21, 24]

export function normalizeNoWater(v: unknown): number[] {
  const list = (v as { bloks?: unknown } | null)?.bloks
  return Array.isArray(list) ? list.map(Number).filter((n) => Number.isInteger(n) && n > 0) : DEFAULT_NO_WATER
}

export function normalizeSpike(v: unknown): SpikeConfig {
  const o = (v ?? {}) as Partial<SpikeConfig>
  const kali = Number(o.kali)
  const min = Number(o.min_m3)
  return {
    kali: Number.isFinite(kali) && kali >= 1 ? kali : DEFAULT_SPIKE.kali,
    min_m3: Number.isFinite(min) && min >= 0 ? min : DEFAULT_SPIKE.min_m3,
  }
}

export const getBlokNumber = (blok: string) => {
  const match = blok.match(/B(\d+)/i)
  return match ? parseInt(match[1], 10) : 0
}

export const sortByBlok = <T extends Pick<Warga, 'blok'>>(list: T[]): T[] =>
  [...list].sort((a, b) => getBlokNumber(a.blok) - getBlokNumber(b.blok) || a.blok.localeCompare(b.blok))

export type UsageIssue = 'negative' | 'spike'

/**
 * Index of meter readings per warga per period.
 *
 * Single definition of consumption used everywhere in the app:
 *   pemakaian(M) = meteran(M) − meteran(M − 1)   (across year boundaries)
 */
export class ReadingIndex {
  private byWarga = new Map<string, Map<number, ReadingRow>>()
  readonly years: number[]
  readonly spike: SpikeConfig

  constructor(readings: ReadingRow[] = [], spike: SpikeConfig = DEFAULT_SPIKE) {
    this.spike = spike
    const years = new Set<number>()
    for (const r of readings) {
      let m = this.byWarga.get(r.warga_id)
      if (!m) this.byWarga.set(r.warga_id, (m = new Map()))
      m.set(periodIndex(r), r)
      years.add(r.tahun)
    }
    this.years = [...years].sort((a, b) => a - b)
  }

  get(wargaId: string, p: Period): ReadingRow | undefined {
    return this.byWarga.get(wargaId)?.get(periodIndex(p))
  }

  /** All readings for one warga, oldest first. */
  history(wargaId: string): ReadingRow[] {
    const m = this.byWarga.get(wargaId)
    if (!m) return []
    return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([, r]) => r)
  }

  latest(wargaId: string): ReadingRow | undefined {
    const h = this.history(wargaId)
    return h[h.length - 1]
  }

  /** Latest reading strictly before period p. */
  before(wargaId: string, p: Period): ReadingRow | undefined {
    const target = periodIndex(p)
    let best: [number, ReadingRow] | undefined
    for (const entry of this.byWarga.get(wargaId) ?? []) {
      if (entry[0] < target && (!best || entry[0] > best[0])) best = entry
    }
    return best?.[1]
  }

  /** Earliest reading strictly after period p. */
  after(wargaId: string, p: Period): ReadingRow | undefined {
    const target = periodIndex(p)
    let best: [number, ReadingRow] | undefined
    for (const entry of this.byWarga.get(wargaId) ?? []) {
      if (entry[0] > target && (!best || entry[0] < best[0])) best = entry
    }
    return best?.[1]
  }

  /** Consumption in period p, or null when either reading is missing. */
  usage(wargaId: string, p: Period): number | null {
    const cur = this.get(wargaId, p)
    const prev = this.get(wargaId, fromIndex(periodIndex(p) - 1))
    return cur && prev ? cur.meteran - prev.meteran : null
  }

  /** Average of up to `months` valid (non-negative) usages before period p. */
  averageUsage(wargaId: string, p: Period, months = 6): number | null {
    const values: number[] = []
    for (let i = 1; i <= 24 && values.length < months; i++) {
      const u = this.usage(wargaId, fromIndex(periodIndex(p) - i))
      if (u !== null && u >= 0) values.push(u)
    }
    if (values.length === 0) return null
    return values.reduce((a, b) => a + b, 0) / values.length
  }

  issue(wargaId: string, p: Period): UsageIssue | null {
    const u = this.usage(wargaId, p)
    if (u === null) return null
    if (u < 0) return 'negative'
    if (isSpike(u, this.averageUsage(wargaId, p), this.spike)) return 'spike'
    return null
  }

  /** Issue that still needs attention: flagged and not yet marked as checked. */
  openIssue(wargaId: string, p: Period): UsageIssue | null {
    const issue = this.issue(wargaId, p)
    return issue && !this.get(wargaId, p)?.dicek_at ? issue : null
  }

  /** Sum of valid (non-negative) consumption in period p for the given warga. */
  total(wargaIds: string[], p: Period): { total: number; count: number } {
    let total = 0
    let count = 0
    for (const id of wargaIds) {
      const u = this.usage(id, p)
      if (u !== null && u >= 0) {
        total += u
        count++
      }
    }
    return { total, count }
  }
}

/** Unusually high consumption compared with the house's own average. */
export const isSpike = (usage: number, average: number | null, cfg: SpikeConfig = DEFAULT_SPIKE) =>
  average !== null && usage >= average * cfg.kali && usage - average >= cfg.min_m3
