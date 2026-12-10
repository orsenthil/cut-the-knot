#!/usr/bin/env node
"use strict";

/*
 * Logic test for candy/candy-core.js.
 *
 *   node porting/check-candy.mjs
 *
 * 1. step() against a second, literal transcription of the step: packets
 *    carry halved numbers from neighbour to dot (one packet one-sided, two
 *    symmetric), the dot keeps its own half one-sided or nothing symmetric,
 *    and an odd landing total gains 1. Compared over whole grids of starts
 *    for n = 3..6, values from negative to positive, 15 steps deep, both
 *    modes; the travelling packets themselves are compared too.
 * 2. The claims:
 *    - one-sided sharing from any even start reaches all-equal in finitely
 *      many steps (exhaustive for n = 3..6 over even ranges, random for
 *      n = 7..20), the final value lies between the starting smallest and
 *      largest, the total never drops, and the number of steps is at most
 *      n * (largest - smallest) / 2;
 *    - the smallest number never drops and the largest never rises along
 *      the way (even starts, both modes);
 *    - one-sided sharing also settles from odd or negative starts;
 *    - symmetric sharing settles when n is odd (exhaustive n = 3, 5), but
 *      not when n is even: 0,10,0,10 swaps with 10,0,10,0 forever;
 *    - after any step every number is even.
 * 3. fill(): zeros, or even numbers 2..20 at random; ranges 3..20, 4 first.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("candy/candy-core.js", "CandyCore");

function* combos(n, vals) {
  if (n === 0) { yield []; return; }
  for (const v of vals) for (const rest of combos(n - 1, vals)) yield [v, ...rest];
}
const range = (lo, hi) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
const evens = (hi) => range(0, hi).filter((x) => x % 2 === 0);

/* ------------------------------------------------- 1. a second transcription */

function appletStep(a, symmetric) {
  const n = a.length;
  const dots = a.slice(); // the dots' own numbers
  const moving = [];
  if (symmetric) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const k = (i - 1 + n) % n;
      moving[2 * i] = { from: j, to: i, value: Math.trunc(a[j] / 2) };
      moving[2 * i + 1] = { from: k, to: i, value: Math.trunc(a[k] / 2) };
    }
    for (let i = 0; i < n; i++) dots[i] = 0;
  } else {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      moving[i] = { from: j, to: i, value: Math.trunc(a[j] / 2) };
    }
    for (let i = 0; i < n; i++) dots[i] = Math.trunc(dots[i] / 2);
  }
  // Landing: packets arrive, and an odd total gains 1.
  for (let i = 0; i < n; i++) {
    let total;
    if (symmetric) {
      total = moving[2 * i].value + moving[2 * i + 1].value;
      if (total % 2 !== 0) total += 1;
    } else {
      total = moving[i].value + dots[i];
      if (total % 2 !== 0) total += 1;
    }
    dots[i] = total;
  }
  return dots;
}

{
  let bad = 0;
  const grids = [
    [3, range(-4, 7)],
    [4, range(-3, 6)],
    [5, range(-2, 5)],
    [6, range(-1, 4)],
  ];
  for (const [n, vals] of grids) {
    for (const startVals of combos(n, vals)) {
      for (const symmetric of [false, true]) {
        let core = startVals.slice();
        let app = startVals.slice();
        for (let k = 0; k < 15; k++) {
          core = C.step(core, symmetric);
          app = appletStep(app, symmetric);
          if (core.join() !== app.join()) bad++;
        }
      }
    }
  }
  equal("step() follows a literal second transcription for n = 3..6, both modes, 15 steps each", bad, 0);
}
{
  let bad = 0;
  for (const [n, vals] of [[3, range(-3, 6)], [5, range(0, 6)]]) {
    for (const startVals of combos(n, vals)) {
      for (const symmetric of [false, true]) {
        // The travelling packets, rebuilt the same way, in the same order.
        const packets = [];
        for (let i = 0; i < n; i++) {
          packets.push({ from: (i + 1) % n, to: i, value: Math.trunc(startVals[(i + 1) % n] / 2) });
          if (symmetric) {
            const prev = (i - 1 + n) % n;
            packets.push({ from: prev, to: i, value: Math.trunc(startVals[prev] / 2) });
          }
        }
        if (JSON.stringify(C.moves(startVals, symmetric)) !== JSON.stringify(packets)) bad++;
        const kept = C.retained(startVals, symmetric);
        const expectKept = symmetric ? startVals.map(() => 0) : startVals.map((v) => Math.trunc(v / 2));
        if (JSON.stringify(kept) !== JSON.stringify(expectKept)) bad++;
      }
    }
  }
  equal("moves() and retained() match the travelling halves and the kept halves", bad, 0);
}

/* ------------------------------------------------------------ 2. the rules */

equal("3 to 20 dots, 4 to start", [C.MIN_N, C.MAX_N, C.DEFAULT_N], [3, 20, 4]);
equal("half() rounds toward zero", range(-5, 5).map(C.half), [-2, -2, -1, -1, 0, 0, 0, 1, 1, 2, 2]);
equal("landed(): odd totals gain 1, even totals stay", range(-4, 5).map(C.landed), [-4, -2, -2, 0, 0, 2, 2, 4, 4, 6]);
equal("one-sided: [2,0,0] -> [2,0,2] -> all 2", [C.step([2, 0, 0]), C.step(C.step([2, 0, 0]))], [[2, 0, 2], [2, 2, 2]]);
equal("symmetric: [0,10,0,10] swaps with [10,0,10,0]", [C.step([0, 10, 0, 10], true), C.step([10, 0, 10, 0], true)], [[10, 0, 10, 0], [0, 10, 0, 10]]);
{
  const s = [4, 1, 7];
  equal("withValue() adds and takes away 1", [C.withValue(s, 0, 1), C.withValue(s, 2, -1)], [[5, 1, 7], [4, 1, 6]]);
  equal("withValue() leaves the original alone and ignores a bad index", [s, C.withValue(s, 9, 1), C.withValue(s, -1, -1)], [[4, 1, 7], [4, 1, 7], [4, 1, 7]]);
}
{
  let oddAfter = 0;
  for (const [n, vals] of [[3, range(-3, 6)], [4, range(-2, 5)]]) {
    for (const startVals of combos(n, vals)) {
      for (const symmetric of [false, true]) {
        if (C.step(startVals, symmetric).some((v) => v % 2 !== 0)) oddAfter++;
      }
    }
  }
  equal("after any step, both modes, every number is even", oddAfter, 0);
}

/* --------------------------------------------------- 3. the page's claims */

function certify(startVals, symmetric, label, counter) {
  const r = C.run(startVals, symmetric, 10000);
  if (r.equalAt === undefined) { counter.bad++; return; }
  const sum0 = startVals.reduce((a, b) => a + b, 0);
  const mn = Math.min(...startVals);
  const mx = Math.max(...startVals);
  if (startVals.every((v) => v % 2 === 0)) {
    if (r.value < mn || r.value > mx) counter.range++;
    if (r.value * startVals.length < sum0) counter.sum++;
    if (r.equalAt > (startVals.length * (mx - mn)) / 2) counter.bound++;
  }
}
{
  const counter = { bad: 0, range: 0, sum: 0, bound: 0 };
  for (const [n, vals] of [[3, evens(12)], [4, evens(10)], [5, evens(8)], [6, evens(6)]]) {
    for (const startVals of combos(n, vals)) certify(startVals, false, "one-sided even", counter);
  }
  const random = rng(5);
  for (let n = 7; n <= 20; n++) {
    for (let t = 0; t < 400; t++) {
      certify(C.fill(n, true, random).map((v) => v * 2), false, "one-sided even random", counter);
    }
  }
  check("one-sided, even starts: always reaches all-equal in finitely many steps", counter.bad === 0, `${counter.bad} did not`);
  check("one-sided, even starts: the final number lies between the starting smallest and largest", counter.range === 0);
  check("one-sided, even starts: the total never drops, so the final number is at least the average", counter.sum === 0);
  check("one-sided, even starts: steps to settle at most n * (largest - smallest) / 2", counter.bound === 0, `${counter.bound} over`);
}
{
  let bad = 0;
  for (const [n, vals] of [[3, range(-3, 7)], [4, range(-2, 6)], [5, range(0, 5)]]) {
    for (const startVals of combos(n, vals)) {
      if (C.run(startVals, false, 5000).equalAt === undefined) bad++;
    }
  }
  equal("one-sided sharing also settles from odd or negative starts (the first step makes all even)", bad, 0);
}
{
  // Smallest never drops, largest never rises, total never drops (even starts).
  let bad = 0;
  for (const symmetric of [false, true]) {
    for (const startVals of combos(4, evens(8))) {
      let cur = startVals.slice();
      for (let k = 0; k < 40 && !C.isAllEqual(cur); k++) {
        const next = C.step(cur, symmetric);
        if (Math.min(...next) < Math.min(...cur)) bad++;
        if (Math.max(...next) > Math.max(...cur)) bad++;
        if (next.reduce((a, b) => a + b, 0) < cur.reduce((a, b) => a + b, 0)) bad++;
        cur = next;
      }
    }
  }
  equal("even starts, both modes: smallest never drops, largest never rises, total never drops", bad, 0);
}
{
  let bad = 0;
  for (const startVals of combos(3, range(0, 6))) {
    if (C.run(startVals, true, 5000).equalAt === undefined) bad++;
  }
  for (const startVals of combos(5, range(0, 4))) {
    if (C.run(startVals, true, 5000).equalAt === undefined) bad++;
  }
  equal("symmetric sharing settles for n = 3 and n = 5 (odd counts)", bad, 0);
}
{
  const counter = { bad: 0, range: 0, sum: 0, bound: 0 };
  for (const startVals of combos(5, evens(8))) certify(startVals, true, "symmetric odd even", counter);
  check("symmetric, n = 5, even starts: always reaches all-equal", counter.bad === 0);
  check("symmetric, n = 5, even starts: same step bound n * (largest - smallest) / 2", counter.bound === 0);
}
{
  const r = C.run([0, 10, 0, 10], true, 100);
  check("symmetric, n = 4: 0,10,0,10 never settles; it swaps with period 2", r.loopAt === 2 && r.period === 2);
  let bad = 0;
  for (const [u, v] of [[0, 4], [2, 6], [4, 12], [6, 10], [0, 20]]) {
    const a = [u, v, u, v];
    if (u === v) continue;
    const rr = C.run(a, true, 100);
    if (rr.equalAt !== undefined) bad++;
  }
  equal("symmetric, even n: alternating u,v,u,v with u+v divisible by 4 swaps forever", bad, 0);
}

/* ------------------------------------------------------------------ 4. fill */

equal("fill() with Random off gives zeros", C.fill(5, false), [0, 0, 0, 0, 0]);
{
  const random = rng(11);
  const seen = new Set();
  let bad = 0;
  for (let t = 0; t < 3000; t++) {
    for (const v of C.fill(4, true, random)) {
      seen.add(v);
      if (v % 2 !== 0 || v < 2 || v > 20) bad++;
    }
  }
  equal("Random fills are all even, between 2 and 20", bad, 0);
  equal("Random fills take every even value 2, 4, ..., 20", [...seen].sort((a, b) => a - b), evens(20).slice(1));
}
equal("start() defaults and clamps n to 3..20", [C.start({}).n, C.start({ n: 99 }).n, C.start({ n: 1 }).n, C.clampN(7.9)], [4, 20, 3, 7]);
check("a constant circle is already settled at step 0", C.run([6, 6, 6]).equalAt === 0 && C.equalValue([6, 6, 6]) === 6 && C.equalValue([6, 5, 6]) === null);

done("candy");
