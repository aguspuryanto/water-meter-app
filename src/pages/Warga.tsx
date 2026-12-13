import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ChevronRight, Database, Gauge, Pencil, Plus, SearchX, Trash2, Users } from 'lucide-react'
import { useIsNoWater, useReadingIndex, useReadings, useWargaList } from '../hooks/useData'
import { useReadingQueue } from '../hooks/useStores'
import { useToast } from '../hooks/useToast'
import { wargaApi } from '../services/api'
import { WARGA_SEED_DATA, type Warga as WargaT } from '../types'
import { Card, PageHeader } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { SearchInput } from '../components/ui/SearchInput'
import { FilterDropdown } from '../components/ui/FilterControls'
import { DataTable, type Column } from '../components/ui/DataTable'
import { EmptyState } from '../components/ui/EmptyState'
import { ListSkeleton } from '../components/ui/Skeleton'
import { StatusBadge, type ReadingStatus } from '../components/ui/StatusBadge'
import { ConfirmDialog } from '../components/ui/Modal'
import { WargaForm } from '../components/domain/WargaForm'
import { DeleteWargaDialog } from '../components/domain/DeleteWargaDialog'
import { errorMessage } from '../lib/errors'
import { fmtM3, fmtNum, initials } from '../lib/format'
import { currentPeriod, formatPeriod, periodSearch } from '../lib/period'
import { queueKey } from '../lib/offlineQueue'
import { buttonClass } from '../lib/cn'
import type { ReadingRow } from '../lib/usage'

interface Row {
  warga: WargaT
  latest?: ReadingRow
  lastUsage: number | null
  status: ReadingStatus
}

type StatusFilter = 'all' | 'recorded' | 'pending'

export default function Warga() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const { data: wargas, isLoading, isError, refetch } = useWargaList()
  const { data: readings } = useReadings()
  const index = useReadingIndex()
  const queue = useReadingQueue()
  const isNoWater = useIsNoWater()
  const [period] = useState(currentPeriod)

  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [editing, setEditing] = useState<WargaT | null>(null)
  const [deleting, setDeleting] = useState<WargaT | null>(null)
  const [seedOpen, setSeedOpen] = useState(false)
  const addOpen = params.get('tambah') === '1'
  const formOpen = addOpen || !!editing

  const closeForm = () => {
    setEditing(null)
    if (addOpen) setParams((p) => (p.delete('tambah'), p), { replace: true })
  }

  const rows: Row[] = useMemo(() => {
    const queued = new Set(queue.map((x) => x.key))
    return (wargas ?? []).map((w) => {
      const latest = index.latest(w.id)
      const status: ReadingStatus = index.get(w.id, period)
        ? 'recorded'
        : queued.has(queueKey({ warga_id: w.id, ...period }))
          ? 'queued'
          : isNoWater(w)
            ? 'nowater'
            : 'pending'
      return { warga: w, latest, lastUsage: latest ? index.usage(w.id, latest) : null, status }
    })
  }, [wargas, index, queue, period, isNoWater])

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase()
    return rows.filter(
      (r) =>
        (!term || `${r.warga.blok} ${r.warga.nama}`.toLowerCase().includes(term)) &&
        (filter === 'all' || (filter === 'recorded' ? r.status === 'recorded' : r.status !== 'recorded' && r.status !== 'nowater')),
    )
  }, [rows, q, filter])

  // Explicit, non-destructive import of the initial resident list (replaces the old automatic delete-and-reseed).
  const seed = useMutation({
    mutationFn: () => wargaApi.createMany(WARGA_SEED_DATA),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['warga'] })
      setSeedOpen(false)
      toast({ tone: 'success', title: `${data.length} warga diimpor` })
    },
    onError: (e) => toast({ tone: 'error', title: 'Impor gagal', description: errorMessage(e) }),
  })

  const readingCount = deleting ? (readings ?? []).filter((r) => r.warga_id === deleting.id).length : 0

  const actions = (w: WargaT) => (
    <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
      <Link to={`/catat/${w.id}${periodSearch(period)}`} className={buttonClass('ghost', 'icon')} aria-label={`Catat meter ${w.blok}`} title="Catat meter">
        <Gauge size={17} />
      </Link>
      <button className={buttonClass('ghost', 'icon')} onClick={() => setEditing(w)} aria-label={`Ubah ${w.blok}`} title="Ubah">
        <Pencil size={17} />
      </button>
      <button
        className={buttonClass('ghost', 'icon', 'hover:bg-danger-soft hover:text-danger-text')}
        onClick={() => setDeleting(w)}
        aria-label={`Hapus ${w.blok}`}
        title="Hapus"
      >
        <Trash2 size={17} />
      </button>
    </div>
  )

  const columns: Column<Row>[] = [
    {
      key: 'blok',
      header: 'Blok / Meter',
      sortValue: (r) => r.warga.blok,
      className: 'w-32',
      cell: (r) => <span className="font-semibold text-ink">{r.warga.blok}</span>,
    },
    {
      key: 'nama',
      header: 'Nama',
      sortValue: (r) => r.warga.nama,
      cell: (r) => (
        <Link to={`/warga/${r.warga.id}`} className="font-medium text-ink hover:text-primary" onClick={(e) => e.stopPropagation()}>
          {r.warga.nama}
        </Link>
      ),
    },
    {
      key: 'meter',
      header: 'Meter terakhir',
      align: 'right',
      sortValue: (r) => r.latest?.meteran ?? null,
      cell: (r) =>
        r.latest ? (
          <span className="tabular">
            <span className="font-medium text-ink">{fmtNum(r.latest.meteran)}</span>
            <span className="block text-xs text-muted">{formatPeriod(r.latest, true)}</span>
          </span>
        ) : (
          <span className="text-subtle">—</span>
        ),
    },
    {
      key: 'usage',
      header: 'Pemakaian terakhir',
      align: 'right',
      sortValue: (r) => r.lastUsage,
      cell: (r) => <span className={r.lastUsage !== null && r.lastUsage < 0 ? 'text-danger-text tabular' : 'tabular'}>{fmtM3(r.lastUsage)}</span>,
    },
    {
      key: 'status',
      header: formatPeriod(period, true),
      sortValue: (r) => r.status,
      cell: (r) => <StatusBadge status={r.status} />,
    },
    { key: 'actions', header: <span className="sr-only">Aksi</span>, align: 'right', cell: (r) => actions(r.warga) },
  ]

  return (
    <>
      <PageHeader
        title="Warga & Meter"
        description={wargas ? `${wargas.length} rumah terdaftar · satu rumah satu meter (blok = ID meter)` : 'Data warga dan meter air'}
        actions={
          <Button variant="primary" icon={<Plus size={16} />} onClick={() => setParams({ tambah: '1' })}>
            Tambah warga
          </Button>
        }
      />

      {isLoading ? (
        <ListSkeleton />
      ) : isError && !wargas ? (
        <Card>
          <EmptyState
            icon={<Users size={22} />}
            title="Data warga tidak dapat dimuat"
            description="Periksa koneksi internet Anda lalu coba lagi."
            action={<Button onClick={() => refetch()}>Coba lagi</Button>}
          />
        </Card>
      ) : !wargas?.length ? (
        <Card>
          <EmptyState
            icon={<Users size={22} />}
            title="Belum ada warga"
            description="Tambahkan warga satu per satu, atau impor daftar awal 22 warga GBR."
            action={
              <>
                <Button variant="primary" icon={<Plus size={16} />} onClick={() => setParams({ tambah: '1' })}>
                  Tambah warga
                </Button>
                <Button icon={<Database size={16} />} onClick={() => setSeedOpen(true)}>
                  Impor data awal
                </Button>
              </>
            }
          />
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-center">
            <SearchInput value={q} onChange={setQ} label="Cari warga" placeholder="Cari nama atau blok…" className="flex-1" />
            <FilterDropdown
              label="Status pencatatan"
              hideLabel
              value={filter}
              onChange={(e) => setFilter(e.target.value as StatusFilter)}
              className="sm:w-56"
            >
              <option value="all">Semua status</option>
              <option value="recorded">Sudah dicatat {formatPeriod(period, true)}</option>
              <option value="pending">Belum dicatat {formatPeriod(period, true)}</option>
            </FilterDropdown>
          </div>
          {filtered.length === 0 ? (
            <EmptyState icon={<SearchX size={22} />} title="Tidak ada hasil" description="Coba kata kunci atau filter lain." />
          ) : (
            <DataTable
              caption="Daftar warga dan meter"
              rows={filtered}
              columns={columns}
              rowKey={(r) => r.warga.id}
              initialSort={{ key: 'blok', dir: 'asc' }}
              onRowClick={(r) => navigate(`/warga/${r.warga.id}`)}
              mobileCard={(r) => (
                <Link to={`/warga/${r.warga.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-slate-50">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-sm font-semibold text-primary">
                    {initials(r.warga.blok)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{r.warga.nama}</span>
                    <span className="block text-[13px] text-muted tabular">
                      {r.warga.blok}
                      {r.latest ? ` · ${fmtNum(r.latest.meteran)} m³ (${formatPeriod(r.latest, true)})` : ' · belum ada data'}
                    </span>
                  </span>
                  <StatusBadge status={r.status} />
                  <ChevronRight size={18} className="shrink-0 text-subtle" aria-hidden />
                </Link>
              )}
            />
          )}
        </Card>
      )}

      <WargaForm open={formOpen} onClose={closeForm} warga={editing} existing={wargas ?? []} />
      <DeleteWargaDialog warga={deleting} readingCount={readingCount} onClose={() => setDeleting(null)} />
      <ConfirmDialog
        open={seedOpen}
        onClose={() => setSeedOpen(false)}
        onConfirm={() => seed.mutate()}
        loading={seed.isPending}
        tone="primary"
        title="Impor data awal warga?"
        description={`${WARGA_SEED_DATA.length} warga (B01–B28) akan ditambahkan. Data yang sudah ada tidak diubah.`}
        confirmLabel="Impor"
      />
    </>
  )
}
