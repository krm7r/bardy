(function(){
  const OFFLINE_GAMES_CACHE = 'bardy-games-offline-v1';
  const stage = document.getElementById('games-stage');
  const cards = Array.from(document.querySelectorAll('.arcade-card'));
  const catBtns = Array.from(document.querySelectorAll('.cat-pill'));
  const searchInput = document.getElementById('games-search');
  const emptyMsg = document.getElementById('games-empty');

  const modal = document.getElementById('game-modal');
  const modalTitle = document.getElementById('modal-game-title');
  const modalIframe = document.getElementById('game-iframe');
  const modalNewTab = document.getElementById('modal-newtab');
  const modalClose = document.getElementById('modal-close');
  const modalFull = document.getElementById('modal-fullscreen');

  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  let activeCat = 'all';

  document.querySelectorAll('[data-games-count]').forEach(el => {
    el.textContent = String(cards.length);
  });

  function applyFilters() {
    const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
    let visible = 0;
    cards.forEach(card => {
      const catMatch = activeCat === 'all' || card.dataset.cat === activeCat;
      const text = (card.dataset.title || '') + ' ' + card.textContent;
      const qMatch = !q || text.toLowerCase().includes(q);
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
    searchInput.addEventListener('input', applyFilters);
  }

  function openIframeGame(url, name) {
    if (!modal || !modalIframe) return;
    const wasHidden = modal.hidden;
    if (stage) stage.hidden = true;
    modalTitle.textContent = name || 'اللعبة';
    modalNewTab.href = url;
    modalIframe.src = url;
    modal.hidden = false;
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
    modalIframe.src = 'about:blank';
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

  function selectBuiltIn(name) {
    const games = window.BardyGames || {};
    const key = games[name] ? name : 'memory';
    cards.forEach(c => {
      const btn = c.querySelector('[data-game-tab]');
      c.classList.toggle('active', btn && btn.dataset.gameTab === key);
    });
    if (stage && typeof games[key] === 'function') {
      stage.hidden = false;
      games[key](stage, esc);
      stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  document.querySelectorAll('[data-iframe]').forEach(btn => {
    btn.addEventListener('click', () => openIframeGame(btn.dataset.iframe, btn.dataset.name));
  });

  document.querySelectorAll('[data-game-tab]').forEach(btn => {
    btn.addEventListener('click', () => selectBuiltIn(btn.dataset.gameTab));
  });
})();
