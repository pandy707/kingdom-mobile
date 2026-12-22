/* Bolt Brigade - the drawings: the causeway at sunset, knights, bog imps, bales, crates, rune arches, the flag, banners.
   Only draws, never changes the game. The road is seen from behind the squad: z = 0 at the bottom of the screen, 1 at the horizon. */
(function () {
  'use strict';
  const BB = window.BB, TAU = Math.PI * 2, A = BB.art = {};
  const S = Math.sin, C = Math.cos;
  let W = 960, H = 600, HOR = 170, HW0 = 20, HW1 = 330; // (K11-V: a phone held upright gets a tall road, see A.size)
  A.W = W; A.H = H; A.HOR = HOR; A.VIEW = 48; A.BACK = 3; // paces from the bottom of the screen to the horizon; paces behind the squad that show
  A.SER = 'Georgia, "Palatino Linotype", serif'; A.UI = '"Segoe UI", system-ui, sans-serif';
  A.rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  A.ell = (g, f, x, y, a, b) => { g.fillStyle = f; g.beginPath(); g.ellipse(x, y, Math.max(0.1, a), Math.max(0.1, b == null ? a : b), 0, 0, TAU); g.fill(); };
  A.vg = (g, y0, y1, ...c) => { const q = g.createLinearGradient(0, y0, 0, y1); c.forEach((k, i) => q.addColorStop(i / (c.length - 1), k)); return q; };
  A.poly = (g, f, ...p) => { g.fillStyle = f; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
  A.txt = (g, s, x, y, px, col, o) => { o = o || {}; g.font = (o.w || 700) + ' ' + px + 'px ' + (o.f || A.UI); g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; if (o.st) { g.lineJoin = 'round'; g.lineWidth = o.lw || 4; g.strokeStyle = o.st; g.strokeText(s, x, y); } g.fillStyle = col; g.fillText(s, x, y); };
  const { rr, ell, vg, poly, txt } = A;

  // the road in perspective
  // (K11-V) the picture's size, and where the horizon is. No size: the usual wide one. Upright the road is as wide as the picture.
  A.size = (w, h, hor) => { const tall = h > w; W = w || 960; H = h || 600; HOR = tall ? Math.round(hor || H * 0.27) : 170; HW0 = tall ? 14 : 20; HW1 = tall ? W * 0.43 - 14 : 330; A.W = W; A.H = H; A.HOR = HOR; };
  const sOf = (z) => 1 / (1 + z * 6), S1 = sOf(1), k = (z) => (sOf(z) - S1) / (1 - S1);
  A.zOf = (dd) => (dd + A.BACK) / A.VIEW;                // paces ahead of the squad -> z
  A.yOf = (z) => HOR + (H - HOR) * k(z);
  A.hwOf = (z) => HW0 + HW1 * k(z);                    // half the road's width in pixels
  A.xOf = (lx, z) => W / 2 + lx * A.hwOf(z);
  A.sc = (z) => sOf(z) * (H > W ? 2.5 : 2); // how big a figure is
  A.laneOf = (px, z) => (px - W / 2) / A.hwOf(z);        // a screen x back to the road

  /* ---------- the causeway ---------- */
  A.sky = (g, t) => {
    g.fillStyle = vg(g, 0, HOR, '#2c1f4f', '#8e3f6e', '#f39a4c'); g.fillRect(0, 0, W, HOR + 2);
    const sx = W * 2 / 3, sun = g.createRadialGradient(sx, HOR - 16, 4, sx, HOR - 16, 120); sun.addColorStop(0, 'rgba(255,236,170,.95)'); sun.addColorStop(1, 'rgba(255,150,80,0)'); g.fillStyle = sun; g.fillRect(sx - 140, HOR - 140, 280, 140);
    ell(g, '#ffe7a6', sx, HOR - 12, 26);
    g.fillStyle = 'rgba(255,255,255,.08)'; for (let i = 0; i < 5; i++) { const x = ((i * 233 + t * 6) % (W + 200)) - 100; rr(g, x, 34 + i * 17, 120, 10, 5); g.fill(); }
    // far hills and towers (scenery)
    g.fillStyle = '#4a2f4f'; g.beginPath(); g.moveTo(0, HOR); for (let x = 0; x <= W; x += 40) g.lineTo(x, HOR - 18 - 12 * S(x * 0.013) - 8 * S(x * 0.031)); g.lineTo(W, HOR); g.fill();
    g.fillStyle = '#3a2a3e'; for (let i = 0; i < 9; i++) { const x = 40 + i * 104 + (i % 2) * 20, h = 12 + (i * 37 % 15); if (Math.abs(x - W / 2) < 60) continue; g.fillRect(x, HOR - h, 30, h); g.fillRect(x + 4, HOR - h - 6, 7, 6); g.fillRect(x + 19, HOR - h - 6, 7, 6); }
  };
  A.causeway = (g, t, off) => { // off: paces walked (moves the stones)
    g.fillStyle = vg(g, HOR, H, '#3c5b6c', '#17303f'); g.fillRect(0, HOR, W, H - HOR);
    g.strokeStyle = 'rgba(255,190,120,.22)'; g.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) { const y = HOR + 6 + i * i * 1.7 * (H - HOR) / 430, o = (t * 24 + i * 57) % 140; for (let x = -140 + o; x < W; x += 140) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 26 + i * 2, y); g.stroke(); } }
    const z0 = 0, z1 = 1;
    poly(g, '#6d5c4c', A.xOf(-1.14, z0), H, A.xOf(1.14, z0), H, A.xOf(1.14, z1), HOR, A.xOf(-1.14, z1), HOR);
    poly(g, '#c9b89d', A.xOf(-1, z0), H, A.xOf(1, z0), H, A.xOf(1, z1), HOR, A.xOf(-1, z1), HOR);
    // flagstones: cross lines move toward you, long lines stay
    g.strokeStyle = 'rgba(90,70,50,.4)'; g.lineWidth = 1;
    const gap = 2;
    for (let dd = -A.BACK - (off % gap); dd < A.VIEW; dd += gap) { const z = A.zOf(dd); if (z < 0 || z > 1) continue; const y = A.yOf(z); g.beginPath(); g.moveTo(A.xOf(-1, z), y); g.lineTo(A.xOf(1, z), y); g.stroke(); }
    for (const lx of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(A.xOf(lx, 0), H); g.lineTo(A.xOf(lx, 1), HOR); g.stroke(); }
    // the low walls with merlons
    for (const sd of [-1, 1]) {
      for (let dd = -A.BACK - (off % 3) + 3; dd < A.VIEW; dd += 3) { const z = A.zOf(dd); if (z < 0 || z > 1) continue; const s = A.sc(z), x = A.xOf(sd * 1.07, z), y = A.yOf(z); g.fillStyle = '#7d6a57'; g.fillRect(x - 7 * s, y - 12 * s, 14 * s, 12 * s); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x - 7 * s, y - 3 * s, 14 * s, 3 * s); }
    }
  };

  /* ---------- the people ---------- */
  // twin: the twin crossbow from a weapon rack (a second bow on the left hand, and a silver one)
  A.knight = (g, x, y, s, t, i, flash, twin) => {
    const b = S(t * 10 + i) * 1.6; g.save(); g.translate(x, y); g.scale(s, s);
    ell(g, 'rgba(0,0,0,.25)', 0, 2, 10, 3);
    g.fillStyle = '#3b2f2a'; g.fillRect(-6, -10 + (b > 0 ? -1 : 1), 4, 11); g.fillRect(2, -10 + (b > 0 ? 1 : -1), 4, 11);
    g.fillStyle = flash ? '#fff' : '#2f5fb8'; rr(g, -8, -26, 16, 18, 3); g.fill(); g.fillStyle = '#f4c542'; g.fillRect(-1.5, -24, 3, 14); g.fillRect(-5, -19, 10, 3);
    ell(g, '#c7d0db', 0, -31, 7.5, 7); g.fillStyle = '#8b96a3'; g.fillRect(-7.5, -31, 15, 2.5); g.fillStyle = '#1b1f26'; g.fillRect(-4, -30, 8, 2);
    const bow = (sx) => { g.fillStyle = twin ? '#9aa1a8' : '#8a5a2b'; g.fillRect(sx > 0 ? 6 : -10, -22, 4, 3); g.strokeStyle = twin ? '#d8dee6' : '#5a3b1c'; g.lineWidth = 2; g.beginPath(); g.moveTo(sx * 7, -28); g.quadraticCurveTo(sx * 11, -22, sx * 7, -16); g.stroke(); };
    bow(1); if (twin) bow(-1);
    g.restore();
  };
  // (K10-E) the same knight from a small store of ready pictures (each size, two steps of the walk): for an army of hundreds
  const pics = new Map();
  A.knightPic = (g, x, y, s, t, i, flash, twin) => {
    if (typeof document === 'undefined') { A.knight(g, x, y, s, t, i, flash, twin); return; }
    const step = S(t * 10 + i) > 0 ? 1 : 0, k = Math.max(1, Math.min(4, Math.round((((g.getTransform && g.getTransform()) || {}).a || 1) * 4) / 4)), sz = Math.round(s * 50) / 50, key = sz + '/' + k + '/' + step + (flash ? 'f' : '') + (twin ? 't' : '');
    let c = pics.get(key);
    if (!c) { if (pics.size > 150) pics.clear(); c = document.createElement('canvas'); c.width = Math.ceil(30 * sz * k); c.height = Math.ceil(46 * sz * k); const q = c.getContext('2d'); q.scale(k, k); A.knight(q, 15 * sz, 40 * sz, sz, 0, step ? 1 : -1, flash, twin); pics.set(key, c); }
    g.drawImage(c, x - 15 * sz, y - 40 * sz, c.width / k, c.height / k);
  };
  A.imp = (g, x, y, s, t, i, armour, grey, flash) => {
    const b = S(t * 9 + i * 1.7) * 2; g.save(); g.translate(x, y + b * 0.3 * s); g.scale(s, s);
    ell(g, 'rgba(0,0,0,.25)', 0, 2, 10, 3);
    const body = flash ? '#ffffff' : grey ? '#9a9a9a' : armour ? '#6b6f5c' : '#6e8b3d';
    ell(g, body, 0, -12, 10, 12); ell(g, grey || flash ? '#ddd' : '#8fae55', -3, -15, 4, 5);
    g.fillStyle = grey ? '#777' : '#4f6b2a'; g.fillRect(-8, -2, 5, 4); g.fillRect(3, -2, 5, 4);
    ell(g, grey ? '#888' : armour ? '#7d8288' : '#3f7d38', 0, -23, 9, 4); poly(g, grey ? '#888' : armour ? '#7d8288' : '#3f7d38', -5, -25, 0, -33, 5, -25);
    ell(g, '#ffd23f', -3.5, -14, 2, 2); ell(g, '#ffd23f', 3.5, -14, 2, 2); ell(g, '#1a1a1a', -3.5, -14, 0.9, 0.9); ell(g, '#1a1a1a', 3.5, -14, 0.9, 0.9);
    if (armour) { g.fillStyle = grey ? '#aaa' : '#9aa1a8'; g.fillRect(-10, -10, 20, 5); g.fillRect(-10, -20, 20, 3); }
    g.restore();
  };
  A.bale = (g, x, y, s, n, crate, prize, flash) => {
    g.save(); g.translate(x, y); g.scale(s, s);
    ell(g, 'rgba(0,0,0,.25)', 0, 1, 26, 5);
    if (!crate) { g.fillStyle = flash ? '#fff4c0' : '#d9b24a'; rr(g, -24, -32, 48, 32, 7); g.fill(); g.strokeStyle = '#a5802a'; g.lineWidth = 1.5; for (let i = -18; i <= 18; i += 6) { g.beginPath(); g.moveTo(i, -30); g.lineTo(i + 3, -2); g.stroke(); } g.fillStyle = '#8b4a24'; g.fillRect(-24, -22, 48, 3); g.fillRect(-24, -11, 48, 3); }
    else { g.fillStyle = flash ? '#e0b88a' : '#8a5a2b'; g.fillRect(-22, -36, 44, 36); g.strokeStyle = '#5a3b1c'; g.lineWidth = 2.5; g.strokeRect(-22, -36, 44, 36); g.beginPath(); g.moveTo(-22, -36); g.lineTo(22, 0); g.moveTo(22, -36); g.lineTo(-22, 0); g.stroke(); }
    txt(g, String(n), 0, -17, 17, '#fff', { w: 900, st: '#7a1d1a', lw: 4 });
    if (prize) { g.fillStyle = 'rgba(30,50,110,.85)'; rr(g, -22, -58, 44, 20, 10); g.fill(); txt(g, '+' + prize, 6, -48, 13, '#fff', { w: 900 }); g.save(); g.translate(-11, -40); g.scale(0.42, 0.42); A.knight(g, 0, 0, 1, 0, 0); g.restore(); }
    g.restore();
  };
  // one half of a rune arch. Blue x arches have a round top, amber +/- ones a square top (so they differ without colour too).
  A.arch = (g, z, side, label, mul, good, flash, alpha) => {
    const s = A.sc(z), y = A.yOf(z), x0 = A.xOf(side ? 0.02 : -1, z), x1 = A.xOf(side ? 1 : -0.02, z), h = A.hwOf(z) * 0.62;
    const col = mul ? ['rgba(80,160,255,', '#9fd6ff', '#1f4d99'] : ['rgba(255,150,60,', '#ffc98a', '#9a3e12'];
    g.globalAlpha = alpha == null ? 1 : alpha;
    g.fillStyle = col[0] + (flash > 0 ? '.85)' : good ? '.5)' : '.32)'); g.fillRect(x0, y - h, x1 - x0, h);
    if (!good) { g.fillStyle = 'rgba(120,20,20,.18)'; g.fillRect(x0, y - h, x1 - x0, h); }
    g.fillStyle = '#6d5c4c'; g.fillRect(x0 - 3 * s, y - h - 4 * s, 6 * s, h + 4 * s); g.fillRect(x1 - 3 * s, y - h - 4 * s, 6 * s, h + 4 * s);
    g.strokeStyle = col[1]; g.lineWidth = Math.max(2, 3 * s);
    if (mul) { g.beginPath(); g.ellipse((x0 + x1) / 2, y - h, (x1 - x0) / 2, h * 0.32, 0, Math.PI, 0); g.stroke(); } else { g.strokeRect(x0, y - h - 6 * s, x1 - x0, 6 * s); }
    txt(g, label, (x0 + x1) / 2, y - h / 2, Math.max(10, 26 * s), '#fff', { w: 900, st: col[2], lw: Math.max(3, 6 * s) });
    g.globalAlpha = 1;
  };
  /* ---------- K6-O: cartwheel stacks, the Moss Ogre, road banners, the gatehouse ---------- */
  // a stack of three cartwheels with its number. crowns: a gatehouse stack (it pays). rack: a weapon rack on top.
  A.wheels = (g, x, y, s, n, crowns, rack, flash) => {
    g.save(); g.translate(x, y); g.scale(s, s);
    ell(g, 'rgba(0,0,0,.25)', 0, 1, 30, 6);
    for (let k = 0; k < 3; k++) {
      const yy = -10 - k * 14; ell(g, flash ? '#c79a6a' : '#5b3a1e', 0, yy, 26, 9); ell(g, flash ? '#f3d6a8' : '#8a5a2b', 0, yy - 2, 22, 7);
      g.strokeStyle = '#3a2412'; g.lineWidth = 1.5; for (let a = 0; a < 6; a++) { g.beginPath(); g.moveTo(0, yy - 2); g.lineTo(C(a) * 21, yy - 2 + S(a) * 6.5); g.stroke(); }
      ell(g, '#3a2412', 0, yy - 2, 4, 2);
    }
    if (crowns) for (let k = -1; k <= 1; k++) { ell(g, '#f4c542', k * 10, -56, 6, 6); ell(g, '#ffe58a', k * 10 - 1.5, -57.5, 2.5, 2.5); }
    if (rack) A.rack(g, 0, -50, 1);
    txt(g, String(n), 0, -22, 13, '#fff', { w: 900, st: '#2a1608', lw: 4 });
    g.restore();
  };
  // a weapon rack: a little wooden frame holding two silver crossbows
  A.rack = (g, x, y, s) => {
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = '#5a3b1c'; g.fillRect(-16, -4, 32, 4); g.fillRect(-15, -20, 3, 18); g.fillRect(12, -20, 3, 18);
    g.strokeStyle = '#d8dee6'; g.lineWidth = 2.5;
    for (const sx of [-6, 6]) { g.beginPath(); g.moveTo(sx, -2); g.lineTo(sx, -22); g.stroke(); g.beginPath(); g.moveTo(sx - 6, -16); g.quadraticCurveTo(sx, -22, sx + 6, -16); g.stroke(); }
    g.restore();
  };
  // the Moss Ogre: big, mossy, slow; a club, and its number on a plate
  A.ogre = (g, x, y, s, t, n, flash) => {
    const b = S(t * 4) * 2; g.save(); g.translate(x, y); g.scale(s, s);
    ell(g, 'rgba(0,0,0,.3)', 0, 3, 34, 8);
    const skin = flash ? '#ffffff' : '#56703a', moss = flash ? '#eeeeee' : '#3c5a26';
    g.fillStyle = '#3b2f2a'; g.fillRect(-16, -18 + b, 11, 20); g.fillRect(5, -18 - b, 11, 20);
    ell(g, skin, 0, -42, 30, 30); ell(g, moss, -10, -60, 16, 10); ell(g, moss, 12, -64, 12, 8); ell(g, moss, 18, -30, 9, 12);
    ell(g, skin, 0, -78, 15, 13); poly(g, moss, -14, -82, -4, -96, 2, -84, 10, -98, 14, -80);
    ell(g, '#ffd23f', -5, -78, 3, 3); ell(g, '#ffd23f', 5, -78, 3, 3); ell(g, '#1a1a1a', -5, -78, 1.3, 1.3); ell(g, '#1a1a1a', 5, -78, 1.3, 1.3);
    g.fillStyle = '#f3e6c8'; g.fillRect(-6, -70, 3, 4); g.fillRect(3, -70, 3, 4);
    g.save(); g.translate(30, -46); g.rotate(-0.5 + b * 0.05); g.fillStyle = '#6b4a2b'; g.fillRect(-4, -36, 8, 40); ell(g, '#7d5a36', 0, -38, 9, 12); g.restore();
    g.fillStyle = 'rgba(30,20,10,.8)'; rr(g, -26, -36, 52, 20, 8); g.fill();
    txt(g, String(n), 0, -26, 14, '#fff', { w: 900, st: '#2a1608', lw: 3 });
    g.restore();
  };
  // a road banner on a pole: lift it by walking through it
  A.roadBanner = (g, x, y, s, t) => {
    g.save(); g.translate(x, y); g.scale(s, s);
    ell(g, 'rgba(0,0,0,.25)', 0, 1, 10, 3);
    g.fillStyle = '#5a3b1c'; g.fillRect(-2, -62, 4, 62); ell(g, '#f4c542', 0, -63, 4, 4);
    const w = S(t * 5) * 3; poly(g, '#2f56b8', 2, -58, 26 + w, -56, 24 + w, -30, 14 + w * 0.5, -34, 2, -30);
    txt(g, '×2', 13 + w * 0.5, -45, 11, '#fff', { w: 900, st: '#1c3470', lw: 3 });
    g.restore();
  };
  // the banner the squad carries (drawn above it)
  A.carried = (g, x, y, t) => {
    g.fillStyle = '#5a3b1c'; g.fillRect(x - 2, y - 58, 4, 58); ell(g, '#f4c542', x, y - 59, 4, 4);
    const w = S(t * 7) * 4; poly(g, '#2f56b8', x + 2, y - 55, x + 34 + w, y - 52, x + 32 + w, y - 22, x + 18 + w * 0.5, y - 27, x + 2, y - 22);
    txt(g, '×2', x + 17 + w * 0.5, y - 39, 13, '#fff', { w: 900, st: '#1c3470', lw: 3 });
  };
  // the gatehouse: two towers and a portcullis arch across the road, behind its rows of stacks
  A.gatehouse = (g, z, t) => {
    if (z < 0 || z > 1.02) return;
    const y = A.yOf(Math.min(1, z)), hw = A.hwOf(Math.min(1, z)), s = A.sc(Math.min(1, z)), cx = W / 2, h = 150 * s, tw = 46 * s;
    g.fillStyle = '#7d6a57'; g.fillRect(cx - hw * 1.12, y - h * 0.72, hw * 2.24, h * 0.72);
    g.fillStyle = '#3a2a22'; g.beginPath(); g.moveTo(cx - hw * 0.5, y); g.lineTo(cx - hw * 0.5, y - h * 0.42); g.ellipse(cx, y - h * 0.42, hw * 0.5, h * 0.16, 0, Math.PI, 0); g.lineTo(cx + hw * 0.5, y); g.closePath(); g.fill();
    g.strokeStyle = '#8b96a3'; g.lineWidth = Math.max(1, 2 * s); for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(cx + i * hw * 0.11, y - h * 0.5); g.lineTo(cx + i * hw * 0.11, y - h * 0.2); g.stroke(); }
    for (const sd of [-1, 1]) {
      const x = cx + sd * hw * 1.12; g.fillStyle = '#6d5c4c'; g.fillRect(x - tw / 2, y - h, tw, h);
      g.fillStyle = '#5a4b3d'; for (let m = 0; m < 3; m++) g.fillRect(x - tw / 2 + m * tw * 0.4, y - h - 8 * s, tw * 0.22, 8 * s);
      g.fillStyle = '#2a1f18'; g.fillRect(x - 4 * s, y - h * 0.7, 8 * s, 14 * s);
      g.fillStyle = '#5a3b1c'; g.fillRect(x - 1.5 * s, y - h - 40 * s, 3 * s, 32 * s);
      const w = S(t * 5 + sd) * 4 * s; poly(g, '#8b1e1e', x + 1.5 * s, y - h - 40 * s, x + 26 * s + w, y - h - 34 * s, x + 1.5 * s, y - h - 26 * s);
    }
    g.fillStyle = '#5a4b3d'; for (let m = 0; m < 8; m++) g.fillRect(cx - hw * 0.95 + m * hw * 0.26, y - h * 0.72 - 7 * s, hw * 0.13, 7 * s);
  };
  A.flag = (g, z, t) => { const s = A.sc(z), x = A.xOf(0, z), y = A.yOf(z); g.fillStyle = '#5a3b1c'; g.fillRect(x - 2 * s, y - 70 * s, 4 * s, 70 * s); const w = S(t * 6) * 4 * s; poly(g, '#8b1e1e', x + 2 * s, y - 70 * s, x + 40 * s + w, y - 62 * s, x + 2 * s, y - 52 * s); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2 * s; g.beginPath(); g.moveTo(A.xOf(-1, z), y); g.lineTo(A.xOf(1, z), y); g.stroke(); };

  /* ---------- K10-A: powder barrels, turning arches, swinging blades, the split road, mud slingers, the drummer ---------- */
  A.barrel = (g, x, y, s, n, t, flash) => {
    g.save(); g.translate(x, y); g.scale(s, s);
    ell(g, 'rgba(0,0,0,.28)', 0, 1, 17, 4);
    g.fillStyle = flash ? '#ffd0b0' : '#a3261f'; g.beginPath(); g.moveTo(-12, -32); g.quadraticCurveTo(-18, -16, -12, 0); g.lineTo(12, 0); g.quadraticCurveTo(18, -16, 12, -32); g.closePath(); g.fill();
    g.fillStyle = '#4a4036'; g.fillRect(-15, -26, 30, 3.5); g.fillRect(-15, -9, 30, 3.5); ell(g, '#6b1712', 0, -32, 12, 3.5);
    g.strokeStyle = '#e8d8b0'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -33); g.quadraticCurveTo(7, -40, 4, -45); g.stroke();
    ell(g, '#ffd23f', 4, -46, 3 + S(t * 18) * 1, 3 + C(t * 15) * 1); ell(g, '#fff6d8', 4, -46, 1.4, 1.4);
    txt(g, String(n), 0, -15.5, 14, '#fff', { w: 900, st: '#3a0c08', lw: 4 });
    g.restore();
  };
  A.boom = (g, x, y, s, f) => { // f: 0 to 1
    g.save(); g.globalAlpha = Math.max(0, 1 - f); const r = (20 + 90 * Math.sqrt(f)) * s;
    ell(g, 'rgba(255,140,40,.55)', x, y - 12 * s, r, r * 0.55); ell(g, 'rgba(255,225,130,.8)', x, y - 12 * s, r * 0.55, r * 0.34);
    g.strokeStyle = '#fff3cf'; g.lineWidth = Math.max(1, 4 * s * (1 - f)); g.beginPath(); g.ellipse(x, y - 4 * s, r * 1.15, r * 0.4, 0, 0, TAU); g.stroke(); g.restore();
  };
  // the sign over a turning arch: two arrows in a ring that fills up until the halves change places (locked: they will not again)
  A.turnSign = (g, z, f, locked, warn) => {
    const s = A.sc(z), y = A.yOf(z) - A.hwOf(z) * 0.62 - 22 * s - 6, r = Math.max(8, 15 * s), x = W / 2;
    ell(g, locked ? '#4b5a4a' : warn ? '#c0392b' : '#4a2f78', x, y, r, r); g.strokeStyle = locked ? '#9fb59a' : '#f3e6c8'; g.lineWidth = Math.max(1.5, 3 * s); g.beginPath(); g.arc(x, y, r, -TAU / 4, -TAU / 4 + TAU * (locked ? 1 : f)); g.stroke();
    const q = r * 0.55, w = Math.max(1.5, 2.4 * s); g.strokeStyle = '#fff'; g.lineWidth = w;
    if (locked) { g.beginPath(); g.moveTo(x - q, y); g.lineTo(x - q * 0.2, y + q * 0.7); g.lineTo(x + q, y - q * 0.7); g.stroke(); return; }
    for (const d of [-1, 1]) { const yy = y + d * r * 0.28; g.beginPath(); g.moveTo(x - d * q, yy); g.lineTo(x + d * q, yy); g.lineTo(x + d * q * 0.45, yy - q * 0.4); g.moveTo(x + d * q, yy); g.lineTo(x + d * q * 0.45, yy + q * 0.4); g.stroke(); }
  };
  // a swinging blade: two posts and a beam, an axe head on a pole; the red mark on the road is exactly what it would hit now
  A.blade = (g, z, lx, w) => {
    const s = A.sc(z), y = A.yOf(z), hw = A.hwOf(z), h = hw * 0.8, x = A.xOf(lx, z), top = y - h, px = W / 2 + lx * hw * 0.12, bw = w * hw;
    ell(g, 'rgba(190,30,20,.5)', x, y, bw, Math.max(2, 6 * s)); g.strokeStyle = 'rgba(255,190,170,.9)'; g.lineWidth = Math.max(1, 2 * s); g.beginPath(); g.ellipse(x, y, bw, Math.max(2, 6 * s), 0, 0, TAU); g.stroke();
    g.fillStyle = '#4a3420'; for (const sd of [-1, 1]) g.fillRect(A.xOf(sd * 1.08, z) - 5 * s, top - 4 * s, 10 * s, h + 4 * s); g.fillStyle = '#5f452b'; g.fillRect(A.xOf(-1.08, z) - 8 * s, top - 10 * s, A.xOf(1.08, z) - A.xOf(-1.08, z) + 16 * s, 11 * s);
    g.strokeStyle = '#2f2418'; g.lineWidth = Math.max(1.5, 5 * s); g.beginPath(); g.moveTo(px, top); g.lineTo(x, y - 22 * s); g.stroke();
    const by = y - 6 * s; g.fillStyle = '#c7d0db'; g.beginPath(); g.moveTo(x - bw * 0.35, by - 30 * s); g.lineTo(x + bw * 0.35, by - 30 * s); g.quadraticCurveTo(x + bw * 0.6, by - 14 * s, x + bw, by - 12 * s); g.quadraticCurveTo(x, by + 12 * s, x - bw, by - 12 * s); g.quadraticCurveTo(x - bw * 0.6, by - 14 * s, x - bw * 0.35, by - 30 * s); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, 2 * s); g.beginPath(); g.moveTo(x - bw, by - 12 * s); g.quadraticCurveTo(x, by + 12 * s, x + bw, by - 12 * s); g.stroke(); ell(g, '#5d6670', x, by - 22 * s, 4 * s, 4 * s);
  };
  // one piece of the middle wall, from z0 (near) to z1 (far)
  A.midWall = (g, z0, z1, front) => {
    const y0 = A.yOf(z0), y1 = A.yOf(z1), s0 = A.sc(z0), s1 = A.sc(z1), w = 9, h = 26, x = W / 2;
    poly(g, '#8f7c67', x - w * s1, y1 - h * s1, x + w * s1, y1 - h * s1, x + w * s0, y0 - h * s0, x - w * s0, y0 - h * s0);
    g.fillStyle = '#6d5c4c'; g.fillRect(x - w * s0, y0 - h * s0, 2 * w * s0, h * s0);
    if (front) { poly(g, '#b03a2e', x - 15 * s0, y0 - h * s0, x, y0 - (h + 26) * s0, x + 15 * s0, y0 - h * s0); txt(g, '!', x, y0 - (h + 9) * s0, Math.max(8, 15 * s0), '#fff', { w: 900 }); }
  };
  A.slinger = (g, x, y, s, t, n, ready, flash) => {
    g.save(); g.translate(x, y); g.scale(s, s); ell(g, 'rgba(0,0,0,.28)', 0, 2, 17, 5);
    g.fillStyle = '#5b3f25'; g.fillRect(-13, -18, 26, 19); ell(g, '#8a6a44', 0, -18, 13, 4.5); ell(g, '#6d5030', 0, -18, 7, 2.4); g.restore();
    A.imp(g, x, y - 17 * s, s, t, 0, false, false, flash);
    g.save(); g.translate(x, y - 17 * s); g.scale(s, s); g.save(); g.translate(9, -16); g.rotate(-1.1 + ready * 1.5); g.strokeStyle = '#6b4a2b'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(14, -10); g.stroke(); ell(g, '#4b3621', 16, -12, 6, 5); g.restore();
    txt(g, String(n), 0, -44, 14, '#fff', { w: 900, st: '#3a2412', lw: 4 }); g.restore();
  };
  A.mudBall = (g, x, y, r) => { ell(g, '#33230f', x, y, r, r); ell(g, '#6b4b28', x - r * 0.25, y - r * 0.3, r * 0.55, r * 0.5); };
  A.mudRing = (g, lx, w, f) => { // f: 0 (thrown) to 1 (lands)
    const z = A.zOf(0), x = A.xOf(lx, z), y = A.yOf(z) + 4, rx = w * A.hwOf(z), ry = rx * 0.36;
    ell(g, 'rgba(70,45,20,' + (0.25 + 0.35 * f) + ')', x, y, rx, ry); g.strokeStyle = f > 0.6 ? '#ff6a4a' : '#ffd98a'; g.lineWidth = 3.5; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.stroke();
    const k = 1 + (1 - f) * 1.3; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, rx * k, ry * k, 0, 0, TAU); g.stroke();
  };
  A.drummer = (g, x, y, s, t, n, flash) => {
    const b = Math.abs(S(t * 9));
    g.strokeStyle = 'rgba(255,120,90,' + (0.7 * (1 - b)) + ')'; g.lineWidth = Math.max(1, 3 * s); g.beginPath(); g.ellipse(x, y, (20 + 30 * b) * s, (7 + 10 * b) * s, 0, 0, TAU); g.stroke();
    A.imp(g, x, y, s * 1.15, t, 1, false, false, flash); g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = '#b03a2e'; g.fillRect(-13, -15, 26, 14); ell(g, '#8b2a20', 0, -1, 13, 4); ell(g, '#f3e6c8', 0, -15, 13, 4.5); g.strokeStyle = '#f4c542'; g.lineWidth = 1.5; for (let i = -10; i < 12; i += 5) { g.beginPath(); g.moveTo(i, -12); g.lineTo(i + 2.5, 0); g.stroke(); }
    g.strokeStyle = '#e8d8b0'; g.lineWidth = 2.5; for (const sd of [-1, 1]) { const u = sd > 0 ? b : 1 - b; g.beginPath(); g.moveTo(sd * 15, -22); g.lineTo(sd * 5, -17 - u * 10); g.stroke(); }
    txt(g, String(n), 0, -50, 14, '#fff', { w: 900, st: '#5a1510', lw: 4 }); g.restore();
  };

  /* ---------- little things ---------- */
  A.crown = (g, x, y, r) => { ell(g, '#b8862a', x, y + r * 0.15, r); ell(g, '#f4c542', x, y, r); poly(g, '#b8862a', x - r * 0.5, y + r * 0.25, x - r * 0.55, y - r * 0.35, x - r * 0.25, y - r * 0.05, x, y - r * 0.45, x + r * 0.25, y - r * 0.05, x + r * 0.55, y - r * 0.35, x + r * 0.5, y + r * 0.25); };
  A.gear = (g, x, y, hot) => { ell(g, hot ? '#fff3cf' : '#f3e6c8', x, y, 18); g.strokeStyle = '#7a5a32'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 18, 0, TAU); g.stroke(); g.fillStyle = '#7a5a32'; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; g.save(); g.translate(x + C(a) * 9, y + S(a) * 9); g.rotate(a); g.fillRect(-3, -3, 6, 6); g.restore(); } ell(g, '#7a5a32', x, y, 7); ell(g, hot ? '#fff3cf' : '#f3e6c8', x, y, 3.5); };
  // a Muster banner: its picture
  A.bannerIcon = (g, id, x, y) => {
    g.strokeStyle = '#f3e6c8'; g.lineCap = 'round';
    if (id === 'fire') { g.lineWidth = 3; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - 16 + i * 8, y + 10 - i * 6); g.lineTo(x + 12 + i * 8, y - 6 - i * 6); g.stroke(); } }
    else if (id === 'dmg') { g.lineWidth = 5; g.beginPath(); g.moveTo(x - 18, y + 12); g.lineTo(x + 14, y - 8); g.stroke(); poly(g, '#c7d0db', x + 18, y - 11, x + 6, y - 10, x + 14, y - 1); }
    else if (id === 'tithe') { for (let i = 0; i < 5; i++) A.crown(g, x - 12 + (i % 3) * 12, y + 6 - Math.floor(i / 3) * 10, 6); }
    else { A.knight(g, x, y + 16, 0.85, 0, 0); txt(g, '+1', x + 20, y - 6, 15, '#fff', { w: 900, st: '#1c3470', lw: 3 }); }
    g.lineCap = 'butt';
  };
})();
