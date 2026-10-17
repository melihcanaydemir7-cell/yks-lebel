/* Son Kadeh — Dialogue engine (visual novel runtime) */
const DialogueEngine = (() => {
  const overlay = document.getElementById('dialogue');
  const speakerEl = document.getElementById('d-speaker');
  const textEl = document.getElementById('d-text');
  const choicesEl = document.getElementById('d-choices');
  const hintEl = document.getElementById('d-hint');

  let currentScene = null;
  let isTyping = false;
  let typeTimer = null;
  let typeIndex = 0;
  let fullText = '';
  let resolved = false;
  let onServe = null;

  function init() {
    overlay.addEventListener('click', (e) => {
      if (e.target.matches('#d-choices button')) return;
      advance();
    });
    document.addEventListener('keydown', (e) => {
      if (overlay.classList.contains('hidden')) return;
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'z' || e.key === 'Z') { e.preventDefault(); advance(); }
      if (e.key >= '1' && e.key <= '4') { e.preventDefault(); const b = choicesEl.querySelectorAll('button')[parseInt(e.key,10)-1]; if (b) b.click(); }
    });
  }

  function start(sceneId, serveHandler) { onServe = serveHandler; show(sceneId); }

  function show(sceneId) {
    const scene = DIALOGUE[sceneId];
    if (!scene) { endDialogue(); return; }
    currentScene = scene;
    resolved = false; isTyping = true; typeIndex = 0;
    fullText = scene.text || '';
    textEl.textContent = '';
    speakerEl.textContent = scene.speaker || '';
    choicesEl.innerHTML = '';
    overlay.classList.remove('hidden');
    overlay.setAttribute('aria-hidden', 'false');
    if (scene.sfx && AudioSys && AudioSys[scene.sfx]) AudioSys[scene.sfx]();
    if (scene.onEnter) {
      const parts = scene.onEnter.split(':');
      if (parts[0] === 'serveDrink') {
        finishTyping(); showServePrompt(parts[1]); return;
      }
    }
    typeNextChar();
  }

  function showServePrompt(orderId) {
    textEl.textContent = fullText;
    choicesEl.innerHTML = '';
    const btn = document.createElement('button');
    btn.textContent = 'Siparişi Hazırla (Kokteyl Yap)';
    btn.className = 'btn';
    btn.addEventListener('click', () => {
      overlay.classList.add('hidden');
      overlay.setAttribute('aria-hidden', 'true');
      if (onServe) onServe(orderId, resumeAfterServe);
    });
    choicesEl.appendChild(btn);
    resolved = true;
  }

  function resumeAfterServe() {
    if (currentScene.autoNext) show(currentScene.autoNext); else advance();
  }

  function typeNextChar() {
    if (!isTyping) return;
    if (typeIndex < fullText.length) {
      textEl.textContent = fullText.slice(0, typeIndex + 1);
      typeIndex++;
      const speed = SaveSys.get().settings.textSpeed || 3;
      typeTimer = setTimeout(typeNextChar, Math.max(60 - (speed - 1) * 10, 10));
    } else {
      isTyping = false; renderChoices(); resolved = true;
      const scene = currentScene;
      if (!scene.choices || scene.choices.length === 0) {
        if (scene.autoNext) typeTimer = setTimeout(() => show(scene.autoNext), 800);
      }
    }
  }

  function finishTyping() {
    if (typeTimer) { clearTimeout(typeTimer); typeTimer = null; }
    isTyping = false; textEl.textContent = fullText; typeIndex = fullText.length;
  }

  function renderChoices() {
    choicesEl.innerHTML = '';
    const scene = currentScene;
    if (!scene.choices || scene.choices.length === 0) return;
    scene.choices.forEach((c, i) => {
      if (c.requireFlag && !GameState.getFlag(c.requireFlag)) return;
      if (c.requireServed) { const served = GameState.servedThisNight(); if (!served.includes(c.requireServed)) return; }
      const btn = document.createElement('button');
      btn.textContent = (i + 1) + '. ' + c.text;
      btn.addEventListener('click', () => pickChoice(i));
      choicesEl.appendChild(btn);
    });
  }

  function pickChoice(idx) {
    if (!currentScene) return;
    const c = currentScene.choices[idx];
    if (!c) return;
    if (c.choiceKey) GameState.setChoice(c.choiceKey, idx);
    if (c.flag) GameState.setFlag(c.flag, true);
    finishTyping();
    if (c.next) show(c.next); else advance();
  }

  function advance() {
    if (isTyping) { finishTyping(); renderChoices(); return; }
    if (!resolved) return;
    const scene = currentScene;
    if (scene.choices && scene.choices.length > 0 && choicesEl.querySelectorAll('button').length > 0) return;
    if (scene.autoNext) show(scene.autoNext); else endDialogue();
  }

  function endDialogue() {
    overlay.classList.add('hidden');
    overlay.setAttribute('aria-hidden', 'true');
    currentScene = null; resolved = false;
    if (window.Main && window.Main.onDialogueEnd) window.Main.onDialogueEnd();
  }

  function isActive() { return !overlay.classList.contains('hidden'); }

  return { init, start, show, advance, pickChoice, isActive, isTyping };
})();
