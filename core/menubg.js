/* Animated menu background. Which one is set in Settings › Interface (or "Match theme"); its colours come from the
   theme. Follows Graphics quality (none on Low), Reduce motion (drawn once, still) and the FPS limit. */
(function (KP) {
  'use strict';

  let canvas, g, w = 0, h = 0, t = 0, parts = [], colors = { a: '#fff', b: '#fff' }, style = 'embers';
  let remove = null, inGame = false, cur = null; // (cur: the little picture being drawn now, K5-T)

  const pickStyle = () => KP.backgroundOf(KP.shop && KP.shop.look ? KP.shop.look() : KP.settings.data().interface); // (K4-U: or the look being tried on)

  function readColors() {
    const cs = getComputedStyle(document.documentElement);
    colors = { a: cs.getPropertyValue('--fx-1').trim() || '#fff', b: cs.getPropertyValue('--fx-2').trim() || '#fff' };
  }

  function resize() {
    const q = KP.settings.data().video.quality;
    const dpr = q === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const R = Math.random;
  // One particle; what its numbers mean depends on the style.
  function spawn(anywhere) {
    const p = { x: R() * w, y: anywhere ? R() * h : h + 10, s: 1 + R() * 3, v: 8 + R() * 26, ph: R() * Math.PI * 2, a: 0.25 + R() * 0.6, c: R() < 0.5, r: R() * 6.283, z: R() };
    if (style === 'rain') { p.y = anywhere ? R() * h : -20 - R() * 60; p.v = 420 + R() * 260; p.s = 8 + R() * 14; }
    if (style === 'snow' || style === 'leaves') { p.y = anywhere ? R() * h : -20; p.v = style === 'snow' ? 14 + R() * 30 : 24 + R() * 34; }
    if (style === 'starfield') { p.x = (R() - 0.5) * w; p.y = (R() - 0.5) * h; p.z = anywhere ? R() : 1; }
    if (style === 'fireflies') { p.vx = (R() - 0.5) * 30; p.vy = (R() - 0.5) * 30; }
    return p;
  }

  /* ---------- K3-W: ten more backgrounds, each a small scene with its own state ----------
     Each scene: init() (fresh state for the current size), update(dt), draw(). They use the theme's two effect colours
     (colors.a / colors.b) plus a few fixed ones where a thing has its own colour (lava, petals, gold). */
  const amount = () => { if (cur) return MINI.amount; const q = KP.settings.data().video.quality; return q === 'high' ? 1 : q === 'medium' ? 0.55 : 0; };
  const rnd = (a, b) => a + R() * (b - a);
  let S = {};
  function glowDot(x, y, r, col, a) {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  const SCENES = {
    // Ink trails: dotted routes draw themselves across an old map, a compass rose turns in the corner
    inktrails: {
      init() { S = { trails: [], next: 0 }; },
      update(dt) {
        S.next -= dt;
        if (S.next <= 0 && S.trails.length < Math.round(5 * amount() + 2)) {
          S.next = rnd(1.2, 3);
          const x0 = rnd(-0.05, 0.4) * w, y0 = rnd(0.1, 0.9) * h, x3 = rnd(0.6, 1.05) * w, y3 = rnd(0.1, 0.9) * h;
          S.trails.push({ p: [x0, y0, rnd(0.2, 0.5) * w, rnd(0, 1) * h, rnd(0.5, 0.8) * w, rnd(0, 1) * h, x3, y3], k: 0, life: 1, sp: rnd(0.06, 0.11) });
        }
        for (const tr of S.trails) { if (tr.k < 1) tr.k = Math.min(1, tr.k + tr.sp * dt); else tr.life -= dt * 0.25; }
        S.trails = S.trails.filter((tr) => tr.life > 0);
      },
      draw() {
        const at = (p, u) => { const v = 1 - u; return [v * v * v * p[0] + 3 * v * v * u * p[2] + 3 * v * u * u * p[4] + u * u * u * p[6], v * v * v * p[1] + 3 * v * v * u * p[3] + 3 * v * u * u * p[5] + u * u * u * p[7]]; };
        for (const tr of S.trails) {
          g.globalAlpha = 0.75 * tr.life; g.fillStyle = colors.b;
          for (let u = 0; u <= tr.k; u += 0.01) { const [x, y] = at(tr.p, u); g.beginPath(); g.arc(x, y, 2.3, 0, 6.283); g.fill(); }
          const [ex, ey] = at(tr.p, tr.k);
          if (tr.k >= 1) { g.globalAlpha = 0.7 * tr.life; g.strokeStyle = colors.b; g.lineWidth = 2.5; g.beginPath(); g.moveTo(ex - 7, ey - 7); g.lineTo(ex + 7, ey + 7); g.moveTo(ex + 7, ey - 7); g.lineTo(ex - 7, ey + 7); g.stroke(); }
          else { g.globalAlpha = 0.8 * tr.life; g.fillStyle = colors.a; g.beginPath(); g.arc(ex, ey, 3, 0, 6.283); g.fill(); }
        }
        // a dashed coastline and a little range of mountains, drawn in faded ink
        g.globalAlpha = 0.25; g.strokeStyle = colors.a; g.lineWidth = 2; g.setLineDash([9, 7]); g.beginPath();
        for (let x = 0; x <= w; x += 12) { const y = h * 0.78 + Math.sin(x * 0.011) * 26 + Math.sin(x * 0.031 + 1) * 10; if (x) g.lineTo(x, y); else g.moveTo(x, y); }
        g.stroke(); g.setLineDash([]);
        g.globalAlpha = 0.3; g.lineWidth = 2;
        for (let k = 0; k < 5; k++) { const mx = w * 0.08 + k * 26, my = h * 0.2 + (k % 2) * 8; g.beginPath(); g.moveTo(mx - 12, my + 10); g.lineTo(mx, my - 8); g.lineTo(mx + 12, my + 10); g.stroke(); }
        // the compass rose (bottom right), turning very slowly
        const cx = w - Math.min(w, h) * 0.14, cy = h - Math.min(w, h) * 0.14, r = Math.min(w, h) * 0.09;
        g.save(); g.translate(cx, cy); g.rotate(Math.sin(t * 0.1) * 0.25); g.globalAlpha = 0.34; g.strokeStyle = colors.a; g.fillStyle = colors.a; g.lineWidth = 1.5;
        g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.stroke(); g.beginPath(); g.arc(0, 0, r * 0.82, 0, 6.283); g.stroke();
        for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, L = i % 2 ? r * 0.55 : r * 0.95; g.beginPath(); g.moveTo(Math.cos(a) * L, Math.sin(a) * L); g.lineTo(Math.cos(a + 0.18) * r * 0.16, Math.sin(a + 0.18) * r * 0.16); g.lineTo(Math.cos(a - 0.18) * r * 0.16, Math.sin(a - 0.18) * r * 0.16); g.closePath(); i % 2 ? g.stroke() : g.fill(); }
        g.restore();
      },
    },
    // Lava: glowing blobs rise from a molten floor, sparks spit up
    lava: {
      init() { S = { blobs: Array.from({ length: Math.round(10 * amount()) }, () => ({ x: R() * w, y: rnd(0.4, 1.1) * h, r: rnd(20, 60), v: rnd(6, 16), ph: R() * 6.28 })), sparks: Array.from({ length: Math.round(40 * amount()) }, () => ({ x: R() * w, y: R() * h, v: rnd(30, 90), life: R() })) }; },
      update(dt) {
        for (const b of S.blobs) { b.y -= b.v * dt; b.x += Math.sin(t * 0.3 + b.ph) * 6 * dt; if (b.y < -b.r * 2) { b.y = h + b.r; b.x = R() * w; } }
        for (const s of S.sparks) { s.y -= s.v * dt; s.life -= dt * 0.5; if (s.life <= 0 || s.y < 0) { s.x = R() * w; s.y = h * rnd(0.8, 1); s.life = 1; } }
      },
      draw() {
        for (const b of S.blobs) glowDot(b.x, b.y, b.r * 1.8, colors.b, 0.22 * Math.min(1, (h - b.y) / (h * 0.3) + 0.3));
        // the molten floor
        for (let i = 0; i < 3; i++) {
          const base = h * (0.84 + i * 0.05);
          g.globalAlpha = 0.18 + i * 0.12; g.fillStyle = i === 2 ? '#2a0d05' : i ? colors.b : colors.a;
          g.beginPath(); g.moveTo(0, h);
          for (let x = 0; x <= w + 24; x += 24) g.lineTo(x, base + Math.sin(x * 0.01 + t * (0.5 + i * 0.2) + i) * (8 - i * 2));
          g.lineTo(w, h); g.closePath(); g.fill();
        }
        g.fillStyle = colors.a;
        for (const s of S.sparks) { g.globalAlpha = s.life * 0.8; g.fillRect(s.x, s.y, 2, 2); }
      },
    },
    // Petals: cherry petals drift and flutter down past a blossoming branch
    petals: {
      init() { S = { ps: Array.from({ length: Math.round(46 * amount()) }, () => ({ x: R() * w, y: R() * h, v: rnd(18, 40), r: R() * 6.28, sp: rnd(0.6, 1.8), s: rnd(6, 11), ph: R() * 6.28 })) }; },
      update(dt) { for (const p of S.ps) { p.y += p.v * dt; p.x += (Math.sin(t * 0.8 + p.ph) * 26 + 14) * dt; p.r += p.sp * dt; if (p.y > h + 12 || p.x > w + 12) { p.y = -12; p.x = R() * w - w * 0.2; } } },
      draw() {
        // the branch: a dark curve from the top left with blossoms on it
        g.globalAlpha = 0.55; g.strokeStyle = '#5a3a30'; g.lineCap = 'round';
        const br = (x0, y0, x1, y1, x2, y2, lw) => { g.lineWidth = lw; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(x1, y1, x2, y2); g.stroke(); };
        br(-10, h * 0.08, w * 0.12, h * 0.02, w * 0.3, h * 0.12, 7); br(w * 0.16, h * 0.06, w * 0.2, h * 0.16, w * 0.24, h * 0.24, 4); br(w * 0.26, h * 0.1, w * 0.33, h * 0.06, w * 0.4, h * 0.08, 3);
        for (const [bx, by] of [[w * 0.1, h * 0.05], [w * 0.2, h * 0.09], [w * 0.29, h * 0.12], [w * 0.23, h * 0.22], [w * 0.36, h * 0.07], [w * 0.4, h * 0.08], [w * 0.05, h * 0.07]]) {
          for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283 + 0.3; g.globalAlpha = 0.75; g.fillStyle = k % 2 ? colors.a : colors.b; g.beginPath(); g.ellipse(bx + Math.cos(a) * 5, by + Math.sin(a) * 5, 5, 3.2, a, 0, 6.283); g.fill(); }
          g.globalAlpha = 0.9; g.fillStyle = '#fff4c8'; g.beginPath(); g.arc(bx, by, 1.8, 0, 6.283); g.fill();
        }
        for (const p of S.ps) {
          g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, 0.4 + 0.5 * Math.abs(Math.sin(p.r * 1.7)));
          g.globalAlpha = 0.85; g.fillStyle = p.ph > 3 ? colors.a : colors.b;
          g.beginPath(); g.moveTo(0, -p.s); g.quadraticCurveTo(p.s, -p.s * 0.2, 0, p.s); g.quadraticCurveTo(-p.s, -p.s * 0.2, 0, -p.s); g.fill();
          g.restore();
        }
      },
    },
    // Frost: six-armed ice crystals turn as they drift, with the odd glint
    frost: {
      init() { S = { cs: Array.from({ length: Math.round(22 * amount()) }, () => ({ x: R() * w, y: R() * h, s: rnd(6, 20), r: R() * 6.28, sp: rnd(-0.3, 0.3), v: rnd(4, 12), ph: R() * 6.28 })), glints: [] }; },
      update(dt) {
        for (const c of S.cs) { c.y += c.v * dt; c.x += Math.sin(t * 0.4 + c.ph) * 8 * dt; c.r += c.sp * dt; if (c.y > h + 30) { c.y = -30; c.x = R() * w; } }
        if (R() < dt * 2.5) { const c = S.cs[Math.floor(R() * S.cs.length)]; if (c) S.glints.push({ c, life: 1 }); }
        for (const gl of S.glints) gl.life -= dt * 1.6;
        S.glints = S.glints.filter((gl) => gl.life > 0);
      },
      draw() {
        g.lineCap = 'round';
        for (const c of S.cs) {
          g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.globalAlpha = 0.45; g.strokeStyle = c.ph > 3 ? colors.a : colors.b; g.lineWidth = c.s > 14 ? 1.6 : 1.1;
          for (let i = 0; i < 6; i++) {
            g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -c.s);
            g.moveTo(0, -c.s * 0.55); g.lineTo(c.s * 0.22, -c.s * 0.75); g.moveTo(0, -c.s * 0.55); g.lineTo(-c.s * 0.22, -c.s * 0.75);
            g.moveTo(0, -c.s * 0.3); g.lineTo(c.s * 0.14, -c.s * 0.42); g.moveTo(0, -c.s * 0.3); g.lineTo(-c.s * 0.14, -c.s * 0.42); g.stroke();
          }
          g.restore();
        }
        for (const gl of S.glints) { const { x, y, s } = gl.c, k = Math.sin(gl.life * Math.PI); g.globalAlpha = 0.9 * k; g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - s * k, y); g.lineTo(x + s * k, y); g.moveTo(x, y - s * k); g.lineTo(x, y + s * k); g.stroke(); }
        // frost creeping in from the corners
        for (const [cx, cy] of [[0, 0], [w, 0], [0, h], [w, h]]) glowDot(cx, cy, Math.min(w, h) * 0.35, colors.a, 0.12);
      },
    },
    // Dunes: layered dunes, sand blowing along their crests
    dunes: {
      init() { S = { grains: Array.from({ length: Math.round(70 * amount()) }, () => ({ x: R() * w, y: rnd(0.45, 1) * h, v: rnd(40, 120), a: rnd(0.2, 0.6) })) }; },
      update(dt) { for (const s of S.grains) { s.x += s.v * dt; s.y += Math.sin(t * 2 + s.x * 0.01) * 6 * dt; if (s.x > w + 4) { s.x = -4; s.y = rnd(0.45, 1) * h; } } },
      draw() {
        const layers = [[0.58, 0.018, 18, colors.a, 0.35, 4], [0.7, 0.012, 26, colors.b, 0.4, 7], [0.82, 0.009, 30, colors.b, 0.6, 11]];
        layers.forEach(([base, f, amp, col, a, sp], i) => {
          g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.moveTo(0, h);
          for (let x = 0; x <= w + 20; x += 20) { const xx = x + t * sp; g.lineTo(x, h * base + Math.sin(xx * f) * amp + Math.sin(xx * f * 2.3 + i) * amp * 0.35); }
          g.lineTo(w, h); g.closePath(); g.fill();
          // the lit crest
          g.globalAlpha = a * 0.6; g.strokeStyle = '#fff3d0'; g.lineWidth = 1.2; g.beginPath();
          for (let x = 0; x <= w + 20; x += 20) { const xx = x + t * sp, y = h * base + Math.sin(xx * f) * amp + Math.sin(xx * f * 2.3 + i) * amp * 0.35; if (x) g.lineTo(x, y); else g.moveTo(x, y); }
          g.stroke();
        });
        g.fillStyle = '#fff0cc';
        for (const s of S.grains) { g.globalAlpha = s.a; g.fillRect(s.x, s.y, 2, 1); }
      },
    },
    // Traces: copper traces on a board, with bright pulses running along them
    traces: {
      init() {
        const n = Math.round(14 * amount()) + 4, step = 24, paths = [];
        for (let i = 0; i < n; i++) {
          let x = Math.round(R() * w / step) * step, y = Math.round(R() * h / step) * step;
          const pts = [[x, y]];
          let dir = Math.floor(R() * 4);
          for (let k = 0; k < 6; k++) { const L = step * Math.round(rnd(2, 8)); x += [L, 0, -L, 0][dir]; y += [0, L, 0, -L][dir]; pts.push([x, y]); dir = (dir + (R() < 0.5 ? 1 : 3)) % 4; }
          let len = 0; for (let k = 1; k < pts.length; k++) len += Math.abs(pts[k][0] - pts[k - 1][0]) + Math.abs(pts[k][1] - pts[k - 1][1]);
          paths.push({ pts, len, pulse: R(), sp: rnd(0.08, 0.2) });
        }
        S = { paths };
      },
      update(dt) { for (const p of S.paths) p.pulse = (p.pulse + p.sp * dt) % 1.3; },
      draw() {
        const pos = (p, d) => { for (let k = 1; k < p.pts.length; k++) { const [ax, ay] = p.pts[k - 1], [bx, by] = p.pts[k], L = Math.abs(bx - ax) + Math.abs(by - ay); if (d <= L) return [ax + Math.sign(bx - ax) * d, ay + Math.sign(by - ay) * d]; d -= L; } return p.pts[p.pts.length - 1]; };
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (const p of S.paths) {
          g.globalAlpha = 0.28; g.strokeStyle = colors.b; g.lineWidth = 2.5; g.beginPath(); g.moveTo(p.pts[0][0], p.pts[0][1]); for (const [x, y] of p.pts.slice(1)) g.lineTo(x, y); g.stroke();
          for (const [x, y] of [p.pts[0], p.pts[p.pts.length - 1]]) { g.globalAlpha = 0.45; g.fillStyle = colors.b; g.beginPath(); g.arc(x, y, 4.5, 0, 6.283); g.fill(); g.globalAlpha = 0.6; g.fillStyle = '#041912'; g.beginPath(); g.arc(x, y, 1.8, 0, 6.283); g.fill(); }
          if (p.pulse <= 1) { const [x, y] = pos(p, p.pulse * p.len); glowDot(x, y, 14, colors.a, 0.55); g.globalAlpha = 1; g.fillStyle = '#eafff3'; g.fillRect(x - 1.5, y - 1.5, 3, 3); }
        }
      },
    },
    // Gems: crystal clusters grow up from the floor of a cave, glints run over them, dust floats
    gems: {
      init() {
        const cl = [];
        for (let k = 0; k < 7; k++) { const cx = (k + 0.5) / 7 * w + rnd(-30, 30), hh = rnd(0.12, 0.3) * h; for (let j = 0; j < 4; j++) cl.push({ x: cx + rnd(-40, 40), h: hh * rnd(0.45, 1), w: rnd(12, 26), lean: rnd(-0.35, 0.35), c: R() < 0.5 }); }
        S = { cl, dust: Array.from({ length: Math.round(40 * amount()) }, () => ({ x: R() * w, y: R() * h, v: rnd(4, 12), ph: R() * 6.28 })) };
      },
      update(dt) { for (const d of S.dust) { d.y -= d.v * dt; d.x += Math.sin(t * 0.5 + d.ph) * 5 * dt; if (d.y < -4) { d.y = h + 4; d.x = R() * w; } } },
      draw() {
        for (const c of S.cl) {
          g.save(); g.translate(c.x, h + 4); g.rotate(c.lean);
          const col = c.c ? colors.a : colors.b;
          g.globalAlpha = 0.28; g.fillStyle = col; g.beginPath(); g.moveTo(-c.w / 2, 0); g.lineTo(-c.w / 2, -c.h * 0.8); g.lineTo(0, -c.h); g.lineTo(c.w / 2, -c.h * 0.8); g.lineTo(c.w / 2, 0); g.closePath(); g.fill();
          g.globalAlpha = 0.18; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-c.w / 2, 0); g.lineTo(-c.w / 2, -c.h * 0.8); g.lineTo(0, -c.h); g.lineTo(0, 0); g.closePath(); g.fill();
          // a glint running up the edge
          const k = (t * 0.25 + c.x * 0.003) % 1.6;
          if (k < 1) { g.globalAlpha = 0.6 * Math.sin(k * Math.PI); g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -c.h * k); g.lineTo(0, -c.h * Math.min(1, k + 0.15)); g.stroke(); }
          g.restore();
        }
        for (const d of S.dust) { g.globalAlpha = 0.35 + 0.3 * Math.sin(t * 2 + d.ph); g.fillStyle = colors.b; g.fillRect(d.x, d.y, 1.6, 1.6); }
      },
    },
    // Gears: a drafting table: outlined gears turning together, with measuring lines
    gears: {
      init() {
        const m = Math.min(w, h), list = [];
        const add = (x, y, r, dir, teeth) => list.push({ x, y, r, dir, teeth, a: 0 });
        add(w * 0.16, h * 0.72, m * 0.13, 1, 14); add(w * 0.16 + m * 0.24, h * 0.72 - m * 0.06, m * 0.09, -14 / 10, 10); add(w * 0.86, h * 0.26, m * 0.15, 1, 16); add(w * 0.86 - m * 0.26, h * 0.26 + m * 0.08, m * 0.1, -16 / 11, 11);
        S = { list };
      },
      update(dt) { for (const ge of S.list) ge.a += ge.dir * dt * 0.25; },
      draw() {
        g.strokeStyle = colors.a; g.lineWidth = 1.4;
        for (const ge of S.list) {
          g.save(); g.translate(ge.x, ge.y); g.rotate(ge.a); g.globalAlpha = 0.32;
          g.beginPath();
          for (let i = 0; i < ge.teeth * 2; i++) { const a0 = (i / (ge.teeth * 2)) * 6.283, a1 = ((i + 1) / (ge.teeth * 2)) * 6.283, rr = i % 2 ? ge.r * 0.86 : ge.r; g.arc(0, 0, rr, a0, a1); }
          g.closePath(); g.stroke();
          g.beginPath(); g.arc(0, 0, ge.r * 0.5, 0, 6.283); g.stroke(); g.beginPath(); g.arc(0, 0, ge.r * 0.14, 0, 6.283); g.stroke();
          for (let k = 0; k < 4; k++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(ge.r * 0.14, 0); g.lineTo(ge.r * 0.5, 0); g.stroke(); }
          g.restore();
          // a dimension line under each gear
          g.globalAlpha = 0.25; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(ge.x - ge.r, ge.y + ge.r + 14); g.lineTo(ge.x + ge.r, ge.y + ge.r + 14); g.stroke(); g.setLineDash([]);
          g.beginPath(); g.moveTo(ge.x - ge.r, ge.y + ge.r + 8); g.lineTo(ge.x - ge.r, ge.y + ge.r + 20); g.moveTo(ge.x + ge.r, ge.y + ge.r + 8); g.lineTo(ge.x + ge.r, ge.y + ge.r + 20); g.stroke();
        }
        // a pencil line slowly drawing a circle in the middle
        const k = (t * 0.08) % 1.2;
        g.globalAlpha = 0.2; g.beginPath(); g.arc(w / 2, h / 2, Math.min(w, h) * 0.32, -Math.PI / 2, -Math.PI / 2 + Math.min(1, k) * 6.283); g.stroke();
      },
    },
    // Vines: vines hang from the canopy and sway; motes drift in shafts of sunlight
    vines: {
      init() {
        const n = Math.round(5 * amount()) + 3;
        S = { vines: Array.from({ length: n }, (_, i) => ({ x: (i + rnd(0.2, 0.8)) / n * w, len: rnd(0.3, 0.7) * h, ph: R() * 6.28, lean: rnd(-30, 30) })), motes: Array.from({ length: Math.round(36 * amount()) }, () => ({ x: R() * w, y: R() * h, v: rnd(3, 9), ph: R() * 6.28 })) };
      },
      update(dt) { for (const m of S.motes) { m.y += m.v * dt; m.x += Math.sin(t * 0.6 + m.ph) * 6 * dt; if (m.y > h + 4) { m.y = -4; m.x = R() * w; } } },
      draw() {
        // light shafts from the top left
        for (let i = 0; i < 3; i++) { g.globalAlpha = 0.06 + 0.02 * Math.sin(t * 0.4 + i); g.fillStyle = colors.a; g.beginPath(); const x = w * (0.15 + i * 0.22); g.moveTo(x, 0); g.lineTo(x + w * 0.08, 0); g.lineTo(x + w * 0.3, h); g.lineTo(x + w * 0.16, h); g.closePath(); g.fill(); }
        for (const v of S.vines) {
          const sw = Math.sin(t * 0.7 + v.ph) * 18 + v.lean, ex = v.x + sw, ey = v.len;
          g.globalAlpha = 0.75; g.strokeStyle = '#5f8f3a'; g.lineWidth = 4; g.beginPath(); g.moveTo(v.x, -4); g.quadraticCurveTo(v.x + sw * 0.3, ey * 0.5, ex, ey); g.stroke();
          for (let k = 1; k <= 9; k++) {
            const u = k / 10, x = (1 - u) * (1 - u) * v.x + 2 * (1 - u) * u * (v.x + sw * 0.3) + u * u * ex, y = 2 * (1 - u) * u * (ey * 0.5) + u * u * ey;
            g.save(); g.translate(x, y); g.rotate((k % 2 ? 0.7 : -0.7) + Math.sin(t + k) * 0.12); g.globalAlpha = 0.85; g.fillStyle = k % 3 ? colors.b : '#4f9a34';
            g.beginPath(); g.ellipse(k % 2 ? 10 : -10, 0, 11, 4.5, 0, 0, 6.283); g.fill(); g.globalAlpha = 0.35; g.strokeStyle = '#1d3a14'; g.lineWidth = 1; g.beginPath(); g.moveTo(k % 2 ? 1 : -1, 0); g.lineTo(k % 2 ? 19 : -19, 0); g.stroke(); g.restore();
          }
        }
        for (const m of S.motes) { g.globalAlpha = 0.4 + 0.3 * Math.sin(t * 1.5 + m.ph); g.fillStyle = colors.a; g.beginPath(); g.arc(m.x, m.y, 1.3, 0, 6.283); g.fill(); }
      },
    },
    // Steam: soft curls of steam rise; warm lights glow out of focus behind
    steam: {
      init() { S = { lights: Array.from({ length: Math.round(12 * amount()) + 3 }, () => ({ x: R() * w, y: rnd(0.05, 0.55) * h, r: rnd(20, 60), ph: R() * 6.28 })), wisps: [0.22, 0.52, 0.8].map((k) => ({ x: w * (k + rnd(-0.05, 0.05)), ph: R() * 6.28, sp: rnd(0.35, 0.6), top: rnd(0.15, 0.35) })) }; },
      update() {},
      draw() {
        for (const l of S.lights) glowDot(l.x, l.y, l.r, l.ph > 3 ? colors.b : '#ffd79a', 0.14 + 0.06 * Math.sin(t * 0.7 + l.ph));
        g.lineCap = 'round'; g.strokeStyle = colors.a;
        // each wisp: one smooth stroke in three soft layers, curling more as it rises, fading in at the bottom and out at the
        // top (a vertical gradient), softened with a blur
        const rgba = (hex, al) => { let x = hex.replace('#', ''); if (x.length === 3) x = x.split('').map((c) => c + c).join(''); const n = parseInt(x.slice(0, 6), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + al + ')'; };
        const col = /^#[0-9a-f]{3,6}$/i.test(colors.a) ? colors.a : '#ffffff';
        g.filter = 'blur(5px)';
        for (const wi of S.wisps) {
          const top = h * wi.top, span = h - top, px = (y) => { const u = (h - y) / span; return wi.x + Math.sin(y * 0.01 + t * wi.sp + wi.ph) * (6 + u * 60) + Math.sin(y * 0.023 - t * wi.sp * 0.7) * u * 18; };
          const gr = g.createLinearGradient(0, h, 0, top);
          gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(0.18, rgba(col, 0.5)); gr.addColorStop(0.6, rgba(col, 0.22)); gr.addColorStop(1, rgba(col, 0));
          g.strokeStyle = gr;
          for (const [lw, al] of [[34, 0.18], [16, 0.3], [6, 0.45]]) {
            g.globalAlpha = al; g.lineWidth = lw; g.beginPath(); g.moveTo(px(h), h);
            for (let y = h - 8; y > top; y -= 8) g.lineTo(px(y), y);
            g.stroke();
          }
        }
        g.filter = 'none';
      },
    },

    // ---- K4-K: seven more ----
    // Wisps: pale ghost lights drift and fade; a lantern sways in the corner
    wisps: {
      init() { S = { w: Array.from({ length: Math.round(14 * amount()) + 3 }, () => ({ x: R() * w, y: R() * h, vx: rnd(-12, 12), vy: rnd(-10, -3), ph: R() * 6.28, r: rnd(10, 26) })) }; },
      update(dt) { for (const p of S.w) { p.x += (p.vx + Math.sin(t * 0.7 + p.ph) * 10) * dt; p.y += p.vy * dt; if (p.y < -40) { p.y = h + 30; p.x = R() * w; } if (p.x < -40) p.x = w + 30; if (p.x > w + 40) p.x = -30; } },
      draw() {
        for (const p of S.w) { const a = 0.18 + 0.14 * Math.sin(t * 1.3 + p.ph); glowDot(p.x, p.y, p.r * 2.4, colors.a, a * 0.6); glowDot(p.x, p.y + p.r, p.r, colors.b, a * 0.5); }
        const lx = w * 0.88, ly = h * 0.12, sw = Math.sin(t * 0.9) * 0.08;
        g.save(); g.translate(lx, ly - 60); g.rotate(sw); g.globalAlpha = 0.6; g.strokeStyle = colors.b; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 50); g.stroke();
        g.fillStyle = '#1a1424'; g.fillRect(-10, 50, 20, 26); glowDot(0, 63, 46, colors.a, 0.35 + 0.1 * Math.sin(t * 6)); g.restore();
      },
    },
    // Fish: little fish swim across in loose schools; coral sways along the bottom
    fish: {
      init() { S = { f: Array.from({ length: Math.round(26 * amount()) + 4 }, () => ({ x: R() * w, y: rnd(0.1, 0.8) * h, v: rnd(30, 70) * (R() < 0.5 ? -1 : 1), s: rnd(5, 11), ph: R() * 6.28, c: R() < 0.5 })), bub: Array.from({ length: Math.round(20 * amount()) }, () => ({ x: R() * w, y: R() * h, v: rnd(14, 34), r: rnd(1.5, 4) })) }; },
      update(dt) { for (const f of S.f) { f.x += f.v * dt; f.y += Math.sin(t * 2 + f.ph) * 8 * dt; if (f.v > 0 && f.x > w + 30) f.x = -30; if (f.v < 0 && f.x < -30) f.x = w + 30; } for (const b of S.bub) { b.y -= b.v * dt; if (b.y < -10) { b.y = h + 10; b.x = R() * w; } } },
      draw() {
        for (const b of S.bub) { g.globalAlpha = 0.35; g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 6.283); g.stroke(); }
        for (const f of S.f) { const d = f.v > 0 ? 1 : -1, wag = Math.sin(t * 9 + f.ph) * 0.4; g.save(); g.translate(f.x, f.y); g.scale(d, 1); g.globalAlpha = 0.8; g.fillStyle = f.c ? colors.b : '#ff8a6a';
          g.beginPath(); g.ellipse(0, 0, f.s * 1.6, f.s * 0.8, 0, 0, 6.283); g.fill(); g.beginPath(); g.moveTo(-f.s * 1.4, 0); g.lineTo(-f.s * 2.5, -f.s * (0.7 + wag)); g.lineTo(-f.s * 2.5, f.s * (0.7 - wag)); g.closePath(); g.fill();
          g.fillStyle = '#0d3c45'; g.beginPath(); g.arc(f.s * 0.9, -f.s * 0.15, f.s * 0.18, 0, 6.283); g.fill(); g.restore(); }
        // coral along the bottom
        for (let i = 0; i < 9; i++) { const x = (i + 0.5) * w / 9, hh = 50 + (i * 37) % 60, sw = Math.sin(t * 0.8 + i) * 8; g.globalAlpha = 0.55; g.strokeStyle = i % 2 ? '#ff7a59' : colors.b; g.lineCap = 'round'; g.lineWidth = 7;
          g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + sw, h - hh * 0.6, x + sw * 1.4, h - hh); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(x + sw * 0.5, h - hh * 0.45); g.quadraticCurveTo(x + 18 + sw, h - hh * 0.7, x + 22 + sw * 1.2, h - hh * 0.9); g.stroke(); }
        g.lineCap = 'butt';
      },
    },
    // Pages: loose pages turn as they float through shafts of dusty light
    pages: {
      init() { S = { p: Array.from({ length: Math.round(12 * amount()) + 3 }, () => ({ x: R() * w, y: R() * h, vx: rnd(8, 22), vy: rnd(4, 14), r: R() * 6.28, vr: rnd(-0.6, 0.6), s: rnd(16, 30) })), dust: Array.from({ length: Math.round(50 * amount()) }, () => ({ x: R() * w, y: R() * h, ph: R() * 6.28 })) }; },
      update(dt) { for (const p of S.p) { p.x += p.vx * dt; p.y += (p.vy + Math.sin(t + p.r) * 6) * dt; p.r += p.vr * dt; if (p.x > w + 40 || p.y > h + 40) { p.x = -30; p.y = R() * h * 0.7; } } },
      draw() {
        for (const k of [0.2, 0.55]) { const gr = g.createLinearGradient(w * k, 0, w * (k + 0.25), h); gr.addColorStop(0, 'rgba(255,240,200,.10)'); gr.addColorStop(1, 'rgba(255,240,200,0)'); g.globalAlpha = 1; g.fillStyle = gr; g.beginPath(); g.moveTo(w * k, 0); g.lineTo(w * (k + 0.12), 0); g.lineTo(w * (k + 0.4), h); g.lineTo(w * (k + 0.22), h); g.closePath(); g.fill(); }
        for (const d of S.dust) { g.globalAlpha = 0.3 + 0.3 * Math.sin(t * 1.2 + d.ph); g.fillStyle = colors.b; g.fillRect(d.x + Math.sin(t * 0.3 + d.ph) * 10, d.y + Math.cos(t * 0.25 + d.ph) * 8, 2, 2); }
        for (const p of S.p) { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(Math.cos(t * 0.8 + p.r), 1); g.globalAlpha = 0.6; g.fillStyle = colors.a; g.fillRect(-p.s / 2, -p.s * 0.65, p.s, p.s * 1.3);
          g.globalAlpha = 0.35; g.fillStyle = '#6a5a3a'; for (let i = 0; i < 5; i++) g.fillRect(-p.s * 0.35, -p.s * 0.45 + i * p.s * 0.22, p.s * (i % 2 ? 0.55 : 0.7), 1.5); g.restore(); }
      },
    },
    // Lightning: rain streaks, heavy clouds rolling, and now and then a flash with a bolt
    lightning: {
      init() { S = { drops: Array.from({ length: Math.round(120 * amount()) + 10 }, () => ({ x: R() * w, y: R() * h, v: rnd(500, 800), l: rnd(10, 22) })), clouds: Array.from({ length: 6 }, (_, i) => ({ x: (i / 6) * w * 1.3, y: rnd(0.02, 0.18) * h, r: rnd(60, 120), v: rnd(6, 14) })), flash: 0, next: rnd(3, 7), bolt: null }; },
      update(dt) {
        for (const d of S.drops) { d.y += d.v * dt; d.x -= d.v * 0.15 * dt; if (d.y > h) { d.y = -20; d.x = R() * w * 1.2; } }
        for (const c of S.clouds) { c.x += c.v * dt; if (c.x > w + c.r * 2) c.x = -c.r * 2; }
        S.flash = Math.max(0, S.flash - dt * 2.5); S.next -= dt;
        if (S.next <= 0 && amount() > 0) { S.next = rnd(4, 9); S.flash = 1; const pts = [[rnd(0.15, 0.85) * w, 0]]; while (pts[pts.length - 1][1] < h * 0.6) { const [x, y] = pts[pts.length - 1]; pts.push([x + rnd(-40, 40), y + rnd(30, 60)]); } S.bolt = pts; }
      },
      draw() {
        for (const c of S.clouds) for (let k = 0; k < 4; k++) { g.globalAlpha = 0.28; g.fillStyle = '#1c232d'; g.beginPath(); g.ellipse(c.x + k * c.r * 0.5, c.y + (k % 2) * 14, c.r * 0.7, c.r * 0.38, 0, 0, 6.283); g.fill(); }
        g.strokeStyle = colors.a; g.lineWidth = 1; g.globalAlpha = 0.35; g.beginPath(); for (const d of S.drops) { g.moveTo(d.x, d.y); g.lineTo(d.x - d.l * 0.15, d.y + d.l); } g.stroke();
        if (S.flash > 0) { g.globalAlpha = S.flash * 0.25; g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
          if (S.bolt && S.flash > 0.5) { g.globalAlpha = S.flash; g.strokeStyle = colors.b; g.lineWidth = 3; g.beginPath(); S.bolt.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); } }
      },
    },
    // Clouds: puffy clouds at a few depths sail by; small birds flap past now and then
    clouds: {
      init() { S = { c: Array.from({ length: Math.round(10 * amount()) + 4 }, () => ({ x: R() * w, y: rnd(0.05, 0.85) * h, s: rnd(0.5, 1.4), v: 0 })), birds: [] }; for (const c of S.c) c.v = 8 + c.s * 14; S.c.sort((a, b) => a.s - b.s); },
      update(dt) { for (const c of S.c) { c.x += c.v * dt; if (c.x > w + 160 * c.s) c.x = -160 * c.s; }
        if (R() < dt * 0.25 * amount()) { const y = rnd(0.1, 0.5) * h; for (let i = 0; i < 4; i++) S.birds.push({ x: -20 - i * 22, y: y + (i % 2) * 12, ph: R() * 6.28 }); }
        for (const b of S.birds) b.x += 60 * dt; S.birds = S.birds.filter((b) => b.x < w + 30); },
      draw() {
        for (const c of S.c) { g.globalAlpha = 0.35 + c.s * 0.35; g.fillStyle = colors.a; for (const [ox, oy, r] of [[0, 0, 40], [38, -12, 34], [72, 2, 30], [30, 14, 36]]) { g.beginPath(); g.arc(c.x + ox * c.s, c.y + oy * c.s, r * c.s, 0, 6.283); g.fill(); } }
        g.globalAlpha = 0.6; g.strokeStyle = colors.b; g.lineWidth = 1.5;
        for (const b of S.birds) { const f = Math.sin(t * 10 + b.ph) * 4; g.beginPath(); g.moveTo(b.x - 6, b.y - f); g.quadraticCurveTo(b.x - 2, b.y - 2, b.x, b.y); g.quadraticCurveTo(b.x + 2, b.y - 2, b.x + 6, b.y - f); g.stroke(); }
      },
    },
    // Wheat: rows of wheat sway in waves of wind; seeds and a butterfly drift over
    wheat: {
      init() { S = { seeds: Array.from({ length: Math.round(30 * amount()) }, () => ({ x: R() * w, y: rnd(0.2, 0.7) * h, v: rnd(10, 30), ph: R() * 6.28 })) }; },
      update(dt) { for (const s of S.seeds) { s.x += s.v * dt; s.y += Math.sin(t + s.ph) * 6 * dt; if (s.x > w + 10) { s.x = -10; s.y = rnd(0.2, 0.7) * h; } } },
      draw() {
        for (const s of S.seeds) { g.globalAlpha = 0.5; g.fillStyle = colors.a; g.beginPath(); g.ellipse(s.x, s.y, 2.5, 1.2, Math.sin(t + s.ph), 0, 6.283); g.fill(); }
        for (let row = 0; row < 3; row++) {
          const base = h * (0.78 + row * 0.08), hh = 70 + row * 26, gap = 9 - row * 2;
          g.globalAlpha = 0.35 + row * 0.2; g.strokeStyle = row === 2 ? colors.b : colors.a; g.lineWidth = 2 + row * 0.6;
          g.beginPath();
          for (let x = -10; x < w + 10; x += gap) { const sw = Math.sin(x * 0.012 - t * 1.6 + row) * (10 + row * 4); g.moveTo(x, base + 20); g.quadraticCurveTo(x + sw * 0.4, base - hh * 0.5, x + sw, base - hh * (0.8 + ((x * 7) % 13) / 60)); }
          g.stroke();
        }
        const bx = (t * 40) % (w + 80) - 40, by = h * 0.45 + Math.sin(t * 1.7) * 40, fl = Math.abs(Math.sin(t * 12));
        g.globalAlpha = 0.8; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(bx - 4, by, 5 * fl + 1, 4, 0, 0, 6.283); g.ellipse(bx + 4, by, 5 * fl + 1, 4, 0, 0, 6.283); g.fill();
      },
    },
    // Lanterns: paper lanterns rise slowly into the night, glowing and swaying
    lanterns: {
      init() { S = { l: Array.from({ length: Math.round(18 * amount()) + 4 }, () => ({ x: R() * w, y: rnd(0.1, 1.1) * h, v: rnd(10, 26), s: rnd(0.5, 1.2), ph: R() * 6.28 })) }; S.l.sort((a, b) => a.s - b.s); },
      update(dt) { for (const l of S.l) { l.y -= l.v * l.s * dt; l.x += Math.sin(t * 0.5 + l.ph) * 8 * dt; if (l.y < -40) { l.y = h + 40; l.x = R() * w; } } },
      draw() {
        for (const l of S.l) { const fl = 0.85 + 0.15 * Math.sin(t * 7 + l.ph), s = l.s;
          glowDot(l.x, l.y, 34 * s, colors.a, 0.3 * fl);
          g.globalAlpha = 0.9; g.fillStyle = colors.b; g.beginPath(); g.moveTo(l.x - 9 * s, l.y - 12 * s); g.lineTo(l.x + 9 * s, l.y - 12 * s); g.lineTo(l.x + 7 * s, l.y + 12 * s); g.lineTo(l.x - 7 * s, l.y + 12 * s); g.closePath(); g.fill();
          g.globalAlpha = 0.85 * fl; g.fillStyle = '#ffd27a'; g.fillRect(l.x - 4 * s, l.y - 6 * s, 8 * s, 16 * s); }
      },
    },

    // ---- K4-V: six that only come from loot boxes ----
    // Paper boats: folded boats drift across slow ripples
    boats: {
      init() { S = { b: Array.from({ length: Math.round(7 * amount()) + 2 }, () => ({ x: R() * w, y: rnd(0.25, 0.9) * h, v: rnd(10, 26), s: rnd(14, 26), ph: R() * 6.28 })), rip: Array.from({ length: Math.round(10 * amount()) + 2 }, () => ({ x: R() * w, y: rnd(0.2, 0.95) * h, r: R() * 60, v: rnd(10, 22) })) }; },
      update(dt) { for (const b of S.b) { b.x += b.v * dt; if (b.x > w + 50) { b.x = -50; b.y = rnd(0.25, 0.9) * h; } } for (const r of S.rip) { r.r += r.v * dt; if (r.r > 70) { r.r = 0; r.x = R() * w; r.y = rnd(0.2, 0.95) * h; } } },
      draw() {
        g.lineWidth = 1.5;
        for (const r of S.rip) { g.globalAlpha = 0.35 * (1 - r.r / 70); g.strokeStyle = colors.a; g.beginPath(); g.ellipse(r.x, r.y, r.r + 1, (r.r + 1) * 0.35, 0, 0, 6.283); g.stroke(); }
        for (const b of S.b) { const bob = Math.sin(t * 1.6 + b.ph) * 3, tilt = Math.sin(t * 1.1 + b.ph) * 0.08, s = b.s;
          g.save(); g.translate(b.x, b.y + bob); g.rotate(tilt); g.globalAlpha = 0.85;
          g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.lineTo(s * 0.6, s * 0.45); g.lineTo(-s * 0.6, s * 0.45); g.closePath(); g.fill();
          g.fillStyle = colors.b; g.beginPath(); g.moveTo(0, -s * 0.95); g.lineTo(s * 0.55, 0); g.lineTo(-s * 0.55, 0); g.closePath(); g.fill();
          g.globalAlpha = 0.22; g.fillStyle = '#000000'; g.beginPath(); g.moveTo(0, -s * 0.95); g.lineTo(0, 0); g.lineTo(-s * 0.55, 0); g.closePath(); g.fill();
          g.restore(); }
      },
    },
    // Blocks: toy blocks tumble down, bounce once or twice on the floor, and more come
    blocks: {
      init() { const C = ['#ff4b3e', '#ffd23d', '#3aa0ff', '#3fcf6a', '#ff8ad1', '#ffffff']; S = { C, b: Array.from({ length: Math.round(16 * amount()) + 3 }, () => ({ x: R() * w, y: R() * h, vy: rnd(30, 80), vr: rnd(-1.2, 1.2), r: R() * 6.28, s: rnd(16, 34), c: C[Math.floor(R() * C.length)] })) }; },
      update(dt) { for (const b of S.b) { b.vy += 60 * dt; b.y += b.vy * dt; b.r += b.vr * dt; if (b.y > h - b.s * 0.5) { if (b.vy > 60) { b.y = h - b.s * 0.5; b.vy *= -0.45; b.vr *= 0.6; } else { b.y = -40; b.x = R() * w; b.vy = rnd(30, 80); b.vr = rnd(-1.2, 1.2); b.c = S.C[Math.floor(R() * S.C.length)]; } } } },
      draw() { for (const b of S.b) { g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.globalAlpha = 0.72; g.fillStyle = b.c; g.fillRect(-b.s / 2, -b.s / 2, b.s, b.s); g.globalAlpha = 0.4; g.fillStyle = '#ffffff'; g.fillRect(-b.s / 2, -b.s / 2, b.s, b.s * 0.22); g.globalAlpha = 0.28; g.fillStyle = '#000000'; g.fillRect(-b.s / 2, b.s * 0.28, b.s, b.s * 0.22); g.restore(); } },
    },
    // Mosaic: a wall of coloured panes set in dark lead; light moves slowly behind them
    mosaic: {
      init() { const C = ['#d83a5a', '#3ad1c8', '#f2b53a', '#5a6cff', '#8a4be0', '#3fbf6a'], s = Math.max(46, Math.min(w, h) / 9); S = { s, p: [] }; for (let y = -1; y * s * 0.5 < h + s; y++) for (let x = -1; x * s < w + s; x++) S.p.push({ x: x * s + (y % 2 ? s / 2 : 0), y: y * s * 0.5, c: C[Math.floor(R() * C.length)], ph: R() * 6.28 }); },
      update() {},
      draw() {
        const s = S.s; g.lineWidth = 2; g.strokeStyle = '#08060c';
        for (const p of S.p) { const lit = 0.5 + 0.5 * Math.sin(t * 0.6 + p.x * 0.006 + p.y * 0.004 + p.ph * 0.3); g.globalAlpha = 0.06 + 0.22 * lit * lit; g.fillStyle = p.c;
          g.beginPath(); g.moveTo(p.x, p.y - s * 0.5); g.lineTo(p.x + s * 0.5, p.y); g.lineTo(p.x, p.y + s * 0.5); g.lineTo(p.x - s * 0.5, p.y); g.closePath(); g.fill(); g.globalAlpha = 0.4; g.stroke(); }
      },
    },
    // Gold: coins turn as they fall, sparks rise, and the hoard glows from below
    coins: {
      init() { S = { c: Array.from({ length: Math.round(22 * amount()) + 4 }, () => ({ x: R() * w, y: R() * h, v: rnd(26, 60), s: rnd(6, 12), ph: R() * 6.28, sp: rnd(2, 5) })), e: Array.from({ length: Math.round(40 * amount()) }, () => ({ x: R() * w, y: R() * h, v: rnd(14, 40), ph: R() * 6.28 })) }; },
      update(dt) { for (const c of S.c) { c.y += c.v * dt; if (c.y > h + 20) { c.y = -20; c.x = R() * w; } } for (const e of S.e) { e.y -= e.v * dt; if (e.y < -10) { e.y = h + 10; e.x = R() * w; } } },
      draw() {
        glowDot(w * 0.5, h * 1.05, Math.max(w, h) * 0.5, colors.b, 0.22);
        for (const e of S.e) { g.globalAlpha = 0.35 + 0.35 * Math.sin(t * 3 + e.ph); g.fillStyle = colors.b; g.fillRect(e.x + Math.sin(t + e.ph) * 12, e.y, 2, 2); }
        for (const c of S.c) { const k = Math.abs(Math.cos(t * c.sp + c.ph)); g.globalAlpha = 0.78; g.fillStyle = colors.a; g.beginPath(); g.ellipse(c.x, c.y, c.s * Math.max(0.12, k), c.s, 0, 0, 6.283); g.fill();
          g.globalAlpha = 0.5 * k; g.fillStyle = '#fff6c8'; g.beginPath(); g.ellipse(c.x - c.s * 0.25 * k, c.y - c.s * 0.3, c.s * 0.25 * k + 0.1, c.s * 0.3, 0, 0, 6.283); g.fill(); }
      },
    },
    // Spectrum: beams of light turn slowly and fan out into every colour
    spectrum: {
      init() { S = { f: Array.from({ length: Math.round(3 * amount()) + 2 }, (_, i) => ({ x: rnd(0.1, 0.9) * w, y: rnd(0.1, 0.9) * h, a: R() * 6.28, v: rnd(0.03, 0.09) * (i % 2 ? -1 : 1), L: Math.max(w, h) * rnd(0.6, 1.1), sp: rnd(0.25, 0.5) })), d: Array.from({ length: Math.round(40 * amount()) }, () => ({ x: R() * w, y: R() * h, ph: R() * 6.28, hue: R() * 360 })) }; },
      update(dt) { for (const f of S.f) f.a += f.v * dt; },
      draw() {
        for (const f of S.f) for (let i = 0; i < 7; i++) { const a0 = f.a + (i / 7) * f.sp, a1 = f.a + ((i + 1) / 7) * f.sp; g.globalAlpha = 0.1 + 0.05 * Math.sin(t * 0.8 + i + f.x); g.fillStyle = 'hsl(' + Math.round((i * 51 + t * 12) % 360) + ', 95%, 60%)';
          g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x + Math.cos(a0) * f.L, f.y + Math.sin(a0) * f.L); g.lineTo(f.x + Math.cos(a1) * f.L, f.y + Math.sin(a1) * f.L); g.closePath(); g.fill(); }
        for (const d of S.d) { g.globalAlpha = 0.25 + 0.35 * Math.sin(t * 1.5 + d.ph); g.fillStyle = 'hsl(' + Math.round((d.hue + t * 30) % 360) + ', 95%, 62%)'; g.fillRect(d.x, d.y, 3, 3); }
      },
    },
    // Rifts: two holes in the dark, and slow spirals of light falling into them
    rifts: {
      init() { const C = [{ x: w * 0.28, y: h * 0.38 }, { x: w * 0.74, y: h * 0.66 }], far = Math.min(w, h); S = { C, far, p: Array.from({ length: Math.round(150 * amount()) + 20 }, (_, i) => ({ c: i % 2, a: R() * 6.28, r: rnd(20, far * 0.45), v: rnd(0.25, 0.7), s: rnd(1, 2.6), w: R() < 0.3 })) }; },
      update(dt) { for (const p of S.p) { p.a += ((p.v * 130) / Math.max(30, p.r)) * dt; p.r -= (8 + 700 / Math.max(20, p.r)) * dt; if (p.r < 16) { p.r = S.far * rnd(0.3, 0.5); p.a = R() * 6.28; } } },
      draw() {
        for (const c of S.C) { glowDot(c.x, c.y, S.far * 0.3, colors.a, 0.18); g.globalAlpha = 0.95; g.fillStyle = '#000000'; g.beginPath(); g.arc(c.x, c.y, 18 + Math.sin(t * 0.7 + c.x) * 2, 0, 6.283); g.fill(); g.globalAlpha = 0.55; g.strokeStyle = colors.a; g.lineWidth = 2; g.stroke(); }
        for (const p of S.p) { const c = S.C[p.c], k = Math.min(1, p.r / (S.far * 0.25)); g.globalAlpha = 0.15 + 0.6 * (1 - k * 0.6); g.fillStyle = p.w ? colors.b : colors.a; g.fillRect(c.x + Math.cos(p.a) * p.r, c.y + Math.sin(p.a) * p.r * 0.62, p.s, p.s); }
      },
    },
    // ---- K6-B: fifteen more ----
    // Kites: kites on long strings over soft hills
    kites: {
      init() { const n = Math.round(6 * amount()) + 3; S = { k: Array.from({ length: n }, (_, i) => ({ x: (i + 0.5 + rnd(-0.25, 0.25)) / n * w, y: rnd(0.14, 0.52) * h, s: rnd(0.8, 1.4) * Math.min(26, h * 0.07), ph: R() * 6.28, c: i % 4, gx: (i + 0.5 + rnd(-1, 0.4)) / n * w })), c: Array.from({ length: 5 }, () => ({ x: R() * w, y: rnd(0.05, 0.55) * h, s: rnd(0.6, 1.3) * Math.min(60, h * 0.13), v: rnd(5, 12) })) }; },
      update(dt) { for (const c of S.c) { c.x += c.v * dt; if (c.x > w + c.s * 3) c.x = -c.s * 3; } },
      draw() {
        g.fillStyle = '#ffffff';
        for (const c of S.c) { g.globalAlpha = 0.4; g.beginPath(); for (const [dx, dy, r] of [[-1, 0.15, 0.5], [-0.35, -0.12, 0.7], [0.4, -0.02, 0.62], [1, 0.18, 0.45]]) { g.moveTo(c.x + dx * c.s + r * c.s, c.y + dy * c.s); g.arc(c.x + dx * c.s, c.y + dy * c.s, r * c.s, 0, 6.283); } g.fill(); }
        for (let i = 0; i < 3; i++) { g.globalAlpha = 0.5 + i * 0.15; g.fillStyle = ['#8fce86', '#6fb96e', '#55a35c'][i]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, h * (0.83 + i * 0.05) + Math.sin(x / w * (5 + i * 2) + i * 2) * h * 0.03); g.lineTo(w, h); g.closePath(); g.fill(); }
        const col = [colors.a, colors.b, '#ffd23f', '#7a5cff'];
        for (const k of S.k) {
          const x = k.x + Math.sin(t * 0.7 + k.ph) * k.s * 0.9, y = k.y + Math.cos(t * 0.9 + k.ph) * k.s * 0.5, r = Math.sin(t * 0.8 + k.ph) * 0.3, s = k.s;
          g.globalAlpha = 0.35; g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + k.gx) / 2, h * 0.75, k.gx, h * 0.92); g.stroke();
          g.save(); g.translate(x, y); g.rotate(r); g.globalAlpha = 0.95;
          const four = [[0, -1.2, -0.8, 0], [0, -1.2, 0.8, 0], [0, 1.2, -0.8, 0], [0, 1.2, 0.8, 0]];
          four.forEach(([ax, ay, bx, by], i) => { g.fillStyle = col[(k.c + (i === 0 || i === 3 ? 0 : 1)) % 4]; g.beginPath(); g.moveTo(0, 0); g.lineTo(ax * s, ay * s); g.lineTo(bx * s, by * s); g.closePath(); g.fill(); });
          g.strokeStyle = col[k.c]; g.lineWidth = 2; g.beginPath(); g.moveTo(0, s * 1.2); for (let j = 1; j <= 14; j++) g.lineTo(Math.sin(t * 3 + k.ph - j * 0.6) * s * 0.28, s * (1.2 + j * 0.2)); g.stroke();
          for (let j = 4; j <= 14; j += 5) { const bx = Math.sin(t * 3 + k.ph - j * 0.6) * s * 0.28, by = s * (1.2 + j * 0.2); g.fillStyle = col[(k.c + j) % 4]; g.beginPath(); g.moveTo(bx - s * 0.22, by - s * 0.12); g.lineTo(bx + s * 0.22, by + s * 0.12); g.lineTo(bx + s * 0.22, by - s * 0.12); g.lineTo(bx - s * 0.22, by + s * 0.12); g.closePath(); g.fill(); }
          g.restore();
        }
      },
    },
    // Night train: a lit train crosses a viaduct under the moon
    train: {
      init() { S = { x: -w * 0.2, st: Array.from({ length: Math.round(70 * amount()) + 20 }, () => ({ x: R() * w, y: R() * h * 0.6, s: rnd(0.8, 2), ph: R() * 6.28 })), puff: [], pt: 0 }; },
      update(dt) { const u = Math.min(40, h * 0.07); S.x += w * 0.09 * dt + 12 * dt; if (S.x > w + u * 20) S.x = -u * 3; S.pt -= dt; if (S.pt <= 0) { S.pt = 0.16; S.puff.push({ x: S.x + u * 1.1, y: h * 0.66 - u * 1.5, r: u * 0.16, a: 0.5 }); } for (const p of S.puff) { p.y -= 16 * dt; p.x -= 8 * dt; p.r += u * 0.22 * dt; p.a -= 0.16 * dt; } S.puff = S.puff.filter((p) => p.a > 0); },
      draw() {
        const u = Math.min(40, h * 0.07), y = h * 0.66;
        for (const s of S.st) { g.globalAlpha = 0.4 + 0.4 * Math.sin(t * 1.4 + s.ph); g.fillStyle = '#ffffff'; g.fillRect(s.x, s.y, s.s, s.s); }
        glowDot(w * 0.82, h * 0.2, u * 3.4, colors.b, 0.35); g.globalAlpha = 0.95; g.fillStyle = '#f6efd8'; g.beginPath(); g.arc(w * 0.82, h * 0.2, u * 0.95, 0, 6.283); g.fill();
        for (let i = 0; i < 3; i++) { g.globalAlpha = 0.55 + i * 0.15; g.fillStyle = ['#26345f', '#1b274b', '#121b38'][i]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 16; x += 16) g.lineTo(x, h * (0.56 + i * 0.12) - Math.abs(Math.sin(x / w * (4 + i * 3) + i * 1.7)) * h * (0.17 - i * 0.05)); g.lineTo(w, h); g.closePath(); g.fill(); }
        g.globalAlpha = 1; g.fillStyle = '#0b1228'; g.fillRect(0, y, w, u * 0.5); const span = u * 3.2; for (let x = -span * 0.5; x < w + span; x += span) { g.fillRect(x, y, u * 0.6, h - y); g.beginPath(); g.moveTo(x + u * 0.6, y + u * 1.6); g.quadraticCurveTo(x + span * 0.5 + u * 0.3, y - u * 0.2, x + span, y + u * 1.6); g.lineTo(x + span, y + u * 0.3); g.lineTo(x + u * 0.6, y + u * 0.3); g.closePath(); g.fill(); }
        for (const p of S.puff) { g.globalAlpha = p.a; g.fillStyle = '#cfd6ee'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill(); }
        const car = (x, eng) => { g.globalAlpha = 1; g.fillStyle = eng ? '#7a1f2c' : '#2b1d2e'; g.fillRect(x, y - u * 1.15, u * 2.5, u); if (eng) { g.fillRect(x + u * 2.1, y - u * 0.75, u * 0.7, u * 0.6); g.fillRect(x + u * 1.8, y - u * 1.55, u * 0.3, u * 0.5); } g.fillStyle = '#0b1228'; for (const k of [0.45, 1.25, 2.05]) { g.beginPath(); g.arc(x + u * k, y - u * 0.08, u * 0.2, 0, 6.283); g.fill(); } g.fillStyle = colors.a; for (let k = 0; k < (eng ? 1 : 4); k++) g.fillRect(x + u * (0.2 + k * 0.57), y - u * 0.92, u * 0.38, u * 0.38); };
        car(S.x, true); for (let i = 1; i <= 5; i++) car(S.x - i * u * 2.75, false);
        glowDot(S.x + u * 2.8, y - u * 0.5, u * 2.4, colors.a, 0.4); g.globalAlpha = 0.13; g.fillStyle = colors.a; g.beginPath(); g.moveTo(S.x + u * 2.8, y - u * 0.5); g.lineTo(S.x + u * 9, y - u * 1.4); g.lineTo(S.x + u * 9, y); g.closePath(); g.fill();
      },
    },
    // Records: a big record turns, notes float off, the levels dance
    records: {
      init() { S = { n: Array.from({ length: Math.round(16 * amount()) + 5 }, () => ({ x: R() * w, y: R() * h, v: rnd(10, 24), s: rnd(9, 18), ph: R() * 6.28, c: R() < 0.5 })), b: Array.from({ length: 40 }, () => R() * 6.28) }; },
      update(dt) { for (const n of S.n) { n.y -= n.v * dt; n.x += Math.sin(t + n.ph) * 10 * dt; if (n.y < -30) { n.y = h + 20; n.x = R() * w; } } },
      draw() {
        const bw = w / 40; for (let i = 0; i < 40; i++) { const k = 0.25 + 0.75 * Math.abs(Math.sin(t * (1.1 + (i % 7) * 0.22) + S.b[i])), n = Math.ceil(k * 9), u = h * 0.022; for (let j = 0; j < n; j++) { g.globalAlpha = 0.16 + j * 0.035; g.fillStyle = j > 6 ? colors.b : colors.a; g.fillRect(i * bw + 2, h - (j + 1) * u, bw - 4, u - 2); } }
        const disc = (x, y, r, sp) => { g.globalAlpha = 0.92; g.fillStyle = '#120d14'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); g.lineWidth = 1; for (let k = 0.45; k < 0.97; k += 0.07) { g.globalAlpha = 0.16; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(x, y, r * k, 0, 6.283); g.stroke(); }
          g.save(); g.translate(x, y); g.rotate(t * sp); g.globalAlpha = 0.13; g.fillStyle = '#ffffff'; for (const a of [0, Math.PI]) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * 0.96, a, a + 0.42); g.closePath(); g.fill(); } g.globalAlpha = 1; g.fillStyle = colors.a; g.beginPath(); g.arc(0, 0, r * 0.36, 0, 6.283); g.fill(); g.fillStyle = colors.b; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r * 0.36, 0, 2.1); g.closePath(); g.fill(); g.fillStyle = '#fff3dc'; g.fillRect(-r * 0.22, -r * 0.2, r * 0.44, r * 0.06); g.fillStyle = '#120d14'; g.beginPath(); g.arc(0, 0, r * 0.05, 0, 6.283); g.fill(); g.restore(); };
        const m = Math.min(w, h); disc(w * 0.9, h * 0.34, m * 0.3, 0.9); disc(w * 0.06, h * 0.62, m * 0.2, -0.7);
        g.globalAlpha = 0.85; g.strokeStyle = '#d8c8b0'; g.lineWidth = Math.max(2, m * 0.01); g.lineCap = 'round'; g.beginPath(); g.moveTo(w * 0.9 - m * 0.34, h * 0.34 - m * 0.3); g.lineTo(w * 0.9 - m * 0.3, h * 0.34 - m * 0.02); g.lineTo(w * 0.9 - m * 0.2, h * 0.34 + m * 0.06 + Math.sin(t * 2) * m * 0.004); g.stroke();
        for (const n of S.n) { g.globalAlpha = 0.6; g.fillStyle = n.c ? colors.a : colors.b; g.strokeStyle = g.fillStyle; g.lineWidth = 2; const s = n.s; g.save(); g.translate(n.x, n.y); g.rotate(Math.sin(t + n.ph) * 0.25); g.beginPath(); g.ellipse(0, 0, s * 0.36, s * 0.26, -0.4, 0, 6.283); g.fill(); g.beginPath(); g.moveTo(s * 0.32, -s * 0.06); g.lineTo(s * 0.32, -s); g.quadraticCurveTo(s * 0.8, -s * 0.8, s * 0.7, -s * 0.35); g.stroke(); g.restore(); }
      },
    },
    // Koi: koi seen from above, lily pads and rings on the water
    koi: {
      init() { const m = Math.min(w, h); S = { f: Array.from({ length: Math.round(7 * amount()) + 3 }, (_, i) => ({ x: R() * w, y: R() * h, a: R() * 6.28, v: rnd(0.045, 0.085) * m, s: rnd(0.045, 0.075) * m, ph: R() * 6.28, c: i % 3, n: 0 })), l: Array.from({ length: Math.round(8 * amount()) + 4 }, () => ({ x: R() * w, y: R() * h, r: rnd(0.03, 0.065) * m, a: R() * 6.28, f: R() < 0.4, ph: R() * 6.28 })), r: Array.from({ length: 5 }, () => ({ x: R() * w, y: R() * h, k: R() })) }; },
      update(dt) { for (const f of S.f) { f.n += (R() - 0.5) * 2.4 * dt; f.n *= 0.99; f.a += (f.n + Math.sin(t * 0.4 + f.ph) * 0.3) * dt; f.x += Math.cos(f.a) * f.v * dt; f.y += Math.sin(f.a) * f.v * dt; const o = f.s * 3; if (f.x < -o) f.x = w + o; if (f.x > w + o) f.x = -o; if (f.y < -o) f.y = h + o; if (f.y > h + o) f.y = -o; } for (const r of S.r) { r.k += dt * 0.35; if (r.k > 1) { r.k = 0; r.x = R() * w; r.y = R() * h; } } },
      draw() {
        const m = Math.min(w, h);
        for (const r of S.r) { g.globalAlpha = 0.3 * (1 - r.k); g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; for (const k of [1, 0.6]) { g.beginPath(); g.arc(r.x, r.y, r.k * m * 0.1 * k, 0, 6.283); g.stroke(); } }
        for (const f of S.f) {
          const s = f.s, wag = (k) => Math.sin(t * 4.5 + f.ph - k * 2.2) * k * 0.28, body = f.c === 1 ? colors.a : '#fff6ea', spot = f.c === 0 ? colors.a : f.c === 1 ? '#fff6ea' : '#23262e';
          g.save(); g.translate(f.x, f.y); g.globalAlpha = 0.16; g.fillStyle = '#000000'; g.beginPath(); g.ellipse(s * 0.1 + 6, s * 0.1 + 8, s * 1.3, s * 0.42, f.a, 0, 6.283); g.fill(); g.rotate(f.a); g.globalAlpha = 0.92; g.fillStyle = body;
          g.globalAlpha = 0.7; for (const q of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.35, q * s * 0.45, s * 0.36, s * 0.15, q * (0.9 + Math.sin(t * 3 + f.ph) * 0.2), 0, 6.283); g.fill(); }
          const ty = wag(1) * s; g.beginPath(); g.moveTo(-s * 1.15, ty * 0.8); g.quadraticCurveTo(-s * 1.7, ty - s * 0.5, -s * 2.1, ty * 1.5 - s * 0.45); g.quadraticCurveTo(-s * 1.75, ty * 1.3, -s * 2.1, ty * 1.5 + s * 0.45); g.quadraticCurveTo(-s * 1.7, ty + s * 0.5, -s * 1.15, ty * 0.8); g.fill();
          g.globalAlpha = 0.97; g.beginPath(); g.moveTo(s * 1.2, 0); for (const [q] of [[1], [-1]]) { if (q > 0) { g.bezierCurveTo(s * 1.0, s * 0.45, s * 0.1, s * 0.5, -s * 0.4, s * 0.3 + wag(0.5) * s); g.quadraticCurveTo(-s * 0.9, s * 0.14 + wag(0.8) * s, -s * 1.3, ty); } else { g.quadraticCurveTo(-s * 0.9, -s * 0.14 + wag(0.8) * s, -s * 0.4, -s * 0.3 + wag(0.5) * s); g.bezierCurveTo(s * 0.1, -s * 0.5, s * 1.0, -s * 0.45, s * 1.2, 0); } } g.fill();
          g.fillStyle = spot; for (const [x, y, r] of [[0.7, 0, 0.24], [0.05, 0.1, 0.26], [-0.6, -0.04, 0.17]]) { g.beginPath(); g.ellipse(x * s, y * s + wag(Math.max(0, -x)) * s, r * s * 1.3, r * s * 0.9, 0.3, 0, 6.283); g.fill(); }
          g.fillStyle = '#16181d'; for (const q of [-1, 1]) { g.beginPath(); g.arc(s * 0.98, q * s * 0.19, s * 0.055, 0, 6.283); g.fill(); } g.restore();
        }
        for (const l of S.l) { g.save(); g.translate(l.x + Math.sin(t * 0.4 + l.ph) * 4, l.y + Math.cos(t * 0.35 + l.ph) * 3); g.rotate(l.a); g.globalAlpha = 0.18; g.fillStyle = '#000000'; g.beginPath(); g.arc(4, 6, l.r, 0, 6.283); g.fill(); g.globalAlpha = 0.95; g.fillStyle = '#3f8f52'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, l.r, 0.25, 6.05); g.closePath(); g.fill(); g.strokeStyle = '#66b573'; g.lineWidth = 1; for (let k = 1; k < 7; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(k * 0.88) * l.r * 0.9, Math.sin(k * 0.88) * l.r * 0.9); g.stroke(); } if (l.f) { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? colors.b : '#fff0f5'; g.beginPath(); g.ellipse(Math.cos(k * 0.785) * l.r * 0.28, Math.sin(k * 0.785) * l.r * 0.28, l.r * 0.3, l.r * 0.13, k * 0.785, 0, 6.283); g.fill(); } g.fillStyle = '#ffd86a'; g.beginPath(); g.arc(0, 0, l.r * 0.13, 0, 6.283); g.fill(); } g.restore(); }
      },
    },
    // Orrery: brass rings, and planets going round a small sun
    orrery: {
      init() { S = { st: Array.from({ length: Math.round(60 * amount()) + 18 }, () => ({ x: R() * w, y: R() * h, s: rnd(0.8, 1.8), ph: R() * 6.28 })), p: [0.16, 0.25, 0.36, 0.49, 0.64].map((r, i) => ({ r, a: R() * 6.28, v: 0.5 / (1 + i * 0.9), s: [0.012, 0.019, 0.016, 0.034, 0.026][i], c: ['#c9b08a', '#e8a24c', '#6fb3d8', '#d98b5c', '#a7c7b8'][i] })) }; },
      update(dt) { for (const p of S.p) p.a += p.v * dt; },
      draw() {
        const m = Math.min(w, h * 1.5), cx = w * 0.5, cy = h * 0.5, tilt = 0.5;
        for (const s of S.st) { g.globalAlpha = 0.25 + 0.35 * Math.sin(t + s.ph); g.fillStyle = colors.b; g.fillRect(s.x, s.y, s.s, s.s); }
        glowDot(cx, cy, m * 0.16, colors.a, 0.5);
        const ring = (r, a0, a1, al, lw) => { g.globalAlpha = al; g.strokeStyle = colors.a; g.lineWidth = lw; g.beginPath(); g.ellipse(cx, cy, r, r * tilt, -0.2, a0, a1); g.stroke(); };
        const at = (r, a) => { const x = Math.cos(a) * r, y = Math.sin(a) * r * tilt; return [cx + x * Math.cos(-0.2) - y * Math.sin(-0.2), cy + x * Math.sin(-0.2) + y * Math.cos(-0.2)]; };
        for (const p of S.p) { const r = p.r * m; ring(r, 0, 6.283, 0.5, 1.5); ring(r * 1.02, 0, 6.283, 0.2, 1); g.globalAlpha = 0.4; g.strokeStyle = colors.a; g.lineWidth = 1; for (let k = 0; k < 24; k++) { const [x0, y0] = at(r, k * 0.2618), [x1, y1] = at(r * 1.02, k * 0.2618); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } }
        g.globalAlpha = 1; g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(cx, cy, m * 0.045, 0, 6.283); g.fill(); g.globalAlpha = 0.8; g.strokeStyle = '#ffe9a8'; g.lineWidth = 2; for (let k = 0; k < 12; k++) { const a = k * 0.5236 + t * 0.1, l = k % 2 ? 0.065 : 0.08; g.beginPath(); g.moveTo(cx + Math.cos(a) * m * 0.052, cy + Math.sin(a) * m * 0.052); g.lineTo(cx + Math.cos(a) * m * l, cy + Math.sin(a) * m * l); g.stroke(); }
        for (const p of S.p.slice().sort((a, b) => Math.sin(a.a) - Math.sin(b.a))) { const [x, y] = at(p.r * m, p.a), r = p.s * m; g.globalAlpha = 0.35; g.strokeStyle = colors.a; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke(); g.globalAlpha = 1; const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, p.c); gr.addColorStop(1, '#22180f'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); if (p.s > 0.03) { g.strokeStyle = colors.b; g.lineWidth = 2; g.globalAlpha = 0.8; g.beginPath(); g.ellipse(x, y, r * 1.7, r * 0.45, -0.35, 0, 6.283); g.stroke(); } }
      },
    },
    // Lighthouse: its beam sweeps over a dark sea
    lighthouse: {
      init() { S = { st: Array.from({ length: Math.round(70 * amount()) + 20 }, () => ({ x: R() * w, y: R() * h * 0.6, s: rnd(0.8, 2), ph: R() * 6.28 })), b: [{ x: 0.2, d: 1 }, { x: 0.55, d: -1 }].map((q) => ({ x: q.x * w, d: q.d, y: rnd(0.7, 0.78) * h, v: rnd(6, 11) })) }; },
      update(dt) { for (const b of S.b) { b.x += b.d * b.v * dt; if (b.x > w + 60) b.x = -60; if (b.x < -60) b.x = w + 60; } },
      draw() {
        const m = Math.min(w, h), lx = w * 0.86, ly = h * 0.36, sea = h * 0.68, a = t * 0.5;
        for (const s of S.st) { g.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.2 + s.ph); g.fillStyle = '#ffffff'; g.fillRect(s.x, s.y, s.s, s.s); }
        const swing = Math.cos(a), beam = (dir) => { const len = w * 1.2, wd = h * (0.05 + 0.16 * Math.abs(dir)), gr = g.createLinearGradient(lx, 0, lx + Math.sign(dir) * len * Math.abs(dir), 0); gr.addColorStop(0, colors.a); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = 0.34 * Math.min(1, Math.abs(dir) + 0.2); g.fillStyle = gr; g.beginPath(); g.moveTo(lx, ly - 3); g.lineTo(lx + dir * len, ly - wd + h * 0.05); g.lineTo(lx + dir * len, ly + wd + h * 0.05); g.lineTo(lx, ly + 3); g.closePath(); g.fill(); };
        if (Math.abs(swing) > 0.02) { beam(swing); beam(-swing); }
        for (let i = 0; i < 4; i++) { g.globalAlpha = 1; g.fillStyle = ['#12354f', '#0f2c44', '#0b2238', '#08192b'][i]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 16; x += 16) g.lineTo(x, sea + i * h * 0.07 + Math.sin(x * 0.012 + t * (0.6 + i * 0.2) + i * 1.3) * (3 + i * 2)); g.lineTo(w, h); g.closePath(); g.fill();
          if (i === 1) for (const b of S.b) { const bob = Math.sin(t * 1.4 + b.x * 0.02) * 2, s = m * 0.035, y = sea + h * 0.075 + bob; g.fillStyle = '#06111d'; g.beginPath(); g.moveTo(b.x - s, y); g.lineTo(b.x + s, y); g.lineTo(b.x + s * 0.6, y + s * 0.4); g.lineTo(b.x - s * 0.6, y + s * 0.4); g.closePath(); g.fill(); g.fillStyle = '#d7e3ea'; g.globalAlpha = 0.75; g.beginPath(); g.moveTo(b.x, y - s * 1.7); g.lineTo(b.x + b.d * s * 0.9, y - s * 0.15); g.lineTo(b.x, y - s * 0.15); g.closePath(); g.fill(); g.globalAlpha = 1; } }
        for (let k = 0; k < 14; k++) { g.globalAlpha = 0.22 * Math.max(0, Math.sin(t * 1.5 + k * 2.1)); g.fillStyle = colors.a; g.fillRect((k * 0.073 + 0.02) * w, sea + ((k * 37) % 24) / 100 * h, w * 0.03, 2); }
        g.globalAlpha = 1; g.fillStyle = '#0a1522'; g.beginPath(); g.moveTo(lx - m * 0.26, h); g.quadraticCurveTo(lx - m * 0.16, sea - m * 0.04, lx - m * 0.06, sea - m * 0.07); g.lineTo(lx + m * 0.08, sea - m * 0.06); g.quadraticCurveTo(lx + m * 0.2, sea, lx + m * 0.36, h); g.closePath(); g.fill();
        const bw = m * 0.05, tw = m * 0.032, by = sea - m * 0.05, n = 5; for (let i = 0; i < n; i++) { const k0 = i / n, k1 = (i + 1) / n, W0 = bw + (tw - bw) * k0, W1 = bw + (tw - bw) * k1, y0 = by + (ly + m * 0.03 - by) * k0, y1 = by + (ly + m * 0.03 - by) * k1; g.fillStyle = i % 2 ? colors.b : '#f3efe6'; g.beginPath(); g.moveTo(lx - W0, y0); g.lineTo(lx + W0, y0); g.lineTo(lx + W1, y1); g.lineTo(lx - W1, y1); g.closePath(); g.fill(); }
        g.fillStyle = '#16202c'; g.fillRect(lx - m * 0.045, ly + m * 0.02, m * 0.09, m * 0.014); g.fillStyle = colors.a; g.fillRect(lx - m * 0.022, ly - m * 0.022, m * 0.044, m * 0.044); g.fillStyle = colors.b; g.beginPath(); g.moveTo(lx - m * 0.036, ly - m * 0.022); g.lineTo(lx, ly - m * 0.066); g.lineTo(lx + m * 0.036, ly - m * 0.022); g.closePath(); g.fill();
        glowDot(lx, ly, m * (0.1 + 0.14 * (1 - Math.abs(swing))), colors.a, 0.6);
      },
    },
    // Ferris wheel: a lit wheel turns over striped tents
    ferris: {
      init() { S = { f: [], n: 0.5 }; },
      update(dt) { S.n -= dt; if (S.n <= 0) { S.n = rnd(1.2, 2.6); const c = Math.round(R() * 360), x = rnd(0.08, 0.62) * w, y = rnd(0.12, 0.4) * h, v = Math.min(w, h) * rnd(0.12, 0.2); for (let i = 0; i < 26; i++) S.f.push({ x, y, vx: Math.cos(i * 0.2417) * v * rnd(0.75, 1), vy: Math.sin(i * 0.2417) * v * rnd(0.75, 1), a: 1, c }); } for (const p of S.f) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt; p.vy = p.vy * (1 - dt) + 16 * dt; p.a -= dt * 0.6; } S.f = S.f.filter((p) => p.a > 0); },
      draw() {
        const m = Math.min(w, h), cx = w * 0.74, cy = h * 0.47, r = m * 0.33, hue = (k) => 'hsl(' + Math.round(k % 360) + ', 95%, 64%)';
        for (const p of S.f) { g.globalAlpha = p.a; g.fillStyle = hue(p.c); g.beginPath(); g.arc(p.x, p.y, 1.8, 0, 6.283); g.fill(); }
        glowDot(cx, cy, r * 1.5, colors.b, 0.2);
        g.globalAlpha = 0.9; g.strokeStyle = '#4b2a63'; g.lineWidth = Math.max(2, m * 0.012); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - r * 0.55, h * 0.95); g.moveTo(cx, cy); g.lineTo(cx + r * 0.55, h * 0.95); g.stroke();
        g.lineWidth = 2; g.strokeStyle = colors.a; g.globalAlpha = 0.75; for (const k of [1, 0.9]) { g.beginPath(); g.arc(cx, cy, r * k, 0, 6.283); g.stroke(); }
        for (let i = 0; i < 12; i++) { const a = t * 0.18 + i * 0.5236, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; g.globalAlpha = 0.4; g.strokeStyle = colors.a; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(x, y); g.stroke(); for (let k = 2; k < 9; k++) { g.globalAlpha = 0.35 + 0.65 * (((Math.floor(t * 5) + k + i) % 4) === 0); g.fillStyle = i % 2 ? colors.a : colors.b; g.beginPath(); g.arc(cx + Math.cos(a) * r * k / 9, cy + Math.sin(a) * r * k / 9, Math.max(1, m * 0.004), 0, 6.283); g.fill(); }
          const s = m * 0.026; g.globalAlpha = 1; g.fillStyle = hue(i * 30 + 10); g.beginPath(); g.arc(x, y + s * 0.5, s, 0, Math.PI); g.closePath(); g.fill(); g.fillStyle = '#fff3c4'; g.fillRect(x - s * 0.7, y + s * 0.05, s * 1.4, s * 0.45); g.fillStyle = hue(i * 30 + 10); g.beginPath(); g.moveTo(x - s, y + s * 0.1); g.lineTo(x, y - s * 0.6); g.lineTo(x + s, y + s * 0.1); g.closePath(); g.fill(); }
        g.globalAlpha = 1; g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(cx, cy, r * 0.07, 0, 6.283); g.fill();
        g.fillStyle = '#1b0d2c'; g.fillRect(0, h * 0.94, w, h * 0.06);
        const tent = (x, s) => { const y = h * 0.95; for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#fff1dc' : colors.b; g.beginPath(); g.moveTo(x, y - s * 1.15); g.lineTo(x - s + k * s * 0.25, y - s * 0.55); g.lineTo(x - s + (k + 1) * s * 0.25, y - s * 0.55); g.closePath(); g.fill(); g.globalAlpha = 0.8; g.fillRect(x - s * 0.88 + k * s * 0.22, y - s * 0.55, s * 0.22, s * 0.55); g.globalAlpha = 1; } g.fillStyle = '#1b0d2c'; g.beginPath(); g.moveTo(x, y - s * 0.42); g.lineTo(x - s * 0.2, y); g.lineTo(x + s * 0.2, y); g.closePath(); g.fill(); g.strokeStyle = '#fff1dc'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - s * 1.15); g.lineTo(x, y - s * 1.4); g.stroke(); g.fillStyle = colors.a; const f = Math.sin(t * 4 + x) * s * 0.03; g.beginPath(); g.moveTo(x, y - s * 1.4); g.lineTo(x + s * 0.26, y - s * 1.32 + f); g.lineTo(x, y - s * 1.24); g.closePath(); g.fill(); };
        tent(w * 0.13, m * 0.24); tent(w * 0.34, m * 0.17); tent(w * 0.95, m * 0.15);
        for (let j = 0; j < 2; j++) { const x0 = j ? w * 0.34 : -10, x1 = j ? cx - r * 0.3 : w * 0.34, y0 = h * 0.6, n = 12; for (let i = 0; i <= n; i++) { const k = i / n, x = x0 + (x1 - x0) * k, y = y0 + Math.sin(k * Math.PI) * h * 0.07, on = (Math.floor(t * 3) + i) % 3; glowDot(x, y, m * 0.018, hue(i * 47), on ? 0.5 : 0.25); g.globalAlpha = on ? 1 : 0.5; g.fillStyle = hue(i * 47); g.beginPath(); g.arc(x, y, Math.max(1.2, m * 0.005), 0, 6.283); g.fill(); } }
      },
    },
    // Jellyfish: glowing jellyfish pulse up through the deep
    jelly: {
      init() { const m = Math.min(w, h); S = { j: Array.from({ length: Math.round(7 * amount()) + 3 }, (_, i) => ({ x: R() * w, y: R() * h, s: rnd(0.05, 0.11) * m, v: rnd(0.02, 0.045) * m, ph: R() * 6.28, c: i % 2 })), d: Array.from({ length: Math.round(60 * amount()) + 12 }, () => ({ x: R() * w, y: R() * h, s: rnd(0.8, 2.4), ph: R() * 6.28 })) }; S.j.sort((a, b) => a.s - b.s); },
      update(dt) { for (const j of S.j) { const k = Math.sin(t * 1.5 + j.ph); j.y -= j.v * (0.4 + Math.max(0, k) * 1.5) * dt; j.x += Math.sin(t * 0.3 + j.ph) * 8 * dt; if (j.y < -j.s * 4) { j.y = h + j.s * 2; j.x = R() * w; } } for (const d of S.d) { d.y -= 4 * dt; if (d.y < 0) d.y = h; } },
      draw() {
        for (const d of S.d) { g.globalAlpha = 0.15 + 0.4 * Math.max(0, Math.sin(t * 1.2 + d.ph)); g.fillStyle = d.ph > 3 ? colors.a : colors.b; g.fillRect(d.x, d.y, d.s, d.s); }
        for (const j of S.j) {
          const k = Math.sin(t * 1.5 + j.ph), s = j.s, bw = s * (1 + k * 0.14), bh = s * (0.95 - k * 0.12), c = j.c ? colors.a : colors.b, c2 = j.c ? colors.b : colors.a;
          glowDot(j.x, j.y, s * 2.2, c, 0.3);
          g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const x0 = j.x + (i - 3) / 3.4 * bw * 0.85; g.globalAlpha = 0.45; g.strokeStyle = i % 2 ? c : c2; g.lineWidth = Math.max(1, s * 0.035); g.beginPath(); g.moveTo(x0, j.y); for (let q = 1; q <= 10; q++) g.lineTo(x0 + Math.sin(t * 1.8 + j.ph + i - q * 0.55) * s * 0.035 * q, j.y + q * s * (0.2 + 0.05 * (i % 3)) ); g.stroke(); }
          for (const q of [-0.3, 0.1, 0.35]) { g.globalAlpha = 0.4; g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(1.5, s * 0.09); g.beginPath(); g.moveTo(j.x + q * bw, j.y); for (let n = 1; n <= 6; n++) g.lineTo(j.x + q * bw + Math.sin(t * 2 + j.ph + q * 8 - n * 0.9) * s * 0.07 * n, j.y + n * s * 0.19); g.stroke(); }
          const gr = g.createRadialGradient(j.x, j.y - bh * 0.4, s * 0.1, j.x, j.y - bh * 0.2, bw); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, c); gr.addColorStop(1, 'rgba(255,255,255,0.12)'); g.globalAlpha = 0.72; g.fillStyle = gr; g.beginPath(); g.moveTo(j.x - bw, j.y); g.bezierCurveTo(j.x - bw, j.y - bh * 1.35, j.x + bw, j.y - bh * 1.35, j.x + bw, j.y); for (let i = 4; i >= -4; i--) g.quadraticCurveTo(j.x + (i + 0.5) / 4.5 * bw, j.y + s * 0.16, j.x + (i - 0.5) / 4.5 * bw + bw / 9 * (i === -4 ? 0 : 0.5), j.y); g.closePath(); g.fill();
          g.globalAlpha = 0.6; g.fillStyle = c2; for (const q of [-0.42, -0.14, 0.14, 0.42]) { g.beginPath(); g.ellipse(j.x + q * bw, j.y - bh * 0.42, s * 0.11, s * 0.17, q * 0.8, 0, 6.283); g.fill(); }
        }
      },
    },
    // Chalk: doodles draw themselves on a board, and are wiped away
    chalk: {
      init() { S = { d: [], n: 0, k: 0 }; for (let i = 0; i < 4; i++) SCENES.chalk.add(true); },
      add(old) { const K = ['star', 'spiral', 'house', 'fish', 'flower', 'rocket', 'cat', 'sum'], s = Math.min(w, h) * rnd(0.08, 0.13); let x = 0, y = 0; for (let q = 0; q < 12; q++) { x = rnd(0.08, 0.92) * w; y = rnd(0.14, 0.86) * h; if (S.d.every((d) => Math.hypot(d.x - x, d.y - y) > s * 2.3)) break; } S.d.push({ k: K[S.k++ % K.length], x, y, s, r: rnd(-0.2, 0.2), p: old ? 1 : 0, a: 1, hold: old ? rnd(1, 7) : 6, c: ['#ffffff', colors.a, colors.b][S.k % 3] }); },
      update(dt) { S.n -= dt; if (S.n <= 0) { S.n = 1.6; if (S.d.length < Math.round(9 * amount()) + 4) SCENES.chalk.add(false); } for (const d of S.d) { if (d.p < 1) d.p = Math.min(1, d.p + dt * 0.5); else if (d.hold > 0) d.hold -= dt; else d.a -= dt * 0.5; } S.d = S.d.filter((d) => d.a > 0); },
      draw() {
        const c = (cx, cy, r, a0, a1) => Array.from({ length: 17 }, (_, i) => { const a = a0 + (a1 - a0) * i / 16; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
        const ART = { star: [Array.from({ length: 6 }, (_, i) => [Math.sin(i * 2.513), -Math.cos(i * 2.513)])], spiral: [Array.from({ length: 50 }, (_, i) => [Math.cos(i * 0.4) * i / 50, Math.sin(i * 0.4) * i / 50])], house: [[[-0.8, 0.9], [-0.8, -0.1], [0, -0.9], [0.8, -0.1], [0.8, 0.9], [-0.8, 0.9]], [[-0.15, 0.9], [-0.15, 0.35], [0.2, 0.35], [0.2, 0.9]], [[0.4, 0], [0.65, 0], [0.65, 0.25], [0.4, 0.25], [0.4, 0]]], fish: [c(-0.15, 0, 0.7, 0, 6.283).map(([x, y]) => [x, y * 0.6]), [[0.5, 0], [1, -0.4], [1, 0.4], [0.5, 0]], c(-0.5, -0.1, 0.06, 0, 6.283), c(-0.25, 0, 0.3, -0.9, 0.9)], flower: [...[0, 1, 2, 3, 4].map((i) => c(Math.cos(i * 1.257 - 1.57) * 0.38, -0.3 + Math.sin(i * 1.257 - 1.57) * 0.38, 0.24, 0, 6.283)), c(0, -0.3, 0.16, 0, 6.283), [[0, 0.3], [0.05, 1]], [[0.02, 0.7], [0.4, 0.45], [0.05, 0.85]]], rocket: [[[-0.3, 0.6], [-0.3, -0.3], [0, -1], [0.3, -0.3], [0.3, 0.6], [-0.3, 0.6]], [[-0.3, 0.2], [-0.65, 0.7], [-0.3, 0.6]], [[0.3, 0.2], [0.65, 0.7], [0.3, 0.6]], c(0, -0.2, 0.13, 0, 6.283), [[-0.15, 0.65], [-0.1, 1], [0, 0.75], [0.1, 1], [0.15, 0.65]]], cat: [c(0, 0.1, 0.65, 0, 6.283), [[-0.55, -0.25], [-0.6, -0.85], [-0.2, -0.5]], [[0.55, -0.25], [0.6, -0.85], [0.2, -0.5]], c(-0.25, 0, 0.06, 0, 6.283), c(0.25, 0, 0.06, 0, 6.283), [[-0.2, 0.35], [0, 0.45], [0.2, 0.35]], [[-0.4, 0.25], [-0.95, 0.15]], [[0.4, 0.25], [0.95, 0.15]]], sum: [c(-0.75, -0.18, 0.2, -2.6, 1.2).concat([[-0.95, 0.35], [-0.5, 0.35]]), [[-0.3, 0.05], [0.0, 0.05]], [[-0.15, -0.12], [-0.15, 0.22]], c(0.3, -0.18, 0.2, -2.6, 1.2).concat([[0.1, 0.35], [0.55, 0.35]]), [[0.7, 0], [0.98, 0]], [[0.7, 0.18], [0.98, 0.18]]] };
        g.lineCap = 'round'; g.lineJoin = 'round';
        for (const d of S.d) { const L = ART[d.k], total = L.reduce((n, l) => n + l.length - 1, 0); let left = d.p * total; g.save(); g.translate(d.x, d.y); g.rotate(d.r); g.globalAlpha = 0.8 * d.a; g.strokeStyle = d.c; g.lineWidth = Math.max(1.6, d.s * 0.05); g.beginPath(); let end = null; for (const l of L) { if (left <= 0) break; g.moveTo(l[0][0] * d.s, l[0][1] * d.s); for (let i = 1; i < l.length && left > 0; i++, left--) { const q = Math.min(1, left), x = (l[i - 1][0] + (l[i][0] - l[i - 1][0]) * q) * d.s, y = (l[i - 1][1] + (l[i][1] - l[i - 1][1]) * q) * d.s; g.lineTo(x, y); end = [x, y]; } } g.stroke(); g.globalAlpha *= 0.3; g.lineWidth *= 2.4; g.stroke(); if (d.p < 1 && end) { g.globalAlpha = 1; g.fillStyle = '#ffffff'; g.save(); g.translate(end[0], end[1]); g.rotate(-0.8); g.fillRect(0, -d.s * 0.05, d.s * 0.32, d.s * 0.1); g.restore(); } g.restore(); }
        g.globalAlpha = 0.06; g.fillStyle = '#ffffff'; for (let i = 0; i < 5; i++) { g.save(); g.translate(w * (0.1 + i * 0.2), h * (0.3 + (i % 3) * 0.2)); g.rotate(-0.25); g.fillRect(-w * 0.12, 0, w * 0.24, h * 0.06); g.restore(); }
      },
    },
    // Clock: a great tower clock that shows the real time
    clock: {
      init() { S = { d: Array.from({ length: Math.round(50 * amount()) + 12 }, () => ({ x: R() * w, y: R() * h, v: rnd(3, 9), s: rnd(1, 2.4), ph: R() * 6.28 })) }; },
      update(dt) { for (const d of S.d) { d.y += d.v * dt; d.x += Math.sin(t * 0.5 + d.ph) * 5 * dt; if (d.y > h) { d.y = 0; d.x = R() * w; } } },
      draw() {
        const m = Math.min(w, h), cx = w * 0.5, cy = h * 0.5, r = m * 0.44, now = new Date(), s = now.getSeconds() + now.getMilliseconds() / 1000, mi = now.getMinutes() + s / 60, hr = now.getHours() % 12 + mi / 60;
        glowDot(cx, cy, r * 1.6, colors.a, 0.32);
        g.globalAlpha = 0.55; g.strokeStyle = colors.a; g.lineWidth = Math.max(2, m * 0.012); g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.stroke(); g.lineWidth = 1.5; for (const k of [0.94, 0.74, 0.3]) { g.beginPath(); g.arc(cx, cy, r * k, 0, 6.283); g.stroke(); }
        for (let i = 0; i < 60; i++) { const a = i * 0.10472, k = i % 5 ? 0.91 : 0.87; g.globalAlpha = 0.5; g.lineWidth = i % 5 ? 1 : 2.5; g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.94, cy + Math.sin(a) * r * 0.94); g.lineTo(cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k); g.stroke(); }
        g.globalAlpha = 0.75; g.fillStyle = colors.a; g.font = '700 ' + Math.round(r * 0.11) + 'px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((n, i) => { const a = i * 0.5236 - 1.5708; g.fillText(n, cx + Math.cos(a) * r * 0.81, cy + Math.sin(a) * r * 0.81); });
        for (let i = 0; i < 12; i++) { const a = i * 0.5236 + t * 0.05; g.globalAlpha = 0.16; g.fillStyle = i % 2 ? colors.a : colors.b; g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(a - 0.2) * r * 0.4, cy + Math.sin(a - 0.2) * r * 0.4, cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7); g.quadraticCurveTo(cx + Math.cos(a + 0.2) * r * 0.4, cy + Math.sin(a + 0.2) * r * 0.4, cx, cy); g.fill(); }
        const hand = (a, l, wd, c) => { g.save(); g.translate(cx, cy); g.rotate(a - Math.PI); g.globalAlpha = 0.95; g.fillStyle = c; g.beginPath(); g.moveTo(-wd, -l * 0.12); g.lineTo(-wd * 0.7, l * 0.7); g.lineTo(-wd * 2, l * 0.74); g.lineTo(0, l); g.lineTo(wd * 2, l * 0.74); g.lineTo(wd * 0.7, l * 0.7); g.lineTo(wd, -l * 0.12); g.closePath(); g.fill(); g.restore(); };
        hand(hr * 0.5236, r * 0.5, m * 0.009, colors.b); hand(mi * 0.10472, r * 0.74, m * 0.006, colors.b); g.globalAlpha = 0.9; g.strokeStyle = colors.a; g.lineWidth = 1.5; { const a = Math.floor(s) * 0.10472 - 1.5708 + Math.min(1, (s % 1) * 8) * 0.10472 - 0.10472; g.beginPath(); g.moveTo(cx - Math.cos(a) * r * 0.14, cy - Math.sin(a) * r * 0.14); g.lineTo(cx + Math.cos(a) * r * 0.84, cy + Math.sin(a) * r * 0.84); g.stroke(); } g.globalAlpha = 1; g.fillStyle = colors.a; g.beginPath(); g.arc(cx, cy, r * 0.045, 0, 6.283); g.fill();
        for (const q of [0.1, 0.9]) { const a = Math.sin(t * 2.2 + q * 3) * 0.22, px = w * q, L = h * 0.62, bx = px + Math.sin(a) * L, by = Math.cos(a) * L - h * 0.04; g.globalAlpha = 0.55; g.strokeStyle = colors.a; g.lineWidth = 2; g.beginPath(); g.moveTo(px, -h * 0.04); g.lineTo(bx, by); g.stroke(); g.globalAlpha = 0.9; g.fillStyle = colors.a; g.beginPath(); g.arc(bx, by, m * 0.05, 0, 6.283); g.fill(); g.globalAlpha = 0.5; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(bx - m * 0.015, by - m * 0.015, m * 0.016, 0, 6.283); g.fill(); }
        for (const d of S.d) { g.globalAlpha = 0.2 + 0.3 * Math.sin(t + d.ph); g.fillStyle = colors.a; g.fillRect(d.x, d.y, d.s, d.s); }
      },
    },
    // Phoenix: a bird of fire circles and sheds burning feathers
    phoenix: {
      init() { S = { p: [], n: 0, tr: [] }; for (let i = 0; i < 40; i++) S.p.push({ x: R() * w, y: R() * h, vx: 0, vy: -rnd(10, 30), a: R(), s: rnd(1, 2.6), f: false, r: 0 }); },
      at: (q) => [w * 0.5 + Math.sin(q * 0.42) * w * 0.34, h * 0.44 + Math.sin(q * 0.84) * h * 0.2],
      update(dt) { const A = SCENES.phoenix.at, [x, y] = A(t); S.n -= dt; while (S.n <= 0) { S.n += 0.03 / Math.max(0.3, amount()); S.p.push({ x: x + rnd(-1, 1) * h * 0.05, y: y + rnd(-1, 1) * h * 0.04, vx: rnd(-14, 14), vy: rnd(-8, 26), a: 1, s: rnd(1, 3), f: R() < 0.12, r: R() * 6.28 }); } for (const p of S.p) { p.x += p.vx * dt; p.y += (p.f ? Math.abs(p.vy) * 0.8 + 6 : p.vy) * dt; p.a -= dt * (p.f ? 0.22 : 0.45); p.r += dt; } S.p = S.p.filter((p) => p.a > 0).slice(-200); S.tr.push([x, y]); if (S.tr.length > 60) S.tr.shift(); },
      draw() {
        const A = SCENES.phoenix.at, [x, y] = A(t), [nx, ny] = A(t + 0.05), dir = nx < x ? -1 : 1, slope = Math.atan2(ny - y, Math.abs(nx - x)), s = Math.min(w, h) * 0.15, flap = Math.sin(t * 5);
        g.globalAlpha = 0.5; const base = h * 0.86; for (let i = 0; i < 3; i++) { g.globalAlpha = 0.2 + i * 0.12; g.fillStyle = [colors.a, colors.b, '#3a0a06'][i]; g.beginPath(); g.moveTo(0, h); for (let q = 0; q <= w + 14; q += 14) g.lineTo(q, base + i * h * 0.045 + Math.sin(q * 0.02 + t * (1.4 + i * 0.4)) * h * 0.016 + Math.sin(q * 0.07 - t * 3 + i) * h * 0.012); g.lineTo(w, h); g.closePath(); g.fill(); }
        for (const p of S.p) { g.globalAlpha = Math.max(0, p.a) * 0.9; g.fillStyle = p.a > 0.6 ? '#fff0b0' : p.a > 0.3 ? colors.a : colors.b; if (p.f) { g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.beginPath(); g.ellipse(0, 0, 11, 3.4, 0, 0, 6.283); g.fill(); g.restore(); } else g.fillRect(p.x, p.y, p.s, p.s); }
        glowDot(x, y, s * 3, colors.b, 0.34); glowDot(x, y, s * 1.5, colors.a, 0.5);
        g.save(); g.translate(x, y); g.scale(dir, 1); g.rotate(slope * 0.6);
        for (let i = 0; i < 5; i++) { const sp = (i - 2) * 0.17; g.globalAlpha = 0.85; g.strokeStyle = [colors.b, colors.a, '#fff0b0', colors.a, colors.b][i]; g.lineWidth = s * 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(-s * 0.35, 0); let ex = 0, ey = 0; for (let q = 1; q <= 10; q++) { ex = -s * (0.35 + q * 0.17); ey = sp * q * s * 0.3 + Math.sin(t * 4 - q * 0.5 + i) * s * 0.03 * q; g.lineTo(ex, ey); } g.stroke(); g.fillStyle = '#fff0b0'; g.beginPath(); g.ellipse(ex, ey, s * 0.11, s * 0.07, 0, 0, 6.283); g.fill(); g.fillStyle = colors.b; g.beginPath(); g.arc(ex, ey, s * 0.04, 0, 6.283); g.fill(); }
        const wing = (far) => { g.save(); g.translate(s * 0.05, -s * 0.06); for (let i = 0; i < 8; i++) { const k = i / 7, up = -(0.25 + flap * 0.75) * (1 - k * 0.45), L = s * (1.5 - k * 0.75); g.globalAlpha = far ? 0.55 : 0.95; g.fillStyle = k < 0.3 ? '#ffe08a' : k < 0.65 ? colors.a : colors.b; g.save(); g.rotate(up - 0.25 - k * 1.0 + (far ? -0.25 : 0)); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, -s * 0.2, L, 0); g.quadraticCurveTo(L * 0.5, s * 0.12, 0, s * 0.06); g.fill(); g.restore(); } g.restore(); };
        g.save(); g.scale(-1, 1); wing(true); g.restore();
        g.globalAlpha = 1; g.fillStyle = colors.b; g.beginPath(); g.moveTo(s * 0.95, -s * 0.28); g.quadraticCurveTo(s * 0.5, s * 0.02, s * 0.35, s * 0.2); g.quadraticCurveTo(0, s * 0.42, -s * 0.5, s * 0.06); g.quadraticCurveTo(0, -s * 0.12, s * 0.4, -s * 0.22); g.quadraticCurveTo(s * 0.6, -s * 0.46, s * 0.95, -s * 0.28); g.fill(); g.fillStyle = colors.a; g.beginPath(); g.ellipse(s * 0.1, s * 0.1, s * 0.36, s * 0.14, -0.2, 0, 6.283); g.fill();
        g.fillStyle = '#fff0b0'; g.beginPath(); g.moveTo(s * 0.88, -s * 0.32); g.lineTo(s * 1.16, -s * 0.2); g.lineTo(s * 0.88, -s * 0.19); g.closePath(); g.fill(); for (const q of [0, 1, 2]) { g.beginPath(); g.moveTo(s * 0.72, -s * 0.38); g.quadraticCurveTo(s * (0.6 - q * 0.08), -s * (0.62 + q * 0.04), s * (0.4 - q * 0.1), -s * (0.62 - q * 0.08)); g.lineTo(s * 0.64, -s * 0.36); g.closePath(); g.fill(); } g.fillStyle = '#2a0805'; g.beginPath(); g.arc(s * 0.8, -s * 0.29, s * 0.032, 0, 6.283); g.fill();
        wing(false); g.restore();
      },
    },
    // Dyes: wet dye spreads in blots under cloths hung out to dry
    dyes: {
      init() { S = { b: [], n: 0, c: Array.from({ length: 6 }, () => ({ ph: R() * 6.28, l: rnd(0.18, 0.32) })) }; for (let i = 0; i < 5; i++) SCENES.dyes.add(R()); },
      add(k) { const N = 18; S.b.push({ x: rnd(0.04, 0.96) * w, y: rnd(0.45, 0.98) * h, k: k || 0, r: Math.min(w, h) * rnd(0.09, 0.19), c: Math.floor(R() * 5), e: Array.from({ length: N }, () => rnd(0.74, 1.12)), d: Array.from({ length: 5 }, () => [R() * 6.28, rnd(1.1, 1.5), rnd(0.04, 0.12)]) }); },
      update(dt) { S.n -= dt; if (S.n <= 0) { S.n = 1.1; if (S.b.length < Math.round(12 * amount()) + 6) SCENES.dyes.add(0); } for (const b of S.b) b.k += dt * 0.12; S.b = S.b.filter((b) => b.k < 1.6); },
      draw() {
        const C = [colors.a, colors.b, '#f2b33d', '#8a4fc9', '#2fa58c'], m = Math.min(w, h);
        for (const b of S.b) { const grow = 1 - Math.pow(1 - Math.min(1, b.k * 2.2), 3), al = b.k < 1 ? 0.5 : 0.5 * (1.6 - b.k) / 0.6, r = b.r * grow; g.fillStyle = C[b.c]; for (const [q, a] of [[1, 0.45], [0.8, 0.5], [0.5, 0.45]]) { g.globalAlpha = al * a * 1.6; g.beginPath(); const n = b.e.length, pt = (i) => [b.x + Math.cos(i / n * 6.283) * r * q * b.e[i % n], b.y + Math.sin(i / n * 6.283) * r * q * b.e[i % n]]; const p0 = pt(0), p1 = pt(1); g.moveTo((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2); for (let i = 1; i <= n; i++) { const a0 = pt(i), a1 = pt(i + 1); g.quadraticCurveTo(a0[0], a0[1], (a0[0] + a1[0]) / 2, (a0[1] + a1[1]) / 2); } g.fill(); } g.globalAlpha = al; for (const [a, q, s] of b.d) { g.beginPath(); g.arc(b.x + Math.cos(a) * r * q, b.y + Math.sin(a) * r * q, b.r * s * grow, 0, 6.283); g.fill(); } }
        const rope = (x) => h * 0.05 + Math.sin(x / w * Math.PI) * h * 0.06; g.globalAlpha = 0.9; g.strokeStyle = '#8a6a48'; g.lineWidth = 2.5; g.beginPath(); for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, rope(x)); g.stroke();
        const cw = w / 6; S.c.forEach((c, i) => { const x0 = i * cw + cw * 0.1, W = cw * 0.8, L = h * c.l, n = 12; const X = (k) => x0 + W * k, wave = (k) => Math.sin(t * 1.3 + c.ph + k * 5) * h * 0.012; g.globalAlpha = 0.93; g.fillStyle = C[i % 5]; g.beginPath(); for (let k = 0; k <= n; k++) g.lineTo(X(k / n), rope(X(k / n))); for (let k = n; k >= 0; k--) g.lineTo(X(k / n) + Math.sin(t + c.ph) * 5, rope(X(k / n)) + L + wave(k / n)); g.closePath(); g.fill(); for (let k = 0; k < n; k++) { const s = Math.sin(t * 1.3 + c.ph + k / n * 5); g.globalAlpha = 0.12 * Math.abs(s); g.fillStyle = s > 0 ? '#ffffff' : '#000000'; g.beginPath(); g.moveTo(X(k / n), rope(X(k / n))); g.lineTo(X((k + 1) / n), rope(X((k + 1) / n))); g.lineTo(X((k + 1) / n) + Math.sin(t + c.ph) * 5, rope(X((k + 1) / n)) + L + wave((k + 1) / n)); g.lineTo(X(k / n) + Math.sin(t + c.ph) * 5, rope(X(k / n)) + L + wave(k / n)); g.closePath(); g.fill(); } g.globalAlpha = 0.45; g.fillStyle = '#ffffff'; const py = rope(X(0.5)) + L * 0.55, pr = Math.min(W, L) * 0.17; if (i % 3 === 0) for (const q of [-1, 0, 1]) { g.beginPath(); g.arc(X(0.5) + q * pr * 1.8, py + wave(0.5), pr * 0.6, 0, 6.283); g.fill(); } else if (i % 3 === 1) { g.strokeStyle = '#ffffff'; g.lineWidth = pr * 0.3; for (const q of [1, 0.5]) { g.beginPath(); g.arc(X(0.5), py + wave(0.5), pr * 1.3 * q, 0, 6.283); g.stroke(); } } else for (let q = 0; q < 3; q++) g.fillRect(x0 + W * 0.08, rope(X(0.5)) + L * (0.3 + q * 0.22), W * 0.84, L * 0.07); g.globalAlpha = 1; g.fillStyle = '#c99a62'; for (const k of [0.1, 0.9]) g.fillRect(X(k) - 3, rope(X(k)) - m * 0.012, 6, m * 0.035); });
      },
    },
    // Pop-up: a paper kingdom that stands up out of the page
    popup: {
      init() { S = { k: KP.settings.data().video.reduceMotion ? 1 : 0, c: Array.from({ length: 5 }, (_, i) => ({ x: (i + R()) / 5 * w, y: rnd(0.08, 0.34) * h, v: rnd(5, 11), s: rnd(0.7, 1.3) })) }; },
      update(dt) { S.k = Math.min(1, S.k + dt * 0.45); for (const c of S.c) { c.x += c.v * dt; if (c.x > w + h * 0.2) c.x = -h * 0.2; } },
      draw() {
        const m = Math.min(w, h), up = (d) => { const k = Math.max(0, Math.min(1, S.k * 1.8 - d)), e = 1 - Math.pow(1 - k, 3); return e + Math.sin(k * Math.PI) * 0.08; };
        const sun = h * 0.3 + Math.sin(t * 0.5) * h * 0.012; g.globalAlpha = 0.5; g.strokeStyle = '#8a6b4a'; g.lineWidth = 1; g.beginPath(); g.moveTo(w * 0.22, 0); g.lineTo(w * 0.22, sun - m * 0.1); g.stroke(); g.save(); g.translate(w * 0.22, sun); g.rotate(Math.sin(t * 0.4) * 0.15); g.globalAlpha = 0.95; g.fillStyle = colors.a; for (let i = 0; i < 12; i++) { g.rotate(0.5236); g.beginPath(); g.moveTo(-m * 0.02, -m * 0.085); g.lineTo(0, -m * 0.13); g.lineTo(m * 0.02, -m * 0.085); g.closePath(); g.fill(); } g.beginPath(); g.arc(0, 0, m * 0.08, 0, 6.283); g.fill(); g.restore();
        for (const c of S.c) { const s = c.s * m * 0.06; g.globalAlpha = 0.4; g.strokeStyle = '#8a6b4a'; g.lineWidth = 1; g.beginPath(); g.moveTo(c.x, 0); g.lineTo(c.x, c.y); g.stroke(); const blob = (dx, dy) => { g.beginPath(); g.arc(c.x - s + dx, c.y + dy, s * 0.6, 0, 6.283); g.arc(c.x + dx, c.y - s * 0.25 + dy, s * 0.85, 0, 6.283); g.arc(c.x + s + dx, c.y + dy, s * 0.6, 0, 6.283); g.fill(); }; g.globalAlpha = 0.16; g.fillStyle = '#000000'; blob(4, 5); g.globalAlpha = 1; g.fillStyle = '#fffaf0'; blob(0, 0); }
        const layer = (y, col, d, f) => { const k = up(d); g.save(); g.translate(0, h); g.scale(1, k); g.translate(0, -h); for (const s of [1, 0]) { g.globalAlpha = s ? 0.2 : 1; g.fillStyle = s ? '#000000' : col; g.save(); if (s) g.translate(5, -4); f(y, s); g.restore(); } g.restore(); };
        const hill = (y, n, ph, amp) => { g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 12; x += 12) g.lineTo(x, y * h - Math.abs(Math.sin(x / w * n + ph)) * amp * h); g.lineTo(w + 12, h); g.closePath(); g.fill(); };
        layer(0.8, '#9db7cf', 0, (y) => hill(y, 7, 0.4, 0.24));
        layer(0, colors.b, 0.25, (y, s) => { const x = w * 0.6, b = h * 0.8, u = m * 0.07, tw = (q, W, H) => { g.fillRect(x + q - W / 2, b - H, W, H + h * 0.1); for (let i = 0; i < 3; i++) g.fillRect(x + q - W / 2 + i * W * 0.38, b - H - u * 0.2, W * 0.24, u * 0.22); }; tw(0, u * 4, u * 1.7); tw(-u * 2, u * 1.1, u * 2.9); tw(u * 2, u * 1.1, u * 2.9); tw(0, u * 1.3, u * 4.1); if (!s) { g.fillStyle = colors.a; for (const [q, H] of [[-2, 3.1], [2, 3.1], [0, 4.3]]) { g.beginPath(); g.moveTo(x + (q - 0.75) * u, b - H * u); g.lineTo(x + q * u, b - (H + 1.3) * u); g.lineTo(x + (q + 0.75) * u, b - H * u); g.closePath(); g.fill(); g.fillRect(x + q * u - 1, b - (H + 1.8) * u, 2, u * 0.6); g.beginPath(); g.moveTo(x + q * u, b - (H + 1.8) * u); g.lineTo(x + q * u + u * 0.5, b - (H + 1.65 + Math.sin(t * 3) * 0.04) * u); g.lineTo(x + q * u, b - (H + 1.5) * u); g.closePath(); g.fill(); } g.fillStyle = '#3b2a3f'; g.beginPath(); g.arc(x, b - u * 0.7, u * 0.45, Math.PI, 0); g.fillRect(x - u * 0.45, b - u * 0.7, u * 0.9, u); g.fill(); for (const [q, H] of [[-2, 2.2], [2, 2.2], [0, 3.2]]) g.fillRect(x + q * u - u * 0.1, b - H * u, u * 0.2, u * 0.4); } });
        layer(0.88, '#7ea86b', 0.45, (y) => hill(y, 5, 1.4, 0.13));
        layer(0, '#4f7f52', 0.6, () => { for (let i = 0; i < 9; i++) { const x = (i * 0.117 + 0.03) * w, b = h * (0.93 + (i % 3) * 0.02), s = m * (0.05 + (i % 4) * 0.012); g.fillRect(x - s * 0.1, b - s * 0.3, s * 0.2, s * 0.6); for (const q of [0, 0.55, 1.05]) { g.beginPath(); g.moveTo(x - s * (0.7 - q * 0.2), b - s * (0.3 + q)); g.lineTo(x, b - s * (1.2 + q)); g.lineTo(x + s * (0.7 - q * 0.2), b - s * (0.3 + q)); g.closePath(); g.fill(); } } });
        layer(0.98, '#5f9157', 0.75, (y) => hill(y, 8, 0.2, 0.06));
      },
    },
    // Dig: layers of earth with bones, shells and treasure, and a lamp passing over them
    strata: {
      init() { const K = ['bone', 'shell', 'coin', 'gem', 'skull', 'key', 'pot']; S = { it: Array.from({ length: Math.round(22 * amount()) + 9 }, (_, i) => ({ k: K[i % K.length], x: R() * w, y: rnd(0.3, 0.97) * h, r: R() * 6.28, s: rnd(0.02, 0.038) * Math.min(w, h), ph: R() * 6.28 })), p: Array.from({ length: Math.round(140 * amount()) + 30 }, () => ({ x: R() * w, y: rnd(0.2, 1) * h, s: rnd(1.5, 5) })) }; },
      update() {},
      draw() {
        const L = ['#6f4a2c', '#8a5c34', '#5d3d2b', '#74523a', '#4a3228', '#33262a'], Y = (i, x) => h * (0.17 + i * 0.145) + Math.sin(x / w * (5 + i) + i * 1.9) * h * 0.022 + Math.sin(x / w * 17 + i) * h * 0.006;
        g.globalAlpha = 1; L.forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 14; x += 14) g.lineTo(x, Y(i, x)); g.lineTo(w + 14, h); g.closePath(); g.fill(); }); g.fillStyle = '#6fa04e'; g.beginPath(); g.moveTo(0, Y(0, 0) - h * 0.02); for (let x = 0; x <= w + 14; x += 14) g.lineTo(x, Y(0, x) - h * 0.02); for (let x = w + 14; x >= 0; x -= 7) g.lineTo(x, Y(0, x) + h * 0.012 * (Math.round(x / 7) % 2 ? 1 : 0.2)); g.closePath(); g.fill();
        g.fillStyle = '#000000'; for (const p of S.p) { g.globalAlpha = 0.16; g.beginPath(); g.ellipse(p.x, Math.max(p.y, Y(0, p.x) + 8), p.s * 1.4, p.s * 0.8, 0.3, 0, 6.283); g.fill(); }
        const lx = w * 0.5 + Math.sin(t * 0.33) * w * 0.38, ly = h * 0.6 + Math.sin(t * 0.47) * h * 0.24, reach = Math.min(w, h) * 0.45; glowDot(lx, ly, reach, colors.a, 0.45);
        for (const q of S.it) { const near = Math.max(0, 1 - Math.hypot(q.x - lx, q.y - ly) / reach), s = q.s; g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.globalAlpha = 0.5 + near * 0.5; g.fillStyle = '#e8dcc0'; g.strokeStyle = '#e8dcc0'; g.lineWidth = s * 0.3; g.lineCap = 'round';
          if (q.k === 'bone') { g.beginPath(); g.moveTo(-s, 0); g.lineTo(s, 0); g.stroke(); for (const x of [-1, 1]) for (const y of [-1, 1]) { g.beginPath(); g.arc(x * s * 1.1, y * s * 0.22, s * 0.27, 0, 6.283); g.fill(); } } else if (q.k === 'shell') { g.lineWidth = s * 0.22; g.strokeStyle = '#d9b48c'; g.beginPath(); for (let i = 0; i < 44; i++) g.lineTo(Math.cos(i * 0.36) * s * (i / 34), Math.sin(i * 0.36) * s * (i / 34)); g.stroke(); } else if (q.k === 'coin') { g.fillStyle = '#e0b040'; g.beginPath(); g.ellipse(0, 0, s * 0.75, s * 0.6, 0, 0, 6.283); g.fill(); g.strokeStyle = '#8a6214'; g.lineWidth = s * 0.12; g.beginPath(); g.ellipse(0, 0, s * 0.48, s * 0.36, 0, 0, 6.283); g.stroke(); } else if (q.k === 'gem') { g.fillStyle = q.ph > 3 ? '#4fd0c4' : '#d0506a'; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.7, 0); g.lineTo(0, s); g.lineTo(-s * 0.7, 0); g.closePath(); g.fill(); g.globalAlpha *= 0.5; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.2, 0); g.lineTo(-s * 0.7, 0); g.closePath(); g.fill(); } else if (q.k === 'skull') { g.beginPath(); g.arc(0, -s * 0.15, s * 0.75, 0, 6.283); g.fill(); g.fillRect(-s * 0.4, s * 0.3, s * 0.8, s * 0.5); g.fillStyle = '#2a1c18'; for (const x of [-0.3, 0.3]) { g.beginPath(); g.arc(x * s, -s * 0.1, s * 0.19, 0, 6.283); g.fill(); } } else if (q.k === 'key') { g.strokeStyle = '#d8a840'; g.lineWidth = s * 0.2; g.beginPath(); g.arc(-s * 0.7, 0, s * 0.36, 0, 6.283); g.moveTo(-s * 0.3, 0); g.lineTo(s, 0); g.moveTo(s * 0.7, 0); g.lineTo(s * 0.7, s * 0.34); g.moveTo(s * 0.95, 0); g.lineTo(s * 0.95, s * 0.26); g.stroke(); } else { g.fillStyle = '#c06f44'; g.beginPath(); g.ellipse(0, s * 0.15, s * 0.7, s * 0.75, 0, 0, 6.283); g.fill(); g.fillRect(-s * 0.32, -s * 0.95, s * 0.64, s * 0.6); g.fillRect(-s * 0.5, -s * 1.05, s, s * 0.22); g.strokeStyle = '#f0d9a8'; g.lineWidth = s * 0.12; g.beginPath(); g.moveTo(-s * 0.62, s * 0.1); for (let i = 0; i <= 6; i++) g.lineTo(-s * 0.62 + i * s * 0.207, s * (i % 2 ? -0.05 : 0.15)); g.stroke(); }
          g.restore(); if (near > 0.3) { const tw = Math.max(0, Math.sin(t * 3 + q.ph)) * near; g.globalAlpha = tw; g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; const r = s * 0.8 * tw; g.beginPath(); g.moveTo(q.x + s * 0.4 - r, q.y - s * 0.4); g.lineTo(q.x + s * 0.4 + r, q.y - s * 0.4); g.moveTo(q.x + s * 0.4, q.y - s * 0.4 - r); g.lineTo(q.x + s * 0.4, q.y - s * 0.4 + r); g.stroke(); } }
        const u = Math.min(w, h) * 0.022; g.globalAlpha = 1; g.fillStyle = '#3a2a1c'; g.fillRect(lx - u, ly - u * 1.5, u * 2, u * 0.4); g.fillRect(lx - u, ly + u * 1.1, u * 2, u * 0.45); g.fillStyle = '#fff0b8'; g.fillRect(lx - u * 0.75, ly - u * 1.1, u * 1.5, u * 2.2); g.fillStyle = colors.b; g.beginPath(); g.ellipse(lx, ly + u * 0.2, u * 0.3, u * (0.6 + 0.1 * Math.sin(t * 9)), 0, 0, 6.283); g.fill(); g.strokeStyle = '#3a2a1c'; g.lineWidth = 2; g.beginPath(); g.arc(lx, ly - u * 1.5, u * 0.8, Math.PI, 0); g.stroke();
      },
    },
    // Lantern dragon: a long dragon of paper lanterns flies through the night
    drake: {
      init() { S = { st: Array.from({ length: Math.round(70 * amount()) + 20 }, () => ({ x: R() * w, y: R() * h * 0.8, s: rnd(0.8, 2), ph: R() * 6.28 })), sp: [], n: 0 }; },
      at: (q) => [w * (0.5 + 0.4 * Math.sin(q * 0.31) + 0.06 * Math.sin(q * 1.3)), h * (0.45 + 0.24 * Math.sin(q * 0.53 + 1) + 0.06 * Math.cos(q * 1.1))],
      update(dt) { S.n -= dt; if (S.n <= 0) { S.n = 0.08; const [x, y] = SCENES.drake.at(t - R() * 5); S.sp.push({ x, y, a: 1, vx: rnd(-8, 8), vy: rnd(4, 18) }); } for (const p of S.sp) { p.x += p.vx * dt; p.y += p.vy * dt; p.a -= dt * 0.5; } S.sp = S.sp.filter((p) => p.a > 0); },
      draw() {
        const A = SCENES.drake.at, m = Math.min(w, h), N = 26, gap = 0.19;
        for (const s of S.st) { g.globalAlpha = 0.35 + 0.35 * Math.sin(t * 1.2 + s.ph); g.fillStyle = '#ffffff'; g.fillRect(s.x, s.y, s.s, s.s); }
        for (let i = 0; i < 3; i++) { g.globalAlpha = 0.85; g.fillStyle = ['#27305c', '#1b2247', '#111733'][i]; g.beginPath(); g.moveTo(0, h); const n = 8 + i * 3; for (let k = 0; k <= n; k++) g.lineTo(k / n * w, h * (0.78 + i * 0.08) - (k % 2 ? 1 : 0.2) * h * (0.13 - i * 0.03) * (0.6 + 0.4 * Math.sin(k * 2.3 + i))); g.lineTo(w, h); g.closePath(); g.fill(); }
        for (const p of S.sp) { g.globalAlpha = p.a * 0.8; g.fillStyle = '#ffe39a'; g.fillRect(p.x, p.y, 2, 2); }
        const pts = Array.from({ length: N }, (_, i) => A(t - i * gap));
        for (let i = N - 1; i >= 1; i--) { const [x, y] = pts[i], [px, py] = pts[i - 1], k = 1 - i / N, r = m * (0.014 + 0.026 * Math.pow(k, 0.6)), a = Math.atan2(py - y, px - x); glowDot(x, y, r * 2.4, colors.a, 0.22); g.save(); g.translate(x, y); g.rotate(a); g.globalAlpha = 0.97; g.fillStyle = i % 2 ? colors.b : colors.a; g.beginPath(); g.ellipse(0, 0, r * 1.05, r, 0, 0, 6.283); g.fill(); g.globalAlpha = 0.6; g.fillStyle = '#fff3c4'; g.beginPath(); g.ellipse(0, r * 0.1, r * 0.45, r * 0.6, 0, 0, 6.283); g.fill(); g.globalAlpha = 0.95; g.fillStyle = '#ffd76a'; g.beginPath(); g.moveTo(-r * 0.5, -r * 0.85); g.lineTo(-r * 0.15, -r * 1.5); g.lineTo(r * 0.45, -r * 0.85); g.closePath(); g.fill(); g.strokeStyle = '#7a1a12'; g.globalAlpha = 0.35; g.lineWidth = 1; for (const q of [-0.5, 0, 0.5]) { g.beginPath(); g.ellipse(q * r, 0, r * 0.12, r * 0.85, 0, 0, 6.283); g.stroke(); } g.restore(); if (i === N - 1) { g.globalAlpha = 0.9; g.fillStyle = '#ffd76a'; for (const q of [-0.5, 0, 0.5]) { g.save(); g.translate(x, y); g.rotate(a + Math.PI + q + Math.sin(t * 4) * 0.2); g.beginPath(); g.ellipse(r * 1.6, 0, r * 1.5, r * 0.4, 0, 0, 6.283); g.fill(); g.restore(); } } }
        { const [x, y] = pts[0], [nx, ny] = A(t + 0.05), a = Math.atan2(ny - y, nx - x), s = m * 0.058, flip = Math.cos(a) < 0 ? -1 : 1; glowDot(x, y, s * 3, colors.a, 0.35); g.save(); g.translate(x, y); g.rotate(a); g.scale(1, flip);
          g.globalAlpha = 0.95; g.fillStyle = '#ffd76a'; for (let i = 0; i < 6; i++) { g.save(); g.rotate(2.2 + i * 0.35 + Math.sin(t * 3 + i) * 0.1); g.beginPath(); g.ellipse(s * 0.9, 0, s * 0.6, s * 0.17, 0, 0, 6.283); g.fill(); g.restore(); }
          g.fillStyle = colors.b; g.beginPath(); g.moveTo(-s * 0.8, -s * 0.6); g.quadraticCurveTo(s * 0.2, -s * 0.95, s * 0.6, -s * 0.4); g.lineTo(s * 1.5, -s * 0.3); g.quadraticCurveTo(s * 1.75, -s * 0.05, s * 1.45, s * 0.12); g.lineTo(s * 0.6, s * 0.14); g.quadraticCurveTo(0, s * 0.8, -s * 0.8, s * 0.55); g.closePath(); g.fill(); g.fillStyle = colors.a; g.beginPath(); g.moveTo(s * 0.4, s * 0.2); g.lineTo(s * 1.3, s * (0.34 + 0.08 * Math.sin(t * 2))); g.lineTo(s * 0.5, s * 0.6); g.closePath(); g.fill(); g.fillStyle = '#ffffff'; for (const q of [0.75, 1, 1.25]) { g.beginPath(); g.moveTo(q * s, s * 0.1); g.lineTo((q + 0.1) * s, s * 0.28); g.lineTo((q + 0.18) * s, s * 0.1); g.closePath(); g.fill(); }
          g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(s * 0.3, -s * 0.3, s * 0.2, 0, 6.283); g.fill(); g.fillStyle = '#1b0b12'; g.beginPath(); g.arc(s * 0.36, -s * 0.28, s * 0.1, 0, 6.283); g.fill(); g.strokeStyle = '#ffd76a'; g.lineWidth = s * 0.13; g.lineCap = 'round'; for (const q of [0, 0.35]) { g.beginPath(); g.moveTo(-s * (0.2 + q), -s * 0.65); g.quadraticCurveTo(-s * (0.5 + q), -s * 1.3, -s * (1.1 + q), -s * 1.25); g.stroke(); } g.lineWidth = s * 0.06; g.beginPath(); g.moveTo(s * 1.4, -s * 0.1); for (let i = 1; i <= 8; i++) g.lineTo(s * (1.4 - i * 0.22), s * (0.2 + 0.06 * i) + Math.sin(t * 4 - i * 0.7) * s * 0.12); g.stroke(); g.restore(); }
      },
    },
    // ---- K6-Q: fifteen more ----
    // Butterflies: butterflies wander over a meadow of nodding flowers
    butterflies: {
      init() { const m = Math.min(w, h); S = { b: Array.from({ length: Math.round(9 * amount()) + 4 }, (_, i) => ({ x: R() * w, y: rnd(0.1, 0.7) * h, a: R() * 6.28, n: 0, v: rnd(0.05, 0.09) * m, s: rnd(0.022, 0.038) * m, ph: R() * 6.28, c: i % 4 })), f: Array.from({ length: Math.round(26 * amount()) + 12 }, () => ({ x: R() * w, k: R(), hg: rnd(0.06, 0.16) * h, c: Math.floor(R() * 4), ph: R() * 6.28 })).sort((p, q) => p.k - q.k) }; },
      update(dt) { for (const b of S.b) { b.n += (R() - 0.5) * 3 * dt; b.n *= 0.98; b.a += b.n * dt + Math.sin(t * 0.7 + b.ph) * 0.6 * dt; b.x += Math.cos(b.a) * b.v * dt; b.y += Math.sin(b.a) * b.v * 0.6 * dt + Math.sin(t * 5 + b.ph) * 6 * dt; if (b.y < h * 0.05) b.a = Math.abs(b.a); if (b.y > h * 0.8) b.a = -Math.abs(b.a); const o = b.s * 3; if (b.x < -o) b.x = w + o; if (b.x > w + o) b.x = -o; } },
      draw() {
        const col = [colors.a, colors.b, '#ffd23f', '#ffffff'];
        for (let i = 0; i < 2; i++) { g.globalAlpha = 0.55 + i * 0.25; g.fillStyle = ['#9fd38a', '#76bb67'][i]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, h * (0.72 + i * 0.1) + Math.sin(x / w * (4 + i * 3) + i) * h * 0.035); g.lineTo(w, h); g.closePath(); g.fill(); }
        for (const f of S.f) { const by = h * (0.84 + f.k * 0.14), sw = Math.sin(t * 1.3 + f.ph) * f.hg * 0.12, x = f.x + sw, y = by - f.hg, r = Math.max(2, f.hg * 0.12);
          g.globalAlpha = 0.9; g.strokeStyle = '#3f8a3e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(f.x, by); g.quadraticCurveTo(f.x, by - f.hg * 0.5, x, y); g.stroke();
          g.fillStyle = col[f.c]; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + Math.cos(k * 1.2566) * r, y + Math.sin(k * 1.2566) * r, r * 0.8, 0, 6.283); g.fill(); } g.fillStyle = '#7a4b12'; g.beginPath(); g.arc(x, y, r * 0.6, 0, 6.283); g.fill(); }
        for (const b of S.b) { const s = b.s, fl = 0.25 + 0.75 * Math.abs(Math.sin(t * 9 + b.ph)); g.save(); g.translate(b.x, b.y); g.rotate(Math.cos(b.a) < 0 ? -0.2 : 0.2);
          g.globalAlpha = 0.95; for (const q of [-1, 1]) { g.save(); g.scale(q * fl, 1); g.fillStyle = col[b.c]; g.beginPath(); g.ellipse(s * 0.55, -s * 0.35, s * 0.6, s * 0.45, -0.5, 0, 6.283); g.fill(); g.fillStyle = col[(b.c + 1) % 4]; g.beginPath(); g.ellipse(s * 0.45, s * 0.35, s * 0.4, s * 0.3, 0.5, 0, 6.283); g.fill(); g.restore(); }
          g.fillStyle = '#2a1c12'; g.beginPath(); g.ellipse(0, 0, s * 0.1, s * 0.5, 0, 0, 6.283); g.fill(); g.strokeStyle = '#2a1c12'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -s * 0.45); g.lineTo(-s * 0.2, -s * 0.8); g.moveTo(0, -s * 0.45); g.lineTo(s * 0.2, -s * 0.8); g.stroke(); g.restore(); }
      },
    },
    // Windmills: windmills turn over striped fields of tulips
    windmills: {
      init() { const m = Math.min(w, h); S = { c: Array.from({ length: 5 }, () => ({ x: R() * w, y: rnd(0.05, 0.3) * h, s: rnd(0.08, 0.14) * m, v: rnd(6, 14) })), m: [[0.18, 1], [0.52, 0.7], [0.8, 0.85]].map(([x, k], i) => ({ x: x * w, k, sp: 0.5 + i * 0.13 })) }; },
      update(dt) { for (const c of S.c) { c.x += c.v * dt; if (c.x > w + c.s * 3) c.x = -c.s * 3; } },
      draw() {
        const m = Math.min(w, h), hz = h * 0.58, tul = [colors.a, colors.b, '#ffd23f', '#ffffff', '#e8553a'];
        g.fillStyle = '#ffffff'; for (const c of S.c) { g.globalAlpha = 0.5; g.beginPath(); for (const [dx, r] of [[-0.6, 0.45], [0, 0.65], [0.65, 0.5]]) { g.moveTo(c.x + dx * c.s + r * c.s, c.y); g.arc(c.x + dx * c.s, c.y, r * c.s, 0, 6.283); } g.fill(); }
        g.globalAlpha = 1; g.fillStyle = '#8cc56b'; g.fillRect(0, hz, w, h - hz);
        const rows = 9; for (let i = 0; i < rows; i++) { const y0 = hz + (h - hz) * Math.pow(i / rows, 1.6), y1 = hz + (h - hz) * Math.pow((i + 1) / rows, 1.6); g.fillStyle = i % 2 ? '#5f9e47' : tul[i % 5]; g.globalAlpha = i % 2 ? 0.9 : 0.85; g.beginPath(); g.moveTo(0, y0); g.lineTo(w, y0); g.lineTo(w, y1); g.lineTo(0, y1); g.closePath(); g.fill();
          if (!(i % 2) && i > 2) { g.globalAlpha = 0.9; g.fillStyle = tul[(i + 2) % 5]; const step = Math.max(10, (y1 - y0) * 1.4); for (let x = (i * 7) % step; x < w; x += step) { const sw = Math.sin(t * 1.5 + x * 0.05) * (y1 - y0) * 0.08; g.beginPath(); g.ellipse(x + sw, (y0 + y1) / 2, (y1 - y0) * 0.22, (y1 - y0) * 0.3, 0, 0, 6.283); g.fill(); } } }
        for (const M of S.m) { const s = m * 0.2 * M.k, x = M.x, by = hz + s * 0.25, ty = by - s * 1.1;
          g.globalAlpha = 1; g.fillStyle = '#6b4a35'; g.beginPath(); g.moveTo(x - s * 0.28, by); g.lineTo(x - s * 0.16, ty); g.lineTo(x + s * 0.16, ty); g.lineTo(x + s * 0.28, by); g.closePath(); g.fill();
          g.fillStyle = '#3c2a1f'; g.beginPath(); g.moveTo(x - s * 0.22, ty); g.lineTo(x, ty - s * 0.25); g.lineTo(x + s * 0.22, ty); g.closePath(); g.fill(); g.fillStyle = '#f2e3c2'; g.fillRect(x - s * 0.06, by - s * 0.25, s * 0.12, s * 0.25); g.fillRect(x - s * 0.05, ty + s * 0.3, s * 0.1, s * 0.1);
          g.save(); g.translate(x, ty + s * 0.05); g.rotate(t * M.sp); for (let k = 0; k < 4; k++) { g.rotate(1.5708); g.globalAlpha = 0.95; g.strokeStyle = '#3c2a1f'; g.lineWidth = Math.max(1.5, s * 0.03); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * 0.95); g.stroke(); g.fillStyle = '#fbf3e2'; g.fillRect(s * 0.02, -s * 0.92, s * 0.16, s * 0.7); g.strokeStyle = '#c9b48f'; g.lineWidth = 1; for (let j = 1; j < 4; j++) { g.beginPath(); g.moveTo(s * 0.02, -s * (0.22 + j * 0.17)); g.lineTo(s * 0.18, -s * (0.22 + j * 0.17)); g.stroke(); } } g.fillStyle = '#3c2a1f'; g.beginPath(); g.arc(0, 0, s * 0.05, 0, 6.283); g.fill(); g.restore(); }
      },
    },
    // Paper planes: paper planes loop over ruled paper, leaving dotted trails
    planes: {
      init() { const m = Math.min(w, h); S = { p: Array.from({ length: Math.round(5 * amount()) + 3 }, (_, i) => ({ x: R() * w, y: rnd(0.15, 0.85) * h, v: rnd(0.12, 0.2) * m, ph: R() * 6.28, f: rnd(0.4, 0.9), am: rnd(0.04, 0.12) * h, s: rnd(0.06, 0.09) * m, c: i % 2, tr: [] })) }; },
      update(dt) { for (const p of S.p) { p.x += p.v * dt; p.tr.push([p.x, SCENES.planes.y(p)]); if (p.tr.length > 50) p.tr.shift(); if (p.x > w + p.s * 4) { p.x = -p.s * 4; p.tr.length = 0; p.y = rnd(0.15, 0.85) * h; } } },
      y: (p) => p.y + Math.sin(t * p.f + p.ph) * p.am,
      draw() {
        g.globalAlpha = 0.25; g.strokeStyle = colors.b; g.lineWidth = 1; const gap = Math.max(18, h / 22); for (let y = gap; y < h; y += gap) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.globalAlpha = 0.35; g.strokeStyle = '#e05a5a'; g.beginPath(); g.moveTo(w * 0.08, 0); g.lineTo(w * 0.08, h); g.stroke();
        for (const p of S.p) { g.fillStyle = p.c ? colors.a : colors.b; for (let i = 0; i < p.tr.length; i += 3) { g.globalAlpha = 0.5 * i / p.tr.length; g.beginPath(); g.arc(p.tr[i][0], p.tr[i][1], 1.6, 0, 6.283); g.fill(); }
          const y = SCENES.planes.y(p), dy = Math.cos(t * p.f + p.ph) * p.am * p.f / p.v, s = p.s; g.save(); g.translate(p.x, y); g.rotate(Math.atan(dy));
          g.globalAlpha = 0.2; g.fillStyle = '#1d2a44'; g.beginPath(); g.moveTo(s * 1.2 + 5, 8); g.lineTo(-s + 5, -s * 0.55 + 8); g.lineTo(-s + 5, s * 0.45 + 8); g.closePath(); g.fill(); g.globalAlpha = 0.97; g.fillStyle = '#ffffff'; g.strokeStyle = '#1d2a44'; g.lineWidth = 1; g.beginPath(); g.moveTo(s * 1.2, 0); g.lineTo(-s, -s * 0.55); g.lineTo(-s * 0.55, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#c9d3e3'; g.beginPath(); g.moveTo(s * 1.2, 0); g.lineTo(-s, s * 0.45); g.lineTo(-s * 0.55, 0); g.closePath(); g.fill(); g.stroke();
          g.strokeStyle = p.c ? colors.a : colors.b; g.lineWidth = 1.2; g.beginPath(); g.moveTo(s * 1.2, 0); g.lineTo(-s * 0.55, 0); g.stroke(); g.restore(); }
      },
    },
    // Balloons: hot-air balloons drift up over the hills
    balloons: {
      init() { const m = Math.min(w, h); S = { b: Array.from({ length: Math.round(6 * amount()) + 3 }, (_, i) => ({ x: R() * w, y: R() * h, v: rnd(0.025, 0.05) * m, s: rnd(0.05, 0.1) * m, ph: R() * 6.28, c: i % 4 })).sort((p, q) => p.s - q.s), fl: 0 }; },
      update(dt) { for (const b of S.b) { b.y -= b.v * dt; b.x += Math.sin(t * 0.25 + b.ph) * 6 * dt + 4 * dt; if (b.y < -b.s * 3) { b.y = h + b.s * 2; b.x = R() * w; } if (b.x > w + b.s * 2) b.x = -b.s * 2; } },
      draw() {
        const pal = [[colors.a, '#fff4dc'], [colors.b, '#ffd23f'], ['#ffd23f', '#7a5cff'], ['#3fae6a', '#ffffff']];
        glowDot(w * 0.2, h * 0.25, Math.min(w, h) * 0.4, '#fff1c4', 0.35);
        for (let i = 0; i < 3; i++) { g.globalAlpha = 0.5 + i * 0.2; g.fillStyle = ['#b7d4a0', '#8fbf7a', '#6aa35c'][i]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, h * (0.8 + i * 0.06) + Math.sin(x / w * (3 + i * 2) + i * 1.9) * h * 0.04); g.lineTo(w, h); g.closePath(); g.fill(); }
        for (const b of S.b) { const s = b.s, x = b.x, y = b.y, [c1, c2] = pal[b.c]; g.save(); g.translate(x, y); g.rotate(Math.sin(t * 0.8 + b.ph) * 0.05);
          g.globalAlpha = 0.95; for (const [k, c] of [[1, c1], [0.62, c2], [0.24, c1]]) { g.fillStyle = c; g.beginPath(); g.moveTo(-s * 0.32 * k, s * 0.95); g.quadraticCurveTo(-s * 1.05 * k, s * 0.2, -s * 0.9 * k, -s * 0.35); g.ellipse(0, -s * 0.35, s * 0.9 * k, s * 0.9, 0, Math.PI, 0); g.quadraticCurveTo(s * 1.05 * k, s * 0.2, s * 0.32 * k, s * 0.95); g.closePath(); g.fill(); }
          g.globalAlpha = 0.25; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(-s * 0.35, -s * 0.4, s * 0.15, s * 0.35, 0.3, 0, 6.283); g.fill();
          g.globalAlpha = 0.9; g.strokeStyle = '#5a3a22'; g.lineWidth = 1; g.beginPath(); g.moveTo(-s * 0.3, s * 1.0); g.lineTo(-s * 0.18, s * 1.4); g.moveTo(s * 0.3, s * 1.0); g.lineTo(s * 0.18, s * 1.4); g.stroke(); g.fillStyle = '#8a5a32'; g.fillRect(-s * 0.2, s * 1.4, s * 0.4, s * 0.25);
          if (Math.sin(t * 2 + b.ph) > 0.6) glowDot(0, s * 1.15, s * 0.3, '#ffb347', 0.8); g.restore(); }
      },
    },
    // Cable car: little cars ride a cable between snowy peaks
    cablecar: {
      init() { S = { car: [0, 0.5], sn: Array.from({ length: Math.round(40 * amount()) + 10 }, () => ({ x: R() * w, y: R() * h, v: rnd(10, 26), s: rnd(1, 2.5), ph: R() * 6.28 })) }; },
      update(dt) { for (let i = 0; i < S.car.length; i++) S.car[i] = (S.car[i] + dt * 0.045) % 1; for (const s of S.sn) { s.y += s.v * dt; s.x += Math.sin(t + s.ph) * 8 * dt; if (s.y > h) { s.y = -4; s.x = R() * w; } } },
      at: (k) => { const x0 = w * 0.12, y0 = h * 0.7, x1 = w * 0.9, y1 = h * 0.2; return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * h * 0.08]; },
      draw() {
        const m = Math.min(w, h), A = SCENES.cablecar.at;
        for (let i = 0; i < 3; i++) { const n = 5 + i * 2; g.globalAlpha = 1; g.fillStyle = ['#8fa7c9', '#6b84aa', '#4b6188'][i]; g.beginPath(); g.moveTo(0, h); const pk = []; for (let k = 0; k <= n; k++) { const x = k / n * w, y = h * (0.35 + i * 0.16) - (k % 2 ? 1 : 0.25) * h * (0.22 - i * 0.04) * (0.8 + 0.4 * Math.sin(k * 3.1 + i)); g.lineTo(x, y); pk.push([x, y]); } g.lineTo(w, h); g.closePath(); g.fill();
          g.fillStyle = '#f5f8ff'; for (let k = 1; k < pk.length - 1; k++) if (k % 2) { const [x, y] = pk[k], [lx, ly] = pk[k - 1], [rx, ry] = pk[k + 1], q = 0.22; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (lx - x) * q, y + (ly - y) * q); g.lineTo(x + (lx - x) * q * 0.5, y + (ly - y) * q * 0.7); g.lineTo(x, y + (ly - y) * q * 0.5); g.lineTo(x + (rx - x) * q * 0.6, y + (ry - y) * q * 0.75); g.lineTo(x + (rx - x) * q, y + (ry - y) * q); g.closePath(); g.fill(); } }
        g.fillStyle = '#26402e'; for (let x = 0; x < w; x += Math.max(14, m * 0.04)) { const tx = x + ((x * 13) % 9), th = m * (0.06 + ((x * 7) % 5) * 0.01); g.beginPath(); g.moveTo(tx, h - th); g.lineTo(tx + th * 0.32, h); g.lineTo(tx - th * 0.32, h); g.closePath(); g.fill(); }
        g.globalAlpha = 0.9; g.strokeStyle = '#1d2433'; g.lineWidth = 1.5; g.beginPath(); for (let k = 0; k <= 30; k++) { const [x, y] = A(k / 30); if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
        for (const k of [0, 1]) { const [x, y] = A(k); g.fillStyle = '#2f3a4d'; g.fillRect(x - m * 0.008, y, m * 0.016, h - y); g.fillRect(x - m * 0.03, y - m * 0.01, m * 0.06, m * 0.015); }
        for (const [i, k] of S.car.entries()) { const [x, y] = A(k), s = m * 0.035; g.strokeStyle = '#1d2433'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + s * 0.8); g.stroke(); g.fillStyle = i ? colors.b : colors.a; g.globalAlpha = 1; g.fillRect(x - s, y + s * 0.8, s * 2, s * 1.4); g.fillStyle = '#e8f3ff'; g.fillRect(x - s * 0.8, y + s * 1.0, s * 0.7, s * 0.55); g.fillRect(x + s * 0.1, y + s * 1.0, s * 0.7, s * 0.55); }
        for (const s of S.sn) { g.globalAlpha = 0.7; g.fillStyle = '#ffffff'; g.fillRect(s.x, s.y, s.s, s.s); }
      },
    },
    // Acacia: the sun sets behind flat-topped trees, birds fly home
    acacia: {
      init() { S = { b: Array.from({ length: Math.round(5 * amount()) + 2 }, () => ({ x: R() * w, y: rnd(0.12, 0.4) * h, v: rnd(18, 34), n: 3 + Math.floor(R() * 4), ph: R() * 6.28 })), gr: Array.from({ length: Math.round(60 * amount()) + 20 }, () => ({ x: R() * w, k: R(), ph: R() * 6.28 })) }; },
      update(dt) { for (const b of S.b) { b.x -= b.v * dt; if (b.x < -80) { b.x = w + 60; b.y = rnd(0.12, 0.4) * h; } } },
      draw() {
        const m = Math.min(w, h), hz = h * 0.72, sx = w * 0.62, sy = hz - m * 0.05 + Math.sin(t * 0.05) * 2;
        glowDot(sx, sy, m * 0.6, colors.a, 0.35); g.globalAlpha = 0.95; g.fillStyle = '#ffcf6a'; g.beginPath(); g.arc(sx, sy, m * 0.16, 0, 6.283); g.fill();
        g.globalAlpha = 0.35; g.fillStyle = colors.b; for (let k = 0; k < 4; k++) g.fillRect(sx - m * 0.2, sy - m * 0.1 + k * m * 0.045, m * 0.4, m * 0.012);
        g.globalAlpha = 1; g.fillStyle = '#3b1f14'; g.fillRect(0, hz, w, h - hz);
        for (const f of S.gr) { const x = f.x, y = hz + f.k * (h - hz), l = m * (0.015 + f.k * 0.03); g.globalAlpha = 0.7; g.strokeStyle = '#5a2f1a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(t * 1.4 + f.ph) * l * 0.4, y - l); g.stroke(); }
        const tree = (x, s) => { g.globalAlpha = 1; g.fillStyle = '#24120c'; g.strokeStyle = '#24120c'; g.lineWidth = Math.max(2, s * 0.06); g.beginPath(); g.moveTo(x, hz + 2); g.lineTo(x + s * 0.05, hz - s * 0.55); g.lineTo(x - s * 0.35, hz - s * 0.95); g.moveTo(x + s * 0.05, hz - s * 0.55); g.lineTo(x + s * 0.4, hz - s * 0.9); g.stroke(); for (const [dx, rw] of [[-0.45, 0.45], [0.15, 0.6], [0.5, 0.35]]) { g.beginPath(); g.ellipse(x + dx * s, hz - s * 0.98, rw * s, s * 0.12, 0, 0, 6.283); g.fill(); } };
        tree(w * 0.22, m * 0.42); tree(w * 0.86, m * 0.3); tree(w * 0.44, m * 0.16);
        g.strokeStyle = '#2b1610'; g.lineWidth = 1.6; g.globalAlpha = 0.85; for (const b of S.b) for (let i = 0; i < b.n; i++) { const x = b.x + Math.abs(i - (b.n - 1) / 2) * 16, y = b.y + i * 8 - (b.n - 1) * 4, f = Math.sin(t * 7 + b.ph + i) * 3; g.beginPath(); g.moveTo(x - 6, y - f); g.quadraticCurveTo(x - 3, y - 3, x, y); g.quadraticCurveTo(x + 3, y - 3, x + 6, y - f); g.stroke(); }
      },
    },
    // Skyline: city windows light up and go dark, cars stream along the bridge
    skyline: {
      init() { const m = Math.min(w, h); let x = -10; const B = []; while (x < w + 10) { const bw = rnd(0.05, 0.12) * m * 1.4; B.push({ x, bw, bh: rnd(0.2, 0.6) * h, far: R() < 0.4, sp: R() < 0.2, seed: Math.floor(R() * 1e4) }); x += bw + rnd(2, 6); } S = { B: B.sort((p, q) => q.far - p.far), car: Array.from({ length: Math.round(14 * amount()) + 6 }, (_, i) => ({ x: R() * w, d: i % 2 ? 1 : -1, v: rnd(60, 120) })) }; },
      update(dt) { for (const c of S.car) { c.x += c.d * c.v * dt; if (c.x > w + 20) c.x = -20; if (c.x < -20) c.x = w + 20; } },
      draw() {
        const m = Math.min(w, h), road = h * 0.86, tick = Math.floor(t * 0.7);
        glowDot(w * 0.15, h * 0.18, m * 0.25, colors.b, 0.25); g.globalAlpha = 0.9; g.fillStyle = '#f3ecd8'; g.beginPath(); g.arc(w * 0.15, h * 0.18, m * 0.05, 0, 6.283); g.fill();
        for (const b of S.B) { const top = road - b.bh * (b.far ? 1.15 : 1); g.globalAlpha = 1; g.fillStyle = b.far ? '#1d2140' : '#101329'; g.fillRect(b.x, top, b.bw, road - top); if (b.sp) { g.fillRect(b.x + b.bw * 0.45, top - m * 0.08, b.bw * 0.1, m * 0.08); glowDot(b.x + b.bw * 0.5, top - m * 0.08, 5, '#ff4d4d', 0.5 + 0.5 * Math.sin(t * 3)); }
          const cw = Math.max(4, m * 0.012), cols = Math.max(1, Math.floor(b.bw / (cw * 2))), rows = Math.floor((road - top) / (cw * 2.2)); for (let r = 1; r < rows; r++) for (let c = 0; c < cols; c++) { const k = (b.seed + r * 31 + c * 17 + Math.floor((tick + r * 3 + c) / 9) * 97) % 7; if (k < 3) { g.globalAlpha = b.far ? 0.4 : 0.85; g.fillStyle = k ? colors.a : colors.b; g.fillRect(b.x + c * cw * 2 + cw * 0.5, top + r * cw * 2.2, cw, cw * 1.2); } } }
        g.globalAlpha = 1; g.fillStyle = '#0a0c1d'; g.fillRect(0, road, w, h - road); g.fillStyle = '#2a2f55'; g.fillRect(0, road, w, 3); for (let x = 0; x < w; x += m * 0.12) g.fillRect(x, road, 3, h * 0.05);
        for (const c of S.car) { const y = road + (c.d > 0 ? h * 0.03 : h * 0.06); g.globalAlpha = 0.25; g.fillStyle = c.d > 0 ? '#fff3c4' : '#ff5252'; g.fillRect(c.x - (c.d > 0 ? 0 : 40), y - 1, 40, 2); g.globalAlpha = 1; g.beginPath(); g.arc(c.x, y, 2.2, 0, 6.283); g.fill(); }
      },
    },
    // Sonar: a sweep goes round the screen and finds what moves in the deep
    sonar: {
      init() { S = { k: Array.from({ length: Math.round(8 * amount()) + 4 }, () => ({ r: rnd(0.15, 0.95), a: R() * 6.28, v: rnd(-0.08, 0.08), lit: 0, big: R() < 0.2 })) }; },
      update(dt) { const sw = (t * 0.9) % 6.283; for (const k of S.k) { k.a = (k.a + k.v * dt + 6.283) % 6.283; const d = (sw - k.a + 6.283) % 6.283; k.lit = d < 0.08 ? 1 : Math.max(0, k.lit - dt * 0.35); } },
      draw() {
        const m = Math.min(w, h), cx = w * 0.5, cy = h * 0.5, R0 = m * 0.46, sw = (t * 0.9) % 6.283;
        g.globalAlpha = 0.15; g.strokeStyle = colors.a; g.lineWidth = 1; for (let x = 0; x < w; x += m * 0.08) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += m * 0.08) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        g.globalAlpha = 0.5; for (let k = 1; k <= 4; k++) { g.beginPath(); g.arc(cx, cy, R0 * k / 4, 0, 6.283); g.stroke(); } for (let k = 0; k < 12; k++) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(k * 0.5236) * R0, cy + Math.sin(k * 0.5236) * R0); g.stroke(); }
        for (let i = 0; i < 24; i++) { const a = sw - i * 0.03; g.globalAlpha = 0.28 * (1 - i / 24); g.fillStyle = colors.a; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R0, a - 0.03, a); g.closePath(); g.fill(); }
        g.globalAlpha = 0.9; g.strokeStyle = colors.a; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(sw) * R0, cy + Math.sin(sw) * R0); g.stroke();
        for (const k of S.k) if (k.lit > 0.02) { const x = cx + Math.cos(k.a) * k.r * R0, y = cy + Math.sin(k.a) * k.r * R0; glowDot(x, y, m * (k.big ? 0.05 : 0.025), k.big ? colors.b : colors.a, k.lit * 0.8); g.globalAlpha = k.lit; g.fillStyle = '#e9fff4'; g.beginPath(); g.arc(x, y, k.big ? 3.5 : 2, 0, 6.283); g.fill(); }
        g.globalAlpha = 0.8; g.strokeStyle = colors.b; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, R0 + 4, 0, 6.283); g.stroke(); g.fillStyle = colors.a; g.font = Math.round(m * 0.025) + 'px monospace'; g.globalAlpha = 0.6; g.fillText('DEPTH ' + (420 + Math.round(Math.sin(t * 0.2) * 30)) + ' M', cx - R0, cy + R0 + m * 0.035);
      },
    },
    // Dominoes: a long winding line of dominoes falls over, then stands up again
    dominoes: {
      init() { S = { k: 0, wait: 0 }; },
      n: () => 34,
      update(dt) { if (S.wait > 0) { S.wait -= dt; if (S.wait <= 0) S.k = 0; return; } S.k += dt * 9; if (S.k > SCENES.dominoes.n() + 6) S.wait = 2.5; },
      draw() {
        const m = Math.min(w, h), N = SCENES.dominoes.n(), s = m * 0.05, col = [colors.a, colors.b, '#fff4dc', '#2b2b38'];
        g.globalAlpha = 0.07; g.fillStyle = colors.b; for (let i = 0; i < 12; i++) g.fillRect(0, i / 12 * h, w, h / 24);
        const at = (i) => { const k = i / (N - 1); return [w * (0.08 + 0.84 * k), h * (0.55 + 0.22 * Math.sin(k * 6.283 * 1.2))]; };
        const back = S.wait > 0 ? Math.min(1, (2.5 - S.wait) / 0.8) : 0;
        for (let i = 0; i < N; i++) { const [x, y] = at(i), [nx, ny] = at(Math.min(N - 1, i + 1)), dir = Math.atan2(ny - y, nx - x), f = Math.max(0, Math.min(1, S.k - i)) * (1 - back), fall = f * 1.2;
          g.save(); g.translate(x, y); g.globalAlpha = 0.18; g.fillStyle = '#000000'; g.beginPath(); g.ellipse(Math.cos(dir) * s * f, Math.sin(dir) * s * 0.4 * f + s * 0.1, s * 0.35 + s * f * 0.6, s * 0.12, dir, 0, 6.283); g.fill();
          g.scale(1, 1); g.rotate(Math.cos(dir) >= 0 ? fall : -fall); g.globalAlpha = 1; g.fillStyle = col[3]; g.fillRect(-s * 0.3, -s * 1.3, s * 0.6, s * 1.3); g.fillStyle = col[2]; g.fillRect(-s * 0.26, -s * 1.26, s * 0.52, s * 1.22); g.fillStyle = col[i % 2]; g.fillRect(-s * 0.26, -s * 0.66, s * 0.52, s * 0.03);
          const dots = [(i * 3) % 7, (i * 5 + 2) % 7]; for (let hfl = 0; hfl < 2; hfl++) for (let d = 0; d < dots[hfl]; d++) { g.fillStyle = col[3]; g.beginPath(); g.arc(-s * 0.13 + (d % 2) * s * 0.26, -s * (1.12 - hfl * 0.6) + Math.floor(d / 2) * s * 0.14, s * 0.045, 0, 6.283); g.fill(); } g.restore(); }
      },
    },
    // Pinball: a ball bounces among bumpers that light up, the flippers kick it back up
    pinball: {
      init() { const m = Math.min(w, h); S = { b: { x: w * 0.5, y: h * 0.2, vx: m * 0.4, vy: 0 }, bu: [[0.3, 0.3], [0.5, 0.22], [0.7, 0.3], [0.4, 0.48], [0.6, 0.48], [0.5, 0.65]].map(([x, y]) => ({ x: x * w, y: y * h, r: m * 0.06, lit: 0 })), fl: 0, tr: [] }; },
      update(dt) { const m = Math.min(w, h), B = S.b; for (let k = 0; k < 4; k++) { const d = dt / 4; B.vy += m * 0.9 * d; B.x += B.vx * d; B.y += B.vy * d; const r = m * 0.016;
          if (B.x < r) { B.x = r; B.vx = Math.abs(B.vx); } if (B.x > w - r) { B.x = w - r; B.vx = -Math.abs(B.vx); } if (B.y < r) { B.y = r; B.vy = Math.abs(B.vy); }
          for (const u of S.bu) { const dx = B.x - u.x, dy = B.y - u.y, dd = Math.hypot(dx, dy); if (dd < u.r + r && dd > 0) { const nx = dx / dd, ny = dy / dd, sp = Math.max(m * 0.7, Math.hypot(B.vx, B.vy) * 1.02); B.x = u.x + nx * (u.r + r); B.y = u.y + ny * (u.r + r); B.vx = nx * sp; B.vy = ny * sp; u.lit = 1; } }
          if (B.y > h * 0.86) { S.fl = 1; B.y = h * 0.86; B.vy = -m * rnd(1.3, 1.7); B.vx = (w * 0.5 - B.x) * 0.6 + rnd(-1, 1) * m * 0.4; } }
        const sp = Math.hypot(B.vx, B.vy), cap = m * 2.2; if (sp > cap) { B.vx *= cap / sp; B.vy *= cap / sp; } if (!Number.isFinite(B.x + B.y + B.vx + B.vy)) S.b = { x: w * 0.5, y: h * 0.2, vx: m * 0.4, vy: 0 };
        for (const u of S.bu) u.lit = Math.max(0, u.lit - dt * 2); S.fl = Math.max(0, S.fl - dt * 4); S.tr.push([S.b.x, S.b.y]); if (S.tr.length > 14) S.tr.shift(); },
      draw() {
        const m = Math.min(w, h), B = S.b;
        g.globalAlpha = 0.2; g.strokeStyle = colors.a; g.lineWidth = 2; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(w * 0.1 + k * w * 0.16, h * 0.08); g.lineTo(w * 0.1 + k * w * 0.16, h * 0.15); g.stroke(); }
        for (const u of S.bu) { glowDot(u.x, u.y, u.r * 2.2, colors.a, 0.15 + u.lit * 0.5); g.globalAlpha = 1; g.fillStyle = u.lit > 0.3 ? '#ffffff' : colors.b; g.beginPath(); g.arc(u.x, u.y, u.r, 0, 6.283); g.fill(); g.fillStyle = colors.a; g.beginPath(); g.arc(u.x, u.y, u.r * 0.65, 0, 6.283); g.fill(); g.fillStyle = '#fff8e0'; g.beginPath(); g.arc(u.x, u.y, u.r * 0.3, 0, 6.283); g.fill(); g.strokeStyle = '#1a1030'; g.lineWidth = 2; g.beginPath(); g.arc(u.x, u.y, u.r, 0, 6.283); g.stroke(); }
        for (let i = 0; i < 10; i++) { const on = (Math.floor(t * 4) + i) % 5 === 0; g.globalAlpha = on ? 1 : 0.35; g.fillStyle = on ? colors.a : colors.b; g.beginPath(); g.moveTo(w * (0.05 + i * 0.1), h * 0.92); g.lineTo(w * (0.08 + i * 0.1), h * 0.96); g.lineTo(w * (0.02 + i * 0.1), h * 0.96); g.closePath(); g.fill(); }
        for (const q of [-1, 1]) { const px = w * 0.5 + q * m * 0.2, py = h * 0.88, a = q * (0.45 - S.fl * 0.8); g.save(); g.translate(px, py); g.scale(q, 1); g.rotate(q * a); g.globalAlpha = 1; g.fillStyle = colors.b; g.beginPath(); g.moveTo(0, -m * 0.018); g.lineTo(-m * 0.16, -m * 0.006); g.lineTo(-m * 0.16, m * 0.006); g.lineTo(0, m * 0.018); g.closePath(); g.fill(); g.fillStyle = '#fff8e0'; g.beginPath(); g.arc(0, 0, m * 0.014, 0, 6.283); g.fill(); g.restore(); }
        for (let i = 0; i < S.tr.length; i++) { g.globalAlpha = 0.3 * i / S.tr.length; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(S.tr[i][0], S.tr[i][1], m * 0.012, 0, 6.283); g.fill(); }
        g.globalAlpha = 1; const gr = g.createRadialGradient(B.x - m * 0.005, B.y - m * 0.005, 1, B.x, B.y, m * 0.016); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#7b7f8f'); g.fillStyle = gr; g.beginPath(); g.arc(B.x, B.y, m * 0.016, 0, 6.283); g.fill();
      },
    },
    // Mushrooms: glowing mushrooms pulse on the forest floor and let spores drift up
    mushrooms: {
      init() { const m = Math.min(w, h); S = { mu: Array.from({ length: Math.round(12 * amount()) + 6 }, (_, i) => ({ x: R() * w, k: R(), s: rnd(0.03, 0.08) * m, ph: R() * 6.28, c: i % 2 })).sort((p, q) => p.k - q.k), sp: [], n: 0 }; },
      update(dt) { S.n -= dt; if (S.n <= 0 && S.mu.length) { S.n = 0.12; const u = S.mu[Math.floor(R() * S.mu.length)]; S.sp.push({ x: u.x, y: h * (0.78 + u.k * 0.18) - u.s * 1.4, v: rnd(8, 20), a: 1, c: u.c, ph: R() * 6.28 }); } for (const p of S.sp) { p.y -= p.v * dt; p.x += Math.sin(t + p.ph) * 10 * dt; p.a -= dt * 0.15; } S.sp = S.sp.filter((p) => p.a > 0 && p.y > -10); },
      draw() {
        const m = Math.min(w, h);
        for (let i = 0; i < 9; i++) { const x = (i + 0.5) / 9 * w + Math.sin(i * 7.7) * w * 0.03, tw = m * (0.03 + (i % 3) * 0.015); g.globalAlpha = 0.6 + (i % 3) * 0.12; g.fillStyle = ['#1b2a24', '#152119', '#0f1813'][i % 3]; g.fillRect(x - tw / 2, 0, tw, h); }
        g.globalAlpha = 1; g.fillStyle = '#10180f'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, h * 0.78 + Math.sin(x * 0.01) * h * 0.02); g.lineTo(w, h); g.closePath(); g.fill();
        for (const p of S.sp) { g.globalAlpha = p.a * 0.8; g.fillStyle = p.c ? colors.a : colors.b; g.beginPath(); g.arc(p.x, p.y, 1.6, 0, 6.283); g.fill(); }
        for (const u of S.mu) { const x = u.x, by = h * (0.8 + u.k * 0.18), s = u.s, pulse = 0.5 + 0.5 * Math.sin(t * 1.3 + u.ph), c = u.c ? colors.a : colors.b;
          glowDot(x, by - s, s * 2.6, c, 0.15 + pulse * 0.25); g.globalAlpha = 1; g.fillStyle = '#e8e0c8'; g.fillRect(x - s * 0.15, by - s * 1.1, s * 0.3, s * 1.1);
          g.fillStyle = c; g.beginPath(); g.ellipse(x, by - s * 1.05, s * 0.75, s * 0.5, 0, Math.PI, 6.283); g.closePath(); g.fill(); g.globalAlpha = 0.5 + pulse * 0.5; g.fillStyle = '#fffbe6'; for (const [dx, dy, r] of [[-0.35, -0.25, 0.1], [0.1, -0.38, 0.12], [0.4, -0.18, 0.08]]) { g.beginPath(); g.arc(x + dx * s, by - s * 1.05 + dy * s, r * s, 0, 6.283); g.fill(); } }
      },
    },
    // Oven: loaves rise on the shelves, the oven glows, flour floats in the light
    oven: {
      init() { S = { fl: Array.from({ length: Math.round(50 * amount()) + 15 }, () => ({ x: R() * w, y: R() * h, s: rnd(1, 2.5), v: rnd(3, 9), ph: R() * 6.28 })), st: Array.from({ length: 6 }, (_, i) => ({ i, k: R() })) }; },
      update(dt) { for (const f of S.fl) { f.y -= f.v * dt; f.x += Math.sin(t * 0.5 + f.ph) * 5 * dt; if (f.y < -4) { f.y = h + 4; f.x = R() * w; } } for (const s of S.st) { s.k += dt * 0.3; if (s.k > 1) s.k = 0; } },
      draw() {
        const m = Math.min(w, h), cx = w * 0.5, oy = h * 0.92, or = m * 0.32;
        g.globalAlpha = 0.25; g.fillStyle = '#7a3a22'; const bh = Math.max(10, m * 0.04); for (let y = 0, r = 0; y < h; y += bh, r++) for (let x = (r % 2) * bh; x < w; x += bh * 2) g.fillRect(x + 1, y + 1, bh * 2 - 2, bh - 2);
        g.globalAlpha = 1; g.fillStyle = '#4a2416'; g.beginPath(); g.arc(cx, oy, or * 1.15, Math.PI, 0); g.closePath(); g.fill(); g.fillStyle = '#140805'; g.beginPath(); g.arc(cx, oy, or * 0.8, Math.PI, 0); g.closePath(); g.fill();
        const fire = 0.7 + 0.3 * Math.sin(t * 7) * Math.sin(t * 3.3); glowDot(cx, oy, or * 1.2, colors.a, 0.45 * fire); for (let k = 0; k < 7; k++) { const x = cx + (k - 3) * or * 0.15, hh = or * (0.25 + 0.15 * Math.sin(t * 6 + k * 1.7)); g.globalAlpha = 0.85; g.fillStyle = k % 2 ? '#ffb347' : '#ff6b2c'; g.beginPath(); g.moveTo(x - or * 0.09, oy); g.quadraticCurveTo(x, oy - hh * 1.3, x + or * 0.09, oy); g.closePath(); g.fill(); }
        const loaf = (x, y, s, ph) => { const b = 1 + 0.04 * Math.sin(t * 0.8 + ph); g.globalAlpha = 1; g.fillStyle = '#b8692e'; g.beginPath(); g.ellipse(x, y - s * 0.3 * b, s * b, s * 0.45 * b, 0, Math.PI, 6.283); g.closePath(); g.fill(); g.fillStyle = '#e3a45c'; g.beginPath(); g.ellipse(x, y - s * 0.36 * b, s * 0.85 * b, s * 0.3 * b, 0, Math.PI, 6.283); g.closePath(); g.fill(); g.strokeStyle = '#fbe3b4'; g.lineWidth = 1.5; for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x + k * s * 0.35 - s * 0.1, y - s * 0.55 * b); g.lineTo(x + k * s * 0.35 + s * 0.1, y - s * 0.4 * b); g.stroke(); } };
        for (const side of [0, 1]) for (let r = 0; r < 3; r++) { const x0 = side ? w * 0.72 : w * 0.04, sw = w * 0.24, y = h * (0.3 + r * 0.2); g.globalAlpha = 1; g.fillStyle = '#5a3320'; g.fillRect(x0, y, sw, m * 0.015); const n = 3; for (let k = 0; k < n; k++) loaf(x0 + sw * (k + 0.5) / n, y, Math.min(sw / n * 0.4, m * 0.05), side * 9 + r * 3 + k); }
        for (const s of S.st) { const x = (s.i % 2 ? w * 0.84 : w * 0.16) + (s.i % 3 - 1) * w * 0.06, y = h * (0.3 + (s.i % 3) * 0.2) - m * 0.05 - s.k * m * 0.15; g.globalAlpha = 0.3 * (1 - s.k); g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y + m * 0.05); g.quadraticCurveTo(x + Math.sin(t * 2 + s.i) * m * 0.02, y, x, y - m * 0.04); g.stroke(); }
        for (const f of S.fl) { g.globalAlpha = 0.3 + 0.3 * Math.sin(t + f.ph); g.fillStyle = '#fff6e6'; g.fillRect(f.x, f.y, f.s, f.s); }
      },
    },
    // Constellations: lines join the stars into pictures, which fade and give way to new ones
    constellations: {
      init() { S = { st: Array.from({ length: Math.round(110 * amount()) + 30 }, () => ({ x: R() * w, y: R() * h, s: rnd(0.6, 1.8), ph: R() * 6.28 })), c: [], next: 0 }; },
      update(dt) { S.next -= dt; if (S.next <= 0 && S.c.length < Math.round(3 * amount()) + 2) { S.next = rnd(1.5, 3.5); const m = Math.min(w, h), cx = rnd(0.12, 0.88) * w, cy = rnd(0.12, 0.88) * h, n = 5 + Math.floor(R() * 4), p = []; let a = R() * 6.28; for (let i = 0; i < n; i++) { a += rnd(-1.2, 1.2); const last = p.length ? p[p.length - 1] : [cx, cy]; p.push([Math.max(5, Math.min(w - 5, last[0] + Math.cos(a) * rnd(0.05, 0.11) * m)), Math.max(5, Math.min(h - 5, last[1] + Math.sin(a) * rnd(0.05, 0.11) * m))]); } S.c.push({ p, k: 0, life: 1 }); } for (const c of S.c) { if (c.k < c.p.length - 1) c.k = Math.min(c.p.length - 1, c.k + dt * 1.6); else c.life -= dt * 0.12; } S.c = S.c.filter((c) => c.life > 0); },
      draw() {
        for (const s of S.st) { g.globalAlpha = 0.3 + 0.4 * Math.max(0, Math.sin(t * 1.1 + s.ph)); g.fillStyle = '#ffffff'; g.fillRect(s.x, s.y, s.s, s.s); }
        g.globalAlpha = 0.12; g.strokeStyle = colors.b; g.lineWidth = 1; g.beginPath(); g.arc(w * 0.5, h * 1.6, h * 1.25, 0, 6.283); g.stroke(); g.beginPath(); g.arc(w * 0.5, h * 1.6, h * 1.4, 0, 6.283); g.stroke();
        for (const c of S.c) { const a = Math.min(1, c.life * 2); g.strokeStyle = colors.a; g.lineWidth = 1.4; g.globalAlpha = 0.6 * a; g.beginPath(); g.moveTo(c.p[0][0], c.p[0][1]); const whole = Math.floor(c.k); for (let i = 1; i <= whole; i++) g.lineTo(c.p[i][0], c.p[i][1]); if (whole < c.p.length - 1) { const f = c.k - whole, [x0, y0] = c.p[whole], [x1, y1] = c.p[whole + 1]; g.lineTo(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f); } g.stroke();
          for (let i = 0; i <= whole; i++) { glowDot(c.p[i][0], c.p[i][1], 9, colors.a, 0.5 * a); g.globalAlpha = a; g.fillStyle = '#fffbe8'; g.beginPath(); g.arc(c.p[i][0], c.p[i][1], 2.4, 0, 6.283); g.fill(); } }
      },
    },
    // Kaleidoscope: coloured pieces tumble in a mirror, turning slowly
    kaleido: {
      init() { S = { p: Array.from({ length: Math.round(7 * amount()) + 5 }, (_, i) => ({ r: rnd(0.1, 0.95), a: rnd(0, 0.5), s: rnd(0.04, 0.1), v: rnd(-0.25, 0.25), vr: rnd(0.04, 0.12) * (R() < 0.5 ? -1 : 1), sh: i % 3, c: i % 4, ph: R() * 6.28 })) }; },
      update(dt) { for (const p of S.p) { p.a = (p.a + p.v * dt * 0.3 + 0.5236) % 0.5236; p.r += p.vr * dt; if (p.r > 1 || p.r < 0.08) p.vr = -p.vr; p.r = Math.max(0.08, Math.min(1, p.r)); } },
      draw() {
        const m = Math.max(w, h) * 0.62, cx = w * 0.5, cy = h * 0.5, col = [colors.a, colors.b, '#ffd23f', '#ffffff'];
        g.save(); g.translate(cx, cy); g.rotate(t * 0.05);
        for (let k = 0; k < 12; k++) { g.save(); g.rotate(k * 0.5236); if (k % 2) g.scale(1, -1);
          for (const p of S.p) { const x = Math.cos(p.a) * p.r * m, y = Math.sin(p.a) * p.r * m, s = p.s * m; g.globalAlpha = 0.55; g.fillStyle = col[p.c]; g.beginPath(); if (p.sh === 0) g.arc(x, y, s * 0.5, 0, 6.283); else if (p.sh === 1) { g.moveTo(x, y - s * 0.6); g.lineTo(x + s * 0.5, y + s * 0.4); g.lineTo(x - s * 0.5, y + s * 0.4); g.closePath(); } else { g.moveTo(x, y - s * 0.6); g.lineTo(x + s * 0.4, y); g.lineTo(x, y + s * 0.6); g.lineTo(x - s * 0.4, y); g.closePath(); } g.fill(); }
          g.globalAlpha = 0.3; g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(m, 0); g.stroke(); g.restore(); }
        g.restore(); glowDot(cx, cy, Math.min(w, h) * 0.12, '#ffffff', 0.35);
      },
    },
    // Rocket: a little rocket counts down, lifts off in a cloud of smoke, and is soon back on the pad
    rocket: {
      init() { S = { st: Array.from({ length: Math.round(80 * amount()) + 20 }, () => ({ x: R() * w, y: R() * h * 0.75, s: rnd(0.8, 2), ph: R() * 6.28 })), ph: 0, k: rnd(0, 3), sm: [], n: 0 }; },
      update(dt) { S.k += dt; const L = SCENES.rocket.len; if (S.k > L) S.k = 0; const up = S.k > 3; S.n -= dt; if (up && S.k < 8 && S.n <= 0) { S.n = 0.05; const [x, y] = SCENES.rocket.at(); S.sm.push({ x: x + rnd(-6, 6), y: y + 10, r: 6, vx: rnd(-30, 30), vy: rnd(10, 40), a: 0.7 }); } for (const p of S.sm) { p.x += p.vx * dt; p.y += p.vy * dt; p.r += 14 * dt; p.vx *= 1 - dt; p.vy *= 1 - dt * 1.5; p.a -= dt * 0.18; } S.sm = S.sm.filter((p) => p.a > 0); },
      len: 11,
      at: () => { const m = Math.min(w, h), lift = Math.max(0, S.k - 3); return [w * 0.5 + lift * lift * m * 0.004, h * 0.84 - lift * lift * h * 0.045]; },
      draw() {
        const m = Math.min(w, h), [x, y] = SCENES.rocket.at(), s = m * 0.05, up = S.k > 3;
        for (const st of S.st) { g.globalAlpha = 0.3 + 0.4 * Math.sin(t + st.ph); g.fillStyle = '#ffffff'; g.fillRect(st.x, st.y, st.s, st.s); }
        g.globalAlpha = 0.9; g.fillStyle = '#d8d2c4'; g.beginPath(); g.arc(w * 0.82, h * 0.2, m * 0.08, 0, 6.283); g.fill(); g.fillStyle = '#b4ad9c'; for (const [dx, dy, r] of [[-0.3, -0.2, 0.18], [0.25, 0.15, 0.22], [0.1, -0.4, 0.1]]) { g.beginPath(); g.arc(w * 0.82 + dx * m * 0.08, h * 0.2 + dy * m * 0.08, r * m * 0.08, 0, 6.283); g.fill(); }
        g.globalAlpha = 1; g.fillStyle = '#1a1f2e'; g.fillRect(0, h * 0.86, w, h * 0.14); g.fillStyle = '#3a4256'; g.fillRect(w * 0.5 - s * 2, h * 0.86, s * 4, s * 0.3);
        g.fillStyle = '#5a6278'; g.fillRect(w * 0.5 + s * 1.3, h * 0.86 - s * 3.4, s * 0.25, s * 3.4); for (let k = 0; k < 6; k++) { g.fillRect(w * 0.5 + s * 1.0, h * 0.86 - s * 3.4 + k * s * 0.6, s * 0.3, s * 0.06); }
        for (let k = 0; k < 3; k++) { const on = !up && S.k > k + 0.2; glowDot(w * 0.5 - s * 1.6 + k * s * 0.5, h * 0.86 + s * 0.6, s * 0.4, on ? '#ff4d4d' : '#444444', on ? 0.9 : 0.3); }
        for (const p of S.sm) { g.globalAlpha = p.a; g.fillStyle = '#dcdcdc'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill(); }
        if (up) { const f = s * (1 + 0.3 * Math.sin(t * 30)); glowDot(x, y + s * 1.6, s * 2, colors.a, 0.6); g.globalAlpha = 0.95; g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(x - s * 0.3, y + s * 1.1); g.lineTo(x, y + s * 1.1 + f * 1.4); g.lineTo(x + s * 0.3, y + s * 1.1); g.closePath(); g.fill(); g.fillStyle = '#ff6b2c'; g.beginPath(); g.moveTo(x - s * 0.18, y + s * 1.1); g.lineTo(x, y + s * 1.1 + f * 0.8); g.lineTo(x + s * 0.18, y + s * 1.1); g.closePath(); g.fill(); }
        g.globalAlpha = 1; g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(x, y - s * 1.4); g.quadraticCurveTo(x + s * 0.5, y - s * 0.8, x + s * 0.4, y + s * 1.1); g.lineTo(x - s * 0.4, y + s * 1.1); g.quadraticCurveTo(x - s * 0.5, y - s * 0.8, x, y - s * 1.4); g.fill();
        g.fillStyle = colors.b; g.beginPath(); g.moveTo(x, y - s * 1.4); g.quadraticCurveTo(x + s * 0.3, y - s * 1.1, x + s * 0.36, y - s * 0.75); g.lineTo(x - s * 0.36, y - s * 0.75); g.quadraticCurveTo(x - s * 0.3, y - s * 1.1, x, y - s * 1.4); g.fill(); for (const q of [-1, 1]) { g.beginPath(); g.moveTo(x + q * s * 0.4, y + s * 0.4); g.lineTo(x + q * s * 0.8, y + s * 1.2); g.lineTo(x + q * s * 0.4, y + s * 1.1); g.closePath(); g.fill(); }
        g.fillStyle = '#2c3e66'; g.beginPath(); g.arc(x, y - s * 0.2, s * 0.2, 0, 6.283); g.fill(); g.fillStyle = colors.a; g.beginPath(); g.arc(x, y - s * 0.2, s * 0.13, 0, 6.283); g.fill();
      },
    },
    // ---------- K6-X: fifteen more, with more going on in each ----------
    // Light trails: riders race on a glowing grid, turn sharp corners and leave walls of light
    lighttrails: {
      fresh(i) { const gp = Math.max(24, Math.min(w, h) * 0.06), x = Math.round(R() * w / gp) * gp, y = Math.round(R() * h / gp) * gp; return { x, y, d: Math.floor(R() * 4), c: i % 2, k: rnd(0.6, 2), v: rnd(110, 170), tr: [[x, y]] }; },
      init() { const m = Math.min(w, h); S = { gap: Math.max(24, m * 0.06), bk: Array.from({ length: Math.round(4 * amount()) + 2 }, (_, i) => SCENES.lighttrails.fresh(i)) }; },
      update(dt) { S.bk.forEach((b, i) => { const D = [[1, 0], [0, 1], [-1, 0], [0, -1]][b.d]; b.x += D[0] * b.v * dt; b.y += D[1] * b.v * dt; b.k -= dt; if (b.k <= 0) { b.tr.push([b.x, b.y]); if (b.tr.length > 14) b.tr.shift(); b.d = (b.d + (R() < 0.5 ? 1 : 3)) % 4; b.k = rnd(0.5, 1.8); } if (b.x < -40 || b.y < -40 || b.x > w + 40 || b.y > h + 40) S.bk[i] = SCENES.lighttrails.fresh(i); }); },
      draw() {
        const gp = S.gap; glowDot(w / 2, h * 1.1, Math.max(w, h) * 0.7, colors.b, 0.18);
        g.globalAlpha = 0.1; g.strokeStyle = colors.a; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= w; x += gp) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = 0; y <= h; y += gp) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
        g.globalAlpha = 0.22; for (let x = 0; x <= w; x += gp * 4) for (let y = 0; y <= h; y += gp * 4) g.fillRect(x - 1.5, y - 1.5, 3, 3);
        for (const b of S.bk) {
          const col = b.c ? colors.b : colors.a, pts = b.tr.concat([[b.x, b.y]]);
          for (const [lw, a] of [[10, 0.1], [4, 0.45], [1.6, 1]]) { g.globalAlpha = a; g.strokeStyle = lw < 2 ? '#ffffff' : col; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
          glowDot(b.x, b.y, 20, col, 0.85); g.globalAlpha = 1; g.fillStyle = '#ffffff'; g.fillRect(b.x - 3, b.y - 3, 6, 6);
        }
      },
    },
    // Pennants: a war camp at dusk, tents in a row, pennants snapping in the wind and sparks rising from the fire
    pennants: {
      init() { S = { st: Array.from({ length: Math.round(50 * amount()) + 10 }, () => ({ x: R() * w, y: R() * h * 0.5, s: rnd(0.8, 1.8), ph: R() * 6.28 })), sp: [], n: 0 }; },
      update(dt) { S.n -= dt; if (S.n <= 0 && S.sp.length < 70) { S.n = 0.07; S.sp.push({ x: w * 0.5 + rnd(-8, 8), y: h * 0.84, vx: rnd(-14, 14), vy: rnd(-80, -40), a: 1 }); } for (const p of S.sp) { p.x += (p.vx + Math.sin(t * 3 + p.y * 0.05) * 10) * dt; p.y += p.vy * dt; p.a -= dt * 0.4; } S.sp = S.sp.filter((p) => p.a > 0); },
      draw() {
        const m = Math.min(w, h), gy = h * 0.86;
        for (const s of S.st) { g.globalAlpha = 0.25 + 0.35 * Math.sin(t * 1.3 + s.ph); g.fillStyle = '#fff4d8'; g.fillRect(s.x, s.y, s.s, s.s); }
        g.globalAlpha = 1; g.fillStyle = '#2a2130'; g.beginPath(); g.moveTo(0, gy); for (let x = 0; x <= w; x += 40) g.lineTo(x, gy - m * 0.06 - Math.sin(x * 0.006) * m * 0.04); g.lineTo(w, gy); g.fill();
        g.fillStyle = '#1b140e'; g.fillRect(0, gy, w, h - gy);
        const tent = (x, s, col) => {
          g.globalAlpha = 1; g.fillStyle = col; g.beginPath(); g.moveTo(x - s, gy); g.lineTo(x, gy - s * 1.05); g.lineTo(x + s, gy); g.fill();
          g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.moveTo(x, gy - s * 1.05); g.lineTo(x + s, gy); g.lineTo(x + s * 0.35, gy); g.fill();
          g.fillStyle = '#3a2614'; g.beginPath(); g.moveTo(x - s * 0.2, gy); g.lineTo(x, gy - s * 0.5); g.lineTo(x + s * 0.2, gy); g.fill();
          g.strokeStyle = '#4a3420'; g.lineWidth = Math.max(1.5, s * 0.03); g.beginPath(); g.moveTo(x, gy - s * 1.05); g.lineTo(x, gy - s * 1.6); g.stroke();
          g.fillStyle = colors.b; g.beginPath(); g.moveTo(x, gy - s * 1.6); for (let k = 0; k <= 8; k++) g.lineTo(x + k * s * 0.07, gy - s * 1.6 + k * s * 0.012 + Math.sin(t * 6 - k * 0.8 + x) * s * 0.03 * k / 8); for (let k = 8; k >= 0; k--) g.lineTo(x + k * s * 0.07, gy - s * 1.45 - k * s * 0.006 + Math.sin(t * 6 - k * 0.8 + x) * s * 0.03 * k / 8); g.fill();
        };
        tent(w * 0.12, m * 0.16, '#cdb487'); tent(w * 0.3, m * 0.2, '#d9c49a'); tent(w * 0.72, m * 0.22, '#d2bb8e'); tent(w * 0.9, m * 0.15, '#c4aa7c');
        const fx = w * 0.5, f = m * 0.05; glowDot(fx, gy - f, m * 0.35, colors.a, 0.35);
        g.globalAlpha = 1; g.strokeStyle = '#4a2c14'; g.lineWidth = Math.max(3, f * 0.25); g.beginPath(); g.moveTo(fx - f, gy + 2); g.lineTo(fx + f, gy - f * 0.3); g.moveTo(fx + f, gy + 2); g.lineTo(fx - f, gy - f * 0.3); g.stroke();
        for (const [dx, k, col] of [[-0.4, 1.4, colors.a], [0.35, 1.2, colors.a], [0, 2, '#ffd36a'], [0, 1.1, '#fff2b0']]) { const fl = f * k * (0.85 + 0.15 * Math.sin(t * 11 + dx * 9)); g.globalAlpha = 0.9; g.fillStyle = col; g.beginPath(); g.moveTo(fx + dx * f - f * 0.35, gy - f * 0.1); g.quadraticCurveTo(fx + dx * f + Math.sin(t * 7) * f * 0.2, gy - fl * 1.2, fx + dx * f, gy - fl * 1.4); g.quadraticCurveTo(fx + dx * f + f * 0.1, gy - fl * 0.6, fx + dx * f + f * 0.35, gy - f * 0.1); g.fill(); }
        for (const p of S.sp) { g.globalAlpha = Math.max(0, p.a); g.fillStyle = p.a > 0.5 ? '#ffd36a' : colors.a; g.fillRect(p.x, p.y, 2, 2); }
      },
    },
    // Floodlights: a stadium at night, floodlights blazing, the crowd's cameras flashing and a ball rolling between discs
    floodlights: {
      init() { const n = Math.round(160 * amount()) + 40; S = { cr: Array.from({ length: n }, () => ({ x: R() * w, y: rnd(0.08, 0.34) * h, c: R() < 0.5, f: 0 })), bx: w * 0.3, by: h * 0.66, vx: rnd(90, 140) * (R() < 0.5 ? 1 : -1), vy: rnd(-50, 50), d: Array.from({ length: 6 }, (_, i) => ({ x: rnd(0.15, 0.85) * w, y: rnd(0.5, 0.9) * h, c: i % 2 })) }; },
      update(dt) { for (const c of S.cr) { c.f = Math.max(0, c.f - dt * 4); if (R() < dt * 0.15) c.f = 1; } S.bx += S.vx * dt; S.by += S.vy * dt; if (S.bx < w * 0.08 || S.bx > w * 0.92) S.vx = -S.vx; if (S.by < h * 0.46 || S.by > h * 0.94) S.vy = -S.vy; S.bx = Math.min(w * 0.92, Math.max(w * 0.08, S.bx)); S.by = Math.min(h * 0.94, Math.max(h * 0.46, S.by)); for (const d of S.d) { const dx = d.x - S.bx, dy = d.y - S.by, r = Math.hypot(dx, dy); if (r < 24 && r > 0) { S.vx -= dx / r * 30; S.vy -= dy / r * 30; const s = Math.hypot(S.vx, S.vy) || 1; S.vx = S.vx / s * 120; S.vy = S.vy / s * 120; } } },
      draw() {
        const m = Math.min(w, h), top = h * 0.42;
        g.globalAlpha = 1; g.fillStyle = '#10141c'; g.fillRect(0, 0, w, top);
        for (const c of S.cr) { g.globalAlpha = 0.55; g.fillStyle = c.c ? colors.b : '#8a93a8'; g.fillRect(c.x, c.y, 3, 4); if (c.f > 0) glowDot(c.x + 1, c.y + 1, 10, '#ffffff', c.f); }
        const st = Math.max(30, w / 14); for (let i = 0, x = 0; x < w; i++, x += st) { g.globalAlpha = 1; g.fillStyle = i % 2 ? '#1f7a36' : '#1a6a2e'; g.fillRect(x, top, st + 1, h - top); }
        g.globalAlpha = 0.85; g.strokeStyle = '#f4f8f4'; g.lineWidth = 2; g.strokeRect(w * 0.06, top + h * 0.03, w * 0.88, h * 0.52); g.beginPath(); g.moveTo(w / 2, top + h * 0.03); g.lineTo(w / 2, top + h * 0.55); g.stroke();
        g.beginPath(); g.ellipse(w / 2, top + h * 0.29, m * 0.12, m * 0.08, 0, 0, 6.283); g.stroke(); g.strokeRect(w * 0.06, top + h * 0.17, w * 0.1, h * 0.24); g.strokeRect(w * 0.84, top + h * 0.17, w * 0.1, h * 0.24);
        for (const x of [w * 0.06, w * 0.94]) { g.globalAlpha = 1; g.fillStyle = '#ffffff'; g.fillRect(x - 3, top + h * 0.24, 6, h * 0.1); }
        for (const x of [w * 0.04, w * 0.96]) { g.globalAlpha = 1; g.fillStyle = '#5a6272'; g.fillRect(x - 4, h * 0.04, 8, top); g.fillStyle = '#2c3240'; g.fillRect(x - m * 0.05, h * 0.02, m * 0.1, m * 0.05); for (let k = 0; k < 4; k++) glowDot(x - m * 0.035 + k * m * 0.023, h * 0.02 + m * 0.025, m * 0.03, colors.a, 0.9); g.globalAlpha = 0.07; g.fillStyle = colors.a; g.beginPath(); g.moveTo(x, h * 0.04); g.lineTo(x < w / 2 ? w * 0.6 : w * 0.4, h); g.lineTo(x < w / 2 ? w * 0.15 : w * 0.85, h); g.fill(); }
        for (const d of S.d) { g.globalAlpha = 0.35; g.fillStyle = '#000000'; g.beginPath(); g.ellipse(d.x + 3, d.y + 4, 15, 7, 0, 0, 6.283); g.fill(); g.globalAlpha = 1; g.fillStyle = d.c ? colors.b : '#3a6bd8'; g.beginPath(); g.ellipse(d.x, d.y, 15, 8, 0, 0, 6.283); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(d.x - 3, d.y - 2, 6, 3, 0, 0, 6.283); g.fill(); }
        g.globalAlpha = 1; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(S.bx, S.by, 6, 0, 6.283); g.fill(); g.fillStyle = '#222222'; g.beginPath(); g.arc(S.bx + Math.sin(t * 9) * 2, S.by, 2, 0, 6.283); g.fill();
      },
    },
    // Hedges: a topiary garden where hedges grow into noughts and crosses, one move at a time
    hedges: {
      init() { S = { c: Array(9).fill(0), gr: Array(9).fill(0), k: 0.8, turn: 1 + Math.floor(R() * 2), done: 0, fl: Array.from({ length: Math.round(40 * amount()) + 12 }, () => ({ x: R() * w, y: rnd(0.9, 0.99) * h, c: R() < 0.5, s: rnd(2, 4) })) }; },
      update(dt) {
        for (let i = 0; i < 9; i++) if (S.c[i]) S.gr[i] = Math.min(1, S.gr[i] + dt * 0.9);
        if (S.done > 0) { S.done -= dt; if (S.done <= 0) { S.c.fill(0); S.gr.fill(0); S.k = 1; } return; }
        S.k -= dt; if (S.k > 0) return; S.k = 1.3; const free = S.c.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
        S.c[free[Math.floor(R() * free.length)]] = S.turn; S.turn = 3 - S.turn;
        const L = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
        if (L.some(([a, b, c]) => S.c[a] && S.c[a] === S.c[b] && S.c[a] === S.c[c]) || free.length === 1) S.done = 3;
      },
      draw() {
        const m = Math.min(w, h), s = Math.min(w * 0.8, h * 0.62) / 3, ox = w / 2 - s * 1.5, oy = h * 0.3;
        g.globalAlpha = 1; g.fillStyle = '#9fd0ef'; g.fillRect(0, 0, w, h * 0.3); g.fillStyle = '#4f8a3a'; g.fillRect(0, h * 0.3, w, h * 0.7);
        g.fillStyle = '#3d6e2c'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(w * (k / 5), h * 0.3, m * 0.09, Math.PI, 0); g.fill(); }
        g.fillStyle = '#d8cfb4'; g.fillRect(ox - s * 0.12, oy - s * 0.12, s * 3.24, s * 3.24); g.fillStyle = '#5c9a44'; g.fillRect(ox - s * 0.04, oy - s * 0.04, s * 3.08, s * 3.08);
        g.strokeStyle = '#d8cfb4'; g.lineWidth = Math.max(3, s * 0.06); g.beginPath(); for (let k = 1; k < 3; k++) { g.moveTo(ox + k * s, oy); g.lineTo(ox + k * s, oy + 3 * s); g.moveTo(ox, oy + k * s); g.lineTo(ox + 3 * s, oy + k * s); } g.stroke();
        for (let i = 0; i < 9; i++) {
          if (!S.c[i]) continue; const cx = ox + (i % 3 + 0.5) * s, cy = oy + (Math.floor(i / 3) + 0.5) * s, k = Math.max(0.05, S.gr[i]) * s * 0.34, lw = Math.max(3, s * 0.14 * S.gr[i] + 2);
          g.globalAlpha = 0.35; g.fillStyle = '#000000'; g.beginPath(); g.ellipse(cx + 4, cy + k + 6, k, k * 0.25, 0, 0, 6.283); g.fill();
          g.globalAlpha = 1; g.lineCap = 'round'; g.strokeStyle = '#2f6a24'; g.lineWidth = lw; g.beginPath();
          if (S.c[i] === 2) g.arc(cx, cy, k, 0, 6.283); else { g.moveTo(cx - k, cy - k); g.lineTo(cx + k, cy + k); g.moveTo(cx + k, cy - k); g.lineTo(cx - k, cy + k); } g.stroke();
          g.fillStyle = colors.a; for (let j = 0; j < 10; j++) { const a = j * 0.628 + i, r = S.c[i] === 2 ? k : (j % 5 - 2) * k * 0.5; const px = S.c[i] === 2 ? cx + Math.cos(a) * r : cx + r * (j < 5 ? 1 : -1), py = S.c[i] === 2 ? cy + Math.sin(a) * r : cy + r; g.globalAlpha = 0.7; g.beginPath(); g.arc(px, py, Math.max(1, lw * 0.22), 0, 6.283); g.fill(); }
          g.lineCap = 'butt';
        }
        for (const f of S.fl) { g.globalAlpha = 0.9; g.fillStyle = f.c ? colors.b : '#ffffff'; g.beginPath(); g.arc(f.x, f.y + Math.sin(t * 2 + f.x) * 1.5, f.s, 0, 6.283); g.fill(); }
      },
    },
    // Catapults: a siege engine swings and hurls cubes at a castle wall, dust puffing where they land
    catapults: {
      init() { S = { k: 0, cb: [], pf: [] }; },
      update(dt) {
        const L = 2.6; S.k += dt; if (S.k > L) { S.k = 0; const [x, y] = SCENES.catapults.tip(1); if (S.cb.length < 8) S.cb.push({ x, y, vx: rnd(0.55, 0.75) * w, vy: -rnd(0.55, 0.8) * h, r: 0, c: R() < 0.5 }); }
        for (const c of S.cb) { c.vy += h * 0.9 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.r += dt * 4; if (c.x > w * 0.8 || c.y > h * 0.86) { c.dead = 1; for (let i = 0; i < 6 && S.pf.length < 50; i++) S.pf.push({ x: Math.min(c.x, w * 0.8), y: Math.min(c.y, h * 0.86), vx: rnd(-40, 40), vy: rnd(-60, -10), r: rnd(4, 10), a: 0.8 }); } }
        S.cb = S.cb.filter((c) => !c.dead); for (const p of S.pf) { p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 10; p.a -= dt * 0.7; } S.pf = S.pf.filter((p) => p.a > 0);
      },
      tip(a) { const m = Math.min(w, h), px = w * 0.18, py = h * 0.78, ang = a == null ? SCENES.catapults.ang() : -1.9, l = m * 0.22; return [px + Math.cos(ang) * l, py + Math.sin(ang) * l]; },
      ang() { const k = S.k / 2.6; return k < 0.15 ? -0.35 - (k / 0.15) * 1.55 : -1.9 + Math.min(1, (k - 0.15) / 0.85) * 1.55; },
      draw() {
        const m = Math.min(w, h), gy = h * 0.86, px = w * 0.18, py = h * 0.78;
        g.globalAlpha = 1; g.fillStyle = '#6b8fb0'; g.fillRect(0, 0, w, gy); glowDot(w * 0.5, gy, m * 0.8, colors.a, 0.25);
        g.fillStyle = '#4a5c3a'; g.fillRect(0, gy, w, h - gy);
        const wx = w * 0.8; g.fillStyle = '#8a8478'; g.fillRect(wx, h * 0.35, w - wx, gy - h * 0.35); for (let x = wx; x < w; x += m * 0.06) g.fillRect(x, h * 0.35 - m * 0.04, m * 0.035, m * 0.04);
        g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 1; for (let y = h * 0.35; y < gy; y += m * 0.03) { g.beginPath(); g.moveTo(wx, y); g.lineTo(w, y); g.stroke(); for (let x = wx + ((y / (m * 0.03)) % 2) * m * 0.03; x < w; x += m * 0.06) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + m * 0.03); g.stroke(); } }
        g.fillStyle = colors.b; g.fillRect(wx + m * 0.04, h * 0.35 - m * 0.2, 3, m * 0.16); g.beginPath(); g.moveTo(wx + m * 0.04 + 3, h * 0.35 - m * 0.2); g.lineTo(wx + m * 0.12, h * 0.35 - m * 0.17 + Math.sin(t * 5) * 3); g.lineTo(wx + m * 0.04 + 3, h * 0.35 - m * 0.14); g.fill();
        g.fillStyle = '#5a3c22'; g.fillRect(px - m * 0.12, py, m * 0.24, m * 0.04); g.beginPath(); g.moveTo(px - m * 0.06, py); g.lineTo(px, py - m * 0.06); g.lineTo(px + m * 0.06, py); g.fill();
        for (const dx of [-0.09, 0.09]) { g.fillStyle = '#3a2614'; g.beginPath(); g.arc(px + dx * m, py + m * 0.05, m * 0.035, 0, 6.283); g.fill(); g.fillStyle = '#8a6a44'; g.beginPath(); g.arc(px + dx * m, py + m * 0.05, m * 0.012, 0, 6.283); g.fill(); }
        const [tx, ty] = SCENES.catapults.tip(); g.strokeStyle = '#7a5532'; g.lineWidth = Math.max(3, m * 0.018); g.beginPath(); g.moveTo(px, py - m * 0.03); g.lineTo(tx, ty); g.stroke(); g.fillStyle = '#4a3420'; g.beginPath(); g.arc(tx, ty, m * 0.025, 0, 6.283); g.fill();
        for (const c of S.cb) { const s = m * 0.03; g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.globalAlpha = 1; g.fillStyle = c.c ? '#d64545' : '#3d7bd6'; g.fillRect(-s / 2, -s / 2, s, s); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-s / 2, -s / 2, s, s * 0.25); g.restore(); }
        for (const p of S.pf) { g.globalAlpha = Math.max(0, p.a) * 0.6; g.fillStyle = '#d9cbb0'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.283); g.fill(); }
      },
    },
    // Bees: a honeycomb slowly fills with honey while bees wander over it and drops of honey fall
    bees: {
      init() { const m = Math.min(w, h), r = Math.max(18, m * 0.05), hx = r * 1.732, cl = []; for (let row = 0, y = -r; y < h + r; row++, y += r * 1.5) for (let x = (row % 2) * hx / 2 - hx; x < w + hx; x += hx) cl.push({ x, y, f: R(), v: rnd(0.02, 0.08) }); S = { r, cl, b: Array.from({ length: Math.round(9 * amount()) + 3 }, () => ({ x: R() * w, y: R() * h, a: R() * 6.28, v: rnd(40, 80), ph: R() * 6.28 })), dr: [] }; },
      update(dt) {
        for (const c of S.cl) { c.f += c.v * dt; if (c.f > 1.4) { c.f = 0; if (S.dr.length < 20 && R() < 0.3) S.dr.push({ x: c.x, y: c.y + S.r * 0.6, v: 0, l: 1 }); } }
        for (const b of S.b) { b.a += Math.sin(t * 1.7 + b.ph) * 2.4 * dt; b.x += Math.cos(b.a) * b.v * dt; b.y += Math.sin(b.a) * b.v * dt; if (b.x < -30) b.x = w + 30; if (b.x > w + 30) b.x = -30; if (b.y < -30) b.y = h + 30; if (b.y > h + 30) b.y = -30; }
        for (const d of S.dr) { d.v += 220 * dt; d.y += d.v * dt; } S.dr = S.dr.filter((d) => d.y < h + 20);
      },
      draw() {
        const r = S.r; g.lineWidth = Math.max(2, r * 0.12);
        for (const c of S.cl) {
          g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * 1.0472 + 0.5236; g[k ? 'lineTo' : 'moveTo'](c.x + Math.cos(a) * r * 0.92, c.y + Math.sin(a) * r * 0.92); } g.closePath();
          const f = Math.min(1, c.f); g.globalAlpha = 1; g.fillStyle = f >= 1 ? '#e8b030' : '#3a2406'; g.fill(); if (f < 1 && f > 0) { g.save(); g.clip(); g.globalAlpha = 0.9; g.fillStyle = colors.a; g.fillRect(c.x - r, c.y + r - f * 2 * r, 2 * r, f * 2 * r); g.restore(); }
          g.globalAlpha = 1; g.strokeStyle = '#7a4a08'; g.stroke();
          if (f >= 1) { g.globalAlpha = 0.35; g.fillStyle = '#fff3c0'; g.beginPath(); g.arc(c.x - r * 0.25, c.y - r * 0.25, r * 0.18, 0, 6.283); g.fill(); }
        }
        for (const d of S.dr) { g.globalAlpha = 0.9; g.fillStyle = colors.b; g.beginPath(); g.ellipse(d.x, d.y, 3, 5, 0, 0, 6.283); g.fill(); }
        for (const b of S.b) {
          g.save(); g.translate(b.x, b.y); g.rotate(b.a); const fl = Math.abs(Math.sin(t * 40 + b.ph));
          g.globalAlpha = 0.55; g.fillStyle = '#eaf6ff'; g.beginPath(); g.ellipse(-2, -6, 5, 3 + fl * 3, -0.5, 0, 6.283); g.ellipse(-2, 6, 5, 3 + fl * 3, 0.5, 0, 6.283); g.fill();
          g.globalAlpha = 1; g.fillStyle = '#ffc21a'; g.beginPath(); g.ellipse(0, 0, 9, 6, 0, 0, 6.283); g.fill(); g.fillStyle = '#2a1a04'; g.fillRect(-3, -6, 2.5, 12); g.fillRect(2, -6, 2.5, 12); g.beginPath(); g.arc(8, 0, 3.5, 0, 6.283); g.fill();
          g.restore();
        }
      },
    },
    // Sandfall: a great hourglass empties, then turns over and starts again, over the dunes at noon
    sandfall: {
      init() { S = { k: rnd(0, 8), gr: [], n: 0 }; },
      update(dt) { S.k += dt; if (S.k > 19) S.k = 0; S.n -= dt; if (S.k < 16 && S.n <= 0 && S.gr.length < 50) { S.n = 0.04; S.gr.push({ dx: rnd(-1.5, 1.5), y: 0, v: rnd(30, 60) }); } for (const p of S.gr) { p.v += 400 * dt; p.y += p.v * dt; } const m = Math.min(w, h); S.gr = S.gr.filter((p) => p.y < m * 0.28 * (0.35 + 0.65 * (1 - Math.min(1, S.k / 16)))); if (S.k >= 16) S.gr.length = 0; },
      draw() {
        const m = Math.min(w, h), cx = w / 2, cy = h * 0.5, H = m * 0.32, W = m * 0.2, f = Math.min(1, S.k / 16), flip = S.k > 17 ? Math.min(1, (S.k - 17) / 1.5) : 0;
        g.globalAlpha = 1; glowDot(w * 0.82, h * 0.16, m * 0.4, colors.a, 0.3); g.fillStyle = '#fff4cf'; g.beginPath(); g.arc(w * 0.82, h * 0.16, m * 0.06, 0, 6.283); g.fill();
        for (const [k, col] of [[0, '#d9a85a'], [1, '#c88f44'], [2, '#b57936']]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 30) g.lineTo(x, h * (0.72 + k * 0.08) - Math.sin(x * 0.004 + k * 2 + t * 0.03) * m * 0.05); g.lineTo(w, h); g.fill(); }
        g.save(); g.translate(cx, cy); g.rotate(flip * Math.PI);
        g.fillStyle = 'rgba(220,240,255,.22)'; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-W, -H); g.quadraticCurveTo(-W, -H * 0.2, -W * 0.08, 0); g.quadraticCurveTo(-W, H * 0.2, -W, H); g.lineTo(W, H); g.quadraticCurveTo(W, H * 0.2, W * 0.08, 0); g.quadraticCurveTo(W, -H * 0.2, W, -H); g.closePath(); g.fill(); g.stroke();
        const top = 1 - f; g.fillStyle = colors.b; if (top > 0.02) { const y0 = -H * 0.15 - top * H * 0.75; g.beginPath(); g.moveTo(-W * (0.15 + top * 0.8), y0); g.lineTo(W * (0.15 + top * 0.8), y0); g.lineTo(0, -H * 0.02); g.fill(); }
        g.beginPath(); g.moveTo(-W * 0.95, H); g.quadraticCurveTo(0, H - f * H * 1.3, W * 0.95, H); g.fill();
        if (!flip) for (const p of S.gr) { g.fillStyle = colors.b; g.fillRect(p.dx, p.y, 2, 3); }
        g.fillStyle = '#6a4420'; g.fillRect(-W * 1.2, -H - m * 0.03, W * 2.4, m * 0.03); g.fillRect(-W * 1.2, H, W * 2.4, m * 0.03); g.fillStyle = '#c8a050'; g.fillRect(-W * 1.2, -H - m * 0.012, W * 2.4, m * 0.006); g.fillRect(-W * 1.2, H + m * 0.012, W * 2.4, m * 0.006);
        for (const s of [-1, 1]) { g.fillStyle = '#7a5028'; g.fillRect(s * W * 1.1 - m * 0.008, -H, m * 0.016, H * 2); }
        g.restore();
      },
    },
    // Volley: a squad marches up the causeway at sunset and its bolts streak toward the arches ahead
    volley: {
      init() { S = { bo: [], n: 0 }; },
      update(dt) { S.n -= dt; if (S.n <= 0 && S.bo.length < 40) { S.n = 0.12; S.bo.push({ x: rnd(-0.3, 0.3), z: 0 }); } for (const b of S.bo) b.z += dt * 0.7; S.bo = S.bo.filter((b) => b.z < 1); },
      draw() {
        const m = Math.min(w, h), hz = h * 0.42, vx = w / 2, P = (x, z) => { const k = 1 - z * 0.92; return [vx + x * w * 0.45 * k, hz + (h - hz) * k]; };
        for (const [k, col] of [[0, '#ffcf8a'], [0.33, '#f08a5a'], [0.66, '#a04a6a']]) { g.globalAlpha = 1; g.fillStyle = col; g.fillRect(0, hz * k * 0.9, w, hz * 0.4); }
        glowDot(vx, hz, m * 0.5, colors.a, 0.5); g.fillStyle = '#ffe7a6'; g.beginPath(); g.arc(vx, hz, m * 0.07, Math.PI, 0); g.fill();
        g.fillStyle = '#3a4a6a'; g.fillRect(0, hz, w, h - hz); g.strokeStyle = 'rgba(255,200,140,.25)'; g.lineWidth = 1; for (let y = hz + 4; y < h; y += (y - hz) * 0.18 + 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        const [a0, b0] = P(-1, 0), [a1, b1] = P(-1, 1), [c1] = P(1, 1), [c0] = P(1, 0); g.fillStyle = '#c9b48e'; g.beginPath(); g.moveTo(a0, b0); g.lineTo(a1, b1); g.lineTo(c1, b1); g.lineTo(c0, b0); g.fill();
        g.strokeStyle = 'rgba(80,60,40,.35)'; for (let z = 0; z < 1; z += 0.08) { const zz = 1 - Math.pow(1 - ((z + t * 0.05) % 1), 1.6), [l, y] = P(-1, zz), [r] = P(1, zz); g.beginPath(); g.moveTo(l, y); g.lineTo(r, y); g.stroke(); }
        for (const [z, col] of [[0.75, colors.b], [0.9, '#4a9a6a']]) { const [l, y] = P(-0.8, z), [r] = P(0.8, z), hh = (1 - z * 0.92) * h * 0.5; g.strokeStyle = col; g.lineWidth = Math.max(2, hh * 0.08); g.beginPath(); g.moveTo(l, y); g.lineTo(l, y - hh * 0.6); g.quadraticCurveTo((l + r) / 2, y - hh * 1.1, r, y - hh * 0.6); g.lineTo(r, y); g.stroke(); }
        for (const b of S.bo) { const [x, y] = P(b.x, b.z), [x2, y2] = P(b.x, Math.max(0, b.z - 0.05)); g.globalAlpha = 1 - b.z; g.strokeStyle = '#fff4cf'; g.lineWidth = Math.max(1, 3 * (1 - b.z)); g.beginPath(); g.moveTo(x2, y2); g.lineTo(x, y); g.stroke(); }
        const n = Math.max(5, Math.round(w / 70)); for (let i = 0; i < n; i++) { const x = w * (0.2 + 0.6 * i / (n - 1)), y = h - m * 0.02 + Math.abs(Math.sin(t * 6 + i)) * -3, s = m * 0.035; g.globalAlpha = 1; g.fillStyle = '#2f5fb8'; g.fillRect(x - s * 0.4, y - s * 1.2, s * 0.8, s); g.fillStyle = '#c8d0dc'; g.beginPath(); g.arc(x, y - s * 1.35, s * 0.35, 0, 6.283); g.fill(); g.fillStyle = '#5a3a1a'; g.fillRect(x - s * 0.5, y - s * 1.0, s, s * 0.15); }
      },
    },
    // Bricks: toy bricks slide across the yard, each to the door of its own colour, and pop through
    bricks: {
      cols: ['#d64545', '#3d7bd6', '#e8b830', '#3fa65a'],
      fresh() { return { x: rnd(0.25, 0.75), y: rnd(0.25, 0.75), c: Math.floor(R() * 4), p: 0, v: rnd(0.25, 0.4), wait: rnd(0.2, 1.2) }; },
      init() { S = { b: Array.from({ length: Math.round(4 * amount()) + 3 }, () => SCENES.bricks.fresh()), sp: [] }; },
      door: (c) => [[0.5, 0.06], [0.94, 0.5], [0.5, 0.94], [0.06, 0.5]][c],
      update(dt) { S.b.forEach((b, i) => { if (b.wait > 0) { b.wait -= dt; return; } b.p += b.v * dt; if (b.p >= 1) { const [dx, dy] = SCENES.bricks.door(b.c); for (let k = 0; k < 8 && S.sp.length < 60; k++) S.sp.push({ x: dx, y: dy, vx: rnd(-0.08, 0.08), vy: rnd(-0.08, 0.08), a: 1, c: b.c }); S.b[i] = SCENES.bricks.fresh(); } }); for (const s of S.sp) { s.x += s.vx * dt; s.y += s.vy * dt; s.a -= dt * 1.5; } S.sp = S.sp.filter((s) => s.a > 0); },
      draw() {
        const m = Math.min(w, h), X = (x) => w / 2 + (x - 0.5) * m * 1.3, Y = (y) => h / 2 + (y - 0.5) * m * 0.9, C = SCENES.bricks.cols, T = m * 0.065;
        g.globalAlpha = 1; g.fillStyle = '#7a2e1e'; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(255,220,190,.18)'; g.lineWidth = 1; for (let y = 0, r = 0; y < h; y += m * 0.04, r++) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (r % 2) * m * 0.05; x < w; x += m * 0.1) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + m * 0.04); g.stroke(); } }
        g.fillStyle = '#e9dcc4'; g.fillRect(X(0.06), Y(0.06), X(0.94) - X(0.06), Y(0.94) - Y(0.06)); g.strokeStyle = 'rgba(120,90,60,.25)'; for (let k = 1; k < 10; k++) { g.beginPath(); g.moveTo(X(0.06 + k * 0.088), Y(0.06)); g.lineTo(X(0.06 + k * 0.088), Y(0.94)); g.moveTo(X(0.06), Y(0.06 + k * 0.088)); g.lineTo(X(0.94), Y(0.06 + k * 0.088)); g.stroke(); }
        C.forEach((col, c) => { const [dx, dy] = SCENES.bricks.door(c), hz = c % 2 === 0; g.fillStyle = col; g.fillRect(X(dx) - (hz ? T : T * 0.3), Y(dy) - (hz ? T * 0.3 : T), hz ? T * 2 : T * 0.6, hz ? T * 0.6 : T * 2); g.globalAlpha = 0.25 + 0.15 * Math.sin(t * 3 + c); g.fillStyle = '#ffffff'; g.fillRect(X(dx) - (hz ? T : T * 0.3), Y(dy) - (hz ? T * 0.3 : T), hz ? T * 2 : T * 0.6, hz ? T * 0.6 : T * 2); g.globalAlpha = 1; });
        for (const b of S.b) {
          const [dx, dy] = SCENES.bricks.door(b.c), e = b.p * b.p * (3 - 2 * b.p), x = X(b.x + (dx - b.x) * e), y = Y(b.y + (dy - b.y) * e), s = T * 0.9;
          g.globalAlpha = 0.3; g.fillStyle = '#000000'; g.fillRect(x - s + 4, y - s * 0.6 + 5, s * 2, s * 1.2); g.globalAlpha = 1; g.fillStyle = C[b.c]; g.fillRect(x - s, y - s * 0.6, s * 2, s * 1.2);
          g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x - s, y - s * 0.6, s * 2, s * 0.2); for (const ox of [-0.5, 0.5]) { g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.arc(x + ox * s, y, s * 0.28, 0, 6.283); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x + ox * s - 1, y - 1, s * 0.22, 0, 6.283); g.fill(); }
        }
        for (const s of S.sp) { g.globalAlpha = Math.max(0, s.a); g.fillStyle = C[s.c]; g.fillRect(X(s.x) - 2, Y(s.y) - 2, 4, 4); }
      },
    },
    // Ropes: a gold rope is staked out around a field, and when it closes the land inside turns your colour
    ropes: {
      plot() { const cx = rnd(0.25, 0.75) * w, cy = rnd(0.35, 0.75) * h, n = 5 + Math.floor(R() * 3), r = Math.min(w, h) * rnd(0.12, 0.22); return { pts: Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + rnd(-0.3, 0.3), k = r * rnd(0.75, 1.2); return [cx + Math.cos(a) * k * 1.3, cy + Math.sin(a) * k]; }), p: 0, fill: 0, hold: 0 }; },
      init() { S = { pl: SCENES.ropes.plot(), old: [], tu: Array.from({ length: Math.round(70 * amount()) + 20 }, () => ({ x: R() * w, y: rnd(0.25, 1) * h, ph: R() * 6.28 })) }; },
      update(dt) { const P = S.pl, n = P.pts.length; if (P.p < n) P.p = Math.min(n, P.p + dt * 1.4); else if (P.fill < 1) P.fill = Math.min(1, P.fill + dt * 0.8); else { P.hold += dt; if (P.hold > 1.5) { S.old.push({ pts: P.pts, a: 0.35 }); if (S.old.length > 4) S.old.shift(); S.pl = SCENES.ropes.plot(); } } for (const o of S.old) o.a = Math.max(0.08, o.a - dt * 0.03); },
      draw() {
        const m = Math.min(w, h), P = S.pl, n = P.pts.length;
        g.globalAlpha = 1; g.fillStyle = '#8fc0e0'; g.fillRect(0, 0, w, h * 0.25); g.fillStyle = '#5c8f3a'; g.fillRect(0, h * 0.25, w, h * 0.75); g.fillStyle = '#4f7f32'; for (let k = 0; k < 8; k++) g.fillRect(0, h * 0.25 + k * h * 0.1, w, h * 0.04);
        for (const f of S.tu) { g.globalAlpha = 0.6; g.strokeStyle = '#3d6a26'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x + Math.sin(t * 1.5 + f.ph) * 3, f.y - 7); g.moveTo(f.x + 3, f.y); g.lineTo(f.x + 4 + Math.sin(t * 1.5 + f.ph) * 3, f.y - 5); g.stroke(); }
        const poly = (pts, a, col) => { g.globalAlpha = a; g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
        for (const o of S.old) poly(o.pts, o.a, colors.b); if (P.fill > 0) poly(P.pts, P.fill * 0.55, colors.b);
        g.globalAlpha = 1; g.lineWidth = Math.max(2, m * 0.006); g.strokeStyle = colors.a; g.beginPath(); g.moveTo(P.pts[0][0], P.pts[0][1]); const whole = Math.floor(P.p); for (let i = 1; i <= whole; i++) g.lineTo(P.pts[i % n][0], P.pts[i % n][1]); if (whole < n) { const [ax, ay] = P.pts[whole % n], [bx, by] = P.pts[(whole + 1) % n], f = P.p - whole; g.lineTo(ax + (bx - ax) * f, ay + (by - ay) * f); } g.stroke();
        g.setLineDash([3, 5]); g.strokeStyle = 'rgba(90,60,10,.6)'; g.stroke(); g.setLineDash([]);
        for (let i = 0; i < Math.min(n, whole + 1); i++) { const [x, y] = P.pts[i]; g.fillStyle = '#6a4420'; g.fillRect(x - 2, y - m * 0.03, 4, m * 0.03); g.fillStyle = colors.a; g.beginPath(); g.arc(x, y - m * 0.03, 3.5, 0, 6.283); g.fill(); }
      },
    },
    // Snow globe: a little house and its trees inside a glass globe; the snow swirls, settles, and is shaken up again
    globe: {
      init() { S = { k: 0, sn: Array.from({ length: Math.round(90 * amount()) + 30 }, () => ({ a: R() * 6.28, r: R(), y: R(), v: rnd(0.02, 0.06), s: rnd(1, 2.6) })) }; },
      update(dt) { S.k += dt; if (S.k > 12) { S.k = 0; for (const p of S.sn) { p.y = rnd(0, 0.7); p.r = R(); } } for (const p of S.sn) { p.y = Math.min(1, p.y + p.v * dt); p.a += dt * (0.6 - p.y * 0.55); } },
      draw() {
        const m = Math.min(w, h), cx = w / 2, R0 = m * 0.32, cy = h * 0.46, shake = S.k < 0.6 ? Math.sin(S.k * 40) * m * 0.01 * (0.6 - S.k) : 0;
        glowDot(w * 0.2, h * 0.3, m * 0.5, colors.b, 0.12); glowDot(cx, cy, R0 * 1.6, '#ffffff', 0.08);
        g.save(); g.translate(shake, 0); g.globalAlpha = 1;
        g.fillStyle = '#5a3a22'; g.beginPath(); g.moveTo(cx - R0 * 0.85, cy + R0 * 0.75); g.lineTo(cx + R0 * 0.85, cy + R0 * 0.75); g.lineTo(cx + R0, cy + R0 * 1.2); g.lineTo(cx - R0, cy + R0 * 1.2); g.fill(); g.fillStyle = '#d9b45a'; g.fillRect(cx - R0 * 0.92, cy + R0 * 0.9, R0 * 1.84, R0 * 0.07);
        g.save(); g.beginPath(); g.arc(cx, cy, R0, 0, 6.283); g.clip();
        g.fillStyle = '#2a3f6a'; g.fillRect(cx - R0, cy - R0, R0 * 2, R0 * 2); glowDot(cx, cy - R0 * 0.3, R0, '#6a8fd0', 0.5);
        g.globalAlpha = 1; g.fillStyle = '#f4f8ff'; g.beginPath(); g.ellipse(cx, cy + R0 * 0.62, R0 * 1.1, R0 * 0.3, 0, 0, 6.283); g.fill();
        const hx = cx - R0 * 0.1, hy = cy + R0 * 0.45, s = R0 * 0.3; g.fillStyle = '#c9302c'; g.fillRect(hx - s * 0.6, hy - s * 0.6, s * 1.2, s * 0.7); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(hx - s * 0.75, hy - s * 0.55); g.lineTo(hx, hy - s * 1.15); g.lineTo(hx + s * 0.75, hy - s * 0.55); g.fill();
        g.fillStyle = '#ffd36a'; g.fillRect(hx - s * 0.35, hy - s * 0.4, s * 0.22, s * 0.2); g.fillRect(hx + s * 0.13, hy - s * 0.4, s * 0.22, s * 0.2); glowDot(hx, hy - s * 0.3, s, '#ffd36a', 0.25); g.globalAlpha = 1; g.fillStyle = '#5a2a1a'; g.fillRect(hx - s * 0.1, hy - s * 0.25, s * 0.2, s * 0.35);
        for (const [tx, ts] of [[cx + R0 * 0.45, 0.9], [cx + R0 * 0.68, 0.6], [cx - R0 * 0.62, 0.75]]) { const ty = cy + R0 * 0.55, q = R0 * 0.22 * ts; g.fillStyle = '#2f6a3a'; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(tx - q * (1 - k * 0.25), ty - k * q * 0.6); g.lineTo(tx, ty - q * 1.2 - k * q * 0.6); g.lineTo(tx + q * (1 - k * 0.25), ty - k * q * 0.6); g.fill(); } g.fillStyle = '#ffffff'; g.beginPath(); g.arc(tx, ty - q * 2.4, q * 0.12, 0, 6.283); g.fill(); }
        for (const p of S.sn) { const x = cx + Math.cos(p.a) * p.r * R0 * 0.9, y = cy - R0 * 0.9 + p.y * R0 * 1.55; g.globalAlpha = 0.9; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, p.s, 0, 6.283); g.fill(); }
        g.restore();
        g.globalAlpha = 0.5; g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(2, R0 * 0.03); g.beginPath(); g.arc(cx, cy, R0, 0, 6.283); g.stroke(); g.globalAlpha = 0.4; g.lineWidth = Math.max(3, R0 * 0.06); g.beginPath(); g.arc(cx, cy, R0 * 0.82, 3.6, 4.4); g.stroke();
        g.restore();
      },
    },
    // Teacups: a teapot tips and pours, steam curls from the cups and bamboo sways at the sides
    teacups: {
      init() { S = { k: rnd(0, 3), st: [], n: 0 }; },
      update(dt) { S.k += dt; if (S.k > 8) S.k = 0; S.n -= dt; if (S.n <= 0 && S.st.length < 40) { S.n = 0.25; S.st.push({ c: Math.floor(R() * 3), y: 0, a: 0.6, ph: R() * 6.28 }); } for (const s of S.st) { s.y += dt * 30; s.a -= dt * 0.18; } S.st = S.st.filter((s) => s.a > 0); },
      draw() {
        const m = Math.min(w, h), ty = h * 0.72, pour = S.k > 2 && S.k < 6 ? Math.min(1, (S.k - 2) * 2, (6 - S.k) * 2) : 0;
        g.globalAlpha = 1; g.fillStyle = '#e9e2c8'; g.fillRect(0, 0, w, ty); g.strokeStyle = 'rgba(90,70,40,.15)'; g.lineWidth = 2; for (let x = w * 0.15; x < w * 0.85; x += m * 0.12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, ty); g.stroke(); } for (let y = m * 0.12; y < ty; y += m * 0.12) { g.beginPath(); g.moveTo(w * 0.15, y); g.lineTo(w * 0.85, y); g.stroke(); }
        for (const [bx, d] of [[w * 0.06, 1], [w * 0.11, -1], [w * 0.9, 1], [w * 0.95, -1]]) { const sw = Math.sin(t * 0.7 + bx) * m * 0.02 * d; g.strokeStyle = '#6a8a3a'; g.lineWidth = Math.max(4, m * 0.018); for (let k = 0; k < 6; k++) { const y0 = h - k * h * 0.17, y1 = y0 - h * 0.16; g.beginPath(); g.moveTo(bx + sw * k / 6, y0); g.lineTo(bx + sw * (k + 1) / 6, y1); g.stroke(); g.fillStyle = '#4f6a2a'; g.fillRect(bx + sw * (k + 1) / 6 - m * 0.012, y1 - 1, m * 0.024, 3); } g.fillStyle = colors.a; g.beginPath(); g.ellipse(bx + sw + m * 0.03 * d, h * 0.2, m * 0.035, m * 0.01, d * 0.4, 0, 6.283); g.fill(); }
        g.fillStyle = '#5a2e1a'; g.fillRect(w * 0.12, ty, w * 0.76, h * 0.05); g.fillStyle = '#3a1e10'; g.fillRect(w * 0.14, ty + h * 0.05, w * 0.03, h - ty); g.fillRect(w * 0.83, ty + h * 0.05, w * 0.03, h - ty);
        const cups = [w * 0.48, w * 0.6, w * 0.72]; for (const x of cups) { const s = m * 0.05; g.fillStyle = '#f4f0e4'; g.beginPath(); g.moveTo(x - s, ty - s); g.lineTo(x + s, ty - s); g.lineTo(x + s * 0.7, ty); g.lineTo(x - s * 0.7, ty); g.fill(); g.fillStyle = colors.b; g.fillRect(x - s, ty - s * 0.75, s * 2, s * 0.12); g.fillStyle = '#7a9a3a'; g.beginPath(); g.ellipse(x, ty - s, s * 0.9, s * 0.18, 0, 0, 6.283); g.fill(); }
        for (const s of S.st) { const x = cups[s.c], y = ty - m * 0.06 - s.y; g.globalAlpha = Math.max(0, s.a) * 0.5; g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.sin(t * 2 + s.ph) * 12, y - 10, x + Math.sin(t * 2 + s.ph + 1) * 6, y - 20); g.stroke(); }
        const px = w * 0.3, py = ty - m * 0.09, ang = -pour * 0.6; g.save(); g.translate(px, py); g.rotate(-ang); g.globalAlpha = 1; g.fillStyle = '#3a5a4a'; g.beginPath(); g.ellipse(0, 0, m * 0.09, m * 0.075, 0, 0, 6.283); g.fill(); g.fillStyle = '#2a4a3a'; g.fillRect(-m * 0.03, -m * 0.1, m * 0.06, m * 0.03); g.beginPath(); g.moveTo(m * 0.07, -m * 0.01); g.lineTo(m * 0.15, -m * 0.06); g.lineTo(m * 0.15, -m * 0.04); g.lineTo(m * 0.07, m * 0.03); g.fill(); g.strokeStyle = '#2a4a3a'; g.lineWidth = Math.max(3, m * 0.012); g.beginPath(); g.arc(-m * 0.09, 0, m * 0.04, 1.6, 4.7); g.stroke(); g.fillStyle = colors.b; g.fillRect(-m * 0.07, -m * 0.005, m * 0.14, m * 0.012); g.restore();
        if (pour > 0.5) { const sx = px + Math.cos(ang) * m * 0.15 + Math.sin(-ang) * m * 0.05, sy = py - m * 0.05 + m * 0.09 * pour; g.globalAlpha = 0.85; g.strokeStyle = '#9a7a2a'; g.lineWidth = 3; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(cups[0] - m * 0.03, sy, cups[0], ty - m * 0.05); g.stroke(); }
      },
    },
    // Springs: a hot spring among snowy rocks; steam rises, snow falls, ripples spread and a bucket bobs
    springs: {
      init() { S = { st: [], sn: Array.from({ length: Math.round(60 * amount()) + 15 }, () => ({ x: R() * w, y: R() * h, v: rnd(15, 35), ph: R() * 6.28 })), rp: [], n: 0, m: 0, rk: Array.from({ length: 14 }, (_, i) => ({ a: i / 14 * 6.283 + rnd(-0.1, 0.1), s: rnd(0.8, 1.3) })) }; },
      update(dt) { S.n -= dt; if (S.n <= 0 && S.st.length < 30) { S.n = 0.3; S.st.push({ x: w / 2 + rnd(-0.3, 0.3) * w, y: h * 0.7, r: rnd(10, 20), a: 0.35 }); } for (const s of S.st) { s.y -= dt * 22; s.r += dt * 8; s.a -= dt * 0.06; s.x += Math.sin(t + s.r) * 6 * dt; } S.st = S.st.filter((s) => s.a > 0); for (const p of S.sn) { p.y += p.v * dt; p.x += Math.sin(t + p.ph) * 10 * dt; if (p.y > h) { p.y = -5; p.x = R() * w; } } S.m -= dt; if (S.m <= 0 && S.rp.length < 8) { S.m = 1.1; S.rp.push({ x: w / 2 + rnd(-0.25, 0.25) * w, y: h * 0.72 + rnd(-0.04, 0.06) * h, r: 2, a: 0.6 }); } for (const r of S.rp) { r.r += dt * 26; r.a -= dt * 0.25; } S.rp = S.rp.filter((r) => r.a > 0); },
      draw() {
        const m = Math.min(w, h), cx = w / 2, cy = h * 0.72, rx = w * 0.36, ry = h * 0.13;
        g.globalAlpha = 1; g.fillStyle = '#4a5a6e'; g.beginPath(); g.moveTo(0, h * 0.55); g.lineTo(w * 0.2, h * 0.22); g.lineTo(w * 0.4, h * 0.45); g.lineTo(w * 0.62, h * 0.18); g.lineTo(w * 0.85, h * 0.42); g.lineTo(w, h * 0.3); g.lineTo(w, h * 0.6); g.lineTo(0, h * 0.6); g.fill();
        g.fillStyle = '#f2f6fa'; for (const [x, y] of [[0.2, 0.22], [0.62, 0.18]]) { g.beginPath(); g.moveTo(w * x, h * y); g.lineTo(w * x - w * 0.06, h * y + h * 0.1); g.lineTo(w * x + w * 0.07, h * y + h * 0.09); g.fill(); }
        g.fillStyle = '#e8eef4'; g.fillRect(0, h * 0.58, w, h * 0.42);
        g.fillStyle = '#2f7a78'; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 6.283); g.fill(); glowDot(cx, cy, rx, colors.a, 0.3);
        for (const r of S.rp) { g.globalAlpha = Math.max(0, r.a); g.strokeStyle = '#d8f4f0'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(r.x, r.y, r.r, r.r * 0.35, 0, 0, 6.283); g.stroke(); }
        for (const k of S.rk) { const x = cx + Math.cos(k.a) * rx * 1.02, y = cy + Math.sin(k.a) * ry * 1.08, s = m * 0.045 * k.s; g.globalAlpha = 1; g.fillStyle = '#6a7078'; g.beginPath(); g.ellipse(x, y, s * 1.3, s * 0.8, 0, 0, 6.283); g.fill(); g.fillStyle = '#f4f8fb'; g.beginPath(); g.ellipse(x, y - s * 0.45, s * 1.1, s * 0.35, 0, 0, 6.283); g.fill(); }
        const bx = cx + Math.sin(t * 0.3) * rx * 0.4, by = cy + Math.sin(t * 1.6) * 2, s = m * 0.035; g.globalAlpha = 1; g.fillStyle = '#a8784a'; g.fillRect(bx - s, by - s * 0.8, s * 2, s); g.fillStyle = colors.b; g.fillRect(bx - s, by - s * 0.5, s * 2, s * 0.12); g.fillRect(bx - s, by - s * 0.1, s * 2, s * 0.08);
        for (const st of S.st) { g.globalAlpha = Math.max(0, st.a); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(st.x, st.y, st.r, 0, 6.283); g.fill(); }
        for (const p of S.sn) { g.globalAlpha = 0.85; g.fillStyle = '#ffffff'; g.fillRect(p.x, p.y, 2, 2); }
      },
    },
    // Fireworks: rockets climb over the town and burst into falling stars, mirrored in the river below
    fireworks: {
      init() { S = { rk: [], pt: [], n: 0.3 }; },
      update(dt) {
        const pal = [colors.a, colors.b, '#7df9ff', '#ffffff', '#9dff6a']; S.n -= dt; if (S.n <= 0 && S.rk.length < 4) { S.n = rnd(0.5, 1.4); S.rk.push({ x: rnd(0.15, 0.85) * w, y: h * 0.72, vy: -rnd(0.55, 0.75) * h, top: rnd(0.12, 0.35) * h, c: pal[Math.floor(R() * pal.length)] }); }
        for (const r of S.rk) { r.y += r.vy * dt; r.vy += h * 0.25 * dt; if (r.y <= r.top || r.vy >= 0) { r.dead = 1; const n = 36 + Math.floor(R() * 24); for (let i = 0; i < n && S.pt.length < 420; i++) { const a = i / n * 6.283, v = rnd(0.7, 1) * Math.min(w, h) * 0.22; S.pt.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: 1, c: r.c }); } } }
        S.rk = S.rk.filter((r) => !r.dead); for (const p of S.pt) { p.vx *= 0.985; p.vy = p.vy * 0.985 + 60 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a -= dt * 0.55; } S.pt = S.pt.filter((p) => p.a > 0);
      },
      draw() {
        const m = Math.min(w, h), ry = h * 0.78;
        g.globalAlpha = 1; g.fillStyle = '#0d1030'; g.fillRect(0, ry, w, h - ry);
        for (const r of S.rk) { g.globalAlpha = 1; g.strokeStyle = '#ffe2a0'; g.lineWidth = 2; g.beginPath(); g.moveTo(r.x, r.y); g.lineTo(r.x, r.y + 18); g.stroke(); glowDot(r.x, r.y, 8, r.c, 0.8); }
        for (const p of S.pt) { g.globalAlpha = Math.max(0, p.a); g.fillStyle = p.c; g.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); if (p.y < ry) { g.globalAlpha = Math.max(0, p.a) * 0.25; g.fillRect(p.x - 1, ry + (ry - p.y) * 0.3, 2, 4); } }
        let x = 0, k = 0; g.globalAlpha = 1; while (x < w) { const bw = m * (0.05 + ((k * 37) % 7) * 0.01), bh = m * (0.08 + ((k * 53) % 9) * 0.025); g.fillStyle = '#080a1c'; g.fillRect(x, ry - bh, bw, bh); if (k % 3 === 0) { g.beginPath(); g.moveTo(x, ry - bh); g.lineTo(x + bw / 2, ry - bh - m * 0.04); g.lineTo(x + bw, ry - bh); g.fill(); } g.fillStyle = '#ffd36a'; for (let r = 0; r < 3; r++) if ((k + r) % 2) g.fillRect(x + bw * 0.3, ry - bh + m * 0.02 + r * m * 0.03, 3, 4); x += bw + 2; k++; }
        g.globalAlpha = 0.25; g.strokeStyle = '#6a7ad8'; g.lineWidth = 1; for (let y = ry + 6; y < h; y += 7) { g.beginPath(); g.moveTo(Math.sin(y + t) * 10, y); g.lineTo(w, y); g.stroke(); }
      },
    },
    // Owls: under a full moon, owls on the branches blink and turn their heads, and one glides across now and then
    owls: {
      init() { S = { st: Array.from({ length: Math.round(60 * amount()) + 15 }, () => ({ x: R() * w, y: R() * h * 0.6, s: rnd(0.8, 1.8), ph: R() * 6.28 })), ow: [[0.22, 0.48, 1], [0.7, 0.4, 0.85], [0.84, 0.62, 0.7]].map(([x, y, s]) => ({ x, y, s, bl: rnd(1, 5), lk: R() * 6.28 })), fly: -1, fy: 0.3 }; },
      update(dt) { for (const o of S.ow) { o.bl -= dt; if (o.bl < -0.15) o.bl = rnd(2, 6); o.lk += dt * 0.5; } if (S.fly < 0) { if (R() < dt * 0.08) { S.fly = 0; S.fy = rnd(0.15, 0.35); } } else { S.fly += dt * 0.12; if (S.fly > 1.2) S.fly = -1; } },
      draw() {
        const m = Math.min(w, h);
        for (const s of S.st) { g.globalAlpha = 0.3 + 0.4 * Math.sin(t * 1.2 + s.ph); g.fillStyle = '#ffffff'; g.fillRect(s.x, s.y, s.s, s.s); }
        glowDot(w * 0.5, h * 0.25, m * 0.45, colors.a, 0.35); g.globalAlpha = 1; g.fillStyle = '#f6efcf'; g.beginPath(); g.arc(w * 0.5, h * 0.25, m * 0.11, 0, 6.283); g.fill(); g.fillStyle = 'rgba(180,170,130,.35)'; for (const [dx, dy, r] of [[-0.3, -0.2, 0.2], [0.3, 0.2, 0.25], [0.05, 0.45, 0.12]]) { g.beginPath(); g.arc(w * 0.5 + dx * m * 0.11, h * 0.25 + dy * m * 0.11, r * m * 0.11, 0, 6.283); g.fill(); }
        g.fillStyle = '#0a0f16'; g.fillRect(0, h * 0.88, w, h * 0.12);
        for (const [x, s] of [[0.08, 1], [0.3, 0.8], [0.62, 1.1], [0.92, 0.9]]) { g.fillStyle = '#0d131c'; g.fillRect(w * x - m * 0.03 * s, h * 0.1, m * 0.06 * s, h); }
        g.strokeStyle = '#0d131c'; g.lineCap = 'round'; for (const o of S.ow) { g.lineWidth = Math.max(4, m * 0.02 * o.s); g.beginPath(); g.moveTo(w * o.x - m * 0.2, h * o.y + m * 0.07 * o.s); g.lineTo(w * o.x + m * 0.15, h * o.y + m * 0.06 * o.s); g.stroke(); } g.lineCap = 'butt';
        for (const o of S.ow) {
          const x = w * o.x, y = h * o.y, s = m * 0.06 * o.s, tilt = Math.sin(o.lk) * 0.25, lx = Math.sin(o.lk * 1.3) * s * 0.08;
          g.globalAlpha = 1; g.fillStyle = '#5a4a3a'; g.beginPath(); g.ellipse(x, y, s * 0.75, s, 0, 0, 6.283); g.fill(); g.fillStyle = '#c8b48a'; g.beginPath(); g.ellipse(x, y + s * 0.25, s * 0.45, s * 0.6, 0, 0, 6.283); g.fill();
          g.save(); g.translate(x, y - s * 0.75); g.rotate(tilt); g.fillStyle = '#5a4a3a'; g.beginPath(); g.ellipse(0, 0, s * 0.7, s * 0.55, 0, 0, 6.283); g.fill(); g.beginPath(); g.moveTo(-s * 0.6, -s * 0.3); g.lineTo(-s * 0.45, -s * 0.8); g.lineTo(-s * 0.25, -s * 0.45); g.moveTo(s * 0.6, -s * 0.3); g.lineTo(s * 0.45, -s * 0.8); g.lineTo(s * 0.25, -s * 0.45); g.fill();
          for (const d of [-1, 1]) { g.fillStyle = '#e8dcbc'; g.beginPath(); g.arc(d * s * 0.28, 0, s * 0.24, 0, 6.283); g.fill(); if (o.bl > 0) { g.fillStyle = colors.b; g.beginPath(); g.arc(d * s * 0.28 + lx, 0, s * 0.15, 0, 6.283); g.fill(); g.fillStyle = '#000000'; g.beginPath(); g.arc(d * s * 0.28 + lx, 0, s * 0.08, 0, 6.283); g.fill(); } else { g.strokeStyle = '#3a2e22'; g.lineWidth = 2; g.beginPath(); g.moveTo(d * s * 0.28 - s * 0.2, 0); g.lineTo(d * s * 0.28 + s * 0.2, 0); g.stroke(); } }
          g.fillStyle = '#e0a030'; g.beginPath(); g.moveTo(-s * 0.08, s * 0.15); g.lineTo(s * 0.08, s * 0.15); g.lineTo(0, s * 0.32); g.fill(); g.restore();
        }
        if (S.fly >= 0) { const x = -m * 0.2 + S.fly * (w + m * 0.4), y = h * S.fy + Math.sin(S.fly * 9) * m * 0.03, s = m * 0.05, fl = Math.sin(t * 8) * s * 0.6; g.globalAlpha = 1; g.fillStyle = '#1a1410'; g.beginPath(); g.ellipse(x, y, s * 0.5, s * 0.3, 0, 0, 6.283); g.fill(); g.beginPath(); g.moveTo(x - s * 0.2, y); g.quadraticCurveTo(x - s * 0.9, y - fl - s * 0.3, x - s * 1.6, y - fl); g.lineTo(x, y + s * 0.1); g.moveTo(x + s * 0.2, y); g.quadraticCurveTo(x + s * 0.9, y - fl - s * 0.3, x + s * 1.6, y - fl); g.lineTo(x, y + s * 0.1); g.fill(); }
      },
    },
    // ---------- K6-Y: the other fifteen ----------
    // Droplets: rain runs down a window, and the city lights behind it are soft and blurred
    droplets: {
      init() { S = { bk: Array.from({ length: Math.round(24 * amount()) + 8 }, () => ({ x: R() * w, y: rnd(0.3, 1) * h, r: rnd(0.03, 0.08), c: R() < 0.5, ph: R() * 6.28 })), dr: Array.from({ length: Math.round(45 * amount()) + 15 }, () => ({ x: R() * w, y: R() * h, s: rnd(2, 5), v: 0, k: rnd(0, 4) })), st: Array.from({ length: Math.round(50 * amount()) + 10 }, () => ({ x: R() * w, y: R() * h, l: rnd(8, 20) })) }; },
      update(dt) { for (const d of S.dr) { d.k -= dt; if (d.k <= 0) { d.v = Math.min(220, d.v + 260 * dt); if (R() < dt * 0.8) { d.k = rnd(0.3, 2); d.v = 0; } } d.y += d.v * dt; if (d.y > h + 10) { d.y = -10; d.x = R() * w; d.k = rnd(0, 3); } } for (const s of S.st) { s.y += 600 * dt; s.x -= 60 * dt; if (s.y > h) { s.y = -20; s.x = R() * (w + 100); } } },
      draw() {
        const m = Math.min(w, h);
        for (const b of S.bk) glowDot(b.x, b.y, m * b.r * (1 + 0.1 * Math.sin(t + b.ph)), b.c ? colors.a : colors.b, 0.35);
        g.globalAlpha = 0.18; g.strokeStyle = '#cfd8ea'; g.lineWidth = 1; g.beginPath(); for (const s of S.st) { g.moveTo(s.x, s.y); g.lineTo(s.x - s.l * 0.1, s.y + s.l); } g.stroke();
        for (const d of S.dr) {
          if (d.v > 0) { g.globalAlpha = 0.2; g.strokeStyle = '#e8f0ff'; g.lineWidth = d.s * 0.6; g.beginPath(); g.moveTo(d.x, d.y - Math.min(60, d.v * 0.4)); g.lineTo(d.x, d.y); g.stroke(); }
          g.globalAlpha = 0.5; g.fillStyle = '#dfe8f8'; g.beginPath(); g.ellipse(d.x, d.y, d.s, d.s * 1.25, 0, 0, 6.283); g.fill(); g.globalAlpha = 0.8; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(d.x - d.s * 0.3, d.y - d.s * 0.4, Math.max(0.6, d.s * 0.3), 0, 6.283); g.fill();
        }
        g.globalAlpha = 1; g.fillStyle = '#1a1e28'; g.fillRect(w * 0.5 - 6, 0, 12, h); g.fillRect(0, h * 0.5 - 6, w, 12); g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); g.fillRect(0, 0, 10, h); g.fillRect(w - 10, 0, 10, h);
      },
    },
    // Skaters: skaters glide round an ice rink under strings of lights, carving lines in the ice
    skaters: {
      init() { S = { sk: Array.from({ length: Math.round(4 * amount()) + 3 }, (_, i) => ({ a: R() * 6.28, v: rnd(0.25, 0.45) * (i % 3 ? 1 : -1), k: rnd(0.55, 0.95), c: i % 3, tr: [] })), sn: Array.from({ length: Math.round(40 * amount()) + 10 }, () => ({ x: R() * w, y: R() * h, v: rnd(10, 25) })) }; },
      pos(s) { return [w / 2 + Math.cos(s.a) * w * 0.38 * s.k, h * 0.66 + Math.sin(s.a) * h * 0.2 * s.k]; },
      update(dt) { for (const s of S.sk) { s.a += s.v * dt; s.tr.push(SCENES.skaters.pos(s)); if (s.tr.length > 30) s.tr.shift(); } for (const p of S.sn) { p.y += p.v * dt; if (p.y > h) { p.y = -4; p.x = R() * w; } } },
      draw() {
        const m = Math.min(w, h);
        g.globalAlpha = 1; g.fillStyle = '#20324a'; g.fillRect(0, h * 0.4, w, h * 0.6); g.fillStyle = '#d8ecf6'; g.beginPath(); g.ellipse(w / 2, h * 0.66, w * 0.45, h * 0.27, 0, 0, 6.283); g.fill();
        g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(w * 0.4, h * 0.6, w * 0.15, h * 0.05, -0.1, 0, 6.283); g.fill();
        g.strokeStyle = '#8a5a3a'; g.lineWidth = 4; g.beginPath(); g.ellipse(w / 2, h * 0.66, w * 0.45, h * 0.27, 0, 0, 6.283); g.stroke();
        for (const s of S.sk) { g.globalAlpha = 0.35; g.strokeStyle = '#9ab8cc'; g.lineWidth = 1; g.beginPath(); s.tr.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
        for (const s of S.sk) { const [x, y] = SCENES.skaters.pos(s), q = m * 0.03, col = [colors.a, colors.b, '#3a8a5a'][s.c], d = s.v > 0 ? -1 : 1; g.globalAlpha = 1; g.fillStyle = '#2a2a3a'; g.fillRect(x - q * 0.25, y - q * 1.2, q * 0.5, q * 1.2); g.fillStyle = col; g.fillRect(x - q * 0.4, y - q * 2.2, q * 0.8, q * 1.1); g.fillStyle = '#f2d2b8'; g.beginPath(); g.arc(x, y - q * 2.5, q * 0.32, 0, 6.283); g.fill(); g.fillStyle = col; g.fillRect(x - q * 0.35, y - q * 2.85, q * 0.7, q * 0.2); g.strokeStyle = col; g.lineWidth = Math.max(2, q * 0.2); g.beginPath(); g.moveTo(x, y - q * 2.1); g.lineTo(x + d * q * (0.8 + 0.2 * Math.sin(t * 6 + s.a)), y - q * 2.0); g.stroke(); g.strokeStyle = '#c8d0d8'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - q * 0.4, y); g.lineTo(x + q * 0.4, y); g.stroke(); }
        for (let k = 0; k < 2; k++) { const y0 = h * (0.1 + k * 0.12); g.globalAlpha = 0.7; g.strokeStyle = '#3a3a48'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= w; x += 20) g.lineTo(x, y0 + Math.sin(x / w * 6.283 * 2 + k) * h * 0.03); g.stroke(); for (let x = 10; x < w; x += 40) { const y = y0 + Math.sin(x / w * 6.283 * 2 + k) * h * 0.03 + 4; glowDot(x, y, 8, (x / 40 + k) % 2 < 1 ? colors.a : colors.b, 0.4 + 0.4 * Math.sin(t * 2 + x)); } }
        for (const p of S.sn) { g.globalAlpha = 0.8; g.fillStyle = '#ffffff'; g.fillRect(p.x, p.y, 2, 2); }
      },
    },
    // Stalls: a market street, striped awnings, swinging lamps, bunting, and people strolling past
    stalls: {
      init() { S = { pp: Array.from({ length: Math.round(6 * amount()) + 3 }, () => ({ x: R() * w, v: rnd(20, 45) * (R() < 0.5 ? 1 : -1), c: Math.floor(R() * 4), s: rnd(0.8, 1.15), ph: R() * 6.28 })) }; },
      update(dt) { for (const p of S.pp) { p.x += p.v * dt; if (p.x > w + 40) p.x = -40; if (p.x < -40) p.x = w + 40; } },
      draw() {
        const m = Math.min(w, h), gy = h * 0.82, n = Math.max(3, Math.round(w / (m * 0.4))), sw = w / n, cols = [colors.a, colors.b, '#3a8a7a', '#e8b830'];
        g.globalAlpha = 1; g.fillStyle = '#c89a6a'; g.fillRect(0, gy, w, h - gy); g.strokeStyle = 'rgba(80,50,30,.25)'; g.lineWidth = 1; for (let x = 0; x < w; x += 30) { g.beginPath(); g.moveTo(x, gy); g.lineTo(x - 20, h); g.stroke(); }
        for (let i = 0; i < n; i++) {
          const x = i * sw, top = gy - m * 0.38, col = cols[i % 4];
          g.fillStyle = '#6a4a2a'; g.fillRect(x + sw * 0.06, top, sw * 0.04, gy - top); g.fillRect(x + sw * 0.9, top, sw * 0.04, gy - top);
          g.fillStyle = '#8a6a44'; g.fillRect(x + sw * 0.06, gy - m * 0.12, sw * 0.88, m * 0.03);
          for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#f4ead8' : col; g.fillRect(x + sw * (0.04 + k * 0.153), top - m * 0.06, sw * 0.153, m * 0.08); g.beginPath(); g.arc(x + sw * (0.04 + k * 0.153 + 0.0765), top + m * 0.02, sw * 0.0765, 0, Math.PI); g.fill(); }
          for (let k = 0; k < 5; k++) { g.fillStyle = cols[(i + k) % 4]; g.beginPath(); g.arc(x + sw * (0.2 + k * 0.15), gy - m * 0.13, m * 0.02, Math.PI, 0); g.fill(); }
          const lx = x + sw * 0.5, ly = top + m * 0.05, sx = lx + Math.sin(t * 1.5 + i) * m * 0.02; g.strokeStyle = '#3a2a1a'; g.lineWidth = 1; g.beginPath(); g.moveTo(lx, ly); g.lineTo(sx, ly + m * 0.06); g.stroke(); glowDot(sx, ly + m * 0.075, m * 0.08, '#ffd36a', 0.45); g.globalAlpha = 1; g.fillStyle = '#ffcf6a'; g.fillRect(sx - m * 0.012, ly + m * 0.06, m * 0.024, m * 0.03);
        }
        g.strokeStyle = '#5a4a3a'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, h * 0.08); for (let x = 0; x <= w; x += 30) g.lineTo(x, h * 0.08 + Math.sin(x / w * 12) * h * 0.02); g.stroke();
        for (let x = 10, k = 0; x < w; x += 30, k++) { const y = h * 0.08 + Math.sin(x / w * 12) * h * 0.02; g.fillStyle = cols[k % 4]; g.beginPath(); g.moveTo(x - 8, y); g.lineTo(x + 8, y); g.lineTo(x + Math.sin(t * 3 + k) * 2, y + 16); g.fill(); }
        for (const p of S.pp) { const s = m * 0.05 * p.s, y = gy + m * 0.05 + Math.abs(Math.sin(t * 4 + p.ph)) * -2; g.globalAlpha = 0.85; g.fillStyle = '#2a2230'; g.fillRect(p.x - s * 0.25, y - s * 1.3, s * 0.5, s * 1.3); g.fillStyle = cols[p.c]; g.fillRect(p.x - s * 0.3, y - s * 1.3, s * 0.6, s * 0.7); g.fillStyle = '#2a2230'; g.beginPath(); g.arc(p.x, y - s * 1.5, s * 0.22, 0, 6.283); g.fill(); }
      },
    },
    // Sky whale: a great whale swims slowly through the clouds at dusk, birds trailing behind it
    skywhale: {
      init() { S = { x: rnd(0.2, 0.45), cl: Array.from({ length: Math.round(10 * amount()) + 5 }, () => ({ x: R() * w, y: rnd(0.1, 0.95) * h, s: rnd(0.6, 1.4), v: rnd(6, 16) })), st: Array.from({ length: Math.round(50 * amount()) + 10 }, () => ({ x: R() * w, y: R() * h * 0.5, ph: R() * 6.28 })) }; },
      update(dt) { S.x += dt * 0.025; if (S.x > 1.4) S.x = -0.4; for (const c of S.cl) { c.x -= c.v * dt; if (c.x < -200) { c.x = w + 200; c.y = rnd(0.1, 0.95) * h; } } },
      draw() {
        const m = Math.min(w, h), x = S.x * w, y = h * 0.42 + Math.sin(t * 0.4) * m * 0.04, L = m * 0.5, tl = Math.sin(t * 1.2) * L * 0.08;
        for (const s of S.st) { g.globalAlpha = 0.25 + 0.3 * Math.sin(t + s.ph); g.fillStyle = '#ffffff'; g.fillRect(s.x, s.y, 1.5, 1.5); }
        const cloud = (c, a) => { g.globalAlpha = a; g.fillStyle = '#e8d8f0'; for (const [dx, dy, r] of [[0, 0, 1], [0.8, 0.1, 0.8], [-0.8, 0.15, 0.7], [0.3, -0.4, 0.7]]) { g.beginPath(); g.arc(c.x + dx * 40 * c.s, c.y + dy * 40 * c.s, 40 * c.s * r, 0, 6.283); g.fill(); } };
        for (const c of S.cl) if (c.s < 1) cloud(c, 0.35);
        g.globalAlpha = 1; g.fillStyle = '#3a4a7a'; g.beginPath(); g.moveTo(x + L * 0.5, y); g.quadraticCurveTo(x + L * 0.4, y - L * 0.22, x, y - L * 0.2); g.quadraticCurveTo(x - L * 0.4, y - L * 0.15, x - L * 0.6, y + tl * 0.3); g.lineTo(x - L * 0.8, y - L * 0.12 + tl); g.lineTo(x - L * 0.75, y + tl * 0.5); g.lineTo(x - L * 0.8, y + L * 0.12 + tl); g.lineTo(x - L * 0.6, y + L * 0.03); g.quadraticCurveTo(x - L * 0.2, y + L * 0.2, x + L * 0.3, y + L * 0.1); g.quadraticCurveTo(x + L * 0.5, y + L * 0.05, x + L * 0.5, y); g.fill();
        g.fillStyle = '#cfd8f0'; g.beginPath(); g.moveTo(x + L * 0.45, y + L * 0.04); g.quadraticCurveTo(x, y + L * 0.2, x - L * 0.5, y + L * 0.05); g.quadraticCurveTo(x, y + L * 0.12, x + L * 0.45, y + L * 0.04); g.fill();
        g.fillStyle = '#2c3a66'; g.beginPath(); g.moveTo(x + L * 0.05, y + L * 0.06); g.lineTo(x - L * 0.08, y + L * 0.2 + Math.sin(t * 1.2) * L * 0.04); g.lineTo(x - L * 0.12, y + L * 0.08); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + L * 0.32, y - L * 0.02, Math.max(2, L * 0.015), 0, 6.283); g.fill();
        g.strokeStyle = colors.a; g.globalAlpha = 0.5; g.lineWidth = 1.5; for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(x - L * 0.3 + k * L * 0.12, y - L * 0.12); g.lineTo(x - L * 0.3 + k * L * 0.12, y + L * 0.06); g.stroke(); }
        g.globalAlpha = 0.8; g.strokeStyle = '#2a2a3a'; g.lineWidth = 1.4; for (let k = 0; k < 5; k++) { const bx = x - L * (0.9 + k * 0.15), by = y - L * 0.2 + Math.sin(t * 2 + k) * L * 0.05, f = Math.sin(t * 8 + k) * 4; g.beginPath(); g.moveTo(bx - 6, by - f); g.lineTo(bx, by); g.lineTo(bx + 6, by - f); g.stroke(); }
        for (const c of S.cl) if (c.s >= 1) cloud(c, 0.55);
      },
    },
    // Quills: a quill writes line after line on old paper, dips into its inkwell, and the page turns
    quills: {
      init() { S = { ln: 0, p: 0, dots: [], bl: [] }; },
      update(dt) { S.p += dt * 0.22; if (S.p >= 1) { S.p = 0; S.ln++; if (R() < 0.4 && S.bl.length < 6) S.bl.push({ x: rnd(0.2, 0.8), y: rnd(0.2, 0.8), r: rnd(0.008, 0.02), a: 0.6 }); if (S.ln >= 8) { S.ln = 0; S.bl.length = 0; } } for (const b of S.bl) b.a = Math.max(0.25, b.a - dt * 0.02); },
      line(k, f) { const pts = []; for (let i = 0; i <= 40 * f; i++) { const u = i / 40; pts.push([u, Math.sin(u * 40 + k * 3) * 0.25 + Math.sin(u * 13 + k) * 0.2]); } return pts; },
      draw() {
        const m = Math.min(w, h), px = w * 0.15, pw = w * 0.7, py = h * 0.1, ph = h * 0.8, lh = ph / 10;
        g.globalAlpha = 1; g.fillStyle = '#3a2416'; g.fillRect(0, 0, w, h); g.fillStyle = '#f1e2bc'; g.fillRect(px, py, pw, ph); g.fillStyle = 'rgba(160,110,50,.15)'; g.fillRect(px, py, pw, ph * 0.04); g.fillRect(px, py + ph * 0.96, pw, ph * 0.04);
        g.strokeStyle = 'rgba(120,90,50,.25)'; g.lineWidth = 1; for (let k = 1; k <= 9; k++) { g.beginPath(); g.moveTo(px + pw * 0.06, py + k * lh); g.lineTo(px + pw * 0.94, py + k * lh); g.stroke(); }
        g.strokeStyle = '#2a1a3a'; g.lineWidth = Math.max(1.5, m * 0.004); for (let k = 0; k <= S.ln; k++) { const pts = SCENES.quills.line(k, k < S.ln ? 1 : S.p); g.beginPath(); pts.forEach(([u, v], i) => { const X = px + pw * (0.08 + u * 0.84), Y = py + (k + 1) * lh - lh * 0.3 + v * lh * 0.4; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); }
        for (const b of S.bl) { g.globalAlpha = b.a; g.fillStyle = '#2a1a3a'; g.beginPath(); g.arc(px + pw * b.x, py + ph * b.y, m * b.r, 0, 6.283); g.fill(); }
        const u = S.p, v = Math.sin(u * 40 + S.ln * 3) * 0.25 + Math.sin(u * 13 + S.ln) * 0.2, qx = px + pw * (0.08 + u * 0.84), qy = py + (S.ln + 1) * lh - lh * 0.3 + v * lh * 0.4;
        g.globalAlpha = 1; g.strokeStyle = '#3a2a1a'; g.lineWidth = 2; g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + m * 0.12, qy - m * 0.18); g.stroke(); g.fillStyle = '#f8f4ea'; g.beginPath(); g.moveTo(qx + m * 0.02, qy - m * 0.03); g.quadraticCurveTo(qx + m * 0.14, qy - m * 0.08, qx + m * 0.14, qy - m * 0.22); g.quadraticCurveTo(qx + m * 0.06, qy - m * 0.12, qx + m * 0.02, qy - m * 0.03); g.fill(); g.strokeStyle = 'rgba(120,100,80,.5)'; g.lineWidth = 1; for (let k = 1; k < 6; k++) { g.beginPath(); g.moveTo(qx + m * (0.02 + k * 0.02), qy - m * (0.03 + k * 0.03)); g.lineTo(qx + m * (0.04 + k * 0.02), qy - m * (0.02 + k * 0.03)); g.stroke(); }
        const ix = px + pw + m * 0.08, iy = h * 0.8; g.fillStyle = '#1a1a2a'; g.beginPath(); g.ellipse(ix, iy, m * 0.05, m * 0.04, 0, 0, 6.283); g.fill(); g.fillRect(ix - m * 0.025, iy - m * 0.06, m * 0.05, m * 0.03); g.fillStyle = colors.a; g.globalAlpha = 0.6; g.beginPath(); g.ellipse(ix - m * 0.015, iy - m * 0.01, m * 0.012, m * 0.02, 0, 0, 6.283); g.fill();
      },
    },
    // Weave: a shuttle flies to and fro on a loom, laying row after row of coloured thread
    weave: {
      init() { S = { rows: [], p: 0, d: 1, c: 0 }; },
      update(dt) { S.p += dt * 0.9; if (S.p >= 1) { S.p = 0; S.rows.push({ c: S.c, d: S.d }); S.d = -S.d; if (R() < 0.35) S.c = (S.c + 1) % 5; const max = Math.ceil(h * 0.7 / Math.max(8, Math.min(w, h) * 0.025)); if (S.rows.length > max) S.rows.shift(); } },
      draw() {
        const m = Math.min(w, h), rh = Math.max(8, m * 0.025), x0 = w * 0.1, x1 = w * 0.9, cols = [colors.a, colors.b, '#3a8ad8', '#e8b830', '#3fa65a'], by = h * 0.85;
        g.globalAlpha = 1; g.fillStyle = '#5a3a22'; g.fillRect(x0 - m * 0.04, h * 0.05, m * 0.03, h * 0.9); g.fillRect(x1 + m * 0.01, h * 0.05, m * 0.03, h * 0.9); g.fillRect(x0 - m * 0.04, h * 0.05, x1 - x0 + m * 0.08, m * 0.03);
        g.strokeStyle = 'rgba(240,230,210,.6)'; g.lineWidth = 1; for (let x = x0; x <= x1; x += Math.max(5, m * 0.012)) { g.beginPath(); g.moveTo(x, h * 0.08); g.lineTo(x, by); g.stroke(); }
        S.rows.forEach((r, i) => { const y = by - (S.rows.length - i) * rh; g.globalAlpha = 1; g.fillStyle = cols[r.c]; g.fillRect(x0, y, x1 - x0, rh * 0.85); g.fillStyle = 'rgba(0,0,0,.15)'; for (let x = x0 + ((i % 2) * m * 0.012); x < x1; x += m * 0.024) g.fillRect(x, y, m * 0.012, rh * 0.85); });
        const y = by - rh * 0.2, f = S.d > 0 ? S.p : 1 - S.p, sx = x0 + (x1 - x0) * f; g.globalAlpha = 1; g.fillStyle = cols[S.c]; g.fillRect(S.d > 0 ? x0 : sx, y, S.d > 0 ? sx - x0 : x1 - sx, rh * 0.6);
        g.fillStyle = '#8a5a2a'; g.beginPath(); g.moveTo(sx - m * 0.06, y + rh * 0.3); g.quadraticCurveTo(sx, y - rh, sx + m * 0.06, y + rh * 0.3); g.quadraticCurveTo(sx, y + rh * 1.4, sx - m * 0.06, y + rh * 0.3); g.fill(); g.fillStyle = cols[S.c]; g.fillRect(sx - m * 0.02, y, m * 0.04, rh * 0.6);
        g.fillStyle = '#6a4a2a'; g.fillRect(x0 - m * 0.02, by + rh * 0.4 + Math.abs(Math.sin(t * 3)) * 4, x1 - x0 + m * 0.04, m * 0.02);
      },
    },
    // Wyrm trail: a long chain of lanterns winds up a mountain path at night, lighting beacons on the peaks
    wyrmtrail: {
      init() { S = { p: rnd(0.4, 0.6), st: Array.from({ length: Math.round(60 * amount()) + 15 }, () => ({ x: R() * w, y: R() * h * 0.5, ph: R() * 6.28 })) }; },
      at(u) { return [w * (0.05 + 0.9 * (0.5 + 0.42 * Math.sin(u * 9))), h * (0.92 - u * 0.62)]; },
      update(dt) { S.p += dt * 0.04; if (S.p > 1.3) S.p = 0; },
      draw() {
        const m = Math.min(w, h);
        for (const s of S.st) { g.globalAlpha = 0.3 + 0.3 * Math.sin(t + s.ph); g.fillStyle = '#ffffff'; g.fillRect(s.x, s.y, 1.5, 1.5); }
        g.globalAlpha = 1; g.fillStyle = '#1c2236'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, h * 0.45); g.lineTo(w * 0.25, h * 0.22); g.lineTo(w * 0.5, h * 0.3); g.lineTo(w * 0.72, h * 0.18); g.lineTo(w, h * 0.4); g.lineTo(w, h); g.fill();
        g.fillStyle = '#e8eef8'; for (const [x, y] of [[0.25, 0.22], [0.72, 0.18]]) { g.beginPath(); g.moveTo(w * x, h * y); g.lineTo(w * x - w * 0.05, h * y + h * 0.07); g.lineTo(w * x + w * 0.05, h * y + h * 0.07); g.fill(); }
        g.strokeStyle = 'rgba(120,110,140,.35)'; g.lineWidth = Math.max(3, m * 0.015); g.beginPath(); for (let i = 0; i <= 80; i++) { const [x, y] = SCENES.wyrmtrail.at(i / 80); if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
        for (const [k, [x, y]] of [[0.35, [w * 0.25, h * 0.2]], [0.75, [w * 0.72, h * 0.16]]].map(([k, p]) => [k, p])) { const lit = S.p > k; glowDot(x, y, m * 0.12, lit ? colors.a : '#444455', lit ? 0.7 : 0.2); g.globalAlpha = 1; g.fillStyle = '#3a2a2a'; g.fillRect(x - 4, y - 2, 8, 10); }
        for (let i = 0; i < 26; i++) { const u = S.p - i * 0.012; if (u < 0 || u > 1) continue; const [x, y] = SCENES.wyrmtrail.at(u), s = m * (i ? 0.012 : 0.022); glowDot(x, y, s * 4, colors.a, 0.35); g.globalAlpha = 1; g.fillStyle = i ? '#ffd36a' : colors.b; g.beginPath(); g.arc(x, y, s, 0, 6.283); g.fill(); if (!i) { g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(x + s * 0.4, y - s * 0.3, s * 0.2, 0, 6.283); g.fill(); } }
      },
    },
    // Vault: crown jewels glint on dark velvet while a beam of light sweeps across them
    vault: {
      init() { S = { gm: Array.from({ length: Math.round(16 * amount()) + 8 }, () => ({ x: R() * w, y: rnd(0.2, 0.95) * h, s: rnd(0.6, 1.4), c: Math.floor(R() * 4), n: 4 + Math.floor(R() * 3), r: R() * 6.28 })), sp: [] }; },
      update(dt) { const bx = (Math.sin(t * 0.3) * 0.5 + 0.5) * w; for (const gm of S.gm) if (Math.abs(gm.x - bx) < 30 && R() < dt * 3 && S.sp.length < 40) S.sp.push({ x: gm.x, y: gm.y, a: 1, s: rnd(4, 9) }); for (const p of S.sp) p.a -= dt * 1.4; S.sp = S.sp.filter((p) => p.a > 0); },
      draw() {
        const m = Math.min(w, h), cols = [colors.a, colors.b, '#3fb0ff', '#3fd88a'], bx = (Math.sin(t * 0.3) * 0.5 + 0.5) * w;
        g.globalAlpha = 1; g.fillStyle = '#3a0e1e'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.03)'; g.lineWidth = 1; for (let x = -h; x < w; x += 14) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke(); }
        g.globalAlpha = 0.12; g.fillStyle = '#fff4d8'; g.beginPath(); g.moveTo(bx - m * 0.05, 0); g.lineTo(bx + m * 0.05, 0); g.lineTo(bx + m * 0.25, h); g.lineTo(bx - m * 0.15, h); g.fill();
        for (const gm of S.gm) { const s = m * 0.03 * gm.s, lit = Math.max(0, 1 - Math.abs(gm.x - bx) / (m * 0.3)); g.globalAlpha = 1; g.fillStyle = cols[gm.c]; g.beginPath(); for (let k = 0; k < gm.n; k++) { const a = gm.r + k / gm.n * 6.283; g.lineTo(gm.x + Math.cos(a) * s, gm.y + Math.sin(a) * s); } g.closePath(); g.fill(); g.globalAlpha = 0.35 + lit * 0.5; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(gm.x, gm.y - s * 0.6); g.lineTo(gm.x + s * 0.4, gm.y); g.lineTo(gm.x, gm.y + s * 0.2); g.fill(); }
        const cx = w / 2, cy = h * 0.5, c = m * 0.16; g.globalAlpha = 1; g.fillStyle = '#5a1a2e'; g.beginPath(); g.ellipse(cx, cy + c * 0.75, c * 1.4, c * 0.3, 0, 0, 6.283); g.fill();
        g.fillStyle = '#e8b830'; g.beginPath(); g.moveTo(cx - c, cy + c * 0.6); g.lineTo(cx - c, cy - c * 0.2); g.lineTo(cx - c * 0.5, cy + c * 0.15); g.lineTo(cx, cy - c * 0.5); g.lineTo(cx + c * 0.5, cy + c * 0.15); g.lineTo(cx + c, cy - c * 0.2); g.lineTo(cx + c, cy + c * 0.6); g.fill(); g.fillStyle = '#b8861a'; g.fillRect(cx - c, cy + c * 0.4, c * 2, c * 0.2);
        for (const [dx, col] of [[-0.6, cols[2]], [0, cols[0]], [0.6, cols[3]]]) { g.fillStyle = col; g.beginPath(); g.arc(cx + dx * c, cy + c * 0.5, c * 0.08, 0, 6.283); g.fill(); } for (const dx of [-1, -0.5, 0, 0.5, 1]) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx + dx * c, cy - (dx === 0 ? c * 0.5 : Math.abs(dx) === 1 ? c * 0.2 : -c * 0.15), c * 0.07, 0, 6.283); g.fill(); }
        for (const p of S.sp) { g.globalAlpha = Math.max(0, p.a); g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p.x - p.s, p.y); g.lineTo(p.x + p.s, p.y); g.moveTo(p.x, p.y - p.s); g.lineTo(p.x, p.y + p.s); g.stroke(); }
      },
    },
    // Fleet: little ships cross a navy sea chart, leaving dotted wakes, round a turning compass rose
    fleet: {
      init() { S = { sh: Array.from({ length: Math.round(4 * amount()) + 3 }, (_, i) => ({ a: R() * 6.28, rx: rnd(0.2, 0.45), ry: rnd(0.15, 0.38), v: rnd(0.08, 0.16) * (i % 2 ? 1 : -1), c: i % 2, tr: [] })) }; },
      pos(s) { return [w / 2 + Math.cos(s.a) * w * s.rx, h / 2 + Math.sin(s.a) * h * s.ry]; },
      update(dt) { for (const s of S.sh) { s.a += s.v * dt; s.k = (s.k || 0) - dt; if (s.k <= 0) { s.k = 0.3; s.tr.push(SCENES.fleet.pos(s)); if (s.tr.length > 16) s.tr.shift(); } } },
      draw() {
        const m = Math.min(w, h), gp = Math.max(40, m * 0.12);
        g.globalAlpha = 0.25; g.strokeStyle = '#e8d8a8'; g.lineWidth = 1; g.beginPath(); for (let x = 0; x <= w; x += gp) { g.moveTo(x, 0); g.lineTo(x, h); } for (let y = 0; y <= h; y += gp) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
        const cx = w * 0.85, cy = h * 0.8, r = m * 0.12; g.save(); g.translate(cx, cy); g.rotate(t * 0.05); g.globalAlpha = 0.6; g.strokeStyle = '#e8d8a8'; g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.stroke(); for (let k = 0; k < 8; k++) { const a = k * 0.785, l = k % 2 ? r * 0.55 : r; g.fillStyle = k % 2 ? '#c8b880' : colors.a; g.beginPath(); g.moveTo(Math.cos(a) * l, Math.sin(a) * l); g.lineTo(Math.cos(a + 0.2) * r * 0.15, Math.sin(a + 0.2) * r * 0.15); g.lineTo(Math.cos(a - 0.2) * r * 0.15, Math.sin(a - 0.2) * r * 0.15); g.fill(); } g.restore();
        g.globalAlpha = 0.5; g.fillStyle = '#4a6a3a'; g.beginPath(); g.ellipse(w * 0.12, h * 0.2, m * 0.12, m * 0.07, 0.3, 0, 6.283); g.fill(); g.beginPath(); g.ellipse(w * 0.55, h * 0.1, m * 0.08, m * 0.04, -0.2, 0, 6.283); g.fill();
        for (const s of S.sh) { g.globalAlpha = 0.6; g.fillStyle = '#e8d8a8'; for (const [x, y] of s.tr) g.fillRect(x - 1, y - 1, 2, 2); const [x, y] = SCENES.fleet.pos(s), q = m * 0.03, d = s.v > 0 ? 1 : -1; g.globalAlpha = 1; g.fillStyle = '#5a3a22'; g.beginPath(); g.moveTo(x - q, y); g.lineTo(x + q, y); g.lineTo(x + q * 0.7, y + q * 0.4); g.lineTo(x - q * 0.7, y + q * 0.4); g.fill(); g.fillStyle = '#f4ead8'; g.beginPath(); g.moveTo(x, y - q * 1.4); g.lineTo(x + d * q * 0.8, y - q * 0.2); g.lineTo(x, y - q * 0.2); g.fill(); g.fillStyle = s.c ? colors.b : colors.a; g.fillRect(x - 1, y - q * 1.7, q * 0.5, q * 0.25); }
      },
    },
    // Trophies: cups and medals on long shelves, and a spotlight sweeps along, making each one sparkle
    trophies: {
      init() { S = { sp: [] }; },
      update(dt) { const lx = (Math.sin(t * 0.4) * 0.5 + 0.5) * w; if (R() < dt * 8 && S.sp.length < 30) S.sp.push({ x: lx + rnd(-40, 40), y: h * (0.2 + Math.floor(R() * 3) * 0.28) + rnd(-30, 10), a: 1 }); for (const p of S.sp) p.a -= dt * 1.5; S.sp = S.sp.filter((p) => p.a > 0); },
      draw() {
        const m = Math.min(w, h), lx = (Math.sin(t * 0.4) * 0.5 + 0.5) * w, step = Math.max(60, m * 0.18);
        g.globalAlpha = 1; g.fillStyle = '#2a1a14'; g.fillRect(0, 0, w, h);
        for (let r = 0; r < 3; r++) {
          const sy = h * (0.3 + r * 0.28); g.fillStyle = '#6a4228'; g.fillRect(0, sy, w, m * 0.025); g.fillStyle = '#4a2c18'; g.fillRect(0, sy + m * 0.025, w, m * 0.01);
          for (let x = step * 0.5, k = 0; x < w; x += step, k++) {
            const kind = (k + r) % 3, s = m * 0.05, col = (k + r * 2) % 4 === 0 ? '#c0c8d0' : (k + r) % 5 === 0 ? '#c8783a' : colors.a;
            g.fillStyle = col;
            if (kind === 0) { g.fillRect(x - s * 0.5, sy - s * 0.25, s, s * 0.25); g.fillRect(x - s * 0.1, sy - s * 0.7, s * 0.2, s * 0.45); g.beginPath(); g.moveTo(x - s * 0.6, sy - s * 1.6); g.lineTo(x + s * 0.6, sy - s * 1.6); g.quadraticCurveTo(x + s * 0.5, sy - s * 0.7, x, sy - s * 0.7); g.quadraticCurveTo(x - s * 0.5, sy - s * 0.7, x - s * 0.6, sy - s * 1.6); g.fill(); g.strokeStyle = col; g.lineWidth = Math.max(2, s * 0.1); g.beginPath(); g.arc(x - s * 0.6, sy - s * 1.3, s * 0.22, 1.6, 4.7); g.arc(x + s * 0.6, sy - s * 1.3, s * 0.22, -1.6, 1.6); g.stroke(); }
            else if (kind === 1) { g.fillStyle = colors.b; g.beginPath(); g.moveTo(x - s * 0.25, sy - s * 1.6); g.lineTo(x, sy - s * 0.9); g.lineTo(x + s * 0.25, sy - s * 1.6); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(x, sy - s * 0.6, s * 0.4, 0, 6.283); g.fill(); g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.arc(x, sy - s * 0.6, s * 0.25, 0, 6.283); g.fill(); }
            else { g.fillRect(x - s * 0.4, sy - s * 0.3, s * 0.8, s * 0.3); g.beginPath(); g.moveTo(x, sy - s * 1.5); for (let q = 0; q < 10; q++) { const a = -Math.PI / 2 + q * 0.628, rr = q % 2 ? s * 0.22 : s * 0.5; g.lineTo(x + Math.cos(a) * rr, sy - s * 0.95 + Math.sin(a) * rr); } g.fill(); }
            const lit = Math.max(0, 1 - Math.abs(x - lx) / (m * 0.3)); if (lit > 0) { g.globalAlpha = lit * 0.35; g.fillStyle = '#ffffff'; g.fillRect(x - s * 0.15, sy - s * 1.5, s * 0.12, s * 0.7); g.globalAlpha = 1; }
          }
        }
        g.globalAlpha = 0.1; g.fillStyle = '#fff4d8'; g.beginPath(); g.moveTo(w / 2 - 10, 0); g.lineTo(w / 2 + 10, 0); g.lineTo(lx + m * 0.25, h); g.lineTo(lx - m * 0.25, h); g.fill();
        for (const p of S.sp) { g.globalAlpha = Math.max(0, p.a); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(p.x, p.y - 6); g.lineTo(p.x + 1.5, p.y); g.lineTo(p.x, p.y + 6); g.lineTo(p.x - 1.5, p.y); g.fill(); }
      },
    },
    // Confetti: a victory parade, confetti and streamers fall, flags wave and balloons float away
    confetti: {
      init() { S = { cf: Array.from({ length: Math.round(120 * amount()) + 30 }, () => SCENES.confetti.bit(true)), bl: [], n: 0 }; },
      bit(any) { return { x: R() * w, y: any ? R() * h : -10, v: rnd(40, 90), r: R() * 6.28, sp: rnd(2, 6), c: Math.floor(R() * 5), sw: rnd(0.5, 2), ph: R() * 6.28 }; },
      update(dt) { for (const c of S.cf) { c.y += c.v * dt; c.x += Math.sin(t * c.sw + c.ph) * 30 * dt; c.r += c.sp * dt; if (c.y > h + 10) Object.assign(c, SCENES.confetti.bit(false)); } S.n -= dt; if (S.n <= 0 && S.bl.length < 6) { S.n = rnd(2, 4); S.bl.push({ x: rnd(0.1, 0.9) * w, y: h + 40, c: Math.floor(R() * 5) }); } for (const b of S.bl) b.y -= 40 * dt; S.bl = S.bl.filter((b) => b.y > -80); },
      draw() {
        const m = Math.min(w, h), cols = [colors.a, colors.b, '#3a8ad8', '#3fd88a', '#ffffff'];
        for (const b of S.bl) { const x = b.x + Math.sin(t + b.y * 0.01) * 10; g.globalAlpha = 0.85; g.strokeStyle = '#888888'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, b.y + 28); g.quadraticCurveTo(x + 6, b.y + 45, x, b.y + 60); g.stroke(); g.fillStyle = cols[b.c]; g.beginPath(); g.ellipse(x, b.y, 18, 24, 0, 0, 6.283); g.fill(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(x - 6, b.y - 8, 4, 7, -0.4, 0, 6.283); g.fill(); }
        for (let k = 0; k < 2; k++) { g.globalAlpha = 0.8; g.strokeStyle = cols[k]; g.lineWidth = Math.max(3, m * 0.01); g.beginPath(); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * (0.04 + k * 0.04) + Math.sin(x * 0.02 + t * 2 + k) * 8 + Math.sin(x / w * 3.14) * h * 0.04); g.stroke(); }
        for (const x of [w * 0.05, w * 0.95]) { g.globalAlpha = 1; g.fillStyle = '#6a5a4a'; g.fillRect(x - 2, h * 0.3, 4, h * 0.7); g.fillStyle = colors.b; g.beginPath(); g.moveTo(x, h * 0.3); for (let k = 0; k <= 6; k++) g.lineTo(x + (x < w / 2 ? 1 : -1) * k * m * 0.02, h * 0.3 + Math.sin(t * 4 - k) * 4 * k / 6); for (let k = 6; k >= 0; k--) g.lineTo(x + (x < w / 2 ? 1 : -1) * k * m * 0.02, h * 0.3 + m * 0.08 + Math.sin(t * 4 - k) * 4 * k / 6); g.fill(); }
        for (const c of S.cf) { g.save(); g.translate(c.x, c.y); g.rotate(c.r); g.scale(1, Math.abs(Math.cos(c.r * 1.7)) + 0.15); g.globalAlpha = 0.9; g.fillStyle = cols[c.c]; g.fillRect(-4, -2.5, 8, 5); g.restore(); }
      },
    },
    // Chests: treasure chests on the sea floor open and shut, letting out coins and bubbles, in shafts of light
    chests: {
      init() { S = { bu: [], co: [], wd: Array.from({ length: Math.round(10 * amount()) + 5 }, () => ({ x: R() * w, h: rnd(0.1, 0.3), ph: R() * 6.28 })), fs: Array.from({ length: Math.round(5 * amount()) + 2 }, () => ({ x: R() * w, y: rnd(0.2, 0.6) * h, v: rnd(20, 40) * (R() < 0.5 ? 1 : -1), c: R() < 0.5 })) }; },
      lid(i) { return Math.max(0, Math.sin(t * 0.6 + i * 2.1)); },
      update(dt) { const xs = [0.25, 0.55, 0.8]; xs.forEach((x, i) => { if (SCENES.chests.lid(i) > 0.7 && R() < dt * 6) { if (S.bu.length < 40) S.bu.push({ x: x * w + rnd(-15, 15), y: h * 0.82, r: rnd(2, 5) }); if (S.co.length < 20 && R() < 0.4) S.co.push({ x: x * w, y: h * 0.82, vx: rnd(-30, 30), vy: rnd(-90, -50), a: 1 }); } }); for (const b of S.bu) { b.y -= 40 * dt; b.x += Math.sin(t * 2 + b.y * 0.05) * 10 * dt; } S.bu = S.bu.filter((b) => b.y > -10); for (const c of S.co) { c.vy += 120 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a -= dt * 0.6; } S.co = S.co.filter((c) => c.a > 0); for (const f of S.fs) { f.x += f.v * dt; if (f.x > w + 30) f.x = -30; if (f.x < -30) f.x = w + 30; } },
      draw() {
        const m = Math.min(w, h), gy = h * 0.84;
        for (let k = 0; k < 4; k++) { g.globalAlpha = 0.06 + 0.03 * Math.sin(t * 0.5 + k); g.fillStyle = '#ffffff'; const x = w * (0.15 + k * 0.25); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + m * 0.08, 0); g.lineTo(x + m * 0.2, gy); g.lineTo(x + m * 0.05, gy); g.fill(); }
        g.globalAlpha = 1; g.fillStyle = '#c8b07a'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 30) g.lineTo(x, gy + Math.sin(x * 0.01) * 6); g.lineTo(w, h); g.fill();
        for (const s of S.wd) { g.strokeStyle = '#2f7a4a'; g.lineWidth = 4; g.beginPath(); g.moveTo(s.x, gy + 4); for (let k = 1; k <= 6; k++) g.lineTo(s.x + Math.sin(t * 1.2 + s.ph + k * 0.6) * 8 * k / 6, gy - s.h * h * k / 6); g.stroke(); }
        for (const f of S.fs) { const d = f.v > 0 ? 1 : -1, s = m * 0.025; g.fillStyle = f.c ? colors.b : '#ffb03a'; g.beginPath(); g.ellipse(f.x, f.y, s, s * 0.55, 0, 0, 6.283); g.fill(); g.beginPath(); g.moveTo(f.x - d * s * 0.8, f.y); g.lineTo(f.x - d * s * 1.5, f.y - s * 0.5); g.lineTo(f.x - d * s * 1.5, f.y + s * 0.5); g.fill(); }
        [0.25, 0.55, 0.8].forEach((x, i) => { const cx = x * w, s = m * 0.07, o = SCENES.chests.lid(i); g.fillStyle = '#6a3a1a'; g.fillRect(cx - s, gy - s * 0.7, s * 2, s * 0.7); g.fillStyle = '#d8a830'; g.fillRect(cx - s, gy - s * 0.45, s * 2, s * 0.08); g.fillRect(cx - s * 0.1, gy - s * 0.7, s * 0.2, s * 0.3); if (o > 0.3) glowDot(cx, gy - s * 0.7, s * 1.2, colors.a, o * 0.6); g.save(); g.translate(cx - s, gy - s * 0.7); g.rotate(-o * 1.1); g.fillStyle = '#7a4a22'; g.beginPath(); g.moveTo(0, 0); g.lineTo(s * 2, 0); g.quadraticCurveTo(s * 2, -s * 0.6, s, -s * 0.6); g.quadraticCurveTo(0, -s * 0.6, 0, 0); g.fill(); g.restore(); });
        for (const c of S.co) { g.globalAlpha = Math.max(0, c.a); g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(c.x, c.y, 4, 4 * Math.abs(Math.cos(t * 6 + c.x)) + 0.5, 0, 0, 6.283); g.fill(); }
        for (const b of S.bu) { g.globalAlpha = 0.5; g.strokeStyle = '#e0f6ff'; g.lineWidth = 1; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 6.283); g.stroke(); }
      },
    },
    // Candles: candles burn on a writing desk late at night; their flames flicker and moths circle the light
    candles: {
      init() { S = { c: [0.2, 0.32, 0.5, 0.66, 0.8].map((x, i) => ({ x, hh: rnd(0.12, 0.3), ph: R() * 6.28, i })), mo: Array.from({ length: Math.round(4 * amount()) + 2 }, () => ({ a: R() * 6.28, k: Math.floor(R() * 5), r: rnd(30, 70), v: rnd(1.5, 3) })) }; },
      update(dt) { for (const m of S.mo) m.a += m.v * dt; },
      draw() {
        const m = Math.min(w, h), gy = h * 0.8;
        g.globalAlpha = 1; g.fillStyle = '#4a2c18'; g.fillRect(0, gy, w, h - gy); g.fillStyle = '#5a3820'; g.fillRect(0, gy, w, m * 0.015);
        g.fillStyle = '#6a2a2a'; g.fillRect(w * 0.86, gy - m * 0.08, m * 0.22, m * 0.04); g.fillStyle = '#2a4a6a'; g.fillRect(w * 0.87, gy - m * 0.12, m * 0.2, m * 0.04); g.fillStyle = '#e8dcc0'; g.fillRect(w * 0.88, gy - m * 0.115, m * 0.18, m * 0.006);
        for (const c of S.c) {
          const x = c.x * w, ch = c.hh * h, top = gy - ch, fl = 1 + 0.15 * Math.sin(t * 13 + c.ph) + 0.1 * Math.sin(t * 7.3 + c.ph), cw = m * 0.035;
          glowDot(x, top - cw, m * 0.3, colors.a, 0.25 * fl);
          g.globalAlpha = 1; g.fillStyle = '#c8a060'; g.beginPath(); g.ellipse(x, gy, cw * 1.6, cw * 0.35, 0, 0, 6.283); g.fill();
          g.fillStyle = '#f4ecd8'; g.fillRect(x - cw / 2, top, cw, ch); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x + cw * 0.2, top, cw * 0.3, ch);
          g.fillStyle = '#f4ecd8'; g.beginPath(); g.ellipse(x - cw * 0.45, top + ch * 0.25, cw * 0.12, ch * 0.12, 0, 0, 6.283); g.fill();
          g.strokeStyle = '#2a2a2a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, top); g.lineTo(x, top - cw * 0.3); g.stroke();
          g.fillStyle = colors.a; g.beginPath(); g.moveTo(x - cw * 0.25, top - cw * 0.3); g.quadraticCurveTo(x + Math.sin(t * 5 + c.ph) * cw * 0.15, top - cw * 1.6 * fl, x, top - cw * 1.7 * fl); g.quadraticCurveTo(x + cw * 0.05, top - cw * 0.8, x + cw * 0.25, top - cw * 0.3); g.fill(); g.fillStyle = '#fff6c8'; g.beginPath(); g.ellipse(x, top - cw * 0.6, cw * 0.1, cw * 0.3, 0, 0, 6.283); g.fill();
        }
        for (const mo of S.mo) { const c = S.c[mo.k], x = c.x * w + Math.cos(mo.a) * mo.r, y = gy - c.hh * h - m * 0.05 + Math.sin(mo.a * 1.3) * mo.r * 0.5, f = Math.abs(Math.sin(t * 20 + mo.a)) * 5 + 1; g.globalAlpha = 0.8; g.fillStyle = '#d8ccb0'; g.beginPath(); g.ellipse(x - 3, y, 4, f, -0.4, 0, 6.283); g.ellipse(x + 3, y, 4, f, 0.4, 0, 6.283); g.fill(); }
      },
    },
    // Colosseum: a great arena of arches under a moving sun, banners rippling and the crowd stirring
    colosseum: {
      init() { S = { cr: Array.from({ length: Math.round(120 * amount()) + 30 }, () => ({ x: R(), y: R(), c: Math.floor(R() * 3), ph: R() * 6.28 })), du: [] }; },
      update(dt) { if (R() < dt * 4 && S.du.length < 30) S.du.push({ x: R() * w, y: h * rnd(0.82, 0.95), r: rnd(3, 8), a: 0.4 }); for (const d of S.du) { d.r += dt * 6; d.a -= dt * 0.25; d.x += 10 * dt; } S.du = S.du.filter((d) => d.a > 0); },
      draw() {
        const m = Math.min(w, h), sx = w * (0.15 + 0.7 * ((t * 0.01) % 1)), wy = h * 0.3, fy = h * 0.8;
        glowDot(sx, h * 0.12, m * 0.25, colors.a, 0.5); g.globalAlpha = 1; g.fillStyle = '#fff0b8'; g.beginPath(); g.arc(sx, h * 0.12, m * 0.04, 0, 6.283); g.fill();
        g.fillStyle = '#c8a878'; g.fillRect(0, wy, w, fy - wy);
        const aw = Math.max(30, m * 0.08); for (let r = 0; r < 3; r++) { const y0 = wy + r * (fy - wy) / 3, ah = (fy - wy) / 3; for (let x = 0; x < w; x += aw) { g.fillStyle = r === 2 ? '#5a3a22' : '#7a5a3a'; g.beginPath(); g.moveTo(x + aw * 0.15, y0 + ah); g.lineTo(x + aw * 0.15, y0 + ah * 0.45); g.arc(x + aw * 0.5, y0 + ah * 0.45, aw * 0.35, Math.PI, 0); g.lineTo(x + aw * 0.85, y0 + ah); g.fill(); } g.fillStyle = '#a88858'; g.fillRect(0, y0, w, m * 0.012); }
        for (const c of S.cr) { if (c.y > 0.6) continue; const x = c.x * w, y = wy + c.y * (fy - wy) * 1.2 + Math.sin(t * 3 + c.ph) * 1; g.globalAlpha = 0.6; g.fillStyle = [colors.b, '#e8dcc0', '#3a6ab8'][c.c]; g.fillRect(x, y, 2, 3); }
        for (let x = aw * 0.5, k = 0; x < w; x += aw * 2, k++) { g.globalAlpha = 1; g.fillStyle = '#5a4a3a'; g.fillRect(x - 1, wy - m * 0.1, 2, m * 0.1); g.fillStyle = k % 2 ? colors.b : colors.a; g.beginPath(); g.moveTo(x + 1, wy - m * 0.1); for (let q = 0; q <= 5; q++) g.lineTo(x + 1 + q * m * 0.012, wy - m * 0.1 + Math.sin(t * 5 - q + k) * 2 * q / 5); for (let q = 5; q >= 0; q--) g.lineTo(x + 1 + q * m * 0.012, wy - m * 0.06 + Math.sin(t * 5 - q + k) * 2 * q / 5); g.fill(); }
        g.globalAlpha = 1; g.fillStyle = '#e0c890'; g.fillRect(0, fy, w, h - fy); g.strokeStyle = 'rgba(120,90,50,.25)'; g.lineWidth = 1; for (let x = 0; x < w; x += 25) { g.beginPath(); g.moveTo(x, fy); g.lineTo(x + 10, h); g.stroke(); }
        for (const d of S.du) { g.globalAlpha = Math.max(0, d.a); g.fillStyle = '#f0dcb0'; g.beginPath(); g.arc(d.x, d.y, d.r, 0, 6.283); g.fill(); }
      },
    },
    // Threads: a needle stitches a seam across the cloth, a tape measure ripples and buttons spin past
    threads: {
      init() { S = { p: 0, row: 0, bt: Array.from({ length: Math.round(8 * amount()) + 4 }, () => ({ x: R() * w, y: R() * h, v: rnd(10, 25), r: R() * 6.28, s: rnd(0.7, 1.3), c: Math.floor(R() * 3) })) }; },
      update(dt) { S.p += dt * 0.12; if (S.p > 1) { S.p = 0; S.row = (S.row + 1) % 4; } for (const b of S.bt) { b.y += b.v * dt; b.r += dt; if (b.y > h + 20) { b.y = -20; b.x = R() * w; } } },
      draw() {
        const m = Math.min(w, h), cols = [colors.a, colors.b, '#3a6ab8'];
        g.globalAlpha = 0.12; g.strokeStyle = '#ffffff'; g.lineWidth = 1; for (let x = -h; x < w; x += 18) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke(); g.beginPath(); g.moveTo(x + h, 0); g.lineTo(x, h); g.stroke(); }
        for (let r = 0; r <= S.row; r++) { const y = h * (0.3 + r * 0.15), end = r < S.row ? 1 : S.p; g.globalAlpha = 0.9; g.strokeStyle = cols[r % 3]; g.lineWidth = Math.max(2, m * 0.005); g.setLineDash([m * 0.02, m * 0.012]); g.beginPath(); g.moveTo(w * 0.05, y); g.lineTo(w * (0.05 + 0.9 * end), y); g.stroke(); g.setLineDash([]); }
        const nx = w * (0.05 + 0.9 * S.p), ny = h * (0.3 + S.row * 0.15), bob = Math.sin(t * 14) * m * 0.02; g.globalAlpha = 1; g.strokeStyle = '#c8d0d8'; g.lineWidth = 2; g.beginPath(); g.moveTo(nx, ny + bob); g.lineTo(nx, ny - m * 0.12 + bob); g.stroke(); g.strokeStyle = cols[S.row % 3]; g.lineWidth = 1; g.beginPath(); g.moveTo(nx, ny - m * 0.1 + bob); g.quadraticCurveTo(nx - m * 0.08, ny - m * 0.2, nx - m * 0.15, ny - m * 0.25); g.stroke();
        g.fillStyle = '#e8c840'; const ty = h * 0.12; g.beginPath(); for (let x = 0; x <= w; x += 10) g.lineTo(x, ty + Math.sin(x * 0.01 + t) * 8); for (let x = w; x >= 0; x -= 10) g.lineTo(x, ty + m * 0.04 + Math.sin(x * 0.01 + t) * 8); g.fill(); g.strokeStyle = '#3a2a1a'; g.lineWidth = 1; for (let x = 0; x < w; x += 12) { const y = ty + Math.sin(x * 0.01 + t) * 8; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + (x % 60 === 0 ? m * 0.02 : m * 0.01)); g.stroke(); }
        for (const b of S.bt) { const s = m * 0.025 * b.s; g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.globalAlpha = 0.95; g.fillStyle = cols[b.c]; g.beginPath(); g.arc(0, 0, s, 0, 6.283); g.fill(); g.fillStyle = 'rgba(0,0,0,.3)'; for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(dx * s * 0.25, dy * s * 0.25, s * 0.12, 0, 6.283); g.fill(); } g.restore(); }
        const sx = w * 0.88, sy = h * 0.82, s = m * 0.08; g.globalAlpha = 1; g.fillStyle = '#a87a4a'; g.fillRect(sx - s * 0.6, sy - s, s * 1.2, s * 0.2); g.fillRect(sx - s * 0.6, sy + s * 0.8, s * 1.2, s * 0.2); g.fillStyle = cols[1]; g.fillRect(sx - s * 0.45, sy - s * 0.8, s * 0.9, s * 1.6); g.strokeStyle = 'rgba(0,0,0,.2)'; for (let k = 0; k < 8; k++) { g.beginPath(); g.moveTo(sx - s * 0.45, sy - s * 0.8 + k * s * 0.2); g.lineTo(sx + s * 0.45, sy - s * 0.7 + k * s * 0.2); g.stroke(); }
      },
    },
  };

  function seed() {
    const q = KP.settings.data().video.quality;
    let n = cur ? MINI.n : q === 'high' ? 90 : q === 'medium' ? 40 : 0;
    if (style === 'rain') n = Math.round(n * 1.6);
    if (style === 'starfield') n = Math.round(n * 2);
    if (style === 'fireflies' || style === 'leaves') n = Math.round(n * 0.45);
    if (style === 'aurora') n = Math.round(n * 0.6);
    if (style === 'none' || SCENES[style]) n = 0;
    parts = Array.from({ length: n }, () => spawn(true));
    if (SCENES[style]) SCENES[style].init(); // (K3-W scenes keep their own state)
  }

  function update(dt) {
    t += dt;
    if (SCENES[style]) { SCENES[style].update(dt); return; }
    for (const p of parts) {
      switch (style) {
        case 'stars': case 'aurora': break; // still stars that twinkle
        case 'pixels': p.x += p.v * dt; if (p.x > w + 20) { p.x = -20; p.y = R() * h; } break;
        case 'rain': p.y += p.v * dt; p.x -= p.v * 0.18 * dt; if (p.y > h + 20) Object.assign(p, spawn(false), { x: R() * (w + 200) }); break;
        case 'snow': p.y += p.v * dt; p.x += Math.sin(t * 0.9 + p.ph) * 18 * dt; if (p.y > h + 10) Object.assign(p, spawn(false)); break;
        case 'leaves': p.y += p.v * dt; p.x += Math.sin(t * 1.2 + p.ph) * 40 * dt; p.r += dt * (1 + p.z); if (p.y > h + 20) Object.assign(p, spawn(false)); break;
        case 'starfield': p.z -= dt * 0.18; if (p.z <= 0.02) Object.assign(p, spawn(false)); break;
        case 'fireflies':
          p.vx += (R() - 0.5) * 40 * dt; p.vy += (R() - 0.5) * 40 * dt; p.vx *= 0.98; p.vy *= 0.98;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.x < -20) p.x = w + 20; if (p.x > w + 20) p.x = -20; if (p.y < -20) p.y = h + 20; if (p.y > h + 20) p.y = -20;
          break;
        default: // embers, bubbles, grid sparks, wave bubbles: drift up
          p.y -= p.v * dt * (style === 'bubbles' ? 0.4 : style === 'waves' ? 0.7 : 1);
          p.x += Math.sin(t * 0.8 + p.ph) * 12 * dt;
          if (p.y < (style === 'waves' ? h * 0.45 : -20)) Object.assign(p, spawn(false));
      }
    }
  }

  function render() {
    g.clearRect(0, 0, w, h);
    if (SCENES[style]) { g.save(); SCENES[style].draw(); g.restore(); g.globalAlpha = 1; return; }
    if (style === 'grid') drawGrid();
    if (style === 'aurora') drawAurora();
    if (style === 'waves') drawWaves();
    if (style === 'starfield') drawPlanets();
    for (const p of parts) {
      const col = p.c ? colors.a : colors.b;
      g.fillStyle = col; g.strokeStyle = col;
      switch (style) {
        case 'pixels': { const s = Math.round(p.s) * 4; g.globalAlpha = p.a * 0.5; g.fillRect(Math.round(p.x / 4) * 4, Math.round(p.y / 4) * 4, s, s); break; }
        case 'stars': case 'aurora': g.globalAlpha = p.a * (0.55 + 0.45 * Math.sin(t * 1.5 + p.ph)) * (style === 'aurora' ? 0.7 : 1); g.fillRect(p.x, style === 'aurora' ? p.y * 0.7 : p.y, p.s * 0.8, p.s * 0.8); break;
        case 'bubbles': g.globalAlpha = p.a * 0.18; g.beginPath(); g.arc(p.x, p.y, p.s * 6, 0, 6.283); g.fill(); break;
        case 'waves': g.globalAlpha = p.a * 0.35; g.lineWidth = 1.2; g.beginPath(); g.arc(p.x, p.y, p.s * 2, 0, 6.283); g.stroke(); break;
        case 'rain': g.globalAlpha = p.a * 0.35; g.lineWidth = 1.2; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + p.s * 0.18, p.y - p.s); g.stroke(); break;
        case 'snow': g.globalAlpha = p.a * 0.75; g.beginPath(); g.arc(p.x, p.y, p.s * 0.9, 0, 6.283); g.fill(); break;
        case 'leaves':
          g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, 0.45 + 0.35 * Math.abs(Math.sin(p.r * 1.3)));
          g.globalAlpha = 0.55 + p.a * 0.3; g.beginPath(); g.ellipse(0, 0, 5 + p.s * 2, 2.5 + p.s, 0, 0, 6.283); g.fill();
          g.globalAlpha *= 0.5; g.fillStyle = '#000'; g.fillRect(-4 - p.s * 2, -0.4, 8 + p.s * 4, 0.8); g.restore(); break;
        case 'starfield': {
          const k = 1 / Math.max(0.02, p.z), x = w / 2 + p.x * k * 0.35, y = h / 2 + p.y * k * 0.35, sz = Math.min(3.5, (1 - p.z) * 3.2 + 0.3);
          if (x < -10 || y < -10 || x > w + 10 || y > h + 10) { p.z = 0; break; }
          g.globalAlpha = Math.min(1, (1 - p.z) * 1.4) * p.a; g.fillRect(x, y, sz, sz); break;
        }
        case 'fireflies': {
          const glow = 0.4 + 0.6 * Math.max(0, Math.sin(t * 2 + p.ph));
          g.globalAlpha = 0.12 * glow; g.beginPath(); g.arc(p.x, p.y, 10 + p.s * 2, 0, 6.283); g.fill();
          g.globalAlpha = 0.9 * glow; g.beginPath(); g.arc(p.x, p.y, 1.6 + p.s * 0.4, 0, 6.283); g.fill(); break;
        }
        default: // embers + neon sparks
          g.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(t * 3 + p.ph));
          g.fillRect(p.x, p.y, p.s, p.s);
      }
    }
    g.globalAlpha = 1;
  }

  function drawGrid() {
    const horizon = h * 0.62;
    g.strokeStyle = colors.a;
    g.lineWidth = 1;
    g.globalAlpha = 0.35;
    const off = (t * 0.25) % 1;
    for (let i = 0; i < 14; i++) {
      const k = (i + off) / 14;
      const y = horizon + (h - horizon) * k * k;
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }
    for (let i = -10; i <= 10; i++) {
      g.beginPath();
      g.moveTo(w / 2 + i * 30, horizon);
      g.lineTo(w / 2 + i * w * 0.18, h);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  // three soft glowing ribbons waving across the top of the sky
  const ribbon = (x, yk, ph) => h * yk + Math.sin(x * 0.006 + t * 0.35 + ph) * h * 0.06 + Math.sin(x * 0.013 - t * 0.5 + ph) * h * 0.025;
  function drawAurora() {
    for (const [col, yk, ph] of [[colors.a, 0.18, 0.0], [colors.b, 0.24, 1.7], ['#4fe3a0', 0.30, 3.1]]) {
      g.globalAlpha = 0.16; g.fillStyle = col;
      g.beginPath(); g.moveTo(0, 0);
      for (let x = 0; x <= w + 20; x += 20) g.lineTo(x, ribbon(x, yk, ph));
      g.lineTo(w, 0); g.closePath(); g.fill();
      g.globalAlpha = 0.25; g.lineWidth = 2; g.strokeStyle = col;
      g.beginPath();
      for (let x = 0; x <= w + 20; x += 20) { if (x) g.lineTo(x, ribbon(x, yk, ph)); else g.moveTo(x, ribbon(x, yk, ph)); }
      g.stroke();
    }
    g.globalAlpha = 1;
  }
  // rolling water: a few layered waves along the bottom
  function drawWaves() {
    for (let i = 0; i < 4; i++) {
      const base = h * (0.62 + i * 0.09), amp = 10 + i * 4, sp = 0.4 + i * 0.15;
      g.globalAlpha = 0.08 + i * 0.05; g.fillStyle = i % 2 ? colors.a : colors.b;
      g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w + 20; x += 16) g.lineTo(x, base + Math.sin(x * 0.012 + t * sp + i) * amp + Math.sin(x * 0.03 - t * sp * 1.3) * amp * 0.3);
      g.lineTo(w, h); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
  }
  // two far-off planets drifting very slowly
  function drawPlanets() {
    const m = Math.min(w, h), p1x = w * 0.18 + Math.sin(t * 0.02) * 20, p1y = h * 0.28, p2x = w * 0.82, p2y = h * 0.72 + Math.cos(t * 0.015) * 14;
    g.globalAlpha = 0.35; g.fillStyle = colors.b; g.beginPath(); g.arc(p1x, p1y, m * 0.06, 0, 6.283); g.fill();
    g.globalAlpha = 0.25; g.strokeStyle = colors.a; g.lineWidth = 2; g.beginPath(); g.ellipse(p1x, p1y, m * 0.1, m * 0.025, -0.35, 0, 6.283); g.stroke();
    g.globalAlpha = 0.22; g.fillStyle = '#b48cff'; g.beginPath(); g.arc(p2x, p2y, m * 0.035, 0, 6.283); g.fill();
    g.globalAlpha = 1;
  }

  // Decide whether to animate, draw once, or hide.
  function refresh() {
    if (remove) { remove(); remove = null; }
    const v = KP.settings.data().video;
    style = pickStyle();
    if (inGame || v.quality === 'low' || style === 'none') { canvas.hidden = true; return; }
    canvas.hidden = false;
    readColors();
    resize();
    seed();
    update(0.016);
    render();
    if (!v.reduceMotion) remove = KP.loop.add({ update, render });
  }

  /* ---------- little live pictures of backgrounds (K5-T) ----------
     The same scenes, drawn small: each picture keeps its own state, which is put in place of the big one's while it is drawn.
     A few are drawn each frame, only those on screen; still ones with Reduce motion or Low quality. A picture that is taken
     off the page is forgotten. PROVISIONAL numbers. */
  const MINI = { w: 380, h: 190, n: 24, amount: 0.35, perFrame: 3, step: 0.1 };
  let minis = [], turn = 0, miniSub = null, watcher = null;
  // run fn with a picture's state in place of the big background's
  function within(m, fn) {
    const keep = { g, w, h, t, parts, colors, style, S, cur };
    g = m.g; w = MINI.w; h = MINI.h; t = m.t; parts = m.parts; colors = m.colors; style = m.style; S = m.S; cur = m;
    try { fn(); } catch (e) { m.bad = true; console.error('[KP] background picture ' + m.style, e); }
    m.t = t; m.parts = parts; m.S = S;
    ({ g, w, h, t, parts, colors, style, S, cur } = keep);
  }
  const paint = (m) => within(m, () => { g.setTransform(m.canvas.width / MINI.w, 0, 0, m.canvas.height / MINI.h, 0, 0); render(); });
  function miniColors(m) { const cs = getComputedStyle(m.canvas); m.colors = { a: cs.getPropertyValue('--fx-1').trim() || '#fff', b: cs.getPropertyValue('--fx-2').trim() || '#fff' }; }
  // Start a picture on a canvas that is (or soon will be) on the page. id: a background, or 'theme' with the theme it goes with.
  function mini(el, id, theme) {
    const st = id === 'theme' ? KP.backgroundOf({ theme, background: 'theme' }) : id;
    if (st === 'none' || !el.getContext) return null;
    const m = { canvas: el, auto: id === 'theme', g: el.getContext('2d'), style: st, t: Math.random() * 20, parts: [], S: {}, colors: { a: '#fff', b: '#fff' }, seen: !watcher && typeof IntersectionObserver === 'undefined', ready: false, at: 0 };
    el.width = 260; el.height = 130;
    minis.push(m);
    if (!watcher && typeof IntersectionObserver !== 'undefined') watcher = new IntersectionObserver((list) => { for (const e of list) { const q = minis.find((x) => x.canvas === e.target); if (q) q.seen = e.isIntersecting; } });
    if (watcher) watcher.observe(el);
    if (!miniSub) miniSub = KP.loop.add({ render: miniFrame });
    return m;
  }
  function miniFrame(alpha, dt) {
    const v = KP.settings.data().video, still = v.reduceMotion || v.quality === 'low';
    for (const m of minis) m.at += dt || 0;
    minis = minis.filter((m) => { if ((m.canvas.isConnected || m.at < 2) && !m.bad) return true; if (watcher) watcher.unobserve(m.canvas); return false; });
    if (!minis.length) { if (miniSub) { miniSub(); miniSub = null; } return; }
    let left = MINI.perFrame;
    for (let i = 0; i < minis.length && left > 0; i++) {
      const m = minis[(turn + i) % minis.length];
      if (!m.canvas.isConnected || !m.seen || (m.ready && still)) continue;
      if (!m.ready) { miniColors(m); within(m, seed); if (still) for (let k = 0; k < 30; k++) within(m, () => update(0.05)); m.ready = true; m.last = m.at; }
      const d = Math.min(MINI.step, m.at - (m.last || 0)); m.last = m.at;
      if (!still && d > 0) within(m, () => update(d));
      paint(m); left--;
      if (left === 0) turn = (turn + i + 1) % minis.length;
    }
  }
  // the colours changed (a new theme, colorblind colours): read them again
  const recolor = () => { for (const m of minis) if (m.ready) { if (m.auto) { const st = KP.backgroundOf({ theme: KP.settings.data().interface.theme, background: 'theme' }); if (st !== m.style) { m.style = st; m.ready = false; continue; } } miniColors(m); if (m.canvas.isConnected) paint(m); } };

  function init() {
    KP.on('settings', () => setTimeout(recolor, 0)); KP.on('preview', () => setTimeout(recolor, 0));
    canvas = document.getElementById('menu-bg');
    g = canvas.getContext('2d');
    window.addEventListener('resize', () => { if (!canvas.hidden) { resize(); seed(); render(); } });
    KP.on('settings', ({ settings, prev }) => {
      const a = settings.video, b = prev.video;
      if (a.quality !== b.quality || a.reduceMotion !== b.reduceMotion || a.colorblind !== b.colorblind ||
          settings.interface.theme !== prev.interface.theme || settings.interface.background !== prev.interface.background) refresh();
    });
    KP.on('preview', refresh); // (K4-U)
    KP.on('game:start', () => { inGame = true; refresh(); });
    KP.on('game:exit', () => { inGame = false; refresh(); });
    refresh();
  }

  KP.menuBg = { init, refresh, mini, MINI, get minis() { return minis.length; }, get style() { return style; } };
})(globalThis.KP);
