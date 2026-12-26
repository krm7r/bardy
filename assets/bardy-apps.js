(() => {
  const page = document.body.dataset.app;
  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[ch]));
  const api = path => fetch(path, { headers: { Accept: 'application/json' } }).then(async response => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'تعذر الوصول إلى الخدمة');
    return data;
  });
  const status = (node, text, kind = '') => { if (!node) return; node.textContent = text; node.className = `app-status ${kind}`; };
  const formatNumber = value => Number.isFinite(Number(value)) ? Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—';
  const formatDate = value => { try { return new Intl.DateTimeFormat('ar-EG', { weekday:'short', day:'numeric', month:'short' }).format(new Date(value)); } catch { return value || '—'; } };
  const formatTime = value => { try { return new Intl.DateTimeFormat('ar-EG', { hour:'numeric', minute:'2-digit' }).format(new Date(value)); } catch { return value || '—'; } };
  const weatherIcon = code => ({ clearsky_day:'☀️', clearsky_night:'🌙', fair_day:'🌤️', fair_night:'🌙', partlycloudy_day:'⛅', partlycloudy_night:'☁️', cloudy:'☁️', lightrain:'🌦️', rain:'🌧️', heavyrain:'🌧️', lightsnow:'🌨️', snow:'❄️', fog:'🌫️' }[code] || '🌤️');
  const weatherLabel = code => ({ clearsky_day:'سماء صافية', clearsky_night:'سماء صافية', fair_day:'جو لطيف', fair_night:'جو لطيف', partlycloudy_day:'غائم جزئيًا', partlycloudy_night:'غائم جزئيًا', cloudy:'غائم', lightrain:'أمطار خفيفة', rain:'أمطار', heavyrain:'أمطار غزيرة', fog:'ضباب' }[code] || 'حالة جوية متغيرة');

  async function loadWeather(city = 'Cairo') {
    const form = $('#weather-form'), result = $('#weather-result'), state = $('#weather-status');
    status(state, 'جاري تحديث الطقس…', 'loading');
    result.innerHTML = '';
    try {
      const data = await api(`/app/weather?city=${encodeURIComponent(city)}`);
      const series = data.forecast?.properties?.timeseries || [];
      const first = series[0]?.data || {};
      const details = first.instant?.details || {};
      const code = first.next_1_hours?.summary?.symbol_code || first.next_6_hours?.summary?.symbol_code || 'fair_day';
      const cards = series.slice(0, 6).map(item => {
        const d = item.data?.instant?.details || {}, c = item.data?.next_1_hours?.summary?.symbol_code || item.data?.next_6_hours?.summary?.symbol_code || code;
        return `<article class="forecast-card"><time>${formatTime(item.time)}</time><div class="forecast-icon" aria-hidden="true">${weatherIcon(c)}</div><strong>${formatNumber(d.air_temperature)}°</strong><small>${esc(weatherLabel(c))}</small></article>`;
      }).join('');
      result.innerHTML = `<div class="weather-summary"><div class="weather-current"><div class="temperature">${formatNumber(details.air_temperature)}°</div><div class="condition">${esc(weatherLabel(code))} · ${esc(data.cityArabicOrLocalized || data.city)}</div></div><div class="metric-card"><span>الرطوبة</span><strong>${formatNumber(details.relative_humidity)}%</strong></div><div class="metric-card"><span>الرياح</span><strong>${formatNumber(details.wind_speed)} م/ث</strong></div><div class="metric-card"><span>الضغط</span><strong>${formatNumber(details.air_pressure_at_sea_level)}</strong><small>hPa</small></div><div class="metric-card"><span>الإحداثيات</span><strong>${Number(data.latitude).toFixed(2)}° N</strong><small>${Number(data.longitude).toFixed(2)}° E</small></div></div><div class="app-panel" style="margin-top:18px"><div class="app-panel-head"><h2>الساعات القادمة</h2><span class="app-muted">${esc(data.cityArabicOrLocalized || data.city)}</span></div><div class="forecast-grid">${cards}</div></div><p class="app-muted" style="margin:14px 3px 0">المصدر: ${esc(data.source || 'خدمة الطقس')} · آخر تحديث للبيانات: ${esc((v=>{if(!v)return 'قريبًا';try{return new Intl.DateTimeFormat('ar-EG',{dateStyle:'medium',timeStyle:'short'}).format(new Date(v));}catch{return v;}})(data.forecast?.properties?.meta?.updated_at))}</p>`;
      status(state, `تم التحديث الآن · ${new Date().toLocaleTimeString('ar-EG', { hour:'numeric', minute:'2-digit' })}`);
    } catch (error) { result.innerHTML = '<div class="empty-state">تعذر تحميل الطقس. جرّب اسم مدينة أخرى.</div>'; status(state, error.message, 'error'); }
  }

  async function loadCurrencies() {
    const form = $('#currency-form'), result = $('#currency-result'), state = $('#currency-status');
    const base = $('#currency-base').value || 'USD';
    const quotes = [...document.querySelectorAll('input[name="quote"]:checked')].map(input => input.value);
    status(state, 'جاري جلب أسعار البنك المركزي…', 'loading');
    result.innerHTML = '';
    try {
      const data = await api(`/app/currencies?base=${encodeURIComponent(base)}&quotes=${encodeURIComponent(quotes.join(','))}`);
      const rows = (data.data || []).map(item => `<article class="currency-card"><div class="currency-code"><span>${esc(base)} مقابل</span><strong style="display:inline;margin:0;font-size:15px">${esc(item.quote)}</strong></div><strong>${formatNumber(item.rate)}</strong><div class="currency-unit">${esc(item.method === 'cbe-buy' ? 'سعر شراء رسمي' : item.method || 'سعر رسمي')}</div><div class="currency-foot"><span>بيانات اليوم</span><span class="trend neutral">● مباشر من CBE</span></div></article>`).join('');
      result.innerHTML = `<div class="currency-grid">${rows || '<div class="empty-state">لم تصل أسعار للعملات المختارة.</div>'}</div><div class="app-panel" style="margin-top:18px"><div class="app-panel-head"><h2>ملخص الأسعار</h2><span class="app-muted">تاريخ النشر: ${esc(data.date || '—')}</span></div><table class="rate-table"><thead><tr><th>العملة الأساسية</th><th>العملة المقابلة</th><th>السعر</th><th>نوع السعر</th></tr></thead><tbody>${(data.data || []).map(item => `<tr><td>${esc(data.base)}</td><td>${esc(item.quote)}</td><td><strong>${formatNumber(item.rate)}</strong></td><td>${esc(item.method === 'cbe-buy' ? 'شراء رسمي' : item.method || 'رسمي')}</td></tr>`).join('')}</tbody></table><p class="app-muted" style="margin:14px 0 0">هذه الصفحة تعرض السعر الرسمي الحالي. لا نعرض نسبة تقلب تاريخية إلا عند توفر سلسلة تاريخية موثوقة من المصدر نفسه.</p><a class="source-link" href="${esc(data.sourceUrl)}" target="_blank" rel="noopener noreferrer">فتح مصدر البنك المركزي المصري ↗</a></div>`;
      status(state, `تم التحديث · ${data.date || 'اليوم'}`);
    } catch (error) { result.innerHTML = '<div class="empty-state">تعذر تحميل أسعار العملات حاليًا.</div>'; status(state, error.message, 'error'); }
  }

  function initCalculator() {
    const expression = $('#calc-expression'), result = $('#calc-result'), history = $('#calc-history'), state = $('#calc-status'), clearHistBtn = $('#calc-clear-history');
    let value = '';
    let justCalculated = false;
    let records = [];
    try { records = JSON.parse(localStorage.getItem('bardy:calc-history:v1') || '[]'); } catch {}

    const formatExpr = s => (s || '0').replace(/\*/g, '×').replace(/\//g, '÷');

    const evalMath = raw => {
      if (!raw) return null;
      if (!/^[0-9+\-*/().%\s]+$/.test(raw)) throw new Error('استخدم أرقامًا وعلامات حساب فقط');
      // Convert percentage expressions: A + B% -> A + (A * B / 100), standalone B% -> (B / 100)
      let expr = raw.replace(/(\d+(?:\.\d+)?)\s*([+\-])\s*(\d+(?:\.\d+)?)%/g, (_, a, op, b) => `${a}${op}(${a}*${b}/100)`);
      expr = expr.replace(/(\d+(?:\.\d+)?)%/g, '($1/100)');
      const s = expr.replace(/\s+/g, '');
      let pos = 0;
      const parseExpr = () => {
        let v = parseTerm();
        while (pos < s.length && (s[pos] === '+' || s[pos] === '-')) {
          const op = s[pos++];
          const r = parseTerm();
          v = op === '+' ? v + r : v - r;
        }
        return v;
      };
      const parseTerm = () => {
        let v = parseFactor();
        while (pos < s.length && (s[pos] === '*' || s[pos] === '/')) {
          const op = s[pos++];
          const r = parseFactor();
          if (op === '/') {
            if (r === 0) throw new Error('لا يمكن القسمة على صفر');
            v = v / r;
          } else {
            v = v * r;
          }
        }
        return v;
      };
      const parseFactor = () => {
        if (s[pos] === '+') { pos++; return parseFactor(); }
        if (s[pos] === '-') { pos++; return -parseFactor(); }
        if (s[pos] === '(') {
          pos++;
          const v = parseExpr();
          if (s[pos] !== ')') throw new Error('أقواس غير متوازنة');
          pos++;
          return v;
        }
        const start = pos;
        let hasDot = false;
        while (pos < s.length && ((s[pos] >= '0' && s[pos] <= '9') || (s[pos] === '.' && !hasDot))) {
          if (s[pos] === '.') hasDot = true;
          pos++;
        }
        if (pos === start || (pos === start + 1 && s[start] === '.')) throw new Error('صيغة حسابية غير صحيحة');
        return Number(s.slice(start, pos));
      };
      const answer = parseExpr();
      if (pos !== s.length || !Number.isFinite(answer)) throw new Error('تعذر حساب العملية');
      return String(Number(answer.toFixed(10)));
    };

    const renderHistory = () => {
      history.innerHTML = records.length
        ? records.slice(0, 8).map((item, idx) => `<button type="button" class="history-item" data-hist-idx="${idx}" style="width:100%;text-align:right;cursor:pointer"><span>${esc(formatExpr(item.expression))}</span><strong dir="ltr">= ${esc(item.result)}</strong></button>`).join('')
        : '<div class="empty-state">ستظهر العمليات الأخيرة هنا.</div>';
      history.querySelectorAll('[data-hist-idx]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = records[Number(btn.dataset.histIdx)];
          if (!item) return;
          value = String(item.result);
          justCalculated = true;
          expression.textContent = formatExpr(item.expression);
          result.textContent = item.result;
          status(state, 'تم استدعاء النتيجة');
        });
      });
    };

    const render = () => {
      expression.textContent = formatExpr(value);
      if (!value) { result.textContent = '0'; return; }
      try {
        const preview = evalMath(value);
        result.textContent = preview !== null ? preview : '…';
      } catch {
        result.textContent = '…';
      }
    };

    const calculate = () => {
      if (!value) return;
      try {
        const answerStr = evalMath(value);
        if (answerStr === null) return;
        const item = { expression: value, result: answerStr };
        records = [item, ...records.filter(old => old.expression !== item.expression)].slice(0, 8);
        localStorage.setItem('bardy:calc-history:v1', JSON.stringify(records));
        expression.textContent = formatExpr(item.expression);
        value = item.result;
        justCalculated = true;
        result.textContent = item.result;
        renderHistory();
        status(state, 'تم الحساب');
      } catch (error) {
        status(state, error.message, 'error');
      }
    };

    const applyKey = key => {
      if (key === 'clear') { value = ''; justCalculated = false; status(state, ''); return render(); }
      if (key === 'back') { value = value.slice(0, -1); justCalculated = false; return render(); }
      if (key === '=') return calculate();
      if (key === 'neg') {
        if (!value) return;
        const m = value.match(/(.*?)(-?\d+(?:\.\d+)?)$/);
        if (m) {
          const num = m[2].startsWith('-') ? m[2].slice(1) : '-' + m[2];
          value = m[1] + num;
          justCalculated = false;
          render();
        }
        return;
      }
      if (/^[0-9.]$/.test(key)) {
        if (justCalculated) { value = key === '.' ? '0.' : key; justCalculated = false; }
        else {
          const lastNum = value.split(/[+\-*/()]/).pop() || '';
          if (key === '.' && lastNum.includes('.')) return;
          value += key;
        }
        return render();
      }
      if (/^[+\-*/%]$/.test(key)) {
        justCalculated = false;
        if (!value && key !== '-') return;
        if (/[+\-*/]$/.test(value) && key !== '%') value = value.slice(0, -1) + key;
        else value += key;
        return render();
      }
      if (key === '(' || key === ')') {
        justCalculated = false;
        value += key;
        return render();
      }
    };

    document.querySelectorAll('[data-key]').forEach(button => button.addEventListener('click', () => applyKey(button.dataset.key)));
    if (clearHistBtn) {
      clearHistBtn.addEventListener('click', () => {
        records = [];
        try { localStorage.removeItem('bardy:calc-history:v1'); } catch {}
        renderHistory();
        status(state, 'تم مسح السجل');
      });
    }
    document.addEventListener('keydown', event => {
      if (page !== 'calc') return;
      if (/^[0-9+\-*/().%]$/.test(event.key)) { event.preventDefault(); applyKey(event.key); }
      else if (event.key === 'Enter' || event.key === '=') { event.preventDefault(); applyKey('='); }
      else if (event.key === 'Backspace') { event.preventDefault(); applyKey('back'); }
      else if (event.key === 'Escape') { event.preventDefault(); applyKey('clear'); }
    });
    render(); renderHistory();
  }

  if (page === 'weather') {
    $('#weather-form')?.addEventListener('submit', event => { event.preventDefault(); loadWeather($('#weather-city').value.trim() || 'Cairo'); });
    loadWeather('Cairo');
  }
  if (page === 'currencies') {
    $('#currency-form')?.addEventListener('submit', event => { event.preventDefault(); loadCurrencies(); });
    document.querySelectorAll('input[name="quote"]').forEach(input => input.addEventListener('change', loadCurrencies));
    loadCurrencies();
  }
  if (page === 'calc') initCalculator();
})();
