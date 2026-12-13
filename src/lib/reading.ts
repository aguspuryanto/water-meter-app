import { fmtNum } from './format'
import { formatPeriod, periodIndex, type Period } from './period'
import { isSpike, type ReadingIndex, type ReadingRow, type SpikeConfig } from './usage'

export interface ReadingContext {
  existing?: ReadingRow
  /** Latest reading before the period (normally the previous month). */
  previous?: ReadingRow
  /** False when months are missing between `previous` and this period. */
  previousIsAdjacent: boolean
  /** Earliest reading after the period (when correcting an older month). */
  next?: ReadingRow
  average: number | null
  spike: SpikeConfig
}

export function readingContext(index: ReadingIndex, wargaId: string, p: Period): ReadingContext {
  const previous = index.before(wargaId, p)
  return {
    existing: index.get(wargaId, p),
    previous,
    previousIsAdjacent: !!previous && periodIndex(p) - periodIndex(previous) === 1,
    next: index.after(wargaId, p),
    average: index.averageUsage(wargaId, p),
    spike: index.spike,
  }
}

export interface ReadingValidation {
  /** Consumption = current − previous; null when there is no previous reading. */
  usage: number | null
  error?: string
  warning?: string
}

export const MAX_METER = 99_999_999

/** Accepts what operators type ("1.285", "1 285") and keeps the digits. */
export function parseMeterInput(raw: string): number | null {
  const digits = raw.replace(/\D/g, '')
  return digits ? Number(digits) : null
}

export function validateReading(value: number | null, ctx: ReadingContext): ReadingValidation {
  if (value === null) return { usage: null }
  if (!Number.isSafeInteger(value) || value < 0) return { usage: null, error: 'Masukkan angka bulat, tanpa koma.' }
  if (value > MAX_METER) return { usage: null, error: 'Angka terlalu besar. Periksa kembali.' }

  const { previous, next } = ctx
  if (previous && value < previous.meteran) {
    return {
      usage: value - previous.meteran,
      error: `Tidak boleh lebih kecil dari meteran ${formatPeriod(previous)} (${fmtNum(previous.meteran)}).`,
    }
  }
  if (next && value > next.meteran) {
    return {
      usage: previous ? value - previous.meteran : null,
      error: `Tidak boleh lebih besar dari meteran ${formatPeriod(next)} (${fmtNum(next.meteran)}).`,
    }
  }

  const usage = previous ? value - previous.meteran : null
  if (usage !== null && ctx.previousIsAdjacent && isSpike(usage, ctx.average, ctx.spike)) {
    return {
      usage,
      warning: `Pemakaian jauh di atas rata-rata rumah ini (${fmtNum(Math.round(ctx.average!))} m³). Pastikan angka sudah benar.`,
    }
  }
  return { usage }
}
