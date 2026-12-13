import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CalendarCheck,
  ClipboardList,
  Droplets,
  FileText,
  Gauge,
  History,
  TriangleAlert,
  UserPlus,
  Users,
} from 'lucide-react'
import { useIsNoWater, useReadingIndex, useReadings, useWargaList } from '../hooks/useData'
import { usePeriodParam } from '../hooks/usePeriodParam'
import { Card, CardHeader, PageHeader } from '../components/ui/Card'
import { StatCard } from '../components/ui/StatCard'
import { PeriodPicker } from '../components/ui/FilterControls'
import { EmptyState } from '../components/ui/EmptyState'
import { Skeleton } from '../components/ui/Skeleton'
import { StatusBadge } from '../components/ui/StatusBadge'
import { ConsumptionChart } from '../components/domain/ConsumptionChart'
import { InstallCard } from '../components/domain/InstallCard'
import { CheckIssueDialog, type IssueTarget } from '../components/domain/CheckIssueDialog'
import { fmtM3, fmtNum, initials, pctChange, timeAgo } from '../lib/format'
import { MONTHS_SHORT, formatPeriod, periodSearch, prevPeriod } from '../lib/period'
import { buttonClass } from '../lib/cn'

export default function Dashboard() {
  const [period, setPeriod] = usePeriodParam()
  const { data: wargas, isLoading: loadingWarga } = useWargaList()
  const { data: readings, isLoading: loadingReadings, isError } = useReadings()
  const index = useReadingIndex()
  const isNoWater = useIsNoWater()
  const loading = loadingWarga || loadingReadings
  const [reviewing, setReviewing] = useState<IssueTarget | null>(null)
  const [showChecked, setShowChecked] = useState(false)

  const stats = useMemo(() => {
    const list = wargas ?? []
    const ids = list.map((w) => w.id)
    const prev = prevPeriod(period)
    // Houses without water use are not required each month.
    const required = list.filter((w) => !isNoWater(w))
    const recorded = required.filter((w) => index.get(w.id, period)).length
    const now = index.total(ids, period)
    const before = index.total(ids, prev)
    let ytd = 0
    for (let m = 1; m <= period.bulan; m++) ytd += index.total(ids, { tahun: period.tahun, bulan: m }).total

    const issues: IssueTarget[] = list.flatMap((w) => {
      const raw = index.issue(w.id, period)
      const issue = raw === 'spike' && isNoWater(w) ? null : raw
      const reading = index.get(w.id, period)
      return issue && reading
        ? [{ warga: w, reading, issue, usage: index.usage(w.id, period), average: index.averageUsage(w.id, period) }]
        : []
    })
    const top = list
      .map((w) => ({ warga: w, usage: index.usage(w.id, period) }))
      .filter((x): x is { warga: typeof x.warga; usage: number } => x.usage !== null && x.usage >= 0)
      .sort((a, b) => b.usage - a.usage)
      .slice(0, 5)

    const chart = Array.from({ length: 12 }, (_, i) => {
      const cur = index.total(ids, { tahun: period.tahun, bulan: i + 1 })
      const old = index.total(ids, { tahun: period.tahun - 1, bulan: i + 1 })
      return { label: MONTHS_SHORT[i], current: cur.count ? cur.total : null, previous: old.count ? old.total : null }
    })

    return { total: required.length, registered: list.length, recorded, pending: required.length - recorded, now, before, ytd, issues, top, chart }
  }, [wargas, index, period, isNoWater])

  const recent = useMemo(
    () =>
      (readings ?? [])
        .filter((r) => r.created_at)
        .sort((a, b) => (b.created_at! > a.created_at! ? 1 : -1))
        .slice(0, 6),
    [readings],
  )

  const openIssues = stats.issues.filter((t) => !t.reading.dicek_at)
  const checkedCount = stats.issues.length - openIssues.length
  const progress = stats.total ? Math.round((stats.recorded / stats.total) * 100) : 0
  const catatLink = `/catat${periodSearch(period)}`
  const hasAnyReading = (readings?.length ?? 0) > 0

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`Ringkasan pencatatan dan pemakaian air — ${formatPeriod(period)}`}
        actions={<PeriodPicker value={period} onChange={setPeriod} years={index.years} className="w-full sm:w-auto" />}
      />

      {isError && !readings && (
        <div role="alert" className="mb-4 rounded-card border border-danger/20 bg-danger-soft p-4 text-sm text-danger-text">
          Data meteran tidak dapat dimuat. Periksa koneksi lalu muat ulang halaman.
        </div>
      )}

      <InstallCard />

      {/* Overview */}
      <section aria-label="Ringkasan" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Rumah tercatat"
          icon={<CalendarCheck size={16} />}
          value={
            <>
              {stats.recorded}
              <span className="text-base font-medium text-muted">/{stats.total}</span>
            </>
          }
          loading={loading}
          to={catatLink}
          tone="success"
        >
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Progres pencatatan">
            <div className="h-full rounded-full bg-success transition-all" style={{ width: `${progress}%` }} />
          </div>
        </StatCard>
        <StatCard
          label="Belum dicatat"
          icon={<ClipboardList size={16} />}
          value={stats.pending}
          unit="rumah"
          tone={stats.pending ? 'warning' : 'neutral'}
          loading={loading}
          to={`${catatLink}&filter=belum`}
          hint={stats.pending ? 'Ketuk untuk mulai mencatat' : 'Semua rumah sudah tercatat'}
        />
        <StatCard
          label={`Pemakaian ${formatPeriod(period, true)}`}
          icon={<Droplets size={16} />}
          value={fmtNum(stats.now.total)}
          unit="m³"
          loading={loading}
          change={stats.before.count && stats.now.count >= stats.before.count ? pctChange(stats.now.total, stats.before.total) : null}
          hint={
            stats.before.count && stats.now.count >= stats.before.count
              ? `vs ${fmtM3(stats.before.total)} bulan lalu`
              : `dari ${stats.now.count} rumah — belum lengkap`
          }
        />
        <StatCard
          label={`Total ${period.tahun} s.d. ${MONTHS_SHORT[period.bulan - 1]}`}
          icon={<Gauge size={16} />}
          value={fmtNum(stats.ytd)}
          unit="m³"
          tone="neutral"
          loading={loading}
          hint={`${stats.registered} rumah terdaftar`}
        />
      </section>

      <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-3">
        {/* Chart */}
        <Card className="xl:col-span-2">
          <CardHeader title="Pemakaian bulanan" description={`Total m³ seluruh rumah, ${period.tahun}`} />
          <div className="px-2 pb-4 pt-2 sm:px-4">
            {loading ? (
              <Skeleton className="mx-2 h-[280px]" />
            ) : hasAnyReading ? (
              <ConsumptionChart
                data={stats.chart}
                currentLabel={String(period.tahun)}
                previousLabel={String(period.tahun - 1)}
                highlight={period.bulan - 1}
              />
            ) : (
              <EmptyState
                icon={<Droplets size={22} />}
                title="Belum ada data meteran"
                description="Grafik muncul setelah meteran dicatat minimal dua bulan berturut-turut."
                action={
                  <Link to={catatLink} className={buttonClass('primary')}>
                    Catat meter sekarang
                  </Link>
                }
              />
            )}
          </div>
        </Card>

        {/* Quick actions */}
        <Card>
          <CardHeader title="Aksi cepat" />
          <div className="grid grid-cols-2 gap-2 p-4 sm:p-5">
            {[
              { to: catatLink, icon: Gauge, label: 'Catat meter', primary: true },
              { to: '/warga?tambah=1', icon: UserPlus, label: 'Tambah warga' },
              { to: '/warga', icon: Users, label: 'Daftar warga' },
              { to: '/laporan', icon: FileText, label: 'Buat laporan' },
            ].map(({ to, icon: Icon, label, primary }) => (
              <Link
                key={label}
                to={to}
                className={
                  primary
                    ? 'flex min-h-[84px] flex-col justify-between rounded-xl bg-primary p-3 text-sm font-medium text-white transition-colors hover:bg-primary-hover'
                    : 'flex min-h-[84px] flex-col justify-between rounded-xl border border-line p-3 text-sm font-medium text-ink transition-colors hover:border-slate-300 hover:bg-slate-50'
                }
              >
                <Icon size={20} aria-hidden className={primary ? '' : 'text-primary'} />
                {label}
              </Link>
            ))}
          </div>
        </Card>

        {/* Needs attention */}
        <Card>
          <CardHeader
            title="Perlu dicek"
            description={`Meteran turun atau pemakaian melonjak — ${formatPeriod(period, true)}`}
            action={openIssues.length > 0 && <TriangleAlert size={18} className="text-warning" aria-hidden />}
          />
          <div className="p-2 sm:p-3">
            {loading ? (
              <Skeleton className="m-2 h-24" />
            ) : stats.issues.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-muted">Tidak ada data yang janggal di {formatPeriod(period)}.</p>
            ) : (
              <>
                {openIssues.length === 0 && (
                  <p className="px-2 py-4 text-center text-sm text-muted">Semua sudah dicek.</p>
                )}
                <ul>
                  {(showChecked ? stats.issues : openIssues).map((t) => (
                    <li key={t.warga.id}>
                      <button
                        type="button"
                        onClick={() => setReviewing(t)}
                        className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-slate-50"
                      >
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-xs font-semibold text-ink">
                          {initials(t.warga.blok)}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-ink">{t.warga.nama}</span>
                          <span className="block truncate text-xs text-muted tabular">
                            {fmtM3(t.usage)}
                            {t.average !== null && ` · rata-rata ${fmtM3(Math.round(t.average))}`}
                          </span>
                        </span>
                        <StatusBadge status={t.reading.dicek_at ? 'checked' : t.issue} />
                      </button>
                    </li>
                  ))}
                </ul>
                {checkedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowChecked((v) => !v)}
                    className="mt-1 w-full rounded-lg px-2 py-2 text-sm font-medium text-primary hover:bg-slate-50"
                  >
                    {showChecked ? 'Sembunyikan yang sudah dicek' : `Tampilkan ${checkedCount} yang sudah dicek`}
                  </button>
                )}
              </>
            )}
          </div>
        </Card>

        {/* Top consumers */}
        <Card>
          <CardHeader title="Pemakaian tertinggi" description={formatPeriod(period)} />
          <div className="p-4 sm:p-5">
            {loading ? (
              <Skeleton className="h-28" />
            ) : stats.top.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">Belum ada pemakaian yang bisa dihitung untuk periode ini.</p>
            ) : (
              <ol className="space-y-3">
                {stats.top.map(({ warga, usage }) => (
                  <li key={warga.id}>
                    <Link to={`/warga/${warga.id}`} className="group block">
                      <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                        <span className="truncate text-ink group-hover:text-primary">
                          <span className="font-medium">{warga.blok}</span> · {warga.nama}
                        </span>
                        <span className="shrink-0 font-medium text-ink tabular">{fmtM3(usage)}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${Math.max(4, (usage / (stats.top[0].usage || 1)) * 100)}%` }}
                        />
                      </div>
                    </Link>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </Card>

        {/* Recent activity */}
        <Card>
          <CardHeader
            title="Pencatatan terbaru"
            action={
              <Link to="/riwayat" className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline">
                Riwayat <ArrowRight size={14} aria-hidden />
              </Link>
            }
          />
          <div className="p-2 sm:p-3">
            {loading ? (
              <Skeleton className="m-2 h-28" />
            ) : recent.length === 0 ? (
              <EmptyState icon={<History size={20} />} title="Belum ada aktivitas" className="py-6" />
            ) : (
              <ul>
                {recent.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 rounded-lg p-2">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-soft text-xs font-semibold text-primary">
                      {r.warga ? initials(r.warga.blok) : '—'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{r.warga?.nama ?? 'Warga dihapus'}</span>
                      <span className="block text-xs text-muted">
                        {formatPeriod(r, true)} · {timeAgo(r.created_at)}
                      </span>
                    </span>
                    <span className="text-sm font-medium text-ink tabular">{fmtNum(r.meteran)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>

      <CheckIssueDialog target={reviewing} onClose={() => setReviewing(null)} />
    </>
  )
}
