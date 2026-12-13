import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownRight, ArrowUpRight } from 'lucide-react'
import { cn } from '../../lib/cn'

type Tone = 'primary' | 'success' | 'warning' | 'danger' | 'neutral'

const TONES: Record<Tone, string> = {
  primary: 'bg-primary-soft text-primary',
  success: 'bg-success-soft text-success-text',
  warning: 'bg-warning-soft text-warning-text',
  danger: 'bg-danger-soft text-danger-text',
  neutral: 'bg-slate-100 text-muted',
}

interface StatCardProps {
  label: string
  value: ReactNode
  unit?: string
  icon: ReactNode
  tone?: Tone
  hint?: ReactNode
  /** Percentage change vs previous period. Higher water use is shown as "up" without judging it. */
  change?: number | null
  loading?: boolean
  to?: string
  children?: ReactNode
}

export function StatCard({ label, value, unit, icon, tone = 'primary', hint, change, loading, to, children }: StatCardProps) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[13px] font-medium text-muted">{label}</p>
        <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', TONES[tone])} aria-hidden>
          {icon}
        </span>
      </div>
      {loading ? (
        <div className="skeleton mt-2 h-8 w-24" />
      ) : (
        <p className="mt-1 text-2xl font-semibold tracking-tight text-ink tabular">
          {value}
          {unit && <span className="ml-1 text-sm font-medium text-muted">{unit}</span>}
        </p>
      )}
      {children}
      {(hint || (change !== undefined && change !== null)) && !loading && (
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
          {change !== undefined && change !== null && (
            <span className="inline-flex items-center gap-0.5 font-medium text-ink">
              {change >= 0 ? <ArrowUpRight size={14} aria-hidden /> : <ArrowDownRight size={14} aria-hidden />}
              {Math.abs(change).toFixed(0)}%
            </span>
          )}
          {hint}
        </div>
      )}
    </>
  )

  const className = 'card block p-4 sm:p-5'
  return to ? (
    <Link to={to} className={cn(className, 'transition-colors hover:border-slate-300')}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  )
}
