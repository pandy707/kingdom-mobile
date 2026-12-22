/* Claimfield - the game screen: camera + zoom, smooth land drawing, buildings, units, a compact HUD,
   building placement, controls, quality-of-life helpers and sounds. Rules live in sim.js and numbers in data.js. */
(function () {
  'use strict';
  const kl = (a, short) => KP.input.label(a, 'claimfield', short), kf = (str) => KP.input.fill(str, 'claimfield'); // (K5-I: the keys you really play with)
  const CF = window.CF;
  // (K4-Z) W and H are the size things are laid out for. That is the canvas (CW x CH), except while the in-match HUD is
  // being drawn at another size: then they are CW / k and CH / k (see drawHUD), and are put back straight after.
  let CW = 960, CH = 540; const BAR = 58; // (K11-P: CH grows upright on a phone in a match: a taller picture, same width)
  let W = CW, H = CH;
  const ZMIN = 0.5, ZMAX = 1.6, ZSTEP = 1.12, ZFAR = 0.2; // (K3-U: with lots of land you can zoom out past ZMIN, down to ZFAR) // smooth zoom: range, and how much one wheel notch zooms
  const FONT = (px, w) => (w || 700) + ' ' + px + 'px "Segoe UI", system-ui, sans-serif';
  const MATCH_TRACK = { bpm: 104, lead: { type: 'triangle', vol: 0.11 }, bass: { type: 'sine', vol: 0.17 }, style: 'arp',
    chords: [['G2', 'G4', 'B4', 'D5'], ['E2', 'E4', 'G4', 'B4'], ['C3', 'C4', 'E4', 'G4'], ['D3', 'D4', 'F#4', 'A4']] };

  function hexRgb(hex) { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function shade(hex, f) {
    const [r, g, b] = hexRgb(hex);
    const ch = (v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f);
    return 'rgb(' + ch(r) + ',' + ch(g) + ',' + ch(b) + ')';
  }
  function shadeHex(hex, f) {
    const [r, g, b] = hexRgb(hex);
    const ch = (v) => Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f).toString(16).padStart(2, '0');
    return '#' + ch(r) + ch(g) + ch(b);
  }
  function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function text(g, s, x, y, font, col, align) { g.font = font; g.fillStyle = col; g.textAlign = align || 'left'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
  function coin(g, x, y, r) {
    const gr = g.createRadialGradient(x - r / 3, y - r / 3, 1, x, y, r);
    gr.addColorStop(0, '#ffe58a'); gr.addColorStop(0.6, '#d19a1c'); gr.addColorStop(1, '#8a5f0c');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  // UIDARK: the Modern HUD (dark glass panels, light text). Classic is the light look from before K1-X.
  let UIDARK = false;
  const ink = () => (UIDARK ? '#f1f3f6' : '#2b2b2b');
  const dim = () => (UIDARK ? 'rgba(241,243,246,.6)' : '#777');
  function pill(g, x, y, w, h, on, tint) {
    rrect(g, x, y, w, h, Math.min(10, h / 2));
    if (UIDARK && !tint) g.fillStyle = on ? 'rgba(52,44,24,.92)' : 'rgba(20,24,32,.84)';
    else g.fillStyle = tint || (on ? 'rgba(255,250,235,.96)' : 'rgba(255,255,255,.82)');
    g.fill();
    g.lineWidth = on ? 2.5 : 1; g.strokeStyle = on ? '#f0b429' : UIDARK ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.14)'; g.stroke();
  }
  // a lighter version of a colour, so coloured text still reads on the dark panels
  const lit = (c) => (UIDARK && /^#[0-9a-f]{6}$/i.test(c) ? shade(c, 0.35) : c);

  /* ---------------- world things ---------------- */
  const lordTip = (p) => { const S = CF.styleOf(p); return S.title ? p.name + ' ' + S.title + ': ' + S.info : ''; }; // (K4-P) how a bot plays
  const bname = (type) => (type === 'wall' ? 'Wall' : CF.BUILDINGS[type].name);

  // A wall: a stone strip from (x1,y1) to (x2,y2), with a team-colored line on top.
  function drawWall(g, w, p, preview) {
    const ang = Math.atan2(w.y2 - w.y1, w.x2 - w.x1), len = Math.hypot(w.x2 - w.x1, w.y2 - w.y1), th = w.thick;
    const site = !preview && !w.done;
    g.save(); g.translate(w.x1, w.y1); g.rotate(ang);
    if (site) g.globalAlpha *= 0.55;
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-2, th / 2 - 1, len + 4, 4);              // shadow
    g.fillStyle = '#8e8676'; g.fillRect(0, -th / 2, len, th);                               // side
    g.fillStyle = '#c9c0ad'; g.fillRect(0, -th / 2 - 3, len, th - 1);                      // top
    g.strokeStyle = 'rgba(90,80,64,.45)'; g.lineWidth = 1; g.beginPath();
    for (let x = 8; x < len - 2; x += 10) { g.moveTo(x, -th / 2 - 3); g.lineTo(x, th / 2 - 4); }
    g.stroke();
    g.fillStyle = p.c; g.fillRect(0, -th / 2 - 3, len, 2);
    g.fillStyle = '#6f6656'; g.fillRect(-2, -th / 2 - 4, 4, th + 3); g.fillRect(len - 2, -th / 2 - 4, 4, th + 3); // end posts
    g.restore();
    if (preview) return;
    const mx = (w.x1 + w.x2) / 2, my = (w.y1 + w.y2) / 2;
    if (site) {
      const bw = Math.min(46, len);
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(mx - bw / 2, my - th - 12, bw, 5);
      g.fillStyle = '#f0b429'; g.fillRect(mx - bw / 2 + 1, my - th - 11, (bw - 2) * (w.prog / w.need), 3);
    } else if (w.hp < w.max) {
      const bw = Math.min(46, len);
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(mx - bw / 2, my - th - 12, bw, 5);
      g.fillStyle = p.c; g.fillRect(mx - bw / 2 + 1, my - th - 11, (bw - 2) * (w.hp / w.max), 3);
    }
  }

  // Scaffolding and a yellow progress bar over a building that isn't finished yet.
  function drawSite(g, b, t, working) {
    const x = b.x, y = b.y, r = b.r;
    if (b.type === 'factory') text(g, 'no gold until built · ' + Math.floor((b.prog / b.need) * 100) + '%', x, y + r + 12, FONT(10, 800), '#8a6510', 'center');
    g.strokeStyle = '#8b5a2b'; g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x - r, y + 4); g.lineTo(x - r, y - r * 2 - 4); g.moveTo(x + r, y + 4); g.lineTo(x + r, y - r * 2 - 4);
    g.moveTo(x - r, y - r); g.lineTo(x + r, y - r); g.moveTo(x - r, y - r * 2); g.lineTo(x + r, y - r * 2);
    g.moveTo(x - r, y + 2); g.lineTo(x + r, y - r);
    g.stroke();
    const w = r * 2.4;
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x - w / 2, y - r - 30, w, 5);
    g.fillStyle = '#f0b429'; g.fillRect(x - w / 2 + 1, y - r - 29, (w - 2) * (b.prog / b.need), 3);
    if (!working && Math.floor(t * 2) % 2 === 0) text(g, '⚒?', x, y - r - 40, FONT(11, 800), '#7a4a12', 'center');
  }

  function drawBuilding(g, b, p, t, working) {
    if (b.type === 'wall') { drawWall(g, b, p); return; }
    if (b.done === false && !b.icon) { g.save(); g.globalAlpha *= 0.5; drawBuilding(g, Object.assign({}, b, { done: true, icon: true, hp: b.max }), p, t); g.restore(); drawSite(g, b, t, working); return; }
    const x = b.x, y = b.y, c = p.c, dark = shade(c, -0.35);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(x, y + b.r * 0.6, b.r * 1.15, b.r * 0.45, 0, 0, 6.283); g.fill();
    if (b.type === 'keep') {
      g.fillStyle = '#cfc6b4'; g.fillRect(x - 20, y - 26, 40, 32);
      g.fillStyle = '#b9ae98'; g.fillRect(x - 26, y - 34, 12, 40); g.fillRect(x + 14, y - 34, 12, 40);
      for (const cx of [-26, -21, 14, 19]) { g.fillStyle = '#cfc6b4'; g.fillRect(x + cx, y - 40, 4, 6); }
      g.fillStyle = '#5c3a22'; rrect(g, x - 6, y - 10, 12, 16, 5); g.fill();
      g.fillStyle = '#4a3a30'; g.fillRect(x, y - 58, 2, 26);
      drawFlag(g, (p.cos && p.cos.flag) || 'pennant', x + 2, y - 58, c, t); // (K5-A)
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.5; g.strokeRect(x - 20, y - 26, 40, 32);
    } else if (b.type === 'factory') {
      g.fillStyle = '#d9cbb0'; g.fillRect(x - 15, y - 16, 30, 22);
      g.fillStyle = dark; g.beginPath(); g.moveTo(x - 17, y - 16); g.lineTo(x - 7, y - 26); g.lineTo(x + 3, y - 16); g.lineTo(x + 13, y - 26); g.lineTo(x + 17, y - 16); g.fill();
      g.fillStyle = '#7a6a5a'; g.fillRect(x + 7, y - 36, 6, 14);
      if (!b.cut && !b.icon) for (let i = 0; i < 3; i++) {
        const k = (t * 0.5 + i / 3) % 1;
        g.fillStyle = 'rgba(120,120,120,' + (0.5 - k * 0.5) + ')'; g.beginPath(); g.arc(x + 10 + k * 8, y - 40 - k * 24, 3 + k * 6, 0, 6.283); g.fill();
      }
      g.fillStyle = '#ffd27a'; g.fillRect(x - 10, y - 8, 6, 6); g.fillRect(x + 2, y - 8, 6, 6);
      coin(g, x, y + 2, 4);
    } else if (b.type === 'barracks') {
      g.fillStyle = '#c9b48f'; g.fillRect(x - 18, y - 14, 36, 20);
      g.fillStyle = c; g.beginPath(); g.moveTo(x - 21, y - 14); g.lineTo(x, y - 30); g.lineTo(x + 21, y - 14); g.fill();
      g.strokeStyle = dark; g.lineWidth = 1.5; g.stroke();
      g.strokeStyle = '#4a4d56'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - 6, y - 10); g.lineTo(x + 6, y + 2); g.moveTo(x + 6, y - 10); g.lineTo(x - 6, y + 2); g.stroke();
    } else if (b.type === 'house') {
      g.fillStyle = '#e3d3b5'; g.fillRect(x - 11, y - 12, 22, 17);
      g.fillStyle = c; g.beginPath(); g.moveTo(x - 14, y - 12); g.lineTo(x, y - 25); g.lineTo(x + 14, y - 12); g.fill();
      g.strokeStyle = dark; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#5c3a22'; g.fillRect(x - 3, y - 4, 6, 9);
      g.fillStyle = '#ffd27a'; g.fillRect(x + 4, y - 9, 4, 4);
    } else if (b.type === 'tower') {
      g.fillStyle = '#bdb3a0'; g.fillRect(x - 9, y - 34, 18, 40);
      for (const cx of [-10, -3, 4]) { g.fillStyle = '#bdb3a0'; g.fillRect(x + cx, y - 40, 5, 6); }
      g.fillStyle = c; g.fillRect(x - 9, y - 26, 18, 4);
      g.fillStyle = '#2a2440'; g.fillRect(x - 2, y - 18, 4, 7);
    }
    if (b.queue && b.queue.length && !b.icon && KP.settings.get('gameplay.cfTrainBars') !== false) {
      // training: a little bar with the unit's name, and how many more are waiting
      const q = b.queue[0], w = 44, k = Math.min(1, q.t / q.need);
      g.fillStyle = 'rgba(255,255,255,.9)'; rrect(g, x - w / 2 - 2, y - b.r - 44, w + 4, 16, 4); g.fill();
      g.fillStyle = '#d9e8d0'; g.fillRect(x - w / 2, y - b.r - 33, w, 3); g.fillStyle = '#2e7d32'; g.fillRect(x - w / 2, y - b.r - 33, w * k, 3);
      text(g, CF.UNITS[q.type].name + (b.queue.length > 1 ? ' +' + (b.queue.length - 1) : ''), x, y - b.r - 39, FONT(8, 800), '#333', 'center');
    }
    if (b.cut && !b.icon) {
      g.fillStyle = 'rgba(60,60,60,.45)'; g.beginPath(); g.arc(x, y - b.r * 0.6, b.r + 8, 0, 6.283); g.fill();
      if (b.type === 'keep' && b.held > 0) text(g, 'HELD · ' + Math.ceil(CF.CAPTURE.keepHold - b.held) + ' s', x, y - b.r - 30, FONT(11, 900), '#ff6b5b', 'center');
      else if (!(b.conv > 0)) text(g, '✂ cut off', x, y - b.r - 30, FONT(11, 800), '#fff', 'center');
    }
    if (b.conv > 0 && b.convBy && !b.icon) {
      // switching sides: a bar in the new owner's colour
      const w = Math.max(30, b.r * 2.6), P = CF.PLAYERS[b.convBy - 1] || { c: '#888' }, yy = b.type === 'wall' ? y - 16 : y - b.r - 34;
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x - w / 2 - 1, yy - 1, w + 2, 6);
      g.fillStyle = P.c; g.fillRect(x - w / 2, yy, w * Math.min(1, b.conv), 4);
      text(g, 'switching sides', x, yy - 7, FONT(9, 800), '#fff', 'center');
    }
    if (b.hp < b.max) {
      const w = b.r * 2.4;
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x - w / 2, y - b.r - 22, w, 5);
      g.fillStyle = c; g.fillRect(x - w / 2 + 1, y - b.r - 21, (w - 2) * (b.hp / b.max), 3);
    }
  }

  // flash: 0..1 white flash after a hit. marked: inside your Direct Attack circle (drawn red).
  function drawUnit(g, u, p, flash, marked) {
    const swing = u.atkT > 0 ? 1 - u.atkT / 0.25 : -1; // 0..1 while attacking
    const lunge = u.type === 'ram' && swing >= 0 ? Math.sin(swing * Math.PI) * 5 * u.face : 0;
    const x = u.x + lunge, y = u.y - (u.moving ? Math.abs(Math.sin(u.anim)) * 2 : 0), c = p.c, dark = shade(c, -0.35);
    g.save(); g.translate(u.x, u.y); g.scale(1.4, 1.4); g.translate(-u.x, -u.y); // drawn a bit bigger than their hit size
    if (marked) { g.fillStyle = 'rgba(229,57,53,.35)'; g.beginPath(); g.ellipse(u.x, u.y - 6, u.r + 7, u.r + 9, 0, 0, 6.283); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(u.x, u.y + 4, u.r + 1, 3, 0, 0, 6.283); g.fill();
    if (u.type === 'priest') {
      // long robe, white hood, staff with a glowing orb (brighter while converting)
      g.fillStyle = c; g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x - 4, y - 12); g.lineTo(x + 4, y - 12); g.lineTo(x + 6, y); g.closePath(); g.fill();
      g.lineWidth = 1.2; g.strokeStyle = dark; g.stroke();
      g.fillStyle = '#f4f1e8'; g.beginPath(); g.arc(x, y - 15, 4.6, 0, 6.283); g.fill();
      g.fillStyle = '#eab48c'; g.beginPath(); g.arc(x + u.face * 1, y - 14.5, 2.8, 0, 6.283); g.fill();
      g.strokeStyle = '#8b5a2b'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + u.face * 7, y + 1); g.lineTo(x + u.face * 7, y - 20); g.stroke();
      g.fillStyle = u.atkT > 0 ? '#fff6a8' : '#ffd84a'; g.beginPath(); g.arc(x + u.face * 7, y - 21, u.atkT > 0 ? 3.4 : 2.4, 0, 6.283); g.fill();
    } else if (u.type === 'scout') {
      // light runner with a little pennant on a pole (it plants land as it goes)
      rrect(g, x - 5, y - 11, 10, 11, 3); g.fillStyle = c; g.fill(); g.lineWidth = 1.2; g.strokeStyle = dark; g.stroke();
      g.fillStyle = '#eab48c'; g.beginPath(); g.arc(x, y - 14, 3.6, 0, 6.283); g.fill();
      g.fillStyle = '#7a5a32'; g.fillRect(x - 5, y - 18, 10, 2); g.fillRect(x - 3, y - 20, 6, 2); // hat
      g.strokeStyle = '#5c3a22'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - u.face * 5, y - 2); g.lineTo(x - u.face * 5, y - 26); g.stroke();
      const wv = Math.sin((u.anim || 0) * 0.7 + (u.atkT > 0 ? 2 : 0)) * 1.5;
      g.fillStyle = c; g.beginPath(); g.moveTo(x - u.face * 5, y - 26); g.lineTo(x - u.face * 14, y - 23 + wv); g.lineTo(x - u.face * 5, y - 20); g.fill();
    } else if (u.type === 'sapper') {
      // a digger in a dark cap with a spade (it digs while working)
      rrect(g, x - 5, y - 11, 10, 11, 3); g.fillStyle = shade(c, -0.15); g.fill(); g.lineWidth = 1.2; g.strokeStyle = dark; g.stroke();
      g.fillStyle = '#eab48c'; g.beginPath(); g.arc(x, y - 14, 3.6, 0, 6.283); g.fill();
      g.fillStyle = '#3b2a1a'; g.beginPath(); g.arc(x, y - 15.5, 4, Math.PI, 0); g.fill();
      const dg = u.atkT > 0 ? Math.sin(u.atkT * 16) * 3 : 0;
      g.strokeStyle = '#8b5a2b'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + u.face * 3, y - 12); g.lineTo(x + u.face * 8, y + 1 + dg); g.stroke();
      g.fillStyle = '#9aa1ab'; g.beginPath(); g.moveTo(x + u.face * 6, y + dg); g.lineTo(x + u.face * 10, y + dg); g.lineTo(x + u.face * 9, y + 5 + dg); g.lineTo(x + u.face * 7, y + 5 + dg); g.closePath(); g.fill();
      if (u.atkT > 0) { g.fillStyle = '#7a5a32'; for (let i = 0; i < 3; i++) g.fillRect(x + u.face * (8 + i * 2), y + 3 - i * 2 - dg, 2, 2); }
    } else if (u.type === 'builder') {
      // small worker with a yellow hard hat and a hammer (it swings while building)
      rrect(g, x - 5, y - 11, 10, 11, 3); g.fillStyle = c; g.fill(); g.lineWidth = 1.2; g.strokeStyle = dark; g.stroke();
      g.fillStyle = '#7a5a32'; g.fillRect(x - 5, y - 5, 10, 2); // tool belt
      g.fillStyle = '#eab48c'; g.beginPath(); g.arc(x, y - 14, 3.6, 0, 6.283); g.fill();
      g.fillStyle = '#f5c400'; g.beginPath(); g.arc(x, y - 15, 4.2, Math.PI, 0); g.fill(); g.fillRect(x - 5.5, y - 15.5, 11, 1.6);
      const sw = u.atkT > 0 ? Math.sin(u.atkT * 14) : 0.4;
      const hx = x + u.face * (6 + sw * 2), hy = y - 10 - sw * 4;
      g.strokeStyle = '#8b5a2b'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x + u.face * 4, y - 6); g.lineTo(hx, hy); g.stroke();
      g.fillStyle = '#6d7480'; g.fillRect(hx - 2.5, hy - 2, 5, 3.5);
    } else if (u.type === 'ram') {
      g.fillStyle = '#5c3a22'; g.beginPath(); g.arc(x - 7, y + 2, 4, 0, 6.283); g.arc(x + 7, y + 2, 4, 0, 6.283); g.fill();
      g.fillStyle = '#8b5a2b'; g.fillRect(x - 11, y - 9, 22, 9);
      g.fillStyle = c; g.beginPath(); g.moveTo(x - 12, y - 9); g.lineTo(x, y - 17); g.lineTo(x + 12, y - 9); g.fill();
      g.fillStyle = '#6b4630'; g.fillRect(x + u.face * (swing >= 0 ? 6 + Math.sin(swing * Math.PI) * 7 : 6) - 6, y - 6, 12, 4);
      g.fillStyle = '#9aa3b2'; g.fillRect(x + u.face * (swing >= 0 ? 12 + Math.sin(swing * Math.PI) * 7 : 12) - 2, y - 7, 4, 6); // iron tip
    } else {
      rrect(g, x - 6, y - 13, 12, 13, 4); g.fillStyle = c; g.fill(); g.lineWidth = 1.5; g.strokeStyle = dark; g.stroke();
      g.fillStyle = '#eab48c'; g.beginPath(); g.arc(x, y - 16, 4, 0, 6.283); g.fill();
      if (u.type === 'soldier') {
        g.fillStyle = '#9aa3b2'; g.beginPath(); g.arc(x, y - 17, 4.4, Math.PI, 0); g.fill();
        // sword: raised, then swung down in an arc (with a white swoosh)
        const ang = swing >= 0 ? -2.2 + swing * 2.6 : -1.1, sx = x + u.face * 5, sy = y - 9;
        if (swing >= 0 && swing < 0.9) { g.strokeStyle = 'rgba(255,255,255,' + (0.7 * (1 - swing)) + ')'; g.lineWidth = 3; g.beginPath(); if (u.face > 0) g.arc(sx, sy, 11, -2.2, ang); else g.arc(sx, sy, 11, Math.PI + 2.2, Math.PI - ang, true); g.stroke(); }
        g.strokeStyle = '#dfe4ec'; g.lineWidth = 2; g.beginPath();
        g.moveTo(sx, sy); g.lineTo(sx + u.face * Math.cos(ang) * 10, sy + Math.sin(ang) * 10); g.stroke();
        g.fillStyle = '#7a5a32'; g.fillRect(sx - 1.5, sy - 1.5, 3, 3);
      } else {
        g.fillStyle = dark; g.beginPath(); g.arc(x, y - 17, 4.6, Math.PI, 0); g.fill();
        // bow: the string pulls back, then snaps forward as the arrow flies
        const bx = x + u.face * 6, pull = swing >= 0 ? Math.max(0, 1 - swing * 3) * 5 : 1.5;
        g.strokeStyle = '#8b5a2b'; g.lineWidth = 1.5; g.beginPath(); g.arc(bx, y - 9, 6, u.face > 0 ? -1.3 : 1.84, u.face > 0 ? 1.3 : 4.44); g.stroke();
        g.strokeStyle = '#f2ead8'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(bx + u.face * Math.cos(1.3) * 6, y - 9 - Math.sin(1.3) * 6); g.lineTo(bx - u.face * pull, y - 9); g.lineTo(bx + u.face * Math.cos(1.3) * 6, y - 9 + Math.sin(1.3) * 6); g.stroke();
      }
    }
    if (flash > 0) { g.globalAlpha = flash * 0.8; g.fillStyle = '#ffffff'; rrect(g, x - 7, y - 21, 14, 21, 5); g.fill(); g.globalAlpha = 1; }
    if (u.hp < u.max) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x - 7, y - 26, 14, 3); g.fillStyle = c; g.fillRect(x - 7, y - 26, 14 * (u.hp / u.max), 3); }
    g.restore();
  }

  /* ---------- (K5-A) cosmetics: how each look is drawn ----------
     A player's look is p.cos = { hat, flag, rope, land } (see CF.cosLook). Only you have one; everybody else has none
     and gets the plain look. Nothing here changes a colour that means something: body, land and flag stay the
     owner's colour, and the rope still turns red when it is in danger. */
  // how far a tall hat pushes the name (and the stun stars) up
  const HAT_LIFT = { wizard: 12, top: 8, horns: 5, crown: 3, halo: 6 };
  function drawHat(g, style, x, y, c, bob) {
    switch (style) {
      case 'cap':
        g.fillStyle = shade(c, -0.25); g.beginPath(); g.arc(x, y - 10, 10, Math.PI, 0); g.closePath(); g.fill();
        g.beginPath(); g.ellipse(x + 5, y - 10, 9, 2.6, 0, 0, 6.283); g.fill();
        g.strokeStyle = '#fff8dc'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 3, y - 16); g.quadraticCurveTo(x + 4, y - 26, x + 11, y - 23); g.stroke(); g.lineCap = 'butt';
        break;
      case 'helm':
        g.fillStyle = '#aeb6bd'; g.beginPath(); g.arc(x, y - 9, 11, Math.PI, 0); g.closePath(); g.fill();
        g.fillStyle = '#7f8890'; g.fillRect(x - 12, y - 11, 24, 3); g.fillRect(x - 1, y - 11, 2, 7);
        g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(x - 6, y - 17, 3, 4);
        break;
      case 'wizard':
        g.fillStyle = '#5a3fa8'; g.beginPath(); g.moveTo(x - 10, y - 9); g.lineTo(x + 10, y - 9); g.lineTo(x + 4, y - 31); g.closePath(); g.fill();
        g.fillStyle = '#463089'; g.beginPath(); g.ellipse(x, y - 9, 14, 4, 0, 0, 6.283); g.fill();
        g.fillStyle = '#ffe08a'; g.fillRect(x - 2, y - 19, 3, 3); g.fillRect(x + 2, y - 25, 2, 2);
        break;
      case 'top':
        g.fillStyle = '#1f1f26'; g.beginPath(); g.ellipse(x, y - 10, 13, 3.6, 0, 0, 6.283); g.fill();
        g.fillStyle = '#2a2a32'; g.fillRect(x - 7, y - 26, 14, 16);
        g.fillStyle = c; g.fillRect(x - 7, y - 14, 14, 3);
        break;
      case 'horns':
        g.fillStyle = '#9aa3aa'; g.beginPath(); g.arc(x, y - 9, 11, Math.PI, 0); g.closePath(); g.fill();
        g.fillStyle = '#6f7880'; g.fillRect(x - 12, y - 11, 24, 3);
        g.fillStyle = '#f1e6c8'; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(x + k * 8, y - 13); g.quadraticCurveTo(x + k * 18, y - 15, x + k * 15, y - 25); g.quadraticCurveTo(x + k * 12, y - 17, x + k * 6, y - 17); g.closePath(); g.fill(); }
        break;
      case 'crown':
        g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(x - 9, y - 9); g.lineTo(x - 9, y - 20); g.lineTo(x - 4.5, y - 15); g.lineTo(x, y - 22); g.lineTo(x + 4.5, y - 15); g.lineTo(x + 9, y - 20); g.lineTo(x + 9, y - 9); g.closePath(); g.fill();
        g.strokeStyle = '#a8781a'; g.lineWidth = 1; g.stroke();
        g.fillStyle = c; g.fillRect(x - 1.5, y - 14, 3, 3); g.fillStyle = '#fff6c8'; g.fillRect(x - 7, y - 12, 2, 2); g.fillRect(x + 5, y - 12, 2, 2);
        break;
      case 'halo': {
        const hy = y - 19 + Math.sin((bob || 0) * 0.35) * 1.2;
        g.save(); g.shadowColor = 'rgba(255,240,150,.95)'; g.shadowBlur = 8; g.strokeStyle = '#fff3a0'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, hy, 10, 3.4, 0, 0, 6.283); g.stroke(); g.restore();
        break;
      }
      default: // the straw hat every surveyor starts with
        g.fillStyle = '#e8c872'; g.beginPath(); g.ellipse(x, y - 10, 13, 4, 0, 0, 6.283); g.fill();
        g.fillStyle = '#d9b14f'; g.fillRect(x - 6, y - 17, 12, 7); g.fillStyle = c; g.fillRect(x - 6, y - 12, 12, 2);
    }
  }
  // the flag on a keep. (x, y) is the top of the pole, where the cloth starts; it flies to the right.
  function drawFlag(g, style, x, y, c, t) {
    const w = Math.sin(t * 4) * 2;
    switch (style) {
      case 'square':
        g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18, y + w * 0.5); g.lineTo(x + 18, y + 12 + w); g.lineTo(x, y + 12); g.fill();
        break;
      case 'swallow':
        g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 24, y + w * 0.6); g.lineTo(x + 16, y + 6 + w); g.lineTo(x + 24, y + 12 + w); g.lineTo(x, y + 12); g.fill();
        break;
      case 'stripes':
        for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#ffffff' : c; g.beginPath(); g.moveTo(x, y + i * 3); g.lineTo(x + 20, y + i * 3 + w); g.lineTo(x + 20, y + i * 3 + 3 + w); g.lineTo(x, y + i * 3 + 3); g.fill(); }
        break;
      case 'star':
        g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20, y + w * 0.5); g.lineTo(x + 20, y + 14 + w); g.lineTo(x, y + 14); g.fill();
        g.fillStyle = '#ffd84a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 2.2 : 5; g.lineTo(x + 10 + Math.cos(a) * r, y + 7 + w * 0.5 + Math.sin(a) * r); } g.closePath(); g.fill();
        break;
      case 'royal':
        g.fillStyle = '#e8b830'; g.beginPath(); g.moveTo(x, y - 1); g.lineTo(x + 28, y - 1 + w); g.lineTo(x + 28, y + 15 + w); g.lineTo(x, y + 15); g.fill();
        g.fillStyle = c; g.beginPath(); g.moveTo(x, y + 1); g.lineTo(x + 26, y + 1 + w); g.lineTo(x + 26, y + 13 + w); g.lineTo(x, y + 13); g.fill();
        g.fillStyle = '#e8b830'; g.fillRect(x + 8, y + 5 + w * 0.4, 10, 4); g.fillRect(x + 11, y + 2 + w * 0.4, 4, 10);
        g.fillRect(x + 26, y + 15 + w, 2, 5); g.fillRect(x + 20, y + 15 + w * 0.8, 2, 4);
        break;
      case 'flame': {
        const f = (k) => Math.sin(t * 9 + k) * 2.5;
        const gr = g.createLinearGradient(x, 0, x + 24, 0); gr.addColorStop(0, c); gr.addColorStop(0.55, '#ff9a2a'); gr.addColorStop(1, '#ffe46a');
        g.fillStyle = gr; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 3 + f(0), x + 24, y + 1 + f(1)); g.quadraticCurveTo(x + 15, y + 5 + f(2), x + 22, y + 9 + f(3)); g.quadraticCurveTo(x + 13, y + 9 + f(4), x + 17, y + 14 + f(5)); g.quadraticCurveTo(x + 8, y + 12, x, y + 13); g.closePath(); g.fill();
        break;
      }
      default: // the pennant every keep starts with
        g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 18, y + 6 + w); g.lineTo(x, y + 12); g.fill();
    }
  }
  // a rope: pts is where it has been ([x, y] pairs), (ex, ey) where its end is now. danger: flashing red (always wins).
  function drawRope(g, style, pts, ex, ey, p, t, danger) {
    const path = () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.lineTo(ex, ey); };
    const pegs = (wood, top) => { for (let i = 0; i < pts.length; i += 4) { const [x, y] = pts[i]; g.fillStyle = wood; g.fillRect(x - 1.5, y - 6, 3, 8); g.fillStyle = top; g.fillRect(x - 1.5, y - 6, 3, 2); } };
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (danger || !style || style === 'hemp') {
      path(); g.lineWidth = danger ? 4 : 3; g.strokeStyle = danger ? '#e53935' : '#7a5a32'; g.stroke();
      g.lineWidth = 1.2; g.strokeStyle = p.l; g.setLineDash([5, 5]); g.stroke(); g.setLineDash([]);
      pegs('#5c3a22', p.c);
      return;
    }
    if (style === 'chain') {
      path(); g.lineWidth = 3.5; g.strokeStyle = '#5d656d'; g.stroke();
      g.lineWidth = 1.6; g.strokeStyle = '#d5dce2'; g.setLineDash([3, 4]); g.stroke(); g.setLineDash([]);
      pegs('#4a5158', p.c);
    } else if (style === 'ribbon') {
      path(); g.lineWidth = 6; g.strokeStyle = shade(p.c, -0.3); g.stroke();
      g.lineWidth = 4; g.strokeStyle = p.c; g.stroke();
      g.lineWidth = 1; g.strokeStyle = p.l; g.stroke();
      pegs('#5c3a22', '#ffffff');
    } else if (style === 'gold') {
      path(); g.lineWidth = 4; g.strokeStyle = '#8a5f14'; g.stroke();
      g.lineWidth = 2.4; g.strokeStyle = '#f2c230'; g.stroke();
      g.lineWidth = 1.2; g.strokeStyle = '#fff3b0'; g.setLineDash([2, 5]); g.stroke(); g.setLineDash([]);
      pegs('#8a5f14', p.c);
    } else if (style === 'spark') {
      path(); g.lineWidth = 2; g.strokeStyle = p.c; g.stroke();
      for (let i = 0; i < pts.length; i += 2) { const k = 0.5 + 0.5 * Math.sin(t * 7 + i * 1.7), [x, y] = pts[i]; g.globalAlpha *= 0.35 + 0.65 * k; g.fillStyle = '#fffbe0'; g.fillRect(x - 1 - k, y - 1 - k, 2 + 2 * k, 2 + 2 * k); g.globalAlpha /= 0.35 + 0.65 * k; }
      pegs('#5c3a22', '#fffbe0');
    } else if (style === 'rainbow') {
      g.lineWidth = 3.5;
      const all = pts.concat([[ex, ey]]);
      for (let i = 1; i < all.length; i++) { g.strokeStyle = 'hsl(' + Math.round((i * 14 - t * 90) % 360 + 360) % 360 + ', 90%, 58%)'; g.beginPath(); g.moveTo(all[i - 1][0], all[i - 1][1]); g.lineTo(all[i][0], all[i][1]); g.stroke(); }
      pegs('#5c3a22', '#ffffff');
    } else { path(); g.lineWidth = 3; g.strokeStyle = '#7a5a32'; g.stroke(); pegs('#5c3a22', p.c); }
  }

  function drawSurveyor(g, p, me) {
    const s = p.sv, x = s.x, y = s.y - (s.moving ? Math.abs(Math.sin(s.bob)) * 1.5 : 0);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(s.x, s.y + 11, 10, 3.5, 0, 0, 6.283); g.fill();
    if (me) { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 2; g.beginPath(); g.ellipse(s.x, s.y + 11, 15, 5.5, 0, 0, 6.283); g.stroke(); }
    // just cut: a short safe time (can't be cut again), shown as a blinking bubble
    if (s.safe > 0 && s.stun <= 0 && Math.floor(s.bob) % 2 === 0) { g.strokeStyle = 'rgba(120,200,255,.85)'; g.lineWidth = 2; g.beginPath(); g.arc(s.x, s.y - 2, 17, 0, 6.283); g.stroke(); }
    rrect(g, x - 10, y - 10, 20, 20, 6); g.fillStyle = p.c; g.fill(); g.lineWidth = 2; g.strokeStyle = shade(p.c, -0.35); g.stroke();
    const hat = (p.cos && p.cos.hat) || 'straw', lift = HAT_LIFT[hat] || 0; // (K5-A)
    drawHat(g, hat, x, y, p.c, s.bob);
    const dx = Math.cos(s.a), dy = Math.sin(s.a);
    for (const k of [-1, 1]) {
      const ex = x + dx * 3 - dy * k * 4, ey = y + 1 + dy * 3 + dx * k * 4;
      g.fillStyle = '#fff'; g.beginPath(); g.arc(ex, ey, 3, 0, 6.283); g.fill();
      g.fillStyle = '#1d1d26'; g.beginPath(); g.arc(ex + dx * 1.3, ey + dy * 1.3, 1.5, 0, 6.283); g.fill();
    }
    if (s.stun > 0) for (let i = 0; i < 3; i++) { const a = s.bob * 0.6 + (i * 6.283) / 3; text(g, '✶', x + Math.cos(a) * 12, y - 22 - lift + Math.sin(a) * 4, FONT(12), '#ffe14d', 'center'); }
    g.font = FONT(12); g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(p.name, x, y - 26 - lift);
    g.fillStyle = shade(p.c, -0.3); g.fillText(p.name, x, y - 26 - lift);
  }

  // A power-up lying on the ground: a soft glow, a little bobbing badge with its picture, and a fade when it is about to go.
  function drawPickup(g, k, t) {
    const bob = Math.sin(t * 3 + k.id) * 3, x = k.x, y = k.y - 10 + bob, a = Math.min(1, k.life / 5);
    g.save(); g.globalAlpha *= a;
    g.fillStyle = 'rgba(0,0,0,.15)'; g.beginPath(); g.ellipse(x, k.y + 6, 11, 4, 0, 0, 6.283); g.fill();
    const col = { gold: '#f0b429', speed: '#3aa0e8', shield: '#7b5cd6', stamina: '#2e9d57', heart: '#e0524a' }[k.kind] || '#fff';
    g.fillStyle = col + '44'; g.beginPath(); g.arc(x, y, 17 + Math.sin(t * 5) * 1.5, 0, 6.283); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 12, 0, 6.283); g.fill(); g.strokeStyle = col; g.lineWidth = 2.5; g.stroke();
    g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 2;
    if (k.kind === 'gold') { g.beginPath(); g.arc(x, y + 2, 6, 0, 6.283); g.fill(); g.fillRect(x - 3, y - 7, 6, 4); g.fillStyle = '#fff6c8'; g.fillRect(x - 1, y - 1, 2, 5); }
    else if (k.kind === 'speed') { g.beginPath(); g.moveTo(x - 5, y - 6); g.lineTo(x - 1, y - 6); g.lineTo(x - 1, y + 2); g.lineTo(x + 6, y + 2); g.lineTo(x + 6, y + 6); g.lineTo(x - 5, y + 6); g.fill(); g.beginPath(); g.moveTo(x - 8, y - 2); g.lineTo(x - 13, y - 2); g.moveTo(x - 8, y + 2); g.lineTo(x - 12, y + 2); g.stroke(); }
    else if (k.kind === 'shield') { g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y - 6); g.lineTo(x + 6, y); g.quadraticCurveTo(x + 5, y + 5, x, y + 8); g.quadraticCurveTo(x - 5, y + 5, x - 6, y); g.closePath(); g.fill(); }
    else if (k.kind === 'stamina') { g.fillRect(x - 2, y - 8, 4, 4); g.beginPath(); g.moveTo(x - 2, y - 4); g.lineTo(x - 6, y + 5); g.lineTo(x + 6, y + 5); g.lineTo(x + 2, y - 4); g.fill(); }
    else if (k.kind === 'heart') { g.beginPath(); g.moveTo(x, y + 7); g.bezierCurveTo(x - 9, y, x - 6, y - 8, x, y - 3); g.bezierCurveTo(x + 6, y - 8, x + 9, y, x, y + 7); g.fill(); }
    g.restore();
  }

  KP.registerGame({
    id: 'claimfield',
    name: 'Claimfield',
    kind: 'progressive',
    description: 'Rope off land, build factories and barracks, send units to wreck rival keeps. Last keep standing wins.',
    howTo: {
      "goal": "Be the last keep standing.",
      "steps": [
        "You walk around. Leaving your land pulls a rope behind you.",
        "Walk back to your land to close the rope. Everything inside becomes yours. The number under you is how much land you would get right now.",
        "If someone touches your rope while it is out, it gets cut and you lose a life. Lose them all and you are out.",
        "Build Factories for money, Barracks for units, Towers and Walls to defend, and Houses for a bigger army. Walls only go on your own land.",
        "Not enough gold? Place it anyway: it waits as a plan and starts as soon as you can pay. [[walkMouse:Right-click|Press {walkMouse} on]] a plan to take it away.",
        "Units take a few seconds to train. Hold {multi} to buy five at once. [[walkMouse:Right-click|Press {walkMouse} on]] a unit card to take the last one out of training (you get the gold back).",
        "Hold {sprint} to sprint. It uses up the Boost bar, which fills back up when you stop.",
        "Everyone moves a little slower on someone else\u2019s land.",
        "Survival only: Stamina runs down while you are off your land. Run out and you walk slowly until you get home. More land = more stamina. (You can switch it off on the start screen.)",
        "A Sapper sneaks onto enemy land and digs it up, so it belongs to no one again (not right by a keep). A Scout does the opposite: it grows your land.",
        "Each extra Barracks makes all your units train faster. Factories only make gold once they are finished.",
        "On Defend, your army goes after any enemy on your land or at its edge.",
        "Only players and bots can cut your rope. Units leave ropemen alone.",
        "Loop around enemy land to take it. Enemy buildings left on your land slowly switch to your side (watch the bar). On land that is no one\u2019s they crumble instead.",
        "A keep never switches sides. If your keep sits on someone else\u2019s land for " + CF.CAPTURE.keepHold + " s, you are out (you can switch this off on the start screen).",
        "Kills pay: you get gold for every enemy unit you kill, for every rope you cut, and a big bag for knocking a player out.",
        "\u201cTake their land\u201d (start screen): knock someone out and all their land and buildings become yours.",
        "Power-ups and Hearts lie around the map. They only turn up on land nobody owns. Walk over one to take it. On open land they fade after a minute; on claimed land they stay until someone takes them. A Heart gives you back a lost life. Battle has gold, Swift boots and Rope shields; Survival has gold, Swift boots, Second wind and Mason\u2019s kits (repair your buildings).",
        "Start screen: Cut cooldown (how long a cut rope stays safe) and Separated land (when a claim cuts off part of someone\u2019s land from their keep, it stays theirs, goes to whoever cut it off, or is wiped).",
        "Every Barracks after the first trains all your units faster (the unit buttons show the time).",
        "Buy units and send them to wreck enemy keeps. Builders put up your buildings.",
        "In Survival you begin with Builders, Soldiers and Archers. Every " + CF.SURVIVAL.unlocks.every + " waves you beat unlock one more: Scout, Sapper, Ram, then Priest.",
        "Survival: {nextWave} (or the Next wave button by the wave counter) sends the next wave now. Beat most of the one that is on first.",
        "In Survival, hold out against waves of raiders instead. The arena starts small and grows every 5 waves. Every 5th wave is a surge from two sides, and Raiders get tougher as you go."
      ],
      "controls": [
        "{up+left+down+right}, or hold {walkMouse} toward [[pad:the mouse|the cursor]]: walk. {moveOnly} with {walkMouse}: units just walk, no fighting.",
        "{place}: place a building or select units.",
        "[[pad:{build1}: Factory. {build2}: Barracks. {build3}: Tower. {build4}: Wall. {buildHouse}: House. {wallSize}: wall size.|{build1} (hold it, tilt the right stick, let go): every building, the wall size, and the Builder.]] Hold {multi}: place several.",
        "[[pad:Train: Soldier {buy1}, Archer {buy2}, Ram {buy3}, Priest {buy4}, Scout {buy5}, Sapper {buy6}, Builder {buyBuilder}.|{buy1}: train units.]] {walkMouse} on a card: cancel one. {hideHud}: hide the HUD.",
        "{selectAll}: select whole army. {stance}: Defend or Attack. {backToArmy}: back to the army. {clearSel}: clear selection.",
        "{direct}: attack. Circle enemies and [[place:click|press {place}]]: your units (or, with none picked, the whole army) hunt down exactly those, then hold where they finish. {defendArea}: defend a circle (they guard it and fight what comes in). Circle size: {wheel}. {clearAll}: clear every order.",
        "Priests, Scouts, Sappers and Builders can't hurt anything, so they ignore attack orders (a Priest still goes for an enemy unit you [[walkMouse:right-click|press {walkMouse} on]], to convert it).",
        "{sprint} (hold): sprint. {recenter}: camera back on you. {alert}: jump to the last attack on your land. {standings}: standings. {minimap}: minimap. Zoom (toward the [[pad:mouse|cursor]]): {wheel}."
      ],
      "tips": [
        "More land makes you walk faster on it.",
        "[[place:Modern look: grab a side of your gold card, the standings or the Build / Army bar to stretch it (a corner does both ways). Click a side twice quickly to put it back.|Modern look: your gold card, the standings and the Build / Army bar can be stretched by grabbing their sides (not with a controller).]]",
        "You can’t build in the red zones near other buildings."
      ]
    },
    width: W, height: H,
    hideHostTitle: true,
    subtitleBottom: '14%',
    icon: {
      rows: ['BBBB.....', 'BBBBB....', 'BBBBBB.RR', 'BBBBB..RR', '.BBB..RRR', '......RRR', '..GGG.RR.', '.GGGGG...', '..GGG....'],
      palette: { B: '#3b7ddd', R: '#e04b4b', G: '#3aa655' },
    },
    achievements: [
      {"id":"first-claim","name":"First Conquest","desc":"Claim a region in the campaign."},
      {"id":"realm","name":"Crown of the Realm","desc":"Take The High Keep and finish the campaign."},
      {"id":"manor","name":"Lord of the Manor","desc":"Build every home base building to the top."},
      {"id":"held-raid","name":"Not Today","desc":"Beat back a raid on your lands."},
      {"id":"first-skill","name":"Quick Study","desc":"Learn your first campaign skill."},
      {"id":"capstone","name":"Master of the Craft","desc":"Learn the last skill of a branch."},
      {"id":"first-win","name":"Last Keep Standing","desc":"Win a Battle match."},
      {"id":"land-grab","name":"Land Baron","desc":"Own 25% of the map at once.","goal":25},
      {"id":"thief","name":"Under New Management","desc":"Take an enemy building by claiming the land under it."},
      {"id":"rope-cutter","name":"Snip Snip","desc":"Cut 10 enemy ropes (over all your matches).","goal":10},
      {"id":"survivor","name":"Wave Breaker","desc":"Beat 10 waves in one Survival match.","goal":10},
      {"id":"second-chance","name":"Second Chance","desc":"Pick up a Heart to get a life back."},
      {"id":"impossible","name":"Impossible? No.","desc":"Win a Battle match on Impossible.","secret":true},
      {"id":"rival-down","name":"Rival Routed","desc":"Knock out a rival lord in Survival."},
    ],
    uses: ['up', 'down', 'left', 'right', 'pause'],
    // (K5-K) controller: A places / picks, B walks / sends (K5-J). RT sprints, LT is the "several" key (place more, buy 5).
    pad: { 2: 'defendArea', 3: 'selectAll', 6: 'multi', 7: 'sprint', 10: 'stance', 11: 'recenter', 12: 'wheel:-1', 13: 'wheel:1', 14: 'direct', 15: 'moveOnly' },
    padWheels: {
      4: { title: 'Build', items: [['build1', 'Factory'], ['build2', 'Barracks'], ['build3', 'Tower'], ['buildHouse', 'House'], ['build4', 'Wall'], ['wallSize', 'Wall size'], ['buyBuilder', 'Builder']] },
      5: { title: 'Army', items: [['buy1', 'Soldier'], ['buy2', 'Archer'], ['buy3', 'Ram'], ['buy4', 'Priest'], ['buy5', 'Scout'], ['buy6', 'Sapper']] },
      8: { title: 'More', items: [['alert', 'Last attack'], ['standings', 'Standings'], ['minimap', 'Minimap'], ['clearAll', 'Clear all orders'], ['clearSel', 'Pick no one'], ['backToArmy', 'Back to army'], ['nextWave', 'Next wave'], ['hideHud', 'Hide HUD']] },
    },
    padNormal: 'The left stick walks, the right stick is a free cursor. Wheels on {4} and {5}.',
    padStyles: [ // (K5-Q)
      { id: 'twin', name: 'Twin stick', info: 'The right stick aims around your ropeman and stays where you leave it. {7} places or picks there, {6} sends or cancels, {0} sprints.', home: 'keep',
        pad: { 0: 'sprint', 2: 'defendArea', 3: 'selectAll', 6: 'walkMouse', 7: 'place', 10: 'moveOnly', 11: 'recenter', 12: 'wheel:-1', 13: 'wheel:1', 14: 'direct', 15: 'multi' },
        padWheels: { 4: { title: 'Build', items: [['build1', 'Factory'], ['build2', 'Barracks'], ['build3', 'Tower'], ['buildHouse', 'House'], ['build4', 'Wall'], ['wallSize', 'Wall size'], ['buyBuilder', 'Builder']] }, 5: { title: 'Army', items: [['buy1', 'Soldier'], ['buy2', 'Archer'], ['buy3', 'Ram'], ['buy4', 'Priest'], ['buy5', 'Scout'], ['buy6', 'Sapper']] }, 8: { title: 'More', items: [['alert', 'Last attack'], ['standings', 'Standings'], ['minimap', 'Minimap'], ['clearAll', 'Clear all orders'], ['clearSel', 'Pick no one'], ['backToArmy', 'Back to army'], ['nextWave', 'Next wave'], ['hideHud', 'Hide HUD'], ['stance', 'Defend / Attack']] } } },
      { id: 'builder', name: 'Quick build', info: 'The d-pad builds: up Factory, right Barracks, down Tower, left House. The {4} wheel has walls, the Builder, zoom and Attack.',
        pad: { 2: 'defendArea', 3: 'selectAll', 6: 'multi', 7: 'sprint', 10: 'moveOnly', 11: 'recenter', 12: 'build1', 15: 'build2', 13: 'build3', 14: 'buildHouse' },
        padWheels: { 4: { title: 'Build and more', items: [['build4', 'Wall'], ['wallSize', 'Wall size'], ['buyBuilder', 'Builder'], ['zoomIn', 'Zoom in / bigger circle'], ['direct', 'Attack area'], ['zoomOut', 'Zoom out / smaller circle']] }, 5: { title: 'Army', items: [['buy1', 'Soldier'], ['buy2', 'Archer'], ['buy3', 'Ram'], ['buy4', 'Priest'], ['buy5', 'Scout'], ['buy6', 'Sapper']] }, 8: { title: 'More', items: [['alert', 'Last attack'], ['standings', 'Standings'], ['minimap', 'Minimap'], ['clearAll', 'Clear all orders'], ['clearSel', 'Pick no one'], ['backToArmy', 'Back to army'], ['nextWave', 'Next wave'], ['hideHud', 'Hide HUD'], ['stance', 'Defend / Attack']] } } },
    ],
    actions: [
      { id: 'place', label: 'Pick, press buttons, or place a building', keys: ['Mouse0', null] },
      { id: 'walkMouse', label: 'Walk toward the pointer / cancel placing', keys: ['Mouse2', null] },
      { id: 'build1', label: 'Build Factory', keys: ['Digit1', null] },
      { id: 'build2', label: 'Build Barracks', keys: ['Digit2', null] },
      { id: 'build3', label: 'Build Tower', keys: ['Digit3', null] },
      { id: 'build4', label: 'Build Wall (pick the start, then the end)', keys: ['Digit4', null] },
      { id: 'buildHouse', label: 'Build House (room for more units)', keys: ['KeyT', null] },
      { id: 'wallSize', label: 'Wall size: Light / Stone / Fortress', keys: ['KeyR', null] },
      { id: 'buy1', label: 'Buy Soldier', keys: ['Digit5', null] },
      { id: 'buy2', label: 'Buy Archer', keys: ['Digit6', null] },
      { id: 'buy3', label: 'Buy Ram', keys: ['Digit7', null] },
      { id: 'buy4', label: 'Buy Priest', keys: ['Digit8', null] },
      { id: 'buy5', label: 'Buy Scout', keys: ['Digit9', null] },
      { id: 'buy6', label: 'Buy Sapper', keys: ['Digit0', null] },
      { id: 'hideHud', label: 'Hide / show the HUD', keys: ['KeyU', null] },
      { id: 'nextWave', label: 'Survival: send the next wave now', keys: ['KeyN', null] },
      { id: 'buyBuilder', label: 'Buy Builder (at your keep)', keys: ['KeyB', null] },
      { id: 'selectAll', label: 'Select your whole army', keys: ['KeyF', null] },
      { id: 'backToArmy', label: 'Selected units: back to the army (Defend / Attack)', keys: ['KeyH', null] },
      { id: 'clearSel', label: 'Clear selection', keys: ['KeyX', null] },
      { id: 'moveOnly', label: 'Hold while sending units: just walk (no fighting)', keys: ['ControlLeft', 'ControlRight'] },
      { id: 'direct', label: 'Attack: circle enemies; your picked units (or the whole army) hunt them down', keys: ['KeyQ', null] },
      { id: 'defendArea', label: 'Defend Area: your picked units (or the whole army) guard a circle and fight what comes in', keys: ['KeyE', null] },
      { id: 'clearAll', label: 'Clear every order (all units go back to the army)', keys: ['KeyC', null] },

      { id: 'stance', label: 'Army: switch Defend / Attack', keys: ['KeyG', null] },
      { id: 'sprint', label: 'Hold to sprint (uses the Boost bar)', keys: ['Space', null] },
      { id: 'recenter', label: 'Camera back on you', keys: ['KeyZ', null] },
      { id: 'alert', label: 'Look at the last attack on your land', keys: ['KeyV', null] },
      { id: 'standings', label: 'Show / hide standings', keys: ['Tab', null] },
      { id: 'minimap', label: 'Show / hide minimap', keys: ['KeyM', null] },
      { id: 'multi', label: 'Hold to place several buildings, or to buy 5 units at once', keys: ['ShiftLeft', 'ShiftRight'] },
      { id: 'zoomIn', label: 'Zoom in', keys: ['Equal', 'NumpadAdd'] },
      { id: 'zoomOut', label: 'Zoom out', keys: ['Minus', 'NumpadSubtract'] },
    ],

    // (K5-Y) its card on the Progressive tab
    progress(save) {
      const c = save.get('camp', null), n = c && Array.isArray(c.owned) ? c.owned.length : 0, waves = Math.max(0, ...Object.values(save.get('bestWave', null) || {}).map(Number).filter(Number.isFinite)), w = Object.values(save.get('wins', null) || {}).map(Number).filter(Number.isFinite).reduce((a, b) => a + b, 0);
      return [n ? n + (n === 1 ? ' region' : ' regions') : '', w ? w + (w === 1 ? ' battle won' : ' battles won') : '', waves ? 'Best wave ' + waves : ''].filter(Boolean).join(' · ');
    },

    create(ctx) {
      const inp = ctx.input;
      const gp = () => KP.settings.data().gameplay;
      // match options picked on the start screen (remembered)
      let optMode = ctx.save.get('mode') === 'survival' ? 'survival' : 'battle';
      let optSize = CF.SIZES[ctx.save.get('size')] ? ctx.save.get('size') : 'normal';
      let optMin = CF.LENGTHS.includes(ctx.save.get('minutes')) || ctx.save.get('minutes') === 'endless' ? ctx.save.get('minutes') : CF.LENGTHS[0];
      // more options (remembered): number of enemies, factory gold, build reach, gap between buildings
      const optVal = (k) => { const O = CF.OPTIONS[k], v = ctx.save.get('opt_' + k); return O.list.some((x) => (x.id || x) === v) ? v : O.def; };
      const opts = { enemies: optVal('enemies'), factory: optVal('factory'), reach: optVal('reach'), spacing: optVal('spacing'), powerups: optVal('powerups'), hearts: optVal('hearts'), keepHold: optVal('keepHold'), takeLand: optVal('takeLand'), cutCool: optVal('cutCool'), separated: optVal('separated'), stamina: optVal('stamina'), startGold: optVal('startGold'), rivals: optVal('rivals') }; // (K3-P: Start gold; and Stamina, which showed Off while it was on)
      if (!ctx.save.get('cutCoolOff')) { ctx.save.set('cutCoolOff', true); if (opts.cutCool === 'short') { opts.cutCool = 'off'; ctx.save.set('opt_cutCool', 'off'); } } // (K4-I: the new default, once)
      const matchOpts = () => Object.assign({ mode: optMode, size: optSize, minutes: optMin }, opts);
      let m = CF.createMatch(Object.assign({ seed: (Date.now() % 1e9) | 0 }, matchOpts()));
      let me = m.players[0];
      let z = Math.max(ZMIN, Math.min(ZMAX, +ctx.save.get('zoom') || 1)), zT = z, zAt = [W / 2, (H - BAR) / 2];
      let vw = W / z, vh = H / z;
      const cam = { x: me.sv.x - vw / 2, y: me.sv.y - vh / 2 };
      let freeCam = false, showStandings = ctx.save.get('standings', true) !== false;
      let terr = document.createElement('canvas'); terr.width = m.w; terr.height = m.h;
      let tg = terr.getContext('2d');
      const grass = (() => {
        const c = document.createElement('canvas'); c.width = 256; c.height = 256;
        const b = c.getContext('2d'), R = CF._rng(3);
        b.fillStyle = '#9fd17a'; b.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 260; i++) { b.fillStyle = R() < 0.5 ? '#8cc56a' : '#b6e08f'; const x = R() * 256, y = R() * 256; b.fillRect(x, y, 2, 3); b.fillRect(x + 2, y - 1, 1, 3); }
        for (let i = 0; i < 18; i++) { b.fillStyle = ['#fff6d0', '#f7b9d2', '#ffe066'][i % 3]; b.beginPath(); b.arc(R() * 256, R() * 256, 2, 0, 6.283); b.fill(); }
        return ctx.g.createPattern(c, 'repeat');
      })();
      let placing = null, hover = null, hits = [], t = 0, ended = false, palMode = null;
      // walls: first click sets wallA (the start), second click builds to the mouse
      let wallA = null, wallSize = [0, 1, 2].includes(ctx.save.get('wallSize')) ? ctx.save.get('wallSize') : 0;
      // red "can't build here" cells, worked out a few times a second while placing
      let zones = null, zonesT = 0;
      let rcPlan = false, coinT = 0, hudHidden = false, unlockShow = null, homePt = null, homeT = 0, ropeDanger = false, waveArrow = null, zoomShow = 0, lastAlert = null, tiredWarn = 0;
      // (K4-K) V: recent attacks on your land (newest first); V steps through them, the camera glides there
      let alerts = [], alertIdx = -1, lookAt = null, alertArrow = null;
      function noteAlert(x, y, what) {
        const now = m.t, a = alerts.find((q) => Math.hypot(q.x - x, q.y - y) < 260 && now - q.t < 10);
        if (a) { a.x = x; a.y = y; a.t = now; a.what = what; } else { alerts.unshift({ x, y, t: now, what }); if (!visible(x, y)) alertArrow = { x, y, t: 4 }; }
        alerts = alerts.filter((q) => now - q.t < 45).slice(0, 6);
        lastAlert = { x, y, t: now };
      }
      // start screen: pick a difficulty first (the map waits behind it)
      let menuMouse = null, menu = true, diffIdx = Math.max(0, CF.DIFFICULTY_LIST.indexOf(ctx.save.get('difficulty', 'normal')));
      // (K5-A) Gems and cosmetics: your wardrobe is saved with the game. wearLook() puts what you wear on your player
      // (tryId: show that item instead, for the shop's preview) and repaints the land if its pattern changed.
      let cos = CF.cosClean(ctx.save.get('cos'));
      const saveCos = () => ctx.save.set('cos', cos);
      function wearLook(tryId) {
        if (!me) return;
        const was = me.cos && me.cos.land;
        me.cos = CF.cosLook(cos, tryId);
        if (was !== me.cos.land && m && m.dirty) m.dirty.push([0, 0, m.GW - 1, m.GH - 1]);
      }
      wearLook();
      const wins = Object.assign({}, ctx.save.get('wins', {}));
      const bestWave = Object.assign({}, ctx.save.get('bestWave', {}));
      // unit selection (left-drag a box, click, double-click a type, F for all)
      let sel = [], drag = null, lastClick = { t: -9, u: null };
      // Direct Attack (Q): aim a circle with the mouse; enemies inside show red until you click
      const DA = CF.FIGHT.direct;
      let aiming = false, aimR = Math.max(DA.min, Math.min(DA.max, ctx.save.get('directR', DA.start)));
      const marks = []; // little rings where you sent units
      const fx = [], texts = [], msgs = [], sndT = {}, sayT = {}, slashes = [];

      // Colorblind modes recolor the 5 players with the safe palette.
      function checkPalette() {
        const mode = KP.settings.get('video.colorblind');
        if (mode === palMode) return;
        palMode = mode;
        if (mode === 'off') m.players.forEach((p, i) => { const info = p.raider ? CF.RAIDERS : CF.PLAYERS[i]; p.c = info.c; p.l = info.l; });
        else {
          const list = ctx.palette().team.concat(mode === 'tritanopia' ? ['#56B4E9'] : ['#D55E00']);
          m.players.forEach((p, i) => { p.c = list[i] || '#56B4E9'; p.l = shadeHex(p.c, 0.6); });
        }
        m.dirty.push([0, 0, m.GW - 1, m.GH - 1]);
      }

      /* ---------- smooth land ----------
         Each screen pixel blends the 4 nearest land cells (bilinear) and takes the strongest owner.
         That rounds off the cell staircase; pixels near the edge of an owner's area get the darker border color. */
      function redrawLand(r) {
        const c = m.cell, GW = m.GW, GH = m.GH, own = m.own;
        const px0 = r[0] * c, py0 = r[1] * c, pw = (r[2] - r[0] + 1) * c, ph = (r[3] - r[1] + 1) * c;
        if (pw <= 0 || ph <= 0) return;
        const img = tg.createImageData(pw, ph), d = img.data;
        const light = m.players.map((p) => hexRgb(p.l)), dark = m.players.map((p) => hexRgb(p.c));
        const at = (cx, cy) => (cx < 0 || cy < 0 || cx >= GW || cy >= GH ? 0 : own[cy * GW + cx]);
        const myId = me.id, pat = me.cos && me.cos.land && me.cos.land !== 'plain' ? me.cos.land : null; // (K5-A)
        let i = 0;
        for (let y = 0; y < ph; y++) {
          const fy = (py0 + y + 0.5) / c - 0.5, j0 = Math.floor(fy), ty = fy - j0;
          for (let x = 0; x < pw; x++, i += 4) {
            const fx2 = (px0 + x + 0.5) / c - 0.5, i0 = Math.floor(fx2), tx = fx2 - i0;
            const o00 = at(i0, j0), o10 = at(i0 + 1, j0), o01 = at(i0, j0 + 1), o11 = at(i0 + 1, j0 + 1);
            if (o00 === o10 && o00 === o01 && o00 === o11) {
              if (!o00) { d[i + 3] = 0; continue; }
              const col = light[o00 - 1];
              if (pat && o00 === myId) { const k = CF.landShade(pat, px0 + x, py0 + y); d[i] = col[0] * k; d[i + 1] = col[1] * k; d[i + 2] = col[2] * k; } // (clamped to 255 by the image)
              else { d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; }
              d[i + 3] = 255; continue;
            }
            const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
            let best = 0, bw = -1;
            for (const o of [o00, o10, o01, o11]) {
              const w = (o00 === o ? w00 : 0) + (o10 === o ? w10 : 0) + (o01 === o ? w01 : 0) + (o11 === o ? w11 : 0);
              if (w > bw) { bw = w; best = o; }
            }
            if (!best) { d[i + 3] = 0; continue; }
            const col = bw < 0.82 ? dark[best - 1] : light[best - 1];
            d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
          }
        }
        tg.putImageData(img, px0, py0);
      }

      const msg = (s, col) => {
        const same = msgs.find((q) => q.s === s);
        if (same) { same.t = 0; return; }
        msgs.push({ s, t: 0, col: col || '#2b2b2b' });
        if (msgs.length > 3) msgs.shift();
      };
      // How fast units train: each finished Barracks after the first makes it faster (K2-E), shown since K2-N.
      const nBarracks = () => m.buildings.reduce((k, b) => k + (b.alive && b.done && !b.cut && b.owner === me.id && b.type === 'barracks' ? 1 : 0), 0);
      const trainTxt = (u) => { const k = CF.trainSpeed(m, me); return k > 1 ? (u.train / k).toFixed(1) + ' s (\u00d7' + k.toFixed(2).replace(/0$/, '') + ' from ' + nBarracks() + ' Barracks)' : u.train + ' s (more Barracks train faster)'; };
      const speedTip = () => { const k = CF.trainSpeed(m, me); return 'Training speed \u00d7' + k.toFixed(2).replace(/0$/, '') + ': every Barracks after the first trains everyone ' + Math.round(CF.TRAINING.perBarracks * 100) + '% faster, up to \u00d7' + CF.TRAINING.maxSpeed + '.'; };
      // (K4-W) A new match starts the clock again at 0, so a wait kept from the last match (say "not again before
      // second 605") would keep that sound or Herald line silent for most of the next one. Forget them then.
      const newClock = () => { for (const k in sndT) delete sndT[k]; for (const k in sayT) delete sayT[k]; };
      const sfx = (k, gap, fn) => { if ((sndT[k] || 0) > t) return; sndT[k] = t + gap; fn(); };
      const say = (k, gap, s) => { if ((sayT[k] || 0) > t) return; sayT[k] = t + gap; ctx.say(s, { speaker: 'Herald' }); };
      const visible = (x, y) => x > cam.x - 40 && x < cam.x + vw + 40 && y > cam.y - 60 && y < cam.y + vh + 40;
      const toWorld = (mx, my) => [cam.x + mx / z, cam.y + my / z];

      function startMatch(i) {
        diffIdx = i;
        const id = CF.DIFFICULTY_LIST[i];
        // a fresh match with the chosen mode, map size and length
        m = CF.createMatch(Object.assign({ seed: (Date.now() % 1e9) | 0, difficulty: id }, matchOpts()));
        me = m.players[0]; wearLook(); // (K5-A)
        terr = document.createElement('canvas'); terr.width = m.w; terr.height = m.h; tg = terr.getContext('2d');
        palMode = null; sel = []; placing = null; wallA = null; zones = null; aiming = false; freeCam = false; celebrate = null; conf.length = 0;
        cam.x = me.sv.x - vw / 2; cam.y = me.sv.y - vh / 2;
        ctx.save.set('mode', optMode); ctx.save.set('size', optSize); ctx.save.set('minutes', optMin);
        for (const k in opts) ctx.save.set('opt_' + k, opts[k]);
        CF.setDifficulty(m, id);
        ctx.save.set('difficulty', id);
        menu = false; t = 0; newClock(); unlockShow = waveArrow = alertArrow = null; // (K5-Y: nothing on screen from the match before)
        ctx.audio.music.play(MATCH_TRACK);
        ctx.say(m.mode === 'survival' ? 'Raiders are coming in waves. Claim land, build, and hold out as long as you can!' : 'Walk out, loop back home, and the land is yours. Build on it!' + facing(), { speaker: 'Herald' });
      }
      // (K4-P) "You face Ruby the Warlord and Moss the Gardener."
      function facing() {
        const L = m.players.filter((p) => p !== me && CF.styleOf(p).title).map((p) => p.name + ' ' + CF.styleOf(p).title);
        if (!L.length) return '';
        const show = L.slice(0, 3), more = L.length - show.length;
        return ' You face ' + (more ? show.join(', ') + ' and ' + more + ' more' : show.length > 1 ? show.slice(0, -1).join(', ') + ' and ' + show[show.length - 1] : show[0]) + '.';
      }
      // (K4-G) a campaign battle: the region's own match, its twist, and your home base
      function startCampaign(id, defend, tutOn) {
        const R = CF.CAMPAIGN.regions[id], o = defend ? CF.campRaidOpts(camp) : CF.campMatchOpts(id);
        m = CF.createMatch(Object.assign({ seed: (Date.now() % 1e9) | 0 }, o));
        CF.setDifficulty(m, o.difficulty); if (defend) CF.campRaidApply(m, camp); else CF.campApply(m, camp, id); campRun = id; campDefend = !!defend; campSel = id;
        diffIdx = Math.max(0, CF.DIFFICULTY_LIST.indexOf(o.difficulty));
        me = m.players[0]; wearLook(); // (K5-A)
        terr = document.createElement('canvas'); terr.width = m.w; terr.height = m.h; tg = terr.getContext('2d');
        palMode = null; sel = []; placing = null; wallA = null; zones = null; aiming = false; freeCam = false; celebrate = null; conf.length = 0;
        cam.x = me.sv.x - vw / 2; cam.y = me.sv.y - vh / 2;
        menu = false; t = 0; newClock(); unlockShow = waveArrow = alertArrow = null; // (K5-Y: nothing on screen from the match before)
        ctx.audio.music.play(MATCH_TRACK);
        ctx.say(defend ? 'Raiders march on ' + R.name + '! Hold out for ' + m.raidGoal + ' waves.' : R.name + ': ' + R.twist + '. ' + R.info, { speaker: 'Herald' });
        // (K5-C) the tutorial: Millbrook the first time, or any time from the guide
        tut = !defend && id === 'millbrook' && (tutOn || !camp.tut) ? CF.tutNew(m, me) : null;
        if (tut) { tut.shown = -1; tut.flash = 0; }
      }
      const raidLoss = (r) => !r ? '' : r.lostRegion ? CF.CAMPAIGN.regions[r.target].name + ' was lost to the raiders.' : 'Raiders hit your home base' + (r.wrecked ? ' and wrecked a level of your ' + CF.HOMEBASE[r.wrecked].name : '') + ', and stole ' + r.stolen + ' Crowns.';
      const DIFF_INFO = {
        easy: 'Bots think slowly, slip up, and mostly leave you alone.',
        normal: 'Bots plan attacks, guard their land and keep, and chase you if you cut them.',
        hard: 'Quick, careful bots that come for you more often.',
        impossible: 'Fast, sharp bots with a little extra gold. Good luck!',
      };
      /* ---------- the start menus (K4-F): a title screen, then the match setup ---------- */
      const DCOL = { easy: '#4caf50', normal: '#3d8bfd', hard: '#f0a020', impossible: '#e5484d' };
      const GOLD = '#e8c26a', GOLD2 = '#b8872e';
      const TITLEF = (px) => '900 ' + px + 'px Georgia, "Palatino Linotype", serif';
      // (K4-G) the campaign: its save, the region picked on the map, and the region being fought for (null: not a campaign battle)
      const camp = CF.campClean(ctx.save.get('camp', null));
      let campSel = camp.raid ? camp.raid.target : camp.last && CF.campCanAttack(camp, camp.last.id) && !camp.owned.includes(camp.last.id) ? camp.last.id : CF.CAMP_LIST.find((k) => CF.campCanAttack(camp, k) && !camp.owned.includes(k)) || CF.CAMPAIGN.home, campRun = null, campHover = null, campDefend = false;
      const saveCamp = () => ctx.save.set('camp', camp);
      // (K5-C) the campaign guide (pages over the map or the base) and the tutorial battle's steps
      let guide = null, tut = null;
      const keyOf = (a) => kl(a);
      // (K11-R) upright on a phone the menus are drawn tall: slim() is true then, and slimTop(h) is where a page h high starts (in the middle)
      const slim = () => H > W;
      const useK = () => (touchOn() ? 'Use' : '{defendArea}'); // (its phone button says Use at home)
      const slimTop = (h) => Math.max(0, Math.round((H - h) / 2));
      const slimW = (h, min) => Math.max(min || 480, Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78)));
      const SETUP_H = 936, CAMP_H = 936, SHOP_H = 890, GUIDE_H = 850, SKILL_H = 780;
      const touchOn = () => { try { return !!(typeof KP !== 'undefined' && KP.touch && KP.touch.active && KP.touch.active()); } catch (e) { return false; } };
      // a line broken to fit a width
      function wrapTo(g, str, w, font) { g.font = font; const out = []; let line = ''; for (const wd of String(str).split(' ')) { const t2 = line ? line + ' ' + wd : wd; if (line && g.measureText(t2).width > w) { out.push(line); line = wd; } else line = t2; } if (line) out.push(line); return out; }
      // the top of an upright page: crest, title and a big Back button
      function slimHead(g, title, y, fn) {
        drawCrest(g, 38, y + 40, 0.55);
        spaced(g, 'CLAIMFIELD', 72, y + 24, FONT(12, 900), 'rgba(232,194,106,.75)', 'left', 4);
        spaced(g, title, 72, y + 52, TITLEF(28), '#fff6dc', 'left', 3);
        plainButton(g, '\u2039  BACK', W - 134, y + 12, 122, 54, fn);
      }
      function plainButton(g, label, bx, by, bw, bh, fn, guideOnly) {
        const on = inp.mouse.inside && inp.mouse.x >= bx && inp.mouse.y >= by && inp.mouse.x < bx + bw && inp.mouse.y < by + bh;
        rrect(g, bx, by, bw, bh, 6); g.fillStyle = on ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.07)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.stroke();
        text(g, label, bx + bw / 2, by + bh / 2, FONT(15, 900), '#fff', 'center');
        mHits.push({ guide: guideOnly, x: bx, y: by, w: bw, h: bh, fn, sound: 420 });
      }
      const keyWords = (s) => kf(s).replace(/\{(\w+)\}/g, (all, k) => k === 'move' ? [...new Set([keyOf('up'), keyOf('left'), keyOf('down'), keyOf('right')])].join(' ') : keyOf({ boost: 'sprint', use: 'defendArea', army: 'selectAll' }[k] || k));
      let menuPage = 'title', titleIdx = 0, setupTab = 'match', menuT = 0, selY = null, mHits = [], hoverRow = null, keyPrev = {};
      const TITLE_ITEMS = [
        { id: 'campaign', label: 'CAMPAIGN', sub: 'Start at your home base, then take the kingdom region by region.' },
        { id: 'battle', label: 'BATTLE', sub: 'You against up to eight lords. Last keep standing wins.' },
        { id: 'survival', label: 'SURVIVAL', sub: 'Hold your land against Raider waves that never stop.' },
        { id: 'wardrobe', label: 'WARDROBE', sub: 'Hats, flags, ropes and land patterns, bought with the Gems every match pays.' }, // (K5-A)
        { id: 'howto', label: 'HOW TO PLAY', sub: 'The rules, every key, and a few tips.' },
      ];
      function menuCards() {
        if (slim()) { const w = (W - 34) / 2, y0 = slimTop(SETUP_H) + 104; return CF.DIFFICULTY_LIST.map((id, i) => ({ id, i, x: 12 + (i % 2) * (w + 10), y: y0 + Math.floor(i / 2) * 164, w, h: 154 })); } // (K11-R: two by two)
        const w = 200, gap = 16, x0 = (W - (w * 4 + gap * 3)) / 2; return CF.DIFFICULTY_LIST.map((id, i) => ({ id, i, x: x0 + i * (w + gap), y: 94, w, h: 162 })); }
      // a key pressed this frame (for keys the game has no action for)
      const keyHit = (code) => { const d = inp.keyDown(code), was = keyPrev[code]; keyPrev[code] = d; return d && !was; };
      const click = (fn, sound) => { fn(); ctx.audio.tone({ freq: sound || 600, type: 'triangle', dur: 0.05, vol: 0.06 }); };
      function chooseTitle(i) {
        const it = TITLE_ITEMS[i];
        if (it.id === 'campaign') { ctx.audio.tone({ freq: 520, type: 'triangle', dur: 0.08, vol: 0.07 }); ctx.audio.tone({ freq: 780, type: 'triangle', dur: 0.1, vol: 0.06, delay: 0.07 }); enterBase(); return; } // (K4-O: the campaign starts at home)
        if (it.id === 'wardrobe') { menuPage = 'shop'; shopSel = null; shopNote = null; ctx.audio.tone({ freq: 520, type: 'triangle', dur: 0.08, vol: 0.07 }); ctx.audio.tone({ freq: 780, type: 'triangle', dur: 0.1, vol: 0.06, delay: 0.07 }); return; } // (K5-A)
        if (it.id === 'howto') { if (KP.showHowTo && KP.games && KP.games.byId.claimfield) KP.showHowTo(KP.games.byId.claimfield); return; }
        optMode = it.id; menuPage = 'setup'; setupTab = 'match';
        ctx.audio.tone({ freq: 520, type: 'triangle', dur: 0.08, vol: 0.07 }); ctx.audio.tone({ freq: 780, type: 'triangle', dur: 0.1, vol: 0.06, delay: 0.07 });
      }
      function handleMenu() {
        const mo = inp.mouse, dt = 1 / 60;
        menuT += dt;
        // the map behind drifts slowly, like a fly-over
        if (m && m.w) { const mx = Math.max(0, m.w - vw), my = Math.max(0, m.h - vh); cam.x = mx / 2 + Math.sin(menuT * 0.05) * mx * 0.4; cam.y = my / 2 + Math.sin(menuT * 0.037 + 1) * my * 0.35; }
        const enter = keyHit('Enter') || keyHit('NumpadEnter'), backKey = keyHit('Backspace');
        const clicked = inp.wasPressed('place'), at = (r) => mo.inside && mo.x >= r.x && mo.y >= r.y && mo.x < r.x + r.w && mo.y < r.y + r.h;
        if (menuPage === 'title') {
          if (inp.wasPressed('down')) { titleIdx = (titleIdx + 1) % TITLE_ITEMS.length; ctx.audio.tone({ freq: 440, type: 'triangle', dur: 0.04, vol: 0.05 }); }
          if (inp.wasPressed('up')) { titleIdx = (titleIdx + TITLE_ITEMS.length - 1) % TITLE_ITEMS.length; ctx.audio.tone({ freq: 440, type: 'triangle', dur: 0.04, vol: 0.05 }); }
          for (const h of mHits) if (h.title != null && at(h)) { if (titleIdx !== h.title) titleIdx = h.title; if (clicked) { chooseTitle(h.title); return; } }
          if (enter || inp.wasPressed('sprint')) chooseTitle(titleIdx);
          return;
        }
        if (menuPage === 'shop') { // (K5-A) the Wardrobe
          if (backKey || inp.wasPressed('walkMouse')) { leaveShop(); return; }
          if (shopNote && (shopNote.t -= dt) <= 0) shopNote = null;
          if (clicked) for (const h of mHits) if (at(h) && h.fn && !h.off) { click(h.fn, h.sound); return; }
          return;
        }
        if (menuPage === 'campaign') {
          if (guide) { guideInput(backKey, clicked, enter, at); return; } // (K5-C)
          if (backKey || inp.wasPressed('walkMouse')) { menuPage = 'title'; return; }
          campHover = null; for (const h of mHits) if (h.region && at(h)) campHover = h.region;
          if (clicked) for (const h of mHits) if (at(h) && h.fn && !h.off) { click(h.fn, h.sound); return; }
          if (menuPage === 'campaign' && (enter || inp.wasPressed('sprint'))) { if (camp.raid && camp.raid.target === campSel) startCampaign(campSel, true); else if (CF.campCanAttack(camp, campSel)) startCampaign(campSel); }
          return;
        }
        // the match setup
        if (backKey || inp.wasPressed('walkMouse')) { menuPage = 'title'; return; }
        if (inp.wasPressed('right')) diffIdx = (diffIdx + 1) % 4;
        if (inp.wasPressed('left')) diffIdx = (diffIdx + 3) % 4;
        for (let i = 0; i < 4; i++) if (inp.wasPressed('build' + (i + 1))) { startMatch(i); return; } // 1-4 picks and starts
        const moved = !menuMouse || menuMouse[0] !== mo.x || menuMouse[1] !== mo.y;
        menuMouse = [mo.x, mo.y];
        hover = null; hoverRow = null;
        for (const c of menuCards()) if (at(c)) { hover = { id: 'diff', i: c.i }; if (moved && !touchOn()) diffIdx = c.i; }
        for (const h of mHits) if (h.row && at(h)) hoverRow = h.row;
        if (clicked) {
          for (const h of mHits) if (at(h) && h.fn && !h.off) { click(h.fn, h.sound); return; }
          if (hover) { if (touchOn()) { diffIdx = hover.i; ctx.audio.tone({ freq: 600, type: 'triangle', dur: 0.05, vol: 0.06 }); } else startMatch(hover.i); return; } // (K11-R: a finger can't point first, so its tap only picks; START starts)
        }
        if (enter || inp.wasPressed('sprint')) startMatch(diffIdx); // Enter or Space
      }
      // the option rows, by tab. Each: label, value, step(dir), off (and why), help.
      function optRows() {
        const surv = optMode === 'survival', battleOnly = surv ? 'Battle only' : '', survOnly = surv ? '' : 'Survival only';
        const cycleOpt = (k) => (dir) => { const O = CF.OPTIONS[k], i = O.list.findIndex((v) => (v.id || v) === opts[k]), n = O.list.length, v = O.list[(i + dir + n) % n]; opts[k] = v.id || v; ctx.save.set('opt_' + k, opts[k]); };
        const nm = (k) => { const v = CF.OPTIONS[k].list.find((o) => (o.id || o) === opts[k]); return v == null ? '' : v.name != null ? v.name : v === 'on' ? 'On' : v === 'off' ? 'Off' : String(v); };
        const sizes = Object.keys(CF.SIZES), lens = CF.LENGTHS.concat(['endless']);
        const row = (k, label, value, step, off, help) => ({ k, label, value, step, off: off || '', help });
        if (setupTab === 'match') return [
          row('mode', 'Mode', surv ? 'Survival' : 'Battle', () => { optMode = surv ? 'battle' : 'survival'; titleIdx = surv ? 1 : 2; }, '', 'Battle: you and the bots race for land. Survival: you alone against growing Raider waves.'),
          row('size', 'Map size', CF.SIZES[optSize].name, (d) => { optSize = sizes[(sizes.indexOf(optSize) + d + sizes.length) % sizes.length]; }, '', 'Bigger maps mean longer walks and more room to grow.'),
          row('minutes', 'Match length', optMin === 'endless' ? 'Endless' : optMin + ' min', (d) => { optMin = lens[(lens.indexOf(optMin) + d + lens.length) % lens.length]; }, battleOnly, 'When time runs out, the most land wins. Endless: only the last keep standing wins.'),
          row('enemies', 'Enemies', String(opts.enemies), cycleOpt('enemies'), battleOnly, 'How many bot lords you play against.'),
          row('startGold', 'Start gold', nm('startGold'), cycleOpt('startGold'), '', 'The gold everyone (you and the bots) starts with.'),
        ];
        if (setupTab === 'rules') return [
          row('powerups', 'Power-ups', nm('powerups'), cycleOpt('powerups'), '', 'Gold bags, boots, shields and more lying on the map.'),
          row('hearts', 'Hearts', nm('hearts'), cycleOpt('hearts'), '', 'Your ropeman can take a few hits before going down.'),
          row('keepHold', 'Lose a held keep', nm('keepHold'), cycleOpt('keepHold'), battleOnly, 'An enemy keep that stands on your land for a while knocks you out.'),
          row('takeLand', 'Take their land', nm('takeLand'), cycleOpt('takeLand'), battleOnly, 'Knock a lord out and their land and buildings become yours.'),
          row('stamina', 'Stamina', nm('stamina'), cycleOpt('stamina'), survOnly, 'Off your land your stamina runs down. Run out and you walk slowly until home.'),
          row('rivals', 'Rival lords', nm('rivals'), cycleOpt('rivals'), survOnly, 'Now and then a rival lord settles somewhere on the map, away from you.'),
        ];
        return [
          row('factory', 'Factory gold', nm('factory') + ' (' + CF.OPTIONS.factory.list.find((o) => o.id === opts.factory).gold + '/s)', cycleOpt('factory'), '', 'How much gold each finished Factory makes.'),
          row('reach', 'Build reach', nm('reach'), cycleOpt('reach'), '', 'How far from your ropeman you can place a building.'),
          row('spacing', 'Building gap', nm('spacing'), cycleOpt('spacing'), '', 'How far apart buildings must stand.'),
          row('cutCool', 'Cut cooldown', nm('cutCool'), cycleOpt('cutCool'), battleOnly, 'After your rope is cut, how long nobody can cut it again.'),
          row('separated', 'Separated land', nm('separated'), cycleOpt('separated'), battleOnly, 'Land cut off from its keep: stays (Off), goes to whoever cut it (Claim), or is wiped (Destroy).'),
        ];
      }

      // ----- drawing helpers for the menus
      function glassPanel(g, x, y, w, h, r, edge) {
        g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
        rrect(g, x, y, w, h, r); g.fillStyle = 'rgba(14,20,14,.82)'; g.fill(); g.restore();
        const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        rrect(g, x, y, w, h, r); g.fillStyle = gr; g.fill();
        g.lineWidth = 1; g.strokeStyle = edge || 'rgba(232,194,106,.35)'; rrect(g, x + 0.5, y + 0.5, w - 1, h - 1, r); g.stroke();
      }
      function spaced(g, s, x, y, font, col, align, sp) { g.save(); g.letterSpacing = (sp || 2) + 'px'; text(g, s, x, y, font, col, align); g.restore(); }
      // the crest: a shield split into the lords' colours, a rope looped round a keep
      function drawCrest(g, x, y, s) {
        g.save(); g.translate(x, y); g.scale(s, s);
        const shield = () => { g.beginPath(); g.moveTo(-34, -40); g.lineTo(34, -40); g.lineTo(34, 2); g.quadraticCurveTo(34, 30, 0, 46); g.quadraticCurveTo(-34, 30, -34, 2); g.closePath(); };
        g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 14; g.shadowOffsetY = 4; shield(); g.fillStyle = '#1b2418'; g.fill(); g.shadowColor = 'transparent';
        g.save(); shield(); g.clip();
        const q = [CF.PLAYERS[0].c, CF.PLAYERS[1].c, CF.PLAYERS[2].c, CF.PLAYERS[3].c];
        g.fillStyle = q[0]; g.fillRect(-34, -40, 34, 44); g.fillStyle = q[1]; g.fillRect(0, -40, 34, 44); g.fillStyle = q[2]; g.fillRect(-34, 4, 34, 44); g.fillStyle = q[3]; g.fillRect(0, 4, 34, 44);
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(-34, -40, 68, 90);
        // the keep
        g.fillStyle = '#efe6cf'; g.fillRect(-11, -14, 22, 26); for (const bx of [-11, -3, 5]) g.fillRect(bx, -20, 6, 7); g.fillStyle = '#2a2016'; g.fillRect(-4, 2, 8, 10);
        // the rope
        g.strokeStyle = GOLD; g.lineWidth = 3; g.setLineDash([5, 3]); g.beginPath(); g.ellipse(0, -2, 24, 22, 0, 0, 6.283); g.stroke(); g.setLineDash([]);
        g.restore();
        const rim = g.createLinearGradient(0, -40, 0, 46); rim.addColorStop(0, '#f6dc94'); rim.addColorStop(0.5, GOLD2); rim.addColorStop(1, '#f0d080');
        shield(); g.lineWidth = 4; g.strokeStyle = rim; g.stroke();
        g.restore();
      }
      function drawLogo(g, x, y, size) {
        g.save(); g.letterSpacing = Math.round(size * 0.08) + 'px'; g.font = TITLEF(size); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
        g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 16; g.shadowOffsetY = 5; g.fillStyle = '#000'; g.fillText('CLAIMFIELD', x, y); g.shadowColor = 'transparent';
        const gr = g.createLinearGradient(0, y - size, 0, y); gr.addColorStop(0, '#fff3c4'); gr.addColorStop(0.45, '#f2cf74'); gr.addColorStop(0.55, '#c8963a'); gr.addColorStop(1, '#f5d98a');
        g.lineWidth = 5; g.strokeStyle = '#2a1c08'; g.strokeText('CLAIMFIELD', x, y); g.fillStyle = gr; g.fillText('CLAIMFIELD', x, y);
        // a glint that sweeps across now and then
        const w = g.measureText('CLAIMFIELD').width, sweep = ((menuT * 0.25) % 1.6) - 0.3;
        if (sweep > 0 && sweep < 1) { g.globalCompositeOperation = 'source-atop'; const sx = x + sweep * w, gl = g.createLinearGradient(sx - 40, 0, sx + 40, 0); gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, 'rgba(255,255,255,.55)'); gl.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.fillText('CLAIMFIELD', x, y); g.globalCompositeOperation = 'source-over'; }
        g.restore();
        return w;
      }
      function backdrop(g, side) {
        if (touchOn()) { const k = g.createLinearGradient(0, 0, W, 0); k.addColorStop(0, side ? 'rgba(10,26,14,.82)' : 'rgba(10,24,14,.7)'); k.addColorStop(1, side ? 'rgba(10,26,14,.35)' : 'rgba(10,24,14,.7)'); g.fillStyle = k; g.fillRect(0, 0, W, H); return; } // (K11-W: on a phone this goes on to the edges of the screen, so it is never near black)
        if (side) { const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(6,10,6,.94)'); gr.addColorStop(0.45, 'rgba(6,10,6,.78)'); gr.addColorStop(1, 'rgba(6,10,6,.35)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
        else { g.fillStyle = 'rgba(6,10,6,.78)'; g.fillRect(0, 0, W, H); }
        const v = g.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
      }
      function footer(g, hints) {
        if (touchOn()) return; // (K11-W: no keys on a phone)
        const gr = g.createLinearGradient(0, H - 34, 0, H); gr.addColorStop(0, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,.75)'); g.fillStyle = gr; g.fillRect(0, H - 34, W, 34);
        g.fillStyle = 'rgba(232,194,106,.35)'; g.fillRect(0, H - 34, W, 1);
        let x = 24;
        const onPad = KP.PAD && KP.PAD.state.used, PADK = onPad ? { Click: KP.PAD.btn(0), Backspace: KP.PAD.btn(1), Enter: KP.PAD.btn(2), Esc: KP.PAD.btn(9) } : {}; // (K5-K: a controller's names for the fixed keys)
        for (const [k0, what] of hints) {
          if (onPad && k0 === '1-4') continue;
          const k = onPad ? PADK[k0] || (k0.startsWith('Enter /') ? KP.PAD.btn(2) : k0) : k0;
          g.font = FONT(11, 900); const kw = Math.max(22, g.measureText(k).width + 12);
          rrect(g, x, H - 26, kw, 18, 4); g.fillStyle = 'rgba(255,255,255,.12)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.stroke();
          text(g, k, x + kw / 2, H - 17, FONT(11, 900), '#fff', 'center'); text(g, what, x + kw + 7, H - 17, FONT(12, 700), 'rgba(255,255,255,.75)');
          g.font = FONT(12, 700); x += kw + 7 + g.measureText(what).width + 22;
        }
        text(g, 'v' + (KP.VERSION || '').split(' ')[0], W - 20, H - 17, FONT(11, 700), 'rgba(255,255,255,.4)', 'right');
      }
      function diamondRule(g, x, y, w) {
        const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, 'rgba(232,194,106,0)'); gr.addColorStop(0.15, 'rgba(232,194,106,.8)'); gr.addColorStop(1, 'rgba(232,194,106,0)');
        g.fillStyle = gr; g.fillRect(x, y, w, 1.5);
        g.save(); g.translate(x + w * 0.15, y + 0.75); g.rotate(Math.PI / 4); g.fillStyle = GOLD; g.fillRect(-3.5, -3.5, 7, 7); g.restore();
      }

      function drawMenu(g) {
        mHits = [];
        if (menuPage === 'title') return drawTitle(g);
        if (menuPage === 'campaign') return drawCampaign(g);
        if (menuPage === 'shop') return drawShop(g); // (K5-A)
        return drawSetup(g);
      }
      function drawTitle(g) {
        backdrop(g, true);
        const tl = H > W, oy = tl ? Math.max(0, Math.round((H - 780) / 2)) : 0; // (K11-Q: upright: logo, menu and records one under the other)
        if (tl) { drawCrest(g, 62, oy + 66, 0.8); const lw2 = drawLogo(g, 106, oy + 82, 40); spaced(g, 'ROPE  ·  LAND  ·  KEEPS', 109, oy + 104, FONT(12, 800), 'rgba(232,194,106,.85)', 'left', 4); diamondRule(g, 30, oy + 126, Math.max(lw2 + 80, W - 60)); }
        else {
        drawCrest(g, 92, 104, 1.05);
        const lw = drawLogo(g, 150, 122, 58);
        spaced(g, 'ROPE  ·  LAND  ·  KEEPS', 154, 146, FONT(12, 800), 'rgba(232,194,106,.85)', 'left', 4);
        diamondRule(g, 40, 170, lw + 140);
        }
        // the main menu
        const x = tl ? 16 : 56, y0 = tl ? oy + 196 : 196, iw = 360, ih = 50, gap = 6, ty = y0 + titleIdx * (ih + gap); // (K5-A: five items now, a little closer together)
        selY = selY == null ? ty : selY + (ty - selY) * 0.25;
        // the highlight glides to the chosen item
        { const gr = g.createLinearGradient(x, 0, x + iw, 0); gr.addColorStop(0, 'rgba(232,194,106,.30)'); gr.addColorStop(0.7, 'rgba(232,194,106,.08)'); gr.addColorStop(1, 'rgba(232,194,106,0)'); g.fillStyle = gr; g.fillRect(x, selY, iw, ih); g.fillStyle = GOLD; g.fillRect(x, selY, 4, ih); }
        TITLE_ITEMS.forEach((it, i) => {
          const y = y0 + i * (ih + gap), on = i === titleIdx;
          if (on) { g.save(); g.translate(x + 22, y + ih / 2 - 7); g.fillStyle = GOLD; g.beginPath(); g.moveTo(0, -6); g.lineTo(8, 0); g.lineTo(0, 6); g.closePath(); g.fill(); g.restore(); }
          spaced(g, it.label, x + 40, y + 18, TITLEF(on ? 24 : 22), on ? '#fff6dc' : 'rgba(255,255,255,.62)', 'left', 3);
          text(g, it.sub, x + 41, y + 38, FONT(12, 600), on ? 'rgba(255,255,255,.82)' : 'rgba(255,255,255,.42)');
          mHits.push({ x, y, w: iw, h: ih, title: i });
        });
        // records
        const pw = 320, ph = 236, px = tl ? Math.round((W - pw) / 2) : 600, py = tl ? y0 + TITLE_ITEMS.length * (ih + gap) + 14 : 206;
        glassPanel(g, px, py, pw, ph, 10);
        spaced(g, 'YOUR RECORDS', px + 20, py + 26, FONT(12, 900), GOLD, 'left', 3);
        text(g, 'Wins', px + 196, py + 26, FONT(11, 800), 'rgba(255,255,255,.5)', 'center'); text(g, 'Best wave', px + 268, py + 26, FONT(11, 800), 'rgba(255,255,255,.5)', 'center');
        g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(px + 16, py + 42, pw - 32, 1);
        CF.DIFFICULTY_LIST.forEach((id, i) => {
          const y = py + 70 + i * 40, wn = wins[id] || 0, bw = bestWave[id] || 0;
          g.save(); g.translate(px + 28, y); g.rotate(Math.PI / 4); g.fillStyle = DCOL[id]; g.fillRect(-5, -5, 10, 10); g.restore();
          text(g, CF.DIFFICULTY[id].name, px + 44, y, FONT(15, 800), '#fff');
          text(g, wn ? String(wn) : '—', px + 196, y, FONT(15, 900), wn ? '#fff' : 'rgba(255,255,255,.3)', 'center');
          text(g, bw ? String(bw) : '—', px + 268, y, FONT(15, 900), bw ? '#fff' : 'rgba(255,255,255,.3)', 'center');
        });
        const total = CF.DIFFICULTY_LIST.reduce((n, id) => n + (wins[id] || 0), 0);
        text(g, total ? total + ' battle' + (total === 1 ? '' : 's') + ' won in all' : 'No battles won yet. Your land awaits.', px + pw / 2, py + ph - 20, FONT(12, 700), 'rgba(232,194,106,.8)', 'center');
        gemPurse(g, tl ? Math.round(W / 2 - 80) : 760, tl ? oy + 142 : 150); // (K5-A)
        if (!tl) footer(g, [['↑ ↓', 'Choose'], ['Enter / ' + kl('sprint'), 'Select'], ['Esc', 'Pause']]);
      }
      // header for the campaign pages: crest, title, Crowns, Back
      function campHeader(g, title, backTo) {
        const tl = slim(), oy = tl ? slimTop(CAMP_H) : 0;
        if (tl) slimHead(g, title, oy, () => { menuPage = backTo; });
        else {
        drawCrest(g, 46, 46, 0.5);
        spaced(g, 'CLAIMFIELD', 76, 30, FONT(11, 900), 'rgba(232,194,106,.75)', 'left', 4);
        spaced(g, title, 76, 58, TITLEF(28), '#fff6dc', 'left', 3);
        }
        // the Crowns purse
        const cx = tl ? 0 : W - 330; g.save(); if (tl) g.translate(12, oy + 60); glassPanel(g, cx, 26, 160, 34, 6);
        g.fillStyle = GOLD; g.beginPath(); g.arc(cx + 22, 43, 9, 0, 6.283); g.fill(); g.fillStyle = '#7a5418'; g.fillRect(cx + 17, 41, 10, 4); g.fillRect(cx + 17, 38, 2, 3); g.fillRect(cx + 21, 37, 2, 4); g.fillRect(cx + 25, 38, 2, 3);
        text(g, String(camp.crowns), cx + 40, 43, FONT(16, 900), '#fff'); text(g, 'Crowns', cx + 148, 43, FONT(11, 800), 'rgba(255,255,255,.5)', 'right'); g.restore();
        if (tl) return;
        const bx = W - 150, by = 26, bw = 124, bh = 34, on = inp.mouse.inside && inp.mouse.x >= bx && inp.mouse.y >= by && inp.mouse.x < bx + bw && inp.mouse.y < by + bh;
        rrect(g, bx, by, bw, bh, 6); g.fillStyle = on ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.07)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.stroke();
        text(g, '\u2039  BACK', bx + bw / 2, by + bh / 2, FONT(13, 900), '#fff', 'center');
        mHits.push({ x: bx, y: by, w: bw, h: bh, fn: () => { menuPage = backTo; }, sound: 420 });
      }
      function goldButton(g, label, bx, by, bw, bh, fn, off) {
        const on = !off && inp.mouse.inside && inp.mouse.x >= bx && inp.mouse.y >= by && inp.mouse.x < bx + bw && inp.mouse.y < by + bh, pulse = 0.5 + 0.5 * Math.sin(menuT * 3);
        g.save(); if (!off) { g.shadowColor = 'rgba(232,194,106,' + (0.3 + 0.3 * pulse) + ')'; g.shadowBlur = on ? 24 : 12 + 6 * pulse; }
        const gr = g.createLinearGradient(0, by, 0, by + bh); gr.addColorStop(0, off ? '#5a5a52' : on ? '#ffe7a6' : '#f6d98a'); gr.addColorStop(1, off ? '#3a3a34' : on ? '#d9a948' : GOLD2);
        rrect(g, bx, by, bw, bh, 8); g.fillStyle = gr; g.fill(); g.restore();
        rrect(g, bx + 0.5, by + 0.5, bw - 1, bh - 1, 8); g.strokeStyle = off ? 'rgba(255,255,255,.15)' : '#6b4a14'; g.lineWidth = 1; g.stroke();
        let fsz = Math.min(18, bh * 0.45); g.save(); g.letterSpacing = '2px'; while (fsz > 10) { g.font = TITLEF(fsz); if (g.measureText(label).width <= bw - 18) break; fsz -= 1; } g.restore(); // (the label shrinks to fit)
        spaced(g, label, bx + bw / 2, by + bh / 2 + 1, TITLEF(fsz), off ? 'rgba(255,255,255,.45)' : '#2a1c08', 'center', 2);
        mHits.push({ x: bx, y: by, w: bw, h: bh, fn, off, sound: 780 });
      }
      /* ---------- (K5-A) the Wardrobe: spend Gems on looks ----------
         Four kinds (hat, flag, rope, land), a card for each look, and a panel on the right that shows the one you
         picked on your own surveyor and keep before you buy it. Buying puts it on. Nothing here is taken from you. */
      let shopSlot = 'hat', shopSel = null, shopNote = null;
      const landSwatches = new Map();
      // a patch of land with a pattern, in your colour (made once per pattern and size, then kept)
      function landSwatch(style, w, h) {
        const key = style + '|' + me.l + '|' + w + 'x' + h;
        let c = landSwatches.get(key);
        if (!c) {
          c = document.createElement('canvas'); c.width = w; c.height = h;
          const cg = c.getContext('2d'), img = cg.createImageData(w, h), d = img.data, col = hexRgb(me.l);
          for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const k = CF.landShade(style, x, y); d[i] = col[0] * k; d[i + 1] = col[1] * k; d[i + 2] = col[2] * k; d[i + 3] = 255; }
          cg.putImageData(img, 0, 0); landSwatches.set(key, c);
        }
        return c;
      }
      function gem(g, x, y, r) {
        g.fillStyle = '#39b8ee'; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.9, y - r * 0.15); g.lineTo(x, y + r); g.lineTo(x - r * 0.9, y - r * 0.15); g.closePath(); g.fill();
        g.fillStyle = '#b9ecff'; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 0.9, y - r * 0.15); g.lineTo(x, y - r * 0.15); g.closePath(); g.fill();
        g.fillStyle = '#7fd9ff'; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x - r * 0.9, y - r * 0.15); g.lineTo(x, y - r * 0.15); g.closePath(); g.fill();
      }
      // your Gems, in a glass box (on the title screen and in the Wardrobe)
      function gemPurse(g, x, y) {
        glassPanel(g, x, y, 160, 34, 6);
        gem(g, x + 22, y + 17, 9);
        text(g, cos.gems.toLocaleString('en-US'), x + 40, y + 17, FONT(16, 900), '#fff'); text(g, CF.GEMS.name, x + 148, y + 17, FONT(11, 800), 'rgba(255,255,255,.5)', 'right');
      }
      // one look, drawn on its own: s times bigger than in a match
      function drawCosItem(g, it, x, y, s) {
        const P = { c: me.c, l: me.l };
        g.save(); g.translate(x, y); g.scale(s, s);
        if (it.slot === 'hat') {
          rrect(g, -10, -2, 20, 20, 6); g.fillStyle = me.c; g.fill(); g.lineWidth = 2; g.strokeStyle = shade(me.c, -0.35); g.stroke();
          drawHat(g, it.style, 0, 8, me.c, menuT * 10);
          for (const k of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(k * 4, 10, 3, 0, 6.283); g.fill(); g.fillStyle = '#1d1d26'; g.beginPath(); g.arc(k * 4, 11.3, 1.5, 0, 6.283); g.fill(); }
        } else if (it.slot === 'flag') {
          g.fillStyle = '#4a3a30'; g.fillRect(-14, -12, 2, 28);
          drawFlag(g, it.style, -12, -12, me.c, menuT);
        } else if (it.slot === 'rope') {
          drawRope(g, it.style, [[-26, 8], [-20, 0], [-13, -6], [-5, -6], [2, 0], [8, 7], [15, 9]], 24, 2, P, menuT, false);
        } else {
          g.save(); rrect(g, -26, -16, 52, 34, 6); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(landSwatch(it.style, 52, 34), -26, -16); g.restore();
          rrect(g, -26, -16, 52, 34, 6); g.lineWidth = 1.5; g.strokeStyle = me.c; g.stroke();
        }
        g.restore();
      }
      function leaveShop() { menuPage = 'title'; shopSel = null; shopNote = null; wearLook(); }
      function drawShop(g) {
        backdrop(g, false);
        const tl = slim(), oy = tl ? slimTop(SHOP_H) : 0; // (K11-R: upright: the looks above, the one you picked under them)
        if (tl) { slimHead(g, 'WARDROBE', oy, leaveShop); gemPurse(g, 12, oy + 82); { const all0 = CF.cosCount(cos); text(g, all0.owned + ' of ' + all0.total + ' looks bought', W - 16, oy + 99, FONT(13, 700), 'rgba(232,194,106,.8)', 'right'); } }
        else {
        drawCrest(g, 46, 46, 0.5);
        spaced(g, 'CLAIMFIELD', 76, 30, FONT(11, 900), 'rgba(232,194,106,.75)', 'left', 4);
        spaced(g, 'WARDROBE', 76, 58, TITLEF(28), '#fff6dc', 'left', 3);
        gemPurse(g, W - 330, 26);
        { const bx = W - 150, by = 26, bw = 124, bh = 34, on = inp.mouse.inside && inp.mouse.x >= bx && inp.mouse.y >= by && inp.mouse.x < bx + bw && inp.mouse.y < by + bh;
          rrect(g, bx, by, bw, bh, 6); g.fillStyle = on ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.07)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.stroke();
          text(g, '\u2039  BACK', bx + bw / 2, by + bh / 2, FONT(13, 900), '#fff', 'center');
          mHits.push({ x: bx, y: by, w: bw, h: bh, fn: leaveShop, sound: 420 }); }
        }
        const over = (r) => inp.mouse.inside && inp.mouse.x >= r.x && inp.mouse.y >= r.y && inp.mouse.x < r.x + r.w && inp.mouse.y < r.y + r.h;
        // the four kinds
        CF.COS_SLOTS.forEach((sl, i) => {
          const r = tl ? { x: 12 + i * ((W - 16) / 4), y: oy + 128, w: (W - 16) / 4 - 8, h: 52 } : { x: 30 + i * 154, y: 84, w: 146, h: 34 }, on = shopSlot === sl.id, list = CF.cosOfSlot(sl.id), have = list.filter((it) => CF.cosOwns(cos, it.id)).length;
          rrect(g, r.x, r.y, r.w, r.h, 6); g.fillStyle = on ? 'rgba(232,194,106,.26)' : over(r) ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.06)'; g.fill();
          g.lineWidth = on ? 2 : 1; g.strokeStyle = on ? GOLD : 'rgba(255,255,255,.25)'; g.stroke();
          spaced(g, sl.name.toUpperCase(), r.x + 14, r.y + (tl ? 19 : 17), FONT(13, 900), on ? '#fff6dc' : 'rgba(255,255,255,.75)', 'left', 2);
          if (tl) text(g, have + ' of ' + list.length, r.x + 14, r.y + 37, FONT(12, 800), 'rgba(255,255,255,.55)'); else text(g, have + '/' + list.length, r.x + r.w - 12, r.y + 17, FONT(11, 800), 'rgba(255,255,255,.55)', 'right');
          mHits.push(Object.assign(r, { fn: () => { shopSlot = sl.id; shopSel = null; shopNote = null; wearLook(); }, sound: 500 }));
        });
        // its looks
        const items = CF.cosOfSlot(shopSlot), sel = CF.cosItem(shopSel) && CF.cosItem(shopSel).slot === shopSlot ? CF.cosItem(shopSel) : CF.cosItem(cos.on[shopSlot]);
        items.forEach((it, i) => {
          const r = tl ? { x: 12 + (i % 4) * ((W - 16) / 4), y: oy + 190 + Math.floor(i / 4) * 154, w: (W - 16) / 4 - 8, h: 146 } : { x: 30 + (i % 4) * 154, y: 130 + Math.floor(i / 4) * 178, w: 146, h: 168 }, up = tl ? 14 : 0, R = it.rarity ? CF.RARITY[it.rarity] : null;
          const mine = CF.cosOwns(cos, it.id), wearing = CF.cosWearing(cos, it.id), picked = sel === it;
          glassPanel(g, r.x, r.y, r.w, r.h, 8, picked ? GOLD : R ? R.color : 'rgba(255,255,255,.25)');
          if (picked) { g.lineWidth = 2; g.strokeStyle = GOLD; rrect(g, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 8); g.stroke(); }
          else if (over(r)) { rrect(g, r.x, r.y, r.w, r.h, 8); g.fillStyle = 'rgba(255,255,255,.06)'; g.fill(); }
          g.fillStyle = R ? R.color : 'rgba(255,255,255,.3)'; g.fillRect(r.x + 10, r.y + 8, r.w - 20, 3);
          g.save(); g.globalAlpha = mine ? 1 : 0.9; drawCosItem(g, it, r.x + r.w / 2, r.y + 62 - up, tl ? 1.8 : 2.1); g.restore();
          { let fs = 13; g.font = FONT(fs, 800); while (fs > 10 && g.measureText(it.name).width > r.w - 8) g.font = FONT(--fs, 800); text(g, it.name, r.x + r.w / 2, r.y + 112 - up, FONT(fs, 800), '#fff', 'center'); }
          text(g, R ? R.name : 'Starter', r.x + r.w / 2, r.y + 129 - up, FONT(10, 900), R ? R.color : 'rgba(255,255,255,.55)', 'center');
          if (wearing) text(g, '\u2713 WEARING', r.x + r.w / 2, r.y + 150 - up, FONT(11, 900), '#8fe39b', 'center');
          else if (mine) text(g, 'OWNED', r.x + r.w / 2, r.y + 150 - up, FONT(11, 900), 'rgba(255,255,255,.6)', 'center');
          else { g.font = FONT(13, 900); const tw = g.measureText(String(it.price)).width; gem(g, r.x + r.w / 2 - tw / 2 - 8, r.y + 150 - up, 6); text(g, String(it.price), r.x + r.w / 2 + 6, r.y + 150 - up, FONT(13, 900), cos.gems >= it.price ? '#ffe58a' : '#ff8f84', 'center'); }
          mHits.push(Object.assign(r, { fn: () => { shopSel = it.id; shopNote = null; wearLook(it.id); }, sound: 560 }));
        });
        // the one you picked, tried on
        const px = tl ? 12 : 656, py = tl ? oy + 500 : 84, pw = tl ? W - 24 : 274, ph = 380 + (tl ? 0 : 12);
        glassPanel(g, px, py, pw, ph, 10);
        { const look = CF.cosLook(cos, sel.id), cx = px + pw / 2;
          g.save(); rrect(g, px + 14, py + 14, pw - 28, 150, 8); g.clip();
          g.fillStyle = '#9fd17a'; g.fillRect(px + 14, py + 14, pw - 28, 150);
          g.save(); g.beginPath(); g.ellipse(cx - 6, py + 104, 112, 62, 0, 0, 6.283); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(landSwatch(look.land, 240, 132), cx - 126, py + 38); g.restore();
          g.lineWidth = 2; g.strokeStyle = me.c; g.beginPath(); g.ellipse(cx - 6, py + 104, 112, 62, 0, 0, 6.283); g.stroke();
          const fake = { c: me.c, l: me.l, cos: look, name: '' };
          drawBuilding(g, { type: 'keep', x: cx - 52, y: py + 112, r: 22, hp: 1, max: 1, cut: false, icon: true }, fake, menuT);
          drawRope(g, look.rope, [[cx + 104, py + 62], [cx + 96, py + 78], [cx + 84, py + 92], [cx + 70, py + 102], [cx + 58, py + 112]], cx + 44, py + 118, fake, menuT, false);
          drawSurveyor(g, Object.assign(fake, { sv: { x: cx + 44, y: py + 118, a: 2.6, bob: menuT * 10, moving: false, safe: 0, stun: 0, rope: [] } }), false);
          g.restore(); }
        const R = sel.rarity ? CF.RARITY[sel.rarity] : null, mine = CF.cosOwns(cos, sel.id), wearing = CF.cosWearing(cos, sel.id);
        spaced(g, sel.name.toUpperCase(), px + 20, py + 190, TITLEF(20), '#fff6dc', 'left', 2);
        text(g, (R ? R.name : 'Starter') + ' \u00B7 ' + CF.COS_SLOTS.find((s) => s.id === sel.slot).name.replace(/s$/, ''), px + 20, py + 212, FONT(11, 900), R ? R.color : 'rgba(255,255,255,.6)');
        text(g, sel.info, px + 20, py + 236, FONT(12, 600), 'rgba(255,255,255,.82)');
        text(g, CF.COS_SLOTS.find((s) => s.id === sel.slot).what, px + 20, py + 256, FONT(11, 600), 'rgba(255,255,255,.5)');
        text(g, 'Looks only. It changes nothing in play.', px + 20, py + 276, FONT(11, 600), 'rgba(255,255,255,.5)');
        const bx = px + 20, by = py + (tl ? 292 : 304), bw = pw - 40, bh = tl ? 56 : 44;
        if (wearing) goldButton(g, '\u2713 WEARING', bx, by, bw, bh, () => {}, true);
        else if (mine) goldButton(g, 'WEAR IT', bx, by, bw, bh, () => { CF.cosWear(cos, sel.id); saveCos(); wearLook(); shopNote = { s: sel.name + ' is on.', t: 3, good: true }; ctx.audio.tone({ freq: 660, type: 'triangle', dur: 0.1, vol: 0.07 }); });
        else if (cos.gems >= sel.price) goldButton(g, 'BUY \u00B7 ' + sel.price + ' ' + CF.GEMS.name.toUpperCase(), bx, by, bw, bh, () => {
          const r = CF.cosBuy(cos, sel.id);
          if (!r.ok) { shopNote = { s: r.reason, t: 3 }; return; }
          CF.cosWear(cos, sel.id); saveCos(); wearLook();
          shopNote = { s: 'Bought ' + sel.name + '. You are wearing it.', t: 4, good: true }; ctx.audio.play('coin');
        });
        else goldButton(g, (sel.price - cos.gems) + ' MORE ' + CF.GEMS.name.toUpperCase() + ' NEEDED', bx, by, bw, bh, () => {}, true);
        if (shopNote) text(g, shopNote.s, px + pw / 2, py + 366, FONT(12, 800), shopNote.good ? '#8fe39b' : '#ff8f84', 'center');
        else text(g, mine ? '' : 'Every finished match pays ' + CF.GEMS.name + ', in every mode.', px + pw / 2, py + 366, FONT(11, 600), 'rgba(255,255,255,.5)', 'center');
        if (tl) return;
        const all = CF.cosCount(cos);
        text(g, all.owned + ' of ' + all.total + ' looks bought', 30, 492, FONT(12, 700), 'rgba(232,194,106,.8)');
        if (!tl) footer(g, [['Click', 'Pick a look'], ['Backspace', 'Back'], ['Esc', 'Pause']]);
      }

      // (K4-G) the kingdom map
      /* ---------- (K5-C) the campaign guide: a few pages with a picture each ---------- */
      function openGuide(page) { guide = { page: Math.max(0, Math.min(CF.CAMP_GUIDE.length - 1, page || 0)) }; basePanel = null; ctx.audio.tone({ freq: 520, type: 'triangle', dur: 0.08, vol: 0.07 }); }
      function guideButton(g, bx, by, page, big) {
        const bw = big ? 150 : 124, bh = big ? 50 : 34, on = !guide && inp.mouse.inside && inp.mouse.x >= bx && inp.mouse.y >= by && inp.mouse.x < bx + bw && inp.mouse.y < by + bh;
        rrect(g, bx, by, bw, bh, 6); g.fillStyle = 'rgba(16,14,8,.82)'; g.fill(); if (on) { g.fillStyle = 'rgba(232,194,106,.22)'; g.fill(); } g.strokeStyle = 'rgba(232,194,106,.7)'; g.lineWidth = 1.5; g.stroke();
        text(g, '?  GUIDE', bx + bw / 2, by + bh / 2, FONT(13, 900), GOLD, 'center');
        mHits.push({ x: bx, y: by, w: bw, h: bh, fn: () => openGuide(page), sound: 600 });
      }
      // while the guide is open only its own buttons work; arrows turn the page, Backspace or right-click closes it
      function guideInput(back, clicked, enter, at) {
        const n = CF.CAMP_GUIDE.length;
        if (back || inp.wasPressed('walkMouse')) { guide = null; return; }
        if (inp.wasPressed('right') && guide.page < n - 1) guide.page++;
        if (inp.wasPressed('left') && guide.page > 0) guide.page--;
        if (enter) { if (guide.page < n - 1) guide.page++; else guide = null; return; }
        if (clicked) for (const h of mHits) if (h.guide && at(h) && h.fn && !h.off) { click(h.fn, h.sound); return; }
      }
      function drawGuide(g) {
        if (slim()) { drawGuideTall(g); return; } // (K11-R)
        const P = CF.CAMP_GUIDE, pg = P[guide.page], n = P.length;
        const pw = 720, ph = 460, px = W / 2 - pw / 2, py = H / 2 - ph / 2 - 6;
        g.fillStyle = 'rgba(6,10,6,.72)'; g.fillRect(0, 0, W, H);
        glassPanel(g, px, py, pw, ph, 12);
        spaced(g, 'CAMPAIGN GUIDE', px + 24, py + 26, FONT(11, 900), 'rgba(232,194,106,.8)', 'left', 3);
        // a tab for every page
        let tx = px + 24;
        P.forEach((p2, i) => {
          g.font = FONT(12, 900); const tw = g.measureText(p2.name).width + 22, on = i === guide.page;
          rrect(g, tx, py + 40, tw, 26, 6); g.fillStyle = on ? 'rgba(232,194,106,.9)' : 'rgba(255,255,255,.08)'; g.fill();
          text(g, p2.name, tx + tw / 2, py + 53, FONT(12, 900), on ? '#2a1c08' : 'rgba(255,255,255,.75)', 'center');
          mHits.push({ guide: true, x: tx, y: py + 40, w: tw, h: 26, fn: () => { guide.page = i; }, sound: 560 });
          tx += tw + 6;
        });
        // close (top right)
        { const bx = px + pw - 40, by = py + 12; text(g, '\u2715', bx + 14, by + 14, FONT(16, 900), 'rgba(255,255,255,.7)', 'center'); mHits.push({ guide: true, x: bx, y: by, w: 28, h: 28, fn: () => { guide = null; }, sound: 420 }); }
        // the picture
        const cx = px + 130, cy = py + 212;
        g.save(); rrect(g, px + 24, py + 82, 212, 260, 10); g.fillStyle = 'rgba(90,140,70,.35)'; g.fill(); g.clip(); guidePic(g, pg.pic, cx, cy); g.restore();
        // the words
        text(g, pg.title, px + 260, py + 98, TITLEF(22), '#fff6dc');
        let ly = py + 128; g.font = FONT(13, 600);
        for (const raw of pg.lines) {
          const words = keyWords(raw).split(' '); let line = '', first = true;
          const out = []; for (const wd of words) { const t2 = line ? line + ' ' + wd : wd; if (g.measureText(t2).width > pw - 300) { out.push(line); line = wd; } else line = t2; } if (line) out.push(line);
          for (const l of out) { if (first) { g.fillStyle = GOLD; g.beginPath(); g.arc(px + 266, ly, 3, 0, 6.283); g.fill(); first = false; } text(g, l, px + 278, ly, FONT(13, 600), 'rgba(255,255,255,.88)'); ly += 18; }
          ly += 6;
        }
        // page dots, back / next, and on the last page the tutorial
        for (let i = 0; i < n; i++) { g.fillStyle = i === guide.page ? GOLD : 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(px + pw / 2 - (n - 1) * 8 + i * 16, py + ph - 70, 4, 0, 6.283); g.fill(); }
        const by = py + ph - 52;
        if (guide.page > 0) { const bx = px + 24, bw = 130; rrect(g, bx, by, bw, 36, 6); g.fillStyle = 'rgba(255,255,255,.08)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.stroke(); text(g, '\u2039  BACK', bx + bw / 2, by + 18, FONT(13, 900), '#fff', 'center'); mHits.push({ guide: true, x: bx, y: by, w: bw, h: 36, fn: () => { guide.page--; }, sound: 500 }); }
        const last = guide.page === n - 1;
        if (last) {
          const tw2 = 250, tx2 = px + pw - 24 - 130 - 12 - tw2;
          goldButton(g, 'PLAY THE TUTORIAL  \u25B8', tx2, by, tw2, 36, () => { guide = null; if (baseMode) { baseMode = false; basePanel = null; } startCampaign('millbrook', false, true); }, false);
          mHits[mHits.length - 1].guide = true;
        }
        goldButton(g, last ? 'GOT IT' : 'NEXT  \u203A', px + pw - 24 - 130, by, 130, 36, () => { if (last) guide = null; else guide.page++; }, false);
        mHits[mHits.length - 1].guide = true;
        text(g, '\u2190 \u2192 turn the page \u00B7 Backspace closes', px + pw / 2, py + ph - 10, FONT(11, 700), 'rgba(255,255,255,.4)', 'center');
      }
      // (K11-R) the guide upright: tabs, the picture, then the words in letters big enough to read, one under the other
      function drawGuideTall(g) {
        const P = CF.CAMP_GUIDE, pg = P[guide.page], n = P.length, last = guide.page === n - 1, oy = slimTop(GUIDE_H), px = 8, pw = W - 16, ph = GUIDE_H - 8, py = oy + 4;
        g.fillStyle = 'rgba(6,10,6,.72)'; g.fillRect(0, 0, W, H);
        glassPanel(g, px, py, pw, ph, 12);
        spaced(g, 'CAMPAIGN GUIDE', px + 16, py + 32, FONT(14, 900), 'rgba(232,194,106,.8)', 'left', 3);
        plainButton(g, '\u2715', px + pw - 66, py + 6, 58, 50, () => { guide = null; }, true);
        const tw = (pw - 16) / n;
        P.forEach((p2, i) => {
          const on = i === guide.page, x = px + 8 + i * tw;
          rrect(g, x + 2, py + 64, tw - 4, 48, 6); g.fillStyle = on ? 'rgba(232,194,106,.9)' : 'rgba(255,255,255,.08)'; g.fill();
          text(g, p2.name, x + tw / 2, py + 88, FONT(13, 900), on ? '#2a1c08' : 'rgba(255,255,255,.75)', 'center');
          mHits.push({ guide: true, x, y: py + 64, w: tw, h: 48, fn: () => { guide.page = i; }, sound: 560 });
        });
        g.save(); rrect(g, px + 14, py + 122, pw - 28, 200, 10); g.fillStyle = 'rgba(90,140,70,.35)'; g.fill(); g.clip(); g.translate(W / 2, py + 222); g.scale(0.88, 0.88); guidePic(g, pg.pic, 0, 0); g.restore();
        text(g, pg.title, px + 16, py + 346, TITLEF(24), '#fff6dc');
        let ly = py + 378; const fs = 15, F = FONT(fs, 600);
        for (const raw of pg.lines) {
          g.fillStyle = GOLD; g.beginPath(); g.arc(px + 20, ly, 3, 0, 6.283); g.fill();
          for (const l of wrapTo(g, keyWords(raw), pw - 48, F)) { text(g, l, px + 32, ly, F, 'rgba(255,255,255,.9)'); ly += 20; }
          ly += 6;
        }
        const by = py + ph - 66;
        for (let i = 0; i < n; i++) { g.fillStyle = i === guide.page ? GOLD : 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(W / 2 - (n - 1) * 9 + i * 18, last ? by - 70 : by - 12, 4, 0, 6.283); g.fill(); }
        if (guide.page > 0) plainButton(g, '\u2039  BACK', px + 12, by, 130, 54, () => { guide.page--; }, true);
        if (last) { goldButton(g, 'PLAY THE TUTORIAL  \u25B8', px + 12, by - 60, pw - 24, 50, () => { guide = null; if (baseMode) { baseMode = false; basePanel = null; } startCampaign('millbrook', false, true); }, false); mHits[mHits.length - 1].guide = true; }
        goldButton(g, last ? 'GOT IT' : 'NEXT  \u203A', px + pw - 12 - 190, by, 190, 54, () => { if (last) guide = null; else guide.page++; }, false);
        mHits[mHits.length - 1].guide = true;
      }
      // the guide's pictures: drawn with the game's own drawings
      function guidePic(g, pic, cx, cy) {
        const P = { c: CF.PLAYERS[0].c, l: CF.PLAYERS[0].l, cos: me && me.cos, name: '' }, E = { c: CF.PLAYERS[1].c, l: CF.PLAYERS[1].l, name: '' };
        const blob = (col, x, y, rx, ry) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 6.283); g.fill(); };
        const surv = (p, x, y, a) => drawSurveyor(g, Object.assign({}, p, { sv: { x, y, a: a || 0, bob: menuT * 10, moving: true, safe: 0, stun: 0, rope: [] } }), false);
        const keep = (p, x, y) => drawBuilding(g, { type: 'keep', x, y, r: 22, hp: 1, max: 1, cut: false, icon: true }, p, menuT);
        if (pic === 'surveyor') {
          blob(P.l, cx - 20, cy + 40, 66, 50); keep(P, cx - 28, cy + 44);
          const k = (menuT * 0.6) % 1, pts = [[cx + 10, cy + 10], [cx + 40, cy - 30], [cx + 70, cy - 40], [cx + 80, cy - 10]].slice(0, 1 + Math.floor(k * 4));
          const end = pts[pts.length - 1]; drawRope(g, P.cos && P.cos.rope, pts, end[0], end[1], P, menuT, false); surv(P, end[0], end[1], 1);
          surv(E, cx + 70, cy + 80, 3); text(g, 'cut!', cx + 70, cy + 54, FONT(11, 900), '#ffd0c8', 'center');
        } else if (pic === 'build') {
          blob(P.l, cx, cy + 10, 96, 90);
          drawBuilding(g, { type: 'factory', x: cx - 40, y: cy - 30, r: 16, hp: 1, max: 1, done: true, prog: 1, need: 1 }, P, menuT, true);
          drawBuilding(g, { type: 'barracks', x: cx + 40, y: cy - 20, r: 18, hp: 1, max: 1, done: true, prog: 1, need: 1 }, P, menuT);
          drawBuilding(g, { type: 'tower', x: cx - 30, y: cy + 50, r: 12, hp: 1, max: 1, done: true, prog: 1, need: 1 }, P, menuT);
          drawBuilding(g, { type: 'house', x: cx + 40, y: cy + 56, r: 13, hp: 1, max: 1, done: true, prog: 1, need: 1 }, P, menuT);
          surv(P, cx, cy + 14, 2);
        } else if (pic === 'kingdom') {
          g.fillStyle = '#d9c79a'; g.fillRect(cx - 100, cy - 110, 200, 220);
          g.strokeStyle = 'rgba(90,64,30,.55)'; g.setLineDash([5, 4]); g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 60, cy + 60); g.lineTo(cx - 10, cy + 10); g.lineTo(cx + 50, cy - 50); g.moveTo(cx - 10, cy + 10); g.lineTo(cx + 50, cy + 40); g.stroke(); g.setLineDash([]);
          for (const [x, y, st] of [[cx - 60, cy + 60, 'held'], [cx - 10, cy + 10, 'held'], [cx + 50, cy - 50, 'can'], [cx + 50, cy + 40, 'can']]) {
            g.fillStyle = st === 'held' ? P.c : '#fbf4dc'; g.beginPath(); g.arc(x, y, 14, 0, 6.283); g.fill(); g.strokeStyle = st === 'held' ? '#123a6a' : '#5a4420'; g.lineWidth = 2; g.stroke();
            if (st === 'can') { g.strokeStyle = '#5a3a10'; g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); g.stroke(); }
            else { g.fillStyle = '#fff'; g.fillRect(x - 6, y - 4, 12, 10); for (const bx of [-6, -1, 4]) g.fillRect(x + bx, y - 8, 3, 4); }
          }
        } else if (pic === 'home') {
          blob(P.l, cx, cy, 110, 110); keep(P, cx, cy - 10);
          drawBaseBuilding(g, 'treasury', cx - 60, cy - 70, 1); drawBaseBuilding(g, 'market', cx + 60, cy - 66, 1); drawBaseBuilding(g, 'drafting', cx - 66, cy + 50, 1); drawBaseBuilding(g, 'stables', cx + 62, cy + 54, 1);
          surv(P, cx + 10, cy + 40, 1);
        } else if (pic === 'raids') {
          blob(P.l, cx - 14, cy + 20, 74, 66); keep(P, cx - 22, cy + 20);
          const RD = { c: CF.RAIDERS.c, l: CF.RAIDERS.l };
          for (let i = 0; i < 4; i++) { const a = menuT * 0.8 + i * 1.6; drawUnit(g, { type: 'soldier', x: cx + 70 + Math.cos(a) * 6 - i * 8, y: cy - 70 + i * 34, face: -1, atkT: 0, moving: true, anim: menuT * 8 + i, hp: 1, max: 1, alive: true, r: 6 }, RD, false, false); }
          for (const [fx2, fs2] of [[-8, 1], [0, 1.3], [8, 0.9]]) { const x = cx + 40, y = cy - 96, fh = (10 + 4 * Math.sin(menuT * 9 + fx2)) * fs2; g.fillStyle = '#ff8a1a'; g.beginPath(); g.moveTo(x + fx2 - 4, y); g.quadraticCurveTo(x + fx2, y - fh * 1.2, x + fx2 + 4, y); g.fill(); }
          text(g, 'WAVE 2 OF 3', cx + 10, cy + 104, FONT(11, 900), '#ffd0c8', 'center');
        }
      }
      function drawCampaign(g) {
        backdrop(g, false);
        campHeader(g, 'CAMPAIGN', 'title');
        const tl = slim(), oy = tl ? slimTop(CAMP_H) : 0; // (K11-R: upright: the map as wide as the screen, the picked region under it)
        const mx = tl ? 12 : 30, my = tl ? oy + 132 : 80, mw = tl ? W - 24 : 600, mh = tl ? 412 : 416;
        // an old map on parchment
        g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 20; g.shadowOffsetY = 6; rrect(g, mx, my, mw, mh, 8); g.fillStyle = '#d9c79a'; g.fill(); g.restore();
        g.save(); rrect(g, mx, my, mw, mh, 8); g.clip();
        const pg = g.createRadialGradient(mx + mw / 2, my + mh / 2, 60, mx + mw / 2, my + mh / 2, mw * 0.7); pg.addColorStop(0, '#efe2bd'); pg.addColorStop(1, '#bfa874'); g.fillStyle = pg; g.fillRect(mx, my, mw, mh);
        // a few hills, woods and the sea in the corner (drawn, so it never needs an image)
        g.fillStyle = 'rgba(70,110,150,.35)'; g.beginPath(); g.moveTo(mx, my + mh); g.quadraticCurveTo(mx + 60, my + mh - 90, mx + 10, my + mh - 200); g.lineTo(mx, my + mh - 210); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(90,70,40,.35)'; g.lineWidth = 1.5; for (const [hx, hy] of [[0.5, 0.3], [0.68, 0.18], [0.86, 0.42], [0.3, 0.1], [0.72, 0.8]]) { const x0 = mx + hx * mw, y0 = my + hy * mh; for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(x0 + k * 14 - 10, y0 + 8); g.lineTo(x0 + k * 14, y0 - 6 - (k % 2) * 4); g.lineTo(x0 + k * 14 + 10, y0 + 8); g.stroke(); } }
        g.fillStyle = 'rgba(60,90,40,.3)'; for (const [hx, hy] of [[0.15, 0.55], [0.47, 0.66], [0.62, 0.58], [0.25, 0.25], [0.84, 0.75]]) for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(mx + hx * mw + (k % 2) * 10 - 5, my + hy * mh + Math.floor(k / 2) * 8, 6, 0, 6.283); g.fill(); }
        g.restore();
        g.lineWidth = 2; g.strokeStyle = '#7a5a2a'; rrect(g, mx + 1, my + 1, mw - 2, mh - 2, 8); g.stroke(); g.strokeStyle = 'rgba(122,90,42,.4)'; rrect(g, mx + 7, my + 7, mw - 14, mh - 14, 5); g.stroke();
        const pos = (k) => { const R = CF.CAMPAIGN.regions[k]; return [mx + 30 + R.x * (mw - 60), my + 30 + R.y * (mh - 60)]; };
        // roads between regions
        g.setLineDash([6, 5]); g.lineWidth = 2;
        for (const [a, b] of CF.CAMPAIGN.links) { const [ax, ay] = pos(a), [bx, by] = pos(b), held = camp.owned.includes(a) && camp.owned.includes(b); g.strokeStyle = held ? 'rgba(40,90,160,.7)' : 'rgba(90,64,30,.55)'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
        g.setLineDash([]);
        const you = CF.PLAYERS[0].c;
        for (const k of CF.CAMP_LIST) {
          const R = CF.CAMPAIGN.regions[k], [x, y] = pos(k), held = camp.owned.includes(k), can = CF.campCanAttack(camp, k), sel2 = k === campSel, r = R.home || R.final ? 19 : 15;
          if (camp.raid && camp.raid.target === k) { const p = 0.5 + 0.5 * Math.sin(menuT * 6); g.fillStyle = 'rgba(220,40,30,' + (0.18 + 0.2 * p) + ')'; g.beginPath(); g.arc(x, y, r + 14 + p * 4, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(230,50,40,' + (0.6 + 0.4 * p) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 6, 0, 6.283); g.stroke();
            for (const [fx2, fs2] of [[-8, 1], [0, 1.3], [8, 0.9]]) { const fh = (10 + 4 * Math.sin(menuT * 9 + fx2)) * fs2; g.fillStyle = '#ff8a1a'; g.beginPath(); g.moveTo(x + fx2 - 4, y - r - 2); g.quadraticCurveTo(x + fx2, y - r - 2 - fh * 1.2, x + fx2 + 4, y - r - 2); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(x + fx2 - 2, y - r - 2); g.quadraticCurveTo(x + fx2, y - r - 2 - fh * 0.6, x + fx2 + 2, y - r - 2); g.fill(); } }
          if (can && !held) { const p = 0.5 + 0.5 * Math.sin(menuT * 4); g.strokeStyle = 'rgba(200,140,20,' + (0.4 + 0.5 * p) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 5 + p * 3, 0, 6.283); g.stroke(); }
          g.save(); g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
          g.fillStyle = held ? you : can ? '#fbf4dc' : '#a89a80'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); g.restore();
          g.lineWidth = sel2 ? 3.5 : 2; g.strokeStyle = sel2 ? '#fff' : held ? '#123a6a' : '#5a4420'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.stroke();
          // a little keep on what you hold, a crown on the High Keep, crossed swords where you can attack
          const ink = held ? '#fff' : can ? '#5a3a10' : 'rgba(60,45,20,.6)';
          if (R.final) { g.fillStyle = held ? '#fff' : '#c8962a'; g.beginPath(); g.moveTo(x - 9, y + 5); g.lineTo(x - 9, y - 4); g.lineTo(x - 4, y); g.lineTo(x, y - 7); g.lineTo(x + 4, y); g.lineTo(x + 9, y - 4); g.lineTo(x + 9, y + 5); g.closePath(); g.fill(); }
          else if (held) { g.fillStyle = ink; g.fillRect(x - 6, y - 4, 12, 10); for (const bx of [-6, -1, 4]) g.fillRect(x + bx, y - 8, 3, 4); }
          else if (can) { g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); g.stroke(); }
          else { g.fillStyle = ink; g.fillRect(x - 4, y - 1, 8, 7); g.strokeStyle = ink; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y - 2, 3, Math.PI, 0); g.stroke(); }
          g.save(); g.font = FONT(11, 900); const tw = g.measureText(R.name).width + 10; g.fillStyle = 'rgba(40,28,10,' + (sel2 || campHover === k ? 0.85 : 0.6) + ')'; rrect(g, x - tw / 2, y + r + 4, tw, 16, 4); g.fill(); g.restore();
          text(g, R.name, x, y + r + 12, FONT(11, 900), held ? '#cfe3ff' : '#fff3d0', 'center');
          const hr = r + (tl ? 14 : 6); mHits.push({ x: x - hr, y: y - hr, w: hr * 2, h: hr * 2 + (tl ? 10 : 20), region: k, fn: () => { campSel = k; }, sound: 560 });
        }
        // the region you picked
        const px = tl ? 12 : 646, py = tl ? my + mh + 10 : 80, pw = tl ? W - 24 : W - 646 - 26, ph = tl ? 244 : 300, gh = tl ? 54 : 40, R = CF.CAMPAIGN.regions[campSel], held = camp.owned.includes(campSel), can = CF.campCanAttack(camp, campSel);
        glassPanel(g, px, py, pw, ph, 10);
        const raided = camp.raid && camp.raid.target === campSel;
        spaced(g, raided ? 'UNDER ATTACK' : R.home ? 'YOUR HOME BASE' : held ? 'HELD BY YOU' : can ? 'READY TO ATTACK' : 'OUT OF REACH', px + 18, py + 22, FONT(11, 900), raided ? '#ff6a5a' : R.home || held ? '#9cc7ff' : can ? GOLD : 'rgba(255,255,255,.45)', 'left', 3);
        text(g, R.name, px + 18, py + 50, TITLEF(22), '#fff6dc');
        let ly = py + 80;
        if (raided) {
          const rd = camp.raid, lines = ['Raiders have come. Hold out for ' + rd.goal + ' waves (' + CF.DIFFICULTY[rd.diff].name + ') on a small map.', 'Answer within ' + rd.turns + ' more battle' + (rd.turns === 1 ? '' : 's') + ', or ' + (R.home ? 'they wreck a building and steal Crowns.' : 'you lose ' + R.name + '.'), camp.base.garrison ? 'Your Garrison\u2019s archers stand ready.' : 'Tip: a Garrison at home sends archers to every defence.'];
          text(g, 'Raiders!', px + 18, ly, FONT(14, 900), '#ff8a7a');
          { const lw = 128, lx = px + pw - 18 - lw; text(g, 'What is a raid? \u203A', lx + lw, ly, FONT(12, 800), '#9cc7ff', 'right'); mHits.push({ x: lx, y: ly - 10, w: lw, h: 20, fn: () => openGuide(CF.CAMP_GUIDE.findIndex((p) => p.id === 'raids')), sound: 600 }); } // (K5-C)
          ly += 22;
          for (const ln of lines) for (const l of (function () { g.font = FONT(12, 600); const out = []; let line = ''; for (const wd of ln.split(' ')) { const t2 = line ? line + ' ' + wd : wd; if (g.measureText(t2).width > pw - 36) { out.push(line); line = wd; } else line = t2; } if (line) out.push(line); return out; })()) { text(g, l, px + 18, ly, FONT(12, 600), 'rgba(255,255,255,.8)'); ly += 16; } ly += 4;
          text(g, 'Reward', px + 18, py + ph - gh - 28, FONT(12, 800), 'rgba(255,255,255,.5)'); text(g, (CF.RAIDS.reward + CF.RAIDS.rewardPer * (camp.owned.length - 1)) + ' Crowns', px + pw - 18, py + ph - gh - 28, FONT(13, 900), GOLD, 'right');
          goldButton(g, 'DEFEND  \u25B8', px + 18, py + ph - gh - 14, pw - 36, gh, () => startCampaign(campSel, true), false);
        } else {
        if (R.twist) { text(g, R.twist, px + 18, ly, FONT(14, 900), GOLD); ly += 22; }
        for (const l of (function () { g.font = FONT(12, 600); const out = []; let line = ''; for (const wd of R.info.split(' ')) { const t2 = line ? line + ' ' + wd : wd; if (g.measureText(t2).width > pw - 36) { out.push(line); line = wd; } else line = t2; } if (line) out.push(line); return out; })()) { text(g, l, px + 18, ly, FONT(12, 600), 'rgba(255,255,255,.78)'); ly += 16; }
        ly += 8;
        if (!R.home) {
          const o = CF.campMatchOpts(campSel), rows = [['Lords', o.enemies + ' \u00B7 ' + CF.DIFFICULTY[o.difficulty].name], ['Map', CF.SIZES[o.size].name], ['Time', o.minutes === 'endless' ? 'No limit' : o.minutes + ' min'], ['Reward', (held ? Math.round(R.reward * CF.CAMPAIGN.replay) : R.reward) + ' Crowns' + (held ? ' (again)' : '')]];
          if (tl) rows.forEach(([k2, v], i) => { const hw = (pw - 36) / 2, x0 = px + 18 + (i % 2) * (hw + 12), y0 = ly + Math.floor(i / 2) * 21; text(g, k2, x0, y0, FONT(12, 800), 'rgba(255,255,255,.5)'); text(g, v, x0 + hw - 12, y0, FONT(13, 900), k2 === 'Reward' ? GOLD : '#fff', 'right'); });
          else for (const [k2, v] of rows) { text(g, k2, px + 18, ly, FONT(12, 800), 'rgba(255,255,255,.5)'); text(g, v, px + pw - 18, ly, FONT(13, 900), k2 === 'Reward' ? GOLD : '#fff', 'right'); ly += 21; }
          if (!can) text(g, 'Take a region next to it first.', px + (tl ? 190 : 18), tl ? py + 22 : py + ph - 70, FONT(12, 700), 'rgba(255,255,255,.45)');
          goldButton(g, held ? 'FIGHT AGAIN  \u25B8' : 'ATTACK  \u25B8', px + 18, py + ph - gh - 14, pw - 36, gh, () => startCampaign(campSel), !can);
        } else {
          for (const l of wrapTo(g, 'Walk round your base: raise buildings and learn skills that help in every campaign battle.', pw - 36, FONT(12, 600))) { text(g, l, px + 18, ly, FONT(12, 600), 'rgba(255,255,255,.6)'); ly += 16; } /* (K11-R: it ran off the panel) */
          text(g, camp.sp + ' skill point' + (camp.sp === 1 ? '' : 's') + ' to spend', px + 18, ly + 8, FONT(12, 800), camp.sp ? GOLD : 'rgba(255,255,255,.4)');
          goldButton(g, 'HOME BASE  \u25B8', px + 18, py + ph - gh - 14, pw - 36, gh, () => enterBase(), false);
        }
        }
        // the realm at a glance, and the home base
        const sy = py + ph + (tl ? 10 : 14); glassPanel(g, px, sy, pw, tl ? 124 : 102, 10);
        text(g, 'Regions held', px + 18, sy + 18, FONT(12, 800), 'rgba(255,255,255,.55)'); text(g, (camp.owned.length - 1) + ' of ' + (CF.CAMP_LIST.length - 1), px + pw - 18, sy + 18, FONT(13, 900), '#fff', 'right');
        text(g, 'Tribute each battle', px + 18, sy + 36, FONT(12, 800), 'rgba(255,255,255,.55)'); text(g, '+' + (camp.owned.length - 1) * (CF.CAMPAIGN.tribute + (camp.base.tax || 0) * CF.HOMEBASE.tax.per) + ' Crowns', px + pw - 18, sy + 36, FONT(13, 900), GOLD, 'right');
        text(g, camp.raid ? 'Raid!' : 'Threat', px + 18, sy + 54, FONT(12, 800), camp.raid ? '#ff8a7a' : 'rgba(255,255,255,.55)');
        { const tw = pw - 36 - 70, tx = px + 18 + 70; g.fillStyle = 'rgba(255,255,255,.1)'; rrect(g, tx, sy + 50, tw, 8, 4); g.fill(); const k2 = camp.raid ? 1 : camp.threat / 100; if (k2 > 0) { g.fillStyle = camp.raid ? '#e5484d' : k2 > 0.7 ? '#f0a020' : '#c9a35a'; rrect(g, tx, sy + 50, Math.max(8, tw * k2), 8, 4); g.fill(); } }
        if (!R.home) { const bx = px + 18, by = sy + (tl ? 68 : 66), bw = pw - 36, bh = tl ? 48 : 28, on = inp.mouse.inside && inp.mouse.x >= bx && inp.mouse.y >= by && inp.mouse.x < bx + bw && inp.mouse.y < by + bh;
          rrect(g, bx, by, bw, bh, 6); g.fillStyle = on ? 'rgba(156,199,255,.22)' : 'rgba(156,199,255,.1)'; g.fill(); g.strokeStyle = 'rgba(156,199,255,.45)'; g.lineWidth = 1; g.stroke();
          spaced(g, 'HOME BASE', bx + bw / 2, by + bh / 2, FONT(13, 900), '#cfe3ff', 'center', 2); mHits.push({ x: bx, y: by, w: bw, h: bh, fn: () => enterBase(), sound: 600 }); }
        else text(g, camp.last ? 'Last: ' + (camp.last.won ? 'won ' : 'lost at ') + CF.CAMPAIGN.regions[camp.last.id].name + ' (+' + camp.last.crowns + ')' : 'Pick a region with crossed swords.', px + 18, sy + 82, FONT(12, 700), 'rgba(255,255,255,.55)');
        if (camp.raid) { const RT = CF.CAMPAIGN.regions[camp.raid.target], label = 'RAID ON ' + RT.name.toUpperCase() + '  \u00B7  ' + camp.raid.turns + ' BATTLE' + (camp.raid.turns === 1 ? '' : 'S') + ' TO ANSWER', bw2 = tl ? mw - 20 : 360, bh2 = tl ? 34 : 28, bx2 = mx + mw / 2 - bw2 / 2, by2 = my + mh - (tl ? 5 : 12) - bh2, p = 0.5 + 0.5 * Math.sin(menuT * 5);
          g.save(); g.shadowColor = 'rgba(200,30,20,' + (0.4 + 0.4 * p) + ')'; g.shadowBlur = 16; rrect(g, bx2, by2, bw2, bh2, 6); g.fillStyle = 'rgba(120,20,16,.92)'; g.fill(); g.restore();
          spaced(g, label, bx2 + bw2 / 2, by2 + bh2 / 2, FONT(11, 900), '#ffe0d8', 'center', 2); mHits.push({ x: bx2, y: by2, w: bw2, h: bh2, fn: () => { campSel = camp.raid.target; }, sound: 500 }); }
        if (CF.campDone(camp)) spaced(g, 'THE REALM IS YOURS', mx + mw / 2, my + 24, TITLEF(16), '#3a2a08', 'center', 3);
        if (!tl) footer(g, [['Click', 'Pick a region'], ['Enter', camp.raid && camp.raid.target === campSel ? 'Defend' : 'Attack'], ['Backspace', 'Back']]);
        if (tl) guideButton(g, W - 162, oy + 74, 0, true); else guideButton(g, W - 470, 26, 0); // (K5-C)
        if (guide) drawGuide(g);
      }
      // a line cut to fit a width (with an ellipsis)
      function clip(g, str, w, font) { g.font = font; if (g.measureText(str).width <= w) return str; let t2 = str; while (t2.length > 1 && g.measureText(t2 + '…').width > w) t2 = t2.slice(0, -1); return t2 + '…'; }
      /* ---------- (K4-M) the home base, in the game: walk round Hearthvale ---------- */
      let baseMode = false, basePlots = [], basePanel = null, baseNear = null, baseMsg = null;
      const BASE = { land: 390, ring: [300, 232], reach: 70 }; // (K5-B: a wider ring for 15 plots)
      function enterBase() {
        // a small, quiet map with just your land: nobody else, no clock
        m = CF.createMatch({ seed: 4242, size: 'small', enemies: 1, powerups: 'off', mode: 'battle', minutes: 'endless' });
        me = m.players[0]; wearLook(); // (K5-A)
        const other = m.players[1]; other.out = true;
        m.buildings = m.buildings.filter((b) => b.owner === me.id); m.units = m.units.filter((u) => u.owner === me.id);
        for (let i = 0; i < m.own.length; i++) if (m.own[i] && m.own[i] !== me.id) m.own[i] = 0;
        // (K4-O) in the middle of the map, not up in a corner: the keep, its builders and the land all move there
        { const cx = Math.round(m.w / 2), cy = Math.round(m.h / 2), dx = cx - me.home[0], dy = cy - me.home[1];
          m.own.fill(0); for (const b of m.buildings) { b.x += dx; b.y += dy; } for (const u of m.units) { u.x += dx; u.y += dy; }
          me.home = [cx, cy]; me.ai.home = [cx, cy];
          m.own[Math.floor(cy / m.cell) * m.GW + Math.floor(cx / m.cell)] = me.id; }
        CF._claimNeutral(m, me.id, me.home[0], me.home[1], BASE.land);
        m.landDirty = true;
        m.dirty.push([0, 0, m.GW - 1, m.GH - 1]);
        terr = document.createElement('canvas'); terr.width = m.w; terr.height = m.h; tg = terr.getContext('2d');
        palMode = null; sel = []; placing = null; wallA = null; zones = null; aiming = false; freeCam = false; celebrate = null; conf.length = 0; lookAt = null;
        // a plot for every building, the Skill Hall and the War Table, in a ring round the keep
        const ids = CF.HOMEBASE_LIST.concat(['skills', 'war']), [hx, hy] = me.home;
        basePlots = ids.map((k, i) => { const a = -Math.PI / 2 + (i / ids.length) * 6.283; return { k, x: hx + Math.cos(a) * BASE.ring[0], y: hy + Math.sin(a) * BASE.ring[1] }; });
        me.sv.x = hx + 40; me.sv.y = hy + 60;
        cam.x = me.sv.x - vw / 2; cam.y = me.sv.y - vh / 2;
        baseMode = true; basePanel = null; menu = false; t = 0; newClock();
        ctx.audio.music.play(MATCH_TRACK);
        if (!camp.guide) { camp.guide = true; saveCamp(); openGuide(0); } // (K5-C: the guide, the first time; the Steward waits, so the guide's buttons stay clear)
        else ctx.say('Welcome home to Hearthvale. Walk up to a plot to build, to the Skill Hall to learn, or to the War Table to march out.', { speaker: 'Steward' });
      }
      function leaveBase() { baseMode = false; basePanel = null; menu = true; menuPage = 'campaign'; saveCamp(); }
      const plotName = (k) => (k === 'skills' ? 'Skill Hall' : k === 'war' ? 'War Table' : CF.HOMEBASE[k].name);
      function openPlot(pl) {
        if (pl.k === 'war') { leaveBase(); return; }
        basePanel = pl.k === 'skills' ? { kind: 'skills', hover: null } : { kind: 'build', k: pl.k };
        ctx.audio.tone({ freq: 520, type: 'triangle', dur: 0.08, vol: 0.07 });
      }
      function updateBase(dt) {
        menuT += dt;
        const mo = inp.mouse, at = (r) => mo.inside && mo.x >= r.x && mo.y >= r.y && mo.x < r.x + r.w && mo.y < r.y + r.h, back = keyHit('Backspace');
        if (baseMsg && (baseMsg.t -= dt) <= 0) baseMsg = null;
        if (guide) { guideInput(back, inp.wasPressed('place'), keyHit('Enter') || keyHit('NumpadEnter'), at); return; } // (K5-C)
        if (basePanel) {
          if (basePanel.kind === 'skills') { basePanel.hover = null; for (const h of mHits) if (h.skill && at(h)) basePanel.hover = h.skill; }
          if (inp.wasPressed('place')) { for (const h of mHits) if (at(h) && h.fn && !h.off) { click(h.fn, h.sound); return; } }
          if (back || inp.wasPressed('walkMouse') || inp.wasPressed('defendArea')) basePanel = null;
          return;
        }
        if (back) { leaveBase(); return; }
        // walking: the keys, or hold right-click toward the mouse; you stay on your own land
        let dx = inp.axis('left', 'right'), dy = inp.axis('up', 'down');
        if (inp.isDown('walkMouse') && mo.inside) { const [wx, wy] = toWorld(mo.x, mo.y); if (Math.hypot(wx - me.sv.x, wy - me.sv.y) > 8) { dx = wx - me.sv.x; dy = wy - me.sv.y; } }
        const L = Math.hypot(dx, dy), sv = me.sv;
        sv.moving = L > 0.01;
        if (sv.moving) {
          const sp = CF.SURVEYOR.speed * (inp.isDown('sprint') ? 1.5 : 1) * dt, nx = sv.x + (dx / L) * sp, ny = sv.y + (dy / L) * sp, ok = (x, y) => CF.ownerAt(m, x, y) === me.id;
          if (ok(nx, ny)) { sv.x = nx; sv.y = ny; } else if (ok(nx, sv.y)) sv.x = nx; else if (ok(sv.x, ny)) sv.y = ny;
          sv.a = Math.atan2(dy, dx); sv.bob = (sv.bob || 0) + dt * 10;
        }
        // the plot you are standing by
        baseNear = null; let bd = BASE.reach;
        for (const pl of basePlots) { const d = Math.hypot(pl.x - sv.x, pl.y - sv.y); if (d < bd) { bd = d; baseNear = pl; } }
        if (inp.wasPressed('place')) {
          for (const h of mHits) if (at(h) && h.fn && !h.off) { click(h.fn, h.sound); return; }
          const [wx, wy] = toWorld(mo.x, mo.y), pl = basePlots.find((q) => Math.hypot(q.x - wx, q.y - wy) < 40);
          if (pl) { if (Math.hypot(pl.x - sv.x, pl.y - sv.y) < BASE.reach * 1.6) openPlot(pl); else { baseMsg = { s: 'Walk over to the ' + plotName(pl.k) + ' first', t: 2 }; } }
        }
        if (inp.wasPressed('defendArea') && baseNear) openPlot(baseNear);
        const k = Math.min(1, dt * 5);
        cam.x += (sv.x - vw / 2 - cam.x) * k; cam.y += (sv.y - (vh - BAR / z) / 2 - cam.y) * k;
        cam.x = Math.max(-40, Math.min(m.w - vw + 40, cam.x)); cam.y = Math.max(-40, Math.min(m.h - vh + BAR / z + 40, cam.y));
      }
      // in the world: a plot for each building (or the building, once raised), the Skill Hall and the War Table
      function drawBaseWorld(g) {
        for (const pl of basePlots) {
          const near = baseNear === pl, lv = CF.HOMEBASE[pl.k] ? camp.base[pl.k] || 0 : 1;
          g.fillStyle = 'rgba(120,90,50,.35)'; g.beginPath(); g.ellipse(pl.x, pl.y + 10, 40, 22, 0, 0, 6.283); g.fill();
          if (near) { const p = 0.5 + 0.5 * Math.sin(menuT * 5); g.strokeStyle = 'rgba(232,194,106,' + (0.5 + 0.5 * p) + ')'; g.lineWidth = 3; g.beginPath(); g.ellipse(pl.x, pl.y + 10, 46 + p * 4, 26 + p * 2, 0, 0, 6.283); g.stroke(); }
          if (pl.k === 'skills') drawSkillHall(g, pl.x, pl.y);
          else if (pl.k === 'war') drawWarTable(g, pl.x, pl.y);
          else if (!lv) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.setLineDash([5, 5]); g.lineWidth = 2; g.strokeRect(pl.x - 24, pl.y - 20, 48, 40); g.setLineDash([]); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(pl.x - 2, pl.y - 9, 4, 18); g.fillRect(pl.x - 9, pl.y - 2, 18, 4); }
          else { drawBaseBuilding(g, pl.k, pl.x, pl.y, 1.35); for (let i = 0; i < lv; i++) { g.save(); g.translate(pl.x - (lv - 1) * 7 + i * 14, pl.y + 34); g.rotate(Math.PI / 4); g.fillStyle = GOLD; g.fillRect(-4, -4, 8, 8); g.strokeStyle = '#6b4a14'; g.lineWidth = 1; g.strokeRect(-4, -4, 8, 8); g.restore(); } }
          // a name board
          g.font = FONT(11, 900); const nm = plotName(pl.k), tw = g.measureText(nm).width + 12;
          g.fillStyle = 'rgba(40,28,10,.75)'; rrect(g, pl.x - tw / 2, pl.y + 42, tw, 16, 4); g.fill();
          text(g, nm, pl.x, pl.y + 50, FONT(11, 900), near ? GOLD : '#fff3d0', 'center');
          // (K4-Q) a gold arrow badge: you have the Crowns for the next level
          const cost = CF.HOMEBASE[pl.k] ? CF.campCost(camp, pl.k) : null;
          if (cost != null && camp.crowns >= cost) {
            const ax = pl.x + 30, ay = pl.y - 26 + Math.sin(menuT * 4 + pl.x) * 2; // a badge on the plot's corner, like the Skill Hall's
            g.fillStyle = GOLD; g.strokeStyle = '#6b4a14'; g.lineWidth = 1.5; g.beginPath(); g.arc(ax, ay, 9, 0, 6.283); g.fill(); g.stroke();
            g.fillStyle = '#2a1c08'; g.beginPath(); g.moveTo(ax, ay - 6); g.lineTo(ax + 5.5, ay); g.lineTo(ax + 2, ay); g.lineTo(ax + 2, ay + 5.5); g.lineTo(ax - 2, ay + 5.5); g.lineTo(ax - 2, ay); g.lineTo(ax - 5.5, ay); g.closePath(); g.fill();
          }
        }
      }
      function drawSkillHall(g, x, y) {
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - 30, y + 10, 64, 14);
        g.fillStyle = '#e8e0d0'; g.fillRect(x - 30, y + 6, 60, 8); g.fillRect(x - 26, y - 22, 52, 6);
        for (const c of [-22, -8, 6, 20]) { g.fillStyle = '#d8cfbd'; g.fillRect(x + c - 2, y - 16, 6, 22); }
        g.fillStyle = '#5a4a8a'; g.beginPath(); g.moveTo(x - 32, y - 22); g.lineTo(x, y - 40); g.lineTo(x + 32, y - 22); g.closePath(); g.fill();
        const p = 0.6 + 0.4 * Math.sin(menuT * 3); g.fillStyle = 'rgba(160,200,255,' + (0.35 * p) + ')'; g.beginPath(); g.arc(x, y - 4, 14, 0, 6.283); g.fill();
        g.fillStyle = '#f2e8c8'; g.fillRect(x - 7, y - 8, 14, 9); g.fillStyle = '#5a4a8a'; g.fillRect(x - 0.5, y - 8, 1, 9);
        if (camp.sp) { g.fillStyle = GOLD; g.beginPath(); g.arc(x + 26, y - 34, 9, 0, 6.283); g.fill(); text(g, String(camp.sp), x + 26, y - 34, FONT(11, 900), '#2a1c08', 'center'); }
      }
      function drawWarTable(g, x, y) {
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - 26, y + 12, 56, 10);
        g.fillStyle = '#7a5428'; g.fillRect(x - 28, y - 6, 56, 16); g.fillRect(x - 24, y + 10, 4, 10); g.fillRect(x + 20, y + 10, 4, 10);
        g.fillStyle = '#e9dcb8'; g.fillRect(x - 24, y - 10, 48, 14);
        g.strokeStyle = 'rgba(122,90,42,.7)'; g.lineWidth = 1; g.setLineDash([3, 2]); g.beginPath(); g.moveTo(x - 18, y); g.lineTo(x - 4, y - 6); g.lineTo(x + 14, y - 2); g.stroke(); g.setLineDash([]);
        for (const [fx, col] of [[-18, CF.PLAYERS[0].c], [14, '#c0392b']]) { g.fillStyle = '#3a2410'; g.fillRect(x + fx, y - 20, 1.5, 12); g.fillStyle = col; g.fillRect(x + fx + 1.5, y - 20, 8, 5); }
      }
      // on the screen: what is near you, your purse, and the panels
      function drawBaseHud(g) {
        mHits = [];
        glassPanel(g, 14, 12, 300, 50, 8);
        spaced(g, 'HEARTHVALE', 30, 30, TITLEF(16), '#fff6dc', 'left', 2); text(g, 'Your home base', 30, 50, FONT(11, 700), 'rgba(255,255,255,.6)');
        guideButton(g, 14, 70, 0, touchOn()); // (K5-C)
        glassPanel(g, W - 300, 12, 286, 50, 8);
        g.fillStyle = GOLD; g.beginPath(); g.arc(W - 278, 37, 9, 0, 6.283); g.fill();
        text(g, camp.crowns + ' Crowns', W - 262, 37, FONT(14, 900), '#fff');
        text(g, camp.sp + ' skill pt' + (camp.sp === 1 ? '' : 's'), W - 140, 37, FONT(14, 900), camp.sp ? GOLD : 'rgba(255,255,255,.5)');
        if (baseNear && !basePanel) {
          const k = baseNear.k, Hb = CF.HOMEBASE[k], lv = Hb ? camp.base[k] || 0 : 0, cost = Hb ? CF.campCost(camp, k) : null;
          const line = k === 'skills' ? kf(useK() + ' or [[place:click|{place}]]: learn skills') + (camp.sp ? ' (' + camp.sp + ' to spend)' : '') : k === 'war' ? kf(useK() + ' or [[place:click|{place}]]: to the kingdom map') : cost == null ? 'Built to the top: ' + Hb.info(lv) : (touchOn() ? 'Use' : kl('defendArea')) + kf(' or [[place:click|{place}]]: ') + (lv ? 'upgrade (' : 'build (') + cost + ' Crowns) for ' + Hb.info(lv + 1);
          if (W < 800) { // (K11-R: upright on a phone: the line wraps, and stays inside the picture)
            const ls = wrapTo(g, line, W - 72, FONT(17, 800)), h2 = 40 + ls.length * 22, y2 = H - h2 - 8;
            glassPanel(g, 12, y2, W - 24, h2, 8, 'rgba(232,194,106,.7)');
            text(g, plotName(k) + (Hb && lv ? '  \u00B7  level ' + lv : ''), W / 2, y2 + 18, FONT(16, 900), GOLD, 'center');
            ls.forEach((l, i) => text(g, l, W / 2, y2 + 42 + i * 22, FONT(17, 800), '#fff', 'center'));
          } else {
          g.font = FONT(14, 900); const tw = Math.max(260, g.measureText(line).width + 40);
          glassPanel(g, W / 2 - tw / 2, H - 112, tw, 52, 8, 'rgba(232,194,106,.7)');
          text(g, plotName(k) + (Hb && lv ? '  \u00B7  level ' + lv : ''), W / 2, H - 96, FONT(13, 900), GOLD, 'center');
          text(g, line, W / 2, H - 76, FONT(13, 800), '#fff', 'center');
          }
        }
        if (!basePanel) drawBonusList(g);
        if (basePanel && basePanel.kind === 'build') drawBuildPanel(g);
        else if (basePanel && basePanel.kind === 'skills') drawSkillPanel(g);
        if (baseMsg) { /* (K11-R: over a window, which used to hide it) */ g.font = FONT(13, 900); const bw2 = Math.max(320, g.measureText(baseMsg.s).width + 40); glassPanel(g, W / 2 - bw2 / 2, 74, bw2, 32, 6); text(g, baseMsg.s, W / 2, 90, FONT(13, 900), GOLD, 'center'); }
        if (!touchOn()) footer(g, basePanel ? [['Click', 'Choose'], ['Backspace', 'Close']] : [[kf('{up+left+down+right}'), 'Walk'], [kl('defendArea'), 'Use'], [kl('sprint'), 'Run'], KP.PAD && KP.PAD.state.used ? ['War Table', 'To the map'] : ['Backspace', 'To the map']]);
        if (guide) drawGuide(g); // (K5-C)
      }
      function drawBuildPanel(g) {
        const k = basePanel.k, Hb = CF.HOMEBASE[k], lv = camp.base[k] || 0, max = Hb.costs.length, cost = CF.campCost(camp, k);
        const bt = slim() ? 54 : 40, pw = Math.min(520, W - 16), ph = 150 + bt + max * 30, px = W / 2 - pw / 2, py = Math.max(70, H / 2 - ph / 2 - 16);
        g.fillStyle = 'rgba(6,10,6,.7)'; g.fillRect(0, 0, W, H);
        glassPanel(g, px, py, pw, ph, 10);
        drawBaseBuilding(g, k, px + 56, py + 60, 1.5);
        spaced(g, Hb.name.toUpperCase(), px + 108, py + 32, TITLEF(20), '#fff6dc', 'left', 2);
        text(g, camp.crowns + ' Crowns', px + pw - 24, py + 32, FONT(13, 900), camp.crowns >= (cost || 0) ? GOLD : '#ff8a7a', 'right');
        // (K4-O) what it does, in one plain line, and where it counts
        text(g, clip(g, Hb.what, pw - 132, FONT(13, 700)), px + 108, py + 58, FONT(13, 700), '#fff');
        text(g, 'Works in: ' + (Hb.where || 'Every campaign battle'), px + 108, py + 78, FONT(11, 800), 'rgba(156,199,255,.9)');
        // every level: what you get in total, and what it costs
        g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(px + 24, py + 100, pw - 48, 1);
        for (let L = 1; L <= max; L++) {
          const y = py + 122 + (L - 1) * 30, have = L <= lv, next = L === lv + 1;
          if (next) { rrect(g, px + 20, y - 14, pw - 40, 28, 6); g.fillStyle = 'rgba(232,194,106,.12)'; g.fill(); }
          g.save(); g.translate(px + 38, y); g.rotate(Math.PI / 4); g.fillStyle = have ? GOLD : 'rgba(255,255,255,.18)'; g.fillRect(-5, -5, 10, 10); g.restore();
          text(g, 'Level ' + L, px + 56, y, FONT(13, 900), have ? GOLD : next ? '#fff' : 'rgba(255,255,255,.5)');
          text(g, Hb.info(L), px + 130, y, FONT(13, 800), have ? '#bff0a0' : next ? '#fff' : 'rgba(255,255,255,.5)');
          text(g, have ? 'Built' : Hb.costs[L - 1] + ' Crowns', px + pw - 28, y, FONT(12, 800), have ? '#bff0a0' : next ? GOLD : 'rgba(255,255,255,.4)', 'right');
        }
        goldButton(g, cost == null ? 'BUILT TO THE TOP' : (lv ? 'UPGRADE  ' : 'BUILD  ') + cost, px + 24, py + ph - bt - 18, 250, bt, () => {
          const r = CF.campBuy(camp, k); if (!r.ok) { baseMsg = { s: r.reason, t: 2 }; return; }
          saveCamp(); baseMsg = { s: Hb.name + (r.level > 1 ? ' upgraded: ' : ' built: ') + Hb.info(r.level), t: 2.6 };
          ctx.audio.tone({ freq: 660, type: 'triangle', dur: 0.12, vol: 0.08 }); ctx.audio.tone({ freq: 990, type: 'triangle', dur: 0.16, vol: 0.07, delay: 0.1 });
          if (CF.campBaseFull(camp)) ctx.achieve('manor');
        }, cost == null || camp.crowns < cost);
        if (cost != null && camp.crowns < cost) text(g, (cost - camp.crowns) + ' Crowns short', px + 280, py + ph - bt / 2 - 18, FONT(11, 800), '#ff8a7a');
        { const bx = px + pw - 140, by = py + ph - bt - 18, bw = 116, bh = bt; rrect(g, bx, by, bw, bh, 6); g.fillStyle = 'rgba(255,255,255,.08)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.stroke(); text(g, 'CLOSE', bx + bw / 2, by + bh / 2, FONT(13, 900), '#fff', 'center'); mHits.push({ x: bx, y: by, w: bw, h: bh, fn: () => { basePanel = null; }, sound: 420 }); }
      }
      // (K4-O) what your base and skills give you right now, always on show while you walk round
      function drawBonusList(g) {
        const list = CF.campBonuses(camp), w = 286, x = W - 300, y = 72, rows = Math.min(list.length, 9), h = 34 + Math.max(1, rows) * 18 + (list.length > 9 ? 16 : 0);
        glassPanel(g, x, y, w, h, 8);
        spaced(g, 'YOUR BONUSES', x + 14, y + 16, FONT(10, 900), GOLD, 'left', 2);
        if (!list.length) { text(g, kf('None yet. Walk to a plot and press ' + useK() + '.'), x + 14, y + 38, FONT(11, 700), 'rgba(255,255,255,.55)'); return; }
        list.slice(0, 9).forEach((b, i) => { const yy = y + 38 + i * 18; g.fillStyle = b.skill ? '#9cc7ff' : GOLD; g.fillRect(x + 14, yy - 3, 6, 6); text(g, clip(g, b.text, w - 44, FONT(11, 800)), x + 28, yy, FONT(11, 800), '#fff'); });
        if (list.length > 9) text(g, '+ ' + (list.length - 9) + ' more', x + 28, y + 38 + 9 * 18, FONT(10, 700), 'rgba(255,255,255,.5)');
      }
      // the skill tree: four branches, four steps each, learned from the bottom up
      function drawSkillPanel(g) {
        const tl = slim(), pw = tl ? W - 12 : 880, ph = tl ? SKILL_H - 12 : 452, px = W / 2 - pw / 2, py = tl ? slimTop(SKILL_H) + 6 : 66; // (K11-R: upright: taller, one thin column a branch, what a skill does in big letters under them)
        g.fillStyle = 'rgba(6,10,6,.82)'; g.fillRect(0, 0, W, H);
        glassPanel(g, px, py, pw, ph, 12);
        spaced(g, 'SKILL HALL', px + 24, py + 30, TITLEF(22), '#fff6dc', 'left', 3);
        if (tl) wrapTo(g, 'Learn from the bottom up. Points come from claiming regions and beating raids.', pw - 48, FONT(13, 700)).forEach((l, i) => text(g, l, px + 24, py + 58 + i * 17, FONT(13, 700), 'rgba(255,255,255,.6)'));
        else text(g, 'Learn from the bottom up. Points come from claiming regions and beating raids.', px + 210, py + 30, FONT(12, 700), 'rgba(255,255,255,.6)');
        text(g, camp.sp + ' point' + (camp.sp === 1 ? '' : 's'), px + pw - 24, py + 30, FONT(16, 900), camp.sp ? GOLD : 'rgba(255,255,255,.5)', 'right');
        const B = CF.SKILLS.branches, edge = tl ? 6 : 24, colW = (pw - edge * 2) / 4, top = py + (tl ? 122 : 74), step = tl ? 102 : 76;
        const pos = (n) => { const N = CF.SKILLS.nodes[n], bi = B.findIndex((b) => b.id === N.branch); return [px + edge + bi * colW + colW / 2, top + (4 - N.tier) * step + 24]; };
        const learn = (n) => { const N = CF.SKILLS.nodes[n], res = CF.learnSkill(camp, n); if (!res.ok) { baseMsg = { s: res.reason, t: 2 }; return; } saveCamp(); ctx.achieve('first-skill'); if (N.tier === 4) ctx.achieve('capstone'); baseMsg = { s: N.name + ' learned!', t: 2 }; ctx.audio.tone({ freq: 784, type: 'triangle', dur: 0.12, vol: 0.08 }); ctx.audio.tone({ freq: 1175, type: 'triangle', dur: 0.2, vol: 0.07, delay: 0.1 }); };
        B.forEach((br, bi) => {
          const cx = px + edge + bi * colW + colW / 2;
          spaced(g, br.name.toUpperCase(), cx, top - 14, FONT(12, 900), br.col, 'center', 3);
          // the line up the branch, lit as far as you have learned
          const nodes = CF.SKILL_LIST.filter((n) => CF.SKILLS.nodes[n].branch === br.id).sort((a, b) => CF.SKILLS.nodes[a].tier - CF.SKILLS.nodes[b].tier);
          for (let i = 0; i < nodes.length - 1; i++) { const [x1, y1] = pos(nodes[i]), [x2, y2] = pos(nodes[i + 1]); g.strokeStyle = CF.hasSkill(camp, nodes[i + 1]) ? br.col : 'rgba(255,255,255,.15)'; g.lineWidth = 4; g.beginPath(); g.moveTo(x1, y1 - 26); g.lineTo(x2, y2 + (tl ? 50 : 26)); g.stroke(); }
          for (const n of nodes) {
            const N = CF.SKILLS.nodes[n], [x, y] = pos(n), has = CF.hasSkill(camp, n), ready = CF.skillReady(camp, n, false), hov = (tl ? basePanel.pick : basePanel.hover) === n, r = (N.tier === 4 ? 28 : 24) + (tl ? 4 : 0);
            if (ready) { const p = 0.5 + 0.5 * Math.sin(menuT * 4); g.strokeStyle = br.col; g.globalAlpha = 0.4 + 0.5 * p; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 5 + p * 2, 0, 6.283); g.stroke(); g.globalAlpha = 1; }
            g.save(); if (has) { g.shadowColor = br.col; g.shadowBlur = 16; }
            g.fillStyle = has ? br.col : 'rgba(30,38,30,.95)'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); g.restore();
            g.lineWidth = hov ? 3 : 2; g.strokeStyle = has ? '#fff' : ready ? br.col : 'rgba(255,255,255,.2)'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.stroke();
            drawSkillIcon(g, br.id, N.tier, x, y, has ? '#fff' : ready ? br.col : 'rgba(255,255,255,.3)');
            text(g, N.name, x, y + r + 12, FONT(11, 900), has ? '#fff' : ready ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.4)', 'center');
            mHits.push({ x: x - r, y: y - r, w: r * 2, h: r * 2, skill: n, fn: () => { if (tl) basePanel.pick = n; else learn(n); }, off: has && !tl, sound: 700 });
          }
        });
        // what the skill under the mouse does
        const hv = basePanel.hover && CF.SKILLS.nodes[basePanel.hover];
        g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(px + 20, py + ph - (tl ? 196 : 70), pw - 40, 1);
        if (tl) { // (K11-R: a finger can't point first: a tap picks a skill to read, the gold button learns it)
          const pk = CF.SKILLS.nodes[basePanel.pick] ? basePanel.pick : null, N = pk && CF.SKILLS.nodes[pk], has = pk && CF.hasSkill(camp, pk), y1 = py + ph - 172;
          if (N) { text(g, N.name + (has ? '  (learned)' : '  \u00B7  ' + N.cost + ' point' + (N.cost === 1 ? '' : 's')), px + 16, y1, FONT(16, 900), GOLD); wrapTo(g, N.info, pw - 32, FONT(14, 700)).slice(0, 2).forEach((l, i) => text(g, l, px + 16, y1 + 22 + i * 18, FONT(14, 700), '#fff')); }
          else text(g, 'Tap a skill to read what it does.', px + 16, y1 + 10, FONT(15, 700), 'rgba(255,255,255,.6)');
          goldButton(g, has ? 'LEARNED' : 'LEARN IT', px + 12, py + ph - 122, pw - 24, 52, () => learn(pk), !pk || has || !CF.skillReady(camp, pk, false));
          plainButton(g, 'CLOSE', px + pw - 12 - 170, py + ph - 62, 170, 52, () => { basePanel = null; });
          const off = !camp.skills.length || camp.crowns < CF.SKILLS.resetCost; g.save(); if (off) g.globalAlpha = 0.45;
          plainButton(g, 'Unlearn all (' + CF.SKILLS.resetCost + ')', px + 12, py + ph - 62, 190, 52, () => { const r2 = CF.resetSkills(camp); if (r2.ok) { saveCamp(); baseMsg = { s: 'Every point is back. Choose again!', t: 2.2 }; } });
          g.restore(); mHits[mHits.length - 1].off = off; return;
        }
        if (hv) { text(g, hv.name + (CF.hasSkill(camp, basePanel.hover) ? '  (learned)' : '  \u00B7  ' + hv.cost + ' point' + (hv.cost === 1 ? '' : 's')), px + 24, py + ph - 50, FONT(14, 900), GOLD); text(g, hv.info, px + 24, py + ph - 28, FONT(13, 700), '#fff'); }
        else text(g, kf('Point at a skill to read it; [[place:click|press {place}]] to learn it.'), px + 24, py + ph - 40, FONT(13, 700), 'rgba(255,255,255,.5)');
        { const bx = px + pw - 140, by = py + ph - 58, bw = 116, bh = 36; rrect(g, bx, by, bw, bh, 6); g.fillStyle = 'rgba(255,255,255,.08)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.stroke(); text(g, 'CLOSE', bx + bw / 2, by + bh / 2, FONT(13, 900), '#fff', 'center'); mHits.push({ x: bx, y: by, w: bw, h: bh, fn: () => { basePanel = null; }, sound: 420 }); }
        { const bx = px + pw - 300, by = py + ph - 58, bw = 150, bh = 36, off = !camp.skills.length || camp.crowns < CF.SKILLS.resetCost; rrect(g, bx, by, bw, bh, 6); g.fillStyle = off ? 'rgba(255,255,255,.04)' : 'rgba(229,72,77,.18)'; g.fill(); g.strokeStyle = off ? 'rgba(255,255,255,.15)' : 'rgba(229,72,77,.6)'; g.lineWidth = 1; g.stroke(); text(g, 'Unlearn all (' + CF.SKILLS.resetCost + ')', bx + bw / 2, by + bh / 2, FONT(12, 900), off ? 'rgba(255,255,255,.35)' : '#ffd0d0', 'center'); mHits.push({ x: bx, y: by, w: bw, h: bh, off, fn: () => { const r2 = CF.resetSkills(camp); if (r2.ok) { saveCamp(); baseMsg = { s: 'Every point is back. Choose again!', t: 2.2 }; } }, sound: 300 }); }
      }
      // a little picture on each skill: coin, sword, boot or shield, with one to four marks for its step
      function drawSkillIcon(g, br, tier, x, y, col) {
        g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 2;
        if (br === 'e') { g.beginPath(); g.arc(x, y - 3, 8, 0, 6.283); g.stroke(); g.fillRect(x - 1, y - 8, 2, 10); }
        else if (br === 'a') { g.beginPath(); g.moveTo(x - 6, y + 4); g.lineTo(x + 6, y - 9); g.stroke(); g.fillRect(x - 8, y + 1, 7, 2); }
        else if (br === 's') { g.fillRect(x - 6, y - 9, 5, 10); g.fillRect(x - 6, y - 1, 12, 4); }
        else { g.beginPath(); g.moveTo(x - 7, y - 9); g.lineTo(x + 7, y - 9); g.lineTo(x + 7, y - 2); g.quadraticCurveTo(x, y + 6, x, y + 6); g.quadraticCurveTo(x - 7, y + 2, x - 7, y - 2); g.closePath(); g.stroke(); }
        for (let i = 0; i < tier; i++) g.fillRect(x - (tier - 1) * 3.5 + i * 7 - 1.5, y + 9, 3, 3);
      }
      function drawBaseBuilding(g, k, x, y, s) {
        g.save(); g.translate(x, y); g.scale(s || 1, s || 1);
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-18, 4, 40, 16);
        if (k === 'treasury') { g.fillStyle = '#d8c8a0'; g.fillRect(-20, -12, 40, 28); g.fillStyle = '#8a3a2a'; g.beginPath(); g.moveTo(-24, -12); g.lineTo(0, -28); g.lineTo(24, -12); g.closePath(); g.fill(); g.fillStyle = GOLD; g.beginPath(); g.arc(0, 2, 7, 0, 6.283); g.fill(); g.fillStyle = '#7a5418'; g.fillRect(-1, -3, 2, 10); }
        else if (k === 'drill') { g.strokeStyle = '#7a5428'; g.lineWidth = 2; g.strokeRect(-22, -16, 44, 32); for (const px of [-12, 0, 12]) { g.fillStyle = '#e8b48a'; g.beginPath(); g.arc(px, -4, 3.5, 0, 6.283); g.fill(); g.fillStyle = CF.PLAYERS[0].c; g.fillRect(px - 3, 0, 6, 8); g.fillStyle = '#ccc'; g.fillRect(px + 4, -8, 1.5, 14); } }
        else if (k === 'masons') { for (const [ox, oy, w2] of [[-20, 4, 18], [0, 4, 18], [-10, -8, 18], [-20, -20, 12]]) { g.fillStyle = '#a8a094'; g.fillRect(ox, oy, w2, 11); g.strokeStyle = '#6a6458'; g.lineWidth = 1; g.strokeRect(ox, oy, w2, 11); } g.fillStyle = '#6a4428'; g.fillRect(12, -20, 3, 22); g.fillStyle = '#888'; g.fillRect(8, -22, 11, 5); }
        else if (k === 'guild') { g.fillStyle = '#c9b98f'; g.fillRect(-10, -20, 20, 36); g.fillStyle = '#5a4a8a'; g.beginPath(); g.moveTo(-14, -20); g.lineTo(0, -34); g.lineTo(14, -20); g.closePath(); g.fill(); g.fillStyle = '#3a2a1a'; g.fillRect(-4, 4, 8, 12); g.strokeStyle = GOLD; g.lineWidth = 2; g.setLineDash([3, 2]); g.beginPath(); g.arc(0, -8, 6, 0, 6.283); g.stroke(); g.setLineDash([]); }
        else if (k === 'market') { g.fillStyle = '#8a5a32'; g.fillRect(-22, -4, 44, 18); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#f2e8d0' : '#c0392b'; g.fillRect(-24 + i * 8, -16, 8, 12); } g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(-10, 4, 3, 0, 6.283); g.arc(0, 4, 3, 0, 6.283); g.fill(); g.fillStyle = '#7fd15a'; g.beginPath(); g.arc(10, 4, 3, 0, 6.283); g.fill(); }
        else if (k === 'watch') { g.fillStyle = '#9a8a6a'; g.fillRect(-7, -30, 14, 46); g.fillStyle = '#6b5a3a'; g.fillRect(-11, -34, 22, 6); g.fillStyle = '#3a2a1a'; g.fillRect(-3, -26, 6, 6); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(0, -40, 3, 0, 6.283); g.fill(); }
        else if (k === 'garrison') { g.fillStyle = '#b89a6a'; g.fillRect(-20, -10, 40, 24); g.fillStyle = '#5a6a7a'; g.beginPath(); g.moveTo(-23, -10); g.lineTo(0, -22); g.lineTo(23, -10); g.closePath(); g.fill(); g.strokeStyle = '#6b4426'; g.lineWidth = 2; g.beginPath(); g.arc(0, 2, 8, -1.2, 1.2); g.stroke(); g.strokeStyle = '#ddd'; g.lineWidth = 1; g.beginPath(); g.moveTo(3, -5); g.lineTo(3, 9); g.stroke(); }
        else if (k === 'tax') { g.fillStyle = '#d8c8a0'; g.fillRect(-16, -8, 32, 24); g.fillStyle = '#4a6a3a'; g.beginPath(); g.moveTo(-20, -8); g.lineTo(0, -22); g.lineTo(20, -8); g.closePath(); g.fill(); g.fillStyle = '#f2ead0'; g.fillRect(-7, -2, 14, 12); g.strokeStyle = '#8a6a3a'; g.lineWidth = 1; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-5, 1 + i * 3); g.lineTo(5, 1 + i * 3); g.stroke(); } }
        // (K5-B) the four new ones: a drafting table, a planners' office, a stable and the land registry
        else if (k === 'drafting') { g.fillStyle = '#7a5428'; g.fillRect(-20, -4, 40, 6); g.fillRect(-17, 2, 3, 14); g.fillRect(14, 2, 3, 14); g.fillStyle = '#e9dcb8'; g.fillRect(-18, -14, 36, 11); g.strokeStyle = '#3d6fb0'; g.lineWidth = 1.5; g.beginPath(); g.arc(-4, -8, 4, 0, 6.283); g.moveTo(4, -12); g.lineTo(14, -5); g.stroke(); g.strokeStyle = '#888'; g.lineWidth = 2; g.beginPath(); g.moveTo(8, -22); g.lineTo(4, -12); g.moveTo(8, -22); g.lineTo(13, -12); g.stroke(); }
        else if (k === 'planners') { g.fillStyle = '#c9b98f'; g.fillRect(-18, -10, 36, 26); g.fillStyle = '#4a5a7a'; g.beginPath(); g.moveTo(-22, -10); g.lineTo(0, -26); g.lineTo(22, -10); g.closePath(); g.fill(); g.fillStyle = '#2f5d9c'; g.fillRect(-11, -4, 22, 14); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(-11 + i * 5.5, -4); g.lineTo(-11 + i * 5.5, 10); g.stroke(); } g.beginPath(); g.moveTo(-11, 3); g.lineTo(11, 3); g.stroke(); }
        else if (k === 'stables') { g.fillStyle = '#9a6a3a'; g.fillRect(-22, -8, 44, 24); g.fillStyle = '#6b4426'; g.beginPath(); g.moveTo(-25, -8); g.lineTo(0, -22); g.lineTo(25, -8); g.closePath(); g.fill(); g.fillStyle = '#3a2410'; g.fillRect(-14, 0, 12, 16); g.fillRect(4, 0, 12, 16); g.fillStyle = '#8a5a32'; g.fillRect(-12, -4, 7, 9); g.fillRect(-9, -8, 5, 5); g.fillStyle = '#2a1a0a'; g.fillRect(-12, -8, 2, 6); g.strokeStyle = '#e8c26a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(8, 6); g.lineTo(13, 6); g.stroke(); }
        else if (k === 'registry') { g.fillStyle = '#d8c8a0'; g.fillRect(-18, -12, 36, 28); g.fillStyle = '#7a2e2e'; g.beginPath(); g.moveTo(-22, -12); g.lineTo(0, -26); g.lineTo(22, -12); g.closePath(); g.fill(); g.fillStyle = '#f2ead0'; g.fillRect(-10, -4, 20, 14); g.fillStyle = '#c9b98f'; g.fillRect(-12, -5, 3, 16); g.fillRect(9, -5, 3, 16); g.fillStyle = '#c0392b'; g.beginPath(); g.arc(4, 6, 3.5, 0, 6.283); g.fill(); g.fillStyle = CF.PLAYERS[0].c; g.fillRect(-6, -1, 7, 2); g.fillRect(-6, 3, 5, 2); }
        else if (k === 'builders') { g.fillStyle = '#a8743e'; g.fillRect(-16, -8, 32, 24); g.fillStyle = '#6b4426'; g.beginPath(); g.moveTo(-20, -8); g.lineTo(0, -24); g.lineTo(20, -8); g.closePath(); g.fill(); g.strokeStyle = '#ddd'; g.lineWidth = 3; g.beginPath(); g.moveTo(-6, 10); g.lineTo(6, -2); g.stroke(); g.fillStyle = '#666'; g.fillRect(3, -6, 8, 5); }
        g.restore();
      }
      function drawSetup(g) {
        backdrop(g, false);
        const surv = optMode === 'survival';
        const tl = slim(), oy = tl ? slimTop(SETUP_H) : 0; // (K11-R: upright: cards two by two, one option a row, a wide START)
        // header
        if (tl) { slimHead(g, surv ? 'SURVIVAL' : 'BATTLE', oy, () => { menuPage = 'title'; }); text(g, surv ? 'Pick how big the Raider waves are' : 'Pick how good the bots are', 14, oy + 88, FONT(14, 700), 'rgba(255,255,255,.65)'); }
        else {
        drawCrest(g, 46, 46, 0.5);
        spaced(g, 'CLAIMFIELD', 76, 30, FONT(11, 900), 'rgba(232,194,106,.75)', 'left', 4);
        spaced(g, surv ? 'SURVIVAL' : 'BATTLE', 76, 58, TITLEF(28), '#fff6dc', 'left', 3);
        text(g, surv ? 'Pick how big the Raider waves are' : 'Pick how good the bots are', 300, 52, FONT(13, 700), 'rgba(255,255,255,.6)');
        { const bx = W - 150, by = 26, bw = 124, bh = 34, on = inp.mouse.inside && inp.mouse.x >= bx && inp.mouse.y >= by && inp.mouse.x < bx + bw && inp.mouse.y < by + bh;
          rrect(g, bx, by, bw, bh, 6); g.fillStyle = on ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.07)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.stroke();
          text(g, '‹  BACK', bx + bw / 2, by + bh / 2, FONT(13, 900), '#fff', 'center');
          mHits.push({ x: bx, y: by, w: bw, h: bh, fn: () => { menuPage = 'title'; }, sound: 420 }); }
        }
        // difficulty cards
        for (const c of menuCards()) {
          const on = c.i === diffIdx, D = CF.DIFFICULTY[c.id], col = DCOL[c.id], y = c.y - (on ? 4 : 0);
          g.save(); if (on) { g.shadowColor = col; g.shadowBlur = 22; }
          rrect(g, c.x, y, c.w, c.h, 10); g.fillStyle = on ? 'rgba(24,32,24,.95)' : 'rgba(14,20,14,.82)'; g.fill(); g.restore();
          g.save(); rrect(g, c.x, y, c.w, c.h, 10); g.clip(); g.fillStyle = col; g.fillRect(c.x, y, c.w, 5);
          const sh = g.createLinearGradient(0, y, 0, y + 60); sh.addColorStop(0, on ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.03)'); sh.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(c.x, y, c.w, 60); g.restore();
          g.lineWidth = on ? 2 : 1; g.strokeStyle = on ? col : 'rgba(255,255,255,.14)'; rrect(g, c.x + 0.5, y + 0.5, c.w - 1, c.h - 1, 10); g.stroke();
          text(g, String(c.i + 1), c.x + c.w - 16, y + 22, FONT(11, 900), 'rgba(255,255,255,.3)', 'center');
          spaced(g, D.name.toUpperCase(), c.x + 18, y + 30, TITLEF(19), on ? '#fff' : 'rgba(255,255,255,.85)', 'left', 2);
          // how hard: four pips
          for (let p = 0; p < 4; p++) { g.save(); g.translate(c.x + 24 + p * 14, y + 52); g.rotate(Math.PI / 4); g.fillStyle = p <= c.i ? col : 'rgba(255,255,255,.15)'; g.fillRect(-4, -4, 8, 8); g.restore(); }
          const words = (surv ? 'Raider waves ×' + CF.SURVIVAL.waves[c.id] + ' as big. ' + (c.id === 'easy' ? 'A gentle start.' : c.id === 'impossible' ? 'Huge waves, fast.' : '') : DIFF_INFO[c.id]).split(' ');
          let line = '', ly = y + 78; g.font = FONT(12, 600);
          for (const wd of words) { const tryL = line ? line + ' ' + wd : wd; if (g.measureText(tryL).width > c.w - 30) { text(g, line, c.x + 18, ly, FONT(12, 600), 'rgba(255,255,255,.7)'); ly += 16; line = wd; } else line = tryL; }
          if (line) text(g, line, c.x + 18, ly, FONT(12, 600), 'rgba(255,255,255,.7)');
          const wn = wins[c.id] || 0, bw = bestWave[c.id] || 0, rec = surv ? (bw ? 'Best: wave ' + bw : 'No survival yet') : (wn ? 'Won ' + wn + (wn === 1 ? ' time' : ' times') : 'Not won yet');
          g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(c.x + 14, y + c.h - 30, c.w - 28, 1);
          text(g, rec, c.x + 18, y + c.h - 15, FONT(11, 800), (surv ? bw : wn) ? GOLD : 'rgba(255,255,255,.35)');
        }
        // the options panel with tabs
        const px = tl ? 12 : 40, py = tl ? oy + 438 : 272, pw = tl ? W - 24 : W - 80, ph = tl ? 392 : 182, th = tl ? 52 : 40;
        glassPanel(g, px, py, pw, ph, 10);
        const tabs = [['match', 'MATCH'], ['rules', 'RULES'], ['advanced', 'ADVANCED']];
        let tx = px + (tl ? 6 : 20);
        for (const [id, label] of tabs) {
          g.font = FONT(13, 900); const w = g.measureText(label).width + 6 * label.length * 0 + 34, on = setupTab === id;
          spaced(g, label, tx + 10, py + th / 2 + 2, FONT(13, 900), on ? '#fff' : 'rgba(255,255,255,.45)', 'left', 2);
          g.save(); g.letterSpacing = '2px'; g.font = FONT(13, 900); const tw = g.measureText(label).width; g.restore();
          if (on) { g.fillStyle = GOLD; g.fillRect(tx + 10, py + th - 6, tw, 2); }
          mHits.push({ x: tx, y: py + (tl ? 0 : 6), w: tw + (tl ? 36 : 20), h: tl ? th : 32, fn: () => { setupTab = id; }, sound: 520 });
          tx += tw + 40; void w;
        }
        g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(px + 16, py + th, pw - 32, 1);
        const rows = optRows(), colW = tl ? pw - 16 : (pw - 60) / 2;
        rows.forEach((r, i) => {
          const cx = tl ? px + 8 : px + 20 + (i % 2) * (colW + 20), cy = tl ? py + th + 6 + i * 49 : py + 48 + Math.floor(i / 2) * 34, rw = colW, rh = tl ? 45 : 28, hov = hoverRow === r.k && !r.off;
          rrect(g, cx, cy, rw, rh, 6); g.fillStyle = hov ? 'rgba(232,194,106,.12)' : 'rgba(255,255,255,.04)'; g.fill();
          text(g, r.label, cx + 14, cy + rh / 2, FONT(13, 800), r.off ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.85)');
          if (r.off) { text(g, r.off, cx + rw - 14, cy + rh / 2, FONT(12, 700), 'rgba(255,255,255,.3)', 'right'); mHits.push({ x: cx, y: cy, w: rw, h: rh, row: r.k, off: true }); return; }
          // ‹ value › : the arrows step back and forward, a click on the row steps forward
          const ax = cx + rw - 190;
          text(g, '‹', ax + 10, cy + rh / 2 - 1, FONT(20, 900), hov ? GOLD : 'rgba(255,255,255,.5)', 'center');
          text(g, r.value, ax + 95, cy + rh / 2, FONT(13, 900), '#fff', 'center');
          text(g, '›', ax + 180, cy + rh / 2 - 1, FONT(20, 900), hov ? GOLD : 'rgba(255,255,255,.5)', 'center');
          mHits.push({ x: ax - (tl ? 24 : 4), y: cy, w: tl ? 66 : 30, h: rh, fn: () => r.step(-1), row: r.k });
          mHits.push({ x: cx, y: cy, w: rw, h: rh, fn: () => r.step(1), row: r.k });
        });
        // what the option under the mouse does
        const hr = rows.find((r) => r.k === hoverRow);
        if (tl) wrapTo(g, hr ? hr.help : 'Tap an option to change it (\u2039 goes back). Your choices are remembered.', pw - 24, FONT(12, 700)).slice(0, 2).forEach((l, i) => text(g, l, px + 12, py + ph - 26 + i * 15, FONT(12, 700), hr ? 'rgba(232,194,106,.9)' : 'rgba(255,255,255,.5)'));
        else text(g, hr ? hr.help : kf('[[place:Click|Press {place} on]] an option (or its arrows) to change it. Your choices are remembered.'), px + 20, py + ph - 13, FONT(12, 700), hr ? 'rgba(232,194,106,.9)' : 'rgba(255,255,255,.4)');
        // the summary and the big start button
        const sum = surv ? 'Survival · ' + CF.SIZES[optSize].name + ' map · Raider waves ×' + CF.SURVIVAL.waves[CF.DIFFICULTY_LIST[diffIdx]] + ' · you unlock a unit every ' + CF.SURVIVAL.unlocks.every + ' waves'
          : 'Battle · you and ' + opts.enemies + (opts.enemies === 1 ? ' bot' : ' bots') + ' · ' + CF.SIZES[optSize].name + ' map · ' + (optMin === 'endless' ? 'no time limit' : optMin + ' minutes');
        if (tl) wrapTo(g, CF.DIFFICULTY[CF.DIFFICULTY_LIST[diffIdx]].name + ' · ' + sum, W - 32, FONT(13, 800)).slice(0, 2).forEach((l, i) => text(g, l, W / 2, py + ph + 16 + i * 17, FONT(13, 800), 'rgba(255,255,255,.85)', 'center'));
        else text(g, CF.DIFFICULTY[CF.DIFFICULTY_LIST[diffIdx]].name + ' · ' + sum, px + 4, 482, FONT(13, 800), 'rgba(255,255,255,.85)');
        { const bx = tl ? 12 : W - 230, by = tl ? py + ph + 44 : 462, bw = tl ? W - 24 : 190, bh = tl ? 56 : 40, on = inp.mouse.inside && inp.mouse.x >= bx && inp.mouse.y >= by && inp.mouse.x < bx + bw && inp.mouse.y < by + bh, pulse = 0.5 + 0.5 * Math.sin(menuT * 3);
          g.save(); g.shadowColor = 'rgba(232,194,106,' + (0.35 + 0.35 * pulse) + ')'; g.shadowBlur = on ? 26 : 14 + 8 * pulse;
          const gr = g.createLinearGradient(0, by, 0, by + bh); gr.addColorStop(0, on ? '#ffe7a6' : '#f6d98a'); gr.addColorStop(1, on ? '#d9a948' : GOLD2);
          rrect(g, bx, by, bw, bh, 8); g.fillStyle = gr; g.fill(); g.restore();
          rrect(g, bx + 0.5, by + 0.5, bw - 1, bh - 1, 8); g.strokeStyle = '#6b4a14'; g.lineWidth = 1; g.stroke();
          spaced(g, 'START  ▸', bx + bw / 2, by + bh / 2 + 1, TITLEF(19), '#2a1c08', 'center', 3);
          mHits.push({ x: bx, y: by, w: bw, h: bh, fn: () => startMatch(diffIdx), sound: 780 }); }
        if (!tl) footer(g, [['← →', 'Difficulty'], ['1-4', 'Quick start'], ['Enter', 'Start'], ['Backspace', 'Back']]);
      }

      // step: +1 = in, -1 = out (one wheel notch). The view glides there in update().
      // (K3-U) How far you can zoom out grows with your land: far enough to see all of it (and a margin), never past the
      // whole map or ZFAR. Your land's box is worked out once a second.
      let landBox = null, landBoxT = -1;
      function zMin() {
        if (!m || !me) return ZMIN;
        if (m.t - landBoxT > 1 || m.t < landBoxT) {
          landBoxT = m.t; let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
          for (let i = 0; i < m.own.length; i++) if (m.own[i] === me.id) { const cx = i % m.GW, cy = (i / m.GW) | 0; if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy; }
          landBox = x1 < 0 ? null : { w: (x1 - x0 + 1) * m.cell, h: (y1 - y0 + 1) * m.cell };
        }
        if (!landBox) return ZMIN;
        const fit = Math.min(W / (landBox.w + 520), (H - BAR) / (landBox.h + 380)), mapFit = Math.min(W / m.w, (H - BAR) / m.h);
        return Math.min(ZMIN, Math.max(fit, mapFit * 0.9, ZFAR));
      }
      function setZoom(step, sx, sy) {
        zT = Math.max(zMin(), Math.min(ZMAX, zT * Math.pow(ZSTEP, step)));
        zAt = [sx, sy]; zoomShow = 1.2;
      }
      function glideZoom(dt) {
        if (Math.abs(zT - z) < 0.0005) { if (z !== zT) { z = zT; vw = W / z; vh = H / z; } return; }
        const [sx, sy] = zAt, [wx, wy] = toWorld(sx, sy);
        z += (zT - z) * Math.min(1, dt * 14);
        if (Math.abs(zT - z) < 0.0005) z = zT;
        vw = W / z; vh = H / z;
        cam.x = wx - sx / z; cam.y = wy - sy / z; // the spot under the mouse stays put
        if (z === zT) ctx.save.set('zoom', Math.round(z * 1000) / 1000);
      }
      // (K4-Q) small helpers that run every frame of a match: how much land your loop is worth, "one minute left",
      // a tick for each of the last ten seconds, and a line when the lead changes hands.
      const qol = { m: null };
      function qolTick(dt) {
        if (qol.m !== m) Object.assign(qol, { m, gain: 0, gainT: 0, minute: false, tick: 11, lead: 0, cand: 0, candT: 0, leadT: 0 });
        if (baseMode) return;
        if (me.sv.rope.length >= 3 && !me.out) { if ((qol.gainT -= dt) <= 0) { qol.gainT = 0.25; qol.gain = CF.loopGain(m, me, homePt); } } else { qol.gain = 0; qol.gainT = 0; }
        if (m.over || me.out || m.mode === 'survival') return;
        const top = CF.ranking(m)[0], lord = m.players[top - 1];
        if (!m.endless && !qol.minute && m.timeLeft <= 60) {
          qol.minute = true;
          const line = top === me.id ? 'One minute left! You are in the lead: hold on.' : 'One minute left! ' + lord.name + ' is in the lead. Land and buildings decide it.';
          msg(line, top === me.id ? '#2e7d32' : '#c0392b'); ctx.say(line, { speaker: 'Herald' });
        }
        if (!m.endless && m.timeLeft <= 10) { const s = Math.ceil(m.timeLeft); if (s > 0 && s < qol.tick) { qol.tick = s; ctx.audio.tone({ freq: s <= 3 ? 880 : 660, type: 'square', dur: 0.06, vol: 0.05, filter: 2400 }); } }
        if ((qol.leadT -= dt) <= 0) {
          qol.leadT = 1;
          if (top !== qol.cand) { qol.cand = top; qol.candT = m.t; }
          if (m.t < CF.LEAD_QUIET || !qol.lead) qol.lead = top; // the first moments mean nothing
          else if (top !== qol.lead && m.t - qol.candT >= CF.LEAD_HOLD) {
            qol.lead = top;
            if (top === me.id) { msg('You took the lead!', '#2e7d32'); sfx('lead', 5, () => { ctx.audio.tone({ freq: 659, type: 'triangle', dur: 0.1, vol: 0.07 }); ctx.audio.tone({ freq: 880, type: 'triangle', dur: 0.16, vol: 0.07, delay: 0.1 }); }); }
            else msg(lord.name + ' took the lead', '#7a3fb0');
          }
        }
      }
      function tryBuy(type) {
        if (inp.isDown('multi')) { // (K4-Q) hold Shift: up to five at once
          const r5 = CF.buyMany(m, me, type, 5), nm = CF.UNITS[type].name;
          if (r5.ok) { msg('Bought ' + r5.n + ' ' + nm + (r5.n === 1 ? '' : 's') + (r5.n < 5 && r5.reason ? ' (' + r5.reason.toLowerCase() + ')' : ''), '#2e7d32'); sfx('buy', 0.05, () => ctx.audio.tone({ freq: 520, type: 'triangle', dur: 0.08, vol: 0.08 })); }
          else { msg(r5.reason, '#c0392b'); sfx('err', 0.4, () => ctx.audio.play('error', { caption: false })); }
          return;
        }
        const r = CF.buy(m, me, type);
        if (r.ok) sfx('buy', 0.05, () => ctx.audio.tone({ freq: 520, type: 'triangle', dur: 0.08, vol: 0.08 }));
        else { msg(r.reason, '#c0392b'); sfx('err', 0.4, () => ctx.audio.play('error', { caption: false })); }
      }
      // (K5-Y) Survival: send the next wave now
      function skipWave() {
        const r = CF.skipWave(m);
        if (r.ok) { msg('Here comes wave ' + (m.wave + 1) + '!', '#c0392b'); sfx('skip', 0.1, () => ctx.audio.tone({ freq: 440, type: 'triangle', dur: 0.1, vol: 0.08 })); }
        else { msg(r.reason, '#c0392b'); sfx('err', 0.4, () => ctx.audio.play('error', { caption: false })); }
      }
      // its button, w wide, beside the wave counter
      function waveButton(g, x, y, w, h) {
        const why = CF.skipWaveWhy(m), on = hover && hover.id === 'nextWave';
        if (m.raidGoal && m.wave >= m.raidGoal) return; // (the last wave: nothing to send for)
        rrect(g, x, y, w, h, Math.min(10, h / 2)); g.fillStyle = why ? (UIDARK ? 'rgba(20,24,32,.7)' : 'rgba(255,255,255,.6)') : on ? '#d9483b' : '#c0392b'; g.fill();
        g.lineWidth = 1; g.strokeStyle = why ? (UIDARK ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.14)') : 'rgba(255,255,255,.45)'; g.stroke();
        text(g, (m.wave ? 'Next wave' : 'First wave') + ' \u00BB', x + 10, y + h / 2, FONT(11, 900), why ? dim() : '#fff');
        g.font = FONT(10, 900); const ks = kl('nextWave', true); if (ks) text(g, ks, x + w - 9, y + h / 2, FONT(10, 900), why ? dim() : 'rgba(255,255,255,.7)', 'right');
        hits.push({ id: 'nextWave', x, y, w, h, fn: skipWave, tip: why ? 'Next wave: ' + why + '.' : kf('[[place:Click|Press {place}]] (or {nextWave}) to send the next wave now instead of waiting. It counts just the same.') });
      }
      // (K5-Y) a unit you have not unlocked yet: a padlock on its card and the wave that opens it
      function lockCard(g, x, y, w, h, ty) {
        if (!CF.unitLocked(m, me, ty)) return;
        rrect(g, x + 1, y + 1, w - 2, h - 2, 7); g.fillStyle = UIDARK ? 'rgba(10,13,18,.72)' : 'rgba(225,228,232,.86)'; g.fill();
        const cx = x + w / 2, cy = y + h / 2 - 4, col = UIDARK ? '#e8c26a' : '#8a6510';
        g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy - 3, 4.5, Math.PI, 0); g.stroke();
        g.fillStyle = col; rrect(g, cx - 7, cy - 3, 14, 10, 2); g.fill();
        text(g, 'Wave ' + CF.unlockAt(ty), cx, y + h - 8, FONT(9, 900), UIDARK ? '#f1f3f6' : '#444', 'center');
      }
      function startPlacing(type) {
        if (placing === type) { placing = null; wallA = null; zones = null; return; } // same key / card again = stop placing
        const cost = type === 'wall' ? CF.wallCost(CF.WALL.minLen, wallSize) : CF.BUILDINGS[type].cost;
        if (me.gold < cost) msg('Not enough gold yet: place it anyway and it will start when you can pay', '#8a6510');
        placing = type;
        wallA = null; zones = null;
      }
      function cycleWallSize() {
        wallSize = (wallSize + 1) % CF.WALL.sizes.length;
        ctx.save.set('wallSize', wallSize);
        msg(CF.WALL.sizes[wallSize].name + ' wall');
      }
      // Wall ends snap to the end of one of your walls nearby, so walls join up into long lines.
      function snapWall(wx, wy) {
        let best = null, bd = CF.WALL.snap / Math.min(1, z);
        for (const b of m.buildings) {
          if (!b.alive || b.type !== 'wall' || b.owner !== me.id) continue;
          for (const [x, y] of [[b.x1, b.y1], [b.x2, b.y2]]) { const d = Math.hypot(x - wx, y - wy); if (d < bd) { bd = d; best = [x, y]; } }
        }
        return best || [wx, wy];
      }
      // Where the wall would end: at the mouse, but never longer than the max.
      function wallEnd(wx, wy) {
        const [ex, ey] = snapWall(wx, wy);
        const dx = ex - wallA[0], dy = ey - wallA[1], L = Math.hypot(dx, dy);
        if (L <= CF.WALL.maxLen) return [ex, ey];
        const k = CF.WALL.maxLen - 0.01; // a hair under the max so rounding never makes it 'too long'
        return [wallA[0] + (dx / L) * k, wallA[1] + (dy / L) * k];
      }
      const myBuilders = () => CF.unitCount(m, me, 'builder');
      function afterPlaced() {
        sfx('build', 0.05, () => { ctx.audio.tone({ freq: 392, type: 'square', dur: 0.08, vol: 0.07, filter: 2000 }); ctx.audio.tone({ freq: 587, type: 'square', dur: 0.1, vol: 0.07, filter: 2000, delay: 0.07 }); });
        if (!myBuilders()) msg(kf('No builders to build it! Press {buyBuilder} to buy one.'), '#c0392b');
        zones = null;
      }
      function placeFail(reason) { msg(reason, '#c0392b'); sfx('err', 0.4, () => ctx.audio.play('error', { caption: false })); }

      // Red cells where you can't build right now (only inside your reach, since you can't build past it).
      function buildZones() {
        if (zones && zonesT > t) return zones;
        zonesT = t + 0.25;
        const S = 12, R = CF.reachOf(m, me), cx = me.sv.x, cy = me.sv.y, out = [];
        const sz = CF.WALL.sizes[wallSize];
        for (let y = cy - R; y <= cy + R; y += S) for (let x = cx - R; x <= cx + R; x += S) {
          const px = Math.floor(x / S) * S + S / 2, py = Math.floor(y / S) * S + S / 2;
          if (Math.hypot(px - cx, py - cy) > R) continue;
          let bad;
          if (placing === 'wall') {
            const o = CF.ownerAt(m, px, py);
            bad = o !== me.id || px < CF.bounds(m).x0 + 8 || py < CF.bounds(m).y0 + 8 || px > CF.bounds(m).x1 - 8 || py > CF.bounds(m).y1 - 8 ||
              m.buildings.some((b) => b.alive && b.type !== 'wall' && CF.distTo(b, px, py) < sz.thick / 2 + 3);
          } else {
            // off your land is plainly not buildable; only mark the spots ON your land that are blocked
            if (CF.ownerAt(m, px, py) !== me.id) continue;
            bad = !!CF.canBuild(m, me, placing, px, py, { noGold: true });
          }
          if (bad) out.push(px - S / 2, py - S / 2);
        }
        zones = out;
        return out;
      }
      function toggleStance() {
        const had = m.units.some((u) => u.owner === me.id && u.order);
        CF.clearOrders(m, me); // G is a whole-army order: everyone follows it again
        CF.setStance(m, me, me.stance === 'attack' ? 'defend' : 'attack');
        if (had) texts.push({ x: me.sv.x, y: me.sv.y - 40, s: 'orders cleared', c: '#555', t: 0 });
        const victim = me.target && m.players[me.target - 1];
        msg(me.stance === 'attack' ? (m.mode === 'survival' ? 'Army: ATTACK: hunt down the Raiders' + (victim ? ' (then ' + victim.name + ')' : '') + '!' : 'Army: ATTACK' + (victim ? ' ' + victim.name : '') + '!') : 'Army: defend our land', me.stance === 'attack' ? '#c0392b' : '#1f6fd1');
        sfx('stance', 0.1, () => ctx.audio.tone({ freq: me.stance === 'attack' ? 330 : 520, type: 'square', dur: 0.15, vol: 0.06, filter: 1400 }));
      }
      const toggleMinimap = () => KP.settings.set('gameplay.minimap', !gp().minimap);
      const toggleStandings = () => { showStandings = !showStandings; ctx.save.set('standings', showStandings); };

      /* (K4-Z) The HUD's size. HK is how many times bigger than normal the in-match HUD is drawn (0.7 to 1.15, from
         Settings > Gameplay > Claimfield > HUD size). The HUD is laid out for a screen of CW / HK by CH / HK and drawn HK
         times as big, so it keeps its place at the edges. Everything in "hits" is in that laid-out space: hudHit() takes
         the mouse (in canvas pixels) and converts it, and miniRect() answers in whichever space it is asked from. */
      let HK = 1, inHud = false;
      const DOCK_H = 66;
      // the Modern look's build and army bar: 5 build tiles, the unit tiles + builder, and the stance button
      const dockW = () => 10 + 5 * (48 + 4) + 14 + (CF.UNIT_LIST.length + 1) * (48 + 4) + 14 + 124 + 6;
      // at big sizes the bar and the minimap no longer fit side by side: the minimap (or the "Map" pill, w wide) goes above the bar
      const miniLift = (vW, w) => (UIDARK && 8 + dockW() * box.dock.w + 12 + (w || 128) + 8 > vW ? DOCK_H * box.dock.h + 12 : 0); // (K6-V: as stretched)
      function hudK() { const k = (Number(gp().cfHudScale) || 100) / 100 * (typeof KP !== 'undefined' && KP.touch && KP.touch.isTall && KP.touch.isTall() ? 1.5 : 1); return gp().claimfieldHud === 'classic' ? Math.min(1, k) : k; } // (K11-K: half again bigger upright on a phone) // (the Classic bar is built for the full width)
      // (K5-C) the tutorial: a goal box under your card; a new step is said out loud and flashes
      function tutTick() {
        if (!tut || m.over) return;
        CF.tutAdvance(m, me, tut);
        if (tut.shown !== tut.i) {
          tut.shown = tut.i; tut.flash = 1.2; const S = CF.CAMP_TUTORIAL[tut.i];
          if (tut.i > 0) ctx.audio.tone({ freq: 880, type: 'triangle', dur: 0.1, vol: 0.07 });
          ctx.say((tut.i ? 'Well done! ' : 'Welcome to your first battle! ') + 'Next: ' + S.goal.toLowerCase() + '. ' + keyWords(S.tip), { speaker: 'Herald' });
          if (tut.i === CF.CAMP_TUTORIAL.length - 1 && !camp.tut) { camp.tut = true; saveCamp(); }
        }
        if (tut.flash > 0) tut.flash -= 1 / 60;
      }
      function drawTutorial(g) {
        const L = CF.CAMP_TUTORIAL, S = L[tut.i], bw = 300, bx = 10, by = UIDARK ? 20 + 80 * box.card.h : 54;
        g.font = FONT(12, 600); const words = keyWords(S.tip).split(' '), lines = []; let line = '';
        for (const wd of words) { const t2 = line ? line + ' ' + wd : wd; if (line && g.measureText(t2).width > bw - 24) { lines.push(line); line = wd; } else line = t2; } if (line) lines.push(line);
        const bh = 62 + lines.length * 16;
        g.save(); if (tut.flash > 0) { g.shadowColor = '#e8c26a'; g.shadowBlur = 20 * tut.flash; }
        rrect(g, bx, by, bw, bh, 8); g.fillStyle = 'rgba(14,20,14,.88)'; g.fill(); g.restore();
        g.strokeStyle = 'rgba(232,194,106,.6)'; g.lineWidth = 1.5; rrect(g, bx + 0.5, by + 0.5, bw - 1, bh - 1, 8); g.stroke();
        spaced(g, 'TUTORIAL \u00B7 STEP ' + (tut.i + 1) + ' OF ' + L.length, bx + 12, by + 14, FONT(10, 900), 'rgba(232,194,106,.85)', 'left', 2);
        for (let i = 0; i < L.length; i++) { g.fillStyle = i < tut.i ? '#7fd15a' : i === tut.i ? '#e8c26a' : 'rgba(255,255,255,.2)'; g.fillRect(bx + 12 + i * 14, by + 24, 10, 4); }
        text(g, S.goal, bx + 12, by + 42, FONT(15, 900), '#fff');
        lines.forEach((l, i) => text(g, l, bx + 12, by + 62 + i * 16, FONT(12, 600), 'rgba(255,255,255,.82)'));
        const sx = bx + bw - 64, sy = by + 6; text(g, 'Skip \u2715', sx + 56, sy + 8, FONT(11, 800), 'rgba(255,255,255,.55)', 'right');
        hits.push({ x: sx, y: sy, w: 60, h: 18, tip: 'Stop the tutorial (you can play it again from the campaign guide)', fn: () => { tut = null; camp.tut = true; saveCamp(); msg('Tutorial skipped'); } });
      }
      function hudHit(x, y) { x /= HK; y /= HK; for (const h of hits) if (x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h) return h; return null; }
      function miniRect() {
        const vW = CW / HK, vH = CH / HK, w = 128, h = (w * m.h) / m.w;
        const r = { x: vW - w - 8, y: vH - h - 8 - miniLift(vW), w, h, sc: w / m.w };
        return inHud ? r : { x: r.x * HK, y: r.y * HK, w: r.w * HK, h: r.h * HK, sc: r.sc * HK }; // (asked from the game: in canvas pixels)
      }
      /* (K6-V) Stretchy panels (Modern look): your card (gold, land, lives), the standings and the Build / Army dock. Grab a side
         of one to make it wider or narrower (left or right side) or taller or shorter (top or bottom); grab a corner for both, as
         with a window. Each panel keeps its corner at the screen edge. Two quick clicks on a side put it back. Saved per player. */
      const fitBox = (w, h) => { const B = CF.HUDBOX, n = (x) => (Number.isFinite(x) ? Math.max(B.min, Math.min(B.max, x)) : 1); w = n(w); h = n(h); if (w > h * B.ratio) w = h * B.ratio; if (h > w * B.ratio) h = w * B.ratio; return { w, h }; };
      const cleanBox = (v) => Object.fromEntries(CF.HUDBOX.ids.map((k) => [k, fitBox(v && v[k] && +v[k].w, v && v[k] && +v[k].h)]));
      let box = cleanBox(ctx.save.get('hudBox', null)), boxRects = {}, grab = null, edgeHov = null, edgeClick = -9;
      // draw a panel stretched around its anchor (ax, ay); the hits it adds are stretched the same way
      function boxStart(g, id, ax, ay, x, y, w, h) { const s = box[id]; g.save(); g.translate(ax, ay); g.scale(s.w, s.h); g.translate(-ax, -ay); boxRects[id] = { x: ax + (x - ax) * s.w, y: ay + (y - ay) * s.h, w: w * s.w, h: h * s.h }; return { id, ax, ay, n: hits.length }; }
      function boxEnd(g, b) { g.restore(); const s = box[b.id]; for (let i = b.n; i < hits.length; i++) { const q = hits[i]; q.x = b.ax + (q.x - b.ax) * s.w; q.y = b.ay + (q.y - b.ay) * s.h; q.w *= s.w; q.h *= s.h; } }
      // which sides of which panel the mouse is on (in the HUD's own space), or null
      function edgeAt(mx, my) {
        const E = CF.HUDBOX.edge;
        for (const id of CF.HUDBOX.ids) {
          const r = boxRects[id]; if (!r || mx < r.x - E || mx > r.x + r.w + E || my < r.y - E || my > r.y + r.h + E) continue;
          const l = Math.abs(mx - r.x) < E, rt = !l && Math.abs(mx - r.x - r.w) < E, t = Math.abs(my - r.y) < E, b = !t && Math.abs(my - r.y - r.h) < E;
          if (l || rt || t || b) return { id, l, r: rt, t, b };
        }
        return null;
      }
      const edgeCursor = (e) => (!e ? '' : (e.l || e.r) && (e.t || e.b) ? ((e.l && e.t) || (e.r && e.b) ? 'nwse-resize' : 'nesw-resize') : e.l || e.r ? 'ew-resize' : 'ns-resize');
      function setCursor(c) { const cv = ctx.g && ctx.g.canvas; if (cv && cv.style.cursor !== c) cv.style.cursor = c; }
      // true while the mouse is busy with a panel's side (then that press does nothing else)
      function resizeTick(mo) {
        if (!UIDARK || hudHidden || m.over) { grab = edgeHov = null; setCursor(''); return false; }
        const mx = mo.x / HK, my = mo.y / HK;
        if (grab) {
          if (!inp.isDown('place')) { grab = null; ctx.save.set('hudBox', box); return true; }
          const r = grab.rect, s0 = grab.s0, dx = mx - grab.mx, dy = my - grab.my; // (rect: the panel as it was; grab.r is its right side)
          let w = s0.w, h = s0.h;
          if (grab.l) w = s0.w * (r.w - dx) / r.w; else if (grab.r) w = s0.w * (r.w + dx) / r.w;
          if (grab.t) h = s0.h * (r.h - dy) / r.h; else if (grab.b) h = s0.h * (r.h + dy) / r.h;
          const R = CF.HUDBOX.ratio, side = grab.l || grab.r, up = grab.t || grab.b; // (one side only: it stops at the limit and the other side stays put)
          if (side && !up) w = Math.max(h / R, Math.min(h * R, w)); else if (up && !side) h = Math.max(w / R, Math.min(w * R, h));
          box[grab.id] = fitBox(w, h); return true;
        }
        edgeHov = mo.inside ? edgeAt(mx, my) : null; setCursor(edgeCursor(edgeHov));
        if (edgeHov && inp.wasPressed('place')) {
          if (t - edgeClick < 0.35) { box[edgeHov.id] = { w: 1, h: 1 }; ctx.save.set('hudBox', box); edgeClick = -9; msg({ card: 'Your card', stand: 'Standings', dock: 'Build and Army bar' }[edgeHov.id] + ': normal size again'); return true; }
          edgeClick = t; grab = Object.assign({ mx, my, rect: { ...boxRects[edgeHov.id] }, s0: { ...box[edgeHov.id] } }, edgeHov); return true;
        }
        return false;
      }
      // a gold line along the side you can grab (or are dragging)
      function drawEdges(g) {
        const e = grab || edgeHov, r = e && boxRects[e.id]; if (!r) return;
        g.save(); g.fillStyle = '#f0b429'; g.globalAlpha = grab ? 0.95 : 0.7;
        if (e.l) g.fillRect(r.x - 1.5, r.y, 3, r.h); if (e.r) g.fillRect(r.x + r.w - 1.5, r.y, 3, r.h);
        if (e.t) g.fillRect(r.x, r.y - 1.5, r.w, 3); if (e.b) g.fillRect(r.x, r.y + r.h - 1.5, r.w, 3);
        g.restore();
      }

      function nearestOwn() {
        const GW = m.GW, c = m.cell;
        let best = null, bd = Infinity;
        for (let k = 0; k < m.own.length; k += 3) {
          if (m.own[k] !== me.id) continue;
          const x = (k % GW) * c + c / 2, y = Math.floor(k / GW) * c + c / 2, d = Math.hypot(x - me.sv.x, y - me.sv.y);
          if (d < bd) { bd = d; best = [x, y]; }
        }
        return best;
      }

      function handleInput(dt) {
        const mo = inp.mouse;
        if (resizeTick(mo)) { hover = null; CF.steer(m, me, inp.axis('left', 'right'), inp.axis('up', 'down')); CF.sprint(m, me, inp.isDown('sprint')); return; } // (K6-V)
        hover = mo.inside ? hudHit(mo.x, mo.y) : null;
        ['factory', 'barracks', 'tower'].forEach((ty, i) => { if (inp.wasPressed('build' + (i + 1))) startPlacing(ty); });
        if (inp.wasPressed('buildHouse')) startPlacing('house');
        // right-click a unit card: take one of that unit out of training (all its gold back)
        if (inp.wasPressed('walkMouse') && mo.inside) { const h = hudHit(mo.x, mo.y); if (h && h.cancel) h.cancel(); }
        if (inp.wasPressed('build4')) startPlacing('wall');
        if (inp.wasPressed('wallSize')) cycleWallSize();
        CF.UNIT_LIST.forEach((ty, i) => { if (inp.wasPressed('buy' + (i + 1))) tryBuy(ty); });
        if (inp.wasPressed('hideHud')) { hudHidden = !hudHidden; msg(hudHidden ? kf('HUD hidden · {hideHud} to show it') : 'HUD back'); }
        if (inp.wasPressed('buyBuilder')) tryBuy('builder');
        if (inp.wasPressed('nextWave') && m.mode === 'survival') skipWave();
        if (inp.wasPressed('stance')) toggleStance();
        if (inp.wasPressed('standings')) toggleStandings();
        if (inp.wasPressed('minimap')) toggleMinimap();
        if (inp.wasPressed('recenter')) { freeCam = false; lookAt = null; alertIdx = -1; }
        if (inp.wasPressed('alert')) {
          const list = alerts.filter((q) => m.t - q.t < 45);
          if (!list.length) msg('No attacks on your land lately');
          else {
            alertIdx = lookAt ? alertIdx + 1 : 0;
            if (alertIdx >= list.length) { freeCam = false; lookAt = null; alertIdx = -1; msg('Back to you'); }
            else { const a = list[alertIdx]; freeCam = true; lookAt = { x: a.x, y: a.y, t: 0 }; alertArrow = null; msg('Attack ' + (alertIdx + 1) + ' of ' + list.length + ': ' + a.what + ' (' + Math.max(0, Math.round(m.t - a.t)) + kf(' s ago) · {alert} next · {recenter} back'), '#c0392b'); }
          }
        }
        for (const [id, d] of [['zoomIn', 1], ['zoomOut', -1]]) if (inp.wasPressed(id)) { if (aiming) { aimR = Math.round(Math.max(DA.min, Math.min(DA.max, aimR * (d > 0 ? DA.grow : 1 / DA.grow)))); ctx.save.set('directR', aimR); } else setZoom(d, W / 2, (H - BAR) / 2); } // (K5-Q: while aiming, the zoom keys size the circle like the wheel)
        // Q: aim an Attack Area, E: aim a Defend Area (press the same key again to stop). The wheel sizes the circle
        // while aiming, instead of zooming. C: every unit drops its orders.
        const aimKey = (mode) => {
          sel = sel.filter((u) => u.alive && u.owner === me.id);
          if (aiming === mode) { aiming = false; msg((mode === 'defend' ? 'Defend' : 'Attack') + ' Area cancelled'); return; }
          const pool = orderPool(mode);
          if (!pool.length) { msg(sel.length ? (mode === 'attack' ? 'Those units can\u2019t attack: Priests, Scouts, Sappers and Builders never hurt anything' : 'Builders can\u2019t guard an area') : 'No army yet: train units at a Barracks first', '#c0392b'); return; }
          aiming = mode; placing = null; wallA = null;
          if (!sel.length) msg((mode === 'defend' ? 'Defend Area' : 'Attack') + ': the whole army (' + pool.length + kf(') · [[place:click|{place}]] to send'), mode === 'defend' ? '#1f6fd1' : '#c0392b');
        };
        if (inp.wasPressed('direct')) aimKey('attack');
        if (inp.wasPressed('defendArea')) aimKey('defend');
        if (inp.wasPressed('clearAll')) {
          const n = m.units.filter((u) => u.alive && u.owner === me.id && u.order).length;
          CF.clearOrders(m, me); aiming = false;
          msg(n ? 'Orders cleared: ' + n + ' unit' + (n === 1 ? '' : 's') + ' back with the army (' + (me.stance === 'attack' ? 'Attack' : 'Defend') + ')' : 'No orders to clear');
        }
        if (aiming && mo.wheel && mo.inside) { aimR = Math.round(Math.max(DA.min, Math.min(DA.max, aimR * (mo.wheel < 0 ? DA.grow : 1 / DA.grow)))); ctx.save.set('directR', aimR); }
        else if (mo.wheel && mo.inside && !hudHit(mo.x, mo.y)) setZoom(mo.wheel < 0 ? 1 : -1, mo.x, mo.y);
        if (aiming && (inp.wasPressed('walkMouse') || inp.wasPressed('clearSel'))) { msg((aiming === 'defend' ? 'Defend' : 'Attack') + ' Area cancelled'); aiming = false; }
        if (aiming && inp.wasPressed('place') && mo.inside && !hudHit(mo.x, mo.y)) {
          const [wx, wy] = toWorld(mo.x, mo.y), defend = aiming === 'defend', pool = orderPool(aiming), whole = !sel.length;
          aiming = false;
          if (!pool.length) { msg('No units to send', '#c0392b'); return; }
          // Q (K3-U, like Banner War): the enemies inside are marked and the units hunt exactly those, then hold
          if (!defend) {
            const r = CF.huntOrder(m, me, pool, wx, wy, aimR), skipped = sel.filter((u) => !CF.canDamage(u)).length;
            if (!r.enemies) { msg('No enemies in that circle', '#c0392b'); return; }
            marks.push({ x: wx, y: wy, t: 0, c: '#e53935', r: aimR });
            msg(r.troops + ' unit' + (r.troops === 1 ? '' : 's') + ' going after ' + r.enemies + (r.enemies === 1 ? ' enemy' : ' enemies') + (whole ? ' (whole army)' : '') + (skipped ? ' · ' + skipped + ' can\u2019t attack' : ''), '#c0392b');
            sfx('order', 0.08, () => { ctx.audio.tone({ freq: 330, type: 'square', dur: 0.09, vol: 0.06, filter: 1500 }); ctx.audio.tone({ freq: 247, type: 'square', dur: 0.12, vol: 0.06, filter: 1500, delay: 0.08 }); });
            return;
          }
          const n = CF.command(m, me, pool, 'defend', wx, wy, null, aimR);
          if (n && defend) {
            marks.push({ x: wx, y: wy, t: 0, c: '#1f6fd1', r: aimR });
            msg(n + ' unit' + (n === 1 ? '' : 's') + ' guarding that area' + (whole ? ' (whole army)' : ''), '#1f6fd1');
            sfx('order', 0.08, () => { ctx.audio.tone({ freq: 392, type: 'square', dur: 0.09, vol: 0.06, filter: 1500 }); ctx.audio.tone({ freq: 523, type: 'square', dur: 0.12, vol: 0.06, filter: 1500, delay: 0.08 }); });
          }
          return; // (this click was the attack, not a selection)
        }

        // right-click on one of your plans: take it away (that click does nothing else)
        if (inp.wasPressed('walkMouse') && !placing && !aiming && mo.inside && !hudHit(mo.x, mo.y)) {
          const [wx, wy] = toWorld(mo.x, mo.y), q = CF.planAt(me, wx, wy, 6 / Math.min(1, z));
          if (q && CF.cancelPlan(m, me, q.id)) { rcPlan = true; msg('Plan removed: ' + bname(q.type)); sfx('cancel', 0.05, () => ctx.audio.tone({ freq: 300, type: 'triangle', dur: 0.08, vol: 0.07 })); }
        }
        if (rcPlan && !inp.isDown('walkMouse')) rcPlan = false;
        // ----- picking units and giving orders -----
        sel = sel.filter((u) => u.alive && u.owner === me.id);
        if (inp.wasPressed('selectAll')) { sel = m.units.filter((u) => u.alive && u.owner === me.id && CF.canCommand(u)); msg(sel.length ? sel.length + kf(' units selected · [[walkMouse:right-click|{walkMouse}]] to send them') : 'No army yet'); }
        if (inp.wasPressed('clearSel')) sel = [];
        if (inp.wasPressed('backToArmy') && sel.length) { CF.clearOrders(m, me, sel); msg('Back to the army (' + (me.stance === 'attack' ? 'Attack' : 'Defend') + ')'); }
        if (sel.length && !placing && !rcPlan && inp.wasPressed('walkMouse') && mo.inside) {
          const h = hudHit(mo.x, mo.y);
          let pt = null;
          if (!h) pt = toWorld(mo.x, mo.y);
          else if (h.mini) { const r = miniRect(); pt = [(mo.x - r.x) / r.sc, (mo.y - r.y) / r.sc]; }
          if (pt) giveOrder(pt[0], pt[1]);
        }

        let dx = inp.axis('left', 'right'), dy = inp.axis('up', 'down');
        if (inp.isDown('walkMouse') && !placing && !rcPlan && !sel.length && mo.inside) {
          const h = hudHit(mo.x, mo.y);
          let target = null;
          if (!h) target = toWorld(mo.x, mo.y);
          else if (h.mini) { const r = miniRect(); target = [(mo.x - r.x) / r.sc, (mo.y - r.y) / r.sc]; } // hold right-click on the minimap to walk there
          if (target && Math.hypot(target[0] - me.sv.x, target[1] - me.sv.y) > 8) { dx = target[0] - me.sv.x; dy = target[1] - me.sv.y; }
        }
        if (dx || dy) { freeCam = false; lookAt = null; alertIdx = -1; }
        CF.steer(m, me, dx, dy);
        CF.sprint(m, me, inp.isDown('sprint'));
        // right-click while placing: first drops the wall start, then stops placing
        if (inp.wasPressed('walkMouse') && placing) { if (wallA) wallA = null; else placing = null; }

        if (inp.wasPressed('place')) {
          const h = hudHit(mo.x, mo.y);
          if (h && h.mini) { const r = miniRect(); freeCam = true; lookAt = null; cam.x = (mo.x - r.x) / r.sc - vw / 2; cam.y = (mo.y - r.y) / r.sc - vh / 2; msg(kf('Looking around · {recenter} to come back')); }
          else if (h) { if (h.fn) h.fn(); }
          else if (placing === 'wall') {
            const [wx, wy] = toWorld(mo.x, mo.y);
            if (!wallA) {
              const [sx, sy] = snapWall(wx, wy);
              if (Math.hypot(sx - me.sv.x, sy - me.sv.y) > CF.reachOf(m, me)) placeFail('Too far from you');
              else wallA = [sx, sy];
            } else {
              const [ex, ey] = wallEnd(wx, wy);
              let r = CF.buildWall(m, me, wallA[0], wallA[1], ex, ey, wallSize);
              if (!r.ok && r.reason === 'Not enough gold') { r = CF.planWall(m, me, wallA[0], wallA[1], ex, ey, wallSize); if (r.ok) r.planned = true; }
              if (r.ok) {
                afterPlaced();
                // hold Shift to keep going from the end of this wall
                if (inp.isDown('multi')) wallA = [ex, ey]; else { wallA = null; placing = null; }
              } else placeFail(r.reason);
            }
          } else if (!placing) drag = { x: mo.x, y: mo.y }; // start of a click or a selection box
          else if (placing) {
            const [wx, wy] = toWorld(mo.x, mo.y);
            let r = CF.build(m, me, placing, wx, wy);
            if (!r.ok && r.reason === 'Not enough gold') { r = CF.plan(m, me, placing, wx, wy); if (r.ok) r.planned = true; }
            if (r.ok) {
              afterPlaced();
              // hold Shift to keep placing the same building
              if (!inp.isDown('multi')) placing = null;
            } else placeFail(r.reason);
          }
        }
        if (drag && !inp.isDown('place')) { finishDrag(mo.x, mo.y); drag = null; }
        if (inp.isDown('place') && !drag && hover && hover.mini && !placing) { const r = miniRect(); freeCam = true; lookAt = null; cam.x = (mo.x - r.x) / r.sc - vw / 2; cam.y = (mo.y - r.y) / r.sc - vh / 2; }
      }

      const pickable = (u) => u.alive && u.owner === me.id && CF.canCommand(u);
      function unitAt(wx, wy, own) {
        let best = null, bd = 16 / Math.min(1, z);
        for (const u of m.units) {
          if (!u.alive || (own ? u.owner !== me.id || !CF.canCommand(u) : u.owner === me.id)) continue;
          const d = Math.hypot(u.x - wx, u.y - 8 - wy); // (units are drawn standing up, so aim a bit above their feet)
          if (d < bd) { bd = d; best = u; }
        }
        return best;
      }
      function finishDrag(mx, my) {
        const add = inp.isDown('multi');
        if (Math.hypot(mx - drag.x, my - drag.y) > 6) {
          const [ax, ay] = toWorld(Math.min(drag.x, mx), Math.min(drag.y, my)), [bx, by] = toWorld(Math.max(drag.x, mx), Math.max(drag.y, my));
          const got = m.units.filter((u) => pickable(u) && u.x >= ax && u.x <= bx && u.y >= ay - 10 && u.y <= by + 10);
          sel = add ? Array.from(new Set(sel.concat(got))) : got;
          if (got.length) sfx('sel', 0.05, () => ctx.audio.tone({ freq: 660, type: 'triangle', dur: 0.05, vol: 0.05 }));
          return;
        }
        const [wx, wy] = toWorld(mx, my), u = unitAt(wx, wy, true);
        if (!u) { if (!add) sel = []; return; }
        if (lastClick.u === u && t - lastClick.t < 0.35) {
          // double-click: every unit of that type on screen
          sel = m.units.filter((o) => pickable(o) && o.type === u.type && visible(o.x, o.y));
        } else if (add) sel = sel.includes(u) ? sel.filter((o) => o !== u) : sel.concat([u]);
        else sel = [u];
        lastClick = { t, u };
        sfx('sel', 0.05, () => ctx.audio.tone({ freq: 660, type: 'triangle', dur: 0.05, vol: 0.05 }));
      }
      // Right-click with units selected: an enemy under the mouse = attack it; ground = go there and fight
      // (hold Ctrl to just walk there).
      // (K3-U) who a Q / E order goes to: the picked units, or with none picked the whole army. Attacks only go to units
      // that can hurt something; a whole-army Defend also takes the Priests (they convert enemies that come to the guards).
      function orderPool(mode) {
        const base = sel.length ? sel.filter((u) => u.alive && u.owner === me.id) : m.units.filter((u) => u.alive && u.owner === me.id);
        if (mode === 'attack') return base.filter((u) => CF.canDamage(u));
        return base.filter((u) => CF.canDamage(u) || (sel.length ? CF.canCommand(u) : u.type === 'priest'));
      }
      function giveOrder(wx, wy) {
        const walkOnly = inp.isDown('moveOnly');
        let target = walkOnly ? null : unitAt(wx, wy, false);
        if (!target && !walkOnly) for (const b of m.buildings) if (b.alive && b.owner !== me.id && CF.distTo(b, wx, wy) < 6) { target = b; break; }
        const kind = walkOnly ? 'move' : target ? 'target' : 'fight';
        const n = CF.command(m, me, sel, kind, wx, wy, target);
        // (K3-U) units that can't hurt anything ignore an attack: say so
        const cant = kind === 'target' ? sel.filter((u) => u.alive && CF.canCommand(u) && !CF.canDamage(u) && !(u.type === 'priest' && target.kind === 'unit' && target.type !== 'priest')).length : 0;
        if (cant) msg(cant + (cant === 1 ? ' unit' : ' units') + ' can\u2019t attack (Priests, Scouts and Sappers never hurt anything)', '#8a6510');
        if (!n) return;
        marks.push({ x: target ? target.x : wx, y: target ? target.y : wy, t: 0, c: kind === 'move' ? '#1f6fd1' : '#c0392b' });
        sfx('order', 0.08, () => ctx.audio.tone({ freq: kind === 'move' ? 520 : 392, type: 'square', dur: 0.07, vol: 0.05, filter: 1800 }));
      }

      function handleEvents() {
        for (const e of m.events) {
          const vis = e.x == null || visible(e.x, e.y);
          const mine = e.owner === me.id, who = e.owner ? m.players[e.owner - 1] : null;
          switch (e.type) {
            case 'claim':
              if (e.cells > 0 && (mine || vis)) texts.push({ x: e.x, y: e.y - 30, s: '+' + ((e.cells / m.own.length) * 100).toFixed(1) + '%', c: who.c, t: 0 });
              if (mine && e.cells > 0) ctx.audio.play('coin');
              break;
            case 'snap':
              if (vis) { texts.push({ x: e.x, y: e.y - 30, s: 'SNAP!', c: who.c, t: 0 }); for (let i = 0; i < e.rope.length; i += 3) fx.push({ x: e.rope[i][0], y: e.rope[i][1], vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60, life: 0.6, c: who.c }); }
              if (mine) { msg(e.lives > 0 ? 'Your rope was cut! ' + e.lives + (e.lives === 1 ? ' life' : ' lives') + ' left' : 'Your rope was cut for the last time!', '#c0392b'); if (e.lives === 1) ctx.say('Careful! One more cut and you are out.', { speaker: 'Herald' }); sfx('snap', 0.2, () => ctx.audio.noise({ dur: 0.15, vol: 0.2, filter: 2500 })); }
              else if (e.by === me.id) { ctx.addProgress('rope-cutter', 1); msg('You cut ' + who.name + "'s rope!" + (e.lives === 1 ? ' One more and they are out.' : ''), '#1f6fd1'); sfx('snap', 0.2, () => ctx.audio.noise({ dur: 0.15, vol: 0.2, filter: 2500 })); }
              break;
            case 'hit': if (vis) {
              const n = e.unit === 'ram' ? 8 : 4;
              for (let i = 0; i < n; i++) fx.push({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * (e.unit === 'ram' ? 160 : 90), vy: -40 - Math.random() * (e.unit === 'ram' ? 90 : 50), life: 0.35, c: e.unit === 'ram' ? (i % 2 ? '#b89a6e' : '#fff3b0') : '#fff3b0' });
              if (e.unit === 'soldier') slashes.push({ x: e.x, y: e.y, face: e.face || 1, t: 0 });
              sfx('clash', 0.1, () => ctx.audio.noise({ dur: e.unit === 'ram' ? 0.12 : 0.05, vol: e.unit === 'ram' ? 0.08 : 0.04, filter: e.unit === 'ram' ? 900 : 3500 }));
            } break;
            case 'destroyed':
              if (vis) { for (let i = 0; i < 26; i++) fx.push({ x: e.x, y: e.y - 10, vx: (Math.random() - 0.5) * 200, vy: -Math.random() * 160, life: 0.8, c: i % 2 ? '#8e8a80' : '#ff9a4a' }); sfx('boom', 0.2, () => ctx.audio.noise({ dur: 0.4, vol: 0.2, filter: 600 })); }
              if (mine) say('lost' + e.what, 8, 'Our ' + bname(e.what).toLowerCase() + ' was destroyed!');
              break;
            case 'queued': break;
            case 'planned': if (mine) msg('Planned: ' + bname(e.building) + kf(' · it starts when you have the gold ([[walkMouse:right-click|press {walkMouse} on]] it to remove)'), '#8a6510'); break;
            case 'planStarted': if (mine) msg(bname(e.building) + ' plan started: your builders are on it', '#2e7d32'); break;
            case 'planDropped': if (mine) msg(bname(e.building) + ' plan dropped: ' + e.reason.toLowerCase(), '#c0392b'); break;
            case 'finished':
              if (mine) { msg(bname(e.building) + ' finished!', '#2e7d32'); sfx('done', 0.2, () => { ctx.audio.tone({ freq: 523, type: 'triangle', dur: 0.09, vol: 0.07 }); ctx.audio.tone({ freq: 784, type: 'triangle', dur: 0.12, vol: 0.07, delay: 0.08 }); }); }
              break;
            case 'hitBuilding': if (mine) noteAlert(e.x, e.y, 'your ' + bname(e.building) + ' is under attack'); if (mine && e.building === 'keep') say('keep', 25, 'Our keep is under attack!'); break;
            case 'captured':
              if (mine) ctx.achieve('thief');
              if (mine) { msg(e.site ? 'You took ' + m.players[e.from - 1].name + "'s half-built " + bname(e.building) + '. Your builders will finish it.' : 'You took ' + m.players[e.from - 1].name + "'s " + bname(e.building) + '!', '#2e7d32'); texts.push({ x: e.x, y: e.y - 30, s: 'TAKEN!', c: me.c, t: 0 }); sfx('cap', 0.2, () => ctx.audio.play('coin')); }
              else if (e.from === me.id) { const what = (e.site ? 'half-built ' : '') + bname(e.building); msg(who.name + ' took your ' + what + '!', '#c0392b'); noteAlert(e.x, e.y, who.name + ' took your ' + what); }
              else if (vis) texts.push({ x: e.x, y: e.y - 30, s: 'taken', c: who.c, t: 0 });
              break;
            case 'pickup': {
              const K = CF.PICKUPS.kinds[e.kind];
              if (mine && e.kind === 'heart') ctx.achieve('second-chance');
              if (mine) { msg(K.name + ': ' + K.info, '#2e7d32'); texts.push({ x: e.x, y: e.y - 30, s: K.name, c: me.c, t: 0 }); sfx('pick', 0.1, () => { ctx.audio.tone({ freq: 660, type: 'triangle', dur: 0.08, vol: 0.07 }); ctx.audio.tone({ freq: 990, type: 'triangle', dur: 0.1, vol: 0.07, delay: 0.07 }); }); }
              else if (vis) texts.push({ x: e.x, y: e.y - 30, s: K.name, c: who.c, t: 0 });
              break;
            }
            case 'pickupSpawn': break;
            case 'separated': {
              const by = m.players[e.owner - 1], from = m.players[e.from - 1];
              if (vis) for (let i = 0; i < 16; i++) fx.push({ x: e.x + (Math.random() - 0.5) * 60, y: e.y + (Math.random() - 0.5) * 40, vx: (Math.random() - 0.5) * 50, vy: -30 - Math.random() * 40, life: 0.8, c: e.how === 'claim' ? by.l : '#bbb' });
              if (e.from === me.id) { noteAlert(e.x, e.y, by.name + ' cut off a piece of your land'); msg(by.name + ' cut off a piece of your land' + (e.how === 'claim' ? ' and took it!' : ': it is gone!'), '#c0392b'); }
              else if (e.owner === me.id) msg('You cut off a piece of ' + from.name + '\u2019s land' + (e.how === 'claim' ? ': it is yours!' : ': it is wiped out!'), '#2e7d32');
              break;
            }
            case 'bounty':
              if (mine) {
                if (gp().cfCoinPops || e.why === 'knockout') texts.push({ x: e.x, y: e.y - 26, s: '+' + e.gold, c: '#c08a10', t: 0 });
                if (e.why === 'knockout') { msg('+' + e.gold + ' gold for knocking a player out!', '#8a6510'); ctx.audio.play('coin'); }
              }
              break;
            case 'unlock': { // (K5-Y)
              const un = CF.UNITS[e.unit];
              ctx.say('You can train a ' + un.name + ' now.', { speaker: 'Herald' });
              unlockShow = { ty: e.unit, t: 5 };
              sfx('unlock', 1, () => { ctx.audio.tone({ freq: 523, type: 'triangle', dur: 0.12, vol: 0.08 }); ctx.audio.tone({ freq: 659, type: 'triangle', dur: 0.12, vol: 0.08, delay: 0.1 }); ctx.audio.tone({ freq: 880, type: 'triangle', dur: 0.24, vol: 0.08, delay: 0.2 }); });
              break;
            }
            case 'arena': msg('The arena grows!', '#2e7d32'); ctx.say('The arena grows!', { speaker: 'Herald' }); break;
            case 'wave': {
              const from = ['the north', 'the east', 'the south', 'the west'][e.side];
              msg((e.surge ? 'SURGE! Wave ' : 'Wave ') + e.wave + ': ' + e.count + ' Raiders from ' + (e.surge ? 'two sides' : from) + '!', '#c0392b');
              ctx.say('Wave ' + e.wave + ' is coming from ' + (e.surge ? 'two sides' : from) + '!', { speaker: 'Herald' });
              waveArrow = { x: e.x, y: e.y, t: 6 };
              sfx('wave', 1, () => { ctx.audio.tone({ freq: 196, type: 'sawtooth', dur: 0.4, vol: 0.06, filter: 900 }); ctx.audio.tone({ freq: 147, type: 'sawtooth', dur: 0.6, vol: 0.06, filter: 900, delay: 0.35 }); });
              break;
            }
            case 'rival': { // (K3-U) a rival lord settles in Survival
              msg('A rival lord, ' + who.name + ', has settled on the map! They want your land too.', '#8a6510');
              ctx.say(who.name + ' has built a keep out there. Watch out: a rival lord!', { speaker: 'Herald' });
              waveArrow = { x: e.x, y: e.y, t: 8 };
              sfx('rival', 1, () => { ctx.audio.tone({ freq: 392, type: 'square', dur: 0.15, vol: 0.06, filter: 1400 }); ctx.audio.tone({ freq: 294, type: 'square', dur: 0.3, vol: 0.06, filter: 1400, delay: 0.15 }); });
              break;
            }
            case 'converted': {
              const uname = CF.UNITS[e.unit].name;
              if (vis) for (let i = 0; i < 14; i++) fx.push({ x: e.x, y: e.y - 10, vx: (Math.random() - 0.5) * 70, vy: -30 - Math.random() * 50, life: 0.7, c: '#ffe58a' });
              if (mine) { msg('Your priest won over a ' + uname + '!', '#8a6510'); sfx('conv', 0.3, () => { ctx.audio.tone({ freq: 659, type: 'sine', dur: 0.12, vol: 0.07 }); ctx.audio.tone({ freq: 988, type: 'sine', dur: 0.18, vol: 0.06, delay: 0.1 }); }); }
              else if (e.from === me.id) msg('Your ' + uname.toLowerCase() + ' was won over by ' + who.name + '!', '#c0392b');
              break;
            }
            case 'sapperDig':
              if (vis) for (let i = 0; i < 8; i++) fx.push({ x: e.x + (Math.random() - 0.5) * 24, y: e.y + (Math.random() - 0.5) * 16, vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 40, life: 0.6, c: '#7a5a32' });
              if (e.from === me.id) { noteAlert(e.x, e.y, 'an enemy Sapper is digging up your land'); say('sapper', 20, 'A Sapper is digging up our land!'); sfx('dig', 4, () => msg(kf('An enemy Sapper is digging up your land! ({alert} to look)'), '#c0392b')); }
              break;
            case 'scoutClaim': if (vis) for (let i = 0; i < 6; i++) fx.push({ x: e.x + (Math.random() - 0.5) * 30, y: e.y + (Math.random() - 0.5) * 30, vx: 0, vy: -30, life: 0.5, c: who.l }); break;
            case 'out': if (!mine && who.rival && e.by === me.id) ctx.achieve('rival-down'); // (K3-W)
              if (!mine) { msg(who.name + ' is out! ' + outCause(who, false), '#7a3fb0'); say('out' + e.owner, 999, e.how === 'rope' ? who.name + ' has been cut down!' : who.name + "'s keep has fallen!"); } break;
          }
        }
        m.events.length = 0;
      }

      // "Your keep was knocked down by Ruby (a Ram struck the last blow)." etc. you: true for "your", false for "their".
      function outCause(p, you) {
        const k = p.outBy ? m.players[p.outBy - 1] : null, kn = k ? k.name : null, yr = you ? 'Your' : 'Their';
        const wn = p.outWhat === 'tower' ? 'Tower' : p.outWhat && CF.UNITS[p.outWhat] ? CF.UNITS[p.outWhat].name : null;
        const took = kn && p.outTook ? ' ' + kn + ' took ' + (you ? 'all your' : 'all their') + ' land.' : '';
        if (p.outHow === 'rope') return yr + ' rope was cut too many times' + (kn ? ': ' + kn + ' made the last cut.' : '.') + took;
        if (p.outHow === 'held') return kn + ' held ' + (you ? 'your' : 'their') + ' keep on their land for ' + CF.CAPTURE.keepHold + ' s.' + took;
        if (p.outHow === 'crumbled') return yr + ' keep was cut off and crumbled' + (kn ? ' on ' + kn + '\u2019s land.' : '.') + took;
        return yr + ' keep was knocked down' + (kn ? ' by ' + kn + (wn ? ' (' + (/^[AEIOU]/.test(wn) ? 'an ' : 'a ') + wn + ' struck the last blow).' : '.') : '.') + took;
      }

      const summary = () => ' Your match: ' + CF.matchSummary(m, me).join(', ') + '.'; // (K4-Q)
      // (K5-A) Gems for the match that just ended: added, saved, and put into words for the result box
      function payGems(r) {
        const n = CF.cosPay(cos, Object.assign({ time: m.t, difficulty: m.diffId }, r));
        if (!n) return '';
        saveCos();
        return ' +' + n + ' ' + CF.GEMS.name + ' (you have ' + cos.gems + ').';
      }
      function finish() {
        ended = true;
        if (tut) { if (tut.i >= CF.CAMP_TUTORIAL.length - 1 && !camp.tut) { camp.tut = true; saveCamp(); } tut = null; } // (K5-C: done once every step before the fight is done)
        if (campRun && campDefend) {
          const id = campRun, R = CF.CAMPAIGN.regions[id], won = m.over.reason === 'held', r = CF.campRaidResult(camp, won, Math.random);
          campRun = null; campDefend = false; saveCamp(); menuPage = 'campaign';
          if (won) ctx.achieve('held-raid');
          ctx.end({
            outcome: won ? 'win' : 'lose', title: won ? 'Raid beaten back!' : 'The raiders won',
            score: Math.max(0, m.wave - 1) * 100 + Math.round(m.t),
            message: '[Defence \u00B7 ' + R.name + '] ' + (won ? 'You held out for ' + m.raidGoal + ' waves. +' + r.reward + ' Crowns.' : outCause(me, true) + ' ' + raidLoss(r)) + ' You have ' + camp.crowns + ' Crowns.' + payGems({ mode: 'raid', held: won }),
          });
          return;
        }
        if (m.mode === 'survival') {
          const did = CF.DIFFICULTY_LIST[diffIdx], held = Math.max(0, m.wave - 1), best = bestWave[did] || 0;
          if (held > best) { bestWave[did] = held; ctx.save.set('bestWave', bestWave); }
          ctx.progress('survivor', held);
          const mm = Math.floor(m.t / 60), ss = String(Math.floor(m.t % 60)).padStart(2, '0');
          ctx.end({
            outcome: held > best ? 'win' : 'lose',
            score: held * 100 + Math.round(m.t),
            message: '[Survival · ' + CF.DIFFICULTY[did].name + '] ' + outCause(me, true) +
              ' You held out for ' + mm + ':' + ss + ' and beat ' + held + (held === 1 ? ' wave' : ' waves') + (held > best ? ' (a new best!)' : ' (best: ' + best + ')') + '.' + payGems({ mode: 'survival', waves: held }) + summary(),
          });
          return;
        }
        const rank = m.over.ranking.indexOf(me.id) + 1;
        const why = m.over.reason === 'out' ? outCause(me, true) : { last: 'Last keep standing!', time: 'Time is up.' }[m.over.reason];
        if (campRun) {
          const id = campRun, R = CF.CAMPAIGN.regions[id], r = CF.campResult(camp, id, rank === 1);
          const lost = CF.campRaidTick(camp, Math.random), raid = CF.campThreat(camp, Math.random); // (K4-H: raids)
          campRun = null; saveCamp(); menuPage = 'campaign';
          if (r.claimed) ctx.achieve('first-claim'); if (CF.campDone(camp)) ctx.achieve('realm');
          if (raid) campSel = raid.target; else if (r.won) { const nx = CF.CAMP_LIST.find((k) => CF.campCanAttack(camp, k) && !camp.owned.includes(k)); if (nx) campSel = nx; }
          ctx.end({
            outcome: r.won ? 'win' : 'lose',
            title: r.won ? (r.claimed ? R.name + ' is yours!' : 'Victory!') : 'Defeat',
            score: Math.round(me.land * 10) + CF.buildingCount(m, me) * 50,
            message: '[Campaign \u00B7 ' + R.name + '] ' + why + (r.won ? (r.claimed ? ' The region is yours.' : ' You held ' + R.name + ' again.') : ' You placed #' + rank + ' of ' + m.players.length + '.') +
              ' +' + r.reward + ' Crowns' + (r.tribute ? ', +' + r.tribute + ' tribute from your regions' : '') + '. You have ' + camp.crowns + ' Crowns.' + (R.final && r.won ? ' The realm is yours!' : '') + (lost ? ' ' + raidLoss(lost) : '') + (raid ? ' Raiders are marching on ' + CF.CAMPAIGN.regions[raid.target].name + '! Defend it within ' + raid.turns + ' battle' + (raid.turns === 1 ? '' : 's') + '.' : '') + payGems({ mode: 'campaign', rank, players: m.players.length }) + summary(),
          });
          return;
        }
        const did = CF.DIFFICULTY_LIST[diffIdx];
        if (rank === 1) { wins[did] = (wins[did] || 0) + 1; ctx.save.set('wins', wins); ctx.achieve('first-win'); if (did === 'impossible') ctx.achieve('impossible'); }
        ctx.end({
          outcome: rank === 1 ? 'win' : 'lose',
          score: Math.round(me.land * 10) + CF.buildingCount(m, me) * 50,
          message: '[' + CF.DIFFICULTY[did].name + '] ' + why + ' You placed #' + rank + ' of ' + m.players.length + ' with ' + me.land.toFixed(1) + '% of the land.' + payGems({ mode: 'battle', rank, players: m.players.length }) + summary(),
        });
      }

      // Victory (K2-O): when you win a Battle, ~3 s of celebration (the camera flies to your keep, fireworks over it,
      // confetti and a big VICTORY!) before the results box.
      const CELEBRATE = 3.2, CELEBRATE_CAMP = 5.2, CELEBRATE_REALM = 7;
      let celebrate = null;
      const conf = [];
      const calm = () => !!KP.settings.get('video.reduceMotion');
      function startCelebration() {
        const k = m.buildings.find((b) => b.alive && b.type === 'keep' && b.owner === me.id) || { x: me.sv.x, y: me.sv.y };
        celebrate = { t: 0, x: k.x, y: k.y, boom: 0, dur: CELEBRATE };
        // (K4-O) a campaign win: the region's name, the Crowns it pays, a skill point; a held raid; the whole realm
        if (campRun) {
          const R = CF.CAMPAIGN.regions[campRun];
          if (campDefend) celebrate.camp = { title: 'RAID BEATEN BACK', name: R.name, sub: 'Your people are safe', crowns: CF.RAIDS.reward + CF.RAIDS.rewardPer * (camp.owned.length - 1), sp: CF.SKILLS.perRaid, raid: true };
          else { const pv = CF.campPreview(camp, campRun); celebrate.camp = { title: pv.claimed ? 'IS YOURS!' : 'HELD AGAIN!', name: R.name, sub: pv.claimed ? 'A new region joins your realm' : 'Your banner still flies here', crowns: pv.crowns, sp: pv.sp || 0, final: !!(R.final && pv.claimed) }; }
          celebrate.dur = celebrate.camp.final ? CELEBRATE_REALM : CELEBRATE_CAMP; celebrate.coins = []; celebrate.shown = 0;
        }
        freeCam = true; aiming = false; placing = null; wallA = null; drag = null;
        [523, 659, 784, 1047].forEach((fq, i) => ctx.audio.tone({ freq: fq, type: 'triangle', dur: i === 3 ? 0.5 : 0.16, vol: 0.08, delay: i * 0.14 }));
        if (celebrate.camp) ctx.say(celebrate.camp.final ? 'The High Keep has fallen. The realm is yours!' : celebrate.camp.raid ? 'The raiders are running! ' + celebrate.camp.name + ' is safe.' : celebrate.camp.name + (celebrate.camp.title === 'IS YOURS!' ? ' is yours!' : ' is held!'), { speaker: 'Herald' });
        else ctx.say('Victory! ' + (m.over.reason === 'last' ? 'Yours is the last keep standing.' : 'You hold the most land.'), { speaker: 'Herald' });
      }
      function stepCelebration(dt) {
        const c = celebrate; c.t += dt;
        cam.x += (c.x - vw / 2 - cam.x) * Math.min(1, dt * 2.5);
        cam.y += (c.y - (vh - BAR / z) / 2 - cam.y) * Math.min(1, dt * 2.5);
        // confetti falls from the top of the screen (less with Reduce motion)
        const per = calm() ? 1 : 6, cols = [me.c, me.l, '#ffd23f', '#ffffff'];
        if (c.t < 2.2) for (let i = 0; i < per; i++) conf.push({ x: Math.random() * W, y: -10, vx: (Math.random() - 0.5) * 80, vy: 60 + Math.random() * 120, r: Math.random() * 6.283, vr: (Math.random() - 0.5) * 8, c: cols[i % 4], life: 3 });
        for (let i = conf.length - 1; i >= 0; i--) { const q = conf[i]; q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 40 * dt; q.r += q.vr * dt; if (q.life <= 0 || q.y > H + 10) conf.splice(i, 1); }
        // fireworks over your keep
        if (c.camp) {
          // coins fly from your keep to the purse while the Crowns count up
          const t0 = 1.5, t1 = 3.1;
          if (c.t > t0 && c.t < t1 && !calm() && c.coins.length < 40 && Math.random() < 0.6) c.coins.push({ x: W / 2 + (Math.random() - 0.5) * 220, y: H * 0.86, tx: W / 2 - 98, ty: H * 0.6, k: 0, sp: 1.6 + Math.random() });
          for (const q of c.coins) q.k = Math.min(1, q.k + dt * q.sp);
          const want = c.t < t0 ? 0 : Math.round(c.camp.crowns * Math.min(1, (c.t - t0) / (t1 - t0)));
          if (want !== c.shown) { if (Math.floor(want / 10) !== Math.floor(c.shown / 10)) ctx.audio.tone({ freq: 880 + (want / Math.max(1, c.camp.crowns)) * 440, type: 'triangle', dur: 0.04, vol: 0.04 }); c.shown = want; }
          if (c.camp.sp && !c.spDone && c.t > 3.3) { c.spDone = true; ctx.audio.tone({ freq: 1175, type: 'sine', dur: 0.25, vol: 0.08 }); ctx.audio.tone({ freq: 1568, type: 'sine', dur: 0.3, vol: 0.07, delay: 0.12 }); }
          if (c.t > 1.2 && (inp.wasPressed('place') || inp.wasPressed('sprint'))) c.t = c.dur; // (skip)
        }
        if (!calm() && c.t > (c.boom || 0) && c.t < (c.camp ? c.dur - 0.8 : 2.6)) {
          c.boom = c.t + (c.camp && c.camp.final ? 0.25 : 0.45);
          const bx = c.x + (Math.random() - 0.5) * 120, by = c.y - 60 - Math.random() * 70, col = [me.c, '#ffd23f', me.l][Math.floor(Math.random() * 3)];
          for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, v = 70 + Math.random() * 70; fx.push({ x: bx, y: by, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, life: 0.9, c: col }); }
          ctx.audio.noise({ dur: 0.12, vol: 0.05, filter: 1800 });
        }
      }
      // (K4-O) the campaign's win: rays, a ring of your colour, a ribbon with the region's name, Crowns counting up
      function drawCampWin(g) {
        const c = celebrate, C = c.camp, ease = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
        g.save();
        g.fillStyle = 'rgba(8,12,8,' + (0.42 * Math.min(1, c.t * 2)).toFixed(2) + ')'; g.fillRect(0, 0, W, H);
        // slow golden rays behind everything
        if (!calm()) { g.save(); g.translate(W / 2, H * 0.34); g.rotate(c.t * 0.25); const a = 0.16 * ease(c.t / 0.8); for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.fillStyle = 'rgba(255,214,110,' + a + ')'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-46, -520); g.lineTo(46, -520); g.closePath(); g.fill(); } g.restore(); }
        // rings of your colour spreading out
        for (let i = 0; i < 3; i++) { const k = (c.t - i * 0.25) / 1.1; if (k > 0 && k < 1) { g.strokeStyle = me.c; g.globalAlpha = (1 - k) * 0.8; g.lineWidth = 10 * (1 - k) + 2; g.beginPath(); g.arc(W / 2, H * 0.34, 40 + k * 420, 0, 6.283); g.stroke(); g.globalAlpha = 1; } }
        for (const q of conf) { g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.fillStyle = q.c; g.fillRect(-4, -2, 8, 4); g.restore(); }
        // the crest drops in with a bounce
        { const k = ease(c.t / 0.5), b = 1 + Math.sin(Math.min(1, c.t / 0.5) * Math.PI) * 0.2; g.save(); g.globalAlpha = k; drawCrest(g, W / 2, H * 0.2 - (1 - k) * 60, 1.25 * b); g.restore(); }
        // the ribbon: slides in from the left and unrolls
        { const k = ease((c.t - 0.25) / 0.6), rw = 620 * k, ry = H * 0.36, rh = 74;
          if (k > 0) {
            g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
            const gr = g.createLinearGradient(0, ry - rh / 2, 0, ry + rh / 2); gr.addColorStop(0, '#f6dc94'); gr.addColorStop(0.5, '#e0b048'); gr.addColorStop(1, '#b8872e');
            g.fillStyle = gr; g.beginPath(); g.moveTo(W / 2 - rw / 2 - 26, ry - rh / 2); g.lineTo(W / 2 + rw / 2 + 26, ry - rh / 2); g.lineTo(W / 2 + rw / 2 + 4, ry); g.lineTo(W / 2 + rw / 2 + 26, ry + rh / 2); g.lineTo(W / 2 - rw / 2 - 26, ry + rh / 2); g.lineTo(W / 2 - rw / 2 - 4, ry); g.closePath(); g.fill(); g.restore();
            g.strokeStyle = '#6b4a14'; g.lineWidth = 2; g.strokeRect(W / 2 - rw / 2 + 6, ry - rh / 2 + 6, Math.max(0, rw - 12), rh - 12);
            if (k > 0.75) { const a = (k - 0.75) * 4; g.globalAlpha = a; g.save(); g.letterSpacing = '4px'; text(g, clip(g, C.name.toUpperCase(), 560, TITLEF(34)), W / 2, ry - 8, TITLEF(34), '#2a1c08', 'center'); g.restore(); g.save(); g.letterSpacing = '5px'; text(g, C.title, W / 2, ry + 22, FONT(15, 900), '#5a3a08', 'center'); g.restore(); g.globalAlpha = 1; }
          } }
        if (C.final && c.t > 1.1) { const k = ease((c.t - 1.1) / 0.5); g.globalAlpha = k; g.save(); g.letterSpacing = '6px'; g.font = TITLEF(30); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,.6)'; g.strokeText('THE REALM IS YOURS', W / 2, H * 0.5); g.fillStyle = '#ffe58a'; g.fillText('THE REALM IS YOURS', W / 2, H * 0.5); g.restore(); g.globalAlpha = 1; }
        else if (c.t > 1) { g.globalAlpha = ease((c.t - 1) / 0.4); text(g, C.sub, W / 2, H * 0.5, FONT(15, 800), '#fff', 'center'); g.globalAlpha = 1; }
        // the purse: Crowns counting up, coins flying in
        if (c.t > 1.4) {
          const k = ease((c.t - 1.4) / 0.3), px = W / 2 - 130, py = H * 0.6 - 24;
          g.globalAlpha = k; glassPanel(g, px, py, 260, 48, 10, 'rgba(232,194,106,.7)');
          g.fillStyle = GOLD; g.beginPath(); g.arc(px + 32, py + 24, 12, 0, 6.283); g.fill(); g.fillStyle = '#7a5418'; g.fillRect(px + 26, py + 22, 12, 5); g.fillRect(px + 26, py + 18, 2.5, 4); g.fillRect(px + 30.7, py + 16, 2.5, 6); g.fillRect(px + 35.5, py + 18, 2.5, 4);
          text(g, '+' + c.shown, px + 56, py + 24, TITLEF(24), '#fff6dc'); text(g, 'Crowns', px + 244, py + 24, FONT(13, 800), 'rgba(255,255,255,.65)', 'right'); g.globalAlpha = 1;
          for (const q of c.coins) if (q.k < 1) { const e = ease(q.k), x = q.x + (q.tx - q.x) * e, y = q.y + (q.ty - q.y) * e - Math.sin(q.k * Math.PI) * 18; g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(x, y, 5, 0, 6.283); g.fill(); g.fillStyle = '#b08a1c'; g.fillRect(x - 1, y - 3, 2, 6); }
        }
        // a skill point
        if (C.sp && c.t > 3.3) {
          const k = ease((c.t - 3.3) / 0.35), b = 1 + Math.sin(Math.min(1, (c.t - 3.3) / 0.35) * Math.PI) * 0.4, sx = W / 2, sy = H * 0.72;
          g.save(); g.translate(sx - 78, sy); g.scale(k * b, k * b); g.fillStyle = '#9cc7ff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6 : 14; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.restore();
          g.globalAlpha = k; text(g, '+' + C.sp + ' skill point' + (C.sp === 1 ? '' : 's'), sx - 56, sy, FONT(16, 900), '#cfe3ff'); g.globalAlpha = 1;
        }
        if (c.t > 1.4) text(g, kf('[[place:Click|{place}]] or {sprint} to go on'), W / 2, H - 52, FONT(12, 700), 'rgba(255,255,255,' + (0.4 + 0.3 * Math.sin(c.t * 4)) + ')', 'center');
        g.restore();
      }
      function drawCelebration(g) {
        if (celebrate.camp) { drawCampWin(g); return; }
        const c = celebrate, k = Math.min(1, c.t / 0.45), pop = 1 + Math.sin(Math.min(1, k) * Math.PI) * 0.25; // grows in with a little bounce
        g.save();
        g.fillStyle = 'rgba(0,0,0,' + (0.18 * Math.min(1, c.t * 2)).toFixed(2) + ')'; g.fillRect(0, 0, W, H);
        for (const q of conf) { g.save(); g.translate(q.x, q.y); g.rotate(q.r); g.fillStyle = q.c; g.fillRect(-4, -2, 8, 4); g.restore(); }
        g.translate(W / 2, H * 0.36); g.scale(k * pop, k * pop);
        g.font = FONT(64, 900); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 8; g.strokeStyle = 'rgba(0,0,0,.45)'; g.strokeText('VICTORY!', 0, 0);
        g.fillStyle = '#ffd23f'; g.fillText('VICTORY!', 0, 0);
        g.font = FONT(18, 800); g.lineWidth = 4; const sub = m.over.reason === 'last' ? 'Last keep standing' : 'Most land when time ran out';
        g.strokeText(sub, 0, 46); g.fillStyle = '#fff'; g.fillText(sub, 0, 46);
        g.restore();
      }
      CF.debugWin = () => celebrate; // (for testing)

      function update(dt) {
        t += dt;
        if (ended) return;
        if (menu) { handleMenu(); return; }
        if (baseMode) { updateBase(dt); return; } // (K4-M: walking round the home base)
        if (celebrate) { stepCelebration(dt); for (let i = fx.length - 1; i >= 0; i--) { const q = fx[i]; q.life -= dt; if (q.life <= 0) { fx.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 200 * dt; } if (celebrate.t >= (celebrate.dur || CELEBRATE)) finish(); return; }
        handleInput(dt);
        CF.step(m, dt);
        handleEvents();
        qolTick(dt); // (K4-Q)
        tutTick(); // (K5-C)
        if (m.mode !== 'survival') ctx.progress('land-grab', me.land);
        // helpers: the way home, and danger near your rope
        if (me.sv.rope.length) {
          homeT -= dt;
          if (homeT <= 0) { homeT = 0.4; homePt = nearestOwn(); }
          ropeDanger = false;
          const rope = me.sv.rope;
          const near = (x, y) => { for (let i = 0; i < rope.length; i += 3) if (Math.abs(rope[i][0] - x) < 70 && Math.abs(rope[i][1] - y) < 70) return true; return false; };
          for (const p of m.players) if (p !== me && !p.out && near(p.sv.x, p.sv.y)) { ropeDanger = true; break; }
        } else { homePt = null; ropeDanger = false; }
        // a nudge when stamina is getting low out there
        { const k = m.buildings.find((b) => b.alive && b.owner === me.id && b.type === 'keep');
          if (k && k.held > 0 && k.heldBy && m.rules.keepHold) { noteAlert(k.x, k.y, 'your keep stands on enemy land'); sfx('held', 6, () => msg('Your keep is on ' + m.players[k.heldBy - 1].name + '\u2019s land! Take it back in ' + Math.ceil(CF.CAPTURE.keepHold - k.held) + ' s or you are out', '#c0392b')); say('held', 30, 'Our keep is held! Win the land back!'); } }
        if (t > coinT && gp().cfCoinPops) { coinT = t + 2; for (const b of m.buildings) if (b.alive && b.done && !b.cut && b.owner === me.id && b.type === 'factory' && visible(b.x, b.y)) texts.push({ x: b.x, y: b.y - 34, s: '+' + m.rules.factory * 2, c: '#c08a10', t: 0 }); }
        if (m.rules.stamina && me.sv.rope.length && !me.sv.tired && me.sv.stam < me.sv.stamMax * 0.25 && tiredWarn <= 0) { tiredWarn = 8; msg('Stamina low: head home!', '#e67e22'); }
        tiredWarn -= dt;
        glideZoom(dt);
        if (zoomShow > 0) zoomShow -= dt;
        if (!freeCam) {
          const k = gp().cameraFollow === 'snappy' ? 1 : Math.min(1, dt * 5);
          cam.x += (me.sv.x - vw / 2 - cam.x) * k;
          cam.y += (me.sv.y - (vh - BAR / z) / 2 - cam.y) * k;
        } else if (lookAt) { const k = Math.min(1, dt * 7); cam.x += (lookAt.x - vw / 2 - cam.x) * k; cam.y += (lookAt.y - (vh - BAR / z) / 2 - cam.y) * k; lookAt.t += dt; } // (K4-K: glide to the attack)
        const CB = CF.bounds(m), CBw = CB.x1 - CB.x0, CBh = CB.y1 - CB.y0;
        cam.x = vw > CBw + 80 ? CB.x0 + (CBw - vw) / 2 : Math.max(CB.x0 - 40, Math.min(CB.x1 - vw + 40, cam.x));
        cam.y = vh - BAR / z > CBh + 80 ? CB.y0 + (CBh - vh + BAR / z) / 2 : Math.max(CB.y0 - 40, Math.min(CB.y1 - vh + BAR / z + 40, cam.y));
        if (zT < zMin() - 1e-4) { zT = zMin(); zAt = [W / 2, (H - BAR) / 2]; } // (land lost: the far zoom shrinks back)
        for (let i = fx.length - 1; i >= 0; i--) { const q = fx[i]; q.life -= dt; if (q.life <= 0) { fx.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 200 * dt; }
        for (let i = texts.length - 1; i >= 0; i--) { texts[i].t += dt; if (texts[i].t > 1.2) texts.splice(i, 1); }
        for (let i = marks.length - 1; i >= 0; i--) { marks[i].t += dt; if (marks[i].t > 0.6) marks.splice(i, 1); }
        for (let i = slashes.length - 1; i >= 0; i--) { slashes[i].t += dt; if (slashes[i].t > 0.22) slashes.splice(i, 1); }
        for (let i = msgs.length - 1; i >= 0; i--) { msgs[i].t += dt; if (msgs[i].t > 3) msgs.splice(i, 1); }
        if (waveArrow && (waveArrow.t -= dt) <= 0) waveArrow = null;
        if (unlockShow && (unlockShow.t -= dt) <= 0) unlockShow = null;
        if (alertArrow && ((alertArrow.t -= dt) <= 0 || visible(alertArrow.x, alertArrow.y))) alertArrow = null;
        if (campDefend && !m.over && CF.raidHeld(m)) m.over = { reason: 'held', ranking: [me.id] }; // (K4-H: you held out)
        if (m.over && !ended) {
          // you won a Battle: celebrate first
          if ((m.mode !== 'survival' || (campDefend && m.over.reason === 'held')) && m.over.ranking[0] === me.id && !me.out) { startCelebration(); return; }
          finish();
        }
      }

      /* ---------------- HUD (compact) ---------------- */
      let hudBarW = W, hudBottom = BAR; // (set by the look that drew this frame; used by the shared bits)
      const canPrev = {}, canAt = {};
      let glowClock = 0;
      function readyGlow(g, id, can, x, y, w, h, r) {
        // (K4-W) A new match starts the clock again at 0. What was remembered from the match before is then in the
        // "future": the flash's strength came out in the hundreds, and its outline was drawn hundreds of pixels thick
        // (a giant green blob round the card) until the clock caught up. So: forget it all when the clock goes back,
        // and the strength never leaves 0 to 1 whatever happens.
        if (t < glowClock) { for (const key in canAt) delete canAt[key]; for (const key in canPrev) delete canPrev[key]; }
        glowClock = t;
        if (canPrev[id] === false && can && t > 1) canAt[id] = t; // (just became ready)
        canPrev[id] = can;
        if (!can || !gp().cfGlow) return;
        const k = canAt[id] != null ? Math.max(0, Math.min(1, 1 - (t - canAt[id]) / 1.2)) : 0;
        if (k > 0) { g.save(); g.globalAlpha = 0.45 * k; g.fillStyle = '#3ddc84'; rrect(g, x, y, w, h, r); g.fill(); g.restore(); }
        g.save(); g.lineWidth = 2 + k * 2; g.strokeStyle = 'rgba(61,220,132,' + (0.55 + 0.4 * Math.sin(t * 4 + x * 0.05)).toFixed(2) + ')';
        rrect(g, x - 1, y - 1, w + 2, h + 2, r + 1); g.stroke(); g.restore();
      }
      function drawHUD(g) {
        hits = []; boxRects = {};
        UIDARK = gp().claimfieldHud !== 'classic';
        // (K4-Z) the HUD at its chosen size: laid out for a smaller or bigger screen, drawn scaled to fill the canvas
        HK = hudK(); W = CW / HK; H = CH / HK; inHud = true;
        g.save(); g.scale(HK, HK);
        try {
          if (hudHidden) { hudBarW = W; hudBottom = 0; pill(g, W - 132, 10, 124, 22); text(g, kf('HUD hidden · {hideHud}'), W - 70, 21, FONT(11, 800), ink(), 'center'); }
          else if (UIDARK) drawModern(g); else drawClassic(g);
          drawHudTail(g);
        } finally { g.restore(); W = CW; H = CH; inHud = false; } // (the victory screens and the selection box after this are in canvas pixels)
      }
      const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
      // the Classic look (the HUD from before K1-X)
      function drawClassic(g) {
        const op = gp().hudOpacity / 100;
        g.save();
        g.globalAlpha = op;
        // top-left: one slim strip
        // gold | land + speed | army | lives
        const spd = Math.round((CF.speedOf(me) / CF.SURVEYOR.speed - 1) * 100);
        pill(g, 10, 10, 368, 34);
        coin(g, 26, 27, 7);
        text(g, Math.floor(me.gold).toLocaleString('en-US'), 38, 22, FONT(15), '#2b2b2b');
        text(g, '+' + me.income.toFixed(1) + '/s', 38, 36, FONT(9, 700), '#2e7d32');
        g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(110, 16, 1, 22); g.fillRect(222, 16, 1, 22); g.fillRect(306, 16, 1, 22);
        g.fillStyle = me.c; rrect(g, 118, 20, 12, 12, 3); g.fill();
        text(g, me.land.toFixed(1) + '%', 136, 22, FONT(14), me.c);
        text(g, spd > 0 ? 'speed +' + spd + '%' : 'land', 136, 36, FONT(9, 700), '#777');
        const cap = CF.popCap(m, me), pop = CF.pop(m, me);
        text(g, 'Army ' + pop + '/' + cap, 230, 22, FONT(12, 800), pop >= cap ? '#c0392b' : '#444');
        const sites = CF.sitesLeft(m, me);
        text(g, sites ? sites + ' being built' : 'no sites', 230, 36, FONT(9, 700), sites ? '#8a6510' : '#999');
        text(g, '♥'.repeat(me.lives) + '♡'.repeat(Math.max(0, CF.ROPE_LIVES - me.lives)), 342, 27, FONT(17, 800), me.lives <= 1 ? '#c0392b' : '#e0524a', 'center');
        hits.push({ id: 'lives', x: 306, y: 10, w: 72, h: 34, tip: 'Lives: each time your rope is cut you lose one. Lose them all and you are out.' });
        // stamina: under the strip
        { const S = me.sv, k = S.stamMax ? S.stam / S.stamMax : 0, out = CF.ownerAt(m, S.x, S.y) !== me.id, bk = S.boost / CF.boostFull(me);
          // Boost (sprint) always; Stamina below it in Survival
          pill(g, 10, 46, 220, 16);
          text(g, S.sprinting ? 'SPRINT' : 'BOOST', 18, 54, FONT(8, 900), S.sprinting ? '#1f6fd1' : '#666');
          g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(70, 51, 150, 6);
          g.fillStyle = S.sprinting ? '#1f6fd1' : bk < 0.25 ? '#e67e22' : '#3aa0e8'; g.fillRect(70, 51, 150 * bk, 6);
          hits.push({ id: 'boost', x: 10, y: 46, w: 220, h: 16, tip: kf('Boost: hold {sprint} to sprint (') + CF.SPRINT.mult + '× as fast) while it lasts. It fills back up when you stop.' });
          if (m.rules.stamina) {
            pill(g, 10, 64, 220, 16);
            text(g, S.tired ? 'TIRED' : 'STAMINA', 18, 72, FONT(8, 900), S.tired ? '#c0392b' : '#666');
            g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(70, 69, 150, 6);
            g.fillStyle = S.tired ? '#c0392b' : k < 0.3 ? '#e67e22' : out ? '#f0b429' : '#2e7d32'; g.fillRect(70, 69, 150 * k, 6);
          }
          // power-ups running now
          let bx = 236;
          for (const [kk, tt] of gp().cfTimers ? [['speed', S.boostT], ['shield', S.shieldT], ['stamina', S.freshT]] : []) {
            if (!(tt > 0)) continue;
            const K = CF.PICKUPS.kinds[kk];
            pill(g, bx, 46, 98, 16); text(g, K.name + ' ' + Math.ceil(tt) + 's', bx + 49, 54, FONT(9, 800), { speed: '#3aa0e8', shield: '#7b5cd6', stamina: '#2e9d57' }[kk], 'center');
            bx += 102;
          }
          if (m.rules.stamina) hits.push({ id: 'stamina', x: 10, y: 64, w: 220, h: 16, tip: 'Stamina: ' + S.stam.toFixed(0) + ' of ' + S.stamMax.toFixed(0) + ' s. It runs down while you are off your land and fills up on it. Run out and you walk slowly until you are home. More land = more stamina.' }); }
        hits.push({ id: 'top', x: 10, y: 10, w: 296, h: 34, tip: 'Gold (per second) · your land (more land = faster: +' + spd + '% now) · your army and building sites' });
        if (m.mode === 'survival') {
          // wave panel instead of the timer and standings
          const raiders = m.units.filter((u) => u.alive && m.players[u.owner - 1].raider).length;
          pill(g, W / 2 - 98, 10, 250, 30);
          text(g, m.wave ? 'WAVE ' + m.wave + (m.raidGoal ? ' OF ' + m.raidGoal : '') : (m.raidGoal ? 'HOLD ' + m.raidGoal + ' WAVES' : 'PREPARE'), W / 2 - 84, 25, FONT(14, 900), '#c0392b');
          text(g, 'next wave in ' + clock(Math.max(0, m.nextWave - m.t)), W / 2 + 138, 25, FONT(12, 700), '#555', 'right');
          pill(g, W - 178, 50, 170, 46);
          text(g, 'SURVIVAL · ' + clock(m.t), W - 166, 63, FONT(10, 800), '#888');
          text(g, raiders ? raiders + ' Raider' + (raiders === 1 ? '' : 's') + ' about' : 'No Raiders', W - 166, 82, FONT(13, 800), raiders ? '#c0392b' : '#2e7d32');
          waveButton(g, W / 2 + 158, 10, Math.min(118, W - 8 - (W / 2 + 158)), 30);
          hits.push({ id: 'wave', x: W / 2 - 98, y: 10, w: 250, h: 30, tip: 'Raiders come in waves from the map edges. Each wave is bigger. The best wave you beat is saved.' });
        } else {
        // timer
        const tl = Math.ceil(m.timeLeft);
        pill(g, W / 2 - 38, 10, 76, 28);
        if (m.endless) text(g, '∞ ' + clock(m.t), W / 2, 24, FONT(15), '#2b2b2b', 'center');
        else text(g, clock(tl), W / 2, 24, FONT(16), tl < 60 ? '#c0392b' : '#2b2b2b', 'center');
        // standings (Tab)
        const rows = m.players.slice().sort((a, b) => CF.power(m, b) - CF.power(m, a));
        if (showStandings) {
          const x = W - 178, y = 50, h = 24 + rows.length * 17;
          pill(g, x, y, 170, h);
          text(g, 'STANDINGS · TAB', x + 12, y + 12, FONT(9, 800), '#888');
          rows.forEach((p, i) => {
            const yy = y + 30 + i * 17;
            g.fillStyle = p.c; rrect(g, x + 12, yy - 5, 10, 10, 3); g.fill();
            text(g, p.name + (p.out ? '' : ' ' + '♥'.repeat(p.lives)), x + 28, yy, FONT(11, p === me ? 800 : 600), p.out ? '#aaa' : '#2b2b2b');
            text(g, p.out ? 'out' : p.land.toFixed(1) + '% · ' + CF.buildingCount(m, p), x + 160, yy, FONT(11, 600), '#666', 'right');
            if (lordTip(p)) hits.push({ id: 'lord' + p.id, x, y: yy - 9, w: 170, h: 17, fn: toggleStandings, tip: lordTip(p) });
          });
          hits.push({ id: 'standings', x, y, w: 170, h, fn: toggleStandings, tip: kf('Land % · buildings. Point at a name to see how that lord plays. [[place:Click|{place}]] or {standings} to hide.') });
        } else {
          pill(g, W - 118, 50, 110, 22);
          const rank = rows.indexOf(me) + 1;
          text(g, '#' + rank + ' of ' + m.players.length + ' · ' + kl('standings'), W - 63, 61, FONT(11, 700), '#555', 'center');
          hits.push({ id: 'standings', x: W - 118, y: 50, w: 110, h: 22, fn: toggleStandings, tip: kf('Show the standings ({standings})') });
        }
        }
        if (zoomShow > 0) { g.save(); g.globalAlpha = op * Math.min(1, zoomShow * 2); pill(g, W / 2 - 34, 44, 68, 18); text(g, Math.round(zT * 100) + '%', W / 2, 53, FONT(10, 800), '#555', 'center'); g.restore(); }
        // bottom: one slim bar
        const mini = gp().minimap, mr = miniRect();
        const barW = mini ? mr.x - 8 : W - 104; // leave room for the kf('Map · {minimap}') pill
        g.fillStyle = 'rgba(255,255,255,.82)'; g.fillRect(0, H - BAR, barW, BAR);
        g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(0, H - BAR, barW, 1);
        const card = (x, id, key, cost, active, can, tip, fn, draw, costLabel) => {
          const y = H - BAR + 5, w = 52, h = 48, hov = hover && hover.id === id;
          rrect(g, x, y, w, h, 7); g.fillStyle = active ? '#fff3d0' : hov ? '#eef4fb' : '#fff'; g.fill();
          g.lineWidth = active ? 2.5 : 1; g.strokeStyle = active ? '#f0b429' : 'rgba(0,0,0,.14)'; g.stroke();
          if (!active) readyGlow(g, id, can, x, y, w, h, 7);
          g.save(); g.globalAlpha = op * (can ? 1 : 0.35); g.translate(x + w / 2, y + 30); g.scale(0.62, 0.62); draw(); g.restore();
          text(g, key, x + 6, y + 9, FONT(10, 800), '#999');
          text(g, costLabel || String(cost), x + w - 6, y + 9, FONT(10, 800), me.gold >= cost ? '#8a6510' : '#c0392b', 'right');
          const have = id === 'wall' ? CF.count(m, me, 'wall') : CF.UNITS[id] ? CF.unitCount(m, me, id) : CF.BUILDINGS[id] ? CF.count(m, me, id) : 0;
          if (have) { g.fillStyle = '#2b2b2b'; rrect(g, x + 3, y + h - 15, 18, 12, 6); g.fill(); text(g, String(have), x + 12, y + h - 9, FONT(9, 800), '#fff', 'center'); }
          let cancel = null;
          if (CF.UNITS[id]) {
            const nq = CF.queued(m, me, id);
            if (nq) {
              // in training: how many, and how far the next one is
              let best = 0;
              for (const b of m.buildings) if (b.alive && b.owner === me.id && b.queue && b.queue[0] && b.queue[0].type === id) best = Math.max(best, b.queue[0].t / b.queue[0].need);
              g.fillStyle = '#f0b429'; g.fillRect(x + 2, y + h - 3, (w - 4) * best, 2);
              rrect(g, x + w - 22, y + h - 15, 19, 12, 6); g.fillStyle = '#f0b429'; g.fill(); text(g, '+' + nq, x + w - 12.5, y + h - 9, FONT(9, 800), '#2b2b2b', 'center');
              cancel = () => { if (CF.cancelTraining(m, me, id)) { msg(CF.UNITS[id].name + ' cancelled (gold back)'); sfx('buy', 0.05, () => ctx.audio.tone({ freq: 300, type: 'triangle', dur: 0.08, vol: 0.07 })); } };
            }
          }
          if (CF.UNITS[id]) lockCard(g, x, y, w, h, id);
          hits.push({ id, x, y, w, h, fn, tip, cancel });
        };
        const buildTip = kf(' Place it near you on your own land; your Builders walk over and build it. Hold {multi} to place several.');
        ['factory', 'barracks', 'tower', 'house'].forEach((ty, i) => {
          const b = CF.BUILDINGS[ty], ka = ty === 'house' ? 'buildHouse' : 'build' + (i + 1), key = kl(ka, true);
          card(6 + i * 56, ty, key, b.cost, placing === ty, me.gold >= b.cost,
            b.name + ' (' + kl(ka) + '): ' + b.info + (ty === 'factory' ? ' This match: ' + m.rules.factory + ' gold a second.' : ty === 'house' ? ' Army room now: ' + CF.popCap(m, me) + ' (most ' + CF.ECON.popMax + ').' : '') + buildTip,
            () => startPlacing(ty), () => drawBuilding(g, { type: ty, x: 0, y: 10, r: b.r, hp: 1, max: 1, cut: false, icon: true }, me, t));
        });
        const ws = CF.WALL.sizes[wallSize], wMin = CF.wallCost(CF.WALL.minLen, wallSize);
        card(230, 'wall', kl('build4', true), wMin, placing === 'wall', me.gold >= wMin,
          ws.name + kf(' wall ({build4}): ') + kf(CF.WALL.info) + kf(' Longer walls cost more per bit. Hold {multi} to keep going.'),
          () => startPlacing('wall'), () => drawWall(g, { x1: -30, y1: 12, x2: 30, y2: 4, thick: ws.thick + 4, done: true }, me, true), wMin + '+');
        text(g, ws.name[0], 230 + 46, H - BAR + 46, FONT(9, 800), '#999', 'right');
        const myBarracks = m.buildings.filter((b) => b.alive && b.done && b.owner === me.id && b.type === 'barracks');
        const hasBarracks = myBarracks.some((b) => !b.cut);
        const noBarracksWhy = myBarracks.length ? ' Your Barracks is cut off from your land.' : ' Needs a finished Barracks.';
        CF.UNIT_LIST.forEach((ty, i) => {
          const u = CF.UNITS[ty];
          const ky = kl('buy' + (i + 1), true);
          card(296 + i * 56, ty, ky, u.cost, false, hasBarracks && me.gold >= u.cost && !CF.unitLocked(m, me, ty),
            (CF.unitLocked(m, me, ty) ? 'LOCKED. ' + CF.lockText(ty) + '. ' : '') + u.name + ' (' + kl('buy' + (i + 1)) + '): ' + u.info + ' Trains in ' + trainTxt(u) + kf('. Hold {multi} to buy 5. [[walkMouse:Right-click|Press {walkMouse}]] to cancel one.') + (hasBarracks ? '' : noBarracksWhy),
            () => tryBuy(ty), () => drawUnit(g, { type: ty, x: 0, y: 10, r: u.r, face: 1, moving: false, atkT: 0, hp: 1, max: 1 }, me));
        });
        const bu = CF.UNITS.builder, nBld = myBuilders(), idleB = m.units.filter((u) => u.alive && u.owner === me.id && u.type === 'builder' && !u.job).length;
        card(632, 'builder', kl('buyBuilder', true), bu.cost, false, me.gold >= bu.cost,
          kf('Builder ({buyBuilder}): ') + bu.info + ' Trained at your keep in ' + bu.train + ' s. You have ' + nBld + ' (' + idleB + kf(' with nothing to build). [[walkMouse:Right-click|Press {walkMouse}]] to cancel one.'),
          () => tryBuy('builder'), () => drawUnit(g, { type: 'builder', x: 0, y: 10, r: bu.r, face: 1, moving: false, atkT: 0, hp: 1, max: 1 }, me));
        if (nBld && idleB && CF.sitesLeft(m, me) === 0) text(g, idleB + ' idle', 632 + 46, H - BAR + 22, FONT(8, 800), '#2e7d32', 'right');
        if (!nBld) { g.fillStyle = '#c0392b'; g.beginPath(); g.arc(632 + 46, H - BAR + 44, 4, 0, 6.283); g.fill(); }
        // army stance + what's in it
        const sx = 692, sy = H - BAR + 5, atk = me.stance === 'attack', hovS = hover && hover.id === 'stance';
        rrect(g, sx, sy, 120, 48, 7); g.fillStyle = atk ? '#fde2df' : '#e2edfb'; g.fill();
        g.lineWidth = hovS ? 2.5 : 1.5; g.strokeStyle = atk ? '#c0392b' : '#1f6fd1'; g.stroke();
        const victim = me.target && m.players[me.target - 1];
        text(g, (atk ? '⚔ Attack' : '⛨ Defend') + (atk && victim ? ' ' + victim.name : ''), sx + 10, sy + 16, FONT(13, 800), atk ? '#c0392b' : '#1f6fd1');
        text(g, kl('stance', true), sx + 112, sy + 16, FONT(10, 800), '#999', 'right');
        const cnt = (ty) => CF.unitCount(m, me, ty);
        const fighters = cnt('soldier') + cnt('archer') + cnt('ram');
        text(g, 'Fight ' + fighters + ' · Pri ' + cnt('priest') + ' · Sco ' + cnt('scout'), sx + 8, sy + 35, FONT(10, 600), '#555');
        hits.push({ id: 'stance', x: sx, y: sy, w: 120, h: 48, fn: toggleStance, tip: kf('Whole army ({stance}): Defend = spread out guarding your land, Attack = march on a rival. Clears all orders. ⚒ = builders') });
        // what you have selected, and what right-click will do
        selectionLine(g, H - BAR - 30);
        hits.push({ id: 'bar', x: 0, y: H - BAR, w: barW, h: BAR });
        // minimap (M)
        if (mini) {
          g.fillStyle = 'rgba(255,255,255,.85)'; rrect(g, mr.x - 4, mr.y - 4, mr.w + 8, mr.h + 8, 6); g.fill();
          drawMiniInside(g, mr);
        } else {
          pill(g, W - 96, H - 30, 88, 22);
          text(g, kf('Map · {minimap}'), W - 52, H - 19, FONT(11, 700), '#555', 'center');
          hits.push({ id: 'showmini', x: W - 96, y: H - 30, w: 88, h: 22, fn: toggleMinimap, tip: kf('Show the minimap ({minimap})') });
        }
        g.restore();
        hudBarW = barW; hudBottom = BAR;
      }

      // Things both looks share: the training/count badges and cancel on a card, the selection line, the minimap.
      function cardExtras(g, x, y, w, h, id) {
        let cancel = null;
        if (CF.UNITS[id]) {
          const nq = CF.queued(m, me, id);
          if (nq) {
            let best = 0;
            for (const b of m.buildings) if (b.alive && b.owner === me.id && b.queue && b.queue[0] && b.queue[0].type === id) best = Math.max(best, b.queue[0].t / b.queue[0].need);
            g.fillStyle = '#f0b429'; g.fillRect(x + 3, y + h - 4, (w - 6) * best, 3);
            rrect(g, x + w - 21, y + 2, 19, 12, 6); g.fillStyle = '#f0b429'; g.fill(); text(g, '+' + nq, x + w - 11.5, y + 8, FONT(9, 800), '#2b2b2b', 'center');
            cancel = () => { if (CF.cancelTraining(m, me, id)) { msg(CF.UNITS[id].name + ' cancelled (gold back)'); sfx('buy', 0.05, () => ctx.audio.tone({ freq: 300, type: 'triangle', dur: 0.08, vol: 0.07 })); } };
          }
        }
        return cancel;
      }
      function selectionLine(g, y) {
        if (!sel.length) return;
        const kinds = {};
        for (const u of sel) kinds[u.type] = (kinds[u.type] || 0) + 1;
        const list = Object.entries(kinds).map(([k, n]) => n + ' ' + CF.UNITS[k].name + (n > 1 ? 's' : '')).join(', ');
        const line = sel.length + ' selected (' + list + kf(') · [[walkMouse:right-click|{walkMouse}]]: go & fight · {direct}: attack area · {defendArea}: defend area · {moveOnly}+[[walkMouse:right-click|{walkMouse}]]: walk · {backToArmy}: army · {clearAll}: clear all orders · {clearSel}: deselect');
        g.font = FONT(11, 700);
        const w = Math.min(W - 20, g.measureText(line).width + 22), x = 10;
        pill(g, x, y, w, 24, false, UIDARK ? 'rgba(52,44,24,.92)' : 'rgba(255,250,235,.95)'); text(g, line, x + 11, y + 12, FONT(11, 700), ink());
        hits.push({ id: 'sel', x, y, w, h: 24, tip: kf('[[place:Drag a box or click|Hold {place} and move, or press it,]] to pick units. [[place:Double-click|{place} twice]] picks every unit of that kind on screen. {selectAll} = whole army.') });
      }

      /* ---------------- the Modern look ---------------- */
      function drawModern(g) {
        const op = gp().hudOpacity / 100;
        g.save(); g.globalAlpha = op;
        const S = me.sv, spd = Math.round((CF.speedOf(me) / CF.SURVEYOR.speed - 1) * 100);
        // ---- top left: your card ----
        const px = 10, py = 10, pw = 278, ph = 80;
        const bC = boxStart(g, 'card', px, py, px, py, pw, ph); // (K6-V)
        pill(g, px, py, pw, ph);
        g.fillStyle = me.c; rrect(g, px, py, 5, ph, 3); g.fill();
        coin(g, px + 22, py + 18, 8);
        text(g, Math.floor(me.gold).toLocaleString('en-US'), px + 36, py + 17, FONT(18, 900), '#ffe58a');
        text(g, '+' + me.income.toFixed(1) + ' a second', px + 36, py + 33, FONT(9, 700), '#8fe39b');
        g.fillStyle = me.c; rrect(g, px + 132, py + 11, 12, 12, 3); g.fill();
        text(g, me.land.toFixed(1) + '%', px + 150, py + 17, FONT(16, 900), lit(me.c));
        text(g, spd > 0 ? 'land · speed +' + spd + '%' : 'land', px + 132, py + 33, FONT(9, 700), dim());
        text(g, '♥'.repeat(me.lives) + '♡'.repeat(Math.max(0, CF.ROPE_LIVES - me.lives)), px + pw - 12, py + 18, FONT(17, 800), me.lives <= 1 ? '#ff7a6b' : '#ff8f84', 'right');
        const sites = CF.sitesLeft(m, me);
        if (sites) text(g, sites + ' being built', px + pw - 12, py + 34, FONT(9, 700), '#ffd27a', 'right');
        hits.push({ id: 'top', x: px, y: py, w: pw - 70, h: 40, tip: 'Gold (per second) · your land (more land = faster: +' + spd + '% now)' });
        hits.push({ id: 'lives', x: px + pw - 70, y: py, w: 70, h: 40, tip: 'Lives: each time your rope is cut you lose one. Lose them all and you are out. Hearts on the map give one back.' });
        // two bars: army room and stamina
        const cap = CF.popCap(m, me), pop = CF.pop(m, me), full = pop >= cap;
        const bar = (x, y, w, k, col, label, right) => {
          text(g, label, x, y, FONT(8, 900), dim()); text(g, right, x + w, y, FONT(8, 900), dim(), 'right');
          g.fillStyle = 'rgba(255,255,255,.12)'; rrect(g, x, y + 6, w, 6, 3); g.fill();
          if (k > 0) { g.fillStyle = col; rrect(g, x, y + 6, Math.max(6, w * Math.min(1, k)), 6, 3); g.fill(); }
        };
        const nb = m.rules.stamina ? 3 : 2, bw = Math.floor((pw - 28 - (nb - 1) * 12) / nb), bx2 = px + 14 + bw + 12, bx3 = bx2 + bw + 12;
        bar(px + 14, py + 52, bw, pop / cap, full ? '#ff6b5b' : '#6aa8ff', 'ARMY', pop + '/' + cap);
        const bk = S.boost / CF.boostFull(me);
        bar(bx2, py + 52, bw, bk, S.sprinting ? '#74c0fc' : bk < 0.25 ? '#ffa94d' : '#4dabf7', S.sprinting ? 'SPRINT' : 'BOOST', kl('sprint'));
        hits.push({ id: 'boost', x: bx2 - 4, y: py + 44, w: bw + 8, h: 30, tip: kf('Boost: hold {sprint} to sprint (') + CF.SPRINT.mult + '× as fast) while it lasts. It fills back up when you stop.' });
        const sk = S.stamMax ? S.stam / S.stamMax : 0, outside = CF.ownerAt(m, S.x, S.y) !== me.id;
        if (m.rules.stamina) bar(bx3, py + 52, bw, sk, S.tired ? '#ff6b5b' : sk < 0.3 ? '#ffa94d' : outside ? '#ffd43b' : '#69db7c', S.tired ? 'TIRED' : 'STAMINA', Math.ceil(S.stam) + 's');
        hits.push({ id: 'army', x: px + 10, y: py + 44, w: bw + 8, h: 30, tip: 'Army: ' + pop + ' of ' + cap + ' (units in training count). Each House adds ' + CF.ECON.perHouse + ', up to ' + CF.ECON.popMax + '. ' + speedTip() });
        if (m.rules.stamina) hits.push({ id: 'stamina', x: bx3 - 4, y: py + 44, w: bw + 8, h: 30, tip: 'Stamina: ' + S.stam.toFixed(0) + ' of ' + S.stamMax.toFixed(0) + ' s. It runs down while you are off your land and fills up on it. Run out and you walk slowly until you are home. More land = more stamina.' });
        // power-ups running now
        let bx = px;
        for (const [kk, tt] of gp().cfTimers ? [['speed', S.boostT], ['shield', S.shieldT], ['stamina', S.freshT]] : []) {
          if (!(tt > 0)) continue;
          const K = CF.PICKUPS.kinds[kk], col = { speed: '#74c0fc', shield: '#b197fc', stamina: '#8ce99a' }[kk];
          pill(g, bx, py + ph + 4, 104, 18); text(g, K.name + ' ' + Math.ceil(tt) + 's', bx + 52, py + ph + 13, FONT(9, 800), col, 'center');
          bx += 108;
        }
        boxEnd(g, bC);
        // ---- top middle: timer (or wave) and the land race ----
        if (m.mode === 'survival') {
          const raiders = m.units.filter((u) => u.alive && m.players[u.owner - 1].raider).length;
          const cx = Math.max(W / 2, px + pw * box.card.w + 141); // (never over the panel on the left)
          pill(g, cx - 135, 10, 270, 34);
          text(g, m.wave ? 'WAVE ' + m.wave + (m.raidGoal ? ' OF ' + m.raidGoal : '') : (m.raidGoal ? 'HOLD ' + m.raidGoal + ' WAVES' : 'PREPARE'), cx - 121, 27, FONT(15, 900), '#ff8f84');
          text(g, 'next wave in ' + clock(Math.max(0, m.nextWave - m.t)), cx + 121, 27, FONT(12, 700), dim(), 'right');
          pill(g, cx - 135, 48, 270, 20);
          text(g, (raiders ? raiders + ' Raider' + (raiders === 1 ? '' : 's') + ' about' : 'No Raiders') + ' · ' + clock(m.t), cx, 58, FONT(10, 800), raiders ? '#ff8f84' : '#8fe39b', 'center');
          waveButton(g, cx + 141, 10, Math.min(118, W - 8 - (cx + 141)), 34);
          hits.push({ id: 'wave', x: cx - 135, y: 10, w: 270, h: 58, tip: 'Raiders come in waves from the map edges. Each wave is bigger. The best wave you beat is saved.' });
        } else {
          const tl = Math.ceil(m.timeLeft);
          pill(g, W / 2 - 50, 10, 100, 30);
          if (m.endless) text(g, '∞ ' + clock(m.t), W / 2, 25, FONT(16, 900), ink(), 'center');
          else text(g, clock(tl), W / 2, 25, FONT(17, 900), tl < 60 ? '#ff8f84' : ink(), 'center');
          // everyone's share of the map, side by side
          // (K4-Z: at a big HUD size it is narrower, so it stays between your card on the left and the standings on the right)
          const rw = Math.min(300, 2 * (W / 2 - (px + pw * box.card.w + 14)), 2 * (W - (8 + 178 * box.stand.w + 14) - W / 2)), rx = W / 2 - rw / 2, ry = 46;
          if (gp().cfRace) {
          pill(g, rx - 6, ry - 4, rw + 12, 16);
          let lx = rx;
          for (const p of m.players.slice().sort((a, b) => b.land - a.land)) {
            if (p.out || p.raider) continue;
            const w = rw * Math.min(1, p.land / 100 * 1.6); // (stretched a bit so small shares still show)
            if (lx + w > rx + rw) break;
            g.fillStyle = p.c; g.fillRect(lx, ry, w, 8); if (p === me) { g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(lx, ry, w, 2); }
            lx += w;
          }
          }
          if (gp().cfRace) hits.push({ id: 'race', x: rx - 6, y: ry - 4, w: rw + 12, h: 16, tip: 'Land race: everyone\u2019s share of the map, biggest first. The bright edge is you.' });
          // ---- top right: standings ----
          const rows = m.players.slice().sort((a, b) => CF.power(m, b) - CF.power(m, a));
          const sW = showStandings ? 178 : 110, bS = boxStart(g, 'stand', W - 8, 10, W - 8 - sW, 10, sW, showStandings ? 26 + rows.length * 18 : 24); // (K6-V)
          if (showStandings) {
            const x = W - 186, y = 10, h = 26 + rows.length * 18;
            pill(g, x, y, 178, h);
            text(g, 'STANDINGS', x + 12, y + 13, FONT(9, 900), dim()); text(g, kl('standings'), x + 166, y + 13, FONT(9, 800), dim(), 'right');
            rows.forEach((p, i) => {
              const yy = y + 32 + i * 18;
              if (p === me) { g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 4, yy - 9, 170, 18); }
              g.fillStyle = p.c; rrect(g, x + 12, yy - 5, 10, 10, 3); g.fill();
              text(g, (i + 1) + '. ' + p.name + (p.out ? '' : ' ' + '♥'.repeat(p.lives)), x + 28, yy, FONT(11, p === me ? 900 : 600), p.out ? 'rgba(241,243,246,.35)' : ink());
              text(g, p.out ? 'out' : p.land.toFixed(1) + '% · ' + CF.buildingCount(m, p), x + 168, yy, FONT(10, 700), dim(), 'right');
              if (lordTip(p)) hits.push({ id: 'lord' + p.id, x, y: yy - 9, w: 178, h: 18, fn: toggleStandings, tip: lordTip(p) });
            });
            hits.push({ id: 'standings', x, y, w: 178, h, fn: toggleStandings, tip: kf('Land % · buildings. Point at a name to see how that lord plays. [[place:Click|{place}]] or {standings} to hide.') });
          } else {
            const rank = rows.indexOf(me) + 1;
            pill(g, W - 118, 10, 110, 24); text(g, '#' + rank + ' of ' + m.players.length + ' · ' + kl('standings'), W - 63, 22, FONT(11, 800), ink(), 'center');
            hits.push({ id: 'standings', x: W - 118, y: 10, w: 110, h: 24, fn: toggleStandings, tip: kf('Show the standings ({standings})') });
          }
          boxEnd(g, bS);
        }
        if (zoomShow > 0) { g.save(); g.globalAlpha = op * Math.min(1, zoomShow * 2); pill(g, W / 2 - 34, 66, 68, 18); text(g, Math.round(zT * 100) + '%', W / 2, 75, FONT(10, 800), ink(), 'center'); g.restore(); }

        // ---- bottom left: the dock (Build | Army | stance) ----
        const DH = 66, dy = H - DH - 6, cw = 48, chh = 44, gap = 4;
        const groupGap = 14;
        const dw = dockW(); // (= 10 + nB * (cw + gap) + groupGap + nA * (cw + gap) + groupGap + 124 + 6)
        // (never under the minimap, nor under the "Map" pill that stands in for it; K4-Z: at big sizes those sit above the bar)
        const DWs = dw * box.dock.w; // (K6-V: as stretched)
        const room = (gp().minimap ? (miniLift(W) ? W - 8 : miniRect().x - 12) : miniLift(W, 88) ? W - 8 : W - 96 - 12) - DWs;
        const DX = gp().cfDock === 'center' ? Math.max(8, Math.min(room, Math.round((W - DWs) / 2))) : 8;
        const bD = boxStart(g, 'dock', DX, H - 6, DX, dy, dw, DH);
        pill(g, DX, dy, dw, DH);
        const tile = (x, id, key, cost, active, can, tip, fn, draw, costLabel) => {
          const y = dy + 16, hov = hover && hover.id === id;
          rrect(g, x, y, cw, chh, 8); g.fillStyle = active ? 'rgba(240,180,41,.28)' : hov ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.07)'; g.fill();
          if (!active) readyGlow(g, id, can, x, y, cw, chh, 8);
          if (active || hov) { g.lineWidth = active ? 2 : 1; g.strokeStyle = active ? '#f0b429' : 'rgba(255,255,255,.35)'; g.stroke(); }
          g.save(); g.globalAlpha = op * (can ? 1 : 0.32); g.translate(x + cw / 2, y + 22); g.scale(0.52, 0.52); draw(); g.restore();
          text(g, key, x + 4, y + 7, FONT(8, 900), 'rgba(241,243,246,.55)');
          text(g, costLabel || String(cost), x + cw / 2, y + chh - 6, FONT(9, 900), me.gold >= cost ? '#ffd27a' : '#ff8f84', 'center');
          const have = id === 'wall' ? CF.count(m, me, 'wall') : CF.UNITS[id] ? CF.unitCount(m, me, id) - CF.queued(m, me, id) : CF.BUILDINGS[id] ? CF.count(m, me, id) : 0;
          if (have) { rrect(g, x + 2, y + chh - 26, 16, 11, 5); g.fillStyle = 'rgba(0,0,0,.6)'; g.fill(); text(g, String(have), x + 10, y + chh - 20.5, FONT(8, 900), '#fff', 'center'); }
          hits.push({ id, x, y, w: cw, h: chh, fn, tip, cancel: cardExtras(g, x, y, cw, chh, id) });
          if (CF.UNITS[id]) lockCard(g, x, y, cw, chh, id);
        };
        let x = DX + 10;
        text(g, 'BUILD', x, dy + 9, FONT(8, 900), dim());
        const buildTip = kf(' Place it near you on your own land; your Builders walk over and build it. Hold {multi} to place several.');
        ['factory', 'barracks', 'tower', 'house'].forEach((ty, i) => {
          const b = CF.BUILDINGS[ty], ka = ty === 'house' ? 'buildHouse' : 'build' + (i + 1), key = kl(ka, true);
          tile(x, ty, key, b.cost, placing === ty, me.gold >= b.cost,
            b.name + ' (' + kl(ka) + '): ' + b.info + (ty === 'factory' ? ' This match: ' + m.rules.factory + ' gold a second.' : ty === 'house' ? ' Army room now: ' + CF.popCap(m, me) + ' (most ' + CF.ECON.popMax + ').' : '') + buildTip,
            () => startPlacing(ty), () => drawBuilding(g, { type: ty, x: 0, y: 10, r: b.r, hp: 1, max: 1, cut: false, icon: true }, me, t));
          x += cw + gap;
        });
        const ws = CF.WALL.sizes[wallSize], wMin = CF.wallCost(CF.WALL.minLen, wallSize);
        tile(x, 'wall', kl('build4', true), wMin, placing === 'wall', me.gold >= wMin,
          ws.name + kf(' wall ({build4}): ') + kf(CF.WALL.info) + kf(' Longer walls cost more per bit. Hold {multi} to keep going.'),
          () => startPlacing('wall'), () => drawWall(g, { x1: -30, y1: 12, x2: 30, y2: 4, thick: ws.thick + 4, done: true }, me, true), wMin + '+');
        text(g, ws.name, x + cw - 3, dy + 23, FONT(7, 900), 'rgba(241,243,246,.55)', 'right');
        x += cw + gap + groupGap;
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x - groupGap / 2 - 2, dy + 12, 1, DH - 20);
        const myBarracks = m.buildings.filter((b) => b.alive && b.done && b.owner === me.id && b.type === 'barracks');
        const hasBarracks = myBarracks.some((b) => !b.cut);
        const noBarracksWhy = myBarracks.length ? ' Your Barracks is cut off from your land.' : ' Needs a finished Barracks.';
        text(g, 'ARMY' + (hasBarracks ? (CF.trainSpeed(m, me) > 1 ? ' · trains \u00d7' + CF.trainSpeed(m, me).toFixed(2).replace(/0$/, '') : '') : ' · build a Barracks first'), x, dy + 9, FONT(8, 900), hasBarracks ? dim() : '#ffa94d');
        CF.UNIT_LIST.forEach((ty, i) => {
          const u = CF.UNITS[ty];
          const ky = kl('buy' + (i + 1), true);
          tile(x, ty, ky, u.cost, false, hasBarracks && me.gold >= u.cost && !CF.unitLocked(m, me, ty),
            (CF.unitLocked(m, me, ty) ? 'LOCKED. ' + CF.lockText(ty) + '. ' : '') + u.name + ' (' + kl('buy' + (i + 1)) + '): ' + u.info + ' Trains in ' + trainTxt(u) + kf('. Hold {multi} to buy 5. [[walkMouse:Right-click|Press {walkMouse}]] to cancel one.') + (hasBarracks ? '' : noBarracksWhy),
            () => tryBuy(ty), () => drawUnit(g, { type: ty, x: 0, y: 10, r: u.r, face: 1, moving: false, atkT: 0, hp: 1, max: 1 }, me));
          x += cw + gap;
        });
        const bu = CF.UNITS.builder, nBld = myBuilders(), idleB = m.units.filter((u) => u.alive && u.owner === me.id && u.type === 'builder' && !u.job).length;
        tile(x, 'builder', kl('buyBuilder', true), bu.cost, false, me.gold >= bu.cost,
          kf('Builder ({buyBuilder}): ') + bu.info + ' Trained at your keep in ' + bu.train + ' s. You have ' + nBld + ' (' + idleB + kf(' with nothing to build). [[walkMouse:Right-click|Press {walkMouse}]] to cancel one.'),
          () => tryBuy('builder'), () => drawUnit(g, { type: 'builder', x: 0, y: 10, r: bu.r, face: 1, moving: false, atkT: 0, hp: 1, max: 1 }, me));
        if (nBld && idleB && CF.sitesLeft(m, me) === 0) text(g, idleB + ' idle', x + cw - 2, dy + 9, FONT(8, 900), '#8fe39b', 'right');
        if (!nBld) { g.fillStyle = '#ff6b5b'; g.beginPath(); g.arc(x + cw - 6, dy + 22, 4, 0, 6.283); g.fill(); }
        x += cw + gap + groupGap;
        g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x - groupGap / 2 - 2, dy + 12, 1, DH - 20);
        // the whole army: Defend / Attack
        const atk = me.stance === 'attack', hovS = hover && hover.id === 'stance', sx = x, sy = dy + 10, sw = 124, sh = 50;
        rrect(g, sx, sy, sw, sh, 10); g.fillStyle = atk ? (hovS ? '#d9483b' : '#c0392b') : hovS ? '#2f80e8' : '#1f6fd1'; g.fill();
        const victim = me.target && m.players[me.target - 1];
        text(g, atk ? '⚔ ATTACK' : '⛨ DEFEND', sx + 10, sy + 15, FONT(13, 900), '#fff');
        text(g, kl('stance', true), sx + sw - 8, sy + 15, FONT(9, 900), 'rgba(255,255,255,.6)', 'right');
        const cnt = (ty) => CF.unitCount(m, me, ty);
        text(g, atk && victim ? 'going for ' + victim.name : 'guarding your land', sx + 10, sy + 30, FONT(9, 700), 'rgba(255,255,255,.85)');
        text(g, (cnt('soldier') + cnt('archer') + cnt('ram')) + ' fighters · ' + cnt('priest') + ' pri · ' + cnt('scout') + ' sco', sx + 10, sy + 42, FONT(8, 700), 'rgba(255,255,255,.7)');
        hits.push({ id: 'stance', x: sx, y: sy, w: sw, h: sh, fn: toggleStance, tip: kf('Whole army ({stance}): Defend = guard your land (and its edge), Attack = march on a rival. Clears all orders.') });
        hits.push({ id: 'bar', x: DX, y: dy, w: dw, h: DH });
        boxEnd(g, bD);
        selectionLine(g, H - 6 - DH * box.dock.h - 30);
        // ---- bottom right: minimap ----
        const mini = gp().minimap, mr = miniRect();
        if (mini) {
          pill(g, mr.x - 5, mr.y - 5, mr.w + 10, mr.h + 10);
          drawMiniInside(g, mr);
        } else {
          const py = H - 30 - miniLift(W, 88); // (K4-Z: above the bar when it would sit on it)
          pill(g, W - 96, py, 88, 22);
          text(g, kf('Map · {minimap}'), W - 52, py + 11, FONT(11, 800), ink(), 'center');
          hits.push({ id: 'showmini', x: W - 96, y: py, w: 88, h: 22, fn: toggleMinimap, tip: kf('Show the minimap ({minimap})') });
        }
        g.restore();
        drawEdges(g);
        hudBarW = DX + DWs; hudBottom = DH * box.dock.h + 12;
      }
      function drawMiniInside(g, mr) {
        g.fillStyle = '#9fd17a'; g.fillRect(mr.x, mr.y, mr.w, mr.h);
        g.imageSmoothingEnabled = true; g.drawImage(terr, mr.x, mr.y, mr.w, mr.h);
        for (const b of m.buildings) if (b.alive && b.type === 'keep') { g.fillStyle = shade(m.players[b.owner - 1].c, -0.4); g.fillRect(mr.x + b.x * mr.sc - 2.5, mr.y + b.y * mr.sc - 2.5, 5, 5); }
        for (const u of m.units) { g.fillStyle = m.players[u.owner - 1].c; g.fillRect(mr.x + u.x * mr.sc - 0.75, mr.y + u.y * mr.sc - 0.75, 1.5, 1.5); }
        g.fillStyle = '#fff'; g.fillRect(mr.x + me.sv.x * mr.sc - 2, mr.y + me.sv.y * mr.sc - 2, 4, 4);
        g.fillStyle = me.c; g.fillRect(mr.x + me.sv.x * mr.sc - 1, mr.y + me.sv.y * mr.sc - 1, 2, 2);
        for (const k of m.pickups) { g.fillStyle = k.kind === 'heart' ? '#e0524a' : '#f0b429'; g.fillRect(mr.x + k.x * mr.sc - 1.5, mr.y + k.y * mr.sc - 1.5, 3, 3); }
        if (m.arena) { const A = m.arena, e = [[0, 0, m.w, A.y0], [0, A.y1, m.w, m.h - A.y1], [0, A.y0, A.x0, A.y1 - A.y0], [A.x1, A.y0, m.w - A.x1, A.y1 - A.y0]]; g.fillStyle = 'rgba(20,28,22,.6)'; for (const q of e) g.fillRect(mr.x + q[0] * mr.sc, mr.y + q[1] * mr.sc, q[2] * mr.sc, q[3] * mr.sc); } // (Survival's arena)
        g.strokeStyle = UIDARK ? '#fff' : '#2b2b2b'; g.lineWidth = 1; g.strokeRect(mr.x + cam.x * mr.sc, mr.y + cam.y * mr.sc, vw * mr.sc, vh * mr.sc);
        hits.push({ id: 'mini', x: mr.x, y: mr.y, w: mr.w, h: mr.h, mini: true, tip: kf('Minimap: [[place:click|{place}]] to look, hold [[walkMouse:right-click|{walkMouse}]] to walk there, {minimap} to hide') });
      }

      // ---------------- shared by both looks ----------------
      function drawHudTail(g) {
        const barW = hudBarW, BAR = hudBottom;
        if (tut && !m.over) drawTutorial(g); // (K5-C)
        if (unlockShow && !m.over) { // (K5-Y) a unit you have just unlocked
          const u = CF.UNITS[unlockShow.ty], bw = 300, bx = W - bw - 8, by = 104; // (under the wave panels; the messages have the middle)
          g.save(); g.globalAlpha = Math.min(1, unlockShow.t * 2);
          pill(g, bx, by, bw, 50, true);
          g.save(); g.translate(bx + 28, by + 34); g.scale(1.1, 1.1); drawUnit(g, { type: unlockShow.ty, x: 0, y: 0, r: u.r, face: 1, moving: false, atkT: 0, hp: 1, max: 1 }, me); g.restore();
          text(g, 'NEW UNIT: ' + u.name.toUpperCase(), bx + 56, by + 17, FONT(13, 900), UIDARK ? '#e8c26a' : '#8a6510');
          const nx = CF.nextUnlock(m, me); text(g, nx ? 'Next: ' + CF.UNITS[nx].name + ', after wave ' + CF.unlockAt(nx) : 'You have every unit now', bx + 56, by + 35, FONT(11, 700), ink());
          g.restore();
        }
        // red arrows at the screen edge pointing at enemies on your land that are off screen
        if (gp().cfArrows) {
          const sectors = new Array(8).fill(0), cx = cam.x + vw / 2, cy = cam.y + vh / 2;
          for (const u of m.units) {
            if (!u.alive || u.owner === me.id || CF.UNITS[u.type].worker || visible(u.x, u.y)) continue;
            if (CF.ownerAt(m, u.x, u.y) !== me.id && Math.hypot(u.x - me.home[0], u.y - me.home[1]) > 200) continue;
            const a = Math.atan2(u.y - cy, u.x - cx); sectors[(Math.round(a / (Math.PI / 4)) + 8) % 8]++;
          }
          const arrows = sectors.map((n, k) => ({ n, a: k * Math.PI / 4 })).filter((s) => s.n);
          if (waveArrow) arrows.push({ n: 0, a: Math.atan2(waveArrow.y - cy, waveArrow.x - cx), wave: true });
          if (alertArrow) arrows.push({ n: 0, a: Math.atan2(alertArrow.y - cy, alertArrow.x - cx), alert: true });
          for (const s of arrows) {
            // on the edge of the area between the top HUD and the bottom bar, in the enemy's direction
            const top = UIDARK ? 124 : 112, bot = H - BAR - 30, cy0 = (top + bot) / 2, hw = W / 2 - 34, hh = (bot - top) / 2;
            const dx = Math.cos(s.a), dy = Math.sin(s.a), k = Math.min(hw / (Math.abs(dx) || 1e-6), hh / (Math.abs(dy) || 1e-6));
            const ax = W / 2 + dx * k, ay = cy0 + dy * k;
            g.save(); g.translate(ax, ay); g.rotate(s.a);
            g.globalAlpha = 0.6 + 0.4 * Math.abs(Math.sin(t * 5));
            g.fillStyle = s.wave ? '#4a3b35' : '#e53935'; g.beginPath(); g.moveTo(14, 0); g.lineTo(-8, -10); g.lineTo(-3, 0); g.lineTo(-8, 10); g.closePath(); g.fill();
            g.restore();
            text(g, s.alert ? 'V' : s.wave ? 'WAVE' : String(s.n), ax - Math.cos(s.a) * 20, ay - Math.sin(s.a) * 20, FONT(11, 900), s.wave ? '#4a3b35' : '#c0392b', 'center');
          }
        }
        // tooltip, messages, hints (full strength so they stay readable)
        if (hover && hover.tip && gp().tooltips) {
          // long tips wrap onto a few lines so they never run off the screen
          g.font = FONT(12, 600);
          const maxW = 520, lines = [];
          let line = '';
          for (const wd of hover.tip.split(' ')) { const tryL = line ? line + ' ' + wd : wd; if (line && g.measureText(tryL).width > maxW) { lines.push(line); line = wd; } else line = tryL; }
          if (line) lines.push(line);
          const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 18, hh = 10 + lines.length * 16;
          const x = Math.min(W - w - 6, Math.max(6, inp.mouse.x / HK - w / 2)), y = hover.y > H / 2 ? H - BAR - hh - 8 : hover.y + hover.h + 6;
          pill(g, x, y, w, hh); lines.forEach((l, i) => text(g, l, x + 9, y + 13 + i * 16, FONT(12, 600), ink()));
        }
        msgs.forEach((q, i) => {
          g.globalAlpha = Math.max(0, Math.min(1, 3 - q.t));
          g.font = FONT(14); const w = g.measureText(q.s).width + 24;
          const my = UIDARK ? 96 : 44;
          pill(g, W / 2 - w / 2, my + i * 28, w, 24); text(g, q.s, W / 2, my + 12 + i * 28, FONT(14), UIDARK ? (q.col && q.col !== '#2b2b2b' ? lit(q.col) : ink()) : q.col, 'center');
          g.globalAlpha = 1;
        });
        if (aiming) {
          const pn = orderPool(aiming).length;
          const line = (aiming === 'defend' ? kf('DEFEND AREA · [[place:click|{place}]] to send ') : kf('ATTACK · circle enemies, [[place:click|{place}]] to hunt them with ')) + (sel.length ? pn + ' unit' + (pn === 1 ? '' : 's') : 'the whole army (' + pn + ')') + kf(' · {wheel} = circle size · [[walkMouse:right-click|{walkMouse}]] or ') + kl(aiming === 'defend' ? 'defendArea' : 'direct') + ' = cancel';
          g.font = FONT(12, 800); const w = g.measureText(line).width + 24;
          const ay = UIDARK ? 70 : 88;
          const dfd = aiming === 'defend';
          pill(g, W / 2 - w / 2, ay, w, 26, false, dfd ? 'rgba(226,237,251,.97)' : 'rgba(253,226,223,.97)'); text(g, line, W / 2, ay + 13, FONT(12, 800), dfd ? '#1f6fd1' : '#c0392b', 'center');
        }
        if (gp().hints && t < 14 && !sel.length) {
          g.globalAlpha = Math.min(1, 14 - t);
          const hintStr = m.mode === 'survival' ? 'Raiders come in waves from the edges · claim land, build towers and an army · red arrows show enemies on your land' : kf('{up+left+down+right} / hold [[walkMouse:right-click|{walkMouse}]] to walk · loop to claim · {build1+build2+build3+build4} build · {buy1+buy2+buy3+buy4+buy5} units · {buyBuilder} builder · [[place:drag|hold {place}]] to pick units, [[walkMouse:right-click|{walkMouse}]] to send · ') + keyOf('selectAll') + kf(' whole army · [[pad:wheel|{wheel}]] zoom');
          let hintPx = 11; g.font = FONT(hintPx, 700); while (hintPx > 7 && g.measureText(hintStr).width > barW - 12) g.font = FONT(--hintPx, 700); // (K5-I: long key names still fit)
          const fitHint = FONT(hintPx, 700);
          text(g, hintStr,
            barW / 2, gp().minimap && miniLift(W) ? miniRect().y - 14 : H - BAR - 10, fitHint, 'rgba(30,30,30,.8)', 'center'); // (K4-Z: over the minimap when that sits above the bar)
          g.globalAlpha = 1;
        }
        if (freeCam && !celebrate) text(g, kf('Free camera · {recenter} to follow you again'), W / 2, H - BAR - (sel.length ? 44 : gp().hints && t < 14 ? 28 : 10), FONT(11, 700), 'rgba(30,30,30,.8)', 'center');
      }

      function render() {
        const g = ctx.g;
        checkPalette();
        for (const r of m.dirty) redrawLand(r);
        m.dirty.length = 0;
        g.save();
        g.scale(z, z);
        g.translate(-cam.x, -cam.y);
        g.fillStyle = grass; g.fillRect(cam.x - 2, cam.y - 2, vw + 4, vh + 4);
        g.fillStyle = 'rgba(40,70,30,.35)'; // outside the map
        if (cam.x < 0) g.fillRect(cam.x, cam.y, -cam.x, vh);
        if (cam.y < 0) g.fillRect(cam.x, cam.y, vw, -cam.y);
        if (cam.x + vw > m.w) g.fillRect(m.w, cam.y, cam.x + vw - m.w, vh);
        if (cam.y + vh > m.h) g.fillRect(cam.x, m.h, vw, cam.y + vh - m.h);
        g.imageSmoothingEnabled = true;
        {
          const sx = Math.max(0, Math.floor(cam.x)), sy = Math.max(0, Math.floor(cam.y));
          const sw = Math.min(Math.ceil(vw) + 2, m.w - sx), sh = Math.min(Math.ceil(vh) + 2, m.h - sy);
          if (sw > 0 && sh > 0) g.drawImage(terr, sx, sy, sw, sh, sx, sy, sw, sh);
        }
        if (m.arena) { // Survival's arena: dark outside, a fence round it
          const A = m.arena, R = [[0, 0, m.w, A.y0], [0, A.y1, m.w, m.h - A.y1], [0, A.y0, A.x0, A.y1 - A.y0], [A.x1, A.y0, m.w - A.x1, A.y1 - A.y0]];
          g.fillStyle = 'rgba(22,30,24,.62)'; for (const r of R) g.fillRect(r[0], r[1], r[2], r[3]);
          g.lineWidth = 7; g.strokeStyle = '#4a3320'; g.strokeRect(A.x0 - 3, A.y0 - 3, A.x1 - A.x0 + 6, A.y1 - A.y0 + 6);
          g.lineWidth = 3; g.strokeStyle = '#a9794a'; g.strokeRect(A.x0 - 3, A.y0 - 3, A.x1 - A.x0 + 6, A.y1 - A.y0 + 6);
          g.fillStyle = '#6b4a2c'; for (let x = A.x0; x <= A.x1; x += 48) for (const y of [A.y0, A.y1]) g.fillRect(x - 4, y - 10, 8, 16); for (let y = A.y0; y <= A.y1; y += 48) for (const x of [A.x0, A.x1]) g.fillRect(x - 4, y - 10, 8, 16);
        }
        if (baseMode) drawBaseWorld(g); // (K4-M: the home base plots, under everyone)
        // the way home (only while your rope is out)
        if (homePt && me.sv.rope.length && gp().homeLine) { // Settings > Gameplay > "Way-home line"
          g.save(); g.setLineDash([3, 7]); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.75)';
          g.beginPath(); g.moveTo(me.sv.x, me.sv.y); g.lineTo(homePt[0], homePt[1]); g.stroke(); g.restore();
          g.fillStyle = me.c; g.beginPath(); g.arc(homePt[0], homePt[1], 4, 0, 6.283); g.fill();
        }
        // (K4-Q) how much land this loop would give you if you went home now
        if (qol.m === m && qol.gain >= 0.05 && me.sv.rope.length && !baseMode) {
          const s = '+' + qol.gain.toFixed(1) + '%';
          g.font = FONT(12, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(s, me.sv.x, me.sv.y + 30);
          g.fillStyle = '#1b5e20'; g.fillText(s, me.sv.x, me.sv.y + 30);
        }
        // ropes
        g.lineJoin = 'round'; g.lineCap = 'round';
        for (const p of m.players) {
          const r = p.sv.rope;
          if (p.out || r.length < 1) continue;
          const danger = p === me && ropeDanger && Math.floor(t * 6) % 2 === 0;
          drawRope(g, p.cos && p.cos.rope, r, p.sv.x, p.sv.y, p, t, danger); // (K5-A: your rope has its look; red in danger, always)
        }
        const list = [];
        // selected units: a ring under them, and a dotted line to where they were sent
        for (const u of sel) {
          if (!visible(u.x, u.y)) continue;
          g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2; g.beginPath(); g.ellipse(u.x, u.y + 4, u.r + 5, 4.5, 0, 0, 6.283); g.stroke();
          if (u.order) {
            const ox = u.order.t ? u.order.t.x : u.order.x, oy = u.order.t ? u.order.t.y : u.order.y;
            g.save(); g.setLineDash([3, 5]); g.lineWidth = 1.2; g.strokeStyle = u.order.kind === 'move' ? 'rgba(31,111,209,.7)' : 'rgba(192,57,43,.7)';
            g.beginPath(); g.moveTo(u.x, u.y); g.lineTo(ox, oy); g.stroke(); g.restore();
          }
        }
        // priests at work: a golden beam and a ring that fills up
        for (const u of m.units) {
          if (u.type !== 'priest' || !u.conv || !u.conv.alive || !visible(u.x, u.y)) continue;
          const c = u.conv, st = CF.UNITS.priest;
          if (Math.hypot(c.x - u.x, c.y - u.y) > st.range) continue;
          g.strokeStyle = 'rgba(255,214,74,.75)'; g.lineWidth = 2; g.beginPath();
          for (let k = 0; k <= 10; k++) { const f = k / 10, x = u.x + (c.x - u.x) * f, y = u.y - 20 + (c.y - 10 - (u.y - 20)) * f + Math.sin(t * 12 + k) * 2; k ? g.lineTo(x, y) : g.moveTo(x, y); }
          g.stroke();
          g.strokeStyle = '#ffd84a'; g.lineWidth = 2.5; g.beginPath(); g.arc(c.x, c.y - 8, 12, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, u.convT / st.convert)); g.stroke();
        }
        if (lookAt && lookAt.t < 4) { const p = (lookAt.t * 1.6) % 1; for (const r0 of [0, 0.5]) { const k = (p + r0) % 1; g.strokeStyle = 'rgba(229,57,53,' + (1 - k) + ')'; g.lineWidth = 4; g.beginPath(); g.arc(lookAt.x, lookAt.y, 18 + k * 60, 0, 6.283); g.stroke(); } g.fillStyle = '#e53935'; g.font = FONT(26, 900); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', lookAt.x, lookAt.y - 44); } // (K4-K: the attack you are looking at)
        for (const q of marks) {
          g.strokeStyle = q.c; g.globalAlpha = 1 - q.t / 0.6; g.lineWidth = 2;
          if (q.r) { g.beginPath(); g.arc(q.x, q.y, q.r * (1 - q.t * 0.4), 0, 6.283); g.stroke(); }
          else { g.beginPath(); g.ellipse(q.x, q.y, 6 + q.t * 30, 3 + q.t * 14, 0, 0, 6.283); g.stroke(); }
          g.globalAlpha = 1;
        }
        // selected units on a Direct Attack: their circle, faintly
        // (K3-U, like Banner War) every Defend Area of yours stays on the map, faintly; the picked units' ones brighter
        { const seenA = new Map(); for (const u of m.units) { const o = u.order; if (!u.alive || u.owner !== me.id || !o || o.kind !== 'area') continue; const k = Math.round(o.x) + ',' + Math.round(o.y), on = sel.includes(u); if (!o.defend && !on) continue; if (seenA.has(k) && (seenA.get(k) || !on)) continue; seenA.set(k, on); }
          for (const [k, on] of seenA) { const [ox, oy] = k.split(',').map(Number), u = m.units.find((v) => v.alive && v.owner === me.id && v.order && v.order.kind === 'area' && Math.round(v.order.x) === ox && Math.round(v.order.y) === oy), o = u.order;
            g.save(); g.setLineDash([6, 6]); g.strokeStyle = o.defend ? 'rgba(31,111,209,' + (on ? 0.6 : 0.3) + ')' : 'rgba(229,57,53,.55)'; g.lineWidth = on ? 1.8 : 1.2; g.beginPath(); g.arc(o.x, o.y, o.r, 0, 6.283); g.stroke(); g.restore(); } }
        // aiming a Direct Attack: the circle follows the mouse
        if (aiming && inp.mouse.inside) {
          const [ax, ay] = toWorld(inp.mouse.x, inp.mouse.y);
          const ac = aiming === 'defend' ? '#1f6fd1' : '#e53935';
          g.fillStyle = aiming === 'defend' ? 'rgba(31,111,209,.10)' : 'rgba(229,57,53,.10)'; g.beginPath(); g.arc(ax, ay, aimR, 0, 6.283); g.fill();
          g.save(); g.setLineDash([10, 6]); g.lineDashOffset = -t * 30; g.strokeStyle = ac; g.lineWidth = 2.5; g.beginPath(); g.arc(ax, ay, aimR, 0, 6.283); g.stroke(); g.restore();
          if (aiming === 'defend') text(g, 'DEFEND · ' + Math.round(aimR), ax, ay - aimR - 10, FONT(11, 900), ac, 'center'); else text(g, 'ATTACK · ' + Math.round(aimR), ax, ay - aimR - 10, FONT(11, 900), ac, 'center');
          g.strokeStyle = ac; g.lineWidth = 2; g.beginPath(); g.moveTo(ax - 7, ay); g.lineTo(ax + 7, ay); g.moveTo(ax, ay - 7); g.lineTo(ax, ay + 7); g.stroke();
        }
        // your planned (pre-requested) buildings: see-through, with their place in line and their cost
        (me.plans || []).forEach((q, i) => {
          if (!visible(q.x, q.y)) return;
          const can = me.gold >= q.cost, hov = inp.mouse.inside && CF.planAt(me, ...toWorld(inp.mouse.x, inp.mouse.y), 6) === q;
          g.save(); g.globalAlpha = hov ? 0.6 : 0.38;
          if (q.kind === 'wall') drawWall(g, { x1: q.x1, y1: q.y1, x2: q.x2, y2: q.y2, thick: CF.WALL.sizes[q.size].thick, done: true }, me, true);
          else drawBuilding(g, { type: q.type, x: q.x, y: q.y, r: CF.BUILDINGS[q.type].r, hp: 1, max: 1, cut: false, icon: true }, me, t);
          g.restore();
          g.save(); g.setLineDash([5, 4]); g.lineDashOffset = -t * 12; g.strokeStyle = hov ? '#c0392b' : '#8a6510'; g.lineWidth = 2;
          if (q.kind === 'wall') { g.beginPath(); g.moveTo(q.x1, q.y1); g.lineTo(q.x2, q.y2); g.stroke(); }
          else { g.beginPath(); g.arc(q.x, q.y - 4, CF.BUILDINGS[q.type].r + 9, 0, 6.283); g.stroke(); }
          g.restore();
          const label = (hov ? kf('[[walkMouse:right-click|{walkMouse}]]: remove') : '#' + (i + 1) + ' · ' + q.cost + 'g');
          g.font = FONT(10, 900); const lw = g.measureText(label).width + 10;
          g.fillStyle = 'rgba(255,250,235,.92)'; rrect(g, q.x - lw / 2, q.y - (q.kind === 'wall' ? 26 : CF.BUILDINGS[q.type].r + 34), lw, 15, 5); g.fill();
          text(g, label, q.x, q.y - (q.kind === 'wall' ? 18.5 : CF.BUILDINGS[q.type].r + 26.5), FONT(10, 900), hov ? '#c0392b' : can ? '#2e7d32' : '#8a6510', 'center');
        });
        const worked = new Set();
        for (const u of m.units) if (u.job) worked.add(u.job);
        for (const b of m.buildings) {
          if (!b.alive) continue;
          const seen = b.type === 'wall' ? visible(Math.min(Math.max(cam.x + vw / 2, Math.min(b.x1, b.x2)), Math.max(b.x1, b.x2)), Math.min(Math.max(cam.y + vh / 2, Math.min(b.y1, b.y2)), Math.max(b.y1, b.y2))) : visible(b.x, b.y);
          if (seen) list.push({ y: b.y, d: () => { drawBuilding(g, b, m.players[b.owner - 1], t, worked.has(b)); if (b.type !== 'wall' && b.hitAt != null && m.t - b.hitAt < 0.12) { g.globalAlpha = 0.35; g.fillStyle = '#fff'; g.beginPath(); g.arc(b.x, b.y - b.r * 0.6, b.r + 4, 0, 6.283); g.fill(); g.globalAlpha = 1; } } });
        }
        const flashOf = (o) => (o.hitAt != null ? Math.max(0, 1 - (m.t - o.hitAt) / 0.14) : 0);
        const markedSet = new Set(aiming === 'attack' && inp.mouse.inside ? CF.huntMarks(m, me, ...toWorld(inp.mouse.x, inp.mouse.y), aimR) : []);
        for (const u of m.units) if (u.alive && u.owner === me.id && u.order && u.order.kind === 'hunt') for (const e of u.order.marks) markedSet.add(e); // (K3-U: what your army is hunting)
        for (const u of m.units) if (visible(u.x, u.y)) list.push({ y: u.y, d: () => drawUnit(g, u, m.players[u.owner - 1], flashOf(u), markedSet && markedSet.has(u)) });
        for (const k of m.pickups) if (visible(k.x, k.y)) list.push({ y: k.y, d: () => drawPickup(g, k, t) });
        for (const p of m.players) if (!p.out && visible(p.sv.x, p.sv.y)) list.push({ y: p.sv.y, d: () => { drawSurveyor(g, p, p === me); if (p.sv.shieldT > 0) { g.save(); g.strokeStyle = 'rgba(123,92,214,' + (0.5 + Math.sin(t * 8) * 0.25) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(p.sv.x, p.sv.y - 8, 20, 0, 6.283); g.stroke(); g.restore(); } } });
        list.sort((a, b) => a.y - b.y).forEach((o) => o.d());
        for (const s of m.shots) {
          const dx = s.lx - s.x, dy = s.ly - s.y, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
          if (s.kind === 'bolt') { // tower bolt: a short glowing streak
            g.strokeStyle = 'rgba(255,214,90,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - ux * 12, s.y - uy * 12); g.stroke();
            g.fillStyle = '#fff6c8'; g.beginPath(); g.arc(s.x, s.y, 2.2, 0, 6.283); g.fill();
            continue;
          }
          // arrow: lifted along an arc (highest half way), pointing along its flight
          const k = Math.max(0, Math.min(1, 1 - L / (s.L0 || L))), hgt = Math.min(36, (s.L0 || L) * 0.18), lift = Math.sin(k * Math.PI) * hgt;
          const slope = Math.cos(k * Math.PI) * hgt * Math.PI / (s.L0 || L);
          const ax = s.x, ay = s.y - lift, tx = ux, ty = uy - slope, tl = Math.hypot(tx, ty) || 1;
          g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(s.x - 3, s.y + 6, 6, 2); // its shadow on the ground
          g.strokeStyle = '#4a2f18'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax - (tx / tl) * 11, ay - (ty / tl) * 11); g.stroke();
          g.fillStyle = '#c9ccd4'; g.beginPath(); g.moveTo(ax + (tx / tl) * 3, ay + (ty / tl) * 3); g.lineTo(ax - (ty / tl) * 2, ay + (tx / tl) * 2); g.lineTo(ax + (ty / tl) * 2, ay - (tx / tl) * 2); g.fill();
          g.strokeStyle = '#f2ead8'; g.lineWidth = 1.2; const fx2 = ax - (tx / tl) * 10, fy2 = ay - (ty / tl) * 10;
          g.beginPath(); g.moveTo(fx2, fy2); g.lineTo(fx2 - (tx / tl) * 3 - (ty / tl) * 3, fy2 - (ty / tl) * 3 + (tx / tl) * 3); g.moveTo(fx2, fy2); g.lineTo(fx2 - (tx / tl) * 3 + (ty / tl) * 3, fy2 - (ty / tl) * 3 - (tx / tl) * 3); g.stroke();
        }
        for (const q of slashes) { const k = q.t / 0.22; g.strokeStyle = 'rgba(255,255,255,' + (0.85 * (1 - k)) + ')'; g.lineWidth = 3 - k * 2; g.beginPath(); g.arc(q.x - q.face * 4, q.y + 2, 9 + k * 5, q.face > 0 ? -1.6 : Math.PI - 0.6, q.face > 0 ? 0.6 : Math.PI + 1.6); g.stroke(); }
        for (const q of fx) { g.globalAlpha = Math.min(1, q.life * 2); g.fillStyle = q.c; g.fillRect(q.x - 2, q.y - 2, 4, 4); g.globalAlpha = 1; }
        for (const q of texts) {
          g.globalAlpha = 1 - q.t / 1.2; g.font = FONT(16, 800); g.textAlign = 'center';
          g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeText(q.s, q.x, q.y - q.t * 20); g.fillStyle = q.c; g.fillText(q.s, q.x, q.y - q.t * 20); g.globalAlpha = 1;
        }
        if (placing) {
          // you can only build inside this circle around you
          g.save(); g.setLineDash([8, 6]); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.8)';
          g.beginPath(); g.arc(me.sv.x, me.sv.y, CF.reachOf(m, me), 0, 6.283); g.stroke(); g.restore();
          if (gp().buildZones) { // Settings > Gameplay > "Show where you can't build"
            const zs = buildZones();
            g.fillStyle = 'rgba(214,48,39,.24)';
            for (let i = 0; i < zs.length; i += 2) g.fillRect(zs[i], zs[i + 1], 12, 12);
          }
        }
        if (placing === 'wall' && inp.mouse.inside && !hudHit(inp.mouse.x, inp.mouse.y)) {
          const [mx, my] = toWorld(inp.mouse.x, inp.mouse.y), sz = CF.WALL.sizes[wallSize];
          if (!wallA) {
            const [sx, sy] = snapWall(mx, my), far = Math.hypot(sx - me.sv.x, sy - me.sv.y) > CF.reachOf(m, me);
            g.fillStyle = far ? '#c0392b' : '#2e7d32'; g.beginPath(); g.arc(sx, sy, 5, 0, 6.283); g.fill();
            text(g, far ? 'Too far from you' : kf('[[place:Click|Press {place}]] where the wall starts · {wallSize}: ') + sz.name, sx, sy + 18, FONT(12, 800), far ? '#c0392b' : '#2e7d32', 'center');
          } else {
            const [ex, ey] = wallEnd(mx, my), len = Math.hypot(ex - wallA[0], ey - wallA[1]);
            const why = CF.canWall(m, me, wallA[0], wallA[1], ex, ey, wallSize);
            g.globalAlpha = 0.65; drawWall(g, { x1: wallA[0], y1: wallA[1], x2: ex, y2: ey, thick: sz.thick }, me, true); g.globalAlpha = 1;
            g.lineWidth = 2; g.strokeStyle = why ? '#c0392b' : '#2e7d32'; g.setLineDash([6, 4]);
            g.beginPath(); g.moveTo(wallA[0], wallA[1]); g.lineTo(ex, ey); g.stroke(); g.setLineDash([]);
            const label = why || (sz.name + ' wall · ' + Math.round(len) + ' px · ' + CF.wallCost(len, wallSize) + kf(' gold · [[place:click|{place}]] to build'));
            text(g, label, ex, ey + 20, FONT(12, 800), why ? '#c0392b' : '#2e7d32', 'center');
          }
        } else if (placing && inp.mouse.inside && !hudHit(inp.mouse.x, inp.mouse.y)) {
          const [wx, wy] = toWorld(inp.mouse.x, inp.mouse.y), b = CF.BUILDINGS[placing];
          const why = CF.canBuild(m, me, placing, wx, wy);
          g.globalAlpha = 0.6; drawBuilding(g, { type: placing, x: wx, y: wy, r: b.r, hp: 1, max: 1, cut: false }, me, t); g.globalAlpha = 1;
          g.lineWidth = 2; g.strokeStyle = why ? '#c0392b' : '#2e7d32'; g.setLineDash([6, 4]);
          g.beginPath(); g.arc(wx, wy, b.r + 6, 0, 6.283); g.stroke(); g.setLineDash([]);
          if (b.range) { g.strokeStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.arc(wx, wy, b.range, 0, 6.283); g.stroke(); }
          text(g, why || (inp.isDown('multi') ? kf('[[place:Click|Press {place}]] to build · keep holding {multi} for more') : kf('[[place:Click|Press {place}]] to build')), wx, wy + b.r + 18, FONT(12, 800), why ? '#c0392b' : '#2e7d32', 'center');
        }
        g.restore();
        if (baseMode) { drawBaseHud(g); return; }
        if (menu) { drawMenu(g); return; }
        drawHUD(g);
        if (celebrate) drawCelebration(g);
        if (drag && inp.isDown('place')) {
          const mo = inp.mouse, x = Math.min(drag.x, mo.x), y = Math.min(drag.y, mo.y), w = Math.abs(mo.x - drag.x), h = Math.abs(mo.y - drag.y);
          if (w > 6 || h > 6) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1.5; g.strokeRect(x, y, w, h); }
        }
      }

      // For testing from the browser console.
      CF.debug = { get match() { return m; }, get me() { return me; }, cam, get camp() { return camp; }, get cos() { return cos; }, campaign: (id, defend) => startCampaign(id, defend), set opt(o) { if (o.mode) optMode = o.mode; if (o.size) optSize = o.size; if (o.minutes) optMin = o.minutes; }, get aiming() { return aiming; }, get rcPlan() { return rcPlan; }, get hudHidden() { return hudHidden; }, get aimR() { return aimR; }, get menu() { return menu; }, start: (i) => startMatch(i == null ? diffIdx : i), get sel() { return sel; }, set sel(v) { sel = v; }, get placing() { return placing; }, get wallA() { return wallA; }, get wallSize() { return wallSize; }, get zones() { return zones; }, get hover() { return hover; }, get zoom() { return z; }, get zoomTarget() { return zT; }, get hudLook() { return UIDARK ? 'modern' : 'classic'; }, get hits() { return hits; }, setZoom, get lastAlert() { return lastAlert; }, get freeCam() { return freeCam; }, get ropeDanger() { return ropeDanger; }, get homePt() { return homePt; } };

      // Quit (pause menu) goes back to this start screen first (K2-K)
      const basePage = () => baseMode && (!!basePanel || !!guide); // (K11-R: a window at the home base is a menu too: upright it gets the whole screen, not the controls' space)
      const inMatch = () => !menu && !(basePage() && touchOn());
      function back() { if (baseMode) { baseMode = false; basePanel = null; menuPage = 'campaign'; } if (campRun) { campRun = null; campDefend = false; menuPage = 'campaign'; } menu = true; ended = false; aiming = false; placing = null; wallA = null; sel = []; celebrate = null; conf.length = 0; }
      // Dev Mode tools (K3-L): shown in the pause menu when Dev Mode is on. Each returns a message.
      const devGems = { label: '+500 ' + CF.GEMS.name, info: 'for the Wardrobe', fn: () => { cos.gems += 500; saveCos(); return '+500 ' + CF.GEMS.name; } }; // (K5-A)
      function devTools() { return devList().concat([devGems]); }
      function devList() {
        // (K4-G) on the campaign screens: Crowns, and a region for free
        if ((menu && menuPage === 'campaign') || baseMode) return [
          { label: '+3 skill points', fn: () => { camp.sp += 3; saveCamp(); return '+3 skill points'; } },
          { label: '+500 Crowns', fn: () => { camp.crowns += 500; saveCamp(); return '+500 Crowns'; } },
          { label: 'Claim the picked region', fn: () => { if (!camp.owned.includes(campSel) && CF.CAMPAIGN.regions[campSel]) { camp.owned.push(campSel); saveCamp(); return CF.CAMPAIGN.regions[campSel].name + ' is yours'; } return 'Already yours'; } },
          { label: 'Reset the campaign', info: 'regions, Crowns and home base', fn: () => { Object.assign(camp, CF.campNew()); campSel = 'millbrook'; saveCamp(); return 'Campaign reset'; } },
          { label: 'Raiders attack now', info: 'a raid on one of your lands', fn: () => { if (camp.raid) return 'A raid is already on'; camp.threat = 100; const rd = CF.campThreat(camp, Math.random); saveCamp(); campSel = rd.target; return 'Raiders march on ' + CF.CAMPAIGN.regions[rd.target].name; } },
        ];
        if (campDefend && m && !m.over) return [{ label: 'Hold out now', info: 'win this defence', fn: () => { m.over = { reason: 'held', ranking: [me.id] }; return 'Held!'; } }];
        if (!m || m.over || ended || !me) return [];
        return [
          { label: '+1000 gold', fn: () => { me.gold += 1000; return '+1000 gold'; } },
          { label: 'Knock out every bot', info: 'you win', fn: () => { for (const p of m.players) if (p !== me && !p.out && !p.raider) CF._eliminate(m, p, null, 'keep'); return 'Every bot is out!'; } },
        ].concat(m.mode === 'survival' ? [
          { label: 'Next wave now', fn: () => { m.nextWave = m.t; return 'Here they come'; } },
          { label: 'A rival lord settles', info: 'Survival', fn: () => (CF._spawnRival(m, me) ? 'A rival lord has settled' : 'No room for one right now') },
        ] : []);
      }
      // (K5-Q) Twin stick: the cursor is around your ropeman, as far out as you can build
      const padAim = () => { if (!m || !me || !me.sv) return null; const r = Math.min(Math.max(90, CF.reachOf(m, me) * z), W * 0.42); return { x: (me.sv.x - cam.x) * z, y: (me.sv.y - cam.y) * z, rx: r, ry: Math.min(r, H * 0.42) }; };
      // (K6-D) the menus' buttons, for the d-pad and the stick (not while you walk round your home base)
      const padSpots = () => ((baseMode ? !basePanel : !menu) ? null : mHits.filter((h) => (h.fn || h.title != null) && !h.off && (!guide || h.guide)).map((h) => ({ x: h.x, y: h.y, w: h.w, h: h.h })));
      // (K11-J) phone buttons: what does nothing now fades, and E is Use at home, Defend in battle
      const touchIdle = () => (menu ? [] : baseMode ? ['selectAll', 'direct', 'build1', 'build2', 'build3', 'build4', 'buildHouse', 'wallSize', 'multi', 'buy1', 'buy2', 'buy3', 'buy4', 'buy5', 'buy6', 'buyBuilder', 'stance', 'clearAll', ...(baseNear && !basePanel ? [] : ['defendArea'])] : ['k:Backspace']);
      const touchNames = () => ({ defendArea: baseMode ? 'Use' : 'Defend' });
      function touchCancel(code) {
        if (code && code !== '@place') return;
        drag = null;
        if (grab) { box[grab.id] = grab.s0; grab = null; edgeClick = -9; } // don't save an interrupted HUD resize
      }
      // (K11-P) upright on a phone, a match is drawn taller (same width, more map); the menus keep their shape
      const tallNow = () => (menu ? (menuPage === 'title' && !guide ? Math.max(480, Math.round(800 / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))) : guide ? slimW(GUIDE_H) : slimW(menuPage === 'campaign' ? CAMP_H : menuPage === 'shop' ? SHOP_H : SETUP_H, 500)) : basePage() ? (guide ? slimW(GUIDE_H) : basePanel.kind === 'skills' ? slimW(SKILL_H) : 536) : baseMode ? 620 : 960); // (K11-Q: the title page too; K11-R: every menu, and the home base closer)
      function onResize() { if (!(ctx.width > 0 && ctx.height > 0) || (ctx.width === CW && ctx.height === CH)) return; CW = ctx.width; CH = ctx.height; if (!inHud) { W = CW; H = CH; } vw = W / z; vh = H / z; }
      return { dev: devTools, update, render, inMatch, back, padSpots, padAim, touchIdle, touchNames, touchCancel, tallNow, tallRows: () => (baseMode ? 1 : null), onResize, onPause() {}, destroy() { ctx.audio.music.stop(); setCursor(''); CW = 960; CH = 540; W = CW; H = CH; } };
    },
  });
})();
