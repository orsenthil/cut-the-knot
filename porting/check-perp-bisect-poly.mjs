#!/usr/bin/env node
"use strict";

/*
 * Logic test for perp-bisect-poly/perp-bisect-poly-core.js.
 *
 *   node porting/check-perp-bisect-poly.mjs
 *
 * What is checked:
 *  1. the applet's constants and defaults, its reset formula and the control
 *     ranges, including the moves that must be refused;
 *  2. a second, literal transcription of FormBisector, GetIterate and the
 *     drawing loop (with the applet's duplicated bisectors), compared with the
 *     core over thousands of random positions for every N from 4 to 16;
 *  3. the page's claims: consecutive perpendicular bisectors meet at a point
 *     equidistant from the adjacent corners, Q2 is homothetic to Q0 for every
 *     convex quadrilateral on a 6-by-5 lattice and thousands of random
 *     quadrilaterals, and no such relation holds for pentagons/hexagons;
 *  4. the degenerate cases (parallel bisectors, a collapsed square) and the
 *     applet's (0,0) and |determinant| < 1 cut-offs.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("perp-bisect-poly/perp-bisect-poly-core.js", "PerpBisectPolyCore");
const next = rng(7146);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const W = 660, H = 480, EPS = 1;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dot = (p, q) => p.x * q.x + p.y * q.y;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearP = (p, q, tol = 1e-8) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (near(p.x, q.x, tol) && near(p.y, q.y, tol));
const nearPs = (P, Q, tol = 1e-8) => P.length === Q.length && P.every((p, i) => nearP(p, Q[i], tol));

/* ------------------- the applet's methods, written a second time ---------- */

/** GeoSDoub.Intersect(a,b,c,d), instruction by instruction from the bytecode. */
function appletIntersect(a, b, c, d) {
  const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
  const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
  const det = A1 * B2 - A2 * B1;
  if (Math.abs(det) < EPS) return { x: NaN, y: NaN };
  return { x: (B1 * C2 - B2 * C1) / det, y: (C1 * A2 - C2 * A1) / det };
}

/** DoubPoly.FormBisector(P,Q) returns [midpoint, midpoint + perpendicular]. */
function appletFormBisector(p, q) {
  const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  return [m, { x: m.x + p.y - q.y, y: m.y + q.x - p.x }];
}

/** The DoubPoly(canvas, Vector) constructor and the extra FormBisectors call
 *  the drawing loop makes on the same object. */
function appletBisectors(points, duplicate) {
  const out = [];
  const pass = () => {
    let prev = points[points.length - 1];
    for (const p of points) {
      out.push(appletFormBisector(prev, p));
      prev = p;
    }
  };
  pass();
  if (duplicate) pass();
  return out;
}

/** DoubPoly.GetIterate(): full vertex list, including every repeated vertex. */
function appletGetIterate(points) {
  const bs = appletBisectors(points, true);
  const out = [];
  let prev = bs[bs.length - 1];
  for (const b of bs) {
    const p = appletIntersect(prev[0], prev[1], b[0], b[1]);
    if ((p.x === 0 && p.y === 0) || Number.isNaN(p.x) || Number.isNaN(p.y) ||
        !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    out.push(p);
    prev = b;
  }
  return out;
}

/** PerpBisectPolyCanvas.Draw(g): every iterate in the loop, with repeats. */
function appletDraw(P, K, L, showBisectors) {
  const all = [P.map((p) => ({ ...p }))];
  const shown = [0], bisSteps = [];
  let current = P.map((p) => ({ ...p }));
  for (let i = 0; i < K; i++) {
    const visible = i > K - L - 1;
    if (visible && showBisectors) bisSteps.push(appletBisectors(current, true));
    const full = appletGetIterate(current);
    if (!full) return { all, shown, bisSteps, stopped: true };
    current = full;
    all.push(full.slice());
    if (visible) shown.push(i + 1);
  }
  return { all, shown, bisSteps, stopped: false };
}

/** PerpBisectPolyCanvas.reset(): one jittered angle and radius per corner. */
function appletReset(jitters) {
  const cx = W / 2, cy = H / 2, radius = Math.min(W, H) / 3.5, small = radius / 6;
  const wedge = Math.PI / jitters.length;
  return jitters.map((u, i) => {
    const theta = 2 * wedge * i - wedge / 2 + wedge * u.angle;
    const r = radius - small * (i === 0 ? 2 : 1) + 2 * small * u.radius;
    return { x: cx + r * Math.cos(theta), y: cy + r * Math.sin(theta) };
  });
}

function convexHullIndices(P) {
  const order = P.map((p, i) => i).sort((a, b) => P[a].x - P[b].x || P[a].y - P[b].y);
  const half = (pts) => {
    const h = [];
    for (const i of pts) {
      while (h.length >= 2 && cross(sub(P[h[h.length - 1]], P[h[h.length - 2]]),
        sub(P[i], P[h[h.length - 1]])) <= 0) h.pop();
      h.push(i);
    }
    return h;
  };
  const lower = half(order), upper = half(order.slice().reverse());
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/* --------------------------------------------------------- 1. the rules --- */

{
  equal("applet constants: canvas, N range and controls",
    [C.WIDTH, C.HEIGHT, C.K_MAX, C.L_MAX, C.N_MIN, C.N_MAX, C.PARALLEL_EPS],
    [W, H, 20, 20, 4, 16, 1]);
  const s = C.start();
  check("applet defaults N=4, K=0, L=2, Show bisectors on",
    s.N === 4 && s.K === 0 && s.L === 2 && s.showBisectors === true);
  check("a fresh picture is not yet marked as explored", C.result(s) === null);
  check("legal moves cover every corner and every control",
    C.legalMoves(s).length === 4 + 5 && C.legalMoves(s).some((m) => m.type === "reset"));
  check("unknown moves, a bad corner and a non-finite point are refused",
    C.move(s, { type: "nonsense" }) === null &&
    C.move(s, { type: "point", index: 7, point: { x: 100, y: 100 } }) === null &&
    C.move(s, { type: "point", index: 0, point: { x: NaN, y: 100 } }) === null);
  const clamped = C.move(s, { type: "N", value: 99, random: next });
  const low = C.move(s, { type: "N", value: -50, random: next });
  const kHigh = C.move(s, { type: "K", value: 999 });
  check("the control ranges clamp exactly as PVNumeric does",
    clamped.N === 16 && low.N === 4 && kHigh.K === 20 &&
    C.move(s, { type: "L", value: -9 }).L === 0);
  check("changing N re-seeds the polygon; changing K does not",
    nearPs(clamped.P, appletReset(clamped.jitters)) &&
    nearPs(C.move(s, { type: "K", value: 5 }).P, s.P));
  check("any change marks the picture done, once and forever",
    C.result(C.move(C.move(s, { type: "showBisectors" }), { type: "point", index: 0,
      point: { x: 120, y: 160 } })) === "done");
  check("a position is plain data that survives a JSON round trip",
    JSON.stringify(JSON.parse(JSON.stringify(s))) === JSON.stringify(s));
}

/* ------------------------------------- 2. the reset and the line routines - */

{
  let worst = 0;
  for (let n = 4; n <= 16; n++) {
    for (let k = 0; k < 150; k++) {
      const jitters = Array.from({ length: n }, () => ({ angle: next(), radius: next() }));
      const a = C.fromJitters(jitters), b = appletReset(jitters);
      worst = Math.max(worst, ...a.map((p, i) => dist(p, b[i])));
    }
  }
  check("reset matches the second transcription for every N from 4 to 16",
    worst === 0, `worst ${worst}`);
}

{
  let worst = 0, perpendicular = 0, midpointError = 0;
  for (let k = 0; k < 4000; k++) {
    const p = { x: rnd(-300, 900), y: rnd(-300, 700) };
    const q = { x: rnd(-300, 900), y: rnd(-300, 700) };
    const got = C.formBisector(p, q), want = appletFormBisector(p, q);
    worst = Math.max(worst, dist(got.a, want[0]), dist(got.b, want[1]));
    const direction = sub(got.b, got.a), edge = sub(q, p);
    perpendicular = Math.max(perpendicular, Math.abs(dot(direction, edge)) /
      Math.max(1, Math.hypot(direction.x, direction.y) * Math.hypot(edge.x, edge.y)));
    midpointError = Math.max(midpointError, Math.abs(dist(got.a, p) - dist(got.a, q)));
  }
  check("FormBisector matches the bytecode: midpoint plus 90-degree side vector",
    worst === 0 && perpendicular < 1e-12 && midpointError < 1e-9,
    `copy ${worst}, perpendicular ${perpendicular}, midpoint ${midpointError}`);
}

{
  let diffs = 0, missing = 0, sentinel = 0;
  for (let k = 0; k < 6000; k++) {
    const parallelPair = k % 5 === 0;
    const a = parallelPair ? { x: 100, y: 100 } : { x: rnd(-200, 800), y: rnd(-200, 600) };
    const b = parallelPair ? { x: 300, y: 300 } : { x: rnd(-200, 800), y: rnd(-200, 600) };
    const c = parallelPair ? { x: 200, y: 100 } : { x: rnd(-200, 800), y: rnd(-200, 600) };
    const d = parallelPair ? { x: 400, y: 300 } : { x: rnd(-200, 800), y: rnd(-200, 600) };
    const got = C.intersect(a, b, c, d), want = appletIntersect(a, b, c, d);
    if (!nearP(got, want)) diffs++;
    if (Number.isNaN(want.x)) missing++;
  }
  const origin = C.intersect({ x: 0, y: 0 }, { x: 2, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 2 });
  check("Intersect matches the applet on 6000 pairs, including parallel lines",
    diffs === 0 && missing > 0, `${diffs} differences, ${missing} missing`);
  check("an intersection at the origin is a finite point here",
    origin.x === 0 && origin.y === 0);
  check("GetIterate still rejects an origin point as the applet does",
    C.getIterate([
      { a: { x: 0, y: 0 }, b: { x: 0, y: 1 } },
      { a: { x: 0, y: 0 }, b: { x: 1, y: 0 } },
    ]) === null);
}

/* ----------------------- 3. the whole iteration against the drawing loop -- */

{
  let states = 0, pointDiffs = 0, visibleDiffs = 0, multiplicityDiffs = 0, stoppedDiffs = 0;
  for (let k = 0; k < 2500; k++) {
    const n = 4 + Math.floor(next() * 13);
    const K = Math.floor(next() * 5), L = Math.floor(next() * 5);
    const showBisectors = k % 2 === 0;
    const s = C.start({ N: n, K, L, showBisectors,
      P: Array.from({ length: n }, () => ({ x: rnd(20, W - 20), y: rnd(20, H - 20) })) });
    const a = C.compute(s), b = appletDraw(s.P, K, L, showBisectors);
    states++;
    if (a.stopped !== b.stopped) stoppedDiffs++;
    if (a.visible.join(",") !== b.shown.join(",")) visibleDiffs++;
    if (a.bisectorSteps.length !== b.bisSteps.length ||
        a.bisectorSteps.some((step, i) =>
          !nearPs(step.map((line) => line.a),
            b.bisSteps[i].slice(0, step.length).map((line) => line[0]), 1e-6))) visibleDiffs++;
    a.iterates.forEach((it, i) => {
      const want = b.all[i];
      if (!want || !nearPs(it.points, want.slice(0, n), 1e-6)) pointDiffs++;
      const expectedMultiplicity = Math.pow(2, i);
      if (it.multiplicity !== expectedMultiplicity) multiplicityDiffs++;
    });
  }
  check("compute() agrees with a literal Draw() on 2500 random states",
    states === 2500 && pointDiffs === 0 && visibleDiffs === 0 && stoppedDiffs === 0,
    `${pointDiffs} point, ${visibleDiffs} visibility, ${stoppedDiffs} stop differences`);
  check("the applet's duplicate bisectors double each iterate's vertex list",
    multiplicityDiffs === 0, `${multiplicityDiffs} wrong multiplicities`);
}

/* ------------------------------------------------- 4. the page's claims ---- */

{
  let checked = 0, missing = 0, worstEquidistant = 0, worstOnLine = 0;
  for (let k = 0; k < 4000; k++) {
    const n = 4 + Math.floor(next() * 13);
    const P = Array.from({ length: n }, () => ({ x: rnd(20, W - 20), y: rnd(20, H - 20) }));
    const step = C.iterateOnce(P);
    if (!step) { missing++; continue; }
    const bs = appletBisectors(P, false);
    for (let i = 0; i < n; i++) {
      const centre = step.points[i];
      const p = P[(i - 1 + n) % n], before = P[(i - 2 + n) % n], after = P[i];
      worstEquidistant = Math.max(worstEquidistant,
        Math.abs(dist(centre, p) - dist(centre, before)),
        Math.abs(dist(centre, p) - dist(centre, after)));
      // GetIterate starts at the last edge: Q1[i] lies on bs[i-1] and bs[i].
      const line = bs[(i - 1 + n) % n], prevLine = bs[i];
      worstOnLine = Math.max(worstOnLine,
        Math.abs(cross(sub(line[1], line[0]), sub(centre, line[0]))) /
          Math.max(1, dist(line[1], line[0])),
        Math.abs(cross(sub(prevLine[1], prevLine[0]), sub(centre, prevLine[0]))) /
          Math.max(1, dist(prevLine[1], prevLine[0])));
      checked++;
    }
  }
  check("Q1's corners are equidistant from the adjacent corners and on both bisectors",
    checked > 38000 && worstEquidistant < 1e-6 && worstOnLine < 1e-6,
    `${checked} corners, equidistance ${worstEquidistant}, line ${worstOnLine}`);
}

{
  // Exhaustive over every convex quadrilateral on a 6-by-5 lattice of
  // 90-pixel-spaced points (35 choose 4 = 52360 sets), plus random ones.
  const lattice = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++)
    lattice.push({ x: 60 + 90 * i, y: 60 + 90 * j });
  let sets = 0, convexQuads = 0, homothecies = 0, worst = 0, skipped = 0;
  for (let a = 0; a < lattice.length; a++)
    for (let b = a + 1; b < lattice.length; b++)
      for (let c = b + 1; c < lattice.length; c++)
        for (let d = c + 1; d < lattice.length; d++) {
          sets++;
          const quad = [lattice[a], lattice[b], lattice[c], lattice[d]];
          const hull = convexHullIndices(quad);
          if (hull.length !== 4) continue;
          convexQuads++;
          const P = hull.map((i) => quad[i]);
          const q1 = C.iterateOnce(P), q2 = q1 && C.iterateOnce(q1.points);
          if (!q2) { skipped++; continue; }
          const h = C.homothety(P, q2.points);
          if (!h || !Number.isFinite(h.k)) { skipped++; continue; }
          worst = Math.max(worst, h.residual);
          if (h.residual < 1e-6 && near(h.k, h.ky, 1e-6)) homothecies++;
        }
  equal("all 4-subsets of the 6-by-5 lattice were visited", sets, 27405);
  check("every non-degenerate convex lattice quadrilateral has Q2 homothetic to Q0",
    convexQuads > 15000 && homothecies + skipped === convexQuads && homothecies > 14000 && worst < 1e-6,
    `${convexQuads} convex, ${homothecies} homothetic, ${skipped} degenerate, worst ${worst}`);

  let randomOK = 0, randomTried = 0, parallelWorst = 0;
  for (let k = 0; k < 5000; k++) {
    const P = Array.from({ length: 4 }, () => ({ x: rnd(10, W - 10), y: rnd(10, H - 10) }));
    const s = C.start({ P });
    const q1 = C.iterateOnce(P), q2 = q1 && C.iterateOnce(q1.points);
    if (!q2) continue;
    const h = C.homothety(P, q2.points);
    if (!h || !Number.isFinite(h.k)) continue;
    randomTried++;
    if (h.residual < 1e-6 && near(h.k, h.ky, 1e-6)) randomOK++;
    // Homothety means each side of Q2 is a common multiple of Q0's side.
    const ratio = [];
    for (let i = 0; i < 4; i++) ratio.push(sub(q2.points[i], q2.points[(i + 1) % 4]));
    for (let i = 0; i < 4; i++) {
      const u = ratio[i], v = sub(P[(i - 2 + 4) % 4], P[(i - 1 + 4) % 4]);
      parallelWorst = Math.max(parallelWorst,
        Math.abs(cross(u, v)) / Math.max(1, Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y)));
    }
  }
  check("the claim also holds on 5000 random quadrilaterals, sides parallel too",
    randomTried > 4000 && randomOK === randomTried && parallelWorst < 1e-6,
    `${randomOK}/${randomTried}, worst sine ${parallelWorst}`);
}

{
  // The page does not claim a relation for n > 4; this checks that a common
  // homothety really is special to four sides, and that the port does not
  // invent a false theorem for pentagons and hexagons.
  let tried = 0, homothetic = 0;
  for (let k = 0; k < 3000; k++) {
    const n = k % 2 === 0 ? 5 : 6;
    const P = Array.from({ length: n }, () => ({ x: rnd(10, W - 10), y: rnd(10, H - 10) }));
    const q1 = C.iterateOnce(P), q2 = q1 && C.iterateOnce(q1.points);
    if (!q2) continue;
    const h = C.homothety(P, q2.points);
    if (!h || !Number.isFinite(h.k)) continue;
    tried++;
    if (h.residual < 1e-6 && near(h.k, h.ky, 1e-6)) homothetic++;
  }
  check("pentagons and hexagons generally have no Q2 homothety",
    tried > 2000 && homothetic / tried < 0.01,
    `${homothetic} of ${tried} appeared homothetic`);
}

{
  // Degenerate cases: a square's bisectors meet at one point, so the next
  // step fails; the applet's |det| < 1 cut-off also stops the sequence.
  const square = C.start({ P: [
    { x: 100, y: 100 }, { x: 500, y: 100 }, { x: 500, y: 400 }, { x: 100, y: 400 },
  ] });
  const sq = C.compute(C.move(square, { type: "K", value: 4 }));
  check("a square collapses to one point and stops the iteration", sq.stopped);
  check("the collapsed square still has its opening polygon to show",
    sq.iterates.length === 2 && sq.visible.join(",") === "0");
  const parallel = C.start({ P: [
    { x: 100, y: 100 }, { x: 300, y: 100 }, { x: 100, y: 200 }, { x: 300, y: 200 },
  ], K: 4 });
  check("parallel polygon sides make a missing bisector intersection",
    C.compute(parallel).stopped);
  check("missing intersections do not throw and leave a finite position",
    C.compute(parallel).iterates.every((it) => it.points.every(C.finite)));
}

done("perp-bisect-poly");
