/* Pixel art from text rows, drawn as crisp SVG. '#' = the current text color, other letters come from the palette.
   Example: KP.pixelIcon(['.#.', '###'], { R: '#e33' }, 32) */
(function (KP) {
  'use strict';

  const COLOR_RE = /^(#[0-9a-f]{3,8}|currentColor)$/i;

  KP.pixelIcon = function (rows, palette, size) {
    palette = palette || {};
    const H = rows.length, W = Math.max.apply(null, rows.map((r) => r.length));
    let rects = '';
    rows.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        const ch = row[x];
        const col = ch === '#' ? 'currentColor' : palette[ch];
        if (!col || !COLOR_RE.test(col)) { x++; continue; }
        let run = 1;
        while (row[x + run] === ch) run++; // merge a row of the same color into one rect
        rects += '<rect x="' + x + '" y="' + y + '" width="' + run + '" height="1" fill="' + col + '"/>';
        x += run;
      }
    });
    const px = size || W * 4;
    const span = document.createElement('span');
    span.className = 'pixel-icon';
    span.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + px + '" height="' + Math.round((px * H) / W) +
      '" shape-rendering="crispEdges" aria-hidden="true" focusable="false">' + rects + '</svg>';
    return span;
  };

  KP.ICONS = {
    crown: {
      rows: [
        'Y.....Y.....Y',
        'YY...YYY...YY',
        'YYY.YYWYY.YYY',
        'YYYYYYYYYYYYY',
        'YRYYYBYBYYYRY',
        'YYYYYYYYYYYYY',
        'OOOOOOOOOOOOO',
      ],
      palette: { Y: '#f4c542', O: '#b8860b', R: '#e04040', B: '#3d8bfd', W: '#fff6c8' },
    },
    dice: { rows: ['#########', '#.......#', '#.#...#.#', '#.......#', '#...#...#', '#.......#', '#.#...#.#', '#.......#', '#########'] },
    app: { rows: ['#########', '#########', '#.......#', '#.##.##.#', '#.##.##.#', '#.......#', '#.##.##.#', '#.##.##.#', '#########'] }, // (K9-Z: a window, for Applications)
    tower: { rows: ['#.#.#.#.#', '#########', '.#######.', '.##...##.', '.##.#.##.', '.#######.', '.###.###.', '.##...##.', '.##...##.'] },
    book: { rows: ['.#######.', '#.......#', '#.##.##.#', '#.......#', '#.##.##.#', '#.......#', '#.##.##.#', '#.......#', '.#######.'] },
    trophy: { rows: ['.#######.', '##.###.##', '##.###.##', '.#######.', '..#####..', '...###...', '....#....', '..#####..', '.#######.'] },
    // K3-W: the Shop tab (a market stall) and Bread (a loaf)
    shop: { rows: ['#########', '#.#.#.#.#', '#########', '.#.....#.', '.#.###.#.', '.#.#.#.#.', '.#.###.#.', '.#.....#.', '#########'] },
    bread: { rows: ['...OOOOO...', '.OOLLLLLOO.', 'OLLWLLWLLWO', 'OLLLLLLLLLO', 'OLWLLWLLWLO', 'OLLLLLLLLLO', '.OOOOOOOOO.'], palette: { O: '#8a4b1c', L: '#d9984c', W: '#f6d79c' } },
    news: { rows: ['########.', '#......#.', '#.####.##', '#......##', '#.##.#.##', '#.##.#.##', '#......##', '#.####.##', '########.'] }, // (K6-B)
    gear: { rows: ['...###...', '.#.###.#.', '..#####..', '###...###', '###...###', '###...###', '..#####..', '.#.###.#.', '...###...'] },
  };
})(globalThis.KP);
