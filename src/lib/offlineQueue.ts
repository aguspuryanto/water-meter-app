/**
 * Durable local queue for meter readings entered while offline.
 *
 * Items stay in localStorage until the server confirms them. A reading is never
 * reported as "saved" while it only lives here.
 */
export interface QueuedReading {
  key: string
  warga_id: string
  bulan: number
  tahun: number
  meteran: number
  /** Server value the operator saw when entering (null = none). Used to detect conflicts. */
  base: number | null
  queuedAt: string
  status: 'pending' | 'conflict'
  /** A photo for this reading waits in IndexedDB under the same key. */
  hasPhoto?: boolean
  serverValue?: number | null
  lastError?: string
}

export type QueueInput = Pick<QueuedReading, 'warga_id' | 'bulan' | 'tahun' | 'meteran' | 'base' | 'hasPhoto'>

const STORAGE_KEY = 'wm.readingQueue.v1'
const EMPTY: QueuedReading[] = []
let snapshot: QueuedReading[] | null = null
const listeners = new Set<() => void>()

export const queueKey = (r: Pick<QueuedReading, 'warga_id' | 'bulan' | 'tahun'>) => `${r.warga_id}:${r.tahun}:${r.bulan}`

function read(): QueuedReading[] {
  if (snapshot) return snapshot
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')
    snapshot = Array.isArray(parsed) ? parsed : EMPTY
  } catch {
    snapshot = EMPTY
  }
  return snapshot!
}

/** Throws if the browser refuses to store (e.g. quota): callers must surface that. */
function write(next: QueuedReading[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  snapshot = next
  listeners.forEach((l) => l())
}

export const readingQueue = {
  getSnapshot: read,

  subscribe(listener: () => void) {
    listeners.add(listener)
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        snapshot = null
        listener()
      }
    }
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(listener)
      window.removeEventListener('storage', onStorage)
    }
  },

  enqueue(input: QueueInput) {
    const key = queueKey(input)
    const items = read()
    const existing = items.find((i) => i.key === key)
    const item: QueuedReading = {
      ...input,
      key,
      // Keep the original base: the conflict check is against what the server had before any local edit.
      base: existing ? existing.base : input.base,
      // A photo queued earlier stays attached when only the number is re-entered.
      hasPhoto: !!input.hasPhoto || !!existing?.hasPhoto,
      queuedAt: new Date().toISOString(),
      status: 'pending',
    }
    write([...items.filter((i) => i.key !== key), item])
  },

  update(key: string, patch: Partial<QueuedReading>) {
    write(read().map((i) => (i.key === key ? { ...i, ...patch } : i)))
  },

  remove(key: string) {
    const items = read()
    if (items.some((i) => i.key === key)) write(items.filter((i) => i.key !== key))
  },
}
