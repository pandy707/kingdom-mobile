/* Tidebound 1 - legends (K4-C): two great foes from the user's design. The Drowned Captain (voyage 3, the first time): a
   ghost ship that fades out of reach, frightens your gunners with green fire and hides in fog. The Abyssal Kraken (voyage
   5, the first time): tentacles rise round your ship and slam down; shoot a whole wave of them and the head comes up,
   the only time it can be hurt; it squirts ink. Beaten once, each comes back now and then in later seas, and each gives a
   part no shop sells. Rules only, no DOM. Loaded after board.js. */
(function (root) {
  'use strict';
  const TB = root.TB;
  const TAU = Math.PI * 2;
  const hyp = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  // All PROVISIONAL. voyage: the sea where you first meet them (as its captain). rematch: from voyage `after` on, the chance
  // a sea's captain is a legend you have beaten (tougher each time, like everything else).
  TB.LEGENDS = {
    drowned: { name: 'The Drowned Captain', voyage: 3, hull: 230, guns: 3, speed: 50, turn: 0.95, reload: 3.3, dmg: 8, length: 84, beam: 30, color: '#26363a', sail: '#9fdfcf',
      fade: { every: 11, warn: 1.3, time: 3 }, fear: { time: 3, reload: 1.3 }, fog: { at: 0.5, time: 16, sight: 280 },
      loot: [10, 14], gold: [200, 260], reward: 'ghostsail', crew: { hpMul: 0.7, nMul: 1.4 },
      intro: 'A ship with rotten sails and green lamps rises from the water. Nobody aboard is breathing.' },
    kraken: { name: 'The Abyssal Kraken', voyage: 5, hull: 330, swim: 45, surface: 150, length: 120, beam: 84, color: '#3a1f3a',
      arms: { n: 4, hp: 16, warn: 1.6, up: 8, r: 20, slam: 46, dmg: 16, grab: 0.3, grabTime: 4, every: 6.5, near: [55, 135], cutToRaise: 2, raiseEvery: 2 },
      head: { up: 8 }, ink: { at: 0.5, time: 9, sight: 240 },
      loot: [12, 16], gold: [260, 340], reward: 'plating',
      intro: 'The sea goes dark and still. Something huge moves under the hull.' },
  };
  TB.LEGEND_RULES = { after: 6, rematch: 0.25, timeMul: 1.7 };

  // The deck parts they give (unlocked by beating them, then sold in port like any other).
  TB.PARTS.ghostsail = { name: 'Ghost sail', cost: 150, weight: 1, sail: 1, hp: 30, ghost: true, legend: 'drowned', info: 'A sail from the Drowned Captain: the wind never slows it, even sailing straight into it.' };
  TB.PARTS.plating = { name: 'Kraken hide', cost: 120, weight: 3, armor: 40, legend: 'kraken', info: 'Plates of kraken hide bolted to the hull: +40 hull.' };
  TB.PART_LIST.push('ghostsail', 'plating');
  TB.partOpen = (st, k) => !TB.PARTS[k].legend || (st.legends || []).includes(TB.PARTS[k].legend);

  // saves keep which legends you have beaten
  const baseNew = TB.newGame;
  TB.newGame = function (seed) { const st = baseNew(seed); st.legends = []; return st; };
  const baseClean = TB.cleanSave;
  TB.cleanSave = function (raw, seed) {
    const st = baseClean(raw, seed);
    st.legends = raw && Array.isArray(raw.legends) ? [...new Set(raw.legends.filter((k) => TB.LEGENDS[k]))] : [];
    // a part from a legend you haven't beaten can't be on the deck
    for (let r = 0; r < TB.DECK_H; r++) for (let c = 0; c < TB.DECK_W; c++) { const k = st.grid[r][c]; if (k && !TB.partOpen(st, k)) st.grid[r][c] = ''; }
    return st;
  };
  // which legend (if any) is a voyage's captain: the first time you reach their sea, then now and then later on
  TB.legendFor = function (st, n, R) {
    const beaten = st.legends || [];
    for (const [k, L] of Object.entries(TB.LEGENDS)) if (n === L.voyage && !beaten.includes(k)) return k;
    if (n >= TB.LEGEND_RULES.after && beaten.length && R() < TB.LEGEND_RULES.rematch) return beaten[Math.floor(R() * beaten.length)];
    return null;
  };

  // the legend in battle
  TB.makeLegend = function (kind, scale, A) {
    const L = TB.LEGENDS[kind];
    if (kind === 'kraken') {
      // the head lies under the middle of the sea; it can only be hurt while it is up
      return { side: 'foe', kind, legend: kind, boss: true, name: L.name, x: A.w / 2, y: A.h / 2, a: 0, v: 0, throttle: 0, steer: 0, hull: L.hull * scale, hullMax: L.hull * scale,
        sail: 0, sailMax: 0, maxSpeed: 0, turn: 0, guns: { L: [], R: [] }, reload: { L: 0, R: 0 }, reloadBase: 99, dmg: 0, list: 0, repair: 0, length: L.length, beam: L.beam,
        think: 0, aim: { L: 0, R: 0 }, mode: 'fight', far: 0, up: false, upT: 0, color: L.color };
    }
    const guns = (n) => Array.from({ length: n }, (_, i) => ({ row: 1.5 + (i * 4) / Math.max(1, n - 1), hp: 1, man: null }));
    return { side: 'foe', kind, legend: kind, boss: true, name: L.name, x: 0, y: 0, a: 0, v: 0, throttle: 3, steer: 0, hull: L.hull * scale, hullMax: L.hull * scale,
      sail: 3 * TB.PARTS.sail.hp, sailMax: 3 * TB.PARTS.sail.hp, maxSpeed: L.speed, turn: L.turn, guns: { L: guns(L.guns), R: guns(L.guns) }, reload: { L: 0, R: 0 }, reloadBase: L.reload,
      dmg: L.dmg * scale, list: 0, repair: 0, length: L.length, beam: L.beam, think: 0, aim: { L: 0, R: 0 }, mode: 'fight', far: 0, color: L.color, sailColor: L.sail,
      fadeT: L.fade.every, ghost: false, warn: false };
  };

  // Each step of a legend fight (called by TB.stepBattle before the ships move).
  TB.legendStep = function (b, dt) {
    const f = b.foe, me = b.me;
    if (b.fogT > 0) b.fogT -= dt;
    if (f.legend === 'drowned') {
      const L = TB.LEGENDS.drowned;
      // it fades out of reach for a few seconds now and then (it flickers first, so you can see it coming)
      f.fadeT -= dt;
      f.warn = !f.ghost && f.fadeT < L.fade.warn;
      if (!f.ghost && f.fadeT <= 0) { f.ghost = true; f.fadeT = L.fade.time; b.events.push({ type: 'fade' }); }
      else if (f.ghost && f.fadeT <= 0) { f.ghost = false; f.fadeT = L.fade.every; b.events.push({ type: 'unfade' }); }
      if (!b.fogged && f.hull < f.hullMax * L.fog.at) { b.fogged = true; b.fogT = Math.max(b.fogT || 0, L.fog.time); b.sight = Math.min(b.sight || Infinity, L.fog.sight * (b.seeK || 1) + (b.sightPlus || 0)); b.events.push({ type: 'fog' }); }
    } else if (f.legend === 'kraken') krakenStep(b, dt);
    if (me.fearT > 0) me.fearT -= dt;
    if (me.grabT > 0) me.grabT -= dt;
  };

  function krakenStep(b, dt) {
    const K = TB.LEGENDS.kraken, f = b.foe, me = b.me, R = b.R, scale = b.voy ? b.voy.scale : 1;
    b.arms = b.arms || [];
    // under the water it follows you (so you can't just sail away from it)
    if (!f.up) { const d = hyp(f.x, f.y, me.x, me.y); if (d > 60) { f.x += ((me.x - f.x) / d) * K.swim * dt; f.y += ((me.y - f.y) / d) * K.swim * dt; } }
    if (f.up) { f.upT -= dt; if (f.upT <= 0) { f.up = false; b.armT = K.arms.every * 0.6; b.events.push({ type: 'dive' }); } }
    // a new wave of tentacles round your ship (a ripple warns where each will come up)
    if (!f.up && !b.arms.length) {
      b.armT = (b.armT == null ? 2 : b.armT) - dt;
      if (b.armT <= 0) {
        b.wave = (b.wave || 0) + 1; b.waveKilled = 0;
        for (let i = 0; i < K.arms.n; i++) {
          const a = R() * TAU, d = K.arms.near[0] + R() * (K.arms.near[1] - K.arms.near[0]), lead = 1.2;
          const x = me.x + Math.cos(me.a) * me.v * lead + Math.cos(a) * d, y = me.y + Math.sin(me.a) * me.v * lead + Math.sin(a) * d;
          b.arms.push({ x: Math.max(40, Math.min(TB.BATTLE.arena.w - 40, x)), y: Math.max(40, Math.min(TB.BATTLE.arena.h - 40, y)), state: 'warn', t: K.arms.warn + i * 0.25, hp: K.arms.hp * scale, max: K.arms.hp * scale, slammed: false });
        }
        b.events.push({ type: 'arms', n: K.arms.n });
      }
    }
    for (let i = b.arms.length - 1; i >= 0; i--) {
      const arm = b.arms[i];
      arm.t -= dt;
      if (arm.state === 'warn' && arm.t <= 0) {
        arm.state = 'up'; arm.t = K.arms.up;
        // it slams down where it rises: a ship there is hit, and may be grabbed
        if (hyp(arm.x, arm.y, me.x, me.y) < K.arms.slam) { me.hull = Math.max(0, me.hull - K.arms.dmg * scale * (me.pumpK || 1)); b.events.push({ type: 'slam', x: arm.x, y: arm.y, hit: true }); if (R() < K.arms.grab) { me.grabT = K.arms.grabTime; b.events.push({ type: 'grab' }); } }
        else b.events.push({ type: 'slam', x: arm.x, y: arm.y, hit: false });
      } else if (arm.state === 'up' && arm.t <= 0) { b.arms.splice(i, 1); b.events.push({ type: 'sink', x: arm.x, y: arm.y }); }
    }
    // every tentacle of the wave cut down: the head comes up near you, and can be hurt
    // (or, so the fight always moves on, at the end of every second wave)
    if (b.wave && !f.up && (b.waveKilled >= K.arms.cutToRaise || (!b.arms.length && b.wave % K.arms.raiseEvery === 0)) && b.raisedFor !== b.wave) {
      b.raisedFor = b.wave;
      for (const arm of b.arms) b.events.push({ type: 'sink', x: arm.x, y: arm.y }); b.arms.length = 0;
      const a = R() * TAU; f.x = Math.max(120, Math.min(TB.BATTLE.arena.w - 120, me.x + Math.cos(a) * K.surface)); f.y = Math.max(120, Math.min(TB.BATTLE.arena.h - 120, me.y + Math.sin(a) * K.surface));
      f.up = true; f.upT = K.head.up; b.waveKilled = 0; b.events.push({ type: 'head' });
    }
    if (!b.inked && f.hull < f.hullMax * K.ink.at) { b.inked = true; b.fogT = Math.max(b.fogT || 0, K.ink.time); b.sight = Math.min(b.sight || Infinity, K.ink.sight * (b.seeK || 1) + (b.sightPlus || 0)); b.events.push({ type: 'ink' }); }
  }
  // a cannonball against the kraken: a tentacle that is up (or the head, only while it is up). true = the ball is spent.
  TB.krakenHit = function (b, s) {
    for (let i = (b.arms || []).length - 1; i >= 0; i--) {
      const arm = b.arms[i];
      if (arm.state !== 'up' || hyp(arm.x, arm.y, s.x, s.y) > TB.LEGENDS.kraken.arms.r) continue;
      arm.hp -= s.dmg; b.events.push({ type: 'hit', who: 'foe', what: 'arm', x: s.x, y: s.y, dmg: s.dmg });
      if (arm.hp <= 0) { b.arms.splice(i, 1); b.waveKilled = (b.waveKilled || 0) + 1; b.events.push({ type: 'armCut', x: arm.x, y: arm.y }); }
      return true;
    }
    return false;
  };
  // what your guns (or the bot) should aim at: the nearest tentacle that is up, or the head when it is up
  TB.krakenTarget = function (b) {
    const me = b.me, up = (b.arms || []).filter((a) => a.state === 'up');
    if (up.length) { const a = up.sort((p, q) => hyp(p.x, p.y, me.x, me.y) - hyp(q.x, q.y, me.x, me.y))[0]; return { x: a.x, y: a.y, a: 0, v: 0 }; }
    return b.foe.up ? b.foe : { x: b.foe.x, y: b.foe.y, a: 0, v: 0, dummy: true };
  };
})(typeof window !== 'undefined' ? window : globalThis);
