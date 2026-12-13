import { Link, NavLink } from 'react-router-dom'
import { Settings } from 'lucide-react'
import { cn } from '../../lib/cn'
import { useUser } from '../../hooks/useAuth'
import { Logo } from './Logo'
import { NAV_DATA, NAV_MAIN, type NavItem } from './nav'

function Item({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(
          'flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
          isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100',
        )
      }
    >
      <Icon size={18} aria-hidden />
      {item.label}
    </NavLink>
  )
}

export function AppSidebar() {
  const user = useUser()
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-navy lg:flex" aria-label="Navigasi utama">
      <div className="flex h-16 items-center px-5">
        <Link to="/" aria-label="WaterMeter — Dashboard">
          <Logo inverted />
        </Link>
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        <div className="space-y-1">{NAV_MAIN.map((i) => <Item key={i.to} item={i} />)}</div>
        <div>
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Data</p>
          <div className="space-y-1">{NAV_DATA.map((i) => <Item key={i.to} item={i} />)}</div>
        </div>
      </nav>
      <div className="border-t border-white/10 p-3">
        <NavLink
          to="/akun"
          className={({ isActive }) =>
            cn('flex items-center gap-3 rounded-lg p-2 transition-colors', isActive ? 'bg-white/10' : 'hover:bg-white/5')
          }
        >
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold uppercase text-white" aria-hidden>
            {user?.email?.[0] ?? '?'}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-slate-100">{user?.email ?? 'Petugas'}</span>
            <span className="block text-xs text-slate-400">Akun & pengaturan</span>
          </span>
          <Settings size={16} className="text-slate-500" aria-hidden />
        </NavLink>
      </div>
    </aside>
  )
}
