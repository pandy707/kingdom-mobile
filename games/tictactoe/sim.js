/* Tic-Tac-Toe - rules and bots for Classic (3x3) and Kingdom (9 small boards in one big board).
   No DOM here (the test loads it in Node). Marks: 'X' = Red (cross), 'O' = Blue (circle). */
(function (root) {
  'use strict';
  const TTT = root.TTT || (root.TTT = {});
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  TTT.LINES = LINES;
  TTT.LEVELS = ['easy', 'medium', 'hard'];
  const other = (p) => (p === 'X' ? 'O' : 'X');
  TTT.other = other;

  // The line that won a 3x3 board (array of 9: 'X' | 'O' | null | 'D' for a drawn small board), or null.
  TTT.lineOf = function (b) {
    for (const l of LINES) if ((b[l[0]] === 'X' || b[l[0]] === 'O') && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]) return l;
    return null;
  };

  /* ---------- a game ---------- */
  // mode: 'classic' | 'kingdom'. first: who moves first ('X' or 'O').
  TTT.create = function (mode, first) {
    const k = mode === 'kingdom';
    return {
      mode: k ? 'kingdom' : 'classic', turn: first || 'X', over: null, moves: [],
      cells: k ? Array.from({ length: 9 }, () => Array(9).fill(null)) : Array(9).fill(null),
      small: k ? Array(9).fill(null) : null,   // who won each small board ('X' | 'O' | 'D')
      active: k ? -1 : 0,                      // which small board you must play in (-1 = any)
    };
  };

  // All legal moves: classic -> cell index; kingdom -> [board, cell].
  TTT.legal = function (g) {
    if (g.over) return [];
    if (g.mode === 'classic') return g.cells.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    const out = [];
    for (let b = 0; b < 9; b++) {
      if (g.small[b] || (g.active >= 0 && g.active !== b)) continue;
      for (let c = 0; c < 9; c++) if (!g.cells[b][c]) out.push([b, c]);
    }
    return out;
  };
  TTT.isLegal = (g, mv) => TTT.legal(g).some((m) => (g.mode === 'classic' ? m === mv : m[0] === mv[0] && m[1] === mv[1]));

  // Play a move for whoever's turn it is. Returns false if it isn't allowed.
  TTT.play = function (g, mv) {
    if (!TTT.isLegal(g, mv)) return false;
    const p = g.turn;
    if (g.mode === 'classic') {
      g.cells[mv] = p;
      const l = TTT.lineOf(g.cells);
      if (l) g.over = { winner: p, line: l };
      else if (g.cells.every(Boolean)) g.over = { winner: null };
    } else {
      const [b, c] = mv;
      g.cells[b][c] = p;
      if (TTT.lineOf(g.cells[b])) g.small[b] = p;
      else if (g.cells[b].every(Boolean)) g.small[b] = 'D';
      const l = TTT.lineOf(g.small);
      if (l) g.over = { winner: p, line: l };
      else if (g.small.every(Boolean)) {
        // every small board is decided with no line of three: most small boards wins, else a draw
        const nx = g.small.filter((s) => s === 'X').length, no = g.small.filter((s) => s === 'O').length;
        g.over = { winner: nx > no ? 'X' : no > nx ? 'O' : null, count: true };
      }
      // you are sent to the small board matching the square you picked (any board if that one is done)
      g.active = g.small[c] ? -1 : c;
    }
    g.moves.push(mv);
    if (!g.over) g.turn = other(p);
    return true;
  };

  TTT.clone = (g) => ({ mode: g.mode, turn: g.turn, over: g.over, moves: g.moves.slice(), active: g.active,
    cells: g.mode === 'classic' ? g.cells.slice() : g.cells.map((b) => b.slice()), small: g.small ? g.small.slice() : null });

  /* ---------- bots ---------- */
  // Classic: perfect play by looking at every possible game (it's small).
  function minimax(cells, me, turn, depth) {
    const l = TTT.lineOf(cells);
    if (l) return cells[l[0]] === me ? 10 - depth : depth - 10;
    if (cells.every(Boolean)) return 0;
    let best = turn === me ? -Infinity : Infinity;
    for (let i = 0; i < 9; i++) if (!cells[i]) {
      cells[i] = turn;
      const s = minimax(cells, me, other(turn), depth + 1);
      cells[i] = null;
      best = turn === me ? Math.max(best, s) : Math.min(best, s);
    }
    return best;
  }
  function classicBest(cells, me, R) {
    let best = [], bs = -Infinity;
    for (let i = 0; i < 9; i++) if (!cells[i]) {
      cells[i] = me; const s = minimax(cells, me, other(me), 1); cells[i] = null;
      if (s > bs) { bs = s; best = [i]; } else if (s === bs) best.push(i);
    }
    return best[Math.floor(R() * best.length)];
  }
  // The move that finishes a line for `who` on a 3x3 board, or -1.
  function finishing(cells, who) {
    for (const l of LINES) {
      const v = l.map((i) => cells[i]);
      if (v.filter((x) => x === who).length === 2 && v.includes(null)) return l[v.indexOf(null)];
    }
    return -1;
  }
  TTT._finishing = finishing;

  // Kingdom: score a position for `me` (bigger = better).
  function evalSmall(cells, me) {
    let s = 0;
    for (const l of LINES) {
      const v = l.map((i) => cells[i]), mine = v.filter((x) => x === me).length, theirs = v.filter((x) => x === other(me)).length;
      if (theirs === 0) s += [0, 1, 4, 0][mine]; if (mine === 0) s -= [0, 1, 4, 0][theirs];
    }
    return s;
  }
  function evalKingdom(g, me) {
    if (g.over) return g.over.winner === me ? 10000 : g.over.winner ? -10000 : 0;
    let s = 0;
    const meta = g.small.map((x) => (x === 'D' ? null : x));
    for (const l of LINES) {
      const v = l.map((i) => meta[i]), d = l.map((i) => g.small[i] === 'D');
      if (d.some(Boolean)) continue;
      const mine = v.filter((x) => x === me).length, theirs = v.filter((x) => x === other(me)).length;
      if (theirs === 0) s += [0, 30, 120, 0][mine]; if (mine === 0) s -= [0, 30, 120, 0][theirs];
    }
    for (let b = 0; b < 9; b++) {
      const w = b === 4 ? 1.5 : b % 2 === 0 ? 1.2 : 1;
      if (g.small[b] === me) s += 50 * w; else if (g.small[b] === other(me)) s -= 50 * w;
      else if (!g.small[b]) s += evalSmall(g.cells[b], me) * w;
    }
    // sending the rival to "any board" is a gift to them
    if (!g.over && g.active < 0) s += g.turn === me ? 15 : -15;
    return s;
  }
  function alphabeta(g, depth, a, b, me, deadline) {
    if (g.over || depth === 0 || Date.now() > deadline) return evalKingdom(g, me);
    const moves = TTT.legal(g);
    if (g.turn === me) {
      let v = -Infinity;
      for (const mv of moves) { const c = TTT.clone(g); TTT.play(c, mv); v = Math.max(v, alphabeta(c, depth - 1, a, b, me, deadline)); a = Math.max(a, v); if (a >= b) break; }
      return v;
    }
    let v = Infinity;
    for (const mv of moves) { const c = TTT.clone(g); TTT.play(c, mv); v = Math.min(v, alphabeta(c, depth - 1, a, b, me, deadline)); b = Math.min(b, v); if (a >= b) break; }
    return v;
  }

  // Pick a move for the side to play. level: 'easy' | 'medium' | 'hard'. R: random 0..1 function.
  TTT.botMove = function (g, level, R) {
    R = R || Math.random;
    const moves = TTT.legal(g), me = g.turn;
    if (!moves.length) return null;
    const rand = () => moves[Math.floor(R() * moves.length)];
    if (g.mode === 'classic') {
      if (level === 'easy') {
        // mostly random, but it will take a win that's right there now and then
        const w = finishing(g.cells, me);
        if (w >= 0 && R() < 0.5) return w;
        return R() < 0.75 ? rand() : classicBest(g.cells.slice(), me, R);
      }
      if (level === 'medium') {
        const w = finishing(g.cells, me), bl = finishing(g.cells, other(me));
        if (w >= 0 && R() < 0.95) return w;
        if (bl >= 0 && R() < 0.8) return bl;                // sometimes misses a block
        return R() < 0.6 ? classicBest(g.cells.slice(), me, R) : rand();
      }
      return classicBest(g.cells.slice(), me, R);
    }
    // Kingdom
    if (level === 'easy') {
      // win a small board if it can, otherwise random
      for (const [b, c] of moves) if (finishing(g.cells[b], me) === c && R() < 0.6) return [b, c];
      return rand();
    }
    const depth = level === 'hard' ? 4 : 1, deadline = Date.now() + (level === 'hard' ? 600 : 100);
    let best = [], bs = -Infinity;
    for (const mv of moves) {
      const c = TTT.clone(g); TTT.play(c, mv);
      let s = alphabeta(c, depth - 1, -Infinity, Infinity, me, deadline);
      if (level === 'medium') s += (R() - 0.5) * 60;          // a little sloppy
      if (s > bs) { bs = s; best = [mv]; } else if (s === bs) best.push(mv);
    }
    return best[Math.floor(R() * best.length)];
  };
})(typeof window !== 'undefined' ? window : globalThis);
