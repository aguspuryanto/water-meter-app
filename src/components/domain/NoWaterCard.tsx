import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { settingsApi } from '../../services/api'
import { useNoWaterBloks, useSettings, useWargaList } from '../../hooks/useData'
import { useUser } from '../../hooks/useAuth'
import { useOnline } from '../../hooks/useStores'
import { useToast } from '../../hooks/useToast'
import { errorMessage } from '../../lib/errors'
import { timeAgo } from '../../lib/format'
import { getBlokNumber } from '../../lib/usage'
import { cn } from '../../lib/cn'
import { Card, CardHeader } from '../ui/Card'
import { Button } from '../ui/Button'

const KEY = 'rumah_tanpa_air'

/** Choose the houses that do not use water (shared setting). */
export function NoWaterCard() {
  const bloks = useNoWaterBloks()
  const { data: settings } = useSettings()
  const meta = settings?.find((s) => s.key === KEY)
  return (
    <Card>
      <CardHeader
        title="Rumah tidak memakai air"
        description="Meterannya selalu sama tiap bulan: tidak wajib dicatat, tidak ditandai lonjakan, dan di Laporan WA selalu ditulis 1."
      />
      <NoWaterForm key={bloks.join(',')} initial={bloks} updatedAt={meta?.updated_at} updatedBy={meta?.updated_by} />
    </Card>
  )
}

function NoWaterForm({ initial, updatedAt, updatedBy }: { initial: number[]; updatedAt?: string; updatedBy?: string | null }) {
  const { data: wargas } = useWargaList()
  const [selected, setSelected] = useState(() => new Set(initial))
  const user = useUser()
  const online = useOnline()
  const toast = useToast()
  const qc = useQueryClient()

  const dirty = selected.size !== initial.length || initial.some((b) => !selected.has(b))
  const toggle = (b: number) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(b)) next.delete(b)
      else next.add(b)
      return next
    })

  const save = useMutation({
    mutationFn: () => settingsApi.set(KEY, { bloks: [...selected].sort((a, b) => a - b) }, user?.email ?? null),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] })
      toast({ tone: 'success', title: 'Daftar rumah tanpa air disimpan' })
    },
    onError: (e) => toast({ tone: 'error', title: 'Gagal menyimpan pengaturan', description: errorMessage(e) }),
  })

  return (
    <div className="space-y-4 p-4 sm:p-5">
      <fieldset>
        <legend className="sr-only">Pilih rumah yang tidak memakai air</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(wargas ?? []).map((w) => {
            const b = getBlokNumber(w.blok)
            const on = selected.has(b)
            return (
              <label
                key={w.id}
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm transition-colors',
                  on ? 'border-primary bg-primary-soft text-ink' : 'border-line text-muted hover:border-slate-300',
                )}
              >
                <input type="checkbox" className="h-4 w-4 accent-primary" checked={on} onChange={() => toggle(b)} />
                <span className="min-w-0 truncate">
                  <span className="font-semibold text-ink">{w.blok}</span> {w.nama}
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="primary" onClick={() => save.mutate()} loading={save.isPending} disabled={!dirty || !online}>
          Simpan
        </Button>
        <span className="text-xs text-muted">
          {selected.size} rumah dipilih
          {updatedAt && ` · diubah ${timeAgo(updatedAt)}${updatedBy ? ` oleh ${updatedBy}` : ''}`}
        </span>
      </div>
    </div>
  )
}
