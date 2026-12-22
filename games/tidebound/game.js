/* Tidebound 1 - the screens: the menu with its two modes (K5-Y: Open Sea, in io-*.js, and the roguelike Voyages), the port (build the deck, crew, supplies, set sail), the voyage chart, each stop's card,
   real-time sea battles and the voyage's end. Rules live in sim.js, numbers in data.js. (K4-A) */
(function () {
  'use strict';
  const kl = (a, short) => KP.input.label(a, 'tidebound', short), kf = (str) => KP.input.fill(str, 'tidebound'); // (K5-I: the keys you really play with)
  const TB = window.TB;
  let W = 960, H = 540; const BZOOM = 1.35; // (K11-P: H grows upright on a phone in a sea battle or Open Sea: a taller picture, same width)
  const FONT = (px, w) => (w || 800) + ' ' + px + 'px "Segoe UI", system-ui, sans-serif';
  const SERIF = (px, w) => (w || 700) + ' ' + px + 'px Georgia, "Palatino Linotype", serif';
  function text(g, s, x, y, font, col, align) { g.font = font; g.fillStyle = col; g.textAlign = align || 'left'; g.textBaseline = 'middle'; g.fillText(s, x, y); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const C = { sea: '#1d6f8f', sea2: '#18617e', deep: '#124a63', foam: '#bfe6f2', wood: '#c08a52', wood2: '#9a6b3c', woodD: '#6b4426', rope: '#d9c27a', sail: '#f4ecd8', paper: '#ecdcb2', paper2: '#d9c492', ink: '#4a2f16', red: '#a8322a', gold: '#f2c14e', panel: '#2a1f18', panel2: '#3a2c22', line: '#7a5228', text: '#f6ead0', dim: '#c9b48f' };
  const MENU_TRACK = { bpm: 96, lead: { type: 'triangle', vol: 0.12 }, bass: { type: 'triangle', vol: 0.16 }, style: 'arp',
    chords: [['A2', 'A3', 'C4', 'E4'], ['G2', 'G3', 'B3', 'D4'], ['F2', 'F3', 'A3', 'C4'], ['E2', 'E3', 'G#3', 'B3']] };
  const SEA_TRACK = { bpm: 84, lead: { type: 'sine', vol: 0.12 }, bass: { type: 'triangle', vol: 0.15 }, style: 'sparse',
    chords: [['D3', 'A3', 'D4', 'F4'], ['C3', 'G3', 'C4', 'E4'], ['Bb2', 'F3', 'Bb3', 'D4'], ['A2', 'E3', 'A3', 'C#4']] };
  // (K4-E) the Drowned Captain: slow, hollow, a half step that never resolves. The Kraken: deep and heavy. Night: quiet and tense.
  const DROWNED_TRACK = { bpm: 64, lead: { type: 'sine', vol: 0.12 }, bass: { type: 'triangle', vol: 0.15 }, style: 'sparse',
    chords: [['E2', 'B2', 'E3', 'G3'], ['F2', 'C3', 'F3', 'A3'], ['E2', 'B2', 'E3', 'G3'], ['D2', 'A2', 'D3', 'F3']] };
  const KRAKEN_TRACK = { bpm: 104, lead: { type: 'triangle', vol: 0.09 }, bass: { type: 'sawtooth', vol: 0.11, filter: 380 }, style: 'arp',
    chords: [['C2', 'G2', 'C3', 'Eb3'], ['Ab1', 'Eb2', 'Ab2', 'C3'], ['Bb1', 'F2', 'Bb2', 'D3'], ['G1', 'D2', 'G2', 'B2']] };
  const NIGHT_TRACK = { bpm: 92, lead: { type: 'sine', vol: 0.1 }, bass: { type: 'triangle', vol: 0.14 }, style: 'sparse',
    chords: [['B2', 'F#3', 'B3', 'D4'], ['G2', 'D3', 'G3', 'B3'], ['A2', 'E3', 'A3', 'C#4'], ['F#2', 'C#3', 'F#3', 'A#3']] };
  const BATTLE_TRACK = { bpm: 132, lead: { type: 'square', vol: 0.045, filter: 1800 }, bass: { type: 'sawtooth', vol: 0.09, filter: 600 }, style: 'arp',
    chords: [['D3', 'D4', 'F4', 'A4'], ['Bb2', 'Bb3', 'D4', 'F4'], ['C3', 'C4', 'E4', 'G4'], ['A2', 'A3', 'C#4', 'E4']] };

  KP.registerGame({
    id: 'tidebound',
    name: 'Tidebound 1',
    kind: 'mini',
    description: 'Grow from a dinghy into a man-o’-war in the Open Sea, or build a ship and sail the roguelike Voyages.',
    width: W, height: H,
    hideHostTitle: true,
    subtitleBottom: '20%',
    howTo: {
      goal: 'Two modes. Open Sea: grow from a dinghy into the biggest ship afloat. Voyages: beat the captain of each sea, voyage after voyage.',
      steps: [
        'OPEN SEA. Point where you want to sail (or use {up+left+down+right}). Barrels, crates and chests float about: sail close and they are yours. Planks with a green cross mend your ship.',
        'Open Sea: every level lets you pick one of three upgrades ({pick1}, {pick2}, {pick3}, or [[click:click|press {click} on]] a card), and you can see them on your ship. At levels 5, 10, 16, 23 and 31 she becomes a bigger ship altogether.',
        'Open Sea: cannons fire sideways at whoever is in the pale arc beside you; a ring shows who they would hit. Or ram: hit them with your bow at full speed. What a sunk ship carried floats up for anyone to take.',
        'Open Sea: names in green are weaker than you, in red stronger. Every captain is a bot, and some are much bigger than you to begin with: keep away from those. Stay out of a fight for a few seconds and your hull mends itself.',
        'VOYAGES. Everything from here on is about the roguelike mode.',
        'In port, build your ship: [[click:click|press {click} on]] a part, then a square of the deck. [[click:Click|Press {click} on]] a part on the deck to move it, or sell it.',
        'Where parts go matters. Sails give speed (best with the wind behind you). Cannons fire out of the side they sit on, so they go on the left or right edge. Heavy parts make the ship slow; too much weight at the bow or stern makes it turn slowly, and a ship that leans to one side is slower.',
        'Bunks give beds for crew. Hire crew in the Crew tab. The best gunners man the cannons, the best carpenter works the repair bench, the rest sail. They all get better at what they do.',
        'Buy food and repairs, then set sail. On the chart, [[click:click|press {click} on]] the next stop. Each stop is a day, and the crew eat every day.',
        'Calm seas mend the ship. Merchants buy your loot. Wrecks hide treasure, and danger. Storms hurt the hull unless you sail around them (a day longer). Islands give food, and maybe a castaway.',
        'Pirates attack. In a battle, steer and set your sails, and fire each side when the enemy is beside you. Sink them, or batter them until they surrender (more loot).',
        'Boarding: get right alongside a battered (or stopped) enemy and press {board}. On their deck you move your captain ({up+left+down+right}) and swing your cutlass ({click} or {next}); your crew fight beside you. Win and the ship is yours: the most loot of all.',
        'Rival captains sail these seas too. Between your voyages they earn gold and arm their ships, and they remember you: sink them and they come back for revenge, spare them and they may let you pass one day.',
        'Legends: the third sea is ruled by the Drowned Captain, a ghost ship that fades out of reach (watch it flicker first), frightens your gunners and hides in fog. The fifth by the Abyssal Kraken: dodge the ripples where tentacles rise, shoot the tentacles, and hit the head when it comes up. Each gives a part no shop sells.',
        'Every sea is different. The Merchant Waters have convoys (trade for a better price, or rob the escort: then merchants pay less). The Shattered Reefs have reef coves and rocks in every battle (ramming one holes the hull; cannonballs stop on them). Blackwater battles are at night: you only see what is close. The Forgotten Isles have shrines.',
        'Relics come from shrines. You can carry three. Cursed relics give something strong and take something too, and can only be laid down at a shrine. Others can be thrown overboard in port (Relics tab).',
        'Your crew have moods and memories. Wins, calm days and wages cheer them; defeats, storms and hunger don\u2019t. A cheerful crew works better; a miserable one may leave at port.',
        'If your ship goes down you are towed home: the loot is lost, the ship and crew are not. Crew are paid at the end of each voyage.',
      ],
      controls: [
        'Open Sea: {up+left+down+right} or the [[pad:mouse|stick]] sails. {click} or {next}: fire both sides. {fireL} / {fireR}: one side. {dash} or {cancel}: full sail (hold). {pick1} {pick2} {pick3}: pick an upgrade.',
        'Voyages, port and chart: the [[pad:mouse|cursor or the d-pad]], and {click}. {cancel} puts down what you are holding.',
        'Battle: {left} / {right} steer, {up} / {down} raise and lower the sails, {fireL} fires the left side, {fireR} the right side, {board} boards when you are alongside.',
        'Boarding: {up+left+down+right} move your captain, {click} or {next} swings the cutlass.',
        '[[pad:Esc or {pause}|{pause}]]: pause.',
      ],
      tips: ['Open Sea: turn your side to a ship and sail round it. Pointing at it only helps if you mean to ram.', 'Turn your side toward the enemy before you fire: cannons only shoot sideways.', 'Sailing with the wind is fast; into the wind is slow. The arrow at the top shows it.', 'A balanced ship rides storms better.'],
    },
    icon: { rows: ['....W....', '...WW#...', '..WWW#...', '.WWWW#...', '....#....', 'BBBBBBBBB', '.BBBBBBB.', '~~~~~~~~~'], palette: { W: '#f4ecd8', B: '#9a6b3c', '~': '#1d6f8f' } },
    achievements: [
      { id: 'first-prize', name: 'First Prize', desc: 'Win a sea battle.' },
      { id: 'white-flag', name: 'White Flag', desc: 'Make a pirate ship surrender.' },
      { id: 'saltjaw', name: 'Saltjaw Sunk', desc: 'Beat Captain Saltjaw, the first pirate captain.' },
      { id: 'voyages', name: 'Old Salt', desc: 'Finish 3 voyages.', goal: 3 },
      { id: 'shipwright', name: 'Shipwright', desc: 'Fill 20 squares of your deck.', goal: 20 },
      { id: 'full-crew', name: 'Full Crew', desc: 'Have 5 crew aboard.' },
      { id: 'expert', name: 'Learned the Ropes', desc: 'A crew member becomes an Expert at something.' },
      { id: 'storm-rider', name: 'Storm Rider', desc: 'Ride out a storm without losing more than 5 hull.', secret: true },
      { id: 'mercy', name: 'Mercy', desc: 'Let a beaten rival captain go.' },
      { id: 'boarded', name: 'Cutlasses Out', desc: 'Capture a ship by boarding it.' },
      { id: 'nemesis', name: 'Nemesis', desc: 'Beat the same rival captain three times.' },
      { id: 'loyal', name: 'Old Hands', desc: 'Have a crew member who has sailed 5 voyages with you.' },
      { id: 'drowned', name: 'Laid to Rest', desc: 'Beat the Drowned Captain.' },
      { id: 'kraken', name: 'Calamari', desc: 'Beat the Abyssal Kraken.' },
      { id: 'relic', name: 'Finders Keepers', desc: 'Take a relic from a shrine.' },
      { id: 'cursed', name: 'Bad Luck Charm', desc: 'Carry two cursed relics at once.', secret: true },
      { id: 'convoy', name: 'Highway Robbery', desc: 'Beat a convoy\u2019s escort.' },
      { id: 'admiral', name: 'Admiral of the Five Seas', desc: 'Beat the captain of all five seas.' },
      { id: 'collector', name: 'Cabinet of Curiosities', desc: 'Carry three relics at once.' },
      { id: 'rich', name: 'Rich as a Merchant Prince', desc: 'Have 2000 gold at once.' },
      { id: 'night', name: 'Night Raider', desc: 'Win a battle in Blackwater, at night.' },
      { id: 'io-first', name: 'Salvage Rights', desc: 'Open Sea: sink a ship.' },
      { id: 'io-ram', name: 'Right Through the Middle', desc: 'Open Sea: sink a ship by ramming it.' },
      { id: 'io-sink', name: 'Scourge of the Sea', desc: 'Open Sea: sink 50 ships (over all your runs).', goal: 50 },
      { id: 'io-crown', name: 'Richest Afloat', desc: 'Open Sea: stay at the top of the list for 30 seconds.' },
      { id: 'io-manowar', name: 'Man-o\u2019-war', desc: 'Open Sea: grow into the biggest class of ship.' },
    ],
    uses: ['up', 'down', 'left', 'right', 'pause'],
    // (K5-M) controller: the stick or d-pad steers (up / down = sails), LB or LT fires the left side, RB or RT the right, X boards,
    // A clicks or swings, Y goes on (held: keeps swinging), B puts down what you hold
    pad: { 2: 'board', 3: 'next', 4: 'fireL', 5: 'fireR', 6: 'fireL', 7: 'fireR', 10: 'dash', 12: 'up', 13: 'down', 14: 'left', 15: 'right' },
    padWheels: { 8: { title: 'Upgrade', items: [['pick1', 'Left card'], ['pick2', 'Middle card'], ['pick3', 'Right card']] } }, // (Open Sea; its names change with the cards: padItems)
    padNormal: 'The stick steers (in Voyages up and down are the sails), {4} / {6} fire left, {5} / {7} fire right. Open Sea: {10} or {1} is full sail, and hold {8} to pick an upgrade.',
    padStyles: [ // (K5-Q)
      { id: 'compass', name: 'Compass', info: 'Point the left stick where you want to sail and the ship turns that way. {7} raises the sails, {6} lowers them, {4} and {5} fire.', analog: 'left', moveKeys: [null, null, null, null],
        pad: { 2: 'board', 3: 'next', 4: 'fireL', 5: 'fireR', 6: 'down', 7: 'up', 10: 'dash', 12: 'up', 13: 'down', 14: 'left', 15: 'right' } },
      { id: 'trim', name: 'Sails on triggers', info: 'The left stick only steers. {7} raises the sails, {6} lowers them, {4} and {5} fire the sides.', analog: 'left', moveKeys: [null, null, 'left', 'right'],
        pad: { 2: 'board', 3: 'next', 4: 'fireL', 5: 'fireR', 6: 'down', 7: 'up', 10: 'dash', 12: 'up', 13: 'down', 14: 'left', 15: 'right' } },
    ],
    actions: [
      { id: 'click', label: 'Pick, place or swing', keys: ['Mouse0', null] },
      { id: 'cancel', label: 'Put down what you hold', keys: ['Mouse2', null] },
      { id: 'fireL', label: 'Fire the left side', keys: ['KeyQ', null] },
      { id: 'fireR', label: 'Fire the right side', keys: ['KeyE', null] },
      { id: 'board', label: 'Board the enemy (when alongside)', keys: ['KeyB', null] },
      { id: 'next', label: 'Continue / Open Sea: fire both sides', keys: ['Space', 'Enter'] },
      { id: 'dash', label: 'Open Sea: full sail (hold)', keys: ['ShiftLeft', 'ShiftRight'] },
      { id: 'pick1', label: 'Open Sea: left upgrade', keys: ['Digit1', null] },
      { id: 'pick2', label: 'Open Sea: middle upgrade', keys: ['Digit2', null] },
      { id: 'pick3', label: 'Open Sea: right upgrade', keys: ['Digit3', null] },
    ],
    progress(save) { const s = save.get('tb', null); if (!s) return 'New'; return 'Voyage ' + (s.unlocked || 1) + ' · ' + (s.gold | 0) + ' gold'; },

    create(ctx) {
      const inp = ctx.input;
      const st = TB.cleanSave(ctx.save.get('tb', null), (Date.now() % 1e9) | 0);
      let voy = loadVoyage(ctx.save.get('voy', null));
      const save = () => { ctx.save.set('tb', st); ctx.save.set('voy', voy && !voy.over ? voy : null); };
      let io = null, menuSel = ctx.save.get('mode') === 'voyages' ? 1 : 0; // (K5-Y: the Open Sea run that is on, and the mode picked in the menu)
      let screen = 'menu', tab = 'ship', hold = null, hover = null, hits = [], t = 0, toast = null, card = null, battle = null, result = null, pick = Math.min(st.unlocked, Math.max(1, st.unlocked));
      let fx = [], cam = { x: 0, y: 0 }, track = null, battleEnd = 0, boarding = null, boardEnd = 0;
      const R = TB.rng((Date.now() % 1e9) | 0);
      function loadVoyage(v) { if (!v || !Array.isArray(v.stops) || !v.stops.length || v.over) return null; return v; }
      const msg = (s, col) => { toast = { s, t: 2.6, col: col || C.text }; };
      const tone = (f, d, type, v, delay) => ctx.audio.tone({ freq: f, dur: d || 0.08, type: type || 'triangle', vol: v || 0.07, delay: delay || 0 });
      const checkCrewAch = () => { TB.noteGold(st); if (ctx.progress) { ctx.progress('rich', st.gold); ctx.progress('full-crew', st.crew.length); ctx.progress('collector', st.relics.length); ctx.progress('loyal', Math.max(0, ...st.crew.map((c) => c.voyages || 0))); ctx.progress('expert', Math.max(0, ...st.crew.map((c) => Math.round(Math.max(c.gun, c.sail, c.carp) * 100)))); } if (st.unlocked > 5) ctx.achieve('admiral'); if (st.relics.length >= 3) ctx.achieve('collector'); if (st.gold >= 2000) ctx.achieve('rich'); if (st.crew.length >= 5) ctx.achieve('full-crew'); if (st.crew.some((c) => c.voyages >= 5)) ctx.achieve('loyal'); if (st.crew.some((c) => c.gun >= 0.75 || c.sail >= 0.75 || c.carp >= 0.75)) ctx.achieve('expert'); ctx.progress('shipwright', TB.parts(st).length); };
      checkCrewAch();
      function pendingCard() { if (!voy || !voy.pending) return; const k0 = voy.pending, rv0 = voy.pendingRival != null ? st.rivals[voy.pendingRival] : null; card = { kind: k0 === 'escort' ? 'convoy' : k0, stop: null, rival: rv0, lines: [k0 === 'escort' ? 'The convoy\u2019s escort has turned to fight you.' : k0 === 'boss' ? voy.captain + '’s brig is still waiting for you.' : rv0 ? TB.rivalName(rv0) + ' is still on your tail!' : 'The pirate sloop is still on your tail!'], buttons: [['Fight!', () => startBattle(k0, rv0)]] }; }
      pendingCard();

      /* ================= port ================= */
      const DECK = { x: 92, y: 84, s: 46 };
      const cellAt = (mx, my) => { const c = Math.floor((mx - DECK.x) / DECK.s), r = Math.floor((my - DECK.y) / DECK.s); return c >= 0 && r >= 0 && c < TB.DECK_W && r < TB.DECK_H ? [c, r] : null; };
      function portClick(mx, my) {
        const cell = cellAt(mx, my);
        if (cell) {
          const [c, r] = cell, here = st.grid[r][c];
          if (hold && hold.buy) { const res = TB.buy(st, hold.k, c, r); if (res.ok) { tone(520); tone(780, 0.1, 'triangle', 0.06, 0.06); afterBuild(); } else { msg(res.reason, '#ffb4a8'); tone(160, 0.1, 'square'); } return; }
          if (hold && hold.from) { const res = TB.move(st, hold.from[0], hold.from[1], c, r); if (res.ok) { tone(440); hold = null; afterBuild(); } else { msg(res.reason, '#ffb4a8'); tone(160, 0.1, 'square'); } return; }
          if (here) { hold = { from: [c, r], k: here }; tone(600, 0.05); return; }
        }
      }
      function afterBuild() { st.hull = Math.min(st.hull, TB.stats(st).hullMax); save(); checkCrewAch(); }
      function setSail() {
        const s = TB.stats(st), need = st.crew.length * 4;
        if (!st.crew.length) { msg('You need at least one crew member.', '#ffb4a8'); return; }
        if (st.food < need) msg('Little food: about ' + Math.floor(st.food / Math.max(1, st.crew.length)) + ' days. The crew go hungry after that.', '#ffd6a0');
        void s;
        voy = TB.makeVoyage(pick, (Date.now() % 1e9) | 0, st);
        screen = 'chart'; hold = null; card = null; save();
        ctx.say('We sail for the ' + seaName(pick) + '. ' + (/^(The|Old) /.test(voy.captain) ? voy.captain : 'Captain ' + voy.captain.replace(/^Captain /, '')) + ' rules those waters.', { speaker: 'Bosun' });
        tone(392, 0.15); tone(523, 0.2, 'triangle', 0.07, 0.15);
      }
      const seaName = (n) => TB.seaName(n);

      /* ================= the chart and its stops ================= */
      const chartPos = (s) => { const L = TB.VOYAGE.layers; if (H > W) return [50 + s.x * (W - 100), H - 236 - (s.layer / L) * (H - 466)]; return [130 + s.x * 640, 470 - (s.layer / L) * 380]; };
      function goStop(s) {
        const out = TB.sailTo(st, voy, s.id);
        if (!out) return;
        tone(330, 0.1); tone(440, 0.12, 'triangle', 0.06, 0.1);
        const k = s.kind;
        card = { kind: k, stop: s, lines: [], buttons: [], hungry: out.hungry };
        if (out.hungry) { card.lines.push('The food has run out! Everyone is weaker.'); speak(TB.crewSays(st, 'hungry', R)); }
        if (out.event) card.lines.push('On the way: ' + out.event.text);
        TB.onStop(st, k, out, voy.n);
        if (k === 'calm') { const r = TB.calm(st, voy, R); card.lines.push('Calm water. The crew fish (+' + r.fish + ' food), rest and patch the hull (+' + r.repair + ').'); card.buttons.push(['Sail on', closeCard]); speak(R() < 0.5 ? TB.crewRecalls(st, R) : TB.crewSays(st, 'calm', R)); }
        else if (k === 'island') {
          const r = TB.island(st, voy, R); card.lines.push('A green island with a spring. You gather ' + r.food + ' food.');
          if (r.castaway) { card.castaway = r.castaway; card.lines.push('A castaway waves from the beach: ' + r.castaway.name + ' (' + r.castaway.traits.map((x) => TB.TRAITS[x].name).join(', ') + '). Take them aboard?'); card.buttons.push(['Take them', () => { const c0 = card.castaway; TB.takeCastaway(st, c0); c0.morale = 90; TB.logAdd(st, voy.n, 'Rescued ' + c0.name + ' from an island.'); TB.crewRemember(st, 'rescued', 'the day you pulled me off that island', voy.n, [c0]); msg(c0.name + ' joins the crew!', '#bff0a0'); ctx.say(TB.LINES.rescued[Math.floor(R() * TB.LINES.rescued.length)], { speaker: c0.name }); checkCrewAch(); closeCard(); }], ['Leave them', closeCard]); }
          else card.buttons.push(['Sail on', closeCard]);
        } else if (k === 'wreck') {
          card.lines.push('A wreck lies on the rocks, half under water. There may be cargo aboard... or loose timbers and sharp reefs.');
          card.buttons.push(['Search it', () => { const r = TB.wreck(st, voy, R, true); speak(TB.crewSays(st, 'wreck', R)); card.lines = ['You find ' + r.loot + ' crate' + (r.loot === 1 ? '' : 's') + (r.lost ? ' (' + r.lost + ' more, but the hold is full)' : '') + ' and ' + r.gold + ' gold.']; if (r.hurt) card.lines.push(r.hurt + ' is hurt by a falling beam.'); if (r.hull) card.lines.push('The reef scrapes the hull (-' + r.hull + ').'); card.buttons = [[r.sunk ? 'The ship is sinking!' : 'Sail on', () => (r.sunk ? endVoyage(false, 'The ship went down on the reef.') : closeCard())]]; tone(r.hurt || r.hull ? 180 : 660, 0.12); }], ['Sail past', closeCard]);
        } else if (k === 'storm') {
          card.lines.push('Black clouds ahead. You can ride the storm out, or sail around it (a day longer: the crew eat again).');
          card.buttons.push(['Ride it out', () => { const r = TB.storm(st, voy, R, true); TB.onStop(st, 'storm', r, voy.n); speak(TB.crewSays(st, 'storm', R)); card.lines = ['Waves crash over the deck. The hull takes ' + r.hull + ' damage.']; if (r.hull <= 5) ctx.achieve('storm-rider'); card.buttons = [[r.sunk ? 'The ship is sinking!' : 'Sail on', () => (r.sunk ? endVoyage(false, 'The storm sank the ship.') : closeCard())]]; ctx.audio.noise({ dur: 0.6, vol: 0.12, filter: 700 }); }],
            ['Sail around', () => { const r = TB.storm(st, voy, R, false); card.lines = ['You go the long way round. It costs a day (' + Math.round(r.food * 10) / 10 + ' food).']; card.buttons = [['Sail on', closeCard]]; }]);
        } else if (k === 'merchant') {
          card.lines.push('A merchant ship hails you. Your hold has ' + voy.loot + ' crate' + (voy.loot === 1 ? '' : 's') + ' (' + TB.lootValue(voy, st) + ' gold each).');
          const E = TB.EVENTS.merchant;
          card.buttons.push(['Sell loot', () => { const g2 = TB.sellLoot(st, voy); if (g2) { ctx.audio.play('coin', { caption: false }); msg('+' + g2 + ' gold', C.gold); } }, () => voy.loot > 0],
            ['Food +' + E.foodPack + ' (' + E.foodPackPrice + 'g)', () => { if (TB.buyFood(st)) tone(700); else msg('Not enough gold.', '#ffb4a8'); }, () => st.gold >= E.foodPackPrice],
            ['Repair +' + E.repairPack + ' (' + E.repairPackPrice + 'g)', () => { if (TB.buyRepair(st)) tone(500); }, () => st.gold >= E.repairPackPrice && st.hull < TB.stats(st).hullMax],
            ['Sail on', closeCard]);
        } else if (k === 'convoy') {
          // (K4-D) a merchant convoy: trade with it, or rob it
          card.lines.push('Three fat merchant ships under one armed escort. They will buy your loot for ' + Math.round(TB.lootValue(voy, st) * TB.EVENTS.convoy.tradeMul) + ' gold a crate (you have ' + voy.loot + ') and sell food cheap.');
          card.lines.push('Or you could take their cargo... but beat the escort first, and the other merchants will hear about it.');
          card.buttons.push(['Trade', () => { const r2 = TB.convoyTrade(st, voy); if (r2.gold) { ctx.audio.play('coin', { caption: false }); msg('+' + r2.gold + ' gold', C.gold); } }, () => voy.loot > 0],
            ['Food +' + TB.EVENTS.merchant.foodPack + ' (' + TB.convoyFoodPrice() + 'g)', () => { if (st.gold < TB.convoyFoodPrice()) return; st.gold -= TB.convoyFoodPrice(); st.food += TB.EVENTS.merchant.foodPack; tone(700); save(); }, () => st.gold >= TB.convoyFoodPrice()],
            ['Attack!', () => { voy.pending = 'escort'; voy.pendingRival = null; startBattle('escort'); }],
            ['Sail on', closeCard]);
        } else if (k === 'reef') {
          const best = st.crew.reduce((m, c) => Math.max(m, c.sail), 0), E2 = TB.EVENTS.reef, safe = Math.round(Math.min(0.95, E2.safe + E2.sail * best) * 100);
          card.lines.push('Behind a ring of rocks there is a still cove, and something shines on the bottom. Your best sailor thinks there is a ' + safe + '% chance of slipping in without a scrape.');
          card.buttons.push(['Thread the reef', () => { const r2 = TB.reef(st, voy, R, true); card.lines = [r2.safe ? 'You slide in between the rocks without a scratch. You bring up ' + (r2.loot ? r2.loot + ' crate' + (r2.loot === 1 ? '' : 's') + ' and ' : '') + r2.gold + ' gold.' : 'CRUNCH. The rocks rip into the hull (-' + r2.hull + '). You still grab ' + (r2.loot ? r2.loot + ' crate' + (r2.loot === 1 ? '' : 's') + ' and ' : '') + r2.gold + ' gold.']; if (r2.lost) card.lines.push(r2.lost + ' more crates had to be left: the hold is full.'); card.buttons = [[r2.sunk ? 'The ship is sinking!' : 'Sail on', () => (r2.sunk ? endVoyage(false, 'The ship went down on the reef.') : closeCard())]]; tone(r2.safe ? 660 : 160, 0.14, r2.safe ? 'triangle' : 'square'); save(); }], ['Sail past', closeCard]);
        } else if (k === 'shrine') {
          shrineCard();
        } else if (k === 'pirate' || k === 'boss') {
          const boss = k === 'boss', rv = !boss ? (forceRival ? st.rivals.find((x) => !x.down) : TB.rivalFor(st, voy, R)) : null;
          forceRival = false;
          card.rival = rv;
          if (rv) {
            // (K4-B) a rival captain: what they shout depends on what happened last time
            card.lines.push(TB.rivalName(rv) + ' (' + TB.grudgeWord(rv.grudge).toLowerCase() + ') hails you: \u201C' + TB.rivalHail(st, rv) + '\u201D');
            card.lines.push(rv.guns + ' cannon' + (rv.guns === 1 ? '' : 's') + ' a side, hull ' + rv.hull + '.');
            speak(TB.crewSays(st, 'rival', R, { rival: rv.name }));
            if (TB.rivalPeaceful(rv)) card.buttons.push(['Let them pass', () => { TB.rivalAfter(st, rv, 'gotAway', voy.n); voy.pending = null; voy.pendingRival = null; msg(rv.name + ' dips their flag and sails on.', '#bff0a0'); closeCard(); }], ['Attack anyway', () => startBattle(k, rv)]);
            else card.buttons.push(['Fight!', () => startBattle(k, rv)]);
          } else {
            card.lines.push(boss && voy.legend ? TB.LEGENDS[voy.legend].intro + ' ' + voy.captain + ' rules these waters.' : boss ? voy.captain + '’s brig bears down on you. This is the captain who rules these waters!' : 'A pirate sloop runs up the black flag and turns toward you!');
            card.buttons.push(['Fight!', () => startBattle(k)]);
          }
          voy.pending = k; voy.pendingRival = rv ? rv.i : null; // (a fight you can't skip by leaving: it is still there when you come back)
        }
        save();
        if (k === 'storm' || k === 'boss' || (k === 'pirate' && !card.rival)) ctx.say(k === 'storm' ? 'Storm ahead, Captain!' : k === 'boss' ? 'It’s ' + voy.captain + '!' : 'Sail ho! Pirates!', { speaker: 'Lookout' });
      }
      function closeCard() { card = null; save(); }
      // (K4-D) a shrine: take one of two relics, or lay a cursed one down
      const relicLine = (k) => { const Rl = TB.RELICS[k]; return Rl.name + (Rl.cursed ? ' (cursed)' : '') + ': ' + Rl.info + (Rl.cursed ? ' But: ' + Rl.curse : ''); };
      function shrineCard() {
        const offers = card.offers || (card.offers = TB.shrineOffers(st, R)), full = st.relics.length >= TB.RELIC_RULES.max;
        card.lines = ['Steps cut into a lonely rock lead up to an old shrine. On the altar lie ' + (offers.length === 1 ? 'one thing' : 'two things') + ', older than any map. Take one.'];
        for (const k of offers) card.lines.push(relicLine(k));
        if (full) card.lines.push('You already carry ' + TB.RELIC_RULES.max + ' relics. Lay one down here first.');
        card.buttons = offers.map((k) => ['Take ' + TB.RELICS[k].short, () => { const r2 = TB.takeRelic(st, k); if (!r2.ok) { msg(r2.reason, '#ffb4a8'); return; } TB.logAdd(st, voy.n, 'Took the ' + TB.RELICS[k].name + ' from a shrine' + (TB.RELICS[k].cursed ? ' (cursed).' : '.')); checkCrewAch(); ctx.achieve('relic'); if (st.relics.filter((x) => TB.RELICS[x].cursed).length >= 2) ctx.achieve('cursed'); tone(TB.RELICS[k].cursed ? 196 : 784, 0.3, 'sine', 0.08); msg('You take the ' + TB.RELICS[k].name + '.', TB.RELICS[k].cursed ? '#c9a0ff' : C.gold); if (TB.RELICS[k].cursed) ctx.say('I don\u2019t like the look of that thing, Captain.', { speaker: 'Bosun' }); closeCard(); }, () => !full]);
        if (st.relics.length) card.buttons.push(['Lay one down', () => { card.lines = ['Which relic will you leave on the altar? (A cursed one can only be laid down at a shrine.)']; card.buttons = st.relics.map((k) => [TB.RELICS[k].short, () => { TB.dropRelic(st, k, true); TB.logAdd(st, voy.n, 'Left the ' + TB.RELICS[k].name + ' at a shrine.'); msg('You leave the ' + TB.RELICS[k].name + ' on the altar.', C.dim); tone(330, 0.3, 'sine'); shrineCard(); save(); }]).concat([['Back', shrineCard]]); }]);
        card.buttons.push(['Leave', closeCard]);
      }
      // a crew member speaks (subtitles, with their name)
      function speak(line) { if (line && line.text) ctx.say(line.text, { speaker: line.who }); }
      let forceRival = false; // (Dev Mode: the next pirate is a rival)

      /* ================= battles ================= */
      function startBattle(kind, rival) {
        card = null; // (voy.pending stays until the battle is over: leaving mid-fight brings it back)
        battle = TB.newBattle(st, voy, kind, (Date.now() % 1e9) | 0, rival || null); boarding = null; boardEnd = 0;
        screen = 'battle'; battleEnd = 0; fx = []; cam.x = battle.me.x - W / 2; cam.y = battle.me.y - H / 2;
        if (battle.night) msg('A night battle: you only see what is close.', '#bfd4ff'); else if (battle.dark) msg('The Drowned Bell brings the fog...', '#c9a0ff');
        if (battle.rocks) msg('Rocks! Ramming one holes the hull, and they stop cannonballs.', '#ffd6a0');
        save();
      }
      function finishBattle(choice) {
        const b = battle, rv = b.rival != null ? st.rivals[b.rival] : null;
        // (K4-B) a rival who surrenders: spare them (they keep half the loot, and remember it) or take it all
        if (rv && b.over.surrender && !choice) { screen = 'chart'; card = { kind: 'after', rival: rv, lines: [TB.rivalName(rv) + ' strikes their flag. \u201CTake what you want... or let us go, and I\u2019ll remember it.\u201D'], buttons: [['Spare them', () => finishBattle('spare')], ['Take it all', () => finishBattle('plunder')]] }; return; }
        const res = TB.battleResult(st, voy, b), o = b.over;
        if (res.win || res.sunk) ctx.result({ outcome: res.win ? 'win' : 'lose' }); // (a battle; one that got away is neither)
        battle = null; card = null; voy.pending = null; voy.pendingRival = null;
        const after = TB.onBattleEnd(st, voy, b, res, choice || 'plunder');
        if (after && after.how === 'spared') ctx.achieve('mercy');
        if (res.boarded) ctx.achieve('boarded');
        if (rv && rv.beaten >= 3) ctx.achieve('nemesis');
        speak(TB.crewSays(st, b.isBoss && res.win ? 'captain' : res.boarded ? 'boarded' : res.surrender ? 'surrender' : res.win ? 'win' : 'loss', R, { boss: voy.captain }));
        if (res.win) { ctx.achieve('first-prize'); if (res.surrender) ctx.achieve('white-flag'); if (res.robbed) ctx.achieve('convoy'); if (b.night) ctx.achieve('night'); }
        checkCrewAch();
        if (res.sunk) { endVoyage(false, 'Your ship was sunk in the fight.'); return; }
        if (res.legend) { ctx.achieve(res.legend === 'drowned' ? 'drowned' : 'kraken'); if (res.reward) { msg('New part unlocked: ' + TB.PARTS[res.reward].name + '! (in port, Ship tab)', C.gold); } }
        if (b.isBoss) {
          if (res.win) { if (voy.n === 1 && !res.legend) ctx.achieve('saltjaw'); endVoyage(true, voy.captain + ' is beaten! The ' + seaName(voy.n) + ' are yours.', res); if (res.reward) result.unlock = res.reward; return; }
          // the captain got away or you ran: the voyage is over, you go home with what you carry
          endVoyage(false, o.timeUp ? voy.captain + (b.kind === 'kraken' ? ' sank back into the deep.' : ' sailed off into the mist.') : 'You got away from ' + voy.captain + '.', null, true); return;
        }
        screen = 'chart';
        card = { kind: 'after', lines: [], buttons: [['Sail on', closeCard]] };
        if (res.win) card.lines.push(res.boarded ? 'Their deck is yours! You strip the ship: ' + res.loot + ' crates and ' + res.gold + ' gold.' : res.surrender ? (choice === 'spare' ? 'You let them sail away with half their cargo. You keep ' + res.loot + ' crates and ' + res.gold + ' gold.' : 'They strike their flag and surrender! You take ' + res.loot + ' crates and ' + res.gold + ' gold.') : 'The ship goes down. You fish up ' + res.loot + ' crates and ' + res.gold + ' gold.');
        if (res.robbed) TB.logAdd(st, voy.n, 'Robbed a convoy in the ' + seaName(voy.n) + '.');
        if (rv && res.win) TB.logAdd(st, voy.n, (res.surrender && choice === 'spare' ? 'Beat and spared ' : res.boarded ? 'Boarded and took the ship of ' : 'Beat ') + TB.rivalName(rv) + '.');
        if (res.robbed) card.lines.push('The convoy\u2019s cargo is yours. But word travels fast: merchants will pay less for your loot for the rest of this voyage.');
        if (after) card.lines.push(TB.rivalName(after.rival) + ' will remember this. (' + TB.grudgeWord(after.rival.grudge) + ')');
        else if (!res.win) card.lines.push(o.gotAway && b.night ? 'They slipped away into the dark.' : o.gotAway ? 'The pirates got away.' : o.escaped ? 'You slipped away from the pirates.' : 'The pirates gave up the chase.');
        if (res.lost) card.lines.push(res.lost + ' more crates had to be left: the hold is full.');
        save();
      }
      // won: the boss is beaten. home: you sailed home before the end (the loot is sold, no bonus).
      function endVoyage(won, why, res, home) {
        const lootBefore = voy.loot, goldBefore = voy.gold;
        let out;
        if (home) { const g2 = TB.sellLoot(st, voy); voy.over = 'home'; out = { won: false, home: true, gold: g2, loot: lootBefore, wages: st.crew.reduce((n, c) => n + TB.wage(c), 0) }; st.gold = Math.max(0, st.gold - out.wages); for (const c of st.crew) c.voyages++; }
        else out = TB.endVoyage(st, voy, won);
        const people = TB.onVoyageEnd(st, voy, won, R);
        TB.logAdd(st, voy.n, won ? 'Beat ' + voy.captain + ': the ' + seaName(voy.n) + ' are yours.' : home ? 'Sailed home early from the ' + seaName(voy.n) + '.' : 'Shipwrecked in the ' + seaName(voy.n) + '. ' + why);
        for (const nm of people.gone || []) TB.logAdd(st, voy.n, nm + ' had enough and left the ship.');
        result = { won, home, why, out, gone: people.gone, n: voy.n, days: voy.day, earned: goldBefore + (out.gold || 0) + (out.bonus || 0), lootLost: !won && !home ? lootBefore : 0 };
        if (won) { ctx.progress('voyages', st.done); ctx.audio.play('win', { caption: false }); } else ctx.audio.play(home ? 'coin' : 'lose', { caption: false });
        TB.refreshRecruits(st, R); checkCrewAch();
        voy = null; screen = 'result'; card = null; battle = null; hold = null;
        pick = Math.min(st.unlocked, won ? result.n + 1 : result.n);
        save();
      }

      /* ================= the menu (K5-Y): two modes ================= */
      const MODES = [
        { id: 'open', name: 'Open Sea', go: startIo },
        { id: 'voyages', name: 'Voyages', go: openVoyages },
      ];
      let demo = null, menuOver = -1;
      function startIo() { if (io && !io.over) io.finish(); menuSel = 0; ctx.save.set('mode', 'open'); io = TB.ioGame({ ctx, get W() { return W; }, get H() { return H; }, FONT, SERIF, text, rr, C, kl, kf, again: startIo, exit: toMenu }); screen = 'io'; toast = null; hits = []; tone(392, 0.12); tone(587, 0.2, 'triangle', 0.07, 0.12); }
      function openVoyages() { menuSel = 1; ctx.save.set('mode', 'voyages'); screen = voy ? 'chart' : 'port'; hold = null; }
      function toMenu() { if (io && !io.over) io.finish(); io = null; screen = 'menu'; hold = null; hits = []; }
      function menuInput() {
        if (inp.wasPressed('left') || inp.wasPressed('up')) { menuSel = 0; tone(440, 0.04); }
        if (inp.wasPressed('right') || inp.wasPressed('down')) { menuSel = 1; tone(440, 0.04); }
        { const over = hover && hover.mode != null ? hover.mode : -1; if (over >= 0 && over !== menuOver) menuSel = over; menuOver = over; } // (pointing at one picks it; a controller's d-pad moves the pointer)
        if (inp.wasPressed('click') && hover && hover.fn) { tone(640, 0.04); hover.fn(); return; }
        if (inp.wasPressed('next')) { tone(640, 0.04); MODES[menuSel].go(); }
      }
      function drawMenu(g) {
        drawSea(g, t * 14, t * 5);
        // a small sea behind it all: one of each ship, sailing by
        if (!demo) demo = TB.IO.CLASSES.map((c, i) => { const s2 = { level: c.at, up: {}, color: [0, 2, 3, 1, 5, 4][i], a: 0, hitT: 0, v: c.speed, hull: 1, max: 0, x: -120 + i * 205, y: [466, 300, 22, 392, 215, 330][i], k: 26 - i * 2 }; for (const k of TB.IO.UP_LIST) s2.up[k] = Math.min(TB.IO.UPGRADES[k].max, i); TB.IO._refit(s2); return s2; });
        for (const s2 of demo) { const x = (s2.x + t * s2.k) % (W + 260) - 130; g.fillStyle = 'rgba(220,244,250,.18)'; for (let j = 1; j < 7; j++) g.fillRect(x - s2.len / 2 - j * 11, s2.y - j * 1.6 + Math.sin(t * 2 + j) * 2, 7, j * 3.2); g.save(); g.translate(x, s2.y + Math.sin(t * 1.4 + s2.len) * 2); TB.ioDrawShip(g, s2, t); g.restore(); }
        g.fillStyle = 'rgba(8,32,46,.42)'; g.fillRect(0, 0, W, H);
        const tl = H > W, oy = tl ? Math.max(0, Math.round((H - 754) / 2)) : 0; // (K11-Q: upright, the two cards one above the other)
        g.lineWidth = 8; g.strokeStyle = 'rgba(10,28,40,.7)'; g.font = SERIF(tl ? 48 : 62); g.textAlign = 'center'; g.textBaseline = 'middle';         g.strokeText('TIDEBOUND', W / 2, tl ? oy + 52 : 78);
        text(g, 'TIDEBOUND', W / 2, tl ? oy + 52 : 78, SERIF(tl ? 48 : 62), '#f6e3b0', 'center');
        text(g, 'Pick your sea', W / 2, tl ? oy + 92 : 124, FONT(15, 700), C.foam, 'center');
        const rec = TB.IO.cleanSave(ctx.save.get('io', null)), cw = 380, ch = 300;
        [0, 1].forEach((i) => {
          const x = tl ? W / 2 - cw / 2 : i ? W / 2 + 16 : W / 2 - 16 - cw, y = tl ? oy + 112 + i * (ch + 12) : 152, on = menuSel === i, M2 = MODES[i];
          rr(g, x, y + 5, cw, ch, 14); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
          rr(g, x, y, cw, ch, 14); g.fillStyle = 'rgba(30,22,16,.94)'; g.fill(); g.lineWidth = on ? 3.5 : 2; g.strokeStyle = on ? C.gold : '#7a5228'; g.stroke();
          g.save(); rr(g, x + 12, y + 12, cw - 24, 108, 9); g.clip(); g.translate(x + 12, y + 12);
          g.fillStyle = C.sea; g.fillRect(0, 0, cw - 24, 108); g.fillStyle = 'rgba(191,230,242,.3)'; for (let j = 0; j < 26; j++) g.fillRect((j * 67 + t * 6) % 380 - 12, (j * 41) % 108, 12, 2);
          if (!i) {
            const big = demo[4], mid = demo[2], sm = demo[0];
            for (const [s2, px, py, a, k] of [[big, 250, 58, 2.8, 0.95], [mid, 96, 66, 0.5, 0.95], [sm, 168, 24, 1.6, 1]]) { g.save(); g.translate(px, py + Math.sin(t * 1.6 + px) * 1.5); g.rotate(a); g.scale(k, k); TB.ioDrawShip(g, Object.assign({}, s2, { a }), t); g.restore(); }
            [['barrel', 38, 30], ['crate', 160, 88], ['chest', 316, 24], ['barrel', 330, 92]].forEach(([k, px, py], j) => TB.ioDrawLoot(g, k, px, py, t, j * 3));
            for (let j = 0; j < 3; j++) { const u = (t * 0.9 + j * 0.12) % 1; g.fillStyle = '#16181d'; g.beginPath(); g.arc(120 + u * 96, 52 + u * 6 + j * 5, 3, 0, 6.283); g.fill(); }
          } else {
            // the chart
            g.fillStyle = C.paper; g.fillRect(0, 0, cw - 24, 108); g.fillStyle = C.paper2; for (let j = 0; j < 9; j++) g.fillRect((j * 83) % 340, (j * 37) % 100, 30, 10);
            const P = [[30, 84], [92, 60], [98, 92], [160, 40], [168, 82], [232, 62], [236, 24], [312, 40]]; g.strokeStyle = C.ink; g.lineWidth = 2; g.setLineDash([6, 5]); for (const [a, b] of [[0, 1], [0, 2], [1, 3], [1, 4], [2, 4], [3, 5], [3, 6], [4, 5], [5, 7], [6, 7]]) { g.beginPath(); g.moveTo(P[a][0], P[a][1]); g.lineTo(P[b][0], P[b][1]); g.stroke(); } g.setLineDash([]);
            P.forEach(([px, py], j) => { if (j === 7) { g.strokeStyle = C.red; g.lineWidth = 5; g.beginPath(); g.moveTo(px - 12, py - 12); g.lineTo(px + 12, py + 12); g.moveTo(px + 12, py - 12); g.lineTo(px - 12, py + 12); g.stroke(); } else { g.fillStyle = j ? '#c9a86a' : C.red; g.beginPath(); g.arc(px, py, j ? 9 : 7, 0, 6.283); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 2; g.stroke(); } });
          }
          g.restore();
          text(g, M2.name, x + 22, y + 146, SERIF(27), i ? '#f2d9a0' : '#ffe08a');
          text(g, i ? 'Roguelike' : 'Every ship for itself', x + cw - 22, y + 148, FONT(12, 800), C.dim, 'right');
          const info = i ? 'Build a ship square by square, hire a crew, and sail a chart of wrecks, storms, pirates and shrines to the captain who rules each sea.' : 'A big sea and ' + TB.IO.BOTS.count + ' bot captains. Scoop up loot, shoot and ram, pick upgrades, and grow from a dinghy into a man-o\u2019-war.';
          wrapLines(g, info, cw - 44, FONT(13, 600)).forEach((ln, j) => text(g, ln, x + 22, y + 174 + j * 18, FONT(13, 600), C.text));
          text(g, i ? (voy ? 'A voyage is under way: day ' + voy.day : 'Sea ' + st.unlocked + ' open \u00B7 ' + st.gold + ' gold \u00B7 ' + (st.stats.voyages || 0) + ' voyage' + (st.stats.voyages === 1 ? '' : 's') + ' won') : rec.runs ? 'Best: ' + rec.best + ' gold \u00B7 level ' + rec.level + ' \u00B7 ' + rec.sunk + ' sunk' + (rec.rank ? ' \u00B7 rank ' + rec.rank : '') : 'Not sailed yet', x + 22, y + 236, FONT(12, 800), i && voy ? '#bff0a0' : C.gold);
          button(g, x + 22, y + ch - 48, cw - 44, 36, i ? (voy ? 'Continue the voyage' : 'To port') : 'Set sail', M2.go, { primary: on, size: 16 }); hits[hits.length - 1].mode = i;
          hits.push({ x, y, w: cw, h: ch, fn: M2.go, mode: i, card: true });
        });
        if (!tl) text(g, kf('{left} / {right} and {next}, or [[click:click|{click}]]'), W / 2, H - 46, FONT(12, 700), 'rgba(230,244,250,.75)', 'center');
        text(g, 'Every other captain is a bot. Both modes keep their own saves.', W / 2, tl ? oy + 740 : H - 26, FONT(11, 600), 'rgba(230,244,250,.5)', 'center');
      }

      /* ================= update ================= */
      function update(dt) {
        t += dt;
        const want = screen === 'io' ? (io && io.fighting ? BATTLE_TRACK : SEA_TRACK) : screen === 'battle' ? (battle && battle.kind === 'drowned' ? DROWNED_TRACK : battle && battle.kind === 'kraken' ? KRAKEN_TRACK : battle && battle.night ? NIGHT_TRACK : BATTLE_TRACK) : screen === 'chart' ? SEA_TRACK : MENU_TRACK;
        if (track !== want) { track = want; ctx.audio.music.play(want); }
        if (toast && (toast.t -= dt) <= 0) toast = null;
        for (let i = fx.length - 1; i >= 0; i--) { const f = fx[i]; f.t += dt; if (f.t > f.life) fx.splice(i, 1); }
        if (screen === 'io') { io.update(dt); return; }
        const mo = inp.mouse;
        hover = null;
        for (const h of hits) if (mo.inside && mo.x >= h.x && mo.y >= h.y && mo.x < h.x + h.w && mo.y < h.y + h.h && !(h.card && hover)) hover = h;
        if (screen === 'battle') { stepBattle(dt); return; }
        if (screen === 'menu') { menuInput(); return; }
        if (inp.wasPressed('cancel')) { if (hold) { hold = null; tone(300, 0.05); } }
        if (inp.wasPressed('click') && mo.inside) {
          if (hover && hover.fn && !hover.off) { hover.fn(); tone(640, 0.04, 'triangle', 0.05); return; }
          if (screen === 'port' && tab === 'ship') portClick(mo.x, mo.y);
        }
        if (inp.wasPressed('next')) { const p = hits.filter((h) => h.primary && !h.off).sort((a, b) => b.w * b.h - a.w * a.h)[0]; if (p) p.fn(); } // (K5-M: the biggest one; the first could be the voyage already picked)
      }
      function stepBattle(dt) {
        const b = battle;
        if (!b) return;
        if (boarding) { stepBoard(dt); return; }
        if (!b.over && inp.wasPressed('board')) { if (TB.canBoard(b)) { boarding = TB.newBoarding(b, (Date.now() % 1e9) | 0); b.boarding = boarding; boardEnd = 0; ctx.say('Grapples away! Over the side, lads!', { speaker: 'Bosun' }); ctx.audio.noise({ dur: 0.4, vol: 0.12, filter: 900 }); return; } msg(b.boardCool > 0 ? 'The crew need a moment before trying again.' : 'Get right alongside a battered or stopped ship to board it.', '#ffd6a0'); }
        if (!b.over) {
          const me = b.me;
          me.steer = inp.axis('left', 'right');
          if (inp.sticks && !me.steer && KP.PAD.styleOf('tidebound') === 'compass') { const l = inp.sticks.l; if (Math.hypot(l.x, l.y) > 0.35) { const d = Math.atan2(l.y, l.x) - me.a; me.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(d), Math.cos(d)) * 2.2)); } } // (K5-Q) Compass
          if (inp.wasPressed('up')) { me.throttle = Math.min(3, me.throttle + 1); tone(500 + me.throttle * 60, 0.05); }
          if (inp.wasPressed('down')) { me.throttle = Math.max(0, me.throttle - 1); tone(500 + me.throttle * 60, 0.05); }
          if (inp.wasPressed('fireL') && !TB.fire(b, me, 'L')) tone(150, 0.06, 'square', 0.04);
          if (inp.wasPressed('fireR') && !TB.fire(b, me, 'R')) tone(150, 0.06, 'square', 0.04);
          TB.stepBattle(b, dt);
          for (const e of b.events) battleEvent(e);
          b.events.length = 0;
        } else if ((battleEnd += dt) > 1.6 && (inp.wasPressed('next') || inp.wasPressed('click'))) finishBattle();
        // the camera follows your ship (a little ahead of it)
        const tx = b.me.x + Math.cos(b.me.a) * 60 - W / 2, ty = b.me.y + Math.sin(b.me.a) * 60 - H / 2, k = Math.min(1, dt * 3);
        cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
      }
      // the deck fight: you steer the captain, everyone else fights on their own
      const lean = (k) => { const l = inp.sticks && inp.sticks.l; return l && Math.abs(l[k]) > 0.35 ? Math.sign(l[k]) : 0; }; // (K5-Q) the captain follows the stick in every style
      function stepBoard(dt) {
        const bd = boarding;
        if (!bd.over) {
          TB.stepBoarding(bd, dt, { dx: inp.axis('left', 'right') || lean('x'), dy: inp.axis('up', 'down') || lean('y'), attack: inp.wasPressed('click') || inp.wasPressed('next') || inp.isDown('next') });
          for (const e of bd.events) { if (e.type === 'hit') { ctx.audio.noise({ dur: 0.05, vol: 0.08, filter: 2200 }); fx.push({ kind: 'spark', x: e.x, y: e.y, t: 0, life: 0.25 }); } else if (e.type === 'swing') tone(900, 0.04, 'square', 0.03); else if (e.type === 'down' && e.team === 'me' && e.name) msg(e.name + ' is down!', '#ffb4a8'); }
          bd.events.length = 0;
        } else if ((boardEnd += dt) > 1.4) {
          const won = TB.endBoarding(bd); battle.boarding = null; boarding = null; fx = [];
          if (won) { ctx.audio.play('win', { caption: false }); } else { msg('Driven back to our own deck!', '#ffb4a8'); ctx.audio.play('lose', { caption: false }); }
          for (const e of battle.events) battleEvent(e); battle.events.length = 0;
        }
      }
      function battleEvent(e) {
        if (e.type === 'fire') { for (let i = 0; i < 6 * e.n; i++) fx.push({ kind: 'smoke', x: e.x + (Math.random() - 0.5) * 30, y: e.y + (Math.random() - 0.5) * 30, t: 0, life: 0.9 + Math.random() * 0.5 }); ctx.audio.noise({ dur: 0.18, vol: e.who === 'me' ? 0.16 : 0.1, filter: 500 }); }
        else if (e.type === 'hit') { for (let i = 0; i < 8; i++) fx.push({ kind: 'chip', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, t: 0, life: 0.5 }); ctx.audio.noise({ dur: 0.1, vol: 0.1, filter: 1400 }); if (e.who === 'me' && e.what === 'gunLost') msg('A cannon is knocked out!', '#ffb4a8'); if (e.who === 'me' && e.what === 'sails') msg('Our sails are hit!', '#ffd6a0'); }
        else if (e.type === 'splash') fx.push({ kind: 'splash', x: e.x, y: e.y, t: 0, life: 0.6 });
        else if (e.type === 'rock') { for (let i = 0; i < 8; i++) fx.push({ kind: 'chip', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, t: 0, life: 0.6 }); ctx.audio.noise({ dur: 0.3, vol: 0.12, filter: 400 }); if (e.who === 'me') { msg('We hit a rock! (-' + Math.round(e.dmg) + ' hull)', '#ffb4a8'); } }
        else if (e.type === 'rockHit') { for (let i = 0; i < 5; i++) fx.push({ kind: 'chip', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, t: 0, life: 0.4, col: '#8a8070' }); ctx.audio.tone({ freq: 120, type: 'square', dur: 0.06, vol: 0.04 }); }
        else if (e.type === 'blast') { for (let i = 0; i < 16; i++) fx.push({ kind: 'chip', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 200, vy: (Math.random() - 0.5) * 200, t: 0, life: 0.8, col: i % 2 ? '#ff9a3a' : '#3a2a1a' }); ctx.audio.noise({ dur: 0.5, vol: 0.2, filter: 300 }); if (e.who === 'me') msg('The powder store went up! (-' + TB.POWDER.blast + ' hull)', '#ff9a3a'); }
        else if (e.type === 'flee') ctx.say('They’re running!', { speaker: 'Bosun' });
        else if (e.type === 'surrender') { ctx.say('They’ve struck their colours! They surrender!', { speaker: 'Bosun' }); ctx.audio.play('win', { caption: false }); }
        else if (e.type === 'fade') { ctx.audio.tone({ freq: 220, type: 'sine', dur: 0.8, vol: 0.06 }); msg('It fades away... our shots go straight through!', '#9fdfcf'); }
        else if (e.type === 'unfade') ctx.audio.tone({ freq: 330, type: 'sine', dur: 0.4, vol: 0.05 });
        else if (e.type === 'fog') { ctx.say('Fog! I can\u2019t see a thing!', { speaker: 'Lookout' }); }
        else if (e.type === 'ink') { ctx.say('Ink! It\u2019s gone black as night!', { speaker: 'Lookout' }); }
        else if (e.type === 'arms') { ctx.audio.noise({ dur: 0.6, vol: 0.06, filter: 300 }); }
        else if (e.type === 'slam') { for (let i = 0; i < 14; i++) fx.push({ kind: 'spray', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, t: 0, life: 0.7 }); ctx.audio.noise({ dur: 0.4, vol: e.hit ? 0.18 : 0.08, filter: 500 }); if (e.hit) msg('A tentacle smashes into the hull!', '#ffb4a8'); }
        else if (e.type === 'grab') { msg('It has us! Shoot the tentacle!', '#ffb4a8'); ctx.say('It\u2019s got the ship!', { speaker: 'Bosun' }); }
        else if (e.type === 'head') { ctx.say('The head! It\u2019s up! FIRE!', { speaker: 'Bosun' }); ctx.audio.tone({ freq: 110, type: 'sawtooth', dur: 0.6, vol: 0.08, filter: 500 }); }
        else if (e.type === 'armCut') { for (let i = 0; i < 10; i++) fx.push({ kind: 'chip', x: e.x, y: e.y, vx: (Math.random() - 0.5) * 120, vy: (Math.random() - 0.5) * 120, t: 0, life: 0.6, col: '#6a2a5a' }); ctx.audio.tone({ freq: 160, type: 'square', dur: 0.15, vol: 0.06 }); }
        else if (e.type === 'sunk') { for (let i = 0; i < 30; i++) fx.push({ kind: 'chip', x: (e.who === 'me' ? battle.me : battle.foe).x, y: (e.who === 'me' ? battle.me : battle.foe).y, vx: (Math.random() - 0.5) * 200, vy: (Math.random() - 0.5) * 200, t: 0, life: 1.2 }); ctx.audio.noise({ dur: 0.8, vol: 0.16, filter: 400 }); }
      }

      /* ================= drawing helpers ================= */
      function button(g, x, y, w, h, label, fn, o) {
        o = o || {};
        const on = hover && hover.x === x && hover.y === y && !o.off;
        rr(g, x, y + 3, w, h, 8); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill();
        rr(g, x, y, w, h, 8); g.fillStyle = o.off ? '#4a3c30' : o.primary ? (on ? '#ffd166' : C.gold) : on ? '#5a4432' : '#47362a'; g.fill();
        g.lineWidth = 2; g.strokeStyle = o.primary ? '#8a5a12' : on ? '#e0b070' : '#7a5228'; g.stroke();
        text(g, label, x + w / 2, y + h / 2 + 1, FONT(o.size || 14, 800), o.off ? '#8f7d68' : o.primary ? '#3a2410' : C.text, 'center');
        hits.push({ x, y, w, h, fn, off: o.off, primary: o.primary, tip: o.tip });
      }
      function panel(g, x, y, w, h) { rr(g, x, y, w, h, 10); g.fillStyle = 'rgba(30,22,16,.92)'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#7a5228'; g.stroke(); }
      function bar(g, x, y, w, h, k, col, back) { g.fillStyle = back || 'rgba(0,0,0,.4)'; g.fillRect(x, y, w, h); g.fillStyle = col; g.fillRect(x, y, Math.max(0, Math.min(1, k)) * w, h); }
      // a ship part, drawn in a square of size s at x, y
      function drawPart(g, k, x, y, s) {
        const m = s * 0.12, cx = x + s / 2, cy = y + s / 2;
        if (k === 'sail') { g.fillStyle = C.woodD; g.fillRect(cx - s * 0.06, y + m, s * 0.12, s - 2 * m); g.fillStyle = C.sail; g.beginPath(); g.moveTo(x + m, cy - s * 0.18); g.quadraticCurveTo(cx, cy - s * 0.42, x + s - m, cy - s * 0.18); g.lineTo(x + s - m, cy + s * 0.12); g.quadraticCurveTo(cx, cy - s * 0.08, x + m, cy + s * 0.12); g.closePath(); g.fill(); g.strokeStyle = '#b8a888'; g.lineWidth = 1; g.stroke(); }
        else if (k === 'cannon') { g.fillStyle = '#5a3a22'; g.fillRect(x + s * 0.25, y + s * 0.3, s * 0.5, s * 0.4); g.fillStyle = '#2b2b33'; g.fillRect(x + s * 0.12, cy - s * 0.1, s * 0.76, s * 0.2); g.fillStyle = '#111'; g.fillRect(x + s * 0.08, cy - s * 0.07, s * 0.08, s * 0.14); g.fillRect(x + s * 0.84, cy - s * 0.07, s * 0.08, s * 0.14); }
        else if (k === 'cargo') { for (const [ox, oy] of [[0.15, 0.15], [0.5, 0.15], [0.15, 0.5], [0.5, 0.5]]) { g.fillStyle = ox + oy > 0.9 ? '#8a5a32' : '#a8743e'; g.fillRect(x + s * ox, y + s * oy, s * 0.33, s * 0.33); g.strokeStyle = '#5c3a1e'; g.lineWidth = 1; g.strokeRect(x + s * ox + 0.5, y + s * oy + 0.5, s * 0.33 - 1, s * 0.33 - 1); } }
        else if (k === 'bunk') { g.fillStyle = '#5c3a1e'; g.fillRect(x + m, y + m, s - 2 * m, s - 2 * m); g.fillStyle = '#5a6fb0'; g.fillRect(x + m + 2, y + m + 2, s - 2 * m - 4, s - 2 * m - 4); g.fillStyle = '#f4ecd8'; g.fillRect(x + m + 3, y + m + 3, s * 0.28, s * 0.22); }
        else if (k === 'galley') { g.fillStyle = '#7a5a3a'; g.fillRect(x + m, y + m, s - 2 * m, s - 2 * m); g.fillStyle = '#2b2b33'; g.beginPath(); g.arc(cx, cy + 2, s * 0.2, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - 4, cy - s * 0.15); g.quadraticCurveTo(cx - 8, cy - s * 0.3, cx - 2, cy - s * 0.38); g.moveTo(cx + 4, cy - s * 0.15); g.quadraticCurveTo(cx, cy - s * 0.3, cx + 6, cy - s * 0.38); g.stroke(); }
        else if (k === 'bench') { g.fillStyle = '#8a6a44'; g.fillRect(x + m, cy - s * 0.12, s - 2 * m, s * 0.3); g.fillStyle = '#5c3a1e'; g.fillRect(x + m + 2, cy + s * 0.18, 4, s * 0.2); g.fillRect(x + s - m - 6, cy + s * 0.18, 4, s * 0.2); g.strokeStyle = '#c9c9d0'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + s * 0.3, cy - s * 0.3); g.lineTo(x + s * 0.55, cy - s * 0.08); g.stroke(); g.fillStyle = '#c9c9d0'; g.fillRect(x + s * 0.6, cy - s * 0.32, s * 0.12, s * 0.2); }
        else if (k === 'ghostsail') { g.fillStyle = '#3a4a44'; g.fillRect(cx - s * 0.06, y + m, s * 0.12, s - 2 * m); g.fillStyle = 'rgba(159,223,207,.85)'; g.beginPath(); g.moveTo(x + m, cy - s * 0.18); g.quadraticCurveTo(cx, cy - s * 0.42, x + s - m, cy - s * 0.18); g.lineTo(x + s - m, cy + s * 0.12); g.quadraticCurveTo(cx, cy - s * 0.08, x + m, cy + s * 0.12); g.closePath(); g.fill(); g.fillStyle = '#7dffc0'; g.beginPath(); g.arc(cx, cy - s * 0.12, s * 0.06, 0, 6.283); g.fill(); }
        else if (k === 'plating') { g.fillStyle = '#4a2a4a'; g.fillRect(x + m, y + m, s - 2 * m, s - 2 * m); g.fillStyle = '#6a3a6a'; for (const [ox, oy] of [[0.18, 0.18], [0.52, 0.18], [0.18, 0.52], [0.52, 0.52]]) g.fillRect(x + s * ox, y + s * oy, s * 0.3, s * 0.3); g.fillStyle = '#c9c9d0'; for (const [ox, oy] of [[0.2, 0.2], [0.74, 0.2], [0.2, 0.74], [0.74, 0.74]]) { g.beginPath(); g.arc(x + s * ox, y + s * oy, s * 0.04, 0, 6.283); g.fill(); } }
        else if (k === 'nest') { g.fillStyle = C.woodD; g.fillRect(cx - s * 0.05, y + m, s * 0.1, s - 2 * m); g.fillStyle = '#8a5a32'; g.beginPath(); g.arc(cx, cy - s * 0.08, s * 0.24, 0, 6.283); g.fill(); g.strokeStyle = '#5c3a1e'; g.lineWidth = 2; g.stroke(); g.fillStyle = '#2b2b33'; g.fillRect(cx + s * 0.02, cy - s * 0.2, s * 0.22, s * 0.07); }
        else if (k === 'powder') { for (const [ox, oy] of [[0.28, 0.32], [0.62, 0.32], [0.45, 0.66]]) { g.fillStyle = '#6b4426'; g.beginPath(); g.arc(x + s * ox, y + s * oy, s * 0.17, 0, 6.283); g.fill(); g.fillStyle = '#3a2410'; g.fillRect(x + s * ox - s * 0.17, y + s * oy - 1, s * 0.34, 2); } g.fillStyle = '#c33'; g.font = '900 ' + Math.round(s * 0.2) + 'px sans-serif'; g.textAlign = 'center'; g.fillText('!', x + s * 0.45, y + s * 0.74); g.textAlign = 'left'; }
        else if (k === 'pump') { g.fillStyle = '#6a7078'; g.fillRect(cx - s * 0.12, y + s * 0.22, s * 0.24, s * 0.58); g.fillStyle = '#4a5058'; g.fillRect(cx - s * 0.3, y + s * 0.18, s * 0.6, s * 0.08); g.fillStyle = '#7fc6e0'; g.fillRect(cx + s * 0.12, y + s * 0.6, s * 0.2, s * 0.08); g.fillRect(cx + s * 0.26, y + s * 0.6, s * 0.06, s * 0.2); }
        else if (k === 'helm') { g.strokeStyle = '#5c3a1e'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, s * 0.26, 0, 6.283); g.stroke(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * s * 0.36, cy + Math.sin(a) * s * 0.36); g.stroke(); } g.fillStyle = '#8a5a32'; g.beginPath(); g.arc(cx, cy, s * 0.08, 0, 6.283); g.fill(); }
      }
      function drawSea(g, ox, oy) {
        g.fillStyle = C.sea; g.fillRect(0, 0, W, H);
        // wave marks, fixed to the sea (so the ship visibly moves over them)
        g.fillStyle = 'rgba(191,230,242,.35)';
        const step = 64, x0 = Math.floor(ox / step) * step, y0 = Math.floor(oy / step) * step;
        for (let y = y0; y < oy + H + step; y += step) for (let x = x0; x < ox + W + step; x += step) {
          const h2 = ((x * 73856093) ^ (y * 19349663)) >>> 0, jx = (h2 % 40) - 20, jy = ((h2 >> 8) % 40) - 20, w2 = 10 + (h2 % 14);
          const bob = Math.sin(t * 1.5 + (h2 % 100)) * 2;
          g.fillRect(x + jx - ox, y + jy - oy + bob, w2, 2);
        }
      }

      /* ================= render ================= */
      function render() {
        const g = ctx.g;
        if (screen === 'io') { io.render(g); return; }
        hits = [];
        if (screen === 'menu') drawMenu(g);
        else if (screen === 'port') drawPort(g);
        else if (screen === 'chart') drawChart(g);
        else if (screen === 'battle') drawBattle(g);
        else if (screen === 'result') drawResult(g);
        if (card && screen === 'chart') drawCard(g);
        if (toast) { g.font = FONT(14, 800); const w = g.measureText(toast.s).width + 36, ty = slim() && screen !== 'battle' ? 130 : H - 92; panel(g, W / 2 - w / 2, ty, w, 32); text(g, toast.s, W / 2, ty + 16, FONT(14, 800), toast.col, 'center'); }
        if (hover && hover.tip && !(slim() && screen !== 'battle')) { g.font = FONT(12, 700); const w = Math.min(360, g.measureText(hover.tip).width + 20), x = Math.min(W - w - 6, Math.max(6, hover.x)), y = hover.y > 70 ? hover.y - 30 : hover.y + hover.h + 6; panel(g, x, y, w, 24); text(g, hover.tip, x + 10, y + 12, FONT(12, 700), C.text); }
      }

      function topBar(g) {
        const s = TB.stats(st, voy ? voy.loot : 0), tl = slim(); /* (K11-S: upright, two rows) */
        panel(g, tl ? 8 : 10, 8, W - (tl ? 16 : 20), tl ? 62 : 36);
        if (screen === 'port') button(g, tl ? 14 : 16, tl ? 14 : 12, tl ? 124 : 112, tl ? 48 : 28, '\u2039  Tidebound', toMenu, { size: tl ? 15 : 13, tip: 'Back to the menu: Open Sea or Voyages' }); else if (!tl) text(g, 'Tidebound', 24, 26, SERIF(20), C.gold);
        const items = [['Gold', String(st.gold), C.gold], ['Food', String(Math.floor(st.food)) + (st.crew.length ? '  (' + Math.floor(st.food / (st.crew.length * s.food || 1)) + ' days)' : ''), '#bff0a0'], ['Hull', Math.round(st.hull) + ' / ' + s.hullMax, st.hull < s.hullMax * 0.35 ? '#ff8a7a' : C.text], ['Crew', st.crew.length + ' / ' + s.beds + ' beds', C.text]];
        if (voy) items.push(['Hold', voy.loot + ' / ' + s.hold, C.text], ['Day', String(voy.day), C.text]);
        if (tl) { const p = screen === 'port', n = p ? 2 : 3, x0 = p ? 152 : 24, cw = (W - x0 - 12) / n; items.forEach(([k, v, col], i) => { const x = x0 + (i % n) * cw, y = 26 + Math.floor(i / n) * 26; text(g, k, x, y, FONT(13, 800), C.dim); const kw = g.measureText(k).width; text(g, fit(g, v, cw - kw - 8, FONT(15, 900)), x + kw + 6, y, FONT(15, 900), col); }); return; }
        let x = 150;
        for (const [k, v, col] of items) { text(g, k, x, 26, FONT(11, 800), C.dim); g.font = FONT(11, 800); const kw = g.measureText(k).width; text(g, v, x + kw + 6, 26, FONT(14, 900), col); g.font = FONT(14, 900); x += kw + g.measureText(v).width + 26; }
      }

      /* ---------- (K11-S) upright on a phone: the port, the chart, the cards and the result are drawn tall ---------- */
      const slim = () => H > W;
      const slimW = (h, min) => Math.max(min, Math.round(h / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))); // (how wide to draw so a page h high fits)
      const touchOn = () => { try { return !!(typeof KP !== 'undefined' && KP.touch && KP.touch.active && KP.touch.active()); } catch (e) { return false; } };
      const PORT_H = 868, CHART_H = 880;
      function placeDeck() { if (slim()) Object.assign(DECK, { x: 34, y: 184, s: 50 }); else Object.assign(DECK, { x: 92, y: 84, s: 46 }); }
      let sure = null, chartSel = null; // (what was tapped once and wants a second tap, and the stop picked on the chart)
      const twice = (id, fn) => () => { if (sure && sure.id === id && t - sure.t < 4) { sure = null; fn(); } else sure = { id, t }; };
      const asking = (id) => !!(sure && sure.id === id && t - sure.t < 4);
      function para(g, s, x, y, w, size, col, lh, max) { const f = FONT(size, 700), ls = wrapLines(g, s, w, f).slice(0, max || 99); ls.forEach((l, i) => text(g, l, x, y + i * lh, f, col)); return y + ls.length * lh; }
      function portTall(g) {
        const w = (W - 16 - 5 * 5) / 6;
        [['ship', 'Ship'], ['crew', 'Crew (' + st.crew.length + ')'], ['rivals', 'Rivals'], ['relics', 'Relics' + (st.relics.length ? ' (' + st.relics.length + ')' : '')], ['log', 'Log'], ['voyage', 'Set sail']].forEach(([id, label], i) => button(g, 8 + i * (w + 5), 76, w, 48, label, () => { tab = id; hold = null; sure = null; }, { primary: tab === id, size: 14 }));
        if (tab !== 'ship') panel(g, 8, 134, W - 16, H - 142);
        if (tab === 'ship') shipTall(g); else if (tab === 'crew') crewTall(g); else if (tab === 'rivals') rivalsTall(g); else if (tab === 'relics') relicsTall(g); else if (tab === 'log') logTall(g); else voyageTall(g);
      }
      function shipTall(g) {
        const s = TB.stats(st), rx = 320, rw = W - rx - 20;
        panel(g, rx - 12, 134, W - rx + 4, 484);
        text(g, 'THIS SHIP', rx, 154, FONT(13, 900), C.dim);
        [['Speed', s.speed.toFixed(0), s.speed / 130], ['Turning', (s.turn * 100).toFixed(0), s.turn / 1.2], ['Hull', String(s.hullMax), 1], ['Cannons', s.guns.L.length + ' left \u00B7 ' + s.guns.R.length + ' right', (s.guns.L.length + s.guns.R.length) / 10], ['Hold', s.hold + ' crates', s.hold / 40], ['Beds', String(s.beds), s.beds / 8], ['Weight', s.weight.toFixed(0), s.weight / 70]]
          .forEach(([k, v, f], i) => { const y = 180 + i * 34; text(g, k, rx, y, FONT(14, 800), C.dim); text(g, v, rx + rw, y, FONT(14, 900), C.text, 'right'); bar(g, rx, y + 11, rw, 5, f, i === 6 ? '#c9a06a' : '#7fc6e0'); });
        text(g, 'NOTES', rx, 430, FONT(13, 900), C.dim);
        let y = 454; for (const n of s.warnings.length ? s.warnings : ['Well balanced. Ready to sail.']) { if (y > 580) break; y = para(g, (s.warnings.length ? '\u26A0 ' : '\u2713 ') + n, rx, y, rw, 13, s.warnings.length ? '#ffd6a0' : '#bff0a0', 17, Math.floor((612 - y) / 17)) + 5; }
        const py = 628, ph = H - py - 8;
        panel(g, 8, py, W - 16, ph);
        if (hold && hold.from) {
          const back = Math.floor(TB.PARTS[hold.k].cost * TB.SELL_BACK), bw = (W - 50) / 2;
          text(g, 'Holding: ' + TB.PARTS[hold.k].name, 22, py + 26, FONT(17, 900), C.text);
          para(g, 'Tap a square on the deck to move it there.', 22, py + 52, W - 44, 14, C.dim, 18, 2);
          button(g, 20, py + 84, bw, 60, 'Sell (+' + back + ' gold)', () => { const [c, r] = hold.from, res = TB.sell(st, c, r); if (res.ok) { ctx.audio.play('coin', { caption: false }); hold = null; afterBuild(); } else msg(res.reason, '#ffb4a8'); }, { size: 16 });
          button(g, 30 + bw, py + 84, bw, 60, 'Put back', () => { hold = null; }, { size: 16 });
          return;
        }
        if (hold && hold.buy) { const f = FONT(14, 700), P = TB.PARTS[hold.k]; wrapLines(g, P.name + ': ' + P.info + ' Now tap a square.', W - 44, f).slice(0, 2).forEach((l, i) => text(g, l, 22, py + 16 + i * 17, f, C.text)); }
        else text(g, 'Tap a part, then a square. Tap the deck to move or sell.', 22, py + 24, FONT(14, 700), C.dim);
        const list = TB.PART_LIST.filter((k) => TB.partOpen(st, k)), cw = (W - 32 - 18) / 4, rows = Math.max(2, Math.ceil(list.length / 4)), ch = Math.min(76, Math.floor((ph - 50) / rows) - 6);
        list.forEach((k, i) => {
          const P = TB.PARTS[k], bx = 16 + (i % 4) * (cw + 6), by = py + 44 + Math.floor(i / 4) * (ch + 6), on = hold && hold.buy && hold.k === k, can = st.gold >= P.cost, yy = by + (ch - 40) / 2;
          rr(g, bx, by, cw, ch, 8); g.fillStyle = on ? '#5a4432' : P.legend ? '#2c3a34' : '#3a2c22'; g.fill(); g.lineWidth = on ? 3 : 1.5; g.strokeStyle = on ? C.gold : P.legend ? '#7dffc0' : '#6b4a2a'; g.stroke();
          rr(g, bx + 5, yy, 40, 40, 6); g.fillStyle = '#c08a52'; g.fill(); drawPart(g, k, bx + 5, yy, 40);
          const nm = wrapLines(g, P.name, cw - 53, FONT(13, 900)).slice(0, 2), ny = by + ch / 2 - nm.length * 8; nm.forEach((l, j) => text(g, fit(g, l, cw - 53, FONT(13, 900)), bx + 50, ny + j * 15, FONT(13, 900), C.text)); text(g, P.cost + ' gold', bx + 50, ny + nm.length * 15 + 2, FONT(13, 800), can ? C.gold : '#a08a70');
          hits.push({ x: bx, y: by, w: cw, h: ch, fn: () => { hold = on ? null : { buy: true, k }; } });
        });
      }
      function crewTall(g) {
        const jobs = TB.jobs(st), s = TB.stats(st), x0 = 18, iw = W - 36;
        text(g, 'YOUR CREW \u00B7 ' + st.crew.length + ' of ' + s.beds + ' beds', x0 + 4, 152, FONT(14, 900), C.dim);
        if (!st.crew.length) text(g, 'Nobody aboard yet. Hire someone below.', x0 + 4, 190, FONT(15, 700), C.text);
        st.crew.slice(0, 6).forEach((c, i) => {
          const y = 168 + i * 74, job = jobs.L.includes(c) ? 'Gunner (left)' : jobs.R.includes(c) ? 'Gunner (right)' : jobs.carpenter === c ? 'Carpenter' : 'Sailor', mood = c.morale == null ? 70 : c.morale, id = 'go' + c.id;
          rr(g, x0, y, iw, 68, 8); g.fillStyle = '#3a2c22'; g.fill();
          g.fillStyle = ['#e8b48a', '#c98b5e', '#8a5a3a', '#f0c8a0'][c.id % 4]; g.beginPath(); g.arc(x0 + 24, y + 28, 14, 0, 6.283); g.fill(); g.fillStyle = ['#2f6f8f', '#a8322a', '#3f8a3a', '#7a4a8a'][c.id % 4]; g.fillRect(x0 + 13, y + 38, 22, 9);
          bar(g, x0 + 10, y + 54, 28, 4, c.hp / 100, c.hp > 50 ? '#7fd15a' : '#ff8a7a');
          text(g, fit(g, c.name, 176, FONT(15, 900)), x0 + 48, y + 16, FONT(15, 900), C.text);
          text(g, fit(g, job + (c.traits.length ? ' \u00B7 ' + c.traits.map((k) => TB.TRAITS[k].name).join(', ') : ''), 176, FONT(12, 700)), x0 + 48, y + 36, FONT(12, 700), C.dim);
          text(g, 'Mood', x0 + 48, y + 54, FONT(12, 800), C.dim); bar(g, x0 + 86, y + 51, 40, 6, mood / 100, mood >= 55 ? '#7fd15a' : mood >= 35 ? '#e0b83a' : '#ff8a7a'); text(g, TB.moraleWord(mood), x0 + 132, y + 54, FONT(12, 800), C.text);
          [['Gun', c.gun], ['Sail', c.sail], ['Carp', c.carp]].forEach(([k, v], j) => skillBar(g, x0 + 238, y + 15 + j * 19, k, v));
          button(g, x0 + iw - 82, y + 9, 74, 48, asking(id) ? 'Sure?' : 'Let go', twice(id, () => { if (TB.dismiss(st, c.id)) { msg(c.name + ' leaves the ship.', C.dim); save(); } }), { size: 13, primary: asking(id) });
        });
        const ry = 168 + Math.max(1, Math.min(6, st.crew.length)) * 74 + 16, full = st.crew.length >= s.beds;
        text(g, 'IN THE TAVERN \u00B7 ' + (full ? 'no free bed (build a bunk)' : 'wages ' + TB.PORT.wage + ' gold a voyage'), x0 + 4, ry, FONT(14, 900), C.dim);
        st.recruits.forEach((c, i) => {
          const y = ry + 14 + i * 74;
          rr(g, x0, y, iw, 68, 8); g.fillStyle = '#3a2c22'; g.fill();
          text(g, c.name, x0 + 12, y + 16, FONT(15, 900), C.text);
          text(g, fit(g, c.traits.map((k) => TB.TRAITS[k].name + ': ' + TB.TRAITS[k].info).join('  '), iw - 160, FONT(12, 700)), x0 + 12, y + 36, FONT(12, 700), C.dim);
          text(g, 'Gun ' + TB.skillWord(c.gun) + ' \u00B7 Sail ' + TB.skillWord(c.sail) + ' \u00B7 Carp ' + TB.skillWord(c.carp), x0 + 12, y + 54, FONT(12, 700), '#d9c9a8');
          button(g, x0 + iw - 134, y + 9, 126, 48, 'Hire (' + TB.PORT.hire + 'g)', () => { const r = TB.hire(st, i); if (r.ok) { msg(r.crew.name + ' joins the crew!', '#bff0a0'); tone(660); checkCrewAch(); save(); } else msg(r.reason, '#ffb4a8'); }, { size: 15, off: st.gold < TB.PORT.hire || full });
        });
        if (!st.recruits.length) para(g, 'Nobody else is looking for work. Come back after a voyage.', x0 + 4, ry + 32, iw - 8, 15, C.text, 20);
      }
      function rivalsTall(g) {
        const x0 = 18, iw = W - 36, y1 = para(g, 'Rival captains sail between your voyages, grow stronger, and remember you.', x0 + 4, 154, iw - 8, 14, C.dim, 18), rh = Math.min(124, Math.floor((H - y1 - 14) / Math.max(1, st.rivals.length)) - 6);
        st.rivals.forEach((rv, i) => {
          const y = y1 + i * (rh + 6), tx = x0 + 52, tw = iw - 64;
          rr(g, x0, y, iw, rh, 8); g.fillStyle = '#3a2c22'; g.fill();
          g.fillStyle = rv.sail; g.beginPath(); g.moveTo(x0 + 17, y + 12); g.quadraticCurveTo(x0 + 38, y + 30, x0 + 17, y + 48); g.closePath(); g.fill(); g.fillStyle = '#5c3a1e'; g.fillRect(x0 + 14, y + 10, 4, 42);
          if (!(rv.met > 0)) { text(g, '???', tx, y + rh / 2 - 12, FONT(16, 900), C.dim); text(g, 'Not met yet \u00B7 sails the ' + seaName(rv.sea), tx, y + rh / 2 + 12, FONT(14, 700), C.dim); return; }
          const col = rv.grudge < -10 ? '#7fd15a' : rv.grudge < 20 ? '#e0b83a' : '#ff6a5a', last = rv.mem[rv.mem.length - 1];
          text(g, fit(g, TB.rivalName(rv), tw - 100, FONT(16, 900)), tx, y + 18, FONT(16, 900), C.text); text(g, TB.grudgeWord(rv.grudge), x0 + iw - 12, y + 18, FONT(14, 900), col, 'right');
          text(g, fit(g, rv.nature[0].toUpperCase() + rv.nature.slice(1) + ' \u00B7 the ' + seaName(rv.sea), tw, FONT(13, 700)), tx, y + 40, FONT(13, 700), C.dim);
          text(g, rv.guns + ' cannon' + (rv.guns === 1 ? '' : 's') + ' a side \u00B7 hull ' + rv.hull + ' \u00B7 beaten ' + rv.beaten + ' \u00B7 beat you ' + rv.beatYou, tx, y + 59, FONT(13, 700), C.dim);
          para(g, (rv.down ? 'Mending their ship. ' : '') + (last ? 'Last time: ' + last.txt + '.' : ''), tx, y + 79, tw, 13, '#d9c9a8', 17, Math.max(1, Math.floor((rh - 72) / 17)));
        });
      }
      function relicsTall(g) {
        const x0 = 18, iw = W - 36;
        text(g, 'RELICS \u00B7 ' + st.relics.length + ' of ' + TB.RELIC_RULES.max + ' \u00B7 found at shrines', x0 + 4, 154, FONT(14, 900), C.dim);
        if (!st.relics.length) { para(g, 'You carry no relics yet. Look for shrines on the chart: they offer old and strange things. Some are cursed: strong, but with a catch, and they won\u2019t leave you until you lay them down at another shrine.', x0 + 4, 190, iw - 8, 16, C.text, 24); return; }
        st.relics.forEach((k, i) => {
          const Rl = TB.RELICS[k], y = 172 + i * 190;
          rr(g, x0, y, iw, 180, 8); g.fillStyle = Rl.cursed ? '#33243c' : '#3a2c22'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = Rl.cursed ? '#a070d0' : '#6b4a2a'; g.stroke();
          drawRelic(g, k, x0 + 38, y + 42, 24);
          text(g, Rl.name + (Rl.cursed ? '  (cursed)' : ''), x0 + 76, y + 22, FONT(17, 900), Rl.cursed ? '#d8b8ff' : C.gold);
          const y2 = para(g, Rl.info, x0 + 76, y + 48, iw - 90, 14, '#bff0a0', 18, 2);
          if (Rl.cursed) para(g, 'But: ' + Rl.curse, x0 + 76, y2 + 4, iw - 90, 14, '#ffb4a8', 18, 2);
          if (Rl.cursed) text(g, 'It won\u2019t let go. Lay it down at a shrine.', x0 + iw / 2, y + 148, FONT(14, 800), C.dim, 'center');
          else button(g, x0 + 12, y + 122, iw - 24, 48, asking('r' + k) ? 'Sure? It is gone for good' : 'Throw overboard', twice('r' + k, () => { const r2 = TB.dropRelic(st, k, false); if (r2.ok) { msg('Splash. The ' + Rl.name + ' is gone.', C.dim); save(); } else msg(r2.reason, '#ffb4a8'); }), { size: 15, primary: asking('r' + k) });
        });
      }
      function logTall(g) {
        const x0 = 18, iw = W - 36, L = TB.careerLines(st), half = Math.ceil(L.length / 2), cw = (iw - 24) / 2;
        text(g, 'CAPTAIN\u2019S LOG', x0 + 4, 154, FONT(14, 900), C.dim);
        L.forEach(([k, v], i) => { const x = x0 + 4 + (i >= half ? cw + 16 : 0), y = 182 + (i % half) * 24; text(g, k, x, y, FONT(14, 700), C.dim); text(g, String(v), x + cw, y, FONT(14, 900), C.text, 'right'); });
        const py = 182 + half * 24, ph = H - py - 20;
        rr(g, x0, py, iw, ph, 8); g.fillStyle = C.paper; g.fill(); g.strokeStyle = '#7a5228'; g.lineWidth = 2; g.stroke();
        text(g, 'Lately', x0 + 14, py + 24, SERIF(19), C.ink);
        if (!st.log.length) { text(g, 'Nothing written yet. Set sail!', x0 + 14, py + 56, FONT(15, 700), '#6b4a2a'); return; }
        let y = py + 54;
        for (const e of st.log.slice().reverse()) {
          const lines = wrapLines(g, e.txt, iw - 62, FONT(14, 700));
          if (y + lines.length * 18 > py + ph - 4) break;
          text(g, 'V' + e.v, x0 + 14, y, FONT(13, 900), '#8a5a32'); lines.forEach((l, i) => text(g, l, x0 + 46, y + i * 18, FONT(14, 700), C.ink)); y += lines.length * 18 + 8;
        }
      }
      function voyageTall(g) {
        const s = TB.stats(st), x = 24, iw = W - 48, fix = Math.ceil(s.hullMax - st.hull), days = st.crew.length ? Math.floor(st.food / (st.crew.length * s.food)) : 0, fp = 5 * TB.PORT.foodPrice;
        text(g, 'SUPPLIES', x, 156, FONT(14, 900), C.dim);
        text(g, 'Hull ' + Math.round(st.hull) + ' / ' + s.hullMax, x, 188, FONT(17, 900), C.text); bar(g, x, 204, 200, 9, st.hull / s.hullMax, st.hull > s.hullMax * 0.4 ? '#7fd15a' : '#ff8a7a');
        button(g, W - 24 - 230, 170, 230, 54, fix ? 'Repair all (' + fix * TB.PORT.repairPrice + ' gold)' : 'Hull is sound', () => { const n = Math.min(fix, Math.floor(st.gold / TB.PORT.repairPrice)); if (n <= 0) return; st.hull += n; st.gold -= n * TB.PORT.repairPrice; tone(500); save(); }, { size: 15, off: !fix || st.gold < TB.PORT.repairPrice });
        text(g, 'Food ' + Math.floor(st.food), x, 254, FONT(17, 900), C.text); text(g, 'about ' + days + ' days for ' + st.crew.length + ' crew', x, 276, FONT(14, 700), C.dim);
        button(g, W - 24 - 230, 238, 230, 54, '+5 food (' + fp + ' gold)', () => { if (st.gold < fp) return; st.food += 5; st.gold -= fp; tone(700); save(); }, { size: 15, off: st.gold < fp });
        text(g, 'Wages at the end of the voyage: ' + st.crew.reduce((n, c) => n + TB.wage(c), 0) + ' gold', x, 318, FONT(14, 700), C.dim);
        text(g, 'VOYAGE', x, 356, FONT(14, 900), C.dim);
        const n8 = Math.min(8, st.unlocked), bw = (iw - 30) / 4;
        for (let n = 1; n <= n8; n++) button(g, x + ((n - 1) % 4) * (bw + 10), 374 + Math.floor((n - 1) / 4) * 62, bw, 54, String(n), () => { pick = n; }, { primary: pick === n, size: 20 });
        const lk = Object.keys(TB.LEGENDS).find((k) => TB.LEGENDS[k].voyage === pick && !st.legends.includes(k)); let y = 374 + Math.ceil(n8 / 4) * 62 + 18;
        text(g, 'The ' + seaName(pick), x, y, SERIF(21), C.text); y += 28;
        y = para(g, 'Ruled by ' + (lk ? TB.LEGENDS[lk].name + ' (a legend!)' : TB.BOSSES[(pick - 1) % TB.BOSSES.length]) + '. ' + (pick > 1 ? 'Pirates are ' + Math.round((TB.voyageScale(pick) - 1) * 100) + '% tougher.' : 'A gentle start.'), x, y, iw, 15, C.text, 20, 3) + 4;
        y = para(g, TB.SEAS[TB.seaKey(pick)].info, x, y, iw, 15, '#bfe6f2', 20, 4) + 8;
        text(g, 'Best: voyage ' + (st.best || 0) + ' \u00B7 voyages done: ' + st.done, x, y, FONT(14, 700), C.dim); y += 24;
        if (s.warnings.length) para(g, '\u26A0 ' + s.warnings[0], x, y, iw, 14, '#ffd6a0', 18, 2);
        button(g, x, H - 100, iw, 72, 'Set sail \u2192', setSail, { primary: true, size: 24 });
      }
      function chartTall(g) {
        const next = voy.over ? [] : TB.nextStops(voy), jobs = TB.jobs(st);
        text(g, 'Voyage ' + voy.n + ' \u00B7 the ' + seaName(voy.n), W / 2, 98, SERIF(20), C.ink, 'center');
        st.crew.slice(0, 6).forEach((c, i) => { const cw = (W - 56) / 3, x = 30 + (i % 3) * cw, y = 126 + Math.floor(i / 3) * 40; text(g, fit(g, c.name.split(' ')[0] + ' \u00B7 ' + (jobs.L.includes(c) || jobs.R.includes(c) ? 'gunner' : jobs.carpenter === c ? 'carpenter' : 'sailor'), cw - 8, FONT(13, 800)), x, y, FONT(13, 800), C.ink); bar(g, x, y + 11, cw - 26, 5, c.hp / 100, c.hp > 50 ? '#3f8a3a' : '#a8322a', 'rgba(74,47,22,.2)'); });
        const port = [W / 2, H - 186], link = (a, b, col) => { g.strokeStyle = col; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); g.setLineDash([]); };
        for (const s of voy.stops) for (const id of s.next) link(chartPos(s), chartPos(TB.stopById(voy, id)), 'rgba(90,58,30,.45)');
        if (!voy.at) { for (const id of voy.start) link(port, chartPos(TB.stopById(voy, id)), 'rgba(168,50,42,.6)'); g.fillStyle = C.paper; g.fillRect(port[0] - 26, port[1] - 2, 52, 22); text(g, 'Port', port[0], port[1] + 9, SERIF(17), C.ink, 'center'); }
        if (!next.some((s) => s.id === chartSel)) chartSel = null;
        const at = voy.at ? TB.stopById(voy, voy.at).layer : 0;
        for (const s of voy.stops) {
          const [x, y] = chartPos(s), here = s.id === voy.at, can = next.includes(s), r = s.kind === 'boss' ? 25 : 19;
          if (s.id === chartSel) { g.fillStyle = 'rgba(242,193,78,.55)'; g.beginPath(); g.arc(x, y, r + 11, 0, 6.283); g.fill(); }
          if (can) { g.strokeStyle = 'rgba(168,50,42,' + (0.5 + 0.4 * Math.sin(t * 5)) + ')'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r + 7, 0, 6.283); g.stroke(); }
          g.save(); g.translate(x, y); g.scale(1.35, 1.35); stopIcon(g, s.kind === 'boss' && voy.legend ? 'legend_' + voy.legend : s.kind, 0, 0, r / 1.35, s.layer < at && !here); g.restore();
          if (here) { g.fillStyle = C.red; g.beginPath(); g.moveTo(x, y - r - 3); g.lineTo(x - 8, y - r - 16); g.lineTo(x + 8, y - r - 16); g.closePath(); g.fill(); }
          if (can) hits.push({ x: x - 40, y: y - 33, w: 80, h: 66, fn: () => { if (!card) chartSel = s.id; } });
        }
        /* the stop you tapped, and the two buttons */
        const s = next.find((q) => q.id === chartSel), by = H - 158;
        panel(g, 14, by, W - 28, 146);
        if (s) { stopIcon(g, s.kind === 'boss' && voy.legend ? 'legend_' + voy.legend : s.kind, 44, by + 34, 17, false); text(g, TB.STOPS[s.kind].name + (s.kind === 'boss' ? ': ' + voy.captain : ''), 74, by + 24, FONT(17, 900), C.gold); text(g, fit(g, TB.STOPS[s.kind].info, W - 110, FONT(14, 700)), 74, by + 48, FONT(14, 700), C.text); }
        else para(g, next.length ? 'Tap a circled stop to see what it is.' : '', 30, by + 36, W - 60, 16, C.text, 20);
        button(g, 24, by + 76, 150, 58, asking('home') ? 'Sure?' : 'Sail home', twice('home', () => { if (card) return; endVoyage(false, 'You sailed home early.', null, true); }), { size: 16 });
        button(g, 184, by + 76, W - 208, 58, s ? 'Sail there \u2192' : 'Pick a stop', () => { if (s && !card) { chartSel = null; goStop(s); } }, { size: 19, primary: true, off: !s });
        if (asking('home')) { rr(g, 24, by - 40, W - 48, 34, 8); g.fillStyle = 'rgba(30,22,16,.95)'; g.fill(); text(g, 'Your loot is sold, but no reward for the captain.', W / 2, by - 23, FONT(14, 700), '#ffd6a0', 'center'); }
      }

      function drawPort(g) {
        // the harbour: water, a dock along the left, the town's roofs at the top
        g.fillStyle = C.sea2; g.fillRect(0, 0, W, H);
        drawSea(g, t * 4, 0);
        g.fillStyle = '#7a5a3a'; g.fillRect(0, 50, 46, H - 50); for (let y = 60; y < H; y += 26) { g.fillStyle = '#6b4f30'; g.fillRect(0, y, 46, 3); }
        g.fillStyle = '#5c3a1e'; for (let y = 90; y < H; y += 120) g.fillRect(40, y, 10, 14);
        topBar(g);
        if (slim() && tab !== 'ship') { portTall(g); return; }
        // the ship's hull round the deck, bow up
        const { x, y, s } = DECK, w = TB.DECK_W * s, h = TB.DECK_H * s;
        g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(x + w / 2 + 8, y - 36 + 8); g.quadraticCurveTo(x + w + 26 + 8, y + 40, x + w + 14 + 8, y + h + 14); g.lineTo(x - 14 + 8, y + h + 14); g.quadraticCurveTo(x - 26 + 8, y + 40, x + w / 2 + 8, y - 36 + 8); g.fill();
        g.fillStyle = C.wood2; g.beginPath(); g.moveTo(x + w / 2, y - 36); g.quadraticCurveTo(x + w + 26, y + 40, x + w + 14, y + h + 10); g.lineTo(x - 14, y + h + 10); g.quadraticCurveTo(x - 26, y + 40, x + w / 2, y - 36); g.fill();
        g.strokeStyle = C.woodD; g.lineWidth = 3; g.stroke();
        const ps = TB.stats(st), placing = hold && (hold.buy || hold.from), mo = inp.mouse, hc = mo.inside ? cellAt(mo.x, mo.y) : null;
        for (let r = 0; r < TB.DECK_H; r++) for (let c = 0; c < TB.DECK_W; c++) {
          const ch = TB.DECK[r][c], cx = x + c * s, cy = y + r * s;
          if (ch === '.') continue;
          g.fillStyle = (r + c) % 2 ? C.wood : '#c99560'; g.fillRect(cx, cy, s, s);
          g.strokeStyle = 'rgba(90,58,30,.45)'; g.lineWidth = 1; g.strokeRect(cx + 0.5, cy + 0.5, s - 1, s - 1);
          if (ch === 'H') drawPart(g, 'helm', cx, cy, s);
          const k = st.grid[r][c];
          if (k && !(hold && hold.from && hold.from[0] === c && hold.from[1] === r)) drawPart(g, k, cx, cy, s);
          if (placing && TB.cellOk(c, r) && !st.grid[r][c]) { const ok = !TB.canPlace(st, hold.k, c, r); g.fillStyle = ok ? 'rgba(125,255,138,.14)' : 'rgba(0,0,0,.12)'; g.fillRect(cx + 2, cy + 2, s - 4, s - 4); }
        }
        // what you hold follows the mouse
        if (placing && hc) {
          const [c, r] = hc, cx = x + c * s, cy = y + r * s, ok = hold.from ? (c === hold.from[0] && r === hold.from[1]) || !TB.canPlace(st, hold.k, c, r) || false : !TB.canPlace(st, hold.k, c, r);
          g.globalAlpha = 0.75; drawPart(g, hold.k, cx, cy, s); g.globalAlpha = 1;
          g.lineWidth = 2; g.strokeStyle = ok ? '#7dff8a' : '#ff6a5a'; g.strokeRect(cx + 1, cy + 1, s - 2, s - 2);
        } else if (placing && mo.inside && !slim()) { g.globalAlpha = 0.75; drawPart(g, hold.k, mo.x - s / 2, mo.y - s / 2, s); g.globalAlpha = 1; }
        // the cannons' firing sides
        g.fillStyle = 'rgba(255,255,255,.55)'; text(g, '◀ left', x - 8, y + h + 24, FONT(11, 800), C.dim, 'left'); text(g, 'right ▶', x + w + 8, y + h + 24, FONT(11, 800), C.dim, 'right');
        text(g, 'BOW', x + w / 2, y - 22, FONT(10, 900), '#3a2410', 'center');
        void ps;
        if (slim()) { portTall(g); return; }
        // the right side: tabs
        const px = 392, py = 54, pw = W - px - 12, ph = H - py - 12;
        panel(g, px, py, pw, ph);
        [['ship', 'Ship'], ['crew', 'Crew (' + st.crew.length + ')'], ['rivals', 'Rivals'], ['relics', 'Relics' + (st.relics.length ? ' (' + st.relics.length + ')' : '')], ['log', 'Log'], ['voyage', 'Set sail']].forEach(([id, label], i) => button(g, px + 12 + i * 89, py + 10, 84, 32, label, () => { tab = id; hold = null; }, { primary: tab === id, size: 13 }));
        if (tab === 'ship') drawShipTab(g, px, py, pw, ph);
        else if (tab === 'crew') drawCrewTab(g, px, py, pw, ph);
        else if (tab === 'rivals') drawRivalsTab(g, px, py, pw, ph);
        else if (tab === 'relics') drawRelicsTab(g, px, py, pw, ph);
        else if (tab === 'log') drawLogTab(g, px, py, pw, ph);
        else drawVoyageTab(g, px, py, pw, ph);
      }
      function statRows(g, s, x, y) {
        const rows = [['Speed', s.speed.toFixed(0), Math.min(1, s.speed / 130)], ['Turning', (s.turn * 100).toFixed(0), Math.min(1, s.turn / 1.2)], ['Hull', String(s.hullMax), 1],
          ['Cannons', s.guns.L.length + ' left · ' + s.guns.R.length + ' right', Math.min(1, (s.guns.L.length + s.guns.R.length) / 10)], ['Hold', s.hold + ' crates', Math.min(1, s.hold / 40)], ['Beds', String(s.beds), Math.min(1, s.beds / 8)], ['Weight', s.weight.toFixed(0), Math.min(1, s.weight / 70)]];
        rows.forEach(([k, v, f], i) => { const yy = y + i * 22; text(g, k, x, yy, FONT(12, 800), C.dim); bar(g, x + 70, yy - 4, 90, 8, f, i === 6 ? '#c9a06a' : '#7fc6e0'); text(g, v, x + 168, yy, FONT(12, 900), C.text); });
        return y + rows.length * 22;
      }
      function drawShipTab(g, px, py, pw) {
        const s = TB.stats(st);
        text(g, kf('PARTS · [[click:click|press {click} on]] one, then a square of the deck'), px + 16, py + 62, FONT(11, 900), C.dim);
        TB.PART_LIST.filter((k) => TB.partOpen(st, k)).forEach((k, i) => {
          const P = TB.PARTS[k], bx = px + 14 + (i % 4) * 132, by = py + 76 + Math.floor(i / 4) * 62, on = hold && hold.buy && hold.k === k, can = st.gold >= P.cost;
          rr(g, bx, by, 126, 54, 8); g.fillStyle = on ? '#5a4432' : P.legend ? '#2c3a34' : '#3a2c22'; g.fill(); g.lineWidth = on ? 2.5 : 1.5; g.strokeStyle = on ? C.gold : P.legend ? '#7dffc0' : '#6b4a2a'; g.stroke();
          rr(g, bx + 5, by + 7, 40, 40, 6); g.fillStyle = '#c08a52'; g.fill(); drawPart(g, k, bx + 5, by + 7, 40);
          text(g, fit(g, P.name, 72, FONT(11, 900)), bx + 49, by + 19, FONT(11, 900), C.text); text(g, P.cost + ' gold', bx + 50, by + 37, FONT(12, 800), can ? C.gold : '#a08a70');
          hits.push({ x: bx, y: by, w: 126, h: 54, fn: () => { hold = on ? null : { buy: true, k }; }, tip: P.info });
        });
        const y2 = py + 212 + (TB.PART_LIST.filter((k) => TB.partOpen(st, k)).length > 8 ? 62 : 0);
        text(g, 'THIS SHIP', px + 16, y2, FONT(11, 900), C.dim);
        statRows(g, s, px + 16, y2 + 22);
        // warnings and the held part's options
        const wx = px + 300;
        text(g, 'NOTES', wx, y2, FONT(11, 900), C.dim);
        const notes = s.warnings.length ? s.warnings : ['Well balanced. Ready to sail.'];
        { let ny = y2 + 22; for (const n of notes.slice(0, 4)) for (const line of wrapLines(g, (s.warnings.length ? '⚠ ' : '✓ ') + n, pw - 316, FONT(11, 700))) { if (ny < y2 + 112) text(g, line, wx, ny, FONT(11, 700), s.warnings.length ? '#ffd6a0' : '#bff0a0'); ny += 15; } }
        if (hold && hold.from) {
          const back = Math.floor(TB.PARTS[hold.k].cost * TB.SELL_BACK);
          text(g, 'Holding: ' + TB.PARTS[hold.k].name + kf('. [[click:Click|Press {click} on]] a square to move it.'), wx, y2 + 130, FONT(12, 800), C.text);
          button(g, wx, y2 + 146, 150, 32, 'Sell (+' + back + ')', () => { const [c, r] = hold.from, res = TB.sell(st, c, r); if (res.ok) { ctx.audio.play('coin', { caption: false }); hold = null; afterBuild(); } else msg(res.reason, '#ffb4a8'); });
          button(g, wx + 160, y2 + 146, 100, 32, 'Put back', () => { hold = null; });
        } else if (hold && hold.buy) text(g, 'Placing: ' + TB.PARTS[hold.k].name + kf('. [[cancel:Right-click|Press {cancel}]] to stop.'), wx, y2 + 130, FONT(12, 800), C.text);
        else text(g, kf('[[click:Click|Press {click} on]] a part on the deck to move or sell it.'), wx, y2 + 130, FONT(12, 700), C.dim);
      }
      function skillBar(g, x, y, label, v) { text(g, label, x, y, FONT(11, 800), C.dim); bar(g, x + 34, y - 3, 46, 6, v, '#f2c14e'); text(g, TB.skillWord(v), x + 86, y, FONT(11, 800), C.text); }
      function drawCrewTab(g, px, py, pw) {
        const jobs = TB.jobs(st), s = TB.stats(st);
        text(g, 'YOUR CREW · ' + st.crew.length + ' of ' + s.beds + ' beds · they get better at what they do', px + 16, py + 62, FONT(11, 900), C.dim);
        st.crew.slice(0, 6).forEach((c, i) => {
          const y = py + 76 + i * 50, job = jobs.L.includes(c) ? 'Gunner (left)' : jobs.R.includes(c) ? 'Gunner (right)' : jobs.carpenter === c ? 'Carpenter' : 'Sailor';
          rr(g, px + 14, y, pw - 28, 44, 8); g.fillStyle = '#3a2c22'; g.fill();
          g.fillStyle = ['#e8b48a', '#c98b5e', '#8a5a3a', '#f0c8a0'][c.id % 4]; g.beginPath(); g.arc(px + 36, y + 22, 12, 0, 6.283); g.fill(); g.fillStyle = ['#2f6f8f', '#a8322a', '#3f8a3a', '#7a4a8a'][c.id % 4]; g.fillRect(px + 26, y + 30, 20, 8);
          text(g, fit(g, c.name, 142, FONT(13, 900)), px + 56, y + 14, FONT(13, 900), C.text);
          text(g, fit(g, job + (c.traits.length ? ' · ' + c.traits.map((x) => TB.TRAITS[x].name).join(', ') : ''), 142, FONT(11, 700)), px + 56, y + 31, FONT(11, 700), C.dim);
          hits.push({ x: px + 56, y: y + 4, w: 146, h: 36, tip: (c.traits.map((x) => TB.TRAITS[x].name + ': ' + TB.TRAITS[x].info).join('  ') || 'No special traits.') + (TB.bestMemory(c) ? '  Remembers: ' + TB.bestMemory(c) + '.' : '') + '  Voyages: ' + c.voyages });
          skillBar(g, px + 206, y + 12, 'Gun', c.gun); skillBar(g, px + 206, y + 30, 'Sail', c.sail); skillBar(g, px + 350, y + 12, 'Carp', c.carp);
          text(g, 'Mood', px + 350, y + 30, FONT(11, 800), C.dim); bar(g, px + 384, y + 27, 34, 6, (c.morale == null ? 70 : c.morale) / 100, c.morale >= 55 ? '#7fd15a' : c.morale >= 35 ? '#e0b83a' : '#ff8a7a'); text(g, TB.moraleWord(c.morale == null ? 70 : c.morale), px + 424, y + 30, FONT(11, 800), C.text);
          bar(g, px + 24, y + 40, 24, 3, c.hp / 100, c.hp > 50 ? '#7fd15a' : '#ff8a7a'); // (health, under the face)
          button(g, px + pw - 66, y + 8, 50, 28, 'Let go', () => { if (TB.dismiss(st, c.id)) { msg(c.name + ' leaves the ship.', C.dim); save(); } }, { size: 11, tip: 'They leave the crew for good.' });
        });
        const ry = py + 384;
        text(g, 'IN THE TAVERN · hire for ' + TB.PORT.hire + ' gold (needs a free bed) · wages ' + TB.PORT.wage + ' a voyage', px + 16, ry, FONT(11, 900), C.dim);
        st.recruits.forEach((c, i) => {
          const x = px + 14 + i * 176, y = ry + 14;
          rr(g, x, y, 168, 72, 8); g.fillStyle = '#3a2c22'; g.fill();
          text(g, c.name, x + 10, y + 14, FONT(12, 900), C.text);
          text(g, c.traits.map((tr) => TB.TRAITS[tr].name).join(', '), x + 10, y + 30, FONT(11, 700), C.dim);
          hits.push({ x, y, w: 168, h: 40, tip: c.traits.map((tr) => TB.TRAITS[tr].name + ': ' + TB.TRAITS[tr].info).join('  ') + '  Gun ' + TB.skillWord(c.gun) + ', Sail ' + TB.skillWord(c.sail) + ', Carp ' + TB.skillWord(c.carp) });
          button(g, x + 10, y + 42, 148, 24, 'Hire (' + TB.PORT.hire + ')', () => { const r = TB.hire(st, i); if (r.ok) { msg(r.crew.name + ' joins the crew!', '#bff0a0'); tone(660); checkCrewAch(); save(); } else msg(r.reason, '#ffb4a8'); }, { size: 12, off: st.gold < TB.PORT.hire || st.crew.length >= s.beds });
        });
        if (!st.recruits.length) text(g, 'Nobody else is looking for work. Come back after a voyage.', px + 16, ry + 40, FONT(12, 700), C.dim);
      }
      // (K4-B) the rival captains you know about
      function drawRivalsTab(g, px, py, pw) {
        text(g, 'RIVAL CAPTAINS \u00B7 they sail between your voyages, grow stronger, and remember you', px + 16, py + 62, FONT(11, 900), C.dim);
        st.rivals.forEach((rv, i) => {
          const y = py + 76 + i * 62, known = rv.met > 0;
          rr(g, px + 14, y, pw - 28, 56, 8); g.fillStyle = '#3a2c22'; g.fill();
          g.fillStyle = rv.sail; g.beginPath(); g.moveTo(px + 30, y + 12); g.quadraticCurveTo(px + 48, y + 28, px + 30, y + 44); g.closePath(); g.fill(); g.fillStyle = '#5c3a1e'; g.fillRect(px + 28, y + 10, 3, 36);
          if (!known) { text(g, '???', px + 60, y + 18, FONT(13, 900), C.dim); text(g, 'Not met yet \u00B7 sails the ' + seaName(rv.sea), px + 60, y + 38, FONT(11, 700), C.dim); return; }
          text(g, fit(g, TB.rivalName(rv), 230, FONT(13, 900)), px + 60, y + 16, FONT(13, 900), C.text);
          text(g, rv.nature[0].toUpperCase() + rv.nature.slice(1) + ' \u00B7 the ' + seaName(rv.sea) + ' \u00B7 ' + rv.guns + ' cannon' + (rv.guns === 1 ? '' : 's') + ' a side, hull ' + rv.hull, px + 60, y + 33, FONT(11, 700), C.dim);
          const last = rv.mem[rv.mem.length - 1];
          text(g, fit(g, (rv.down ? 'Mending their ship. ' : '') + (last ? 'Last time: ' + last.txt + '.' : ''), 260, FONT(11, 700)), px + 60, y + 48, FONT(11, 700), '#d9c9a8');
          const gw = TB.grudgeWord(rv.grudge), col = rv.grudge < -10 ? '#7fd15a' : rv.grudge < 20 ? '#e0b83a' : '#ff6a5a';
          text(g, gw, px + pw - 120, y + 18, FONT(13, 900), col);
          g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(px + pw - 120, y + 30, 90, 6); g.fillStyle = col; const mid = px + pw - 75; g.fillRect(Math.min(mid, mid + rv.grudge * 0.45), y + 30, Math.abs(rv.grudge * 0.45), 6); g.fillStyle = '#fff'; g.fillRect(mid - 1, y + 28, 2, 10);
          text(g, 'Beaten ' + rv.beaten + ' \u00B7 beat you ' + rv.beatYou, px + pw - 120, y + 48, FONT(10, 800), C.dim);
        });
      }
      // (K4-D) the relics you carry
      function drawRelicsTab(g, px, py, pw) {
        text(g, 'RELICS \u00B7 ' + st.relics.length + ' of ' + TB.RELIC_RULES.max + ' \u00B7 found at shrines (most in the Forgotten Isles)', px + 16, py + 62, FONT(11, 900), C.dim);
        if (!st.relics.length) { for (const [i, l] of wrapLines(g, 'You carry no relics yet. Look for shrines on the chart: they offer old and strange things. Some are cursed: strong, but with a catch, and they won\u2019t leave you until you lay them down at another shrine.', pw - 40, FONT(13, 700)).entries()) text(g, l, px + 16, py + 96 + i * 19, FONT(13, 700), C.text); return; }
        st.relics.forEach((k, i) => {
          const Rl = TB.RELICS[k], y = py + 76 + i * 96;
          rr(g, px + 14, y, pw - 28, 88, 8); g.fillStyle = Rl.cursed ? '#33243c' : '#3a2c22'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = Rl.cursed ? '#a070d0' : '#6b4a2a'; g.stroke();
          drawRelic(g, k, px + 46, y + 44, 22);
          text(g, Rl.name + (Rl.cursed ? '  (cursed)' : ''), px + 80, y + 20, FONT(14, 900), Rl.cursed ? '#d8b8ff' : C.gold);
          text(g, fit(g, Rl.info, pw - 260, FONT(12, 700)), px + 80, y + 42, FONT(12, 700), '#bff0a0');
          if (Rl.cursed) text(g, fit(g, 'But: ' + Rl.curse, pw - 120, FONT(12, 700)), px + 80, y + 62, FONT(12, 700), '#ffb4a8');
          button(g, px + pw - 170, y + 26, 140, 30, Rl.cursed ? 'Won\u2019t let go' : 'Throw overboard', () => { const r2 = TB.dropRelic(st, k, false); if (r2.ok) { msg('Splash. The ' + Rl.name + ' is gone.', C.dim); save(); } else msg(r2.reason, '#ffb4a8'); }, { size: 12, off: !!Rl.cursed, tip: Rl.cursed ? 'A cursed relic can only be laid down at a shrine.' : 'Gone for good.' });
        });
      }
      // (K4-E) the captain's log: a career record and the latest big moments
      function drawLogTab(g, px, py, pw) {
        text(g, 'CAPTAIN\u2019S LOG', px + 16, py + 62, FONT(11, 900), C.dim);
        TB.careerLines(st).forEach(([k, v], i) => { const y = py + 86 + i * 21; text(g, k, px + 16, y, FONT(12, 700), C.dim); text(g, String(v), px + 210, y, FONT(13, 900), C.text, 'right'); });
        const lx = px + 236, lw = pw - 252;
        rr(g, lx - 8, py + 70, lw + 16, 388, 8); g.fillStyle = C.paper; g.fill(); g.strokeStyle = '#7a5228'; g.lineWidth = 2; g.stroke();
        text(g, 'Lately', lx + 4, py + 90, SERIF(16), C.ink);
        if (!st.log.length) { text(g, 'Nothing written yet. Set sail!', lx + 4, py + 116, FONT(12, 700), '#6b4a2a'); return; }
        let y = py + 114;
        for (const e of st.log.slice().reverse()) {
          const lines = wrapLines(g, e.txt, lw - 34, FONT(12, 700));
          if (y + lines.length * 15 > py + 452) break;
          text(g, 'V' + e.v, lx + 4, y, FONT(11, 900), '#8a5a32');
          lines.forEach((l, i) => text(g, l, lx + 32, y + i * 15, FONT(12, 700), C.ink));
          y += lines.length * 15 + 7;
        }
      }
      function drawRelic(g, k, x, y, r) {
        g.fillStyle = TB.RELICS[k].cursed ? '#2a1a34' : '#4a3420'; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
        g.strokeStyle = TB.RELICS[k].cursed ? '#a070d0' : '#e0b83a'; g.lineWidth = 2; g.stroke();
        g.lineWidth = 2;
        if (k === 'comb') { g.fillStyle = '#9fe0e0'; g.fillRect(x - 10, y - 6, 20, 5); for (let i = 0; i < 6; i++) g.fillRect(x - 9 + i * 3.4, y - 1, 2, 8); }
        else if (k === 'glass') { g.fillStyle = '#cfe8ff'; g.beginPath(); g.moveTo(x - 7, y - 10); g.lineTo(x + 7, y - 10); g.lineTo(x, y); g.lineTo(x + 7, y + 10); g.lineTo(x - 7, y + 10); g.lineTo(x, y); g.closePath(); g.fill(); g.fillStyle = '#5a5f78'; g.fillRect(x - 3, y + 4, 6, 5); }
        else if (k === 'coin') { g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(x, y, 10, 0, 6.283); g.fill(); g.fillStyle = '#b08a1c'; g.fillRect(x - 1.5, y - 6, 3, 12); g.fillRect(x - 5, y - 1.5, 10, 3); }
        else if (k === 'lantern') { g.fillStyle = 'rgba(255,230,140,.35)'; g.beginPath(); g.arc(x, y, 14, 0, 6.283); g.fill(); g.fillStyle = '#3a2a1a'; g.fillRect(x - 6, y - 9, 12, 3); g.fillRect(x - 6, y + 7, 12, 3); g.fillStyle = '#ffe58a'; g.fillRect(x - 5, y - 6, 10, 13); }
        else if (k === 'pearl') { g.fillStyle = '#1a1420'; g.beginPath(); g.arc(x, y, 9, 0, 6.283); g.fill(); g.fillStyle = 'rgba(200,170,255,.6)'; g.beginPath(); g.arc(x - 3, y - 3, 3, 0, 6.283); g.fill(); }
        else if (k === 'tooth') { g.fillStyle = '#efe6d0'; g.beginPath(); g.moveTo(x - 6, y - 10); g.lineTo(x + 6, y - 10); g.quadraticCurveTo(x + 4, y + 2, x, y + 12); g.quadraticCurveTo(x - 4, y + 2, x - 6, y - 10); g.fill(); }
        else if (k === 'dice') { for (const [ox, oy] of [[-8, -6], [1, -1]]) { g.fillStyle = '#efe6d0'; g.fillRect(x + ox, y + oy, 9, 9); g.fillStyle = '#2a1a1a'; g.fillRect(x + ox + 3.5, y + oy + 3.5, 2, 2); } }
        else if (k === 'bell') { g.fillStyle = '#6a8a7a'; g.beginPath(); g.moveTo(x - 9, y + 6); g.quadraticCurveTo(x - 8, y - 10, x, y - 10); g.quadraticCurveTo(x + 8, y - 10, x + 9, y + 6); g.closePath(); g.fill(); g.fillStyle = '#3a4a44'; g.beginPath(); g.arc(x, y + 8, 2.5, 0, 6.283); g.fill(); }
      }
      function drawVoyageTab(g, px, py, pw) {
        const s = TB.stats(st), x = px + 16;
        text(g, 'SUPPLIES', x, py + 62, FONT(11, 900), C.dim);
        const fix = Math.ceil(s.hullMax - st.hull), fixCost = fix * TB.PORT.repairPrice;
        text(g, 'Hull ' + Math.round(st.hull) + ' / ' + s.hullMax, x, py + 88, FONT(14, 900), C.text); bar(g, x, py + 100, 200, 8, st.hull / s.hullMax, st.hull > s.hullMax * 0.4 ? '#7fd15a' : '#ff8a7a');
        button(g, x + 220, py + 76, 190, 32, fix ? 'Repair all (' + fixCost + ' gold)' : 'Hull is sound', () => { const n = Math.min(fix, Math.floor(st.gold / TB.PORT.repairPrice)); if (n <= 0) return; st.hull += n; st.gold -= n * TB.PORT.repairPrice; tone(500); save(); }, { off: !fix || st.gold < TB.PORT.repairPrice });
        const days = st.crew.length ? Math.floor(st.food / (st.crew.length * s.food)) : 0;
        text(g, 'Food ' + Math.floor(st.food) + ' (about ' + days + ' days for ' + st.crew.length + ' crew)', x, py + 136, FONT(14, 900), C.text);
        button(g, x + 220 + 60, py + 124, 130, 32, '+5 food (' + 5 * TB.PORT.foodPrice + 'g)', () => { if (st.gold < 5 * TB.PORT.foodPrice) return; st.food += 5; st.gold -= 5 * TB.PORT.foodPrice; tone(700); save(); }, { off: st.gold < 5 * TB.PORT.foodPrice });
        const wages = st.crew.reduce((n, c) => n + TB.wage(c), 0);
        text(g, 'Wages at the end of the voyage: ' + wages + ' gold', x, py + 172, FONT(12, 700), C.dim);
        text(g, 'VOYAGE', x, py + 210, FONT(11, 900), C.dim);
        for (let n = 1; n <= st.unlocked && n <= 8; n++) button(g, x + (n - 1) * 64, py + 224, 58, 34, String(n), () => { pick = n; }, { primary: pick === n, tip: 'Voyage ' + n + ': the ' + seaName(n) + (n < st.unlocked ? ' (beaten)' : ' (new)') });
        text(g, 'The ' + seaName(pick) + (pick > 1 ? ' · pirates are ' + Math.round((TB.voyageScale(pick) - 1) * 100) + '% tougher' : ' · a gentle start') + ' · ruled by ' + (Object.keys(TB.LEGENDS).find((k) => TB.LEGENDS[k].voyage === pick && !st.legends.includes(k)) ? TB.LEGENDS[Object.keys(TB.LEGENDS).find((k) => TB.LEGENDS[k].voyage === pick && !st.legends.includes(k))].name + ' (a legend!)' : TB.BOSSES[(pick - 1) % TB.BOSSES.length]), x, py + 278, FONT(12, 800), C.text);
        { const info = wrapLines(g, TB.SEAS[TB.seaKey(pick)].info, pw - 40, FONT(12, 700)); info.slice(0, 2).forEach((l, i) => text(g, l, x, py + 298 + i * 16, FONT(12, 700), '#bfe6f2')); }
        text(g, 'Best: voyage ' + (st.best || 0) + ' · voyages done: ' + st.done, x, py + 338, FONT(12, 700), C.dim);
        if (s.warnings.length) text(g, '⚠ ' + s.warnings[0], x, py + 356, FONT(12, 700), '#ffd6a0');
        button(g, x, py + 370, 260, 48, 'Set sail →', setSail, { primary: true, size: 18 });
      }

      function drawChart(g) {
        // an old chart on the table
        g.fillStyle = '#3a2a1c'; g.fillRect(0, 0, W, H);
        g.fillStyle = C.paper; g.fillRect(20, 50, W - 40, H - 62);
        g.strokeStyle = '#8a6a3a'; g.lineWidth = 3; g.strokeRect(20, 50, W - 40, H - 62);
        g.strokeStyle = 'rgba(122,82,40,.25)'; g.lineWidth = 1; for (let x = 60; x < W - 20; x += 60) { g.beginPath(); g.moveTo(x, 54); g.lineTo(x, H - 16); g.stroke(); } for (let y = 90; y < H - 12; y += 60) { g.beginPath(); g.moveTo(24, y); g.lineTo(W - 24, y); g.stroke(); }
        topBar(g);
        if (slim()) { chartTall(g); return; }
        text(g, 'Voyage ' + voy.n + ' · the ' + seaName(voy.n), 40, 72, SERIF(18), C.ink);
        // the compass rose
        g.save(); g.translate(W - 90, H - 80); g.strokeStyle = C.ink; g.fillStyle = C.ink; g.globalAlpha = 0.5; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 34, 0, 6.283); g.stroke();
        for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(0, -32); g.lineTo(6, 0); g.lineTo(-6, 0); g.closePath(); g.fill(); } g.restore();
        const next = voy.over ? [] : TB.nextStops(voy);
        // routes
        for (const s of voy.stops) for (const id of s.next) { const o = TB.stopById(voy, id), [x1, y1] = chartPos(s), [x2, y2] = chartPos(o); g.strokeStyle = 'rgba(90,58,30,.45)'; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); }
        if (!voy.at) for (const id of voy.start) { const [x2, y2] = chartPos(TB.stopById(voy, id)); g.strokeStyle = 'rgba(168,50,42,.6)'; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(450, 512); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); }
        if (!voy.at) { text(g, 'Port', 450, 520, SERIF(13), C.ink, 'center'); }
        for (const s of voy.stops) {
          const [x, y] = chartPos(s), here = s.id === voy.at, can = next.includes(s), r = s.kind === 'boss' ? 20 : 14;
          if (can) { g.strokeStyle = 'rgba(168,50,42,' + (0.5 + 0.4 * Math.sin(t * 5)) + ')'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r + 6, 0, 6.283); g.stroke(); }
          stopIcon(g, s.kind === 'boss' && voy.legend ? 'legend_' + voy.legend : s.kind, x, y, r, s.layer < (voy.at ? TB.stopById(voy, voy.at).layer : 0) && !here);
          if (here) { g.fillStyle = C.red; g.beginPath(); g.moveTo(x, y - r - 4); g.lineTo(x - 7, y - r - 16); g.lineTo(x + 7, y - r - 16); g.closePath(); g.fill(); }
          const q = r + (touchOn() ? 12 : 6); if (can) hits.push({ x: x - q, y: y - q, w: q * 2, h: q * 2, fn: () => { if (!card) goStop(s); }, tip: TB.STOPS[s.kind].name + ': ' + TB.STOPS[s.kind].info + (s.kind === 'boss' ? ' (' + voy.captain + ')' : '') });
        }
        text(g, next.length ? kf('[[click:Click|Press {click} on]] the next stop (circled)') : '', 40, H - 30, FONT(13, 800), C.ink);
        // the crew strip
        const jobs = TB.jobs(st);
        st.crew.slice(0, 6).forEach((c, i) => { const x = 40 + i * 120, y = 96; text(g, c.name.split(' ')[0], x, y, FONT(11, 800), C.ink); bar(g, x, y + 8, 80, 4, c.hp / 100, c.hp > 50 ? '#3f8a3a' : '#a8322a', 'rgba(74,47,22,.2)'); text(g, jobs.L.includes(c) || jobs.R.includes(c) ? 'gunner' : jobs.carpenter === c ? 'carpenter' : 'sailor', x, y + 20, FONT(10, 700), '#7a5a3a'); });
        const goHome = () => { if (card) return; endVoyage(false, 'You sailed home early.', null, true); }, tch = touchOn(); /* (K11-S: a finger has to tap it twice) */
        button(g, W - 170, H - (tch ? 176 : 168), 130, tch ? 46 : 30, tch && asking('home') ? 'Sure?' : 'Sail home', tch ? twice('home', goHome) : goHome, { size: 12, tip: 'Go back to port now: your loot is sold, but there is no reward for the captain.' });
      }
      function stopIcon(g, k, x, y, r, past) {
        const col = { calm: '#4fa6c4', merchant: '#e0b83a', wreck: '#8a6a4a', storm: '#5a5f78', island: '#5fa548', pirate: '#3a2a22', boss: '#2a1a30', convoy: '#3a6a9a', reef: '#8a7a6a', shrine: '#5a3a7a', legend_drowned: '#123028', legend_kraken: '#2a0f2a' }[k];
        g.globalAlpha = past ? 0.45 : 1;
        g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); g.lineWidth = 2; g.strokeStyle = k === 'pirate' || k === 'boss' || /^legend/.test(k) ? C.red : C.ink; g.stroke();
        g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 2;
        if (k === 'calm') { g.beginPath(); g.moveTo(x - 7, y + 1); g.quadraticCurveTo(x - 3, y - 4, x, y + 1); g.quadraticCurveTo(x + 3, y + 6, x + 7, y + 1); g.stroke(); }
        else if (k === 'merchant') { g.fillStyle = '#fff3c0'; g.beginPath(); g.arc(x, y, r * 0.45, 0, 6.283); g.fill(); g.fillStyle = '#b08a1c'; g.fillRect(x - 1.5, y - r * 0.3, 3, r * 0.6); }
        else if (k === 'wreck') { g.fillStyle = C.ink; g.beginPath(); g.moveTo(x - 8, y + 5); g.lineTo(x + 8, y + 5); g.lineTo(x + 4, y - 1); g.lineTo(x - 6, y + 1); g.closePath(); g.fill(); g.fillRect(x - 1, y - 9, 2, 11); }
        else if (k === 'storm') { g.strokeStyle = '#ffe58a'; g.beginPath(); g.moveTo(x + 2, y - 8); g.lineTo(x - 3, y + 1); g.lineTo(x + 3, y + 1); g.lineTo(x - 2, y + 9); g.stroke(); }
        else if (k === 'island') { g.fillStyle = '#e8d49a'; g.beginPath(); g.ellipse(x, y + 4, 8, 3, 0, 0, 6.283); g.fill(); g.strokeStyle = '#2f6a24'; g.beginPath(); g.moveTo(x, y + 3); g.lineTo(x + 1, y - 6); g.moveTo(x + 1, y - 6); g.lineTo(x - 6, y - 4); g.moveTo(x + 1, y - 6); g.lineTo(x + 7, y - 3); g.stroke(); }
        else if (k === 'pirate') { g.beginPath(); g.moveTo(x - 6, y - 6); g.lineTo(x + 6, y + 6); g.moveTo(x + 6, y - 6); g.lineTo(x - 6, y + 6); g.stroke(); g.beginPath(); g.arc(x, y - 1, 3, 0, 6.283); g.fill(); }
        else if (k === 'convoy') { g.fillStyle = '#fff3c0'; for (const o of [-6, 1]) { g.beginPath(); g.moveTo(x + o - 4, y + 5); g.lineTo(x + o + 6, y + 5); g.lineTo(x + o + 4, y + 8); g.lineTo(x + o - 2, y + 8); g.closePath(); g.fill(); g.fillRect(x + o, y - 6 + (o < 0 ? 2 : 0), 2, 11); } }
        else if (k === 'reef') { g.fillStyle = '#d8cfc0'; g.beginPath(); g.moveTo(x - 9, y + 6); g.lineTo(x - 5, y - 4); g.lineTo(x - 1, y + 6); g.closePath(); g.moveTo(x - 1, y + 6); g.lineTo(x + 4, y - 7); g.lineTo(x + 9, y + 6); g.closePath(); g.fill(); g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(x + 4, y + 4, 2, 0, 6.283); g.fill(); }
        else if (k === 'shrine') { g.fillStyle = '#e8d8ff'; g.fillRect(x - 8, y + 4, 16, 3); g.fillRect(x - 6, y - 5, 3, 9); g.fillRect(x + 3, y - 5, 3, 9); g.fillRect(x - 8, y - 8, 16, 3); g.fillStyle = '#ffe58a'; g.beginPath(); g.arc(x, y, 2.2, 0, 6.283); g.fill(); }
        else if (k === 'legend_drowned') { g.fillStyle = '#7dffc0'; g.beginPath(); g.ellipse(x, y - 2, 9, 8, 0, 0, 6.283); g.fill(); g.fillStyle = '#1d3a30'; g.beginPath(); g.arc(x - 3.5, y - 2, 2.4, 0, 6.283); g.arc(x + 3.5, y - 2, 2.4, 0, 6.283); g.fill(); g.strokeStyle = '#7dffc0'; g.beginPath(); g.moveTo(x - 10, y + 9); g.lineTo(x + 10, y + 9); g.stroke(); }
        else if (k === 'legend_kraken') { g.strokeStyle = '#e8b8d8'; g.lineWidth = 3; for (const o of [-6, 0, 6]) { g.beginPath(); g.moveTo(x + o, y + 9); g.quadraticCurveTo(x + o + 6, y, x + o, y - 9); g.stroke(); } }
        else if (k === 'boss') { g.fillStyle = '#e8e0f0'; g.beginPath(); g.ellipse(x, y - 2, 9, 8, 0, 0, 6.283); g.fill(); g.fillRect(x - 5, y + 3, 10, 6); g.fillStyle = '#2a1a30'; g.beginPath(); g.arc(x - 3.5, y - 2, 2.4, 0, 6.283); g.arc(x + 3.5, y - 2, 2.4, 0, 6.283); g.fill(); }
        g.globalAlpha = 1;
      }
      function drawCard(g) {
        g.fillStyle = 'rgba(20,14,8,.45)'; g.fillRect(0, 0, W, H);
        // every line is wrapped first, so the card is just tall enough and nothing overlaps
        const tl = slim(), w = tl ? W - 28 : 560, lines = [], fs = tl ? 17 : 14, lh = tl ? 23 : 19, bs = card.buttons; /* (K11-S: upright, big buttons one above the other) */
        card.lines.forEach((l, i) => { for (const ln of wrapLines(g, l, w - 56, FONT(fs, 700))) lines.push(ln); if (i < card.lines.length - 1) lines.push(''); });
        const h = 116 + lines.reduce((n, ln) => n + (ln ? lh : 8), 0) + (tl ? bs.length * 64 : 50), x = W / 2 - w / 2, y = Math.max(52, H / 2 - h / 2);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 6, y + 8, w, h);
        g.fillStyle = C.paper; g.fillRect(x, y, w, h); g.strokeStyle = '#7a5228'; g.lineWidth = 3; g.strokeRect(x, y, w, h);
        const k = card.kind === 'after' ? 'pirate' : card.kind === 'boss' && voy && voy.legend ? 'legend_' + voy.legend : card.kind;
        stopIcon(g, k, x + 44, y + 44, 22, false);
        if (card.rival) { g.fillStyle = card.rival.sail; g.fillRect(x + w - 54, y + 22, 26, 18); g.fillStyle = '#3a2410'; g.fillRect(x + w - 56, y + 20, 3, 40); }
        const title = card.kind === 'after' ? 'After the battle' : card.rival ? TB.rivalName(card.rival) : TB.STOPS[card.kind].name + (card.kind === 'boss' ? ': ' + voy.captain : '');
        text(g, fit(g, title, w - 150, SERIF(22)), x + 80, y + 44, SERIF(22), C.ink);
        let ly = y + 92;
        for (const ln of lines) { if (ln) text(g, ln, x + 28, ly, FONT(fs, 700), C.ink); ly += ln ? lh : 8; }
        if (tl) { bs.forEach(([label, fn, can], i) => button(g, x + 20, y + h - 10 - (bs.length - i) * 64, w - 40, 54, label, fn, { off: can ? !can() : false, primary: i === 0, size: 18 })); return; }
        const bw = Math.min(160, (w - 40 - (bs.length - 1) * 10) / bs.length);
        bs.forEach(([label, fn, can], i) => button(g, x + 20 + i * (bw + 10), y + h - 52, bw, 36, label, fn, { off: can ? !can() : false, primary: i === bs.length - 1 && bs.length > 1 ? false : i === 0, size: 13 }));
      }
      // a line cut to fit a width (with an ellipsis)
      function fit(g, s, w, font) { g.font = font; if (g.measureText(s).width <= w) return s; let t2 = s; while (t2.length > 1 && g.measureText(t2 + '…').width > w) t2 = t2.slice(0, -1); return t2 + '…'; }
      function wrapLines(g, s, w, font) { g.font = font; const out = []; let line = ''; for (const wd of String(s).split(' ')) { const t2 = line ? line + ' ' + wd : wd; if (g.measureText(t2).width > w && line) { out.push(line); line = wd; } else line = t2; } if (line) out.push(line); return out; }

      function drawShip(g, s, own) {
        if (s.kind === 'kraken') { drawKraken(g, s); return; }
        g.save();
        // (K4-C) the Drowned Captain: see-through while it is faded, flickering just before
        if (s.legend === 'drowned') g.globalAlpha = s.ghost ? 0.22 : s.warn ? 0.5 + 0.5 * Math.abs(Math.sin(t * 22)) : 1; g.translate(s.x - cam.x, s.y - cam.y); g.rotate(s.a);
        const L = s.length, B = s.beam;
        // wake
        g.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 1; i < 6; i++) { const k = s.v / 60; g.fillRect(-L / 2 - i * 10, -B / 2 + i * 1.5 - 2, 6, 2 * k); g.fillRect(-L / 2 - i * 10, B / 2 - i * 1.5, 6, 2 * k); }
        g.fillStyle = 'rgba(0,0,0,.25)'; hullPath(g, L, B, 4); g.fill();
        g.fillStyle = own ? C.wood2 : s.color; hullPath(g, L, B, 0); g.fill(); g.strokeStyle = own ? C.woodD : '#120a08'; g.lineWidth = 2; g.stroke();
        g.fillStyle = own ? C.wood : '#5a4030'; hullPath(g, L - 8, B - 8, 0); g.fill();
        // cannons along each side
        for (const side of ['L', 'R']) for (const gun of s.guns[side]) { const off = ((3.5 - gun.row) / 3.5) * L * 0.4, sy = side === 'L' ? -B / 2 : B / 2; g.fillStyle = gun.hp > 0 ? '#1a1a20' : '#7a3a2a'; g.fillRect(off - 4, sy - 2.5, 8, 5); }
        // sails: one across the ship for each mast
        const masts = own ? TB.parts(st).filter((p) => p.k === 'sail' || p.k === 'ghostsail').map((p) => p.r) : [2, 5].slice(0, Math.max(1, Math.round(s.sailMax / TB.PARTS.sail.hp)));
        const sk = s.sailMax ? s.sail / s.sailMax : 0;
        for (const r of masts) { const off = ((3.5 - r) / 3.5) * L * 0.4; g.fillStyle = own ? (sk > 0.5 ? C.sail : '#d8cdb4') : s.sailColor; g.globalAlpha = 0.6 + 0.4 * sk; g.beginPath(); g.moveTo(off - 3, -B * 0.85); g.quadraticCurveTo(off + 9 * (s.throttle / 3), 0, off - 3, B * 0.85); g.lineTo(off - 6, B * 0.85); g.quadraticCurveTo(off + 3 * (s.throttle / 3), 0, off - 6, -B * 0.85); g.closePath(); g.fill(); g.globalAlpha = 1; g.fillStyle = '#3a2410'; g.beginPath(); g.arc(off - 4, 0, 2.5, 0, 6.283); g.fill(); }
        g.restore();
      }
      function hullPath(g, L, B, o) { g.beginPath(); g.moveTo(L / 2 + o, o); g.quadraticCurveTo(L * 0.2 + o, -B / 2 + o, -L / 2 + o, -B / 2 + 3 + o); g.lineTo(-L / 2 + o, B / 2 - 3 + o); g.quadraticCurveTo(L * 0.2 + o, B / 2 + o, L / 2 + o, o); g.closePath(); }
      function drawBattle(g) {
        const b = battle;
        if (!b) return;
        if (boarding) { drawBoarding(g, boarding); return; }
        const A = TB.BATTLE.arena, Z = BZOOM;
        g.save(); g.translate(W / 2, H / 2); g.scale(Z, Z); g.translate(-W / 2, -H / 2); // (the battle is seen a little closer)
        drawSea(g, cam.x, cam.y);
        // the edge of the fighting area: shallows and rocks
        g.fillStyle = 'rgba(232,212,154,.25)';
        if (cam.x < 0) g.fillRect(0, 0, -cam.x, H); if (cam.y < 0) g.fillRect(0, 0, W, -cam.y);
        if (cam.x + W > A.w) g.fillRect(A.w - cam.x, 0, W, H); if (cam.y + H > A.h) g.fillRect(0, A.h - cam.y, W, H);
        for (const f of fx) if (f.kind === 'splash') { const k = f.t / f.life; g.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(f.x - cam.x, f.y - cam.y, 4 + k * 14, 0, 6.283); g.stroke(); }
        if (b.rocks) for (const o of b.rocks) drawRock(g, o);
        drawShip(g, b.foe, false); drawShip(g, b.me, true);
        for (const s of b.shots) { g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.arc(s.x - cam.x + 3, s.y - cam.y + 4, 3, 0, 6.283); g.fill(); if (s.fear) { g.fillStyle = 'rgba(120,255,190,.35)'; g.beginPath(); g.arc(s.x - cam.x, s.y - cam.y, 7, 0, 6.283); g.fill(); } g.fillStyle = s.fear ? '#7dffc0' : '#1a1a1a'; g.beginPath(); g.arc(s.x - cam.x, s.y - cam.y, 3.2, 0, 6.283); g.fill(); }
        if (b.arms) for (const arm of b.arms) drawArm(g, arm);
        for (const f of fx) {
          const k = f.t / f.life;
          if (f.kind === 'smoke') { g.fillStyle = 'rgba(235,235,235,' + 0.5 * (1 - k) + ')'; g.beginPath(); g.arc(f.x - cam.x, f.y - cam.y, 5 + k * 16, 0, 6.283); g.fill(); }
          else if (f.kind === 'spray') { g.fillStyle = 'rgba(220,240,255,' + (1 - k) + ')'; g.fillRect(f.x + f.vx * f.t - cam.x, f.y + f.vy * f.t - cam.y, 3, 3); }
          else if (f.kind === 'chip') { g.fillStyle = f.col || '#6b4426'; g.fillRect(f.x + f.vx * f.t - cam.x, f.y + f.vy * f.t - cam.y, 3, 3); }
        }
        // (K4-C) fog or ink: you only see what is close to your ship
        if (b.fogT > 0) { const sx = b.me.x - cam.x, sy = b.me.y - cam.y, r0 = b.sight || 260, k = Math.min(1, b.fogT, 1), gr = g.createRadialGradient(sx, sy, r0 * 0.55, sx, sy, r0 * 1.05), col = b.night ? '6,12,34' : b.foe.kind === 'kraken' ? '8,4,14' : '190,205,200';
          gr.addColorStop(0, 'rgba(' + col + ',0)'); gr.addColorStop(1, 'rgba(' + col + ',' + (0.95 * k) + ')'); g.fillStyle = gr; g.fillRect(-W, -H, W * 3, H * 3); }
        g.restore();
        // the other ship off the screen: an arrow at the edge
        const fx2 = W / 2 + (b.foe.x - cam.x - W / 2) * Z, fy2 = H / 2 + (b.foe.y - cam.y - H / 2) * Z;
        if ((fx2 < 0 || fy2 < 0 || fx2 > W || fy2 > H) && !(b.fogT > 0) && !(b.foe.kind === 'kraken' && !b.foe.up)) { const a = Math.atan2(fy2 - H / 2, fx2 - W / 2), ex = W / 2 + Math.cos(a) * (W / 2 - 30), ey = H / 2 + Math.sin(a) * (H / 2 - 30); g.save(); g.translate(Math.max(24, Math.min(W - 24, ex)), Math.max(60, Math.min(H - 24, ey))); g.rotate(a); g.fillStyle = '#ff6a5a'; g.beginPath(); g.moveTo(14, 0); g.lineTo(-8, -9); g.lineTo(-8, 9); g.closePath(); g.fill(); g.restore(); }
        battleHud(g, b);
      }
      // (K4-C) the kraken: its shadow under the water, or its head when it comes up
      // (K4-D) a rock of the Shattered Reefs: blocky stone with foam round it
      function drawRock(g, o) {
        const x = o.x - cam.x, y = o.y - cam.y, r = o.r, R2 = TB.rng(o.seed);
        g.fillStyle = 'rgba(255,255,255,' + (0.3 + 0.15 * Math.sin(t * 2 + o.seed)) + ')'; g.beginPath(); g.arc(x, y, r + 6, 0, 6.283); g.fill();
        g.fillStyle = '#5a5248'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, rr2 = r * (0.8 + R2() * 0.25); i ? g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2) : g.moveTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } g.closePath(); g.fill();
        g.fillStyle = '#7a7266'; g.fillRect(x - r * 0.45, y - r * 0.5, r * 0.5, r * 0.4); g.fillRect(x + r * 0.05, y - r * 0.15, r * 0.35, r * 0.3);
        g.fillStyle = '#3e3832'; g.fillRect(x - r * 0.2, y + r * 0.25, r * 0.5, r * 0.25);
      }
      function drawKraken(g, k) {
        const x = k.x - cam.x, y = k.y - cam.y;
        if (k.hull <= 0) return;
        if (!k.up) { g.fillStyle = 'rgba(10,4,20,.35)'; g.beginPath(); g.ellipse(x, y, 70 + Math.sin(t) * 6, 46, Math.sin(t * 0.3) * 0.3, 0, 6.283); g.fill(); return; }
        const rise = Math.max(0.1, Math.min(1, (TB.LEGENDS.kraken.head.up - k.upT) * 2));
        g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(x, y + 10, 64 * rise, 26 * rise, 0, 0, 6.283); g.fill(); // (foam)
        g.fillStyle = '#3a1f3a'; g.beginPath(); g.ellipse(x, y, 54 * rise, 40 * rise, 0, 0, 6.283); g.fill();
        g.fillStyle = '#5a2f5a'; g.beginPath(); g.ellipse(x - 8, y - 10, 34 * rise, 20 * rise, -0.3, 0, 6.283); g.fill();
        for (const ex of [-18, 18]) { g.fillStyle = '#f2e14e'; g.beginPath(); g.ellipse(x + ex * rise, y + 6, 8 * rise, 6 * rise, 0, 0, 6.283); g.fill(); g.fillStyle = '#120612'; g.fillRect(x + ex * rise - 1.5, y + 2, 3, 8 * rise); }
        g.strokeStyle = '#7a3f6a'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x - 30 + i * 12, y - 18, 3, 0, 6.283); g.stroke(); }
      }
      function drawArm(g, arm) {
        const x = arm.x - cam.x, y = arm.y - cam.y;
        if (arm.state === 'warn') { const k = Math.max(0, Math.min(1, 1 - arm.t / TB.LEGENDS.kraken.arms.warn)); g.strokeStyle = 'rgba(255,255,255,' + (0.3 + 0.5 * k) + ')'; g.lineWidth = 2; for (const r of [TB.LEGENDS.kraken.arms.slam * (0.4 + 0.6 * k), TB.LEGENDS.kraken.arms.slam * 0.5 * k]) { g.beginPath(); g.arc(x, y, r, 0, 6.283); g.stroke(); } g.fillStyle = 'rgba(40,10,40,' + 0.35 * k + ')'; g.beginPath(); g.arc(x, y, TB.LEGENDS.kraken.arms.slam * 0.6, 0, 6.283); g.fill(); return; }
        // a tentacle standing out of the water, swaying, suckers up its side
        const sway = Math.sin(t * 3 + arm.x) * 8;
        g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.ellipse(x, y + 4, 22, 9, 0, 0, 6.283); g.fill();
        g.strokeStyle = '#4a1f4a'; g.lineCap = 'round'; g.lineWidth = 16; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + sway, y - 30, x + sway * 1.6, y - 54); g.stroke();
        g.strokeStyle = '#6a2f6a'; g.lineWidth = 10; g.beginPath(); g.moveTo(x - 2, y - 2); g.quadraticCurveTo(x + sway - 2, y - 30, x + sway * 1.6 - 2, y - 52); g.stroke();
        g.fillStyle = '#e8b8d8'; for (let i = 1; i < 5; i++) { const u = i / 5; g.beginPath(); g.arc(x + sway * 1.6 * u * u + 5, y - 54 * u, 2.2, 0, 6.283); g.fill(); }
        g.lineCap = 'butt';
        bar(g, x - 16, y + 12, 32, 4, arm.hp / arm.max, '#ff6a5a');
      }
      function battleHud(g, b) {
        const me = b.me, foe = b.foe;
        panel(g, 12, 10, 250, 64);
        text(g, 'Your ship', 24, 26, FONT(13, 900), C.text);
        bar(g, 24, 38, 226, 9, me.hull / me.hullMax, me.hull > me.hullMax * 0.35 ? '#7fd15a' : '#ff6a5a'); text(g, 'Hull ' + Math.ceil(me.hull), 250, 26, FONT(11, 800), C.dim, 'right');
        bar(g, 24, 54, 226, 6, me.sailMax ? me.sail / me.sailMax : 0, '#f4ecd8'); text(g, 'Sails', 24, 66, FONT(10, 800), C.dim);
        panel(g, W - 262, 10, 250, 64);
        text(g, fit(g, foe.name, 150, FONT(13, 900)), W - 250, 26, FONT(13, 900), '#ffb4a8');
        bar(g, W - 250, 38, 226, 9, foe.hull / foe.hullMax, '#ff6a5a'); text(g, foe.mode === 'flee' ? 'Running!' : foe.kind === 'kraken' ? (foe.up ? 'HEAD UP!' : 'Under water') : foe.ghost ? 'Faded!' :'Hull ' + Math.ceil(foe.hull), W - 24, 26, FONT(11, 800), foe.kind === 'kraken' && foe.up ? C.gold : C.dim, 'right');
        if (me.fearT > 0) text(g, 'Your gunners are frightened: slow reloads', W / 2, 118, FONT(13, 900), '#7dffc0', 'center');
        if (me.grabT > 0) text(g, 'A tentacle has the ship: half speed!', W / 2, me.fearT > 0 ? 138 : 118, FONT(13, 900), '#ffb4a8', 'center');
        bar(g, W - 250, 54, 226, 6, foe.sailMax ? foe.sail / foe.sailMax : 0, '#c9b8a0');
        // wind (top middle)
        panel(g, W / 2 - 46, 10, 92, 54);
        g.save(); g.translate(W / 2, 37); g.rotate(b.wind); g.fillStyle = '#bfe6f2'; g.beginPath(); g.moveTo(18, 0); g.lineTo(-10, -9); g.lineTo(-4, 0); g.lineTo(-10, 9); g.closePath(); g.fill(); g.restore();
        text(g, 'WIND', W / 2 - 38, 20, FONT(9, 900), C.dim);
        const wk = TB.windK(b, me); text(g, wk > 1 ? 'fast' : wk > 0.7 ? 'side' : 'slow', W / 2 + 38, 56, FONT(9, 900), wk > 1 ? '#bff0a0' : wk > 0.7 ? C.dim : '#ffb4a8', 'right');
        // fire sides and sails (bottom)
        const gun = (x, side, key) => { const ws = me.guns[side].filter((q) => q.hp > 0).length, rt = TB.reloadTime(me, side), k = ws ? 1 - Math.max(0, me.reload[side]) / rt : 0; panel(g, x, H - 64, 170, 52); text(g, key + '  ' + (side === 'L' ? 'Fire left' : 'Fire right'), x + 12, H - 48, FONT(13, 900), ws ? C.text : '#8f7d68'); bar(g, x + 12, H - 34, 146, 8, k, k >= 1 ? '#ffd166' : '#c9a06a'); text(g, ws + ' cannon' + (ws === 1 ? '' : 's'), x + 158, H - 48, FONT(10, 800), C.dim, 'right'); };
        gun(12, 'L', kl('fireL', true)); gun(W - 182, 'R', kl('fireR', true));
        panel(g, W / 2 - 110, H - 64, 220, 52);
        text(g, 'SAILS  ' + kl('up', true) + ' / ' + kl('down', true), W / 2 - 98, H - 48, FONT(11, 900), C.dim);
        for (let i = 0; i < 3; i++) { g.fillStyle = i < me.throttle ? C.sail : 'rgba(255,255,255,.15)'; g.fillRect(W / 2 - 98 + i * 30, H - 34, 24, 12); }
        text(g, ['Stopped', 'Slow', 'Half', 'Full'][me.throttle], W / 2 + 98, H - 30, FONT(12, 900), C.text, 'right');
        // a tiny map
        const A = TB.BATTLE.arena, mw = 130, mh = 86, mx = W - 12 - mw, my = H - 64 - 10 - mh, sc = mw / A.w;
        g.fillStyle = 'rgba(10,40,55,.8)'; g.fillRect(mx, my, mw, mh); g.strokeStyle = '#7a5228'; g.lineWidth = 2; g.strokeRect(mx, my, mw, mh);
        g.fillStyle = '#ffd166'; g.fillRect(mx + me.x * sc - 2, my + me.y * sc - 2, 4, 4); if (b.rocks) { g.fillStyle = '#8a8070'; for (const o of b.rocks) g.fillRect(mx + o.x * sc - 1.5, my + o.y * sc - 1.5, 3, 3); }
        if (!foe.ghost && !(b.fogT > 0 && Math.hypot(foe.x - me.x, foe.y - me.y) > (b.sight || 260))) { g.fillStyle = '#ff6a5a'; g.fillRect(mx + foe.x * sc - 2, my + foe.y * sc - 2, 4, 4); } // (K4-C: fog and a faded ghost hide it)
        if (!b.over && TB.canBoard(b)) { const pulse = 0.6 + 0.4 * Math.sin(t * 8); panel(g, W / 2 - 120, H - 124, 240, 40); g.globalAlpha = pulse; text(g, kl('board', true) + '  \u2192  BOARD THEM!', W / 2, H - 104, FONT(17, 900), C.gold, 'center'); g.globalAlpha = 1; }
        if (b.t < 6 && !b.over) { const s = kf('Steer {left} / {right} · sails {up} / {down} · fire {fireL} (left) and {fireR} (right) when the enemy is beside you'), i = s.indexOf(' · fire'); if (W < 900 && i > 0) { text(g, s.slice(0, i), W / 2, 94, FONT(13, 800), '#ffffff', 'center'); text(g, s.slice(i + 3), W / 2, 112, FONT(13, 800), '#ffffff', 'center'); } else text(g, s, W / 2, 94, FONT(13, 800), '#ffffff', 'center'); } // (K11-P: narrow: two lines);
        if (b.over) {
          const o = b.over, s2 = o.win ? (o.surrender ? 'THEY SURRENDER!' : b.foe.kind === 'kraken' ? 'THE KRAKEN SINKS!' : 'ENEMY SUNK!') : o.sunk ? 'YOUR SHIP IS SINKING' : o.escaped ? 'YOU GOT AWAY' : o.gotAway ? 'THEY GOT AWAY' : 'THEY BREAK OFF';
          panel(g, W / 2 - 200, 96, 400, 92);
          text(g, s2, W / 2, 128, SERIF(28), o.win ? C.gold : '#ffb4a8', 'center');
          if (battleEnd > 1.6) { text(g, kf('[[click:Click|Press {click}]] or {next} to go on'), W / 2, 166, FONT(13, 800), C.dim, 'center'); hits.push({ x: 0, y: 0, w: W, h: H, fn: finishBattle, primary: true }); }
        }
      }

      // a pirate (or one of yours) seen from above: shadow, body, head, a hat or bandana, and a cutlass
      function person(g, u) {
        const x = u.x, y = u.y, big = u.kind === 'captain' || u.kind === 'boss' ? 1.25 : 1, body = u.team === 'me' ? (u.kind === 'captain' ? '#2f4f8f' : '#4a7ab8') : u.kind === 'drowned' || (u.kind === 'boss' && battle && battle.foe.legend === 'drowned') ? '#4f6a5e' : (u.kind === 'boss' ? '#3a1414' : '#7a2a24');
        g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x + 2, y + 4, 10 * big, 6 * big, 0, 0, 6.283); g.fill();
        g.globalAlpha = u.alive ? 1 : 0.35; g.fillStyle = u.hit > 0 ? '#ffffff' : body; g.beginPath(); g.ellipse(x, y, 9 * big, 7 * big, 0, 0, 6.283); g.fill();
        g.fillStyle = u.ref ? ['#e8b48a', '#c98b5e', '#8a5a3a', '#f0c8a0'][u.ref.id % 4] : u.team === 'me' ? '#e8b48a' : '#c98b5e'; g.beginPath(); g.arc(x, y - 2, 5 * big, 0, 6.283); g.fill();
        if (u.kind === 'captain' || u.kind === 'boss') { g.fillStyle = '#1a1a1a'; g.beginPath(); g.ellipse(x, y - 4, 8 * big, 3.5, 0, 0, 6.283); g.fill(); g.fillStyle = u.kind === 'captain' ? C.gold : '#d8d8d8'; g.fillRect(x - 3, y - 6, 6, 2); }
        else if (u.team === 'foe') { g.fillStyle = '#c0392b'; g.fillRect(x - 5, y - 6, 10, 3); }
        if (u.alive) { g.strokeStyle = '#d8d8e0'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + u.face * 7, y); g.lineTo(x + u.face * (u.cd > u.cdMax * 0.7 ? 18 : 14), y - (u.cd > u.cdMax * 0.7 ? 2 : 8)); g.stroke(); }
        g.globalAlpha = 1;
        if (u.alive) { bar(g, x - 12, y - 18 * big, 24, 3, u.hp / u.max, u.team === 'me' ? '#7fd15a' : '#ff6a5a'); if (u.kind === 'captain') text(g, 'YOU', x, y - 26, FONT(10, 900), '#ffffff', 'center'); }
      }
      function drawBoarding(g, bd) {
        const D = TB.BOARD.deck, Z = 1.4, ox = (W - D.w * Z) / 2, oy = 96;
        drawSea(g, t * 10, 0);
        g.save(); g.translate(ox, oy); g.scale(Z, Z); // (the deck, drawn a little larger)
        // their deck: planks, rails, a mast, a hatch
        g.fillStyle = 'rgba(0,0,0,.3)'; rr(g, -10, -6, D.w + 28, D.h + 24, 40); g.fill();
        g.fillStyle = '#5a4030'; rr(g, -16, -14, D.w + 32, D.h + 28, 40); g.fill();
        g.fillStyle = '#8a6a4a'; g.fillRect(0, 0, D.w, D.h);
        for (let y2 = 0; y2 < D.h; y2 += 20) { g.fillStyle = (y2 / 20) % 2 ? '#856446' : '#8f6e4e'; g.fillRect(0, y2, D.w, 19); }
        g.fillStyle = 'rgba(60,40,20,.5)'; for (let x2 = 40; x2 < D.w; x2 += 90) g.fillRect(x2, 0, 2, D.h);
        g.fillStyle = '#4a3020'; g.beginPath(); g.arc(D.w * 0.55, D.h / 2, 14, 0, 6.283); g.fill(); g.fillStyle = '#6b4a2a'; g.fillRect(D.w * 0.3 - 22, D.h / 2 - 16, 44, 32); g.strokeStyle = '#3a2412'; g.lineWidth = 2; g.strokeRect(D.w * 0.3 - 22, D.h / 2 - 16, 44, 32);
        g.fillStyle = '#3a2412'; for (let x2 = 30; x2 < D.w; x2 += 60) { g.fillRect(x2, -10, 8, 6); g.fillRect(x2, D.h + 4, 8, 6); } // (the rail posts)
        for (const u of bd.units) if (!u.alive) person(g, u);
        for (const u of bd.units.filter((q) => q.alive).sort((a, c) => a.y - c.y)) person(g, u);
        for (const f2 of fx) if (f2.kind === 'spark') { const k = f2.t / f2.life; g.fillStyle = 'rgba(255,230,150,' + (1 - k) + ')'; g.beginPath(); g.arc(f2.x, f2.y - 4, 3 + k * 8, 0, 6.283); g.fill(); }
        g.restore();
        const mine = bd.units.filter((u) => u.alive && u.team === 'me').length, theirs = bd.units.filter((u) => u.alive && u.team === 'foe').length;
        panel(g, 12, 10, 300, 52); text(g, 'BOARDING ' + battle.foe.name, 24, 26, FONT(13, 900), C.gold); text(g, 'Your side ' + mine + '  \u00B7  theirs ' + theirs, 24, 46, FONT(12, 800), C.text);
        panel(g, W - 252, 10, 240, 52); text(g, 'Time', W - 240, 26, FONT(11, 900), C.dim); bar(g, W - 240, 38, 216, 8, 1 - bd.t / TB.BOARD.timeLimit, '#ffd166');
        if (bd.t < 5 && !bd.over) text(g, kf('{up+left+down+right} move your captain \u00B7 [[click:click|{click}]] or {next} to swing \u00B7 beat every pirate on deck'), W / 2, H - 30, FONT(14, 800), '#ffffff', 'center');
        if (bd.over) { panel(g, W / 2 - 200, 60, 400, 70); text(g, bd.over.win ? 'THE SHIP IS YOURS!' : bd.over.timeUp ? 'TOO LONG! BACK TO OUR SHIP' : 'DRIVEN BACK!', W / 2, 95, SERIF(26), bd.over.win ? C.gold : '#ffb4a8', 'center'); }
      }
      function drawResult(g) {
        const r = result;
        g.fillStyle = '#123c52'; g.fillRect(0, 0, W, H); drawSea(g, t * 6, 0);
        const tl = slim(), hw = tl ? W / 2 - 12 : 280, rx = tl ? hw - 24 : 220; g.save(); /* (K11-S: upright it sits in the middle; the button is moved the same way below) */
        const oy = tl ? Math.round((H - 420) / 2) - 60 : 0; g.translate(0, oy);
        panel(g, W / 2 - hw, 70, hw * 2, tl ? 420 : 380);
        text(g, r.won ? 'Voyage ' + r.n + ' won!' : r.home ? 'Home again' : 'Shipwrecked', W / 2, 112, SERIF(34), r.won ? C.gold : r.home ? C.text : '#ffb4a8', 'center');
        wrapCenter(g, r.why, W / 2, 152, tl ? W - 70 : 480, C.text);
        const o = r.out, rows = [['Days at sea', String(r.days)]];
        if (r.won) rows.push(['Loot sold at home', '+' + o.gold + ' gold'], ['Reward for the captain', '+' + o.bonus + ' gold']);
        else if (r.home) rows.push(['Loot sold at home', '+' + o.gold + ' gold']);
        else rows.push(['Loot lost', r.lootLost + ' crates'], ['Towed home', 'hull at ' + Math.round(TB.WRECKED.hullLeft * 100) + '%']);
        rows.push(['Wages paid', '-' + o.wages + ' gold'], ['Gold now', String(st.gold)]);
        rows.forEach(([k, v], i) => { text(g, k, W / 2 - rx, 200 + i * 28, FONT(tl ? 16 : 14, 700), C.dim); text(g, v, W / 2 + rx, 200 + i * 28, FONT(15, 900), C.text, 'right'); });
        const best = st.crew.slice().sort((a, b) => Math.max(b.gun, b.sail, b.carp) - Math.max(a.gun, a.sail, a.carp))[0];
        if (best) text(g, best.name + ' is now ' + TB.skillWord(Math.max(best.gun, best.sail, best.carp)).toLowerCase() + ' at ' + (best.gun >= best.sail && best.gun >= best.carp ? 'the guns' : best.sail >= best.carp ? 'sailing' : 'carpentry') + '.', W / 2, 200 + rows.length * 28 + 10, FONT(13, 700), '#bff0a0', 'center');
        if (r.gone && r.gone.length) text(g, r.gone.join(' and ') + (r.gone.length === 1 ? ' has' : ' have') + ' had enough and left the ship.', W / 2, 200 + rows.length * 28 + 50, FONT(13, 800), '#ffb4a8', 'center');
        if (r.won) text(g, 'The ' + seaName(r.n + 1) + ' are open.' + (r.unlock ? ' New part: ' + TB.PARTS[r.unlock].name + '!' : ''), W / 2, 200 + rows.length * 28 + 30, FONT(14, 800), C.gold, 'center');
        g.restore();
        button(g, W / 2 - (tl ? 160 : 110), oy + (tl ? 410 : 398), tl ? 320 : 220, tl ? 62 : 44, 'Back to port', () => { screen = 'port'; tab = 'ship'; result = null; save(); }, { primary: true, size: tl ? 20 : 16 });
      }
      function wrapCenter(g, s, cx, y, w, col) { g.font = FONT(14, 700); const words = String(s || '').split(' '); let line = '', yy = y; for (const wd of words) { const t2 = line ? line + ' ' + wd : wd; if (g.measureText(t2).width > w) { text(g, line, cx, yy, FONT(14, 700), col, 'center'); yy += 18; line = wd; } else line = t2; } if (line) text(g, line, cx, yy, FONT(14, 700), col, 'center'); }

      /* ================= host hooks ================= */
      const inMatch = () => screen !== 'port' && screen !== 'menu' && !((screen === 'chart' || screen === 'result') && touchOn()); /* (K11-S: on a phone the chart needs no sea controls, so it gets the whole screen) */ // (K11-Q: the menu is drawn tall upright too, see tallNow)
      function back() {
        if (screen === 'io') { toMenu(); return; }
        if (screen === 'battle' && battle) { if (battle.over) { finishBattle('plunder'); return; } battle = null; boarding = null; screen = 'chart'; pendingCard(); return; } // (leaving mid-fight: the fight is still waiting on the chart)
        if (screen === 'chart' && voy) { card = null; endVoyage(false, 'You sailed home early.', null, true); return; }
        if (screen === 'result') { screen = 'port'; result = null; }
      }
      TB.debug = { get io() { return io; }, startIo, openVoyages, toMenu, get menuSel() { return menuSel; }, st, get voy() { return voy; }, get screen() { return screen; }, set screen(v) { screen = v; }, get battle() { return battle; }, get card() { return card; }, get hold() { return hold; }, set tab(v) { tab = v; }, get tab() { return tab; },
        setSail, goStop: (s) => goStop(s), startBattle, finishBattle, get boarding() { return boarding; }, set forceRival(v) { forceRival = v; }, get hits() { return hits; }, get pick() { return pick; }, set pick(v) { pick = v; }, cellAt, DECK };
      function devTools() {
        if (screen === 'io') return io.dev();
        const out = [{ label: '+500 gold', fn: () => { st.gold += 500; save(); return '+500 gold'; } }, { label: 'Full repair and food', fn: () => { st.hull = TB.stats(st).hullMax; st.food += 30; save(); return 'Repaired, +30 food'; } }];
        if (battle && !battle.over) out.push({ label: 'Win this battle', info: 'they surrender', fn: () => { battle.over = { win: true, surrender: true }; return 'They surrender!'; } });
        if (voy && !battle) out.push({ label: 'Sail to the boss', fn: () => { const boss = voy.stops.find((s) => s.kind === 'boss'); const pre = voy.stops.find((s) => s.next.includes(boss.id)); voy.at = pre.id; card = null; save(); return 'Next stop: the boss'; } });
        if (voy && !battle) out.push({ label: 'This sea\u2019s captain: the Drowned Captain', fn: () => { voy.legend = 'drowned'; voy.captain = TB.LEGENDS.drowned.name; save(); return 'The Drowned Captain waits at the end'; } }, { label: 'This sea\u2019s captain: the Kraken', fn: () => { voy.legend = 'kraken'; voy.captain = TB.LEGENDS.kraken.name; save(); return 'The Kraken waits at the end'; } });
        if (voy && !battle) out.push({ label: 'Next pirate is a rival', fn: () => { forceRival = true; return 'The next pirate stop will be a rival captain'; } });
        if (battle && !battle.over && !boarding) out.push({ label: 'Let me board now', info: 'they come alongside, battered', fn: () => { const f2 = battle.foe; f2.hull = Math.min(f2.hull, f2.hullMax * 0.4); f2.x = battle.me.x + Math.cos(battle.me.a + Math.PI / 2) * 60; f2.y = battle.me.y + Math.sin(battle.me.a + Math.PI / 2) * 60; battle.boardCool = 0; return kf('Press {board}'); } });
        out.push({ label: 'Give a random relic', fn: () => { const k = TB.RELIC_LIST.filter((x) => !TB.hasRelic(st, x))[0]; if (!k) return 'You have them all'; const r2 = TB.takeRelic(st, k); save(); return r2.ok ? 'Got the ' + TB.RELICS[k].name : r2.reason; } });
        if (voy && !battle) out.push({ label: 'Next stops: convoy, reef, shrine', fn: () => { const nx = TB.nextStops(voy).filter((x) => x.kind !== 'boss'); ['convoy', 'reef', 'shrine'].forEach((k, i) => { if (nx[i]) nx[i].kind = k; }); save(); return 'The next stops changed'; } });
        out.push({ label: 'Open the next voyage', fn: () => { st.unlocked++; save(); return 'Voyage ' + st.unlocked + ' is open'; } });
        return out;
      }
      // (K5-M) outside a fight the d-pad jumps between the buttons, and the deck squares while you build
      function padSpots() {
        if (screen === 'io') return io.spots();
        if (screen === 'menu') return hits.filter((h) => !h.card);
        if (screen === 'battle') return null;
        if (screen !== 'port' || tab !== 'ship') return hits;
        const deck = [];
        st.grid.forEach((row, r) => row.forEach((_, c) => { const x = DECK.x + c * DECK.s, y = DECK.y + r * DECK.s; if (TB.DECK[r][c] !== '.') deck.push({ x: x + 4, y: y + 4, w: DECK.s - 8, h: DECK.s - 8 }); }));
        return deck.concat(hits);
      }
      const padItems = (b) => (screen === 'io' && io ? io.padItems(b) : null);
      const touchIdle = () => { // (K11-I: phone buttons that can't do anything now fade out)
        const bat = screen === 'battle' && battle && !boarding && !battle.over, sea = screen === 'io' && io && !io.over, out = [];
        if (!bat && !sea) out.push('fireL', 'fireR'); if (!sea) out.push('dash'); if (!(bat && TB.canBoard(battle))) out.push('board');
        if (bat || (boarding && boarding.over) || (screen === 'chart' && !hits.some(h => h.primary && !h.off))) out.push('next');
        if (!bat && !sea && !boarding) out.push('left', 'right', 'up', 'down');
        const offer = offerNow(); ['pick1', 'pick2', 'pick3'].forEach((k, i) => { if (!offer || !offer.items[i]) out.push(k); });
        return out;
      };
      const offerNow = () => { try { return screen === 'io' && io && io.padItems ? io.padItems(8) : null; } catch (e) { return null; } };
      const touchNames = () => {
        const o = offerNow(), r = { next: boarding ? 'Swing' : screen === 'io' ? (io.over ? 'Sail again' : 'Fire both') : 'Continue' };
        // On the chart Next takes the first offer, which can sell cargo or start a fight.
        if (screen === 'chart' && card && card.buttons.length) {
          const action = card.buttons[0][0];
          r.next = action.length <= 13 ? action : card.buttons.length > 1 ? 'Choice 1' : 'Continue';
        }
        if (o) o.items.forEach((it, i) => { r['pick' + (i + 1)] = it[1]; });
        return r;
      };
      // (K11-P) upright on a phone, a sea battle and Open Sea are drawn taller (same width, more sea); the other screens keep their shape
      const tallNow = () => (screen === 'menu' ? Math.max(420, Math.round(760 / Math.max(1, (+globalThis.innerHeight - 150) / +globalThis.innerWidth || 1.78))) : screen === 'battle' && boarding ? 960 : screen === 'io' || screen === 'battle' ? 640 : slimW(screen === 'chart' ? CHART_H : screen === 'port' ? PORT_H : 700, 500)); // (their readouts fit 640 wide: half as big again; the boarding deck is 840 wide)
      function onResize() { if (ctx.width > 0 && ctx.height > 0) { W = ctx.width; H = ctx.height; placeDeck(); } } // (a host without a size keeps 960 x 540)
      return { dev: devTools, update, render, inMatch, back, padSpots, padItems, touchIdle, touchNames, tallNow, onResize, onPause() {}, destroy() { if (io && !io.over) io.finish(); save(); ctx.audio.music.stop(); W = 960; H = 540; } };
    },
  });
})();
