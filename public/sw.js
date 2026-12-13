/* WaterMeter service worker.
 * The build (vite.config.ts → pwaPrecache) injects the build id and the precache list.
 * Only the app shell and static assets are cached; Supabase API calls always go to the network.
 */
const VERSION = '__BUILD_ID__'
const PRECACHE = '__PRECACHE_MANIFEST__'
const CACHE = `watermeter-${VERSION}`
const SHELL = '/index.html'
const NAV_TIMEOUT_MS = 4000

self.addEventListener('install', (event) => {
  const urls = Array.isArray(PRECACHE) ? PRECACHE : [SHELL]
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(urls)))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k.startsWith('watermeter-') && k !== CACHE).map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

// The page asks the waiting worker to take over when the user accepts an update.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

async function handleNavigation(request) {
  const cache = await caches.open(CACHE)
  const cached = await cache.match(SHELL)
  try {
    const network = fetch(request)
    if (!cached) return await network
    network.catch(() => {}) // a late failure after the timeout is not an error
    // Network first, but fall back to the cached shell on slow connections.
    const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NAV_TIMEOUT_MS))
    const response = await Promise.race([network, timeout])
    return response || cached
  } catch {
    return cached || Response.error()
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return // Supabase & other APIs: never cached here

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request))
    return
  }

  // Static assets: cache first (hashed filenames), fill the cache on first use.
  event.respondWith(
    caches.match(request).then(
      (hit) =>
        hit ||
        fetch(request).then((response) => {
          if (response.ok && (url.pathname.startsWith('/assets/') || /\.(png|svg|webmanifest)$/.test(url.pathname))) {
            const copy = response.clone()
            caches.open(CACHE).then((cache) => cache.put(request, copy))
          }
          return response
        }),
    ),
  )
})

/* ---------------- Background Sync: send queued readings while the app is closed ----------------
 * The page mirrors its offline queue and a short-lived access token into IndexedDB
 * (src/lib/idb.ts, src/lib/backgroundSync.ts). Keep DB_NAME/DB_VERSION/STORES in sync.
 * The login is never refreshed here: with an expired token the work waits for the page.
 * Conflicts (server changed by someone else) are skipped and resolved by a person in the app.
 */
const SYNC_TAG = 'wm-sync-readings'
const SUPABASE_URL = '__SUPABASE_URL__'
const SUPABASE_KEY = '__SUPABASE_ANON_KEY__'
const DB_NAME = 'wm-photos'
const DB_VERSION = 2
const STORES = ['photos', 'queue', 'meta']

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function idb(db, store, mode, run) {
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode)
    const req = run(t.objectStore(store))
    t.oncomplete = () => resolve(req ? req.result : undefined)
    t.onerror = () => reject(t.error)
    t.onabort = () => reject(t.error)
  })
}

/** Server refused (not a network problem): keep the item for the page, do not retry here. */
class Rejected extends Error {}

async function api(path, token, init = {}) {
  const res = await fetch(SUPABASE_URL + path, {
    ...init,
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}`, ...(init.headers || {}) },
  })
  if (!res.ok) throw new Rejected(`${res.status} ${await res.text().catch(() => '')}`)
  return res
}

async function sendItem(db, item, token) {
  const q = `warga_id=eq.${encodeURIComponent(item.warga_id)}&bulan=eq.${item.bulan}&tahun=eq.${item.tahun}`
  const rows = await (await api(`/rest/v1/meter_readings?select=*&${q}`, token)).json()
  const server = rows[0] || null
  const serverValue = server ? Number(server.meteran) : null
  if (serverValue !== null && serverValue !== item.meteran && serverValue !== item.base) return 'conflict'

  const photo = item.hasPhoto ? await idb(db, 'photos', 'readonly', (s) => s.get(item.key)) : undefined
  if (serverValue !== item.meteran || photo) {
    let foto_path
    if (photo) {
      foto_path = `${item.tahun}/${String(item.bulan).padStart(2, '0')}/${item.warga_id}-${Date.now()}.jpg`
      await api(`/storage/v1/object/meter-photos/${foto_path}`, token, {
        method: 'POST',
        headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' },
        body: photo,
      })
    }
    const row = { warga_id: item.warga_id, bulan: item.bulan, tahun: item.tahun, meteran: item.meteran }
    if (foto_path) row.foto_path = foto_path
    if (server && server.dicek_at && serverValue !== item.meteran) Object.assign(row, { dicek_at: null, dicek_oleh: null, catatan_cek: null })
    try {
      await api('/rest/v1/meter_readings?on_conflict=warga_id,bulan,tahun', token, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(row),
      })
    } catch (e) {
      if (foto_path) removePhoto(foto_path, token)
      throw e
    }
    if (foto_path && server && server.foto_path && server.foto_path !== foto_path) removePhoto(server.foto_path, token)
  }
  await idb(db, 'queue', 'readwrite', (s) => s.delete(item.key))
  if (item.hasPhoto) await idb(db, 'photos', 'readwrite', (s) => s.delete(item.key))
  return 'sent'
}

function removePhoto(path, token) {
  return api('/storage/v1/object/meter-photos', token, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefixes: [path] }),
  }).catch(() => {})
}

async function backgroundSync() {
  const windows = await self.clients.matchAll({ type: 'window' })
  if (windows.length) {
    // The app is open: it syncs itself (it can refresh the login and show conflicts).
    windows.forEach((c) => c.postMessage({ type: 'SYNC_NOW' }))
    return
  }
  if (!SUPABASE_URL || SUPABASE_URL.startsWith('__')) return
  const db = await openDb()
  try {
    const auth = await idb(db, 'meta', 'readonly', (s) => s.get('auth'))
    if (!auth || !auth.access_token || auth.expires_at * 1000 < Date.now() + 60000) return
    const items = (await idb(db, 'queue', 'readonly', (s) => s.getAll())) || []
    const sent = []
    for (const item of items) {
      if (item.status !== 'pending') continue
      try {
        if ((await sendItem(db, item, auth.access_token)) === 'sent') sent.push(item.key)
      } catch (e) {
        if (e instanceof Rejected) continue // left for the page, which shows the error
        throw e // network: the browser retries the sync later
      }
    }
    if (sent.length) {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      clients.forEach((c) => c.postMessage({ type: 'QUEUE_SYNCED', keys: sent }))
    }
  } finally {
    db.close()
  }
}

self.addEventListener('sync', (event) => {
  if (event.tag === SYNC_TAG) event.waitUntil(backgroundSync())
})
