#!/usr/bin/env node
"use strict";

/*
 * Logic test for orthodiagonal-quadri/orthodiagonal-quadri-core.js.
 *
 *   node porting/check-orthodiagonal-quadri.mjs
 *
 * 1. A second transcription of the applet's own bytecode (Canvas.init,
 *    GeoSDoub.NearestPoint, Intersect, FindCircumcenter, GetCircle, Compute)
 *    is compared with the core on every start size, thousands of random
 *    configurations and a grid that sweeps each of the four handles.
 * 2. Every claim on the cut-the-knot page is checked on every configuration:
 *    the feet lie on a circle, the reflections are the dilation by 2 of those
 *    feet and are concyclic too, the four angle equalities hold, the two
 *    right-angle sums are 90 degrees and the opposite angles add to 180.
 * 3. The applet's edge cases: a foot at a vertex, near-parallel bisectors and
 *    handles dragged past P (where the quadrilateral stops being convex).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("orthodiagonal-quadri/orthodiagonal-quadri-core.js", "OrthodiagonalQuadriCore");
const HALF_PI = Math.PI / 2;
const close = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const pt = (x, y) => ({ x, y });
const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);

/* ---------- a second, independent transcription of the applet's bytecode --- */

/* CTKMoveableDoub.UpdateLocation + MoveablePoint.Fix(1)/Fix(2). */
function appletMove(state, name, q) {
  const out = { ...state, [name]: pt(q.x, q.y) };
  if (name === "A" || name === "C") out[name].y = state.P.y; // Fix(2) = Y_FIXED
  else out[name].x = state.P.x; // Fix(1) = X_FIXED
  return out;
}

/* OrthodiagonalQuadriCanvas.init: Java integer division before i2d. */
function appletStart(w, h) {
  const idiv = (a, b) => Math.trunc(a / b);
  return {
    P: pt(idiv(w, 2), idiv(h, 2)),
    A: pt(idiv(w, 5), idiv(h, 2)),
    B: pt(idiv(w, 2), idiv(7 * h, 8)),
    C: pt(idiv(2 * w, 3), idiv(h, 2)),
    D: pt(idiv(w, 2), idiv(h, 4)),
    showNames: false, showStatement: false, showPremise: false,
    showHint1: false, showHint2: false,
  };
}

/* GeoSDoub.NearestPoint(p,a,b), including the SqDist < 0.1 early return. */
function appletFoot(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const sq = (x, y) => (x.x - y.x) * (x.x - y.x) + (x.y - y.y) * (x.y - y.y);
  if (sq(a, p) < 0.1) return pt(p.x, p.y);
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return pt(a.x + dx * t, a.y + dy * t);
}

/* GeoSDoub.Intersect(a,b,c,d): determinant < 1 gives DoubPoint(NaN,NaN). */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return pt(NaN, NaN);
  return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

/* GeoSDoub.FindCircumcenter: two perpendicular bisectors, then Intersect. */
function appletCircumcenter(a, b, c) {
  const m1 = pt((a.x + b.x) / 2, (a.y + b.y) / 2);
  const m2 = pt((b.x + c.x) / 2, (b.y + c.y) / 2);
  const u1 = pt(m1.x + b.y - a.y, m1.y - (b.x - a.x));
  const u2 = pt(m2.x + c.y - b.y, m2.y - (c.x - b.x));
  return appletIntersect(m1, u1, m2, u2);
}

/* OrthodiagonalQuadriCanvas.GetCircle: centre plus the mean of three radii. */
const sqrt = Math.sqrt;
function appletCircle(a, b, c) {
  const o = appletCircumcenter(a, b, c);
  const d = (p, q) => sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
  return { center: o, radius: (d(o, a) + d(o, b) + d(o, c)) / 3 };
}

/* OrthodiagonalQuadriCanvas.Compute, keeping the applet's field names. */
function appletCompute(state) {
  const X = appletFoot(state.P, state.A, state.B);
  const Y = appletFoot(state.P, state.B, state.C);
  const Z = appletFoot(state.P, state.C, state.D);
  const W = appletFoot(state.P, state.D, state.A);
  return { X, Y, Z, W, Circle: appletCircle(X, Y, Z) };
}

/* A state with the four handles anywhere on their fixed lines. */
function makeState(rand, spread = 500, height = 450) {
  const base = C.start(500, 450);
  const x = () => rand() * spread - spread * 0.1;
  const y = () => rand() * height - height * 0.1;
  return {
    ...base,
    A: pt(x(), base.P.y), C: pt(x(), base.P.y),
    B: pt(base.P.x, y()), D: pt(base.P.x, y()),
  };
}

/* ------------------------------------------------ 1. the start and controls */

equal("init matches the applet at the live page's 500x450 size", C.start(), appletStart(500, 450));
let startOk = true;
for (const w of [200, 333, 400, 499, 500, 501, 640, 999]) {
  for (const h of [180, 251, 399, 449, 450, 451, 701]) {
    if (JSON.stringify(C.start(w, h)) !== JSON.stringify(appletStart(w, h))) startOk = false;
  }
}
check("init matches the bytecode at 56 canvas sizes", startOk);

const s0 = C.start();
check("A and C sit on the horizontal through P", s0.A.y === s0.P.y && s0.C.y === s0.P.y);
check("B and D sit on the vertical through P", s0.B.x === s0.P.x && s0.D.x === s0.P.x);
check("the live applet's integer-division quirks are kept",
  s0.A.x === 100 && s0.B.y === 393 && s0.C.x === 333 && s0.D.y === 112,
  JSON.stringify(s0));
check("all five checkboxes start unchecked", C.FLAGS.every((f) => s0[f] === false));

const movedA = C.withPoint(s0, "A", pt(10, 400));
const movedB = C.withPoint(s0, "B", pt(400, 10));
check("Fix(2) keeps A and C on their line", movedA.A.y === s0.P.y && movedA.A.x === 10);
check("Fix(1) keeps B and D on their line", movedB.B.x === s0.P.x && movedB.B.y === 10);
check("withPoint does not mutate the given position",
  s0.A.x === 100 && s0.B.y === 393 && C.withPoint(s0, "A", pt(10, 400)) !== s0);
check("withFlag changes only its own checkbox",
  C.withFlag(s0, "showHint2", true).showHint2 === true &&
  C.withFlag(s0, "showHint2", true).showNames === false &&
  C.withFlag(s0, "notAFlag", true) === s0);

/* -------------------------------- 2. the helpers against the bytecode ----- */

const rand = rng(20261128);
let footErr = 0, footNear = 0;
for (let i = 0; i < 2000; i++) {
  const p = pt(rand() * 500, rand() * 450);
  const a = pt(rand() * 500, rand() * 450);
  const b = pt(rand() * 500, rand() * 450);
  const mine = C.nearestPoint(p, a, b), theirs = appletFoot(p, a, b);
  footErr = Math.max(footErr, Math.abs(mine.x - theirs.x), Math.abs(mine.y - theirs.y));
  if (i % 100 === 0) {
    const atA = C.nearestPoint(a, a, b), javaAtA = appletFoot(a, a, b);
    if (!close(atA.x, javaAtA.x) || !close(atA.y, javaAtA.y)) footNear++;
  }
}
check("NearestPoint matches GeoSDoub.NearestPoint on 2000 pairs", footErr < 1e-9, `error ${footErr}`);
check("a foot at a vertex returns P unchanged, as in the applet", footNear === 0);

let intErr = 0, nanPairs = 0, nanOk = true;
for (let i = 0; i < 2000; i++) {
  const a = pt(rand() * 400, rand() * 400), b = pt(rand() * 400, rand() * 400);
  const c = pt(rand() * 400, rand() * 400), d = pt(rand() * 400, rand() * 400);
  if (i % 50 === 0) { d.x = c.x + (b.x - a.x) * 0.001; d.y = c.y + (b.y - a.y) * 0.001; } // |det| < 1
  const mine = C.intersect(a, b, c, d), theirs = appletIntersect(a, b, c, d);
  if (Number.isNaN(theirs.x)) {
    nanPairs++;
    if (!Number.isNaN(mine.x) || !Number.isNaN(mine.y)) nanOk = false;
  } else {
    intErr = Math.max(intErr, Math.abs(mine.x - theirs.x), Math.abs(mine.y - theirs.y));
  }
}
check("Intersect matches GeoSDoub.Intersect on 2000 line pairs", intErr < 1e-7, `error ${intErr}`);
check("near-parallel lines give NaN in both transcriptions", nanOk && nanPairs > 20);

let circErr = 0;
for (let i = 0; i < 2000; i++) {
  const a = pt(rand() * 500, rand() * 450), b = pt(rand() * 500, rand() * 450);
  const c = pt(rand() * 500, rand() * 450);
  const mine = C.findCircumcenter(a, b, c), theirs = appletCircumcenter(a, b, c);
  if (finite(theirs)) circErr = Math.max(circErr, Math.abs(mine.x - theirs.x), Math.abs(mine.y - theirs.y));
}
check("FindCircumcenter matches the bytecode on 2000 triples", circErr < 1e-6, `error ${circErr}`);

function compareCircle(a, b, c) {
  const mine = C.circleFrom3(a, b, c), theirs = appletCircle(a, b, c);
  if (!finite(theirs.center)) return Number.isNaN(mine.center.x);
  if (!finite(mine.center)) return false;
  const small = (x, y) => Math.abs(x - y) <= 1e-10 * Math.max(1, Math.abs(x), Math.abs(y));
  return small(mine.center.x, theirs.center.x) && small(mine.center.y, theirs.center.y) &&
    small(mine.radius, theirs.radius);
}
let circlesOk = true;
for (let i = 0; i < 1000; i++) {
  const a = pt(rand() * 500, rand() * 450), b = pt(rand() * 500, rand() * 450);
  const c = pt(rand() * 500, rand() * 450);
  if (!compareCircle(a, b, c)) circlesOk = false;
}
check("GetCircle's averaged radius matches the applet on 1000 triples", circlesOk);

/* --------------------------- 3. Compute and the page's claims, everywhere -- */

let configErr = 0, circleOk = true, configs = 0;
let perpErr = 0, footErr2 = 0, dilationErr = 0, doubledCircleErr = 0;
let defectFeet = 0, defectRefl = 0;
let angleErr = 0, sumErr = 0, oppositeErr = 0, convexConfigs = 0;

/* GeoSDoub.NearestPoint returns P unchanged when a side starts within
 * sqrt(0.1) of P. In that sliver the applet's own circle claim breaks down;
 * those positions are compared with the applet but excluded from the claim
 * totals, and the quirk gets its own check below. */
function tooNearP(state) {
  return ["A", "B", "C", "D"].some((n) => C.dist(state[n], state.P) <= 0.3163);
}

function examine(state) {
  const mine = C.config(state), theirs = appletCompute(state);
  for (const n of ["X", "Y", "Z", "W"]) {
    configErr = Math.max(configErr,
      Math.abs(mine[n].x - theirs[n].x), Math.abs(mine[n].y - theirs[n].y));
  }
  if (!compareCircle(mine.X, mine.Y, mine.Z)) circleOk = false;

  configs++;
  if (tooNearP(state)) return;
  perpErr = Math.max(perpErr, Math.abs(C.diagonalDot(state)));
  const sides = [[state.A, state.B], [state.B, state.C], [state.C, state.D], [state.D, state.A]];
  ["X", "Y", "Z", "W"].forEach((n, i) => {
    const [u, v] = sides[i];
    const direction = pt(v.x - u.x, v.y - u.y);
    const fromP = pt(mine[n].x - state.P.x, mine[n].y - state.P.y);
    const scale = Math.max(1, Math.hypot(direction.x, direction.y) * Math.hypot(fromP.x, fromP.y));
    footErr2 = Math.max(footErr2, Math.abs(C.dot(direction, fromP)) / scale);
  });
  ["A", "B", "C", "D"].forEach((n) => {
    const footPoint = mine[n === "A" ? "X" : n === "B" ? "Y" : n === "C" ? "Z" : "W"];
    const ref = mine.reflections[n];
    dilationErr = Math.max(dilationErr,
      Math.abs(ref.x - (2 * footPoint.x - state.P.x)),
      Math.abs(ref.y - (2 * footPoint.y - state.P.y)));
  });
  if (mine.finite) {
    const rc = mine.reflectionCircle;
    doubledCircleErr = Math.max(doubledCircleErr,
      Math.abs(rc.center.x - (2 * mine.circle.center.x - state.P.x)),
      Math.abs(rc.center.y - (2 * mine.circle.center.y - state.P.y)),
      Math.abs(rc.radius - 2 * mine.circle.radius));
    const scale = Math.max(1, mine.circle.radius);
    defectFeet = Math.max(defectFeet, Math.abs(C.dist(mine.circle.center, mine.W) - mine.circle.radius) / scale);
    defectRefl = Math.max(defectRefl, Math.abs(C.dist(rc.center, mine.reflections.D) - rc.radius) / (2 * scale));
  }

  if (C.convex(state)) {
    convexConfigs++;
    const a = C.angles(state);
    angleErr = Math.max(angleErr,
      Math.abs(a.wap - a.wxp), Math.abs(a.pxy - a.pby),
      Math.abs(a.yzp - a.ycp), Math.abs(a.pzw - a.pdw));
    sumErr = Math.max(sumErr, Math.abs(a.firstTriangle - HALF_PI), Math.abs(a.secondTriangle - HALF_PI));
    oppositeErr = Math.max(oppositeErr, Math.abs(a.opposite - Math.PI));
  }
}

// The whole range of each handle, with the others at their opening positions.
for (const name of ["A", "B", "C", "D"]) {
  for (let t = -40; t <= 540; t += 4) {
    // A vertex exactly at P collapses a side; keep the grid on real Quadrilaterals.
    if (name === "A" || name === "C" ? t === s0.P.x : t === s0.P.y) continue;
    const q = name === "A" || name === "C" ? pt(t, s0.P.y) : pt(s0.P.x, t);
    examine(C.withPoint(s0, name, q));
  }
}
// Random four-handle positions, including ones past P (non-convex).
for (let i = 0; i < 4000; i++) examine(makeState(rand));

check(`Compute's four feet match the applet on ${configs} configurations`, configErr < 1e-9,
  `max coordinate error ${configErr}`);
check("GetCircle matches the applet on every configuration", circleOk);
check("the diagonals are perpendicular at P everywhere", perpErr === 0, `max cross ${perpErr}`);
check("PX, PY, PZ, PW are perpendicular to their sides", footErr2 < 1e-11, `max relative dot ${footErr2}`);
check("the reflections are the dilation by 2 about P", dilationErr === 0, `max error ${dilationErr}`);
check("their circle is the feet circle doubled about P", doubledCircleErr < 1e-6,
  `max error ${doubledCircleErr}`);
check("the four feet lie on one circle (page claim)", defectFeet < 1e-8,
  `max relative defect ${defectFeet}`);
check("the four reflections are concyclic (page's exact claim)", defectRefl < 1e-8,
  `max relative defect ${defectRefl}`);
check(`the four angle equalities hold on all ${convexConfigs} convex configurations`,
  angleErr < 1e-9, `max error ${angleErr}`);
check("each triangle's two angles total 90 degrees", sumErr < 1e-9, `max error ${sumErr}`);
check("opposite angles of XYZW total 180 degrees", oppositeErr < 1e-9, `max error ${oppositeErr}`);
check("the sweep covered both convex and crossed quadrilaterals",
  convexConfigs > 500 && convexConfigs < configs);

// The page's claim is about a convex quadrilateral, but the feet stay cyclic
// even when a handle is dragged through P; the applet has no convexity test.
const crossed = { ...s0, A: pt(400, s0.P.y), B: pt(s0.P.x, 30), C: pt(50, s0.P.y) };
check("the applet allows a crossed quadrilateral", !C.convex(crossed) && C.diagonalDot(crossed) === 0);
check("the circle claim survives a crossed quadrilateral", C.cyclicDefect(crossed) < 1e-8);

// Flags are presentation only: they cannot change the geometry.
let flagsOk = true;
for (const f of C.FLAGS) {
  const s = C.withFlag(s0, f, true);
  if (JSON.stringify(C.config(s)) !== JSON.stringify(C.config(s0))) flagsOk = false;
}
check("the five checkboxes never change the geometry", flagsOk);

// A vertex at P is a harmless degenerate case of NearestPoint.
const atP = C.withPoint(s0, "A", pt(s0.P.x, s0.P.y));
const atPG = C.config(atP);
check("a vertex at P gives the foot P without throwing",
  atPG.X.x === s0.P.x && atPG.X.y === s0.P.y && finite(atPG.X));
const sliver = C.withPoint(s0, "B", pt(s0.P.x, s0.P.y + 0.05));
const sliverG = C.config(sliver);
check("the applet's sqrt(0.1) early return is reproduced",
  sliverG.Y.x === s0.P.x && sliverG.Y.y === s0.P.y &&
  appletFoot(s0.P, sliver.B, sliver.C).y === s0.P.y);
check("in that sliver the circle claim genuinely fails (applet quirk)",
  sliverG.finite && C.cyclicDefect(sliver) > 1e-6);

// B and D coincident makes two feet equal; FindCircumcenter then returns NaN,
// just as in the applet, and the page must not draw a bogus circle.
const flat = { ...s0, B: pt(s0.P.x, 10), D: pt(s0.P.x, 10) };
const flatG = C.config(flat);
check("a collapsed diagonal yields no finite circle, as in the applet",
  Number.isNaN(flatG.circle.center.x) && !flatG.finite);

done("orthodiagonal-quadri");
