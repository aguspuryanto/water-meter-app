import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { History, SearchX } from 'lucide-react'
import { useReadingIndex, useReadings, useWargaList } from '../hooks/useData'
import { Card, PageHeader } from '../components/ui/Card'
import { Segmented, YearPicker } from '../components/ui/FilterControls'
import { SearchInput } from '../components/ui/SearchInput'
import { EmptyState } from '../components/ui/EmptyState'
import { ListSkeleton } from '../components/ui/Skeleton'
import { fmtNum } from '../lib/format'
import { MONTHS, MONTHS_SHORT } from '../lib/period'
import { cn } from '../lib/cn'
import type { Warga } from '../types'

type View = 'meteran' | 'pemakaian'

interface Cell {
  value: number | null
  negative: boolean
}

export default function Riwayat() {
  const { data: wargas, isLoading } = useWargaList()
  const { data: readings, isLoading: loadingReadings } = useReadings()
  const index = useReadingIndex()
  const [year, setYear] = useState(() => new Date().getFullYear())
  const [view, setView] = useState<View>('meteran')
  const [q, setQ] = useState('')

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase()
    return (wargas ?? [])
      .filter((w) => !term || `${w.blok} ${w.nama}`.toLowerCase().includes(term))
      .map((w) => {
        const cells: Cell[] = Array.from({ length: 12 }, (_, i) => {
          const p = { tahun: year, bulan: i + 1 }
          if (view === 'meteran') return { value: index.get(w.id, p)?.meteran ?? null, negative: false }
          const u = index.usage(w.id, p)
          return { value: u, negative: u !== null && u < 0 }
        })
        const total = view === 'pemakaian' ? cells.reduce((a, c) => a + (c.value !== null && c.value > 0 ? c.value : 0), 0) : null
        return { warga: w, cells, total }
      })
  }, [wargas, index, year, view, q])

  const hasYearData = index.years.includes(year)

  return (
    <>
      <PageHeader
        title="Riwayat"
        description={view === 'meteran' ? 'Angka meteran per bulan' : 'Pemakaian per bulan (meteran bulan ini − bulan lalu)'}
        actions={<YearPicker value={year} onChange={setYear} years={index.years} />}
      />

      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput value={q} onChange={setQ} label="Cari warga" placeholder="Cari nama atau blok…" className="flex-1" />
        <Segmented
          label="Tampilkan"
          value={view}
          onChange={setView}
          options={[
            { value: 'meteran', label: 'Angka meteran' },
            { value: 'pemakaian', label: 'Pemakaian m³' },
          ]}
        />
      </div>

      {isLoading || loadingReadings ? (
        <ListSkeleton rows={8} />
      ) : !readings?.length || !hasYearData ? (
        <Card>
          <EmptyState
            icon={<History size={22} />}
            title={`Belum ada data meteran ${year}`}
            description="Riwayat muncul setelah meteran dicatat."
            action={
              <Link to="/catat" className="btn btn-primary">
                Catat meter
              </Link>
            }
          />
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState icon={<SearchX size={22} />} title="Tidak ada hasil" description="Coba kata kunci lain." />
        </Card>
      ) : (
        <>
          {/* Phones: one card per house, 12 months in a 4×3 grid (no horizontal scrolling) */}
          <ul className="space-y-3 md:hidden">
            {rows.map(({ warga, cells, total }) => (
              <li key={warga.id} className="card p-4">
                <HouseLink warga={warga} total={total} />
                <div className="mt-3 grid grid-cols-4 gap-1.5">
                  {cells.map((c, i) => (
                    <div key={i} className={cn('rounded-lg px-2 py-1.5 text-center', c.negative ? 'bg-danger-soft' : c.value === null ? 'bg-slate-50' : 'bg-primary-soft/60')}>
                      <div className="text-[11px] text-muted">{MONTHS_SHORT[i]}</div>
                      <div className={cn('text-sm font-medium tabular', c.negative ? 'text-danger-text' : c.value === null ? 'text-subtle' : 'text-ink')}>
                        {c.value === null ? '—' : fmtNum(c.value)}
                      </div>
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>

          {/* Tablet & desktop: matrix */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <caption className="sr-only">
                  {view === 'meteran' ? 'Angka meteran' : 'Pemakaian'} per warga per bulan, {year}
                </caption>
                <thead>
                  <tr className="border-b border-line bg-slate-50/70 text-xs font-medium uppercase tracking-wide text-muted">
                    <th scope="col" className="sticky left-0 z-10 bg-slate-50 px-4 py-2.5 text-left">
                      Warga
                    </th>
                    {MONTHS_SHORT.map((m, i) => (
                      <th key={m} scope="col" className="px-2 py-2.5 text-right" title={MONTHS[i]}>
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
                  {rows.map(({ warga, cells, total }) => (
                    <tr key={warga.id} className="hover:bg-slate-50/70">
                      <th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-2.5 text-left font-normal">
                        <Link to={`/warga/${warga.id}`} className="whitespace-nowrap hover:text-primary">
                          <span className="font-semibold text-ink">{warga.blok}</span> <span className="text-muted">{warga.nama}</span>
                        </Link>
                      </th>
                      {cells.map((c, i) => (
                        <td
                          key={i}
                          className={cn('px-2 py-2.5 text-right tabular', c.negative ? 'bg-danger-soft font-medium text-danger-text' : c.value === null ? 'text-subtle' : 'text-ink')}
                          title={c.negative ? 'Meteran turun — periksa data' : undefined}
                        >
                          {c.value === null ? '—' : fmtNum(c.value)}
                        </td>
                      ))}
                      {view === 'pemakaian' && <td className="px-4 py-2.5 text-right font-semibold text-ink tabular">{fmtNum(total ?? 0)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </>
  )
}

function HouseLink({ warga, total }: { warga: Warga; total: number | null }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Link to={`/warga/${warga.id}`} className="min-w-0 truncate font-medium text-ink hover:text-primary">
        <span className="font-semibold">{warga.blok}</span> · {warga.nama}
      </Link>
      {total !== null && <span className="shrink-0 text-sm font-semibold text-ink tabular">{fmtNum(total)} m³</span>}
    </div>
  )
}
