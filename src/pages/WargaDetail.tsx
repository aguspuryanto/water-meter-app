import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, Droplets, Gauge, History, Pencil, Sigma, Trash2, TrendingUp, UserX } from 'lucide-react'
import { useReadingIndex, useReadings, useWargaList } from '../hooks/useData'
import { useReadingQueue } from '../hooks/useStores'
import { Card, CardHeader, PageHeader } from '../components/ui/Card'
import { StatCard } from '../components/ui/StatCard'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { PageSkeleton } from '../components/ui/Skeleton'
import { DataTable, type Column } from '../components/ui/DataTable'
import { Badge, StatusBadge } from '../components/ui/StatusBadge'
import { ConsumptionChart } from '../components/domain/ConsumptionChart'
import { WargaForm } from '../components/domain/WargaForm'
import { DeleteWargaDialog } from '../components/domain/DeleteWargaDialog'
import { PhotoThumb } from '../components/domain/MeterPhoto'
import { CheckIssueDialog, type IssueTarget } from '../components/domain/CheckIssueDialog'
import { fmtM3, fmtNum } from '../lib/format'
import { MONTHS_SHORT, currentPeriod, formatPeriod, periodIndex, periodSearch, shiftPeriod, type Period } from '../lib/period'
import type { ReadingRow, UsageIssue } from '../lib/usage'
import { buttonClass } from '../lib/cn'

interface HistoryRow {
  reading: ReadingRow
  usage: number | null
  issue: UsageIssue | null
}

export default function WargaDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { data: wargas, isLoading } = useWargaList()
  const { isLoading: loadingReadings } = useReadings()
  const index = useReadingIndex()
  const queue = useReadingQueue()
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [reviewing, setReviewing] = useState<IssueTarget | null>(null)

  const warga = wargas?.find((w) => w.id === id)
  const queued = queue.filter((q) => q.warga_id === id)

  const data = useMemo(() => {
    const history = index.history(id)
    const latest = history[history.length - 1]
    const now = currentPeriod()
    const anchor: Period = latest && periodIndex(latest) > periodIndex(now) ? latest : now
    const rows: HistoryRow[] = history
      .map((r) => ({ reading: r, usage: index.usage(id, r), issue: index.issue(id, r) }))
      .reverse()
    const chart = Array.from({ length: 12 }, (_, i) => {
      const p = shiftPeriod(anchor, i - 11)
      return { label: MONTHS_SHORT[p.bulan - 1], current: index.usage(id, p) }
    })
    let ytd = 0
    for (let m = 1; m <= now.bulan; m++) {
      const u = index.usage(id, { tahun: now.tahun, bulan: m })
      if (u !== null && u >= 0) ytd += u
    }
    return {
      rows,
      latest,
      lastUsage: latest ? index.usage(id, latest) : null,
      avg: latest ? index.averageUsage(id, shiftPeriod(latest, 1)) : null,
      ytd,
      year: now.tahun,
      chart,
      range: `${formatPeriod(shiftPeriod(anchor, -11), true)} – ${formatPeriod(anchor, true)}`,
    }
  }, [index, id])

  if (isLoading || loadingReadings) return <PageSkeleton />

  if (!warga) {
    return (
      <Card>
        <EmptyState
          icon={<UserX size={22} />}
          title="Warga tidak ditemukan"
          description="Data mungkin sudah dihapus."
          action={
            <Link to="/warga" className={buttonClass('primary')}>
              Kembali ke daftar warga
            </Link>
          }
        />
      </Card>
    )
  }

  // Tapping the badge opens the review dialog (mark as checked / correct the number).
  const IssueButton = ({ row }: { row: HistoryRow }) => (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault()
        e.stopPropagation()
        setReviewing({ warga, reading: row.reading, issue: row.issue!, usage: row.usage, average: index.averageUsage(warga.id, row.reading) })
      }}
      className="rounded-full focus-visible:outline-offset-1"
      title={row.reading.catatan_cek ?? undefined}
    >
      <StatusBadge status={row.reading.dicek_at ? 'checked' : row.issue!} />
    </button>
  )

  const columns: Column<HistoryRow>[] = [
    { key: 'periode', header: 'Periode', cell: (r) => <span className="font-medium text-ink">{formatPeriod(r.reading)}</span> },
    { key: 'meteran', header: 'Angka meteran', align: 'right', cell: (r) => <span className="tabular">{fmtNum(r.reading.meteran)}</span> },
    {
      key: 'usage',
      header: 'Pemakaian',
      align: 'right',
      cell: (r) => <span className={r.usage !== null && r.usage < 0 ? 'font-medium text-danger-text tabular' : 'tabular'}>{fmtM3(r.usage)}</span>,
    },
    {
      key: 'status',
      header: 'Catatan',
      cell: (r) => (r.issue ? <IssueButton row={r} /> : <span className="text-subtle">—</span>),
    },
    {
      key: 'foto',
      header: 'Foto',
      cell: (r) =>
        r.reading.foto_path ? (
          <PhotoThumb path={r.reading.foto_path} title={`${warga.blok} · ${formatPeriod(r.reading)}`} />
        ) : (
          <span className="text-subtle">—</span>
        ),
    },
    {
      key: 'edit',
      header: <span className="sr-only">Aksi</span>,
      align: 'right',
      cell: (r) => (
        <Link to={`/catat/${warga.id}${periodSearch(r.reading)}`} className={buttonClass('ghost', 'sm')}>
          Ubah
        </Link>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow={
          <Link to="/warga" className="inline-flex items-center gap-1 hover:text-ink">
            <ChevronLeft size={16} aria-hidden /> Warga & Meter
          </Link>
        }
        title={
          <span className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-soft text-sm font-semibold text-primary">{warga.blok}</span>
            {warga.nama}
          </span>
        }
        description={`ID meter ${warga.blok}${data.rows.length ? ` · ${data.rows.length} catatan sejak ${formatPeriod(data.rows[data.rows.length - 1].reading)}` : ''}`}
        actions={
          <>
            <Link to={`/catat/${warga.id}`} className={buttonClass('primary', 'md', 'flex-1 sm:flex-none')}>
              <Gauge size={16} aria-hidden /> Catat meter
            </Link>
            <Button icon={<Pencil size={16} />} onClick={() => setEditOpen(true)}>
              Ubah
            </Button>
            <Button icon={<Trash2 size={16} />} onClick={() => setDeleteOpen(true)} aria-label="Hapus warga" className="hover:text-danger-text">
              <span className="hidden sm:inline">Hapus</span>
            </Button>
          </>
        }
      />

      {queued.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-card border border-warning/30 bg-warning-soft p-3 text-sm text-warning-text" role="status">
          <Badge tone="warning">Belum terkirim</Badge>
          {queued.map((x) => `${formatPeriod(x, true)}: ${fmtNum(x.meteran)}`).join(' · ')} — tersimpan di perangkat, menunggu koneksi.
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4" aria-label="Ringkasan meter">
        <StatCard
          label="Meter terakhir"
          icon={<Gauge size={16} />}
          value={data.latest ? fmtNum(data.latest.meteran) : '—'}
          unit={data.latest ? 'm³' : undefined}
          hint={data.latest ? formatPeriod(data.latest) : 'Belum ada catatan'}
        />
        <StatCard
          label="Pemakaian terakhir"
          icon={<Droplets size={16} />}
          value={data.lastUsage === null ? '—' : fmtNum(data.lastUsage)}
          unit={data.lastUsage === null ? undefined : 'm³'}
          tone={data.lastUsage !== null && data.lastUsage < 0 ? 'danger' : 'primary'}
          hint={data.latest ? formatPeriod(data.latest) : undefined}
        />
        <StatCard
          label="Rata-rata 6 bulan"
          icon={<TrendingUp size={16} />}
          value={data.avg === null ? '—' : fmtNum(Math.round(data.avg))}
          unit={data.avg === null ? undefined : 'm³/bln'}
          tone="neutral"
        />
        <StatCard label={`Total ${data.year}`} icon={<Sigma size={16} />} value={fmtNum(data.ytd)} unit="m³" tone="neutral" />
      </section>

      <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-5">
        <Card className="self-start xl:col-span-2">
          <CardHeader title="Pemakaian 12 bulan" description={`m³ per bulan, ${data.range}`} />
          <div className="px-2 pb-4 pt-2 sm:px-4">
            <ConsumptionChart data={data.chart} currentLabel="Pemakaian" height={240} />
          </div>
        </Card>
        <Card className="overflow-hidden xl:col-span-3">
          <CardHeader title="Riwayat meter" description="Terbaru di atas" className="pb-4" />
          {data.rows.length === 0 ? (
            <EmptyState
              icon={<History size={22} />}
              title="Belum ada catatan meter"
              action={
                <Button variant="primary" onClick={() => navigate(`/catat/${warga.id}`)}>
                  Catat meter pertama
                </Button>
              }
            />
          ) : (
            <div className="border-t border-line">
              <DataTable
                caption={`Riwayat meter ${warga.blok}`}
                rows={data.rows}
                columns={columns}
                rowKey={(r) => `${r.reading.tahun}-${r.reading.bulan}`}
                pageSize={12}
                mobileCard={(r) => (
                  <div className="flex items-center gap-3 px-4 py-3">
                    {r.reading.foto_path && <PhotoThumb path={r.reading.foto_path} title={`${warga.blok} · ${formatPeriod(r.reading)}`} />}
                    <Link to={`/catat/${warga.id}${periodSearch(r.reading)}`} className="min-w-0 flex-1 rounded-md">
                      <span className="block font-medium text-ink">{formatPeriod(r.reading)}</span>
                      <span className="block text-[13px] text-muted tabular">Meteran {fmtNum(r.reading.meteran)}</span>
                    </Link>
                    {r.issue && <IssueButton row={r} />}
                    <span className={r.usage !== null && r.usage < 0 ? 'font-semibold text-danger-text tabular' : 'font-semibold text-ink tabular'}>
                      {fmtM3(r.usage)}
                    </span>
                  </div>
                )}
              />
            </div>
          )}
        </Card>
      </div>

      <CheckIssueDialog target={reviewing} onClose={() => setReviewing(null)} />
      <WargaForm open={editOpen} onClose={() => setEditOpen(false)} warga={warga} existing={wargas ?? []} />
      <DeleteWargaDialog
        warga={deleteOpen ? warga : null}
        readingCount={data.rows.length}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => navigate('/warga', { replace: true })}
      />
    </>
  )
}
