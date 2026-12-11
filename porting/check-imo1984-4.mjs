#!/usr/bin/env node
"use strict";

/*
 * Logic test for imo1984-4/imo1984-4-core.js.
 *
 *   node porting/check-imo1984-4.mjs
 *
 * Three parts:
 *  1. the core against a second, literal transcription of the applet's
 *     Compute() over a grid of every combination of six positions per corner,
 *     plus the exact edge cases (NearestPoint's early return, Intersect's
 *     one-pixel parallel cut, the one-pixel tangency guard);
 *  2. the page's claims: the IMO theorem (given CD tangent to (O), AB tangent
 *     to (Q) exactly when AD || BC, for convex quadrilaterals), and the
 *     solution's by-product (X and Y on the radical axis, PXRY a rectangle,
 *     the equal ratios, XY through the circles' intersections) - each in the
 *     tangent case it is stated for, and the counterexample that shows the
 *     by-product is not true of the applet's generic picture;
 *  3. the figure's own moves: drag a corner, drag the shape, the checkboxes,
 *     reset, and the moves that must be refused.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("imo1984-4/imo1984-4-core.js", "Imo19844Core");

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const cross = (a, b) => a.x * b.y - a.y * b.x;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const power = (p, c, r) => (p.x - c.x) ** 2 + (p.y - c.y) ** 2 - r * r;

/** A point from either computation, with null and NaN compared as values. */
function samePoint(a, b) {
  if (a === null || b === null) return a === b;
  if (!a || !b) return false;
  const an = Number.isNaN(a.x), bn = Number.isNaN(b.x);
  if (an || bn) return an === bn && Number.isNaN(a.y) === Number.isNaN(b.y);
  return near(a.x, b.x) && near(a.y, b.y);
}

/* --------------------------------------------------------------------------
 * 1. The applet's own method, written a second time from the bytecode.
 * ------------------------------------------------------------------------ */

/** GeoSDoub.NearestPoint(p,a,b), literally: locals 3, 5, 7 and 9. */
function appletNearestPoint(p, a, b) {
  if (C.sqDist(a, p) < 0.1) return { x: p.x, y: p.y };
  const l3 = b.x - a.x;
  const l5 = b.y - a.y;
  const l7 = l3 * (p.x - a.x) + l5 * (p.y - a.y);
  const l9 = l7 / (l3 * l3 + l5 * l5);
  return { x: a.x + l3 * l9, y: a.y + l5 * l9 };
}

/** GeoSDoub.Intersect(p,q,u,v), literally: locals 4..20. */
function appletIntersect(p, q, u, v) {
  const l4 = p.y - q.y;                       // a1
  const l6 = q.x - p.x;                       // b1
  const l8 = p.x * q.y - p.y * q.x;           // c1
  const l10 = u.y - v.y;                      // a2
  const l12 = v.x - u.x;                      // b2
  const l14 = u.x * v.y - u.y * v.x;          // c2
  const l16 = l6 * l14 - l12 * l8;            // x numerator
  const l18 = l8 * l10 - l14 * l4;            // y numerator
  const l20 = l4 * l12 - l10 * l6;            // determinant
  if (Math.abs(l20) < 1) return { x: NaN, y: NaN };
  return { x: l16 / l20, y: l18 / l20 };
}

/** IMO1984_4Canvas.Compute(), field by field. */
function appletCompute(A, B, Cc, D) {
  const O = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const Q = { x: (Cc.x + D.x) / 2, y: (Cc.y + D.y) / 2 };
  const abRadius = Math.hypot(A.x - B.x, A.y - B.y) / 2;
  const cdRadius = Math.hypot(Cc.x - D.x, Cc.y - D.y) / 2;
  const rawR = appletNearestPoint(O, Cc, D);
  const rawP = appletNearestPoint(Q, A, B);
  let R = rawR;
  let P = rawP;
  let X = null, Y = null;
  if (Math.abs(abRadius - Math.hypot(O.x - R.x, O.y - R.y)) < 1) {
    R = null; Y = null; X = null;
  }
  if (Math.abs(cdRadius - Math.hypot(Q.x - P.x, Q.y - P.y)) < 1) {
    P = null; Y = null; X = null;
  }
  const finished = P !== null && R !== null;
  if (finished) {
    X = appletIntersect(P, Cc, R, B);
    Y = appletIntersect(P, D, R, A);
  }
  return { O, Q, abRadius, cdRadius, rawR, rawP, R, P, X, Y, finished };
}

/* Every combination of six positions per corner: 6^4 = 1296 figures, with
 * extremes, the applet's own start, duplicates and nearly-collinear points. */
const SPOTS = [
  { x: 125, y: 112.5 }, { x: 250, y: 112.5 },
  { x: 250, y: 150 }, { x: 100, y: 225 },
  { x: 30, y: 40 }, { x: 470, y: 410 },
];
const mismatches = new Map();
let gridCount = 0;
for (const A of SPOTS) for (const B of SPOTS) for (const Cc of SPOTS) for (const D of SPOTS) {
  gridCount++;
  const state = C.start({ A, B, C: Cc, D });
  const mine = C.geometry(state);
  const theirs = appletCompute(A, B, Cc, D);
  const fields = {
    O: [mine.O, theirs.O], Q: [mine.Q, theirs.Q],
    abRadius: [mine.abRadius, theirs.abRadius],
    cdRadius: [mine.cdRadius, theirs.cdRadius],
    rawR: [mine.rawR, theirs.rawR],
    rawP: [mine.rawP, theirs.rawP],
    R: [mine.R, theirs.R], P: [mine.P, theirs.P],
    X: [mine.X, theirs.X], Y: [mine.Y, theirs.Y],
    finished: [mine.finished, theirs.finished],
  };
  for (const [name, [a, b]] of Object.entries(fields)) {
    const same = name === "O" || name === "Q" || name === "abRadius" || name === "cdRadius"
      ? (typeof a === "number" ? near(a, b) : samePoint(a, b))
      : (typeof a === "boolean" ? a === b : samePoint(a, b));
    if (!same && !mismatches.has(name)) mismatches.set(name, { A, B, C: Cc, D, mine: a, theirs: b });
  }
}
for (const name of ["O", "Q", "abRadius", "cdRadius", "rawR", "rawP", "R", "P", "X", "Y", "finished"]) {
  const bad = mismatches.get(name);
  check(`${name} matches the bytecode transcription in all ${gridCount} grid figures`, !bad,
    bad ? `first at ${JSON.stringify(bad)}` : "");
}

/* The guard is exactly |radius - distance| < 1: slide D and watch it flip. */
{
  let below = 0, above = 0, wrong = 0, first = null;
  for (let i = 0; i <= 400; i++) {
    const D = { x: 60 + i * 0.8, y: 300 - i * 0.5 };
    const state = C.start({ D });
    const g = C.geometry(state);
    const guardCD = Math.abs(g.abRadius - g.dOR) < 1;
    const guardAB = Math.abs(g.cdRadius - g.dQP) < 1;
    if (guardCD) below++; else above++;
    if ((g.R === null) !== guardCD || (g.P === null) !== guardAB) {
      wrong++;
      if (!first) first = { i, R: g.R, P: g.P, guardCD, guardAB };
    }
  }
  check("P and R are hidden exactly when their foot is within one pixel of the circle",
    wrong === 0 && below > 0 && above > 0, JSON.stringify({ wrong, below, above, first }));

  // The boundary is strict: one pixel away is kept, half a pixel is hidden.
  const atOne = C.geometry(C.start({ A: { x: 50, y: 50 }, B: { x: 250, y: 50 }, C: { x: 50, y: 151 }, D: { x: 250, y: 151 } }));
  const atHalf = C.geometry(C.start({ A: { x: 50, y: 50 }, B: { x: 250, y: 50 }, C: { x: 50, y: 150.5 }, D: { x: 250, y: 150.5 } }));
  check("exactly one pixel from the circle is kept, half a pixel is hidden",
    Math.abs(atOne.abRadius - atOne.dOR) === 1 && atOne.R !== null && atOne.finished
    && Math.abs(atHalf.abRadius - atHalf.dOR) === 0.5 && atHalf.R === null && !atHalf.finished,
    JSON.stringify({ one: atOne.dOR, half: atHalf.dOR }));
}

/* NearestPoint's early return: when the point is within sqrt(0.1) of a, it
 * returns the point itself instead of the projection. */
{
  const O = { x: 187.5, y: 112.5 };
  const close = C.geometry(C.start({ C: { x: O.x + 0.2, y: O.y + 0.1 }, D: { x: 100, y: 225 } }));
  const far = C.geometry(C.start({ C: { x: O.x + 0.5, y: O.y }, D: { x: 100, y: 225 } }));
  check("NearestPoint returns the point itself within sqrt(0.1) of the line's first point",
    close.rawR.x === O.x && close.rawR.y === O.y, JSON.stringify(close.rawR));
  check("NearestPoint projects once the point is farther than sqrt(0.1)",
    !(far.rawR.x === O.x && far.rawR.y === O.y), JSON.stringify(far.rawR));
}

/* Intersect's one-pixel parallel cut: |det| = 0.5 gives NaN, |det| = 2 a point. */
{
  const nan = C.intersect({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 1.5 });
  const hit = C.intersect({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 3 });
  check("Intersect is NaN when |determinant| < 1", Number.isNaN(nan.x) && Number.isNaN(nan.y));
  check("Intersect finds the crossing when |determinant| >= 1",
    near(hit.x, -0.5) && near(hit.y, 0), JSON.stringify(hit));
}

/* --------------------------------------------------------------------------
 * 2. The page's claims.
 * ------------------------------------------------------------------------ */

const unit = (t) => ({ x: Math.cos(t), y: Math.sin(t) });
const isConvex = (A, B, Cc, D) => {
  const e = (p, q) => sub(q, p);
  const c1 = cross(e(A, B), e(B, Cc)), c2 = cross(e(B, Cc), e(Cc, D));
  const c3 = cross(e(Cc, D), e(D, A)), c4 = cross(e(D, A), e(A, B));
  return (c1 > 0 && c2 > 0 && c3 > 0 && c4 > 0) || (c1 < 0 && c2 < 0 && c3 < 0 && c4 < 0);
};
const parallel = (A, D, B, Cc) => {
  const c = cross(sub(D, A), sub(Cc, B));
  return Math.abs(c) <= 1e-9 * (1 + C.dist(A, D) * C.dist(B, Cc));
};

/* A family of quadrilaterals with CD exactly tangent to (O): O at (250,225),
 * AB a diameter of (O), R the tangency point on (O), CD the tangent there.
 * For one member in `solved` C and D are also chosen so AB is tangent to (Q);
 * the others are arbitrary chords of the tangent line. */
function tangentFamily(seed, solved) {
  const rand = rng(seed);
  const O = { x: 250, y: 225 };
  const a = 40 + rand() * 160;
  const u = unit(rand() * 2 * Math.PI);          // AB direction
  const A = { x: O.x + a * u.x, y: O.y + a * u.y };
  const B = { x: O.x - a * u.x, y: O.y - a * u.y };
  const w = unit(rand() * 2 * Math.PI);          // O -> R
  const R = { x: O.x + a * w.x, y: O.y + a * w.y };
  const v = { x: -w.y, y: w.x };                 // along CD
  const m = (rand() - 0.5) * 200;                // midpoint of CD on the line
  let s = (rand() - 0.5) * 300, t = (rand() - 0.5) * 300;
  if (solved) {
    // Choose the half-length so that dist(Q, AB) = CD/2 exactly.
    const Q0 = { x: R.x + m * v.x, y: R.y + m * v.y };
    const h = Math.abs(cross(sub(Q0, O), u));
    s = m - h; t = m + h;
  }
  return {
    A, B, C: { x: R.x + s * v.x, y: R.y + s * v.y },
    D: { x: R.x + t * v.x, y: R.y + t * v.y },
    O, Q: { x: (R.x + s * v.x + R.x + t * v.x) / 2, y: (R.y + s * v.y + R.y + t * v.y) / 2 },
    R, u,
  };
}

/* The IMO statement: CD tangent to (O) => (AB tangent to (Q) <=> AD || BC).
 * Both truth values are compared, and the tangency-true branch is exercised
 * by the solved family.  Convex quadrilaterals only: the problem says convex. */
{
  let agree = 0, disagree = 0, solvedTrue = 0, bothFalse = 0;
  for (let i = 0; i < 600; i++) {
    const f = tangentFamily(1000 + i, i % 2 === 0);
    if (!isConvex(f.A, f.B, f.C, f.D)) continue;
    const cdRadius = C.dist(f.C, f.D) / 2;
    const Q = { x: (f.C.x + f.D.x) / 2, y: (f.C.y + f.D.y) / 2 };
    const P = C.nearestPoint(Q, f.A, f.B);
    const tangent = Math.abs(C.dist(Q, P) - cdRadius) < 1e-9;
    const par = parallel(f.A, f.D, f.B, f.C);
    if (tangent === par) agree++; else disagree++;
    if (tangent) solvedTrue++;
    if (!tangent) bothFalse++;
  }
  check("given CD tangent to (O), AB tangent to (Q) exactly when AD || BC (convex figures)",
    disagree === 0 && agree > 100 && solvedTrue > 20 && bothFalse > 20,
    JSON.stringify({ agree, disagree, solvedTrue, bothFalse }));
}

/* The solution's by-product, in the tangent case it is stated for:
 * X and Y on the radical axis, PXRY a rectangle, the equal ratios, and XY
 * through the two circle intersections. */
{
  let cases = 0, radicalBad = 0, rectBad = 0, ratioBad = 0, chordBad = 0, chordCases = 0;
  let angleBad = 0;
  let guardShown = 0, guardCases = 0;
  const angle = (v, p, q) => {
    const a = sub(p, v), b = sub(q, v);
    const na = Math.hypot(a.x, a.y), nb = Math.hypot(b.x, b.y);
    if (!na || !nb) return NaN;
    return Math.acos(Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / (na * nb))));
  };
  for (let i = 0; i < 800; i++) {
    const f = tangentFamily(5000 + i, true);
    if (!isConvex(f.A, f.B, f.C, f.D)) continue;
    const a = C.dist(f.A, f.B) / 2;
    const b = C.dist(f.C, f.D) / 2;
    const O = { x: (f.A.x + f.B.x) / 2, y: (f.A.y + f.B.y) / 2 };
    const Q = { x: (f.C.x + f.D.x) / 2, y: (f.C.y + f.D.y) / 2 };
    if (Math.abs(C.dist(Q, C.nearestPoint(Q, f.A, f.B)) - b) > 1e-9) continue;
    if (Math.abs(C.dist(O, C.nearestPoint(O, f.C, f.D)) - a) > 1e-9) continue;
    const P = C.nearestPoint(Q, f.A, f.B);
    const R = C.nearestPoint(O, f.C, f.D);
    const X = C.intersect(P, f.C, R, f.B);
    const Y = C.intersect(P, f.D, R, f.A);
    if (!C.finite(X) || !C.finite(Y)) continue;
    cases++;
    if (Math.abs(power(X, O, a) - power(X, Q, b)) > 1e-5
      || Math.abs(power(Y, O, a) - power(Y, Q, b)) > 1e-5) radicalBad++;
    const PY = C.dist(P, Y), RX = C.dist(R, X), PX = C.dist(P, X), RY = C.dist(R, Y);
    if (!near(PY, RX, 1e-7) || !near(PX, RY, 1e-7)) rectBad++;
    const r1 = C.dist(f.A, Y) / C.dist(f.D, Y), r2 = PY / RY, r3 = RX / PX, r4 = C.dist(f.C, X) / C.dist(f.B, X);
    if (!near(r1, r2, 1e-6) || !near(r2, r3, 1e-6) || !near(r3, r4, 1e-6)) ratioBad++;
    // The rectangle's four angles: at P and R by Thales, at X and Y by the angle chase.
    const right = (v, p, q) => near(angle(v, p, q), Math.PI / 2, 1e-6);
    if (!right(P, X, Y) || !right(X, P, R) || !right(R, X, Y) || !right(Y, P, R)) angleBad++;
    // XY through the circle intersections, when the circles meet.
    const d = C.dist(O, Q);
    if (d > 0 && d <= a + b && d >= Math.abs(a - b)) {
      chordCases++;
      const aa = (a * a - b * b + d * d) / (2 * d);
      const hh = Math.sqrt(Math.max(0, a * a - aa * aa));
      const base = { x: O.x + (Q.x - O.x) * aa / d, y: O.y + (Q.y - O.y) * aa / d };
      const i1 = { x: base.x - (Q.y - O.y) * hh / d, y: base.y + (Q.x - O.x) * hh / d };
      const i2 = { x: base.x + (Q.y - O.y) * hh / d, y: base.y - (Q.x - O.x) * hh / d };
      const onLine = (p) => Math.abs(cross(sub(Y, X), sub(p, X))) < 1e-5 * (1 + C.dist(X, Y));
      if (!onLine(i1) || !onLine(i2)) chordBad++;
    }
    // The applet's guard hides exactly this tangent case.
    const inView = [f.A, f.B, f.C, f.D].every((p) =>
      p.x >= C.MARGIN && p.x <= C.VIEW.width - C.MARGIN
      && p.y >= C.MARGIN && p.y <= C.VIEW.height - C.MARGIN);
    if (inView) {
      guardCases++;
      if (C.geometry(C.start(f)).finished) guardShown++;
    }
  }
  check("in the tangent case X and Y lie on the radical axis", cases > 50 && radicalBad === 0,
    JSON.stringify({ cases, radicalBad }));
  check("in the tangent case PXRY is a rectangle", cases > 50 && rectBad === 0,
    JSON.stringify({ cases, rectBad }));
  check("in the tangent case AY/DY = PY/RY = RX/PX = CX/BX", cases > 50 && ratioBad === 0,
    JSON.stringify({ cases, ratioBad }));
  check("in the tangent case PXRY has four right angles", cases > 50 && angleBad === 0,
    JSON.stringify({ cases, angleBad }));
  check("in the tangent case XY passes through both circle intersections",
    chordCases > 50 && chordBad === 0, JSON.stringify({ chordCases, chordBad }));
  check("the applet's one-pixel guard hides the tangent case, so it never draws XY there",
    guardCases > 50 && guardShown === 0, JSON.stringify({ guardCases, guardShown }));
}

/* The by-product is not a property of the applet's generic picture: at the
 * applet's own start X and Y are far from the radical axis. */
{
  const state = C.start({});
  const g = C.geometry(state);
  const gapX = Math.abs(power(g.X, g.O, g.abRadius) - power(g.X, g.Q, g.cdRadius));
  const gapY = Math.abs(power(g.Y, g.O, g.abRadius) - power(g.Y, g.Q, g.cdRadius));
  check("at the applet's start, XY is not the radical axis (the by-product needs tangency)",
    g.finished && gapX > 0.5 && gapY > 0.5, JSON.stringify({ gapX, gapY }));
}

/* Convexity is part of the statement: a non-convex figure can have both
 * tangencies without AD || BC. */
{
  let found = null;
  for (let i = 0; i < 400 && !found; i++) {
    const f = tangentFamily(9000 + i, true);
    if (isConvex(f.A, f.B, f.C, f.D)) continue;
    const cdRadius = C.dist(f.C, f.D) / 2;
    const Q = { x: (f.C.x + f.D.x) / 2, y: (f.C.y + f.D.y) / 2 };
    const P = C.nearestPoint(Q, f.A, f.B);
    if (Math.abs(C.dist(Q, P) - cdRadius) > 1e-9) continue;
    if (parallel(f.A, f.D, f.B, f.C)) continue;
    found = f;
  }
  check("the theorem needs a convex quadrilateral: a crossed one breaks AD || BC", !!found);
}

/* --------------------------------------------------------------------------
 * 3. The figure's moves.
 * ------------------------------------------------------------------------ */

{
  const s = C.start({});
  check("the start is the applet's figure, with both checkboxes off",
    s.options.names === false && s.options.hint === false && !s.explored
    && s.A.x === 125 && s.B.x === 250 && s.C.y === 150 && s.D.x === 100);
  const g = C.geometry(s);
  check("A and B lie on the circle on AB, C and D on the circle on CD",
    near(C.dist(g.O, s.A), g.abRadius) && near(C.dist(g.O, s.B), g.abRadius)
    && near(C.dist(g.Q, s.C), g.cdRadius) && near(C.dist(g.Q, s.D), g.cdRadius));
  check("the applet's start is a finished figure (its guard misses by 1.008 pixels)",
    g.finished && Math.abs(g.abRadius - g.dOR) > 1);
  check("nothing to win: result is null before exploring, done after",
    C.result(s) === null && C.result(C.move(s, { type: "option", name: "names", value: true })) === "done");
}

{
  const s = C.start({});
  const moved = C.move(s, { type: "point", name: "A", point: { x: -50, y: 999 } });
  check("a corner drag is clamped to the drawing and marks the figure explored",
    moved.A.x === C.MARGIN && moved.A.y === C.VIEW.height - C.MARGIN
    && moved.B.x === s.B.x && moved.explored);
  const shifted = C.move(s, { type: "shape", delta: { x: 100, y: 100 } });
  const allShift = ["A", "B", "C", "D"].every((n) =>
    shifted[n].x === s[n].x + 100 && shifted[n].y === s[n].y + 100);
  const clamped = C.move(s, { type: "shape", delta: { x: 1000, y: 1000 } });
  check("dragging the shape moves all four corners together, clamped to the drawing",
    allShift
    && Math.max(clamped.A.x, clamped.B.x, clamped.C.x, clamped.D.x) === C.VIEW.width - C.MARGIN
    && Math.max(clamped.A.y, clamped.B.y, clamped.C.y, clamped.D.y) === C.VIEW.height - C.MARGIN
    && clamped.B.x - clamped.A.x === s.B.x - s.A.x && clamped.C.y - clamped.B.y === s.C.y - s.B.y);
  const opted = C.move(s, { type: "option", name: "hint", value: true });
  check("the hint checkbox flips and survives a reset",
    opted.options.hint === true && C.reset(opted).options.hint === true);
  check("refused moves return null",
    C.move(s, { type: "point", name: "Z", point: { x: 10, y: 10 } }) === null
    && C.move(s, { type: "option", name: "nope", value: true }) === null
    && C.move(s, { type: "junk" }) === null
    && C.move(s, { type: "point", name: "A", point: { x: NaN, y: 10 } }) === null);
  check("legalMoves offers every corner, both checkboxes and reset",
    C.legalMoves(s).length === 7);
}

done("imo1984-4");
