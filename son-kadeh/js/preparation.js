/* Son Kadeh — Cocktail preparation (six-panel 2x3 sequence) */
const PrepSys = (() => {
  const overlay = document.getElementById('prep');
  const grid = document.getElementById('prep-grid');
  const orderEl = document.getElementById('prep-order');
  const panelEl = document.getElementById('prep-panel');
  const toolsEl = document.getElementById('prep-tools');
  const bottlesEl = document.getElementById('prep-bottles');
  const nbContent = document.getElementById('notebook-content');
  const nbNameBtn = document.getElementById('nb-name');
  const nbSaveBtn = document.getElementById('nb-save');
  const abortBtn = document.getElementById('prep-abort');

  const PANELS = 6;
  let currentOrder = null, recipe = null, onComplete = null;
  let currentPanel = 0, completedPanels = new Set();
  let selectedTool = null, selectedIngredient = null, qtyInputValue = '';
  let recipeDraft = { steps: [], glass: null, garnish: null, name: '' };

  const TOOLS = [
    { id: 'iceTongs', label: 'Buz Makarası', icon: '🧊' },
    { id: 'jigger', label: 'Jigger (Ölçer)', icon: '📏' },
    { id: 'shaker', label: 'Şekerleyici (Shaker)', icon: '🥃' },
    { id: 'barSpoon', label: 'Bar Çubuğu', icon: '🥄' },
    { id: 'hawthorne', label: 'Hawthorne Süzgeci', icon: '🔧' },
    { id: 'tweezers', label: 'Makara', icon: '👌' }
  ];

  function init() {
    renderGrid(); renderTools(); renderBottles();
    abortBtn.addEventListener('click', () => {
      if (confirm('Hazırlığı iptal etmek istediğinize emin misiniz?')) {
        close(); if (onComplete) onComplete({ cancelled: true });
      }
    });
    nbNameBtn.addEventListener('click', () => {
      const name = prompt('Kokteylinize bir isim verin:');
      if (name) { recipeDraft.name = name; updateNotebook(); }
    });
    nbSaveBtn.addEventListener('click', saveCustomRecipe);
  }

  function renderGrid() {
    grid.innerHTML = '';
    for (let i = 0; i < PANELS; i++) {
      const p = document.createElement('div');
      p.className = 'panel'; p.dataset.index = i;
      p.addEventListener('click', () => onPanelClick(i));
      const label = document.createElement('div');
      label.className = 'label'; label.textContent = 'Panel ' + (i + 1);
      p.appendChild(label); grid.appendChild(p);
    }
  }

  function onPanelClick(i) {
    if (i !== currentPanel) return;
    completedPanels.add(i);
    // audio feedback based on step type
    const step = recipe ? recipe.steps[i] : null;
    if (step) {
      if (step.id === 'shake') AudioSys.sfxShake();
      else if (step.id === 'stir') AudioSys.sfxStir();
      else if (step.id === 'strain' || step.id === 'pour-soda' || step.id.startsWith('pour')) AudioSys.sfxPour();
      else if (step.id === 'ice') AudioSys.sfxIce();
      else if (step.id === 'garnish') AudioSys.sfxGlass();
    } else AudioSys.sfxPour();
    if (currentPanel + 1 >= PANELS) {
      AudioSys.sfxServe();
      setTimeout(() => { if (onComplete) onComplete({ completed: true }); }, 350);
    } else {
      currentPanel++;
      updatePanel();
    }
  }

  function renderTools() {
    toolsEl.innerHTML = '';
    TOOLS.forEach(t => {
      const b = document.createElement('button');
      b.textContent = t.icon + ' ' + t.label; b.dataset.tool = t.id;
      b.addEventListener('click', () => {
        selectedTool = t.id;
        toolsEl.querySelectorAll('button').forEach(x => x.classList.remove('selected'));
        b.classList.add('selected'); updateNotebook();
      });
      toolsEl.appendChild(b);
    });
  }

  function renderBottles() {
    bottlesEl.innerHTML = '';
    Object.entries(INGREDIENTS).forEach(([id, ing]) => {
      const b = document.createElement('button');
      b.style.background = ing.color + '22'; b.style.color = '#000';
      b.textContent = ing.name + ' (' + ing.shelf + ')'; b.dataset.ing = id;
      b.addEventListener('click', () => {
        selectedIngredient = id;
        bottlesEl.querySelectorAll('button').forEach(x => { x.style.opacity = '0.6'; x.style.borderColor = 'var(--border)'; });
        b.style.opacity = '1'; b.style.borderColor = 'var(--accent)';
        updateNotebook();
      });
      bottlesEl.appendChild(b);
    });
  }
  function open(orderId, cb) {
    currentOrder = orderId; onComplete = cb;
    const order = getOrder(orderId);
    recipe = getRecipe(order.cocktail);
    orderEl.textContent = 'Sipariş: ' + (order.note || order.cocktail) + ' — ' + recipe.name;
    currentPanel = 0; completedPanels = new Set();
    selectedTool = null; selectedIngredient = null; qtyInputValue = '';
    recipeDraft = { steps: [], glass: recipe.glass, garnish: recipe.garnish, name: recipe.name };
    overlay.classList.remove('hidden');
    overlay.setAttribute('aria-hidden', 'false');
    updatePanel(); updateNotebook();
    AudioSys.sfxDoor();
  }

  function updatePanel() {
    panelEl.textContent = 'Panel ' + (currentPanel + 1) + ' / ' + PANELS;
    const panels = grid.querySelectorAll('.panel');
    panels.forEach((p, i) => {
      p.classList.toggle('active', i === currentPanel);
      p.classList.toggle('done', completedPanels.has(i));
      const step = recipe.steps[i];
      const label = p.querySelector('.label');
      label.textContent = step ? (i + 1) + '. ' + step.label : 'Panel ' + (i + 1);
    });
    updateNotebook();
  }

  function updateNotebook() {
    let html = '<div><b>Reçete:</b> ' + (recipe ? recipe.name : '—') + '</div>';
    html += '<div><b>Cam:</b> ' + (GLASS[recipeDraft.glass] || '—') + '</div>';
    html += '<div><b>Garnış:</b> ' + (GARNISH[recipeDraft.garnish] || '—') + '</div>';
    if (selectedTool) html += '<div><b>Araç:</b> ' + selectedTool + '</div>';
    if (selectedIngredient) html += '<div><b>İçerik:</b> ' + INGREDIENTS[selectedIngredient].name + '</div>';
    if (qtyInputValue) html += '<div><b>Miktar:</b> ' + qtyInputValue + ' ml</div>';
    html += '<div><b>Adımlar:</b> ' + recipeDraft.steps.length + ' / ' + PANELS + '</div>';
    nbContent.innerHTML = html;
  }

  function close() {
    overlay.classList.add('hidden');
    overlay.setAttribute('aria-hidden', 'true');
    currentOrder = null; recipe = null; onComplete = null;
  }

  function saveCustomRecipe() {
    if (!recipeDraft.name) { alert('Lütfen önce bir isim verin.'); return; }
    const id = 'custom-' + Date.now();
    const custom = { ...recipeDraft, id, source: 'custom', createdAt: Date.now() };
    const nb = SaveSys.get().notebook;
    nb[id] = custom; SaveSys.set({ notebook: nb });
    SaveSys.setNested('createdNames.' + id, recipeDraft.name);
    alert('Kokteyl deftere kaydedildi: ' + recipeDraft.name);
  }

  return { init, open, close, saveCustomRecipe };
})();

