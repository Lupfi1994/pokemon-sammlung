// Offline-Cache: App-Hülle + Daten (neu laden im Hintergrund), Kartenbilder + alte Archivmonate (dauerhaft)
const V = 'v1'
const SHELL = `shell-${V}`, DATA = `data-${V}`, IMG = 'img-v1'

self.addEventListener('install', e => { self.skipWaiting() })
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => ![SHELL, DATA, IMG].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})

const thisMonth = () => new Date().toISOString().slice(0, 7)

self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  // Kartenbilder: einmal laden, dann für immer aus dem Cache
  if (url.hostname === 'assets.tcgdex.net') {
    e.respondWith(caches.open(IMG).then(async c => (await c.match(req)) || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r })))
    return
  }
  // Preisarchiv: vergangene Monate ändern sich nicht mehr
  if (url.pathname.includes('/archive/') && !url.pathname.includes(`/${thisMonth()}/`)) {
    e.respondWith(caches.open(DATA).then(async c => (await c.match(req)) || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r })))
    return
  }
  if (url.origin !== location.origin) return
  // Eigene Dateien: Netzwerk zuerst, offline aus dem Cache
  e.respondWith(fetch(req).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(url.pathname.includes('/data/') ? DATA : SHELL).then(c => c.put(req, copy)) }
    return r
  }).catch(() => caches.match(req).then(r => r || caches.match('./'))))
})
