/* أسعار العملات (البنك المركزي) والذهب: تُجلب ثم تُحفظ في المتصفح وتُعرض منه */
(() => {
  const KEY = 'bardy:prices:v1';
  const MIN_GAP = 55000;
  let inflight = null, lastTry = 0;

  const read = () => {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  };
  let memory = read();
  const valid = n => Number.isFinite(n) && n > 0;
  const getJson = async url => {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const json = await res.json();
    if (json.success === false) throw new Error(json.error || 'failed');
    return json;
  };

  async function fetchFx() {
    const json = await getJson('/api/worker/app/currencies?base=EGP&quotes=USD,EUR,SAR');
    const fx = { at: Date.now(), date: json.date || '' };
    for (const item of json.data || []) {
      const egp = 1 / Number(item.rate); // الرد: كم وحدة أجنبية مقابل جنيه واحد
      if (item.quote && valid(egp)) {
        fx[item.quote] = egp;
        fx.date = fx.date || item.date || '';
      }
    }
    if (!fx.USD) throw new Error('no USD rate');
    return fx;
  }

  async function fetchGold(usd) {
    const json = await getJson('/api/gold');
    const g24 = Number(json.usdPerOunce) / 31.1034768 * usd;
    if (!valid(g24)) throw new Error('no gold price');
    return { at: Date.now(), g24, g21: g24 * 21 / 24, g18: g24 * 18 / 24 };
  }

  function refresh() {
    if (inflight) return inflight;
    if (Date.now() - lastTry < MIN_GAP) return Promise.resolve(memory);
    lastTry = Date.now();
    inflight = (async () => {
      const next = { ...memory, ...read() };
      try { next.fx = await fetchFx(); } catch (e) { console.warn('[Bardy prices] fx', e.message); }
      try { if (next.fx?.USD) next.gold = await fetchGold(next.fx.USD); } catch (e) { console.warn('[Bardy prices] gold', e.message); }
      memory = next;
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
      return next;
    })().finally(() => { inflight = null; });
    return inflight;
  }

  const money = (n, digits = 2) => valid(Number(n)) ? Number(n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '—';
  const time = at => at ? new Date(at).toLocaleString('ar-EG-u-nu-latn', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : '';

  // الطقس: من الـ API، ولو مفيش نت من آخر نتيجة محفوظة
  async function weather(city = 'Cairo') {
    const key = 'bardy:weather:card:' + city;
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
    try {
      const json = await getJson('/api/worker/app/weather?city=' + encodeURIComponent(city));
      const now = json.forecast?.properties?.timeseries?.[0]?.data;
      const temp = now?.instant?.details?.air_temperature;
      if (!Number.isFinite(temp)) throw new Error('no temperature');
      const symbol = String(now.next_1_hours?.summary?.symbol_code || now.next_6_hours?.summary?.symbol_code || '');
      const words = [['thunder', 'رعد'], ['rain', 'ممطر'], ['fog', 'شبورة'], ['partlycloudy', 'غائم جزئيًا'], ['cloudy', 'غائم'], ['fair', 'صافي غالبًا'], ['clear', 'صافي']];
      const result = { temp, city: json.cityArabicOrLocalized || json.city || city, condition: words.find(w => symbol.includes(w[0]))?.[1] || '', at: Date.now() };
      const det = now.instant.details;
      if (Number.isFinite(det.relative_humidity)) result.humidity = Math.round(det.relative_humidity);
      if (Number.isFinite(det.wind_speed)) result.wind = Math.round(det.wind_speed * 3.6);
      const dayOf = t => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date(t));
      const byDay = new Map();
      for (const p of json.forecast.properties.timeseries) {
        const v = p.data?.instant?.details?.air_temperature;
        if (!p.time || !Number.isFinite(v)) continue;
        const k = dayOf(p.time); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(v);
      }
      const today = byDay.get(dayOf(Date.now()));
      if (today) { result.max = Math.round(Math.max(...today)); result.min = Math.round(Math.min(...today)); }
      result.days = [...byDay].filter(([k]) => k > dayOf(Date.now())).slice(0, 3).map(([k, v]) => ({ name: new Date(k + 'T12:00:00Z').toLocaleDateString('ar-EG', { weekday: 'long', timeZone: 'UTC' }), max: Math.round(Math.max(...v)), min: Math.round(Math.min(...v)) }));
      try { localStorage.setItem(key, JSON.stringify(result)); } catch {}
      return result;
    } catch (e) {
      console.warn('[Bardy weather]', e.message);
      return saved ? { ...saved, offline: true } : null;
    }
  }

  window.BardyPrices = { weather, read: () => ({ ...memory, ...read() }), refresh, money, time };
})();
