import { useSyncExternalStore } from 'react'
import { readingQueue } from '../lib/offlineQueue'
import { pwa } from '../lib/pwa'

const subscribeOnline = (cb: () => void) => {
  window.addEventListener('online', cb)
  window.addEventListener('offline', cb)
  return () => {
    window.removeEventListener('online', cb)
    window.removeEventListener('offline', cb)
  }
}

export const useOnline = () => useSyncExternalStore(subscribeOnline, () => navigator.onLine)

export const useReadingQueue = () => useSyncExternalStore(readingQueue.subscribe, readingQueue.getSnapshot)

export const usePwa = () => useSyncExternalStore(pwa.subscribe, pwa.getSnapshot)
