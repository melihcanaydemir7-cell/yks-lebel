/* Son Kadeh — Audio system (procedural Web Audio, no external assets) */
const AudioSys = (() => {
  let ctx;
  let masterGain;
  let sfxGain;
  let musicGain;
  let started = false;
  let rainNode;
  let rainGain;
  let rainInterval;
  let ambientOn = false;

  const SFX_VOL_KEY = 'sk-sfx-vol';
  const MUSIC_VOL_KEY = 'sk-music-vol';

  function ensureCtx() {
    if (!ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      ctx = new AudioContext();
      masterGain = ctx.createGain();
      masterGain.connect(ctx.destination);
      sfxGain = ctx.createGain();
      sfxGain.connect(masterGain);
      musicGain = ctx.createGain();
      musicGain.connect(masterGain);
      const v = localStorage.getItem(SFX_VOL_KEY);
      sfxGain.gain.value = v ? parseFloat(v) : 0.7;
      const mv = localStorage.getItem(MUSIC_VOL_KEY);
      musicGain.gain.value = mv ? parseFloat(mv) : 0.5;
    }
    return ctx;
  }

  function start() {
    if (started) return;
    ensureCtx();
    if (ctx.state === 'suspended') ctx.resume();
    started = true;
  }

  function setSfxVol(v) { start(); sfxGain.gain.value = v; localStorage.setItem(SFX_VOL_KEY, v); }
  function setMusicVol(v) { start(); musicGain.gain.value = v; localStorage.setItem(MUSIC_VOL_KEY, v); }
  function getSfxVol() { return sfxGain ? sfxGain.gain.value : 0.7; }
  function getMusicVol() { return musicGain ? musicGain.gain.value : 0.5; }

  function tone({type='sine', freq=440, dur=0.1, vol=0.1, when=0, ramp=false}) {
    if (!started) return;
    const t = ctx.currentTime + when;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(vol, t);
    if (ramp) g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    else g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g);
    g.connect(sfxGain);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise({dur=0.1, vol=0.05, type='brown', when=0}) {
    if (!started) return;
    const t = ctx.currentTime + when;
    const bufferSize = ctx.sampleRate * dur;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      if (type === 'white') data[i] = Math.random() * 2 - 1;
      else if (type === 'pink') data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      else data[i] = (Math.random() * 2 - 1) * (0.3 + 0.7 * (1 - i / bufferSize));
    }
    const n = ctx.createBufferSource();
    n.buffer = buffer;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(g);
    g.connect(sfxGain);
    n.start(t);
    n.stop(t + dur);
  }

  /* Rain loop: sparse noise droplets */
  function startRain() {
    if (rainInterval) return;
    ensureCtx();
    ambientOn = true;
    rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(getMusicVol() * 0.15, ctx.currentTime);
    rainGain.connect(musicGain);
    rainInterval = setInterval(() => {
      if (!ambientOn) return;
      // occasional droplet
      if (Math.random() < 0.35) {
        noise({dur: 0.06 + Math.random() * 0.1, vol: 0.02 + Math.random() * 0.03, type: 'white'});
      }
    }, 120);
  }

  function stopRain() {
    ambientOn = false;
    if (rainInterval) { clearInterval(rainInterval); rainInterval = null; }
    if (rainGain) { rainGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5); rainGain = null; }
  }

  /* SFX */
  function sfxDoor() {
    start();
    tone({type:'sawtooth', freq:110, dur:0.35, vol:0.12, ramp:true});
    setTimeout(() => tone({type:'square', freq:80, dur:0.2, vol:0.08, ramp:true}), 60);
  }
  function sfxFootstep() {
    start();
    tone({type:'sine', freq:90, dur:0.12, vol:0.06});
    setTimeout(() => tone({type:'sine', freq:60, dur:0.1, vol:0.04}), 90);
  }
  function sfxIce() {
    start();
    tone({type:'sine', freq:1600, dur:0.05, vol:0.09});
    setTimeout(() => tone({type:'sine', freq:2000, dur:0.04, vol:0.05}), 30);
  }
  function sfxGlass() {
    start();
    tone({type:'sine', freq:900, dur:0.15, vol:0.1});
    setTimeout(() => tone({type:'sine', freq:1100, dur:0.1, vol:0.06}), 40);
    setTimeout(() => noise({dur:0.1, vol:0.03, type:'white'}), 20);
  }
  function sfxPour() {
    start();
    noise({dur:0.35, vol:0.04, type:'white'});
  }
  function sfxShake() {
    start();
    for (let i = 0; i < 4; i++) {
      setTimeout(() => noise({dur:0.08, vol:0.03 + Math.random()*0.02, type:'white'}), i * 60);
    }
  }
  function sfxStir() {
    start();
    tone({type:'sine', freq:400, dur:0.4, vol:0.03});
  }
  function sfxServe() {
    start();
    tone({type:'sine', freq:700, dur:0.12, vol:0.1});
    setTimeout(() => tone({type:'sine', freq:1050, dur:0.15, vol:0.08}), 80);
  }

  return {
    start, setSfxVol, setMusicVol, getSfxVol, getMusicVol,
    startRain, stopRain,
    sfxDoor, sfxFootstep, sfxIce, sfxGlass, sfxPour, sfxShake, sfxStir, sfxServe,
    tone, noise
  };
})();
