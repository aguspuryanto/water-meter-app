import { useState } from 'react'
import { Smartphone, X } from 'lucide-react'
import { usePwa } from '../../hooks/useStores'
import { pwa } from '../../lib/pwa'
import { Button } from '../ui/Button'

const DISMISS_KEY = 'wm.installDismissed'

/** Invites field operators to install the app (only when the browser offers it). */
export function InstallCard() {
  const { canInstall, installed } = usePwa()
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1')

  if (!canInstall || installed || dismissed) return null

  return (
    <div className="card mb-4 flex items-center gap-3 p-4 sm:mb-6">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary" aria-hidden>
        <Smartphone size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">Pasang WaterMeter di perangkat ini</p>
        <p className="text-sm text-muted">Buka lebih cepat dari layar utama dan tetap bisa mencatat saat sinyal hilang.</p>
      </div>
      <Button variant="primary" size="sm" onClick={() => pwa.promptInstall()}>
        Pasang
      </Button>
      <button
        onClick={() => {
          localStorage.setItem(DISMISS_KEY, '1')
          setDismissed(true)
        }}
        className="-mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-lg text-subtle hover:bg-slate-100 hover:text-ink"
        aria-label="Tutup"
      >
        <X size={16} />
      </button>
    </div>
  )
}
