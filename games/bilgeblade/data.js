/* Bilge Blade - numbers: the deckhand, the cutlass, guns, bullets, the Brine Gang, bodies, tides and prizes.
   No drawing here. Every number is PROVISIONAL (chosen by Claude in K7-N; the user has not tuned them yet).
   Distances are in pixels of the game's own 320 x 180 picture; one deck plank tile is BL.TILE pixels. */
(function (root) {
  'use strict';
  const BL = root.BL = root.BL || {};
  BL.W = 320; BL.H = 180;      // the picture of the world (scaled up 3x on screen)
  BL.TILE = 12;                // one tile
  BL.DT = 1 / 60;

  // you, the deckhand. One hit and you are down, unless a cork vest takes it.
  BL.YOU = { r: 4.5, speed: 92, roll: { speed: 230, time: 0.22, safe: 0.2, wait: 0.7 } };
  // the cutlass (K7-O): always out, a real thing that swings. It is pulled toward where you aim, like a spring, so a quick
  // flick of the mouse whips it round and a slow move just turns it. A fast blade cuts; a blade that meets a bullet on its
  // flat sends it bouncing off (a still blade held point-on does not). A swing is a hard push that whips it round.
  // len: middle to tip; grip: where the blade starts; spring/damp/pull/maxW: how it follows your aim (pull: the most it can
  // speed up, radians/s/s; maxW: its top turn speed, radians/s); kick: the turn speed a swing adds; wait: between swings;
  // live: how long a swing's trail shows; cut: how fast (pixels/s, at the tip) the blade must move to cut; rehit: before
  // the same pirate can be cut again; block: how fast a blade must move to stop a bullet that hits it point-on; carry: how
  // much of the blade's own motion a bullet takes; assist: how far (radians) a bounced bullet bends toward a pirate;
  // wall: how much of its speed the blade keeps (back the other way) when it hits a wall
  BL.CUTLASS = { len: 20, grip: 3, spring: 400, damp: 28, pull: 900, maxW: 34, kick: 24, wait: 0.32, live: 0.18, cut: 150, rehit: 0.35,
    block: 40, carry: 0.6, assist: 0.3, wall: 0.3, shove: 140, reach: 20 };
  // the Blade Rack (K7-P): blades to buy with doubloons. Each changes some of the cutlass numbers above (k) and has one thing
  // no other blade does (its trick). price: doubloons. The cutlass is yours from the start.
  //  - pike: long and slow to turn; a slash is a lunge forward, and its point cuts whatever it meets in the lunge
  //  - gaff: short and very quick; a bullet it bounces flies straight back at the pirate who fired it
  //  - oar: wide and blunt; it stops bullets even held still point-on, and its hits knock pirates far
  //  - anchor: heavy and slow to start, but it keeps swinging; it smashes crates and barrels, and the Hatchman's door can't stop it
  BL.BLADES = {
    cutlass: { name: 'Cutlass', price: 0, about: 'A sailor\'s blade. Quick, light, good at everything.', k: {} },
    gaff: { name: 'Gaff Hook', price: 60, about: 'Short and very quick. A bullet it bounces flies straight back at whoever fired it.',
      k: { len: 14, spring: 650, damp: 36, pull: 1300, maxW: 46, kick: 30, cut: 130, rehit: 0.25 }, trick: 'return' },
    // (K7-S) pin: a short club; even a slow touch dazes a pirate for daze seconds (no firing, no hooking, slow feet)
    pin: { name: 'Belaying Pin', price: 75, about: 'A short wooden club. Even a soft tap dazes a pirate: no shooting for a moment.',
      k: { len: 13, spring: 680, damp: 30, pull: 1400, maxW: 48, kick: 40, cut: 130, rehit: 0.3, daze: 1.4 }, trick: 'daze' },
    oar: { name: 'Ship\'s Oar', price: 90, about: 'Wide and blunt. It stops bullets even held still, and knocks pirates flying.',
      k: { len: 22, spring: 330, damp: 26, maxW: 28, cut: 200, block: 0, wide: 2.5, assist: 0, shove: 300 }, trick: 'wall' },
    pike: { name: 'Boarding Pike', price: 120, about: 'Long and slow to turn. A slash is a lunge: its point drops whatever it meets.',
      k: { len: 30, grip: 6, spring: 240, damp: 22, pull: 600, maxW: 22, kick: 0, cut: 170, wait: 0.55, lunge: { speed: 220, time: 0.16 },
        stab: { reach: 12, time: 0.18, wait: 0.35 } }, trick: 'lunge', spear: true },
    // (K7-R) a spear-like blade (spear: true, and stab in k) can also stab: the point shoots out reach pixels and back in time
    // seconds, and drops whatever it meets on the way out, however slowly the blade turns. wait: before the next stab
    // (K7-S) harpoon: spear-like with a long stab; the point pulls in guns it touches and drags in a pirate it hits (reel px)
    harpoon: { name: 'Harpoon', price: 150, about: 'A spear on a rope. Its long stab drags pirates and guns over to you.',
      k: { len: 26, grip: 5, spring: 280, damp: 24, pull: 650, maxW: 26, kick: 20, cut: 160, stab: { reach: 20, time: 0.22, wait: 0.5 }, reel: 16 },
      trick: 'reel', spear: true },
    anchor: { name: 'Anchor on a Chain', price: 180, about: 'Heavy and slow to start, but it keeps swinging. Smashes crates, barrels and doors.',
      k: { len: 24, spring: 150, damp: 6, pull: 450, maxW: 30, kick: 30, cut: 120, wall: 0.6, shove: 220, smash: 10 }, trick: 'smash' },
    // (K7-S) cleaver: a heavy chopper; every pirate it drops makes your big hit ready again at once (fury)
    cleaver: { name: 'Galley Cleaver', price: 220, about: 'A heavy chopper. Each pirate it drops makes your big hit ready again.',
      k: { len: 16, spring: 420, damp: 30, pull: 1000, maxW: 38, kick: 40, cut: 140, shove: 260, fury: true }, trick: 'fury' },
  };
  BL.BLADE_IDS = ['cutlass', 'gaff', 'pin', 'oar', 'pike', 'harpoon', 'anchor', 'cleaver'];
  // the numbers of a blade: the cutlass's, with the blade's own on top
  BL.bladeStats = (id) => Object.assign({ wide: 0, smash: 0, lunge: null, stab: null, daze: 0, reel: 0, fury: false }, BL.CUTLASS, (BL.BLADES[id] || BL.BLADES.cutlass).k, { id: BL.BLADES[id] ? id : 'cutlass' });
  // (K7-T) a thrust of the mouse stabs too (spear-like blades): push the aim out fast along where the blade points. push: how
  // far the aim must go out (px) in about keep seconds; line: how close (radians) the blade must point to your aim
  BL.THRUST = { push: 14, keep: 0.08, line: 0.35 };
  // (K8-W) hold the stab key and a spear-like blade's point stays out (its stab reach), until you let go. Only the stab on
  // the way out drops at any speed; a held point is just a longer blade, so it must move fast to cut. out / back: seconds to
  // slide all the way out / back in; turn: how quick the blade still turns when all the way out (a long pole is slow);
  // walk: how fast you walk when it is all the way out. PROVISIONAL (chosen by Claude in K8-W)
  BL.EXTEND = { out: 0.12, back: 0.1, turn: 0.6, walk: 0.75 };
  // the big hit (K7-Q, right click): with any blade, the blade spins right round (turns) in time seconds. Whatever it meets
  // takes hits hits and is knocked shove times further; you walk at walk of your speed while it spins. A wall or the
  // Hatchman's door stops it. wait: before the next one (it starts when you use it, hit or miss)
  BL.HEAVY = { time: 0.25, turns: 1, hits: 2, shove: 2.2, walk: 0.4, wait: 1.1 };
  // slow-mo (K7-O): cool things slow the world for a moment. k: how slow; ease: seconds to speed back up at the end; blade:
  // how much quicker your blade moves while it is slow (so you keep up); cool: seconds after one ends before another can
  // start; the rest are how long (real seconds) each lasts and what counts: a bounced bullet that drops a pirate (reflect),
  // two drops close together (multi, within multiWin), the last pirate down (last), and a chain of chainN bounced bullets,
  // each within chainWin of the last (chain)
  // (K8-X) your own slow-mo: press the slow-mo key to turn it on, and again to turn it off. It runs on the Meter Bar (0 to 1):
  // while it is on the bar drains (drain a real second); while it is off the bar fills (fill a real second), and every pirate
  // you drop adds kill. It can't start below start, and it turns off when the bar is empty or you go down. k: how slow the
  // world runs; ease: real seconds to slow down and to speed back up. It works with the Slow-mo setting off too (that setting
  // is the cool-move slow-mo). PROVISIONAL (chosen by Claude in K8-X)
  BL.METER = { k: 0.35, ease: 0.15, drain: 0.25, fill: 0.04, kill: 0.25, start: 0.15 };
  BL.SLOW = { k: 0.28, ease: 0.25, blade: 2.5, cool: 1.0, reflect: 0.8, multi: 0.9, last: 1.4, chain: 0.7, chainN: 4, chainWin: 0.6, multiWin: 0.7, heavy: 0.6 }; /* (K7-Q) heavy: a big hit that drops a pirate */
  // guns. shots: bullets per pull; spread: radians; ammo: what a gun dropped by a pirate holds; wait: between pulls;
  // speed: bullet speed; range: how far a bullet flies; kick: how hard a hit shoves a body
  BL.GUNS = {
    pistol: { name: 'Flintlock', shots: 1, spread: 0.03, ammo: 3, wait: 0.45, speed: 260, range: 300, kick: 90, loud: 140 },
    blunder: { name: 'Blunderbuss', shots: 6, spread: 0.32, ammo: 2, wait: 0.8, speed: 230, range: 120, kick: 130, loud: 170 },
    rattle: { name: 'Rattle Gun', shots: 1, spread: 0.1, ammo: 40, wait: 0.07, speed: 280, range: 320, kick: 70, loud: 180 },
  };
  BL.GUN_IDS = ['pistol', 'blunder', 'rattle'];
  BL.BULLET = { r: 1.5, back: 1.35 }; // back: a parried bullet flies this much faster
  BL.PICK = 14;                       // how near a dropped gun (or a cork vest) must be to pick it up

  // the Brine Gang. hp: hits to drop them (a cutlass swing or a bullet is 1); speed; see: how far they see; cone: half their
  // view (radians); react: their reaction time (seconds, from, to); aim: how long the sight line shows before they fire;
  // miss: aim error (radians) that grows with distance; keep: the distance they like; gun: what they carry and drop
  BL.FOES = {
    pistoleer: { name: 'Pistoleer', hp: 1, speed: 46, see: 190, cone: 1.2, react: [0.3, 0.6], aim: 0.55, miss: 0.06, keep: 90, gun: 'pistol', reload: 1.3 },
    blunder: { name: 'Blunderbuss Bess', hp: 1, speed: 52, see: 150, cone: 1.2, react: [0.3, 0.55], aim: 0.5, miss: 0.05, keep: 45, gun: 'blunder', reload: 1.6 },
    rattler: { name: 'Rattler', hp: 2, speed: 30, see: 210, cone: 1.0, react: [0.35, 0.65], aim: 0.8, miss: 0.09, keep: 120, gun: 'rattle', burst: 14, reload: 1.8 },
    hatch: { name: 'Hatchman', hp: 2, speed: 40, turn: 2.4, see: 170, cone: 1.2, react: [0.25, 0.5], aim: 0.45, miss: 0, keep: 0, gun: null, shield: 1.05, hook: { reach: 16, wind: 0.42, wait: 0.9 } },
    cutthroat: { name: 'Cutthroat', hp: 1, speed: 78, see: 170, cone: 1.4, react: [0.2, 0.45], aim: 0.35, miss: 0, keep: 0, gun: null, hook: { reach: 13, wind: 0.32, wait: 0.7 } },
  };
  BL.FOE_IDS = ['pistoleer', 'blunder', 'rattler', 'hatch', 'cutthroat'];
  BL.FOE_R = 4.5;
  BL.HEAR = 1;          // how far a shot or a clang is heard = the gun's loud x this
  BL.FORGET = 3.5;      // seconds a pirate keeps chasing where it last saw you

  // bodies: seven points (head, chest, hips, two hands, two feet) on sticks. Alive, they hold a pose; down, they flop.
  BL.BODY = { drag: 0.9, floor: 6.5, bounce: 0.3, loosen: 0.5 };

  // tides: tries in a level. Down with tides left and you are back at the last bell you rang, with the pirates you dropped
  // still down. Out of tides and the level starts over.
  BL.TIDES = 3;
  BL.VEST = 1;          // a cork vest takes this many hits
  BL.PAR = { secs: 1 }; // (a level's par time is in levels.js)
  // doubloons for a level: a base, more for every tide left, more for beating its par time
  BL.PAY = { level: 20, tide: 10, par: 15 };

  // the harbour's tune: a rolling shanty
  BL.TUNE = { bpm: 132, lead: { type: 'square', vol: 0.05, filter: 2200 }, bass: { type: 'triangle', vol: 0.15 }, style: 'arp',
    chords: [['D3', 'A3', 'D4', 'F4'], ['C3', 'G3', 'C4', 'E4'], ['A#2', 'F3', 'A#3', 'D4'], ['A2', 'E3', 'A3', 'C#4']] };
})(globalThis);
