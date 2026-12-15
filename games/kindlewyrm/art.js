/* Kindlewyrm - the drawings, from concept page 5 (concepts/concepts-5.html). Nothing here knows the rules. */
(function () {
'use strict';
const KW = window.KW, A = KW.art = { low: false };
const TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, cl = (v, a, b) => Math.max(a, Math.min(b, v)), S = Math.sin, C = Math.cos, UI = '"Segoe UI", system-ui, sans-serif';
A.SER = 'Georgia, "Palatino Linotype", serif';
// the same little made-up number row every time (only for drawing)
function rng(s) { return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function glow(g, x, y, r, c) { if (A.low) return; g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = rad(g, x, y, r, c, 'rgba(0,0,0,0)'); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function poly(g, f, ...p) { g.fillStyle = f; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); }
function ell(g, f, x, y, a, b, r) { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b == null ? a : b, r || 0, 0, TAU); g.fill(); }
function vg(g, y0, y1, ...c) { const q = g.createLinearGradient(0, y0, 0, y1); c.forEach((k, i) => q.addColorStop(i / (c.length - 1), k)); return q; }
function rad(g, x, y, r, ...c) { const q = g.createRadialGradient(x, y, 0, x, y, r); c.forEach((k, i) => q.addColorStop(i / (c.length - 1), k)); return q; }
function txt(g, s, x, y, px, col, o) { o = o || {}; g.font = (o.w || 700) + ' ' + px + 'px ' + (o.f || UI); g.textAlign = o.a || 'center'; g.textBaseline = o.b || 'middle'; if (o.st) { g.lineJoin = 'round'; g.lineWidth = o.lw || 4; g.strokeStyle = o.st; g.strokeText(s, x, y); } g.fillStyle = col; g.fillText(s, x, y); }
function flame(g, x, y, s, t) {
  const w = S(t * 9 + x) * 1.6; glow(g, x, y, s * 2.6, 'rgba(255,140,40,.4)');
  for (const [k, c] of [[1, '#f0531c'], [0.72, '#ffa126'], [0.42, '#fff0a8']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x + w, y - s * 1.5 * k); g.bezierCurveTo(x + s * k, y - s * 0.5 * k, x + s * 0.95 * k, y + s * 0.75, x, y + s * 0.8); g.bezierCurveTo(x - s * 0.95 * k, y + s * 0.75, x - s * k, y - s * 0.3 * k, x + w, y - s * 1.5 * k); g.fill(); }
}
function lantern(g, x, y, r, i, a) {
  g.save(); g.translate(x, y); g.rotate(a || 0); const c = i % 3 === 0 ? ['#ffe9a0', '#ff8f2e', '#b5331a'] : ['#fff6c4', '#ffb840', '#d0611c'];
  ell(g, rad(g, 0, -r * 0.1, r * 1.1, c[0], c[1], c[2]), 0, 0, r, r * 0.92); g.strokeStyle = 'rgba(110,30,10,.45)'; g.lineWidth = 1;
  for (const k of [0.3, 0.72]) { g.beginPath(); g.ellipse(0, 0, r * k, r * 0.92, 0, 0, TAU); g.stroke(); }
  g.fillStyle = '#5a1f18'; g.fillRect(-r * 0.45, -r, r * 0.9, r * 0.2); g.fillRect(-r * 0.45, r * 0.8, r * 0.9, r * 0.2);
  if (i % 2 === 0) { poly(g, '#e8432a', r * 0.75, -r * 0.35, r * 1.4, 0, r * 0.75, r * 0.35); poly(g, '#e8432a', -r * 0.75, -r * 0.35, -r * 1.4, 0, -r * 0.75, r * 0.35); }
  g.restore();
}
function wyrmHead(g, x, y, s, a, t) {
  g.save(); g.translate(x, y); g.rotate(a || 0); g.scale(s, s);
  for (const f of [-1, 1]) { g.save(); g.scale(f, 1);
    g.strokeStyle = '#ffd76a'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(7, -13); g.bezierCurveTo(20, -20 + S(t * 4) * 2, 24, -4, 30, -9 + S(t * 5) * 3); g.stroke();
    poly(g, '#7a1d1a', 8, 8, 17, 24, 13, 4); poly(g, '#ffd76a', 7, 4, 13, 22, 11, 2); poly(g, '#e8432a', 11, 2, 22, 9, 13, -6); poly(g, '#ff8a3a', 12, -3, 21, -2, 12, -10); g.restore(); }
  g.beginPath(); g.moveTo(0, -22); g.bezierCurveTo(9, -22, 9, -14, 12, -9); g.bezierCurveTo(17, 0, 15, 14, 0, 16); g.bezierCurveTo(-15, 14, -17, 0, -12, -9); g.bezierCurveTo(-9, -14, -9, -22, 0, -22); g.fillStyle = rad(g, 0, -2, 20, '#fff3b4', '#ff9a30', '#cf3d1c'); g.fill(); g.strokeStyle = '#6e1a14'; g.lineWidth = 1.8; g.stroke();
  poly(g, '#e8432a', 0, 14, -5, 2, 0, -4, 5, 2); poly(g, '#ffd76a', 0, 10, -2.5, 3, 0, 0, 2.5, 3);
  for (const f of [-1, 1]) { ell(g, '#fffbe0', 7 * f, -4, 4, 3.4, 0.4 * f); ell(g, '#3a0d12', 6.4 * f, -5, 1.9, 2.4); g.strokeStyle = '#6e1a14'; g.lineWidth = 2; g.beginPath(); g.moveTo(3 * f, -6); g.lineTo(11 * f, -9); g.stroke(); ell(g, '#6e1a14', 3 * f, -18, 1.2); }
  g.restore();
}
function flag(g, x, y, n) { g.fillStyle = '#4a1712'; g.fillRect(x - 1.2, y, 2.4, 14); poly(g, '#fff0c8', x - 19, y - 12, x + 19, y - 12, x + 24, y - 1, x + 19, y + 10, x - 19, y + 10, x - 24, y - 1); g.strokeStyle = '#b5331a'; g.lineWidth = 1.6; g.stroke(); txt(g, n, x, y, 17, '#7a1d1a', { w: 800 }); }
// how each area looks. bg: the board, shard and vein: the marks in its ice, wall: the two edges, sky / far / near: what is behind everything
const AREA = A.AREA = {
  pass: { bg: ['#0b1636', '#123056', '#1b4a70'], shard: '150,215,255', vein: '170,225,255', wall: ['#5c93bd', '#cfeaf8'], sky: ['#070f2b', '#142c5c', '#2d6590'], far: ['#1d3a6b', '#b9dcf0'], near: ['#16305c', '#8cbcdc'], snow: ['#3f7ba8', '#133258'], glow: 1 },
  pines: { bg: ['#0a2028', '#123a3c', '#1f5a4c'], shard: '160,235,200', vein: '170,240,210', wall: ['#3d6b54', '#d9efe2'], sky: ['#071b25', '#12404a', '#3f8a7a'], far: ['#1c4a4c', '#bfe6d6'], near: ['#123438', '#7fb8a4'], snow: ['#4c9484', '#133c3a'] },
  caves: { bg: ['#1d0f3a', '#3a1c5e', '#5c2f86'], shard: '230,170,255', vein: '245,190,255', wall: ['#7a4ab0', '#e6c4ff'], sky: ['#12082a', '#34185c', '#6b3796'], far: ['#3a2068', '#c79bf0'], near: ['#2a1650', '#9a6cd0'], snow: ['#7a46a8', '#2a1250'] },
  bells: { bg: ['#1c2a33', '#33474f', '#557078'], shard: '220,235,235', vein: '225,240,240', wall: ['#74888c', '#e4ecea'], sky: ['#26343c', '#4d646a', '#93aaa8'], far: ['#42585e', '#c6d6d4'], near: ['#33464c', '#9db4b2'], snow: ['#8ba4a4', '#33474d'] },
  springs: { bg: ['#2a1414', '#5a2a20', '#8a4a2c'], shard: '255,200,140', vein: '255,170,90', wall: ['#8a5238', '#ffd9a0'], sky: ['#2a0f1e', '#7a2f2c', '#e08a4a'], far: ['#5c2630', '#f0b890'], near: ['#46202a', '#c07a60'], snow: ['#b86a44', '#4c2024'], glow: 1 },
  storm: { bg: ['#0d1020', '#1c2238', '#323c58'], shard: '190,200,235', vein: '255,245,160', wall: ['#4a5470', '#aab8d4'], sky: ['#0a0c18', '#20263c', '#4c5878'], far: ['#262e48', '#8a9abc'], near: ['#1a2036', '#66769a'], snow: ['#4c5a7c', '#1a2038'] },
  ruins: { bg: ['#2b2414', '#4a3e22', '#6e5c34'], shard: '250,225,160', vein: '255,230,170', wall: ['#8a744a', '#f0dca8'], sky: ['#241c12', '#5c4a2a', '#c09a58'], far: ['#54442a', '#e0c890'], near: ['#42351f', '#b09a68'], snow: ['#a08450', '#3c301a'] },
  stars: { bg: ['#03030f', '#0a0a28', '#16144a'], shard: '190,180,255', vein: '255,240,200', wall: ['#34306a', '#b4a8ff'], sky: ['#01010a', '#0c0a2c', '#2a2262'], far: ['#161440', '#8c80d8'], near: ['#0e0c30', '#5c52a4'], snow: ['#2c2868', '#0a0824'], glow: 1 },
};
// what stands along the edges of the board, one thing for each area (x, y: its foot; f: 1 from the left wall, -1 from the right; i: which one)
const EDGE = {
  pass(g, x, y, f, i, t) { poly(g, '#33425f', x, y, x + 3 * f, y - 46, x + 6 * f, y); g.strokeStyle = '#33425f'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 3 * f, y - 44); g.lineTo(x + 15 * f, y - 40); g.stroke(); lantern(g, x + 15 * f, y - 28 + S(t * 2 + i), 7, i % 3 === 0 ? 0 : 1, 0); },
  pines(g, x, y, f, i) { for (const [dx, h, c] of [[15, 58, '#16463c'], [3, 84, '#1f5c48']]) { poly(g, '#4a3524', x + dx * f - 3, y, x + dx * f + 3, y, x + dx * f + 2, y - 12, x + dx * f - 2, y - 12); for (let k = 0; k < 3; k++) { const b = y - 8 - k * h * 0.26, w = 18 - k * 4; poly(g, c, x + dx * f - w, b, x + dx * f + w, b, x + dx * f, b - h * 0.42); poly(g, '#e6f4ec', x + dx * f, b - h * 0.42, x + dx * f + w * 0.42, b - h * 0.2, x + dx * f, b - h * 0.24, x + dx * f - w * 0.42, b - h * 0.2); } } },
  caves(g, x, y, f, i, t) { for (const [dx, h, a] of [[4, 62, 0.16], [13, 40, 0.5], [0, 34, -0.2]]) { g.save(); g.translate(x + dx * f, y); g.rotate(a * f); poly(g, '#b45cf0', -7, 0, -7, -h + 10, 0, -h, 7, -h + 10, 7, 0); poly(g, '#f0c8ff', -7, 0, -7, -h + 10, 0, -h, -1, 0); g.restore(); } const b = 0.4 + 0.4 * S(t * 3 + i * 2); ell(g, 'rgba(255,240,255,' + b + ')', x + 6 * f, y - 44, 2.4); },
  bells(g, x, y, f, i, t) { g.strokeStyle = '#8a7a58'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 8 * f, y - 78); g.lineTo(x + 24 * f, y - 72); g.stroke(); g.save(); g.translate(x + 18 * f, y - 72); g.rotate(S(t * 1.3 + i) * 0.16); poly(g, '#7c8f5e', -4, 0, 4, 0, 9, 8, 11, 26, 15, 34, -15, 34, -11, 26, -9, 8); poly(g, '#b6c08a', -4, 0, 0, 0, -3, 34, -15, 34, -11, 26, -9, 8); ell(g, '#4a3f2a', 0, 36, 4); g.restore(); poly(g, 'rgba(228,240,240,.5)', x + 5 * f, y - 72, x + 9 * f, y - 72, x + 7 * f, y - 48); },
  springs(g, x, y, f, i, t) { poly(g, '#5c3426', x - 10 * f, y, x + 4 * f, y - 22, x + 18 * f, y - 20, x + 32 * f, y); ell(g, '#ffb45a', x + 11 * f, y - 21, 8, 3); ell(g, '#fff0b0', x + 11 * f, y - 21, 4, 1.6); for (let k = 0; k < 3; k++) { const p = (t * 0.5 + k / 3 + i * 0.2) % 1; ell(g, 'rgba(255,236,214,' + 0.35 * (1 - p) + ')', x + (11 + S(p * 5 + k) * 4) * f, y - 24 - p * 54, 4 + p * 11); } },
  storm(g, x, y, f, i, t) { poly(g, '#39435e', x - 8 * f, y, x - 2 * f, y - 70, x + 8 * f, y - 52, x + 16 * f, y); g.strokeStyle = '#c9b98a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 4 * f, y - 66); g.quadraticCurveTo(x + 16 * f, y - 50, x + 34 * f, y - 62); g.stroke(); ['#d8543f', '#e8c04a', '#4f9ac0'].forEach((c, k) => { const a = x + (4 + k * 11) * f, b = y - 58 + (k === 1 ? 3 : 0), w = S(t * 9 + k + i) * 4; poly(g, c, a, b, a + 8 * f, b + 1, a + 7 * f + w, b + 13, a + w, b + 12); }); },
  ruins(g, x, y, f, i) { if (i % 2) { poly(g, '#8a7650', x - 4 * f, y, x - 4 * f, y - 66, x + 22 * f, y - 58, x + 22 * f, y); for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(50,38,18,.35)'; g.fillRect(Math.min(x, x + 20 * f) + 4 + k * 6, y - 54, 2.4, 54); } poly(g, '#b8a272', x - 8 * f, y, x - 8 * f, y - 9, x + 26 * f, y - 9, x + 26 * f, y); } else { poly(g, '#9c8658', x - 6 * f, y, x - 6 * f, y - 62, x + 8 * f, y - 76, x + 24 * f, y - 62, x + 26 * f, y - 30, x + 18 * f, y); poly(g, '#54452a', x + 8 * f, y - 48, x + 18 * f, y - 45, x + 17 * f, y - 40, x + 8 * f, y - 42); poly(g, '#7c6a44', x + 24 * f, y - 44, x + 32 * f, y - 28, x + 22 * f, y - 26); g.fillStyle = '#54452a'; g.fillRect(Math.min(x + 10 * f, x + 22 * f), y - 18, 12, 3); poly(g, '#d8b45a', x - 8 * f, y - 62, x - 4 * f, y - 82, x + 4 * f, y - 70, x + 9 * f, y - 88, x + 15 * f, y - 70, x + 24 * f, y - 80, x + 26 * f, y - 62); } },
  stars(g, x, y, f, i, t) { const P = [[4, -10], [20, -26], [8, -46], [30, -60], [16, -78]].map(([a, b]) => [x + a * f, y + b]); g.strokeStyle = 'rgba(190,180,255,.45)'; g.lineWidth = 1.2; g.beginPath(); P.forEach((p) => g.lineTo(p[0], p[1])); g.stroke(); P.forEach(([a, b], k) => { const s = 2.2 + S(t * 3 + k + i) * 0.8; poly(g, k === 3 ? '#ffe9a0' : '#dcd6ff', a, b - s * 2, a + s * 0.6, b - s * 0.6, a + s * 2, b, a + s * 0.6, b + s * 0.6, a, b + s * 2, a - s * 0.6, b + s * 0.6, a - s * 2, b, a - s * 0.6, b - s * 0.6); }); },
};
const edges = (g, W, H, sc, t, id) => { for (let i = 0; i < 8; i++) { const y = ((i * 110 + sc) % 880 + 880) % 880 - 60; if (y > -20 && y < H + 100) EDGE[id](g, i % 2 ? W - 13 : 13, y, i % 2 ? -1 : 1, i, t); } };
// the sky of an area, drawn once on a sheet of its own
function sky(c, W, H, id) {
  const L = AREA[id], r = rng(3); c.fillStyle = vg(c, 0, H, ...L.sky); c.fillRect(0, 0, W, H);
  for (let i = 0; i < (id === 'stars' ? 260 : id === 'bells' ? 0 : id === 'storm' ? 20 : 110); i++) ell(c, 'rgba(255,255,255,' + (0.3 + r() * 0.5) + ')', r() * W, r() * (id === 'stars' ? 420 : 280), 0.5 + r() * 1.2);
  if (id === 'pass' || id === 'stars' || id === 'pines') aurora(c, W, H, id === 'pass' ? 2 : id === 'pines' ? 5 : 9);
  if (id === 'caves') for (let i = 0; i < 26; i++) { const x = r() * W, h = 60 + r() * 190; poly(c, 'rgba(160,90,230,' + (0.18 + r() * 0.3) + ')', x - 18, 0, x + 18, 0, x + 4, h, x - 2, h * 0.86); }
  if (id === 'springs') { ell(c, rad(c, W * 0.2, 250, 130, '#fff3c0', '#ffc060', 'rgba(255,150,60,0)'), W * 0.2, 250, 130); for (let i = 0; i < 9; i++) ell(c, 'rgba(255,225,200,.1)', r() * W, 150 + r() * 240, 60 + r() * 90, 18 + r() * 24); }
  if (id === 'storm') for (let i = 0; i < 26; i++) ell(c, 'rgba(14,18,34,.5)', r() * W, r() * 210, 70 + r() * 110, 22 + r() * 30);
  if (id === 'ruins') { ell(c, 'rgba(255,230,160,.5)', W * 0.82, 170, 60); for (const [x, h] of [[90, 210], [190, 150], [860, 230], [960, 170]]) { c.fillStyle = 'rgba(60,46,24,.75)'; c.fillRect(x - 20, 440 - h, 40, h); c.fillRect(x - 28, 440 - h - 12, 56, 14); } }
  ridge(c, W, H, 390, 200, L.far[0], 8, L.far[1]); ridge(c, W, H, 460, 140, L.near[0], 21, L.near[1]);
  if (id === 'pines') for (let i = 0; i < 46; i++) { const x = r() * W, h = 40 + r() * 70, y = 470 + r() * 30; poly(c, i % 2 ? '#0e2e2e' : '#16423e', x - h * 0.24, y, x + h * 0.24, y, x, y - h); }
  if (id === 'bells') for (let i = 0; i < 7; i++) ell(c, 'rgba(220,232,230,.2)', r() * W, 300 + r() * 220, 180 + r() * 160, 24 + r() * 26);
  c.fillStyle = vg(c, 430, H, ...L.snow); c.beginPath(); c.moveTo(0, 470); c.bezierCurveTo(260, 400, 470, 510, 690, 440); c.bezierCurveTo(860, 400, 960, 450, W, 420); c.lineTo(W, H); c.lineTo(0, H); c.fill();
}
// a frost moth: pale wings, a stolen flame in its feet
function moth(g, x, y, t) { const w = S(t * 14 + x) * 0.5; for (const f of [-1, 1]) { g.save(); g.translate(x, y); g.scale(f, 1); g.rotate(w * 0.5); poly(g, '#8fb8d8', 1, -2, 16, -14, 22, -4, 14, 4, 2, 4); poly(g, '#dff0fb', 2, -2, 13, -10, 17, -4, 11, 1); poly(g, '#8fb8d8', 2, 3, 13, 6, 10, 15, 2, 8); ell(g, '#2a3f6a', 13, -4, 2); g.restore(); } ell(g, '#eaf6ff', x, y, 3.4, 9); ell(g, '#2a3f6a', x - 1.6, y - 6, 1.2); ell(g, '#2a3f6a', x + 1.6, y - 6, 1.2); g.strokeStyle = '#eaf6ff'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 1, y - 8); g.quadraticCurveTo(x - 6, y - 14, x - 8, y - 13); g.moveTo(x + 1, y - 8); g.quadraticCurveTo(x + 6, y - 14, x + 8, y - 13); g.stroke(); }
function glacier(g, W, H, sc, t, id) {
  const L = AREA[id] || AREA.pass; g.fillStyle = vg(g, 0, H, ...L.bg); g.fillRect(0, 0, W, H); const r = rng(9);
  for (let i = 0; i < 16; i++) { const x = r() * W, h = 26 + r() * 60, y = ((r() * (H + 120) + sc) % (H + 120)) - 60, w = 14 + r() * 40; poly(g, 'rgba(' + L.shard + ',' + (0.04 + r() * 0.05) + ')', x, y - h / 2, x + w, y - h / 5, x + w * 0.7, y + h / 2, x - w * 0.4, y + h / 4); }
  g.strokeStyle = 'rgba(' + L.vein + ',.14)'; g.lineWidth = 1.2; for (let i = 0; i < 9; i++) { let x = r() * W, y = ((r() * (H + 160) + sc) % (H + 160)) - 80; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (r() - 0.5) * 60; y += 12 + r() * 14; g.lineTo(x, y); } g.stroke(); }
  if (!A.low) edges(g, W, H, sc, t, id || 'pass');
  for (const f of [0, 1]) for (const [w, c, o] of [[16, L.wall[0], 0], [9, L.wall[1], 40]]) { g.fillStyle = c; g.beginPath(); g.moveTo(f ? W : 0, 0); for (let y = 0; y <= H; y += 10) { const e = w + S((y - sc + o) / 34) * 4 + S((y - sc) / 13 + o) * 2.4; g.lineTo(f ? W - e : e, y); } g.lineTo(f ? W : 0, H); g.closePath(); g.fill(); }
}
function ridge(g, W, H, base, amp, c, seed, cap) { const r = rng(seed); const p = []; for (let x = -20; x <= W + 60; x += 40) p.push([x, base - (p.length % 2 ? r() * amp : amp * 0.45 + r() * amp * 0.75)]); g.fillStyle = c; g.beginPath(); g.moveTo(-20, H); p.forEach(q => g.lineTo(q[0], q[1])); g.lineTo(W + 60, H); g.fill(); if (cap) p.forEach((q, i) => { if (i % 2 === 0 && p[i + 1] && p[i - 1]) poly(g, cap, q[0], q[1], mix(q[0], p[i + 1][0], 0.4), mix(q[1], p[i + 1][1], 0.4), q[0] + 3, q[1] + 10, mix(q[0], p[i - 1][0], 0.4), mix(q[1], p[i - 1][1], 0.4)); }); }
function aurora(g, W, H, t) { g.save(); g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 3; k++) { const c = ['90,230,190', '120,140,255', '70,200,240'][k]; for (let x = 0; x < W; x += 3) { const y = H * 0.16 + k * 22 + S(x / 90 + t * 0.35 + k * 2) * 26 + S(x / 37 - t * 0.2) * 8, h = H * 0.24 + S(x / 60 + k + t * 0.3) * 26; g.fillStyle = vg(g, y - h, y + 34, 'rgba(' + c + ',0)', 'rgba(' + c + ',.05)', 'rgba(' + c + ',.13)', 'rgba(' + c + ',0)'); g.fillRect(x, y - h, 3, h + 34); } } g.restore(); }
function beacon(g, x, y, s, on, t) { g.save(); g.translate(x, y); g.scale(s, s); if (on) glow(g, 0, -34, 90, 'rgba(255,150,50,.5)'); poly(g, '#26324f', -14, 0, 14, 0, 9, -24, -9, -24); poly(g, '#3b4a70', -14, 0, -2, 0, -2, -24, -9, -24); poly(g, '#e7f4fb', -12, -24, 12, -24, 14, -30, -14, -30); if (on) flame(g, 0, -38, 13, t); g.restore(); }
function fence(g, x, y, h) { poly(g, '#dff5ff', x - 5, y, x + 5, y, x + 2, y + h, x, y + h + 10, x - 2, y + h); poly(g, '#86c4e4', x, y, x + 5, y, x + 2, y + h, x, y + h + 10); }
// one block of ice. hot: 0 to 1, how much heat glows in it
function ice(g, x, y, w, h, n, hot, shake) {
  const lv = KW.iceKind(n), k = KW.ICE_KINDS[lv], r = rng(n * 7 + 3 + lv * 99); if (shake) x += shake;
  g.save(); g.fillStyle = 'rgba(3,10,28,.4)'; rr(g, x + 3, y + 6, w - 6, h - 2, 10); g.fill();
  g.fillStyle = vg(g, y, y + h, k[1], k[2]); rr(g, x + 2, y + 2, w - 4, h - 4, 10); g.fill(); g.save(); g.clip();
  poly(g, 'rgba(255,255,255,.3)', x, y, x + w, y, x + w - 14, y + 13, x + 14, y + 13);
  poly(g, 'rgba(255,255,255,.14)', x, y, x + 14, y + 13, x + 12, y + h - 12, x, y + h);
  poly(g, 'rgba(0,8,40,.16)', x, y + h, x + 12, y + h - 12, x + w - 12, y + h - 12, x + w, y + h);
  g.strokeStyle = lv > 2 ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.75)'; g.lineWidth = 1.3;
  for (let i = 0; i <= lv; i++) { let a = x + r() * w, b = y + (r() < 0.5 ? 4 : h - 4), d = b < y + h / 2 ? 1 : -1; g.beginPath(); g.moveTo(a, b); for (let j = 0; j < 3; j++) { a += (r() - 0.5) * 22; b += d * (6 + r() * 8); g.lineTo(a, b); } g.stroke(); }
  if (hot) { g.globalCompositeOperation = 'lighter'; g.fillStyle = vg(g, y, y + h, 'rgba(255,120,20,0)', 'rgba(255,140,40,' + 0.65 * hot + ')'); g.fillRect(x, y, w, h); }
  g.restore(); g.strokeStyle = lv === 5 ? '#a37cff' : 'rgba(255,255,255,.65)'; g.lineWidth = 1.6; rr(g, x + 2, y + 2, w - 4, h - 4, 10); g.stroke();
  txt(g, n, x + w / 2, y + h / 2 + 1, n > 99 ? 22 : 26, k[3], { w: 800 }); g.restore();
}
function wyrm(g, pts, t, big) {
  const z = big || 1; glow(g, pts[0].x, pts[0].y, 150 * z, 'rgba(255,130,40,.34)'); if (pts[10]) glow(g, pts[10].x, pts[10].y, 130 * z, 'rgba(255,110,30,.22)');
  for (let i = pts.length - 1; i >= 1; i--) { const p = pts[i], q = pts[i - 1]; lantern(g, p.x, p.y, 11.5 * cl(1 - i / 80, 0.55, 1) * z, i, Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2); }
  const a = pts[1] ? cl(Math.atan2(pts[0].y - pts[1].y, pts[0].x - pts[1].x) + Math.PI / 2, -0.7, 0.7) : 0; wyrmHead(g, pts[0].x, pts[0].y, 1.05 * z, a, t);
}
function charm(g, k, x, y, s, t) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (k === 'steam') { glow(g, 0, 0, 70, 'rgba(190,235,255,.3)'); poly(g, '#f4d27a', -26, 24, -18, -12, -8, -24, 8, -24, 18, -12, 26, 24); poly(g, '#b98a30', 2, 24, 4, -24, 8, -24, 18, -12, 26, 24); ell(g, '#5a1f18', 0, 28, 7); for (let j = 0; j < 3; j++) ell(g, 'rgba(230,246,255,.6)', -20 + j * 20, -34 - ((t * 14 + j * 8) % 18), 7 + j); }
  if (k === 'flare') { glow(g, 0, 0, 80, 'rgba(255,80,60,.4)'); for (let j = 0; j < 8; j++) { const a = j * TAU / 8 + t * 0.5; poly(g, '#ff6a3a', C(a) * 38, S(a) * 38, C(a + 0.28) * 17, S(a + 0.28) * 17, C(a - 0.28) * 17, S(a - 0.28) * 17); } ell(g, rad(g, 0, 0, 20, '#fffbe0', '#ffd76a'), 0, 0, 18); }
  if (k === 'cinder') { poly(g, '#3a1820', 0, -32, 24, -4, 15, 26, -15, 26, -24, -4); poly(g, '#5a2630', 0, -32, 0, 26, -15, 26, -24, -4); g.strokeStyle = '#ff9a30'; g.lineWidth = 3; g.beginPath(); g.moveTo(-4, -24); g.lineTo(4, -6); g.lineTo(-7, 8); g.lineTo(3, 22); g.stroke(); glow(g, 0, 0, 56, 'rgba(255,120,30,.4)'); }
  if (k === 'lure') { glow(g, 0, 0, 66, 'rgba(255,220,140,.35)'); for (const f of [-1, 1]) { g.save(); g.scale(f, 1); g.rotate(S(t * 6) * 0.08); poly(g, '#e89a3a', 3, -2, 30, -30, 38, -12, 28, 4, 8, 6); poly(g, '#ffd98a', 6, -2, 25, -21, 30, -10, 22, 1); poly(g, '#c8702a', 5, 6, 26, 8, 22, 26, 6, 18); ell(g, '#7a2f1c', 24, -9, 4); ell(g, '#fff0c0', 24, -9, 1.8); g.restore(); } ell(g, '#5a2a1a', 0, 2, 6, 20); ell(g, '#ffe9a0', 0, 12, 4, 8); g.strokeStyle = '#5a2a1a'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-2, -16); g.quadraticCurveTo(-8, -30, -16, -32); g.moveTo(2, -16); g.quadraticCurveTo(8, -30, 16, -32); g.stroke(); }
  if (k === 'hush') { poly(g, 'rgba(190,230,255,.45)', -17, -26, 17, -26, 3, 0, 17, 26, -17, 26, -3, 0); poly(g, '#f4fbff', -11, -14, 11, -14, 1.5, 0, -1.5, 0); poly(g, '#f4fbff', -15, 26, 15, 26, 8, 14, -8, 14); for (let j = 0; j < 3; j++) ell(g, '#fff', 0, 2 + ((t * 18 + j * 5) % 14), 1.6); g.strokeStyle = '#dff0ff'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(-17, -26); g.lineTo(-3, 0); g.lineTo(-17, 26); g.moveTo(17, -26); g.lineTo(3, 0); g.lineTo(17, 26); g.stroke(); g.fillStyle = '#8a5a30'; rr(g, -24, -34, 48, 9, 3); g.fill(); rr(g, -24, 25, 48, 9, 3); g.fill(); g.fillStyle = '#c08a4a'; g.fillRect(-21, -32, 42, 3); g.fillRect(-21, 27, 42, 3); }
  if (k === 'ram') { for (const f of [-1, 1]) { g.save(); g.scale(f, 1); g.lineCap = 'round'; for (const [w, c] of [[15, '#2c323e'], [10, '#8b96a8'], [4, '#d4dce8']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(7, -12); g.bezierCurveTo(34, -32, 42, 4, 26, 12); g.bezierCurveTo(16, 16, 14, 6, 20, 2); g.stroke(); } g.restore(); } poly(g, '#4a5264', -13, -16, 13, -16, 10, 14, 0, 30, -10, 14); poly(g, '#6c778c', -13, -16, 0, -16, 0, 30, -10, 14); ell(g, '#ff9a30', -5, 2, 2.6); ell(g, '#ff9a30', 5, 2, 2.6); }
  if (k === 'wild') { glow(g, 0, 0, 70, 'rgba(255,120,40,.4)'); for (const [x, y, s] of [[-20, 8, 13], [20, 8, 13], [0, 2, 21]]) flame(g, x, y, s, t); g.strokeStyle = '#ffd24a'; g.lineWidth = 3.4; for (const f of [-1, 1]) { g.beginPath(); g.moveTo(f * 4, 30); g.lineTo(f * 32, 30); g.moveTo(f * 25, 24); g.lineTo(f * 33, 30); g.lineTo(f * 25, 36); g.stroke(); } }
  if (k === 'drum') { for (let j = 0; j < 2; j++) { g.strokeStyle = 'rgba(255,230,170,' + (0.5 - j * 0.2) + ')'; g.lineWidth = 2.4; g.beginPath(); g.arc(0, -14, 30 + j * 8 + ((t * 10) % 8), Math.PI * 1.15, Math.PI * 1.85); g.stroke(); } g.beginPath(); g.moveTo(-26, -10); g.lineTo(-20, 24); g.quadraticCurveTo(0, 34, 20, 24); g.lineTo(26, -10); g.closePath(); g.fillStyle = '#a8372a'; g.fill(); g.strokeStyle = '#ffd76a'; g.lineWidth = 2.2; g.beginPath(); for (let j = 0; j < 7; j++) g.lineTo(-25 + j * 8.3, j % 2 ? 24 : -6); g.stroke(); ell(g, '#6e1a14', 0, -10, 27, 10); ell(g, '#fff0d0', 0, -11, 23, 7.6); ell(g, '#e8432a', 0, -11, 7, 2.6); g.lineCap = 'round'; for (const f of [-1, 1]) { g.strokeStyle = '#d8b070'; g.lineWidth = 4; g.beginPath(); g.moveTo(f * 34, -34); g.lineTo(f * 10, -16); g.stroke(); ell(g, '#fff6e0', f * 9, -15, 5); } }
  if (k === 'wick') { poly(g, '#c9d4e0', -20, 30, -24, 8, 24, 8, 20, 30); poly(g, '#8f9cb0', 4, 30, 5, 8, 24, 8, 20, 30); ell(g, '#6a7890', 0, 8, 24, 7); g.strokeStyle = '#8f9cb0'; g.lineWidth = 5; g.beginPath(); g.arc(27, 18, 8, -1.2, 1.6); g.stroke(); poly(g, '#fff4dc', -8, 9, -8, -14, 8, -14, 8, 9); poly(g, '#e2cfa4', 2, 9, 2, -14, 8, -14, 8, 9); ell(g, '#fffaf0', 0, -14, 8, 2.6); g.strokeStyle = '#3a2a20'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -14); g.lineTo(1, -20); g.stroke(); flame(g, 1, -24, 8, t); }
  g.restore();
}
Object.assign(A, { mix, cl, rng, glow, rr, poly, ell, vg, rad, txt, flame, lantern, wyrmHead, wyrm, flag, glacier, ridge, aurora, beacon, fence, ice, charm, sky, moth, EDGE });
})();
