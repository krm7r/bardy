(function(){
  const OFFLINE_GAMES_CACHE = 'bardy-games-offline-v1';
  const RECENT_KEY = 'bardy_recent_games_v1';
  const cards = Array.from(document.querySelectorAll('.arcade-card'));
  const catBtns = Array.from(document.querySelectorAll('.cat-pill'));
  const searchInput = document.getElementById('games-search');
  const emptyMsg = document.getElementById('games-empty');
  const randomBtn = document.getElementById('random-game-btn');
  const recentWrap = document.getElementById('recent-games');
  const recentList = document.getElementById('recent-games-list');
  const clearRecentBtn = document.getElementById('clear-recent-games');

  const modal = document.getElementById('game-modal');
  const modalTitle = document.getElementById('modal-game-title');
  const modalIframe = document.getElementById('game-iframe');
  const modalLoading = document.getElementById('game-modal-loading');
  const modalNewTab = document.getElementById('modal-newtab');
  const modalClose = document.getElementById('modal-close');
  const modalFull = document.getElementById('modal-fullscreen');

  let activeCat = 'all';

  function normAr(s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[\u064b-\u065f\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .trim();
  }

  document.querySelectorAll('[data-games-count]').forEach(el => {
    el.textContent = String(cards.length);
  });

  // category buttons show how many games each one has
  catBtns.forEach(btn => {
    const cat = btn.dataset.cat || 'all';
    if (cat === 'all') return;
    const n = cards.filter(c => c.dataset.cat === cat).length;
    if (!btn.querySelector('[data-cat-count]')) btn.insertAdjacentHTML('beforeend', ` (<span data-cat-count>${n}</span>)`);
  });

  function applyFilters() {
    const q = normAr(searchInput ? searchInput.value : '');
    let visible = 0;
    cards.forEach(card => {
      const catMatch = activeCat === 'all' || card.dataset.cat === activeCat;
      const text = normAr([card.dataset.title, card.querySelector('h2')?.textContent, card.querySelector('.arcade-body p')?.textContent, card.querySelector('.arcade-cat')?.textContent].join(' '));
      const qMatch = !q || text.includes(q);
      const show = catMatch && qMatch;
      card.hidden = !show;
      if (show) visible++;
    });
    if (emptyMsg) emptyMsg.hidden = visible > 0;
  }

  catBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      activeCat = btn.dataset.cat || 'all';
      catBtns.forEach(b => b.classList.toggle('active', b === btn));
      applyFilters();
    });
  });

  if (searchInput) {
    // The games search is separate from the site search: the page's ?q= is not copied into it.
    searchInput.addEventListener('input', applyFilters);
    applyFilters();
  }

  function readRecent() {
    try {
      const list = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]');
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  }

  function saveRecent(url, name, thumb) {
    if (!url || !name) return;
    try {
      const next = [{ url, name, thumb: thumb || '' }, ...readRecent().filter(x => x.url !== url)].slice(0, 6);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
      renderRecent();
    } catch {}
  }

  function renderRecent() {
    if (!recentWrap || !recentList) return;
    const list = readRecent();
    if (!list.length) {
      recentWrap.hidden = true;
      recentList.innerHTML = '';
      return;
    }
    recentWrap.hidden = false;
    recentList.innerHTML = '';
    list.forEach(item => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'recent-chip';
      if (item.thumb) {
        const img = document.createElement('img');
        img.src = item.thumb;
        img.alt = '';
        btn.appendChild(img);
      }
      const span = document.createElement('span');
      span.textContent = item.name;
      btn.appendChild(span);
      btn.addEventListener('click', () => openIframeGame(item.url, item.name, item.thumb));
      recentList.appendChild(btn);
    });
  }

  if (clearRecentBtn) {
    clearRecentBtn.addEventListener('click', () => {
      try { localStorage.removeItem(RECENT_KEY); } catch {}
      renderRecent();
    });
  }
  renderRecent();
  if (location.hash === '#play') { try { history.replaceState(null, '', location.pathname + location.search); } catch {} }

  let lastOpener = null;
  let loadTimer = null;
  let lastRandomUrl = '';
  function showLoading(url) {
    clearTimeout(loadTimer);
    if (!modalLoading) return;
    modalLoading.hidden = false;
    modalLoading.textContent = 'جاري تحميل اللعبة...';
    loadTimer = setTimeout(() => {
      if (modal.hidden || !modalLoading || modalLoading.hidden) return;
      modalLoading.textContent = '';
      const msg = document.createElement('span');
      msg.textContent = navigator.onLine ? 'تأخر تحميل اللعبة. ' : 'لا يوجد اتصال، واللعبة غير محفوظة أوفلاين. ';
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'modal-btn';
      retry.textContent = 'إعادة المحاولة';
      retry.addEventListener('click', () => { showLoading(url); modalIframe.src = 'about:blank'; setTimeout(() => { modalIframe.src = url; }, 50); });
      modalLoading.append(msg, retry);
    }, 15000);
  }

  function openIframeGame(url, name, thumb) {
    if (!modal || !modalIframe) return;
    const card = cards.find(c => c.querySelector(`[data-iframe="${url}"]`));
    const resolvedThumb = thumb || card?.querySelector('.arcade-thumb img')?.getAttribute('src') || '';
    saveRecent(url, name || 'اللعبة', resolvedThumb);

    const wasHidden = modal.hidden;
    modalTitle.textContent = name || 'اللعبة';
    modalNewTab.href = url;
    lastOpener = document.activeElement;
    showLoading(url);
    modalIframe.src = url;
    modal.hidden = false;
    if (wasHidden && modalClose) { try { modalClose.focus(); } catch {} }
    document.body.style.overflow = 'hidden';
    if (wasHidden) {
      try {
        history.pushState({ bardyGameModal: true, name: name || '' }, '', '#play');
      } catch {}
    }
  }

  function closeIframeGame(fromPopState) {
    if (!modal || !modalIframe || modal.hidden) return;
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    modal.hidden = true;
    clearTimeout(loadTimer);
    if (modalLoading) modalLoading.hidden = true;
    modalIframe.src = 'about:blank';
    if (lastOpener && lastOpener.focus && document.contains(lastOpener)) { try { lastOpener.focus(); } catch {} }
    document.body.style.overflow = '';
    if (!fromPopState && history.state && history.state.bardyGameModal) {
      try {
        history.back();
      } catch {}
    }
  }

  if (modalClose) modalClose.addEventListener('click', () => closeIframeGame(false));
  if (modalFull) {
    modalFull.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        (modal.requestFullscreen || modalIframe.requestFullscreen).call(modal).catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    });
  }

  window.addEventListener('popstate', () => {
    if (modal && !modal.hidden) closeIframeGame(true);
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && modal && !modal.hidden) closeIframeGame(false);
  });

  if (modalIframe) {
    modalIframe.addEventListener('load', () => {
      if (modal && modal.hidden) return;
      clearTimeout(loadTimer);
      if (modalLoading) modalLoading.hidden = true;
      if (!modal || modal.hidden) return;
      try {
        const win = modalIframe.contentWindow;
        if (!win) return;
        const onFrameKey = e => {
          if (e.key === 'Escape' && modal && !modal.hidden) {
            e.preventDefault();
            closeIframeGame(false);
          }
        };
        win.addEventListener('keydown', onFrameKey);
        if (win.document) win.document.addEventListener('keydown', onFrameKey);
      } catch {}
    });
  }

  function setDownloadState(btn, saved) {
    btn.classList.toggle('is-saved', saved);
    btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
    btn.textContent = saved ? '✓ محفوظة أوفلاين' : '⬇ حفظ أوفلاين';
    btn.title = saved ? 'اضغط لإزالة النسخة المحفوظة بدون إنترنت' : 'حفظ اللعبة للعب بدون إنترنت';
  }

  const dlButtons = Array.from(document.querySelectorAll('[data-offline-url]'));
  if ('caches' in window && dlButtons.length) {
    caches.open(OFFLINE_GAMES_CACHE).then(cache =>
      Promise.all(dlButtons.map(async btn => {
        const url = btn.dataset.offlineUrl;
        const hit = url ? await cache.match(url, { ignoreSearch: true }) : null;
        setDownloadState(btn, Boolean(hit));
      })),
    ).catch(() => {});
  } else {
    dlButtons.forEach(btn => {
      btn.hidden = true;
    });
  }

  dlButtons.forEach(btn => {
    btn.addEventListener('click', async () => {
      const url = btn.dataset.offlineUrl;
      if (!url || !('caches' in window)) return;
      btn.disabled = true;
      try {
        const cache = await caches.open(OFFLINE_GAMES_CACHE);
        const existing = await cache.match(url, { ignoreSearch: true });
        if (existing) {
          await cache.delete(url, { ignoreSearch: true });
          setDownloadState(btn, false);
        } else {
          btn.textContent = '⏳ جاري الحفظ...';
          const res = await fetch(url, { cache: 'reload' });
          if (!res.ok) throw new Error('HTTP ' + res.status);
          await cache.put(url, res);
          setDownloadState(btn, true);
        }
      } catch {
        btn.textContent = '⚠ تعذر الحفظ';
        setTimeout(() => setDownloadState(btn, btn.classList.contains('is-saved')), 1600);
      } finally {
        btn.disabled = false;
      }
    });
  });

  document.querySelectorAll('[data-iframe]').forEach(btn => {
    btn.addEventListener('click', () => openIframeGame(btn.dataset.iframe, btn.dataset.name));
  });

  document.querySelectorAll('[data-play-trigger]').forEach(thumb => {
    thumb.addEventListener('click', () => openIframeGame(thumb.dataset.playTrigger, thumb.dataset.name));
    thumb.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openIframeGame(thumb.dataset.playTrigger, thumb.dataset.name);
      }
    });
  });

  if (randomBtn) {
    randomBtn.addEventListener('click', () => {
      const visibleBtns = cards.filter(c => !c.hidden).map(c => c.querySelector('[data-iframe]')).filter(Boolean);
      const pool = visibleBtns.length ? visibleBtns : Array.from(document.querySelectorAll('[data-iframe]'));
      if (!pool.length) return;
      const choices = pool.length > 1 ? pool.filter(b => b.dataset.iframe !== lastRandomUrl) : pool;
      const pick = choices[Math.floor(Math.random() * choices.length)];
      lastRandomUrl = pick.dataset.iframe;
      openIframeGame(pick.dataset.iframe, pick.dataset.name);
    });
  }
})();
