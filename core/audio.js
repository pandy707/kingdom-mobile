/* Audio: everything is synthesized with Web Audio, so there are no sound files.
   Buses: master -> music, sfx. Volumes follow Settings > Audio. */
(function (KP) {
  'use strict';

  let ctx = null, master = null, musicBus = null, sfxBus = null, noiseBuf = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    musicBus = ctx.createGain();
    sfxBus = ctx.createGain();
    musicBus.connect(master);
    sfxBus.connect(master);
    master.connect(ctx.destination);
    updateVolumes(true);
    return ctx;
  }

  const curve = (v) => Math.pow(v / 100, 2); // feels more even than linear

  function updateVolumes(instant) {
    if (!ctx) return;
    const a = KP.settings.data().audio;
    const t = ctx.currentTime, k = instant ? 0.001 : 0.03;
    master.gain.setTargetAtTime(a.muted ? 0 : curve(a.master), t, k);
    musicBus.gain.setTargetAtTime(curve(a.music) * 0.45, t, k);
    sfxBus.gain.setTargetAtTime(curve(a.sfx), t, k);
  }

  const ready = () => ctx && ctx.state === 'running';

  // One synthesized note. at = exact start time (audio clock), or delay = seconds from now.
  function tone(o) {
    const c = ensure();
    if (!c || c.state !== 'running') return;
    const freq = o.freq || 440, dur = o.dur || 0.1, vol = o.vol == null ? 0.2 : o.vol;
    const t0 = o.at != null ? o.at : c.currentTime + (o.delay || 0);
    const osc = c.createOscillator();
    osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(freq, t0);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq + o.slide), t0 + dur);
    const g = c.createGain();
    const attack = o.attack || 0.005;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    let node = osc;
    if (o.filter) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.filter;
      osc.connect(f);
      node = f;
    }
    node.connect(g);
    g.connect(o.bus === 'music' ? musicBus : sfxBus);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(o) {
    const c = ensure();
    if (!c || c.state !== 'running') return;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const dur = o.dur || 0.2, t0 = c.currentTime + (o.delay || 0);
    const src = c.createBufferSource();
    src.buffer = noiseBuf;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = o.filter || 2000;
    const g = c.createGain();
    g.gain.setValueAtTime(o.vol == null ? 0.2 : o.vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(o.bus === 'music' ? musicBus : sfxBus);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  // Built-in sounds. Games can add more with KP.audio.define(name, fn, caption).
  const SOUNDS = {
    hover: () => tone({ freq: 880, type: 'sine', dur: 0.04, vol: 0.035 }),
    click: () => tone({ freq: 660, type: 'square', dur: 0.06, vol: 0.08, filter: 3000 }),
    open: () => { tone({ freq: 523, type: 'triangle', dur: 0.08, vol: 0.12 }); tone({ freq: 784, type: 'triangle', dur: 0.12, vol: 0.12, delay: 0.07 }); },
    back: () => { tone({ freq: 523, type: 'triangle', dur: 0.08, vol: 0.12 }); tone({ freq: 392, type: 'triangle', dur: 0.12, vol: 0.12, delay: 0.06 }); },
    toggle: () => tone({ freq: 740, type: 'triangle', dur: 0.07, vol: 0.12 }),
    error: () => tone({ freq: 160, type: 'sawtooth', dur: 0.22, vol: 0.12, filter: 1200 }),
    coin: () => { tone({ freq: 988, dur: 0.08, vol: 0.12 }); tone({ freq: 1319, dur: 0.25, vol: 0.12, delay: 0.08 }); },
    jump: () => tone({ freq: 300, slide: 500, dur: 0.15, vol: 0.13 }),
    hit: () => noise({ dur: 0.12, vol: 0.25, filter: 1500 }),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.2, vol: 0.14, delay: i * 0.1 })),
    lose: () => [392, 330, 262].forEach((f, i) => tone({ freq: f, type: 'triangle', dur: 0.28, vol: 0.14, delay: i * 0.15 })),
  };
  const CAPTIONS = {
    coin: '[Coin]', jump: '[Jump]', hit: '[Hit]', error: '[Buzz]',
    win: '[Victory fanfare]', lose: '[Defeat sound]',
  };

  // play('coin', { gameId, caption }) - caption: string, or false for none.
  function play(name, opts) {
    opts = opts || {};
    const fn = SOUNDS[name];
    if (!fn) { console.warn('[KP] unknown sound', name); return; }
    if (ready()) fn();
    const caption = opts.caption === undefined ? CAPTIONS[name] : opts.caption;
    if (caption && opts.gameId) KP.subtitles.show(caption, { gameId: opts.gameId, kind: 'sound', duration: 1500 });
  }

  function define(name, fn, caption) {
    SOUNDS[name] = fn;
    if (caption) CAPTIONS[name] = caption;
  }

  // Menu click/hover sounds, only when Settings > Interface > Button sounds is on.
  function ui(name) {
    if (KP.settings.data().interface.buttonSounds && ready()) SOUNDS[name] && SOUNDS[name]();
  }

  /* ---------- Music: a tiny step sequencer ---------- */
  const NOTE_RE = /^([A-G])(#|b)?(-?\d)$/;
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function freqOf(n) {
    const m = NOTE_RE.exec(n);
    if (!m) return 0;
    const semi = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
    return 440 * Math.pow(2, (semi - 69) / 12);
  }

  // Each chord = [root-ish bass, then 3 notes for the arpeggio]. 8 eighth-note steps per chord.
  const TRACKS = {
    kingdom: { bpm: 84, lead: { type: 'triangle', vol: 0.16 }, bass: { type: 'triangle', vol: 0.2 }, style: 'arp',
      chords: [['D3', 'D4', 'F4', 'A4'], ['C3', 'C4', 'E4', 'G4'], ['Bb2', 'Bb3', 'D4', 'F4'], ['A2', 'A3', 'C#4', 'E4']] },
    pixel: { bpm: 120, lead: { type: 'square', vol: 0.07, filter: 2600 }, bass: { type: 'square', vol: 0.08, filter: 900 }, style: 'arp',
      chords: [['C3', 'C5', 'E5', 'G5'], ['A2', 'A4', 'C5', 'E5'], ['F2', 'F4', 'A4', 'C5'], ['G2', 'G4', 'B4', 'D5']] },
    neon: { bpm: 100, lead: { type: 'sawtooth', vol: 0.06, filter: 1400 }, bass: { type: 'sawtooth', vol: 0.1, filter: 500 }, style: 'arp',
      chords: [['A2', 'A4', 'C5', 'E5'], ['F2', 'F4', 'A4', 'C5'], ['C3', 'C5', 'E5', 'G5'], ['G2', 'G4', 'B4', 'D5']] },
    clean: { bpm: 72, lead: { type: 'sine', vol: 0.14 }, bass: { type: 'sine', vol: 0.18 }, style: 'arp',
      chords: [['C3', 'E4', 'G4', 'B4'], ['F2', 'A4', 'C5', 'E5'], ['A2', 'C4', 'E4', 'G4'], ['G2', 'B3', 'D4', 'F#4']] },
    night: { bpm: 60, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'sine', vol: 0.16 }, style: 'sparse',
      chords: [['E2', 'B3', 'E4', 'G4'], ['C3', 'G3', 'C4', 'E4'], ['A2', 'E3', 'A3', 'C4'], ['B2', 'F#3', 'B3', 'D#4']] },
    // K2-D themes
    dark: { bpm: 66, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'sine', vol: 0.2 }, style: 'sparse',
      chords: [['D2', 'A3', 'D4', 'F4'], ['Bb1', 'F3', 'Bb3', 'D4'], ['G2', 'D3', 'G3', 'Bb3'], ['A2', 'E3', 'A3', 'C#4']] },
    space: { bpm: 76, lead: { type: 'sine', vol: 0.12 }, bass: { type: 'triangle', vol: 0.14 }, style: 'arp',
      chords: [['E2', 'B4', 'E5', 'F#5'], ['C3', 'G4', 'B4', 'E5'], ['A2', 'E4', 'A4', 'B4'], ['B2', 'F#4', 'A4', 'D#5']] },
    forest: { bpm: 88, lead: { type: 'triangle', vol: 0.14 }, bass: { type: 'triangle', vol: 0.18 }, style: 'arp',
      chords: [['G2', 'G4', 'B4', 'D5'], ['E2', 'E4', 'G4', 'B4'], ['C3', 'C4', 'E4', 'G4'], ['D3', 'D4', 'F#4', 'A4']] },
    ocean: { bpm: 70, lead: { type: 'sine', vol: 0.14 }, bass: { type: 'sine', vol: 0.18 }, style: 'arp',
      chords: [['F2', 'A4', 'C5', 'E5'], ['D3', 'F4', 'A4', 'C5'], ['Bb2', 'D4', 'F4', 'A4'], ['C3', 'E4', 'G4', 'Bb4']] },
    sunset: { bpm: 92, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'sine', vol: 0.18 }, style: 'arp',
      chords: [['D3', 'F#4', 'A4', 'C#5'], ['B2', 'D4', 'F#4', 'A4'], ['G2', 'B3', 'D4', 'F#4'], ['A2', 'C#4', 'E4', 'G4']] },
    candy: { bpm: 126, lead: { type: 'square', vol: 0.05, filter: 3200 }, bass: { type: 'triangle', vol: 0.12 }, style: 'arp',
      chords: [['C3', 'E5', 'G5', 'C6'], ['A2', 'C5', 'E5', 'A5'], ['F2', 'A4', 'C5', 'F5'], ['G2', 'B4', 'D5', 'G5']] },
    // K3-W themes
    map: { bpm: 80, lead: { type: 'triangle', vol: 0.14 }, bass: { type: 'triangle', vol: 0.18 }, style: 'arp', // an old sea song (Dorian)
      chords: [['D3', 'D4', 'F4', 'A4'], ['C3', 'E4', 'G4', 'C5'], ['D3', 'F4', 'A4', 'D5'], ['G2', 'B3', 'D4', 'G4']] },
    volcano: { bpm: 96, lead: { type: 'sawtooth', vol: 0.05, filter: 900 }, bass: { type: 'sawtooth', vol: 0.12, filter: 300 }, style: 'sparse', // low and rumbling
      chords: [['E2', 'E3', 'G3', 'B3'], ['C2', 'C3', 'E3', 'G3'], ['D2', 'D3', 'F#3', 'A3'], ['B1', 'B2', 'D#3', 'F#3']] },
    sakura: { bpm: 70, lead: { type: 'sine', vol: 0.14 }, bass: { type: 'sine', vol: 0.15 }, style: 'sparse', // pentatonic, unhurried
      chords: [['A2', 'E4', 'A4', 'C5'], ['F2', 'C4', 'F4', 'A4'], ['D3', 'A4', 'D5', 'E5'], ['E2', 'B3', 'E4', 'A4']] },
    arctic: { bpm: 64, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'triangle', vol: 0.14 }, style: 'arp', // high and glassy
      chords: [['B2', 'F#5', 'B5', 'D6'], ['G2', 'D5', 'G5', 'B5'], ['D3', 'A4', 'D5', 'F#5'], ['A2', 'E5', 'A5', 'C#6']] },
    desert: { bpm: 90, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'triangle', vol: 0.17 }, style: 'arp', // a bright, sunny mode
      chords: [['E2', 'E4', 'G#4', 'B4'], ['F2', 'F4', 'A4', 'C5'], ['E2', 'G#4', 'B4', 'E5'], ['D3', 'F4', 'A4', 'D5']] },
    circuit: { bpm: 132, lead: { type: 'square', vol: 0.05, filter: 2200 }, bass: { type: 'square', vol: 0.07, filter: 600 }, style: 'arp', // quick blips
      chords: [['A2', 'A4', 'E5', 'A5'], ['F2', 'F4', 'C5', 'F5'], ['G2', 'G4', 'D5', 'G5'], ['E2', 'E4', 'B4', 'E5']] },
    amethyst: { bpm: 68, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'sine', vol: 0.17 }, style: 'sparse', // echoing cave
      chords: [['C#3', 'G#4', 'C#5', 'E5'], ['A2', 'E4', 'A4', 'C#5'], ['F#2', 'C#4', 'F#4', 'A4'], ['G#2', 'D#4', 'G#4', 'B#4']] },
    blueprint: { bpm: 104, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'square', vol: 0.06, filter: 700 }, style: 'arp', // busy and tidy
      chords: [['C3', 'C5', 'D5', 'G5'], ['F2', 'F4', 'G4', 'C5'], ['A2', 'A4', 'B4', 'E5'], ['G2', 'G4', 'A4', 'D5']] },
    jungle: { bpm: 100, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'triangle', vol: 0.18 }, style: 'arp', // drums of the deep woods
      chords: [['G2', 'G4', 'Bb4', 'D5'], ['F2', 'F4', 'A4', 'C5'], ['Eb2', 'Eb4', 'G4', 'Bb4'], ['D2', 'D4', 'F#4', 'A4']] },
    // K4-K
    haunted: { bpm: 60, lead: { type: 'sine', vol: 0.12 }, bass: { type: 'triangle', vol: 0.15 }, style: 'sparse', // a creaky waltz in the dark
      chords: [['D3', 'A3', 'D4', 'F4'], ['C#3', 'G3', 'C#4', 'E4'], ['Bb2', 'F3', 'Bb3', 'D4'], ['A2', 'E3', 'G3', 'C#4']] },
    reef: { bpm: 96, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'sine', vol: 0.17 }, style: 'arp', // bubbly and bright
      chords: [['F3', 'A4', 'C5', 'E5'], ['D3', 'F4', 'A4', 'C5'], ['Bb2', 'D4', 'F4', 'A4'], ['C3', 'E4', 'G4', 'Bb4']] },
    library: { bpm: 72, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'sine', vol: 0.16 }, style: 'arp', // a quiet old minuet
      chords: [['G2', 'D4', 'G4', 'B4'], ['E2', 'E4', 'G4', 'B4'], ['C3', 'E4', 'G4', 'C5'], ['D3', 'F#4', 'A4', 'D5']] },
    storm: { bpm: 112, lead: { type: 'sawtooth', vol: 0.05, filter: 1200 }, bass: { type: 'triangle', vol: 0.17 }, style: 'arp', // restless minor
      chords: [['E2', 'E4', 'G4', 'B4'], ['C3', 'E4', 'G4', 'C5'], ['D3', 'F#4', 'A4', 'D5'], ['B2', 'D#4', 'F#4', 'B4']] },
    sky: { bpm: 84, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'triangle', vol: 0.15 }, style: 'sparse', // open and airy
      chords: [['C3', 'G4', 'C5', 'D5'], ['A2', 'E4', 'A4', 'B4'], ['F2', 'C4', 'F4', 'G4'], ['G2', 'D4', 'G4', 'A4']] },
    harvest: { bpm: 108, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'triangle', vol: 0.18 }, style: 'arp', // a country jig
      chords: [['G2', 'G4', 'B4', 'D5'], ['C3', 'G4', 'C5', 'E5'], ['D3', 'F#4', 'A4', 'D5'], ['G2', 'B4', 'D5', 'G5']] },
    lantern: { bpm: 80, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'sine', vol: 0.17 }, style: 'arp', // pentatonic, warm
      chords: [['D3', 'A4', 'D5', 'E5'], ['B2', 'F#4', 'B4', 'D5'], ['G2', 'D4', 'G4', 'A4'], ['A2', 'E4', 'A4', 'B4']] },
    // K4-V (loot boxes only)
    origami: { bpm: 88, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'sine', vol: 0.15 }, style: 'sparse', // light and neat
      chords: [['C3', 'E4', 'G4', 'D5'], ['A2', 'E4', 'A4', 'C5'], ['F2', 'C4', 'F4', 'A4'], ['G2', 'D4', 'G4', 'B4']] },
    toybox: { bpm: 126, lead: { type: 'square', vol: 0.05, filter: 2200 }, bass: { type: 'triangle', vol: 0.17 }, style: 'arp', // a bouncy nursery tune
      chords: [['C3', 'C5', 'E5', 'G5'], ['F3', 'C5', 'F5', 'A5'], ['G3', 'D5', 'G5', 'B5'], ['C3', 'E5', 'G5', 'C6']] },
    glass: { bpm: 66, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'sine', vol: 0.16 }, style: 'arp', // slow bells in a big room
      chords: [['D3', 'A4', 'D5', 'F5'], ['Bb2', 'F4', 'Bb4', 'D5'], ['G2', 'D4', 'G4', 'Bb4'], ['A2', 'E4', 'A4', 'C#5']] },
    hoard: { bpm: 76, lead: { type: 'sawtooth', vol: 0.045, filter: 1100 }, bass: { type: 'triangle', vol: 0.19 }, style: 'sparse', // low and heavy
      chords: [['E2', 'B3', 'E4', 'G4'], ['C2', 'G3', 'C4', 'E4'], ['A2', 'E3', 'A3', 'C4'], ['B2', 'F#3', 'B3', 'D#4']] },
    prism: { bpm: 104, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'sine', vol: 0.16 }, style: 'arp', // bright, climbing
      chords: [['E3', 'B4', 'E5', 'G#5'], ['C#3', 'G#4', 'C#5', 'E5'], ['A2', 'E4', 'A4', 'C#5'], ['B2', 'F#4', 'B4', 'D#5']] },
    void: { bpm: 54, lead: { type: 'sine', vol: 0.11 }, bass: { type: 'sine', vol: 0.18 }, style: 'sparse', // almost nothing
      chords: [['C2', 'G3', 'Eb4', 'Bb4'], ['Ab1', 'Eb3', 'C4', 'G4'], ['F2', 'C3', 'Ab3', 'Eb4'], ['G2', 'D3', 'B3', 'F4']] },
    // K6-B
    breeze: { bpm: 112, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'sine', vol: 0.16 }, style: 'arp', // a whistle in the wind
      chords: [['G2', 'B4', 'D5', 'G5'], ['C3', 'C5', 'E5', 'G5'], ['D3', 'A4', 'D5', 'F#5'], ['G2', 'D5', 'G5', 'B5']] },
    railway: { bpm: 120, lead: { type: 'triangle', vol: 0.11 }, bass: { type: 'triangle', vol: 0.18 }, style: 'arp', // wheels over the joints
      chords: [['A2', 'E4', 'A4', 'C5'], ['F2', 'F4', 'A4', 'C5'], ['G2', 'D4', 'G4', 'B4'], ['E2', 'E4', 'G#4', 'B4']] },
    vinyl: { bpm: 92, lead: { type: 'sawtooth', vol: 0.045, filter: 1500 }, bass: { type: 'triangle', vol: 0.2 }, style: 'arp', // slow funk
      chords: [['E2', 'G4', 'B4', 'D5'], ['A2', 'G4', 'C5', 'E5'], ['D2', 'F#4', 'A4', 'C5'], ['B1', 'F#4', 'A4', 'D#5']] },
    pond: { bpm: 64, lead: { type: 'sine', vol: 0.14 }, bass: { type: 'sine', vol: 0.15 }, style: 'sparse', // plucked and still
      chords: [['D3', 'A4', 'B4', 'D5'], ['G2', 'G4', 'A4', 'D5'], ['B2', 'F#4', 'A4', 'B4'], ['A2', 'E4', 'A4', 'B4']] },
    orrery: { bpm: 74, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'sine', vol: 0.17 }, style: 'arp', // a music box of planets
      chords: [['C3', 'G4', 'B4', 'E5'], ['Ab2', 'Eb4', 'Ab4', 'C5'], ['F2', 'C4', 'F4', 'Ab4'], ['G2', 'D4', 'G4', 'B4']] },
    beacon: { bpm: 70, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'sine', vol: 0.18 }, style: 'sparse', // waves against the rock
      chords: [['F2', 'C4', 'F4', 'A4'], ['D2', 'A3', 'D4', 'F4'], ['Bb1', 'F3', 'Bb3', 'D4'], ['C2', 'G3', 'C4', 'E4']] },
    carnival: { bpm: 132, lead: { type: 'square', vol: 0.045, filter: 2000 }, bass: { type: 'triangle', vol: 0.17 }, style: 'arp', // a merry-go-round organ
      chords: [['C3', 'E5', 'G5', 'C6'], ['G2', 'D5', 'G5', 'B5'], ['A2', 'C5', 'E5', 'A5'], ['F2', 'C5', 'F5', 'A5']] },
    glow: { bpm: 60, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'sine', vol: 0.18 }, style: 'arp', // slow light in deep water
      chords: [['E2', 'B3', 'E4', 'F#4'], ['C2', 'G3', 'B3', 'E4'], ['A1', 'E3', 'A3', 'C#4'], ['F#2', 'C#4', 'E4', 'A4']] },
    chalk: { bpm: 100, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'triangle', vol: 0.16 }, style: 'arp', // a skipping song
      chords: [['F3', 'A4', 'C5', 'F5'], ['Bb2', 'Bb4', 'D5', 'F5'], ['G2', 'G4', 'Bb4', 'D5'], ['C3', 'G4', 'C5', 'E5']] },
    clockwork: { bpm: 60, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'triangle', vol: 0.19 }, style: 'arp', // one tick a second
      chords: [['G2', 'D4', 'G4', 'Bb4'], ['Eb2', 'Bb3', 'Eb4', 'G4'], ['C2', 'G3', 'C4', 'Eb4'], ['D2', 'A3', 'D4', 'F#4']] },
    phoenix: { bpm: 96, lead: { type: 'sawtooth', vol: 0.05, filter: 1300 }, bass: { type: 'triangle', vol: 0.2 }, style: 'arp', // fire that rises
      chords: [['D2', 'A4', 'D5', 'F5'], ['Bb1', 'Bb4', 'D5', 'F5'], ['F2', 'A4', 'C5', 'F5'], ['C2', 'G4', 'C5', 'E5']] },
    dyehouse: { bpm: 106, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'triangle', vol: 0.17 }, style: 'arp', // a work song
      chords: [['A2', 'A4', 'C#5', 'E5'], ['F#2', 'A4', 'C#5', 'F#5'], ['D2', 'A4', 'D5', 'F#5'], ['E2', 'G#4', 'B4', 'E5']] },
    popup: { bpm: 88, lead: { type: 'sine', vol: 0.14 }, bass: { type: 'triangle', vol: 0.15 }, style: 'arp', // once upon a time
      chords: [['Bb2', 'F4', 'Bb4', 'D5'], ['G2', 'G4', 'Bb4', 'D5'], ['Eb2', 'G4', 'Bb4', 'Eb5'], ['F2', 'F4', 'A4', 'C5']] },
    dig: { bpm: 84, lead: { type: 'square', vol: 0.04, filter: 1200 }, bass: { type: 'triangle', vol: 0.2 }, style: 'sparse', // boots and shovels
      chords: [['E2', 'E4', 'G4', 'A4'], ['G2', 'D4', 'G4', 'B4'], ['A2', 'E4', 'A4', 'C5'], ['B1', 'F#4', 'B4', 'D5']] },
    drake: { bpm: 78, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'sine', vol: 0.18 }, style: 'arp', // drums far up the mountain
      chords: [['E3', 'B4', 'E5', 'F#5'], ['C3', 'G4', 'B4', 'E5'], ['G2', 'D4', 'G4', 'B4'], ['D3', 'A4', 'B4', 'D5']] },
    // K6-Q
    meadow: { bpm: 96, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'sine', vol: 0.15 }, style: 'arp', // a skipping walk in the grass
      chords: [['D3', 'F#4', 'A4', 'D5'], ['B2', 'F#4', 'B4', 'D5'], ['G2', 'G4', 'B4', 'D5'], ['A2', 'E4', 'A4', 'C#5']] },
    tulip: { bpm: 108, lead: { type: 'square', vol: 0.04, filter: 1800 }, bass: { type: 'triangle', vol: 0.17 }, style: 'arp', // a barrel organ
      chords: [['F2', 'A4', 'C5', 'F5'], ['C3', 'G4', 'C5', 'E5'], ['D3', 'A4', 'D5', 'F5'], ['Bb2', 'F4', 'Bb4', 'D5']] },
    airmail: { bpm: 116, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'triangle', vol: 0.16 }, style: 'arp', // a whistled tune at a school desk
      chords: [['G2', 'D5', 'G5', 'B5'], ['E2', 'B4', 'E5', 'G5'], ['C3', 'C5', 'E5', 'G5'], ['D3', 'A4', 'D5', 'F#5']] },
    balloon: { bpm: 80, lead: { type: 'sine', vol: 0.14 }, bass: { type: 'triangle', vol: 0.15 }, style: 'arp', // rising slowly
      chords: [['C3', 'G4', 'C5', 'D5'], ['F2', 'A4', 'C5', 'F5'], ['A2', 'E4', 'A4', 'C5'], ['G2', 'D4', 'G4', 'B4']] },
    alpine: { bpm: 90, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'sine', vol: 0.17 }, style: 'arp', // a yodel in three
      chords: [['Bb2', 'F4', 'Bb4', 'D5'], ['F2', 'F4', 'A4', 'C5'], ['Eb3', 'G4', 'Bb4', 'Eb5'], ['F2', 'C5', 'F5', 'A5']] },
    savanna: { bpm: 98, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'triangle', vol: 0.2 }, style: 'sparse', // drums at dusk
      chords: [['E2', 'B3', 'E4', 'G4'], ['D2', 'A3', 'D4', 'F#4'], ['C2', 'G3', 'C4', 'E4'], ['B1', 'F#3', 'B3', 'D4']] },
    skyline: { bpm: 86, lead: { type: 'sawtooth', vol: 0.045, filter: 1600 }, bass: { type: 'sine', vol: 0.2 }, style: 'arp', // late-night radio
      chords: [['D2', 'F4', 'A4', 'C5'], ['G2', 'F4', 'A4', 'B4'], ['C2', 'E4', 'G4', 'B4'], ['A1', 'E4', 'G4', 'C#5']] },
    sonar: { bpm: 58, lead: { type: 'sine', vol: 0.12 }, bass: { type: 'sine', vol: 0.19 }, style: 'sparse', // a ping in the dark
      chords: [['B1', 'F#3', 'B3', 'D4'], ['G1', 'D3', 'G3', 'B3'], ['E2', 'B3', 'E4', 'G4'], ['F#2', 'C#4', 'F#4', 'A#4']] },
    domino: { bpm: 126, lead: { type: 'square', vol: 0.04, filter: 2200 }, bass: { type: 'triangle', vol: 0.16 }, style: 'arp', // click, click, click
      chords: [['A2', 'C5', 'E5', 'A5'], ['E2', 'B4', 'E5', 'G#5'], ['F2', 'A4', 'C5', 'F5'], ['G2', 'B4', 'D5', 'G5']] },
    pinball: { bpm: 138, lead: { type: 'square', vol: 0.045, filter: 2400 }, bass: { type: 'sawtooth', vol: 0.07, filter: 600 }, style: 'arp', // bells and buzzers
      chords: [['E3', 'G#4', 'B4', 'E5'], ['C#3', 'G#4', 'C#5', 'E5'], ['A2', 'A4', 'C#5', 'E5'], ['B2', 'F#4', 'B4', 'D#5']] },
    fungi: { bpm: 66, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'sine', vol: 0.17 }, style: 'arp', // a slow, strange music box
      chords: [['D2', 'A3', 'E4', 'F4'], ['Bb1', 'F3', 'D4', 'E4'], ['G2', 'D4', 'F4', 'A4'], ['A1', 'E3', 'C#4', 'G4']] },
    bakery: { bpm: 100, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'triangle', vol: 0.17 }, style: 'arp', // a kitchen waltz
      chords: [['G2', 'B4', 'D5', 'G5'], ['C3', 'C5', 'E5', 'G5'], ['A2', 'C5', 'E5', 'A5'], ['D3', 'C5', 'D5', 'F#5']] },
    launch: { bpm: 120, lead: { type: 'square', vol: 0.045, filter: 2000 }, bass: { type: 'triangle', vol: 0.18 }, style: 'arp', // ten, nine, eight...
      chords: [['C3', 'G4', 'C5', 'E5'], ['Ab2', 'Ab4', 'C5', 'Eb5'], ['Bb2', 'F4', 'Bb4', 'D5'], ['G2', 'G4', 'B4', 'D5']] },
    atlas: { bpm: 70, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'sine', vol: 0.17 }, style: 'arp', // a slow map of the sky
      chords: [['Eb2', 'Bb3', 'Eb4', 'G4'], ['Ab1', 'C4', 'Eb4', 'G4'], ['Bb1', 'F3', 'Bb3', 'D4'], ['C2', 'G3', 'Bb3', 'Eb4']] },
    kaleido: { bpm: 92, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'triangle', vol: 0.15 }, style: 'arp', // turning round and round
      chords: [['F#2', 'C#4', 'F#4', 'A#4'], ['D#2', 'A#3', 'D#4', 'F#4'], ['B1', 'F#3', 'B3', 'D#4'], ['C#2', 'G#3', 'C#4', 'F4']] },
    // K6-X
    teahouse: { bpm: 72, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'sine', vol: 0.16 }, style: 'sparse', // a quiet pentatonic tune
      chords: [['D3', 'A4', 'D5', 'E5'], ['B2', 'F#4', 'B4', 'D5'], ['G2', 'D4', 'G4', 'A4'], ['A2', 'E4', 'A4', 'B4']] },
    snowglobe: { bpm: 84, lead: { type: 'sine', vol: 0.14 }, bass: { type: 'triangle', vol: 0.14 }, style: 'arp', // a tinkling music box
      chords: [['F2', 'C5', 'F5', 'A5'], ['D2', 'D5', 'F5', 'A5'], ['Bb1', 'D5', 'F5', 'Bb5'], ['C2', 'C5', 'E5', 'G5']] },
    onsen: { bpm: 60, lead: { type: 'sine', vol: 0.12 }, bass: { type: 'sine', vol: 0.18 }, style: 'sparse', // slow, warm and still
      chords: [['Eb2', 'Bb3', 'Eb4', 'F4'], ['C2', 'G3', 'C4', 'Eb4'], ['Ab1', 'Eb3', 'Ab3', 'C4'], ['Bb1', 'F3', 'Bb3', 'D4']] },
    firework: { bpm: 132, lead: { type: 'square', vol: 0.045, filter: 2600 }, bass: { type: 'triangle', vol: 0.18 }, style: 'arp', // bang, sparkle, cheer
      chords: [['A2', 'C#5', 'E5', 'A5'], ['F#2', 'C#5', 'F#5', 'A5'], ['D2', 'D5', 'F#5', 'A5'], ['E2', 'B4', 'E5', 'G#5']] },
    owl: { bpm: 64, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'sine', vol: 0.17 }, style: 'sparse', // hoo, hoo, in the dark
      chords: [['C2', 'G3', 'C4', 'Eb4'], ['Ab1', 'Eb3', 'C4', 'Eb4'], ['F1', 'C3', 'F3', 'Ab3'], ['G1', 'D3', 'G3', 'B3']] },
    lightcycle: { bpm: 128, lead: { type: 'sawtooth', vol: 0.045, filter: 2200 }, bass: { type: 'square', vol: 0.06, filter: 500 }, style: 'arp', // a racing pulse
      chords: [['E2', 'B3', 'E4', 'G4'], ['C2', 'G3', 'C4', 'E4'], ['G2', 'D4', 'G4', 'B4'], ['D2', 'A3', 'D4', 'F#4']] },
    warcamp: { bpm: 88, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'triangle', vol: 0.19 }, style: 'sparse', // drums by the fire
      chords: [['D2', 'A3', 'D4', 'F4'], ['C2', 'G3', 'C4', 'E4'], ['Bb1', 'F3', 'Bb3', 'D4'], ['A1', 'E3', 'A3', 'C#4']] },
    stadium: { bpm: 124, lead: { type: 'square', vol: 0.04, filter: 2000 }, bass: { type: 'triangle', vol: 0.18 }, style: 'arp', // a chant from the stands
      chords: [['G2', 'B4', 'D5', 'G5'], ['E2', 'B4', 'E5', 'G5'], ['C3', 'C5', 'E5', 'G5'], ['D3', 'A4', 'D5', 'F#5']] },
    topiary: { bpm: 104, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'sine', vol: 0.15 }, style: 'arp', // a garden minuet
      chords: [['C3', 'E4', 'G4', 'C5'], ['F2', 'F4', 'A4', 'C5'], ['G2', 'D4', 'G4', 'B4'], ['A2', 'E4', 'A4', 'C5']] },
    siege: { bpm: 96, lead: { type: 'sawtooth', vol: 0.04, filter: 1400 }, bass: { type: 'triangle', vol: 0.2 }, style: 'sparse', // heave, and let fly
      chords: [['A1', 'E3', 'A3', 'C4'], ['F1', 'C3', 'F3', 'A3'], ['G1', 'D3', 'G3', 'B3'], ['E1', 'B2', 'E3', 'G#3']] },
    hive: { bpm: 116, lead: { type: 'square', vol: 0.035, filter: 1800 }, bass: { type: 'triangle', vol: 0.15 }, style: 'arp', // a busy buzz
      chords: [['F2', 'A4', 'C5', 'F5'], ['Bb2', 'Bb4', 'D5', 'F5'], ['G2', 'Bb4', 'D5', 'G5'], ['C3', 'C5', 'E5', 'G5']] },
    hourglass: { bpm: 76, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'sine', vol: 0.16 }, style: 'arp', // grains falling one by one
      chords: [['E2', 'B3', 'E4', 'F4'], ['D2', 'A3', 'D4', 'F4'], ['C2', 'G3', 'C4', 'E4'], ['B1', 'F#3', 'B3', 'D#4']] },
    muster: { bpm: 112, lead: { type: 'square', vol: 0.04, filter: 2200 }, bass: { type: 'triangle', vol: 0.18 }, style: 'arp', // a marching fanfare
      chords: [['Bb2', 'F4', 'Bb4', 'D5'], ['Eb3', 'G4', 'Bb4', 'Eb5'], ['F2', 'F4', 'A4', 'C5'], ['Bb2', 'D5', 'F5', 'Bb5']] },
    brickwork: { bpm: 120, lead: { type: 'square', vol: 0.04, filter: 2400 }, bass: { type: 'triangle', vol: 0.16 }, style: 'arp', // click, slide, pop
      chords: [['D3', 'F#4', 'A4', 'D5'], ['G2', 'G4', 'B4', 'D5'], ['E3', 'G4', 'B4', 'E5'], ['A2', 'A4', 'C#5', 'E5']] },
    survey: { bpm: 94, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'triangle', vol: 0.16 }, style: 'arp', // pacing out the land
      chords: [['G2', 'D4', 'G4', 'A4'], ['C3', 'E4', 'G4', 'C5'], ['Eb2', 'Bb3', 'Eb4', 'G4'], ['D2', 'A3', 'D4', 'F#4']] },
    // K6-Y
    drizzle: { bpm: 70, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'sine', vol: 0.16 }, style: 'sparse', // rain on the glass
      chords: [['A2', 'E4', 'G4', 'C5'], ['F2', 'E4', 'A4', 'C5'], ['D2', 'F4', 'A4', 'C5'], ['E2', 'D4', 'G#4', 'B4']] },
    rink: { bpm: 108, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'triangle', vol: 0.15 }, style: 'arp', // a skating waltz
      chords: [['D3', 'F#4', 'A4', 'D5'], ['A2', 'E4', 'A4', 'C#5'], ['B2', 'F#4', 'B4', 'D5'], ['G2', 'G4', 'B4', 'D5']] },
    bazaar: { bpm: 112, lead: { type: 'square', vol: 0.04, filter: 1900 }, bass: { type: 'triangle', vol: 0.17 }, style: 'arp', // calls from the stalls
      chords: [['E2', 'B3', 'E4', 'F4'], ['D2', 'A3', 'D4', 'F4'], ['C2', 'G3', 'C4', 'E4'], ['E2', 'G#3', 'B3', 'E4']] },
    whale: { bpm: 54, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'sine', vol: 0.19 }, style: 'sparse', // a long, low song
      chords: [['Db2', 'Ab3', 'Db4', 'F4'], ['Bb1', 'F3', 'Bb3', 'Db4'], ['Gb1', 'Db3', 'Gb3', 'Bb3'], ['Ab1', 'Eb3', 'Ab3', 'C4']] },
    inkwell: { bpm: 82, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'sine', vol: 0.15 }, style: 'arp', // a scratching nib
      chords: [['G2', 'D4', 'G4', 'Bb4'], ['Eb2', 'Bb3', 'Eb4', 'G4'], ['C2', 'G3', 'C4', 'Eb4'], ['D2', 'A3', 'D4', 'F#4']] },
    loom: { bpm: 118, lead: { type: 'triangle', vol: 0.13 }, bass: { type: 'triangle', vol: 0.16 }, style: 'arp', // to and fro
      chords: [['F2', 'C5', 'F5', 'G5'], ['D2', 'A4', 'D5', 'F5'], ['Bb1', 'Bb4', 'D5', 'F5'], ['C2', 'G4', 'C5', 'E5']] },
    emberglow: { bpm: 74, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'triangle', vol: 0.17 }, style: 'arp', // a climb by lantern light
      chords: [['A1', 'E3', 'A3', 'C4'], ['C2', 'G3', 'C4', 'E4'], ['G1', 'D3', 'G3', 'B3'], ['D2', 'A3', 'D4', 'F4']] },
    jewels: { bpm: 90, lead: { type: 'sine', vol: 0.14 }, bass: { type: 'triangle', vol: 0.15 }, style: 'arp', // glints and sparkles
      chords: [['Ab2', 'Eb5', 'Ab5', 'C6'], ['F2', 'C5', 'F5', 'Ab5'], ['Db2', 'Db5', 'F5', 'Ab5'], ['Eb2', 'Bb4', 'Eb5', 'G5']] },
    admiralty: { bpm: 100, lead: { type: 'square', vol: 0.04, filter: 1700 }, bass: { type: 'triangle', vol: 0.18 }, style: 'arp', // a sea shanty
      chords: [['D2', 'A3', 'D4', 'F4'], ['A1', 'E3', 'A3', 'C#4'], ['Bb1', 'F3', 'Bb3', 'D4'], ['A1', 'E3', 'G3', 'C#4']] },
    trophy: { bpm: 104, lead: { type: 'square', vol: 0.04, filter: 2400 }, bass: { type: 'triangle', vol: 0.18 }, style: 'arp', // a winner's march
      chords: [['C3', 'E4', 'G4', 'C5'], ['G2', 'D4', 'G4', 'B4'], ['A2', 'E4', 'A4', 'C5'], ['F2', 'F4', 'A4', 'C5']] },
    parade: { bpm: 136, lead: { type: 'square', vol: 0.045, filter: 2600 }, bass: { type: 'triangle', vol: 0.18 }, style: 'arp', // brass and drums
      chords: [['Bb2', 'D5', 'F5', 'Bb5'], ['F2', 'C5', 'F5', 'A5'], ['G2', 'D5', 'G5', 'Bb5'], ['Eb3', 'Eb5', 'G5', 'Bb5']] },
    sunken: { bpm: 68, lead: { type: 'sine', vol: 0.13 }, bass: { type: 'sine', vol: 0.17 }, style: 'sparse', // deep and wobbly
      chords: [['E2', 'B3', 'D4', 'G4'], ['C2', 'G3', 'B3', 'E4'], ['A1', 'E3', 'G3', 'C4'], ['B1', 'F#3', 'A3', 'D#4']] },
    candle: { bpm: 62, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'sine', vol: 0.16 }, style: 'sparse', // a late, quiet hour
      chords: [['F2', 'A3', 'C4', 'E4'], ['D2', 'F3', 'A3', 'C4'], ['Bb1', 'D3', 'F3', 'A3'], ['C2', 'E3', 'G3', 'Bb3']] },
    arena: { bpm: 96, lead: { type: 'sawtooth', vol: 0.04, filter: 1500 }, bass: { type: 'triangle', vol: 0.2 }, style: 'sparse', // horns before the games
      chords: [['G1', 'D3', 'G3', 'Bb3'], ['Eb2', 'Bb3', 'Eb4', 'G4'], ['F2', 'C4', 'F4', 'A4'], ['D2', 'A3', 'D4', 'F#4']] },
    tailor: { bpm: 114, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'triangle', vol: 0.15 }, style: 'arp', // a sewing-machine swing
      chords: [['C3', 'E4', 'A4', 'C5'], ['F2', 'F4', 'A4', 'D5'], ['D3', 'F4', 'A4', 'C5'], ['G2', 'F4', 'B4', 'D5']] },
    cafe: { bpm: 78, lead: { type: 'sine', vol: 0.14 }, bass: { type: 'triangle', vol: 0.17 }, style: 'arp', // gentle jazz sevenths
      chords: [['D3', 'F4', 'A4', 'C5'], ['G2', 'F4', 'B4', 'D5'], ['C3', 'E4', 'G4', 'B4'], ['A2', 'E4', 'G4', 'C#5']] },
  };
  const ARP = [1, 2, 3, 2, 1, 2, 3, 2];
  const SPARSE = [1, 0, 0, 3, 0, 2, 0, 0];

  const music = { track: null, key: null, step: 0, next: 0, timer: null };

  function scheduleMusic() {
    if (!ready() || !music.track) return;
    const tr = music.track, stepDur = 60 / tr.bpm / 2, total = tr.chords.length * 8;
    if (music.next < ctx.currentTime - 0.1) music.next = ctx.currentTime + 0.05; // after a pause, don't burst
    while (music.next < ctx.currentTime + 0.25) {
      const chord = tr.chords[Math.floor(music.step / 8)], s = music.step % 8;
      const pattern = tr.style === 'sparse' ? SPARSE : ARP;
      const idx = pattern[s];
      if (idx) tone(Object.assign({ freq: freqOf(chord[idx]), dur: stepDur * (tr.style === 'sparse' ? 3 : 0.9), at: music.next, bus: 'music', attack: 0.02 }, tr.lead));
      if (s === 0 || (s === 4 && tr.style !== 'sparse')) tone(Object.assign({ freq: freqOf(chord[0]), dur: stepDur * 3.5, at: music.next, bus: 'music', attack: 0.03 }, tr.bass));
      music.next += stepDur;
      music.step = (music.step + 1) % total;
    }
  }

  function musicPlay(trackOrName) {
    const key = typeof trackOrName === 'string' ? trackOrName : trackOrName;
    if (music.timer && music.key === key) return;
    musicStop();
    const tr = typeof trackOrName === 'string' ? TRACKS[trackOrName] : trackOrName;
    if (!tr || !Array.isArray(tr.chords) || !tr.chords.length) return;
    music.track = tr;
    music.key = key;
    music.step = 0;
    music.next = ctx ? ctx.currentTime + 0.1 : 0;
    music.timer = setInterval(scheduleMusic, 50);
  }

  function musicStop() {
    clearInterval(music.timer);
    music.timer = null;
    music.track = null;
    music.key = null;
  }

  let inGame = false;
  function menuMusic() {
    const s = KP.settings.data();
    if (!inGame && s.interface.menuMusic) musicPlay(KP.shop && KP.shop.look ? KP.shop.look().theme : s.interface.theme); // (K4-U: a theme being tried on plays its music too)
    else if (!inGame) musicStop();
  }

  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended' && !document.hidden) c.resume().then(menuMusic, () => {});
    else menuMusic();
  }

  function init() {
    const first = () => unlock();
    window.addEventListener('pointerdown', first, { capture: true });
    window.addEventListener('keydown', first, { capture: true });
    // (K11-E) phones only let sound start when a finger lifts, not when it lands
    window.addEventListener('pointerup', first, { capture: true });
    window.addEventListener('touchend', first, { capture: true });
    // Try right away too: the launcher allows audio without a click.
    unlock();

    KP.on('settings', ({ settings, prev }) => {
      updateVolumes();
      if (settings.interface.theme !== prev.interface.theme || settings.interface.menuMusic !== prev.interface.menuMusic) menuMusic();
    });
    KP.on('preview', (e) => { if (!e || e.why !== 'game') menuMusic(); }); // (K4-U)
    KP.on('game:start', () => { inGame = true; musicStop(); });
    KP.on('game:exit', () => { inGame = false; menuMusic(); });
    KP.on('hidden', () => { if (ctx && ctx.state === 'running') ctx.suspend(); });
    KP.on('visible', () => { if (ctx && ctx.state === 'suspended') ctx.resume(); });
  }

  KP.audio = {
    init, play, define, ui, tone, noise, freqOf,
    music: { play: musicPlay, stop: musicStop, tracks: TRACKS },
    get running() { return ready(); },
  };
})(globalThis.KP);
