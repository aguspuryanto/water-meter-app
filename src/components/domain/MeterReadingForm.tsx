import { useId, useRef, useState } from 'react'
import { CircleAlert, Info, TriangleAlert } from 'lucide-react'
import { fmtNum } from '../../lib/format'
import { formatPeriod, type Period } from '../../lib/period'
import { parseMeterInput, validateReading, type ReadingContext } from '../../lib/reading'
import { cn } from '../../lib/cn'
import type { QueuedReading } from '../../lib/offlineQueue'
import { Button } from '../ui/Button'
import { PhotoPicker } from './MeterPhoto'

interface MeterReadingFormProps {
  period: Period
  ctx: ReadingContext
  queued?: QueuedReading
  /** House does not use water: prefill with the previous reading. */
  noWater?: boolean
  saving: boolean
  photoTitle: string
  onSubmit: (value: number, photo: Blob | null) => void
}

/**
 * Field-operator form: previous reading → one large numeric input → live
 * consumption → save. Invalid readings (lower than the previous one) cannot be saved.
 */
export function MeterReadingForm({ period, ctx, queued, noWater, saving, photoTitle, onSubmit }: MeterReadingFormProps) {
  const initial = queued?.meteran ?? ctx.existing?.meteran ?? (noWater ? ctx.previous?.meteran : undefined)
  const [raw, setRaw] = useState(initial !== undefined ? String(initial) : '')
  const [touched, setTouched] = useState(false)
  const [photo, setPhoto] = useState<Blob | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const inputId = useId()
  const msgId = useId()

  const value = parseMeterInput(raw)
  const v = validateReading(value, ctx)
  const unchanged = value !== null && value === ctx.existing?.meteran && !queued && !photo
  const showError = !!v.error && (touched || raw.length >= String(ctx.previous?.meteran ?? '').length)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (value === null || v.error) {
      inputRef.current?.focus()
      return
    }
    onSubmit(value, photo)
  }

  return (
    <form onSubmit={submit} noValidate>
      {/* Previous reading */}
      <div className="flex items-end justify-between gap-3 border-b border-line px-4 py-4 sm:px-6">
        <div>
          <p className="text-[13px] font-medium text-muted">
            {ctx.previous ? `Meteran ${formatPeriod(ctx.previous)}` : 'Meteran sebelumnya'}
          </p>
          <p className="text-2xl font-semibold tracking-tight text-ink tabular">
            {ctx.previous ? fmtNum(ctx.previous.meteran) : '—'}
            {ctx.previous && <span className="ml-1 text-sm font-medium text-muted">m³</span>}
          </p>
        </div>
        {ctx.average !== null && (
          <div className="text-right">
            <p className="text-[13px] font-medium text-muted">Rata-rata</p>
            <p className="text-sm font-medium text-ink tabular">{fmtNum(Math.round(ctx.average))} m³/bln</p>
          </div>
        )}
      </div>
      {noWater && (
        <p className="flex items-start gap-2 border-b border-line bg-primary-soft px-4 py-2.5 text-[13px] text-primary sm:px-6">
          <Info size={15} className="mt-0.5 shrink-0" aria-hidden />
          Rumah ini tidak memakai air dan tidak wajib dicatat. Angka bulan lalu sudah terisi — ubah bila berbeda.
        </p>
      )}
      {!ctx.previous && (
        <p className="flex items-start gap-2 border-b border-line bg-slate-50 px-4 py-2.5 text-[13px] text-muted sm:px-6">
          <Info size={15} className="mt-0.5 shrink-0" aria-hidden />
          Belum ada meteran sebelumnya. Pemakaian dihitung mulai bulan depan.
        </p>
      )}
      {ctx.previous && !ctx.previousIsAdjacent && (
        <p className="flex items-start gap-2 border-b border-line bg-warning-soft px-4 py-2.5 text-[13px] text-warning-text sm:px-6">
          <Info size={15} className="mt-0.5 shrink-0" aria-hidden />
          Data bulan sebelumnya kosong. Pemakaian dihitung sejak {formatPeriod(ctx.previous)}.
        </p>
      )}

      {/* Current reading */}
      <div className="px-4 pb-2 pt-5 sm:px-6">
        <label htmlFor={inputId} className="label">
          Angka meteran {formatPeriod(period)}
        </label>
        <div className="relative">
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            enterKeyHint="done"
            autoComplete="off"
            autoFocus
            value={raw}
            onChange={(e) => setRaw(e.target.value.replace(/[^\d.\s]/g, ''))}
            onBlur={() => setTouched(true)}
            aria-invalid={showError}
            aria-describedby={msgId}
            className={cn(
              'h-20 w-full rounded-xl border-2 bg-surface px-4 pr-14 text-center text-[40px] font-semibold tracking-tight text-ink outline-none transition tabular placeholder:text-slate-300 focus:ring-4',
              showError ? 'border-danger focus:ring-danger/15' : 'border-line focus:border-primary focus:ring-primary/15',
            )}
          />
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-base font-medium text-muted">m³</span>
        </div>
        <div id={msgId} aria-live="polite" className="min-h-[1.5rem] pt-2 text-sm">
          {showError ? (
            <p className="flex items-start gap-1.5 text-danger-text">
              <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
              {v.error}
            </p>
          ) : v.warning ? (
            <p className="flex items-start gap-1.5 text-warning-text">
              <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
              {v.warning}
            </p>
          ) : ctx.existing && !queued ? (
            <p className="text-muted">Sudah tercatat {fmtNum(ctx.existing.meteran)}. Menyimpan akan memperbarui data.</p>
          ) : queued ? (
            <p className="text-warning-text">Nilai {fmtNum(queued.meteran)} tersimpan di perangkat dan belum terkirim.</p>
          ) : null}
        </div>
      </div>

      {/* Consumption summary */}
      <div className="mx-4 mb-4 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 sm:mx-6">
        <span className="text-sm font-medium text-muted">Pemakaian</span>
        <span
          className={cn(
            'text-3xl font-semibold tracking-tight tabular',
            v.usage === null ? 'text-subtle' : v.error ? 'text-danger-text' : 'text-ink',
          )}
        >
          {v.usage === null ? '—' : fmtNum(v.usage)}
          <span className="ml-1 text-base font-medium text-muted">m³</span>
        </span>
      </div>

      <PhotoPicker
        value={photo}
        onChange={setPhoto}
        existingPath={ctx.existing?.foto_path}
        queuedKey={queued?.hasPhoto ? queued.key : undefined}
        title={photoTitle}
        suggest={!!v.warning}
      />

      <div className="px-4 pb-4 sm:px-6 sm:pb-6">
        <Button type="submit" variant="primary" size="lg" className="w-full" loading={saving} disabled={value === null || unchanged}>
          {saving ? 'Menyimpan…' : unchanged ? 'Tidak ada perubahan' : 'Simpan meteran'}
        </Button>
      </div>
    </form>
  )
}
