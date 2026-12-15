/* Tidebound 1 - data: the deck, ship parts, crew traits, voyage stops, enemy ships. No DOM (the tests load it in Node).
   Every number here is PROVISIONAL and meant to be tuned. Tidebound is the user's own design (K4-A: first stage). */
(function (root) {
  'use strict';
  const TB = root.TB || (root.TB = {});

  // The deck, seen from above with the bow (front) at the top. '#' = deck you can build on, '.' = no deck, 'H' = the helm
  // (fixed). Row 0 is the bow, row 7 the stern.
  TB.DECK = ['.###.', '#####', '#####', '#####', '#####', '#####', '#####', '##H##'];
  TB.DECK_W = 5; TB.DECK_H = 8;

  // Parts you place on the deck (one square each). weight slows the ship; sail = speed; cannon = fires out of the side it
  // sits on (only on the left or right edge of the deck); hold = loot it can carry; beds = crew it sleeps; food = food
  // used a day (x, with a galley); heal = crew health back a day; repair = hull back a day (and a little in battle).
  TB.PARTS = {
    sail:    { name: 'Sail', cost: 60, weight: 2, sail: 1, hp: 30, info: 'More speed. Works best with the wind behind you.' },
    cannon:  { name: 'Cannon', cost: 80, weight: 3, edge: true, dmg: 11, info: 'Fires out of the side it sits on. Left or right edge only.' },
    cargo:   { name: 'Cargo hold', cost: 40, weight: 1, hold: 8, info: 'Room for 8 crates of loot.' },
    bunk:    { name: 'Bunk', cost: 35, weight: 1, beds: 1, info: 'A bed for one more crew member.' },
    galley:  { name: 'Galley', cost: 70, weight: 2, food: 0.7, heal: 8, info: 'Food lasts longer, and the crew heal a little each day.' },
    bench:   { name: 'Repair bench', cost: 90, weight: 2, repair: 6, info: 'The carpenter mends the hull each day, and slowly in battle.' },
  };
  TB.PART_LIST = ['sail', 'cannon', 'cargo', 'bunk', 'galley', 'bench'];
  TB.SELL_BACK = 0.5; // selling a part gives this share of its cost back (moving one is free)

  // The ship as a whole. speed: (thrust + perSail x sails) / (0.5 + weight / weightK) px a second; turn: rad a second.
  TB.SHIP = { baseWeight: 8, thrust: 20, perSail: 22, weightK: 40, turn: 1.35, turnWeightK: 60, hull: 120, length: 64, beam: 24,
    helmWeight: 2, lootWeight: 0.25, foodPerCrew: 1, accel: 26 };

  // A new captain's ship and purse.
  TB.START = {
    gold: 150, food: 10,
    layout: [['sail', 2, 2], ['sail', 2, 5], ['cannon', 0, 4], ['cannon', 4, 4], ['cargo', 1, 3], ['bunk', 3, 3]], // [part, col, row]
    crew: 2,
  };
  TB.PORT = { foodPrice: 2, repairPrice: 1, hire: 40, wage: 10, greedyWage: 20, recruits: 3 };

  // Crew. Skills go 0..1 and grow by doing (gun when their side fires, sail every day at sea, carp when they repair).
  // Traits change how they work and live. Each recruit has 1-2.
  TB.TRAITS = {
    brave:    { name: 'Brave', info: '+15% cannon damage on their side.' },
    steady:   { name: 'Steady', info: 'Aims straighter.' },
    quick:    { name: 'Quick', info: 'Reloads faster.' },
    clumsy:   { name: 'Clumsy', info: 'Repairs 30% slower.' },
    hardy:    { name: 'Hardy', info: 'Eats less and heals faster.' },
    greedy:   { name: 'Greedy', info: 'Wants double wages.' },
    keen:     { name: 'Keen-eyed', info: 'Finds more in wrecks, and spots trouble sooner.' },
    seasick:  { name: 'Seasick', info: 'Learns sailing slowly.' },
  };
  TB.TRAIT_LIST = Object.keys(TB.TRAITS);
  TB.LEARN = { gun: 0.02, sail: 0.012, carp: 0.025 };
  TB.SKILL_WORDS = [[0.75, 'Expert'], [0.5, 'Skilled'], [0.25, 'Able'], [0, 'Novice']];
  // names for new crew (made from these parts, so no two crews read the same)
  TB.NAMES = { first: ['Ada', 'Bram', 'Cora', 'Dov', 'Esk', 'Finn', 'Greta', 'Hal', 'Ines', 'Jory', 'Kit', 'Lio', 'Mags', 'Nell', 'Oren', 'Pim', 'Quill', 'Rosa', 'Sol', 'Tam', 'Una', 'Vik', 'Wren', 'Yara'],
    last: ['Brine', 'Cask', 'Dunmore', 'Fathom', 'Gale', 'Hook', 'Keel', 'Lantern', 'Marsh', 'Netter', 'Oakum', 'Pike', 'Reef', 'Saltby', 'Tarr', 'Wake'] };

  // A voyage: `layers` rows of stops (2-3 each), then the boss. Each stop is a day at sea.
  TB.VOYAGE = { layers: 7, perLayer: [2, 3], kinds: { calm: 3, merchant: 2, wreck: 3, storm: 2, island: 2, pirate: 4 },
    firstPirateLayer: 1, scale: 0.25 }; // each later voyage is 25% tougher (and richer)
  TB.STOPS = {
    calm:     { name: 'Calm sea', info: 'Rest, fish and mend.' },
    merchant: { name: 'Merchant', info: 'Sell loot, buy food and repairs.' },
    wreck:    { name: 'Wreck', info: 'Something to salvage... if it is safe.' },
    storm:    { name: 'Storm', info: 'Ride it out, or sail around it.' },
    island:   { name: 'Island', info: 'Food, water, maybe a castaway.' },
    pirate:   { name: 'Pirate', info: 'A pirate ship. Fight!' },
    boss:     { name: 'Pirate captain', info: 'The captain who rules these waters.' },
  };
  TB.EVENTS = {
    calm: { fish: [2, 5], heal: 10, repair: 10 },
    merchant: { foodPack: 6, foodPackPrice: 14, repairPack: 30, repairPackPrice: 25 },
    wreck: { loot: [2, 5], gold: [10, 40], risk: 0.3, hullHit: [10, 20], hurt: 40 },
    storm: { hull: [10, 26], sails: [5, 18] },
    island: { food: [4, 8], castaway: 0.25 },
  };
  TB.LOOT = { value: [15, 25] }; // one crate of loot sells for this much (x the voyage's scale)

  // Enemy ships (voyage 1 numbers; later voyages scale them). guns = cannons a side.
  TB.ENEMIES = {
    pirate: { name: 'Pirate sloop', hull: 60, guns: 1, speed: 58, turn: 1.15, reload: 4.0, dmg: 7, loot: [3, 5], gold: [20, 45], length: 56, beam: 22, sails: 2, color: '#3a2a22', sail: '#2a2a30' },
    boss:   { name: 'Pirate brig', hull: 120, guns: 2, gunsBy: [1, 2, 2, 2, 3], // (cannons a side on voyages 1, 2, 3, 4, 5+; K4-E: the third cannon waits for the fifth sea)
              speed: 54, turn: 0.95, reload: 3.6, dmg: 8, loot: [6, 9], gold: [80, 120], length: 76, beam: 28, sails: 3, color: '#2a1a1a', sail: '#6b1f1f' },
  };
  TB.BOSSES = ['Captain Saltjaw', 'Mara Blackwick', 'The Gull King', 'Old Ironside Hesk', 'Captain Vey'];

  // Battles. arena: the sea (px); shot: speed, range; reload: base seconds (gunners make it faster); unmanned cannons
  // reload `unmanned` times slower. wind: how much it matters (at its back a ship goes `downwind` times as fast, against it
  // `upwind` times). flee/surrender: hull shares at which an enemy runs or gives up. timeLimit: after this the enemy sails off.
  TB.BATTLE = { arena: { w: 1500, h: 1000 }, shot: { speed: 270, range: 330, spread: 0.12, steadyFix: 0.5 }, reload: 2.6, unmanned: 1.8,
    wind: { downwind: 1.15, beam: 0.8, upwind: 0.4 }, hitSails: 0.2, hitGun: 0.12, flee: 0.28, surrender: 0.18, surrenderPerSec: 0.15, escape: 680, timeLimit: 180,
    repairInBattle: 0.15, start: 520, ai: { range: [140, 260], react: 0.45 } };
  // Losing a battle (or sinking in a storm): towed home with your ship, but the loot is lost.
  TB.WRECKED = { hullLeft: 0.3 };

  TB.validate = function () {
    const out = [];
    if (TB.DECK.length !== TB.DECK_H || TB.DECK.some((r) => r.length !== TB.DECK_W)) out.push('deck size');
    for (const [k, p] of Object.entries(TB.PARTS)) if (!(p.cost > 0 && p.weight > 0)) out.push('part ' + k);
    for (const [k, c, r] of TB.START.layout) if (!TB.PARTS[k] || TB.DECK[r][c] !== '#') out.push('start part ' + k + ' at ' + c + ',' + r);
    for (const [k, c] of TB.START.layout) if (TB.PARTS[k].edge && c !== 0 && c !== TB.DECK_W - 1) out.push('start cannon not on an edge');
    for (const k of Object.keys(TB.VOYAGE.kinds)) if (!TB.STOPS[k]) out.push('stop ' + k);
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
