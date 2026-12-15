/* Creasefall - every number and name in one place. All PROVISIONAL. No rules and no drawing here. */
(function (root) {
  'use strict';
  const C = root.CRF = root.CRF || {};

  C.FIELD = { w: 840, h: 320, gutter: 60 };         // gutter: half as wide as the river
  C.LINES = ['back', 'middle', 'front'];
  C.LINE_X = { back: 90, middle: 200, front: 310 }; // how far from your own edge
  C.SEALS = 4; C.PICKS = 3; C.HAND = 3; C.DECK = 4; C.DECK_MIN = 3; // a squad is 3 or 4 troops
  C.SWAPS = 2;                                      // times a match you can turn your pages over for new ones
  C.RALLY = { time: 4, dmg: 1.3, speed: 1.35 };     // once a round: your troops hit harder and walk faster for a while
  C.BEHIND = 2;                                     // this many seals behind: a fourth page (Errata)
  C.GILT = { from: 6, chance: 0.5 };                // gilt pages: twice as many troops
  C.NOTE = { from: 2, chance: 0.35 };
  C.FOLD = { hp: 1.6, dmg: 1.3, chance: 0.6 };      // a Level Up
  C.TIME = 25;                                      // seconds to choose
  C.FRAY = { from: 16, rate: 0.02 };                // after this long the paper frays, faster and faster, so fights end
  C.MAX_ROUNDS = 12;
  C.BIND = 3;
  // hp, dmg, range, speed, every (seconds), n (how many on a page), line (where it likes to stand)
  C.UNITS = {
    bear: { name: 'Tower Guard', job: 'Shield', tip: 'Blocks the first hit', trick: 'Blocks the first two hits', hp: 98, dmg: 8.2, range: 44, speed: 40, every: 1, n: 3, line: 'front', dodge: 1, dodgeUp: 2 },
    wasp: { name: 'Royal Falcons', job: 'Swarm', tip: 'Swoop down in a flock', trick: 'Strike half as often again', hp: 34, dmg: 6.3, range: 32, speed: 64, every: 0.7, n: 5, line: 'front', fly: true },
    heron: { name: 'Longbow Archer', job: 'Archer', tip: 'Shoots across the page', trick: 'Arrows burst and hit more', hp: 32, dmg: 6.6, range: 290, speed: 32, every: 1.1, n: 3, line: 'back', burst: 40, share: 0.3 },
    duck: { name: 'Moat Duck', job: 'Flock', tip: 'Swims rivers at full speed', trick: 'Ducks under the first two hits', hp: 55, dmg: 7.6, range: 32, speed: 56, every: 0.8, n: 5, line: 'front', swim: true, dodgeUp: 2 },
    moth: { name: 'Abbey Monk', job: 'Healer', tip: 'Heals torn friends nearby', trick: 'Heals two at once', hp: 91, dmg: 7, range: 170, speed: 36, every: 1, n: 1, line: 'middle', heal: 13.7 },
    fox: { name: 'Storm Griffin', job: 'Diver', tip: 'Flies at archers and monks', trick: 'Heals itself when it wins', hp: 74, dmg: 17, range: 42, speed: 96, every: 0.9, n: 2, line: 'middle', fly: true },
    boar: { name: 'Forge Smith', job: 'Smasher', tip: 'Hammers a ring of ground', trick: 'A wider ring that dazes', hp: 105, dmg: 13.3, range: 50, speed: 44, every: 1.2, n: 1, line: 'front', ring: 60 },
    eel: { name: 'Chain Jailer', job: 'Binder', tip: 'Chains one rival for 3 seconds', trick: 'Chains two', hp: 111, dmg: 15, range: 120, speed: 44, every: 1, n: 1, line: 'middle', rest: 6 },
    stag: { name: 'Banner Captain', job: 'Grower', tip: 'Grows bolder when a friend folds', trick: 'Twice as much courage', hp: 154, dmg: 18, range: 48, speed: 48, every: 0.9, n: 1, line: 'middle', antlers: 12 },
  };
  // (K6-E: everyone has 30% less health than before, and heals and courage mend 30% less, so fights are shorter but as even)
  C.SPEEDS = [1, 2, 4];                             // how fast a match can run
  C.IDS = Object.keys(C.UNITS);
  C.ANTLER = { hp: 8.4, dmg: 0.08 };                 // each bit of courage (antlers, in the code) mends this much and adds this share of damage
  C.NOTES = {
    blot: { name: 'Ink Blot', tip: ['Rivals start the', 'fight stuck for 2 s'], time: 2 },
    bold: { name: 'Underline', tip: ['Your troops hit 30%', 'harder this round'], dmg: 1.3 },
    cover: { name: 'Dust Jacket', tip: ['Your troops are 25%', 'tougher this round'], hp: 1.25 },
    gust: { name: 'Flick Through', tip: ['Your troops walk', 'twice as fast'], speed: 2 },
    mark: { name: 'Bookmark', tip: ['Your first 3 to fold', 'stand up again'], n: 3 },
  };
  C.NOTE_IDS = Object.keys(C.NOTES);
  C.SPREADS = [
    { id: 'meadow', name: 'the meadow', rule: 'Plain ground. Nothing changes.' },
    { id: 'river', name: 'the river', rule: 'Walkers wade at half speed. Ducks swim.' },
    { id: 'maze', name: 'the hedge maze', rule: 'Hedges halve how far Archers see.' },
    { id: 'night', name: 'the starry night', rule: 'Fliers hit a quarter faster.' },
  ];
  // the road: a table of contents. Win three pages to finish a chapter.
  C.CHAPTERS = [
    { name: 'The Abbey', page: 3, level: 'easy', deck: ['bear', 'duck', 'heron'], spread: 0, gives: 'boar' },
    { name: 'A River of Ink', page: 11, level: 'easy', deck: ['heron', 'duck', 'boar', 'bear'], spread: 1, gives: 'moth' },
    { name: 'The King’s Forest', page: 18, level: 'medium', deck: ['wasp', 'heron', 'moth', 'bear'], spread: 2, gives: 'wasp' },
    { name: 'The Night Spread', page: 27, level: 'medium', deck: ['duck', 'fox', 'wasp', 'boar'], spread: 3, gives: 'fox' },
    { name: 'Monk and Candle', page: 36, level: 'medium', deck: ['moth', 'heron', 'wasp', 'eel'], spread: 3, gives: 'eel' },
    { name: 'The Gilt Edge', page: 44, level: 'hard', deck: ['bear', 'eel', 'boar', 'stag'], spread: 0, gives: 'stag' },
    { name: 'Last Page', page: 60, level: 'hard', deck: ['bear', 'heron', 'eel', 'boar'], spread: 2 },
  ];
  C.PAGES = 3;
  C.START = ['bear', 'heron', 'duck'];              // the troops you begin with; one of them starts every match with a Level Up
  // (K5-Y) what you had before there were Ducks: whoever played then keeps it
  C.OLD = { start: ['bear', 'heron', 'boar', 'moth', 'wasp'], gives: { 0: 'fox', 1: 'eel', 3: 'stag' } };
  C.LEVELS = ['easy', 'medium', 'hard'];
})(typeof window !== 'undefined' ? window : globalThis);
