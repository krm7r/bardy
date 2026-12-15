window.BardyGames = window.BardyGames || {};
window.BardyGames.xo = function renderXO(stage, esc) {
  let board = Array(9).fill(''), wins = 0, losses = 0, draws = 0;
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const winner = b => {
    for (const [a, c, d] of lines) if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
    return b.every(Boolean) ? 'D' : '';
  };
  const pickBot = b => {
    for (const mark of ['O', 'X']) {
      for (let i = 0; i < 9; i++) {
        if (!b[i]) { const copy = [...b]; copy[i] = mark; if (winner(copy) === mark) return i; }
      }
    }
    if (!b[4]) return 4;
    const open = b.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    return open[Math.floor(Math.random() * open.length)];
  };
  const draw = (msg = 'دورك: أنت تلعب بـ X') => {
    const w = winner(board);
    stage.innerHTML = `<div class="game-bar"><div class="game-stats"><span class="game-pill">فوزك: ${wins}</span><span class="game-pill">تعادل: ${draws}</span><span class="game-pill">فوز بردي: ${losses}</span></div><button class="app-button secondary" type="button" data-xo-reset>جولة جديدة</button></div><div class="xo-board">${board.map((v, i) => `<button class="xo-cell ${v === 'O' ? 'is-o' : ''}" type="button" data-xo-cell="${i}" ${v || w ? 'disabled' : ''}>${esc(v)}</button>`).join('')}</div><p class="game-msg">${esc(msg)}</p>`;
    stage.querySelector('[data-xo-reset]')?.addEventListener('click', () => { board = Array(9).fill(''); draw(); });
    stage.querySelectorAll('[data-xo-cell]').forEach(btn => btn.addEventListener('click', () => {
      const i = Number(btn.dataset.xoCell);
      if (board[i] || winner(board)) return;
      board[i] = 'X';
      let w2 = winner(board);
      if (!w2) {
        const bot = pickBot(board);
        if (bot >= 0) board[bot] = 'O';
        w2 = winner(board);
      }
      if (w2 === 'X') { wins += 1; draw('مبروك! فزت بهذه الجولة.'); }
      else if (w2 === 'O') { losses += 1; draw('فاز بردي! جرّب جولة جديدة.'); }
      else if (w2 === 'D') { draws += 1; draw('تعادل!'); }
      else draw();
    }));
  };
  draw();
};
