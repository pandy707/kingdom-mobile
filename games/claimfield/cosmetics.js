/* Claimfield - Gems and cosmetics (K5-A). Every finished match, in every mode, pays Gems. Gems buy looks for your
   surveyor's hat, your keep's flag, your rope and your land. A look changes nothing but how things are drawn: it
   never makes you faster, richer or harder to see. Only you wear them (bots keep the plain look).
   Rules only, no DOM. Loaded after campaign.js. All numbers PROVISIONAL. */
(function (root) {
  'use strict';
  const CF = root.CF;

  /* ---------- Gems: what a finished match pays ---------- */
  CF.GEMS = {
    name: 'Gems',
    minTime: 60,                       // a match that ends sooner than this (seconds) pays nothing
    place: { first: 40, second: 25, middle: 16, last: 10 }, // a Battle or a campaign battle, by where you finish
    level: { easy: 0.75, normal: 1, hard: 1.25, impossible: 1.5 }, // harder bots pay more
    survival: { perWave: 4, max: 80 }, // Survival: for each wave you beat, up to max
    raid: { held: 30, lost: 10 },      // a campaign raid on your land
  };
  // r: { mode: 'battle' | 'campaign' | 'survival' | 'raid', rank, players, difficulty, waves, held, time }
  CF.gemsFor = function (r) {
    const G = CF.GEMS;
    if (!r || !(r.time >= G.minTime)) return 0;
    const k = G.level[r.difficulty] || 1;
    let base = 0;
    if (r.mode === 'survival') base = Math.min(G.survival.max, Math.max(0, Math.floor(r.waves || 0)) * G.survival.perWave);
    else if (r.mode === 'raid') base = r.held ? G.raid.held : G.raid.lost;
    else {
      const rank = Math.max(1, Math.floor(r.rank || 99)), n = Math.max(2, Math.floor(r.players || 2));
      base = rank === 1 ? G.place.first : rank >= n ? G.place.last : rank === 2 ? G.place.second : G.place.middle;
    }
    return Math.max(0, Math.round(base * k));
  };

  /* ---------- the looks ---------- */
  // (the same five rarities as the hub's Shop, cheapest first)
  CF.RARITY = {
    common: { name: 'Common', color: '#8d9aa6', price: 30 },
    rare: { name: 'Rare', color: '#3d8bfd', price: 70 },
    epic: { name: 'Epic', color: '#a45cf0', price: 120 },
    legendary: { name: 'Legendary', color: '#f0a020', price: 200 },
    mythic: { name: 'Mythic', color: '#ff4d6d', price: 320 },
  };
  CF.COS_SLOTS = [
    { id: 'hat', name: 'Hats', what: 'What your ropeman wears.' },
    { id: 'flag', name: 'Flags', what: 'The flag on your keep.' },
    { id: 'rope', name: 'Ropes', what: 'The rope you pull behind you.' },
    { id: 'land', name: 'Land', what: 'A pattern on the land you own. It is still your colour.' },
  ];
  // style: what the drawing code is told. free: the plain look everyone starts with (one per slot).
  const item = (slot, style, name, rarity, info) => ({ id: slot + '-' + style, slot, style, name, rarity: rarity || null, free: !rarity, price: rarity ? CF.RARITY[rarity].price : 0, info });
  CF.COSMETICS = [
    item('hat', 'straw', 'Straw Hat', null, 'The hat every ropeman starts with.'),
    item('hat', 'cap', 'Feather Cap', 'common', 'A soft cap with a feather.'),
    item('hat', 'helm', 'Iron Helm', 'common', 'Plain, round and dented.'),
    item('hat', 'wizard', 'Wizard Hat', 'rare', 'Tall, pointed and a bit crooked.'),
    item('hat', 'top', 'Top Hat', 'rare', 'For surveying in style.'),
    item('hat', 'horns', 'Horned Helm', 'epic', 'Two big horns. Very loud.'),
    item('hat', 'crown', 'Gold Crown', 'legendary', 'It is good to be the lord.'),
    item('hat', 'halo', 'Halo', 'mythic', 'A ring of light that floats and glows.'),

    item('flag', 'pennant', 'Pennant', null, 'The flag every keep starts with.'),
    item('flag', 'square', 'Square Banner', 'common', 'A plain square of cloth.'),
    item('flag', 'swallow', 'Swallowtail', 'common', 'Two tails that flap.'),
    item('flag', 'stripes', 'Striped Banner', 'rare', 'Your colour and white, in stripes.'),
    item('flag', 'star', 'Star Banner', 'epic', 'A gold star on your colour.'),
    item('flag', 'royal', 'Royal Standard', 'legendary', 'Long, gold-trimmed and tasselled.'),
    item('flag', 'flame', 'Flame Banner', 'mythic', 'It burns and never burns up.'),

    item('rope', 'hemp', 'Hemp Rope', null, 'The rope every ropeman starts with.'),
    item('rope', 'chain', 'Chain', 'common', 'Grey links instead of rope.'),
    item('rope', 'ribbon', 'Ribbon', 'rare', 'A wide ribbon in your colour.'),
    item('rope', 'gold', 'Gold Braid', 'epic', 'Thick gold thread.'),
    item('rope', 'spark', 'Sparkle Line', 'legendary', 'It twinkles as it goes.'),
    item('rope', 'rainbow', 'Rainbow', 'mythic', 'Every colour, moving along it.'),

    item('land', 'plain', 'Plain', null, 'Your colour and nothing else.'),
    item('land', 'stripes', 'Stripes', 'common', 'Slanted stripes.'),
    item('land', 'dots', 'Dots', 'common', 'Rows of dots.'),
    item('land', 'checks', 'Checks', 'rare', 'A chequerboard.'),
    item('land', 'waves', 'Waves', 'epic', 'Rolling lines.'),
    item('land', 'scales', 'Scales', 'legendary', 'Like a dragon’s back.'),
    item('land', 'stars', 'Starfield', 'mythic', 'Little lights scattered all over.'),
  ];
  const BY_ID = {}; for (const it of CF.COSMETICS) BY_ID[it.id] = it;
  CF.cosItem = (id) => BY_ID[id] || null;
  CF.cosDefault = (slot) => CF.COSMETICS.find((it) => it.slot === slot && it.free) || null;
  CF.cosOfSlot = (slot) => CF.COSMETICS.filter((it) => it.slot === slot);

  /* ---------- your Gems and your wardrobe: { gems, owned: [ids], on: { hat, flag, rope, land } } ---------- */
  CF.cosNew = function () {
    const on = {}; for (const s of CF.COS_SLOTS) on[s.id] = CF.cosDefault(s.id).id;
    return { gems: 0, owned: [], on };
  };
  // a saved state made safe: a whole number of Gems, never negative; only real, bought items; only owned items worn
  CF.cosClean = function (raw) {
    const st = CF.cosNew();
    if (!raw || typeof raw !== 'object') return st;
    const g = Number(raw.gems);
    st.gems = Number.isFinite(g) && g > 0 ? Math.min(1e9, Math.floor(g)) : 0;
    if (Array.isArray(raw.owned)) for (const id of raw.owned) { const it = BY_ID[id]; if (it && !it.free && !st.owned.includes(id)) st.owned.push(id); }
    if (raw.on && typeof raw.on === 'object') for (const s of CF.COS_SLOTS) { const it = BY_ID[raw.on[s.id]]; if (it && it.slot === s.id && CF.cosOwns(st, it.id)) st.on[s.id] = it.id; }
    return st;
  };
  CF.cosOwns = (st, id) => { const it = BY_ID[id]; return !!it && (it.free || st.owned.includes(id)); };
  CF.cosWearing = (st, id) => { const it = BY_ID[id]; return !!it && st.on[it.slot] === id; };
  CF.cosBuy = function (st, id) {
    const it = BY_ID[id];
    if (!it) return { ok: false, reason: 'There is no such look.' };
    if (CF.cosOwns(st, id)) return { ok: false, reason: 'You already have it.' };
    if (st.gems < it.price) return { ok: false, reason: 'Not enough ' + CF.GEMS.name + ': ' + (it.price - st.gems) + ' more needed.' };
    st.gems -= it.price;
    st.owned.push(id);
    return { ok: true, item: it };
  };
  CF.cosWear = function (st, id) {
    const it = BY_ID[id];
    if (!it || !CF.cosOwns(st, id)) return false;
    st.on[it.slot] = id;
    return true;
  };
  // pay for a finished match; returns how many Gems it paid
  CF.cosPay = function (st, result) {
    const n = CF.gemsFor(result);
    st.gems = Math.min(1e9, st.gems + n);
    return n;
  };
  // what the drawing code needs: { hat: 'straw', flag: 'pennant', rope: 'hemp', land: 'plain' }. try: an item to show
  // instead of the one worn in its slot (the shop's preview: it need not be owned).
  CF.cosLook = function (st, tryId) {
    const out = {};
    for (const s of CF.COS_SLOTS) out[s.id] = (BY_ID[st.on[s.id]] || CF.cosDefault(s.id)).style;
    const t = BY_ID[tryId]; if (t) out[t.slot] = t.style;
    return out;
  };
  CF.cosCount = (st) => ({ owned: st.owned.length, total: CF.COSMETICS.filter((it) => !it.free).length, cost: CF.COSMETICS.reduce((n, it) => n + it.price, 0) });

  /* ---------- land patterns ----------
     How much lighter or darker one pixel of your land is drawn (1 = as it was). x, y: pixels on the map. It only ever
     nudges the brightness a little (never under 0.88 or over 1.1), so your land is always clearly your colour. */
  CF.LAND_SHADE = { lo: 0.88, hi: 1.1 };
  // a sine read from a table: this runs once for every pixel of your land, and Math.sin was 3x too slow for that
  const SIN = []; for (let i = 0; i < 1024; i++) SIN.push(Math.sin((i / 1024) * Math.PI * 2));
  const sinT = (a) => SIN[((a * 162.97466) | 0) & 1023]; // 162.97466 = 1024 / (2 * PI)
  CF.landShade = function (style, x, y) {
    switch (style) {
      case 'stripes': return ((x + y) >> 3) & 1 ? 0.93 : 1.03;
      case 'dots': { const dx = (x % 14) - 7, dy = (y % 14) - 7; return dx * dx + dy * dy < 9 ? 0.9 : 1; }
      case 'checks': return ((x >> 4) + (y >> 4)) & 1 ? 0.93 : 1.03;
      case 'waves': return 1 + 0.085 * sinT((y + sinT(x / 22) * 9) / 5);
      case 'scales': { const row = Math.floor(y / 12), cx = ((x + (row & 1 ? 9 : 0)) % 18) - 9, cy = (y % 12) - 12, d = Math.sqrt(cx * cx + cy * cy); return d > 9.5 && d < 11.5 ? 0.89 : d < 9.5 ? 1.03 : 1; }
      case 'stars': { const gx = Math.floor(x / 9), gy = Math.floor(y / 9), h = ((gx * 73856093) ^ (gy * 19349663)) >>> 0; const in3 = x % 9 > 2 && x % 9 < 6 && y % 9 > 2 && y % 9 < 6; return in3 && h % 3 === 0 ? 1.1 : in3 && h % 3 === 1 ? 1.03 : 0.95; }
      default: return 1;
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
