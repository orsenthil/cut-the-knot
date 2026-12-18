#!/usr/bin/env node
"use strict";

/*
 * Logic test for shuttle-puzzle/shuttle-puzzle-core.js.
 *
 *   node porting/check-shuttle-puzzle.mjs
 *
 * Verifies:
 * 1. Exact transcription of ShuttlePuzzleCanvas.FillInBars (M, evenly spaced
 *    rows, distinct endpoints, startPole, targetPole).
 * 2. Walk / CollectItinerary matches composing transpositions from the top
 *    down, and every board defines a bijection (permutation) of the poles.
 * 3. Solvability theorem:
 *    - For N >= 3 and any required k in 1..5, EVERY problem is solvable
 *      (tested across N = 3..8, all start/target pairs, k = 1..5).
 *    - For N = 2, a problem is solvable iff (currEnd !== targetPole) ===
 *      (k % 2 === 1), and no choice of shuttles can beat parity.
 * 4. Win/loss detection, multi-shuttle countdown messages, session score
 *    accumulation across nextProblem(), per-pole collision refusal,
 *    disjoint same-height bars allowed, Seek new problem lock, clamping,
 *    and state immutability.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("shuttle-puzzle/shuttle-puzzle-core.js", "ShuttlePuzzleCore");

// 1. Exact transcription of FillInBars from ShuttlePuzzleCanvas bytecode.
{
  const literalFill = (n, r) => {
    const m = n + Math.trunc(n * r()) + 2;
    const step = Math.trunc(C.ROWS / (m + 1));
    const bars = [];
    for (let i = 0; i < m; i++) {
      let a = Math.trunc(r() * n);
      let b = Math.trunc(r() * n);
      while (a === b) {
        a = Math.trunc(r() * n);
        b = Math.trunc(r() * n);
      }
      bars.push({ a, b, h: Math.trunc(step / 2) + step * i });
    }
    const startPole = Math.trunc(r() * n);
    const targetPole = Math.trunc(r() * n);
    return { bars, startPole, targetPole };
  };
  let same = true;
  let validRange = true;
  for (let seed = 1; seed <= 120; seed++) {
    const n = 2 + (seed % 19);
    const s = C.start({ n, random: rng(seed) });
    const ref = literalFill(n, rng(seed));
    if (s.startPole !== ref.startPole || s.targetPole !== ref.targetPole) same = false;
    if (s.bars.length !== ref.bars.length) same = false;
    for (let i = 0; i < ref.bars.length; i++) {
      const b = s.bars[i], rb = ref.bars[i];
      if (b.a !== rb.a || b.b !== rb.b || b.h !== rb.h) same = false;
      if (b.a === b.b || b.h < 1 || b.h >= C.ROWS) validRange = false;
    }
  }
  check("FillInBars matches the applet bytecode across N = 2..20", same);
  check("every generated shuttle connects distinct poles inside 1..ROWS-1", validRange);
}

// 2. Walk matches composing transpositions from the top down; always a bijection.
{
  const R = rng(42);
  let matchesComp = true, bijection = true, ptsValid = true;
  for (let t = 0; t < 400; t++) {
    const n = 2 + Math.floor(R() * 10);
    const s = C.start({ n, random: R });
    const cur = Array.from({ length: n }, (_, i) => i);
    for (const b of s.bars.slice().sort((x, y) => x.h - y.h)) {
      [cur[b.a], cur[b.b]] = [cur[b.b], cur[b.a]];
    }
    const want = new Array(n);
    cur.forEach((top, pole) => { want[top] = pole; });
    const perm = C.permutation(s);
    if (perm.join(",") !== want.join(",")) matchesComp = false;
    if (new Set(perm).size !== n) bijection = false;
    const itin = C.itinerary(s, s.startPole);
    if (itin.points[0].pole !== s.startPole || itin.points[0].h !== 0) ptsValid = false;
    const last = itin.points[itin.points.length - 1];
    if (last.pole !== itin.to || last.h !== C.ROWS) ptsValid = false;
  }
  check("walking the poles matches composing transpositions from the top down", matchesComp);
  check("every board defines a bijection (permutation) of the poles", bijection);
  check("itinerary points start at (startPole, 0) and end at (to, ROWS)", ptsValid);
}

// 3. Reversibility: walking upward from bottom pole e returns to top startPole.
{
  const R = rng(7);
  let reversible = true;
  for (let t = 0; t < 200; t++) {
    const n = 2 + Math.floor(R() * 8);
    const s = C.start({ n, random: R });
    const itin = C.itinerary(s, s.startPole);
    // Reverse heights: h -> ROWS - h, walk from itin.to
    const revBars = s.bars.map((b) => ({ a: b.a, b: b.b, h: C.ROWS - b.h, user: false }));
    const rev = C.start({ n, bars: revBars, startPole: itin.to, targetPole: s.startPole });
    if (C.itinerary(rev, itin.to).to !== s.startPole) reversible = false;
  }
  check("reversing the board vertically maps the end pole back to the start pole", reversible);
}

// 4. Solvability for N >= 3: every (startPole, targetPole, k) is solvable.
{
  const R = rng(99);
  let allSolved = true;
  let tested = 0;
  for (let n = 3; n <= 8; n++) {
    const baseBars = C.generateBars(n, R);
    for (let k = 1; k <= 5; k++) {
      for (let sp = 0; sp < n; sp++) {
        for (let tp = 0; tp < n; tp++) {
          tested++;
          let s = C.start({ n, maxShuttles: k, bars: baseBars, startPole: sp, targetPole: tp });
          if (!C.isSolvable(s)) { allSolved = false; continue; }
          const plan = C.solve(s);
          if (!plan || plan.length !== k) { allSolved = false; continue; }
          for (const b of plan) {
            const r = C.addBar(s, b.a, b.b, b.h);
            if (!r.state) { allSolved = false; break; }
            s = r.state;
          }
          if (C.outcome(s) !== "win" || !s.needsReset || !s.itinerary || s.itinerary.to !== tp) {
            allSolved = false;
          }
        }
      }
    }
  }
  check(`for N = 3..8 and k = 1..5, every problem is solvable (${tested} cases)`, allSolved);
}

// 5. Two-pole parity theorem: N = 2 is solvable iff (currEnd !== targetPole) === (k % 2 === 1).
{
  const R = rng(123);
  let parityExact = true;
  let impossibleTrulyBlocked = true;
  for (let t = 0; t < 40; t++) {
    const bars = C.generateBars(2, R);
    for (let k = 1; k <= 5; k++) {
      for (let sp = 0; sp < 2; sp++) {
        for (let tp = 0; tp < 2; tp++) {
          let s = C.start({ n: 2, maxShuttles: k, bars, startPole: sp, targetPole: tp });
          const currEnd = C.itinerary(s, sp).to;
          const expected = (currEnd !== tp) === (k % 2 === 1);
          if (C.isSolvable(s) !== expected) parityExact = false;
          const plan = C.solve(s);
          if (expected) {
            if (!plan || plan.length !== k) parityExact = false;
            else {
              for (const b of plan) s = C.addBar(s, b.a, b.b, b.h).state;
              if (C.outcome(s) !== "win") parityExact = false;
            }
          } else {
            if (plan !== null) parityExact = false;
            // Placing any k bars on N = 2 MUST lose.
            const used = new Set(s.bars.map((b) => b.h));
            let cur = s;
            for (let h = 1; h < C.ROWS && cur.remaining > 0; h++) {
              if (!used.has(h)) cur = C.addBar(cur, 0, 1, h).state;
            }
            if (C.outcome(cur) !== "lose") impossibleTrulyBlocked = false;
          }
        }
      }
    }
  }
  check("for N = 2, solvability matches parity: (currEnd !== target) === (k odd)", parityExact);
  check("for N = 2, impossible parity problems always end in a loss for any k shuttles", impossibleTrulyBlocked);
}

// 6. Defaults, clamping, messages, score accumulation, and edge cases.
{
  const def = C.start();
  equal("defaults: 3 poles, 1 shuttle", `${def.n},${def.maxShuttles}`, "3,1");
  equal("poles are clamped to 2..20", `${C.start({ n: 1 }).n},${C.start({ n: 99 }).n}`, "2,20");
  equal("shuttles are clamped to 1..5", `${C.start({ maxShuttles: 0 }).maxShuttles},${C.start({ maxShuttles: 9 }).maxShuttles}`, "1,5");

  // Deterministic 3-pole board with one bar (0, 1) at row 100.
  let s = C.start({
    n: 3,
    maxShuttles: 2,
    bars: [{ a: 0, b: 1, h: 100, user: false }],
    startPole: 0,
    targetPole: 2,
  });

  // Same-pole drag cancels silently.
  check("same-pole drag cancels silently", C.addBar(s, 0, 0, 50).refused === null);
  // Out-of-bounds height cancels silently.
  check("out-of-bounds height cancels silently", C.addBar(s, 0, 1, 0).refused === null && C.addBar(s, 0, 1, C.ROWS).refused === null);
  // Occupied location on either pole is refused with exact applet message.
  equal("occupied location on pole a is refused", C.addBar(s, 0, 2, 100).refused, "This location is occupied! Select another.");
  equal("occupied location on pole b is refused", C.addBar(s, 2, 1, 100).refused, "This location is occupied! Select another.");

  // Disjoint poles at the same height ARE allowed on a 4-pole board.
  const s4 = C.start({
    n: 4,
    maxShuttles: 1,
    bars: [{ a: 0, b: 1, h: 100, user: false }],
    startPole: 0,
    targetPole: 1,
  });
  const disj = C.addBar(s4, 2, 3, 100);
  check("disjoint poles may share a height (per-pole collision like Pole.Contains)", Boolean(disj.state) && C.outcome(disj.state) === "win");

  // Multi-shuttle countdown message and win message.
  const step1 = C.addBar(s, 1, 2, 150).state;
  equal("remaining 1 shuttle message", C.message(step1), "1 more shuttle.");
  equal("no outcome before last shuttle", C.outcome(step1), null);
  // Add a dummy shuttle between 0 and 1 at row 200 (path is on pole 2 now).
  const step2 = C.addBar(step1, 0, 1, 200).state;
  equal("win outcome", C.outcome(step2), "win");
  equal("win message after 1/1", C.message(step2), "Great! You solved 1 problem out of 1.");
  equal("further drag after round ends says Seek new problem", C.addBar(step2, 0, 2, 210).refused, "Seek new problem");

  // Next problem preserves score and records a loss.
  const p2 = C.nextProblem(step2, {
    maxShuttles: 1,
    bars: [{ a: 0, b: 1, h: 100, user: false }],
    startPole: 0,
    targetPole: 2,
  });
  const lost = C.addBar(p2, 0, 1, 150).state; // sends 0 -> 1 -> 0 (not 2)
  equal("loss outcome", C.outcome(lost), "lose");
  equal("loss message preserves score (1 out of 2)", C.message(lost), "Oops! You solved 1 problem out of 2.");

  // Immutability check.
  const snap = JSON.stringify(s);
  C.addBar(s, 1, 2, 150);
  C.itinerary(s, 0);
  equal("operations leave the old position unchanged", JSON.stringify(s), snap);
}

done("shuttle-puzzle");
