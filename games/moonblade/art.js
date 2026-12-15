/* Moonblade (K8-H) - the drawing: a pixel font, the four stages and the title (drawn once, then kept), the shadow ninjas
   and their poses, weapons and thrown things. Everything is drawn into the 320 x 180 picture. */
(function (root) {
  'use strict';
  const MB = root.MB, A = MB.art = {};
  const { INK, GLINT } = MB.px;
  A.INK = INK;

  /* ---------- pixel helpers ---------- */
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };
  // (K9-J) the pixel tools and the fighters themselves are painted by sim.js (MB.px, MB.paint): the hits are tested on the very same pixels
  const { R, P, disc, poly, line } = MB.px; Object.assign(A, MB.px);
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bay = (x, y) => (BAY[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  const vgrad = (g, x, y, w, h, cols) => { const n = cols.length - 1; for (let j = 0; j < h; j++) { const t = n ? j / (h - 1) * n : 0, i = Math.min(n - 1, Math.floor(t)), f = t - i; for (let k = 0; k < w; k++) { g.fillStyle = n && bay(x + k, y + j) < f ? cols[i + 1] : cols[Math.max(0, i)]; g.fillRect(x + k, y + j, 1, 1); } } };
  const blob = A.blob = (g, cx, cy, rx, ry, col, s) => { g.fillStyle = col; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d < 1 && bay(x, y) < (1 - d) * s) g.fillRect(x, y, 1, 1); } };
  const rng = (seed) => { let s = seed | 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  /* ---------- pixel font (5 x 7) ---------- */
  const FONT_SRC = {
    A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01110 10001 10000 10000 10000 10001 01110',
    D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000',
    G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001', I: '01110 00100 00100 00100 00100 00100 01110',
    J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111',
    M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 10001 11001 10101 10011 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110',
    P: '11110 10001 10001 11110 10000 10000 10000', Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001',
    S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110',
    V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 10101 01010', X: '10001 10001 01010 00100 01010 10001 10001',
    Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
    0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00010 00100 01000 11111',
    3: '11110 00001 00001 01110 00001 00001 11110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110',
    6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110',
    9: '01110 10001 10001 01111 00001 00010 01100', ' ': '00000 00000 00000 00000 00000 00000 00000',
    '!': '00100 00100 00100 00100 00100 00000 00100', ':': '00000 01100 01100 00000 01100 01100 00000', '-': '00000 00000 00000 11111 00000 00000 00000',
    '.': '00000 00000 00000 00000 00000 01100 01100', ',': '00000 00000 00000 00000 01100 00100 01000', ';': '00000 01100 01100 00000 01100 00100 01000',
    '+': '00000 00100 00100 11111 00100 00100 00000', '<': '00010 00100 01000 10000 01000 00100 00010', '>': '01000 00100 00010 00001 00010 00100 01000',
    '/': '00001 00001 00010 00100 01000 10000 10000', "'": '00100 00100 01000 00000 00000 00000 00000', '?': '01110 10001 00001 00010 00100 00000 00100',
    '(': '00010 00100 01000 01000 01000 00100 00010', ')': '01000 00100 00010 00010 00010 00100 01000', '%': '11001 11010 00010 00100 01000 01011 10011',
  };
  const FONT = {}; for (const k in FONT_SRC) FONT[k] = FONT_SRC[k].split(' ').map((b) => parseInt(b, 2));
  const glyphs = (g, s, x, y, sc, col) => { let cx = Math.round(x); g.fillStyle = col; for (const ch of s) { const gl = FONT[ch] || FONT[' ']; for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (gl[r] >> (4 - c) & 1) g.fillRect(cx + c * sc, Math.round(y) + r * sc, sc, sc); cx += 6 * sc; } };
  A.tw = (s, sc = 1) => String(s).length * 6 * sc - sc;
  // say(g, text, x, y, colour, { a: 'c' | 'r', s: size, sh: shadow colour or null, ol: outline colour })
  // (K10-R) words are painted once and kept: a fight drew more than 3000 little squares a frame for its words alone
  const words = new Map(), WORDS = 600;
  A.say = (g, s, x, y, col, o = {}) => {
    s = String(s).toUpperCase(); if (!s) return; const sc = o.s || 1, w = A.tw(s, sc); if (o.a === 'c') x -= w / 2; else if (o.a === 'r') x -= w; x = Math.round(x); y = Math.round(y);
    const key = s + '|' + col + '|' + sc + '|' + (o.sh === undefined ? '' : o.sh) + '|' + (o.ol || ''); let c = words.get(key);
    if (c) words.delete(key); else { const [cv, q] = mk(w + 2 + sc, 7 * sc + 2); paintWord(q, s, 1, 1, sc, col, o); c = cv; if (words.size >= WORDS) words.delete(words.keys().next().value); }
    words.set(key, c); g.drawImage(c, x - 1, y - 1); // (the one used longest ago goes first)
  };
  const paintWord = (g, s, x, y, sc, col, o) => {
    if (o.ol) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) glyphs(g, s, x + dx, y + dy, sc, o.ol);
    const sh = o.sh === undefined ? INK : o.sh; if (sh && !o.ol) glyphs(g, s, x + 1, y + 1, sc, sh);
    glyphs(g, s, x, y, sc, col);
  };
  A.big = (g, s, cx, y, sc, rows) => { // the logo: an outlined, shaded word
    s = s.toUpperCase(); const x = Math.round(cx - A.tw(s, sc) / 2);
    glyphs(g, s, x, y + sc, sc, '#000');
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) glyphs(g, s, x + dx, y + dy, sc, INK);
    let cx2 = x; for (const ch of s) { const gl = FONT[ch] || FONT[' ']; for (let r = 0; r < 7; r++) { g.fillStyle = rows[r]; for (let c = 0; c < 5; c++) if (gl[r] >> (4 - c) & 1) g.fillRect(cx2 + c * sc, y + r * sc, sc, sc); } cx2 += 6 * sc; }
  };
  A.panel = (g, x, y, w, h, hot) => { R(g, x, y, w, h, INK); R(g, x + 1, y + 1, w - 2, h - 2, hot ? '#5a1a24' : '#2a0c16'); R(g, x + 1, y + 1, w - 2, 1, hot ? '#a83a3a' : '#4a1824'); };

  /* ---------- scenery ---------- */
  function pagoda(g, px, base, s, col) {
    let y = base;
    for (let i = 0; i < 3; i++) {
      const bw = (10 - i * 2) * s, rw = (16 - i * 3) * s, bh = 6 * s;
      R(g, px - bw / 2, y - bh, bw, bh, col); y -= bh;
      poly(g, [[px - rw, y + 1], [px + rw, y + 1], [px + rw - 3 * s, y - 2 * s], [px - rw + 3 * s, y - 2 * s]], col);
      P(g, px - rw - 1, y, col); P(g, px + rw + 1, y, col); y -= 2 * s;
    }
    R(g, px, y - 6 * s, 1, 6 * s, col);
  }
  function torii(g, x, base, s, col) {
    R(g, x - 10 * s, base - 22 * s, 2 * s, 22 * s, col); R(g, x + 8 * s, base - 22 * s, 2 * s, 22 * s, col);
    R(g, x - 13 * s, base - 25 * s, 26 * s, 2 * s, col); P(g, x - 14 * s, base - 26 * s, col); P(g, x + 13 * s, base - 26 * s, col);
    R(g, x - 11 * s, base - 19 * s, 22 * s, s + 1, col); R(g, x - 1, base - 25 * s, 2, 6 * s, col);
  }
  function bamboo(g, x, top, base, col, r) {
    R(g, x, top, 3, base - top, col);
    for (let y = top + 6; y < base; y += 9) R(g, x - 1, y, 5, 1, col);
    for (let i = 0; i < 4; i++) { const y = top + 4 + r() * (base - top - 10), d = r() > 0.5 ? 1 : -1; poly(g, [[x + 1, y], [x + 1 + d * 10, y + 2], [x + 1 + d * 7, y + 4]], col); }
  }
  function tree(g, x, base, s, col) { R(g, x - 1, base - 12 * s, 3, 12 * s, col); blob(g, x, base - 16 * s, 10 * s, 6 * s, col, 1.8); blob(g, x + 6 * s, base - 12 * s, 7 * s, 4 * s, col, 1.8); }
  function sky(g, look, seed, o = {}) {
    const r = rng(seed), ground = o.ground || MB.FLOOR, act = MB.ACTS.find((x) => x.look === look) || MB.ACTS[1];
    vgrad(g, 0, 0, 320, ground + 2, o.sky || act.sky);
    for (let i = 0; i < (look === 'river' ? 60 : 18); i++) P(g, r() * 320, r() * ground * 0.45, look === 'river' ? '#e8e0ff' : '#ffd8c0');
    const mx = 320 * (o.moonX || 0.7), my = ground * (o.moonY || 0.4), mr = Math.round(ground * (o.moonR || 0.24));
    blob(g, mx, my, mr * 1.7, mr * 1.7, look === 'river' ? '#8a7ab8' : look === 'temple' && !o.sky ? '#ecd8ea' : '#f8d088', 1.1);
    disc(g, mx, my, mr, act.moon); disc(g, mx - mr * 0.2, my - mr * 0.2, Math.round(mr * 0.75), look === 'river' ? '#ffffff' : '#fff2d6');
    for (let i = 0; i < 4; i++) disc(g, mx + (r() - 0.5) * mr, my + (r() - 0.5) * mr, Math.max(1, Math.round(mr * 0.12)), look === 'river' ? '#d8d0f0' : '#f0d4a8');
    const snow = look === 'temple' && !o.sky, streak = look === 'river' ? '#4a3a7a' : snow ? '#b8a4c8' : '#c85a4a';
    for (let i = 0; i < 2; i++) { const cy = my + (i ? mr * 0.5 : -mr * 0.25); R(g, mx - mr * 1.6, cy, mr * 2.4, 1, streak); R(g, mx - mr * 1.2, cy + 2, mr * 1.6, 1, streak); }
    const far = look === 'river' ? '#241a48' : snow ? '#5a4c84' : look === 'fire' ? '#4a0a0a' : '#6a1a30', mid = look === 'river' ? '#140c2c' : snow ? '#221a40' : '#2e0a1c';
    g.fillStyle = far; for (let i = 0; i < 320; i++) { const hy = ground - ground * 0.3 + Math.sin((i + seed * 30) / 22) * 7 + Math.sin(i / 7) * 2; g.fillRect(i, hy, 1, ground - hy + 2); if (snow) { g.fillStyle = '#e8e0f0'; g.fillRect(i, hy, 1, 3 + Math.round(2 + Math.sin(i * 1.7) * 2)); g.fillStyle = far; } }
    g.fillStyle = mid; for (let i = 0; i < 320; i++) { const hy = ground - ground * 0.12 + Math.sin((i + seed * 11) / 15) * 3; g.fillRect(i, hy, 1, ground - hy + 2); }
    return { r, ground, mid };
  }
  const stages = {};
  // (K10-I) the Dojo: an old training hall at night. Paper screens lit from behind (the fighters are dark, so the wall behind them is light), a round
  // moon window, two brush scrolls, lanterns, a sword stand and a polished floor
  function dojo() {
    const [c, g] = mk(320, 180), r = rng(51), G0 = MB.FLOOR, WOOD = '#4a2018', LIT = '#7a3c26', EDGE = '#a85c38', K = MB.DOJO;
    vgrad(g, 0, 0, 320, G0, ['#b87848', '#d89c62', '#e0aa70']); // plaster
    for (let i = 0; i < 90; i++) P(g, 80 + r() * 160, 24 + r() * 96, r() > 0.5 ? '#c88a56' : '#ecbc84');
    // the paper screens, left and right: light through the paper, the shadow of bamboo on it
    for (const x0 of [8, 248]) {
      vgrad(g, x0, 26, 64, 108, ['#e8b070', '#f8dca4', '#fff0c8', '#f8d49a', '#e09c60']);
      for (let i = 0; i < 2; i++) { const bx = x0 + 14 + i * 30 + Math.round(r() * 6), col = i ? '#e4b87c' : '#dcac70'; R(g, bx, 26, 3, 108, col); for (let y = 36 + i * 8; y < 134; y += 17) { P(g, bx - 1, y, col); P(g, bx + 3, y, col); const w = r() > 0.5 ? 1 : -1; poly(g, [[bx + 1, y], [bx + 1 + w * 13, y + 4], [bx + 1 + w * 8, y + 7]], col); poly(g, [[bx + 1, y + 2], [bx + 1 - w * 9, y + 8], [bx + 1 - w * 5, y + 9]], col); } }
      for (let x = 0; x <= 64; x += 16) R(g, x0 + x - (x ? 1 : 0), 26, x % 32 ? 1 : 2, 108, x % 32 ? '#8a4a2c' : WOOD);
      for (let y = 26; y <= 134; y += 18) R(g, x0, y, 64, 1, '#8a4a2c');
      R(g, x0, 112, 64, 24, WOOD); for (let x = 0; x < 64; x += 32) { R(g, x0 + x + 3, 115, 26, 18, LIT); R(g, x0 + x + 3, 115, 26, 1, EDGE); R(g, x0 + x + 28, 115, 1, 18, '#5a2a1c'); }
      R(g, x0 + 29, 84, 1, 7, INK); R(g, x0 + 34, 84, 1, 7, INK); // the hand grips
    }
    // the round moon window
    const wx = 160, wy = 66, wr = 37; disc(g, wx, wy, wr + 5, INK); disc(g, wx, wy, wr + 4, WOOD); disc(g, wx, wy, wr + 2, EDGE); disc(g, wx, wy, wr + 1, INK);
    A.inDisc(g, wx, wy, wr, () => {
      vgrad(g, wx - wr, wy - wr, wr * 2 + 1, wr * 2 + 1, [K.sky[0], K.sky[1], K.sky[2], '#8a3a5a']);
      for (let i = 0; i < 26; i++) P(g, wx - wr + r() * wr * 2, wy - wr + r() * wr, '#e8e0ff');
      blob(g, wx + 8, wy - 4, 30, 30, '#e8a878', 0.9); disc(g, wx + 8, wy - 4, 17, K.moon); disc(g, wx + 5, wy - 7, 12, '#fff8e4'); for (const [x, y, q] of [[12, -8, 3], [2, 0, 2], [14, 3, 2], [4, -12, 1]]) disc(g, wx + x, wy + y, q, '#ecd4b0');
      R(g, wx - 30, wy + 4, 44, 1, '#8a4468'); R(g, wx - 20, wy + 6, 50, 1, '#8a4468');
      g.fillStyle = '#34163a'; for (let x = -wr; x <= wr; x++) { const h = 12 + Math.sin(x / 9) * 5 + Math.sin(x / 4) * 1.5; g.fillRect(wx + x, wy + wr - h, 1, h + 1); }
      pagoda(g, wx - 18, wy + wr - 8, 0.9, '#1e0a22');
      bamboo(g, wx - 31, wy - wr, wy + wr, INK, r); bamboo(g, wx + 27, wy - wr, wy + wr, INK, r);
    });
    R(g, wx - wr, wy + 14, wr * 2 + 1, 1, WOOD); for (const x of [-13, 13]) R(g, wx + x, wy - 34, 1, 69, WOOD); // its thin bars
    // two scrolls: a brushed circle, and three falling strokes
    for (const [x, k] of [[98, 0], [222, 1]]) {
      R(g, x - 9, 38, 19, 66, '#8a2420'); R(g, x - 7, 43, 15, 55, '#f4e6c4'); R(g, x - 7, 43, 15, 1, '#c8a878'); R(g, x - 11, 36, 23, 2, INK); R(g, x - 11, 103, 23, 2, INK); P(g, x, 34, INK); P(g, x, 35, INK);
      if (!k) { for (let i = 0; i < 40; i++) { const an = -1.2 + i / 40 * 5.6, w = i < 26 ? 1 : 0; R(g, x + Math.cos(an) * 5, 64 + Math.sin(an) * 6, 1 + w, 1 + w, INK); } }
      else { disc(g, x + 3, 52, 2, '#c8382c'); for (const [a0, y0, w0] of [[-1, 60, 6], [3, 66, 4]]) for (let q = 0; q < w0; q++) { R(g, x + a0 - q, y0 + q * 2, 1, 2, INK); if (a0 + q < 7) R(g, x + a0 + q, y0 + q * 2, q % 2 ? 1 : 2, 2, INK); } for (let q = 0; q < 3; q++) R(g, x - 5 + q * 2, 78 + q * 3, 8 - q, 1, q ? '#6a5a5a' : INK); }
      R(g, x + 3, 90, 3, 4, '#c8382c');
    }
    // the low wall of planks, and the sword stand before it
    R(g, 80, 116, 160, 34, WOOD); for (let x = 80; x < 240; x += 16) { R(g, x, 119, 15, 31, '#a0603c'); R(g, x, 119, 15, 1, '#cc8854'); R(g, x + 14, 119, 1, 31, '#844a30'); for (let i = 0; i < 3; i++) R(g, x + 3 + r() * 5, 124 + r() * 22, 4 + r() * 4, 1, '#8c5034'); }
    // (the stand is painted in the wall's own browns: a bright sheath back there looked like a blade in somebody's hand)
    { const D1 = '#6e3a26', D2 = '#8a4c32'; R(g, 136, 143, 48, 2, D1); R(g, 140, 145, 3, 5, D1); R(g, 177, 145, 3, 5, D1); for (const x of [143, 175]) R(g, x, 126, 2, 18, D1);
      for (const [y, col] of [[128, '#7a3a2c'], [135, '#6a4038']]) for (let i = 0; i < 44; i++) { const q = Math.round(Math.sin(i / 43 * Math.PI) * 2); R(g, 138 + i, y - q + 1, 1, 2, i < 12 ? D1 : i === 12 ? '#b07a3c' : col); if (i > 12) P(g, 138 + i, y - q + 1, D2); } }
    // posts and beams
    for (const x of [0, 72, 240, 312]) { R(g, x, 0, 8, G0, WOOD); R(g, x + 1, 0, 2, G0, EDGE); R(g, x + 3, 0, 2, G0, LIT); R(g, x + 7, 0, 1, G0, INK); for (let i = 0; i < 5; i++) R(g, x + 4, 30 + r() * 110, 1, 5 + r() * 9, WOOD); R(g, x - 1, G0 - 5, 10, 5, INK); R(g, x, G0 - 4, 8, 1, LIT); }
    R(g, 0, 0, 320, 14, '#1e0a10'); for (let x = 4; x < 320; x += 26) { R(g, x, 0, 9, 15, WOOD); R(g, x, 0, 1, 15, LIT); } R(g, 0, 14, 320, 9, WOOD); R(g, 0, 14, 320, 2, EDGE); R(g, 0, 22, 320, 1, INK); R(g, 0, 23, 320, 3, '#9a5c3a');
    // paper lanterns on cords
    for (const x of [76, 244]) { blob(g, x, 50, 30, 26, '#ffd080', 0.5); R(g, x, 22, 1, 16, INK); R(g, x - 4, 37, 9, 2, INK); disc(g, x, 48, 9, INK); disc(g, x, 48, 8, '#e87a30'); disc(g, x, 48, 6, '#ffb84a'); disc(g, x, 49, 3, '#fff0b0'); for (const y of [43, 47, 51]) R(g, x - 7, y, 15, 1, '#c8562a'); R(g, x - 4, 57, 9, 2, INK); R(g, x, 59, 1, 5, '#c8382c'); }
    // the floor: long polished boards running toward you, with the light of the screens lying on it
    vgrad(g, 0, G0, 320, 180 - G0, ['#6a3422', '#4a2018', '#2c1010']); R(g, 0, G0, 320, 1, '#1c080c'); R(g, 0, G0 + 1, 320, 1, '#a05c38');
    for (const x0 of [40, 280]) for (let y = 3; y < 28; y++) for (let x = -34; x < 34; x++) if (bay(x0 + x, G0 + y) < 0.5 - y * 0.018 - Math.abs(x) * 0.006) P(g, x0 + x, G0 + y, '#b06c40');
    for (let i = -14; i <= 14; i++) line(g, 160 + i * 13, G0 + 2, 160 + i * 24, 179, '#2a0e0e');
    for (let i = 0; i < 26; i++) { const y = G0 + 4 + r() * 24; R(g, r() * 320, y, 5 + r() * 12, 1, '#5c2c1c'); }
    return c;
  }
  // a stage, drawn once and kept: the sky, the scenery and the floor
  A.stage = function (n) {
    if (stages[n]) return stages[n];
    if (n === MB.DOJO.n) return (stages[n] = dojo()); // (K10-I)
    const act = MB.ACTS[n - 1], [c, g] = mk(320, 180), look = act.look;
    const { r, ground, mid } = sky(g, look, n * 7, { moonX: [0.72, 0.7, 0.62, 0.3][n - 1], moonR: n === 3 ? 0.3 : 0.24 });
    if (look === 'bamboo') { for (const x of [26, 50, 270, 296]) bamboo(g, x, 0, ground, INK, r); for (const x of [90, 112, 222, 240]) bamboo(g, x, 30, ground, mid, r); }
    if (look === 'temple') { pagoda(g, 52, ground - 14, 1.4, mid); pagoda(g, 278, ground - 16, 1.1, mid); torii(g, 160, ground, 1.5, '#1a0610'); tree(g, 104, ground - 6, 1.2, mid); }
    if (look === 'river') { tree(g, 40, ground - 4, 1.3, mid); tree(g, 290, ground - 6, 1, mid); pagoda(g, 248, ground - 18, 0.8, mid); }
    if (look === 'fire') {
      R(g, 70, ground - 46, 180, 46, '#1a0408'); poly(g, [[56, ground - 46], [264, ground - 46], [240, ground - 66], [80, ground - 66]], '#1a0408');
      poly(g, [[86, ground - 66], [234, ground - 66], [214, ground - 82], [106, ground - 82]], '#1a0408');
      for (const x of [96, 136, 176, 216]) R(g, x, ground - 36, 12, 16, '#e8501a');
      for (let i = 0; i < 26; i++) { const x = 70 + r() * 180, h = 8 + r() * 22; poly(g, [[x - 5, ground - 64], [x + 5, ground - 64], [x + (r() - 0.5) * 6, ground - 64 - h]], r() > 0.5 ? '#ff7a1a' : '#ffc030'); }
      blob(g, 160, ground - 70, 120, 40, '#ff6a1a', 0.45);
    }
    // the floor
    R(g, 0, ground, 320, 180 - ground, INK); R(g, 0, ground, 320, 1, look === 'river' ? '#2a2050' : '#3a1420');
    if (look === 'temple') { for (let x = 0; x < 320; x++) R(g, x, ground - 1 - (Math.sin(x * 0.4) + Math.sin(x * 0.13) > 0.6 ? 1 : 0), 1, 3, '#dcd4ea'); } // (K10-B) snow
    if (look === 'river') for (let i = 0; i < 10; i++) R(g, 200 - i * 3 + r() * 20, ground + 4 + i * 2.5, 20 + r() * 30, 1, '#3a3070');
    if (look === 'temple' || look === 'fire') for (let x = 0; x < 320; x += 32) R(g, x, ground + 1, 1, 29, '#1e0a12');
    return (stages[n] = c);
  };
  let title = null;
  A.title = function () {
    if (title) return title;
    const [c, g] = mk(320, 180);
    sky(g, 'temple', 3, { sky: MB.TITLE_SKY, ground: 150, moonX: 0.5, moonY: 0.52, moonR: 0.42 });
    pagoda(g, 40, 138, 1.3, '#2e0a1c'); pagoda(g, 284, 140, 1, '#2e0a1c');
    poly(g, [[0, 180], [0, 138], [60, 132], [130, 130], [190, 130], [260, 132], [320, 138], [320, 180]], INK);
    poly(g, [[-4, 140], [70, 128], [250, 128], [324, 140], [324, 136], [250, 125], [70, 125], [-4, 136]], '#1a0610');
    for (let x = 6; x < 320; x += 8) R(g, x, 134 - (Math.abs(160 - x) < 90 ? 4 : 2), 2, 12, '#1a0610');
    return (title = c);
  };

  /* ---------- the ninja ---------- */
  // (K8-T) the skeleton lives in sim.js (MB.POSE, MB.poseAt, MB.rig, MB.bladeSegs), so the drawing and the hits use the same points
  const deg = (a) => a * Math.PI / 180;
  A.POSE = MB.POSE;
  A.poseOf = (F, t, calm) => MB.poseOf(F, t, calm);

  // (K10-R) a fighter is some 1300 little overlapping squares. They are worked out in a plain list of pixels here and go to the screen as one picture:
  // the same pixels as before (a half-covered row is half see-through, as the canvas does it), for a small part of the work.
  const PW = 320, PH = 220, PX = 0, PY = 20, px = new Uint8ClampedArray(PW * PH * 4), rgb = {}; let pad = null, box = null;
  const rgbOf = (c) => rgb[c] || (rgb[c] = c.length === 4 ? [1, 2, 3].map((i) => parseInt(c[i] + c[i], 16)) : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  const pen = { fillStyle: INK, ox: 0, fillRect(x, y, w, h) {
    x += PX - this.ox; y += PY; const c = rgbOf(this.fillStyle), x0 = Math.max(0, Math.floor(x)), x1 = Math.min(PW, Math.ceil(x + w)), y0 = Math.max(0, Math.floor(y)), y1 = Math.min(PH, Math.ceil(y + h)); if (x1 <= x0 || y1 <= y0) return;
    if (x0 < box[0]) box[0] = x0; if (y0 < box[1]) box[1] = y0; if (x1 > box[2]) box[2] = x1; if (y1 > box[3]) box[3] = y1;
    for (let j = y0; j < y1; j++) { const ky = Math.min(j + 1, y + h) - Math.max(j, y);
      for (let i = x0, q = (j * PW + x0) * 4; i < x1; i++, q += 4) { const k = ky * (Math.min(i + 1, x + w) - Math.max(i, x));
        if (k > 0.999) { px[q] = c[0]; px[q + 1] = c[1]; px[q + 2] = c[2]; px[q + 3] = 255; } else { const a0 = px[q + 3] / 255, a = k + a0 * (1 - k); if (a <= 0) continue; for (let n = 0; n < 3; n++) px[q + n] = (c[n] * k + px[q + n] * a0 * (1 - k)) / a; px[q + 3] = a * 255; } } }
  } };
  // (K10-Y) MOONLIT EDGES: the dark pixels on the upper and outer edge of a fighter take some of the light of the place, so black legs show on a black floor (looks only). Only from the height top down (above it the sky is bright enough), and never a blade: thin things stay as they are
  const rimLight = (c, top) => {
    const [x0, y0, x1, y1] = box, hit = [], clear = (x, y) => x < 0 || x >= PW || y < 0 || px[(y * PW + x) * 4 + 3] < 60;
    for (let y = Math.max(y0, top - 6); y < y1; y++) for (let x = x0, q = (y * PW + x0) * 4; x < x1; x++, q += 4) if (px[q + 3] > 200 && px[q] + px[q + 1] + px[q + 2] < 130 && (y >= top || bay(x, y) < (y - top + 6) / 6)) { const u = clear(x, y - 1), l = clear(x - 1, y), r = clear(x + 1, y); if ((u || l || r) && !(l && r) && !(u && clear(x, y + 1))) hit.push(q); }
    for (const q of hit) for (let n = 0; n < 3; n++) px[q + n] = c[n];
  };
  A.ninja = (g, X, Y, pose, o) => {
    if (!g.drawImage || typeof ImageData === 'undefined') return MB.paint.ninja(g, X, Y, pose, o); // (a plain list of squares, in the checks)
    if (!pad) { const c = document.createElement('canvas'); c.width = PW; c.height = PH; pad = { c, g: c.getContext('2d', { willReadFrequently: true }), im: new ImageData(px, PW, PH) }; }
    box = [PW, PH, 0, 0]; pen.ox = Math.round(X) - PW / 2; const at = MB.paint.ninja(pen, X, Y, pose, o), [x0, y0, x1, y1] = box; if (x1 <= x0) return at; if (o.rim) rimLight(rgbOf(o.rim), PY + (o.rimY || 0)); // (the fighter in the middle of the list, so nothing is cut off at the walls)
    pad.g.clearRect(0, 0, PW, PH); pad.g.putImageData(pad.im, 0, 0, x0, y0, x1 - x0, y1 - y0); g.drawImage(pad.c, x0, y0, x1 - x0, y1 - y0, x0 - PX + pen.ox, y0 - PY, x1 - x0, y1 - y0);
    for (let j = y0; j < y1; j++) px.fill(0, (j * PW + x0) * 4, (j * PW + x1) * 4); return at;
  };
  A.weapon = MB.paint.weapon;
  A.star = (g, x, y, t) => { const k = Math.floor(t * 20) % 2; if (k) poly(g, [[x, y - 3], [x + 1, y - 1], [x + 3, y], [x + 1, y + 1], [x, y + 3], [x - 1, y + 1], [x - 3, y], [x - 1, y - 1]], INK); else poly(g, [[x - 2, y - 2], [x, y - 1], [x + 2, y - 2], [x + 1, y], [x + 2, y + 2], [x, y + 1], [x - 2, y + 2], [x - 1, y]], INK); P(g, x, y, '#c85a4a'); P(g, x + (k ? 0 : 2), y - (k ? 3 : 2), GLINT); };
  // (K9-O) a kunai flies point first; an iron ring spins
  A.kunai = (g, x, y, dir) => { line(g, x - 5 * dir, y, x + 2 * dir, y, INK); poly(g, [[x + 1 * dir, y - 2], [x + 6 * dir, y], [x + 1 * dir, y + 2]], INK); disc(g, x - 6 * dir, y, 1, INK); P(g, x + 5 * dir, y, GLINT); };
  A.ring = (g, x, y, t) => { const k = t * 14; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; P(g, x + Math.cos(a) * 4, y + Math.sin(a) * 4, INK); P(g, x + Math.cos(a) * 3, y + Math.sin(a) * 3, INK); } P(g, x + Math.cos(k) * 4, y + Math.sin(k) * 4, GLINT); P(g, x - Math.cos(k) * 4, y - Math.sin(k) * 4, '#8a8a9a'); };
  A.wave = (g, x, y, dir, t) => {
    for (let i = 0; i < 16; i++) { const a = deg(-70 + i * 9), px = x - dir * 6 + Math.cos(a) * 11 * dir, py = y + Math.sin(a) * 13; P(g, px, py, i % 3 ? '#ffc030' : '#fff4c0'); P(g, px - dir, py, '#ff6a1a'); P(g, px - dir * 2, py, '#d0301a'); }
    for (let i = 0; i < 6; i++) P(g, x - dir * (8 + i * 3), y - 8 + ((i * 7 + Math.floor(t * 30)) % 16), '#ff8a2a');
  };
  // (K9-K) Earth Breaker: rock teeth running along the floor
  A.quake = (g, x, y0, dir, t) => {
    const y = MB.FLOOR;
    for (let i = 0; i < 4; i++) { const bx = x + (6 - i * 6) * dir, h = [9, 16, 11, 6][i] + (Math.floor(t * 20 + i) % 2) * 2; A.poly(g, [[bx - 4, y + 1], [bx + 2 * dir, y - h], [bx + 4, y + 1]], i % 2 ? '#b8643a' : '#e08a48'); A.line(g, bx + 2 * dir, y - h, bx + 3 * dir, y - 1, '#ffe0a0'); }
  };
  A.gust = (g, x, y, dir, t) => {
    for (let k = 0; k < 3; k++) for (let i = 0; i < 12; i++) { const a = t * 18 + i * 0.5 + k * 2, rr = 3 + i * 0.6; P(g, x + Math.cos(a) * rr - dir * k * 5, y - 6 + k * 6 + Math.sin(a) * rr * 0.5, k === 1 ? '#ffffff' : '#f0d8c8'); }
  };
  // (K10-B) the marks on the campaign map (in the 320 x 180 picture)
  // paint inside a round hole only
  A.inDisc = (g, x, y, r, fn) => { g.save(); g.beginPath(); for (let j = -r; j <= r; j++) { const w = Math.round(r * Math.sqrt(Math.max(0, 1 - (j * j) / ((r + 0.5) * (r + 0.5))))); g.rect(x - w, y + j, w * 2 + 1, 1); } g.clip(); fn(); g.restore(); };
  A.lock = (g, x, y, col) => { R(g, x - 3, y, 7, 5, col); R(g, x - 2, y - 4, 1, 4, col); R(g, x + 2, y - 4, 1, 4, col); R(g, x - 1, y - 5, 3, 1, col); R(g, x, y + 1, 1, 3, INK); };
  A.vstar = (g, x, y) => { const s = (k, c) => poly(g, Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? k * 0.45 : k; return [x + 0.5 + Math.cos(a) * q, y + 0.5 + Math.sin(a) * q]; }), c); s(7, INK); s(5, '#ffc030'); P(g, x, y - 2, '#fff4c0'); P(g, x - 1, y - 1, '#fff4c0'); };
  A.icon = (g, kind, x, y) => A.weapon(g, [x, y], -30, 1, kind, INK);
})(globalThis);
