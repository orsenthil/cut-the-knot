#!/usr/bin/env node
"use strict";

/*
 * Logic test for lagrange/lagrange-core.js.
 *
 *   node porting/check-lagrange.mjs
 *
 * Exhaustively wherever the applet's sizes allow:
 *
 *  1. The applet's controls: dot counts 1..25, polynomial numbers 0..N, the
 *     clamps, and the stale polynomial number the applet keeps when N shrinks.
 *  2. The geometry Reset() makes for every (N, L).
 *  3. The page's claims: N dots determine a polynomial of degree at most N-1;
 *     P_k(x_k) = 1 and P_k(x_j) = 0; P_k = P'_k / P'_k(x_k);
 *     P(x) = sum y_k P_k(x); "if the number is 0, the starting function is a
 *     parabola"; dragging one dot changes the whole graph.
 *  4. A second, literal transcription of PrepareDifferences, Value and Draw,
 *     compared with the core over every (N, L) and every pixel column, plus
 *     duplicate-x and random dot sets (where the applet divides by zero).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("lagrange/lagrange-core.js", "LagrangeCore");

const same = (a, b) => a === b || (Number.isNaN(a) && Number.isNaN(b));
const near = (a, b, rel = 1e-9) => Math.abs(a - b) <= rel * Math.max(1, Math.abs(a), Math.abs(b));

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("a new picture has 11 dots", s.n, 11);
  equal("a new picture shows polynomial #0", [s.l, s.drawL], [0, 0]);
  equal("a new picture has one point per dot", s.points.length, 11);
  equal("the first dot is one margin in", s.points[0], { x: 20, y: 88 });
  equal("the middle dot is centred", s.points[5], { x: 300, y: 233 });
  equal("the last dot is one margin from the right", s.points[10], { x: 580, y: 88 });

  check("a dot count of 0 is lifted to 1", C.setN(s, 0).n === 1);
  check("a dot count of 99 is capped at 25", C.setN(s, 99).n === 25);
  check("a polynomial number below 0 is lifted to 0", C.setL(s, -3).l === 0);
  check("a polynomial number above N is capped at N", C.setL(s, 99).l === 11);
  check("a fractional dot count is rounded", C.setN(s, 4.7).n === 5);
  check("the applet's maximum is 25 dots", C.setN(s, 25).points.length === 25);
  check("the applet's minimum is 1 dot", C.setN(s, 1).points.length === 1);

  // The applet clamps the number it shows when N shrinks, but keeps drawing
  // with the old L (mousePressed never writes the field L). With N=3 and L=5
  // no dot is dot 5, so every dot collapses onto the middle line.
  const five = C.setL(s, 5);
  const shrunk = C.setN(five, 3);
  equal("shrinking N clamps the number shown", [shrunk.n, shrunk.l, shrunk.drawL], [3, 3, 5]);
  check("but the applet still draws polynomial #5", shrunk.points.every((p) => p.y === 185),
    JSON.stringify(shrunk.points));
  const stillValid = C.setN(five, 7);
  equal("when the number still names a dot nothing is clamped", [stillValid.l, stillValid.drawL], [5, 5]);
  check("dot 5 is the one at height 1", stillValid.points[4].y === 278 && stillValid.points.filter((p) => p.y === 278).length === 1);

  const moved = C.movePoint(s, 3, { x: 123.4, y: 45.6 });
  equal("a drag moves one dot", moved.points[3], { x: 123, y: 46 });
  check("a drag leaves the other dots alone", moved.points.every((p, i) => i === 3 || (p.x === s.points[i].x && p.y === s.points[i].y)));
  equal("a drag changes nothing else", [moved.n, moved.l, moved.drawL], [s.n, s.l, s.drawL]);

  const back = C.reset(C.movePoint(s, 2, { x: 0, y: 0 }));
  equal("Reset puts the dots back", back.points, s.points);
}

/* ------------------------------------ 2. every dot position the applet makes */

{
  let badCount = 0, badX = 0, badParabola = 0, badBasis = 0;
  for (let n = 1; n <= 25; n++) {
    for (let l = 0; l <= n; l++) {
      const pts = C.pointsFor(n, l);
      if (pts.length !== n) badCount++;
      for (let i = 0; i < n; i++) {
        const t = C.normalised(i, n);
        const x = Math.round(300 + 280 * t);
        if (pts[i].x !== x) badX++;
        const y = l === 0
          ? Math.round(185 + 145 * (1 / 3 - t * t))
          : Math.round(185 + 92.5 * (i + 1 === l ? 1 : 0));
        if (pts[i].y !== y) {
          if (l === 0) badParabola++; else badBasis++;
        }
      }
      if (l > 0) {
        const ones = pts.filter((p) => p.y !== 185).length;
        if (ones !== 1 || pts[l - 1].y !== 278) badBasis++;
      }
    }
  }
  check("every (N, L) makes exactly N dots", badCount === 0, `${badCount} wrong`);
  check("every dot x is the applet's rounded scale", badX === 0, `${badX} wrong`);
  check("every parabola dot is the applet's rounded scale", badParabola === 0, `${badParabola} wrong`);
  check("every basis dot is 1 at #L and 0 elsewhere", badBasis === 0, `${badBasis} wrong`);
}

/* ------------------------------------------ 3. the page's claims, checked */

/* P_k(x) as the page writes it: the product of (x - xj)/(xk - xj), j != k. */
function basisProduct(points, k, x) {
  let p = 1;
  for (let j = 0; j < points.length; j++) {
    if (j !== k) p *= (x - points[j].x) / (points[k].x - points[j].x);
  }
  return p;
}

/* P'_k(x) / P'_k(x_k): the compact form on the page. */
function basisCompact(points, k, x) {
  let px = 1, pk = 1;
  for (let j = 0; j < points.length; j++) {
    if (j !== k) {
      px *= x - points[j].x;
      pk *= points[k].x - points[j].x;
    }
  }
  return px / pk;
}

{
  /* Every N and L: the curve passes through every dot (the page: "a
   * polynomial ... through N points"), and the degree is at most N-1. */
  let badInterp = 0;
  let maxDeviation = 0, maxDeviationN = 0;
  for (let n = 1; n <= 25; n++) {
    for (let l = 0; l <= n; l++) {
      const pts = C.pointsFor(n, l);
      const diff = C.dividedDifferences(pts);
      for (const p of pts) if (!near(C.valueAt(pts, diff, p.x), p.y, 1e-5)) badInterp++;
      if (l === 0) {
        for (let x = 0; x <= 600; x += 5) {
          const dev = Math.abs(C.valueAt(pts, diff, x) - (185 + 145 * (1 / 3 - ((x - 300) / 280) ** 2)));
          if (dev > maxDeviation) { maxDeviation = dev; maxDeviationN = n; }
        }
      }
    }
  }
  check("the curve passes through every dot for every (N, L)", badInterp === 0, `${badInterp} misses`);
  // The dots are rounded to whole pixels, so with many dots the drawn curve
  // can wobble away from the parabola between them (Runge's phenomenon).
  // With N = 23 the rounded parabola dots make the drawn curve leave the
  // parabola by more than a thousand pixels: the page's "parabola" is only
  // the starting function, not what the curve looks like at large N.
  check("after rounding, the parabola curve strays far between the dots",
    maxDeviation > 1000 && maxDeviationN === 23, `max ${maxDeviation.toFixed(2)} px at N=${maxDeviationN}`);

  /* The exact (unrounded) dots are on the parabola, and for N >= 3 the
   * interpolant through them is the parabola itself. */
  let exactOnParabola = 0, parabolaMisses = 0;
  for (let n = 1; n <= 25; n++) {
    const exact = [];
    for (let i = 0; i < n; i++) {
      const t = C.normalised(i, n);
      exact.push({ x: 300 + 280 * t, y: 185 + 145 * (1 / 3 - t * t) });
    }
    for (const p of exact) {
      const t = (p.x - 300) / 280;
      if (!near(p.y, 185 + 145 * (1 / 3 - t * t))) exactOnParabola++;
    }
    const diff = C.dividedDifferences(exact);
    for (let x = 0; x <= 600; x += 7) {
      const parabola = 185 + 145 * (1 / 3 - ((x - 300) / 280) ** 2);
      const value = C.valueAt(exact, diff, x);
      if (n >= 3) {
        if (!near(value, parabola)) parabolaMisses++;
      }
    }
  }
  check("the starting dots lie on the parabola y = 1/3 - t^2", exactOnParabola === 0);
  check("for N >= 3 the interpolant through them is that parabola", parabolaMisses === 0, `${parabolaMisses} misses`);
  // Both dots of a parabola at t = -1 and t = 1 have the same height, so
  // with 2 dots the curve is a flat line through them, not the parabola.
  const two = C.defaultPoints(2);
  const twoValue = C.valueAt(two, C.dividedDifferences(two), 300);
  check("with 2 dots the curve is a line, not the parabola (the page's claim needs N >= 3)",
    near(twoValue, two[0].y) && Math.abs(twoValue - (185 + 145 / 3)) > 100);

  /* P_k(x_k) = 1 and P_k(x_j) = 0, for every N and k. */
  let badKernel = 0;
  for (let n = 1; n <= 25; n++) {
    const pts = C.pointsFor(n, 0);
    for (let k = 0; k < n; k++) {
      if (basisProduct(pts, k, pts[k].x) !== 1) badKernel++;
      for (let j = 0; j < n; j++) {
        if (j !== k && basisProduct(pts, k, pts[j].x) !== 0) badKernel++;
      }
    }
  }
  check("P_k is 1 at its own dot and 0 at every other dot, for every N and k", badKernel === 0, `${badKernel} wrong`);

  /* P_k = P'_k / P'_k(x_k) at points that are not dots. */
  let badCompact = 0;
  for (let n = 2; n <= 25; n++) {
    const pts = C.pointsFor(n, 0);
    for (let k = 0; k < n; k++) {
      for (let x = 0; x <= 600; x += 13) {
        if (pts.some((p) => p.x === x)) continue;
        if (!near(basisProduct(pts, k, x), basisCompact(pts, k, x))) badCompact++;
      }
    }
  }
  check("the product form equals P'_k(x)/P'_k(x_k)", badCompact === 0, `${badCompact} wrong`);

  /* P(x) = sum y_k P_k(x): the page's formula (1) against the applet's
   * Newton form, for random heights and every N. */
  const random = rng(7);
  let badSum = 0, cases = 0;
  for (let n = 1; n <= 25; n++) {
    const pts = C.pointsFor(n, 0).map((p) => ({ x: p.x, y: Math.round(random() * 370) }));
    const diff = C.dividedDifferences(pts);
    for (let x = 0; x <= 600; x += 11) {
      let sum = 0;
      for (let k = 0; k < n; k++) sum += pts[k].y * basisProduct(pts, k, x);
      if (!near(C.valueAt(pts, diff, x), sum, 1e-7)) badSum++;
      cases++;
    }
  }
  check(`the Lagrange sum equals the applet's divided differences (${cases} samples)`, badSum === 0, `${badSum} wrong`);

  /* Dragging one dot changes the whole graph: at the midpoint beside it the
   * basis polynomial is not zero, so a 10px move changes the curve there. */
  let unaffected = 0;
  for (let n = 1; n <= 25; n++) {
    const pts = C.pointsFor(n, 0);
    for (let k = 0; k < n; k++) {
      const moved = pts.map((p, j) => (j === k ? { x: p.x, y: p.y + 10 } : p));
      const x = n === 1 ? 300 : k < n - 1 ? (pts[k].x + pts[k + 1].x) / 2 : (pts[k - 1].x + pts[k].x) / 2;
      const before = C.valueAt(pts, C.dividedDifferences(pts), x);
      const after = C.valueAt(moved, C.dividedDifferences(moved), x);
      if (Math.abs(after - before) < 1e-9) unaffected++;
    }
  }
  check("dragging any one dot changes the curve somewhere else", unaffected === 0, `${unaffected} dots changed nothing`);

  /* The draw guard: every kept segment is under 30000, and a segment with an
   * end over it is dropped. A near-vertical triple makes the curve explode. */
  const steep = [{ x: 290, y: 100 }, { x: 291, y: 280 }, { x: 292, y: 100 }, { x: 400, y: 200 }];
  const segs = C.curveSegments(steep);
  check("no drawn segment has an end over the 30000 guard", segs.every((s) => Math.abs(s.y1) < 30000 && Math.abs(s.y2) < 30000));
  const allValues = [];
  for (let x = 0; x <= 600; x += 4) allValues.push(Math.abs(Math.round(C.valueAt(steep, C.dividedDifferences(steep), x))));
  check("the steep example really does exceed the guard", allValues.some((v) => v >= 30000), `max ${Math.max(...allValues)}`);
  check("and then some segments are dropped", segs.length < 150, `${segs.length} of 150 kept`);
  check("the guard keeps NaN ends, which are not >= 30000", C.curveSegments([{ x: 100, y: 100 }, { x: 100, y: 200 }, { x: 300, y: 50 }]).some((s) => Number.isNaN(s.y1) || Number.isNaN(s.y2)));
}

/* ---------------------- 4. a second transcription of the applet's methods */

/** LagrangeInterpolation: PrepareDifferences and Value, literally. */
function appletInterpolation(P) {
  let N = P.length - 1;
  const Diff = new Array(N + 1);
  for (let i = 0; i <= N; i++) Diff[i] = P[i].y;
  for (let i = 1; i <= N; i++) {
    let j = N;
    while (j >= i) {
      Diff[j] = (Diff[j] - Diff[j - 1]) / (P[j].x - P[j - i].x);
      j--;
    }
  }
  return {
    P,
    Diff,
    value(x) {
      let result = Diff[N];
      for (let k = N - 1; k >= 0; k--) result = Diff[k] + (x - P[k].x) * result;
      return result;
    },
  };
}

/** LagrangeInterpolation.Draw, literally: the same loop and the same guard. */
function appletDraw(interp, x0, x1, step) {
  const out = [];
  let x = x0;
  let p = { x, y: Math.round(interp.value(x)) };
  while (x < x1) {
    x += step;
    const q = { x, y: Math.round(interp.value(x)) };
    if (!(Math.abs(p.y) >= 30000 || Math.abs(q.y) >= 30000)) out.push({ x1: p.x, y1: p.y, x2: q.x, y2: q.y });
    p = q;
  }
  return out;
}

function compareWithApplet(label, points) {
  const diff = C.dividedDifferences(points);
  const app = appletInterpolation(points);
  let badDiff = 0, badValue = 0;
  for (let j = 0; j < app.Diff.length; j++) if (!same(diff[j], app.Diff[j])) badDiff++;
  for (let x = 0; x <= 600; x += 3) {
    if (!same(C.valueAt(points, diff, x), app.value(x))) badValue++;
  }
  const mine = C.curveSegments(points);
  const theirs = appletDraw(app, 0, 600, 4);
  let badSegs = mine.length === theirs.length ? 0 : 1;
  for (let i = 0; i < Math.min(mine.length, theirs.length); i++) {
    const a = mine[i], b = theirs[i];
    if (!same(a.x1, b.x1) || !same(a.y1, b.y1) || !same(a.x2, b.x2) || !same(a.y2, b.y2)) badSegs++;
  }
  check(`${label}: the divided differences match the bytecode`, badDiff === 0, `${badDiff} wrong`);
  check(`${label}: the values match the bytecode`, badValue === 0, `${badValue} wrong`);
  check(`${label}: the drawn segments match the bytecode`, badSegs === 0, `${badSegs} wrong`);
}

{
  let configs = 0;
  for (let n = 1; n <= 25; n++) {
    for (let l = 0; l <= n; l++) {
      compareWithApplet(`N=${n} L=${l}`, C.pointsFor(n, l));
      configs++;
    }
  }
  console.log(`     ${configs} (N, L) configurations compared with the bytecode`);

  const random = rng(11);
  let randoms = 0;
  for (let t = 0; t < 20; t++) {
    const n = 2 + Math.floor(random() * 24);
    const points = [];
    for (let i = 0; i < n; i++) points.push({ x: Math.round(random() * 600), y: Math.round(random() * 370) });
    compareWithApplet(`random set ${t}`, points);
    randoms++;
  }
  console.log(`     ${randoms} random dot sets compared with the bytecode`);

  // Equal x values: the applet divides by zero and gets Infinity or NaN.
  compareWithApplet("two dots on one column", [{ x: 100, y: 50 }, { x: 100, y: 80 }, { x: 200, y: 10 }]);
  compareWithApplet("three dots on one column", [{ x: 100, y: 50 }, { x: 100, y: 80 }, { x: 100, y: 10 }, { x: 300, y: 0 }]);
}

done("lagrange");
