/* Ink Knight (K11-D): the pixel kit and the pixel UI from the pixelgame skill, in "hub mode". Loaded before data.js.
   Everything is inside this one function and goes onto IK.kit, so nothing is added to the page's global scope (the hub loads
   every game into one). What hub mode changes is listed at the top of makeUI below, and in the sound section. */
(function () {
  'use strict';
  const IK = globalThis.IK = globalThis.IK || {};

  /* ---------- the look's fixed colours ---------- */
  const OL = '#06070f';                 // outline and text shadow (every sprite and most text)
  const GOLD = '#ffd23a';               // titles, the hot edge of a panel, main buttons
  const DIM = '#a0a8d0';                // small print in menus
  const MET = ['#4a5266', '#9aa3b5', '#d4dae6']; // metal: dark, mid, light
  // team colours: [dark, mid, light] (Galaxy Ships GS.TEAMS). Team 0 is "you" (blue).
  const TEAMS = [
    ['#1a5a9a', '#3aa8ff', '#a8e0ff'], ['#9a1a2a', '#ff4a5a', '#ffb0b8'], ['#1a7a3a', '#4ae07a', '#b8ffd0'], ['#5a1a9a', '#b05aff', '#e8c0ff'],
    ['#9a5a10', '#ffa23a', '#ffdcaa'], ['#8a1a6a', '#ff5ac8', '#ffc0ec'], ['#7a7a10', '#e8e03a', '#fffab0'], ['#107a7a', '#3ae0d8', '#b8fff8'],
  ];
  // the title's gradient, top pixel row to bottom, and its drop shadow
  const TITLE_ROWS = ['#ffffff', '#d8f0ff', '#9ad8ff', '#5ab0ff', '#3a80e0', '#2a5ab8', '#1a3a8a'], TITLE_SHADOW = '#3a1a6a';

  /* ---------- pixel helpers ---------- */
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const P = (g, x, y, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  function ellipse(g, cx, cy, rx, ry, col) { cx = Math.round(cx); cy = Math.round(cy); g.fillStyle = col; for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.5) * (ry + 0.5))))); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); } }
  const disc = (g, cx, cy, r, col) => { r = Math.max(0, Math.round(r)); ellipse(g, cx, cy, r, r, col); };
  // 4 x 4 Bayer dither: bay(x, y) is 0..1, so `bay(x, y) < f` picks a pixel pattern for f (soft shading with hard pixels)
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bay = (x, y) => (BAY[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

  /* ---------- the Galaxy Ships way to draw things (from its art.js): shapes, not text-row sprites ----------
     Build each object from a few filled shapes in its own space (x forward, y to the side), turn them with it,
     give every outer shape a 1 px OL outline, then fill. Bodies are layered discs: outline, dark, main, a light
     spot up-left, a bright core. That is why its ships look solid and turn smoothly at any angle. */
  function poly(g, pts, col) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } g.fillStyle = col; for (let py = Math.floor(y0); py <= Math.ceil(y1); py++) for (let px = Math.floor(x0); px <= Math.ceil(x1); px++) { const X = px + 0.5, Y = py + 0.5; let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > Y) !== (yj > Y) && X < (xj - xi) * (Y - yi) / (yj - yi) + xi) ins = !ins; } if (ins) g.fillRect(px, py, 1, 1); } }
  const polyOL = (g, pts, col) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) poly(g, pts.map(([x, y]) => [x + dx, y + dy]), OL); poly(g, pts, col); };
  const lp = (x, y, a, pts) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([lx, ly]) => [x + c * lx - s * ly, y + s * lx + c * ly]); };
  // build(g, x, y, a, k, parts): parts = [[points, colour, inner?], ...] in the object's own space, scaled by k.
  // All outlines go down first, then all fills, so parts join cleanly. inner: true = a detail on top (no outline).
  function build(g, x, y, a, k, parts) {
    const P2 = parts.map(([pts, col, inner]) => [lp(x, y, a, pts.map(([u, v]) => [u * k, v * k])), col, inner]);
    for (const [p, , inner] of P2) if (!inner) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) poly(g, p.map(([px, py]) => [px + dx, py + dy]), OL);
    for (const [p, col] of P2) poly(g, p, col);
  }
  // orb(g, x, y, r, [dark, main, light]): a round body the Galaxy Ships way (rim, shade, light spot up-left, white core if core)
  function orb(g, x, y, r, c, core) {
    const xr = Math.round(x), yr = Math.round(y), rr = Math.round(r);
    disc(g, xr, yr, rr + 1, OL); disc(g, xr, yr, rr, c[0]); disc(g, xr - 1, yr - 1, rr - 1, c[1]);
    disc(g, xr - Math.round(r / 2.6), yr - Math.round(r / 2.6), Math.max(1, Math.round(r / 4.5)), c[2]);
    if (core) { disc(g, xr, yr, Math.max(1, Math.round(r / 2.8)), c[0]); disc(g, xr, yr, Math.max(0, Math.round(r / 5)), '#ffffff'); }
  }
  // blob: a soft dithered patch (glow, shadow, light pool); vgrad: a dithered vertical gradient (skies, water, walls)
  function blob(g, cx, cy, rx, ry, col, s) { g.fillStyle = col; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d < 1 && bay(x, y) < (1 - d) * (s || 1)) g.fillRect(x, y, 1, 1); } }
  function vgrad(g, x, y, w, h, cols) { const n = cols.length - 1; for (let j = 0; j < h; j++) { const t = j / Math.max(1, h - 1) * n, i = Math.min(n - 1, Math.floor(t)), f = t - i; for (let k = 0; k < w; k++) { g.fillStyle = bay(x + k, y + j) < f ? cols[i + 1] : cols[i]; g.fillRect(x + k, y + j, 1, 1); } } }
  // movement that reads as alive: anim(t, fps, n) picks an animation frame; bob is a 1 px up-down; squash for landings
  const anim = (t, fps, n) => Math.floor(t * fps) % n;
  const bob = (t, speed, px) => Math.round(Math.sin(t * (speed || 6)) * (px || 1));
  // a white flash for a hit: draw the object again in one colour for a few frames (Galaxy Ships flashes hurt ships)
  function tint(pic, col) { const key = col; pic._t = pic._t || {}; if (pic._t[key]) return pic._t[key]; const [c, x] = mk(pic.width, pic.height); x.drawImage(pic, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height); pic._t[key] = c; return c; }
  // a seeded random (same seed, same picture)
  // rnd(o): the same numbers from a seed kept in o.s, so a saved round (o) keeps its luck when it is continued
  function rnd(o) { o.s = o.s + 0x6D2B79F5 | 0; let t = Math.imul(o.s ^ o.s >>> 15, 1 | o.s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  function rng(seed) { let s = seed | 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- a sprite from text rows, with a 1 px outline (kept once drawn) ----------
     sprite(['.B.', 'BWB'], { B: '#3aa8ff', W: '#fff' }). '.' is empty. The picture is 2 px bigger each way (the outline). */
  const sprites = new Map();
  function sprite(rows, pal) {
    const key = rows.join('|') + JSON.stringify(pal); let c = sprites.get(key); if (c) return c;
    const w = Math.max(...rows.map((r) => r.length)) + 2, h = rows.length + 2; let x; [c, x] = mk(w, h);
    const each = (f) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.' && pal[ch]) f(i + 1, j + 1, pal[ch]); }));
    each((i, j) => { for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) P(x, i + p, j + q, OL); });
    each((i, j, col) => P(x, i, j, col));
    sprites.set(key, c); return c;
  }
  // draw a kept picture centred on x, y (whole pixels only)
  const put = (g, pic, x, y) => g.drawImage(pic, Math.round(x - pic.width / 2), Math.round(y - pic.height / 2));
  // a picture turned by angle a, kept per angle step (Galaxy Ships keeps 48 angles a ship): cheap to draw every frame
  const turns = new Map();
  function turned(pic, a, steps) {
    steps = steps || 48; const k = ((Math.round(a / (Math.PI * 2) * steps) % steps) + steps) % steps; let byPic = turns.get(pic); if (!byPic) turns.set(pic, (byPic = {})); let list = byPic[steps];
    if (!list) byPic[steps] = list = [];
    if (!list[k]) { const s = Math.ceil(Math.hypot(pic.width, pic.height)) + 2, [c, x] = mk(s, s); x.translate(s / 2, s / 2); x.rotate(k / steps * Math.PI * 2); x.drawImage(pic, -pic.width / 2, -pic.height / 2); list[k] = c; }
    return list[k];
  }

  /* ---------- the 5 x 7 pixel font (whole strings kept once drawn). Capitals, digits and the marks in FS below.
     Missing (they draw as a space): & = * " ; @ $ and lower case (made capitals). Write AND, IS, X. ---------- */
  const FS = { A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01110 10001 10000 10000 10000 10001 01110', D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000', G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001', I: '01110 00100 00100 00100 00100 00100 01110', J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111', M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 10001 11001 10101 10011 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000', Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001', S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 10101 01010', X: '10001 10001 01010 00100 01010 10001 10001', Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
    0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00010 00100 01000 11111', 3: '11110 00001 00001 01110 00001 00001 11110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110', 6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100', ' ': '00000 00000 00000 00000 00000 00000 00000',
    '!': '00100 00100 00100 00100 00100 00000 00100', ':': '00000 01100 01100 00000 01100 01100 00000', '-': '00000 00000 00000 11111 00000 00000 00000', '.': '00000 00000 00000 00000 00000 01100 01100', '/': '00001 00001 00010 00100 01000 10000 10000', "'": '00100 00100 01000 00000 00000 00000 00000', '?': '01110 10001 00001 00010 00100 00000 00100', '+': '00000 00100 00100 11111 00100 00100 00000', '>': '01000 00100 00010 00001 00010 00100 01000', '<': '00010 00100 01000 10000 01000 00100 00010', '_': '00000 00000 00000 00000 00000 00000 11111', ',': '00000 00000 00000 00000 01100 00100 01000', '(': '00010 00100 01000 01000 01000 00100 00010', ')': '01000 00100 00010 00010 00010 00100 01000', '[': '01110 01000 01000 01000 01000 01000 01110', ']': '01110 00010 00010 00010 00010 00010 01110', '%': '11001 11010 00010 00100 01000 01011 10011', '#': '01010 11111 01010 01010 01010 11111 01010' };
  FS['&'] = '01100 10010 10100 01000 10101 10010 01101';
  const FONT = {}; for (const k in FS) FONT[k] = FS[k].split(' ').map((v) => parseInt(v, 2));
  // the 3 x 5 small font (4 px a letter), from Galaxy Ships: for TEXT SIZE: SMALL and for words that must fit a button
  const FS3 = { A: '010 101 111 101 101', B: '110 101 110 101 110', C: '011 100 100 100 011', D: '110 101 101 101 110', E: '111 100 110 100 111', F: '111 100 110 100 100', G: '011 100 101 101 011', H: '101 101 111 101 101', I: '111 010 010 010 111', J: '001 001 001 101 010', K: '101 101 110 101 101', L: '100 100 100 100 111', M: '101 111 111 101 101', N: '110 101 101 101 101', O: '010 101 101 101 010', P: '110 101 110 100 100', Q: '010 101 101 110 011', R: '110 101 110 101 101', S: '011 100 010 001 110', T: '111 010 010 010 010', U: '101 101 101 101 111', V: '101 101 101 101 010', W: '101 101 111 111 101', X: '101 101 010 101 101', Y: '101 101 010 010 010', Z: '111 001 010 100 111', '0': '111 101 101 101 111', '1': '010 110 010 010 111', '2': '110 001 010 100 111', '3': '110 001 010 001 110', '4': '101 101 111 001 001', '5': '111 100 110 001 110', '6': '011 100 111 101 111', '7': '111 001 010 010 010', '8': '111 101 111 101 111', '9': '111 101 111 001 110', ' ': '000 000 000 000 000', '!': '010 010 010 000 010', ':': '000 010 000 010 000', '-': '000 000 111 000 000', '.': '000 000 000 000 010', '/': '001 001 010 100 100', '?': '110 001 010 000 010', '+': '000 010 111 010 000', '>': '100 010 001 010 100', '<': '001 010 100 010 001', '_': '000 000 000 000 111', ',': '000 000 000 010 100', '(': '010 100 100 100 010', ')': '010 001 001 001 010', '[': '110 100 100 100 110', ']': '011 001 001 001 011', '%': '101 001 010 100 101', 'x': '000 101 010 101 000', '#': '101 111 101 111 101' };
  FS3["'"] = '010 010 000 000 000'; FS3['&'] = '010 101 010 101 011';
  const FONT3 = {}; for (const k in FS3) FONT3[k] = FS3[k].split(' ').map((v) => parseInt(v, 2));
  const tcache = new Map();
  // a string as a picture: s = pixel size, sh = a 1 px shadow colour (or null)
  function textPic(str, col, s, sh, sm) { // sm: the small font (size 1 only)
    str = String(str).toUpperCase(); s = s || 1; sm = !!sm && s === 1; const key = str + '|' + col + '|' + s + '|' + (sh || '') + (sm ? '|s' : ''); let c = tcache.get(key); if (c) return c;
    if (sm) { let g; [c, g] = mk(Math.max(1, str.length * 4), 8);
      const draw = (ox, oy, colr) => { let x = ox; g.fillStyle = colr; for (const ch of str) { const gl = FONT3[ch] || FONT3[' ']; for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (gl && gl[r] >> (2 - k) & 1) g.fillRect(x + k, oy + 1 + r, 1, 1); x += 4; } };
      if (sh) draw(1, 1, sh); draw(0, 0, col); if (tcache.size > 600) tcache.clear(); tcache.set(key, c); return c; }
    const w = Math.max(1, str.length * 6 * s - s + 1), h = 7 * s + 1; let g; [c, g] = mk(w, h);
    const draw = (ox, oy, colr) => { let x = ox; g.fillStyle = colr; for (const ch of str) { const gl = FONT[ch] || FONT[' ']; for (let r = 0; r < 7; r++) for (let k = 0; k < 5; k++) if (gl[r] >> (4 - k) & 1) g.fillRect(x + k * s, oy + r * s, s, s); x += 6 * s; } };
    if (sh) draw(1, 1, sh); draw(0, 0, col);
    if (tcache.size > 600) tcache.clear(); tcache.set(key, c); return c;
  }
  const tw = (str, s, sm) => (sm && (s || 1) === 1 ? String(str).length * 4 - 1 : String(str).length * 6 * (s || 1) - (s || 1)); // width of a string in pixels
  // draw text. o: { a: 'l' | 'c' | 'r', s: size, sh: shadow colour (null = none; default OL), sm: small font,
  //   fit: the most px it may take (Galaxy Ships K11-B: too long goes to the small font, and if still too long is squeezed, so words never spill out of a button) }
  function text(g, str, x, y, col, o) {
    o = o || {}; const s = o.s || 1, sh = o.sh === undefined ? OL : o.sh; let sm = !!o.sm, w = tw(str, s, sm);
    if (o.fit > 0 && w > o.fit && s === 1 && !sm) { sm = true; w = tw(str, 1, true); }
    const c = textPic(str, col, s, sh, sm), dw = o.fit > 0 && w > o.fit ? Math.max(1, Math.floor(o.fit)) : w, lx = Math.round(o.a === 'c' ? x - dw / 2 : o.a === 'r' ? x - dw : x);
    if (dw === w) g.drawImage(c, lx, Math.round(y)); else g.drawImage(c, 0, 0, c.width, c.height, lx, Math.round(y), Math.round(c.width * dw / w), c.height);
  }
  // big title text: a gradient (one colour a pixel row), an 8-way outline and a drop shadow. x is the middle.
  function bigText(g, str, x, y, s, rows, sh) {
    const key = 'big|' + str + s + rows.join(); let c = tcache.get(key);
    if (!c) { let gg; const w = tw(str, s) + 4, h = 7 * s + 4 + s; [c, gg] = mk(w, h); const up = String(str).toUpperCase();
      const draw = (ox, oy, colFn) => { let cx = ox; for (const ch of up) { const gl = FONT[ch] || FONT[' ']; for (let r = 0; r < 7; r++) for (let k = 0; k < 5; k++) if (gl[r] >> (4 - k) & 1) { gg.fillStyle = colFn(r); gg.fillRect(cx + k * s, oy + r * s, s, s); } cx += 6 * s; } };
      draw(2, 2 + s, () => sh); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) draw(2 + dx, 2 + dy, () => OL); draw(2, 2, (r) => rows[r]);
      tcache.set(key, c); }
    g.drawImage(c, Math.round(x - c.width / 2), Math.round(y));
  }

  /* ---------- UI pieces ---------- */
  // a panel: 1 px edge (gold when hot), dark see-through inside
  // THEME: a game's own panel colours (originality.md: its own accent). Change the values, not panel().
  const THEME = { edge: '#5a6a9a', fill: 'rgba(8,10,28,0.9)', hot: GOLD };
  function panel(g, x, y, w, h, hot) { R(g, x, y, w, h, hot ? THEME.hot : THEME.edge); R(g, x + 1, y + 1, w - 2, h - 2, THEME.fill); }
  // a button { x, y, w, h, label, main, off }. main = the gold one (one a screen: the thing you most likely want)
  function drawBtn(g, q, hot) {
    if (q.off) { panel(g, q.x, q.y, q.w, q.h, false); text(g, q.label, q.x + q.w / 2, q.y + 3, '#4a5272', { a: 'c', sh: null, fit: q.w - 4 }); return; }
    if (q.main) { R(g, q.x - 1, q.y - 1, q.w + 2, q.h + 2, OL); R(g, q.x, q.y, q.w, q.h, hot ? '#fff0a0' : GOLD); R(g, q.x, q.y + q.h - 2, q.w, 2, '#c89a1a'); text(g, q.label, q.x + q.w / 2, q.y + 5, '#2a1a08', { a: 'c', sh: null, fit: q.w - 4 }); return; }
    panel(g, q.x, q.y, q.w, q.h, hot); text(g, q.label, q.x + q.w / 2, q.y + 3, hot ? '#ffffff' : '#c8d0f0', { a: 'c', fit: q.w - 4 });
  }

  /* ---------- the starfield (two layers that scroll at different speeds) ---------- */
  let farSky = null, nearSky = null;
  function starsPic() { // (not called stars: a game function of that name would replace it)
    if (farSky) return;
    const r = rng(77); let g;
    [farSky, g] = mk(512, 512);
    g.fillStyle = '#05060f'; g.fillRect(0, 0, 512, 512);
    for (const [cx, cy, rx, ry, col] of [[130, 150, 170, 120, '#1c0e3a'], [390, 380, 160, 130, '#0a2434'], [140, 150, 90, 60, '#2c1456'], [380, 390, 80, 70, '#12384a'], [420, 90, 90, 70, '#1a1236']])
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.fillStyle = col; for (let y = Math.floor(cy + oy - ry); y <= cy + oy + ry; y++) for (let x = Math.floor(cx + ox - rx); x <= cx + ox + rx; x++) { const d = ((x - cx - ox) / rx) ** 2 + ((y - cy - oy) / ry) ** 2; if (d < 1 && bay(x, y) < (1 - d) * 1.4) g.fillRect(x, y, 1, 1); } }
    for (let i = 0; i < 520; i++) P(g, r() * 512, r() * 512, r() < 0.25 ? '#8a92c8' : '#3a3f6a');
    [nearSky, g] = mk(512, 512);
    for (let i = 0; i < 90; i++) { const x = Math.floor(r() * 512), y = Math.floor(r() * 512); P(g, x, y, '#ffffff'); if (r() < 0.2) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) P(g, x + a, y + b, '#8a92d0'); }
  }
  // fill the view (w x h) with stars seen from camera (cx, cy)
  function space(g, cx, cy, w, h) {
    starsPic();
    for (const [img, k] of [[farSky, 0.3], [nearSky, 0.65]]) {
      const ox = ((-cx * k) % 512 + 512) % 512 - 512, oy = ((-cy * k) % 512 + 512) % 512 - 512;
      for (let x = ox; x < w; x += 512) for (let y = oy; y < h; y += 512) g.drawImage(img, Math.round(x), Math.round(y));
    }
  }

  /* ---------- any other backdrop: two dithered layers that scroll (a meadow, sea, sand, cave...) ----------
     o: { base, blobs: [colours of soft patches], specks: [colours of far bits], dots: [colours of near bits], seed, k: [far, near] speeds }
     ground(b, camX, camY, 320, 180, { base: '#16301a', blobs: ['#1f4a24', '#0f2412'], specks: ['#2c6a30'], dots: ['#ffe03a', '#ff8ad8'] }) */
  const grounds = new Map();
  function ground(g, cx, cy, w, h, o) {
    const key = JSON.stringify(o); let L = grounds.get(key);
    if (!L) {
      const r = rng(o.seed || 77); let far, near, x;
      [far, x] = mk(512, 512); x.fillStyle = o.base; x.fillRect(0, 0, 512, 512);
      (o.blobs || []).forEach((col, n) => { for (let k = 0; k < 3; k++) { const bx = r() * 512, by = r() * 512, rx = 60 + r() * 110, ry = 50 + r() * 90; x.fillStyle = col;
        for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) for (let y = Math.floor(by + oy - ry); y <= by + oy + ry; y++) for (let xx = Math.floor(bx + ox - rx); xx <= bx + ox + rx; xx++) { const d = ((xx - bx - ox) / rx) ** 2 + ((y - by - oy) / ry) ** 2; if (d < 1 && xx >= 0 && y >= 0 && xx < 512 && y < 512 && bay(xx, y) < (1 - d) * 1.4) x.fillRect(xx, y, 1, 1); } } });
      for (let i = 0; i < 520 && o.specks && o.specks.length; i++) P(x, r() * 512, r() * 512, o.specks[i % o.specks.length]);
      [near, x] = mk(512, 512);
      for (let i = 0; i < 90 && o.dots && o.dots.length; i++) P(x, r() * 512, r() * 512, o.dots[i % o.dots.length]);
      grounds.set(key, (L = [far, near]));
    }
    const K = o.k || [0.3, 0.65]; // how fast each layer follows the camera. Under a world with a camera use k: [1, 1] (the ground stays put under things)
    for (const [img, k] of [[L[0], K[0]], [L[1], K[1]]]) {
      const ox = ((-cx * k) % 512 + 512) % 512 - 512, oy = ((-cy * k) % 512 + 512) % 512 - 512;
      for (let xx = ox; xx < w; xx += 512) for (let y = oy; y < h; y += 512) g.drawImage(img, Math.round(xx), Math.round(y));
    }
  }

  /* ---------- more sprite and title tools ---------- */
  // a picture mirrored left-right (side-view things: bees, fish, birds; turned() would put them upside down)
  const flips = new Map();
  function flip(pic) { let c = flips.get(pic); if (c) return c; let x; [c, x] = mk(pic.width, pic.height); x.translate(pic.width, 0); x.scale(-1, 1); x.drawImage(pic, 0, 0); flips.set(pic, c); return c; }
  // title gradients for other themes (7 rows, top to bottom) and their drop shadows: bigText(b, NAME, 160, 16, 3, RAMPS.honey, RAMPS.honeySh)
  const RAMPS = {
    sky: TITLE_ROWS, skySh: TITLE_SHADOW,
    honey: ['#ffffff', '#fff4b0', '#ffe03a', '#ffc04a', '#e89a1a', '#b86a10', '#7a4208'], honeySh: '#3a1a08',
    leaf: ['#ffffff', '#d8ffd0', '#a0f090', '#5ad060', '#30a040', '#1a7a2a', '#0f4a1a'], leafSh: '#0a2a14',
    ember: ['#ffffff', '#ffe0c0', '#ffb07a', '#ff7a4a', '#e04a2a', '#a82a1a', '#6a120e'], emberSh: '#2a0808',
    rose: ['#ffffff', '#ffe0f0', '#ffb0d8', '#ff7ac0', '#e04aa0', '#a82a7a', '#6a124a'], roseSh: '#2a0a24',
    sea: ['#ffffff', '#d0fff8', '#90f0e8', '#4ad8d0', '#20a8b0', '#147a8a', '#0a4a5a'], seaSh: '#06202a',
  };

  /* ---------- .io HUD pieces (sizes from Galaxy Ships) ---------- */
  // a bar: f is 0..1. XP and health bars are 5-8 px high
  function bar(g, x, y, w, h, f, col, back) { R(g, x, y, w, h, OL); R(g, x + 1, y + 1, w - 2, h - 2, back || '#2a3050'); R(g, x + 1, y + 1, Math.round((w - 2) * Math.max(0, Math.min(1, f))), h - 2, col); }
  // stat pips: 2 px wide with a 1 px gap (3 px a pip), 5 px high, n of max lit. Drawn from y + 1, so pass the same y as the text row
  function pips(g, x, y, n, max, col) { for (let k = 0; k < max; k++) R(g, x + k * 3, y + 1, 2, 5, k < n ? col : '#2a3050'); }
  // the scoreboard (top right, 92-126 px wide; a row is 8 px). rows: [{ name, score, col, you }]
  function board(g, x, y, w, title, rows) {
    const h = 13 + rows.length * 8; panel(g, x, y, w, h); text(g, title, x + w / 2, y + 3, GOLD, { a: 'c' });
    rows.forEach((q, i) => { const yy = y + 12 + i * 8; if (q.you) R(g, x + 2, yy - 1, w - 4, 8, '#2a3a6a'); text(g, (i + 1) + ' ' + q.name, x + 4, yy, q.col || '#ffffff', { sh: null }); text(g, String(q.score), x + w - 4, yy, q.you ? GOLD : '#c8d0f0', { a: 'r', sh: null }); });
    return h;
  }
  // the minimap (a bottom corner; 46 px wide, 70 for BIG). world: { w, h }. dots: [{ x, y, col, you }] in world units
  function minimap(g, x, y, w, world, dots) {
    const h = Math.round(w * world.h / world.w); panel(g, x, y, w, h);
    for (const d of dots) { const px = x + 1 + d.x / world.w * (w - 2), py = y + 1 + d.y / world.h * (h - 2); if (d.you) { R(g, px - 1, py - 1, 3, 3, '#ffffff'); P(g, px, py, d.col || GOLD); } else P(g, px, py, d.col || '#c8d0f0'); }
    return h;
  }

  /* ---------- sound made in code (no files). Hub mode: every note goes to IK.out (the game sets it to ctx.audio), so the hub's
     volume sliders and mute work, and the tune plays on the hub's music bus ---------- */
  const SOUND = { sound: true, music: true }; // the game sets these from its settings
  // tone(freq, seconds, 'triangle' | 'square' | 'sawtooth' | 'sine', volume, { delay, slide, music })
  function tone(f, d, type, v, o) {
    o = o || {}; if (!(o.music ? SOUND.music : SOUND.sound) || !IK.out) return;
    try { IK.out.tone({ freq: f, dur: d, type: type || 'triangle', vol: (v || 0.05) * (o.music ? IK.MUSIC_VOL || 1 : 1), delay: o.delay || 0, slide: o.slide || 0, bus: o.music ? 'music' : undefined }); } catch (e) { /* no sound: fine */ }
  }
  // noise(seconds, volume, { delay, f, music }): a burst of noise (the hub's is low-passed at f)
  function noise(d, v, o) {
    o = o || {}; if (!(o.music ? SOUND.music : SOUND.sound) || !IK.out) return;
    try { IK.out.noise({ dur: d, vol: v || 0.05, delay: o.delay || 0, filter: o.f || 1200, bus: o.music ? 'music' : undefined }); } catch (e) { /* no sound: fine */ }
  }
  // the Galaxy Ships sounds
  const SFX = {
    click: () => tone(660, 0.05, 'square', 0.03),
    move: () => tone(520, 0.03, 'square', 0.02),
    coin: () => { tone(988, 0.06, 'square', 0.04); tone(1319, 0.18, 'square', 0.04, { delay: 0.06 }); },
    ding: () => { tone(1175, 0.07, 'triangle', 0.06); tone(1568, 0.14, 'triangle', 0.05, { delay: 0.05 }); },
    thud: () => tone(130, 0.14, 'square', 0.06, { slide: 60 }),
    zap: () => tone(1200, 0.14, 'sawtooth', 0.04, { slide: 240 }),
    buy: () => [659, 784, 1046].forEach((f, i) => tone(f, 0.12, 'square', 0.04, { delay: i * 0.08 })),
    no: () => tone(160, 0.1, 'square', 0.03),
    step: () => noise(0.04, 0.03, { f: 500 }),
    clap: () => noise(0.12, 0.09, { f: 1800, q: 0.6 }),
    splash: () => noise(0.25, 0.05, { f: 700, q: 0.5 }),
    lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.18, 'triangle', 0.05, { delay: i * 0.14 })),
  };


  /* ===================================================================================================================
     PIXEL UI in HUB MODE (from the pixelgame skill's pixelui.js). The same screens and polish, but the hub owns the
     input, the keys, the controller, the save and the pause:
     - input through ctx.input only: actions (rebound in the hub's Settings > Controls), mouse x / y / wheel in the hub's
       960 x 540 units (divided down to 320 x 180 here), Mouse0 / Mouse2 as keys. No window or canvas listeners.
     - the controller is the hub's (core/pad.js): in menus it puts its cursor on padSpots() and A holds the action that is on
       Mouse0 (cfg.act.click), so a button fires on that action. No gamepad polling and no hint bar here (the hub has one).
     - no KEYS tab of its own: a KEYS tab lists the real keys (ctx.input.label) and opens the hub's pause (CONTROLS is there).
     - the save is ctx.save (one object under cfg.key), not the browser's own storage.
     cfg: { ctx, key, rows, tabs, pieces, data, keyList: [[name, action]], act: { ok, back, tabL, tabR, click, alt }, onOpt, quiet, tipY, blinkPiece }
     =================================================================================================================== */
  function makeUI(cfg) {
    const ctx = cfg.ctx, inp = ctx.input, ZK = 3; // (K11-O: the picture's size is IK.VW x IK.VH, read live; 3 screen px a pixel)
    const ACTS = Object.assign({ ok: ['ok'], back: ['back'], tabL: ['tabL'], tabR: ['tabR'], click: 'draw', alt: 'erase' }, cfg.act || {});
    const clone = (v) => JSON.parse(JSON.stringify(v));

    /* ---------- the save (ctx.save) ---------- */
    const KEY = cfg.key || 'ui';
    const SEE = [0, 25, 50, 75], SEE_MAX = 90;
    const OPT0 = { sound: true, music: true, shake: 'full', hudSize: 'normal', see: 0, textSize: 'normal', blink: 'on', tips: 'full', tipSize: 'normal', side: 'right' };
    const extraTabs = cfg.tabs || [];
    [...(cfg.rows || []), ...extraTabs.flatMap((tb) => tb.rows)].forEach((r) => { if (r.k) OPT0[r.k] = r.def !== undefined ? r.def : r.vals[0]; });
    (cfg.pieces || []).forEach((p) => { OPT0['hud_' + p.id] = p.def !== false; });
    const fresh = () => ({ v: 1, opts: Object.assign({}, OPT0), seen: {}, run: null, data: clone(cfg.data || {}) });
    // saved data over the defaults, all the way down, so a new key in cfg.data appears in old saves too
    function deep(def, got) { if (!got || typeof got !== 'object' || Array.isArray(def) || typeof def !== 'object' || def === null) return got === undefined ? def : got; const out = Object.assign({}, got); for (const k in def) out[k] = deep(def[k], got[k]); return out; }
    function load() {
      try {
        const d = ctx.save.get(KEY, null); if (!d || typeof d !== 'object') return fresh();
        const f = fresh(); return { v: 1, opts: Object.assign(f.opts, d.opts), seen: Object.assign({}, d.seen), run: d.run ? clone(d.run) : null, data: deep(f.data, clone(d.data || {})) };
      } catch (e) { return fresh(); }
    }
    const S = load(), o = S.opts;
    const store = () => { try { ctx.save.set(KEY, clone(S)); } catch (e) { /* nothing to save into: fine */ } }; // a copy: later changes don't leak into the save
    const syncSound = () => { SOUND.sound = o.sound; SOUND.music = o.music; };
    syncSound();

    /* ---------- input: the hub's actions ---------- */
    let eaten = false; // consume(): no more presses this step (the hub clears them itself after the step)
    const list = (a) => (Array.isArray(a) ? a : [a]);
    const down = (a) => list(a).some((x) => inp.isDown(x));
    const pressed = (a) => !eaten && list(a).some((x) => inp.wasPressed(x));
    const ARROW = { '↑': 'UP', '↓': 'DOWN', '←': 'LEFT', '→': 'RIGHT', '—': '-' };
    // the key (or controller button) an action is on, in capitals for the pixel font
    const keyOf = (a) => String(inp.label(a) || '-').replace(/[↑↓←→—]/g, (c) => ARROW[c]).toUpperCase();
    const mouse = { x: 0, y: 0, inside: false, moved: false, click: false, rclick: false, down: false, rdown: false, wheel: 0 };
    let lmx = null, lmy = null, l0 = false, l2 = false;
    function readMouse() {
      const m = inp.mouse, x = m.x / ZK, y = m.y / ZK;
      if (lmx !== null && (x !== lmx || y !== lmy)) mouse.moved = true; // (the hub's controller cursor moves it too: no mousemove event needed)
      lmx = x; lmy = y; mouse.x = x; mouse.y = y; mouse.inside = !!m.inside && x >= 0 && y >= 0 && x < IK.VW && y < IK.VH;
      const d0 = inp.keyDown('Mouse0'), d2 = inp.keyDown('Mouse2');
      mouse.click = (d0 && !l0) || pressed(ACTS.click); mouse.rclick = (d2 && !l2) || pressed(ACTS.alt);
      mouse.down = d0 || down(ACTS.click); mouse.rdown = d2 || down(ACTS.alt); l0 = d0; l2 = d2; mouse.wheel = m.wheel || 0;
    }
    const stick = () => { // the left stick (when the hub lets the game read it), or the move keys as -1 / 0 / 1
      const s = inp.sticks; if (s && (s.l.x || s.l.y)) return { x: s.l.x, y: s.l.y, pad: true };
      return { x: (down('right') ? 1 : 0) - (down('left') ? 1 : 0), y: (down('down') ? 1 : 0) - (down('up') ? 1 : 0), pad: false };
    };
    const stick2 = () => { const s = inp.sticks; return s ? { x: s.r.x, y: s.r.y } : { x: 0, y: 0 }; }; // the right stick (aiming)
    function consume() { eaten = true; mouse.click = false; mouse.rclick = false; }

    /* ---------- buttons are data ---------- */
    let btns = [], foc = 0, layoutFn = () => {}, rep = null, set = null, arm = 0, sig = '';
    const btn = (q) => { if (q.id === undefined) q.id = q.label; btns.push(q); return q; };
    const inB = (q) => mouse.x >= q.x && mouse.x <= q.x + q.w && mouse.y >= q.y && mouse.y <= q.y + q.h;
    const hov = () => (mouse.inside ? btns.findIndex((q) => !q.off && inB(q)) : -1);
    const hot = () => (mouse.moved ? hov() : foc);
    function relayout() {
      const keep = btns[foc] && btns[foc].id; btns = [];
      if (set) setLayout(); else layoutFn();
      const ns = btns.map((q) => q.id).join('|'); if (!set && ns !== sig && !btns.some((q) => q.id === keep)) arm = 0.3; sig = ns; // a new screen: its buttons wake after 0.3 s, so a key held from play can't press them
      const i = btns.findIndex((q) => q.id === keep && !q.off);
      foc = i >= 0 ? i : Math.max(0, btns.findIndex((q) => !q.off && !q.tab));
    }
    function nav(dt) {
      const live = btns.map((q, i) => i).filter((i) => !btns[i].off); if (!live.length) return;
      if (arm > 0) { arm -= dt; consume(); return; }
      if (!live.includes(foc)) foc = live[0];
      const f = btns[foc], h = hov();
      if (mouse.moved && h >= 0) foc = h;
      const lr = (pressed('right') ? 1 : 0) - (pressed('left') ? 1 : 0), ud = (pressed('down') ? 1 : 0) - (pressed('up') ? 1 : 0);
      if (lr && f.lr) { f.lr(lr); SFX.click(); consume(); return; }
      const step = ud || lr;
      if (step) { foc = live[(live.indexOf(foc) + step + live.length) % live.length]; mouse.moved = false; SFX.move(); consume(); return; }
      if (mouse.rclick && h >= 0 && btns[h].lr) { btns[h].lr(-1); SFX.click(); consume(); return; }
      // hold - or + : after 0.35 s it repeats
      const held = h >= 0 && btns[h].rep && mouse.down ? btns[h] : f.rep && down(ACTS.ok) && !mouse.moved ? f : null;
      if (held) { if (!rep || rep.id !== held.id) rep = { id: held.id, t: 0.35 }; else if ((rep.t -= dt) <= 0) { rep.t = 0.05; held.fn(); } } else rep = null;
      if (mouse.click && h >= 0) { SFX.click(); const q = btns[h]; consume(); q.fn(); return; }
      if (pressed(ACTS.ok)) { SFX.click(); consume(); f.fn(); }
    }

    /* ---------- SETTINGS: a side panel with tabs over the live game ---------- */
    // (K11-S) upright on a phone the panel is as wide as the picture, with thumb-size rows
    const tl = () => IK.VH > IK.VW, pw = () => (tl() ? IK.VW - 4 : 130), px = () => (tl() || o.side === 'left' ? 2 : IK.VW - pw() - 2);
    const cyc = (k, name, vals, names, more) => Object.assign({ k, name, vals, names }, more || {});
    const ONOFF = [[true, false], ['ON', 'OFF']];
    const TABS = () => [
      { name: 'GAME', rows: [...(cfg.rows || []),
        cyc('sound', 'SOUND', ...ONOFF, { tip: 'SOUND EFFECTS. THE HUB SETS HOW LOUD' }), cyc('music', 'MUSIC', ...ONOFF, { tip: 'THE TUNE. THE HUB SETS HOW LOUD' }),
        cyc('shake', 'SCREEN SHAKE', ['full', 'low', 'off'], ['FULL', 'LOW', 'OFF'], { tip: 'ONLY THE WORLD SHAKES, NEVER THE HUD. REDUCE MOTION IN THE HUB TURNS IT OFF' })] },
      ...extraTabs,
      { name: 'HUD', rows: [
        cyc('hudSize', 'HUD SIZE', ['small', 'normal', 'big'], ['SMALL', 'NORMAL', 'BIG'], { hl: '*', tip: 'HOW BIG THE HUD IS' }),
        { see: true, hl: '*', tip: 'SEE THE GAME THROUGH THE HUD. HOLD - OR +' },
        cyc('textSize', 'TEXT SIZE', ['normal', 'hud', 'menus', 'all'], ['NORMAL', 'SMALL HUD', 'SMALL MENUS', 'SMALL'], { hl: '*', tip: 'SMALL TEXT FITS MORE' }),
        cyc('blink', 'BLINK', ['on', 'steady', 'off'], ['ON', 'STEADY', 'OFF'], { hl: cfg.blinkPiece, tip: 'WARNINGS FLASH, STAY LIT, OR DON\'T SHOW' }),
        ...(cfg.pieces || []).map((p) => cyc('hud_' + p.id, p.name, ...ONOFF, { hl: p.id, tip: p.tip || 'SHOW OR HIDE THIS PART OF THE HUD' }))] },
      { name: 'TIPS', rows: [
        cyc('tips', 'TIPS', ['full', 'short', 'off'], ['FULL', 'SHORT', 'OFF'], { tip: 'HELP THAT POPS UP THE FIRST TIME' }),
        cyc('tipSize', 'TIP SIZE', ['normal', 'small'], ['NORMAL', 'SMALL'], { tip: 'HOW BIG TIPS ARE' }),
        { act: 'SHOW ALL TIPS AGAIN', fn: () => { S.seen = {}; store(); showTip({ id: '_again', s: 'TIPS WILL SHOW AGAIN' }); }, tip: 'FORGETS WHICH TIPS YOU SAW' }] },
      { name: 'KEYS', keys: true }, // (hub mode: the hub rebinds; this tab shows the keys and opens its pause menu)
    ];
    // openSettings(onBack, 'KEYS') opens on that tab
    function openSettings(onBack, tab) { const i = tab ? TABS().findIndex((q) => q.name === tab) : 0; set = { tab: Math.max(0, i), peek: false, sure: 0, back: onBack }; foc = 0; relayout(); }
    function closeSettings() { const f = set.back; set = null; foc = 0; consume(); relayout(); if (f) f(); }
    function change(k, v) { o[k] = v; store(); syncSound(); if (cfg.onOpt) cfg.onOpt(k, v); relayout(); }
    function seeSet(v) { change('see', Math.max(0, Math.min(SEE_MAX, v))); }
    function setLayout() {
      if (set.peek) { btn({ x: 0, y: 0, w: IK.VW, h: IK.VH, id: 'peek', label: '', ghost: true, fn: () => { set.peek = false; relayout(); } }); return; }
      const X = px(), PW = pw(), RW = PW - 6, tabs = TABS(), tw0 = Math.floor(RW / tabs.length), T = tabs[set.tab], big = tl();
      const y0 = big ? 46 : 29, rows = T.keys ? 1 + (cfg.keyList || []).length : T.rows.length, step0 = big ? Math.max(12, Math.min(28, Math.floor((IK.VH - 80 - y0) / rows))) : 12, rh = step0 - (big ? 3 : 1), sq = big ? 34 : 14;
      tabs.forEach((tb, i) => btn({ x: X + 3 + i * tw0, y: 15, w: tw0 - 1, h: big ? 26 : 11, id: 'tab' + i, label: tb.name, tab: i === set.tab, isTab: true, fn: () => { set.tab = i; relayout(); } }));
      let n = 0; const Y = () => y0 + n++ * step0;
      if (T.keys) {
        btn({ x: X + 3, y: Y(), w: RW, h: rh, id: 'keyhub', label: 'CHANGE KEYS: PAUSE > CONTROLS', main: true, tip: 'THE HUB SETS EVERY KEY AND CONTROLLER BUTTON. THIS OPENS ITS PAUSE MENU: PICK CONTROLS', fn: () => ctx.pause() });
        for (const [name, a] of cfg.keyList || []) btn({ x: X + 3, y: Y(), w: RW, h: rh, id: 'key' + a, label: name + ': ' + keyOf(a), off: true });
      } else for (const r of T.rows) {
        if (r.see) {
          const y = Y();
          btn({ x: X + 3, y, w: sq, h: rh, id: 'see-', label: '-', rep: true, hl: r.hl, tip: r.tip, off: o.see <= 0, fn: () => seeSet(o.see - 1) });
          btn({ x: X + 4 + sq, y, w: RW - 2 - 2 * sq, h: rh, id: 'see', label: 'SEE-THRU: ' + o.see + '%', hl: r.hl, tip: r.tip, lr: (d) => seeSet(o.see + d * 5), fn: () => { const v = SEE.find((q) => q > o.see); seeSet(v == null ? 0 : v); } });
          btn({ x: X + 3 + RW - sq, y, w: sq, h: rh, id: 'see+', label: '+', rep: true, hl: r.hl, tip: r.tip, off: o.see >= SEE_MAX, fn: () => seeSet(o.see + 1) });
          continue;
        }
        if (r.act) { btn({ x: X + 3, y: Y(), w: RW, h: rh, id: r.act, label: r.act, main: r.main, tip: r.tip, fn: () => { r.fn(); relayout(); } }); continue; }
        const i = Math.max(0, r.vals.indexOf(o[r.k])), step = (d) => change(r.k, r.vals[(i + d + r.vals.length) % r.vals.length]);
        btn({ x: X + 3, y: Y(), w: RW, h: rh, id: r.k, label: r.name + ': ' + r.names[i], hl: r.hl, tip: r.tip, lr: step, fn: () => step(1) });
      }
      // one font size per list: if any row needs the small font to fit, all rows (and all tabs) use it
      for (const grp of [btns.filter((q) => q.isTab), btns.filter((q) => !q.isTab && q.w > 40)]) if (grp.some((q) => tw(q.label, 1) > q.w - 4)) grp.forEach((q) => { q.sm = true; });
      const by = IK.VH - (big ? 34 : 15), bh = big ? 28 : 11, b3 = Math.floor((RW - 6) / 3);
      btn({ x: X + 3, y: by, w: big ? b3 : 42, h: bh, id: 'reset', label: set.sure > 0 ? 'SURE?' : 'RESET ALL', tip: 'EVERY SETTING BACK TO START (KEYS ARE THE HUB\'S)', fn: () => { if (!(set.sure > 0)) { set.sure = 3; relayout(); return; } set.sure = 0; Object.assign(o, OPT0); store(); syncSound(); if (cfg.onOpt) cfg.onOpt('*'); relayout(); } });
      btn({ x: X + (big ? 6 + b3 : 47), y: by, w: big ? b3 : 28, h: bh, id: 'peek', label: 'PEEK', tip: 'HIDE THIS PANEL TO SEE IT ALL', fn: () => { set.peek = true; relayout(); } });
      if (!big) btn({ x: X + 77, y: by, w: 14, h: 11, id: 'side', label: o.side === 'left' ? '>' : '<', tip: 'MOVE THIS PANEL TO THE OTHER SIDE', fn: () => change('side', o.side === 'left' ? 'right' : 'left') });
      btn({ x: X + (big ? 9 + b3 * 2 : 93), y: by, w: big ? b3 : PW - 96, h: bh, id: 'back', label: 'BACK', fn: closeSettings });
    }

    /* ---------- the HUD layer ---------- */
    const [hudC, H] = mk(360, 560), pk = {}; // (big enough for any shape; only the top left IK.VW x IK.VH is used)
    function hudBegin() { H.clearRect(0, 0, hudC.width, hudC.height); for (const k in pk) delete pk[k]; }
    const on = (id) => o['hud_' + id] !== false;
    function piece(id, x, y, w, h) { (pk[id] = pk[id] || []).push({ x, y, w, h }); } // call it more than once for a piece in several parts
    function hudEnd(g) { g.globalAlpha = 1 - o.see / 100; g.drawImage(hudC, 0, 0); g.globalAlpha = 1; }
    // what the HUD settings mean for drawing: k scales bars and gaps, s is the size of the one big number, sm = small font
    const hs = () => ({ k: { small: 0.75, normal: 1, big: 1.5 }[o.hudSize], s: o.hudSize === 'big' ? 2 : 1, sm: o.hudSize === 'small' || o.textSize === 'hud' || o.textSize === 'all' });
    const msm = () => o.textSize === 'menus' || o.textSize === 'all';
    const blink = (t) => (o.blink === 'on' ? Math.floor(t * 4) % 2 === 0 : o.blink === 'steady'); // draw the warning now?
    const shakeK = () => (ctx.reduceMotion ? 0 : ({ full: 1, low: 0.4, off: 0 })[o.shake] || 0); // (hub mode: Reduce Motion turns it off)
    function ants(g, r, t) { // marching gold ants round a box
      const c = Math.floor(t * 8) % 4, x0 = Math.round(r.x) - 2, y0 = Math.round(r.y) - 2, x1 = Math.round(r.x + r.w) + 1, y1 = Math.round(r.y + r.h) + 1;
      for (let i = x0; i <= x1; i++) { const col = (i + c) % 4 < 2 ? GOLD : OL; P(g, i, y0, col); P(g, i, y1, col); }
      for (let j = y0; j <= y1; j++) { const col = (j + c) % 4 < 2 ? GOLD : OL; P(g, x0, j, col); P(g, x1, j, col); }
    }

    /* ---------- tips: once each; FULL / SHORT / OFF ---------- */
    const tipQ = []; let tipNow = null, tipHold = false; const tipY = cfg.tipY != null ? cfg.tipY : 34;
    function showTip(q) { q.t = 2.5 + q.s.length * 0.05; tipNow = q; }
    function tip(id, full, short) { if (o.tips === 'off' || S.seen[id] || (tipNow && tipNow.id === id) || tipQ.some((q) => q.id === id)) return; tipQ.push({ id, s: o.tips === 'short' && short ? short : full }); }
    function wrap(str, w, sm) { const out = []; let line = ''; for (const wd of str.split(' ')) { const tr = line ? line + ' ' + wd : wd; if (tw(tr, 1, sm) > w && line) { out.push(line); line = wd; } else line = tr; } if (line) out.push(line); return out; }
    function tipBox(g, str, cx, y, w) {
      const sm = o.tipSize === 'small', L = wrap(str, w, sm), lh = sm ? 7 : 9, bw = Math.max(...L.map((l) => tw(l, 1, sm))) + 10, bh = L.length * lh + 6;
      panel(g, Math.round(cx - bw / 2), y, bw, bh, true); L.forEach((l, i) => text(g, l, cx, y + 4 + i * lh, '#ffffff', { a: 'c', sm }));
    }

    /* ---------- each fixed step ---------- */
    function update(dt) {
      eaten = false; readMouse();
      if (set) {
        if (set.sure > 0 && (set.sure -= dt) <= 0) { set.sure = 0; relayout(); }
        if (pressed(ACTS.back)) { SFX.click(); if (set.peek) { set.peek = false; consume(); relayout(); } else closeSettings(); return; }
        const d = (pressed(ACTS.tabR) ? 1 : 0) - (pressed(ACTS.tabL) ? 1 : 0);
        if (d) { const n = TABS().length; set.tab = (set.tab + d + n) % n; SFX.move(); consume(); relayout(); return; }
      }
      if (btns.length) nav(dt);
      if (!set && !tipHold && !(cfg.quiet && cfg.quiet())) {
        if (!tipNow && tipQ.length) showTip(tipQ.shift());
        if (tipNow && (tipNow.t -= dt) <= 0) { if (tipNow.id[0] !== '_') { S.seen[tipNow.id] = 1; store(); } tipNow = null; }
      }
    }
    function end() { mouse.click = false; mouse.rclick = false; mouse.wheel = 0; }

    /* ---------- drawing (call last) ---------- */
    let T = 0;
    function drawB(g, q, h) {
      if (q.ghost) return;
      const sm = msm() || !!q.sm, th = sm ? 5 : 7, ty = q.y + Math.round((q.h - th) / 2) - (q.main ? 1 : 0), cx = q.x + q.w / 2, fit = q.w - 4;
      if (q.main && !q.off) { R(g, q.x - 1, q.y - 1, q.w + 2, q.h + 2, OL); R(g, q.x, q.y, q.w, q.h, h ? '#fff0a0' : GOLD); R(g, q.x, q.y + q.h - 2, q.w, 2, '#c89a1a'); text(g, q.label, cx, ty, '#2a1a08', { a: 'c', sh: null, fit, sm }); return; }
      panel(g, q.x, q.y, q.w, q.h, h || q.tab);
      const col = q.off ? '#4a5272' : q.tab ? GOLD : q.blink ? (Math.floor(T * 4) % 2 ? GOLD : '#ffffff') : h ? '#ffffff' : '#c8d0f0';
      text(g, q.label, cx, ty, q.off && q.id.startsWith('key') ? '#8a8aa8' : col, { a: 'c', fit, sm, sh: q.off ? null : undefined });
    }
    function draw(g, t) {
      T = t; const h = hot();
      if (set && !set.peek) { const X = px(); panel(g, X, 1, pw(), IK.VH - 2); text(g, 'SETTINGS', X + 5, 5, GOLD, { sm: msm() }); }
      btns.forEach((q, i) => drawB(g, q, i === h));
      if (set && set.peek) text(g, 'CLICK ANYWHERE TO GO BACK', IK.VW / 2, IK.VH - 10, GOLD, { a: 'c' });
      if (set && !set.peek && h >= 0) {
        const q = btns[h];
        let under = false; const X = px(), PW = pw();
        if (tl()) { if (q.tip && o.tips !== 'off') tipBox(g, q.tip, IK.VW / 2, IK.VH - 70, IK.VW - 24); return; } // (K11-S: nothing shows beside the panel)
        if (q.hl) for (const id in pk) if (q.hl === '*' || q.hl === id) for (const p of pk[id]) { if (q.hl !== '*' && p.x + p.w > X && p.x < X + PW) under = true; else ants(g, p, t); }
        const words = under ? 'IT IS BEHIND THIS PANEL: PRESS ' + (o.side === 'left' ? '>' : '<') + ' OR PEEK' : q.tip;
        if (words && (o.tips !== 'off' || under)) { const free = o.side === 'left' ? (PW + IK.VW) / 2 : (IK.VW - PW) / 2; tipBox(g, words, free, IK.VH - 30, IK.VW - PW - 30); }
      }
      if (!set && tipNow && !tipHold && !(cfg.quiet && cfg.quiet())) tipBox(g, tipNow.s, IK.VW / 2, tipY, 220); // cfg.quiet(): true on end screens, shops, cut-scenes
    }

    return {
      S, o, store, get data() { return S.data; },
      down, pressed, stick, stick2, mouse, consume, keyOf,
      btn, relayout, setLayout: (fn) => { layoutFn = fn; relayout(); }, get btns() { return btns; },
      // the live buttons in the hub's units, for padSpots() (the controller's d-pad jumps between them)
      spots: () => btns.filter((q) => !q.off).map((q) => ({ x: q.x * ZK, y: q.y * ZK, w: q.w * ZK, h: q.h * ZK })),
      openSettings, closeSettings, get inSettings() { return !!set; },
      H, hudBegin, hudEnd, piece, on, hs, msm, blink, shakeK,
      tip, holdTips: (v) => { tipHold = !!v; }, seenTip: (id) => { S.seen[id] = 1; store(); }, clearTips: () => { tipQ.length = 0; tipNow = null; },
      hot: () => btns[hot()] || null, get arming() { return arm > 0; },
      saveRun: (r) => { S.run = clone(r); store(); }, clearRun: () => { S.run = null; store(); }, get run() { return S.run; },
      update, end, draw,
    };
  }

  IK.kit = { OL, GOLD, DIM, MET, TEAMS, TITLE_ROWS, mk, R, P, ellipse, disc, BAY, poly, polyOL, lp, build, orb, blob, vgrad, anim, bob, tint, rnd, rng, sprite, put, turned, FONT, FONT3, textPic, tw, text, bigText, THEME, panel, drawBtn, starsPic, space, ground, flip, RAMPS, bar, pips, board, minimap, SOUND, tone, noise, SFX, bay, TITLE_SHADOW, makeUI };
})();
