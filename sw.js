const VERSION = 'bardy-shell-v43-offline';
const OFFLINE_GAMES_CACHE = 'bardy-games-offline-v1';
const SHELL = [
  '/', '/index.html', '/article.html', '/results.html', '/web.html', '/ai.html',
  '/images.html', '/videos.html', '/news.html', '/events.html', '/updates.html',
  '/about.html', '/contact.html', '/privacy.html', '/terms.html', '/help.html',
  '/sitemap.html', '/404.html', '/radio.html', '/suggestions.json', '/manifest.webmanifest',
  '/games/index.html', '/games/games.js', '/games/games.css',
  '/games/thumbs/bazbooz.webp', '/games/thumbs/guard.webp', '/games/thumbs/hairline.webp', '/games/thumbs/hill-climb.webp', '/games/thumbs/hole-swallow.webp', '/games/thumbs/memory.webp', '/games/thumbs/metro-rush.webp', '/games/thumbs/mini-world.webp', '/games/thumbs/neon-run.webp', '/games/thumbs/stickman-fort.webp', '/games/thumbs/trivia.webp', '/games/thumbs/watermelon.webp', '/games/thumbs/xo.webp',
  '/games/memory.js', '/games/trivia.js', '/games/xo.js',
  '/tools/weather.html', '/tools/currencies.html', '/tools/calc.html',
  '/assets/bardy-logo.webp', '/assets/bardy-share-preview.jpg', '/assets/bardy-radio-share-preview.jpg',
  '/assets/flag-search-logo.webp', '/assets/papyrus-light.webp',
  '/assets/icon-192.png', '/assets/icon-512.png', '/assets/apple-touch-icon.png',
  '/assets/favicon.png', '/assets/site-placeholder.svg', '/assets/news-placeholder.svg',
  '/assets/bardy-home.css', '/assets/bardy-home.js', '/assets/bardy-article.css',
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
  ['/results', '/results.html'], ['/results.html', '/results.html'], ['/web', '/web.html'], ['/web.html', '/web.html'],
  ['/ai', '/ai.html'], ['/ai.html', '/ai.html'], ['/images', '/images.html'],
  ['/images.html', '/images.html'], ['/videos', '/videos.html'], ['/videos.html', '/videos.html'],
  ['/news', '/news.html'], ['/news.html', '/news.html'],
  ['/games', '/games/index.html'], ['/games/', '/games/index.html'], ['/games/index.html', '/games/index.html'],
  ['/local', '/games/index.html'],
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

self.addEventListener('install', event => {
  const freshRequests = SHELL.map(path => new Request(path, { cache: 'reload' }));
  event.waitUntil(
    caches.open(VERSION)
      .then(cache => cache.addAll(freshRequests))
      .then(() => self.skipWaiting()),
  );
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

  if (url.pathname.startsWith('/games/play/')) {
    event.respondWith((async () => {
      try {
        const res = await fetch(request, { cache: 'no-store' });
        if (res && res.ok) {
          const gamesCache = await caches.open(OFFLINE_GAMES_CACHE);
          if (await gamesCache.match(request, { ignoreSearch: true })) {
            gamesCache.put(request, res.clone()).catch(() => {});
          }
        }
        return res;
      } catch {
        const gamesCache = await caches.open(OFFLINE_GAMES_CACHE);
        const cachedGame = await gamesCache.match(request, { ignoreSearch: true });
        if (cachedGame) return cachedGame;
        return await caches.match(`${url.origin}/games/index.html`, { ignoreSearch: true }) || Response.error();
      }
    })());
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(request, { cache: 'no-store' });
      } catch {
        const documentPath = OFFLINE_DOCUMENTS.get(url.pathname);
        const cachedPage = documentPath
          ? await caches.match(`${url.origin}${documentPath}`, { ignoreSearch: true })
          : null;
        return cachedPage || await caches.match(`${url.origin}/`, { ignoreSearch: true });
      }
    })());
    return;
  }

  if (!SHELL_PATHS.has(url.pathname)) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then(cached => cached || fetch(request)),
  );
});
