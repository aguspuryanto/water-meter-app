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
