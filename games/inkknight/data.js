/* Ink Knight (K11-D): numbers and colours only, no drawing, no rules. Everything lives on globalThis.IK.
   A knight runs across the pages of an old book. Lines you draw are solid, but every line costs ink, and ink is your life.
   Ported from the standalone page in "Pixel Game Samples/ink-knight" (same pages, same numbers). */
(function () {
  'use strict';
  const IK = globalThis.IK = globalThis.IK || {};

  IK.VW = 320; IK.VH = 180; IK.DT = 1 / 60;
  IK.GAME = {
    title: 'INK KNIGHT', tag: 'YOUR INK IS YOUR LIFE. DRAW WISELY.',
    // the HOW TO PLAY page inside the game. # is a key, filled in from the player's real keys
    help: ['RUN: A / D OR ARROWS. JUMP: #', 'HOLD LEFT MOUSE AND DRAG TO DRAW', 'LINES ARE SOLID: BRIDGES, RAMPS, WALLS', 'EVERY LINE COSTS INK. INK IS YOUR LIFE', 'RIGHT CLICK OR # RUBS OUT: HALF BACK', 'INKS: 1-4, THE WHEEL, OR # / #', 'POTS REFILL. THE SPILT INK RISES', 'REACH THE BOOKMARK TO END THE PAGE'],
    // (K11-S) the same page for a phone
    helpTouch: ['MOVE WITH YOUR LEFT THUMB. TAP JUMP TO JUMP', 'DRAG A FINGER ON THE PAGE TO DRAW', 'LINES ARE SOLID: BRIDGES, RAMPS, WALLS', 'EVERY LINE COSTS INK. INK IS YOUR LIFE', 'TAP RUB OUT, THEN A LINE: HALF BACK', 'TAP A COLOR AT THE TOP TO CHANGE INK', 'POTS REFILL. THE SPILT INK RISES', 'REACH THE BOOKMARK TO END THE PAGE'],
  };

  /* ---------- inks: each bends a rule ---------- */
  // cost is ink per pixel of line drawn. PROVISIONAL: untuned guesses.
  IK.INKS = [
    { id: 'black', name: 'BLACK', cost: 0.30 },                       // plain solid line. bookworms eat it, fire runs along it
    { id: 'red', name: 'RED', cost: 0.40, life: 7 },                  // burns enemies, lights black lines like a fuse, burns away
    { id: 'blue', name: 'BLUE', cost: 0.20, life: 14 },               // water, not solid: things float up, the knight swims up
    { id: 'gold', name: 'GOLD', cost: 0.60 },                         // double cost: never eaten, never burnt, never erased
  ];
  IK.M = { PAPER: 1, BLACK: 2, RED: 3, GOLD: 4, WATER: 5 };
  IK.GAP = 2;                          // px between line points
  IK.KW = 7; IK.KH = 11;               // the knight's box
  IK.PHYS = { run: 72, jump: 205, grav: 560, swimUp: 520, float: 160 }; // PROVISIONAL
  IK.DMG = { blot: 15, worm: 12, wasp: 18, drop: 10 };                 // PROVISIONAL ink lost per hit
  IK.POT = 35; IK.STOMP = 6; IK.WELL0 = 100; IK.WELL_UP = 25;          // PROVISIONAL

  /* ---------- the pages (hand made). PROVISIONAL: flood speeds, delays, pot and enemy places are untuned guesses.
     blocks: [x, y, w, h, look] look: t text, h heading/bold column, f framed picture
     en: [kind, x, y]  pots / seals: [x, y]  drips: x of ink stains on the top edge  exit: the bookmark  flood: px a second ---------- */
  IK.PAGES = [
    { name: 'THE FIRST LINE', w: 960, h: 240, flood: 3, delay: 7, start: [24, 173], exit: [935, 78],
      blocks: [[0, 184, 170, 56, 't'], [250, 190, 110, 50, 't'], [360, 140, 70, 100, 'h'], [430, 140, 90, 100, 't'], [610, 170, 130, 70, 't'], [740, 110, 70, 130, 'h'], [810, 110, 60, 130, 't'], [900, 92, 60, 148, 'f']],
      en: [['blot', 670, 163]], pots: [[475, 130], [700, 160], [840, 100]], seals: [[565, 100], [205, 120], [775, 70]], drips: [] },
    { name: 'MARGINALIA', w: 1200, h: 270, flood: 3.5, delay: 6, start: [20, 189], exit: [1172, 78],
      blocks: [[0, 200, 140, 70, 't'], [210, 210, 120, 60, 't'], [400, 180, 100, 90, 'f'], [560, 150, 80, 120, 't'], [700, 190, 140, 80, 't'], [840, 120, 40, 150, 'h'], [880, 120, 120, 150, 't'], [1060, 92, 140, 178, 't'], [560, 62, 80, 12, 'h']],
      en: [['worm', 270, 205], ['worm', 590, 145], ['blot', 760, 184], ['worm', 930, 115]], pots: [[450, 170], [800, 180], [960, 110]], seals: [[600, 50], [300, 150], [1030, 40]], drips: [] },
    { name: 'THE DEEP WELL', w: 480, h: 600, flood: 4.5, delay: 5, start: [40, 559], exit: [432, 70],
      blocks: [[0, 0, 20, 600, 'h'], [460, 0, 20, 600, 'h'], [20, 570, 440, 30, 't'], [20, 490, 140, 14, 't'], [300, 430, 160, 14, 't'], [20, 360, 120, 14, 't'], [280, 290, 180, 14, 't'], [180, 220, 120, 14, 'f'], [20, 150, 140, 14, 't'], [330, 92, 130, 14, 't'], [232, 124, 34, 10, 'h']],
      en: [['blot', 60, 354], ['worm', 360, 285], ['blot', 80, 144]], pots: [[400, 420], [240, 210], [120, 480], [60, 140], [330, 280], [100, 560]], seals: [[240, 520], [440, 278], [249, 112]], drips: [240] },
    { name: 'THE WASP NEST', w: 1300, h: 300, flood: 4, delay: 6, start: [20, 219], exit: [1272, 90],
      blocks: [[0, 230, 150, 70, 't'], [280, 170, 30, 130, 'h'], [450, 200, 120, 100, 't'], [570, 140, 50, 160, 'h'], [620, 140, 160, 160, 't'], [920, 180, 120, 120, 'f'], [1040, 110, 40, 190, 'h'], [1080, 110, 220, 190, 't']],
      en: [['worm', 285, 165], ['wasp', 510, 140], ['worm', 660, 135], ['worm', 740, 135], ['wasp', 850, 100], ['wasp', 1150, 60]], pots: [[520, 190], [700, 130], [980, 170], [295, 160], [760, 130]], seals: [[295, 120], [850, 60], [1000, 60]], drips: [] },
    { name: 'FOOTNOTES', w: 1500, h: 330, flood: 4.5, delay: 5, start: [20, 139], exit: [1462, 90],
      blocks: [[0, 150, 120, 180, 'h'], [180, 220, 100, 110, 't'], [330, 260, 120, 70, 't'], [500, 200, 60, 130, 'h'], [560, 240, 140, 90, 't'], [760, 180, 100, 150, 'f'], [900, 140, 40, 190, 'h'], [940, 240, 180, 90, 't'], [1150, 180, 110, 150, 't'], [1300, 110, 200, 220, 't'], [1020, 170, 60, 10, 'h']],
      en: [['blot', 220, 214], ['worm', 380, 255], ['wasp', 630, 170], ['blot', 800, 174], ['worm', 980, 235], ['worm', 1080, 235], ['wasp', 1030, 120]], pots: [[400, 250], [820, 170], [1210, 170], [1350, 100], [620, 230], [1000, 230]], seals: [[1050, 158], [530, 150], [1235, 60]], drips: [420, 640, 1060] },
    { name: 'THE LAST PAGE', w: 1400, h: 360, flood: 5, delay: 5, start: [20, 309], exit: [1372, 60],
      blocks: [[0, 320, 140, 40, 't'], [200, 290, 100, 70, 't'], [360, 250, 80, 110, 'f'], [500, 280, 120, 80, 't'], [680, 210, 60, 150, 'h'], [740, 210, 120, 150, 't'], [920, 170, 80, 190, 't'], [1060, 130, 60, 230, 'h'], [1120, 130, 100, 230, 't'], [1280, 80, 120, 280, 't']],
      en: [['blot', 240, 284], ['worm', 400, 245], ['wasp', 560, 200], ['worm', 780, 205], ['blot', 820, 204], ['wasp', 1000, 80], ['worm', 1160, 125], ['wasp', 1300, 30]], pots: [[560, 270], [960, 160], [1200, 120], [300, 200]], seals: [[430, 180], [820, 120], [1170, 60]], drips: [260, 540, 800, 1000, 1180] },
  ];
  IK.EN = /* PROVISIONAL speeds */ { blot: { w: 9, h: 6, sp: 16 }, worm: { w: 11, h: 5, sp: 12 }, wasp: { w: 9, h: 7, sp: 52 } };
  IK.SEALS_ALL = IK.PAGES.reduce((s, p) => s + p.seals.length, 0); // 18

  /* ---------- the writing desk. PROVISIONAL: seal costs are untuned ---------- */
  IK.ITEMS = [
    { k: 'fine', name: 'FINE NIB', cost: [4], d: ['EVERY LINE COSTS', '25% LESS INK'] },
    { k: 'broad', name: 'BROAD NIB', cost: [3], d: ['THICK LINES. WORMS', 'CHEW THEM SLOWLY'] },
    { k: 'well', name: 'BIG WELL', cost: [3, 5], d: ['+25 INK IN YOUR', 'WELL. TWO SIZES'] },
    { k: 'cape', name: 'CAPE', cost: [], d: ['A NEW CAPE FOR', 'EVERY PAGE DONE'] },
  ];
  IK.BONUS_PER = 30; // PROVISIONAL: a seal for every 30 ink left when a page is done the first time

  // what the game keeps between plays (besides settings): pages done, seals, upgrades, the cape, seals found on each page (bits), best times
  IK.DATA0 = { done: 0, seals: 0, well: 0, fine: 0, broad: 0, cape: 0, found: [0, 0, 0, 0, 0, 0], best: [0, 0, 0, 0, 0, 0], deaths: 0, sel: 0, burnt: 0, squashed: 0 };

  /* ---------- colours: one ramp a family [dark, main, light] ---------- */
  IK.INKC = [['#0c0a18', '#2a2446', '#6a62a0'], ['#5a0a0e', '#d0302a', '#ff9a7a'], ['#1a3a8a', '#3a7ae0', '#b0e0ff'], ['#7a4a08', '#e8b020', '#fff2a8']];
  IK.INK_TAG = ['PLAIN LINE', 'BURNS FOES', 'SWIM UP IT', 'LASTS. 2X'];
  IK.CAPES = [['EMERALD', ['#0e5a3a', '#22a066', '#8ae8b8']], ['CRIMSON', ['#6a1020', '#c8283a', '#ff9aa8']], ['ROYAL', ['#1a2a7a', '#3a5ae0', '#a8c0ff']], ['SAFFRON', ['#8a4a08', '#e89a1a', '#ffe0a0']], ['MIDNIGHT', ['#141030', '#3a2e78', '#8a7ae0']], ['ROSE', ['#7a1a5a', '#e04aa8', '#ffc0e8']], ['GILT', ['#7a5a10', '#d8b030', '#fff4b0']]];
  IK.STEEL = ['#4a5068', '#a0a8bc', '#e4e8f2'];
  IK.BLOT = ['#0c0a1c', '#2a2448', '#5c5490']; IK.WORM = ['#8a3a3a', '#e08a6a', '#ffd0b0']; IK.WASP = ['#5a5448', '#b8b0a0', '#efe8d6']; IK.WAX = ['#6a0a1a', '#c0283a', '#ff9aa0'];
  IK.INK_ROWS = ['#ffffff', '#e6e4ff', '#b8b0f0', '#8a7ad8', '#6450b8', '#463090', '#2c1c64']; IK.INK_SH = '#0a0614';
  IK.PAPERS = {
    old: { c: ['#c9b486', '#d5c296', '#e0d0a8'], rule: '#9cb0bc', margin: '#c4827a', fox: '#b0905c' },
    cream: { c: ['#ddd2b6', '#e8dec6', '#f2ebd8'], rule: '#a6bcd2', margin: '#d69486', fox: '#c8b48a' },
    graph: { c: ['#d0cbb2', '#dad6c0', '#e4e0cc'], rule: '#98b8ae', margin: '#c4827a', fox: '#b8ac86', grid: true },
  };
  // the panels: deep sepia with a parchment edge
  IK.PANEL = { edge: '#8a7658', fill: 'rgba(26,16,14,0.92)' };
  IK.NOTES = [ // pencil notes on the pages (looks only)
    [[172, 150, 'DRAW A BRIDGE'], [182, 160, 'V'], [292, 160, 'A RAMP?'], [520, 116, 'SEAL! ->'], [846, 72, 'BOOKMARK ->']],
    [[200, 178, 'WORMS EAT INK'], [380, 150, 'RED BURNS THEM'], [690, 160, 'FIRE RUNS ALONG BLACK']],
    [[40, 540, 'BLUE INK: SWIM UP'], [300, 400, 'HOLD JUMP'], [200, 260, 'UP UP UP']],
    [[160, 200, 'GOLD STAYS PUT'], [460, 170, 'WASPS HATE WALLS'], [790, 110, 'BOX THEM IN']],
    [[130, 130, 'MIND THE DRIPS'], [570, 210, 'A ROOF IS AN UMBRELLA'], [1180, 140, 'NEARLY']],
    [[150, 300, 'THE LAST PAGE'], [700, 180, 'NO SPARE INK'], [1230, 60, 'THE END ->']],
  ];
  // a little minuet in D minor (0 = a rest), one note every 0.26 s
  IK.TUNE = [294, 0, 349, 440, 0, 392, 349, 330, 294, 0, 220, 262, 294, 0, 330, 349, 330, 0, 294, 262, 220, 0, 262, 294];
  IK.MUSIC_VOL = 4; // PROVISIONAL (hub port): the hub's music bus is quieter than the standalone page's, so the tune's notes are this many times louder
})();
