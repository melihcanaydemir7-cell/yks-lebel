/* Son Kadeh — Main game engine */
window.Main = (() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: false });
  const unlockOverlay = document.getElementById('audio-unlock');
  const unlockBtn = document.getElementById('unlock-btn');
  const nbOpenBtn = document.getElementById('nb-open-btn');
  const settingsOpenBtn = document.getElementById('settings-open-btn');

  let raf;
  let rainDrops = [];
  let time = 0;

  function init() {
    // modules
    SaveSys.load();
    AudioSys.init = AudioSys.start; // ensure
    SettingsUI.init();
    DialogueEngine.init();
    PrepSys.init();
    NotebookUI.init();

    // audio unlock
    unlockBtn.addEventListener('click', () => {
      AudioSys.start();
      AudioSys.startRain();
      unlockOverlay.classList.add('hidden');
      unlockOverlay.setAttribute('aria-hidden', 'true');
      startGame();
    });

    // notebook / settings buttons
    nbOpenBtn.addEventListener('click', () => NotebookUI.open(() => {}));
    settingsOpenBtn.addEventListener('click', () => SettingsUI.open(() => {}));

    // resize handling for canvas CSS scaling handled by CSS; keep logical size
    window.addEventListener('resize', () => draw());

    // kick render loop
    requestAnimationFrame(loop);
  }

  function startGame() {
    // Begin dialogue at 'start'
    DialogueEngine.start('start', handleServe);
  }

  function handleServe(orderId, resumeCb) {
    // open preparation; when complete, evaluate + record + resume
    PrepSys.open(orderId, (result) => {
      PrepSys.close();
      if (result && result.cancelled) { resumeCb(); return; }
      const order = getOrder(orderId);
      const recipe = getRecipe(order.cocktail);
      const correct = evaluateDrink(result, recipe, order);
      GameState.recordServe(order.cocktail, correct);
      AudioSys.sfxServe();
      showTempMessage(correct ? 'Doğru hazırlandı!' : 'Farklı bir sonuç çıktı.', 1200);
      resumeCb();
    });
  }

  function evaluateDrink(result, recipe, order) {
    // Simplified evaluation: check if player made correct selections.
    // result holds whatever PrepSys tracked. For prototype, mark correct if all panels done.
    return result && result.completed !== false;
  }

  function showTempMessage(text, ms) {
    // temporary on-screen feedback drawn on canvas
    // (simple implementation stored for draw)
    window._tmpMsg = { text, t: 0, max: ms };
    setTimeout(() => { window._tmpMsg = null; }, ms);
  }

  function onDialogueEnd() {
    // dialogue chain ended -> determine ending
    const char = GameState.CHARACTERS.find(c => {
      // determine which character ending based on flags/served
      return false;
    });
    // We'll pick ending based on last served / flags. Simplify: show ending for the
    // character with most correct serves this run, or a combined ending.
    showEnding();
  }

  function showEnding() {
    // Determine ending: check each character's ending
    const endings = GameState.CHARACTERS.map(c => ({ c, e: GameState.determineEnding(c) }));
    // Pick the best ending reached
    const best = endings.reduce((a, b) => {
      const rank = x => x.e === 'good' ? 3 : x.e === 'neutral' ? 2 : 1;
      return rank(b.e) > rank(a.e) ? b : a;
    }, endings[0]);
    const endingEl = document.getElementById('ending');
    const titleEl = document.getElementById('ending-title');
    const textEl = document.getElementById('ending-text');
    const names = { ada: 'Ada', ruzgar: 'Rüzgâr', leyla: 'Leyla' };
    const e = best.e;
    titleEl.textContent = names[best.c] + ' — ' + (e === 'good' ? 'İyi Son' : e === 'neutral' ? 'Ara Son' : 'Kötü Son');
    const texts = {
      ada: { good: 'Ada ile derin bir bağ kurdunuz. Onu tekrar burada bekleyeceksiniz.', neutral: 'Ada ile güzel bir gece geçirdiniz, ama derinleştiremediniz.', bad: 'Ada ile bağlantı kuramadınız.' },
      ruzgar: { good: 'Rüzgâr ile sırları paylaştınız. Yeni bir başlangıç için hazırsınız.', neutral: 'Rüzgâr ile sohbet ettiniz, ama sına boş kaldı.', bad: 'Rüzgâr kapısını kapattı.' },
      leyla: { good: 'Leyla için bu bar bir ev oldu. Sizinle gururla ayrıldı.', neutral: 'Leyla güzel zaman geçirdi, ama evine döndü.', bad: 'Leyla barı erken terk etti.' }
    };
    textEl.textContent = texts[best.c][e];
    endingEl.classList.remove('hidden');
    endingEl.setAttribute('aria-hidden', 'false');
    document.getElementById('ending-restart').addEventListener('click', () => {
      SaveSys.reset();
      location.reload();
    });
  }  /* ---------- render loop ---------- */
  function loop(t) {
    time = t;
    updateRain();
    draw();
    raf = requestAnimationFrame(loop);
  }

  function updateRain() {
    // spawn rain drops
    if (Math.random() < 0.25) {
      rainDrops.push({ x: Math.random() * 640, y: -10, sp: 4 + Math.random() * 4, len: 6 + Math.random() * 10 });
    }
    rainDrops = rainDrops.filter(d => d.y < 370);
    rainDrops.forEach(d => { d.y += d.sp; });
  }

  function draw() {
    ctx.fillStyle = '#0f0512';
    ctx.fillRect(0, 0, 640, 360);

    // amber ambient glow (top-left window)
    const grad = ctx.createRadialGradient(100, 60, 10, 120, 90, 200);
    grad.addColorStop(0, 'rgba(244,162,97,0.18)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 640, 360);

    // plum vignette
    const v = ctx.createRadialGradient(320, 180, 100, 320, 180, 400);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(74,14,78,0.5)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, 640, 360);

    // rain
    ctx.strokeStyle = 'rgba(180,200,230,0.35)';
    ctx.lineWidth = 1;
    rainDrops.forEach(d => { ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y + d.len); ctx.stroke(); });

    // bar counter
    ctx.fillStyle = '#2d1b33';
    ctx.fillRect(0, 250, 640, 110);
    ctx.strokeStyle = '#4a0e4e'; ctx.lineWidth = 4;
    ctx.strokeRect(0, 250, 640, 110);
    // counter top highlight
    ctx.fillStyle = '#4a0e4e';
    ctx.fillRect(0, 250, 640, 12);

    // shelves with bottles (pixel style)
    drawShelves();

    // bar mat / surface details
    ctx.fillStyle = '#3a2444';
    ctx.fillRect(20, 290, 600, 30);

    // character presence indicators (dots on counter) based on night/served
    drawCharacters();

    // temporary message
    if (window._tmpMsg) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(180, 150, 280, 40);
      ctx.fillStyle = '#f4a261';
      ctx.font = '16px VT323, monospace';
      ctx.fillText(window._tmpMsg.text, 190, 173);
    }

    // night indicator
    ctx.fillStyle = '#b8a0a0';
    ctx.font = '14px VT323, monospace';
    ctx.fillText('GECE ' + GameState.currentNight() + ' / 3   ', 12, 24);
    ctx.fillText(' [ESC] Ayarlar   [📒] Defter', 420, 24);
  }

  function drawShelves() {
    // back wall
    ctx.fillStyle = '#1b0a1f';
    ctx.fillRect(20, 60, 600, 190);
    ctx.strokeStyle = '#4a0e4e'; ctx.lineWidth = 3;
    ctx.strokeRect(20, 60, 600, 190);
    // shelf lines
    ctx.strokeStyle = '#4a0e4e'; ctx.lineWidth = 2;
    for (let y = 110; y <= 230; y += 60) { ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(620, y); ctx.stroke(); }
    // bottles
    const shelfY = [100, 160, 220];
    const groups = Object.entries(INGREDIENTS);
    groups.forEach(([id, ing], i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      if (row >= shelfY.length) return;
      const x = 60 + col * 190;
      const y = shelfY[row];
      // bottle body
      ctx.fillStyle = ing.color;
      ctx.fillRect(x + 60, y - 28, 22, 40);
      ctx.fillStyle = '#4a0e4e';
      ctx.fillRect(x + 64, y - 24, 14, 4); // neck
      // label
      ctx.fillStyle = '#000';
      ctx.fillRect(x + 58, y + 12, 26, 6);
      ctx.fillStyle = '#f4a261';
      ctx.font = '10px VT323, monospace';
      ctx.fillText(id, x + 60, y + 18);
      // highlight
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.fillRect(x + 66, y - 24, 4, 12);
    });
  }

  function drawCharacters() {
    const night = GameState.currentNight();
    const served = GameState.servedThisNight();
    const chars = GameState.CHARACTERS;
    chars.forEach((c, i) => {
      const unlocked = GameState.isCharacterUnlocked(c);
      const wasServed = served.includes(getOrderForCharNight(c, night) ? getOrderForCharNight(c, night).cocktail : null);
      const x = 80 + i * 180;
      const y = 300;
      // dot
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fillStyle = unlocked ? (wasServed ? '#8ecae6' : '#f4a261') : '#3a2444';
      ctx.fill();
      ctx.strokeStyle = '#4a0e4e'; ctx.lineWidth = 2; ctx.stroke();
      // label
      ctx.fillStyle = unlocked ? '#f0e6d2' : '#5a3a5a';
      ctx.font = '12px VT323, monospace';
      ctx.fillText(c, x - 10, y + 22);
    });
  }

  function getOrderForCharNight(char, night) {
    const o = Object.values(ORDERS).find(x => x.character === char && x.night === night);
    return o || null;
  }

  /* ---------- entry ---------- */
  function boot() {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
  }

  boot();
  return { init, onDialogueEnd };
})();

