/* Son Kadeh — Recipe notebook overlay */
const NotebookUI = (() => {
  const overlay = document.getElementById('notebook');
  const panelRecipes = document.getElementById('panel-recipes');
  const panelCustom = document.getElementById('panel-custom');
  const closeBtn = document.getElementById('nb-close');
  const tabs = document.querySelectorAll('#notebook .tab');
  const panels = document.querySelectorAll('#notebook .tab-panel');

  let onClose = null;

  function init() {
    tabs.forEach(t => t.addEventListener('click', () => switchTab(t.dataset.tab)));
    closeBtn.addEventListener('click', close);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !overlay.classList.contains('hidden')) close();
    });
    render();
  }

  function switchTab(tabId) {
    tabs.forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
    panels.forEach(p => p.classList.toggle('active', p.id === 'panel-' + tabId));
  }

  function render() {
    renderRecipes();
    renderCustom();
  }

  function renderRecipes() {
    panelRecipes.innerHTML = '';
    Object.entries(RECIPES).forEach(([id, r]) => {
      const card = document.createElement('div');
      card.className = 'recipe-card';
      card.innerHTML =
        '<h4>' + r.name + ' <span style="font-size:0.8em;opacity:0.7">(' + id + ')</span></h4>' +
        '<p class="ingredients">' + r.ingredients.map(i => INGREDIENTS[i.id].name + ' ' + i.ml + 'ml').join(', ') + '</p>' +
        '<p class="method"><b>Yöntem:</b> ' + METHOD[r.method] + ' · <b>Cam:</b> ' + GLASS[r.glass] + ' · <b>Garnış:</b> ' + GARNISH[r.garnish] + '</p>';
      panelRecipes.appendChild(card);
    });
  }

  function renderCustom() {
    panelCustom.innerHTML = '';
    const nb = SaveSys.get().notebook;
    const names = SaveSys.get().createdNames;
    const entries = Object.entries(nb);
    if (entries.length === 0) {
      panelCustom.textContent = 'Henüz özel bir reçete kaydediniz.';
      panelCustom.style.color = 'var(--text-dim)';
      return;
    }
    entries.forEach(([id, r]) => {
      const card = document.createElement('div');
      card.className = 'custom-card';
      card.innerHTML =
        '<h4>' + (names[id] || r.name || 'İsimsiz') + ' <span style="font-size:0.8em;opacity:0.6">(#' + id.slice(-4) + ')</span></h4>' +
        '<p class="ingredients">' + (r.ingredients ? r.ingredients.map(i => i.name + ' ' + i.ml + 'ml').join(', ') : '—') + '</p>' +
        '<p class="method"><b>Cam:</b> ' + (r.glass ? GLASS[r.glass] : '—') + ' · <b>Garnış:</b> ' + (r.garnish ? GARNISH[r.garnish] : '—') + '</p>' +
        '<button class="delete-btn" data-id="' + id + '">Sil</button>';
      panelCustom.appendChild(card);
    });
    panelCustom.querySelectorAll('.delete-btn').forEach(b => {
      b.addEventListener('click', () => {
        const id = b.dataset.id;
        if (confirm('Bu reçeti silmek istediğinize emin misiniz?')) {
          const nb = SaveSys.get().notebook;
          delete nb[id];
          SaveSys.set({ notebook: nb });
          const names = SaveSys.get().createdNames;
          delete names[id];
          SaveSys.set({ createdNames: names });
          renderCustom();
        }
      });
    });
  }

  function open(cb) { onClose = cb; overlay.classList.remove('hidden'); overlay.setAttribute('aria-hidden', 'false'); render(); closeBtn.focus(); }
  function close() { overlay.classList.add('hidden'); overlay.setAttribute('aria-hidden', 'true'); if (onClose) onClose(); onClose = null; }

  return { init, open, close };
})();
