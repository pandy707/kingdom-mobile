/* Ink Knight (K11-D): the pictures, all made in code and kept in caches: the paper (pixel by pixel), pasted paragraphs, ink columns,
   framed pictures, margin doodles, the ink layer (redrawn only where the mask changed), the knight, blots, bookworms, wasps, pots,
   seals, the bookmark, the rising ink, and the candle-lit writing desk. No rules here and no input. */
(function () {
  'use strict';
  const IK = globalThis.IK;
  const { OL, GOLD, mk, R, P, ellipse, disc, bay, poly, polyOL, build, orb, blob, vgrad, anim, bob, rng, text } = IK.kit;
  const { PAGES, INKC, CAPES, STEEL, BLOT, WORM, WASP, WAX, PAPERS, NOTES } = IK; // (K11-O: IK.VW / IK.VH are read live: the picture can be drawn tall)
  const S = IK.sim, TAU = S.TAU;

  /* ---------- the live things the pictures need: the clock, the run, the cape, the 320 x 180 buffer (set by the game each step) ---------- */
  let t = 0, W = null, capeI = 0, b = null;
  const rand = Math.random; // looks only. The rules never use it
  const live = (t0, W0, cape0, b0) => { t = t0; W = W0; capeI = cape0; b = b0; };

  /* ---------- the page picture: paper (made pixel by pixel), pasted paragraphs, ink columns, framed pictures ---------- */
  let pageC = null, pageG = null, inkC = null, inkG = null, inkImg = null, inkU = null, builtFor = -1, builtKey = '';
  function hexU(h, a) { const n = parseInt(h.slice(1), 16); return (((a === undefined ? 255 : a) << 24) | ((n & 255) << 16) | (((n >> 8) & 255) << 8) | (n >> 16)) >>> 0; }
  function buildPage(pi, paper, ruled) {
    const pg = PAGES[pi], pp = PAPERS[paper] || PAPERS.old, r = rng(pi * 97 + 13);
    [pageC, pageG] = mk(pg.w, pg.h);
    const img = pageG.createImageData(pg.w, pg.h), u = new Uint32Array(img.data.buffer), C = pp.c.map((h) => hexU(h)), RL = hexU(pp.rule), MG = hexU(pp.margin), FO = hexU(pp.fox);
    const S = 22, gw = Math.ceil(pg.w / S) + 2, gh = Math.ceil(pg.h / S) + 2, nz = Array.from({ length: gw * gh }, () => r());
    for (let y = 0; y < pg.h; y++) for (let x = 0; x < pg.w; x++) {
      const gx = x / S, gy = y / S, ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy, a = nz[iy * gw + ix], bb = nz[iy * gw + ix + 1], c = nz[(iy + 1) * gw + ix], d = nz[(iy + 1) * gw + ix + 1];
      const n = (a + (bb - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy, edge = Math.min(x, y, pg.w - 1 - x, pg.h - 1 - y);
      let v = n * 0.9 + 0.35 - (edge < 8 ? (8 - edge) * 0.09 : 0) - y / pg.h * 0.15;
      const k = v + bay(x, y) * 0.5 - 0.25, idx = k < 0.42 ? 0 : k < 0.78 ? 1 : 2; let col = C[idx];
      if (ruled) {
        if (pp.grid ? ((x % 10 === 0 || y % 10 === 0) && bay(x, y) < 0.7) : (y >= 22 && (y - 22) % 14 === 0 && bay(x, y) < 0.8)) col = RL;
        if ((x === 26 || x === 28) && bay(x, y) < 0.85) col = MG;
      }
      u[y * pg.w + x] = col;
    }
    for (let i = 0; i < pg.w * pg.h / 9000; i++) { const fx = r() * pg.w, fy = r() * pg.h, fr = 2 + r() * 5; for (let y = -fr; y <= fr; y++) for (let x = -fr; x <= fr; x++) { const X = (fx + x) | 0, Y = (fy + y) | 0; if (X >= 0 && Y >= 0 && X < pg.w && Y < pg.h && (x * x + y * y) / (fr * fr) < 1 - bay(X, Y) * 1.2) u[Y * pg.w + X] = FO; } }
    pageG.putImageData(img, 0, 0);
    // the page corner, folded, above the bookmark
    poly(pageG, [[pg.w - 22, 0], [pg.w, 0], [pg.w, 22]], '#1a1016'); poly(pageG, [[pg.w - 22, 0], [pg.w, 22], [pg.w - 22, 22]], '#a8946a'); poly(pageG, [[pg.w - 21, 1], [pg.w - 1, 21], [pg.w - 21, 21]], '#e8dcc0');
    // ink stains on the top edge where drips come from
    for (const x of pg.drips) { blob(pageG, x, 0, 10, 7, '#2a2446', 1.6); blob(pageG, x, 0, 6, 4, '#0c0a18', 2); R(pageG, x - 1, 0, 2, 9, '#0c0a18'); }
    doodles(pageG, pg, r);
    for (const bl of pg.blocks) drawBlock(pageG, bl, r);
    text(pageG, 'PAGE ' + (pi + 1) + '   ' + pg.name, 34, 6, '#6a5a48', { sh: null });
    text(pageG, '- ' + (pi + 1) + ' -', pg.w / 2, pg.h - 10, '#8a7a60', { a: 'c', sh: null, sm: true });
    for (const [x, y, s] of NOTES[pi] || []) text(pageG, s, x, y, '#7a7064', { sh: null, sm: true });
    builtFor = pi; builtKey = paper + ruled;
  }
  function drawBlock(c, [x, y, w, h, look], r) {
    for (let j = y + 2; j < y + h + 4; j++) for (let i = x + 2; i < x + w + 4; i++) if ((i >= x + w + 1 || j >= y + h + 1) && bay(i, j) < 0.5) P(c, i, j, 'rgba(70,45,20,0.45)'); // shadow: it is pasted on
    R(c, x - 1, y - 1, w + 2, h + 2, OL);
    if (look === 'h') { // a column of printer's ink with a gilt rule and diamonds
      R(c, x, y, w, h, '#2a2644'); R(c, x, y, w, 2, '#5c5688'); R(c, x, y + 2, 1, h - 2, '#3e3a62'); R(c, x + w - 1, y + 1, 1, h - 1, '#16142a'); R(c, x, y + h - 1, w, 1, '#16142a');
      if (w > 8) { R(c, x + 2, y + 3, 1, h - 5, '#8a7a4a'); R(c, x + w - 3, y + 3, 1, h - 5, '#8a7a4a'); }
      for (let j = y + 10; j < y + h - 8; j += 14) for (let i = x + 8; i < x + w - 6; i += 14) { poly(c, [[i, j - 4], [i + 4, j], [i, j + 4], [i - 4, j]], '#3c3862'); P(c, i - 1, j - 1, '#7a72b0'); }
      if (h <= 14) for (let i = x + 4; i < x + w - 4; i += 6) P(c, i, y + 6, '#6a64a0');
    } else if (look === 'f') { // a framed picture: sky, hills, a tower
      R(c, x, y, w, h, '#c8962a'); R(c, x, y, w, 1, '#f0d070'); R(c, x, y, 1, h, '#f0d070'); R(c, x + w - 1, y, 1, h, '#7a5a1a'); R(c, x, y + h - 1, w, 1, '#7a5a1a');
      R(c, x + 2, y + 2, w - 4, h - 4, '#7a5a1a');
      const ix = x + 3, iy = y + 3, iw = w - 6, ih = h - 6; if (iw > 2 && ih > 2) {
        vgrad(c, ix, iy, iw, ih, ['#a8d0e8', '#d8ecf0', '#f0e8c8']);
        const sd = r() * 9; disc(c, ix + iw * 0.75, iy + Math.min(10, ih * 0.3), 3, '#fff0a0');
        for (let i = 0; i < iw; i++) { const hy = Math.round(iy + ih * 0.62 + Math.sin(i * 0.09 + sd) * 4), hy2 = Math.round(iy + ih * 0.78 + Math.sin(i * 0.13 + sd * 2) * 3); R(c, ix + i, hy, 1, iy + ih - hy, bay(ix + i, hy) < 0.5 ? '#6aa860' : '#5a9a54'); R(c, ix + i, hy2, 1, iy + ih - hy2, '#3a7a48'); P(c, ix + i, hy, '#9ad088'); }
        const tx = ix + Math.round(iw * 0.3); if (ih > 20) { R(c, tx, iy + ih * 0.35, 6, ih * 0.4, '#8a8478'); R(c, tx, iy + ih * 0.35, 1, ih * 0.4, '#c8c0b0'); for (let k = 0; k < 3; k++) R(c, tx + k * 2, iy + ih * 0.35 - 2, 1, 2, '#8a8478'); P(c, tx + 3, iy + ih * 0.45, '#2a2030'); }
      }
    } else { // a pasted paragraph: cream card, typeset words, a red initial
      R(c, x, y, w, h, '#efe4c6'); R(c, x, y, w, 1, '#fffaee'); R(c, x, y + 1, 1, h - 1, '#f8f0dc'); R(c, x, y + h - 1, w, 1, '#c8b48a'); R(c, x + w - 1, y, 1, h, '#d6c49c');
      let first = true;
      for (let ry = y + 4; ry < y + h - 3; ry += 4) {
        let rx = x + 3 + (first && h > 12 ? 8 : 0); const end = x + w - 4 - (ry + 8 > y + h - 3 ? Math.round(r() * w * 0.4) : 0);
        while (rx < end) { const ww = 2 + ((r() * 7) | 0); if (rx + ww > end) break; R(c, rx, ry, ww, 1, r() < 0.12 ? '#8a7e72' : '#5a5260'); if (r() < 0.2) P(c, rx + 1, ry - 1, '#5a5260'); rx += ww + 2; }
        first = false;
      }
      if (h > 12 && w > 14) { R(c, x + 2, y + 2, 7, 9, '#efe4c6'); text(c, 'ABCDEFGHIKLMNOPRSTW'[(r() * 19) | 0], x + 3, y + 3, '#b83a2a', { sh: null }); }
    }
  }
  /* margin doodles: pencil stars, spirals, castles, coffee rings, thumbprints, crossed-out words (looks only, never solid) */
  function pline(c, pts, col) { for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))); for (let k = 0; k <= n; k++) P(c, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, col); } }
  function freeAt(x, y, r) { const MW = S.MW, MH = S.MH, BASE = S.BASE; for (let j = -r; j <= r; j += 3) for (let i = -r; i <= r; i += 3) { const X = (x + i) | 0, Y = (y + j) | 0; if (X < 2 || Y < 14 || X >= MW - 2 || Y >= MH - 2 || BASE[Y * MW + X]) return false; } return true; }
  function doodles(c, pg, r) {
    const n = Math.round(pg.w * pg.h / 6500), PEN = '#8a806e', RED = '#b8786a', INKF = '#6a6490';
    for (let q = 0, tries = 0; q < n && tries < n * 8; tries++) {
      const x = 10 + r() * (pg.w - 20), y = 18 + r() * (pg.h - 30), kind = (r() * 9) | 0, col = r() < 0.2 ? RED : r() < 0.3 ? INKF : PEN;
      if (!freeAt(x, y, kind === 3 ? 14 : 10)) continue; q++;
      if (kind === 0) { const pts = []; for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5 * 2, rr = 5; pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); } pline(c, pts, col); }
      else if (kind === 1) { const pts = []; for (let a = 0; a < 14; a += 0.4) pts.push([x + Math.cos(a) * a * 0.55, y + Math.sin(a) * a * 0.55]); pline(c, pts, col); }
      else if (kind === 2) { pline(c, [[x - 6, y + 6], [x - 6, y - 2], [x - 4, y - 2], [x - 4, y - 4], [x - 2, y - 4], [x - 2, y - 2], [x + 2, y - 2], [x + 2, y - 4], [x + 4, y - 4], [x + 4, y - 2], [x + 6, y - 2], [x + 6, y + 6], [x - 6, y + 6]], col); pline(c, [[x, y - 2], [x, y - 9], [x + 4, y - 8], [x, y - 7]], col); pline(c, [[x - 1, y + 6], [x - 1, y + 3], [x + 1, y + 3], [x + 1, y + 6]], col); }
      else if (kind === 3) { const rr = 9 + r() * 4; for (let a = 0; a < TAU; a += 0.05) { const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.8; if (bay(px | 0, py | 0) < 0.8) P(c, px, py, 'rgba(140,100,50,0.55)'); if (bay(px | 0, (py + 1) | 0) < 0.3) P(c, px, py + 1, 'rgba(140,100,50,0.35)'); } }
      else if (kind === 4) { for (let k = 1; k <= 4; k++) for (let a = 0; a < TAU; a += 0.25 / k) if (bay((x + a * 9) | 0, k) < 0.6) P(c, x + Math.cos(a) * k * 1.6, y + Math.sin(a) * k * 2, 'rgba(60,50,90,0.35)'); }
      else if (kind === 5) { const w = 14 + r() * 16; for (let i = 0; i < w; i += 4) R(c, x + i, y, 3, 1, PEN); pline(c, [[x - 1, y + 1], [x + w * 0.3, y - 1], [x + w * 0.6, y + 1], [x + w, y - 1]], RED); }
      else if (kind === 6) { pline(c, [[x - 8, y], [x + 6, y], [x + 3, y - 3]], col); pline(c, [[x + 6, y], [x + 3, y + 3]], col); }
      else if (kind === 7) { pline(c, [[x, y - 6], [x, y + 2], [x - 3, y + 7]], col); pline(c, [[x, y + 2], [x + 3, y + 7]], col); pline(c, [[x - 4, y - 2], [x + 5, y - 3]], col); for (let a = 0; a < TAU; a += 0.5) P(c, x + Math.cos(a) * 2, y - 8 + Math.sin(a) * 2, col); pline(c, [[x + 5, y - 3], [x + 8, y - 9]], col); }
      else { pline(c, [[x - 4, y - 1], [x - 2, y - 3], [x, y - 1], [x + 2, y - 3], [x + 4, y - 1], [x, y + 3], [x - 4, y - 1]], RED); }
    }
  }
  let vign = null;
  function vignette() { // dithered candle shadow round the screen edge: depth without blur
    if (vign && vign.width === IK.VW && vign.height === IK.VH) return vign; let c; [vign, c] = mk(IK.VW, IK.VH);
    for (let y = 0; y < IK.VH; y++) for (let x = 0; x < IK.VW; x++) { const dx = (x - IK.VW / 2) / (IK.VW / 2), dy = (y - IK.VH / 2) / (IK.VH / 2), d = dx * dx * 0.8 + dy * dy * 0.9; if (d > 0.7 && bay(x, y) < (d - 0.7) * 0.6) P(c, x, y, 'rgba(60,30,10,0.22)'); }
    return vign;
  }
  const MOTES = Array.from({ length: 36 }, (_, i) => ({ x: (i * 97) % 512, y: (i * 61) % 300, s: 0.3 + (i % 5) * 0.15, k: 1.15 + (i % 3) * 0.15 }));
  function motes(cx, cy) { for (const m of MOTES) { const x = ((m.x + t * 4 * m.s - cx * m.k) % IK.VW + IK.VW) % IK.VW, y = ((m.y + Math.sin(t * m.s + m.x) * 6 - t * 2 * m.s - cy * m.k) % IK.VH + IK.VH) % IK.VH; P(b, x, y, m.s > 0.7 ? '#fffbe8' : 'rgba(255,250,230,0.6)'); } }
  function buildInk() { const pg = PAGES[W.pg]; [inkC, inkG] = mk(pg.w, pg.h); inkImg = inkG.createImageData(pg.w, pg.h); inkU = new Uint32Array(inkImg.data.buffer); S.DIRTY.length = 0; paintInk(0, 0, pg.w - 1, pg.h - 1); }
  const INKU = INKC.map((rr) => rr.map((h) => hexU(h))), WATU = [hexU('#1a3a8a'), hexU('#3a7ae0'), hexU('#b0e0ff'), hexU('#5a9af0')], SHU = hexU('#46280e', 90);
  const isInk = (m) => m >= 2 && m <= 4;
  function paintInk(x0, y0, x1, y1) {
    const MW = S.MW, MH = S.MH, MK = S.MK;
    x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(MW - 1, x1 + 1); y1 = Math.min(MH - 1, y1 + 1); if (x1 < x0 || y1 < y0) return;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * MW + x, m = MK[i]; let col = 0;
      if (m >= 2) {
        const up = y > 0 ? MK[i - MW] : 0, dn = y < MH - 1 ? MK[i + MW] : 0, lf = x > 0 ? MK[i - 1] : 0, rt = x < MW - 1 ? MK[i + 1] : 0;
        if (m === 5) col = up !== 5 && !isInk(up) ? WATU[2] : (lf < 2 || rt < 2 || dn < 2) ? WATU[0] : bay(x, y) < 0.2 ? WATU[3] : bay(x, y) < 0.7 ? WATU[1] : 0;
        else { const U = INKU[m === 2 ? 0 : m === 3 ? 1 : 3]; col = !isInk(up) ? U[2] : (!isInk(dn) || !isInk(lf) || !isInk(rt)) ? U[0] : U[1]; }
      } else if (m === 0 && x > 0 && y > 0 && isInk(MK[i - MW - 1])) col = SHU;
      inkU[i] = col;
    }
    inkG.putImageData(inkImg, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
  }
  function flushInk() { if (!inkG) return; let n = 0; while (S.DIRTY.length && n++ < 400) { const [a, bb, c, d] = S.DIRTY.shift(); paintInk(a, bb, c, d); } }

  // the page picture for page pi with this paper; made again only when the page or the paper changes. force: made again anyway
  function pagePic(pi, paper, ruled, force) { if (force || builtFor !== pi || builtKey !== paper + ruled || !pageC) buildPage(pi, paper, ruled); return pageC; }
  function stain(x, y, col) { // a drop that lands paints the page for good (this visit)
    const MW = S.MW, MH = S.MH, BASE = S.BASE; if (!pageG || x < 0 || y < 0 || x >= MW || y >= MH || BASE[(y | 0) * MW + (x | 0)]) return;
    pageG.fillStyle = col; pageG.fillRect(x | 0, y | 0, 1, 1); if (rand() < 0.4) pageG.fillRect((x | 0) + (rand() < 0.5 ? 1 : -1), y | 0, 1, 1);
  }

  /* ---------- the knight and friends, built from outlined shapes ---------- */
  function knight(c, cx, by, face, K, flash) {
    const f = face, cape = flash ? ['#fff', '#fff', '#fff'] : CAPES[capeI][1], st = flash ? ['#fff', '#fff', '#fff'] : STEEL;
    const air = !K.gr && !K.swim, run = K.gr && Math.abs(K.vx) > 8, ph = run ? anim(K.run, 0.18, 4) : 0;
    const legs = air ? [[-2, -1], [2, -3]] : run ? [[-2, 0], [0, -1], [2, 0], [0, -1]].map((q, i) => [[-3, 0], [-1, -1], [2, 0], [0, -1]][(i + ph) % 4]).slice(0, 2) : [[-2, 0], [1, 0]];
    const breathe = !run && !air ? bob(t, 3, 1) * 0 + (Math.floor(t * 2) % 2) : 0, fl = run ? (ph % 2) * 2 : air ? 3 : Math.floor(t * 3) % 2, fy = air ? -2 : 0;
    const M = (pts) => pts.map(([x, y]) => [cx + x * f, by + y + (y < -3 ? -breathe * 0 : 0)]);
    const top = -breathe;
    const parts = [
      [M([[0, -10 + top], [-2, -10 + top], [-8 - fl, -5 + fy], [-7 - fl, -1 + fy], [-1, -4]]), cape[1]],                   // cape
      [M([[legs[0][0] - 1, -4], [legs[0][0] + 1, -4], [legs[0][0] + 1, legs[0][1]], [legs[0][0] - 1, legs[0][1]]]), st[0]], // back leg
      [M([[legs[1][0] - 1, -4], [legs[1][0] + 1, -4], [legs[1][0] + 2, legs[1][1]], [legs[1][0] - 1, legs[1][1]]]), st[1]], // front leg
      [M([[-3, -10 + top], [3, -10 + top], [3, -3], [-3, -3]]), st[1]],                                                    // body
      [M([[-3, -16 + top], [2, -16 + top], [4, -14 + top], [4, -10 + top], [-3, -10 + top]]), st[1]],                     // helmet
      [M([[-2, -16 + top], [-1, -19 + top - fl * 0.5], [1, -19 + top], [0, -16 + top]]), cape[2]],                         // plume
      [M([[1, -8 + top], [9, -9 + top], [10, -8 + top], [1, -6 + top]]), flash ? '#fff' : '#3a3458'],                     // the quill lance
      [M([[-2, -9 + top], [2, -9 + top], [2, -4], [-2, -4]]), cape[1], true],                                               // tabard
      [M([[-2, -8 + top], [-1, -8 + top], [-1, -5], [-2, -5]]), cape[2], true],
      [M([[-2, -15 + top], [1, -15 + top], [1, -14 + top], [-2, -14 + top]]), st[2], true],                                // helmet shine
      [M([[1, -13 + top], [4, -13 + top], [4, -12 + top], [1, -12 + top]]), OL, true],                                     // visor slit
      [M([[-7 - fl, -4 + fy], [-5, -4], [-2, -9 + top], [-1, -9 + top]]), cape[0], true],                                  // cape fold
      [M([[8, -9 + top], [10, -8 + top], [8, -8 + top]]), flash ? '#fff' : GOLD, true],                                     // nib tip
      [M([[-3, -4], [3, -4], [3, -3], [-3, -3]]), '#6a4a2a', true],                                                         // belt
    ];
    build(c, 0, 0, 0, 1, parts);
    P(c, cx - 2 * f, by - 15 + top, '#ffffff'); // glint
  }
  function blot(c, x, y, e, flash) { // x, y: bottom middle
    const w = Math.sin(t * 7 + e.ph) * 0.18, rx = Math.round(5 * (1 + w)), ry = Math.round(4 * (1 - w)), cy = y - ry, C = flash ? ['#fff', '#fff', '#fff'] : BLOT;
    for (const [dx, dy] of [[-3, 0], [3, 0]]) R(c, x + dx - 1 + (anim(t + e.ph, 6, 2) ? 1 : 0) * Math.sign(dx), y - 1, 2, 1, C[0]);
    ellipse(c, x, cy, rx + 1, ry + 1, OL); ellipse(c, x, cy, rx, ry, C[0]); ellipse(c, x - 1, cy - 1, rx - 1, ry - 1, C[1]); P(c, x - rx + 2, cy - ry + 1, C[2]); P(c, x - rx + 3, cy - ry + 2, C[2]);
    const lx = W ? Math.sign(W.k.x - e.x) || 1 : Math.cos(t) > 0 ? 1 : -1, blink = Math.floor(t * 0.7 + e.ph) % 5 === 0 && Math.floor(t * 8) % 2;
    for (const ex of [-2, 2]) { R(c, x + ex - 1, cy - 2, 2, blink ? 1 : 3, '#ffffff'); if (!blink) P(c, x + ex - 1 + (lx > 0 ? 1 : 0), cy - 1, OL); }
    if (Math.floor(t * 2 + e.ph) % 3 === 0) P(c, x + 3, y + 1 + (Math.floor(t * 8) % 3), C[1]); // a drip
  }
  function worm(c, x, y, e, flash) { // x, y: bottom middle
    const d = e.dir, C = flash ? ['#fff', '#fff', '#fff'] : WORM;
    for (let i = 3; i >= 0; i--) { const sx = x - d * (i * 3 - 4), lift = Math.max(0, Math.round(Math.sin(t * 8 - i * 1.2) * 2)); orb(c, sx, y - 2 - lift, i === 0 ? 2.6 : 2, C); }
    const hx = x + d * 4, hy = y - 3 - Math.max(0, Math.round(Math.sin(t * 8) * 2));
    P(c, hx + d, hy - 1, '#f0f0ff'); P(c, hx + d * 2, hy - 1, OL); P(c, hx, hy - 1, '#f0f0ff'); P(c, hx + d * 2, hy, '#f0f0ff'); // little glasses
    if (Math.floor(t * 6) % 2) P(c, hx + d * 2, hy + 1, '#8a2a2a');
  }
  function wasp(c, x, y, e, flash) { // x, y: centre
    const d = e.dir, C = flash ? ['#fff', '#fff', '#fff'] : WASP, fr = anim(t, 18, 2);
    blob(c, x - d, y - 5, 4, fr ? 2 : 3, '#ffffff', 1.2); blob(c, x - d * 3, y - 4, 3, 2, '#d8f0ff', 1.2);
    build(c, x, y, 0, 1, [
      [[[-5 * d, -1], [-8 * d, 0], [-5 * d, 1]], OL],
      [[[-5 * d, -2], [1 * d, -3], [2 * d, 2], [-5 * d, 2]], C[1]],
      [[[-3 * d, -2], [-2 * d, -2], [-2 * d, 2], [-3 * d, 2]], '#e8b020', true], [[[-1 * d, -3], [0, -3], [0, 2], [-1 * d, 2]], '#e8b020', true],
    ]);
    orb(c, x + d * 4, y - 1, 2.5, C);
    P(c, x + d * 5, y - 2, e.mad && !flash ? '#ff3a2a' : OL); P(c, x + d * 6, y - 4, OL); P(c, x + d * 7, y - 5, OL); // eye, feeler
  }
  function potPic(c, x, y) {
    polyOL(c, [[x - 3, y - 2], [x + 3, y - 2], [x + 4, y + 1], [x + 4, y + 5], [x - 4, y + 5], [x - 4, y + 1]], '#2a4a7a');
    polyOL(c, [[x - 1.5, y - 5], [x + 1.5, y - 5], [x + 1.5, y - 2], [x - 1.5, y - 2]], '#2a4a7a');
    R(c, x - 3, y + 1, 7, 4, '#1a1636'); R(c, x - 3, y + 1, 7, 1, '#6a62a0'); R(c, x - 2, y - 7, 3, 2, '#a06a3a'); P(c, x - 2, y - 7, '#d8a070');
    R(c, x - 3, y + 2, 7, 2, '#efe4c6'); P(c, x - 1, y + 2, '#b83a2a'); P(c, x + 1, y + 2, '#5a5260'); P(c, x - 3, y - 1, '#ffffff'); P(c, x - 2, y - 1, '#b0e0ff');
  }
  function sealPic(c, x, y, ghost) {
    if (ghost) { disc(c, x, y, 4, 'rgba(120,40,40,0.25)'); return; }
    poly(c, [[x - 2, y + 2], [x, y + 2], [x - 3, y + 8], [x - 4, y + 6]], WAX[0]); poly(c, [[x, y + 2], [x + 2, y + 2], [x + 4, y + 6], [x + 3, y + 8]], WAX[0]);
    orb(c, x, y, 4, WAX); R(c, x - 1, y - 2, 3, 1, WAX[0]); R(c, x, y - 3, 1, 5, WAX[0]); P(c, x - 2, y + 1, WAX[0]); P(c, x + 2, y + 1, WAX[0]);
    if (Math.floor(t * 3 + x) % 4 === 0) { P(c, x + 4, y - 5, '#ffffff'); P(c, x + 3, y - 5, GOLD); P(c, x + 5, y - 5, GOLD); P(c, x + 4, y - 6, GOLD); P(c, x + 4, y - 4, GOLD); }
  }
  function ribbon(c, x, y0, y1) { // the bookmark: a velvet ribbon with a forked tail and a gold tassel
    for (let y = y0; y < y1; y++) { const sw = Math.round(Math.sin(t * 2 + y * 0.08) * (y - y0) / 40); R(c, x - 4 + sw, y, 1, 1, OL); R(c, x - 3 + sw, y, 2, 1, '#d090f0'); R(c, x - 1 + sw, y, 3, 1, '#8a3aa8'); R(c, x + 2 + sw, y, 1, 1, '#4a1a5a'); R(c, x + 3 + sw, y, 1, 1, OL); }
    const sw = Math.round(Math.sin(t * 2 + y1 * 0.08) * (y1 - y0) / 40);
    polyOL(c, [[x - 3 + sw, y1], [x + 3 + sw, y1], [x + 3 + sw, y1 + 6], [x + sw, y1 + 3], [x - 3 + sw, y1 + 6]], '#8a3aa8');
    orb(c, x + sw, y1 + 9 + bob(t, 3, 1), 2, ['#9a6a10', GOLD, '#fff4b0']);
  }

  function drawFlood(cx, cy) {
    const sy = W.fl - cy; if (sy > IK.VH + 4) return;
    for (let x = 0; x < IK.VW; x++) {
      const wx = x + cx, y = Math.round(sy + Math.sin(wx * 0.09 + t * 2.4) * 1.5 + Math.sin(wx * 0.23 - t * 3.1) * 0.8);
      if (y < IK.VH) { R(b, x, y, 1, IK.VH - y + 2, '#120e22'); P(b, x, y, (wx * 7 + Math.floor(t * 5)) % 29 === 0 ? '#d8d0ff' : '#5a5490'); P(b, x, y + 1, '#2e2850'); if (bay(wx, y + 2) < 0.5) P(b, x, y + 2, '#2e2850'); if (bay(wx, y + 5) < 0.25) P(b, x, y + 5, '#221c3c'); }
      if (y - 2 < IK.VH && bay(wx, y - 2) < 0.12) P(b, x, y - 2, 'rgba(18,14,34,0.6)');
    }
  }

  let deskBg = null;
  function buildDesk() {
    let c; [deskBg, c] = mk(IK.VW, IK.VH);
    vgrad(c, 0, 0, IK.VW, IK.VH, ['#0c0810', '#1a1014', '#2a1a16', '#3a2418']);
    const r = rng(5); for (let i = 0; i < 40; i++) { const y = 100 + r() * 80, x = r() * IK.VW, l = 20 + r() * 80; R(c, x, y, l, 1, r() < 0.5 ? '#4a2e1e' : '#2a1810'); }
    // the open book
    const bk = (x0, x1, flip) => {
      const pts = [], n = 24; for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, u = i / n; pts.push([x, 128 - Math.sin((flip ? 1 - u : u) * Math.PI * 0.5) * 6 + (flip ? u : 1 - u) * 2]); }
      pts.push([x1, 182], [x0, 182]); polyOL(c, pts, '#e0d0a8');
      for (let y = 140; y < 180; y += 8) for (let x = Math.min(x0, x1) + 6; x < Math.max(x0, x1) - 6; x++) if (bay(x, y) < 0.8) P(c, x, y, '#a8b8c0');
    };
    R(c, 14, 132, 292, 50, '#5a2a1a'); R(c, 14, 132, 292, 1, '#8a4a2a'); // cover
    bk(20, 159, false); bk(300, 161, true);
    for (let i = 0; i < 4; i++) { R(c, 20, 178 - i * 2, 140, 1, '#b8a47a'); R(c, 161, 178 - i * 2, 140, 1, '#b8a47a'); }
    for (let y = 124; y < 182; y++) for (let x = 150; x < 170; x++) { const d = Math.abs(x - 160) / 10; if (bay(x, y) < (1 - d) * 0.7) P(c, x, y, '#9a8460'); }
    // the inkwell and its quill
    polyOL(c, [[270, 126], [298, 126], [304, 134], [304, 148], [264, 148], [264, 134]], '#1a2a4a'); R(c, 266, 136, 36, 10, '#2a1e4a'); R(c, 266, 136, 36, 1, '#6a62a0');
    polyOL(c, [[278, 118], [290, 118], [290, 126], [278, 126]], '#1a2a4a'); P(c, 268, 129, '#ffffff'); P(c, 269, 130, '#b0e0ff'); R(c, 267, 131, 1, 8, '#3a5a8a');
    build(c, 0, 0, 0, 1, [[[[284, 120], [300, 70], [312, 52], [306, 78], [288, 121]], '#efe8d6'], [[[300, 70], [312, 52], [307, 70]], '#c8c0b0', true], [[[286, 120], [304, 76], [305, 78], [287, 121]], '#a8a090', true]]);
    // the candle
    polyOL(c, [[18, 132], [42, 132], [44, 138], [16, 138]], '#8a6a3a'); polyOL(c, [[24, 96], [36, 96], [36, 132], [24, 132]], '#efe4c6'); R(c, 24, 96, 2, 36, '#fffaee'); R(c, 34, 96, 2, 36, '#c8b48a'); R(c, 29, 92, 1, 4, '#2a2020');
    for (let i = 0; i < 3; i++) R(c, 26 + i * 3, 96, 2, 3 + i * 2, '#f8f0dc');
  }
  function candle(x, y) {
    blob(b, x, y, 60 + bob(t, 7, 2), 46, 'rgba(255,200,110,0.16)', 0.9); blob(b, x, y, 26, 22, 'rgba(255,220,140,0.28)', 0.9);
    const f = anim(t, 9, 3); ellipse(b, x, y + 1, 2, 4 + (f === 1 ? 1 : 0), '#ff9a3a'); ellipse(b, x, y + 2, 1, 2, '#fff0a0'); P(b, x + (f === 2 ? 1 : 0), y - 4 - (f === 1 ? 1 : 0), '#ffd080');
  }

  function itemIcon(c, k, x, y, lvl) {
    if (k === 'fine' || k === 'broad') { const wd = k === 'broad' ? 3 : 1.5; build(c, x, y, -0.7, 1.6, [[[[-12, -wd], [4, -wd - 1], [10, 0], [4, wd + 1], [-12, wd]], '#efe8d6'], [[[4, -wd - 1], [10, 0], [4, wd + 1]], '#3a3458'], [[[8, -0.5], [10, 0], [8, 0.5]], GOLD, true], [[[-10, -wd + 0.5], [2, -wd], [2, -wd + 1], [-10, -wd + 1.5]], '#ffffff', true]]); return; }
    if (k === 'well') { const s = 1.1 + lvl * 0.15, Q = (pts) => pts.map(([u, v]) => [x + u * s, y + 3 + v * s]); polyOL(c, Q([[-7, -5], [7, -5], [9, 0], [9, 6], [-9, 6], [-9, 0]]), '#2a4a7a'); poly(c, Q([[-8, 1], [8, 1], [8, 5], [-8, 5]]), '#1a1636'); poly(c, Q([[-8, 1], [8, 1], [8, 1.8], [-8, 1.8]]), '#6a62a0'); polyOL(c, Q([[-3, -10], [3, -10], [3, -5], [-3, -5]]), '#2a4a7a'); poly(c, Q([[-2, -13], [2, -13], [2, -10], [-2, -10]]), '#a06a3a'); const g0 = Q([[-6, -3]])[0]; P(c, g0[0], g0[1], '#ffffff'); P(c, g0[0], g0[1] + 1, '#b0e0ff'); return; }
    const C = CAPES[capeI][1]; const fk = { gr: true, swim: false, vx: 0, run: 0 }; knight(c, x, y + 9, 1, fk, false); void C;
  }

  IK.art = {
    live, pagePic, stain, vignette, motes, hexU,
    buildInk, flushInk, get inkC() { return inkC; },
    knight, blot, worm, wasp, potPic, sealPic, ribbon, drawFlood, buildDesk, get deskBg() { return deskBg; }, candle, itemIcon,
  };
})();
