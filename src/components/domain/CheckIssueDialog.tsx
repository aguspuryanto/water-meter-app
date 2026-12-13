import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Pencil, WifiOff } from 'lucide-react'
import { useSetChecked } from '../../hooks/useData'
import { useUser } from '../../hooks/useAuth'
import { useOnline } from '../../hooks/useStores'
import { useToast } from '../../hooks/useToast'
import { errorMessage } from '../../lib/errors'
import { fmtM3, fmtNum, timeAgo } from '../../lib/format'
import { formatPeriod, periodSearch } from '../../lib/period'
import { buttonClass } from '../../lib/cn'
import type { ReadingRow, UsageIssue } from '../../lib/usage'
import type { Warga } from '../../types'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'
import { StatusBadge } from '../ui/StatusBadge'
import { PhotoThumb } from './MeterPhoto'

export interface IssueTarget {
  warga: Warga
  reading: ReadingRow
  issue: UsageIssue
  usage: number | null
  average: number | null
}

/** Review a flagged reading: mark it as checked with a note, or correct the number. */
export function CheckIssueDialog({ target, onClose }: { target: IssueTarget | null; onClose: () => void }) {
  return (
    <Modal
      open={!!target}
      onClose={onClose}
      title={target ? `${target.warga.blok} · ${target.warga.nama}` : ''}
      description={target ? formatPeriod(target.reading) : undefined}
      size="sm"
    >
      {target && <Body key={`${target.reading.id}:${target.reading.dicek_at ?? ''}`} target={target} onClose={onClose} />}
    </Modal>
  )
}

function Body({ target, onClose }: { target: IssueTarget; onClose: () => void }) {
  const { warga, reading, issue, usage, average } = target
  const user = useUser()
  const online = useOnline()
  const toast = useToast()
  const setChecked = useSetChecked()
  const [note, setNote] = useState('')
  const checked = !!reading.dicek_at

  const submit = (check: boolean) => {
    if (!reading.id) return
    setChecked.mutate(
      { id: reading.id, check: check ? { dicek_oleh: user?.email ?? 'petugas', catatan_cek: note.trim() || null } : null },
      {
        onSuccess: () => {
          toast({ tone: 'success', title: check ? 'Ditandai sudah dicek' : 'Tanda dicek dibatalkan', description: `${warga.blok} · ${formatPeriod(reading)}` })
          onClose()
        },
        onError: (e) => toast({ tone: 'error', title: 'Gagal menyimpan', description: errorMessage(e) }),
      },
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3">
        <div className="min-w-0 flex-1 space-y-1 text-sm">
          <StatusBadge status={issue} />
          <p className="text-ink">
            Meteran <strong className="tabular">{fmtNum(reading.meteran)}</strong> · pemakaian{' '}
            <strong className={usage !== null && usage < 0 ? 'text-danger-text tabular' : 'tabular'}>{fmtM3(usage)}</strong>
          </p>
          {average !== null && <p className="text-muted">Rata-rata 6 bulan rumah ini: {fmtM3(Math.round(average))}</p>}
        </div>
        {reading.foto_path && <PhotoThumb path={reading.foto_path} title={`${warga.blok} · ${formatPeriod(reading)}`} className="h-16 w-16" />}
      </div>

      {issue === 'negative' && (
        <p className="text-sm text-muted">Meteran lebih kecil dari bulan lalu biasanya salah ketik. Perbaiki angkanya bila keliru.</p>
      )}

      {checked ? (
        <div className="rounded-xl border border-primary/20 bg-primary-soft p-3 text-sm">
          <p className="flex items-center gap-2 font-medium text-primary">
            <CheckCircle2 size={16} aria-hidden /> Sudah dicek {timeAgo(reading.dicek_at ?? undefined)}
          </p>
          <p className="mt-1 text-muted">oleh {reading.dicek_oleh ?? 'petugas'}</p>
          {reading.catatan_cek && <p className="mt-2 whitespace-pre-wrap text-ink">“{reading.catatan_cek}”</p>}
        </div>
      ) : (
        <div>
          <label htmlFor="catatan-cek" className="label">
            Catatan pengecekan <span className="font-normal text-muted">(opsional)</span>
          </label>
          <textarea
            id="catatan-cek"
            rows={3}
            maxLength={300}
            className="input h-auto py-2.5"
            placeholder="mis. pipa bocor, sudah diperbaiki; ada tamu menginap"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
      )}

      {!online && (
        <p className="flex items-center gap-2 text-sm text-warning-text">
          <WifiOff size={15} aria-hidden /> Perlu koneksi internet untuk menyimpan status cek.
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link to={`/catat/${warga.id}${periodSearch(reading)}`} className={buttonClass('secondary')} onClick={onClose}>
          <Pencil size={15} aria-hidden /> Perbaiki angka
        </Link>
        {checked ? (
          <Button onClick={() => submit(false)} loading={setChecked.isPending} disabled={!online}>
            Batalkan tanda dicek
          </Button>
        ) : (
          <Button variant="primary" icon={<CheckCircle2 size={16} />} onClick={() => submit(true)} loading={setChecked.isPending} disabled={!online || !reading.id}>
            Tandai sudah dicek
          </Button>
        )}
      </div>
    </div>
  )
}
