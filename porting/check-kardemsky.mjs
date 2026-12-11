#!/usr/bin/env node
"use strict";

/*
 * Logic test for kardemsky/kardemsky-core.js.
 *
 *   node porting/check-kardemsky.mjs
 *
 * 1. KardemskyCanvas, SqId and DominoId are transcribed a second time,
 *    literally from the bytecode (their own classes, the applet's loops and
 *    its FastRemoval while-loop included), and compared with the core:
 *    every 2x2 weight sequence (6^5), then random boards and random click
 *    sequences over ALL sizes 2..10 x 2..10, D 1..20 and both Speed settings.
 * 2. The page's claims are checked, not copied:
 *      - the 3x3 bird board needs exactly 5 steps;
 *      - equal colour totals and "each cell at most its neighbours' sum" are
 *        necessary (checked on every board reachable from zero, small sizes);
 *      - neither is sufficient alone, and the two together are not either
 *        (the page's 4x4 counterexample, and a smaller 3x4 one);
 *      - the complete answer is Hall's condition (max-flow), checked against
 *        the exhaustive reachable set and against every subset.
 * 3. The applet's own quirks: the extra weighted pair is a real domino only
 *    when N = 2, so a new board can be unsolvable; a greedy player can get
 *    stuck on a solvable board; Speed subtraction repeats D; Put back is exact.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("kardemsky/kardemsky-core.js", "KardemskyCore");

/* ------------------------------------------------------------ shared helpers */

const neighbours = (n, m, i, j) => {
  const out = [];
  if (i > 0) out.push([i - 1, j]);
  if (i + 1 < n) out.push([i + 1, j]);
  if (j > 0) out.push([i, j - 1]);
  if (j + 1 < m) out.push([i, j + 1]);
  return out;
};

const colourSums = (v) => {
  let dark = 0, light = 0;
  v.forEach((row, i) => row.forEach((x, j) => { if ((i + j) % 2 === 0) dark += x; else light += x; }));
  return [dark, light];
};

const balances = (v) => {
  const [dark, light] = colourSums(v);
  return dark === light;
};

const condII = (v) => {
  const n = v.length, m = v[0].length;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    let s = 0;
    for (const [i2, j2] of neighbours(n, m, i, j)) s += v[i2][j2];
    if (v[i][j] > s) return false;
  }
  return true;
};

const keyOf = (v) => v.map((r) => r.join(",")).join(";");

/** Every board with cells <= maxV reachable from zero by adding to adjacent pairs. */
function reachable(n, m, maxV) {
  const seen = new Set([keyOf(Array.from({ length: n }, () => new Array(m).fill(0)))]);
  const queue = [Array.from({ length: n }, () => new Array(m).fill(0))];
  while (queue.length) {
    const v = queue.pop();
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      for (const [i2, j2] of neighbours(n, m, i, j)) {
        if (i2 < i || (i2 === i && j2 < j)) continue;
        for (let k = 1; ; k++) {
          if (v[i][j] + k > maxV || v[i2][j2] + k > maxV) break;
          const w = v.map((r) => r.slice());
          w[i][j] += k; w[i2][j2] += k;
          const key = keyOf(w);
          if (!seen.has(key)) { seen.add(key); queue.push(w); }
        }
      }
    }
  }
  return seen;
}

/** Max flow (Dinic) on a small graph given as [from, to, capacity] triples. */
function maxFlow(size, edges, source, sink) {
  const g = Array.from({ length: size }, () => []);
  for (const [u, v, cap] of edges) {
    g[u].push({ to: v, cap, rev: g[v].length });
    g[v].push({ to: u, cap: 0, rev: g[u].length - 1 });
  }
  let flow = 0;
  for (;;) {
    const level = new Array(size).fill(-1);
    level[source] = 0;
    const queue = [source];
    while (queue.length) {
      const u = queue.shift();
      for (const e of g[u]) if (e.cap > 0 && level[e.to] < 0) { level[e.to] = level[u] + 1; queue.push(e.to); }
    }
    if (level[sink] < 0) return flow;
    const next = new Array(size).fill(0);
    const dfs = (u, f) => {
      if (u === sink) return f;
      for (; next[u] < g[u].length; next[u]++) {
        const e = g[u][next[u]];
        if (e.cap > 0 && level[e.to] === level[u] + 1) {
          const got = dfs(e.to, Math.min(f, e.cap));
          if (got > 0) { e.cap -= got; g[e.to][e.rev].cap += got; return got; }
        }
      }
      return 0;
    };
    let f;
    while ((f = dfs(source, Infinity)) > 0) flow += f;
  }
}

/**
 * Can the board be cleared? This is a transportation problem on the grid seen
 * as a bipartite graph (dark cells supply, light cells demand, neighbours are
 * the routes), so it is feasible exactly when a max flow fills every demand.
 */
function feasible(v) {
  const n = v.length, m = v[0].length;
  const dark = [], light = [], id = {};
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    if ((i + j) % 2 === 0) { id[`${i},${j}`] = dark.length; dark.push([i, j]); }
    else { id[`${i},${j}`] = light.length; light.push([i, j]); }
  }
  const totalDark = dark.reduce((s, [i, j]) => s + v[i][j], 0);
  const totalLight = light.reduce((s, [i, j]) => s + v[i][j], 0);
  if (totalDark !== totalLight) return false;
  const source = 0, sink = dark.length + light.length + 1;
  const edges = [];
  dark.forEach(([i, j], b) => edges.push([source, 1 + b, v[i][j]]));
  light.forEach(([i, j], w) => edges.push([1 + dark.length + w, sink, v[i][j]]));
  dark.forEach(([i, j], b) => {
    for (const [i2, j2] of neighbours(n, m, i, j)) edges.push([1 + b, 1 + dark.length + id[`${i2},${j2}`], 1e9]);
  });
  return maxFlow(sink + 1, edges, source, sink) === totalDark;
}

/** Hall's condition over every subset of dark cells (the cut condition). */
function hallHolds(v) {
  const n = v.length, m = v[0].length;
  const dark = [], light = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) ((i + j) % 2 === 0 ? dark : light).push([i, j]);
  if (!balances(v)) return false;
  for (let mask = 0; mask < 1 << dark.length; mask++) {
    let need = 0;
    const seen = new Set();
    dark.forEach(([i, j], b) => {
      if (!(mask & (1 << b))) return;
      need += v[i][j];
      for (const [i2, j2] of neighbours(n, m, i, j)) seen.add(`${i2},${j2}`);
    });
    let have = 0;
    for (const [i, j] of light) if (seen.has(`${i},${j}`)) have += v[i][j];
    if (need > have) return false;
  }
  return true;
}

/** Fewest adjacent-pair subtractions that clear the board, or Infinity. */
function fewestMoves(start) {
  const n = start.length, m = start[0].length;
  if (start.flat().every((x) => !x)) return 0;
  const seen = new Set([keyOf(start)]);
  let frontier = [start], depth = 0;
  while (frontier.length) {
    depth++;
    const next = [];
    for (const v of frontier) {
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        if (v[i][j] <= 0) continue;
        for (const [i2, j2] of neighbours(n, m, i, j)) {
          const most = Math.min(v[i][j], v[i2][j2]);
          for (let k = 1; k <= most; k++) {
            const w = v.map((r) => r.slice());
            w[i][j] -= k; w[i2][j2] -= k;
            const key = keyOf(w);
            if (seen.has(key)) continue;
            if (w.flat().every((x) => !x)) return depth;
            seen.add(key); next.push(w);
          }
        }
      }
    }
    frontier = next;
  }
  return Infinity;
}

/* ----------------------------------- 1. the applet's classes, transcribed */

/*
 * A literal second copy of KardemskyCanvas$SqId, $DominoId and KardemskyCanvas
 * (the parts the port keeps), fields and all. Its Random takes the same rand
 * function as the core so the two can be fed identical streams.
 */
class AppletSqId {
  constructor(canvas, I, J, Value) {
    this.canvas = canvas; this.I = I; this.J = J; this.Value = Value; this.Highlight = false;
  }
  SetHighlight(h) { this.Highlight = h; }
  SetValue(v) { this.Value = v; }
  Dist(other) { return Math.abs(this.I - other.I) + Math.abs(this.J - other.J); }
  IsNeighbor(other) { return this.Dist(other) === 1 && (this.I === other.I || this.J === other.J); }
  Remove(x) { this.Value -= x; }
  Add(x) { this.Value += x; }
  Clone() { return new AppletSqId(this.canvas, this.I, this.J, this.Value); }
  Finished() { return this.Value === 0; }
  HasMove() {
    if (this.Value <= 0) return false;
    const S = this.canvas.Squares, N = this.canvas.N, M = this.canvas.M;
    if (this.I - 1 >= 0 && S[this.I - 1][this.J].Value > 0) return true;
    if (this.I + 1 < N && S[this.I + 1][this.J].Value > 0) return true;
    if (this.J - 1 >= 0 && S[this.I][this.J - 1].Value > 0) return true;
    if (this.J + 1 < M && S[this.I][this.J + 1].Value > 0) return true;
    return false;
  }
}

class AppletDominoId {
  constructor(canvas, T1, T2) {
    this.canvas = canvas;
    this.Vertical = T1.J === T2.J;
    this.T1 = T1; this.T2 = T2;
  }
  Remove(x) {
    this.T1.Remove(x);
    this.T2.Remove(x);
    if (this.canvas.FastRemoval) {
      while (this.T1.Value >= this.canvas.D && this.T2.Value >= this.canvas.D) {
        this.T1.Remove(this.canvas.D);
        this.T2.Remove(this.canvas.D);
      }
    }
  }
  Add(x) { this.T1.Add(x); this.T2.Add(x); }
  Clone() { return new AppletDominoId(this.canvas, this.T1.Clone(), this.T2.Clone()); }
}

class AppletCanvas {
  constructor({ n, m, d, fast }, rand) {
    this.rand = rand;
    this.N = n; this.M = m; this.D = d; this.FastRemoval = fast;
    this.Squares = [];
    this.Pairs = [];
    this.Squ = null;
  }
  a(x) { return Math.round(x); }
  Random(min, max) { return this.a(this.rand() * (max - min) + min); }
  FillSquares() {
    let max = 5;      // local 1 in the bytecode
    let min = 0;      // local 2
    for (let i = 0; i < this.N; i++)
      for (let j = 0; j < this.M; j++)
        this.Squares[i] = this.Squares[i] || [], this.Squares[i][j] = new AppletSqId(this, i, j, 0);
    for (let i = 0; i < this.N; i++)
      for (let j = 1; j < this.M; j++) {
        const w = this.Random(min, max);
        this.Squares[i][j - 1].Add(w);
        this.Squares[i][j].Add(w);
      }
    for (let j = 0; j < this.M; j++)
      for (let i = 1; i < this.N; i++) {
        const w = this.Random(min, max);
        this.Squares[i - 1][j].Add(w);
        this.Squares[i][j].Add(w);
      }
    const w = this.Random(min, max);
    this.Squares[0][0].Add(w);
    this.Squares[this.N - 1][this.N % 2 === 1 ? 1 : 0].Add(w);
  }
  CheckFinished() {
    let finished = true, brk = false;
    for (let i = 0; !brk && i < this.N; i++)
      for (let j = 0; j < this.M; j++)
        if (!this.Squares[i][j].Finished()) { brk = true; finished = false; break; }
    if (!finished) {
      let any = false, brk2 = false;
      for (let i = 0; !brk2 && i < this.N; i++)
        for (let j = 0; j < this.M; j++)
          if (this.Squares[i][j].HasMove()) { any = true; brk2 = true; break; }
      if (!any) finished = true;
    }
    return finished;
  }
  GetSqu(i, j) {
    if (i < 0 || j < 0 || i >= this.N || j >= this.M) return null;
    return this.Squares[i][j];
  }
  mouseClicked(i, j) {
    const s = this.GetSqu(i, j);
    if (s === null || s.Value === 0) {
      if (this.Squ !== null) { this.Squ.SetHighlight(false); this.Squ = null; }
      return;
    }
    if (this.Squ === null) {
      if (s.HasMove()) { this.Squ = s; this.Squ.SetHighlight(true); }
    } else if (this.Squ.IsNeighbor(s)) {
      const domino = new AppletDominoId(this, this.Squ, s);
      this.Pairs.push(domino.Clone());
      domino.Remove(Math.min(this.D, Math.min(this.Squ.Value, s.Value)));
      this.Squ.SetHighlight(false);
      this.Squ = null;
    } else {
      this.Squ.SetHighlight(false);
      this.Squ = null;
    }
  }
  Pop() {
    if (this.Pairs.length === 0) return;
    const domino = this.Pairs.pop();
    this.Squares[domino.T1.I][domino.T1.J].SetValue(domino.T1.Value);
    this.Squares[domino.T2.I][domino.T2.J].SetValue(domino.T2.Value);
  }
  grid() { return this.Squares.map((row) => row.map((s) => s.Value)); }
  selected() { return this.Squ ? [this.Squ.I, this.Squ.J] : null; }
}

/** An RNG that returns the u whose round(5u) is the next wanted weight. */
function weightRng(digits) {
  let at = 0;
  return () => {
    const d = digits[at++];
    return d === 5 ? 0.999 : d / 5;
  };
}

/* --------------------------- 2. the board maker: every weight sequence, 2x2 */

{
  // FillSquares makes five draws on a 2x2 board: two horizontal, two
  // vertical, and the extra pair. All 6^5 sequences are tried.
  let differ = 0;
  const total = 6 ** 5;
  for (let code = 0; code < total; code++) {
    const digits = [];
    let c = code;
    for (let k = 0; k < 5; k++) { digits.push(c % 6); c = Math.floor(c / 6); }
    const app = new AppletCanvas({ n: 2, m: 2, d: 1, fast: false }, weightRng(digits));
    app.FillSquares();
    if (JSON.stringify(app.grid()) !== JSON.stringify(C.randomGrid(2, 2, weightRng(digits)))) differ++;
  }
  check("FillSquares matches the applet for all 6^5 weight sequences on 2x2", differ === 0, `${differ} of ${total} differ`);
}

/* ------------------- 3. the core against the applet, every size and option */

{
  const rand = rng(2024);
  let differ = 0, actions = 0, boards = 0;
  for (let n = 2; n <= 10; n++) {
    for (let m = 2; m <= 10; m++) {
      for (let d = 1; d <= 20; d++) {
        for (const fast of [false, true]) {
          const seed = Math.floor(rand() * 2 ** 31);
          let core = C.start({ n, m, d, fast }, rng(seed));
          const app = new AppletCanvas({ n, m, d, fast }, rng(seed));
          app.FillSquares();
          boards++;
          if (JSON.stringify(core.values) !== JSON.stringify(app.grid())) differ++;
          for (let t = 0; t < 25; t++) {
            const what = rand();
            if (what < 0.1) {
              core = C.undo(core);
              app.Pop();
            } else if (what < 0.18) {
              const nd = 1 + Math.floor(rand() * 20);
              core = C.setTake(core, nd);
              app.D = nd;
            } else if (what < 0.26) {
              const nf = !app.FastRemoval;
              core = C.setFast(core, nf);
              app.FastRemoval = nf;
            } else {
              const i = Math.floor(rand() * n), j = Math.floor(rand() * m);
              core = C.click(core, i, j);
              app.mouseClicked(i, j);
            }
            actions++;
            if (JSON.stringify(core.values) !== JSON.stringify(app.grid())) differ++;
            if (JSON.stringify(core.selected) !== JSON.stringify(app.selected())) differ++;
            if (core.pairs.length !== app.Pairs.length) differ++;
            if ((C.finished(core) !== null) !== app.CheckFinished()) differ++;
          }
        }
      }
    }
  }
  check(
    `the core matches the applet's classes over ${boards} boards and ${actions} random actions`,
    differ === 0,
    `${differ} states differ`,
  );
}

/* --------------------------------------------------- 4. the rules' first look */

{
  const s = C.start({}, rng(1));
  check(
    "a new board is 3x3, Take 1, Speed off, nothing picked, no pairs",
    s.n === 3 && s.m === 3 && s.d === 1 && s.fast === false &&
      s.selected === null && s.pairs.length === 0 &&
      s.values.length === 3 && s.values.every((r) => r.length === 3),
  );
}

/* ---------------------------------------- 5. the colour invariant (the page) */

{
  // Every board the applet makes has equal dark and light totals, and every
  // removal keeps them equal (it takes the same amount from one of each).
  let bad = 0, tried = 0;
  const rand = rng(99);
  for (let n = 2; n <= 10; n++) {
    for (let m = 2; m <= 10; m++) {
      for (let seed = 1; seed <= 40; seed++) {
        let s = C.start({ n, m, d: 1 + (seed % 20), fast: seed % 2 === 1 }, rng(seed * 131 + n * 17 + m));
        tried++;
        if (!balances(s.values)) bad++;
        for (let t = 0; t < 12; t++) {
          const i = Math.floor(rand() * n), j = Math.floor(rand() * m);
          s = C.click(s, i, j);
          if (!balances(s.values)) bad++;
          if (s.values.some((row) => row.some((x) => x < 0))) bad++;
        }
      }
    }
  }
  check("dark and light totals stay equal on every board and after every removal", bad === 0, `${bad} failures in ${tried} boards`);
}

/* ----------------------------------- 6. the page's conditions, exhaustively */

{
  // A board is solvable iff it is reachable from zero by adding to adjacent
  // pairs. Every reachable board must satisfy the page's two conditions.
  let failures = 0, boards = 0;
  const sizes = [[2, 2, 6], [2, 3, 4], [3, 3, 3]];
  for (const [n, m, maxV] of sizes) {
    for (const v of reachable(n, m, maxV)) {
      const board = v.split(";").map((row) => row.split(",").map(Number));
      boards++;
      if (!balances(board)) failures++;
      if (!condII(board)) failures++;
    }
  }
  check(`every board reachable from zero satisfies both page conditions (${sizes.map((s) => s.join("x")).join(", ")})`, failures === 0, `${failures} failures in ${boards} boards`);
}

{
  // ...and within the same bound, reachable really is the whole story:
  // feasible (a max-flow decomposition exists) iff reachable from zero.
  let wrong = 0, tried = 0;
  for (const [n, m, maxV] of [[2, 2, 6], [3, 3, 3]]) {
    const reach = reachable(n, m, maxV);
    const total = (maxV + 1) ** (n * m);
    for (let code = 0; code < total; code++) {
      let c = code;
      const v = Array.from({ length: n }, () => Array.from({ length: m }, () => {
        const x = c % (maxV + 1); c = Math.floor(c / (maxV + 1)); return x;
      }));
      tried++;
      if (feasible(v) !== reach.has(keyOf(v))) wrong++;
    }
  }
  check("a board can be cleared exactly when it is reachable from zero (all bounded boards on 2x2 and 3x3)", wrong === 0, `${wrong} of ${tried} disagree`);
}

{
  // The page's bird board: 0 3 2 / 6 7 0 / 4 9 5, two empty cages.
  const birds = [[0, 3, 2], [6, 7, 0], [4, 9, 5]];
  const empties = birds.flat().filter((x) => x === 0).length;
  const least = fewestMoves(birds);
  check("the page's 3x3 bird board has two empty cages and needs exactly 5 steps", empties === 2 && least === 5, `empty ${empties}, fewest ${least}`);
}

{
  // Neither condition alone is enough: each example satisfies one and not
  // the other, and neither can be cleared.
  const equalButIIFails = [[0, 0, 1], [1, 0, 0]];
  const iiButUnequal = [[1, 1], [1, 0]];
  const a = balances(equalButIIFails) && !condII(equalButIIFails) && !feasible(equalButIIFails);
  const b = !balances(iiButUnequal) && condII(iiButUnequal) && !feasible(iiButUnequal);
  check("each necessary condition alone is not sufficient", a && b);
}

{
  // The page's claim: both conditions together are still not sufficient.
  // Its 4x4 example (read from the page's picture) and a smaller 3x4 one.
  const pageExample = [[5, 4, 6, 1], [2, 5, 2, 2], [3, 2, 3, 7], [4, 3, 8, 3]];
  const small = [[1, 0, 1, 1], [1, 0, 1, 0], [1, 0, 0, 0]];
  const pageOk = balances(pageExample) && condII(pageExample) && !feasible(pageExample);
  const smallOk = balances(small) && condII(small) && !feasible(small);
  const smallest = (() => {
    for (let total = 1; total <= 6; total++) {
      for (let code = 0; code < 3 ** 12; code++) {
        let c = code, t = 0;
        const v = [];
        for (let i = 0; i < 3; i++) {
          const row = [];
          for (let j = 0; j < 4; j++) { const x = c % 3; c = Math.floor(c / 3); row.push(x); t += x; }
          v.push(row);
        }
        if (t !== total) continue;
        if (balances(v) && condII(v) && !feasible(v)) return v;
      }
    }
    return null;
  })();
  check(
    "both page conditions together are not sufficient (4x4 page example, 3x4 example, smallest search)",
    pageOk && smallOk && smallest !== null,
    JSON.stringify({ pageOk, smallOk, smallest }),
  );
}

{
  // Hall's condition over every subset IS the answer to the page's question.
  let wrong = 0, tried = 0;
  const rand = rng(555);
  for (let t = 0; t < 400; t++) {
    const n = 2 + Math.floor(rand() * 4), m = 2 + Math.floor(rand() * 4);
    const v = Array.from({ length: n }, () => Array.from({ length: m }, () => Math.floor(rand() * 4)));
    tried++;
    if (hallHolds(v) !== feasible(v)) wrong++;
  }
  check("Hall's condition over all subsets agrees with the max-flow feasibility on random boards", wrong === 0, `${wrong} of ${tried} disagree`);
}

/* ------------------------------------------- 7. the applet's own quirks */

{
  // The extra weighted pair joins (0,0) and (N-1, 0 or 1): a real domino only
  // for N = 2 - but always one dark and one light cell, so it never breaks the
  // colour invariant. For N > 2 it can make the new board unsolvable.
  let adjacent = 0, sameColour = 0;
  for (let n = 2; n <= 10; n++) {
    const a = [0, 0];
    const b = [n - 1, n % 2 === 1 ? 1 : 0];
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1) adjacent++;
    if ((a[0] + a[1]) % 2 === (b[0] + b[1]) % 2) sameColour++;
  }
  check("the applet's extra pair is adjacent only when N = 2 and never shares a colour", adjacent === 1 && sameColour === 0);
}

{
  // A concrete new board that cannot be cleared: the first bad seed for 3x3.
  let seed = 0, board = null;
  for (let s = 1; s <= 1000 && !board; s++) {
    const v = C.randomGrid(3, 3, rng(s));
    if (!feasible(v)) { seed = s; board = v; }
  }
  check("an applet-made board can be unsolvable (the extra pair is not a real domino)", board !== null && !feasible(board), `seed ${seed}: ${JSON.stringify(board)}`);
  let allFeasible = true;
  for (let s = 1; s <= 300; s++) if (!feasible(C.randomGrid(2, 2, rng(s)))) allFeasible = false;
  check("on 2x2 every applet-made board is solvable (the extra pair is a real domino)", allFeasible);
}

{
  // Greedy can get stuck even when the board can be cleared: this board is a
  // sum of dominoes, but taking (1,0)-(1,1) by 7 then (1,1)-(1,2) by 3 leaves
  // two isolated 1s.
  const v = [[1, 0, 0], [7, 10, 4]];
  let s = {
    n: 2, m: 3, d: 7, fast: false,
    values: v.map((r) => r.slice()), selected: null, pairs: [],
  };
  s = C.click(s, 1, 0); // pick 7
  s = C.click(s, 1, 1); // 7 from both
  s = C.click(s, 1, 1); // pick 3
  s = C.click(s, 1, 2); // 3 from both
  check(
    "a greedy removal order can get stuck on a board that can be cleared",
    feasible(v) && JSON.stringify(s.values) === JSON.stringify([[1, 0, 0], [0, 0, 1]]) && C.finished(s) === "stuck",
  );
}

/* ------------------------------------ 8. Take, Speed subtraction, Put back */

{
  // Take with Speed off: min(D, both values), for every pair of values.
  let wrong = 0, tried = 0;
  for (let v1 = 1; v1 <= 40; v1++) for (let v2 = 1; v2 <= 40; v2++) {
    for (let d = 1; d <= 20; d++) {
      const base = { n: 2, m: 2, d, fast: false, values: [[v1, v2], [0, 0]], selected: [0, 0], pairs: [] };
      const after = C.click(base, 0, 1);
      const take = Math.min(d, v1, v2);
      tried++;
      if (after.values[0][0] !== v1 - take || after.values[0][1] !== v2 - take) wrong++;
    }
  }
  check("Take removes min(D, both numbers) with Speed off", wrong === 0, `${wrong} of ${tried} wrong`);
}

{
  // Speed subtraction: after the first take, D is removed again while both
  // cells still hold at least D.
  let wrong = 0, tried = 0;
  for (let v1 = 1; v1 <= 40; v1++) for (let v2 = 1; v2 <= 40; v2++) {
    for (let d = 1; d <= 20; d++) {
      const base = { n: 2, m: 2, d, fast: true, values: [[v1, v2], [0, 0]], selected: [0, 0], pairs: [] };
      const after = C.click(base, 0, 1);
      const take = Math.min(d, v1, v2);
      const extra = d * Math.min(Math.floor((v1 - take) / d), Math.floor((v2 - take) / d));
      tried++;
      if (after.values[0][0] !== v1 - take - extra || after.values[0][1] !== v2 - take - extra) wrong++;
    }
  }
  check("Speed subtraction keeps taking D while both numbers are at least D", wrong === 0, `${wrong} of ${tried} wrong`);
}

{
  // Put back is exact: the pair's two numbers return to what they were.
  let bad = 0, tried = 0;
  const rand = rng(77);
  for (let t = 0; t < 500; t++) {
    const n = 2 + Math.floor(rand() * 5), m = 2 + Math.floor(rand() * 5);
    let s = C.start({ n, m, d: 1 + Math.floor(rand() * 20), fast: rand() < 0.5 }, rng(t + 1));
    for (let q = 0; q < 6; q++) {
      const before = JSON.stringify(s.values);
      const i = Math.floor(rand() * n), j = Math.floor(rand() * m);
      const i2 = Math.floor(rand() * n), j2 = Math.floor(rand() * m);
      s = C.click(s, i, j);
      s = C.click(s, i2, j2);
      if (s.pairs.length) {
        tried++;
        const undone = C.undo(s);
        if (JSON.stringify(undone.values) !== before || undone.pairs.length !== s.pairs.length - 1) bad++;
        s = undone;
      }
    }
  }
  check("Put back restores both numbers exactly", bad === 0, `${bad} of ${tried} wrong`);
}

/* ------------------------------------- 9. picking, finishing and the options */

{
  const board = (values, selected = null) => ({ n: values.length, m: values[0].length, d: 1, fast: false, values, selected, pairs: [] });
  const noNeighbour = board([[1, 0], [0, 1]]);
  const pickZero = board([[1, 1], [0, 0]], [0, 0]);
  const pickNonNeighbour = board([[1, 1], [1, 1]], [0, 0]);
  const pickSelf = board([[1, 1], [0, 0]], [0, 0]);
  const offBoard = board([[1, 1], [0, 0]], [0, 0]);
  const ok =
    C.click(noNeighbour, 0, 0).selected === null &&
    C.click(pickZero, 1, 1).selected === null &&
    C.click(pickNonNeighbour, 1, 1).selected === null &&
    C.click(pickSelf, 0, 0).selected === null &&
    C.click(offBoard, -1, 0).selected === null;
  check("a lone number cannot be picked, and a zero, a diagonal, the same cell or the edge clears the pick", ok);
}

{
  const board = (values) => ({ n: values.length, m: values[0].length, d: 1, fast: false, values, selected: null, pairs: [] });
  const cleared = board([[0, 0], [0, 0]]);
  const stuck = board([[1, 0], [0, 1]]);
  const open = board([[1, 1], [0, 0]]);
  const oneMove = C.click(open, 0, 0);
  check(
    "the board is finished when every cell is zero or when nothing can move",
    C.finished(cleared) === "zero" && C.finished(stuck) === "stuck" &&
      C.finished(open) === null && C.finished(C.click(oneMove, 0, 1)) === "zero",
  );
}

{
  // Ranges: N, M 2..10, D 1..20. Changing N or M makes a new board and
  // forgets the pairs; changing D or Speed keeps the board.
  const s = C.start({ n: 3, m: 3, d: 1 }, rng(5));
  const played = C.click(C.click(s, 0, 0), 0, 1);
  const clamped = C.setTake(played, 99);
  const resized = C.resize(played, 99, 1, rng(6));
  const kept = C.setFast(C.setTake(played, 7), true);
  check(
    "options keep the applet's ranges: N, M 2..10, D 1..20, resize resets, D and Speed do not",
    clamped.d === 20 && resized.n === 10 && resized.m === 2 && resized.pairs.length === 0 &&
      resized.d === played.d && kept.d === 7 && kept.fast === true &&
      JSON.stringify(kept.values) === JSON.stringify(played.values) && kept.pairs.length === played.pairs.length,
  );
}

done("kardemsky");
