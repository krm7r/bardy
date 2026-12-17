if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', {updateViaCache: 'none'}).catch(() => {});
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  deferredInstallPrompt = e;
  document.querySelectorAll('[data-install-app]').forEach(b => b.classList.add('visible'));
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-install-app]');
  if (!b || !deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  b.classList.remove('visible');
});
window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  document.querySelectorAll('[data-install-app]').forEach(b => b.classList.remove('visible'));
});

let suggestions = [];
let suggestionRecords = [];
fetch('/suggestions.json').then(r => r.ok ? r.json() : []).then(v => {
  suggestions = Array.isArray(v) ? v : [];
  suggestionRecords = suggestions.map(text => ({
    text,
    normalized: normalizeArabic(text),
    words: normalizeArabic(text).split(' ')
  }));
}).catch(() => {});

const esc = v => String(v ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
const placeholderPhrases = [
  ['ابحث في مصر', '#087f5b'],
  ['اكتشف أخبار مصر', '#1769aa'],
  ['ابحث في ورق البردي', '#ad7e27'],
  ['اعثر على ما تريد', '#8b4a8b'],
  ['دليلك إلى المواقع المصرية', '#b45135']
];
let placeholderIndex = 0;
function rotatePlaceholders() {
  placeholderIndex = (placeholderIndex + 1) % placeholderPhrases.length;
  const [text, color] = placeholderPhrases[placeholderIndex];
  document.querySelectorAll('[data-search-input]').forEach(input => {
    if (!input.value) {
      input.placeholder = text;
      input.style.setProperty('--placeholder-color', color);
    }
  });
}
setInterval(rotatePlaceholders, 2000);

const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-4-4"></path></svg>';
function normalizeArabic(value) {
  return String(value ?? '').toLocaleLowerCase('ar').normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0600-\u06FFa-z0-9\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const SEARCH_HISTORY_KEY = 'bardy:search-history:v1';
const SEARCH_COUNT_KEY = 'bardy:search-counts:v1';
const SEARCH_TAB_KEY = 'bardy:last-tab:v1';
const DEFAULT_SEARCH_TYPE = 'web';

const SEARCH_MODES = {
  web: { label: 'الكل (الويب)', short: '', ico: '🔎' },
  videos: { label: 'بحث فيديو', short: 'فيديو', ico: '▶' },
  images: { label: 'بحث صور', short: 'صور', ico: '🖼' },
  answers: { label: 'إجابات AI', short: 'AI', ico: '✨' }
};

const TAB_PAGES = {
  web: '/web',
  answers: '/ai',
  images: '/images',
  videos: '/videos',
  news: '/news',
  games: '/games',
  events: '/events'
};
function tabPagePath(type) { return TAB_PAGES[type] || '/results'; }

const TAB_SUGGESTIONS = {
  web: ['مواقع مصرية مفيدة', 'خدمات حكومية مصر', 'أخبار مصر'],
  images: ['معالم مصر', 'خريطة مصر', 'صور القاهرة'],
  videos: ['أخبار مصر اليوم', 'مباريات مصر', 'وثائقيات مصر'],
  answers: ['تاريخ الأهرامات', 'أفضل أماكن السياحة في مصر', 'كيف أستخرج بطاقة رقم قومي']
};
const TAB_SUGGESTION_LABELS = { web: 'اقتراح عام', images: 'صور', videos: 'فيديوهات', answers: 'AI' };

function readLocal(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key) || 'null'); return value ?? fallback; } catch { return fallback; }
}
function writeLocal(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
function getLastTab() {
  try {
    const saved = localStorage.getItem(SEARCH_TAB_KEY);
    return Object.prototype.hasOwnProperty.call(SEARCH_MODES, saved) ? saved : DEFAULT_SEARCH_TYPE;
  } catch { return DEFAULT_SEARCH_TYPE; }
}
function rememberTab(type) {
  try { localStorage.setItem(SEARCH_TAB_KEY, type); } catch {}
}
function rememberSearch(query, type) {
  const clean = String(query || '').trim();
  if (!clean) return;
  const history = readLocal(SEARCH_HISTORY_KEY, []).filter(x => x && x.query !== clean);
  history.unshift({ query: clean, type: type || DEFAULT_SEARCH_TYPE, at: Date.now() });
  writeLocal(SEARCH_HISTORY_KEY, history.slice(0, 12));
  const counts = readLocal(SEARCH_COUNT_KEY, {});
  counts[clean] = (Number(counts[clean]) || 0) + 1;
  writeLocal(SEARCH_COUNT_KEY, counts);
  rememberTab(type || DEFAULT_SEARCH_TYPE);
}

function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a) return b.length;
  if (!b) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 0; i < a.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < b.length; j++) next.push(Math.min(next[j] + 1, prev[j + 1] + 1, prev[j] + (a[i] === b[j] ? 0 : 1)));
    prev = next;
  }
  return prev[b.length];
}

function suggestionPool(type) {
  const tabType = type || getLastTab();
  const counts = readLocal(SEARCH_COUNT_KEY, {});
  const history = readLocal(SEARCH_HISTORY_KEY, []).filter(x => x?.query);
  const tabItems = (TAB_SUGGESTIONS[tabType] || []).map(text => ({ text, kind: TAB_SUGGESTION_LABELS[tabType] || 'اقتراح' }));
  const popular = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([text]) => ({ text, kind: 'الأكثر بحثًا' }));
  const base = suggestionRecords.slice(0, 18).map(x => ({ text: x.text, kind: 'شائع' }));
  return [...history.map(x => ({ text: x.query, kind: 'بحث سابق' })), ...tabItems, ...popular, ...base];
}

function searchBox(value = '', id = 'homeSearch', type = getLastTab()) {
  const mode = SEARCH_MODES[type] || SEARCH_MODES.web;
  const menuItems = Object.entries(SEARCH_MODES).map(([key, info]) => `
    <button type="button" class="search-mode-item ${key === type ? 'active' : ''}" data-mode-pick="${key}" role="menuitemradio" aria-checked="${key === type ? 'true' : 'false'}">
      <span class="mode-ico" aria-hidden="true">${info.ico}</span>
      <span>${esc(info.label)}</span>
    </button>`).join('');

  return `<div class="search-wrap" data-search-type="${type}">
    <form class="search-form" data-form="search" aria-label="البحث في بردي">
      <div class="search-mode-wrap">
        <button class="search-mode-btn ${mode.short ? 'has-mode' : ''}" type="button" data-mode-toggle aria-haspopup="menu" aria-expanded="false" aria-label="اختيار نوع البحث" title="اختيار نوع البحث">
          <span class="search-mode-plus" aria-hidden="true">+</span>
          ${mode.short ? `<span class="search-mode-pill" data-mode-pill>${esc(mode.short)}</span>` : '<span class="search-mode-pill" data-mode-pill hidden></span>'}
        </button>
        <div class="search-mode-menu" data-mode-menu role="menu" hidden>${menuItems}</div>
      </div>
      <input id="${id}" data-search-input value="${esc(value)}" placeholder="ابحث في مصر" autocomplete="search" maxlength="500" inputmode="search" />
      <button class="voice-search-button" type="button" data-voice-search aria-label="بدء البحث بالصوت" title="بحث بالصوت" aria-pressed="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"></rect><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M8 22h8"></path></svg>
      </button>
      <button class="search-submit" type="submit" aria-label="تنفيذ البحث" title="بحث"><svg class="search-flag-lens" viewBox="0 0 28 28" aria-hidden="true"><g style="clip-path:circle(7.5px at 12px 12px)"><rect x="4" y="4" width="16" height="5.4" fill="#ce1126"/><rect x="4" y="9.4" width="16" height="5.2" fill="#ffffff"/><rect x="4" y="14.6" width="16" height="5.4" fill="#111111"/><circle cx="12" cy="12" r="1.35" fill="#c09300"/></g><circle cx="12" cy="12" r="7.5" fill="none" stroke="#087f5b" stroke-width="2.2"/><path d="M17.5 17.5L23.5 23.5" stroke="#087f5b" stroke-width="2.8" stroke-linecap="round"/></svg></button>
    </form>
    <p class="voice-search-status" data-voice-status role="status" aria-live="polite" hidden></p>
    <div class="suggestions" data-suggestions hidden></div>
  </div>`;
}

function renderSuggestions(box, input) {
  const q = normalizeArabic(input.value);
  const type = input.closest('.search-wrap')?.dataset.searchType || getLastTab();
  const pool = suggestionPool(type);
  const seen = new Set();
  const ranked = [];
  for (const candidate of pool) {
    const text = String(candidate.text || '').trim();
    const normalized = normalizeArabic(text);
    if (!text || seen.has(normalized)) continue;
    seen.add(normalized);
    let score = 0;
    if (!q) {
      score = candidate.kind === 'بحث سابق' ? 500 : candidate.kind === 'الأكثر بحثًا' ? 400 : candidate.kind === TAB_SUGGESTION_LABELS[type] ? 300 : 200;
    } else {
      const exact = normalized === q;
      const phrase = normalized.startsWith(q);
      const word = normalized.split(' ').some(part => part.startsWith(q));
      const inside = normalized.includes(q);
      const distance = levenshtein(q, normalized.slice(0, Math.max(q.length, normalized.length)));
      score = exact ? 600 : phrase ? 500 : word ? 380 : inside ? 260 : (distance <= 2 ? 180 : 0);
    }
    if (score > 0) ranked.push({ text, kind: candidate.kind, score });
  }
  const list = ranked.sort((a, b) => b.score - a.score || a.text.localeCompare(b.text, 'ar')).slice(0, 7);
  box.innerHTML = list.map((item, i) => `<button class="suggestion" type="button" data-index="${i}" data-suggest="${esc(item.text)}" aria-label="بحث عن ${esc(item.text)}" aria-selected="false" tabindex="-1">${icon}<span>${esc(item.text)}</span><small>${esc(item.kind)}</small></button>`).join('');
  box.dataset.active = '-1';
  box.hidden = !list.length;
  box.querySelectorAll('[data-suggest]').forEach(b => b.addEventListener('mousedown', e => {
    e.preventDefault();
    selectSuggestion(input, box, b);
  }));
}

function selectSuggestion(input, box, button) {
  const wrap = box.closest('.search-wrap');
  const type = wrap?.dataset.searchType || DEFAULT_SEARCH_TYPE;
  input.value = button.dataset.suggest;
  rememberSearch(input.value, type);
  box.hidden = true;
  location.href = `${tabPagePath(type)}?q=${encodeURIComponent(input.value)}`;
}

function bindVoiceSearch(form, input) {
  const button = form.querySelector('[data-voice-search]');
  if (!button || button.dataset.voiceBound === '1') return;
  button.dataset.voiceBound = '1';
  const status = form.parentElement.querySelector('[data-voice-status]');
  const setStatus = text => { if (status) { status.textContent = text; status.hidden = !text; } };
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) {
    button.addEventListener('click', () => setStatus('البحث الصوتي غير متاح في هذا المتصفح حاليًا.'));
    return;
  }
  const recognition = new Recognition();
  recognition.lang = 'ar-EG';
  recognition.continuous = false;
  recognition.interimResults = true;
  let finalTranscript = '', active = false, shouldSubmit = false, failed = false;
  button.addEventListener('click', () => {
    if (active) { shouldSubmit = true; setStatus('جارٍ إنهاء الاستماع...'); try { recognition.stop(); } catch {} return; }
    finalTranscript = ''; failed = false; shouldSubmit = true;
    input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true }));
    setStatus('جارٍ الاستماع... تحدث الآن.');
    try { active = true; recognition.start(); } catch { active = false; shouldSubmit = false; setStatus('تعذر بدء الاستماع.'); }
  });
  recognition.onstart = () => { button.classList.add('is-listening'); button.setAttribute('aria-pressed', 'true'); };
  recognition.onresult = event => {
    let interim = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i];
      if (result.isFinal) finalTranscript += result[0].transcript;
      else interim += result[0].transcript;
    }
    input.value = (finalTranscript + ' ' + interim).replace(/\s+/g, ' ').trim();
  };
  recognition.onerror = () => { failed = true; setStatus('تعذر تحويل الصوت إلى نص. حاول مرة أخرى.'); };
  recognition.onend = () => {
    active = false; button.classList.remove('is-listening'); button.setAttribute('aria-pressed', 'false');
    const query = finalTranscript.trim();
    if (query) {
      input.value = query; input.dispatchEvent(new Event('input', { bubbles: true }));
      if (shouldSubmit && !failed) { setStatus('تم التعرف على كلامك، جارٍ البحث...'); setTimeout(() => form.requestSubmit(), 220); }
    } else if (!failed) setStatus('لم أسمع كلامًا واضحًا.');
    shouldSubmit = false;
  };
}

function bindSearch() {
  document.querySelectorAll('[data-form="search"]').forEach(form => {
    if (form.dataset.bound === '1') return;
    form.dataset.bound = '1';
    const wrap = form.closest('.search-wrap');
    const input = form.querySelector('[data-search-input]');
    const box = wrap.querySelector('[data-suggestions]');
    const modeBtn = form.querySelector('[data-mode-toggle]');
    const modeMenu = form.querySelector('[data-mode-menu]');
    const modePill = form.querySelector('[data-mode-pill]');

    bindVoiceSearch(form, input);

    if (modeBtn && modeMenu) {
      modeBtn.addEventListener('click', e => {
        e.stopPropagation();
        const open = modeMenu.hidden;
        modeMenu.hidden = !open;
        modeBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      modeMenu.addEventListener('click', e => {
        const pick = e.target.closest('[data-mode-pick]');
        if (!pick) return;
        const type = pick.dataset.modePick;
        const info = SEARCH_MODES[type] || SEARCH_MODES.web;
        wrap.dataset.searchType = type;
        rememberTab(type);
        if (modePill) {
          modePill.textContent = info.short || '';
          modePill.hidden = !info.short;
          modeBtn.classList.toggle('has-mode', Boolean(info.short));
        }
        modeMenu.querySelectorAll('[data-mode-pick]').forEach(btn => {
          const active = btn === pick;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-checked', active ? 'true' : 'false');
        });
        modeMenu.hidden = true;
        modeBtn.setAttribute('aria-expanded', 'false');
        input.focus();
      });
    }

    input.addEventListener('input', () => renderSuggestions(box, input));
    input.addEventListener('focus', () => renderSuggestions(box, input));
    input.addEventListener('keydown', e => {
      const buttons = [...box.querySelectorAll('[data-suggest]')];
      if (e.key === 'Escape') { box.hidden = true; if (modeMenu) modeMenu.hidden = true; return; }
      if (!buttons.length || box.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        let active = Number(box.dataset.active || -1);
        active = e.key === 'ArrowDown' ? (active + 1) % buttons.length : (active - 1 + buttons.length) % buttons.length;
        box.dataset.active = String(active);
        buttons.forEach((b, i) => b.setAttribute('aria-selected', String(i === active)));
        return;
      }
      if (e.key === 'Enter') {
        const active = Number(box.dataset.active || -1);
        if (active >= 0 && buttons[active]) { e.preventDefault(); selectSuggestion(input, box, buttons[active]); }
      }
    });
    input.addEventListener('blur', () => setTimeout(() => { box.hidden = true; }, 150));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const q = input.value.trim();
      if (q.length > 500) { input.setCustomValidity('الحد الأقصى للبحث 500 حرف'); input.reportValidity(); return; }
      input.setCustomValidity('');
      const type = wrap.dataset.searchType || DEFAULT_SEARCH_TYPE;
      if (q) {
        rememberSearch(q, type);
        location.href = `${tabPagePath(type)}?q=${encodeURIComponent(q)}`;
      }
    });
  });

  if (!document.body.dataset.outsideSearchBound) {
    document.body.dataset.outsideSearchBound = '1';
    document.addEventListener('mousedown', e => {
      if (!e.target.closest('.search-wrap')) document.querySelectorAll('[data-suggestions]').forEach(box => { box.hidden = true; });
      if (!e.target.closest('.search-mode-wrap')) {
        document.querySelectorAll('[data-mode-menu]').forEach(m => { m.hidden = true; });
        document.querySelectorAll('[data-mode-toggle]').forEach(b => b.setAttribute('aria-expanded', 'false'));
      }
      if (!e.target.closest('.top-more-wrap')) {
        document.querySelectorAll('[data-top-more-menu]').forEach(m => { m.hidden = true; });
        document.querySelectorAll('[data-top-more-toggle]').forEach(b => b.setAttribute('aria-expanded', 'false'));
      }
    });
  }
}

function setupTopNav() {
  const btn = document.querySelector('[data-top-more-toggle]');
  const menu = document.querySelector('[data-top-more-menu]');
  if (!btn || !menu || btn.dataset.bound === '1') return;
  btn.dataset.bound = '1';
  btn.addEventListener('click', e => {
    e.stopPropagation();
    const open = menu.hidden;
    menu.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
}

function home() {
  document.body.dataset.view = 'home';
  document.querySelector('.top').style.display = 'flex';
  document.querySelector('footer').style.display = 'flex';
  document.getElementById('app').innerHTML = `<section class="home"><div class="home-brand"><img class="logo-image" src="/assets/bardy-logo.webp" alt="بردي"></div>${searchBox()}<div id="bardyFeedMount"></div></section>`;
  bindSearch();
  setupTopNav();
  if (window.BardyFeed) {
    window.BardyFeed.mount(document.getElementById('bardyFeedMount'));
  }
}

document.getElementById('topHome')?.addEventListener('click', e => { e.preventDefault(); home(); });
home();
