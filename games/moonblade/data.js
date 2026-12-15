/* Moonblade (K8-H) - the numbers: moves, weapons, Shadow Arts, the twelve duels and the music. Rules in sim.js, drawing in
   art.js, screens in game.js. Times are in frames (60 a second), distances in pixels of the 320 x 180 picture.
   Every number here is PROVISIONAL. */
(function (root) {
  'use strict';
  const MB = root.MB = root.MB || {};
  MB.W = 320; MB.H = 180; MB.DT = 1 / 60;
  MB.FLOOR = 150;                    // where feet stand
  MB.LEFT = 16; MB.RIGHT = 304;      // the walls
  MB.FIGHT = { walk: 1.0, backWalk: 0.72, /* (K9-Q) slower, steadier steps: 1.25 > 1.0, 0.85 > 0.72 */ jumpV: -3.7, jumpX: 2.1, /* (K10-I) lower and longer: was -4.3 up, 1.35 along */ grav: 0.168, hang: [0.9, 0.62], /* (K9-J) slower, floatier jumps (was -5.0, 1.6, 0.22); hang: near the top (slower than hang[0]) gravity is only hang[1] of it */ body: 22, /* (K9-T) 16 > 22: bodies are not drawn inside each other */ starCool: 60, round: 60 * 60, rounds: 5, intro: 75, ko: 110, squat: 7, upLate: 4,
    // (K8-Z) hit-stop: frames both fighters freeze when a blow lands; combos: how many moves can chain, and how much less each
    // later hit does; throw: how close a throw grabs; tap: real seconds between the two taps of a double tap; roll / flip: how long and how fast
    stop: { hit: 4, heavy: 8, block: 3 }, chain: 4, chainCut: 0.1, chainMin: 0.7, throwR: 30, /* (K10-I) 24 > 30: a grab steps in */ tap: 0.22, dodgeWait: 18, /* (K10-I) frames after a roll or a flip before the next one */ roll: { t: 20, v: 3, inv: [2, 16] }, flip: { t: 20, v: 2.4, inv: [2, 12] } }; // (K8-U) squat: frames of crouch before a jump leaves the floor (an attack in them is the up move); upLate: Up pressed this soon after an attack still makes it the up move

  // moves without a weapon. start / act / rec = frames before it hits, frames it can hit, frames after.
  // hit: 'high' (misses a crouch), 'mid', 'low' (misses a jump, a standing block fails), 'over' (a crouching block fails)
  MB.MOVES = {
    // (K9-J) away: px a frame it slides back from the moment it strikes (the blow lands first, then you are gone). drift: the
    // speed an air move carries toward the enemy. hits / gap: strikes more than once, gap frames apart (only the last knocks down).
    backfist: { start: 5, act: 6, rec: 11, dmg: 8, hit: 'mid', push: 2.8, stun: 17, ki: 8, step: 2.3 }, // (K10-I) the away moves turn all the way round and go FORWARD now (they slid back out of reach)
    lowhook:  { start: 6, act: 4, rec: 12, dmg: 6, hit: 'low', push: 1.8, stun: 14, ki: 7, step: 1.4 },
    kick2:    { start: 4, act: 4, rec: 13, dmg: 7, hit: 'mid', push: 2.8, stun: 17, ki: 8, step: 1.2 },
    backkick: { start: 10, act: 6, rec: 14, dmg: 10, hit: 'mid', push: 4, stun: 18, ki: 9, step: 2.4 },
    // (K10-R) Down + Kick twice: the knee comes up out of the Low Kick and the whole leg goes out sideways. Long, and it shoves them far
    sidethrust: { start: 8, act: 5, rec: 20, dmg: 7, hit: 'mid', push: 4.2, stun: 16, ki: 9, step: 2.2 },
    lowkick:  { start: 5, act: 3, rec: 10, dmg: 5, hit: 'low', push: 1, stun: 12, ki: 6, step: 0.8 },
    // (K10-I) the two jump attacks, on any attack button: sideways (left or right, the same kick mirrored) and straight up
    airside:  { start: 4, act: 30, rec: 4, dmg: 9, hit: 'mid', push: 3.2, stun: 18, ki: 9, air: true, drift: 2.4 },
    airup:    { start: 3, act: 30, rec: 4, dmg: 9, hit: 'mid', push: 2.2, stun: 20, ki: 9, air: true, aa: true, lift: 1.4 },
    twinpalm: { start: 6, act: 4, rec: 16, dmg: 9, hit: 'mid', knock: true, push: 3.4, ki: 11, step: 1.6 },
    punch:   { start: 4, act: 3, rec: 8, dmg: 4, reach: 20, hit: 'high', push: 1.2, stun: 12, ki: 6 },
    kick:    { start: 7, act: 4, rec: 12, dmg: 7, reach: 26, hit: 'mid', push: 2, stun: 16, ki: 8 },
    sweep:   { start: 8, act: 4, rec: 16, dmg: 6, reach: 28, hit: 'low', knock: true, push: 1.6, ki: 8, step: 0.8 },
    // (K8-U) the same buttons with a direction held (all our own moves). step: px a frame it moves while it strikes (- = backwards).
    // aa: knocks down someone in the air (an anti-air). air: done in a jump (it ends on landing).
    lunge:    { start: 6, act: 3, rec: 11, dmg: 6, hit: 'mid', push: 2, stun: 14, ki: 7, step: 1.6 },
    palm:     { start: 5, act: 4, rec: 12, dmg: 6, hit: 'high', push: 1.4, stun: 14, ki: 8, aa: true, step: 1.1 },
    lowjab:   { start: 4, act: 3, rec: 9, dmg: 3, hit: 'low', push: 0.8, stun: 10, ki: 5, step: 0.8 },
    elbow:    { start: 5, act: 5, rec: 10, dmg: 7, hit: 'mid', push: 2.2, stun: 15, ki: 7, step: 2.5 },
    sidekick: { start: 9, act: 4, rec: 14, dmg: 8, hit: 'mid', push: 3.2, stun: 16, ki: 9, step: 1.2 },
    highkick: { start: 8, act: 5, rec: 14, dmg: 7, hit: 'high', push: 2, stun: 16, ki: 9, aa: true, step: 0.7 },
    heel:     { start: 11, act: 4, rec: 16, dmg: 10, hit: 'mid', knock: true, push: 2.6, ki: 11 },
    // (K9-V) kicks on the diagonals, and the second kick that follows some kicks (MB.FOLLOW). All our own names.
    leapkick: { start: 8, act: 5, rec: 15, dmg: 8, hit: 'mid', push: 2.6, stun: 16, ki: 9, step: 2.0 },          // Up-toward: a hop forward
    axekick:  { start: 11, act: 4, rec: 15, dmg: 10, hit: 'over', push: 2.2, stun: 18, ki: 11, step: 1.5 },                // Up-away: the heel comes down from above
    stepspin: { start: 9, act: 4, rec: 14, dmg: 8, hit: 'mid', push: 2.8, stun: 16, ki: 9, step: 1.3 },          // Down-toward: turns as it steps in
    mule:     { start: 9, act: 5, rec: 15, dmg: 7, hit: 'low', push: 3.4, stun: 15, ki: 8, step: 2.1 },                     // Down-away: from a crouch, pushes far
    twinjump: { start: 5, act: 4, rec: 15, dmg: 7, hit: 'high', push: 2.4, stun: 16, ki: 9, aa: true },           // follows the Moon Kick
    flipkick: { start: 5, act: 4, rec: 16, dmg: 8, hit: 'high', aa: true, knock: true, push: 2.6, ki: 10, away: 1.8 }, // follows the Hammer Heel, flips away
    sweep2:   { start: 5, act: 4, rec: 17, dmg: 6, hit: 'low', knock: true, push: 1.8, ki: 8 },                  // follows the Leg Sweep
    earthdrop: { start: 7, act: 4, rec: 22, dmg: 10, hit: 'over', knock: true, push: 2.6, ki: 11 },              // follows the Whirlwind Step, ends low
    // (K8-Z) a throw: Toward + Punch right next to someone standing (blocking does not stop it)
    throw:   { start: 4, act: 3, rec: 18, dmg: 10, hit: 'mid', grab: true, knock: true, push: 2.2, ki: 10 },
    // (K10-I) the Training Dummy's only move: its arm whips round (a slow wind-up, so you can practise on it)
    dummyswing: { start: 14, act: 6, rec: 14, dmg: 4, hit: 'mid', push: 2, stun: 12, ki: 5 },
    toss:    { start: 6, act: 1, rec: 10, proj: { kind: 'star', dmg: 3, v: 4.2, w: 3, hit: 'high', stun: 10, push: 0.8, ki: 4, y: 44 } },
  };

  // weapons: the weapon button's slash, and the Shadow Art it gives
  MB.WEAPONS = {
    katana: { name: 'Katana', price: 0, rune: 'ember', dmg: 9, reach: 34, start: 7, act: 4, rec: 13, chip: 0.15, art: 'wave', about: 'Balanced. Good reach, good speed.', artName: 'Fire Wave: a slash of fire that flies across the floor.' },
    kama:   { name: 'Twin Kama', price: 120, rune: 'thirst', dmg: 6, reach: 24, start: 4, act: 3, rec: 8, chip: 0.15, art: 'dash', about: 'Short reach but very fast.', artName: 'Viper Dash: dash right through the enemy, cutting.' },
    bo:     { name: 'Bo Staff', price: 200, rune: 'thunder', dmg: 8, reach: 44, start: 9, act: 5, rec: 15, chip: 0.1, art: 'spin', about: 'Long reach. Slow, but keeps them away.', artName: 'Whirlwind: a spin that hits both sides and throws them back.' },
    tessen: { name: 'War Fan', price: 260, rune: 'frost', dmg: 6, reach: 28, start: 5, act: 4, rec: 10, chip: 0.1, art: 'gust', guard: true, about: 'Blocks better: blocked hits hurt you less.', artName: 'Gale: a gust that blows the enemy to the wall.' },
    kusari: { name: 'Chain Sickle', price: 340, rune: 'venom', dmg: 7, reach: 52, start: 11, act: 5, rec: 17, chip: 0.15, art: 'pull', about: 'The longest reach. Slow to swing.', artName: 'Reel In: the chain grabs from far away and pulls them in, dizzy.' },
    // (K9-K) four more. Knuckles: on both fists. Nunchucks: the far stick hangs, and flies out straight in a strike. Spear: thrusts. War Axe: slow and heavy
    knuckle: { name: 'Knuckles', price: 80, rune: 'spirit', dmg: 5, reach: 22, start: 4, act: 3, rec: 7, chip: 0.1, art: 'hundred', about: 'Iron on both fists. Very short, very quick.', artName: 'Hundred Fists: a storm of punches, and the last one throws them.' },
    nunchaku: { name: 'Nunchucks', price: 180, rune: 'echo', dmg: 6, reach: 34, start: 5, act: 5, rec: 10, chip: 0.1, art: 'cyclone', about: 'Whirls and snaps. Great at hitting many times.', artName: 'Cyclone: walks in behind a wheel of wood and chain.' },
    spear: { name: 'Spear', price: 300, rune: 'star', dmg: 8, reach: 50, start: 9, act: 4, rec: 15, chip: 0.15, art: 'pierce', about: 'Long straight thrusts. Keep them at the point.', artName: 'Dragon Charge: a long run behind the point.' },
    axe: { name: 'War Axe', price: 400, rune: 'quake', dmg: 13, reach: 34, start: 12, act: 4, rec: 19, chip: 0.25, art: 'quake', about: 'Slow. Every hit is huge.', artName: 'Earth Breaker: the ground cracks toward them. Jump it!' },
  };
  // (K9-J) pose: how the basic strike moves (each weapon swings its own way). special: toward + attack, then attack again.
  for (const [id, pose, special] of [['katana', 'slash', 'superslash'], ['kama', 'kamaslash', 'reaper'], ['bo', 'boswing', 'typhoon'], ['tessen', 'fansnap', 'galeburst'], ['kusari', 'chainlash', 'serpent'], ['knuckle', 'ironjab', 'flurry'], ['nunchaku', 'nunswing', 'dragontail'], ['spear', 'spearjab', 'dragonlunge'], ['axe', 'axecut', 'splitter']]) Object.assign(MB.WEAPONS[id], { pose, special });
  MB.WEAPON_IDS = ['katana', 'kama', 'bo', 'tessen', 'kusari', 'knuckle', 'nunchaku', 'spear', 'axe'];
  // (K9-D) the close camera: zoom when the fighters stand near (near px apart) down to 1 when far (far px apart); speed: how fast
  // it follows (per second); floor: world rows kept under the floor line
  MB.CAM = { zNear: 1.7, near: 30, far: 190, speed: 4, floor: 22, head: 70 };
  // (K9-E) where a blow lands: a strike that touches the head does head x more; now and then a blow is crushing (chance crush,
  // x crushX). Together never more than cap. The crushing roll has its own random stream, so the computer plays the same.
  // (K9-J) HEADSHOT: at least headPart of the touching pixels are the head. CRITICAL: by chance (crush), or for sure after you avoid a
  // blow or raise your guard at the last moment (MB.EDGE). punish: a blow on someone stuck at the end of their own move does more.
  MB.HIT = { head: 1.5, headPart: 0.5, crush: 0.08, crushX: 1.6, punish: 1.15, cap: 2 };
  // (K9-J) good timing: t = frames your next clean blow is a sure CRITICAL after you avoid a blow that would have reached you (room: px
  // of slack for that). perfect: a guard raised at most this many frames before the blow stops all of it, and the attacker recovers late frames later.
  MB.EDGE = { t: 50, room: 4, perfect: 6, late: 8, ai: 0.25 }; // ai: how often (x skill) the computer times its guard
  // (K9-F) knockdowns: lie = frames on the floor (was 46); thrown up higher (vy) and pushed push x as far (they fly longer), one bounce (bounce: kept speed, only when falling faster than
  // bounceMin). ground: a low blow on someone lying down lands once per knockdown for dmg x its damage; ai / aiSkill: the
  // computer's chance to go for it after a knockdown, cool: frames before it tries again; reach: how close it must be
  MB.DOWN = { lie: 56, vy: -3.0, grav: 0.22, /* (K9-J) a falling body keeps the old, heavier pull; only jumps float */ push: 0.8, bounce: 0.4, bounceMin: 1.5, ground: { dmg: 0.6, ai: 0.15, aiSkill: 0.45, cool: 120, reach: 34 } };
  // (K9-G) a jump toward or away somersaults in the middle of its arc (from flip[0] to flip[1] of the way up and down);
  // (K10-I) the diving kick is gone: a jump has two attacks
  MB.JUMP = { aim: 20, /* (K9-J) an air kick steers to come down this far from them */ missLag: 7, /* (K9-J) frames you land heavy after an air kick or punch that touched nothing */ flip: [0.15, 0.8], late: 6 }; // (K9-V) late: frames after take-off a straight jump can still be given a direction
  // (K9-H) animation: land = frames the knees bend after a jump; settle = the last part of a stagger that eases back to guard;
  // bob = how fast the fighting stance breathes. trail = frames a swing trail lasts after the blow
  MB.ANIM = { land: 11, settle: 0.45, bob: 4.5, trail: 4,
    wind: [1, 0], // (K10-G) [share of the wind-up by which it is cocked, how much further it pulls]. Tried [0.62, 0.1] (cocked early and held): weapons sat inside the enemy 40% more often in wind-ups, so it stays eased over the whole wind-up
    flair: { sink: 1.6, coil: 5, settle: 4, breath: 1, scuff: 7,
      // (K10-R) heavy: a wind-up this long sinks and coils as above, a longer one more (to x1.7); over: after a blow the arm or leg runs on this far the way it was going, then comes back;
      // stretch: how far the body opens after an upward blow, or folds after a low one; sway: the body over the feet in a walk, the free arm against them; float: arms and legs in a jump, lifted by
      // the fall and pressed down by the rise; raise: a guard snaps up this far and settles (frames: raiseT); jolt: a guard that takes a blow gives this much
      heavy: 12, over: 13, stretch: 5, sway: 3.5, float: 14, raise: 12, raiseT: 8, jolt: 7 },
    // (K10-G) ease: how soft the turn from one key pose to the next is (0 a straight line, 1 fully eased).
    // hurt: in the first snap of a stagger the body goes over more than the pose and comes back; the head whips whip more; the arms start at arm0
    //       of the way, are fully out after arm of the stagger, and fling out fling more.
    // fall: the body is on its back in the air at top of the way through its flight (by its up and down speed); hip: how high the hips ride at the blow, at the top, at the floor.
    // rise: when the body is sitting up, on one knee and in a low crouch (shares of the get-up), and how high the hips are for the first two.
    ease: 0.6, hurt: { snap: 0.3, over: 0.1, whip: 0.3, arm0: 0.35, arm: 0.2, fling: 0.25, stepV: 0.6, step: 1 /* stepV: shoved this fast the stagger step is a full one; step: how much of it shows */ }, fall: { top: 0.5, hip: [-20, -13, -7] }, rise: { at: [0.3, 0.58, 0.8], hip: [-4, -10] } }; // (K10-G) looks only (MB.flair): the sink and coil of a wind-up, the settle after a blow, breathing, feet scuffing when shoved
  // (K10-G) the walk: a shuffle. cycle: pixels of ground for one step of each foot; swing: the share of it a foot is in the air; lift: how high;
  // hip: how low the hips ride; front, back: where the feet stand from the hips; lean: the body tips into the walk; ease: how fast it starts and stops.
  MB.WALK = { cycle: 20, swing: 0.45, lift: 3, hip: 22, front: 5, back: -5.5, lean: 3, ease: 0.2 }; // (the feet never cross: front - back > 1.8 x the reach)
  // (K10-G, only in a real duel: makeMatch({ deep: true })) a body knocked flying into the wall: hurt a little more, and it comes back off the wall.
  MB.WALL = { v: 0.8, dmg: 5, bounce: 0.45, pop: 1.6 };
  // (K10-G, a person only: the screen sends grab: true) walk into a standing enemy and keep pushing for hold frames: a grab and a throw. cool: frames until the next.
  // (K10-I) the grab (the Throw button close up, or walking in): the hands close, they hold (st 'hold' / 'held'), Left or Right picks the side (no
  // direction: forward), then the heave lifts them over and slams them on the floor there. min / max: frames a person holds before the throw may
  // go / goes by itself. heave: frames of the throw. Getting out: press esc times before the throw goes (the one who held is open for lag frames).
  // safe: frames nobody can be grabbed again after a throw or an escape. bot: frames the computer holds on first; botEsc: its chance [base, x skill]
  // to get out; botWait: frames between its tries; botTry: its chance a frame [base, x skill] close up.
  MB.GRAB = { hold: 12, cool: 150, min: 12, max: 40, heave: 30, esc: 4, lag: 18, safe: 110, bot: 40, botEsc: [0.08, 0.4], botWait: 420, botTry: [0.25, 0.35] };
  // (K10-I) the wall kick: roll or flip into a wall and you run up it and spring off the other way. cling: frames on the wall, up: px climbed
  MB.KICKOFF = { cling: 7, up: 16, vx: 2.9, vy: -3.4, inv: 8 };
  // (K10-I) spinning moves (MB.MOVE_POSE turns): the whole body turns about its own upright line. tilt: how far a blade swings toward you as it passes the front
  MB.TURN = { arc: 200, tilt: 0.3, lag: 38 };
  // (K10-I) the combo meter: clean hits in a row, whatever they are, until you are hit or t frames pass without one
  MB.METER = { t: 120 };
  // (K9-N) runes: each weapon has one. A clean hit with a weapon move wakes it chance of the time (its own random stream), then it
  // rests cool frames. ember: burns n times, every frames, dmg each. thirst: heals heal x the blow. thunder: bonus damage and
  // stun more frames of stagger. frost: their moves wind up and recover k x as long for t frames. venom: their blows do k x for t.
  // A rune is bought once per weapon in the Armory (lv, cost).
  MB.RUNES = {
    ember:   { weapon: 'katana', name: 'Ember Rune', chance: 0.22, n: 5, every: 24, dmg: 1.2, col: '#ff7a2a', about: 'Sets them burning: a little damage, five times over two seconds.' },
    thirst:  { weapon: 'kama', name: 'Thirst Rune', chance: 0.25, heal: 0.5, col: '#e8304a', about: 'Drinks the blow: you get back half of it as health.' },
    thunder: { weapon: 'bo', name: 'Thunder Rune', chance: 0.25, bonus: 6, stun: 14, col: '#ffe060', about: 'A crack of thunder: more damage, and they reel for longer.' },
    frost:   { weapon: 'tessen', name: 'Frost Rune', chance: 0.22, t: 180, k: 1.35, col: '#8ad8ff', about: 'Chills them: for three seconds their moves are slower.' },
    venom:   { weapon: 'kusari', name: 'Venom Rune', chance: 0.22, t: 180, k: 0.75, col: '#7ae05a', about: 'Saps them: for three seconds their blows are softer.' },
    // (K9-K) ki: Ki for you. stun: frames more of stagger. bonus: more damage. knock: they fall
    spirit:  { weapon: 'knuckle', name: 'Spirit Rune', chance: 0.25, ki: 16, col: '#b090ff', about: 'Feeds your spirit: a big gulp of Ki.' },
    echo:    { weapon: 'nunchaku', name: 'Echo Rune', chance: 0.25, stun: 22, col: '#ff9ad0', about: 'Rings their bell: they reel for much longer.' },
    star:    { weapon: 'spear', name: 'Star Rune', chance: 0.22, bonus: 8, col: '#fff0a0', about: 'A shining point: the thrust does a lot more damage.' },
    quake:   { weapon: 'axe', name: 'Quake Rune', chance: 0.25, knock: true, bonus: 2, col: '#d09a60', about: 'Shakes the ground: the blow knocks them down.' },
  };
  MB.RUNE = { lv: 5, cost: 220, cool: 90 };
  // (K9-P) perks: one point a level from level 2. Two paths; each perk needs the one above it. Numbers in MB.PERK.
  MB.PERKS = [
    { id: 'keen', path: 0, name: 'Keen Eye', short: 'KEEN EYE', about: 'Critical hits come more often.' },
    { id: 'skull', path: 0, name: 'Skull Splitter', short: 'SPLITTER', about: 'Your head strikes hurt even more.' },
    { id: 'flow', path: 0, name: 'Flowing Chain', short: 'FLOW', about: 'Later hits in a chain lose no damage. Works with COMBO ATTACKS on.' },
    { id: 'light', path: 0, name: 'Last Light', short: 'LAST LIGHT', about: 'Once a round, when your health is low, your next clean blow is a sure critical.' },
    { id: 'breath', path: 1, name: 'Deep Breath', short: 'BREATH', about: 'Ki fills faster when you hit and when you are hit.' },
    { id: 'wall', path: 1, name: 'Stone Wall', short: 'STONE WALL', about: 'Blocking costs less of the blue bar. (CLASSIC blocking: half the hurt.)' },
    { id: 'wind', path: 1, name: 'Second Wind', short: '2ND WIND', about: 'Once a duel, when your health first falls low, you get some back.' },
    { id: 'ghost', path: 1, name: 'Ghost Step', short: 'GHOST STEP', about: 'Rolls and back flips keep you untouchable for longer.' },
  ];
  MB.PERK_PATHS = ['BLADE', 'SHADOW'];
  MB.PERK = { crush: 0.05, head: 0.15, low: 0.25, ki: 1.2, wall: 0.5, wind: 15, ghost: 4 };
  // (K9-Q) feel: blend = frames a fighter eases from the pose it was in to a new state's pose (hit = for a stagger, kept short so a
  // blow still snaps); an attack never blends past its wind-up. stride: radians of the walk cycle per pixel walked (feet do not
  // slide). commit: the fewest frames the computer keeps walking or backing off once it starts.
  // (K9-T) retract: after the strike the blade comes back fast at first (1 - (1-u)^retract), so it does not hang inside a body it
  // cannot hit any more. pad: hit lines this close (in pixels) count as touching: drawn pixels that meet are a hit.
  MB.FEEL = { blend: 6, hit: 2, stride: 0.3142, /* (K10-G) 2 pi / MB.WALK.cycle; was 0.16 */ commit: 12, retract: 2.4, tail: 0.45, tailArm: 0.25, /* (K10-Q) the same for a fist */ /* (K10-B) was 0.22: a blade still out keeps hitting for longer */ near: [44, 30], bounce: 9, /* near: from this far apart to this close, a fighter lifts its weapon upright so it does not rest inside the enemy. bounce: frames a blocked weapon takes to spring back off the guard */ /* (K9-J) the share of the recovery in which a weapon or leg that is still out can still hit */ pad: 1, judge: [0.35, 0.65], recoil: 0.3 }; /* (K9-U) recoil 0.6 > 0.3: blocks slide less, so they can be punished */
  // (K9-T) recoil: on a block the attacker slides back too (share of the blow's push), so blades do not rest inside each other
  // (K9-T) judge: the chance the computer swaps a move that would not reach for one that does (base + skill x grow)
  MB.TEMPO = { start: 1.9, rec: 1.5, kick: { start: 1.15, rec: 1.5 } }; // (K10-C) kick: kicks on the ground wind up much quicker (a Front Kick is out in 8 frames, not 13; 35 frames > 30 in all). rec stays 1.5: any shorter and a missed kick is back before the computer's blade can punish it (k9u) // (K10-B) slower attacks: was 1.5 / 1.3 // (K9-C) windups x1.5, recovery x1.3 (sim.js MB.move); PROVISIONAL
  // (K9-A) levels: XP comes from duels (a win gives its coins in XP, half for a win done before; a loss 10). LV_XP[L - 1] is the XP
  // level L needs. Gear needs a level before it can be bought (gear you have is never taken away). The forge makes a weapon
  // stronger: +dmg on its weapon moves and its Shadow Art, one step at a time, each needing a level. All PROVISIONAL.
  MB.LV_XP = [0, 50, 150, 300, 500, 750, 1050, 1400, 1800, 2250, 2750, 3300];
  MB.XP = { lose: 10 };
  MB.GEAR_LV = { katana: 1, kama: 3, bo: 4, kusari: 5, tessen: 6, knuckle: 2, nunchaku: 4, spear: 6, axe: 7 };
  MB.WEAPON_SHELF = MB.WEAPON_IDS.slice().sort((a, b) => MB.GEAR_LV[a] - MB.GEAR_LV[b]); // (K9-K) the Armory's order: by level
  MB.ARMOR_LV = [1, 3, 5, 7];
  MB.FORGE = [{ lv: 2, cost: 80, dmg: 0.08 }, { lv: 4, cost: 160, dmg: 0.16 }, { lv: 7, cost: 300, dmg: 0.25 }, { lv: 8, cost: 450, dmg: 0.33 }, { lv: 9, cost: 650, dmg: 0.42 }]; // (K10-R) five steps, were three
  // (K10-R) the same for the rest of the gear: five steps each, kept when you buy the next piece. armor: hp. helm: hp and guard (the share of a head
  // strike's extra it stops). throw (each thing on its own): dmg. Every step is [level it needs, coins]; the numbers are what ONE step gives.
  MB.GEAR = {
    armor: { hp: 4, steps: [[1, 60], [2, 110], [4, 180], [6, 270], [8, 380]] },
    helm: { hp: 2, guard: 0.05, steps: [[2, 50], [3, 90], [4, 150], [6, 230], [8, 330]] },
    throw: { dmg: 0.06, steps: [[2, 40], [3, 80], [4, 130], [6, 200], [8, 290]] },
  };
  MB.levelOf = (xp) => { let L = 1; while (L < MB.LV_XP.length && xp >= MB.LV_XP[L]) L++; return L; };
  // (K8-U) attacks by direction: n (nothing held), f (toward the enemy), b (away), u (Up held), d (Down held), a (in the air).
  // Punch and Kick are the same for everyone; the weapon's f / u / d / a are its own (MB.WMOVES), n is its slash, b the Turning Cut (K9-V).
  // (K9-V) and the diagonals: uf ub df db (Up or Down held with toward or away). A diagonal with no move of its own is its up / down move.
  MB.DIRS = ['n', 'f', 'b', 'u', 'd', 'a'];
  MB.DIRS8 = ['n', 'f', 'b', 'u', 'd', 'uf', 'ub', 'df', 'db', 'a', 'as'];
  MB.DIRMOVES = {
    // (K9-J) down-toward is always a sweeping low. (K10-I) in the air there are two: a (straight up) and as (sideways, left or right)
    punch: { n: 'punch', f: 'lunge', b: 'backfist', u: 'palm', d: 'lowjab', df: 'lowhook', db: 'elbow', a: 'airup', as: 'airside' },
    kick: { n: 'kick', f: 'sidekick', b: 'backkick', u: 'highkick', d: 'lowkick', df: 'sweep', db: 'mule', uf: 'leapkick', ub: 'axekick', a: 'airup', as: 'airside' },
    weapon: { n: 'slash', db: 'elbow' }, // (K10-I) away is the weapon's own spin (MB.WEAPONS[id].moves.b)
  };
  // (K9-V) press the same button again during these (any time after its first MB.FOLLOW_FROM frames): a second blow follows once the first
  // has struck, if it hit or missed (a blocked first blow has none).
  // The Katana's toward chop is followed by the Moon Splitter (a sword combo; other weapons keep their own moves).
  // (K9-J) toward + punch or weapon, then the same button again: the weapon's special (MB.WEAPONS[id].special; bare hands: MB.BARE_SPECIAL). See MB.followOf.
  MB.FOLLOW = { kick: { kick: 'kick2' }, sidekick: { kick: 'stepspin' }, backkick: { kick: 'heel' }, highkick: { kick: 'twinjump' }, axekick: { kick: 'flipkick' }, sweep: { kick: 'sweep2' }, stepspin: { kick: 'earthdrop' } };
  MB.BARE_SPECIAL = 'twinpalm';
  MB.FOLLOW_FROM = 2;
  // a weapon's own moves, made from its slash: start / act / rec are added to the slash's, dmg multiplies it, set replaces.
  // chain: how long the Chain Sickle's chain is for it. spin: the weapon turns round the hand while it strikes.
  MB.WMOVES = {
    // (K10-I) Away + weapon: every weapon has its own spin. It turns all the way round and drives FORWARD while it does
    moonwheel:   { start: 2, act: 3, rec: 4, dmg: 1.3, set: { hit: 'mid', push: 3.2, stun: 22, ki: 11, step: 2.2 } },                                    // Katana: one full turn, the blade comes up out of it
    twincyclone: { start: 3, act: 11, rec: 5, dmg: 0.9, set: { hit: 'mid', knock: true, push: 3, ki: 7, step: 2.1, hits: 2, gap: 6 } },                // Kama: both arms out, two turns
    riverwheel:  { start: 1, act: 3, rec: 4, dmg: 1.2, set: { hit: 'mid', knock: true, push: 4.4, ki: 11, step: 1.9 } },                               // Bo: the whole staff goes round
    petaldance:  { start: 3, act: 10, rec: 5, dmg: 0.85, set: { hit: 'mid', push: 5, stun: 20, ki: 7, step: 2.3, hits: 2, gap: 6 } },                   // War Fan: two light turns on the toes
    chaincircle: { start: 0, act: 4, rec: 4, dmg: 1.2, set: { hit: 'mid', knock: true, push: 2.6, ki: 11, step: 1.3, chain: 48 } },                      // Chain Sickle: the chain let out in a circle
    tornado:     { start: 2, act: 15, rec: 6, dmg: 0.8, set: { hit: 'mid', knock: true, push: 3, ki: 6, step: 2.5, hits: 3, gap: 5 } },                 // Knuckles: fist after fist out of the turn
    windmill:    { start: 3, act: 10, rec: 5, dmg: 0.85, set: { hit: 'mid', knock: true, push: 3.2, ki: 7, step: 2.1, hits: 2, gap: 6 } },              // Nunchucks: round and round, the far stick flying
    dragoncircle: { start: 2, act: 4, rec: 4, dmg: 1.2, set: { hit: 'mid', knock: true, push: 4, ki: 11, step: 2.1 } },                                // Spear: a low turn, the point sweeps round
    millstone:   { start: 2, act: 4, rec: 4, dmg: 1.25, set: { hit: 'mid', knock: true, push: 4.6, ki: 13, step: 1.9 } },                               // War Axe: swung round twice like a hammer, then let go into them
    // (K9-J) the specials, one a weapon, all going forward
    superslash:  { start: 3, rec: 12, dmg: 1.3, set: { hit: 'mid', knock: true, push: 3, ki: 11, step: 2 } },      // a great cut that lunges in
    reaper:      { start: 5, act: 10, rec: 13, dmg: 0.85, set: { hit: 'mid', knock: true, push: 2, ki: 8, step: 1.8, hits: 2, gap: 6 } }, // two cuts, right then left
    typhoon:     { start: 1, act: 12, rec: 11, dmg: 0.75, set: { hit: 'mid', knock: true, push: 3.6, ki: 8, step: 1.4, spin: true, hits: 2, gap: 6 } }, // walks in behind a wheeling staff
    galeburst:   { start: 4, act: 2, rec: 13, dmg: 1.2, set: { hit: 'mid', knock: true, push: 6, ki: 11, step: 2 } },  // spins in and blows them far away
    serpent:     { start: 0, act: 2, rec: 8, dmg: 1.1, set: { hit: 'mid', push: -7, stun: 26, ki: 11, chain: 62 } },  // the chain bites and drags them in
    // (K9-J) Down is a quick low strike, Down-toward a sweep that takes the legs
    lowstab:     { start: 0, rec: 2, dmg: 0.75, set: { step: 0.6, hit: 'low', ki: 7 } },
    sweepcut:    { start: 5, rec: 9, dmg: 0.9, set: { hit: 'low', knock: true, push: 1.8, step: 0.8 } },
    chop:        { start: 9, /* (K9-J) was 7: touching is hitting now, so mashing it won too much */ rec: 4, dmg: 1.4, set: { hit: 'over', push: 2, ki: 12 } },
    crescent:    { start: 2, rec: 5, dmg: 1.1, set: { step: 0.5, hit: 'high', aa: true, ki: 10 } },
    reedcut:     { start: 1, rec: 3, dmg: 0.9, set: { step: 0.5, hit: 'low', ki: 9 } },
    hookstep:    { start: 1, rec: 3, dmg: 0.9, set: { hit: 'mid', step: 2.4 } },
    twinrise:    { start: 0, act: 2, rec: 4, dmg: 1, set: { step: 0.8, hit: 'high', aa: true } },
    ankle:       { start: 2, rec: 5, dmg: 0.8, set: { step: 0.8, hit: 'low', knock: true } },
    thrust:      { start: 2, rec: 3, dmg: 0.9, set: { hit: 'mid', push: 3.4, step: 0.8 } },
    vault:       { start: 3, rec: 5, dmg: 1.1, set: { step: 0.4, hit: 'high', aa: true, spin: true } },
    groundsweep: { start: 3, rec: 6, dmg: 0.9, set: { step: 0.6, hit: 'low', knock: true } },
    shove:       { start: 1, rec: 3, dmg: 0.7, set: { hit: 'mid', push: 5, bstun: 22 } },
    updraft:     { start: 1, rec: 4, dmg: 0.9, set: { step: 0.7, hit: 'high', aa: true, knock: true } },
    floorfan:    { start: 0, rec: 3, dmg: 0.8, set: { step: 0.7, hit: 'low' } },
    longthrow:   { start: 4, rec: 5, dmg: 0.9, set: { hit: 'mid', chain: 44 } },
    halo:        { start: 3, act: 3, rec: 5, dmg: 1, set: { step: 0.3, hit: 'high', aa: true, spin: true, chain: 22 } },
    snake:       { start: 3, rec: 5, dmg: 0.9, set: { step: 0.2, hit: 'low', chain: 38 } },
    // (K9-K) Knuckles punch
    ironrush:    { start: 1, rec: 3, dmg: 1.1, set: { hit: 'mid', step: 2.2 } },
    skybreak:    { start: 2, rec: 6, dmg: 1.4, set: { step: 0.7, hit: 'high', aa: true, knock: true, ki: 10 } },
    lowhammer:   { start: 4, rec: 7, dmg: 1.1, set: { hit: 'low', knock: true, step: 0.8 } },
    flurry:      { start: 6, act: 13, rec: 13, dmg: 0.8, set: { hit: 'mid', knock: true, push: 2.6, ki: 6, step: 1.4, hits: 3, gap: 5 } },
    // Nunchucks swing
    snapchain:   { start: 2, rec: 4, dmg: 1, set: { hit: 'mid', step: 1.2, stun: 18 } },
    whirlup:     { start: 2, act: 5, rec: 5, dmg: 1.1, set: { step: 0.4, hit: 'high', aa: true, spin: true } },
    lowwhip:     { start: 1, rec: 3, dmg: 0.85, set: { step: 0.6, hit: 'low' } },
    dragontail:  { start: 3, act: 14, rec: 12, dmg: 0.7, set: { hit: 'mid', knock: true, push: 3, ki: 6, step: 1.5, spin: true, hits: 3, gap: 6 } },
    // Spear thrusts
    farthrust:   { start: 2, rec: 4, dmg: 1, set: { hit: 'mid', push: 3, step: 1 } },
    skypierce:   { start: 2, rec: 5, dmg: 1.1, set: { step: 0.4, hit: 'high', aa: true } },
    lowpierce:   { start: 0, rec: 3, dmg: 0.8, set: { step: 0.4, hit: 'low' } },
    dragonlunge: { start: 6, rec: 12, dmg: 1.4, set: { hit: 'mid', knock: true, push: 4, ki: 11, step: 2.4 } },
    // War Axe chops
    heavychop:   { start: 3, rec: 5, dmg: 1.2, set: { hit: 'over', push: 1.6, stun: 24, ki: 12 } },
    upcleave:    { start: 1, rec: 5, dmg: 1, set: { step: 0.4, hit: 'high', aa: true, knock: true } },
    anklechop:   { start: -2, rec: 1, dmg: 0.7, set: { step: 0.5, hit: 'low' } },
    widereap:    { start: 2, rec: 7, dmg: 0.85, set: { step: 0.5, hit: 'low', knock: true, push: 2 } },
    splitter:    { start: 2, rec: 11, dmg: 1.4, set: { hit: 'over', knock: true, push: 2.6, ki: 13, step: 1.8 } },
  };
  // (K10-R) the long attacks: one press of Punch while you move toward them (MB.LONG). Every weapon has its own. They start far out and drive forward,
  // but they wind up slowly and take long to pull back, so one that is blocked or misses can be punished. Bare hands keep the Lunge Fist.
  Object.assign(MB.WMOVES, {
    moonrush:  { start: 2, act: 1, rec: 7, dmg: 1.1, set: { hit: 'mid', push: 2.8, stun: 18, ki: 10, step: 2.3 } },               // Katana: a low run behind the point
    mantis:    { start: 5, act: 3, rec: 9, dmg: 1.3, set: { hit: 'mid', push: 2.4, stun: 18, ki: 9, step: 3 } },                  // Kama: a leap, both hooks coming down
    polestar:  { start: 1, act: 1, rec: 5, dmg: 1.1, set: { hit: 'mid', push: 4, stun: 18, ki: 10, step: 1.7 } },                 // Bo: slides through the hands to its very end
    windblade: { start: 5, act: 2, rec: 8, dmg: 1.2, set: { hit: 'mid', push: 4, stun: 18, ki: 9, step: 2.9 } },                  // War Fan: skims in behind the open fan
    comet:     { start: 0, act: 3, rec: 5, dmg: 1.1, set: { hit: 'mid', push: 2, stun: 20, ki: 10, step: 0.8, chain: 60 } },      // Chain Sickle: the whole chain let go
    meteor:    { start: 5, act: 3, rec: 9, dmg: 1.4, set: { hit: 'mid', push: 3.4, stun: 18, ki: 9, step: 3.2 } },                // Knuckles: a flying fist
    longsnap:  { start: 4, act: 2, rec: 7, dmg: 1.2, set: { hit: 'mid', push: 2.6, stun: 18, ki: 9, step: 2.4 } },                // Nunchucks: the far stick thrown out ahead
    skylance:  { start: 1, act: 1, rec: 5, dmg: 1.1, set: { hit: 'mid', push: 3.4, stun: 18, ki: 10, step: 1.7 } },               // Spear: one arm, the very end of the shaft
    avalanche: { start: 1, act: 1, rec: 4, dmg: 1.05, set: { hit: 'mid', push: 3.6, stun: 22, ki: 12, step: 1.9 } },              // War Axe: dragged behind, then thrown round and forward
  });
  MB.LONG = { katana: 'moonrush', kama: 'mantis', bo: 'polestar', tessen: 'windblade', kusari: 'comet', knuckle: 'meteor', nunchaku: 'longsnap', spear: 'skylance', axe: 'avalanche' };
  MB.LONG_AI = [0.05, 0.2]; // how often the computer uses its own [base, x skill] when it is just out of reach
  MB.WEAPONS.katana.moves = { b: 'moonwheel', f: 'chop', u: 'crescent', d: 'reedcut', df: 'sweepcut' }; // (K9-J) no weapons in the air: jumping is for kicks and fists
  MB.WEAPONS.kama.moves = { b: 'twincyclone', f: 'hookstep', u: 'twinrise', d: 'lowstab', df: 'ankle' };
  MB.WEAPONS.bo.moves = { b: 'riverwheel', f: 'thrust', u: 'vault', d: 'lowstab', df: 'groundsweep' };
  MB.WEAPONS.tessen.moves = { b: 'petaldance', f: 'shove', u: 'updraft', d: 'floorfan', df: 'sweepcut' };
  MB.WEAPONS.kusari.moves = { b: 'chaincircle', f: 'longthrow', u: 'halo', d: 'snake', df: 'sweepcut' };
  MB.WEAPONS.knuckle.moves = { b: 'tornado', f: 'ironrush', u: 'skybreak', d: 'lowstab', df: 'lowhammer' }; // (K9-K)
  MB.WEAPONS.nunchaku.moves = { b: 'windmill', f: 'snapchain', u: 'whirlup', d: 'lowwhip', df: 'sweepcut' };
  MB.WEAPONS.spear.moves = { b: 'dragoncircle', f: 'farthrust', u: 'skypierce', d: 'lowpierce', df: 'groundsweep' };
  MB.WEAPONS.axe.moves = { b: 'millstone', f: 'heavychop', u: 'upcleave', d: 'anklechop', df: 'widereap' };
  // what the moves are called (the Armory's move list and the how-to)
  MB.MOVE_NAMES = {
    punch: 'Jab', lunge: 'Lunge Fist', backfist: 'Spinning Backfist', lowhook: 'Low Hook', twinpalm: 'Twin Palm', elbow: 'Spinning Elbow', palm: 'Rising Uppercut', lowjab: 'Low Knuckle', dummyswing: 'Dummy Swing',
    kick: 'Front Kick', kick2: 'Double Kick', sidekick: 'Push Kick', backkick: 'Spinning Back Kick', heel: 'Spinning Heel', highkick: 'High Kick', lowkick: 'Low Kick', sweep: 'Leg Sweep', airside: 'Flying Side Kick', airup: 'Rising Moon Kick',
    leapkick: 'Tiger Leap', axekick: 'Hammer Heel', stepspin: 'Whirlwind Step', mule: 'Low Spin Kick', twinjump: 'Twin Moon', flipkick: 'Moon Flip', sweep2: 'Reaping Sweep', earthdrop: 'Earth Drop', moonwheel: 'Moon Wheel', twincyclone: 'Twin Cyclone', riverwheel: 'River Wheel', petaldance: 'Petal Dance', chaincircle: 'Chain Circle', tornado: 'Tornado Fists', windmill: 'Windmill', dragoncircle: 'Dragon Circle', millstone: 'Millstone', superslash: 'Moon Splitter',
    sidethrust: 'Side Kick', moonrush: 'Moon Rush', mantis: 'Mantis Leap', polestar: 'Pole Star', windblade: 'Wind Blade', comet: 'Comet Throw', meteor: 'Meteor Fist', longsnap: 'Long Snap', skylance: 'Sky Lance', avalanche: 'Avalanche',
    slash: 'Slash', chop: 'Moonfall Chop', crescent: 'Rising Crescent', reedcut: 'Reed Cut', lowstab: 'Low Strike', sweepcut: 'Grass Cutter', reaper: 'Twin Reaper', typhoon: 'Typhoon Walk', galeburst: 'Gale Burst', serpent: 'Iron Serpent',
    hookstep: 'Hook Step', twinrise: 'Twin Rise', ankle: 'Ankle Hook',
    thrust: 'Long Thrust', vault: 'Pole Wheel', groundsweep: 'Ground Sweep',
    shove: 'Fan Shove', updraft: 'Updraft', floorfan: 'Floor Snap',
    longthrow: 'Long Throw', halo: 'Iron Halo', snake: 'Ground Snake',
    ironrush: 'Iron Rush', skybreak: 'Sky Breaker', lowhammer: 'Low Hammer', flurry: 'Iron Storm',
    snapchain: 'Snap Strike', whirlup: 'Rising Whirl', lowwhip: 'Low Whip', dragontail: 'Dragon Tail',
    farthrust: 'Far Thrust', skypierce: 'Sky Pierce', lowpierce: 'Low Pierce', dragonlunge: 'Dragon Lunge',
    heavychop: 'Heavy Chop', upcleave: 'Up Cleave', anklechop: 'Ankle Chop', widereap: 'Wide Reap', splitter: 'Rock Splitter',
  };
  MB.ARMOR = [{ hp: 0, price: 0, name: 'Cloth Wraps' }, { hp: 20, price: 150, name: 'Lacquer Vest' }, { hp: 40, price: 300, name: 'Iron Scale' }, { hp: 60, price: 500, name: 'Shadow Plate' }];
  // (K9-O) helms, bought in order like armour: hp more health; guard: the share of a head strike's extra damage it stops
  MB.HELMS = [{ id: 'none', name: 'Bare Head', hp: 0, guard: 0, price: 0, lv: 1 }, { id: 'cap', name: 'Leather Cap', hp: 5, guard: 0.4, price: 100, lv: 2 },
    { id: 'kabuto', name: 'Iron Kabuto', hp: 10, guard: 0.7, price: 240, lv: 4 }, { id: 'crescent', name: 'Crescent Helm', hp: 15, guard: 1, price: 420, lv: 6 }];
  // (K9-O) things to throw (the throw button). cool: frames before the next; proj: what flies (as MB.MOVES.toss had)
  MB.RANGED = {
    star:  { name: 'Throwing Stars', price: 60, lv: 2, /* (K9-J) no longer free: throwing is unlocked here */ cool: 60, proj: { kind: 'star', dmg: 3, v: 4.2, w: 3, hit: 'high', stun: 10, push: 0.8, ki: 4, y: 44 }, about: 'Fast and light. A crouch ducks them.' },
    kunai: { name: 'Kunai', price: 140, lv: 3, cool: 80, proj: { kind: 'kunai', dmg: 5, v: 5, w: 3, hit: 'mid', stun: 14, push: 1.2, ki: 5, y: 28 }, about: 'Harder. A crouch will not duck them.' },
    ring:  { name: 'Iron Ring', price: 300, lv: 5, cool: 110, proj: { kind: 'ring', dmg: 7, v: 3, w: 5, hit: 'mid', knock: true, push: 2.2, ki: 7, y: 24 }, about: 'Slow and heavy. Knocks them down.' },
  };
  MB.RANGED_IDS = ['star', 'kunai', 'ring'];
  // (K8-V) headbands for Ren (looks only), bought in the Armory's STYLE tab
  MB.BANDS = [
    { id: 'red', name: 'Ember Red', col: '#e8302a', price: 0 }, { id: 'gold', name: 'Sun Gold', col: '#ffc030', price: 80 },
    { id: 'jade', name: 'Jade Leaf', col: '#40e090', price: 120 }, { id: 'sky', name: 'Moon Blue', col: '#6ab0ff', price: 120 },
    { id: 'violet', name: 'Dusk Violet', col: '#b060ff', price: 160 }, { id: 'bone', name: 'Bone White', col: '#f4f0e8', price: 200 },
  ];

  // Shadow Arts: one use when the Ki bar is full
  MB.ARTS = {
    wave:  { start: 12, act: 2, rec: 18, proj: { kind: 'wave', dmg: 20, v: 3.6, w: 9, hit: 'mid', knock: true, push: 2.8, chip: 0.3, y: 20 } },
    dash:  { start: 6, act: 16, rec: 14, dmg: 18, reach: 16, hit: 'mid', knock: true, push: 2.6, chip: 0.3, dash: 5.5 },
    spin:  { start: 8, act: 14, rec: 14, dmg: 16, reach: 40, hit: 'mid', knock: true, push: 5, chip: 0.3, both: true },
    gust:  { start: 10, act: 2, rec: 16, proj: { kind: 'gust', dmg: 10, v: 3, w: 12, hit: 'mid', knock: true, push: 7, chip: 0.3, y: 26 } },
    pull:  { start: 10, act: 6, rec: 16, dmg: 14, reach: 110, hit: 'mid', pull: true, stun: 42, chip: 0.3 },
    // (K9-K)
    hundred: { start: 7, act: 26, rec: 16, dmg: 4, reach: 24, hit: 'mid', knock: true, push: 4, chip: 0.3, step: 1.6, hits: 6, gap: 4 },
    cyclone: { start: 8, act: 26, rec: 15, dmg: 6, reach: 34, hit: 'mid', knock: true, push: 4.5, chip: 0.3, step: 1.6, spin: true, hits: 4, gap: 6 },
    pierce: { start: 10, act: 14, rec: 16, dmg: 19, reach: 50, hit: 'mid', knock: true, push: 4, chip: 0.3, dash: 4.5 },
    quake: { start: 14, act: 3, rec: 20, proj: { kind: 'quake', dmg: 21, v: 3.2, w: 8, hit: 'low', knock: true, push: 2, chip: 0.3, y: 7 } },
    smoke: { start: 24, act: 5, rec: 14, dmg: 22, reach: 30, hit: 'over', knock: true, push: 2.6, chip: 0.3, smoke: true },
  };

  // where the duels happen (each has its own sky)
  MB.ACTS = [
    { n: 1, name: 'Bamboo Path', map: 'The Beginning', dot: '#f08a78', sky: ['#2a1030', '#6a2040', '#c0503a', '#f09040', '#f8d070'], moon: '#ffe6b8', look: 'bamboo' },
    { n: 2, name: 'Mountain Temple', dot: '#d8d2ea', /* (K10-B) a cold, snowy morning of its own */ sky: ['#16122e', '#342c5c', '#665a92', '#a08ab8', '#d8bccc', '#f4e2dc'], moon: '#fbf6ff', look: 'temple' },
    { n: 3, name: 'Moon River', dot: '#9ad0e0', sky: ['#0a0a24', '#1a1a48', '#3a2a6a', '#6a4a8a', '#a07aa8'], moon: '#f4f0ff', look: 'river' },
    { n: 4, name: 'Burning Dojo', dot: '#ff9a30', sky: ['#1a0404', '#4a0a0a', '#8a1a0a', '#d04a10', '#f8a030'], moon: '#ffd090', look: 'fire' },
  ];

  // (K10-B) the campaign map (960 x 540, drawn over MB.MAPS): where an act's three duels stand, and the dots of the path between them
  MB.TITLE_SKY = ['#1e0a26', '#4a1236', '#8a1e34', '#d0402a', '#f08a3a', '#f8c060'];
  MB.MAP = { nodes: [[120, 230], [415, 296], [681, 280]], path: [
    [[157, 235], [168, 238], [178, 240], [190, 242], [200, 245], [210, 248], [221, 251], [231, 254], [242, 258], [253, 262], [264, 266], [275, 269], [284, 272], [292, 275], [301, 278], [310, 281], [319, 284], [328, 287], [338, 288], [348, 291], [358, 292], [368, 294], [378, 295]],
    [[440, 307], [450, 311], [459, 314], [469, 316], [479, 319], [489, 322], [500, 325], [510, 327], [521, 330], [533, 331], [544, 332], [556, 333], [567, 333], [578, 333], [589, 332], [600, 331], [610, 328], [620, 326], [630, 322], [639, 317], [648, 311], [656, 305]]] };

  // the twelve duels. skill 0..1 (how well they block, how often they attack). mult: how hard they hit.
  MB.FIGHTS = [
    { n: 1, act: 1, name: 'Bamboo Student', head: 'hood', eye: '#ffe08a', weapon: null, skill: 0.18, hp: 70, mult: 0.8, coins: 40, about: 'Fists only. A good place to learn.' },
    { n: 2, act: 1, name: 'Crow Disciple', head: 'hood', eye: '#40e090', weapon: 'kusari', skill: 0.28, hp: 80, mult: 0.85, coins: 50, about: 'Swings a chain from far away. Get in close.' },
    { n: 3, act: 1, name: 'The Crow', head: 'crow', eye: '#40e090', weapon: 'kusari', skill: 0.42, hp: 120, mult: 1, coins: 150, master: true, about: 'Master of the path. Reel In pulls you close.' },
    { n: 4, act: 2, name: 'Temple Guard', head: 'monk', eye: '#ff6a5a', weapon: 'bo', skill: 0.4, hp: 100, mult: 1, coins: 70, about: 'A long staff. Wait for the swing, then step in.' },
    { n: 5, act: 2, name: 'Bell Ringer', head: 'monk', eye: '#ffc030', weapon: 'bo', skill: 0.46, hp: 105, mult: 1, coins: 80, about: 'Slow, but every hit rings.' },
    { n: 6, rune: true, act: 2, name: 'Iron Oni', head: 'oni', eye: '#ff3a2a', weapon: 'bo', skill: 0.55, hp: 165, mult: 1.25, coins: 240, master: true, about: 'Huge and heavy. His Whirlwind throws you far.' },
    { n: 7, ranged: 'kunai', act: 3, name: 'River Blade', head: 'scarf', eye: '#b060ff', weapon: 'kama', skill: 0.5, hp: 105, mult: 1, coins: 90, about: 'Quick little cuts. Block, then hit back.' },
    { n: 8, ranged: 'kunai', act: 3, name: 'Viper Twin', head: 'viper', eye: '#d090ff', weapon: 'kama', skill: 0.56, hp: 110, mult: 1.05, coins: 100, about: 'Half of a famous pair. Very fast.' },
    { n: 9, ranged: 'kunai', rune: true, act: 3, name: 'Silk Viper', head: 'viper', eye: '#b060ff', weapon: 'kama', skill: 0.66, hp: 145, mult: 1.1, coins: 320, master: true, about: 'Dashes right through you with Viper Dash.' },
    { n: 10, ranged: 'ring', act: 4, name: 'Smoke Guard', head: 'guard', eye: '#ff8a20', weapon: 'katana', skill: 0.62, hp: 120, mult: 1.1, coins: 120, about: 'The Shogun\'s own guard. Fights well.' },
    { n: 11, ranged: 'kunai', rune: true, act: 4, name: 'Ash Captain', head: 'guard', eye: '#ffffff', weapon: 'tessen', skill: 0.68, hp: 130, mult: 1.15, coins: 140, about: 'Blocks almost everything with a war fan.' },
    { n: 12, ranged: 'ring', rune: true, act: 4, name: 'The Smoke Shogun', head: 'shogun', eye: '#ffc030', weapon: 'katana', art: 'smoke', skill: 0.74, hp: 170, mult: 1.15, coins: 500, master: true, about: 'Burned your dojo. Strikes from the smoke.' },
  ];
  // (K9-A) the level suggested for a duel: what the duels before it give the first time
  { let x = 0; for (const D of MB.FIGHTS) { D.lv = MB.levelOf(x); x += D.coins; } }
  // (K9-B) Trials: side fights with their own rule, one per act, open once that act's master is beaten. They can be played again
  // for a small reward (repeat). foe: the duel whose fighter you meet (foes: several in a row). Rules are in sim.js (makeMatch).
  MB.TRIALS = [
    { id: 'bare', act: 1, name: 'Bare Hands', foe: 3, rule: 'bare', coins: 120, about: 'No weapons for anyone. Fists and feet against the Crow.' },
    { id: 'one', act: 2, name: 'One Strike', foe: 6, rule: 'one', coins: 160, about: 'The first clean hit wins the round. Blocks take nothing.' },
    { id: 'gauntlet', act: 3, name: 'River Gauntlet', foes: [7, 8, 9], rule: 'gauntlet', coins: 220, about: 'Three fighters in a row, one round each. Your health carries over.' },
    { id: 'rush', act: 4, name: 'Shadow Rush', foe: 12, rule: 'rush', coins: 280, about: 'Short rounds, and Ki fills three times as fast. Shadow Arts everywhere.' },
  ];
  MB.TRIAL_RULE = { rushRound: 25 * 60, rushKi: 3 };
  MB.TRIAL_REPEAT = { coins: 15, xp: 15 };
  // (K9-R) Survival: one round against fighter after fighter, health carried (heal: share of the most health back between fights).
  // Foes are drawn from the duels you have won and grow: each fight adds hp / skill / mult. Each win pays coins + step x fights so far
  // (the same in XP). Opens once the Crow (duel 3) is beaten.
  MB.SURV = { open: 3, heal: 0.3, hp: 0.05, skill: 0.015, mult: 0.02, coins: 10, step: 2 };
  // (K9-S) Duels: a wandering rival, made from your level, at three stakes (EASY / EVEN / HARD). skill / hp / mult grow with your
  // level and the stake; pay is coins for a win (XP is half). The rivals stay the same until you fight one. Opens after duel 1.
  MB.DUELS = { open: 1, skill: [0.18, 0.04], tier: [-0.1, 0, 0.12], hp: [80, 7, 14], mult: [0.85, 0.025, 0.06], pay: [25, 50, 90], payLv: 6, rune: 0.5,
    names: ['Lone Ronin', 'Mist Walker', 'Red Lantern', 'Iron Monk', 'Ash Wolf', 'Night Heron', 'Grey Pine', 'Salt Blade'],
    heads: ['hood', 'crow', 'oni', 'viper'], eyes: ['#ffe08a', '#40e090', '#ff6a5a', '#b060ff', '#6ab0ff', '#ffffff'] };
  // (K9-U) a smarter computer (sim.js smart()): punish = chance [base, x skill] it hits back when you are stuck at the end of a move
  // (blocked or missed); punishSlack: frames late it may still try. guard: it holds its guard up when you keep attacking up close
  // (pressN attacks in pressT frames, within your kick's reach + guardRoom), for guardT frames, checked every guardEvery frames.
  // poke: it swings at you as you walk in where its blade reaches and your feet do not. same: one move at most this many times
  // in a row in a chain. bstun: a blocked blow stuns the blocker for this share of the attacker's recovery (4..10 frames).
  MB.SMART = { punish: [0.45, 0.7], punishSlack: 2, guard: [0.2, 0.65], pressN: 2, pressT: 70, guardRoom: 10, guardT: 16, guardEvery: 20,
    poke: [0.1, 0.6], pokeEvery: 30, same: 2, bstun: 0.6, quick: 9, blockRec: 6, stepIn: 17, slow: 15, /* (K10-B) with the slower tempo: were 14, 12 and quick 7 */ cut: [0.1, 0.7], bpush: 0.45,
    follow: [0.3, 0.6, 0.06] }; // (K9-V) follow: the chance of a second blow after a hit (base, + skill), after a miss (never after a block)
  // (K9-U) bpush: how hard a blocked blow pushes the blocker back (share of its push; was 0.7)
  // (K9-U) slow / cut: a wind-up this long (frames) can be cut into by a faster blow; the chance [base, x skill] it tries
  // (K9-U) stepIn: frames left in their recovery for the computer to walk in first and punish
  // (K9-U) blockRec: frames added to the recovery of a blow that was blocked
  // (K9-U) quick: the longest wind-up (frames) the computer still uses up close against someone pressing
  // (K10-B) spam protection, for both fighters: every attack adds heat (one more for repeating the same move), a clean hit gives hit back, and
  // it cools by itself (cool: frames for one point). At tired: weaker, slower blows. At max: out of breath, no attacks for rest frames.
  MB.SPAM = { one: 1, same: 1, hit: 1, cool: 45, tired: 5, max: 7, dmg: 0.65, slow: 1.25, rest: 55, /* (K10-C) and no standing guard while out of breath */ after: 2 };
  // (K10-C) the standing guard: a person's fighter who stands still (no button, no direction) blocks high and middle blows by itself (I.auto, set by the
  // screen; the computer blocks its own way). Low blows and throws get through. Against a statue the computer goes low this often (was 0.35).
  MB.AUTO = { low: 0.6 };
  // (K10-R) BLOCKING: NEW (makeMatch({ guard: true }); without it the old rules, which Settings still has as CLASSIC). A blocked blow takes nothing
  // from your health: it takes guard. At none the guard breaks: they reel, wide open, for broke frames and start again at back. For both fighters.
  // base + per x damage: what a blocked blow takes. auto: a guard that is only standing still takes this much more. art: a Shadow Art takes this.
  // rest: frames after a block before it fills; fill / held: how much a frame, and while still guarding. fan, wall: the War Fan, Stone Wall.
  // perfect: a guard raised this many frames before the blow (Block or away) is a PERFECT BLOCK: gives guard back (gain), and they are stuck late frames more.
  // again: let go and raised again inside this many frames, it is not perfect (tapping Block over and over). low: the computer stops hiding behind its guard here.
  MB.GUARD = { max: 100, base: 10, per: 2, auto: 1.3, art: 50, rest: 70, fill: 0.55, held: 0.15, broke: 44, back: 55, fan: 0.6, wall: 0.6, perfect: 8, gain: 20, late: 14, again: 18, low: 34 };
  MB.PACE = { slower: 0.88, classic: 1 }; // (K10-R) GAME SPEED: the share of the old speed a duel runs at
  MB.DIFF = { easy: -0.24, normal: -0.08, hard: 0.12 }; // (K10-I) Easy was -0.15, Normal 0; Hard is as it was
  // (K10-I) and what else is gentler on Easy and Normal (Hard, and a match that names no difficulty, plays by the plain numbers). hp / mult: the enemy's
  // health and how hard it hits. think: how long it waits between its moves. esc: presses to get out of a grab. hold: how long it holds before it throws. grab: how often it tries.
  MB.EASE = { easy: { hp: 0.8, mult: 0.6, think: 1.5, esc: 3, hold: 1.5, grab: 0.5 }, normal: { hp: 0.9, mult: 0.8, think: 1.2, esc: 4, hold: 1.2, grab: 0.8 }, hard: { hp: 1, mult: 1, think: 1, esc: 5, hold: 1, grab: 1 } };
  // (K10-I) the Dojo: a room of its own and a Training Dummy that never breaks. dummy: what it does. heal: frames without a hit until it is whole again;
  // swing: frames between its swings; home: where it stands (thrown away, it hops back after back frames)
  MB.DOJO = { n: 5, name: 'Moon Dojo', look: 'dojo', sky: ['#140a2a', '#2a1440', '#4a2050'], moon: '#fff0d0', dot: '#ffc030', heal: 100, swing: 95, home: 205, back: 80,
    modes: [{ id: 'still', name: 'STANDS STILL', about: 'It just stands there. Try every move you have.' }, { id: 'guard', name: 'BLOCKS', about: 'It blocks high and middle blows. Go low, or grab it.' }, { id: 'swing', name: 'SWINGS', about: 'Its arm whips round. Practise blocks, dodges and timing.' }] };
  // (K10-I) a weapon that is not striking stays out of the enemy. up / down: where the arms carry it; tries: how far, the least first; on / off: how fast it
  // goes there and comes back (a share a frame); back: frames before the strike by which it is back; wide: half of how wide a body can be; near: no need to look further off
  MB.CLEAR = { up: { fua: 35, ffa: -112, bua: 55, bfa: -118 }, pole: { fua: 80, ffa: -100, bua: 100, bfa: -106 } /* a long one: elbow at the side, upright, or its other end pokes them */, poles: ['bo', 'spear'], down: { fua: 118, ffa: 148, bua: 128, bfa: 156 }, tries: [0.35, 0.6, 0.8, 1], on: 0.4, off: 0.12, back: 3, near: 80, wide: 26, states: ['atk', 'idle', 'walk', 'block', 'crouch', 'cblock', 'bstun', 'squat', 'jump', 'lag', 'hurt'] };
  // (K10-Q) where the weapon points while its owner punches, grabs or kicks (degrees: -90 straight up, less = leaning back over the shoulder). A long pole stays
  // upright (its other end would poke forward), a wide one leans further back. The Knuckles ARE the fist: they are not here.
  MB.GRIP = { katana: -108, kama: -110, bo: -90, tessen: -140, kusari: -125, nunchaku: -120, spear: -92, axe: -128 };
  MB.DUMMY = { n: 0, act: 5, name: 'Training Dummy', kind: 'dummy', head: 'dummy', eye: '#e8c078', weapon: null, skill: 0, hp: 300, mult: 1, coins: 0 };
  MB.actOf = (D) => (D && D.act === MB.DOJO.n ? MB.DOJO : MB.ACTS[((D && D.act) || 1) - 1]);
  // (K8-S) slow-mo moments: how slow (the share of normal speed), how long in real seconds, and the share of that spent easing back.
  // fin: the blow that ends a round. art: a Shadow Art that lands. counter: a big hit on someone in the middle of their own attack.
  MB.SLOW = { fin: { k: 0.22, dur: 1.3, ease: 0.45 }, art: { k: 0.35, dur: 0.6, ease: 0.5 }, counter: { k: 0.4, dur: 0.45, ease: 0.5, minor: true /* (K10-G) */ }, bigCounter: 12, crit: { k: 0.45, dur: 0.32, ease: 0.5, minor: true },
    // (K10-G) dynamic slow-mo. The bigger the moment (dyn: damage for their health, the last blow of a round, of the duel, a critical, a head hit,
    // a counter), the deeper (depth) and longer (len) the slow-mo, and the closer the camera comes (zoom, up to zMax). in: seconds to ease into it.
    // minor beats (counter, critical, launch, slam, wall) wait gap seconds after any slow-mo, so they never pile up. launch: a heavy blow this big gets a beat.
    // base: a moment this big is slowed as the numbers say; smaller ones less and shorter, bigger ones more and longer.
    dyn: { base: 0.3, depth: 0.45, len: 0.8, gap: 3.5, in: 0.07, zoom: 0.28, zMax: 2.3, launch: 0.42 },
    launch: { k: 0.5, dur: 0.3, ease: 0.5, minor: true }, slam: { k: 0.42, dur: 0.38, ease: 0.5, minor: true }, wall: { k: 0.4, dur: 0.4, ease: 0.5, minor: true } }; // (K10-C) crit: a short beat for a CRITICAL

  // (K10-B) each act has its own music (bamboo, temple, river, fire); a master's duel plays it faster
  MB.TUNES = [
    { bpm: 84, lead: { type: 'triangle', vol: 0.045, filter: 1800 }, bass: { type: 'sine', vol: 0.13 }, style: 'arp', chords: [['A2', 'E3', 'A3', 'C4'], ['F2', 'C3', 'F3', 'A3'], ['D2', 'A2', 'D3', 'F3'], ['E2', 'B2', 'E3', 'G3']] },
    { bpm: 66, lead: { type: 'sine', vol: 0.07 }, bass: { type: 'triangle', vol: 0.13 }, style: 'sparse', chords: [['D2', 'A3', 'D4', 'E4'], ['Bb1', 'F3', 'Bb3', 'D4'], ['G2', 'D3', 'G3', 'A3'], ['A2', 'E3', 'A3', 'D4']] },
    { bpm: 76, lead: { type: 'sine', vol: 0.065 }, bass: { type: 'sine', vol: 0.13 }, style: 'arp', chords: [['B2', 'F#4', 'B4', 'D5'], ['G2', 'D4', 'G4', 'B4'], ['E2', 'B3', 'E4', 'G4'], ['F#2', 'C#4', 'F#4', 'A4']] },
    { bpm: 108, lead: { type: 'sawtooth', vol: 0.03, filter: 1100 }, bass: { type: 'triangle', vol: 0.14 }, style: 'arp', chords: [['E2', 'E3', 'G3', 'B3'], ['F2', 'F3', 'A3', 'C4'], ['D2', 'D3', 'F3', 'A3'], ['B1', 'B2', 'D#3', 'F#3']] },
    { bpm: 58, lead: { type: 'sine', vol: 0.06 }, bass: { type: 'sine', vol: 0.11 }, style: 'sparse', chords: [['A2', 'E3', 'B3', 'C4'], ['D2', 'A3', 'C4', 'E4'], ['F2', 'C3', 'E3', 'A3'], ['E2', 'B2', 'E3', 'F3']] }, // (K10-I) the Dojo
  ];
  MB.tuneOf = (D) => { const T = MB.TUNES[((D && D.act) || 1) - 1] || MB.TUNES[0]; return D && D.master ? (T.boss = T.boss || Object.assign({}, T, { bpm: Math.round(T.bpm * 1.25) })) : T; };
  MB.TUNE = { bpm: 84, lead: { type: 'triangle', vol: 0.045, filter: 1800 }, bass: { type: 'sine', vol: 0.13 }, style: 'arp',
    chords: [['A2', 'E3', 'A3', 'C4'], ['F2', 'C3', 'F3', 'A3'], ['D2', 'A2', 'D3', 'F3'], ['E2', 'B2', 'E3', 'G3']] };
})(globalThis);
