/* The Shop (K3-W): Bread and looks. Every achievement you win bakes Bread (secret ones more); Bread buys packs in the
   Shop tab. A few packs are given by an achievement instead, and the Kingdom, Clean and Dark looks are always free.
   Owning a pack unlocks its theme and its background (they can then be picked on their own in Settings › Interface).
   Bread is worked out from the 75 you start with plus the achievements you have (so old ones count too) minus what
   you spent: it can't be earned twice and never goes below zero. A look you were already using before the Shop came stays yours. */
(function (KP) {
  'use strict';
  const S = () => KP.store.data.shop;
  // Bread for one achievement: 10, 15 for ones you count up to, 25 for secret ones (PROVISIONAL)
  const BREAD = { plain: 10, goal: 15, secret: 25 };
  const breadFor = (a) => (a.secret ? BREAD.secret : a.goal ? BREAD.goal : BREAD.plain);

  function games() { return [KP.achievements.HUB].concat(KP.games.list.map((g) => g.id)); }
  // all the Bread your achievements have baked
  function earned() {
    let n = 0;
    for (const g of games()) for (const a of KP.achievements.defs(g)) if (KP.achievements.isUnlocked(g, a.id)) n += breadFor(a);
    return n;
  }
  const START = 75; // (K4-R) everyone starts with this much Bread (old saves get it too)
  const balance = () => Math.max(0, START + earned() - S().spent);

  const pack = (id) => (typeof id === 'string' ? KP.PACKS.find((p) => p.id === id) : id) || null;
  // who gives a pack: { game, achievement } (for "by" packs)
  function giver(p) {
    if (!p || !p.by) return null;
    const [g, id] = p.by, a = KP.achievements.find(g, id);
    return a ? { game: g, gameName: g === KP.achievements.HUB ? 'Kingdom Projects' : (KP.games.byId[g] || {}).name || g, a } : null;
  }
  function owns(id) {
    const p = pack(id);
    if (!p) return false;
    if (p.free || S().owned.includes(p.id)) return true;
    return !!(p.by && KP.achievements.isUnlocked(p.by[0], p.by[1]));
  }
  const ownedPacks = () => KP.PACKS.filter((p) => owns(p));
  const themeOwned = (id) => KP.FREE_LOOKS.themes.includes(id) || S().grand.themes.includes(id) || ownedPacks().some((p) => p.theme === id);
  const bgOwned = (id) => KP.FREE_LOOKS.backgrounds.includes(id) || S().grand.bgs.includes(id) || ownedPacks().some((p) => p.background === id);
  // which pack gives a theme / background (the cheapest way to get it), for "comes with ..." hints
  const packFor = (kind, id) => KP.PACKS.filter((p) => (kind === 'theme' ? p.theme : p.background) === id).sort((a, b) => (a.by ? 1e6 : a.loot ? 5e5 : a.price || 0) - (b.by ? 1e6 : b.loot ? 5e5 : b.price || 0))[0] || null; // (K4-V: a loot-box pack is not "the cheapest way")

  function buy(id) {
    const p = pack(id);
    if (!p) return { ok: false, reason: 'There is no such pack.' };
    if (owns(p)) return { ok: false, reason: 'You already have it.' };
    if (p.loot) return { ok: false, reason: 'This one can’t be bought: it only comes from loot boxes.' };
    if (!p.price) return { ok: false, reason: 'This one can’t be bought: an achievement gives it.' };
    if (balance() < p.price) return { ok: false, reason: 'Not enough Bread: ' + (p.price - balance()) + ' more needed.' };
    S().spent += p.price;
    S().owned.push(p.id);
    KP.store.saveSoon();
    KP.emit('shop', { bought: p.id });
    KP.achievements.unlock(KP.achievements.HUB, 'first-loaf');
    KP.achievements.checkHub();
    return { ok: true };
  }
  // put a pack's look on (only one you own)
  function use(id) {
    const p = pack(id);
    if (!p || !owns(p)) return false;
    KP.settings.patch('interface', { theme: p.theme, background: p.background });
    return true;
  }
  const inUse = (id) => { const p = pack(id), i = KP.settings.data().interface; return !!p && i.theme === p.theme && i.background === p.background; };

  /* ---------- trying a look on (K4-U) ----------
     A preview is only ever held here, in memory: it is never written to your settings or your save, it gives you
     nothing, and it ends when you leave the Shop, start a game, change your look, or your save is swapped. */
  const PREVIEW_MODES = ['pack', 'theme', 'background'];
  let trying = null; // { pack: id, mode }
  const previewing = () => (trying ? { pack: trying.pack, mode: trying.mode } : null);
  // The look on the screen right now: your own, or the pack you are trying on (all of it, or one part of it over
  // your own look). { theme, background, preview }
  function look() {
    const i = KP.settings.data().interface, p = trying && pack(trying.pack);
    if (!p) return { theme: i.theme, background: i.background, preview: false };
    return {
      theme: trying.mode === 'background' ? i.theme : p.theme,
      // (theme only: the background you see now stays, even when yours is "the theme's own")
      background: trying.mode === 'theme' ? KP.backgroundOf(i) : p.background,
      preview: true,
    };
  }
  function preview(id, mode) {
    const p = pack(id);
    if (!p) return false;
    trying = { pack: p.id, mode: PREVIEW_MODES.includes(mode) ? mode : 'pack' };
    KP.emit('preview', { pack: p.id, mode: trying.mode });
    return true;
  }
  function stopPreview(why) {
    if (!trying) return false;
    trying = null;
    KP.emit('preview', { pack: null, why: why || 'stop' });
    return true;
  }
  // The two things in a pack, and whether each is yours already (a theme can be in two packs; some backgrounds are free)
  function parts(id) {
    const p = pack(id);
    if (!p) return [];
    const T = KP.THEMES.find((t) => t.id === p.theme) || {}, B = KP.BACKGROUNDS.find((b) => b.id === p.background) || {};
    return [{ kind: 'theme', id: p.theme, name: T.name || p.theme, owned: themeOwned(p.theme) }, { kind: 'background', id: p.background, name: B.name || p.background, owned: bgOwned(p.background) }];
  }
  // How a pack is got: 'owned' | 'buy' (price) | 'earn' (an achievement gives it) | 'none' (no way listed here)
  function wayToGet(id) {
    const p = pack(id);
    if (!p) return { how: 'none' };
    if (owns(p)) return { how: 'owned' };
    if (p.price) return { how: 'buy', price: p.price, can: balance() >= p.price };
    if (p.loot) return { how: 'loot', boxes: KP.BOXES.filter((b) => b.odds[p.rarity]).map((b) => b.id) }; // (K4-V)
    const g = giver(p);
    return g ? { how: 'earn', giver: g } : { how: 'none' };
  }
  KP.on('game:start', () => stopPreview('game'));
  KP.on('save:replaced', () => stopPreview('save'));
  KP.on('settings', ({ settings, prev }) => { if (trying && prev && prev.interface && (settings.interface.theme !== prev.interface.theme || settings.interface.background !== prev.interface.background)) stopPreview('look'); });

  /* ---------- rarities and loot boxes (K4-V) ----------
     A box costs Bread and gives ONE pack. It never gives a pack you have, a free pack, a pack an achievement gives, or
     (K6-I) a pack with a theme or a background you have from somewhere else (the free looks aside). The odds shown are the odds you
     really have: a rarity with nothing left for you drops out and the others share its chance. A box with nothing
     left is not sold. Bread is taken and the pack is yours in the same step, and it is saved before any animation. */
  const rarity = (id) => { const p = pack(id); return (p && KP.RARITIES.find((r) => r.id === p.rarity)) || KP.RARITIES[0]; };
  const box = (id) => (typeof id === 'string' ? KP.BOXES.find((b) => b.id === id) : id) || null;
  const inBoxes = (p) => !!p && !p.free && !p.by && (!!p.price || !!p.loot);
  // (K6-I) is the theme or the background of this pack yours already? (Kingdom, Clean and Dark looks are everyone's, so they do not count)
  const hasPart = (p) => (themeOwned(p.theme) && !KP.FREE_LOOKS.themes.includes(p.theme)) || (bgOwned(p.background) && !KP.FREE_LOOKS.backgrounds.includes(p.background)) || (themeOwned(p.theme) && bgOwned(p.background));
  // the packs a box could give YOU, by rarity: { common: [packs], ... } (only the rarities that box has)
  function boxPool(id) {
    const b = box(id), out = {};
    if (!b) return out;
    for (const r of Object.keys(b.odds)) out[r] = KP.PACKS.filter((p) => p.rarity === r && inBoxes(p) && !owns(p) && !hasPart(p));
    return out;
  }
  // the odds you really have: [{ rarity, pct, left }] adding up to 100, or [] when the box has nothing for you
  function boxOdds(id) {
    const b = box(id);
    if (!b) return [];
    const pool = boxPool(b), live = Object.keys(b.odds).filter((r) => pool[r].length), sum = live.reduce((n, r) => n + b.odds[r], 0);
    return live.map((r) => ({ rarity: r, pct: (b.odds[r] / sum) * 100, left: pool[r].length }));
  }
  const boxLeft = (id) => boxOdds(id).reduce((n, o) => n + o.left, 0);
  // rnd: a function giving numbers from 0 up to (not including) 1 (Math.random when left out; tests pass their own)
  function openBox(id, rnd) {
    const b = box(id), R = typeof rnd === 'function' ? rnd : Math.random;
    if (!b) return { ok: false, reason: 'There is no such box.' };
    KP.store.sync(); // (K6-I: what another window got since then is yours too, so it can't come twice)
    const odds = boxOdds(b);
    if (!odds.length) return { ok: false, reason: 'Nothing new left in this box: it never gives a repeat.' };
    if (balance() < b.price) return { ok: false, reason: 'Not enough Bread: ' + (b.price - balance()) + ' more needed.' };
    let roll = R() * 100, pick = odds[odds.length - 1];
    for (const o of odds) { if (roll < o.pct) { pick = o; break; } roll -= o.pct; }
    const list = boxPool(b)[pick.rarity], p = list[Math.min(list.length - 1, Math.floor(R() * list.length))];
    S().spent += b.price;
    S().owned.push(p.id);
    S().boxes = S().boxes || { opened: 0 };
    S().boxes.opened++;
    KP.store.saveSoon();
    KP.emit('shop', { box: b.id, got: p.id });
    KP.achievements.unlock(KP.achievements.HUB, 'first-loaf'); // (a box is a pack bought with Bread, so it counts)
    KP.achievements.checkHub();
    return { ok: true, pack: p, rarity: pick.rarity, box: b.id };
  }

  // Dev Mode helpers (only in the Dev save)
  function devBread(n) { if (!KP.store.dev) return false; S().spent -= n; KP.store.saveSoon(); KP.emit('shop', {}); return true; }
  function devUnlockAll() { if (!KP.store.dev) return false; for (const p of KP.PACKS) if (!p.free && !S().owned.includes(p.id)) S().owned.push(p.id); KP.store.saveSoon(); KP.emit('shop', {}); return true; }

  KP.shop = { BREAD, START, breadFor, earned, balance, pack, giver, owns, ownedPacks, themeOwned, bgOwned, packFor, buy, use, inUse, devBread, devUnlockAll,
    PREVIEW_MODES, preview, stopPreview, previewing, look, parts, wayToGet,
    rarity, box, inBoxes, boxPool, boxOdds, boxLeft, openBox };
})(globalThis.KP);
