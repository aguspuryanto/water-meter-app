import { cn } from '../../lib/cn'

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn('h-8 w-8', className)} aria-hidden>
      <rect width="32" height="32" rx="8" fill="#2563EB" />
      <path d="M16 6.5c-3.6 4.6-7 8.6-7 12.6a7 7 0 0 0 14 0c0-4-3.4-8-7-12.6Z" fill="#fff" />
      <path d="M12.8 19.6a3.4 3.4 0 0 0 3.4 3.3" stroke="#2563EB" strokeWidth="1.6" strokeLinecap="round" fill="none" />
    </svg>
  )
}

export function Logo({ inverted }: { inverted?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className={cn('text-[15px] font-semibold tracking-tight', inverted ? 'text-white' : 'text-ink')}>WaterMeter</span>
    </span>
  )
}
