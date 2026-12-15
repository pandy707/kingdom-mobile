/* Banner War - a small hand-made pixel font for the Pixel look (K2-B). Each letter is drawn from rows of # and .,
   5 pixels wide (some narrower) and 7 tall, with 1 more row below for g, j, p, q, y. Text is drawn from cached little
   canvases, one per letter, colour and size; a whole string of them is kept too (K7-F), so most text is one drawImage.
   Where it can't be one picture (an odd scale), each string's letters and their places are kept instead (K7-G).
   Letters the font doesn't have (emoji, accents) fall back to the normal font, so nothing ever goes missing. */
(function (root) {
  'use strict';
  const BW = root.BW || (root.BW = {});
  const G = {
    A: '.###./#...#/#...#/#####/#...#/#...#/#...#', B: '####./#...#/#...#/####./#...#/#...#/####.', C: '.###./#...#/#..../#..../#..../#...#/.###.',
    D: '####./#...#/#...#/#...#/#...#/#...#/####.', E: '#####/#..../#..../####./#..../#..../#####', F: '#####/#..../#..../####./#..../#..../#....',
    G: '.###./#...#/#..../#.###/#...#/#...#/.####', H: '#...#/#...#/#...#/#####/#...#/#...#/#...#', I: '###/.#./.#./.#./.#./.#./###',
    J: '..###/...#./...#./...#./#..#./#..#./.##..', K: '#...#/#..#./#.#../##.../#.#../#..#./#...#', L: '#..../#..../#..../#..../#..../#..../#####',
    M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', N: '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#', O: '.###./#...#/#...#/#...#/#...#/#...#/.###.',
    P: '####./#...#/#...#/####./#..../#..../#....', Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', R: '####./#...#/#...#/####./#.#../#..#./#...#',
    S: '.####/#..../#..../.###./....#/....#/####.', T: '#####/..#../..#../..#../..#../..#../..#..', U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.',
    V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..', W: '#...#/#...#/#...#/#.#.#/#.#.#/#.#.#/.#.#.', X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
    Y: '#...#/#...#/.#.#./..#../..#../..#../..#..', Z: '#####/....#/...#./..#../.#.../#..../#####',
    a: '...../...../.###./....#/.####/#...#/.####', b: '#..../#..../#.##./##..#/#...#/#...#/####.', c: '...../...../.###./#..../#..../#...#/.###.',
    d: '....#/....#/.##.#/#..##/#...#/#...#/.####', e: '...../...../.###./#...#/#####/#..../.###.', f: '..##/.#../.#../###./.#../.#../.#..',
    g: '...../...../.####/#...#/#...#/.####/....#/.###.', h: '#..../#..../#.##./##..#/#...#/#...#/#...#', i: '#/./#/#/#/#/#',
    j: '...#/..../..##/...#/...#/...#/#..#/.##.', k: '#.../#.../#..#/#.#./##../#.#./#..#', l: '##./.#./.#./.#./.#./.#./###',
    m: '...../...../##.#./#.#.#/#.#.#/#...#/#...#', n: '...../...../#.##./##..#/#...#/#...#/#...#', o: '...../...../.###./#...#/#...#/#...#/.###.',
    p: '...../...../####./#...#/#...#/####./#..../#....', q: '...../...../.####/#...#/#...#/.####/....#/....#', r: '...../...../#.##./##..#/#..../#..../#....',
    s: '...../...../.####/#..../.###./....#/####.', t: '.#../.#../###./.#../.#../.#.#/..#.', u: '...../...../#...#/#...#/#...#/#..##/.##.#',
    v: '...../...../#...#/#...#/#...#/.#.#./..#..', w: '...../...../#...#/#...#/#.#.#/#.#.#/.#.#.', x: '...../...../#...#/.#.#./..#../.#.#./#...#',
    y: '...../...../#...#/#...#/#...#/.####/....#/.###.', z: '...../...../#####/...#./..#../.#.../#####',
    0: '.###./#...#/#..##/#.#.#/##..#/#...#/.###.', 1: '.#./##./.#./.#./.#./.#./###', 2: '.###./#...#/....#/...#./..#../.#.../#####',
    3: '####./....#/....#/.###./....#/....#/####.', 4: '...#./..##./.#.#./#..#./#####/...#./...#.', 5: '#####/#..../####./....#/....#/#...#/.###.',
    6: '..##./.#.../#..../####./#...#/#...#/.###.', 7: '#####/....#/...#./..#../.#.../.#.../.#...', 8: '.###./#...#/#...#/.###./#...#/#...#/.###.',
    9: '.###./#...#/#...#/.####/....#/...#./.##..',
    ' ': '.../.../.../.../.../.../...', '.': '././././././#', ',': './././././#/#', ':': './#/././#/./.',
    ';': './#/././#/#/.', '!': '#/#/#/#/#/./#', '?': '.###./#...#/....#/...#./..#../...../..#..', '-': '.../.../.../###/.../.../...',
    '+': '...../..#../..#../#####/..#../..#../.....', '/': '....#/....#/...#./..#../.#.../#..../#....', '(': '.#/#./#./#./#./#./.#',
    ')': '#./.#/.#/.#/.#/.#/#.', "'": '#/#/./././././.', '"': '#.#/#.#/.../.../.../.../...', '%': '##..#/##..#/...#./..#../.#.../#..##/#..##',
    '=': '...../...../#####/...../#####/...../.....', '#': '.#.#./#####/.#.#./.#.#./#####/.#.#./.....', '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#',
    '_': '...../...../...../...../...../...../#####', '*': '...../#.#.#/.###./#####/.###./#.#.#/.....', '[': '##/#./#./#./#./#./##', ']': '##/.#/.#/.#/.#/.#/##',
    '<': '...#/..#./.#../#.../.#../..#./...#', '>': '#.../.#../..#./...#/..#./.#../#...',
    '·': './././#/./././.', '×': '...../#...#/.#.#./..#../.#.#./#...#/.....', '★': '..#../..#../#####/.###./.###./##.##/#...#',
    '☆': '..#../.#.#./##.##/#...#/.#.#./#.#.#/##.##', '♥': '...../.#.#./#####/#####/.###./..#../.....', '♡': '...../.#.#./#.#.#/#...#/.#.#./..#../.....',
    '▶': '#.../##../###./####/###./##../#...', '⏸': '##.##/##.##/##.##/##.##/##.##/##.##/##.##', '…': '...../...../...../...../...../...../#.#.#',
  };
  const SAME = { '’': "'", '‘': "'", '“': '"', '”': '"', '—': '-', '–': '-', '−': '-', '✕': '×' };
  const GLYPH = {};
  for (const [ch, rows] of Object.entries(G)) { const r = rows.split('/'); GLYPH[ch] = { w: Math.max(...r.map((x) => x.length)), rows: r }; }
  BW.PIXEL_GLYPHS = GLYPH;

  // How big each font pixel is for a given font size (px): small text = 1, headings = 2, titles = 3.
  const unit = (size) => (size >= 30 ? 3 : size >= 16 ? 2 : 1);
  const cache = new Map();
  function glyphCanvas(ch, color, p) {
    const key = ch + '|' + color + '|' + p;
    let c = cache.get(key);
    if (c) return c;
    const gl = GLYPH[ch];
    c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
    if (!c) return null;
    c.width = gl.w * p; c.height = gl.rows.length * p;
    const g = c.getContext('2d');
    g.fillStyle = color;
    gl.rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') g.fillRect(x * p, y * p, p, p); });
    if (cache.size > 4000) cache.clear(); // (never grows without end)
    cache.set(key, c);
    return c;
  }
  const norm = (ch) => SAME[ch] || ch;
  // Width of a string in this font (letters the font lacks use the normal font's width).
  // (K7-G) the width of a string made only of the font's letters is kept (the same sum every time; Banner War asks for it a few
  // hundred times a frame). BW.pixelWords = false: worked out every time, as before.
  const widths = new Map();
  BW.pixelTextWidth = function (str, size, g) {
    const p = unit(size), fast = BW.pixelWords !== false, key = fast ? str + '|' + p : '';
    if (fast) { const k = widths.get(key); if (k !== undefined) return k; }
    let w = 0, all = true;
    for (const ch0 of String(str)) {
      const gl = GLYPH[norm(ch0)];
      if (gl) w += (gl.w + 1) * p;
      else if ((all = false), g) { const f = g.font; g.font = '700 ' + size + 'px "Segoe UI", system-ui, sans-serif'; w += g.measureText(ch0).width; g.font = f; }
      else w += size * 0.7;
    }
    w = Math.max(0, w - p);
    if (fast && all) { if (widths.size > 3000) widths.clear(); widths.set(key, w); }
    return w;
  };
  // Draw a string. y is the middle of the letters (like textBaseline 'middle'); align: left | center | right.
  // (K7-F) A string made only of the font's letters is put together once and kept, so it is one picture to draw, not one per
  // letter (Dye Land drew about 450 a frame). Same pixels: the letters sit at the same whole-pixel places. Only for a caller that
  // asks (Dye Land); Banner War draws its text scaled, where it could not be used anyway, so it runs exactly as before.
  const words = new Map();
  function wordCanvas(str, color, p) {
    const key = str + '|' + color + '|' + p;
    let c = words.get(key);
    if (c !== undefined) return c;
    c = null;
    const chs = [...str].map(norm);
    if (typeof document !== 'undefined' && chs.length > 1 && chs.every((ch) => GLYPH[ch])) {
      const w = chs.reduce((a, ch) => a + (GLYPH[ch].w + 1) * p, 0) - p, h = Math.max(...chs.map((ch) => GLYPH[ch].rows.length)) * p;
      if (w > 0 && h > 0) {
        c = document.createElement('canvas'); c.width = w; c.height = h;
        const q = c.getContext('2d'); let cx = 0;
        q.fillStyle = color; // (painted the way glyphCanvas paints one letter, not copied from it: a see-through colour copied
        // from one canvas to another can come out a shade different)
        for (const ch of chs) { GLYPH[ch].rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (row[x] === '#') q.fillRect(cx + x * p, y * p, p, p); }); cx += (GLYPH[ch].w + 1) * p; }
      }
    }
    if (words.size > 1500) words.clear(); // (never grows without end: timers and scores make new strings)
    words.set(key, c);
    return c;
  }
  // (K7-G) a string's letters: [picture, x from the start, picture, x, ...], or null if one is not in the font (or no canvas)
  const runs = new Map();
  function letters(str, color, p) {
    const key = str + '|' + color + '|' + p;
    let r = runs.get(key);
    if (r !== undefined) return r;
    r = []; let cx = 0;
    for (const ch0 of str) {
      const ch = norm(ch0), gl = GLYPH[ch], c = gl && glyphCanvas(ch, color, p);
      if (!c) { r = null; break; }
      r.push(c, cx); cx += (gl.w + 1) * p;
    }
    if (runs.size > 3000) runs.clear(); // (never grows without end)
    runs.set(key, r);
    return r;
  }
  BW.pixelText = function (g, str, x, y, size, color, align, words) { // (K7-F) words: true = keep whole strings (Dye Land asks)
    str = String(str);
    const p = unit(size), w = BW.pixelTextWidth(str, size, g);
    let cx = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
    const top = Math.round(y - 3.5 * p);
    const smooth = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = false;
    // Only where the text lands on whole screen pixels (no odd scale): scaled by, say, 1.33, one picture can round an edge pixel
    // differently from the separate letters. BW.pixelWords = false: always letter by letter, as before (the K7-F check uses it).
    const m = !words || BW.pixelWords === false || !g.getTransform ? null : g.getTransform();
    const exact = !!m && m.b === 0 && m.c === 0 && Number.isInteger(m.a) && Number.isInteger(m.d) && Number.isInteger(m.e) && Number.isInteger(m.f);
    const whole = exact ? wordCanvas(str, color, p) : null;
    if (whole) { g.drawImage(whole, cx, top); g.imageSmoothingEnabled = smooth; return; }
    // (K7-G) letter by letter, but the letters' pictures and places in the string are kept, so each frame is only the drawing:
    // the very same drawImage calls at the very same places as before (Banner War draws its text at odd scales, see above).
    const run = BW.pixelWords === false ? null : letters(str, color, p);
    if (run) { for (let i = 0; i < run.length; i += 2) g.drawImage(run[i], cx + run[i + 1], top); g.imageSmoothingEnabled = smooth; return; }
    for (const ch0 of str) {
      const ch = norm(ch0), gl = GLYPH[ch];
      if (gl) {
        const c = glyphCanvas(ch, color, p);
        if (c) g.drawImage(c, cx, top);
        cx += (gl.w + 1) * p;
      } else { // not in the font: the normal font, so it still shows
        g.font = '700 ' + size + 'px "Segoe UI", system-ui, sans-serif'; g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.fillText(ch0, cx, y); cx += g.measureText(ch0).width;
      }
    }
    g.imageSmoothingEnabled = smooth;
  };
  // Draw anything (icons made of lines and circles) at half size and blow it up, so it comes out blocky.
  let pixCanvas = null;
  BW.pixelate = function (g, x, y, w, h, draw, k) {
    k = k || 2;
    if (typeof document === 'undefined') { draw(g); return; }
    if (!pixCanvas) pixCanvas = document.createElement('canvas');
    const cw = Math.ceil(w / k), ch = Math.ceil(h / k);
    if (pixCanvas.width < cw || pixCanvas.height < ch) { pixCanvas.width = Math.max(pixCanvas.width, cw); pixCanvas.height = Math.max(pixCanvas.height, ch); }
    const c = pixCanvas.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cw, ch);
    c.imageSmoothingEnabled = false;
    c.setTransform(1 / k, 0, 0, 1 / k, -x / k, -y / k);
    draw(c);
    const smooth = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = false;
    g.drawImage(pixCanvas, 0, 0, cw, ch, x, y, cw * k, ch * k);
    g.imageSmoothingEnabled = smooth;
  };
})(typeof window !== 'undefined' ? window : globalThis);
