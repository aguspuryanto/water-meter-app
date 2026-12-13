import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowRight, CheckCircle2, ChevronLeft, ChevronRight, CloudOff, PartyPopper, UserX } from 'lucide-react'
import { useIsNoWater, useReadingIndex, useReadings, useSaveReading, useWargaList, type SaveOutcome } from '../hooks/useData'
import { usePeriodParam } from '../hooks/usePeriodParam'
import { useReadingQueue } from '../hooks/useStores'
import { useToast } from '../hooks/useToast'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'
import { PeriodPicker } from '../components/ui/FilterControls'
import { MeterReadingForm } from '../components/domain/MeterReadingForm'
import { errorMessage } from '../lib/errors'
import { fmtNum } from '../lib/format'
import { formatPeriod, periodSearch } from '../lib/period'
import { queueKey } from '../lib/offlineQueue'
import { readingContext } from '../lib/reading'
import { buttonClass } from '../lib/cn'

interface Saved {
  outcome: SaveOutcome
  value: number
  usage: number | null
  withPhoto: boolean
}

export default function CatatForm() {
  const { wargaId = '' } = useParams()
  const navigate = useNavigate()
  const [period, setPeriod] = usePeriodParam()
  const { data: wargas, isLoading } = useWargaList()
  const { isLoading: loadingReadings } = useReadings()
  const index = useReadingIndex()
  const queue = useReadingQueue()
  const save = useSaveReading()
  const toast = useToast()
  const isNoWater = useIsNoWater()
  const [saved, setSaved] = useState<{ key: string; result: Saved } | null>(null)

  const list = useMemo(() => wargas ?? [], [wargas])
  const pos = list.findIndex((w) => w.id === wargaId)
  const warga = list[pos]
  const key = queueKey({ warga_id: wargaId, ...period })
  const queued = queue.find((q) => q.key === key)
  const ctx = useMemo(() => readingContext(index, wargaId, period), [index, wargaId, period])

  const queuedKeys = useMemo(() => new Set(queue.map((q) => q.key)), [queue])
  const isDone = (id: string) => !!index.get(id, period) || queuedKeys.has(queueKey({ warga_id: id, ...period }))
  // Houses without water use are not required, so "Lanjut" skips them.
  const required = list.filter((w) => !isNoWater(w))
  const nextTodo = list.length
    ? [...list.slice(pos + 1), ...list.slice(0, Math.max(pos, 0))].find((w) => !isNoWater(w) && !isDone(w.id))
    : undefined
  const doneCount = required.filter((w) => isDone(w.id)).length

  const linkTo = (id: string) => `/catat/${id}${periodSearch(period)}`
  const result = saved?.key === key ? saved.result : null

  if (isLoading || loadingReadings) {
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-[420px] rounded-card" />
      </div>
    )
  }

  if (!warga) {
    return (
      <Card className="mx-auto max-w-xl">
        <EmptyState
          icon={<UserX size={22} />}
          title="Warga tidak ditemukan"
          action={
            <Link to={`/catat${periodSearch(period)}`} className={buttonClass('primary')}>
              Kembali ke daftar
            </Link>
          }
        />
      </Card>
    )
  }

  const onSubmit = (value: number, photo: Blob | null) => {
    save.mutate(
      {
        warga_id: warga.id,
        bulan: period.bulan,
        tahun: period.tahun,
        meteran: value,
        base: ctx.existing?.meteran ?? null,
        photo: photo ?? undefined,
        existing: ctx.existing,
      },
      {
        onSuccess: ({ outcome }) => {
          setSaved({ key, result: { outcome, value, usage: ctx.previous ? value - ctx.previous.meteran : null, withPhoto: !!photo } })
          window.scrollTo({ top: 0 })
        },
        onError: (e) => toast({ tone: 'error', title: 'Meteran gagal disimpan', description: `${errorMessage(e)} Angka yang Anda isi masih ada di form.` }),
      },
    )
  }

  const prev = list[(pos - 1 + list.length) % list.length]
  const next = list[(pos + 1) % list.length]

  return (
    <div className="mx-auto max-w-xl">
      {/* Top bar: back, position, prev/next house */}
      <div className="mb-3 flex items-center gap-2">
        <Link to={`/catat${periodSearch(period)}`} className={buttonClass('ghost', 'md', '-ml-3 mr-auto px-3')}>
          <ChevronLeft size={18} aria-hidden /> Daftar
        </Link>
        <span className="text-sm text-muted tabular" aria-label={`Rumah ${pos + 1} dari ${list.length}`}>
          {pos + 1} / {list.length}
        </span>
        <Link to={linkTo(prev.id)} className={buttonClass('secondary', 'icon')} aria-label={`Rumah sebelumnya: ${prev.blok}`}>
          <ChevronLeft size={18} />
        </Link>
        <Link to={linkTo(next.id)} className={buttonClass('secondary', 'icon')} aria-label={`Rumah berikutnya: ${next.blok}`}>
          <ChevronRight size={18} />
        </Link>
      </div>

      <Card className="overflow-hidden">
        {/* Who */}
        <div className="flex items-center gap-3 border-b border-line px-4 py-4 sm:px-6">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary text-base font-semibold text-white">{warga.blok}</span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold text-ink">{warga.nama}</h1>
            <p className="text-sm text-muted">
              Meter {warga.blok} · {formatPeriod(period)}
            </p>
          </div>
        </div>

        {result ? (
          <SavedPanel
            result={result}
            periodLabel={formatPeriod(period)}
            onEdit={() => setSaved(null)}
            next={nextTodo ? { label: `${nextTodo.blok} · ${nextTodo.nama}`, onClick: () => navigate(linkTo(nextTodo.id)) } : undefined}
            listHref={`/catat${periodSearch(period)}`}
            done={doneCount}
            total={required.length}
          />
        ) : (
          <MeterReadingForm
            key={`${key}:${ctx.existing?.meteran ?? ''}:${queued?.meteran ?? ''}`}
            period={period}
            ctx={ctx}
            queued={queued}
            noWater={isNoWater(warga)}
            saving={save.isPending}
            photoTitle={`${warga.blok} · ${warga.nama} — ${formatPeriod(period)}`}
            onSubmit={onSubmit}
          />
        )}
      </Card>

      <details className="mt-4 rounded-card border border-line bg-surface px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium text-muted">Ganti periode ({formatPeriod(period)})</summary>
        <PeriodPicker value={period} onChange={setPeriod} years={index.years} className="mt-3" />
        {ctx.next && (
          <p className="mt-2 text-muted">Anda sedang mengoreksi bulan lama. Angka harus di antara bulan sebelum dan sesudahnya.</p>
        )}
      </details>
    </div>
  )
}

function SavedPanel({
  result,
  periodLabel,
  onEdit,
  next,
  listHref,
  done,
  total,
}: {
  result: Saved
  periodLabel: string
  onEdit: () => void
  next?: { label: string; onClick: () => void }
  listHref: string
  done: number
  total: number
}) {
  const onServer = result.outcome === 'server'
  return (
    <div className="px-4 py-6 sm:px-6" role="status">
      <div className="flex flex-col items-center text-center">
        <span className={onServer ? 'text-success' : 'text-warning'}>
          {onServer ? <CheckCircle2 size={44} aria-hidden /> : <CloudOff size={44} aria-hidden />}
        </span>
        <h2 className="mt-3 text-lg font-semibold text-ink">{onServer ? 'Meteran tersimpan' : 'Disimpan di perangkat'}</h2>
        <p className="mt-1 max-w-sm text-sm text-muted">
          {onServer
            ? `Data ${periodLabel}${result.withPhoto ? ' beserta foto' : ''} sudah tersimpan di server.`
            : 'Belum terkirim ke server. Data akan dikirim otomatis saat koneksi kembali — jangan hapus data browser.'}
        </p>
        <dl className="mt-5 grid w-full grid-cols-2 gap-3">
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-[13px] text-muted">Angka meteran</dt>
            <dd className="text-xl font-semibold text-ink tabular">{fmtNum(result.value)}</dd>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <dt className="text-[13px] text-muted">Pemakaian</dt>
            <dd className="text-xl font-semibold text-ink tabular">{result.usage === null ? '—' : `${fmtNum(result.usage)} m³`}</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm text-muted tabular">
          {done} dari {total} rumah tercatat
        </p>
      </div>

      <div className="mt-5 space-y-2">
        {next ? (
          <button onClick={next.onClick} className={buttonClass('primary', 'lg', 'w-full')} autoFocus>
            <span className="truncate">Lanjut: {next.label}</span>
            <ArrowRight size={18} aria-hidden />
          </button>
        ) : (
          <p className="flex items-center justify-center gap-2 rounded-xl bg-success-soft p-3 text-sm font-medium text-success-text">
            <PartyPopper size={18} aria-hidden /> Semua rumah sudah tercatat untuk {periodLabel}.
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button onClick={onEdit} className={buttonClass('secondary')}>
            Ubah angka
          </button>
          <Link to={listHref} className={buttonClass('secondary')}>
            Ke daftar
          </Link>
        </div>
      </div>
    </div>
  )
}
