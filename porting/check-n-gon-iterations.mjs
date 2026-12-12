#!/usr/bin/env node
"use strict";

/*
 * Logic test for n-gon-iterations/n-gon-iterations-core.js.
 *
 *   node porting/check-n-gon-iterations.mjs
 *
 * What is checked:
 *   1. init(), Reset(), GetPoint(), the three number controls, the mouse
 *      handlers and the applet's own strings, from a second transcription of
 *      the bytecode. GetPoint multiplies 2*PI by ((i-1)/N) - the division
 *      first - and three sizes (N = 12, 18, 24) tell that order apart from
 *      (2*PI*(i-1))/N, so those corners are pinned.
 *   2. CollectIterations() and the ShowIterations() Which increment, compared
 *      with a literal second transcription for EVERY n in 3..25, a grid of
 *      Rn:Rd values spanning the whole 1..1000 range (including both ends),
 *      and runs long enough to trip the trail trimming for every n.
 *   3. DrawTwo() (the "Show hint" dot), for every n, every corner and the
 *      same rate grid.
 *   4. The cut-the-knot page's claims, checked independently of the closed
 *      form the core uses: the convergence points are recovered by solving
 *      the affine N-step map with Gaussian elimination; the triangle formula
 *      (A + alpha B + alpha^2 C)/sigma and the cevian ratio alpha:1 are
 *      checked over the rate grid; the half-way triangle's cycle is
 *      (A+2B+4C)/7 and its area is 1/7; and the walk really converges.
 *   5. The illustration has no win or loss, and its saved position is plain
 *      data that survives a JSON round trip.
 *
 * The seeded rng makes every failure repeat.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("n-gon-iterations/n-gon-iterations-core.js", "NGonIterationsCore");

let seed = 20261212;
const rnd = (a, b) => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return a + (seed / 4294967296) * (b - a);
};
const near = (p, q, tol = 1e-7) => Math.hypot(p.x - q.x, p.y - q.y) <= tol * (1 + Math.max(Math.hypot(p.x, p.y), Math.hypot(q.x, q.y)));
const copy = (s) => JSON.parse(JSON.stringify(s));
const NVALUES = [];
for (let n = 3; n <= 25; n++) NVALUES.push(n);
const RVALUES = [1, 2, 3, 7, 11, 101, 333, 500, 999, 1000];
const RATES = [];
for (const rn of RVALUES) for (const rd of RVALUES) RATES.push([rn, rd]);

/* ------------------------------- second transcription, straight from bytecode */

/** GetPoint(int): Java int division for min(W,H)/3, and (int) on cos and sin. */
function refVertex(w, h, n, i) {
  const r = Math.trunc(Math.min(w, h) / 3);
  const a = 6.283185307179586 * ((i - 1) / n); // 6.28 * ((i-1)/N), the bytecode order
  return { x: Math.trunc(w / 2) + Math.trunc(r * Math.cos(a)), y: Math.trunc(h / 2) + Math.trunc(r * Math.sin(a)) };
}

/** CollectIterations() plus the Which increment in ShowIterations(); mutable ref state. */
function refStep(st) {
  const size = st.iterates.length;
  let pts = st.iterates;
  if (size > st.n * 10) {
    const tmp = [];
    for (let i = size - st.which - 1; i < size; i++) tmp.push(st.iterates[i]);
    pts = tmp;
  }
  const last = pts[pts.length - 1];
  const v = st.vertices[st.which];
  pts = pts.concat([{
    x: (last.x * st.rd + v.x * st.rn) / (st.rn + st.rd),
    y: (last.y * st.rd + v.y * st.rn) / (st.rn + st.rd),
  }]);
  st.iterates = pts;
  st.which = (st.which + 1) % st.n;
  return st;
}

/** DrawTwo(g, i): the arr[] geometric weights, their sum, and the red dot. */
function refHint(st, i) {
  const a = st.rn / st.rd + 1;
  const arr = new Array(st.n);
  arr[0] = a;
  let sum = arr[0];
  for (let j = 1; j < st.n - 1; j++) {
    arr[j] = arr[j - 1] * arr[0];
    sum += arr[j];
  }
  let x = 0, y = 0;
  for (let k = 1; k < st.n; k++) {
    const v = st.vertices[(k + i) % st.n];
    x += arr[k - 1] * v.x;
    y += arr[k - 1] * v.y;
  }
  return { x: x / sum, y: y / sum };
}

/** One full lap, starting at corner 0, written from CollectIterations alone. */
function refLap(st, p) {
  let q = { x: p.x, y: p.y };
  for (let j = 0; j < st.n; j++) {
    const v = st.vertices[j];
    q = {
      x: (q.x * st.rd + v.x * st.rn) / (st.rn + st.rd),
      y: (q.y * st.rd + v.y * st.rn) / (st.rn + st.rd),
    };
  }
  return q;
}

/**
 * The resting point found WITHOUT the alpha formula: recover the affine map
 * p -> M p + b of one lap from three probe points, then solve (I - M) p = b
 * by Gaussian elimination on the 2x2 system.
 */
function refLimit(st) {
  const b = refLap(st, { x: 0, y: 0 });
  const ex = refLap(st, { x: 1, y: 0 });
  const ey = refLap(st, { x: 0, y: 1 });
  const m11 = ex.x - b.x, m12 = ey.x - b.x, m21 = ex.y - b.y, m22 = ey.y - b.y;
  const a11 = 1 - m11, a12 = -m12, a21 = -m21, a22 = 1 - m22;
  const det = a11 * a22 - a12 * a21;
  if (!det) return { x: NaN, y: NaN };
  return { x: (b.x * a22 - a12 * b.y) / det, y: (a11 * b.y - b.x * a21) / det };
}

/* ------------------------------------------------ 1. init and the options */

{
  const s = C.start({});
  equal("applet defaults: N = 3, Rn = Rd = 1, no hint, no walk",
    [s.n, s.rn, s.rd, s.hint, s.which, s.count, s.running, s.iterates, s.skipUp],
    [3, 1, 1, false, 0, 0, false, null, false]);
  equal("canvas is the page's 460 by 300", [s.width, s.height, C.W, C.H], [460, 300, 460, 300]);
}

{
  const s = C.start({});
  let bad = 0;
  for (let i = 0; i < s.n; i++) if (!near(s.vertices[i], refVertex(460, 300, 3, i), 1e-12)) bad++;
  check("Reset() places the triangle at GetPoint(0..2) with Java int arithmetic", bad === 0,
    JSON.stringify(s.vertices));
  check("corner 1 lies to the right of the centre at (330, 150)",
    s.vertices[1].x === 330 && s.vertices[1].y === 150);
  check("the corner radius is min(460,300)/3 = 100",
    Math.abs(Math.hypot(s.vertices[1].x - 230, s.vertices[1].y - 150) - 100) < 1);
  for (const n of NVALUES) {
    let ok = true;
    const t = C.start({ n });
    for (let i = 0; i < n; i++) if (!near(t.vertices[i], refVertex(460, 300, n, i), 1e-12)) ok = false;
    check(`N = ${n}: every corner matches GetPoint(i)`, ok && t.vertices.length === n);
  }
  // The three corners where 6.28*((i-1)/N) and (6.28*(i-1))/N truncate differently.
  const v12 = C.start({ n: 12 }), v18 = C.start({ n: 18 }), v24 = C.start({ n: 24 });
  check("GetPoint divides before multiplying 2*PI (N=12 corner 8, N=18 corner 16, N=24 corner 15)",
    v12.vertices[8].y === 100 && v18.vertices[16].x === 280 && v24.vertices[15].y === 100,
    `${v12.vertices[8].y}, ${v18.vertices[16].x}, ${v24.vertices[15].y}`);
}

{
  const s = C.start({ n: 100, rn: 0, rd: 5000 });
  check("CTKNumberLim clamps N to 25 and the rates to 1..1000", s.n === 25 && s.rn === 1 && s.rd === 1000);
  const t = C.start({ n: -4, rn: NaN, rd: Infinity });
  check("invalid numbers fall back to the applet's defaults", t.n === 3 && t.rn === 1 && t.rd === 1);
  check("a non-integer option is truncated to a whole number", C.start({ n: 3.9, rn: 7.8, rd: 2.2 }).rn === 7);
  const lo = C.start({ n: 3, rn: 1, rd: 1 });
  check("the applet's ranges open at N = 3 and Rn = Rd = 1", lo.n === 3 && lo.rn === 1 && lo.rd === 1);
  const hi = C.start({ n: 25, rn: 1000, rd: 1000 });
  check("the applet's ranges top out at N = 25 and Rn = Rd = 1000", hi.n === 25 && hi.rn === 1000 && hi.rd === 1000);
}

{
  const s = C.begin(C.start({ n: 7 }), { x: 123, y: 45 });
  const walked = C.advance(s, 5);
  const byN = C.setOption(walked, "n", 9);
  const byRn = C.setOption(walked, "rn", 40);
  check("changing N clears the trail and rebuilds the corners",
    byN.n === 9 && byN.iterates === null && byN.which === 0 && byN.count === 0 && !byN.running && byN.vertices.length === 9);
  check("changing Rn clears the trail but keeps the corners",
    byRn.rn === 40 && byRn.iterates === null && byRn.which === 0 && JSON.stringify(byRn.vertices) === JSON.stringify(walked.vertices));
  check("changing an option sets SkipUp for the next release", byN.skipUp === true && byRn.skipUp === true);
  check("changing an unknown option does nothing", C.setOption(walked, "colour", 3) === walked);
}

{
  const s = C.start({ n: 7 });
  const dragged = C.moveVertex(s, 2, { x: 120, y: 140 });
  check("dragging a corner clears the trail and resets Which", dragged.vertices[2].x === 120 && dragged.vertices[2].y === 140 &&
    dragged.iterates === null && dragged.which === 0 && dragged.skipUp === false);
  check("a drag cannot put NaN into the corners", C.moveVertex(s, 0, { x: NaN, y: 1 }) === s);
  check("drag ignores an out-of-range corner", C.moveVertex(s, 99, { x: 1, y: 2 }) === s);
  check("PointIsEligible keeps a drag out of the ineligible strip",
    C.moveVertex(s, 0, { x: 1, y: 10 }) === s && C.moveVertex(s, 0, { x: 10, y: 299 }) === s);
  const selected = C.selectVertex(s, 3);
  check("pressing a corner clears the walk and swallows the release",
    selected.iterates === null && selected.which === 0 && selected.skipUp === true);
  check("selectVertex ignores an index outside 0..N-1", C.selectVertex(s, 7) === s && C.selectVertex(s, -1) === s);
  check("release clears SkipUp, as the end of mouseReleased does",
    C.release(C.selectVertex(s, 1)).skipUp === false && C.release(s) === s);
}

{
  const s = C.start();
  const begun = C.begin(s, { x: 100, y: 100 });
  check("mouseReleased on an eligible spot starts one point at corner 0",
    begun.iterates.length === 1 && begun.which === 0 && begun.running === true);
  check("an ineligible click cannot begin a walk",
    C.begin(s, { x: 1, y: 10 }) === s && C.begin(s, { x: 10, y: 298 }) === s && C.begin(s, { x: NaN, y: 10 }) === s);
  const skipped = C.setOption(s, "rn", 5);
  check("a release after pressing a control cannot begin a walk", C.begin(skipped, { x: 100, y: 100 }) === skipped);
  check("PointIsEligible excludes the top strip and the bottom two pixels",
    C.eligible(s, { x: 5, y: 0 }) === false && C.eligible(s, { x: 5, y: 298 }) === false &&
    C.eligible(s, { x: 5, y: 297 }) === true && C.eligible(s, { x: 2, y: 10 }) === false &&
    C.eligible(s, { x: 3, y: 1 }) === true && C.eligible(s, { x: 460, y: 100 }) === false);
  check("Reset and pause stop the applet's thread", !C.reset(begun).running && !C.pause(begun).running);
  check("resume starts only a walk that exists", C.resume(s) === s && C.resume(C.pause(begun)).running === true);
  check("the applet's strings are preserved",
    C.LABELS.n === "N =" && C.LABELS.rate === "    Rn:Rd =" && C.LABELS.sep === ":" && C.LABELS.hint === "Show hint");
  check("the status words include the on-canvas readouts", C.describe(s).includes("N = 3") && C.describe(s).includes("1:1"));
  check("the Show hint checkbox only changes the flag", C.setHint(s, true).vertices === s.vertices && C.setHint(s, true).hint === true);
}

/* ---------------------- 2. CollectIterations against a literal transcription */

{
  let bad = 0, worst = 0, cases = 0;
  for (const n of NVALUES) for (const [rn, rd] of RATES) {
    for (let k = 0; k < 5; k++) {
      const start = { x: 30 + k * 37, y: 75 + k * 19 };
      let mine = C.begin(C.start({ n, rn, rd }), start);
      const ref = copy(mine);
      for (let i = 0; i < 13; i++) {
        mine = C.step(mine); refStep(ref);
        cases++;
        if (mine.which !== ref.which || mine.iterates.length !== ref.iterates.length || mine.count !== i + 1) bad++;
        for (let j = 0; j < mine.iterates.length; j++) {
          const err = Math.hypot(mine.iterates[j].x - ref.iterates[j].x, mine.iterates[j].y - ref.iterates[j].y) / 300;
          worst = Math.max(worst, err);
          if (err > 1e-12) bad++;
        }
      }
    }
  }
  check(`one step equals CollectIterations + Which++ on ${cases} steps across every N and the rate grid`,
    bad === 0, `${bad} differences, worst ${worst}`);
}

{
  let bad = 0, trims = 0, worst = 0, cases = 0;
  for (const n of NVALUES) for (const [rn, rd] of RATES) {
    let mine = C.begin(C.start({ n, rn, rd }), { x: 137.3, y: 211.7 });
    const ref = copy(mine);
    for (let i = 0; i < 300; i++) {
      const beforeLength = mine.iterates.length;
      const beforeWhich = mine.which;
      mine = C.step(mine); refStep(ref); cases++;
      // The trim fires exactly when the old size is over 10N and leaves
      // Which+1 points, then the new point joins: old Which + 2 in all.
      if (beforeLength > 10 * n) {
        trims++;
        if (mine.iterates.length !== beforeWhich + 2) bad++;
      }
      for (let j = 0; j < mine.iterates.length; j++) {
        const err = Math.hypot(mine.iterates[j].x - ref.iterates[j].x, mine.iterates[j].y - ref.iterates[j].y) / 300;
        worst = Math.max(worst, err);
        if (err > 1e-12) bad++;
      }
      if (mine.which !== ref.which) bad++;
    }
  }
  check(`300-step walks match the transcription for all N and all rates (${cases} steps, ${trims} trims)`,
    bad === 0 && trims > 0, `${bad} differences, worst ${worst}, trims ${trims}`);
  const fresh = C.start({});
  check("no step can be taken before a walk starts", C.step(fresh) === fresh && C.step(fresh).iterates === null);
}

{
  let bad = 0;
  for (const n of NVALUES) if (C.delay(C.start({ n })) !== Math.trunc(500 / n)) bad++;
  check("run() sleeps 500/N ms (Java integer division) for every N", bad === 0);
  check("delay runs from 166 ms at N=3 down to 20 ms at N=25", C.delay(C.start({ n: 3 })) === 166 && C.delay(C.start({ n: 25 })) === 20);
}

/* ------------------------------------------ 3. Show hint and the page's claims */

{
  let bad = 0, worst = 0, cases = 0;
  for (const n of NVALUES) for (const [rn, rd] of RATES) {
    const s = C.start({ n, rn, rd });
    for (let i = 0; i < n; i++) {
      const mine = C.hintPoint(s, i), ref = refHint(s, i);
      cases++;
      const err = Math.hypot(mine.x - ref.x, mine.y - ref.y) / 300;
      worst = Math.max(worst, err);
      if (err > 1e-12) bad++;
    }
  }
  check(`DrawTwo's hint dot matches the bytecode for all ${cases} (N, corner, rate) cases`,
    bad === 0, `${bad} differ, worst ${worst}`);
  check("a negative corner index wraps around (a convenience; the applet calls 0..N-1)",
    near(C.hintPoint(C.start({ n: 5 }), -1), C.hintPoint(C.start({ n: 5 }), 4)));
}

{
  // The page's geometric statement: the limit spot lies on the hint line.
  let bad = 0, worst = 0, cases = 0;
  for (const n of NVALUES) for (const [rn, rd] of RATES) {
    const s = C.start({ n, rn, rd });
    const sig = C.sigma(s);
    for (let i = 0; i < n; i++) {
      const h = C.hintPoint(s, i), d = C.limitPoint(s, i), v = s.vertices[i];
      // d = (1/sigma) V_i + ((sigma-1)/sigma) h, so d is on the segment V_i -> h.
      const onLine = { x: (v.x + (sig - 1) * h.x) / sig, y: (v.y + (sig - 1) * h.y) / sig };
      cases++;
      const err = Math.hypot(d.x - onLine.x, d.y - onLine.y) / 300;
      worst = Math.max(worst, err);
      if (err > 1e-9 || !Number.isFinite(d.x)) bad++;
    }
  }
  check(`every hint line from V_i passes through its limit point (${cases} cases)`, bad === 0, `${bad} fail, worst ${worst}`);
}

{
  // alpha = Rn/Rd + 1 and sigma = 1 + alpha + ... + alpha^(N-1), the page's s.
  let bad = 0;
  for (const n of NVALUES) for (const [rn, rd] of RATES) {
    const s = C.start({ n, rn, rd });
    const a = rn / rd + 1;
    const sum = (Math.pow(a, n) - 1) / (a - 1);
    if (Math.abs(C.alpha(s) - a) > 1e-12 || Math.abs(C.sigma(s) - sum) / sum > 1e-12) bad++;
  }
  check("alpha = Rn:Rd + 1 and sigma is the geometric sum (a^N - 1)/(a - 1)", bad === 0);
}

{
  // Independent convergence check: solve the affine lap by Gaussian elimination.
  let bad = 0, worst = 0, cases = 0;
  for (const n of NVALUES) for (const [rn, rd] of RATES) {
    const s = C.start({ n, rn, rd });
    const fixed = refLimit(s);
    const mine = C.limitPoint(s, 0);
    cases++;
    const err = Math.hypot(fixed.x - mine.x, fixed.y - mine.y) / 300;
    worst = Math.max(worst, err);
    if (err > 1e-7) bad++;
  }
  check(`limit spot equals the lap map's fixed point from a 2x2 solve (${cases} cases)`, bad === 0,
    `${bad} differ, worst ${worst}`);
}

{
  // A whole lap always shrinks distances: this is why the walk converges.
  let bad = 0, worst = 0, strict = 0;
  for (const n of NVALUES) for (const [rn, rd] of RATES) {
    const s = C.start({ n, rn, rd });
    const p = { x: 41, y: 93 }, q = { x: 280, y: 17 };
    const dp = refLap(s, p), dq = refLap(s, q);
    const factor = Math.hypot(dp.x - dq.x, dp.y - dq.y) / Math.hypot(p.x - q.x, p.y - q.y);
    const expected = Math.pow(rd / (rn + rd), n);
    if (!(expected < 1)) bad++;
    // Below ~1e-9 the two probes are equal to the last bit and the measured
    // ratio is noise; there only the contraction itself is asserted.
    if (expected > 1e-9) {
      strict++;
      worst = Math.max(worst, Math.abs(factor - expected));
      if (Math.abs(factor - expected) > 1e-9) bad++;
    } else if (!(factor <= 1)) {
      bad++;
    }
  }
  check("one lap always contracts by (Rd/(Rn+Rd))^N < 1, for every option", bad === 0,
    `${bad} fail, worst ${worst} over ${strict} measurable cases`);
}

{
  // The walk really reaches the cycle predicted by the formula, not only in theory.
  let bad = 0, worst = 0, cases = 0;
  for (const n of NVALUES) for (const [rn, rd] of [[1, 1], [1000, 1], [2, 1], [101, 11]]) {
    for (const start of [{ x: 10, y: 10 }, { x: 450, y: 290 }, { x: 137.3, y: 211.7 }]) {
      let s = C.begin(C.start({ n, rn, rd }), start);
      s = C.advance(s, 24 * n); // an integer number of laps, so Which is back to 0
      const limit = C.limitPoint(s, 0);
      const p = s.iterates[s.iterates.length - 1];
      cases++;
      const err = Math.hypot(p.x - limit.x, p.y - limit.y) / 300;
      worst = Math.max(worst, err);
      if (err > 1e-6) bad++;
    }
  }
  check(`after 24 laps the walk sits on its predicted limit point (${cases} starts)`, bad === 0,
    `${bad} fail, worst ${worst}`);
}

{
  // Page claim (1) for the triangle at Rn = Rd: the three resting spots.
  let bad = 0, cases = 0;
  for (let t = 0; t < 400; t++) {
    const V = [{ x: rnd(-200, 500), y: rnd(-200, 500) }, { x: rnd(-200, 500), y: rnd(-200, 500) }, { x: rnd(-200, 500), y: rnd(-200, 500) }];
    const s = C.start({ n: 3 });
    s.vertices = V; // a dragged triangle, as in the applet
    const [A, B, Cc] = V;
    const want = [
      { x: (A.x + 2 * B.x + 4 * Cc.x) / 7, y: (A.y + 2 * B.y + 4 * Cc.y) / 7 },
      { x: (B.x + 2 * Cc.x + 4 * A.x) / 7, y: (B.y + 2 * Cc.y + 4 * A.y) / 7 },
      { x: (Cc.x + 2 * A.x + 4 * B.x) / 7, y: (Cc.y + 2 * A.y + 4 * B.y) / 7 },
    ];
    cases++;
    for (let i = 0; i < 3; i++) if (!near(C.limitPoint(s, i), want[i], 1e-9)) bad++;
  }
  check(`half-way triangle: all three limit points are the page's (A+2B+4C)/7 cycle (${cases} triangles)`, bad === 0, `${bad} fail`);

  // The area of that limit triangle is exactly 1/7 of ABC's.
  const area = (P) => Math.abs((P[1].x - P[0].x) * (P[2].y - P[0].y) - (P[1].y - P[0].y) * (P[2].x - P[0].x)) / 2;
  let badArea = 0;
  for (let t = 0; t < 400; t++) {
    const V = [{ x: rnd(-200, 500), y: rnd(-200, 500) }, { x: rnd(-200, 500), y: rnd(-200, 500) }, { x: rnd(-200, 500), y: rnd(-200, 500) }];
    const s = C.start(); s.vertices = V;
    const D = [0, 1, 2].map((i) => C.limitPoint(s, i));
    const ratio = area(D) / area(V);
    if (!(Math.abs(ratio - 1 / 7) < 1e-9)) badArea++;
  }
  check("the half-way limit triangle has exactly 1/7 of ABC's area (400 triangles)", badArea === 0, `${badArea} fail`);
}

{
  // Page claim (2) for a general Rn:Rd, and claim (3) about the cevian.
  let badFormula = 0, badFoot = 0, badRatio = 0, badLine = 0, cases = 0;
  for (const [rn, rd] of RATES) {
    const s = C.start({ n: 3, rn, rd });
    s.vertices = [{ x: -37, y: 212 }, { x: 291, y: 63 }, { x: 143, y: -25 }];
    const [A, B, Cc] = s.vertices;
    const a = s.rn / s.rd + 1, sigma = 1 + a + a * a;
    const want = [
      { x: (A.x + a * B.x + a * a * Cc.x) / sigma, y: (A.y + a * B.y + a * a * Cc.y) / sigma },
      { x: (B.x + a * Cc.x + a * a * A.x) / sigma, y: (B.y + a * Cc.y + a * a * A.y) / sigma },
      { x: (Cc.x + a * A.x + a * a * B.x) / sigma, y: (Cc.y + a * A.y + a * a * B.y) / sigma },
    ];
    cases++;
    for (let i = 0; i < 3; i++) if (!near(C.limitPoint(s, i), want[i], 1e-8)) badFormula++;

    // Show hint's first dot is the point where the cevian from A cuts BC.
    const h = C.hintPoint(s, 0);
    const foot = { x: (B.x + a * Cc.x) / (1 + a), y: (B.y + a * Cc.y) / (1 + a) };
    if (!near(h, foot, 1e-8)) badFoot++;
    const ratio = Math.hypot(B.x - foot.x, B.y - foot.y) / Math.hypot(foot.x - Cc.x, foot.y - Cc.y);
    if (Math.abs(ratio - a) > 1e-8 * (1 + a)) badRatio++;
    // D lies on A->foot: its projection parameter is in [0, 1] and it matches.
    const d = C.limitPoint(s, 0);
    const dx = foot.x - A.x, dy = foot.y - A.y, len2 = dx * dx + dy * dy;
    const t = ((d.x - A.x) * dx + (d.y - A.y) * dy) / len2;
    if (Math.hypot(A.x + t * dx - d.x, A.y + t * dy - d.y) > 1e-7 || t < -1e-9 || t > 1 + 1e-9) badLine++;
  }
  check(`page formula (A+alpha B+alpha^2 C)/sigma holds for the whole rate grid (${cases} cases)`, badFormula === 0, `${badFormula} fail`);
  check("hint dot A is the cevian foot (B+alpha C)/(1+alpha)", badFoot === 0, `${badFoot} fail`);
  check("the cevian from A cuts BC in the ratio alpha:1", badRatio === 0, `${badRatio} fail`);
  check("the limit point D lies on the cevian from A", badLine === 0, `${badLine} fail`);
}

/* ------------------------------------------------ 4. illustration and record */

{
  const s = C.begin(C.start({ n: 7, rn: 9, rd: 4 }), { x: 100, y: 100 });
  check("an illustration has no win, loss or end", C.result(s) === null && C.result(C.advance(s, 500)) === null);
  const advanced = C.advance(s, 3);
  const p = C.position(advanced);
  const back = JSON.parse(JSON.stringify(p));
  equal("Track.state gets plain JSON data that survives a round trip", back, p);
  check("the saved position has no functions or DOM nodes", typeof p.point.x === "number" && p.vertices.length === 7);
  check("the saved position reports the current corner and step count", p.which === 3 && p.count === 3);
  check("the saved position keeps the settings and the last walk point",
    p.n === 7 && p.rn === 9 && p.rd === 4 && p.running === true &&
    p.point.x === advanced.iterates[advanced.iterates.length - 1].x &&
    p.point.y === advanced.iterates[advanced.iterates.length - 1].y);
}

done("n-gon-iterations");
