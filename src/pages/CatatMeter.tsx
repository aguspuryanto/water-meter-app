import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Camera, ChevronRight, ListChecks, Rows3, SearchX, Users } from 'lucide-react'
import { useIsNoWater, useReadingIndex, useReadings, useSaveReading, useWargaList } from '../hooks/useData'
import { usePeriodParam } from '../hooks/usePeriodParam'
import { useReadingQueue } from '../hooks/useStores'
import { useToast } from '../hooks/useToast'
import { Card, PageHeader } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { ListSkeleton } from '../components/ui/Skeleton'
import { PeriodPicker, Segmented } from '../components/ui/FilterControls'
import { SearchInput } from '../components/ui/SearchInput'
import { StatusBadge, type ReadingStatus } from '../components/ui/StatusBadge'
import { fmtNum, initials } from '../lib/format'
import { formatPeriod, periodSearch, type Period } from '../lib/period'
import { queueKey, type QueuedReading } from '../lib/offlineQueue'
import { parseMeterInput, readingContext, validateReading, type ReadingContext } from '../lib/reading'
import { buttonClass, cn } from '../lib/cn'
import type { Warga } from '../types'

type Filter = 'all' | 'todo' | 'done'
type Mode = 'list' | 'batch'
const MODE_KEY = 'wm.catatMode'

interface Row {
  warga: Warga
  ctx: ReadingContext
  queued?: QueuedReading
  status: ReadingStatus
  value?: number
  usage: number | null
  /** House does not use water: not required each month. */
  noWater: boolean
}

export default function CatatMeter() {
  const [period, setPeriod] = usePeriodParam()
  const [params] = useSearchParams()
  const { data: wargas, isLoading } = useWargaList()
  const { isLoading: loadingReadings } = useReadings()
  const index = useReadingIndex()
  const queue = useReadingQueue()
  const isNoWater = useIsNoWater()

  const [mode, setModeState] = useState<Mode>(() => (localStorage.getItem(MODE_KEY) === 'batch' ? 'batch' : 'list'))
  const [filter, setFilter] = useState<Filter>(params.get('filter') === 'belum' ? 'todo' : 'all')
  const [q, setQ] = useState('')

  const setMode = (m: Mode) => {
    localStorage.setItem(MODE_KEY, m)
    setModeState(m)
  }

  const rows: Row[] = useMemo(() => {
    const byKey = new Map(queue.map((x) => [x.key, x]))
    return (wargas ?? []).map((w) => {
      const ctx = readingContext(index, w.id, period)
      const queued = byKey.get(queueKey({ warga_id: w.id, ...period }))
      const value = queued?.meteran ?? ctx.existing?.meteran
      const usage = value !== undefined && ctx.previous ? value - ctx.previous.meteran : null
      const noWater = isNoWater(w)
      const rawIssue = ctx.existing && !queued ? index.issue(w.id, period) : null
      const issue = noWater && rawIssue === 'spike' ? null : rawIssue
      const flag: ReadingStatus | null = issue ? (ctx.existing?.dicek_at ? 'checked' : issue) : null
      const status: ReadingStatus = queued ? (queued.status === 'conflict' ? 'conflict' : 'queued') : flag ?? (ctx.existing ? 'recorded' : noWater ? 'nowater' : 'pending')
      return { warga: w, ctx, queued, status, value, usage, noWater }
    })
  }, [wargas, index, queue, period, isNoWater])

  // Houses without water use are not required every month.
  const required = rows.filter((r) => !r.noWater)
  const done = required.filter((r) => r.value !== undefined).length
  const total = required.length
  const exempt = rows.length - required.length
  const firstTodo = required.find((r) => r.value === undefined)

  const visible = useMemo(() => {
    const term = q.trim().toLowerCase()
    return rows.filter(
      (r) =>
        (!term || `${r.warga.blok} ${r.warga.nama}`.toLowerCase().includes(term)) &&
        (filter === 'all' || (filter === 'todo' ? r.value === undefined && !r.noWater : r.value !== undefined)),
    )
  }, [rows, q, filter])

  const loading = isLoading || loadingReadings
  const pct = total ? Math.round((done / total) * 100) : 0

  return (
    <>
      <PageHeader
        title="Catat Meter"
        description="Pilih rumah, isi angka meteran, simpan."
        actions={<PeriodPicker value={period} onChange={setPeriod} years={index.years} className="w-full sm:w-auto" />}
      />

      {/* Progress */}
      <Card className="mb-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted">{formatPeriod(period)}</p>
            <p className="text-lg font-semibold text-ink tabular">
              {done} dari {total} rumah tercatat
            </p>
            {exempt > 0 && <p className="text-[13px] text-muted">{exempt} rumah tidak memakai air tidak wajib dicatat</p>}
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progres pencatatan">
              <div className="h-full rounded-full bg-success transition-all" style={{ width: `${pct}%` }} />
            </div>
          </div>
          {firstTodo && mode === 'list' && (
            <Link to={`/catat/${firstTodo.warga.id}${periodSearch(period)}`} className={buttonClass('primary', 'lg', 'w-full sm:w-auto')}>
              Mulai dari {firstTodo.warga.blok}
              <ArrowRight size={18} aria-hidden />
            </Link>
          )}
        </div>
      </Card>

      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput value={q} onChange={setQ} label="Cari rumah" placeholder="Cari nama atau blok…" className="flex-1" />
        <div className="flex gap-2">
          <Segmented
            label="Filter status"
            value={filter}
            onChange={setFilter}
            className="flex-1 sm:flex-none"
            options={[
              { value: 'all', label: `Semua ${rows.length}` },
              { value: 'todo', label: `Belum ${total - done}` },
              { value: 'done', label: `Sudah ${done}` },
            ]}
          />
          <Segmented
            label="Tampilan"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'list', label: <ListChecks size={16} aria-label="Per rumah" /> },
              { value: 'batch', label: <Rows3 size={16} aria-label="Isi cepat semua rumah" /> },
            ]}
          />
        </div>
      </div>

      {loading ? (
        <ListSkeleton rows={8} />
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Users size={22} />}
            title="Belum ada warga"
            description="Tambahkan warga terlebih dahulu sebelum mencatat meter."
            action={
              <Link to="/warga?tambah=1" className={buttonClass('primary')}>
                Tambah warga
              </Link>
            }
          />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<SearchX size={22} />}
            title={filter === 'todo' && !q ? 'Semua rumah sudah tercatat' : 'Tidak ada hasil'}
            description={filter === 'todo' && !q ? `Pencatatan ${formatPeriod(period)} selesai.` : 'Coba kata kunci atau filter lain.'}
          />
        </Card>
      ) : mode === 'list' ? (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {visible.map((r) => (
              <li key={r.warga.id}>
                <Link
                  to={`/catat/${r.warga.id}${periodSearch(period)}`}
                  className="flex min-h-[72px] items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 active:bg-slate-100 sm:px-5"
                >
                  <span
                    className={cn(
                      'grid h-11 w-11 shrink-0 place-items-center rounded-xl text-sm font-semibold',
                      r.value !== undefined ? 'bg-success-soft text-success-text' : 'bg-slate-100 text-ink',
                    )}
                  >
                    {initials(r.warga.blok)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{r.warga.nama}</span>
                    <span className="block text-[13px] text-muted tabular">
                      Lalu {r.ctx.previous ? fmtNum(r.ctx.previous.meteran) : '—'}
                      {r.value !== undefined && <> → {fmtNum(r.value)}</>}
                      {(r.ctx.existing?.foto_path || r.queued?.hasPhoto) && (
                        <Camera size={13} className="ml-1.5 inline -translate-y-px text-subtle" aria-label="ada foto" />
                      )}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1">
                    {r.usage !== null && <span className="text-sm font-semibold text-ink tabular">{fmtNum(r.usage)} m³</span>}
                    <StatusBadge status={r.status} />
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-subtle" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <BatchEntry key={`${period.tahun}-${period.bulan}`} rows={visible} allRows={rows} period={period} />
      )}
    </>
  )
}

/**
 * "Isi cepat": the original enter-everything-then-save workflow, now with validation.
 * Only changed values are saved; an empty field is never saved as 0.
 */
function BatchEntry({ rows, allRows, period }: { rows: Row[]; allRows: Row[]; period: Period }) {
  const save = useSaveReading()
  const toast = useToast()
  const [values, setValues] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const original = (r: Row) => (r.value !== undefined ? String(r.value) : '')
  const current = (r: Row) => values[r.warga.id] ?? original(r)

  const changes = allRows
    .map((r) => {
      const raw = current(r)
      const value = parseMeterInput(raw)
      const changed = raw !== original(r) && value !== null && value !== r.value
      return { r, value, changed, v: validateReading(value, r.ctx) }
    })
    .filter((c) => c.changed)
  const invalid = changes.filter((c) => c.v.error)

  const saveAll = async () => {
    setSaving(true)
    const results = await Promise.allSettled(
      changes.map(({ r, value }) =>
        save.mutateAsync({ warga_id: r.warga.id, bulan: period.bulan, tahun: period.tahun, meteran: value!, base: r.ctx.existing?.meteran ?? null }),
      ),
    )
    setSaving(false)
    const server = results.filter((x) => x.status === 'fulfilled' && x.value.outcome === 'server').length
    const queued = results.filter((x) => x.status === 'fulfilled' && x.value.outcome === 'queued').length
    const failed = results.filter((x) => x.status === 'rejected').length
    // Keep only failed inputs so nothing typed is lost.
    setValues((prev) => {
      const next: Record<string, string> = {}
      results.forEach((x, i) => {
        if (x.status === 'rejected') next[changes[i].r.warga.id] = prev[changes[i].r.warga.id]
      })
      return next
    })
    if (failed) toast({ tone: 'error', title: `${failed} meteran gagal disimpan`, description: 'Angka yang gagal masih ada di form. Coba simpan lagi.' })
    if (queued) toast({ tone: 'warning', title: `${queued} meteran disimpan di perangkat`, description: 'Belum terkirim. Akan dikirim otomatis saat online.' })
    if (server) toast({ tone: 'success', title: `${server} meteran tersimpan di server`, description: formatPeriod(period) })
  }

  return (
    <>
      <Card className="overflow-hidden">
        <div className="hidden grid-cols-[1fr_7rem_9rem_6rem] gap-3 border-b border-line bg-slate-50/70 px-5 py-2.5 text-xs font-medium uppercase tracking-wide text-muted md:grid">
          <span>Rumah</span>
          <span className="text-right">Lalu</span>
          <span>Meteran {formatPeriod(period, true)}</span>
          <span className="text-right">Pemakaian</span>
        </div>
        <ul className="divide-y divide-line">
          {rows.map((r) => {
            const raw = current(r)
            const value = parseMeterInput(raw)
            const v = validateReading(value, r.ctx)
            const id = `batch-${r.warga.id}`
            const dirty = raw !== original(r)
            return (
              <li key={r.warga.id} className="grid grid-cols-[1fr_8.5rem] items-center gap-x-3 gap-y-1 px-4 py-3 md:grid-cols-[1fr_7rem_9rem_6rem] md:px-5">
                <label htmlFor={id} className="min-w-0">
                  <span className="block truncate font-medium text-ink">
                    {r.warga.blok} · {r.warga.nama}
                  </span>
                  <span className="block text-[13px] text-muted tabular md:hidden">
                    Lalu {r.ctx.previous ? fmtNum(r.ctx.previous.meteran) : '—'}
                    {v.usage !== null && !v.error && <> · {fmtNum(v.usage)} m³</>}
                  </span>
                </label>
                <span className="hidden text-right text-sm text-muted tabular md:block">{r.ctx.previous ? fmtNum(r.ctx.previous.meteran) : '—'}</span>
                <input
                  id={id}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  enterKeyHint="next"
                  autoComplete="off"
                  className={cn('input text-right text-base font-medium tabular', dirty && !v.error && 'border-primary/60 bg-primary-soft/40')}
                  value={raw}
                  aria-invalid={!!v.error}
                  aria-describedby={v.error || v.warning ? `${id}-msg` : undefined}
                  onChange={(e) => setValues((s) => ({ ...s, [r.warga.id]: e.target.value.replace(/[^\d.\s]/g, '') }))}
                />
                <span className={cn('hidden text-right text-sm font-medium tabular md:block', v.error ? 'text-danger-text' : 'text-ink')}>
                  {v.usage === null ? '—' : `${fmtNum(v.usage)} m³`}
                </span>
                {(v.error || v.warning) && (
                  <p id={`${id}-msg`} className={cn('col-span-full text-[13px]', v.error ? 'text-danger-text' : 'text-warning-text')}>
                    {v.error ?? v.warning}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      </Card>

      {/* Sticky action bar */}
      <div className="sticky bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+0.75rem)] z-20 mt-4 lg:bottom-4">
        <div className="card flex items-center gap-3 p-3 shadow-pop">
          <p className="min-w-0 flex-1 text-sm text-muted">
            {changes.length === 0 ? (
              'Belum ada perubahan'
            ) : invalid.length ? (
              <span className="text-danger-text">{invalid.length} angka perlu diperbaiki</span>
            ) : (
              <>
                <span className="font-semibold text-ink">{changes.length}</span> perubahan siap disimpan
              </>
            )}
          </p>
          <Button onClick={() => setValues({})} disabled={saving || changes.length === 0}>
            Reset
          </Button>
          <Button variant="primary" onClick={saveAll} loading={saving} disabled={changes.length === 0 || invalid.length > 0}>
            Simpan semua
          </Button>
        </div>
      </div>
    </>
  )
}
