import { NavLink } from 'react-router-dom'
import { cn } from '../../lib/cn'
import { NAV_DATA, NAV_MAIN } from './nav'

/** Bottom navigation for phones/tablets; "Catat" sits in the thumb-friendly center. */
export function MobileNavigation() {
  const [home, catat] = NAV_MAIN
  const [warga, riwayat, laporan] = NAV_DATA
  const items = [home, warga, catat, riwayat, laporan]

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      aria-label="Navigasi utama"
    >
      <ul className="mx-auto flex h-[var(--bottom-nav-h)] max-w-lg items-stretch">
        {items.map((item) => {
          const Icon = item.icon
          const isCatat = item === catat
          return (
            <li key={item.to} className="flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors',
                    isActive ? 'text-primary' : 'text-muted',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isCatat ? (
                      <span
                        className={cn(
                          'grid h-9 w-12 place-items-center rounded-xl transition-colors',
                          isActive ? 'bg-primary text-white' : 'bg-primary-soft text-primary',
                        )}
                      >
                        <Icon size={20} aria-hidden />
                      </span>
                    ) : (
                      <Icon size={22} strokeWidth={isActive ? 2.2 : 1.8} aria-hidden />
                    )}
                    <span>{item.short}</span>
                  </>
                )}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
