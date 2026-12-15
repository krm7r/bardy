window.BardyGames = window.BardyGames || {};
window.BardyGames.trivia = function renderTrivia(stage, esc) {
  const questions = [
    { q: 'ما هي أطول أنهار العالم والذي يمر عبر مصر؟', opts: ['نهر النيل', 'نهر الفرات', 'نهر دجلة', 'نهر الأمازون'], ans: 0 },
    { q: 'في أي محافظة يقع معبد أبو سمبل؟', opts: ['الأقصر', 'أسوان', 'قنا', 'الجيزة'], ans: 1 },
    { q: 'ما اسم القناة الملاحية التي تربط البحر الأحمر بالبحر المتوسط؟', opts: ['قناة بنما', 'قناة السويس', 'مضيق جبل طارق', 'بحر يوسف'], ans: 1 },
    { q: 'أين يقع المتحف المصري الكبير؟', opts: ['الإسكندرية', 'الجيزة', 'أسوان', 'العلمين'], ans: 1 },
    { q: 'كم عدد محافظات جمهورية مصر العربية؟', opts: ['24 محافظة', '27 محافظة', '29 محافظة', '22 محافظة'], ans: 1 },
    { q: 'ما اسم المدينة المصرية الملقبة بعروس البحر المتوسط؟', opts: ['بورسعيد', 'الإسكندرية', 'مطروح', 'دمياط'], ans: 1 }
  ];
  let idx = 0, score = 0, chosen = null;
  const draw = () => {
    if (idx >= questions.length) {
      stage.innerHTML = `<div class="trivia-box" style="text-align:center"><h2>انتهت الجولة!</h2><p class="game-msg">نتيجتك: ${score} من ${questions.length}</p><button class="app-button" style="margin-top:16px" type="button" data-triv-reset>العب مرة أخرى</button></div>`;
      stage.querySelector('[data-triv-reset]')?.addEventListener('click', () => renderTrivia(stage, esc));
      return;
    }
    const cur = questions[idx];
    stage.innerHTML = `<div class="trivia-box"><div class="game-bar"><div class="game-stats"><span class="game-pill">سؤال ${idx + 1} / ${questions.length}</span><span class="game-pill">النقاط: ${score}</span></div></div><h2 class="trivia-q">${esc(cur.q)}</h2><div class="trivia-options">${cur.opts.map((opt, i) => {
      let cls = '';
      if (chosen !== null) {
        if (i === cur.ans) cls = 'correct';
        else if (i === chosen) cls = 'wrong';
      }
      return `<button class="trivia-opt ${cls}" type="button" data-triv-opt="${i}" ${chosen !== null ? 'disabled' : ''}>${esc(opt)}</button>`;
    }).join('')}</div>${chosen !== null ? `<div style="margin-top:16px;text-align:left"><button class="app-button" type="button" data-triv-next>${idx + 1 === questions.length ? 'عرض النتيجة' : 'السؤال التالي'}</button></div>` : ''}</div>`;
    stage.querySelectorAll('[data-triv-opt]').forEach(btn => btn.addEventListener('click', () => {
      if (chosen !== null) return;
      chosen = Number(btn.dataset.trivOpt);
      if (chosen === cur.ans) score += 1;
      draw();
    }));
    stage.querySelector('[data-triv-next]')?.addEventListener('click', () => { idx += 1; chosen = null; draw(); });
  };
  draw();
};
