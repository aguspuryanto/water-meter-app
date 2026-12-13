import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { CloudUpload, Loader2, TriangleAlert, WifiOff } from 'lucide-react'
import { useState } from 'react'
import { useOnline, useReadingQueue } from '../../hooks/useStores'
import { useToast } from '../../hooks/useToast'
import { syncReadingQueue } from '../../lib/sync'

/** Header pill showing connection and unsent readings. Hidden when everything is in sync. */
export function SyncIndicator() {
  const online = useOnline()
  const queue = useReadingQueue()
  const qc = useQueryClient()
  const toast = useToast()
  const [syncing, setSyncing] = useState(false)

  const pending = queue.filter((q) => q.status === 'pending').length
  const conflicts = queue.length - pending

  const pill = 'inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold'

  if (conflicts > 0) {
    return (
      <Link to="/akun#antrean" className={`${pill} bg-danger-soft text-danger-text`}>
        <TriangleAlert size={14} aria-hidden />
        {conflicts} konflik
      </Link>
    )
  }

  if (pending > 0) {
    const sync = async () => {
      setSyncing(true)
      const r = await syncReadingQueue()
      setSyncing(false)
      if (r.synced) qc.invalidateQueries({ queryKey: ['readings'] })
      if (r.remaining)
        toast({ tone: 'warning', title: `${r.remaining} pencatatan belum terkirim`, description: 'Akan dicoba lagi otomatis.' })
    }
    return (
      <button
        onClick={sync}
        disabled={!online || syncing}
        className={`${pill} bg-warning-soft text-warning-text disabled:opacity-100`}
        title={online ? 'Kirim sekarang' : 'Menunggu koneksi'}
      >
        {syncing ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <CloudUpload size={14} aria-hidden />}
        {pending} belum terkirim
      </button>
    )
  }

  if (!online) {
    return (
      <span className={`${pill} bg-slate-100 text-muted`}>
        <WifiOff size={14} aria-hidden />
        Offline
      </span>
    )
  }

  return null
}
