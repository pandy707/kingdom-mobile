/* Reef Keepers - the numbers: the reef grid, the critters you place, the sludge that comes, and the 8 tides.
   Every number here is PROVISIONAL (first guesses, tuned by play). Plain script: sets window.RK (short name RK). */
(function (root) {
  'use strict';
  const RK = root.RK = root.RK || {};

  RK.W = 320; RK.H = 180; RK.DT = 1 / 60;
  // the sand grid in the 320 x 180 picture: 5 rows of 9 squares
  RK.GRID = { rows: 5, cols: 9, x0: 48, y0: 38, tw: 26, th: 27 };
  RK.SPAWN_X = 300;   // sludge comes in here (the sunken barrels, right)
  RK.GATE_X = 40;     // a row's Giant Clam Gate snaps when sludge gets this far
  RK.HOME_X = 30;     // sludge here with no gate left: the castle is reached, the tide is lost

  // pearls: the money. Some float up by themselves; Pearl Oysters grow more.
  RK.PEARL = { value: 25, sky: 10, skyFirst: 4, life: 9, autoGrab: 0.8, oyster: 22, oysterFirst: 7, grabR: 9 };

  // critters. cost in pearls, hp, cool = seconds before the card can be used again.
  RK.CRIT = {
    clam: { name: 'Clam Cannon', cost: 50, hp: 300, cool: 7.5, fire: 1.4, dmg: 20, speed: 120,
      about: 'Spits hard bubbles down its row. Cheap and steady.' },
    oyster: { name: 'Pearl Oyster', cost: 25, hp: 300, cool: 7.5,
      about: 'Grows a pearl now and then. Pearls pay for critters.' },
    urchin: { name: 'Urchin Wall', cost: 50, hp: 4000, cool: 25, poke: 10,
      about: 'A big, spiky wall. Sludge that bites it gets poked.' },
    anemone: { name: 'Anemone', cost: 75, hp: 300, cool: 15, fire: 1.6, dmg: 12, reach: 1.6, slow: 0.5, slowFor: 3,
      about: 'Stings all sludge close by and slows it down.' },
    kelp: { name: 'Kelp Catapult', cost: 100, hp: 300, cool: 10, fire: 2.8, dmg: 40, speed: 110,
      about: 'Flings pebbles up and over shields.' },
    puffer: { name: 'Puffer Pop', cost: 125, hp: 300, cool: 35, fuse: 1, dmg: 1800, once: true,
      about: 'One use. Puffs up and bursts over a 3 by 3 patch.' },
  };
  RK.CRIT_IDS = ['clam', 'oyster', 'urchin', 'anemone', 'kelp', 'puffer'];

  // sludge. speed in px a second (a square is 26 px), bite = damage a second, w = how many 'points' it costs a wave.
  RK.FOE = {
    blob: { name: 'Sludge Blob', hp: 200, speed: 5.2, bite: 50, w: 1, about: 'The plain walker. Slow and gloopy.' },
    cancrab: { name: 'Can Crab', hp: 200, can: 400, speed: 5.2, bite: 50, w: 2, about: 'Hides behind a tin can. Bubbles bounce off it.' },
    eel: { name: 'Oil Eel', hp: 300, speed: 9, bite: 0, swim: true, w: 2, about: 'Swims right over critters. Stop it before the castle.' },
    barrel: { name: 'Barrel Brute', hp: 1400, speed: 3.6, smash: 1.3, smashDmg: 1000, w: 5, about: 'Huge and slow. Squashes critters flat.' },
  };
  RK.FOE_IDS = ['blob', 'cancrab', 'eel', 'barrel'];

  // the tides. trickle: sludge that comes one by one, gap seconds apart (from first); flags: the two big waves (how many);
  // mix: how likely each kind is; gets: the critter you earn for winning it.
  RK.TIDES = [
    { n: 1, name: 'Sunny Shallows', first: 22, gap: 10, trickle: 9, flags: [4, 7], mix: { blob: 1 }, gets: 'urchin' },
    { n: 2, name: 'Clownfish Corner', first: 20, gap: 9, trickle: 11, flags: [6, 9], mix: { blob: 1 }, gets: 'anemone' },
    { n: 3, name: 'Tin Can Alley', first: 20, gap: 9, trickle: 12, flags: [6, 10], mix: { blob: 1, cancrab: 0.35 }, gets: 'kelp' },
    { n: 4, name: 'Oily Trench', first: 18, gap: 8.5, trickle: 13, flags: [7, 11], mix: { blob: 1, cancrab: 0.3, eel: 0.25 }, gets: 'puffer' },
    { n: 5, name: 'Barrel Drop', first: 18, gap: 8.5, trickle: 14, flags: [8, 12], mix: { blob: 1, cancrab: 0.3, eel: 0.2, barrel: 0.12 } },
    { n: 6, name: 'Murky Middle', first: 16, gap: 8, trickle: 16, flags: [9, 13], mix: { blob: 1, cancrab: 0.4, eel: 0.3, barrel: 0.14 } },
    { n: 7, name: 'Sludge Storm', first: 16, gap: 7.5, trickle: 17, flags: [10, 15], mix: { blob: 1, cancrab: 0.45, eel: 0.35, barrel: 0.18 } },
    { n: 8, name: 'The Big Spill', first: 15, gap: 7, trickle: 18, flags: [11, 16], mix: { blob: 1, cancrab: 0.5, eel: 0.4, barrel: 0.22 } },
  ];
  RK.START_PEARLS = 50;
  RK.STARTER = ['clam', 'oyster']; // what tide 1 starts with; each tide won adds its 'gets'
  RK.SPEEDS = [1, 2];

  // skins (K8-Q): other looks for each critter and for the pearls. Win tides to earn starfish; spend them on skins.
  // The first skin of each kind is the one you start with. price = starfish; unlock = earned by playing, free.
  RK.STARS = { first: (n) => 2 + n, again: 1 };   // a tide's first win gives 2 + its number; winning it again gives 1
  RK.SKIN_KINDS = ['pearl', 'clam', 'oyster', 'urchin', 'anemone', 'kelp', 'puffer'];
  RK.SKINS = {
    pearl: [{ id: 'sea', name: 'Sea Glass' }, { id: 'rose', name: 'Rose', price: 3 }, { id: 'gold', name: 'Gold', price: 6 }, { id: 'ruby', name: 'Red Pearl', price: 8 },
      { id: 'opal', name: 'Opal', unlock: { grabbed: 300 } }, { id: 'black', name: 'Black Pearl', unlock: { all: 1 } }],
    clam: [{ id: 'sunset', name: 'Sunset Scallop' }, { id: 'lagoon', name: 'Lagoon', price: 4 }, { id: 'tiger', name: 'Tiger', price: 6 }, { id: 'berry', name: 'Strawberry', price: 6 },
      { id: 'candy', name: 'Candy', price: 8 }, { id: 'royal', name: 'Royal', price: 12 }, { id: 'neon', name: 'Neon Night', unlock: { perfect: 1 } }],
    oyster: [{ id: 'nacre', name: 'Mother of Pearl' }, { id: 'amethyst', name: 'Amethyst', price: 4 }, { id: 'coral', name: 'Coral', price: 4 }, { id: 'barnacle', name: 'Barnacle Rock', price: 5 },
      { id: 'rainbow', name: 'Rainbow Shell', price: 6 }, { id: 'golden', name: 'Golden', price: 10 }, { id: 'galaxy', name: 'Starry Night', unlock: { tide: 6 } }],
    urchin: [{ id: 'purple', name: 'Purple Spikes' }, { id: 'starfire', name: 'Sea Fire', price: 4 }, { id: 'frost', name: 'Frost', price: 6 }, { id: 'lava', name: 'Lava', unlock: { tide: 5 } }],
    anemone: [{ id: 'pink', name: 'Coral Pink' }, { id: 'sunny', name: 'Lime Glow', price: 4 }, { id: 'glow', name: 'Deep Glow', price: 6 }, { id: 'midnight', name: 'Midnight', unlock: { tide: 7 } }],
    kelp: [{ id: 'green', name: 'Green Kelp' }, { id: 'autumn', name: 'Rust Kelp', price: 4 }, { id: 'golden', name: 'Golden Kelp', price: 6 }, { id: 'ghost', name: 'Ghost Kelp', unlock: { perfect: 1 } }],
    puffer: [{ id: 'yellow', name: 'Yellow Puff' }, { id: 'blue', name: 'Blue Puff', price: 4 }, { id: 'spotty', name: 'Pink Puff', price: 5 }, { id: 'gold', name: 'Gold Puff', unlock: { all: 1 } }],
  };

  RK.TUNE = { bpm: 96, lead: { type: 'triangle', vol: 0.05, filter: 2400 }, bass: { type: 'sine', vol: 0.14 }, style: 'arp',
    chords: [['D3', 'A3', 'D4', 'F4'], ['A2', 'E3', 'A3', 'C4'], ['B2', 'F3', 'B3', 'D4'], ['G2', 'D3', 'G3', 'B3']] };
})(globalThis);
