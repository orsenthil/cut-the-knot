#!/usr/bin/env node
"use strict";

/*
 * Logic test for candy-down/candy-down-core.js.
 *
 *   node porting/check-candy-down.mjs
 *
 * 1. The core step and its travelling piles against a second, literal
 *    transcription of the applet's Compute() and the finishing half of its
 *    paint(): moving dots are created between the centres they travel
 *    between, the discs are halved (one-way) or zeroed (symmetric) while
 *    they travel, and the landed circle adds each pile to its disc. Java
 *    integer division truncates toward zero, re-derived here without
 *    Math.trunc. Compared over exhaustive small circles (negative holdings
 *    included, since the left side of a number can be clicked below zero)
 *    and seeded random circles for every size N = 3..20, both variants.
 * 2. The page's claims, for nonnegative candy counts:
 *    - one-way: however the candies start, after finitely many steps
 *      everyone holds the same number. Checked exhaustively for small
 *      circles and sizes, and on seeded random starts up to a million
 *      candies for every N = 3..20; also exhaustively for small negative
 *      circles, which the editing allows.
 *    - the total drops by exactly the number of odd holdings each step,
 *      and the largest holding never grows.
 *    - circles whose holdings already differ by at most one always settle.
 *    - the symmetric variant's parenthetical, tested honestly: with an odd
 *      number of students it settles the same way, but with an even number
 *      it need not: 2, 0, 2, 0 swaps with 0, 2, 0, 2 forever. Every loop
 *      found for an even circle (exhaustively for N = 4 and 6 small, and
 *      on random starts for every even N) is an alternating pair of even
 *      numbers swapping places.
 *    - a circle is unchanged by a step exactly when everyone holds the same
 *      even number; holding the same odd number drops everyone by one.
 * 3. Filling a new circle (zeros, or 2..21 at random), editing one holding,
 *    and not mutating the circle handed in.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("candy-down/candy-down-core.js", "CandyDownCore");

/* ------------------------------------------- 1. the applet's own method */

/** Java-style integer halving, truncating toward zero, derived from scratch. */
const jhalf = (x) => (x < 0 ? -Math.floor(-x / 2) : Math.floor(x / 2));

/**
 * Compute() then the finishing half of paint(), as literally as the bytecode
 * reads: in the symmetric branch the moving dots are made from the untouched
 * discs and the discs are then zeroed; in the one-way branch each disc is
 * halved in place after its arriving pile is made. When the travel ends,
 * each disc is set to its pile (plus itself, one-way).
 */
function appletStep(a, symmetric) {
  const n = a.length;
  const dots = a.slice(); // the discs, as Compute() finds them
  const nums = new Array(symmetric ? 2 * n : n);
  if (symmetric) {
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      const prev = (i - 1 + n) % n;
      nums[2 * i] = { from: next, to: i, value: jhalf(a[next]) };
      nums[2 * i + 1] = { from: prev, to: i, value: jhalf(a[prev]) };
    }
    dots.fill(0);
  } else {
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      nums[i] = { from: next, to: i, value: jhalf(a[next]) };
    }
    for (let i = 0; i < n; i++) dots[i] = jhalf(dots[i]);
  }
  const during = dots.slice();
  for (let i = 0; i < n; i++) {
    dots[i] = symmetric
      ? nums[2 * i].value + nums[2 * i + 1].value
      : nums[i].value + dots[i];
  }
  return { during, piles: nums, next: dots };
}

function* tuples(n, lo, hi) {
  const idx = new Array(n).fill(lo);
  for (;;) {
    yield idx.slice();
    let i = 0;
    while (i < n && ++idx[i] > hi) idx[i++] = lo;
    if (i === n) return;
  }
}

{
  let badStep = 0;
  let badPlan = 0;
  const random = rng(7715);
  const cases = [];
  for (const a of tuples(3, -4, 4)) cases.push(a);
  for (const a of tuples(4, -3, 5)) cases.push(a);
  for (const a of tuples(5, 0, 4)) cases.push(a);
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    for (let t = 0; t < 120; t++) {
      cases.push(Array.from({ length: n }, () => Math.floor(random() * 61) - 20));
    }
  }
  for (const a of cases) {
    for (const symmetric of [false, true]) {
      const app = appletStep(a, symmetric);
      if (JSON.stringify(C.step(a, symmetric)) !== JSON.stringify(app.next)) badStep++;
      const plan = C.plan(a, symmetric);
      if (JSON.stringify([plan.base, plan.piles, plan.next]) !==
          JSON.stringify([app.during, app.piles, app.next])) badPlan++;
    }
  }
  equal("step() is the applet's Compute() plus its finishing paint, over the whole range", badStep, 0);
  equal("plan() piles, sources and travelling discs match the applet's moving dots", badPlan, 0);
}

/* ----------------------------------------------------- 2. the page's claims */

const settles = (a, symmetric) => C.run(a, symmetric).equalAt !== undefined;

{
  let bad = 0;
  let tried = 0;
  for (const [n, hi] of [[3, 15], [4, 9], [5, 6], [6, 4]]) {
    for (const a of tuples(n, 0, hi)) {
      tried++;
      if (!settles(a, false)) bad++;
    }
  }
  equal(`one-way: every small start settles to all-equal (${tried} circles)`, bad, 0);
}
{
  const random = rng(42);
  let bad = 0;
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    for (let t = 0; t < 80; t++) {
      const a = Array.from({ length: n }, () => Math.floor(random() * 1000000));
      if (!settles(a, false)) bad++;
    }
  }
  equal("one-way: seeded random starts up to a million candies settle for every N = 3..20", bad, 0);
}
{
  let bad = 0;
  for (const a of tuples(3, -6, 6)) if (!settles(a, false)) bad++;
  for (const a of tuples(4, -4, 4)) if (!settles(a, false)) bad++;
  equal("one-way: small negative circles (reachable by editing) also settle", bad, 0);
}
{
  let badOdd = 0;
  let tried = 0;
  for (const [n, hi] of [[3, 12], [5, 6], [7, 3]]) {
    for (const a of tuples(n, 0, hi)) {
      tried++;
      if (!settles(a, true)) badOdd++;
    }
  }
  const random = rng(7);
  for (const n of [9, 11, 13, 15, 17, 19]) {
    for (let t = 0; t < 80; t++) {
      const a = Array.from({ length: n }, () => Math.floor(random() * 100000));
      if (!settles(a, true)) badOdd++;
    }
  }
  equal(`symmetric with odd N settles (${tried} exhaustive circles plus random ones)`, badOdd, 0);
}
/** The cycle a symmetric even circle falls into, as a list of circles. */
function cycleOf(a) {
  const seen = new Map();
  const seq = [];
  let cur = a.slice();
  while (!seen.has(cur.join(","))) {
    seen.set(cur.join(","), seq.length);
    seq.push(cur);
    cur = C.step(cur, true);
  }
  return seq.slice(seen.get(cur.join(",")));
}
const isAlternatingEvens = (a) =>
  a.every((x, i) => x === a[i % 2] && x % 2 === 0);
{
  equal("symmetric: 2, 0, 2, 0 never settles", C.run([2, 0, 2, 0], true), { loopStart: 0, period: 2 });
  equal("symmetric: 2, 0, 2, 0 swaps with 0, 2, 0, 2", C.step([2, 0, 2, 0], true), [0, 2, 0, 2]);
  let bad = 0;
  let loops = 0;
  for (const [n, hi] of [[4, 6], [6, 3]]) {
    for (const a of tuples(n, 0, hi)) {
      const r = C.run(a, true);
      if (r.equalAt !== undefined) continue;
      loops++;
      const cyc = cycleOf(a);
      if (!(cyc.length === 1 || cyc.length === 2) || !cyc.every(isAlternatingEvens)) bad++;
      if (cyc.length === 2 && C.step(cyc[0], true).join() !== cyc[1].join()) bad++;
    }
  }
  const random = rng(99);
  for (let n = 4; n <= 20; n += 2) {
    const start = Array.from({ length: n }, (_, i) => (i % 2 ? 0 : 2));
    if (C.run(start, true).period !== 2) bad++;
    for (let t = 0; t < 60; t++) {
      const a = Array.from({ length: n }, () => Math.floor(random() * 1000));
      const r = C.run(a, true);
      if (r.equalAt !== undefined) continue;
      loops++;
      if (!cycleOf(a).every(isAlternatingEvens)) bad++;
    }
  }
  equal(`symmetric with even N: ${loops} looping circles are all alternating evens swapping places`, bad, 0);
}
{
  let badDrop = 0;
  let badMax = 0;
  let badMin = 0;
  for (const symmetric of [false, true]) {
    for (const a of tuples(4, 0, 9)) {
      const b = C.step(a, symmetric);
      const odd = a.filter((x) => x % 2 !== 0).length;
      if (b.reduce((s, x) => s + x, 0) !== a.reduce((s, x) => s + x, 0) - odd) badDrop++;
      if (Math.max(...b) > Math.max(...a)) badMax++;
      if (Math.min(...b) < Math.min(...a) - 1) badMin++;
    }
  }
  equal("each step drops the total by the number of odd holdings", badDrop, 0);
  equal("the largest holding never grows in one step", badMax, 0);
  equal("the smallest holding falls by at most one in one step", badMin, 0);
}
{
  let bad = 0;
  for (const symmetric of [false, true]) {
    for (const n of [3, 4, 5]) {
      for (const a of tuples(n, 0, 7)) {
        const fixed = C.step(a, symmetric).join() === a.join();
        const want = C.allEqual(a) && a[0] % 2 === 0;
        if (fixed !== want) bad++;
      }
    }
    for (let n = C.MIN_N; n <= C.MAX_N; n++) {
      for (const c of [1, 3, 5, 21]) {
        const a = new Array(n).fill(c);
        if (!C.allEqual(C.step(a, symmetric)) || C.step(a, symmetric)[0] !== c - 1) bad++;
      }
    }
  }
  equal("unchanged exactly when all holdings are the same even number; same odd drops by one", bad, 0);
}
{
  const random = rng(5);
  let bad = 0;
  const patterns = [];
  for (const n of [3, 4, 5, 6]) {
    for (const a of tuples(n, 0, 1)) patterns.push(a);
  }
  for (let t = 0; t < 1200; t++) {
    const n = C.MIN_N + Math.floor(random() * (C.MAX_N - C.MIN_N + 1));
    const m = Math.floor(random() * 1000);
    patterns.push(Array.from({ length: n }, () => m + Math.floor(random() * 2)));
  }
  for (const base of patterns) {
    for (const symmetric of [false]) {
      if (!settles(base, symmetric)) bad++;
    }
  }
  // Symmetric odd circles with holdings differing by at most one settle too.
  for (const a of patterns) {
    if (a.length % 2 === 1 && !settles(a, true)) bad++;
  }
  equal("circles whose holdings differ by at most one always settle (one-way, and symmetric for odd N)", bad, 0);
}

/* -------------------------------------------------------- 3. fill and edit */

{
  equal("3 to 20 students, 4 to start", [C.MIN_N, C.MAX_N, C.DEFAULT_N], [3, 20, 4]);
  equal("fill without Random is all zeros", C.fill(6, false, rng(1)), [0, 0, 0, 0, 0, 0]);
  const random = rng(1);
  const seen = new Set();
  let badRange = 0;
  for (let t = 0; t < 4000; t++) {
    for (const v of C.fill(4, true, random)) {
      seen.add(v);
      if (!Number.isInteger(v) || v < 2 || v > 21) badRange++;
    }
  }
  equal("Random fills exactly 2..21", [...seen].sort((a, b) => a - b),
    Array.from({ length: 20 }, (_, i) => i + 2));
  equal("every random holding lies in 2..21", badRange, 0);
  equal("a default start has 4 holdings, one-way, at step 0",
    (() => { const s = C.start({}); return [s.values.length, s.symmetric, s.steps]; })(),
    [4, false, 0]);
  equal("editing adds or takes away 1 (or any delta), refusing bad indices",
    [C.edit([3, 3, 3], 1, 1), C.edit([3, 3, 3], 0, -1), C.edit([3, 3, 3], 3, 1), C.edit([3, 3, 3], -1, 1)],
    [[3, 4, 3], [2, 3, 3], null, null]);
  const frozen = Object.freeze([5, 1, 9, 2]);
  C.step(frozen);
  C.step(frozen, true);
  C.plan(frozen);
  C.edit(frozen, 0, 1);
  C.run(frozen);
  check("step, plan, edit and run do not mutate the circle handed in",
    JSON.stringify(frozen) === "[5,1,9,2]");
}

done("candy-down");
