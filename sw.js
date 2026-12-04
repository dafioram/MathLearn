// Offline-first service worker for MathLearn.
// Imports js/modules/manifest.js so newly added topics are precached automatically
// and trigger a service worker update when the module list changes.
importScripts('./js/modules/manifest.js');

const CACHE_PREFIX = 'mathlearn-';
const CACHE_NAME = `${CACHE_PREFIX}v2`;

const CORE_ASSETS = [
  './index.html',
  './practice.html',
  './quiz.html',
  './css/styles.css',
  './js/core/app.js',
  './js/core/home.js',
  './js/core/loader.js',
  './js/core/practice-renderer.js',
  './js/core/progress.js',
  './js/core/pwa.js',
  './js/core/quiz-renderer.js',
  './js/core/quiz-session.js',
  './js/modules/manifest.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

const MODULE_ASSETS = (self.MATH_SITE_MODULE_FILES || []).map((file) =>
  file.startsWith('./') || file.startsWith('/') ? file : `./${file}`
);

const PRECACHE_URLS = [...new Set([...CORE_ASSETS, ...MODULE_ASSETS])];

function normalizedCacheUrl(requestUrl) {
  const url = new URL(requestUrl);
  const scopeUrl = new URL(self.registration.scope);
  if (url.pathname === scopeUrl.pathname) {
    return new URL('index.html', scopeUrl).href;
  }
  return `${url.origin}${url.pathname}`;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      const requests = PRECACHE_URLS.map(
        (asset) => new Request(new URL(asset, self.registration.scope), { cache: 'reload' })
      );
      const entries = await Promise.all(
        requests.map(async (request) => {
          const response = await fetch(request);
          if (!response.ok || response.redirected) {
            throw new Error(`Precache failed (${response.status}) for ${request.url}`);
          }
          return [request.url, response];
        })
      );
      await Promise.all(entries.map(([url, response]) => cache.put(url, response)));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const scopeUrl = new URL(self.registration.scope);
  if (url.origin !== scopeUrl.origin || !url.pathname.startsWith(scopeUrl.pathname)) return;
  if (url.pathname === new URL('sw.js', scopeUrl).pathname) return;

  const key = normalizedCacheUrl(request.url);
  const cachePromise = caches.open(CACHE_NAME);
  const networkPromise = fetch(key).then(async (response) => {
    if (response && response.ok && response.type === 'basic' && !response.redirected) {
      const cache = await cachePromise;
      await cache.put(key, response.clone());
    }
    return response;
  });

  // Register waitUntil synchronously during fetch dispatch for background revalidation.
  event.waitUntil(networkPromise.catch(() => {}));

  event.respondWith(
    cachePromise.then(async (cache) => {
      const cached = await cache.match(key);
      if (cached) return cached;

      try {
        return await networkPromise;
      } catch (_) {
        if (request.mode === 'navigate') {
          const fallback = await cache.match(new URL('index.html', scopeUrl).href);
          if (fallback) return fallback;
        }
        return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
      }
    })
  );
});
