/* Sandjar - numbers: the sands, boosters, coins, presents, chapters. No drawing here. Every number is PROVISIONAL.
   The levels are in levels.js (made by tools/sj-gen.mjs). */
(function (root) {
  'use strict';
  const SJ = root.SJ = root.SJ || {};
  SJ.CAP = 4;   // a jar holds 4 layers
  SJ.URN = 8;   // the tall urn holds 8, all of its own sand (K6-M: the user's choice)
  // the sands, by the letter levels use: [name, colour, pattern]. Every sand has its own pattern too, for colour blindness.
  SJ.SANDS = {
    a: ['Red', '#d9534a', 'dots'], b: ['Gold', '#f1c232', 'stripes'], c: ['Blue', '#4b6fd6', 'checks'], d: ['Lime', '#8fc93a', 'zigzag'],
    e: ['Rose', '#f29bc4', 'waves'], f: ['Teal', '#3fb3a6', 'rings'], g: ['Plum', '#8a4fb8', 'cross'], h: ['Rust', '#e07a2e', 'bars'],
    i: ['Ivory', '#efe3c4', 'diamonds'], j: ['Coal', '#4a4140', 'grains'],
  };
  SJ.LETTERS = Object.keys(SJ.SANDS);
  SJ.KINDS = { easy: { name: 'Easy', pay: 1 }, normal: { name: 'Normal', pay: 1 }, hard: { name: 'Hard', pay: 3 } }; // Hard: wrapped layers, pays x3
  SJ.BOOST = { per: 3, start: { undo: 0, shake: 0, jar: 0 }, max: 99 }; // 3 of each every level; presents and the shop add to your own stock
  SJ.SHOP = { undo: 60, shake: 90, jar: 120 }; // coins for one more in your stock
  SJ.PAY = { level: 20, jar: 5, replay: 10 }; // first win: (level + jar x sands) x the kind's pay. Again: replay (never x3)
  SJ.GIFTS = [['coins', 150], ['undo', 2], ['shake', 2], ['jar', 1]]; // a present every 5 levels, in this order; chapter ends: coins
  SJ.CHAPTER_GIFT = 400;
  SJ.CHAPTERS = [['Oasis Market', 1, 20], ['Salt Flats', 21, 40], ['Glass Dunes', 41, 60]];
  SJ.HINT = 20;      // seconds with no pour before the hint glows (if it is on)
  SJ.RECORDS = 40;   // records open after this many levels
  SJ.SOLVE = { hint: 150000, shake: 40000, tries: 24 }; // how hard the game looks for a way through, in the browser
  SJ.TIME = { pour: 0.42, lift: 14 };
  // the market's tune: a slow walk in a minor key with a raised step
  SJ.TUNE = { bpm: 84, lead: { type: 'triangle', vol: 0.11 }, bass: { type: 'sine', vol: 0.16 }, style: 'arp',
    chords: [['D3', 'A4', 'D5', 'F5'], ['Eb3', 'G4', 'Bb4', 'Eb5'], ['D3', 'F#4', 'A4', 'D5'], ['C3', 'G4', 'C5', 'Eb5']] };
})(globalThis);
