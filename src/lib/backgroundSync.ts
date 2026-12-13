/**
 * Background Sync (Chrome/Edge): lets the service worker send queued readings
 * when the connection returns, even if the app is closed.
 *
 * - The page stays the source of truth (localStorage queue). It mirrors the queue
 *   and a short-lived access token into IndexedDB, which the service worker can read.
 * - The service worker never refreshes the login (rotating refresh tokens from two
 *   places can revoke the session); with an expired token it leaves the work to the page.
 * - Sending is idempotent: if the page later re-sends an item the worker already
 *   delivered, the server value already matches and nothing is written twice.
 */
import type { Session } from '@supabase/supabase-js'
import { queryClient } from './react-query'
import { idbTx } from './idb'
import { readingQueue, type QueuedReading } from './offlineQueue'
import { syncReadingQueue } from './sync'

export const SYNC_TAG = 'wm-sync-readings'

export const supportsBackgroundSync = () =>
  'serviceWorker' in navigator && typeof ServiceWorkerRegistration !== 'undefined' && 'sync' in ServiceWorkerRegistration.prototype

interface SyncManagerLike {
  register: (tag: string) => Promise<void>
}

async function register() {
  if (!supportsBackgroundSync() || !import.meta.env.PROD) return
  try {
    const reg = await navigator.serviceWorker.ready
    await (reg as ServiceWorkerRegistration & { sync: SyncManagerLike }).sync.register(SYNC_TAG)
  } catch {
    // Not allowed (e.g. permission or private mode): the page still syncs when open.
  }
}

async function mirrorQueue(items: QueuedReading[]) {
  try {
    await idbTx('queue', 'readwrite', (s) => {
      s.clear()
      for (const i of items) if (i.status === 'pending') s.put(i, i.key)
    })
  } catch {
    // Mirror is best effort; localStorage keeps the real queue.
  }
  if (items.some((i) => i.status === 'pending')) register()
}

export async function mirrorAuth(session: Session | null) {
  try {
    await idbTx('meta', 'readwrite', (s) =>
      session?.access_token
        ? s.put({ access_token: session.access_token, expires_at: session.expires_at ?? 0 }, 'auth')
        : s.delete('auth'),
    )
  } catch {
    // Without the token the worker simply leaves the work to the page.
  }
}

export function initBackgroundSync() {
  if (!('serviceWorker' in navigator)) return
  mirrorQueue(readingQueue.getSnapshot())
  readingQueue.subscribe(() => mirrorQueue(readingQueue.getSnapshot()))
  // A sync that fired while the app was open is used up even if the page could not send.
  // Ask again when the app goes to the background or closes, so the worker can finish the job.
  const again = () => {
    if (readingQueue.getSnapshot().some((i) => i.status === 'pending')) register()
  }
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && again())
  window.addEventListener('pagehide', again)

  navigator.serviceWorker.addEventListener('message', (e: MessageEvent) => {
    const data = e.data as { type?: string; keys?: string[] } | null
    if (data?.type === 'QUEUE_SYNCED' && data.keys?.length) {
      for (const key of data.keys) readingQueue.remove(key)
      queryClient.invalidateQueries({ queryKey: ['readings'] })
    } else if (data?.type === 'SYNC_NOW') {
      // The app is open: let the page do it (it can refresh the login and show conflicts).
      syncReadingQueue().then((r) => {
        if (r.synced) queryClient.invalidateQueries({ queryKey: ['readings'] })
      })
    }
  })
}
