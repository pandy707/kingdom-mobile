/* Banner War - the game: campaign screen, battle camera, HUD, mouse/keyboard controls, sounds, saving.
   Rules live in sim.js, numbers in data.js, pixel art in sprites.js. */
(function () {
  'use strict';
  const kl = (a, short) => KP.input.label(a, 'banner-war', short), km = (str) => KP.input.fill(str, 'banner-war', true), kf = (str) => KP.input.fill(str, 'banner-war'); // (K5-I: the keys you really play with)
  const BW = window.BW;
  const VW = BW.VIEW.w, VH = BW.VIEW.h, S = BW.VIEW.scale;
  let W = VW * S, H = VH * S; // (K11-P: H grows upright on a phone in a battle: a taller picture, same width)
  const TOP = 34, BOT = 64;
  const ORDERS = [
    { k: 'attack', label: 'Attack', action: 'orderAttack' },
    { k: 'defend', label: 'Defend', action: 'orderDefend' },
    { k: 'rally', label: 'Rally', action: 'orderRally' },
    { k: 'retreat', label: 'Retreat', action: 'orderRetreat' },
  ];
  const BATTLE_TRACK = { bpm: 112, lead: { type: 'square', vol: 0.045, filter: 1700 }, bass: { type: 'triangle', vol: 0.16 }, style: 'arp',
    chords: [['D3', 'D4', 'F4', 'A4'], ['Bb2', 'Bb3', 'D4', 'F4'], ['C3', 'C4', 'E4', 'G4'], ['A2', 'A3', 'C#4', 'E4']] };
  const FONT = (px, w) => (w || 700) + ' ' + px + 'px "Segoe UI", system-ui, sans-serif';
  const SERIF = (px) => '700 ' + px + 'px Georgia, "Palatino Linotype", serif';

  /* ---------------- saving ---------------- */
  function loadProgress(save) {
    const p = save.get('progress', null) || {};
    return {
      beaten: Array.isArray(p.beaten) ? p.beaten.filter((id) => BW.MAPS.some((m) => m.id === id)) : [],
      best: p.best && typeof p.best === 'object' ? p.best : {},
      difficulty: ['easy', 'normal', 'hard'].includes(p.difficulty) ? p.difficulty : 'normal',
      // zoomV 2 = saved after the wider zoom levels were added. Older saves start at the new, wider default.
      zoom: p.zoomV === 2 && BW.ZOOMS.includes(p.zoom) ? p.zoom : BW.DEFAULT_ZOOM,
      zoomV: 2,
      // (K5-R) Hollow Fen came in before Crimson Gate: who could already play that still can
      // (K6-K) units an old save already had from the old two-at-once unlocks stay yours
      kept: Array.isArray(p.kept) ? p.kept.filter((t) => BW.PLAYER_ROSTER.includes(t)) : p.unitsV === 2 || !Array.isArray(p.beaten) ? [] : [...new Set(p.beaten.flatMap((id) => BW.OLD_UNLOCK[id] || []))],
      unitsV: 2,
      opened: Array.isArray(p.opened) ? p.opened.filter((id) => BW.MAPS.some((m) => m.id === id)) : Array.isArray(p.beaten) && p.beaten.includes('dune-road') ? ['crimson-gate'] : [],
    };
  }
  // (K5-I) the key on each card is the one you have it on (number keys; WASD moves the camera; 7-0 are groups; K5-E: the Knight is 6, G works too)
  const CARD_ACTIONS = ['unitMiner', 'unit1', 'unit2', 'unit4', 'unit5', 'unit6', 'unit7', 'unit8', 'unit9', 'unit10', 'unit11', 'unit12', 'unit13'];
  const CH2 = BW.PLAYER_ROSTER.slice(8); // (K5-S: Chapter 2's units; their cards only show once you have one of them)
  function unlockedUnits(prog) {
    const got = BW.STARTING_UNITS.concat(prog.kept || []);
    for (const m of BW.MAPS) if (prog.beaten.includes(m.id)) got.push(...[].concat(m.unlock || [])); // (K6-K: one unit a battle)
    return BW.PLAYER_ROSTER.filter((t) => got.includes(t));
  }
  const mapOpen = (prog, i) => i === 0 || [BW.MAPS[i].id, BW.MAPS[i - 1].id].some((id) => prog.beaten.includes(id)) || prog.opened.includes(BW.MAPS[i].id);
  const firstNew = (prog) => { const i = BW.MAPS.findIndex((m, k) => !prog.beaten.includes(m.id) && mapOpen(prog, k)); return i < 0 ? BW.MAPS.length - 1 : i; };

  /* ---------------- small drawing helpers ---------------- */
  // The Pixel look (Settings › Gameplay › Banner War look). Classic = the smooth look from before K2-B.
  const PIX = () => { const gp = KP.settings.data().gameplay; return !gp || gp.bannerWarLook !== 'classic'; }; // (K7-G: read straight, as it is asked hundreds of times a frame)
  const sizeOf = (font) => { const m = /(\d+(?:\.\d+)?)px/.exec(font || ''); return m ? +m[1] : 12; };
  // width of a string in the current font (the pixel font in the Pixel look)
  const mw = (g, str) => (PIX() ? BW.pixelTextWidth(str, sizeOf(g.font), g) : g.measureText(str).width);
  // (K5-I) the biggest font (down to 7) in which a line fits, so long key names don't run off the screen
  function fitText(g, str, x, y, px, weight, w, col) { let p = px; g.font = FONT(p, weight); while (p > 7 && mw(g, str) > w) g.font = FONT(--p, weight); text(g, str, x, y, FONT(p, weight), col); }
  function panel(g, x, y, w, h, opts) {
    opts = opts || {};
    if (PIX()) {
      // flat two-tone fill, a hard outline and a one-pixel bevel (light top-left, dark bottom-right), notched corners
      x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
      g.fillStyle = opts.border || '#8c6a3a';
      g.fillRect(x + 2, y, w - 4, h); g.fillRect(x, y + 2, w, h - 4); g.fillRect(x + 1, y + 1, w - 2, h - 2);
      const b = opts.bw && opts.bw > 2 ? 3 : 2;
      g.fillStyle = opts.top || '#2e2721'; g.fillRect(x + b, y + b, w - 2 * b, h - 2 * b);
      g.fillStyle = opts.bottom || '#15110e'; g.fillRect(x + b, y + b + Math.round((h - 2 * b) * 0.55), w - 2 * b, h - 2 * b - Math.round((h - 2 * b) * 0.55));
      g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x + b, y + b, w - 2 * b, 1); g.fillRect(x + b, y + b, 1, h - 2 * b);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + b, y + h - b - 1, w - 2 * b, 1); g.fillRect(x + w - b - 1, y + b, 1, h - 2 * b);
      return;
    }
    const gr = g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, opts.top || '#2e2721'); gr.addColorStop(1, opts.bottom || '#15110e');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.strokeStyle = opts.border || '#8c6a3a'; g.lineWidth = opts.bw || 2;
    g.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }
  // (K5-O) hint lines above the bar, from the bottom up: each on a dark strip, split over more lines rather than shrunk
  function barHints(g, lines) {
    let y = H - BOT - 10;
    for (const [str, col, alpha] of lines) {
      const max = W - 130, font = FONT(11, 700), rows = ['']; g.font = font;
      for (const part of str.split(' · ')) { const last = rows[rows.length - 1], t2 = last ? last + ' · ' + part : part; if (last && mw(g, t2) > max) rows.push(part); else rows[rows.length - 1] = t2; }
      g.save(); g.globalAlpha *= alpha;
      for (const r of rows.reverse()) { g.font = font; g.fillStyle = 'rgba(16,12,9,.72)'; g.fillRect(4, y - 8, mw(g, r) + 12, 16); text(g, r, 10, y, font, col); y -= 16; }
      g.restore();
    }
    return y + 8; // (K5-R: the top of the highest line)
  }
  function text(g, str, x, y, font, color, align) {
    g.font = font; g.fillStyle = color; g.textAlign = align || 'left'; g.textBaseline = 'middle';
    if (PIX()) { BW.pixelText(g, str, x, y, sizeOf(font), color, align); return; }
    g.fillText(str, x, y);
  }
  function coin(g, x, y, r) {
    if (PIX()) { // a blocky gold coin with a shine and a dark rim
      const s = Math.max(1, Math.round(r / 3.5)), n = Math.round(r / s);
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
        const d = Math.hypot(i, j);
        if (d > n + 0.3) continue;
        g.fillStyle = d > n - 0.7 ? '#8a5f0c' : i + j < -n * 0.6 ? '#ffe58a' : '#d19a1c';
        g.fillRect(Math.round(x + i * s - s / 2), Math.round(y + j * s - s / 2), s, s);
      }
      return;
    }
    const gr = g.createRadialGradient(x - r / 3, y - r / 3, 1, x, y, r);
    gr.addColorStop(0, '#ffe58a'); gr.addColorStop(0.6, '#d19a1c'); gr.addColorStop(1, '#8a5f0c');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  function bar(g, x, y, w, h, frac, col) {
    g.fillStyle = '#0c0a09'; g.fillRect(x, y, w, h);
    g.fillStyle = col; g.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * frac), h - 2);
  }
  function orderIcon(g, k, cx, cy, col) {
    if (PIX() && !orderIcon.raw) { orderIcon.raw = true; BW.pixelate(g, cx - 16, cy - 16, 32, 32, (c) => orderIcon(c, k, cx, cy, col), 2); orderIcon.raw = false; return; }
    g.save(); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 3; g.lineCap = 'round';
    if (k === 'attack') {
      g.beginPath(); g.moveTo(cx - 11, cy - 11); g.lineTo(cx + 11, cy + 11); g.moveTo(cx + 11, cy - 11); g.lineTo(cx - 11, cy + 11); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 13, cy + 5); g.lineTo(cx - 5, cy + 13); g.moveTo(cx + 13, cy + 5); g.lineTo(cx + 5, cy + 13); g.stroke();
    } else if (k === 'defend') {
      g.beginPath(); g.moveTo(cx, cy - 13); g.lineTo(cx + 11, cy - 8); g.lineTo(cx + 9, cy + 4); g.lineTo(cx, cy + 13); g.lineTo(cx - 9, cy + 4); g.lineTo(cx - 11, cy - 8); g.closePath();
      g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1; g.stroke();
    } else if (k === 'rally') {
      g.beginPath(); g.moveTo(cx - 8, cy + 13); g.lineTo(cx - 8, cy - 13); g.stroke();
      g.beginPath(); g.moveTo(cx - 7, cy - 12); g.lineTo(cx + 11, cy - 7); g.lineTo(cx - 7, cy - 1); g.closePath(); g.fill();
    } else {
      g.beginPath(); g.moveTo(cx + 10, cy + 8); g.lineTo(cx + 10, cy - 2); g.quadraticCurveTo(cx + 10, cy - 8, cx + 2, cy - 8); g.lineTo(cx - 9, cy - 8); g.stroke();
      g.beginPath(); g.moveTo(cx - 3, cy - 14); g.lineTo(cx - 10, cy - 8); g.lineTo(cx - 3, cy - 2); g.stroke();
    }
    g.restore();
  }

  KP.registerGame({
    id: 'banner-war',
    name: 'Banner War',
    kind: 'progressive',
    description: 'Lead the blue army over 4 big battlefields. Send troops, take flags, break the enemy keep.',
    howTo: {
      "goal": "Break the red keep before they break yours.",
      "steps": [
        "Train Miners first. They dig gold from the mines near your keep.",
        "Spend gold on troops: Footman, Archer, Mage and Catapult (and more as you win).",
        "Give your army an order: Attack, Defend, Rally or Retreat.",
        "Or send troops to one place: {attackArea} attacks everything in a circle, {defendArea} guards a circle. Both last until your next order.",
        "Two different troops can train at the same time (two of the same wait in line).",
        "Take the flags on the map. Each one gives you gold, and heals your hurt troops standing near it.",
        "Upgrade your keep to make it stronger, train more at once, and grow your army: 40 troops, then 50, then 60.",
        "Win a battle to open the next map in the campaign. Chapter 2 opens when you win Crimson Gate: every battle there has its own rule, and a new unit to win."
      ],
      "controls": [
        "{select}: select units and press buttons.",
        "{command}: move, attack, or set the rally flag. Or hold {select} on the flag itself and move it. New troops walk to the flag first, then follow your army\u2019s order.",
        "Your orders come first. [[command:Right-click|Press {command} on]] the ground and the troops you picked walk there first, whatever is around them, and fight once they are there. [[command:Right-click|Press {command} on]] an enemy to attack it. Rally and Defend call them back from anywhere.",
        "Your castle holds troops (10, then 15, then 20 with keep upgrades): pick troops and [[command:right-click|press {command} on]] your castle, or [[select:drag|hold {select} and move]] them onto it. Inside they are safe and heal. [[select:Click|Press {select} on]] the castle for its pop-up: let them out (to the army, to attack, to defend, or by your Defense Plan), make a Defense Plan ([[select:click|press {select}]] where each type should defend), and choose what new troops do (rally flag, army order, into the castle, or the plan).",
        "[[select:Double-click|Press {select} twice on]] a Miner for its pop-up: Fight (it joins your army; [[select:double-click|press {select} twice on]] it again to send it back to mining) or Boost (when enchantments are open).",
        "[[pad:{unitMiner}: Miner. {unit1}: Footman. {unit2}: Archer. {unit4}: Mage. {unit5}: Catapult. {unit6*}: Knight. {unit7}: Healer. {unit8}: Horse Archer. Chapter 2: {unit9}: Berserker. {unit10}: Crossbow. {unit11}: Bomber. {unit12}: Bannerman. {unit13}: Golem.|{unit1} (hold it, tilt the right stick, let go): train troops.]] {cancelTrain}: cancel the last one (full refund). Each keep upgrade lets more troops wait in line (5, then 8, then 10).",
        "Enchantments (after you win Green Vale; always in Custom Battles): [[select:click|press {select} on]] one of your troops, or pick several, and choose Ice, Fire, Vampiric, Weakening or Boost above the unit bar. It goes on exactly the troops you picked; each pays its own price. Choose it again to upgrade them (3 levels). Not enough gold for all? As many as you can pay for get it. Enchanted troops wear their element’s colours.",
        "Rally flags: hold {#ShiftLeft} and [[command:right-click|press {command} on]] the ground to add one (up to 4); new troops are shared out between your flags in turn. [[select:Drag|Hold {select} on]] a flag to move it; [[command:right-click|press {command} on]] a flag to take it away.",
        "[[pad:Attack: {orderAttack}. Defend: {orderDefend}. Rally: {orderRally}. Retreat: {orderRetreat}.|{orderAttack}: Attack, Defend, Rally and Retreat.]]",
        "{attackArea}: attack. Circle some enemy troops and [[select:click|press {select}]]: your troops go after exactly those, then the circle goes away. {defendArea}: defend an area (it stays until you give another order). Circle size: {wheel}. Cancel: {command}. Works on the selected troops, or everyone.",
        "{drawArea}: draw an area to defend. Hold {select} and draw any shape; your troops guard the inside and hold any flags in it. {drawArea} again or {command} cancels.",
        "Groups: select troops and hold {#ShiftLeft} and press {group1} (or {group2}, {group3}, {group4}) to save them as a group. Press {group1} to select that group again (twice to look at it). The group buttons at the top left do the same ({#ShiftLeft} and {select} saves).",
        "Archers and mages keep their distance: if an enemy troop gets too close they step back and keep shooting.",
        "{selectAll}: select your whole army. {control}: take control of one unit, then steer it with {panUp+panLeft+panDown+panRight}.",
        "{panUp+panLeft+panDown+panRight}: move the camera. Zoom: {wheel}. {keepView*}: back to your keep. {clearSel}: clear your selection.",
        "{upgradeKeep}: upgrade keep. {minimap}: minimap. {speed}: 1× or 2× speed."
      ],
      "tips": [
        "Lose too many Miners and your gold dries up.",
        "Archers are weak up close. Keep Footmen in front of them: their shields stop a lot of each arrow.",
        "Hold a flag to heal between fights."
      ]
    },
    width: W, height: H,
    pixelated: true,
    hideHostTitle: true,
    subtitleBottom: '19%',
    icon: {
      rows: ['...#BBBBBB.', '...#BGBBGB.', '...#BBGGBB.', '...#BGBBGB.', '...#BBBBBB.', '...#B.BB.B.', '...#.......', '...#.......', '...#.......', '..###......'],
      palette: { B: '#2f56b8', G: '#ebbb3c' },
    },
    achievements: [
      {"id":"first-win","name":"First Victory","desc":"Win a battle."},
      {"id":"three-stars","name":"Flawless Command","desc":"Win a battle with 3 stars."},
      {"id":"all-flags","name":"Flag Collector","desc":"Hold every flag on the map at once."},
      {"id":"puppet","name":"Hands On","desc":"Take control of one of your troops (T)."},
      {"id":"hard-win","name":"Iron General","desc":"Win a battle on Hard."},
      {"id":"campaign","name":"Campaign Hero","desc":"Win every battle of Chapter 1."},
      {"id":"chapter2","name":"Warlord’s Bane","desc":"Win every battle of Chapter 2."},
    ],
    uses: ['pause'],
    // (K5-K) controller: A picks, B orders (K5-J). LT / RT zoom and size circles.
    pad: { 2: 'attackArea', 3: 'defendArea', 10: 'key:ShiftLeft', 11: 'keepView', 12: 'group1', 15: 'group2', 13: 'group3', 14: 'group4' },
    padWheels: {
      4: { title: 'Train', items: [['unitMiner', 'Miner'], ['unit1', 'Footman'], ['unit2', 'Archer'], ['unit4', 'Mage'], ['unit5', 'Catapult'], ['unit6', 'Knight'], ['unit7', 'Healer'], ['unit8', 'Horse Archer'], ['unit9', 'Berserker'], ['unit10', 'Crossbow'], ['unit11', 'Bomber'], ['unit12', 'Bannerman'], ['unit13', 'Golem']] },
      5: { title: 'Orders', items: [['orderAttack', 'Attack'], ['selectAll', 'Pick everyone'], ['orderDefend', 'Defend'], ['drawArea', 'Draw an area'], ['orderRetreat', 'Retreat'], ['clearSel', 'Pick no one'], ['orderRally', 'Rally'], ['control', 'Control / let go']] },
      8: { title: 'More', items: [['upgradeKeep', 'Upgrade keep'], ['speed', 'Game speed'], ['minimap', 'Minimap'], ['cancelTrain', 'Cancel last']] },
    },
    padNormal: 'The left stick moves the camera, the right stick is a free cursor. The d-pad picks your groups.',
    padStyles: [ // (K5-Q)
      { id: 'commander', name: 'Commander', info: 'The cursor rests in the middle of the screen: move the camera to point. Tilt the right stick to reach out (to the bar, too); let go and it springs back.', home: 'spring' },
      { id: 'quick', name: 'Quick train', info: 'The d-pad trains: up Miner, right Footman, down Archer, left Mage. The {4} wheel has the other troops, and your groups are on the {8} wheel.',
        pad: { 2: 'attackArea', 3: 'defendArea', 10: 'key:ShiftLeft', 11: 'keepView', 12: 'unitMiner', 15: 'unit1', 13: 'unit2', 14: 'unit4' },
        padWheels: {
          4: { title: 'Train', items: [['unit5', 'Catapult'], ['unit6', 'Knight'], ['unit7', 'Healer'], ['unit8', 'Horse Archer'], ['cancelTrain', 'Cancel last'], ['unit9', 'Berserker'], ['unit10', 'Crossbow'], ['unit11', 'Bomber'], ['unit12', 'Bannerman'], ['unit13', 'Golem']] },
          5: { title: 'Orders', items: [['orderAttack', 'Attack'], ['selectAll', 'Pick everyone'], ['orderDefend', 'Defend'], ['drawArea', 'Draw an area'], ['orderRetreat', 'Retreat'], ['clearSel', 'Pick no one'], ['orderRally', 'Rally'], ['control', 'Control / let go']] },
          8: { title: 'More', items: [['upgradeKeep', 'Upgrade keep'], ['speed', 'Game speed'], ['minimap', 'Minimap'], ['group1', 'Group 1'], ['group2', 'Group 2'], ['group3', 'Group 3'], ['group4', 'Group 4']] },
        } },
    ],
    actions: [
      { id: 'select', label: 'Select / press buttons', keys: ['Mouse0', null] },
      { id: 'command', label: 'Move / attack / set rally flag', keys: ['Mouse2', null] },
      { id: 'unitMiner', label: 'Train a Miner', keys: ['Digit1', 'Numpad1'] },
      { id: 'unit1', label: 'Send unit 1 (Footman)', keys: ['Digit2', 'Numpad2'] },
      { id: 'unit2', label: 'Send unit 2 (Archer)', keys: ['Digit3', 'Numpad3'] },
      { id: 'unit4', label: 'Send a Mage', keys: ['Digit4', 'Numpad4'] }, // (K5-E: the Spearman is gone, so these moved down one)
      { id: 'unit5', label: 'Send a Catapult', keys: ['Digit5', 'Numpad5'] },
      { id: 'unit6', label: 'Send a Knight', keys: ['Digit6', 'KeyG'] },
      { id: 'unit7', label: 'Send unit 7 (Healer)', keys: ['KeyH', null] },
      { id: 'unit8', label: 'Send unit 8 (Horse Archer)', keys: ['KeyB', null] },
      { id: 'unit9', label: 'Send unit 9 (Berserker)', keys: ['KeyY', null] },
      { id: 'unit10', label: 'Send unit 10 (Crossbow)', keys: ['KeyI', null] },
      { id: 'unit11', label: 'Send unit 11 (Bomber)', keys: ['KeyO', null] },
      { id: 'unit12', label: 'Send unit 12 (Bannerman)', keys: ['KeyJ', null] },
      { id: 'unit13', label: 'Send unit 13 (Golem)', keys: ['KeyL', null] },
      { id: 'orderAttack', label: 'Order: Attack', keys: ['KeyZ', null] },
      { id: 'orderDefend', label: 'Order: Defend', keys: ['KeyX', null] },
      { id: 'orderRally', label: 'Order: Rally', keys: ['KeyC', null] },
      { id: 'orderRetreat', label: 'Order: Retreat', keys: ['KeyV', null] },
      { id: 'selectAll', label: 'Select whole army', keys: ['KeyF', null] },
      { id: 'keepView', label: 'Jump to your keep', keys: ['KeyK', 'Home'] }, // (K5-G: was Space)
      { id: 'clearSel', label: 'Clear your selection', keys: ['Space', null] }, // (K5-G)
      { id: 'panUp', label: 'Camera up', keys: ['KeyW', 'ArrowUp'] },
      { id: 'panDown', label: 'Camera down', keys: ['KeyS', 'ArrowDown'] },
      { id: 'panLeft', label: 'Camera left', keys: ['KeyA', 'ArrowLeft'] },
      { id: 'panRight', label: 'Camera right', keys: ['KeyD', 'ArrowRight'] },
      { id: 'start', label: 'Start battle (campaign screen)', keys: ['Enter', null] },
      { id: 'upgradeKeep', label: 'Upgrade your keep', keys: ['KeyU', null] },
      { id: 'control', label: 'Take control of the selected unit (WASD moves it) / let go', keys: ['KeyT', null] },
      { id: 'cancelTrain', label: 'Cancel the last unit in training (full refund)', keys: ['Backspace', null] },
      { id: 'minimap', label: 'Show / hide minimap', keys: ['KeyM', null] },
      { id: 'speed', label: 'Game speed 1× / 2×', keys: ['KeyN', null] },
      { id: 'attackArea', label: 'Attack: circle enemy troops, your troops go after them', keys: ['KeyQ', null] },
      { id: 'defendArea', label: 'Defend Area: troops guard a circle and fight what comes in', keys: ['KeyE', null] },
      { id: 'drawArea', label: 'Draw an area to defend', keys: ['KeyR', null] },
      { id: 'group1', label: 'Group 1: select (or save it, with Shift)', keys: ['Digit7', 'Numpad7'] },
      { id: 'group2', label: 'Group 2: select (or save it, with Shift)', keys: ['Digit8', 'Numpad8'] },
      { id: 'group3', label: 'Group 3: select (or save it, with Shift)', keys: ['Digit9', 'Numpad9'] },
      { id: 'group4', label: 'Group 4: select (or save it, with Shift)', keys: ['Digit0', 'Numpad0'] },
      { id: 'zoomIn', label: 'Zoom in', keys: ['Equal', 'NumpadAdd'] },
      { id: 'zoomOut', label: 'Zoom out', keys: ['Minus', 'NumpadSubtract'] },
    ],
    progress(save) {
      const p = loadProgress(save), n = p.beaten.length;
      return n >= BW.MAPS.length ? 'Both chapters complete! ★' : 'Battle ' + (n + 1) + ' of ' + BW.MAPS.length + ' · ' + unlockedUnits(p).length + ' units';
    },

    create(ctx) {
      const inp = ctx.input;
      const world = document.createElement('canvas');
      const wg = world.getContext('2d');
      let prog = loadProgress(ctx.save);
      // Zoom: z screen pixels per world pixel. The visible world area is vw x vh.
      let z = prog.zoom, vw = W / z, vh = H / z;
      let padL = 0, padT = 0, soil = '#15110e'; // (K11-W: on a phone the field goes on to every edge of the screen: this much more to the left and at the top)
      const setWorldSize = () => {
        const B = ctx.bleed || { l: 0, t: 0, r: 0, b: 0 }; vw = W / z; vh = H / z; padL = Math.ceil(B.l / z); padT = Math.ceil(B.t / z);
        world.width = Math.ceil(vw) + padL + Math.ceil(B.r / z); world.height = Math.ceil(vh) + padT + Math.ceil(B.b / z); wg.setTransform(1, 0, 0, 1, padL, padT);
      };
      setWorldSize();
      let speed = 1, lastClick = null, hintTop = H;
      let mode = 'campaign';
      let selMap = firstNew(prog), chapter = BW.chapterOf(BW.MAPS[selMap]);
      let s = null, terrain = null, ended = false;
      const cam = { x: 0, y: 0 };
      let selection = new Set();
      const areaFlash = new Map(); // (K3-M) area group -> until when it shows bright after you order it
      let drawing = null, groups = [], groupTap = { i: -1, t: -9 }; // R: the shape being drawn; your saved groups (K3-G)
      let aiming = null, aimR = Math.max(BW.AREA.min, Math.min(BW.AREA.max, +ctx.save.get('areaR') || BW.AREA.start)); // Q / E circle
      let drag = null;
      let hits = [];
      let hover = null;
      const msgs = [], fx = [], beams = [], marks = [], floats = [];
      const sndT = {}, sayT = {};
      const thumbs = {};
      let t = 0;

      const checkPalette = () => {
        const mode = KP.settings.get('video.colorblind');
        BW.setPalette(mode, mode === 'off' ? null : ctx.palette());
      };
      checkPalette();
      ctx.audio.music.play('kingdom');

      function thumb(map) {
        if (thumbs[map.id]) return thumbs[map.id];
        const terr = BW.buildTerrain(map);
        thumbs[map.id] = terr;
        return terr;
      }

      /* ================= campaign screen ================= */
      function drawCampaign(g) {
        hits = [];
        g.fillStyle = '#211b17'; g.fillRect(0, 0, W, H);
        const vg = g.createRadialGradient(W / 2, 0, 50, W / 2, 0, 700);
        vg.addColorStop(0, '#3d3129'); vg.addColorStop(1, '#1a1512');
        g.fillStyle = vg; g.fillRect(0, 0, W, H);
        // (K11-Q) upright on a phone: one column (list, then the map's details, then difficulty and the buttons), in the middle
        const tl = H > W, TX = tl ? Math.round((W - 500) / 2) : 0, TY = tl ? Math.max(0, Math.round((H - 840) / 2)) : 0; /* (K11-S: packed closer, so it is all drawn bigger) */
        g.save(); g.translate(TX, TY);
        g.save(); g.shadowColor = '#6b4a12'; g.shadowOffsetY = 3;
        text(g, 'BANNER WAR', 40, 44, SERIF(38), '#f4c542');
        g.restore();
        text(g, 'Pick a battle. Win to unlock new troops.', 42, 76, FONT(15, 500), '#c9b48f');

        // (K5-S) the chapters
        BW.CHAPTERS.forEach((c, k) => {
          const x = 262 + k * 100, y = tl ? 18 : 22, w = 96, h = tl ? 48 : 40, on = chapter === c.id, first = BW.MAPS.findIndex((m) => BW.chapterOf(m) === c.id), open = mapOpen(prog, first), done = BW.MAPS.filter((m) => BW.chapterOf(m) === c.id && prog.beaten.includes(m.id)).length, all = BW.MAPS.filter((m) => BW.chapterOf(m) === c.id).length;
          panel(g, x, y, w, h, { top: on ? '#4a3a2a' : '#2e2721', border: on ? '#f4c542' : hover && hover.id === 'chap' + c.id ? '#d8b26a' : '#8c6a3a', bw: on ? 3 : 2 });
          text(g, c.name, x + w / 2, y + (tl ? 17 : 14), FONT(13, 800), open ? '#f3e6c8' : '#8a7a66', 'center');
          text(g, open ? done + ' / ' + all + (done === all ? ' ★' : '') : 'locked', x + w / 2, y + (tl ? 35 : 30), FONT(tl ? 12 : 10, 700), open ? '#c9b48f' : '#8a7a66', 'center');
          hits.push({ id: 'chap' + c.id, x, y, w, h, fn: () => { chapter = c.id; if (BW.chapterOf(BW.MAPS[selMap]) !== c.id) { const i = BW.MAPS.findIndex((m, j) => BW.chapterOf(m) === c.id && mapOpen(prog, j) && !prog.beaten.includes(m.id)); if (i >= 0) selMap = i; else if (open) selMap = first; } } });
        });
        BW.MAPS.filter((m) => BW.chapterOf(m) === chapter).forEach((m, row) => {
          const i = BW.MAPS.indexOf(m);
          const x = 40, y = (tl ? 92 : 98) + row * (tl ? 65 : 69), w = 420, h = tl ? 61 : 64, open = mapOpen(prog, i), sel = i === selMap;
          panel(g, x, y, w, h, { top: sel ? '#4a3a2a' : '#2e2721', border: sel ? '#f4c542' : '#8c6a3a', bw: sel ? 3 : 2 });
          const tc = thumb(m), tw = Math.min(110, Math.round((56 * m.w) / m.h)), th = Math.round((tw * m.h) / m.w);
          g.imageSmoothingEnabled = true;
          g.drawImage(tc, x + 8, y + (h - th) / 2, tw, th);
          if (!open) { g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x + 8, y + (h - th) / 2, tw, th); }
          text(g, (row + 1) + '. ' + m.name, x + 130, y + 16, SERIF(18), open ? '#f3e6c8' : '#8a7a66');
          text(g, 'Size ' + m.w + '×' + m.h + ' · ' + m.flags.length + ' flags · ' + (m.mode && m.mode.kind === 'hold' ? 'hold ' + Math.floor(m.time / 60) + ':' + String(m.time % 60).padStart(2, '0') : Math.round(m.time / 60) + ' min'), x + 130, y + 36, FONT(13, 500), '#c9b48f');
          const best = prog.best[m.id];
          const status = !open ? '🔒 Win the battle before this' : best ? '★'.repeat(best.stars) + '☆'.repeat(3 - best.stars) + '  won' : 'New!';
          text(g, status, x + 130, y + 53, FONT(13), !open ? '#8a7a66' : best ? '#f4c542' : '#7ec8ff');
          if (open) hits.push({ x, y, w, h, fn: () => { selMap = i; }, tip: null });
        });

        // details
        const m = BW.MAPS[selMap], dx = tl ? 35 : 490, dy = tl ? 420 : 100;
        panel(g, dx, dy, 430, tl ? 290 : 340);
        const tc = thumb(m), tw = 410, th = Math.min(tl ? 90 : 140, Math.round((tw * m.h) / m.w)), tw2 = Math.round((th * m.w) / m.h);
        g.imageSmoothingEnabled = true;
        g.drawImage(tc, dx + 10 + (tw - tw2) / 2, dy + 10, tw2, th);
        const sc = tw2 / m.w, ox = dx + 10 + (tw - tw2) / 2, oy = dy + 10;
        for (const [fx2, fy2] of m.flags) { g.fillStyle = '#fff'; g.fillRect(ox + fx2 * sc - 2, oy + fy2 * sc - 5, 2, 8); g.fillRect(ox + fx2 * sc, oy + fy2 * sc - 5, 5, 3); }
        g.fillStyle = BW.teamColor('blue').main; g.fillRect(ox + m.keeps.blue[0] * sc - 5, oy + m.keeps.blue[1] * sc - 5, 10, 10);
        g.fillStyle = BW.teamColor('red').main; g.fillRect(ox + m.keeps.red[0] * sc - 5, oy + m.keeps.red[1] * sc - 5, 10, 10);
        g.imageSmoothingEnabled = false;
        text(g, m.name, dx + 14, dy + th + 30, SERIF(20), '#f3e6c8');
        if (m.rule) fitText(g, m.rule, dx + 14, dy + th + 48, 12, 800, 402, '#ffd84a');
        wrap(g, m.desc, dx + 14, dy + th + (m.rule ? 64 : 54), 400, m.rule ? 15 : 18, FONT(m.rule ? 12 : 14, 500), '#d8c7a5');
        fitText(g, 'Enemy: ' + m.enemyRoster.map((t2) => BW.UNITS[t2].name).join(', '), dx + 14, dy + th + 97, 13, 600, 402, '#e08a8a');
        const gets = [].concat(m.unlock || []).filter((t2) => !unlockedUnits(prog).includes(t2) || prog.beaten.includes(m.id)); // (K6-K)
        text(g, gets.length ? 'Win to unlock: ' + gets.map((t2) => BW.UNITS[t2].name).join(', ') + (m.id === BW.ENCHANT_UNLOCK ? ' and enchantments' : '') : m.unlock ? 'You already have its unit: ' + [].concat(m.unlock).map((t2) => BW.UNITS[t2].name).join(', ') : BW.chapterOf(m) !== BW.chapterOf(BW.MAPS[selMap + 1] || m) ? 'The last battle of ' + BW.CHAPTERS[BW.chapterOf(m) - 1].name + ': win to open the next' : 'Win to open ' + BW.MAPS[selMap + 1].name, dx + 14, dy + th + 114, FONT(13, 600), '#9fd28a');
        // your army
        const have = unlockedUnits(prog);
        text(g, 'Your army', dx + 14, dy + th + 134, FONT(12, 700), '#c9b48f');

        // difficulty + start
        if (!tl) text(g, 'Difficulty', 40, 452, FONT(13, 700), '#c9b48f');
        ['easy', 'normal', 'hard'].forEach((d, i) => {
          const x = 40 + i * (tl ? 142 : 104), y = tl ? 718 : 466, w = tl ? 136 : 96, h = tl ? 48 : 40, on = prog.difficulty === d;
          panel(g, x, y, w, h, { top: on ? '#8b1e1e' : '#2e2721', bottom: on ? '#5a1010' : '#15110e', border: on ? '#f4c542' : '#8c6a3a' });
          text(g, BW.DIFFICULTY[d].name, x + w / 2, y + h / 2, FONT(15), on ? '#fbe9b7' : '#e6d6b8', 'center');
          hits.push({ x, y, w, h, fn: () => { prog.difficulty = d; ctx.save.set('progress', prog); } });
        });
        const bx = tl ? 253 : 740, by = tl ? 774 : 452, bw = tl ? 207 : 180, bh = tl ? 60 : 56, hov = hover && hover.id === 'start';
        panel(g, bx, by, bw, bh, { top: hov ? '#c23a2e' : '#a3262a', bottom: '#5e1414', border: '#f4c542', bw: 3 });
        text(g, '⚔ Start battle', bx + bw / 2, by + bh / 2, FONT(19), '#fff6dc', 'center');
        hits.push({ id: 'start', x: bx, y: by, w: bw, h: bh, fn: () => startBattle() });
        // Custom Battle (K3-H): your own rules on any map; it doesn't count for the campaign
        { const cx = tl ? 40 : 545, hov2 = hover && hover.id === 'custom';
          const cw = tl ? 207 : 180; panel(g, cx, by, cw, bh, { top: hov2 ? '#4a3a2a' : '#2e2721', border: '#f4c542', bw: 2 });
          text(g, '⚙ Custom Battle', cx + cw / 2, by + 22, FONT(17), '#fff6dc', 'center');
          text(g, 'your own rules, any map', cx + cw / 2, by + 42, FONT(tl ? 13 : 11, 600), '#c9b48f', 'center');
          hits.push({ id: 'custom', x: cx, y: by, w: cw, h: bh, fn: openCustom }); }
        if (!tl) text(g, km('{panUp+panLeft+panDown+panRight} camera · [[pad:wheel|{wheel}]] zoom · [[select:drag|hold {select}]] to select · [[select:double-click|{select} twice:]] a type · [[command:right-click|{command}]] move/attack · {unitMiner+unit1+unit2}[[pad: ...|]] troops · {orderAttack+orderDefend+orderRally+orderRetreat} orders · {upgradeKeep} keep · {speed} speed'),
          W / 2, 528, FONT(11, 500), '#9c8a6e', 'center');
        g.restore(); if (TX || TY) for (const q of hits) { q.x += TX; q.y += TY; }
        return { have, x: dx + 14 + TX, y: dy + th + 142 + TY };
      }

      /* ---------------- Custom Battle window (K3-H) ---------------- */
      let customBox = null;
      function openCustom() {
        if (customBox) return;
        const h = KP.h, C = BW.CUSTOM;
        let c = BW.cleanCustom(ctx.save.get('custom', null) || BW.customDefaults(BW.MAPS[selMap].id));
        const body = h('div', { class: 'bw-custom', style: 'display:flex;flex-direction:column;gap:.7rem' });
        const nar = globalThis.innerWidth < 600, cell = nar ? 'width:3.5rem;padding:.4rem .3rem;font-size:.95rem' : 'width:5.5rem'; // (K11-S) on a phone the unit table fits the screen
        const num = (val, lim, on, step, st2) => { const i = h('input', { type: 'number', min: lim[0], max: lim[1], step: step || 1, value: val, class: 'select', style: st2 || 'width:5.5rem' }); i.addEventListener('change', () => { on(i.value); render(); }); return i; };
        const sel = (val, opts, on) => { const i = h('select', { class: 'select', style: nar ? 'max-width:11rem' : '' }, opts.map(([v, l]) => h('option', { value: v, selected: String(v) === String(val) }, l))); i.addEventListener('change', () => { on(i.value); render(); }); return i; };
        const chk = (val, on, dis) => { const i = h('input', { type: 'checkbox', checked: !!val, disabled: !!dis, style: nar ? 'width:1.6rem;height:1.6rem' : '' }); i.addEventListener('change', () => { on(i.checked); render(); }); return i; };
        const row = (label, ...kids) => h('label', { style: 'display:flex;align-items:center;gap:.5rem;justify-content:space-between;min-width:14rem' }, h('span', {}, label), h('span', { style: 'display:flex;gap:.4rem;align-items:center' }, ...kids));
        const xs = (list) => list.map((v) => [v, v + '×']);
        function render() {
          c = BW.cleanCustom(c); ctx.save.set('custom', c);
          const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(16rem,1fr));gap:.45rem 1.4rem' },
            row('Map', sel(c.mapId, BW.MAPS.map((m) => [m.id, m.name + ' (' + m.w + '×' + m.h + ', ' + m.flags.length + ' flags)']), (v) => { const old = c; c = BW.customDefaults(v); Object.assign(c, { difficulty: old.difficulty, train: old.train, income: old.income, gold: old.gold, keep: old.keep }); for (const t2 of Object.keys(c.units)) Object.assign(c.units[t2], { cost: old.units[t2].cost, you: old.units[t2].you, youStart: old.units[t2].youStart, enemyStart: old.units[t2].enemyStart }); })),
            row('Enemy skill', sel(c.difficulty, Object.keys(BW.DIFFICULTY).map((d) => [d, BW.DIFFICULTY[d].name]), (v) => { c.difficulty = v; })),
            row('Time limit (minutes)', num(c.time, C.time, (v) => { c.time = v; })),
            row('Army size limit', num(c.cap, C.cap, (v) => { c.cap = v; })),
            row('Training speed', sel(c.train, xs(C.train), (v) => { c.train = +v; })),
            row('Gold from your keep', sel(c.income, xs(C.income), (v) => { c.income = +v; })),
            row('Your starting gold', num(c.gold.blue, C.gold, (v) => { c.gold.blue = v; }, 50)),
            row('Enemy starting gold', num(c.gold.red, C.gold, (v) => { c.gold.red = v; }, 50)),
            row('Your keep level', sel(c.keep.blue, [[0, 'Normal'], [1, 'Upgraded once'], [2, 'Upgraded twice']], (v) => { c.keep.blue = +v; })),
            row('Enemy keep level', sel(c.keep.red, [[0, 'Normal'], [1, 'Upgraded once'], [2, 'Upgraded twice']], (v) => { c.keep.red = +v; })));
          const th = (t2) => h('th', { style: 'text-align:left;font-weight:700;padding:' + (nar ? '.2rem .15rem;font-size:.8rem' : '.2rem .5rem') }, t2);
          const table = h('table', { style: 'border-collapse:collapse;width:100%' },
            h('tr', {}, th('Unit'), th('Cost'), ...(nar ? ['You can buy', 'Foe can buy', 'You start', 'Foe starts'] : ['You can buy', 'Enemy can buy', 'You start with', 'Enemy starts with']).map(th)),
            Object.entries(c.units).map(([t2, u]) => { const st = BW.UNITS[t2], yours = BW.PLAYER_ROSTER.includes(t2), td = (...k) => h('td', { style: nar ? 'padding:.15rem;font-size:.9rem' : 'padding:.15rem .5rem' }, ...k);
              return h('tr', { title: st.info },
                td(st.name + (yours ? '' : nar ? ' (foe)' : ' (enemy army)')),
                td(num(u.cost, C.cost, (v) => { u.cost = v; }, 25, cell)),
                td(yours ? chk(u.you, (v) => { u.you = v; }) : h('span', { class: 'dim', title: 'You have no card for this unit' }, '—')),
                td(chk(u.enemy, (v) => { u.enemy = v; })),
                td(num(u.youStart, C.start, (v) => { u.youStart = v; }, 1, cell)),
                td(num(u.enemyStart, C.start, (v) => { u.enemyStart = v; }, 1, cell))); }));
          const yours = Object.values(c.units).some((u, i) => u.you && !BW.UNITS[Object.keys(c.units)[i]].worker), theirs = Object.entries(c.units).some(([t2, u]) => u.enemy && !BW.UNITS[t2].worker);
          const warn = !yours || !theirs ? h('p', { style: 'color:#ff9a8a;margin:0' }, !yours ? 'You can\u2019t buy any fighting units: you can only win with the troops you start with.' : 'The enemy can\u2019t buy any fighting units.') : null;
          body.replaceChildren(
            h('p', { class: 'dim', style: 'margin:0' }, 'Set your own rules. Custom Battles don\u2019t count for the campaign (no stars or unlocks), and every unit is open to you here. Your rules are remembered.'),
            grid, h('h3', { style: 'margin:.3rem 0 0' }, 'Units'), table, ...(warn ? [warn] : []));
        }
        render();
        customBox = KP.ui.modal({ title: 'Custom Battle', body, wide: true, onClose: () => { customBox = null; },
          buttons: [
            { label: 'Reset to normal rules', onClick: () => { c = BW.customDefaults(c.mapId); render(); return false; } },
            { label: 'Cancel' },
            { label: '⚔ Start Custom Battle', kind: 'primary', onClick: () => { const rules = BW.cleanCustom(c); ctx.save.set('custom', rules); setTimeout(() => startBattle(rules), 0); } },
          ] });
      }

      function wrap(g, str, x, y, maxW, lh, font, col) {
        g.font = font;
        let line = '', yy = y;
        for (const word of str.split(' ')) {
          const test = line ? line + ' ' + word : word;
          if (mw(g, test) > maxW && line) { text(g, line, x, yy, font, col); line = word; yy += lh; } else line = test;
        }
        if (line) text(g, line, x, yy, font, col);
      }

      /* ================= battle ================= */
      // custom: the rules of a Custom Battle (K3-H), or nothing for the campaign battle you picked
      function startBattle(custom) {
        const map0 = BW.MAPS[selMap];
        ctx.save.set('progress', prog);
        s = custom ? BW.createBattle({ custom, seed: (Date.now() % 1e9) | 0 }) : BW.createBattle({ mapId: map0.id, difficulty: prog.difficulty, unlocked: unlockedUnits(prog), enchants: prog.beaten.includes(BW.ENCHANT_UNLOCK), seed: (Date.now() % 1e9) | 0 });
        const map = s.map;
        terrain = BW.buildTerrain(map);
        try { const o = document.createElement('canvas'); o.width = o.height = 1; const q = o.getContext('2d'); q.drawImage(terrain, 0, 0, 24, 24, 0, 0, 1, 1); const p = q.getImageData(0, 0, 1, 1).data; soil = 'rgb(' + p[0] + ',' + p[1] + ',' + p[2] + ')'; } catch (e) { soil = '#15110e'; } // (the ground past the map's edge)
        const k = s.teams.blue.keep;
        cam.x = k.x - vw * 0.3; cam.y = k.y - vh / 2;
        clampCam();
        selection = new Set(); drawing = null; groups = Array.from({ length: BW.GROUPS }, () => []);
        mode = 'battle';
        ended = false;
        speed = 1;
        ctx.audio.music.play(BATTLE_TRACK);
        ctx.say(!s.mode && s.map.rule && !s.custom ? s.map.rule : s.mode ? { hold: 'They come out of the dark! Hold until sunrise.', score: 'To the banners! Every flag we hold brings us closer.', boss: 'The Iron Warlord is here. Bring him down!' }[s.mode.kind] : 'Hold our keep and break theirs! Take the flags for more gold.', { speaker: 'Herald' });
        msg(map.name + ' — ' + BW.DIFFICULTY[prog.difficulty].name);
      }

      function clampCam() {
        const m = s.map;
        // The camera may go up to half a screen past each edge of the map. Zoomed out so far that the whole map fits
        // (K3-M), the map sits in the middle.
        cam.x = vw >= m.w ? (m.w - vw) / 2 : Math.max(-vw / 2, Math.min(m.w - vw / 2, cam.x));
        const top = TOP / z, room = vh - top - BOT / z;
        cam.y = room >= m.h ? -top + (m.h - room) / 2 : Math.max(-vh / 2 - top, Math.min(m.h - vh / 2 + BOT / z, cam.y));
      }
      const toWorld = (mx, my) => ({ x: cam.x + mx / z, y: cam.y + my / z });
      // Zoom in or out smoothly, keeping the world point under (sx, sy) on screen still under it.
      let zTarget = z, zAnchor = null;
      function zoomBy(step, sx, sy) {
        const i = BW.ZOOMS.indexOf(zTarget), ni = Math.max(0, Math.min(BW.ZOOMS.length - 1, i + step));
        if (ni === i) return;
        zTarget = BW.ZOOMS[ni];
        zAnchor = { sx, sy };
        prog.zoom = zTarget; ctx.save.set('progress', prog);
      }
      function animateZoom(dt) {
        if (z === zTarget) return;
        const a = zAnchor || { sx: W / 2, sy: (H - BOT) / 2 };
        const before = toWorld(a.sx, a.sy);
        z += (zTarget - z) * Math.min(1, dt * 12);
        if (Math.abs(zTarget - z) < 0.01) z = zTarget;
        setWorldSize();
        cam.x = before.x - a.sx / z; cam.y = before.y - a.sy / z;
        clampCam();
      }
      // Smooth camera: WASD speeds it up and slows it down gently; jumps (keep, minimap) glide there.
      const camVel = { x: 0, y: 0 };
      let glide = null;
      function glideTo(x, y) { glide = { x: x - vw / 2, y: y - vh / 2 }; }
      function toggleSpeed() {
        speed = speed === 1 ? 2 : 1;
        msg('Game speed ' + speed + '×');
      }
      function upgradeKeep() {
        const up = BW.nextKeepUpgrade(s, 'blue');
        const r = BW.upgradeKeep(s, 'blue');
        if (r.ok) return;
        msg(r.reason === 'max' ? 'Your keep is fully upgraded' : 'Not enough gold (' + up.cost + ' needed)', '#ffb4a8');
        sfx('err', 0.4, () => ctx.audio.play('error', { caption: false }));
      }
      function msg(str, col) { msgs.push({ str, t: 0, col: col || '#fff6dc' }); if (msgs.length > 3) msgs.shift(); }
      function sfx(name, gap, fn) { if ((sndT[name] || 0) > t) return; sndT[name] = t + gap; fn(); }
      const inView = (x, y, pad) => x > cam.x - pad && x < cam.x + vw + pad && y > cam.y - pad && y < cam.y + vh + pad;
      const isWorker = (u) => !!BW.UNITS[u.type].worker && !u.armed; // (K5-F: a miner told to fight is a troop)
      let minerPop = null; // (K5-F) the little pop-up on a miner you double-clicked: { id }
      let castlePop = false, planMode = null; // (K5-H) the castle's pop-up; the defense-plan mode: { types, i }
      const overOwnKeep = (p) => { const k = s.teams.blue.keep; return k.alive && Math.abs(p.x - k.x) < 24 && p.y > k.y - 54 && p.y < k.y + 4; };
      const keyOf = (a) => kl(a); // (K5-G: the key you play with)

      function spawn(type) {
        const r = BW.trySpawn(s, 'blue', type);
        if (r.ok) { sfx('spawn', 0.05, () => ctx.audio.tone({ freq: 520, type: 'triangle', dur: 0.08, vol: 0.08 })); return; }
        const why = { gold: 'Not enough gold', pop: 'Your army is full (troops in training count too)', queue: 'Training line is full (' + BW.queueMax(s, 'blue') + ' at a time; upgrade your keep for more)', locked: s.custom ? 'Not allowed in this Custom Battle' : 'Win more battles to unlock this unit' }[r.reason];
        if (why) { msg(why, '#ffb4a8'); sfx('err', 0.4, () => ctx.audio.play('error', { caption: false })); }
      }
      function cancel(index, type) {
        const r = type ? BW.cancelLastOf(s, 'blue', type) : BW.cancelTraining(s, 'blue', index);
        if (!r.ok) { msg(type ? 'No ' + BW.UNITS[type].name + ' in training' : 'Nothing in training', '#ffb4a8'); return; }
        msg(BW.UNITS[r.type].name + ' cancelled · +' + r.refund + ' gold back');
        sfx('cancel', 0.05, () => ctx.audio.tone({ freq: 440, slide: -200, type: 'triangle', dur: 0.1, vol: 0.06 }));
      }
      // ---------- taking control of one unit ----------
      function toggleControl() {
        const cur = BW.controlled(s, 'blue');
        if (cur) { BW.control(s, 'blue', null); msg('You let go of the ' + BW.UNITS[cur.type].name); return; }
        // the selected unit (or the one under the mouse)
        let u = s.units.find((v) => selection.has(v.id) && v.alive && !isWorker(v));
        if (!u && inp.mouse.inside) { const p = toWorld(inp.mouse.x, inp.mouse.y); const v = pickUnit(p.x, p.y, 'blue'); if (v && !isWorker(v)) u = v; }
        if (!u) { msg(kf('Select one of your troops first ([[select:click|press {select} on]] it), then press {control}'), '#ffb4a8'); return; }
        BW.control(s, 'blue', u.id);
        ctx.achieve('puppet');
        selection = new Set([u.id]);
        msg('You control a ' + BW.UNITS[u.type].name + kf(': {panUp+panLeft+panDown+panRight} to move, [[command:right-click|press {command} on]] an enemy to aim, {control} to let go'));
        sfx('ctrl', 0.1, () => { ctx.audio.tone({ freq: 523, type: 'square', dur: 0.08, vol: 0.06, filter: 2400 }); ctx.audio.tone({ freq: 784, type: 'square', dur: 0.1, vol: 0.06, filter: 2400, delay: 0.07 }); });
      }

      function giveOrder(k) {
        const ids = selection.size ? [...selection] : null;
        const n = BW.order(s, 'blue', ids, k);
        const label = ORDERS.find((o) => o.k === k).label;
        msg(ids ? label + ': ' + n + ' selected' : 'All troops: ' + label + '!');
        sfx('order', 0.1, () => ctx.audio.tone({ freq: 392, type: 'square', dur: 0.12, vol: 0.06, filter: 1400 }));
      }

      function hudHit(mx, my) {
        // First match wins: buttons are added before the big background areas they sit on.
        for (const h of hits) if (mx >= h.x && my >= h.y && mx < h.x + h.w && my < h.y + h.h) return h;
        return null;
      }

      function pickUnit(wx, wy, team) {
        let best = null, bd = 9;
        for (const u of s.units) {
          if (u.team !== team) continue;
          const d = Math.hypot(u.x - wx, u.y - 7 - wy);
          if (d < bd + u.radius) { bd = d; best = u; }
        }
        return best;
      }

      function finishDrag(mx, my) {
        const a = toWorld(drag.x0, drag.y0), b = toWorld(mx, my);
        if (drag.carry && selection.size && (Math.abs(mx - drag.x0) >= 6 || Math.abs(my - drag.y0) >= 6) && overOwnKeep(b)) { storeSel(); return; } // (K5-H: dropped on your castle)
        if (Math.abs(mx - drag.x0) < 6 && Math.abs(my - drag.y0) < 6) {
          const u = pickUnit(b.x, b.y, 'blue');
          if (!u && overOwnKeep(b)) { castlePop = !castlePop; minerPop = null; ctx.audio.tone({ freq: castlePop ? 520 : 400, type: 'triangle', dur: 0.06, vol: 0.06 }); return; } // (K5-H)
          if (u && BW.UNITS[u.type].worker) { // (K5-F) double-click a miner (working or fighting) for its pop-up
            if (lastClick && lastClick.id === u.id && t - lastClick.t < 0.4) { minerPop = { id: u.id }; lastClick = null; ctx.audio.tone({ freq: 560, type: 'triangle', dur: 0.06, vol: 0.06 }); }
            else { minerPop = null; if (!u.armed) msg(kf('Miners work on their own · [[select:double-click|press {select} twice on]] one to make it fight (or give it Boost)')); lastClick = { type: u.type, id: u.id, t }; }
            selection = new Set(u.armed ? [u.id] : []); return;
          }
          minerPop = null;
          // Double-click: select every unit of that type on screen.
          if (u && lastClick && lastClick.type === u.type && t - lastClick.t < 0.4) {
            selection = new Set(s.units.filter((v) => v.team === 'blue' && v.type === u.type && !isWorker(v) && inView(v.x, v.y, 0)).map((v) => v.id));
            const nm = BW.UNITS[u.type].name;
            msg(selection.size + ' ' + (selection.size === 1 ? nm : /man$/.test(nm) ? nm.replace(/man$/, 'men') : nm + 's') + ' selected');
            lastClick = null;
          } else {
            selection = new Set(u ? [u.id] : []);
            lastClick = u ? { type: u.type, t } : null;
          }
          if (u) sfx('sel', 0.05, () => ctx.audio.tone({ freq: 660, type: 'triangle', dur: 0.05, vol: 0.06 }));
          return;
        }
        const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
        selection = new Set(s.units.filter((u) => u.team === 'blue' && !isWorker(u) && u.x >= x0 && u.x <= x1 && u.y - 7 >= y0 && u.y - 7 <= y1).map((u) => u.id));
        if (selection.size) { msg(selection.size + ' selected'); sfx('sel', 0.05, () => ctx.audio.tone({ freq: 660, type: 'triangle', dur: 0.05, vol: 0.06 })); }
      }

      // (K5-H) send the picked troops into the castle
      function storeSel() {
        const n = BW.storeOrder(s, 'blue', [...selection]);
        if (!n) { msg('Those can’t go in', '#ffb4a8'); return; }
        const room = BW.castleRoom(s, 'blue');
        msg(n + (n === 1 ? ' troop' : ' troops') + ' going into the castle' + (n > room ? ' (room for ' + room + ': the rest wait outside)' : ''), '#9fd0ff');
        selection = new Set(); ctx.audio.tone({ freq: 392, type: 'triangle', dur: 0.08, vol: 0.06 }); ctx.audio.tone({ freq: 330, type: 'triangle', dur: 0.1, vol: 0.05, delay: 0.07 });
      }
      // (K5-H) the defense plan: one post for each type, clicked on the map in turn
      function startPlan() {
        const B = s.teams.blue, inside = [...new Set(B.stored.map((u) => u.type))];
        const types = inside.length ? inside : B.roster.filter((t2) => !BW.UNITS[t2].worker);
        planMode = { types, i: 0 }; castlePop = false; aiming = null; drawing = null; selection = new Set();
        msg(kf('Defense plan: [[select:click|press {select}]] where each type should defend'), '#9fd0ff');
      }
      function planNext(skip) {
        planMode.i++;
        if (planMode.i >= planMode.types.length) { planMode = null; castlePop = true; msg('Defense plan saved', '#9fe3a0'); ctx.audio.tone({ freq: 660, type: 'triangle', dur: 0.1, vol: 0.06 }); }
        else if (!skip) ctx.audio.tone({ freq: 520, type: 'triangle', dur: 0.06, vol: 0.05 });
      }
      function command(mx, my) {
        const p = toWorld(mx, my);
        const foe = pickUnit(p.x, p.y, 'red');
        const rk = s.teams.red.keep;
        const keepHit = rk.alive && Math.abs(p.x - rk.x) < 24 && p.y > rk.y - 54 && p.y < rk.y + 4;
        const target = foe || (keepHit ? rk : null);
        if (selection.size && !target && overOwnKeep(p)) { storeSel(); return; } // (K5-H: into the castle)
        if (selection.size && target) {
          BW.focus(s, 'blue', [...selection], target);
          marks.push({ x: target.x, y: target.y, t: 0, col: '#ff5a4a' });
        } else if (selection.size) {
          BW.order(s, 'blue', [...selection], 'move', p.x, p.y);
          marks.push({ x: p.x, y: p.y, t: 0, col: '#7dff8a' });
        } else {
          BW.setRally(s, 'blue', p.x, p.y);
          marks.push({ x: p.x, y: p.y, t: 0, col: '#7ec8ff' });
          msg('Rally flag moved. Troops on Rally gather here.');
        }
        sfx('cmd', 0.05, () => ctx.audio.tone({ freq: 440, type: 'triangle', dur: 0.06, vol: 0.06 }));
      }

      let flagDrag = null, flagStart = null; // index and original position, in case a touch is interrupted
      // Is the mouse on the rally flag? (a generous box round the pole and banner)
      // which rally flag is under the mouse (-1 = none)
      function overFlag(mx, my) { const p = toWorld(mx, my); return s.teams.blue.rallies.findIndex((r) => p.x > r.x - 5 && p.x < r.x + 12 && p.y > r.y - 18 && p.y < r.y + 4); }
      function miniRect() {
        const m = s.map, mw = 150, mh = 58, sc = Math.min(mw / m.w, mh / m.h);
        const w = m.w * sc, h = m.h * sc;
        return { x: W - 6 - w, y: H - 4 - h, w, h, sc };
      }
      function miniJump(mx, my) {
        const r = miniRect();
        glide = null;
        cam.x = (mx - r.x) / r.sc - vw / 2;
        cam.y = (my - r.y) / r.sc - vh / 2;
        clampCam();
      }
      const miniToWorld = (mx, my) => { const r = miniRect(); return { x: (mx - r.x) / r.sc, y: (my - r.y) / r.sc }; };

      // (K5-R) all the troops you picked, at once: as many as you can pay for
      function enchantMany(list, kind) {
        const r = BW.enchantMany(s, 'blue', list.map((u) => u.id), kind);
        if (r.ok) {
          msg(r.count + (r.count === 1 ? ' troop: ' : ' troops: ') + BW.ENCHANTS[kind].name + ' (' + r.cost + ' gold)' + (r.left ? ' · not enough gold for the other ' + r.left : ''), BW.ENCHANTS[kind].color);
          ctx.audio.tone({ freq: 640, type: 'triangle', dur: 0.12, vol: 0.07 }); ctx.audio.tone({ freq: 960, type: 'triangle', dur: 0.16, vol: 0.06, delay: 0.08 });
          return;
        }
        msg({ gold: 'Not enough gold', max: 'Already at the top level', type: 'None of these can take that one', locked: 'Enchantments unlock when you win Green Vale' }[r.reason] || 'Can’t enchant that', '#ffb4a8');
        sfx('err', 0.4, () => ctx.audio.play('error', { caption: false }));
      }
      function enchantOne(u, kind) {
        const r = BW.enchant(s, 'blue', u.id, kind);
        if (r.ok) return;
        msg({ gold: 'Not enough gold', max: 'Already at the top level', type: 'This troop can\u2019t take that one', locked: 'Enchantments unlock when you win Green Vale' }[r.reason] || 'Can\u2019t enchant that', '#ffb4a8');
        sfx('err', 0.4, () => ctx.audio.play('error', { caption: false }));
      }

      function finishDraw() {
        const pts = drawing.pts, ids = selection.size ? [...selection] : null; drawing = null;
        const poly = BW.cleanShape(s, pts);
        if (!poly) { msg(kf('Too small: draw a bigger shape (press {drawArea} to try again)'), '#ffb4a8'); return; }
        const n = BW.areaOrder(s, 'blue', ids, 0, 0, 0, true, poly);
        if (!n) return;
        const fl = s.units.find((u) => u.team === 'blue' && u.order.kind === 'area' && u.order.poly === poly);
        const nf = fl ? fl.order.flags.length : 0;
        msg(n + (n === 1 ? ' troop' : ' troops') + ' guarding that area' + (nf ? ' and holding ' + nf + (nf === 1 ? ' flag' : ' flags') : '') + (ids ? '' : ' (whole army)'), '#9fd0ff');
        ctx.audio.tone({ freq: 392, type: 'square', dur: 0.09, vol: 0.06, filter: 1500 }); ctx.audio.tone({ freq: 523, type: 'square', dur: 0.12, vol: 0.06, filter: 1500, delay: 0.08 });
      }
      // Groups (K3-G): Shift + 7 / 8 / 9 / 0 saves the selected troops; the key alone selects them (twice: look at them)
      const shiftName = () => kf('{#ShiftLeft}'); // (K5-K: holding the left stick in is Shift on a controller)
      const groupKeyName = (i) => kl('group' + (i + 1), true);
      function groupKey(i) {
        const shift = KP.input.keyDown('ShiftLeft') || KP.input.keyDown('ShiftRight'), key = groupKeyName(i);
        const alive = (ids) => ids.filter((id) => s.units.some((u) => u.id === id && u.alive && u.team === 'blue' && !isWorker(u)));
        if (shift) {
          const ids = alive([...selection]);
          if (!ids.length) { msg('Select some troops first, then ' + shiftName() + '+' + key + ' saves them', '#ffb4a8'); return; }
          groups[i] = ids; msg('Group ' + key + ' saved: ' + ids.length + (ids.length === 1 ? ' troop' : ' troops'), '#9fd0ff');
          ctx.audio.tone({ freq: 600, type: 'triangle', dur: 0.06, vol: 0.06 }); ctx.audio.tone({ freq: 800, type: 'triangle', dur: 0.08, vol: 0.06, delay: 0.06 });
          return;
        }
        groups[i] = groups[i].filter((id) => s.teams.blue.stored.some((u) => u.id === id) || alive([id]).length); // (K5-H: those in the castle stay in their group)
        if (!groups[i].length) { msg('Group ' + key + ' is empty: select troops and press ' + shiftName() + '+' + key, '#ffb4a8'); return; }
        if (!alive(groups[i]).length) { msg('Group ' + key + ' is inside the castle'); return; }
        selection = new Set(alive(groups[i]));
        if (groupTap.i === i && t - groupTap.t < 0.45) { const us = s.units.filter((u) => selection.has(u.id)); glideTo(us.reduce((a, u) => a + u.x, 0) / us.length, us.reduce((a, u) => a + u.y, 0) / us.length); }
        groupTap = { i, t };
        msg('Group ' + key + ': ' + selection.size + ' selected');
        ctx.audio.tone({ freq: 520, type: 'triangle', dur: 0.05, vol: 0.05 });
      }

      function battleInput(dt) {
        const m = inp.mouse;
        BW.PLAYER_ROSTER.forEach((ty, i) => { if (inp.wasPressed(CARD_ACTIONS[i])) spawn(ty); });
        for (const o of ORDERS) if (inp.wasPressed(o.action)) giveOrder(o.k);
        if (inp.wasPressed('selectAll')) { selection = new Set(s.units.filter((u) => u.team === 'blue' && !isWorker(u)).map((u) => u.id)); msg(selection.size + ' selected (whole army)'); }
        if (inp.wasPressed('keepView')) { const k = s.teams.blue.keep; glideTo(k.x, k.y); }
        if (inp.wasPressed('clearSel') && !planMode) { minerPop = null; castlePop = false; if (selection.size) { selection = new Set(); msg('Selection cleared'); sfx('sel', 0.05, () => ctx.audio.tone({ freq: 440, type: 'triangle', dur: 0.05, vol: 0.05 })); } } // (K5-G)
        if (inp.wasPressed('upgradeKeep')) upgradeKeep();
        if (inp.wasPressed('speed')) toggleSpeed();
        if (inp.wasPressed('minimap')) KP.settings.set('gameplay.minimap', !KP.settings.get('gameplay.minimap'));
        if (inp.wasPressed('zoomIn')) zoomBy(1, W / 2, (H - BOT) / 2);
        if (inp.wasPressed('zoomOut')) zoomBy(-1, W / 2, (H - BOT) / 2);
        // Q / E: aim an attack or defend circle (same key again, or right-click, cancels); the wheel sizes it
        const aimKey = (mode) => {
          if (aiming === mode) { aiming = null; msg((mode === 'defend' ? 'Defend' : 'Attack') + ' Area cancelled'); return; }
          if (!s.units.some((u) => u.team === 'blue' && !isWorker(u))) { msg('No troops yet', '#ffb4a8'); return; }
          aiming = mode;
        };
        if (inp.wasPressed('attackArea')) aimKey('attack');
        if (inp.wasPressed('defendArea')) aimKey('defend');
        if (inp.wasPressed('drawArea')) {
          if (drawing) { drawing = null; msg('Draw Area cancelled'); }
          else if (!s.units.some((u) => u.team === 'blue' && !isWorker(u))) msg('No troops yet', '#ffb4a8');
          else { aiming = null; drawing = { pts: null }; msg(kf('Hold [[select:the left mouse button|{select}]] and draw a shape to defend'), '#9fd0ff'); }
        }
        for (let i = 0; i < BW.GROUPS; i++) if (inp.wasPressed('group' + (i + 1))) groupKey(i);
        if ((aiming || planMode) && m.wheel && m.inside) { aimR = Math.round(Math.max(BW.AREA.min, Math.min(BW.AREA.max, aimR * (m.wheel < 0 ? BW.AREA.grow : 1 / BW.AREA.grow)))); ctx.save.set('areaR', aimR); }
        else if (m.wheel && m.inside && !hudHit(m.x, m.y)) zoomBy(m.wheel < 0 ? 1 : -1, m.x, m.y);
        // Camera: WASD / arrows only (no mouse edge-scrolling in Banner War). Same speed on screen at every zoom.
        if (inp.wasPressed('control')) toggleControl();
        if (inp.wasPressed('cancelTrain')) cancel();
        const ctrlU = BW.controlled(s, 'blue');
        let px = inp.axis('panLeft', 'panRight'), py = inp.axis('panUp', 'panDown');
        if (ctrlU) { BW.steer(s, 'blue', px, py); px = 0; py = 0; glide = { x: ctrlU.x - vw / 2, y: ctrlU.y - 10 - vh / 2 }; }
        if (px || py) glide = null;
        const k = Math.min(1, dt * 10);
        camVel.x += ((px * 520) / z - camVel.x) * k;
        camVel.y += ((py * 520) / z - camVel.y) * k;
        cam.x += camVel.x * dt; cam.y += camVel.y * dt;
        if (glide) {
          const g2 = Math.min(1, dt * 8);
          cam.x += (glide.x - cam.x) * g2; cam.y += (glide.y - cam.y) * g2;
          if (Math.abs(glide.x - cam.x) < 0.5 && Math.abs(glide.y - cam.y) < 0.5) glide = null;
        }
        animateZoom(dt);
        clampCam();

        hover = m.inside ? hudHit(m.x, m.y) : null;
        // R (K3-G): press, hold and draw; let go to give the order. Right-click cancels.
        if (drawing) {
          if (inp.wasPressed('command')) { drawing = null; msg('Draw Area cancelled'); return; }
          if (!drawing.pts && inp.wasPressed('select') && m.inside && !hudHit(m.x, m.y)) drawing.pts = [];
          if (drawing.pts) {
            const p = toWorld(m.x, m.y), L = drawing.pts[drawing.pts.length - 1];
            if (!L || Math.hypot(p.x - L[0], p.y - L[1]) >= 3) drawing.pts.push([p.x, p.y]);
            if (!inp.isDown('select')) finishDraw();
          }
          return;
        }
        if (planMode) { // (K5-H)
          if (inp.wasPressed('clearSel')) { planMode = null; castlePop = true; msg('Defense plan: stopped'); return; }
          if (inp.wasPressed('command') && !hudHit(m.x, m.y)) { planNext(true); return; }
          if (inp.wasPressed('select') && m.inside) {
            const h = hudHit(m.x, m.y);
            if (h) { if (h.fn) h.fn(); return; }
            const p = toWorld(m.x, m.y); BW.setPlanPost(s, 'blue', planMode.types[planMode.i], p.x, p.y, aimR); marks.push({ x: p.x, y: p.y, t: 0, col: '#7ec8ff' }); planNext(false);
          }
          return;
        }
        if (aiming) {
          if (inp.wasPressed('command')) { msg((aiming === 'defend' ? 'Defend' : 'Attack') + ' Area cancelled'); aiming = null; return; }
          if (inp.wasPressed('select') && m.inside && !hudHit(m.x, m.y)) {
            const p = toWorld(m.x, m.y), defend = aiming === 'defend', ids = selection.size ? [...selection] : null;
            aiming = null;
            // Q (K2-K): the enemy troops inside the circle are marked, and your troops hunt them. The circle goes away.
            if (!defend) {
              const r = BW.huntOrder(s, 'blue', ids, p.x, p.y, aimR);
              if (!r.enemies) { msg('No enemy troops in that circle', '#ffb4a8'); return; }
              msg(r.troops + (r.troops === 1 ? ' troop' : ' troops') + ' going after ' + r.enemies + (r.enemies === 1 ? ' enemy' : ' enemies') + (ids ? '' : ' (whole army)'), '#ffb4a8');
              ctx.audio.tone({ freq: 330, type: 'square', dur: 0.09, vol: 0.06, filter: 1500 }); ctx.audio.tone({ freq: 247, type: 'square', dur: 0.12, vol: 0.06, filter: 1500, delay: 0.08 });
              return;
            }
            const n = BW.areaOrder(s, 'blue', ids, p.x, p.y, aimR, defend);
            if (n) {
              msg(n + (n === 1 ? ' troop ' : ' troops ') + (defend ? 'guarding that area' : 'attacking that area') + (ids ? '' : ' (whole army)'), defend ? '#9fd0ff' : '#ffb4a8');
              ctx.audio.tone({ freq: defend ? 392 : 330, type: 'square', dur: 0.09, vol: 0.06, filter: 1500 }); ctx.audio.tone({ freq: defend ? 523 : 247, type: 'square', dur: 0.12, vol: 0.06, filter: 1500, delay: 0.08 });
            }
            return;
          }
        }
        // drag & drop the rally flag (K2-P): new troops walk to it first
        if (flagDrag != null) {
          const p = toWorld(m.x, m.y); BW.setRally(s, 'blue', p.x, p.y, flagDrag);
          if (!inp.isDown('select')) { const F = s.teams.blue.rallies[flagDrag] || s.teams.blue.rally; flagDrag = null; marks.push({ x: F.x, y: F.y, t: 0, col: '#7ec8ff' }); msg('Rally flag moved: new troops gather here first'); ctx.audio.tone({ freq: 520, type: 'triangle', dur: 0.07, vol: 0.06 }); }
          return;
        }
        if (inp.wasPressed('select') && m.inside && !hudHit(m.x, m.y) && overFlag(m.x, m.y) >= 0) { flagDrag = overFlag(m.x, m.y); flagStart = s.teams.blue.rallies[flagDrag]; ctx.audio.tone({ freq: 380, type: 'triangle', dur: 0.05, vol: 0.05 }); return; }
        if (inp.wasPressed('select')) {
          const h = hudHit(m.x, m.y);
          if (h) { if (h.fn) h.fn(); drag = h.mini ? { mini: true } : null; if (h.mini) miniJump(m.x, m.y); }
          else { const p0 = toWorld(m.x, m.y), u0 = pickUnit(p0.x, p0.y, 'blue'); drag = { x0: m.x, y0: m.y, carry: !!(u0 && selection.has(u0.id)) }; } // (K5-H: a drag that starts on a picked troop can carry them to the castle)
        }
        if (drag && drag.mini && inp.isDown('select')) miniJump(m.x, m.y);
        if (drag && (inp.wasReleased('select') || !inp.isDown('select'))) { if (!drag.mini) finishDrag(m.x, m.y); drag = null; }
        if (inp.wasPressed('command')) {
          if (minerPop && !hudHit(m.x, m.y)) { minerPop = null; return; } // (K5-F)
          const h = hudHit(m.x, m.y);
          if (h && /^card\d+$/.test(h.id)) cancel(null, BW.PLAYER_ROSTER[+h.id.slice(4)]);
          else if (h && /^q\d$/.test(h.id)) cancel(+h.id.slice(1));
          else if (!h && ctrlU) {
            const p = toWorld(m.x, m.y), foe = pickUnit(p.x, p.y, 'red'), rk = s.teams.red.keep;
            const target = foe || (rk.alive && Math.abs(p.x - rk.x) < 24 && p.y > rk.y - 54 && p.y < rk.y + 4 ? rk : null);
            if (target) { ctrlU.focus = target; ctrlU.retarget = 0; marks.push({ x: target.x, y: target.y, t: 0, col: '#ff5a4a' }); }
          }
          else if (!h && overFlag(m.x, m.y) >= 0 && s.teams.blue.rallies.length > 1) { // right-click a rally flag: take it away
            BW.removeRally(s, 'blue', overFlag(m.x, m.y)); msg('Rally flag removed (' + s.teams.blue.rallies.length + ' left)'); ctx.audio.tone({ freq: 330, slide: -120, type: 'triangle', dur: 0.08, vol: 0.06 });
          }
          else if (!h && (KP.input.keyDown('ShiftLeft') || KP.input.keyDown('ShiftRight'))) { // Shift + right-click: a new rally flag
            const p = toWorld(m.x, m.y), k = BW.addRally(s, 'blue', p.x, p.y);
            if (k < 0) msg('You can have ' + BW.RALLY.max + ' rally flags at most', '#ffb4a8');
            else { marks.push({ x: p.x, y: p.y, t: 0, col: '#7ec8ff' }); msg('Rally flag ' + (k + 1) + ' placed: new troops are shared out between ' + (k + 1) + ' flags'); ctx.audio.tone({ freq: 620, type: 'triangle', dur: 0.07, vol: 0.06 }); }
          }
          else if (!h) command(m.x, m.y);
          else if (h.mini && selection.size) { // right-click the minimap: send the selected troops there
            const p = miniToWorld(m.x, m.y);
            BW.order(s, 'blue', [...selection], 'move', p.x, p.y);
            marks.push({ x: p.x, y: p.y, t: 0, col: '#7dff8a' });
            msg(selection.size + ' troops on the move');
          }
        }
      }

      // (K5-E) a burst of the element where an enchanted troop strikes, or at the bow / staff / catapult it shoots from
      function enchSparks(e) {
        const LK = BW.ENCHANT_LOOK[e.ench], x = e.type === 'bolt' ? e.x0 : e.x, y = e.type === 'bolt' ? e.y0 : e.type === 'melee' ? e.y : e.y - 8;
        for (let i = 0; i < (ctx.quality === 'low' ? 3 : 7); i++) { const a = Math.random() * 6.283, sp = 15 + Math.random() * 35; fx.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 15, life: 0.35 + Math.random() * 0.25, c: LK.spark[i % LK.spark.length] }); }
        if (e.type === 'bolt') for (let j = 1; j <= 4; j++) { const q = j / 5; fx.push({ x: e.x0 + (e.x1 - e.x0) * q, y: e.y0 + (e.y1 - e.y0) * q, vx: (Math.random() - 0.5) * 12, vy: -8, life: 0.4, c: LK.spark[j % LK.spark.length] }); }
      }
      function handleEvents() {
        for (const e of s.events) {
          const vis = e.x == null || inView(e.x, e.y, 30);
          if (vis && e.ench && BW.ENCHANT_LOOK[e.ench] && (e.type === 'melee' || e.type === 'shoot' || e.type === 'launch' || e.type === 'bolt')) enchSparks(e); // (K5-E)
          switch (e.type) {
            case 'melee':
              if (vis) {
                for (let i = 0; i < 3; i++) fx.push({ x: e.x, y: e.y, vx: (Math.random() - 0.5) * 40, vy: -20 - Math.random() * 20, life: 0.3, c: Math.random() < 0.5 ? '#fff6c0' : '#ffd34d' });
                sfx('clash', 0.09, () => ctx.audio.noise({ dur: 0.05, vol: 0.05, filter: 3500 }));
              }
              break;
            // (K5-S) Chapter 2
            case 'ventWarn': if (vis) sfx('hiss', 0.3, () => ctx.audio.noise({ dur: 0.5, vol: 0.05, filter: 2200 })); break;
            case 'vent':
              if (vis) { for (let i = 0; i < (ctx.quality === 'low' ? 12 : 30); i++) { const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * e.r; fx.push({ x: e.x + Math.cos(a) * d, y: e.y + Math.sin(a) * d * 0.8, vx: Math.cos(a) * 20, vy: -60 - Math.random() * 90, life: 0.7, c: ['#ffd84a', '#ff8a2e', '#ff5a1e', '#5a4a44'][i % 4] }); } fx.push({ smoke: true, x: e.x, y: e.y - 8, r: 9, a: 0.5, life: 1.8 }); sfx('vent', 0.15, () => ctx.audio.noise({ dur: 0.5, vol: 0.2, filter: 420 })); }
              break;
            case 'chest': floats.push({ x: e.x, y: e.y - 14, s: 'chest!', t: 0, col: '#ffd84a' }); if (vis) sfx('chest', 0.2, () => ctx.audio.tone({ freq: 700, type: 'triangle', dur: 0.1, vol: 0.05 })); break;
            case 'chestTaken': floats.push({ x: e.x, y: e.y - 12, s: '+' + e.gold, t: 0, col: e.team === 'blue' ? '#ffd84a' : '#ff8a7a' }); for (let i = 0; i < 10; i++) fx.push({ x: e.x, y: e.y - 4, vx: (Math.random() - 0.5) * 60, vy: -30 - Math.random() * 40, life: 0.5, c: '#ffd84a' }); if (e.team === 'blue') { ctx.audio.tone({ freq: 880, type: 'triangle', dur: 0.08, vol: 0.06 }); ctx.audio.tone({ freq: 1320, type: 'triangle', dur: 0.12, vol: 0.05, delay: 0.07 }); } break;
            case 'night': msg('Wave ' + e.wave + ': ' + e.n + ' raiders out of the dark', '#ffb4a8'); ctx.audio.tone({ freq: 150, slide: -40, type: 'square', dur: 0.3, vol: 0.06, filter: 700 }); break;
            case 'march': msg('The Iron Warlord marches on your keep!', '#ff8a7a'); ctx.say('He is coming. Everyone to the walls!', { speaker: 'Herald' }); ctx.audio.tone({ freq: 90, type: 'square', dur: 0.6, vol: 0.09, filter: 500 }); break;
            case 'slam': if (vis) { for (let i = 0; i < 10; i++) { const a = i * 0.628; fx.push({ x: e.x + Math.cos(a) * 4, y: e.y + Math.sin(a) * 3, vx: Math.cos(a) * 50, vy: Math.sin(a) * 30 - 12, life: 0.3, c: '#c9b48f' }); } sfx('slam', 0.12, () => ctx.audio.noise({ dur: 0.15, vol: 0.12, filter: 320 })); } break;
            case 'shoot': if (vis) sfx('bow', 0.12, () => ctx.audio.tone({ freq: 900, slide: -500, type: 'triangle', dur: 0.07, vol: 0.035 })); break;
            case 'enchant':
              if (e.team === 'blue' && !e.many) { msg(BW.UNITS[e.unitType].name + ': ' + BW.ENCHANTS[e.kind].name + ' ' + 'I'.repeat(e.level), BW.ENCHANTS[e.kind].color); ctx.audio.tone({ freq: 520 + e.level * 120, type: 'triangle', dur: 0.12, vol: 0.07 }); ctx.audio.tone({ freq: 780 + e.level * 120, type: 'sine', dur: 0.16, vol: 0.05, delay: 0.08 }); }
              for (let i = 0; i < 10; i++) fx.push({ x: e.x + (Math.random() - 0.5) * 8, y: e.y - 6 - Math.random() * 10, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 20, life: 0.6, c: BW.ENCHANTS[e.kind].color });
              break;
            case 'freeze': if (vis) { floats.push({ x: e.x, y: e.y - 16, s: 'frozen', t: 0, col: '#8fd8ff' }); sfx('freeze', 0.2, () => ctx.audio.tone({ freq: 1400, slide: -600, type: 'sine', dur: 0.15, vol: 0.04 })); } break;
            case 'area': if (e.team === 'blue' && e.group) areaFlash.set(e.group, t + 3); break;
            case 'heal':
              beams.push({ ...e, t: 0, col: '#5fe07a' });
              if (vis) { floats.push({ x: e.x1, y: e.y1 - 6, s: '+' + e.amount, t: 0, col: '#7dff8a' }); sfx('heal', 0.2, () => ctx.audio.tone({ freq: 880, slide: 300, type: 'sine', dur: 0.12, vol: 0.035 })); }
              break;
            case 'dodge': if (vis) floats.push({ x: e.x, y: e.y - 16, s: 'dodge', t: 0, col: '#cfe8ff' }); break;
            case 'bolt':
              beams.push(Object.assign({}, e, { t: 0 }, e.ench && BW.ENCHANTS[e.ench] ? { col: BW.ENCHANTS[e.ench].color } : {})); // (K5-E: an enchanted mage's bolt is its element's colour)
              if (vis) sfx('bolt', 0.15, () => ctx.audio.tone({ freq: e.team === 'blue' ? 500 : 300, slide: 700, type: 'sine', dur: 0.18, vol: 0.06 }));
              break;
            case 'launch': if (vis) sfx('launch', 0.3, () => ctx.audio.noise({ dur: 0.15, vol: 0.08, filter: 500 })); break;
            case 'stored': if (vis) for (let i = 0; i < 4; i++) fx.push({ smoke: true, x: e.x + (Math.random() - 0.5) * 10, y: e.y - 4, r: 2, a: 0.35, life: 0.6 }); break; // (K5-H)
            case 'released': if (e.team === 'blue' && vis) for (let i = 0; i < 8; i++) fx.push({ x: e.x + 14, y: e.y - 6, vx: (Math.random() - 0.3) * 40, vy: -20 - Math.random() * 20, life: 0.5, c: '#f4c542' }); break;
            case 'arm': if (vis) for (let i = 0; i < 5; i++) fx.push({ x: e.x, y: e.y - 8, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 15, life: 0.4, c: e.on ? '#ff8a7a' : '#ffd84a' }); break; // (K5-F)
            case 'cancelled': break;
            case 'impact':
              if (vis) {
                for (let i = 0; i < 14; i++) fx.push({ x: e.x, y: e.y - 2, vx: (Math.random() - 0.5) * 80, vy: -Math.random() * 60, life: 0.5, c: ['#ffcf4d', '#ff7b2e', '#8e9098'][i % 3] });
                fx.push({ smoke: true, x: e.x, y: e.y - 4, r: 4, a: 0.5, life: 1.6 });
                sfx('boom', 0.2, () => ctx.audio.noise({ dur: 0.35, vol: 0.18, filter: 600 }));
              }
              break;
            case 'death':
              if (vis) { fx.push({ smoke: true, x: e.x, y: e.y - 6, r: 3, a: 0.35, life: 0.9 }); marks.push({ corpse: true, x: e.x, y: e.y, t: 0, team: e.team }); }
              if (e.kind === 'keep') sfx('keepdown', 1, () => ctx.audio.noise({ dur: 1.2, vol: 0.3, filter: 400 }));
              break;
            case 'keepHit':
              if (e.team === 'blue' && (sayT.keep || 0) < t) {
                sayT.keep = t + 25;
                ctx.say('Our keep is under attack!', { speaker: 'Herald' });
                msg('Your keep is under attack!', '#ff8a7a');
              }
              break;
            case 'flagTaken':
              if (e.team === 'blue') { ctx.audio.play('coin'); msg('Flag captured! +' + BW.ECONOMY.flagIncomePerSec + ' gold a second', '#9fe3a0'); }
              else { msg('The enemy took a flag!', '#ff8a7a'); if ((sayT.flag || 0) < t) { sayT.flag = t + 20; ctx.say('They have taken a flag!', { speaker: 'Herald' }); } }
              break;
            case 'deposit':
              if (e.team === 'blue') {
                if (vis) floats.push({ x: e.x, y: e.y - 18, s: '+' + e.amount, t: 0 });
                sfx('deposit', 0.25, () => ctx.audio.tone({ freq: 1200, type: 'triangle', dur: 0.06, vol: 0.04 }));
              }
              break;
            case 'spawn': if (e.team === 'blue') sfx('ready', 0.15, () => ctx.audio.tone({ freq: 660, type: 'triangle', dur: 0.07, vol: 0.05 })); break;
            case 'dug': if (vis) for (let i = 0; i < 4; i++) fx.push({ x: e.x, y: e.y - 6, vx: (Math.random() - 0.5) * 40, vy: -30, life: 0.4, c: '#ffd84a' }); break;
            case 'wave':
              if (e.team === 'red') {
                msg('Enemy attack! ' + e.count + ' troops are coming!', '#ff8a7a');
                if ((sayT.wave || 0) < t) { sayT.wave = t + 15; ctx.say('An enemy army is marching on us!', { speaker: 'Herald' }); }
                sfx('horn', 2, () => { ctx.audio.tone({ freq: 196, type: 'sawtooth', dur: 0.6, vol: 0.07, filter: 900 }); ctx.audio.tone({ freq: 147, type: 'sawtooth', dur: 0.9, vol: 0.07, filter: 900, delay: 0.5 }); });
              }
              break;
            case 'keepUpgraded':
              if (e.team === 'blue') { msg('Keep upgraded to level ' + (e.level + 1) + '!', '#9fe3a0'); ctx.audio.play('coin'); }
              else msg('The enemy upgraded their keep', '#ff8a7a');
              break;
          }
        }
        s.events.length = 0;
      }

      function finish() {
        ended = true;
        const map = s.map, k = s.teams.blue.keep, w = s.over.winner;
        const outcome = w === 'blue' ? 'win' : w === 'red' ? 'lose' : 'draw';
        let stars = 0, message;
        if (s.custom) {
          message = outcome === 'win' ? 'Custom Battle won!' : outcome === 'lose' ? (s.over.reason === 'time' ? 'Time ran out and your keep was more damaged.' : 'Your keep fell.') : 'Time ran out with both keeps just as damaged.';
          ctx.end({ outcome, title: outcome === 'win' ? 'Custom Battle won!' : outcome === 'lose' ? 'Custom Battle lost' : 'Draw', message: message + ' (Custom Battles don\u2019t count for the campaign.)' });
          return;
        }
        if (outcome === 'win') {
          stars = 1 + (k.hp / k.max > 0.5 ? 1 : 0) + ((s.over.reason === 'hold' ? k.hp / k.max > 0.8 : s.t < map.time * 0.6) ? 1 : 0); // (K5-S: you can't hold out faster)
          const firstWin = !prog.beaten.includes(map.id), had = unlockedUnits(prog); // (K6-K: an old save may have this battle's unit already)
          if (firstWin) prog.beaten.push(map.id);
          const best = prog.best[map.id];
          if (!best || stars > best.stars) prog.best[map.id] = { stars, time: Math.round(s.t) };
          message = map.name + ' won! ' + '★'.repeat(stars) + '☆'.repeat(3 - stars) + '. ';
          if (firstWin && map.unlock && [].concat(map.unlock).some((t2) => !had.includes(t2))) { const nu = [].concat(map.unlock).filter((t2) => !had.includes(t2)); message += (nu.length > 1 ? 'New units unlocked: ' : 'New unit unlocked: ') + nu.map((t2) => BW.UNITS[t2].name).join(' and ') + '!'; if (map.id === BW.ENCHANT_UNLOCK) message += kf(' Enchantments unlocked: [[select:click|press {select} on]] one of your troops to enchant it.'); }
          else if (firstWin && BW.MAPS.every((mp) => prog.beaten.includes(mp.id))) message += 'You finished the whole campaign!';
          else if (firstWin && BW.MAPS[BW.MAPS.indexOf(map) + 1] && !prog.beaten.includes(BW.MAPS[BW.MAPS.indexOf(map) + 1].id)) message += (BW.chapterOf(map) !== BW.chapterOf(BW.MAPS[BW.MAPS.indexOf(map) + 1]) ? 'Chapter 2 is open! ' : '') + BW.MAPS[BW.MAPS.indexOf(map) + 1].name + ' is open!';
          else message += s.over.reason === 'hold' ? 'Stars: keep above half health, and above 80%.' : 'Stars: keep above half health, and win fast.';
          ctx.save.set('progress', prog);
          ctx.achieve('first-win');
          if (stars === 3) ctx.achieve('three-stars');
          if (prog.difficulty === 'hard') ctx.achieve('hard-win');
          const allOf = (c) => BW.MAPS.every((mp) => BW.chapterOf(mp) !== c || prog.beaten.includes(mp.id));
          if (allOf(1)) ctx.achieve('campaign');
          if (allOf(2)) ctx.achieve('chapter2');
        } else if (outcome === 'lose') {
          message = s.over.reason === 'score' ? 'They held the banners longer: ' + Math.floor(s.score.red) + ' to ' + Math.floor(s.score.blue) + '.' : s.over.reason === 'time' ? 'Time ran out and your keep was more damaged.' : 'Your keep fell. Try again, or try Easy.';
        } else {
          message = s.over.reason === 'score' ? 'Time ran out with the same score.' : 'Time ran out with both keeps just as damaged.';
        }
        const score = outcome === 'win' ? stars * 1000 + Math.round((k.hp / k.max) * 500) + Math.round(s.timeLeft) : 0;
        ctx.end({ outcome, score, message });
      }

      /* ---------------- drawing the battle ---------------- */
      // A pixel-art area ring: a dashed circle of little blocks that slowly marches round, a see-through fill, and
      // a glyph in the middle (crossed swords to attack, a shield to defend).
      // (K5-F) is (x, y) inside area o (a circle or a drawn shape)?
      function inArea(o, x, y) {
        if (!o.poly) return Math.hypot(x - o.x, y - o.y) < o.r - 1;
        let c = false; const P = o.poly;
        for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; }
        return c;
      }
      function areaRing(cx, cy, r, defend, live, others) {
        const col = defend ? '#5aa9ff' : '#ff5a4a', dark = defend ? '#163a74' : '#6e1610';
        wg.save(); wg.globalAlpha = live ? 0.16 : 0.08; wg.fillStyle = col;
        wg.beginPath(); wg.arc(Math.round(cx), Math.round(cy), r, 0, 6.283); wg.fill(); wg.restore();
        const n = Math.max(12, Math.round((6.283 * r) / 3)), phase = Math.floor(t * 6) % 3;
        for (let k = 0; k < n; k++) {
          if ((k + phase) % 3 === 0) continue;
          const a = (k / n) * 6.283, x = Math.round(cx + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r);
          if (others && others.some((o) => inArea(o, x, y))) continue; // (K5-F: inside another area)
          wg.fillStyle = dark; wg.fillRect(x - 1, y, 2, 2); wg.fillStyle = col; wg.fillRect(x - 1, y - 1, 2, 2);
        }
        const gx = Math.round(cx), gy = Math.round(cy);
        wg.fillStyle = dark; wg.fillRect(gx - 4, gy - 4, 9, 9);
        wg.fillStyle = col;
        if (defend) { wg.fillRect(gx - 3, gy - 3, 7, 4); wg.fillRect(gx - 2, gy + 1, 5, 1); wg.fillRect(gx - 1, gy + 2, 3, 1); wg.fillRect(gx, gy + 3, 1, 1); }
        else for (let i = -3; i <= 3; i++) { wg.fillRect(gx + i, gy + i, 1, 1); wg.fillRect(gx + i, gy - i, 1, 1); }
        if (live) { wg.fillStyle = '#fff6dc'; wg.fillRect(gx, gy - r - 1, 1, 1); }
      }

      // a drawn defend area (K3-G): the shape filled faintly, a marching edge of little blocks, a shield in the middle
      function areaShape(P, defend, live, others) {
        const col = defend ? '#5aa9ff' : '#ff5a4a', dark = defend ? '#163a74' : '#6e1610';
        wg.save(); wg.globalAlpha = live ? 0.16 : 0.08; wg.fillStyle = col; wg.beginPath(); P.forEach(([x, y], i) => (i ? wg.lineTo(x, y) : wg.moveTo(x, y))); wg.closePath(); wg.fill(); wg.restore();
        const phase = Math.floor(t * 6) % 3; let k = 0, cx = 0, cy = 0;
        for (let i = 0; i < P.length; i++) {
          const [ax, ay] = P[i], [bx, by] = P[(i + 1) % P.length], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / 3));
          cx += ax; cy += ay;
          for (let j = 0; j < n; j++, k++) { if ((k + phase) % 3 === 0) continue; const x = Math.round(ax + ((bx - ax) * j) / n), y = Math.round(ay + ((by - ay) * j) / n); if (others && others.some((o) => inArea(o, x, y))) continue; wg.fillStyle = dark; wg.fillRect(x - 1, y, 2, 2); wg.fillStyle = col; wg.fillRect(x - 1, y - 1, 2, 2); }
        }
        const gx = Math.round(cx / P.length), gy = Math.round(cy / P.length);
        wg.fillStyle = dark; wg.fillRect(gx - 4, gy - 4, 9, 9); wg.fillStyle = col;
        wg.fillRect(gx - 3, gy - 3, 7, 4); wg.fillRect(gx - 2, gy + 1, 5, 1); wg.fillRect(gx - 1, gy + 2, 3, 1); wg.fillRect(gx, gy + 3, 1, 1);
      }

      function drawWorld() {
        const cx = Math.round(cam.x), cy = Math.round(cam.y);
        wg.fillStyle = padL + padT > 0 || world.height > vh + 1 ? soil : '#15110e'; wg.fillRect(-padL, -padT, world.width, world.height);
        wg.drawImage(terrain, -cx, -cy);
        wg.save(); wg.translate(-cx, -cy);

        for (const mk of marks) if (mk.corpse) {
          wg.globalAlpha = Math.max(0, 0.5 - mk.t * 0.05);
          wg.fillStyle = '#5b2a26'; wg.fillRect(Math.round(mk.x) - 3, Math.round(mk.y) - 1, 6, 2);
          wg.fillStyle = BW.teamColor(mk.team).dark; wg.fillRect(Math.round(mk.x) - 2, Math.round(mk.y) - 2, 4, 1);
          wg.globalAlpha = 1;
        }
        // flags + capture rings
        for (const f of s.flags) {
          if (!inView(f.x, f.y, 30)) continue;
          wg.strokeStyle = 'rgba(0,0,0,.25)'; wg.lineWidth = 1;
          wg.beginPath(); wg.ellipse(f.x, f.y, BW.FLAG.radius, BW.FLAG.radius * 0.8, 0, 0, 6.283); wg.stroke();
          if (f.p !== 0) {
            wg.strokeStyle = BW.teamColor(f.p > 0 ? 'blue' : 'red').light; wg.lineWidth = 2;
            wg.beginPath(); wg.ellipse(f.x, f.y, BW.FLAG.radius, BW.FLAG.radius * 0.8, 0, -1.57, -1.57 + 6.283 * Math.abs(f.p)); wg.stroke();
          }
          BW.drawFlag(wg, f.x, f.y, f.owner, Math.floor(t * 3 + f.i) % 2);
        }
        // rally flags (numbered when there is more than one)
        const hovI = flagDrag == null && inp.mouse.inside ? overFlag(inp.mouse.x, inp.mouse.y) : -1, nFlags = s.teams.blue.rallies.length;
        s.teams.blue.rallies.forEach((rp, fi) => {
        const rx = Math.round(rp.x), ry = Math.round(rp.y), lift = flagDrag === fi ? 3 : 0, wave = Math.floor(t * 4) % 2;
        const hovF = hovI === fi;
        wg.fillStyle = 'rgba(0,0,0,.25)'; wg.fillRect(rx - 2, ry, 6, 1); // shadow
        wg.fillStyle = '#5a4128'; wg.fillRect(rx, ry - 14 - lift, 1, 14); // pole
        wg.fillStyle = BW.teamColor('blue').main; wg.fillRect(rx + 1, ry - 14 - lift, 8, 5 + wave * 0); wg.fillRect(rx + 1 + 8, ry - 13 - lift + wave, 1, 3);
        wg.fillStyle = '#ffffff'; wg.fillRect(rx + 3, ry - 12 - lift, 3, 1);
        if (hovF || flagDrag === fi) { wg.strokeStyle = '#ffffff'; wg.lineWidth = 1; wg.strokeRect(rx - 3.5, ry - 17.5 - lift, 15, 20); }
        if (nFlags > 1) { // its number, in tiny 3 x 5 pixels left of the pole
          const dg = ['010110010010111', '111001111100111', '111001111001111', '101101111001001'][fi], dx0 = rx - 6, dy0 = ry - 15 - lift;
          wg.fillStyle = '#17131c'; wg.fillRect(dx0 - 1, dy0 - 1, 5, 7); wg.fillStyle = '#ffffff';
          for (let q = 0; q < 15; q++) if (dg[q] === '1') wg.fillRect(dx0 + (q % 3), dy0 + Math.floor(q / 3), 1, 1);
        }
        });

        // keeps and units, back to front
        // (K5-S) vents about to burst: smoke and a red ring that fills; chests; a Bannerman's circle
        for (const v of s.vents) {
          if (!inView(v.x, v.y, v.r + 10)) continue;
          if (v.t <= BW.VENT.warn) { const k = 1 - v.t / BW.VENT.warn; wg.globalAlpha = 0.18 + 0.3 * k; wg.fillStyle = '#ff5a1e'; wg.beginPath(); wg.ellipse(v.x, v.y, v.r * k, v.r * 0.8 * k, 0, 0, 6.283); wg.fill(); wg.globalAlpha = 0.5 + 0.5 * k; wg.strokeStyle = '#ffb03a'; wg.lineWidth = 1; wg.beginPath(); wg.ellipse(v.x, v.y, v.r, v.r * 0.8, 0, 0, 6.283); wg.stroke(); wg.globalAlpha = 1; if (Math.random() < 0.3 && fx.length < 900) fx.push({ smoke: true, x: v.x + (Math.random() - 0.5) * v.r, y: v.y + (Math.random() - 0.5) * v.r * 0.6, r: 2 + k * 3, a: 0.35, life: 0.9 }); }
          else if (ctx.quality !== 'low') BW.glow(wg, v.x, v.y, v.r * 0.5, '#ff6a1e', 0.18 + 0.06 * Math.sin(t * 2 + v.x));
        }
        for (const b of s.units) { const A = b.alive && BW.UNITS[b.type].aura; if (A && inView(b.x, b.y, A.r)) { wg.globalAlpha = 0.22 + 0.06 * Math.sin(t * 3); wg.strokeStyle = BW.teamColor(b.team).trim; wg.lineWidth = 1; wg.beginPath(); wg.ellipse(b.x, b.y, A.r, A.r * 0.75, 0, 0, 6.283); wg.stroke(); wg.globalAlpha = 1; } }
        const things = [];
        for (const c of s.chests) if (inView(c.x, c.y, 20)) things.push({ kind: 'chest', y: c.y, c });
        for (const name of ['blue', 'red']) things.push(s.teams[name].keep);
        for (const m of s.mines) if (inView(m.x, m.y, 20)) things.push({ kind: 'mine', y: m.y - 3, m });
        for (const u of s.units) if (inView(u.x, u.y, 30)) things.push(u);
        things.sort((a, b) => a.y - b.y);
        for (const o of things) {
          if (o.kind === 'keep') drawKeep(o);
          else if (o.kind === 'mine') BW.drawMine(wg, o.m, t);
          else if (o.kind === 'chest') { const x = Math.round(o.c.x), y = Math.round(o.c.y); if (ctx.quality !== 'low') BW.glow(wg, x, y - 4, 11, '#ffd84a', 0.35 + 0.12 * Math.sin(t * 4)); for (const [a, b, w, h, col] of [[-7, -9, 14, 10, '#17131c'], [-6, -8, 12, 4, '#a8702e'], [-6, -4, 12, 4, '#8b5a2b'], [-6, -4, 12, 1, '#17131c'], [-1, -6, 3, 4, '#ffd84a'], [-6, -8, 1, 8, '#d8b23a'], [5, -8, 1, 8, '#d8b23a']]) { wg.fillStyle = col; wg.fillRect(x + a, y + b, w, h); } }
          else drawUnit(o);
        }
        // projectiles
        for (const p of s.shots) {
          if (p.kind === 'arrow') {
            const dx = p.lx - p.x, dy = p.ly - p.y, L = Math.hypot(dx, dy) || 1;
            wg.strokeStyle = '#3a2412'; wg.lineWidth = 1;
            wg.beginPath(); wg.moveTo(p.x, p.y); wg.lineTo(p.x - (dx / L) * 5, p.y - (dy / L) * 5); wg.stroke();
            const pe = p.by && p.by.ench && BW.ENCHANT_LOOK[p.by.ench.kind]; // (K5-E)
            wg.fillStyle = pe ? pe.spark[0] : '#e6e1d6'; wg.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
            if (pe) { if (ctx.quality !== 'low') BW.glow(wg, p.x, p.y, 4, pe.magic, 0.5); if (p.fxT !== s.t && (p.fxT = s.t, fx.length < 900) && Math.random() < 0.5) fx.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 6, vy: (Math.random() - 0.5) * 6, life: 0.25, c: pe.spark[Math.floor(Math.random() * pe.spark.length)], nograv: true }); }
          } else {
            // (K5-R) where it will come down: a ring that closes as it falls
            { const k2 = p.t / p.dur; wg.globalAlpha = 0.25 + 0.45 * k2; wg.strokeStyle = p.team === 'blue' ? '#7ec8ff' : '#ff8a7a'; wg.lineWidth = 1; wg.beginPath(); wg.ellipse(p.x1, p.y1, p.r * (1.3 - 0.3 * k2), p.r * 0.75 * (1.3 - 0.3 * k2), 0, 0, 6.283); wg.stroke(); wg.globalAlpha = 1; }
            const q = p.t / p.dur, x = p.x0 + (p.x1 - p.x0) * q, y = p.y0 + (p.y1 - p.y0) * q - 70 * 4 * q * (1 - q) * Math.min(1, p.dur / 1.5);
            if (ctx.quality !== 'low') BW.glow(wg, x, y, 7, '#ff9a2e', 0.6);
            wg.fillStyle = '#17131c'; wg.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
            wg.fillStyle = '#8e9098'; wg.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2);
          }
        }
        for (const b of beams) {
          const col = b.col || (b.team === 'blue' ? BW.teamColor('blue').magic : BW.teamColor('red').magic);
          wg.globalAlpha = Math.max(0, 1 - b.t / 0.25);
          wg.strokeStyle = col; wg.lineWidth = 1.5; wg.beginPath(); wg.moveTo(b.x0, b.y0);
          for (let j = 1; j <= 6; j++) { const q = j / 6; wg.lineTo(b.x0 + (b.x1 - b.x0) * q + (Math.random() - 0.5) * 3, b.y0 + (b.y1 - b.y0) * q + (Math.random() - 0.5) * 3); }
          wg.stroke(); wg.globalAlpha = 1;
          if (ctx.quality !== 'low') BW.glow(wg, b.x1, b.y1, 9, col, 0.8 * (1 - b.t / 0.25));
        }
        for (const p of fx) {
          if (p.smoke) {
            wg.fillStyle = 'rgba(70,66,70,' + Math.max(0, p.a).toFixed(2) + ')';
            wg.beginPath(); wg.arc(p.x, p.y, p.r, 0, 6.283); wg.fill();
          } else { wg.fillStyle = p.c; wg.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); }
        }
        // (K3-M) every area your troops are guarding stays on the map; it is brighter while its troops are selected
        // and for a few seconds after you give the order. And the circle you are aiming (bright).
        { const seen = new Map();
          for (const u of s.units) {
            const o = u.order; if (!o || o.kind !== 'area' || u.team !== 'blue') continue;
            const k = o.group || Math.round(o.x) + ',' + Math.round(o.y);
            const bright = selection.has(u.id) || (o.group && areaFlash.get(o.group) > t);
            if (!seen.has(k)) seen.set(k, { o, bright }); else if (bright) seen.get(k).bright = true;
          }
          const areas = [...seen.values()].map((v) => v.o);
          for (const { o, bright } of seen.values()) { const others = areas.filter((q) => q !== o && !!q.defend === !!o.defend); if (o.poly) areaShape(o.poly, o.defend, bright, others); else areaRing(o.x, o.y, o.r, o.defend, bright, others); } // (K5-F: one outline round areas that overlap)
          // the shape you are drawing (R)
          if (drawing && drawing.pts && drawing.pts.length > 1) {
            const P = drawing.pts; areaShape(P, true, true);
          } else if (drawing && inp.mouse.inside) { const p = toWorld(inp.mouse.x, inp.mouse.y); wg.fillStyle = '#5aa9ff'; wg.fillRect(Math.round(p.x) - 2, Math.round(p.y), 5, 1); wg.fillRect(Math.round(p.x), Math.round(p.y) - 2, 1, 5); }
          if (aiming && inp.mouse.inside) { const p = toWorld(inp.mouse.x, inp.mouse.y); areaRing(p.x, p.y, aimR, aiming === 'defend', true); }
          if (castlePop || planMode) { const PL = Object.values(s.teams.blue.plan); for (const P of PL) areaRing(P.x, P.y, P.r, true, false, PL.filter((q) => q !== P)); } // (K5-H: the defense plan, one outline where posts overlap)
          if (planMode && inp.mouse.inside && !hudHit(inp.mouse.x, inp.mouse.y)) { const p = toWorld(inp.mouse.x, inp.mouse.y); areaRing(p.x, p.y, aimR, true, true); }
          // enemies your (selected) troops are hunting: a small red mark under each
          const hunted = new Set();
          for (const u of s.units) if (u.alive && u.team === 'blue' && u.order && u.order.kind === 'hunt' && (selection.has(u.id) || !selection.size)) for (const id of u.order.marks) hunted.add(id);
          if (hunted.size) for (const e of s.units) if (e.alive && hunted.has(e.id)) {
            const pulse = Math.floor(t * 4) % 2;
            wg.fillStyle = '#ff5a4a'; for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; wg.fillRect(Math.round(e.x + Math.cos(a) * (6 + pulse)) - 1, Math.round(e.y + 2 + Math.sin(a) * (3 + pulse * 0.5)), 2, 1); }
          } }
        for (const mk of marks) if (!mk.corpse) {
          const r = 2 + mk.t * 14;
          wg.strokeStyle = mk.col; wg.globalAlpha = Math.max(0, 1 - mk.t * 2); wg.lineWidth = 1;
          wg.strokeRect(Math.round(mk.x - r), Math.round(mk.y - r * 0.6), Math.round(r * 2), Math.round(r * 1.2));
          wg.globalAlpha = 1;
        }
        wg.restore();
      }

      function drawKeep(k) {
        if (!inView(k.x, k.y, 60)) return;
        const img = BW.keepSprite(k.team, !k.alive);
        wg.drawImage(img, Math.round(k.x) - 24, Math.round(k.y) - 54);
        if (k.alive) {
          bar(wg, Math.round(k.x) - 18, Math.round(k.y) - 62, 36, 4, k.hp / k.max, k.team === 'blue' ? '#5ad16b' : '#e0524a');
          if (k.hp / k.max < 0.6 && ctx.quality !== 'low') {
            for (const [ox, oy] of [[-14, -40], [12, -30], [-4, -20]].slice(0, k.hp / k.max < 0.3 ? 3 : 1)) {
              BW.glow(wg, k.x + ox, k.y + oy, 6 + Math.sin(t * 9 + ox) * 1.5, '#ff8a2a', 0.85);
              if (Math.random() < 0.08) fx.push({ smoke: true, x: k.x + ox, y: k.y + oy - 3, r: 2, a: 0.4, life: 1.5 });
            }
          }
        }
      }

      function drawUnit(u) {
        const st = BW.UNITS[u.type];
        const f = u.attackT > 0 ? 1 : st.kind === 'stone' && st.radius > 4 ? 0 : (u.moving ? Math.floor(u.anim) % 2 : (st.kind === 'bolt' ? Math.floor(t * 3 + u.id) % 2 : 0)); // (K5-F: a catapult's arm swings only when it shoots, not as it rolls)
        const x = Math.round(u.x), y = Math.round(u.y);
        const big = st.radius > 4, tall = u.type === 'golem' || u.type === 'warlord';
        wg.fillStyle = 'rgba(40,40,55,.25)'; wg.fillRect(x - (big ? 10 : 4), y, big ? 20 : 8, 2);
        if (selection.has(u.id)) {
          wg.fillStyle = '#f4e04d';
          const hw = big ? 11 : 5;
          wg.fillRect(x - hw, y + 2, hw * 2, 1); wg.fillRect(x - hw - 1, y + 1, 1, 1); wg.fillRect(x + hw, y + 1, 1, 1);
        }
        if (u.ctrl) { // you control this one: a small gold crown and a glow under it
          wg.fillStyle = 'rgba(244,224,77,.35)'; wg.fillRect(x - (big ? 12 : 6), y - 1, big ? 24 : 12, 4);
          const cy = y - (tall ? 42 : u.type === 'bannerman' ? 40 : u.type === 'pikeman' ? 36 : u.type === 'rider' || u.type === 'catapult' ? 38 : 27) - Math.round(Math.sin(t * 4));
          wg.fillStyle = '#f4c542'; wg.fillRect(x - 3, cy, 7, 2); wg.fillRect(x - 3, cy - 2, 1, 2); wg.fillRect(x, cy - 3, 1, 3); wg.fillRect(x + 3, cy - 2, 1, 2);
        }
        const lunge = u.attackT > 0.12 && st.kind === 'melee' ? u.face : 0;
        wg.drawImage(BW.unitSprite(u.type, u.team, f, u.face, u.carry > 0, u.ench && u.ench.kind), x - 24 + lunge, y - 36);
        if (st.kind === 'bolt' && ctx.quality !== 'low') BW.glow(wg, x + u.face * 4.5, y - 21 - f, 6, BW.teamColor(u.team).magic, 0.5);
        // (K3-K) an enchanted troop: little pips in its colour under its feet, one per level
        if (u.ench) { const E = BW.ENCHANTS[u.ench.kind], LK = BW.ENCHANT_LOOK[u.ench.kind]; wg.fillStyle = E.color; for (let i = 0; i < u.ench.level; i++) wg.fillRect(x - 4 + i * 3, y + 3, 2, 2);
          // (K5-E) a soft glow (stronger with each level) and sparks of the element drifting off it
          if (ctx.quality !== 'low') BW.glow(wg, x, y - 8, big ? 14 : 10, E.color, (u.ench.kind === 'boost' ? 0.25 : 0.12) + 0.05 * u.ench.level + 0.08 * Math.sin(t * 4 + u.id));
          if (u.fxT !== s.t && (u.fxT = s.t, fx.length < 900) && Math.random() < (ctx.quality === 'low' ? 0.04 : 0.1) * (0.6 + 0.4 * u.ench.level)) {
            const up = LK.drift === 'up', down = LK.drift === 'down', a = Math.random() * 6.283;
            fx.push({ x: x + (Math.random() - 0.5) * (big ? 14 : 8), y: y - 4 - Math.random() * (big ? 20 : 12), vx: LK.drift === 'swirl' ? Math.cos(a) * 10 : (Math.random() - 0.5) * 6, vy: up ? -12 - Math.random() * 10 : down ? 6 + Math.random() * 6 : Math.sin(a) * 10, life: 0.5 + Math.random() * 0.4, c: LK.spark[Math.floor(Math.random() * LK.spark.length)], nograv: true });
          } }
        if (u.armed) { wg.fillStyle = '#3a2410'; wg.fillRect(x + 4, y - 22, 1, 8); wg.fillStyle = '#ff5a4a'; wg.fillRect(x + 5, y - 22, 3, 2); } // (K5-F: a fighting miner)
        { const rg = BW.rageOf(u); if (rg > 0.25 && ctx.quality !== 'low') BW.glow(wg, x, y - 8, 9, '#ff4b2e', Math.min(0.5, rg * 0.6)); } // (K5-S)
        const head = y - (big ? 30 : 22);
        if (u.burn && u.burn.until > s.t) { wg.fillStyle = Math.floor(t * 12 + u.id) % 2 ? '#ff8a3c' : '#ffd84a'; wg.fillRect(x - 2 + (Math.floor(t * 9 + u.id) % 4), head + 2, 1, 2); wg.fillRect(x + 1 - (Math.floor(t * 7 + u.id) % 3), head + 4, 1, 2); }
        if (u.frozenUntil > s.t) { wg.fillStyle = 'rgba(160,220,255,.55)'; wg.fillRect(x - (big ? 11 : 6), head, big ? 22 : 12, y - head + 1); wg.fillStyle = 'rgba(255,255,255,.8)'; wg.fillRect(x - (big ? 9 : 4), head + 2, 2, 1); }
        else if (u.slowUntil > s.t) { wg.fillStyle = '#8fd8ff'; wg.fillRect(x - 3, y + 1, 1, 1); wg.fillRect(x + 2, y + 1, 1, 1); }
        if (u.weakUntil > s.t) { wg.fillStyle = '#b07cff'; wg.fillRect(x + 4, head - 1, 1, 2); wg.fillRect(x + 4, head + 2, 1, 1); }
        if (u.hp < u.max && !u.boss) bar(wg, x - 5, y - (tall ? 38 : u.type === 'bannerman' ? 38 : u.type === 'pikeman' ? 29 : u.type === 'rider' || u.type === 'catapult' ? 31 : 20), 10, 3, u.hp / u.max, u.team === 'blue' ? '#5ad16b' : '#e0524a');
      }

      function drawHUD(g) {
        hits = [];
        const B = s.teams.blue, Rt = s.teams.red;
        // floating "+12" gold from miners (drawn here so the text stays sharp at any zoom)
        for (const f of floats) {
          const sx = (f.x - cam.x) * z, sy = (f.y - cam.y) * z - f.t * 30;
          g.globalAlpha = Math.max(0, 1 - f.t);
          text(g, f.s, sx, sy, FONT(f.col ? 12 : 14, 800), f.col || '#ffd84a', 'center');
          g.globalAlpha = 1;
        }
        // Settings > Gameplay > HUD see-through
        g.save();
        g.globalAlpha = KP.settings.get('gameplay.hudOpacity') / 100;
        // top: three slim strips
        const miners = s.units.filter((u) => u.team === 'blue' && isWorker(u)).length;
        panel(g, 8, 6, 392, 26);
        coin(g, 22, 19, 7);
        text(g, Math.floor(B.gold).toLocaleString('en-US'), 34, 19, FONT(14), '#f3ead6');
        g.fillStyle = '#c9c2b2'; g.fillRect(96, 13, 8, 12);
        text(g, BW.pop(s, 'blue') + '/' + B.cap, 110, 19, FONT(14), '#f3ead6');
        BW.drawFlag(g, 166, 27, 'blue', 0);
        text(g, BW.flagsOwned(s, 'blue') + '/' + s.flags.length, 180, 19, FONT(14), '#f3ead6');
        text(g, '⛏ ' + miners, 226, 19, FONT(13), '#ffd84a');
        bar(g, 272, 14, 70, 10, B.keep.hp / B.keep.max, '#5ad16b');
        if (B.keep.level) text(g, '★'.repeat(B.keep.level), 360, 19, FONT(11), '#f4c542', 'center');
        hits.push({ id: 'top', x: 8, y: 6, w: 392, h: 26, tip: 'Gold · army size · flags held · miners · your keep' });

        const tl = Math.ceil(s.timeLeft);
        panel(g, W / 2 - 40, 4, 80, 28, { border: s.timeLeft < 60 ? '#ff6a5a' : speed > 1 ? '#7ec8ff' : '#8c6a3a' });
        text(g, String(Math.floor(tl / 60)).padStart(2, '0') + ':' + String(tl % 60).padStart(2, '0'), W / 2 - (speed > 1 ? 10 : 0), 18, FONT(16), s.timeLeft < 60 ? '#ff8a7a' : '#f3ead6', 'center');
        if (speed > 1) text(g, '2×', W / 2 + 26, 18, FONT(12, 800), '#7ec8ff', 'center');
        hits.push({ id: 'timer', x: W / 2 - 40, y: 4, w: 80, h: 28, fn: toggleSpeed, tip: kf('[[select:Click|Press {select}]] (or {speed}) to switch game speed 1× / 2×') });

        // (the game's Pause button sits in the top-right corner, so this strip stops before it)
        panel(g, 600, 6, 182, 26);
        bar(g, 608, 14, 56, 10, Rt.keep.hp / Rt.keep.max, '#e0524a');
        g.fillStyle = '#c9c2b2'; g.fillRect(674, 13, 8, 12);
        text(g, BW.pop(s, 'red') + '/' + Rt.cap, 688, 19, FONT(13), '#f3ead6');
        BW.drawFlag(g, 736, 27, 'red', 0);
        text(g, BW.flagsOwned(s, 'red') + '/' + s.flags.length, 750, 19, FONT(13), '#f3ead6');
        hits.push({ id: 'top2', x: 600, y: 6, w: 182, h: 26, tip: 'Enemy keep · enemy army · enemy flags' });

        // (K5-S) Chapter 2: the score, the night, the Warlord
        if (s.mode) {
          const M = s.mode, x = W / 2 - 144, y = 36;
          if (M.kind === 'score') { panel(g, x, y, 300, 22); for (const [team, col, side] of [['blue', BW.teamColor('blue').light, 0], ['red', BW.teamColor('red').light, 1]]) { const k = s.score[team] / M.to, w = 108; g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(side ? x + 152 : x + 40, y + 7, w, 9); g.fillStyle = col; g.fillRect(side ? x + 152 + w * (1 - k) : x + 40, y + 7, w * k, 9); text(g, String(Math.floor(s.score[team])), side ? x + 266 : x + 34, y + 11, FONT(12, 800), '#f3ead6', side ? 'left' : 'right'); } hits.push({ id: 'mode', x, y, w: 300, h: 22, tip: 'Every flag you hold gives a point a second. First to ' + M.to + ' wins.' }); }
          if (M.kind === 'hold') { panel(g, x + 40, y, 220, 22); text(g, s.timeLeft < 30 ? 'The sky is turning grey...' : 'Hold until sunrise · wave ' + s.waveN + (M.next ? ' · next in ' + Math.max(0, Math.ceil(M.next - s.t)) + 's' : ''), W / 2, y + 11, FONT(11, 800), '#ffd84a', 'center'); hits.push({ id: 'mode', x: x + 40, y, w: 220, h: 22, tip: 'You win if your keep still stands when the clock runs out.' }); }
          if (M.kind === 'boss' && s.boss) { panel(g, x, y, 300, 26, { border: '#ff6a5a' }); text(g, 'IRON WARLORD' + (s.boss.alive && !M.gone ? ' · marches in ' + Math.max(0, Math.ceil(M.march - s.t)) + 's' : ''), W / 2, y + 8, FONT(10, 800), '#ffb4a8', 'center'); bar(g, x + 8, y + 15, 284, 7, Math.max(0, s.boss.hp / s.boss.max), '#e0524a'); hits.push({ id: 'mode', x, y, w: 300, h: 26, fn: () => { if (s.boss.alive) glideTo(s.boss.x, s.boss.y); }, tip: kf('The Iron Warlord. [[select:Click|Press {select}]] to look at him. Fell him and you win.') }); }
        }
        // bottom: one slim bar
        const mini = KP.settings.get('gameplay.minimap'), r = miniRect();
        const barW = mini ? r.x - 8 : W;
        if (PIX()) { g.fillStyle = '#211a15'; g.fillRect(0, H - BOT, barW, BOT); g.fillStyle = '#16110d'; for (let yy = H - BOT + 4; yy < H; yy += 4) g.fillRect(0, yy, barW, 1); }
        else { const gr = g.createLinearGradient(0, H - BOT, 0, H); gr.addColorStop(0, 'rgba(36,30,25,.92)'); gr.addColorStop(1, 'rgba(15,12,10,.95)'); g.fillStyle = gr; g.fillRect(0, H - BOT, barW, BOT); }
        g.fillStyle = '#8c6a3a'; g.fillRect(0, H - BOT, barW, 2);
        // (K5-S) thirteen narrower cards once you have any of Chapter 2's units, the old eight until then
        const wide = CH2.some((t2) => B.roster.includes(t2)), cards = wide ? BW.PLAYER_ROSTER : BW.PLAYER_ROSTER.filter((t2) => !CH2.includes(t2));
        cards.forEach((ty, i) => {
          const st = BW.UNITS[ty], x = wide ? 3 + i * 32 : 6 + i * 46, y = H - BOT + 5, w = wide ? 31 : 44, h = 56;
          const locked = !B.roster.includes(ty), cost = BW.unitCost(s, ty), poor = B.gold < cost;
          const qa = BW.activeTraining(s, 'blue').find((q) => q.type === ty), training = qa ? 1 - qa.left / qa.total : -1, nQ = BW.queuedOf(s, 'blue', ty);
          const hov = hover && hover.id === 'card' + i;
          panel(g, x, y, w, h, { top: locked ? '#2a2a30' : '#2c4d9a', bottom: locked ? '#141418' : '#142857', border: hov ? '#f4c542' : '#8c6a3a' });
          g.imageSmoothingEnabled = false;
          const sc = (st.radius > 4 ? 0.85 : 1.1) * (wide ? 0.82 : 1);
          g.save(); if (locked) g.globalAlpha *= 0.35;
          g.drawImage(BW.unitSprite(ty, 'blue', 0, 1), x + w / 2 - 24 * sc, y + 42 - 36 * sc, 48 * sc, 40 * sc);
          g.restore();
          if (training >= 0) { // training now: a light fill rises from the bottom of the card
            const fh = Math.round((h - 4) * Math.min(1, training));
            g.fillStyle = 'rgba(126,200,255,.28)'; g.fillRect(x + 2, y + h - 2 - fh, w - 4, fh);
            g.fillStyle = '#7ec8ff'; g.fillRect(x + 2, y + h - 3 - fh, w - 4, 1);
          }
          if (nQ) { // how many of this unit are waiting (including the one training)
            g.fillStyle = '#f4c542'; if (PIX()) { g.fillRect(x + w - 16, y + 3, 14, 13); g.fillStyle = '#2a1d0c'; g.fillRect(x + w - 16, y + 15, 14, 1); } else { g.beginPath(); g.arc(x + w - 9, y + 9, 7, 0, Math.PI * 2); g.fill(); }
            text(g, String(nQ), x + w - 9, y + 9.5, FONT(10, 800), '#2a1d0c', 'center');
          }
          text(g, kl(CARD_ACTIONS[i], true), x + (wide ? 3 : 5), y + 8, FONT(wide ? 9 : 10, 800), '#f3ead6');
          if (locked) text(g, '🔒', x + w / 2, y + 26, FONT(14), '#fff', 'center');
          text(g, String(cost), x + w / 2, y + h - 7, FONT(10, 800), locked ? '#777' : poor ? '#ff8a7a' : '#ffd84a', 'center');
          hits.push({ id: 'card' + i, x, y, w, h, fn: () => spawn(ty),
            tip: locked ? st.name + (s.custom ? ' — not allowed in this Custom Battle.' : ' — locked. Win more battles to unlock it.') : st.name + ' (' + kl(CARD_ACTIONS[i]) + ') · ' + cost + ' gold · trains in ' + Math.round(BW.unitBuild(s, ty) * 10) / 10 + 's · ' + st.info + ' · HP ' + st.hp + (st.worker ? '' : ' · Damage ' + st.dmg) + (nQ ? kf(' · [[command:right-click|{command}]]: cancel one (gold back)') : '') });
        });
        ORDERS.forEach((o, i) => {
          const x = 424 + i * 44, y = H - BOT + 6, w = 42, h = 54;
          const on = B.stance === o.k, hov = hover && hover.id === 'order' + i;
          panel(g, x, y, w, h, { border: on ? '#f4c542' : hov ? '#d8b26a' : '#8c6a3a', bw: on ? 2.5 : 1.5 });
          g.save(); g.translate(x + w / 2, y + 21); g.scale(0.75, 0.75); orderIcon(g, o.k, 0, 0, on ? '#f4c542' : '#e6d6b8'); g.restore();
          text(g, o.label, x + w / 2, y + 45, FONT(10, 700), on ? '#f4c542' : '#e6d6b8', 'center');
          hits.push({ id: 'order' + i, x, y, w, h, fn: () => giveOrder(o.k),
            tip: o.label + ' (' + kl(o.action) + ') · ' + (selection.size ? 'for the selected troops' : 'for all troops, and new troops too') });
        });
        {
          const up = BW.nextKeepUpgrade(s, 'blue'), x = 602, y = H - BOT + 6, w = 80, h = 54, hov = hover && hover.id === 'upkeep';
          panel(g, x, y, w, h, { border: hov ? '#f4c542' : '#8c6a3a', bw: 1.5 });
          text(g, kl('upgradeKeep', true) + ' · KEEP', x + w / 2, y + 11, FONT(9, 800), '#c9b48f', 'center');
          text(g, up ? 'Upgrade ' + '★'.repeat(B.keep.level + 1) : 'Maxed', x + w / 2, y + 27, FONT(12), up ? '#f3ead6' : '#9fe3a0', 'center');
          if (up) text(g, up.cost + ' gold', x + w / 2, y + 43, FONT(10, 800), B.gold >= up.cost ? '#ffd84a' : '#ff8a7a', 'center');
          hits.push({ id: 'upkeep', x, y, w, h, fn: upgradeKeep,
            tip: up ? kf('Upgrade your keep ({upgradeKeep}): +') + up.hp + ' health, stronger arrows, one more troop training at once (' + BW.lanes(s, 'blue') + ' → ' + (BW.lanes(s, 'blue') + 1) + ') and more waiting in line (' + BW.queueMax(s, 'blue') + ' → ' + BW.TRAINING.queueByLevel[B.keep.level + 1] + ')' : 'Your keep is fully upgraded (' + BW.lanes(s, 'blue') + ' troops train at once)' });
        }
        // training queue: small icons, only while something is training
        if (B.queue.length) {
          // (K3-J) up to 10 in line: two rows of five small slots
          const QM = BW.queueMax(s, 'blue'), x = 686, y = H - BOT + 6, w = 112, h = 54, hov = hover && hover.id === 'queue';
          panel(g, x, y, w, h, { border: hov ? '#f4c542' : '#8c6a3a', bw: 1.5 });
          text(g, 'TRAINING ' + B.queue.length + '/' + QM + ' · ' + BW.lanes(s, 'blue') + '×', x + w / 2, y + 9, FONT(9, 800), '#c9b48f', 'center');
          for (let i = 0; i < QM; i++) {
            const sx = x + 6 + (i % 5) * 20, sy = y + 16 + Math.floor(i / 5) * 18, q = B.queue[i];
            g.fillStyle = q ? 'rgba(44,77,154,.55)' : 'rgba(0,0,0,.3)'; g.fillRect(sx, sy, 19, 17);
            if (!q) continue;
            g.imageSmoothingEnabled = false;
            const big = BW.UNITS[q.type].radius > 4;
            g.drawImage(BW.unitSprite(q.type, 'blue', 0, 1), sx + 9.5 - (big ? 10 : 11), sy + (big ? 1 : -4), big ? 20 : 22, big ? 17 : 19);
            if (q.active) { g.fillStyle = '#0b0908'; g.fillRect(sx, sy + 15, 19, 2); g.fillStyle = '#7ec8ff'; g.fillRect(sx, sy + 15, Math.round(19 * (1 - q.left / q.total)), 2); g.strokeStyle = '#7ec8ff'; g.lineWidth = 1; g.strokeRect(sx + 0.5, sy + 0.5, 18, 16); }
            if (hover && hover.id === 'q' + i) { g.fillStyle = 'rgba(200,40,30,.55)'; g.fillRect(sx, sy, 19, 17); text(g, '✕', sx + 9.5, sy + 8.5, FONT(12, 900), '#fff', 'center'); }
            hits.push({ id: 'q' + i, x: sx, y: sy, w: 19, h: 17, fn: () => cancel(i), tip: 'Cancel this ' + BW.UNITS[q.type].name + ' (all ' + (q.paid != null ? q.paid : BW.unitCost(s, q.type)) + kf(' gold back) · {cancelTrain} cancels the last one') });
          }
          const act = BW.activeTraining(s, 'blue'), next = B.queue.filter((q) => !act.includes(q)).map((q) => BW.UNITS[q.type].name);
          hits.push({ id: 'queue', x, y, w, h,
            tip: 'Training ' + act.map((q) => BW.UNITS[q.type].name + ' (' + Math.max(0, q.left).toFixed(1) + 's)').join(' and ') + (next.length ? ' · then ' + next.join(', ') : '') + ' · up to ' + BW.lanes(s, 'blue') + ' different troops at once (upgrade your keep for more), ' + BW.queueMax(s, 'blue') + ' in line' });
        }
        if (aiming) {
          const dfd = aiming === 'defend', who = selection.size ? selection.size + (selection.size === 1 ? ' troop' : ' troops') : 'the whole army';
          const line = (dfd ? kf('DEFEND AREA · [[select:click|{select}]] to send ') + who : kf('ATTACK · [[select:click|{select}]] to send ') + who + ' after the enemies inside') + kf(' · [[pad:wheel|{wheel}]] = size (') + aimR + kf(') · [[command:right-click|{command}]] or ') + kl(dfd ? 'defendArea' : 'attackArea') + ' = cancel';
          g.font = FONT(12, 800); const w = mw(g, line) + 24;
          panel(g, W / 2 - w / 2, TOP + 8, w, 24, { border: dfd ? '#5aa9ff' : '#ff5a4a', bw: 2 });
          text(g, line, W / 2, TOP + 20, FONT(12, 800), dfd ? '#bfe0ff' : '#ffc4bb', 'center');
        }
        // group buttons (K3-G), top left under the gold bar
        for (let i = 0; i < BW.GROUPS; i++) {
          const x = 8 + i * 82, y = 38, n = groups[i] ? groups[i].filter((id) => s.units.some((u) => u.id === id && u.alive)).length : 0;
          const on = n && groups[i].every((id) => selection.has(id) || !s.units.some((u) => u.id === id && u.alive)) && selection.size === n, hov = hover && hover.id === 'grp' + i;
          panel(g, x, y, 78, 20, { border: on ? '#7ec8ff' : hov ? '#f4c542' : '#8c6a3a' });
          text(g, groupKeyName(i), x + 9, y + 10, FONT(11, 800), '#f4c542', 'center');
          text(g, n ? n + (n === 1 ? ' troop' : ' troops') : 'empty', x + Math.max(18, 6 + (g.font = FONT(10, 700), mw(g, groupKeyName(i))) + 6), y + 10, FONT(10, 700), n ? '#f3ead6' : 'rgba(243,234,214,.5)');
          hits.push({ id: 'grp' + i, x, y, w: 78, h: 20, fn: () => groupKey(i), tip: 'Group ' + groupKeyName(i) + kf(': [[select:click|{select}]] or press ') + groupKeyName(i) + ' to select it (twice to look at it) · ' + shiftName() + kf('+[[select:click|{select}]] or ') + shiftName() + '+' + groupKeyName(i) + ' saves the selected troops' });
        }
        // (K5-H) the plan's posts: the type's name on each
        if (castlePop || planMode) for (const [t2, P] of Object.entries(B.plan)) { const sx = (P.x - cam.x) * z, sy = (P.y - cam.y) * z - 14; if (sx > -40 && sx < W + 40 && sy > TOP && sy < H - BOT) { g.font = FONT(10, 800); const tw = mw(g, BW.UNITS[t2].name) + 10; panel(g, sx - tw / 2, sy - 9, tw, 16, { border: '#5aa9ff', bw: 1 }); text(g, BW.UNITS[t2].name, sx, sy - 1, FONT(10, 800), '#cfe3ff', 'center'); } }
        // (K5-H) the defense-plan banner
        if (planMode) {
          const ty = planMode.types[planMode.i], bw = 560, bx = W / 2 - bw / 2, by = H - BOT - 58; // (above the unit bar, clear of the messages)
          panel(g, bx, by, bw, 46, { border: '#5aa9ff', bw: 2 });
          text(g, 'DEFENSE PLAN · ' + (planMode.i + 1) + ' of ' + planMode.types.length + ': ' + BW.UNITS[ty].name.toUpperCase(), bx + 12, by + 13, FONT(12, 900), '#cfe3ff');
          text(g, kf('[[select:Click|Press {select}]] where they defend when let out · [[pad:wheel|{wheel}]] = size · [[command:right-click|{command}]] = skip · ') + keyOf('clearSel') + ' = stop', bx + 12, by + 32, FONT(10, 700), '#e8dcc0');
          const dx = bx + bw - 76; panel(g, dx, by + 10, 66, 26, { border: hover && hover.id === 'planDone' ? '#f4c542' : '#8c6a3a', bw: 1.5 }); text(g, 'Done', dx + 33, by + 23, FONT(11, 800), '#9fe3a0', 'center');
          hits.push({ id: 'planDone', x: dx, y: by + 10, w: 66, h: 26, fn: () => { planMode = null; castlePop = true; msg('Defense plan saved', '#9fe3a0'); } });
        }
        // (K5-H) the castle's pop-up: what is inside, letting them out, the defense plan, what new troops do
        if (castlePop && B.keep.alive) {
          const K = B.keep, cap = BW.castleCap(s, 'blue'), n = B.stored.length, pw = 340, ph = 150;
          const kx = (K.x - cam.x) * z, ky = (K.y - cam.y) * z;
          const px = Math.max(4, Math.min(W - pw - 4, kx + 30)), py = Math.max(TOP + 4, Math.min(H - BOT - ph - 4, ky - ph - 20));
          panel(g, px, py, pw, ph, { border: '#f4c542', bw: 2 });
          text(g, 'CASTLE · ' + n + ' / ' + cap + ' inside', px + 10, py + 12, FONT(12, 900), '#f4c542');
          { const bx2 = px + pw - 24; text(g, '✕', bx2 + 8, py + 12, FONT(12, 900), '#c9b48f', 'center'); hits.push({ id: 'cpClose', x: bx2, y: py + 2, w: 20, h: 20, fn: () => { castlePop = false; } }); }
          const counts = {}; for (const u of B.stored) counts[u.type] = (counts[u.type] || 0) + 1;
          let line = Object.entries(counts).map(([t2, c]) => BW.UNITS[t2].name + ' ×' + c).join(' · ') || kf('Empty: pick troops and [[command:right-click|press {command} on]] the castle (or [[select:drag|hold {select} and move]] them onto it).');
          g.font = FONT(10, 700); while (mw(g, line) > pw - 20 && line.length > 8) line = line.slice(0, -2) + '…';
          text(g, line, px + 10, py + 28, FONT(10, 700), n ? '#e8dcc0' : '#a89878');
          const btn = (id, label, x, y, w, col, fn, off, tip) => { const hov = hover && hover.id === id; panel(g, x, y, w, 22, { border: off ? '#5a4a3a' : hov ? '#f4c542' : '#8c6a3a', bw: 1.5 }); text(g, label, x + w / 2, y + 11, FONT(10, 800), off ? '#6a6a6a' : col, 'center'); hits.push({ id, x, y, w, h: 22, fn: off ? null : fn, tip }); };
          const hasPlan = Object.keys(B.plan).length > 0, empty = !n;
          const let1 = (how, label) => () => { const c = BW.release(s, 'blue', how); msg(c + (c === 1 ? ' troop' : ' troops') + ' out of the castle' + label, '#9fe3a0'); ctx.audio.tone({ freq: 523, type: 'triangle', dur: 0.08, vol: 0.06 }); };
          btn('cpOut', 'Let out', px + 10, py + 40, 74, '#e8dcc0', let1('army', ': they join the army'), empty, 'They come out and follow the army’s order');
          btn('cpAtk', '⚔ Attack', px + 90, py + 40, 74, '#ff8a7a', let1('attack', ': attacking'), empty, 'They come out and march on the enemy keep');
          btn('cpDef', 'Defend', px + 170, py + 40, 74, '#9fd0ff', let1('defend', ': defending'), empty, 'They come out and guard your keep');
          btn('cpPlan', 'By plan', px + 250, py + 40, 80, '#9fe3a0', let1('plan', ' to their posts'), empty || !hasPlan, hasPlan ? 'Each type goes to its post in your defense plan (types without one follow the army)' : 'Make a defense plan first');
          btn('cpMake', 'Make Defense Plan', px + 10, py + 68, 150, '#cfe3ff', startPlan, false, kf('[[select:Click|Press {select}]] on the map where each type should defend when it is let out'));
          btn('cpClear', 'Clear plan', px + 166, py + 68, 90, '#c9b48f', () => { B.plan = {}; msg('Defense plan cleared'); }, !hasPlan, 'Forget every post');
          text(g, 'New troops:', px + 10, py + 106, FONT(10, 800), '#c9b48f');
          BW.AFTER_TRAIN.forEach((A, i) => { const on = B.afterTrain === A.id, x = px + 10 + i * 81, y = py + 116, hov = hover && hover.id === 'cpAfter' + i;
            panel(g, x, y, 77, 22, { border: on ? '#f4c542' : hov ? '#d8b26a' : '#8c6a3a', bw: on ? 2.5 : 1.5 });
            text(g, A.name, x + 38, y + 11, FONT(9, 800), on ? '#f4c542' : '#e8dcc0', 'center');
            hits.push({ id: 'cpAfter' + i, x, y, w: 77, h: 22, fn: () => { BW.setAfterTrain(s, 'blue', A.id); msg('New troops: ' + A.info); }, tip: A.info }); });
        }
        // (K5-F) a miner's pop-up: fight, back to mining, Boost
        if (minerPop) {
          const mu = s.units.find((v) => v.id === minerPop.id && v.alive && v.team === 'blue');
          if (!mu) minerPop = null;
          else {
            const bx0 = Math.round((mu.x - cam.x) * z), by0 = Math.round((mu.y - cam.y) * z) - 18 * z;
            const btns = [mu.armed ? { id: 'mpMine', label: '⛏ Back to mining', col: '#d8b26a', fn: () => { BW.armMiner(s, 'blue', mu.id, false); minerPop = null; selection.delete(mu.id); msg('Back to mining'); } }
              : { id: 'mpFight', label: '⚔ Fight', col: '#ff8a7a', fn: () => { BW.armMiner(s, 'blue', mu.id, true); minerPop = null; selection = new Set([mu.id]); msg(kf('This miner fights now · [[command:right-click|{command}]] to send it · [[select:double-click|{select} twice on]] it to send it back')); } }];
            if (B.enchants) { const cost = BW.enchantCost(mu, 'boost'); btns.push({ id: 'mpBoost', label: cost == null ? '✦ Boost: MAX' : '✦ Boost ' + (mu.ench ? 'Lv' + (mu.ench.level + 1) + ' ' : '') + cost + 'g', col: '#ffd84a', off: cost == null || B.gold < cost, fn: () => { if (cost != null) enchantOne(mu, 'boost'); minerPop = null; } }); }
            btns.push({ id: 'mpClose', label: '✕', col: '#c9b48f', fn: () => { minerPop = null; } });
            g.font = FONT(11, 800); const bw = btns.map((b) => mw(g, b.label) + 14), tw = bw.reduce((a, b) => a + b, 0) + 4 * (btns.length - 1) + 12;
            const px = Math.max(4, Math.min(W - tw - 4, bx0 - tw / 2)), py = Math.max(TOP + 4, by0 - 34);
            panel(g, px, py, tw, 30, { border: '#f4c542', bw: 2 });
            let x = px + 6;
            btns.forEach((b, i) => { const w = bw[i], hov = hover && hover.id === b.id; panel(g, x, py + 4, w, 22, { border: hov && !b.off ? '#f4c542' : '#8c6a3a', bw: 1.5 }); text(g, b.label, x + w / 2, py + 15, FONT(11, 800), b.off ? '#777' : b.col, 'center'); hits.push({ id: b.id, x, y: py + 4, w, h: 22, fn: b.off ? null : b.fn, tip: b.id === 'mpBoost' ? 'Boost on this miner: nearby troops move faster and hit harder' : null }); x += w + 4; });
          }
        }
        // enchant panel (K3-K): the troops you picked (or the one you control). K5-G: several types at once.
        { const cu0 = BW.controlled(s, 'blue');
          const picked = cu0 ? [cu0] : s.units.filter((u) => selection.has(u.id) && u.alive && u.team === 'blue' && !isWorker(u));
          if (picked.length) {
            const x0 = 8, y0 = Math.min(H - BOT - 110, hintTop - 68); // (K5-R: above the hint lines, however many there are)
            if (!B.enchants) { panel(g, x0, y0, 330, 26); text(g, '✦ Enchantments unlock when you win Green Vale', x0 + 10, y0 + 13, FONT(11, 700), '#c9b48f'); }
            else {
              panel(g, x0, y0, 5 * 76 + 10, 62);
              const one = picked.length === 1 ? picked[0] : null, same = picked.every((u) => u.ench && u.ench.kind === (picked[0].ench || {}).kind && u.ench.level === picked[0].ench.level), cur = same ? picked[0].ench : null, ce = cur && BW.ENCHANTS[cur.kind], ids = picked.map((u) => u.id);
              const counts = {}; for (const u of picked) counts[u.type] = (counts[u.type] || 0) + 1;
              const names = Object.entries(counts).map(([t2, n]) => BW.UNITS[t2].name + (one ? '' : ' ×' + n));
              let title = (one ? '✦ ENCHANT THIS ' + names[0].toUpperCase() : '✦ ENCHANT THESE ' + picked.length + ': ' + names.join(', ')) + (cur ? ' · now: ' + ce.name + ' ' + 'I'.repeat(cur.level) : '');
              g.font = FONT(9, 800); while (mw(g, title) > 5 * 76 - 6 && title.length > 8) title = title.slice(0, -2) + '…';
              text(g, title, x0 + 10, y0 + 10, FONT(9, 800), cur ? ce.color : '#c9b48f');
              BW.ENCHANT_LIST.forEach((k, i) => {
                const E = BW.ENCHANTS[k], x = x0 + 6 + i * 76, y = y0 + 18, w = 72, h = 38, plan = BW.enchantPlan(s, 'blue', ids, k), ok = plan.ids.length > 0 || plan.max.length > 0, cost = plan.ids.length ? plan.cost : null, mine = cur && cur.kind === k, hov = hover && hover.id === 'ench' + i;
                panel(g, x, y, w, h, { border: mine ? E.color : hov && ok ? '#f4c542' : '#8c6a3a', bw: mine ? 2.5 : 1.5 });
                g.fillStyle = ok ? E.color : '#555'; g.fillRect(x + 6, y + 7, 6, 6);
                text(g, E.name, x + 16, y + 11, FONT(10, 800), ok ? '#f3ead6' : '#777');
                text(g, !ok ? (one ? 'not for it' : 'not for them') : cost == null ? 'MAX' : (mine ? 'Lv' + (cur.level + 1) + ' · ' : '') + cost + ' g', x + w / 2, y + 28, FONT(10, 800), !ok ? '#777' : cost == null ? '#9fe3a0' : B.gold >= cost ? '#ffd84a' : plan.can ? '#ffb45a' : '#ff8a7a', 'center');
                hits.push({ id: 'ench' + i, x, y, w, h, fn: () => (one ? enchantOne(one, k) : enchantMany(picked, k)),
                  tip: E.name + ': ' + E.info + (one ? (ok ? (cost == null ? ' · fully upgraded' : (mine ? ' · upgrade to level ' + (cur.level + 1) : cur ? ' · replaces ' + ce.name : '') + ' · ' + cost + ' gold') : ' · a ' + names[0] + ' can only take Boost')
                    : (plan.ids.length ? ' · ' + plan.ids.length + ' of them, ' + cost + ' gold in all' + (plan.can < plan.ids.length ? ' (you can pay for ' + plan.can + ')' : '') : '') + (plan.max.length ? ' · ' + plan.max.length + ' already at the top' : '') + (plan.no.length ? ' · not for ' + plan.no.length : '')) });
              });
            }
          } }
        // just above the bar: what's selected, and the controls for the first few seconds
        const cu = BW.controlled(s, 'blue');
        if (drawing) text(g, drawing.pts ? 'Let go to give the order' : kf('{drawArea}: hold [[select:the left mouse button|{select}]] and draw a shape · [[command:right-click|{command}]] or {drawArea} cancels'), 10, H - BOT - 46, FONT(12, 800), '#9fd0ff');
        const barLines = [];
        barLines.push([(cu ? 'You control a ' + BW.UNITS[cu.type].name + kf(' · {panUp+panLeft+panDown+panRight} move · [[command:right-click|{command} on]] an enemy to aim · {control} let go') : (selection.size ? selection.size + kf(' selected · [[command:right-click|{command}]] to move or attack · {attackArea} attack (circle enemies) · {defendArea} defend area · {drawArea} draw an area · ') + shiftName() + kf('+{group1+group2+group3+group4} save group · {control} take control') : 'Nothing selected · orders go to everyone') + ' · ' + keyOf('selectAll') + ' select all · ' + keyOf('clearSel') + ' clear · ' + keyOf('keepView') + ' keep'), '#fff6dc', 1]);
        if (KP.settings.get('gameplay.hints') && s.t < 14) {
          barLines.push([kf('{panUp+panLeft+panDown+panRight} move the camera · [[pad:wheel|{wheel}]] zooms (out to the whole map) · ') + shiftName() + kf('+[[command:right-click|{command}]] adds a rally flag · {orderAttack+orderDefend+orderRally+orderRetreat} orders · {attackArea} / {defendArea} attack / defend an area · [[select:drag|hold {select}]] to select · {minimap} map'), '#ffe9a8', Math.min(1, 14 - s.t)]);
        }
        hintTop = barHints(g, barLines);
        // zoom buttons, just above the minimap corner
        [['−', -1, kf('Zoom out ([[pad:{wheel} or {zoomOut}|{wheel}]])')], ['+', 1, kf('Zoom in ([[pad:{wheel} or {zoomIn}|{wheel}]])')]].forEach(([lab, st2, tip], i) => {
          const x = W - 62 + i * 28, y = H - BOT - 28, hov = hover && hover.id === 'zoom' + i;
          panel(g, x, y, 24, 22, { border: hov ? '#f4c542' : '#8c6a3a' });
          text(g, lab, x + 12, y + 11, FONT(15, 800), '#f3ead6', 'center');
          hits.push({ id: 'zoom' + i, x, y, w: 24, h: 22, fn: () => zoomBy(st2, W / 2, (H - BOT) / 2), tip });
        });
        const zoomTxt = 'Zoom ' + Math.round(zTarget * 100) / 100 + '×'; g.font = FONT(11, 700); const zw = mw(g, zoomTxt); g.fillStyle = 'rgba(16,12,9,.72)'; g.fillRect(W - 68 - zw - 4, H - BOT - 25, zw + 6, 16); text(g, zoomTxt, W - 68, H - BOT - 17, FONT(11, 700), 'rgba(255,246,220,.85)', 'right');
        // minimap (M)
        if (!mini) {
          panel(g, W - 120, H - 34, 112, 26);
          text(g, kf('Map · {minimap}'), W - 64, H - 21, FONT(12), '#e6d6b8', 'center');
          hits.push({ id: 'showmini', x: W - 120, y: H - 34, w: 112, h: 26, fn: () => KP.settings.set('gameplay.minimap', true), tip: kf('Show the minimap ({minimap})') });
        } else {
          g.fillStyle = 'rgba(11,9,8,.9)'; g.fillRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
          g.strokeStyle = '#8c6a3a'; g.lineWidth = 1.5; g.strokeRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8);
          g.imageSmoothingEnabled = true;
          g.drawImage(terrain, r.x, r.y, r.w, r.h);
          g.imageSmoothingEnabled = false;
          for (const m of s.mines) { g.fillStyle = m.gold > 0 ? '#ffd84a' : '#777'; g.fillRect(r.x + m.x * r.sc - 1.5, r.y + m.y * r.sc - 1.5, 3, 3); }
          for (const f of s.flags) { g.fillStyle = f.owner ? BW.teamColor(f.owner).light : '#ffffff'; g.fillRect(r.x + f.x * r.sc - 1.5, r.y + f.y * r.sc - 1.5, 3, 3); }
          for (const u of s.units) { g.fillStyle = BW.teamColor(u.team).main; g.fillRect(r.x + u.x * r.sc - 1, r.y + u.y * r.sc - 1, 2, 2); }
          for (const name of ['blue', 'red']) { const k = s.teams[name].keep; g.fillStyle = BW.teamColor(name).dark; g.fillRect(r.x + k.x * r.sc - 3, r.y + k.y * r.sc - 3, 6, 6); g.strokeStyle = '#fff'; g.lineWidth = 1; g.strokeRect(r.x + k.x * r.sc - 3, r.y + k.y * r.sc - 3, 6, 6); }
          g.strokeStyle = '#fff'; g.lineWidth = 1;
          g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip(); // the camera can go past the map edge
          g.strokeRect(r.x + cam.x * r.sc, r.y + cam.y * r.sc, vw * r.sc, vh * r.sc);
          g.restore();
          hits.push({ id: 'mini', x: r.x, y: r.y, w: r.w, h: r.h, mini: true, tip: kf('Minimap: [[select:left-click|{select}]] to look, [[command:right-click|{command}]] to send selected troops, {minimap} to hide') });
        }
        hits.push({ id: 'bar', x: 0, y: H - BOT, w: barW, h: BOT });

        g.restore();
        // tooltip
        if (hover && hover.tip && KP.settings.get('gameplay.tooltips')) {
          g.font = FONT(13, 600);
          const w = mw(g, hover.tip) + 20;
          const x = Math.min(W - w - 6, Math.max(6, inp.mouse.x - w / 2)), y = hover.y < 100 ? 38 : H - BOT - 48;
          panel(g, x, y, w, 28);
          text(g, hover.tip, x + 10, y + 14, FONT(13, 600), '#f3ead6');
        }
        // messages
        msgs.forEach((m, i) => {
          const a = Math.max(0, Math.min(1, 3 - m.t));
          g.globalAlpha = a;
          g.font = FONT(15);
          const w = mw(g, m.str) + 24, x = W / 2 - w / 2, y = (s.mode ? 68 : 40) + i * 28;
          g.fillStyle = 'rgba(15,12,10,.72)'; g.fillRect(x, y, w, 24);
          text(g, m.str, W / 2, y + 12, FONT(15), m.col, 'center');
          g.globalAlpha = 1;
        });
        // drag box
        if (drag && !drag.mini) {
          const m = inp.mouse;
          g.strokeStyle = '#f4e04d'; g.lineWidth = 1.5; g.setLineDash([6, 4]);
          g.strokeRect(Math.min(drag.x0, m.x), Math.min(drag.y0, m.y), Math.abs(m.x - drag.x0), Math.abs(m.y - drag.y0));
          g.setLineDash([]);
          g.fillStyle = 'rgba(244,224,77,.08)';
          g.fillRect(Math.min(drag.x0, m.x), Math.min(drag.y0, m.y), Math.abs(m.x - drag.x0), Math.abs(m.y - drag.y0));
        }
      }

      /* ---------------- loop ---------------- */
      function update(dt) {
        t += dt;
        if (mode === 'campaign') {
          const m = inp.mouse;
          hover = m.inside ? hudHit(m.x, m.y) : null;
          if (inp.wasPressed('select') && !customBox) { const h = hudHit(m.x, m.y); if (h && h.fn) { h.fn(); ctx.audio.tone({ freq: 660, type: 'square', dur: 0.05, vol: 0.06, filter: 3000 }); } }
          if (inp.wasPressed('start') && !customBox) startBattle();
          return;
        }
        if (ended) return;
        battleInput(dt);
        for (let i = 0; i < speed && !s.over; i++) BW.step(s, dt); // 2× speed = two rule steps per frame
        for (const id of selection) if (!s.units.some((u) => u.id === id)) selection.delete(id);
        if (s.flags.length && BW.flagsOwned(s, 'blue') === s.flags.length) ctx.achieve('all-flags');
        else if (s.flags.length && ctx.progress) ctx.progress('all-flags', Math.floor((BW.flagsOwned(s, 'blue') / s.flags.length) * 100)); // (K6-A)
        if (s.teams.blue.controlled != null && !BW.controlled(s, 'blue')) { BW.control(s, 'blue', null); msg('The unit you controlled has fallen', '#ffb4a8'); }
        for (let i = floats.length - 1; i >= 0; i--) { floats[i].t += dt; if (floats[i].t > 1) floats.splice(i, 1); }
        handleEvents();
        for (let i = fx.length - 1; i >= 0; i--) {
          const p = fx[i]; p.life -= dt;
          if (p.life <= 0) { fx.splice(i, 1); continue; }
          if (p.smoke) { p.r += dt * 4; p.y -= dt * 8; p.a -= dt * 0.3; }
          else { p.x += p.vx * dt; p.y += p.vy * dt; if (!p.nograv) p.vy += 120 * dt; } // (K5-E: element sparks float)
        }
        for (let i = beams.length - 1; i >= 0; i--) { beams[i].t += dt; if (beams[i].t > 0.25) beams.splice(i, 1); }
        for (let i = marks.length - 1; i >= 0; i--) { marks[i].t += dt; if (marks[i].t > (marks[i].corpse ? 10 : 0.5)) marks.splice(i, 1); }
        for (let i = msgs.length - 1; i >= 0; i--) { msgs[i].t += dt; if (msgs[i].t > 3) msgs.splice(i, 1); }
        if (s.over && !ended) finish();
      }

      let palCheck = 0;
      function render(alpha, dt) {
        const g = ctx.g;
        if ((palCheck -= dt || 0) <= 0) { palCheck = 0.5; checkPalette(); }
        if (mode === 'campaign') {
          const info = drawCampaign(g);
          g.imageSmoothingEnabled = false;
          const nU = chapter === 2 || CH2.some((t2) => info.have.includes(t2)) ? BW.PLAYER_ROSTER.length : 8, pitch = nU > 8 ? 31 : 45;
          BW.PLAYER_ROSTER.slice(0, nU).forEach((ty, i) => {
            const got = info.have.includes(ty);
            g.save(); if (!got) g.globalAlpha = 0.25;
            g.drawImage(BW.unitSprite(ty, 'blue', 0, 1), info.x + i * pitch - (nU > 8 ? 8 : 2), info.y - 4, 44, 37);
            g.restore();
            text(g, nU > 8 ? (got ? '' : '🔒') : (got ? '' : '🔒') + BW.UNITS[ty].name, info.x + i * pitch + (nU > 8 ? 14 : 20), info.y + 40 + (nU > 8 ? 0 : (i % 2) * 11), FONT(9, 600), got ? '#e6d6b8' : '#8a7a66', 'center');
          });
          return;
        }
        drawWorld();
        // (K5-S) night: darkness, with light around your keep and your troops; it lifts as the sun comes up
        g.imageSmoothingEnabled = false;
        g.drawImage(world, -padL * z, -padT * z, world.width * z, world.height * z);
        if (s.map.night && !s.custom) {
          const dark = 0.42 * Math.min(1, s.timeLeft / 25), k = s.teams.blue.keep;
          g.save(); g.fillStyle = 'rgba(12,16,52,' + dark.toFixed(3) + ')'; g.fillRect(0, 0, W, H); g.restore();
          if (ctx.quality !== 'low') { g.save(); g.globalCompositeOperation = 'lighter'; const lamp = (x, y, r, a) => { const sx = (x - cam.x) * z, sy = (y - cam.y) * z, R2 = r * z; if (sx < -R2 || sy < -R2 || sx > W + R2 || sy > H + R2) return; const gr = g.createRadialGradient(sx, sy, 0, sx, sy, R2); gr.addColorStop(0, 'rgba(255,190,110,' + a + ')'); gr.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = gr; g.fillRect(sx - R2, sy - R2, R2 * 2, R2 * 2); }; lamp(k.x, k.y - 20, 120, (0.2 + 0.02 * Math.sin(t * 7)) * dark * 2); for (const f of s.flags) lamp(f.x, f.y - 10, 44, 0.12 * dark * 2); g.restore(); }
        }
        drawHUD(g);
      }

      // For testing from the browser console.
      BW.debug = { toggleControl, cancel, get aiming() { return aiming; }, get aimR() { return aimR; }, get battle() { return s; }, get mode() { return mode; }, get hover() { return hover; }, get selection() { return selection; }, get zoom() { return z; }, cam };

      // Quit (pause menu) goes back to the campaign map first (K2-K)
      // (K5-S) the Train wheel holds the units you can train here
      const padItems = (b) => { if (b !== 4 || mode !== 'battle' || !s) return null; const quick = KP.PAD.styleOf('banner-war') === 'quick', L = BW.PLAYER_ROSTER.map((t2, i) => [CARD_ACTIONS[i], BW.UNITS[t2].name, t2]).filter((q, i) => (CH2.includes(q[2]) ? s.teams.blue.roster.includes(q[2]) : true) && !(quick && i < 4)).map((q) => [q[0], q[1]]); return { title: 'Train', items: quick ? L.concat([['cancelTrain', 'Cancel last']]) : L }; };
      const inMatch = () => mode === 'battle';
      const padSpots = () => (mode === 'campaign' ? hits.filter((h) => h.fn).map((h) => ({ x: h.x, y: h.y, w: h.w, h: h.h })) : null); // (K6-D)
      function back() { if (customBox) customBox.close(); mode = 'campaign'; ended = false; aiming = null; drawing = null; drag = null; selection = new Set(); ctx.audio.music.play('kingdom'); }
      // Dev Mode tools (K3-L): shown in the pause menu when Dev Mode is on. Each returns a message.
      function devTools() {
        const out = [];
        if (mode === 'battle' && s && !ended && !s.over) {
          out.push({ label: '+1000 gold', fn: () => { s.teams.blue.gold += 1000; return '+1000 gold'; } });
          out.push({ label: 'Enchantments on for this battle', fn: () => { s.teams.blue.enchants = true; return kf('Enchantments are on: [[select:click|press {select} on]] one of your troops'); } });
          out.push({ label: 'Every unit in this battle', fn: () => { s.teams.blue.roster = BW.PLAYER_ROSTER.slice(); return 'Every unit can be trained in this battle'; } });
          out.push({ label: 'Win this battle', info: 'the enemy keep falls', fn: () => { const k = s.teams.red.keep; k.hp = 0; k.alive = false; return 'The enemy keep falls!'; } });
          out.push({ label: 'Lose this battle', info: 'your keep falls', fn: () => { const k = s.teams.blue.keep; k.hp = 0; k.alive = false; return 'Your keep falls'; } });
        }
        out.push({ label: 'Unlock every map, unit and enchantment', fn: () => { prog.beaten = BW.MAPS.map((mp) => mp.id); ctx.save.set('progress', prog); return 'Everything unlocked (on the Dev save)'; } });
        return out;
      }

      return {
        dev: devTools,
        update,
        render,
        inMatch,
        back,
        padItems,
        padSpots,
        touchCancel(code) {
          if (code && code !== '@select') return;
          drag = null;
          if (drawing && drawing.pts) drawing = null;
          if (flagDrag != null && flagStart) BW.setRally(s, 'blue', flagStart.x, flagStart.y, flagDrag);
          flagDrag = flagStart = null;
        },
        // (K11-K) phone buttons: unit cards you don't have yet fade out, and each one shows its price
        touchIdle: () => { if (mode !== 'battle' || !s) return []; const B = s.teams.blue; return CARD_ACTIONS.filter((a, i) => !B.roster.includes(BW.PLAYER_ROSTER[i])); },
        touchNames: () => { if (mode !== 'battle' || !s) return null; const o = {}; CARD_ACTIONS.forEach((a, i) => { const ty = BW.PLAYER_ROSTER[i]; if (BW.UNITS[ty]) o[a] = BW.UNITS[ty].name + ' ' + BW.unitCost(s, ty); }); return o; },
        onPause() { drag = null; },
        // (K11-P) upright on a phone, a battle is drawn taller (same width, more field); the campaign screens keep their shape
        tallNow: () => (mode === 'battle' ? 960 : mode === 'campaign' ? Math.max(450, Math.round(844 / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))) : false), // (K11-Q: the campaign screen too)
        onResize() { if (!(ctx.width > 0 && ctx.height > 0) || (ctx.width === W && ctx.height === H)) return; W = ctx.width; H = ctx.height; setWorldSize(); },
        destroy() { if (customBox) customBox.close(); ctx.audio.music.stop(); W = VW * S; H = VH * S; },
      };
    },
  });
})();
