/* Son Kadeh — Save / load (localStorage) */
const SAVE_KEY = 'sk-save-v1';

const DefaultState = () => ({
  night: 1,
  served: [],              // cocktail ids served per night in order
  choices: {},             // dialogue choice keys -> chosen option index
  flags: {},               // boolean story flags
  endingsSeen: [],
  notebook: {},            // custom recipe id -> recipe object
  createdNames: {},        // custom recipe id -> player-given name
  stats: { drinksMade: 0, correctServes: 0 },
  settings: { sfxVol: 0.7, musicVol: 0.5, textSpeed: 3, reducedMotion: false, autosave: true }
});

function clone(obj) { return JSON.parse(JSON.stringify(obj)); }

const SaveSys = (() => {
  let state = clone(DefaultState());
  let dirty = false;
  let autosaveTimer = null;

  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        // merge defaults so new fields exist
        const def = DefaultState();
        state = { ...def, ...parsed };
        state.settings = { ...def.settings, ...(parsed.settings || {}) };
        state.notebook = parsed.notebook || {};
        state.createdNames = parsed.createdNames || {};
        state.flags = parsed.flags || {};
        state.choices = parsed.choices || {};
        state.served = parsed.served || [];
        state.endingsSeen = parsed.endingsSeen || [];
      } else {
        state = clone(DefaultState());
      }
    } catch (e) {
      console.warn('Save load failed', e);
      state = clone(DefaultState());
    }
    return state;
  }

  function get() { return state; }

  function set(patch) {
    Object.assign(state, patch);
    dirty = true;
    if (state.settings.autosave) scheduleAutosave();
    return state;
  }

  function setNested(path, value) {
    const keys = path.split('.');
    let obj = state;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!(keys[i] in obj) || typeof obj[keys[i]] !== 'object') obj[keys[i]] = {};
      obj = obj[keys[i]];
    }
    obj[keys[keys.length - 1]] = value;
    dirty = true;
    if (state.settings.autosave) scheduleAutosave();
  }

  function save() {
    if (!dirty) return Promise.resolve();
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(state));
      dirty = false;
    } catch (e) {
      console.warn('Save write failed', e);
    }
    return Promise.resolve();
  }

  let autosaveTimeout = null;
  function scheduleAutosave(delay = 1500) {
    if (autosaveTimeout) clearTimeout(autosaveTimeout);
    autosaveTimeout = setTimeout(() => save(), delay);
  }

  function reset() {
    if (autosaveTimeout) clearTimeout(autosaveTimeout);
    localStorage.removeItem(SAVE_KEY);
    state = clone(DefaultState());
    dirty = true;
    return state;
  }

  function exportSave() { return clone(state); }
  function importSave(data) {
    try {
      state = { ...DefaultState(), ...data };
      dirty = true;
      save();
      return true;
    } catch (e) { return false; }
  }

  return { load, get, set, setNested, save, reset, exportSave, importSave };
})();
