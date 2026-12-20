/* ============================================================
   CNAS — Service worker (lot 4.7).

   Rôle: résilience hors-ligne de l'enveloppe sur les liens lents.
   - Pré-cache: index.html, les 3 polices auto-hébergées, le logo.
   - /assets/* (noms hachés Vite) : cache-first — un même URL haché
     ne change jamais, l'entrée peut donc être mise en cache pour
     toujours; les entrées non référencées par l'index actuel sont
     purgées à l'activation (pas de gonflement infini du cache).
   - Navigation: réseau d'abord (l'agent garde la version courante
     après un déploiement), repli sur l'enveloppe pré-cachée.
   - JAMAIS de réponse d'API : /api/* et les non-GET ne sont jamais
     interceptés; aucun tiers (origine différente) n'est touché.
   ============================================================ */

const SHELL_CACHE = 'cnas-shell-v1';

/* Enveloppe pré-cachée. index.html est double-clé ('/' et '/index.html')
   parce que la navigation et le repli hors-ligne ne demandent pas le même
   chemin selon le cas. */
const PRECACHE = [
  '/',
  '/index.html',
  '/fonts/inter-latin.woff2',
  '/fonts/cairo-arabic.woff2',
  '/fonts/cairo-latin.woff2',
  '/cnas-logo.png',
  '/cnas-logo-32.png',
];

/* Les seuls chemins qu'on accepte de mettre en cache, hors API. */
const CACHEABLE_PREFIXES = ['/fonts/', '/cnas-logo', '/assets/'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      /* Mise en service immédiate : hashlibés immuables, l'index reste
         réseau-avant — un agent déconnecté d'un déploiement n'a ni blocage
         ni page périmée. */
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      /* Purge: tout cache d'une autre époque disparaît. */
      for (const key of await caches.keys()) {
        if (key !== SHELL_CACHE) await caches.delete(key);
      }
      /* Purge fine: les /assets/* non référencés par l'index courant
         quittent le cache (déploiements successifs). Toute erreur de
         lecture laisse le cache tel quel — la purge ne doit jamais
         casser la mise en service. */
      try {
        const cache = await caches.open(SHELL_CACHE);
        const cached = await cache.keys();
        const index = (await cache.match('/index.html')) ?? (await cache.match('/'));
        const referenced = new Set(
          index
            ? [...String(await index.text()).matchAll(/(?:assets|fonts)\/[A-Za-z0-9._-]+\.(?:js|css|woff2)/g)]
                .map((m) => `/${m[0]}`)
            : []
        );
        for (const req of cached) {
          const path = new URL(req.url).pathname;
          if (path.startsWith('/assets/') && !referenced.has(path)) await cache.delete(req);
        }
      } catch {
        /* cache intact si la lecture échoue */
      }
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return; /* API en écriture: jamais */
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; /* jamais de tiers */
  if (url.pathname.startsWith('/api/')) return; /* jamais d'API */
  if (!CACHEABLE_PREFIXES.some((p) => url.pathname.startsWith(p))) {
    /* Navigation seule: réseau d'abord, enveloppe en repli. */
    if (request.mode === 'navigate') {
      event.respondWith(
        fetch(request)
          .then((response) => {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('/index.html', copy));
            return response;
          })
          .catch(() => caches.open(SHELL_CACHE).then((cache) => cache.match('/index.html')).then((m) => m ?? Response.error()))
      );
    }
    return;
  }

  /* /assets/*, /fonts/*, logo — cache-first (URLs immuables). */
  event.respondWith(
    caches.open(SHELL_CACHE).then((cache) =>
      cache.match(request).then((hit) => {
        if (hit) return hit;
        return fetch(request).then((response) => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        });
      })
    )
  );
});
