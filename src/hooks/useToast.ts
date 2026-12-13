import { createContext, useContext } from 'react'

export type ToastTone = 'success' | 'error' | 'warning' | 'info'

export interface ToastOptions {
  tone?: ToastTone
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
  /** ms; 0 keeps the toast until dismissed */
  duration?: number
}

export const ToastContext = createContext<(t: ToastOptions) => void>(() => {})

export const useToast = () => useContext(ToastContext)
