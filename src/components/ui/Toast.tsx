import { useCallback, useRef, useState, type ReactNode } from 'react'
import { CheckCircle2, CircleAlert, Info, TriangleAlert, X } from 'lucide-react'
import { ToastContext, type ToastOptions } from '../../hooks/useToast'
import { cn } from '../../lib/cn'

interface ToastItem extends ToastOptions {
  id: number
}

const ICONS = {
  success: <CheckCircle2 className="text-success" size={20} aria-hidden />,
  error: <CircleAlert className="text-danger" size={20} aria-hidden />,
  warning: <TriangleAlert className="text-warning" size={20} aria-hidden />,
  info: <Info className="text-primary" size={20} aria-hidden />,
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(1)

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])

  const show = useCallback(
    (t: ToastOptions) => {
      const id = nextId.current++
      setToasts((list) => [...list.slice(-2), { ...t, id }])
      const duration = t.duration ?? (t.tone === 'error' || t.tone === 'warning' ? 7000 : 4000)
      if (duration > 0) setTimeout(() => dismiss(id), duration)
    },
    [dismiss],
  )

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--bottom-nav-h)+env(safe-area-inset-bottom)+12px)] z-[60] flex flex-col items-center gap-2 px-4 lg:bottom-6 lg:items-end lg:px-6"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border bg-surface p-3.5 shadow-pop',
              t.tone === 'error' ? 'border-danger/30' : t.tone === 'warning' ? 'border-warning/40' : 'border-line',
            )}
          >
            <span className="mt-0.5 shrink-0">{ICONS[t.tone ?? 'info']}</span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">{t.title}</p>
              {t.description && <p className="mt-0.5 text-sm text-muted">{t.description}</p>}
              {t.action && (
                <button
                  className="mt-2 text-sm font-semibold text-primary hover:underline"
                  onClick={() => {
                    t.action!.onClick()
                    dismiss(t.id)
                  }}
                >
                  {t.action.label}
                </button>
              )}
            </div>
            <button
              onClick={() => dismiss(t.id)}
              className="-m-1 rounded-md p-1 text-subtle hover:bg-slate-100 hover:text-ink"
              aria-label="Tutup notifikasi"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
