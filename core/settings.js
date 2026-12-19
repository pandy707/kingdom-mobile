/* Settings: defaults, allowed options and sanitizing. No DOM here (the self-test loads this in Node). */
(function (KP) {
  'use strict';

  const DEFAULTS = {
    video: {
      fpsCap: 60,          // 0 = screen max
      showFps: false,
      brightness: 100,     // 50..150 %
      quality: 'high',     // low | medium | high
      reduceMotion: false,
      colorblind: 'off',   // off | protanopia | deuteranopia | tritanopia
    },
    audio: {
      master: 80,
      music: 50,
      sfx: 80,
      muted: false,
      subtitles: 'all',    // off | all | perGame
      subtitleGames: {},   // gameId -> true/false (used when subtitles = perGame)
      soundCaptions: false,
      subtitleSize: 'medium',
      subtitleBackground: true,
    },
    controls: {
      bindings: {},        // global overrides only: action -> [code, code]
      gameBindings: {},    // gameId -> action -> [code, code]
      mouseSensitivity: 100,
      invertY: false,
      padOn: true,         // controller (K5-J): on, cursor speed (%), dead zone (%)
      padSpeed: 100,
      padDead: 20,
      padNames: 'auto',    // (K5-N) what to call its buttons: auto | xbox | playstation
      // (K5-P) the cursor: what turns Cursor mode on, how it speeds up, if it slows over buttons, and how it looks
      padCursorBtn: 'both', // both (L3 + R3) | r3 | l3 | view | off
      padAccel: 50,
      padSticky: true,
      padHints: true,      // (K6-G) the bar of button pictures along the bottom
      cross: 'ring',
      crossSize: 100,
      crossColor: 'white',
      crossOutline: true,
      crossMouse: 'off',    // use it for the mouse too: off | game | all
      padSwap: false,      // (K5-Q) swap the two sticks
      padStyle: {},        // (K5-Q) gameId -> the controller style picked (none = normal)
      padMap: {},          // (K5-N) gameId -> [the real button each of the 16 is on]
    },
    interface: {
      theme: 'kingdom',
      background: 'theme',   // the moving menu background: 'theme' = the one that goes with the theme (K2-D)
      uiScale: 100,
      buttonSounds: true,
      menuMusic: true,
    },
    // Quality-of-life options that every game can follow.
    gameplay: {
      hudOpacity: 100,       // 40..100 %
      tooltips: true,
      hints: true,           // short how-to lines at the start of a game
      minimap: true,
      homeLine: true,        // Claimfield: dotted line to your nearest land while your rope is out
      buildZones: true,      // Claimfield: red tint where you can't build while placing
      cameraFollow: 'smooth',// smooth | snappy
      claimfieldHud: 'modern', // Claimfield HUD look: modern | classic (the look before K1-X)
      bannerWarLook: 'pixel',  // Banner War menus and HUD: pixel | classic (the look before K2-B)
      // Claimfield HUD pieces you can switch off (K2-F)
      cfGlow: true,           // buy / build buttons you can use now glow green
      cfRace: true,           // the land race bar under the timer (Modern look)
      cfArrows: true,         // red arrows at the screen edge for enemies on your land
      cfTimers: true,         // power-up timers
      cfTrainBars: true,      // training bars over Barracks and the keep
      cfCoinPops: true,       // little gold pops over working Factories
      cfDock: 'left',         // where the Modern look's build/army bar sits: left | center
      cfHudScale: 100,        // (K4-Z) how big Claimfield's in-match HUD is drawn, in percent
      psPlay: 'together',     // Putt Soccer (K2-M): together = both sides aim at once and fly together | turns = take turns
      llBorder: 'full',       // Lightline (K3-V, was the K3-P Edge help): timed = the edge is safe for the first seconds of a round | full = always safe | off = it crashes you
      bsHelpers: false,       // Brickslide (K3-V): helpers (Hammer, Swap, Hourglass) in the levels
      bsEndlessHelpers: true, // Brickslide (K3-V): helpers in Endless
      cbControl: 'point',     // Catabolt (K3-E): point = click where it should land | pull = pull back and let go | charge = hold to charge, let go
      cbEdge: false,          // Catabolt: the view also turns when the mouse touches the left / right edge
      cbAim: 'slingshot',     // Catabolt (K3-D): pull style only: slingshot = pull right to aim left | direct = pull right to aim right
      cbLook: 100,            // Catabolt: how fast A / D and right-drag turn the view, 25..300 %
      cbArc: true,            // Catabolt: the dotted aim arc and landing ring
      cbShake: true,          // Catabolt: the screen shakes on shots, breaks and blasts
      cbCam: 'back',          // Catabolt (K3-Q): back = see the whole catapult | close = the old, closer view
      pauseOnBlur: true,     // pause when you click outside the game window
      confirmQuit: true,     // ask before "Quit to menu"
    },
    // (K11-E) phone and tablet: the on-screen stick and buttons (core/touch.js)
    touch: {
      mode: 'auto',          // auto = on when the screen is touched | on | off
      size: 100,             // how big the stick and buttons are, 60..160 %
      opacity: 60,           // 20..100 %
      stick: 'float',        // float = the stick starts where your thumb lands (left side) | fixed = it stays put
      leftHanded: false,     // stick on the right, buttons on the left
      haptics: true,         // a little buzz on a button press (Android)
      labels: true,          // names on the buttons
      fullscreen: true,      // go full screen when a game starts (Android)
      keepAwake: true,       // the screen stays on while you play
      rotateHint: true,      // ask to turn the phone sideways in a game
      alternate: {},         // gameId -> use the second set of touch controls
      slide: {},             // gameId -> slide between buttons (default true) or hold the first one
      tap: {},               // gameId -> 'click' (a finger is the mouse held down) | 'aim' (a drag only aims, a quick tap clicks)
      layouts: {},           // gameId -> element -> [x, y, scale, hidden]: x and y 0..1000 of the screen, scale 50..200 %
      buttons: {},           // gameId -> [action ids on the HUD]
    },
  };

  const OPTIONS = {
    fpsCap: [30, 60, 120, 144, 0],
    quality: ['low', 'medium', 'high'],
    colorblind: ['off', 'protanopia', 'deuteranopia', 'tritanopia'],
    subtitles: ['off', 'all', 'perGame'],
    padNames: ['auto', 'xbox', 'playstation'],
    padCursorBtn: ['both', 'r3', 'l3', 'view', 'off'],
    cross: ['ring', 'cross', 'dot', 'target', 'arrow'],
    crossColor: ['white', 'yellow', 'red', 'green', 'cyan', 'pink', 'black'],
    crossMouse: ['off', 'game', 'all'],
    subtitleSize: ['small', 'medium', 'large'],
    theme: ['kingdom', 'pixel', 'neon', 'clean', 'night', 'dark', 'space', 'forest', 'ocean', 'sunset', 'candy',
      'map', 'volcano', 'sakura', 'arctic', 'desert', 'circuit', 'amethyst', 'blueprint', 'jungle', 'cafe', // (K3-W: ten more)
      'haunted', 'reef', 'library', 'storm', 'sky', 'harvest', 'lantern', // (K4-K: seven more)
      'origami', 'toybox', 'glass', 'hoard', 'prism', 'void', // (K4-V: six that only come from loot boxes)
      'breeze', 'railway', 'vinyl', 'pond', 'orrery', 'beacon', 'carnival', 'glow', 'chalk', 'clockwork', 'phoenix', 'dyehouse', 'popup', 'dig', 'drake', // (K6-B: fifteen more)
      'meadow', 'tulip', 'airmail', 'balloon', 'alpine', 'savanna', 'skyline', 'sonar', 'domino', 'pinball', 'fungi', 'bakery', 'launch', 'atlas', 'kaleido', // (K6-Q: fifteen more)
      'teahouse', 'snowglobe', 'onsen', 'firework', 'owl', 'lightcycle', 'warcamp', 'stadium', 'topiary', 'siege', 'hive', 'hourglass', 'muster', 'brickwork', 'survey', // (K6-X: fifteen more)
      'drizzle', 'rink', 'bazaar', 'whale', 'inkwell', 'loom', 'emberglow', 'jewels', 'admiralty', 'trophy', 'parade', 'sunken', 'candle', 'arena', 'tailor'], // (K6-Y: the other fifteen)
    background: ['theme', 'embers', 'pixels', 'grid', 'bubbles', 'stars', 'starfield', 'aurora', 'rain', 'snow', 'fireflies', 'waves', 'leaves', 'none',
      'inktrails', 'lava', 'petals', 'frost', 'dunes', 'traces', 'gems', 'gears', 'vines', 'steam', // (K3-W: ten more)
      'wisps', 'fish', 'pages', 'lightning', 'clouds', 'wheat', 'lanterns', // (K4-K: seven more)
      'boats', 'blocks', 'mosaic', 'coins', 'spectrum', 'rifts', // (K4-V: six that only come from loot boxes)
      'kites', 'train', 'records', 'koi', 'orrery', 'lighthouse', 'ferris', 'jelly', 'chalk', 'clock', 'phoenix', 'dyes', 'popup', 'strata', 'drake', // (K6-B: fifteen more)
      'butterflies', 'windmills', 'planes', 'balloons', 'cablecar', 'acacia', 'skyline', 'sonar', 'dominoes', 'pinball', 'mushrooms', 'oven', 'rocket', 'constellations', 'kaleido', // (K6-Q: fifteen more)
      'teacups', 'globe', 'springs', 'fireworks', 'owls', 'lighttrails', 'pennants', 'floodlights', 'hedges', 'catapults', 'bees', 'sandfall', 'volley', 'bricks', 'ropes', // (K6-X: fifteen more)
      'droplets', 'skaters', 'stalls', 'skywhale', 'quills', 'weave', 'wyrmtrail', 'vault', 'fleet', 'trophies', 'confetti', 'chests', 'candles', 'colosseum', 'threads'], // (K6-Y: the other fifteen)
    cameraFollow: ['smooth', 'snappy'],
    claimfieldHud: ['modern', 'classic'],
    bannerWarLook: ['pixel', 'classic'],
    cfDock: ['left', 'center'],
    psPlay: ['together', 'turns'],
    cbAim: ['slingshot', 'direct'],
    cbControl: ['point', 'pull', 'charge'],
    cbCam: ['back', 'close'],
    llBorder: ['timed', 'full', 'off'],
    touchMode: ['auto', 'on', 'off'],
    touchStick: ['float', 'fixed'],
    touchTap: ['click', 'aim'],
  };

  // Shared actions every game can use. Games can add their own (see games/_TEMPLATE.js).
  const ACTIONS = [
    { id: 'up', label: 'Move up', keys: ['KeyW', 'ArrowUp'] },
    { id: 'down', label: 'Move down', keys: ['KeyS', 'ArrowDown'] },
    { id: 'left', label: 'Move left', keys: ['KeyA', 'ArrowLeft'] },
    { id: 'right', label: 'Move right', keys: ['KeyD', 'ArrowRight'] },
    { id: 'jump', label: 'Jump', keys: ['Space', null] },
    { id: 'action', label: 'Primary action', keys: ['Mouse0', 'KeyJ'] },
    { id: 'action2', label: 'Secondary action', keys: ['Mouse2', 'KeyK'] },
    { id: 'interact', label: 'Interact', keys: ['KeyE', null] },
    { id: 'pause', label: 'Pause', keys: ['KeyP', null] },
  ];
  // (K5-Z) keys of the hub itself: rebindable under "All games", never active in a game
  const HUB_ACTIONS = [
    { id: 'showBg', label: 'Hub: show the background', keys: ['KeyO', null] },
    { id: 'fav', label: 'Hub: favourite the game you are on (or pointing at)', keys: ['KeyF', null] }, // (K6-S)
  ];

  const CODE_RE = /^[A-Za-z][A-Za-z0-9]{0,31}$/;

  function num(v, lo, hi, def, step) {
    v = Number(v);
    if (!Number.isFinite(v)) return def;
    v = Math.min(hi, Math.max(lo, v));
    return step ? Math.round(v / step) * step : v;
  }
  const bool = (v, def) => (typeof v === 'boolean' ? v : def);
  const pick = (v, list, def) => (list.includes(v) ? v : def);
  const sect = (o) => (KP.isObj(o) ? o : {});

  function keyPair(v) {
    if (!Array.isArray(v)) return null;
    return [0, 1].map((i) => (typeof v[i] === 'string' && CODE_RE.test(v[i]) ? v[i] : null));
  }

  function bindMap(m, allowed) {
    const out = {};
    if (!KP.isObj(m)) return out;
    for (const k of Object.keys(m)) {
      if (!KP.ID_RE.test(k)) continue;
      if (allowed && !allowed.includes(k)) continue;
      const p = keyPair(m[k]);
      if (p) out[k] = p;
    }
    return out;
  }

  function sanitizeSettings(raw) {
    const r = sect(raw);
    const v = sect(r.video), a = sect(r.audio), c = sect(r.controls), i = sect(r.interface), gp = sect(r.gameplay);
    const D = DEFAULTS;
    // (K11-E) the phone HUD: per game, where each piece is and which buttons are on it
    const t = sect(r.touch), tTap = {}, tLay = {}, tBtn = {};
    const touchFlags = (map) => Object.fromEntries(Object.entries(sect(map)).filter(([id, flag]) => KP.ID_RE.test(id) && typeof flag === 'boolean'));
    for (const g of Object.keys(sect(t.tap))) if (KP.ID_RE.test(g) && OPTIONS.touchTap.includes(t.tap[g])) tTap[g] = t.tap[g];
    for (const g of Object.keys(sect(t.layouts))) {
      if (!KP.ID_RE.test(g)) continue;
      const m = sect(t.layouts[g]), o = {};
      for (const k of Object.keys(m)) {
        const v = m[k];
        if (/^[a-z0-9:_-]{1,60}$/i.test(k) && Array.isArray(v) && v.length === 4) o[k] = [num(v[0], 0, 1000, 500, 1), num(v[1], 0, 1000, 500, 1), num(v[2], 50, 200, 100, 5), v[3] ? 1 : 0];
      }
      if (Object.keys(o).length) tLay[g] = o;
    }
    for (const g of Object.keys(sect(t.buttons))) {
      const l = t.buttons[g];
      if (KP.ID_RE.test(g) && Array.isArray(l)) tBtn[g] = [...new Set(l.filter((x) => typeof x === 'string' && /^[a-z0-9:_-]{1,60}$/i.test(x)))].slice(0, g.startsWith('tall-') ? 24 : 16);
    }

    const subtitleGames = {};
    for (const k of Object.keys(sect(a.subtitleGames))) {
      if (KP.ID_RE.test(k) && typeof a.subtitleGames[k] === 'boolean') subtitleGames[k] = a.subtitleGames[k];
    }
    // (K5-N) a game's swapped controller buttons: every button exactly once, and Start (9) where it is
    const padStyle = {};
    for (const g of Object.keys(sect(c.padStyle))) if (KP.ID_RE.test(g) && typeof c.padStyle[g] === 'string' && KP.ID_RE.test(c.padStyle[g])) padStyle[g] = c.padStyle[g];
    const padMap = {};
    for (const g of Object.keys(sect(c.padMap))) {
      const l = c.padMap[g];
      if (KP.ID_RE.test(g) && Array.isArray(l) && l.length === 16 && l[9] === 9 && l.every((b) => Number.isInteger(b) && b >= 0 && b < 16) && new Set(l).size === 16 && l.some((b, k) => b !== k)) padMap[g] = l.slice();
    }
    const gameBindings = {};
    for (const g of Object.keys(sect(c.gameBindings))) {
      if (!KP.ID_RE.test(g)) continue;
      const bm = bindMap(c.gameBindings[g]);
      if (Object.keys(bm).length) gameBindings[g] = bm;
    }

    return {
      video: {
        fpsCap: pick(Number(v.fpsCap), OPTIONS.fpsCap, D.video.fpsCap),
        showFps: bool(v.showFps, D.video.showFps),
        brightness: num(v.brightness, 50, 150, D.video.brightness, 5),
        quality: pick(v.quality, OPTIONS.quality, D.video.quality),
        reduceMotion: bool(v.reduceMotion, D.video.reduceMotion),
        colorblind: pick(v.colorblind, OPTIONS.colorblind, D.video.colorblind),
      },
      audio: {
        master: num(a.master, 0, 100, D.audio.master, 1),
        music: num(a.music, 0, 100, D.audio.music, 1),
        sfx: num(a.sfx, 0, 100, D.audio.sfx, 1),
        muted: bool(a.muted, D.audio.muted),
        subtitles: pick(a.subtitles, OPTIONS.subtitles, D.audio.subtitles),
        subtitleGames,
        soundCaptions: bool(a.soundCaptions, D.audio.soundCaptions),
        subtitleSize: pick(a.subtitleSize, OPTIONS.subtitleSize, D.audio.subtitleSize),
        subtitleBackground: bool(a.subtitleBackground, D.audio.subtitleBackground),
      },
      controls: {
        bindings: bindMap(c.bindings, ACTIONS.concat(HUB_ACTIONS).map((x) => x.id)),
        gameBindings,
        mouseSensitivity: num(c.mouseSensitivity, 25, 300, D.controls.mouseSensitivity, 5),
        invertY: bool(c.invertY, D.controls.invertY),
        padOn: bool(c.padOn, D.controls.padOn),
        padSpeed: num(c.padSpeed, 40, 250, D.controls.padSpeed, 10),
        padDead: num(c.padDead, 5, 50, D.controls.padDead, 5),
        padCursorBtn: pick(c.padCursorBtn, OPTIONS.padCursorBtn, D.controls.padCursorBtn),
        padAccel: num(c.padAccel, 0, 100, D.controls.padAccel, 5),
        padSticky: bool(c.padSticky, D.controls.padSticky),
        padHints: bool(c.padHints, D.controls.padHints),
        cross: pick(c.cross, OPTIONS.cross, D.controls.cross),
        crossSize: num(c.crossSize, 50, 200, D.controls.crossSize, 10),
        crossColor: pick(c.crossColor, OPTIONS.crossColor, D.controls.crossColor),
        crossOutline: bool(c.crossOutline, D.controls.crossOutline),
        crossMouse: pick(c.crossMouse, OPTIONS.crossMouse, D.controls.crossMouse),
        padNames: pick(c.padNames, OPTIONS.padNames, D.controls.padNames),
        padMap,
        padSwap: bool(c.padSwap, D.controls.padSwap),
        padStyle,
      },
      interface: {
        theme: pick(i.theme, OPTIONS.theme, D.interface.theme),
        background: pick(i.background, OPTIONS.background, D.interface.background),
        uiScale: num(i.uiScale, 40, 150, D.interface.uiScale, 5), // (K11-H/I: down to 40 for a pinched-out phone)
        buttonSounds: bool(i.buttonSounds, D.interface.buttonSounds),
        menuMusic: bool(i.menuMusic, D.interface.menuMusic),
      },
      // Older saves have no "gameplay" section: they simply get these defaults.
      gameplay: {
        hudOpacity: num(gp.hudOpacity, 40, 100, D.gameplay.hudOpacity, 5),
        tooltips: bool(gp.tooltips, D.gameplay.tooltips),
        hints: bool(gp.hints, D.gameplay.hints),
        minimap: bool(gp.minimap, D.gameplay.minimap),
        homeLine: bool(gp.homeLine, D.gameplay.homeLine),
        buildZones: bool(gp.buildZones, D.gameplay.buildZones),
        cameraFollow: pick(gp.cameraFollow, OPTIONS.cameraFollow, D.gameplay.cameraFollow),
        claimfieldHud: pick(gp.claimfieldHud, OPTIONS.claimfieldHud, D.gameplay.claimfieldHud),
        bannerWarLook: pick(gp.bannerWarLook, OPTIONS.bannerWarLook, D.gameplay.bannerWarLook),
        cfGlow: bool(gp.cfGlow, D.gameplay.cfGlow), cfRace: bool(gp.cfRace, D.gameplay.cfRace), cfArrows: bool(gp.cfArrows, D.gameplay.cfArrows),
        cfTimers: bool(gp.cfTimers, D.gameplay.cfTimers), cfTrainBars: bool(gp.cfTrainBars, D.gameplay.cfTrainBars), cfCoinPops: bool(gp.cfCoinPops, D.gameplay.cfCoinPops),
        cfDock: pick(gp.cfDock, OPTIONS.cfDock, D.gameplay.cfDock),
        cfHudScale: num(gp.cfHudScale, 70, 115, D.gameplay.cfHudScale, 5), // (K4-Z)
        psPlay: pick(gp.psPlay, OPTIONS.psPlay, D.gameplay.psPlay),
        // (K3-V) the old Edge help switch: off became the "no protection" border
        llBorder: pick(gp.llBorder, OPTIONS.llBorder, gp.llEdge === false ? 'off' : D.gameplay.llBorder),
        bsHelpers: bool(gp.bsHelpers, D.gameplay.bsHelpers), bsEndlessHelpers: bool(gp.bsEndlessHelpers, D.gameplay.bsEndlessHelpers),
        cbControl: pick(gp.cbControl, OPTIONS.cbControl, D.gameplay.cbControl), cbEdge: bool(gp.cbEdge, D.gameplay.cbEdge),
        cbAim: pick(gp.cbAim, OPTIONS.cbAim, D.gameplay.cbAim), cbLook: num(gp.cbLook, 25, 300, D.gameplay.cbLook, 5),
        cbArc: bool(gp.cbArc, D.gameplay.cbArc), cbShake: bool(gp.cbShake, D.gameplay.cbShake), cbCam: pick(gp.cbCam, OPTIONS.cbCam, D.gameplay.cbCam),
        pauseOnBlur: bool(gp.pauseOnBlur, D.gameplay.pauseOnBlur),
        confirmQuit: bool(gp.confirmQuit, D.gameplay.confirmQuit),
      },
      touch: {
        mode: pick(t.mode, OPTIONS.touchMode, D.touch.mode),
        size: num(t.size, 60, 160, D.touch.size, 5),
        opacity: num(t.opacity, 20, 100, D.touch.opacity, 5),
        stick: pick(t.stick, OPTIONS.touchStick, D.touch.stick),
        leftHanded: bool(t.leftHanded, D.touch.leftHanded),
        haptics: bool(t.haptics, D.touch.haptics),
        labels: bool(t.labels, D.touch.labels),
        fullscreen: bool(t.fullscreen, D.touch.fullscreen),
        keepAwake: bool(t.keepAwake, D.touch.keepAwake),
        rotateHint: bool(t.rotateHint, D.touch.rotateHint),
        alternate: touchFlags(t.alternate), slide: touchFlags(t.slide),
        tap: tTap, layouts: tLay, buttons: tBtn,
      },
    };
  }

  // (K4-Z) Claimfield's HUD size: the sizes offered (percent). The top is 115: the build bar is 792 px of the 960 the
  // game is drawn at, so nothing bigger fits (and at 115 the minimap moves up above the bar). PROVISIONAL.
  KP.CF_HUD_SIZES = [{ value: 70, label: 'Tiny' }, { value: 85, label: 'Small' }, { value: 100, label: 'Normal' }, { value: 115, label: 'Large' }];
  // (K4-X) UI size: the sizes offered as buttons (percent). Any step of 5 from 80 to 150 can still be set with - and +.
  KP.UI_SIZES = [{ value: 85, label: 'Small' }, { value: 100, label: 'Normal' }, { value: 115, label: 'Large' }, { value: 130, label: 'Larger' }, { value: 150, label: 'Huge' }];
  KP.UI_SIZE = { min: 40, max: 150, step: 5 };
  KP.SETTINGS_DEFAULTS = DEFAULTS;
  KP.SETTINGS_OPTIONS = OPTIONS;

  // Menu looks (K2-D). Themes set the colours; backgrounds are the moving picture behind the menu; a pack sets both.
  KP.THEMES = [
    { id: 'kingdom', name: 'Kingdom', text: 'Castle stone and old paper', bg: 'embers' },
    { id: 'pixel', name: 'Pixel Art', text: 'Chunky retro pixels', bg: 'pixels' },
    { id: 'neon', name: 'Neon Arcade', text: 'Glowing arcade at night', bg: 'grid' },
    { id: 'clean', name: 'Clean', text: 'Simple, bright and modern', bg: 'bubbles' },
    { id: 'night', name: 'Night', text: 'Dark and calm, easy on the eyes', bg: 'stars' },
    { id: 'dark', name: 'Dark', text: 'True black, sharp and bold', bg: 'fireflies' },
    { id: 'space', name: 'Space', text: 'Deep space and starlight', bg: 'starfield' },
    { id: 'forest', name: 'Forest', text: 'Moss, bark and falling leaves', bg: 'leaves' },
    { id: 'ocean', name: 'Ocean', text: 'Deep blue water and foam', bg: 'waves' },
    { id: 'sunset', name: 'Sunset', text: 'Warm orange, pink and gold', bg: 'aurora' },
    { id: 'candy', name: 'Candy', text: 'Soft pastel pink and mint', bg: 'bubbles' },
    // K3-W
    { id: 'map', name: 'Cartographer', text: 'An old explorer\u2019s map in brown ink', bg: 'inktrails' },
    { id: 'volcano', name: 'Volcano', text: 'Black rock with lava in the cracks', bg: 'lava' },
    { id: 'sakura', name: 'Sakura', text: 'Paper screens and cherry blossom', bg: 'petals' },
    { id: 'arctic', name: 'Arctic', text: 'Blue ice under a cold clear sky', bg: 'frost' },
    { id: 'desert', name: 'Desert', text: 'Warm sand, clay and turquoise', bg: 'dunes' },
    { id: 'circuit', name: 'Circuit', text: 'A green board with copper traces', bg: 'traces' },
    { id: 'amethyst', name: 'Amethyst', text: 'A cave of purple crystal', bg: 'gems' },
    { id: 'blueprint', name: 'Blueprint', text: 'Blue paper on a drafting table', bg: 'gears' },
    { id: 'jungle', name: 'Jungle', text: 'Deep leaves, old gold and temple stone', bg: 'vines' },
    { id: 'cafe', name: 'Cafe', text: 'Cream, warm wood and fresh coffee', bg: 'steam' },
    // K4-K
    { id: 'haunted', name: 'Haunted', text: 'Cold candlelight in an old dark house', bg: 'wisps' },
    { id: 'reef', name: 'Reef', text: 'Turquoise water and bright coral', bg: 'fish' },
    { id: 'library', name: 'Library', text: 'Green leather, brass and old paper', bg: 'pages' },
    { id: 'storm', name: 'Storm', text: 'Slate clouds and rain on the glass', bg: 'lightning' },
    { id: 'sky', name: 'Sky', text: 'White clouds high over the world', bg: 'clouds' },
    { id: 'harvest', name: 'Harvest', text: 'Golden wheat and a red barn', bg: 'wheat' },
    { id: 'lantern', name: 'Lantern', text: 'Deep night with red and gold lights', bg: 'lanterns' },
    // K4-V (loot boxes only)
    { id: 'origami', name: 'Origami', text: 'Folded paper in soft colours', bg: 'boats' },
    { id: 'toybox', name: 'Toy Box', text: 'Bright blocks and chunky letters', bg: 'blocks' },
    { id: 'glass', name: 'Stained Glass', text: 'Jewel colours set in dark lead', bg: 'mosaic' },
    { id: 'hoard', name: 'Hoard', text: 'Black stone, red velvet and piles of gold', bg: 'coins' },
    { id: 'prism', name: 'Prism', text: 'Clean white light split into every colour', bg: 'spectrum' },
    { id: 'void', name: 'Void', text: 'Nothing at all, with a violet edge', bg: 'rifts' },
    // K6-B
    { id: 'breeze', name: 'Breeze', text: 'A bright windy day on the hill', bg: 'kites' },
    { id: 'railway', name: 'Night Train', text: 'Midnight blue, red leather and warm windows', bg: 'train' },
    { id: 'vinyl', name: 'Vinyl', text: 'Late at the record shop', bg: 'records' },
    { id: 'pond', name: 'Koi Pond', text: 'Still green water and white stone', bg: 'koi' },
    { id: 'orrery', name: 'Orrery', text: 'Brass rings on midnight velvet', bg: 'orrery' },
    { id: 'beacon', name: 'Lighthouse', text: 'Striped tower, dark sea, one warm light', bg: 'lighthouse' },
    { id: 'carnival', name: 'Carnival', text: 'Striped tents and a thousand bulbs', bg: 'ferris' },
    { id: 'glow', name: 'Glow', text: 'Living light at the bottom of the sea', bg: 'jelly' },
    { id: 'chalk', name: 'Chalkboard', text: 'A green board, a wooden frame and dusty fingers', bg: 'chalk' },
    { id: 'clockwork', name: 'Clock Tower', text: 'Old brass, dark wood and a long tick', bg: 'clock' },
    { id: 'phoenix', name: 'Phoenix', text: 'Ash, gold and living fire', bg: 'phoenix' },
    { id: 'dyehouse', name: 'Dye House', text: 'Wet cloth, clay pots and every colour', bg: 'dyes' },
    { id: 'popup', name: 'Storybook', text: 'Cut paper, gold edges and a ribbon', bg: 'popup' },
    { id: 'dig', name: 'Dig Site', text: 'Packed earth, canvas and old bones', bg: 'strata' },
    { id: 'drake', name: 'Lantern Dragon', text: 'Paper, gold and a mountain night', bg: 'drake' },
    // K6-Q
    { id: 'meadow', name: 'Meadow', text: 'Long grass, wild flowers and a soft blue sky', bg: 'butterflies' },
    { id: 'tulip', name: 'Tulip Fields', text: 'Bright tulips, white sails and wide skies', bg: 'windmills' },
    { id: 'airmail', name: 'Airmail', text: 'Ruled paper, red and blue stripes and a stamp', bg: 'planes' },
    { id: 'balloon', name: 'Balloon Race', text: 'Sunrise, wicker baskets and striped silk', bg: 'balloons' },
    { id: 'alpine', name: 'Alpine', text: 'Snow, pine and a red cabin on a wire', bg: 'cablecar' },
    { id: 'savanna', name: 'Savanna', text: 'Red earth, gold grass and a low sun', bg: 'acacia' },
    { id: 'skyline', name: 'City Lights', text: 'A tower window at night, lights to the horizon', bg: 'skyline' },
    { id: 'sonar', name: 'Deep Watch', text: 'A green screen in a dark control room', bg: 'sonar' },
    { id: 'domino', name: 'Domino', text: 'Black lacquer and ivory tiles with pips', bg: 'dominoes' },
    { id: 'pinball', name: 'Pinball', text: 'Chrome rails, flashing bumpers and a high score', bg: 'pinball' },
    { id: 'fungi', name: 'Glowcap', text: 'A night forest where the mushrooms glow', bg: 'mushrooms' },
    { id: 'bakery', name: 'Bakehouse', text: 'Warm brick, floured wood and fresh loaves', bg: 'oven' },
    { id: 'launch', name: 'Launch Day', text: 'A white rocket, an orange flame and a countdown', bg: 'rocket' },
    { id: 'atlas', name: 'Star Chart', text: 'Navy paper, gold ink and the old constellations', bg: 'constellations' },
    { id: 'kaleido', name: 'Kaleidoscope', text: 'Mirrors, coloured glass and a slow turn', bg: 'kaleido' },
    // K6-X (each also has a faint texture of its own on panels and game cards)
    { id: 'teahouse', name: 'Tea House', text: 'Paper screens, green tea and red lacquer', bg: 'teacups' },
    { id: 'snowglobe', name: 'Snow Globe', text: 'Frosted glass, a red cottage and soft snow', bg: 'globe' },
    { id: 'onsen', name: 'Hot Springs', text: 'Warm teal water, snowy rocks and rising steam', bg: 'springs' },
    { id: 'firework', name: 'Firework Night', text: 'A dark sky lit up gold and pink', bg: 'fireworks' },
    { id: 'owl', name: 'Owl Hollow', text: 'Moonlight, bark brown and wise purple', bg: 'owls' },
    { id: 'lightcycle', name: 'Light Riders', text: 'Black glass, a glowing grid and cyan light', bg: 'lighttrails' },
    { id: 'warcamp', name: 'War Camp', text: 'Canvas tents, red pennants and a campfire', bg: 'pennants' },
    { id: 'stadium', name: 'Floodlit Stadium', text: 'Striped grass, white lines and bright lights', bg: 'floodlights' },
    { id: 'topiary', name: 'Topiary Garden', text: 'Clipped hedges, gravel paths and a blue sky', bg: 'hedges' },
    { id: 'siege', name: 'Siege Works', text: 'Timber, iron rivets and a castle wall', bg: 'catapults' },
    { id: 'hive', name: 'Honey Hive', text: 'Golden honeycomb and busy bees', bg: 'bees' },
    { id: 'hourglass', name: 'Hourglass', text: 'Brass, glass and warm desert sand', bg: 'sandfall' },
    { id: 'muster', name: 'Crossbow Muster', text: 'Royal blue, polished steel and a sunset road', bg: 'volley' },
    { id: 'brickwork', name: 'Brickworks', text: 'Red brick, cream mortar and toy studs', bg: 'bricks' },
    { id: 'survey', name: 'Surveyor\u2019s Field', text: 'Green land, gold rope and wooden stakes', bg: 'ropes' },
    // K6-Y (with textures of their own too)
    { id: 'drizzle', name: 'Rainy Window', text: 'Cool glass, raindrops and soft city lights', bg: 'droplets' },
    { id: 'rink', name: 'Ice Rink', text: 'White ice, red scarves and strings of lights', bg: 'skaters' },
    { id: 'bazaar', name: 'Market Day', text: 'Striped awnings, brass lamps and spice colours', bg: 'stalls' },
    { id: 'whale', name: 'Sky Whale', text: 'Dusk clouds, violet sky and a gentle giant', bg: 'skywhale' },
    { id: 'inkwell', name: 'Inkwell', text: 'Old paper, ruled lines and violet ink', bg: 'quills' },
    { id: 'loom', name: 'Rainbow Loom', text: 'Woven stripes in every colour of dye', bg: 'weave' },
    { id: 'emberglow', name: 'Lantern Climb', text: 'A dark mountain and a trail of warm lanterns', bg: 'wyrmtrail' },
    { id: 'jewels', name: 'Crown Jewels', text: 'Red velvet, gold and glinting gems', bg: 'vault' },
    { id: 'admiralty', name: 'Admiral\u2019s Chart', text: 'A navy sea chart, brass and red ink', bg: 'fleet' },
    { id: 'trophy', name: 'Trophy Hall', text: 'Polished gold on dark wooden shelves', bg: 'trophies' },
    { id: 'parade', name: 'Victory Parade', text: 'Purple and pink, with confetti everywhere', bg: 'confetti' },
    { id: 'sunken', name: 'Sunken Treasure', text: 'Sea green, sand and gold coins', bg: 'chests' },
    { id: 'candle', name: 'Midnight Oil', text: 'Candlelight, cream paper and dark wood', bg: 'candles' },
    { id: 'arena', name: 'Colosseum', text: 'Sun-baked stone, sand and red banners', bg: 'colosseum' },
    { id: 'tailor', name: 'Tailor\u2019s Shop', text: 'Slate tweed, gold tape and bright thread', bg: 'threads' },
  ];
  KP.BACKGROUNDS = [
    { id: 'theme', name: 'Match theme', text: 'Whatever goes with the theme' },
    { id: 'embers', name: 'Embers', text: 'Sparks drifting up' },
    { id: 'pixels', name: 'Pixels', text: 'Big pixels gliding by' },
    { id: 'grid', name: 'Neon grid', text: 'A glowing floor rolling on' },
    { id: 'bubbles', name: 'Bubbles', text: 'Soft bubbles rising' },
    { id: 'stars', name: 'Stars', text: 'A still, twinkling sky' },
    { id: 'starfield', name: 'Starfield', text: 'Flying through space, planets far off' },
    { id: 'aurora', name: 'Aurora', text: 'Glowing ribbons in the sky' },
    { id: 'rain', name: 'Rain', text: 'A rainy window' },
    { id: 'snow', name: 'Snow', text: 'Gentle snowfall' },
    { id: 'fireflies', name: 'Fireflies', text: 'Little lights wandering' },
    { id: 'waves', name: 'Waves', text: 'Rolling water and rising bubbles' },
    { id: 'leaves', name: 'Leaves', text: 'Leaves twirling down' },
    { id: 'none', name: 'None', text: 'Still: no moving background' },
    // K3-W
    { id: 'inktrails', name: 'Ink trails', text: 'Routes draw themselves across a map' },
    { id: 'lava', name: 'Lava', text: 'Glowing blobs rise from a molten floor' },
    { id: 'petals', name: 'Petals', text: 'Cherry petals drift past a branch' },
    { id: 'frost', name: 'Ice crystals', text: 'Snowflake crystals turn and glint' },
    { id: 'dunes', name: 'Dunes', text: 'Sand blowing over rolling dunes' },
    { id: 'traces', name: 'Circuit', text: 'Pulses running along copper traces' },
    { id: 'gems', name: 'Crystals', text: 'Glinting crystals and floating dust' },
    { id: 'gears', name: 'Gears', text: 'Drawn gears turning together' },
    { id: 'vines', name: 'Vines', text: 'Swaying vines in shafts of light' },
    { id: 'steam', name: 'Steam', text: 'Curls of steam and warm lights' },
    // K4-K
    { id: 'wisps', name: 'Wisps', text: 'Pale ghost lights drifting in the dark' },
    { id: 'fish', name: 'Fish', text: 'Little fish swimming past swaying coral' },
    { id: 'pages', name: 'Pages', text: 'Loose pages floating through dusty light' },
    { id: 'lightning', name: 'Lightning', text: 'Rain, rolling clouds and a flash now and then' },
    { id: 'clouds', name: 'Clouds', text: 'Clouds sailing by, birds far off' },
    { id: 'wheat', name: 'Wheat', text: 'A field of wheat swaying in the wind' },
    { id: 'lanterns', name: 'Sky lanterns', text: 'Paper lanterns rising into the night' },
    // K4-V (loot boxes only)
    { id: 'boats', name: 'Paper boats', text: 'Paper boats drifting over slow ripples' },
    { id: 'blocks', name: 'Blocks', text: 'Toy blocks tumbling down and stacking up' },
    { id: 'mosaic', name: 'Mosaic', text: 'Coloured panes glowing as light moves behind them' },
    { id: 'coins', name: 'Gold', text: 'Coins glinting and sparks rising from the hoard' },
    { id: 'spectrum', name: 'Spectrum', text: 'Beams of light fanning out into rainbows' },
    { id: 'rifts', name: 'Rifts', text: 'Slow spirals of light falling into the dark' },
    // K6-B
    { id: 'kites', name: 'Kites', text: 'Kites on long strings over soft hills' },
    { id: 'train', name: 'Night train', text: 'A lit train crosses a viaduct under the moon' },
    { id: 'records', name: 'Records', text: 'A record turns and the levels dance' },
    { id: 'koi', name: 'Koi', text: 'Koi seen from above, among the lily pads' },
    { id: 'orrery', name: 'Orrery', text: 'Planets go round on rings of brass' },
    { id: 'lighthouse', name: 'Lighthouse', text: 'A beam sweeps over the sea at night' },
    { id: 'ferris', name: 'Ferris wheel', text: 'A lit wheel turns over the tents, with fireworks' },
    { id: 'jelly', name: 'Jellyfish', text: 'Glowing jellyfish pulse up through the deep' },
    { id: 'chalk', name: 'Chalk doodles', text: 'Doodles draw themselves on a board' },
    { id: 'clock', name: 'Tower clock', text: 'A great clock that shows the real time' },
    { id: 'phoenix', name: 'Phoenix', text: 'A bird of fire circles, shedding burning feathers' },
    { id: 'dyes', name: 'Dyes', text: 'Dye spreads in blots under cloths hung to dry' },
    { id: 'popup', name: 'Pop-up book', text: 'A paper kingdom stands up out of the page' },
    { id: 'strata', name: 'Buried things', text: 'A lamp passes over what is buried' },
    { id: 'drake', name: 'Lantern dragon', text: 'A long dragon of lanterns flies through the night' },
    // K6-Q
    { id: 'butterflies', name: 'Butterflies', text: 'Butterflies wander over nodding flowers' },
    { id: 'windmills', name: 'Windmills', text: 'Windmills turn over striped fields of tulips' },
    { id: 'planes', name: 'Paper planes', text: 'Paper planes loop over ruled paper' },
    { id: 'balloons', name: 'Balloons', text: 'Hot-air balloons drift up over the hills' },
    { id: 'cablecar', name: 'Cable car', text: 'Little cars ride a cable between snowy peaks' },
    { id: 'acacia', name: 'Acacia', text: 'The sun sets behind flat-topped trees' },
    { id: 'skyline', name: 'Skyline', text: 'City windows light up and cars stream by' },
    { id: 'sonar', name: 'Sonar', text: 'A sweep goes round and finds what moves in the deep' },
    { id: 'dominoes', name: 'Dominoes', text: 'A winding line of dominoes falls over' },
    { id: 'pinball', name: 'Pinball', text: 'A ball bounces among bumpers that light up' },
    { id: 'mushrooms', name: 'Glowcaps', text: 'Glowing mushrooms pulse and let spores drift up' },
    { id: 'oven', name: 'Bread oven', text: 'Loaves rise on the shelves and the oven glows' },
    { id: 'rocket', name: 'Rocket', text: 'A little rocket counts down and lifts off' },
    { id: 'constellations', name: 'Constellations', text: 'Lines join the stars into pictures' },
    { id: 'kaleido', name: 'Kaleidoscope', text: 'Coloured pieces tumble in a turning mirror' },
    // K6-X
    { id: 'teacups', name: 'Teacups', text: 'A teapot pours, steam curls and bamboo sways' },
    { id: 'globe', name: 'Snow globe', text: 'Snow swirls round a little house, then is shaken up again' },
    { id: 'springs', name: 'Hot springs', text: 'Steam rises from a pool among snowy rocks' },
    { id: 'fireworks', name: 'Fireworks', text: 'Rockets burst over the town and shine in the river' },
    { id: 'owls', name: 'Owls', text: 'Owls blink and turn their heads under the moon' },
    { id: 'lighttrails', name: 'Light trails', text: 'Riders race on a grid and leave walls of light' },
    { id: 'pennants', name: 'Pennants', text: 'Pennants snap over the tents and sparks fly from the fire' },
    { id: 'floodlights', name: 'Floodlights', text: 'A ball rolls between discs while the crowd takes photos' },
    { id: 'hedges', name: 'Hedges', text: 'Hedges grow into noughts and crosses, one move at a time' },
    { id: 'catapults', name: 'Catapults', text: 'A catapult hurls cubes at a castle wall' },
    { id: 'bees', name: 'Bees', text: 'Bees wander over honeycomb that fills with honey' },
    { id: 'sandfall', name: 'Sandfall', text: 'A great hourglass empties, turns over and starts again' },
    { id: 'volley', name: 'Volley', text: 'Bolts streak up the causeway toward the arches' },
    { id: 'bricks', name: 'Bricks', text: 'Toy bricks slide to the door of their own colour' },
    { id: 'ropes', name: 'Ropes', text: 'A gold rope is staked out and the land inside turns your colour' },
    // K6-Y
    { id: 'droplets', name: 'Raindrops', text: 'Drops run down a window in front of soft city lights' },
    { id: 'skaters', name: 'Skaters', text: 'Skaters glide round a rink under strings of lights' },
    { id: 'stalls', name: 'Market stalls', text: 'Lamps swing over the stalls as people stroll past' },
    { id: 'skywhale', name: 'Sky whale', text: 'A great whale swims slowly through the dusk clouds' },
    { id: 'quills', name: 'Quill', text: 'A quill writes line after line on old paper' },
    { id: 'weave', name: 'Weaving', text: 'A shuttle lays row after row of coloured thread' },
    { id: 'wyrmtrail', name: 'Lantern trail', text: 'A chain of lanterns winds up a mountain and lights the beacons' },
    { id: 'vault', name: 'Jewel vault', text: 'A beam of light sweeps over glinting gems and a crown' },
    { id: 'fleet', name: 'Fleet', text: 'Little ships cross a sea chart, leaving dotted wakes' },
    { id: 'trophies', name: 'Trophies', text: 'A spotlight sweeps along shelves of cups and medals' },
    { id: 'confetti', name: 'Confetti', text: 'Confetti and streamers fall and balloons float away' },
    { id: 'chests', name: 'Treasure chests', text: 'Chests on the sea floor open and spill coins and bubbles' },
    { id: 'candles', name: 'Candles', text: 'Candles flicker on a desk and moths circle the light' },
    { id: 'colosseum', name: 'Colosseum', text: 'Banners ripple over the arches as the sun moves on' },
    { id: 'threads', name: 'Stitching', text: 'A needle stitches seams and buttons spin past' },
  ];
  // Packs (K3-W): free ones (the Kingdom, Clean and Dark looks), ones you buy in the Shop with Bread (price), and ones an
  // achievement gives you (by: [game id or 'hub', achievement id]). Owning a pack unlocks its theme and background.
  // Prices are PROVISIONAL.
  KP.PACKS = [
    { id: 'royal', name: 'Royal Court', theme: 'kingdom', background: 'embers', free: true, rarity: 'common' },
    { id: 'rainy', name: 'Rainy Day', theme: 'clean', background: 'rain', free: true, rarity: 'common' },
    { id: 'midnight', name: 'Midnight', theme: 'dark', background: 'stars', free: true, rarity: 'common' },
    { id: 'arcade', name: 'Retro Arcade', theme: 'pixel', background: 'pixels', price: 60, rarity: 'common' },
    { id: 'sweet', name: 'Sweet Dreams', theme: 'candy', background: 'bubbles', price: 60, rarity: 'common' },
    { id: 'glade', name: 'Firefly Glade', theme: 'forest', background: 'fireflies', price: 60, rarity: 'common' },
    { id: 'autumn', name: 'Autumn Woods', theme: 'forest', background: 'leaves', price: 70, rarity: 'common' },
    { id: 'winter', name: 'Winter Night', theme: 'night', background: 'snow', price: 70, rarity: 'common' },
    { id: 'synthwave', name: 'Synthwave', theme: 'neon', background: 'grid', price: 80, rarity: 'rare' },
    { id: 'sea', name: 'Under the Sea', theme: 'ocean', background: 'waves', price: 80, rarity: 'rare' },
    { id: 'golden', name: 'Golden Hour', theme: 'sunset', background: 'aurora', price: 90, rarity: 'rare' },
    { id: 'deepspace', name: 'Deep Space', theme: 'space', background: 'starfield', by: ['hub', 'collector'], rarity: 'epic' },
    // K3-W: ten new ones
    { id: 'explorer', name: 'Explorer\u2019s Map', theme: 'map', background: 'inktrails', by: ['hub', 'explorer'], rarity: 'rare' },
    { id: 'molten', name: 'Molten Core', theme: 'volcano', background: 'lava', by: ['hub', 'all-rounder'], rarity: 'epic' },
    { id: 'cafe', name: 'Cozy Cafe', theme: 'cafe', background: 'steam', by: ['hub', 'dedicated'], rarity: 'rare' },
    { id: 'workshop', name: 'Workshop', theme: 'blueprint', background: 'gears', by: ['brickslide', 'endless-10'], rarity: 'rare' },
    { id: 'blossom', name: 'Cherry Blossom', theme: 'sakura', background: 'petals', price: 100, rarity: 'rare' },
    { id: 'frostbite', name: 'Frostbite', theme: 'arctic', background: 'frost', price: 100, rarity: 'rare' },
    { id: 'caravan', name: 'Desert Caravan', theme: 'desert', background: 'dunes', price: 110, rarity: 'epic' },
    { id: 'board', name: 'Motherboard', theme: 'circuit', background: 'traces', price: 120, rarity: 'epic' },
    { id: 'cave', name: 'Amethyst Cave', theme: 'amethyst', background: 'gems', price: 130, rarity: 'epic' },
    { id: 'temple', name: 'Lost Temple', theme: 'jungle', background: 'vines', price: 140, rarity: 'epic' },
    // K4-K: seven more
    { id: 'manor', name: 'Haunted Manor', theme: 'haunted', background: 'wisps', by: ['tidebound', 'drowned'], rarity: 'epic' },
    { id: 'coral', name: 'Coral Reef', theme: 'reef', background: 'fish', by: ['tidebound', 'kraken'], rarity: 'legendary' },
    { id: 'scholar', name: 'Royal Library', theme: 'library', background: 'pages', by: ['claimfield', 'realm'], rarity: 'legendary' },
    { id: 'stormfront', name: 'Stormfront', theme: 'storm', background: 'lightning', price: 150, rarity: 'legendary' },
    { id: 'skyisles', name: 'Sky Islands', theme: 'sky', background: 'clouds', price: 150, rarity: 'legendary' },
    { id: 'fields', name: 'Harvest Fields', theme: 'harvest', background: 'wheat', price: 160, rarity: 'legendary' },
    { id: 'festival', name: 'Lantern Festival', theme: 'lantern', background: 'lanterns', price: 180, rarity: 'legendary' },
    // K4-V: six that only come from loot boxes (loot: true). Each has a theme and a background no other pack has.
    { id: 'paperfleet', name: 'Paper Fleet', theme: 'origami', background: 'boats', loot: true, rarity: 'common' },
    { id: 'playroom', name: 'Playroom', theme: 'toybox', background: 'blocks', loot: true, rarity: 'rare' },
    { id: 'rosewindow', name: 'Rose Window', theme: 'glass', background: 'mosaic', loot: true, rarity: 'epic' },
    { id: 'dragon', name: 'Dragon\u2019s Hoard', theme: 'hoard', background: 'coins', loot: true, rarity: 'legendary' },
    { id: 'prismatic', name: 'Prismatic', theme: 'prism', background: 'spectrum', loot: true, rarity: 'mythic' },
    { id: 'abyss', name: 'The Void', theme: 'void', background: 'rifts', loot: true, rarity: 'mythic' },
    // K6-B: fifteen more, each with a theme, a background and a tune no other pack has: eight for Bread, three from the
    // Loot Box, four won in games that gave no pack before
    { id: 'kiteday', name: 'Kite Day', theme: 'breeze', background: 'kites', price: 60, rarity: 'common' },
    { id: 'nighttrain', name: 'Night Train', theme: 'railway', background: 'train', price: 70, rarity: 'common' },
    { id: 'recordshop', name: 'Record Shop', theme: 'vinyl', background: 'records', price: 80, rarity: 'rare' },
    { id: 'koipond', name: 'Koi Pond', theme: 'pond', background: 'koi', price: 100, rarity: 'rare' },
    { id: 'stargazer', name: 'Stargazer', theme: 'orrery', background: 'orrery', price: 120, rarity: 'epic' },
    { id: 'lastlight', name: 'Last Light', theme: 'beacon', background: 'lighthouse', price: 140, rarity: 'epic' },
    { id: 'fairground', name: 'Fairground', theme: 'carnival', background: 'ferris', price: 160, rarity: 'legendary' },
    { id: 'deepglow', name: 'Deep Glow', theme: 'glow', background: 'jelly', price: 180, rarity: 'legendary' },
    { id: 'classroom', name: 'Chalkboard', theme: 'chalk', background: 'chalk', loot: true, rarity: 'common' },
    { id: 'clocktower', name: 'Clock Tower', theme: 'clockwork', background: 'clock', loot: true, rarity: 'epic' },
    { id: 'rebirth', name: 'Rebirth', theme: 'phoenix', background: 'phoenix', loot: true, rarity: 'mythic' },
    { id: 'dyeworks', name: 'Dye Works', theme: 'dyehouse', background: 'dyes', by: ['dyeland', 'road'], rarity: 'epic' },
    { id: 'onceupon', name: 'Once Upon a Time', theme: 'popup', background: 'popup', by: ['creasefall', 'end'], rarity: 'legendary' },
    { id: 'digsite', name: 'Dig Site', theme: 'dig', background: 'strata', by: ['underkeep', 'heart'], rarity: 'epic' },
    { id: 'summitfire', name: 'Summit Fire', theme: 'drake', background: 'drake', by: ['kindlewyrm', 'summit'], rarity: 'legendary' },
    // K6-Q: fifteen more, each with a theme, a background and a tune no other pack has: eight for Bread, three from the
    // Loot Box, four won with the hub achievements of K6-P
    { id: 'butterfly', name: 'Butterfly Meadow', theme: 'meadow', background: 'butterflies', price: 60, rarity: 'common' },
    { id: 'windmill', name: 'Windmill Country', theme: 'tulip', background: 'windmills', price: 70, rarity: 'common' },
    { id: 'paperplanes', name: 'Paper Planes', theme: 'airmail', background: 'planes', price: 80, rarity: 'rare' },
    { id: 'balloonrace', name: 'Balloon Race', theme: 'balloon', background: 'balloons', price: 100, rarity: 'rare' },
    { id: 'alpinelift', name: 'Alpine Lift', theme: 'alpine', background: 'cablecar', price: 120, rarity: 'epic' },
    { id: 'savanna', name: 'Savanna', theme: 'savanna', background: 'acacia', price: 130, rarity: 'epic' },
    { id: 'citylights', name: 'City Lights', theme: 'skyline', background: 'skyline', price: 150, rarity: 'legendary' },
    { id: 'deepwatch', name: 'Deep Watch', theme: 'sonar', background: 'sonar', price: 170, rarity: 'legendary' },
    { id: 'dominorun', name: 'Domino Run', theme: 'domino', background: 'dominoes', loot: true, rarity: 'common' },
    { id: 'tilt', name: 'Tilt!', theme: 'pinball', background: 'pinball', loot: true, rarity: 'epic' },
    { id: 'glowcap', name: 'Glowcap Grove', theme: 'fungi', background: 'mushrooms', loot: true, rarity: 'mythic' },
    { id: 'bakehouse', name: 'Bakehouse', theme: 'bakery', background: 'oven', by: ['hub', 'big-spender'], rarity: 'rare' },
    { id: 'launchday', name: 'Launch Day', theme: 'launch', background: 'rocket', by: ['hub', 'conqueror'], rarity: 'epic' },
    { id: 'starchart', name: 'Star Chart', theme: 'atlas', background: 'constellations', by: ['hub', 'hall-of-fame'], rarity: 'legendary' },
    { id: 'kaleidoscope', name: 'Kaleidoscope', theme: 'kaleido', background: 'kaleido', by: ['hub', 'grandmaster'], rarity: 'legendary' },
    // K6-X: fifteen more, each with a theme, a background and a tune no other pack has: four for Bread, one from the
    // Loot Box, and ten won in the games (one game each), with a look that goes with that game. (The Loot Box can take
    // only a few more: every pack in it must stay within the Bread there is to earn.)
    { id: 'teahouse', name: 'Tea House', theme: 'teahouse', background: 'teacups', price: 65, rarity: 'common' },
    { id: 'snowglobe', name: 'Snow Globe', theme: 'snowglobe', background: 'globe', price: 90, rarity: 'rare' },
    { id: 'hotsprings', name: 'Hot Springs', theme: 'onsen', background: 'springs', price: 125, rarity: 'epic' },
    { id: 'fireworknight', name: 'Firework Night', theme: 'firework', background: 'fireworks', price: 165, rarity: 'legendary' },
    { id: 'owlhollow', name: 'Owl Hollow', theme: 'owl', background: 'owls', loot: true, rarity: 'rare' },
    { id: 'lightriders', name: 'Light Riders', theme: 'lightcycle', background: 'lighttrails', by: ['lightline', 'hard-champ'], rarity: 'epic' },
    { id: 'warcamp', name: 'War Camp', theme: 'warcamp', background: 'pennants', by: ['banner-war', 'chapter2'], rarity: 'epic' },
    { id: 'floodlit', name: 'Floodlit Stadium', theme: 'stadium', background: 'floodlights', by: ['puttsoccer', 'pro'], rarity: 'rare' },
    { id: 'topiary', name: 'Topiary Garden', theme: 'topiary', background: 'hedges', by: ['tictactoe', 'kingdom-hard'], rarity: 'rare' },
    { id: 'siegeworks', name: 'Siege Works', theme: 'siege', background: 'catapults', by: ['catabolt', 'all-stars'], rarity: 'legendary' },
    { id: 'honeyhive', name: 'Honey Hive', theme: 'hive', background: 'bees', by: ['honeycut', 'stars'], rarity: 'legendary' },
    { id: 'hourglass', name: 'Hourglass', theme: 'hourglass', background: 'sandfall', by: ['sandjar', 'all'], rarity: 'legendary' },
    { id: 'muster', name: 'Crossbow Muster', theme: 'muster', background: 'volley', by: ['boltbrigade', 'causeway'], rarity: 'legendary' },
    { id: 'brickworks', name: 'Brickworks', theme: 'brickwork', background: 'bricks', by: ['brickslide', 'master'], rarity: 'epic' },
    { id: 'surveyor', name: 'Surveyor\u2019s Field', theme: 'survey', background: 'ropes', by: ['claimfield', 'manor'], rarity: 'legendary' },
    // K6-Y: the other fifteen. The Loot Box has room for only four more (55 packs x 45 Bread = 2475, under the 2500 there
    // is to earn), so three are for Bread, one is from the Loot Box, and eleven are won: five in games that had only one
    // pack, and six with bigger hub achievements that gave none
    { id: 'rainywindow', name: 'Rainy Window', theme: 'drizzle', background: 'droplets', price: 70, rarity: 'common' },
    { id: 'icerink', name: 'Ice Rink', theme: 'rink', background: 'skaters', price: 95, rarity: 'rare' },
    { id: 'marketday', name: 'Market Day', theme: 'bazaar', background: 'stalls', price: 135, rarity: 'epic' },
    { id: 'skywhale', name: 'Sky Whale', theme: 'whale', background: 'skywhale', loot: true, rarity: 'epic' },
    { id: 'inkwell', name: 'Inkwell', theme: 'inkwell', background: 'quills', by: ['creasefall', 'pages'], rarity: 'legendary' },
    { id: 'rainbowloom', name: 'Rainbow Loom', theme: 'loom', background: 'weave', by: ['dyeland', 'stars'], rarity: 'legendary' },
    { id: 'lanternclimb', name: 'Lantern Climb', theme: 'emberglow', background: 'wyrmtrail', by: ['kindlewyrm', 'flames'], rarity: 'legendary' },
    { id: 'crownjewels', name: 'Crown Jewels', theme: 'jewels', background: 'vault', by: ['underkeep', 'crown'], rarity: 'epic' },
    { id: 'admiralchart', name: 'Admiral\u2019s Chart', theme: 'admiralty', background: 'fleet', by: ['tidebound', 'admiral'], rarity: 'legendary' },
    { id: 'trophyhall', name: 'Trophy Hall', theme: 'trophy', background: 'trophies', by: ['hub', 'trophy-hall'], rarity: 'epic' },
    { id: 'victoryparade', name: 'Victory Parade', theme: 'parade', background: 'confetti', by: ['hub', 'grand-champion'], rarity: 'legendary' },
    { id: 'sunkentreasure', name: 'Sunken Treasure', theme: 'sunken', background: 'chests', by: ['hub', 'treasure-hunter'], rarity: 'epic' },
    { id: 'midnightoil', name: 'Midnight Oil', theme: 'candle', background: 'candles', by: ['hub', 'ten-hours'], rarity: 'epic' },
    { id: 'colosseum', name: 'Colosseum', theme: 'arena', background: 'colosseum', by: ['hub', 'centurion'], rarity: 'rare' },
    { id: 'tailorshop', name: 'Tailor\u2019s Shop', theme: 'tailor', background: 'threads', by: ['hub', 'wardrobe'], rarity: 'rare' },
  ];
  // (K4-V) Rarities, cheapest first. Every pack has one. Packs for Bread never cost less than a pack of a lower rarity
  // (Common 60-70, Rare 80-100, Epic 110-140, Legendary 150-180; nothing for Bread is Mythic), and the Loot Box is
  // likelier to give the cheaper rarities. The rarity of a pack an achievement gives is only a label. PROVISIONAL.
  KP.RARITIES = [
    { id: 'common', name: 'Common', color: '#8d9aa6' },
    { id: 'rare', name: 'Rare', color: '#3d8bfd' },
    { id: 'epic', name: 'Epic', color: '#a45cf0' },
    { id: 'legendary', name: 'Legendary', color: '#f0a020' },
    { id: 'mythic', name: 'Mythic', color: '#ff4d6d' },
  ];
  // (K4-V, K4-Y) The Loot Box. It costs Bread and gives ONE pack you do not have: a rarity is rolled with these odds
  // (in percent), then a pack of that rarity is picked. Packs for Bread and loot-only packs are in the box; free
  // packs and packs an achievement gives are not. (K4-Y: there were five boxes, one per rarity; now there is ONE,
  // with every rarity in it. The rules in shop.js still take a list, so this stays a list of one.) The price is under
  // the cheapest pack for Bread (you do not choose what you get), and 35 boxes for the 35 packs in it come to less
  // than all the Bread there is. Price and odds are PROVISIONAL.
  KP.BOXES = [
    { id: 'loot', name: 'Loot Box', price: 45, color: '#e0a52b', odds: { common: 50, rare: 28, epic: 14, legendary: 6, mythic: 2 } },
  ];
  // Always free (K3-W): these themes and backgrounds need no pack. Everything else comes with a pack.
  KP.FREE_LOOKS = { themes: ['kingdom', 'clean', 'dark'], backgrounds: ['theme', 'none', 'embers', 'rain', 'stars', 'bubbles', 'fireflies'] };
  // The background actually shown: the chosen one, or the theme's own.
  KP.backgroundOf = (iface) => (iface.background && iface.background !== 'theme' ? iface.background : (KP.THEMES.find((t) => t.id === iface.theme) || KP.THEMES[0]).bg);
  KP.ACTIONS = ACTIONS;
  KP.HUB_ACTIONS = HUB_ACTIONS;
  KP.ACTIONS_BY_ID = Object.fromEntries(ACTIONS.concat(HUB_ACTIONS).map((a) => [a.id, a]));
  KP.KEY_CODE_RE = CODE_RE;
  KP.sanitizeSettings = sanitizeSettings;
})(globalThis.KP);
