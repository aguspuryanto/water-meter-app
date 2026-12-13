import { FileText, Gauge, History, LayoutDashboard, Users, type LucideIcon } from 'lucide-react'

export interface NavItem {
  to: string
  label: string
  short: string
  icon: LucideIcon
  end?: boolean
}

export const NAV_MAIN: NavItem[] = [
  { to: '/', label: 'Dashboard', short: 'Beranda', icon: LayoutDashboard, end: true },
  { to: '/catat', label: 'Catat Meter', short: 'Catat', icon: Gauge },
]

export const NAV_DATA: NavItem[] = [
  { to: '/warga', label: 'Warga & Meter', short: 'Warga', icon: Users },
  { to: '/riwayat', label: 'Riwayat', short: 'Riwayat', icon: History },
  { to: '/laporan', label: 'Laporan', short: 'Laporan', icon: FileText },
]
