/* Save data: one versioned JSON blob in localStorage, with safe loading, migration, backup and import/export.
   No DOM here (the self-test loads this in Node). */
(function (KP) {
  'use strict';

  const KEY = 'kingdomProjects.save';
  // Dev Mode (K3-L) uses its own save, so testing never touches your real progress. The flag lives on its own.
  const DEV_FLAG = 'kingdomProjects.devMode', DEV_KEY = 'kingdomProjects.devsave';
  const SAVE_KEY = () => (Store.dev ? DEV_KEY : KEY), BACKUP_KEY = () => SAVE_KEY() + '.backup', CORRUPT_KEY = () => SAVE_KEY() + '.corrupt';
  const SAVE_VERSION = 1;

  function storage() {
    try {
      const ls = globalThis.localStorage;
      const probe = KEY + '.probe';
      ls.setItem(probe, '1');
      ls.removeItem(probe);
      return ls;
    } catch (e) {
      return null;
    }
  }

  function blank() {
    return {
      version: SAVE_VERSION,
      createdAt: Date.now(),
      savedAt: 0,
      settings: KP.sanitizeSettings({}),
      games: {},                 // gameId -> the game's own save object
      stats: { playTimeMs: 0, gamesPlayed: 0, perGame: {} },
      ui: { lastTab: 'games', lastSettings: 'video', settingsGame: 'claimfield', libVersion: {}, seenUpdate: '', favs: [] },
      achievements: { unlocked: {}, prog: {} }, // gameId -> { achievementId: when unlocked / progress }
      shop: { spent: 0, owned: [], grand: { themes: [], bgs: [] }, boxes: { opened: 0 } }, // (K3-W) Bread spent, packs bought, looks kept from before the Shop; (K4-V) loot boxes opened
    };
  }

  const num0 = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : 0);

  // Bring any save (old, newer, damaged) into the current shape without throwing.
  function normalize(d) {
    const b = blank();
    if (!KP.isObj(d)) return b;

    // Migrations go here, oldest first. Example for later:
    //   if (version < 2) { d.newThing = ...; version = 2; }
    let version = Number(d.version) || 1;

    const games = {};
    if (KP.isObj(d.games)) {
      for (const k of Object.keys(d.games)) {
        if (KP.ID_RE.test(k) && KP.isObj(d.games[k])) games[k] = d.games[k];
      }
    }
    const st = KP.isObj(d.stats) ? d.stats : {};
    const perGame = {};
    if (KP.isObj(st.perGame)) {
      for (const k of Object.keys(st.perGame)) {
        const p = st.perGame[k];
        if (!KP.ID_RE.test(k) || !KP.isObj(p)) continue;
        perGame[k] = {
          plays: num0(p.plays),
          playTimeMs: num0(p.playTimeMs),
          best: Number.isFinite(p.best) ? p.best : null,
          wins: num0(p.wins),
          losses: num0(p.losses),
        };
      }
    }
    const ui = KP.isObj(d.ui) ? d.ui : {};
    // achievements (added in K1-Y; older saves have none): only good ids and plain numbers are kept
    const ach = KP.isObj(d.achievements) ? d.achievements : {};
    // (K9-Z) ui.find: { games: { genre, type, sort }, apps: { genre, sort } }, short plain words only
    const cleanFind = (o) => {
      const out = {};
      if (!KP.isObj(o)) return out;
      for (const tab of ['games', 'apps']) {
        const f = o[tab];
        if (!KP.isObj(f)) continue;
        const t = {};
        for (const k of ['genre', 'type', 'sort']) if (typeof f[k] === 'string' && f[k].length <= 30) t[k] = f[k];
        out[tab] = t;
      }
      return out;
    };
    const cleanMap = (o, ok) => {
      const out = {};
      if (!KP.isObj(o)) return out;
      for (const g of Object.keys(o)) {
        if (!KP.ID_RE.test(g) || !KP.isObj(o[g])) continue;
        const inner = {};
        for (const a of Object.keys(o[g])) if (KP.ID_RE.test(a) && Number.isFinite(o[g][a]) && ok(o[g][a])) inner[a] = o[g][a];
        out[g] = inner;
      }
      return out;
    };

    // (K3-W) the Shop. A save from before it keeps the look it was using (theme and background), even if that one is
    // now in the Shop.
    const settings = KP.sanitizeSettings(d.settings);
    const ids = (a) => (Array.isArray(a) ? [...new Set(a.filter((x) => typeof x === 'string' && KP.ID_RE.test(x)))].slice(0, 200) : []);
    const sh = KP.isObj(d.shop) ? d.shop : null, gr = sh && KP.isObj(sh.grand) ? sh.grand : {};
    const shop = sh ? { spent: Number.isFinite(sh.spent) ? Math.floor(sh.spent) : 0, owned: ids(sh.owned), grand: { themes: ids(gr.themes), bgs: ids(gr.bgs) } }
      : { spent: 0, owned: [], grand: { themes: [settings.interface.theme], bgs: [settings.interface.background] } };
    // (K4-V) loot boxes opened: a save from before has none
    const bx = sh && KP.isObj(sh.boxes) ? sh.boxes : {};
    shop.boxes = { opened: Number.isFinite(bx.opened) && bx.opened > 0 ? Math.floor(bx.opened) : 0 };
    return {
      // Never lower the version of a save written by a newer build.
      version: Math.max(version, SAVE_VERSION),
      createdAt: Number.isFinite(d.createdAt) ? d.createdAt : b.createdAt,
      savedAt: Number.isFinite(d.savedAt) ? d.savedAt : 0,
      settings,
      games,
      stats: { playTimeMs: num0(st.playTimeMs), gamesPlayed: num0(st.gamesPlayed), perGame },
      ui: {
        lastTab: ui.lastTab === 'mini' || ui.lastTab === 'progressive' ? 'games' : ['updates', 'shop', 'games', 'apps', 'library', 'achievements', 'settings'].includes(ui.lastTab) ? ui.lastTab : 'games', // (K9-Z: Minigames and Progressive became Games)
        find: cleanFind(ui.find), // (K9-Z: the genre, type and sort picked on the Games and Applications tabs)
        lastSettings: typeof ui.lastSettings === 'string' ? ui.lastSettings : 'video',
        settingsGame: typeof ui.settingsGame === 'string' ? ui.settingsGame : 'claimfield', // (Settings › Gameplay: whose settings to show)
        seenUpdate: typeof ui.seenUpdate === 'string' && ui.seenUpdate.length <= 12 ? ui.seenUpdate : '', // (K6-B: the newest entry you have seen on the Updates tab)
        favs: Array.isArray(ui.favs) ? [...new Set(ui.favs.filter((v) => typeof v === 'string' && KP.ID_RE.test(v)))].slice(0, 200) : [], // (K6-S: your favourite games, by id)
        libVersion: cleanMap(ui.libVersion, (v) => typeof v === 'string' && v.length <= 40), // (Library: the version picked for each game)
      },
      achievements: { unlocked: cleanMap(ach.unlocked, (v) => v > 0), prog: cleanMap(ach.prog, (v) => v >= 0) },
      shop,
    };
  }

  let timer = null;
  let seen = 0; // (K6-I) when the save on disk that this window knows was written

  const Store = {
    KEY,
    DEV_KEY,
    SAVE_VERSION,
    dev: false,
    data: blank(),
    canStore: false,
    lastError: null,

    load() {
      const ls = storage();
      this.canStore = !!ls;
      if (!ls) { this.data = blank(); return this.data; }
      this.dev = ls.getItem(DEV_FLAG) === '1';
      const raw = ls.getItem(SAVE_KEY());
      if (raw === null) { this.data = blank(); seen = 0; return this.data; }
      try {
        this.data = normalize(JSON.parse(raw));
        seen = this.data.savedAt;
      } catch (e) {
        // Keep the broken text so nothing is lost, then start fresh.
        try { ls.setItem(CORRUPT_KEY(), raw); } catch (e2) { /* ignore */ }
        this.lastError = 'Your save could not be read. A copy was kept and a new save was started.';
        this.data = blank();
      }
      return this.data;
    },

    // (K6-I) Another window of the hub may have saved since: the packs it got are added to ours (and the Bread it paid),
    // so no window can forget a pack and get it from the Loot Box again. Nothing is ever taken away.
    sync() {
      const ls = storage(); if (!ls) return false;
      let d = null; try { d = JSON.parse(ls.getItem(SAVE_KEY())); } catch (e) { return false; }
      if (!KP.isObj(d) || !(d.savedAt > seen)) return false;
      const a = this.data.shop, b = normalize(d).shop, add = b.owned.filter((id) => !a.owned.includes(id)); seen = d.savedAt;
      a.owned.push(...add); a.spent = Math.max(a.spent, b.spent); a.boxes.opened = Math.max(a.boxes.opened, b.boxes.opened);
      return add.length > 0;
    },

    // whole: the save was swapped on purpose (a reset, an import, a backup), so nothing of the one on disk is kept
    save(whole) {
      clearTimeout(timer);
      timer = null;
      const ls = storage();
      if (!ls) { this.canStore = false; return false; }
      try {
        if (whole !== true) this.sync();
        this.data.savedAt = Math.max(Date.now(), seen + 1);
        ls.setItem(SAVE_KEY(), JSON.stringify(this.data));
        seen = this.data.savedAt;
        this.canStore = true;
        return true;
      } catch (e) {
        this.lastError = 'Saving failed: ' + e.message;
        return false;
      }
    },

    saveSoon() {
      if (timer) return;
      timer = setTimeout(() => this.save(), 400);
    },

    flush() { if (timer) this.save(); },

    backup() {
      const ls = storage();
      if (!ls) return false;
      try { ls.setItem(BACKUP_KEY(), JSON.stringify(this.data)); return true; } catch (e) { return false; }
    },

    hasBackup() {
      const ls = storage();
      return !!(ls && ls.getItem(BACKUP_KEY()));
    },

    restoreBackup() {
      const ls = storage();
      const raw = ls && ls.getItem(BACKUP_KEY());
      if (!raw) return { ok: false, error: 'There is no backup to restore.' };
      try {
        const restored = normalize(JSON.parse(raw));
        ls.setItem(BACKUP_KEY(), JSON.stringify(this.data)); // swap, so restoring twice undoes it
        this.data = restored;
        this.save(true);
        return { ok: true };
      } catch (e) {
        return { ok: false, error: 'The backup could not be read.' };
      }
    },

    exportString() {
      return JSON.stringify({ app: 'kingdom-projects', exportedAt: Date.now(), save: this.data }, null, 2);
    },

    importString(text) {
      let parsed;
      try { parsed = JSON.parse(text); } catch (e) { return { ok: false, error: 'That file is not a Kingdom Projects save.' }; }
      const save = KP.isObj(parsed) && parsed.app === 'kingdom-projects' ? parsed.save : null;
      if (!KP.isObj(save)) return { ok: false, error: 'That file is not a Kingdom Projects save.' };
      this.backup();
      this.data = normalize(save);
      this.save(true);
      return { ok: true };
    },

    // (K5-Y) What the hub asks for before it turns Dev Mode on. (Turning it off needs no code, and setDev itself asks nothing.)
    devCodeOk: (s) => typeof s === 'string' && s.trim().toUpperCase() === 'P1233',

    // Turn Dev Mode on or off (the page then reloads, so everything starts from the other save). The first time, the
    // Dev save starts with a copy of your settings and no progress. Your real save is saved first and never changed.
    setDev(on) {
      const ls = storage();
      if (!ls) return false;
      this.save();
      if (on && !ls.getItem(DEV_KEY)) { const d = blank(); d.settings = this.data.settings; d.savedAt = Date.now(); ls.setItem(DEV_KEY, JSON.stringify(d)); }
      ls.setItem(DEV_FLAG, on ? '1' : '0');
      return true;
    },
    // Start the Dev save again from nothing (only in Dev Mode)
    resetDev() { if (!this.dev) return false; const settings = this.data.settings; this.data = blank(); this.data.settings = settings; this.save(true); return true; },

    // Wipes game progress and stats. Settings are kept.
    resetProgress() {
      this.backup();
      const settings = this.data.settings;
      this.data = blank();
      this.data.settings = settings;
      this.save(true);
    },

    // (K3-T) Erase ONE game's progress, scores and stats. Other games, achievements and settings are kept; the save from
    // before is kept as the backup (Restore backup undoes it).
    resetGame(id) {
      if (!KP.ID_RE.test(String(id))) return false;
      this.backup();
      delete this.data.games[id];
      delete this.data.stats.perGame[id];
      this.save();
      return true;
    },

    // A game's own save area. Values must be plain JSON (numbers, strings, arrays, objects).
    game(id) {
      const self = this;
      const area = () => self.data.games[id] || (self.data.games[id] = {});
      return {
        get(key, fallback) { const v = area()[key]; return v === undefined ? fallback : v; },
        set(key, value) { area()[key] = value; self.saveSoon(); },
        update(fn) { fn(area()); self.saveSoon(); },
        all() { return area(); },
        clear() { delete self.data.games[id]; self.saveSoon(); },
      };
    },

    gameStats(id) {
      const p = this.data.stats.perGame;
      return p[id] || (p[id] = { plays: 0, playTimeMs: 0, best: null, wins: 0, losses: 0 });
    },
  };

  KP.store = Store;
  // (K4-R) Tell the hub when the whole save was swapped (a reset, an import, a restored backup), so nothing on the
  // screen keeps showing numbers from the old one (the Bread at the top did).
  for (const k of ['restoreBackup', 'importString', 'resetDev', 'resetProgress', 'resetGame']) {
    const fn = Store[k];
    Store[k] = function () { const r = fn.apply(this, arguments); if (KP.emit) KP.emit('save:replaced', { how: k }); return r; };
  }
  KP._normalizeSave = normalize; // for the self-test
})(globalThis.KP);
