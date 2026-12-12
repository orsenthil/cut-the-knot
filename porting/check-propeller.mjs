#!/usr/bin/env node
"use strict";

/*
 * Logic test for propeller/propeller-core.js.
 *
 *   node porting/check-propeller.mjs
 *
 * What is checked:
 *  1. the applet's constants: the 500 x 400 board the page embeds, the circle
 *     of radius min(width, height)/4, the scrollbar's 0..200 thumb range with
 *     Lambda = value/200 and default 0.5, four handles;
 *  2. the start position: points on the circle at 120 degree steps plus a
 *     jitter, L at P0's angle + 0.2, everything inside the board;
 *  3. a second, independent transcription of UpdatePoint using complex
 *     arithmetic -- z' = p4 + (p5 - p4)(p1 - p2)/(p3 - p2) -- against the
 *     core's acos-based version on every 5-tuple from a 3 x 3 grid of points;
 *  4. a second transcription of Draw() (triangles, midpoint edges, midpoint
 *     points, parallelograms) against compute() on every state from a 3 x 3
 *     grid for each of P0, P1, P2, L and Lambda in {0, 1/4, 1/2, 1};
 *  5. every claim of the cut-the-knot page "Asymmetric Propeller and
 *     Napoleon's Theorem" on those states: the three triangles are similar
 *     and share O with their three non-corresponding angles there; the
 *     midpoints form a fourth triangle similar to them; the parallelogram is
 *     twice the midpoint triangle about O (Lambda = 1) and the midpoint at
 *     Lambda = 1/2; equilateral templates give equilateral results;
 *  6. the degenerate positions (P0 = L, L = O) return null instead of NaN,
 *     and moving one handle leaves the old state alone.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("propeller/propeller-core.js", "PropellerCore");

const close = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const O = { x: C.WIDTH / 2, y: C.HEIGHT / 2 };

/* ------------------------------------------------------------ 1. constants */

{
  equal("board is the 500 x 400 the page embeds", [C.WIDTH, C.HEIGHT], [500, 400]);
  check("four draggable handles: P0, P1, P2, L", C.HANDLES.join(",") === "P0,P1,P2,L");
  // Scrollbar(0, 100, 10, 0, 210): AWT's thumb range is [minimum, maximum - visible].
  equal("scrollbar thumb range is 0..200", [C.SCROLL_MAX - C.SCROLL_VISIBLE, C.LAMBDA_VALUE_MAX], [200, 200]);
  check("Lambda = value/200, default 100/200 = 0.5", C.LAMBDA_DEFAULT === 0.5 && C.LAMBDA_MAX === 1);
  equal("lambdaFromValue maps the ends and the default",
    [C.lambdaFromValue(0), C.lambdaFromValue(100), C.lambdaFromValue(200)],
    [0, 0.5, 1]);
  check("lambdaFromValue clamps outside the thumb range",
    C.lambdaFromValue(-20) === 0 && C.lambdaFromValue(210) === 1);
}

/* ---------------------------------------------------------- 2. start state */

{
  const s = C.start({ randoms: [0.1, 0.4, 0.9] });
  const radius = Math.min(C.WIDTH, C.HEIGHT) / 4;
  check("start: three points and L on the circle of radius min(w,h)/4",
    s.points.concat([s.L]).every((p) => close(dist(p, O), radius)), JSON.stringify(s.points));
  const angleOf = (p) => Math.atan2(p.x - O.x, O.y - p.y); // x = sin, y = -cos
  const wrap = (a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  check("start: L is at P0's angle plus 0.2",
    close(wrap(angleOf(s.L) - angleOf(s.points[0])), 0.2));
  const step = 2 * Math.PI / 3;
  check("start: P1 and P2 are 120 degrees from P0 plus their own jitters",
    close(wrap(angleOf(s.points[1]) - angleOf(s.points[0]) - Math.PI * (0.4 - 0.1) / 24), step) &&
    close(wrap(angleOf(s.points[2]) - angleOf(s.points[0]) - Math.PI * (0.9 - 0.1) / 24), 2 * step));
  check("start: default Lambda and parallelogram off",
    s.lambda === 0.5 && s.showParallelogram === false);
  let inside = true;
  for (let k = 0; k < 50; k++) {
    const t = C.start({ randoms: [k / 50, (k * 7 % 50) / 50, (k * 13 % 50) / 50] });
    for (const p of t.points.concat([t.L])) {
      if (!(p.x >= C.EDGE && p.x <= C.WIDTH - C.EDGE && p.y >= C.EDGE && p.y <= C.HEIGHT - C.EDGE)) inside = false;
    }
  }
  check("start: every starting handle lies inside the board, on 50 seeds", inside);
}

/* ------------------- positions to try: 3 x 3 grids, not samples */

const GRID = [];
for (const x of [0, 1, 4]) for (const y of [-2, 0, 3]) GRID.push({ x, y });

/* ---- 3. UpdatePoint against the complex-number transcription */

const cx = {
  sub: (a, b) => ({ x: a.x - b.x, y: a.y - b.y }),
  mul: (a, b) => ({ x: a.x * b.x - a.y * b.y, y: a.x * b.y + a.y * b.x }),
  div: (a, b) => {
    const d = b.x * b.x + b.y * b.y;
    return { x: (a.x * b.x + a.y * b.y) / d, y: (a.y * b.x - a.x * b.y) / d };
  },
};
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
// The similarity centred at p4 that sends p2 to p3 carries p5 to
// p4 + (p5 - p4)(p1 - p2)/(p3 - p2): a rotation by the angle at p2 and a scale.
const updatePoint2 = (p1, p2, p3, p4, p5) =>
  add(p4, cx.mul(cx.sub(p5, p4), cx.div(cx.sub(p1, p2), cx.sub(p3, p2))));

{
  let tried = 0, bad = 0;
  for (const p1 of GRID) for (const p2 of GRID) for (const p3 of GRID)
    for (const p4 of GRID) for (const p5 of GRID) {
      if (dist(p1, p2) < 1e-9 || dist(p2, p3) < 1e-9) continue;
      tried++;
      const a = C.updatePoint(p1, p2, p3, p4, p5);
      const b = updatePoint2(p1, p2, p3, p4, p5);
      // acos is ill-conditioned at 0 and pi, so allow the 1e-7 that costs.
      if (!close(a.x, b.x, 1e-6) || !close(a.y, b.y, 1e-6)) bad++;
    }
  console.log(`  ${tried} non-degenerate 5-tuples from the grid`);
  check(`UpdatePoint equals p4 + (p5-p4)(p1-p2)/(p3-p2) on all ${tried} tuples`, bad === 0, `${bad} differ`);
}

/* ---- 4. compute() against a second transcription of Draw() */

function draw2(state) {
  const centre = { x: state.width / 2, y: state.height / 2 };
  const [P0, P1, P2] = state.points;
  const P1p = updatePoint2(centre, P0, state.L, centre, P1);
  const P2p = updatePoint2(P0, state.L, centre, centre, P2);
  const edges = [[state.L, P1], [P1p, P2], [P2p, P0]];
  const mid = (a, b) => ({
    x: state.lambda * (a.x + b.x - centre.x) + (1 - state.lambda) * centre.x,
    y: state.lambda * (a.y + b.y - centre.y) + (1 - state.lambda) * centre.y,
  });
  return {
    P1p, P2p,
    triangles: [[centre, P0, state.L], [centre, P1, P1p], [centre, P2, P2p]],
    midEdges: edges,
    midpoints: edges.map(([a, b]) => mid(a, b)),
    parallelograms: edges.map(([a, b]) => ({ x: a.x + b.x - centre.x, y: a.y + b.y - centre.y })),
  };
}

const states = [];
for (const P0 of GRID) for (const P1 of GRID) for (const P2 of GRID) for (const L of GRID) {
  for (const lambda of [0, 0.25, 0.5, 1]) {
    states.push({ width: C.WIDTH, height: C.HEIGHT, points: [P0, P1, P2], L, lambda, showParallelogram: lambda === 1 });
  }
}

{
  let compared = 0, bad = 0, badNull = 0, nulls = 0;
  for (const s of states) {
    const c = C.compute(s);
    const d = draw2(s);
    const degenerate = dist(s.points[0], s.L) < 1e-9 || dist(s.L, O) < 1e-9;
    if (!c) {
      nulls++;
      if (!degenerate) badNull++;
      continue;
    }
    if (degenerate) { badNull++; continue; }
    compared++;
    const pairs = [
      [c.apexes[0], d.P1p], [c.apexes[1], d.P2p],
      ...c.triangles.flatMap((t, i) => [[t.vertex, d.triangles[i][0]], [t.a, d.triangles[i][1]], [t.b, d.triangles[i][2]]]),
      ...c.midEdges.flatMap((e, i) => [[e.a, d.midEdges[i][0]], [e.b, d.midEdges[i][1]]]),
      ...c.midpoints.map((p, i) => [p, d.midpoints[i]]),
      ...c.parallelograms.map((p, i) => [p, d.parallelograms[i]]),
    ];
    for (const [a, b] of pairs) {
      if (!close(a.x, b.x, 1e-12) || !close(a.y, b.y, 1e-12)) bad++;
      if (!close(a.x, b.x, 1e-12) || !close(a.y, b.y, 1e-12)) break;
    }
  }
  console.log(`  ${states.length} grid states: ${compared} drawn, ${nulls} degenerate`);
  check(`compute() equals the second Draw() transcription on all ${compared} drawable states`, bad === 0, `${bad} differ`);
  check("compute() returns null exactly on the degenerate positions (P0 = L or L = O)", badNull === 0 && nulls > 0, `${badNull} wrong`);
}

/* ------------------------------------- 5. the page's claims, one at a time */

// A triangle is similar to another when the sorted side lengths, scaled by the
// longest, agree: the SSS shape signature.
function signature(t) {
  const s = [dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0])].sort((a, b) => a - b);
  return s[2] > 1e-6 ? [s[0] / s[2], s[1] / s[2]] : null;
}
function similar(t, u) {
  const a = signature(t), b = signature(u);
  return !!a && !!b && close(a[0], b[0], 1e-9) && close(a[1], b[1], 1e-9);
}
const angleAt = (v, a, b) => {
  const d = dist(v, a) * dist(v, b);
  if (d < 1e-12) return NaN;
  const cosine = ((a.x - v.x) * (b.x - v.x) + (a.y - v.y) * (b.y - v.y)) / d;
  return Math.acos(Math.min(1, Math.max(-1, cosine)));
};

{
  let tried = 0, testedSimilar = 0, testedMid = 0, testedAngles = 0;
  let badSimilar = 0, badMid = 0, badAngles = 0, badPar = 0, badHalf = 0, badZero = 0;
  for (const s of states) {
    const g = C.compute(s);
    if (!g) continue;
    tried++;
    const [T0, T1, T2] = g.triangles.map((t) => [t.vertex, t.a, t.b]);
    if (signature(T0)) {
      testedSimilar++;
      if (!similar(T0, T1) || !similar(T0, T2) || !similar(T1, T2)) badSimilar++;
      if (signature(g.midpoints)) {
        testedMid++;
        if (!similar(T0, g.midpoints)) badMid++;
      }
      const sum = angleAt(g.centre, T0[1], T0[2]) + angleAt(g.centre, T1[1], T1[2]) + angleAt(g.centre, T2[1], T2[2]);
      if (Number.isFinite(sum)) {
        testedAngles++;
        if (!(Math.abs(sum - Math.PI) < 1e-9)) badAngles++;
      }
    }
    for (let i = 0; i < 3; i++) {
      const e = g.midEdges[i], q = g.parallelograms[i];
      // the parallelogram is the reflection of O in the true midpoint
      if (!close(q.x, (e.a.x + e.b.x) / 2 * 2 - g.centre.x, 1e-9) ||
          !close(q.y, (e.a.y + e.b.y) / 2 * 2 - g.centre.y, 1e-9)) badPar++;
      // Lambda = 1/2 gives the midpoint, Lambda = 0 gives O.
      const half = C.midPoint(g.centre, e.a, e.b, 0.5);
      if (!close(half.x, (e.a.x + e.b.x) / 2, 1e-9) || !close(half.y, (e.a.y + e.b.y) / 2, 1e-9)) badHalf++;
      const zero = C.midPoint(g.centre, e.a, e.b, 0);
      if (!close(zero.x, g.centre.x, 1e-12) || !close(zero.y, g.centre.y, 1e-12)) badZero++;
    }
  }
  console.log(`  ${tried} drawable states; ${testedSimilar} with a real template, ${testedMid} with a real midpoint triangle`);
  check(`the three triangles are similar to each other (${testedSimilar} states)`, badSimilar === 0, `${badSimilar} fail`);
  check(`the midpoint triangle is similar to the three (${testedMid} states, Lambda > 0)`, badMid === 0, `${badMid} fail`);
  check(`at O meet the three non-corresponding angles: their sum is pi (${testedAngles} states)`, badAngles === 0, `${badAngles} fail`);
  check("the completed parallelogram is the reflection of O in the midpoint", badPar === 0, `${badPar} fail`);
  check("Lambda = 1/2 is the midpoint and Lambda = 0 is O", badHalf === 0 && badZero === 0);
}

{
  // Lambda = 1: the midpoint points coincide with the parallelogram points.
  let bad = 0, tried = 0;
  for (const s of states) {
    if (s.lambda !== 1) continue;
    const g = C.compute(s);
    if (!g) continue;
    tried++;
    for (let i = 0; i < 3; i++) {
      if (!close(g.midpoints[i].x, g.parallelograms[i].x, 1e-9) ||
          !close(g.midpoints[i].y, g.parallelograms[i].y, 1e-9)) bad++;
    }
  }
  check(`at Lambda = 1 the midpoint triangle is the parallelogram triangle (${tried} states)`, bad === 0, `${bad} fail`);
}

{
  // The page's first sentence: a generalization of the three equilateral
  // triangles. An equilateral template makes everything equilateral.
  const R = 90;
  const centre = O;
  const L = { x: centre.x + R, y: centre.y };
  const P0 = { x: centre.x + R * Math.cos(Math.PI / 3), y: centre.y + R * Math.sin(Math.PI / 3) };
  let bad = 0, equi = 0;
  for (const P1 of [{ x: centre.x - 40, y: centre.y + 70 }, { x: centre.x + 10, y: centre.y - 30 }, { x: 3, y: 5 }]) {
    for (const P2 of [{ x: centre.x + 60, y: centre.y - 10 }, { x: centre.x - 80, y: centre.y - 20 }]) {
      const g = C.compute({ width: C.WIDTH, height: C.HEIGHT, points: [P0, P1, P2], L, lambda: 0.5 });
      const equilateral = (t) => {
        const s = [dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0])];
        return Math.max(...s) - Math.min(...s) < 1e-9;
      };
      if (!g) { bad++; continue; }
      equi++;
      if (!g.triangles.every((t) => equilateral([t.vertex, t.a, t.b]))) bad++;
      if (!equilateral(g.midpoints)) bad++;
    }
  }
  check(`equilateral template: every triangle and the midpoint triangle are equilateral (${equi} states)`, bad === 0, `${bad} fail`);
}

/* --------------------------------------- 6. plain data: moves and degeneracy */

{
  const s = C.start({ randoms: [0.2, 0.5, 0.8] });
  const moved = C.withPoint(s, "P1", { x: 123, y: 77 });
  check("withPoint moves one handle and leaves the old state alone",
    moved.points[1].x === 123 && moved.points[1].y === 77 && s.points[1].x !== 123);
  check("withPoint leaves the other handles where they were",
    moved.points[0].x === s.points[0].x && moved.L.x === s.L.x);
  const clamped = C.withPoint(s, "L", { x: -50, y: 9999 });
  check("withPoint clamps to the board",
    clamped.L.x === C.EDGE && clamped.L.y === C.HEIGHT - C.EDGE);
  const l = C.withLambda(s, 1.7);
  check("withLambda clamps to 0..1", l.lambda === 1 && s.lambda === 0.5);
  const p = C.withParallelogram(s, true);
  check("withParallelogram turns the option on", p.showParallelogram === true && s.showParallelogram === false);
  const flat = C.position(s);
  check("position() is plain data: points, L, lambda, option",
    Array.isArray(flat.points) && flat.points.length === 3 && flat.L !== s.L && flat.lambda === 0.5);
  const bad = { width: C.WIDTH, height: C.HEIGHT, points: s.points, L: s.points[0], lambda: 0.5 };
  check("P0 = L has no similarity: compute returns null", C.compute(bad) === null);
  const bad2 = { width: C.WIDTH, height: C.HEIGHT, points: s.points, L: O, lambda: 0.5 };
  check("L at the centre has no similarity: compute returns null", C.compute(bad2) === null);
  check("pointOf names each handle", C.pointOf(s, "L") === s.L && C.pointOf(s, "P2") === s.points[2]);
}

done("propeller");
