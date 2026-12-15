/* Moonblade (K8-H) - the rules of a duel: two fighters, rounds, moves, blocks, throws, Shadow Arts, the computer fighter and
   the save. No drawing and no page: it runs on its own in the checks (tools/k8h-moonblade-test.mjs). Randomness comes only from the
   match's own seed. */
(function (root) {
  'use strict';
  const MB = root.MB, F_ = MB.FIGHT;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  MB.rng = function (seed) { let s = seed | 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  MB.NONE = { roll: false, flip: false, left: false, right: false, up: false, upH: false, down: false, punch: false, kick: false, weapon: false, throw: false, art: false, mash: 0 }; // up: a jump press, upH: Up held (K8-U); mash: buttons pressed anew this step (K10-I: gets you out of a grab)

  /* ---------- moves ---------- */
  MB.artOf = (weapon, own) => own || (MB.WEAPONS[weapon] ? MB.WEAPONS[weapon].art : 'dash');
  const moveRaw = function (F, name) {
    const W = MB.WEAPONS[F.weapon];
    if (name === 'slash') {
      if (!W) return Object.assign({ name }, MB.MOVES.punch, { dmg: 5, reach: 22, hit: 'mid' });
      return { name, start: W.start, act: W.act, rec: W.rec, dmg: W.dmg, reach: W.reach, hit: 'mid', push: 2, stun: 16, ki: 9, chip: W.chip, weapon: true, pose: W.pose };
    }
    const WM = MB.WMOVES[name];
    if (WM) { // (K8-U) a weapon's own move, made from its slash
      const b = moveRaw(F, 'slash'), o = Object.assign({}, b, { name, pose: undefined, start: b.start + (WM.start || 0), act: b.act + (WM.act || 0), rec: b.rec + (WM.rec || 0), dmg: Math.round(b.dmg * (WM.dmg || 1)) }, WM.abs || {}, WM.set || {});
      return o;
    }
    if (name === 'art') return Object.assign({ name, kind: F.art, ki: 0 }, MB.ARTS[F.art]);
    if (name === 'toss') return Object.assign({ name }, MB.MOVES.toss, { proj: (MB.RANGED[F.ranged] || MB.RANGED.star).proj }); // (K9-O) what you throw
    return Object.assign({ name }, MB.MOVES[name]);
  };
  // (K9-C) the tempo: every move winds up and recovers MB.TEMPO times as long as its numbers say (its striking frames stay
  // the same), so blows are heavier and easier to read. 1 / 1 = the old speed.
  MB.move = function (F, name) {
    const m = moveRaw(F, name), T0 = MB.TEMPO, T = T0 && T0.kick && !m.air && !m.proj && name !== 'art' && MB.movePose(m).part === 'leg' ? T0.kick : T0; // (K10-C) kicks on the ground are quicker
    if (T && (T.start !== 1 || T.rec !== 1)) { m.start = Math.max(1, Math.round(m.start * T.start)); m.rec = Math.max(1, Math.round(m.rec * T.rec)); }
    return m;
  };
  // (K8-U) which move a button makes with a direction: dir is n, f, b, u, d or a (see MB.DIRMOVES)
  MB.moveFor = function (F, button, dir) {
    if (dir && dir.length === 2) { const own = MB.moveFor(F, button, dir + '!'); if (own) return own; return MB.moveFor(F, button, dir[0]); } // (K9-V) a diagonal with no move of its own: its up / down part
    const exact = dir && dir.endsWith('!'), d = exact ? dir.slice(0, -1) : dir;
    if (button === 'weapon' && d && d[0] === 'a') return null; // (K9-J) no weapon moves in a jump (K10-I: the button does the jump attack)
    if (button !== 'weapon') return MB.DIRMOVES[button][d] || (exact ? null : MB.DIRMOVES[button].n);
    const W = MB.WEAPONS[F.weapon];
    if (!W) return exact ? (d === 'db' ? MB.DIRMOVES.punch.db || null : null) : d === 'f' ? 'chop' : d === 'b' ? 'backfist' : 'slash'; // bare hands
    return (W.moves && W.moves[d]) || MB.DIRMOVES.weapon[d] || (exact ? null : 'slash');
  };
  // (K9-J) the second blow of a move: { button: move } or null. Toward + punch or weapon, then the same button: the weapon's special.
  MB.followOf = function (F, mv) {
    if (!mv || mv.air) return null;
    if (mv.dir === 'f' && !mv.follow && (mv.btn === 'weapon' || mv.btn === 'punch')) return { [mv.btn]: (MB.WEAPONS[F.weapon] || {}).special || MB.BARE_SPECIAL };
    return MB.FOLLOW[mv.name] || null;
  };
  // (K10-R) the long attack of the weapon in hand (null: none, bare hands), and how far it gets with the ground it covers
  MB.longOf = (F) => MB.LONG[F.weapon] || null;
  MB.longRange = function (F) { const n = MB.longOf(F); if (!n) return 0; const m = MB.move(F, n); return MB.moveReach(F, n) + m.step * (m.start + m.act * 0.5); };
  MB.reachOf = (F) => MB.moveReach(F, 'slash'); // (K8-T) from the drawn blade, not a number

  /* ---------- (K8-T) the body: ONE skeleton for the drawing (art.js) and for the hits (here) ----------
     A pose is a set of angles (degrees; 0 = forward, -90 = up, before the fighter's facing is applied). MB.rig turns a pose into
     points of the 320 x 180 picture; art.js draws its limbs and blades on exactly those points, and melee() and shots() test the
     same lines, so a hit lands where the blade or the foot is drawn on that frame. Poses come from frame counters (M.f, F.mvT),
     never the clock, so the checks see what the player sees. */
  const deg = (a) => a * Math.PI / 180;
  MB.LIMB = { torso: 17, neck: 7, ua: 10, fa: 10, th: 12, sh: 13, toe: 4 };
  // how thick each drawn part is (the radius art.js draws it with), and so how fat its hit line is
  MB.THICK = { head: 5, torso: 3, th: 2, sh: 1.5, toe: 1, ua: 1.5, fa: 1.5, fist: 1, blade: 1 };
  MB.SWING = 2;     // (K9-J: weapons 3, so the arc of a swing is seen) a swing goes from its wind-up to its full reach over this many active frames (and every one between is tested)
  MB.SPIN = 24;     // degrees a frame that a spinning weapon turns
  MB.CHAIN = 26;    // the Chain Sickle's chain while it swings (the Reel In chain reaches the enemy instead)
  const POSE = MB.POSE = {
    guard:   { wr: 0 /* (K10-Q) the wrist: how far the weapon is turned from the line of the forearm (MB.GRIP) */, torso: -86, neck: 0, bua: 110, bfa: -40, fua: 60, ffa: -50, bth: 110, bsh: 95, fth: 70, fsh: 95 },
    jump:    { torso: -80, neck: 0, bua: 150, bfa: 100, fua: -10, ffa: -50, bth: 150, bsh: 70, fth: 30, fsh: 110 },
    // (K9-J) a jump has its own body on the way up, at the top and on the way down (MB.poseAt blends them by how fast it rises or falls)
    rising:  { torso: -84, neck: -6, bua: 100, bfa: 60, fua: -60, ffa: -80, bth: 118, bsh: 128, fth: 60, fsh: 118 },
    peak:    { torso: -76, neck: 4, bua: 160, bfa: 110, fua: -10, ffa: -50, bth: 40, bsh: 140, fth: 0, fsh: 110 },
    falling: { torso: -80, neck: 6, bua: 190, bfa: 230, fua: -20, ffa: -60, bth: 112, bsh: 96, fth: 62, fsh: 88 },
    // (K9-J) a held crouch goes low enough that high blows really pass over the head
    duck:    { torso: -48, neck: 8, bua: 120, bfa: -30, fua: 40, ffa: -60, bth: 168, bsh: 55, fth: 4, fsh: 90 },
    dblock:  { torso: -56, neck: 0, bua: -10, bfa: -80, fua: -20, ffa: -85, bth: 168, bsh: 55, fth: 4, fsh: 90 },
    crouch:  { torso: -68, neck: 8, bua: 120, bfa: -30, fua: 40, ffa: -60, bth: 160, bsh: 72, fth: 15, fsh: 95 },
    block:   { torso: -96, neck: -6, bua: -10, bfa: -100, fua: -30, ffa: -95, bth: 112, bsh: 95, fth: 70, fsh: 95 },
    cblock:  { torso: -76, neck: 0, bua: -10, bfa: -100, fua: -30, ffa: -95, bth: 160, bsh: 72, fth: 15, fsh: 95 },
    hurt:    { torso: -114, neck: -16, bua: 150, bfa: 100, fua: 30, ffa: -70, bth: 115, bsh: 90, fth: 75, fsh: 100 },
    fall:    { torso: -150, neck: -10, bua: 170, bfa: 120, fua: 120, ffa: 60, bth: 60, bsh: 40, fth: 30, fsh: 20 },
    down:    { torso: 180, neck: 0, bua: 150, bfa: 170, fua: 170, ffa: 180, bth: 8, bsh: 4, fth: -4, fsh: 2 },
    win:     { torso: -90, neck: 0, bua: 120, bfa: 60, fua: -80, ffa: -95, bth: 100, bsh: 90, fth: 80, fsh: 90 },
    tuck:    { torso: -50, neck: 50, bua: 40, bfa: 120, fua: 20, ffa: 110, bth: -60, bsh: 110, fth: -30, fsh: 120 }, // (K8-Z) a ball, for rolls and flips
    hurtHead: { torso: -126, neck: -34, bua: 160, bfa: 120, fua: 20, ffa: -60, bth: 118, bsh: 88, fth: 72, fsh: 100 }, // (K9-H) the head snaps back
    hurtLow:  { torso: -72, neck: 20, bua: 100, bfa: 60, fua: 60, ffa: 20, bth: 120, bsh: 100, fth: 66, fsh: 100 },    // (K9-H) doubled over
    ko:      { torso: -100, neck: 24, bua: 95, bfa: 90, fua: 85, ffa: 90, bth: 98, bsh: 92, fth: 82, fsh: 88 },
    hurtOver: { torso: -64, neck: 28, bua: 105, bfa: 82, fua: 76, ffa: 52, bth: 122, bsh: 100, fth: 64, fsh: 102 },   // (K10-G) driven down by a blow from above
    // (K10-G) a knocked-down body in the air. Blown off its feet, by where the blow landed ...
    fallMid:  { torso: -78, neck: 18, bua: 35, bfa: 25, fua: 20, ffa: 10, bth: 55, bsh: 75, fth: 40, fsh: 60 },        // folded round the blow: hips back, arms and legs trailing
    fallHead: { torso: -125, neck: -38, bua: -95, bfa: -120, fua: -110, ffa: -130, bth: 105, bsh: 100, fth: 75, fsh: 95 }, // the head snaps back, the arms fly up
    fallLow:  { torso: -100, neck: 10, bua: 160, bfa: -170, fua: -30, ffa: -60, bth: 30, bsh: 25, fth: 10, fsh: 0 },   // the legs are swept out in front
    // ... on its back at the top, arms and legs trailing; then the shoulders touch first, with the limbs still up
    fallTop:  { torso: -164, neck: -8, bua: -65, bfa: -45, fua: -50, ffa: -30, bth: -32, bsh: 12, fth: -54, fsh: -14 },
    fallHit:  { torso: 171, neck: -14, bua: -100, bfa: -80, fua: -82, ffa: -60, bth: -50, bsh: -18, fth: -72, fsh: -42 },
    // (K10-G) getting up: sit up with the knees drawn in and a hand on the floor behind, come forward onto one knee, push up
    riseSit:   { torso: -140, neck: 16, bua: 125, bfa: 100, fua: 40, ffa: 10, bth: -38, bsh: 62, fth: -52, fsh: 58 },
    // (K10-I) the grab: the one who holds (hands closed on the chest, then both arms over the head, then down into the floor), the one who is
    // held (on the toes, hands on those arms), and lifted (arms and legs hanging in the air)
    hold:     { torso: -74, neck: 4, fua: 14, ffa: -14, bua: 22, bfa: -8, bth: 132, bsh: 116, fth: 54, fsh: 100 },
    heaveUp:  { torso: -98, neck: -8, fua: -70, ffa: -96, bua: -104, bfa: -82, bth: 124, bsh: 94, fth: 46, fsh: 100 },
    heaveDown: { torso: -42, neck: 12, fua: 44, ffa: 56, bua: 52, bfa: 62, bth: 148, bsh: 128, fth: 34, fsh: 100 },
    held:     { torso: -98, neck: -16, fua: 20, ffa: -34, bua: 40, bfa: -26, bth: 98, bsh: 104, fth: 80, fsh: 106 },
    lifted:   { torso: -84, neck: -18, fua: -40, ffa: -66, bua: -74, bfa: -110, bth: 84, bsh: 122, fth: 50, fsh: 96 },
    // (K10-I) the wall kick: both feet flat on the wall, knees bent, looking back over the shoulder at the room
    wallrun:  { torso: -52, neck: -10, fua: 10, ffa: -30, bua: 60, bfa: 10, bth: 130, bsh: 196, fth: 96, fsh: 190 },
    riseKneel: { torso: -64, neck: 12, bua: 110, bfa: 70, fua: 70, ffa: 85, bth: 105, bsh: 170, fth: -15, fsh: 88 },
  };
  for (const k in POSE) if (POSE[k].wr === undefined) POSE[k].wr = 0; // (K10-Q) every pose has the wrist, straight unless a move turns it
  const lunge = { bth: 140, bsh: 145, fth: 45, fsh: 95 };
  // (K10-Q) the long, low lunge of the Down attacks: the back leg straight, the front knee deep
  const low = { bth: 152, bsh: 138, fth: 22, fsh: 76 };
  const reachy = { bth: 154, bsh: 158, fth: 32, fsh: 95 }; // (K10-R) the long attacks' lunge
  // a move: [wind-up, full reach]. part: what hits (arm, leg or weapon). base: the stance it starts from. hip: hip height.
  const MP = MB.MOVE_POSE = {
    punch:   { part: 'arm', pair: [{ torso: -84, fua: 4, ffa: -70 }, { torso: -78, fua: 0, ffa: 0, bua: 130, bfa: 70 }] },
    kick:    { part: 'leg', pair: [{ fth: 20, fsh: 120, torso: -96 }, { torso: -112, fth: -4, fsh: -4, bth: 98, bsh: 92, bua: 160, bfa: 120 }] },
    sweep:   { part: 'leg', base: 'crouch', hip: -16, pair: [{ torso: -68, bth: 160, bsh: 72, fth: 15, fsh: 95 }, { torso: -58, neck: 10, bua: 170, bfa: 150, fua: 30, ffa: 10, bth: 160, bsh: 100, fth: 5, fsh: 5 }] },
    // (K10-I) the two jump attacks: a flying side kick with the whole body behind it, and a kick straight up that comes back down as a heel
    airside: { part: 'leg', base: 'jump', pair: [{ torso: -90, fth: -20, fsh: 130, bth: 40, bsh: 150 }, { torso: -142, neck: 30, fth: 38, fsh: 36, bth: 50, bsh: 150, bua: 190, bfa: 160, fua: -60, ffa: -20 }] },
    airup:   { part: 'leg', base: 'jump', pair: [{ torso: -78, fth: 40, fsh: 150, bth: 70, bsh: 130, fua: 60, ffa: 20, bua: 120, bfa: 80 }, { torso: -118, neck: 12, fth: -58, fsh: -62, bth: 62, bsh: 138, bua: 165, bfa: 130, fua: 110, ffa: 70 }], then: [{ torso: -104, neck: 8, fth: -50, fsh: -44, bth: 66, bsh: 140, bua: 160, bfa: 120, fua: 60, ffa: 10 }, { torso: -84, neck: 8, fth: 34, fsh: 38, bth: 80, bsh: 146, bua: 170, bfa: 140, fua: 20, ffa: -30 }] },
    // (K9-J) on the ground
    // (K10-I) turns: full turns of the body about its own upright line (MB.rig's yaw: what points at you looks short, what points sideways full length).
    // The first pose is the body in the turn, the second where it comes out. lag: the arm drags behind the body.
    backfist: { part: 'arm', turns: 1, pair: [{ torso: -86, fua: 14, ffa: 4, bua: 170, bfa: 130, bth: 112, bsh: 100, fth: 70, fsh: 98 }, Object.assign({ torso: -76, neck: 4, fua: -8, ffa: -2, bua: 168, bfa: 150 }, lunge)] },
    lowhook:  { part: 'arm', base: 'crouch', hip: -16, pair: [{ torso: -64, fua: 130, ffa: 90, bth: 160, bsh: 72, fth: 15, fsh: 95 }, Object.assign({ torso: -40, neck: 12, fua: 20, ffa: 6, bua: 176, bfa: 140 }, low)] },
    twinpalm: { part: 'arm', two: true, pair: [{ torso: -92, fua: 110, ffa: 10, bua: 120, bfa: 0 }, { torso: -66, neck: 6, fua: -4, ffa: -4, bua: 8, bfa: 4, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    kick2:    { part: 'leg', whirl: true, pair: [{ torso: -92, fth: 10, fsh: 140 }, { torso: -122, neck: 10, fth: -22, fsh: -18, bth: 98, bsh: 92, bua: 170, bfa: 130 }] },
    backkick: { part: 'leg', turns: 1, pair: [{ torso: -92, fth: 24, fsh: 118, bth: 96, bsh: 92, bua: 120, bfa: 40, fua: 60, ffa: -20 }, { torso: -140, neck: 30, fth: -4, fsh: -2, bth: 94, bsh: 90, bua: 190, bfa: 220, fua: 140, ffa: 100 }] },
    lowkick:  { part: 'leg', pair: [{ torso: -90, fth: 50, fsh: 140 }, { torso: -106, neck: 6, fth: 31, fsh: 24, bth: 114, bsh: 104, bua: 150, bfa: 100 }] },
    // (K10-R) the Side Kick: the knee high, then the leg and the body one long line
    sidethrust: { part: 'leg', pair: [{ torso: -112, neck: 8, fth: -34, fsh: 96, bth: 100, bsh: 94, bua: 120, bfa: 30, fua: 70, ffa: -30 }, { torso: -146, neck: 34, fth: -6, fsh: -4, bth: 84, bsh: 84, bua: 196, bfa: 214, fua: 150, ffa: 120 }] },
    // (K10-R) the long attacks, one a weapon: coiled far back, then the whole body behind the point (reachy: the deepest lunge there is)
    moonrush:  { part: 'weapon', pair: [{ torso: -104, neck: -4, fua: 158, ffa: 10, bua: 60, bfa: -10, bth: 128, bsh: 102, fth: 44, fsh: 104 }, Object.assign({ torso: -50, neck: 16, fua: -2, ffa: 2, bua: 196, bfa: 186 }, reachy)] },
    mantis:    { part: 'weapon', hop: 9, pair: [{ torso: -104, neck: -6, fua: -98, ffa: -150, bua: -84, bfa: -140, bth: 120, bsh: 130, fth: 20, fsh: 124 }, Object.assign({ torso: -52, neck: 12, fua: 0, ffa: 12, bua: 10, bfa: 24 }, reachy)] },
    polestar:  { part: 'weapon', pair: [{ torso: -102, neck: -4, fua: 156, ffa: -6, bua: 128, bfa: -8, bth: 130, bsh: 104, fth: 42, fsh: 104 }, Object.assign({ torso: -50, neck: 16, fua: -4, ffa: 0, bua: 12, bfa: 0 }, reachy)] },
    windblade: { part: 'weapon', whirl: true, pair: [{ torso: -92, fua: 140, ffa: 176, bua: 30, bfa: -30 }, Object.assign({ torso: -50, neck: 14, fua: -6, ffa: -2, bua: 198, bfa: 206 }, reachy)] },
    comet:     { part: 'weapon', pair: [{ torso: -106, neck: -4, fua: -136, ffa: -206, bua: 30, bfa: -20, bth: 126, bsh: 102, fth: 46, fsh: 104 }, Object.assign({ torso: -56, neck: 12, fua: 4, ffa: 2, bua: 176, bfa: 160 }, reachy)] },
    meteor:    { part: 'weapon', hop: 7, pair: [{ torso: -106, neck: -4, fua: 154, ffa: 14, bua: 20, bfa: -60, bth: 126, bsh: 128, fth: 30, fsh: 118 }, Object.assign({ torso: -46, neck: 18, fua: -8, ffa: -2, bua: 190, bfa: 170 }, reachy)] },
    longsnap:  { part: 'weapon', pair: [{ torso: -102, neck: -4, fua: 140, ffa: 204, bua: 30, bfa: -40, bth: 126, bsh: 102, fth: 44, fsh: 104 }, Object.assign({ torso: -50, neck: 14, fua: -2, ffa: 2, bua: 190, bfa: 180 }, reachy)] },
    skylance:  { part: 'weapon', pair: [{ torso: -110, neck: -2, fua: 164, ffa: -8, bua: 34, bfa: -24, bth: 130, bsh: 104, fth: 40, fsh: 104 }, Object.assign({ torso: -46, neck: 18, fua: -4, ffa: 1, bua: 202, bfa: 196 }, reachy)] },
    avalanche: { part: 'weapon', pair: [{ torso: -100, neck: 2, fua: 144, ffa: 168, bua: 120, bfa: 150, bth: 132, bsh: 106, fth: 40, fsh: 104 }, Object.assign({ torso: -48, neck: 16, fua: 4, ffa: 14, bua: 16, bfa: 16 }, reachy)] },
    // the basic strike of each weapon (the Katana's is slash)
    kamaslash: { part: 'weapon', pair: [{ torso: -94, fua: -100, ffa: -150, bua: -70, bfa: -120 }, { torso: -70, neck: 4, fua: 4, ffa: 20, bua: 10, bfa: 34, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    boswing:  { part: 'weapon', pair: [{ torso: -98, fua: -120, ffa: -165, bua: -90, bfa: -150 }, { torso: -74, neck: 4, fua: 6, ffa: 8, bua: 36, bfa: 4, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    fansnap:  { part: 'weapon', pair: [{ torso: -80, fua: 100, ffa: 190 }, { torso: -82, neck: 2, fua: 0, ffa: 6, bua: 160, bfa: 130, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    chainlash: { part: 'weapon', pair: [{ torso: -96, fua: -130, ffa: -200 }, { torso: -76, neck: 4, fua: 12, ffa: 10, bua: 150, bfa: 110, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    lowstab:  { part: 'weapon', base: 'crouch', hip: -16, pair: [{ torso: -74, fua: 140, ffa: 40, bth: 160, bsh: 72, fth: 15, fsh: 95 }, Object.assign({ torso: -44, neck: 14, fua: 22, ffa: 13, bua: 164, bfa: 140 }, low)] },
    sweepcut: { part: 'weapon', base: 'crouch', hip: -14, whirl: true, pair: [{ torso: -70, fua: 150, ffa: 190, bth: 165, bsh: 60, fth: 8, fsh: 92 }, { torso: -44, neck: 8, fua: 38, ffa: 14, bua: 180, bfa: 160, bth: 165, bsh: 60, fth: 6, fsh: 90 }] },
    // the specials (then: a second strike inside the same move, half way through: its wind-up and its reach)
    reaper:   { part: 'weapon', pair: [{ torso: -92, fua: -90, ffa: -140, bua: 110, bfa: 60 }, { torso: -66, neck: 6, fua: 6, ffa: 26, bua: 130, bfa: 90, bth: 140, bsh: 145, fth: 45, fsh: 95 }], then: [{ torso: -84, fua: 80, ffa: 50, bua: -60, bfa: -110, bth: 140, bsh: 145, fth: 45, fsh: 95 }, { torso: -58, neck: 8, fua: 120, ffa: 80, bua: 2, bfa: 24, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    typhoon:  { part: 'weapon', pair: [{ torso: -90, fua: -40, ffa: -80, bua: -20, bfa: -60 }, { torso: -84, fua: 0, ffa: 0, bua: 20, bfa: -10, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    galeburst: { part: 'weapon', whirl: true, pair: [{ torso: -86, fua: 130, ffa: 180 }, { torso: -66, neck: 6, fua: -4, ffa: 0, bua: 180, bfa: 170, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    serpent:  { part: 'weapon', pair: [{ torso: -98, fua: -110, ffa: -170 }, { torso: -72, neck: 4, fua: 0, ffa: 2, bua: 150, bfa: 110, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    slash:   { part: 'weapon', pair: [{ torso: -96, fua: -110, ffa: -150 }, Object.assign({ torso: -72, neck: 6, fua: 10, ffa: 24, bua: 160, bfa: 130 }, lunge)] },
    chop:    { part: 'weapon', pair: [{ torso: -100, fua: -120, ffa: -172 }, Object.assign({ torso: -64, neck: 8, fua: 40, ffa: 72, bua: 160, bfa: 140 }, lunge)] },
    toss:    { part: 'arm', pair: [{ fua: 170, ffa: 150, torso: -92 }, { torso: -78, fua: -4, ffa: -4, bua: 170, bfa: 150, bth: 125, bsh: 110, fth: 60, fsh: 100 }] },
    wave:    { part: 'weapon', pair: [{ torso: -100, fua: -120, ffa: -172 }, Object.assign({ torso: -62, neck: 8, fua: 40, ffa: 60, bua: 170, bfa: 150 }, lunge)] },
    dash:    { part: 'weapon', pair: [{ torso: -90, fua: -100, ffa: -140 }, Object.assign({ torso: -58, neck: 10, fua: 0, ffa: 10, bua: 170, bfa: 160 }, lunge)] },
    spin:    { part: 'weapon', pair: [{ torso: -90, fua: -60, ffa: -60 }, { torso: -90, fua: 0, ffa: 0, bua: 180, bfa: 180 }] },
    gust:    { part: 'weapon', pair: [{ torso: -96, fua: 160, ffa: 120 }, Object.assign({ torso: -76, fua: -16, ffa: -20, bua: 160, bfa: 130 }, lunge)] },
    pull:    { part: 'weapon', pair: [{ torso: -92, fua: -80, ffa: -120 }, { torso: -100, fua: -6, ffa: 0, bua: 140, bfa: 100, bth: 125, bsh: 110, fth: 60, fsh: 100 }] },
    // (K8-Z) the throw: both hands reach in, then heave up and over
    throw:    { part: 'arm', pair: [{ torso: -80, fua: 20, ffa: -4, bua: 30, bfa: 0 }, { torso: -104, neck: -10, fua: -70, ffa: -120, bua: -60, bfa: -110, bth: 120, bsh: 100, fth: 60, fsh: 96 }] },
    // (K8-U) moves by direction. Unarmed:
    lunge:    { part: 'arm', pair: [{ torso: -84, fua: 60, ffa: 20 }, Object.assign({ torso: -70, neck: 6, fua: -6, ffa: -6, bua: 150, bfa: 110 }, lunge)] },
    palm:     { part: 'arm', pair: [{ torso: -80, fua: 70, ffa: 60 }, Object.assign({ torso: -70, neck: -4, fua: -22, ffa: -50, bua: 146, bfa: 110 }, lunge)] },
    lowjab:   { part: 'arm', base: 'crouch', hip: -16, pair: [{ fua: 30, ffa: 0 }, Object.assign({ torso: -44, neck: 12, fua: 18, ffa: 12, bua: 160, bfa: 120 }, low)] },
    elbow:    { part: 'arm', turns: 1, pair: [{ torso: -88, fua: 30, ffa: -130, bua: 130, bfa: 30, bth: 108, bsh: 98, fth: 64, fsh: 98 }, Object.assign({ torso: -66, neck: 6, fua: 4, ffa: -150, bua: 150, bfa: 90 }, lunge)] },
    sidekick: { part: 'leg', pair: [{ fth: 0, fsh: 150, torso: -100 }, { torso: -120, neck: 10, fth: -12, fsh: -10, bth: 100, bsh: 92, bua: 170, bfa: 130 }] },
    highkick: { part: 'leg', hop: 14, whirl: true, pair: [{ fth: 30, fsh: 120, torso: -100 }, { torso: -124, neck: 14, fth: -27, fsh: -32, bth: 104, bsh: 98, bua: 170, bfa: 140 }] },
    heel:     { part: 'leg', whirl: true, pair: [{ torso: -70, fth: 120, fsh: 150, bua: 60, bfa: 20 }, { torso: -118, neck: 8, fth: -28, fsh: -34, bth: 102, bsh: 94, bua: 160, bfa: 120 }] },
    // (K9-V) hop: px the body rises (a little jump inside the move: low blows pass under). whirl: turns its back in the wind-up. flip: somersaults away after
    leapkick: { part: 'leg', hop: 16, pair: [{ torso: -96, fth: 10, fsh: 130, bth: 140, bsh: 60 }, { torso: -112, neck: 8, fth: -10, fsh: -10, bth: 130, bsh: 70, bua: 160, bfa: 120 }] },
    axekick:  { part: 'leg', turns: 1, pair: [{ torso: -84, fth: -100, fsh: -100, bua: 140, bfa: 100 }, { torso: -100, neck: 10, fth: -16, fsh: 12, bth: 100, bsh: 92, bua: 160, bfa: 120 }] },
    stepspin: { part: 'leg', whirl: true, pair: [{ torso: -96, fth: 20, fsh: 140 }, { torso: -118, neck: 10, fth: -20, fsh: -22, bth: 100, bsh: 92, bua: 170, bfa: 130 }] },
    mule:     { part: 'leg', turns: 1, base: 'crouch', hip: -16, pair: [{ torso: -70, fth: 20, fsh: 110, bth: 150, bsh: 80 }, { torso: -50, neck: 10, fth: 4, fsh: 4, bth: 160, bsh: 72, bua: 150, bfa: 110, fua: 40, ffa: 20 }] },
    twinjump: { part: 'leg', hop: 18, whirl: true, pair: [{ fth: 30, fsh: 120, torso: -100 }, { torso: -128, neck: 14, fth: -48, fsh: -56, bth: 150, bsh: 70, bua: 170, bfa: 140 }] },
    flipkick: { part: 'leg', hop: 14, flip: true, pair: [{ torso: -80, fth: 40, fsh: 120 }, { torso: -140, neck: 20, fth: -70, fsh: -80, bth: 110, bsh: 90, bua: 170, bfa: 150 }] },
    sweep2:   { part: 'leg', base: 'crouch', hip: -16, whirl: true, pair: [{ torso: -68, bth: 160, bsh: 72, fth: 15, fsh: 95 }, { torso: -58, neck: 10, bua: 170, bfa: 150, fua: 30, ffa: 10, bth: 160, bsh: 100, fth: 5, fsh: 5 }] },
    earthdrop: { part: 'leg', hip: -14, pair: [{ torso: -100, fth: -90, fsh: -80 }, { torso: -40, neck: 20, fth: 10, fsh: 20, bth: 150, bsh: 120, bua: 170, bfa: 170 }] },
    // (K10-I) the weapons' own spins (Away + weapon)
    moonwheel: { part: 'weapon', turns: 1, pair: [{ torso: -82, neck: 4, fua: 40, ffa: 34, bua: 150, bfa: 110, bth: 122, bsh: 112, fth: 62, fsh: 98 }, Object.assign({ torso: -74, neck: 4, fua: -8, ffa: -6, bua: 168, bfa: 150 }, lunge)] },
    twincyclone: { part: 'weapon', turns: 2, hop: 5, pair: [{ torso: -90, fua: 0, ffa: 2, bua: 180, bfa: 178, bth: 94, bsh: 90, fth: 40, fsh: 130 }, Object.assign({ torso: -74, neck: 4, fua: 0, ffa: 6, bua: 30, bfa: 20 }, lunge)] },
    riverwheel: { part: 'weapon', turns: 1, pair: [{ torso: -86, fua: 26, ffa: 6, bua: 60, bfa: 4, bth: 124, bsh: 112, fth: 58, fsh: 100 }, Object.assign({ torso: -72, neck: 4, fua: -2, ffa: -2, bua: 34, bfa: 4 }, lunge)] },
    petaldance: { part: 'weapon', turns: 2, hop: 6, pair: [{ torso: -96, neck: -4, fua: -28, ffa: -12, bua: 200, bfa: 214, bth: 92, bsh: 90, fth: 6, fsh: 112 }, { torso: -84, neck: 2, fua: -10, ffa: 0, bua: 186, bfa: 196, bth: 128, bsh: 120, fth: 50, fsh: 96 }] },
    chaincircle: { part: 'weapon', turns: 1, pair: [{ torso: -92, neck: -4, fua: -50, ffa: -24, bua: 140, bfa: 60, bth: 112, bsh: 98, fth: 66, fsh: 96 }, { torso: -80, neck: 2, fua: -4, ffa: 4, bua: 150, bfa: 100, bth: 130, bsh: 118, fth: 54, fsh: 98 }] },
    tornado:  { part: 'weapon', turns: 2, hop: 7, pair: [{ torso: -88, fua: 0, ffa: 0, bua: 180, bfa: 180, bth: 96, bsh: 92, fth: 30, fsh: 124 }, Object.assign({ torso: -66, neck: 6, fua: -6, ffa: -2, bua: 150, bfa: 100 }, lunge)] },
    windmill: { part: 'weapon', turns: 2, pair: [{ torso: -90, neck: 2, fua: -24, ffa: -6, bua: 170, bfa: 220, bth: 106, bsh: 96, fth: 60, fsh: 104 }, Object.assign({ torso: -74, neck: 4, fua: 4, ffa: 2, bua: 170, bfa: 200 }, lunge)] },
    dragoncircle: { part: 'weapon', turns: 1, hip: -19, pair: [{ torso: -66, neck: 6, fua: 34, ffa: 6, bua: 80, bfa: 10, bth: 146, bsh: 88, fth: 26, fsh: 98 }, { torso: -58, neck: 10, fua: -8, ffa: -6, bua: 40, bfa: 0, bth: 152, bsh: 124, fth: 28, fsh: 98 }] },
    millstone: { part: 'weapon', turns: 2, pair: [{ torso: -106, neck: 6, fua: 16, ffa: 8, bua: 30, bfa: 8, bth: 108, bsh: 100, fth: 52, fsh: 104 }, Object.assign({ torso: -56, neck: 10, fua: 16, ffa: 14, bua: 30, bfa: 20 }, lunge)] },
    dummyswing: { part: 'dummy', turns: 1, pair: [{}, {}] },
    superslash: { part: 'weapon', pair: [{ torso: -104, fua: -130, ffa: -175 }, Object.assign({ torso: -60, neck: 10, fua: 50, ffa: 80, bua: 170, bfa: 150 }, lunge)] },
    // Katana
    crescent: { part: 'weapon', pair: [{ torso: -78, fua: 70, ffa: 130 }, Object.assign({ torso: -72, neck: -8, fua: -26, ffa: -46, bua: 160, bfa: 130 }, lunge)] },
    reedcut:  { part: 'weapon', base: 'crouch', hip: -16, pair: [{ torso: -80, fua: -100, ffa: -150 }, Object.assign({ torso: -44, neck: 14, fua: 22, ffa: 14, bua: 176, bfa: 160 }, low)] },
    // Twin Kama
    hookstep: { part: 'weapon', pair: [{ torso: -88, fua: -80, ffa: -120 }, Object.assign({ torso: -66, fua: 0, ffa: 10, bua: 160, bfa: 140 }, lunge)] },
    twinrise: { part: 'weapon', pair: [{ torso: -80, fua: 60, ffa: 100, bua: 70, bfa: 110 }, Object.assign({ torso: -68, neck: -8, fua: -26, ffa: -34, bua: -4, bfa: -44 }, lunge)] },
    ankle:    { part: 'weapon', base: 'crouch', hip: -16, pair: [{ fua: 20, ffa: -40 }, Object.assign({ torso: -42, neck: 14, fua: 30, ffa: 30, bua: 46, bfa: 44 }, low)] },
    // Bo Staff
    thrust:   { part: 'weapon', pair: [{ torso: -92, fua: 120, ffa: 10, bua: 150, bfa: 10 }, Object.assign({ torso: -74, fua: 0, ffa: 0, bua: 20, bfa: 0 }, lunge)] },
    vault:    { part: 'weapon', pair: [{ torso: -86, fua: -40, ffa: -60 }, Object.assign({ torso: -76, neck: -4, fua: -42, ffa: -26, bua: -58, bfa: -18 }, lunge)] },
    groundsweep: { part: 'weapon', base: 'crouch', hip: -16, pair: [{ torso: -80, fua: 150, ffa: 170 }, Object.assign({ torso: -42, neck: 14, fua: 28, ffa: 10, bua: 176, bfa: 166 }, low)] },
    // War Fan
    shove:    { part: 'weapon', pair: [{ torso: -90, fua: 100, ffa: 60 }, Object.assign({ torso: -72, fua: 0, ffa: 0, bua: 160, bfa: 130 }, lunge)] },
    updraft:  { part: 'weapon', pair: [{ torso: -80, fua: 60, ffa: 90 }, Object.assign({ torso: -70, neck: -8, fua: -24, ffa: -44, bua: 150, bfa: 120 }, lunge)] },
    floorfan: { part: 'weapon', base: 'crouch', hip: -16, pair: [{ fua: -30, ffa: -60 }, Object.assign({ torso: -42, neck: 14, fua: 26, ffa: 34, bua: 166, bfa: 140 }, low)] },
    // Chain Sickle
    longthrow: { part: 'weapon', pair: [{ torso: -90, fua: -80, ffa: -120 }, { torso: -80, fua: 10, ffa: 6, bua: 140, bfa: 100, bth: 125, bsh: 110, fth: 60, fsh: 100 }] },
    halo:     { part: 'weapon', pair: [{ torso: -88, fua: -60, ffa: -80 }, Object.assign({ torso: -76, neck: -6, fua: -40, ffa: -30, bua: 130, bfa: 90 }, lunge)] },
    snake:    { part: 'weapon', base: 'crouch', hip: -16, pair: [{ fua: -60, ffa: -100 }, Object.assign({ torso: -48, neck: 12, fua: 30, ffa: 11, bua: 160, bfa: 130 }, low)] },
    // (K9-K) Knuckles. flurry: a fist every so many frames, right and left in turn (alt: the left one)
    ironjab:  { part: 'weapon', pair: [{ torso: -94, fua: 120, ffa: 0, bua: 60, bfa: -60 }, { torso: -72, neck: 4, fua: -2, ffa: -2, bua: 110, bfa: -30, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    ironrush: { part: 'weapon', pair: [{ torso: -100, fua: 140, ffa: 10, bua: 40, bfa: -70 }, { torso: -58, neck: 10, fua: -6, ffa: -4, bua: 160, bfa: 120, bth: 150, bsh: 152, fth: 38, fsh: 95 }] },
    skybreak: { part: 'weapon', hop: 8, pair: [{ torso: -60, fua: 100, ffa: 70, bua: 60, bfa: -40, bth: 140, bsh: 80, fth: 30, fsh: 100 }, { torso: -72, neck: -10, fua: -36, ffa: -54, bua: 130, bfa: 60, bth: 128, bsh: 118, fth: 50, fsh: 92 }] },
    lowhammer: { part: 'weapon', base: 'crouch', hip: -16, pair: [{ torso: -84, fua: -60, ffa: -110, bua: -50, bfa: -100, bth: 160, bsh: 72, fth: 10, fsh: 92 }, Object.assign({ torso: -40, neck: 14, fua: 30, ffa: 26, bua: 40, bfa: 32 }, low)] },
    flurry:   { part: 'weapon', flurry: 5, pair: [{ torso: -92, fua: 120, ffa: 0, bua: 60, bfa: -60 }, { torso: -68, neck: 6, fua: -4, ffa: 0, bua: 120, bfa: -10, bth: 140, bsh: 145, fth: 45, fsh: 95 }], alt: { torso: -66, neck: 6, fua: 120, ffa: -10, bua: 2, bfa: -4, bth: 140, bsh: 145, fth: 45, fsh: 95 } },
    hundred:  { part: 'weapon', flurry: 4, pair: [{ torso: -94, fua: 130, ffa: 0, bua: 70, bfa: -60 }, { torso: -64, neck: 8, fua: -12, ffa: -4, bua: 125, bfa: 0, bth: 140, bsh: 145, fth: 45, fsh: 95 }], alt: { torso: -62, neck: 8, fua: 125, ffa: 0, bua: 12, bfa: 4, bth: 140, bsh: 145, fth: 45, fsh: 95 } },
    // Nunchucks
    nunswing: { part: 'weapon', pair: [{ torso: -98, fua: -120, ffa: -175 }, { torso: -74, neck: 4, fua: 6, ffa: 16, bua: 150, bfa: 110, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    snapchain: { part: 'weapon', pair: [{ torso: -88, fua: 130, ffa: 190, bua: 40, bfa: -40 }, { torso: -66, neck: 6, fua: -4, ffa: 0, bua: 160, bfa: 130, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    whirlup:  { part: 'weapon', pair: [{ torso: -80, fua: 40, ffa: 90 }, Object.assign({ torso: -74, neck: -8, fua: -46, ffa: -48, bua: 140, bfa: 100 }, lunge)] },
    lowwhip:  { part: 'weapon', base: 'crouch', hip: -16, pair: [{ torso: -72, fua: 130, ffa: 175, bth: 160, bsh: 72, fth: 10, fsh: 92 }, Object.assign({ torso: -42, neck: 14, fua: 24, ffa: 15, bua: 164, bfa: 140 }, low)] },
    dragontail: { part: 'weapon', pair: [{ torso: -92, fua: -60, ffa: -110, bua: 60, bfa: 0 }, { torso: -78, neck: 4, fua: 2, ffa: -2, bua: 170, bfa: 150, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    cyclone:  { part: 'weapon', pair: [{ torso: -96, fua: -90, ffa: -120, bua: 150, bfa: 120 }, { torso: -74, neck: 4, fua: -6, ffa: 2, bua: 180, bfa: 170, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    // Spear: the hand goes far back with the point up, then the whole arm drives it straight
    spearjab: { part: 'weapon', pair: [{ torso: -96, fua: 150, ffa: -30, bua: 100, bfa: -20 }, { torso: -74, neck: 4, fua: 2, ffa: 0, bua: 40, bfa: 4, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    farthrust: { part: 'weapon', pair: [{ torso: -104, fua: 162, ffa: -34, bua: 90, bfa: -30 }, { torso: -58, neck: 10, fua: -8, ffa: 2, bua: 170, bfa: 160, bth: 150, bsh: 152, fth: 38, fsh: 95 }] },
    skypierce: { part: 'weapon', pair: [{ torso: -78, fua: 120, ffa: -70, bua: 90, bfa: -40 }, Object.assign({ torso: -66, neck: -10, fua: -20, ffa: -34, bua: 130, bfa: 90 }, lunge)] },
    lowpierce: { part: 'weapon', base: 'crouch', hip: -16, pair: [{ torso: -76, fua: 150, ffa: -16, bth: 160, bsh: 72, fth: 10, fsh: 92 }, Object.assign({ torso: -42, neck: 14, fua: 20, ffa: 11, bua: 166, bfa: 140 }, low)] },
    dragonlunge: { part: 'weapon', pair: [{ torso: -108, fua: 168, ffa: -30, bua: 40, bfa: -30 }, { torso: -46, neck: 16, fua: -4, ffa: 2, bua: 200, bfa: 190, bth: 154, bsh: 158, fth: 32, fsh: 95 }] },
    pierce:   { part: 'weapon', pair: [{ torso: -108, fua: 168, ffa: -30, bua: 40, bfa: -30 }, { torso: -44, neck: 18, fua: -2, ffa: 0, bua: 10, bfa: 0, bth: 154, bsh: 158, fth: 32, fsh: 95 }] },
    // War Axe: both hands up, then the whole back
    axecut:   { part: 'weapon', pair: [{ torso: -106, fua: -125, ffa: -170, bua: -105, bfa: -160 }, { torso: -62, neck: 8, fua: 22, ffa: 38, bua: 40, bfa: 30, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    heavychop: { part: 'weapon', pair: [{ torso: -112, neck: -6, fua: -115, ffa: -178, bua: -100, bfa: -168 }, { torso: -54, neck: 12, fua: 40, ffa: 62, bua: 56, bfa: 52, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    upcleave: { part: 'weapon', pair: [{ torso: -58, fua: 90, ffa: 120, bua: 80, bfa: 100, bth: 140, bsh: 90, fth: 36, fsh: 98 }, Object.assign({ torso: -72, neck: -10, fua: -28, ffa: -42, bua: -8, bfa: -32 }, lunge)] },
    anklechop: { part: 'weapon', base: 'crouch', hip: -16, pair: [{ torso: -78, fua: 130, ffa: 165, bua: 110, bfa: 130, bth: 160, bsh: 72, fth: 10, fsh: 92 }, Object.assign({ torso: -42, neck: 14, fua: 26, ffa: 26, bua: 40, bfa: 22 }, low)] },
    widereap: { part: 'weapon', base: 'crouch', hip: -14, whirl: true, pair: [{ torso: -68, fua: 150, ffa: 185, bth: 165, bsh: 60, fth: 8, fsh: 92 }, { torso: -42, neck: 8, fua: 40, ffa: 12, bua: 60, bfa: 10, bth: 165, bsh: 60, fth: 6, fsh: 90 }] },
    splitter: { part: 'weapon', hop: 12, pair: [{ torso: -114, neck: -8, fua: -110, ffa: -180, bua: -96, bfa: -170, bth: 120, bsh: 110, fth: 30, fsh: 120 }, { torso: -46, neck: 14, fua: 46, ffa: 72, bua: 60, bfa: 58, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    quake:    { part: 'weapon', pair: [{ torso: -112, neck: -8, fua: -110, ffa: -180, bua: -96, bfa: -170 }, { torso: -44, neck: 14, fua: 56, ffa: 80, bua: 66, bfa: 64, bth: 140, bsh: 145, fth: 45, fsh: 95 }] },
    smoke:   { part: 'weapon', pair: [{ torso: -100, fua: -120, ffa: -172 }, Object.assign({ torso: -64, neck: 8, fua: 40, ffa: 72, bua: 160, bfa: 140 }, lunge)] },
  };
  const mix = MB.mixPose = (a, b, k) => { const o = {}; for (const key in POSE.guard) { const x = a[key] == null ? POSE.guard[key] : a[key], y = b[key] == null ? POSE.guard[key] : b[key]; o[key] = x + (y - x) * k; } return o; };
  const full = (p) => mix(p, p, 0);
  // (K9-V) the same pose seen from the other side: back to the enemy (front and back limbs swap; angles mirror)
  const mirror = (p) => { const m = (a) => 180 - a; return Object.assign({}, p, { torso: m(p.torso), neck: -p.neck, bua: m(p.fua), bfa: m(p.ffa), fua: m(p.bua), ffa: m(p.bfa), bth: m(p.fth), bsh: m(p.fsh), fth: m(p.bth), fsh: m(p.bsh) }); };
  // (K8-Z) the whole body turned by a degrees about the hip (all limb angles are absolute; the neck is relative)
  const turn = (p, a) => { const o = Object.assign({}, p); for (const k of ['torso', 'bua', 'bfa', 'fua', 'ffa', 'bth', 'bsh', 'fth', 'fsh']) o[k] = (o[k] || 0) + a; return o; };
  const LEGS = ['bth', 'bsh', 'fth', 'fsh'], ARMS = ['bua', 'bfa', 'fua', 'ffa'];
  MB.moveKey = (mv) => (mv.name === 'art' ? mv.kind : mv.pose || mv.name);
  MB.movePose = (mv) => MP[MB.moveKey(mv)] || (mv.weapon || mv.name === 'art' ? MP.slash : MP.punch);
  // the pose of a fighter at move frame k (k may be a fraction: the hit test looks between frames). t: seconds, from M.f.
  const smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
  // (K9-Q) blend two poses the short way round (a pose turned a full circle is the same pose)
  const wrapMix = MB.wrapMix = (a, b, k) => { const o = {}; for (const key in POSE.guard) { const x = a[key], y = b[key]; o[key] = x + ((((y - x) % 360) + 540) % 360 - 180) * k; } return o; };
  // (K10-G) how far a knocked-down body is through its flight, by its up and down speed: 0 as it leaves the floor, half at the top, 1 coming down as fast as it went up;
  // and the same for the bounce after it (F.bv: the speed it came back up with)
  const fallNow = (F) => { const vy = F.vy || 0; return F.bounced ? (F.bv < 0 ? clamp((vy - F.bv) / (-2 * F.bv), 0, 1) : 1) : clamp((vy - MB.DOWN.vy) / (-2 * MB.DOWN.vy), 0, 1); };
  // (K10-G) a motion through key poses: list = [[at, pose, hip], ...] with at rising from 0 to 1; u = how far along. Each part is eased, the short way round.
  const keys = (list, u) => { let i = 1; while (i < list.length - 1 && u > list[i][0]) i++; const a = list[i - 1], b = list[i], k = clamp((u - a[0]) / Math.max(1e-6, b[0] - a[0]), 0, 1), s = k + (smooth(k) - k) * MB.ANIM.ease;
    return { p: wrapMix(full(a[1]), full(b[1]), s), hip: a[2] + (b[2] - a[2]) * s }; };
  // (K10-I) a weapon that cannot hit yet (or any more) is kept out of the enemy: the arms carry it up, or down and back, as far as F.clr says (set in
  // keepClear). Its own strike is never touched: over the last frames of the wind-up the weapon comes back to where the swing begins.
  // (K10-Q) how long after its strike a limb or a weapon that is still out can still hit: weapons and legs as before, a fist now too (a shorter time: it used to be none)
  const tailOf = (mv, part) => (mv.grab || mv.name === 'art' || mv.proj ? 0 : Math.round(mv.rec * (part === 'arm' ? MB.FEEL.tailArm : MB.FEEL.tail)));
  const clearW = (F, k) => { const mv = F.st === 'atk' ? F.mv : null; if (!mv) return 1; const part = MB.movePose(mv).part; if (mv.proj || part === 'leg') return 1; if (k < mv.start) return clamp((mv.start - 1 - k) / MB.CLEAR.back, 0, 1); return k >= mv.start + mv.act + (part === 'arm' && F.hitDone ? 0 : tailOf(mv, part)) ? 1 : 0; }; // (a punch that has landed is done: its weapon goes out of the way at once)
  const clearOf = (F, k, r) => { if (!(F.clr > 0)) return r; const w = F.clr * clearW(F, k); if (w <= 0) return r; const to = F.clrS > 0 ? MB.CLEAR.down : MB.CLEAR.poles.includes(F.weapon) ? MB.CLEAR.pole : MB.CLEAR.up, p = Object.assign({}, r.p); for (const j in to) p[j] += ((((to[j] - p[j]) % 360) + 540) % 360 - 180) * w; if (p.wr) p.wr *= 1 - w; /* (K10-Q) these arms already hold it away */ return Object.assign({}, r, { p }); };
  // (K9-Q) the pose as the state gives it, then eased from the pose shown just before the state changed (F.bl, set in settle)
  MB.poseAt = function (F, k, t, calm) {
    const r = poseRaw(F, k, t, calm), B = F.bl; if (!B || !(B.n > 0)) return clearOf(F, k, r);
    const e = smooth(1 - B.n / B.N); return clearOf(F, k, Object.assign({}, r, { p: wrapMix(B.p, r.p, e), hip: B.hip + (r.hip - B.hip) * e }));
  };
  // (K9-J) the body in a jump: rising, at the top, falling
  const jumpPose = (F) => { const u = clamp(F.vy / -MB.FIGHT.jumpV, -1, 1); return u < 0 ? mix(POSE.peak, POSE.rising, smooth(Math.min(1, -u * 1.6))) : mix(POSE.peak, POSE.falling, smooth(Math.min(1, u * 1.6))); };
  MB.swingOf = (MPk, mv) => Math.min(mv.act, MPk.turns ? mv.act - 1 : MPk.part === 'weapon' ? 3 : MB.SWING);
  // (K10-I) how far round a spinning move is at frame k, in degrees: [the body, the arm behind it]. Most of it goes by in the wind-up; the last MB.TURN.arc (and a whole
  // turn for every blow more) is the strike, when the weapon comes round from behind and lands pointing at them. null when it does not spin.
  MB.turnAt = function (MPk, mv, k) {
    if (!MPk.turns || k <= 0) return null; const T = MB.TURN, all = 360 * MPk.turns, arc = Math.min(all - 60, T.arc + 360 * ((mv.hits || 1) > 1 ? 1 : 0)), s0 = mv.start - 1, sw = MB.swingOf(MPk, mv); if (k >= s0 + sw) return null;
    const a = k < s0 ? (all - arc) * Math.pow(k / Math.max(1, s0), 1.5) : all - arc + arc * (k - s0) / sw, u = a / all; return [a, a - T.lag * Math.sin(Math.PI * Math.min(1, Math.max(0, u)))];
  };
  // a blade at angle a held by an arm turned yaw degrees: the angle and the (shrunk, or turned) facing that paint it in the picture
  MB.aim = function (a, f, yaw) { if (!yaw) return [a, f]; const y = deg(yaw), c = Math.cos(deg(a)), s = clamp(Math.sin(deg(a)) + c * Math.sin(y) * MB.TURN.tilt, -0.985, 0.985), a2 = Math.asin(s); return [a2 * 180 / Math.PI, f * c * Math.cos(y) / Math.cos(a2)]; };
  // (K9-K) a storm of punches, n frames in: right, left, right... each thrown in two thirds of its time
  const flurryAt = (MPk, base, n) => { const i = Math.max(0, Math.floor(n / MPk.flurry)), u = n / MPk.flurry - i, seq = [MPk.pair[1], MPk.alt]; return mix(mix(base, i ? seq[(i - 1) % 2] : MPk.pair[0], 1), mix(base, seq[i % 2], 1), smooth(u / 0.66)); };
  // (K10-Q) a punch, a grab or a kick is not a stab: while the fist or the foot goes out, the hand turns the weapon up and back (MB.GRIP, degrees), out of
  // the way. It used to point along the forearm, so a Jab drove the whole blade through the enemy while only the fist could hit.
  const gripOf = (F, mv, MPk, k, p) => {
    const G = MB.GRIP[F.weapon]; if (G == null || MPk.part === 'weapon') return;
    const w = k < mv.start ? smooth(k / Math.max(1, mv.start - 1)) : 1 - smooth((k - mv.start - mv.act) / Math.max(1, mv.rec)); p.wr = ((((G - p.ffa) % 360) + 540) % 360 - 180) * w;
  };
  // (K10-B) close up, the weapon is held upright, not inside the enemy
  const lift = (F, p) => { if (F.nearK > 0 && F.weapon) { p.ffa -= 52 * F.nearK; p.fua += 30 * F.nearK; p.bfa -= 45 * F.nearK; } return p; };
  // (K10-G) walking: a fighter's shuffle. Each foot is planted while the hips pass over it, then lifts and reaches. The legs are worked out
  // from where the feet stand (two bones), so a planted foot does not slide. Moving away plays it backward: the back foot reaches first.
  const legIK = (fx, fy) => { const a = MB.LIMB.th, c = MB.LIMB.sh, d = clamp(Math.hypot(fx, fy), Math.abs(a - c) + 0.01, a + c - 0.01), th = Math.atan2(fy, fx) - Math.acos((a * a + d * d - c * c) / (2 * a * d)), kx = Math.cos(th) * a, ky = Math.sin(th) * a; return [th * 180 / Math.PI, Math.atan2(fy - ky, fx - kx) * 180 / Math.PI]; };
  const stepLegs = MB.stepLegs = (F, p) => { // sets the legs of p; returns how high the hips ride
    const W = MB.WALK, u0 = (F.x * (F.face || 1)) / W.cycle, u = u0 - Math.floor(u0), reach = (1 - W.swing) * W.cycle / 2;
    const foot = (base, off) => { let v = u + off; v -= Math.floor(v); if (v < W.swing) { const s = v / W.swing; return [base - reach + 2 * reach * smooth(s), W.hip - W.lift * Math.sin(Math.PI * s)]; } return [base + reach - 2 * reach * (v - W.swing) / (1 - W.swing), W.hip]; };
    const f = foot(W.front, 0), b = foot(W.back, 0.5), lf = legIK(f[0], f[1]), lb = legIK(b[0], b[1]);
    p.fth = lf[0]; p.fsh = lf[1]; p.bth = lb[0]; p.bsh = lb[1]; const sw = Math.sin(u * 4 * Math.PI); p.torso += sw * 1.5; p.fua += sw * 3; p.bua -= sw * 3;
    return -W.hip;
  };
  const stepping = (F, p, k) => { const q = Object.assign({}, p), h = stepLegs(F, q); return { p: mix(p, q, k), hip: -25 + (h + 25) * k }; };
  const poseRaw = function (F, k, t, calm) {
    const crouchy = F.st === 'crouch' || F.st === 'cblock' || F.st === 'rise' || (F.st === 'bstun' && F.guard === 'crouch');
    if (F.st === 'atk' && F.mv) {
      if (F.bounceK != null && k > F.bounceK) { // (K10-B) a blocked weapon stops where it met the guard and springs back off it
        const at = F.bounceK, u = smooth((k - at) / MB.FEEL.bounce), G = Object.assign({}, F, { bounceK: null, bl: null }), r0 = poseRaw(G, at, t, calm), g0 = full(POSE[F.air ? 'jump' : MB.movePose(F.mv).base || 'guard']); if (F.weapon && !F.air) g0.ffa -= 52;
        return { p: mix(r0.p, g0, u), hip: r0.hip + (-25 - r0.hip) * (MB.movePose(F.mv).base === 'crouch' ? 0 : u), spin: 0, both: false, yaw: r0.yaw ? r0.yaw + (360 * Math.ceil(r0.yaw / 360) - r0.yaw) * Math.min(1, u * 2) : undefined, yawA: r0.yaw ? r0.yawA + (360 * Math.ceil(r0.yaw / 360) - r0.yawA) * Math.min(1, u * 2) : undefined };
      }
      const mv = F.mv, MPk = MB.movePose(mv), pair = MPk.pair, base = MPk.base === 'jump' && F.air ? jumpPose(F) : k < F.mv.start - 1 ? lift(F, full(POSE[MPk.base || 'guard'])) : full(POSE[MPk.base || 'guard']);
      let p;
      if (k > mv.start - 1 && k < mv.start + mv.act) { // (K9-J) the swing, from the last wind-up frame on (a fraction of a frame is a fraction of the swing)
        p = mix(mix(base, pair[0], 1), mix(base, pair[1], 1), Math.min(1, (k - mv.start + 1) / MB.swingOf(MPk, mv)));
        const T2 = MPk.then, m = (k - mv.start) / mv.act; // a second strike inside the move: back again, then through
        if (T2 && m > 0.4) p = m < 0.62 ? mix(mix(base, pair[1], 1), mix(base, T2[0], 1), smooth((m - 0.4) / 0.22)) : mix(mix(base, T2[0], 1), mix(base, T2[1], 1), Math.min(1, (m - 0.62) / 0.2));
        if (MPk.flurry) p = flurryAt(MPk, base, k - mv.start + 1); // (K9-K)
      } else if (k < mv.start && MPk.whirl) { // (K9-V) turns its back half way through the wind-up, then comes round
        const w0 = mix(base, pair[0], 1), u = k / Math.max(1, mv.start), back = mirror(w0);
        p = u < 0.5 ? wrapMix(base, back, smooth(u * 2)) : wrapMix(back, w0, smooth((u - 0.5) * 2));
      } else if (k < mv.start) { const A = MB.ANIM.wind, u = k / Math.max(1, mv.start - 1); p = mix(base, mix(base, pair[0], 1), u < A[0] ? smooth(u / A[0]) : 1 + A[1] * Math.sin(Math.PI * (u - A[0]) / Math.max(0.01, 1 - A[0]))); } // (K10-G) exactly on the mark as the blow goes; MB.ANIM.wind can cock it early (K9-Q: eased, not a straight line)
      else { const last = MPk.then ? MPk.then[1] : MPk.flurry && Math.floor(mv.act / MPk.flurry) % 2 ? MPk.alt : pair[1], u = clamp((k - mv.start - mv.act) / Math.max(1, mv.rec), 0, 1); p = mix(mix(base, last, 1), base, MB.FEEL.retract ? 1 - Math.pow(1 - u, MB.FEEL.retract) : smooth(u)); }
      if (MPk.flip && k >= mv.start + mv.act) p = turn(p, -360 * smooth((k - mv.start - mv.act) / Math.max(1, mv.rec))); // (K9-V) a somersault away
      const hop = MPk.hop ? Math.round(MPk.hop * Math.sin(Math.PI * clamp(k / (mv.start + mv.act + mv.rec * 0.6), 0, 1))) : 0;
      const key = MB.moveKey(mv), spin = (key === 'spin' || mv.spin) && k >= mv.start ? (k - mv.start) * MB.SPIN : 0;
      gripOf(F, mv, MPk, k, p);
      const Y = MB.turnAt(MPk, mv, k), out = { p, hip: (MPk.hip || -25) - hop, spin, both: key === 'spin' }; if (Y) { out.yaw = Y[0]; out.yawA = Y[1]; } // (K10-I)
      return out;
    }
    if (F.st === 'squat') return { p: full(POSE.crouch), hip: -19 };
    // (K8-Z) a roll turns the tucked ball forward once along the floor; a back flip turns it backward once in a hop
    if (F.st === 'roll' || F.st === 'flip') { const R = MB.FIGHT[F.st], u = clamp((R.t - F.stT) / R.t, 0, 1), roll = F.st === 'roll';
      return { p: turn(full(POSE.tuck), (roll ? 360 : -360) * u), hip: roll ? -12 : -12 - Math.round(Math.sin(Math.PI * u) * 24) }; } // (K8-U) the crouch before a jump
    if (F.st === 'down') { // (K10-G) the fall is one motion from the blow to the floor (it was one stiff pose that snapped flat). Nothing can hit a body in the air, so this is looks only;
      if (!F.air) return { p: full(POSE.down), hip: -3 }; // lying on the floor a low blow can still land: that pose does not change
      const A = MB.ANIM.fall, u = F.fallK == null ? fallNow(F) : F.fallK; // how far along (F.fallK only ever grows: a body that comes back off the wall does not un-fall)
      if (F.bounced) return keys([[0, POSE.fallHit, A.hip[2]], [1, POSE.down, -3]], u); // the bounce: arms and legs flop down
      return keys([[0, F.hitAt === 'head' ? POSE.fallHead : F.hitAt === 'low' ? POSE.fallLow : POSE.fallMid, A.hip[0]], [A.top, POSE.fallTop, A.hip[1]], [1, POSE.fallHit, A.hip[2]]], u);
    }
    if (F.st === 'ko') return { p: full(POSE.ko), hip: -24 };
    // (K10-I) the grab (F.gu: how far through the throw, 0..1; F.gy: how far round they have turned, for a throw behind), and the wall kick
    if (F.st === 'hold') { const s = Math.sin((F.gT || 0) * 0.5) * 2, p = full(POSE.hold); p.torso += s; return { p, hip: -24 }; }
    if (F.st === 'heave') { const r = keys([[0, POSE.hold, -24], [0.42, POSE.heaveUp, -25], [0.6, POSE.heaveUp, -25], [0.86, POSE.heaveDown, -19], [1, POSE.heaveDown, -19]], F.gu || 0); return F.gy ? Object.assign(r, { yaw: F.gy, yawA: F.gy }) : r; }
    if (F.st === 'held') { const u = F.gu || 0, w = smooth(u / 0.35), s = u ? 0 : Math.sin((F.gT || 0) * 1.1) * (3 + 5 * Math.min(1, F.esc || 0)), p = mix(POSE.held, POSE.lifted, w); p.torso += s; p.fth -= s * 2; p.bth += s * 2; const r = { p: turn(p, F.ga || 0), hip: -25 }; return F.gy ? Object.assign(r, { yaw: F.gy, yawA: F.gy }) : r; }
    if (F.st === 'wallk') { const u = clamp(1 - F.stT / MB.KICKOFF.cling, 0, 1); return { p: mix(POSE.wallrun, Object.assign({}, POSE.wallrun, { bth: 140, bsh: 178, fth: 116, fsh: 172, torso: -40 }), smooth(u * 2 - 1)), hip: -22 }; }
    if (F.st === 'rise') { // (K9-H) getting up: sit up from lying on the back, to a crouch, to guard (it cannot be hit meanwhile)
      const u = clamp(1 - F.stT / 16, 0, 1), flat = Object.assign(full(POSE.down), { torso: -180 }), R = MB.ANIM.rise;
      // (K10-G) sit up, onto one knee, low crouch, stand (it was a straight slide from lying to standing)
      const r = keys([[0, flat, -3], [R.at[0], POSE.riseSit, R.hip[0]], [R.at[1], POSE.riseKneel, R.hip[1]], [R.at[2], POSE.crouch, -16], [1, POSE.guard, -25]], u);
      return { p: r.p, hip: Math.round(r.hip) };
    }
    if (F.st === 'win') return { p: full(POSE.win), hip: -25 };
    if (F.st === 'hurt' && F.stun0) { // (K9-H) reel the way the blow came in (head back, doubled over), then settle back into guard
      const H = F.hitAt === 'head' ? POSE.hurtHead : F.hitAt === 'low' ? POSE.hurtLow : F.hitAt === 'over' ? POSE.hurtOver : POSE.hurt, A = MB.ANIM.hurt;
      // (K10-G) the reel has a shape now: it snaps a little past the pose and comes back, the head whips, the arms fling out a beat late, and it eases home (it was: hold, then a straight line)
      const e = clamp(1 - F.stT / F.stun0, 0, 1), w = smooth(clamp(F.stT / F.stun0 / MB.ANIM.settle, 0, 1)), o = e < A.snap ? Math.sin(Math.PI * e / A.snap) : 0;
      const g = lift(F, full(POSE.guard)), h = lift(F, full(H)), p = mix(g, h, w * (1 + A.over * o)), wa = w * (A.arm0 + (1 - A.arm0) * smooth(e / A.arm)) * (1 + A.fling * o);
      for (const k of ARMS) p[k] = g[k] + (h[k] - g[k]) * wa;
      p.neck += (h.neck - g.neck) * A.whip * o;
      const sk = F.vx && !F.air ? clamp(Math.abs(F.vx) / A.stepV, 0, 1) * A.step : 0; // shoved back (on the floor), the feet take a stagger step and the knees give (they slid over the floor)
      if (sk > 0) { const q = Object.assign({}, p), hq = stepLegs(F, q); for (const k of LEGS) p[k] += (q[k] - p[k]) * sk; return { p, hip: -24 + (hq + 24) * sk }; }
      return { p, hip: -24 };
    }
    if (F.st === 'hurt' || (F.st === 'bstun' && !F.guard)) return { p: full(POSE.hurt), hip: -24 };
    if (F.st === 'bstun') return { p: full(F.guard === 'crouch' ? POSE.dblock : POSE.block), hip: F.guard === 'crouch' ? -13 : -25 };
    if (F.st === 'lag') return { p: full(POSE.crouch), hip: -16 }; // (K9-G) landing from a dive
    if (F.st === 'jump' && F.air && F.jdir) { // (K9-G) a jump toward or away tucks and somersaults (forward toward, backward away)
      const J = MB.JUMP.flip, jp = jumpPose(F), u = clamp((F.vy - MB.FIGHT.jumpV) / (-2 * MB.FIGHT.jumpV), 0, 1), s = clamp((u - J[0]) / (J[1] - J[0]), 0, 1);
      if (s > 0 && s < 1) { const fw = F.jdir === F.face ? 1 : -1; return { p: turn(mix(jp, full(POSE.tuck), Math.sin(Math.PI * s)), fw * 360 * s), hip: -25 }; }
    }
    if (F.air || F.st === 'jump') return { p: jumpPose(F), hip: -25 }; // (K9-J)
    if (F.st === 'block') { const p = full(POSE.block); return F.stepK > 0 ? stepping(F, p, F.stepK) : { p, hip: -25 }; } // (K10-G) backing away: the same steps, played backward
    if (crouchy) return { p: full(F.st === 'cblock' ? POSE.dblock : POSE.duck), hip: -13 }; // (K9-J) lower
    const p = full(POSE.guard); lift(F, p);
    if (F.st === 'walk') { p.torso += MB.WALK.lean; return stepping(F, p, F.stepK == null ? 1 : F.stepK); } // (K10-G) a shuffle: planted feet, low hips. (K9-Q) the step follows the ground walked, not the clock
    if (!calm) { const s = Math.sin(t * MB.ANIM.bob); p.torso += s * 3; p.fua += s * 5; p.fth += s * 4; p.bth -= s * 3; } // (K9-H) a springy stance
    if (F.landT > 0) { const u = 1 - F.landT / MB.ANIM.land; return { p: mix(full(POSE.crouch), p, u), hip: Math.round(-19 - 6 * u) }; } // (K9-H) landing: the knees give, then straighten (K9-J: the feet stay on the floor)
    return { p, hip: -25 };
  };
  // (K9-J) the pose to DRAW: in the moment a blow lands the state changes at once ('hurt'), but the world holds still (hit-stop). Keep showing
  // the pose the hit was tested on, so the blade is seen touching them, and let them reel from the next step on.
  const stKey = (F) => F.st + (F.st === 'atk' ? ':' + F.mvId : '');
  // The attacker is held at the very moment of touch as well (F.touch), which on a fast swing is between two frames.
  MB.poseShown = (F, t, calm) => { if (F.touch && F.st === 'atk' && F.touch.f === Math.round(t * 60)) return MB.poseAt(F, F.touch.k, t, calm); const r = MB.poseOf(F, t, calm); return F.shown && F.blKey && F.blKey !== stKey(F) ? { p: F.shown.p, hip: F.shown.hip, spin: 0, both: false, yaw: F.shown.yaw, yawA: F.shown.yawA } : r; };
  MB.poseOf = (F, t, calm) => MB.poseAt(F, F.mvT, t, calm);
  // (K10-G) looks only: the screen draws MB.flair(F, MB.poseShown(...)); the rules never see it. A little life on top of the pose: the body sinks
  // and coils in a wind-up, settles after a blow, breathes when it stands, scuffs its feet when shoved. Nothing while a blow can land.
  MB.flair = function (F, S, t, calm) {
    if (calm || !S) return S;
    const A = MB.ANIM.flair, p = Object.assign({}, S.p); let hip = S.hip;
    if (F.air && F.st === 'jump') { const v = clamp(F.vy / MB.FIGHT.jumpV, -1, 1) * -A.float, top = 1 - Math.abs(v) / A.float; p.fua -= v; p.bua += v; p.ffa -= v * 1.4; p.bfa += v; p.fth -= top * A.float * 0.5; p.bsh += top * A.float * 0.6; p.neck -= v * 0.3; return Object.assign({}, S, { p }); } // (K10-R) a jump: limbs trail the body, and tuck at the top
    if (!F.air && (F.st === 'block' || F.st === 'cblock' || F.st === 'crouch')) { // (K10-R) a guard snaps up and settles, and breathes
      const n = t * 60 - F.guardF, u = F.st !== 'crouch' && n >= 0 && n < A.raiseT ? Math.sin(Math.PI * n / A.raiseT) * (1 - n / A.raiseT) : 0, s = Math.sin(t * MB.ANIM.bob * 0.6 + (F.side ? 1.3 : 0));
      p.fua -= A.raise * u; p.bua -= A.raise * u; p.torso -= A.raise * 0.4 * u; p.ffa += 2 * s; p.neck += 1.5 * s; if (F.st === 'block') hip += A.breath * 0.6 * Math.max(0, s); return Object.assign({}, S, { p, hip }); }
    if (F.air || !['atk', 'idle', 'hurt', 'bstun'].includes(F.st)) return S;
    if (F.st === 'atk') { const mv = F.mv, k = F.mvT; if (!mv || mv.proj || MB.striking(F)) return S;
      const D = (mv.dir || '')[0], Pk = MB.movePose(mv), pr = Pk.pair, limb = Pk.part === 'leg' || Pk.part === 'kick' ? ['fth', 'fsh'] : ['fua', 'ffa'];
      if (k < mv.start - 1) { const c = Math.sin(Math.PI * k / Math.max(1, mv.start - 1)) * clamp(mv.start / A.heavy, 0.7, 1.7); /* (K10-R) a heavy blow is seen coming */ hip += A.sink * c; p.torso -= A.coil * c; p.neck += A.coil * 0.5 * c; }
      else { const u = clamp((k - mv.start - mv.act) / Math.max(1, mv.rec), 0, 1), w = Math.sin(u * Math.PI * 2.5) * (1 - u) * (1 - u); p.torso += A.settle * w; p.fua += A.settle * 1.5 * w; p.bua -= A.settle * w; hip += A.sink * 0.5 * Math.sin(Math.PI * u);
        const o = u < 0.4 ? Math.sin(Math.PI * u / 0.4) : 0, way = (q) => (pr && pr[0][q] != null && pr[1][q] != null ? clamp((pr[1][q] - pr[0][q]) / 60, -1, 1) : 0); // (K10-R) the blow runs on past its mark
        p[limb[0]] += A.over * o * way(limb[0]); p[limb[1]] += A.over * 0.7 * o * way(limb[1]); if (D === 'u') { p.torso -= A.stretch * o; hip -= o; } else if (D === 'd') { p.torso += A.stretch * o; hip += o; } } }
    else if (F.st === 'idle') { if (F.landT > 0) return S; const s = Math.sin(t * MB.ANIM.bob * 0.5 + (F.side ? 1.3 : 0)); hip += A.breath * Math.max(0, s); p.ffa += 3 * s; p.neck += 1.5 * s;
      if (F.stepK > 0) { const v = Math.sin(F.x * (F.face || 1) / MB.WALK.cycle * 2 * Math.PI) * F.stepK; p.torso += A.sway * 0.5 * v; p.bua += A.sway * 2.4 * v; p.bfa += A.sway * 1.6 * v; p.fua -= A.sway * v; p.neck -= A.sway * 0.5 * v; } } // (K10-R) a walk: the free arm swings against the feet
    else { if (F.st === 'bstun' && F.stT > 0) { const j = Math.sin(Math.PI * Math.min(1, F.stT / 6)); p.torso -= A.jolt * j * 0.6; p.fua += A.jolt * j; p.bua += A.jolt * j; if (!(Math.abs(F.vx) > 0.2)) return Object.assign({}, S, { p, hip }); } // (K10-R) a guard gives under a blow
      if (F.st === 'hurt' || !(Math.abs(F.vx) > 0.2)) return S; /* (K10-G) a stagger takes real steps now */ const s = Math.sin(F.x * 0.9); p.fth += A.scuff * s; p.bth -= A.scuff * s; p.fsh += A.scuff * 0.6 * Math.max(0, s); p.bsh += A.scuff * 0.6 * Math.max(0, -s); }
    return Object.assign({}, S, { p, hip });
  };
  // the points of a body: X, Y = the hips in the picture (whole pixels), f = facing (1 right, -1 left)
  // (K10-I) yaw: the body turned about its upright line; yawA: the arms and what they hold (dragging behind). What turns toward you dips a little (MB.TURN.tilt).
  MB.rig = function (X, Y, pose, f, yaw, yawA) {
    if (yaw) { const R = MB.rig(X, Y, pose, 1), cb = f * Math.cos(deg(yaw)), ca = f * Math.cos(deg(yawA == null ? yaw : yawA)), dip = Math.sin(deg(yawA == null ? yaw : yawA)) * MB.TURN.tilt, cx = R.chest[0], B = (p) => [X + (p[0] - X) * cb, p[1]], c2 = B(R.chest), H = (p) => [c2[0] + (p[0] - cx) * ca, p[1] + (p[0] - cx) * dip];
      const out = { hip: R.hip, chest: c2, head: B(R.head) }; for (const s of ['b', 'f']) out[s] = { e: H(R[s].e), h: H(R[s].h), k: B(R[s].k), ft: B(R[s].ft), toe: B(R[s].toe) }; return out; }
    const L = MB.LIMB, go = (p, a, len) => [p[0] + Math.cos(deg(a)) * len, p[1] + Math.sin(deg(a)) * len], M = (p) => [X + (p[0] - X) * f, p[1]];
    const hip = [X, Y], chest = go(hip, pose.torso, L.torso), head = go(chest, pose.torso + (pose.neck || 0), L.neck), R = { hip, chest: M(chest), head: M(head), f };
    for (const side of ['b', 'f']) { const e = go(chest, pose[side + 'ua'], L.ua), h = go(e, pose[side + 'fa'], L.fa), k = go(hip, pose[side + 'th'], L.th), ft = go(k, pose[side + 'sh'], L.sh), toe = go(ft, 0, L.toe); R[side] = { e: M(e), h: M(h), k: M(k), ft: M(ft), toe: M(toe) }; }
    return R;
  };
  // the lines of a weapon held at hand, pointing at angle a: [[x0, y0, x1, y1, radius], ...]. art.js draws inside these.
  MB.BLADE = { katana: 24, kama: [8, 7, 3], bo: [-18, 22], tessen: [12, 0.72], kusari: 14, knuckle: 4, nunchaku: [9, 3, 9], spear: [-16, 31], axe: [-5, 18, 7] };
  MB.bladeSegs = function (kind, [x, y], a, f, chain) {
    const c = Math.cos(deg(a)) * f, sn = Math.sin(deg(a)), at = (d) => [x + c * d, y + sn * d], r = MB.THICK.blade, B = MB.BLADE;
    if (kind === 'katana') { const e = at(B.katana); return [[x, y, e[0], e[1], r]]; }
    if (kind === 'kama') { const [hl, hk, bk] = B.kama, h = at(hl), px = f > 0 ? sn : -sn, py = -Math.cos(deg(a)), tip = [h[0] + px * hk - c * bk, h[1] + py * hk - sn * bk]; return [[x, y, h[0], h[1], r], [h[0], h[1], tip[0], tip[1], r]]; }
    if (kind === 'bo') { const p0 = at(B.bo[0]), p1 = at(B.bo[1]); return [[p0[0], p0[1], p1[0], p1[1], r]]; }
    if (kind === 'tessen') { const [len, sp] = B.tessen, out = []; for (const d of [-sp, 0, sp]) out.push([x, y, x + Math.cos(deg(a) + d) * len * f, y + Math.sin(deg(a) + d) * len, r]); return out; }
    if (kind === 'kusari') { const n = Math.max(4, Math.round((chain || B.kusari) / 2.2)), e = at(n * 2.2 + 2); return [[x, y, e[0], e[1], r], [e[0], e[1], e[0] + 4 * f, e[1] - 5, r], [e[0] + 4 * f, e[1] - 5, e[0] + 8 * f, e[1] - 3, r]]; }
    if (kind === 'knuckle') { const e = at(B.knuckle); return [[x, y, e[0], e[1], 2]]; } // (K9-K)
    if (kind === 'nunchaku') { const [s1, ch, s2] = B.nunchaku, e = at(s1), q = at(s1 + ch), z = chain ? at(s1 + ch + s2) : [e[0], e[1] + ch + s2]; return [[x, y, e[0], e[1], r], chain ? [e[0], e[1], q[0], q[1], r] : [e[0], e[1], e[0], e[1] + ch, r], [chain ? q[0] : e[0], chain ? q[1] : e[1] + ch, z[0], z[1], r]]; }
    if (kind === 'spear') { const p0 = at(B.spear[0]), p1 = at(B.spear[1]); return [[p0[0], p0[1], p1[0], p1[1], r]]; }
    if (kind === 'axe') { const [a0, a1, w] = B.axe, p0 = at(a0), p1 = at(a1), m = at(a1 - 4), q = [-sn * f * w, Math.cos(deg(a)) * w]; return [[p0[0], p0[1], p1[0], p1[1], r], [m[0] - q[0], m[1] - q[1], m[0] + q[0], m[1] + q[1], r]]; }
    return [];
  };
  // how long the chain is drawn: the Reel In chain reaches the enemy, a swing uses MB.CHAIN
  MB.chainOf = (F, O) => ((F.weapon !== 'kusari' && F.weapon !== 'nunchaku') /* (K9-K) any length: the far stick flies out */ || F.st !== 'atk' || !F.mv || F.mvT < F.mv.start || F.mvT >= F.mv.start + F.mv.act || !(F.mv.weapon || F.mv.name === 'art') ? 0
    : F.mv.pull && !F.mv.chain ? Math.min(110, Math.max(20, Math.abs(O.x - F.x) - 8)) : F.mv.chain || MB.CHAIN);
  // where a fighter's body is at frame k (default: now), as hurt lines, and the lines its attack hits with
  MB.body = function (M, F, k) { const { p, hip, spin, both, yaw, yawA } = MB.poseAt(F, k == null ? F.mvT : k, M.f / 60, !!M.calm); /* (M.calm: Reduce motion, set by the game) */ return { pose: p, spin, both, yaw, yawA, R: MB.rig(Math.round(F.x), Math.round(F.y + hip), p, F.face, yaw, yawA) }; };
  MB.hurtSegs = function (M, F) {
    const { R } = MB.body(M, F), T = MB.THICK, out = [[R.head[0], R.head[1], R.head[0], R.head[1], T.head], [R.hip[0], R.hip[1], R.chest[0], R.chest[1], T.torso]];
    for (const s of ['b', 'f']) { const L = R[s]; out.push([R.hip[0], R.hip[1], L.k[0], L.k[1], T.th], [L.k[0], L.k[1], L.ft[0], L.ft[1], T.sh], [L.ft[0], L.ft[1], L.toe[0], L.toe[1], T.toe], [R.chest[0], R.chest[1], L.e[0], L.e[1], T.ua], [L.e[0], L.e[1], L.h[0], L.h[1], T.fa]); }
    return out;
  };
  MB.strikeSegs = function (M, F, O, k) {
    const mv = F.mv; if (!mv) return [];
    if (F.kind === 'dummy') { const p = MB.dummyParts(F, k); return [[p.arm[0][0], p.arm[0][1], p.arm[1][0], p.arm[1][1], 2]]; }
    const { pose, spin, both, yawA, R } = MB.body(M, F, k), part = MB.movePose(mv).part, T = MB.THICK, L = R.f, aim = (a) => MB.aim(a, F.face, yawA), af = aim(pose.ffa + (pose.wr || 0) + spin), ab = aim(pose.bfa);
    if (part === 'leg') return [[L.k[0], L.k[1], L.ft[0], L.ft[1], T.sh], [L.ft[0], L.ft[1], L.toe[0], L.toe[1], T.toe]];
    if (part === 'arm' || !F.weapon) return [[L.e[0], L.e[1], L.h[0], L.h[1], T.fa], [L.h[0], L.h[1], L.h[0], L.h[1], T.fist + 0.5]];
    let out = MB.bladeSegs(F.weapon, L.h, af[0], af[1], MB.chainOf(F, O));
    if (F.weapon === 'kama' || F.weapon === 'knuckle') out = out.concat(MB.bladeSegs(F.weapon, R.b.h, ab[0], ab[1]));
    if (F.weapon === 'bo' && both) out = out.concat(MB.bladeSegs('bo', R.b.h, pose.bfa + spin + 180, F.face));
    return out;
  };
  // the closest two lines come: returns [distance, x, y] (x, y: the middle of the closest points, where the spark goes)
  function segDist(a, b) {
    const [ax, ay, bx, by] = a, [cx, cy, dx, dy] = b, ux = bx - ax, uy = by - ay, vx = dx - cx, vy = dy - cy, wx = ax - cx, wy = ay - cy;
    const A = ux * ux + uy * uy, B = ux * vx + uy * vy, C = vx * vx + vy * vy, D = ux * wx + uy * wy, E = vx * wx + vy * wy, den = A * C - B * B;
    let s = 0, t = 0;
    if (A < 1e-9 && C < 1e-9) { s = t = 0; }
    else if (A < 1e-9) { t = clamp(E / C, 0, 1); }
    else if (C < 1e-9) { s = clamp(-D / A, 0, 1); }
    else { s = den > 1e-9 ? clamp((B * E - C * D) / den, 0, 1) : 0; t = clamp((B * s + E) / C, 0, 1); s = clamp((B * t - D) / A, 0, 1); }
    const px = ax + ux * s, py = ay + uy * s, qx = cx + vx * t, qy = cy + vy * t;
    return [Math.hypot(px - qx, py - qy), (px + qx) / 2, (py + qy) / 2];
  }
  MB.segDist = segDist;
  // do two sets of lines touch? Returns the contact point [x, y] or null
  MB.touch = function (S1, S2) {
    let best = null, bd = 1e9;
    for (const a of S1) for (const b of S2) { const [d, x, y] = segDist(a, b), gap = d - a[4] - b[4]; if (gap <= (MB.FEEL.pad || 0) && gap < bd) { bd = gap; best = [x, y]; } }
    return best;
  };
  // how far apart two standing fighters can be for a move to touch (for the computer's spacing): found by trying the drawn hit
  // lines, over the whole swing, against a drawn standing body; kept per weapon and move
  const reachCache = {};
  MB.moveReach = function (F, name) {
    const key = (F.kind || F.weapon || '-') + ':' + name; if (reachCache[key] != null) return reachCache[key];
    const T = { side: 0, kind: F.kind, x: 100, y: MB.FLOOR, face: 1, weapon: F.weapon, st: 'atk', mv: MB.move(F, name), mvT: 0, air: false }, M0 = { f: 0 }, hit = new Map(), body = new Map();
    for (let k = T.mv.start - 2 / 3; k < T.mv.start + T.mv.act; k += 1 / 3) { T.mvT = Math.floor(k); MB.paintStrike(listPen(hit), M0, T, { x: 160 }, k); }
    MB.paintBody(listPen(body), M0, { x: 240, y: MB.FLOOR, face: -1, st: 'idle', mvT: 0, head: 'hood' });
    let far = 0;
    for (let d = 140; d >= 8 && !far; d--) for (const [i, j] of hit.values()) { const x = i + 140 - d, y = j; if (x > -GX && x < GW - GX && body.has((y + GY) * GW + x + GX)) { far = d; break; } } // (the body stands at 240; as if it stood at 100 + d)
    return (reachCache[key] = far);
  };
  // (K10-I) and how far it gets with the ground it covers on the way (a spin drives forward)
  MB.moveRange = function (F, name) { const r = MB.moveReach(F, name), m = MB.move(F, name); return m.step > 0 && MB.movePose(m).turns ? r + m.step * (m.start + m.act * 0.5) : r; };

  /* ---------- (K9-J) paint and masks: what is drawn IS what is hit ----------
     Fighters and weapons are painted here with plain pixel fills. art.js paints them on the screen; melee() paints the very same
     shapes onto a hidden grid (a mask) and looks for shared pixels. So a weapon that touches the enemy's sprite connects, and one
     that does not, misses. Only ornaments (ribbons, belt ends, helmet crests) are left out of the mask. */
  const INK = '#0a0408', INK2 = '#24101a', GLINT = '#fff4dc';
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const P = (g, x, y, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const ellipse = (g, cx, cy, rx, ry, col) => { cx = Math.round(cx); cy = Math.round(cy); g.fillStyle = col; for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.5) * (ry + 0.5))))); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); } };
  const disc = (g, cx, cy, r, col) => ellipse(g, cx, cy, Math.round(r), Math.round(r), col);
  const poly = (g, pts, col) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } g.fillStyle = col; for (let py = Math.floor(y0); py <= Math.ceil(y1); py++) for (let px = Math.floor(x0); px <= Math.ceil(x1); px++) { const X = px + 0.5, Y = py + 0.5; let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > Y) !== (yj > Y) && X < (xj - xi) * (Y - yi) / (yj - yi) + xi) ins = !ins; } if (ins) g.fillRect(px, py, 1, 1); } };
  const line = (g, x0, y0, x1, y1, col) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0; for (let i = 0; i <= n; i++) P(g, x0 + (x1 - x0) * i / (n || 1), y0 + (y1 - y0) * i / (n || 1), col); };
  const thick = (g, x0, y0, x1, y1, r, col) => { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (r < 1) P(g, x, y, col); else ellipse(g, x, y, r, r, col); } };
  MB.px = { R, P, ellipse, disc, poly, line, thick, INK, GLINT };
  // draw a fighter. o: { face, band, belt, eye, head, weapon, ink (a hit flash), chainTo (x for a long chain) }
  const ninja = function (g, X, Y, pose, o) {
    const f0 = o.face || 1, ink = o.ink || INK, ink2 = o.ink ? o.ink : INK2, B = MB.rig(X, Y, pose, f0, o.yaw, o.yawA), T = MB.THICK, aim = (a) => MB.aim(a, f0, o.yaw ? o.yawA : 0);
    const f = o.yaw ? f0 * Math.cos(deg(o.yaw)) : f0; // (K10-I) turning: the face and the belt go round with the body
    const limb = (a, b, r, col) => thick(g, a[0], a[1], b[0], b[1], r, col);
    const hip = B.hip, chest = B.chest, b = B.b, fr = B.f;
    limb(hip, b.k, T.th, ink2); limb(b.k, b.ft, T.sh, ink2); limb(b.ft, b.toe, T.toe, ink2);
    limb(chest, b.e, T.ua, ink2); limb(b.e, b.h, T.fa, ink2);
    if (o.weapon === 'kama' || o.weapon === 'knuckle') { const q = aim(pose.bfa); weapon(g, b.h, q[0], q[1], o.weapon, ink); } // (one in each hand)
    if (o.weapon === 'bo' && o.both) weapon(g, b.h, pose.bfa + (o.spin || 0) + 180, f, 'bo', ink);
    limb(hip, chest, T.torso, ink);
    const c = chest, hp = hip;
    if (o.head === 'shogun') poly(g, [[c[0] - 2 * f, c[1]], [hp[0] - 10 * f, hp[1] + 6], [hp[0] + f, hp[1] + 2]], ink);
    if (o.belt && !o.mask) { R(g, hp[0] - 3, hp[1] - 2, 7, 2, o.belt); line(g, hp[0] - 2 * f, hp[1], hp[0] - 6 * f, hp[1] + 5, o.belt); }
    const H = B.head, top = () => { disc(g, H[0], H[1], T.head, ink); head_(g, H, f, o.head || 'ren', o.eye || '#ffffff', o.band, ink, o.mask); if (o.helm && o.helm !== 'none') helm_(g, H, f, o.helm, ink, o.mask); };
    if (!o.mask) top();
    limb(hip, fr.k, T.th, ink); limb(fr.k, fr.ft, T.sh, ink); limb(fr.ft, fr.toe, T.toe, ink);
    limb(chest, fr.e, T.ua, ink); limb(fr.e, fr.h, T.fa, ink);
    const hand = fr.h; disc(g, hand[0], hand[1], T.fist, ink);
    if (o.weapon) { const q = aim(pose.ffa + (pose.wr || 0) + (o.spin || 0)); weapon(g, hand, q[0], q[1], o.weapon, ink, o.chain); }
    if (o.mask) { g.head = true; top(); g.head = false; } // (the mask wants to know which pixels are the head)
    return { hand, head: H };
  };
  function head_(g, [x, y], f, kind, eye, band, ink, mask) {
    const E = (dx, dy, w = 2) => R(g, Math.min(x + dx * f, x + (dx + w - 1) * f), y + dy, w, 1, eye);
    if (kind === 'ren') {
      R(g, x - 5, y - 2, 10, 2, band || '#e8302a');
      if (!mask) line(g, x - 5 * f, y - 1, x - 13 * f, y - 3, band || '#e8302a'); if (!mask) line(g, x - 5 * f, y, x - 12 * f, y + 2, band || '#e8302a');
      E(1, 1, 3);
    } else if (kind === 'crow') { poly(g, [[x - 11, y - 1], [x + 11, y - 1], [x, y - 8]], ink); R(g, x - 11, y - 1, 22, 1, ink); E(1, 1, 2); }
    else if (kind === 'oni') { poly(g, [[x - 4, y - 3], [x - 7, y - 10], [x - 2, y - 5]], ink); poly(g, [[x + 4, y - 3], [x + 7, y - 10], [x + 2, y - 5]], ink); E(0, -1, 3); R(g, Math.min(x + f, x + 3 * f), y + 2, 3, 1, eye); }
    else if (kind === 'viper') { line(g, x - 4 * f, y - 3, x - 9 * f, y + 4, ink); line(g, x - 9 * f, y + 4, x - 8 * f, y + 12, ink); line(g, x - 5 * f, y - 3, x - 10 * f, y + 5, ink); R(g, x - 5, y - 1, 10, 1, eye); E(1, 0, 2); }
    else if (kind === 'shogun') { poly(g, [[x - 7, y + 1], [x + 7, y + 1], [x + 5, y - 5], [x - 5, y - 5]], ink); if (!mask) for (let i = -5; i <= 5; i++) P(g, x + i, y - 7 - Math.round(Math.sqrt(Math.max(0, 25 - i * i)) * 0.8), '#ffc030'); E(0, 0, 3); }
    else { // a plain hood, and (K10-B) each act's own: prayer beads (temple), a long scarf (river), a horned brow (dojo). Looks only: the hits are the hood's
      R(g, x - 5, y - 1, 10, 1, '#1e0a12'); E(1, 0, 3); if (mask) return;
      if (kind === 'monk') { for (let i = -4; i <= 4; i += 2) P(g, x + i, y + 6 + (i % 4 ? 0 : 1), '#e0a040'); R(g, x - 4, y - 4, 8, 1, '#e0a040'); }
      if (kind === 'scarf') { const c = '#6a5ae0'; R(g, x - 4, y + 3, 8, 2, c); line(g, x - 4 * f, y + 3, x - 12 * f, y + 1, c); line(g, x - 4 * f, y + 4, x - 14 * f, y + 5, c); }
      if (kind === 'guard') { R(g, x - 5, y - 4, 10, 1, '#e8501a'); line(g, x + 3 * f, y - 5, x + 6 * f, y - 10, '#e8501a'); line(g, x - 3 * f, y - 5, x - 6 * f, y - 10, '#e8501a'); }
    }
  }
  // (K9-O) helms over the head: a cap, an iron helm with a neck guard, a helm with a crescent crest
  function helm_(g, [x, y], f, kind, ink, mask) {
    if (kind === 'cap') { poly(g, [[x - 6, y - 2], [x + 6, y - 2], [x + 4, y - 7], [x - 4, y - 7]], ink); R(g, x - 6, y - 3, 12, 1, '#5a3a2a'); return; }
    poly(g, [[x - 7, y - 1], [x + 7, y - 1], [x + 5, y - 7], [x, y - 9], [x - 5, y - 7]], ink); // the bowl
    poly(g, [[x - 5 * f, y - 1], [x - 10 * f, y + 4], [x - 6 * f, y + 4]], ink); // the neck guard
    R(g, x - 7, y - 2, 14, 1, '#6a6a7a');
    if (mask) return; // (ribbons, belts and crests are ornaments: a blade passes through them)
    if (kind === 'crescent') for (let i = -5; i <= 5; i++) { const h = Math.round(Math.sqrt(Math.max(0, 25 - i * i)) * 0.9); P(g, x + i, y - 9 - h, '#e8e0c0'); if (Math.abs(i) > 2) P(g, x + i, y - 10 - h, '#e8e0c0'); }
    else { line(g, x - 1, y - 9, x - 4, y - 13, '#c8a050'); line(g, x + 1, y - 9, x + 4, y - 13, '#c8a050'); }
  }
  const weapon = function (g, [x, y], a, f, kind, ink = INK, chain) {
    const c = Math.cos(deg(a)) * f, sn = Math.sin(deg(a)), at = (d) => [x + c * d, y + sn * d];
    if (kind === 'katana') { const [ex, ey] = at(MB.BLADE.katana); thick(g, x, y, ex, ey, 0.5, ink); thick(g, x, y, ex, ey, 0, ink); line(g, x + c * 1 + sn * 1, y + sn * 1 + c * 1, ex + sn, ey, ink); const [gx, gy] = at(2); line(g, gx - sn * 3, gy + c * 3, gx + sn * 3, gy - c * 3, ink); line(g, x - c * 4, y - sn * 4, x, y, ink); P(g, ex, ey, GLINT); const [mx, my] = at(16); P(g, mx, my, GLINT); }
    if (kind === 'kama') { const [hx, hy] = at(8); line(g, x, y, hx, hy, ink); const px = f > 0 ? sn : -sn, py = -Math.cos(deg(a)); for (let i = 0; i <= 8; i++) { const t = i / 8, bx = hx + px * 7 * t - c * 3 * t * t, by = hy + py * 7 * t - sn * 3 * t * t; P(g, bx, by, ink); P(g, bx - c, by - sn, ink); } P(g, hx + px * 7 - c * 3, hy + py * 7 - sn * 3, GLINT); }
    if (kind === 'bo') { const [ax, ay] = at(-18), [bx, by] = at(22); thick(g, ax, ay, bx, by, 0.5, ink); line(g, ax + 1, ay, bx + 1, by, ink); }
    if (kind === 'tessen') { for (let i = -3; i <= 3; i++) { const ang = deg(a) + i * 0.24; line(g, x, y, x + Math.cos(ang) * 11 * f, y + Math.sin(ang) * 11, ink); } poly(g, [[x + Math.cos(deg(a) - 0.72) * 11 * f, y + Math.sin(deg(a) - 0.72) * 11], [x + Math.cos(deg(a)) * 12 * f, y + Math.sin(deg(a)) * 12], [x + Math.cos(deg(a) + 0.72) * 11 * f, y + Math.sin(deg(a) + 0.72) * 11], [x, y]], ink); P(g, x + Math.cos(deg(a)) * 12 * f, y + Math.sin(deg(a)) * 12, '#c84a3a'); }
    // (K9-K)
    if (kind === 'knuckle') { const q = [-sn * f, Math.cos(deg(a))], pt = (d, w) => { const e = at(d); return [e[0] + q[0] * w, e[1] + q[1] * w]; }; poly(g, [pt(-1, -2.5), pt(4, -3), pt(4, 3), pt(-1, 2.5)], ink); for (const w of [-2.5, 0, 2.5]) { const e = pt(4, w); P(g, e[0], e[1], '#c8a050'); } const m = pt(5, 0); P(g, m[0], m[1], GLINT); }
    if (kind === 'nunchaku') {
      const [s1, ch, s2] = MB.BLADE.nunchaku, e = at(s1), q = chain ? at(s1 + ch) : [e[0], e[1] + ch], z = chain ? at(s1 + ch + s2) : [e[0], e[1] + ch + s2];
      thick(g, x, y, e[0], e[1], 0.5, ink); line(g, x, y + 1, e[0], e[1] + 1, ink); line(g, e[0], e[1], q[0], q[1], '#b09a8a'); thick(g, q[0], q[1], z[0], z[1], 0.5, ink); line(g, q[0] + 1, q[1] + (chain ? 1 : 0), z[0] + 1, z[1] + (chain ? 1 : 0), ink); P(g, e[0], e[1], '#c8a050'); P(g, q[0], q[1], '#c8a050');
    }
    if (kind === 'spear') {
      const q = [-sn * f, Math.cos(deg(a))], pt = (d, w) => { const e = at(d); return [e[0] + q[0] * w, e[1] + q[1] * w]; }, [a0, a1] = MB.BLADE.spear, p0 = at(a0), p1 = at(a1 - 8), tip = at(a1);
      thick(g, p0[0], p0[1], p1[0], p1[1], 0.5, ink); poly(g, [pt(a1 - 9, 0), pt(a1 - 6, 2.5), tip, pt(a1 - 6, -2.5)], ink); line(g, p1[0], p1[1], tip[0], tip[1], ink); P(g, tip[0], tip[1], GLINT); const m = at(a1 - 5); P(g, m[0], m[1], GLINT); const t0 = at(a1 - 9); line(g, t0[0], t0[1], t0[0] - 2 * f, t0[1] + 3, '#c84a3a');
    }
    if (kind === 'axe') {
      const q = [-sn * f, Math.cos(deg(a))], pt = (d, w) => { const e = at(d); return [e[0] + q[0] * w, e[1] + q[1] * w]; }, [a0, a1, w] = MB.BLADE.axe, p0 = at(a0), p1 = at(a1);
      thick(g, p0[0], p0[1], p1[0], p1[1], 0.5, ink); line(g, p0[0] + 1, p0[1], p1[0] + 1, p1[1], ink);
      for (const s of [1, -1]) { poly(g, [pt(a1 - 6, 0), pt(a1 - 9, s * w), pt(a1 - 4, s * (w + 1)), pt(a1 + 1, s * w), pt(a1 - 2, 0)], ink); const e0 = pt(a1 - 8, s * w), e1 = pt(a1, s * w); if (s > 0) line(g, e0[0], e0[1], e1[0], e1[1], '#c8b8b0'); }
      const gl = pt(a1 - 1, w); P(g, gl[0], gl[1], GLINT);
    }
    if (kind === 'kusari') {
      const len = chain || 14, n = Math.max(4, Math.round(len / 2.2));
      let px0 = x, py0 = y; // (K8-T) links joined up, so the drawn chain is the whole hit line
      for (let i = 0; i < n; i++) { const px1 = x + c * i * 2.2, py1 = y + sn * i * 2.2 + Math.sin(i * 0.9) * (chain ? 1 : 2); line(g, px0, py0, px1, py1, i % 2 ? ink : '#5a3a3a'); px0 = px1; py0 = py1; }
      const [ex, ey] = at(n * 2.2 + 2), [lx, ly] = at((n - 1) * 2.2); line(g, lx, ly, ex, ey, ink); disc(g, ex, ey, 1, ink); /* (K8-T) the last link reaches the sickle */ line(g, ex, ey, ex + 4 * f, ey - 5, ink); line(g, ex + 4 * f, ey - 5, ex + 8 * f, ey - 3, ink); P(g, ex + 8 * f, ey - 3, GLINT);
    }
  };
  // (K10-I) the Training Dummy: a straw man bound with rope on a post, with a rocking foot, two pegs to hit and a long arm that whips round. Painted here, like
  // the fighters, so what you see is what you hit. F.tilt: how far it leans (degrees; it swings back by itself, see dummyTick)
  MB.dummyParts = function (F, k) {
    const X = Math.round(F.x), Y = Math.round(F.y), t = deg(F.tilt || 0), c = Math.cos(t), s = Math.sin(t), at = (x, y) => [X + x * c - y * s, Y - 3 + x * s + y * c];
    const mv = F.st === 'atk' ? F.mv : null, Yw = mv ? MB.turnAt(MB.MOVE_POSE.dummyswing, mv, k == null ? F.mvT : k) : null, u = mv && !Yw ? clamp(((k == null ? F.mvT : k) - mv.start - mv.act) / Math.max(1, mv.rec), 0, 1) : 0, yaw = deg(Yw ? Yw[0] : u * 90 + (mv ? 0 : 90)), L = 27, ax = Math.cos(yaw) * F.face, dy = Math.sin(yaw) * 4;
    return { at, arm: [at(-ax * 9, -27 - dy * 0.35), at(ax * L, -27 + dy)], turn: ax, out: Math.abs(ax) };
  };
  const dummy = function (g, F, o) {
    const p = MB.dummyParts(F, o.k), at = p.at, f = F.face, ink = o.ink, C = (c) => ink || c, pol = (pts, c) => poly(g, pts.map(([x, y]) => at(x, y)), C(c)), lin = (x0, y0, x1, y1, r, c) => { const a = at(x0, y0), b = at(x1, y1); if (r) thick(g, a[0], a[1], b[0], b[1], r, C(c)); else line(g, a[0], a[1], b[0], b[1], C(c)); };
    // the rocking foot: half a barrel full of sand
    pol([[-11, -3], [11, -3], [9, 1], [5, 3], [-5, 3], [-9, 1]], INK); pol([[-9, -2], [9, -2], [7, 1], [-7, 1]], '#6a3c26'); lin(-9, -2, 9, -2, 0, '#9a6238'); lin(-4, -1, -4, 1, 0, '#4a2818'); lin(4, -1, 4, 1, 0, '#4a2818');
    lin(0, -3, 0, -16, 2, INK); lin(0, -3, 0, -16, 1, '#7a4a2c');
    if (p.turn < 0 || p.out < 0.5) arm(); // (behind the body while it points away)
    // the straw body, bound three times, its ends sticking out
    pol([[-6, -13], [6, -13], [8, -22], [8, -32], [5, -37], [-5, -37], [-8, -32], [-8, -22]], INK);
    pol([[-5, -14], [5, -14], [7, -22], [7, -31], [4, -36], [-4, -36], [-7, -31], [-7, -22]], '#c8974a'); pol([[-5 * f, -14], [-1 * f, -14], [-2 * f, -36], [-4 * f, -36], [-7 * f, -31], [-7 * f, -22]], '#a87434');
    for (const [x, y, h] of [[-4, -34, 5], [0, -35, 6], [4, -33, 5], [-5, -27, 4], [2, -26, 4], [5, -24, 5], [-3, -19, 4], [3, -18, 3]]) lin(x, y, x + 0.4, y + h, 0, x * f > 0 ? '#e8c078' : '#8a5a28');
    for (const x of [-6, -3, 0, 3, 6]) lin(x, -13, x * 1.25, -10, 0, '#c8974a');
    lin(-8, -29, 8, -29, 0, '#5a2a20'); lin(-8, -28, 8, -28, 0, '#8a4430'); lin(-8, -20, 8, -20, 0, '#5a2a20'); lin(-7, -19, 7, -19, 0, '#8a4430');
    // the target painted on its chest: a red ring
    if (!o.mask) { const q = at(3 * f, -24); disc(g, q[0], q[1], 3, C('#f0e0c0')); disc(g, q[0], q[1], 2, C('#c8382c')); P(g, q[0], q[1], C('#f0e0c0')); }
    if (!(p.turn < 0 || p.out < 0.5)) arm();
    lin(6 * f, -33, 13 * f, -34, 1, INK); lin(6 * f, -33, 12 * f, -34, 0, '#9a6238'); lin(5 * f, -16, 12 * f, -15, 1, INK); lin(5 * f, -16, 11 * f, -15, 0, '#9a6238'); // the pegs
    // the head: a tied sack with a drawn-on scowl, and a torn red headband
    if (o.mask) g.head = true; const h = at(0, -43); lin(0, -37, 0, -39, 2, INK); disc(g, h[0], h[1], 6, C(INK)); disc(g, h[0], h[1], 5, C('#d8b478')); if (o.mask) { g.head = false; return; }
    pol([[-4 * f, -39], [-5 * f, -44], [-2 * f, -47], [-2 * f, -40]], '#b08848'); lin(-3, -38, 3, -38, 0, '#8a4430');
    pol([[-6, -47], [6, -47], [6, -45], [-6, -45]], '#c8382c'); lin(-6 * f, -46, -11 * f, -44, 0, '#c8382c'); lin(-6 * f, -45, -10 * f, -41, 0, '#a02820');
    lin(0, -44, 2 * f, -43, 0, INK); lin(5 * f, -44, 4 * f, -43, 0, INK); lin(1 * f, -42, 1 * f, -42, 0, INK); lin(4 * f, -42, 4 * f, -42, 0, INK); lin(1 * f, -39, 4 * f, -40, 0, INK);
    for (const x of [-2, 0, 2]) lin(x, -48, x * 1.6, -51, 0, '#e8c078'); // straw out of the top
    function arm() { dummyArm(g, p, ink); }
  };
  const dummyArm = (g, p, ink) => { const [a, b] = p.arm; thick(g, a[0], a[1], b[0], b[1], 2, ink || INK); thick(g, a[0], a[1], b[0], b[1], 1, ink || '#8a5430'); line(g, a[0], a[1] - 1, b[0], b[1] - 1, ink || '#b87a48'); disc(g, b[0], b[1], 3, ink || INK); disc(g, b[0], b[1], 2, ink || '#c8382c'); };
  MB.paint = { ninja, weapon, dummy };

  // the grid: wider than the picture, so nothing falls off it
  const GW = 480, GH = 340, GX = 80, GY = 140, bodyG = new Int32Array(GW * GH), hitG = new Int32Array(GW * GH); let bs = 0, hs = 0;
  const each = (x, y, w, h, fn) => { const x1 = Math.ceil(x + w), y1 = Math.ceil(y + h); for (let j = Math.max(-GY, Math.floor(y)); j < y1 && j < GH - GY; j++) for (let i = Math.max(-GX, Math.floor(x)); i < x1 && i < GW - GX; i++) fn((j + GY) * GW + i + GX, i, j); };
  // (the two pens that run in every fight have their loops written out: they are the busiest lines in the game)
  const bodyPen = { head: false, fillStyle: '', fillRect(x, y, w, h) { const v = bs + (this.head ? 1 : 0), x0 = Math.max(0, Math.floor(x) + GX), x1 = Math.min(GW, Math.ceil(x + w) + GX), y1 = Math.min(GH, Math.ceil(y + h) + GY); for (let j = Math.max(0, Math.floor(y) + GY); j < y1; j++) for (let q = j * GW + x0, e = j * GW + x1; q < e; q++) bodyG[q] = v; } };
  const T_ = { n: 0, x: 0, y: 0, head: 0 };
  const hitPen = { fillStyle: '', fillRect(x, y, w, h) { const x0 = Math.max(0, Math.floor(x) + GX), x1 = Math.min(GW, Math.ceil(x + w) + GX), y1 = Math.min(GH, Math.ceil(y + h) + GY); for (let j = Math.max(0, Math.floor(y) + GY); j < y1; j++) for (let i = x0, q = j * GW + x0; i < x1; i++, q++) { if (hitG[q] === hs) continue; hitG[q] = hs; const v = bodyG[q]; if (v < bs) continue; T_.n++; T_.x += i - GX; T_.y += j - GY; if (v > bs) T_.head++; } } };
  const listPen = (L) => ({ fillStyle: '', fillRect(x, y, w, h) { each(x, y, w, h, (q, i, j) => { L.set(q, [i, j]); }); } });
  // paint a fighter's body (no weapon, no ornaments)
  MB.paintBody = function (g, M, F) { if (F.kind === 'dummy') { dummy(g, F, { mask: true }); return; } const { pose, R, yaw, yawA } = MB.body(M, F); ninja(g, R.hip[0], R.hip[1], pose, { face: F.face, head: F.head, helm: F.helm, mask: true, yaw, yawA }); };
  // paint what an attack hits with at move frame k: the weapon as drawn, or the leg, or the arm
  MB.paintStrike = function (g, M, F, O, k) {
    const mv = F.mv; if (!mv) return;
    if (F.kind === 'dummy') { dummyArm(g, MB.dummyParts(F, k), INK); return; }
    const { pose, spin, both, yawA, R } = MB.body(M, F, k), aim = (a) => MB.aim(a, F.face, yawA), MPk = MB.movePose(mv), T = MB.THICK, L = R.f, l = (a, b, r) => thick(g, a[0], a[1], b[0], b[1], r, INK);
    if (MPk.part === 'leg') { if (F.air) l(R.hip, L.k, T.th); l(L.k, L.ft, T.sh); l(L.ft, L.toe, T.toe); return; } // (in the air the whole leg hits)
    if (MPk.part === 'arm' || !F.weapon) { for (const A of MPk.two ? [L, R.b] : [L]) { l(A.e, A.h, T.fa); disc(g, A.h[0], A.h[1], T.fist, INK); } return; }
    { const q = aim(pose.ffa + (pose.wr || 0) + spin); weapon(g, L.h, q[0], q[1], F.weapon, INK, MB.chainOf(F, O) || undefined); }
    if (F.weapon === 'kama' || F.weapon === 'knuckle') { const q = aim(pose.bfa); weapon(g, R.b.h, q[0], q[1], F.weapon, INK); }
    if (F.weapon === 'knuckle') for (const A of [L, R.b]) l(A.e, A.h, T.fa); // (K9-K) the arm behind the iron hits too
    if (F.weapon === 'bo' && both) weapon(g, R.b.h, pose.bfa + spin + 180, F.face, 'bo', INK);
  };
  // (K10-I) what a fighter holds, as drawn, whether it can hit or not
  MB.paintHeld = function (g, M, F, O) {
    if (!F.weapon) return; const { pose, yawA, R } = MB.body(M, F), q = MB.aim(pose.ffa + (pose.wr || 0), F.face, yawA); weapon(g, R.f.h, q[0], q[1], F.weapon, INK, MB.chainOf(F, O) || undefined);
    if (F.weapon === 'kama' || F.weapon === 'knuckle') { const z = MB.aim(pose.bfa, F.face, yawA); weapon(g, R.b.h, z[0], z[1], F.weapon, INK); }
  };
  // is it inside O? Told by the lines of the weapon and the body (painting both, for two fighters and every try, took four times as long as the whole step)
  MB.heldSegs = (M, F, O) => { if (!F.weapon) return []; const { pose, yawA, R } = MB.body(M, F), t = (h, a) => { const q = MB.aim(a, F.face, yawA); return MB.bladeSegs(F.weapon, h, q[0], q[1], MB.chainOf(F, O) || undefined); }; return F.weapon === 'kama' || F.weapon === 'knuckle' ? t(R.f.h, pose.ffa + (pose.wr || 0)).concat(t(R.b.h, pose.bfa)) : t(R.f.h, pose.ffa + (pose.wr || 0)); };
  const segsNear = (S, O) => S.some((g) => Math.max(g[0], g[2]) > O.x - MB.CLEAR.wide && Math.min(g[0], g[2]) < O.x + MB.CLEAR.wide);
  // how far F has to carry its weapon away so that it is not drawn inside O: the least that does it, taken up quickly and let go slowly
  function keepClear(M, F, O) {
    const K = MB.CLEAR; let to = 0, side = F.clrS || -1;
    if (F.weapon && K.states.includes(F.st) && Math.abs(F.x - O.x) < K.near && O.st !== 'ko' && clearW(F, F.mvT) > 0) {
      const was = F.clr; F.clr = 0; let hurt = null; const inside = () => { const S = MB.heldSegs(M, F, O); if (!segsNear(S, O)) return false; hurt = hurt || (O.kind === 'dummy' ? [[O.x, O.y - 4, O.x, O.y - 36, 7], [O.x, O.y - 43, O.x, O.y - 43, 5]] : MB.hurtSegs(M, O)); return !!MB.touch(S, hurt); };
      if (inside()) { to = 1; search: for (const u of K.tries) for (const sd of was > 0.1 ? [side] : [-1, 1]) { F.clr = u; F.clrS = sd; if (!inside()) { to = u; side = sd; break search; } } }
      F.clr = was;
    }
    if (to > 0 || F.clr > 0) F.clrS = side; F.clr = clamp(F.clr + clamp(to - F.clr, -K.off, K.on), 0, 1);
  }
  // start a test against D's body, then try the strike at frame k: null, or { x, y (the middle of the shared pixels), head: on the head? }
  const maskBody = (M, D) => { bs += 2; MB.paintBody(bodyPen, M, D); };
  const maskHit = (M, A, D, k) => { hs++; T_.n = T_.x = T_.y = T_.head = 0; MB.paintStrike(hitPen, M, A, D, k); return T_.n ? { x: T_.x / T_.n, y: T_.y / T_.n, n: T_.n, head: T_.head >= T_.n * MB.HIT.headPart } : null; };
  MB.contact = (M, A, D, k) => { maskBody(M, D); return maskHit(M, A, D, k == null ? A.mvT : k); };
  // a thrown thing (a disc) against the drawn body
  const maskDisc = (M, s, D) => { maskBody(M, D); hs++; T_.n = T_.x = T_.y = T_.head = 0; disc(hitPen, s.x, s.y, s.mv.w, INK); return T_.n ? [T_.x / T_.n, T_.y / T_.n] : null; };

  /* ---------- a fighter and a match ---------- */
  function fighter(o, side, x) {
    const hp = o.hp;
    return { kind: o.kind || null, dodgeT: 0, gT: 0, gu: 0, gy: 0, ga: 0, gdir: 0, esc: 0, safeT: 0, cmN: 0, cmT: 0, cmD: 0, tilt: 0, tiltV: 0, idleT: 0, clr: 0, clrS: -1, side, name: o.name, head: o.head || 'ren', eye: o.eye || '#ffffff', weapon: o.weapon || null, ranged: o.ranged === 'none' ? null : MB.RANGED[o.ranged] ? o.ranged : 'star', /* (K9-J) 'none': throwing is not unlocked */ helm: 'none', edge: 0, guardF: -99, hitN: 0, rehit: 0, helmG: 0, art: MB.artOf(o.weapon, o.art), mult: o.mult || 1,
      x, y: MB.FLOOR, vx: 0, vy: 0, face: side ? -1 : 1, hp, max: hp, ki: 0, st: 'idle', stT: 0, mv: null, mvT: 0, mvId: 0, hitDone: false,
      inv: 0, cool: 0, air: false, airAtk: false, guard: null, nearK: 0, stepK: 0, pushT: 0, grabT: 0, walled: false, bv: 0, hitAt: null, fallK: null, bounceK: null, heat: 0, winded: 0, lastMv: null, free: false, gd: MB.GUARD.max, gdT: 0, dropF: -99, sideQ: false, lastBlow: null, flash: 0, ai: null, combo: 0, landed: null, rune: null, runeT: 0, fx: { burn: 0, frost: 0, weak: 0 }, pk: {} };
  }
  MB.makeMatch = function (o) {
    const def = o.def || MB.FIGHTS[(o.n || 1) - 1], armor = /* (K9-R, K9-S) o.def: a made-up fighter (Survival, Duels) */ MB.ARMOR[clamp(o.armor | 0, 0, MB.ARMOR.length - 1)];
    const rule = o.rule || null, bare = rule === 'bare'; // (K9-B) a Trial's rule (none in the duels)
    const helm = MB.HELMS[clamp(o.helm | 0, 0, MB.HELMS.length - 1)]; // (K9-O)
    const GR = MB.GEAR, up = (k) => clamp(((o.gear || {})[k]) | 0, 0, (GR[k] || GR.throw).steps.length); // (K10-R) upgraded gear: { armor, helm, star, kunai, ring }: steps bought
    const p = fighter({ name: 'Ren', head: 'ren', eye: '#ffffff', weapon: bare ? null : o.weapon || 'katana', ranged: o.ranged, hp: 100 + armor.hp + helm.hp + up('armor') * GR.armor.hp + (helm.hp ? up('helm') * GR.helm.hp : 0) }, 0, 110); p.helmG = helm.hp ? Math.min(1, helm.guard + up('helm') * GR.helm.guard) : helm.guard; p.helm = helm.id;
    { const u = up(p.ranged || 'star'); if (u) p.tmult = 1 + u * GR.throw.dmg; } // (K10-R) the upgrades of what you throw
    for (const id of o.perks || []) if (MB.PERKS.some((k) => k.id === id)) p.pk[id] = true; // (K9-P) your perks
    const fg = MB.FORGE[clamp(o.up | 0, 0, MB.FORGE.length) - 1]; if (fg) p.wmult = 1 + fg.dmg; // (K9-A) a forged weapon
    const Z = MB.EASE[o.diff] || {}; // (K10-I) gentler on Easy and Normal
    const e = fighter(bare ? Object.assign({}, def, { weapon: null, art: null }) : def, 1, 210);
    if (!o.dojo) { e.max = e.hp = Math.max(1, Math.round(e.hp * (Z.hp || 1))); e.mult = Math.round(e.mult * (Z.mult || 1) * 100) / 100; }
    // (K9-N) a rune: yours if you bought it for this weapon (o.rune), the duel's if it has one
    const runeOf = (F) => (MB.WEAPONS[F.weapon] || {}).rune || null; if (o.rune && !bare) p.rune = runeOf(p); if (def.rune && !bare) e.rune = runeOf(e);
    if ((rule === 'gauntlet' || rule === 'survival') && o.hp0 > 0) p.hp0 = Math.min(p.max, o.hp0), p.hp = p.hp0; // (K9-B) health carried from the fight before
    const M = { guard: !!o.guard, /* (K10-R) BLOCKING: NEW (MB.GUARD) */ long: !!o.long, /* (K10-R) the computer has its long attacks too */ combos: o.combos !== false, /* (K10-I) combo attacks (a blow cut short by the next one, second blows, weapon specials), for both. The screen passes the setting, off at first */ think: Z.think || 1, esc: Z.esc || MB.GRAB.esc, hold: Z.hold || 1, grabX: Z.grab || 1, dojo: o.dojo ? Object.assign({ dummy: 'still', ki: false, dealt: 0, hits: 0, best: 0, bestD: 0, last: '' }, o.dojo) : null, deep: !!o.deep, /* (K10-G) the wall rule, on in real duels */ luck: MB.rng(((o.seed || 1) * 7919 + 13) | 0), runeRng: MB.rng(((o.seed || 1) * 104729 + 7) | 0), first: false, rule, need: rule === 'gauntlet' || rule === 'survival' ? 1 : 2, roundLen: rule === 'rush' ? MB.TRIAL_RULE.rushRound : F_.round, kiX: rule === 'rush' ? MB.TRIAL_RULE.rushKi : 1, n: def.n, def, p, e, seed: o.seed || 1, rng: MB.rng(o.seed || 1), f: 0, ids: 0, round: 1, wins: [0, 0], clock: rule === 'rush' ? MB.TRIAL_RULE.rushRound : F_.round,
      phase: 'intro', phaseT: F_.intro, over: null, shots: [], events: [], skill: clamp(def.skill + (MB.DIFF[o.diff] || 0), 0.05, 0.95), botSkill: o.botSkill == null ? 0.8 : o.botSkill,
      pHitRound: false, roundWinner: -1, why: null,
      stats: { dealt: 0, taken: 0, stars: 0, flawless: 0, artFinish: 0, comeback: 0, rounds: [] } };
    if (M.dojo) { M.phase = 'fight'; p.x = 130; e.x = MB.DOJO.home; } else M.events.push({ k: 'round', n: 1 });
    return M;
  };
  function resetRound(M) {
    for (const F of [M.p, M.e]) { F.x = F.side ? 210 : 110; F.y = MB.FLOOR; F.vx = F.vy = 0; F.face = F.side ? -1 : 1; F.hp = F.hp0 || F.max; F.st = 'idle'; F.stT = 0; F.mv = null; F.air = false; F.inv = 0; F.cool = 0; F.guard = null; F.lastBlow = null; F.ai = null; F.combo = 0; F.landed = null; F.fx = { burn: 0, frost: 0, weak: 0 }; F.runeT = 0; F.lightUsed = false; F.heat = 0; F.winded = 0; F.gd = MB.GUARD.max; F.gdT = 0; F.dropF = -99; F.lastMv = null; F.bounceK = null; F.edge = 0; F.guardF = -99; F.dodgeT = F.gT = F.gu = F.gy = F.ga = F.esc = F.safeT = F.cmN = F.cmT = F.cmD = F.clr = 0; }
    M.shots = []; M.first = false; M.clock = M.roundLen || F_.round; M.phase = 'intro'; M.phaseT = F_.intro; M.pHitRound = false; M.events.push({ k: 'round', n: M.round });
  }

  /* ---------- one step (1/60 s). inP / inE: what each fighter presses; leave one out and the computer plays it ---------- */
  MB.step = function (M, inP, inE) {
    if (M.phase === 'over') return;
    if (M.stop > 0) { M.stop--; return; } // (K8-Z) hit-stop: the world holds still for a moment when a blow lands
    M.f++; for (const F of [M.p, M.e]) { F.ox = F.x; F.oy = F.y; } // (K10-I) where they stood: a blade is swept along the way they moved
    if (M.phase === 'intro') { if (--M.phaseT <= 0) { M.phase = 'fight'; M.events.push({ k: 'fight' }); } }
    else if (M.phase === 'fight') { if (M.dojo) dojoTick(M); else if (--M.clock <= 0) timeUp(M); }
    else if (M.phase === 'ko') { if (--M.phaseT <= 0) { afterRound(M); if (M.phase === 'over') return; } }
    const live = M.phase === 'fight', bot = (F, O, sk) => { const I = MB.ai(M, F, O, sk); I.ai = sk; return I; };
    const ip = live ? inP || bot(M.p, M.e, M.botSkill) : MB.NONE, ie = live ? inE || (M.dojo ? MB.dummyAI(M, M.e, M.p) : bot(M.e, M.p, M.skill)) : MB.NONE;
    control(M, M.p, M.e, ip); control(M, M.e, M.p, ie);
    runeTick(M, M.p, M.e); runeTick(M, M.e, M.p); // (K9-N)
    physics(M.p, M); physics(M.e, M); grabTick(M, M.p, M.e); grabTick(M, M.e, M.p); separate(M);
    for (const F of [M.p, M.e]) { if (F.safeT > 0) F.safeT--; if (F.cmT > 0 && --F.cmT === 0) F.cmN = F.cmD = 0; if (F.kind === 'dummy') dummyTick(F); } // (K10-I)
    if (M.guard) for (const F of [M.p, M.e]) guardTick(M, F); // (K10-R)
    for (const F of [M.p, M.e]) F.stepK = clamp((F.stepK || 0) + (!F.air && (F.st === 'walk' || F.st === 'block') && Math.abs(F.vx) > 0.05 ? MB.WALK.ease : -MB.WALK.ease), 0, 1); // (K10-G) stepping eases in and out
    { const N = MB.FEEL.near, u = clamp((N[0] - Math.abs(M.p.x - M.e.x)) / (N[0] - N[1]), 0, 1); for (const F of [M.p, M.e]) F.nearK += clamp(u - F.nearK, -0.12, 0.12); } // (K10-B)
    keepClear(M, M.p, M.e); keepClear(M, M.e, M.p); // (K10-I)
    settle(M, M.p); settle(M, M.e); // (K9-Q)
    for (const F of [M.p, M.e]) if (F.thud) { F.thud = false; M.events.push({ k: 'thud', side: F.side, x: F.x, y: F.y }); } // (K9-F)
    melee(M, M.p, M.e); melee(M, M.e, M.p);
    shots(M);
    if (M.phase === 'fight' && (M.p.hp <= 0 || M.e.hp <= 0)) ko(M);
  };

  // (K9-Q) a new state (or a new move) starts from the pose shown last frame and eases into its own over a few frames
  function settle(M, F) {
    const key = stKey(F);
    if (key !== F.blKey) {
      const FE = MB.FEEL, n = F.st === 'atk' && F.mv ? Math.min(FE.blend, F.mv.start) : F.st === 'hurt' || F.st === 'bstun' ? FE.hit : F.st === 'rise' ? 0 /* (K10-G) getting up starts from lying as it is */ : FE.blend;
      F.bl = F.shown && n > 0 ? { p: F.shown.p, hip: F.shown.hip, n, N: n } : null; F.blKey = key;
    } else if (F.bl && --F.bl.n <= 0) F.bl = null;
    const r = MB.poseOf(F, M.f / 60, !!M.calm); F.shown = { p: r.p, hip: r.hip, yaw: r.yaw, yawA: r.yawA };
  }
  // (K9-V) the direction of an attack, the eight ways: n f b u d, and the diagonals uf ub df db (f = toward the enemy)
  const dirOf = (I, holdF, holdB, up) => (up ? (holdF ? 'uf' : holdB ? 'ub' : 'u') : I.down ? (holdF ? 'df' : holdB ? 'db' : 'd') : holdF ? 'f' : holdB ? 'b' : 'n');
  MB.dirOf = dirOf;
  // (K10-R) the move of a button and a direction. I.long (the screen, and a computer that asks for it): Punch while moving toward them is the weapon's long attack
  const pick = (F, I, btn, dir) => (btn === 'punch' && dir === 'f' && I.long && MB.longOf(F)) || MB.moveFor(F, btn, dir);
  const guarding = (F) => F.st === 'block' || F.st === 'cblock' || F.st === 'bstun';
  function guardTick(M, F) { // the guard fills up again when it has been left alone for a moment
    const G = MB.GUARD, g = guarding(F); if (F.wasG && !g) F.dropF = M.f; F.wasG = g;
    if (F.gdT > 0) F.gdT--; else if (F.gd < G.max && F.st !== 'hurt' && F.st !== 'down') F.gd = Math.min(G.max, F.gd + (g ? G.held : G.fill));
  }
  function control(M, F, O, I) {
    // (K10-B) spam protection: the breath comes back by itself; out of breath, no attacks (walking, blocking, jumping and the Shadow Art still work)
    if (F.winded > 0) { if (--F.winded === 0) F.heat = MB.SPAM.after; I = Object.assign({}, I, { punch: false, kick: false, weapon: false, throw: false }); }
    else if (F.heat > 0) F.heat = Math.max(0, F.heat - 1 / MB.SPAM.cool);
    F.autoB = !!I.auto && !(F.winded > 0); /* (K10-C) the standing guard; out of breath, there is none */ F.free = false; if (F.landT > 0) F.landT--; if (F.inv > 0) F.inv--; if (F.cool > 0) F.cool--; if (F.flash > 0) F.flash--;
    const toward = O.x >= F.x ? 1 : -1;
    const holdF = toward > 0 ? I.right : I.left, holdB = toward > 0 ? I.left : I.right;
    // (K8-Z) the input asks for a roll (toward) or a back flip (the screen turns a double tap into it; the computer asks straight out)
    const roll = !!I.roll, flip = !!I.flip;
    if (O.st !== 'hurt' && O.st !== 'down' && O.st !== 'bstun' && F.st !== 'atk') F.combo = 0;
    if (F.dodgeT > 0) F.dodgeT--; // (K10-I) the wait between dodges
    if (F.st === 'hold' || F.st === 'heave' || F.st === 'held') { grabbing(M, F, O, I); return; } // (K10-I)
    if (F.st === 'wallk') { // (K10-I) on the wall, then off it: an arc back over the room (a jump like any other: one attack in it)
      const K = MB.KICKOFF; if (--F.stT > 0) { F.y = MB.FLOOR - K.up * Math.sin(Math.PI / 2 * (1 - F.stT / K.cling)); return; }
      F.st = 'jump'; F.air = true; F.airAtk = false; F.y = MB.FLOOR - K.up; F.vx = F.jdir * K.vx; F.vy = K.vy; F.jT = 0; F.inv = Math.max(F.inv, K.inv); return;
    }
    if ((F.st === 'roll' || F.st === 'flip') && (F.rollDir < 0 ? F.x <= MB.LEFT + 0.5 : F.x >= MB.RIGHT - 0.5)) { // (K10-I) a dodge into the wall: run up it and spring off
      const K = MB.KICKOFF; F.st = 'wallk'; F.stT = K.cling; F.jdir = -F.rollDir; F.face = F.jdir; F.vx = 0; F.inv = K.cling + K.inv; F.dodgeT = F_.dodgeWait; M.events.push({ k: 'wallkick', side: F.side, x: F.x - F.jdir * 14, y: MB.FLOOR - K.up }); return;
    }
    if (F.st === 'roll' || F.st === 'flip') { // (K8-Z) rolling or flipping: no control until it ends
      const R = F_[F.st], k = R.t - F.stT, gh = F.pk && F.pk.ghost ? MB.PERK.ghost : 0; F.vx = toward0(F) * R.v; if (k === R.inv[1] + gh) F.inv = 0; // (K9-P) Ghost Step
      if (--F.stT > 0) return; F.st = 'idle'; F.vx = 0; F.dodgeT = F_.dodgeWait;
    }
    if (F.st === 'hurt' || F.st === 'bstun' || F.st === 'down' || F.st === 'rise' || F.st === 'lag') {
      if (F.st === 'down' && F.air) return;
      if (--F.stT > 0) return;
      if (F.st === 'down') { F.st = 'rise'; F.stT = 16; F.inv = 20; return; }
      F.st = F.air ? 'jump' : 'idle'; F.guard = null;
    }
    if (F.st === 'ko' || F.st === 'win') return;
    if (F.st === 'atk') {
      // (K8-U) Up pressed just after the button (in its first MB.FIGHT.upLate frames) still makes it the up move
      const mv = F.mv;
      // (K9-J) the same for any direction pressed a moment after the button (I.late: only for a person's hands, not the computer's)
      if (I.late && mv && mv.btn && mv.btn !== 'throw' && mv.dir === 'n' && !mv.follow && !F.air && F.mvT < F_.upLate && (holdF || holdB || I.down)) { const k = F.mvT, d = dirOf(I, holdF, holdB, false); start(M, F, pick(F, I, mv.btn, d), mv.btn, d); F.mvT = k; attack(M, F, O); return; }
      if (I.up && mv && mv.btn && mv.btn !== 'throw' /* (K10-Y) a grab has no up move: this stopped the game */ && (mv.dir || '')[0] !== 'u' && !mv.air && F.mvT < F_.upLate) { const k = F.mvT, d = dirOf(I, holdF, holdB, true); start(M, F, MB.moveFor(F, mv.btn, d), mv.btn, d); F.mvT = k; }
      // (K10-R) the Side Kick: Kick again during a kick with Down held (I.side: the screen). Pressed at once, the Low Kick turns into it; pressed later it comes out of it.
      // Combos on or off; only from the plain Low Kick (the Leg Sweep and the Low Spin Kick stay what they are), and never after a block
      if (I.side && mv && mv.btn === 'kick' && mv.dir === 'd' && !mv.follow && !F.air && F.landed !== 'block') {
        if (I.kick) F.sideQ = true;
        if (F.sideQ && (F.mvT < mv.start - 1 || F.mvT >= mv.start + mv.act)) { F.face = toward; start(M, F, 'sidethrust', 'kick', mv.dir); F.mv.follow = true; return; } // (two presses, two breaths: kicking low and sideways over and over tires you like any other mashing)
      }
      // (K9-V) a follow-up: the same button again (from just before the strike) brings the second blow once the first is out
      const fol = M.combos ? MB.followOf(F, mv) : null; // (K10-I) only with combo attacks on
      if (fol && !F.air && F.landed !== 'block') { // a blocked first blow has no second: you are open (K9-U)
        if (!F.folQ) { for (const b of ['weapon', 'kick', 'punch']) if (I[b] && fol[b] && F.mvT >= MB.FOLLOW_FROM) F.folQ = b; }
        if (F.folQ && F.mvT >= mv.start + mv.act) { const b = F.folQ; F.face = toward; start(M, F, fol[b], b, mv.dir); F.mv.follow = true; return; }
      }
      // (K8-Z) a combo: a move that hit can be cut short by the next press once its strike is over
      const btn = I.weapon ? 'weapon' : I.kick ? 'kick' : I.punch ? 'punch' : null;
      if (M.combos && btn && mv && F.landed === 'hit' && !mv.air && !mv.proj && F.mvT >= mv.start + mv.act && F.combo < F_.chain && mv.name !== 'art' && mv.name !== 'throw') {
        const dir = dirOf(I, holdF, holdB, I.upH), nx = pick(F, I, btn, dir); F.face = toward;
        // (K9-U) a chain must change moves: the same move only MB.SMART.same times in a row (jab, jab, then a kick or the blade)
        const same = nx === mv.name ? (F.sameN || 1) + 1 : 1;
        if (same <= MB.SMART.same) { start(M, F, nx, btn, dir); F.sameN = same; return; }
      }
      attack(M, F, O); return;
    }
    // (K8-U) a jump starts with a short crouch (MB.FIGHT.squat frames): an attack pressed in it is the Up attack instead
    let upNow = false;
    if (F.st === 'squat') {
      if (!(I.punch || I.kick || I.weapon)) {
        if (I.right || I.left) F.jdir = I.right ? 1 : -1; // (K9-V) a direction pressed any time in the crouch counts (Up first, then toward, is fine)
        if (--F.stT > 0) return;
        F.face = toward; F.air = true; F.vy = F_.jumpV; F.vx = F.jdir * F_.jumpX; F.st = 'jump'; F.airAtk = false; F.jT = F.jdir ? 0 : MB.JUMP.late; M.events.push({ k: 'jump', side: F.side }); return;
      }
      upNow = true; F.st = 'idle';
    }
    F.free = true;
    if (F.kind === 'dummy' && !F.air) { F.face = toward; F.st = 'idle'; F.vx = 0; if (I.swing) start(M, F, 'dummyswing'); else if (I.hop) { F.st = 'walk'; F.vx = I.hop * 0.7; } return; } // (K10-I)
    if (F.air) {
      // (K9-V) a straight jump can still be turned into a jump toward or away in its first MB.JUMP.late frames
      if (F.st === 'jump' && !F.jdir && F.jT > 0) { F.jT--; if (I.right || I.left) { F.jdir = I.right ? 1 : -1; F.vx = F.jdir * F_.jumpX; F.jT = 0; } }
      // (K10-I) one attack a jump, and there are two, on any attack button: with Left or Right held (or in a jump that goes that way) the Flying Side
      // Kick, that way; otherwise (Up, or nothing held in a straight jump) the Rising Moon Kick. No weapons in a jump (K9-J).
      if (!F.airAtk && (I.kick || I.punch || I.weapon)) { const s = I.right ? 1 : I.left ? -1 : I.upH ? 0 : F.jdir || 0, d = s ? 'as' : 'a'; F.face = s || toward; start(M, F, MB.moveFor(F, 'kick', d), 'kick', d); }
      return;
    }
    if (M.phase !== 'fight') { F.st = 'idle'; F.vx = 0; F.face = toward; return; }
    if (I.art && F.ki >= 100) { F.ki = 0; start(M, F, 'art'); return; }
    F.face = toward;
    const dir = dirOf(I, holdF, holdB, upNow || I.upH);
    if (I.throw && canThrow(F, O)) { F.botG = I.ai != null; start(M, F, 'throw', 'throw', 'f'); return; } // (K10-I) a grab needs nothing bought // (K8-Z) close up a throw grabs. (K9-J) on the Throw button (was toward + Punch, which is now always a strike)
    if ((roll || flip) && !upNow && !(F.dodgeT > 0)) { const R = F_[roll ? 'roll' : 'flip']; F.st = roll ? 'roll' : 'flip'; F.stT = R.t; F.rollDir = roll ? toward : -toward; F.inv = R.inv[1] + (F.pk && F.pk.ghost ? MB.PERK.ghost : 0); F.vx = F.rollDir * R.v; M.events.push({ k: F.st, side: F.side }); return; }
    if (I.weapon) { start(M, F, MB.moveFor(F, 'weapon', dir), 'weapon', dir); return; }
    if (I.kick) { start(M, F, MB.moveFor(F, 'kick', dir), 'kick', dir); return; }
    if (I.punch) { start(M, F, pick(F, I, 'punch', dir), 'punch', dir); return; }
    if (I.throw && F.ranged && F.cool === 0) { F.cool = (MB.RANGED[F.ranged] || {}).cool || F_.starCool; start(M, F, 'toss'); return; }
    if (I.up) { F.st = 'squat'; F.stT = F_.squat; F.jdir = I.right ? 1 : I.left ? -1 : 0; F.vx = 0; return; }
    const hand = M.guard && !!I.block; // (K10-R) the Block button: a guard that stands its ground, with Down a low one
    if ((holdB || hand) && F.st !== 'block' && F.st !== 'cblock') F.guardF = M.guard && M.f - F.dropF < MB.GUARD.again ? -99 : I.ai != null && (M.f * 37 + F.side * 11) % 100 >= I.ai * MB.EDGE.ai * 100 ? -99 : M.f; // (the computer times it only now and then, more with skill) // (K9-J) when the guard went up
    if (I.down) { F.st = holdB || hand ? 'cblock' : 'crouch'; F.vx = 0; return; }
    if (hand) { F.st = 'block'; F.vx = 0; return; }
    if (holdB) { F.st = 'block'; F.vx = O.st === 'atk' && O.mv && !O.mv.proj && O.mvT < O.mv.start + O.mv.act ? 0 : -toward * F_.backWalk; return; } // (K9-U) a guard against a blow on its way stands its ground
    if (I.grab) { F.botG = false; F.pushT = holdF && canThrow(F, O) ? (F.pushT || 0) + 1 : 0; if (F.pushT >= MB.GRAB.hold && M.f >= (F.grabT || 0)) { F.grabT = M.f + MB.GRAB.cool; start(M, F, 'throw', 'throw', 'f'); return; } } // (K10-G) walk into them and keep pushing: a grab
    if (holdF) { F.st = 'walk'; F.vx = toward * F_.walk; return; }
    F.st = 'idle'; F.vx = 0;
  }
  function start(M, F, name, btn, dir) {
    F.pushT = 0;
    const chained = F.st === 'atk' && F.landed === 'hit';
    F.combo = chained ? F.combo : 0; F.landed = null; F.folQ = null; F.sideQ = false; if (!chained) F.sameN = 1; // (K9-U); (K9-V) folQ: a follow-up pressed
    F.st = 'atk'; F.mv = MB.move(F, name); if (F.fx && F.fx.frost > 0) { const k = MB.RUNES.frost.k; F.mv.start = Math.round(F.mv.start * k); F.mv.rec = Math.round(F.mv.rec * k); } /* (K9-N) chilled */ F.mv.btn = btn; F.mv.dir = dir; F.mvT = 0; F.mvId = ++M.ids;
    if (name !== 'art' && M.phase === 'fight') { // (K10-B) each attack costs breath, the same one again costs more
      const S = MB.SPAM; const L = F.lastMv || []; F.heat += S.one + (L.includes(name) ? S.same : 0); F.lastMv = [name, L[0]]; /* (one of the last two: a kick and its second kick, over and over, is the same trick) */
      if (F.heat >= S.tired) { F.mv.tired = true; F.mv.start = Math.round(F.mv.start * S.slow); F.mv.rec = Math.round(F.mv.rec * S.slow); }
      if (F.heat >= S.max) { F.heat = S.max; F.winded = S.rest + F.mv.start + F.mv.act + F.mv.rec; M.events.push({ k: 'winded', side: F.side, x: F.x, y: F.y - 46 }); }
    } F.hitDone = false; F.bounceK = null; F.hitN = 0; F.rehit = 0; F.mv.chk = false; F.guard = null;
    if (!F.air) F.vx = 0;
    if (F.mv.air) F.airAtk = true;
    if (F.mv.smoke) F.inv = F.mv.start + 2;
    M.events.push({ k: name === 'art' ? 'art' : 'swing', side: F.side, name, kind: F.mv.kind, weapon: !!F.mv.weapon });
  }
  function attack(M, F, O) {
    const mv = F.mv; F.mvT++;
    const on = F.mvT >= mv.start && F.mvT < mv.start + mv.act;
    if (mv.dash && !F.air) F.vx = on ? F.face * mv.dash : 0;
    if (mv.lift && F.air && F.mvT === 1) { F.vx *= 0.3; if (F.vy > -mv.lift) F.vy = Math.max(-mv.lift, F.vy - mv.lift); } // (K10-I) the kick straight up carries you up a little, and stops you drifting
    if (mv.away && !F.air) F.vx = F.mvT > mv.start && F.mvT < mv.start + mv.act + mv.rec * 0.45 ? -F.face * mv.away : 0; // (K9-J) strikes, then slides back out of reach
    if (mv.drift && F.air && F.mvT === 1) { // (K9-J) an air kick carries you into them: fast enough to get there, slow enough not to sail over
      const h = MB.FLOOR - F.y, left = (-F.vy + Math.sqrt(F.vy * F.vy + 2 * F_.grav * Math.max(0, h))) / F_.grav; // frames until the floor
      F.vx = F.face * clamp(((O.x - F.x) * F.face > 0 ? (O.x - F.x) * F.face - MB.JUMP.aim : 999) / Math.max(6, left * 0.75), 0.15, Math.max(mv.drift, Math.abs(F.vx))); // (K10-I) kicked away from them, it just flies
    }
    if (F.mvT === mv.start + mv.act + Math.round(mv.rec * MB.FEEL.tail)) avoided(M, F, O);
    if (mv.step && !F.air) F.vx = F.mvT < mv.start + mv.act ? F.face * mv.step : 0; // (K8-U) a move that steps in or back
    if (mv.smoke && F.mvT === Math.floor(mv.start * 0.6)) {
      const side = O.x >= F.x ? 1 : -1; let nx = O.x + side * 26;
      if (nx < MB.LEFT + 6 || nx > MB.RIGHT - 6) nx = O.x - side * 26;
      F.x = clamp(nx, MB.LEFT, MB.RIGHT); F.face = O.x >= F.x ? 1 : -1; M.events.push({ k: 'smoke', x: F.x, side: F.side });
    }
    if (mv.proj && F.mvT === mv.start) {
      const P = mv.proj; M.shots.push(Object.assign({ owner: F.side, x: F.x + F.face * 14, vx: F.face * P.v, life: 140, mv: Object.assign({ name: mv.name, ki: mv.ki }, P) }, { y: MB.FLOOR - P.y }));
      M.events.push({ k: 'shot', kind: P.kind, side: F.side });
    }
    if (F.mvT >= mv.start + mv.act + mv.rec) { F.mv = null; F.st = F.air ? 'jump' : 'idle'; F.vx = F.air ? F.vx : 0; }
  }
  // (K9-J) a blow has run out without touching anyone: if O was in its reach and got out of the way (ducked, jumped, rolled, flipped or stepped
  // back), O has the edge: for MB.EDGE.t frames O's next clean blow is a sure CRITICAL
  function avoided(M, F, O) {
    const mv = F.mv; if (F.hitN || F.hitDone || mv.chk || mv.proj || mv.grab || mv.name === 'art' || M.phase !== 'fight') return; mv.chk = true;
    const dodge = O.air ? O.st === 'jump' || O.st === 'atk' : O.st === 'roll' || O.st === 'flip' || O.st === 'crouch' || O.st === 'cblock' || O.st === 'squat' || (O.st === 'block' && O.vx * F.face > 0);
    if (dodge && Math.abs(O.x - F.x) <= MB.moveReach(F, mv.name) + MB.EDGE.room) { O.edge = M.f + MB.EDGE.t; M.events.push({ k: 'dodge', side: O.side, x: O.x, y: O.y - 46 }); }
  }
  function physics(F, M) {
    F.x += F.vx;
    if (F.air) {
      F.vy += F.st === 'down' ? MB.DOWN.grav : F_.grav * (Math.abs(F.vy) < F_.hang[0] ? F_.hang[1] : 1); F.y += F.vy; // (K9-J) a jump hangs a little at the top
      if (F.y >= MB.FLOOR && F.st === 'down' && !F.bounced && F.vy > MB.DOWN.bounceMin) { // (K9-F) a knocked-down body bounces once
        F.y = MB.FLOOR; F.vy = -F.vy * MB.DOWN.bounce; F.vx *= 0.6; F.bounced = true; F.thud = true; F.bv = F.vy; F.fallK = 0; /* (K10-G) how hard it came back up: the flop of the bounce is drawn from it */
      } else if (F.y >= MB.FLOOR) {
        F.y = MB.FLOOR; F.air = false; F.vy = 0;
        if (F.st === 'atk' && F.mv && F.mv.air && !F.landed && F.mvT >= F.mv.start) { F.st = 'lag'; F.stT = MB.JUMP.missLag; F.mv = null; } // (K9-J) an air attack that met nothing lands heavy
        if (F.st === 'jump' || (F.st === 'atk' && F.mv && F.mv.air)) { F.st = 'idle'; F.mv = null; F.landT = MB.ANIM.land; } // (K9-H) knees give a little
        if (F.st !== 'down') F.vx = 0;
      }
    } else if (F.st !== 'walk' && F.st !== 'block' && !(F.st === 'atk' && F.mv && (F.mv.dash || F.mv.step || F.mv.away))) F.vx *= 0.82;
    if (Math.abs(F.vx) < 0.02) F.vx = 0;
    if (F.st === 'down') F.fallK = F.air ? Math.max(F.fallK || 0, fallNow(F)) : null; // (K10-G) how far through its fall a body is drawn: forward only
    if (M && M.deep && F.st === 'down' && F.air && !F.walled && Math.abs(F.vx) > MB.WALL.v && (F.x <= MB.LEFT || F.x >= MB.RIGHT)) { // (K10-G) flung into the wall
      F.walled = true; const dmg = F.hp > 0 && M.phase === 'fight' ? Math.max(0, Math.min(MB.WALL.dmg, F.hp - 1)) : 0; F.hp -= dmg; F.vx = -F.vx * MB.WALL.bounce; F.vy = Math.min(F.vy, -MB.WALL.pop);
      M.events.push({ k: 'wall', side: F.side, x: F.x <= MB.LEFT ? MB.LEFT - 5 : MB.RIGHT + 5, y: F.y - 22, dmg });
    }
    F.x = clamp(F.x, MB.LEFT, MB.RIGHT);
  }
  // (K10-I) the grab. The hands have closed: A holds, D is held
  function seize(M, A, D) {
    const bot = A.botG; A.st = 'hold'; D.st = 'held'; A.mv = D.mv = null; A.gT = D.gT = 0; A.gu = D.gu = A.gy = D.gy = A.ga = D.ga = 0; A.esc = D.esc = 0; A.gdir = 0; A.hitDone = true; D.escAt = 0; D.guard = null; A.vx = D.vx = D.vy = 0; D.air = false; D.y = MB.FLOOR;
    A.face = D.x >= A.x ? 1 : -1; D.face = -A.face; A.goAt = bot ? Math.round(MB.GRAB.bot * (A.side ? M.hold : 1)) : MB.GRAB.max; if (bot) { const near = A.x < MB.LEFT + 60 ? -1 : A.x > MB.RIGHT - 60 ? 1 : 0; A.gdir = near || (M.rng() < 0.5 ? -1 : 1); }
    M.stop = Math.max(M.stop || 0, F_.stop.block); M.events.push({ k: 'grab', side: A.side, x: (A.x + D.x) / 2, y: A.y - 34 });
  }
  // what the two in a grab press: the one who holds picks the side; the one who is held presses to get out
  function grabbing(M, F, O, I) {
    const G = MB.GRAB; F.vx = 0; F.gT++;
    if (F.st === 'hold') { if (I.ai == null && (I.left || I.right) && F.gT >= G.min) { F.gdir = I.right ? 1 : -1; F.goAt = 0; } if (F.gT >= F.goAt) heave(M, F, O); return; }
    if (F.st !== 'held' || O.st !== 'hold') return; // (once they are off the floor, it is too late)
    if (I.ai != null) { if (!F.escAt) F.escAt = M.rng() < G.botEsc[0] + I.ai * G.botEsc[1] ? G.min - 4 + Math.floor(M.rng() * 14) : 1e9; if (F.gT >= F.escAt) F.esc = 1; }
    else { const b = !!(I.punch || I.kick || I.weapon || I.throw); if (I.mash || (b && !F.mashB)) F.esc = Math.min(1, F.esc + Math.max(1, I.mash || 0) / M.esc); F.mashB = b; }
    if (F.esc >= 1 - 1e-9) { // out of it: both are pushed apart, and the one who held is open for a moment
      F.st = 'idle'; F.inv = 8; F.vx = 0; O.st = 'hurt'; O.stT = O.stun0 = G.lag; O.hitAt = 'mid'; O.vx = -O.face * 3.2; F.safeT = O.safeT = G.safe; F.esc = 0; M.events.push({ k: 'escape', side: F.side, x: (F.x + O.x) / 2, y: F.y - 34 });
    }
  }
  function heave(M, A, D) { const G = MB.GRAB; A.gdir = A.gdir || A.face; A.back = A.gdir !== A.face; A.st = 'heave'; A.gT = 0; D.gT = 0; A.heaveN = G.heave; M.events.push({ k: 'heave', side: A.side, x: A.x, y: A.y - 40, dir: A.gdir }); }
  // the throw itself: up over the head, (turned round for a throw behind,) and down on the back. Where D is comes from how far through it is
  function grabTick(M, A, D) {
    if (A.st === 'hold' || A.st === 'heave') {
      if (D.st !== 'held') { A.st = 'idle'; A.gu = A.gy = 0; return; }
      const f = A.face;
      if (A.st === 'hold') { D.x = clamp(A.x + f * 19, MB.LEFT, MB.RIGHT); A.x = clamp(D.x - f * 19, MB.LEFT, MB.RIGHT); return; }
      const u = A.gu = D.gu = Math.min(1, ++A.gT / A.heaveN), up = smooth(u / 0.42), dn = smooth((u - 0.6) / 0.4), y = A.back ? 180 * smooth((u - 0.18) / 0.5) : 0; A.gy = y; D.gy = y;
      const d = 19 + (3 - 19) * up + (27 - 3) * dn, h = 25 + 33 * up + (4 - 58) * dn, turnD = Math.cos(y * Math.PI / 180); D.ga = -84 * up - 8 * dn;
      D.x = A.x + f * d * turnD; D.y = MB.FLOOR - h + 25; if (D.x < MB.LEFT || D.x > MB.RIGHT) { D.x = clamp(D.x, MB.LEFT, MB.RIGHT); A.x = clamp(D.x - f * d * turnD, MB.LEFT, MB.RIGHT); }
      if (u >= 1) { // the floor
        const dir = A.gdir; A.st = 'idle'; A.face = dir; A.gu = A.gy = 0; A.st = 'lag'; A.stT = 8; D.st = 'idle'; D.face = -dir; D.y = MB.FLOOR; D.gu = D.gy = D.ga = 0; D.inv = 0; D.safeT = MB.GRAB.safe; A.dirT = dir;
        land(M, A, D, MB.move(A, 'throw'), dir, [D.x, D.y - 4], false); if (D.st === 'down') { D.vy = -1.7; D.vx = dir * 1.5; D.bounced = true; D.bv = D.vy; D.fallK = 0; D.thud = true; }
      }
    } else if (D.st === 'held' && A.st !== 'hold' && A.st !== 'heave') { D.gu = D.gy = D.ga = 0; D.st = 'idle'; if (D.y < MB.FLOOR) { D.st = 'down'; D.stT = MB.DOWN.lie; D.air = true; D.vy = 0; D.bounced = true; D.bv = -1; D.fallK = 0; } } // (let go: the one who held was stopped)
  }
  // (K10-I) the dummy leans when it is hit and rocks back up by itself: a spring toward where its state wants it
  function dummyTick(F) {
    const want = F.st === 'held' ? (F.gu ? F.ga * -F.face : 0) : F.st === 'down' ? (F.fallDir || 1) * 88 : 0, stiff = F.st === 'down' || F.st === 'held' ? 0.12 : 0.045, damp = F.st === 'down' || F.st === 'held' ? 0.55 : 0.12;
    F.tiltV += (want - F.tilt) * stiff - F.tiltV * damp; F.tilt = clamp(F.tilt + F.tiltV, -95, 95);
  }
  // what the dummy does. It faces you by itself (control); thrown or knocked away from its place, it hops back
  MB.dummyAI = function (M, F, O) {
    const K = MB.DOJO, I = Object.assign({}, MB.NONE), mode = M.dojo.dummy; F.idleT = F.st === 'idle' || F.st === 'walk' || F.st === 'block' ? (F.idleT || 0) + 1 : 0;
    if (F.idleT > K.back && Math.abs(F.x - K.home) > 3 && O.st !== 'atk' && Math.abs(O.x - F.x) > 34) I.hop = F.x < K.home ? 1 : -1;
    if (mode === 'guard') I.auto = true;
    if (mode === 'swing' && F.st === 'idle' && M.f - (F.swingF || 0) > K.swing) { F.swingF = M.f; I.swing = true; }
    return I;
  };
  // the Dojo's clock: no rounds, no end. Whoever has not been hit for a while is whole again
  function dojoTick(M) {
    const J = M.dojo; for (const F of [M.p, M.e]) { if (F.hp < (F.seenHp == null ? F.max : F.seenHp)) F.healT = MB.DOJO.heal; F.seenHp = F.hp; if (F.healT > 0 && F.cmT0 !== M.f) F.healT--; else if (F.hp < F.max && F.st !== 'down') { F.hp = Math.min(F.max, F.hp + Math.ceil(F.max / 40)); F.seenHp = F.hp; } }
    if (J.ki) M.p.ki = 100;
  }
  function separate(M) {
    const a = M.p, b = M.e, d = b.x - a.x;
    if (Math.abs(d) >= F_.body || Math.abs(a.y - b.y) > 26) return;
    if (a.inv && a.mv && a.mv.smoke) return; if (b.inv && b.mv && b.mv.smoke) return;
    if (a.st === 'roll' || b.st === 'roll') return; // (K8-Z) a roll goes right past
    if (a.st === 'held' || b.st === 'held') return; // (K10-I)
    const s = d === 0 ? (a.face > 0 ? 1 : -1) : Math.sign(d), need = (F_.body - Math.abs(d)) / 2;
    a.x -= s * need; b.x += s * need;
    if (a.x < MB.LEFT) { b.x += MB.LEFT - a.x; a.x = MB.LEFT; } if (b.x < MB.LEFT) { a.x += MB.LEFT - b.x; b.x = MB.LEFT; }
    if (a.x > MB.RIGHT) { b.x -= a.x - MB.RIGHT; a.x = MB.RIGHT; } if (b.x > MB.RIGHT) { a.x -= b.x - MB.RIGHT; b.x = MB.RIGHT; }
  }
  // (K9-P) Second Wind: once a duel, the first time health falls under MB.PERK.low of the most, some comes back
  function secondWind(M, F) {
    if (!F.pk || !F.pk.wind || F.windUsed || F.hp <= 0 || F.hp >= F.max * MB.PERK.low || M.phase !== 'fight') return;
    F.windUsed = true; F.hp = Math.min(F.max, F.hp + MB.PERK.wind); M.events.push({ k: 'wind', side: F.side, x: F.x, y: F.y - 30 });
  }
  // (K9-N) a rune's lasting work: burning hurts every few frames; frost and venom wear off
  function runeTick(M, F, O) {
    const X = F.fx; if (!X) return;
    if (X.frost > 0) X.frost--; if (X.weak > 0) X.weak--;
    if (X.burn > 0) {
      const E = MB.RUNES.ember; X.burn--;
      if (X.burn % E.every === 0 && M.phase === 'fight' && F.hp > 0) {
        const dmg = Math.min(F.hp, E.dmg); F.hp = Math.round((F.hp - dmg) * 10) / 10; if (F.hp <= 0) { F.hp = 0; F.lastBlow = 'ember'; } else secondWind(M, F);
        if (F === M.p) { M.stats.taken += dmg; M.pHitRound = true; } else M.stats.dealt += dmg;
        M.events.push({ k: 'burn', side: F.side, x: F.x, y: F.y - 24, dmg });
      }
    }
  }
  // (K9-J) can this fighter's attack hit on this frame? The strike, and a weapon or leg that is still out just after it
  MB.striking = function (F) { const mv = F.mv; if (F.st !== 'atk' || !mv || mv.proj) return false; const tail = tailOf(mv, MB.movePose(mv).part); return F.mvT >= mv.start && F.mvT < mv.start + mv.act + tail; };
  // (K10-I) how many looks a frame of a swing needs: one for about every 1.25 px its ends travel
  function sweepN(M, A, D) {
    let far = Math.abs(A.x - (A.ox == null ? A.x : A.ox)) + Math.abs(D.x - (D.ox == null ? D.x : D.ox)), was = null;
    let most = 0; for (let i = 0; i <= 4; i++) { const s = MB.strikeSegs(M, A, D, A.mvT - 1 + i / 4); if (was && was.length === s.length) { let m = 0; for (let j = 0; j < s.length; j++) m = Math.max(m, Math.hypot(s[j][0] - was[j][0], s[j][1] - was[j][1]), Math.hypot(s[j][2] - was[j][2], s[j][3] - was[j][3])); most += m; } was = s; }
    return clamp(Math.ceil((far + most) / 1.25), 2, 48);
  }
  function melee(M, A, D) {
    const mv = A.mv;
    if (A.st !== 'atk' || !mv || mv.proj || (A.hitDone && !(mv.hits && A.landed === 'hit' && A.hitN < mv.hits && A.mvT >= A.rehit))) return;
    if (!MB.striking(A)) return;
    if (Math.abs(A.x - D.x) > (mv.name === 'art' ? 160 : MB.moveReach(A, mv.name) + 45)) return; // (far out of reach, however they stand: no need to look)
    // (K9-J) no height rules here any more (they let a blade pass through a crouching or jumping body): a high blow misses a crouch because it
    // goes over the head, a low one misses a jump because it goes under the feet. High, low and over still decide which guard stops a blow.
    if (mv.grab && (D.air || D.st === 'down' || D.st === 'rise' || D.st === 'roll' || D.st === 'flip')) return; // (K8-Z) a throw needs someone standing
    // (K9-J) the drawn weapon (or limb) against the drawn body, pixel by pixel; the swing between the last frame and this one is tested too
    // (finely while it is fast), so a blade cannot skip past a body
    // (K10-I) as many looks as the tip needs to move no more than about a pixel between two of them, along the way both fighters moved
    maskBody(M, D); let at = null; const n = sweepN(M, A, D), ax = A.x, rx = (A.x - (A.ox == null ? A.x : A.ox)) - (D.x - (D.ox == null ? D.x : D.ox));
    let k = A.mvT; at = maskHit(M, A, D, k); for (let i = n - 1; i > 0 && !at; i--) { A.x = ax - rx * i / n; at = maskHit(M, A, D, k = A.mvT - i / n); } A.x = ax; // (the frame on the screen first: the spark goes where you see them touch)
    if (!at && !mv.grab && A.weapon && MB.movePose(mv).part !== 'weapon') { hs++; T_.n = T_.x = T_.y = T_.head = 0; MB.paintHeld(hitPen, M, A, D); if (T_.n) { k = A.mvT; at = { x: T_.x / T_.n, y: T_.y / T_.n, n: T_.n, head: false }; } // (K10-Q) the weapon in that hand brushed them: touching is hitting, so the blow lands
      if (at && mv.hit === 'high' && ducked(D)) { safe(M, A, D, at, 'duck'); return; } } // (but a high blow still goes over a crouch: only its own fist can end that)
    if (!at) return;
    if (mv.grab) { if (!(D.inv > 0) && !(D.safeT > 0) && M.phase === 'fight' && !['held', 'hold', 'heave', 'wallk', 'ko', 'win'].includes(D.st)) seize(M, A, D); return; } // (K10-I)
    // is it a headshot? Judged where the swing ends up (an overhead cut passes the head on its way to the chest: that is a body blow)
    const two = MB.movePose(mv).then, end = two && A.hitN ? mv.start + Math.ceil(mv.act * 0.82) : mv.start + MB.swingOf(MB.movePose(mv), mv) - 1; let hd = at.head; if (A.mvT <= end) { const fin = maskHit(M, A, D, end); if (fin) hd = fin.head; }
    const more = mv.hits && A.hitN + 1 < mv.hits, use = more ? Object.assign({}, mv, { knock: false, push: 0.6, stun: 20 }) : mv; // (a move with more blows to come only knocks down with the last)
    const r = land(M, A, D, use, D.x >= A.x ? 1 : -1, [at.x, at.y], hd); if (!r) safe(M, A, D, at); if (r) { A.touch = { f: M.f, k }; A.hitDone = true; A.hitN++; if (r === 'block' && MB.movePose(mv).part === 'weapon' && mv.name !== 'art') A.bounceK = k; A.rehit = A.mvT + (mv.gap || 0); A.landed = r; }
  }
  const ducked = (D) => D.st === 'crouch' || D.st === 'cblock' || (D.st === 'bstun' && D.guard === 'crouch') || (D.st === 'atk' && !!D.mv && MB.movePose(D.mv).base === 'crouch');
  // (K10-Q) it touched someone who cannot be hurt just now: say why, once a move (looks only: the screen shows the word where they touched)
  function safe(M, A, D, at, why) {
    if (A.mv.told || M.phase !== 'fight' || D.hp <= 0) return; A.mv.told = true;
    M.events.push({ k: 'safe', side: D.side, why: why || (D.st === 'down' ? 'down' : D.st === 'rise' ? 'rise' : ['held', 'hold', 'heave'].includes(D.st) ? 'grab' : 'dodge'), x: at.x, y: at.y });
  }
  const toward0 = (F) => F.rollDir || F.face;
  // (K8-Z) close enough to throw: the bodies nearly touch, and the other one is on its feet
  const canThrow = (F, O) => !(O.safeT > 0) && !F.air && !O.air && Math.abs(O.x - F.x) <= F_.throwR && ['idle', 'walk', 'block', 'crouch', 'cblock', 'bstun', 'squat'].includes(O.st);
  // (K10-R) a blow on a guard, BLOCKING: NEW. It takes guard, not health; at none the guard breaks. Raised at the last moment it takes nothing and gives some back
  function guarded(M, A, D, mv, dir, at, guard) {
    const G = MB.GUARD, W = MB.WEAPONS[D.weapon], own = !mv.kind && !mv.proj, perfect = !mv.kind && D.st !== 'bstun' && M.f - D.guardF <= G.perfect, auto = D.st === 'idle';
    const cost = perfect ? 0 : (mv.name === 'art' ? G.art : G.base + mv.dmg * G.per) * (auto ? G.auto : 1) * (W && W.guard ? G.fan : 1) * (D.pk && D.pk.wall ? G.wall : 1) * (mv.tired ? MB.SPAM.dmg : 1);
    if (perfect) { D.edge = M.f + MB.EDGE.t; D.gd = Math.min(G.max, D.gd + G.gain); } else { D.gd = Math.max(0, D.gd - cost); D.gdT = G.rest; }
    A.ki = Math.min(100, A.ki + 2 * (M.kiX || 1)); D.ki = Math.min(100, D.ki + 4 * (M.kiX || 1));
    const broke = D.gd <= 0, x = at ? at[0] : D.x - dir * 6, y = at ? at[1] : D.y - 30, push = mv.push || 1.5;
    if (A.mv && A.mv.name === mv.name && own && mv.name !== 'art' && !broke) A.mv.rec += MB.SMART.blockRec + (perfect ? G.late : 0);
    D.mv = null; M.events.push({ k: 'block', x, y, side: D.side, dmg: 0, perfect, cost, left: D.gd });
    if (broke) { // wide open: they reel where they stand
      D.gd = G.back; D.gdT = 0; D.guard = null; D.st = 'hurt'; D.stT = D.stun0 = G.broke; D.hitAt = 'head'; D.vx = dir * 1.2; D.flash = 6; M.events.push({ k: 'gbreak', side: D.side, x, y }); M.stop = Math.max(M.stop || 0, F_.stop.heavy); return 'block';
    }
    D.guard = guard; D.st = 'bstun'; D.stT = mv.bstun || Math.max(4, Math.min(10, Math.round(mv.rec * MB.SMART.bstun))); D.vx = dir * push * MB.SMART.bpush;
    if (!A.air && !mv.dash && !mv.step && !mv.away && own) A.vx = -dir * push * MB.FEEL.recoil;
    if (own) M.stop = Math.max(M.stop || 0, F_.stop.block);
    return 'block';
  }
  // a hit lands (or is blocked). Returns 'hit', 'block' or false (it went through someone who cannot be hit)
  function land(M, A, D, mv, dir, at, head) {
    // (K9-F) a ground strike: a low blow on someone lying down, once per knockdown; it does not change how long they stay down
    if (D.st === 'down' && !D.air && D.hp > 0 && !D.grounded && M.phase === 'fight' && mv.hit === 'low' && !mv.kind && !mv.proj && !mv.grab && mv.name !== 'art') {
      const wm = mv.weapon && A.wmult ? A.wmult : 1, dmg = Math.round(mv.dmg * A.mult * wm * MB.DOWN.ground.dmg * 10) / 10;
      D.hp = Math.max(0, D.hp - dmg); D.flash = 6; D.grounded = true; D.lastBlow = mv.name; if (D.hp <= 0) D.stT = 999;
      A.ki = Math.min(100, A.ki + (mv.ki == null ? 6 : mv.ki) * (M.kiX || 1));
      if (D === M.p) { M.stats.taken += dmg; M.pHitRound = true; } else M.stats.dealt += dmg;
      M.events.push({ k: 'hit', x: at ? at[0] : D.x, y: at ? at[1] : D.y - 3, side: D.side, dmg, heavy: false, name: mv.name, counter: false, fin: D.hp <= 0 && M.phase === 'fight', combo: 1, ground: true });
      if (D.hp > 0) M.stop = Math.max(M.stop || 0, F_.stop.hit);
      return 'hit';
    }
    if (['held', 'hold', 'heave', 'wallk'].includes(D.st)) return false; // (K10-I)
    if (D.inv > 0 || D.st === 'down' || D.st === 'rise' || D.st === 'ko' || D.st === 'win') return false;
    const counter = D.st === 'atk' && !!D.mv && D.mv.name !== 'toss'; // (K8-S) caught in the middle of their own attack
    const punish = counter && !D.mv.proj && D.mvT >= D.mv.start + D.mv.act; // (K9-U) caught stuck at the end of a move (blocked or missed)
    const guard = D.st === 'block' ? 'stand' : D.st === 'cblock' ? 'crouch' : D.st === 'bstun' ? D.guard : D.autoB && D.st === 'idle' && !D.air && !(D.landT > 0) ? 'stand' /* (K10-C) standing still is a guard */ : null;
    const blocked = mv.grab ? false : guard === 'stand' ? mv.hit !== 'low' : guard === 'crouch' ? mv.hit !== 'over' : false; // (a throw cannot be blocked)
    if (blocked) {
      if (M.guard) return guarded(M, A, D, mv, dir, at, guard); // (K10-R)
      const W = MB.WEAPONS[D.weapon], chip = M.rule === 'one' ? 0 : (mv.chip || 0) * (W && W.guard ? 0.4 : 1) * (D.pk && D.pk.wall ? MB.PERK.wall : 1); // (K9-P) Stone Wall // (K9-B) One Strike: blocks take nothing
      let dmg = Math.round(mv.dmg * A.mult * ((mv.weapon || mv.name === 'art') && A.wmult ? A.wmult : 1) * chip * 10) / 10;
      const perfect = !mv.kind && D.st !== 'bstun' && M.f - D.guardF <= MB.EDGE.perfect; // (K9-J) a guard raised at the last moment: no harm at all, and the edge
      if (perfect) { dmg = 0; D.edge = M.f + MB.EDGE.t; }
      D.hp = Math.max(0, D.hp - dmg); D.guard = guard; D.st = 'bstun'; D.stT = mv.bstun || Math.max(4, Math.min(10, Math.round(mv.rec * MB.SMART.bstun))); /* (K9-U) shorter than the attacker's recovery: a blocked blow can be punished */
      D.vx = dir * (mv.push || 1.5) * MB.SMART.bpush; D.mv = null; /* (K9-U) 0.7 > bpush: less slide, so a blocked blow can be punished */ if (!A.air && !mv.dash && !mv.step && !mv.away && !mv.proj && !mv.kind) A.vx = -dir * (mv.push || 1.5) * MB.FEEL.recoil; // (K9-T) the blow bounces off the guard: both slide apart
      if (A.mv && A.mv.name === mv.name && !mv.proj && !mv.kind && mv.name !== 'art') A.mv.rec += MB.SMART.blockRec + (perfect ? MB.EDGE.late : 0); // (K9-U) and the blow that bounced off the guard takes longer to pull back
      A.ki = Math.min(100, A.ki + 2 * (M.kiX || 1)); D.ki = Math.min(100, D.ki + 4 * (M.kiX || 1));
      if (D === M.p) M.stats.taken += dmg; else M.stats.dealt += dmg;
      M.events.push({ k: 'block', x: at ? at[0] : D.x - dir * 6, y: at ? at[1] : D.y - 30, side: D.side, dmg, perfect });
      if (D.hp <= 0) D.lastBlow = mv.name;
      if (!mv.kind && !mv.proj) M.stop = Math.max(M.stop || 0, F_.stop.block);
      return 'block';
    }
    const n = mv.kind ? 1 : (A.combo || 0) + 1, cut = A.pk && A.pk.flow ? 1 : Math.max(F_.chainMin, 1 - F_.chainCut * (n - 1)); // (K9-P) Flowing Chain // (K8-Z) later hits in a combo do a little less
    if (!mv.kind) A.combo = n;
    const wm = mv.name === 'toss' ? A.tmult || 1 : (mv.weapon || mv.name === 'art') && A.wmult ? A.wmult : 1; // (K10-R) toss: what you throw has its own upgrades; (K9-A) forge steps add to weapon moves and the Shadow Art
    const big = !mv.kind && !mv.grab && mv.name !== 'art'; // (K9-E) Shadow Arts, throws and stars get no head or crushing bonus
    head = big && !!head; const H = MB.HIT, pk = A.pk || {}, PK = MB.PERK;
    const light = big && pk.light && !A.lightUsed && A.hp < A.max * PK.low; if (light) A.lightUsed = true; // (K9-P) Last Light
    const edge = big && A.edge >= M.f && !!mv.name; if (edge) A.edge = 0; // (K9-J) you avoided their blow: this one is a sure critical
    const crush = big && (M.luck() < H.crush + (pk.keen ? PK.crush : 0) || light || edge), hx = Math.min(H.cap + (pk.skull ? PK.head : 0), (big && punish ? H.punish : 1) * (head ? 1 + (H.head - 1 + (pk.skull ? PK.head : 0)) * (1 - (D.helmG || 0)) : 1) * (crush ? H.crushX : 1)); // (K9-P) Keen Eye, Skull Splitter // (K9-O) a helm stops some of a head strike's extra
    const weak = A.fx && A.fx.weak > 0 ? MB.RUNES.venom.k : 1; // (K9-N) sapped by venom
    let dmg = M.rule === 'one' ? D.hp : Math.round(mv.dmg * A.mult * wm * cut * hx * weak * (mv.tired ? MB.SPAM.dmg : 1) * 10) / 10; if (!mv.kind) A.heat = Math.max(0, (A.heat || 0) - MB.SPAM.hit); // (K10-B) tired blows are soft; a clean hit gives breath back
    // (K9-N) the first clean hit of a round, and a rune waking on a weapon blow
    const first = !M.first && M.phase === 'fight'; if (first) M.first = true;
    const R = A.rune && mv.weapon && M.rule !== 'one' && M.f >= (A.runeT || 0) && M.runeRng() < MB.RUNES[A.rune].chance ? MB.RUNES[A.rune] : null;
    if (R) { A.runeT = M.f + MB.RUNE.cool; if (R.bonus) dmg += R.bonus; } // (K9-B) One Strike: a clean hit ends the round
    if (M.dojo && D.hp - dmg <= 0) D.hp = D.max; // (K10-I) nobody falls for good in the Dojo
    D.hp = Math.max(0, D.hp - dmg); D.flash = 6; D.lastBlow = mv.name; D.mv = null; D.guard = null;
    secondWind(M, D);
    if (R) { if (R.n) D.fx.burn = R.n * R.every; if (R.heal) A.hp = Math.min(A.max, A.hp + Math.round(dmg * R.heal * 10) / 10); if (R === MB.RUNES.frost) D.fx.frost = R.t; if (R === MB.RUNES.venom) D.fx.weak = R.t; if (R.ki) A.ki = Math.min(100, A.ki + R.ki); /* (K9-K) */ }
    const br = (F) => (F.pk && F.pk.breath ? MB.PERK.ki : 1); // (K9-P) Deep Breath
    A.ki = Math.min(100, A.ki + (mv.ki == null ? 6 : mv.ki) * (M.kiX || 1) * br(A)); D.ki = Math.min(100, D.ki + (mv.ki == null ? 6 : mv.ki) * 0.6 * (M.kiX || 1) * br(D));
    if (D === M.p) { M.stats.taken += dmg; M.pHitRound = true; } else { M.stats.dealt += dmg; if (mv.name === 'toss') M.stats.stars++; }
    if (!mv.kind || mv.name === 'toss') { A.cmN++; A.cmT = MB.METER.t; A.cmD += dmg; } D.cmN = D.cmT = D.cmD = 0; if (D.kind === 'dummy') D.fallDir = dir; D.tiltV += dir * Math.min(14, 5 + dmg * 0.5); // (K10-I) the combo meter; a dummy rocks
    if (mv.grab) { M.events.push({ k: 'throw', side: A.side, x: A.x, y: A.y - 30 }); } // (K10-I) grabTick has already put them on the side that was picked
    if (mv.pull) { D.x = clamp(A.x + A.face * 20, MB.LEFT, MB.RIGHT); D.st = 'hurt'; D.stT = mv.stun; D.vx = 0; D.air = false; D.y = MB.FLOOR; }
    else if (mv.knock || (R && R.knock) || D.hp <= 0 || (mv.aa && D.air)) { /* (K8-U) an anti-air knocks a jumper down; (K9-F) higher and harder */ D.st = 'down'; D.stT = MB.DOWN.lie; D.air = true; D.vy = MB.DOWN.vy; D.vx = dir * (mv.push || 2.6) * MB.DOWN.push; D.bounced = false; D.walled = false; D.grounded = false; D.hitAt = head ? 'head' : mv.hit === 'low' ? 'low' : 'mid'; D.fallK = 0; /* (K10-G) how the body leaves its feet */ }
    else { D.st = 'hurt'; D.stT = (mv.stun || 14) + (R && R.stun ? R.stun : 0); D.stun0 = D.stT; D.hitAt = mv.hit === 'over' ? 'over' /* (K10-G) driven down */ : head ? 'head' : mv.hit === 'low' ? 'low' : 'mid'; D.vx = dir * (mv.push || 1.5); } // (K9-H) hitAt: how they reel
    if (M.dojo && A === M.p) { const J = M.dojo; J.hits++; J.dealt += dmg; J.last = mv.name; J.lastD = dmg; if (A.cmN > J.best || (A.cmN === J.best && A.cmD > J.bestD)) { J.best = A.cmN; J.bestD = A.cmD; } } // (K10-I)
    M.events.push({ k: 'hit', x: at ? at[0] : D.x - dir * 4, y: at ? at[1] : D.y - (mv.hit === 'low' ? 8 : 30), side: D.side, dmg, heavy: !!(mv.knock || mv.name === 'art'), name: mv.name, counter, punish, fin: D.hp <= 0 && M.phase === 'fight', combo: n, meter: A.cmN, head: !!head, crush, edge, first, rune: R ? A.rune : null, light: !!light });
    // (K8-Z) hit-stop, but not for a thrown star, and not for the last blow or a Shadow Art (slow-mo takes those)
    const heavy = mv.knock || mv.grab; if (!mv.kind && !mv.proj && mv.name !== 'art' && D.hp > 0) M.stop = Math.max(M.stop || 0, heavy ? F_.stop.heavy : F_.stop.hit);
    return 'hit';
  }
  function shots(M) {
    for (const s of M.shots) { s.x += s.vx; s.life--; }
    // shots that meet: the bigger one goes on
    for (const a of M.shots) for (const b of M.shots) {
      if (a.owner !== 0 || b.owner !== 1 || a.life <= 0 || b.life <= 0 || Math.abs(a.x - b.x) > a.mv.w + b.mv.w) continue;
      const big = (s) => !MB.RANGED_IDS.some((id) => MB.RANGED[id].proj.kind === s.mv.kind); // (K9-O) thrown things are small
      if (big(a) === big(b)) { a.life = b.life = 0; } else if (big(a)) b.life = 0; else a.life = 0;
      M.events.push({ k: 'clash', x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) });
    }
    for (const s of M.shots) {
      if (s.life <= 0) continue;
      const A = s.owner ? M.e : M.p, D = s.owner ? M.p : M.e;
      if (Math.abs(s.x - D.x) > s.mv.w + 40) continue;
      const at = maskDisc(M, s, D); // (K8-T, K9-J) the thrown thing against the drawn body (a high star goes over a crouch)
      if (!at) continue;
      if (land(M, A, D, s.mv, s.vx > 0 ? 1 : -1, at)) s.life = 0;
    }
    M.shots = M.shots.filter((s) => s.life > 0 && s.x > MB.LEFT - 20 && s.x < MB.RIGHT + 20);
  }

  /* ---------- rounds ---------- */
  function ko(M) {
    const p = M.p, e = M.e, w = p.hp <= 0 && e.hp <= 0 ? -1 : e.hp <= 0 ? 0 : 1;
    for (const F of [p, e]) if (F.hp <= 0 && F.st !== 'down') { F.st = 'down'; F.stT = 999; F.bounced = false; F.fallK = 0; if (!F.air) { F.air = true; F.vy = -2; } }
    endRound(M, w, 'ko');
  }
  function timeUp(M) {
    const a = M.p.hp / M.p.max, b = M.e.hp / M.e.max;
    endRound(M, a > b + 1e-9 ? 0 : b > a + 1e-9 ? 1 : -1, 'time');
  }
  function endRound(M, w, why) {
    M.phase = 'ko'; M.phaseT = F_.ko; M.why = why; M.roundWinner = w; M.shots = [];
    if (w >= 0) M.wins[w]++;
    const W = w === 0 ? M.p : w === 1 ? M.e : null, L = w === 0 ? M.e : w === 1 ? M.p : null;
    if (W) { if (W.st !== 'down') { W.st = 'win'; W.mv = null; } }
    if (L) { if (L.st !== 'down') L.st = 'ko'; L.stT = 999; }
    const r = { w, why, flawless: w === 0 && !M.pHitRound, art: w === 0 && why === 'ko' && M.e.lastBlow === 'art', comeback: w === 0 && M.p.hp / M.p.max < 0.1 };
    M.stats.rounds.push(r);
    if (r.flawless) M.stats.flawless++; if (r.art) M.stats.artFinish++; if (r.comeback) M.stats.comeback++;
    M.events.push({ k: why, w });
  }
  function afterRound(M) {
    const [a, b] = M.wins;
    if (a >= (M.need || 2) || b >= (M.need || 2) || M.round >= F_.rounds) { M.phase = 'over'; M.over = a > b ? 'win' : 'lose'; M.events.push({ k: 'over', win: M.over === 'win' }); return; }
    M.round++; resetRound(M);
  }
  // (K9-D) where the duel camera wants to be: { z zoom, x, y top-left in world pixels }. Closer when the fighters stand near,
  // both always in view, never past the backdrop. on = false: the whole picture (z 1).
  MB.camAim = function (M, on) {
    const C = MB.CAM, d = Math.abs(M.e.x - M.p.x);
    const span = Math.max(M.p.y, M.e.y) + C.floor - (Math.min(M.p.y, M.e.y) - C.head); // (a high jump needs a taller view)
    const z = on ? clamp(Math.min(C.zNear - (C.zNear - 1) * (d - C.near) / (C.far - C.near), MB.H / span), 1, C.zNear) : 1;
    const w = MB.W / z, h = MB.H / z, top = Math.min(M.p.y, M.e.y) - C.head;
    return { z, x: clamp((M.p.x + M.e.x) / 2 - w / 2, 0, MB.W - w), y: clamp(Math.min(MB.FLOOR + C.floor - h, top), 0, MB.H - h) };
  };
  MB.result = function (M) {
    const win = M.over === 'win', s = M.stats;
    return { win, n: M.n, wins: M.wins.slice(), rounds: M.round, flawless: s.flawless, artFinish: s.artFinish, comeback: s.comeback, stars: s.stars,
      dealt: Math.round(s.dealt), taken: Math.round(s.taken), score: Math.round(s.dealt) * 10 + (win ? 1000 + s.flawless * 500 : 0) };
  };

  /* ---------- the computer fighter (also the test player): returns what it presses this step ---------- */
  // (K9-U) the fastest move of this fighter that reaches dist: [inputs, move] or null. Q: the button sets to try.
  const SMART_Q = [{ punch: true }, { kick: true }, { weapon: true }, { weapon: true, f: true }, { kick: true, f: true }];
  function quickest(F, dist, fwd, back, most) {
    let best = null;
    for (const Q of SMART_Q) { if (Q.weapon && !F.weapon) continue;
      const btn = Q.weapon ? 'weapon' : Q.kick ? 'kick' : 'punch', name = MB.moveFor(F, btn, Q.f ? 'f' : 'n');
      if (MB.moveReach(F, name) < dist + 1) continue; const mv = MB.move(F, name); if (mv.start > most) continue;
      const score = mv.dmg - mv.start * 0.25; if (!best || score > best.score) best = { Q, btn, mv, score }; }
    if (!best) return null; const I = Object.assign({}, MB.NONE); I[best.btn] = true; if (best.Q.f) I[fwd] = true; return I;
  }
  function smart(M, F, O, skill, A, r, dist, fwd, back) {
    const S = MB.SMART, om = O.mv;
    // 1. a punish: they are stuck in the end of a move (it was blocked, or it missed): hit them before they can move again
    if (O.st === 'atk' && om && !om.proj && O.mvT >= om.start + om.act && !O.air) {
      if (A.punId !== O.mvId) { A.punId = O.mvId; A.pun = r() < S.punish[0] + skill * S.punish[1]; }
      const left = om.start + om.act + om.rec - O.mvT;
      if (A.pun) { const I = quickest(F, dist, fwd, back, left + S.punishSlack); if (I) { A.pun = false; A.dir = 0; return I; }
        // too far to reach yet, but time enough to step in first: walk in (the punish comes on a later frame)
        if (left > S.stepIn) { const W = Object.assign({}, MB.NONE); W[fwd] = true; return W; } }
    }
    // 1b. a cut-in: they started a slow wind-up close by; a faster blow lands first (a counter hit)
    if (O.st === 'atk' && om && !om.proj && !O.air && O.mvT < om.start && om.start >= S.slow) {
      if (A.cutId !== O.mvId) { A.cutId = O.mvId; A.cut = r() < S.cut[0] + skill * S.cut[1]; }
      if (A.cut) { const I = quickest(F, dist, fwd, back, om.start - O.mvT - 1); if (I) { A.cut = false; return I; } }
    }
    // 2. a guard held up before the blow: someone close who keeps attacking is blocked, not waited for
    const near = dist < (MB.moveReach(O, 'kick') || 30) + S.guardRoom, press = (A.press || []).filter((f) => M.f - f < S.pressT).length;
    if (near && press >= S.pressN && O.st !== 'hurt' && O.st !== 'bstun' && M.f >= (A.gNext || 0)) {
      A.gNext = M.f + S.guardEvery;
      if (r() < S.guard[0] + skill * S.guard[1] && !(M.guard && F.gd < MB.GUARD.low)) { A.blockT = S.guardT; A.low = false; const I = Object.assign({}, MB.NONE); I[back] = true; return I; }
    }
    // 3. a poke: they walk in, and our weapon reaches where their fists do not yet
    if (O.st === 'walk' && Math.sign(O.vx) === Math.sign(F.x - O.x) && F.weapon && M.f >= (A.pokeT || 0)) {
      const wr = MB.moveReach(F, MB.moveFor(F, 'weapon', 'n')), their = MB.moveReach(O, 'kick');
      if (dist <= wr - 2 && dist > their - 2) { A.pokeT = M.f + S.pokeEvery; if (r() < S.poke[0] + skill * S.poke[1]) { const I = Object.assign({}, MB.NONE); I.weapon = true; return I; } }
    }
    return null;
  }
  MB.ai = function (M, F, O, skill) {
    const r = M.rng, I = Object.assign({}, MB.NONE);
    const A = F.ai || (F.ai = { next: 0, dir: 0, crouch: false, seen: -1, react: 0, will: false, low: false, blockT: 0 });
    const dx = O.x - F.x, dist = Math.abs(dx), fwd = dx >= 0 ? 'right' : 'left', back = dx >= 0 ? 'left' : 'right';
    const reach = MB.reachOf(F);
    // (K9-V) a second blow after a move that has one: decided when the first is out (likely after a hit, seldom after a block or a miss)
    const folA = M.combos && F.st === 'atk' ? MB.followOf(F, F.mv) : null;
    if (folA && !F.air && F.mvT >= F.mv.start + F.mv.act - 1 && A.folId !== F.mvId) {
      A.folId = F.mvId;
      const S = MB.SMART, k = F.landed === 'hit' ? S.follow[0] + skill * S.follow[1] : F.landed ? 0 : S.follow[2];
      const b = Object.keys(folA)[0];
      if (r() < k && MB.moveReach(F, folA[b]) >= dist - 2) { I[b] = true; return I; } // only when it will reach
    }
    // see an attack coming, and maybe block it (after a moment to react)
    if (O.st === 'atk' && O.mvId !== A.seen) {
      A.seen = O.mvId; A.react = M.f + Math.round(15 - skill * 11 + r() * 6); A.will = r() < 0.12 + skill * 0.72; if (M.guard && F.gd < MB.GUARD.low && (M.f * 13 + F.side * 5) % 10 < 7) A.will = false; /* (K10-R) a guard about to break is not relied on */ A.low = O.mv.hit === 'low';
      (A.press = (A.press || []).filter((f) => M.f - f < MB.SMART.pressT)).push(M.f); // (K9-U) how hard they are pressing
    }
    // (K9-U) a guard is not dropped while a blow is still on its way
    if (A.blockT === 1 && O.st === 'atk' && O.mv && !O.mv.proj && O.mvT < O.mv.start + O.mv.act && dist < (O.mv.reach || 30) + 40) A.blockT = 2;
    if (A.blockT > 0 && O.st === 'atk' && O.mv && !O.mv.proj && O.mvT >= O.mv.start + O.mv.act && F.st !== 'bstun') A.blockT = 0; // (K9-U) their blow is spent: drop the guard, it is time to hit back
    if (A.blockT > 0) { A.blockT--; I[back] = true; if (A.low) I.down = true; return I; }
    if (F.free && O.st === 'atk' && A.will && M.f >= A.react && O.mv && (O.mv.proj || O.mvT < O.mv.start + O.mv.act) /* (K9-U) not once the blow is spent */ && (O.mv.proj || O.mv.smoke || dist < (O.mv.reach || 30) + 34)) { A.blockT = 14; A.will = false; I[back] = true; if (A.low) I.down = true; return I; }
    for (const s of M.shots) {
      if (s.owner === F.side || Math.abs(s.x - F.x) > 46 || Math.sign(F.x - s.x) !== Math.sign(s.vx) || s.seenBy === F.side) continue;
      s.seenBy = F.side;
      if (r() < 0.15 + skill * 0.7) { if (s.mv.hit === 'high') { A.crouch = true; A.dir = 0; A.next = M.f + 14; } else { A.blockT = 18; A.low = false; } }
    }
    // (K9-U) fighting smart, checked every frame (not only when it next thinks):
    if (!F.air && F.free && M.phase === 'fight' && O.st !== 'down' && O.st !== 'rise') { const sm = smart(M, F, O, skill, A, r, dist, fwd, back); if (sm) return sm; }
    if (O.st === 'down' || O.st === 'rise') {
      // (K9-F) now and then a ground strike on someone lying close by (once per knockdown, then a wait)
      // whether to go for it is decided once, while they fly; then it walks in and strikes low
      const G = MB.DOWN.ground;
      if (O.st === 'down' && O.air) A.gWant = undefined;
      else if (O.st === 'down' && !O.grounded && O.hp > 0 && F.free && !F.air && M.phase === 'fight' && M.f >= (F.gT || 0)) {
        if (A.gWant === undefined) A.gWant = r() < G.ai + skill * G.aiSkill;
        if (A.gWant) {
          if (dist >= G.reach) { I[fwd] = true; return I; }
          F.gT = M.f + G.cool; A.gWant = false; I.down = true; I[fwd] = true; // (K9-J) down-toward: the sweep
          if (MB.WEAPONS[F.weapon] && MB.move(F, MB.moveFor(F, 'weapon', 'df')).hit === 'low' && r() < 0.5) I.weapon = true; else I.kick = true; return I;
        }
      }
      if (dist < 46) I[back] = true; return I;
    }
    // (K8-Z) throw someone who keeps blocking up close; now and then roll in from range or flip away when hurt
    if (!F.air && F.free && dist <= MB.FIGHT.throwR && ['block', 'cblock', 'bstun', 'idle', 'walk', 'crouch'].includes(O.st) && M.f >= (F.thT || 0) && r() < (MB.GRAB.botTry[0] + skill * MB.GRAB.botTry[1]) * (F.side ? M.grabX : 1)) { F.thT = M.f + MB.GRAB.botWait; I.throw = true; return I; }
    if (!F.air && F.free && dist > 50 && dist < 90 && r() < 0.0005 + skill * 0.001) { I.roll = true; return I; }
    if (!F.air && F.free && dist < 30 && F.hp < F.max * 0.3 && r() < 0.003 + skill * 0.004) { I.flip = true; return I; }
    // (K8-U) an anti-air: Up + weapon (or kick) at someone jumping in
    if (!F.air && O.air && F.free && dist < 62 && M.f >= (A.aa || 0)) { A.aa = M.f + 30; if (r() < 0.1 + skill * 0.6) { I.upH = true; if (MB.WEAPONS[F.weapon]) I.weapon = true; else I.kick = true; return I; } }
    if (F.air) { if (!F.airAtk && dist < 80 && F.vy > -1.2 && r() < 0.15 + skill * 0.3) { I.kick = true; if (F.jdir || dist > 34) I[fwd] = true; } return I; } // (K10-I) the two jump attacks
    // a Shadow Art when it would reach
    if (F.ki >= 100) {
      const k = F.art, ok = k === 'wave' || k === 'gust' || k === 'smoke' || k === 'quake' ? dist < 200 : k === 'pierce' ? dist < 105 : k === 'pull' ? dist < 105 : k === 'dash' ? dist < 90 : dist < 42;
      if (ok && r() < 0.03 + skill * 0.06) { I.art = true; return I; }
    }
    if (M.f < A.next) { if (A.dir) I[A.dir > 0 ? fwd : back] = true; if (A.crouch) I.down = true; return I; }
    A.crouch = false; A.dir = 0;
    const think = Math.round((28 - skill * 18 + r() * 14) * (F.side ? M.think : 1)); // (K10-I) slower on Easy and Normal
    A.next = M.f + think;
    if (dist > reach + 4) {
      const k = r();
      if (M.long && F.weapon && !(O.vx * (O.x - F.x) > 0) && !M.shots.some((s) => s.owner !== F.side) && !(O.mv && O.mv.name === 'toss') /* (not at someone backing off, or into something thrown) */ && dist <= MB.longRange(F) - 4 && k > 1 - MB.LONG_AI[0] - skill * MB.LONG_AI[1]) { I.punch = true; I.long = true; I[fwd] = true; } // (K10-R) its long attack
      else if (dist > 100 && F.cool === 0 && k < 0.18 + skill * 0.12) I.throw = true;
      else if (k < 0.08 + skill * 0.08) { I.up = true; I[fwd] = true; } // (K9-G) jumps in a little more often
      else { A.dir = 1; A.next = M.f + Math.max(MB.FEEL.commit, Math.round(think * 0.5)); } // (K9-Q) a walk in is kept up, not stuttered
      return I;
    }
    if (r() > 0.3 + skill * 0.55) { A.dir = r() < 0.55 ? -1 : 0; A.next = M.f + (A.dir ? Math.max(MB.FEEL.commit, Math.round(think * 0.7)) : Math.round(think * 0.7)); return I; }
    const w = r(), low = r() < (O.autoB && O.st === 'idle' ? MB.AUTO.low : 0.35), P = {}; // (K10-C) go low against a standing guard
    if (dist <= 22 && w < 0.2) P.punch = true;
    else if (w < 0.42) {
      P.kick = true; const z = r();
      if (low) { P.down = true; if (r() < 0.6) P.f = true; } // (K9-J) the Low Kick, or the Leg Sweep (down-toward)
      else if (z < 0.1) { P.upH = true; P.f = true; }  // (K9-V) the kicks on the diagonals
      else if (z < 0.2) { P.upH = true; P.b = true; }
      else if (z < 0.3) P.b = true; // (K9-J) the Back Kick
      else if (z < 0.5) P.f = true;
      else if (z < 0.56) { P.down = true; P.b = true; }
    }
    else if (w < 0.72) P.weapon = true;
    else if (w < 0.84) { P.weapon = true; P.f = true; }
    else if (w < 0.94) { P.weapon = true; P.down = true; if (r() < 0.6) P.f = true; } // (K8-U) the weapon's low moves
    else { P.weapon = true; P.b = true; }                  // and its Turning Cut (K9-V)
    // (K9-T) a move that would not reach is swapped for one that does (a kick has less reach than a sword), or it steps in first.
    // A clumsy fighter does not always judge it (MB.FEEL.judge: the chance, grown with skill).
    // (K9-U) up close against someone pressing: no slow wind-ups that a jab would cut short; a quick move, or the guard
    const pressing = (A.press || []).filter((f) => M.f - f < MB.SMART.pressT).length >= MB.SMART.pressN;
    if (pressing && dist < MB.moveReach(O, 'punch') + MB.SMART.guardRoom && r() < MB.SMART.guard[0] + skill * MB.SMART.guard[1]) {
      const quick = quickest(F, dist, fwd, back, MB.SMART.quick);
      if (quick && r() < 0.5) return quick;
      A.blockT = MB.SMART.guardT; I[back] = true; return I;
    }
    const nameOf = (Q) => { const btn = Q.weapon ? 'weapon' : Q.kick ? 'kick' : 'punch'; return MB.moveFor(F, btn, dirOf(Q, Q.f, Q.b, Q.upH)); };
    const fits = (Q) => MB.moveRange(F, nameOf(Q)) >= dist - 1;
    if (!fits(P) && r() < MB.FEEL.judge[0] + skill * MB.FEEL.judge[1]) {
      const alt = [{ weapon: true }, { weapon: true, f: true }, { kick: true }, { weapon: true, down: true }, { punch: true }].filter((Q) => (!Q.weapon || F.weapon) && fits(Q));
      if (!alt.length) { A.dir = 1; A.next = M.f + Math.max(6, Math.round(think * 0.3)); return I; }
      for (const k in P) delete P[k]; Object.assign(P, alt[Math.floor(r() * alt.length)]);
    }
    for (const k in P) if (k === 'f') I[fwd] = true; else if (k === 'b') I[back] = true; else I[k] = true;
    if (r() < 0.3) A.dir = -1;
    return I;
  };

  /* ---------- (K9-R) Survival and (K9-S) Duels: made-up fighters ---------- */
  // the k-th Survival foe (k from 0): one of the duels you have won (cleared: their numbers), grown by k
  MB.survivalFoe = function (k, seed, cleared) {
    const S = MB.SURV, r = MB.rng(Math.imul((seed | 0) + 1, 0x9E3779B1) ^ Math.imul(k + 7, 0x85EBCA6B)), L = (cleared && cleared.length ? cleared : [1]).map((n) => MB.FIGHTS[n - 1]).filter(Boolean);
    const D = L[Math.floor(r() * L.length)];
    return Object.assign({}, D, { hp: Math.round(D.hp * (1 + S.hp * k)), skill: Math.min(0.9, D.skill + S.skill * k), mult: Math.round(D.mult * (1 + S.mult * k) * 100) / 100, master: false, surv: k + 1 });
  };
  MB.survivalPay = (k) => MB.SURV.coins + MB.SURV.step * k; // coins (and XP) for winning the k-th fight (k from 0)
  // a Duels rival for your level and stake (0 easy, 1 even, 2 hard), from a seed
  MB.rival = function (seed, lv, tier) {
    const U = MB.DUELS, mixS = (x) => { x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); return (x ^ (x >>> 16)) | 0; };
    const r = MB.rng(mixS((seed | 0) * 3 + tier + 1)), pick = (L) => L[Math.floor(r() * L.length)], w = pick(MB.WEAPON_IDS), base = ((seed | 0) * 5) % U.names.length; // (the names turn over with every duel fought)
    return { n: 0, rival: tier + 1, act: Math.min(MB.ACTS.length, 1 + Math.floor((lv - 1) / 3)), name: U.names[(base + tier * 3) % U.names.length], head: pick(U.heads), eye: pick(U.eyes), weapon: w,
      rune: tier >= 1 && r() < U.rune, ranged: pick(MB.RANGED_IDS), skill: clamp(U.skill[0] + U.skill[1] * lv + U.tier[tier], 0.1, 0.9),
      hp: U.hp[0] + U.hp[1] * lv + U.hp[2] * tier, mult: Math.round((U.mult[0] + U.mult[1] * lv + U.mult[2] * tier) * 100) / 100, coins: U.pay[tier] + U.payLv * lv,
      about: ['An easy rival.', 'A fair fight.', 'A hard rival.'][tier] };
  };

  /* ---------- the save ---------- */
  // (K10-R) the pieces of the fight screen that can be moved, hidden or made see-through (HUD ELEMENTS): where each one is at first. Positions are kept as a move from there
  MB.HUD = [
    { id: 'you', name: 'YOUR BARS', box: [4, 2, 126, 38] }, { id: 'foe', name: 'ENEMY BARS', box: [190, 2, 126, 38] }, { id: 'clock', name: 'CLOCK AND ROUND', box: [112, 0, 96, 32] },
    { id: 'hits', name: 'YOUR HITS', box: [4, 40, 104, 34] }, { id: 'ehits', name: 'ENEMY HITS', box: [212, 40, 104, 34] }, { id: 'keys', name: 'KEYS', box: [4, 148, 312, 30] },
  ];
  MB.hudOk = function (h) { // only known pieces, whole numbers, always inside the picture
    const out = {}; if (!h || typeof h !== 'object') return out;
    for (const E of MB.HUD) { const o = h[E.id]; if (!o || typeof o !== 'object') continue; const [x, y, w, H] = E.box, q = (v, a, b) => clamp(Math.round(Number(v) || 0), a, b), r = { x: q(o.x, -x, MB.W - w - x), y: q(o.y, -y, MB.H - H - y), off: o.off === true, see: [100, 70, 40].includes(o.see) ? o.see : 100 }; if (r.x || r.y || r.off || r.see !== 100) out[E.id] = r; }
    return out;
  };
  // (K9-P) may perk K be held, given the perks in d? It needs the perk above it in its path (and, when learning, a free point)
  const P_ok = (d, K) => { const L = MB.PERKS.filter((k) => k.path === K.path), i = L.indexOf(K); if (i > 0 && !d.perks.includes(L[i - 1].id)) return false; return MB.levelOf(d.xp) - 1 - d.perks.length >= 1; };
  MB.makeProgress = function (save) {
    const fresh = () => ({ v: 1, won: {}, tries: 0, coins: 0, owned: ['katana'], weapon: 'katana', armor: 0, stars: 0, band: 'red', bands: ['red'], xp: 0, up: {}, trials: {}, runes: [], perks: [], surv: { best: 0, runs: 0 }, duels: { won: 0, seed: 1 }, helm: 0, ranged: null, throws: [], star: false, gear: {}, /* (K10-R) upgrades: steps of armor, helm, star, kunai, ring */ /* (K9-J) you start with nothing to throw; star: the Throwing Stars were bought */ opts: { rim: true, /* (K10-Y) MOONLIT EDGES */ sound: true, music: true, shake: true, slow: true, cam: true, combo: false, /* (K10-I) combo attacks: off unless asked for, old saves too */ inputs: false, /* (K10-I) SHOW INPUTS */ fast: false, /* (K10-R) GAME SPEED: the old, faster one */ oldBlock: false, /* (K10-R) BLOCKING: the old rules */ hud: {}, /* (K10-R) HUD ELEMENTS that were moved or hidden: id -> { x, y, off, see } */ diff: 'normal' } });
    const ok = (d) => {
      const f = fresh(); if (!d || typeof d !== 'object') return f;
      const n = (v) => Math.max(0, Math.floor(Number(v) || 0));
      f.tries = n(d.tries); f.coins = n(d.coins); f.stars = n(d.stars); f.armor = Math.min(MB.ARMOR.length - 1, n(d.armor));
      if (d.won && typeof d.won === 'object') for (const D of MB.FIGHTS) { const w = d.won[D.n]; if (w && typeof w === 'object' && Number.isFinite(w.best)) f.won[D.n] = { best: n(w.best) }; }
      if (Array.isArray(d.owned)) for (const id of d.owned) if (MB.WEAPONS[id] && !f.owned.includes(id)) f.owned.push(id);
      if (f.owned.includes(d.weapon)) f.weapon = d.weapon;
      if (Array.isArray(d.bands)) for (const id of d.bands) if (MB.BANDS.some((B) => B.id === id) && !f.bands.includes(id)) f.bands.push(id); // (K8-V)
      if (f.bands.includes(d.band)) f.band = d.band;
      // (K9-A) XP (an old save without it gets the XP of the duels it has won) and forge steps for weapons you own
      f.xp = Number.isFinite(Number(d.xp)) && d.xp != null ? n(d.xp) : MB.FIGHTS.reduce((s, D) => s + (f.won[D.n] ? D.coins : 0), 0);
      if (d.trials && typeof d.trials === 'object') for (const T of MB.TRIALS) { const w = d.trials[T.id]; if (w && typeof w === 'object' && Number.isFinite(w.best)) f.trials[T.id] = { best: n(w.best) }; } // (K9-B)
      f.helm = Math.min(MB.HELMS.length - 1, n(d.helm)); // (K9-O)
      if (d.surv && typeof d.surv === 'object') f.surv = { best: n(d.surv.best), runs: n(d.surv.runs) }; // (K9-R)
      if (d.duels && typeof d.duels === 'object') f.duels = { won: n(d.duels.won), seed: Math.max(1, n(d.duels.seed)) }; // (K9-S)
      if (Array.isArray(d.perks)) for (const K of MB.PERKS) if (d.perks.includes(K.id) && P_ok(f, K)) f.perks.push(K.id); // (K9-P) in order, each needing the one above and a point
      // (K9-J) stars used to be free, so an old save lists them without having bought them: they count only with the star mark
      f.star = d.star === true; if (f.star) f.throws.push('star');
      if (Array.isArray(d.throws)) for (const id of d.throws) if (id !== 'star' && MB.RANGED[id] && !f.throws.includes(id)) f.throws.push(id);
      f.ranged = f.throws.includes(d.ranged) ? d.ranged : f.throws[0] || null;
      if (Array.isArray(d.runes)) for (const id of d.runes) if (f.owned.includes(id) && !f.runes.includes(id)) f.runes.push(id); // (K9-N)
      if (d.up && typeof d.up === 'object') for (const id of f.owned) { const u = Math.min(MB.FORGE.length, n(d.up[id])); if (u) f.up[id] = u; }
      if (d.opts && typeof d.opts === 'object') { for (const k of ['sound', 'music', 'shake', 'slow', 'cam', 'combo', 'inputs', 'fast', 'oldBlock', 'rim']) if (typeof d.opts[k] === 'boolean') f.opts[k] = d.opts[k]; if (MB.DIFF[d.opts.diff] != null) f.opts.diff = d.opts.diff; f.opts.hud = MB.hudOk(d.opts.hud); }
      if (d.gear && typeof d.gear === 'object') for (const k of ['armor', 'helm'].concat(MB.RANGED_IDS)) { const u = Math.min((MB.GEAR[k] || MB.GEAR.throw).steps.length, n(d.gear[k])); if (u && (k === 'armor' || (k === 'helm' ? f.helm > 0 : f.throws.includes(k)))) f.gear[k] = u; } // (K10-R)
      return f;
    };
    const D = () => ok(save.get('mb', null)), put = (d) => save.set('mb', d);
    const P = {
      data: D,
      opt(k, v) { const d = D(); d.opts[k] = v; put(d); },
      won: (n) => !!D().won[n],
      open: (n) => n === 1 || !!D().won[n - 1],
      cleared: () => Object.keys(D().won).length,
      next: () => { const d = D(); for (const F of MB.FIGHTS) if (!d.won[F.n]) return F.n; return MB.FIGHTS.length; },
      level: () => MB.levelOf(D().xp),
      // (K9-B) Trials: open once the master of their act is beaten; a first win pays T.coins (coins and XP), later ones a little
      trialOpen: (T) => !!D().won[MB.FIGHTS.find((F) => F.act === T.act && F.master).n],
      trialWon: (T) => !!D().trials[T.id],
      recordTrial(T, res) {
        const d = D(), first = !d.trials[T.id], lv0 = MB.levelOf(d.xp);
        const coins = res.win ? (first ? T.coins : MB.TRIAL_REPEAT.coins) : 0, xp = res.win ? (first ? T.coins : MB.TRIAL_REPEAT.xp) : MB.XP.lose;
        if (res.win) d.trials[T.id] = { best: Math.max(first ? 0 : d.trials[T.id].best, res.score) };
        d.tries++; d.stars += res.stars || 0; d.coins += coins; d.xp += xp; put(d);
        return { coins, xp, first: res.win && first, stars: d.stars, lv: MB.levelOf(d.xp), lvUp: MB.levelOf(d.xp) > lv0 };
      },
      upOf: (id) => D().up[id] || 0,
      // (K9-A) one forge step for a weapon you own: 'none', 'max', 'level', 'coins' or null (done)
      forge(id) { const d = D(), u = d.up[id] || 0, S = MB.FORGE[u]; if (!d.owned.includes(id)) return 'none'; if (!S) return 'max'; if (MB.levelOf(d.xp) < S.lv) return 'level'; if (d.coins < S.cost) return 'coins'; d.coins -= S.cost; d.up[id] = u + 1; put(d); return null; },
      // (K10-R) one upgrade of the armour, the helm you wear or a thing you throw ('armor', 'helm', 'star', 'kunai', 'ring'): 'none', 'max', 'level', 'coins' or null (done)
      gearUp: (k) => D().gear[k] || 0,
      upgrade(k) {
        const d = D(), G = MB.GEAR[k] || (MB.RANGED[k] && MB.GEAR.throw); if (!G || k === 'throw' || (k === 'helm' && !d.helm) || (MB.RANGED[k] && !d.throws.includes(k))) return 'none';
        const u = d.gear[k] || 0, S = G.steps[u]; if (!S) return 'max'; if (MB.levelOf(d.xp) < S[0]) return 'level'; if (d.coins < S[1]) return 'coins'; d.coins -= S[1]; d.gear[k] = u + 1; put(d); return null;
      },
      // (K9-N) a weapon's rune, bought once: 'none', 'have', 'level', 'coins' or null (done)
      buyRune(id) { const d = D(); if (!d.owned.includes(id)) return 'none'; if (d.runes.includes(id)) return 'have'; if (MB.levelOf(d.xp) < MB.RUNE.lv) return 'level'; if (d.coins < MB.RUNE.cost) return 'coins'; d.coins -= MB.RUNE.cost; d.runes.push(id); put(d); return null; },
      hasRune: (id) => D().runes.includes(id),
      buy(id) { const d = D(), W = MB.WEAPONS[id]; if (!W) return 'none'; if (d.owned.includes(id)) return 'have'; if (MB.levelOf(d.xp) < (MB.GEAR_LV[id] || 1)) return 'level'; if (d.coins < W.price) return 'coins'; d.coins -= W.price; d.owned.push(id); d.weapon = id; put(d); return null; },
      equip(id) { const d = D(); if (!d.owned.includes(id)) return 'none'; d.weapon = id; put(d); return null; },
      // (K8-V) headbands: buy one (it is worn at once) or wear one you have
      buyBand(id) { const d = D(), B = MB.BANDS.find((x) => x.id === id); if (!B) return 'none'; if (d.bands.includes(id)) return 'have'; if (d.coins < B.price) return 'coins'; d.coins -= B.price; d.bands.push(id); d.band = id; put(d); return null; },
      wearBand(id) { const d = D(); if (!d.bands.includes(id)) return 'none'; d.band = id; put(d); return null; },
      helmId: () => MB.HELMS[D().helm].id, // (K9-O)
      bandCol: () => { const id = D().band; return (MB.BANDS.find((x) => x.id === id) || MB.BANDS[0]).col; },
      // (K9-O) helms in order; things to throw (bought, then picked)
      // (K9-P) perks: points (one a level from 2), learn one ('points', 'locked', 'have' or null), forget them all
      points: () => { const d = D(); return MB.levelOf(d.xp) - 1 - d.perks.length; },
      canLearn: (id) => { const d = D(), K = MB.PERKS.find((k) => k.id === id); return !!K && !d.perks.includes(id) && P_ok(d, K); },
      learn(id) { const d = D(), K = MB.PERKS.find((k) => k.id === id); if (!K) return 'none'; if (d.perks.includes(id)) return 'have'; if (MB.levelOf(d.xp) - 1 - d.perks.length < 1) return 'points'; if (!P_ok(d, K)) return 'locked'; d.perks.push(id); put(d); return null; },
      forget() { const d = D(); d.perks = []; put(d); },
      // (K9-R) Survival: open after duel MB.SURV.open; a run ends with how many fights were won (coins and XP for each)
      survOpen: () => !!D().won[MB.SURV.open],
      recordSurvival(wins) {
        const d = D(), lv0 = MB.levelOf(d.xp); let coins = 0; for (let k = 0; k < wins; k++) coins += MB.survivalPay(k);
        const best = wins > d.surv.best; d.surv = { best: Math.max(d.surv.best, wins), runs: d.surv.runs + 1 }; d.tries++; d.coins += coins; d.xp += coins || MB.XP.lose; put(d);
        return { coins, xp: coins || MB.XP.lose, best, lv: MB.levelOf(d.xp), lvUp: MB.levelOf(d.xp) > lv0 };
      },
      // (K9-S) Duels: three rivals for your level (the same ones until you fight); a win pays the rival's coins (XP half), a loss a little XP
      duelsOpen: () => !!D().won[MB.DUELS.open],
      rivals: () => { const d = D(), lv = MB.levelOf(d.xp); return [0, 1, 2].map((t) => MB.rival(d.duels.seed, lv, t)); },
      recordDuel(R, win) {
        const d = D(), lv0 = MB.levelOf(d.xp), coins = win ? R.coins : 0, xp = win ? Math.round(R.coins / 2) : MB.XP.lose;
        d.duels = { won: d.duels.won + (win ? 1 : 0), seed: d.duels.seed + 1 }; d.tries++; d.coins += coins; d.xp += xp; put(d);
        return { coins, xp, lv: MB.levelOf(d.xp), lvUp: MB.levelOf(d.xp) > lv0 };
      },
      buyHelm() { const d = D(), nx = MB.HELMS[d.helm + 1]; if (!nx) return 'max'; if (MB.levelOf(d.xp) < nx.lv) return 'level'; if (d.coins < nx.price) return 'coins'; d.coins -= nx.price; d.helm++; put(d); return null; },
      buyThrow(id) { const d = D(), T = MB.RANGED[id]; if (!T) return 'none'; if (d.throws.includes(id)) return 'have'; if (MB.levelOf(d.xp) < T.lv) return 'level'; if (d.coins < T.price) return 'coins'; d.coins -= T.price; d.throws.push(id); if (id === 'star') d.star = true; d.ranged = id; put(d); return null; },
      pickThrow(id) { const d = D(); if (!d.throws.includes(id)) return 'none'; d.ranged = id; put(d); return null; },
      buyArmor() { const d = D(), nx = MB.ARMOR[d.armor + 1]; if (!nx) return 'max'; if (MB.levelOf(d.xp) < MB.ARMOR_LV[d.armor + 1]) return 'level'; if (d.coins < nx.price) return 'coins'; d.coins -= nx.price; d.armor++; put(d); return null; },
      // a finished duel: coins (half for a duel won before), the best score, stars thrown. Returns what was earned.
      record(M, res) {
        const d = D(), first = !d.won[M.n];
        d.tries++; d.stars += res.stars;
        let coins = 0;
        if (res.win) { coins = (first ? M.def.coins : Math.ceil(M.def.coins / 2)) + res.flawless * 10; const w = d.won[M.n]; d.won[M.n] = { best: Math.max(w ? w.best : 0, res.score) }; }
        else coins = Math.min(15, Math.floor(res.dealt / 10));
        const lv0 = MB.levelOf(d.xp), xp = res.win ? (first ? M.def.coins : Math.ceil(M.def.coins / 2)) : MB.XP.lose; // (K9-A)
        d.xp += xp; d.coins += coins; put(d);
        return { coins, first: res.win && first, stars: d.stars, xp, lv: MB.levelOf(d.xp), lvUp: MB.levelOf(d.xp) > lv0 };
      },
    };
    return P;
  };
})(globalThis);
