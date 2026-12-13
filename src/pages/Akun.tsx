import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, CloudUpload, Download, LogOut, Share, Smartphone, TriangleAlert } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useUser } from '../hooks/useAuth'
import { useWargaMap, useWargaList } from '../hooks/useData'
import { useOnline, usePwa, useReadingQueue } from '../hooks/useStores'
import { useToast } from '../hooks/useToast'
import { Card, CardHeader, PageHeader } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/StatusBadge'
import { ConfirmDialog } from '../components/ui/Modal'
import { SpikeSettingsCard } from '../components/domain/SpikeSettingsCard'
import { NoWaterCard } from '../components/domain/NoWaterCard'
import { clearPersistedCache } from '../lib/react-query'
import { resolveConflict, syncReadingQueue } from '../lib/sync'
import { pwa } from '../lib/pwa'
import { supportsBackgroundSync } from '../lib/backgroundSync'
import { errorMessage } from '../lib/errors'
import { fmtNum, timeAgo } from '../lib/format'
import { formatPeriod } from '../lib/period'
import type { QueuedReading } from '../lib/offlineQueue'

export default function Akun() {
  const user = useUser()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const online = useOnline()
  const queue = useReadingQueue()
  const { data: wargas } = useWargaList()
  const wargaMap = useWargaMap(wargas)
  const { canInstall, installed, isIos } = usePwa()
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)

  const logout = async () => {
    setBusy('logout')
    await supabase.auth.signOut()
    clearPersistedCache()
    setBusy(null)
    navigate('/login', { replace: true })
  }

  const syncNow = async () => {
    setBusy('sync')
    const r = await syncReadingQueue()
    setBusy(null)
    if (r.synced) qc.invalidateQueries({ queryKey: ['readings'] })
    toast(
      r.remaining || r.conflicts
        ? { tone: 'warning', title: `${r.synced} terkirim, ${r.remaining + r.conflicts} belum`, description: r.conflicts ? 'Ada konflik yang perlu dipilih.' : 'Akan dicoba lagi otomatis.' }
        : { tone: 'success', title: `${r.synced} pencatatan terkirim ke server` },
    )
  }

  const resolve = async (item: QueuedReading, keep: 'local' | 'server') => {
    setBusy(item.key)
    try {
      await resolveConflict(item, keep)
      qc.invalidateQueries({ queryKey: ['readings'] })
      toast({ tone: 'success', title: keep === 'local' ? 'Nilai Anda disimpan ke server' : 'Nilai server dipertahankan' })
    } catch (e) {
      toast({ tone: 'error', title: 'Gagal menyelesaikan konflik', description: errorMessage(e) })
    } finally {
      setBusy(null)
    }
  }

  const label = (item: QueuedReading) => {
    const w = wargaMap.get(item.warga_id)
    return w ? `${w.blok} · ${w.nama}` : 'Warga'
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Akun & Pengaturan" />

      <div className="space-y-4 sm:space-y-6">
        <Card>
          <div className="flex items-center gap-4 p-4 sm:p-5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-lg font-semibold uppercase text-white" aria-hidden>
              {user?.email?.[0] ?? '?'}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{user?.email}</p>
              <p className="text-sm text-muted">Petugas meteran</p>
            </div>
            <Button icon={<LogOut size={16} />} onClick={() => setLogoutOpen(true)}>
              Keluar
            </Button>
          </div>
        </Card>

        {/* Offline queue */}
        <Card id="antrean" className="scroll-mt-20">
          <CardHeader
            title="Pencatatan belum terkirim"
            description={
              supportsBackgroundSync()
                ? 'Disimpan di perangkat ini saat offline. Dikirim otomatis ketika online, juga saat aplikasi sudah ditutup (selama login masih aktif).'
                : 'Disimpan di perangkat ini saat offline. Dikirim otomatis ketika online dan aplikasi terbuka.'
            }
            action={
              queue.some((q) => q.status === 'pending') && (
                <Button size="sm" variant="primary" icon={<CloudUpload size={15} />} onClick={syncNow} loading={busy === 'sync'} disabled={!online}>
                  Kirim sekarang
                </Button>
              )
            }
          />
          <div className="p-4 sm:p-5">
            {queue.length === 0 ? (
              <p className="flex items-center gap-2 text-sm text-success-text">
                <CheckCircle2 size={18} aria-hidden /> Semua pencatatan sudah tersimpan di server.
              </p>
            ) : (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {queue.map((item) => (
                  <li key={item.key} className="p-3 sm:p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-ink">{label(item)}</span>
                      <span className="text-sm text-muted">{formatPeriod(item)}</span>
                      {item.status === 'conflict' ? <Badge tone="danger">Konflik</Badge> : <Badge tone="warning">Menunggu</Badge>}
                      <span className="ml-auto text-xs text-muted">{timeAgo(item.queuedAt)}</span>
                    </div>
                    {item.status === 'conflict' ? (
                      <div className="mt-3 rounded-lg bg-danger-soft p-3 text-sm">
                        <p className="flex items-start gap-2 text-danger-text">
                          <TriangleAlert size={16} className="mt-0.5 shrink-0" aria-hidden />
                          <span>
                            Nilai di server berubah menjadi <strong className="tabular">{fmtNum(item.serverValue ?? 0)}</strong> sejak Anda
                            mencatat <strong className="tabular">{fmtNum(item.meteran)}</strong>. Pilih nilai yang benar.
                          </span>
                        </p>
                        <div className="mt-3 grid gap-2 sm:grid-cols-2">
                          <Button size="sm" onClick={() => resolve(item, 'server')} loading={busy === item.key} disabled={!online}>
                            Pakai nilai server ({fmtNum(item.serverValue ?? 0)})
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => resolve(item, 'local')} loading={busy === item.key} disabled={!online}>
                            Pakai nilai saya ({fmtNum(item.meteran)})
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="mt-1 text-sm text-muted">
                        Meteran <span className="font-medium text-ink tabular">{fmtNum(item.meteran)}</span>
                        {item.lastError && <span className="block text-danger-text">Ditolak server: {item.lastError}</span>}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>

        <SpikeSettingsCard />

        <NoWaterCard />

        {/* Install */}
        <Card>
          <CardHeader title="Aplikasi" description="Pasang WaterMeter agar bisa dibuka dari layar utama dan dipakai saat sinyal lemah." />
          <div className="p-4 sm:p-5">
            {installed ? (
              <p className="flex items-center gap-2 text-sm text-success-text">
                <CheckCircle2 size={18} aria-hidden /> Aplikasi sudah terpasang di perangkat ini.
              </p>
            ) : canInstall ? (
              <Button variant="primary" icon={<Download size={16} />} onClick={() => pwa.promptInstall()}>
                Pasang aplikasi
              </Button>
            ) : isIos ? (
              <p className="flex items-start gap-2 text-sm text-muted">
                <Share size={16} className="mt-0.5 shrink-0" aria-hidden />
                Di Safari, ketuk tombol Bagikan lalu pilih “Tambah ke Layar Utama”.
              </p>
            ) : (
              <p className="flex items-start gap-2 text-sm text-muted">
                <Smartphone size={16} className="mt-0.5 shrink-0" aria-hidden />
                Buka menu browser (⋮) lalu pilih “Instal aplikasi” atau “Tambahkan ke layar utama”.
              </p>
            )}
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={logout}
        loading={busy === 'logout'}
        tone="primary"
        title="Keluar dari akun?"
        confirmLabel="Keluar"
        description="Data warga yang tersimpan di perangkat ini akan dihapus."
      >
        {queue.length > 0 && (
          <p className="rounded-lg bg-warning-soft p-3 text-sm text-warning-text">
            Ada {queue.length} pencatatan yang belum terkirim. Data tersebut tetap disimpan di perangkat ini dan dikirim setelah Anda login lagi.
          </p>
        )}
      </ConfirmDialog>
    </div>
  )
}
