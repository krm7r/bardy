const VERSION = 'bardy-shell-v54-offline';
const OFFLINE_GAMES_CACHE = 'bardy-games-offline-v1';
const SHELL = [
  '/', '/index.html', '/article.html', '/all.html', '/results.html', '/web.html', '/ai.html',
  '/images.html', '/videos.html', '/news.html', '/events.html', '/updates.html',
  '/about.html', '/contact.html', '/privacy.html', '/terms.html', '/help.html',
  '/sitemap.html', '/404.html', '/radio.html', '/suggestions.json', '/manifest.webmanifest',
  '/games/index.html', '/games/games.js', '/games/games.css',
  '/games/thumbs/bazbooz.webp', '/games/thumbs/guard.webp', '/games/thumbs/hairline.webp', '/games/thumbs/hill-climb.webp', '/games/thumbs/hole-swallow.webp', '/games/thumbs/metro-rush.webp', '/games/thumbs/mini-world.webp', '/games/thumbs/neon-run.webp', '/games/thumbs/stickman-fort.webp', '/games/thumbs/watermelon.webp',
  '/tools/weather.html', '/tools/currencies.html', '/tools/calc.html',
  '/assets/bardy-logo.webp', '/assets/bardy-share-preview.jpg', '/assets/bardy-radio-share-preview.jpg',
  '/assets/flag-search-logo.webp', '/assets/papyrus-light.webp',
  '/assets/icon-192.png', '/assets/icon-512.png', '/assets/apple-touch-icon.png',
  '/assets/favicon.png', '/assets/site-placeholder.svg', '/assets/news-placeholder.svg',
  '/assets/bardy-home.css', '/assets/bardy-home.js', '/assets/bardy-feed.css', '/assets/bardy-feed.js', '/assets/bardy-prices.js', '/assets/bardy-article.css',
  '/assets/bardy-article.js', '/assets/bardy-results.css', '/assets/bardy-search.js',
  '/assets/bardy-news.css', '/assets/bardy-news.js', '/assets/bardy-content.css',
  '/assets/bardy-shell.css', '/assets/bardy-shell.js', '/assets/bardy-ui.css',
  '/assets/bardy-apps.js', '/assets/bardy-apps.css',
  '/assets/bg/backgrounds.json',
  '/assets/bg/photos/giza-1.webp', '/assets/bg/photos/sphinx-1.webp',
  '/assets/bg/photos/karnak-1.webp', '/assets/bg/photos/abu-simbel-1.webp',
  '/assets/bg/photos/nile-1.webp', '/assets/bg/photos/luxor-1.webp', '/assets/bg/photos/philae-1.webp',
];
const SHELL_PATHS = new Set(SHELL);
const OFFLINE_DOCUMENTS = new Map([
  ['/', '/'], ['/index.html', '/index.html'], ['/article', '/article.html'], ['/article.html', '/article.html'],
  ['/all', '/all.html'], ['/all.html', '/all.html'], ['/results', '/results.html'], ['/results.html', '/results.html'], ['/web', '/web.html'], ['/web.html', '/web.html'],
  ['/ai', '/ai.html'], ['/ai.html', '/ai.html'], ['/images', '/images.html'],
  ['/images.html', '/images.html'], ['/videos', '/videos.html'], ['/videos.html', '/videos.html'],
  ['/news', '/news.html'], ['/news.html', '/news.html'],
  ['/games', '/games/index.html'], ['/games/', '/games/index.html'], ['/games/index.html', '/games/index.html'],

  ['/tools/weather', '/tools/weather.html'], ['/tools/weather.html', '/tools/weather.html'],
  ['/tools/currencies', '/tools/currencies.html'], ['/tools/currencies.html', '/tools/currencies.html'],
  ['/tools/calc', '/tools/calc.html'], ['/tools/calc.html', '/tools/calc.html'],
  ['/weather', '/tools/weather.html'], ['/currencies', '/tools/currencies.html'], ['/calc', '/tools/calc.html'],
  ['/events', '/events.html'], ['/events.html', '/events.html'],
  ['/updates', '/updates.html'], ['/updates.html', '/updates.html'],
  ['/about', '/about.html'], ['/about.html', '/about.html'],
  ['/contact', '/contact.html'], ['/contact.html', '/contact.html'],
  ['/privacy', '/privacy.html'], ['/privacy.html', '/privacy.html'],
  ['/terms', '/terms.html'], ['/terms.html', '/terms.html'],
  ['/help', '/help.html'], ['/help.html', '/help.html'],
  ['/sitemap', '/sitemap.html'], ['/sitemap.html', '/sitemap.html'],
  ['/radio', '/radio.html'], ['/radio.html', '/radio.html'],
]);

async function stripRedirect(res) {
  if (!res || !res.redirected) return res;
  const body = await res.arrayBuffer();
  return new Response(body, {
    status: res.status,
    statusText: res.statusText,
    headers: new Headers(res.headers),
  });
}

function normalizeNavPath(pathname) {
  const clean = String(pathname || '/').replace(/\/+$/, '') || '/';
  return clean.toLowerCase();
}

function resolveDocumentPath(pathname) {
  const raw = String(pathname || '/');
  const norm = normalizeNavPath(raw);
  return (
    OFFLINE_DOCUMENTS.get(raw) ||
    OFFLINE_DOCUMENTS.get(norm) ||
    (SHELL_PATHS.has(`${norm}.html`) ? `${norm}.html` : null) ||
    (SHELL_PATHS.has(`${norm}/index.html`) ? `${norm}/index.html` : null) ||
    null
  );
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.all(SHELL.map(async path => {
      try {
        const res = await fetch(new Request(path, { cache: 'reload', redirect: 'follow' }));
        if (!res.ok) return;
        const cleanRes = await stripRedirect(res);
        await cache.put(path, cleanRes);
        // Also alias extensionless clean URL for HTML documents (e.g. /about -> /about.html)
        if (path.endsWith('/index.html')) {
          const dirPath = path.slice(0, -'/index.html'.length) || '/';
          await cache.put(dirPath, cleanRes.clone());
        } else if (path.endsWith('.html') && path !== '/index.html' && path !== '/404.html') {
          const cleanPath = path.slice(0, -'.html'.length);
          await cache.put(cleanPath, cleanRes.clone());
        }
      } catch (err) {
        console.warn('[Bardy SW] failed to precache', path, err?.message || err);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== VERSION && key !== OFFLINE_GAMES_CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.method !== 'GET') return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/app/')) return;

  if (url.pathname.startsWith('/games/play/')) {
    event.respondWith((async () => {
      try {
        const res = await fetch(request, { cache: 'no-store' });
        if (res && res.ok) {
          const gamesCache = await caches.open(OFFLINE_GAMES_CACHE);
          if (await gamesCache.match(request, { ignoreSearch: true })) {
            const clean = await stripRedirect(res.clone());
            gamesCache.put(request, clean).catch(() => {});
          }
        }
        return res;
      } catch {
        const gamesCache = await caches.open(OFFLINE_GAMES_CACHE);
        const cachedGame = await gamesCache.match(request, { ignoreSearch: true });
        if (cachedGame) return await stripRedirect(cachedGame);
        const fallback = await caches.match('/games/index.html', { ignoreSearch: true });
        return fallback ? await stripRedirect(fallback) : Response.error();
      }
    })());
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(request, { cache: 'no-store' });
      } catch {
        const cache = await caches.open(VERSION);
        const normPath = normalizeNavPath(url.pathname);
        const documentPath = resolveDocumentPath(url.pathname);
        const candidates = [documentPath, normPath, url.pathname, '/'].filter(Boolean);
        for (const key of candidates) {
          const cached = await cache.match(key, { ignoreSearch: true });
          if (cached) return await stripRedirect(cached);
        }
        return Response.error();
      }
    })());
    return;
  }

  if (!SHELL_PATHS.has(url.pathname)) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(async cached => {
      if (cached) return await stripRedirect(cached);
      return fetch(request);
    }),
  );
});
