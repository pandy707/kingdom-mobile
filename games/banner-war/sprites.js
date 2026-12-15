/* Banner War - pixel art: units, keeps, flags and the big map terrain. Drawing only (needs a canvas). */
(function () {
  'use strict';
  const BW = window.BW;

  /* ---------------- colors ---------------- */
  const BASE_TEAMS = {
    blue: { main: '#2f56b8', light: '#5a86e2', dark: '#1a2f6b', trim: '#ebbb3c', trimDark: '#a77b18', metal: '#cdd5e1', metalDark: '#7a8597',
            robe: '#6a3fc4', robeLight: '#9168ea', robeDark: '#43277f', glow: '#e2c6ff', magic: '#b57bff', stone: '#9aa3b2', stoneDark: '#6c7484' },
    red:  { main: '#a3262a', light: '#d04848', dark: '#58121a', trim: '#e6dfcd', trimDark: '#a39a82', metal: '#6c6f78', metalDark: '#383a42',
            robe: '#5e1422', robeLight: '#86283a', robeDark: '#300a12', glow: '#ffd08a', magic: '#ff7b2e', stone: '#6e6466', stoneDark: '#4a4244' },
  };
  const PC = { out: '#17131c', skin: '#eab48c', wood: '#8b5a2b', woodDark: '#583616', boot: '#3a2a20', stone: '#8e9098',
               horse: '#6b4630', horseDark: '#3e2818', string: '#e6e1d6', eye: '#120c1c' };

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const ch = (v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f);
    const h = (v) => ch(v).toString(16).padStart(2, '0');
    return '#' + h(n >> 16) + h((n >> 8) & 255) + h(n & 255);
  }

  let TEAM = BASE_TEAMS;
  let paletteMode = 'off';
  const cache = new Map();

  // Colorblind modes swap the two team colors for ones that are easy to tell apart.
  BW.setPalette = function (mode, pal) {
    if (mode === paletteMode) return;
    paletteMode = mode;
    cache.clear();
    if (mode === 'off' || !pal) { TEAM = BASE_TEAMS; return; }
    const make = (base, c) => Object.assign({}, base, { main: c, light: shade(c, 0.3), dark: shade(c, -0.45) });
    TEAM = { blue: make(BASE_TEAMS.blue, pal.team[0]), red: make(BASE_TEAMS.red, pal.team[1]) };
  };
  BW.teamColor = (team) => TEAM[team];

  /* ---------------- unit pixel art ---------------- */
  // Each unit = list of rects [dx, dy, w, h, color, outline]. dx/dy from the feet, facing right.
  // outline: 1 = part of the silhouette outline (default), 2 = its own outline, 0 = none.
  function legs(T, f) {
    return [[-3, -4 - (f ? 1 : 0), 2, 4, T.dark], [1, -4 - (f ? 0 : 1), 2, 4, T.dark],
            [-3, -1 - (f ? 1 : 0), 2, 1, PC.boot], [1, -1 - (f ? 0 : 1), 2, 1, PC.boot]];
  }
  const SPRITES = {
    // Miner: brown work clothes in team color trim, helmet with a lamp, pickaxe; a gold sack on the back when loaded.
    miner: (T, f, red, loaded) => [...legs(T, f),
      ...(loaded ? [[-6, -12, 4, 5, '#c9a35a'], [-5, -13, 2, 1, '#8a6a32', 0], [-5, -10, 2, 1, '#ffd84a', 0]] : []),
      [-3, -10, 6, 6, '#8a6a4a'], [-3, -10, 1, 6, '#a8865f'], [-3, -7, 6, 1, T.main, 0], [-3, -5, 6, 1, PC.woodDark],
      [-2, -13, 4, 3, PC.skin], [-3, -15, 6, 2, '#d8b23a'], [1, -15, 2, 1, '#fff6b0', 0],
      ...(f ? [[3, -16, 1, 8, PC.wood], [1, -17, 5, 1, '#9aa3b2']] : [[3, -12, 1, 8, PC.wood], [2, -13, 5, 1, '#9aa3b2']])],
    footman: (T, f, red) => [...legs(T, f),
      [-5, -17 + f, 1, 8, T.metal], [-6, -10 + f, 3, 1, T.trim],
      [-3, -10, 6, 6, T.main], [-3, -10, 1, 6, T.light], [0, -10, 1, 5, T.trim, 0], [-3, -5, 6, 1, PC.woodDark],
      [-2, -13, 4, 3, PC.skin], [-3, -15, 6, 2, T.metal], [-3, -13, 1, 2, T.metal], [2, -13, 1, 2, T.metal], [0, -13, 1, 2, T.metalDark, 0],
      ...(red ? [[-4, -17, 1, 2, T.trim], [3, -17, 1, 2, T.trim]] : [[-1, -16, 2, 1, T.trim]]),
      [2, -11, 4, 7, T.main, 2], [2, -11, 4, 1, T.trim, 0], [3, -9, 2, 2, T.trim, 0], [2, -5, 4, 1, T.dark, 0]],
    archer: (T, f) => [...legs(T, 0),
      [-5, -12, 2, 6, PC.woodDark], [-5, -14, 1, 2, PC.string, 0], [-4, -14, 1, 2, PC.string, 0],
      [-3, -10, 6, 6, T.main], [-3, -10, 1, 6, T.light], [-3, -5, 6, 1, PC.woodDark],
      [-3, -15, 6, 5, T.dark], [-1, -13, 3, 2, PC.skin, 0], [-3, -15, 6, 1, T.main, 0],
      [4, -14, 1, 9, PC.wood], [3, -15, 1, 1, PC.wood], [3, -5, 1, 1, PC.wood],
      [f ? 1 : 3, -14, 1, 9, PC.string, 0], [f ? 0 : 2, -10, 6, 1, PC.wood, 0], [f ? 6 : 8, -10, 1, 1, T.metal, 0], [3, -10, 1, 1, PC.skin, 0]],
    spearman: (T, f) => [...legs(T, f),
      [-3, -10, 6, 6, T.main], [-3, -10, 1, 6, T.light], [-3, -6, 6, 1, T.trim, 0], [-3, -5, 6, 1, PC.woodDark],
      [-2, -13, 4, 3, PC.skin], [-3, -15, 6, 2, T.trim], [-4, -13, 8, 1, T.trimDark],
      [4, -23 + f, 1, 21, PC.wood], [4, -26 + f, 1, 3, T.metal], [3, -24 + f, 3, 1, T.metal], [3, -9, 2, 1, PC.skin, 0]],
    mage: (T, f) => [
      [-3, -11, 6, 10, T.robe], [-3, -11, 1, 10, T.robeLight], [-4 + f, -2, 8, 2, T.robe], [-3, -7, 6, 1, T.trim, 0],
      [-3, -16, 6, 5, T.robeDark], [-1, -14, 3, 2, PC.eye, 0], [0, -14, 1, 1, T.glow, 0], [2, -14, 1, 1, T.glow, 0],
      [4, -19, 1, 18, PC.wood], [3, -22 - f, 3, 3, T.glow], [3, -9, 2, 1, PC.skin, 0]],
    catapult: (T, f) => [
      [-12, -14, 1, 9, PC.wood], [-11, -14, 4, 3, T.main, 0], [-11, -12, 4, 1, T.trim, 0],
      [-12, -7, 24, 2, PC.wood], [-12, -5, 24, 1, PC.woodDark],
      [-3, -16, 2, 9, PC.wood], [1, -16, 2, 9, PC.wood], [-4, -17, 8, 2, PC.woodDark],
      ...(f ? [[-1, -27, 2, 11, PC.wood], [-2, -29, 4, 2, PC.woodDark]]
            : [[-13, -12, 14, 2, PC.wood], [-15, -14, 3, 3, PC.woodDark], [-15, -16, 3, 2, PC.stone]]),
      [3, -12, 5, 5, PC.stone],
      [-10, -4, 4, 4, PC.woodDark, 2], [6, -4, 4, 4, PC.woodDark, 2], [-9, -3, 2, 2, PC.wood, 0], [7, -3, 2, 2, PC.wood, 0]],
    // K3-J. Knight: full plate in steel, team tabard, closed helm with a plume, sword behind and a big team shield in front.
    knight: (T, f, red) => [...legs(T, f),
      [-5, -17 + f, 1, 9, T.metal], [-6, -9 + f, 3, 1, T.trim],
      [-3, -10, 6, 6, T.metal], [-3, -10, 1, 6, '#eef2f7', 0], [2, -10, 1, 6, T.metalDark, 0], [-1, -10, 2, 5, T.main, 0], [-3, -5, 6, 1, PC.woodDark],
      [-3, -15, 6, 5, T.metal], [-3, -15, 6, 1, '#eef2f7', 0], [0, -13, 3, 1, PC.eye, 0], [-3, -11, 6, 1, T.metalDark, 0],
      [-2, -18, 3, 3, red ? T.trim : T.main], [-3, -17, 1, 2, red ? T.trim : T.main],
      [2, -13, 5, 10, T.main, 2], [2, -13, 5, 1, T.trim, 0], [4, -12, 1, 8, T.trim, 0], [3, -9, 3, 1, T.trim, 0], [2, -4, 5, 1, T.dark, 0]],
    // Healer: a pale robe with a team sash and hood, a wooden staff topped with a green cross.
    healer: (T, f) => [
      [-3, -11, 6, 10, '#e9e2d0'], [-3, -11, 1, 10, '#ffffff', 0], [2, -11, 1, 10, '#c9bfa8', 0], [-4 + f, -2, 8, 2, '#e9e2d0'], [-3, -7, 6, 1, T.main, 0], [-1, -10, 1, 3, T.main, 0],
      [-3, -16, 6, 5, T.main], [-1, -14, 3, 2, PC.skin, 0], [0, -14, 1, 1, PC.eye, 0], [2, -14, 1, 1, PC.eye, 0], [-3, -16, 6, 1, T.light, 0],
      [4, -19, 1, 18, PC.wood], [3, -22 - f, 3, 1, '#5fe07a'], [4, -23 - f, 1, 3, '#5fe07a'], [4, -22 - f, 1, 1, '#d8ffe0', 0], [3, -9, 2, 1, PC.skin, 0]],
    // Horse Archer: the rider's horse, a hooded archer on it with a quiver on the back and a bow held forward.
    horseArcher: (T, f) => [
      ...(f ? [[-7, -6, 2, 5], [-4, -6, 2, 6], [2, -6, 2, 6], [5, -6, 2, 5]] : [[-6, -6, 2, 6], [-3, -6, 2, 5], [3, -6, 2, 5], [4, -6, 2, 6]])
        .map((r) => [...r, PC.horseDark]),
      [-9, -12 + f, 2, 6, PC.horseDark],
      [-7, -11, 13, 5, PC.horse], [-6, -7, 11, 1, PC.horseDark, 0],
      [5, -15 + f, 3, 6, PC.horse], [6, -16 + f, 5, 3, PC.horse], [4, -16 + f, 2, 4, PC.horseDark, 0], [9, -15 + f, 1, 1, '#111', 0],
      [-4, -12, 8, 4, T.main, 0], [-4, -9, 8, 1, T.trim, 0],
      [-5, -21, 2, 6, PC.woodDark], [-5, -23, 1, 2, PC.string, 0], [-4, -23, 1, 2, T.metal, 0],
      [-2, -18, 4, 6, T.main], [-2, -18, 1, 6, T.light, 0],
      [-2, -21, 4, 3, PC.skin], [-2, -23, 4, 2, T.dark], [-2, -21, 1, 2, T.dark, 0], [1, -20, 1, 1, PC.eye, 0],
      [5, -24, 1, 12, PC.woodDark], [4, -25, 1, 1, PC.woodDark], [4, -12, 1, 1, PC.woodDark],
      [f ? 3 : 4, -24, 1, 12, PC.string, 0], [f ? 0 : 2, -18, 7, 1, PC.wood, 0], [f ? 7 : 9, -18, 1, 1, T.metal, 0], [2, -18, 2, 1, PC.skin, 0]],
    // (K5-S) Berserker: bare chest, war paint in the team's colour, an axe in each hand. Crossbow: padded coat, steel cap, a wide
    // crossbow. Bomber: apron and goggles, a lit bomb. Bannerman: a tall war banner. Golem: a mossy stone giant with a
    // team-coloured core. Iron Warlord: black plate, a horned helm, a cloak and a great hammer.
    berserker: (T, f, red) => [...legs(T, f),
      [-3, -10, 6, 6, PC.skin], [-3, -10, 1, 6, '#f6cda6', 0], [-2, -9, 1, 4, T.main, 0], [1, -9, 1, 4, T.main, 0], [-3, -5, 6, 2, '#6b4630'],
      [-2, -13, 4, 3, PC.skin], [-3, -16, 6, 3, '#b5522a'], [-4, -14, 1, 4, '#b5522a'], [2, -13, 1, 1, PC.eye, 0], [0, -11, 3, 1, '#b5522a', 0],
      [5, -16 + f * 2, 1, 9, PC.wood], [6, -16 + f * 2, 3, 4, T.metal], [6, -15 + f * 2, 3, 1, T.trim, 0], [-6, -13 - f, 1, 8, PC.wood], [-9, -13 - f, 3, 4, T.metal]],
    crossbow: (T, f) => [...legs(T, 0),
      [-5, -11, 2, 6, PC.woodDark], [-5, -13, 1, 2, T.metal, 0], [-3, -10, 6, 6, T.dark], [-3, -10, 1, 6, T.main], [-3, -8, 6, 1, T.trim, 0], [-3, -5, 6, 1, PC.woodDark],
      [-2, -13, 4, 3, PC.skin], [-3, -16, 6, 3, T.metal], [-4, -13, 8, 1, T.metalDark, 0], [1, -12, 1, 1, PC.eye, 0],
      [0, -9, 9, 2, PC.wood], [7, -14 + f, 2, 5, PC.woodDark], [7, -7 - f, 2, 4, PC.woodDark], [f ? 4 : 2, -13, 1, 9, PC.string, 0], [f ? 9 : 3, -9, 4, 1, T.metal, 0]],
    bomber: (T, f) => [...legs(T, f),
      [-3, -10, 6, 6, T.main], [-3, -10, 1, 6, T.light], [-1, -10, 4, 7, '#7a5a3a', 0], [-3, -5, 6, 1, PC.woodDark],
      [-2, -13, 4, 3, PC.skin], [-3, -15, 6, 2, '#5a4632'], [0, -13, 3, 1, '#9fe0ff', 0], [-6, -9, 3, 5, '#4a3a2a'], [-5, -8, 1, 1, '#2a2430', 0],
      ...(f ? [[4, -18, 4, 4, '#2a2430'], [6, -20, 1, 2, PC.string], [7, -21, 2, 2, '#ffb03a', 0], [3, -14, 1, 4, PC.skin, 0]] : [[4, -10, 4, 4, '#2a2430'], [6, -12, 1, 2, PC.string], [7, -13, 2, 2, '#ffb03a', 0], [3, -8, 1, 1, PC.skin, 0]])],
    bannerman: (T, f, red) => [...legs(T, f),
      [-3, -10, 6, 6, T.main], [-3, -10, 1, 6, T.light], [-3, -7, 6, 1, T.trim, 0], [-3, -5, 6, 1, PC.woodDark],
      [-2, -13, 4, 3, PC.skin], [-3, -16, 6, 3, T.metal], [-1, -18, 2, 2, T.trim], [1, -13, 1, 1, PC.eye, 0],
      [4, -32, 1, 31, PC.woodDark], [3, -33, 3, 2, T.trim], [-7 - f, -31, 11, 9, T.main], [-7 - f, -31, 11, 1, T.trim, 0], [-7 - f, -23, 11, 1, T.trim, 0], [-4, -29, 4, 4, T.trim, 0], [-3, -28, 2, 2, T.main, 0], [3, -9, 2, 1, PC.skin, 0]],
    golem: (T, f) => [
      [-7, -7 - f, 5, 7, '#6a675f'], [2, -8 + f, 5, 8, '#6a675f'], [-7, -1 - f, 5, 1, '#4c4a44', 0], [2, -1, 5, 1, '#4c4a44', 0],
      [-9, -22, 18, 15, '#7d7a70'], [-9, -22, 18, 2, '#979488', 0], [-9, -22, 2, 15, '#8b887c', 0], [7, -20, 2, 13, '#5e5c55', 0], [-6, -19, 4, 2, '#5f7a3c', 0], [2, -10, 4, 2, '#5f7a3c', 0],
      [-2, -18, 5, 5, T.main], [-1, -17, 3, 3, T.trim, 0], [0, -16, 1, 1, '#fff', 0],
      [-4, -29, 9, 7, '#7d7a70'], [-4, -29, 9, 1, '#979488', 0], [-1, -26, 2, 2, T.light, 0], [3, -26, 2, 2, T.light, 0],
      [-13, -21 + f * 2, 5, 14, '#6f6c63'], [8, -22 - f * 3, 6, 13, '#6f6c63'], [8, -10 - f * 3, 6, 4, '#8b887c'], [-13, -8 + f * 2, 5, 4, '#8b887c']],
    warlord: (T, f) => [
      [-11, -24, 6, 22, T.dark], [-11, -24, 2, 22, T.main, 0],
      [-6, -8 - f, 5, 8, '#2c2a33'], [2, -9 + f, 5, 9, '#2c2a33'], [-6, -1 - f, 5, 1, PC.out, 0],
      [-7, -23, 14, 15, '#3a3843'], [-7, -23, 14, 2, '#5a5766', 0], [-7, -23, 2, 15, '#4a4756', 0], [-3, -20, 6, 9, T.main, 0], [-1, -18, 2, 5, T.trim, 0], [-7, -10, 14, 2, T.trim, 0],
      [-9, -25, 5, 5, '#5a5766'], [5, -25, 5, 5, '#5a5766'], [-10, -27, 1, 3, T.trim], [9, -27, 1, 3, T.trim],
      [-4, -31, 8, 8, '#3a3843'], [-1, -28, 5, 2, '#17131c', 0], [0, -28, 1, 1, '#ff5a2e', 0], [3, -28, 1, 1, '#ff5a2e', 0], [-7, -34, 3, 4, '#e6dfcd'], [4, -34, 3, 4, '#e6dfcd'], [-8, -36, 2, 3, '#e6dfcd'], [6, -36, 2, 3, '#e6dfcd'],
      [11, -28 + f * 4, 2, 24, PC.wood], [8, -32 + f * 4, 9, 7, '#6c6f78'], [8, -32 + f * 4, 9, 1, '#9a9da6', 0], [8, -29 + f * 4, 9, 1, T.trim, 0]],
    rider: (T, f) => [
      ...(f ? [[-7, -6, 2, 5], [-4, -6, 2, 6], [2, -6, 2, 6], [5, -6, 2, 5]] : [[-6, -6, 2, 6], [-3, -6, 2, 5], [3, -6, 2, 5], [4, -6, 2, 6]])
        .map((r) => [...r, PC.horseDark]),
      [-9, -12 + f, 2, 6, PC.horseDark],
      [-7, -11, 13, 5, PC.horse], [-6, -7, 11, 1, PC.horseDark, 0],
      [5, -15 + f, 3, 6, PC.horse], [6, -16 + f, 5, 3, PC.horse], [4, -16 + f, 2, 4, PC.horseDark, 0], [9, -15 + f, 1, 1, '#111', 0],
      [-4, -12, 8, 4, T.main, 0], [-4, -9, 8, 1, T.trim, 0],
      [-6 - f, -18, 3, 7, T.main],
      [-2, -18, 4, 6, T.metal], [-1, -18, 3, 6, T.main, 0],
      [-2, -21, 4, 3, T.metal], [-2, -23, 2, 2, T.light],
      [1, -16, 15, 1, PC.wood], [16, -16, 3, 1, T.metal], [11, -18 + f, 3, 2, T.light, 0]],
  };

  function drawRects(g, rects, x, y, face) {
    const X = (r) => (face > 0 ? x + r[0] : x - r[0] - r[2]);
    g.fillStyle = PC.out;
    for (const r of rects) if ((r[5] === undefined ? 1 : r[5]) === 1) g.fillRect(X(r) - 1, y + r[1] - 1, r[2] + 2, r[3] + 2);
    for (const r of rects) {
      if (r[5] === 2) { g.fillStyle = PC.out; g.fillRect(X(r) - 1, y + r[1] - 1, r[2] + 2, r[3] + 2); }
      g.fillStyle = r[4];
      g.fillRect(X(r), y + r[1], r[2], r[3]);
    }
  }

  // Cached unit image. Draw it at (x - 24, y - 36) so the feet land on (x, y).
  BW.unitSprite = function (unitType, team, f, face, loaded, ench) {
    const look = ench && BW.ENCHANT_LOOK && BW.ENCHANT_LOOK[ench]; // (K5-E: an enchanted troop in its element's colours)
    const key = unitType + '|' + team + '|' + f + '|' + face + (loaded ? '|L' : '') + (look ? '|E' + ench : '');
    let c = cache.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = 48; c.height = 40;
    const st = BW.UNITS[unitType];
    const pal = look ? Object.assign({}, TEAM[team], look) : TEAM[team];
    drawRects(c.getContext('2d'), SPRITES[st.sprite](pal, f, team === 'red', !!loaded), 24, 36, face);
    cache.set(key, c);
    return c;
  };

  // Keep: 48 x 58, draw at (x - 24, y - 54).
  BW.keepSprite = function (team, ruined) {
    const key = 'keep|' + team + '|' + (ruined ? 1 : 0);
    let c = cache.get(key);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = 48; c.height = 58;
    const g = c.getContext('2d'), T = TEAM[team];
    const st = ruined ? '#55524f' : T.stone, sd = ruined ? '#3b3836' : T.stoneDark;
    const rect = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    // outline then fill
    rect(5, 19, 38, 37, PC.out); rect(1, 9, 12, 47, PC.out); rect(35, 9, 12, 47, PC.out);
    rect(6, 20, 36, 35, st); rect(2, 10, 10, 45, st); rect(36, 10, 10, 45, st);
    for (let y = 24; y < 55; y += 6) { rect(6, y, 36, 1, sd); rect(2, y - 3, 10, 1, sd); rect(36, y - 3, 10, 1, sd); }
    for (let x = 2; x < 12; x += 3) rect(x, 7, 2, 3, ruined ? sd : st);
    for (let x = 36; x < 46; x += 3) rect(x, 7, 2, 3, ruined ? sd : st);
    for (let x = 7; x < 42; x += 4) rect(x, 17, 2, 3, st);
    rect(6, 20, 1, 35, shade(st.length === 7 ? st : '#888888', 0.25));
    if (!ruined) {
      rect(19, 40, 10, 15, PC.out); rect(20, 41, 8, 14, PC.woodDark); rect(21, 39, 6, 2, PC.woodDark); rect(24, 41, 1, 14, PC.wood);
      rect(5, 18, 3, 4, PC.eye); rect(39, 18, 3, 4, PC.eye); rect(22, 27, 4, 6, PC.eye);
      rect(23, 0, 1, 17, PC.woodDark);
      rect(24, 1, 10, 7, T.main); rect(24, 1, 10, 1, T.trim); rect(27, 3, 3, 3, T.trim);
      rect(14, 22, 6, 12, T.main); rect(28, 22, 6, 12, T.main); rect(16, 25, 2, 3, T.trim); rect(30, 25, 2, 3, T.trim);
    } else {
      rect(18, 44, 12, 11, PC.out); rect(12, 30, 6, 4, sd); rect(30, 26, 8, 3, sd);
    }
    cache.set(key, c);
    return c;
  };

  // Gold mine: a rocky mound with gold veins. Turns to grey rubble when empty.
  BW.drawMine = function (g, m, t) {
    const x = Math.round(m.x), y = Math.round(m.y), full = m.gold / m.max, empty = m.gold <= 0;
    const rect = (xx, yy, w, h, c) => { g.fillStyle = c; g.fillRect(x + xx, y + yy, w, h); };
    rect(-11, 0, 22, 2, 'rgba(40,40,55,.25)');
    rect(-10, -7, 20, 8, PC.out); rect(-7, -11, 14, 5, PC.out); rect(-3, -14, 7, 4, PC.out);
    const rock = empty ? '#6e6a66' : '#8a7f73', rockL = empty ? '#85817c' : '#a89c8e';
    rect(-9, -6, 18, 6, rock); rect(-6, -10, 12, 5, rock); rect(-2, -13, 5, 4, rock);
    rect(-9, -6, 18, 1, rockL); rect(-6, -10, 12, 1, rockL); rect(-2, -13, 5, 1, rockL);
    rect(-4, -4, 6, 4, PC.eye); rect(-3, -5, 4, 1, PC.eye); // tunnel mouth
    if (!empty) {
      const veins = [[-7, -4], [5, -3], [-4, -9], [3, -8], [0, -12], [7, -5]];
      veins.slice(0, Math.max(1, Math.ceil(full * veins.length))).forEach(([vx, vy], i) => {
        rect(vx, vy, 2, 1, (Math.floor(t * 2 + i) % 4) ? '#ffd84a' : '#fff6b0');
      });
      rect(-8, 3, 16, 2, PC.out); rect(-7, 3, Math.round(14 * full), 1, '#ffd84a');
    }
  };

  BW.drawFlag = function (g, x, y, owner, wave) {
    const col = owner ? TEAM[owner].main : '#e9e6dc', trim = owner ? TEAM[owner].trim : '#b9b4a6';
    g.fillStyle = PC.out; g.fillRect(x - 3, y - 1, 7, 3);
    g.fillStyle = '#8e9098'; g.fillRect(x - 2, y, 5, 1);
    g.fillStyle = PC.woodDark; g.fillRect(x, y - 20, 1, 20);
    g.fillStyle = PC.out; g.fillRect(x + 1, y - 21, 10, 8);
    g.fillStyle = col; g.fillRect(x + 1, y - 20, 9, 6);
    g.fillRect(x + 1 + (wave ? 1 : 0), y - 14, 8, 1);
    g.fillStyle = trim; g.fillRect(x + 4, y - 18, 3, 2);
  };

  /* ---------------- terrain ---------------- */
  const BIOMES = {
    snow:  { base: '#e3eaf3', a: '#cdd8e6', b: '#f8fbfe', path: '#d2d9e2', edge: '#bcc6d3', rock: '#8d939c', tree: 'pine' },
    grass: { base: '#6fae52', a: '#5f9c45', b: '#82c063', path: '#c8a86e', edge: '#a98b55', rock: '#8f9294', tree: 'oak', flowers: ['#f4e04d', '#f28cb1', '#ffffff'] },
    sand:  { base: '#e3c68d', a: '#d4b478', b: '#efdcb0', path: '#cfae72', edge: '#b8955a', rock: '#b08a5a', tree: 'cactus' },
    fen:   { base: '#5f7358', a: '#53664d', b: '#6d8264', path: '#7d7256', edge: '#665c44', rock: '#6f756c', tree: 'oak', flowers: ['#d8d27a', '#b8c8a0'] }, // (K5-R)
    lava:  { base: '#4c4543', a: '#403a38', b: '#5a514d', path: '#6a5d54', edge: '#383230', rock: '#3c3736', tree: 'dead', embers: true }, // (K5-S)
    blight: { base: '#57495a', a: '#4b3f4f', b: '#645568', path: '#4a4048', edge: '#3a3139', rock: '#473d49', tree: 'dead', flowers: ['#8a4a9a', '#b04a5a'] },
    ash:   { base: '#77706a', a: '#6a635d', b: '#857d76', path: '#5d5550', edge: '#4c4540', rock: '#55504c', tree: 'dead', embers: true },
  };

  function tree(g, kind, x, y, R) {
    const px = (xx, yy, w, h, c) => { g.fillStyle = c; g.fillRect(xx, yy, w, h); };
    if (kind === 'pine') {
      const h = 13 + Math.floor(R() * 6), th = Math.floor(h / 3);
      px(x - 1, y - 2, 2, 3, '#4a3220');
      for (let t = 0; t < 3; t++) for (let k = 0; k < th; k++) {
        const half = 1 + Math.floor(k * 0.75) + (2 - t);
        const yy = y - 2 - (3 - t) * th + k + Math.floor(t * th * 0.25);
        px(x - half, yy, half * 2, 1, k === 0 ? '#f2f6fb' : '#20402f');
        px(x - half, yy, 1, 1, '#2e5641');
        if (k % 3 === 1) px(x - half, yy, Math.max(1, half - 1), 1, '#e9eff6');
      }
    } else if (kind === 'oak') {
      px(x - 1, y - 5, 3, 6, '#5a3b22');
      const r = 5 + Math.floor(R() * 3);
      for (let dy = -r; dy <= r; dy++) {
        const w = Math.round(Math.sqrt(r * r - dy * dy));
        px(x - w, y - 6 - r + dy, w * 2 + 1, 1, dy < -r / 3 ? '#4f9a3c' : '#357a2c');
        px(x - w, y - 6 - r + dy, 1, 1, '#2a5f22');
      }
      px(x - 2, y - 8 - r, 3, 2, '#6cb854');
    } else if (kind === 'cactus') {
      const h = 8 + Math.floor(R() * 6);
      px(x - 2, y - h, 4, h, '#3f7d3a'); px(x - 2, y - h, 1, h, '#5a9c50');
      px(x - 5, y - h + 3, 3, 2, '#3f7d3a'); px(x - 5, y - h + 1, 2, 3, '#3f7d3a');
      px(x + 2, y - h + 5, 3, 2, '#3f7d3a'); px(x + 3, y - h + 2, 2, 4, '#3f7d3a');
    } else {
      const h = 10 + Math.floor(R() * 6);
      px(x, y - h, 2, h, '#2e2724');
      px(x - 4, y - h + 3, 4, 1, '#2e2724'); px(x - 4, y - h + 1, 1, 3, '#2e2724');
      px(x + 2, y - h + 5, 4, 1, '#2e2724'); px(x + 5, y - h + 2, 1, 4, '#2e2724');
    }
  }

  // Draws the whole map once into a canvas (big maps stay fast this way).
  BW.buildTerrain = function (map) {
    const c = document.createElement('canvas');
    c.width = map.w; c.height = map.h;
    const g = c.getContext('2d'), B = BIOMES[map.biome] || BIOMES.snow;
    const R = BW._rng(map.w * 7 + map.h);
    g.fillStyle = B.base; g.fillRect(0, 0, map.w, map.h);
    for (let i = 0; i < (map.w * map.h) / 30; i++) {
      g.fillStyle = R() < 0.5 ? B.a : B.b;
      g.fillRect(Math.floor(R() * map.w), Math.floor(R() * map.h), 1 + (R() < 0.25 ? 1 : 0), 1);
    }
    // roads: keep to keep, and out to every flag
    const pts = [];
    const road = (x0, y0, x1, y1, wob) => {
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3), ph = R() * 6;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        pts.push([x0 + (x1 - x0) * t + Math.sin(t * 6 + ph) * wob * 0.3, y0 + (y1 - y0) * t + Math.sin(t * 5 + ph) * wob]);
      }
    };
    const [bx, by] = map.keeps.blue, [rx, ry] = map.keeps.red;
    road(bx, by, rx, ry, 14);
    for (const [fx, fy] of map.flags) {
      let best = pts[0], bd = Infinity;
      for (const p of pts) { const d = Math.hypot(p[0] - fx, p[1] - fy); if (d < bd) { bd = d; best = p; } }
      road(best[0], best[1], fx, fy, 6);
    }
    for (const [x, y] of pts) { g.fillStyle = B.edge; g.fillRect(Math.round(x) - 7, Math.round(y) - 5, 14, 10); }
    for (const [x, y] of pts) { g.fillStyle = B.path; g.fillRect(Math.round(x) - 6, Math.round(y) - 4, 12, 8); }
    for (let i = 0; i < pts.length; i += 2) { g.fillStyle = B.edge; g.fillRect(Math.round(pts[i][0] + (R() - 0.5) * 8), Math.round(pts[i][1] + (R() - 0.5) * 6), 1, 1); }
    // (K5-R) bogs: dark water with a muddy rim, ripples and reeds
    for (const [x0, y0, r] of map.bogs || []) {
      const edge = (a) => r * (0.92 + 0.08 * Math.sin(a * 5 + x0) + 0.05 * Math.sin(a * 9 + y0));
      for (const [k, col] of [[1.06, '#453f2c'], [1, '#33463f'], [0.82, '#2a3b37'], [0.5, '#243330']]) for (let dy = -Math.ceil(r * 1.2); dy <= r * 1.2; dy++) { let w = 0; for (let dx = 0; dx <= r * 1.3; dx++) { if (Math.hypot(dx, dy) <= edge(Math.atan2(dy, dx)) * k) w = dx; } let w2 = 0; for (let dx = 0; dx <= r * 1.3; dx++) if (Math.hypot(dx, dy) <= edge(Math.atan2(dy, -dx)) * k) w2 = dx; if (w + w2 > 0) { g.fillStyle = col; g.fillRect(Math.round(x0 - w2), Math.round(y0 + dy), w + w2, 1); } }
      for (let i = 0; i < r * 0.9; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * r * 0.85; g.fillStyle = R() < 0.7 ? '#4d665c' : '#6a8a78'; g.fillRect(Math.round(x0 + Math.cos(a) * d), Math.round(y0 + Math.sin(a) * d), 2 + Math.floor(R() * 4), 1); }
      for (let i = 0; i < r * 0.8; i++) { const a = R() * 6.283, d = r * (0.8 + R() * 0.25), x = Math.round(x0 + Math.cos(a) * d), y = Math.round(y0 + Math.sin(a) * d), hh = 4 + Math.floor(R() * 4); g.fillStyle = '#7c8a4a'; g.fillRect(x, y - hh, 1, hh); if (R() < 0.4) { g.fillStyle = '#5a3b22'; g.fillRect(x, y - hh - 2, 1, 2); } }
    }
    // (K5-S) fire vents: a cracked ring with a glowing middle
    for (const [x0, y0, r] of map.vents || []) {
      for (let i = 0; i < r * 5; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * r; g.fillStyle = d < r * 0.35 ? (R() < 0.5 ? '#8a3a16' : '#b8521a') : R() < 0.5 ? '#332c2a' : '#2a2422'; g.fillRect(Math.round(x0 + Math.cos(a) * d), Math.round(y0 + Math.sin(a) * d * 0.8), 2, 1); }
      g.fillStyle = '#2a2422'; for (let a = 0; a < 6.283; a += 0.1) g.fillRect(Math.round(x0 + Math.cos(a) * r), Math.round(y0 + Math.sin(a) * r * 0.8), 2, 1);
      for (let k = 0; k < 5; k++) { let x = x0, y = y0; const a = k * 1.257 + x0; for (let d = 0; d < r * 0.75; d += 2) { x += Math.cos(a) * 2 + (R() - 0.5) * 2; y += Math.sin(a) * 1.6 + (R() - 0.5) * 2; g.fillStyle = d < r * 0.4 ? '#ff8a2e' : '#c2410c'; g.fillRect(Math.round(x), Math.round(y), 2, 1); } }
    }
    // flag clearings
    for (const [fx, fy] of map.flags) {
      g.fillStyle = B.edge;
      for (let a = 0; a < 6.283; a += 0.12) g.fillRect(Math.round(fx + Math.cos(a) * BW.FLAG.radius), Math.round(fy + Math.sin(a) * BW.FLAG.radius * 0.8), 2, 1);
    }
    // decorations, kept off the roads, keeps and flags
    const clear = (x, y, roadGap) => {
      for (const k of [map.keeps.blue, map.keeps.red]) if (Math.hypot(k[0] - x, k[1] - y) < 56) return false;
      for (const f of map.flags) if (Math.hypot(f[0] - x, f[1] - y) < 32) return false;
      for (const f of map.mines || []) if (Math.hypot(f[0] - x, f[1] - y) < 26) return false;
      for (const [bx2, by2, r] of map.bogs || []) if (Math.hypot(bx2 - x, by2 - y) < r * 1.12) return false;
      for (let i = 0; i < pts.length; i += 2) if (Math.hypot(pts[i][0] - x, pts[i][1] - y) < roadGap) return false;
      return true;
    };
    const items = [];
    for (let i = 0, tries = 0; i < map.decor.trees && tries < map.decor.trees * 20; tries++) {
      const x = 8 + R() * (map.w - 16), y = 18 + R() * (map.h - 22);
      if (!clear(x, y, 26)) continue;
      items.push({ k: 'tree', x: Math.round(x), y: Math.round(y) });
      if (R() < 0.6) { // little groves
        const x2 = x + (R() - 0.5) * 22, y2 = y + (R() - 0.5) * 14;
        if (clear(x2, y2, 26)) items.push({ k: 'tree', x: Math.round(x2), y: Math.round(y2) });
      }
      i++;
    }
    for (let i = 0, tries = 0; i < map.decor.rocks && tries < 2000; tries++) {
      const x = 6 + R() * (map.w - 12), y = 8 + R() * (map.h - 12);
      if (!clear(x, y, 14)) continue;
      items.push({ k: 'rock', x: Math.round(x), y: Math.round(y) });
      i++;
    }
    if (B.flowers) for (let i = 0; i < (map.w * map.h) / 900; i++) {
      g.fillStyle = B.flowers[Math.floor(R() * B.flowers.length)];
      g.fillRect(Math.floor(R() * map.w), Math.floor(R() * map.h), 1, 1);
    }
    if (B.embers) for (let i = 0; i < (map.w * map.h) / 1400; i++) {
      const x = Math.floor(R() * map.w), y = Math.floor(R() * map.h);
      g.fillStyle = '#3a3330'; g.fillRect(x - 2, y, 6, 1);
      g.fillStyle = R() < 0.5 ? '#ff7b2e' : '#c2410c'; g.fillRect(x, y, 1, 1);
    }
    items.sort((a, b) => a.y - b.y);
    for (const it of items) {
      if (it.k === 'tree') tree(g, B.tree, it.x, it.y, R);
      else {
        const w = 3 + Math.floor(R() * 4);
        g.fillStyle = PC.out; g.fillRect(it.x - 1, it.y - 3, w + 2, 4);
        g.fillStyle = B.rock; g.fillRect(it.x, it.y - 2, w, 3);
        g.fillStyle = shade(B.rock, 0.3); g.fillRect(it.x, it.y - 2, w - 1, 1);
      }
    }
    // dark map edge so the border is clear
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.fillRect(0, 0, map.w, 2); g.fillRect(0, map.h - 2, map.w, 2); g.fillRect(0, 0, 2, map.h); g.fillRect(map.w - 2, 0, 2, map.h);
    return c;
  };

  BW.glow = function (g, x, y, r, color, a) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a == null ? 0.8 : a;
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
  };
})();
