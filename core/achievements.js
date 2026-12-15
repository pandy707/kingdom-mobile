/* Achievements. Each game lists its own in registerGame({ achievements: [...] }) and unlocks them with
   ctx.achieve(id) / ctx.progress(id, value) / ctx.addProgress(id, n). A few belong to the whole hub (below).
   Unlocks and progress live in the save (save.achievements). Unlocking shows a toast and plays a little chime.
   An achievement: { id, name, desc, goal (optional: a number to count up to), secret (optional: hidden until won) }. */
(function (KP) {
  'use strict';
  const HUB = 'hub';

  // The hub's own achievements. Explorer's goal is "every game", so it is worked out from the games there are.
  function hubList() {
    return [
      { id: 'explorer', name: 'Explorer', desc: 'Play every game at least once.', goal: Math.max(1, KP.games.list.length) },
      { id: 'bookworm', name: 'Bookworm', desc: 'Read a How to play.' },
      { id: 'all-rounder', name: 'All-Rounder', desc: 'Win in 4 different games.', goal: 4 },
      { id: 'collector', name: 'Collector', desc: 'Unlock 15 other achievements.', goal: 15 },
      { id: 'dedicated', name: 'Dedicated', desc: 'Play for an hour in total (minutes).', goal: 60 },
      // K3-W
      { id: 'first-loaf', name: 'Fresh Bread', desc: 'Buy your first pack in the Shop.' },
      { id: 'decorator', name: 'Decorator', desc: 'Own 10 packs of looks.', goal: 10 },
      { id: 'curator', name: 'Every Look', desc: 'Own every pack of looks.', goal: KP.PACKS ? KP.PACKS.length : 1 },
      { id: 'regular', name: 'Regular', desc: 'Play 50 games.', goal: 50 },
      { id: 'marathon', name: 'Marathon', desc: 'Play for five hours in total (minutes).', goal: 300 },
      { id: 'trophy-hall', name: 'Trophy Hall', desc: 'Unlock 40 other achievements.', goal: 40 },
      { id: 'champion', name: 'Champion', desc: 'Win in 6 different games.', goal: 6 },
      { id: 'librarian', name: 'Librarian', desc: 'Open a game from the Library.' },
      { id: 'night-owl', name: 'Night Owl', desc: 'Start a game between midnight and 4 in the morning.', secret: true },
      // K6-P: nineteen more
      { id: 'sampler', name: 'Taster', desc: 'Play 5 different games.', goal: 5 },
      { id: 'centurion', name: 'Centurion', desc: 'Play 100 games.', goal: 100 },
      { id: 'ten-hours', name: 'Ten Hours', desc: 'Play for ten hours in total (minutes).', goal: 600 },
      { id: 'favourite', name: 'Old Favourite', desc: 'Play one game 25 times.', goal: 25 },
      { id: 'devoted', name: 'Devoted', desc: 'Play one game for two hours in total (minutes).', goal: 120 },
      { id: 'winner', name: 'Winner', desc: 'Win 10 games.', goal: 10 },
      { id: 'conqueror', name: 'Conqueror', desc: 'Win 100 games.', goal: 100 },
      { id: 'grand-champion', name: 'Grand Champion', desc: 'Win in 10 different games.', goal: 10 },
      { id: 'hall-of-fame', name: 'Hall of Fame', desc: 'Unlock 100 other achievements.', goal: 100 },
      { id: 'master', name: 'Master', desc: 'Get every achievement in one game.' },
      { id: 'grandmaster', name: 'Grandmaster', desc: 'Get every achievement in 3 games.', goal: 3 },
      { id: 'lucky-dip', name: 'Lucky Dip', desc: 'Open 5 Loot Boxes.', goal: 5 },
      { id: 'treasure-hunter', name: 'Treasure Hunter', desc: 'Open 20 Loot Boxes.', goal: 20 },
      { id: 'wardrobe', name: 'Wardrobe', desc: 'Own 25 packs of looks.', goal: 25 },
      { id: 'big-spender', name: 'Big Spender', desc: 'Spend 500 Bread in the Shop.', goal: 500 },
      { id: 'in-the-know', name: 'In the Know', desc: 'Open the Updates tab.' },
      { id: 'fresh-coat', name: 'Fresh Coat', desc: 'Put on a different theme (Settings \u203a Interface, or Use in the Shop).' },
      { id: 'early-bird', name: 'Early Bird', desc: 'Start a game between 5 and 7 in the morning.', secret: true },
      { id: 'weekend', name: 'Weekend Warrior', desc: 'Start a game on a Saturday or a Sunday.', secret: true },
    ];
  }

  // Clean up a game's list (used by registerGame): bad entries are dropped, text is cut short.
  function clean(list) {
    if (!Array.isArray(list)) return [];
    const seen = new Set(), out = [];
    for (const a of list) {
      if (!KP.isObj(a) || typeof a.id !== 'string' || !KP.ID_RE.test(a.id) || seen.has(a.id)) continue;
      if (typeof a.name !== 'string' || !a.name.trim()) continue;
      seen.add(a.id);
      const goal = Number(a.goal);
      out.push({ id: a.id, name: a.name.trim().slice(0, 40), desc: typeof a.desc === 'string' ? a.desc.trim().slice(0, 160) : '',
        goal: Number.isFinite(goal) && goal >= 1 ? Math.floor(goal) : 0, secret: a.secret === true });
      if (out.length >= 30) break;
    }
    return out;
  }

  const data = () => KP.store.data.achievements;
  const defs = (gameId) => (gameId === HUB ? hubList() : (KP.games.byId[gameId] && KP.games.byId[gameId].achievements) || []);
  const find = (gameId, id) => defs(gameId).find((a) => a.id === id) || null;
  const isUnlocked = (gameId, id) => !!(data().unlocked[gameId] && data().unlocked[gameId][id]);
  const progressOf = (gameId, id) => (data().prog[gameId] && data().prog[gameId][id]) || 0;

  function chime() {
    try {
      KP.audio.tone({ freq: 784, type: 'triangle', dur: 0.1, vol: 0.07 });
      KP.audio.tone({ freq: 1047, type: 'triangle', dur: 0.12, vol: 0.07, delay: 0.09 });
      KP.audio.tone({ freq: 1319, type: 'triangle', dur: 0.2, vol: 0.06, delay: 0.18 });
    } catch (e) { /* no sound is fine */ }
  }

  // Unlock one. Returns true only the first time.
  function unlock(gameId, id) {
    const a = find(gameId, id);
    if (!a || isUnlocked(gameId, id)) return false;
    (data().unlocked[gameId] || (data().unlocked[gameId] = {}))[id] = Date.now();
    if (a.goal) (data().prog[gameId] || (data().prog[gameId] = {}))[id] = a.goal;
    KP.store.saveSoon();
    const game = gameId === HUB ? 'Kingdom Projects' : KP.games.byId[gameId].name;
    const bread = KP.shop ? KP.shop.breadFor(a) : 0;
    if (KP.ui && KP.ui.toast) KP.ui.toast('🏆 ' + a.name + ' — ' + game + (bread ? '  ·  +' + bread + ' Bread' : ''), 'achievement', 4500);
    // (K3-W) some achievements give a pack of looks straight away
    if (KP.PACKS && KP.ui && KP.ui.toast) for (const p of KP.PACKS) if (p.by && p.by[0] === gameId && p.by[1] === id) KP.ui.toast('🎨 New look unlocked: ' + p.name + ' (Shop, or Settings › Interface)', 'good', 6000);
    chime();
    KP.emit('achievement', { gameId, id });
    checkHub();
    return true;
  }

  // Progress toward a goal. add = true adds n; otherwise the bigger of old and new is kept.
  function progress(gameId, id, value, add) {
    const a = find(gameId, id);
    const goal = a ? a.goal || (KP.achTrack ? KP.achTrack(gameId, id) : 0) : 0; // (K6-A: without a goal, only your best is kept, to show)
    if (!goal || isUnlocked(gameId, id) || !Number.isFinite(value)) return;
    const p = data().prog[gameId] || (data().prog[gameId] = {});
    const old = p[id] || 0, next = Math.min(goal, Math.max(0, add ? old + value : Math.max(old, Math.floor(value))));
    if (next === old) return;
    p[id] = next;
    KP.store.saveSoon();
    if (a.goal && next >= a.goal) unlock(gameId, id);
  }

  // How many are unlocked, of how many, for one game (or everything when gameId is left out).
  function count(gameId) {
    const ids = gameId ? [gameId] : [HUB].concat(KP.games.list.map((g) => g.id));
    let got = 0, total = 0;
    for (const g of ids) for (const a of defs(g)) { total++; if (isUnlocked(g, a.id)) got++; }
    return { got, total };
  }

  // The hub's achievements look at what you have done everywhere. Runs after a game ends, when you leave a game
  // and after every unlock (with a guard so they don't call each other forever).
  let checking = false;
  function checkHub() {
    if (checking || !KP.store || !KP.store.data) return;
    checking = true;
    try {
      const per = KP.store.data.stats.perGame, ids = KP.games.list.map((g) => g.id);
      progress(HUB, 'explorer', ids.filter((g) => per[g] && per[g].plays > 0).length);
      progress(HUB, 'all-rounder', ids.filter((g) => per[g] && per[g].wins > 0).length);
      progress(HUB, 'dedicated', Math.floor((KP.store.data.stats.playTimeMs || 0) / 60000));
      const c = count();
      progress(HUB, 'collector', c.got - (isUnlocked(HUB, 'collector') ? 1 : 0));
      // K3-W
      progress(HUB, 'trophy-hall', c.got - (isUnlocked(HUB, 'trophy-hall') ? 1 : 0));
      progress(HUB, 'champion', ids.filter((g) => per[g] && per[g].wins > 0).length);
      progress(HUB, 'regular', KP.store.data.stats.gamesPlayed || 0);
      progress(HUB, 'marathon', Math.floor((KP.store.data.stats.playTimeMs || 0) / 60000));
      if (KP.shop) { const n = KP.shop.ownedPacks().length; progress(HUB, 'decorator', n); progress(HUB, 'curator', n); }
      // K6-P
      const g = ids.map((k) => per[k] || {}), most = (f) => Math.max(0, ...g.map((p) => Math.floor(f(p)) || 0)), sum = (f) => g.reduce((t, p) => t + (f(p) || 0), 0);
      progress(HUB, 'sampler', g.filter((p) => p.plays > 0).length);
      progress(HUB, 'centurion', KP.store.data.stats.gamesPlayed || 0);
      progress(HUB, 'ten-hours', Math.floor((KP.store.data.stats.playTimeMs || 0) / 60000));
      progress(HUB, 'favourite', most((p) => p.plays));
      progress(HUB, 'devoted', most((p) => p.playTimeMs / 60000));
      progress(HUB, 'winner', sum((p) => p.wins)); progress(HUB, 'conqueror', sum((p) => p.wins));
      progress(HUB, 'grand-champion', g.filter((p) => p.wins > 0).length);
      progress(HUB, 'hall-of-fame', c.got - (isUnlocked(HUB, 'hall-of-fame') ? 1 : 0));
      const full = mastered().length; if (full >= 1) unlock(HUB, 'master'); progress(HUB, 'grandmaster', full);
      const shop = KP.store.data.shop || {};
      progress(HUB, 'lucky-dip', (shop.boxes && shop.boxes.opened) || 0); progress(HUB, 'treasure-hunter', (shop.boxes && shop.boxes.opened) || 0);
      if (KP.shop) progress(HUB, 'wardrobe', KP.shop.ownedPacks().length);
      progress(HUB, 'big-spender', Math.max(0, shop.spent || 0));
      if (KP.store.data.ui && KP.store.data.ui.seenUpdate) unlock(HUB, 'in-the-know'); // (a save that opened Updates before K6-P)
    } finally { checking = false; }
  }

  // (K6-P) the games (not the hub) where you have every achievement
  const mastered = () => KP.games.list.filter((g) => { const c = count(g.id); return c.total > 0 && c.got === c.total; });
  // (K3-W, K6-P) when you start a game
  function started(now) {
    const h = now.getHours(), d = now.getDay();
    if (h < 4) unlock(HUB, 'night-owl');
    if (h >= 5 && h < 7) unlock(HUB, 'early-bird');
    if (d === 0 || d === 6) unlock(HUB, 'weekend');
  }
  KP.achievements = { HUB, clean, defs, find, isUnlocked, progressOf, unlock, progress, count, checkHub, hubList, mastered, started };
  KP.on('game:exit', checkHub);
  KP.on('game:start', () => started(new Date()));
  // (K6-P) Fresh Coat: a different theme put on (not a look being tried on, and not Reset, which has no theme before it)
  KP.on('settings', (e) => { const a = e && e.prev && e.prev.interface, b = e && e.settings && e.settings.interface; if (a && b && a.theme && b.theme !== a.theme) unlock(HUB, 'fresh-coat'); });
})(globalThis.KP);
