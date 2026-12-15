/* Kindlewyrm - every number in one place. All PROVISIONAL. No rules and no drawing here. */
(function (root) {
  'use strict';
  const KW = root.KW = root.KW || {};

  KW.BOARD = { w: 360, h: 600, x: 20, col: 64, cols: 5, row: 62, gap: 300, first: 420 }; // row: how tall ice is, gap: from row to row
  KW.HEAD = { half: 10, top: 14, back: 10 };          // half as wide as this, this far in front, this far behind
  KW.MOVE = { speed: 135, perRow: 4, max: 700, mouse: 1700, keys: 640, keysFast: 2 }; // mouse: as fast as the pointer drags it, up to this; // keysFast: keys steer at least this many times the climbing speed
  KW.BUMP = { every: 0.08, fast: 0.045, after: 8 };   // one bump this often, quicker after this many in a row
  KW.HEAT = 3;                                        // every third bump also melts the ice on both sides
  KW.START = { len: 14, perBeacon: 5, most: 44 };     // lanterns at the start, and for each beacon you start from
  KW.EMBER = { at: [110, 165, 220], min: 1, spread: 4, perRow: 0.02, reach: 24 };
  // it gets harder as you climb: each number is (at the foot, more per row, most)
  KW.RAMP = { less3: [0, 0.022, 0.97], less2: [-0.25, 0.014, 0.8], ice: [0.45, 0.012, 0.95], icicle: [0.5, 0.012, 0.95], bare: [0, 0.012, 0.9] }; // the third / second ember missing, a column being ice, a row having an icicle, a charm missing
  KW.ramp = (k, hard) => Math.max(0, Math.min(KW.RAMP[k][2], KW.RAMP[k][0] + hard * KW.RAMP[k][1]));
  KW.ICE = { gateMin: 3, gateGrow: 0.5, gateShare: 0.55, gateTight: 0.03, gateFull: 3.4, rich: 0.28, gateSpread: 12, gateMore: 1.2, partSpread: 8, partMore: 0.9, most: 120 };
  KW.BEACON = { every: 10, reach: 50 };               // every 10th row, lit when you pass this close
  KW.VIEW = 560;                                      // how far ahead the head can see
  KW.SIGHT = 410;                                     // how much of that is on the screen (a Cinder Seed is only spent on ice you can see)
  KW.CHARMS = {
    steam: { name: 'Steam Bell', tip: 'Drift through all ice for 4 seconds', time: 4 },
    flare: { name: 'Flare', tip: 'Embers count double for 8 seconds', time: 8 },
    cinder: { name: 'Cinder Seed', tip: 'Melts half of every block in the next row' },
    lure: { name: 'Moth Lure', tip: 'Embers fly to you for 8 seconds', time: 8 },
    hush: { name: 'Snow Hourglass', tip: 'Climb at half speed for 6 seconds', time: 6 },
    ram: { name: 'Iron Horns', tip: 'Every bump melts 3 layers for 6 seconds', time: 6 },
    wild: { name: 'Wildfire', tip: 'Every bump spreads heat for 8 seconds', time: 8 },
    drum: { name: 'Thaw Drum', tip: 'Clears your column in 2 rows, and all icicles' },
    wick: { name: 'Spare Wick', tip: 'Lights you again when you burn out', own: true }, // own: it uses itself
  };
  KW.CHARM_IDS = ['steam', 'flare', 'cinder', 'lure', 'hush', 'ram', 'wild', 'drum', 'wick']; // (new ones at the end)
  KW.HUSH = 0.5; KW.RAM = 3; KW.DRUM = 2; KW.WICK = 8; KW.LURE = { from: 170, speed: 1100 };
  // Areas, by row (a level counts from how hard it is). wind: the most it pushes sideways; heat: every how many bumps heat spreads;
  // bonus: embers are worth this many more; thieves: frost moths that take lanterns; fog, dark: how far you can see, in pixels.
  KW.AREAS = [
    { id: 'pass', from: 0, name: 'The Lower Pass', tip: 'Quiet ice and good light' },
    { id: 'pines', from: 10, name: 'Whispering Pines', tip: 'The wind pushes you about', wind: 46 },
    { id: 'caves', from: 20, name: 'Crystal Halls', tip: 'Heat spreads every second bump', heat: 2 },
    { id: 'bells', from: 32, name: 'The Drowned Bells', tip: 'Mist hides what is ahead', fog: 300 },
    { id: 'springs', from: 45, name: 'The Warm Springs', tip: 'Embers are worth one more', bonus: 1 },
    { id: 'storm', from: 58, name: 'Storm Shoulder', tip: 'Hard gusts from both sides', wind: 110 },
    { id: 'ruins', from: 75, name: 'Hall of the Old Kings', tip: 'Frost moths steal lanterns', thieves: 2 },
    { id: 'stars', from: 95, name: 'The Star Summit', tip: 'Only your own light to see by', dark: 330, wind: 40 },
  ];
  KW.areaAt = (n) => { let i = 0; KW.AREAS.forEach((a, k) => { if (n >= a.from) i = k; }); return i; };
  KW.MOTH = { reach: 17, sway: 120, tempo: 1.1, at: 165 };
  KW.POUCH = 2;                                       // charms you can carry
  KW.SPARE = 4;                                       // lanterns for a charm that does not fit
  KW.LEVELS = 30;
  KW.LEVEL = { hard: 2, len: 12, lenGrow: 0.7, melt: 0.8, keep: 0.55 }; // melt, keep: shares of what the bots manage
  // ice by thickness: up to this many layers, light side, dark side, number, name
  KW.ICE_KINDS = [
    [5, '#f2fbff', '#bfe9f8', '#1c4a66', 'Frost'], [12, '#b4ecfa', '#69c6e6', '#0e3a58', 'Rime'], [20, '#7ccbf2', '#3a8fd0', '#ffffff', 'Blue ice'],
    [35, '#6a92e6', '#3455b4', '#ffffff', 'Deep ice'], [60, '#7a66c8', '#3d2c86', '#ffffff', 'Old ice'], [Infinity, '#3a2f66', '#15102e', '#ffd98a', 'Black ice'],
  ];
  KW.iceKind = (n) => KW.ICE_KINDS.findIndex((k) => n <= k[0]);
})(typeof window !== 'undefined' ? window : globalThis);
