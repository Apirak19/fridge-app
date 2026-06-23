/// <reference lib="webworker" />
import { precacheAndRoute, type PrecacheEntry } from 'workbox-precaching'

// In a module service worker, `self` is the ServiceWorkerGlobalScope. The
// `__WB_MANIFEST` placeholder is injected at build time by vite-plugin-pwa.
declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<PrecacheEntry | string>
}

precacheAndRoute(self.__WB_MANIFEST)

// Activate updated SWs immediately so expiry-reminder logic stays current.
self.addEventListener('install', () => {
  self.skipWaiting()
})
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

interface PushPayload {
  title?: string
  body?: string
  url?: string
}

// Web Push: the Edge Function sends a JSON payload describing expiring items.
self.addEventListener('push', (event) => {
  let payload: PushPayload = {}
  try {
    payload = (event.data?.json() as PushPayload) ?? {}
  } catch {
    payload = { body: event.data?.text() }
  }

  const title = payload.title ?? 'Fridge Tracker'
  const body = payload.body ?? 'Some items in your fridge are expiring soon.'
  const url = payload.url ?? '/'

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      data: { url },
    }),
  )
})

// Tapping the notification focuses an open tab (or opens one) at the target URL.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data as { url?: string } | undefined)?.url ?? '/'

  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      for (const client of clients) {
        if ('focus' in client) {
          const windowClient = client as WindowClient
          await windowClient.navigate(url)
          return windowClient.focus()
        }
      }
      return self.clients.openWindow(url)
    })(),
  )
})
