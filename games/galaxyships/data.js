/* Galaxy Ships (K7-U) - numbers: the arena, a round, ship classes, stats, rocks, drones, the bot pilots and the tune.
   No drawing here. Every number is PROVISIONAL (chosen by Claude in K7-U; the user has not tuned them yet).
   Distances are in pixels of the game's own 320 x 180 picture (scaled up 3x on screen). */
(function (root) {
  'use strict';
  const GS = root.GS = root.GS || {};
  GS.W = 320; GS.H = 180;            // the picture of the world
  GS.DT = 1 / 60;
  GS.ARENA = { w: 1040, h: 780 };    // the belt: a box you can't fly out of (the SMALL map)
  // (K8-N) map sizes for a round (MAP on the menu; the save's `map`): rocks grow with the room (ROCK_COUNT is for SMALL).
  // A round made without `map` (the checks) is SMALL; the game starts on NORMAL. PROVISIONAL.
  GS.MAPS = { small: { name: 'SMALL', w: 1040, h: 780 }, normal: { name: 'NORMAL', w: 1400, h: 1050 }, big: { name: 'BIG', w: 1800, h: 1350 },
    huge: { name: 'HUGE', w: 2400, h: 1800, grow: 1.4 }, giant: { name: 'GIANT', w: 3200, h: 2400, grow: 1.2 } }; // (K10-S) grow: how wide merges can make it (the others: GS.MERGE.growMax), so a long round stays quick
  GS.MAP_IDS = Object.keys(GS.MAPS); GS.MAP_DEF = 'normal';
  // (K8-N) the mouse wheel zooms out a little: each step shows more of the belt (1 = the normal view). Bot pilots see as far
  // as the widest step (see: x their sight), so zooming out shows you no more than they can see. PROVISIONAL.
  GS.ZOOM = { steps: [1, 0.95, 0.9, 0.85], see: 1.15 };
  // a round: lens = the round lengths you can pick (seconds); respawn: seconds before you fly again after a pop;
  // keep: share of your XP you keep after a pop; shield: seconds a new ship can't be hurt.
  // (K10-P) the shield lasts 12 s (was 2.5), and firing no longer ends it: it ends early only when your ship hurts another ship.
  GS.ROUND = { lens: [300, 480, 720], def: 1, respawn: 3, keep: 0.25, shield: 12 };
  // (K9-Y) what POPPED can be set to: the share of XP a popped ship keeps (0 = start over). keepDef: the normal one (25%)
  GS.ROUND.keeps = [0, 0.25, 0.5, 1]; GS.ROUND.keepDef = 1;
  // (K8-B) Infinite: no timer, you leave when you like. Bots come and go like players: each stays a while (seconds), may
  // quit early after being popped a lot, and a new one (level 1) flies in a little after one leaves
  GS.INF = { stay: [300, 1200], tilt: 0.04, gap: [4, 12], late: 45 };
  // (K9-L) Merging Universes: in an Infinite round, every so often a second universe full of bots joins yours. mins: what MERGE
  // can be set to (0 = off), def: the normal one; bots: how many come; max: the most ships at once (when full, your weakest bots
  // go to make room); grow: the belt gets this much wider and taller each time, up to growMax; warn: seconds of countdown;
  // top, least, bend: the newcomers' levels go from 1 to about the best ship's level (x top), most of them lower (bend). PROVISIONAL.
  // (K10-F) UNIVERSE MARK: ships that came from another universe wear a mark for `mark` seconds (or always, or never: HUD settings)
  GS.UNI = { mark: 15, picks: ['15', 'always', 'off'], names: ['15 SEC', 'FOREVER', 'OFF'], cols: ['#ff8aff', '#7affd8', '#ffb04a', '#8ab0ff', '#ff7a8a'] };
  GS.MERGE = { mins: [0, 2, 5, 10, 15, 20, 30], def: 10, bots: 8, max: 24, grow: 0.2, growMax: 1.6, warn: 10, top: [0.85, 1.15], least: 12, bend: 1.3 };
  GS.BOTS = 7;                       // bot pilots in a round made without a number (the checks; you make 8)
  // (K10-D) SHIPS: how many ships fly in a round, you too. auto: by map size (bigger maps, more ships); picks: what SHIPS on the
  // menu can be set to (0 = AUTO); max: the most a saved round can hold (a merge can bring 8 more). PROVISIONAL.
  GS.LOBBY = { auto: { small: 8, normal: 12, big: 30, huge: 40, giant: 60 }, picks: [0, 2, 4, 6, 8, 10, 12, 16, 20, 24, 30, 40, 50, 60, 70], max: 78 }; // (K10-L) BIG 18 -> 30, and up to 70
  GS.lobby = (map, pick) => (pick > 0 && GS.LOBBY.picks.includes(pick) ? pick : GS.LOBBY.auto[map] || GS.LOBBY.auto.small);
  // (K10-L) the outer belt: in a round, ships of level `lvl` and up can fly out past the map border, `room` px further each way.
  // Out there it is thick with asteroids: `dense` x as many for the space, and w: more of the rich ones (how often each shows up).
  // Smaller ships stop at the border (they can still shoot across it). trip, wait: how long a bot that can leave takes to get
  // out there, and the least seconds until it thinks of going again. PROVISIONAL.
  // (K10-P) crowd: with too many ships of level `lvl` and up inside the border (this share of all the ships, `min` at least), it opens
  // for everyone. It shuts once there have been fewer for `calm` seconds; a smaller ship that is out there then may stay out until
  // it comes back in. PROVISIONAL.
  GS.OUT = { lvl: 50, room: 600, dense: 1.3, trip: 25, wait: [40, 100], crowd: { share: 0.2, min: 3, calm: 10 },
    w: { shard: 20, ore: 22, gem: 16, jade: 14, gold: 10, geode: 7, metIron: 12, metCrystal: 8, metMagma: 5, metVoid: 2.5 } };
  // (K10-V) the deep belt: a third area round the outer belt, `room` px further each way, for ships of level `lvl` and up. It works just
  // like the outer belt (its crowd rule too: GS.OUT.crowd), and it holds the best rocks: two kinds are only found there. bots: may
  // smaller bots use a border that a crowd opened? (false: bots only ever go where their own level lets them). PROVISIONAL.
  GS.DEEP = { lvl: 100, room: 500, dense: 0.7, w: { gem: 12, gold: 8, geode: 18, metCrystal: 12, metMagma: 16, metVoid: 14, dust: 14, quasar: 6 } };
  GS.OUT.crowd.bots = false;
  GS.AREAS = [null, GS.OUT, GS.DEEP]; GS.AREA_NAMES = ['THE MIDDLE', 'THE OUTER BELT', 'THE DEEP BELT'];
  // (K10-D) ROCKS: how many rocks there are, in a round and in the Campaign (x the normal number). They grow back as much faster. PROVISIONAL.
  GS.ROCKAMT = { few: { name: 'FEW', x: 0.5 }, normal: { name: 'NORMAL', x: 1 }, many: { name: 'MANY', x: 1.75 }, loads: { name: 'LOADS', x: 3 } };
  GS.ROCKAMT_IDS = Object.keys(GS.ROCKAMT);
  GS.rockX = (id) => (Object.prototype.hasOwnProperty.call(GS.ROCKAMT, id) ? GS.ROCKAMT[id].x : 1);
  // (K7-Y) levels never stop. GROWN: the level of the Fully Grown achievement, and where ships stop getting slower.
  GS.GROWN = 45;
  // XP you need to reach level L. One stat point each level.
  // (K8-G) past level XPLATE.from each level costs a little more again (x 1 + XPLATE.per a level past it), so high levels are
  // slower; up to level 15 it is the same as before. xpOld: the curve before K8-G (to move old Campaign saves over). PROVISIONAL.
  GS.XPLATE = { from: 15, per: 1 / 60 };
  GS.xpOld = (L) => (L <= 1 ? 0 : Math.round(2 * Math.pow(L - 1, 2.1)));
  GS.xpFor = (L) => (L <= 1 ? 0 : Math.round(2 * Math.pow(L - 1, 2.1) * (1 + Math.max(0, L - GS.XPLATE.from) * GS.XPLATE.per)));
  // (K7-Y) points a stat can take (was 7); a ship can add more to some stats (CLS[].more) or lock one (0)
  // (K8-M) 12 -> 16, (K10-D) 16 -> 24: more to grow into for every ship. PROVISIONAL.
  GS.MAXSTAT = 24;
  // (K10-D) secret stats take twice the points they did. The first `from` points do as much as before; each one past that does
  // x `x` of it, so Pierce and Resistance stay under 100%. (Capacity is still one drone a point.) PROVISIONAL.
  // (K10-P) slow: the share of itself the very first point is worth (it grows to a whole one by `from` points); top: where a share ends
  // up however many points you pay for past full, so a crash always hurts a little. PROVISIONAL.
  GS.SECRET = { from: 8, x: 0.4, slow: 0.4, top: 0.95, share: ['barrage', 'pierce', 'plating', 'magnet', 'grip'], top2: 0.99, far: 200 };
  // (K11-C) share: the secret stats that are a share of something (a chance, a part of the damage): past full they go toward `top` as before, and
  // then on toward top2 (half way there `far` points past full), so a point always adds a little and they never reach 100%. Grip is one too: a
  // hold that grew for ever could hold a ship for good. The rest (Mastery, Focus, Grip, Ambush, Chain) just keep growing.
  // (K10-P) stats take longer to get good. A full stat (MAXSTAT points) does just as much as before, but the first points do little and
  // the later ones more: n points count as n x (a + (1 - a) x n / MAXSTAT). a: the share a first point is worth, by stat (def: the
  // rest). Lowest for shot speed, damage and Thrust (boost). PROVISIONAL.
  GS.SLOW = { def: 0.4, speed: 0.15, power: 0.15, thrust: 0.2 };
  // (K10-P) a full stat can go on. (K11-A) What a point costs goes only by how many that stat has, on any ship and at any level: [from
  // this point on, what each costs]. So points 1 to 24 cost 1, 25 to 59 cost 2, and from the 60th on each costs 3.
  GS.COST = [[1, 1], [25, 2], [60, 3]];
  // (K8-M) every level past 1 adds this much of a point to each main stat a ship can take (level 41: +1.2 each), so level counts
  // a little by itself; spending points does far more. Secret stats get none. PROVISIONAL.
  GS.LVLB = 0.03;
  // about: what a point does, shown when you point at a stat (K7-W). On screen hull is called Health (K7-W); the code keeps 'hull'. Hive ships use Speed and Power for their drones.
  GS.STATS = [
    { id: 'regen', name: 'Regen', about: 'You heal faster. Healing starts a few seconds after the last hit, and speeds up if nothing hits you for a while.', col: '#ff9a5a' },
    { id: 'hull', name: 'Health', about: 'More health, so you can take more hits before you pop.', col: '#ff5a8a' },
    { id: 'ram', name: 'Ram', about: 'Crashing into rocks and ships damages them more. Best on Ram ships.', col: '#c05aff' },
    { id: 'speed', name: 'Speed', about: 'Your shots fly faster, so they reach farther and are harder to dodge. Hive ships: faster drones that fly a little further from you.', col: '#5a8aff' },
    { id: 'power', name: 'Power', about: 'Your shots hit harder, fly further and push through enemy shots. Hive ships: drones hit harder and last longer.', col: '#ffd23a' },
    { id: 'reload', name: 'Reload', about: 'You shoot more often. Hive ships: new drones come out faster.', col: '#ff5a5a' },
    { id: 'thrust', name: 'Thrust', about: 'Your ship flies faster, and you get more boost: more fuel, a faster refill and a quicker boost. Every ship slows a little as it levels up.', col: '#5affd0' },
    { id: 'cap', name: 'Capacity', about: 'One more drone out at a time for each point. Only Hive ships can use it.', col: '#e8c0ff', hive: true, only: true, of: 'Hive' },
    // (K8-I) secret stats: like Capacity, only ships of one kind can take them (only: true; the ship's `more` gives the room), and
    // only that kind sees them. Key 8 spends the one your ship has. per: what a point does. PROVISIONAL.
    { id: 'barrage', name: 'Barrage', about: 'Each shot has a chance to fire a second shot beside it. Only Lance and Corsair ships can use it.', col: '#ff9ad8', only: true, of: 'Lance', per: 0.06 },
    { id: 'pierce', name: 'Pierce', about: 'Your shots go on through a ship they hit, and sometimes through a rock, with part of their damage left. Only Rail ships can use it.', col: '#9affff', only: true, of: 'Rail', per: 0.08 },
    // (K8-M) Plating was renamed Crash Resistance, and (K10-F) just Resistance (its id stays 'plating', so saves keep their points). short: its name in the stats panel
    { id: 'plating', name: 'Resistance', about: 'Crashing into rocks, ships and drones damages you less. Only Ram ships (not the Tow Hook) and the Star Hauler can use it.', col: '#d8c08a', only: true, of: 'Ram', per: 0.07 },
    // (K10-P) the secret stat of ships that stayed the same (it goes at the end, so saved points keep their places)
    { id: 'mastery', name: 'Mastery', about: 'You know this ship inside out: more damage, more health and faster healing, all at once. Only ships that stayed the same can use it.', col: '#ffe14a', only: true, of: 'Stay', per: 0.025 },
    // (K10-U) the Sun Lens and the Tow Hook (at the end too)
    { id: 'focus', name: 'Focus', about: 'Your beam heats up faster, so it burns at full heat sooner. Only the Sun Lens and the Solar Crown can use it.', col: '#ffb04a', only: true, of: 'Lens', per: 0.08 },
    { id: 'grip', name: 'Grip', about: 'What you hook stays in your claw for longer, and your hook is ready again sooner. Only the Tow Hook can use it.', col: '#ffc88a', only: true, of: 'Hook', per: 0.08 },
    // (K11-A) three of the level 40 ships
    { id: 'magnet', name: 'Magnet', about: 'Your mines creep toward ships that come close, faster and from further away. Only the Mine Moth and the Web Weaver can use it.', col: '#ff9a4a', only: true, of: 'Mines', per: 0.07 },
    { id: 'ambush', name: 'Ambush', about: 'Your first shot out of hiding hits harder. Only the Night Ray and the Void Wraith can use it.', col: '#a88aff', only: true, of: 'Ray', per: 0.07 },
    { id: 'chain', name: 'Chain', about: 'A longer chain, so your moon swings wider and faster. Only the Moon Jockey and Twin Moons can use it.', col: '#c8cce0', only: true, of: 'Moon', per: 0.07 },
  ];
  // (K8-G) a stat's place in a ship's st list, by id (the Boost stat is gone, so Capacity moved from 9th to 8th)
  GS.SI = {}; GS.STATS.forEach((S, i) => { GS.SI[S.id] = i; });
  // (K7-X) boost: while held, you fly x times as fast and burn fuel (seconds of boost). It refills after a short wait.
  // (K8-G) xPer/fuelPer/refillPer: per Thrust point (there is no Boost stat now). start: fuel you need to start a boost. All PROVISIONAL.
  // (K10-L) a boost starts slower: it builds up over `ramp` seconds, and a new ship's boost is weaker (x 1.7 -> 1.55). Each Thrust
  // point adds more (0.03 -> 0.042), so from about 12 points it is as quick as it was.
  GS.BOOST = { ramp: 0.4, x: 1.55, xPer: 0.042, fuel: 1.2, fuelPer: 0.15, refill: 0.45, refillPer: 0.08, wait: 0.7, start: 0.25, accel: 1.6 };
  // base numbers, before stats. hull: max hull (+hullPer a Hull point, +hullLvl a level); regen: share of max hull mended
  // a second (+regenPer a point) once you have not been hit for regenWait seconds (regenFastX times as fast after regenFast); ram: crash damage a second (body x this);
  // shotSpd: px/s (K8-G: starts much slower, 170 -> 115, and each Speed point adds more, 0.1 -> 0.15); dmg: shot damage; shotHp: how much a shot can push through other shots; reload: seconds between shots;
  // move: px/s (+movePer a Thrust point, -moveLvl a level); accel: how quickly you reach it; recoil: kick of a shot
  GS.BASE = { hull: 50, hullPer: 15, hullLvl: 2, regen: 0.01, regenPer: 0.012, regenWait: 4, regenFast: 15, regenFastX: 3, ram: 8, ramPer: 0.35, crash: 3,
    shotSpd: 115, shotSpdPer: 0.15, dmg: 7, dmgPer: 0.22, shotHp: 6, shotHpPer: 0.22, shotLife: 1.6, lifePer: 0.03, barrageA: 0.14, reload: 0.6, reloadPer: 0.16,
    move: 74, movePer: 0.07, moveLvl: 0.004, accel: 6, recoil: 5,
    // (K8-M) shipCrash: x crash damage when two ships ram (was 2); droneReload: a Reload point makes new drones come this much sooner. PROVISIONAL.
    shipCrash: 3.5, droneReload: 0.12 };
  // ship classes. from/at: the class you branch from, and the level you need. r: hull size (px). guns: [a: angle off the aim,
  // side: offset across, len: barrel length, hw: half width, dmg, rate (x reload time), spd (x shot speed), spread (radians),
  // off: when in the reload it fires (0..1, so two guns take turns), r: shot size]. drones: how many it keeps out.
  // (K10-L) old: the level it used to open at (15, now 20): a save that already flies one keeps it.
  // spikes: { n, arc }. body: x crash damage. hull/move: x max hull / speed. keep: how far away a bot likes to fight.
  // (K7-Y) more: { stat id: extra points it can take on this ship, or a negative number to take some away (to 0 = locked) }
  const G = (a, side, len, hw, o) => Object.assign({ a, side, len, hw, dmg: 1, rate: 1, spd: 1, spread: 0.06, off: 0, r: 2, recoil: 1 }, o);
  GS.CLS = {
    spark: { name: 'Spark Pod', at: 1, r: 6, guns: [G(0, 0, 14, 1.6)], body: 1, hull: 1, move: 1, keep: 110,
      about: 'Where everyone starts. One gun.', desc: 'A small round pod with one gun. Shoot rocks to grow; at level 20 it can become any of four ships.' },
    twin: { name: 'Twin Lance', from: 'spark', at: 20, old: 15, r: 6, guns: [G(0, -2.6, 14, 1.4, { dmg: 0.7, off: 0 }), G(0, 2.6, 14, 1.4, { dmg: 0.7, off: 0 })], body: 1, hull: 1, move: 1, keep: 110,
      about: 'Two guns side by side that fire together: two shots at a time.', more: { reload: 2, barrage: 12 },
      desc: 'Two guns that fire as one. Good at close and middle range, and it melts rocks fast. Secret stat: Barrage.' },
    rail: { name: 'Long Rail', from: 'spark', at: 20, old: 15, r: 6, guns: [G(0, 0, 19, 1.4, { dmg: 2, rate: 1.6, spd: 1.4, spread: 0.02, r: 2, recoil: 2 })], scope: true, body: 1, hull: 1, move: 1, keep: 160,
      about: 'One long gun: slow, hard-hitting shots that fly far.', more: { power: 2, speed: 2, pierce: 12 },
      desc: 'A long gun for patient pilots. Each shot hits hard and flies far, so stay back and pick your targets. Secret stat: Pierce.' },
    hive: { name: 'Hive Pod', from: 'spark', at: 20, old: 15, r: 6, guns: [], hatches: [[0, 12]], drones: 4, body: 1, hull: 1, move: 1, keep: 100,
      about: 'No guns. Sends out 4 drones that fly to your aim.', more: { cap: 12 },
      desc: 'No guns at all: 4 drones fly where you aim while you hold Shoot. They stay near you, so fly close. Secret stat: Capacity.' },
    ram: { name: 'Comet Ram', from: 'spark', at: 20, old: 15, r: 7, guns: [G(0, 0, 11, 1.4, { dmg: 0.6 })], spikes: { n: 5, arc: 1.7 }, body: 2.2, hull: 1.3, move: 1.12, keep: 0,
      about: 'Spikes up front, and one little gun.', more: { ram: 3, hull: 2, plating: 12 },
      desc: 'Tough and quick, with spikes on its nose. Crash into rocks and ships to break them. Its little gun is weak. Secret stat: Resistance.' },
    quad: { name: 'Quad Lance', from: 'twin', at: 30, r: 7, guns: [G(0, -2.6, 15, 1.4, { dmg: 0.7 }), G(0, 2.6, 15, 1.4, { dmg: 0.7, off: 0.5 }), G(Math.PI, -2.6, 12, 1.4, { dmg: 0.55, off: 0.25 }), G(Math.PI, 2.6, 12, 1.4, { dmg: 0.55, off: 0.75 })], body: 1, hull: 1, move: 1, keep: 110,
      about: 'Two guns in front and two behind.', more: { reload: 3, hull: 1, barrage: 12 },
      desc: 'Shoots forward and back at once, so nothing sneaks up behind you. Secret stat: Barrage.' },
    // (K11-A) the second stage, at level 40: two ships for each kind (fam: the level 20 ship it goes back to). Any level 30 ship of that kind can
    // pick either one; from is just the one it is drawn under. Flak Burst, Corsair, Sun Lens and Nova Ram moved up from level 30 and got a
    // bit stronger (old: 30, so a saved one under level 40 stays). PROVISIONAL.
    flak: { name: 'Flak Burst', from: 'quad', fam: 'twin', at: 40, old: 30, r: 7, guns: [G(-0.5, 0, 13, 1.6, { dmg: 0.78 }), G(0.5, 0, 13, 1.6, { dmg: 0.78 }), G(0, 0, 15, 2.2, { dmg: 0.96, r: 3 })], body: 1, hull: 1.15, move: 1.02, keep: 90,
      about: 'Three guns in a fan. Fills the space in front.', more: { reload: 3, power: 1, barrage: 16 },
      desc: 'A fan of three guns, the middle one big. It fills the space in front with shots and has the most room for Barrage.' },
    sniper: { name: 'Star Sniper', from: 'rail', at: 30, r: 6, guns: [G(0, 0, 23, 1.4, { dmg: 3, rate: 2, spd: 1.75, spread: 0.01, r: 2, recoil: 3 })], scope: true, fins: true, body: 1, hull: 1, move: 1.05, keep: 190,
      about: 'A very long gun. Very hard, very fast shots.', more: { power: 5, speed: 3, reload: 1, pierce: 16 },
      desc: 'The longest gun in the belt. Very hard, very fast shots from very far away. The most room for Pierce.' },
    swarm: { name: 'Swarm Mother', from: 'hive', at: 30, r: 7, guns: [], hatches: [[0, 12], [2.1, 11], [-2.1, 11]], drones: 8, body: 1, hull: 1.1, move: 0.95, keep: 110,
      about: 'Three hatches. Keeps 8 drones out.', more: { cap: 18, power: 2 },
      desc: 'Three hatches and 8 drones, more with Capacity. A cloud of drones around you that you point at things.' },
    nova: { name: 'Nova Ram', from: 'towhook', fam: 'ram', at: 40, old: 30, r: 8, guns: [], spikes: { n: 12, arc: Math.PI * 2 }, body: 3.7, hull: 1.8, move: 1.24, keep: 0,
      about: 'Spikes all round, no guns. A tough, fast battering ram.', more: { ram: 5, hull: 3, thrust: 2, reload: -99, speed: -99, power: -99, plating: 16 },
      desc: 'Spikes all the way round and no guns. Very tough and very fast: you are the weapon. The most room for Resistance.' },
    // (K10-U) beam: no shots, one steady beam that stops at the first thing it touches. len: how far it reaches (+lenPer a Speed point);
    // dmg: what it burns (x your shot damage, for each reload time), cold; hot: x that when it is fully hot; time: seconds on one thing
    // to get there (Focus: up to x (1 + focus) as fast); cool: seconds to cool right down; r: half its width. PROVISIONAL.
    sunlens: { name: 'Sun Lens', from: 'sniper', fam: 'rail', at: 40, old: 30, r: 7, guns: [], lens: true, beam: { len: 150, lenPer: 0.03, dmg: 0.95, hot: 2.8, time: 3, focus: 2, cool: 1, r: 2 }, body: 1, hull: 1.25, move: 1.02, keep: 120,
      about: 'One beam that never stops. It gets hotter on the same ship.', more: { power: 3, speed: 2, reload: 2, focus: 16 },
      desc: 'No shots: one long beam. It gets hotter the longer it stays on one thing, and cools when you miss. Secret stat: Focus.' },
    // claw: it has no spikes, but it is a Ram ship (spikes.n: 0 = none drawn)
    towhook: { name: 'Tow Hook', from: 'ram', at: 30, r: 8, guns: [], spikes: { n: 0, arc: 1.7 }, claw: true, body: 3.2, hull: 2.8, move: 0.88, keep: 0,
      about: 'Slow and heavy, with a big claw. Hook ships and crush them.', more: { ram: 4, hull: 4, regen: 2, reload: -99, speed: -99, power: -99, grip: 16 },
      desc: 'No guns, and too slow to catch anyone. Throw the hook, pull them in, and hold Shoot to crush them. Secret stat: Grip.' },
    // (K10-X) the five ships of the Campaign's hangar, for rounds. They look and move like those (GS.CAMP_SHIPS), but have numbers of their own:
    // a round has no hold to fill. round: never offered in the Campaign, where you build them. mine: x damage to rocks; ore: x XP from the
    // rocks it breaks; build: the stat order a bot (or your spare points) uses for it. PROVISIONAL.
    rCorsair: { name: 'Corsair', from: 'rProspector', fam: 'twin', at: 40, old: 30, round: true, r: 7, guns: [G(-0.12, -2.2, 15, 1.4, { dmg: 0.72 }), G(0.12, 2.2, 15, 1.4, { dmg: 0.72, off: 0.5 }), G(0, 0, 17, 1.6, { dmg: 0.96, off: 0.25 })], fins: true, body: 1, hull: 1.15, move: 1.14, keep: 100,
      about: 'A fast hunter with three guns that take turns.', more: { reload: 2, thrust: 2, barrage: 12 },
      desc: 'Three guns that fire one after the other, so the shots never stop. Quick enough to catch most ships. Secret stat: Barrage.' },
    rProspector: { name: 'Prospector', from: 'twin', at: 30, round: true, build: 'gunner', r: 7, guns: [G(0, 0, 13, 2, { dmg: 0.75, rate: 0.55, spd: 0.8, spread: 0.05 })], drill: true, pods: true, mine: 2.5, ore: 1.25, body: 1.2, hull: 1.15, move: 1, keep: 70,
      about: 'A miner: breaks rocks 2.5x as fast, and gets more XP from them.', more: { reload: 2, barrage: 12 },
      desc: 'Its drill gun breaks rocks 2.5x as fast, and each rock gives 25% more XP. Not the best in a fight. Secret stat: Barrage.' },
    rLancer: { name: 'Frost Lancer', from: 'rail', at: 30, round: true, r: 6, guns: [G(0, 0, 21, 1.5, { dmg: 2.4, rate: 1.5, spd: 1.6, spread: 0.015, recoil: 2 })], scope: true, mine: 1.5, body: 1, hull: 1.05, move: 1.02, keep: 170,
      about: 'A cold rail gun. Its right click slows a ship down.', more: { power: 3, speed: 2, pierce: 12 },
      desc: 'Hard, fast shots, sooner than a Star Sniper. It freezes a ship to half its speed, and cracks rocks 1.5x as fast. Secret stat: Pierce.' },
    rWarden: { name: 'Void Warden', from: 'hive', at: 30, round: true, build: 'drones', r: 8, guns: [G(0, 0, 13, 1.6, { dmg: 0.7 })], hatches: [[2.3, 11], [-2.3, 11]], drones: 6, body: 1.2, hull: 1.25, move: 1, keep: 110,
      about: 'Six drones that fly to your aim, and a gun as well.', more: { cap: 12, power: 2 },
      desc: 'Six drones and a gun, on a tough ship. Half of the drones can stay home and guard you. Secret stat: Capacity.' },
    rHauler: { name: 'Star Hauler', from: 'ram', at: 30, round: true, build: 'bruiser', r: 8, guns: [G(0, 0, 13, 2.2, { dmg: 1.3, r: 3 })], pods: true, body: 2.2, hull: 2.3, move: 0.88, keep: 70,
      about: 'A big, tough freighter with one heavy gun. Slow.', more: { hull: 3, plating: 12 },
      desc: 'Lots of health, one heavy gun, and a Hard Shell that stops most of a hit. Too slow to run, so stand and fight. Secret stat: Resistance.' },
    // (K11-A) four new ones for level 40
    queen: { name: 'Swarm Queen', from: 'swarm', fam: 'hive', at: 40, r: 8, guns: [], hatches: [[0, 13], [1.57, 12], [-1.57, 12], [Math.PI, 12]], queen: true, drones: 10, droneT: 0.85, body: 1, hull: 1.35, move: 0.97, keep: 110,
      about: 'Four hatches and 10 drones. Can wrap them all round you.', more: { cap: 18, power: 3, hull: 1 },
      desc: 'Four hatches and 10 drones. Her right click pulls every drone into a ring that stops shots. Secret stat: Capacity.' },
    // mines: no shots, it tosses mines: they slow down, stop and wait. n: how many at most, life: seconds each lasts; r: how far one blows; arm: seconds
    // until a new one can go off; drag: how soon it stops; creep: Magnet: [from how far (px), how fast (px/s)] at 0 and at 100%
    mineMoth: { name: 'Mine Moth', from: 'rWarden', fam: 'hive', at: 40, build: 'sniper', r: 7, moth: true, mines: { n: 12, life: 25, r: 30, arm: 0.25, drag: 2.6, creep: [[40, 130], [12, 80]] }, guns: [G(0, 0, 11, 2.4, { dmg: 2.4, rate: 1.35, spd: 1.5, spread: 0.1, r: 3 })], body: 1, hull: 1.2, move: 1.08, keep: 70,
      about: 'Tosses little mines that sit and wait. They blow up big.', more: { power: 3, reload: 2, magnet: 16 },
      desc: 'Hold Shoot to toss mines where you aim, up to 12. Each one waits, creeps toward ships that come close, then blows up all that is near. Get chased! Secret stat: Magnet.' },
    // cloak: after: seconds without a shot or a hit until it is hidden; near: ships closer than this (px) still see it; first: x damage of the first
    // shot out of hiding (+ ambush x your Ambush)
    nightRay: { name: 'Night Ray', from: 'rLancer', fam: 'rail', at: 40, r: 7, ray: true, cloak: { after: 1.6, near: 45, first: 1.5, ambush: 1.2 }, guns: [G(0, 0, 18, 1.5, { dmg: 2.7, rate: 1.55, spd: 1.6, spread: 0.015, recoil: 2 })], body: 1, hull: 1.1, move: 1.1, keep: 140,
      about: 'Stop shooting and it hides. Nobody sees you.', more: { power: 3, speed: 2, thrust: 2, ambush: 16 },
      desc: 'Stop shooting for a moment and bots lose sight of you (ships right next to you still see you). The first shot out of hiding hits much harder. Secret stat: Ambush.' },
    // moon: len: its chain (+ long x your Chain); r: its size; w: how fast it swings round while you hold Shoot (radians/s; + wPer x Chain), up: how soon it gets there;
    // dmg: x your crash damage for a hit at full speed; rest: seconds before it can hit the same thing again; grow: seconds until a new one is whole
    moonJockey: { name: 'Moon Jockey', from: 'rHauler', fam: 'ram', at: 40, r: 7, guns: [], moon: { len: 36, long: 0.7, r: 9, w: 8, wPer: 0.35, up: 2, dmg: 2.2, rest: 0.35, grow: 1 }, body: 1.9, hull: 1.9, move: 1.08, keep: 34,
      about: 'Swings a huge stone moon on a chain.', more: { ram: 4, hull: 3, reload: -99, speed: -99, power: -99, chain: 16 },
      desc: 'Hold Shoot and the moon swings round you. The faster it goes, the harder it hits. Keep them at the end of the chain. Secret stat: Chain.' },
  };
  // (K10-T) right click: every ship has a special move of its own (CLS.alt: which). how: 'click' = it happens at once, then rests for `cd`
  // seconds; 'hold' = for as long as you hold it; 'toggle' = one click on, the next off. Bots use them too, the good ones more often.
  // about: shown in the game, so keep it short ({time}: that number, as it is for the ship). All numbers PROVISIONAL.
  // (K11-A) up: what your secret stat does for it: the number, and x how much it is worth when the stat is far along (GS.altPow: 0 to 1; a point does
  // less the more you have). upT: the same in words. hit: x what the drones in it hit for.
  GS.ALTUP = { half: 10, tail: 0.3, cd: 0.6 }; // at this many secret points it has about 63% of all it can get, at 20 about 86%
  // (K11-C) and then it never stops: past 2 x half points, tail x ln(points / (2 x half)) more on top. cd: every right click's rest is / (1 + cd x that) (a ship with
  // up.cd of its own uses that instead). PROVISIONAL.
  GS.ALT = {
    dash: { name: 'Dash', how: 'click', cd: 4, time: 0.2, v: 420, up: { cd: 0.5 }, upT: 'ready sooner', about: 'Click: dash the way you fly.' },
    over: { name: 'Overdrive', how: 'click', cd: 12, time: 2.5, x: 0.5, up: { time: 1.8 }, upT: 'lasts longer', about: 'Click: fire twice as fast for {time} seconds.' },
    charge: { name: 'Charged Shot', how: 'hold', time: 1.2, min: 0.3, dmg: 2.6, spd: 1.2, up: { dmg: 1.4, time: 0.7 }, upT: 'loads faster, hits harder', about: 'Hold to load a shot, let go to fire. Full: {dmg}x as hard.' }, // time: x the gun's reload
    mirror: { name: 'Mirror', how: 'toggle', hit: 1, up: { hit: 1.5 }, upT: 'the mirrored half hits harder', about: 'Click: half your drones go to your aim, half to the other side.' },
    charge2: { name: 'Charge', how: 'hold', ram: true, x: 1, up: { x: 1.3 }, upT: 'flies faster', about: 'Hold: fly straight at the mouse.' },
    fwd: { name: 'All Forward', how: 'hold', dmg: 1, up: { dmg: 1.35 }, upT: 'all four hit harder', about: 'Hold: the back guns turn round and all four fire in front.' },
    // (K11-C) Flak Shell: a big shell flies to your aim (v px/s, no further than reach) and bursts there, or on the first ship or rock it meets, or when you
    // click again. The burst hurts all within r (x dmg of your shot damage, x mine on rocks), shoves them (push), and throws n shrapnel shots all round
    // (x bit of your shot damage, flying for bitT seconds). PROVISIONAL.
    blast: { name: 'Flak Shell', how: 'click', cd: 6, v: 230, reach: 170, r: 30, dmg: 2.2, push: 150, n: 14, bit: 0.55, bitT: 0.32, up: { r: 1.35, n: 1.5, dmg: 1.4 }, upT: 'a bigger burst, more shrapnel', about: 'Click: a shell that bursts into shrapnel.' },
    scope: { name: 'Scope', how: 'hold', move: 0.5, dmg: 1.2, spd: 1.3, up: { dmg: 1.35, move: 1.5 }, upT: 'hits harder, flies faster', about: 'Hold: see and shoot further, harder and straight. You fly slow.' },
    defend: { name: 'Defend', how: 'toggle', ring: 18, near: 42, x: 0.65, fast: 1.7, hit: 1, up: { x: 0.6, hit: 1.4 }, upT: 'a tougher ring that hits harder', about: 'Click: a ring of drones stops shots and hits what comes close.' },
    nova: { name: 'Nova Burst', how: 'hold', ram: true, time: 0.6, cd: 7, r: 58, dmg: 0.6, push: 260, up: { r: 1.4, dmg: 1.5 }, upT: 'a bigger, harder burst', about: 'Hold: fly at the mouse. Let go: blast all near.' },
    // (K10-U) prism: n beams, spread radians apart, each x dmg as strong and with its own heat. reel: v, reach: how fast and far the hook flies;
    // pull: px/s; hold: seconds in the claw (+ grip x your Grip; rocks x rock); rest: (K10-Z) the rest is cd / (1 + rest x your Grip); crush: x your crash damage a second, while you hold Shoot; max: the longest pull;
    // free: seconds before a ship that got out can be hooked again; toss: how fast it goes when let go
    prism: { name: 'Prism', how: 'hold', n: 3, spread: 0.36, dmg: 0.5, up: { dmg: 1.6 }, upT: 'the three beams burn harder', about: 'Hold: the beam splits into three weaker ones.' },
    reel: { name: 'Reel In', how: 'click', cd: 6, v: 440, reach: 175, r: 4, pull: 260, hold: 0.8, grip: 1.2, rest: 0.7, rock: 5, crush: 1, max: 1.6, free: 3, toss: 170, up: { reach: 1.35, crush: 1.4 }, upT: 'reaches further, crushes harder', about: 'Click: hook, again: throw it. Hold Shoot: crush.',
      // (K11-C) a THROW (click again with something in the claw): it flies off at throw px/s and for `fly` seconds smashes what it meets for slam x your crash
      // damage (x how fast it still goes; itself takes self x that). All it breaks or pops is yours. PROVISIONAL.
      throw: 270, fly: 3, slam: 2.2, self: 0.5, stun: 0.5 }, // (stun: seconds a thrown ship can't steer)
    quake: { name: 'Rock Quake', how: 'click', cd: 8, r: 64, dmg: 6, up: { r: 1.5, dmg: 1.5 }, upT: 'a bigger, harder quake', about: 'Click: crack every rock close to you.' },
    shell: { name: 'Hard Shell', how: 'click', cd: 16, time: 3, x: 0.25, move: 0.6, up: { time: 1.6 }, upT: 'lasts longer', about: 'Click: for {time} s hits do a quarter. Slow.' },
    // (K11-C) Strafing Run (it was Broadside, its id stays 'side'): it rushes the way you aim at v px/s for `time` seconds, and both sides fire a shot
    // every `every` seconds (x dmg), so you rake whatever you fly past. PROVISIONAL.
    side: { name: 'Strafing Run', how: 'click', cd: 7, time: 0.7, v: 250, every: 0.06, dmg: 0.8, up: { time: 1.5, dmg: 1.4 }, upT: 'a longer run, harder shots', about: 'Click: rush at your aim, both sides firing.' },
    frost: { name: 'Frost Shot', how: 'click', cd: 8, dmg: 1.3, slow: 2.5, x: 0.5, up: { slow: 1.8 }, upT: 'slows for longer', about: 'Click: makes a ship fly half as fast for {slow} s.' },
    split: { name: 'Half Guard', how: 'toggle', guard: 75, hit: 1, up: { guard: 1.5, hit: 1.4 }, upT: 'guards see further, hit harder', about: 'Click: half your drones guard you, half attack.' }, // guard: they go for a foe this close to your ship
    // (K11-A) bang: r, dmg: x the size and the damage of a mine's own blast. decoy: the fake ship flies on for time seconds (or until n shots hit it), and the bots go for it.
    // moon: v: how fast it flies off (px/s), time: for how long, dmg: x a swing at full speed
    bang: { name: 'Big Bang', how: 'click', cd: 6, r: 1.25, dmg: 1.2, up: { r: 1.35, dmg: 1.5 }, upT: 'bigger, harder blasts', about: 'Click: all your mines go off at once.' },
    decoy: { name: 'Decoy', how: 'click', cd: 12, time: 3.5, n: 4, up: { time: 1.8, cd: 0.75 }, upT: 'the fake lasts longer', about: 'Click: hide at once. A fake ship flies on for {time} s.' },
    moon: { name: 'Let Go', how: 'click', cd: 5, v: 330, time: 0.8, dmg: 1.5, up: { dmg: 1.5, time: 1.4 }, upT: 'flies further, hits harder', about: 'Click: the moon flies off and hits all in its way.' },
    // (K11-L) the right clicks of the level 150 ships. flakwall: `n4` shells fly out round you (v px/s for reach px) and burst like a Flak Shell (the same
    // r, dmg, push, n, bit, bitT). ghosts: two ghost ships `gap` px to your sides copy every shot you fire for `time` s, at dmg x its damage. sunburst: hold
    // to gather the beam for `time` s, let go: everything in a w px wide line down the beam takes dmg x its burn a second (x its heat, see heat). shadow: jump
    // to your aim (no further than reach) and stay hidden for `time` s. lance: every drone lines up and flies at your aim at v px/s for `time` s,
    // hitting x hit. snap: every mine flies at the nearest ship within reach of it at v px/s and goes off there (x r, x dmg). meteor: leap at your
    // aim (reach px) for `time` s, nothing can touch you; land: all within r take dmg x your crash damage. saw: both moons spin by themselves at
    // x spin a full swing for `time` s. All numbers PROVISIONAL.
    flakwall: { name: 'Flak Wall', how: 'click', cd: 9, n4: 4, v: 190, reach: 55, r: 28, dmg: 1.7, push: 170, n: 10, bit: 0.5, bitT: 0.3, up: { r: 1.35, n: 1.5, dmg: 1.4 }, upT: 'bigger bursts, more shrapnel', about: 'Click: four shells burst in a ring round you.' },
    ghosts: { name: 'Ghost Fleet', how: 'click', cd: 14, time: 4, gap: 26, dmg: 0.5, up: { time: 1.6, dmg: 1.5 }, upT: 'longer, and the ghosts hit harder', about: 'Click: two ghosts copy your shots for {time} s.' },
    sunburst: { name: 'Sunburst', how: 'hold', time: 1.1, min: 0.35, w: 9, dmg: 2.4, heat: 0.5, up: { dmg: 1.5, heat: 1.6 }, upT: 'a harder blast that keeps more heat', about: 'Hold: gather the beam. Let go: one huge blast.' },
    shadow: { name: 'Shadow Step', how: 'click', cd: 9, reach: 160, time: 1.2, up: { time: 1.8, cd: 0.75 }, upT: 'you stay hidden longer', about: 'Click: jump to your aim and stay hidden.' },
    lance: { name: 'Drone Lance', how: 'click', cd: 8, v: 330, time: 0.9, form: 0.25, hit: 1.6, up: { hit: 1.5, time: 1.4 }, upT: 'a longer, harder lance', about: 'Click: every drone flies at your aim in a line.' },
    snap: { name: 'Snap', how: 'click', cd: 7, v: 300, reach: 150, r: 1.2, dmg: 1.3, wait: 1.2, up: { r: 1.3, dmg: 1.5 }, upT: 'bigger, harder blasts', about: 'Click: every mine flies to the closest ship and blows.' },
    meteor: { name: 'Meteor Drop', how: 'click', cd: 9, reach: 190, time: 0.8, r: 62, dmg: 2.4, push: 280, up: { r: 1.4, dmg: 1.4 }, upT: 'a bigger, harder crater', about: 'Click: leap at the aim, safe, then slam.' },
    saw: { name: 'Buzzsaw', how: 'click', cd: 10, time: 3, spin: 1.5, up: { time: 1.6 }, upT: 'spins for longer', about: 'Click: both moons spin by themselves for {time} s.' },
  };
  for (const k of Object.keys(GS.ALT)) { const K = GS.ALT[k]; K.tpl = K.about; K.about = K.tpl.replace(/\{(\w+)\}/g, (_, n) => '' + K[n]); }
  for (const [k, a] of [['spark', 'dash'], ['twin', 'over'], ['rail', 'charge'], ['hive', 'mirror'], ['ram', 'charge2'], ['quad', 'fwd'], ['flak', 'blast'], ['sniper', 'scope'], ['swarm', 'split'] /* (K11-A: its old one again; Defend went to the Swarm Queen) */, ['queen', 'defend'], ['mineMoth', 'bang'], ['nightRay', 'decoy'], ['moonJockey', 'moon'], ['nova', 'nova'], ['sunlens', 'prism'], ['towhook', 'reel'], ['rCorsair', 'side'], ['rProspector', 'quake'], ['rLancer', 'frost'], ['rWarden', 'split'], ['rHauler', 'shell']]) GS.CLS[k].alt = a; // (a ship that stayed keeps its move)
  GS.CLS.quad.fwd = GS.CLS.quad.guns.map((g, i) => (i < 2 ? g : G(0, i === 2 ? -5.6 : 5.6, 13, 1.3, { dmg: g.dmg, off: g.off }))); // its guns while it holds All Forward
  // (K11-L) the third stage, at level 150: one ship for each level 40 ship (from: that one). It is that ship made better, with one new trick and a right
  // click of its own, and it keeps that ship's secret stat (which helps the new trick too). t3: a level 150 ship (a gold rim). The ships that stayed
  // at 40 have none of their own. All numbers PROVISIONAL.
  //   hail: its shots burst into shrapnel after `at` s: n bits (+ nPer x Barrage) at bit x the shot, spread a radians, flying for life s.
  //   broad: two side cannons that fire by themselves every `every` s (x its reload) at a ship beside it (arc radians off its side, reach px)
  //   that it is fighting: one it hit, one that hit it, or one with a bounty. dmg: x a shot. (Barrage counts for them too.)
  //   beam.thru: the beam goes through this many ships and rocks (x thruX for each one behind); keep: the heat stays when it moves to a new one.
  //   cloak.hit: a hit does not show you. bomb: a popped drone blows up: r px, x dmg its hit. web: mines closer than len px (+ lenPer x Magnet)
  //   are joined by a string that burns ships for dps x its blast a second and slows them. trail: boosting leaves fire (dps x its crash a
  //   second, life s, a spot every gap s). moon.n: how many moons.
  const top3 = (id, from, o) => { const F = GS.CLS[from]; GS.CLS[id] = Object.assign({}, F, { from, at: 150, old: undefined, fam: undefined, t3: true }, o, { more: Object.assign({}, F.more, o.more) }); };
  top3('hailstorm', 'flak', { name: 'Hailstorm', r: 8, alt: 'flakwall', guns: [G(-0.6, 0, 12, 1.5, { dmg: 0.62 }), G(-0.3, 0, 13, 1.5, { dmg: 0.68, off: 0.5 }), G(0, 0, 16, 2.2, { dmg: 0.95, r: 3 }), G(0.3, 0, 13, 1.5, { dmg: 0.68, off: 0.5 }), G(0.6, 0, 12, 1.5, { dmg: 0.62 })],
    hail: { at: 0.3, n: 4, nPer: 6, bit: 0.42, a: 0.55, life: 0.28 }, hull: 1.4, move: 1.04, more: { reload: 4, power: 2, barrage: 20 },
    about: 'Five guns. Every shot bursts into shrapnel.', desc: 'Five guns in a wide fan, and every shot bursts into shrapnel after a moment. Its right click throws four shells round you. Secret stat: Barrage (more shrapnel too).' });
  top3('dread', 'rCorsair', { name: 'Dread Corsair', r: 8, alt: 'ghosts', guns: GS.CLS.rCorsair.guns.map((g) => Object.assign({}, g, { dmg: Math.round(g.dmg * 125) / 100 })),
    broad: { every: 0.8, dmg: 1.1, reach: 125, arc: 0.8 }, hull: 1.45, move: 1.17, more: { reload: 3, thrust: 3, barrage: 16 },
    about: 'Three guns, and side cannons that shoot by themselves.', desc: 'Three guns in front and two side cannons that fire by themselves at a ship beside you that you are fighting. Its right click brings two ghost ships. Secret stat: Barrage.' });
  top3('crown', 'sunlens', { name: 'Solar Crown', r: 8, alt: 'sunburst', beam: Object.assign({}, GS.CLS.sunlens.beam, { len: 165, dmg: 1.15, thru: 2, thruX: 0.7, keep: true }), hull: 1.45, move: 1.04, more: { power: 4, speed: 3, reload: 2, focus: 20 },
    about: 'A beam that burns through ships and keeps its heat.', desc: 'Its beam burns right through a ship into the ones behind, and the heat stays when you move to another. Hold right click for a Sunburst. Secret stat: Focus.' });
  top3('wraith', 'nightRay', { name: 'Void Wraith', r: 8, alt: 'shadow', cloak: Object.assign({}, GS.CLS.nightRay.cloak, { after: 0.7, near: 24, hit: true, first: 1.7 }), guns: [G(0, 0, 19, 1.6, { dmg: 3.3, rate: 1.5, spd: 1.65, spread: 0.012, recoil: 2 })], hull: 1.25, move: 1.16, more: { power: 4, speed: 2, thrust: 3, ambush: 20 },
    about: 'Hides sooner, and a hit does not show it.', desc: 'It hides after a short moment, getting hit does not show you, and only ships right beside you can see you. Its right click jumps you to your aim. Secret stat: Ambush.' });
  top3('empress', 'queen', { name: 'Hive Empress', r: 9, alt: 'lance', drones: 16, droneT: 0.7, bomb: { r: 20, dmg: 1.5 }, hatches: [[0, 14], [1.57, 13], [-1.57, 13], [Math.PI, 13], [0.78, 13], [-0.78, 13]], hull: 1.55, move: 0.98, more: { cap: 24, power: 4, hull: 2 },
    about: '16 drones. A popped drone blows up.', desc: 'Sixteen drones, and each one that gets popped blows up and hurts what is near. Her right click throws every drone at your aim in one line. Secret stat: Capacity.' });
  top3('weaver', 'mineMoth', { name: 'Web Weaver', r: 8, alt: 'snap', mines: Object.assign({}, GS.CLS.mineMoth.mines, { n: 14 }), web: { len: 60, lenPer: 40, dps: 0.7, slow: 0.4 }, guns: [G(0, 0, 11, 2.4, { dmg: 2.7, rate: 1.3, spd: 1.5, spread: 0.1, r: 3 })], hull: 1.35, move: 1.1, more: { power: 4, reload: 3, magnet: 20 },
    about: 'Its mines are joined by laser strings.', desc: 'Mines close together are joined by a laser string that burns and slows ships that fly through. Its right click pulls every mine to the closest ship. Secret stat: Magnet (longer strings too).' });
  top3('breaker', 'nova', { name: 'Star Breaker', r: 9, alt: 'meteor', spikes: { n: 14, arc: Math.PI * 2 }, trail: { dps: 0.5, life: 1.6, gap: 0.05, r: 7 }, body: 4.4, hull: 2.1, move: 1.26, more: { ram: 5, hull: 4, thrust: 3, plating: 20 },
    about: 'Spikes all round, and a fire trail when you boost.', desc: 'Spikes all the way round, and boosting leaves a trail of fire behind you. Its right click leaps you at your aim: nothing can hit you until you slam down. Secret stat: Resistance.' });
  top3('twinmoons', 'moonJockey', { name: 'Twin Moons', r: 8, alt: 'saw', moon: Object.assign({}, GS.CLS.moonJockey.moon, { n: 2, dmg: 2.3 }), body: 2.1, hull: 2.2, move: 1.1, more: { ram: 5, hull: 4, chain: 20 },
    about: 'Two moons on two chains.', desc: 'Two moons, one on each side, so there is no safe side. Its right click spins both by themselves. Secret stat: Chain.' });
  GS.T3_IDS = ['hailstorm', 'dread', 'crown', 'wraith', 'empress', 'weaver', 'breaker', 'twinmoons'];
  GS.altOf = (cls) => GS.ALT[(GS.CLS[cls] || {}).alt] || null;
  GS.CLS_IDS = Object.keys(GS.CLS);
  // (K10-P) STAY: at level 20 and 30 you can keep the ship you have instead of picking a new one. It gets better at what it does, looks
  // the same (with gold marks, `mk` of them) and gets a secret stat of its own, Mastery, next to the one it had. They are not in CLS_IDS
  // (those stay the 21 ships to collect). base: the ship it is; late: a Spark Pod that stayed can still pick a new ship from this level.
  const stay = (id, base, from, at, mk, name, o) => { const B = GS.CLS[base]; GS.CLS[id] = Object.assign({}, B, { name, base, from, at, old: undefined, stay: true, mk }, o, { more: Object.assign({}, B.more, { mastery: 12 }, o.more) }); };
  stay('spark2', 'spark', 'spark', 20, 1, 'Spark Pod II', { guns: [G(0, 0, 14, 1.8, { dmg: 1.4, spd: 1.1, spread: 0.04 })], hull: 1.12, move: 1.06, late: 30,
    about: 'Your Spark Pod, better: a stronger gun, tougher, quicker.', desc: 'Stay a Spark Pod. Its gun hits 40% harder, and it is tougher and quicker. At level 30 you can stay again or still pick a new ship. Secret stat: Mastery.' });
  stay('spark3', 'spark', 'spark2', 30, 2, 'Spark Pod III', { guns: [G(0, 0, 15, 2.2, { dmg: 2.1, spd: 1.2, spread: 0.03, r: 3 })], hull: 1.3, move: 1.12, more: { mastery: 18, reload: 2, thrust: 2 }, late: 0,
    about: 'The best a Spark Pod can be. Big shots, tough and quick.', desc: 'The little pod that never changed. Shots that hit twice as hard, a tough hull and quick engines. The most room for Mastery.' });
  stay('twin2', 'twin', 'twin', 30, 2, 'Twin Lance II', { guns: [G(0, -2.6, 15, 1.6, { dmg: 1 }), G(0, 2.6, 15, 1.6, { dmg: 1 })], hull: 1.15, move: 1.05,
    about: 'Your Twin Lance, better: both guns hit harder.', desc: 'Stay a Twin Lance. Both guns hit over 40% harder, and it is tougher. Secret stats: Barrage and Mastery.' });
  stay('rail2', 'rail', 'rail', 30, 2, 'Long Rail II', { guns: [G(0, 0, 20, 1.6, { dmg: 2.5, rate: 1.5, spd: 1.55, spread: 0.015, recoil: 2 })], hull: 1.15, move: 1.05,
    about: 'Your Long Rail, better: harder, faster, further shots.', desc: 'Stay a Long Rail. Harder and faster shots, sooner than a Star Sniper reloads, and a tougher hull. Secret stats: Pierce and Mastery.' });
  stay('hive2', 'hive', 'hive', 30, 2, 'Hive Pod II', { drones: 6, droneT: 0.75, hull: 1.2, move: 1.05,
    about: 'Your Hive Pod, better: 6 drones that come out sooner.', desc: 'Stay a Hive Pod. 6 drones that come out sooner, and a tougher, quicker ship than a Swarm Mother. Secret stats: Capacity and Mastery.' });
  stay('ram2', 'ram', 'ram', 30, 2, 'Comet Ram II', { guns: [G(0, 0, 11, 1.8, { dmg: 1.1 })], body: 2.9, hull: 1.5, move: 1.18,
    about: 'Your Comet Ram, better: hits harder and keeps its gun.', desc: 'Stay a Comet Ram. It crashes harder, is tougher, and keeps a gun that is worth using. Secret stats: Resistance and Mastery.' });
  // (K11-A) and at level 40: every ship you can have at 30 can stay once more. Better guns, beam, spikes, health and speed, and two more drones; a ship that
  // stayed before is its third (III, and the most room for Mastery). PROVISIONAL.
  GS.STAY40 = { dmg: 1.3, body: 1.22, hull: 1.15, move: 1.04, drones: 2 };
  for (const [id, from, name] of [['spark4', 'spark3', 'Spark Pod IV'], ['twin3', 'twin2', 'Twin Lance III'], ['rail3', 'rail2', 'Long Rail III'], ['hive3', 'hive2', 'Hive Pod III'], ['ram3', 'ram2', 'Comet Ram III'], ['quad2', 'quad', 'Quad Lance II'], ['rProspector2', 'rProspector', 'Prospector II'],
    ['sniper2', 'sniper', 'Star Sniper II'], ['rLancer2', 'rLancer', 'Frost Lancer II'], ['swarm2', 'swarm', 'Swarm Mother II'], ['rWarden2', 'rWarden', 'Void Warden II'], ['towhook2', 'towhook', 'Tow Hook II'], ['rHauler2', 'rHauler', 'Star Hauler II']]) {
    const F = GS.CLS[from], K = GS.STAY40, r2 = (v) => Math.round(v * 100) / 100, gun = (g) => Object.assign({}, g, { dmg: r2(g.dmg * K.dmg) }), own = (F.base ? GS.CLS[F.base] : F).name, what = F.drones ? 'two more drones' + (F.guns.length ? ', a stronger gun' : '') : F.guns.length ? (F.guns.length > 1 ? 'stronger guns' : 'a stronger gun') : 'a harder crash';
    stay(id, F.base || from, from, 40, F.stay ? 3 : 1, name, Object.assign({ guns: F.guns.map(gun), body: r2(F.body * K.body), hull: r2(F.hull * K.hull), move: r2(F.move * K.move), late: 0, more: Object.assign({}, F.more, { mastery: F.stay ? 18 : 12 }),
      about: 'Your ' + own + ', better: ' + what + '.', desc: 'Stay ' + (/^[AEIOU]/.test(own) ? 'an ' : 'a ') + own + '. It gets ' + what + ', and it is tougher and a bit quicker.' }, F.drones ? { drones: F.drones + K.drones, droneT: F.droneT } : null, F.fwd ? { fwd: F.fwd.map(gun) } : null));
  }
  GS.STAY_IDS = Object.keys(GS.CLS).filter((k) => GS.CLS[k].stay);
  // (K11-A) the kind a ship is: the level 20 ship it goes back to (null for a Spark Pod that stayed, and for Campaign ships)
  GS.famOf = (cls) => { let C = GS.CLS[cls], k = cls; while (C && C.from && C.from !== 'spark') { k = C.from; C = GS.CLS[k]; } return C && C.from === 'spark' && !C.stay && !C.camp ? k : null; };
  GS.baseOf = (cls) => (GS.CLS[cls] && GS.CLS[cls].base) || cls; // the ship it is, whether it stayed or not
  // drones: speed px/s, hp, dmg (crash damage a hit, x Power), r size, respawn: seconds for a new one, orbit: how far they
  // circle when you don't aim them
  // (K8-G) leash: drones only fly this far from their ship (they had no limit). PROVISIONAL.
  // (K10-F) 118 -> 90: drones start slower, and each Speed point adds more (per 0.08 -> 0.12), so they catch up at about 20 points.
  // guard: split drones (right click) that guard you go for a foe this close to your ship. PROVISIONAL.
  // (K10-V) leashPer: how much further they fly for each Speed point: much less than a gun ship gets for it (BASE.shotSpdPer). PROVISIONAL.
  GS.DRONE = { speed: 90, per: 0.12, guard: 75, hp: 10, dmg: 5, r: 3, respawn: 1.4, orbit: 18, life: 99, leash: 130, leashPer: 0.04, gap: 9 }; // (K9-W) gap: a ship's own drones keep this far apart (never stack)
  // (K9-X) bumps. knock: how hard two things shove each other apart (BUMPS in Settings; classic = as it was before).
  // weight: the heavier one moves less. Crash damage grows with speed: x min standing still, x1 at `ref` px/s, up to x max;
  // take: how much of that a rock does back to you; hold: seconds a hit still counts the speed you came in with. PROVISIONAL.
  GS.BUMP = { light: { name: 'LIGHT', knock: 0.65, weight: true }, classic: { name: 'CLASSIC', knock: 1, weight: false },
    ids: ['light', 'classic'], def: 'light', ref: 74, min: 0.6, max: 2.5, take: 0.5, hold: 0.3 };
  // (K9-X) Pierce on rocks: the chance a shot goes on through a rock it did not pop (base + the ship's Pierce share, at most max)
  GS.ROCKPIERCE = { base: 0.2, max: 0.85 };
  // rocks: hp, xp for the one who pops it, r size, body (crash damage a second / 3), w: how often it shows up
  GS.ROCKS = {
    shard: { name: 'Ice Shard', hp: 10, xp: 10, r: 5, body: 4, w: 62 },
    ore: { name: 'Ore Block', hp: 32, xp: 25, r: 6, body: 6, w: 30 },
    gem: { name: 'Star Gem', hp: 130, xp: 130, r: 8, body: 10, w: 8 },
    // (K8-N) three more minerals for a round (look/pal: drawn like the Campaign's rocks; fast: drifts quicker). PROVISIONAL.
    jade: { name: 'Jade Crystal', hp: 60, xp: 65, r: 7, body: 7, w: 10, look: 'shard', pal: ['#1a6a4a', '#3ac88a', '#a8ffd8', '#ffffff'] },
    gold: { name: 'Gold Nugget', hp: 18, xp: 45, r: 5, body: 5, w: 6, fast: 5, look: 'lump', pal: ['#7a5010', '#d8a020', '#ffe070', '#fffbe0'] },
    geode: { name: 'Nova Geode', hp: 240, xp: 300, r: 9, body: 12, w: 3, look: 'gem', pal: ['#6a1a3a', '#e04a7a', '#ffb0c8', '#ffffff'] },
    // (K10-F) meteors: big, hard rocks that never stop flying (met: their speed), with a glowing tail. The harder ones give more.
    // mat, n and also: what they hold in the Campaign. PROVISIONAL.
    metIron: { name: 'Iron Meteor', hp: 90, xp: 110, r: 9, body: 9, w: 5, met: 16, look: 'meteor', pal: ['#4a3a34', '#8a6450', '#d0a080', '#ffd8b0'], mat: 'iron', n: [4, 6], also: [['copper', 1, 2]] },
    metCrystal: { name: 'Crystal Meteor', hp: 190, xp: 260, r: 10, body: 11, w: 3, met: 18, look: 'meteor', pal: ['#1a5a80', '#4aa8d8', '#b0f0ff', '#ffffff'], mat: 'frost', n: [4, 6], also: [['gem', 1, 1]] },
    metMagma: { name: 'Magma Meteor', hp: 340, xp: 520, r: 11, body: 14, w: 1.5, met: 20, look: 'meteor', pal: ['#5a1408', '#b83210', '#ff8a2a', '#ffe070'], mat: 'magma', n: [7, 10], also: [['ember', 3, 5]] },
    metVoid: { name: 'Void Meteor', hp: 600, xp: 1050, r: 13, body: 16, w: 0.7, met: 14, look: 'meteor', pal: ['#14062e', '#4a1a9a', '#b05aff', '#ffb0ff'], mat: 'void', n: [10, 14], also: [['gem', 2, 3]] },
    // (K10-V) only in the deep belt (w: 0 = nowhere else): the best XP for the work, after a Comet Core. PROVISIONAL.
    dust: { name: 'Stardust Cluster', hp: 320, xp: 800, r: 10, body: 12, w: 0, look: 'gem', pal: ['#23408a', '#6aa8ff', '#d8f0ff', '#ffffff'] },
    quasar: { name: 'Quasar Heart', hp: 1000, xp: 2800, r: 13, body: 18, w: 0, look: 'gem', pal: ['#7a1a3a', '#ff7a2a', '#ffe070', '#ffffff'] },
    comet: { name: 'Comet Core', hp: 300, xp: 1100, r: 8, body: 16, w: 0 }, // (K8-M) 600 -> 1100 XP, and it breaks into rocks (COMET.bits)
  };
  GS.ROCK_COUNT = 70;
  GS.ROCK_KINDS = ['shard', 'ore', 'gem', 'jade', 'gold', 'geode', 'metIron', 'metCrystal', 'metMagma', 'metVoid', 'dust', 'quasar']; // (K8-N) the rocks a round makes
  GS.COMET = { every: [45, 75], speed: 44, life: 26, bits: [['gem', 2], ['ore', 4]] };   // a Comet Core streaks across now and then; (K8-M) bits: what it breaks into. PROVISIONAL.
  GS.KILL = { base: 75, share: 0.6 };                    // popping a ship: base + share of its XP. (K10-F) 30 -> 75, 40% -> 60%. PROVISIONAL.
  // (K10-Z) the race for first place, in a round that asks for it (race: true; the game always does). The ship in front (from level `from`)
  // gets `tax` x the XP, whoever it is; the `best` best bots behind it get `fast` x; and bots like the ship in front more: lure: x how far away it
  // seems to Easy and Normal pilots, keen: added to how much Hard and Impossible ones like it, hunt: every second the
  // nearest this many bots that could take it on (at least `near` x its level) drop their rocks and fly to it, and dare more (they do not come alone). PROVISIONAL.
  GS.RACE = { from: 12, tax: 0.8, best: 3, fast: 1.25, lure: 0.7, keen: 0.8, hunt: 4, near: 0.5 };
  // (K11-A) WORMHOLES, in a round that asks for them (holes: true; the game always does): now and then two linked ones pop up. Fly into one and you come
  // out of the other, your drones too. first, every: seconds until the first pair, and from one pair to the next; open: they grow for this long before
  // they work; life: how long they stay; r: their size; apart: the least px between the two; clear: they never open this close to a ship; max: pairs
  // at once; far: the chance that one of the two is in another area (the outer or the deep belt). A hole asks for no level: you may stay in the area it
  // brought you to until you leave it. rest: seconds before a ship can use one again; out: how fast it comes out. curious: the chance that a bot
  // with nothing better to do flies into one it sees. They have their own dice (R.hrnd). PROVISIONAL.
  // (K11-C) much rarer: first [20, 45] -> [75, 130], every [30, 60] -> [100, 170], max 2 -> 1. follow: the chance that a police ship that saw the ship it
  // is after go in follows it through (by force); the rest lose it at once. PROVISIONAL.
  GS.HOLE = { first: [75, 130], every: [100, 170], open: 1.5, life: [18, 28], r: 12, apart: 420, clear: 70, max: 1, far: 0.45, rest: 2.5, out: 130, curious: 0.3, cols: ['#b05aff', '#5ae0ff'],
    follow: { police: 0.15, swat: 0.4, army: 0.65 } };
  // how the bot pilots play, by difficulty. react: seconds before they act on something new (min, max); aim: aim error
  // (radians, grows with distance and the target's speed); lead: how well they aim ahead of a moving target; turn: how
  // fast they can turn (radians/s); see: how far they see; mem: how long they remember where you were; think: seconds
  // between decisions; slip: chance a decision is a mistake; flee: hull share at which they run
  GS.DIFF = {
    easy: { name: 'Easy', react: [0.4, 0.65], aim: 0.22, lead: 0.3, turn: 5, see: 170, mem: 1.2, think: 0.45, slip: 0.18, flee: 0.45, stat: 0.6, skill: [0.05, 0.5] },
    normal: { name: 'Normal', react: [0.25, 0.5], aim: 0.13, lead: 0.6, turn: 7, see: 190, mem: 2, think: 0.32, slip: 0.08, flee: 0.35, stat: 0.85, skill: [0.25, 0.75] },
    hard: { name: 'Hard', react: [0.18, 0.32], aim: 0.06, lead: 0.88, turn: 9.5, see: 210, mem: 3.4, think: 0.2, slip: 0.025, flee: 0.27, stat: 1, skill: [0.58, 0.97], smart: 0.62 }, // (K10-Z) a bit sharper
    // (K10-D) Impossible: every pilot is an ace and flies like a grown one from level 1 (grown: the least GS.growth), and likes to
    // go after you (you: x how far away you seem; under 1 = it picks you over others). No extra health, damage or XP, and it
    // still sees only your screen, takes 0.18 s or more to react and can miss. PROVISIONAL.
    impossible: { name: 'Impossible', react: [0.18, 0.2], aim: 0.03, lead: 0.95, turn: 13, see: 230, mem: 5, think: 0.12, slip: 0.01, flee: 0.24, stat: 1, skill: [0.9, 1], grown: 0.6, you: 0.7, smart: 1 },
  };
  GS.DIFF_IDS = ['easy', 'normal', 'hard', 'impossible'];
  // (K8-O) bots sharpen as they grow (in a round; not Campaign pirates): nothing changes up to level `from`, and by level `to`
  // a bot's aim error is x(1 - aim), its reaction x(1 - react) (never under 0.18 s), turning x(1 + turn), time between
  // decisions x(1 - think), mistakes x(1 - slip), dodging + dodge, firing cone x(1 - cone), leading its aim + lead. A grown bot
  // also goes after smaller ships (hunt: how much it likes one 5+ levels under it) and boosts after a hurt one. PROVISIONAL.
  GS.GROW = { from: 15, to: 45, aim: 0.35, react: 0.25, turn: 0.25, think: 0.3, slip: 0.6, dodge: 0.25, cone: 0.3, lead: 0.15, hunt: 0.35 };
  // (K8-O) what a bot notices. Sight is a box the shape of your screen: `see` across either way and see x tall up and down.
  // Outside it, it only learns where a ship is when that ship shoots (from up to see x hear away, for shotT seconds after a
  // shot, off by about blur px) or hits it. A ship it only heard: it goes to look (half as keen as for one it sees: ear) and
  // gives up after `look` seconds without seeing it, then pays that ship's shots no mind for `deaf` seconds. PROVISIONAL.
  GS.SENSE = { tall: 0.5625, hear: 1.6, shotT: 0.6, blur: 40, ear: 0.5, look: 5, deaf: 8 };
  // (K9-Y) a bot never sees further than you can: its sight box is at most your screen at the widest zoom (half its width)
  GS.SENSE.view = GS.W / 2 / Math.min(...GS.ZOOM.steps);
  // (K9-Y) each bot is a person of its own: numbers rolled once per bot between [lo, hi]. hold: seconds it sticks with
  // what it decided (no flipping every moment); weave: seconds between changes of side when it circles; startle: extra
  // seconds before it reacts to a hit from a ship it had not seen; nerve: 0 = backs off first when hit by surprise,
  // 1 = turns and fights; range: x how far away it likes to fight; lapse: chance a thought is a lapse (looks away a while).
  // PROVISIONAL.
  GS.PERSONA = { hold: [0.9, 2.4], weave: [1.4, 4], startle: [0.1, 0.55], nerve: [0, 1], range: [0.8, 1.25], lapse: [1, 3] };
  // (K7-Z) every bot is its own pilot: a skill rolled in the difficulty's skill range (0 = new, 1 = ace) and a style.
  // fight: chance it takes on a ship it meets; grudge: chance it goes after one that hit it; flee: added to when it runs;
  // heal: hull share it mends back to before it comes back; weak: how much it likes a hurt target
  GS.STYLES = {
    bold: { name: 'Bold', fight: 0.95, grudge: 0.95, flee: -0.08, heal: 0.6, weak: 0.3 },
    careful: { name: 'Careful', fight: 0.6, grudge: 0.65, flee: 0.12, heal: 0.9, weak: 0.5 },
    hunter: { name: 'Hunter', fight: 0.85, grudge: 0.8, flee: 0, heal: 0.75, weak: 1 },
    miner: { name: 'Miner', fight: 0.4, grudge: 0.8, flee: 0.05, heal: 0.8, weak: 0.2 },
  };
  GS.STYLE_IDS = Object.keys(GS.STYLES);
  // (K10-P) Hard and Impossible pilots in a round (DIFF.smart) think like players: they weigh what a fight or a rock would bring
  // against the time it takes, size a ship up by what you can see too (its level, its kind, its health bar), fly round shots, rocks and
  // rams they have noticed, and each wants something else. GOALS: what a pilot is after. All are x how much it likes something:
  // fight: ships at all, rock: rocks, rare: comets and meteors; and more (+) for a ship that is hurt (weak), first on the board (top),
  // in a fight already (busy) or as strong as itself (even). sure: the odds it wants before it takes a fight on (0.5 = an even one);
  // flee: added to when it runs; home: it keeps to its own patch of the belt; far: how much it likes the outer belt. PROVISIONAL.
  GS.GOALS = {
    climb: { name: 'Climber', fight: 0.7, rock: 1.5, rare: 1.3, weak: 0.5, top: 0, busy: 0, even: 0, sure: 0.56, flee: 0.06, home: 0, far: 1.2 },
    hunt: { name: 'Hunter', fight: 2.6, rock: 0.8, rare: 1, weak: 1.5, top: 0, busy: 0.3, even: 0, sure: 0.44, flee: -0.03, home: 0, far: 0.6 },
    crown: { name: 'Crown chaser', fight: 1.5, rock: 1.1, rare: 1.2, weak: 0.4, top: 2.5, busy: 0.2, even: 0.2, sure: 0.4, flee: 0, home: 0, far: 0.8 },
    vulture: { name: 'Scavenger', fight: 1.3, rock: 1, rare: 1, weak: 2.2, top: 0, busy: 2, even: 0, sure: 0.5, flee: 0.08, home: 0, far: 0.8 },
    duel: { name: 'Duelist', fight: 2.2, rock: 0.9, rare: 0.8, weak: 0.1, top: 0.4, busy: -0.4, even: 1.5, sure: 0.38, flee: -0.06, home: 0, far: 0.5 },
    guard: { name: 'Homebody', fight: 1.2, rock: 1.2, rare: 0.8, weak: 0.3, top: 0, busy: 0, even: 0.2, sure: 0.45, flee: 0.02, home: 1, far: 0 },
    roam: { name: 'Explorer', fight: 0.8, rock: 1.1, rare: 3, weak: 0.4, top: 0, busy: 0, even: 0, sure: 0.5, flee: 0.04, home: 0, far: 3 },
  };
  GS.GOAL_IDS = Object.keys(GS.GOALS);
  // (K10-S) POLICE, in a round only (POLICE in Settings turns it off). (K10-V) They work like in GTA now, with stars. A crime is popping a
  // ship `gap` or more levels under you, or a police ship that is after you. need: how many crimes make 1, 2, 3, 4 and 5 stars. The first
  // star sends the police, `warn` seconds later, for that ship only. waves: who comes at each star and how many are after you at once;
  // when your stars go up, more come after `more` seconds, and when you popped them all the next ones come after `again`.
  // Getting away: they see about a screen, like every bot, and tell each other where you are. know: seconds after they fly in that they
  // surely know it; lose: seconds nobody has to see you (by stars) until they have lost you and go home. Then you lose a star every
  // `fade` seconds without a crime. self: (K10-Z) who hits you first is fair game to you for this many seconds after its last hit. far: how far away they fly in (px); most: the most police ships in a round (bots wait their turn). PROVISIONAL.
  GS.POLICE = { gap: 50, need: [1, 3, 6, 10, 15], warn: 6, more: 5, again: 10, know: 4, lose: [6, 7, 9, 11, 13], fade: 10, self: 60, far: [260, 330], most: 24,
    waves: [null, ['police', 2], ['police', 3], ['swat', 4], ['army', 4], ['army', 6]] };
  // the three forces. cls: their ships (they take turns); lvl: levels over the wanted ship; hullX: x health; fit: their main stats, as a share
  // of full for a level 50 ship, and one over this many levels more of it a level (x: of all that); diff, sk: how well they fly; prize: x the
  // XP for popping one (they keep coming, so it is little). Space Police are weak and slow, the Army is as hard as the police were. PROVISIONAL.
  // (K11-A) all three a bit stronger: about 15% more health (hullX), and their guns hit about 12% harder (GS.CLS.cop and the rest).
  // guess: (K10-W) when they lose sight of it, for how many seconds they fly on the way it was going (a ship that turns then fools them)
  GS.FORCES = {
    police: { name: 'SPACE POLICE', tag: 'Police', cls: ['cop'], lvl: -5, hullX: 0.46, fit: [0.4, 120], x: 0.5, diff: 'normal', sk: 0.5, guess: 1, prize: 0.04 },
    swat: { name: 'SPACE SWAT', tag: 'SWAT', cls: ['swat', 'swat', 'copRail'], lvl: 0, hullX: 0.8, fit: [0.45, 160], x: 0.85, diff: 'hard', sk: 0.8, guess: 2.5, prize: 0.06 },
    army: { name: 'SPACE ARMY', tag: 'Army', cls: ['army', 'tank', 'army'], lvl: 5, hullX: 0.92, fit: [0.5, 200], x: 0.95, diff: 'impossible', sk: 1, guess: 4, prize: 0.08 },
  };
  // (K10-V) BOUNTY, at 5 stars: everyone's map shows that ship and every bot that may go there comes for it. Who pops it gets `xp` x its XP and
  // `base` more on top of the normal prize. keen: how much more bots like that ship than another. Popping ships that are not police is
  // no crime then (they come for you). PROVISIONAL.
  GS.BOUNTY = { stars: 5, base: 500, xp: 0.4, keen: 3 };
  GS.STYLES.law = { name: 'Police', fight: 1, grudge: 1, flee: -0.5, heal: 0.5, weak: 0 }; // (not in STYLE_IDS, so no other bot gets it)
  // police ships: camp: true keeps them out of the ships you collect and out of saved rounds. (K10-V) slow: it never boosts
  GS.CLS.cop = { name: 'Police Cruiser', at: 1, camp: true, cop: true, slow: true, r: 7, guns: [G(0, -2.6, 15, 1.5, { dmg: 0.135 }), G(0, 2.6, 15, 1.5, { dmg: 0.135 })], fins: true, body: 1.6, hull: 1.3, move: 0.816, keep: 95, about: 'Two guns and a slow engine.' };
  GS.CLS.swat = { name: 'SWAT Breacher', at: 1, camp: true, cop: true, plate: true, r: 8, guns: [G(-0.22, 0, 13, 1.6, { dmg: 0.123 }), G(0.22, 0, 13, 1.6, { dmg: 0.123 }), G(0, 0, 15, 2, { dmg: 0.157, r: 3 })], body: 2, hull: 1.6, move: 0.772, keep: 75, about: 'Three guns in a fan, behind a thick plate.' };
  GS.CLS.army = { name: 'Army Fighter', at: 1, camp: true, cop: true, wings: true, r: 7, guns: [G(0, -4, 14, 1.4, { dmg: 0.146 }), G(0, 4, 14, 1.4, { dmg: 0.146, off: 0.5 })], body: 1.6, hull: 1.35, move: 0.76, keep: 100, about: 'Two guns and a fast engine.' };
  GS.CLS.tank = { name: 'Army Gunship', at: 1, camp: true, cop: true, plate: true, r: 9, guns: [G(0, 0, 19, 2.4, { dmg: 0.47, rate: 1.5, spd: 1.2, spread: 0.02, r: 3, recoil: 2 }), G(0, -5.5, 12, 1.3, { dmg: 0.1, off: 0.3 }), G(0, 5.5, 12, 1.3, { dmg: 0.1, off: 0.6 })], body: 2.4, hull: 2, move: 0.655, keep: 130, about: 'A big cannon and two small guns. Heavy.' };
  GS.CLS.copRail = { name: 'SWAT Marksman', at: 1, camp: true, cop: true, r: 7, guns: [G(0, 0, 21, 1.6, { dmg: 0.36, rate: 1.6, spd: 1.5, spread: 0.015, recoil: 2 })], scope: true, fins: true, body: 1.4, hull: 1.15, move: 0.742, keep: 170, about: 'One long gun. Keep moving.' };
  // (K10-S) GALAXY CHIPS buy looks (they change nothing else). A round pays a chip a level of the ship you lost (if it went up a level
  // since you came back, so popping again and again pays nothing), and the same for the ship you end with. The Campaign keeps your level
  // when you are popped, so there you get them for things you do. PROVISIONAL.
  GS.CHIPS = { camp: { boss: 100, again: 20, base: 25, job: 15, wreck: [0, 10, 20, 30], won: 250 } };
  // how they fly. steer: seconds between two looks at where to go (they press one of 8 directions, like your keys); shots: how far
  // ahead (s) they see a shot coming, once it has been in the air for as long as they take to react; guess: how far off a new pilot can
  // be about who is stronger; save: the share of boost they keep for getting away; track: how much steadier the aim gets on a target
  // they have had for a while; mend: they leave a fight they are losing by this much. PROVISIONAL.
  // How clever a difficulty is (DIFF.smart, 1 = all of it) sets the rest: note: the least share of shots they notice; slow: how much longer
  // between two looks; brave: how much longer they stay in a fight while hurt; wild: how much more they miss.
  GS.SMART = { steer: [0.07, 0.13], shots: 0.9, guess: 0.6, save: 0.45, track: 0.3, mend: 0.14, home: 230, note: 0.2, slow: 1.5, brave: 0.25, wild: 1 };
  // bot pilots: a name each (always shown as a bot), a colour, and how they like to grow
  GS.NAMES = ['Vega-7', 'Orrix-3', 'Kestrel', 'Bram-9', 'Lumen-4', 'Tycho-6', 'Wren-2', 'Pallas-8', 'Corvi-5', 'Ishi-1'];
  // stat order a build spends in (stat ids, turned into indexes into GS.STATS below), and the ships it branches to.
  // (K8-G) the old Boost points went to Thrust (which gives boost now). (K8-I) builds take their secret stat too (a ship that
  // can't take one skips it)
  GS.BUILDS = {
    // (K10-X) it is a list now: each of them, and the last ship, is as likely as the others. (K11-A) With the level 40 ships in both lists
    gunner: { st: ['reload', 'power', 'speed', 'reload', 'power', 'barrage', 'hull', 'speed', 'regen', 'thrust', 'barrage', 'reload', 'power', 'thrust', 'hull', 'speed', 'regen', 'barrage'], pref: ['twin', 'quad', 'flak'], or: ['rProspector', 'rCorsair'] },
    // (K10-U) or: about half of the pilots who would end in this build's last ship take this one instead (GS.botShip)
    sniper: { st: ['power', 'speed', 'reload', 'pierce', 'focus', 'magnet', 'ambush', 'power', 'speed', 'thrust', 'reload', 'pierce', 'focus', 'magnet', 'ambush', 'hull', 'thrust', 'regen', 'thrust', 'pierce', 'focus', 'magnet', 'ambush'], pref: ['rail', 'sniper', 'sunlens'], or: ['rLancer', 'nightRay'] },
    drones: { st: ['cap', 'power', 'speed', 'cap', 'reload', 'hull', 'cap', 'regen', 'power', 'speed', 'thrust', 'thrust', 'hull'], pref: ['hive', 'swarm', 'queen'], or: ['rWarden', 'mineMoth'] },
    rammer: { st: ['ram', 'hull', 'plating', 'grip', 'chain', 'regen', 'thrust', 'thrust', 'ram', 'plating', 'grip', 'chain', 'hull', 'regen', 'thrust', 'thrust', 'plating', 'grip', 'chain'], pref: ['ram', 'towhook', 'nova'], or: ['rHauler', 'moonJockey'] },
  };
  GS.BUILD_IDS = Object.keys(GS.BUILDS);
  // (K10-P) more ways to grow, for Hard and Impossible pilots: some stay with the ship they know
  Object.assign(GS.BUILDS, {
    bruiser: { st: ['hull', 'power', 'reload', 'hull', 'regen', 'power', 'barrage', 'reload', 'hull', 'speed', 'regen', 'power', 'barrage', 'thrust'], pref: ['twin', 'quad', 'flak'] },
    dasher: { st: ['reload', 'thrust', 'power', 'speed', 'thrust', 'reload', 'barrage', 'power', 'hull', 'speed', 'thrust', 'barrage', 'regen'], pref: ['twin', 'twin2', 'twin3'] },
    loner: { st: ['power', 'reload', 'mastery', 'speed', 'hull', 'power', 'reload', 'mastery', 'thrust', 'regen', 'mastery', 'hull', 'power'], pref: ['spark2', 'spark3', 'spark4'] },
    marksman: { st: ['power', 'speed', 'thrust', 'reload', 'pierce', 'power', 'reload', 'speed', 'mastery', 'hull', 'power', 'pierce', 'thrust', 'regen'], pref: ['rail', 'rail2', 'rail3'] },
    keeper: { st: ['power', 'cap', 'reload', 'speed', 'cap', 'power', 'hull', 'speed', 'mastery', 'reload', 'cap', 'thrust', 'regen'], pref: ['hive', 'hive2', 'hive3'] },
    bull: { st: ['hull', 'thrust', 'ram', 'plating', 'regen', 'hull', 'ram', 'thrust', 'mastery', 'plating', 'power', 'reload', 'hull'], pref: ['ram', 'ram2', 'ram3'] },
  });
  for (const k of Object.keys(GS.BUILDS)) GS.BUILDS[k].st = GS.BUILDS[k].st.map((id) => GS.SI[id]);
  // team colours: [dark, main, light]. 0 is you.
  GS.TEAMS = [
    ['#1a5a9a', '#3aa8ff', '#a8e0ff'], ['#9a1a2a', '#ff4a5a', '#ffb0b8'], ['#1a7a3a', '#4ae07a', '#b8ffd0'], ['#5a1a9a', '#b05aff', '#e8c0ff'],
    ['#9a5a10', '#ffa23a', '#ffdcaa'], ['#8a1a6a', '#ff5ac8', '#ffc0ec'], ['#7a7a10', '#e8e03a', '#fffab0'], ['#107a7a', '#3ae0d8', '#b8fff8'],
  ];
  // a ship's colours: its team's, or a paint's (K10-S: team is then the paint's id; 'cop' is the police)
  GS.COP = ['#1a2a7a', '#dfe8ff', '#ffffff'];
  GS.FORCE_COLS = { police: GS.COP, swat: ['#12141e', '#4a5270', '#b8c4e8'], army: ['#2a3a14', '#7a9a3a', '#dcf0a0'] }; // (K10-V) each force its own
  GS.cols = (team) => (typeof team === 'string' ? (GS.LOOK[team] || {}).cols || GS.FORCE_COLS[team] || GS.COP : GS.TEAMS[team % GS.TEAMS.length]);
  // (K10-S) the looks you can buy with Galaxy Chips, four kinds; you wear one of each. paint: cols [dark, main, light] and a pattern
  // (pat, with its colours pc); hat: rows of letters (HATC has their colours); trail and pop: drawn in game.js by id
  GS.LOOK_KINDS = [['paint', 'PAINT'], ['hat', 'HATS'], ['trail', 'TRAILS'], ['pop', 'POPS']];
  GS.HATC = { R: '#ff4a5a', Y: '#ffd23a', B: '#3aa8ff', W: '#ffffff', K: '#2a2a3e', G: '#4ae07a', P: '#ff8ad8', V: '#8a5aff', D: '#c89a1a', M: '#a83a78', S: '#5a5a78' };
  GS.LOOKS = [
    { id: 'mint', kind: 'paint', name: 'Mint', cost: 40, cols: ['#0f6a50', '#3fe0a8', '#c8ffea'] },
    { id: 'rose', kind: 'paint', name: 'Rose', cost: 60, cols: ['#8a1a4a', '#ff6a9a', '#ffd0e0'] },
    { id: 'sunset', kind: 'paint', name: 'Sunset', cost: 90, cols: ['#8a2a1a', '#ff7a4a', '#ffe0a0'], pat: 'half', pc: ['#ffc04a'] },
    { id: 'wasp', kind: 'paint', name: 'Wasp', cost: 140, cols: ['#3a3008', '#ffd23a', '#fff4b0'], pat: 'stripe', pc: ['#26221a'] },
    { id: 'shadow', kind: 'paint', name: 'Shadow', cost: 180, cols: ['#20203a', '#5e5e88', '#c0c0ea'] },
    { id: 'gold', kind: 'paint', name: 'Solid Gold', cost: 280, cols: ['#7a5208', '#e8b020', '#fff0a0'], pat: 'shine', pc: ['#fff0a0'] },
    { id: 'galaxy', kind: 'paint', name: 'Galaxy', cost: 420, cols: ['#1e0c44', '#5a34a8', '#e0c0ff'], pat: 'stars', pc: ['#ffffff', '#ff8ad8', '#5ae0ff'] },
    { id: 'rainbow', kind: 'paint', name: 'Rainbow', cost: 600, cols: ['#4a2a7a', '#ff6a9a', '#ffffff'], pat: 'bands', pc: ['#ff4a5a', '#ff9a3a', '#ffe03a', '#4ae07a', '#3aa8ff', '#9a5aff'] },
    { id: 'party', kind: 'hat', name: 'Party Hat', cost: 40, rows: ['...W...', '...R...', '..RYR..', '..YRY..', '.RYRYR.'] },
    { id: 'sprout', kind: 'hat', name: 'Sprout', cost: 50, rows: ['GG...GG', '.GG.GG.', '...G...', '...G...'] },
    { id: 'bow', kind: 'hat', name: 'Bow', cost: 60, rows: ['PP...PP', 'PPPMPPP', 'PPPMPPP', 'PP...PP'] },
    { id: 'halo', kind: 'hat', name: 'Halo', cost: 120, rows: ['.YYYYY.', 'Y.....Y', '.YYYYY.', '.......'] },
    { id: 'tophat', kind: 'hat', name: 'Top Hat', cost: 160, rows: ['.SSSSS.', '.SKKKS.', '.SKKKS.', '.RRRRR.', 'SSSSSSS'] },
    { id: 'wizard', kind: 'hat', name: 'Wizard Hat', cost: 220, rows: ['....V..', '...VV..', '..VYV..', '..VVVV.', '.VVVYV.', 'VVVVVVV'] },
    { id: 'kingcrown', kind: 'hat', name: 'Crown', cost: 500, rows: ['Y..Y..Y', 'YY.Y.YY', 'YYYYYYY', 'YRYBYGY', 'DDDDDDD'] },
    { id: 'tstars', kind: 'trail', name: 'Stars', cost: 60 }, { id: 'tbub', kind: 'trail', name: 'Bubbles', cost: 60 }, { id: 'thearts', kind: 'trail', name: 'Hearts', cost: 90 },
    { id: 'tfire', kind: 'trail', name: 'Fire', cost: 140 }, { id: 'tice', kind: 'trail', name: 'Snow', cost: 160 }, { id: 'train', kind: 'trail', name: 'Rainbow', cost: 350 },
    { id: 'pconf', kind: 'pop', name: 'Confetti', cost: 60 }, { id: 'phearts', kind: 'pop', name: 'Hearts', cost: 90 }, { id: 'pstars', kind: 'pop', name: 'Star Burst', cost: 110 },
    { id: 'pring', kind: 'pop', name: 'Shockwave', cost: 160 }, { id: 'pfire', kind: 'pop', name: 'Fireworks', cost: 260 }, { id: 'phole', kind: 'pop', name: 'Black Hole', cost: 400 },
  ];
  // (K10-T) more of each
  GS.HATC.O = '#ff9a3a'; GS.HATC.T = '#b87a3a'; GS.HATC.L = '#c8d0e0';
  GS.LOOKS.push(
    { id: 'ladybug', kind: 'paint', name: 'Ladybug', cost: 100, cols: ['#6a0e1a', '#ff3a3a', '#ffc0b0'], pat: 'spots', pc: ['#1c1420'] },
    { id: 'melon', kind: 'paint', name: 'Watermelon', cost: 130, cols: ['#0f5a2a', '#3fc05a', '#c8ffb0'], pat: 'melon', pc: ['#ff5a6a', '#2a1420', '#f0ffd8'] },
    { id: 'camo', kind: 'paint', name: 'Camo', cost: 150, cols: ['#2a3a1a', '#6a8a3a', '#c8d890'], pat: 'camo', pc: ['#3a4a22', '#a8965a'] },
    { id: 'zebra', kind: 'paint', name: 'Zebra', cost: 210, cols: ['#3a3a48', '#f0f0f8', '#ffffff'], pat: 'zebra', pc: ['#1c1c28'] },
    { id: 'checkers', kind: 'paint', name: 'Checkers', cost: 240, cols: ['#4a1a1a', '#f0e8d8', '#ffffff'], pat: 'check', pc: ['#d02a3a'] },
    { id: 'lava', kind: 'paint', name: 'Lava', cost: 360, cols: ['#2a0c08', '#5a2018', '#ffb04a'], pat: 'lava', pc: ['#ff6a1a', '#ffe03a'] },
    { id: 'prism', kind: 'paint', name: 'Prism', cost: 800, cols: ['#3a4a7a', '#c8f0ff', '#ffffff'], pat: 'wheel', pc: ['#ffb0c8', '#ffd8a0', '#fff8b0', '#b0ffc8', '#a8e0ff', '#d0b8ff'] },
    { id: 'chef', kind: 'hat', name: 'Chef Hat', cost: 70, rows: ['.WWWWW.', 'WWWWWWW', 'WWLWLWW', '.WWWWW.', '.LLLLL.'] },
    { id: 'catears', kind: 'hat', name: 'Cat Ears', cost: 80, rows: ['O.....O', 'OO...OO', 'OPO.OPO', 'OOOOOOO'] },
    { id: 'daisy', kind: 'hat', name: 'Daisy', cost: 90, rows: ['.W.W.', 'WWWWW', '.WYW.', 'WWWWW', '.W.W.'] },
    { id: 'horns', kind: 'hat', name: 'Little Horns', cost: 110, rows: ['R.....R', 'RR...RR', '.RR.RR.'] },
    { id: 'cowboy', kind: 'hat', name: 'Cowboy Hat', cost: 150, rows: ['...TTT...', '..TTTTT..', '..TTTTT..', 'T.DDDDD.T', 'TTTTTTTTT'] },
    { id: 'viking', kind: 'hat', name: 'Viking Helmet', cost: 210, rows: ['W.......W', 'WW.LLL.WW', '.WWLLLWW.', '..LLLLL..', '..DDDDD..'] },
    { id: 'pirate', kind: 'hat', name: 'Pirate Hat', cost: 260, rows: ['...SSS...', '..SWSWS..', '.SSSWSSS.', 'SSSWSWSSS', 'YYYYYYYYY'] },
    { id: 'ufo', kind: 'hat', name: 'Tiny UFO', cost: 380, rows: ['...BBB...', '..BBWBB..', 'LLLLLLLLL', '.RLYLGLR.'] },
    { id: 'tleaf', kind: 'trail', name: 'Leaves', cost: 70 }, { id: 'tnote', kind: 'trail', name: 'Music', cost: 80 }, { id: 'tpaw', kind: 'trail', name: 'Paw Prints', cost: 110 }, { id: 'tzap', kind: 'trail', name: 'Lightning', cost: 200 },
    { id: 'tcoin', kind: 'trail', name: 'Coins', cost: 240 }, { id: 'tghost', kind: 'trail', name: 'Ghosts', cost: 270 }, { id: 'thelix', kind: 'trail', name: 'Twin Helix', cost: 450 },
    { id: 'pbub', kind: 'pop', name: 'Bubbles', cost: 70 }, { id: 'psplat', kind: 'pop', name: 'Paint Splat', cost: 80 }, { id: 'pghost', kind: 'pop', name: 'Ghosts', cost: 140 }, { id: 'pcoins', kind: 'pop', name: 'Coin Burst', cost: 180 },
    { id: 'pflower', kind: 'pop', name: 'Flower', cost: 210 }, { id: 'pzap', kind: 'pop', name: 'Lightning', cost: 300 }, { id: 'pnova', kind: 'pop', name: 'Supernova', cost: 550 });
  // (K10-Z) and more
  GS.LOOKS.push(
    { id: 'sky', kind: 'paint', name: 'Cloudy Sky', cost: 110, cols: ['#2a6ab8', '#6ac0ff', '#e8f8ff'], pat: 'cloud', pc: ['#ffffff'] },
    { id: 'bullseye', kind: 'paint', name: 'Bullseye', cost: 120, cols: ['#8a1020', '#f8f0f0', '#ffffff'], pat: 'rings', pc: ['#e8283a'] },
    { id: 'tiger', kind: 'paint', name: 'Tiger', cost: 190, cols: ['#6a2a08', '#ff9a2a', '#ffe0a8'], pat: 'zebra', pc: ['#2a140c'] },
    { id: 'honey', kind: 'paint', name: 'Honeycomb', cost: 220, cols: ['#8a5208', '#ffc02a', '#fff0a8'], pat: 'honey', pc: ['#a8640c'] },
    { id: 'candy', kind: 'paint', name: 'Candy Swirl', cost: 250, cols: ['#b81a5a', '#fff0f8', '#ffffff'], pat: 'swirl', pc: ['#ff4a8a'] },
    { id: 'circuit', kind: 'paint', name: 'Circuit', cost: 320, cols: ['#08301e', '#0f5a38', '#7affc0'], pat: 'circuit', pc: ['#4affa0', '#ffe03a'] },
    { id: 'aurora', kind: 'paint', name: 'Aurora', cost: 520, cols: ['#0a1440', '#1c2c6a', '#c8ffe8'], pat: 'aurora', pc: ['#3affa8', '#3ac8ff', '#b05aff'] },
    { id: 'bobbles', kind: 'hat', name: 'Bobbles', cost: 60, rows: ['RR...RR', 'RR...RR', '.L...L.', '..L.L..'] },
    { id: 'beanie', kind: 'hat', name: 'Propeller Cap', cost: 90, rows: ['YYY.YYY', '...L...', '..RBR..', '.RRBRR.', 'RRRBRRR'] },
    { id: 'bunny', kind: 'hat', name: 'Bunny Ears', cost: 100, rows: ['WW...WW', 'WPW.WPW', 'WPW.WPW', 'WPW.WPW', '.WW.WW.'] },
    { id: 'santa', kind: 'hat', name: 'Winter Hat', cost: 140, rows: ['.....WW', '...RRWW', '..RRRR.', '.RRRRR.', 'WWWWWWW'] },
    { id: 'grad', kind: 'hat', name: 'Graduate Cap', cost: 180, rows: ['....K....', '..KKKKK..', 'KKKKKKKKK', '..KKKKK.Y', '..SSSSS.Y'] },
    { id: 'shroom', kind: 'hat', name: 'Mushroom', cost: 200, rows: ['..RRRRR..', '.RWWRRRR.', 'RRWWRRWWR', 'RRRRRRWWR', '...WWW...'] },
    { id: 'duck', kind: 'hat', name: 'Rubber Duck', cost: 340, rows: ['...YYY...', '..YYKYOO.', '...YYYO..', 'Y.YYYYY..', 'YYYYYYYY.', '.YYYYYY..'] },
    { id: 'tsmoke', kind: 'trail', name: 'Smoke', cost: 50 }, { id: 'tpetal', kind: 'trail', name: 'Petals', cost: 85 }, { id: 'tcandy', kind: 'trail', name: 'Candy', cost: 100 }, { id: 'tfish', kind: 'trail', name: 'Little Fish', cost: 150 },
    { id: 'tskull', kind: 'trail', name: 'Skulls', cost: 210 }, { id: 'tmoon', kind: 'trail', name: 'Moons', cost: 230 }, { id: 'tplas', kind: 'trail', name: 'Plasma', cost: 380 },
    { id: 'psnow', kind: 'pop', name: 'Snowstorm', cost: 75 }, { id: 'pleaf', kind: 'pop', name: 'Autumn', cost: 100 }, { id: 'pcandy', kind: 'pop', name: 'Candy Rain', cost: 130 }, { id: 'pskull', kind: 'pop', name: 'Skulls', cost: 200 },
    { id: 'pspir', kind: 'pop', name: 'Spiral Galaxy', cost: 350 }, { id: 'prain', kind: 'pop', name: 'Rainbow Rings', cost: 480 });
  GS.LOOK = {}; for (const L of GS.LOOKS) GS.LOOK[L.id] = L;
  // the HUD: how big it is drawn (z = screen pixels for one HUD pixel), how see-through, and which parts show (K7-V)
  // (K8-P) two more sizes: TINY and MEDIUM, added at the end so old saves keep theirs; `order` is the order SIZE goes through
  GS.HUD = { sizes: [{ name: 'SMALL', z: 2 }, { name: 'NORMAL', z: 3 }, { name: 'BIG', z: 4 }, { name: 'TINY', z: 1.5 }, { name: 'MEDIUM', z: 2.5 }], order: [3, 0, 4, 1, 2], see: [0, 25, 50, 75], seeMax: 90, // (K10-F) see: the jumps a click on SEE-THROUGH makes (and what an old save's hudSee means); - and + go 1% at a time, up to seeMax
    parts: [['hBoard', 'BOARD'], ['hMap', 'BELT MAP'], ['hTimer', 'TIMER'], ['hScore', 'SCORE BAR'], ['hNames', 'NAMES ON SHIPS']],
    // (K8-K) where things go and how they look: [save key, menu name, the choices (the first is the normal one), their menu names]
    picks: [['hSide', 'STATS SIDE', ['left', 'right'], ['LEFT', 'RIGHT']], ['hStatLook', 'STATS LOOK', ['pips', 'bars', 'numbers'], ['PIPS', 'BARS', 'NUMBERS']],
      ['hXpAt', 'XP BAR', ['bottom', 'top'], ['BOTTOM', 'TOP']], ['hXpLook', 'XP LOOK', ['classic', 'slim', 'text'], ['CLASSIC', 'SLIM', 'TEXT']],
      ['hMapSize', 'MAP SIZE', ['small', 'big'], ['SMALL', 'BIG']],
      ['hText', 'TEXT SIZE', ['normal', 'small', 'hud', 'menus'], ['NORMAL', 'SMALL', 'SMALL HUD', 'SMALL MENUS']], // (K11-B) SMALL HUD: small in a round, normal on menus; SMALL MENUS the other way round
      // (K9-X) where levels show (the board, under ships' names), and what a level up looks like
      ['hLevels', 'LEVELS', ['both', 'board', 'names', 'off'], ['BOTH', 'BOARD', 'SHIPS', 'OFF']],
      ['hLvlFx', 'LEVEL UP', ['ring', 'stars', 'beam', 'arrows', 'off'], ['RING', 'STARS', 'BEAM', 'ARROWS', 'OFF']], // (K8-P) SMALL: a smaller font for all the game's text
      // (K11-B) the tips: their size, how long you point before one shows, and their box
      ['hTipSize', 'TIP SIZE', ['normal', 'small', 'big'], ['NORMAL', 'SMALL', 'BIG']], ['hTipWait', 'TIP WAIT', ['now', 'short', 'long'], ['NONE', '0.5 SEC', '1 SEC']],
      ['hTipBox', 'TIP BOX', ['dark', 'solid', 'clear'], ['DARK', 'SOLID', 'SEE-THRU']]],
    tipWait: { now: 0, short: 0.5, long: 1 },
    // (K11-B) the normal look (the user's own layout): picks that are not their first choice, and each piece's place, size and look
    def: { hStatLook: 'bars', hText: 'small', hLvlFx: 'stars', blink: 'off', size: 3 },
    defEl: { stats: { k: 1.16, a: 15, s: 'bare', c: 6 }, board: { k: 0.56 }, timer: { x: 0.5, y: 0 }, xp: { x: 0.574, y: 1, s: 'bare' }, health: { x: 0.5, y: 0.044 }, news: { x: 1, y: 0.346, k: 0.52 } },
    mapW: { small: 46, big: 70 },
    // (K10-S) how many ships the board shows (on CUSTOMIZE HUD ELEMENTS, with the BOARD picked): [save key, choices, their names]
    boardN: ['hBoardN', ['all', 'ten', 'five'], ['ALL SHIPS', 'TOP 10', 'TOP 5']],
    // (K9-L) CUSTOMIZE HUD ELEMENTS: the pieces you can move, [id, name, the save key that turns it off (or null), its own LOOK
    // pick (or null)]. Each keeps { x, y: where it sits in the room it has (0 = left/top edge, 1 = right/bottom), k: size,
    // a: see-through %, s: style, c: edge colour }; a value that is missing is the normal one.
    els: [['stats', 'STATS', 'hStats', 'hStatLook'], ['board', 'BOARD', 'hBoard', null], ['map', 'BELT MAP', 'hMap', 'hMapSize'], ['timer', 'TIMER', 'hTimer', null],
      ['xp', 'XP BAR', 'hScore', 'hXpLook'], ['health', 'HEALTH BAR', 'hScore', null], ['picker', 'PICK A SHIP', null, null], ['info', 'INFO BUTTON', null, null], ['news', 'BOT NEWS', null, null],
      ['full', 'FULL STAT NEWS', null, null], // (K10-P) its words, time and sound are on HUD > FULL STAT NEWS (GS.FULL)
      // (K11-B) the pieces that only show now and then: they move and size like the rest
      ['banner', 'BIG NEWS', null, null], ['police', 'POLICE STARS', null, null], ['popped', 'POPPED', null, null], ['dock', 'DOCK BUTTON', null, null], ['boss', 'BOSS HEALTH', null, null], ['alert', 'DANGER WARNING', null, null], ['salvage', 'SALVAGING', null, null]],
    temp: ['picker', 'full', 'banner', 'police', 'popped', 'dock', 'boss', 'alert', 'salvage'], // (K11-B) shown on CUSTOMIZE HUD ELEMENTS only while you work on them
    elK: [0.5, 2], elA: [0, 90], /* (K10-F) the least and most size and see-through %; every 1% between is fine */ elS: ['normal', 'box', 'solid', 'line', 'bare'], elSN: ['NORMAL', 'DARK', 'SOLID', 'LINE', 'NONE'],
    elC: [['BLUE', '#5a6a9a'], ['WHITE', '#d8e0ff'], ['GOLD', '#ffd23a'], ['GREEN', '#4ae07a'], ['RED', '#ff5a5a'], ['PINK', '#ff8ad8'], ['CYAN', '#5ae0ff']] };
  // (K9-Y) your crosshair: a pixel picture drawn where the mouse is (in a round), in place of the mouse pointer.
  // Each style is rows of '#' (the colour) on 11 x 11. OFF shows the normal pointer.
  GS.XHAIR = {
    styles: [
      { id: 'gap', name: 'GAP CROSS', rows: ['.....#.....', '.....#.....', '.....#.....', '...........', '...........', '###.....###', '...........', '...........', '.....#.....', '.....#.....', '.....#.....'] },
      { id: 'cross', name: 'CROSS', rows: ['.....#.....', '.....#.....', '.....#.....', '.....#.....', '.....#.....', '###########', '.....#.....', '.....#.....', '.....#.....', '.....#.....', '.....#.....'] },
      { id: 'dot', name: 'DOT', rows: ['...........', '...........', '...........', '...........', '....###....', '....###....', '....###....', '...........', '...........', '...........', '...........'] },
      { id: 'ring', name: 'RING', rows: ['...........', '...#####...', '..#.....#..', '.#.......#.', '.#.......#.', '.#...#...#.', '.#.......#.', '.#.......#.', '..#.....#..', '...#####...', '...........'] },
      { id: 'x', name: 'X', rows: ['#.........#', '.#.......#.', '..#.....#..', '...........', '...........', '.....#.....', '...........', '...........', '..#.....#..', '.#.......#.', '#.........#'] },
      { id: 'box', name: 'CORNERS', rows: ['###.....###', '#.........#', '#.........#', '...........', '...........', '.....#.....', '...........', '...........', '#.........#', '#.........#', '###.....###'] },
      { id: 'star', name: 'STAR', rows: ['.....#.....', '.....#.....', '...........', '..#.....#..', '...........', '##...#...##', '...........', '..#.....#..', '...........', '.....#.....', '.....#.....'] },
    ],
    cols: [['WHITE', '#ffffff'], ['GREEN', '#7affa0'], ['RED', '#ff5a5a'], ['YELLOW', '#ffd23a'], ['CYAN', '#5ae0ff'], ['PINK', '#ff8ad8']],
    sizes: [['SMALL', 2], ['NORMAL', 3], ['BIG', 4]],
    skull: ['.#######.', '#########', '#..###..#', '#..###..#', '####.####', '.#######.', '..#.#.#..', '..#.#.#..'],
  };
  // (K10-F) KILL MARK: what pops up on the crosshair when you pop a ship. (K10-L) it sits right by the crosshair now, there are more
  // of them, and LEVEL MARK does the same when you level up. Both are set on the CROSSHAIR screen (GS.markOpts reads them).
  // styles: [id, menu name, its own colour]; the first is the normal one. Those in `pics` are little pictures that sit beside the
  // crosshair (PLACE); the rest are drawn round it. save: [the save key of its style, of the rest]. A list: [value, menu name].
  GS.MARK = {
    kill: { name: 'KILL MARK', save: ['killMark', 'killOpt'],
      styles: [['x', 'X', '#ff4a4a'], ['slim', 'THIN X', '#ffffff'], ['corners', 'CORNERS', '#ff4a4a'], ['ring', 'RING', '#ff4a4a'], ['burst', 'BURST', '#ffd23a'], ['skull', 'SKULL', '#ffffff'], ['swords', 'SWORDS', '#d4dae6'], ['boom', 'BOOM', '#ff9a3a'], ['crown', 'CROWN', '#ffd23a'], ['off', 'OFF', null]],
      texts: [['off', 'OFF'], ['xp', 'XP'], ['name', 'NAME'], ['count', 'KILLS']], whens: [['ships', 'SHIPS'], ['big', 'BIG ROCKS TOO'], ['all', 'ALL ROCKS TOO']],
      def: { col: 0, size: 2, gap: 2, time: 1, place: 'up', move: 'pop', text: 'off', when: 'ships', snd: 'off' } },
    level: { name: 'LEVEL MARK', save: ['levelMark', 'levelOpt'],
      styles: [['arrow', 'ARROW', '#7affa0'], ['chev', 'CHEVRONS', '#7affa0'], ['star', 'STAR', '#ffd23a'], ['wings', 'WINGS', '#9ad8ff'], ['bolt', 'BOLT', '#ffd23a'], ['plus', 'PLUS', '#7affa0'], ['crown', 'CROWN', '#ffd23a'], ['ring', 'RING', '#9ad8ff'], ['burst', 'BURST', '#ffd23a'], ['off', 'OFF', null]],
      texts: [['lvl', 'LEVEL'], ['pts', 'POINTS'], ['off', 'OFF']], whens: [['all', 'EVERY LEVEL'], ['five', 'EVERY 5'], ['ship', 'NEW SHIP ONLY']],
      def: { col: 0, size: 2, gap: 2, time: 2, place: 'down', move: 'rise', text: 'lvl', when: 'all', snd: 'off' } },
    cols: [['ITS OWN', null], ['WHITE', '#ffffff'], ['RED', '#ff4a4a'], ['ORANGE', '#ff9a3a'], ['GOLD', '#ffd23a'], ['GREEN', '#7affa0'], ['CYAN', '#5ae0ff'], ['BLUE', '#5a8aff'], ['PURPLE', '#b05aff'], ['PINK', '#ff8ad8']],
    sizes: [['TINY', 1], ['SMALL', 2], ['NORMAL', 3], ['BIG', 4], ['HUGE', 5]], times: [0.4, 0.7, 1, 1.5, 2], gapMax: 40, // gap: px further out than right by the crosshair
    places: [['up', 'ABOVE'], ['down', 'BELOW'], ['left', 'LEFT'], ['right', 'RIGHT'], ['on', 'ON IT']], moves: [['pop', 'POP'], ['rise', 'RISE'], ['blink', 'BLINK'], ['still', 'STILL']],
    snds: [['off', 'OFF'], ['ding', 'DING'], ['thud', 'THUD'], ['zap', 'ZAP'], ['coin', 'COIN']],
    pics: {
      skull: GS.XHAIR.skull,
      swords: ['#.......#', '##.....##', '.##...##.', '..##.##..', '...###...', '#.##.##.#', '.###.###.', '.##...##.', '#..#.#..#'],
      boom: ['....#....', '.#..#..#.', '..#####..', '..##.##..', '###...###', '..##.##..', '..#####..', '.#..#..#.', '....#....'],
      crown: ['#...#...#', '##.###.##', '#########', '#########', '.#######.', '.........', '.#######.'],
      arrow: ['....#....', '...###...', '..#####..', '.#######.', '#########', '...###...', '...###...', '...###...'],
      star: ['....#....', '....#....', '...###...', '#########', '.#######.', '..#####..', '..#####..', '.###.###.', '.#.....#.'],
      wings: ['##....#....##', '###..###..###', '.###########.', '..#########..', '....#####....', '.....###.....', '......#......'],
      bolt: ['...####', '..###..', '.###...', '######.', '...###.', '..###..', '.##....', '.#.....'],
      plus: ['..###..', '..###..', '#######', '#######', '#######', '..###..', '..###..'],
    },
  };
  // (K10-P) FULL STAT NEWS: tells you a stat is full and can go on, and when its price goes up. Its size and place are kept with
  // the other HUD pieces (hudEl.full), the rest in the save's `save`. whens: once = as each stat gets full, and when the price goes up;
  // first = only the first one in a round; can = also each time you have the points for a step. A list: [value, menu name].
  GS.FULL = { save: 'fullOpt', looks: [['two', 'TWO LINES'], ['one', 'ONE LINE'], ['short', 'SHORT'], ['off', 'OFF']], times: [2, 3, 4, 6, 10, 20],
    whens: [['once', 'EACH STAT'], ['first', 'FIRST ONLY'], ['can', 'WHEN I CAN']], def: { look: 'two', col: 4, time: 2, when: 'once', snd: 'ding' } };
  GS.TUNE = { bpm: 112, lead: { type: 'square', vol: 0.045, filter: 1800 }, bass: { type: 'triangle', vol: 0.14 }, style: 'arp',
    chords: [['A2', 'E3', 'A3', 'C4'], ['F2', 'C3', 'F3', 'A3'], ['C3', 'G3', 'C4', 'E4'], ['G2', 'D3', 'G3', 'B3']] };
})(globalThis);
