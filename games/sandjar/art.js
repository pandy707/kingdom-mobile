/* Sandjar - the drawings: sand, jars, the urn, the market at dusk, the tortoise, little icons. Only draws, never changes the game. */
(function () {
  'use strict';
  const SJ = window.SJ, TAU = Math.PI * 2, A = SJ.art = {};
  A.SER = 'Georgia, "Palatino Linotype", serif'; A.UI = '"Segoe UI", system-ui, sans-serif';
  A.JW = 56; A.LH = 22; A.NECK = 12;
  A.rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  A.ell = (g, f, x, y, a, b) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, a, b == null ? a : b, 0, 0, TAU); g.fill(); };
  A.vg = (g, y0, y1, ...c) => { const q = g.createLinearGradient(0, y0, 0, y1); c.forEach((k, i) => q.addColorStop(i / (c.length - 1), k)); return q; };
  A.txt = (g, s, x, y, px, col, o) => { o = o || {}; g.font = (o.w || 700) + ' ' + px + 'px ' + (o.f || A.UI); g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; if (o.st) { g.lineJoin = 'round'; g.lineWidth = o.lw || 4; g.strokeStyle = o.st; g.strokeText(s, x, y); } g.fillStyle = col; g.fillText(s, x, y); };

  // one layer of each sand, drawn once: grains, then its own pattern (so it can be told apart without colour too)
  const tiles = {};
  function tile(ch) {
    if (tiles[ch]) return tiles[ch];
    const [, col, pat] = SJ.SANDS[ch], w = A.JW, h = A.LH, c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), r = SJ.rng(ch.charCodeAt(0) * 97);
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 9; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.16)'; g.fillRect(r() * w, r() * h, 1.4, 1.4); }
    const dark = ch === 'j' ? 'rgba(255,255,255,.34)' : 'rgba(0,0,0,.26)'; g.strokeStyle = dark; g.fillStyle = dark; g.lineWidth = 1.6;
    const L = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
    if (pat === 'dots') for (let x = 6; x < w; x += 11) for (let y = 6; y < h; y += 10) A.ell(g, dark, x + (y % 20 ? 5 : 0), y, 2.1);
    if (pat === 'stripes') for (let x = -h; x < w; x += 9) L([[x, h], [x + h, 0]]);
    if (pat === 'checks') for (let x = 0; x < w; x += 8) for (let y = 0; y < h; y += 8) if ((x + y) / 8 % 2) g.fillRect(x, y, 4, 4);
    if (pat === 'zigzag') for (let y = 6; y < h; y += 10) L(Array.from({ length: 12 }, (_, i) => [i * 5, y + (i % 2 ? -3 : 3)]));
    if (pat === 'waves') for (let y = 6; y < h; y += 10) L(Array.from({ length: 30 }, (_, i) => [i * 2, y + Math.sin(i * 0.6) * 2.6]));
    if (pat === 'rings') for (let x = 7; x < w; x += 14) { g.beginPath(); g.arc(x, h / 2, 4, 0, TAU); g.stroke(); }
    if (pat === 'cross') for (let x = 7; x < w; x += 13) for (const y of [6, 16]) { L([[x - 3, y], [x + 3, y]]); L([[x, y - 3], [x, y + 3]]); }
    if (pat === 'bars') for (const y of [5, 11, 17]) L([[0, y], [w, y]]);
    if (pat === 'diamonds') for (let x = 6; x < w; x += 12) { g.beginPath(); g.moveTo(x, h / 2 - 5); g.lineTo(x + 4, h / 2); g.lineTo(x, h / 2 + 5); g.lineTo(x - 4, h / 2); g.closePath(); g.stroke(); }
    if (pat === 'grains') for (let i = 0; i < 26; i++) g.fillRect(r() * w, r() * h, 2.6, 2.6);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 0, w, 2); // the top of each layer catches the light
    return (tiles[ch] = c);
  }
  A.swatch = (g, ch, x, y, w, h) => { g.drawImage(tile(ch), 0, 0, Math.min(A.JW, w), Math.min(A.LH, h), x, y, w, h); };

  // a jar standing at (x, y) = the middle of its foot. s = its sand from the bottom up; hid = how many at the bottom are wrapped.
  // o: { cap, tilt, tail: { c, amt } (sand still pouring, in layers), cork, glow, sel, dim, urn }
  A.jar = function (g, x, y, s, hid, o) {
    o = o || {}; const w = A.JW, cap = o.cap || SJ.CAP, h = cap * A.LH + 6, N = A.NECK;
    g.save(); g.translate(x, y); if (o.tilt) { g.translate(0, -h / 2); g.rotate(o.tilt); g.translate(0, h / 2); }
    if (o.dim) g.globalAlpha *= 0.5;
    if (o.glow) { g.shadowColor = o.glow; g.shadowBlur = 22; }
    g.fillStyle = 'rgba(255,244,220,.16)'; A.rr(g, -w / 2 - 3, -h, w + 6, h, 12); g.fill(); g.shadowBlur = 0;
    g.save(); A.rr(g, -w / 2, -h + 3, w, h - 3, 10); g.clip();
    for (let i = 0; i < s.length; i++) {
      const yy = -A.LH * (i + 1) - 2;
      if (i < hid) { g.fillStyle = '#6b4a2e'; g.fillRect(-w / 2, yy, w, A.LH); g.strokeStyle = 'rgba(255,230,190,.35)'; g.setLineDash([3, 3]); g.strokeRect(-w / 2 + 4, yy + 3, w - 8, A.LH - 6); g.setLineDash([]); A.txt(g, '?', 0, yy + A.LH / 2 + 1, 14, '#f3e6c8', { w: 900 }); }
      else g.drawImage(tile(s[i]), -w / 2, yy);
    }
    if (o.tail && o.tail.amt > 0.01) { const base = -A.LH * s.length - 2; for (let k = 0; k < o.tail.amt; k++) { const hh = A.LH * Math.min(1, o.tail.amt - k); g.drawImage(tile(o.tail.c), 0, 0, A.JW, hh, -w / 2, base - A.LH * k - hh, w, hh); } }
    g.restore();
    g.strokeStyle = o.sel ? '#ffe08a' : 'rgba(255,245,220,.8)'; g.lineWidth = o.sel ? 3.5 : 2.2; A.rr(g, -w / 2 - 3, -h, w + 6, h, 12); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-w / 2 + 5, -h + 8, 5, h - 20);
    g.fillStyle = o.urn ? '#c9a56a' : '#b98a52'; A.rr(g, -w / 2 + 4, -h - N, w - 8, N, 4); g.fill(); g.strokeStyle = 'rgba(60,35,15,.5)'; g.lineWidth = 1.5; g.stroke();
    if (o.cork) { g.fillStyle = '#8a5a2b'; A.rr(g, -w / 2 + 9, -h - N - 12, w - 18, 14, 4); g.fill(); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-w / 2 + 12, -h - N - 9, w - 24, 3); g.strokeStyle = '#c8463a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-w / 2 + 6, -h - N + 4); g.lineTo(w / 2 - 6, -h - N + 4); g.stroke(); }
    g.restore();
  };
  A.jarH = (cap) => (cap || SJ.CAP) * A.LH + 6 + A.NECK;

  // the market at dusk: sky, distant domes, awnings, lanterns (they flicker), the counter
  let bgc = null;
  A.bazaar = function (g, W, H, t, calm) {
    if (!bgc || bgc.width !== W || bgc.height !== H) { // (K11-U: again when the phone is turned)
      bgc = document.createElement('canvas'); bgc.width = W; bgc.height = H; const b = bgc.getContext('2d');
      b.fillStyle = A.vg(b, 0, H, '#2e1a47', '#7a3450', '#c9683f', '#e9a25a'); b.fillRect(0, 0, W, H);
      const r = SJ.rng(7); for (let i = 0; i < 60; i++) { b.fillStyle = 'rgba(255,240,200,' + (0.2 + r() * 0.5) + ')'; b.fillRect(r() * W, r() * 160, 1.5, 1.5); }
      b.fillStyle = 'rgba(40,20,40,.55)'; for (let i = 0; i < 9; i++) { const x = i * 120 + 30, w = 80 + r() * 50, hh = 70 + r() * 70; b.fillRect(x, 300 - hh, w, hh + 40); b.beginPath(); b.arc(x + w / 2, 300 - hh, w / 3, Math.PI, 0); b.fill(); if (i % 3 === 0) b.fillRect(x + w / 2 - 4, 300 - hh - w / 3 - 40, 8, 40); }
      b.fillStyle = A.vg(b, 300, H, '#5a3a2a', '#3c2519'); b.fillRect(0, 300, W, H - 300);
      for (let y = 310; y < H; y += 26) { b.fillStyle = 'rgba(0,0,0,.12)'; b.fillRect(0, y, W, 2); }
      for (let i = 0; i < 24; i++) { b.fillStyle = i % 2 ? '#c8463a' : '#f0d6a0'; b.beginPath(); b.moveTo(i * 40, 0); b.lineTo(i * 40 + 40, 0); b.lineTo(i * 40 + 40, 30); b.quadraticCurveTo(i * 40 + 20, 46, i * 40, 30); b.closePath(); b.fill(); }
      b.fillStyle = 'rgba(0,0,0,.18)'; b.fillRect(0, 28, W, 4);
    }
    g.drawImage(bgc, 0, 0);
    for (let i = 0; i < 8; i++) {
      const x = 60 + i * 120, f = calm ? 0.35 : 0.32 + 0.08 * Math.sin(t * 3 + i * 1.7);
      g.strokeStyle = '#3b2a1a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 34); g.lineTo(x, 50); g.stroke();
      const q = g.createRadialGradient(x, 60, 0, x, 60, 46); q.addColorStop(0, 'rgba(255,200,90,' + f + ')'); q.addColorStop(1, 'rgba(255,200,90,0)'); g.fillStyle = q; g.fillRect(x - 46, 14, 92, 92);
      A.ell(g, '#ffcf6a', x, 60, 7, 10); g.fillStyle = '#8a5a2b'; g.fillRect(x - 6, 48, 12, 4); g.fillRect(x - 5, 69, 10, 3);
    }
  };
  A.shelf = (g, x0, x1, y) => { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x0, y + 6, x1 - x0, 8); g.fillStyle = '#8a5a35'; g.fillRect(x0, y, x1 - x0, 10); g.fillStyle = '#a8744a'; g.fillRect(x0, y, x1 - x0, 3); };
  // the urn's stone foot, and a little flag of its sand
  A.plinth = (g, x, y, ch) => { g.fillStyle = '#a8977d'; g.fillRect(x - 40, y, 80, 8); g.fillStyle = '#c9b89d'; g.fillRect(x - 34, y + 8, 68, 22); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - 34, y + 26, 68, 4); if (ch) { A.swatch(g, ch, x - 14, y + 11, 28, 14); g.strokeStyle = '#5a4630'; g.lineWidth = 1.5; g.strokeRect(x - 14, y + 11, 28, 14); } };

  // the tortoise who sells the sand, in her red fez. mood: 0 calm, 1 pleased
  A.tortoise = function (g, x, y, t, mood, calm) {
    const bob = calm ? 0 : Math.sin(t * 2) * 1.5;
    A.ell(g, 'rgba(0,0,0,.25)', x, y + 22, 46, 8);
    for (const k of [-26, 20]) A.ell(g, '#6f9a58', x + k, y + 16, 9, 7);
    A.ell(g, '#4f7a3c', x, y, 44, 28); A.ell(g, '#6f9a58', x, y - 4, 36, 20);
    g.strokeStyle = 'rgba(40,70,30,.6)'; g.lineWidth = 2; for (let k = -1; k <= 1; k++) { g.beginPath(); g.ellipse(x + k * 16, y - 6, 8, 7, 0, 0, TAU); g.stroke(); }
    const hx = x + 50, hy = y - 8 + bob; A.ell(g, '#8fb87a', hx - 6, hy + 8, 10, 8); A.ell(g, '#8fb87a', hx, hy, 15, 13);
    A.ell(g, '#fff', hx + 5, hy - 3, 4.5); A.ell(g, '#1a1a1a', hx + 6, hy - 3, 2.4);
    g.strokeStyle = '#2d4a22'; g.lineWidth = 1.6; g.beginPath(); if (mood) g.arc(hx + 6, hy + 4, 4, 0.2, Math.PI - 0.2); else { g.moveTo(hx + 3, hy + 6); g.lineTo(hx + 10, hy + 6); } g.stroke();
    g.fillStyle = '#c8463a'; g.beginPath(); g.moveTo(hx - 9, hy - 9); g.lineTo(hx + 9, hy - 11); g.lineTo(hx + 6, hy - 25); g.lineTo(hx - 7, hy - 24); g.closePath(); g.fill();
    g.strokeStyle = '#2b1a10'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(hx, hy - 24); g.quadraticCurveTo(hx - 8, hy - 26, hx - 11, hy - 16); g.stroke(); A.ell(g, '#2b1a10', hx - 11, hy - 15, 2.4);
  };
  A.coin = (g, x, y, r) => { A.ell(g, '#b8860b', x, y + 1, r); A.ell(g, '#f4c542', x, y, r); A.ell(g, '#ffe7a6', x - r * 0.3, y - r * 0.3, r * 0.3); g.strokeStyle = '#b8860b'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, r * 0.62, 0, TAU); g.stroke(); };
  A.skull = (g, x, y, s, col) => { A.ell(g, col || '#f3e6c8', x, y - s * 0.15, s * 0.55, s * 0.5); g.fillStyle = col || '#f3e6c8'; g.fillRect(x - s * 0.3, y + s * 0.2, s * 0.6, s * 0.3); A.ell(g, '#2b1a10', x - s * 0.22, y - s * 0.1, s * 0.15); A.ell(g, '#2b1a10', x + s * 0.22, y - s * 0.1, s * 0.15); g.fillStyle = '#2b1a10'; g.fillRect(x - s * 0.05, y + s * 0.2, s * 0.1, s * 0.3); };
  A.drop = (g, x, y, s) => { g.fillStyle = '#4b9be0'; g.beginPath(); g.moveTo(x, y - s * 0.6); g.quadraticCurveTo(x + s * 0.5, y + s * 0.05, x, y + s * 0.45); g.quadraticCurveTo(x - s * 0.5, y + s * 0.05, x, y - s * 0.6); g.fill(); A.ell(g, 'rgba(255,255,255,.6)', x - s * 0.12, y + s * 0.05, s * 0.08, s * 0.14); };
  A.urnIcon = (g, x, y, s) => { g.fillStyle = '#c9a56a'; A.rr(g, x - s * 0.28, y - s * 0.6, s * 0.56, s * 1.1, s * 0.12); g.fill(); g.fillStyle = '#8a5a2b'; g.fillRect(x - s * 0.36, y - s * 0.7, s * 0.72, s * 0.16); };
  A.present = (g, x, y, s, open) => { g.fillStyle = open ? '#b9a27a' : '#c8463a'; g.fillRect(x - s / 2, y - s / 2, s, s); g.fillStyle = open ? '#e0d2b0' : '#f4c542'; g.fillRect(x - s * 0.1, y - s / 2, s * 0.2, s); g.fillRect(x - s / 2, y - s * 0.1, s, s * 0.2); if (!open) { A.ell(g, '#f4c542', x - s * 0.2, y - s * 0.6, s * 0.18, s * 0.12); A.ell(g, '#f4c542', x + s * 0.2, y - s * 0.6, s * 0.18, s * 0.12); } };
  A.camel = (g, x, y, t, calm) => { const st = calm ? 0 : Math.sin(t * 6) * 2; A.ell(g, '#b58a52', x, y, 16, 9); A.ell(g, '#b58a52', x - 2, y - 9, 8, 7); A.ell(g, '#b58a52', x + 16, y - 12, 4, 9); A.ell(g, '#b58a52', x + 20, y - 20, 6, 4); g.fillStyle = '#8a5a2b'; for (const k of [-11, -4, 6, 12]) g.fillRect(x + k, y + 6, 3, 11 + (k % 2 ? st : -st) * 0.5); g.fillStyle = '#c8463a'; g.fillRect(x - 8, y - 12, 12, 4); };
})();
