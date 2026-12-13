import type { ReactNode } from 'react'
import { cn } from '../../lib/cn'

export type BadgeTone = 'success' | 'warning' | 'danger' | 'primary' | 'neutral'

const TONES: Record<BadgeTone, string> = {
  success: 'bg-success-soft text-success-text ring-success/20',
  warning: 'bg-warning-soft text-warning-text ring-warning/30',
  danger: 'bg-danger-soft text-danger-text ring-danger/20',
  primary: 'bg-primary-soft text-primary ring-primary/20',
  neutral: 'bg-slate-100 text-muted ring-slate-200',
}

export function Badge({ tone = 'neutral', children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset',
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export type ReadingStatus = 'recorded' | 'pending' | 'queued' | 'conflict' | 'negative' | 'spike' | 'checked' | 'nowater'

const STATUS: Record<ReadingStatus, { tone: BadgeTone; label: string }> = {
  recorded: { tone: 'success', label: 'Tercatat' },
  pending: { tone: 'neutral', label: 'Belum dicatat' },
  queued: { tone: 'warning', label: 'Belum terkirim' },
  conflict: { tone: 'danger', label: 'Konflik' },
  negative: { tone: 'danger', label: 'Meteran turun' },
  spike: { tone: 'warning', label: 'Lonjakan' },
  checked: { tone: 'primary', label: 'Sudah dicek' },
  nowater: { tone: 'neutral', label: 'Tidak pakai air' },
}

export function StatusBadge({ status, className }: { status: ReadingStatus; className?: string }) {
  const s = STATUS[status]
  return (
    <Badge tone={s.tone} className={className}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {s.label}
    </Badge>
  )
}
