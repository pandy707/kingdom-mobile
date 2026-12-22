/* Galaxy Ships (K7-U) - the screens: the title menu, a round, the HUD and the settings. The rules are in sim.js, the
   drawing in art.js. Everything is drawn into a 320 x 180 picture (world and HUD, with a pixel font) and scaled up 3x. */
(function () {
  'use strict';
  const GS = globalThis.GS, A = GS.art, ID = 'galaxyships', Z = 960 / GS.W, PI = Math.PI;
  let W = 960, H = 540, VW = GS.W, VH = GS.H; // (K11-M: upright on a phone a round is drawn tall: W x H then follow the picture; menus always use 960 x 540)
  const hyp = Math.hypot, cl = (v, a, b) => (v < a ? a : v > b ? b : v);
  const fmt = (s) => { s = Math.max(0, Math.ceil(s)); const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r; };
  const big = (n) => (n >= 10000 ? (n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, '') + 'K' : '' + Math.round(n));
  const BRK = ['br1', 'br2', 'br3', 'br4'], BRL = ['Z', 'X', 'C', 'V'], STAYL = 'B'; // (K10-P) STAYL: the key that keeps your ship

  KP.registerGame({
    id: ID, name: 'Galaxy Ships', kind: 'mini',
    description: 'A little round ship in an asteroid belt. Shoot rocks, grow, and branch into new ships against a belt full of bot pilots.',
    howTo: {
      goal: 'Have the most score on the board when the round ends. Every other ship is a bot.',
      steps: [
        'Fly with {up+down+left+right}. Aim with the [[pad:mouse|right stick]]. Hold {fire} to shoot. {auto} turns auto-fire on or off.',
        'Shoot rocks for XP: Ice Shards are quick, Ore Blocks are worth more, Star Gems are tough and worth a lot. Now and then a Comet Core streaks across the belt: chase it.',
        'XP raises your level, and each level gives a stat point. Spend it with {st1} to {st8}, or click the stat (hold the click to keep spending). {smart} spends a point for you.',
        'At level 20 pick a new ship: Twin Lance, Long Rail, Hive Pod or Comet Ram ({br1} {br2} {br3} {br4}, or click it). At level 30 each one branches again: a Long Rail can become a Star Sniper, and a Comet Ram a Tow Hook.',
        'At level 40 your ship branches once more, into the strongest ones. Lance ships: Flak Burst or Corsair. Rail ships: Sun Lens or Night Ray. Hive ships: Swarm Queen or Mine Moth. Ram ships: Nova Ram or Moon Jockey. It does not matter which level 30 ship of that kind you fly.',
        'At level 150 every level 40 ship can upgrade one last time. Flak Burst: Hailstorm. Corsair: Dread Corsair. Sun Lens: Solar Crown. Night Ray: Void Wraith. Swarm Queen: Hive Empress. Mine Moth: Web Weaver. Nova Ram: Star Breaker. Moon Jockey: Twin Moons. Each keeps its secret stat and gets a new trick and a new right click.',
        'A Swarm Queen has the most drones of all. A Mine Moth tosses mines that wait for a ship to come close; {front} sets them all off. A Night Ray hides when it stops shooting for a moment: bots can not see it and it is off the map, and its first shot out of hiding hits much harder. Auto-fire rests on this ship: hold {fire} to shoot. {front} sends out a fake ship that bots go for. A Moon Jockey swings a moon on a chain while you hold {fire}, and points it at your aim when you do not; {front} lets it go. On a Flak Burst, {front} fires a shell that bursts into shrapnel where you aim ({front} again bursts it sooner). On a Corsair, {front} is a Strafing Run: it rushes at your aim with guns firing out of both sides. Up close to a Moon Jockey the moon flies over you.',
        'The five ships of the Campaign fly in rounds too. From level 30 a Twin Lance can become a Prospector (breaks rocks 2.5x as fast, and gets 25% more XP from them), and from level 40 a Corsair (three guns, fast). A Long Rail can become a Frost Lancer (slows ships down), a Hive Pod a Void Warden (drones and a gun), and a Comet Ram a Star Hauler (tough, with one heavy gun). In the Campaign you still build them at the station.',
        'Like the ship you have? STAY ({stay}) keeps it at level 20, at level 30 and at level 40. It stays the same ship but better, gets gold marks, and gets a secret stat of its own: Mastery (more damage, health and healing in one; spend on it with {secret2}). A Spark Pod that stayed at 20 can still pick a new ship at 30.',
        'Hive ships have no guns. Their drones fly where you aim while you hold {fire}. Their own stat, Capacity, keeps more drones out. Speed makes them faster and lets them fly a little further from you. {front} sends half of them (the ones with corners round them) to the other side of you, like in a mirror, so you can hit two ways at once. {front} again brings them together. A Swarm Mother is different: {front} keeps half of them by you as guards, and the other half attacks. A Swarm Queen pulls all of hers into a ring round you that stops shots and goes for anything close.',
        'Each kind of ship has its own secret stat, shown only when you fly one, on key {st8}: Capacity (Hive), Barrage (Lance ships: a chance of a second shot), Pierce (Rail ships: shots go on through ships, and sometimes through rocks), Resistance (Ram ships: crashes damage you less), Focus (Sun Lens: its beam heats up faster), Grip (Tow Hook: it holds on for longer, and the hook is ready again sooner), Magnet (Mine Moth: mines creep toward ships), Ambush (Night Ray: the first shot out of hiding) and Chain (Moon Jockey: a longer chain). Point at a ship in PICK A SHIP to read about it.',
        'Your secret stat makes your special move ({front}) better too. How depends on the move: a Dash is ready sooner, Overdrive lasts longer, a Nova gets bigger. And every special move comes back sooner, however many points you put in: it never stops getting better. Point at the secret stat to read it. The first points do the most, and Mastery counts as well. CLICK BONUS in SHIP INFO shows how far along it is.',
        'Press {info} (or INFO at the top left) for SHIP INFO: your ship, what it does and all its numbers. In the Campaign it also shows your INVENTORY: credits, hold, parts, ships, upgrades and trophies. Click any item there, or open ALL ITEMS, to see every material, part, upgrade level and ship: where it comes from and what it is for. In a round, THIS ROUND shows how it is going. The world waits while it is open.',
        'Leave a round (Pause > SAVE & QUIT, or Quit) and it is kept. PLAY then asks: CONTINUE it (same pilots, levels, stats and time; new rocks, and everyone starts from a new spot) or start a NEW ROUND.',
        'In Settings > HUD, TIPS sets how much the tips say (FULL, SHORT or OFF) and BLINK stops the gold edge flashing (STEADY or OFF).',
        'Levels never stop. A stat takes up to 24 points (secret stats 12 to 18), then it is full; each ship can take extra in its best stats (gold pips) and some lock what they cannot use. The first points in a stat do a little, the later ones more. You can keep upgrading a full stat for ever, secret stats too: every point still adds something (a chance or a share, like Barrage or Resistance, gets ever closer to its top but never reaches it).',
        'A full stat can go on! What a point costs goes by how many points that stat has: ' + GS.COST.map(([n, p], k) => (GS.COST[k + 1] ? 'points ' + n + ' to ' + (GS.COST[k + 1][0] - 1) : 'from point ' + n + ' on, each') + ' cost' + (GS.COST[k + 1] ? ' ' : 's ') + p).join(', ') + '. Your level makes no difference. Holding the button stops each time the price goes up, so click again to go on. FULL STAT NEWS tells you when: HUD > FULL STAT NEWS sets its words, size, place, colour, time and sound, or turns it off.',
        'Crashing into rocks and ships hurts both of you. Ram ships are built for it: in a Comet Ram or a Nova Ram, hold {front} and it flies straight at the mouse. Add {boost} to charge. With a Nova Ram, let go of {front} and it bursts.',
        'A Sun Lens has no shots. Hold {fire} for one steady beam: the longer it stays on the same ship, the hotter it burns, and it cools when you miss. Hold {front} to split it into three weaker beams.',
        'A Tow Hook is slow, so it brings others to it. {front} throws the hook: the first ship or rock it meets is pulled into your claw. Hold {fire} to crush a ship in the claw (auto-fire does not do it). Rocks block shots for you. {front} again THROWS it: for a moment it smashes whatever it hits, and all it breaks or pops is yours. A thrown ship can be hooked again. Grip holds on longer and makes the hook ready sooner. Hooked by one? Shoot back, or Dash to get out.',
        'From level ' + GS.OUT.lvl + ' you can fly out past the map border, into the outer belt. It is much bigger and full of asteroids, with many more of the rich ones. Smaller ships stop at the border, but their shots and drones do not. Shots fired from the outer belt stop at the border, so they never hit a ship inside. Drones fly both ways, so look out for a drone ship close to the border. Bots that grow that big go out there too.',
        'From level ' + GS.DEEP.lvl + ' the next border opens too, and behind it is the deep belt, with the best rocks of all. Two kinds are only found there: Stardust Clusters (' + GS.ROCKS.dust.xp + ' XP) and Quasar Hearts (' + GS.ROCKS.quasar.xp + ' XP). It works just like the outer belt: shots fired in there stop at its border.',
        'Too many big ships inside? When ' + Math.round(GS.OUT.crowd.share * 100) + '% of all ships (at least ' + GS.OUT.crowd.min + ') are level ' + GS.OUT.lvl + ' or more and inside the border, it opens for everyone. When things calm down it shuts again. If you are out there then, you can stay as long as you like, but once you come back in, you stay in. The border of the deep belt does the same with ships of level ' + GS.DEEP.lvl + '. This is only for you: bots never go into an area that is not for their level, unless a wormhole takes them there.',
        'WORMHOLES pop up now and then in a round, always two at a time (colourful dots on the map). Fly into one and you come out of the other, with your drones. Sometimes the other end is in the outer belt or the deep belt, whatever your level! You can stay there until you leave that area, then you need the level again. Bots use them too, mostly to get away. After a few seconds they close.',
        'CAMPAIGN is a big open world. Mine rocks for materials, fill your hold, and fly back to Haven Station in the middle to sell them ({dock} to dock) and buy upgrades. Five areas: Haven Field, Frost Drift, Rust Belt, Ember Reach and the Violet Nebula. Pirates get tougher the further out you go. If you get popped you lose your hold but keep your ship. {map} shows the map. It saves as you go.',
        'Explore the Campaign: salvage derelict ships (fly over one and stay a moment), dock at an outpost to sell and to fly again there if you get popped, and light jump gates to jump between them ({dock} at a gate). Watch for Ice Storms, Static Fields, Solar Flares and Void Rifts. Fill the Explorer Log on the map to finish the Campaign.',
        'Set MAP to SMALL, NORMAL, BIG, HUGE or GIANT for the size of the belt in a round. Bigger maps have more rocks and more ships. Roll the mouse wheel to zoom out a little (and back in); bot pilots see that far too.',
        'Rocks: Ice Shards, Ore Blocks, Jade Crystals, quick Gold Nuggets, Star Gems and rare Nova Geodes. Tougher rocks give more XP.',
        'Meteors have a glowing tail and never stop flying: Iron, Crystal, Magma and the rare Void Meteor. Each is harder to break than the last and gives more XP. In the Campaign they hold a lot: Iron Meteors give iron and copper, Crystal Meteors frost crystals and a Star Gem, Magma Meteors magma glass and ember ore, Void Meteors void crystals and Star Gems.',
        'Set ROUND to INFINITE for a round with no timer: bots come and go like players, new ones fly in at level 1, and you choose LEAVE in the Pause menu when you are done.',
        'Every bot has its own skill and style: some are bold, some careful, some hunt hurt ships, some mostly mine. They see you a beat late, miss when you weave, chase whoever shot them and run off to heal. Hard has more of the good ones.',
        'HARD and IMPOSSIBLE bots think like players. Each one is after something: some climb levels, some hunt hurt ships, some go for first place, some wait for a fight to steal, some guard their own patch, some explore. They dodge shots they have noticed, size you up by your level, ship and health bar, and run when they are losing.',
        'Bot pilots see about one screen around them. Out of their sight they only know where you are when you shoot (roughly) or hit them, so stop shooting to slip away. Bots past level 15 get sharper as they grow.',
        'Every ship has its own special move on {front}. Some you click: Spark Pod dashes, Twin Lance fires twice as fast for a moment. Some you hold: Long Rail loads a stronger shot, Star Sniper looks further, Swarm Mother keeps guards. Point at a ship in PICK A SHIP, or open SHIP INFO ({info}), to read what its move does. A gold bar under your ship shows the rest before the next one. Bots use theirs too.',
        'In Settings > HUD, SIZE has five steps (TINY to BIG). TEXT SIZE: SMALL makes all the game\'s text smaller, SMALL HUD only the HUD, SMALL MENUS only the menus. The round behind the panel shows each change; PEEK hides the panel, and < > moves it.',
        'The TIPS tab in Settings > HUD sets how big tips are, how long they wait and how see-through their box is.',
        'Hold {boost} to boost: you fly much faster while the blue fuel bar under your ship lasts. It builds up speed as it goes. It refills a moment after you let go. Thrust gives more boost as well as speed.',
        'Your health heals when nothing has hit you for a few seconds. Green + signs and the HEALTH bar show it healing; the bar counts down until it starts.',
        'Pop another ship for a big share of its XP. If you get popped, you fly again after a moment as a Spark Pod, with a quarter of your XP. Set POPPED in Settings to START OVER, KEEP 25%, KEEP 50% or KEEP 100%.',
        'Your crosshair is a little pixel picture where you aim. HUD > CROSSHAIR (on the menu in SETTINGS > HUD, or Pause > HUD in a round) picks its look, colour and size, or OFF for the normal mouse pointer. KILL MARK there picks what pops up by it when you pop a ship, and LEVEL MARK does the same when you level up. Each has its own style, colour, size, distance, time, place, movement, words and sound, or OFF.',
        'BOTS goes from EASY to IMPOSSIBLE. Impossible pilots are all aces and like to hunt you. They get no extra health or damage, and see no more than your screen.',
        'SHIPS sets how many fly in a round, you too. AUTO goes by the map: SMALL ' + GS.LOBBY.auto.small + ', NORMAL ' + GS.LOBBY.auto.normal + ', BIG ' + GS.LOBBY.auto.big + ', HUGE ' + GS.LOBBY.auto.huge + ', GIANT ' + GS.LOBBY.auto.giant + '. You can pick up to ' + GS.LOBBY.picks[GS.LOBBY.picks.length - 1] + '. ROCKS sets how many rocks there are, in a round and in the Campaign.',
        'Your shots hit things past the edge of the screen if they fly that far. A little arrow at the edge shows what you got.',
        'Crashes hurt more the faster you fly into something, and heavy things are harder to shove. BUMPS in Settings: LIGHT, or CLASSIC for the old, stronger shove.',
        'In Settings > HUD, LEVELS shows every ship\'s level on the board, under its name, both or neither. LEVEL UP picks the little show when a ship grows, or OFF.',
        'In an INFINITE round, another universe of bots merges with yours every 10 minutes: more ships of every level and a bigger belt (up to ' + GS.MERGE.max + ' ships, or ' + GS.MERGE.bots + ' more than you picked). MERGE on the menu sets how often, or OFF. The new ships wear a little portal next to their name and on the board for ' + GS.UNI.mark + ' seconds. UNI MARK in Settings > HUD keeps it on FOREVER, or OFF.',
        'Settings > HUD > CUSTOMIZE HUD ELEMENTS: drag any piece where you like it. Set its size, see-through, box and colour, or RESET it. Sizes and see-through go 1% at a time: hold - or + to go fast.',
        'POLICE (in a round): popping a ship ' + GS.POLICE.gap + ' or more levels below you is a crime, and so is popping the police. Crimes give you stars, up to 5 (after ' + GS.POLICE.need.join(', ') + ' crimes). 1 or 2 stars: Space Police, weak and slow. 3 stars: Space SWAT. 4 stars: the Space Army. They go after bots too, and leave everyone else alone. A small ship that hits you first is FAIR GAME: popping it is no crime until ' + GS.POLICE.self + ' seconds after its last hit. Turn them off with POLICE in Settings.',
        'Getting away from the police: they see about one screen, like any bot. Fly out of sight of all of them and stay hidden until they lose you: ' + GS.POLICE.lose[0] + ' seconds with 1 star, ' + GS.POLICE.lose[4] + ' with 5. When they lose sight of you they guess which way you went: Space Police badly, Space SWAT better, the Space Army best. So turn once you are out of sight! Or take a WORMHOLE: police that see you go in may follow you through, and if none do, they have lost you at once. Then you lose a star every ' + GS.POLICE.fade + ' seconds, if you do no new crime. Pop them all and more come. If you get popped, all your stars are gone.',
        '5 stars put a BOUNTY on you: everyone sees you on the map, and the bots want to pop you for a lot of extra XP. Bots get bounties too. Look for the gold star on the map and go get it. Popping a ship with a bounty is never a crime, and with one on you only popping police is.',
        'GALAXY CHIPS buy looks: paint, hats, trails and pops, in COSMETICS on the menu. They only change how your ship looks. A round pays 1 chip for each level your ship had when it was popped (if it went up at least one level since you came back), and the same for the ship you end the round with. SAVE & QUIT pays when you come back and finish.',
        'The Campaign pays Galaxy Chips for what you do: the first win over a boss ' + GS.CHIPS.camp.boss + ' (then ' + GS.CHIPS.camp.again + '), a pirate base ' + GS.CHIPS.camp.base + ', a job ' + GS.CHIPS.camp.job + ', a derelict ' + GS.CHIPS.camp.wreck[1] + ' to ' + GS.CHIPS.camp.wreck[3] + ', and the full Explorer Log ' + GS.CHIPS.camp.won + '.',
        'First place is hard to keep. From level ' + GS.RACE.from + ' the ship in front, you or a bot, gets ' + Math.round((1 - GS.RACE.tax) * 100) + '% less XP, and more bots go after it. The best ' + GS.RACE.best + ' bots get ' + Math.round((GS.RACE.fast - 1) * 100) + '% more XP.',
        'The board shows every ship in the round. A popped one is dim and shows when it is back. With very many ships it turns its pages; Tab > SHIPS lists them all at once. For fewer, use CUSTOMIZE HUD ELEMENTS > BOARD (TOP 10 or TOP 5).',
        'Bot pilots see what fits on your screen, no further. Out of sight, they only know where you are when you shoot (or hit them).',
        'A new ship has a shield for ' + GS.ROUND.shield + ' seconds: the ring around it shows how long is left. You can mine and shoot rocks with it. It ends early if you hit another ship.',
        'New rocks never pop up in front of you: they grow back where you are not looking.',
      ],
      controls: ['{up+down+left+right}: fly. [[pad:Mouse|Right stick]]: aim. {fire}: shoot. {auto}: auto-fire. {boost}: boost (hold). {info}: ship info. {st1} to {st8}: stat points. {smart}: spend a point for me. {br1} {br2} {br3} {br4}: pick a ship. {stay}: keep yours.'],
      tips: ['Point at a stat to see what it does, what you have now and what the next point gives.', 'Bot pilots see only so far and take a moment to react. Get out of their sight to lose them.', 'Bots on Easy aim worse and think slower; on Hard they are sharp.'],
    },
    width: W, height: H, pixelated: true, hideHostTitle: true, subtitleBottom: '30%',
    icon: { rows: ['........', '..BBB..W', '.BLBBBWW', '.BBWBB..', '.BBBB...', '..BBB...', '........', '...Y....'], palette: { B: '#3aa8ff', L: '#a8e0ff', W: '#d4dae6', Y: '#ffd23a' } },
    achievements: [
      { id: 'first', name: 'Lift Off', desc: 'Finish a round.' },
      { id: 'pop', name: 'First Pop', desc: 'Pop a bot ship.' },
      { id: 'branch', name: 'Branching Out', desc: 'Pick a ship at level 20.' },
      { id: 'bloom', name: 'Full Bloom', desc: 'Fly a level 30 ship (or a level 40 one).' },
      { id: 'comet', name: 'Comet Catcher', desc: 'Pop a Comet Core.' },
      { id: 'top', name: 'Top of the Belt', desc: 'End a round first on the board.' },
      { id: 'max', name: 'Fully Grown', desc: 'Reach level 45.' },
      { id: 'all', name: 'Shipwright', desc: 'Fly all 29 ships.', goal: 29 },
      { id: 'boss', name: 'Crown Breaker', desc: 'Beat a boss in the Campaign.' },
      { id: 'wreck', name: 'Salvager', desc: 'Salvage a derelict in the Campaign.' },
      { id: 'chart', name: 'Star Charter', desc: 'Fill the Campaign Explorer Log.' },
      { id: 'ram', name: 'Head First', desc: 'Pop a ship by crashing into it.', secret: true },
    ],
    uses: ['up', 'down', 'left', 'right', 'pause'],
    pad: { 5: 'front', 7: 'fire', 4: 'auto', 6: 'smart', 10: 'boost', 0: 'br1', 1: 'br2', 2: 'br3', 3: 'br4', 8: 'secret2', 11: 'stay' }, padMenu: { 1: 'back' },
    actions: [
      { id: 'fire', label: 'Shoot (hold) / press a button', keys: ['Mouse0', null] },
      { id: 'front', label: 'Special move (each ship has its own; some you hold)', keys: ['Mouse2', null] },
      { id: 'auto', label: 'Auto-fire on / off', keys: ['KeyE', null] },
      { id: 'smart', label: 'Spend a stat point for me', keys: ['KeyQ', null] },
      { id: 'br1', label: 'Pick the 1st ship', keys: ['KeyZ', null] },
      { id: 'br2', label: 'Pick the 2nd ship', keys: ['KeyX', null] },
      { id: 'br3', label: 'Pick the 3rd ship', keys: ['KeyC', null] },
      { id: 'br4', label: 'Pick the 4th ship', keys: ['KeyV', null] },
      { id: 'stay', label: 'Keep your ship (when you can pick a new one)', keys: ['KeyB', null] },
      { id: 'st1', label: 'Stat point: Regen', keys: ['Digit1', null] },
      { id: 'st2', label: 'Stat point: Health', keys: ['Digit2', null] },
      { id: 'st3', label: 'Stat point: Ram', keys: ['Digit3', null] },
      { id: 'st4', label: 'Stat point: Shot speed', keys: ['Digit4', null] },
      { id: 'st5', label: 'Stat point: Power', keys: ['Digit5', null] },
      { id: 'st6', label: 'Stat point: Reload', keys: ['Digit6', null] },
      { id: 'st7', label: 'Stat point: Thrust', keys: ['Digit7', null] },
      { id: 'st8', label: 'Stat point: Capacity or your secret stat', keys: ['Digit8', null] },
      { id: 'secret2', label: 'Stat point: Mastery (a ship you kept)', keys: ['Digit9', null] },
      { id: 'boost', label: 'Boost (hold)', keys: ['ShiftLeft', 'ShiftRight'] },
      { id: 'dock', label: 'Campaign: dock at the station', keys: ['KeyF', null] },
      { id: 'map', label: 'Campaign: world map', keys: ['KeyM', null] },
      { id: 'info', label: 'Ship info and inventory', keys: ['Tab', null] },
      { id: 'back', label: 'Go back (menus)', keys: ['Backspace', 'Escape'] },
    ],

    create(ctx) {
      const inp = ctx.input, P = GS.makeProgress(ctx.save), low = () => ctx.quality === 'low', calm = () => !!ctx.reduceMotion;
      const opts = () => P.data().opts;
      let matchT = 10, mode = 'menu', over = null, btns = [], t = 0, R = null, res = null, cam = { x: 0, y: 0 }, shake = 0, seed = (Date.now() % 100000) + 1;
      let ik = 'mat', iid = 'stone', tab = 'station', itab = 'ship', C = null, cv = null, banner = null, fullT = -9, feed = [], parts = [], pops = [], pluses = [], plusT = 0, auto = false, noFire = false, ended = false, said = {}, sndT = 0, popBy = '';
      const buf = document.createElement('canvas'); buf.width = VW; buf.height = VH; const b = buf.getContext('2d'); b.imageSmoothingEnabled = false;
      // (K8-N) the mouse wheel zooms out a little: the world is drawn into a bigger picture (vw x vh) and shrunk to fit the screen
      let vw = VW, vh = VH;
      const zStep = () => Math.max(0, Math.min(GS.ZOOM.steps.length - 1, opts().zoom | 0));
      function fitView(z) { const w = 2 * Math.round(VW / z / 2), h = 2 * Math.round(VH / z / 2); if (w !== vw || h !== vh) { vw = w; vh = h; buf.width = vw; buf.height = vh; b.imageSmoothingEnabled = false; } }
      const zoomed = () => fitView(GS.ZOOM.steps[zStep()]);
      // the HUD has its own picture, so it can be drawn bigger or smaller and see-through (K7-V). HZ = screen pixels a HUD pixel.
      let tallDraw = false, tAim = null, OX = 0, OY = 0; // (K11-N) OX, OY: where a 320 x 180 menu box sits in a tall picture // (K11-M) tallDraw: this round is drawn tall; tAim: the touch aim stick's way {x, y}, while pushed
      let HO = P.hud(), HZ = 0, HW = VW, HH = VH, hcan = null, hb = null, bz = Z, PR = null, pcam = { x: 0, y: 0 };
      const top = document.createElement('canvas'); top.width = VW; top.height = VH; const tb = top.getContext('2d'); tb.imageSmoothingEnabled = false;
      function hudFresh() {
        HO = P.hud(); A.setSmall(menuSmall()); // (K8-P) TEXT SIZE (K11-B: it can be small on the HUD only, or on menus only)
        const hz = tallDraw ? Math.min(HO.z, 2) : HO.z; // (drawn tall the HUD is a size smaller, so it fits across)
        if (hz !== HZ || !hcan || hcan.width !== Math.round(W / hz) || hcan.height !== Math.round(H / hz)) { HZ = hz; HW = W / HZ; HH = H / HZ; hcan = document.createElement('canvas'); hcan.width = HW; hcan.height = HH; hb = hcan.getContext('2d'); hb.imageSmoothingEnabled = false; }
      }
      const hudSmall = () => HO.hText === 'small' || HO.hText === 'hud', menuSmall = () => HO.hText === 'small' || HO.hText === 'menus';
      hudFresh();
      /* ---------- (K9-L) HUD pieces: each can be moved, sized, made see-through and given its own box ---------- */
      // A piece you changed is drawn in its own picture (pk.can) and laid on the screen where you put it; the rest are drawn as always.
      const EL = GS.HUD.els.map((e) => e[0]), pk = {}; // pk[id] = { x, y, w, h: on the screen (px), k, b: its normal box (HUD px), on: drawn this frame, can }
      const eo = (id) => (!tallDraw && HO.el[id] && Object.keys(HO.el[id]).length ? HO.el[id] : null), // (K11-M: drawn tall, the pieces sit where they always do) // (K11-B) {} is a plain piece
         moved = (id) => !!(eo(id) && eo(id).x != null);
      let ed = null; // the CUSTOMIZE screen: { sel, bar: {x, y}, drag, dirty, back }
      const shown = (id, on) => on || !!(ed && ed.sel === id); // (a piece that is OFF still shows while you work on it)
      function piece(id, x, y, w, h) { // start drawing a piece with this normal box: gives the picture to draw it in
        x = Math.floor(x); y = Math.floor(y); w = Math.ceil(w); h = Math.ceil(h);
        const p = pk[id] || (pk[id] = {}), e = eo(id); Object.assign(p, GS.elPlace({ x, y, w, h }, HZ, W, H, e)); p.on = true; p.cus = !!e;
        if (!e) return hb;
        if (!p.can || p.can.width !== HW || p.can.height !== HH) { p.can = document.createElement('canvas'); p.can.width = HW; p.can.height = HH; p.g = p.can.getContext('2d'); p.g.imageSmoothingEnabled = false; }
        p.g.clearRect(0, 0, HW, HH); return p.g;
      }
      // a piece's box, in its own style; has: it has a box when its style is NORMAL
      function box(g, id, x, y, w, h, hot, has) {
        const e = eo(id) || {}, s = e.s || (has ? 'box' : 'bare'), col = hot ? '#ffd23a' : GS.HUD.elC[e.c || 0][1]; if (s === 'bare') return;
        x = Math.floor(x); y = Math.floor(y); w = Math.ceil(w); h = Math.ceil(h);
        if (s === 'line') { A.R(g, x, y, w, 1, col); A.R(g, x, y + h - 1, w, 1, col); A.R(g, x, y, 1, h, col); A.R(g, x + w - 1, y, 1, h, col); return; }
        A.R(g, x, y, w, h, col); A.R(g, x + 1, y + 1, w - 2, h - 2, s === 'solid' ? '#0a0e24' : 'rgba(8,10,28,0.9)');
      }
      // the mouse, in a piece's own HUD pixels (so its buttons work wherever it is)
      const inEl = (id, x, y) => { const p = id && pk[id]; return p && p.cus && bz === HZ ? { x: p.b.x + (x * bz - p.x) / p.k / HZ, y: p.b.y + (y * bz - p.y) / p.k / HZ } : { x, y }; };
      // a box in a piece's HUD pixels, where it really is on the HUD
      const outEl = (id, r) => { const p = id && pk[id]; return p && p.cus ? { x: (p.x + (r.x - p.b.x) * p.k * HZ) / HZ, y: (p.y + (r.y - p.b.y) * p.k * HZ) / HZ, w: r.w * p.k, h: r.h * p.k } : r; };
      function drawPieces(g) { for (const id of EL) { const p = pk[id]; if (!p || !p.on || !p.cus) continue; const e = eo(id); if (!e) continue;
        g.globalAlpha = HO.alpha * (1 - (e.a || 0) / 100); g.drawImage(p.can, p.b.x, p.b.y, p.b.w, p.b.h, Math.round(p.x), Math.round(p.y), Math.round(p.w), Math.round(p.h)); } g.globalAlpha = 1; }

      // sounds: tones and noise, made here
      const tone = (f, d, type, v, o) => { if (opts().sound) ctx.audio.tone(Object.assign({ freq: f, dur: d || 0.08, type: type || 'triangle', vol: v || 0.05 }, o)); };
      const hiss = (d, v, f) => { if (opts().sound) ctx.audio.noise({ dur: d, vol: v, filter: f }); };
      const music = () => { if (opts().music && mode === 'play' && !ended) ctx.audio.music.play(GS.TUNE); else ctx.audio.music.stop(); };
      const bump = (n) => { if (opts().shake && !calm()) shake = Math.max(shake, n); };

      /* ---------- buttons (in the 320 x 180 picture) ---------- */
      const btn = (o) => btns.push(o);
      const mx = () => inp.mouse.x / bz - OX, my = () => inp.mouse.y / bz - OY;
      // is the stats panel on? (the setting, and not when a ship picker would cover it on a big HUD)
      // (K8-I) the stats panel lists only the stats your ship can take (a stat it can't is hidden, and a secret stat shows only on its kind)
      const rows = () => (R ? GS.shownStats(R.you) : GS.STATS.map((_, i) => i));
      const SPH = () => 19 + rows().length * 9; // the stats panel's height
      const lit = (on) => on && (HO.blink === 'on' ? Math.floor(t * 2) % 2 === 0 : HO.blink === 'steady'); // (K8-I) the BLINK setting
      const PW = 132; // and its width (K7-Y: room for up to 17 points a stat; K8-M: 21, now a stat takes 16)
      // (K8-K) the panel's width for its look (NUMBERS is narrow), its left edge (STATS SIDE), and the map's width and left edge (the other corner)
      const pw = () => (HO.hStatLook === 'numbers' ? (R && GS.secretOf(R.you) === GS.SI.plating ? 108 : 92) : PW), SX = () => (HO.hSide === 'right' ? HW - pw() - 1 : 1);
      const MW = () => GS.HUD.mapW[HO.hMapSize], MX = () => (HO.hSide === 'right' ? 2 : HW - MW() - 2);
      const PKW = 126, rowH = (n) => (n > 4 ? 16 : 20); // (K10-P) PKW: how wide PICK A SHIP is (K11-A: room for SWARM MOTHER II). the height of a row in PICK A SHIP: lower with five, so the stats still fit under them
      const isStay = (c) => !!GS.CLS[c].stay, pickKey = (L, i) => (isStay(L[i]) ? STAYL : BRL[i]);
      function statsOn() {
        if (!R || HO.stats === 'off' || (HO.stats === 'points' && GS.freePts(R.you) <= 0)) return false;
        if (ed || moved('stats') || moved('picker')) return true; // (K9-L) you put them where they do not meet
        const ch = R.you.dead ? [] : GS.options(R.you); return !(ch.length && 16 + ch.length * rowH(ch.length) > HH - SPH() - 1);
      }
      // back from the HUD screen: to the round it was opened from (Pause > HUD), or to Settings
      function hudBack() { if (mode === 'play') { over = null; noFire = true; } else { over = 'set'; PR = null; } layout(); }
      function hudScreen() { // the HUD settings, with a live round behind them to show the HUD as it will look
        over = 'hud'; PR = GS.makeRound({ seed: 4242, diff: P.data().diff, len: 600, map: P.data().map }); uniShow(); zoomed(); pcam.x = PR.you.x - vw / 2; pcam.y = PR.you.y - vh / 2; layout();
      }
      /* ---------- (K11-B) the HUD screen: a narrow panel on one side, with tabs; the round behind it is the preview ---------- */
      let hudTab = 'look', hudSide = 'right', hudPeek = false;
      const HP = { w: 130, x: () => (hudSide === 'left' ? 2 : VW - 132), rows: 29, step: 12 };
      function hudButtons() {
        if (hudPeek) { btn({ x: 0, y: 0, w: VW, h: VH, label: '', peek: true, fn: () => { hudPeek = false; layout(); } }); return; }
        const set = (k, v) => { P.opt(k, v); hudFresh(); layout(); }, X = HP.x(), RW = HP.w - 6, cyc = (k, L) => set(k, L[(L.indexOf(HO[k]) + 1) % L.length]);
        let n = 0; const row = (label, fn, o) => btn(Object.assign({ x: X + 3, y: HP.rows + n++ * HP.step, w: RW, h: 11, label, fn }, o || {}));
        const pick = (k, hl) => { const q = GS.HUD.picks.find((p) => p[0] === k); row(q[1] + ': ' + q[3][q[2].indexOf(HO[k])], () => { cyc(k, q[2]); if (k === 'hLvlFx') fxShow = 0; }, { hl }); };
        const TB = [['look', 'LOOK'], ['pieces', 'PIECES'], ['tips', 'TIPS'], ['marks', 'MARKS']], tw0 = Math.floor((HP.w - 6) / TB.length);
        TB.forEach(([id, l], i) => btn({ x: X + 3 + i * tw0, y: 15, w: tw0 - 1, h: 11, label: l, tab: id === hudTab, fn: () => { hudTab = id; layout(); } }));
        if (hudTab === 'look') {
          const OR = GS.HUD.order; row('SIZE: ' + GS.HUD.sizes[HO.size].name, () => set('hudSize', OR[(OR.indexOf(HO.size) + 1) % OR.length]));
          const y = HP.rows + n++ * HP.step; // (K10-F) - and + go 1% at a time (hold them); a click in the middle jumps 0, 25, 50, 75
          btn({ x: X + 3, y, w: 14, h: 11, label: '-', rep: 'see-', see: true, off: HO.see <= 0, fn: () => seeSet(HO.see - 1) });
          btn({ x: X + 18, y, w: RW - 30, h: 11, label: 'SEE-THRU: ' + HO.see + '%', see: true, fn: () => { const v = GS.HUD.see.find((q) => q > HO.see); seeSet(v == null ? 0 : v); } });
          btn({ x: X + RW - 11, y, w: 14, h: 11, label: '+', rep: 'see+', see: true, off: HO.see >= GS.HUD.seeMax, fn: () => seeSet(HO.see + 1) });
          pick('hText'); pick('hSide', 'stats'); pick('hStatLook', 'stats'); pick('hXpAt', 'xp'); pick('hXpLook', 'xp'); pick('hMapSize', 'map'); pick('hLevels', 'board'); pick('hLvlFx');
          const BM = ['on', 'steady', 'off']; row('BLINK: ' + HO.blink.toUpperCase(), () => set('hBlink', BM[(BM.indexOf(HO.blink) + 1) % BM.length]), { hl: 'stats' });
        } else if (hudTab === 'pieces') {
          const SM = ['always', 'points', 'off'], SN = { always: 'ALWAYS', points: 'WHEN POINTS', off: 'OFF' };
          row('STATS: ' + SN[HO.stats], () => set('hStats', SM[(SM.indexOf(HO.stats) + 1) % SM.length]), { hl: 'stats' });
          const HL = { hBoard: 'board', hMap: 'map', hTimer: 'timer', hScore: 'xp' };
          GS.HUD.parts.forEach(([k, name]) => row(name + ': ' + (HO[k] ? 'ON' : 'OFF'), () => set(k, !HO[k]), { hl: HL[k] }));
          { const U = GS.UNI, i = U.picks.indexOf(HO.uni); row('UNI MARK: ' + U.names[i], () => { set('hUni', U.picks[(i + 1) % U.picks.length]); uniShow(); }, { hl: 'board' }); } // (K10-F)
          n++; row('CUSTOMIZE HUD ELEMENTS', () => edOpen(), { main: true }); // (K9-L)
        } else if (hudTab === 'tips') {
          const TM = ['full', 'short', 'off']; row('TIPS: ' + HO.tips.toUpperCase(), () => set('hTips', TM[(TM.indexOf(HO.tips) + 1) % TM.length]));
          pick('hTipSize'); pick('hTipWait'); pick('hTipBox');
        } else {
          row('CROSSHAIR', () => { over = 'aim'; aimPg = 'cross'; layout(); }); row('KILL MARK', () => { over = 'aim'; aimPg = 'kill'; layout(); });
          row('LEVEL MARK', () => { over = 'aim'; aimPg = 'level'; layout(); }); row('FULL STAT NEWS', () => { over = 'aim'; aimPg = 'full'; layout(); }, { hl: 'full' }); // (K10-P)
        }
        const by = VH - 15; // (K9-Y; K10-L: KILL MARK and LEVEL MARK are on the CROSSHAIR screen; K10-D: here, so you can change it in a round)
        btn({ x: X + 3, y: by, w: 42, h: 11, label: hudSure > 0 ? 'SURE?' : 'RESET ALL', fn: () => { if (!(hudSure > 0)) { hudSure = 3; layout(); return; } hudSure = 0; for (const k of ['hudEl', 'hudSize', 'hudSee', 'hudSeeP', 'hUni', 'hBoardN', 'hStats', 'hTips', 'hBlink', ...GS.HUD.parts.map((q) => q[0]), ...GS.HUD.picks.map((q) => q[0])]) P.opt(k, undefined); hudFresh(); layout(); } });
        btn({ x: X + 47, y: by, w: 28, h: 11, label: 'PEEK', fn: () => { hudPeek = true; layout(); } }); // (K11-B) hide the panel to see it all
        btn({ x: X + 77, y: by, w: 14, h: 11, label: hudSide === 'left' ? '>' : '<', fn: () => { hudSide = hudSide === 'left' ? 'right' : 'left'; layout(); } }); // the panel to the other side
        btn({ x: X + 93, y: by, w: HP.w - 96, h: 11, label: 'BACK', fn: hudBack });
      }
      let hudSure = 0; // (K11-B) RESET ALL asks first, for 3 seconds
      // (K10-F) two ships behind the HUD screen wear a universe mark, so you see what UNIVERSE MARK does
      function uniShow() { if (PR) PR.ships.slice(1, 5).forEach((s, i) => { s.from = 1 + (i >> 1); s.fromT = PR.t; }); }
      const at = () => (inp.mouse.inside ? btns.findIndex((q) => { if (q.off) return false; const m = inEl(q.el, mx(), my()); return m.x >= q.x && m.x <= q.x + q.w && m.y >= q.y && m.y <= q.y + q.h; }) : -1);
      function layout() {
        if (ed && over !== 'hudEdit') { edSave(); ed = null; } // (K9-L) left the CUSTOMIZE screen some other way (the Pause menu)
        btns = []; bz = mode === 'play' && !over && !cv ? HZ : Z;
        const tm = tallMenu(); OX = tm && over ? Math.round((VW - 320) / 2) : 0; OY = tm && over ? Math.max(0, Math.round((VH - 180) / 2)) : 0; // (K11-N: a box made for the wide screen, in the middle of the tall one)
        if (mode === 'play' && cv === 'info') { infoButtons(); return; } // (K8-J) the Tab screen, in a round or the Campaign
        if (mode === 'play' && C && cv) { campButtons(); return; }
        if (over === 'hud') { hudButtons(); return; } // (K11-B) a narrow panel with tabs, so the round behind it shows what you change
        if (over === 'hudEdit') { edButtons(); return; } // (K9-L)
        if (over === 'cont') { // (K9-M) a saved round: carry it on, or start a new one
          btn({ x: 110, y: 96, w: 100, h: 15, label: 'CONTINUE', main: true, fn: carryOn });
          btn({ x: 110, y: 114, w: 100, h: 13, label: 'NEW ROUND', fn: begin });
          btn({ x: 125, y: 130, w: 70, h: 13, label: 'BACK', fn: () => { over = null; layout(); } });
          return;
        }
        if (over === 'set') {
          const row = (k, label, y) => btn({ x: 86, y, w: 148, h: 13, // (K9-W) wide enough for AUTO-FIRE AT START: OFF
            label: label + ': ' + (opts()[k] ? 'ON' : 'OFF'), fn: () => { P.opt(k, !opts()[k]); if (k === 'music') music(); layout(); } });
          row('sound', 'SOUND', 40); row('music', 'MUSIC', 53); row('shake', 'SCREEN SHAKE', 66); row('auto', 'AUTO-FIRE AT START', 79);
          // (K8-G, K9-Y) what a popped ship keeps: none (start over), 25%, 50% or all of its XP (for a round you start after this)
          btn({ x: 86, y: 92, w: 148, h: 13, label: 'POPPED: ' + keepName(keepNow()), fn: () => { P.set('keepXp', (keepIx() + 1) % GS.ROUND.keeps.length); layout(); } });
          btn({ x: 86, y: 105, w: 148, h: 13, label: 'HUD...', fn: hudScreen });
          // (K9-X) how hard things shove each other apart: LIGHT, or CLASSIC as it was (it changes at once, also in a saved round)
          btn({ x: 86, y: 118, w: 148, h: 13, label: 'BUMPS: ' + GS.BUMP[bumpId()].name, fn: () => { const L = GS.BUMP.ids; P.opt('bump', L[(L.indexOf(bumpId()) + 1) % L.length]); layout(); } });
          btn({ x: 86, y: 131, w: 148, h: 13, label: 'POLICE: ' + (copsOn() ? 'ON' : 'OFF'), fn: () => { P.opt('police', !copsOn()); layout(); } }); // (K10-S) in a round (also a saved one)
          btn({ x: 125, y: 146, w: 70, h: 14, label: 'BACK', fn: () => { over = null; layout(); } });
          return;
        }
        if (over === 'shop') { shopButtons(); return; } // (K10-S)
        if (over === 'aim' && aimPg === 'full') { fullButtons(); return; } // (K10-P)
        if (over === 'aim' && aimPg !== 'cross') { markButtons(aimPg); return; } // (K10-L) KILL MARK and LEVEL MARK
        if (over === 'aim') { // (K9-Y) the crosshair: style (or OFF), colour, size, with a picture of it
          aimTabs();
          const X = GS.XHAIR, o = opts(), si = o.xh === 'off' ? -1 : Math.max(0, X.styles.findIndex((s) => s.id === o.xh)), x = xh();
          btn({ x: 86, y: 40, w: 148, h: 13, label: 'STYLE: ' + (si < 0 ? 'OFF' : X.styles[si].name), fn: () => { const n = si + 1; P.opt('xh', n >= X.styles.length ? 'off' : X.styles[n].id); layout(); } });
          btn({ x: 86, y: 53, w: 148, h: 13, label: 'COLOUR: ' + x.col[0], off: si < 0, fn: () => { P.opt('xhCol', (X.cols.indexOf(x.col) + 1) % X.cols.length); layout(); } });
          btn({ x: 86, y: 66, w: 148, h: 13, label: 'SIZE: ' + x.size[0], off: si < 0, fn: () => { P.opt('xhSize', (X.sizes.indexOf(x.size) + 1) % X.sizes.length); layout(); } });
          btn({ x: 125, y: 149, w: 70, h: 14, label: 'BACK', fn: () => { over = 'hud'; layout(); } });
          return;
        }
        if (mode === 'menu' && tm) { menuTall(); return; }
        if (mode === 'menu') {
          btn({ x: 120, y: 60, w: 80, h: 17, label: 'PLAY', main: true, fn: () => { if (saved()) { over = 'cont'; layout(); } else begin(); } }); // (K9-M)
          btn({ x: 100, y: 80, w: 120, h: 13, label: P.data().camp ? 'CAMPAIGN: CONTINUE' : 'CAMPAIGN: START', fn: startCamp });
          btn({ x: 100, y: 94, w: 120, h: 13, label: 'BOTS: ' + GS.DIFF[P.data().diff].name.toUpperCase(), fn: () => { const i = GS.DIFF_IDS.indexOf(P.data().diff); P.set('diff', GS.DIFF_IDS[(i + 1) % GS.DIFF_IDS.length]); layout(); } });
          { const pick = shipPick(), auto0 = !pick, n = GS.lobby(P.data().map, pick); // (K10-D) how many ships, and how many rocks
            btn({ x: 222, y: 94, w: 92, h: 13, label: 'SHIPS: ' + (auto0 ? 'AUTO ' : '') + n, fn: () => { const L = GS.LOBBY.picks; P.opt('ships', L[(L.indexOf(pick) + 1) % L.length]); layout(); } });
            btn({ x: 222, y: 122, w: 92, h: 13, label: 'ROCKS: ' + GS.ROCKAMT[rockPick()].name, fn: () => { const L = GS.ROCKAMT_IDS; P.opt('rocks', L[(L.indexOf(rockPick()) + 1) % L.length]); layout(); } }); }
          btn({ x: 100, y: 108, w: 120, h: 13, label: 'ROUND: ' + (inf() ? 'INFINITE' : Math.round(GS.ROUND.lens[P.data().len] / 60) + ' MIN'), fn: () => { P.set('len', ((P.data().len | 0) + 1) % (GS.ROUND.lens.length + 1)); layout(); } });
          if (inf()) btn({ x: 222, y: 108, w: 92, h: 13, label: 'MERGE: ' + (GS.MERGE.mins[mergeIx()] ? GS.MERGE.mins[mergeIx()] + ' MIN' : 'OFF'), fn: () => { P.opt('merge', GS.MERGE.mins[(mergeIx() + 1) % GS.MERGE.mins.length]); layout(); } }); // (K9-L)
          const mp = GS.MAPS[P.data().map] ? P.data().map : GS.MAP_DEF; // (K8-N) the size of the belt in a round
          btn({ x: 100, y: 122, w: 120, h: 13, label: 'MAP: ' + GS.MAPS[mp].name, fn: () => { P.set('map', GS.MAP_IDS[(GS.MAP_IDS.indexOf(mp) + 1) % GS.MAP_IDS.length]); layout(); } });
          btn({ x: 100, y: 136, w: 120, h: 13, label: 'SETTINGS', fn: () => { over = 'set'; layout(); } });
          btn({ x: 222, y: 136, w: 92, h: 13, label: 'COSMETICS', fn: openShop }); // (K10-S)
          return;
        }
        if (mode === 'play' && R && !R.over && !R.you.dead) {
          // the branch picker (top left) and the stat rows (bottom left) can be clicked
          const L = GS.options(R.you), rh = rowH(L.length); L.forEach((c, i) => btn({ x: 4, y: 14 + i * rh, w: PKW - 4, h: rh - 1, pick: c, key: i, el: 'picker', fn: () => { R.ctl.pick = c; } }));
          if (GS.canSpend(R.you) && statsOn()) rows().forEach((i, k) => btn({ x: SX() + 2, y: HH - SPH() + 11 + k * 9, w: pw() - 4, h: 9, stat: i, el: 'stats', rep: 'st' + i, fn: () => { R.ctl.spend = i; } })); // (K10-F) hold it to keep spending
        }
        // (K8-J) INFO, top left (when no ship is waiting to be picked there)
        if (mode === 'play' && R && !R.over && !R.you.dead && !GS.options(R.you).length) btn({ x: 2, y: 2, w: 62, h: 10, label: 'INFO [TAB]', hudBtn: true, el: 'info', fn: () => openCv('info') });
        // (K8-C) Campaign buttons on the HUD: the map, and DOCK when you are at the station
        if (mode === 'play' && C && R && !R.you.dead) {
          btn({ x: HW - 46, y: Math.ceil(39 / HZ) + 25, w: 44, h: 10, label: 'MAP [M]', hudBtn: true, el: 'board', fn: () => openCv('map') });
          if (C.dockable) btn({ x: Math.round(HW / 2) - 35, y: HH - 58, w: 70, h: 12, label: C.at && C.at.kind === 'gate' ? 'JUMP [F]' : 'DOCK [F]', hudBtn: true, main: true, el: 'dock', fn: () => openCv('dock') });
        }
      }
      /* (K11-N) a phone held upright: the menu in one column, as wide as the screen, so it fills it and is bigger */
      const tallMenu = () => tallDraw && mode === 'menu' && (!over || over === 'set' || over === 'cont');
      function menuTop() { return Math.max(0, Math.round((VH - 330) / 2)); } // (the menu is 330 tall; it sits in the middle)
      function menuTall() {
        const T0 = menuTop(), x = 14, w = VW - 28, h = 16, st = 19; let y = T0 + 104;
        const row = (label, fn) => { btn({ x, y, w, h, label, fn }); y += st; };
        btn({ x: 40, y, w: VW - 80, h: 22, label: 'PLAY', main: true, fn: () => { if (saved()) { over = 'cont'; layout(); } else begin(); } }); y += 30;
        row(P.data().camp ? 'CAMPAIGN: CONTINUE' : 'CAMPAIGN: START', startCamp);
        row('BOTS: ' + GS.DIFF[P.data().diff].name.toUpperCase(), () => { const i = GS.DIFF_IDS.indexOf(P.data().diff); P.set('diff', GS.DIFF_IDS[(i + 1) % GS.DIFF_IDS.length]); layout(); });
        const pick = shipPick(), n = GS.lobby(P.data().map, pick);
        row('SHIPS: ' + (!pick ? 'AUTO ' : '') + n, () => { const L = GS.LOBBY.picks; P.opt('ships', L[(L.indexOf(pick) + 1) % L.length]); layout(); });
        row('ROUND: ' + (inf() ? 'INFINITE' : Math.round(GS.ROUND.lens[P.data().len] / 60) + ' MIN'), () => { P.set('len', ((P.data().len | 0) + 1) % (GS.ROUND.lens.length + 1)); layout(); });
        if (inf()) row('MERGE: ' + (GS.MERGE.mins[mergeIx()] ? GS.MERGE.mins[mergeIx()] + ' MIN' : 'OFF'), () => { P.opt('merge', GS.MERGE.mins[(mergeIx() + 1) % GS.MERGE.mins.length]); layout(); });
        const mp = GS.MAPS[P.data().map] ? P.data().map : GS.MAP_DEF;
        row('MAP: ' + GS.MAPS[mp].name, () => { P.set('map', GS.MAP_IDS[(GS.MAP_IDS.indexOf(mp) + 1) % GS.MAP_IDS.length]); layout(); });
        row('ROCKS: ' + GS.ROCKAMT[rockPick()].name, () => { const L = GS.ROCKAMT_IDS; P.opt('rocks', L[(L.indexOf(rockPick()) + 1) % L.length]); layout(); });
        btn({ x, y, w: (w - 4) / 2, h, label: 'SETTINGS', fn: () => { over = 'set'; layout(); } });
        btn({ x: x + (w + 4) / 2, y, w: (w - 4) / 2, h, label: 'COSMETICS', fn: openShop });
      }
      // (K10-F) hold a button that repeats (rep: its name): after a short wait it goes again and again until you let go
      const REP = { wait: 0.35, every: 0.04 }; let rep = null, seeDirty = false;
      function holdStep(dt) {
        if (!inp.isDown('fire')) { rep = null; if (seeDirty) { seeDirty = false; P.opt('hudSeeP', HO.see); } return; }
        if (!rep) return;
        if (rep.i != null && GS.statCost(R.you, rep.i) !== rep.cost) return; // (K10-P, K10-S) it just got full, or dearer: going on takes a new click
        const o = at(); if (o < 0 || btns[o].rep !== rep.k) { rep.t = Math.max(rep.t, REP.every); return; } // (slid off it: it waits)
        rep.t -= dt; if (rep.t <= 0) { rep.t = Math.max(0, rep.t + REP.every); btns[o].fn(); }
      }
      // SEE-THROUGH of the whole HUD, 1% at a time (kept in the save once you let go)
      function seeSet(v) { HO.see = cl(v, 0, GS.HUD.seeMax); HO.alpha = 1 - HO.see / 100; seeDirty = true; layout(); }
      function press() { const o = at(); if (o >= 0 && inp.wasPressed('fire') && btns[o].rep) rep = { k: btns[o].rep, t: REP.wait, i: btns[o].stat, cost: btns[o].stat != null ? GS.statCost(R.you, btns[o].stat) : 0 }; if (o >= 0 && inp.wasPressed('fire')) { tone(660, 0.05, 'square', 0.04); btns[o].fn(); return true; } return false; }

      // (K8-B) ROUND past the last length is Infinite
      function inf() { return P.data().len === GS.ROUND.lens.length; }
      // (K9-M) a Classic round in the save, to carry on (made safe; null if there is none)
      function saved() { return GS.roundClean(P.data().match); }
      function saveMatch() { if (R && !C && !R.camp && !ended && !R.over && mode === 'play') P.set('match', GS.roundSave(R)); }
      function carryOn() {
        seed++; const r = GS.roundLoad(P.data().match, { seed, race: true, holes: true, merge: GS.MERGE.mins[mergeIx()] }); if (!r) { P.set('match', null); begin(); return; }
        R = r; go();
        ctx.say('Round carried on: same pilots, levels and time. The rocks are new and everyone starts from a new spot.');
      }
      // (K9-Y) POPPED: the share of XP a popped ship keeps (an old save's START OVER stays START OVER)
      const keepIx = () => { const d = P.data(), i = d.keepXp; return Number.isInteger(i) && i >= 0 && i < GS.ROUND.keeps.length ? i : d.fresh ? 0 : GS.ROUND.keepDef; };
      // (K10-D) SHIPS (0 = AUTO, by map size) and ROCKS
      const shipPick = () => (GS.LOBBY.picks.includes(opts().ships) ? opts().ships : 0), rockPick = () => (GS.ROCKAMT_IDS.includes(opts().rocks) ? opts().rocks : 'normal');
      const copsOn = () => opts().police !== false; // (K10-S) POLICE in Settings
      const bumpId = () => (GS.BUMP.ids.includes(opts().bump) ? opts().bump : GS.BUMP.def); // (K9-X)
      // (K9-L) MERGE: minutes between two universes merging in an Infinite round (0 = off)
      const mergeIx = () => { const i = GS.MERGE.mins.indexOf(opts().merge); return i < 0 ? GS.MERGE.mins.indexOf(GS.MERGE.def) : i; };
      const keepNow = () => GS.ROUND.keeps[keepIx()];
      const keepName = (k) => (k > 0 ? 'KEEP ' + Math.round(k * 100) + '%' : 'START OVER');
      // (K9-Y) the crosshair: its style (or 'off'), colour and size, from the options
      const xh = () => { const o = opts(), X = GS.XHAIR, st = o.xh === 'off' ? null : X.styles.find((s) => s.id === o.xh) || X.styles[0];
        const c = X.cols[Number.isInteger(o.xhCol) && o.xhCol >= 0 && o.xhCol < X.cols.length ? o.xhCol : 0], z = X.sizes[Number.isInteger(o.xhSize) && o.xhSize >= 0 && o.xhSize < X.sizes.length ? o.xhSize : 1];
        return { st, col: c, size: z }; };
      function drawXhair(g, x, y, X) {
        if (!X.st) return;
        const p = X.size[1], n = X.st.rows.length, x0 = Math.round(x - (n * p) / 2), y0 = Math.round(y - (n * p) / 2);
        g.fillStyle = 'rgba(0,0,0,0.75)';
        X.st.rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') g.fillRect(x0 + i * p - 1, y0 + j * p - 1, p + 2, p + 2); });
        g.fillStyle = X.col[1];
        X.st.rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') g.fillRect(x0 + i * p, y0 + j * p, p, p); });
      }
      /* ---------- (K10-F, K10-L) marks: what pops up on the crosshair when you pop a ship (kill) or level up (level) ---------- */
      const MK = { kill: { t: 99, i: null }, level: { t: 99, i: null } }, markT = (M) => GS.MARK.times[M.time];
      let aimPg = 'cross'; // the page of the CROSSHAIR screen: cross, kill or level
      const SAMPLE = { kill: { ship: true, xp: 675, name: 'VEGA-7', n: 3 }, level: { lvl: 20, pts: 2 } };
      function markSnd(id) {
        if (id === 'ding') { tone(1175, 0.07, 'triangle', 0.06); tone(1568, 0.14, 'triangle', 0.05, { delay: 0.05 }); }
        else if (id === 'thud') { tone(130, 0.14, 'square', 0.06, { slide: 60 }); hiss(0.08, 0.06, 500); }
        else if (id === 'zap') tone(1200, 0.14, 'sawtooth', 0.04, { slide: 240 });
        else if (id === 'coin') { tone(988, 0.06, 'square', 0.04); tone(1319, 0.18, 'square', 0.04, { delay: 0.06 }); }
      }
      function hitMark(w, i, quiet) { const M = GS.markOpts(opts(), w); if (!M.on) return; MK[w].t = 0; MK[w].i = i; if (!quiet) markSnd(M.snd); }
      function markText(w, M, i) {
        if (w === 'kill') return M.text === 'xp' ? (i.xp ? '+' + i.xp : '') : M.text === 'name' ? String(i.name || '').toUpperCase() : M.text === 'count' && i.ship ? i.n + (i.n === 1 ? ' KILL' : ' KILLS') : '';
        return M.text === 'lvl' ? 'LEVEL ' + i.lvl : M.text === 'pts' && i.pts ? '+' + i.pts + (i.pts === 1 ? ' POINT' : ' POINTS') : '';
      }
      // the blocks a mark is made of, round 0, 0 (px on the screen). p: the size of a block, half: half the crosshair, more: pushed this much further out
      function markShape(M, p, half, more) {
        const out = [], g = M.gap + more, put = (x, y, w, h) => out.push([Math.round(x - w / 2), Math.round(y - h / 2), w, h]), S4 = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
        if (M.pic) {
          const q = M.pic, w = q[0].length * p, h = q.length * p, e = half - 2 + g, cx = M.place === 'left' ? -e - w / 2 : M.place === 'right' ? e + w / 2 : 0, cy = M.place === 'up' ? -e - h / 2 : M.place === 'down' ? e + h / 2 : 0, x0 = Math.round(cx - w / 2), y0 = Math.round(cy - h / 2);
          q.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') out.push([x0 + i * p, y0 + j * p, p, p]); });
        } else if (M.id === 'x') { for (const [sx, sy] of S4) for (let i = 0; i < 5; i++) put(sx * (6 + g + i * p), sy * (6 + g + i * p), p * 2, p * 2); }
        else if (M.id === 'slim') { for (const [sx, sy] of S4) for (let i = 0; i < 6; i++) put(sx * (5 + g + i * p), sy * (5 + g + i * p), p, p); }
        else if (M.id === 'corners') { const c = 7 + g + p * 2; for (const [sx, sy] of S4) { put(sx * (c - p), sy * c, p * 3, p); put(sx * c, sy * (c - p), p, p * 3); } }
        else if (M.id === 'ring') { const r = half + g, n = Math.max(12, Math.round(r * 6.28 / (p * 1.2))); for (let i = 0; i < n; i++) put(Math.cos(i / n * PI * 2) * r, Math.sin(i / n * PI * 2) * r, p, p); }
        else if (M.id === 'burst') { for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { const r = half + g + j * p * 1.3; put(Math.cos(i * PI / 4) * r, Math.sin(i * PI / 4) * r, p, p); } }
        else if (M.id === 'chev') { for (const s of [-1, 1]) for (let j = 0; j < 2; j++) for (let i = -2; i <= 2; i++) put(s * (half + g + p * 2.5) + i * p, (j * 4 - 2 + Math.abs(i)) * p, p, p * 2); }
        return out;
      }
      function drawMark(g, x, y, w, X) {
        const m = MK[w]; if (m.t > 2.5 || !m.i) return;
        const M = GS.markOpts(opts(), w), T = markT(M); if (!M.on || m.t >= T) return;
        if (M.move === 'blink' && !calm() && m.t < T * 0.5 && Math.floor(m.t * 12) % 2) return;
        const size = (q) => GS.MARK.sizes[q.size][1], half = X.st ? X.st.rows.length * X.size[1] / 2 : 9, k = m.t / T;
        const p = M.move === 'pop' && !calm() ? Math.round(size(M) * (1 + 0.5 * Math.max(0, 1 - m.t / 0.12))) : size(M), dy = M.move === 'rise' && !calm() ? Math.round(9 * Math.max(0, 1 - m.t / 0.2)) : 0;
        // the other mark may be up at the same moment (a pop often gives a level): they keep out of each other's way
        let more = 0; const o = w === 'kill' ? 'level' : 'kill', N = GS.markOpts(opts(), o);
        if (N.on && MK[o].i && MK[o].t < markT(N)) {
          const wide = (q) => !q.pic && (q.id === 'ring' || q.id === 'burst'), np = size(N);
          if (M.pic && wide(N)) more = Math.max(0, N.gap + (N.id === 'burst' ? 4 * np : np) + 4 - M.gap);
          else if (w === 'level' && !!M.pic === !!N.pic && (!M.pic || (M.place === N.place && M.place !== 'on'))) more = M.pic ? N.gap + N.pic.length * np + (N.text === 'off' ? 4 : 22) : N.gap + 6 * np;
        }
        const L = markShape(M, p, half, more); x = Math.round(x); y = Math.round(y) + dy;
        g.globalAlpha = k < 0.6 ? 1 : (1 - k) / 0.4;
        const ol = p < 3 ? 1 : 2; g.fillStyle = '#06070f'; for (const [a, b2, w2, h2] of L) g.fillRect(x + a - ol, y + b2 - ol, w2 + ol * 2, h2 + ol * 2);
        g.fillStyle = M.css; for (const [a, b2, w2, h2] of L) g.fillRect(x + a, y + b2, w2, h2);
        const s = markText(w, M, m.i);
        if (s) { const x0 = Math.min(...L.map((q) => q[0])), x1 = Math.max(...L.map((q) => q[0] + q[2])), y0 = Math.min(...L.map((q) => q[1])), y1 = Math.max(...L.map((q) => q[1] + q[3])), under = M.pic && M.place !== 'on' ? M.place !== 'up' : w === 'level';
          A.text(g, s, x + (x0 + x1) / 2, y + (under ? y1 + 5 : y0 - 19), M.css, { a: 'c', s: 2 }); }
        g.globalAlpha = 1;
      }
      const drawMarks = (g, x, y, X) => { drawMark(g, x, y, 'kill', X); drawMark(g, x, y, 'level', X); };
      // the CROSSHAIR screen's three pages, and the two pages of marks
      function aimTabs() { let x = 36; for (const [id, l, w] of [['cross', 'CROSSHAIR', 59], ['kill', 'KILL MARK', 59], ['level', 'LEVEL MARK', 65], ['full', 'FULL STAT', 56]]) { btn({ x, y: 26, w, h: 11, label: l, tab: id === aimPg, fn: () => { aimPg = id; if (MK[id]) hitMark(id, SAMPLE[id], true); layout(); } }); x += w + 3; } }
      // (K10-P) the FULL STAT page: what it says, its size (the same one as on CUSTOMIZE HUD ELEMENTS), colour, time, when and sound
      function fullButtons() {
        aimTabs();
        const K = GS.FULL, O = GS.fullOpts(opts()), e = HO.el.full || {}, sz = Math.round((e.k || 1) * 100), no = !O.on; let i = 0;
        const set = (o) => { P.opt(K.save, Object.assign({}, opts()[K.save] || {}, o)); layout(); }, turn = (L, v, d) => L[(L.findIndex((z) => z[0] === v) + d + L.length) % L.length][0], name = (L, v) => L.find((q) => q[0] === v)[1];
        const el = (o) => { HO.el = GS.hudOpts({ hudEl: Object.assign({}, HO.el, { full: Object.assign({}, e, o) }) }).el; P.opt('hudEl', HO.el); layout(); };
        const row = (label, go, off, rp) => { const y = 41 + 12 * i++; btn({ x: 36, y, w: 12, h: 11, label: rp ? '-' : '<', off, rep: rp && rp + '-', fn: () => go(-1) }); btn({ x: 49, y, w: 122, h: 11, label, off, fn: () => go(1) }); btn({ x: 172, y, w: 12, h: 11, label: rp ? '+' : '>', off, rep: rp && rp + '+', fn: () => go(1) }); };
        row('WORDS: ' + name(K.looks, O.look), (d) => set({ look: turn(K.looks, O.look, d) }));
        row('SIZE: ' + sz + '%', (d) => el({ k: cl(sz + d, GS.HUD.elK[0] * 100, GS.HUD.elK[1] * 100) / 100 }), no, 'fk');
        row('SEE-THRU: ' + (e.a || 0) + '%', (d) => el({ a: cl((e.a || 0) + d, 0, GS.HUD.elA[1]) }), no, 'fa');
        row('COLOUR: ' + GS.MARK.cols[O.col || 1][0], (d) => { const n = GS.MARK.cols.length - 1; set({ col: 1 + ((O.col || 1) - 1 + d + n) % n }); }, no);
        row('BOX: ' + GS.HUD.elSN[GS.HUD.elS.indexOf(e.s || 'normal')], (d) => { const L = GS.HUD.elS; el({ s: L[(L.indexOf(e.s || 'normal') + d + L.length) % L.length] }); }, no);
        row('TIME: ' + K.times[O.time] + ' SEC', (d) => set({ time: (O.time + d + K.times.length) % K.times.length }), no);
        row('WHEN: ' + name(K.whens, O.when), (d) => set({ when: turn(K.whens, O.when, d) }), no);
        row('SOUND: ' + name(GS.MARK.snds, O.snd), (d) => { const v = turn(GS.MARK.snds, O.snd, d); set({ snd: v }); markSnd(v); }, no);
        btn({ x: 190, y: 125, w: 94, h: 11, label: 'MOVE IT...', off: no, fn: () => { edOpen(); ed.sel = 'full'; layout(); } });
        btn({ x: 190, y: 137, w: 94, h: 11, label: 'RESET', fn: () => { const n = Object.assign({}, HO.el); delete n.full; HO.el = n; P.opt('hudEl', n); P.opt(K.save, undefined); layout(); } });
        btn({ x: 190, y: 149, w: 94, h: 11, label: 'BACK', fn: () => { over = 'hud'; layout(); } });
      }
      function markButtons(w) {
        aimTabs();
        const K = GS.MARK, D = K[w], M = GS.markOpts(opts(), w);
        const set = (o, loud) => { P.opt(D.save[1], Object.assign({}, opts()[D.save[1]] || {}, o)); hitMark(w, SAMPLE[w], !loud); layout(); };
        let i = 0;
        // a row: < and > go back and on, and so does a click in the middle (on)
        const row = (label, go, off, rp) => { const y = 41 + 12 * i++; btn({ x: 36, y, w: 12, h: 11, label: rp ? '-' : '<', off, rep: rp && rp + '-', fn: () => go(-1) }); btn({ x: 49, y, w: 122, h: 11, label, off, fn: () => go(1) }); btn({ x: 172, y, w: 12, h: 11, label: rp ? '+' : '>', off, rep: rp && rp + '+', fn: () => go(1) }); };
        const turn = (L, v, d) => { const q = L.findIndex((z) => z[0] === v); return L[(q + d + L.length) % L.length][0]; }, name = (L, v) => L.find((q) => q[0] === v)[1], no = !M.on;
        const list = (label, key, L, off, loud) => row(label + ': ' + name(L, M[key]), (d) => set({ [key]: turn(L, M[key], d) }, loud), no || off), num = (label, key, L) => row(label + ': ' + L[M[key]][0], (d) => set({ [key]: (M[key] + d + L.length) % L.length }), no);
        row('STYLE: ' + M.name, (d) => { P.opt(D.save[0], turn(D.styles, M.id, d)); hitMark(w, SAMPLE[w], true); layout(); });
        num('COLOUR', 'col', K.cols); num('SIZE', 'size', K.sizes);
        row('DISTANCE: ' + M.gap, (d) => set({ gap: cl(M.gap + d, 0, K.gapMax) }), no, 'gap');
        row('TIME: ' + K.times[M.time] + ' SEC', (d) => set({ time: (M.time + d + K.times.length) % K.times.length }), no);
        list('PLACE', 'place', K.places, !M.pic); list('MOVE', 'move', K.moves); list('TEXT', 'text', D.texts); list('WHEN', 'when', D.whens); list('SOUND', 'snd', K.snds, false, true);
        btn({ x: 190, y: 125, w: 94, h: 11, label: 'SHOW AGAIN', off: no, fn: () => hitMark(w, SAMPLE[w]) });
        btn({ x: 190, y: 137, w: 94, h: 11, label: 'RESET', fn: () => { P.opt(D.save[0], undefined); P.opt(D.save[1], undefined); hitMark(w, SAMPLE[w], true); layout(); } });
        btn({ x: 190, y: 149, w: 94, h: 11, label: 'BACK', fn: () => { over = 'hud'; layout(); } });
      }
      let ptr = '';
      function pointer(css) { // what the mouse pointer looks like over the game: '' = the normal one, 'none' = hidden (the crosshair is drawn instead), or the crosshair itself
        const c = ctx.canvas; if (!c || css === ptr) return; ptr = css;
        if (css) c.style.setProperty('cursor', css, 'important'); else c.style.removeProperty('cursor');
      }
      // (K10-D) the crosshair as the mouse pointer. The computer moves its pointer by itself, so it never waits for the game to draw.
      // null when it can't be: a controller is aiming, it is too big for a pointer (over 128 px), or it is at the window's edge
      // (there a browser shows the normal pointer instead of a big one). Then it is drawn in the game, as before.
      let curKey = '', curCss = null, curHalf = 0, curBox = null, boxT = -9;
      function mouseCur(X) {
        if (KP.PAD && KP.PAD.state && KP.PAD.state.used) return null;
        if (t - boxT > 0.5 || !curBox) { boxT = t; curBox = ctx.canvas.getBoundingClientRect(); }
        const k = curBox.width / W, dpr = window.devicePixelRatio || 1, key = [X.st.id, X.col[1], X.size[1], k, dpr].join();
        if (!(k > 0)) return null;
        if (key !== curKey) {
          curKey = key; curCss = null;
          const n = X.st.rows.length * X.size[1] + 4, css = Math.ceil(n * k), px = Math.round(css * dpr); curHalf = css / 2;
          if (px <= 128) {
            const c = document.createElement('canvas'); c.width = c.height = px; const q = c.getContext('2d'); q.scale(px / n, px / n); drawXhair(q, n / 2, n / 2, X);
            const h = Math.floor(css / 2), u = 'url("' + c.toDataURL() + '")', v = 'image-set(' + u + ' ' + dpr + 'x) ' + h + ' ' + h + ', crosshair';
            curCss = window.CSS && CSS.supports && CSS.supports('cursor', v) ? v : dpr === 1 ? u + ' ' + h + ' ' + h + ', crosshair' : null;
          }
        }
        if (!curCss) return null;
        const x = curBox.left + inp.mouse.x * k, y = curBox.top + inp.mouse.y * k, m = curHalf + 2;
        return x > m && y > m && x < window.innerWidth - m && y < window.innerHeight - m ? curCss : null;
      }
      // (K10-D) your ship points at the mouse as it is now, not as it was at the last step
      function liveAim() { const m = { x: cl(inp.mouse.x, 0, W), y: cl(inp.mouse.y, 0, H), inside: inp.mouse.inside }, Y = R && R.you; if (tAim && Y && !Y.dead && !Y.ai && mode === 'play') { Y.a = Math.atan2(tAim.y, tAim.x); return; } /* (K11-M: the aim stick) */ if (mode !== 'play' || over || cv || ended || !Y || Y.dead || Y.ai || !m.inside) return; Y.a = Math.atan2(cam.y + m.y * vh / H - Y.y, cam.x + m.x * vw / W - Y.x); }
      function begin() {
        seed++; const d = P.data(); P.set('match', null);
        R = GS.makeRound({ seed, diff: d.diff, len: GS.ROUND.lens[d.len] || GS.ROUND.lens[GS.ROUND.def], inf: inf(), outer: true, /* (K10-L) */ deep: true, /* (K10-V) */ race: true, /* (K10-Z) */ holes: true, /* (K11-A) */ merge: GS.MERGE.mins[mergeIx()], keep: keepNow(), map: GS.MAPS[d.map] ? d.map : GS.MAP_DEF, bots: GS.lobby(GS.MAPS[d.map] ? d.map : GS.MAP_DEF, shipPick()) - 1, rocks: rockPick() });
        go();
        if (!said.go) { said.go = true; ctx.say('Shoot rocks to grow. Every other ship is a bot pilot.'); }
        if (R.inf && !said.inf) { said.inf = true; ctx.say('Infinite round: no timer. Choose LEAVE in the Pause menu when you are done.'); }
      }
      function go() {
        C = null; cv = null; banner = null; feed = []; hudFresh(); mode = 'play'; over = null; res = null; ended = false; parts = []; pops = []; fx = []; mergeFx = 0; auto = !!opts().auto; noFire = true; popBy = ''; matchT = 10;
        freed = areaOf(R.you.lvl); fullN = null; fullSaid = {}; couldGo = false; edgeT = -9; for (const k in MK) MK[k].t = 99;
        zoomed(); cam.x = R.you.x - vw / 2; cam.y = R.you.y - vh / 2; layout(); music();
      }
      let freed = 0, edgeT = -9; // (K10-L) the area you have been told is open to you (K10-V: 1 or 2); when you last heard a border is not
      const areaOf = (lvl) => (!R.out ? 0 : lvl >= GS.DEEP.lvl && R.far > R.out ? 2 : lvl >= GS.OUT.lvl ? 1 : 0); // the one your level opens
      function toMenu() { saveCamp(); saveMatch(); ed = null; C = null; cv = null; mode = 'menu'; over = null; R = null; ended = false; ctx.audio.music.stop(); layout(); }
      /* ---------- (K8-C) the Campaign ---------- */
      function saveCamp() { if (C) P.set('camp', GS.campSave(C)); }
      function startCamp() {
        C = GS.campStart(P.data().camp, { rocks: rockPick() }); R = C.R; P.set('camp', GS.campSave(C));
        cv = null; banner = null; fullN = null; fullSaid = {}; couldGo = false; feed = []; hudFresh(); mode = 'play'; over = null; res = null; ended = false; parts = []; pops = []; fx = []; auto = !!opts().auto; noFire = true; popBy = '';
        zoomed(); cam.x = R.you.x - vw / 2; cam.y = R.you.y - vh / 2; layout(); music();
        if (!said.camp) { said.camp = true; ctx.say('Mine rocks, fill your hold, then fly back to Haven Station to sell. Pirates get tougher further out.'); }
      }
      function openCv(k) { if (k === 'dock') { const kd = GS.campDock(C); k = kd === 'post' ? 'post' : kd === 'gate' ? 'gate' : 'dock'; } over = null; cv = k; noFire = true; if (k === 'dock' || k === 'post') { tab = 'station'; saveCamp(); tone(523, 0.1, 'triangle', 0.04); tone(784, 0.14, 'triangle', 0.04, { delay: 0.08 }); } layout(); }
      // (K8-J) the Tab screen: its tabs (INVENTORY in the Campaign, THIS ROUND in a round) and CLOSE
      function infoButtons() {
        const T = C ? [['inv', 'INVENTORY', 26, 64], ['ship', 'SHIP INFO', 94, 64], ['all', 'ALL ITEMS', 162, 58]] : [['ship', 'SHIP INFO', 26, 64], ['round', 'THIS ROUND', 94, 70], ['ships', 'SHIPS', 168, 50]]; // (K10-S) SHIPS: everyone
        if (!T.some((q) => q[0] === itab)) itab = C ? 'inv' : 'ship';
        T.forEach(([k, l, x, w]) => btn({ x, y: 19, w, h: 11, label: l, tab: k === itab, fn: () => { itab = k; tone(700, 0.04, 'square', 0.03); layout(); } }));
        btn({ x: 224, y: 19, w: 70, h: 11, label: 'CLOSE [TAB]', fn: closeCv });
        // (K9-M) ALL ITEMS: a list of every item of one kind (left) and the one you pick (right). In INVENTORY, click an item to see it there.
        const show = (k, id) => { itab = 'all'; ik = k; iid = id; tone(760, 0.03, 'square', 0.025); layout(); };
        if (C && itab === 'all') {
          GS.ITEM_KINDS.forEach(([k, l], i) => btn({ x: [26, 88, 130, 186][i], y: 33, w: [60, 40, 54, 40][i], h: 11, label: l, tab: k === ik, fn: () => show(k, GS.itemIds(k)[0]) }));
          if (!GS.itemIds(ik).includes(iid)) iid = GS.itemIds(ik)[0];
          GS.itemIds(ik).forEach((id, i) => btn({ x: 26, y: 48 + i * 9, w: 110, h: 9, row: true, sel: id === iid, label: '', fn: () => show(ik, id) }));
        }
        if (C && itab === 'inv') for (const q of invRows()) btn(Object.assign({ row: true, label: '', fn: () => show(q.kind, q.id) }, q));
      }
      function invRows() { // (K9-M) where INVENTORY draws each item, so a click there opens it in ALL ITEMS
        const S = C.S, out = []; let y = 66;
        for (const m of GS.MAT_IDS) { if (!(S.cargo[m] | 0)) continue; if (y < 140) out.push({ x: 26, y, w: 130, h: 9, kind: 'mat', id: m }); y += 9; }
        GS.PART_IDS.filter((p) => S.parts[p]).slice(0, 5).forEach((p, i) => out.push({ x: 164, y: 46 + i * 8, w: 130, h: 8, kind: 'part', id: p }));
        const ships = [S.line].concat(S.owned); ships.slice(0, ships.length > 3 ? 2 : 3).forEach((id, i) => { if (GS.CAMP_SHIPS[id]) out.push({ x: 164, y: 100 + i * 8, w: 130, h: 8, kind: 'ship', id }); });
        GS.UP_IDS.forEach((id, i) => out.push({ x: 164, y: 138 + i * 8, w: 130, h: 8, kind: 'up', id }));
        return out;
      }
      function closeCv() { cv = null; noFire = true; saveCamp(); layout(); }
      function campButtons() {
        if (cv === 'map') { btn({ x: 222, y: 155, w: 70, h: 13, label: 'CLOSE [M]', fn: closeCv }); return; } // (K9-W) bottom right, clear of the log
        const S = C.S, ok = () => { tone(660, 0.08, 'square', 0.04); tone(990, 0.14, 'square', 0.04, { delay: 0.07 }); saveCamp(); }, no = () => tone(160, 0.1, 'square', 0.03);
        if (cv === 'post') { // (K8-F) an outpost: sell and launch
          btn({ x: 90, y: 120, w: 70, h: 13, label: 'SELL ALL', fn: () => { const cr = GS.campSell(C, null, GS.CAMP.post.price); if (cr) { tone(988, 0.08, 'square', 0.04); tone(1318, 0.12, 'square', 0.04, { delay: 0.07 }); } saveCamp(); layout(); }, off: GS.holdUsed(S) === 0 });
          btn({ x: 166, y: 120, w: 70, h: 13, label: 'LAUNCH', main: true, fn: closeCv }); return;
        }
        if (cv === 'gate') { // (K8-F) a jump gate: where to
          C.gates.forEach((g, i) => { const why = GS.jumpWhy(C, g.id); btn({ x: 210, y: 40 + i * 18, w: 46, h: 11, label: why === 'YOU ARE HERE' ? 'HERE' : 'JUMP', off: !!why, fn: () => { if (GS.campJump(C, g.id)) { cv = null; noFire = true; saveCamp(); } else no(); layout(); } }); });
          btn({ x: 125, y: 140, w: 70, h: 13, label: 'CLOSE', fn: closeCv }); return;
        }
        [['station', 'STATION', 26, 56], ['refine', 'REFINERY', 86, 62], ['hangar', 'HANGAR', 152, 52], ['jobs', 'JOBS', 208, 38]].forEach(([k, l, x, w]) => btn({ x, y: 18, w, h: 11, label: l, tab: k === tab, fn: () => { tab = k; tone(700, 0.04, 'square', 0.03); layout(); } }));
        btn({ x: 224, y: 146, w: 70, h: 13, label: 'LAUNCH', main: true, fn: closeCv });
        if (tab === 'jobs') { // (K8-E)
          if (S.job) {
            btn({ x: 26, y: 84, w: 60, h: 11, label: 'CLAIM', off: !GS.jobReady(S, S.job), fn: () => { if (GS.campClaim(C)) { P.chips(GS.CHIPS.camp.job); ok(); tone(1318, 0.2, 'square', 0.04, { delay: 0.15 }); } else no(); layout(); } });
            btn({ x: 92, y: 84, w: 50, h: 11, label: 'DROP', fn: () => { GS.campDrop(C); tone(330, 0.08, 'square', 0.03); saveCamp(); layout(); } });
          } else GS.jobOffers(S).forEach((j, i) => btn({ x: 252, y: 42 + i * 30, w: 42, h: 11, label: 'TAKE', fn: () => { if (GS.campTake(C, i)) ok(); else no(); layout(); } }));
          return;
        }
        if (tab === 'refine') {
          GS.PART_IDS.forEach((id, i) => {
            const y = 38 + i * 21, can = GS.canCraft(S, id);
            btn({ x: 222, y, w: 34, h: 11, label: 'MAKE', off: !can, fn: () => { if (GS.campCraft(C, id, 1)) ok(); else no(); layout(); } });
            btn({ x: 260, y, w: 34, h: 11, label: 'ALL', off: !can, fn: () => { if (GS.campCraft(C, id, 99)) ok(); else no(); layout(); } });
          });
          return;
        }
        if (tab === 'hangar') {
          ['line'].concat(GS.CAMP_SHIP_IDS).forEach((id, i) => {
            const y = 38 + i * 16;
            if (id !== 'line' && !S.owned.includes(id)) btn({ x: 252, y, w: 42, h: 11, label: 'BUILD', off: !GS.canBuild(S, id), fn: () => { if (GS.campBuild(C, id)) ok(); else no(); layout(); } });
            else { const why = GS.flyWhy(C, id); btn({ x: 252, y, w: 42, h: 11, label: why === 'FLYING' ? 'FLYING' : 'FLY', off: !!why, fn: () => { if (GS.campFly(C, id)) ok(); else no(); layout(); } }); }
          });
          return;
        }
        btn({ x: 26, y: 146, w: 70, h: 13, label: 'SELL ALL', fn: () => { const cr = GS.campSell(C); if (cr) { tone(988, 0.08, 'square', 0.04); tone(1318, 0.12, 'square', 0.04, { delay: 0.07 }); } saveCamp(); layout(); }, off: GS.holdUsed(S) === 0 });
        GS.UP_IDS.forEach((id, i) => { const c = GS.upCost(S, id); if (c) btn({ x: 252, y: 42 + i * 40, w: 42, h: 11, label: 'BUY', fn: () => { if (GS.campBuy(C, id)) ok(); else no(); layout(); } }); });
      }
      /* ---------- (K8-J) one look for every menu over the world: a dark backdrop, a title strip, section heads, colour chips, key hints ---------- */
      const DIM = '#a0a8d0'; // (K8-J) small print in menus: brighter than before, so it is easy to read
      const head = (x, y, w, title, col) => { A.R(tb, x + 1, y + 1, w - 2, 10, '#1c2446'); A.R(tb, x + 1, y + 11, w - 2, 1, col || '#ffd23a'); A.text(tb, title, x + w / 2, y + 2, col || '#ffd23a', { a: 'c' }); };
      const sub = (x, y, w, title, col) => { A.text(tb, title, x, y, col || '#9ad8ff'); A.R(tb, x, y + 9, w, 1, '#2a3a6a'); };
      const chip = (x, y, col) => { A.R(tb, x, y, 6, 6, A.OL); A.R(tb, x + 1, y + 1, 4, 4, col); };
      const pips = (x, y, n, of, col) => { for (let k = 0; k < of; k++) { A.R(tb, x + k * 5, y, 4, 5, A.OL); A.R(tb, x + k * 5 + 1, y + 1, 2, 3, k < n ? col : '#2a3050'); } };
      const hint = (s, y) => A.text(tb, s, 160, y, DIM, { a: 'c', sh: null });
      const wrapW = (str, n) => wrap(str, n);
      let shipPic = null;
      function bigShip(x, y, cls, size) { // a ship drawn 2x in a framed box
        if (!shipPic) { shipPic = document.createElement('canvas'); shipPic.width = shipPic.height = 32; }
        const sg = shipPic.getContext('2d'); sg.imageSmoothingEnabled = false; sg.clearRect(0, 0, 32, 32); A.ship(sg, 16, 16, -PI / 2, cls, wear.paint || 0, false);
        A.panel(tb, x, y, size, size, false); tb.drawImage(shipPic, x + size / 2 - 32, y + size / 2 - 32, 64, 64);
      }
      // (K8-J) the Tab screen: SHIP INFO (your ship, its description and numbers), INVENTORY (Campaign) or THIS ROUND (a round)
      function drawInfo() {
        tb.clearRect(0, 0, VW, VH); A.R(tb, 0, 0, VW, VH, 'rgba(4,4,12,0.72)');
        const o = at(), Y = R.you, Cl = GS.CLS[Y.cls];
        A.panel(tb, 20, 6, 280, 168); head(20, 6, 280, itab === 'ship' ? 'SHIP INFO' : itab === 'inv' ? 'INVENTORY' : itab === 'all' ? 'ALL ITEMS' : itab === 'ships' ? 'ALL SHIPS' : 'THIS ROUND');
        btns.forEach((q, i) => { if (q.row && (i === o || q.sel)) A.R(tb, q.x - 1, q.y - 1, q.w + 2, q.h, q.sel ? '#24305a' : 'rgba(255,255,255,0.12)'); }); // (K9-M) the item rows
        if (itab === 'ship') {
          bigShip(26, 34, Y.cls, 46);
          const L = Y.lvl, a = GS.xpFor(L), b2 = GS.xpFor(L + 1), f = Math.max(0, Math.min(1, (Y.xp - a) / (b2 - a))), free = GS.freePts(Y);
          A.text(tb, Cl.name.toUpperCase(), 78, 34, '#ffd23a');
          A.text(tb, 'LEVEL ' + L + (free ? '   ' + free + (free === 1 ? ' POINT' : ' POINTS') + ' TO SPEND' : ''), 78, 44, free ? '#7affa0' : '#ffffff', { sh: null });
          A.R(tb, 78, 53, 216, 5, A.OL); A.R(tb, 79, 54, 214, 3, '#2a3050'); A.R(tb, 79, 54, Math.round(214 * f), 3, '#ffd23a');
          A.text(tb, big(Math.floor(Y.xp - a)) + '/' + big(b2 - a) + ' XP', 294, 34, DIM, { a: 'r', sh: null });
          const d = HO.tips === 'off' ? [] : wrapW(HO.tips === 'full' ? GS.shipDesc(Y.cls).replace(SECRET, '') : Cl.about || '', 36).slice(0, 3);
          d.forEach((s, k) => A.text(tb, s, 78, 60 + k * 8, '#d8e0ff', { sh: null }));
          { const K = GS.altOf(Y.cls); if (K) wrapW(altKey() + ', ' + K.name + ': ' + GS.altAbout(Y) + (K.cd ? ' Rest: ' + Math.round(GS.altRest(Y) * 10) / 10 + ' s.' : ''), 44).slice(0, 2).forEach((s, k) => A.text(tb, s, 26, 85 + k * 8, '#ffd890', { sh: null })); } // (K10-T)
          const ks = GS.secretsOf(Y); A.text(tb, !ks.length ? 'NO SECRET STAT' : (ks.length > 1 ? 'SECRET STATS: ' : 'SECRET STAT: ') + ks.map((k) => GS.STATS[k].name.toUpperCase() + (ks.length > 1 ? ' (' : ' (KEY ') + GS.statKey(k, Y) + ')').join(', '), 26, 101, ks.length ? GS.STATS[ks[0]].col : '#5a6282', { sh: null });
          const rows = GS.shipSheet(Y, C ? C.S : null), half = Math.ceil(rows.length / 2);
          const rh = half > 7 ? 7 : 8; A.R(tb, 26, 108, 130, 1, '#2a3a6a'); A.R(tb, 164, 108, 130, 1, '#2a3a6a');
          rows.forEach(([l, v], i) => { const col = i < half ? 0 : 1, x = 26 + col * 138, y = 110 + (i - col * half) * rh; A.text(tb, l, x, y, DIM, { sh: null }); A.text(tb, v, x + 130, y, '#ffffff', { a: 'r', sh: null }); });
        } else if (itab === 'all') { // (K9-M)
          const S = C.S, cw = A.isSmall() ? 37 : 25;
          GS.itemIds(ik).forEach((id, i) => { const y = 48 + i * 9, I = GS.itemInfo(S, ik, id), n = GS.itemHave(S, ik, id);
            chip(27, y, I.col); A.text(tb, I.name, 36, y, n ? '#d8e0ff' : '#6a7292', { sh: null });
            A.text(tb, ik === 'ship' ? (n ? 'OK' : '') : '' + n, 135, y, n ? '#ffffff' : '#5a6282', { a: 'r', sh: null }); });
          A.R(tb, 140, 47, 1, 118, '#2a3a6a');
          const I = GS.itemInfo(S, ik, iid);
          if (I) {
            A.text(tb, I.name, 145, 48, I.col); let y = 58;
            for (const s of wrapW(I.have, cw)) { A.text(tb, s, 145, y, '#9ad8ff', { sh: null }); y += 8; }
            for (const [l, v, done] of I.rows) { y += 2; wrapW(l + ': ' + v, cw).forEach((s, k) => { if (y <= 164) A.text(tb, s, 145, y, done ? '#7affa0' : k ? '#ffffff' : '#ffffff', { sh: null }); y += 8; }); }
          }
        } else if (itab === 'inv') {
          const S = C.S, used = GS.holdUsed(S), cap = GS.holdCap(S);
          A.text(tb, 'CREDITS ' + big(S.cr), 26, 34, '#ffe890');
          sub(26, 46, 130, 'HOLD ' + used + '/' + cap);
          A.R(tb, 26, 58, 130, 4, A.OL); A.R(tb, 27, 59, Math.round(128 * used / cap), 2, used >= cap ? '#c83a3a' : '#2a7ab8');
          let y = 66, worth = 0;
          for (const m of GS.MAT_IDS) { const n = S.cargo[m] | 0; if (!n) continue; worth += n * GS.MATS[m].price; if (y < 140) { chip(26, y, GS.MATS[m].col); A.text(tb, GS.MATS[m].name.toUpperCase(), 35, y, '#d8e0ff', { sh: null }); A.text(tb, '' + n, 156, y, '#ffffff', { a: 'r', sh: null }); } y += 9; }
          if (!worth) A.text(tb, 'EMPTY', 26, 66, '#5a6282', { sh: null }); else A.text(tb, 'WORTH ' + worth + ' CR AT HAVEN', 26, 148, '#ffe890', { sh: null });
          sub(164, 34, 130, 'PARTS'); // (fixed spots, so a full inventory still fits)
          const pk = GS.PART_IDS.filter((p) => S.parts[p]); pk.slice(0, 5).forEach((p, i) => { chip(164, 46 + i * 8, GS.PARTS[p].col); A.text(tb, GS.PARTS[p].name.toUpperCase(), 173, 46 + i * 8, '#d8e0ff', { sh: null }); A.text(tb, '' + S.parts[p], 294, 46 + i * 8, '#ffffff', { a: 'r', sh: null }); });
          if (!pk.length) A.text(tb, 'NONE YET', 164, 46, '#5a6282', { sh: null });
          const ships = [S.line].concat(S.owned);
          sub(164, 88, 130, 'SHIPS ' + ships.length);
          ships.slice(0, ships.length > 3 ? 2 : 3).forEach((id, i) => A.text(tb, GS.CLS[id].name.toUpperCase(), 164, 100 + i * 8, R.you.cls === id ? '#ffd23a' : '#d8e0ff', { sh: null }));
          if (ships.length > 3) A.text(tb, '+' + (ships.length - 2) + ' MORE (HANGAR)', 164, 116, DIM, { sh: null });
          sub(164, 126, 130, 'UPGRADES');
          GS.UP_IDS.forEach((id, i) => { const U = GS.UPS[id]; A.text(tb, U.name.toUpperCase(), 164, 138 + i * 8, '#d8e0ff', { sh: null }); pips(294 - U.costs.length * 5, 139 + i * 8, S.up[id] | 0, U.costs.length, '#7affa0'); });
          A.text(tb, 'TROPHIES ' + S.bosses.length + '/' + GS.OUTER.length + '  JOBS DONE ' + S.jobsDone, 26, 156, DIM, { sh: null });
        } else if (itab === 'ships') { // (K10-S) every ship in the round, best first
          const Bd = GS.board(R), n = Bd.length, cols = n <= 20 ? 2 : n <= 63 ? 3 : 4, h = n <= 20 ? 12 : 6, per = Math.max(10, Math.ceil(n / cols)), w = Math.floor(268 / cols); if (n > 20) A.setSmall(true);
          Bd.forEach((s, i) => { const x = 26 + Math.floor(i / per) * w, y = 35 + (i % per) * h, rt = s.dead ? 'BACK ' + Math.max(1, Math.ceil(s.respawn)) : 'L' + s.lvl + (cols < 4 ? ' ' + big(s.xp) : ''); let nm = (i + 1) + ' ' + (s === Y ? 'YOU' : s.name.toUpperCase()); while (A.tw(nm) > w - 16 - A.tw(rt) && nm.length > 3) nm = nm.slice(0, -1);
            A.R(tb, x, y + 1, 3, 5, GS.cols(teamOf(s.id, s.team))[1]); A.text(tb, nm, x + 5, y, s === Y ? '#ffd23a' : s.dead ? '#6a7292' : '#d8e0ff', { sh: null }); A.text(tb, rt, x + w - 6, y, s.dead ? '#ff9aa8' : '#ffe890', { a: 'r', sh: null }); });
          A.setSmall(menuSmall()); hint(n + ' SHIPS. POPPED ONES COME BACK', 165);
        } else {
          const st = R.stats, rs = GS.result(R), rows = [['SCORE', big(rs.score)], ['PLACE', rs.rank + ' OF ' + rs.of], ['LEVEL', '' + Y.lvl], ['BEST LEVEL', '' + Math.max(st.bestLvl, Y.lvl)], ['TIME', fmt(R.t)],
            ['ROCKS POPPED', '' + st.rocks], ['COMET CORES', '' + st.comets], ['SHIPS POPPED', '' + st.popsBy], ['TIMES POPPED', '' + st.pops], ['IF POPPED', R.keep > 0 ? 'KEEP ' + Math.round(R.keep * 100) + '%' : 'START OVER']];
          sub(26, 34, 268, R.inf ? 'INFINITE ROUND' + (R.merge ? ', MERGE IN ' + fmt(Math.max(0, R.mergeT)) : '') : Math.round(R.len / 60) + ' MINUTE ROUND, ' + fmt(R.len - R.t) + ' LEFT');
          rows.forEach(([l, v], i) => { const col = i < 5 ? 0 : 1, x = 26 + col * 138, y = 48 + (i % 5) * 10; A.text(tb, l, x, y, DIM, { sh: null }); A.text(tb, v, x + 130, y, '#ffffff', { a: 'r', sh: null }); });
          sub(26, 104, 268, 'SHIPS FLOWN THIS ROUND');
          const fl = Object.keys(st.classes).concat('spark').filter((c, i, a2) => a2.indexOf(c) === i); fl.forEach((c, i) => A.text(tb, GS.CLS[c].name.toUpperCase(), 26 + (i % 3) * 92, 117 + Math.floor(i / 3) * 9, c === Y.cls ? '#ffd23a' : '#d8e0ff', { sh: null }));
          A.text(tb, 'NO HOLD IN A ROUND: THAT IS THE CAMPAIGN', 160, 150, '#5a6282', { a: 'c', sh: null });
        }
        if (itab === 'inv') hint('CLICK AN ITEM TO SEE WHAT IT IS FOR', 165); else if (itab === 'round') hint('THE WORLD WAITS WHILE THIS IS OPEN', 165);
        btns.forEach((q, i) => { if (q.row) return; A.panel(tb, q.x, q.y, q.w, q.h, i === o || q.tab); A.text(tb, q.label, q.x + q.w / 2, q.y + 2, q.tab ? '#ffd23a' : i === o ? '#ffffff' : '#c8d0f0', { a: 'c', fit: q.w - 3 }); });
      }
      function drawCv() { // the station and the map, in the top picture over the world (which waits)
        tb.clearRect(0, 0, VW, VH); A.R(tb, 0, 0, VW, VH, 'rgba(4,4,12,0.72)'); // (K8-J) darker, so the menu stands out
        const o = at(), S = C.S;
        const tbtn = (q, hot) => { if (q.main) { A.R(tb, q.x - 1, q.y - 1, q.w + 2, q.h + 2, A.OL); A.R(tb, q.x, q.y, q.w, q.h, hot ? '#fff0a0' : '#ffd23a'); A.text(tb, q.label, q.x + q.w / 2, q.y + 3, '#2a1a08', { a: 'c', fit: q.w - 3, sh: null }); } else { A.panel(tb, q.x, q.y, q.w, q.h, hot || q.tab); A.text(tb, q.label, q.x + q.w / 2, q.y + (q.h > 11 ? 3 : q.h > 10 ? 2 : 1), q.tab ? '#ffd23a' : q.off ? '#5a6282' : hot ? '#ffffff' : '#c8d0f0', { a: 'c', fit: q.w - 3 }); } };
        if (cv === 'post') { // (K8-F)
          const Po = C.posts.find((q) => C.at && q.id === C.at.id) || C.posts.find((q) => q.id === S.spawn) || C.posts[0], px = GS.CAMP.post.price;
          A.panel(tb, 60, 20, 200, 120); head(60, 20, 200, Po.name.toUpperCase(), GS.BIOMES[Po.biome].tint);
          A.text(tb, S.cr + ' CR', 254, 34, '#ffe890', { a: 'r' });
          let worth = 0; for (const k of GS.MAT_IDS) worth += Math.floor((S.cargo[k] | 0) * GS.MATS[k].price * px);
          A.text(tb, 'HOLD ' + GS.holdUsed(S) + '/' + GS.holdCap(S) + (worth ? '  WORTH ' + worth + ' CR HERE' : ''), 66, 46, '#9ad8ff', { sh: null });
          A.text(tb, 'OUTPOSTS PAY ' + Math.round(px * 100) + '% OF HAVEN PRICES', 66, 58, '#a8b4dc', { sh: null });
          A.text(tb, 'YOU WILL FLY AGAIN HERE IF POPPED', 66, 70, '#7affa0', { sh: null });
          A.text(tb, 'MENDED WHILE DOCKED', 66, 82, '#7affa0', { sh: null });
          A.text(tb, 'JOBS, PARTS AND SHIPS: HAVEN STATION', 66, 98, DIM, { sh: null }); hint('F OR ESC: LAUNCH', 108);
        } else if (cv === 'gate') { // (K8-F)
          A.panel(tb, 60, 20, 200, 140); head(60, 20, 200, 'JUMP GATE', '#9ad8ff');
          A.text(tb, S.cr + ' CR', 254, 34, '#ffe890', { a: 'r' });
          C.gates.forEach((g, i) => { const y = 42 + i * 18, why = GS.jumpWhy(C, g.id), lit = GS.gateLit(S, g.id);
            A.text(tb, lit ? (g.id === 'haven' ? 'HAVEN STATION' : GS.BIOMES[g.biome].name.toUpperCase()) : '???', 66, y, !lit ? '#5a6282' : g.id === 'haven' ? '#ffd23a' : GS.BIOMES[g.biome].tint, { sh: null });
            A.text(tb, why && why !== 'YOU ARE HERE' ? why : GS.jumpCost(g.id) ? GS.jumpCost(g.id) + ' CR' : 'FREE', 66, y + 8, why && why !== 'YOU ARE HERE' ? '#ff9aa8' : '#a8b4dc', { sh: null }); });
          A.text(tb, 'FIND A GATE TO LIGHT IT - ESC: CLOSE', 160, 132, DIM, { a: 'c', sh: null });
        } else if (cv === 'map') {
          A.panel(tb, 20, 6, 280, 166); head(20, 6, 280, 'WORLD MAP'); // (K9-W) wider, so the key and the log never run over the edge or each other
          const n = GS.CAMP.n, cw = 20, chh = 15, x0 = 26, y0 = 22, Y = R.you;
          for (const m of GS.campMap(C)) {
            const x = x0 + m.cx * cw, y = y0 + m.cy * chh;
            A.R(tb, x, y, cw - 1, chh - 1, m.seen ? GS.BIOMES[m.biome].tint : '#1a1e30');
            if (m.seen) { A.R(tb, x, y, cw - 1, chh - 1, 'rgba(6,7,15,0.45)'); for (let k = 0; k < m.tier; k++) A.R(tb, x + 2 + k * 3, y + chh - 4, 2, 2, '#ff5a5a'); }
            else A.text(tb, '?', x + cw / 2, y + 4, '#3a4060', { a: 'c', sh: null });
          }
          for (const p of C.pir) if (p.kind && C.seen[p.cell]) { // (K8-E) bases and bosses you have found
            const px = x0 + p.hx / GS.CAMP.cell.w * cw, py = y0 + p.hy / GS.CAMP.cell.h * chh, beat = p.kind === 'boss' && S.bosses.includes(p.biome);
            A.R(tb, px - 2, py - 2, 5, 5, A.OL); A.R(tb, px - 1, py - 1, 3, 3, !p.alive ? '#5a6282' : p.kind === 'boss' ? (beat ? '#c890ff' : '#ff3aff') : '#ff5a5a');
          }
          const mk = (wx, wy) => [x0 + wx / GS.CAMP.cell.w * cw, y0 + wy / GS.CAMP.cell.h * chh]; // (K8-F) outposts, gates, derelicts you have found
          for (const p of C.posts) if (C.seen[p.cell]) { const [px, py] = mk(p.x, p.y); A.R(tb, px - 2, py - 2, 5, 5, A.OL); A.R(tb, px - 1, py - 1, 3, 3, '#7affa0'); }
          for (const g of C.gates) if (g.id !== 'haven' && C.seen[g.cell]) { const [px, py] = mk(g.x, g.y), on = GS.gateLit(S, g.id); A.R(tb, px - 2, py - 2, 5, 5, on ? '#9ad8ff' : '#3a4a6a'); A.R(tb, px - 1, py - 1, 3, 3, A.OL); }
          for (const w of C.wrecks) if (C.seen[w.cell]) { const [px, py] = mk(w.x, w.y); A.R(tb, px - 1, py - 1, 3, 3, A.OL); A.P(tb, px, py, S.wrecks.includes(w.i) ? '#4a4c58' : '#ff9a8a'); }
          const jc = GS.jobCell(C); if (jc && Math.floor(t * 3) % 2) { const jx = x0 + jc.cx * cw, jy = y0 + jc.cy * chh; A.R(tb, jx - 1, jy - 1, cw + 1, 1, '#ffd23a'); A.R(tb, jx - 1, jy + chh - 1, cw + 1, 1, '#ffd23a'); A.R(tb, jx - 1, jy - 1, 1, chh + 1, '#ffd23a'); A.R(tb, jx + cw - 1, jy - 1, 1, chh + 1, '#ffd23a'); }
          const hx = x0 + GS.CAMP.home.x / GS.CAMP.cell.w * cw, hy = y0 + GS.CAMP.home.y / GS.CAMP.cell.h * chh;
          A.R(tb, hx - 2, hy - 2, 5, 5, A.OL); A.R(tb, hx - 1, hy - 1, 3, 3, '#ffd23a');
          if (Math.floor(t * 3) % 2 === 0) { const yx = x0 + Y.x / GS.CAMP.cell.w * cw, yy = y0 + Y.y / GS.CAMP.cell.h * chh; A.R(tb, yx - 1, yy - 1, 3, 3, '#ffffff'); }
          const lx = x0 + n * cw + 4; let ly = 24;
          for (const id of GS.BIOME_IDS) { A.R(tb, lx, ly + 1, 6, 5, GS.BIOMES[id].tint); A.text(tb, GS.BIOMES[id].name.toUpperCase(), lx + 7, ly, '#d8e0ff', { sh: null }); ly += 9; }
          ly += 3; A.R(tb, lx + 1, ly + 1, 3, 3, '#ffd23a'); A.text(tb, 'HAVEN STATION', lx + 7, ly, '#ffd23a', { sh: null }); ly += 9;
          A.R(tb, lx + 1, ly + 1, 3, 3, '#ffffff'); A.text(tb, 'YOU', lx + 7, ly, '#ffffff', { sh: null }); ly += 9;
          A.R(tb, lx + 1, ly + 2, 2, 2, '#ff5a5a'); A.text(tb, 'DANGER (1-3)', lx + 7, ly, '#ff9aa8', { sh: null }); ly += 9;
          A.R(tb, lx, ly + 1, 4, 4, '#ff5a5a'); A.text(tb, 'PIRATE BASE', lx + 7, ly, '#ff9aa8', { sh: null }); ly += 9;
          A.R(tb, lx, ly + 1, 4, 4, '#ff3aff'); A.text(tb, 'BOSS', lx + 7, ly, '#ffb0ff', { sh: null }); ly += 9;
          A.R(tb, lx, ly + 1, 4, 4, '#7affa0'); A.text(tb, 'OUTPOST', lx + 7, ly, '#7affa0', { sh: null }); ly += 9; // (K8-F)
          A.R(tb, lx, ly + 1, 4, 4, '#9ad8ff'); A.R(tb, lx + 1, ly + 2, 2, 2, A.OL); A.text(tb, 'JUMP GATE', lx + 7, ly, '#9ad8ff', { sh: null }); ly += 9;
          A.R(tb, lx + 1, ly + 2, 2, 2, '#ff9a8a'); A.text(tb, 'DERELICT', lx + 7, ly, '#ff9a8a', { sh: null });
          // (K8-F) the Explorer Log: the Campaign's goal
          const Lg = GS.campLog(C), lg = (i) => Lg[i].name + ' ' + Lg[i].have + '/' + Lg[i].n, lc = (i) => (Lg[i].have >= Lg[i].n ? '#7affa0' : '#a8b4dc');
          A.text(tb, S.won ? 'EXPLORER LOG - DONE!' : 'EXPLORER LOG (THE GOAL)', x0, 130, S.won ? '#7affa0' : '#ffd23a', { sh: null });
          [0, 1, 2, 3].forEach((i) => A.text(tb, lg(i), x0, 139 + i * 8, lc(i), { sh: null })); // (K9-W) one column, under the map
        } else {
          A.panel(tb, 20, 6, 280, 166); head(20, 6, 280, 'HAVEN STATION');
          A.text(tb, S.cr + ' CR', 294, 20, '#ffe890', { a: 'r' });
          const partsTxt = (o) => Object.keys(o).map((k) => o[k] + ' ' + GS.PARTS[k].short).join(' ');
          if (tab === 'jobs') { // (K8-E) the jobs board
            const j = S.job;
            if (j) {
              sub(26, 32, 268, 'YOUR JOB (PAYS ' + GS.CHIPS.camp.job + ' GALAXY CHIPS TOO)');
              A.text(tb, GS.jobText(j), 26, 44, '#ffffff', { sh: null });
              A.text(tb, 'DONE ' + GS.jobHave(S, j) + ' OF ' + j.n, 26, 54, GS.jobReady(S, j) ? '#7affa0' : '#ffe890', { sh: null });
              A.text(tb, 'PAYS ' + j.cr + ' CR + ' + partsTxt(j.parts), 26, 64, '#ffe890', { sh: null });
              A.text(tb, GS.jobReady(S, j) ? 'DONE! CLAIM YOUR PAY' : j.kind === 'haul' ? 'BRING IT IN YOUR HOLD, THEN CLAIM' : j.kind === 'hunt' ? 'ANY PIRATE IN THAT BIOME COUNTS' : 'THE MAP (M) SHOWS WHERE', 26, 74, '#a8b4dc', { sh: null });
              A.text(tb, 'DROP GIVES YOU NEW JOBS TO PICK FROM', 26, 102, DIM, { sh: null });
            } else {
              sub(26, 31, 220, 'PICK A JOB: EACH PAYS ' + GS.CHIPS.camp.job + ' CHIPS TOO');
              GS.jobOffers(S).forEach((o, i) => { const y = 43 + i * 30; A.text(tb, GS.jobText(o), 26, y, '#ffffff', { sh: null }); A.text(tb, 'PAYS ' + o.cr + ' CR + ' + partsTxt(o.parts), 26, y + 9, '#ffe890', { sh: null }); });
            }
            A.text(tb, 'JOBS DONE ' + S.jobsDone + '   BOSSES BEATEN ' + S.bosses.length + '/' + GS.OUTER.length, 26, 137, DIM, { sh: null });
          } else if (tab === 'refine') {
            sub(26, 31, 268, 'TURN MATERIALS FROM YOUR HOLD INTO PARTS'); // (K8-D)
            GS.PART_IDS.forEach((id, i) => {
              const Pt = GS.PARTS[id], y = 40 + i * 21;
              chip(26, y, Pt.col); A.text(tb, Pt.name.toUpperCase(), 35, y, Pt.col, { sh: null }); A.text(tb, 'HAVE ' + (S.parts[id] | 0), 214, y, '#d8e0ff', { a: 'r', sh: null });
              A.text(tb, Object.keys(Pt.need).map((k) => Pt.need[k] + ' ' + GS.MATS[k].name.toUpperCase() + ' (' + (S.cargo[k] | 0) + ')').join(' + '), 26, y + 8, Object.keys(Pt.need).every((k) => (S.cargo[k] | 0) >= Pt.need[k]) ? '#7affa0' : '#ff9aa8', { sh: null });
            });
            A.text(tb, 'PARTS STAY HERE, SAFE', 26, 149, DIM, { sh: null }); A.text(tb, 'HOLD ' + GS.holdUsed(S) + '/' + GS.holdCap(S), 26, 158, DIM, { sh: null });
          } else if (tab === 'hangar') {
            sub(26, 31, 268, 'BUILD SHIPS FROM PARTS, FLY ANY YOU OWN'); // (K8-D)
            ['line'].concat(GS.CAMP_SHIP_IDS).forEach((id, i) => {
              const y = 40 + i * 16, cls = id === 'line' ? S.line : id, Cl = GS.CLS[cls], own = id === 'line' || S.owned.includes(id), why = GS.flyWhy(C, id);
              A.text(tb, (id === 'line' ? 'YOUR SHIP: ' : '') + Cl.name.toUpperCase(), 26, y, R.you.cls === cls ? '#ffd23a' : '#ffffff', { sh: null });
              if (Cl.camp) A.text(tb, 'LV ' + Cl.at, 246, y, R.you.lvl >= Cl.at ? '#a8b4dc' : '#ff9aa8', { a: 'r', sh: null });
              let line = id === 'line' ? 'LEVELS UP, NEW SHIPS AT 20 AND 30' : Cl.short, col = '#a8b4dc';
              if (!own) { const c = Cl.cost; line = Object.keys(c).map((k) => k === 'cr' ? c.cr + ' CR' : c[k] + ' ' + GS.PARTS[k].short).join(', '); col = GS.canBuild(S, id) ? '#7affa0' : '#ff9aa8'; }
              else if (why === 'HOLD TOO FULL') { line = 'SELL CARGO FIRST: IT WOULD NOT FIT'; col = '#ff9aa8'; }
              A.text(tb, line, 26, y + 8, col, { sh: null });
            });
            const P5 = GS.PART_IDS.filter((k) => S.parts[k]).map((k) => S.parts[k] + ' ' + GS.PARTS[k].short).join(' ');
            A.text(tb, 'PARTS: ' + (P5 || 'NONE - USE THE REFINERY'), 26, 137, DIM, { sh: null });
          } else {
          sub(26, 32, 130, 'YOUR HOLD ' + GS.holdUsed(S) + '/' + GS.holdCap(S));
          let y = 44, worth = 0;
          for (const k of GS.MAT_IDS) { const n = S.cargo[k] | 0; if (!n) continue; worth += n * GS.MATS[k].price; if (y < 124) { chip(26, y, GS.MATS[k].col); A.text(tb, GS.MATS[k].name.toUpperCase(), 35, y, GS.MATS[k].col, { sh: null }); A.text(tb, n + ' X ' + GS.MATS[k].price, 150, y, '#d8e0ff', { a: 'r', sh: null }); } y += 9; }
          if (!worth) A.text(tb, 'EMPTY - GO MINE SOME ROCKS', 26, 44, '#5a6282', { sh: null });
          else A.text(tb, 'WORTH ' + worth + ' CR', 100, 148, '#ffe890', { sh: null });
          sub(162, 32, 132, 'UPGRADES');
          GS.UP_IDS.forEach((id, i) => {
            const U = GS.UPS[id], lv = S.up[id] | 0, c = GS.upCost(S, id), yy = 44 + i * 40;
            A.text(tb, U.name.toUpperCase() + ' ' + lv + '/' + U.costs.length, 162, yy, '#ffffff', { sh: null }); pips(294 - U.costs.length * 5, yy + 1, lv, U.costs.length, '#7affa0');
            A.text(tb, U.about.toUpperCase(), 162, yy + 9, '#a8b4dc', { sh: null });
            if (c) { const ok = GS.canBuy(S, id), mats = Object.assign({}, c); delete mats.cr; A.text(tb, c.cr + ' CR', 162, yy + 18, S.cr >= c.cr ? '#7affa0' : '#ff9aa8', { sh: null }); A.text(tb, Object.keys(mats).map((k) => mats[k] + ' ' + GS.MATS[k].name.toUpperCase()).join(', '), 162, yy + 25, ok ? '#7affa0' : (S.cr >= c.cr ? '#ff9aa8' : '#c87a88'), { sh: null }); }
            else A.text(tb, 'ALL DONE', 162, yy + 18, '#7affa0', { sh: null });
          });
          A.text(tb, 'SELL ALL KEEPS WHAT YOUR NEXT UPGRADES NEED', 160, 128, DIM, { a: 'c', sh: null });
          }
          A.text(tb, 'MENDED WHILE DOCKED', 100, 162, '#7affa0', { a: 'c', sh: null }); A.text(tb, 'F OR ESC: LAUNCH', 222, 162, DIM, { a: 'c', sh: null });
        }
        btns.forEach((q, i) => tbtn(q, i === o));
      }
      function finish() {
        if (ended) return; ended = true; P.set('match', null); // (K9-M) a finished round is not carried on
        res = GS.result(R); const d = P.record(R, res), paid = GS.endChips(R); if (paid) P.chips(paid); // (K10-S)
        ctx.achieve('first');
        if (res.top) ctx.achieve('top');
        const fl = GS.CLS_IDS.filter((c) => d.flown[c]).length; ctx.progress('all', fl); if (fl >= GS.CLS_IDS.length) ctx.achieve('all'); // (K10-P: a ship that stayed is not a new one)
        ctx.audio.music.stop();
        const place = ['1st', '2nd', '3rd'][res.rank - 1] || res.rank + 'th', chipTxt = paid ? ' Your ship paid ' + paid + ' Galaxy Chips. Spend them in COSMETICS on the menu.' : '';
        if (R.inf) ctx.end({ outcome: res.top ? 'win' : 'done', score: res.score, title: res.top ? 'Left on top!' : 'Left the belt',
          message: 'You flew ' + fmt(res.time) + ' in an Infinite round (' + GS.DIFF[R.diff].name + ' bots) and left ' + place + ' of ' + res.of + '. Best level ' + res.lvl + ', ' + res.pops + ' ships popped, ' + res.rocks + ' rocks. ' + res.left + ' bots left and ' + res.joined + ' flew in. Your score is the most you had at once.' + chipTxt });
        else ctx.end({ outcome: res.top ? 'win' : 'done', score: res.score, title: res.top ? 'Top of the belt!' : 'Round over',
          message: 'You came ' + place + ' of ' + res.of + ' (' + GS.DIFF[R.diff].name + ' bots). Best level ' + res.lvl + ', ' + res.pops + ' ships popped, ' + res.rocks + ' rocks. Your score is the most you had at once this round.' + chipTxt });
      }

      const siren = () => [0, 1, 2, 3].forEach((i) => tone(i % 2 ? 620 : 880, 0.2, 'square', 0.035, { delay: i * 0.2 })); // (K10-S)
      /* ---------- what happened in a step ---------- */
      const puff = (x, y, n, cols, sp, life) => { if (low()) n = Math.ceil(n / 2); for (let i = 0; i < n; i++) { const a = Math.random() * PI * 2, s = sp * (0.3 + Math.random()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.6), col: cols[Math.floor(Math.random() * cols.length)] }); } };
      /* ---------- (K10-S) Galaxy Chips and looks (paint, hat, trail, pop): only for show, and only on your own ship ---------- */
      let wear = P.data().looks.wear, trT = 0, chipN = 0; // what you wear; seconds to the next bit of trail; the chips your last pop paid
      const teamOf = (id, team) => (wear.paint && R && id === R.you.id ? wear.paint : team); // its colours: your paint, or its team's
      const copCol = (k) => (((calm() ? 0 : Math.floor(t * 4)) + k) & 1 ? '#ff4a5a' : '#4a8aff'); // the police lights
      const earn = (n, x, y) => { P.chips(n); pops.push({ x, y, s: '+' + n + ' GALAXY CHIPS', t: 0, col: '#5affd8' }); };
      const RAIN = ['#ff4a5a', '#ff9a3a', '#ffe03a', '#4ae07a', '#3aa8ff', '#9a5aff'], rnd = (a, z) => a + Math.random() * (z - a), one = (L) => L[Math.floor(Math.random() * L.length)];
      const BITS = { candy: ['#...#', '.###.', '.###.', '.###.', '#...#'], fish: ['.##.#', '#####', '.##.#'], skull: ['.###.', '#.#.#', '#####', '.#.#.'], moon: ['.##', '##.', '#..', '##.', '.##'], // (K10-Z)
        star: ['.#.', '###', '.#.'], flake: ['#.#', '.#.', '#.#'], bub: ['.##.', '#..#', '#..#', '.##.'], heart: ['#.#', '###', '.#.'], bheart: ['.#.#.', '#####', '#####', '.###.', '..#..'], sq: ['##', '##'],
        leaf: ['.##', '###', '##.'], note: ['..##', '..#.', '###.', '###.'], paw: ['#.#.#', '.....', '.###.', '.###.'], zap: ['..##', '.##.', '####', '.##.', '##..'], coin: ['.##.', '####', '####', '.##.'], ghost: ['.###.', '#.#.#', '#####', '#####', '#.#.#'], blob: ['.###.', '#####', '#####', '#####', '.###.'] }; // (K10-T)
      function stepPart(p, dt) { if (p.wait > 0) { p.wait -= dt; return true; } p.x += p.vx * dt; p.y += p.vy * dt; const d = p.free ? 1 : Math.pow(0.9, dt * 60); p.vx *= d; p.vy *= d; p.life -= dt; return p.life > 0; }
      function drawParts(g, L, ox, oy) {
        for (const p of L) {
          if (p.wait > 0) continue; const x = Math.round(p.x - ox), y = Math.round(p.y - oy), B = p.sh && p.life > 0.12 ? BITS[p.sh] : null; g.fillStyle = p.col; if (!B) { g.fillRect(x, y, 1, 1); continue; }
          const h = B.length >> 1; for (let j = 0; j < B.length; j++) for (let i = 0; i < B[j].length; i++) if (B[j][i] === '#') g.fillRect(x + i - h, y + j - h, 1, 1);
        }
      }
      // a bit of trail behind a ship at x, y that flies toward a (r: its size)
      let trN = 1, trW = 0; // (K10-T) which paw is next; how far round the helix is
      function trailAt(L, id, x, y, a, r, dt) {
        trT -= dt; if (trT > 0) return; const slow = low() || calm() ? 2 : 1, bx = x - Math.cos(a) * r, by = y - Math.sin(a) * r, put = (o) => L.push(Object.assign({ x: bx + rnd(-r, r) * 0.6, y: by + rnd(-r, r) * 0.6, vx: rnd(-12, 12), vy: rnd(-12, 12), life: 0.6 }, o));
        if (id === 'train') { trT = 0.02 * slow; RAIN.forEach((col, i) => { const s = (i - 2.5) * 2; put({ x: bx - Math.sin(a) * s, y: by + Math.cos(a) * s, vx: 0, vy: 0, life: 0.45, col, sh: 'sq' }); }); }
        else if (id === 'tfire') { trT = 0.025 * slow; put({ vx: -Math.cos(a) * 50 + rnd(-20, 20), vy: -Math.sin(a) * 50 + rnd(-20, 20), life: rnd(0.2, 0.5), col: one(['#ffe03a', '#ff9a3a', '#ff5a2a']), sh: 'sq' }); }
        else if (id === 'tstars') { trT = 0.07 * slow; put({ life: rnd(0.5, 0.9), col: one(['#ffd23a', '#fff4b0', '#ffffff']), sh: 'star' }); }
        else if (id === 'tbub') { trT = 0.09 * slow; put({ life: rnd(0.6, 1.1), col: one(['#9ae8ff', '#5ac8ff', '#e0faff']), sh: 'bub' }); }
        else if (id === 'thearts') { trT = 0.09 * slow; put({ life: rnd(0.6, 1), col: one(['#ff5a8a', '#ff8ad8', '#ffb0d0']), sh: 'heart' }); }
        else if (id === 'tice') { trT = 0.06 * slow; put({ life: rnd(0.6, 1.1), col: one(['#ffffff', '#c8f0ff', '#8ad8ff']), sh: 'flake' }); }
        // (K10-T)
        else if (id === 'tleaf') { trT = 0.08 * slow; put({ vx: rnd(-22, 22), vy: rnd(-6, 22), life: rnd(0.7, 1.2), col: one(['#ff9a3a', '#e8601a', '#ffd23a', '#a8c83a']), sh: 'leaf' }); }
        else if (id === 'tnote') { trT = 0.12 * slow; put({ vx: rnd(-8, 8), vy: rnd(-26, -8), life: rnd(0.7, 1.1), col: one(RAIN), sh: 'note' }); }
        else if (id === 'tpaw') { trT = 0.16 * slow; trN = -trN; put({ x: bx - Math.sin(a) * 4 * trN, y: by + Math.cos(a) * 4 * trN, vx: 0, vy: 0, life: 1.2, col: '#ffc890', sh: 'paw' }); }
        else if (id === 'tzap') { trT = 0.07 * slow; put({ vx: rnd(-50, 50), vy: rnd(-50, 50), life: rnd(0.2, 0.4), col: one(['#ffe03a', '#ffffff', '#9ae8ff']), sh: 'zap' }); }
        else if (id === 'tcoin') { trT = 0.1 * slow; put({ vx: rnd(-18, 18), vy: rnd(-18, 18), life: rnd(0.6, 0.9), col: one(['#ffd23a', '#ffe890', '#e8a81a']), sh: 'coin' }); }
        else if (id === 'tghost') { trT = 0.18 * slow; put({ vx: rnd(-10, 10), vy: rnd(-14, -4), life: rnd(0.9, 1.4), col: one(['#e8f0ff', '#c8d8ff', '#ffffff']), sh: 'ghost' }); }
        else if (id === 'thelix') { trT = 0.02 * slow; trW += 0.02 * slow * 14; for (const q of [1, -1]) { const s = Math.sin(trW) * q * 5; put({ x: bx - Math.sin(a) * s, y: by + Math.cos(a) * s, vx: 0, vy: 0, life: 0.6, col: q > 0 ? '#5ae0ff' : '#ff6ad8', sh: 'sq' }); } }
        // (K10-Z)
        else if (id === 'tsmoke') { trT = 0.06 * slow; put({ vx: rnd(-8, 8), vy: rnd(-16, 0), life: rnd(0.5, 0.9), col: one(['#8a90a8', '#a8aec4', '#6a7088']), sh: one(['blob', 'coin']) }); }
        else if (id === 'tpetal') { trT = 0.08 * slow; put({ vx: rnd(-20, 20), vy: rnd(-4, 18), life: rnd(0.7, 1.2), col: one(['#ffb0d0', '#ff8ab8', '#ffe0ec']), sh: 'leaf' }); }
        else if (id === 'tcandy') { trT = 0.12 * slow; put({ vx: rnd(-14, 14), vy: rnd(-14, 14), life: rnd(0.6, 1), col: one(RAIN), sh: 'candy' }); }
        else if (id === 'tfish') { trT = 0.16 * slow; put({ vx: rnd(-34, -14), vy: rnd(-6, 6), life: rnd(0.8, 1.2), col: one(['#5ac8ff', '#ff9a3a', '#ffe03a']), sh: 'fish' }); }
        else if (id === 'tskull') { trT = 0.16 * slow; put({ vx: rnd(-8, 8), vy: rnd(-10, 2), life: rnd(0.8, 1.2), col: one(['#f0ecd8', '#d0ccb8']), sh: 'skull' }); }
        else if (id === 'tmoon') { trT = 0.13 * slow; put({ vx: rnd(-8, 8), vy: rnd(-8, 8), life: rnd(0.8, 1.3), col: one(['#fff0a0', '#ffe060', '#e8f0ff']), sh: 'moon' }); }
        else if (id === 'tplas') { trT = 0.02 * slow; trW += 0.02 * slow * 22; const s = Math.sin(trW) * 4; put({ x: bx - Math.sin(a) * s, y: by + Math.cos(a) * s, vx: rnd(-6, 6), vy: rnd(-6, 6), life: 0.5, col: one(['#ff5aff', '#b05aff', '#ffffff']), sh: 'sq' }); if (Math.random() < 0.2) put({ vx: rnd(-60, 60), vy: rnd(-60, 60), life: 0.25, col: '#ffc0ff', sh: 'zap' }); }
      }
      // the burst when you pop a ship (or get popped)
      function popAt(L, id, x, y) {
        const less = low() || calm() ? 0.5 : 1, ring = (n, sp, f) => { n = Math.round(n * less); for (let i = 0; i < n; i++) { const a = i / n * PI * 2; L.push(Object.assign({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.6, col: '#ffffff' }, f(i, a))); } };
        if (id === 'pconf') ring(44, 100, (i, a) => { const s = rnd(60, 330); return { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.6, 1.2), col: one(RAIN), sh: 'sq' }; });
        else if (id === 'phearts') { ring(10, 250, () => ({ life: 0.9, col: '#ff5a8a', sh: 'bheart' })); ring(7, 130, () => ({ life: 0.8, col: '#ffb0d0', sh: 'bheart' })); }
        else if (id === 'pstars') { ring(12, 290, () => ({ life: 0.9, col: '#ffd23a', sh: 'star' })); ring(8, 170, () => ({ life: 0.8, col: '#ffffff', sh: 'star' })); }
        else if (id === 'pring') { ring(60, 330, () => ({ life: 0.5, col: '#5ae0ff', sh: 'sq' })); ring(40, 220, () => ({ wait: 0.1, life: 0.5, col: '#ffffff' })); ring(50, 260, () => ({ wait: 0.2, life: 0.5, col: '#3aa8ff' })); }
        else if (id === 'pfire') for (let k = 0; k < 5; k++) { const cx = x + (k ? rnd(-38, 38) : 0), cy = y + (k ? rnd(-30, 30) : 0), col = one(RAIN); ring(16, 150, (i) => ({ x: cx, y: cy, wait: k * 0.13 + 0.001, life: 0.6, col: i % 3 ? col : '#ffffff', sh: i % 2 ? 'sq' : undefined })); }
        // (K10-T)
        else if (id === 'pbub') { ring(16, 150, () => ({ life: rnd(0.6, 1.1), col: one(['#9ae8ff', '#5ac8ff', '#e0faff']), sh: 'bub' })); ring(10, 80, () => ({ life: rnd(0.8, 1.3), col: '#e0faff', sh: 'bub' })); }
        else if (id === 'psplat') { const c = RAIN[(Math.random() * 6) | 0], c2 = one(RAIN); ring(14, 0, (i, a) => { const s = rnd(60, 300); return { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.8, 1.3), col: i % 3 ? c : c2, sh: i % 2 ? 'blob' : 'coin' }; }); ring(20, 260, () => ({ life: 0.5, col: c, sh: 'sq' })); }
        else if (id === 'pghost') ring(9, 110, (i) => ({ vy: -rnd(40, 170), life: rnd(0.9, 1.4), col: i % 3 ? '#e8f0ff' : '#b8c8ff', sh: 'ghost' }));
        else if (id === 'pcoins') { ring(18, 270, () => ({ life: rnd(0.7, 1), col: one(['#ffd23a', '#ffe890', '#e8a81a']), sh: 'coin' })); ring(12, 150, () => ({ life: 0.8, col: '#fff4b0', sh: 'star' })); }
        else if (id === 'pflower') { ring(60, 0, (i, a) => { const s = 90 + 220 * Math.abs(Math.cos(a * 2.5)); return { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.9, col: one(['#ff8ad8', '#ffb0e8', '#ff5ab0']), sh: 'sq' }; }); ring(12, 70, () => ({ life: 0.9, col: '#ffd23a', sh: 'sq' })); }
        else if (id === 'pzap') { for (let k = 0; k < 7; k++) { let px = x, py = y; const a = k / 7 * PI * 2 + rnd(-0.2, 0.2); for (let i = 0; i < 14 * less + 4; i++) { const w = a + (i % 4 < 2 ? 0.7 : -0.7); px += Math.cos(w) * 3.4; py += Math.sin(w) * 3.4; L.push({ x: px, y: py, vx: 0, vy: 0, wait: i * 0.012 + 0.001, life: rnd(0.25, 0.45), col: i % 3 ? '#ffe03a' : '#ffffff', sh: 'sq' }); } } ring(16, 240, () => ({ life: 0.4, col: '#9ae8ff', sh: 'zap' })); }
        else if (id === 'pnova') { ring(30, 60, () => ({ life: 0.3, col: '#ffffff', sh: 'blob' })); [['#fff4b0', 340], ['#ffb04a', 280], ['#ff5a8a', 220], ['#9a5aff', 160]].forEach(([col, s], k) => ring(48 - k * 6, s, () => ({ wait: 0.12 + k * 0.07, life: 0.7, col, sh: 'sq' }))); ring(10, 310, () => ({ wait: 0.14, life: 1, col: '#ffffff', sh: 'star' })); }
        // (K10-Z)
        else if (id === 'psnow') { ring(26, 0, (i, a) => { const s = rnd(60, 290); return { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.7, 1.3), col: one(['#ffffff', '#c8f0ff', '#8ad8ff']), sh: 'flake' }; }); ring(40, 250, () => ({ life: 0.5, col: '#e0faff' })); }
        else if (id === 'pleaf') ring(24, 0, (i, a) => { const s = rnd(50, 240); return { vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(0.8, 1.4), col: one(['#ff9a3a', '#e8601a', '#ffd23a', '#a8c83a']), sh: 'leaf' }; });
        else if (id === 'pcandy') { ring(16, 220, (i) => ({ life: rnd(0.8, 1.2), col: RAIN[i % RAIN.length], sh: 'candy' })); ring(18, 120, () => ({ life: 0.8, col: one(RAIN), sh: 'sq' })); }
        else if (id === 'pskull') { ring(8, 190, () => ({ life: 1.1, col: '#f0ecd8', sh: 'skull' })); ring(26, 270, () => ({ life: 0.5, col: one(['#6a3aa8', '#9a5aff']), sh: 'sq' })); }
        else if (id === 'pspir') for (let k = 0; k < 4; k++) ring(16, 0, (i) => { const a = k / 4 * PI * 2 + i * 0.16, s = 40 + i * 17; return { vx: Math.cos(a) * s, vy: Math.sin(a) * s, wait: i * 0.015 + 0.001, life: 0.9, col: i % 4 ? ['#5a8aff', '#b05aff', '#ff8ad8', '#5ae0ff'][k] : '#ffffff', sh: 'sq' }; });
        else if (id === 'prain') RAIN.forEach((col, k) => ring(40, 340 - k * 45, () => ({ wait: k * 0.05 + 0.001, life: 0.6, col, sh: 'sq' })));
        else if (id === 'phole') {
          ring(46, 0, (i, a) => { const d = rnd(22, 46), s = d / 0.45; return { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vx: -Math.cos(a) * s - Math.sin(a) * 40, vy: -Math.sin(a) * s + Math.cos(a) * 40, free: true, life: 0.45, col: one(['#9a5aff', '#e0c0ff', '#5a34a8']), sh: 'sq' }; });
          ring(36, 300, () => ({ wait: 0.45, life: 0.5, col: '#e0c0ff' }));
        }
      }
      // the shop, on the menu: a kind, a list, and a picture of the one you click
      const SHOPN = 8; // (K10-T) looks on a page
      let shopPg = 0, shopK = 'paint', shopId = null, shopP = [], shopT = 0, shopCan = null;
      const shopList = (k) => [null].concat(GS.LOOKS.filter((L) => L.kind === k).sort((p, q) => p.cost - q.cost).map((L) => L.id)); // (cheap ones first)
      const shopGo = (id) => { shopPg = Math.max(0, Math.floor(shopList(shopK).indexOf(id || null) / SHOPN)); shopPick(id); }; // and turn to its page
      const shopPick = (id) => { shopId = id || null; shopP = []; shopT = 0; layout(); };
      function openShop() { over = 'shop'; shopGo(wear[shopK]); }
      function shopButtons() {
        GS.LOOK_KINDS.forEach(([k, l], i) => btn({ x: 26 + i * 67, y: 20, w: 65, h: 11, label: l, tab: k === shopK, fn: () => { shopK = k; shopGo(wear[k]); } }));
        const all = shopList(shopK), pgs = Math.ceil(all.length / SHOPN); shopPg = Math.min(shopPg, pgs - 1);
        all.slice(shopPg * SHOPN, (shopPg + 1) * SHOPN).forEach((id, i) => btn({ x: 26, y: 35 + i * 11, w: 150, h: 11, row: true, sel: id === shopId, id, label: '', fn: () => shopPick(id) }));
        if (pgs > 1) [['<', 26, -1], ['>', 152, 1]].forEach(([l, x, d]) => btn({ x, y: 124, w: 24, h: 11, label: l, fn: () => { shopPg = (shopPg + d + pgs) % pgs; layout(); } })); // (K10-T)
        const d = P.data(), L = GS.LOOK[shopId], on = (wear[shopK] || null) === shopId, own = !L || d.looks.own.includes(shopId), need = L ? L.cost - d.chips : 0;
        const take = (id) => { P.wear(shopK, id); wear = P.data().looks.wear; layout(); };
        btn({ x: 186, y: 122, w: 108, h: 13, label: !own ? (need > 0 ? 'NEED ' + need + ' MORE' : 'BUY FOR ' + L.cost) : on ? (L ? 'TAKE OFF' : 'WEARING') : 'WEAR', off: (!own && need > 0) || (on && !L),
          fn: () => { if (!own) { if (P.buy(shopId)) { wear = P.data().looks.wear; [659, 784, 1046].forEach((f, i) => tone(f, 0.12, 'square', 0.04, { delay: i * 0.08 })); } layout(); } else if (on) { shopId = null; take(null); } else take(shopId); } });
        btn({ x: 224, y: 157, w: 70, h: 13, label: 'BACK', fn: () => { over = null; layout(); } });
      }
      // (K11-C) hold the button and run it down the list: each look you pass over is shown at once (buying and wearing still take a click)
      function shopDrag() { if (!inp.isDown('fire')) return; const q = btns[at()]; if (q && q.row && (q.id || null) !== shopId) { shopPick(q.id); tone(880, 0.025, 'square', 0.02); } }
      function shopStep(dt) {
        shopT -= dt; for (let i = shopP.length - 1; i >= 0; i--) if (!stepPart(shopP[i], dt)) shopP.splice(i, 1);
        if (shopK === 'trail' && shopId) { for (const p of shopP) p.x -= 55 * dt; trailAt(shopP, shopId, 38, 18, 0, 6, dt); }
        if (shopK === 'pop' && shopT <= 0) { shopT = 1.8; if (shopId) popAt(shopP, shopId, 27, 18); }
      }
      function drawShop() {
        const o = at(), d = P.data(), g = b, Wr = Object.assign({}, wear, { [shopK]: shopId });
        A.R(g, 0, 0, VW, VH, 'rgba(4,4,12,0.8)'); A.panel(g, 20, 4, 280, 171); A.R(g, 21, 5, 278, 11, '#1c2446'); A.text(g, 'COSMETICS', 26, 7, '#ffd23a'); A.text(g, big(d.chips) + ' GALAXY CHIPS', 100, 7, '#5affd8');
        btns.forEach((q, i) => {
          if (!q.row) {
            if (q.h === 11) { A.panel(g, q.x, q.y, q.w, q.h, i === o || q.tab); A.text(g, q.label, q.x + q.w / 2, q.y + 2, q.tab ? '#ffd23a' : i === o ? '#ffffff' : '#c8d0f0', { a: 'c', fit: q.w - 3 }); }
            else if (q.off) { A.panel(g, q.x, q.y, q.w, q.h); A.text(g, q.label, q.x + q.w / 2, q.y + 3, '#6a7292', { a: 'c', fit: q.w - 3 }); } else drawBtn(q, i === o);
            return;
          }
          const L = GS.LOOK[q.id], own = !L || d.looks.own.includes(q.id), on = (wear[shopK] || null) === q.id; if (q.sel || i === o) A.R(g, q.x, q.y, q.w, q.h, q.sel ? '#2a3a6a' : 'rgba(255,255,255,0.1)');
          A.text(g, L ? L.name.toUpperCase() : 'STANDARD', q.x + 4, q.y + 2, own ? '#ffffff' : '#c8d0f0', { sh: null }); A.text(g, on ? 'ON' : own ? 'YOURS' : '' + L.cost, q.x + q.w - 4, q.y + 2, on ? '#7affa0' : own ? '#9ad8ff' : d.chips >= L.cost ? '#5affd8' : '#6a7292', { a: 'r', sh: null });
        });
        A.text(g, 'PAGE ' + (shopPg + 1) + ' OF ' + Math.ceil(shopList(shopK).length / SHOPN), 101, 126, '#c8d0f0', { a: 'c', sh: null });
        if (!shopCan) { shopCan = document.createElement('canvas'); shopCan.width = 54; shopCan.height = 36; } const s = shopCan.getContext('2d'); s.imageSmoothingEnabled = false;
        s.fillStyle = '#0a0c1e'; s.fillRect(0, 0, 54, 36); for (let i = 0; i < 14; i++) A.P(s, ((i * 37 - (calm() ? 0 : t * 9)) % 54 + 54) % 54, (i * 23) % 36, '#3a3f6a');
        const x = shopK === 'trail' ? 38 : 27, y = shopK === 'hat' ? 22 : 18; drawParts(s, shopP, 0, 0);
        if (!(shopK === 'pop' && shopId && shopT > 0.9)) { A.ship(s, x, y, shopK === 'trail' || calm() ? 0 : t * 0.8, 'spark', shopK === 'pop' ? 1 : Wr.paint || 0, shopK === 'trail'); if (Wr.hat && shopK !== 'pop') A.hat(s, x, y, GS.CLS.spark.r, Wr.hat); }
        A.R(g, 185, 34, 110, 74, '#5a6a9a'); g.drawImage(shopCan, 186, 35, 108, 72); A.text(g, shopId ? GS.LOOK[shopId].name.toUpperCase() : 'STANDARD', 240, 111, '#ffd23a', { a: 'c' });
        A.text(g, 'HOW TO GET CHIPS', 26, 138, '#5affd8', { sh: null }); A.text(g, 'ROUND: 1 A LEVEL, WHEN POPPED OR AT THE END', 26, 147, DIM, { sh: null }); A.text(g, 'CAMPAIGN: BOSSES, BASES, JOBS,', 26, 156, DIM, { sh: null }); A.text(g, 'DERELICTS, THE EXPLORER LOG', 26, 164, DIM, { sh: null });
      }
      const nearYou = (x, y) => hyp(x - R.you.x, y - R.you.y) < 200;
      const ROCKCOL = { shard: ['#7ae0ff', '#2a9ac8', '#e0faff'], ore: ['#9a8a7a', '#6a5a4e', '#ffd23a'], gem: ['#c890ff', '#7a3ae0', '#fff'], comet: ['#ff9a3a', '#ffd890', '#e8601a'] };
      // (K9-X) the show when a ship levels up (LEVEL UP on the HUD screen): it follows the ship. One at a time for each ship.
      const FXT = 0.9; let fx = [], mergeFx = 0;
      function levelFx(id) { if (HO.hLvlFx === 'off' || calm()) return; const o = fx.find((f) => f.id === id); if (o) { if (o.t > 0.35) o.t = 0; return; } fx.push({ id, t: 0 }); if (fx.length > 12) fx.shift(); }
      let fxShow = 9; // seconds since LEVEL UP was clicked on the HUD screen (its picture shows for a moment)
      function drawFx(ox, oy) {
        for (const f of fx) {
          const s = R.byId[f.id]; if (!s || s.dead) continue;
          const x = Math.round(s.x - ox), y = Math.round(s.y - oy); if (x < -40 || y < -60 || x > vw + 40 || y > vh + 60) continue;
          fxPic(b, x, y, f.t / FXT, GS.CLS[s.cls].r, s === R.you ? '#ffd23a' : nameCol(s), s === R.you ? 1 : 0.6);
        }
      }
      function fxPic(g, x, y, k, r, c1, vis) { // one level-up picture, k = 0 to 1 through it
        const c2 = '#ffffff', a = Math.max(0, 1 - k) * vis, L = HO.hLvlFx;
        g.globalAlpha = a;
        if (L === 'ring') for (const [d, c] of [[0, c1], [0.18, c2]]) { const q = k - d; if (q <= 0) continue; const rr = r + 3 + q * 22, n = Math.round(rr * 3); for (let i = 0; i < n; i++) { const w = i / n * PI * 2; A.P(g, x + Math.cos(w) * rr, y + Math.sin(w) * rr, c); } }
        else if (L === 'stars') for (let i = 0; i < 8; i++) { const w = i / 8 * PI * 2 + k, rr = r + 4 + Math.sqrt(k) * 20, px = Math.round(x + Math.cos(w) * rr), py = Math.round(y + Math.sin(w) * rr); A.R(g, px - 1, py, 3, 1, c1); A.R(g, px, py - 1, 1, 3, c1); A.R(g, px, py, 1, 1, c2); }
        else if (L === 'beam') { const w = Math.max(1, Math.round((r + 3) * (1 - k))), hh = Math.round(34 * Math.min(1, k * 4)), w2 = Math.ceil(w / 3); g.globalAlpha = a * 0.45; A.R(g, x - w, y + r - hh, w * 2, hh, c1); g.globalAlpha = a * 0.8; A.R(g, x - w2, y + r - hh, w2 * 2, hh, c2); }
        else if (L === 'arrows') for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const px = x + sx * (r + 7), py = Math.round(y + i * 7 - k * 20); for (let j = 0; j < 3; j++) { A.R(g, px - j, py + j, 1, 2, i ? c1 : c2); A.R(g, px + j, py + j, 1, 2, i ? c1 : c2); } }
        g.globalAlpha = 1;
      }
      // (K10-T) right click: what you see and hear when a ship uses its move. waves: rings that open
      let waves = []; const altKey = () => KP.input.label('front', ID).toUpperCase();
      const sayAlt = () => { const K = GS.altOf(R.you.cls); if (K) pops.push({ x: R.you.x, y: R.you.y - 30, s: altKey() + ': ' + K.name.toUpperCase(), t: -1, col: '#ffd23a' }); };
      function altShow(e, me) {
        if (!me && !nearYou(e.x, e.y)) return; const v = me ? 1 : 0.4, a = e.a, dust = (n, cols, sp, off) => { for (let i = 0; i < (low() ? n / 2 : n); i++) { const w = a + off + rnd(-0.6, 0.6), s = sp * rnd(0.4, 1); parts.push({ x: e.x, y: e.y, vx: Math.cos(w) * s, vy: Math.sin(w) * s, life: rnd(0.2, 0.5), col: one(cols), sh: 'sq' }); } };
        if (e.alt === 'dash') { dust(14, ['#9ad8ff', '#ffffff'], 130, PI); hiss(0.15, 0.05 * v, 1800); tone(440, 0.12, 'triangle', 0.04 * v, { slide: 500 }); }
        else if (e.alt === 'over') { puff(e.x, e.y, 14, ['#ffd23a', '#ff9a3a'], 80, 0.4); tone(392, 0.08, 'square', 0.03 * v); tone(587, 0.12, 'square', 0.03 * v, { delay: 0.07 }); }
        else if (e.alt === 'charge') { if (e.full) dust(10, ['#ffffff', '#ffe890'], 120, 0); tone(e.full ? 160 : 300, 0.16, 'sawtooth', 0.04 * v, { slide: -90 }); if (me && e.full) bump(0.15); }
        else if (e.alt === 'blast') { dust(22, ['#ffe03a', '#ff9a3a', '#ffffff'], 260, 0); hiss(0.22, 0.09 * v, 700); tone(110, 0.2, 'sawtooth', 0.05 * v, { slide: -50 }); if (me) bump(0.25); }
        else if (e.alt === 'nova' || e.alt === 'quake') { const q = e.alt === 'quake'; waves.push({ x: e.x, y: e.y, r: e.r, t: 0, col: q ? '#ffc04a' : '#ff8ad8' }); puff(e.x, e.y, 24, q ? ['#ffc04a', '#9a8a7a'] : ['#ff8ad8', '#ffffff', '#ffd23a'], 150, 0.5); hiss(0.3, 0.08 * v, 500); tone(q ? 90 : 130, 0.3, 'sawtooth', 0.05 * v, { slide: -40 }); if (me) bump(0.3); }
        else if (e.alt === 'shell') { tone(220, 0.2, 'triangle', 0.05 * v); tone(330, 0.25, 'triangle', 0.04 * v, { delay: 0.05 }); }
        else if (e.alt === 'side') { dust(10, ['#ffe890', '#ffffff'], 120, PI / 2); dust(10, ['#ffe890', '#ffffff'], 120, -PI / 2); hiss(0.15, 0.06 * v, 900); tone(200, 0.12, 'square', 0.04 * v, { slide: -80 }); if (me) bump(0.15); }
        else if (e.alt === 'reel') { dust(6, ['#ffc04a', '#d4dae6'], 90, 0); hiss(0.12, 0.05 * v, 1400); tone(260, 0.14, 'triangle', 0.05 * v, { slide: 160 }); } // (K10-U)
        else if (e.alt === 'bang') { hiss(0.3, 0.07 * v, 500); tone(100, 0.3, 'sawtooth', 0.05 * v, { slide: -50 }); if (me) bump(0.25); } // (K11-A)
        else if (e.alt === 'decoy') { puff(e.x, e.y, 16, ['#8a7ad0', '#c8b8ff', '#ffffff'], 60, 0.5); tone(720, 0.2, 'sine', 0.04 * v, { slide: -420 }); }
        else if (e.alt === 'moon') { dust(10, ['#c8cce0', '#ffffff'], 120, 0); hiss(0.2, 0.06 * v, 700); tone(180, 0.2, 'triangle', 0.05 * v, { slide: -60 }); if (me) bump(0.15); }
        else if (e.alt === 'frost') { dust(10, ['#9ae8ff', '#ffffff'], 120, 0); tone(1320, 0.15, 'sine', 0.04 * v, { slide: -500 }); }
        // (K11-L) the level 150 ships
        else if (e.alt === 'flakwall') { puff(e.x, e.y, 12, ['#ffe03a', '#ff9a3a'], 120, 0.3); hiss(0.18, 0.07 * v, 800); tone(140, 0.18, 'sawtooth', 0.04 * v, { slide: -40 }); }
        else if (e.alt === 'ghosts') { puff(e.x, e.y, 18, ['#c8d8ff', '#ffffff', '#8aa8ff'], 70, 0.6); tone(330, 0.3, 'sine', 0.04 * v, { slide: 220 }); tone(495, 0.3, 'sine', 0.03 * v, { delay: 0.08, slide: 220 }); }
        else if (e.alt === 'sunburst') { const L = e.len || 100, n = low() ? 6 : 12; for (let i = 1; i <= n; i++) { const d = L * i / n; puff(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 4, ['#ffffff', '#ffe03a', '#ff8a2a'], 90, 0.45); } hiss(0.35, 0.1 * v, 600); tone(90, 0.4, 'sawtooth', 0.06 * v, { slide: -30 }); if (me) bump(0.35); }
        else if (e.alt === 'shadow') { puff(e.x0, e.y0, 14, ['#5a3ab0', '#a88aff', '#2a1a5a'], 70, 0.5); puff(e.x, e.y, 10, ['#a88aff', '#ffffff'], 50, 0.4); tone(880, 0.16, 'sine', 0.04 * v, { slide: -600 }); }
        else if (e.alt === 'lance') { dust(14, ['#e8c0ff', '#ffffff'], 160, 0); hiss(0.2, 0.06 * v, 1200); tone(300, 0.2, 'square', 0.04 * v, { slide: 300 }); }
        else if (e.alt === 'snap') { tone(1200, 0.08, 'square', 0.04 * v); tone(800, 0.12, 'square', 0.04 * v, { delay: 0.06 }); }
        else if (e.alt === 'meteor') { if (e.land) { waves.push({ x: e.x, y: e.y, r: e.r, t: 0, col: '#ff8a2a' }); puff(e.x, e.y, 28, ['#ff8a2a', '#ffd23a', '#ffffff', '#9a8a7a'], 170, 0.55); hiss(0.35, 0.1 * v, 450); tone(70, 0.4, 'sawtooth', 0.06 * v, { slide: -30 }); if (me) bump(0.4); } else { dust(12, ['#ff8a2a', '#ffd23a'], 90, PI); tone(200, 0.3, 'triangle', 0.04 * v, { slide: 300 }); } }
        else if (e.alt === 'saw') { dust(12, ['#c8cce0', '#ffffff'], 120, 0); hiss(0.4, 0.06 * v, 1600); tone(180, 0.3, 'sawtooth', 0.04 * v, { slide: 120 }); }
      }
      // (K10-U) a straight line of little squares, w px wide, from x, y along a. skip: only every skip-th px (a chain)
      function ray(x, y, a, from, to, w, col, skip) { const ca = Math.cos(a), sa = Math.sin(a), h = w / 2; for (let d = from; d < to; d += skip || Math.max(1, w * 0.6)) A.R(b, Math.round(x + ca * d - h), Math.round(y + sa * d - h), w, w, typeof col === 'string' ? col : col[Math.floor(d / skip) % col.length]); }
      const HEAT = ['#c8601a', '#ff8a2a', '#ffb04a'], PRISM = ['#ffe03a', '#ff6ad8', '#5ae0ff'];
      // the beams of a Sun Lens and the hook of a Tow Hook, under the ships (ox, oy: where the view starts)
      function drawTools(ox, oy) {
        const vis = (X, Y, m) => X - ox > -m && X - ox < vw + m && Y - oy > -m && Y - oy < vh + m; // (K11-L)
        for (const s of R.ships) {
          if (s.dead) continue; const C = GS.CLS[s.cls], x = s.x - ox, y = s.y - oy;
          if (s.mn && C.moon) { const M = s.mn, p = GS.moonAt(s), px = p.x - ox, py = p.y - oy; if (px > -60 && py > -60 && px < vw + 60 && py < vh + 60) { if (!M.out) ray(x, y, M.th, C.r, hyp(px - x, py - y) - C.moon.r * M.g, 2, ['#9aa3b5', '#4a5266', '#d4dae6'], 3); else if (!calm()) { b.globalAlpha = 0.35; A.moon(b, px - M.out.vx * 0.03, py - M.out.vy * 0.03, C.moon.r - 2); b.globalAlpha = 1; } A.moon(b, px, py, C.moon.r * M.g); } } // (K11-A)
          if (s.bm) { const three = s.bm[1].lit; for (const q of s.bm) { if (!q.lit) continue; const L = C.r * 1.9, w = three ? 3 : 2 + Math.round(q.h * 3), end = Math.max(L, q.d); if (Math.max(Math.min(x, x + Math.cos(q.a) * end), Math.min(y, y + Math.sin(q.a) * end)) > Math.max(vw, vh) + 20 || Math.max(x, x + Math.cos(q.a) * end) < -20 || Math.max(y, y + Math.sin(q.a) * end) < -20) continue;
            b.globalAlpha = 0.75; ray(x, y, q.a, L, end, w, three ? PRISM[q.i + 1] : HEAT[Math.min(2, Math.floor(q.h * 3))]); b.globalAlpha = 1; ray(x, y, q.a, L, end, three ? 1 : 1 + Math.round(q.h * 1.4), q.h > 0.8 || three ? '#ffffff' : '#ffe03a');
            if (q.hit) { const hx = Math.round(x + Math.cos(q.a) * end), hy = Math.round(y + Math.sin(q.a) * end), n = 2 + Math.round(q.h * 3) + (calm() ? 0 : Math.floor(t * 20) % 2); A.disc(b, hx, hy, n, three ? PRISM[q.i + 1] : '#ff9a3a'); A.disc(b, hx, hy, Math.max(1, n - 2), '#ffffff'); } } }
          // (K11-L) Twin Moons' second moon, a Flak Wall's shells, a Web Weaver's strings, a Star Breaker's fire
          if (s.mn && C.moon && C.moon.n > 1 && !s.mn.out) { const M = s.mn, p = GS.moonAt(s, 1), px = p.x - ox, py = p.y - oy; if (px > -60 && py > -60 && px < vw + 60 && py < vh + 60) { ray(x, y, M.th + PI, C.r, hyp(px - x, py - y) - C.moon.r * M.g, 2, ['#9aa3b5', '#4a5266', '#d4dae6'], 3); A.moon(b, px, py, C.moon.r * M.g); } }
          if (s.mn && C.alt === 'saw' && s.abOn > 0 && !calm()) { const l = GS.moonLen(s); b.globalAlpha = 0.35; for (let i = 0; i < 40; i++) { const w = s.mn.th + i / 40 * PI * 2; A.P(b, x + Math.cos(w) * l, y + Math.sin(w) * l, i % 2 ? '#ffd23a' : '#c8cce0'); } b.globalAlpha = 1; }
          if (s.fw) for (const F of s.fw) { const fx = Math.round(F.x - ox), fy = Math.round(F.y - oy); A.disc(b, fx, fy, 3, '#ff8a2a'); A.disc(b, fx, fy, 1, calm() || Math.floor(t * 16) % 2 ? '#ffffff' : '#ffe03a'); }
          if (s.web) for (const [x1, y1, x2, y2] of s.web) { const d = hyp(x2 - x1, y2 - y1); if (vis((x1 + x2) / 2, (y1 + y2) / 2, d)) { b.globalAlpha = 0.8; ray(x1 - ox, y1 - oy, Math.atan2(y2 - y1, x2 - x1), 0, d, 1, calm() || Math.floor(t * 8) % 2 ? '#ff4a6a' : '#c81a3a'); b.globalAlpha = 1; } }
          if (s.tr) for (const q of s.tr) { const f = (R.t - q.t) / C.trail.life; if (f < 1 && vis(q.x, q.y, 8)) A.R(b, Math.round(q.x - ox) - 1, Math.round(q.y - oy) - 1, f < 0.3 ? 3 : 2, f < 0.3 ? 3 : 2, f < 0.25 ? '#ffe03a' : f < 0.6 ? '#ff8a2a' : '#9a3a1a'); }
          if (s.fs) { const F = s.fs, fx = Math.round(F.x - ox), fy = Math.round(F.y - oy), k = hyp(F.vx, F.vy) || 1; for (let i = 1; i <= 4; i++) A.P(b, Math.round(fx - F.vx / k * i * 2), Math.round(fy - F.vy / k * i * 2), i < 3 ? '#ffd23a' : '#9a6a3a'); A.disc(b, fx, fy, 3, '#ff8a2a'); A.disc(b, fx, fy, 1, calm() || Math.floor(t * 16) % 2 ? '#ffffff' : '#ffe03a'); } // (K11-C) a Flak Shell in flight
          if (s.hook) { const H = s.hook, hx = H.x - ox, hy = H.y - oy, a = Math.atan2(hy - y, hx - x), d = hyp(hx - x, hy - y), ro = H.on ? (H.on.hull != null ? GS.CLS[H.on.cls].r : H.on.r) : 0, end = Math.max(C.r, d - ro);
            if (!H.in) ray(x, y, a, C.r, end, 2, ['#9aa3b5', '#4a5266', '#d4dae6'], 2);
            const ex = x + Math.cos(a) * end, ey = y + Math.sin(a) * end; if (!H.in) for (const k of [-1, 1]) for (let i = 0; i < 5; i++) { const u = i * 1.6, v = k * (1 + Math.sin(i / 4 * PI) * 3.4); A.R(b, Math.round(ex + Math.cos(a) * u - Math.sin(a) * v) - 1, Math.round(ey + Math.sin(a) * u + Math.cos(a) * v) - 1, 2, 2, i > 3 ? '#ffffff' : '#ffc04a'); } }
        }
      }
      // what a ship's move looks like while it lasts (x, y: on the screen)
      function drawAlt(s, x, y) {
        const id = GS.CLS[s.cls].alt, r = GS.CLS[s.cls].r, dots = (n, rr, col, sp, k) => { for (let i = 0; i < n * (k == null ? 1 : k); i++) { const a = (k == null ? t * sp : -PI / 2) + i / n * PI * 2; A.P(b, x + Math.cos(a) * rr, y + Math.sin(a) * rr, col); } }, still = calm() ? 0 : 1;
        if (s.hook && s.hook.in && s.hook.on) { const o = s.hook.on, ship = o.hull != null, ro = (ship ? GS.CLS[o.cls].r : o.r) + 4, ox = o.x - s.x, oy = o.y - s.y, k = Math.max(0, 1 - s.hook.t / (GS.holdTime(s) * (ship ? 1 : GS.ALT.reel.rock))); for (let i = 0; i < 24 * k; i++) { const a = -PI / 2 + i / 24 * PI * 2; A.P(b, x + ox + Math.cos(a) * ro, y + oy + Math.sin(a) * ro, '#ffc04a'); } } // (K10-U) how long the claw still holds it
        if (s.slowT > 0) { b.globalAlpha = 0.3; b.fillStyle = '#9ae8ff'; b.beginPath(); b.arc(x, y, r + 2, 0, PI * 2); b.fill(); b.globalAlpha = 1; dots(6, r + 4, '#ffffff', 1 * still); }
        if (id === 'over' && s.abOn > 0) { dots(10, r + 3, '#ffd23a', 6 * still); dots(10, r + 4, '#ff9a3a', -5 * still); }
        else if (id === 'shell' && s.abOn > 0) { b.globalAlpha = 0.25; b.fillStyle = '#ffd890'; b.beginPath(); b.arc(x, y, r + 5, 0, PI * 2); b.fill(); b.globalAlpha = 1; for (let i = 0; i < 6; i++) { const a0 = i / 6 * PI * 2, a1 = a0 + PI / 3; for (let k = 0; k < 8; k++) A.P(b, x + (Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * k / 8) * (r + 6), y + (Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * k / 8) * (r + 6), k % 4 ? '#ffd890' : '#ffffff'); } }
        else if ((id === 'charge' || id === 'nova' || id === 'sunburst') && s.ch > 0) { dots(24, r + 5, s.ch >= 1 ? (Math.floor(t * 10) % 2 && still ? '#ffffff' : '#ffd23a') : '#9ad8ff', 0, s.ch); if (id === 'charge') { const n = r + 5, w = Math.round(1 + s.ch * 2), px = Math.round(x + Math.cos(s.a) * n), py = Math.round(y + Math.sin(s.a) * n); A.R(b, px - (w >> 1), py - (w >> 1), w, w, '#ffffff'); } }
        else if (id === 'scope' && s.alt && s === R.you) for (let i = 2; i < 30; i++) { b.globalAlpha = 0.7 - i * 0.02; A.P(b, x + Math.cos(s.a) * (r + i * 5), y + Math.sin(s.a) * (r + i * 5), '#ff5a5a'); } // a dotted line where it shoots
        else if (id === 'defend' && s.split) { let n = 0; for (const d of R.drones) if (d.own === s.id && d.hp > 0) n++; b.globalAlpha = 0.35; dots(30, Math.max(r + GS.ALT.defend.ring, n * GS.DRONE.gap * 1.15 / (PI * 2)), '#9ad8ff', 0.3 * still); } // (K11-C: as wide as the ring the drones keep)
        else if (id === 'mirror' && s.split && s === R.you && s.aimX != null) { const p = Math.round(2 * x - (s.aimX - cam.x)), q = Math.round(2 * y - (s.aimY - cam.y)); for (const [i, j] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, 0], [2, 0], [0, -2], [0, 2]]) A.P(b, p + i, q + j, '#e8c0ff'); } // where the other half goes
        b.globalAlpha = 1;
      }
      function events() {
        const Y = R.you; if (!said.alt && R.t > 1 && !Y.dead) { said.alt = true; sayAlt(); } // (K10-T)
        for (const e of R.events) {
          if (e.k === 'level') levelFx(e.id); // (K9-X)
          if (e.k === 'level' && e.id === Y.id) { // (K10-L) LEVEL MARK on the crosshair; and at level 50 the border opens
            const was = e.from || e.lvl - 1; if (GS.levelMarks(GS.markOpts(opts(), 'level').when, was, e.lvl, GS.options(Object.assign({}, Y, { lvl: e.lvl })).length > GS.options(Object.assign({}, Y, { lvl: was })).length)) hitMark('level', { lvl: e.lvl, pts: GS.freePts(Y) });
            if (areaOf(Y.lvl) === 2 && freed < 2) { freed = 2; banner = { s: 'THE DEEP BELT IS OPEN!', sub: 'FLY THROUGH THE OUTER BELT TO GET THERE', col: '#d89aff', t: 0 }; [392, 523, 784, 1046].forEach((f, i) => tone(f, 0.2, 'triangle', 0.05, { delay: i * 0.1 })); if (!said.deep) { said.deep = true; ctx.say('Level ' + GS.DEEP.lvl + '! The deep belt is open to you. The best rocks of all are there.'); } } // (K10-V)
            else if (freed < 1 && areaOf(Y.lvl)) { freed = 1; banner = { s: 'THE BORDER IS OPEN!', sub: 'FLY PAST IT TO THE OUTER BELT', col: '#ffd23a', t: 0 }; [392, 523, 784].forEach((f, i) => tone(f, 0.2, 'triangle', 0.05, { delay: i * 0.1 })); if (!said.outer) { said.outer = true; ctx.say('You can leave the map now. The outer belt is full of rich asteroids.'); } }
          }
          if (e.k === 'pierce') { if (nearYou(e.x, e.y)) puff(e.x, e.y, 4, ['#9affff', '#fff'], 60, 0.2); continue; }
          if (e.k === 'shot') { if (e.id === Y.id && sndT <= 0) { tone(e.big ? 300 : 520, 0.04, 'square', 0.025); sndT = 0.05; } }
          else if (e.k === 'hit') { if (nearYou(e.x, e.y)) puff(e.x, e.y, 2, ['#fff', '#ffd890'], 40, 0.15); }
          else if (e.k === 'rock') {
            puff(e.x, e.y, e.rk === 'comet' ? 26 : GS.ROCKS[e.rk].r >= 8 ? 14 : 7, ROCKCOL[e.rk] || GS.ROCKS[e.rk].pal, e.rk === 'comet' ? 90 : 50, 0.5);
            if (e.by === Y.id) { const wh = GS.markOpts(opts(), 'kill').when; if ((wh === 'all' || (wh === 'big' && GS.ROCKS[e.rk].hp >= 90)) && !(MK.kill.t < 0.4 && MK.kill.i && MK.kill.i.ship)) hitMark('kill', { xp: e.xp, name: GS.ROCKS[e.rk].name }); // (K10-L)
              pops.push({ x: e.x, y: e.y, s: '+' + e.xp, t: 0, col: '#ffd23a' }); tone(e.rk === 'comet' ? 880 : 700, 0.06, 'triangle', 0.04); if (e.rk === 'comet') { ctx.achieve('comet'); tone(1320, 0.2, 'triangle', 0.05, { delay: 0.06 }); } }
          }
          else if (e.k === 'pop') { // (K9-W) names come with the event: a bot can leave the same moment
            const T = GS.cols(teamOf(e.id, e.team)); puff(e.x, e.y, 22, [T[1], T[2], '#fff', '#ffd890'], 90, 0.7); if (wear.pop && (e.by === Y.id || e.id === Y.id)) popAt(parts, wear.pop, e.x, e.y); // (K10-S)
            if (nearYou(e.x, e.y)) { hiss(0.25, 0.08, 600); tone(150, 0.2, 'sawtooth', 0.04); }
            if (e.by === Y.id) { hitMark('kill', { ship: true, xp: e.prize, name: e.name, n: Y.pops }); ctx.achieve('pop'); if (e.how === 'ram') ctx.achieve('ram'); pops.push({ x: e.x, y: e.y - 8, s: 'POPPED ' + String(e.name || 'A SHIP').toUpperCase() + '! +' + e.prize, t: 0, col: '#fff' }); bump(0.15); }
            if (e.bounty) { if (e.by === Y.id) { banner = { s: 'THE BOUNTY IS YOURS!', sub: '+' + big(e.bounty) + ' XP ON TOP', col: '#ffd23a', t: 0 }; [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'square', 0.04, { delay: i * 0.09 })); } else if (e.byName) feed.push({ s: e.byName.toUpperCase() + ' GOT THE BOUNTY', col: '#ffd23a', t: 0 }); } // (K10-V)
            if (e.id === Y.id) { chipN = C ? 0 : e.chips || 0; if (chipN) { P.chips(chipN); saveMatch(); } /* (K10-S) */ popBy = e.byName ? 'POPPED BY ' + e.byName.toUpperCase() + (e.byBot ? ' (BOT)' : '') : 'POPPED BY A ROCK'; if (e.byCop) popBy = 'CAUGHT BY ' + (/^Army/.test(e.byName) ? 'THE SPACE ARMY' : /^SWAT/.test(e.byName) ? 'SPACE SWAT' : 'THE SPACE POLICE'); bump(0.5); tone(110, 0.5, 'sawtooth', 0.06); }
          }
          else if (e.k === 'level' && e.id === Y.id) {
            tone(660, 0.08, 'triangle', 0.04); tone(880, 0.1, 'triangle', 0.04, { delay: 0.07 });
            pops.push({ x: Y.x, y: Y.y - 14, s: 'LEVEL ' + e.lvl, t: 0, col: '#9ad8ff' });
            if (e.lvl >= GS.GROWN) ctx.achieve('max');
          }
          else if (e.k === 'branchReady' && e.id === Y.id) { tone(523, 0.12, 'triangle', 0.05); tone(784, 0.18, 'triangle', 0.05, { delay: 0.1 }); if (!said['br' + Y.lvl]) { said['br' + Y.lvl] = true; ctx.say('A new ship is ready: pick one at the top left.'); } }
          else if (e.k === 'branch' && e.id === Y.id) {
            puff(Y.x, Y.y, 16, ['#9ad8ff', '#fff', '#3aa8ff'], 70, 0.5); tone(523, 0.1, 'square', 0.04); tone(659, 0.1, 'square', 0.04, { delay: 0.08 }); tone(1046, 0.2, 'square', 0.04, { delay: 0.16 });
            pops.push({ x: Y.x, y: Y.y - 14, s: GS.CLS[e.cls].name.toUpperCase(), t: 0, col: '#fff' }); sayAlt();
            if (!e.stay && !e.swap && GS.CLS[e.cls].from === 'spark') ctx.achieve('branch'); if (!e.swap && GS.CLS[e.cls].at >= 30) ctx.achieve('bloom'); // (K10-P: staying at 30 gives a level 30 ship too)
          }
          else if (e.k === 'split' && e.id === Y.id) { pops.push({ x: Y.x, y: Y.y - 14, s: !e.on ? 'DRONES TOGETHER' : e.alt === 'mirror' ? 'MIRROR: BOTH SIDES' : e.alt === 'defend' ? 'ALL DRONES DEFEND' : 'HALF GUARD YOU, HALF ATTACK', t: 0, col: '#e8c0ff' }); tone(e.on ? 660 : 440, 0.07, 'triangle', 0.04); tone(e.on ? 880 : 330, 0.08, 'triangle', 0.04, { delay: 0.06 }); } // (K10-F)
          else if (e.k === 'alt') altShow(e, e.id === Y.id); // (K10-T)
          // (K11-C) a Flak Shell bursts; a thrown rock or ship smashes into something; a wanted ship took a wormhole
          else if (e.k === 'flakPop') { if (nearYou(e.x, e.y)) { const me = e.id === Y.id; waves.push({ x: e.x, y: e.y, r: e.r, t: 0, col: '#ffd23a' }); puff(e.x, e.y, 20, ['#ff8a2a', '#ffd23a', '#ffffff'], 150, 0.4); hiss(0.22, me ? 0.08 : 0.04, 700); tone(110, 0.22, 'sawtooth', me ? 0.05 : 0.025, { slide: -50 }); if (me) bump(0.25); } }
          else if (e.k === 'slam') { if (nearYou(e.x, e.y)) { const me = e.id === Y.id; puff(e.x, e.y, e.big ? 14 : 8, ['#ffc04a', '#d4dae6', '#ffffff'], 110, 0.35); tone(e.big ? 90 : 140, 0.16, 'square', me ? 0.05 : 0.025, { slide: -40 }); if (me) { bump(e.big ? 0.25 : 0.12); pops.push({ x: e.x, y: e.y - 8, s: 'SMASH!', t: 0, col: '#ffc04a' }); } } }
          else if (e.k === 'copHole' && e.id === Y.id) { banner = e.n ? { s: 'THE POLICE FOLLOW YOU!', sub: e.n + ' CAME THROUGH THE WORMHOLE AFTER YOU', col: '#ff6a6a', t: 0 } : { s: 'THE POLICE LOST YOU!', sub: 'STAY OUT OF TROUBLE AND YOUR STARS FADE', col: '#7affa0', t: 0 }; }
          // (K11-A) mines, moons, hiding and wormholes
          else if (e.k === 'boom') { if (nearYou(e.x, e.y)) { waves.push({ x: e.x, y: e.y, r: e.r, t: 0, col: '#ff9a3a' }); puff(e.x, e.y, 16, ['#ff8a2a', '#ffd23a', '#ffffff'], 130, 0.45); if (sndT <= 0) { hiss(0.2, 0.06, 600); tone(120, 0.18, 'sawtooth', 0.035, { slide: -50 }); sndT = 0.06; } } }
          else if (e.k === 'moonHit') { if (nearYou(e.x, e.y)) { puff(e.x, e.y, 6 + Math.round(6 * Math.min(1, e.f)), ['#c8cce0', '#ffffff', '#ffd890'], 90, 0.3); if (e.id === Y.id && sndT <= 0) { tone(140, 0.1, 'square', 0.04, { slide: -40 }); sndT = 0.06; } } }
          else if (e.k === 'droneBomb') { if (nearYou(e.x, e.y)) { waves.push({ x: e.x, y: e.y, r: e.r, t: 0, col: '#e8c0ff' }); puff(e.x, e.y, 8, ['#a86aff', '#ffffff', '#ffd23a'], 90, 0.35); if (sndT <= 0) { tone(150, 0.12, 'square', 0.03, { slide: -40 }); sndT = 0.06; } } } // (K11-L)
          else if (e.k === 'hail') { if (nearYou(e.x, e.y) && !low()) puff(e.x, e.y, 3, ['#ffe03a', '#ffffff'], 60, 0.2); }
          else if (e.k === 'moonGone') { if (nearYou(e.x, e.y)) puff(e.x, e.y, 14, ['#c8cce0', '#8a8fa8', '#ffffff'], 60, 0.5); }
          else if (e.k === 'fakeGone') { if (nearYou(e.x, e.y)) puff(e.x, e.y, 14, ['#8a7ad0', '#c8b8ff', '#ffffff'], 60, 0.5); }
          else if (e.k === 'hid') { if (e.id === Y.id) { pops.push({ x: Y.x, y: Y.y - 14, s: 'HIDDEN', t: 0, col: '#c8b8ff' }); tone(520, 0.12, 'sine', 0.025, { slide: -160 }); } }
          else if (e.k === 'ambush') { if (nearYou(e.x, e.y)) puff(e.x, e.y, 10, ['#c8b8ff', '#ffffff'], 90, 0.3); if (e.id === Y.id) pops.push({ x: Y.x, y: Y.y - 14, s: 'AMBUSH!', t: 0, col: '#c8b8ff' }); }
          else if (e.k === 'hole') { if (!said.hole) { said.hole = true; ctx.say('Two wormholes opened. Fly into one and you come out of the other. Look for the colourful dots on the map.'); } if (!banner) banner = { s: 'WORMHOLES!', sub: 'TWO OPENED. SEE THE MAP', col: '#c890ff', t: 0 }; else feed.push({ s: 'WORMHOLES!', col: '#c890ff', t: 0 }); tone(262, 0.4, 'sine', 0.04, { slide: 260 }); }
          else if (e.k === 'holeShut') { for (const q of e.ends) if (nearYou(q.x, q.y)) puff(q.x, q.y, 18, GS.HOLE.cols.concat('#ffffff'), 60, 0.6); }
          else if (e.k === 'worm') {
            for (const [x, y] of [[e.x0, e.y0], [e.x, e.y]]) if (e.id === Y.id || nearYou(x, y)) puff(x, y, 24, GS.HOLE.cols.concat('#ffffff'), 90, 0.6);
            if (e.id === Y.id) { cam.x = e.x - vw / 2; cam.y = e.y - vh / 2; tone(220, 0.35, 'sine', 0.05, { slide: 700 }); hiss(0.25, 0.04, 1600); if (e.small) { banner = { s: e.z === 2 ? 'YOU ARE IN THE DEEP BELT!' : 'YOU ARE IN THE OUTER BELT!', sub: 'YOU CAN STAY UNTIL YOU LEAVE', col: e.z === 2 ? '#d89aff' : '#ffd23a', t: 0 }; if (!said.worm) { said.worm = true; ctx.say('The wormhole took you past the border. You can stay until you leave this area. Look out, the ships here are big.'); } } else pops.push({ x: e.x, y: e.y - 14, s: 'WORMHOLE!', t: 0, col: '#c890ff' }); }
          }
          else if (e.k === 'hookOn' || e.k === 'hookIn') { // (K10-U)
            const me = e.id === Y.id || e.of === Y.id, on = e.k === 'hookOn'; if (me || nearYou(e.x, e.y)) puff(e.x, e.y, on ? 8 : 12, ['#ffc04a', '#ffffff', '#9aa3b5'], 70, 0.3);
            if (me) { tone(on ? 620 : 180, 0.08, 'square', 0.04); tone(on ? 930 : 120, 0.1, 'square', 0.03, { delay: 0.05 }); } if (on && e.of === Y.id) { pops.push({ x: Y.x, y: Y.y - 14, s: 'HOOKED!', t: 0, col: '#ffc04a' }); bump(0.15); }
          }
          else if (e.k === 'hookOff') { if (e.id === Y.id) { tone(330, 0.07, 'triangle', 0.03, { slide: -120 }); if (e.miss) pops.push({ x: e.x, y: e.y, s: 'MISS', t: 0, col: '#9aa3b5' }); } else if (e.of === Y.id && !Y.dead) pops.push({ x: Y.x, y: Y.y - 14, s: 'FREE!', t: 0, col: '#7affa0' }); }
          else if (e.k === 'altReady') { if (e.id === Y.id && !Y.dead) tone(880, 0.06, 'sine', 0.03); }
          else if (e.k === 'altFull') { if (e.id === Y.id) tone(1175, 0.08, 'sine', 0.035); }
          else if (e.k === 'slow') { if (nearYou(e.x, e.y)) puff(e.x, e.y, 12, ['#9ae8ff', '#ffffff', '#5ac8ff'], 50, 0.5); if (e.id === Y.id) pops.push({ x: Y.x, y: Y.y - 14, s: 'FROZEN: SLOW', t: 0, col: '#9ae8ff' }); }
          else if (e.k === 'stat' && e.id === Y.id) tone(990, 0.04, 'square', 0.03);
          else if (e.k === 'full' && e.id === Y.id) fullNews(e.i); // (K10-P)
          else if (e.k === 'dearer') { if (e.id === Y.id) fullNews(e.i, true, e); } // (K10-S)
          else if (e.k === 'boost' && e.id === Y.id) { hiss(0.18, 0.05, 1400); tone(330, 0.12, 'sawtooth', 0.02, { slide: 660 }); }
          else if (e.k === 'boostOut' && e.id === Y.id) tone(220, 0.08, 'square', 0.025);
          else if (e.k === 'mend' && e.id === Y.id) { tone(520, 0.12, 'sine', 0.03); tone(780, 0.14, 'sine', 0.03, { delay: 0.08 }); pops.push({ x: Y.x, y: Y.y - 12, s: '+ HEALING', t: 0, col: '#7affa0' }); }
          else if (e.k === 'mended' && e.id === Y.id) { tone(880, 0.1, 'sine', 0.03); tone(1175, 0.16, 'sine', 0.03, { delay: 0.08 }); pops.push({ x: Y.x, y: Y.y - 12, s: 'FULL HEALTH', t: 0, col: '#7affa0' }); }
          else if (e.k === 'spawn' && e.id === Y.id) { popBy = ''; tone(440, 0.1, 'triangle', 0.04); tone(660, 0.12, 'triangle', 0.04, { delay: 0.08 }); }
          else if (e.k === 'comet') { tone(220, 0.4, 'sine', 0.04); if (!said.comet) { said.comet = true; ctx.say('A Comet Core is streaking across the belt!'); } }
          else if (e.k === 'loot') { pops.push({ x: e.x, y: e.y - 6, s: '+' + e.n + ' ' + GS.MATS[e.mat].name.toUpperCase(), t: 0, col: GS.MATS[e.mat].col }); }
          else if (e.k === 'full') { if (t - fullT > 2) { fullT = t; pops.push({ x: e.x, y: e.y - 14, s: 'HOLD FULL - SELL AT THE STATION', t: 0, col: '#ff9aa8' }); tone(220, 0.12, 'square', 0.03); } }
          else if (e.k === 'base') { earn(GS.CHIPS.camp.base, e.x, e.y - 30); saveCamp(); pops.push({ x: e.x, y: e.y - 18, s: 'BASE DOWN +' + e.cr + ' CR', t: 0, col: '#ffe890' }); puff(e.x, e.y, 40, ['#ff8a2a', '#ffd23a', '#fff'], 120, 0.9); banner = { s: e.name.toUpperCase() + ' DESTROYED', sub: '+' + e.cr + ' CR  ' + Object.keys(e.parts).map((k) => '+' + e.parts[k] + ' ' + GS.PARTS[k].short).join(' '), col: '#ffd23a', t: 0 }; tone(196, 0.3, 'sawtooth', 0.05); tone(784, 0.2, 'square', 0.04, { delay: 0.2 }); }
          else if (e.k === 'boss') { earn(e.first ? GS.CHIPS.camp.boss : GS.CHIPS.camp.again, e.x, e.y - 30); saveCamp(); ctx.achieve('boss'); puff(e.x, e.y, 60, ['#ff3aff', '#ffd23a', '#fff'], 150, 1.1); banner = { s: e.name.toUpperCase() + ' IS BEATEN!', sub: (e.first ? 'A TROPHY!  ' : '') + '+' + e.cr + ' CR  ' + Object.keys(e.parts).map((k) => '+' + e.parts[k] + ' ' + GS.PARTS[k].short).join(' '), col: '#ffb0ff', t: 0 }; [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'square', 0.05, { delay: i * 0.12 })); if (e.first) ctx.say('You beat ' + e.name + '! The trophy is yours.'); }
          else if (e.k === 'jobDone') { banner = { s: 'JOB DONE', sub: 'CLAIM YOUR PAY AT HAVEN STATION', col: '#7affa0', t: 0 }; tone(880, 0.1, 'square', 0.04); tone(1318, 0.18, 'square', 0.04, { delay: 0.1 }); }
          else if (e.k === 'bounty') { pops.push({ x: e.x, y: e.y - 18, s: '+' + e.cr + ' CR BOUNTY', t: 0, col: '#ffe890' }); tone(1175, 0.1, 'square', 0.04, { delay: 0.1 }); }
          else if (e.k === 'lost') { if (e.haz) popBy = popBy.replace('POPPED BY A ROCK', 'LOST IN A ' + GS.HAZARDS[e.haz].name.toUpperCase()); if (e.n) popBy += ' - HOLD LOST (' + e.n + ')'; }
          else if (e.k === 'haz') { tone(180, 0.2, 'sawtooth', 0.03); if (!said['hz' + e.haz]) { said['hz' + e.haz] = true; ctx.say('A ' + GS.HAZARDS[e.haz].name + '! ' + { storm: 'It slows you down.', static: 'It drains your boost.', flare: 'It burns your hull. Get out!', rift: 'It pulls you in, and its middle burns.' }[e.haz]); } } // (K8-F)
          else if (e.k === 'wreck') { ctx.achieve('wreck'); earn(GS.CHIPS.camp.wreck[GS.campCell(e.x, e.y).tier] || GS.CHIPS.camp.wreck[1], e.x, e.y - 30); saveCamp(); const W = GS.WRECKS[e.i]; puff(e.x, e.y, 24, ['#ffd23a', '#b8b0a0', '#fff'], 60, 0.7); pops.push({ x: e.x, y: e.y - 18, s: '+' + e.cr + ' CR +' + e.xp + ' XP ' + Object.keys(e.parts).map((k) => '+' + e.parts[k] + ' ' + GS.PARTS[k].short).join(' '), t: 0, col: '#ffe890' }); banner = { s: 'SALVAGED: ' + W.name.toUpperCase(), sub: 'LOG: ' + W.log, col: '#ffd23a', t: 0 }; tone(659, 0.1, 'square', 0.04); tone(988, 0.16, 'square', 0.04, { delay: 0.1 }); }
          else if (e.k === 'gate') { saveCamp(); banner = { s: 'JUMP GATE LIT', sub: 'FLY INTO ANY LIT GATE TO JUMP BETWEEN THEM', col: '#9ad8ff', t: 0 }; [392, 523, 784].forEach((f, i) => tone(f, 0.14, 'triangle', 0.04, { delay: i * 0.08 })); }
          else if (e.k === 'jump') { cam.x = e.x - vw / 2; cam.y = e.y - vh / 2; parts = []; puff(e.x, e.y, 30, ['#9ad8ff', '#fff', '#3aa8ff'], 90, 0.6); tone(220, 0.3, 'sine', 0.05, { slide: 880 }); }
          else if (e.k === 'won') { ctx.achieve('chart'); earn(GS.CHIPS.camp.won, Y.x, Y.y - 20); saveCamp(); banner = { s: 'THE EXPLORER LOG IS FULL!', sub: 'YOU FINISHED THE CAMPAIGN  +' + e.cr + ' CR', col: '#7affa0', t: 0 }; [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'square', 0.05, { delay: i * 0.12 })); ctx.say('The Explorer Log is full: you finished the Campaign! Keep flying as long as you like.'); }
          else if (e.k === 'area') { const B = GS.BIOMES[e.biome]; banner = { s: B.name.toUpperCase(), sub: e.tier ? 'DANGER ' + e.tier + (e.first ? ' - NEW AREA' : '') : 'SAFE - HAVEN STATION IS HERE', col: B.tint, t: 0 }; if (e.first) tone(392, 0.2, 'triangle', 0.04); }
          else if (e.k === 'outOpen' && e.z === 2) { if (Y.lvl < GS.DEEP.lvl && GS.reach(R, Y)) { banner = { s: 'THE DEEP BORDER IS OPEN!', sub: e.n + ' LEVEL ' + GS.DEEP.lvl + ' SHIPS OUT HERE: YOU CAN GET IN', col: '#d89aff', t: 0 }; [392, 523, 784].forEach((f, i) => tone(f, 0.2, 'triangle', 0.05, { delay: i * 0.1 })); } } // (K10-V)
          else if (e.k === 'outShut' && e.z === 2) { if (Y.lvl < GS.DEEP.lvl && GS.reach(R, Y)) { banner = { s: 'THE DEEP BORDER IS SHUT AGAIN', sub: Y.pass === 2 ? 'YOU CAN STAY IN THERE UNTIL YOU LEAVE' : 'IT OPENS FOR YOU AT LEVEL ' + GS.DEEP.lvl, col: Y.pass === 2 ? '#9ad8ff' : '#ff9aa8', t: 0 }; tone(330, 0.2, 'triangle', 0.04); } }
          else if (e.k === 'outOpen') { if (Y.lvl < GS.OUT.lvl) { banner = { s: 'THE BORDER IS OPEN!', sub: e.n + ' BIG SHIPS IN HERE: YOU CAN GET OUT', col: '#ffd23a', t: 0 }; [392, 523, 784].forEach((f, i) => tone(f, 0.2, 'triangle', 0.05, { delay: i * 0.1 })); if (!said.open) { said.open = true; ctx.say('There are many big ships here, so the border is open for everyone. Fly past it to get away from them.'); } } } // (K10-P)
          else if (e.k === 'outShut') { if (Y.lvl < GS.OUT.lvl) { banner = { s: 'THE BORDER IS SHUT AGAIN', sub: Y.pass ? 'YOU CAN STAY OUT. COME IN AND YOU STAY IN' : 'IT OPENS FOR YOU AT LEVEL ' + GS.OUT.lvl, col: Y.pass ? '#9ad8ff' : '#ff9aa8', t: 0 }; tone(330, 0.2, 'triangle', 0.04); } }
          else if (e.k === 'mergeSoon') { banner = { s: 'ANOTHER UNIVERSE IS NEAR', sub: 'MERGING IN ' + e.s + ' SECONDS', col: '#e8c0ff', t: 0 }; tone(196, 0.5, 'sine', 0.05); tone(294, 0.5, 'sine', 0.04, { delay: 0.25 }); } // (K9-L)
          else if (e.k === 'merge') {
            banner = { s: 'UNIVERSES MERGED!', sub: e.n + ' BOTS JOIN' + (e.gone ? ', THE ' + e.gone + ' WEAKEST LEAVE' : ': ' + e.ships + ' SHIPS NOW'), col: '#ffb0ff', t: 0 }; bump(0.4); mergeFx = calm() ? 0 : 1;
            for (const id of e.ids) { const s = R.byId[id]; if (s) puff(s.x, s.y, 20, ['#ffb0ff', '#9ad8ff', '#fff'], 80, 0.8); }
            [196, 294, 392, 587].forEach((f, i) => tone(f, 0.3, 'triangle', 0.05, { delay: i * 0.1 }));
            if (!said.merge) { said.merge = true; ctx.say('Two universes merged: new bots of every level, and a bigger belt. MERGE on the menu sets how often.'); }
          }
          else if (e.k === 'leave') { feed.push({ s: e.name.toUpperCase() + ' LEFT', col: '#a8b4dc', t: 0 }); if (!e.dead) puff(e.x, e.y, 10, ['#9ad8ff', '#fff'], 40, 0.5); }
          else if (e.k === 'join') { feed.push({ s: e.name.toUpperCase() + ' (BOT) FLEW IN', col: R.byId[e.id] ? nameCol(R.byId[e.id]) : '#ffffff', t: 0 }); puff(e.x, e.y, 12, ['#9ad8ff', '#fff'], 50, 0.5); }
          // (K10-S) the police, (K10-V) with stars: for you big words, about bots a line of news
          else if (e.k === 'crime') { if (e.id === Y.id) { pops.push({ x: Y.x, y: Y.y - 22, s: 'CRIME! ' + e.left + ' MORE FOR THE NEXT STAR', t: 0, col: '#ff9aa8' }); tone(740, 0.12, 'square', 0.04); tone(494, 0.18, 'square', 0.04, { delay: 0.13 }); } }
          else if (e.k === 'fair') { const s = R.byId[e.of]; if (s) { pops.push({ x: Y.x, y: Y.y - 22, s: s.name.toUpperCase() + ' HIT YOU: FAIR GAME', t: 0, col: '#7affa0' }); if (!said.fair) { said.fair = true; ctx.say('A small ship hit you first. Popping it is no crime until ' + GS.POLICE.self + ' seconds after its last hit.'); } } } // (K10-Z)
          else if (e.k === 'star') { if (e.id === Y.id) {
            if (e.up) { pops.push({ x: Y.x, y: Y.y - 22, s: e.n + (e.n > 1 ? ' STARS!' : ' STAR!'), t: 0, col: '#ffd23a' }); tone(880, 0.1, 'square', 0.04); tone(1175, 0.16, 'square', 0.04, { delay: 0.1 }); if (!said.star) { said.star = true; ctx.say('A crime gave you a star. Popping ships ' + GS.POLICE.gap + ' or more levels below you, or the police, gives you more. Fly out of their sight to get away.'); } }
            else if (!e.n) { banner = { s: 'ALL CLEAR!', sub: 'YOUR LAST STAR IS GONE', col: '#7affa0', t: 0 }; [523, 659, 784].forEach((f, i) => tone(f, 0.14, 'triangle', 0.04, { delay: i * 0.09 })); } else { pops.push({ x: Y.x, y: Y.y - 22, s: 'A STAR IS GONE', t: 0, col: '#7affa0' }); tone(587, 0.14, 'triangle', 0.04); } } }
          else if (e.k === 'wanted') { const s = R.byId[e.id]; if (e.id === Y.id) { if (e.on) { banner = { s: 'THERE IS A BOUNTY ON YOU!', sub: 'EVERY BOT WANTS THE PRIZE: ' + big(e.xp) + ' XP', col: '#ffd23a', t: 0 }; ctx.say('Five stars! There is a bounty on you, and every bot can see where you are. Get away from the police to lose it.'); } }
            else if (s && e.on) { feed.push({ s: 'BOUNTY ON ' + s.name.toUpperCase() + ': ' + big(e.xp) + ' XP', col: '#ffd23a', t: 0 }); tone(1046, 0.1, 'triangle', 0.03); if (!said.bounty) { said.bounty = true; ctx.say('There is a bounty on ' + s.name + '. Look for the gold star on the map, and pop that ship for a lot of XP.'); } } }
          else if (e.k === 'raidSoon' || e.k === 'raidMore') { const F = GS.FORCES[e.force].name; if (e.id === Y.id) { if (!GS.hasBounty(Y) || !banner || banner.t > 1) banner = { s: F + (e.k === 'raidMore' ? ' IS COMING TOO!' : ' IS COMING!'), sub: 'HERE IN ' + e.s + ' SECONDS. FIGHT OR GET AWAY', col: '#ff5a5a', t: 0 }; siren(); } else if (e.k === 'raidSoon') { const s = R.byId[e.id]; if (s) feed.push({ s: 'POLICE AFTER ' + s.name.toUpperCase(), col: '#ff9aa8', t: 0 }); } }
          else if (e.k === 'raid') { if (e.id === Y.id) { banner = { s: GS.FORCES[e.force].name + ' IS HERE!', sub: e.n + (e.n > 1 ? ' SHIPS' : ' SHIP') + '. GET AWAY AND HIDE', col: '#ff5a5a', t: 0 }; siren(); } }
          else if (e.k === 'waveBeat') { if (e.id === Y.id) { banner = { s: 'YOU BEAT THEM ALL!', sub: 'MORE COME IN ' + e.s + ' SECONDS', col: '#7affa0', t: 0 }; [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'square', 0.04, { delay: i * 0.1 })); } else { const s = R.byId[e.id]; if (s) feed.push({ s: s.name.toUpperCase() + ' BEAT THE POLICE', col: '#7affa0', t: 0 }); } }
          else if (e.k === 'copOff') puff(e.x, e.y, 14, ['#4a8aff', '#ff4a5a', '#fff'], 60, 0.6);
          else if (e.k === 'raidEnd') { if (e.id === Y.id && e.how === 'lost') { banner = { s: 'THEY LOST YOU!', sub: 'NO NEW CRIMES, AND YOUR STARS GO AWAY', col: '#7affa0', t: 0 }; [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'square', 0.04, { delay: i * 0.1 })); } }
          else if (e.k === 'crash') { if (nearYou(e.x, e.y) && sndT <= 0) { hiss(0.05, 0.03, 900); sndT = 0.08; } }
        }
        R.events.length = 0;
        // (K10-P) WHEN: WHEN I CAN also tells you each time you have the points for a step past full
        const go = !Y.dead && Y.st.some((_, i) => GS.isFull(Y, i) && GS.statCost(Y, i) <= GS.freePts(Y)); if (go && !couldGo && !fullN && GS.fullOpts(opts()).when === 'can') fullNews(Y.st.findIndex((_, i) => GS.isFull(Y, i)), true); couldGo = go;
      }
      /* ---------- (K10-P) FULL STAT NEWS ---------- */
      let fullN = null, fullSaid = {}, couldGo = false; // what it says now ({ L: lines, t }), what it has told you this round, could you pay for a step
      function fullNews(i, again, dear) { // dear (K10-S): this stat's price went up (the event)
        const O = GS.fullOpts(opts()); if (!O.on || (O.when === 'first' && fullSaid.any)) return;
        const key = 's' + i; if (!again && fullSaid[key]) return; fullSaid[key] = fullSaid.any = true;
        fullN = { L: dear ? GS.dearText(O.look, GS.STATS[i].short || GS.STATS[i].name, dear.cost, R.you.st[i] + GS.over(R.you, i)) : GS.fullText(O.look, GS.STATS[i].name, GS.statCost(R.you, i)), t: 0 }; markSnd(O.snd);
        if (!said.full) { said.full = true; const q = GS.COST.slice(1).map(([n, p]) => p + ' stat points from point ' + n).join(', and '); ctx.say(dear && !GS.isFull(R.you, i) ? 'A stat costs more from here on: ' + q + '.' : 'A stat is full. You can keep upgrading it. A point costs ' + q + '.'); }
      }
      function drawFull(g0, cx0, top) { // top: [left, right] free at the top of the screen; it goes there when it fits, else under the banner and the board
        const O = GS.fullOpts(opts()), show = ed && ed.sel === 'full'; if (!show && (!fullN || !O.on || ed)) return;
        const L = show ? GS.fullText(O.on ? O.look : 'two', 'Power', GS.COST[1][1]) : fullN.L, w = Math.max(...L.map((s) => A.tw(s))) + 12, h = 5 + L.length * 9, fit = top[1] - top[0] >= w, y = fit ? (HO.hXpAt === 'top' ? 40 : 13) + copH : banner ? 74 : 67; cx0 = Math.round(Math.max(top[0] + w / 2, fit ? Math.min(top[1] - w / 2, cx0) : cx0));
        const g = piece('full', cx0 - w / 2, y, w, h); g.globalAlpha = show ? 1 : Math.max(0, Math.min(1, (GS.FULL.times[O.time] - fullN.t) * 2));
        box(g, 'full', cx0 - w / 2, y, w, h, false, true); L.forEach((s, j) => A.text(g, s, cx0, y + 3 + j * 9, j ? '#ffffff' : O.css, { a: 'c' })); g.globalAlpha = 1;
      }

      /* ---------- a step ---------- */
      function smart() { // a stat point spent for you: the build that suits your ship
        const C = GS.baseOf(R.you.cls), order = GS.BUILDS[GS.CLS[C].build ? GS.CLS[C].build /* (K10-X) */ : GS.CLS[C].spikes ? 'rammer' : GS.CLS[C].drones ? 'drones' : (C === 'rail' || GS.CLS[C].from === 'rail') ? 'sniper' : 'gunner'].st;
        const tot = R.you.st.reduce((a, x) => a + x, 0);
        const f = GS.freePts(R.you), can = (i) => R.you.st[i] < GS.statMax(R.you, i) && GS.statCost(R.you, i) <= f; // (K11-A) (one you can pay for)
        for (let k = 0; k < order.length * 2; k++) { const i = order[(tot + k) % order.length]; if (can(i)) return i; }
        const left = R.you.st.findIndex((v, i) => can(i)); if (left >= 0) return left; if (R.you.st.some((v, i) => v < GS.statMax(R.you, i))) return null;
        for (const i of order) if (GS.over(R.you, i) <= GS.over(R.you, order[0]) && GS.statCost(R.you, i) < Infinity) return i; // (K10-P) all full: on with the best ones
        return null;
      }
      function play(dt) {
        if (!C && R && !R.over && (matchT -= dt) <= 0) { matchT = 10; saveMatch(); } // (K9-M) every 10 s
        if (inp.wasPressed('auto')) { auto = !auto; tone(auto ? 880 : 440, 0.05, 'square', 0.03); }
        if (!inp.isDown('fire')) noFire = false;
        // (K8-N) the mouse wheel: down zooms out a step, up zooms back in (kept in the save); the middle of the view stays put
        if (inp.mouse.wheel && inp.mouse.inside) { const i = Math.max(0, Math.min(GS.ZOOM.steps.length - 1, zStep() + Math.sign(inp.mouse.wheel)));
          if (i !== zStep()) { const cx = cam.x + vw / 2, cy = cam.y + vh / 2; P.opt('zoom', i); zoomed(); cam.x = cx - vw / 2; cam.y = cy - vh / 2; tone(520 + i * 90, 0.04, 'square', 0.025); } }
        layout();
        if (press()) noFire = true; holdStep(dt); if (rep) noFire = true;
        for (let i = 0; i < 7; i++) if (inp.wasPressed('st' + (i + 1))) R.ctl.spend = i;
        if (inp.wasPressed('st8')) { const k = GS.secretOf(R.you); if (k != null) R.ctl.spend = k; } // (K8-I) key 8: your ship's secret stat
        if (inp.wasPressed('smart') && GS.canSpend(R.you)) R.ctl.spend = smart();
        const ch = GS.options(R.you); BRK.forEach((k, i) => { if (inp.wasPressed(k) && ch[i] && !isStay(ch[i])) R.ctl.pick = ch[i]; }); if (inp.wasPressed('stay') && GS.stayAs(R.you)) R.ctl.pick = GS.stayAs(R.you); // (K10-P)
        if (inp.wasPressed('secret2') && GS.secretsOf(R.you).includes(GS.SI.mastery)) R.ctl.spend = GS.SI.mastery;
        const m = { x: cl(inp.mouse.x, 0, W), y: cl(inp.mouse.y, 0, H) } /* (K11-C) a mouse off the game (on another screen) aims no further than its edge */, ml = (inp.isDown('right') ? 1 : 0) - (inp.isDown('left') ? 1 : 0), mu = (inp.isDown('down') ? 1 : 0) - (inp.isDown('up') ? 1 : 0);
        const overHud = at() >= 0, ram = !!GS.CLS[R.you.cls].spikes && inp.isDown('front'); // (K10-L) a Ram ship keeps flying at the mouse, also over the HUD
        Object.assign(R.ctl, { mx: ml, my: mu, ax: cam.x + m.x * vw / W, ay: cam.y + m.y * vh / H, fire: auto && !GS.CLS[R.you.cls].cloak /* (K11-A) a Night Ray hides by not shooting */ || (inp.isDown('fire') && !noFire && !overHud), hold: inp.isDown('fire') && !noFire && !overHud, /* (K10-Z) the button itself: auto-fire does not crush */ front: inp.isDown('front') && !overHud || ram, split: inp.wasPressed('front') && !overHud, boost: inp.isDown('boost') });
        if (tAim && !R.you.dead) { const d = 400; Object.assign(R.ctl, { ax: R.you.x + tAim.x * d, ay: R.you.y + tAim.y * d, fire: true, hold: true }); } // (K11-M: the aim stick aims and shoots)
        if (inp.wasPressed('info')) { openCv('info'); return; } // (K8-J)
        if (C && inp.wasPressed('map')) { openCv('map'); return; }
        if (C && C.dockable && inp.wasPressed('dock')) { openCv('dock'); return; }
        R.bump = bumpId(); R.police = !C && copsOn(); // (K9-X, K10-S)
        { const z = Math.min(...GS.ZOOM.steps), hw = VW / z / 2 + 4, hh = VH / z / 2 + 4, cx = cam.x + vw / 2, cy = cam.y + vh / 2; R.view = { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh }; } // (K10-P) what your camera can show (zoomed all the way out): no rock grows back in there
        GS.step(R, dt);
        if (GS.front(R) === R.you && !said.front) { said.front = true; const less = Math.round((1 - GS.RACE.tax) * 100); if (!banner) banner = { s: 'YOU ARE IN FRONT!', sub: less + '% LESS XP, AND MORE BOTS WANT YOU', col: '#ffd23a', t: 0 }; ctx.say('You are in first place. The ship in front gets ' + less + '% less XP, and more bots go after it.'); } // (K10-Z)
        if (C && GS.campStep(C, dt)) saveCamp();
        if (banner) { banner.t += dt; if (banner.t > 4) banner = null; }
        if (fullN && (fullN.t += dt) > GS.FULL.times[GS.fullOpts(opts()).time]) fullN = null;
        events();
        { const q = !R.you.dead && R.you.bm && R.you.bm[0]; if (q && q.lit && sndT <= 0) { tone(150 + q.h * 260, 0.09, 'sawtooth', q.hit ? 0.014 : 0.007); sndT = 0.08; } } // (K10-U) the hum of your beam: higher when it is hot
        for (const f of feed) f.t += dt; feed = feed.filter((f) => f.t < 6).slice(-4);
        if (R.over) { finish(); return; }
        const Y = R.you, out = GS.edge(R, Y), pad = !C && R.out && GS.CLS[Y.cls].drones && out < R.far ? GS.droneReach(Y) + 20 : 0, px = Math.max(60, pad), py = Math.max(50, pad), /* (K10-V) a drone ship at a border it can't pass sees as far past it as its drones fly */ sc = Y.alt && !Y.dead && GS.CLS[Y.cls].alt === 'scope', /* (K10-T) Scope: it looks much further that way */ tx = cl(Y.x + cl((m.x * vw / W - vw / 2) * (sc ? 0.8 : 0.2), sc ? -vw * 0.4 : -30, sc ? vw * 0.4 : 30) - vw / 2, -px - out, R.A.w - vw + px + out), ty = cl(Y.y + cl((m.y * vh / H - vh / 2) * (sc ? 0.8 : 0.2), sc ? -vh * 0.4 : -20, sc ? vh * 0.4 : 20) - vh / 2, -py - out, R.A.h - vh + py + out);
        // (K10-L) pushing on the border before it is open: say what opens it
        freed = Math.min(freed, areaOf(Y.lvl));
        if (R.out && out < R.far) { const q = GS.CLS[Y.cls].r + 1 - out; if (!Y.dead && t - edgeT > 8 && ((Y.x < q && ml < 0) || (Y.y < q && mu < 0) || (Y.x > R.A.w - q && ml > 0) || (Y.y > R.A.h - q && mu > 0))) { edgeT = t; pops.push({ x: Y.x, y: Y.y - 14, s: 'LEVEL ' + (out ? GS.DEEP.lvl : GS.OUT.lvl) + ' OPENS THE BORDER', t: 0, col: '#ff9aa8' }); } }
        const k = calm() ? 1 : 1 - Math.pow(0.0005, dt); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
      }

      /* ---------- drawing the world ---------- */
      const nameCol = (s) => GS.cols(teamOf(s.id, s.team))[2];
      function bar(g, x, y, w, f, col) { A.R(g, x - w / 2 - 1, y - 1, w + 2, 4, A.OL); A.R(g, x - w / 2, y, w, 2, '#2a2a3a'); A.R(g, x - w / 2, y, Math.max(0, Math.round(w * f)), 2, col); }
      // (K10-P) the shield of a new ship: a ring of dots that runs out, and on your own ship the seconds left
      function shieldRing(x, y, r, f, you) {
        const n = 28, rr = r + 6, k = Math.ceil(n * Math.min(1, f)); x = Math.round(x); y = Math.round(y);
        b.globalAlpha = 0.12; b.fillStyle = '#9ae8ff'; b.beginPath(); b.arc(x, y, rr, 0, PI * 2); b.fill();
        for (let i = 0; i < n; i++) { const a = -PI / 2 + i / n * PI * 2; b.globalAlpha = i < k ? (you ? 0.95 : 0.7) : 0.2; A.P(b, x + Math.cos(a) * rr, y + Math.sin(a) * rr, i < k ? '#9ae8ff' : '#5a7aa0'); }
        b.globalAlpha = 1; if (you) A.text(b, 'SHIELD ' + Math.max(1, Math.ceil(Math.min(1, f) * GS.ROUND.shield)), x, y + rr + 3, '#9ae8ff', { a: 'c' });
      }
      function drawWorld(cam) {
        const ox = Math.round(cam.x), oy = Math.round(cam.y), AR = R.A, see = (x, y, m) => x - ox > -m && x - ox < vw + m && y - oy > -m && y - oy < vh + m;
        A.space(b, ox, oy, vw, vh);
        if (R.camp) { // (K8-C) each area's biome tints space
          const K = GS.CAMP;
          for (let cy = Math.floor(oy / K.cell.h); cy <= Math.floor((oy + vh) / K.cell.h); cy++) for (let cx = Math.floor(ox / K.cell.w); cx <= Math.floor((ox + vw) / K.cell.w); cx++) {
            if (cx < 0 || cy < 0 || cx >= K.n || cy >= K.n) continue;
            const A2 = GS.campCell((cx + 0.5) * K.cell.w, (cy + 0.5) * K.cell.h);
            b.globalAlpha = A2.biome === 'haven' ? 0.08 : 0.14; b.fillStyle = GS.BIOMES[A2.biome].tint; b.fillRect(cx * K.cell.w - ox, cy * K.cell.h - oy, K.cell.w, K.cell.h); b.globalAlpha = 1;
          }
          if (see(R.home.x, R.home.y, 40)) { A.station(b, R.home.x - ox, R.home.y - oy, t); if (C && C.at && C.at.kind === 'haven' && Math.floor(t * 3) % 2 === 0) for (let i = 0; i < 40; i++) { const a = i * PI / 20; A.P(b, R.home.x - ox + Math.cos(a) * GS.CAMP.dock, R.home.y - oy + Math.sin(a) * GS.CAMP.dock, '#ffd23a'); } }
          if (C) { // (K8-F) hazards, outposts, gates and derelicts
            for (const h of C.haz) if (see(h.x, h.y, h.r)) {
              const H = GS.HAZARDS[h.k], hx = h.x - ox, hy = h.y - oy;
              b.globalAlpha = 0.1; b.fillStyle = H.col; b.beginPath(); b.arc(hx, hy, h.r, 0, PI * 2); b.fill();
              if (H.core) { b.globalAlpha = 0.18; b.beginPath(); b.arc(hx, hy, h.r * H.core, 0, PI * 2); b.fill(); }
              b.globalAlpha = 0.7; const n = Math.round(h.r / 3), sp = h.k === 'rift' ? -0.5 : 0.15;
              for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + t * sp; if (i % 2) A.P(b, hx + Math.cos(a) * h.r, hy + Math.sin(a) * h.r, H.col); }
              for (let i = 0; i < 14; i++) { const k = (i * 0.618 + t * (h.k === 'rift' ? -0.25 : 0.12)) % 1, a = i * 2.4 + (h.k === 'storm' ? t * 0.9 : 0), r = h.k === 'rift' ? h.r * k : h.r * (0.2 + ((i * 0.37) % 0.8)); A.P(b, hx + Math.cos(a) * r, hy + Math.sin(a) * r + (h.k === 'flare' ? -k * 10 : 0), H.col); }
              b.globalAlpha = 1;
            }
            for (const p of C.posts) if (see(p.x, p.y, 30)) { A.outpost(b, p.x - ox, p.y - oy, t, GS.BIOMES[p.biome].tint); if (C.at && C.at.id === p.id && C.at.kind === 'post' && Math.floor(t * 3) % 2 === 0) for (let i = 0; i < 40; i++) { const a = i * PI / 20; A.P(b, p.x - ox + Math.cos(a) * GS.CAMP.dock, p.y - oy + Math.sin(a) * GS.CAMP.dock, '#7affa0'); } }
            for (const g of C.gates) if (see(g.x, g.y, 30)) A.gate(b, g.x - ox, g.y - oy, t, GS.gateLit(C.S, g.id), GS.BIOMES[g.biome].tint);
            for (const w of C.wrecks) if (see(w.x, w.y, 20)) { A.derelict(b, w.x - ox, w.y - oy, w.a, t, C.S.wrecks.includes(w.i));
              if (C.salv && C.salv.i === w.i) { const f = C.salv.t / GS.CAMP.wreck.time, n = 32; for (let i = 0; i < n * f; i++) { const a = -PI / 2 + i / n * PI * 2; A.P(b, w.x - ox + Math.cos(a) * 20, w.y - oy + Math.sin(a) * 20, '#ffd23a'); } } }
          }
        }
        // outside the belt: dark red haze and a dotted edge. (K10-L) once you may leave, that is the end of the outer belt, and the
        // border itself is just a gold dotted line
        const free = GS.edge(R, R.you);
        if (free) {
          const x0 = -free - ox, y0 = -free - oy, x1 = AR.w + free - ox, y1 = AR.h + free - oy, far = 'rgba(60,8,24,0.55)';
          if (free > R.out) { // (K10-V) the deep belt: a violet glow past its border
            const a0 = cl(-R.out - ox, 0, vw), b0 = cl(-R.out - oy, 0, vh), a1 = cl(AR.w + R.out - ox, 0, vw), b1 = cl(AR.h + R.out - oy, 0, vh), glow = 'rgba(96,40,170,0.16)';
            if (a0 > 0) A.R(b, 0, 0, a0, vh, glow); if (a1 < vw) A.R(b, a1, 0, vw - a1, vh, glow); if (b0 > 0) A.R(b, a0, 0, a1 - a0, b0, glow); if (b1 < vh) A.R(b, a0, b1, a1 - a0, vh - b1, glow);
          }
          if (x0 > 0) A.R(b, 0, 0, x0, vh, far); if (x1 < vw) A.R(b, x1, 0, vw - x1, vh, far); if (y0 > 0) A.R(b, Math.max(0, x0), 0, Math.min(vw, x1) - Math.max(0, x0), y0, far); if (y1 < vh) A.R(b, Math.max(0, x0), y1, Math.min(vw, x1) - Math.max(0, x0), vh - y1, far);
          const line = (xa, ya, xb, yb, c) => { for (let x = Math.max(xa, (ox % 4 ? -(((ox % 4) + 4) % 4) : 0)); x < Math.min(xb, vw); x += 4) for (const y of [ya, yb]) if (y >= 0 && y < vh) A.R(b, x, y, 2, 1, c); for (let y = Math.max(ya, (oy % 4 ? -(((oy % 4) + 4) % 4) : 0)); y < Math.min(yb, vh); y += 4) for (const x of [xa, xb]) if (x >= 0 && x < vw) A.R(b, x, y, 1, 2, c); };
          line(x0, y0, x1, y1, '#ff5a7a'); line(-ox, -oy, AR.w - ox, AR.h - oy, '#ffd23a'); if (free > R.out) line(-R.out - ox, -R.out - oy, AR.w + R.out - ox, AR.h + R.out - oy, '#d89aff');
        } else {
        b.fillStyle = 'rgba(60,8,24,0.55)';
        if (ox < 0) b.fillRect(0, 0, -ox, vh); if (ox + vw > AR.w) b.fillRect(AR.w - ox, 0, ox + vw - AR.w, vh);
        if (oy < 0) b.fillRect(Math.max(0, -ox), 0, Math.min(vw, AR.w - ox) - Math.max(0, -ox), -oy); if (oy + vh > AR.h) b.fillRect(Math.max(0, -ox), AR.h - oy, Math.min(vw, AR.w - ox) - Math.max(0, -ox), oy + vh - AR.h);
        b.fillStyle = '#ff5a7a';
        for (let x = Math.max(0, ox - (ox % 4)); x < Math.min(AR.w, ox + vw); x += 4) { if (oy <= 0) b.fillRect(x - ox, -oy, 2, 1); if (oy + vh >= AR.h) b.fillRect(x - ox, AR.h - oy, 2, 1); }
        for (let y = Math.max(0, oy - (oy % 4)); y < Math.min(AR.h, oy + vh); y += 4) { if (ox <= 0) b.fillRect(-ox, y - oy, 1, 2); if (ox + vw >= AR.w) b.fillRect(AR.w - ox, y - oy, 1, 2); }
        }
        for (const P of R.holes) for (const e of P.ends) if (see(e.x, e.y, 30)) { const k = Math.min(1, P.t / GS.HOLE.open, (P.life - P.t) / 1.2); A.hole(b, e.x - ox, e.y - oy, calm() ? 0 : t, Math.max(0, k), GS.HOLE.cols); } // (K11-A)
        for (const r of R.rocks) {
          if (!see(r.x, r.y, 40)) continue;
          if (r.met) A.tail(b, r.x - ox, r.y - oy, Math.atan2(r.vy, r.vx), r.k); // (K10-F)
          A.rock(b, r.x - ox, r.y - oy, r.k === 'comet' ? Math.atan2(r.vy, r.vx) : r.a, r.k);
          if (r.hp < r.max) bar(b, r.x - ox, r.y - oy + r.r + 4, r.k === 'comet' ? 18 : r.r >= 8 ? 14 : 10, r.hp / r.max, r.k === 'comet' ? '#ff9a3a' : '#4ae07a');
        }
        for (const d of R.drones) if (see(d.x, d.y, 8)) { A.drone(b, d.x - ox, d.y - oy, d.a, teamOf(d.own, d.team)); if (d.g && d.own === R.you.id && GS.CLS[R.you.cls].alt !== 'defend') { const gx = Math.round(d.x - ox), gy = Math.round(d.y - oy); for (const [i, j] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) { A.P(b, gx + i, gy + j, '#ffffff'); A.P(b, gx + i - Math.sign(i), gy + j, '#9ad8ff'); A.P(b, gx + i, gy + j - Math.sign(j), '#9ad8ff'); } } } // (K10-F) corners round the ones that guard you
        for (const q of R.shots) if (see(q.x, q.y, 6)) if (q.trap) A.mine(b, q.x - ox, q.y - oy, t, teamOf(q.own, q.team), q.n); else A.shot(b, q.x - ox, q.y - oy, teamOf(q.own, q.team), q.r, q.max ? q.hp / q.max : 1);
        drawTools(ox, oy); // (K10-U)
        for (const s of R.ships) {
          // (K11-A) a decoy looks just like its ship; a hidden Night Ray is not there (a shimmer when you are very close; your own is see-through)
          if (s.fake && !s.dead && see(s.fake.x, s.fake.y, 40)) { const F = s.fake; A.ship(b, F.x - ox, F.y - oy, F.a, s.cls, teamOf(s.id, s.team), !low()); if (s !== R.you && HO.hNames) A.text(b, s.name.toUpperCase(), F.x - ox, F.y - oy - GS.CLS[s.cls].r - 12, nameCol(s), { a: 'c' }); if (s === R.you) A.text(b, 'DECOY', F.x - ox, F.y - oy - GS.CLS[s.cls].r - 12, '#c8b8ff', { a: 'c' }); }
          if (s !== R.you && s.hid >= 1 && !s.dead) { if (hyp(s.x - R.you.x, s.y - R.you.y) < (GS.CLS[s.cls].cloak || GS.CLS.nightRay.cloak).near && see(s.x, s.y, 40)) { b.globalAlpha = 0.3; A.ship(b, s.x - ox, s.y - oy, s.a, s.cls, teamOf(s.id, s.team), false); b.globalAlpha = 1; } continue; }
          if (s.dead || !see(s.x, s.y, 40)) continue;
          if (s.hid > 0) b.globalAlpha = s === R.you ? 1 - 0.6 * s.hid : 1 - s.hid;
          if (s.shield > 0 && s.shield < 2 && Math.floor(t * 12) % 2) b.globalAlpha = 0.45; // (K10-P) it blinks only when the shield is nearly gone
          if (GS.CLS[s.cls].alt === 'ghosts' && s.abOn > 0) { const gap = GS.ALT.ghosts.gap; b.globalAlpha = 0.35 * b.globalAlpha; for (const d of [-1, 1]) A.ship(b, s.x - ox - Math.sin(s.a) * gap * d, s.y - oy + Math.cos(s.a) * gap * d, s.a, s.cls, teamOf(s.id, s.team), false); b.globalAlpha = s.hid > 0 ? (s === R.you ? 1 - 0.6 * s.hid : 1 - s.hid) : 1; } // (K11-L) Ghost Fleet
          const hop = s.up ? Math.sin((1 - s.up.t / s.up.T) * PI) * 22 : 0; if (hop) { b.globalAlpha = 0.45; A.disc(b, Math.round(s.x - ox), Math.round(s.y - oy) + 2, GS.CLS[s.cls].r - 1, '#05060f'); b.globalAlpha = 1; } // (K11-L) in the air: its shadow on the ground
          A.ship(b, s.x - ox, s.y - oy - hop, s.a, s.cls, teamOf(s.id, s.team), (hyp(s.vx, s.vy) > 25 && !low()) || s.boosting);
          if (s === R.you && wear.hat) A.hat(b, s.x - ox, s.y - oy, GS.CLS[s.cls].r, wear.hat); // (K10-S)
          if (s.cop) { const lx = Math.round(s.x - ox), ly = Math.round(s.y - oy); A.R(b, lx - 4, ly - 1, 3, 3, copCol(s.id)); A.R(b, lx + 2, ly - 1, 3, 3, copCol(s.id + 1)); } // police lights
          b.globalAlpha = 1; drawAlt(s, Math.round(s.x - ox), Math.round(s.y - oy)); // (K10-T)
          const r = GS.CLS[s.cls].r, mh = GS.maxHull(s);
          if (s.shield > 0) shieldRing(s.x - ox, s.y - oy, r, s.shield / GS.ROUND.shield, s === R.you);
          const mend = s.mending && s.hull < mh - 0.5, glow = mend && Math.floor(t * 4) % 2 === 0;
          if (s.hull < mh - 0.5) bar(b, s.x - ox, s.y - oy + r + 5, 16, s.hull / mh, glow ? '#b8ffc8' : mend ? '#7affa0' : s.hull / mh < 0.3 ? '#ff5a5a' : '#4ae07a');
          if (mend) { A.R(b, Math.round(s.x - ox) - 12, Math.round(s.y - oy) + r + 4, 1, 3, '#7affa0'); A.R(b, Math.round(s.x - ox) - 13, Math.round(s.y - oy) + r + 5, 3, 1, '#7affa0'); } // a + next to the bar
          if (mend) for (const p of pluses) if (p.id === s.id) { const a = Math.max(0, 1 - p.t / 0.9); b.globalAlpha = a; A.R(b, Math.round(s.x - ox + p.dx), Math.round(s.y - oy + p.dy - p.t * 14) - 1, 1, 3, '#7affa0'); A.R(b, Math.round(s.x - ox + p.dx) - 1, Math.round(s.y - oy + p.dy - p.t * 14), 3, 1, '#7affa0'); b.globalAlpha = 1; }
          // (K7-X) your boost fuel: a thin blue bar under you when it is not full (red-ish when too low to start a boost)
          if (s === R.you && s.fuel < GS.boostMax(s) - 0.01) { const w = 16, f = s.fuel / GS.boostMax(s), yy = Math.round(s.y - oy) + r + (s.hull < mh - 0.5 ? 9 : 5), xx = Math.round(s.x - ox - w / 2);
            A.R(b, xx - 1, yy - 1, w + 2, 3, A.OL); A.R(b, xx, yy, Math.round(w * f), 1, s.fuel < GS.BOOST.start ? '#c86a6a' : '#9ad8ff'); }
          // (K10-T) the rest before your next special move: a gold bar that fills up, under the others
          { const K = GS.altOf(s.cls); if (s === R.you && K && K.cd && s.abT > 0) { const yy = Math.round(s.y - oy) + r + 5 + (s.hull < mh - 0.5 ? 4 : 0) + (s.fuel < GS.boostMax(s) - 0.01 ? 4 : 0), xx = Math.round(s.x - ox - 8); A.R(b, xx - 1, yy - 1, 18, 3, A.OL); A.R(b, xx, yy, Math.round(16 * cl(1 - s.abT / GS.altRest(s), 0, 1)), 1, '#ffd23a'); } }
          // (K9-X) its level sits right under its name
          const lv = s !== R.you && (HO.hLevels === 'both' || HO.hLevels === 'names');
          if (s !== R.you && HO.hNames) A.text(b, s.name.toUpperCase(), s.x - ox, s.y - oy - r - (lv ? 20 : 12), nameCol(s), { a: 'c' });
          const un = GS.uniMark(R, s, HO.uni); if (un) { const w = s !== R.you && HO.hNames ? A.tw(s.name.toUpperCase()) / 2 + 10 : 3; A.uni(b, s.x - ox - w, s.y - oy - r - (lv ? 20 : 12), un); } // (K10-F) it came from another universe
          if (lv) A.text(b, 'LV ' + s.lvl, s.x - ox, s.y - oy - r - 12, '#ffe890', { a: 'c' });
          // (K10-V) the stars of a ship the police want (yours are in the HUD), and the prize on it when there is a bounty
          if (s === R.you && s.hook && s.hook.in && s.hook.on.hull != null && !s.grab) { const up = s.hook.on.y > s.y, hy = s.y - oy + (up ? -r - 22 : r + 12); A.text(b, 'HOLD ' + KP.input.label('fire', ID).toUpperCase(), s.x - ox, hy, '#ffc04a', { a: 'c' }); A.text(b, 'TO CRUSH', s.x - ox, hy + 9, '#ffc04a', { a: 'c' }); } // (K10-Z) on the side where the claw is not
          if (s !== R.you && !R.camp && !s.cop && R.you.lvl - s.lvl >= GS.POLICE.gap && GS.mayPop(R, R.you, s)) A.text(b, 'FAIR GAME ' + Math.ceil(GS.POLICE.self - (R.t - R.you.fair[s.id])), s.x - ox, s.y - oy + GS.CLS[s.cls].r + 12, '#7affa0', { a: 'c' }); // (K10-Z) it started it
          { const n = s === R.you || R.camp ? 0 : GS.stars(s); if (n) { const y = s.y - oy - r - (HO.hNames ? (lv ? 28 : 20) : lv ? 20 : 12); A.badges(b, s.x - ox, y, n, n); if (GS.hasBounty(s)) A.text(b, 'BOUNTY ' + big(GS.bountyFor(s)), s.x - ox, y - 9, '#ffd23a', { a: 'c' }); } }
        }
        for (const w of waves) { const k = w.t / 0.4, rr = w.r * (0.2 + 0.8 * Math.sqrt(k)), n = Math.round(rr * 2); b.globalAlpha = 1 - k; for (let i = 0; i < n; i++) { const a = i / n * PI * 2; A.R(b, w.x - ox + Math.cos(a) * rr, w.y - oy + Math.sin(a) * rr, 2, 2, i % 2 ? w.col : '#ffffff'); } b.globalAlpha = 1; } // (K10-T)
        drawFx(ox, oy);
        drawParts(b, parts, ox, oy);
        // (K10-S) the police after you that you can't see: an arrow at the edge for each
        if (!R.camp && !R.you.dead) for (const s of R.ships) if (s.cop === R.you.id && !see(s.x, s.y, -4)) {
          const a = Math.atan2(s.y - oy - vh / 2, s.x - ox - vw / 2), c = copCol(s.id), ax = cl(vw / 2 + Math.cos(a) * vw * 0.32, 8, vw - 8), ay = cl(vh / 2 + Math.sin(a) * vh * 0.32, 8, vh - 8);
          for (let i = 0; i < 5; i++) for (let j = -i; j <= i; j++) A.P(b, ax + Math.cos(a) * (5 - i) - Math.sin(a) * j * 0.8, ay + Math.sin(a) * (5 - i) + Math.cos(a) * j * 0.8, i === 4 || Math.abs(j) === i ? A.OL : c); }
        // (K8-C) far from the station: an arrow at the edge of the screen points home
        if (R.camp && !R.you.dead && !see(R.home.x, R.home.y, -10)) {
          const Y = R.you, a = Math.atan2(R.home.y - Y.y, R.home.x - Y.x), ax = cl(Y.x - ox + Math.cos(a) * 70, 8, vw - 8), ay = cl(Y.y - oy + Math.sin(a) * 50, 8, vh - 8);
          A.P(b, ax + Math.cos(a) * 3, ay + Math.sin(a) * 3, '#ffd23a'); A.R(b, ax - 1, ay - 1, 3, 3, '#ffd23a'); A.P(b, ax - Math.cos(a) * 3, ay - Math.sin(a) * 3, '#c89a1a');
        }
        if (mergeFx > 0 && !ed) { // (K9-L) a soft flash and two pixel rings that open from the middle
          b.globalAlpha = mergeFx * 0.25; A.R(b, 0, 0, vw, vh, '#c890ff'); b.globalAlpha = mergeFx;
          for (const [d, c] of [[0, '#ffb0ff'], [0.2, '#9ad8ff']]) { const rr = Math.max(0, 1 - mergeFx - d) * vw * 0.7; if (rr < 4) continue; const n = Math.round(rr * 2); for (let i = 0; i < n; i++) { const w = i / n * PI * 2; A.R(b, vw / 2 + Math.cos(w) * rr, vh / 2 + Math.sin(w) * rr, 2, 2, c); } }
          b.globalAlpha = 1;
        }
        const told = []; for (const p of pops) { b.globalAlpha = Math.max(0, 1 - p.t / 1.4);
          const x = p.x - ox, y = p.y - oy - 10, w = A.tw(p.s) / 2;
          if (see(p.x, p.y, 0)) A.text(b, p.s, x, y - p.t * 10, p.col, { a: 'c' });
          else { // (K10-D) something you got off screen: told at the edge, with an arrow that way
            const ex = cl(x, w + 12, vw - w - 12), a = Math.atan2(y - cl(y, 16, vh - 20), x - ex), dn = y > vh / 2 ? -9 : 9; let ey = cl(y, 16, vh - 20);
            for (let i = 0; i < 8 && told.some((q) => Math.abs(q[0] - ex) < q[2] + w + 4 && Math.abs(q[1] - ey) < 9); i++) ey += dn; told.push([ex, ey, w]); // (one under the other, never on top)
            A.text(b, p.s, ex, ey, p.col, { a: 'c' });
            const side = x < 0 ? -1 : x > vw ? 1 : 0, ax = side ? ex + side * (w + 6) : ex, ay = side ? ey + 3 : ey + (Math.sin(a) < 0 ? -5 : 12);
            for (let i = 0; i < 4; i++) for (let j = -i; j <= i; j++) A.P(b, side ? ax + side * (3 - i) : ax + j, side ? ay + j : ay + (Math.sin(a) < 0 ? -1 : 1) * (3 - i), p.col); }
          b.globalAlpha = 1; }
      }

      /* ---------- the HUD (drawn in its own HW x HH picture, then laid over the world) ---------- */
      let boardH = 61, copH = 0; // (K10-S) how high the board is, and how far the police line pushes the news under it down
      function drawHud(cam) {
        const chipNow = chipN, popNow = popBy;
        const g = hb, Y = R.you, o = at(), cx0 = HW / 2, bLv = !C && (HO.hLevels === 'both' || HO.hLevels === 'board'), tight = HW < 260, BW = bLv && !tight ? 126 : 104; // (K9-X) the board is wider with levels on it; on a BIG HUD it would cover your ship, so there the names are cut short instead
        g.clearRect(0, 0, HW, HH); for (const id of EL) if (pk[id]) pk[id].on = false; A.setSmall(hudSmall()); // (K11-B)
        // the branch picker
        const ch = ed ? (ed.sel !== 'picker' ? [] : GS.options(Y).length ? GS.options(Y) : ['twin', 'rail', 'hive', 'ram']) : GS.options(Y); // (K9-L: on the CUSTOMIZE screen it shows when you pick it; K11-B: with four ships, also when yours has none to pick)
        if (ch.length && !Y.dead) {
          const rh = rowH(ch.length), g = piece('picker', 2, 2, PKW, 14 + ch.length * rh);
          box(g, 'picker', 2, 2, PKW, 14 + ch.length * rh, lit(true), true);
          A.text(g, 'PICK A SHIP!', 8, 5, '#ffd23a');
          ch.forEach((c, i) => { // (the rows are drawn from the choices, so they still show while the HUD screen is open)
            const st = isStay(c), low5 = rh < 20, q = { x: 4, y: 14 + i * rh, w: PKW - 4, h: rh - 1, pick: c }, hot = o >= 0 && !ed && btns[o].pick === c;
            A.R(g, q.x, q.y, q.w, q.h, hot ? (st ? '#5a4a1a' : '#2a3a6a') : st ? '#3a3014' : '#1c2446'); if (hot) { A.R(g, q.x, q.y, q.w, 1, '#ffd23a'); A.R(g, q.x, q.y + q.h - 1, q.w, 1, '#ffd23a'); }
            A.ship(g, q.x + 12, q.y + rh / 2, -0.5, q.pick, wear.paint || 0, false);
            A.text(g, GS.CLS[q.pick].name.toUpperCase(), q.x + (low5 ? 34 : 30), q.y + (low5 ? 4 : 3), st ? '#ffd23a' : '#ffffff');
            A.text(g, low5 ? pickKey(ch, i) : '[' + pickKey(ch, i) + ']' + (st ? ' STAY' : ''), q.x + (low5 ? 25 : 30), q.y + (low5 ? 4 : 11), st ? '#c8b060' : '#8a92c0', { sh: null }); // (K10-P) gold: keep the ship you have, better
          });
        }
        // the stats (bottom left)
        const free = GS.freePts(Y), can = GS.canSpend(Y), sOn = shown('stats', statsOn()), sy = HH - SPH() - 1, sx = SX(), W2 = pw(), look = HO.hStatLook;
        const boardLeft = !C && HO.hBoard && sOn && HO.hSide === 'right' && !moved('stats') && !moved('board') && sy < Math.ceil(39 / HZ) + 13 + Math.min(6, R.ships.length) * 8 + 2;
        if (sOn) {
          const g = piece('stats', sx, sy, W2, SPH());
          box(g, 'stats', sx, sy, W2, SPH(), lit(can), true);
          A.text(g, free > 0 ? '+' + free + (free === 1 ? ' POINT' : ' POINTS') : 'STATS', sx + 5, sy + 3, free > 0 ? '#ffd23a' : '#8a92c0');
          rows().forEach((i, row) => {
            const S = GS.STATS[i], y = sy + 13 + row * 9, hot = btns.findIndex((q) => q.stat === i) === o && o >= 0;
            if (hot) A.R(g, sx + 2, y - 1, W2 - 4, 9, '#2a3a6a');
            // (K7-Y) one pip a point this ship can take: gold-edged pips are this ship's extra; a locked stat says why
            const top = GS.statMax(Y, i), base = S.only ? 0 : GS.MAXSTAT, more = GS.over(Y, i); // (K10-P) more: steps past full
            const nm = GS.statKey(i, Y) + ' ' + (S.short || S.name).toUpperCase(); // (K8-M) a long name has a short one for the panel
            A.text(g, nm, sx + 3, y, top === 0 ? '#5a6282' : GS.statCost(Y, i) <= free ? (Y.st[i] < top ? '#ffffff' : '#ffe890') : '#a8b4dc');
            // (K8-K) BARS: one bar and the points; NUMBERS: just the points
            if (look !== 'pips') { if (look === 'bars') { const bx = sx + Math.max(58, A.tw(nm) + 7), bw = Math.min(30, sx + W2 - 34 - bx); // (K9-W) the bar starts after the name, never on it
                if (bw >= 8) { A.R(g, bx, y, bw, 7, base < top ? '#8a6a20' : A.OL); A.R(g, bx + 1, y + 1, bw - 2, 5, '#2a3050'); A.R(g, bx + 1, y + 1, Math.round((bw - 2) * Y.st[i] / Math.max(1, top)), 5, S.col); } }
              A.text(g, more ? top + '+' + more : Y.st[i] + '/' + top, sx + W2 - 3, y, Y.st[i] >= top ? S.col : '#ffffff', { a: 'r', sh: null }); return; }
            const p0 = sx + Math.max(65, A.tw(nm) + 6);
            if (more) { const w = A.tw('+' + more) + 4, bw = sx + W2 - 3 - w - p0; A.R(g, p0, y, bw, 7, '#8a6a20'); A.R(g, p0 + 1, y + 1, bw - 2, 5, S.col); A.text(g, '+' + more, sx + W2 - 3, y, '#ffd23a', { a: 'r', sh: null }); return; } // (K10-P) past full: one full bar, and how far past
            const pp = p0 + top * 3 > sx + W2 - 2 ? 2 : 3; /* (K10-D) thin pips when there are many */ for (let k = 0; k < top; k++) { const xb = p0 + k * pp, gold = k >= base; if (gold) A.R(g, xb, y, pp - 1, 7, '#8a6a20'); A.R(g, xb, y + 1, pp - 1, 5, k < Y.st[i] ? S.col : gold ? '#3a3018' : '#2a3050'); }
          });
        } else if (free > 0 && HO.stats !== 'off') A.text(g, '+' + free + ' [1-8]', HO.hSide === 'right' ? HW - 3 : 3, HH - 10, '#ffd23a', { a: HO.hSide === 'right' ? 'r' : 'l' });
        // the board: you and the bots (top right, under the hub's Pause button)
        if (C) { // (K8-C) your credits and hold
          const S = C.S, bx = HW - 106, by = Math.ceil(39 / HZ), used = GS.holdUsed(S), cap = GS.holdCap(S), g = piece('board', bx, by, 104, 36); // (K9-L: with the MAP button under it)
          box(g, 'board', bx, by, 104, 24, false, true);
          A.text(g, 'CREDITS ' + big(S.cr), bx + 4, by + 3, '#ffe890');
          A.R(g, bx + 3, by + 13, 98, 8, '#1a1e38'); A.R(g, bx + 3, by + 13, Math.round(98 * used / cap), 8, used >= cap ? '#c83a3a' : '#2a7ab8');
          A.text(g, 'HOLD ' + used + '/' + cap, bx + 52, by + 13, '#ffffff', { a: 'c', sh: null });
        } else if (shown('board', HO.hBoard) && !(boardLeft && ch.length && !Y.dead)) { // (K8-K) moved top left when the stats on the right would cover it (not while you pick a ship there)
          const Bd = GS.board(R), by = boardLeft ? 14 : Math.ceil(39 / HZ);
          // (K10-S) every ship, popped ones too (they come back). How many fit: down to the map, or to the stats when those are on this side
          const oe = GS.edge(R, Y), mapTop = HH - 2 - Math.round(MW() * (R.A.h + 2 * oe) / (R.A.w + 2 * oe)), low2 = HO.hSide === 'right' && !boardLeft ? (sOn && !moved('stats') ? sy : HH - 4) : HO.hMap && !moved('map') ? mapTop : HH - 4;
          const Pl = GS.boardFit(Bd, Y, HO.hBoardN, Math.min(low2, tight ? HH - 46 : HH) - by - 2 - (R.inf && !moved('news') && !boardLeft ? 37 : 0), HW / 2 + 44 < HW - BW - 2 ? 99 : Math.floor((HH / 2 - 27 - by) / 8), Math.floor(t / 4)), rows5 = Pl.rows;
          const bw = Pl.h === 8 ? BW : Pl.cols > 1 ? 108 : 92, bx = boardLeft ? 2 : HW - bw - 2; // (narrower in small letters, so your ship stays in sight)
          boardH = 13 + Pl.lines * Pl.h + (Pl.h < 8 ? 1 : 0);
          const g = piece('board', bx, by, bw, boardH); box(g, 'board', bx, by, bw, boardH, false, true);
          A.text(g, 'BOT RIVALS' + (Pl.pages > 1 ? ' ' + (Pl.page + 1) + '/' + Pl.pages : ''), bx + bw / 2, by + 3, '#ffd23a', { a: 'c' });
          const topXp = Math.max(1, Bd[0].xp);
          if (Pl.h < 8) { // many ships: small letters, in one column or two
            const cw = Math.floor((bw - 4) / Pl.cols); A.setSmall(true);
            rows5.forEach((s, i) => {
              const cx = bx + 2 + Math.floor(i / Pl.lines) * cw, y = by + 12 + (i % Pl.lines) * 6, T = GS.cols(teamOf(s.id, s.team)), back = s.dead ? (Pl.cols > 1 ? 'IN ' : 'BACK ') + Math.max(1, Math.ceil(s.respawn)) : '';
              g.globalAlpha = s.dead ? 0.55 : 1; A.R(g, cx, y, Math.max(1, Math.round((cw - 1) * s.xp / topXp)), 6, T[0]); if (s === Y) A.R(g, cx, y, 1, 6, '#ffd23a');
              const rt = back || (Pl.cols > 1 ? (bLv ? 'L' + s.lvl : '') : (bLv ? 'L' + s.lvl + ' ' : '') + big(s.xp)), un = GS.uniMark(R, s, HO.uni), fit = cw - A.tw(rt) - 6; let nm = (Bd.indexOf(s) + 1) + ' ' + (s === Y ? 'YOU' : s.name.toUpperCase());
              if (A.tw(nm) > fit) nm = nm.split('-')[0]; while (A.tw(nm) > fit && nm.length > 3) nm = nm.slice(0, -1);
              A.text(g, nm, cx + 2, y - 1, s === Y ? '#ffffff' : un ? GS.UNI.cols[(un - 1) % GS.UNI.cols.length] : '#d8e0ff', { sh: null }); if (rt) A.text(g, rt, cx + cw - 2, y - 1, back ? '#ff9aa8' : '#ffe890', { a: 'r', sh: null }); g.globalAlpha = 1;
            });
            A.setSmall(hudSmall());
          } else rows5.forEach((s, i) => {
            const y = by + 12 + i * 8, T = GS.cols(teamOf(s.id, s.team)), back = s.dead ? 'BACK ' + Math.max(1, Math.ceil(s.respawn)) : ''; if (back) g.globalAlpha = 0.6; // (popped: it comes back)
            A.R(g, bx + 2, y - 1, Math.max(2, Math.round((BW - 4) * s.xp / topXp)), 8, T[0]);
            let nm = (Bd.indexOf(s) + 1) + ' ' + (s === Y ? 'YOU' : s.name.toUpperCase());
            const un = GS.uniMark(R, s, HO.uni); // (K10-F)
            { const fit = (un ? -10 : 0) + (back ? BW - A.tw(back) - 10 : bLv ? BW - (tight ? 36 : 40) - A.tw('L' + s.lvl) - 6 : BW - A.tw(big(s.xp)) - 10); if (A.tw(nm) > fit) nm = nm.split('-')[0]; while (A.tw(nm) > fit && nm.length > 3) nm = nm.slice(0, -1); } // (K9-X) never on the level
            A.text(g, nm, bx + 4, y, s === Y ? '#ffffff' : '#d8e0ff', { sh: null });
            if (un) A.uni(g, bx + 5 + A.tw(nm), y, un);
            if (bLv && !back) A.text(g, 'L' + s.lvl, bx + BW - (tight ? 36 : 40), y, '#ffe890', { a: 'r', sh: null });
            A.text(g, back || big(s.xp), bx + BW - 4, y, back ? '#ff9aa8' : '#ffffff', { a: 'r', sh: null }); g.globalAlpha = 1;
          });
        }
        // time left
        const left = R.len - R.t;
        if (shown('timer', HO.hTimer)) {
          const A2 = C ? C.area || GS.campCell(Y.x, Y.y) : null, s1 = C ? GS.BIOMES[A2.biome].name.toUpperCase() + (A2.tier ? '  DANGER ' + A2.tier : '') : R.inf ? 'INFINITE ' + fmt(R.t) : fmt(left);
          const c1 = C ? (A2.tier >= 3 ? '#ff9aa8' : '#ffffff') : !R.inf && left < 30 && Math.floor(t * 2) % 2 ? '#ff5a5a' : '#ffffff';
          const s2 = R.merge && R.mergeT <= 60 ? 'MERGE IN ' + fmt(R.mergeT) : ''; // (K9-L) the last minute before two universes merge
          const w = Math.max(A.tw(s1), A.tw(s2)) + 7, h = s2 ? 21 : 12, g = piece('timer', cx0 - w / 2, 0, w, h); box(g, 'timer', cx0 - w / 2, 0, w, h);
          A.text(g, s1, cx0, 3, c1, { a: 'c' }); if (s2) A.text(g, s2, cx0, 12, Math.floor(t * 2) % 2 ? '#ffb0ff' : '#e8c0ff', { a: 'c' });
        }
        // (K10-S) the police after you. (K10-V) your stars, and under them what is going on: who comes when, how many are out, or how long to stay hidden
        const smp = (id) => !!(ed && ed.sel === id); // (K11-B) a made-up one, so you see it on CUSTOMIZE HUD ELEMENTS
        const sn = smp('police') ? 2 : C || Y.dead || ed ? 0 : GS.stars(Y), Q = sn && !ed ? R.raids.find((q) => q.id === Y.id) : null; copH = 0;
        if (sn) { const F = (id) => GS.FORCES[id].name, hid = !!Q && Q.on && Q.n > 0 && Q.lost > 0, bo = GS.hasBounty(Y) ? 'BOUNTY ' + big(GS.bountyFor(Y)) + ' XP' : '';
          const s = ed ? 'SPACE POLICE IN 5' : !Q ? 'STAR GONE IN ' + Math.max(1, Math.ceil(Y.fadeT)) : !Q.on ? F(GS.forceOf(sn)) + ' IN ' + Math.ceil(Q.t) : !Q.n ? 'MORE COME IN ' + Math.max(1, Math.ceil(Q.t)) : hid ? 'STAY HIDDEN ' + Math.max(1, Math.ceil(GS.POLICE.lose[sn - 1] - Q.lost)) : F(GS.forceOf(Q.star)) + ': ' + Q.n;
          const w = Math.max(A.tw(s) + 18, A.tw(bo) + 6, 46), h = bo ? 30 : 21, y = HO.hXpAt === 'top' && HO.hScore ? 51 : R.merge && R.mergeT <= 60 && HO.hTimer ? 22 : 13, x = Math.round(cx0 - w / 2); copH = moved('police') ? 0 : y + h + 1 - (HO.hXpAt === 'top' ? 40 : 13);
          const g = piece('police', x, y, w, h); A.R(g, x, y, w, h, 'rgba(8,10,28,0.9)'); A.badges(g, cx0, y + 2, sn, 5, (!Q || hid) && !calm() && Math.floor(t * 3) % 2);
          if (Q && !hid) { A.R(g, x + 2, y + 12, 4, 5, copCol(0)); A.R(g, x + w - 6, y + 12, 4, 5, copCol(1)); } A.text(g, s, cx0, y + 11, hid || !Q ? '#7affa0' : '#ffffff', { a: 'c' }); if (bo) A.text(g, bo, cx0, y + 20, '#ffd23a', { a: 'c' }); }
        if (C && C.S.job && HO.hTimer && !banner) { const j = C.S.job, rd = GS.jobReady(C.S, j), js = rd ? 'JOB DONE - CLAIM IT AT HAVEN STATION' : 'JOB: ' + GS.jobText(j) + '  ' + GS.jobHave(C.S, j) + '/' + j.n, jw = A.tw(js) + 6, jy = Math.ceil(39 / HZ) + 39, g = piece('news', HW - jw, jy - 3, jw, 14); box(g, 'news', HW - jw, jy - 3, jw, 14); A.text(g, js, HW - 3, jy, rd ? (Math.floor(t * 2) % 2 ? '#7affa0' : '#ffffff') : '#ffe890', { a: 'r' }); } // (K8-E)
        { const B = smp('boss') ? { name: 'The Hive Queen', s: 1 } : C && R.ships.find((s) => s.foe === 'boss' && !s.dead && Math.hypot(s.x - Y.x, s.y - Y.y) < 700); if (B) { const f = B.s ? 0.6 : Math.max(0, B.hull / GS.maxHull(B)), g = piece('boss', cx0 - 81, HH - 70, 162, 16); A.text(g, B.name.toUpperCase(), cx0, HH - 70, '#ffb0ff', { a: 'c' }); A.R(g, cx0 - 81, HH - 60, 162, 6, A.OL); A.R(g, cx0 - 80, HH - 59, 160, 4, '#3a1838'); A.R(g, cx0 - 80, HH - 59, Math.round(160 * f), 4, '#ff3aff'); } } // (K8-E) a boss's health
        if (smp('alert') || C && C.inHaz && !Y.dead) { const Hz = smp('alert') ? GS.HAZARDS[Object.keys(GS.HAZARDS)[0]] : GS.HAZARDS[C.inHaz.k], ay = HO.hXpAt === 'top' && HO.hScore ? 50 : 13, aw = A.tw(Hz.warn) + 4, g = piece('alert', cx0 - aw / 2, ay - 1, aw, 9); A.text(g, Hz.warn, cx0, ay, Math.floor(t * 3) % 2 ? Hz.col : '#ffffff', { a: 'c' }); } // (K8-F)
        if (smp('salvage') || C && C.salv) { const sv = smp('salvage') ? 'SALVAGING THE ' + GS.WRECKS[0].name.toUpperCase() + ' 40%' : 'SALVAGING THE ' + GS.WRECKS[C.salv.i].name.toUpperCase() + ' ' + Math.min(99, Math.floor(C.salv.t / GS.CAMP.wreck.time * 100)) + '%', sw = A.tw(sv) + 4, g = piece('salvage', cx0 - sw / 2, HH - 83, sw, 9); A.text(g, sv, cx0, HH - 82, '#ffd23a', { a: 'c' }); }
        // (K8-C) a new area's name, big, for a moment; and the HUD's own buttons (map, dock)
        const bn = smp('banner') ? { s: 'THE BORDER IS OPEN!', sub: 'FLY PAST IT TO THE OUTER BELT', col: '#ffd23a', t: 1 } : banner;
        if (bn && (!C || ed)) { const banner = bn; // (K9-L) in a round: on a dark strip over your ship, so it reads well on top of the board or the ship picker
          const w = Math.max(A.tw(banner.s), A.tw(banner.sub)) + 12, y = Math.round(HH / 2) - 42, g = piece('banner', Math.round(cx0 - w / 2), y, w, 24); g.globalAlpha = Math.min(1, (4 - banner.t) * 2); A.R(g, Math.round(cx0 - w / 2), y, w, 24, 'rgba(6,7,15,0.88)'); A.R(g, Math.round(cx0 - w / 2), y, w, 1, banner.col); A.R(g, Math.round(cx0 - w / 2), y + 23, w, 1, banner.col);
          A.text(g, banner.s, cx0, y + 4, banner.col, { a: 'c' }); A.text(g, banner.sub, cx0, y + 13, '#d8e0ff', { a: 'c' }); g.globalAlpha = 1; }
        if (C && banner && !ed) { const by0 = HO.hXpAt === 'top' && HO.hScore ? 30 : 0, bw0 = Math.max(A.tw(banner.s), A.tw(banner.sub)) + 4, g = piece('banner', Math.round(cx0 - bw0 / 2), 25 + by0, bw0, 24); g.globalAlpha = Math.min(1, (4 - banner.t) * 2); A.text(g, banner.s, cx0, 26 + by0, banner.col, { a: 'c', s: 1 }); A.text(g, banner.sub, cx0, 40 + by0, '#d8e0ff', { a: 'c' }); g.globalAlpha = 1; }
        for (let i = 0; i < btns.length; i++) { const q = btns[i]; if (!q.hudBtn) continue; const hot = i === o;
          if (q.el === 'info') { const g = piece('info', q.x, q.y, q.w, q.h); box(g, 'info', q.x, q.y, q.w, q.h, hot, true); A.text(g, q.label, q.x + q.w / 2, q.y + 2, hot ? '#ffffff' : '#c8d0f0', { a: 'c', fit: q.w - 3, sh: null }); continue; }
          if (q.el === 'dock') { const g = piece('dock', q.x - 1, q.y - 1, q.w + 2, q.h + 2); A.R(g, q.x - 1, q.y - 1, q.w + 2, q.h + 2, A.OL); A.R(g, q.x, q.y, q.w, q.h, hot || Math.floor(t * 3) % 2 ? '#fff0a0' : '#ffd23a'); A.text(g, q.label, q.x + q.w / 2, q.y + 3, '#2a1a08', { a: 'c', fit: q.w - 3, sh: null }); continue; } // (K11-B)
          if (q.el && pk[q.el] && pk[q.el].cus) { const g = pk[q.el].g; A.panel(g, q.x, q.y, q.w, q.h, hot); A.text(g, q.label, q.x + q.w / 2, q.y + 2, hot ? '#ffffff' : '#c8d0f0', { a: 'c', fit: q.w - 3, sh: null }); continue; }
          if (q.main) { A.R(g, q.x - 1, q.y - 1, q.w + 2, q.h + 2, A.OL); A.R(g, q.x, q.y, q.w, q.h, hot || Math.floor(t * 3) % 2 ? '#fff0a0' : '#ffd23a'); A.text(g, q.label, q.x + q.w / 2, q.y + 3, '#2a1a08', { a: 'c', fit: q.w - 3, sh: null }); }
          else { A.panel(g, q.x, q.y, q.w, q.h, hot); A.text(g, q.label, q.x + q.w / 2, q.y + 2, hot ? '#ffffff' : '#c8d0f0', { a: 'c', fit: q.w - 3, sh: null }); } }
        if (smp('dock')) { const x = Math.round(HW / 2) - 35, y = HH - 58, g = piece('dock', x - 1, y - 1, 72, 14); A.R(g, x - 1, y - 1, 72, 14, A.OL); A.R(g, x, y, 70, 12, '#ffd23a'); A.text(g, 'DOCK [F]', x + 35, y + 3, '#2a1a08', { a: 'c', sh: null }); } // (K11-B)
        if (ed && !ch.length) { const g = piece('info', 2, 2, 62, 10); box(g, 'info', 2, 2, 62, 10, false, true); A.text(g, 'INFO [TAB]', 33, 4, '#c8d0f0', { a: 'c', sh: null }); } // (K9-L) the CUSTOMIZE screen has no buttons of its own here
        // (K8-B) bots coming and going (under the board)
        const news = ed ? [{ s: 'KESTREL (BOT) FLEW IN', col: '#ffb0b8' }, { s: 'VEGA-7 LEFT', col: '#a8b4dc' }] : feed;
        if (news.length) {
          const fy = HO.hBoard && !boardLeft && !moved('board') ? Math.ceil(39 / HZ) + 3 + (C ? 64 : boardH) : Math.ceil(39 / HZ), fw = Math.max(...news.map((f) => A.tw(f.s))) + 6;
          const g = piece('news', HW - fw, fy - 3, fw, 5 + news.length * 8), e = eo('news'), al = e && e.x != null && e.x < 0.34 ? 'l' : e && e.x != null && e.x < 0.67 ? 'c' : 'r'; box(g, 'news', HW - fw, fy - 3, fw, 5 + news.length * 8);
          news.forEach((f, i) => A.text(g, f.s, al === 'l' ? HW - fw + 3 : al === 'c' ? HW - fw / 2 : HW - 3, fy + i * 8, f.col, { a: al }));
        }
        // score and level (bottom middle; on a big HUD it fits between the stats and the map)
        // (K8-K) the room it has: at the bottom between the stats and the map (either side); at the top between INFO or the ship picker and the board
        const lw = sOn && !moved('stats') ? pw() + 3 : 2, rw = HO.hMap && !moved('map') ? MW() + 4 : 2;
        const room = (top) => { // [left, right] it can use; at the top it keeps clear of INFO or the picker, the board, and stats that reach that high
          if (!top) return HO.hSide === 'right' ? [rw, HW - lw] : [lw, HW - rw];
          let l = boardLeft ? BW + 4 : ch.length && !Y.dead && !moved('picker') ? PKW + 6 : 66, h = moved('board') ? HW - 2 : C ? HW - 108 : HO.hBoard && !boardLeft ? HW - BW - 4 : HW - 2;
          if (sOn && !moved('stats') && sy < 48) { if (HO.hSide === 'right') h = Math.min(h, HW - pw() - 3); else l = Math.max(l, pw() + 3); }
          return [l, h];
        };
        let topXp = HO.hXpAt === 'top', [l2, h2] = room(topXp);
        if (topXp && h2 - l2 < 84) { topXp = false; [l2, h2] = room(false); } // (K8-K) no room at the top on this screen: it stays at the bottom
        const yb = topXp ? 24 : HH - 21; // the bar's top; the XP line sits 10 above it
        let cx = cx0, bw = 130; const xm = moved('xp'), hm = moved('health'), cxN = () => { cx = cx0; bw = 130; }; if (cx - 66 < l2 || cx + 66 > h2) { cx = Math.round((l2 + h2) / 2); bw = Math.min(130, h2 - l2 - 4); }
        const cx1 = cx, bw1 = bw; // (K9-L) the room the bars have when they are where they normally are; a bar you moved is always full width
        if (shown('xp', HO.hScore)) {
          if (xm) cxN();
          const g = piece('xp', cx - bw / 2 - 2, yb - 12, bw + 4, 25); box(g, 'xp', cx - bw / 2 - 2, yb - 12, bw + 4, 25);
          const C = GS.CLS[Y.cls], x0 = GS.xpFor(Y.lvl), x1 = GS.xpFor(Y.lvl + 1), f = cl((Y.xp - x0) / Math.max(1, x1 - x0), 0, 1), bl = Math.round(cx - bw / 2), xl = (C ? 'XP ' : 'SCORE ') + Math.round(Y.xp), ll0 = 'LV ' + Y.lvl + ' ' + C.name.toUpperCase(), ll = A.tw(ll0) <= bw ? ll0 : 'LV ' + Y.lvl; // (K8-K) the ship name drops when the bar is too short for it
          if (HO.hXpLook === 'slim') { // one line of words and a thin bar
            const both = ll + '  ' + xl; A.text(g, A.tw(both) <= bw ? both : ll, cx, yb - 4, '#ffffff', { a: 'c' });
            A.R(g, bl - 1, yb + 6, bw + 2, 4, A.OL); A.R(g, bl, yb + 7, bw, 2, '#1a1e38'); A.R(g, bl, yb + 7, Math.round(bw * f), 2, '#ffd23a');
          } else if (HO.hXpLook === 'text') { // just words: the level, ship and how far to the next level
            A.text(g, ll, cx, yb - 8, '#ffffff', { a: 'c' }); const tl = xl + '  ' + Math.floor(f * 100) + '% TO LV ' + (Y.lvl + 1); A.text(g, A.tw(tl) <= bw ? tl : Math.floor(f * 100) + '% TO LV ' + (Y.lvl + 1), cx, yb + 2, '#ffd23a', { a: 'c' });
          } else {
            A.text(g, xl, cx, yb - 10, '#ffffff', { a: 'c' });
            A.R(g, bl - 1, yb - 1, bw + 2, 12, A.OL); A.R(g, bl, yb, bw, 10, '#1a1e38'); A.R(g, bl, yb, Math.round(bw * f), 10, '#c89a1a'); A.R(g, bl, yb, Math.round(bw * f), 2, '#ffd23a');
            A.text(g, ll, cx, yb + 2, '#ffffff', { a: 'c' });
          }
        }
        cx = cx1; bw = bw1;
        if (auto) A.text(g, GS.CLS[Y.cls].cloak ? 'HOLD TO SHOOT' : 'AUTO-FIRE ON', topXp ? cx0 : cx, HH - 8, '#ffd23a', { a: 'c' });
        // (K7-W) your health (hull in the code), when it is not full: how long until it heals, and when it is healing
        const mh = GS.maxHull(Y);
        if (shown('health', HO.hScore) && !Y.dead && Y.hull < mh - 0.5) {
          if (hm) cxN();
          const B = GS.BASE, bl = Math.round(cx - bw / 2), hy = topXp ? yb + 14 : HH - 42, f = Y.hull / mh, wait = B.regenWait - Y.calm;
          const mend = Y.mending, fast = mend && Y.calm > B.regenFast, glow = mend && Math.floor(t * 4) % 2 === 0;
          const g = piece('health', bl - 3, hy - 3, bw + 6, 14); box(g, 'health', bl - 3, hy - 3, bw + 6, 14);
          A.R(g, bl - 1, hy - 1, bw + 2, 10, A.OL); A.R(g, bl, hy, bw, 8, '#1a1e38');
          A.R(g, bl, hy, Math.round(bw * f), 8, mend ? (glow ? '#5ae08a' : '#3ab86a') : f < 0.3 ? '#c83a3a' : '#8a3a4a');
          const st = fast ? ' HEALING ++' : mend ? ' HEALING +' : wait > 0 ? ' HEALS IN ' + Math.ceil(wait) : '', pc = Math.floor(f * 100) + '%';
          const lab = A.tw('HEALTH ' + pc + st) <= bw - 2 ? 'HEALTH ' + pc + st : A.tw(pc + st) <= bw - 2 ? pc + st : pc; // (K8-K) just the % when even that is too long
          A.text(g, lab, cx, hy + 1, mend ? '#e8ffe8' : '#ffd8dc', { a: 'c', sh: null });
        }
        // the belt map (bottom right)
        if (shown('map', HO.hMap) && C) { // (K8-C) the space around you (2 areas wide), with the station
          const mw = MW(), mh = Math.round(mw * 35 / 46), mxx = MX(), myy = HH - 2 - mh, VWW = 2080, VHH = 1560, x0 = Y.x - VWW / 2, y0 = Y.y - VHH / 2, px = (x) => mxx + 1 + (x - x0) / VWW * (mw - 3), py = (y) => myy + 1 + (y - y0) / VHH * (mh - 3), g = piece('map', mxx, myy, mw, mh);
          box(g, 'map', mxx, myy, mw, mh, false, true);
          const inb = (x, y) => x > x0 && y > y0 && x < x0 + VWW && y < y0 + VHH;
          if (inb(R.home.x, R.home.y)) A.R(g, px(R.home.x) - 1, py(R.home.y) - 1, 3, 3, '#ffd23a');
          for (const s of R.ships) { if (s.dead || !inb(s.x, s.y)) continue; const T = GS.cols(teamOf(s.id, s.team)); A.R(g, px(s.x), py(s.y), s === Y ? 2 : 1, s === Y ? 2 : 1, T[1]); }
        } else if (shown('map', HO.hMap)) {
          const out = GS.edge(R, Y), fw = R.A.w + 2 * out, fh = R.A.h + 2 * out, mw = MW(), mh = Math.round(mw * fh / fw), mxx = MX(), myy = HH - 2 - mh, px = (x) => mxx + 1 + (x + out) / fw * (mw - 3), py = (y) => myy + 1 + (y + out) / fh * (mh - 3); // (K8-N) the round's own map size (K10-L: and the outer belt, once you may go there)
          const g = piece('map', mxx, myy, mw, mh); box(g, 'map', mxx, myy, mw, mh, false, true);
          if (out) { g.strokeStyle = '#6a5a20'; g.lineWidth = 1; const bx = Math.round(px(0)), by = Math.round(py(0)); g.strokeRect(bx + 0.5, by + 0.5, Math.round(px(R.A.w)) - bx, Math.round(py(R.A.h)) - by); }
          if (out > R.out) { g.strokeStyle = '#5a3a80'; const bx = Math.round(px(-R.out)), by = Math.round(py(-R.out)); g.strokeRect(bx + 0.5, by + 0.5, Math.round(px(R.A.w + R.out)) - bx, Math.round(py(R.A.h + R.out)) - by); } // (K10-V) the border of the deep belt
          for (const s of R.ships) { if (s.dead || (!out && GS.outside(R, s)) || (s !== Y && s.hid >= 1 && !s.fake)) continue; /* (K11-A) */ const T = GS.cols(teamOf(s.id, s.team)), q = s === Y || s.cop === Y.id ? 2 : 1; const at2 = s === Y ? s : GS.spot(s); A.R(g, px(at2.x), py(at2.y), q, q, s.cop ? copCol(s.id) : T[1]); }
          for (const P of R.holes) for (const e of P.ends) { if (!out && e.z) continue; const c = GS.HOLE.cols[calm() ? 0 : Math.floor(t * 4) % 2], x = Math.round(px(e.x)), y = Math.round(py(e.y)); A.R(g, x - 1, y - 1, 3, 3, c); A.R(g, x, y, 1, 1, '#ffffff'); } // (K11-A)
          for (const r of R.rocks) if (r.k === 'comet') A.R(g, px(r.x), py(r.y), 2, 2, '#ff9a3a');
          for (const s of R.hunted) { if (s.dead || s === Y || s.hid >= 1) continue; const x = Math.round(cl(px(s.x), mxx + 2, mxx + mw - 4)), y = Math.round(cl(py(s.y), myy + 2, myy + mh - 4)), c = calm() || Math.floor(t * 3) % 2 ? '#ffd23a' : '#fff4b0'; A.R(g, x - 1, y, 3, 1, c); A.R(g, x, y - 1, 1, 3, c); } // (K10-V) a ship with a bounty: a gold star, at the edge when it is further out
          const vx = px(cam.x), vy = py(cam.y), rw = vw / fw * (mw - 3), rh = vh / fh * (mh - 3);
          const bx = Math.max(mxx + 1, Math.round(vx)), by = Math.max(myy + 1, Math.round(vy)), bx2 = Math.min(mxx + mw - 2, Math.round(vx + rw)), by2 = Math.min(myy + mh - 2, Math.round(vy + rh)); // (K8-N) kept inside the map at the belt's edge
          g.strokeStyle = 'rgba(154,216,255,0.5)'; g.lineWidth = 1; g.strokeRect(bx + 0.5, by + 0.5, bx2 - bx, by2 - by);
        }
        drawFull(g, cx0, room(true)); // (K10-P)
        tipSeen = false; statTip(g, sOn, sy); // (on top of the rest of the HUD)
        shipTip(g); sampleTip(g); if (!tipSeen) tipK = null;
        // popped
        if (smp('popped') || Y.dead && !R.over && !ed) { const S0 = smp('popped'), chipN = S0 ? 16 : chipNow, popBy = S0 ? 'POPPED BY VEGA-7 (BOT)' : popNow, Y = S0 ? { respawn: 3 } : R.you; // (K11-B)
          const my0 = Math.round(HH / 2) - 20, ph = chipN && !C ? 43 : 32, g = piece('popped', 0, my0, HW, ph);
          A.R(g, 0, my0, HW, ph, 'rgba(6,7,15,0.7)'); if (chipN && !C) A.text(g, '+' + chipN + ' GALAXY CHIPS', cx0, my0 + 30, '#5affd8', { a: 'c' }); // (K10-S)
          A.text(g, popBy || 'POPPED', cx0, my0 + 6, '#ff9aa8', { a: 'c' });
          A.text(g, C ? 'BACK IN ' + Math.max(1, Math.ceil(Y.respawn)) + ' AT HAVEN STATION - YOU KEEP YOUR SHIP' : 'BACK IN ' + Math.max(1, Math.ceil(Y.respawn)) + (R.keep > 0 ? ' - YOU KEEP ' + Math.round(R.keep * 100) + '% OF YOUR XP' : ' - YOU START OVER AT LEVEL 1'), cx0, my0 + 19, '#d8e0ff', { a: 'c' });
        }
      }

      // (K7-W) point at a stat row: what it does, what you have now and what one more point gives
      const wrap = (str, n) => { const out = []; let line = ''; for (const w of str.toUpperCase().split(' ')) { if (line && (line + ' ' + w).length > n) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; } if (line) out.push(line); return out; };
      // (K9-L) where a tip goes by a piece you changed: to its right, its left, above or below it, whichever has room
      function tipAt(id, w, h, y0) {
        const p = pk[id], x = p.x / HZ, y = p.y / HZ, pw2 = p.w / HZ, ph = p.h / HZ, ty = Math.round(cl(y0, 2, Math.max(2, HH - h - 2))), mid = Math.round(cl(x + pw2 / 2 - w / 2, 2, Math.max(2, HW - w - 2)));
        if (x + pw2 + 2 + w <= HW) return [Math.round(x + pw2 + 2), ty]; if (x - w - 2 >= 0) return [Math.round(x - w - 2), ty];
        return [mid, y - h - 2 >= 0 ? Math.round(y - h - 2) : Math.round(Math.min(y + ph + 2, HH - h))];
      }
      // (K8-I) point at a ship in PICK A SHIP: what it is (TIPS: FULL its description, SHORT one line, OFF nothing)
      const SECRET = / ?Secret stats?: [\w ]+\./;
      // (K11-B) a tip: drawn at 0,0 in its own picture (small font: narrower), then laid on the HUD at TIP SIZE, after TIP WAIT, in TIP BOX
      let tipK = null, tipT0 = 0, tipSeen = false; const tipC = document.createElement('canvas'), tipG = tipC.getContext('2d');
      function tipPanel(g, w, h) { A.panel(g, 0, 0, w, h, false); if (HO.hTipBox === 'solid') A.R(g, 1, 1, w - 2, h - 2, '#0a0e24'); }
      function tipShow(g, key, w, h, place, draw) {
        tipSeen = true; if (tipK !== key) { tipK = key; tipT0 = t; }
        if (t - tipT0 < (GS.HUD.tipWait[HO.hTipWait] || 0) - 1e-6) return;
        const sm = HO.hTipSize === 'small', f = HO.hTipSize === 'big' ? 2 : 1; if (sm) w = Math.round((w - 8) * 4 / 6) + 8;
        if (tipC.width !== w || tipC.height !== h) { tipC.width = w; tipC.height = h; tipG.imageSmoothingEnabled = false; } else tipG.clearRect(0, 0, w, h);
        A.setSmall(sm || hudSmall()); draw(tipG, w); A.setSmall(hudSmall());
        let [x, y] = place(w * f, h * f); x = Math.round(cl(x, 0, Math.max(0, HW - w * f))); y = Math.round(cl(y, 0, Math.max(0, HH - h * f)));
        g.globalAlpha = HO.hTipBox === 'clear' ? 0.75 : 1; g.drawImage(tipC, 0, 0, w, h, x, y, w * f, h * f); g.globalAlpha = 1;
      }
      function shipTip(g) {
        if (over || HO.tips === 'off' || mode !== 'play' || R.you.dead) return;
        const o = at(); if (o < 0 || !btns[o].pick) return;
        const q = btns[o], C = GS.CLS[q.pick], w = 150, lines = wrap(HO.tips === 'full' ? GS.shipDesc(q.pick).replace(SECRET, '') : C.about, 24); // (the secret stat has its own line)
        const al = GS.altOf(q.pick), mv = al ? wrap(altKey() + ', ' + al.name + (HO.tips === 'full' ? ': ' + al.about : ''), 24) : [], nl = lines.length; lines.push(...mv); // (K10-T) its right click, in gold
        const ks = GS.secretsOf({ cls: q.pick, st: [] }), h = 14 + lines.length * 8 + ks.length * 9;
        tipShow(g, 'p' + q.pick, w, h, (w2, h2) => (pk.picker && pk.picker.cus ? tipAt('picker', w2, h2, outEl('picker', q).y) : [PKW + 4, Math.min(q.y, HH - h2 - 2)]), (g, w) => { const tx = 0, ty = 0;
        tipPanel(g, w, h);
        A.text(g, C.name.toUpperCase(), tx + 4, ty + 4, '#ffd23a');
        lines.forEach((L, j) => A.text(g, L, tx + 4, ty + 13 + j * 8, j < nl ? '#d8e0ff' : '#ffd890', { sh: null }));
        ks.forEach((k, j) => A.text(g, 'SECRET STAT: ' + GS.STATS[k].name.toUpperCase(), tx + 4, ty + 13 + lines.length * 8 + j * 9, GS.STATS[k].col, { sh: null })); });
      }
      function sampleTip(g) { // (K11-B)
        if (over !== 'hud' || hudTab !== 'tips' || hudPeek || HO.tips === 'off') return;
        const full = HO.tips === 'full', L = full ? wrap('Your shots hit harder. Each point adds a little damage.', 24) : [], w = 152, h = (L.length ? 16 + L.length * 8 : 14) + 19, side = hudSide === 'left';
        tipShow(g, 'demo' + Math.floor(t / 2.5), w, h, (w2, h2) => [side ? HW - w2 - 4 : 4, Math.round((HH - h2) / 2)], (g, w) => { tipPanel(g, w, h); A.text(g, 'POWER', 4, 4, '#ff8a5a'); A.text(g, '5/24', w - 4, 4, '#a8b4dc', { a: 'r' }); L.forEach((s, k) => A.text(g, s, 4, 14 + k * 8, '#d8e0ff', { sh: null })); const ny = L.length ? 16 + L.length * 8 : 14; A.text(g, 'NOW  10 DAMAGE', 4, ny, '#ffffff', { sh: null }); A.text(g, 'NEXT 11 DAMAGE', 4, ny + 9, '#7affa0', { sh: null }); });
      }
      function statTip(g, sOn, sy) {
        if (!sOn || over || !inp.mouse.inside || mode !== 'play') return;
        const { x, y } = inEl('stats', mx(), my()), sx = SX(); if (x < sx + 1 || x > sx + pw()) return;
        if (HO.tips === 'off') return; // (K8-I)
        const k = Math.floor((y - (sy + 12)) / 9), rs = rows(); if (k < 0 || k >= rs.length) return;
        const i = rs[k], full = HO.tips === 'full';
        const I = GS.statInfo(R.you, i), S = GS.STATS[i], w = 152, lines = full ? wrap(I.about, 24) : [];
        if (!full) { /* (K8-I) SHORT: just the numbers */ }
        else if (i === 0) lines.push(...wrap('Healing starts ' + GS.BASE.regenWait + ' s after a hit, ' + GS.BASE.regenFastX + 'x as fast after ' + GS.BASE.regenFast + ' s.', 24));
        if (!full) { /* (no notes) */ }
        else if (I.more > 0 && !GS.STATS[i].only) lines.push(...wrap('This ship can take ' + I.more + ' more points here than others (gold).', 24));
        else if (I.more < 0) lines.push(...wrap('This ship can take ' + -I.more + ' fewer points here.', 24));
        if (full && (I.full || I.cost > 1)) { const up = GS.COST.find(([n]) => n > I.pts + I.over + 1); lines.push(...wrap((I.full ? 'Full! The next point costs ' : 'The next point costs ') + I.cost + '.' + (up ? ' From point ' + up[0] + ': ' + up[1] + '.' : ''), 24)); } // (K10-P)
        const nc = lines.length; if (full && I.click) lines.push(...wrap(altKey() + ', ' + I.click + '.', 24)); // (K11-A) what it does for your right click
        const h = (lines.length ? 16 + lines.length * 8 : 14) + 19;
        tipShow(g, 's' + i, w, h, (w2, h2) => (pk.stats && pk.stats.cus ? tipAt('stats', w2, h2, pk.stats.y / HZ) : [HO.hSide === 'right' ? Math.max(2, sx - w2 - 2) : Math.min(pw() + 3, HW - w2 - 2), Math.max(2, HH - 2 - h2)]), (g, w) => { const tx = 0, ty = 0;
        tipPanel(g, w, h);
        A.text(g, S.name.toUpperCase(), tx + 4, ty + 4, S.col); A.text(g, I.pts + '/' + I.max + (I.over ? ' +' + I.over : ''), tx + w - 4, ty + 4, '#a8b4dc', { a: 'r' });
        lines.forEach((L, k) => A.text(g, L, tx + 4, ty + 14 + k * 8, k < nc ? '#d8e0ff' : '#ffd890', { sh: null }));
        const ny = ty + (lines.length ? 16 + lines.length * 8 : 14);
        A.text(g, 'NOW  ' + I.now, tx + 4, ny, '#ffffff', { sh: null });
        A.text(g, I.next ? 'NEXT ' + I.next : 'FULL', tx + 4, ny + 9, I.next ? '#7affa0' : '#ffd23a', { sh: null }); });
      }

      /* ---------- the title menu ---------- */
      const demo = [['quad', 1, 0.9], ['swarm', 3, 0.6], ['sniper', 2, 0.75], ['nova', 4, 1.1], ['flak', 5, 0.8]];
      function drawMenu() {
        A.space(b, t * 10, t * 3, VW, VH);
        b.drawImage(A.planetPic(), -40, 70);
        demo.forEach(([c, team, sp], i) => {
          const x = ((t * 22 * sp + i * 90) % 420) - 50, y = 30 + i * 30 + Math.sin(t * 0.8 + i) * 6;
          A.ship(b, x, y, 0.08 * Math.sin(t + i), c, team, true);
          if (c === 'swarm') for (let k = 0; k < 4; k++) A.drone(b, x + 16 + Math.cos(t * 2 + k * 1.6) * 6, y + Math.sin(t * 2 + k * 1.6) * 8, 0, team);
        });
        A.R(b, 0, 0, VW, VH, 'rgba(4,4,12,0.35)');
        if (tallDraw) { drawMenuTall(); return; }
        A.bigText(b, 'GALAXY SHIPS', 160, 16, 3, ['#ffffff', '#d8f0ff', '#9ad8ff', '#5ab0ff', '#3a80e0', '#2a5ab8', '#1a3a8a'], '#3a1a6a');
        A.text(b, 'GROW. BRANCH. RULE THE BELT.', 160, 50, '#e8c0ff', { a: 'c' });
        const o = at();
        btns.forEach((q, i) => drawBtn(q, i === o)); A.text(b, big(P.data().chips) + ' CHIPS', 97, 139, '#5affd8', { a: 'r' }); // (K10-S)
        const d = P.data(), I = inf(), best = d.best[GS.bestKey(d.diff, I)] || 0, on = (I ? 'INFINITE ' : '') + GS.DIFF[d.diff].name.toUpperCase();
        A.text(b, best ? 'BEST ON ' + on + ': ' + best + (I && d.longest ? '  LONGEST ' + fmt(d.longest) : '') : 'NO ROUNDS ON ' + on + ' YET', 160, 152, '#a8b4dc', { a: 'c' });
        A.text(b, 'OFFLINE - YOU VS ' + (GS.lobby(d.map, shipPick()) - 1) + (GS.lobby(d.map, shipPick()) === 2 ? ' BOT PILOT' : ' BOT PILOTS'), 160, 168, '#8a92c0', { a: 'c' });
      }
      function drawMenuTall() { // (K11-N) upright: the title on two lines, then one column
        const T0 = menuTop(), c = VW / 2, col = ['#ffffff', '#d8f0ff', '#9ad8ff', '#5ab0ff', '#3a80e0', '#2a5ab8', '#1a3a8a'];
        A.bigText(b, 'GALAXY', c, T0 + 14, 3, col, '#3a1a6a'); A.bigText(b, 'SHIPS', c, T0 + 46, 3, col, '#3a1a6a');
        A.text(b, 'GROW. BRANCH. RULE THE BELT.', c, T0 + 86, '#e8c0ff', { a: 'c' });
        const o = at();
        if (!over) btns.forEach((q, i) => drawBtn(q, i === o));
        const d = P.data(), I = inf(), best = d.best[GS.bestKey(d.diff, I)] || 0, on = (I ? 'INFINITE ' : '') + GS.DIFF[d.diff].name.toUpperCase(), y = btns.length && !over ? btns[btns.length - 1].y + 24 : T0 + 290;
        A.text(b, big(d.chips) + ' CHIPS', c, y, '#5affd8', { a: 'c' });
        A.text(b, best ? 'BEST ON ' + on + ': ' + best : 'NO ROUNDS ON ' + on + ' YET', c, y + 12, '#a8b4dc', { a: 'c', fit: VW - 8 });
        A.text(b, 'OFFLINE - YOU VS ' + (GS.lobby(d.map, shipPick()) - 1) + (GS.lobby(d.map, shipPick()) === 2 ? ' BOT PILOT' : ' BOT PILOTS'), c, y + 24, '#8a92c0', { a: 'c', fit: VW - 8 });
      }
      /* ---------- (K9-L) CUSTOMIZE HUD ELEMENTS: drag the pieces on a still picture of a round ---------- */
      function edOpen() {
        const E = GS.makeRound({ seed: 4242, diff: P.data().diff, len: 600, map: P.data().map }), Y = E.you;
        E.ships.forEach((s, i) => { s.xp = GS.xpFor(6 + i * 4) + 5; s.lvl = GS.levelOf(s.xp); }); Y.xp = GS.xpFor(16) + 40; Y.lvl = 16; Y.st = GS.STATS.map((q, i) => (q.only ? 0 : i < 4 ? 3 : 1)); Y.hull = GS.maxHull(Y) * 0.6; Y.calm = 1; Y.shield = 0; E.t = 75;
        if (mode === 'play' && R && !C ? R.inf : inf()) { E.inf = true; E.len = Infinity; E.t = 1275; } // (the timer is longer in an Infinite round, so it shows as it will be)
        ed = { sel: 'stats', R: E, cam: { x: Y.x - vw / 2, y: Y.y - vh / 2 }, bar: { x: 85, y: 44 }, drag: null, dirty: false }; over = 'hudEdit'; layout();
      }
      function edDone() { edSave(); ed = null; over = 'hud'; hudFresh(); layout(); }
      function edSave() { if (ed && ed.dirty) { ed.dirty = false; P.opt('hudEl', HO.el); } }
      function edPick(id) { if (!id || ed.sel === id) return; ed.sel = id; tone(700, 0.03, 'square', 0.025); layout(); }
      // change the piece you are on (a value set back to normal is taken out, and a piece with none left is normal again)
      function edSet(o) {
        const e = Object.assign({}, HO.el[ed.sel] || {}, o); for (const k of Object.keys(e)) if (e[k] == null) delete e[k];
        const el = Object.assign({}, HO.el, { [ed.sel]: e }); HO.el = GS.hudOpts({ hudEl: el }).el; ed.dirty = true;
      }
      const EW = 150, EH = 74; // the tool box
      function edButtons() {
        const { x, y } = ed.bar, [id, , key, look] = GS.HUD.els.find((q) => q[0] === ed.sel), e = eo(id) || {}, K = GS.HUD.elK, AA = GS.HUD.elA, SS = GS.HUD.elS, k = e.k || 1, a = e.a || 0;
        const go = (o2) => { edSet(o2); edSave(); layout(); }, i = EL.indexOf(id), si = SS.indexOf(e.s || 'normal'), has = ['stats', 'board', 'map', 'picker', 'info'].includes(id);
        const b2 = (bx, by, w, label, fn, off, rp) => btn({ x: x + bx, y: y + by, w, h: 10, label, fn, off, rep: rp }), by1 = (o2) => { edSet(o2); layout(); }; // (K10-F) by1: 1% (saved when you let go)
        b2(4, 12, 12, '<', () => edPick(EL[(i + EL.length - 1) % EL.length])); b2(134, 12, 12, '>', () => edPick(EL[(i + 1) % EL.length]));
        b2(94, 24, 12, '-', () => by1({ k: (Math.round(k * 100) - 1) / 100 }), k <= K[0], 'k-'); b2(134, 24, 12, '+', () => by1({ k: (Math.round(k * 100) + 1) / 100 }), k >= K[1], 'k+');
        b2(94, 35, 12, '-', () => by1({ a: a - 1 }), a <= AA[0], 'a-'); b2(134, 35, 12, '+', () => by1({ a: a + 1 }), a >= AA[1], 'a+');
        b2(4, 46, 70, 'BOX:' + GS.HUD.elSN[si], () => go({ s: SS[(si + (si === 0 && has ? 2 : 1)) % SS.length] })); // (DARK is what a piece with a box has already)
        const boxed = si > 0 && SS[si] !== 'bare' || si === 0 && has; // (the colour is the box's edge, so there is none without a box)
        b2(76, 46, 70, 'EDGE ' + GS.HUD.elC[e.c || 0][0], () => go({ c: ((e.c || 0) + 1) % GS.HUD.elC.length }), !boxed);
        const SM = ['always', 'points', 'off'], on = key === 'hStats' ? { always: 'SHOW: YES', points: 'SHOW: POINTS', off: 'SHOW: NO' }[HO.stats] : key && HO[key] ? 'SHOW: YES' : 'SHOW: NO';
        const keep = (k, v) => { edSave(); P.opt(k, v); hudFresh(); layout(); };
        b2(4, 57, 76, key ? on : 'ALWAYS ON', () => (key === 'hStats' ? keep(key, SM[(SM.indexOf(HO.stats) + 1) % 3]) : keep(key, !HO[key])), !key);
        const BN = GS.HUD.boardN, pick = id === 'board' ? [BN[0], '', BN[1], BN[2]] : look && GS.HUD.picks.find((q) => q[0] === look); b2(82, 57, 64, pick ? pick[3][pick[2].indexOf(HO[pick[0]])] : 'ONE LOOK', () => keep(pick[0], pick[2][(pick[2].indexOf(HO[pick[0]]) + 1) % pick[2].length]), !pick); // (K10-S: BOARD: how many ships)
        b2(4, 72, 46, 'RESET', () => { const el = Object.assign({}, HO.el); delete el[id]; HO.el = el; ed.dirty = true; edSave(); layout(); }, !eo(id));
        b2(52, 72, 52, ed.sure > 0 ? 'SURE?' : 'ALL BACK', () => { if (!(ed.sure > 0)) { ed.sure = 3; layout(); return; } ed.sure = 0; HO.el = {}; ed.dirty = true; edSave(); layout(); }, !Object.keys(HO.el).length); b2(106, 72, 40, 'DONE', edDone);
        btns.forEach((q) => { q.tool = true; });
      }
      function edStep(dt) {
        if (inp.wasPressed('back')) { edDone(); return; }
        const m = inp.mouse, p = pk[ed.sel], bar = ed.bar;
        if (ed.sure > 0 && (ed.sure -= dt) <= 0) layout(); // (ALL BACK asks first, for 3 seconds)
        // arrows (or the stick) push the piece you are on
        const dx = (inp.isDown('right') ? 1 : 0) - (inp.isDown('left') ? 1 : 0), dy = (inp.isDown('down') ? 1 : 0) - (inp.isDown('up') ? 1 : 0);
        if ((dx || dy) && p && p.on && !ed.drag) edMove(p, p.x + dx * 140 * dt, p.y + dy * 140 * dt, false); else if (!ed.drag && ed.dirty && !rep) { edSave(); layout(); }
        if (ed.drag) {
          const d = ed.drag;
          if (!inp.isDown('fire')) { ed.drag = null; edSave(); layout(); return; }
          if (d.bar) { bar.x = cl((m.x - d.ox) / Z, 0, VW - EW); bar.y = cl((m.y - d.oy) / Z, 0, VH - EH - 11); layout(); return; }
          if (!d.go && hyp(m.x - d.x, m.y - d.y) > 4) d.go = true; // (a small wobble is a click, not a drag)
          if (d.go && p) edMove(p, m.x - d.ox, m.y - d.oy, true);
          return;
        }
        // the mouse wheel over the piece you are on: bigger or smaller
        if (m.wheel && m.inside && edAt() === ed.sel) { const K = GS.HUD.elK; edSet({ k: cl(Math.round(((eo(ed.sel) || {}).k || 1) * 100) - Math.sign(m.wheel) * 5, K[0] * 100, K[1] * 100) / 100 }); edSave(); layout(); }
        if (!inp.wasPressed('fire')) return;
        if (press()) return;
        const bx = bar.x * Z, by = bar.y * Z;
        if (m.x >= bx && m.x <= bx + EW * Z && m.y >= by && m.y <= by + (EH + 11) * Z) { ed.drag = { bar: true, ox: m.x - bx, oy: m.y - by }; return; }
        const id = edAt(); if (!id) return;
        edPick(id); const q = pk[id]; ed.drag = { x: m.x, y: m.y, ox: m.x - q.x, oy: m.y - q.y, go: false, before: HO.el };
      }
      // the piece under the mouse (the one you are on first, then the smallest)
      function edAt() { const m = inp.mouse, hit = EL.filter((id) => { const p = pk[id]; return p && p.on && m.x >= p.x - 4 && m.x <= p.x + p.w + 4 && m.y >= p.y - 4 && m.y <= p.y + p.h + 4; }); return hit.includes(ed.sel) ? ed.sel : hit.sort((a, b2) => pk[a].w * pk[a].h - pk[b2].w * pk[b2].h)[0] || null; }
      function edMove(p, x, y, snap) { // put it at x, y (px); near an edge or the middle it sticks there
        const f = (v, room) => { if (room <= 0.5) return 0; v = cl(v, 0, room); if (snap) for (const s of [0, room / 2, room]) if (Math.abs(v - s) < 8) v = s; return v / room; };
        edSet({ x: f(x, W - p.w), y: f(y, H - p.h) });
        Object.assign(p, GS.elPlace(p.b, HZ, W, H, eo(ed.sel)));
      }
      function edDraw() {
        tb.clearRect(0, 0, VW, VH); const { x, y } = ed.bar, [, name] = GS.HUD.els.find((q) => q[0] === ed.sel), e = eo(ed.sel) || {}, o = ed.drag ? -1 : at();
        const hov = !ed.drag && inp.mouse.inside && o < 0 ? edAt() : null;
        for (const id of EL) { const p = pk[id]; if (!p || !p.on) continue; // an outline round each piece: gold on the one you picked
          const on = id === ed.sel, c = on ? '#ffd23a' : id === hov ? '#ffffff' : '#5a6a9a', x0 = Math.max(0, Math.round(p.x / Z) - 1), y0 = Math.max(0, Math.round(p.y / Z) - 1), x1 = Math.min(VW - 1, Math.round((p.x + p.w) / Z)), y1 = Math.min(VH - 1, Math.round((p.y + p.h) / Z));
          const of = on ? Math.floor(t * 8) % 4 : 0; for (let i = x0; i <= x1; i++) if ((i + of) % 4 < 2) { A.P(tb, i, y0, c); A.P(tb, i, y1, c); } for (let i = y0; i <= y1; i++) if ((i + of) % 4 < 2) { A.P(tb, x0, i, c); A.P(tb, x1, i, c); } }
        if (ed.drag && !ed.drag.bar && ed.drag.go) { A.text(tb, name, 160, 88, '#ffd23a', { a: 'c' }); return; } // (the tool box is out of the way while you drag)
        A.panel(tb, x, y, EW, EH + 11, false); A.R(tb, x + 1, y + 1, EW - 2, 9, '#1c2446'); A.text(tb, 'DRAG PIECES, OR THIS BOX', x + EW / 2, y + 2, '#9ad8ff', { a: 'c', sh: null });
        A.text(tb, name, x + EW / 2, y + 14, '#ffd23a', { a: 'c' });
        A.text(tb, 'SIZE', x + 5, y + 26, '#d8e0ff', { sh: null }); A.text(tb, Math.round((e.k || 1) * 100) + '%', x + 120, y + 26, '#ffffff', { a: 'c', sh: null });
        A.text(tb, 'SEE-THROUGH', x + 5, y + 37, '#d8e0ff', { sh: null }); A.text(tb, (e.a || 0) + '%', x + 120, y + 37, '#ffffff', { a: 'c', sh: null });
        btns.forEach((q, i) => { if (q.off) { A.text(tb, q.label, q.x + q.w / 2, q.y + 2, '#4a5272', { a: 'c', fit: q.w - 3, sh: null }); return; } A.panel(tb, q.x, q.y, q.w, q.h, i === o); A.text(tb, q.label, q.x + q.w / 2, q.y + 2, i === o ? '#ffffff' : '#c8d0f0', { a: 'c', fit: q.w - 3, sh: null }); });
      }
      function drawHudSet() { // (K11-B) the HUD panel on one side; the live round shows the rest
        tb.clearRect(0, 0, VW, VH); const o = at();
        if (hudPeek) { A.text(tb, 'CLICK ANYWHERE TO GO BACK', VW / 2, VH - 10, '#ffd23a', { a: 'c' }); return; }
        const X = HP.x(); A.panel(tb, X, 1, HP.w, VH - 2); A.text(tb, 'HUD', X + 5, 5, '#ffd23a');
        btns.forEach((q, i) => { if (q.main) { A.R(tb, q.x, q.y, q.w, q.h, i === o ? '#fff0a0' : '#ffd23a'); A.text(tb, q.label, q.x + q.w / 2, q.y + 2, '#2a1a08', { a: 'c', fit: q.w - 3, sh: null }); return; }
          A.panel(tb, q.x, q.y, q.w, q.h, i === o || q.tab); A.text(tb, q.label, q.x + q.w / 2, q.y + 2, q.tab ? '#ffd23a' : q.off ? '#5a6282' : i === o ? '#ffffff' : '#c8d0f0', { a: 'c', fit: q.w - 3 }); });
        // point at a row: a gold box round the piece it changes, in the round behind
        const hl = o >= 0 && btns[o].hl, p = hl && pk[hl]; if (p && p.on) { const c = Math.floor(t * 8) % 4; const x0 = Math.round(p.x / Z) - 1, y0 = Math.round(p.y / Z) - 1, x1 = Math.round((p.x + p.w) / Z), y1 = Math.round((p.y + p.h) / Z); for (let i = x0; i <= x1; i++) if ((i + c) % 4 < 2) { A.P(tb, i, y0, '#ffd23a'); A.P(tb, i, y1, '#ffd23a'); } for (let i = y0; i <= y1; i++) if ((i + c) % 4 < 2) { A.P(tb, x0, i, '#ffd23a'); A.P(tb, x1, i, '#ffd23a'); } }
        const cx = hudSide === 'left' ? (HP.w + VW) / 2 : (VW - HP.w) / 2;
        if (fxShow < 2 * FXT && HO.hLvlFx !== 'off') { A.panel(tb, cx - 35, 56, 70, 70); A.ship(tb, cx, 91, -PI / 2, 'spark', 0, false); if (calm()) A.text(tb, 'CALM: OFF', cx, 114, DIM, { a: 'c', sh: null }); else fxPic(tb, cx, 91, (fxShow % FXT) / FXT, 6, '#ffd23a', 1); } // (K9-X) how LEVEL UP looks
      }
      function drawBtn(q, hot) {
        if (q.main) { A.R(b, q.x - 1, q.y - 1, q.w + 2, q.h + 2, A.OL); A.R(b, q.x, q.y, q.w, q.h, hot ? '#fff0a0' : '#ffd23a'); A.R(b, q.x, q.y + q.h - 2, q.w, 2, '#c89a1a'); A.text(b, q.label, q.x + q.w / 2, q.y + 5, '#2a1a08', { a: 'c', fit: q.w - 3, sh: null }); return; }
        A.panel(b, q.x, q.y, q.w, q.h, hot); A.text(b, q.label, q.x + q.w / 2, q.y + 3, hot ? '#ffffff' : '#c8d0f0', { a: 'c', fit: q.w - 3 });
      }
      function drawCont() { // (K9-M) the saved round, before you carry it on
        const s = saved(); if (!s) { over = null; layout(); return; }
        const Y = s.ships[0], L = GS.levelOf(Y.xp);
        A.R(b, -OX, -OY, VW, VH, 'rgba(4,4,12,0.7)'); A.panel(b, 80, 34, 160, 114);
        A.text(b, 'SAVED ROUND', 160, 41, '#ffd23a', { a: 'c' });
        A.text(b, GS.CLS[Y.cls].name.toUpperCase() + '  LEVEL ' + L, 160, 54, '#ffffff', { a: 'c', sh: null });
        A.text(b, (s.inf ? 'INFINITE, ' + fmt(s.t) + ' FLOWN' : fmt(s.len - s.t) + ' LEFT OF ' + Math.round(s.len / 60) + ' MIN'), 160, 64, '#9ad8ff', { a: 'c', sh: null });
        A.text(b, GS.DIFF[s.diff].name.toUpperCase() + ' BOTS  ' + GS.MAPS[s.map].name + ' MAP', 160, 74, '#a8b4dc', { a: 'c', sh: null });
        A.text(b, 'NEW ROUND FORGETS IT', 160, 84, DIM, { a: 'c', sh: null });
        const o = at(); btns.forEach((q, i) => drawBtn(q, i === o));
      }
      function drawSettings() {
        A.R(b, -OX, -OY, VW, VH, 'rgba(4,4,12,0.7)'); A.panel(b, 78, 24, 164, 139);
        A.text(b, 'SETTINGS', 160, 30, '#ffd23a', { a: 'c' });
        const o = at(); btns.forEach((q, i) => { if (!q.off) drawBtn(q, i === o); });
      }
      function drawAim() { // (K9-Y) the CROSSHAIR screen (K10-D: over the HUD screen's round, or the one you are in)
        tb.clearRect(0, 0, VW, VH); A.panel(tb, 30, 11, 260, 156); A.text(tb, 'CROSSHAIR AND MARKS', 160, 15, '#ffd23a', { a: 'c' });
        const o = at(); btns.forEach((q, i) => { if (q.off) { if (aimPg !== 'cross') A.text(tb, q.label, q.x + q.w / 2, q.y + 2, '#4a5272', { a: 'c', fit: q.w - 3, sh: null }); return; } A.panel(tb, q.x, q.y, q.w, q.h, i === o || q.tab); A.text(tb, q.label, q.x + q.w / 2, q.y + (q.h > 11 ? 3 : 2), q.tab ? '#ffd23a' : i === o ? '#ffffff' : '#c8d0f0', { a: 'c', fit: q.w - 3 }); });
        if (aimPg !== 'cross') { A.R(tb, 190, 41, 94, 82, '#0a0c1e'); A.R(tb, 190, 41, 94, 1, '#3a4070'); A.R(tb, 190, 122, 94, 1, '#3a4070'); if (aimPg === 'full') { const O = GS.fullOpts(opts()); if (O.on) { const L = [].concat(...GS.fullText(O.look, 'Power', GS.COST[1][1]).map((s, j) => wrapW(s, 15).map((q) => [q, j]))); L.forEach(([s, j], k) => A.text(tb, s, 237, 82 - L.length * 5 + k * 10, j ? '#ffffff' : O.css, { a: 'c' })); } else A.text(tb, 'OFF', 237, 78, DIM, { a: 'c', sh: null }); return; }
          if (!GS.markOpts(opts(), aimPg).on) A.text(tb, 'OFF', 237, 108, DIM, { a: 'c', sh: null }); return; }
        A.R(tb, 130, 94, 60, 37, '#0a0c1e'); A.R(tb, 130, 94, 60, 1, '#3a4070'); A.R(tb, 130, 130, 60, 1, '#3a4070'); if (!xh().st) A.text(tb, 'MOUSE POINTER', 160, 109, DIM, { a: 'c', sh: null });
      }

      layout();
      return {
        update(dt) {
          t += dt; MK.kill.t += dt; MK.level.t += dt; if (seeDirty && over !== 'hud') { seeDirty = false; P.opt('hudSeeP', HO.see); } shake = Math.max(0, shake - dt * 1.5); sndT -= dt;
          for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; if (!stepPart(p, dt)) parts.splice(i, 1); }
          if (parts.length > 600) parts.splice(0, parts.length - 600);
          if (mode === 'play' && R && !over && !cv && !ended && wear.trail && !R.you.dead && hyp(R.you.vx, R.you.vy) > 20) { const Y = R.you; trailAt(parts, wear.trail, Y.x, Y.y, Math.atan2(Y.vy, Y.vx), GS.CLS[Y.cls].r, dt); } // (K10-S)
          if (mode !== 'play' || !over) { for (const w of waves) w.t += dt; waves = waves.filter((w) => w.t < 0.4); } // (K10-T)
          mergeFx = Math.max(0, mergeFx - dt / 1.2); // (K9-L) the flash and ring when universes merge
          fxShow += dt; if (mode !== 'play' || !over) { for (const f of fx) f.t += dt; fx = fx.filter((f) => f.t < FXT); } // (K9-X)
          for (let i = pops.length - 1; i >= 0; i--) { pops[i].t += dt; if (pops[i].t > 1.4) pops.splice(i, 1); }
          // (K7-X) a boosting ship leaves a trail of sparks
          if (mode === 'play' && R && !over) for (const s of R.ships) if (s.boosting && !s.dead && (s === R.you || !low())) { const a = Math.atan2(s.vy, s.vx) + PI + (Math.random() - 0.5) * 0.6, r0 = GS.CLS[s.cls].r; parts.push({ x: s.x + Math.cos(a) * r0, y: s.y + Math.sin(a) * r0, vx: Math.cos(a) * 40, vy: Math.sin(a) * 40, life: 0.25, col: Math.random() < 0.5 ? '#ffffff' : nameCol(s) }); }
          // (K7-W) little green + signs float up from a ship while it mends (more on yours, so it is easy to see)
          for (let i = pluses.length - 1; i >= 0; i--) { pluses[i].t += dt; if (pluses[i].t > 0.9) pluses.splice(i, 1); }
          plusT -= dt; const RR = (over === 'hud' || over === 'aim') && PR ? PR : R;
          if (plusT <= 0 && RR && !(mode === 'play' && over)) { plusT = low() ? 0.3 : 0.16;
            for (const s of RR.ships) if (s.mending && !s.dead && (s === RR.you || Math.random() < 0.35)) { const r = GS.CLS[s.cls].r + 2, a = Math.random() * PI * 2; pluses.push({ id: s.id, dx: Math.cos(a) * r, dy: Math.sin(a) * r * 0.6, t: 0 }); }
            if (pluses.length > 80) pluses.splice(0, pluses.length - 80); }
          if (over === 'hud' || over === 'aim') {
            if (PR) { PR.ctl = {}; GS.step(PR, dt); PR.events.length = 0; if (PR.over) { const o2 = over; hudScreen(); over = o2; layout(); } const k = 1 - Math.pow(0.0005, dt); pcam.x += (PR.you.x - vw / 2 - pcam.x) * k; pcam.y += (PR.you.y - vh / 2 - pcam.y) * k; }
            if (hudSure > 0 && (hudSure -= dt) <= 0) layout(); // (K11-B)
            if (inp.wasPressed('back')) { if (hudPeek) { hudPeek = false; layout(); } else if (over === 'aim') { over = 'hud'; layout(); } else hudBack(); return; }
            if (over === 'hud' && inp.mouse.wheel && at() >= 0 && btns[at()].see) seeSet(HO.see - Math.sign(inp.mouse.wheel)); // (K10-F)
            press(); holdStep(dt); return; // (in a round, the round waits while this is open)
          }
          if (over === 'hudEdit') { holdStep(dt); edStep(dt); return; } // (K9-L)
          if (over === 'set') { if (inp.wasPressed('back')) { over = null; layout(); return; } press(); return; }
          if (over === 'shop') { if (inp.wasPressed('back')) { over = null; layout(); return; } shopStep(dt); if (!press()) shopDrag(); return; } // (K10-S)
          if (mode === 'menu') { press(); return; }
          if (mode === 'play' && cv === 'info') { if (inp.wasPressed('back') || inp.wasPressed('info')) { closeCv(); return; } press(); return; } // (K8-J) the world waits
          if (mode === 'play' && C && cv) { if (inp.wasPressed('back') || (cv === 'map' && inp.wasPressed('map')) || (cv !== 'map' && inp.wasPressed('dock'))) { closeCv(); return; } press(); return; } // (K8-C) the world waits
          if (mode === 'play' && !ended) play(dt);
        },
        render() {
          const g = ctx.g;
          // (K11-W) on a phone: more space round the picture, a violet haze with stars, to every edge of the screen
          const around = (g) => {
            const B = ctx.bleed; if (!B || !(B.l + B.t + B.r + B.b > 1)) return false;
            const x = -B.l, y = -B.t, w = W + B.l + B.r, h = H + B.t + B.b, haze = g.createLinearGradient(0, y, 0, y + h); haze.addColorStop(0, '#2a1a58'); haze.addColorStop(0.5, '#1c1444'); haze.addColorStop(1, '#30205e'); g.fillStyle = haze; g.fillRect(0, 0, W, H);
            for (let i = 0; i < 150; i++) { const a = (i * 0.61803) % 1, c = (i * 0.75488 + 0.31) % 1, q = i % 7 ? 2 : 3; g.fillStyle = i % 5 ? 'rgba(200,190,255,.5)' : 'rgba(255,240,200,.85)'; g.fillRect(Math.round(x + 4 + a * (w - 8)), Math.round(y + 4 + c * (h - 8)), q, q); }
            const fade = (x0, y0, x1, y1, rx, ry, rw, rh) => { const k = g.createLinearGradient(x0, y0, x1, y1); k.addColorStop(0, '#090814'); k.addColorStop(1, 'rgba(9,8,20,0)'); g.fillStyle = k; g.fillRect(rx, ry, rw, rh); }, D = 46; // (the picture's own dark, melting into it)
            if (B.t > 2) fade(0, 0, 0, -Math.min(D, B.t), 0, -Math.min(D, B.t), W, Math.min(D, B.t)); if (B.b > 2) fade(0, H, 0, H + Math.min(D, B.b), 0, H, W, Math.min(D, B.b));
            if (B.l > 2) fade(0, 0, -Math.min(D, B.l), 0, -Math.min(D, B.l), 0, Math.min(D, B.l), H); if (B.r > 2) fade(W, 0, W + Math.min(D, B.r), 0, W, 0, Math.min(D, B.r), H);
            return true;
          };
          if (mode === 'play' || over === 'hud' || over === 'aim') zoomed(); else fitView(1); // (K8-N)
          let hud = false, set = false;
          if (over === 'hudEdit' && ed) { const kR = R, kC = C, kB = banner; R = ed.R; C = null; banner = null; zoomed(); drawWorld(ed.cam); drawHud(ed.cam); R = kR; C = kC; banner = kB; hud = set = true; edDraw(); } // (K9-L)
          else if ((over === 'hud' || over === 'aim') && PR) { const keep = R; R = PR; drawWorld(pcam); drawHud(pcam); R = keep; if (over === 'aim') drawAim(); else drawHudSet(); hud = set = true; }
          else if (mode === 'menu') { drawMenu(); b.save(); b.translate(OX, OY); if (over === 'set') drawSettings(); if (over === 'cont') drawCont(); b.restore(); if (over === 'shop') drawShop(); } // (K11-N: OX, OY move a wide box into a tall picture)
          else { liveAim(); drawWorld(cam); drawHud(cam); hud = true; if (over === 'hud') { drawHudSet(); set = true; } else if (over === 'aim') { drawAim(); set = true; } else if (cv === 'info') { drawInfo(); set = true; } else if (C && cv) { drawCv(); set = true; } }
          const sx = shake > 0 ? Math.round((Math.random() - 0.5) * shake * 8) : 0, sy = shake > 0 ? Math.round((Math.random() - 0.5) * shake * 8) : 0;
          g.imageSmoothingEnabled = false; if (!around(g)) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); } g.drawImage(buf, sx, sy, W, H);
          // the HUD on top, not shaken, at its own size and see-through
          if (hud) drawPieces(g); // (K9-L)
          if (hud) { g.globalAlpha = HO.alpha; g.drawImage(hcan, 0, 0, W, H); g.globalAlpha = 1; }
          if (set) g.drawImage(top, 0, 0, W, H);
          // (K9-Y) the crosshair, sharp on the screen (in a round, not over a button); and its picture on the CROSSHAIR screen
          const X = xh(), aimOn = !!X.st && mode === 'play' && !over && !cv && !ended && inp.mouse.inside && at() < 0;
          const cur = aimOn ? mouseCur(X) : null; // (K10-D) as the mouse pointer itself when it can be (no wait for the next picture)
          if (aimOn && !cur) drawXhair(g, inp.mouse.x, inp.mouse.y, X);
          if (aimOn || (mode === 'play' && !over && !cv && !ended && inp.mouse.inside)) drawMarks(g, inp.mouse.x, inp.mouse.y, X); // (K10-F, K10-L)
          if (over === 'aim' && aimPg === 'cross') { drawXhair(g, 160 * Z, 112 * Z, X); } // (K10-L) on the mark pages the mark plays again and again by it
          else if (over === 'aim' && MK[aimPg]) { const px = 237 * Z, py = 82 * Z; if (MK[aimPg].t > markT(GS.markOpts(opts(), aimPg)) + 0.5) hitMark(aimPg, SAMPLE[aimPg], true); drawXhair(g, px, py, X); drawMark(g, px, py, aimPg, X); }
          pointer(aimOn ? cur || 'none' : '');
        },
        padSpots: () => btns.filter((q) => !q.off).map((q) => { const r = bz === HZ ? outEl(q.el, q) : q; return { x: r.x * bz + OX * bz, y: r.y * bz + OY * bz, w: r.w * bz, h: r.h * bz }; }),
        inMatch: () => mode === 'play',
        // an extra button in the hub's Pause menu during a round: the HUD screen, over the round (which waits)
        pauseItems: () => (mode === 'play' && !ended && R && !R.over ? (C ? [{ label: 'HUD', fn: () => { cv = null; over = 'hud'; layout(); } }, { label: 'MAP', fn: () => openCv('map') }, { label: 'SAVE & QUIT', fn: toMenu }]
          : [{ label: 'HUD', fn: () => { cv = null; over = 'hud'; layout(); } }].concat(R.inf ? [{ label: 'LEAVE', fn: () => { over = null; layout(); GS.leave(R); } }] : [], [{ label: 'SAVE & QUIT', fn: toMenu }])) : []), // (K9-M)
        back: toMenu,
        dev: () => {
          const live = () => mode === 'play' && R && !R.over && !R.you.dead;
          const xp = (n) => { const Y = R.you; Y.xp += n; Y.peak = Math.max(Y.peak, Y.xp); const L = GS.levelOf(Y.xp); if (L > Y.lvl) { const from = Y.lvl; Y.lvl = L; Y.hull = GS.maxHull(Y); R.events.push({ k: 'level', id: Y.id, lvl: L, from, x: Y.x, y: Y.y }); if (GS.options(Y).length) R.events.push({ k: 'branchReady', id: Y.id }); } };
          return [
            // (K11-A) keep: the Dev tools box stays open, so you can press it again
            ...[1, 10, 100].map((n) => ({ label: '+' + n + (n > 1 ? ' levels' : ' level'), keep: true, info: 'In a round or the Campaign.', fn: () => (live() ? (xp(GS.xpFor(R.you.lvl + n) - R.you.xp), 'Level ' + R.you.lvl + ', ' + GS.freePts(R.you) + ' points to spend') : 'Start a round first.') })),
            { label: '+500 XP', keep: true, info: 'In a round.', fn: () => (live() ? (xp(500), 'Level ' + R.you.lvl) : 'Start a round first.') },
            { label: 'Wormhole next to you', keep: true, info: 'In a round. Its other end is anywhere.', fn: () => { if (!live() || C) return 'Start a round first.'; const Y = R.you, d = Y.x < R.A.w / 2 ? 1 : -1, P = GS.addHole(R, { x: Y.x + d * 60, y: Y.y }); return P ? 'The other end: ' + ['inside the border', 'the outer belt', 'the deep belt'][P.ends[1].z] : 'No room for it.'; } },
            { label: 'Jump to level 30', keep: true, info: 'In a round.', fn: () => (live() ? (xp(Math.max(0, GS.xpFor(30) - R.you.xp)), 'Level ' + R.you.lvl) : 'Start a round first.') },
            { label: 'Jump to level 40', keep: true, info: 'In a round.', fn: () => (live() ? (xp(Math.max(0, GS.xpFor(40) - R.you.xp)), 'Level ' + R.you.lvl) : 'Start a round first.') },
            { label: 'Jump to level 50', keep: true, info: 'In a round. Opens the border.', fn: () => (live() ? (xp(Math.max(0, GS.xpFor(GS.OUT.lvl) - R.you.xp)), 'Level ' + R.you.lvl) : 'Start a round first.') },
            { label: 'Jump to level 100', keep: true, info: 'In a round. Opens the deep belt.', fn: () => (live() ? (xp(Math.max(0, GS.xpFor(GS.DEEP.lvl) - R.you.xp)), 'Level ' + R.you.lvl) : 'Start a round first.') },
            { label: 'Jump to level 150', keep: true, info: 'In a round. The last ships.', fn: () => (live() ? (xp(Math.max(0, GS.xpFor(150) - R.you.xp)), 'Level ' + R.you.lvl) : 'Start a round first.') }, // (K11-L)
            { label: 'Jump to level 75', keep: true, info: 'In a round.', fn: () => (live() ? (xp(Math.max(0, GS.xpFor(75) - R.you.xp)), 'Level ' + R.you.lvl) : 'Start a round first.') },
            { label: 'Police: one star more', keep: true, info: 'In a round, with POLICE on.', fn: () => (live() && !C && R.police ? (GS.addStar(R, R.you) ? GS.stars(R.you) + ' of 5 stars' : '5 stars already') : 'Start a round first (POLICE: ON).') },
            { label: '+500 Galaxy Chips', keep: true, info: 'For COSMETICS.', fn: () => P.chips(500) + ' chips' },
            { label: 'Campaign: +500 credits', keep: true, info: 'In the Campaign.', fn: () => (C ? (C.S.cr += 500, saveCamp(), C.S.cr + ' credits') : 'Start the Campaign first.') },
            { label: 'Campaign: fill the hold', keep: true, info: 'In the Campaign.', fn: () => { if (!C) return 'Start the Campaign first.'; const room = GS.holdCap(C.S) - GS.holdUsed(C.S); let k = 0; for (let i = 0; i < room; i++) { const m = GS.MAT_IDS[k++ % GS.MAT_IDS.length]; C.S.cargo[m] = (C.S.cargo[m] | 0) + 1; } saveCamp(); return 'Hold full'; } },
            { label: 'Merge universes now', keep: true, info: 'In an Infinite round.', fn: () => (mode === 'play' && R && R.inf && !R.over ? (GS.mergeNow(R), R.ships.length + ' ships') : 'Start an Infinite round first.') },
            { label: 'End the round now', info: 'In a round.', fn: () => (mode === 'play' && R && !R.over ? (R.inf ? GS.leave(R) : (R.t = R.len - GS.DT), 'Ending...') : 'Start a round first.') },
          ];
        },
        debug: () => ({ ed, pk, banner, mode, R, btns, ended, over, HO, HZ, HW, HH, bz, PR, C, cv, itab, ik, iid, tab, cam, vw, vh }),
        touchCancel(code) {
          // Charge and Nova fire on releasing Special. Sunburst also fires if its beam stops.
          const y = R && R.you;
          if (y && (!code || code === '@front' || (code === '@fire' && !auto && GS.altOf(y.cls) === GS.ALT.sunburst))) y.ch = 0;
          if (!ed || !ed.drag || (code && code !== '@fire')) return;
          if (ed.drag.before) { HO.el = ed.drag.before; ed.dirty = false; }
          ed.drag = null; layout();
        },
        touchNames: () => {
          if (!R || !R.you) return null;
          const stat = GS.secretOf(R.you);
          return { auto: auto ? 'Auto on' : 'Auto off', st8: stat == null ? 'Secret' : GS.STATS[stat].name, secret2: 'Mastery' };
        },
        touchIdle: () => { // (K11-K: upright phone buttons that do nothing now fade out)
          if (mode !== 'play' || !R || !R.you) return [];
          const out = [], ch = GS.options(R.you), can = GS.canSpend(R.you), secrets = GS.secretsOf(R.you);
          if (!can) out.push('st1', 'st2', 'st3', 'st4', 'st5', 'st6', 'st7', 'smart');
          else { const sh = GS.shownStats(R.you); for (let i = 0; i < 7; i++) if (!sh.includes(i)) out.push('st' + (i + 1)); } // (K11-M: only the stats this ship can take)
          if (!can || !secrets.length) out.push('st8');
          if (!can || secrets.length < 2) out.push('secret2');
          ['br1', 'br2', 'br3', 'br4'].forEach((k, i) => { if (!ch[i] || isStay(ch[i])) out.push(k); }); if (!GS.stayAs(R.you)) out.push('stay');
          if (!C || !C.dockable) out.push('dock'); if (!C) out.push('map');
          return out;
        },
        onPause() { saveCamp(); saveMatch(); pointer(''); tAim = null; }, onResume() {},
        onResize() { // (K11-M) the host changed the picture's shape: a phone held upright draws the round tall
          const w = ctx.width, h = ctx.height, tall = h > w; if (w === W && h === H && tall === tallDraw) return;
          tallDraw = tall; W = w; H = h; VW = Math.round(W / Z); VH = Math.round(H / Z);
          top.width = VW; top.height = VH; tb.imageSmoothingEnabled = false; vw = 0; zoomed(); hudFresh(); layout();
        },
        tallNow: () => (mode === 'menu' && (!over || over === 'set' || over === 'cont') ? 600 : mode === 'play' && !over && !cv && !ed && !ended && !hudPeek && !!R), // (a round, 540 wide; K11-N: the menu too, 600 wide, but not its bigger screens yet)
        touchAim(x, y, on) { tAim = on && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null; }, // (K9-Y: the mouse pointer is back over the pause menu)
        destroy() { saveCamp(); saveMatch(); ctx.audio.music.stop(); pointer(''); },
      };
    },
  });
})();
