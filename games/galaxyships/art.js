/* Galaxy Ships (K7-U) - the drawing: ships, drones, rocks, shots, comets, the starfield and a pixel font. Everything is
   pixel art drawn in code (no image files). Ships and rocks are drawn once per angle into small pictures and kept, so a
   frame only copies them. */
(function (root) {
  'use strict';
  const GS = root.GS, PI = Math.PI, TAU = PI * 2, OL = '#06070f';
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; };

  /* ---------- pixel helpers ---------- */
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const P = (g, x, y, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); };
  function ellipse(g, cx, cy, rx, ry, col) { cx = Math.round(cx); cy = Math.round(cy); g.fillStyle = col; for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + 0.5) * (ry + 0.5))))); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); } }
  const disc = (g, cx, cy, r, col) => { r = Math.max(0, Math.round(r)); ellipse(g, cx, cy, r, r, col); };
  function poly(g, pts, col) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } g.fillStyle = col; for (let py = Math.floor(y0); py <= Math.ceil(y1); py++) for (let px = Math.floor(x0); px <= Math.ceil(x1); px++) { const X = px + 0.5, Y = py + 0.5; let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > Y) !== (yj > Y) && X < (xj - xi) * (Y - yi) / (yj - yi) + xi) ins = !ins; } if (ins) g.fillRect(px, py, 1, 1); } }
  const polyOL = (g, pts, col) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) poly(g, pts.map(([x, y]) => [x + dx, y + dy]), OL); poly(g, pts, col); };
  const lp = (x, y, a, pts) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(([lx, ly]) => [x + c * lx - s * ly, y + s * lx + c * ly]); };
  const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], bay = (x, y) => (BAY[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
  function blob(g, cx, cy, rx, ry, col, s) { g.fillStyle = col; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d < 1 && bay(x, y) < (1 - d) * s) g.fillRect(x, y, 1, 1); } }
  function vgrad(g, x, y, w, h, cols) { const n = cols.length - 1; for (let j = 0; j < h; j++) { const t = j / Math.max(1, h - 1) * n, i = Math.min(n - 1, Math.floor(t)), f = t - i; for (let k = 0; k < w; k++) { g.fillStyle = bay(x + k, y + j) < f ? cols[i + 1] : cols[i]; g.fillRect(x + k, y + j, 1, 1); } } }
  function rng(seed) { let s = seed | 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- a 5 x 7 pixel font (whole strings are kept once drawn) ---------- */
  const FS = { A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01110 10001 10000 10000 10000 10001 01110', D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000', G: '01110 10001 10000 10111 10001 10001 01111', H: '10001 10001 10001 11111 10001 10001 10001', I: '01110 00100 00100 00100 00100 00100 01110', J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111', M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 10001 11001 10101 10011 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000', Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001', S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 10101 01010', X: '10001 10001 01010 00100 01010 10001 10001', Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111',
    0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110', 2: '01110 10001 00001 00010 00100 01000 11111', 3: '11110 00001 00001 01110 00001 00001 11110', 4: '00010 00110 01010 10010 11111 00010 00010', 5: '11111 10000 11110 00001 00001 10001 01110', 6: '00110 01000 10000 11110 10001 10001 01110', 7: '11111 00001 00010 00100 01000 01000 01000', 8: '01110 10001 10001 01110 10001 10001 01110', 9: '01110 10001 10001 01111 00001 00010 01100', ' ': '00000 00000 00000 00000 00000 00000 00000',
    '!': '00100 00100 00100 00100 00100 00000 00100', ':': '00000 01100 01100 00000 01100 01100 00000', '-': '00000 00000 00000 11111 00000 00000 00000', '.': '00000 00000 00000 00000 00000 01100 01100', '/': '00001 00001 00010 00100 01000 10000 10000', "'": '00100 00100 01000 00000 00000 00000 00000', '?': '01110 10001 00001 00010 00100 00000 00100', '+': '00000 00100 00100 11111 00100 00100 00000', '>': '01000 00100 00010 00001 00010 00100 01000', '<': '00010 00100 01000 10000 01000 00100 00010', '_': '00000 00000 00000 00000 00000 00000 11111', ',': '00000 00000 00000 00000 01100 00100 01000', '(': '00010 00100 01000 01000 01000 00100 00010', ')': '01000 00100 00010 00010 00010 00100 01000', '[': '01110 01000 01000 01000 01000 01000 01110', ']': '01110 00010 00010 00010 00010 00010 01110', '%': '11001 11010 00010 00100 01000 01011 10011', x: '00000 00000 10001 01010 00100 01010 10001', '#': '01010 11111 01010 01010 01010 11111 01010' };
  const FONT = {}; for (const k in FS) FONT[k] = FS[k].split(' ').map((b) => parseInt(b, 2));
  // (K8-P) a 3 x 5 font for TEXT SIZE: SMALL (setSmall(true)): every 1x text uses it (4 px a letter instead of 6, a row lower so it sits in the middle of a line)
  const FS3 = { A: '010 101 111 101 101', B: '110 101 110 101 110', C: '011 100 100 100 011', D: '110 101 101 101 110', E: '111 100 110 100 111', F: '111 100 110 100 100', G: '011 100 101 101 011', H: '101 101 111 101 101', I: '111 010 010 010 111', J: '001 001 001 101 010', K: '101 101 110 101 101', L: '100 100 100 100 111', M: '101 111 111 101 101', N: '110 101 101 101 101', O: '010 101 101 101 010', P: '110 101 110 100 100', Q: '010 101 101 110 011', R: '110 101 110 101 101', S: '011 100 010 001 110', T: '111 010 010 010 010', U: '101 101 101 101 111', V: '101 101 101 101 010', W: '101 101 111 111 101', X: '101 101 010 101 101', Y: '101 101 010 010 010', Z: '111 001 010 100 111', '0': '111 101 101 101 111', '1': '010 110 010 010 111', '2': '110 001 010 100 111', '3': '110 001 010 001 110', '4': '101 101 111 001 001', '5': '111 100 110 001 110', '6': '011 100 111 101 111', '7': '111 001 010 010 010', '8': '111 101 111 101 111', '9': '111 101 111 001 110', ' ': '000 000 000 000 000', '!': '010 010 010 000 010', ':': '000 010 000 010 000', '-': '000 000 111 000 000', '.': '000 000 000 000 010', '/': '001 001 010 100 100', '?': '110 001 010 000 010', '+': '000 010 111 010 000', '>': '100 010 001 010 100', '<': '001 010 100 010 001', '_': '000 000 000 000 111', ',': '000 000 000 010 100', '(': '010 100 100 100 010', ')': '010 001 001 001 010', '[': '110 100 100 100 110', ']': '011 001 001 001 011', '%': '101 001 010 100 101', 'x': '000 101 010 101 000', '#': '101 111 101 111 101' };
  const FONT3 = {}; for (const k in FS3) FONT3[k] = FS3[k].split(' ').map((b) => parseInt(b, 2));
  let small = false; const setSmall = (v) => { small = !!v; }, isSmall = () => small;
  const tcache = new Map();
  // a string as a picture: s = pixel size, sh = a 1px shadow colour (or null)
  function textPic(str, col, s, sh) {
    str = String(str); s = s || 1; const sm = small && s === 1, key = str + '|' + col + '|' + s + '|' + (sh || '') + (sm ? '|s' : '');
    let c = tcache.get(key); if (c) return c;
    const up = str.replace(/[a-wyz]/g, (ch) => ch.toUpperCase());
    if (sm) { // (K8-P) the small font
      let g; [c, g] = mk(Math.max(1, up.length * 4), 8);
      const draw = (ox, oy, colr) => { let x = ox; g.fillStyle = colr; for (const ch of up) { const gl = FONT3[ch] || FONT3[' ']; for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (gl[r] >> (2 - k) & 1) g.fillRect(x + k, oy + 1 + r, 1, 1); x += 4; } };
      if (sh) draw(1, 1, sh); draw(0, 0, col);
      if (tcache.size > 600) tcache.clear(); tcache.set(key, c); return c;
    }
    const w = Math.max(1, up.length * 6 * s - s + 1), h = 7 * s + 1; let g; [c, g] = mk(w, h);
    const draw = (ox, oy, colr) => { let x = ox; g.fillStyle = colr; for (const ch of up) { const gl = FONT[ch] || FONT[' ']; for (let r = 0; r < 7; r++) for (let k = 0; k < 5; k++) if (gl[r] >> (4 - k) & 1) g.fillRect(x + k * s, oy + r * s, s, s); x += 6 * s; } };
    if (sh) draw(1, 1, sh); draw(0, 0, col);
    if (tcache.size > 600) tcache.clear(); tcache.set(key, c); return c;
  }
  const tw = (str, s) => (small && (s || 1) === 1 ? String(str).length * 4 - 1 : String(str).length * 6 * (s || 1) - (s || 1));
  // draw text: a = 'l' | 'c' | 'r'
  // (K11-B) fit: the most px it may take. Too long: the small font, and if that is still too long, squeezed to fit
  function text(g, str, x, y, col, o) {
    o = o || {}; const sz = o.s || 1, sh = o.sh === undefined ? OL : o.sh; let c = textPic(str, col, sz, sh), w = tw(str, sz), dw = w;
    if (o.fit > 0 && w > o.fit) {
      if (!small && sz === 1) { small = true; c = textPic(str, col, 1, sh); w = dw = tw(str, 1); small = false; }
      if (w > o.fit) dw = Math.max(1, Math.floor(o.fit));
    }
    const lx = Math.round(o.a === 'c' ? x - dw / 2 : o.a === 'r' ? x - dw : x);
    if (dw === w) g.drawImage(c, lx, Math.round(y)); else g.drawImage(c, 0, 0, c.width, c.height, lx, Math.round(y), Math.round(c.width * dw / w), c.height);
  }
  // (K11-B) how wide text is drawn when it must fit in fit px
  const fitW = (str, fit, s) => { const w = tw(str, s); if (!(fit > 0) || w <= fit) return w; if (!small && (s || 1) === 1) { small = true; const v = tw(str, 1); small = false; return Math.min(v, Math.floor(fit)); } return Math.floor(fit); };
  // big title text with a gradient (one colour a pixel row), an outline and a drop shadow
  function bigText(g, str, x, y, s, rows, sh) {
    const key = 'big|' + str + s + rows.join(); let c = tcache.get(key);
    if (!c) { let gg; const w = tw(str, s) + 4, h = 7 * s + 4 + s; [c, gg] = mk(w, h); const up = str.toUpperCase();
      const draw = (ox, oy, colFn) => { let cx = ox; for (const ch of up) { const gl = FONT[ch] || FONT[' ']; for (let r = 0; r < 7; r++) for (let k = 0; k < 5; k++) if (gl[r] >> (4 - k) & 1) { gg.fillStyle = colFn(r); gg.fillRect(cx + k * s, oy + r * s, s, s); } cx += 6 * s; } };
      draw(2, 2 + s, () => sh); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) draw(2 + dx, 2 + dy, () => OL); draw(2, 2, (r) => rows[r]);
      tcache.set(key, c); }
    g.drawImage(c, Math.round(x - c.width / 2), Math.round(y));
  }

  /* ---------- ships ---------- */
  const MET = ['#4a5266', '#9aa3b5', '#d4dae6'];
  // draw a ship straight into g (slow: used once per angle to fill the kept pictures). k: size (1 = normal)
  function drawShip(g, x, y, a, cls, team, k, flame) {
    const C = GS.CLS[cls], T = GS.cols(team), r = C.r * k, parts = [];
    const rect = (ang, side, x0, x1, hw, col, inner) => parts.push([lp(x, y, a + ang, [[x0, side - hw], [x1, side - hw], [x1, side + hw], [x0, side + hw]]), col, inner]);
    if (flame) rect(PI, 0, r - 2, r + 4 * k, 1.6 * k, '#ff8a2a');
    if (C.pods) for (const s of [-1, 1]) parts.push([lp(x, y, a, [[-r, s * (r - 2)], [r - 3 * k, s * (r - 2)], [r - 3 * k, s * (r + 2.5 * k)], [-r, s * (r + 2.5 * k)]]), MET[0]]); // (K8-D) cargo pods
    if (C.drill) parts.push([lp(x, y, a, [[r + 7 * k, 0], [r + 1, -3.2 * k], [r + 1, 3.2 * k]]), '#ffd23a']); // (K8-D) a drill
    if (C.fort) for (let i = 0; i < 4; i++) parts.push([lp(x, y, i * PI / 2 + PI / 4, [[r - 3, -4 * k], [r + 4 * k, -4 * k], [r + 4 * k, 4 * k], [r - 3, 4 * k]]), MET[0]]); // (K8-E) a base's armour
    if (C.plate) parts.push([lp(x, y, a, [[r - 2, -r * 0.9], [r + 1.5 * k, -r * 0.7], [r + 2.5 * k, 0], [r + 1.5 * k, r * 0.7], [r - 2, r * 0.9]]), MET[0]]); // (K10-V) SWAT and Army: a thick plate in front
    if (C.wings) for (const s of [-1, 1]) parts.push([lp(x, y, a, [[r - 2, s * (r - 2)], [-r + 2, s * (r + 5 * k)], [-r - 2 * k, s * (r + 5 * k)], [-r + 2, s * (r - 2)]]), T[0]]);
    if (C.fins) for (const s of [-1, 1]) parts.push([lp(x, y, a, [[-r + 1, s * (r - 2)], [-r - 3 * k, s * (r + 2 * k)], [-r - 1 * k, s * (r + 3 * k)], [-1, s * r]]), MET[1]]);
    // (K10-U) the Sun Lens: a big lens in a ring in front, and two sun panels; the Tow Hook: a claw of two arms, and armour on its sides
    { const q = r / 8, at = (pts, col, inner) => parts.push([lp(x, y, a, pts.map(([u, v]) => [u * q, v * q])), col, inner]);
      if (C.lens) {
        at([[4, -3], [10, -7], [12, -7], [12, 7], [10, 7], [4, 3]], MET[1]); at([[12, -6], [15.5, -3], [16, 0], [15.5, 3], [12, 6]], '#ffe890'); at([[12.5, -4], [14, -2], [14, 1], [12.5, 1]], '#ffffff', true);
        for (const s of [-1, 1]) { at([[-12, s * 7], [-3, s * 7], [-3, s * 12], [-12, s * 12]], '#3a6ad8'); at([[-8, s * 7], [-7, s * 7], [-7, s * 12], [-8, s * 12]], '#9ac8ff', true); }
      }
      if (C.claw) {
        at([[4, -1.8], [11, -1.8], [11, 1.8], [4, 1.8]], MET[1]);
        for (const s of [-1, 1]) { at([[5, s * 4], [11, s * 9.2], [17, s * 7.7], [19, s * 2.7], [15, s * 5.2], [11, s * 6], [7, s * 2]], '#ffc04a'); at([[-9, s * 6], [2, s * 6], [2, s * 10.5], [-9, s * 10.5]], MET[0]); at([[-9, s * 7], [2, s * 7], [2, s * 8], [-9, s * 8]], '#ffc04a', true); }
      } }
    // (K11-A) four of the level 40 ships: a moth's two pairs of wings and feelers, a ray's wide wings and tail, the arms that hold a moon's chain, a queen's gold collar
    { const at = (pts, col, inner) => parts.push([lp(x, y, a, pts.map(([u, v]) => [u * k, v * k])), col, inner]);
      if (C.moth) { for (const s of [-1, 1]) { at([[4, s * 4], [9, s * 13], [1, s * 17], [-3, s * 8]], '#e8b85a'); at([[-2, s * 6], [-2, s * 14], [-10, s * 13], [-8, s * 5]], '#b87a3a'); at([[2, s * 10.5], [5, s * 11], [3, s * 14]], '#5a2a1a', true); at([[7, s * 2], [14, s * 6], [14, s * 7.5], [6, s * 4]], MET[0]); } at([[-14, -3], [-6, -3], [-6, 3], [-14, 3]], MET[1]); at([[-14, -2], [-12, -2], [-12, 2], [-14, 2]], '#ff4a3a', true); }
      if (C.ray) { for (const s of [-1, 1]) { at([[10, s * 1.5], [3, s * 9], [-4, s * 18], [-6, s * 10], [-9, s * 4]], '#4a3a86'); at([[4, s * 8], [-3, s * 16], [-3, s * 12]], '#8a7ad0', true); } at([[-7, -1.8], [-20, 0], [-7, 1.8]], '#6a5ab0'); }
      if (C.moon) for (let i = 0; i < 4; i++) parts.push([lp(x, y, a + i * PI / 2 + PI / 4, [[6 * k, -3 * k], [12 * k, -1.8 * k], [12 * k, 1.8 * k], [6 * k, 3 * k]]), i % 2 ? MET[1] : MET[0]]);
      if (C.queen) for (let i = 0; i < 8; i++) parts.push([lp(x, y, a + i * PI / 4 + PI / 8, [[r - 1, -2.4 * k], [r + 4.5 * k, 0], [r - 1, 2.4 * k]]), '#ffd23a']); }
    // (K11-L) the level 150 ships: their own parts (and a gold rim, below)
    if (C.t3) { const at = (pts, col, inner) => parts.push([lp(x, y, a, pts.map(([u, v]) => [u * k, v * k])), col, inner]), G3 = '#ffd23a';
      for (const s of [-1, 1]) {
        if (C.hail) at([[-r + 1, s * 4], [-r - 5, s * 9], [-r - 6, s * 4]], '#c8601a');
        if (C.broad) { at([[-5, s * (r - 1)], [3, s * (r - 1)], [3, s * (r + 4)], [-5, s * (r + 4)]], MET[0]); at([[-3, s * (r + 4)], [1, s * (r + 4)], [1, s * (r + 6.5)], [-3, s * (r + 6.5)]], G3); }
        if (C.beam && C.beam.thru) for (const w of [1.6, 2.4]) parts.push([lp(x, y, a + s * w, [[r - 1, -2 * k], [r + 5 * k, 0], [r - 1, 2 * k]]), G3]);
        if (C.cloak && C.cloak.hit) at([[-5, s * 15], [-12, s * 21], [-10, s * 13]], '#2a1a5a');
        if (C.web) { at([[1, s * 7], [2.4, s * 7], [1.4, s * 16], [0, s * 16]], '#ff4a6a', true); at([[-4, s * 8], [-3, s * 8], [-6, s * 13], [-7, s * 13]], '#ff4a6a', true); }
        if (C.moon && C.moon.n > 1) at([[-2.5, s * (r - 1)], [2.5, s * (r - 1)], [2.5, s * (r + 3)], [-2.5, s * (r + 3)]], G3);
      }
      if (C.beam && C.beam.thru) parts.push([lp(x, y, a + PI, [[r - 1, -2 * k], [r + 5 * k, 0], [r - 1, 2 * k]]), G3]);
      if (C.bomb) at([[r + 1, -2.5], [r + 7, 0], [r + 1, 2.5]], G3);
      if (C.trail) at([[-r - 1, -3], [-r - 7, 0], [-r - 1, 3]], '#ff8a2a');
    }
    for (const gn of C.guns) {
      const side = gn.side * k, hw = gn.hw * k, len = gn.len * k;
      rect(gn.a, side, 0, len, hw, MET[1]);
      parts.push([lp(x, y, a + gn.a, [[1, side - hw], [len - 1, side - hw], [len - 1, side - hw + Math.max(1, hw * 0.7)], [1, side - hw + Math.max(1, hw * 0.7)]]), MET[2], true]);
      parts.push([lp(x, y, a + gn.a, [[len - 2.2 * k, side - hw], [len, side - hw], [len, side + hw], [len - 2.2 * k, side + hw]]), T[1], true]);
      if (C.scope) parts.push([lp(x, y, a + gn.a, [[4 * k, -2.6 * k], [7 * k, -2.6 * k], [7 * k, 2.6 * k], [4 * k, 2.6 * k]]), MET[0]]);
    }
    for (const [ang, len] of (C.hatches || [])) {
      parts.push([lp(x, y, a + ang, [[0, -2.5 * k], [len * k, -4.5 * k], [len * k, 4.5 * k], [0, 2.5 * k]]), MET[1]]);
      parts.push([lp(x, y, a + ang, [[len * k - 2 * k, -3.6 * k], [len * k, -3.6 * k], [len * k, 3.6 * k], [len * k - 2 * k, 3.6 * k]]), T[0], true]);
    }
    if (C.spikes) for (let i = 0; i < C.spikes.n; i++) {
      const ang = C.spikes.arc >= TAU - 0.01 ? i / C.spikes.n * TAU : -C.spikes.arc / 2 + C.spikes.arc * i / (C.spikes.n - 1);
      parts.push([lp(x, y, a + ang, [[r - 1, -1.8 * k], [r + 4 * k, 0], [r - 1, 1.8 * k]]), MET[2]]);
    }
    for (const [p, , inner] of parts) if (!inner) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) poly(g, p.map(([px, py]) => [px + dx, py + dy]), OL);
    for (const [p, col] of parts) poly(g, p, col);
    if (flame) poly(g, lp(x, y, a + PI, [[r, -0.8 * k], [r + 2.5 * k, 0], [r, 0.8 * k]]), '#fff0a0');
    const xr = Math.round(x), yr = Math.round(y), rr = Math.round(r);
    disc(g, xr, yr, rr + 1, OL); disc(g, xr, yr, rr, T[0]); disc(g, xr - 1, yr - 1, rr - 1, T[1]); if (typeof team === 'string') pattern(g, xr, yr, rr, a, GS.LOOK[team]);
    disc(g, xr - Math.round(r / 2.6), yr - Math.round(r / 2.6), Math.max(1, Math.round(r / 4.5)), T[2]);
    if (C.crown) for (const d of [-1, 0, 1]) { const cx = xr + d * 4, top = yr - rr - (d ? 5 : 7); poly(g, [[cx - 3, yr - rr], [cx, top - 1], [cx + 3, yr - rr]], OL); poly(g, [[cx - 2, yr - rr], [cx, top], [cx + 2, yr - rr]], '#ffd23a'); } // (K8-E) a boss
    if (C.mk) for (let i = 0; i < C.mk * 2; i++) { const w = a + PI / 2 + (i + (C.mk > 1 ? 0.5 : 0)) * PI / C.mk; for (const d of [-0.25, 0, 0.25]) P(g, xr + Math.cos(w + d) * (r - 1), yr + Math.sin(w + d) * (r - 1), '#ffd23a'); } // (K10-P) a ship that stayed: gold marks on its hull (two, then four)
    if (C.t3) for (let i = 0; i < 16; i++) { const q = a + i * PI / 8; P(g, xr + Math.cos(q) * rr, yr + Math.sin(q) * rr, i % 2 ? '#a8641a' : '#ffd23a'); } // (K11-L) a level 150 ship: a gold rim
    if (r >= 7 && !C.mk && !C.t3) for (let i = 0; i < 6; i++) { const q = a + i * PI / 3 + PI / 6; P(g, xr + Math.cos(q) * (r - 2), yr + Math.sin(q) * (r - 2), T[0]); }
    disc(g, xr, yr, Math.max(1, Math.round(r / 2.8)), T[0]); disc(g, xr, yr, Math.max(0, Math.round(r / 5)), '#ffffff');
  }
  // (K10-S) a paint's pattern on the hull; it turns with the ship (u: forward, v: to its side; both -1..1)
  function pattern(g, xr, yr, rr, a, L) {
    if (!L || !L.pat) return; const ca = Math.cos(a), sa = Math.sin(a), c = L.pc, r = rr - 1;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const d = Math.hypot(dx, dy); if (d > r + 0.2) continue;
      const u = (dx * ca + dy * sa) / r, v = (dy * ca - dx * sa) / r; let col = null;
      if (L.pat === 'half') { if (u < -0.1) col = c[0]; } else if (L.pat === 'stripe') { if (((u + 2) * 2.4 | 0) % 2) col = c[0]; }
      else if (L.pat === 'bands') col = c[Math.max(0, Math.min(c.length - 1, (v + 1) / 2 * c.length | 0))]; else if (L.pat === 'shine') { if (Math.abs(dx + dy + r * 0.5) < 1.2) col = c[0]; }
      else if (L.pat === 'stars') { const q = (dx * 7 + dy * 13 + 400) % 17; if (q < 3) col = c[q]; }
      // (K10-T)
      else if (L.pat === 'spots') { if (Math.abs(v) < 0.1 || [[0.45, 0.5], [0.45, -0.5], [-0.35, 0.55], [-0.35, -0.55]].some(([p, q]) => Math.hypot(u - p, v - q) < 0.26)) col = c[0]; }
      else if (L.pat === 'melon') { const q = Math.hypot(u, v); if (q < 0.76) col = (dx * 5 + dy * 3 + 400) % 11 === 0 ? c[1] : c[0]; else if (q < 0.9) col = c[2]; }
      else if (L.pat === 'camo') { const q = Math.sin(u * 4.1 + 1) + Math.sin(v * 5.3 + u * 2) + Math.sin((u - v) * 3.7); if (q > 0.7) col = c[0]; else if (q < -0.8) col = c[1]; }
      else if (L.pat === 'zebra') { if (Math.sin(u * 8 + Math.sin(v * 3.2) * 1.5) > 0.25) col = c[0]; }
      else if (L.pat === 'check') { if ((Math.floor((u + 2) * 2) + Math.floor((v + 2) * 2)) % 2) col = c[0]; }
      else if (L.pat === 'lava') { const q = Math.abs(Math.sin(u * 4 + Math.sin(v * 4) * 1.3) + Math.sin(v * 5 - u * 2) * 0.6); if (q < 0.16) col = c[1]; else if (q < 0.42) col = c[0]; }
      else if (L.pat === 'wheel') col = c[Math.floor(((Math.atan2(v, u) / TAU + 1) % 1) * c.length) % c.length];
      // (K10-Z)
      else if (L.pat === 'cloud') { if ([[0.4, 0.35, 0.3], [0.2, 0.55, 0.28], [-0.45, -0.3, 0.32], [-0.2, -0.5, 0.26], [0.55, -0.45, 0.2]].some(([p, q, s]) => Math.hypot(u - p, v - q) < s)) col = c[0]; }
      else if (L.pat === 'rings') { if (Math.floor(Math.hypot(u, v) * 4.4) % 2) col = c[0]; }
      else if (L.pat === 'honey') { const row = Math.floor((v + 3) * 2.6), x = (u + 3) * 2.2 + (row % 2) * 0.5; if (x % 1 < 0.26 || ((v + 3) * 2.6) % 1 < 0.26) col = c[0]; }
      else if (L.pat === 'swirl') { if (Math.sin(Math.atan2(v, u) * 3 + Math.hypot(u, v) * 5) > 0) col = c[0]; }
      else if (L.pat === 'circuit') { const gx = ((dx % 5) + 5) % 5, gy = ((dy % 5) + 5) % 5; if (!gx && !gy) col = c[1]; else if ((gx === 0 && (dy + 400) % 10 < 6) || (gy === 0 && (dx + 400) % 10 < 6)) col = c[0]; }
      else if (L.pat === 'aurora') { const q = v * 3.2 + Math.sin(u * 4) * 0.7 + 4; if (q % 1.3 < 0.75) col = c[Math.floor(q / 1.3) % c.length]; }
      if (col) P(g, xr + dx, yr + dy, col); }
  }
  // (K10-S) a hat: it sits on top of the ship and stays upright (k: size)
  const hats = new Map();
  function hat(g, x, y, r, id, k) {
    const L = GS.LOOK[id]; if (!L || !L.rows) return; k = k || 1; const key = id + k; let c = hats.get(key); const w = L.rows[0].length, h = L.rows.length;
    if (!c) { let hg; [c, hg] = mk((w + 2) * k, (h + 2) * k); const on = (f) => L.rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') f(i + 1, j + 1, GS.HATC[ch]); }));
      on((i, j) => { for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) R(hg, (i + p) * k, (j + q) * k, k, k, OL); }); on((i, j, col) => R(hg, i * k, j * k, k, k, col)); hats.set(key, c); }
    g.drawImage(c, Math.round(x - c.width / 2), Math.round(y - r - (h - 0.5) * k));
  }
  const NA = 48, SHIP = 72, ships = new Map();
  const ai = (a) => ((Math.round(a / TAU * NA) % NA) + NA) % NA;
  // a ship from the kept pictures (flame: its engine is lit)
  function ship(g, x, y, a, cls, team, flame) {
    const i = ai(a), key = cls + team + (flame ? 'f' : '') + i;
    let c = ships.get(key);
    if (!c) { let sg; [c, sg] = mk(SHIP, SHIP); drawShip(sg, SHIP / 2, SHIP / 2, i / NA * TAU, cls, team, 1, flame); ships.set(key, c); }
    g.drawImage(c, Math.round(x) - SHIP / 2, Math.round(y) - SHIP / 2);
  }
  // a bigger one (menus, icons): drawn straight away
  const icons = new Map();
  function shipIcon(cls, team, k, a) {
    const key = cls + team + k + a; let c = icons.get(key);
    if (!c) { const n = Math.ceil(SHIP * k); let ig; [c, ig] = mk(n, n); drawShip(ig, n / 2, n / 2, a, cls, team, k, false); icons.set(key, c); }
    return c;
  }
  const drones = new Map();
  function drone(g, x, y, a, team) {
    const i = ai(a) >> 1, key = team + ':' + i; let c = drones.get(key);
    if (!c) { let dg; [c, dg] = mk(13, 13); const T = GS.cols(team); polyOL(dg, lp(6.5, 6.5, i / (NA / 2) * TAU, [[4.5, 0], [-3.5, -3.5], [-3.5, 3.5]]), T[1]); P(dg, 6, 6, T[2]); drones.set(key, c); }
    g.drawImage(c, Math.round(x) - 6, Math.round(y) - 6);
  }
  // (K11-A) a mine (its light blinks, in its ship's colour), a moon on a chain, and a wormhole (k: how open it is, 0 to 1)
  function mine(g, x, y, t, team, q) { const T = GS.cols(team); x = Math.round(x); y = Math.round(y); for (const [i, j] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) R(g, x + i - 1, y + j - 1, 3, 3, MET[1]); disc(g, x, y, 4, OL); disc(g, x, y, 3, T[0]); disc(g, x, y, 2, T[1]); if (Math.floor(t * 3 + (q || 0)) % 2) R(g, x - 1, y - 1, 2, 2, '#ffffff'); }
  function moon(g, x, y, r) { x = Math.round(x); y = Math.round(y); r = Math.round(r); disc(g, x, y, r + 1, OL); disc(g, x, y, r, '#8a8fa8'); disc(g, x - 1, y - 1, Math.max(0, r - 1), '#c8cce0'); if (r < 5) return; disc(g, x + 3, y + 2, 2, '#9a9fb8'); disc(g, x - 3, y + 3, 1, '#9a9fb8'); P(g, x + 1, y - 4, '#8a8fa8'); P(g, x - 4, y - 3, '#ffffff'); P(g, x - 3, y - 4, '#ffffff'); }
  function hole(g, x, y, t, k, cols) {
    x = Math.round(x); y = Math.round(y); const r = 13 * k; if (r < 1) return;
    g.globalAlpha = 0.3; disc(g, x, y, Math.round(r + 3), cols[0]); g.globalAlpha = 1; disc(g, x, y, Math.round(r), '#0a0420');
    for (let i = 0; i < 44; i++) { const u = i / 44, a = -t * 3 + u * 7 + (i % 2) * PI, d = r * (1 - u); P(g, x + Math.cos(a) * d, y + Math.sin(a) * d, i % 6 === 0 ? '#ffffff' : cols[i % 2]); }
    const n = 30; for (let i = 0; i < n; i++) { const a = i / n * TAU + t; P(g, x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2), i % 5 ? cols[i % 2] : '#ffffff'); }
  }
  const shotPics = new Map();
  // a shot. f = its health left (0..1): (K7-X) whole, then cracked, then a faint small spark
  function shot(g, x, y, team, r, f) {
    const tier = f == null || f > 0.67 ? 0 : f > 0.34 ? 1 : 2, key = team + ':' + r + ':' + tier; let c = shotPics.get(key);
    if (!c) {
      const n = r * 2 + 5; let sg; [c, sg] = mk(n, n); const T = GS.cols(team), m = Math.floor(n / 2);
      if (tier === 0) { disc(sg, m, m, r + 1, OL); disc(sg, m, m, r, T[1]); P(sg, m - 1, m - 1, T[2]); }
      else if (tier === 1) { disc(sg, m, m, r + 1, OL); disc(sg, m, m, r, T[1]); P(sg, m, m, T[0]); P(sg, m + 1, m - 1, T[0]); if (r > 1) { P(sg, m - 1, m + 1, T[0]); P(sg, m + 1, m + 1, OL); } }
      else { const q = Math.max(1, r - 1); disc(sg, m, m, q + 1, 'rgba(10,10,20,0.6)'); disc(sg, m, m, q, T[0]); P(sg, m, m, T[1]); }
      shotPics.set(key, c);
    }
    g.drawImage(c, Math.round(x) - (c.width >> 1), Math.round(y) - (c.width >> 1));
  }

  /* ---------- rocks ---------- */
  function drawRock(g, x, y, a, k) {
    if (k === 'shard') { polyOL(g, lp(x, y, a, [[6, 0], [-3, 5.2], [-3, -5.2]]), '#2a9ac8'); poly(g, lp(x, y, a, [[6, 0], [-3, -5.2], [0, 0]]), '#7ae0ff'); P(g, x, y, '#e0faff'); }
    else if (k === 'ore') { polyOL(g, lp(x, y, a, [[5, 5], [-5, 5], [-5, -5], [5, -5]]), '#6a5a4e'); poly(g, lp(x, y, a, [[5, -5], [-5, -5], [-5, 5]]), '#9a8a7a'); for (const [px, py] of lp(x, y, a, [[-2, -1], [1, 2], [3, -3], [-3, 3]])) P(g, px, py, '#ffd23a'); }
    else if (GS.ROCKS[k] && GS.ROCKS[k].look) drawLook(g, x, y, a, GS.ROCKS[k]);
    else { const p = [], q = []; for (let i = 0; i < 5; i++) { const t = a + i * TAU / 5; p.push([x + Math.cos(t) * 8, y + Math.sin(t) * 8]); q.push([x + Math.cos(t) * 4, y + Math.sin(t) * 4]); } polyOL(g, p, '#7a3ae0'); poly(g, [p[2], p[3], p[4], [x, y]], '#5a24b0'); poly(g, q, '#c890ff'); P(g, x - 1, y - 2, '#ffffff'); }
  }
  // (K8-C) the Campaign's rocks: four shapes in each material's own colours (pal: dark, main, light, fleck)
  function drawLook(g, x, y, a, D) {
    const [dk, mn, lt, fl] = D.pal, r = D.r;
    if (D.look === 'shard') { polyOL(g, lp(x, y, a, [[r + 1, 0], [-r * 0.5, r * 0.9], [-r * 0.5, -r * 0.9]]), dk); poly(g, lp(x, y, a, [[r + 1, 0], [-r * 0.5, -r * 0.9], [0, 0]]), mn); P(g, x, y, lt); P(g, x + Math.cos(a) * 2, y + Math.sin(a) * 2, fl); }
    else if (D.look === 'block') { const h = r - 1; polyOL(g, lp(x, y, a, [[h, h], [-h, h], [-h, -h], [h, -h]]), dk); poly(g, lp(x, y, a, [[h, -h], [-h, -h], [-h, h]]), mn); for (const [px, py] of lp(x, y, a, [[-2, -1], [1, 2], [3, -3], [-3, 3], [2, 0]])) P(g, px, py, fl); }
    else if (D.look === 'gem') { const p = [], q = []; for (let i = 0; i < 6; i++) { const t = a + i * TAU / 6; p.push([x + Math.cos(t) * (r + 1), y + Math.sin(t) * (r + 1)]); q.push([x + Math.cos(t) * r * 0.5, y + Math.sin(t) * r * 0.5]); } polyOL(g, p, dk); poly(g, [p[3], p[4], p[5], [x, y]], mn); poly(g, q, lt); P(g, x - 1, y - 2, fl); }
    else if (D.look === 'meteor') { // (K10-F) a big lump with a light side, craters and glowing cracks
      const p = []; for (let i = 0; i < 9; i++) { const t = a + i * TAU / 9, rr = r * (0.86 + 0.16 * Math.sin(i * 2.3)); p.push([x + Math.cos(t) * rr, y + Math.sin(t) * rr]); }
      polyOL(g, p, dk); poly(g, [p[0], p[1], p[2], p[3], p[4], [x, y]], mn); const u = r / 10;
      for (const [cx, cy, cr] of [[-3, 3, 3], [4, 4, 1], [5, -3, 1]]) { const [qx, qy] = lp(x, y, a, [[cx * u, cy * u]])[0]; disc(g, qx, qy, cr, cr > 1 ? OL : dk); if (cr > 1) disc(g, qx + 1, qy + 1, 1, dk); }
      for (const [px, py] of lp(x, y, a, [[1, 1], [2, 0], [2, -1], [3, -2], [3, -3], [2, 2], [3, 3], [-2, -4 * u], [-3, -5 * u], [-1, -3 * u]])) P(g, px, py, lt); P(g, x, y, fl); P(g, x + 1, y - 1, fl);
    }
    else if (D.look === 'wreck') { polyOL(g, lp(x, y, a, [[r, -2], [2, -r + 1], [-r + 1, -3], [-r, 3], [-1, r], [r - 1, 3]]), dk); poly(g, lp(x, y, a, [[r - 2, -1], [1, -r + 3], [-r + 3, -2], [-2, 1]]), mn); for (const [px, py] of lp(x, y, a, [[-3, 1], [2, 2], [0, -3]])) P(g, px, py, lt); P(g, x + 1, y, fl); }
    else { const p = []; for (let i = 0; i < 7; i++) { const t = a + i * TAU / 7, rr = r * (0.8 + 0.25 * Math.sin(i * 2.7)); p.push([x + Math.cos(t) * rr, y + Math.sin(t) * rr]); } polyOL(g, p, dk); poly(g, [p[0], p[1], p[2], p[3], [x, y]], mn); for (const [px, py] of lp(x, y, a, [[-2, -2], [2, 1], [-1, 2]])) P(g, px, py, lt); P(g, x + 1, y - 1, fl); }
  }
  // (K8-C) Haven Station: a ring with a hub, docking lights that blink, and slowly turning arms (drawn each frame; small)
  function station(g, x, y, t) {
    x = Math.round(x); y = Math.round(y);
    for (let i = 0; i < 4; i++) { const a = t * 0.25 + i * TAU / 4; const ex = x + Math.cos(a) * 30, ey = y + Math.sin(a) * 30; for (let k = 8; k <= 28; k += 2) P(g, x + Math.cos(a) * k, y + Math.sin(a) * k, '#5a6a9a'); disc(g, ex, ey, 4, OL); disc(g, ex, ey, 3, '#8a9ad0'); P(g, ex - 1, ey - 1, '#d8e0ff'); }
    for (let i = 0; i < 48; i++) { const a = i * TAU / 48; P(g, x + Math.cos(a) * 20, y + Math.sin(a) * 20, i % 2 ? '#3a4a7a' : '#6a7ab0'); }
    disc(g, x, y, 11, OL); disc(g, x, y, 10, '#4a5a8a'); disc(g, x - 1, y - 1, 7, '#7a8ac0'); disc(g, x - 2, y - 2, 3, '#c8d4ff');
    const on = Math.floor(t * 2) % 2 === 0;
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; P(g, x + Math.cos(a) * 14, y + Math.sin(a) * 14, on === (i % 2 === 0) ? '#ffd23a' : '#3a3018'); }
  }
  // (K8-F) an outpost: a small station with two arms and lights in its biome's colour
  function outpost(g, x, y, t, col) {
    x = Math.round(x); y = Math.round(y);
    for (let i = 0; i < 2; i++) { const a = t * 0.3 + i * PI; for (let k = 7; k <= 18; k += 2) P(g, x + Math.cos(a) * k, y + Math.sin(a) * k, '#5a6a9a'); const ex = x + Math.cos(a) * 19, ey = y + Math.sin(a) * 19; disc(g, ex, ey, 3, OL); disc(g, ex, ey, 2, '#8a9ad0'); }
    for (let i = 0; i < 28; i++) { const a = i * TAU / 28; P(g, x + Math.cos(a) * 12, y + Math.sin(a) * 12, i % 2 ? '#3a4a7a' : '#6a7ab0'); }
    disc(g, x, y, 7, OL); disc(g, x, y, 6, '#4a5a8a'); disc(g, x - 1, y - 1, 4, '#7a8ac0'); P(g, x - 2, y - 2, '#d8e0ff');
    const on = Math.floor(t * 2) % 2 === 0; for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + PI / 4; P(g, x + Math.cos(a) * 9, y + Math.sin(a) * 9, on === (i % 2 === 0) ? col : '#2a2a3a'); }
  }
  // (K8-F) a jump gate: a ring of blocks; lit, it turns and swirls
  function gate(g, x, y, t, on, col) {
    x = Math.round(x); y = Math.round(y);
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + (on ? t * 0.4 : 0), px = x + Math.cos(a) * 18, py = y + Math.sin(a) * 18; R(g, px - 2, py - 2, 4, 4, OL); R(g, px - 1, py - 1, 3, 3, on ? (i % 3 ? '#8a9ad0' : col) : '#3a3f5a'); }
    if (on) for (let i = 0; i < 18; i++) { const a = -t * 2 + i * 0.7, r = 3 + (i * 0.8) % 13; P(g, x + Math.cos(a) * r, y + Math.sin(a) * r, i % 3 ? col : '#ffffff'); }
  }
  // (K8-F) a derelict: a dark broken hull; a red light blinks until you salvage it
  function derelict(g, x, y, a, t, done) {
    polyOL(g, lp(x, y, a, [[14, 0], [6, -6], [-4, -7], [-12, -3], [-9, 1], [-13, 6], [-2, 7], [5, 5]]), done ? '#2a2c38' : '#4a4c58');
    poly(g, lp(x, y, a, [[10, 0], [4, -4], [-4, -4], [-2, 2], [4, 3]]), done ? '#3a3c48' : '#6a6c78');
    for (const [px, py] of lp(x, y, a, [[-6, -2], [0, 3], [6, -1]])) P(g, px, py, '#1a1a22');
    const [lx, ly] = lp(x, y, a, [[-8, -4]])[0]; if (!done && Math.floor(t * 2) % 2 === 0) { P(g, lx, ly, '#ff4a3a'); P(g, lx + 1, ly, '#ff9a8a'); }
  }
  const rocks = new Map(), RA = 24;
  function rock(g, x, y, a, k) {
    if (k === 'comet') return comet(g, x, y, a);
    const i = ((Math.round(a / TAU * RA) % RA) + RA) % RA, key = k + i; let c = rocks.get(key);
    if (!c) { let rg; const h = Math.max(12, GS.ROCKS[k].r + 4); [c, rg] = mk(h * 2, h * 2); drawRock(rg, h, h, i / RA * TAU, k); rocks.set(key, c); }
    g.drawImage(c, Math.round(x) - (c.width >> 1), Math.round(y) - (c.width >> 1));
  }
  // (K10-F) a meteor's glowing tail (dir: where it is flying)
  function tail(g, x, y, dir, k) {
    const D = GS.ROCKS[k], r = D.r; for (let i = 7; i >= 1; i--) { g.globalAlpha = 0.42 - i * 0.05; disc(g, x - Math.cos(dir) * (r * 0.4 + i * 3), y - Math.sin(dir) * (r * 0.4 + i * 3), Math.max(1, r - 1 - i), i > 3 ? D.pal[1] : D.pal[2]); } g.globalAlpha = 1;
  }
  // (K10-F) the mark of a ship from another universe: a little portal, 7 x 7, in that universe's colour
  function uni(g, x, y, n) {
    x = Math.round(x); y = Math.round(y); const c = GS.UNI.cols[(n - 1) % GS.UNI.cols.length], Q = (i, j, w, h, col) => R(g, x + i, y + j, w, h, col);
    Q(1, -1, 5, 9, OL); Q(-1, 1, 9, 5, OL); Q(0, 0, 7, 7, OL); Q(2, 0, 3, 1, c); Q(2, 6, 3, 1, c); Q(0, 2, 1, 3, c); Q(6, 2, 1, 3, c); P(g, x + 1, y + 1, c); P(g, x + 5, y + 1, c); P(g, x + 1, y + 5, c); P(g, x + 5, y + 5, c); Q(3, 2, 1, 3, '#ffffff'); Q(2, 3, 3, 1, '#ffffff');
  }
  function comet(g, x, y, dir) {
    for (let i = 14; i >= 1; i--) disc(g, x - Math.cos(dir) * i * 2.2, y - Math.sin(dir) * i * 2.2, Math.max(1, 6 - i * 0.35), 'rgba(255,' + (120 + i * 6) + ',40,' + (0.55 - i * 0.035).toFixed(3) + ')');
    disc(g, x, y, 9, OL); disc(g, x, y, 8, '#e8601a'); disc(g, x - 1, y - 1, 6, '#ff9a3a'); disc(g, x - 2, y - 2, 2, '#ffd890'); P(g, x - 3, y - 3, '#fff');
  }

  /* ---------- the starfield ---------- */
  let far = null, near = null;
  function stars() {
    if (far) return;
    const r = rng(77); let g;
    [far, g] = mk(512, 512);
    g.fillStyle = '#05060f'; g.fillRect(0, 0, 512, 512);
    // nebula clouds that tile: drawn at each wrap too
    for (const [cx, cy, rx, ry, col, s] of [[130, 150, 170, 120, '#1c0e3a', 0.7], [390, 380, 160, 130, '#0a2434', 0.7], [140, 150, 90, 60, '#2c1456', 0.6], [380, 390, 80, 70, '#12384a', 0.6], [420, 90, 90, 70, '#1a1236', 0.5]])
      for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) blob(g, cx + ox, cy + oy, rx, ry, col, s);
    for (let i = 0; i < 520; i++) P(g, r() * 512, r() * 512, r() < 0.25 ? '#8a92c8' : '#3a3f6a');
    [near, g] = mk(512, 512);
    for (let i = 0; i < 90; i++) { const x = Math.floor(r() * 512), y = Math.floor(r() * 512); P(g, x, y, '#ffffff'); if (r() < 0.2) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) P(g, x + a, y + b, '#8a92d0'); }
  }
  // fill the view (w x h) with stars seen from camera (cx, cy)
  function space(g, cx, cy, w, h) {
    stars();
    for (const [img, k] of [[far, 0.3], [near, 0.65]]) {
      const ox = ((-cx * k) % 512 + 512) % 512 - 512, oy = ((-cy * k) % 512 + 512) % 512 - 512;
      for (let x = ox; x < w; x += 512) for (let y = oy; y < h; y += 512) g.drawImage(img, Math.round(x), Math.round(y));
    }
  }
  // the title backdrop: a ringed planet (kept once drawn)
  let planet = null;
  function planetPic() {
    if (planet) return planet;
    let g; [planet, g] = mk(200, 140);
    const pc = [60, 160], pr = 84;
    const ring = (front) => { for (let y = 0; y < 140; y++) for (let x = 0; x < 200; x++) { const dx = x - pc[0], dy = (y - pc[1]) * 3.2 + dx * 0.9, d = Math.hypot(dx, dy); if (d > 118 && d < 138 && ((dy > 0) === front)) P(g, x, y, d < 124 ? '#c8a8e8' : (bay(x, y) < 0.5 ? '#8a6ab8' : '#a88ad0')); } };
    ring(false);
    for (let y = pc[1] - pr; y < 140; y++) for (let x = 0; x < pc[0] + pr; x++) { const dx = x - pc[0], dy = y - pc[1], d = Math.hypot(dx, dy); if (d > pr) continue; const l = (-dx - dy) / pr * 0.6 + 0.5 - d / pr * 0.35, band = Math.sin(y * 0.25 + dx * 0.05) > 0.4, cols = band ? ['#2a1a4a', '#4a2a6a', '#7a4a9a', '#b07ac8'] : ['#1e1438', '#3a2258', '#62408a', '#9a6ab8'], t = Math.max(0, Math.min(2.999, l * 3)), i = Math.floor(t); P(g, x, y, bay(x, y) < t - i ? cols[i + 1] : cols[i]); }
    ring(true);
    return planet;
  }
  function panel(g, x, y, w, h, hot) { R(g, x, y, w, h, hot ? '#ffd23a' : '#5a6a9a'); R(g, x + 1, y + 1, w - 2, h - 2, 'rgba(8,10,28,0.9)'); }

  // (K10-V) a row of police stars, n of them lit, middle at x. dim: the last lit one looks empty (it is about to go)
  const STAR = ['...#...', '...#...', '#######', '.#####.', '..###..', '.##.##.', '.#...#.'], starPics = {};
  function starPic(on) {
    if (starPics[on]) return starPics[on]; const [c, g] = mk(9, 9), put = (f) => STAR.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '#') f(i + 1, j + 1); }));
    put((i, j) => { for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) P(g, i + p, j + q, OL); }); put((i, j) => P(g, i, j, on ? (j < 4 ? '#fff0a0' : '#ffd23a') : '#3a3f5a')); return (starPics[on] = c);
  }
  function badges(g, x, y, n, of, dim) { const x0 = Math.round(x - (of * 9 - 1) / 2) - 1; for (let i = 0; i < of; i++) g.drawImage(starPic(i < n - (dim ? 1 : 0) ? 1 : 0), x0 + i * 9, Math.round(y)); }

  GS.art = { mine, moon, hole, badges, hat, station, outpost, gate, derelict, OL, R, P, disc, ellipse, blob, vgrad, mk, ship, shipIcon, drone, shot, rock, tail, uni, comet, space, planetPic, panel, text, bigText, tw, fitW, drawShip, drawRock, setSmall, isSmall };
})(globalThis);
