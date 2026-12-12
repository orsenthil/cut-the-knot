#!/usr/bin/env node
"use strict";

/*
 * Logic test for represent/represent-core.js.
 *
 *   node porting/check-represent.mjs
 *
 * Three parts:
 *  1. the applet's own rules: the {N/Q} star, the drag that places a coin on
 *     the far end of an edge, the ranges of N and Q and how one pulls the
 *     other, the blank state when they share a factor, and the eyes that go
 *     wide exactly when no two coins touch;
 *  2. the page's claims, checked over the whole parameter space where they
 *     are discrete: the star is gcd(N,Q) polygons of N/gcd vertices each, N-1
 *     coins are reachable and N are not, a vertex with two coin neighbours is
 *     dead forever, and from one block of coins exactly two moves keep one
 *     block (so the page's strategy always reaches N-1);
 *  3. the applet's methods written a second time straight from the bytecode -
 *     gcd, Reciprocal, the two clamp branches of mousePressed, reset()'s
 *     geometry, GeoSDoub.Dist/NearestPoint, GetEndPoint and CheckFinished -
 *     and compared with the core for every N and Q, several board sizes and
 *     a grid of cursor positions.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("represent/represent-core.js", "RepresentCore");

const P = (x, y) => ({ x, y });
const N_RANGE = [];
for (let n = C.MIN_N; n <= C.MAX_N; n++) N_RANGE.push(n);
const Q_RANGE = [];
for (let q = C.MIN_Q; q <= C.MAX_Q; q++) Q_RANGE.push(q);
const PAIRS = [];
for (const n of N_RANGE) for (const q of Q_RANGE) PAIRS.push([n, q]);
const SIZES = [[400, 270], [400, 300], [720, 360], [375, 250]];

const popcount = (mask) => {
  let c = 0;
  for (; mask; mask &= mask - 1) c++;
  return c;
};

/* -------------------------------------------------- 1. the applet's rules */

{
  const s = C.start();
  equal("the applet opens with N = 8", s.n, 8);
  equal("the applet opens with Q = 3 (the page's classical case)", s.q, 3);
  equal("no coins at the start", s.reached, []);
  equal("the applet's {N/D} label", C.symbol(s), "{8/3}");
  check("the opening position is not over", C.result(s) === null);
  check("the star is not blank at 8 and 3", !C.blank(8, 3));

  const placed = C.place(s, 0, 1);
  check("a drag from dot 0 to its neighbour 1 places a coin", placed !== null && placed.reached[0] === 1);
  check("the original position is unchanged", s.reached.length === 0);
  check("the coin cannot be moved twice to the same dot", C.place(placed, 2, 1) === null);
  check("a drag must start on an empty dot", C.place(placed, 1, 2) === null);
  check("a drag must stay on an edge", C.place(s, 0, 3) === null);
  check("a drag cannot stay on one dot", C.place(s, 0, 0) === null);
  check("a drag cannot jump off the circle", C.place(s, 0, 8) === null && C.place(s, -1, 0) === null);

  const wrapped = C.place(s, 7, 0);
  check("the edge from the last dot to the first wraps around", wrapped !== null && wrapped.reached[0] === 0);

  check("Reset clears the coins", C.reset(placed).reached.length === 0);
  check("Reset keeps N, Q and Hint", C.reset(C.setHint(placed, true)).hint === true);

  const coupledDown = C.setN(placed, 4);
  equal("N = 4 pulls Q down to 3 or less", [coupledDown.n, coupledDown.q], [4, 3]);
  const coupledUp = C.setQ(placed, 9);
  equal("Q = 9 pushes N up to 10", [coupledUp.n, coupledUp.q], [10, 9]);
  equal("N is clamped to 3..17", [C.setN(s, 2).n, C.setN(s, 99).n], [3, 17]);
  equal("Q is clamped to 1..16", [C.setQ(s, 0).q, C.setQ(s, 99).q], [1, 16]);
  check("changing N clears the coins", coupledDown.reached.length === 0);

  const blank = C.start({ n: 6, q: 4 });
  check("6 and 4 share a factor, so the applet's star is blank", C.blank(blank.n, blank.q));
  check("a blank star refuses a drag", C.press(blank, 0) === null);
  check("a blank star has no legal moves", C.legalMoves(blank).length === 0);

  const wide = C.start({ n: 8, q: 3 });
  check("the eyes are wide when no coins are adjacent", C.isIndependent(wide));
  const three = C.place(C.place(wide, 0, 1), 2, 3);
  check("two separated coins keep the eyes wide", C.isIndependent(three));
  const touching = C.place(three, 7, 0);
  check("a coin next to another closes the eyes", !C.isIndependent(touching));

  let walk = C.start();
  for (let k = 1; k <= 7; k++) walk = C.place(walk, (k + 1) % 8, k % 8);
  check("seven coins in a row are reachable", walk.reached.length === 7);
  check("the page's object counts as done", C.result(walk) === "done");
  check("with one empty dot left there is no move", C.legalMoves(walk).length === 0);
  check("the goal message says N-1 is the most", C.describe(walk).includes("All 7 coins are down"));
  check("the blank message names the number of polygons", C.describe(C.start({ n: 8, q: 6 })).includes("2 separate polygons"));
  const deadEnd = C.place(C.place(C.place(C.place(C.start(), 1, 0), 1, 2), 3, 4), 5, 6);
  check("the dead-end message appears when every empty dot is blocked",
    C.result(deadEnd) === "done" && C.describe(deadEnd).includes("No more moves"));
}

/* --------------------------------- 2. the page's claims, where they are discrete */

/* The page: "Draw an {N/D} star polygon ... N vertices uniformly distributed
   on a circle, but connected by counting the D-th neighbor." */
{
  let ok = true;
  for (const [n, q] of PAIRS) {
    const g = C.layout(n, q, 400, 270);
    for (let k = 0; k < n; k++) {
      // The star's step from dot k to dot k+1 is Q angular steps.
      const a = Math.atan2(g.leftDots[k].y - g.leftCenter.y, g.leftDots[k].x - g.leftCenter.x);
      const b = Math.atan2(g.leftDots[(k + 1) % n].y - g.leftCenter.y, g.leftDots[(k + 1) % n].x - g.leftCenter.x);
      let d = (b - a) / g.step; // in base angular steps
      d = ((d % n) + n) % n;
      const want = ((q % n) + n) % n;
      const diff = Math.min(Math.abs(d - want), n - Math.abs(d - want));
      if (diff > 0.25) ok = false;
    }
  }
  check("the star always joins each dot to its Q-th neighbour", ok);

  let regular = true;
  for (const n of N_RANGE) {
    const g = C.layout(n, 1, 400, 270);
    for (let k = 0; k < n; k++) {
      // the same angle on both circles; Java's int truncation may differ by 1
      if (Math.abs(g.leftDots[k].x - g.leftCenter.x - (g.rightDots[k].x - g.rightCenter.x)) > 1) regular = false;
      if (Math.abs(g.leftDots[k].y - g.leftCenter.y - (g.rightDots[k].y - g.rightCenter.y)) > 1) regular = false;
    }
  }
  check("Q = 1 draws a regular polygon, as the page says", regular);

  /* "When N and D have a common factor ... a collection of polygons with
     fewer vertices": gcd components, each an (N/gcd)-gon. */
  let components = true;
  for (const [n, q] of PAIRS) {
    const g = C.gcd(n, q);
    const seen = new Set();
    let cycles = 0;
    for (let s = 0; s < n; s++) {
      if (seen.has(s)) continue;
      cycles++;
      let p = s;
      let len = 0;
      do {
        seen.add(p);
        p = (p + q) % n;
        len++;
      } while (p !== s);
      if (len !== n / g) components = false;
    }
    if (cycles !== g) components = false;
  }
  check("a common factor g gives exactly g polygons of N/g vertices", components);

  let single = true;
  for (const [n, q] of PAIRS) {
    if (C.gcd(n, q) !== 1) continue;
    const seen = new Set();
    let p = 0;
    for (let i = 0; i < n; i++) {
      seen.add(p);
      p = (p + q) % n;
    }
    if (seen.size !== n || p !== 0) single = false;
  }
  check("mutually prime N and Q make one closed thread", single);
}

/* "The object is to place 7 coins (N-1 in general)": reachable, and the most
   possible. A vertex can only be filled while it has an empty neighbour, so
   once N-1 are down the last one is blocked. */
{
  let reachable = true;
  let maxIsNMinus1 = true;
  let noneStuckAtZero = true;
  const stickEarly = [];
  for (const n of N_RANGE) {
    const seen = new Set([0]);
    const queue = [0];
    let max = 0;
    let stuckBelowGoal = false;
    while (queue.length) {
      const mask = queue.shift();
      const k = popcount(mask);
      if (k > max) max = k;
      let moves = 0;
      for (let v = 0; v < n; v++) {
        if (mask & (1 << v)) continue;
        const nb = [(v + 1) % n, (v + n - 1) % n];
        const sources = nb.filter((u) => !(mask & (1 << u))).length;
        if (!sources) continue;
        moves += sources;
        const next = mask | (1 << v);
        if (!seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
      if (moves === 0 && k === 0) noneStuckAtZero = false;
      if (moves === 0 && k > 0 && k < n - 1) stuckBelowGoal = true;
    }
    if (max !== n - 1) maxIsNMinus1 = false;
    if (!seen.has(((1 << n) - 1) ^ 1)) reachable = false;
    if (stuckBelowGoal) stickEarly.push(n);
  }
  check("N-1 coins are always reachable", reachable);
  check("no position ever holds N coins, so N-1 is the most", maxIsNMinus1);
  check("an empty board always has a move", noneStuckAtZero);
  check("bad play can get stuck below N-1 for every N >= 4", stickEarly.length === N_RANGE.filter((n) => n >= 4).length);
}

/* "A coinless vertex is unreachable if both its neighbors have coins on
   them."  The inductive step, over every reachable position: no move can
   fill such a vertex while its neighbours stay filled.  For N <= 8 the whole
   future is searched as well. */
{
  let invariant = true;
  let brute = true;
  for (const n of N_RANGE) {
    const seen = new Set([0]);
    const queue = [0];
    while (queue.length) {
      const mask = queue.shift();
      for (let v = 0; v < n; v++) {
        if (mask & (1 << v)) continue;
        const n1 = (v + 1) % n;
        const n2 = (v + n - 1) % n;
        const both = (mask & (1 << n1)) && (mask & (1 << n2));
        if (both) {
          // the only way to fill v is from an empty neighbour; both are filled
          const sources = [n1, n2].filter((u) => !(mask & (1 << u))).length;
          if (sources) invariant = false;
        }
        const sources = [n1, n2].filter((u) => !(mask & (1 << u))).length;
        if (sources) {
          const next = mask | (1 << v);
          if (!seen.has(next)) {
            seen.add(next);
            queue.push(next);
          }
        }
      }
      if (n <= 8) {
        for (let v = 0; v < n; v++) {
          if (mask & (1 << v)) continue;
          if (!((mask & (1 << ((v + 1) % n))) && (mask & (1 << ((v + n - 1) % n))))) continue;
          // search every future of this position; v must never appear
          const inner = new Set([mask]);
          const innerQueue = [mask];
          while (innerQueue.length) {
            const m = innerQueue.shift();
            if (m & (1 << v)) brute = false;
            for (let w = 0; w < n; w++) {
              if (m & (1 << w)) continue;
              const src = [(w + 1) % n, (w + n - 1) % n].filter((u) => !(m & (1 << u))).length;
              if (!src) continue;
              const nx = m | (1 << w);
              if (!inner.has(nx)) {
                inner.add(nx);
                innerQueue.push(nx);
              }
            }
          }
        }
      }
    }
  }
  check("a blocked empty vertex can never be filled (inductive step, all N)", invariant);
  check("and a full search for N <= 8 never fills one", brute);
}

/* "Place coins at adjacent vertices so that ... just one stretch of empty
   nodes and just one stretch of filled nodes ... At every step (excluding the
   first) there are exactly two correct moves." */
{
  const isBlock = (n, mask) => {
    if (mask === 0 || mask === (1 << n) - 1) return false;
    let edges = 0; // filled-to-empty edges around the cycle: two for one block
    for (let i = 0; i < n; i++) {
      const a = !!(mask & (1 << i));
      const b = !!(mask & (1 << ((i + 1) % n)));
      if (a !== b) edges++;
    }
    return edges === 2;
  };
  let twoCorrect = true;
  let totalMoves = true;
  let mistakesPossible = true;
  let strategyReaches = true;
  for (const n of N_RANGE) {
    for (let a = 0; a < n; a++) {
      for (let k = 1; k <= n - 2; k++) {
        let mask = 0;
        for (let j = 0; j < k; j++) mask |= 1 << ((a + j) % n);
        const g = { n, q: 1, reached: [] };
        for (let i = 0; i < n; i++) if (mask & (1 << i)) g.reached.push(i);
        const moves = C.legalMoves(g);
        const correct = moves.filter((m) => {
          const next = C.place(g, m.from, m.to);
          let nm = 0;
          for (const i of next.reached) nm |= 1 << i;
          return isBlock(n, nm) && popcount(nm) === k + 1;
        });
        if (correct.length !== 2) twoCorrect = false;
        if (moves.length !== 2 * (n - k - 1)) totalMoves = false;
        if (n - k - 1 >= 3 && moves.length <= 2) mistakesPossible = false;
      }
    }
    // follow the block strategy from one coin to N-1
    let reached = [0];
    while (reached.length < n - 1) {
      const g = { n, q: 1, reached };
      const correct = C.legalMoves(g).filter((m) => {
        const next = C.place(g, m.from, m.to);
        let nm = 0;
        for (const i of next.reached) nm |= 1 << i;
        return isBlock(n, nm);
      });
      if (correct.length !== 2) { strategyReaches = false; break; }
      reached = C.place(g, correct[reached.length % 2].from, correct[reached.length % 2].to).reached;
    }
    if (reached.length !== n - 1) strategyReaches = false;
  }
  check("from one block exactly two moves keep one block", twoCorrect);
  check("the other moves of a block are 2*(gaps-1), as counted", totalMoves);
  check("with three or more gaps there are more than two moves to get wrong", mistakesPossible);
  check("always taking a block-keeping move reaches N-1", strategyReaches);
}

/* The page's Pythagorean paragraph: the end is chosen by the shorter distance
   to the two edges, only after the cursor has left the pressed dot, and a tie
   is refused. */
{
  let midpointOk = true;
  let tooClose = true;
  for (const [n, q] of PAIRS) {
    if (!C.coprime(n, q)) continue; // the applet draws nothing on a blank star
    const g = C.layout(n, q, 400, 270);
    for (let s = 0; s < n; s++) {
      const c1 = (s + 1) % n;
      const c2 = (s + n - 1) % n;
      const mid1 = P((g.leftDots[s].x + g.leftDots[c1].x) / 2, (g.leftDots[s].y + g.leftDots[c1].y) / 2);
      const mid2 = P((g.leftDots[s].x + g.leftDots[c2].x) / 2, (g.leftDots[s].y + g.leftDots[c2].y) / 2);
      if (C.edgeChoice({ n, q }, s, mid1, 400, 270, 8) !== c1) midpointOk = false;
      if (C.edgeChoice({ n, q }, s, mid2, 400, 270, 8) !== c2) midpointOk = false;
      const near = P(g.leftDots[s].x + 1, g.leftDots[s].y + 1);
      if (C.edgeChoice({ n, q }, s, near, 400, 270, 8) !== -1) tooClose = false;
    }
  }
  check("a cursor on an edge chooses that edge", midpointOk);
  check("a cursor still on the pressed dot chooses nothing", tooClose);

  // N = 4, Q = 1, start = 1: the cursor (0, 231) is equidistant from the two
  // edges (70.7106... each), so the applet refuses to choose.
  const tie = C.edgeChoice({ n: 4, q: 1 }, 1, P(0, 231), 400, 270, 8);
  check("an exact tie between the edges chooses nothing", tie === -1);
}

/* ---------------------------------- 3. the applet's methods, a second transcription */

/* gcd: recursive in the applet. */
function gcd2(a, b) {
  if (b === 0) return a;
  return gcd2(b, a % b);
}
{
  let same = true;
  for (let a = 1; a <= 17; a++) for (let b = 1; b <= 17; b++) if (C.gcd(a, b) !== gcd2(a, b)) same = false;
  check("gcd agrees with Euclid on every pair 1..17", same);
}

/* Reciprocal(): the least r in 1..N-1 with r*Q = 1 (mod N), else 1. */
function reciprocal2(n, q) {
  for (let r = 1; r < n; r++) if ((r * q) % n === 1) return r;
  return 1;
}
{
  let same = true;
  for (const [n, q] of PAIRS) if (C.reciprocal(n, q) !== reciprocal2(n, q)) same = false;
  check("the reciprocal agrees for every N and Q", same);
  check("8 and 3 have the reciprocal 3", C.reciprocal(8, 3) === 3);
}

/* mousePressed's two branches. */
function clampN2(n, q) {
  n = Math.max(3, Math.min(17, n));
  if (n - 1 < q) q = n - 1;
  return [n, q];
}
function clampQ2(n, q) {
  q = Math.max(1, Math.min(16, q));
  if (n - 1 < q) n = q + 1;
  return [n, q];
}
{
  let sameN = true;
  let sameQ = true;
  for (const [n, q] of PAIRS) {
    for (let tryN = 2; tryN <= 18; tryN++) {
      const s = C.setN({ n, q, reached: [], moves: 0, hint: false, explored: false }, tryN);
      const [en, eq] = clampN2(tryN, q);
      if (s.n !== en || s.q !== eq) sameN = false;
    }
    for (let tryQ = 0; tryQ <= 17; tryQ++) {
      const s = C.setQ({ n, q, reached: [], moves: 0, hint: false, explored: false }, tryQ);
      const [en, eq] = clampQ2(n, tryQ);
      if (s.n !== en || s.q !== eq) sameQ = false;
    }
  }
  check("the N control clamps and pulls Q down, for every N and Q", sameN);
  check("the Q control clamps and pushes N up, for every N and Q", sameQ);
}

/* reset()'s geometry: the same formulas, written from the bytecode. */
function layout2(n, q, w, h) {
  const rad = Math.min((w / 6) | 0, ((h - 60) / 3) | 0);
  const step = 6.283185307179586 / n;
  const cxL = (w / 4) | 0;
  const cxR = ((3 * w) / 4) | 0;
  const cy = ((h + 60) / 2) | 0;
  const L = [];
  const R = [];
  for (let k = 0; k < n; k++) {
    L.push(P((cxL + rad * Math.cos(k * step * q)) | 0, (cy + rad * Math.sin(k * step * q)) | 0));
    R.push(P((cxR + rad * Math.cos(k * step)) | 0, (cy + rad * Math.sin(k * step)) | 0));
  }
  return { rad, step, cxL, cxR, cy, L, R };
}
{
  let same = true;
  for (const [n, q] of PAIRS) {
    for (const [w, h] of SIZES) {
      const g = C.layout(n, q, w, h);
      const e = layout2(n, q, w, h);
      if (g.radius !== e.rad || g.step !== e.step) same = false;
      if (g.leftCenter.x !== e.cxL || g.rightCenter.x !== e.cxR || g.leftCenter.y !== e.cy) same = false;
      for (let k = 0; k < n; k++) {
        if (g.leftDots[k].x !== e.L[k].x || g.leftDots[k].y !== e.L[k].y) same = false;
        if (g.rightDots[k].x !== e.R[k].x || g.rightDots[k].y !== e.R[k].y) same = false;
      }
    }
  }
  check("the layout matches reset() for every N, Q and board size", same);
}

/* GeoSDoub.Dist(point, line) and NearestPoint(point, a, b). */
function lineDist2(p, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if ((p.x - a.x) ** 2 + (p.y - a.y) ** 2 < 0.1) return 0;
  const dot = dx * (p.x - a.x) + dy * (p.y - a.y);
  const t = dot / (dx * dx + dy * dy);
  const qx = (a.x - p.x) + dx * t;
  const qy = (a.y - p.y) + dy * t;
  return Math.sqrt(qx * qx + qy * qy);
}
function nearest2(p, a, b) {
  if ((p.x - a.x) ** 2 + (p.y - a.y) ** 2 < 0.1) return P(p.x, p.y);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return P(a.x + dx * t, a.y + dy * t);
}
{
  let sameDist = true;
  let sameNear = true;
  for (const [n, q] of PAIRS.slice(0, 60)) {
    const g = C.layout(n, q, 400, 270);
    for (let s = 0; s < n; s++) {
      for (const e of [ (s + 1) % n, (s + n - 1) % n ]) {
        for (const p of [P(0, 0), P(100, 160), P(190, 90), P(250, 220), P(g.leftDots[s].x + 13, g.leftDots[s].y - 7)]) {
          if (Math.abs(C.lineDist(p, g.leftDots[s], g.leftDots[e]) - lineDist2(p, g.leftDots[s], g.leftDots[e])) > 1e-9) sameDist = false;
          const a = C.nearestOnLine(p, g.leftDots[s], g.leftDots[e]);
          const b = nearest2(p, g.leftDots[s], g.leftDots[e]);
          if (Math.abs(a.x - b.x) > 1e-9 || Math.abs(a.y - b.y) > 1e-9) sameNear = false;
        }
      }
    }
  }
  check("the distance to a line matches GeoSDoub.Dist", sameDist);
  check("the nearest point matches GeoSDoub.NearestPoint", sameNear);
}

/* GetEndPoint(): the edge choice, transcribed. */
function endPoint2(n, q, start, cursor, w, h, threshold) {
  const g = layout2(n, q, w, h);
  const p = g.L[start];
  if (Math.hypot(cursor.x - p.x, cursor.y - p.y) < threshold) return -1;
  const c1 = (start + 1) % n;
  const c2 = (start + n - 1) % n;
  const d1 = lineDist2(cursor, p, g.L[c1]);
  const d2 = lineDist2(cursor, p, g.L[c2]);
  if (d1 < d2) return c1;
  if (d1 > d2) return c2;
  return -1;
}
{
  let same = true;
  let seen = { plus: false, minus: false, none: false };
  for (const [n, q] of PAIRS) {
    const g = C.layout(n, q, 400, 270);
    for (let s = 0; s < n; s++) {
      const cursors = [];
      for (const e of [(s + 1) % n, (s + n - 1) % n]) {
        for (const t of [0.2, 0.5, 0.8]) {
          cursors.push(P(g.leftDots[s].x + (g.leftDots[e].x - g.leftDots[s].x) * t,
                         g.leftDots[s].y + (g.leftDots[e].y - g.leftDots[s].y) * t));
        }
        cursors.push(P(g.leftDots[e].x + 6, g.leftDots[e].y - 4));
      }
      cursors.push(P(g.leftDots[s].x + 2, g.leftDots[s].y + 1));
      for (const cur of cursors) {
        const a = C.edgeChoice({ n, q }, s, cur, 400, 270, 8);
        const b = endPoint2(n, q, s, cur, 400, 270, 8);
        if (a !== b) same = false;
        if (a === (s + 1) % n) seen.plus = true;
        else if (a === (s + n - 1) % n) seen.minus = true;
        else if (a === -1) seen.none = true;
      }
    }
  }
  check("the edge choice matches GetEndPoint on a grid of cursors", same);
  check("the grid hits both edges and the refusal", seen.plus && seen.minus && seen.none);
}

/* CheckFinished(): wide eyes exactly when no two reached dots are adjacent. */
function eyesWide2(reached, n) {
  const f = new Array(n).fill(0);
  for (const i of reached) f[i] = 1;
  let ok = true;
  let prev = f[n - 1];
  for (let i = 0; i < n; i++) {
    const cur = f[i];
    if (prev !== 0 && cur !== 0) ok = false;
    prev = cur;
  }
  return ok;
}
{
  let same = true;
  for (let n = 3; n <= 10; n++) {
    for (let mask = 0; mask < (1 << n); mask++) {
      const reached = [];
      for (let i = 0; i < n; i++) if (mask & (1 << i)) reached.push(i);
      const state = { n, q: 1, reached, moves: 0, hint: false, explored: false };
      if (C.isIndependent(state) !== eyesWide2(reached, n)) same = false;
    }
  }
  check("the wide eyes match CheckFinished on every subset up to N = 10", same);
}

/* The drag pipeline: press, drag, release places the coin on the far end. */
{
  const g = C.layout(8, 3, 400, 270);
  const s = C.start();
  const d0 = C.press(s, 0);
  check("a press on an empty dot starts a drag", d0 !== null);
  check("a press on a coin dot starts nothing", C.press(C.place(s, 1, 0), 0) === null);
  const mid = P((g.leftDots[0].x + g.leftDots[1].x) / 2, (g.leftDots[0].y + g.leftDots[1].y) / 2);
  const d1 = C.drag(s, d0, mid, 400, 270, 8);
  equal("dragging towards dot 1 chooses it", d1.end, 1);
  const nearEnd = P(g.leftDots[1].x + 1, g.leftDots[1].y);
  const d2 = C.drag(s, d1, nearEnd, 400, 270, 8);
  const r = C.release(s, d2, 8);
  check("releasing near the chosen dot places the coin", r.placed === 1 && r.state.reached[0] === 1);
  const far = C.release(s, C.drag(s, d1, P(g.leftDots[1].x + 100, g.leftDots[1].y), 400, 270, 8), 8);
  check("releasing far from the chosen dot places nothing", far.placed === -1 && far.state.reached.length === 0);
  check("releasing on an already filled dot places nothing",
    C.release(s, C.drag(C.place(s, 1, 0), C.press(C.place(s, 1, 0), 2), P((g.leftDots[2].x + g.leftDots[0].x) / 2, (g.leftDots[2].y + g.leftDots[0].y) / 2), 400, 270, 8), 8).placed === -1);
  check("a blank star never starts a drag", C.press(C.start({ n: 6, q: 4 }), 0) === null);
}

done("represent");
