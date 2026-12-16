// Spec 009: la app funciona solo con internet. Este service worker sustituye al de modo sin conexión:
// al instalarse borra todas las cachés y se da de baja, así nadie se queda con una versión vieja guardada.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) await caches.delete(k);
  await self.registration.unregister();
})()));
