/* Tidebound 1 - the captain's log (K4-E): a career record (more numbers kept) and the big moments of your last voyages,
   shown in the Log tab in port. Rules only, no DOM. Loaded after seas.js. */
(function (root) {
  'use strict';
  const TB = root.TB;
  TB.LOG = { max: 14 };

  // more things counted (they live in st.stats, so saves clean them like the others)
  const baseNew = TB.newGame;
  TB.newGame = function (seed) {
    const st = baseNew(seed);
    Object.assign(st.stats, { relics: 0, convoys: 0, reefs: 0, legends: 0, rivalsBeaten: 0, mostGold: st.gold });
    st.log = [];
    return st;
  };
  const baseClean = TB.cleanSave;
  TB.cleanSave = function (raw, seed) {
    const st = baseClean(raw, seed);
    st.log = raw && Array.isArray(raw.log) ? raw.log.filter((e) => e && typeof e.txt === 'string').slice(-TB.LOG.max).map((e) => ({ v: Math.max(0, Math.floor(+e.v || 0)), txt: e.txt.slice(0, 120) })) : [];
    // (an older save: what it can tell us)
    st.stats.legends = Math.max(st.stats.legends, (st.legends || []).length);
    st.stats.mostGold = Math.max(st.stats.mostGold, st.gold);
    return st;
  };
  // write a line in the log (v: the voyage it happened on)
  TB.logAdd = function (st, v, txt) {
    if (!st.log) st.log = [];
    const last = st.log[st.log.length - 1];
    if (last && last.v === v && last.txt === txt) return; // (no repeats)
    st.log.push({ v: v || 0, txt: String(txt).slice(0, 120) });
    while (st.log.length > TB.LOG.max) st.log.shift();
  };
  TB.noteGold = (st) => { st.stats.mostGold = Math.max(st.stats.mostGold || 0, st.gold); };

  // counting as things happen
  const baseTake = TB.takeRelic;
  TB.takeRelic = function (st, k) { const r = baseTake(st, k); if (r.ok) st.stats.relics++; return r; };
  const baseReef = TB.reef;
  TB.reef = function (st, voy, R, go) { const r = baseReef(st, voy, R, go); if (go) st.stats.reefs++; return r; };
  const baseResult = TB.battleResult;
  TB.battleResult = function (st, voy, b) {
    const out = baseResult(st, voy, b);
    if (out.robbed) st.stats.convoys++;
    if (out.legend) st.stats.legends = Math.max(st.stats.legends, st.legends.length);
    if (out.win && b.rival != null) st.stats.rivalsBeaten++;
    TB.noteGold(st);
    return out;
  };

  // the lines of the career record, for the Log tab
  TB.careerLines = function (st) {
    const s = st.stats;
    return [
      ['Voyages won', s.voyages], ['Best voyage', st.best || 0], ['Shipwrecks', s.wrecks],
      ['Battles won', s.wins + ' of ' + s.battles], ['Ships sunk', s.sunk], ['Surrenders', s.surrenders], ['Ships boarded', s.boarded || 0],
      ['Rivals beaten', s.rivalsBeaten], ['Legends beaten', s.legends + ' of ' + Object.keys(TB.LEGENDS || {}).length], ['Convoys robbed', s.convoys],
      ['Reef coves', s.reefs], ['Relics found', s.relics], ['Most gold held', s.mostGold],
    ];
  };
})(typeof window !== 'undefined' ? window : globalThis);
