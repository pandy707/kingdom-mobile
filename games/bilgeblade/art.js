/* Bilge Blade - the drawing. Everything here draws into a small 320 x 180 picture (crisp pixels when it is scaled up).
   Nothing here changes the run. Its own random numbers are for looks only. */
(function (root) {
  'use strict';
  const BL = root.BL = root.BL || {};
  const A = BL.art = {};
  let lr = BL.rng(4242);
  const rr = () => lr();

  // colours (the harbour at night: warm lantern wood, cold sea)
  A.C = {
    sea: '#0e2236', sea2: '#16314a', foam: '#3c6684',
    deck: ['#7a5232', '#6f4a2c', '#835a38'], deckLine: '#4f321c', nail: '#a88a62',
    dock: ['#6b6155', '#625849', '#74695c'], dockLine: '#3d362d',
    hull: '#2a1a12', hullTop: '#4b3020', hullEdge: '#1a0f09',
    crate: '#b08550', crateDark: '#7d5a32', crateLine: '#5b3f20',
    barrel: '#8a5a2e', barrelBand: '#3b3b44', barrelTop: '#a56f3c',
    door: '#3a2414', bell: '#e0b040', bellDark: '#8a6418',
    dark: 'rgba(6,10,22,0.86)', lamp: 'rgba(255,190,110,0.10)',
    blood: ['#7a0f12', '#92161a', '#5e0b0e'], splinter: ['#c79a62', '#8a6038'],
    bullet: '#f3e6c0', bulletYou: '#ffd36a', aim: '#ff8a3c', spark: '#ffe28a',
  };
  // how each one looks: coat, trim, skin, hat (null = none), what the head wears
  A.LOOK = {
    you: { coat: '#2b4c8c', trim: '#e9edf2', skin: '#e0b08a', hat: '#c8302c', band: true, legs: '#1d2a44' },
    pistoleer: { coat: '#2f6b3a', trim: '#c9b26a', skin: '#c98d68', hat: '#1b1a1c', legs: '#2a2420' },
    blunder: { coat: '#6a2f6e', trim: '#e3c07a', skin: '#d29a74', hat: '#3a1d3c', legs: '#2a2028' },
    rattler: { coat: '#a07a22', trim: '#3a2a10', skin: '#b9805a', hat: '#2b2b2b', legs: '#3a2c1a', big: true },
    hatch: { coat: '#6b4426', trim: '#2a1a10', skin: '#c08a62', hat: null, legs: '#2a1c12', big: true },
    cutthroat: { coat: '#2c2c34', trim: '#8a8a96', skin: '#d0a07c', hat: '#7a1c1c', band: true, legs: '#18181c' },
  };

  /* ---------- the level, drawn once ---------- */
  A.level = function (M) {
    const S = BL.TILE, c = document.createElement('canvas'); c.width = M.w * S; c.height = M.h * S;
    const g = c.getContext('2d'); lr = BL.rng(M.w * 131 + M.h);
    const C = A.C, k = (x, y) => (x < 0 || y < 0 || x >= M.w || y >= M.h ? 1 : M.t[y * M.w + x]);
    for (let y = 0; y < M.h; y++) for (let x = 0; x < M.w; x++) {
      const t = k(x, y), px = x * S, py = y * S;
      if (t === 4) { g.fillStyle = C.sea; g.fillRect(px, py, S, S); if (rr() < 0.3) { g.fillStyle = C.sea2; g.fillRect(px + Math.floor(rr() * 8), py + Math.floor(rr() * 10), 4, 1); } continue; }
      if (t === 0 || t === 5 || t === 6) {
        const pal = t === 6 ? C.dock : C.deck, line = t === 6 ? C.dockLine : C.deckLine;
        // planks run across (deck) or along (dock), three to a tile
        for (let i = 0; i < 3; i++) { g.fillStyle = pal[(x * 7 + y * 3 + i) % 3]; if (t === 6) g.fillRect(px + i * 4, py, 4, S); else g.fillRect(px, py + i * 4, S, 4); }
        g.fillStyle = line; if (t === 6) { for (let i = 0; i < 3; i++) g.fillRect(px + i * 4, py, 1, S); if ((x + y) % 3 === 0) g.fillRect(px, py + 6, S, 1); } else { for (let i = 0; i < 3; i++) g.fillRect(px, py + i * 4, S, 1); if ((x * 5 + y) % 4 === 0) g.fillRect(px + 7, py, 1, S); }
        if (rr() < 0.25) { g.fillStyle = C.nail; g.fillRect(px + 2 + Math.floor(rr() * 8), py + 1 + 4 * Math.floor(rr() * 3), 1, 1); }
        if (t === 5) { g.fillStyle = C.door; const v = k(x - 1, y) === 1 || k(x + 1, y) === 1; if (v) { g.fillRect(px, py, 2, S); g.fillRect(px + S - 2, py, 2, S); } else { g.fillRect(px, py, S, 2); g.fillRect(px, py + S - 2, S, 2); } }
        // water lapping the dock edge
        if (k(x, y - 1) === 4) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px, py, S, 2); }
        continue;
      }
      if (t === 1) {
        g.fillStyle = C.hull; g.fillRect(px, py, S, S);
        g.fillStyle = C.hullEdge; for (let i = 0; i < S; i += 4) g.fillRect(px, py + i, S, 1);
        if (k(x, y + 1) !== 1 && k(x, y + 1) !== 4) { g.fillStyle = C.hullTop; g.fillRect(px, py + S - 3, S, 3); }
        continue;
      }
      // crates and barrels stand on planks
      g.fillStyle = C.deck[(x + y) % 3]; g.fillRect(px, py, S, S);
      if (t === 2) { g.fillStyle = C.crateLine; g.fillRect(px, py, S, S); g.fillStyle = C.crate; g.fillRect(px + 1, py + 1, S - 2, S - 2); g.fillStyle = C.crateDark; for (let i = 1; i < S - 1; i++) { g.fillRect(px + i, py + i, 1, 1); g.fillRect(px + S - 1 - i, py + i, 1, 1); } g.fillStyle = C.crateLine; g.fillRect(px + 1, py + 5, S - 2, 1); }
      else { g.fillStyle = 'rgba(0,0,0,0.3)'; disc(g, px + 7, py + 7, 5); g.fillStyle = C.barrel; disc(g, px + 6, py + 6, 5); g.fillStyle = C.barrelBand; ring(g, px + 6, py + 6, 5); ring(g, px + 6, py + 6, 3); g.fillStyle = C.barrelTop; disc(g, px + 6, py + 6, 2); }
    }
    return c;
  };
  function disc(g, cx, cy, r) { for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + r * 0.6)); g.fillRect(cx - w, cy + y, w * 2 + 1, 1); } }
  function ring(g, cx, cy, r) { for (let a = 0; a < 40; a++) { const t = a / 40 * Math.PI * 2; g.fillRect(Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r), 1, 1); } }
  A.disc = disc;
  // a crisp line of pixels
  function line(g, x0, y0, x1, y1, w) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))), h = w > 1 ? Math.floor(w / 2) : 0;
    for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); g.fillRect(x - h, y - h, w || 1, w || 1); }
  }
  A.line = line;

  /* ---------- stains on the floor ---------- */
  A.decals = function (M) { const c = document.createElement('canvas'); c.width = M.w * BL.TILE; c.height = M.h * BL.TILE; return c; };
  // a splash where a body was hit: blood (or, with blood off, wood splinters only as bits that fly; no stain)
  A.splat = function (dc, x, y, a, n, blood) {
    if (!blood) return;
    const g = dc.getContext('2d');
    for (let i = 0; i < n; i++) {
      const d = rr() * 14 * (0.4 + rr()), s = a + (rr() - 0.5) * 1.4, px = Math.round(x + Math.cos(s) * d), py = Math.round(y + Math.sin(s) * d), z = 1 + Math.floor(rr() * 2.4);
      g.fillStyle = A.C.blood[Math.floor(rr() * 3)]; g.fillRect(px, py, z, z);
    }
    g.fillStyle = A.C.blood[2]; disc(g, Math.round(x), Math.round(y), 2);
  };
  // a scorch where a bullet hit a wall
  A.scorch = function (dc, x, y) { const g = dc.getContext('2d'); g.fillStyle = 'rgba(20,12,8,0.5)'; g.fillRect(Math.round(x), Math.round(y), 1, 1); };

  /* ---------- what you can see ---------- */
  // the edge of what can be seen from (x, y): rays out until something blocks sight
  A.sight = function (M, x, y, n, far) {
    n = n || 220; far = far || 300; const pts = [];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a); let d = 0;
      while (d < far) { d += 2; if (BL.sightBlock(BL.tileAt(M, x + dx * d, y + dy * d))) { d += 3; break; } }
      pts.push(x + dx * d, y + dy * d);
    }
    return pts;
  };

  /* ---------- bodies ---------- */
  // a body: legs, a coat, arms and a head. Down, the same points lie where they fell.
  A.body = function (g, b, look, o) {
    o = o || {}; const p = b.p, L = A.LOOK[look], ox = o.ox || 0, oy = o.oy || 0, X = (q) => q.x - ox, Y = (q) => q.y - oy;
    const big = L.big ? 1 : 0;
    g.fillStyle = 'rgba(0,0,0,0.28)'; if (!b.down) disc(g, Math.round(X(p[1])) + 1, Math.round(Y(p[1])) + 1, 4 + big);
    g.fillStyle = L.legs; line(g, X(p[2]), Y(p[2]), X(p[5]), Y(p[5]), 2); line(g, X(p[2]), Y(p[2]), X(p[6]), Y(p[6]), 2);
    g.fillStyle = L.coat; line(g, X(p[1]), Y(p[1]), X(p[2]), Y(p[2]), 4 + big);
    g.fillStyle = L.trim; line(g, X(p[1]), Y(p[1]), X(p[2]), Y(p[2]), 1);
    g.fillStyle = L.coat; line(g, X(p[1]), Y(p[1]), X(p[3]), Y(p[3]), 2); line(g, X(p[1]), Y(p[1]), X(p[4]), Y(p[4]), 2);
    g.fillStyle = L.skin; g.fillRect(Math.round(X(p[3])) - 1, Math.round(Y(p[3])) - 1, 2, 2); g.fillRect(Math.round(X(p[4])) - 1, Math.round(Y(p[4])) - 1, 2, 2);
    // the head: a hat or a bandana from above
    const hx = Math.round(X(p[0])), hy = Math.round(Y(p[0]));
    g.fillStyle = L.skin; disc(g, hx, hy, 2);
    if (L.hat && !L.band) { g.fillStyle = L.hat; g.fillRect(hx - 3, hy - 1, 7, 3); g.fillRect(hx - 2, hy - 2, 5, 5); }
    else if (L.hat) { g.fillStyle = L.hat; g.fillRect(hx - 2, hy - 2, 5, 3); }
    else { g.fillStyle = '#3a2618'; g.fillRect(hx - 1, hy - 2, 3, 2); }
    if (b.down && o.blood && o.pool) { /* the pool is on the floor canvas */ }
  };
  // what a body holds: the cutlass, a gun, the Hatchman's door
  A.held = function (g, b, what, a, o) {
    o = o || {}; const p = b.p, ox = o.ox || 0, oy = o.oy || 0, hx = p[3].x - ox, hy = p[3].y - oy, c = Math.cos(a), s = Math.sin(a);
    if (what === 'cutlass') { const sa = o.swing != null ? a - 1.1 + o.swing * 2.2 : a + 0.5, sc = Math.cos(sa), ss = Math.sin(sa); g.fillStyle = '#d8dde4'; line(g, hx, hy, hx + sc * 9, hy + ss * 9, 1); g.fillStyle = '#c9a03a'; g.fillRect(Math.round(hx) - 1, Math.round(hy) - 1, 2, 2); return; }
    if (what === 'door') { const dx = b.p[1].x - ox + c * 6, dy = b.p[1].y - oy + s * 6; g.fillStyle = '#5a3a1e'; line(g, dx - s * 6, dy + c * 6, dx + s * 6, dy - c * 6, 3); g.fillStyle = '#8a6a3e'; line(g, dx - s * 5, dy + c * 5, dx + s * 5, dy - c * 5, 1); g.fillStyle = '#9aa0a8'; g.fillRect(Math.round(dx), Math.round(dy), 1, 1); return; }
    if (what === 'hook') { g.fillStyle = '#b9bec6'; line(g, hx, hy, hx + c * 5, hy + s * 5, 1); g.fillRect(Math.round(hx + c * 5 - s * 2), Math.round(hy + s * 5 + c * 2), 1, 1); return; }
    const len = what === 'rattle' ? 10 : what === 'blunder' ? 8 : 6, w = what === 'rattle' ? 3 : 2;
    const mx = (b.p[3].x + b.p[4].x) / 2 - ox, my = (b.p[3].y + b.p[4].y) / 2 - oy;
    g.fillStyle = '#4a3420'; line(g, mx - c * 2, my - s * 2, mx + c * 2, my + s * 2, w);
    g.fillStyle = what === 'rattle' ? '#8c929c' : '#6f747c'; line(g, mx, my, mx + c * len, my + s * len, what === 'blunder' ? 2 : 1);
    if (what === 'blunder') { g.fillRect(Math.round(mx + c * len) - 1, Math.round(my + s * len) - 1, 3, 3); }
  };
  // (K7-O) your cutlass, where it really is, with a trail where it was a moment ago when it moves fast
  A.blade = function (g, Y, trail, ox, oy, K) {
    K = K || BL.CUTLASS; const X = Y.x - ox, Z = Y.y - oy;
    if (Y.bSpd > 10) for (let i = 1; i < trail.length; i++) {
      const a1 = trail[i], d = BL.wrap(trail[i - 1] - a1), n = Math.max(1, Math.ceil(Math.abs(d) * K.len / 1.5));
      g.fillStyle = 'rgba(225,235,255,' + (0.4 * (1 - i / trail.length)).toFixed(2) + ')';
      for (let j = 0; j <= n; j++) { const a = a1 + d * j / n; for (const r of [K.len - 7, K.len - 4, K.len - 1]) g.fillRect(Math.round(X + Math.cos(a) * r), Math.round(Z + Math.sin(a) * r), 1, 1); }
    }
    const E = Y.ext || 0, c = Math.cos(Y.bA), s = Math.sin(Y.bA), h = 6, L = K.len + E, P = (t, n) => [X + c * t - s * (n || 0), Z + s * t + c * (n || 0)];
    const seg = (col, t0, n0, t1, n1, w) => { const a = P(t0, n0), b = P(t1, n1); g.fillStyle = col; line(g, a[0], a[1], b[0], b[1], w); };
    // (K7-P) the other blades from the Blade Rack, each its own shape. (K8-W) a pike held out stays in the hand: a longer pole
    if (K.id === 'gaff') { seg('#6b4426', 4, 0, L - 3, 0, 1); seg('#b9bec6', L - 4, 0, L, 0, 1); seg('#d8dde4', L, 0, L, 3, 1); seg('#d8dde4', L, 3, L - 2, 4, 1); return; }
    if (K.id === 'oar') { seg('#7d5a32', 4, 0, L - 8, 0, 1); seg('#a07444', L - 8, -1, L, -1, 1); seg('#b08550', L - 8, 0, L, 0, 1); seg('#a07444', L - 8, 1, L, 1, 1); seg('#c99a5e', L - 7, 0, L - 1, 0, 1); return; }
    if (K.id === 'pike') { seg('#6b4426', 3 + (Y.held > 0 ? 0 : E), 0, L - 5, 0, 1); seg('#c9a03a', L - 5, -1, L - 5, 1, 1); seg('#d8dde4', L - 5, 0, L, 0, 1); seg('#eef2f6', L - 4, 0, L - 1, 0, 1); return; }
    // (K7-S) the Belaying Pin, the Harpoon and the Galley Cleaver
    if (K.id === 'pin') { seg('#5a3a1e', 3, 0, 6, 0, 1); seg('#c9a03a', 6, -1, 6, 1, 1); seg('#8a5e34', 7, 0, L, 0, 2); seg('#a8784a', 8, 0, L - 1, 0, 1); return; }
    if (K.id === 'harpoon') { g.fillStyle = '#c8b48a'; for (let t = 1; t < 4 + E; t += 2) { const p = P(t, 1); g.fillRect(Math.round(p[0]), Math.round(p[1]), 1, 1); }
      seg('#7a5530', 3 + E, 0, L - 5, 0, 1); seg('#d8dde4', L - 5, 0, L, 0, 1); seg('#b9bec6', L - 4, -2, L - 2, 0, 1); seg('#b9bec6', L - 4, 2, L - 2, 0, 1); return; }
    if (K.id === 'cleaver') { seg('#5a3a1e', 3, 0, 7, 0, 1); seg('#6f7884', 7, -1, L, -1, 1); seg('#9aa2ac', 7, 0, L, 0, 1); seg('#c3c9d1', 7, 1, L, 1, 1); seg('#eef2f6', 8, 2, L, 2, 1); return; }
    if (K.id === 'anchor') { g.fillStyle = '#7a808a'; for (let t = 5; t < L - 5; t += 2) { const p = P(t, 0); g.fillRect(Math.round(p[0]), Math.round(p[1]), 1, 1); }
      seg('#3b3b44', L - 6, 0, L + 1, 0, 2); seg('#3b3b44', L - 5, -3, L - 5, 3, 1); seg('#565c66', L, -4, L, 4, 1); seg('#565c66', L, -4, L - 2, -4, 1); seg('#565c66', L, 4, L - 2, 4, 1); return; }
    g.fillStyle = '#6f7884'; line(g, X + c * h, Z + s * h, X + c * K.len, Z + s * K.len, 2);
    g.fillStyle = '#eef2f6'; line(g, X + c * (h + 1), Z + s * (h + 1), X + c * K.len, Z + s * K.len, 1);
    g.fillStyle = '#c9a03a'; line(g, X + c * h - s * 2, Z + s * h + c * 2, X + c * h + s * 2, Z + s * h - c * 2, 1);
    g.fillStyle = '#5a3a1e'; g.fillRect(Math.round(X + c * 4.5), Math.round(Z + s * 4.5), 1, 1);
  };
  // a gun lying on the floor
  A.drop = function (g, d, ox, oy, t) {
    const x = Math.round(d.x - ox), y = Math.round(d.y - oy), glow = 0.5 + 0.5 * Math.sin(t * 5);
    g.fillStyle = 'rgba(255,220,140,' + (0.15 + glow * 0.2).toFixed(2) + ')'; disc(g, x, y, 5);
    g.fillStyle = '#4a3420'; g.fillRect(x - 3, y, 3, 2); g.fillStyle = '#7d828a'; g.fillRect(x, y, d.k === 'rattle' ? 7 : 5, d.k === 'blunder' ? 2 : 1);
  };
  A.vest = function (g, v, ox, oy, t) { const x = Math.round(v.x - ox), y = Math.round(v.y - oy) + Math.round(Math.sin(t * 3)); g.fillStyle = '#d9b77c'; g.fillRect(x - 3, y - 3, 7, 7); g.fillStyle = '#8a6a3a'; g.fillRect(x - 3, y - 1, 7, 1); g.fillRect(x - 3, y + 2, 7, 1); g.fillStyle = '#c8302c'; g.fillRect(x - 1, y - 3, 3, 1); };
  A.bell = function (g, b, rung, ox, oy, t) { const x = Math.round(b.x - ox), y = Math.round(b.y - oy), sw = rung ? Math.round(Math.sin(t * 8) * (Math.max(0, 1 - (t % 3)))) : 0; g.fillStyle = '#4a3020'; g.fillRect(x - 4, y - 6, 9, 2); g.fillStyle = rung ? A.C.bell : A.C.bellDark; g.fillRect(x - 2 + sw, y - 4, 5, 6); g.fillRect(x - 3 + sw, y + 1, 7, 2); };
  A.hatch = function (g, e, open, ox, oy, t) { const x = Math.round(e.x - ox), y = Math.round(e.y - oy); g.fillStyle = '#2a1a10'; g.fillRect(x - 6, y - 6, 12, 12); g.fillStyle = open ? '#0b0806' : '#5e3e22'; g.fillRect(x - 5, y - 5, 10, 10); if (!open) { g.fillStyle = '#3a2614'; for (let i = -4; i <= 4; i += 3) g.fillRect(x - 5, y + i, 10, 1); g.fillStyle = '#9aa0a8'; g.fillRect(x - 1, y - 1, 2, 2); } else { const a = 0.35 + 0.25 * Math.sin(t * 4); g.fillStyle = 'rgba(255,214,120,' + a.toFixed(2) + ')'; g.fillRect(x - 6, y - 6, 12, 1); g.fillRect(x - 6, y + 5, 12, 1); g.fillRect(x - 6, y - 6, 1, 12); g.fillRect(x + 5, y - 6, 1, 12); } };

  // the sea moves a little
  A.sea = function (g, M, ox, oy, t, W, H) {
    const S = BL.TILE, x0 = Math.max(0, Math.floor(ox / S)), y0 = Math.max(0, Math.floor(oy / S)), x1 = Math.min(M.w, Math.ceil((ox + W) / S) + 1), y1 = Math.min(M.h, Math.ceil((oy + H) / S) + 1);
    g.fillStyle = A.C.foam;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { if (M.t[y * M.w + x] !== 4) continue; const p = Math.sin(t * 1.3 + x * 0.9 + y * 1.7); if (p > 0.8) g.fillRect(Math.round(x * S + 3 + p * 3 - ox), Math.round(y * S + 6 - oy), 3, 1); }
  };
})(globalThis);
