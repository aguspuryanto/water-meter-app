import type { ReactNode, SelectHTMLAttributes } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '../../lib/cn'
import { MONTHS, nextPeriod, prevPeriod, yearOptions, type Period } from '../../lib/period'

/** Native select (best on mobile) styled as a filter dropdown. */
export function FilterDropdown({
  label,
  hideLabel,
  className,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { label: string; hideLabel?: boolean }) {
  return (
    <label className={cn('block', className)}>
      <span className={hideLabel ? 'sr-only' : 'label'}>{label}</span>
      <select className="input" {...props}>
        {children}
      </select>
    </label>
  )
}

/** Segmented filter (chips). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  className,
}: {
  options: { value: T; label: ReactNode }[]
  value: T
  onChange: (v: T) => void
  label: string
  className?: string
}) {
  return (
    <div role="group" aria-label={label} className={cn('inline-flex rounded-control bg-slate-100 p-1', className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors sm:h-8',
            value === o.value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/**
 * Month + year picker with previous/next steppers. The data is monthly, so this
 * replaces a free date-range picker.
 */
export function PeriodPicker({
  value,
  onChange,
  years,
  className,
}: {
  value: Period
  onChange: (p: Period) => void
  years?: number[]
  className?: string
}) {
  const yearList = yearOptions(years)
  return (
    <div className={cn('flex items-center gap-1.5', className)}>
      <button
        type="button"
        className="btn btn-secondary btn-icon shrink-0"
        onClick={() => onChange(prevPeriod(value))}
        aria-label="Bulan sebelumnya"
      >
        <ChevronLeft size={18} />
      </button>
      <select
        className="input min-w-0 flex-1 sm:w-36 sm:flex-none"
        aria-label="Bulan"
        value={value.bulan}
        onChange={(e) => onChange({ ...value, bulan: Number(e.target.value) })}
      >
        {MONTHS.map((m, i) => (
          <option key={m} value={i + 1}>
            {m}
          </option>
        ))}
      </select>
      <select
        className="input w-[6.5rem] shrink-0"
        aria-label="Tahun"
        value={value.tahun}
        onChange={(e) => onChange({ ...value, tahun: Number(e.target.value) })}
      >
        {yearList.map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="btn btn-secondary btn-icon shrink-0"
        onClick={() => onChange(nextPeriod(value))}
        aria-label="Bulan berikutnya"
      >
        <ChevronRight size={18} />
      </button>
    </div>
  )
}

export function YearPicker({
  value,
  onChange,
  years,
  className,
}: {
  value: number
  onChange: (y: number) => void
  years?: number[]
  className?: string
}) {
  return (
    <select
      className={cn('input w-28', className)}
      aria-label="Tahun"
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
    >
      {yearOptions(years).map((y) => (
        <option key={y} value={y}>
          {y}
        </option>
      ))}
    </select>
  )
}
