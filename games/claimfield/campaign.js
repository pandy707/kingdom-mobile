/* Claimfield - campaign (K4-G): a kingdom of twelve regions. You start at your home base, Hearthvale, and take the
   land region by region: each one is a battle with its own twist. Winning claims it and pays Crowns; every region you
   hold pays tribute after each campaign battle. At the home base you spend Crowns on buildings that help you in every
   campaign battle. Rules only, no DOM. Loaded after sim.js. All numbers PROVISIONAL. */
(function (root) {
  'use strict';
  const CF = root.CF;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // x, y: where it sits on the kingdom map (0..1). o: the match (enemies, size, minutes, difficulty and any option).
  // botGold: extra gold for every bot. reward: Crowns for taking it.
  CF.CAMPAIGN = {
    home: 'hearth',
    regions: {
      hearth:     { name: 'Hearthvale', x: 0.10, y: 0.78, home: true, info: 'Your home base. Build it up between battles.' },
      millbrook:  { name: 'Millbrook', x: 0.26, y: 0.64, twist: 'A gentle start', info: 'One sleepy lord on a small map. Learn the ropes.', o: { enemies: 1, size: 'small', minutes: 10, difficulty: 'easy' }, reward: 120 },
      crowmarsh:  { name: 'Crowmarsh', x: 0.36, y: 0.84, twist: 'Rich rivals', info: 'The marsh lords are rich: they start with 150 more gold.', o: { enemies: 2, size: 'normal', minutes: 10, difficulty: 'easy' }, botGold: 150, reward: 150 },
      ashford:    { name: 'Ashford Fields', x: 0.20, y: 0.40, twist: 'Open fields', info: 'Wide farmland and two lords who want it.', o: { enemies: 2, size: 'normal', minutes: 15, difficulty: 'normal' }, reward: 160 },
      thornwick:  { name: 'Thornwick', x: 0.42, y: 0.54, twist: 'No luck here', info: 'No power-ups and no hearts: one cut rope can cost you dearly.', o: { enemies: 3, size: 'normal', minutes: 15, difficulty: 'normal', powerups: 'off', hearts: 'off' }, reward: 180 },
      saltmere:   { name: 'Saltmere', x: 0.58, y: 0.74, twist: 'A quick war', info: 'Fast factories, a short clock. Grab land quickly.', o: { enemies: 3, size: 'normal', minutes: 10, difficulty: 'normal', factory: 'fast' }, reward: 180 },
      greyhollow: { name: 'Greyhollow', x: 0.34, y: 0.20, twist: 'To the last keep', info: 'No time limit: only the last keep standing wins.', o: { enemies: 2, size: 'normal', minutes: 'endless', difficulty: 'hard' }, reward: 210 },
      redcliff:   { name: 'Redcliff', x: 0.58, y: 0.42, twist: 'Conquest', info: 'Knock a lord out and their land is yours. So is yours to them.', o: { enemies: 4, size: 'normal', minutes: 15, difficulty: 'normal', takeLand: 'on', separated: 'claim' }, reward: 220 },
      wolfden:    { name: 'Wolfden Pass', x: 0.76, y: 0.60, twist: 'Cramped and cruel', info: 'Three sharp lords squeezed onto a small map.', o: { enemies: 3, size: 'small', minutes: 15, difficulty: 'hard' }, reward: 230 },
      ironmoor:   { name: 'Ironmoor', x: 0.56, y: 0.14, twist: 'The great war', info: 'Five lords on a big map. Long walks, big armies.', o: { enemies: 5, size: 'big', minutes: 20, difficulty: 'normal' }, reward: 260 },
      stormcrest: { name: 'Stormcrest', x: 0.78, y: 0.30, twist: 'Impossible lords', info: 'Only two lords, but they are the best there are.', o: { enemies: 2, size: 'normal', minutes: 15, difficulty: 'impossible' }, reward: 290 },
      highkeep:   { name: 'The High Keep', x: 0.92, y: 0.10, twist: 'The crown itself', info: 'Six hard lords, rich and ready, on a big map. Take it and the realm is yours.', o: { enemies: 6, size: 'big', minutes: 20, difficulty: 'hard' }, botGold: 100, reward: 500, final: true },
    },
    links: [['hearth', 'millbrook'], ['hearth', 'crowmarsh'], ['millbrook', 'ashford'], ['millbrook', 'thornwick'], ['crowmarsh', 'saltmere'], ['ashford', 'thornwick'],
      ['ashford', 'greyhollow'], ['thornwick', 'redcliff'], ['saltmere', 'redcliff'], ['saltmere', 'wolfden'], ['greyhollow', 'ironmoor'], ['redcliff', 'ironmoor'],
      ['redcliff', 'stormcrest'], ['wolfden', 'stormcrest'], ['ironmoor', 'highkeep'], ['stormcrest', 'highkeep']],
    // lose: Crowns for a lost battle; replay: share of the reward for winning a region you already hold; tribute: Crowns
    // from every region you hold after each campaign battle.
    lose: 30, replay: 0.3, tribute: 10, startCrowns: 60,
  };
  CF.CAMP_LIST = Object.keys(CF.CAMPAIGN.regions);

  // (K5-B) In the campaign YOU start with a short build reach and a wide building gap; the Drafting Room and the
  // Planners' Office at the home base make them better (the bots keep the region's usual ones). PROVISIONAL.
  CF.CAMP_START = { reach: 180, spacing: 40, minSpacing: 8 };
  // Home base buildings. cost: Crowns for each level. per: what one level gives.
  CF.HOMEBASE = {
    treasury: { name: 'Treasury', per: 40, costs: [120, 220, 360], info: (n) => '+' + n * 40 + ' start gold', what: 'You start every campaign battle with more gold.', where: 'Every campaign battle' },
    drill:    { name: 'Drill Yard', per: 2, costs: [150, 260, 400], info: (n) => n * 2 + ' soldiers at the start', what: 'Soldiers are already standing by your keep when a battle starts.', where: 'Every campaign battle' },
    masons:   { name: 'Masons’ Lodge', per: 0.25, costs: [140, 260], info: (n) => '+' + n * 25 + '% keep health', what: 'Your keep has more health, so it takes longer to knock down.', where: 'Every campaign battle' },
    guild:    { name: 'Ropemen’s Guild', per: 0.07, costs: [160, 300], info: (n) => '+' + n * 7 + '% walking speed', what: 'You walk faster, so you rope off land sooner.', where: 'Every campaign battle' },
    market:   { name: 'Market Hall', per: 0.15, costs: [180, 320], info: (n) => '+' + n * 15 + '% factory gold', what: 'Every Factory you build makes more gold.', where: 'Every campaign battle' },
    builders: { name: 'Builders’ Hall', per: 1, costs: [100, 200], info: (n) => '+' + n + ' builder' + (n === 1 ? '' : 's') + ' at the start', what: 'You start with more builders, so your first buildings go up faster.', where: 'Every campaign battle' },
    // (K4-H) for raids
    watch:    { name: 'Watchtower', per: 0.25, costs: [140, 260], info: (n) => n * 25 + '% fewer raids, +' + n + ' battle' + (n === 1 ? '' : 's') + ' to answer one', what: 'Raiders attack your lands less often, and you get longer to answer when they do.', where: 'On the kingdom map' },
    garrison: { name: 'Garrison', per: 3, costs: [130, 240, 380], info: (n) => n * 3 + ' archers when you defend', what: 'Archers stand ready whenever you defend against a raid.', where: 'Raid defences only' },
    // (K5-B) your own build reach, building gap, Boost and land rules
    drafting: { name: 'Drafting Room', per: 40, costs: [80, 160, 260, 400], info: (n) => 'Build reach ' + (CF.CAMP_START.reach + n * 40) + ' (starts at ' + CF.CAMP_START.reach + ')', what: 'You can build further away from your ropeman.', where: 'Every campaign battle' },
    planners: { name: 'Planners’ Office', per: 8, costs: [80, 150, 240, 360], info: (n) => 'Building gap ' + Math.max(CF.CAMP_START.minSpacing, CF.CAMP_START.spacing - n * 8) + ' (starts at ' + CF.CAMP_START.spacing + ')', what: 'Your buildings can stand closer together.', where: 'Every campaign battle' },
    stables:  { name: 'Stables', per: 0.25, costs: [100, 200, 330], info: (n) => '+' + n * 25 + '% Boost', what: 'Your Boost (sprint) lasts longer before it has to fill up.', where: 'Every campaign battle' },
    registry: { name: 'Land Registry', per: 1, costs: [180, 360], info: (n) => (n === 1 ? 'Cut-off land is yours' : 'Cut-off + beaten lords’ land'), what: 'Cut a lord’s land off from their keep and it is yours. Level 2: knock a lord out and all they had is yours.', where: 'Every campaign battle' },
    tax:      { name: 'Tax Office', per: 5, costs: [200, 360], info: (n) => '+' + n * 5 + ' Crowns from each region', what: 'Every region you hold pays you more Crowns after each battle.', where: 'After every campaign battle' },
  };
  CF.HOMEBASE_LIST = Object.keys(CF.HOMEBASE);

  /* ---------- the campaign save ---------- */
  CF.campNew = () => ({ v: 1, owned: [CF.CAMPAIGN.home], crowns: CF.CAMPAIGN.startCrowns, base: {}, played: 0, won: 0, last: null, threat: 0, raid: null, raidsHeld: 0, raidsLost: 0, sp: CF.SKILLS.start, skills: [], guide: false, tut: false }); // (K5-C: guide = seen the guide; tut = done the tutorial)
  CF.campClean = function (raw) {
    const c = CF.campNew();
    if (!raw || typeof raw !== 'object') return c;
    const num = (v, lo, hi, d) => (Number.isFinite(+v) && v !== null && v !== '' ? clamp(Math.floor(+v), lo, hi) : d);
    c.owned = [...new Set([CF.CAMPAIGN.home].concat(Array.isArray(raw.owned) ? raw.owned.filter((k) => CF.CAMPAIGN.regions[k]) : []))];
    c.crowns = num(raw.crowns, 0, 1e7, c.crowns); c.played = num(raw.played, 0, 1e6, 0); c.won = num(raw.won, 0, 1e6, 0);
    const b = raw.base && typeof raw.base === 'object' ? raw.base : {};
    for (const k of CF.HOMEBASE_LIST) { const lv = num(b[k], 0, CF.HOMEBASE[k].costs.length, 0); if (lv) c.base[k] = lv; }
    c.threat = num(raw.threat, 0, 100, 0);
    c.raidsHeld = num(raw.raidsHeld, 0, 1e6, 0);
    // (K4-M) skills: known ones only, and only when the step before each is there too; points (an older save gets
    // the points it would have earned)
    const want = Array.isArray(raw.skills) ? [...new Set(raw.skills.filter((k) => CF.SKILLS.nodes[k]))] : [];
    c.skills = [];
    for (let tier = 1; tier <= 4; tier++) for (const k of want) if (CF.SKILLS.nodes[k].tier === tier && CF.skillReady(c, k, true)) c.skills.push(k);
    c.sp = raw.sp == null ? CF.SKILLS.start + CF.skillPointsEarned(c) : num(raw.sp, 0, 999, 0); c.raidsHeld = num(raw.raidsHeld, 0, 1e6, 0); c.raidsLost = num(raw.raidsLost, 0, 1e6, 0);
    c.guide = !!raw.guide; c.tut = raw.tut != null ? !!raw.tut : c.played > 0; // (K5-C: an older save that has played already skips the tutorial; the guide can still open it)
    const rd = raw.raid;
    c.raid = rd && typeof rd === 'object' && c.owned.includes(rd.target) && CF.CAMPAIGN.regions[rd.target] ? { target: rd.target, turns: num(rd.turns, 0, 9, 1), goal: num(rd.goal, 1, 9, 3), diff: CF.DIFFICULTY[rd.diff] ? rd.diff : 'normal' } : null;
    c.last = raw.last && typeof raw.last === 'object' && CF.CAMPAIGN.regions[raw.last.id] ? { id: raw.last.id, won: !!raw.last.won, crowns: num(raw.last.crowns, 0, 1e6, 0), claimed: !!raw.last.claimed } : null;
    return c;
  };
  const linked = (a, b) => CF.CAMPAIGN.links.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
  CF.campNeighbours = (id) => CF.CAMP_LIST.filter((k) => linked(id, k));
  // you can fight for a region next to one you hold (and replay one you hold, but not your home)
  CF.campCanAttack = (c, id) => { const R = CF.CAMPAIGN.regions[id]; return !!R && !R.home && (c.owned.includes(id) || c.owned.some((k) => linked(k, id))); };
  CF.campDone = (c) => c.owned.includes('highkeep');

  // the options for a region's battle (Battle mode; anything a region doesn't say uses the usual default)
  CF.campMatchOpts = function (id) {
    const R = CF.CAMPAIGN.regions[id], o = Object.assign({ enemies: 2, size: 'normal', minutes: 15, difficulty: 'normal' }, R.o || {});
    return Object.assign({}, o, { mode: 'battle', randomStart: true }); // (K4-O: a random start spot)
  };
  // after the match is made: the region's twist and your home base
  CF.campApply = function (m, c, id) {
    const R = CF.CAMPAIGN.regions[id], H = CF.HOMEBASE, lv = (k) => c.base[k] || 0, me = m.players[0];
    if (R.botGold) for (const p of m.players) if (!p.human) p.gold += R.botGold;
    me.gold += lv('treasury') * H.treasury.per;
    const keep = m.buildings.find((b) => b.owner === me.id && b.type === 'keep');
    if (keep && lv('masons')) { keep.max = Math.round(keep.max * (1 + lv('masons') * H.masons.per)); keep.hp = keep.max; }
    if (lv('guild')) me.speedK = 1 + lv('guild') * H.guild.per;
    if (lv('market')) me.incomeK = 1 + lv('market') * H.market.per;
    // (K5-B) your reach and gap (a wide gap also gives you more land at the start, so a Barracks still fits by the keep)
    me.reach = CF.campReach(c); me.spacing = CF.campGap(c);
    if (me.spacing > 20) CF._claimNeutral(m, me.id, me.home[0], me.home[1], CF.START.radius + me.spacing - 20);
    if (lv('stables')) { me.boostK = 1 + lv('stables') * H.stables.per; me.sv.boost = CF.boostFull(me); }
    if (lv('registry') >= 1) me.sepMode = 'claim';
    if (lv('registry') >= 2) me.takeLand = true;
    for (let i = 0; i < lv('drill') * H.drill.per; i++) CF.spawnUnit(m, me, 'soldier', me.home[0] - 40 + (i % 4) * 26, me.home[1] - 40 - Math.floor(i / 4) * 24);
    for (let i = 0; i < lv('builders') * H.builders.per; i++) CF.spawnUnit(m, me, 'builder', me.home[0] + 40 + i * 24, me.home[1] + 34);
    CF.applySkills(m, c);
    m.campaign = id;
    return m;
  };
  // (K5-B) your build reach and building gap in the campaign
  CF.campReach = (c) => CF.CAMP_START.reach + ((c && c.base.drafting) || 0) * CF.HOMEBASE.drafting.per;
  CF.campGap = (c) => Math.max(CF.CAMP_START.minSpacing, CF.CAMP_START.spacing - ((c && c.base.planners) || 0) * CF.HOMEBASE.planners.per);
  // the end of a campaign battle: Crowns (reward, replay share or consolation), tribute from your regions, a claimed region
  CF.campResult = function (c, id, won) {
    const R = CF.CAMPAIGN.regions[id], C = CF.CAMPAIGN, had = c.owned.includes(id);
    const out = { id, won: !!won, claimed: false, reward: 0, tribute: 0, crowns: 0 };
    if (won) { out.reward = had ? Math.round(R.reward * C.replay) : R.reward; if (CF.hasSkill(c, 'e3')) out.reward = Math.round(out.reward * CF.SKILLS.nodes.e3.k); if (!had) { c.owned.push(id); out.claimed = true; c.sp += CF.SKILLS.perRegion; out.sp = CF.SKILLS.perRegion; } c.won++; }
    else out.reward = C.lose;
    out.tribute = (c.owned.length - 1) * (C.tribute + (c.base.tax || 0) * CF.HOMEBASE.tax.per);
    out.crowns = out.reward + out.tribute;
    c.crowns += out.crowns; c.played++;
    c.last = { id, won: out.won, crowns: out.crowns, claimed: out.claimed };
    return out;
  };
  // the home base
  CF.campCost = (c, k) => { const H = CF.HOMEBASE[k], lv = c.base[k] || 0; return lv >= H.costs.length ? null : H.costs[lv]; };
  CF.campBuy = function (c, k) {
    if (!CF.HOMEBASE[k]) return { ok: false, reason: 'No such building.' };
    const cost = CF.campCost(c, k);
    if (cost == null) return { ok: false, reason: 'Already built to the top.' };
    if (c.crowns < cost) return { ok: false, reason: 'Not enough Crowns (' + cost + ').' };
    c.crowns -= cost; c.base[k] = (c.base[k] || 0) + 1;
    return { ok: true, level: c.base[k] };
  };
  /* ---------- raids (K4-H) ---------- */
  // threat: what each campaign battle adds (plus perRegion for every region you hold); at 100 raiders march on one of
  // your regions (homeChance: on your home base). turns: campaign battles you have to answer. goal: waves to hold out.
  CF.RAIDS = { threat: 14, perRegion: 4, turns: 2, homeChance: 0.3, goal: 3, goalPer: 4, reward: 80, rewardPer: 10, steal: 0.25, size: 'small' };
  // after every campaign battle (not a defence): the threat grows, and a raid may start. R: random 0..1.
  CF.campThreat = function (c, R) {
    if (c.raid) return null;
    const W = 1 - (c.base.watch || 0) * CF.HOMEBASE.watch.per, held = c.owned.length - 1;
    c.threat = Math.min(100, c.threat + Math.round((CF.RAIDS.threat + CF.RAIDS.perRegion * held) * W));
    if (c.threat < 100) return null;
    const regions = c.owned.filter((k) => !CF.CAMPAIGN.regions[k].home);
    const target = !regions.length || R() < CF.RAIDS.homeChance ? CF.CAMPAIGN.home : regions[Math.floor(R() * regions.length)];
    c.threat = 0;
    c.raid = { target, turns: CF.RAIDS.turns + (c.base.watch || 0) + (CF.hasSkill(c, 'd2') ? 1 : 0), goal: Math.max(2, CF.RAIDS.goal + Math.floor(held / CF.RAIDS.goalPer) - (CF.hasSkill(c, 'd4') ? 1 : 0)), diff: held < 3 ? 'easy' : held < 6 ? 'normal' : 'hard' };
    return c.raid;
  };
  // a campaign battle that wasn't the defence: one battle fewer to answer the raid (at 0 the raid wins)
  CF.campRaidTick = function (c, R) { if (!c.raid) return null; c.raid.turns--; return c.raid.turns <= 0 ? CF.campRaidLost(c, R) : null; };
  // the raiders win: they take the region, or (at home) wreck a building and steal Crowns
  CF.campRaidLost = function (c, R) {
    const rd = c.raid; if (!rd) return null;
    const out = { target: rd.target, lostRegion: false, wrecked: null, stolen: 0 };
    if (CF.CAMPAIGN.regions[rd.target].home) {
      const built = CF.HOMEBASE_LIST.filter((k) => c.base[k]);
      if (built.length) { const k = built[Math.floor(R() * built.length)]; c.base[k]--; if (!c.base[k]) delete c.base[k]; out.wrecked = k; }
      out.stolen = Math.floor(c.crowns * CF.RAIDS.steal); c.crowns -= out.stolen;
    } else { c.owned = c.owned.filter((k) => k !== rd.target); out.lostRegion = true; }
    c.raid = null; c.raidsLost++;
    return out;
  };
  // the defence battle: Survival on a small map against Raider waves; hold out goal waves to win
  CF.campRaidOpts = function (c) { const rd = c.raid; return { mode: 'survival', raid: true, size: CF.RAIDS.size, difficulty: rd ? rd.diff : 'normal', stamina: 'off', rivals: 'off' }; };
  CF.campRaidApply = function (m, c) {
    CF.campApply(m, c, c.raid ? c.raid.target : CF.CAMPAIGN.home);
    const me = m.players[0], n = (c.base.garrison || 0) * CF.HOMEBASE.garrison.per;
    for (let i = 0; i < n; i++) CF.spawnUnit(m, me, 'archer', me.home[0] - 50 + (i % 5) * 24, me.home[1] + 50 + Math.floor(i / 5) * 22);
    m.raidGoal = c.raid ? c.raid.goal : CF.RAIDS.goal;
    return m;
  };
  // held out: the goal wave has come and every Raider of it is down (or the next wave is already due)
  CF.raidHeld = function (m) {
    if (!m.raidGoal || m.mode !== 'survival') return false;
    const raiders = m.players.find((p) => p.raider);
    return m.wave > m.raidGoal || (m.wave >= m.raidGoal && !m.units.some((u) => u.alive && raiders && u.owner === raiders.id));
  };
  CF.campRaidResult = function (c, won, R) {
    const rd = c.raid; if (!rd) return null;
    const held = c.owned.length - 1;
    if (won) { const reward = CF.RAIDS.reward + CF.RAIDS.rewardPer * held; c.crowns += reward; c.raid = null; c.raidsHeld++; c.sp += CF.SKILLS.perRaid; c.played++; c.last = { id: rd.target, won: true, crowns: reward, claimed: false }; return { won: true, reward, target: rd.target }; }
    const out = CF.campRaidLost(c, R); c.played++; c.last = { id: rd.target, won: false, crowns: 0, claimed: false };
    return Object.assign({ won: false, reward: 0 }, out);
  };
  /* ---------- (K5-C) the campaign guide and the tutorial battle ----------
     Guide pages: a picture (pic) and a few short lines. In the lines, {move}, {boost}, {use}, {build1}, {build2},
     {buy1} and {army} are swapped for the keys you play with. */
  CF.CAMP_GUIDE = [
    { id: 'surveyor', name: 'Ropeman', title: 'Your ropeman', pic: 'surveyor', lines: [
      'The little walker in the hat is you: your ropeman. Walk with {move}, or hold [[walkMouse:right-click|{walkMouse}]] toward the [[pad:mouse|cursor]].',
      'Step off your land and a rope trails behind you. Walk back onto your land and everything inside the loop is yours.',
      'The number under you shows how much land you would get right now.',
      'If an enemy ropeman touches your rope, it is cut and you lose a heart. Lose them all and you are out.',
      'Only ropemen cut ropes: soldiers leave yours alone. Hold {boost} to Boost (a short sprint) and get home fast.',
    ] },
    { id: 'build', name: 'Build', title: 'Build and fight', pic: 'build', lines: [
      'Build only on your own land, close to your ropeman (your build reach). Buildings need a gap between them.',
      'Factories make gold. Barracks train your army. Towers and Walls defend. Houses make room for more units.',
      'Knock down a lord’s keep and they are out.',
      'You win a battle by being the last keep standing, or by holding the most land when the clock runs out.',
    ] },
    { id: 'kingdom', name: 'Kingdom', title: 'The kingdom', pic: 'kingdom', lines: [
      'The kingdom has twelve regions. Each one is a battle with its own twist.',
      'Crossed swords mean you can attack it: it touches land you already hold.',
      'Win and the region is yours: Crowns, and a skill point the first time.',
      'Every region you hold pays tribute (more Crowns) after each battle. Lose, and you still get a few Crowns.',
    ] },
    { id: 'home', name: 'Home base', title: 'Your home base', pic: 'home', lines: [
      'Hearthvale is yours from the start. Walk up to a plot and press {use} (or [[place:click|press {place} on]] it).',
      'Buildings cost Crowns and help you in every campaign battle: more gold, soldiers, keep health, build reach, Boost and more.',
      'The Skill Hall spends skill points. The War Table takes you to the kingdom map.',
    ] },
    { id: 'raids', name: 'Raids', title: 'Raids', pic: 'raids', lines: [
      'Every battle fills the Threat bar a little (more for each region you hold).',
      'When it is full, raiders march on one of your regions, or on your home. It glows red and burns on the map.',
      'You have a few battles to answer. Pick the burning region and press Defend.',
      'A defence is a fight on a small map: hold out until the last wave of raiders is beaten.',
      'Hold: Crowns and a skill point. Fail, or wait too long: you lose that region (at home, raiders wreck a building and steal Crowns).',
      'A Watchtower brings fewer raids and more time to answer. A Garrison sends archers to every defence.',
    ] },
  ];
  // The tutorial battle: Millbrook, the first time (or from the guide). Each step is done when its test says so; the
  // last one (win) ends with the match. st: what was true when it started.
  const own = (m, p, type) => m.buildings.some((b) => b.alive && b.owner === p.id && b.type === type) || (p.plans || []).some((q) => q.kind === 'building' && q.type === type);
  CF.CAMP_TUTORIAL = [
    { id: 'out', goal: 'Step off your land', tip: 'Walk with {move} until you leave your land. A rope trails behind you.', done: (m, p, st) => p.sv.rope.length > 0 || p.stats.claims > st.claims },
    { id: 'claim', goal: 'Close the loop', tip: 'Walk back onto your land. Everything inside the rope becomes yours.', done: (m, p, st) => p.stats.claims > st.claims },
    { id: 'factory', goal: 'Build a Factory', tip: 'Press {build1}, then [[place:click|press {place}]] on your land near you. Factories make gold (short of gold? it waits and starts when you can pay).', done: (m, p) => own(m, p, 'factory') },
    { id: 'barracks', goal: 'Build a Barracks', tip: 'Press {build2} and place it on your land. A Barracks trains your army.', done: (m, p) => own(m, p, 'barracks') },
    { id: 'soldier', goal: 'Train a Soldier', tip: 'When the Barracks is finished, press {buy1}. Soldiers fight for you.', done: (m, p, st) => p.stats.bought > st.bought },
    { id: 'attack', goal: 'Send your army', tip: 'Press {army} to pick your whole army, then [[walkMouse:right-click|press {walkMouse}]] on the enemy’s land.', done: (m, p) => m.units.some((u) => u.alive && u.owner === p.id && !CF.UNITS[u.type].worker && (CF.ownerAt(m, u.x, u.y) || p.id) !== p.id) },
    { id: 'win', goal: 'Win the battle', tip: 'Knock down the enemy keep, or hold the most land when the clock runs out. Keep looping new land!', done: () => false },
  ];
  CF.tutNew = (m, p) => ({ i: 0, claims: p.stats.claims, bought: p.stats.bought });
  // move on past every step that is done; true if it moved
  CF.tutAdvance = function (m, p, st) {
    const L = CF.CAMP_TUTORIAL, i0 = st.i;
    while (st.i < L.length - 1 && L[st.i].done(m, p, st)) st.i++;
    return st.i !== i0;
  };
  /* ---------- the skill tree (K4-M) ---------- */
  // Four branches, four steps each: learn them in order. Points come from claiming regions and beating back raids.
  // cost: points (the last step of a branch costs 2). All PROVISIONAL.
  CF.SKILLS = {
    start: 1, perRegion: 1, perRaid: 1, resetCost: 80,
    branches: [
      { id: 'e', name: 'Economy', col: '#e0b83a' }, { id: 'a', name: 'Army', col: '#e5484d' },
      { id: 's', name: 'Surveying', col: '#3d8bfd' }, { id: 'd', name: 'Defence', col: '#4caf50' },
    ],
    nodes: {
      e1: { branch: 'e', tier: 1, cost: 1, name: 'Tax Collectors', info: '+30 start gold.', gold: 30 },
      e2: { branch: 'e', tier: 2, cost: 1, name: 'Busy Factories', info: 'Factories make 10% more gold.', k: 1.1 },
      e3: { branch: 'e', tier: 3, cost: 1, name: 'Merchant Ties', info: 'Win 25% more Crowns from battles.', k: 1.25 },
      e4: { branch: 'e', tier: 4, cost: 2, name: 'Golden Keep', info: 'Start every battle with a finished Factory.' },
      a1: { branch: 'a', tier: 1, cost: 1, name: 'Recruits', info: '2 more soldiers at the start.', n: 2 },
      a2: { branch: 'a', tier: 2, cost: 1, name: 'Bowmen', info: '2 archers at the start.', n: 2 },
      a3: { branch: 'a', tier: 3, cost: 1, name: 'Veterans', info: 'Your starting army is 30% tougher.', k: 1.3 },
      a4: { branch: 'a', tier: 4, cost: 2, name: 'Siege Engine', info: 'Start every battle with a Ram.' },
      s1: { branch: 's', tier: 1, cost: 1, name: 'Light Boots', info: 'Your ropeman walks 5% faster.', k: 1.05 },
      s2: { branch: 's', tier: 2, cost: 1, name: 'Wide Claim', info: 'Start with more land round your keep.', r: 150 },
      s3: { branch: 's', tier: 3, cost: 1, name: 'Stout Heart', info: 'One more heart: your rope can be cut once more.' },
      s4: { branch: 's', tier: 4, cost: 2, name: 'Pathfinder', info: 'Another 10% faster, and a Scout at the start.', k: 1.1 },
      d1: { branch: 'd', tier: 1, cost: 1, name: 'Thick Walls', info: 'Your keep is 15% stronger.', k: 1.15 },
      d2: { branch: 'd', tier: 2, cost: 1, name: 'Watch Fires', info: 'One more battle to answer a raid.' },
      d3: { branch: 'd', tier: 3, cost: 1, name: 'Arrow Tower', info: 'Start every battle with a finished Tower.' },
      d4: { branch: 'd', tier: 4, cost: 2, name: 'Bulwark', info: 'Keep 25% stronger again; raids need one wave fewer.', k: 1.25 },
    },
  };
  CF.SKILL_LIST = Object.keys(CF.SKILLS.nodes);
  CF.hasSkill = (c, k) => !!(c && c.skills && c.skills.includes(k));
  CF.skillPointsEarned = (c) => (c.owned.length - 1) * CF.SKILLS.perRegion + (c.raidsHeld || 0) * CF.SKILLS.perRaid;
  // can it be learned now? (owned: skip the points check)
  CF.skillReady = function (c, k, owned) {
    const N = CF.SKILLS.nodes[k]; if (!N || CF.hasSkill(c, k)) return false;
    const before = CF.SKILL_LIST.find((x) => CF.SKILLS.nodes[x].branch === N.branch && CF.SKILLS.nodes[x].tier === N.tier - 1);
    return (!before || CF.hasSkill(c, before)) && (owned || c.sp >= N.cost);
  };
  CF.learnSkill = function (c, k) {
    const N = CF.SKILLS.nodes[k];
    if (!N) return { ok: false, reason: 'No such skill.' };
    if (CF.hasSkill(c, k)) return { ok: false, reason: 'Already learned.' };
    if (!CF.skillReady(c, k, true)) return { ok: false, reason: 'Learn the step before it first.' };
    if (c.sp < N.cost) return { ok: false, reason: 'Not enough skill points (' + N.cost + ').' };
    c.sp -= N.cost; c.skills.push(k); return { ok: true };
  };
  // unlearn everything (for Crowns): every point comes back
  CF.resetSkills = function (c) {
    if (!c.skills.length) return { ok: false, reason: 'Nothing to unlearn.' };
    if (c.crowns < CF.SKILLS.resetCost) return { ok: false, reason: 'Not enough Crowns (' + CF.SKILLS.resetCost + ').' };
    c.crowns -= CF.SKILLS.resetCost; c.sp += c.skills.reduce((n, k) => n + CF.SKILLS.nodes[k].cost, 0); c.skills = []; return { ok: true };
  };
  // what the learned skills do at the start of a campaign battle
  CF.applySkills = function (m, c) {
    const S = CF.SKILLS.nodes, has = (k) => CF.hasSkill(c, k), me = m.players[0], hx = me.home[0], hy = me.home[1];
    const keep = m.buildings.find((b) => b.owner === me.id && b.type === 'keep');
    if (has('e1')) me.gold += S.e1.gold;
    if (has('e2')) me.incomeK = (me.incomeK || 1) * S.e2.k;
    if (has('s2')) CF._claimNeutral(m, me.id, hx, hy, CF.START.radius + S.s2.r);
    const finished = (type, x, y) => { const b = CF.addBuilding(m, me, type, x, y); b.done = true; b.prog = b.need; b.hp = b.max; return b; };
    if (has('e4')) finished('factory', hx + 62, hy - 48);
    if (has('d3')) finished('tower', hx - 64, hy - 44);
    if (has('a1')) for (let i = 0; i < S.a1.n; i++) CF.spawnUnit(m, me, 'soldier', hx + 40 + i * 14, hy + 50);
    if (has('a2')) for (let i = 0; i < S.a2.n; i++) CF.spawnUnit(m, me, 'archer', hx - 40 - i * 14, hy + 50);
    if (has('a4')) CF.spawnUnit(m, me, 'ram', hx, hy + 64);
    if (has('a3')) for (const u of m.units) if (u.alive && u.owner === me.id && !CF.UNITS[u.type].worker && !CF.UNITS[u.type].support) { u.max = Math.round(u.max * S.a3.k); u.hp = u.max; }
    if (has('s1')) me.speedK = (me.speedK || 1) * S.s1.k;
    if (has('s4')) { me.speedK = (me.speedK || 1) * S.s4.k; CF.spawnUnit(m, me, 'scout', hx + 20, hy - 60); }
    if (has('s3')) me.lives += 1;
    if (keep) { const k = (has('d1') ? S.d1.k : 1) * (has('d4') ? S.d4.k : 1); if (k !== 1) { keep.max = Math.round(keep.max * k); keep.hp = keep.max; } }
  };
  // (K4-O) What a win here would pay, without changing anything (for the win animation).
  CF.campPreview = (c, id) => CF.campResult(JSON.parse(JSON.stringify(c)), id, true);
  // Everything your home base and skills give you right now, in plain words.
  CF.campBonuses = function (c) {
    const out = [];
    for (const k of CF.HOMEBASE_LIST) if (c.base[k]) out.push({ from: CF.HOMEBASE[k].name, text: CF.HOMEBASE[k].info(c.base[k]), where: CF.HOMEBASE[k].where });
    for (const k of c.skills || []) out.push({ from: CF.SKILLS.nodes[k].name, text: CF.SKILLS.nodes[k].info.replace(/\.$/, ''), skill: true });
    return out;
  };
  CF.campBaseFull = (c) => CF.HOMEBASE_LIST.every((k) => (c.base[k] || 0) >= CF.HOMEBASE[k].costs.length);
  CF.campValidate = function () {
    const out = [];
    for (const [a, b] of CF.CAMPAIGN.links) if (!CF.CAMPAIGN.regions[a] || !CF.CAMPAIGN.regions[b]) out.push('link ' + a + '-' + b);
    // every region can be reached from home
    const seen = new Set([CF.CAMPAIGN.home]), q = [CF.CAMPAIGN.home];
    while (q.length) for (const n of CF.campNeighbours(q.shift())) if (!seen.has(n)) { seen.add(n); q.push(n); }
    for (const k of CF.CAMP_LIST) if (!seen.has(k)) out.push('unreachable ' + k);
    for (const [k, R] of Object.entries(CF.CAMPAIGN.regions)) if (!R.home) { const o = CF.campMatchOpts(k); if (!CF.DIFFICULTY[o.difficulty] || !CF.SIZES[o.size] || !(R.reward > 0)) out.push('region ' + k); }
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
