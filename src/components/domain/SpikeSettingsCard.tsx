import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { settingsApi } from '../../services/api'
import { useReadings, useSettings, useSpikeConfig, useWargaList } from '../../hooks/useData'
import { useUser } from '../../hooks/useAuth'
import { useOnline } from '../../hooks/useStores'
import { useToast } from '../../hooks/useToast'
import { errorMessage } from '../../lib/errors'
import { timeAgo } from '../../lib/format'
import { currentPeriod, formatPeriod, prevPeriod } from '../../lib/period'
import { DEFAULT_SPIKE, ReadingIndex, type SpikeConfig } from '../../lib/usage'
import { Card, CardHeader } from '../ui/Card'
import { Button } from '../ui/Button'

const KEY = 'deteksi_lonjakan'

/** Edit the shared spike rule, with a live preview of how many readings it flags. */
export function SpikeSettingsCard() {
  const current = useSpikeConfig()
  const { data: settings, isError } = useSettings()
  const meta = settings?.find((s) => s.key === KEY)
  // Re-mount the form when the saved value changes so it starts from the stored config.
  return (
    <Card>
      <CardHeader
        title="Deteksi pemakaian tidak wajar"
        description="Dibandingkan dengan rata-rata 6 bulan rumah itu sendiri. Berlaku untuk semua petugas."
      />
      <SpikeForm key={`${current.kali}:${current.min_m3}`} current={current} updatedAt={meta?.updated_at} updatedBy={meta?.updated_by} tableMissing={isError && !settings} />
    </Card>
  )
}

function SpikeForm({
  current,
  updatedAt,
  updatedBy,
  tableMissing,
}: {
  current: SpikeConfig
  updatedAt?: string
  updatedBy?: string | null
  tableMissing: boolean
}) {
  const [kali, setKali] = useState(String(current.kali))
  const [minM3, setMinM3] = useState(String(current.min_m3))
  const user = useUser()
  const online = useOnline()
  const toast = useToast()
  const qc = useQueryClient()
  const { data: readings } = useReadings()
  const { data: wargas } = useWargaList()

  const k = Number(kali.replace(',', '.'))
  const m = Number(minM3.replace(',', '.'))
  const kaliError = !Number.isFinite(k) || k < 1.1 || k > 10 ? 'Isi angka 1,1 – 10' : ''
  const minError = !Number.isFinite(m) || m < 0 || m > 1000 ? 'Isi angka 0 – 1000' : ''
  const valid = !kaliError && !minError
  const dirty = valid && (k !== current.kali || m !== current.min_m3)

  // Preview: how many spikes the rule finds in the last 12 months, old vs new.
  const preview = useMemo(() => {
    if (!valid || !readings || !wargas) return null
    const count = (cfg: SpikeConfig) => {
      const idx = new ReadingIndex(readings, cfg)
      let n = 0
      let p = currentPeriod()
      for (let i = 0; i < 12; i++, p = prevPeriod(p)) for (const w of wargas) if (idx.issue(w.id, p) === 'spike') n++
      return n
    }
    return { before: count(current), after: count({ kali: k, min_m3: m }) }
  }, [valid, readings, wargas, current, k, m])

  const save = useMutation({
    mutationFn: (cfg: SpikeConfig) => settingsApi.set(KEY, cfg, user?.email ?? null),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] })
      toast({ tone: 'success', title: 'Batas lonjakan disimpan' })
    },
    onError: (e) => toast({ tone: 'error', title: 'Gagal menyimpan pengaturan', description: errorMessage(e) }),
  })

  const shownK = valid ? k : current.kali
  const shownM = valid ? m : current.min_m3

  return (
    <div className="space-y-4 p-4 sm:p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="spike-kali" className="label">
            Kelipatan rata-rata
          </label>
          <div className="relative">
            <input
              id="spike-kali"
              inputMode="decimal"
              className="input pr-10 tabular"
              value={kali}
              onChange={(e) => setKali(e.target.value)}
              aria-invalid={!!kaliError}
              aria-describedby="spike-kali-hint"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">×</span>
          </div>
          <p id="spike-kali-hint" className={kaliError ? 'mt-1.5 text-sm text-danger-text' : 'mt-1.5 text-sm text-muted'}>
            {kaliError || 'Contoh: 1,5 = 150% dari rata-rata'}
          </p>
        </div>
        <div>
          <label htmlFor="spike-min" className="label">
            Selisih minimum
          </label>
          <div className="relative">
            <input
              id="spike-min"
              inputMode="decimal"
              className="input pr-12 tabular"
              value={minM3}
              onChange={(e) => setMinM3(e.target.value)}
              aria-invalid={!!minError}
              aria-describedby="spike-min-hint"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted">m³</span>
          </div>
          <p id="spike-min-hint" className={minError ? 'mt-1.5 text-sm text-danger-text' : 'mt-1.5 text-sm text-muted'}>
            {minError || 'Mencegah rumah dengan pemakaian kecil terlalu sering ditandai'}
          </p>
        </div>
      </div>

      <p className="rounded-xl bg-slate-50 p-3 text-sm text-ink">
        Ditandai <strong>Lonjakan</strong> bila pemakaian ≥ <strong>{String(shownK).replace('.', ',')}×</strong> rata-rata 6 bulan rumah itu{' '}
        <strong>dan</strong> minimal <strong>{shownM} m³</strong> di atas rata-ratanya.
        {preview && (
          <span className="mt-1 block text-muted">
            12 bulan terakhir (s.d. {formatPeriod(currentPeriod(), true)}): {preview.before} lonjakan dengan aturan sekarang
            {dirty && <> → <strong className="text-ink">{preview.after}</strong> dengan aturan baru</>}.
          </span>
        )}
      </p>

      {tableMissing && (
        <p className="rounded-lg bg-warning-soft p-3 text-sm text-warning-text">
          Tabel pengaturan belum tersedia — jalankan docs/migrations/002_cek_lonjakan.sql di Supabase. Sementara memakai nilai default.
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" onClick={() => save.mutate({ kali: k, min_m3: m })} loading={save.isPending} disabled={!dirty || !online}>
          Simpan
        </Button>
        <Button
          onClick={() => {
            setKali(String(DEFAULT_SPIKE.kali))
            setMinM3(String(DEFAULT_SPIKE.min_m3))
          }}
          disabled={k === DEFAULT_SPIKE.kali && m === DEFAULT_SPIKE.min_m3}
        >
          Kembalikan default
        </Button>
        {updatedAt && (
          <span className="text-xs text-muted">
            Diubah {timeAgo(updatedAt)}
            {updatedBy ? ` oleh ${updatedBy}` : ''}
          </span>
        )}
      </div>
    </div>
  )
}
