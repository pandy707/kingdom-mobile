/* (K9-Z) Genres, the date each game was added, and the hub's search, genre filter and sort.
   A game can name its own genres with genres: ['Puzzle'] in registerGame; the list below covers the games
   that do not. "added" is the day the game first came into Kingdom Projects (for Newest and Oldest). */
(function (KP) {
  'use strict';

  const META = {
    'banner-war': { genres: ['Strategy'], added: '2026-11-18' },
    claimfield: { genres: ['Strategy'], added: '2026-11-18' },
    brickslide: { genres: ['Puzzle'], added: '2026-11-19' },
    lightline: { genres: ['Arcade'], added: '2026-11-19' },
    puttsoccer: { genres: ['Sports', 'Physics'], added: '2026-11-19' },
    tictactoe: { genres: ['Board'], added: '2026-11-19' },
    catabolt: { genres: ['Physics', 'Arcade'], added: '2026-11-21' },
    tidebound: { genres: ['Action', 'Roguelike'], added: '2026-11-23' },
    dyeland: { genres: ['Strategy', 'Arcade'], added: '2026-11-29' },
    creasefall: { genres: ['Strategy'], added: '2026-11-30' },
    honeycut: { genres: ['Puzzle', 'Arcade'], added: '2026-11-30' },
    kindlewyrm: { genres: ['Arcade'], added: '2026-11-30' },
    underkeep: { genres: ['Merge', 'Idle'], added: '2026-11-30' },
    boltbrigade: { genres: ['Action', 'Arcade'], added: '2026-12-02' },
    sandjar: { genres: ['Puzzle'], added: '2026-12-02' },
    bilgeblade: { genres: ['Action'], added: '2026-12-08' },
    galaxyships: { genres: ['Shooter', 'Arcade'], added: '2026-12-09' },
    reefkeepers: { genres: ['Tower Defense', 'Strategy'], added: '2026-12-09' },
    moonblade: { genres: ['Fighting', 'Action'], added: '2026-12-11' },
    inkknight: { genres: ['Platformer', 'Drawing'], added: '2026-12-15' },
  };

  // (K10-H) three more kinds to pick in the genre list. A game can be in these as well as its own genres. tag: the short word on
  // its card. Inspired Games: only games we know were made from another game (its name, pictures or a video of it).
  const GROUPS = [
    { name: '.io Games', tag: '.io', ids: ['galaxyships', 'tidebound'] },
    { name: 'Campaigns', tag: 'Campaign', ids: ['banner-war', 'catabolt', 'claimfield', 'dyeland', 'galaxyships', 'moonblade'] },
    { name: 'Inspired Games', tag: 'Inspired', ids: ['bilgeblade', 'boltbrigade', 'brickslide', 'catabolt', 'galaxyships', 'honeycut', 'lightline', 'moonblade', 'puttsoccer', 'reefkeepers', 'sandjar', 'tictactoe'] },
  ];

  const SORTS = [
    { id: 'az', label: 'A to Z' },
    { id: 'za', label: 'Z to A' },
    { id: 'new', label: 'Newest' },
    { id: 'old', label: 'Oldest' },
    { id: 'played', label: 'Most played' },
    { id: 'time', label: 'Most time played' },
  ];
  const TYPES = [
    { id: 'all', label: 'All' },
    { id: 'mini', label: 'Quick' },
    { id: 'progressive', label: 'Progress' },
  ];
  const TAB_KINDS = { games: ['mini', 'progressive'], apps: ['app'] };

  const clean = (s) => String(s == null ? '' : s).toLowerCase().replace(/[‘’']/g, '').replace(/\s+/g, ' ').trim();

  function genresOf(def) {
    if (!def) return [];
    const m = META[def.id], own = Array.isArray(def.genres) && def.genres.length ? def.genres.filter((g) => typeof g === 'string' && g.trim()).map((g) => g.trim()) : m ? m.genres : ['Other'];
    return [...new Set(own.concat(GROUPS.filter((g) => g.ids.includes(def.id)).map((g) => g.name)))];
  }
  const tagOf = (genre) => (GROUPS.find((g) => g.name === genre) || { tag: genre }).tag;
  const addedOf = (def) => (def && typeof def.added === 'string' ? def.added : (META[def && def.id] || {}).added || '');

  // every genre used by these games, A to Z
  const genresIn = (list) => [...new Set(list.flatMap(genresOf))].sort((a, b) => a.localeCompare(b));

  // o: { q: search words, genre: '' for all, type: 'all' | 'mini' | 'progressive' }
  function filter(list, o) {
    o = o || {};
    const words = clean(o.q).split(' ').filter(Boolean);
    return list.filter((d) => {
      if (o.genre && !genresOf(d).includes(o.genre)) return false;
      if (o.type && o.type !== 'all' && d.kind !== o.type) return false;
      if (!words.length) return true;
      const hay = clean([d.name, d.description, genresOf(d).join(' '), d.kind === 'mini' ? 'quick minigame' : d.kind === 'progressive' ? 'progress progressive' : 'app application'].join(' '));
      return words.every((w) => hay.includes(w));
    });
  }

  // by: one of SORTS. stats: the save's stats.perGame. order: the list in the order the games were registered
  // (a tie on the date goes to the one registered later, as the newer one).
  function sort(list, by, stats, order) {
    stats = stats || {};
    const at = (d) => { const i = (order || list).indexOf(d); return i < 0 ? 0 : i; };
    const st = (d) => stats[d.id] || {};
    const name = (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    const cmp = {
      az: name,
      za: (a, b) => name(b, a),
      new: (a, b) => addedOf(b).localeCompare(addedOf(a)) || at(b) - at(a),
      old: (a, b) => addedOf(a).localeCompare(addedOf(b)) || at(a) - at(b),
      played: (a, b) => (st(b).plays || 0) - (st(a).plays || 0) || name(a, b),
      time: (a, b) => (st(b).playTimeMs || 0) - (st(a).playTimeMs || 0) || name(a, b),
    }[by] || name;
    return list.slice().sort(cmp);
  }

  // the tab a game shows on
  const tabOf = (def) => (def && def.kind === 'app' ? 'apps' : 'games');

  KP.find = { META, GROUPS, tagOf, SORTS, TYPES, TAB_KINDS, genresOf, addedOf, genresIn, filter, sort, tabOf, clean };
})(globalThis.KP);
