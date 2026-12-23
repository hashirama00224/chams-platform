import { precacheAndRoute, cleanupOutdatedCaches, matchPrecache } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { NetworkFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// Nouvelle version en attente : on ne l'active que lorsque l'utilisateur
// clique sur « Mettre à jour l'application » (mode prompt).
self.addEventListener('message', (event) => {
  if (event?.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Navigations : réseau d'abord (toujours la dernière version en ligne),
// puis page en cache, puis coquille de l'application, puis page hors ligne dédiée.
registerRoute(
  ({ request }) => request.mode === 'navigate',
  async ({ request }) => {
    try {
      return await fetch(request);
    } catch {
      try {
        const cachedPage = await caches.match(request);
        if (cachedPage) return cachedPage;
      } catch {
        /* cache illisible : on continue vers les solutions de repli */
      }
      const shell =
        (await matchPrecache('/index.html')) || (await matchPrecache('/offline.html'));
      return shell || Response.error();
    }
  },
);

// API : réseau d'abord avec repli sur le cache (consultation hors ligne).
// Seules les données publiques du catalogue sont mises en cache (produits et
// photos) : jamais les commandes, clients, paiements ni réponses authentifiées.
registerRoute(
  /\/api\/v1\/(?:catalogue-images\/|produits(?:\?|$)|produits\/[0-9a-fA-F-]{36}(?:\?|$))/i,
  new NetworkFirst({
    cacheName: 'api-cache',
    networkTimeoutSeconds: 5,
    plugins: [
      new ExpirationPlugin({ maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 3 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  }),
  'GET',
);
