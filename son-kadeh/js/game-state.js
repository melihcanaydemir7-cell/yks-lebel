/* Son Kadeh — Game state (nights, flags, endings) */
const CHARACTERS = ['ada', 'ruzgar', 'leyla'];
const NIGHTS = 3;

const GameState = (() => {
  // Ending requirements (simplified, data-driven)
  const EndingRules = {
    ada:   { needServed: ['gin-tonic', 'negroni'], needFlags: ['ada_opened'] },
    ruzgar:{ needServed: ['rum-old-fashioned', 'pomegranate-sour'], needFlags: ['ruzgar_opened'] },
    leyla: { needServed: ['vermouth-spritz', 'bitter-soda'], needFlags: ['leyla_opened'] }
  };

  function getState() { return SaveSys.get(); }

  function currentNight() { return SaveSys.get().night; }

  function isCharacterUnlocked(char) {
    const s = getState();
    return s.flags[`${char}_unlocked`] === true;
  }

  function unlockCharacter(char) {
    SaveSys.setNested(`flags.${char}_unlocked`, true);
  }

  function getChoice(key) {
    return SaveSys.get().choices[key];
  }

  function setChoice(key, idx) {
    SaveSys.setNested(`choices.${key}`, idx);
  }

  function getFlag(key) { return SaveSys.get().flags[key] === true; }
  function setFlag(key, val) { SaveSys.setNested(`flags.${key}`, val === true); }

  function servedThisNight() {
    const s = getState();
    return s.served.filter(x => x.night === s.night).map(x => x.cocktail);
  }

  function recordServe(cocktailId, correct) {
    const s = getState();
    const entry = { night: s.night, cocktail: cocktailId, correct: !!correct };
    s.served.push(entry);
    SaveSys.set({ served: s.served });
    SaveSys.setNested('stats.drinksMade', s.stats.drinksMade + 1);
    if (correct) SaveSys.setNested('stats.correctServes', s.stats.correctServes + 1);
  }

  function advanceNight() {
    const s = getState();
    SaveSys.set({ night: s.night + 1 });
  }

  function hasEnding(char) {
    return getState().endingsSeen.includes(char);
  }

  function markEnding(char) {
    const s = getState();
    if (!s.endingsSeen.includes(char)) {
      s.endingsSeen.push(char);
      SaveSys.set({ endingsSeen: s.endingsSeen });
    }
  }

  function determineEnding(char) {
    const s = getState();
    const served = s.served.map(x => x.cocktail);
    const rules = EndingRules[char];
    if (!rules) return 'neutral';

    const servedAll = rules.needServed.every(c => served.includes(c));
    const flagsOk = rules.needFlags.every(f => s.flags[f] === true);

    if (servedAll && flagsOk) return 'good';
    if (served.length > 0) return 'neutral';
    return 'bad';
  }

  function isFinalNight() { return getState().night > NIGHTS; }

  return {
    CHARACTERS, NIGHTS,
    getState, currentNight, isCharacterUnlocked, unlockCharacter,
    getChoice, setChoice, getFlag, setFlag,
    servedThisNight, recordServe, advanceNight,
    hasEnding, markEnding, determineEnding, isFinalNight
  };
})();
