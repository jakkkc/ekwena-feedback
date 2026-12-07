// Keeps the guest form and the waiter tablet form opening when the connection drops.
// - App files (/_next/static, icons): saved once, served from the device afterwards.
// - Form pages (/waiter, /feedback/...): the network is always tried first so staff
//   see the latest version; the last good copy is only used when the network fails.
// - /api calls and anything that is not a GET are never cached; the offline queue
//   in the app handles saving answers until the connection is back.
const STATIC_CACHE = 'ekwena-static-v2'
const PAGE_CACHE = 'ekwena-pages-v2'
const OFFLINE_URL = '/offline.html'

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((c) => c.add(OFFLINE_URL)).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k !== STATIC_CACHE && k !== PAGE_CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  )
})

function isFormPage(url) {
  return url.pathname === '/waiter' || url.pathname.startsWith('/feedback/') || url.pathname === '/login'
}

function isAppFile(url) {
  return (
    url.pathname.startsWith('/_next/static/') ||
    /^\/(icon-|apple-touch-icon|logo|manifest)/.test(url.pathname)
  )
}

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return

  if (req.mode === 'navigate' && isFormPage(url)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Only keep a normal page: not a redirect to the login screen, not an error.
          if (res.ok && !res.redirected) {
            const copy = res.clone()
            caches.open(PAGE_CACHE).then((c) => c.put(url.pathname, copy))
          }
          return res
        })
        .catch(async () => {
          const cached = await caches.match(url.pathname, { cacheName: PAGE_CACHE })
          return cached || (await caches.match(OFFLINE_URL)) || Response.error()
        })
    )
    return
  }

  if (req.mode === 'navigate') return

  if (isAppFile(url)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone()
              caches.open(STATIC_CACHE).then((c) => c.put(req, copy))
            }
            return res
          })
      )
    )
  }
})
