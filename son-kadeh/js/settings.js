/* Son Kadeh — Settings UI controller */
const SettingsUI = (() => {
  const overlay = document.getElementById('settings');
  const sfxIn = document.getElementById('sfx-volume');
  const musicIn = document.getElementById('music-volume'); // not in HTML yet; guard
  const textSpeedIn = document.getElementById('text-speed');
  const reducedMotionIn = document.getElementById('reduced-motion');
  const autosaveIn = document.getElementById('autosave');
  const closeBtn = document.getElementById('settings-close');
  const resetBtn = document.getElementById('settings-reset');

  let onClose = null;

  function init() {
    // load values from SaveSys
    const st = SaveSys.get().settings;
    if (sfxIn) { sfxIn.value = st.sfxVol; AudioSys.setSfxVol(st.sfxVol); }
    if (textSpeedIn) textSpeedIn.value = st.textSpeed;
    if (reducedMotionIn) reducedMotionIn.checked = st.reducedMotion;
    if (autosaveIn) autosaveIn.checked = st.autosave;

    // wire inputs
    if (sfxIn) sfxIn.addEventListener('input', (e) => {
      const v = parseFloat(e.target.value);
      AudioSys.setSfxVol(v);
      SaveSys.setNested('settings.sfxVol', v);
    });
    if (textSpeedIn) textSpeedIn.addEventListener('input', (e) => {
      SaveSys.setNested('settings.textSpeed', parseInt(e.target.value, 10));
    });
    if (reducedMotionIn) reducedMotionIn.addEventListener('change', (e) => {
      SaveSys.setNested('settings.reducedMotion', e.target.checked);
      applyReducedMotion(e.target.checked);
    });
    if (autosaveIn) autosaveIn.addEventListener('change', (e) => {
      SaveSys.setNested('settings.autosave', e.target.checked);
    });

    closeBtn.addEventListener('click', () => close());
    resetBtn.addEventListener('click', () => {
      if (confirm('Tüm kaydı silmek istediğinize emin misiniz? Bu işlem geri alınamaz.')) {
        SaveSys.reset();
        location.reload();
      }
    });

    // ESC closes
    document.addEventListener('keydown', function escClose(e) {
      if (e.key === 'Escape' && !overlay.classList.contains('hidden')) {
        close();
        document.removeEventListener('keydown', escClose);
      }
    });
  }

  function applyReducedMotion(on) {
    document.documentElement.style.setProperty('--rm', on ? '0.01ms' : '');
  }

  function open(cb) {
    onClose = cb;
    overlay.classList.remove('hidden');
    overlay.setAttribute('aria-hidden', 'false');
    closeBtn.focus();
  }

  function close() {
    overlay.classList.add('hidden');
    overlay.setAttribute('aria-hidden', 'true');
    SaveSys.save();
    if (onClose) onClose();
    onClose = null;
  }

  return { init, open, close };
})();
