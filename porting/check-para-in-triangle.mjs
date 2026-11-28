#!/usr/bin/env node
"use strict";

/*
 * Logic test for para-in-triangle/para-in-triangle-core.js.
 *
 *   node porting/check-para-in-triangle.mjs
 *
 * Checks four things:
 *  1. the applet's opening triangle, four handles, two checkboxes and hint
 *     gating, transcribed from ParaInTriangleCanvas.init/Compute/UpgradePoints;
 *  2. a second, independent transcription of GetParallelTo, Intersect, Area,
 *     UpgradeO, UpgradeCoefs, UpgradeT and Inside over thousands of positions;
 *  3. every claim on the cut-the-knot page — the three corner areas are
 *     ac·S, ab·S and bc·S, they are equal only at the centroid, the primed
 *     triangles match the proof, and the barycentric vector identities —
 *     on a barycentric lattice and thousands of random triangles;
 *  4. the edges: boundary zeros, unsigned Heron areas outside the triangle,
 *     near-parallel lines, a collapsed triangle and a refused hint.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("para-in-triangle/para-in-triangle-core.js", "ParaInTriangleCore");

const W = 450, H = 400;
const near = (x, y, tol = 1e-6) => Math.abs(x - y) <= tol;
const nearPoint = (p, q, tol = 1e-6) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    near(p.x, q.x, tol) && near(p.y, q.y, tol));
const nearState = (a, b, tol = 1e-6) =>
  C.HANDLES.every((n) => nearPoint(a[n], b[n], tol)) &&
  near(a.a, b.a, tol) && near(a.b, b.b, tol) && near(a.c, b.c, tol) &&
  a.names === b.names && a.hint === b.hint;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const len = (p) => Math.hypot(p.x, p.y);
const cross = (p, q) => p.x * q.y - p.y * q.x;

/* ---------------------- second transcription of the applet's own methods */

/** Canvas.init(): w/5 offsets, B at 4.5*ux, C at w-ux and 2*uy. */
function appletReset() {
  const ux = W / 5, uy = H / 5;
  const A = { x: ux, y: H - uy };
  const B = { x: 4.5 * ux, y: A.y };
  const Cc = { x: W - ux, y: 2 * uy };
  const a = 0.3, b = 0.3, c = 0.4;
  const O = {
    x: a * A.x + b * B.x + c * Cc.x,
    y: a * A.y + b * B.y + c * Cc.y,
  };
  const T = { x: (A.x + B.x + Cc.x) / 3, y: (A.y + B.y + Cc.y) / 3 };
  return { A, B, C: Cc, a, b, c, O, T, names: true, hint: false, moves: 0 };
}

/** GeoSDoub.GetParallelTo(p,q,r): add 100 copies of (q-r) to p. */
function appletParallel(p, q, r) {
  return { x: p.x + 100 * q.x - 100 * r.x, y: p.y + 100 * q.y - 100 * r.y };
}

/** GeoSDoub.Intersect, written from the line equations ax+by+c=0. */
function appletIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x;
  const c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x;
  const c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return {
    x: (b1 * c2 - c1 * b2) / det,
    y: (a2 * c1 - a1 * c2) / det,
  };
}

/** Canvas.Area(): Heron, with the side lengths in the bytecode's order. */
function appletArea(p, q, r) {
  const x = Math.sqrt((q.x - r.x) ** 2 + (q.y - r.y) ** 2);
  const y = Math.sqrt((r.x - p.x) ** 2 + (r.y - p.y) ** 2);
  const z = Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);
  const s = (x + y + z) / 2;
  return Math.sqrt(s * (s - x) * (s - y) * (s - z));
}

/** Canvas.Compute(): six intersections, in the bytecode's exact order. */
function appletCompute(s) {
  const v1 = appletParallel(s.O, s.B, s.C);
  const L = appletIntersect(s.O, v1, s.A, s.B);
  const Lp = appletIntersect(s.O, v1, s.A, s.C);
  const v2 = appletParallel(s.O, s.C, s.A);
  const M = appletIntersect(s.O, v2, s.B, s.C);
  const Mp = appletIntersect(s.O, v2, s.B, s.A);
  const v3 = appletParallel(s.O, s.A, s.B);
  const N = appletIntersect(s.O, v3, s.C, s.A);
  const Np = appletIntersect(s.O, v3, s.C, s.B);
  const T = { x: (s.A.x + s.B.x + s.C.x) / 3, y: (s.A.y + s.B.y + s.C.y) / 3 };
  const AHit = Math.sqrt((T.x - s.O.x) ** 2 + (T.y - s.O.y) ** 2) < 2;
  return { L, Lp, M, Mp, N, Np, T, AHit };
}

/** Canvas.Inside(): strict bounds and the loose 1.05 sum. */
function appletInside(s) {
  const good = (v) => !(v <= 0 || v >= 1 || !Number.isFinite(v));
  return good(s.a) && good(s.b) && good(s.c) && !(s.a + s.b + s.c >= 1.05);
}

/** Canvas.UpgradeCoefs(): unsigned areas, denominator Area(A,B,C). */
function appletCoefs(s) {
  const den = appletArea(s.A, s.B, s.C);
  return {
    a: appletArea(s.O, s.B, s.C) / den,
    b: appletArea(s.O, s.A, s.C) / den,
    c: appletArea(s.O, s.A, s.B) / den,
  };
}

/** Canvas.UpgradePoints/UpgradeO/UpgradeT plus the panel's two checkboxes. */
function appletMove(s, m) {
  if (!m) return null;
  if (m.type === "reset") {
    const fresh = appletReset();
    return { ...fresh, names: s.names, moves: s.moves + 1 };
  }
  if (m.type === "option") {
    if (m.name === "hint" && !appletCompute(s).AHit) return null;
    return { ...s, [m.name]: !!m.value, moves: s.moves + 1 };
  }
  if (m.type !== "point" || !C.HANDLES.includes(m.name)) return null;
  const p = { x: Math.min(W - C.EDGE, Math.max(C.EDGE, m.point.x)),
              y: Math.min(H - C.EDGE, Math.max(C.EDGE, m.point.y)) };
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  const next = { ...s, [m.name]: p };
  if (m.name === "O") Object.assign(next, appletCoefs(next));
  else next.O = {
    x: next.a * next.A.x + next.b * next.B.x + next.c * next.C.x,
    y: next.a * next.A.y + next.b * next.B.y + next.c * next.C.y,
  };
  next.T = { x: (next.A.x + next.B.x + next.C.x) / 3,
             y: (next.A.y + next.B.y + next.C.y) / 3 };
  return next;
}

/* ------------------------------------------------------------ test sample */

const nextRandom = rng(20261128);
const rnd = (lo, hi) => lo + nextRandom() * (hi - lo);
const rndPoint = () => ({ x: rnd(3, W - 3), y: rnd(3, H - 3) });

/** Exact barycentric coordinates from signed areas (not Heron's rounding). */
function barycentric(p, A, B, Cc) {
  const den = cross(sub(B, A), sub(Cc, A));
  return {
    a: cross(sub(B, p), sub(Cc, p)) / den,
    b: cross(sub(Cc, p), sub(A, p)) / den,
    c: cross(sub(A, p), sub(B, p)) / den,
  };
}

/* --------------------------------------------------- 1. the opening picture */

{
  const s = C.start();
  const expected = appletReset();
  equal("the applet's opening A, B and C",
    [s.A, s.B, s.C], [expected.A, expected.B, expected.C]);
  check("opening coefficients are 0.3, 0.3, 0.4 and O is their combination",
    s.a === 0.3 && s.b === 0.3 && s.c === 0.4 &&
    nearPoint(s.O, { x: 292.5, y: 256 }));
  check("the target T is the centroid and the opening O is not on it",
    nearPoint(s.T, { x: 285, y: 800 / 3 }) && !s.atTarget &&
    C.dist(s.T, s.O) > 2);
  check("names are on by default and Hint starts off and unchecked",
    s.names === true && s.hint === false && s.explored === false && s.moves === 0);
  equal("the four handles, two checkboxes and reset are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:A", "point:B", "point:C", "point:O",
      "option:names", "option:hint", "reset"]);
  check("unknown handles, options and move types are refused",
    C.move(s, { type: "point", name: "X", point: s.A }) === null &&
    C.move(s, { type: "option", name: "sound" }) === null &&
    C.move(s, { type: "teleport", point: s.A }) === null);
  check("Hint cannot be ticked away from the target",
    C.move(s, { type: "option", name: "hint", value: true }) === null);
  const g = C.compute(s);
  check("the six intersections exist at the opening position",
    ["L", "Lp", "M", "Mp", "N", "Np"].every((k) => C.finite(g.points[k])));
  check("three primed triangles are not drawn until the hint is on",
    g.hint === false && g.inside === true);
  const a = C.areas(s);
  check("the opening corner areas are ac·S, ab·S and bc·S",
    near(a.BOL, 0.12 * a.S, 1e-6) && near(a.COM, 0.09 * a.S, 1e-6) &&
    near(a.AON, 0.12 * a.S, 1e-6));
}

/* ------------------------ 2. page claims on a barycentric lattice */

{
  let lattice = 0, equalSeen = 0, centroidSeen = 0, maxAreaErr = 0;
  const n = 21; // divisible by three, so the centroid itself is on the lattice
  for (let i = 1; i < n; i++) for (let j = 1; j < n - i; j++) {
    const a = i / n, b = j / n, c = 1 - a - b;
    const s = C.start({ a, b, c });
    const g = C.compute(s), ar = C.areas(s);
    if (!["L", "Lp", "M", "Mp", "N", "Np"].every((k) => C.finite(g.points[k]))) continue;
    lattice++;
    maxAreaErr = Math.max(maxAreaErr,
      Math.abs(ar.BOL - a * c * ar.S) / ar.S,
      Math.abs(ar.COM - a * b * ar.S) / ar.S,
      Math.abs(ar.AON - b * c * ar.S) / ar.S,
      Math.abs(ar.COLp - a * b * ar.S) / ar.S);
    const equalAreas = near(ar.BOL, ar.COM, 1e-7 * ar.S) &&
      near(ar.COM, ar.AON, 1e-7 * ar.S);
    if (equalAreas) equalSeen++;
    if (near(a, 1 / 3, 1e-12) && near(b, 1 / 3, 1e-12)) {
      centroidSeen++;
      check(`the lattice point (1/3, 1/3, 1/3) has equal areas [${i},${j}]`,
        equalAreas && s.atTarget);
    }
  }
  check("the page's area formulas hold on the whole interior lattice",
    lattice >= 170 && maxAreaErr < 1e-9,
    `${lattice} points, worst relative error ${maxAreaErr}`);
  check("equal corner areas occur only at the centroid on that lattice",
    equalSeen === 1 && centroidSeen === 1,
    `${equalSeen} equal-area points, ${centroidSeen} centroids`);
}

/* ------------------------- 3. the proof's geometric claims */

{
  const target = C.start();
  const onTarget = C.start({ a: 1 / 3, b: 1 / 3, c: 1 / 3 });
  const g = C.compute(onTarget), ar = C.areas(onTarget);
  check("dragging O onto T makes it the centroid and enables Hint",
    onTarget.atTarget && C.move(onTarget, { type: "option", name: "hint", value: true }) !== null);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  check("OL = OL', OM = OM', ON = ON' at the centroid (O is each midpoint)",
    nearPoint(g.O, mid(g.points.L, g.points.Lp), 1e-8) &&
    nearPoint(g.O, mid(g.points.M, g.points.Mp), 1e-8) &&
    nearPoint(g.O, mid(g.points.N, g.points.Np), 1e-8));
  check("each primed length equals its unprimed length at the centroid",
    near(C.dist(g.O, g.points.L), C.dist(g.O, g.points.Lp), 1e-8) &&
    near(C.dist(g.O, g.points.M), C.dist(g.O, g.points.Mp), 1e-8) &&
    near(C.dist(g.O, g.points.N), C.dist(g.O, g.points.Np), 1e-8));
  check("the page's Area(BOL)=Area(COM)=Area(COL') holds at the target",
    near(ar.BOL, ar.COM, 1e-6) && near(ar.COM, ar.COLp, 1e-6) &&
    near(ar.BOL, ar.COLp, 1e-6));
  check("all three corner areas equal S/9 at the centroid",
    near(ar.BOL, ar.S / 9, 1e-6) && near(ar.COM, ar.S / 9, 1e-6) &&
    near(ar.AON, ar.S / 9, 1e-6));

  // The page's vector identities, checked with a point off the centroid.
  const s = C.start();
  const BO = sub(s.O, s.B), BA = sub(s.A, s.B), BC = sub(s.C, s.B);
  const wantBO = { x: s.a * BA.x + s.c * BC.x, y: s.a * BA.y + s.c * BC.y };
  const L = C.compute(s).points.L;
  const BL = sub(L, s.B);
  const LO = sub(s.O, L);
  check("BO = a·BA + c·BC as the page's algebra says", nearPoint(BO, wantBO, 1e-9));
  check("BL = a·BA and LO = c·BC",
    nearPoint(BL, { x: s.a * BA.x, y: s.a * BA.y }, 1e-9) &&
    nearPoint(LO, { x: s.c * BC.x, y: s.c * BC.y }, 1e-9));

  // Away from the centroid, OL = OL' is equivalent to b = c (median from A).
  let tested = 0, worst = 0;
  for (let k = 0; k < 600; k++) {
    const b = rnd(0.08, 0.92), c = rnd(0.02, 0.9 - b);
    const a = 1 - b - c;
    if (a <= 0) continue;
    const q = C.start({ a, b, c });
    const h = C.compute(q);
    if (!C.finite(h.points.L) || !C.finite(h.points.Lp)) continue;
    const equalLen = near(C.dist(q.O, h.points.L), C.dist(q.O, h.points.Lp), 1e-6);
    if (equalLen !== near(b, c, 1e-8)) { worst++; break; }
    tested++;
  }
  check("OL = OL' exactly when b = c, i.e. O lies on the median from A",
    tested > 550 && worst === 0, `${tested} positions`);
}

/* ------------------- 4. random claims, and the true boundary exception */

{
  let random = 0, maxErr = 0, boundary = 0;
  for (let k = 0; k < 5000; k++) {
    const A = rndPoint(), B = rndPoint(), Cc = rndPoint();
    if (Math.abs(cross(sub(B, A), sub(Cc, A))) < 4000) continue;
    const u = rnd(0.02, 0.98), v = rnd(0.01, 0.97);
    const a = u, b = (1 - u) * v, c = (1 - u) * (1 - v);
    const s = C.start({ A, B, C: Cc, a, b, c });
    const g = C.compute(s), ar = C.areas(s);
    if (!["L", "Lp", "M", "Mp", "N", "Np"].every((n) => C.finite(g.points[n]))) continue;
    random++;
    maxErr = Math.max(maxErr,
      Math.abs(ar.BOL - a * c * ar.S) / ar.S,
      Math.abs(ar.COM - a * b * ar.S) / ar.S,
      Math.abs(ar.AON - b * c * ar.S) / ar.S);
    // The page's intermediate claim Area(COM) = Area(COL') is an identity.
    if (!near(ar.COM, ar.COLp, 1e-6 * ar.S)) { maxErr = Infinity; break; }
  }
  check("the area formulas survive thousands of random triangles",
    random > 3500 && maxErr < 1e-8, `${random} triangles, max error ${maxErr}`);

  // ab = ac = bc also holds at a vertex (two coefficients are zero), where
  // all three corner areas vanish but O is not the centroid. The page says
  // "inside", which excludes vertices; the test records the exception.
  for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
    const s = C.start({ a, b, c }), ar = C.areas(s);
    if (near(ar.BOL, 0, 1e-6) && near(ar.COM, 0, 1e-6) &&
        near(ar.AON, 0, 1e-6) && !s.atTarget &&
        !(a === b && b === c)) boundary++;
  }
  check("all three areas are zero at the three vertices, but O is not the centroid",
    boundary === 3,
    "the page's 'equal areas imply centroid' needs O strictly inside");
}

/* ----------------------- 5. the core against the bytecode transcription */

{
  const s0 = C.start(), a0 = appletReset();
  check("the second transcription's opening state matches the core",
    nearState(s0, a0) && nearPoint(a0.T, s0.T));

  let moves = 0, pictures = 0, rejected = 0;
  for (let k = 0; k < 6000; k++) {
    const A = rndPoint(), B = rndPoint(), Cc = rndPoint();
    if (Math.abs(cross(sub(B, A), sub(Cc, A))) < 3000) continue;
    const u = rnd(-0.4, 1.4), v = rnd(-0.4, 1.4);
    const a = u, b = (1 - u) * v, c = (1 - u) * (1 - v);
    const s = C.start({ A, B, C: Cc, a, b, c, names: k % 3 === 0 });
    const copy = { ...s };
    const name = C.HANDLES[k % C.HANDLES.length];
    const m = { type: "point", name, point: rndPoint() };
    const got = C.move(s, m), want = appletMove(copy, m);
    if (!nearState(got, want, 1e-6)) {
      check("every drag matches UpgradeO/UpgradeCoefs", false, `sample ${k}, ${name}`);
      break;
    }
    moves++;
    const cg = C.compute(got), ag = appletCompute(want);
    if (!["L", "Lp", "M", "Mp", "N", "Np"].every((n) =>
      nearPoint(cg.points[n], ag[n], 1e-5)) ||
      !nearPoint(cg.T, ag.T, 1e-9) || cg.atTarget !== ag.AHit ||
      cg.inside !== appletInside(want)) {
      check("Compute and Inside match the applet's bytecode", false, `sample ${k}`);
      break;
    }
    pictures++;
  }
  check("every random drag matches the second transcription",
    moves > 4000, `${moves} matching moves`);
  check("every random Compute/Inside matches the second transcription",
    pictures > 4000, `${pictures} matching pictures`);

  const g = C.compute(s0), h = appletCompute(a0);
  check("the core's six intersections and target match the applet's order",
    ["L", "Lp", "M", "Mp", "N", "Np"].every((n) => nearPoint(g.points[n], h[n])) &&
    nearPoint(g.T, h.T));
}

/* ------------------------------------------- 6. edges and faithful quirks */

{
  const base = C.start();
  // GeoSDoub.Intersect returns NaN when |det| < 1 pixel². A nearly collapsed
  // triangle makes all six intersections fail that test.
  const ordinary = C.start({
    A: { x: 60, y: 40 }, B: { x: 380, y: 40 }, C: { x: 60, y: 340 },
    a: 0.2, b: 0.3, c: 0.5,
  });
  const squeezed = C.start({
    A: { x: 50, y: 50 }, B: { x: 200, y: 50 }, C: { x: 400, y: 50.000001 },
    a: 0.2, b: 0.3, c: 0.5,
  });
  const og = C.compute(ordinary), sq = C.compute(squeezed);
  const second = appletCompute(squeezed);
  check("an ordinary triangle's six intersections are finite and visible",
    ["L", "Lp", "M", "Mp", "N", "Np"].every((n) =>
      C.finite(og.points[n]) && og.visible[n]));
  check("near-parallel intersections are NaN in both cores",
    ["L", "Lp", "M", "Mp", "N", "Np"].every((n) =>
      nearPoint(sq.points[n], second[n], 1e-9) && Number.isNaN(sq.points[n].x)));
  check("a parallel whose intersection is not finite is hidden",
    ["L", "Lp", "M", "Mp", "N", "Np"].every((n) => !sq.visible[n]));

  // The strict HIT = 2 threshold, and the hint checkbox's disabled state.
  const nearBy = C.start({ O: { x: 284.2, y: 267 } });
  const far = C.start({ O: { x: 287, y: 267 } });
  check("Hint is enabled only when Dist(T,O) < 2",
    nearBy.atTarget && !far.atTarget &&
    C.move(nearBy, { type: "option", name: "hint", value: true }) !== null &&
    C.move(far, { type: "option", name: "hint", value: true }) === null);

  // Inside() uses the loose sum < 1.05, not an exact normalization.
  const loose = C.withDerived({ ...base, a: 0.35, b: 0.35, c: 0.34 });
  check("the applet's Inside() accepts coefficients whose sum is under 1.05",
    C.inside(loose) && !C.inside({ ...base, a: 0.4, b: 0.4, c: 0.4 }) &&
    !C.inside({ ...base, a: -0.1, b: 0.4, c: 0.4 }));

  // Unsigned Heron areas: an exterior point can receive positive coefficients,
  // then a vertex drag relocates O to that barycentric combination.
  const outside = C.move(C.start(), {
    type: "point", name: "O", point: { x: 405, y: 100 },
  });
  check("dragging O outside uses unsigned Heron areas (applet quirk)",
    outside && outside.atTarget === false &&
    [outside.a, outside.b, outside.c].every((v) => Number.isFinite(v) && v >= 0));
  const afterVertex = C.move(outside, {
    type: "point", name: "A", point: { x: 100, y: 300 },
  });
  check("moving a vertex after that keeps the coefficients and moves O with them",
    afterVertex && nearPoint(afterVertex.O,
      { x: afterVertex.a * afterVertex.A.x + afterVertex.b * afterVertex.B.x +
          afterVertex.c * afterVertex.C.x,
        y: afterVertex.a * afterVertex.A.y + afterVertex.b * afterVertex.B.y +
          afterVertex.c * afterVertex.C.y }));

  // A collapsed triangle has no Heron denominator; the port keeps the last O.
  const collapsed = C.start({ A: { x: 100, y: 100 }, B: { x: 100, y: 100 } });
  check("a collapsed triangle refuses an O drag rather than making NaN",
    C.move(collapsed, { type: "point", name: "O", point: { x: 200, y: 80 } }) === null);

  // Show names keeps the applet's 10-pixel rule near vertices; Reset restores
  // the opening triangle and coefficients but keeps the chosen checkboxes.
  const resetState = C.move(C.move(C.start(), {
    type: "point", name: "A", point: { x: 200, y: 200 },
  }), { type: "option", name: "names", value: false });
  const reset = C.move(resetState, { type: "reset" });
  check("reset restores the original triangle and coefficients, not the checkboxes",
    reset && reset.names === false && reset.a === 0.3 && reset.b === 0.3 &&
    reset.c === 0.4 && nearPoint(reset.A, { x: 90, y: 320 }) &&
    nearPoint(reset.B, { x: 405, y: 320 }) && nearPoint(reset.C, { x: 360, y: 160 }));

  // An illustration is done after one change; moves never win or lose.
  check("the picture has no win or loss, only an explored marker",
    C.result(C.start()) === null && C.result(reset) === "done" &&
    C.result(resetState) === "done");
  check("refused moves do not start a play",
    C.move(base, { type: "point", name: "O", point: { x: NaN, y: 10 } }) === null &&
    C.result(base) === null && base.moves === 0);
}

done("para-in-triangle");
