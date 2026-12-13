export const MONTHS = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]
export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']

export interface Period {
  tahun: number
  bulan: number // 1-12
}

/** Monotonic index so periods can be compared and shifted across years. */
export const periodIndex = (p: Period) => p.tahun * 12 + (p.bulan - 1)
export const fromIndex = (i: number): Period => ({ tahun: Math.floor(i / 12), bulan: (i % 12) + 1 })
export const shiftPeriod = (p: Period, months: number) => fromIndex(periodIndex(p) + months)
export const prevPeriod = (p: Period) => shiftPeriod(p, -1)
export const nextPeriod = (p: Period) => shiftPeriod(p, 1)
export const samePeriod = (a: Period, b: Period) => a.tahun === b.tahun && a.bulan === b.bulan

export function currentPeriod(): Period {
  const d = new Date()
  return { tahun: d.getFullYear(), bulan: d.getMonth() + 1 }
}

export const formatPeriod = (p: Period, short = false) =>
  `${(short ? MONTHS_SHORT : MONTHS)[p.bulan - 1]} ${p.tahun}`

export function parsePeriod(params: URLSearchParams, fallback: Period): Period {
  const tahun = Number(params.get('tahun'))
  const bulan = Number(params.get('bulan'))
  if (Number.isInteger(tahun) && tahun >= 2000 && tahun <= 2100 && Number.isInteger(bulan) && bulan >= 1 && bulan <= 12) {
    return { tahun, bulan }
  }
  return fallback
}

export const periodSearch = (p: Period) => `?tahun=${p.tahun}&bulan=${p.bulan}`

/** Years offered in pickers: from the earliest year with data (or 2026) to next year. */
export function yearOptions(years: number[] = []): number[] {
  const now = new Date().getFullYear()
  const min = Math.min(now, 2026, ...years)
  const max = Math.max(now + 1, ...years)
  const out: number[] = []
  for (let y = max; y >= min; y--) out.push(y)
  return out
}
