/* Reef Keepers - the drawing: critters, sludge, pearls, shots and the reef, all pixel art made in code (no image files).
   Each sprite is drawn once into a small picture with a 1 px outline and kept; a frame only copies them. */
(function (root) {
  'use strict';
  const RK = root.RK;
// ---------- pixel helpers ----------
const OL = '#140f1c';
const FONT_SRC = {
 A:'01110 10001 10001 11111 10001 10001 10001', B:'11110 10001 10001 11110 10001 10001 11110', C:'01110 10001 10000 10000 10000 10001 01110',
 D:'11110 10001 10001 10001 10001 10001 11110', E:'11111 10000 10000 11110 10000 10000 11111', F:'11111 10000 10000 11110 10000 10000 10000',
 G:'01110 10001 10000 10111 10001 10001 01111', H:'10001 10001 10001 11111 10001 10001 10001', I:'01110 00100 00100 00100 00100 00100 01110',
 J:'00111 00010 00010 00010 00010 10010 01100', K:'10001 10010 10100 11000 10100 10010 10001', L:'10000 10000 10000 10000 10000 10000 11111',
 M:'10001 11011 10101 10101 10001 10001 10001', N:'10001 10001 11001 10101 10011 10001 10001', O:'01110 10001 10001 10001 10001 10001 01110',
 P:'11110 10001 10001 11110 10000 10000 10000', Q:'01110 10001 10001 10001 10101 10010 01101', R:'11110 10001 10001 11110 10100 10010 10001',
 S:'01111 10000 10000 01110 00001 00001 11110', T:'11111 00100 00100 00100 00100 00100 00100', U:'10001 10001 10001 10001 10001 10001 01110',
 V:'10001 10001 10001 10001 10001 01010 00100', W:'10001 10001 10001 10101 10101 10101 01010', X:'10001 10001 01010 00100 01010 10001 10001',
 Y:'10001 10001 01010 00100 00100 00100 00100', Z:'11111 00001 00010 00100 01000 10000 11111',
 0:'01110 10001 10011 10101 11001 10001 01110', 1:'00100 01100 00100 00100 00100 00100 01110', 2:'01110 10001 00001 00010 00100 01000 11111',
 3:'11110 00001 00001 01110 00001 00001 11110', 4:'00010 00110 01010 10010 11111 00010 00010', 5:'11111 10000 11110 00001 00001 10001 01110',
 6:'00110 01000 10000 11110 10001 10001 01110', 7:'11111 00001 00010 00100 01000 01000 01000', 8:'01110 10001 10001 01110 10001 10001 01110',
 9:'01110 10001 10001 01111 00001 00010 01100', ' ':'00000 00000 00000 00000 00000 00000 00000',
 '!':'00100 00100 00100 00100 00100 00000 00100', ':':'00000 01100 01100 00000 01100 01100 00000', '-':'00000 00000 00000 11111 00000 00000 00000',
 '.':'00000 00000 00000 00000 00000 01100 01100', '/':'00001 00001 00010 00100 01000 10000 10000', "'":'00100 00100 01000 00000 00000 00000 00000',
 '?':'01110 10001 00001 00010 00100 00000 00100', '+':'00000 00100 00100 11111 00100 00100 00000', '>':'01000 00100 00010 00001 00010 00100 01000',
 '_':'00000 00000 00000 00000 00000 00000 11111', ',':'00000 00000 00000 00000 01100 00100 01000'
};
const FONT = {}; for (const k in FONT_SRC) FONT[k] = FONT_SRC[k].split(' ').map(b => parseInt(b, 2));
function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; return [c, g]; }
function R(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function P(g, x, y, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); }
function ellipse(g, cx, cy, rx, ry, col) { cx = Math.round(cx); cy = Math.round(cy); g.fillStyle = col; for (let y = -ry; y <= ry; y++) { const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / ((ry + .5) * (ry + .5))))); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); } }
function disc(g, cx, cy, r, col) { r = Math.round(r); ellipse(g, cx, cy, r, r, col); }
function ring(g, cx, cy, r, col) { g.fillStyle = col; for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) { const d = Math.hypot(x + .5 - cx, y + .5 - cy); if (Math.abs(d - r) < .55) g.fillRect(x, y, 1, 1); } }
function poly(g, pts, col) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } g.fillStyle = col; for (let py = Math.floor(y0); py <= Math.ceil(y1); py++) for (let px = Math.floor(x0); px <= Math.ceil(x1); px++) { const X = px + .5, Y = py + .5; let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > Y) != (yj > Y) && X < (xj - xi) * (Y - yi) / (yj - yi) + xi) ins = !ins; } if (ins) g.fillRect(px, py, 1, 1); } }
const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bay = (x, y) => (BAY[(y & 3) * 4 + (x & 3)] + .5) / 16;
function vgrad(g, x, y, w, h, cols) { const n = cols.length - 1; for (let j = 0; j < h; j++) { const t = n ? j / (h - 1) * n : 0; const i = Math.min(n - 1, Math.floor(t)), f = t - i; for (let k = 0; k < w; k++) { g.fillStyle = n && bay(x + k, y + j) < f ? cols[i + 1] : cols[Math.max(0, i)]; g.fillRect(x + k, y + j, 1, 1); } } }
function blob(g, cx, cy, rx, ry, col, s) { g.fillStyle = col; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d < 1 && bay(x, y) < (1 - d) * s) g.fillRect(x, y, 1, 1); } }
function textFn(g, str, x, y, s, colFn) { str = String(str).toUpperCase(); let cx = Math.round(x); for (const ch of str) { const gl = FONT[ch] || FONT[' ']; for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (gl[r] >> (4 - c) & 1) { g.fillStyle = colFn(r); g.fillRect(cx + c * s, Math.round(y) + r * s, s, s); } cx += 6 * s; } }
function text(g, str, x, y, col, s = 1, shadow) { if (shadow) textFn(g, str, x + 1, y + 1, s, () => shadow); textFn(g, str, x, y, s, () => col); }
function tw(str, s = 1) { return String(str).length * 6 * s - s; }
function textMid(g, str, cx, y, col, s = 1, shadow) { text(g, str, Math.round(cx - tw(str, s) / 2), y, col, s, shadow); }
function bigText(g, str, x, y, s, rows, ol, shadow) {
  textFn(g, str, x, y + s, s, () => shadow);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) textFn(g, str, x + dx, y + dy, s, () => ol);
  textFn(g, str, x, y, s, r => rows[r]);
}
// make a sprite with an automatic 1px outline. In S a sprite is only a plan until it is first used (see the end of the
// sprites), so loading this file draws nothing and needs no real canvas.
const LAZY = Symbol('lazy');
function sprite(w, h, fn, ol = OL) { return { [LAZY]: true, w, h, fn, ol }; }
function build(w, h, fn, ol = OL) {
  const [a, ga] = mk(w, h); fn(ga);
  const [s, gs] = mk(w, h); gs.drawImage(a, 0, 0); gs.globalCompositeOperation = 'source-in'; gs.fillStyle = ol; gs.fillRect(0, 0, w, h);
  const [b, gb] = mk(w + 2, h + 2); for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) gb.drawImage(s, dx, dy); gb.drawImage(a, 1, 1); return b;
}
function put(g, spr, x, y, s = 1) { g.drawImage(spr, Math.round(x - spr.width * s / 2), Math.round(y - spr.height * s), spr.width * s, spr.height * s); }
Object.assign(FONT_SRC, { '%': '11001 11010 00010 00100 01000 01011 10011', '(': '00010 00100 01000 01000 01000 00100 00010', ')': '01000 00100 00010 00010 00010 00100 01000', '<': '00010 00100 01000 10000 01000 00100 00010', '=': '00000 00000 11111 00000 11111 00000 00000', 'X': FONT_SRC.X });
for (const k in FONT_SRC) FONT[k] = FONT_SRC[k].split(' ').map(b => parseInt(b, 2));
// ---------- palette ----------
const C = { pink: '#ff8a9a', pinkL: '#ffc4cc', pinkD: '#c04a62', coral: '#ff6a4a', coralL: '#ffb08a', coralD: '#b83a2a',
  shell: '#8a9aaa', shellL: '#c4d0da', shellD: '#5a6a7a', pearl: '#fff8f0', pearlD: '#e0d0d8',
  pur: '#8a4ac8', purL: '#c08af0', purD: '#4e2478', orange: '#ff9a3a', orangeD: '#c0602a',
  kelp: '#4a9a3a', kelpL: '#8ad05a', kelpD: '#2a6028', rock: '#6a6a7a', rockD: '#44445a',
  yel: '#ffd84a', yelL: '#fff2a0', yelD: '#c89a20',
  sludge: '#6a7a2a', sludgeL: '#9aaa3a', sludgeD: '#3e4a1a', ooze: '#a8e03a',
  crab: '#d8442a', crabL: '#ff8060', crabD: '#8a2418', tin: '#b8c0c8', tinD: '#7a8290',
  eel: '#2a2238', eelD: '#18121f', rust: '#9a5a2a', rustL: '#c07a3a', rustD: '#5e3418',
  sand: '#e8d098', sandD: '#c8aa6a', water: '#2a8ac0', blueL: '#c8f0ff', eye: '#140f1c' };

// ---------- sprites ----------
const S = {};
S.bub = sprite(5, 5, g => { disc(g, 2, 2, 2, '#8ad8ff'); disc(g, 2, 2, 1, '#c8f0ff'); P(g, 1, 1, '#fff'); });
function urchin(mad) { return sprite(24, 24, g => {
  for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; for (let r = 7; r <= 11; r++) P(g, 12 + Math.cos(a) * r, 13 + Math.sin(a) * r * .9, r > 9 ? C.purL : C.purD); }
  disc(g, 12, 13, 8, C.purD); disc(g, 11, 12, 7, C.pur); disc(g, 9, 9, 2, C.purL);
  R(g, 7, 11, 4, 1, C.eye); R(g, 13, 11, 4, 1, C.eye); R(g, 8, 12, 2, 2, C.eye); R(g, 14, 12, 2, 2, C.eye);
  R(g, 9, 16, 6, 1, C.eye); if (mad) { [[18, 8], [17, 9], [18, 10], [5, 15], [6, 16]].forEach(([x, y]) => P(g, x, y, C.eye)); R(g, 9, 16, 6, 1, '#fff'); R(g, 9, 17, 6, 1, C.eye); }
}); }
S.urchin = urchin(false); S.urchinHurt = urchin(true);
S.anemone = sprite(22, 24, g => {
  ellipse(g, 11, 22, 8, 2, C.rockD); ellipse(g, 11, 21, 7, 2, C.rock);
  for (let i = 0; i < 6; i++) { const bx = 5 + i * 2.4; for (let y = 2 + (i % 2) * 2; y < 14; y++) { const x = bx + Math.sin(y * .5 + i) * 1.6; R(g, x, y, 2, 1, y < 5 + (i % 2) * 2 ? C.pinkL : C.pink); } }
  R(g, 6, 13, 10, 8, C.orange); R(g, 13, 13, 3, 8, C.orangeD); R(g, 7, 13, 1, 8, '#ffc080');
  R(g, 8, 15, 1, 2, C.eye); R(g, 12, 15, 1, 2, C.eye); R(g, 9, 18, 3, 1, C.orangeD);
});
S.kelp = sprite(24, 24, g => {
  for (let t = 0; t <= 1; t += .04) { const x = 13 - t * 8 + Math.sin(t * 6) * 1.2, y = 19 - t * 15; R(g, x, y, 2, 2, C.kelp); }
  [[11, 15, -1], [9, 11, 1], [8, 7, -1]].forEach(([x, y, s]) => ellipse(g, x + s * 3, y, 2, 1, C.kelpL));
  ellipse(g, 5, 4, 4, 2, C.kelpD); disc(g, 5, 2, 2, C.rock); P(g, 4, 1, C.shellL);
  ellipse(g, 13, 20, 6, 3, C.kelpD); ellipse(g, 12, 19, 5, 2, C.kelp);
  P(g, 10, 19, C.eye); P(g, 14, 19, C.eye); R(g, 11, 21, 3, 1, C.kelpD);
  R(g, 6, 22, 14, 2, C.rockD);
});
S.pebble = sprite(5, 5, g => { disc(g, 2, 2, 2, C.rock); P(g, 1, 1, C.shellL); });
S.puffer = sprite(24, 22, g => {
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; P(g, 12 + Math.cos(a) * 10, 11 + Math.sin(a) * 9, C.yelD); }
  disc(g, 12, 11, 8, C.yelD); disc(g, 11, 10, 8, C.yel); ellipse(g, 11, 14, 6, 3, C.yelL);
  poly(g, [[19, 8], [23, 5], [23, 15], [19, 12]], C.orange);
  R(g, 6, 7, 3, 3, '#fff'); R(g, 7, 8, 2, 2, C.eye); R(g, 12, 7, 3, 3, '#fff'); R(g, 13, 8, 2, 2, C.eye);
  R(g, 5, 6, 4, 1, C.eye); R(g, 12, 6, 4, 1, C.eye);
  disc(g, 10, 14, 1, C.eye);
});
S.blob = sprite(20, 24, g => {
  ellipse(g, 11, 17, 9, 6, C.sludgeD); ellipse(g, 10, 16, 8, 6, C.sludge); disc(g, 9, 10, 5, C.sludge); disc(g, 8, 8, 2, C.sludgeL);
  R(g, 4, 22, 2, 2, C.sludgeD); R(g, 13, 22, 2, 1, C.sludgeD); R(g, 8, 23, 1, 1, C.sludgeD);
  R(g, 0, 14, 4, 2, C.sludge); P(g, 0, 16, C.sludgeD);
  disc(g, 7, 11, 2, '#f0f0c0'); P(g, 6, 11, C.eye); P(g, 12, 12, '#f0f0c0'); P(g, 11, 12, C.eye);
  R(g, 6, 16, 6, 2, '#2a3010'); P(g, 7, 16, '#f0f0c0');
  R(g, 14, 9, 3, 2, '#c84a3a'); P(g, 15, 8, '#e8e8e8');
});
S.cancrab = sprite(26, 24, g => {
  for (let i = 0; i < 3; i++) { R(g, 12 + i * 3, 19, 1, 4, C.crabD); R(g, 13 + i * 3, 22, 2, 1, C.crabD); }
  ellipse(g, 17, 15, 8, 5, C.crabD); ellipse(g, 17, 14, 7, 4, C.crab); R(g, 13, 11, 4, 1, C.crabL);
  R(g, 14, 6, 1, 5, C.crabD); R(g, 20, 6, 1, 5, C.crabD); disc(g, 14, 5, 1, '#fff'); disc(g, 20, 5, 1, '#fff'); P(g, 14, 5, C.eye); P(g, 20, 5, C.eye);
  disc(g, 23, 9, 2, C.crab); P(g, 24, 7, C.crabD);
  R(g, 1, 5, 9, 17, C.tinD); R(g, 2, 5, 7, 17, C.tin); R(g, 2, 6, 7, 1, C.tinD); R(g, 2, 20, 7, 1, C.tinD);
  R(g, 2, 10, 7, 6, '#c84a3a'); R(g, 3, 12, 5, 1, '#ffd84a'); R(g, 3, 6, 1, 14, '#e8eef4');
  R(g, 9, 12, 4, 2, C.crab);
});
// the Can Crab once its can is knocked away: claws up
S.crab = sprite(26, 24, g => {
  for (let i = 0; i < 3; i++) { R(g, 12 + i * 3, 19, 1, 4, C.crabD); R(g, 13 + i * 3, 22, 2, 1, C.crabD); }
  ellipse(g, 17, 15, 8, 5, C.crabD); ellipse(g, 17, 14, 7, 4, C.crab); R(g, 13, 11, 4, 1, C.crabL);
  R(g, 14, 6, 1, 5, C.crabD); R(g, 20, 6, 1, 5, C.crabD); disc(g, 14, 5, 1, '#fff'); disc(g, 20, 5, 1, '#fff'); P(g, 14, 5, C.eye); P(g, 20, 5, C.eye);
  disc(g, 23, 9, 2, C.crab); P(g, 24, 7, C.crabD);
  R(g, 8, 12, 4, 2, C.crab); disc(g, 7, 10, 3, C.crab); P(g, 5, 8, C.crabD); P(g, 6, 7, C.crabD); R(g, 7, 13, 3, 1, C.crabD);
});
S.eel = sprite(30, 18, g => {
  for (let x = 3; x < 28; x++) { const y = 9 + Math.sin(x * .38) * 3, r = Math.max(1, 4 - x / 9); disc(g, x, y, r, C.eel); }
  for (let x = 6; x < 26; x += 2) P(g, x, 9 + Math.sin(x * .38) * 3 - 2, ['#ff6aa0', '#ffd84a', '#6aff9a', '#6ac8ff', '#c08af0'][x % 5]);
  disc(g, 4, 9, 4, C.eel); R(g, 2, 7, 2, 2, C.yel); P(g, 2, 8, C.eye); R(g, 0, 11, 4, 1, C.eelD);
  for (let x = 8; x < 22; x += 3) P(g, x, 9 + Math.sin(x * .38) * 3 - 4, C.eelD);
});
S.barrel = sprite(34, 38, g => {
  R(g, 10, 31, 5, 7, C.rustD); R(g, 20, 31, 5, 7, C.rustD);
  R(g, 7, 7, 22, 25, C.rustD); R(g, 8, 7, 20, 25, C.rust); R(g, 9, 7, 3, 25, C.rustL);
  R(g, 7, 12, 22, 2, C.rustD); R(g, 7, 25, 22, 2, C.rustD);
  [[22, 16], [12, 21], [25, 28], [17, 9]].forEach(([x, y]) => R(g, x, y, 2, 2, '#6a3a18'));
  R(g, 11, 16, 14, 6, '#1a1410'); R(g, 13, 18, 2, 2, C.ooze); R(g, 20, 18, 2, 2, C.ooze);
  ellipse(g, 18, 7, 11, 3, C.sludgeD); ellipse(g, 18, 6, 10, 2, C.ooze); R(g, 10, 8, 2, 5, C.ooze); R(g, 24, 8, 2, 3, C.ooze); P(g, 15, 4, '#e0ff8a');
  R(g, 0, 17, 8, 5, C.rust); R(g, 0, 16, 4, 7, C.rustD); R(g, 28, 18, 5, 4, C.rust);
});
S.gate = sprite(30, 14, g => {
  ellipse(g, 15, 9, 14, 4, C.pinkD); ellipse(g, 15, 8, 12, 3, C.pink); ellipse(g, 15, 8, 7, 1, '#5a1a2a');
  for (let x = 5; x <= 25; x += 3) { P(g, x, 5, C.pearl); P(g, x, 6, C.pearl); }
  R(g, 2, 7, 26, 1, C.pinkD); disc(g, 25, 3, 1, C.pearl);
});
// ---------- clam, oyster and pearl looks (K8-L): brighter, so the money and the two starter critters stand out.
// Each look is made from a palette, so the concept page can show other choices. LOOK.*.pick is the one the game uses.
const LOOK = {
  clam: {
    sunset: { name: 'Sunset Scallop', fan: ['#ff3a6a', '#ff7a3a', '#ffc23a', '#ff4a9a', '#ff4a9a', '#ffc23a', '#ff7a3a', '#ff3a6a'], ridge: '#a8204a', hi: '#fff0c0', lip: '#ffd84a', mouth: '#4a0a3a', bub: '#6ae8ff', low: '#e03a80', lowL: '#ff8ac0', lowD: '#8a1a4a', spot: '#ffd84a' },
    lagoon: { name: 'Lagoon', fan: ['#1a9ad8', '#2ac8c8', '#5ae0a0', '#3ab0f0', '#3ab0f0', '#5ae0a0', '#2ac8c8', '#1a9ad8'], ridge: '#0e4a78', hi: '#e0fff8', lip: '#ffd84a', mouth: '#0a2a4a', bub: '#ff8ad0', low: '#1a7ab8', lowL: '#6ad8f0', lowD: '#0e4a78', spot: '#ffd84a' },
    tiger: { name: 'Tiger', fan: ['#ff7a1a', '#ff9a3a', '#ff7a1a', '#ff9a3a', '#ff9a3a', '#ff7a1a', '#ff9a3a', '#ff7a1a'], ridge: '#7a2a0a', stripe: '#2a0a0a', hi: '#fff0c0', lip: '#ffd84a', mouth: '#2a0a0a', bub: '#6ae8ff', low: '#1ab0a0', lowL: '#7af0e0', lowD: '#0a6a60', spot: '#ffd84a' },
    royal: { name: 'Royal', fan: ['#6a2ac8', '#8a4ae8', '#6a2ac8', '#a86af0', '#a86af0', '#6a2ac8', '#8a4ae8', '#6a2ac8'], ridge: '#ffd84a', hi: '#ffffff', lip: '#ffd84a', studs: '#fff4fa', mouth: '#2a0a3a', bub: '#ffd84a', low: '#ffc23a', lowL: '#fff2a0', lowD: '#b07a10', spot: '#ff4a9a' },
    berry: { name: 'Strawberry', fan: ['#e01a5a', '#ff2a6a', '#e01a5a', '#ff3a7a', '#ff3a7a', '#e01a5a', '#ff2a6a', '#e01a5a'], ridge: '#8a0a3a', dots: '#fff2a0', hi: '#ffc0d0', lip: '#7ae05a', mouth: '#4a0a2a', bub: '#ffffff', low: '#3a9a3a', lowL: '#8ae07a', lowD: '#1a5a1a', spot: '#fff2a0' },
    neon: { name: 'Neon Night', fan: ['#141a4a', '#1a2a6a', '#141a4a', '#1a2a6a', '#1a2a6a', '#141a4a', '#1a2a6a', '#141a4a'], ridge: '#3af0ff', hi: '#ff6af0', lip: '#ff3ad8', mouth: '#05051a', bub: '#3af0ff', low: '#1a2a6a', lowL: '#3af0ff', lowD: '#0a0f2a', spot: '#ff6af0' },
    candy: { name: 'Candy', fan: ['#ff4a6a', '#ff9a3a', '#ffd84a', '#6ad84a', '#3ac8e8', '#6a8aff', '#b06af0', '#ff6ac8'], ridge: '#3a1a4a', hi: '#ffffff', lip: '#fff2a0', mouth: '#3a0a3a', bub: '#fff2a0', low: '#b06af0', lowL: '#e0b0ff', lowD: '#5a2a8a', spot: '#ff8ac8' },
  },
  oyster: {
    nacre: { name: 'Mother of Pearl', topD: '#1a6a8a', top: '#3ab0c0', sheen: '#ffb0e0', sheen2: '#c8b0ff', pearl: '#fff4fa', pearlD: '#f0a8d0', glint: '#8ae8ff', lowD: '#1a6a8a', low: '#4ac8c8', lowL: '#a8f0e8', lip: '#ff7ab8', blush: '#ff7aa8' },
    amethyst: { name: 'Amethyst', topD: '#4a2a8a', top: '#8a5ad8', sheen: '#8ae8ff', sheen2: '#ffd0f0', pearl: '#fff8e0', pearlD: '#ffc83a', glint: '#ffffff', lowD: '#4a2a8a', low: '#a07ae8', lowL: '#d8c0ff', lip: '#ffd84a', blush: '#ff8ac8' },
    golden: { name: 'Golden', topD: '#a8700a', top: '#ffc23a', sheen: '#fff2a0', sheen2: '#ffffff', pearl: '#fff4fa', pearlD: '#ff7ab8', glint: '#ffffff', lowD: '#a8700a', low: '#ffd84a', lowL: '#fff2a0', lip: '#ff5a9a', blush: '#ff7a5a', stars: '#ffffff' },
    galaxy: { name: 'Galaxy', topD: '#14103a', top: '#2a2a7a', sheen: '#8ae8ff', sheen2: '#ff9ad8', pearl: '#e8fcff', pearlD: '#3ac8f0', glint: '#ffffff', lowD: '#14103a', low: '#3a3a9a', lowL: '#c8c8ff', lip: '#8ae8ff', blush: '#ff6ac8', stars: '#ffffff' },
    rainbow: { name: 'Rainbow Shell', topD: '#1a5a9a', top: '#5ac8f0', sheen: '#ffffff', sheen2: '#ffffff', bands: '#ff8ab8', bands2: '#ffe27a', pearl: '#fff4fa', pearlD: '#f0a8d0', glint: '#8ae8ff', lowD: '#1a5a9a', low: '#6ad8f0', lowL: '#c8f8ff', lip: '#ff7ab8', blush: '#ff7aa8' },
    barnacle: { name: 'Barnacle Rock', topD: '#3a5a3a', top: '#6a8a5a', sheen: '#a8d07a', sheen2: '#d8e8c0', barn: '#e8e0d0', pearl: '#fff4fa', pearlD: '#ff6ab0', glint: '#8ae8ff', lowD: '#3a5a3a', low: '#7a9a6a', lowL: '#c0d8a0', lip: '#ff7ab8', blush: '#ff7aa8' },
    coral: { name: 'Coral', topD: '#a83a3a', top: '#ff7a5a', sheen: '#ffe0a0', sheen2: '#ffffff', pearl: '#ffffff', pearlD: '#8ad8ff', glint: '#c8f0ff', lowD: '#a83a3a', low: '#ff9a7a', lowL: '#ffd0b0', lip: '#ffd84a', blush: '#ff4a7a' },
  },
  pearl: {
    rose: { name: 'Rose', rim: '#d0408a', body: '#fff4fa', shade: '#f8c0dc', sheen: '#8ae8ff', sheen2: '#ffe27a', glow: 'rgba(255,90,170,.2)', glow2: 'rgba(255,220,120,.34)' },
    gold: { name: 'Gold', rim: '#b0700a', body: '#fff2b0', shade: '#ffd24a', sheen: '#ffffff', sheen2: '#ff9a3a', glow: 'rgba(255,190,40,.22)', glow2: 'rgba(255,240,160,.34)' },
    black: { name: 'Black Pearl', rim: '#5a3a8a', body: '#2a2a4a', shade: '#1a1a30', sheen: '#6affb0', sheen2: '#c08aff', glow: 'rgba(120,60,200,.22)', glow2: 'rgba(100,255,180,.24)' },
    opal: { name: 'Opal', rim: '#7a4ac8', body: '#f8f4ff', shade: '#d8c8f8', sheen: '#8ae8ff', sheen2: '#ff8ad0', opal: true, glow: 'rgba(180,120,255,.2)', glow2: 'rgba(140,240,255,.3)' },
    ruby: { name: 'Red Pearl', rim: '#8a0a2a', body: '#ff5a7a', shade: '#c01a3a', sheen: '#ffd0d8', sheen2: '#fff2a0', glow: 'rgba(255,40,80,.2)', glow2: 'rgba(255,200,120,.3)' },
    sea: { name: 'Sea Glass', rim: '#1a6ab8', body: '#f0faff', shade: '#a8d8f8', sheen: '#ff9ad8', sheen2: '#c8f0ff', glow: 'rgba(60,160,255,.2)', glow2: 'rgba(200,240,255,.34)' },
  },
};
LOOK.clam.pick = LOOK.clam.sunset; LOOK.oyster.pick = LOOK.oyster.nacre; LOOK.pearl.pick = LOOK.pearl.sea;
function clamLook(p) { return sprite(22, 22, g => {
  const hx = 11, hy = 10, rim = [[2, 9], [3, 5], [5, 2], [8, 1], [11, 0], [14, 1], [17, 2], [19, 5], [20, 9]];
  poly(g, rim.concat([[hx, hy]]), p.fan[4]);
  for (let i = 0; i < 8; i++) poly(g, [[hx, hy], rim[i], rim[i + 1]], p.fan[i]);
  for (let i = 1; i < 8; i++) for (let t = .3; t < .95; t += .1) P(g, hx + (rim[i][0] - hx) * t, hy + (rim[i][1] - hy) * t, p.ridge);
  if (p.stripe) for (let i = 0; i < 8; i++) { const a = rim[i], b = rim[i + 1]; for (let t = .45; t < .95; t += .12) P(g, hx + ((a[0] + b[0]) / 2 - hx) * t, hy + ((a[1] + b[1]) / 2 - hy) * t, p.stripe); }
  if (p.dots) [[5, 5], [8, 3], [14, 3], [17, 5], [11, 5], [7, 6], [15, 6]].forEach(([x, y]) => P(g, x, y, p.dots));
  P(g, 6, 3, p.hi); P(g, 7, 2, p.hi); P(g, 10, 1, p.hi); P(g, 11, 1, p.hi); P(g, 15, 2, p.hi);
  R(g, 2, 9, 19, 1, p.lip); if (p.studs) for (let x = 3; x <= 19; x += 4) { P(g, x, 9, p.studs); P(g, x, 8, '#fff'); }
  ellipse(g, 11, 13, 8, 3, p.mouth); R(g, 4, 10, 15, 1, '#2a0418');
  disc(g, 11, 13, 1, p.bub); P(g, 10, 12, '#fff');
  R(g, 6, 11, 3, 3, '#fff'); R(g, 7, 12, 2, 2, C.eye); R(g, 13, 11, 3, 3, '#fff'); R(g, 14, 12, 2, 2, C.eye);
  ellipse(g, 11, 17, 10, 3, p.lowD); ellipse(g, 11, 16, 9, 2, p.low); R(g, 3, 15, 17, 1, p.lowL);
  for (let x = 4; x <= 18; x += 3) R(g, x, 16, 1, 3, p.lowD);
  [[6, 17], [12, 18], [17, 17]].forEach(([x, y]) => P(g, x, y, p.spot));
  R(g, 4, 20, 14, 2, C.rockD);
}); }
function oysterLook(p) { return sprite(22, 22, g => {
  poly(g, [[2, 12], [5, 6], [11, 4], [17, 6], [20, 12]], p.topD); poly(g, [[3, 12], [6, 7], [11, 5], [16, 7], [19, 12]], p.top);
  if (p.bands) { for (let x = 5; x <= 17; x++) P(g, x, 10, p.bands); for (let x = 6; x <= 16; x++) P(g, x, 8, p.bands2); }
  if (p.barn) [[5, 10], [17, 10], [15, 7]].forEach(([x, y]) => { disc(g, x, y, 1, p.barn); P(g, x, y, p.topD); });
  [[5, 10], [6, 9], [16, 9], [17, 10]].forEach(([x, y]) => P(g, x, y, p.sheen));
  if (p.stars) [[6, 8], [16, 8], [4, 11], [18, 11], [4, 16], [18, 15], [8, 19], [14, 19]].forEach(([x, y]) => P(g, x, y, p.stars)); [[7, 8], [15, 8], [11, 5]].forEach(([x, y]) => P(g, x, y, p.sheen2));
  disc(g, 11, 10, 4, p.pearlD); disc(g, 11, 9, 4, p.pearl); P(g, 9, 7, '#fff'); P(g, 10, 7, '#fff'); P(g, 9, 8, '#fff'); P(g, 13, 11, p.glint); P(g, 14, 10, p.glint);
  ellipse(g, 11, 16, 10, 5, p.lowD); ellipse(g, 11, 15, 9, 4, p.low);
  for (let x = 3; x <= 19; x++) P(g, x, 11 + (x % 2), p.lip);
  [[4, 14], [7, 18], [15, 13], [17, 17], [12, 19], [5, 18]].forEach(([x, y]) => P(g, x, y, p.lowL)); [[10, 13], [18, 15]].forEach(([x, y]) => P(g, x, y, p.sheen));
  R(g, 7, 14, 2, 2, C.eye); R(g, 13, 14, 2, 2, C.eye); P(g, 7, 14, '#fff'); P(g, 13, 14, '#fff');
  R(g, 5, 16, 2, 1, p.blush); R(g, 15, 16, 2, 1, p.blush); R(g, 9, 17, 4, 1, p.lowD); P(g, 8, 16, p.lowD); P(g, 13, 16, p.lowD);
}); }
function pearlLook(p) { return sprite(9, 9, g => {
  disc(g, 4, 4, 4, p.rim); disc(g, 4, 4, 3, p.body);
  R(g, 3, 6, 3, 1, p.shade); P(g, 6, 5, p.shade); P(g, 5, 6, p.shade); P(g, 6, 4, p.sheen2);
  if (p.opal) [[5, 2, '#ff8ad0'], [6, 3, '#8ae8ff'], [2, 5, '#a8ff9a'], [4, 4, '#ffd84a'], [3, 6, '#c08aff']].forEach(([x, y, c]) => P(g, x, y, c));
  P(g, 2, 2, '#fff'); P(g, 3, 2, '#fff'); P(g, 2, 3, '#fff'); P(g, 5, 5, p.sheen);
}); }
S.clam = clamLook(LOOK.clam.pick); S.oyster = oysterLook(LOOK.oyster.pick); S.pearl = pearlLook(LOOK.pearl.pick);
// each sprite is drawn the first time it is used, then kept
for (const k of Object.keys(S)) {
  const p = S[k]; if (!p || !p[LAZY]) continue; let made = null;
  Object.defineProperty(S, k, { enumerable: true, get: () => made || (made = build(p.w, p.h, p.fn, p.ol)) });
}
function pearl(g, x, y, ph, spr, pal) {
  spr = spr || S.pearl; pal = pal || LOOK.pearl.pick; ph = ph || 0;
  disc(g, x, y - 5, 8, pal.glow); disc(g, x, y - 5, 6, pal.glow2);
  put(g, spr, x, y + 1);
  const n = ((ph % 1) + 1) % 1 < .5 ? 2 : 1, sx = x + 5, sy = y - 9;
  P(g, sx, sy, '#fff'); for (let i = 1; i <= n; i++) for (const [dx, dy] of [[i, 0], [-i, 0], [0, i], [0, -i]]) P(g, sx + dx, sy + dy, '#fff6c0');
}
function bubbles(g, x, y, n, rnd) { for (let i = 0; i < n; i++) { const bx = x + (rnd() - .5) * 8, by = y - i * 5 - rnd() * 3; ring(g, bx, by, 1 + (i % 2), 'rgba(200,240,255,.7)'); } }
function stingRings(g, x, y, n = 3) { for (let i = 0; i < n; i++) ring(g, x, y, 6 + i * 6, `rgba(255,170,190,${.7 - i * .2})`); }
function rays(g, x0, w, h, rnd) { for (let i = 0; i < 6; i++) { const x = x0 + rnd() * w, s = 6 + rnd() * 10; poly(g, [[x, 0], [x + s, 0], [x + s + 40, h], [x + 40, h]], 'rgba(200,240,255,.07)'); } }

// ---------- skins (K8-Q): the looks you can buy or earn. Clam, oyster and pearl use their LOOK palettes; the other
// critters swap the colours of their usual sprite (RECOLOR maps a palette name in C, or 'body', to the new colour).
const RECOLOR = {
  urchin: { starfire: { purL: '#ffd08a', pur: '#ff7a3a', purD: '#b8401a' }, frost: { purL: '#e8fcff', pur: '#8ad8f0', purD: '#3a7aa8' }, lava: { purL: '#ffb03a', pur: '#c8281a', purD: '#3a0a0a' } },
  anemone: { sunny: { pinkL: '#fff2a0', pink: '#c8f04a', orange: '#3ab86a', orangeD: '#1a7a3a', body: '#8ae8a0' }, glow: { pinkL: '#c8fcff', pink: '#3af0ff', orange: '#8a4ac8', orangeD: '#4e2478', body: '#c08af0' },
    midnight: { pinkL: '#ff9ad8', pink: '#c03a9a', orange: '#2a2a5a', orangeD: '#14143a', body: '#4a4a8a', rock: '#3a3a4a', rockD: '#24242e' } },
  kelp: { autumn: { kelp: '#c8501a', kelpL: '#ffa03a', kelpD: '#7a2a0a' }, golden: { kelp: '#d8a820', kelpL: '#fff07a', kelpD: '#8a6a10' }, ghost: { kelp: '#8ad8d0', kelpL: '#e0fff8', kelpD: '#4a8a90' } },
  puffer: { blue: { yel: '#5ab8ff', yelL: '#c8ecff', yelD: '#2a6ab8', orange: '#ff7ab8' }, spotty: { yel: '#ff8ab8', yelL: '#ffd0e4', yelD: '#c04a7a', orange: '#ffd84a' }, gold: { yel: '#ffc23a', yelL: '#fff6c0', yelD: '#a87010', orange: '#ff5a3a' } },
};
const SRC = Object.assign({}, C, { body: '#ffc080' });
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function recolor(spr, map) {
  const [c, g] = mk(spr.width, spr.height); g.drawImage(spr, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), px = im.data, tab = new Map();
  for (const k in map) { const f = rgb(SRC[k]); tab.set(f[0] << 16 | f[1] << 8 | f[2], rgb(map[k])); }
  for (let i = 0; i < px.length; i += 4) { if (!px[i + 3]) continue; const to = tab.get(px[i] << 16 | px[i + 1] << 8 | px[i + 2]); if (to) { px[i] = to[0]; px[i + 1] = to[1]; px[i + 2] = to[2]; } }
  g.putImageData(im, 0, 0); return c;
}
const made = (pl) => (pl && pl[LAZY] ? build(pl.w, pl.h, pl.fn, pl.ol) : pl);
const skins = new Map();
// skin('clam', 'tiger') is a sprite; skin('pearl', id) is { spr, pal }; skin('urchinHurt', id) is the hurt urchin in that skin
function skin(kind, id) {
  const key = kind + ':' + id; if (skins.has(key)) return skins.get(key);
  let v;
  if (kind === 'pearl') { const pal = LOOK.pearl[id] || LOOK.pearl.pick; v = { spr: pal === LOOK.pearl.pick ? S.pearl : made(pearlLook(pal)), pal }; }
  else if (kind === 'clam' || kind === 'oyster') { const pal = LOOK[kind][id]; v = !pal || pal === LOOK[kind].pick ? S[kind] : made(kind === 'clam' ? clamLook(pal) : oysterLook(pal)); }
  else { const base = kind === 'urchinHurt' ? 'urchin' : kind, map = RECOLOR[base] && RECOLOR[base][id]; v = map ? recolor(S[kind], map) : S[kind]; }
  skins.set(key, v); return v;
}

// a white copy of a sprite, for the flash when it is hit
const flashes = new Map();
function flash(spr) { let f = flashes.get(spr); if (!f) { const [c, g] = mk(spr.width, spr.height); g.drawImage(spr, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); f = c; flashes.set(spr, f); } return f; }
// text helpers in the style of the hub: a = 'l' | 'c' | 'r', sh = shadow colour (or null)
function say(g, str, x, y, col, o) { o = o || {}; const s = o.s || 1, w = tw(str, s), xx = o.a === 'c' ? x - w / 2 : o.a === 'r' ? x - w : x; text(g, str, Math.round(xx), Math.round(y), col, s, o.sh === undefined ? OL : o.sh); }
function panel(g, x, y, w, h, hot, fill) { R(g, x, y, w, h, OL); R(g, x + 1, y + 1, w - 2, h - 2, hot ? '#ffd0a0' : '#ffb0a0'); R(g, x + 2, y + 2, w - 4, h - 4, fill || (hot ? 'rgba(20,52,84,.96)' : 'rgba(6,24,44,.94)')); }

// ---------- the title picture (no menu, no cast: those are drawn live) ----------
let titlePic = null;
function title() {
  if (titlePic) return titlePic;
  const [c, g] = mk(320, 180), W = 320, rnd = rng(11);
  vgrad(g, 0, 0, W, 130, ['#4ac4e0', '#2a8ac0', '#1a64a0', '#124a80', '#0e3a6a']);
  R(g, 0, 0, W, 3, '#8ae4f4'); for (let x = 0; x < W; x += 2) P(g, x, 3 + Math.round(Math.sin(x * .2) * 1), '#8ae4f4');
  rays(g, -20, 300, 130, rnd);
  for (let x = 0; x < W; x++) { const h = 96 + Math.sin(x * .05) * 7 + Math.sin(x * .13 + 2) * 4; R(g, x, h, 1, 130 - h, '#0e4070'); }
  [[100, 92, 7], [120, 96, 5], [186, 94, 8], [204, 98, 5]].forEach(([x, y, r]) => { disc(g, x, y, r, '#0c3a66'); R(g, x - 1, y + r, 2, 8, '#0c3a66'); });
  blob(g, 280, 96, 60, 50, 'rgba(110,100,40,.55)', .7);
  [[240, 104, 0], [262, 108, 1], [298, 100, 0]].forEach(([x, y, tip]) => { if (tip) { R(g, x, y + 8, 18, 12, '#3a2414'); R(g, x + 1, y + 9, 16, 10, C.rustD); R(g, x + 5, y + 9, 2, 10, '#3a2414'); } else { R(g, x, y, 12, 20, '#3a2414'); R(g, x + 1, y + 1, 10, 19, C.rustD); R(g, x + 1, y + 5, 10, 1, '#3a2414'); R(g, x + 1, y + 13, 10, 1, '#3a2414'); } });
  R(g, 6, 70, 54, 58, C.coralD); R(g, 7, 71, 52, 57, C.coral);
  for (const [x, h] of [[4, 52], [24, 40], [46, 56]]) { R(g, x, h, 14, 76 - h + 50, C.coralD); R(g, x + 1, h + 1, 12, 76 - h + 50, C.coral); disc(g, x + 7, h, 7, C.coral); disc(g, x + 5, h - 2, 2, C.coralL); }
  for (let i = 0; i < 40; i++) P(g, 6 + rnd() * 54, 50 + rnd() * 76, C.coralL);
  [[11, 88], [31, 76], [52, 92]].forEach(([x, y]) => { blob(g, x + 3, y + 4, 9, 8, 'rgba(255,230,150,.45)', .7); R(g, x, y, 7, 9, '#3a1a14'); R(g, x + 1, y + 1, 5, 8, '#ffd27a'); disc(g, x + 3, y + 1, 2, '#ffd27a'); });
  R(g, 26, 104, 12, 24, '#3a1a14'); disc(g, 32, 104, 6, '#3a1a14'); R(g, 27, 104, 10, 24, '#7a4426'); disc(g, 32, 104, 5, '#7a4426');
  R(g, 0, 124, W, 4, C.sandD); for (let x = 0; x < W; x += 4) P(g, x + 2, 123, C.sandD);
  for (let y = 128; y < 180; y += 10) for (let x = 0; x < W; x += 20) R(g, x, y, 20, 10, ((x / 20 + (y - 128) / 10) % 2) ? '#e0c68a' : C.sand);
  for (let i = 0; i < 70; i++) P(g, rnd() * W, 129 + rnd() * 50, C.sandD);
  [[8, 1], [300, 1], [214, 0], [78, 0]].forEach(([x, f]) => { for (let y = 178; y > 132; y -= 2) R(g, x + Math.sin(y * .25 + x) * 2, y, 2, 2, f ? C.kelp : C.kelpD); });
  blob(g, 280, 140, 50, 14, 'rgba(110,100,40,.45)', .7);
  R(g, 65, 9, 190, 66, OL); R(g, 66, 10, 188, 64, '#2e5a66'); R(g, 68, 12, 184, 60, '#3a7080');
  for (let i = 0; i < 50; i++) R(g, 70 + rnd() * 176, 13 + rnd() * 58, 2 + rnd() * 5, 1, '#336472');
  for (let i = 0; i < 26; i++) { const x = 66 + rnd() * 186, y = rnd() < .5 ? 10 + rnd() * 3 : 70 + rnd() * 3; disc(g, x, y, 1, '#d8dce0'); P(g, x, y, '#8a9aa8'); }
  for (let x = 70; x < 250; x += 11) { const len = 4 + Math.round(Math.sin(x) * 3 + 3); for (let y = 0; y < len; y++) P(g, x + Math.sin(y * .7) * 1, 74 + y, C.kelp); }
  R(g, 100, 75, 5, 50, '#1e3a44'); R(g, 215, 75, 5, 50, '#1e3a44');
  const coral = ['#fff4f0', '#ffd8d0', '#ffb0a0', '#ff8a7a', '#e8605a', '#c04048', '#8a2a3a'];
  bigText(g, 'REEF', Math.round(160 - tw('REEF', 3) / 2), 15, 3, coral, OL, '#14202a');
  bigText(g, 'KEEPERS', Math.round(160 - tw('KEEPERS', 3) / 2), 40, 3, coral, OL, '#14202a');
  textMid(g, 'HOLD THE REEF TILL THE TIDE TURNS', 160, 64, '#e8f8ff', 1, '#14202a');
  titlePic = c; return c;
}

// ---------- the reef in a tide (everything that never moves) ----------
let fieldPic = null;
function field() {
  if (fieldPic) return fieldPic;
  const [c, g] = mk(320, 180), W = 320, X0 = 48, Y0 = 38, TW = 26, TH = 27, rnd = rng(5);
  vgrad(g, 0, 34, W, 146, ['#1a64a0', '#124a80']);
  for (let r = 0; r < 5; r++) for (let cc = 0; cc < 9; cc++) R(g, X0 + cc * TW, Y0 + r * TH, TW, TH, (r + cc) % 2 ? '#e0c68a' : C.sand);
  for (let i = 0; i < 160; i++) P(g, X0 + rnd() * 234, Y0 + 2 + rnd() * 133, C.sandD);
  for (let r = 1; r < 5; r++) R(g, X0, Y0 + r * TH, 234, 1, 'rgba(120,90,40,.3)');
  R(g, 0, 172, W, 8, C.sandD); for (let x = 0; x < W; x += 3) P(g, x + 1, 175, '#b0925a');
  rays(g, 30, 220, 180, rnd);
  R(g, 0, 34, W, 5, C.coralD); for (let x = 0; x < W; x += 4) { P(g, x + 1, 34, C.coral); P(g, x + 2, 33, C.pink); }
  R(g, 0, 39, 30, 141, C.coralD); R(g, 0, 39, 28, 141, C.coral); for (let i = 0; i < 60; i++) P(g, rnd() * 28, 40 + rnd() * 138, C.coralL); R(g, 29, 39, 1, 141, OL);
  [[6, 60], [6, 120]].forEach(([x, y]) => { R(g, x, y, 14, 14, '#3a1a14'); R(g, x + 1, y + 1, 12, 12, '#ffd27a'); disc(g, x + 7, y + 1, 6, '#ffd27a'); R(g, x + 6, y, 1, 14, '#3a1a14'); });
  R(g, 30, 39, 18, 141, C.sandD); for (let i = 0; i < 40; i++) P(g, 30 + rnd() * 18, 40 + rnd() * 138, '#b0925a');
  R(g, 282, 39, 38, 141, '#3a4020'); blob(g, 300, 110, 30, 80, 'rgba(160,190,60,.25)', .6);
  [[296, 44], [304, 84], [294, 118], [302, 152]].forEach(([x, y]) => { R(g, x, y, 12, 16, '#2a1a0e'); R(g, x + 1, y + 1, 10, 15, C.rustD); R(g, x + 1, y + 5, 10, 1, '#2a1a0e'); R(g, x + 1, y + 11, 10, 1, '#2a1a0e'); R(g, x + 2, y - 1, 6, 2, C.ooze); });
  for (let i = 0; i < 30; i++) P(g, 284 + rnd() * 36, 40 + rnd() * 138, C.sludgeL);
  // the top bar
  R(g, 0, 0, W, 34, '#173a5c'); for (let y = 6; y < 34; y += 7) R(g, 0, y, W, 1, '#12304e'); R(g, 0, 33, W, 1, OL);
  for (let x = 0; x < W; x += 6) { P(g, x, 1, '#c8a870'); P(g, x + 1, 2, '#c8a870'); P(g, x + 2, 1, '#a08050'); }
  fieldPic = c; return c;
}
// (K11-V) the same reef stood on end, for a phone held upright: the sludge comes in at the top, the coral castle is at the
// bottom. B: x, y (the top left square), cw, ch (a square), foot (where the panel under it starts)
let tallPic = null, tallKey = '';
function tallField(W, H, B) {
  const key = [W, H, B.x, B.y, B.cw, B.ch, B.foot].join(); if (tallPic && tallKey === key) return tallPic;
  const [c, g] = mk(W, H), rnd = rng(5), w = B.cw * 5, h = B.ch * 9, x0 = B.x, y0 = B.y;
  vgrad(g, 0, 0, W, H, ['#1a64a0', '#124a80']);
  for (let x = 0; x < W; x += 3) for (const y of [y0 + 30, y0 + 74, y0 + 128]) P(g, x + (y % 3), y + Math.round(Math.sin(x * .3) * 2), '#2a78b0');
  R(g, 0, 0, W, y0, '#3a4020'); blob(g, W / 2, y0 - 4, W / 2, 14, 'rgba(160,190,60,.25)', .6);
  for (let i = 0; i < 5; i++) { const x = x0 + i * B.cw + B.cw / 2 - 7; R(g, x, y0 - 15, 14, 14, '#2a1a0e'); R(g, x + 1, y0 - 14, 12, 12, C.rustD); R(g, x + 1, y0 - 11, 12, 1, '#2a1a0e'); R(g, x + 1, y0 - 6, 12, 1, '#2a1a0e'); R(g, x + 3, y0 - 3, 7, 3, C.ooze); }
  for (let i = 0; i < 40; i++) P(g, rnd() * W, y0 - 16 + rnd() * 15, C.sludgeL);
  for (let r = 0; r < 5; r++) for (let k = 0; k < 9; k++) R(g, x0 + r * B.cw, y0 + k * B.ch, B.cw, B.ch, (r + k) % 2 ? '#e0c68a' : C.sand);
  for (let i = 0; i < 160; i++) P(g, x0 + rnd() * w, y0 + rnd() * h, C.sandD);
  for (let r = 1; r < 5; r++) R(g, x0 + r * B.cw, y0, 1, h, 'rgba(120,90,40,.3)');
  R(g, x0 - 1, y0, 1, h, C.sandD); R(g, x0 + w, y0, 1, h, C.sandD);
  rays(g, 0, W - 30, y0 + h, rnd);
  const y1 = y0 + h; R(g, 0, y1, W, B.foot - y1, C.sandD); for (let i = 0; i < 40; i++) P(g, rnd() * W, y1 + rnd() * 6, '#b0925a');
  R(g, 0, y1 + 7, W, B.foot - y1 - 7, C.coralD); R(g, 0, y1 + 8, W, B.foot - y1 - 8, C.coral); for (let i = 0; i < 60; i++) P(g, rnd() * W, y1 + 9 + rnd() * (B.foot - y1 - 10), C.coralL);
  R(g, 0, B.foot, W, H - B.foot, '#173a5c'); for (let y = B.foot + 6; y < H; y += 7) R(g, 0, y, W, 1, '#12304e'); R(g, 0, B.foot, W, 1, OL);
  for (let x = 0; x < W; x += 6) { P(g, x, B.foot + 1, '#c8a870'); P(g, x + 1, B.foot + 2, '#c8a870'); P(g, x + 2, B.foot + 1, '#a08050'); }
  tallPic = c; tallKey = key; return c;
}
// the title picture, taller: its middle, with the sand going on below it
let tallTitle = null;
function titleTall(W, H) {
  if (tallTitle && tallTitle.width === W && tallTitle.height === H) return tallTitle;
  const [c, g] = mk(W, H), rnd = rng(11), x0 = Math.round(160 - W / 2); g.drawImage(title(), -x0, 0);
  for (let y = 178; y < H; y += 10) for (let x = -((x0 % 20) + 20) % 20; x < W; x += 20) R(g, x, y, 20, 10, (((x + x0) / 20 + (y - 128) / 10 | 0) % 2) ? '#e0c68a' : C.sand);
  for (let i = 0; i < 90; i++) P(g, rnd() * W, 180 + rnd() * (H - 180), C.sandD);
  tallTitle = c; return c;
}
// the pearl shell (top left) and the net button picture
function shell(g, pal) {
  pal = pal || LOOK.pearl.pick;
  ellipse(g, 13, 20, 10, 8, OL); ellipse(g, 13, 20, 9, 7, C.pink); for (let i = -3; i <= 3; i++) R(g, 13 + i * 2.3, 14 + Math.abs(i), 1, 12 - Math.abs(i) * 2, C.pinkD);
  ellipse(g, 13, 11, 8, 3, '#5a1a2a'); [[9, 10], [13, 9], [17, 10]].forEach(([x, y]) => { disc(g, x, y, 2, pal.rim); disc(g, x, y, 1, pal.body); P(g, x - 1, y - 1, '#fff'); });
  R(g, 23, 10, 24, 11, '#ffd84a'); R(g, 24, 11, 22, 9, '#2a0a24');
}
function net(g, x, y) { ring(g, x + 9, y + 8, 5, '#e8e0c8'); for (let i = -3; i <= 3; i += 2) { R(g, x + 9 + i, y + 4, 1, 8, 'rgba(232,224,200,.6)'); R(g, x + 5, y + 8 + i, 8, 1, 'rgba(232,224,200,.6)'); } for (let i = 0; i < 6; i++) P(g, x + 13 + i, y + 12 + i, '#8a5a34'); }

RK.art = { OL, C, S, R, P, ellipse, disc, ring, poly, blob, vgrad, rng, mk, put, flash, sprite: build, say, panel, tw, text, textMid, bigText,
  pearl, LOOK, skin, bubbles, stingRings, rays, title, titleTall, field, tallField, shell, net, bay };
})(globalThis);
