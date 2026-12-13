import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { WifiOff } from 'lucide-react'
import { useOnline, usePwa, useReadingQueue } from '../../hooks/useStores'
import { useToast } from '../../hooks/useToast'
import { syncReadingQueue } from '../../lib/sync'
import { pwa } from '../../lib/pwa'
import { PageSkeleton } from '../ui/Skeleton'
import { AppHeader } from './AppHeader'
import { AppSidebar } from './AppSidebar'
import { GlobalSearch } from './GlobalSearch'
import { MobileNavigation } from './MobileNavigation'

/** Sends queued offline readings whenever the device is online. */
function useAutoSync() {
  const online = useOnline()
  const pending = useReadingQueue().filter((q) => q.status === 'pending').length
  const qc = useQueryClient()
  const toast = useToast()
  const navigate = useNavigate()

  useEffect(() => {
    if (!online || pending === 0) return
    const run = () =>
      syncReadingQueue().then((r) => {
        if (r.synced) {
          qc.invalidateQueries({ queryKey: ['readings'] })
          toast({ tone: 'success', title: `${r.synced} pencatatan terkirim ke server` })
        }
        if (r.conflicts) {
          toast({
            tone: 'error',
            title: 'Konflik data meteran',
            description: 'Nilai di server berubah sejak Anda mencatat. Pilih nilai yang benar.',
            action: { label: 'Tinjau sekarang', onClick: () => navigate('/akun#antrean') },
            duration: 0,
          })
        }
      })
    run()
    const timer = setInterval(run, 60_000)
    return () => clearInterval(timer)
  }, [online, pending, qc, toast, navigate])
}

function useUpdateNotice() {
  const { updateReady } = usePwa()
  const toast = useToast()
  useEffect(() => {
    if (!updateReady) return
    toast({
      tone: 'info',
      title: 'Versi baru tersedia',
      description: 'Muat ulang untuk memakai versi terbaru.',
      action: { label: 'Muat ulang', onClick: () => pwa.applyUpdate() },
      duration: 0,
    })
  }, [updateReady, toast])
}

export function AppLayout() {
  const [searchOpen, setSearchOpen] = useState(false)
  const online = useOnline()
  const { pathname } = useLocation()

  useAutoSync()
  useUpdateNotice()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="min-h-dvh lg:pl-64">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:shadow-pop"
      >
        Langsung ke konten
      </a>
      <AppSidebar />
      <AppHeader onSearch={() => setSearchOpen(true)} />

      {!online && (
        <div role="status" className="border-b border-warning/30 bg-warning-soft">
          <div className="mx-auto flex max-w-7xl items-start gap-2 px-4 py-2.5 text-sm text-warning-text sm:px-6 lg:px-8">
            <WifiOff size={16} className="mt-0.5 shrink-0" aria-hidden />
            <p>
              <span className="font-semibold">Anda sedang offline.</span> Data yang tampil adalah salinan terakhir. Pencatatan
              meter disimpan di perangkat dan dikirim otomatis saat online.
            </p>
          </div>
        </div>
      )}

      <main
        id="main"
        className="mx-auto max-w-7xl px-4 py-5 pb-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+2rem)] sm:px-6 sm:py-6 lg:px-8 lg:pb-12"
      >
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </main>

      <MobileNavigation />
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}
