/* Underkeep - every number and name in one place. All PROVISIONAL. No rules and no drawing here. */
(function (root) {
  'use strict';
  const U = root.UK = root.UK || {};
  U.COLS = 5; U.ROWS = 2; U.MAX_ROWS = 4;             // the shelf you keep shovels on
  U.START = 50;
  // 27 kinds of shovel: name, blade, edge, handle (saves keep the number of a kind, so new ones only ever go at the end)
  U.SHOVELS = [
    ['Twig', '#a9855a', '#d0b088', '#7a5634'], ['Bone', '#e8dfc6', '#fffaf0', '#8c6b46'], ['Clay', '#c4714b', '#e79c78', '#7a5634'], ['Copper', '#d1783a', '#f6b27c', '#6a4a30'], ['Bronze', '#b08a3a', '#e0c070', '#5d4027'],
    ['Iron', '#8f98a6', '#cfd6e0', '#6a4a30'], ['Steel', '#5f7fa6', '#a9c8ea', '#3f4552'], ['Silver', '#c9d4e2', '#ffffff', '#5a4a6a'], ['Gold', '#f0b92f', '#fff0a0', '#7a2f3a'], ['Jade', '#3fae7a', '#a4efc6', '#4a3324'],
    ['Ruby', '#d23b55', '#ff9fae', '#3a2a3a'], ['Opal', '#8fb7e8', '#ffd9f4', '#59456e'], ['Star', '#6a5ae0', '#d7ccff', '#2c2452'], ['Dragon', '#e0521f', '#ffd24a', '#5a1620'], ['Crown', '#ffd34d', '#fffbe0', '#8e2438'],
    ['Coral', '#ff8a70', '#ffd0bd', '#2f7f8a'], ['Clockwork', '#b98a3c', '#f2d38a', '#4a3a30'], ['Thorn', '#4f7a34', '#a8d070', '#5a2f4a'], ['Frost', '#9fdcf2', '#ffffff', '#35548a'], ['Obsidian', '#2c2438', '#8a78b8', '#6a2a3a'], ['Storm', '#5a78c8', '#fff27a', '#2a2f52'],
    ['Moon', '#cdd6f2', '#ffffff', '#3c3f78'], ['Sun', '#ffb52a', '#fff3a8', '#a33a1a'], ['Phoenix', '#f0562a', '#ffd24a', '#7a1a2a'], ['Comet', '#58c8d8', '#eaffff', '#26315f'], ['Void', '#3a1f5c', '#c86bff', '#1a1230'], ['Worldroot', '#7a5230', '#8fe06a', '#3c5a2a'],
  ];
  U.TIERS = U.SHOVELS.length;
  U.POWER = 2.01; U.FIRST = 0.7;                     // each kind digs this many times harder than the one before, and the first this hard
  U.ENERGY = 8;                                       // hits a shovel has in one drop
  U.BUY = { base: 10, grow: 1.48, rare: 0.45, last: 20 };      // price by your best kind (each better kind adds 48%; it was 120%); each kind is this much rarer than the one before; only the last 20 kinds you have had are sold
  U.SPEED = { from: 3, to: 4, wait: 0.6, ease: 0.6 };  // holding the speed button: starts at 3 times, then eases into 4 times
  // (K6-L) Combo: merge again within `gap` seconds of your last merge and the combo grows. Every merge after the first pays
  // `share` of the new shovel's melt worth for each step of the combo, up to `max` steps (so x2 pays 0.25, x6 and on 1.25).
  U.COMBO = { gap: 2.5, share: 0.25, max: 5 };
  // (K6-R) Quick merge: once this many sites are cleared, Shift + click on a shovel merges it into the nearest one like it
  U.QUICK = 5;
  U.MELT = 0.4;                                       // share of the price you get back, for each unit of worth
  U.UP = {
    shelf: { name: 'Bigger shelf', tip: '1 more place', base: 9, grow: 2.27, max: 10, each: 1 }, // (K6-W: one place a time, 10 times, still up to 20 places; was 5 a time for 400 then 24000. PROVISIONAL)
    grip: { name: 'Sturdy grips', tip: '1 more hit for every shovel', base: 120, grow: 4.2, max: 8 },
    luck: { name: 'Lucky barrow', tip: 'Better shovels turn up more often', base: 250, grow: 5.5, max: 6, rare: 0.025 },
  };
  U.UPS = Object.keys(U.UP);
  // the ground: how tough next to soil, coins next to its toughness, how often (from depth 0 to 1)
  U.GROUND = {
    soil: { name: 'Soil', hp: 1, coin: 1, w: [60, 20] }, clay: { name: 'Clay', hp: 1.4, coin: 1.05, w: [20, 25] }, slate: { name: 'Slate', hp: 2, coin: 1.1, w: [8, 28] }, root: { name: 'Old roots', hp: 0.7, coin: 1, w: [8, 3] },
    copper: { name: 'Copper vein', hp: 1.6, coin: 2.2, w: [4, 7] }, shell: { name: 'Fossil', hp: 1.8, coin: 3, w: [1.5, 6] }, garnet: { name: 'Garnets', hp: 2.2, coin: 4.5, w: [0.5, 5] }, moon: { name: 'Moonstone', hp: 2.6, coin: 8, w: [0, 2.5] },
    iron: { name: 'Ironstone', hp: 4, coin: 0.8, w: [0, 0] },
    urn: { name: 'Royal urn', hp: 1.2, coin: 12, w: [1.2, 1.6] }, amber: { name: 'Amber', hp: 1.6, coin: 1, w: [0.9, 1.2] }, // amber: a free shovel is stuck inside
  };
  U.KINDS = Object.keys(U.GROUND);
  // every site is harder than the one before it, by more and more: grow, then growMore for each site after that
  U.SITE = { rows: 8, more: 1, most: 22, hp: 1.6, grow: 2.7, growMore: 0.24, deep: 1.6, deepMore: 0.12, coin: 0.5, poorer: 0.965, coffer: 3.5, cofferMore: 0.4, prize: 14, scrap: 0.5, amber: 1 }; // amber: at most this many in a site
  U.HARD = { from: 1, more: 5, most: 40, dry: 0.93 }; // ironstone: from this site on, this much likelier each site; and gems and amber this much rarer
  // poorer: coins for the same work, each site; scrap: share of a cracked block's coins you get when it did not break. deep: the bottom is this much tougher; prize: a coffer's coins
  U.SITES = ['The Herb Garden', 'The Old Well', 'The Wine Cellar', 'The Crypt', 'The Sunken Chapel', 'The Root Hall', 'The Forgotten Vault', 'The Dragon’s Larder', 'The First Keep', 'The Heart of the Hill'];
  U.FALL = { g: 34, bounce: 6.2, first: 2.2, gap: 1.1, max: 24 }; // rows a second, and so on
})(typeof window !== 'undefined' ? window : globalThis);
