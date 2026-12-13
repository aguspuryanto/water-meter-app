interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export interface PwaState {
  canInstall: boolean
  installed: boolean
  updateReady: boolean
  isIos: boolean
}

let deferredPrompt: BeforeInstallPromptEvent | null = null
let waitingWorker: ServiceWorker | null = null
let reloadOnControllerChange = false

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

let state: PwaState = {
  canInstall: false,
  installed: isStandalone(),
  updateReady: false,
  isIos: /iphone|ipad|ipod/i.test(navigator.userAgent),
}
const listeners = new Set<() => void>()

function set(patch: Partial<PwaState>) {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}

export const pwa = {
  subscribe(l: () => void) {
    listeners.add(l)
    return () => void listeners.delete(l)
  },
  getSnapshot: () => state,

  async promptInstall() {
    if (!deferredPrompt) return false
    await deferredPrompt.prompt()
    const { outcome } = await deferredPrompt.userChoice
    deferredPrompt = null
    set({ canInstall: false })
    return outcome === 'accepted'
  },

  applyUpdate() {
    if (!waitingWorker) return
    reloadOnControllerChange = true
    waitingWorker.postMessage({ type: 'SKIP_WAITING' })
  },
}

function trackWaiting(worker: ServiceWorker) {
  waitingWorker = worker
  set({ updateReady: true })
}

export function initPwa() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e as BeforeInstallPromptEvent
    set({ canInstall: true })
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    set({ canInstall: false, installed: true })
  })

  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadOnControllerChange) {
      reloadOnControllerChange = false
      window.location.reload()
    }
  })

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) trackWaiting(reg.waiting)
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) trackWaiting(worker)
          })
        })
        // Check for a new version periodically while the app stays open.
        setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000)
      })
      .catch(() => {
        // The app works without a service worker; only offline support is lost.
      })
  })
}
