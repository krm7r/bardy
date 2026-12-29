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
    smartData: { weather: null, currencies: null, prayer: null, prayerCity: null, prayerFailed: false, prayerLoading: false, matches: null, matchesFailed: false, matchesUpdatedAt: null, matchesLoading: false },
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

  /* ---------- Prayer Smart Card ---------- */
  function prayerCairoOffsetHours(date) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', timeZoneName: 'shortOffset' }).formatToParts(date);
      const tz = parts.find(p => p.type === 'timeZoneName')?.value || 'GMT+2';
      const m = tz.match(/GMT([+-]\d+)/);
      return m ? Number(m[1]) : 2;
    } catch { return 2; }
  }

  function calcEgyptPrayerTimes(date, lat, lng) {
    const tz = prayerCairoOffsetHours(date);
    let yy = date.getFullYear(), mm = date.getMonth() + 1;
    const day = date.getDate();
    if (mm <= 2) { yy -= 1; mm += 12; }
    const A = Math.floor(yy / 100), B = 2 - A + Math.floor(A / 4);
    const jd = Math.floor(365.25 * (yy + 4716)) + Math.floor(30.6001 * (mm + 1)) + day + B - 1524.5;
    const D = jd - 2451545.0;
    const rad = Math.PI / 180, deg = 180 / Math.PI;
    const g = (357.529 + 0.98560028 * D) % 360;
    const q = (280.459 + 0.98564736 * D) % 360;
    const L = (q + 1.915 * Math.sin(g * rad) + 0.020 * Math.sin(2 * g * rad)) % 360;
    const e = 23.439 - 0.00000036 * D;
    const RA = Math.atan2(Math.cos(e * rad) * Math.sin(L * rad), Math.cos(L * rad)) * deg / 15;
    const eqt = (q / 15) - ((RA % 24 + 24) % 24);
    const eqtFix = eqt > 12 ? eqt - 24 : eqt < -12 ? eqt + 24 : eqt;
    const decl = Math.asin(Math.sin(e * rad) * Math.sin(L * rad)) * deg;
    const noon = 12 + tz - lng / 15 - eqtFix;
    const hourAngle = angle => {
      const cosH = (Math.sin(angle * rad) - Math.sin(lat * rad) * Math.sin(decl * rad)) / (Math.cos(lat * rad) * Math.cos(decl * rad));
      if (cosH > 1 || cosH < -1) return 0;
      return Math.acos(cosH) * deg / 15;
    };
    const asrAngle = Math.atan(1 / (1 + Math.tan(Math.abs(lat - decl) * rad))) * deg;
    const times = [
      { key: 'fajr', name: 'الفجر', h: noon - hourAngle(-19.5) },
      { key: 'sunrise', name: 'الشروق', h: noon - hourAngle(-0.833) },
      { key: 'dhuhr', name: 'الظهر', h: noon + 1 / 60 },
      { key: 'asr', name: 'العصر', h: noon + hourAngle(asrAngle) },
      { key: 'maghrib', name: 'المغرب', h: noon + hourAngle(-0.833) },
      { key: 'isha', name: 'العشاء', h: noon + hourAngle(-17.5) }
    ];
    return times.map(t => {
      const totalMin = Math.round((((t.h % 24) + 24) % 24) * 60);
      const hh = Math.floor(totalMin / 60) % 24, mm2 = totalMin % 60;
      const h12 = hh % 12 || 12, ampm = hh >= 12 ? 'م' : 'ص';
      return { ...t, minutes: totalMin, label: `${h12}:${String(mm2).padStart(2, '0')} ${ampm}` };
    });
  }

  function parsePrayerTimeStr(raw, key) {
    const m = String(raw || '').trim().match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM|ص|م)?/i);
    if (!m) return null;
    let hh = Number(m[1]), mm = Number(m[2]);
    const mer = (m[3] || '').toUpperCase();
    if ((mer === 'PM' || mer === 'م') && hh < 12) hh += 12;
    else if ((mer === 'AM' || mer === 'ص') && hh === 12) hh = 0;
    else if (!mer && ['asr', 'maghrib', 'isha'].includes(key) && hh < 12) hh += 12;
    const h12 = hh % 12 || 12, ampm = hh >= 12 ? 'م' : 'ص';
    return { minutes: hh * 60 + mm, label: `${h12}:${String(mm).padStart(2, '0')} ${ampm}` };
  }

  function prayerSmartCard() {
    const cityObj = state.smartData.prayerCity || FEED_CITIES[0];
    const now = new Date();
    const cairoNow = new Date(now.toLocaleString('en-US', { timeZone: 'Africa/Cairo' }));
    const nowMin = cairoNow.getHours() * 60 + cairoNow.getMinutes();
    let list = calcEgyptPrayerTimes(cairoNow, cityObj.lat, cityObj.lng);
    let isOfficial = false;
    const apiData = state.smartData.prayer;
    if (apiData?.success && apiData?.timings) {
      const keys = [['fajr', 'الفجر'], ['sunrise', 'الشروق'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
      const parsed = keys.map(([k, name], idx) => {
        const p = parsePrayerTimeStr(apiData.timings[k], k);
        return p ? { key: k, name, ...p } : list[idx];
      });
      if (parsed.filter(Boolean).length === 6) { list = parsed; isOfficial = true; }
    }
    const prayersOnly = list.filter(p => p.key !== 'sunrise');
    let nextIdx = prayersOnly.findIndex(p => p.minutes > nowMin);
    const wrapsTomorrow = nextIdx === -1;
    if (wrapsTomorrow) nextIdx = 0;
    const next = prayersOnly[nextIdx];
    const diffMin = wrapsTomorrow ? (24 * 60 - nowMin + next.minutes) : (next.minutes - nowMin);
    const dh = Math.floor(diffMin / 60), dm = diffMin % 60;
    const rem = dh > 0 ? `بعد ${dh} س و ${dm} د` : `بعد ${dm} دقيقة`;
    const srcNote = isOfficial ? (apiData?.source === 'aladhan' ? 'المساحة المصرية' : 'أوقاف مصر') : 'حساب فلكي';
    const gridHtml = list.map(p => `<div class="feed-prayer-cell${p.key === next.key ? ' is-next' : ''}"><span>${esc(p.name)}</span><strong>${esc(p.label)}</strong></div>`).join('');
    const offlineOverlay = (state.smartData.prayerFailed && !apiData)
      ? `<div class="feed-offline-overlay" role="status"><span class="feed-offline-ico">📡</span><strong>لا يوجد إنترنت</strong><button class="feed-smart-btn primary" type="button" data-refresh-prayer>إعادة المحاولة</button></div>`
      : '';
    const blurCls = offlineOverlay ? ' is-blurred' : '';
    return `<aside class="feed-smart-card is-prayer${offlineOverlay ? ' is-offline' : ''}" data-smart-card="prayer">
      <div class="feed-smart-inner${blurCls}">
        <div class="feed-smart-head"><span class="feed-smart-badge">🕌 الصلاة القادمة</span><span class="feed-smart-badge">${esc(cityObj.ar)}</span></div>
        <div class="feed-prayer-hero"><strong>${esc(next.name)}</strong><span>${esc(next.label)}</span></div>
        <p class="feed-smart-sub">${esc(rem)} · ${esc(srcNote)}</p>
        <div class="feed-prayer-grid">${gridHtml}</div>
        <div class="feed-smart-actions"><a class="feed-smart-btn primary" href="/all?q=${encodeURIComponent('مواقيت الصلاة')}">كل المواقيت</a></div>
      </div>${offlineOverlay}
    </aside>`;
  }

  async function fetchAladhanPrayer(cityObj) {
    const url = `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(cityObj.en)}&country=Egypt&method=5&timezonestring=Africa%2FCairo`;
    const res = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(7000) });
    if (!res.ok) return null;
    const json = await res.json();
    const t = json?.data?.timings;
    if (!t || !t.Fajr || !t.Dhuhr || !t.Asr || !t.Maghrib || !t.Isha) return null;
    return {
      success: true,
      source: 'aladhan',
      timings: {
        fajr: String(t.Fajr).split(' ')[0],
        sunrise: String(t.Sunrise || '').split(' ')[0],
        dhuhr: String(t.Dhuhr).split(' ')[0],
        asr: String(t.Asr).split(' ')[0],
        maghrib: String(t.Maghrib).split(' ')[0],
        isha: String(t.Isha).split(' ')[0]
      }
    };
  }

  const PRAYER_CACHE_TTL = 24 * 60 * 60 * 1000;
  function isPrayerTimingsSane(timings, cityObj) {
    if (!timings) return false;
    const cairoNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Cairo' }));
    const ref = calcEgyptPrayerTimes(cairoNow, cityObj.lat, cityObj.lng);
    const refDhuhr = ref.find(x => x.key === 'dhuhr')?.minutes;
    const refFajr = ref.find(x => x.key === 'fajr')?.minutes;
    const gotDhuhr = parsePrayerTimeStr(timings.dhuhr, 'dhuhr')?.minutes;
    const gotFajr = parsePrayerTimeStr(timings.fajr, 'fajr')?.minutes;
    if (!Number.isFinite(gotDhuhr) || !Number.isFinite(gotFajr)) return false;
    return Math.abs(gotDhuhr - refDhuhr) <= 75 && Math.abs(gotFajr - refFajr) <= 75;
  }
  async function updatePrayer(force = false) {
    if (state.smartData.prayerLoading) return;
    state.smartData.prayerLoading = true;
    const cityObj = await resolveWeatherCity() || FEED_CITIES[0];
    state.smartData.prayerCity = cityObj;
    const dateKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
    const cKey = `bardy:prayer:v2:${cityObj.en}:${dateKey}`;
    let cached = null;
    try {
      const saved = JSON.parse(localStorage.getItem(cKey) || 'null');
      if (saved?.success && saved?.timings && isPrayerTimingsSane(saved.timings, cityObj)) {
        cached = saved;
        state.smartData.prayer = saved;
        state.smartData.prayerFailed = false;
        const fresh = Number(saved.savedAt || 0) > 0 && (Date.now() - Number(saved.savedAt)) < PRAYER_CACHE_TTL;
        if (fresh && !force) {
          state.smartData.prayerLoading = false;
          refreshPrayerCardInDom();
          return;
        }
      }
    } catch {}
    let loaded = null;
    try {
      const al = await fetchAladhanPrayer(cityObj);
      if (al && isPrayerTimingsSane(al.timings, cityObj)) loaded = { ...al, savedAt: Date.now() };
    } catch {}
    if (!loaded) {
      try {
        const res = await fetch(`${WORKER}/app/prayer?city=${encodeURIComponent(cityObj.ar)}&lat=${cityObj.lat}&lng=${cityObj.lng}`, {
          headers: { Accept: 'application/json' },
          cache: 'no-store',
          signal: AbortSignal.timeout(6000)
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.success && json?.timings && isPrayerTimingsSane(json.timings, cityObj)) {
            loaded = { ...json, savedAt: Date.now() };
          }
        }
      } catch {}
    }
    if (loaded) {
      state.smartData.prayer = loaded;
      state.smartData.prayerFailed = false;
      try { localStorage.setItem(cKey, JSON.stringify(loaded)); } catch {}
    } else if (!cached) {
      state.smartData.prayerFailed = true;
    } else {
      state.smartData.prayerFailed = false;
    }
    state.smartData.prayerLoading = false;
    refreshPrayerCardInDom();
  }

  /* ---------- Matches Smart Card (Top 4) ---------- */
  const MT_TZ = 'Africa/Cairo';
  const MT_LOC = 'ar-EG-u-nu-latn';
  const MT_HOUR = 3600000;
  const MT_DAY = 86400000;
  const MT_LEAGUE_ID = '4829';
  const MT_SDB_BASE = 'https://www.thesportsdb.com/api/v1/json/123/';
  const MT_ESPN_HOSTS = ['https://site.web.api.espn.com', 'https://site.api.espn.com'];
  const MT_ALIASES = { 'Pyramids FC': 'Pyramids', 'Al Masry Club': 'Al Masry', 'ZED FC': 'ZED' };
  const MT_TEAMS = {
    'Al Ahly': 'الأهلي', Zamalek: 'الزمالك', Pyramids: 'بيراميدز', 'Al Masry': 'المصري',
    'Al Ittihad Alexandria': 'الاتحاد', Smouha: 'سموحة', ENPPI: 'إنبي',
    'National Bank of Egypt': 'البنك الأهلي', 'El Gouna': 'الجونة', 'Ghazl El Mahalla': 'غزل المحلة',
    'Al-Mokawloon al-Arab': 'المقاولون', 'Abou Qir Fertilizers': 'أبو قير', 'El Qanah': 'القناة',
    Petrojet: 'بتروجت', 'Modern Sport': 'مودرن سبورت', ZED: 'زد', 'Wadi Degla': 'وادي دجلة',
    'Asyut Petroleum': 'بترول أسيوط', "Tala'ea El Gaish": 'طلائع الجيش', 'Ceramica Cleopatra': 'سيراميكا',
    Ismaily: 'الإسماعيلي', 'Haras El Hodoud': 'حرس الحدود', 'Kahraba Ismailia': 'كهرباء الإسماعيلية',
    Pharco: 'فاركو', Egypt: 'مصر', Algeria: 'الجزائر', Morocco: 'المغرب', Tunisia: 'تونس',
    Libya: 'ليبيا', Sudan: 'السودان', Nigeria: 'نيجيريا', Senegal: 'السنغال', Ghana: 'غانا',
    Cameroon: 'الكاميرون', 'Ivory Coast': 'كوت ديفوار', 'South Africa': 'جنوب أفريقيا',
    'Raja Casablanca': 'الرجاء', 'Wydad Casablanca': 'الوداد', 'RS Berkane': 'نهضة بركان',
    'AS FAR Rabat': 'الجيش الملكي', 'Esperance de Tunis': 'الترجي', 'Espérance de Tunis': 'الترجي',
    'Al Hilal Omdurman': 'الهلال', 'Mamelodi Sundowns': 'صن داونز', 'TP Mazembe': 'مازيمبي',
    'Simba SC': 'سيمبا', 'Young Africans': 'يانج أفريكانز'
  };
  const MT_EG_SIDES = new Set(['Egypt', 'Al Ahly', 'Zamalek', 'Pyramids FC', 'Pyramids', 'Al Masry', 'Al Masry Club', 'ZED FC', 'Ceramica Cleopatra', 'Smouha', 'Ismaily']);
  const MT_LIVE_CODES = { '1H': 'ش1', HT: 'استراحة', '2H': 'ش2', ET: 'إضافي', BT: 'استراحة', P: 'ترجيح', LIVE: 'مباشر' };
  const MT_ESPN_LEAGUES = [
    { slug: 'caf.champions', name: 'أبطال أفريقيا' },
    { slug: 'caf.confed', name: 'الكونفدرالية' },
    { slug: 'caf.nations_qual', name: 'تصفيات أفريقيا' },
    { slug: 'caf.nations', name: 'أمم أفريقيا' },
    { slug: 'fifa.world', name: 'كأس العالم' },
    { slug: 'fifa.friendly', name: 'ودية' }
  ];
  const MT_CLUB_COLORS = {
    'Al Ahly': ['#dc2626', '#991b1b'], Zamalek: ['#f8fafc', '#dc2626'], Pyramids: ['#1d4ed8', '#0f172a'],
    'Al Masry': ['#16a34a', '#14532d'], 'Al Ittihad Alexandria': ['#15803d', '#14532d'], Smouha: ['#2563eb', '#1e3a8a'],
    ENPPI: ['#0284c7', '#0c4a6e'], 'National Bank of Egypt': ['#ea580c', '#1e293b'], 'El Gouna': ['#0f172a', '#f59e0b'],
    'Ghazl El Mahalla': ['#0ea5e9', '#0369a1'], 'Al-Mokawloon al-Arab': ['#facc15', '#111827'],
    'Ceramica Cleopatra': ['#b91c1c', '#d97706'], 'Modern Sport': ['#0284c7', '#0f172a'], ZED: ['#10b981', '#064e3b'],
    Ismaily: ['#facc15', '#1e3a8a'], Petrojet: ['#1d4ed8', '#dc2626'], "Tala'ea El Gaish": ['#991b1b', '#1e293b'],
    'Haras El Hodoud': ['#15803d', '#1e293b'], Pharco: ['#ea580c', '#0f172a'], 'Wadi Degla': ['#eab308', '#111827'],
    Egypt: ['#dc2626', '#111827']
  };
  const mtCanon = n => MT_ALIASES[n] ?? n;
  const mtTeamAr = n => MT_TEAMS[mtCanon(n)] ?? MT_TEAMS[n] ?? n;
  const mtTimeF = new Intl.DateTimeFormat(MT_LOC, { timeZone: MT_TZ, hour: 'numeric', minute: '2-digit' });
  const mtKeyF = new Intl.DateTimeFormat('en-CA', { timeZone: MT_TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
  const mtShortF = new Intl.DateTimeFormat(MT_LOC, { timeZone: MT_TZ, day: 'numeric', month: 'short' });
  const mtFmtTime = t => (Number.isFinite(t) ? mtTimeF.format(t) : '--:--');
  function mtDayTag(t) {
    const k = Number.isFinite(t) ? mtKeyF.format(t) : '';
    const now = Date.now();
    if (k === mtKeyF.format(now)) return 'اليوم';
    if (k === mtKeyF.format(now + MT_DAY)) return 'غداً';
    if (k === mtKeyF.format(now - MT_DAY)) return 'أمس';
    return mtShortF.format(t);
  }
  function mtReadCache(key) {
    try { const raw = localStorage.getItem('matchat_card:' + key); return raw ? JSON.parse(raw) : null; } catch { return null; }
  }
  function mtWriteCache(key, v) {
    try { localStorage.setItem('matchat_card:' + key, JSON.stringify({ t: Date.now(), v })); } catch {}
  }
  let mtBadges = {};
  try {
    const saved = JSON.parse(localStorage.getItem('matchat:badges_v1') || 'null');
    if (saved && Date.now() - saved.t < 7 * MT_DAY) mtBadges = saved.v || {};
  } catch {}
  async function mtLoadBadges() {
    if (Object.keys(mtBadges).length >= 10) return;
    try {
      const res = await fetch(`${MT_SDB_BASE}lookup_all_teams.php?id=${MT_LEAGUE_ID}`, { signal: AbortSignal.timeout(7000) });
      if (!res.ok) return;
      const data = await res.json();
      const map = {};
      (data?.teams ?? []).forEach(t => {
        const url = t.strBadge || t.strTeamBadge || t.strTeamLogo;
        if (url && t.strTeam) { map[mtCanon(t.strTeam)] = url; map[t.strTeam] = url; }
      });
      if (Object.keys(map).length) {
        mtBadges = { ...mtBadges, ...map };
        try { localStorage.setItem('matchat:badges_v1', JSON.stringify({ t: Date.now(), v: mtBadges })); } catch {}
      }
    } catch {}
  }
  function mtParseSdb(e) {
    if (!e || (!e.strTimestamp && !e.dateEvent)) return null;
    const iso = e.strTimestamp ?? `${e.dateEvent}T${e.strTime || '00:00:00'}`;
    const start = Date.parse(/Z|[+-]\d\d:\d\d$/.test(iso) ? iso : iso + 'Z');
    if (!Number.isFinite(start)) return null;
    const code = (e.strStatus || '').toUpperCase();
    let status = 'upcoming';
    if (e.strPostponed === 'yes' || ['PST', 'POSTP', 'CANC', 'ABD'].includes(code)) status = 'postponed';
    else if (['FT', 'AET', 'PEN', 'AWD', 'WO', 'MATCH FINISHED'].includes(code)) status = 'finished';
    else if (code in MT_LIVE_CODES) status = Date.now() - start > 3.5 * MT_HOUR ? 'pending' : 'live';
    return {
      id: 'sdb-' + e.idEvent, start, status, clock: MT_LIVE_CODES[code],
      home: { name: mtCanon(e.strHomeTeam), ar: mtTeamAr(e.strHomeTeam), badge: e.strHomeTeamBadge },
      away: { name: mtCanon(e.strAwayTeam), ar: mtTeamAr(e.strAwayTeam), badge: e.strAwayTeamBadge },
      homeScore: e.intHomeScore === null || e.intHomeScore === '' ? null : Number(e.intHomeScore),
      awayScore: e.intAwayScore === null || e.intAwayScore === '' ? null : Number(e.intAwayScore)
    };
  }
  function mtParseEspn(e) {
    const c = e.competitions?.[0];
    const home = c?.competitors?.find(x => x.homeAway === 'home');
    const away = c?.competitors?.find(x => x.homeAway === 'away');
    if (!home || !away || ![home, away].some(x => MT_EG_SIDES.has(x.team?.displayName))) return null;
    const start = Date.parse(e.date);
    if (!Number.isFinite(start)) return null;
    const type = (c.status ?? e.status)?.type;
    const name = type?.name || '';
    let status = type?.state === 'in' ? 'live' : type?.state === 'post' ? 'finished' : 'upcoming';
    if (/POSTPONED|CANCELED|ABANDONED|SUSPENDED/.test(name)) status = 'postponed';
    const scored = status === 'live' || status === 'finished';
    return {
      id: 'espn-' + e.id, start, status,
      clock: status === 'live' ? (name === 'STATUS_HALFTIME' ? 'استراحة' : c.status?.displayClock) : undefined,
      home: { name: mtCanon(home.team.displayName), ar: mtTeamAr(home.team.displayName), badge: home.team.logo },
      away: { name: mtCanon(away.team.displayName), ar: mtTeamAr(away.team.displayName), badge: away.team.logo },
      homeScore: scored ? Number(home.score) : null,
      awayScore: scored ? Number(away.score) : null
    };
  }
  const MT_CACHE_TTL = 3 * MT_HOUR;
  async function mtFetchSdb(force) {
    const c = mtReadCache('sdb_near');
    if (c && !force && Date.now() - c.t < MT_CACHE_TTL && Array.isArray(c.v) && c.v.length) return c.v;
    try {
      const [nextRes, pastRes] = await Promise.all([
        fetch(`${MT_SDB_BASE}eventsnextleague.php?id=${MT_LEAGUE_ID}`, { signal: AbortSignal.timeout(8000) }),
        fetch(`${MT_SDB_BASE}eventspastleague.php?id=${MT_LEAGUE_ID}`, { signal: AbortSignal.timeout(8000) })
      ]);
      if (!nextRes.ok && !pastRes.ok) throw new Error('SDB failed');
      const nextJson = nextRes.ok ? await nextRes.json() : { events: [] };
      const pastJson = pastRes.ok ? await pastRes.json() : { events: [] };
      const events = [
        ...(Array.isArray(nextJson.events) ? nextJson.events : []),
        ...(Array.isArray(pastJson.events) ? pastJson.events : [])
      ].map(mtParseSdb).filter(Boolean);
      if (events.length) {
        mtWriteCache('sdb_near', events);
        return events;
      }
      if (c && Array.isArray(c.v) && c.v.length) return c.v;
      return events;
    } catch (e) {
      if (c && Array.isArray(c.v) && c.v.length) return c.v;
      throw e;
    }
  }
  async function mtFetchEspn(force) {
    const c = mtReadCache('espn_near_v2');
    if (c && !force && Date.now() - c.t < MT_CACHE_TTL && Array.isArray(c.v)) return c.v;
    const now = new Date();
    const y = now.getFullYear();
    const years = now.getMonth() >= 9 ? [y, y + 1] : [y];
    let anyOk = false;
    const tasks = [];
    for (const l of MT_ESPN_LEAGUES) {
      for (const yr of years) {
        tasks.push((async () => {
          for (const host of MT_ESPN_HOSTS) {
            try {
              const r = await fetch(`${host}/apis/site/v2/sports/soccer/${l.slug}/scoreboard?dates=${yr}&limit=200`, { signal: AbortSignal.timeout(7000) });
              if (!r.ok) continue;
              anyOk = true;
              const d = await r.json();
              return (d.events ?? []).map(mtParseEspn).filter(Boolean);
            } catch {}
          }
          return null;
        })());
      }
    }
    const res = await Promise.allSettled(tasks);
    const list = [];
    res.forEach(r => { if (r.status === 'fulfilled' && Array.isArray(r.value)) list.push(...r.value); });
    if (anyOk) {
      mtWriteCache('espn_near_v2', list);
      return list;
    }
    if (c && Array.isArray(c.v)) return c.v;
    throw new Error('ESPN failed');
  }
  function mtMatchKey(m) {
    const day = Number.isFinite(m.start)
      ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(m.start))
      : '';
    const h = String(m.home?.name || m.home?.ar || '').trim().toLowerCase();
    const a = String(m.away?.name || m.away?.ar || '').trim().toLowerCase();
    return `${h}|${a}|${day}`;
  }
  function mtPickTopFour(matches) {
    const rankStatus = s => (s === 'live' ? 3 : s === 'finished' ? 2 : s === 'upcoming' ? 1 : 0);
    const byKey = new Map();
    for (const m of matches) {
      if (!m) continue;
      const k = mtMatchKey(m);
      const prev = byKey.get(k);
      if (!prev) { byKey.set(k, m); continue; }
      const rNew = rankStatus(m.status), rPrev = rankStatus(prev.status);
      const hasScoreNew = m.homeScore !== null && m.awayScore !== null;
      const hasScorePrev = prev.homeScore !== null && prev.awayScore !== null;
      if (rNew > rPrev || (rNew === rPrev && hasScoreNew && !hasScorePrev)) {
        byKey.set(k, {
          ...m,
          home: { ...m.home, badge: m.home?.badge || prev.home?.badge },
          away: { ...m.away, badge: m.away?.badge || prev.away?.badge }
        });
      } else {
        byKey.set(k, {
          ...prev,
          home: { ...prev.home, badge: prev.home?.badge || m.home?.badge },
          away: { ...prev.away, badge: prev.away?.badge || m.away?.badge }
        });
      }
    }
    const all = [...byKey.values()];
    const now = Date.now();
    const live = all.filter(m => m.status === 'live').sort((a, b) => a.start - b.start);
    const upcoming = all.filter(m => m.status === 'upcoming' && m.start >= now - 600000).sort((a, b) => a.start - b.start);
    const finished = all.filter(m => m.status === 'finished').sort((a, b) => b.start - a.start);
    const picked = [];
    const push = list => {
      for (const m of list) {
        if (picked.length >= 4) break;
        if (!picked.some(x => x.id === m.id || mtMatchKey(x) === mtMatchKey(m))) picked.push(m);
      }
    };
    if (finished.length) push(finished.slice(0, 1));
    if (live.length) push(live);
    push(upcoming);
    push(finished.slice(1));
    return picked;
  }
  function mtBadgeHtml(team) {
    const colors = MT_CLUB_COLORS[mtCanon(team.name || '')] || ['#334155', '#0f172a'];
    const isLight = colors[0] === '#f8fafc' || colors[0] === '#facc15' || colors[0] === '#eab308';
    const txt = isLight ? '#0f172a' : '#ffffff';
    const label = esc((team.ar || '?').slice(0, 2));
    const fb = `<span class="feed-match-crest" style="background:linear-gradient(135deg,${colors[0]} 55%,${colors[1]} 55%);color:${txt}">${label}</span>`;
    const src = team.badge || mtBadges[mtCanon(team.name || '')] || mtBadges[team.name || ''] || '';
    if (!src) return fb;
    return `<span class="feed-match-crest" style="background:transparent;border-color:transparent"><img src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="feed-match-crest" style="display:none;background:linear-gradient(135deg,${colors[0]} 55%,${colors[1]} 55%);color:${txt}">${label}</span></span>`;
  }
  function matchesSmartCard() {
    const list = state.smartData.matches;
    const liveCount = Array.isArray(list) ? list.filter(m => m.status === 'live').length : 0;
    const spinning = state.smartData.matchesLoading ? ' is-spinning' : '';
    const statusText = state.smartData.matchesLoading
      ? 'جاري تحديث المواعيد…'
      : state.smartData.matchesUpdatedAt
      ? `محدّث ${mtFmtTime(state.smartData.matchesUpdatedAt)}`
      : 'مواعيد ونتائج بتوقيت القاهرة';
    let bodyHtml;
    if (!list) {
      bodyHtml = `<div class="feed-match-empty">جاري تحميل أهم 4 مباريات…</div>`;
    } else if (!list.length) {
      bodyHtml = `<div class="feed-match-empty">${state.smartData.matchesFailed ? 'تعذّر الاتصال بالمصدر حاليًا — جرّب التحديث' : 'لا توجد مباريات متاحة حاليًا'}</div>`;
    } else {
      bodyHtml = `<div class="feed-match-list">${list.map(m => {
        const isLive = m.status === 'live';
        const isFin = m.status === 'finished' && m.homeScore !== null && m.awayScore !== null;
        const mid = isLive
          ? `<strong class="feed-match-score" dir="rtl"><span>${m.homeScore ?? 0}</span><span class="feed-match-sep">-</span><span>${m.awayScore ?? 0}</span></strong><small>${esc(m.clock || 'مباشر')}</small>`
          : isFin
          ? `<strong class="feed-match-score" dir="rtl"><span>${m.homeScore}</span><span class="feed-match-sep">-</span><span>${m.awayScore}</span></strong><small>انتهت</small>`
          : `<strong>${esc(mtFmtTime(m.start))}</strong><small>${esc(mtDayTag(m.start))}</small>`;
        return `<a class="feed-match-row${isLive ? ' is-live' : ''}" href="/tools/matches">
          <div class="feed-match-side is-home"><span class="feed-match-name">${esc(m.home.ar)}</span>${mtBadgeHtml(m.home)}</div>
          <div class="feed-match-mid">${mid}</div>
          <div class="feed-match-side is-away">${mtBadgeHtml(m.away)}<span class="feed-match-name">${esc(m.away.ar)}</span></div>
        </a>`;
      }).join('')}</div>`;
    }
    const offlineOverlay = (state.smartData.matchesFailed && (!list || !list.length))
      ? `<div class="feed-offline-overlay" role="status"><span class="feed-offline-ico">📡</span><strong>لا يوجد إنترنت</strong><button class="feed-smart-btn primary" type="button" data-refresh-matches>إعادة المحاولة</button></div>`
      : '';
    return `<aside class="feed-smart-card is-matches${offlineOverlay ? ' is-offline' : ''}" data-smart-card="matches">
      <div class="feed-smart-inner${offlineOverlay ? ' is-blurred' : ''}">
        <div class="feed-smart-head">
          <span class="feed-smart-badge">⚽ أهم 4 مباريات</span>
          <span style="display:inline-flex;align-items:center;gap:6px">
            ${liveCount > 0 ? `<span class="feed-match-live-pill">${liveCount} لايف</span>` : ''}
            <button class="feed-smart-icon-mini${spinning}" type="button" data-refresh-matches aria-label="تحديث الماتشات" title="تحديث الماتشات">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"></path><path d="M21 3v5h-5"></path></svg>
            </button>
          </span>
        </div>
        ${bodyHtml}
        <p class="feed-smart-sub">${esc(statusText)}</p>
        <div class="feed-smart-actions"><a class="feed-smart-btn primary" href="/tools/matches">كل الماتشات</a></div>
      </div>${offlineOverlay}
    </aside>`;
  }
  async function updateMatches(force = false) {
    if (state.smartData.matchesLoading) return;
    state.smartData.matchesLoading = true;
    refreshMatchesCardInDom();
    const res = await Promise.allSettled([mtFetchSdb(force), mtFetchEspn(force)]);
    const sdb = res[0].status === 'fulfilled' ? res[0].value : [];
    const espn = res[1].status === 'fulfilled' ? res[1].value : [];
    const failedAll = res[0].status === 'rejected' && res[1].status === 'rejected';
    state.smartData.matches = mtPickTopFour([...sdb, ...espn]);
    state.smartData.matchesFailed = failedAll;
    if (!failedAll) state.smartData.matchesUpdatedAt = Date.now();
    state.smartData.matchesLoading = false;
    refreshMatchesCardInDom();
  }

  function refreshPrayerCardInDom() {
    const pr = document.getElementById('homeNewsGrid')?.querySelector('[data-smart-card="prayer"]');
    if (pr) pr.outerHTML = prayerSmartCard();
  }
  function refreshMatchesCardInDom() {
    const mt = document.getElementById('homeNewsGrid')?.querySelector('[data-smart-card="matches"]');
    if (mt) mt.outerHTML = matchesSmartCard();
  }
  async function loadSmartData() {
    updatePrices();
    updatePrayer();
    updateMatches(false);
    mtLoadBadges().then(() => refreshMatchesCardInDom());
    if (state._smartTimer) clearInterval(state._smartTimer);
    if (state._prayerTick) clearInterval(state._prayerTick);
    // تحديث كل دقيقة طالما الصفحة ظاهرة
    state._smartTimer = setInterval(() => {
      if (document.hidden) return;
      updatePrices();
      updatePrayer();
      updateMatches(false);
    }, 60000);
    // تحديث العد التنازلي للصلاة فقط كل 30 ثانية بدون إعادة رسم باقي الكروت
    state._prayerTick = setInterval(() => {
      if (!document.hidden && state.smartData.prayerCity) refreshPrayerCardInDom();
    }, 30000);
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
    const pr = grid.querySelector('[data-smart-card="prayer"]');
    if (pr) pr.outerHTML = prayerSmartCard();
    const mt = grid.querySelector('[data-smart-card="matches"]');
    if (mt) mt.outerHTML = matchesSmartCard();
  }

  function buildFirstBatchMarkup(items) {
    // Smart cards appear ONCE, spaced out within the first 50 results
    const slots = new Map([
      [2, weatherSmartCard],
      [6, prayerSmartCard],
      [11, matchesSmartCard],
      [17, currenciesSmartCard],
      [24, goldSmartCard],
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
      if (append) applyPageData(cached.data, page, true);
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
        const prBtn = e.target.closest('[data-refresh-prayer]');
        if (prBtn) { updatePrayer(true); return; }
        const mtBtn = e.target.closest('[data-refresh-matches]');
        if (mtBtn) { updateMatches(true); return; }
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
