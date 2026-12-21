/* Bardy Home Feed: standalone module for news + utility cards + infinite scroll (50 per batch) */
(() => {
  if (window.__bardyFeed) return;
  window.__bardyFeed = true;

  const WORKER = '/api/worker';
  const PAGE_SIZE = 50;
  const CACHE_TTL = 300000;
  const RETENTION_TTL = 604800000;

  const BARDY_GAMES = [
    { id: 'guard', title: 'حارس الحارة', cat: 'أكشن', thumb: '/games/thumbs/guard.webp', href: '/games/play/guard.html' },
    { id: 'neon-run', title: 'نيون رن', cat: 'سرعة', thumb: '/games/thumbs/neon-run.webp', href: '/games/play/neon-run.html' },
    { id: 'metro-rush', title: 'عدّاء المحطات', cat: 'جري', thumb: '/games/thumbs/metro-rush.webp', href: '/games/play/metro-rush.html' },
    { id: 'mini-world', title: 'عالم الياسمين 3D', cat: 'مغامرة', thumb: '/games/thumbs/mini-world.webp', href: '/games/play/mini-world.html' },
    { id: 'hill-climb', title: 'تحدي الهضاب', cat: 'سباق', thumb: '/games/thumbs/hill-climb.webp', href: '/games/play/hill-climb.html' },
    { id: 'hole-swallow', title: 'الحفرة البلّاعة 3D', cat: '3D', thumb: '/games/thumbs/hole-swallow.webp', href: '/games/play/hole-swallow.html' },
    { id: 'stickman-fort', title: 'حصن الاستيكمان', cat: 'دفاع', thumb: '/games/thumbs/stickman-fort.webp', href: '/games/play/stickman-fort.html' },
    { id: 'bazbooz', title: 'لعبة البزبوز', cat: 'تحدي', thumb: '/games/thumbs/bazbooz.webp', href: '/games/play/bazbooz.html' },
    { id: 'watermelon', title: 'بطّيخة!', cat: 'ألغاز', thumb: '/games/thumbs/watermelon.webp', href: '/games/play/watermelon.html' },
    { id: 'hairline', title: 'على آخر شعرة', cat: 'مهارة', thumb: '/games/thumbs/hairline.webp', href: '/games/play/hairline.html' }
  ];

  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let state = {
    category: '',
    categories: [],
    items: [],
    page: 1,
    totalPages: 1,
    hasMore: false,
    loading: false,
    requestId: 0,
    smartData: { weather: null, currencies: null },
    observer: null
  };

  function articleId(item) {
    let u = '';
    for (const v of [item?.url, item?.link, item?.href, item?.canonical_url, item?.source_url]) {
      const raw = String(v || '').trim();
      if (!raw || raw === '#') continue;
      try {
        const x = new URL(raw, location.origin);
        if (x.protocol === 'http:' || x.protocol === 'https:') { u = x.href; break; }
      } catch {}
    }
    return String(item?.id || item?.guid || u || item?.title || 'خبر').trim().slice(0, 1000) || 'خبر';
  }

  function categoryLabel(value) {
    const found = state.categories.find(c => c.id === value);
    return found?.name || value || 'مصر';
  }

  function normalizeCategories(values) {
    const seen = new Set();
    return (Array.isArray(values) ? values : []).map(value => {
      const id = typeof value === 'string' ? value.trim() : String(value?.id || value?.slug || value?.category || '').trim();
      const name = typeof value === 'string' ? id : String(value?.name || value?.label || value?.title || id).trim();
      return id && name ? { id, name } : null;
    }).filter(item => item && !seen.has(item.id) && seen.add(item.id));
  }

  function newsCardMarkup(item, index) {
    const image = item.image_url || item.image || '/assets/news-placeholder.svg';
    const sourceUrl = item.url || item.link || '';
    const title = item.title || 'خبر بدون عنوان';
    const hostOf = u => { try { return new URL(String(u)).hostname.replace(/^www\./, ''); } catch { return ''; } };
    const description = item.description || item.text || item.summary || 'اضغط لقراءة تفاصيل الخبر من المصدر.';
    const shareParams = new URLSearchParams({
      id: articleId(item),
      title: String(title).slice(0, 300),
      description: String(description).slice(0, 300),
      image: String(image).slice(0, 1200),
      source: String(item.source || hostOf(sourceUrl)).slice(0, 120),
      url: String(sourceUrl).slice(0, 1500),
      back: '/'
    });
    const articleUrl = `/article?${shareParams.toString()}`;
    return `<article class="home-news-card ${index === 0 ? 'featured' : ''}">
      <a href="${esc(articleUrl)}"><img referrerpolicy="no-referrer" class="home-news-card-image" src="${esc(image)}" alt="${esc(item.image_alt || title)}" loading="${index < 2 ? 'eager' : 'lazy'}" decoding="async" onerror="this.onerror=null;this.src='/assets/news-placeholder.svg'"></a>
      <div class="home-news-card-body">
        <h3><a href="${esc(articleUrl)}">${esc(title)}</a></h3>
        <p>${esc(description)}</p>
        <div class="home-news-card-meta"><span>${esc(item.source || hostOf(sourceUrl) || 'مصدر الخبر')}</span><span>${esc(categoryLabel(item.category))}</span></div>
      </div>
    </article>`;
  }

  function pickRandomGame(excludeId = '') {
    const pool = BARDY_GAMES.filter(g => g.id !== excludeId);
    return pool[Math.floor(Math.random() * pool.length)] || BARDY_GAMES[0];
  }

  function weatherSmartCard() {
    const w = state.smartData.weather;
    const temp = w?.temp != null ? `${Math.round(w.temp)}°م` : '—';
    const city = w?.city || 'القاهرة';
    const desc = w?.description || '';
    return `<aside class="feed-smart-card is-weather" data-smart-card="weather">
      <div class="feed-smart-head"><span class="feed-smart-badge">☀️ الطقس</span><span class="feed-smart-badge">${esc(city)}</span></div>
      <div class="feed-smart-big">${esc(temp)}</div>
      ${desc ? `<p class="feed-smart-sub">${esc(desc)}</p>` : ''}
      <div class="feed-smart-actions"><a class="feed-smart-btn primary" href="/tools/weather">تفاصيل الطقس</a></div>
    </aside>`;
  }

  function currenciesSmartCard() {
    const fx = window.BardyPrices.read().fx;
    const show = n => n ? `${window.BardyPrices.money(n)} ج.م` : '—';
    const usd = show(fx?.USD), eur = show(fx?.EUR), sar = show(fx?.SAR);
    return `<aside class="feed-smart-card" data-smart-card="currencies">
      <div class="feed-smart-head"><span class="feed-smart-badge">💱 أخبار العملات</span></div>
      <h3 class="feed-smart-title">أسعار الصرف مقابل الجنيه</h3>
      <div class="feed-smart-rows">
        <div class="feed-smart-row"><span>الدولار الأمريكي</span><strong>${esc(usd)}</strong></div>
        <div class="feed-smart-row"><span>اليورو الأوروبي</span><strong>${esc(eur)}</strong></div>
        <div class="feed-smart-row"><span>الريال السعودي</span><strong>${esc(sar)}</strong></div>
      </div>
      <div class="feed-smart-actions"><a class="feed-smart-btn primary" href="/tools/currencies">كل العملات</a></div>
    </aside>`;
  }

  function goldSmartCard() {
    const gold = window.BardyPrices.read().gold;
    const show = n => n ? `${window.BardyPrices.money(n, 0)} ج.م` : '—';
    const g24 = show(gold?.g24), g21 = show(gold?.g21), g18 = show(gold?.g18);
    const note = gold ? `تقديري من السعر العالمي، بدون مصنعية · ${window.BardyPrices.time(gold.at)}` : 'جاري تحميل السعر…';
    return `<aside class="feed-smart-card is-gold" data-smart-card="gold">
      <div class="feed-smart-head"><span class="feed-smart-badge">🪙 أسعار الذهب</span></div>
      <h3 class="feed-smart-title">سعر جرام الذهب</h3>
      <p class="feed-smart-sub">${esc(note)}</p>
      <div class="feed-smart-rows">
        <div class="feed-smart-row"><span>عيار 24</span><strong>${esc(g24)}</strong></div>
        <div class="feed-smart-row"><span>عيار 21</span><strong>${esc(g21)}</strong></div>
        <div class="feed-smart-row"><span>عيار 18</span><strong>${esc(g18)}</strong></div>
      </div>
      <div class="feed-smart-actions"><a class="feed-smart-btn primary" href="/tools/currencies">متابعة الذهب</a></div>
    </aside>`;
  }

  function gameSmartCard(game = pickRandomGame()) {
    return `<aside class="feed-smart-card is-game" data-smart-card="game" data-game-id="${esc(game.id)}">
      <div class="feed-smart-head"><span class="feed-smart-badge">🎮 لعبة مقترحة</span><span class="feed-smart-badge">${esc(game.cat)}</span></div>
      <img class="feed-game-thumb" src="${esc(game.thumb)}" alt="${esc(game.title)}" loading="lazy">
      <h3 class="feed-smart-title">${esc(game.title)}</h3>
      <div class="feed-smart-actions">
        <a class="feed-smart-btn primary" href="${esc(game.href)}">العب الآن</a>
        <button class="feed-smart-btn" type="button" data-random-game>لعبة أخرى</button>
      </div>
    </aside>`;
  }

  async function loadSmartData() {
    await updatePrices();
    // تحديث كل دقيقة طالما الصفحة ظاهرة
    setInterval(() => { if (!document.hidden) updatePrices(); }, 60000);
  }

  const FEED_CITIES = [
    { ar: 'القاهرة', en: 'Cairo', lat: 30.0444, lng: 31.2357 },
    { ar: 'الإسكندرية', en: 'Alexandria', lat: 31.2001, lng: 29.9187 },
    { ar: 'الجيزة', en: 'Giza', lat: 30.0131, lng: 31.2089 },
    { ar: 'الزقازيق', en: 'Zagazig', lat: 30.5877, lng: 31.5020 },
    { ar: 'المنصورة', en: 'Mansoura', lat: 31.0409, lng: 31.3785 },
    { ar: 'طنطا', en: 'Tanta', lat: 30.7865, lng: 31.0004 },
    { ar: 'بورسعيد', en: 'Port Said', lat: 31.2653, lng: 32.3019 },
    { ar: 'الإسماعيلية', en: 'Ismailia', lat: 30.5965, lng: 32.2715 },
    { ar: 'السويس', en: 'Suez', lat: 29.9668, lng: 32.5498 },
    { ar: 'أسيوط', en: 'Asyut', lat: 27.1783, lng: 31.1859 },
    { ar: 'الأقصر', en: 'Luxor', lat: 25.6872, lng: 32.6396 },
    { ar: 'أسوان', en: 'Aswan', lat: 24.0889, lng: 32.8998 }
  ];
  let feedGeoDone = false;
  async function resolveWeatherCity() {
    try {
      const saved = localStorage.getItem('bardy_ev_city_v1');
      if (saved) {
        const hit = FEED_CITIES.find(c => c.ar === saved || c.en === saved);
        if (hit) return hit;
      }
    } catch {}
    if (!feedGeoDone) {
      feedGeoDone = true;
      try {
        const res = await fetch('https://get.geojs.io/v1/ip/geo.json', { cache: 'no-store' });
        if (res.ok) {
          const geo = await res.json();
          const lat = Number(geo.latitude), lng = Number(geo.longitude);
          const inEg = String(geo.country_code || '').toUpperCase() === 'EG' || (lat >= 22 && lat <= 32 && lng >= 24 && lng <= 37);
          if (inEg && Number.isFinite(lat) && Number.isFinite(lng)) {
            let best = FEED_CITIES[0], minD = Infinity;
            for (const c of FEED_CITIES) {
              const d = (c.lat - lat) ** 2 + (c.lng - lng) ** 2;
              if (d < minD) { minD = d; best = c; }
            }
            try { localStorage.setItem('bardy_ev_city_v1', best.ar); } catch {}
            return best;
          }
        }
      } catch {}
    }
    return FEED_CITIES[0];
  }

  async function updatePrices() {
    const cityObj = await resolveWeatherCity();
    const [, weather] = await Promise.all([window.BardyPrices.refresh(), window.BardyPrices.weather(cityObj.en)]);
    if (weather) state.smartData.weather = { temp: weather.temp, city: cityObj.ar,
      description: weather.offline ? `آخر نتيجة محفوظة · ${window.BardyPrices.time(weather.at)}` : weather.condition };
    else state.smartData.weather = { temp: null, city: cityObj.ar, description: '' };
    refreshSmartCardsInDom();
  }

  function refreshSmartCardsInDom() {
    const grid = document.getElementById('homeNewsGrid');
    if (!grid) return;
    const w = grid.querySelector('[data-smart-card="weather"]');
    if (w) w.outerHTML = weatherSmartCard();
    const c = grid.querySelector('[data-smart-card="currencies"]');
    if (c) c.outerHTML = currenciesSmartCard();
    const g = grid.querySelector('[data-smart-card="gold"]');
    if (g) g.outerHTML = goldSmartCard();
  }

  function buildFirstBatchMarkup(items) {
    // Smart cards appear ONCE, spaced out within the first 50 results
    const slots = new Map([
      [2, weatherSmartCard],
      [9, currenciesSmartCard],
      [17, goldSmartCard],
      [36, () => gameSmartCard()]
    ]);
    const out = [];
    items.forEach((item, idx) => {
      out.push(newsCardMarkup(item, idx));
      if (slots.has(idx)) {
        out.push(slots.get(idx)());
        slots.delete(idx);
      }
    });
    // If fewer than 37 items returned, append any remaining smart cards once at the end
    for (const fn of slots.values()) out.push(fn());
    return out.join('');
  }

  function renderFilters() {
    const nav = document.getElementById('homeNewsFilters');
    if (!nav) return;
    const options = [{ id: '', name: 'كل الأخبار' }, ...state.categories];
    nav.innerHTML = `<label class="home-news-filter-select"><span>التصنيف</span><select data-home-news-filter-select aria-label="تصنيف أخبار الصفحة الرئيسية">${options.map(item => `<option value="${esc(item.id)}" ${item.id === state.category ? 'selected' : ''}>${esc(item.name)}</option>`).join('')}</select></label>`;
  }

  function cacheKey(category, page = 1) {
    return `bardy:home-news:v4:${category || 'all'}:page-${page}`;
  }

  function readCache(category, page = 1) {
    try {
      const value = JSON.parse(localStorage.getItem(cacheKey(category, page)) || 'null');
      if (value?.data?.success && Date.now() - Number(value.savedAt || 0) <= RETENTION_TTL) return value;
    } catch {}
    return null;
  }

  function saveArticlesToSession(items) {
    try {
      const saved = JSON.parse(sessionStorage.getItem('bardy:news-articles:v1') || '{}');
      items.forEach(item => { const key = articleId(item); if (key) saved[key] = item; });
      const keys = Object.keys(saved);
      keys.slice(0, Math.max(0, keys.length - 300)).forEach(key => delete saved[key]);
      sessionStorage.setItem('bardy:news-articles:v1', JSON.stringify(saved));
    } catch {}
  }

  function applyPageData(data, page, append = false) {
    const cats = normalizeCategories(data?.categories);
    if (cats.length) state.categories = cats;
    const rawItems = Array.isArray(data?.items) ? data.items : Array.isArray(data?.articles) ? data.articles : Array.isArray(data?.results) ? data.results : [];
    const cleanItems = rawItems.filter(item => item && item.title);
    saveArticlesToSession(cleanItems);

    state.page = Math.max(1, Number(data?.page || page));
    const total = Number(data?.total || cleanItems.length) || cleanItems.length;
    state.totalPages = Math.max(1, Number(data?.total_pages || Math.ceil(total / PAGE_SIZE)) || 1);
    state.hasMore = (cleanItems.length > 0) && (Boolean(data?.has_more) || state.page < state.totalPages);

    const grid = document.getElementById('homeNewsGrid');
    if (!grid) return;

    if (!append) {
      state.items = cleanItems;
      renderFilters();
      grid.innerHTML = cleanItems.length ? buildFirstBatchMarkup(cleanItems) : `<div class="home-news-empty">لا توجد أخبار ${state.category ? `ضمن تصنيف «${esc(categoryLabel(state.category))}»` : 'متاحة'} حاليًا.</div>`;
    } else if (cleanItems.length) {
      const startIdx = state.items.length;
      state.items = [...state.items, ...cleanItems];
      grid.insertAdjacentHTML('beforeend', cleanItems.map((item, i) => newsCardMarkup(item, startIdx + i)).join(''));
    }

    const sentinel = document.getElementById('homeFeedSentinel');
    if (sentinel) {
      sentinel.hidden = !state.hasMore;
      sentinel.textContent = state.hasMore ? (state.loading ? 'جارٍ جلب المزيد من الأخبار…' : 'مرّر لتحميل المزيد من الأخبار…') : '';
    }
  }

  async function loadPage(page = 1, { force = false, append = false } = {}) {
    const grid = document.getElementById('homeNewsGrid');
    const refresh = document.querySelector('[data-home-news-refresh]');
    const notice = document.getElementById('homeNewsNotice');
    if (!grid || (append && state.loading)) return;

    state.loading = true;
    const requestId = ++state.requestId;
    const category = state.category || '';
    const cached = readCache(category, page);
    const age = cached ? Date.now() - Number(cached.savedAt || 0) : Infinity;

    if (cached && !append) applyPageData(cached.data, page, false);
    if (!force && cached && age < CACHE_TTL) {
      state.loading = false;
      if (notice) { notice.hidden = true; notice.innerHTML = ''; }
      if (refresh) { refresh.disabled = false; refresh.classList.remove('is-spinning'); }
      return;
    }

    if (append) {
      const sentinel = document.getElementById('homeFeedSentinel');
      if (sentinel) { sentinel.hidden = false; sentinel.textContent = 'جارٍ جلب المزيد من الأخبار…'; }
    }
    if (!append && !cached && !state.items.length) {
      grid.innerHTML = '<div class="home-news-loading">جارٍ تحميل أحدث الأخبار…</div>';
    }
    if (refresh && !append) { refresh.disabled = true; refresh.classList.add('is-spinning'); }

    const endpoint = new URL(`${WORKER}/news`, location.origin);
    endpoint.searchParams.set('page', String(page));
    endpoint.searchParams.set('page_size', String(PAGE_SIZE));
    if (category) endpoint.searchParams.set('category', category);

    // One automatic retry: a single slow or failed answer from the news service should not show an error.
    let timer = null;
    try {
      let data = null;
      let lastError = null;
      for (let attempt = 0; attempt < 2 && !data; attempt += 1) {
        const controller = new AbortController();
        timer = setTimeout(() => controller.abort(), attempt === 0 ? 9000 : 12000);
        try {
          const response = await fetch(endpoint.toString(), {
            cache: 'no-store',
            signal: controller.signal,
            headers: { Accept: 'application/json' }
          });
          const rawResponse = await response.text();
          let parsed = null;
          try {
            parsed = JSON.parse(rawResponse);
          } catch {
            throw Error(`استجابة الأخبار ليست JSON: ${rawResponse.slice(0, 120)}`);
          }
          if (!response.ok || !parsed?.success) throw Error(parsed?.error || `HTTP ${response.status}`);
          data = parsed;
        } catch (error) {
          lastError = error;
          if (attempt === 0) await new Promise(resolve => setTimeout(resolve, 700));
        } finally {
          clearTimeout(timer);
        }
      }
      if (!data) throw lastError || Error('news unavailable');
      try { localStorage.setItem(cacheKey(category, page), JSON.stringify({ savedAt: Date.now(), data })); } catch {}
      if (requestId !== state.requestId || category !== (state.category || '')) return;
      applyPageData(data, page, append);
      if (notice) { notice.hidden = true; notice.innerHTML = ''; }
    } catch (error) {
      if (requestId === state.requestId) {
        const message = append ? 'تعذر جلب المزيد من الأخبار حاليًا.' : 'تعذر تحميل الأخبار حاليًا.';
        if (notice) {
          notice.innerHTML = `<span>${message}</span><button type="button" data-home-news-retry>إعادة المحاولة</button>`;
          notice.hidden = false;
          notice.querySelector('[data-home-news-retry]')?.addEventListener('click', () => loadPage(1, { force: true }));
        }
        if (!append && !state.items.length) {
          grid.innerHTML = `<div class="home-news-empty home-news-error"><span>${message}</span><button type="button" data-home-news-retry>إعادة المحاولة</button></div>`;
          grid.querySelector('[data-home-news-retry]')?.addEventListener('click', () => loadPage(1, { force: true }));
        }
      }
    } finally {
      clearTimeout(timer);
      state.loading = false;
      if (requestId === state.requestId && refresh) {
        refresh.disabled = false;
        refresh.classList.remove('is-spinning');
      }
      if (requestId === state.requestId) {
        const sentinel = document.getElementById('homeFeedSentinel');
        if (sentinel) { sentinel.hidden = !state.hasMore; sentinel.textContent = state.hasMore ? 'مرّر لتحميل المزيد من الأخبار…' : ''; }
      }
    }
  }

  function setupInfiniteScroll() {
    if (state.observer) state.observer.disconnect();
    const sentinel = document.getElementById('homeFeedSentinel');
    if (!sentinel || !('IntersectionObserver' in window)) return;
    state.observer = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting) && state.hasMore && !state.loading) {
        loadPage(state.page + 1, { append: true });
      }
    }, { rootMargin: '320px 0px' });
    state.observer.observe(sentinel);
  }

  window.BardyFeed = {
    mount(container) {
      if (!container) return;
      state.category = '';
      state.items = [];
      state.page = 1;
      state.hasMore = false;

      container.innerHTML = `<section class="home-news" aria-labelledby="homeNewsTitle">
        <div class="home-news-heading">
          <div class="home-news-title"><h2 id="homeNewsTitle">نبض مصر الآن</h2><span class="home-news-pulse" aria-hidden="true" title="تحديث مباشر"></span></div>
          <div class="home-news-actions">
            <a class="home-news-icon-btn" href="/news" aria-label="كل الأخبار" title="كل الأخبار">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v13a3 3 0 0 1-3 3H6a2 2 0 0 1-2-2V5Z"></path><path d="M8 8h7M8 12h7M8 16h4"></path></svg>
            </a>
            <button class="home-news-icon-btn" type="button" data-home-news-refresh aria-label="تحديث الأخبار" title="تحديث الأخبار">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 0 0-15.5-6.3L3 8"></path><path d="M3 3v5h5"></path><path d="M3 12a9 9 0 0 0 15.5 6.3L21 16"></path><path d="M21 21v-5h-5"></path></svg>
            </button>
          </div>
        </div>
        <nav class="home-news-filters" id="homeNewsFilters" aria-label="تصنيف أخبار الصفحة الرئيسية"></nav>
        <div class="home-news-notice" id="homeNewsNotice" role="status" aria-live="polite" hidden></div>
        <div class="home-news-grid" id="homeNewsGrid" aria-live="polite"><div class="home-news-loading">جارٍ تحميل أحدث الأخبار…</div></div>
        <div class="feed-sentinel" id="homeFeedSentinel" hidden></div>
      </section>`;

      container.querySelector('[data-home-news-refresh]')?.addEventListener('click', () => loadPage(1, { force: true }));
      container.querySelector('#homeNewsFilters')?.addEventListener('change', e => {
        const select = e.target.closest('[data-home-news-filter-select]');
        if (!select || select.value === state.category) return;
        state.category = select.value || '';
        state.items = [];
        state.page = 1;
        renderFilters();
        loadPage(1, { force: false, append: false });
      });
      container.addEventListener('click', e => {
        const btn = e.target.closest('[data-random-game]');
        if (!btn) return;
        const card = btn.closest('[data-smart-card="game"]');
        if (!card) return;
        card.outerHTML = gameSmartCard(pickRandomGame(card.dataset.gameId || ''));
      });

      renderFilters();
      loadSmartData();
      loadPage(1);
      setupInfiniteScroll();
    }
  };
})();
