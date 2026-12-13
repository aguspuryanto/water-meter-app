import { useMemo, useState } from 'react'
import { Check, Copy, Download, FileSpreadsheet, MessageCircle, Send } from 'lucide-react'
import { useNoWaterBloks, useReadingIndex, useReadings, useWargaList } from '../hooks/useData'
import { useToast } from '../hooks/useToast'
import { Card, CardHeader, PageHeader } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { PeriodPicker, Segmented, YearPicker } from '../components/ui/FilterControls'
import { EmptyState } from '../components/ui/EmptyState'
import { ListSkeleton } from '../components/ui/Skeleton'
import { Badge } from '../components/ui/StatusBadge'
import { MONTHS, MONTHS_SHORT, currentPeriod, prevPeriod, type Period } from '../lib/period'
import { getBlokNumber, type ReadingIndex } from '../lib/usage'
import { fmtNum } from '../lib/format'
import { cn } from '../lib/cn'
import type { Warga } from '../types'


type Row = {
  wargaId: string
  blok: string
  nama: string
  usage: number | 'xx'
}

type Tab = 'wa' | 'rekap'

export default function Laporan() {
  const [tab, setTab] = useState<Tab>('wa')
  const { data: wargas, isLoading: loadingWarga } = useWargaList()
  const { isLoading: loadingReadings } = useReadings()
  const index = useReadingIndex()

  return (
    <>
      <PageHeader
        title="Laporan"
        description="Pesan WhatsApp untuk warga dan rekap pemakaian tahunan."
        actions={
          <Segmented
            label="Jenis laporan"
            value={tab}
            onChange={setTab}
            className="w-full sm:w-auto"
            options={[
              { value: 'wa', label: (<><MessageCircle size={15} aria-hidden /> Pesan WA</>) },
              { value: 'rekap', label: (<><FileSpreadsheet size={15} aria-hidden /> Rekap & ekspor</>) },
            ]}
          />
        }
      />
      {loadingWarga || loadingReadings ? (
        <ListSkeleton rows={8} />
      ) : !wargas?.length ? (
        <Card>
          <EmptyState icon={<FileSpreadsheet size={22} />} title="Belum ada data" description="Tambahkan warga dan catat meter untuk membuat laporan." />
        </Card>
      ) : tab === 'wa' ? (
        <WhatsAppReport wargas={wargas} index={index} />
      ) : (
        <YearRecap wargas={wargas} index={index} />
      )}
    </>
  )
}

/** WhatsApp text report. Format and rules are unchanged from the original report. */
function WhatsAppReport({ wargas, index }: { wargas: Warga[]; index: ReadingIndex }) {
  // Periode laporan = bulan sebelumnya (di Juli, laporan periode Juni; di Januari, Desember tahun lalu)
  const [periode, setPeriode] = useState<Period>(() => prevPeriod(currentPeriod()))
  const [manualBold, setManualBold] = useState<Set<string>>(new Set())
  const [copied, setCopied] = useState(false)
  const toast = useToast()
  // Blok yang tidak menggunakan air — nilai laporan selalu 1 (Akun → Rumah tidak memakai air)
  const BLOK_TETAP_SATU = useNoWaterBloks()

  const rows: Row[] = useMemo(
    () =>
      [...wargas]
        .sort((a, b) => getBlokNumber(a.blok) - getBlokNumber(b.blok))
        .map((w) => {
          const blokNumber = getBlokNumber(w.blok)
          const u = index.usage(w.id, periode)
          let usage: number | 'xx' = u === null ? 'xx' : u
          if (BLOK_TETAP_SATU.includes(blokNumber) || usage === 0) usage = 1
          return { wargaId: w.id, blok: `B${blokNumber}`, nama: w.nama, usage }
        }),
    [wargas, index, periode, BLOK_TETAP_SATU],
  )

  const isBold = (row: Row) => row.usage === 'xx' || manualBold.has(row.wargaId)
  const namaBulan = MONTHS[periode.bulan - 1]
  const header = ['Assalamualaikum bpk2 warga GBR, ', `berikut Laporan Meteran Air Periode bulan ${namaBulan} ${periode.tahun}`]

  const text = [
    ...header,
    ...rows.map((row) => {
      const sep = row.nama.length < 8 ? '\t\t' : '\t'
      const line = `${row.blok}\t${row.nama}${sep}${row.usage}`
      return isBold(row) ? `*${line}*` : line
    }),
  ].join('\n')

  const missing = rows.filter((r) => r.usage === 'xx').length

  const toggleBold = (row: Row) => {
    if (row.usage === 'xx') return
    setManualBold((prev) => {
      const next = new Set(prev)
      if (next.has(row.wargaId)) next.delete(row.wargaId)
      else next.add(row.wargaId)
      return next
    })
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast({ tone: 'error', title: 'Gagal menyalin', description: 'Browser menolak akses clipboard. Coba tombol Kirim ke WA.' })
    }
  }

  const handleSendWA = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank')
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem] lg:grid-rows-[auto_1fr] lg:gap-6">
      <Card className="p-4 sm:p-5 lg:col-start-2 lg:row-start-1">
        <p className="label">Periode laporan</p>
        <PeriodPicker value={periode} onChange={setPeriode} years={index.years} />
        <p className="mt-3 text-[13px] text-muted">
          Pemakaian = meteran {namaBulan} − meteran {MONTHS[prevPeriod(periode).bulan - 1]}
          {periode.bulan === 1 ? ` ${periode.tahun - 1}` : ''}. Blok {BLOK_TETAP_SATU.join(', ') || '—'} (tidak memakai air) selalu ditulis 1; pemakaian 0 ditulis 1.
        </p>
      </Card>

      <Card className="overflow-hidden lg:col-start-1 lg:row-span-2 lg:row-start-1">
        <CardHeader
          title="Pratinjau pesan"
          description="Ketuk baris untuk menebalkan (*…*). Baris tanpa data otomatis tebal."
          action={missing > 0 && <Badge tone="warning">{missing} xx</Badge>}
        />
        <div className="m-4 rounded-xl bg-[#E7F6E7] p-3 sm:m-5 sm:p-4">
          <div className="rounded-lg bg-surface p-3 text-[13px] leading-relaxed text-ink shadow-sm">
            {header.map((h) => (
              <p key={h} className="whitespace-pre-wrap">
                {h}
              </p>
            ))}
            <ul className="mt-1">
              {rows.map((row) => (
                <li key={row.wargaId}>
                  <button
                    type="button"
                    onClick={() => toggleBold(row)}
                    aria-pressed={isBold(row)}
                    disabled={row.usage === 'xx'}
                    className={cn(
                      'grid w-full grid-cols-[2.75rem_1fr_auto] gap-2 rounded px-1 py-0.5 text-left tabular hover:bg-primary-soft disabled:cursor-default disabled:hover:bg-transparent',
                      isBold(row) && 'font-bold',
                      row.usage === 'xx' && 'text-warning-text',
                    )}
                  >
                    <span>{row.blok}</span>
                    <span className="truncate">{row.nama}</span>
                    <span className="text-right">{row.usage}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Card>

      <div className="sticky bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+0.75rem)] z-20 self-start lg:static lg:col-start-2 lg:row-start-2">
        <div className="grid grid-cols-2 gap-2">
          <Button size="lg" onClick={handleCopy} icon={copied ? <Check size={18} /> : <Copy size={18} />} className="shadow-pop lg:shadow-sm">
            {copied ? 'Tersalin!' : 'Salin teks'}
          </Button>
          <Button size="lg" variant="success" onClick={handleSendWA} icon={<Send size={18} />} className="shadow-pop lg:shadow-sm">
            Kirim ke WA
          </Button>
        </div>
      </div>
    </div>
  )
}

type RecapView = 'pemakaian' | 'meteran'

function YearRecap({ wargas, index }: { wargas: Warga[]; index: ReadingIndex }) {
  const [year, setYear] = useState(() => new Date().getFullYear())
  const [view, setView] = useState<RecapView>('pemakaian')

  const data = useMemo(() => {
    const rows = wargas.map((w) => {
      const values = Array.from({ length: 12 }, (_, i) => {
        const p = { tahun: year, bulan: i + 1 }
        return view === 'pemakaian' ? index.usage(w.id, p) : (index.get(w.id, p)?.meteran ?? null)
      })
      const total = view === 'pemakaian' ? values.reduce<number>((a, v) => a + (v !== null && v > 0 ? v : 0), 0) : null
      return { warga: w, values, total }
    })
    const monthTotals =
      view === 'pemakaian'
        ? Array.from({ length: 12 }, (_, i) => rows.reduce((a, r) => a + (r.values[i] !== null && r.values[i]! > 0 ? r.values[i]! : 0), 0))
        : null
    return { rows, monthTotals, grand: monthTotals?.reduce((a, b) => a + b, 0) ?? null }
  }, [wargas, index, year, view])

  const exportCsv = () => {
    // Semicolon-separated with BOM so Excel (id-ID) opens it correctly.
    const esc = (v: string) => (/[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
    const head = ['Blok', 'Nama', ...MONTHS, ...(view === 'pemakaian' ? ['Total'] : [])]
    const lines = data.rows.map((r) => [r.warga.blok, r.warga.nama, ...r.values.map((v) => (v === null ? '' : String(v))), ...(r.total !== null ? [String(r.total)] : [])])
    if (data.monthTotals) lines.push(['', 'Total', ...data.monthTotals.map(String), String(data.grand)])
    const csv = '﻿' + [head, ...lines].map((l) => l.map(esc).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `meteran-air-${view}-${year}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
        <div className="flex flex-1 gap-2">
          <YearPicker value={year} onChange={setYear} years={index.years} />
          <Segmented
            label="Data"
            value={view}
            onChange={setView}
            className="flex-1 sm:flex-none"
            options={[
              { value: 'pemakaian', label: 'Pemakaian' },
              { value: 'meteran', label: 'Meteran' },
            ]}
          />
        </div>
        <Button variant="primary" icon={<Download size={16} />} onClick={exportCsv}>
          Ekspor CSV
        </Button>
      </div>

      {/* Phones: compact list with yearly total */}
      <ul className="divide-y divide-line md:hidden">
        {data.rows.map((r) => (
          <li key={r.warga.id} className="px-4 py-3">
            <div className="flex justify-between gap-2 text-sm">
              <span className="truncate font-medium text-ink">
                {r.warga.blok} · {r.warga.nama}
              </span>
              {r.total !== null && <span className="font-semibold tabular">{fmtNum(r.total)} m³</span>}
            </div>
            <p className="mt-1 text-[13px] leading-relaxed text-muted tabular">
              {r.values.map((v, i) => `${MONTHS_SHORT[i]} ${v === null ? '—' : fmtNum(v)}`).join(' · ')}
            </p>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <caption className="sr-only">
            Rekap {view} {year}
          </caption>
          <thead>
            <tr className="border-b border-line bg-slate-50/70 text-xs font-medium uppercase tracking-wide text-muted">
              <th scope="col" className="px-4 py-2.5 text-left">
                Warga
              </th>
              {MONTHS_SHORT.map((m) => (
                <th key={m} scope="col" className="px-2 py-2.5 text-right">
                  {m}
                </th>
              ))}
              {view === 'pemakaian' && (
                <th scope="col" className="px-4 py-2.5 text-right">
                  Total
                </th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.rows.map((r) => (
              <tr key={r.warga.id}>
                <th scope="row" className="whitespace-nowrap px-4 py-2.5 text-left font-normal">
                  <span className="font-semibold text-ink">{r.warga.blok}</span> <span className="text-muted">{r.warga.nama}</span>
                </th>
                {r.values.map((v, i) => (
                  <td key={i} className={cn('px-2 py-2.5 text-right tabular', v === null ? 'text-subtle' : v < 0 ? 'text-danger-text' : 'text-ink')}>
                    {v === null ? '—' : fmtNum(v)}
                  </td>
                ))}
                {r.total !== null && <td className="px-4 py-2.5 text-right font-semibold tabular">{fmtNum(r.total)}</td>}
              </tr>
            ))}
          </tbody>
          {data.monthTotals && (
            <tfoot>
              <tr className="border-t-2 border-line bg-slate-50/70 font-semibold">
                <th scope="row" className="px-4 py-2.5 text-left">
                  Total
                </th>
                {data.monthTotals.map((t, i) => (
                  <td key={i} className="px-2 py-2.5 text-right tabular">
                    {fmtNum(t)}
                  </td>
                ))}
                <td className="px-4 py-2.5 text-right tabular">{fmtNum(data.grand ?? 0)}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </Card>
  )
}
