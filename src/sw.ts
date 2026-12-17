/// <reference lib="webworker" />
// dump service worker.
// - Precaches the app shell (index.html + hashed assets, injected by
//   vite-plugin-pwa's injectManifest) and serves it for navigations,
//   so the app opens and works offline.
// - Runtime-caches VIEWED IMAGES ONLY in the "dump-images" cache:
//   keyed by URL without the "token" query param, CORS requests,
//   cache-first, capped at 150 entries (oldest evicted first).
// - Never caches API/JSON responses, auth tokens or non-image requests:
//   everything that isn't a navigation or a known image host passes
//   straight through to the network.
// - The page posts { type: 'PURGE_IMAGES' } on logout (and deletes the
//   cache from its own side too) so saved photos never outlive the session.

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: { url: string; revision: string | null }[];
};

const SHELL_CACHE = 'dump-shell';
const IMAGE_CACHE = 'dump-images';
const IMAGE_CACHE_LIMIT = 150;
const KNOWN_TOKEN_PARAMS = ['token'];

/** Hosts whose images may be cached. Everything else is never cached. */
function isImageHost(host: string): boolean {
  return (
    // Supabase Storage: album media (signed or public) + avatars
    host.endsWith('.supabase.co') ||
    // dicebear avatars
    host === 'api.dicebear.com'
  );
}

/** Cache key = URL without auth-token params, so signed URLs share entries. */
function imageCacheKey(url: URL): string {
  const key = new URL(url);
  for (const param of KNOWN_TOKEN_PARAMS) key.searchParams.delete(param);
  return key.toString();
}

async function trimImageCache(): Promise<void> {
  const cache = await caches.open(IMAGE_CACHE);
  const keys = [...(await cache.keys())];
  // Cache API keys keep insertion order: oldest first. Evict from the front.
  while (keys.length > IMAGE_CACHE_LIMIT) {
    const oldest = keys.shift();
    if (oldest) await cache.delete(oldest);
  }
}

async function handleImage(request: Request, url: URL): Promise<Response> {
  const key = imageCacheKey(url);
  const cache = await caches.open(IMAGE_CACHE);

  const cached = await cache.match(key);
  if (cached) return cached;

  // CORS request, so the response is readable and cacheable.
  const response = await fetch(request, { mode: 'cors', credentials: 'omit' });
  if (response.ok && response.type === 'cors') {
    await cache.put(key, response.clone());
    await trimImageCache();
  }
  return response;
}

async function handleNavigation(request: Request): Promise<Response> {
  try {
    // 'no-cache': always revalidate the page against the network. A plain
    // fetch() may satisfy from the HTTP cache, which would keep serving a
    // stale app shell on every "refresh".
    const fresh = await fetch(request, { cache: 'no-cache' });
    return fresh;
  } catch {
    // Offline: serve the precached SPA shell as the fallback page.
    const cache = await caches.open(SHELL_CACHE);
    const shell =
      (await cache.match(request.url)) ??
      (await cache.match('/index.html')) ??
      (await cache.match('index.html'));
    if (shell) return shell;
    return new Response('Offline', { status: 503, statusText: 'Offline' });
  }
}

self.addEventListener('install', (event: ExtendableEvent) => {
  const manifest = self.__WB_MANIFEST;
  const urls = manifest.map((entry) => entry.url);
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await cache.addAll(urls);
      // First install (no controller yet): take over right away.
      // Updates wait instead — the page shows an "update available" prompt.
      if (!self.navigator.serviceWorker.controller) await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil(
    (async () => {
      // Drop caches from previous versions of the SW.
      const keep = new Set([SHELL_CACHE, IMAGE_CACHE]);
      for (const name of await caches.keys()) {
        if (!keep.has(name)) await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event: ExtendableMessageEvent) => {
  if (event.data?.type === 'PURGE_IMAGES') {
    event.waitUntil(caches.delete(IMAGE_CACHE));
  }
});

self.addEventListener('fetch', (event: FetchEvent) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  if (request.mode === 'navigate') {
    event.respondWith(handleNavigation(request));
    return;
  }

  // Only images from known hosts, and only when explicitly asked to cache:
  // request.mode 'cors' covers app-initiated fetches; 'no-cors' <img> loads
  // are upgraded inside handleImage. API/JSON calls never reach here.
  const url = new URL(request.url);
  if (
    request.destination === 'image' &&
    isImageHost(url.host) &&
    !url.pathname.startsWith('/rest/') &&
    !url.pathname.startsWith('/auth/')
  ) {
    event.respondWith(handleImage(request, url));
  }
  // Everything else: default network behaviour, nothing cached.
});

export {};
