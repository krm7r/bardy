/* Bardy service worker.
   Two modes, chosen by the page that registers it (see /assets/bardy-pwa.js):
   • /sw.js?mode=app  — the INSTALLED app. Saves every page, asset and game so the whole app works offline.
   • /sw.js           — a normal browser visit. Stores nothing (it keeps the site installable, serves games the
                        visitor chose to save, and removes offline copies left behind by older versions). */
const VERSION = 'bardy-shell-v95';
const OFFLINE_GAMES_CACHE = 'bardy-games-offline-v1';
const APP_MODE = new URL(self.location.href).searchParams.get('mode') === 'app';

const SHELL = [
  '/', '/404.html', '/about.html',
  '/ai.html', '/all.html', '/article.html',
  '/contact.html', '/events.html', '/help.html',
  '/images.html', '/index.html',
  '/news.html', '/privacy.html', '/radio.html',
  '/results.html', '/sitemap.html', '/terms.html',
  '/updates.html', '/videos.html', '/web.html',
  '/tools/calc.html', '/tools/currencies.html', '/tools/matches.html', '/tools/weather.html',
  '/games/index.html', '/games/games.js', '/games/games.css',
  '/games/thumbs/bazbooz.webp', '/games/thumbs/guard.webp', '/games/thumbs/hairline.webp',
  '/games/thumbs/hill-climb.webp', '/games/thumbs/hole-swallow.webp',
  '/games/thumbs/metro-rush.webp', '/games/thumbs/neon-run.webp',
  '/games/thumbs/stickman-fort.webp', '/games/thumbs/watermelon.webp',
  '/manifest.webmanifest', '/suggestions.json',
  '/assets/apple-touch-icon.png', '/assets/bardy-apps.css', '/assets/bardy-apps.js',
  '/assets/bardy-article.css', '/assets/bardy-article.js', '/assets/bardy-content.css',
  '/assets/bardy-feed.css', '/assets/bardy-feed.js', '/assets/bardy-home.css',
  '/assets/bardy-home.js', '/assets/bardy-logo.webp', '/assets/bardy-news.css',
  '/assets/bardy-news.js', '/assets/bardy-prices.js', '/assets/bardy-pwa.js',
  '/assets/bardy-radio-share-preview.jpg', '/assets/bardy-results.css', '/assets/bardy-search.js',
  '/assets/bardy-share-preview.jpg', '/assets/bardy-shell.css', '/assets/bardy-shell.js',
  '/assets/bardy-ui.css', '/assets/favicon.png', '/assets/flag-search-logo.webp',
  '/assets/icon-192.png', '/assets/icon-512.png', '/assets/news-placeholder.svg',
  '/assets/papyrus-light.webp', '/assets/site-placeholder.svg', '/assets/bg/CREDITS.md',
  '/assets/bg/backgrounds.json', '/assets/bg/photos/abu-simbel-1.webp',
  '/assets/bg/photos/giza-1.webp', '/assets/bg/photos/karnak-1.webp', '/assets/bg/photos/luxor-1.webp',
  '/assets/bg/photos/nile-1.webp', '/assets/bg/photos/philae-1.webp', '/assets/bg/photos/sphinx-1.webp',
];
const GAME_PAGES = [
  '/games/play/bazbooz.html', '/games/play/guard.html', '/games/play/hairline.html',
  '/games/play/hill-climb.html', '/games/play/hole-swallow.html', '/games/play/metro-rush.html',
  '/games/play/neon-run.html', '/games/play/stickman-fort.html',
  '/games/play/watermelon.html',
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
  ['/tools/matches', '/tools/matches.html'], ['/tools/matches.html', '/tools/matches.html'],
  ['/weather', '/tools/weather.html'], ['/currencies', '/tools/currencies.html'], ['/calc', '/tools/calc.html'], ['/matches', '/tools/matches.html'],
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
  // Normal visit: nothing is downloaded. Installed app: save the whole app.
  if (!APP_MODE) { event.waitUntil(self.skipWaiting()); return; }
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
          await cache.put(path.slice(0, -'.html'.length), cleanRes.clone());
        }
      } catch (err) {
        console.warn('[Bardy SW] failed to precache', path, err?.message || err);
      }
    }));
    // The app also keeps every game, so it can be played without internet.
    const games = await caches.open(OFFLINE_GAMES_CACHE);
    await Promise.all(GAME_PAGES.map(async path => {
      try {
        if (await games.match(path, { ignoreSearch: true })) return;
        const res = await fetch(new Request(path, { cache: 'reload', redirect: 'follow' }));
        if (res.ok) await games.put(path, await stripRedirect(res));
      } catch (err) {
        console.warn('[Bardy SW] failed to save game', path, err?.message || err);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => {
      if (key === OFFLINE_GAMES_CACHE) return false;          // games saved by the visitor / the app are kept
      if (APP_MODE) return key !== VERSION;                    // app: drop old versions only
      return true;                                             // normal visit: drop any offline copy
    }).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || request.method !== 'GET') return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/app/')) return;

  // Games the visitor saved on purpose (works in both modes).
  if (url.pathname.startsWith('/games/play/')) {
    // Cloudflare serves /games/play/x.html as /games/play/x: match the saved copy under either form.
    const gameKey = url.pathname.endsWith('.html') ? url.pathname : url.pathname + '.html';
    event.respondWith((async () => {
      try {
        const res = await fetch(request, { cache: 'no-store' });
        if (res && res.ok) {
          const gamesCache = await caches.open(OFFLINE_GAMES_CACHE);
          if (await gamesCache.match(gameKey, { ignoreSearch: true })) {
            const clean = await stripRedirect(res.clone());
            gamesCache.put(gameKey, clean).catch(() => {});
          }
        }
        return res;
      } catch {
        const gamesCache = await caches.open(OFFLINE_GAMES_CACHE);
        const cachedGame = await gamesCache.match(gameKey, { ignoreSearch: true });
        if (cachedGame) return await stripRedirect(cachedGame);
        if (!APP_MODE) return Response.error();
        const fallback = await caches.match('/games/index.html', { ignoreSearch: true });
        return fallback ? await stripRedirect(fallback) : Response.error();
      }
    })());
    return;
  }

  // Everything below is the installed app only. A normal visit goes straight to the network.
  if (!APP_MODE) return;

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
