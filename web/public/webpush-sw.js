const CACHE_NAME = 'sipenaqi-pwa-cache-v1'

self.addEventListener('install', (event) => {
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim())
})

self.addEventListener('fetch', (event) => {
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request)),
  )
})

self.addEventListener('push', (event) => {
  let title = 'SIPENAQI'
  const options = { body: 'Anda mendapat pesan baru', icon: '/logo.jpeg' }
  if (event.data) {
    try {
      const payload = event.data.json()
      if (payload.title) title = payload.title
      if (payload.body) options.body = payload.body
      if (payload.icon) options.icon = payload.icon
      if (payload.data) options.data = payload.data
    } catch {
      options.body = 'Pesan baru diterima'
    }
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = event.notification.data && event.notification.data.url ? event.notification.data.url : '/'
  event.waitUntil(clients.openWindow(url))
})
