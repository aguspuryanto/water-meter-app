import { formatDistanceToNow } from 'date-fns'
import { id } from 'date-fns/locale'

const nf = new Intl.NumberFormat('id-ID')

export const fmtNum = (n: number) => nf.format(n)

export const fmtM3 = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${nf.format(n)} m³`)

export function pctChange(current: number, previous: number): number | null {
  if (!previous) return null
  return ((current - previous) / previous) * 100
}

export function timeAgo(iso: string | undefined) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return formatDistanceToNow(d, { addSuffix: true, locale: id })
}

export const initials = (blok: string) => blok.replace(/^B0*/i, 'B')
