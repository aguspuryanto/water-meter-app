import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 menit
      gcTime: 1000 * 60 * 60 * 24,
      refetchOnWindowFocus: false,
    },
  },
})

/**
 * Keep the last server copy of warga and readings on the device so the app
 * opens (read-only) without a connection. Data is refetched whenever online.
 */
const PERSISTED = ['warga', 'readings', 'settings']
const PREFIX = 'wm.cache.v1.'

export function setupQueryPersistence() {
  for (const key of PERSISTED) {
    try {
      const raw = localStorage.getItem(PREFIX + key)
      if (!raw) continue
      const { data, updatedAt } = JSON.parse(raw)
      queryClient.setQueryData([key], data, { updatedAt })
    } catch {
      localStorage.removeItem(PREFIX + key)
    }
  }

  queryClient.getQueryCache().subscribe((event) => {
    if (event.type !== 'updated' || event.action.type !== 'success') return
    const [key, ...rest] = event.query.queryKey
    if (rest.length || typeof key !== 'string' || !PERSISTED.includes(key)) return
    try {
      localStorage.setItem(
        PREFIX + key,
        JSON.stringify({ data: event.query.state.data, updatedAt: event.query.state.dataUpdatedAt }),
      )
    } catch {
      // Storage full: the app keeps working online; nothing the user entered is at stake here.
    }
  })
}

/** Remove cached resident data from this device (on logout). The offline reading queue is kept. */
export function clearPersistedCache() {
  for (const key of PERSISTED) localStorage.removeItem(PREFIX + key)
  queryClient.clear()
}
