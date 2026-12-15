/* Dye Land - the words in the card window: what each unit does, and what it is good against. */
(function (root) {
  'use strict';
  const DL = root.DL;
  DL.ABOUT = {
    snail: 'Crawls along and dyes a wide stripe. Bounces off edges and blocks.', crab: 'Walks to the nearest rival unit or building and pinches it.', frog: 'Hops over anything. Every landing is a big round splash.', flock: 'Five sheep run in a fan and rub off their dye. They go white when nearly worn out.',
    kettle: 'Heats up and boils over. Every wave of dye runs further than the last.', spider: 'Sweeps a wet thread all the way across, rests, and sweeps back. It hurts walkers too.', bellows: 'Puffs a cone of mist that dyes, hurts every rival unit it reaches and blows walkers back.', crane: 'Flies across the cloth dropping pods that go straight through set dye.',
    hog: 'Walks and throws eight pins all round. Pins go through set dye and hurt.', mole: 'Digs under everything, then bursts up in a big splash, again and again.', otter: 'Sets your dye early and heals your units close by. Dyes a little too.', jelly: 'Drifts slowly and drips under itself. Bounces off the edges.',
    bees: 'Three bees fly in a circle that keeps growing.', cloud: 'Floats along and rains on everything under it, set dye too.', puff: 'Bursts every 5 seconds. Its seeds float off and splash all around it.', pot: 'Thrown right across the cloth. It lands anywhere you like, yours or not, and bursts in a big splash that hurts rivals, fliers too.', drum: 'Beats out rings of dye. A ring stuns and hurts rival walkers.',
    turtle: 'Walks very slowly. Every few seconds it stitches the 3 by 3 patch under it to your colour, set dye too.', ants: 'Four ants each take a tile of fresh rival dye (it goes blank) and carry it home: half a dye for your vat, three times.',
    disc: 'Throws a shiny disc every few seconds. It dyes a line, set dye too, bounces off edges and blocks twice, and hurts every unit it passes, fliers too.', garden: 'While it stands, your vat fills a quarter faster. Now and then a flower blooms a spot of dye.',
    zipper: 'Slides straight on and zips a seam behind it. For a while rival walkers bounce off the seam and rival dye can’t take on it.', moth: 'Flutters along eating holes in rival dye. A hole is nobody’s and the rival can’t dye it. After a while it is darned in your colour.',
  };
  DL.GOOD = {
    snail: 'fresh dye, cheap pushes', crab: 'buildings', frog: 'getting past blocks', flock: 'wide open cloth', kettle: 'holding the middle', spider: 'walkers in a line', bellows: 'groups of walkers', crane: 'set dye far away',
    hog: 'crowds and set dye', mole: 'buildings behind the front', otter: 'keeping what you have', jelly: 'a slow push, out of reach of all but shots', bees: 'a gap in the middle', cloud: 'set dye and buildings', puff: 'spots all over', drum: 'crabs and flocks', pot: 'set dye and hard spots',
    turtle: 'breaking into set dye', ants: 'more dye, and taking a fresh push', disc: 'corners and walls, fliers', garden: 'long matches and big cards', zipper: 'keeping walkers out', moth: 'cutting a big lead down',
  };
})(globalThis);
