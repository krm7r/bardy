/* Bardy PWA — offline storage is only for the installed app.
   • Installed app (standalone window): registers the full offline worker (/sw.js?mode=app) which saves every page,
     asset and game so the app works offline.
   • Normal browser visit: registers a "light" worker that stores nothing (it only keeps the site installable and
     serves games the visitor saved on purpose), and clears any offline copy left by older versions. */
(() => {
  if (!('serviceWorker' in navigator) || window.__bardyPwa) return;
  window.__bardyPwa = true;
  const OPTS = { updateViaCache: 'none' };
  const APP_SW = '/sw.js?mode=app';
  const LIGHT_SW = '/sw.js';
  const isApp = () =>
    ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some(m => matchMedia(`(display-mode: ${m})`).matches) ||
    navigator.standalone === true;
  const isAppWorker = reg => [reg && reg.active, reg && reg.waiting, reg && reg.installing]
    .some(w => w && /[?&]mode=app/.test(w.scriptURL));

  async function start() {
    try {
      if (isApp()) { await navigator.serviceWorker.register(APP_SW, OPTS); return; }
      const reg = await navigator.serviceWorker.getRegistration('/');
      if (isAppWorker(reg)) return;            // the app is installed on this device: keep its offline copy
      await navigator.serviceWorker.register(LIGHT_SW, OPTS);
    } catch (e) { /* ignore */ }
  }
  start();
  addEventListener('appinstalled', () => { navigator.serviceWorker.register(APP_SW, OPTS).catch(() => {}); });
})();
