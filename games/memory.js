window.BardyGames = window.BardyGames || {};
window.BardyGames.memory = function renderMemory(stage, esc) {
  const icons = ['🔺', '🦁', '⛵', '🌴', '👑', '📜'];
  const deck = [...icons, ...icons].sort(() => Math.random() - 0.5);
  let flipped = [], matched = new Set(), moves = 0, lock = false;
  const bestKey = 'bardy:games:memory-best';
  const draw = (msg = '') => {
    const best = localStorage.getItem(bestKey);
    stage.innerHTML = `<div class="game-bar"><div class="game-stats"><span class="game-pill">الحركات: ${moves}</span><span class="game-pill">المطابقات: ${matched.size / 2} / 6</span>${best ? `<span class="game-pill">أفضل نتيجة: ${esc(best)}</span>` : ''}</div><button class="app-button secondary" type="button" data-mem-reset>لعبة جديدة</button></div><div class="memory-grid">${deck.map((icon, i) => {
      const isOpen = flipped.includes(i) || matched.has(i);
      const cls = matched.has(i) ? 'matched' : (isOpen ? 'open' : '');
      return `<button class="memory-card ${cls}" type="button" data-mem-card="${i}" ${isOpen ? 'disabled' : ''}>${isOpen ? icon : '✦'}</button>`;
    }).join('')}</div>${msg ? `<p class="game-msg">${esc(msg)}</p>` : ''}`;
    stage.querySelector('[data-mem-reset]')?.addEventListener('click', () => renderMemory(stage, esc));
    stage.querySelectorAll('[data-mem-card]').forEach(btn => btn.addEventListener('click', () => {
      if (lock) return;
      const idx = Number(btn.dataset.memCard);
      if (flipped.includes(idx) || matched.has(idx)) return;
      flipped.push(idx);
      draw();
      if (flipped.length === 2) {
        moves += 1;
        const [a, b] = flipped;
        if (deck[a] === deck[b]) {
          matched.add(a); matched.add(b); flipped = [];
          if (matched.size === deck.length) {
            const prev = Number(localStorage.getItem(bestKey) || 0);
            if (!prev || moves < prev) localStorage.setItem(bestKey, String(moves));
            draw(`أحسنت! أنهيت اللعبة في ${moves} حركة.`);
          } else draw();
        } else {
          lock = true;
          setTimeout(() => { flipped = []; lock = false; draw(); }, 650);
        }
      }
    }));
  };
  draw();
};
