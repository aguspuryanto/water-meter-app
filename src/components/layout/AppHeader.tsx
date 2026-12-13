import { Link } from 'react-router-dom'
import { Download, Search } from 'lucide-react'
import { useUser } from '../../hooks/useAuth'
import { usePwa } from '../../hooks/useStores'
import { pwa } from '../../lib/pwa'
import { Logo } from './Logo'
import { SyncIndicator } from './SyncIndicator'

export function AppHeader({ onSearch }: { onSearch: () => void }) {
  const user = useUser()
  const { canInstall } = usePwa()

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/90 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-4 sm:px-6 lg:h-16 lg:px-8">
        <Link to="/" className="mr-auto lg:hidden" aria-label="WaterMeter — Dashboard">
          <Logo />
        </Link>

        {/* Desktop search trigger */}
        <button
          onClick={onSearch}
          className="mr-auto hidden h-10 w-full max-w-sm items-center gap-2 rounded-control border border-line bg-canvas px-3 text-sm text-subtle transition-colors hover:border-slate-300 lg:flex"
        >
          <Search size={16} aria-hidden />
          <span className="flex-1 text-left">Cari warga atau blok…</span>
          <kbd className="rounded border border-line bg-surface px-1.5 py-0.5 font-sans text-[11px] text-muted">Ctrl K</kbd>
        </button>

        <SyncIndicator />

        {canInstall && (
          <button onClick={() => pwa.promptInstall()} className="btn btn-secondary btn-sm hidden sm:inline-flex">
            <Download size={15} aria-hidden />
            Pasang aplikasi
          </button>
        )}

        <button onClick={onSearch} className="btn btn-ghost btn-icon lg:hidden" aria-label="Cari warga">
          <Search size={20} />
        </button>

        <Link
          to="/akun"
          className="grid h-11 w-11 place-items-center lg:hidden"
          aria-label="Akun & pengaturan"
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-sm font-semibold uppercase text-white">
            {user?.email?.[0] ?? '?'}
          </span>
        </Link>
      </div>
    </header>
  )
}
