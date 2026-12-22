/* Catabolt - the screen: a 3D castle courtyard (Three.js, drawn on the hub's 3D layer), the catapult you aim by
   pulling back, the HUD (drawn on the normal 2D canvas on top), sounds and menus. The rules are in sim.js.
   Three.js and cannon.js load the first time Catabolt starts (KP.loadScripts), so the hub stays light. */
(function () {
  'use strict';
  const kl = (a, short) => KP.input.label(a, 'catabolt', short), kf = (str) => KP.input.fill(str, 'catabolt'); // (K5-I: the keys you really play with)
  let W = 960, H = 540; // (K11-V: a phone held upright gets a tall picture, see onResize)
  const isUp = () => H > W, onTouch = () => !!(KP.touch && KP.touch.active && KP.touch.active());
  // how wide the upright picture has to be so it is at least h high on this screen
  const slimW = (h, min) => Math.max(min, Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78)));
  const FONT = (px, w) => (w || 800) + ' ' + px + 'px "Segoe UI", system-ui, sans-serif';
  function text(g, s, x, y, font, col, align) { g.font = font; g.fillStyle = col; g.textAlign = align || 'left'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
  // words that go on to the next line when they are too long; gives back how many lines
  function wrapped(g, s, w, font) { g.font = font; const out = []; let l = ''; for (const q of String(s).split(' ')) { const n = l ? l + ' ' + q : q; if (l && g.measureText(n).width > w) { out.push(l); l = q; } else l = n; } if (l) out.push(l); return out; }
  function para(g, s, x, y, w, font, col, align, lh) { const L = wrapped(g, s, w, font); L.forEach((l, i) => text(g, l, x, y + i * lh, font, col, align)); return L.length; }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const panel = (g, x, y, w, h, a) => { rr(g, x, y, w, h, 10); g.fillStyle = 'rgba(28,30,38,' + (a || 0.82) + ')'; g.fill(); };
  const UPCAM = { fov: 72, back: { y: 11, z: 11, lookY: -3 }, close: { y: 7.5, z: 7, lookY: -1 } }; // (K11-V) upright: higher and wider, so the sides still show
  const NONE = { l: 0, r: 0, t: 0, b: 0 };
  const PULL = 220; // screen px of pull for full power
  // music (K3-D): a calm tune for the menus, a driving one in a level (made by the hub's synth, no files)
  const MENU_TRACK = { bpm: 92, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'sine', vol: 0.16 }, style: 'arp',
    chords: [['G2', 'G3', 'B3', 'D4'], ['E2', 'E3', 'G3', 'B3'], ['C3', 'C4', 'E4', 'G4'], ['D3', 'D4', 'F#4', 'A4']] };
  const BATTLE_TRACK = { bpm: 128, lead: { type: 'square', vol: 0.04, filter: 1900 }, bass: { type: 'triangle', vol: 0.17 }, style: 'arp',
    chords: [['E3', 'E4', 'G4', 'B4'], ['C3', 'C4', 'E4', 'G4'], ['D3', 'D4', 'F#4', 'A4'], ['B2', 'B3', 'D#4', 'F#4']] };
  const opt = (k) => KP.settings.get('gameplay.' + k);
  // a shot's flight, the same way the physics moves it (gravity and air drag), until it touches the ground (K3-E)
  function flyPath(kind, aimYaw, power, each) {
    const A = CB.AMMO[kind] || CB.AMMO.bolt, v = CB.aim(aimYaw, power), K = CB.CATAPULT.at, g = CB.PHYS.gravity, h = 1 / 120, damp = Math.pow(1 - A.drag, h);
    let x = K.x, y = K.y, z = K.z, vx = v.x, vy = v.y, vz = v.z;
    for (let i = 1; i < 2400; i++) {
      vy += g * h; vx *= damp; vy *= damp; vz *= damp; x += vx * h; y += vy * h; z += vz * h;
      if (y <= A.r) return { x, z };
      if (each) each(x, y, z, i);
    }
    return { x, z };
  }
  // how far a shot of each power lands, per ammo, to turn "land there" into a power
  const RANGE = {};
  function rangeTable(kind) {
    if (RANGE[kind]) return RANGE[kind];
    const K = CB.CATAPULT.at, T = (RANGE[kind] = []);
    for (let i = 0; i <= 200; i++) { const q = i / 200, p = flyPath(kind, 0, q); T.push([q, Math.hypot(p.x - K.x, p.z - K.z)]); }
    return T;
  }
  function powerFor(d, kind) {
    const T = rangeTable(kind || 'bolt');
    if (d <= T[0][1]) return 0;
    for (let i = 1; i < T.length; i++) if (T[i][1] >= d) { const a = T[i - 1], b = T[i]; return a[0] + ((d - a[1]) / (b[1] - a[1])) * (b[0] - a[0]); }
    return 1;
  }

  KP.registerGame({
    id: 'catabolt',
    name: 'Catabolt',
    kind: 'progressive',
    description: 'Defend the castle courtyard: pull back your catapult and fling orbs at the tumbling cube army.',
    width: W, height: H,
    hideHostTitle: true,
    subtitleBottom: '22%',
    howTo: {
      goal: 'Stop the cubes before they reach your catapult.',
      steps: [
        'Cubes roll out of the castle gates and tumble toward you. Each one that reaches you takes Base HP. At 0 you lose.',
        'Point at the ground where the orb should land and [[pull:click|press {pull}]]: the ring and dotted arc show the spot. (Settings has two other ways: Pull, a slingshot, and Charge, hold to build power.)',
        'A clean hit breaks a cube. Glancing or rolling hits only wear it down.',
        'Broken cubes burst into pieces that fly off and can break other cubes: knock them into each other for chain reactions and combos.',
        'Clear every wave to win.',
        'Out of a ball? Press {shop} (or [[pull:click|press {pull} on]] the empty slot) for the ball shop: buy more with gems (or, in the Campaign, new balls with coins) without leaving the battle.',
        'Ammo ({ammo1+ammo2+ammo3+ammo4+ammo5+ammo6}, {wheel}, or [[pull:click|press {pull} on]] the bar): Bolt orb (unlimited, but the slowest to reload), Burst (explodes), Fireball (sets cubes on fire; fire spreads when they touch), Frost (an ice patch: cubes slow down and slide), Lure (a heart bubble that pulls cubes in, then pops) and Void (a black hole that sucks cubes in).',
        'Cubes: red (normal), blue (fast), green (splits into small cubes when broken) and iron (heavy: shrugs off pieces, fire and blasts; hit it hard). Now and then a purple Gem cube rolls out: break it for gems! It never hurts your base, but if it gets past you its gems are gone. Later levels have more of them.',
        'Campaign: an endless siege. Every cube you break gives coins (more in later waves), and the castle Treasury earns coins even while you are away. Spend coins on upgrades (damage, reload, walls, coins, treasury, helper catapults) and new balls (yours to keep, unlimited). Every 5th wave gives a crest for the skin tree (looks for the catapult, balls and banners). If the walls fall you go back to the last checkpoint (waves 1, 6, 11, ...) and keep your coins.',
      ],
      controls: [
        '{pull}: press it where the orb should land (Point). Pull: press, pull back, let go. Charge: hold, let go. {look} cancels a pull or charge.',
        '{left} / {right}, or hold {look} and move [[pad:the mouse|the right stick]]: turn to look around.',
        '{ammo1+ammo2+ammo3+ammo4+ammo5+ammo6} or {wheel}: pick the ammo.',
        '{shop}: the ball shop (the battle waits while it is open). {fast}: fast forward.',
        '[[pad:Esc or {pause}|{pause}]]: pause.',
      ],
      tips: ['Cubes close together are the best targets: one break can take out the neighbours.', 'The dotted arc shows where your orb will land.'],
    },
    icon: {
      rows: ['....RR...', '...RRRR..', '....RR...', '..B......', '.BBB.WW..', '..B.WWWW.', 'WWWWWWWWW'],
      palette: { R: '#e24b4a', B: '#3d8fe8', W: '#9a6b3c' },
    },
    achievements: [
      { id: 'first-break', name: 'First Break', desc: 'Break your first cube.' },
      { id: 'camp-25', name: 'Siege Master', desc: 'Reach wave 25 in the Campaign.' },
      { id: 'camp-skin', name: 'Dressed Up', desc: 'Buy a look from the Campaign skin tree.' },
      { id: 'combo-5', name: 'Five in a Row', desc: 'Reach a x5 combo.' },
      { id: 'courtyard', name: 'Courtyard Held', desc: 'Win The Courtyard.' },
      { id: 'untouched', name: 'Untouched', desc: 'Win a level without losing any Base HP (a Perfect).', secret: true },
      { id: 'easy-done', name: 'Easy Does It', desc: 'Clear all 10 Easy levels.' },
      { id: 'medium-done', name: 'Holding the Line', desc: 'Clear all 10 Medium levels.' },
      { id: 'hard-done', name: 'Cube King Slayer', desc: 'Clear all 10 Hard levels.' },
      { id: 'all-stars', name: 'Ninety Stars', desc: 'Get 3 stars on every level.' },
      { id: 'endless-10', name: 'Unbroken', desc: 'Hold out to wave 10 in Endless.' },
      { id: 'shopper', name: 'Supplies', desc: 'Buy something in the shop.' },
      { id: 'battle-shop', name: 'Fresh Ammo', desc: 'Buy a ball in the middle of a battle.' },
    ],
    uses: ['left', 'right', 'pause'],
    // (K5-M) controller: the right stick aims and A fires (or: hold A, pull, let go), the left stick or d-pad turns, B cancels a
    // shot (or held, the right stick looks around), LB holds the balls, d-pad up / down or RB = next ball, X shop, Y fast forward
    pad: { 2: 'shop', 3: 'fast', 5: 'wheel:1', 12: 'wheel:-1', 13: 'wheel:1', 14: 'left', 15: 'right' },
    padWheels: { 4: { title: 'Ball', items: [['ammo1', 'Bolt orb'], ['ammo2', 'Burst'], ['ammo3', 'Fireball'], ['ammo4', 'Frost'], ['ammo5', 'Lure'], ['ammo6', 'Void']] } },
    padNormal: 'The right stick aims, {0} fires the way you picked in Gameplay (Point, Pull or Charge), the left stick turns.',
    padStyles: [ // (K5-Q)
      { id: 'sling', name: 'Slingshot stick', info: 'Pull the right stick back to bend the catapult: further = stronger, sideways = aim. {7} or {0} fires while you pull. The left stick turns.', analog: true,
        pad: { 0: 'pull', 2: 'shop', 3: 'fast', 5: 'wheel:1', 6: [], 7: 'pull', 12: 'wheel:-1', 13: 'wheel:1', 14: 'left', 15: 'right' } },
      { id: 'gunner', name: 'Gunner', info: 'The right stick aims, {7} fires, {6} looks around (or cancels), {4} and {5} change the ball. The ball wheel is on {8}.',
        pad: { 2: 'shop', 3: 'fast', 4: 'wheel:-1', 5: 'wheel:1', 6: 'look', 7: 'pull', 12: 'wheel:-1', 13: 'wheel:1', 14: 'left', 15: 'right' },
        padWheels: { 8: { title: 'Ball', items: [['ammo1', 'Bolt orb'], ['ammo2', 'Burst'], ['ammo3', 'Fireball'], ['ammo4', 'Frost'], ['ammo5', 'Lure'], ['ammo6', 'Void']] } } },
    ],
    actions: [
      { id: 'pull', label: 'Pull back and let go to fire', keys: ['Mouse0', null] },
      { id: 'look', label: 'Look around (hold it), or cancel a pull', keys: ['Mouse2', null] },
      { id: 'start', label: 'Start / next', keys: ['Space', 'Enter'] },
      { id: 'ammo1', label: 'Bolt orb', keys: ['Digit1', null] },
      { id: 'ammo2', label: 'Burst', keys: ['Digit2', null] },
      { id: 'ammo3', label: 'Fireball', keys: ['Digit3', null] },
      { id: 'ammo4', label: 'Frost', keys: ['Digit4', null] },
      { id: 'ammo5', label: 'Lure', keys: ['Digit5', null] },
      { id: 'ammo6', label: 'Void', keys: ['Digit6', null] },
      { id: 'shop', label: 'Open / close the ball shop', keys: ['KeyB', null] },
      { id: 'fast', label: 'Fast forward on / off', keys: ['KeyF', null] },
    ],
    progress(save) { const p = save.get('prog', null); if (!p || !p.stars) return 'New'; const st = Object.values(p.stars).reduce((a, b) => a + (b | 0), 0), n = Object.keys(p.cleared || {}).length; return n + ' of 30 levels · ★' + st; },

    create(ctx) {
      const inp = ctx.input;
      let state = 'loading', loadErr = null, t = 0, ended = false;
      let m = null, three = null, yaw = 0, pull = null, hover = null, hits = [], sel = 'bolt', levelId = 'courtyard-1';
      let tab = 'easy', results = null, toast = null;
      let shopOpen = false, fast = false; // (K3-T) the in-game ball shop, and fast forward
      /* ---------- save data (K3-C): gems, ammo you own, upgrades, stars, best scores, cleared levels, records ----------
         Kept under this game's own save. Anything missing or broken falls back to a fresh start for that part. */
      const AMMO_KINDS = CB.AMMO_LIST.filter((k) => !CB.AMMO[k].unlimited);
      const num = (v, max) => (Number.isFinite(+v) ? Math.max(0, Math.min(max || 1e9, Math.floor(+v))) : 0);
      function loadProg() {
        const raw = ctx.save.get('prog', null), p = { gems: 0, ammo: {}, bolt: 0, walls: 0, stars: {}, best: {}, cleared: {}, endless: { wave: 0, score: 0 }, stats: { kills: 0, shots: 0, wins: 0, losses: 0, perfect: 0, played: 0 } };
        for (const k of AMMO_KINDS) p.ammo[k] = CB.SHOP.gift[k] || 0;
        if (!raw || typeof raw !== 'object') return p;
        p.gems = num(raw.gems); p.bolt = num(raw.bolt, CB.SHOP.bolt.length); p.walls = num(raw.walls, CB.SHOP.walls.length);
        if (raw.ammo && typeof raw.ammo === 'object') for (const k of AMMO_KINDS) p.ammo[k] = num(raw.ammo[k], 999);
        for (const L of CB.LEVELS) {
          if (raw.stars && raw.stars[L.id] != null) p.stars[L.id] = num(raw.stars[L.id], 3);
          if (raw.best && raw.best[L.id] != null) p.best[L.id] = num(raw.best[L.id]);
          if (raw.cleared && raw.cleared[L.id]) p.cleared[L.id] = true;
        }
        if (raw.endless) { p.endless.wave = num(raw.endless.wave); p.endless.score = num(raw.endless.score); }
        if (raw.stats) for (const k of Object.keys(p.stats)) p.stats[k] = num(raw.stats[k]);
        return p;
      }
      const prog = loadProg();
      const saveProg = () => ctx.save.set('prog', prog);
      // the Campaign (K3-R): its own save; lastSeen is kept fresh while you play (so time away is only real time away)
      const camp = CB.Camp.clean(ctx.save.get('camp', null), Date.now());
      let campSaveT = 0, campTab = 'up', coinFrac = 0, siegeCoins = 0;
      const saveCamp = () => { camp.lastSeen = Date.now(); ctx.save.set('camp', camp); };
      const helpers = []; // (helper catapults in a Campaign siege: { at, t, kick, mesh })
      const levelIndex = (id) => CB.LEVELS.findIndex((L) => L.id === id);
      const unlocked = (i) => i === 0 || !!prog.cleared[CB.LEVELS[i - 1].id];
      const onSale = (k) => { const a = CB.SHOP.ammo[k]; return !a.after || !!prog.cleared[a.after]; };
      const wallsHp = () => CB.SHOP.walls.slice(0, prog.walls).reduce((n, w) => n + w.hp, 0);
      const totalStars = () => Object.values(prog.stars).reduce((a, b) => a + b, 0);
      const pops = [], sndT = {};
      let shake = 0, flash = 0, callout = null, track = null, charge = null;
      const threat = { l: 0, r: 0 }, perf = { acc: 0, n: 0, playT: 0, dropped: false };
      const sfx = (k, gap, fn) => { if ((sndT[k] || 0) > t) return; sndT[k] = t + gap; fn(); };

      KP.loadScripts(['vendor/three.min.js', 'vendor/cannon.min.js']).then(() => { if (state === 'loading') { try { three = build(); applySkins(); state = 'menu'; } catch (e) { loadErr = e.message; console.error(e); } } }, (e) => { loadErr = e.message; });

      // (K3-R) the looks you wear from the skin tree: catapult wood, banner colour, and how balls look and trail
      const skin = (slot) => CB.CAMP.tree[camp.eq[slot]] || {};
      function applySkins() {
        if (!three) return;
        const C1 = skin('cat'), B = skin('castle');
        three.woodM.color.set(C1.wood || '#9a6b3c'); three.woodDM.color.set(C1.dark || '#6e4a28');
        three.woodM.emissive.set(C1.glow ? C1.wood : '#000000'); three.woodM.emissiveIntensity = C1.glow ? 0.35 : 0;
        for (const fl of three.flagList.concat(three.bannerList || [])) fl.material.color.set(B.banner || '#f7f7f9');
      }
      const orbGeoFor = (k) => (skin('ball').pixel ? three.orbBox[k] : three.orbGeo[k]);

      /* ================= the 3D world ================= */
      function build() {
        const THREE = window.THREE, canvas = ctx.layer3d(), low = ctx.quality === 'low';
        const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
        renderer.setPixelRatio(1); renderer.setSize(canvas.width, canvas.height, false);
        renderer.shadowMap.enabled = !low; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; // (K6-T: richer colours)
        const scene = new THREE.Scene();
        const disposables = [];
        // (K6-T) pixel pictures, drawn here (crisp up close, smooth far away)
        const pix = (n, draw, rep) => { const c = document.createElement('canvas'); c.width = c.height = n; const g2 = c.getContext('2d'); draw(g2, n); const tx = new THREE.CanvasTexture(c); tx.magFilter = THREE.NearestFilter; tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; if (rep) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rep[0], rep[1]); } disposables.push(tx); return tx; };
        const noise = (() => { let s = 11; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
        // (K6-T) a sky: deep blue at the top, pale at the horizon (the fog fades into it)
        scene.background = pix(64, (g2, n) => { const gr = g2.createLinearGradient(0, 0, 0, n); gr.addColorStop(0, '#4f8fe0'); gr.addColorStop(0.55, '#9cc6ef'); gr.addColorStop(1, '#dcecf8'); g2.fillStyle = gr; g2.fillRect(0, 0, n, n); });
        scene.background.magFilter = THREE.LinearFilter;
        scene.fog = new THREE.Fog('#d4e6f5', 80, 170);
        const camera = new THREE.PerspectiveCamera(isUp() ? UPCAM.fov : 58, canvas.width / canvas.height, 0.1, 400);
        scene.add(new THREE.HemisphereLight('#e4f0ff', '#b9ab8c', 1.25));
        const sun = new THREE.DirectionalLight('#fff0d4', 2.9); // (K6-T: a warmer sun, a little more contrast)
        sun.position.set(-30, 50, 20); sun.target.position.set(0, 0, -25); scene.add(sun.target);
        sun.castShadow = !low;
        const sz = ctx.quality === 'high' ? 4096 : 2048;
        sun.shadow.mapSize.set(sz, sz); Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 50, bottom: -50, near: 1, far: 140 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
        scene.add(sun);
        const mat = (o) => { const x = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85, metalness: 0 }, o)); disposables.push(x); return x; };
        const geo = (x) => { disposables.push(x); return x; };
        const brick = pix(32, (g2) => { g2.fillStyle = '#c9c4ba'; g2.fillRect(0, 0, 32, 32); for (let r = 0; r < 4; r++) for (let k = -1; k < 3; k++) { const x = k * 16 + (r % 2) * 8, v = 228 + Math.floor(noise() * 22); g2.fillStyle = 'rgb(' + v + ',' + (v - 3) + ',' + (v - 9) + ')'; g2.fillRect(x + 1, r * 8 + 1, 15, 7); for (let q = 0; q < 5; q++) { const w = v - 14 - Math.floor(noise() * 14); g2.fillStyle = 'rgb(' + w + ',' + (w - 3) + ',' + (w - 8) + ')'; g2.fillRect(x + 1 + Math.floor(noise() * 15), r * 8 + 1 + Math.floor(noise() * 7), 1, 1); } g2.fillStyle = 'rgba(255,255,255,.35)'; g2.fillRect(x + 1, r * 8 + 1, 15, 1); } }, [1, 1]);
        const bricks = (gm, w, h, d) => { const uv = gm.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; uv.setXY(i, uv.getX(i) * dims[f][0] / 2.4, uv.getY(i) * dims[f][1] / 2.4); } uv.needsUpdate = true; return gm; }; // (K6-T: one picture = 2.4 m of wall)
        const stone = mat({ color: '#f4f1ec', map: brick }), stone2 = mat({ color: '#e2ded6', map: brick }), dark = mat({ color: '#3d3d46', roughness: 1 }), lamp = mat({ color: '#ffe7a8', emissive: '#ffcf6a', emissiveIntensity: 0.9 });
        const box = (w, h, d, x, y, z, mt, shadow) => { const gm = new THREE.BoxGeometry(w, h, d); if (!mt || mt === stone || mt === stone2) bricks(gm, w, h, d); const b = new THREE.Mesh(geo(gm), mt || stone); b.position.set(x, y, z); b.castShadow = shadow !== false; b.receiveShadow = true; scene.add(b); return b; };
        // the courtyard floor: pale stone tiles
        // (K6-T) pixel flagstones: four stones to a picture, each its own shade, with specks and a worn edge
        const tex = pix(64, (g2) => { g2.fillStyle = '#b9b6ae'; g2.fillRect(0, 0, 64, 64); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 222 + Math.floor(noise() * 20); g2.fillStyle = 'rgb(' + v + ',' + (v - 2) + ',' + (v - 7) + ')'; g2.fillRect(i * 16 + 1, j * 16 + 1, 15, 15); g2.fillStyle = 'rgba(255,255,255,.3)'; g2.fillRect(i * 16 + 1, j * 16 + 1, 15, 1); g2.fillStyle = 'rgba(0,0,0,.06)'; g2.fillRect(i * 16 + 1, j * 16 + 15, 15, 1); for (let q = 0; q < 7; q++) { const w = v - 12 - Math.floor(noise() * 18); g2.fillStyle = 'rgb(' + w + ',' + (w - 2) + ',' + (w - 6) + ')'; g2.fillRect(i * 16 + 2 + Math.floor(noise() * 13), j * 16 + 2 + Math.floor(noise() * 13), 1, 1); } } }, [10, 13]);
        const floor = new THREE.Mesh(geo(new THREE.PlaneGeometry(64, 84)), mat({ map: tex, color: '#d8d4cc', roughness: 0.95 }));
        floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.005, -25); floor.receiveShadow = true; scene.add(floor);
        const grassTex = pix(32, (g2) => { g2.fillStyle = '#5f9e43'; g2.fillRect(0, 0, 32, 32); for (let q = 0; q < 90; q++) { g2.fillStyle = ['#6cae4c', '#548f3a', '#78b957', '#4d8535'][q % 4]; g2.fillRect(Math.floor(noise() * 32), Math.floor(noise() * 32), 1, 2); } }, [90, 90]);
        const grass = new THREE.Mesh(geo(new THREE.PlaneGeometry(420, 420)), mat({ map: grassTex, roughness: 1 })); grass.rotation.x = -Math.PI / 2; grass.position.set(0, -0.02, -40); grass.receiveShadow = !low; scene.add(grass);
        // (K6-T) the land round the castle: green hills and blocky trees (a few instanced meshes, no shadows: cheap)
        { const hillM = mat({ color: '#5a9a40', roughness: 1 }), leafM = mat({ color: '#2f6e34', roughness: 1 }), leafM2 = mat({ color: '#3f8a3e', roughness: 1 }), trunkM = mat({ color: '#6b4a2b', roughness: 1 });
          const hills = [[-70, -150, 70, 16, 40], [-10, -170, 90, 22, 40], [60, -150, 70, 14, 40], [110, -110, 50, 12, 60], [-115, -100, 50, 10, 60], [0, -125, 60, 9, 20]];
          for (const [x, z, w, h2, d] of hills) { const hl = new THREE.Mesh(geo(new THREE.BoxGeometry(w, h2, d)), hillM); hl.position.set(x, h2 / 2 - 0.5, z); scene.add(hl); const top = new THREE.Mesh(geo(new THREE.BoxGeometry(w * 0.6, h2 * 0.35, d * 0.6)), hillM); top.position.set(x + w * 0.08, h2 + h2 * 0.17 - 0.5, z); scene.add(top); }
          const spots = []; for (let i = 0; i < 70; i++) { const side = i % 3, x = side === 0 ? (noise() - 0.5) * 150 : (side === 1 ? -1 : 1) * (38 + noise() * 40), z = side === 0 ? -76 - noise() * 40 : -70 + noise() * 82; if (Math.abs(x) < 34 && z > -72) continue; spots.push([x, z, 0.8 + noise() * 0.7]); }
          const geoB = geo(new THREE.BoxGeometry(1, 1, 1)), trunk = new THREE.InstancedMesh(geoB, trunkM, spots.length), leaf = new THREE.InstancedMesh(geoB, leafM, spots.length), leaf2 = new THREE.InstancedMesh(geoB, leafM2, spots.length), ob = new THREE.Object3D();
          spots.forEach(([x, z, s], i) => { ob.rotation.y = (i * 0.7) % 1.5; ob.position.set(x, 1.2 * s, z); ob.scale.set(0.7 * s, 2.4 * s, 0.7 * s); ob.updateMatrix(); trunk.setMatrixAt(i, ob.matrix); ob.position.set(x, 3.4 * s, z); ob.scale.set(3 * s, 2.6 * s, 3 * s); ob.updateMatrix(); leaf.setMatrixAt(i, ob.matrix); ob.position.set(x, 5.2 * s, z); ob.scale.set(1.8 * s, 1.6 * s, 1.8 * s); ob.updateMatrix(); leaf2.setMatrixAt(i, ob.matrix); });
          for (const im of [trunk, leaf, leaf2]) { im.instanceMatrix.needsUpdate = true; scene.add(im); } }
        // (K6-T) blocky white clouds drifting high up (no fog on them, so they show in the far sky)
        const skyM = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#d8e6f6', emissiveIntensity: 0.55, fog: false }); disposables.push(skyM);
        const puffs = new THREE.InstancedMesh(geo(new THREE.BoxGeometry(1, 1, 1)), skyM, 60); puffs.userData.at = []; puffs.frustumCulled = false;
        for (let c = 0; c < 12; c++) { const cx = (noise() - 0.5) * 360, cy = 55 + noise() * 25, cz = -120 - noise() * 120; for (let k = 0; k < 5; k++) puffs.userData.at.push([cx + (k - 2) * 7 + noise() * 4, cy + (k % 2) * 3, cz + (noise() - 0.5) * 8, 9 + noise() * 7, 5 + noise() * 3, 8 + noise() * 6]); }
        scene.add(puffs);
        // the castle: front wall with battlements, towers, the main gate, side walls and gatehouses
        const A = CB.ARENA, Wd = A.halfWidth;
        box(Wd * 2 + 4, 8, 2, 0, 4, A.back - 1);
        for (let x = -Wd; x <= Wd; x += 3) box(1.6, 1.2, 2.2, x, 8.6, A.back - 1);
        box(2, 6, A.front - A.back + 4, -Wd - 1, 3, (A.back + A.front) / 2, stone2);
        box(2, 6, A.front - A.back + 4, Wd + 1, 3, (A.back + A.front) / 2, stone2);
        for (const s of [-1, 1]) for (let z = A.back + 2; z < A.front; z += 3.2) box(2.2, 0.9, 1.3, s * (Wd + 1), 6.45, z, stone2);
        const gate = CB.ARENA.gates.main;
        box(gate.w + 2.4, 7, 1.4, 0, 3.5, A.back + 0.6, stone2);
        box(gate.w, 5, 0.4, 0, 2.5, A.back + 1.35, dark, false);
        for (let i = -2; i <= 2; i++) box(0.25, 5, 0.2, i * 1.2, 2.5, A.back + 1.6, mat({ color: '#25252c' }), false);
        const tower = (x, z, h) => {
          box(6, h, 6, x, h / 2, z);
          for (const [dx, dz] of [[-2.4, -2.4], [0, -2.4], [2.4, -2.4], [-2.4, 0], [2.4, 0], [-2.4, 2.4], [0, 2.4], [2.4, 2.4]]) box(1.2, 1.2, 1.2, x + dx, h + 0.6, z + dz);
          for (const wx of [-1.6, 0, 1.6]) box(0.8, 1, 0.1, x + wx, h - 2.5, z + 3.05, lamp, false);
          const pole = box(0.12, 4, 0.12, x, h + 2.6, z, mat({ color: '#77757f' }));
          const flag = new THREE.Mesh(geo(new THREE.PlaneGeometry(2.2, 1.2)), mat({ color: '#f7f7f9', side: THREE.DoubleSide }));
          flag.position.set(x + 1.15, h + 4, z); scene.add(flag); flags.push(flag);
          return pole;
        };
        const flags = [];
        tower(-Wd, A.back - 1, 13); tower(Wd, A.back - 1, 13); tower(-10, A.back - 1, 11); tower(10, A.back - 1, 11);
        const banners = []; // (K6-T) long banners down the castle front, with a gold edge
        const bannerTex = pix(16, (g2) => { g2.fillStyle = '#ffffff'; g2.fillRect(0, 0, 16, 16); g2.fillStyle = 'rgba(0,0,0,.42)'; g2.fillRect(0, 0, 1, 16); g2.fillRect(15, 0, 1, 16); g2.fillRect(0, 0, 16, 1); g2.fillStyle = 'rgba(0,0,0,.2)'; g2.fillRect(2, 0, 1, 16); g2.fillRect(13, 0, 1, 16);
          for (const [x, y, w, h3] of [[5, 4, 6, 6], [6, 3, 1, 1], [9, 3, 1, 1], [7, 10, 2, 2]]) { g2.fillStyle = 'rgba(0,0,0,.38)'; g2.fillRect(x, y, w, h3); } g2.fillStyle = 'rgba(255,255,255,.6)'; g2.fillRect(6, 5, 2, 2); g2.fillStyle = 'rgba(0,0,0,.3)'; g2.fillRect(0, 14, 16, 2); g2.clearRect(4, 15, 8, 1); g2.clearRect(6, 14, 4, 1); });
        for (const bx of [-20, -5, 5, 20]) { const bn = new THREE.Mesh(geo(new THREE.PlaneGeometry(2.2, 4.6)), mat({ color: '#f7f7f9', map: bannerTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide })); bn.position.set(bx, 5.2, A.back + 0.02); scene.add(bn); banners.push(bn); box(2.5, 0.22, 0.25, bx, 7.55, A.back + 0.1, mat({ color: '#c99a2e', metalness: 0.4, roughness: 0.5 }), false); }
        for (const id of ['left', 'right']) { const g = CB.ARENA.gates[id], s = Math.sign(g.x); box(4, 6, 7, s * (Wd - 1), 3, g.z, stone2); box(0.3, 4, g.w, s * (Wd - 3.1), 2, g.z, dark, false); }
        // the cube cloud over the gate (where they come from): a slow-turning heap of pale blocks
        const cloud = new THREE.Group(); cloud.position.set(0, 16, A.back - 3); scene.add(cloud);
        const R = (() => { let s = 5; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
        for (let i = 0; i < 46; i++) { const s = 1.4 + R() * 2.6; const b = new THREE.Mesh(geo(new THREE.BoxGeometry(s, s, s)), R() < 0.2 ? stone2 : stone); b.position.set((R() - 0.5) * 12, (R() - 0.5) * 6, (R() - 0.5) * 6); b.castShadow = true; cloud.add(b); }
        // lantern pillars
        for (const [x, z] of CB.PILLARS) { box(1.2, 1.8, 1.2, x, 0.9, z, stone2); box(0.8, 0.6, 0.8, x, 2.1, z, lamp, false); }
        // the base line: a ring of small blocks round you (cubes that cross it hit your base)
        const ringMat = mat({ color: '#d9a441', emissive: '#a8781e', emissiveIntensity: 0.25 });
        for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; if (Math.cos(a) > 0.55) continue; box(0.7, 0.12, 0.35, Math.sin(a) * A.base.r, 0.06, -Math.cos(a) * A.base.r * -1, ringMat, false).rotation.y = -a; }
        // you: a pivot that turns with your view, holding the camera and the catapult
        const pivot = new THREE.Group(); scene.add(pivot);
        camera.position.set(0, 3.4, 3.4); camera.lookAt(0, 1.0, -26); pivot.add(camera);
        const wood = mat({ color: '#9a6b3c', roughness: 0.8 }), woodD = mat({ color: '#6e4a28', roughness: 0.85 }), iron = mat({ color: '#55545c', metalness: 0.4, roughness: 0.5 });
        const pb = (w, h, d, x, y, z, mt) => { const b = new THREE.Mesh(geo(new THREE.BoxGeometry(w, h, d)), mt); b.position.set(x, y, z); b.castShadow = true; pivot.add(b); return b; };
        for (const s of [-1, 1]) { pb(0.35, 0.35, 4.2, s * 1.35, 0.25, -0.4, wood).rotation.x = 0.05; const up = pb(0.32, 1.25, 0.32, s * 1.35, 0.85, -1.2, woodD); up.rotation.z = s * 0.1; pb(0.22, 0.22, 0.22, s * 1.35, 1.5, -1.2, iron); pb(0.22, 0.22, 0.22, s * 1.35, 0.42, 1.2, iron); }
        pb(3.0, 0.26, 0.3, 0, 1.45, -1.25, wood); // (low crossbar: the view of the courtyard stays clear)
        // (K3-Q) a real catapult: a padded stop on the crossbar, wheels, a twisted-rope spring at the pivot, a winch at the back
        const leather = mat({ color: '#7a3b22', roughness: 0.9 }), rope = mat({ color: '#c9b07a', roughness: 1 });
        pb(0.62, 0.2, 0.36, 0, 1.3, -1.25, leather); // the pad the arm slams into
        const wheels = [];
        for (const [wx, wz] of [[-1.62, -1.95], [1.62, -1.95], [-1.62, 1.15], [1.62, 1.15]]) {
          const wg2 = new THREE.Group(); wg2.position.set(wx, 0.46, wz); pivot.add(wg2);
          const rim = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.46, 0.46, 0.18, 16)), woodD); rim.rotation.z = Math.PI / 2; rim.castShadow = true; wg2.add(rim);
          for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(geo(new THREE.BoxGeometry(0.2, 0.08, 0.84)), wood); sp.rotation.x = (k * Math.PI) / 3; wg2.add(sp); }
          const hub = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.11, 0.11, 0.24, 8)), iron); hub.rotation.z = Math.PI / 2; wg2.add(hub);
          wheels.push(wg2);
        }
        // the arm turns (aim) on a turntable, and swings up on its pivot
        const turn = new THREE.Group(); turn.position.set(0, 0.62, 0.4); pivot.add(turn);
        const coils = [];
        for (const cx of [-0.48, 0.48]) { const c = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.24, 0.24, 0.5, 12)), rope); c.rotation.z = Math.PI / 2; c.position.set(cx, 0.1, 0); c.castShadow = true; turn.add(c); coils.push(c);
          for (let k = 0; k < 3; k++) { const band = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.255, 0.255, 0.05, 12)), woodD); band.rotation.z = Math.PI / 2; band.position.set(cx - 0.18 + k * 0.18, 0.1, 0); turn.add(band); } }
        const axle = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.08, 0.08, 1.5, 8)), iron); axle.rotation.z = Math.PI / 2; axle.position.y = 0.1; turn.add(axle);
        const winch = new THREE.Group(); winch.position.set(0, 0.62, 1.35); pivot.add(winch);
        { const drum = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.17, 0.17, 1.9, 10)), wood); drum.rotation.z = Math.PI / 2; winch.add(drum);
          for (const sx of [-1.02, 1.02]) for (let k = 0; k < 4; k++) { const h2 = new THREE.Mesh(geo(new THREE.BoxGeometry(0.07, 0.62, 0.07)), woodD); h2.position.x = sx; h2.rotation.x = (k * Math.PI) / 4; winch.add(h2); } }
        const cable = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.03, 0.03, 1, 6)), rope); pivot.add(cable);
        const arm = new THREE.Group(); turn.add(arm);
        const armBeam = new THREE.Mesh(geo(new THREE.BoxGeometry(0.4, 0.3, 2.4)), wood); armBeam.position.set(0, 0.25, -0.9); armBeam.castShadow = true; arm.add(armBeam);
        const armBand = new THREE.Mesh(geo(new THREE.BoxGeometry(0.44, 0.34, 0.12)), iron); armBand.position.set(0, 0.25, -0.45); arm.add(armBand);
        const hook = new THREE.Object3D(); hook.position.set(0, 0.08, -0.7); arm.add(hook); // (where the winch rope pulls)
        const bowl = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.62, 0.42, 0.34, 20, 1, true)), woodD); bowl.position.set(0, 0.55, -2.05); bowl.material.side = THREE.DoubleSide; arm.add(bowl);
        const bowlBase = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 20)), woodD); bowlBase.position.set(0, 0.4, -2.05); arm.add(bowlBase);
        // the loaded orb (sits in the bowl) and the flying ones: each ammo has its own colour and glow
        const orbGeo = {}, orbMat = {};
        for (const [k, A] of Object.entries(CB.AMMO)) { orbGeo[k] = geo(new THREE.SphereGeometry(A.r, 24, 16)); orbMat[k] = mat({ color: A.color, emissive: A.glow, emissiveIntensity: k === 'void' ? 1 : 0.6, roughness: 0.25, metalness: 0.1 }); }
        const loaded = new THREE.Mesh(orbGeo.bolt, orbMat.bolt); loaded.position.set(0, 0.95, -2.05); loaded.castShadow = true; arm.add(loaded);
        // the aim: dotted arc and a landing ring
        const dotGeo = geo(new THREE.SphereGeometry(0.09, 8, 6)), dotMat = mat({ color: '#9fd0ff', emissive: '#5aa8ff', emissiveIntensity: 1 });
        const dots = new THREE.InstancedMesh(dotGeo, dotMat, 40); dots.count = 0; scene.add(dots);
        const reticle = new THREE.Mesh(geo(new THREE.RingGeometry(0.7, 0.85, 32)), mat({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.6, transparent: true, opacity: 0.85 }));
        reticle.rotation.x = -Math.PI / 2; reticle.visible = false; scene.add(reticle);
        // cubes and pieces: one mesh each (made as they appear), sparks as a small pool
        const cubeGeo = {}, cubeMat = {}, burnMat = {}, iceMat = {};
        const MARK = { // (K6-T) 16 x 16, '#' dark, '+' light, drawn over the face
          red: ['', '', '', '', '', '      ++++', '     +    +', '     +    +', '     +    +', '     +    +', '      ++++'],
          blue: ['', '', '', '', '    #     #', '     #     #', '      #     #', '       #     #', '      #     #', '     #     #', '    #     #'],
          green: ['', '', '', '       ##', '      ####', '     ######', '       ##', '    ## ## ##', '   ###### ###', '    ## ## ##', '       ##'],
          sprout: ['', '', '', '', '', '       ++', '      ++++', '       ++'],
          iron: ['', '  #          #', '', '', '', '', '', '##############', '', '', '', '', '', '', '  #          #'],
          gem: ['', '', '       ++', '      +##+', '     +####+', '    +######+', '   +########+', '    +######+', '     +####+', '      +##+', '       ++'],
        };
        const facePix = (id) => pix(16, (g2) => { g2.fillStyle = '#ffffff'; g2.fillRect(0, 0, 16, 16); g2.fillStyle = 'rgba(0,0,0,.30)'; g2.fillRect(0, 0, 16, 1); g2.fillRect(0, 15, 16, 1); g2.fillRect(0, 0, 1, 16); g2.fillRect(15, 0, 1, 16); g2.fillStyle = 'rgba(0,0,0,.14)'; g2.fillRect(1, 14, 14, 1); g2.fillRect(14, 1, 1, 14); g2.fillStyle = 'rgba(255,255,255,.5)'; g2.fillRect(1, 1, 13, 1); g2.fillRect(1, 1, 1, 13);
          for (let q = 0; q < 10; q++) { g2.fillStyle = 'rgba(0,0,0,.06)'; g2.fillRect(2 + Math.floor(noise() * 12), 2 + Math.floor(noise() * 12), 1, 1); }
          (MARK[id] || []).forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] !== ' ') { g2.fillStyle = row[x] === '#' ? 'rgba(0,0,0,.28)' : 'rgba(255,255,255,.45)'; g2.fillRect(x, y + 1, 1, 1); } }); });
        for (const [id, c] of Object.entries(CB.CUBES)) {
          const face = facePix(id), gemLook = c.gem ? { emissive: '#7a2cff', emissiveIntensity: 0.5, roughness: 0.25, metalness: 0.25 } : {};
          cubeGeo[id] = geo(new THREE.BoxGeometry(c.size, c.size, c.size));
          cubeMat[id] = mat(Object.assign({ color: c.color, map: face, roughness: id === 'iron' ? 0.35 : 0.6, metalness: id === 'iron' ? 0.55 : 0 }, gemLook));
          burnMat[id] = mat({ color: c.color, map: face, emissive: '#ff5a10', emissiveIntensity: 0.8, roughness: 0.6 }); // on fire
          iceMat[id] = mat({ color: new THREE.Color(c.color).lerp(new THREE.Color('#cfeaff'), 0.55), map: face, roughness: 0.2, metalness: 0.1 }); // on ice
        }
        const fragGeo = {}; for (const [id, c] of Object.entries(CB.CUBES)) fragGeo[id] = geo(new THREE.BoxGeometry(c.size * 0.42, c.size * 0.42, c.size * 0.42));
        const hitMat = mat({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.6 });
        const sparkGeo = geo(new THREE.BoxGeometry(0.12, 0.12, 0.12));
        // fragments: one instanced mesh per cube type, so a big wave is a few draw calls, not hundreds (K3-D)
        const fragInst = {}; for (const id of Object.keys(CB.CUBES)) { const im = new THREE.InstancedMesh(fragGeo[id], cubeMat[id], CB.DAMAGE.fragMax + 20); im.count = 0; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); fragInst[id] = im; }
        const dust = new THREE.InstancedMesh(geo(new THREE.BoxGeometry(0.3, 0.3, 0.3)), mat({ color: '#d9d2c4', transparent: true, opacity: 0.7, depthWrite: false }), 160); dust.count = 0; dust.frustumCulled = false; scene.add(dust);
        const sparks = new THREE.InstancedMesh(sparkGeo, mat({ color: '#ffd9a0', emissive: '#ff9a3c', emissiveIntensity: 1.2 }), 300); sparks.count = 0; scene.add(sparks);
        // effects: blast spheres, ice patches, lure bubbles, black holes, lightning
        const fxGeo = { ball: geo(new THREE.SphereGeometry(1, 24, 16)), disc: geo(new THREE.CircleGeometry(1, 40)), ring: geo(new THREE.TorusGeometry(1.4, 0.12, 8, 40)), shard: geo(new THREE.ConeGeometry(0.25, 0.9, 5)), heart: geo(new THREE.SphereGeometry(0.32, 16, 12)), tip: geo(new THREE.ConeGeometry(0.44, 0.62, 16)) };
        const fxMat = {
          blast: mat({ color: '#ffb347', emissive: '#ff7a1a', emissiveIntensity: 1.4, transparent: true, opacity: 0.6, depthWrite: false }),
          fire: mat({ color: '#ff6a2a', emissive: '#ff3a0a', emissiveIntensity: 1.4, transparent: true, opacity: 0.6, depthWrite: false }),
          pink: mat({ color: '#ff8cc0', emissive: '#ff2d84', emissiveIntensity: 1.2, transparent: true, opacity: 0.55, depthWrite: false }),
          ice: mat({ color: '#bfe6ff', emissive: '#7cc8ff', emissiveIntensity: 0.4, transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.15 }),
          shard: mat({ color: '#d8f0ff', emissive: '#8fd0ff', emissiveIntensity: 0.5, transparent: true, opacity: 0.85, roughness: 0.1 }),
          bubble: mat({ color: '#ffb3d6', emissive: '#ff5aa5', emissiveIntensity: 0.5, transparent: true, opacity: 0.32, depthWrite: false, roughness: 0.1 }),
          heart: mat({ color: '#ff4f99', emissive: '#ff2d84', emissiveIntensity: 0.9 }),
          hole: mat({ color: '#090612', emissive: '#000000', roughness: 1 }),
          halo: mat({ color: '#8a6cff', emissive: '#6a4fd8', emissiveIntensity: 1.6 }),
          purple: mat({ color: '#9a82ff', emissive: '#6a4fd8', emissiveIntensity: 1.4, transparent: true, opacity: 0.55, depthWrite: false }),
        };
        const zapMat = new THREE.LineBasicMaterial({ color: '#cfe8ff', transparent: true, opacity: 1 }); disposables.push(zapMat);
        const emberMat = mat({ color: '#ffd090', emissive: '#ff7a1a', emissiveIntensity: 1.4 });
        const embers = new THREE.InstancedMesh(sparkGeo, emberMat, 260); embers.count = 0; scene.add(embers);
        const gemSparks = new THREE.InstancedMesh(sparkGeo, mat({ color: '#e3c8ff', emissive: '#a35cff', emissiveIntensity: 1.6 }), 220); gemSparks.count = 0; gemSparks.frustumCulled = false; scene.add(gemSparks); // (K6-T)
        const trail = new THREE.InstancedMesh(sparkGeo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), 240); trail.count = 0; trail.frustumCulled = false; scene.add(trail); disposables.push(trail.material); // (K3-R: ball trails)
        return { THREE, renderer, scene, camera, pivot, arm, loaded, dots, reticle, flags, cloud, cubeGeo, cubeMat, burnMat, iceMat, fragGeo, fragInst, dust, dustList: [], sun, woodM: wood, woodDM: woodD, helperGeo: { base: geo(new THREE.BoxGeometry(1.1, 0.6, 1.6)), arm: geo(new THREE.BoxGeometry(0.18, 0.16, 1.2)) }, trail, orbBox: Object.fromEntries(Object.entries(CB.AMMO).map(([k, A2]) => [k, geo(new THREE.BoxGeometry(A2.r * 1.7, A2.r * 1.7, A2.r * 1.7))])), flagList: flags, trailList: [], turn, coils, wheels, winch, cable, hook, fireT: -1, fireFrom: 0, lastYaw: 0, winchA: 0, hitMat, orbGeo, orbMat, sparks, embers, emberList: [], fxGeo, fxMat, zapMat,
          fx: [], zoneMesh: new Map(), lureMesh: new Map(), holeMesh: new Map(), meshes: new Map(), sparkList: [], disposables, gemSparks, gemList: [], puffs, bannerList: banners };
      }

      /* ---------------- Campaign (K3-R) ---------------- */
      function openCamp() {
        const away = CB.Camp.away(camp, Date.now());
        if (away > 0) toast = { s: 'While you were away the Treasury made +' + away + ' coins', t: 4, col: '#ffd23f' };
        saveCamp(); applySkins(); state = 'camp'; hover = null;
      }
      function startCampaign() {
        if (m) disposeMatch();
        m = CB.createMatch(CB.Camp.matchOptions(camp, (Date.now() % 1e9) | 0));
        state = 'play'; ended = false; yaw = 0; pull = null; charge = null; pops.length = 0; shake = 0; sel = 'bolt'; results = null; toast = null; callout = null; siegeCoins = 0; shopOpen = false;
        makeHelpers(); applySkins();
        ctx.say('The siege begins at wave ' + camp.wave + '! Break cubes for coins.', { speaker: 'Captain' });
      }
      // leaving a siege (the walls fell, or you went back to camp): back to the last checkpoint, coins kept
      function endCampaign(fell) {
        const reached = Math.max(1, m.wave);
        camp.wave = CB.Camp.checkpoint(reached); camp.stats.waves += Math.max(0, reached - 1);
        saveCamp(); clearHelpers();
        toast = { s: (fell ? 'The walls fell at wave ' + reached + '. ' : 'Back to camp from wave ' + reached + '. ') + 'Next siege: wave ' + camp.wave + ' · +' + siegeCoins + ' coins this siege', t: 5, col: fell ? '#ffb4a8' : '#ffffff' };
        state = 'camp'; hover = null;
        if (fell) ctx.audio.play('lose', { caption: false });
      }
      function campBuy(fn) { const r = fn(); if (r && r.ok) { saveCamp(); ctx.audio.tone({ freq: 760, type: 'triangle', dur: 0.08, vol: 0.07 }); ctx.audio.tone({ freq: 1020, type: 'triangle', dur: 0.1, vol: 0.06, delay: 0.07 }); applySkins(); }
        else { toast = { s: { coins: 'Not enough coins', crests: 'Not enough crests (one every 5th wave)', max: 'Already at the top', locked: 'Get the one before it first', owned: 'You have it' }[r && r.reason] || 'Can\u2019t', t: 2, col: '#ffb4a8' }; ctx.audio.tone({ freq: 160, type: 'square', dur: 0.08, vol: 0.05 }); } return r; }
      function coinBadge(g, x, y) {
        panel(g, x, y, 168, 34);
        g.fillStyle = '#f4b928'; g.beginPath(); g.arc(x + 20, y + 17, 10, 0, 6.283); g.fill(); g.fillStyle = '#ffe28a'; g.beginPath(); g.arc(x + 18, y + 15, 5, 0, 6.283); g.fill();
        text(g, String(camp.coins), x + 38, y + 17, FONT(16, 900), '#ffffff');
        g.fillStyle = '#7fd3ff'; g.beginPath(); g.moveTo(x + 128, y + 7); g.lineTo(x + 137, y + 17); g.lineTo(x + 128, y + 27); g.lineTo(x + 119, y + 17); g.closePath(); g.fill();
        text(g, String(camp.crests), x + 143, y + 17, FONT(14, 900), '#ffffff');
      }
      function drawCamp(g) {
        if (isUp()) return campUp(g);
        text(g, 'Campaign', W / 2, 44, FONT(34, 900), '#ffffff', 'center');
        text(g, 'Treasury: ' + CB.Camp.treasury(camp).toFixed(1) + ' coins a second (also while you are away) · best wave ' + camp.best, W / 2, 74, FONT(12, 700), '#eef3fb', 'center');
        coinBadge(g, 16, 10);
        button(g, 'siege', W / 2 - 170, 92, 340, 58, '⚔ Siege: wave ' + camp.wave, { primary: true, sub: 'If the walls fall, you go back to wave ' + CB.Camp.checkpoint(camp.wave) + ' and keep your coins', fn: startCampaign });
        [['up', 'Upgrades'], ['balls', 'Balls'], ['tree', 'Skin tree']].forEach(([id, label], i) => button(g, 'ct' + id, W / 2 - 246 + i * 166, 160, 160, 36, label, { primary: campTab === id && id !== 'tree', fn: () => { if (id === 'tree') { state = 'tree'; hover = null; } else campTab = id; } }));
        if (campTab === 'up') CB.CAMP.upOrder.forEach((id, i) => {
          const U = CB.CAMP.up[id], lv = CB.Camp.level(camp, id), cost = CB.Camp.upCost(id, lv), x = 70 + (i % 2) * 418, y = 206 + Math.floor(i / 2) * 64, on = hover && hover.id === 'up' + id;
          panel(g, x, y, 404, 56, on ? 0.95 : 0.85);
          text(g, U.name, x + 14, y + 18, FONT(15, 900), '#ffffff'); text(g, U.info + (id === 'helpers' ? ' (' + CB.Camp.helpers(camp) + ' of ' + CB.CAMP.helperSpots.length + ')' : ''), x + 14, y + 38, FONT(11, 700), '#c9d3e6');
          text(g, 'Lv ' + lv + (lv >= U.max ? ' (max)' : ''), x + 280, y + 18, FONT(12, 800), '#ffd23f', 'right');
          button(g, 'up' + id, x + 290, y + 9, 104, 38, cost == null ? 'MAX' : cost + ' c', { off: cost == null || camp.coins < cost, size: 14, fn: () => campBuy(() => CB.Camp.buyUp(camp, id)) });
        });
        if (campTab === 'balls') CB.CAMP.ballOrder.forEach((k, i) => {
          const B = CB.CAMP.balls[k], A = CB.AMMO[k], have = camp.balls.includes(k), x = 70 + (i % 4) * 207, y = 206 + Math.floor(i / 4) * 132;
          panel(g, x, y, 197, 122, 0.85); ammoIcon(g, k, x + 98, y + 30, 18);
          text(g, A.name, x + 98, y + 60, FONT(14, 900), '#ffffff', 'center'); text(g, B.reload > 1 ? 'reload ×' + B.reload : 'quick reload', x + 98, y + 78, FONT(11, 700), '#c9d3e6', 'center');
          button(g, 'ball' + k, x + 38, y + 88, 121, 28, have ? 'Owned' : B.cost + ' coins', { off: have || camp.coins < B.cost, size: 13, fn: () => campBuy(() => CB.Camp.buyBall(camp, k)) });
        });
        button(g, 'campBack', 20, H - 56, 120, 40, 'Back', { fn: go('menu') });
      }
      // the skin tree: three branches, each look grows from the one above it
      const TREE_COLS = { cat: { x: 170, name: 'Catapult' }, ball: { x: 480, name: 'Balls' }, castle: { x: 790, name: 'Banners' } };
      function treeLayout() {
        const out = {}, T = CB.CAMP.tree, kids = (p) => Object.keys(T).filter((k) => T[k].parent === p);
        const place = (id, x, depth, spread) => { out[id] = { x, y: 146 + depth * 76 }; const ch = kids(id); ch.forEach((c, i) => place(c, ch.length > 1 ? x + (i - (ch.length - 1) / 2) * spread : x, depth + 1, spread * 0.8)); };
        for (const [slot, root] of Object.entries(CB.CAMP.roots)) place(root, TREE_COLS[slot].x, 0, 110);
        return out;
      }
      function skinColor(S) { return S.wood || (S.trail && S.trail !== 'rainbow' ? S.trail : null) || S.banner || (S.rainbow ? '#ff5ad1' : S.pixel ? '#3d8fe8' : '#3d8fe8'); }
      function drawTree(g) {
        if (isUp()) return treeUp(g);
        text(g, 'Skin tree', W / 2, 44, FONT(32, 900), '#ffffff', 'center');
        text(g, kf('Crests come from every 5th wave of the Campaign. [[pull:Click|Press {pull} on]] a look to buy it (it must grow from one you own), or one you own to wear it.'), W / 2, 74, FONT(12, 700), '#eef3fb', 'center');
        coinBadge(g, 16, 10);
        const L = treeLayout(), T = CB.CAMP.tree;
        for (const col of Object.values(TREE_COLS)) text(g, col.name, col.x, 108, FONT(16, 900), '#ffd23f', 'center');
        for (const [id, S] of Object.entries(T)) if (S.parent) { const a = L[S.parent], b = L[id]; g.strokeStyle = camp.skins.includes(id) ? '#ffd23f' : 'rgba(255,255,255,.35)'; g.lineWidth = camp.skins.includes(id) ? 4 : 2; g.beginPath(); g.moveTo(a.x, a.y + 48); g.lineTo(b.x, b.y - 22); g.stroke(); }
        for (const [id, S] of Object.entries(T)) {
          const p = L[id], own = camp.skins.includes(id), wear = camp.eq[S.slot] === id, can = CB.Camp.canBuySkin(camp, id), open = own || !S.parent || camp.skins.includes(S.parent), on = hover && hover.id === 'sk' + id;
          g.globalAlpha = open ? 1 : 0.4;
          g.fillStyle = 'rgba(20,24,34,.85)'; g.beginPath(); g.arc(p.x, p.y, 22, 0, 6.283); g.fill();
          if (S.rainbow) { for (let k = 0; k < 6; k++) { g.fillStyle = 'hsl(' + (k * 60 + t * 90) % 360 + ',85%,60%)'; g.beginPath(); g.moveTo(p.x, p.y); g.arc(p.x, p.y, 16, (k / 6) * 6.283, ((k + 1) / 6) * 6.283); g.fill(); } }
          else { g.fillStyle = skinColor(S); if (S.pixel) g.fillRect(p.x - 11, p.y - 11, 22, 22); else { g.beginPath(); g.arc(p.x, p.y, 16, 0, 6.283); g.fill(); } if (S.dark && S.slot === 'cat') { g.fillStyle = S.dark; g.fillRect(p.x - 16, p.y + 3, 32, 6); } }
          g.lineWidth = wear ? 4 : on ? 3 : 2; g.strokeStyle = wear ? '#ffd23f' : can ? '#7fd3ff' : own ? '#ffffff' : 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(p.x, p.y, 22, 0, 6.283); g.stroke();
          text(g, S.name, p.x, p.y + 31, FONT(11, 800), '#ffffff', 'center');
          text(g, wear ? 'Wearing' : own ? kf('Owned · [[pull:click|{pull}]] to wear') : '◆ ' + S.cost, p.x, p.y + 43, FONT(10, 800), wear ? '#ffd23f' : own ? '#c9d3e6' : can ? '#7fd3ff' : 'rgba(255,255,255,.5)', 'center');
          g.globalAlpha = 1;
          hits.push({ id: 'sk' + id, x: p.x - 26, y: p.y - 26, w: 52, h: 52, fn: () => { if (own) { CB.Camp.equip(camp, id); saveCamp(); applySkins(); ctx.audio.tone({ freq: 620, type: 'triangle', dur: 0.06, vol: 0.06 }); } else if (campBuy(() => CB.Camp.buySkin(camp, id)).ok) ctx.achieve('camp-skin'); } });
        }
        button(g, 'treeBack', 20, H - 56, 120, 40, 'Back', { fn: go('camp') });
      }

      function startMatch(id) {
        if (id) levelId = id;
        if (m) disposeMatch();
        // you bring the ammo you own (what you use is gone), your Bolt upgrade and your walls
        m = CB.createMatch({ seed: (Date.now() % 1e9) | 0, level: levelId, ammo: Object.assign({}, prog.ammo), boltLevel: prog.bolt, baseBonus: wallsHp(), gemCubes: true }); // (K6-T: with Gem cubes)
        state = 'play'; ended = false; yaw = 0; pull = null; charge = null; pops.length = 0; shake = 0; sel = 'bolt'; results = null; toast = null; callout = null; shopOpen = false;
        prog.stats.played++; saveProg();
        ctx.say(m.endless ? 'Endless: hold out as long as you can!' : m.level.name + (mode() === 'point' ? '! ' + (isUp() ? 'Tap' : 'Point at') + ' the ground where the orb should land.' : mode() === 'charge' ? '! Hold to build power, let go to fire.' : '! Pull back the catapult and let go.'), { speaker: 'Captain' });
      }
      function disposeMatch() {
        if (!three) return;
        clearHelpers();
        for (const mesh of three.meshes.values()) three.scene.remove(mesh);
        three.fireT = -1;
        three.trailList.length = 0;
        three.meshes.clear(); if (three.gemList) three.gemList.length = 0; three.sparkList.length = 0; three.emberList.length = 0; three.dustList.length = 0;
        for (const im of Object.values(three.fragInst)) im.count = 0;
        for (const map of [three.zoneMesh, three.lureMesh, three.holeMesh]) { for (const g2 of map.values()) three.scene.remove(g2); map.clear(); }
        for (const e of three.fx) three.scene.remove(e.obj); three.fx.length = 0;
      }

      /* ================= input ================= */
      let stickAim = false; // (K5-Q) the pull comes from the stick
      function aimFromPull(p) {
        // pull down (toward you) = power; pull sideways = aim the other way (like a slingshot)
        const dx = p.x - p.x0, dy = p.y - p.y0, L = Math.hypot(dx, dy);
        const power = dy > 4 ? Math.min(1, L / PULL) : 0;
        const side = Math.max(-1, Math.min(1, (opt('cbAim') === 'direct' ? dx : -dx) / PULL)); // (Settings: Slingshot or Direct)
        return { power, aimYaw: yaw + (side * CB.CATAPULT.yawMax * Math.PI) / 180 };
      }
      // Point / Charge: where the mouse is on the ground, and the shot that lands there
      function groundPoint(mx, my) {
        const T = three.THREE, cam = three.camera; cam.updateMatrixWorld();
        const ray = three.ray || (three.ray = new T.Raycaster()), out = new T.Vector3();
        const B = ctx.bleed || NONE; // (K11-W: the 3D picture goes on past the box to the screen's edges)
        ray.setFromCamera({ x: ((mx + B.l) / (W + B.l + B.r)) * 2 - 1, y: -((my + B.t) / (H + B.t + B.b)) * 2 + 1 }, cam);
        if (ray.ray.intersectPlane(three.ground || (three.ground = new T.Plane(new T.Vector3(0, 1, 0), 0)), out) && out.z < 6) return out;
        const d = ray.ray.direction; return new T.Vector3(cam.getWorldPosition(out).x + d.x * 200, 0, out.z + d.z * 200); // (pointing at the sky: as far as it goes)
      }
      function aimAt(x, z) {
        const K = CB.CATAPULT.at, lim = (CB.CATAPULT.yawMax * Math.PI) / 180;
        let aimYaw = Math.atan2(-(x - K.x), -(z - K.z));
        aimYaw = yaw + Math.max(-lim, Math.min(lim, Math.atan2(Math.sin(aimYaw - yaw), Math.cos(aimYaw - yaw))));
        return { aimYaw, power: powerFor(Math.hypot(x - K.x, z - K.z), sel) };
      }
      const mode = () => (inp.sticks ? 'pull' : opt('cbControl')); // (K5-Q: Slingshot stick is always a pull)
      // the shot you would fire right now (null = not aiming)
      function currentAim() {
        if (state !== 'play' || !m || ended) return null;
        const md = mode(), mo = inp.mouse;
        if (md === 'pull') return pull ? aimFromPull(pull) : null;
        if (!mo.inside || (hover && hover.fn) || (md === 'charge' && !charge)) return null;
        const p = groundPoint(mo.x, mo.y), a = aimAt(p.x, p.z);
        if (md === 'charge') a.power = Math.min(1, charge.t / 1.1);
        return a;
      }
      function handlePlay(dt) {
        const mo = inp.mouse;
        // look around: A / D (or arrows), or drag with the right mouse button
        const lim = (CB.LOOK.yawMax * Math.PI) / 180;
        const look = opt('cbLook') / 100;
        yaw -= inp.axis('left', 'right') * ((CB.LOOK.keySpeed * Math.PI) / 180) * dt * look;
        if (isUp() && inp.isDown('pull') && !pull && !charge && hover && /^turn/.test(hover.id)) yaw += (hover.id === 'turnL' ? 1 : -1) * ((CB.LOOK.keySpeed * Math.PI) / 180) * dt * look; // (K11-V: hold an arrow)
        if (inp.isDown('look') && !pull && !charge) yaw -= mo.dx * 0.0042 * look;
        if (opt('cbEdge') && mo.inside && !inp.isDown('look')) { const e = isUp() ? -1 : 36; if (mo.x < e) yaw += ((CB.LOOK.keySpeed * Math.PI) / 180) * dt * look; else if (mo.x > W - e) yaw -= ((CB.LOOK.keySpeed * Math.PI) / 180) * dt * look; }
        yaw = Math.max(-lim, Math.min(lim, yaw));
        // the HUD under the mouse (the ammo bar can be clicked)
        hover = mo.inside ? hudHit(mo.x, mo.y) : null;
        if (inp.wasPressed('pull') && hover && hover.fn && !pull && !inp.sticks) { hover.fn(); return; }
        // ammo: 1 to 6, or the wheel (only kinds you have)
        for (let i = 0; i < 6; i++) if (inp.wasPressed('ammo' + (i + 1))) pick(barList()[i]);
        if (mo.wheel && (!pull || inp.sticks)) { const have = barList().filter((k) => CB.ammoLeft(m, k) > 0), i = have.indexOf(sel); pick(have[(i + (mo.wheel > 0 ? 1 : -1) + have.length) % have.length]); }
        if (CB.ammoLeft(m, sel) <= 0) sel = 'bolt';
        // (K5-Q) Slingshot stick: the right stick is the pull, the fire button lets it go
        if (inp.sticks) {
          const r = inp.sticks.r, L = Math.hypot(r.x, r.y);
          charge = null; stickAim = L > 0.2;
          pull = stickAim ? { x0: W / 2, y0: H * 0.55, x: W / 2 + r.x * PULL, y: H * 0.55 + r.y * PULL } : null;
          if (pull && inp.wasPressed('pull')) { const a = aimFromPull(pull); if (a.power > 0.04 && CB.canFire(m, sel)) fire(a); }
          return;
        }
        if (stickAim) { pull = null; stickAim = false; }
        // Point: click where it should land
        const md = mode();
        if (md === 'point') { if (inp.wasPressed('pull') && mo.inside && !hudHit(mo.x, mo.y)) { const a = currentAim(); if (a && CB.canFire(m, sel)) fire(a); } return; }
        // Charge: hold to build power, let go to fire (right-click cancels)
        if (md === 'charge') {
          if (inp.wasPressed('pull') && mo.inside && !hudHit(mo.x, mo.y)) charge = { t: 0 };
          if (charge) {
            charge.t += dt;
            if (inp.wasPressed('look')) { charge = null; sfx('cancel', 0.1, () => ctx.audio.tone({ freq: 220, type: 'triangle', dur: 0.06, vol: 0.05 })); }
            else if (!inp.isDown('pull')) { const a = currentAim(); charge = null; if (a && CB.canFire(m, sel)) fire(a); }
          }
          return;
        }
        // Pull: pull back and let go
        if (inp.wasPressed('pull') && mo.inside && !hudHit(mo.x, mo.y)) pull = { x0: mo.x, y0: mo.y, x: mo.x, y: mo.y };
        if (pull) {
          pull.x = mo.x; pull.y = mo.y;
          if (inp.wasPressed('look')) { pull = null; sfx('cancel', 0.1, () => ctx.audio.tone({ freq: 220, type: 'triangle', dur: 0.06, vol: 0.05 })); }
          else if (!inp.isDown('pull')) {
            const a = aimFromPull(pull); pull = null;
            if (a.power > 0.04 && CB.canFire(m, sel)) fire(a);
          }
        }
      }
      const barList = () => (m && m.campaign ? m.owned : CB.AMMO_LIST); // (K3-R)
      /* ---------- the in-game ball shop (K3-T): buy without leaving the battle. Levels and Endless: ammo packs for gems
         (the ones on sale in the main shop). Campaign: new balls for coins. The battle waits while it is open. ---------- */
      const shopList = () => (m && m.campaign ? CB.CAMP.ballOrder.filter((k) => k !== 'bolt') : AMMO_KINDS);
      const canShop = (k) => (m && m.campaign ? !!CB.CAMP.balls[k] && k !== 'bolt' : AMMO_KINDS.includes(k) && onSale(k));
      function openShop() { if (state !== 'play' || !m || ended) return; shopOpen = true; pull = null; charge = null; hover = null; ctx.audio.tone({ freq: 640, type: 'triangle', dur: 0.06, vol: 0.06 }); }
      function closeShop() { shopOpen = false; hover = null; ctx.audio.tone({ freq: 480, type: 'triangle', dur: 0.06, vol: 0.05 }); }
      function toggleFast() { fast = !fast; toast = { s: fast ? 'Fast forward: x' + CB.FAST : 'Normal speed', t: 1.2, col: '#ffffff' }; ctx.audio.tone({ freq: fast ? 880 : 520, type: 'triangle', dur: 0.06, vol: 0.06 }); }
      function shopBuy(k) {
        if (m.campaign) { const r = campBuy(() => CB.Camp.buyBall(camp, k)); if (r && r.ok) { ctx.achieve('battle-shop'); m.owned = camp.balls.slice(); sel = k; toast = { s: 'Bought: ' + CB.AMMO[k].name + ' (yours to keep)', t: 1.8, col: '#bff0a0' }; } return; }
        const S = CB.SHOP.ammo[k];
        // (both: the match uses m.ammo; prog.ammo keeps it if you leave the battle early)
        const had = prog.gems;
        buy(() => { prog.ammo[k] += S.pack; m.ammo[k] = (m.ammo[k] | 0) + S.pack; }, S.price, S.pack + ' ' + CB.AMMO[k].name);
        if (prog.gems < had) ctx.achieve('battle-shop'); // (K3-W)
        if (CB.ammoLeft(m, k) > 0) sel = k;
      }
      function shopInput(dt) {
        const mo = inp.mouse; hover = null;
        for (const h of hits) if (mo.inside && mo.x >= h.x && mo.y >= h.y && mo.x < h.x + h.w && mo.y < h.y + h.h) hover = h;
        if (inp.wasPressed('pull') && hover && hover.fn && !hover.off) hover.fn();
        for (let i = 0; i < 6; i++) if (inp.wasPressed('ammo' + (i + 1))) { const k = shopList()[i]; if (k) shopBuy(k); }
        void dt;
      }
      function drawShopOverlay(g) {
        if (isUp()) return shopOverlayUp(g);
        g.fillStyle = 'rgba(14,16,24,.62)'; g.fillRect(0, 0, W, H);
        const list = shopList(), pw = 560, ph = 104 + list.length * 52, px = W / 2 - pw / 2, py = Math.max(16, H / 2 - ph / 2 - 20);
        panel(g, px, py, pw, ph, 0.94); g.lineWidth = 2; g.strokeStyle = 'rgba(255,210,63,.55)'; g.stroke();
        text(g, 'Ball shop', px + 24, py + 30, FONT(24, 900), '#ffffff');
        text(g, 'The battle waits while you shop', px + 24, py + 54, FONT(12, 700), '#c9d3e6');
        if (m.campaign) coinBadge(g, px + pw - 144, py + 14); else gemBadge(g, px + pw - 144, py + 14);
        list.forEach((k, i) => {
          const A = CB.AMMO[k], y = py + 68 + i * 52;
          rr(g, px + 16, y, pw - 32, 46, 9); g.fillStyle = 'rgba(255,255,255,.06)'; g.fill();
          ammoIcon(g, k, px + 44, y + 23, 15);
          text(g, (i < 6 && !onTouch() ? kl('ammo' + (i + 1), true) + '  ' + A.name : A.name), px + 70, y + 15, FONT(15, 900), '#ffffff');
          text(g, A.info || '', px + 70, y + 32, FONT(11, 700), '#c9d3e6');
          if (m.campaign) {
            const B = CB.CAMP.balls[k];
            if (camp.balls.includes(k)) text(g, 'Owned', px + pw - 90, y + 23, FONT(14, 900), '#bff0a0', 'center');
            else button(g, 'sb_' + k, px + pw - 156, y + 6, 132, 34, 'Buy · ' + B.cost, { fn: () => shopBuy(k), off: camp.coins < B.cost, size: 14 });
          } else if (onSale(k)) {
            const S = CB.SHOP.ammo[k];
            text(g, '×' + CB.ammoLeft(m, k), px + pw - 186, y + 23, FONT(14, 900), '#ffffff', 'right');
            button(g, 'sb_' + k, px + pw - 156, y + 6, 132, 34, '+' + S.pack + ' · ' + S.price, { fn: () => shopBuy(k), off: prog.gems < S.price, size: 14 });
          } else { const L = CB.LEVELS[levelIndex(CB.SHOP.ammo[k].after)]; text(g, 'Clear ' + L.name + ' first', px + pw - 90, y + 23, FONT(11, 800), 'rgba(255,255,255,.5)', 'center'); }
        });
        text(g, (m.campaign ? 'Balls are yours to keep and unlimited in the Campaign. ' : 'Gems: from your score, new stars and Endless waves. ') + kf('[[pad:Keys |]]') + [...new Set(list.slice(0, 6).map((x, i) => kl('ammo' + (i + 1))))].join(' ') + kf(' [[pad:buy|buys]] too.'), W / 2, py + ph - 20, FONT(11, 700), 'rgba(255,255,255,.7)', 'center');
        button(g, 'shopClose', W / 2 - 80, py + ph + 10, 160, 42, kf('Back to battle ({shop})'), { fn: closeShop, primary: true, size: 14 });
      }
      function pick(k) {
        if (!k || !CB.AMMO[k]) return;
        if (CB.ammoLeft(m, k) <= 0) { sfx('empty', 0.2, () => ctx.audio.tone({ freq: 160, type: 'square', dur: 0.07, vol: 0.05 })); toast = { s: (m.campaign ? 'You don\u2019t have the ' : 'Out of ') + CB.AMMO[k].name + kf(' · {shop} opens the ball shop'), t: 1.8, col: '#ffd6a0' }; return; }
        if (k !== sel) { sel = k; ctx.audio.tone({ freq: 520 + barList().indexOf(k) * 60, type: 'triangle', dur: 0.06, vol: 0.06 }); }
      }
      function fire(a) {
        if (!CB.fire(m, a.aimYaw, a.power, a.kind || sel)) return;
        three.fireT = 0; three.fireFrom = three.armA != null ? three.armA : CB.CATAPULT_ANIM.rest; three.slammed = false; three.clicks = 0; shake = Math.max(shake, 0.08);
        ctx.audio.noise({ dur: 0.12, vol: 0.12, filter: 700 });
        ctx.audio.noise({ dur: 0.28 + a.power * 0.2, vol: 0.05 + a.power * 0.04, filter: 2600, delay: 0.04 }); // the whoosh as it flies
        ctx.audio.tone({ freq: 140 + a.power * 80, type: 'sine', dur: 0.14, vol: 0.12 });
      }
      function hudHit(x, y) { for (const h of hits) if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h) return h; return null; }

      /* ================= events ================= */
      function handleEvents() {
        const T = three.THREE;
        for (const e of m.events) {
          switch (e.type) {
            case 'hit':
              if (e.by === 'orb' || e.dmg > 6) sfx('hit', 0.04, () => ctx.audio.noise({ dur: 0.05, vol: Math.min(0.12, 0.03 + e.dmg / 400), filter: 1800 }));
              { const mesh = three.meshes.get('c' + e.id); if (mesh) mesh.userData.flash = 0.1; }
              break;
            case 'kill': {
              ctx.achieve('first-break'); if (e.combo >= 5) ctx.achieve('combo-5'); else if (ctx.progress) ctx.progress('combo-5', e.combo);
              if (m.campaign) { const c = CB.Camp.earn(camp, CB.Camp.coinsFor(camp, e.cube, Math.max(1, m.wave)) * e.combo); siegeCoins += c; camp.stats.kills++; pops.push({ x: e.x, y: e.y + 1, z: e.z, s: '+' + c + ' coins' + (e.combo > 1 ? ' x' + e.combo : ''), t: 0, col: '#ffd23f' }); }
              else pops.push({ x: e.x, y: e.y + 1, z: e.z, s: '+' + e.points + (e.combo > 1 ? '  x' + e.combo : ''), t: 0, col: e.combo > 1 ? '#ffd23f' : '#ffffff' });
              if (e.gems > 0) { // (K6-T) a Gem cube: its gems are yours at once (kept even if you leave the level)
                prog.gems += e.gems; saveProg(); pops.push({ x: e.x, y: e.y + 1.9, z: e.z, s: '+' + e.gems + ' gems', t: 0, col: '#d7b8ff', big: true });
                for (let i = 0; i < 26; i++) three.gemList.push({ x: e.x, y: e.y, z: e.z, vx: (Math.random() - 0.5) * 7, vy: Math.random() * 8 + 3, vz: (Math.random() - 0.5) * 7, life: 0.9 + Math.random() * 0.5 });
                [880, 1175, 1568].forEach((f, k) => ctx.audio.tone({ freq: f, type: 'triangle', dur: 0.14, vol: 0.06, delay: k * 0.07 }));
              }
              sfx('kill', 0.03, () => { ctx.audio.noise({ dur: 0.16, vol: 0.13, filter: 1100 }); ctx.audio.tone({ freq: 300 + e.combo * 70, type: 'square', dur: 0.08, vol: 0.05 }); });
              for (let i = 0; i < 14; i++) three.sparkList.push({ x: e.x, y: e.y, z: e.z, vx: (Math.random() - 0.5) * 9, vy: Math.random() * 7 + 2, vz: (Math.random() - 0.5) * 9, life: 0.5 + Math.random() * 0.4 });
              shake = Math.max(shake, 0.06);
              if (e.combo >= 3 && (!callout || e.combo >= callout.n)) { callout = { s: e.combo >= 5 ? 'MEGA COMBO x' + e.combo : 'COMBO x' + e.combo, n: e.combo, t: 0 }; ctx.audio.tone({ freq: 500 + e.combo * 90, type: 'triangle', dur: 0.18, vol: 0.07, delay: 0.05 }); }
              break;
            }
            case 'breach':
              flash = 0.5; shake = Math.max(shake, 0.4);
              ctx.audio.tone({ freq: 110, type: 'sawtooth', dur: 0.35, vol: 0.09, filter: 600 });
              { const was = e.hp + CB.CUBES[e.cube].dmg, half = m.baseMax / 2, quarter = m.baseMax / 4; // (the Captain only speaks up at the first breach, and at half and a quarter)
                if (was >= m.baseMax) ctx.say('A cube got through! Base ' + e.hp + '/' + m.baseMax, { speaker: 'Captain' });
                else if (was > half && e.hp <= half) ctx.say('The walls are half down!', { speaker: 'Captain' });
                else if (was > quarter && e.hp <= quarter && e.hp > 0) ctx.say('We can’t take much more!', { speaker: 'Captain' }); }
              break;
            case 'blast': case 'lurePop': case 'fireball': {
              const big = e.type === 'blast', col = e.type === 'lurePop' ? 'pink' : e.type === 'fireball' ? 'fire' : 'blast';
              addFx('ball', col, e.x, e.type === 'lurePop' ? 0.9 : e.y, e.z, e.r, 0.4);
              for (let i = 0; i < (big ? 40 : 24); i++) three.sparkList.push({ x: e.x, y: Math.max(0.3, e.y || 0.9), z: e.z, vx: (Math.random() - 0.5) * 18, vy: Math.random() * 10 + 3, vz: (Math.random() - 0.5) * 18, life: 0.5 + Math.random() * 0.5 });
              shake = Math.max(shake, big ? 0.35 : 0.2);
              ctx.audio.noise({ dur: big ? 0.45 : 0.3, vol: big ? 0.2 : 0.14, filter: big ? 700 : 1200 });
              ctx.audio.tone({ freq: big ? 70 : e.type === 'lurePop' ? 520 : 160, type: big ? 'sawtooth' : 'triangle', dur: 0.3, vol: 0.08, filter: 900 });
              break;
            }
            case 'ice': ctx.audio.tone({ freq: 1200, type: 'sine', dur: 0.25, vol: 0.05 }); ctx.audio.tone({ freq: 1600, type: 'sine', dur: 0.3, vol: 0.04, delay: 0.06 }); ctx.audio.noise({ dur: 0.2, vol: 0.05, filter: 5000 }); break;
            case 'lure': ctx.audio.tone({ freq: 660, type: 'sine', dur: 0.15, vol: 0.06 }); ctx.audio.tone({ freq: 880, type: 'sine', dur: 0.2, vol: 0.05, delay: 0.1 }); break;
            case 'void': ctx.audio.tone({ freq: 90, type: 'sawtooth', dur: 1.2, vol: 0.07, filter: 500 }); break;
            case 'voidEnd': addFx('ball', 'purple', e.x, 1.4, e.z, 4, 0.35); ctx.audio.noise({ dur: 0.25, vol: 0.1, filter: 900 }); break;
            case 'burn': sfx('burn', 0.15, () => ctx.audio.noise({ dur: 0.2, vol: 0.05, filter: 2200 })); break;
            case 'zap': addZap(e.pts); sfx('zap', 0.05, () => { ctx.audio.noise({ dur: 0.08, vol: 0.09, filter: 6000 }); ctx.audio.tone({ freq: 1400, type: 'square', dur: 0.05, vol: 0.04 }); }); break;
            case 'split': sfx('split', 0.1, () => ctx.audio.tone({ freq: 380, type: 'triangle', dur: 0.12, vol: 0.06 })); break;
            case 'wave':
              if (m.campaign) { const cr = CB.Camp.reachWave(camp, e.wave); if (cr) { callout = { s: '+' + cr + ' CREST' + (cr > 1 ? 'S' : ''), n: 5, t: 0 }; ctx.audio.tone({ freq: 880, type: 'triangle', dur: 0.2, vol: 0.08 }); } if (e.wave >= 25) ctx.achieve('camp-25'); saveCamp(); }
              if (e.wave > 1) ctx.say('Wave ' + e.wave + '!', { speaker: 'Captain' });
              break;
            case 'helperFire': { const h = helpers.find((x) => Math.abs(x.at.x - e.x) < 0.1 && Math.abs(x.at.z - e.z) < 0.1); if (h) h.kick = 0.3; sfx('helper', 0.08, () => ctx.audio.noise({ dur: 0.08, vol: 0.05, filter: 900 })); break; }
            case 'spawn': if (e.cube === 'gem') { ctx.audio.tone({ freq: 1320, type: 'sine', dur: 0.2, vol: 0.05 }); ctx.audio.tone({ freq: 1760, type: 'sine', dur: 0.25, vol: 0.04, delay: 0.08 }); if (!m.gemSeen) { m.gemSeen = true; toast = { s: 'A Gem cube! Break it for gems', t: 2.2, col: '#d7b8ff' }; } } break; // (K6-T)
            case 'gemEscape': pops.push({ x: e.x, y: e.y + 1, z: e.z, s: 'It got away…', t: 0, col: '#c9b8ff' }); ctx.audio.tone({ freq: 520, type: 'sine', dur: 0.2, vol: 0.05 }); ctx.audio.tone({ freq: 390, type: 'sine', dur: 0.25, vol: 0.04, delay: 0.1 }); break;
            case 'over': break;
          }
        }
        m.events.length = 0;
        void T;
      }

      // a short-lived effect object (a growing, fading ball)
      function addFx(shape, col, x, y, z, r, life) {
        const T = three.THREE, o = new T.Mesh(three.fxGeo[shape], three.fxMat[col].clone()); o.position.set(x, y, z); o.scale.setScalar(0.2); three.scene.add(o);
        three.fx.push({ obj: o, t: 0, life, r, kind: 'ball' });
      }
      // lightning: a jagged line through the points
      function addZap(pts) {
        const T = three.THREE, v = [];
        for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; for (let k = 0; k <= 6; k++) { const t2 = k / 6, j = k === 0 || k === 6 ? 0 : 0.35; v.push(new T.Vector3(a[0] + (b[0] - a[0]) * t2 + (Math.random() - 0.5) * j, a[1] + (b[1] - a[1]) * t2 + (Math.random() - 0.5) * j + 0.3, a[2] + (b[2] - a[2]) * t2 + (Math.random() - 0.5) * j)); } }
        const geo2 = new T.BufferGeometry().setFromPoints(v), line = new T.Line(geo2, three.zapMat.clone()); three.scene.add(line);
        three.fx.push({ obj: line, t: 0, life: 0.22, kind: 'zap' });
      }

      // the end of a level (or an Endless run): stars, gems, records, unlocks, and what ammo is left
      function finish() {
        if (ended) return;
        if (m.campaign) { ended = true; endCampaign(true); disposeMatch(); m = null; pull = null; charge = null; return; }
        ended = true;
        const won = !!m.over.won, id = m.level.id, G = CB.GEMS;
        const stars = CB.stars(m), old = prog.stars[id] || 0, newStars = Math.max(0, stars - old);
        let gems = Math.floor(m.score / G.perScore) + newStars * G.starBonus;
        if (m.endless) gems += Math.max(0, m.wave - 1) * G.perWave;
        for (const k of AMMO_KINDS) prog.ammo[k] = Math.max(0, m.ammo[k] | 0);
        prog.gems += gems; prog.stats.kills += m.kills; prog.stats.shots += m.shots;
        const gemCubes = m.gemsFound | 0; // (K6-T: already yours, paid as each broke)
        const r = { won, stars, newStars, gems: gems + gemCubes, gemCubes, score: m.score, kills: m.kills, combo: m.bestCombo, base: m.baseHp, baseMax: m.baseMax, id, endless: m.endless, wave: m.wave, newBest: false, unlocked: null };
        if (m.endless) {
          if (m.wave > prog.endless.wave || (m.wave === prog.endless.wave && m.score > prog.endless.score)) { prog.endless = { wave: m.wave, score: m.score }; r.newBest = true; }
          if (m.wave >= 10) ctx.achieve('endless-10');
        } else {
          if (won) { prog.stats.wins++; if (!prog.cleared[id]) { prog.cleared[id] = true; const nx = CB.LEVELS[levelIndex(id) + 1]; if (nx) r.unlocked = nx.name; for (const [k, a] of Object.entries(CB.SHOP.ammo)) if (a.after === id) r.unlocked = (r.unlocked ? r.unlocked + ' and ' : '') + CB.AMMO[k].name + ' in the shop'; } }
          else prog.stats.losses++;
          ctx.result({ outcome: won ? 'win' : 'lose' });
          prog.stars[id] = Math.max(old, stars);
          if (stars === 3) { prog.stats.perfect++; ctx.achieve('untouched'); }
          if (m.score > (prog.best[id] || 0)) { prog.best[id] = m.score; r.newBest = true; }
          if (won && id === 'courtyard-1') ctx.achieve('courtyard');
          for (const d of CB.DIFFS) if (CB.LEVELS.filter((L) => L.diff === d.id).every((L) => prog.cleared[L.id])) ctx.achieve(d.id + '-done');
          if (CB.LEVELS.every((L) => prog.stars[L.id] === 3)) ctx.achieve('all-stars');
        }
        saveProg();
        results = r; state = 'results'; pull = null;
        if (won) ctx.audio.play('win', { caption: false }); else ctx.audio.play('lose', { caption: false });
      }

      /* ================= update ================= */
      function update(dt) {
        t += dt;
        if (state === 'loading' || !three) return;
        const want = state === 'play' ? BATTLE_TRACK : MENU_TRACK;
        if (track !== want) { track = want; ctx.audio.music.play(want); }
        if (state !== 'play') {
          // menus: hover and click buttons; Space / Enter presses the main button on the screen
          hover = null; const mo = inp.mouse;
          for (const h of hits) if (mo.inside && mo.x >= h.x && mo.y >= h.y && mo.x < h.x + h.w && mo.y < h.y + h.h) hover = h;
          if (inp.wasPressed('pull') && hover && hover.fn && !hover.off) { hover.fn(); ctx.audio.tone({ freq: 600, type: 'triangle', dur: 0.05, vol: 0.06 }); }
          else if (inp.wasPressed('start')) { const p = hits.find((h) => h.primary && !h.off); if (p) p.fn(); }
          if (toast && (toast.t -= dt) <= 0) toast = null;
          return;
        }
        if (ended) return;
        // (K3-T) B opens the ball shop: the battle waits until you close it
        if (inp.wasPressed('shop')) { if (shopOpen) closeShop(); else openShop(); }
        if (shopOpen) { shopInput(dt); return; }
        if (inp.wasPressed('fast')) toggleFast();
        handlePlay(dt);
        if (shopOpen) return; // (a click on an empty ammo slot opened it)
        // fast forward: the same steps, more of them
        for (let n = fast ? CB.FAST : 1, i = 0; i < n && !m.over; i++) {
          if (m.campaign) {
            // the Treasury pays while you play too; helpers fire on their own; save now and then
            coinFrac += CB.Camp.treasury(camp) * dt; if (coinFrac >= 1) { const c = Math.floor(coinFrac); coinFrac -= c; CB.Camp.earn(camp, c); }
            stepHelpers(dt);
            if ((campSaveT -= dt) <= 0) { campSaveT = 3; saveCamp(); }
          }
          keepPrev();
          CB.step(m, dt);
          handleEvents();
        }
        warnings();
        if (m.over) finish();
      }

      // helper catapults (K3-R): small ones on the base ring that lob Bolt orbs at the cube nearest the base
      function makeHelpers() {
        clearHelpers();
        const T = three.THREE, n = CB.Camp.helpers(camp);
        for (let i = 0; i < n; i++) {
          const [x, z] = CB.CAMP.helperSpots[i], grp = new T.Group(); grp.position.set(x, 0, z);
          const base = new T.Mesh(three.helperGeo.base, three.woodM); base.position.y = 0.3; base.castShadow = true; grp.add(base);
          const arm = new T.Group(); arm.position.set(0, 0.6, 0.2); grp.add(arm);
          const beam = new T.Mesh(three.helperGeo.arm, three.woodDM); beam.position.set(0, 0.1, -0.5); arm.add(beam);
          three.scene.add(grp);
          helpers.push({ at: { x, y: CB.CATAPULT.at.y, z }, t: (i + 1) * 0.7, kick: 0, mesh: grp, arm });
        }
      }
      function clearHelpers() { for (const h of helpers) three && three.scene.remove(h.mesh); helpers.length = 0; }
      function stepHelpers(dt) {
        const every = CB.Camp.helperEvery(camp);
        for (const h of helpers) {
          if (h.kick > 0) h.kick -= dt;
          h.arm.rotation.x = h.kick > 0 ? Math.sin((1 - h.kick / 0.3) * Math.PI) * 0.9 : 0;
          if ((h.t -= dt) > 0) continue;
          let best = null, bd = 48;
          for (const c of m.cubes) { if (!c.alive) continue; const p = c.body.position, d = Math.hypot(p.x, p.z); if (d < bd) { bd = d; best = c; } }
          if (!best) { h.t = 0.3; continue; }
          h.t = every * (0.9 + Math.random() * 0.2);
          const p = best.body.position, v = best.body.velocity, tx = p.x + v.x * 0.6, tz = p.z + v.z * 0.6; // (aim a little ahead)
          const yaw2 = Math.atan2(-(tx - h.at.x), -(tz - h.at.z)), d = Math.hypot(tx - h.at.x, tz - h.at.z);
          h.mesh.rotation.y = yaw2;
          CB.fireFrom(m, h.at, yaw2, powerFor(d, 'bolt'));
        }
      }

      // where every body was before this step, so drawing can slide between the two (smooth at any frame rate)
      function keepPrev() {
        for (const L of [m.cubes, m.frags, m.orbs]) for (const o of L) { const b = o.body, p = b.position, q = b.quaternion, v = b._pv || (b._pv = new Float32Array(7)); v[0] = p.x; v[1] = p.y; v[2] = p.z; v[3] = q.x; v[4] = q.y; v[5] = q.z; v[6] = q.w; }
      }
      // a low rumble when lots of cubes roll in, a beep when one is close to the base, and which side they are on
      function warnings() {
        let near = 0, close = 0; threat.l = 0; threat.r = 0;
        const hf = Math.atan(Math.tan(((isUp() ? UPCAM.fov / 2 : 29) * Math.PI) / 180) * (W / H)) * 0.92, cy = Math.cos(yaw), sy = Math.sin(yaw);
        for (const c of m.cubes) {
          const p = c.body.position, d = Math.hypot(p.x, p.z);
          if (d < 32) near++;
          if (d < 12) {
            close++;
            const lx = p.x * cy - p.z * sy, lz = p.x * sy + p.z * cy, a = Math.atan2(lx, -lz + 3.4); // (in the view: + is right)
            if (a > hf) threat.r++; else if (a < -hf) threat.l++;
          }
        }
        if (near >= 4) sfx('rumble', 0.4, () => ctx.audio.noise({ dur: 0.5, vol: Math.min(0.07, 0.01 + near * 0.004), filter: 160 }));
        if (close) sfx('warn', 0.9, () => ctx.audio.tone({ freq: 880, type: 'square', dur: 0.07, vol: 0.045, filter: 2400 }));
      }

      /* ================= drawing ================= */
      function sync(dt, alpha) {
        const T = three.THREE, S = three;
        S.pivot.rotation.y = yaw;
        // camera shake (small)
        const camSet = CB.CAMERA[opt('cbCam')] ? opt('cbCam') : 'back', CC = (isUp() ? UPCAM : CB.CAMERA)[camSet], camKey = camSet + (isUp() ? ' up' : ''); // (K3-Q: Back or Close, a setting)
        if (S.camKey !== camKey) { S.camKey = camKey; S.pivot.rotation.y = 0; S.pivot.updateMatrixWorld(true); S.camera.position.set(0, CC.y, CC.z); S.camera.lookAt(0, CC.lookY, -26); S.pivot.rotation.y = yaw; } // (looked at straight ahead, also when it changes while you are turned)
        const k = !opt('cbShake') ? 0 : ctx.reduceMotion ? 0.3 : 1;
        S.camera.position.x = (Math.random() - 0.5) * shake * k; S.camera.position.y = CC.y + (Math.random() - 0.5) * shake * k;
        shake = Math.max(0, shake - dt * 1.5);
        // (K3-Q) the catapult: wound back while you aim, whips up when you fire, slams into the padded stop and bounces,
        // then the winch cranks it back down to load the next orb
        const a = currentAim(), CA = CB.CATAPULT_ANIM;
        let th, ropeOn = true, crank = 0;
        if (S.fireT >= 0) {
          S.fireT += dt; const ft = S.fireT;
          if (ft < CA.swing) { const k = ft / CA.swing; th = S.fireFrom + (CA.stop - S.fireFrom) * k * k; ropeOn = false; }
          else if (ft < CA.swing + CA.slam) {
            const k = ft - CA.swing; th = CA.stop - 0.16 * Math.exp(-k * 16) * Math.abs(Math.cos(k * 34)); ropeOn = false;
            if (!S.slammed) { S.slammed = true; shake = Math.max(shake, 0.22); ctx.audio.noise({ dur: 0.12, vol: 0.13, filter: 380 }); ctx.audio.tone({ freq: 95, type: 'triangle', dur: 0.14, vol: 0.1 }); }
          } else if (ft < CA.swing + CA.slam + CA.reload) {
            const k = (ft - CA.swing - CA.slam) / CA.reload, e = k * k * (3 - 2 * k); th = CA.stop + (CA.rest - CA.stop) * e; crank = dt * 16;
            const click = Math.floor(k * 3); if (click > (S.clicks || 0)) { S.clicks = click; ctx.audio.tone({ freq: 1500 + click * 120, type: 'square', dur: 0.025, vol: 0.03 }); } // (the winch's ratchet)
          } else S.fireT = -1;
        }
        if (S.fireT < 0) { th = CA.rest - (a ? a.power * CA.pull : 0); crank = ((a ? a.power : 0) * 3 - S.winchA) * Math.min(1, dt * 10); }
        S.armA = th;
        S.arm.rotation.x = th;
        S.turn.rotation.y = a ? a.aimYaw - yaw : S.turn.rotation.y * Math.max(0, 1 - dt * 8); // (the arm turns with your aim, and back)
        S.winchA += crank; S.winch.rotation.x = -S.winchA;
        for (const c of S.coils) c.rotation.y = (th - CA.rest) * 1.6; // (the rope spring twists as it winds)
        { const dy = yaw - S.lastYaw; S.lastYaw = yaw; for (const w of S.wheels) w.rotation.x += (w.position.x > 0 ? 1 : -1) * dy * 3.2; } // (the wheels roll as it turns)
        // the winch rope: from the drum to the hook under the arm (slack while the arm flies)
        S.cable.visible = ropeOn;
        if (ropeOn) {
          S.pivot.updateMatrixWorld(true);
          const p1 = new T.Vector3(0, 0.62 + 0.17, 1.35), p2 = S.pivot.worldToLocal(S.hook.getWorldPosition(new T.Vector3()));
          const dir = p2.clone().sub(p1), L = dir.length();
          S.cable.position.copy(p1).addScaledVector(dir, 0.5); S.cable.scale.set(1, L, 1); S.cable.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
        }
        S.loaded.visible = !!m && state === 'play' && m.reloadT <= 0.05;
        if (m) { S.loaded.geometry = orbGeoFor(sel); S.loaded.material = S.orbMat[sel]; }
        for (const f of S.flags) f.scale.y = 1 + Math.sin(t * 3 + f.position.x) * 0.08;
        S.cloud.rotation.y += dt * 0.05; S.cloud.position.y = 16 + Math.sin(t * 0.7) * 0.4;
        { const P = S.puffs, ob = S.tmpPuff || (S.tmpPuff = new T.Object3D()); P.userData.at.forEach((a, i) => { ob.position.set(((a[0] + t * 1.2 + 200) % 400) - 200, a[1], a[2]); ob.scale.set(a[3], a[4], a[5]); ob.updateMatrix(); P.setMatrixAt(i, ob.matrix); }); P.instanceMatrix.needsUpdate = true; } // (K6-T)
        S.cubeMat.gem.emissiveIntensity = 0.35 + 0.3 * (1 + Math.sin(t * 5)) / 2;
        // the aim arc
        if (a && (a.power > 0.04 || mode() !== 'pull')) {
          const dotsOn = opt('cbArc'); // (the ring always shows; the dotted arc is a setting)
          const mtx = new T.Matrix4();
          let n = 0;
          const land = flyPath(sel, a.aimYaw, a.power, (x, y, z, i) => { if (dotsOn && i % 14 === 0 && n < 40) { mtx.makeTranslation(x, y, z); S.dots.setMatrixAt(n++, mtx); } }), lx = land.x, lz = land.z; // (the same flight as the real shot, drag and all)
          S.dots.count = n; S.dots.instanceMatrix.needsUpdate = true;
          S.reticle.visible = true; S.reticle.position.set(lx, 0.05, lz);
        } else { S.dots.count = 0; S.reticle.visible = false; }
        if (!m) return;
        // bodies -> meshes, slid between the last two physics steps (alpha) so motion is smooth on fast screens
        const live = new Set(), A = state === 'play' && !ended && alpha != null ? Math.max(0, Math.min(1, alpha)) : 1;
        const qa = S.qa || (S.qa = new T.Quaternion()), qb = S.qb || (S.qb = new T.Quaternion());
        const place = (o, body) => {
          const p = body.position, q = body.quaternion, v = body._pv;
          if (!v || A >= 1) { o.position.set(p.x, p.y, p.z); o.quaternion.set(q.x, q.y, q.z, q.w); return; }
          o.position.set(v[0] + (p.x - v[0]) * A, v[1] + (p.y - v[1]) * A, v[2] + (p.z - v[2]) * A);
          qa.set(v[3], v[4], v[5], v[6]); qb.set(q.x, q.y, q.z, q.w); o.quaternion.slerpQuaternions(qa, qb, A);
        };
        const put = (key, body, make) => {
          let mesh = S.meshes.get(key);
          if (!mesh) { mesh = make(); mesh.castShadow = true; S.scene.add(mesh); S.meshes.set(key, mesh); }
          place(mesh, body);
          live.add(key); return mesh;
        };
        for (const c of m.cubes) {
          const mesh = put('c' + c.id, c.body, () => new T.Mesh(S.cubeGeo[c.type], S.cubeMat[c.type]));
          if (mesh.userData.flash > 0) { mesh.userData.flash -= dt; mesh.material = S.hitMat; } else mesh.material = c.burnT > 0 ? S.burnMat[c.type] : c.iced ? S.iceMat[c.type] : S.cubeMat[c.type];
          // a puff of dust when a cube lands hard (after a hop or a knock)
          { const vy = c.body.velocity.y; if ((mesh.userData.vy || 0) < -4 && vy > -1 && c.body.position.y < CB.CUBES[c.type].size && S.dustList.length < 150) { const p = c.body.position; for (let i = 0; i < 6; i++) { const an = Math.random() * 6.283; S.dustList.push({ x: p.x, y: 0.2, z: p.z, vx: Math.cos(an) * 2.5, vz: Math.sin(an) * 2.5, vy: 0.8 + Math.random(), life: 0.55 }); } } mesh.userData.vy = vy; }
          if (c.burnT > 0 && Math.random() < 0.5 && S.emberList.length < 250) { const p = c.body.position; S.emberList.push({ x: p.x + (Math.random() - 0.5) * 0.8, y: p.y + 0.4, z: p.z + (Math.random() - 0.5) * 0.8, vy: 2 + Math.random() * 2, life: 0.6 }); }
        }
        // fragments: drawn as instances, one batch per cube type
        { const n3 = {}, ob = S.tmpObj || (S.tmpObj = new T.Object3D()); for (const id in S.fragInst) n3[id] = 0;
          for (const f2 of m.frags) { const im = S.fragInst[f2.type]; if (!im || n3[f2.type] >= im.instanceMatrix.count) continue; place(ob, f2.body); ob.updateMatrix(); im.setMatrixAt(n3[f2.type]++, ob.matrix); }
          for (const id in S.fragInst) { const im = S.fragInst[id]; im.count = n3[id]; im.instanceMatrix.needsUpdate = true; } }
        for (const o of m.orbs) put('o' + o.id, o.body, () => new T.Mesh(orbGeoFor(o.kind), S.orbMat[o.kind]));
        // (K3-R) ball trails from the skin tree: sparks behind each flying orb (rainbow ones change colour)
        { const BS = skin('ball'); if (BS.trail) for (const o of m.orbs) { const p = o.body.position, v = o.body.velocity; if (v.x * v.x + v.y * v.y + v.z * v.z < 9 || S.trailList.length > 230) continue; S.trailList.push({ x: p.x, y: p.y, z: p.z, life: 0.4, c: BS.trail === 'rainbow' ? new T.Color().setHSL((t * 1.5) % 1, 0.9, 0.6) : new T.Color(BS.trail) }); }
          if (BS.rainbow) for (const k of Object.keys(S.orbMat)) S.orbMat[k].emissive.setHSL((t * 0.6 + k.length * 0.13) % 1, 0.9, 0.5); else if (S.rainbowWas) for (const [k, A2] of Object.entries(CB.AMMO)) S.orbMat[k].emissive.set(A2.glow);
          S.rainbowWas = !!BS.rainbow; }
        // ice patches (a pale disc with a few crystals, fading at the end)
        const keep = (map, list, make, each) => { const ids = new Set(); for (const z of list) { ids.add(z.id); let g2 = map.get(z.id); if (!g2) { g2 = make(z); S.scene.add(g2); map.set(z.id, g2); } each(z, g2); } for (const [id, g2] of map) if (!ids.has(id)) { S.scene.remove(g2); map.delete(id); } };
        keep(S.zoneMesh, m.zones, (z) => { const g2 = new T.Group(); const d = new T.Mesh(S.fxGeo.disc, S.fxMat.ice.clone()); d.rotation.x = -Math.PI / 2; d.position.y = 0.03; d.scale.setScalar(z.r); g2.add(d); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + Math.random(), rr2 = z.r * (0.4 + Math.random() * 0.55), sh = new T.Mesh(S.fxGeo.shard, S.fxMat.shard); sh.position.set(Math.cos(a) * rr2, 0.35, Math.sin(a) * rr2); sh.rotation.set((Math.random() - 0.5) * 0.6, 0, (Math.random() - 0.5) * 0.6); sh.scale.setScalar(0.7 + Math.random() * 0.8); g2.add(sh); } g2.position.set(z.x, 0, z.z); return g2; },
          (z, g2) => { const left = z.until - m.t; g2.children[0].material.opacity = 0.55 * Math.min(1, left / 1.5); g2.scale.setScalar(Math.min(1, (m.t - (z.until - z.time)) * 4)); });
        // lure: a pink bubble with a heart, pulsing faster as it is about to pop
        keep(S.lureMesh, m.lures, (L) => { const g2 = new T.Group(); g2.add(new T.Mesh(S.fxGeo.ball, S.fxMat.bubble)); g2.children[0].scale.setScalar(1.2); const hg = new T.Group(); const l1 = new T.Mesh(S.fxGeo.heart, S.fxMat.heart), l2 = new T.Mesh(S.fxGeo.heart, S.fxMat.heart), tp = new T.Mesh(S.fxGeo.tip, S.fxMat.heart); l1.position.set(-0.22, 0.12, 0); l2.position.set(0.22, 0.12, 0); tp.position.set(0, -0.28, 0); tp.rotation.z = Math.PI; hg.add(l1, l2, tp); g2.add(hg); g2.position.set(L.x, L.y, L.z); return g2; },
          (L, g2) => { const left = L.until - m.t, beat = 1 + Math.sin(t * (left < 1.5 ? 18 : 7)) * 0.08; g2.scale.setScalar(beat); g2.children[1].rotation.y = t * 1.5; });
        // void: a black ball in a spinning purple ring
        keep(S.holeMesh, m.holes, (H) => { const g2 = new T.Group(); const core = new T.Mesh(S.fxGeo.ball, S.fxMat.hole); core.scale.setScalar(0.8); g2.add(core); const ring = new T.Mesh(S.fxGeo.ring, S.fxMat.halo); ring.rotation.x = Math.PI / 2.3; g2.add(ring); g2.position.set(H.x, H.y, H.z); return g2; },
          (H, g2) => { g2.children[1].rotation.z = t * 4; const k = Math.min(1, (m.t - (H.until - H.time)) * 3); g2.scale.setScalar(k); if (Math.random() < 0.7 && S.sparkList.length < 300) { const a = Math.random() * 6.283, r2 = 5 + Math.random() * 4; S.sparkList.push({ x: H.x + Math.cos(a) * r2, y: 0.5 + Math.random() * 2, z: H.z + Math.sin(a) * r2, vx: -Math.cos(a) * 9, vy: 1, vz: -Math.sin(a) * 9, life: 0.5, swirl: true }); } });
        // short effects
        for (let i = S.fx.length - 1; i >= 0; i--) { const e = S.fx[i]; e.t += dt; const k = e.t / e.life; if (k >= 1) { S.scene.remove(e.obj); if (e.obj.material) e.obj.material.dispose(); if (e.kind === 'zap') e.obj.geometry.dispose(); S.fx.splice(i, 1); continue; } if (e.kind === 'ball') { e.obj.scale.setScalar(e.r * (0.25 + 0.75 * Math.sqrt(k))); e.obj.material.opacity = 0.6 * (1 - k); } else e.obj.material.opacity = 1 - k; }
        // embers off burning cubes
        { const mt = new T.Matrix4(); let n2 = 0; for (let i = S.emberList.length - 1; i >= 0; i--) { const p = S.emberList[i]; p.life -= dt; if (p.life <= 0) { S.emberList.splice(i, 1); continue; } p.y += p.vy * dt; if (n2 < 260) { mt.makeScale(p.life * 1.6, p.life * 1.6, p.life * 1.6); mt.setPosition(p.x, p.y, p.z); S.embers.setMatrixAt(n2++, mt); } } S.embers.count = n2; S.embers.instanceMatrix.needsUpdate = true; }
        for (const [key, mesh] of S.meshes) if (!live.has(key)) { S.scene.remove(mesh); S.meshes.delete(key); }
        // sparks
        const mtx = new T.Matrix4(); let n = 0;
        for (let i = S.sparkList.length - 1; i >= 0; i--) {
          const p = S.sparkList[i]; p.life -= dt; if (p.life <= 0) { S.sparkList.splice(i, 1); continue; }
          if (!p.swirl) p.vy += CB.PHYS.gravity * 0.6 * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt;
          if (n < 300) { mtx.makeScale(p.life * 2, p.life * 2, p.life * 2); mtx.setPosition(p.x, p.y, p.z); S.sparks.setMatrixAt(n++, mtx); }
        }
        S.sparks.count = n; S.sparks.instanceMatrix.needsUpdate = true;
        // dust
        n = 0;
        for (let i = S.dustList.length - 1; i >= 0; i--) {
          const p = S.dustList[i]; p.life -= dt; if (p.life <= 0) { S.dustList.splice(i, 1); continue; }
          p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vz *= 0.9;
          if (n < 160) { const sc = 0.6 + (0.55 - p.life) * 3; mtx.makeScale(sc, sc, sc); mtx.setPosition(p.x, p.y, p.z); S.dust.setMatrixAt(n++, mtx); }
        }
        S.dust.count = n; S.dust.instanceMatrix.needsUpdate = true;
        // ball trails (K3-R)
        n = 0;
        for (let i = S.trailList.length - 1; i >= 0; i--) {
          const p = S.trailList[i]; p.life -= dt; if (p.life <= 0) { S.trailList.splice(i, 1); continue; }
          if (n < 240) { const sc = p.life * 9; mtx.makeScale(sc, sc, sc); mtx.setPosition(p.x, p.y, p.z); S.trail.setMatrixAt(n, mtx); S.trail.setColorAt(n, p.c); n++; }
        }
        S.trail.count = n; S.trail.instanceMatrix.needsUpdate = true; if (S.trail.instanceColor) S.trail.instanceColor.needsUpdate = true;
        // (K6-T) Gem cubes twinkle; a broken one bursts into purple sparkles
        if (m) for (const c of m.cubes) if (c.alive && c.type === 'gem' && Math.random() < 0.35 && S.gemList.length < 200) { const p = c.body.position; S.gemList.push({ x: p.x + (Math.random() - 0.5) * 1.3, y: p.y + (Math.random() - 0.3) * 1.2, z: p.z + (Math.random() - 0.5) * 1.3, vx: 0, vy: 0.8, vz: 0, life: 0.5, swirl: true }); }
        n = 0; for (let i = S.gemList.length - 1; i >= 0; i--) { const p = S.gemList[i]; p.life -= dt; if (p.life <= 0) { S.gemList.splice(i, 1); continue; } if (!p.swirl) p.vy += CB.PHYS.gravity * 0.5 * dt; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt; if (n < 220) { const sc = Math.min(1, p.life) * 1.9; mtx.makeScale(sc, sc, sc); mtx.setPosition(p.x, p.y, p.z); S.gemSparks.setMatrixAt(n++, mtx); } }
        S.gemSparks.count = n; S.gemSparks.instanceMatrix.needsUpdate = true;
      }
      // if frames are slow for a few seconds in a level, turn the shadows off (the biggest cost) and say so once
      function watchSpeed(dt) {
        if (perf.dropped || state !== 'play' || !three.sun.castShadow || dt > 0.25) return;
        perf.playT += dt; if (perf.playT < 2) return;
        perf.acc += dt; perf.n++;
        if (perf.acc < 3) return;
        const avg = perf.acc / perf.n; perf.acc = 0; perf.n = 0;
        if (avg > 1 / 40) dropShadows();
      }
      function dropShadows() {
        perf.dropped = true; three.sun.castShadow = false; three.renderer.shadowMap.enabled = false;
        three.scene.traverse((o) => { if (o.material) for (const mt of [].concat(o.material)) mt.needsUpdate = true; });
        for (const L of [three.cubeMat, three.burnMat, three.iceMat, three.orbMat]) for (const mt of Object.values(L)) mt.needsUpdate = true;
        toast = { s: 'Shadows turned off to keep it smooth (Settings, Video, Quality)', t: 4 };
      }
      // a world point -> HUD coordinates (for score pops)
      function toScreen(x, y, z) {
        const v = new three.THREE.Vector3(x, y, z).project(three.camera);
        const B = ctx.bleed || NONE; return v.z > 1 ? null : { x: (v.x * 0.5 + 0.5) * (W + B.l + B.r) - B.l, y: (-v.y * 0.5 + 0.5) * (H + B.t + B.b) - B.t };
      }

      function render(alpha, dt) {
        const g = ctx.g;
        g.clearRect(0, 0, W, H);
        hits = [];
        if (state === 'loading') {
          g.fillStyle = '#d6e4f2'; g.fillRect(0, 0, W, H);
          text(g, 'Catabolt', W / 2, H / 2 - 20, FONT(40, 900), '#2b2f3a', 'center');
          text(g, loadErr ? 'Could not load the 3D engine: ' + loadErr : 'Loading the castle…', W / 2, H / 2 + 24, FONT(15, 700), loadErr ? '#c0392b' : '#56607a', 'center');
          return;
        }
        if (!three) return;
        sync(dt || 1 / 60, alpha);
        watchSpeed(dt || 1 / 60);
        three.renderer.render(three.scene, three.camera);
        if (state !== 'play') return drawScreen(g);
        drawHud(g, dt || 1 / 60);
      }
      /* ---------- menus (K3-C) ---------- */
      function button(g, id, x, y, w, h, label, o) {
        o = o || {}; const on = hover && hover.id === id && !o.off; if (onTouch()) label = String(label).replace(/ \([^)]*\)$/, ''); // (K11-V: no key names on a phone)
        rr(g, x, y, w, h, 10); g.fillStyle = o.off ? 'rgba(40,42,52,.55)' : o.primary ? (on ? '#ffcf3a' : '#f4b928') : on ? 'rgba(60,64,80,.95)' : 'rgba(28,30,38,.85)'; g.fill();
        if (on && !o.primary) { g.lineWidth = 2; g.strokeStyle = '#ffd23f'; g.stroke(); }
        text(g, label, x + w / 2, y + h / 2 + (o.sub ? -8 : 0), FONT(o.size || (isUp() ? 18 : 16), 900), o.off ? 'rgba(255,255,255,.4)' : o.primary ? '#2b2210' : '#ffffff', 'center');
        if (o.sub) text(g, o.sub, x + w / 2, y + h / 2 + 12, FONT(isUp() ? 13 : 11, 700), o.off ? 'rgba(255,255,255,.35)' : o.primary ? '#5a4410' : '#c9d3e6', 'center');
        hits.push({ id, x, y, w, h, fn: o.fn, off: o.off, primary: o.primary });
      }
      function gemBadge(g, x, y) {
        panel(g, x, y, 120, 34);
        g.fillStyle = '#8f6cf0'; g.beginPath(); g.moveTo(x + 22, y + 7); g.lineTo(x + 31, y + 13); g.lineTo(x + 31, y + 23); g.lineTo(x + 22, y + 28); g.lineTo(x + 13, y + 23); g.lineTo(x + 13, y + 13); g.closePath(); g.fill();
        g.fillStyle = '#c9b8ff'; g.beginPath(); g.moveTo(x + 22, y + 7); g.lineTo(x + 31, y + 13); g.lineTo(x + 22, y + 17); g.lineTo(x + 13, y + 13); g.closePath(); g.fill();
        text(g, String(prog.gems), x + 42, y + 18, FONT(16, 900), '#ffffff');
      }
      function starRow(g, cx, cy, n, size) { for (let i = 0; i < 3; i++) star(g, cx + (i - 1) * size * 2.2, cy, size, i < n); }
      function star(g, cx, cy, r, on) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr2 = i % 2 ? r * 0.45 : r; g.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2); } g.closePath(); g.fillStyle = on ? '#ffd23f' : 'rgba(255,255,255,.18)'; g.fill(); }
      const go = (st) => () => { state = st; hover = null; };
      function drawScreen(g) {
        g.fillStyle = 'rgba(20,24,34,' + (state === 'results' ? 0.55 : state === 'tree' || state === 'camp' ? 0.68 : 0.42) + ')'; g.fillRect(0, 0, W, H);
        if (state !== 'camp' && state !== 'tree') gemBadge(g, W - (isUp() ? 132 : 250), 10);
        if (state === 'menu') drawTitle(g);
        else if (state === 'levels') drawLevels(g);
        else if (state === 'shop') drawShop(g);
        else if (state === 'records') drawRecords(g);
        else if (state === 'camp') drawCamp(g);
        else if (state === 'tree') drawTree(g);
        else if (state === 'results') drawResults(g);
        if (toast && isUp()) noteUp(g, H - 70);
        else if (toast) { const w = Math.max(240, toast.s.length * 8); panel(g, W / 2 - w / 2, H - 52, w, 34, 0.92); text(g, toast.s, W / 2, H - 35, FONT(13, 800), toast.col || '#ffffff', 'center'); }
      }
      function drawTitle(g) {
        if (isUp()) return titleUp(g);
        text(g, 'Catabolt', W / 2, 110, FONT(66, 900), '#ffffff', 'center');
        text(g, 'Defend the castle courtyard from the tumbling cube army', W / 2, 158, FONT(17, 700), '#eef3fb', 'center');
        const n = Object.keys(prog.cleared).length;
        button(g, 'play', W / 2 - 150, 200, 300, 60, 'Play', { primary: true, sub: n + ' of 30 levels cleared · ★' + totalStars() + ' of 90', fn: () => { const nx = CB.LEVELS.find((L, i) => unlocked(i) && !prog.cleared[L.id]); tab = (nx || CB.LEVELS[0]).diff; state = 'levels'; } });
        button(g, 'campaign', W / 2 - 150, 272, 300, 54, 'Campaign', { sub: camp.best ? 'Best: wave ' + camp.best + ' · ' + camp.coins + ' coins' : 'An endless siege: upgrades, balls, skins', fn: openCamp });
        button(g, 'endless', W / 2 - 150, 338, 300, 48, 'Endless', { sub: prog.endless.wave ? 'Best: wave ' + prog.endless.wave + ' · ' + prog.endless.score : 'Hold out as long as you can', fn: () => startMatch('endless') });
        button(g, 'shop', W / 2 - 150, 398, 145, 44, 'Shop', { fn: go('shop') });
        button(g, 'records', W / 2 + 5, 398, 145, 44, 'Records', { fn: go('records') });
      }
      function drawLevels(g) {
        if (isUp()) return levelsUp(g);
        text(g, 'Choose a level', W / 2, 46, FONT(30, 900), '#ffffff', 'center');
        CB.DIFFS.forEach((d, i) => { const done = CB.LEVELS.filter((L) => L.diff === d.id && prog.cleared[L.id]).length; button(g, 'tab' + i, W / 2 - 240 + i * 164, 74, 152, 40, d.name + '  ' + done + '/10', { primary: tab === d.id, fn: () => { tab = d.id; } }); });
        const list = CB.LEVELS.map((L, i) => ({ L, i })).filter((o) => o.L.diff === tab);
        list.forEach(({ L, i }, k) => {
          const x = 70 + (k % 5) * 168, y = 136 + Math.floor(k / 5) * 152, w = 156, h = 140, open = unlocked(i), on = hover && hover.id === 'lv' + i && open;
          panel(g, x, y, w, h, on ? 0.95 : open ? 0.85 : 0.5); if (on) { g.lineWidth = 3; g.strokeStyle = '#ffd23f'; g.stroke(); }
          text(g, String(i + 1), x + 12, y + 16, FONT(12, 900), 'rgba(255,255,255,.55)');
          if (!open) { text(g, '🔒', x + w / 2, y + 60, FONT(26, 700), '#ffffff', 'center'); text(g, 'Clear level ' + i + ' first', x + w / 2, y + 100, FONT(11, 700), 'rgba(255,255,255,.5)', 'center'); return; }
          text(g, L.name, x + w / 2, y + 40, FONT(15, 900), '#ffffff', 'center');
          const types = [...new Set(L.waves.map((w2) => w2.type))];
          types.forEach((ty, j) => { g.fillStyle = CB.CUBES[ty].color; g.fillRect(x + w / 2 - types.length * 10 + j * 20 + 3, y + 56, 14, 14); });
          text(g, L.waves.reduce((n, w2) => n + w2.count, 0) + ' cubes', x + w / 2, y + 84, FONT(11, 700), '#c9d3e6', 'center');
          starRow(g, x + w / 2, y + 104, prog.stars[L.id] || 0, 9);
          text(g, prog.best[L.id] ? 'Best ' + prog.best[L.id] : 'New', x + w / 2, y + 126, FONT(11, 800), prog.best[L.id] ? '#ffd23f' : '#9aa4b8', 'center');
          hits.push({ id: 'lv' + i, x, y, w, h, fn: () => startMatch(L.id), primary: !prog.cleared[L.id] && open });
        });
        button(g, 'back', 20, H - 56, 120, 40, '‹ Back', { fn: go('menu') });
        button(g, 'shopL', W - 140, H - 56, 120, 40, 'Shop', { fn: go('shop') });
      }
      function buy(fn, price, what) {
        if (prog.gems < price) { toast = { s: 'Not enough gems (' + price + ' needed)', t: 1.6, col: '#ff9a8a' }; ctx.audio.tone({ freq: 160, type: 'square', dur: 0.08, vol: 0.05 }); return; }
        prog.gems -= price; fn(); saveProg(); ctx.achieve('shopper');
        toast = { s: 'Bought: ' + what, t: 1.6, col: '#bff0a0' }; ctx.audio.play('coin', { caption: false });
      }
      function drawShop(g) {
        if (isUp()) return shopUp(g);
        text(g, 'Shop', W / 2, 46, FONT(30, 900), '#ffffff', 'center');
        text(g, 'AMMO (you keep what you buy until you use it)', 70, 88, FONT(12, 900), '#c9d3e6');
        AMMO_KINDS.forEach((k, i) => {
          const A = CB.AMMO[k], S = CB.SHOP.ammo[k], y = 100 + i * 58, sale = onSale(k);
          panel(g, 60, y, 520, 50, 0.82); ammoIcon(g, k, 90, y + 25, 15);
          text(g, A.name, 116, y + 18, FONT(16, 900), '#ffffff'); text(g, 'You have ' + prog.ammo[k], 116, y + 36, FONT(12, 700), '#c9d3e6');
          if (sale) button(g, 'buy_' + k, 430, y + 7, 140, 36, '+' + S.pack + ' · ' + S.price, { fn: () => buy(() => { prog.ammo[k] += S.pack; }, S.price, S.pack + ' ' + A.name) });
          else { const L = CB.LEVELS[levelIndex(S.after)]; text(g, 'Clear ' + L.name + ' (' + (levelIndex(S.after) + 1) + ')', 500, y + 25, FONT(11, 800), 'rgba(255,255,255,.55)', 'center'); }
        });
        text(g, 'UPGRADES (forever)', 610, 88, FONT(12, 900), '#c9d3e6');
        const up = (id, y, list, lvl, what, apply) => {
          const nx = list[lvl]; panel(g, 600, y, 300, 110, 0.82);
          text(g, what, 616, y + 22, FONT(16, 900), '#ffffff'); text(g, 'Level ' + lvl + ' of ' + list.length, 884, y + 22, FONT(12, 800), '#c9d3e6', 'right');
          if (nx) { text(g, nx.name + ': ' + nx.info, 616, y + 48, FONT(10, 700), '#e8ecf5'); button(g, id, 616, y + 64, 268, 36, 'Buy · ' + nx.price, { fn: () => buy(apply, nx.price, nx.name) }); }
          else text(g, 'Fully upgraded', 750, y + 70, FONT(14, 900), '#bff0a0', 'center');
        };
        up('upBolt', 100, CB.SHOP.bolt, prog.bolt, 'Bolt orb lightning', () => { prog.bolt++; });
        up('upWalls', 222, CB.SHOP.walls, prog.walls, 'Castle walls (Base ' + (CB.BASE.hp + wallsHp()) + ')', () => { prog.walls++; });
        text(g, 'Earn gems by playing: your score, new stars, and Endless waves.', 750, 360, FONT(12, 700), 'rgba(255,255,255,.75)', 'center');
        button(g, 'back', 20, H - 56, 120, 40, '‹ Back', { fn: go(results ? 'results' : 'menu') });
        button(g, 'levelsS', W - 140, H - 56, 120, 40, 'Levels', { fn: go('levels'), primary: true });
      }
      function drawRecords(g) {
        text(g, 'Records', W / 2, isUp() ? 72 : 46, FONT(30, 900), '#ffffff', 'center');
        const S = prog.stats, rows = [
          ['Levels cleared', Object.keys(prog.cleared).length + ' of 30'], ['Stars', totalStars() + ' of 90'], ['Perfect levels (3 stars)', CB.LEVELS.filter((L) => prog.stars[L.id] === 3).length],
          ['Endless best', prog.endless.wave ? 'wave ' + prog.endless.wave + ' (' + prog.endless.score + ')' : '-'], ['Cubes broken', S.kills], ['Shots', S.shots],
          ['Hit rate', S.shots ? Math.round((S.kills / S.shots) * 100) + '% (cubes per shot)' : '-'], ['Wins / losses', S.wins + ' / ' + S.losses], ['Matches played', S.played],
        ];
        if (isUp()) { panel(g, 14, 100, W - 28, rows.length * 62 + 16, 0.85); rows.forEach(([k, v], i) => { text(g, k, 32, 140 + i * 62, FONT(17, 700), '#c9d3e6'); text(g, String(v), W - 32, 140 + i * 62, FONT(19, 900), '#ffffff', 'right'); }); return footUp(g, ['back', '‹ Back', { fn: go('menu'), primary: true }]); }
        panel(g, W / 2 - 220, 76, 440, rows.length * 34 + 20, 0.85);
        rows.forEach(([k, v], i) => { text(g, k, W / 2 - 200, 100 + i * 34, FONT(14, 700), '#c9d3e6'); text(g, String(v), W / 2 + 200, 100 + i * 34, FONT(15, 900), '#ffffff', 'right'); });
        button(g, 'back', 20, H - 56, 120, 40, '‹ Back', { fn: go('menu'), primary: true });
      }
      function drawResults(g) {
        if (isUp()) return resultsUp(g);
        const r = results;
        text(g, r.endless ? 'The walls fell at wave ' + r.wave : r.won ? (r.stars === 3 ? 'Perfect!' : 'Victory!') : 'Defeat', W / 2, 70, FONT(44, 900), r.won || r.endless ? '#ffd23f' : '#ff8a7a', 'center');
        text(g, r.endless ? 'Endless' : CB.LEVELS[levelIndex(r.id)].name, W / 2, 108, FONT(16, 800), '#eef3fb', 'center');
        if (!r.endless) starRow(g, W / 2, 152, r.stars, 22);
        const rows = [['Score', r.score + (r.newBest ? '  · new best!' : '')], ['Cubes broken', r.kills], ['Best combo', 'x' + r.combo], ['Base left', r.base + ' / ' + r.baseMax], ['Gems earned', '+' + r.gems + (r.gemCubes ? ' (' + (r.newStars ? r.newStars + '★ new, ' : '') + r.gemCubes + ' gem cubes)' : r.newStars ? '  (' + r.newStars + ' new star' + (r.newStars > 1 ? 's' : '') + ')' : '')]] // (K6-T: short, so it fits beside its name);
        panel(g, W / 2 - 200, 186, 400, rows.length * 30 + 16, 0.85);
        rows.forEach(([k, v], i) => { text(g, k, W / 2 - 180, 206 + i * 30, FONT(14, 700), '#c9d3e6'); text(g, String(v), W / 2 + 180, 206 + i * 30, FONT(15, 900), i === 4 ? '#c9b8ff' : '#ffffff', 'right'); });
        if (r.unlocked) text(g, 'Unlocked: ' + r.unlocked, W / 2, 360, FONT(14, 900), '#bff0a0', 'center');
        const i = levelIndex(r.id), nx = !r.endless && CB.LEVELS[i + 1];
        const canNext = r.won && nx && unlocked(i + 1);
        button(g, 'retry', W / 2 - 290, 390, 130, 48, 'Retry', { fn: () => startMatch(r.id), primary: !canNext });
        button(g, 'next', W / 2 - 150, 390, 150, 48, nx ? 'Next level ›' : 'All done!', { fn: () => startMatch(nx.id), off: !canNext, primary: canNext });
        button(g, 'shopR', W / 2 + 10, 390, 130, 48, 'Shop', { fn: go('shop') });
        button(g, 'levelsR', W / 2 + 150, 390, 140, 48, r.endless ? 'Menu' : 'Levels', { fn: go(r.endless ? 'menu' : 'levels') });
      }
      // the ammo icons: a coloured ball with its sign
      function ammoIcon(g, k, cx, cy, r) {
        const A = CB.AMMO[k];
        g.fillStyle = A.color; g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.fill();
        g.strokeStyle = '#ffffff'; g.fillStyle = '#ffffff'; g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath();
        if (k === 'bolt') { g.moveTo(cx + 2, cy - 8); g.lineTo(cx - 4, cy + 1); g.lineTo(cx + 3, cy + 1); g.lineTo(cx - 2, cy + 8); g.stroke(); }
        else if (k === 'burst') { for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.moveTo(cx + Math.cos(a) * 3, cy + Math.sin(a) * 3); g.lineTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9); } g.stroke(); }
        else if (k === 'fire') { g.moveTo(cx, cy - 9); g.quadraticCurveTo(cx + 9, cy, cx + 4, cy + 7); g.quadraticCurveTo(cx, cy + 9, cx - 4, cy + 7); g.quadraticCurveTo(cx - 8, cy - 1, cx, cy - 9); g.fill(); }
        else if (k === 'frost') { for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI; g.moveTo(cx - Math.cos(a) * 9, cy - Math.sin(a) * 9); g.lineTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9); } g.stroke(); }
        else if (k === 'lure') { g.moveTo(cx, cy + 7); g.bezierCurveTo(cx - 11, cy - 1, cx - 5, cy - 10, cx, cy - 4); g.bezierCurveTo(cx + 5, cy - 10, cx + 11, cy - 1, cx, cy + 7); g.fill(); }
        else if (k === 'heavy') { g.fillStyle = 'rgba(255,255,255,.55)'; g.arc(cx - r * 0.35, cy - r * 0.35, r * 0.28, 0, 6.283); g.fill(); }
        else if (k === 'void') { g.fillStyle = '#0b0614'; g.arc(cx, cy, r * 0.5, 0, 6.283); g.fill(); g.beginPath(); g.arc(cx, cy, r * 0.75, 0.3, 5.2); g.stroke(); }
      }
      function drawHud(g, dt) {
        // breach flash
        if (flash > 0) { g.fillStyle = 'rgba(220,40,40,' + (flash * 0.5).toFixed(2) + ')'; g.fillRect(0, 0, W, H); flash -= dt; }
        // red arrows at the screen edge: a cube is close to the base but out of view
        for (const [side, n] of [[-1, threat.l], [1, threat.r]]) {
          if (!n) continue;
          const x = side < 0 ? 26 : W - 26, y = H * 0.58, pulse = 0.65 + Math.sin(t * 10) * 0.35;
          g.fillStyle = 'rgba(230,50,50,' + pulse.toFixed(2) + ')'; g.beginPath(); g.moveTo(x + side * 16, y); g.lineTo(x - side * 10, y - 22); g.lineTo(x - side * 10, y + 22); g.closePath(); g.fill();
          text(g, n > 1 ? String(n) : '!', x - side * 34, y + 1, FONT(18, 900), '#ff5a5a', 'center');
        }
        // a big combo callout
        if (callout) {
          callout.t += dt; const k = callout.t / 1.1;
          if (k >= 1) callout = null;
          else { g.save(); g.globalAlpha = k < 0.75 ? 1 : (1 - k) / 0.25; const sc = ctx.reduceMotion ? 1 : 1 + Math.max(0, 0.35 - callout.t * 2); g.translate(W / 2, H * 0.3); g.scale(sc, sc);
            g.lineWidth = 6; g.strokeStyle = 'rgba(40,20,0,.75)'; g.font = FONT(callout.n >= 5 ? 46 : 38, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText(callout.s, 0, 0); g.fillStyle = callout.n >= 5 ? '#ff9a3c' : '#ffd23f'; g.fillText(callout.s, 0, 0); g.restore(); }
        }
        if (toast) { if ((toast.t -= dt) <= 0) toast = null; else if (isUp()) noteUp(g, H - 176); else { const w = Math.max(240, toast.s.length * 8); panel(g, W / 2 - w / 2, H - 140, w, 34, 0.92); text(g, toast.s, W / 2, H - 123, FONT(13, 800), toast.col || '#ffffff', 'center'); } }
        if (isUp()) hudUp(g); else {
        // top left: name and score
        text(g, 'Catabolt', 18, 26, FONT(24, 900), '#ffffff'); g.lineWidth = 3;
        panel(g, 12, 46, 120, 50);
        if (m.campaign) { text(g, 'COINS', 24, 62, FONT(10, 800), '#c9d3e6'); text(g, String(camp.coins), 24, 82, FONT(20, 900), '#ffd23f'); }
        else { text(g, 'SCORE', 24, 62, FONT(10, 800), '#c9d3e6'); text(g, String(m.score), 24, 82, FONT(20, 900), '#ffd23f'); }
        if (m.combo > 1) text(g, 'x' + m.combo + ' combo', 140, 82, FONT(16, 900), '#ffd23f');
        // top middle: waves and cubes left
        panel(g, W / 2 - 170, 8, 340, 50);
        if (m.endless) {
          text(g, 'Wave ' + Math.max(1, m.wave) + ' / ∞', W / 2 - 154, 24, FONT(14, 800), '#ffffff');
          text(g, m.restT != null && m.wave ? 'Next wave soon…' : 'Cubes left: ' + CB.remaining(m), W / 2 + 154, 24, FONT(14, 800), '#ffffff', 'right');
          text(g, m.campaign ? 'Campaign · best wave ' + camp.best + ' · next crest at wave ' + (camp.crestWave + CB.CAMP.crestEvery) : prog.endless.wave ? 'Best: wave ' + prog.endless.wave : 'Hold out as long as you can', W / 2, 44, FONT(11, 700), '#c9d3e6', 'center');
        } else {
          const waves = [...new Set(m.level.waves.map((w2) => w2.at))], wave = Math.max(1, waves.filter((a) => a <= m.t).length);
          text(g, 'Wave ' + wave + ' / ' + waves.length, W / 2 - 154, 24, FONT(14, 800), '#ffffff');
          text(g, 'Cubes left: ' + CB.remaining(m), W / 2 + 154, 24, FONT(14, 800), '#ffffff', 'right');
          waves.forEach((a, i) => { const x = W / 2 - 150 + (i * 300) / Math.max(1, waves.length - 1); g.fillStyle = a <= m.t ? '#8f7cf0' : '#5d6070'; g.beginPath(); g.arc(waves.length > 1 ? x : W / 2, 44, 6, 0, 6.283); g.fill(); });
        }
        // bottom left: Base HP
        panel(g, 12, H - 62, 200, 50);
        text(g, 'BASE', 24, H - 48, FONT(11, 800), '#ffffff');
        const k = m.baseHp / m.baseMax;
        rr(g, 24, H - 38, 176, 16, 8); g.fillStyle = '#2d3a22'; g.fill();
        rr(g, 24, H - 38, Math.max(16, 176 * k), 16, 8); g.fillStyle = k > 0.5 ? '#5cbf3a' : k > 0.25 ? '#e0a910' : '#e24b4a'; g.fill();
        text(g, m.baseHp + ' / ' + m.baseMax, 112, H - 30, FONT(11, 900), '#ffffff', 'center');
        // bottom right: the ammo bar (1 to 6, the wheel, or click)
        const BL = barList(), bx = W - BL.length * 62 - 18;
        panel(g, bx - 6, H - 76, BL.length * 62 + 12, 68);
        BL.forEach((k, i) => {
          const A = CB.AMMO[k], x = bx + i * 62, y = H - 70, on = k === sel, left = CB.ammoLeft(m, k), none = left <= 0, hov = hover && hover.id === 'ammo' + i;
          rr(g, x, y, 56, 56, 9); g.fillStyle = on ? 'rgba(255,210,63,.2)' : hov ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.06)'; g.fill();
          if (on) { g.lineWidth = 2; g.strokeStyle = '#ffd23f'; g.stroke(); }
          g.globalAlpha = none ? 0.3 : 1; ammoIcon(g, k, x + 28, y + 24, 14); g.globalAlpha = 1;
          text(g, left === Infinity ? '∞' : '×' + left, x + 28, y + 46, FONT(13, 900), none ? 'rgba(255,255,255,.4)' : '#ffffff', 'center');
          if (i < 6 && !onTouch()) text(g, kl('ammo' + (i + 1), true), x + 6, y + 9, FONT(10, 900), on ? '#ffd23f' : 'rgba(255,255,255,.5)');
          hits.push({ id: 'ammo' + i, x, y, w: 56, h: 56, fn: () => (none && canShop(k) ? openShop() : pick(k)), tip: A.name });
        });
        if (hover && /^ammo/.test(hover.id)) { const k3 = barList()[+hover.id.slice(4)], A = CB.AMMO[k3], tw = Math.max(170, (A.info || '').length * 6.2 + 20), tx = Math.min(W - tw - 8, hover.x + 28 - tw / 2);
          panel(g, tx, H - 158, tw, 40, 0.92); text(g, A.name + (CB.ammoLeft(m, k3) <= 0 && canShop(k3) ? kf('  · [[pull:click|{pull}]] to buy') : ''), tx + tw / 2, H - 146, FONT(12, 900), '#ffffff', 'center'); text(g, A.info || '', tx + tw / 2, H - 129, FONT(10, 700), '#c9d3e6', 'center'); }
        }
        // the pull: a line from where you pressed, and the power
        if (pull) {
          const a = aimFromPull(pull);
          g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 2; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(pull.x0, pull.y0); g.lineTo(pull.x, pull.y); g.stroke(); g.setLineDash([]);
          rr(g, pull.x + 14, pull.y - 8, 70, 16, 8); g.fillStyle = 'rgba(28,30,38,.8)'; g.fill();
          rr(g, pull.x + 16, pull.y - 6, 66 * a.power, 12, 6); g.fillStyle = a.power > 0.85 ? '#ff8a3c' : '#ffd23f'; g.fill();
        } else if (charge) {
          const p2 = Math.min(1, charge.t / 1.1), mo = inp.mouse;
          rr(g, mo.x + 14, mo.y - 8, 70, 16, 8); g.fillStyle = 'rgba(28,30,38,.8)'; g.fill();
          rr(g, mo.x + 16, mo.y - 6, 66 * p2, 12, 6); g.fillStyle = p2 > 0.85 ? '#ff8a3c' : '#ffd23f'; g.fill();
        } else if (m.t < 8 && isUp()) para(g, mode() === 'point' ? 'Tap where the orb should land' : mode() === 'charge' ? 'Hold to charge, let go to fire' : 'Press, pull back and let go to fire', W / 2, 150, W - 60, FONT(18, 800), '#ffffff', 'center', 22);
        else if (m.t < 8) text(g, (mode() === 'point' ? kf('[[pull:Click|Press {pull}]] where the orb should land') : mode() === 'charge' ? kf('Hold [[pull:|{pull} ]]to charge, aim with the [[pad:mouse|right stick]], let go to fire') : kf('Press[[pull:| {pull}]], pull back and let go to fire')) + kf(' · {left} / {right} or [[pad:{look}-drag|hold {look}]] to look around'), W / 2, 74 + 40, FONT(14, 800), '#ffffff', 'center');
        // (K3-T) the reload bar: fills as the catapult winds back
        if (m.reloadT > 0 && m.reloadMax > 0) { const k2 = 1 - m.reloadT / m.reloadMax; const ry = isUp() ? H - 162 : H - 26; rr(g, W / 2 - 60, ry, 120, 10, 5); g.fillStyle = 'rgba(28,30,38,.75)'; g.fill(); rr(g, W / 2 - 59, ry + 1, Math.max(8, 118 * k2), 8, 4); g.fillStyle = '#ffd23f'; g.fill(); text(g, 'reloading', W / 2, ry - 12, FONT(10, 800), 'rgba(255,255,255,.7)', 'center'); }
        // (K3-T) the ball shop (B) and fast forward (F), above the ammo bar
        if (!isUp()) { const by = H - 112, bx2 = W - 18 - 230;
          button(g, 'hudShop', bx2, by, 128, 30, kf('🛒 Ball shop ({shop})'), { fn: openShop, size: 12 });
          button(g, 'hudFast', bx2 + 136, by, 94, 30, fast ? '▶▶ x' + CB.FAST + ' (' + kl('fast') + ')' : '▶ x1 (' + kl('fast') + ')', { fn: toggleFast, size: 12, primary: fast }); }
        if (shopOpen) drawShopOverlay(g);
        // score pops over broken cubes
        for (let i = pops.length - 1; i >= 0; i--) {
          const p = pops[i]; p.t += dt; if (p.t > 1) { pops.splice(i, 1); continue; }
          const s = toScreen(p.x, p.y + p.t * 1.5, p.z); if (!s) continue;
          const fs2 = p.big ? 24 : 16; g.globalAlpha = 1 - p.t; g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,.4)'; g.font = FONT(fs2, 900); g.textAlign = 'center'; g.strokeText(p.s, s.x, s.y); text(g, p.s, s.x, s.y, FONT(fs2, 900), p.col, 'center'); g.globalAlpha = 1; // (K6-T: gems pop bigger)
        }
      }

      /* ================= upright (K11-V): the same screens for a phone held upright ================= */
      let treeSlot = 'cat', tipId = null, tipT = 0;
      function noteUp(g, bottom) { const f = FONT(15, 800), L = wrapped(g, toast.s, W - 60, f), h = 14 + L.length * 20; panel(g, 14, bottom - h, W - 28, h, 0.94); L.forEach((l, i) => text(g, l, W / 2, bottom - h + 17 + i * 20, f, toast.col || '#ffffff', 'center')); }
      const headUp = (g, s, y) => text(g, s, W / 2, y || 72, FONT(34, 900), '#ffffff', 'center');
      const footUp = (g, a, b) => { const y = H - 64; if (!b) return button(g, a[0], 14, y, W - 28, 52, a[1], a[2]); const w = (W - 38) / 2; button(g, a[0], 14, y, w, 52, a[1], a[2]); button(g, b[0], 24 + w, y, w, 52, b[1], b[2]); };
      function titleUp(g) {
        const x = 30, w = W - 60, n = Object.keys(prog.cleared).length, y = Math.round(H * 0.4);
        text(g, 'Catabolt', W / 2, H * 0.2, FONT(84, 900), '#ffffff', 'center');
        para(g, 'Defend the castle courtyard from the tumbling cube army', W / 2, H * 0.2 + 64, W - 90, FONT(19, 700), '#eef3fb', 'center', 25);
        button(g, 'play', x, y, w, 88, 'Play', { primary: true, size: 28, sub: n + ' of 30 levels cleared · ★' + totalStars() + ' of 90', fn: () => { const nx = CB.LEVELS.find((L, i) => unlocked(i) && !prog.cleared[L.id]); tab = (nx || CB.LEVELS[0]).diff; state = 'levels'; } });
        button(g, 'campaign', x, y + 102, w, 78, 'Campaign', { size: 22, sub: camp.best ? 'Best: wave ' + camp.best + ' · ' + camp.coins + ' coins' : 'An endless siege: upgrades, balls, skins', fn: openCamp });
        button(g, 'endless', x, y + 194, w, 78, 'Endless', { size: 22, sub: prog.endless.wave ? 'Best: wave ' + prog.endless.wave + ' · ' + prog.endless.score : 'Hold out as long as you can', fn: () => startMatch('endless') });
        button(g, 'shop', x, y + 286, w / 2 - 7, 66, 'Shop', { size: 20, fn: go('shop') });
        button(g, 'records', x + w / 2 + 7, y + 286, w / 2 - 7, 66, 'Records', { size: 20, fn: go('records') });
      }
      function levelsUp(g) {
        headUp(g, 'Choose a level');
        const tw = (W - 44) / 3, cw = (W - 38) / 2, top = 164, ch = Math.min(150, (H - 76 - top) / 5 - 8);
        CB.DIFFS.forEach((d, i) => { const done = CB.LEVELS.filter((L) => L.diff === d.id && prog.cleared[L.id]).length; button(g, 'tab' + i, 14 + i * (tw + 8), 104, tw, 48, d.name + '  ' + done + '/10', { size: 16, primary: tab === d.id, fn: () => { tab = d.id; } }); });
        CB.LEVELS.map((L, i) => ({ L, i })).filter((o) => o.L.diff === tab).forEach(({ L, i }, k) => {
          const x = 14 + (k % 2) * (cw + 10), y = top + Math.floor(k / 2) * (ch + 8), cx = x + cw / 2, open = unlocked(i), on = hover && hover.id === 'lv' + i && open;
          panel(g, x, y, cw, ch, on ? 0.95 : open ? 0.85 : 0.5); if (on) { g.lineWidth = 3; g.strokeStyle = '#ffd23f'; g.stroke(); }
          text(g, String(i + 1), x + 12, y + 18, FONT(14, 900), 'rgba(255,255,255,.55)');
          if (!open) { text(g, '🔒', cx, y + ch / 2 - 12, FONT(28, 700), '#ffffff', 'center'); text(g, 'Clear level ' + i + ' first', cx, y + ch / 2 + 24, FONT(14, 700), 'rgba(255,255,255,.55)', 'center'); return; }
          text(g, L.name, cx, y + 24, FONT(17, 900), '#ffffff', 'center');
          const types = [...new Set(L.waves.map((w2) => w2.type))], n = L.waves.reduce((a, w2) => a + w2.count, 0) + ' cubes';
          types.forEach((ty, j) => { g.fillStyle = CB.CUBES[ty].color; g.fillRect(cx - types.length * 11 + j * 22 + 3, y + 40, 16, 16); });
          text(g, n + ' · ' + (prog.best[L.id] ? 'Best ' + prog.best[L.id] : 'New'), cx, y + 74, FONT(13, 700), prog.best[L.id] ? '#ffd23f' : '#c9d3e6', 'center');
          starRow(g, cx, y + ch - 20, prog.stars[L.id] || 0, 11);
          hits.push({ id: 'lv' + i, x, y, w: cw, h: ch, fn: () => startMatch(L.id), primary: !prog.cleared[L.id] && open });
        });
        footUp(g, ['back', '‹ Back', { fn: go('menu') }], ['shopL', 'Shop', { fn: go('shop') }]);
      }
      function shopUp(g) {
        headUp(g, 'Shop');
        text(g, 'AMMO (yours until you use it)', 20, 112, FONT(14, 900), '#c9d3e6');
        AMMO_KINDS.forEach((k, i) => {
          const A = CB.AMMO[k], S = CB.SHOP.ammo[k], y = 126 + i * 64;
          panel(g, 14, y, W - 28, 58, 0.82); ammoIcon(g, k, 46, y + 29, 18);
          text(g, A.name, 78, y + 20, FONT(18, 900), '#ffffff'); text(g, 'You have ' + prog.ammo[k], 78, y + 42, FONT(14, 700), '#c9d3e6');
          if (onSale(k)) button(g, 'buy_' + k, W - 176, y + 6, 156, 46, '+' + S.pack + ' · ' + S.price, { fn: () => buy(() => { prog.ammo[k] += S.pack; }, S.price, S.pack + ' ' + A.name) });
          else para(g, 'Clear ' + CB.LEVELS[levelIndex(S.after)].name + ' (' + (levelIndex(S.after) + 1) + ')', W - 98, y + 20, 156, FONT(13, 800), 'rgba(255,255,255,.6)', 'center', 18);
        });
        const y0 = 126 + AMMO_KINDS.length * 64 + 18;
        text(g, 'UPGRADES (forever)', 20, y0, FONT(14, 900), '#c9d3e6');
        const one = (id, y, list, lvl, what, apply) => {
          const nx = list[lvl]; panel(g, 14, y, W - 28, 108, 0.82);
          text(g, what, 28, y + 20, FONT(17, 900), '#ffffff'); text(g, lvl + ' of ' + list.length, W - 28, y + 20, FONT(14, 800), '#c9d3e6', 'right');
          if (nx) { text(g, nx.name + ': ' + nx.info, 28, y + 43, FONT(13, 700), '#e8ecf5'); button(g, id, 26, y + 58, W - 52, 42, 'Buy · ' + nx.price, { fn: () => buy(apply, nx.price, nx.name) }); }
          else text(g, 'Fully upgraded', W / 2, y + 72, FONT(16, 900), '#bff0a0', 'center');
        };
        one('upBolt', y0 + 14, CB.SHOP.bolt, prog.bolt, 'Bolt orb lightning', () => { prog.bolt++; });
        one('upWalls', y0 + 128, CB.SHOP.walls, prog.walls, 'Castle walls (Base ' + (CB.BASE.hp + wallsHp()) + ')', () => { prog.walls++; });
        text(g, 'Gems come from playing: score, new stars, Endless waves', W / 2, y0 + 254, FONT(13, 700), 'rgba(255,255,255,.8)', 'center');
        footUp(g, ['back', '‹ Back', { fn: go(results ? 'results' : 'menu') }], ['levelsS', 'Levels', { fn: go('levels'), primary: true }]);
      }
      function resultsUp(g) {
        const r = results, y = Math.round(H * 0.13), won = r.won || r.endless;
        para(g, r.endless ? 'The walls fell at wave ' + r.wave : r.won ? (r.stars === 3 ? 'Perfect!' : 'Victory!') : 'Defeat', W / 2, y, W - 40, FONT(r.endless ? 38 : 58, 900), won ? '#ffd23f' : '#ff8a7a', 'center', 42);
        text(g, r.endless ? 'Endless' : CB.LEVELS[levelIndex(r.id)].name, W / 2, y + (r.endless ? 84 : 50), FONT(20, 800), '#eef3fb', 'center');
        if (!r.endless) starRow(g, W / 2, y + 108, r.stars, 32);
        const rows = [['Score', r.score + (r.newBest ? '  · new best!' : '')], ['Cubes broken', r.kills], ['Best combo', 'x' + r.combo], ['Base left', r.base + ' / ' + r.baseMax], ['Gems earned', '+' + r.gems]], py = y + 160;
        const why = [r.newStars ? r.newStars + ' new star' + (r.newStars > 1 ? 's' : '') : '', r.gemCubes ? r.gemCubes + ' from gem cubes' : ''].filter(Boolean).join(', ');
        panel(g, 24, py, W - 48, rows.length * 40 + 16 + (why ? 22 : 0), 0.85);
        rows.forEach(([k, v], i) => { text(g, k, 44, py + 28 + i * 40, FONT(18, 700), '#c9d3e6'); text(g, String(v), W - 44, py + 28 + i * 40, FONT(19, 900), i === 4 ? '#c9b8ff' : '#ffffff', 'right'); });
        if (why) text(g, why, W - 44, py + 16 + rows.length * 40, FONT(14, 700), '#c9b8ff', 'right');
        if (r.unlocked) para(g, 'Unlocked: ' + r.unlocked, W / 2, py + 268, W - 50, FONT(17, 900), '#bff0a0', 'center', 22);
        const i = levelIndex(r.id), nx = !r.endless && CB.LEVELS[i + 1], can = r.won && nx && unlocked(i + 1), w = (W - 58) / 2, by = H - 206;
        button(g, 'next', 24, by, W - 48, 70, nx ? 'Next level ›' : 'All done!', { size: 24, fn: () => startMatch(nx.id), off: !can, primary: can });
        button(g, 'retry', 24, by + 80, W - 48, 54, 'Retry', { fn: () => startMatch(r.id), primary: !can });
        button(g, 'shopR', 24, by + 144, w, 50, 'Shop', { fn: go('shop') });
        button(g, 'levelsR', 34 + w, by + 144, w, 50, r.endless ? 'Menu' : 'Levels', { fn: go(r.endless ? 'menu' : 'levels') });
      }
      function campUp(g) {
        headUp(g, 'Campaign', 74); coinBadge(g, W / 2 - 84, 10);
        text(g, 'Treasury: ' + CB.Camp.treasury(camp).toFixed(1) + ' coins a second, also while away', W / 2, 106, FONT(14, 700), '#eef3fb', 'center');
        text(g, 'Best wave ' + camp.best, W / 2, 126, FONT(14, 700), '#eef3fb', 'center');
        button(g, 'siege', 14, 142, W - 28, 72, '⚔ Siege: wave ' + camp.wave, { primary: true, size: 24, sub: 'If the walls fall: back to wave ' + CB.Camp.checkpoint(camp.wave) + ', coins kept', fn: startCampaign });
        const tw = (W - 44) / 3;
        [['up', 'Upgrades'], ['balls', 'Balls'], ['tree', 'Skin tree']].forEach(([id, label], i) => button(g, 'ct' + id, 14 + i * (tw + 8), 224, tw, 46, label, { primary: campTab === id && id !== 'tree', size: 17, fn: () => { if (id === 'tree') { state = 'tree'; hover = null; } else campTab = id; } }));
        if (campTab === 'up') { const step = Math.min(76, (H - 76 - 282) / CB.CAMP.upOrder.length), ph = step - 6; CB.CAMP.upOrder.forEach((id, i) => {
          const U = CB.CAMP.up[id], lv = CB.Camp.level(camp, id), cost = CB.Camp.upCost(id, lv), y = 282 + i * step;
          panel(g, 14, y, W - 28, ph, 0.85);
          text(g, U.name, 28, y + ph / 2 - 11, FONT(17, 900), '#ffffff'); text(g, U.info + (id === 'helpers' ? ' (' + CB.Camp.helpers(camp) + '/' + CB.CAMP.helperSpots.length + ')' : ''), 28, y + ph / 2 + 13, FONT(13, 700), '#c9d3e6');
          text(g, 'Lv ' + lv + (lv >= U.max ? ' (max)' : ''), W - 150, y + ph / 2 - 11, FONT(14, 800), '#ffd23f', 'right');
          button(g, 'up' + id, W - 136, y + 7, 114, ph - 14, cost == null ? 'MAX' : cost + ' c', { off: cost == null || camp.coins < cost, fn: () => campBuy(() => CB.Camp.buyUp(camp, id)) });
        }); }
        if (campTab === 'balls') { const cw = (W - 38) / 2, step = Math.min(132, (H - 76 - 282) / Math.ceil(CB.CAMP.ballOrder.length / 2)), ph = step - 8; CB.CAMP.ballOrder.forEach((k, i) => {
          const B = CB.CAMP.balls[k], have = camp.balls.includes(k), x = 14 + (i % 2) * (cw + 10), y = 282 + Math.floor(i / 2) * step;
          panel(g, x, y, cw, ph, 0.85); ammoIcon(g, k, x + 36, y + ph * 0.32, 20);
          text(g, CB.AMMO[k].name, x + 68, y + ph * 0.32 - 10, FONT(17, 900), '#ffffff'); text(g, B.reload > 1 ? 'reload ×' + B.reload : 'quick reload', x + 68, y + ph * 0.32 + 12, FONT(13, 700), '#c9d3e6');
          button(g, 'ball' + k, x + 10, y + ph - 48, cw - 20, 40, have ? 'Owned' : B.cost + ' coins', { off: have || camp.coins < B.cost, fn: () => campBuy(() => CB.Camp.buyBall(camp, k)) });
        }); }
        footUp(g, ['campBack', '‹ Back', { fn: go('menu') }]);
      }
      // one branch at a time, so every look is big enough for a thumb
      function treeUp(g) {
        const T = CB.CAMP.tree, L = {}, kids = (p) => Object.keys(T).filter((k) => T[k].parent === p), tw = (W - 44) / 3, dy = Math.min(138, (H - 76 - 272) / 3.6);
        headUp(g, 'Skin tree', 74); coinBadge(g, W / 2 - 84, 10);
        para(g, 'Crests come from every 5th Campaign wave. Tap a look to buy it, or one you own to wear it.', W / 2, 106, W - 50, FONT(14, 700), '#eef3fb', 'center', 19);
        Object.entries(TREE_COLS).forEach(([slot, c], i) => button(g, 'tt' + slot, 14 + i * (tw + 8), 152, tw, 48, c.name, { size: 17, primary: treeSlot === slot, fn: () => { treeSlot = slot; hover = null; } }));
        const place = (id, x, d) => { L[id] = { x, y: 250 + d * dy }; const ch = kids(id); ch.forEach((c, i) => place(c, ch.length > 1 ? x + (i - (ch.length - 1) / 2) * W * 0.5 : x, d + 1)); };
        place(CB.CAMP.roots[treeSlot], W / 2, 0);
        for (const id of Object.keys(L)) if (T[id].parent) { const a = L[T[id].parent], b = L[id], own = camp.skins.includes(id); g.strokeStyle = own ? '#ffd23f' : 'rgba(255,255,255,.35)'; g.lineWidth = own ? 5 : 3; g.beginPath(); g.moveTo(a.x, a.y + 76); g.lineTo(b.x, b.y - 32); g.stroke(); }
        for (const id of Object.keys(L)) {
          const S = T[id], p = L[id], own = camp.skins.includes(id), wear = camp.eq[S.slot] === id, can = CB.Camp.canBuySkin(camp, id), open = own || !S.parent || camp.skins.includes(S.parent);
          g.globalAlpha = open ? 1 : 0.45;
          g.fillStyle = 'rgba(20,24,34,.85)'; g.beginPath(); g.arc(p.x, p.y, 32, 0, 6.283); g.fill();
          if (S.rainbow) for (let k = 0; k < 6; k++) { g.fillStyle = 'hsl(' + (k * 60 + t * 90) % 360 + ',85%,60%)'; g.beginPath(); g.moveTo(p.x, p.y); g.arc(p.x, p.y, 24, (k / 6) * 6.283, ((k + 1) / 6) * 6.283); g.fill(); }
          else { g.fillStyle = skinColor(S); if (S.pixel) g.fillRect(p.x - 16, p.y - 16, 32, 32); else { g.beginPath(); g.arc(p.x, p.y, 24, 0, 6.283); g.fill(); } if (S.dark && S.slot === 'cat') { g.fillStyle = S.dark; g.fillRect(p.x - 23, p.y + 4, 46, 9); } }
          g.lineWidth = wear ? 5 : 3; g.strokeStyle = wear ? '#ffd23f' : can ? '#7fd3ff' : own ? '#ffffff' : 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(p.x, p.y, 32, 0, 6.283); g.stroke();
          text(g, S.name, p.x, p.y + 46, FONT(16, 800), '#ffffff', 'center');
          text(g, wear ? 'Wearing' : own ? 'Owned · tap to wear' : '◆ ' + S.cost, p.x, p.y + 65, FONT(14, 800), wear ? '#ffd23f' : own ? '#c9d3e6' : can ? '#7fd3ff' : 'rgba(255,255,255,.6)', 'center');
          g.globalAlpha = 1;
          hits.push({ id: 'sk' + id, x: p.x - 60, y: p.y - 34, w: 120, h: 108, fn: () => { if (own) { CB.Camp.equip(camp, id); saveCamp(); applySkins(); ctx.audio.tone({ freq: 620, type: 'triangle', dur: 0.06, vol: 0.06 }); } else if (campBuy(() => CB.Camp.buySkin(camp, id)).ok) ctx.achieve('camp-skin'); } });
        }
        footUp(g, ['treeBack', '‹ Back', { fn: go('camp') }]);
      }
      function shopOverlayUp(g) {
        g.fillStyle = 'rgba(14,16,24,.7)'; g.fillRect(0, 0, W, H);
        const list = shopList(), row = 84, ph = 82 + list.length * row + 34, py = Math.max(10, (H - ph - 70) / 2);
        panel(g, 10, py, W - 20, ph, 0.94); g.lineWidth = 2; g.strokeStyle = 'rgba(255,210,63,.55)'; g.stroke();
        text(g, 'Ball shop', 26, py + 28, FONT(26, 900), '#ffffff'); text(g, 'The battle waits for you', 26, py + 56, FONT(14, 700), '#c9d3e6');
        if (m.campaign) coinBadge(g, W - 192, py + 14); else gemBadge(g, W - 144, py + 14);
        list.forEach((k, i) => {
          const A = CB.AMMO[k], y = py + 76 + i * row;
          rr(g, 20, y, W - 40, row - 6, 9); g.fillStyle = 'rgba(255,255,255,.06)'; g.fill();
          ammoIcon(g, k, 46, y + 26, 17);
          text(g, A.name + (m.campaign ? '' : '  ×' + CB.ammoLeft(m, k)), 74, y + 17, FONT(17, 900), '#ffffff');
          para(g, A.info || '', 74, y + 38, W - 250, FONT(12, 700), '#c9d3e6', 'left', 15);
          const bx = W - 164, own = m.campaign && camp.balls.includes(k);
          if (own) text(g, 'Owned', W - 96, y + 38, FONT(17, 900), '#bff0a0', 'center');
          else if (m.campaign) button(g, 'sb_' + k, bx, y + 14, 134, 50, 'Buy · ' + CB.CAMP.balls[k].cost, { fn: () => shopBuy(k), off: camp.coins < CB.CAMP.balls[k].cost, size: 16 });
          else if (onSale(k)) button(g, 'sb_' + k, bx, y + 14, 134, 50, '+' + CB.SHOP.ammo[k].pack + ' · ' + CB.SHOP.ammo[k].price, { fn: () => shopBuy(k), off: prog.gems < CB.SHOP.ammo[k].price });
          else para(g, 'Clear ' + CB.LEVELS[levelIndex(CB.SHOP.ammo[k].after)].name + ' first', W - 96, y + 28, 134, FONT(13, 800), 'rgba(255,255,255,.55)', 'center', 18);
        });
        text(g, m.campaign ? 'Balls are yours to keep, and never run out here' : 'Gems: from score, new stars and Endless waves', W / 2, py + ph - 18, FONT(13, 700), '#c9d3e6', 'center');
        button(g, 'shopClose', 10, py + ph + 10, W - 20, 56, 'Back to battle', { fn: closeShop, primary: true, size: 20 });
      }
      function hudUp(g) {
        // waves on top, then what you have (left) and the base (right)
        panel(g, 12, 8, W - 24, 52);
        const waves = m.endless ? null : [...new Set(m.level.waves.map((w2) => w2.at))], wave = waves ? Math.max(1, waves.filter((a) => a <= m.t).length) : Math.max(1, m.wave);
        text(g, 'Wave ' + wave + ' / ' + (waves ? waves.length : '∞'), 28, 25, FONT(17, 800), '#ffffff');
        text(g, m.endless && m.restT != null && m.wave ? 'Next wave soon…' : 'Cubes left: ' + CB.remaining(m), W - 28, 25, FONT(17, 800), '#ffffff', 'right');
        if (waves) waves.forEach((a, i) => { g.fillStyle = a <= m.t ? '#8f7cf0' : '#5d6070'; g.beginPath(); g.arc(waves.length > 1 ? 32 + (i * (W - 64)) / (waves.length - 1) : W / 2, 46, 6, 0, 6.283); g.fill(); });
        else text(g, m.campaign ? 'Best wave ' + camp.best + ' · next crest at wave ' + (camp.crestWave + CB.CAMP.crestEvery) : prog.endless.wave ? 'Best: wave ' + prog.endless.wave : 'Hold out as long as you can', W / 2, 46, FONT(13, 700), '#c9d3e6', 'center');
        panel(g, 12, 66, 150, 50);
        text(g, m.campaign ? 'COINS' : 'SCORE', 24, 80, FONT(12, 800), '#c9d3e6'); text(g, String(m.campaign ? camp.coins : m.score), 24, 101, FONT(22, 900), '#ffd23f');
        if (m.combo > 1) text(g, 'x' + m.combo + ' combo', 20, 134, FONT(20, 900), '#ffd23f');
        const bw = W - 24 - 158, x0 = 170, k = m.baseHp / m.baseMax;
        panel(g, x0, 66, bw, 50); text(g, 'BASE', x0 + 12, 80, FONT(12, 800), '#c9d3e6'); text(g, m.baseHp + ' / ' + m.baseMax, x0 + bw - 12, 80, FONT(14, 900), '#ffffff', 'right');
        rr(g, x0 + 12, 92, bw - 24, 16, 8); g.fillStyle = '#2d3a22'; g.fill();
        rr(g, x0 + 12, 92, Math.max(16, (bw - 24) * k), 16, 8); g.fillStyle = k > 0.5 ? '#5cbf3a' : k > 0.25 ? '#e0a910' : '#e24b4a'; g.fill();
        // the balls, right under your thumb
        const BL = barList(), n = Math.max(6, BL.length), cw = (W - 24) / n, y = H - 88;
        panel(g, 6, y - 6, W - 12, 88);
        BL.forEach((b, i) => {
          const x = 14 + i * cw, w = cw - 5, on = b === sel, left = CB.ammoLeft(m, b), none = left <= 0;
          rr(g, x, y, w, 76, 9); g.fillStyle = on ? 'rgba(255,210,63,.22)' : 'rgba(255,255,255,.07)'; g.fill();
          if (on) { g.lineWidth = 3; g.strokeStyle = '#ffd23f'; g.stroke(); }
          g.globalAlpha = none ? 0.35 : 1; ammoIcon(g, b, x + w / 2, y + 30, 20); g.globalAlpha = 1;
          text(g, left === Infinity ? '∞' : none && canShop(b) ? 'BUY' : '×' + left, x + w / 2, y + 63, FONT(16, 900), none ? 'rgba(255,255,255,.6)' : '#ffffff', 'center');
          hits.push({ id: 'ammo' + i, x, y, w, h: 76, fn: () => (none && canShop(b) ? openShop() : pick(b)), tip: CB.AMMO[b].name });
        });
        // turn left, shop, fast, turn right
        const by = y - 62, mid = W - 24 - 2 * 80 - 24, sw = Math.round(mid * 0.55);
        button(g, 'turnL', 12, by, 80, 50, '◀', { size: 26, fn: () => {} }); button(g, 'turnR', W - 92, by, 80, 50, '▶', { size: 26, fn: () => {} });
        button(g, 'hudShop', 100, by, sw, 50, '🛒 Shop', { fn: openShop }); button(g, 'hudFast', 108 + sw, by, mid - sw, 50, fast ? 'x' + CB.FAST : 'x1', { fn: toggleFast, size: 20, primary: fast });
        // what the ball you tapped does, for a moment
        const h = hover && /^ammo/.test(hover.id) ? hover.id : null; if (h !== tipId) { tipId = h; tipT = t; }
        if (h && t - tipT < 2.5 && !toast && BL[+h.slice(4)]) { const A = CB.AMMO[BL[+h.slice(4)]], f = FONT(14, 700), L = wrapped(g, A.info || '', W - 60, f), ph = 32 + L.length * 18; panel(g, 14, by - 34 - ph, W - 28, ph, 0.92); text(g, A.name, W / 2, by - 34 - ph + 16, FONT(17, 900), '#ffffff', 'center'); L.forEach((l, i) => text(g, l, W / 2, by - 34 - ph + 38 + i * 18, f, '#c9d3e6', 'center')); }
      }

      /* ================= host hooks ================= */
      function onResize() {
        const w = +ctx.width, h = +ctx.height;
        if (w > 0 && h > 0 && (w !== W || h !== H)) { W = w; H = h; pull = null; charge = null; hover = null; hits = []; }
        if (!three) return;
        const c = three.renderer.domElement;
        three.renderer.setSize(c.width, c.height, false);
        three.camera.fov = isUp() ? UPCAM.fov : 58; three.camera.aspect = c.width / c.height; three.camera.updateProjectionMatrix();
      }
      const inMatch = () => state === 'play';
      function back() { shopOpen = false; if (m && m.campaign && !ended) { endCampaign(false); disposeMatch(); m = null; pull = null; charge = null; return; } state = m && m.campaign ? 'camp' : m && m.endless ? 'menu' : 'levels'; ended = false; pull = null; charge = null; disposeMatch(); m = null; }
      function destroy() {
        state = 'gone'; W = 960; H = 540;
        ctx.audio.music.stop();
        if (!three) return;
        disposeMatch();
        for (const d of three.disposables) d.dispose();
        three.renderer.dispose(); three.renderer.forceContextLoss();
        three = null;
      }
      CB.debug = { camp: () => camp, openCamp: () => openCamp(), startCampaign: () => startCampaign(), helpers: () => helpers, get campTab() { return campTab; }, set campTab(v) { campTab = v; }, anim: () => ({ fireT: three && three.fireT, arm: three && three.armA, rope: three && three.cable.visible, winch: three && three.winchA }), aimAt: (x, z) => aimAt(x, z), powerFor: (d, k) => powerFor(d, k), flyPath: (k, y, p) => flyPath(k, y, p), currentAim: () => currentAim(), perf: () => perf, threat: () => threat, callout: () => callout, track: () => (track === BATTLE_TRACK ? 'battle' : track === MENU_TRACK ? 'menu' : null), dropShadows: () => dropShadows(), get match() { return m; }, get state() { return state; }, set state(v) { state = v; }, get prog() { return prog; }, get results() { return results; }, start: (id) => startMatch(id), get yaw() { return yaw; }, set yaw(v) { yaw = v; }, fire: (aimYaw, power, kind) => fire({ aimYaw, power, kind }), pick: (k) => pick(k), get sel() { return sel; }, get three() { return three; }, get shopOpen() { return shopOpen; }, openShop: () => openShop(), closeShop: () => closeShop(), shopBuy: (k) => shopBuy(k), get fast() { return fast; }, toggleFast: () => toggleFast() };
      // Dev Mode tools (K3-L): shown in the pause menu when Dev Mode is on. Each returns a message.
      function devTools() {
        const out = [];
        if (state === 'play' && m && !ended && !m.over) {
          const clear = () => { m.spawns.length = 0; m.later.length = 0; if (m.gemSpawns) m.gemSpawns.length = 0; for (const c of m.cubes) { c.alive = false; m.world.removeBody(c.body); } m.cubes.length = 0; };
          if (m.endless) out.push({ label: 'Skip to the next wave', fn: () => { clear(); return 'Wave cleared'; } });
          else out.push({ label: 'Win this level', info: 'every cube is gone', fn: () => { clear(); return 'Level cleared!'; } });
          out.push({ label: '+10 of every special ammo', fn: () => { for (const k of AMMO_KINDS) m.ammo[k] = (m.ammo[k] | 0) + 10; return '+10 of every ammo'; } });
          out.push({ label: 'Full Base HP', fn: () => { m.baseHp = m.baseMax; return 'Base repaired'; } });
          if (!m.campaign) out.push({ label: 'Send out a Gem cube', info: 'K6-T', fn: () => { const c = CB._spawnCube(m, 'gem', 'main'); c.gems = CB.gemsFor(Math.max(0, levelIndex(m.level.id))); return 'A Gem cube rolls out'; } });
        } else out.push({ label: '+10 of every special ammo', fn: () => { for (const k of AMMO_KINDS) prog.ammo[k] = (prog.ammo[k] | 0) + 10; saveProg(); return '+10 of every ammo'; } });
        out.push({ label: '+1000 gems', fn: () => { prog.gems += 1000; saveProg(); return '+1000 gems'; } });
        out.push({ label: 'Campaign: +10000 coins', fn: () => { CB.Camp.earn(camp, 10000); saveCamp(); return '+10000 coins'; } });
        out.push({ label: 'Campaign: +5 crests', fn: () => { camp.crests += 5; saveCamp(); return '+5 crests'; } });
        out.push({ label: 'Unlock every level and shop item', fn: () => { for (const L of CB.LEVELS) prog.cleared[L.id] = true; saveProg(); return 'Every level and shop item unlocked'; } });
        return out;
      }
      // (K5-M) the d-pad jumps in the menus and the ball shop; the wheel lists the balls on the bar (or, in the shop, for sale)
      const padSpots = () => (state === 'loading' ? null : state !== 'play' ? hits : shopOpen ? hits.filter((h) => /^(sb_|shopClose)/.test(h.id)) : null);
      const padItems = (b) => ((b === 4 || b === 8) && m ? { title: shopOpen ? 'Buy' : 'Ball', items: (shopOpen ? shopList() : barList()).slice(0, 6).map((k, i) => ['ammo' + (i + 1), CB.AMMO[k].name]) } : null);
      // An interrupted pull or charge must not fire on the next update.
      function cancelShot() { pull = null; charge = null; }
      return { dev: devTools, update, render, onResize, inMatch, back, tallNow: () => slimW(854, 480), tallRows: () => -1, padSpots, padItems, destroy,
        touchCancel(code) { if (!code || code === '@pull') cancelShot(); }, onPause: cancelShot };
    },
  });
})();
