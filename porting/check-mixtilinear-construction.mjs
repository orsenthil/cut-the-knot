#!/usr/bin/env node
"use strict";

/*
 * Logic test for mixtilinear-construction/mixtilinear-construction-core.js.
 *
 *   node porting/check-mixtilinear-construction.mjs
 *
 * Checked: the applet's 500x400 start triangle and its three draggable
 * handles; a second, literal transcription of MixtilinearConstructionCanvas
 * .Compute / GetIncircle / GetCircumcircle / PerpAt / CommonPoint and of
 * GeoSDoub's angle bisectors, perpendicular bisectors, intersections and
 * projections over 260 generated triangles plus degenerate ones; and every
 * claim on the applet's page and its linked explanation page over the same
 * configurations. The page claims r = r_A cos²(alpha/2) and the construction
 * through I, D and E; the explanation claims AD = AE = bc/p and DE
 * perpendicular to AI through I (stated there for vertex B). All are tested.
 *
 * The numbers pinned in section 4 were printed by the original Java classes
 * from classes.zip (GeoSDoub, DoubCircle, MixtilinearConstructionCanvas)
 * for the applet's own starting triangle.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("mixtilinear-construction/mixtilinear-construction-core.js", "MixtilinearConstructionCore");

const { add, sub, dot, cross, dist, mid, foot, distToLine, intersection } = C;
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePt = (p, q, tol) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const onLine = (p, a, b, tol) => distToLine(p, a, b) <= tol;
const perp = (p, q, r, s, tol) => Math.abs(dot(sub(q, p), sub(s, r))) <= tol;

/** One assertion per property, reporting the first bad configuration. */
function allAt(label, cases, fn, note = "") {
  let bad = null;
  for (const args of cases) {
    if (!fn(args) && !bad) bad = args;
  }
  check(label + (bad ? ` (first failure ${JSON.stringify(bad).slice(0, 300)})` : ""), !bad, note);
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("start: A is at width/3 and one twentieth of the height", s.A, { x: 500 / 3, y: 20 });
  equal("start: B is width/4 and 1.2 units above the bottom", s.B, { x: 125, y: 352 });
  equal("start: C is 4/5 across and two units above the bottom", s.C, { x: 400, y: 320 });
  equal("start: names are on, both hints off", [s.showNames, s.hint1, s.hint2], [true, false, false]);

  const w = C.start({ width: 400, height: 300 });
  equal("start: a 400x300 canvas uses unit 30", [w.A.x, w.B.y, w.C.x], [400 / 3, 264, 320]);
  const explicit = C.start({ points: { A: { x: 1, y: 2 }, B: { x: 3, y: 4 }, C: { x: 5, y: 6 } } });
  equal("start: an explicit triangle is copied", explicit.C, { x: 5, y: 6 });

  equal("move: an unknown handle is refused", C.move(s, { point: "D", x: 1, y: 2 }), null);
  equal("move: a non-finite coordinate is refused", C.move(s, { point: "A", x: NaN, y: 2 }), null);
  const moved = C.move(s, { point: "B", x: 10, y: 20 });
  equal("move: B follows the pointer", moved.B, { x: 10, y: 20 });
  equal("move: other corners are untouched", moved.A, s.A);
  check("move: it returns a new state", s.B.x === 125 && moved !== s);

  const pos = C.position({ ...s, hint1: true });
  pos.A.x = 999;
  check("position: plain data is a copy", s.A.x === 500 / 3 && pos.hint1 === true);
  check("the illustration has no win, loss or ending", C.result(s) === null && C.result(moved) === null);
}

/* ------------------------------------------- 2. a second transcription,
 * written straight from the applet's bytecode with different helpers */

const sq = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const len = (p) => Math.hypot(p.x, p.y);

/** GeoSDoub.ComputeAngle(P,Q,R): the angle at P. */
function aAngle(P, Q, R) {
  const cos = (sq(P, Q) + sq(P, R) - sq(Q, R)) / (2 * Math.sqrt(sq(P, Q) * sq(P, R)));
  return Math.acos(Math.max(-1, Math.min(1, cos)));
}
function aOrientation(P, Q, R) {
  const s = R.x * (P.y - Q.y) + R.y * (Q.x - P.x) + P.x * Q.y - Q.x * P.y;
  return s > 0 ? 1 : -1;
}
function aRotate(P, Q, theta, sign) {
  const cs = Math.cos(theta), sn = Math.sin(theta);
  return {
    x: P.x + cs * (Q.x - P.x) - sign * sn * (Q.y - P.y),
    y: P.y + sign * sn * (Q.x - P.x) + cs * (Q.y - P.y),
  };
}
/** GeoSDoub.Intersect(P,Q,R,S), via the parametric form of the same lines. */
function aIntersect(P, Q, R, S) {
  const u = sub(Q, P), v = sub(S, R);
  const den = u.x * v.y - u.y * v.x;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  const t = cross(sub(R, P), v) / den;
  return add(P, { x: u.x * t, y: u.y * t });
}
function aIncenter(A, B, Cc) {
  const sign = aOrientation(A, B, Cc);
  return aIntersect(
    A, aRotate(A, B, aAngle(A, B, Cc) / 2, sign),
    B, aRotate(B, Cc, aAngle(B, Cc, A) / 2, sign),
  );
}
function aCircumcenter(A, B, Cc) {
  const mAB = mid(A, B), mBC = mid(B, Cc);
  const nAB = { x: mAB.x + B.y - A.y, y: mAB.y - (B.x - A.x) };
  const nBC = { x: mBC.x + Cc.y - B.y, y: mBC.y - (Cc.x - B.x) };
  return aIntersect(mAB, nAB, mBC, nBC);
}
/** GeoSDoub.Dist(P,A,B) with the applet's 0.1-squared-distance short cut. */
function aDistLine(P, A, B) {
  if (sq(P, A) < 0.1) return 0;
  const dx = B.x - A.x, dy = B.y - A.y;
  const t = (dx * (P.x - A.x) + dy * (P.y - A.y)) / (dx * dx + dy * dy);
  return Math.hypot(A.x + dx * t - P.x, A.y + dy * t - P.y);
}
/** GeoSDoub.NearestPoint(P,A,B) with the same short cut. */
function aNearest(P, A, B) {
  if (sq(P, A) < 0.1) return { ...P };
  const dx = B.x - A.x, dy = B.y - A.y;
  const t = (dx * (P.x - A.x) + dy * (P.y - A.y)) / (dx * dx + dy * dy);
  return { x: A.x + dx * t, y: A.y + dy * t };
}
/** MixtilinearConstructionCanvas.PerpAt(P,Q). */
function aPerp(P, Q) {
  return { x: P.x - 10 * (Q.y - P.y), y: P.y + 10 * (Q.x - P.x) };
}
/** MixtilinearConstructionCanvas.CommonPoint(Circle,CircleA). */
function aCommon(O, R, K, rA) {
  const dx = K.x - O.x, dy = K.y - O.y;
  const factor = Math.sqrt(dx * dx + dy * dy) / rA;
  return { x: K.x + dx / factor, y: K.y + dy / factor };
}
/** The applet's Compute(), statement by statement. */
function aCompute(state) {
  const { A, B, C: Cc } = state;
  const O = aCircumcenter(A, B, Cc);
  const R = (dist(O, A) + dist(O, B) + dist(O, Cc)) / 3;
  const I = aIncenter(A, B, Cc);
  const r = (aDistLine(I, A, B) + aDistLine(I, B, Cc) + aDistLine(I, Cc, A)) / 3;
  const t = aPerp(I, A);
  const D = aIntersect(I, t, A, B);
  const E = aIntersect(I, t, A, Cc);
  const tD = aPerp(D, A), tE = aPerp(E, A);
  const K = aIntersect(D, tD, E, tE);
  const rA = dist(K, D);
  const F = aNearest(I, A, B), G = aNearest(I, A, Cc);
  const Ap = aCommon(O, R, K, rA);
  const M = aNearest(O, A, Cc), X = aNearest(O, K, E);
  return { O, R, I, r, D, E, K, rA, F, G, Ap, M, X };
}

/* ------------------------------------- 3. every claim, over many triangles */

const random = rng(20261128);
const configs = [C.start({})];
let tries = 0;
while (configs.length < 261 && tries++ < 6000) {
  const mirror = random() < 0.3;
  const A = { x: 40 + random() * 420, y: 20 + random() * 170 };
  const B = { x: 10 + random() * 180, y: 140 + random() * 220 };
  const Cc = { x: 260 + random() * 230, y: 150 + random() * 220 };
  if (mirror) {
    A.x = 500 - A.x; B.x = 500 - B.x; Cc.x = 500 - Cc.x;
  }
  const s = { A, B, C: Cc, showNames: true, hint1: false, hint2: false };
  const f = C.figure(s);
  if (!f.valid || f.rA > 3000 || f.circumcircle.radius > 6000) continue;
  // Skip shapes so thin that the applet's determinant cutoff (< 1) bites.
  if (!Number.isFinite(f.K.x) || !Number.isFinite(f.D.x) || !Number.isFinite(f.E.x)) continue;
  configs.push(s);
}
check("the generator found 261 non-degenerate configurations", configs.length === 261);
const figures = configs.map((s) => C.figure(s));
const tol = (v) => 1e-7 * Math.max(1, Math.abs(v));

allAt("every generated figure is finite", figures.map((f) => [f]),
  ([f]) => f.valid && [f.I, f.O, f.D, f.E, f.K, f.Ap, f.M, f.X].every((p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y)));
allAt("the constructed circle touches the circumcircle internally", figures.map((f) => [f]),
  ([f]) => close(dist(f.O, f.K), f.circumcircle.radius - f.rA, 1e-6 * Math.max(1, f.rA)));
allAt("Ap lies on the circumcircle and on the mixtilinear circle", figures.map((f) => [f]),
  ([f]) => close(dist(f.Ap, f.O), f.circumcircle.radius, 1e-6 * f.circumcircle.radius) &&
    close(dist(f.Ap, f.K), f.rA, 1e-6 * f.rA));
allAt("the incircle touches all three sides", figures.map((f, i) => [f, configs[i]]),
  ([f, s]) => close(distToLine(f.I, s.A, s.B), f.r, 1e-8 * f.r) &&
    close(distToLine(f.I, s.B, s.C), f.r, 1e-8 * f.r) &&
    close(distToLine(f.I, s.C, s.A), f.r, 1e-8 * f.r));
allAt("the circumcircle is equidistant from all three corners", figures.map((f, i) => [f, configs[i]]),
  ([f, s]) => close(dist(f.O, s.A), f.circumcircle.radius, 1e-8 * f.circumcircle.radius) &&
    close(dist(f.O, s.B), f.circumcircle.radius, 1e-8 * f.circumcircle.radius) &&
    close(dist(f.O, s.C), f.circumcircle.radius, 1e-8 * f.circumcircle.radius));

// The explicit claim on the applet's own page: r = r_A cos^2(alpha/2).
allAt("page claim: r = r_A cos²(alpha/2) for every triangle", figures.map((f) => [f]),
  ([f]) => close(f.r, f.rA * f.cos2, 1e-8 * f.rA), "applet page formula");
// The linked explanation page states BE=BF=ac/p for vertex B. For our
// A-vertex circle the same statement is AD=AE=bc/p.
allAt("linked page claim: AD = AE = bc/p", figures.map((f) => [f]),
  ([f]) => close(f.touchAB, f.expectedTouch, 1e-7 * f.expectedTouch) &&
    close(f.touchAC, f.expectedTouch, 1e-7 * f.expectedTouch), "b*c/p");
// Its other claim is EF perpendicular to BI with I on EF: here D,E and AI.
allAt("linked page claim: I lies on DE and DE is perpendicular to AI", figures.map((f) => [f]),
  ([f]) => onLine(f.I, f.D, f.E, 1e-6) && perp(f.D, f.E, f.A, f.I, 1e-6 * dist(f.A, f.I)));
allAt("the construction: K is on the angle bisector AI", figures.map((f) => [f]),
  ([f]) => onLine(f.K, f.A, f.I, 1e-6 * Math.max(1, dist(f.A, f.K))));
allAt("the construction: KD perpendicular AB and KE perpendicular AC", figures.map((f) => [f]),
  ([f]) => perp(f.D, f.K, f.A, f.B, 1e-6 * dist(f.A, f.B)) &&
    perp(f.E, f.K, f.A, f.C, 1e-6 * dist(f.A, f.C)));
allAt("the same-line-quirk check: M is the midpoint of AC", figures.map((f) => [f]),
  ([f]) => closePt(f.M, mid(f.A, f.C), 1e-7 * dist(f.A, f.C)));
allAt("hint 2: X is the foot of O on KE", figures.map((f) => [f]),
  ([f]) => onLine(f.X, f.K, f.E, 1e-6) && perp(f.X, f.O, f.K, f.E, 1e-6 * dist(f.K, f.E)));
allAt("hint 1: F and G are the incircle's feet on AB and AC", figures.map((f, i) => [f, configs[i]]),
  ([f, s]) => closePt(f.F, foot(f.I, s.A, s.B), 1e-7) && closePt(f.G, foot(f.I, s.A, s.C), 1e-7));
allAt("PerpAt really makes the segment from I normal to AI", figures.map((f) => [f]),
  ([f]) => perp(f.I, f.throughI, f.A, f.I, 1e-6));

/* ------------------------------------------- 4. against the Java applet */

const literals = configs.map((s) => aCompute(s));
allAt("transcription: incircle centre and radius agree", figures.map((f, i) => [f, literals[i]]),
  ([f, a]) => closePt(f.I, a.I, 1e-7) && close(f.r, a.r, 1e-7 * Math.max(1, a.r)));
allAt("transcription: circumcircle centre and radius agree", figures.map((f, i) => [f, literals[i]]),
  ([f, a]) => closePt(f.O, a.O, 1e-7) && close(f.circumcircle.radius, a.R, 1e-7 * a.R));
allAt("transcription: D and E agree", figures.map((f, i) => [f, literals[i]]),
  ([f, a]) => closePt(f.D, a.D, 1e-6) && closePt(f.E, a.E, 1e-6));
allAt("transcription: mixtilinear centre and radius agree", figures.map((f, i) => [f, literals[i]]),
  ([f, a]) => closePt(f.K, a.K, 1e-6) && close(f.rA, a.rA, 1e-6 * a.rA));
allAt("transcription: F, G, Ap, M and X agree", figures.map((f, i) => [f, literals[i]]),
  ([f, a]) => closePt(f.F, a.F, 1e-6) && closePt(f.G, a.G, 1e-6) && closePt(f.Ap, a.Ap, 1e-6) &&
    closePt(f.M, a.M, 1e-6) && closePt(f.X, a.X, 1e-6));

// Values printed by GeoSDoub / the applet's Compute() for the 500x400 start.
{
  const f = figures[0], a = literals[0];
  check("pinned Java: incenter", closePt(f.I, { x: 229.437654898530, y: 248.498761967029 }, 1e-9));
  check("pinned Java: circumcenter", closePt(f.O, { x: 246.515808324071, y: 198.635852784982 }, 1e-9));
  check("pinned Java: D and E", closePt(f.D, { x: 134.724205271013, y: 274.517532400568 }, 1e-9) &&
    closePt(f.E, { x: 324.151104526047, y: 222.479991533490 }, 1e-9));
  check("pinned Java: K and r_A", closePt(f.K, { x: 240.222516407682, y: 287.757782292219 }, 1e-9) &&
    close(f.rA, 106.325904039809, 1e-9));
  check("pinned Java: Ap and X", closePt(f.Ap, { x: 232.733025643318, y: 393.819582191962 }, 1e-8) &&
    closePt(f.X, { x: 287.333579516785, y: 251.115844318472 }, 1e-8));
  check("pinned Java: r, R and alpha", close(f.r, 90.736251361713, 1e-9) &&
    close(f.circumcircle.radius, 195.669755771407, 1e-9) &&
    close(f.alpha, 0.785892417651, 1e-9));
  check("pinned Java: the second transcription also matches", closePt(a.K, f.K, 1e-8) && close(a.r, f.r, 1e-9));
}

/* --------------------------------------------------------- 5. edge cases */

{
  const flat = C.start({ points: {
    A: { x: 100, y: 100 }, B: { x: 200, y: 100 }, C: { x: 300, y: 100 },
  } });
  const f = C.figure(flat);
  check("a collinear triangle is reported invalid, not crashing", f.valid === false);
  check("a collinear triangle has no win or loss", C.result(flat) === null);

  const tiny = C.start({ points: {
    A: { x: 100, y: 100 }, B: { x: 100, y: 100 }, C: { x: 200, y: 140 },
  } });
  const g = C.figure(tiny);
  check("a repeated corner is reported invalid, not crashing", g.valid === false);

  const moved = C.move(configs[0], { point: "C", x: 460, y: 40 });
  const h = C.figure(moved);
  check("a corner can be dragged to the far side of the board", closePt(h.C, { x: 460, y: 40 }, 0));
  check("the page's formula still holds after a big drag",
    h.valid && close(h.r, h.rA * h.cos2, 1e-7 * h.rA));
}

done("mixtilinear-construction");
