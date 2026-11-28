#!/usr/bin/env node
"use strict";

/*
 * Logic test for mixtilinear-sangaku/mixtilinear-sangaku-core.js.
 *
 *   node porting/check-mixtilinear-sangaku.mjs
 *
 * Checked: the applet's 500x400 start position, its one draggable point and
 * the circle it is restricted to; then the whole visible range of A (80 even
 * angles and 140 deterministic random ones), plus 160 arbitrary triangles.
 * For the right triangles the test confirms all three claims on the page:
 * r1 = 2r, r1 = a + b - c, and r = r1·cos²(alpha/2). It also confirms the
 * construction's contact points, its internal tangency to the big circle, and
 * that the general cosine formula holds for triangles with no diameter at all.
 * The bytecode's blue "incircle" is also checked: GetIncircle averages the
 * distances to IA, BC and CA, and the first of those is zero, so the applet
 * draws that circle at 2r/3. The page's claim uses the true inradius r.
 *
 * Section 4 is a second, literal transcription of the applet's bytecode:
 * GeoSDoub.ComputeAngle / FindOrientation / Rotate / Intersect / NearestPoint
 * / Dist, FindIncenter, GetIncircle and MixtilinearSangakuCanvas.Compute.
 * It is compared with the core over every configuration above.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("mixtilinear-sangaku/mixtilinear-sangaku-core.js", "MixtilinearSangakuCore");

const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePt = (p, q, tol) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const onLine = (p, a, b, tol) => C.distToLine(p, a, b) <= tol;
const collinear = (p, q, r, tol) => C.distToLine(p, q, r) <= tol;
const perpendicular = (u, v, tol) => Math.abs(C.dot(u, v)) <= tol;

function allAt(label, cases, fn) {
  let bad = null;
  for (const args of cases) {
    if (!fn(args) && !bad) bad = args;
  }
  check(label + (bad ? ` (first failure ${JSON.stringify(bad)})` : ""), !bad);
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("start: B is a quarter across and half down", s.B, { x: 125, y: 200 });
  equal("start: C is three quarters across at the same height", s.C, { x: 375, y: 200 });
  equal("start: A is at the top of the applet's arc", s.A, { x: 250, y: 75 });
  equal("start: the checkboxes start off, as the applet's parameters do", [s.showNames, s.showHint], [false, false]);
  equal("start: the diameter and centre are BC and its midpoint", C.diameterCircle(s), {
    center: { x: 250, y: 200 }, radius: 125,
  });

  const sixty = C.start({ width: 500, height: 400, angle: Math.PI / 3 });
  check("start: a chosen angle puts A on the arc", close(sixty.A.x, 312.5, 1e-9) &&
    close(sixty.A.y, 200 - 125 * Math.sin(Math.PI / 3), 1e-9));
  const flipped = C.start({ angle: -10 });
  check("start: an angle outside the applet's arc is clamped", close(flipped.A.y, 200 - 125 * Math.sin(0.08 * Math.PI), 1e-9));

  const moved = C.move(s, { point: "A", x: 312.5, y: 60 });
  check("move: A is projected back onto the circumcircle",
    close(C.dist(moved.A, C.diameterCircle(s).center), 125, 1e-8));
  check("move: B, C, the centre and the options are untouched",
    C.dist(moved.B, s.B) === 0 && C.dist(moved.C, s.C) === 0 &&
    moved.showNames === s.showNames && moved.showHint === s.showHint);
  check("move: the input position is copied, not changed", s.A.x === 250 && s.A.y === 75);
  check("move: the old position is still a valid figure", C.figure(s).valid && C.figure(moved).valid);
  check("move: only A can be dragged", C.move(s, { point: "B", x: 1, y: 2 }) === null &&
    C.move(s, { point: "C", x: 1, y: 2 }) === null && C.move(s, { point: "Z", x: 1, y: 2 }) === null);
  check("move: non-finite coordinates and missing moves are refused",
    C.move(s, { point: "A", x: NaN, y: 2 }) === null &&
    C.move(s, { point: "A", x: 2, y: Infinity }) === null && C.move(s, null) === null);
  check("move: the centre itself is sent back to the old A", closePt(C.projectA(s, { x: 250, y: 200 }), s.A, 1e-9));
  const pos = C.position(s);
  pos.A.x = 999;
  check("position: the saved position is a plain-data copy", s.A.x === 250);
  check("demo: there is no win, loss or finish condition", C.result(s) === null && C.result(moved) === null);
}

/* ------------------------------------------------ 2. a second transcription,
 * written straight from the bytecode of GeoSDoub and the canvas */

const sq = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const aDist = (p, q) => Math.sqrt(sq(p, q));

function aAngle(P, Q, R) {
  const cos = (sq(P, Q) + sq(P, R) - sq(Q, R)) / (2 * aDist(P, Q) * aDist(P, R));
  return Math.acos(Math.max(-1, Math.min(1, cos)));
}
function aOrientation(P, Q, R) {
  const s = R.x * (P.y - Q.y) + R.y * (Q.x - P.x) + P.x * Q.y - Q.x * P.y;
  return s > 0 ? 1 : -1;
}
function aRotate(P, Q, angle, sign) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  return {
    x: P.x + cs * (Q.x - P.x) - sign * sn * (Q.y - P.y),
    y: P.y + sign * sn * (Q.x - P.x) + cs * (Q.y - P.y),
  };
}
function aIntersect(P, Q, R, S) {
  const a1 = P.y - Q.y, b1 = Q.x - P.x, c1 = P.x * Q.y - P.y * Q.x;
  const a2 = R.y - S.y, b2 = S.x - R.x, c2 = R.x * S.y - R.y * S.x;
  const det = a1 * b2 - a2 * b1;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-9) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}
function aNearestPoint(p, a, b) {
  if (sq(a, p) < 0.1) return p; // GeoSDoub.NearestPoint's short cut
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = ((b.x - a.x) * (p.x - a.x) + (b.y - a.y) * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}
function aPerp(p, q) {
  return { x: p.x - (p.y - q.y) * 10, y: p.y + (p.x - q.x) * 10 };
}
/* GeoSDoub.FindIncenter: meet two rotated angle bisectors. */
function aIncenter(A, B, Cc) {
  const sign = aOrientation(A, B, Cc);
  return aIntersect(
    A, aRotate(A, B, aAngle(A, B, Cc) / 2, sign),
    B, aRotate(B, Cc, aAngle(B, Cc, A) / 2, sign),
  );
}
/* GetIncircle(A,B,C,blue): centre, then mean of the three side distances. */
function aGetIncircle(A, B, Cc) {
  const I = aIncenter(A, B, Cc);
  const r = (aDist(I, aNearestPoint(I, I, A)) + aDist(I, aNearestPoint(I, B, Cc)) +
    aDist(I, aNearestPoint(I, Cc, A))) / 3;
  return { center: I, radius: r };
}
/* MixtilinearSangakuCanvas.Compute, instruction for instruction. */
function aCompute(A, B, Cc) {
  const ci = aGetIncircle(A, B, Cc);
  const P = aPerp(ci.center, A);
  const D = aIntersect(ci.center, P, A, B);
  const E = aIntersect(ci.center, P, A, Cc);
  const K = aIntersect(D, aPerp(D, A), E, aPerp(E, A));
  return { ci, D, E, K, radius: aDist(K, D) };
}

/* ------------------------------------------------- 3. every claim, many cases */

const random = rng(20261128);
const right = [];
for (let i = 0; i < 80; i++) {
  right.push(C.start({ angle: 0.08 * Math.PI + (0.84 * Math.PI * i) / 79 }));
}
for (let i = 0; i < 140 && right.length < 220; i++) {
  const width = 320 + Math.floor(random() * 300);
  const height = 260 + Math.floor(random() * 240);
  right.push(C.start({ width, height, angle: 0.08 * Math.PI + random() * 0.84 * Math.PI }));
}
check("the right-triangle generator found 220 positions", right.length === 220);

const general = [];
for (let i = 0; i < 400 && general.length < 160; i++) {
  const A = { x: 80 + random() * 340, y: 20 + random() * 110 };
  const B = { x: 20 + random() * 180, y: 150 + random() * 160 };
  const Cc = { x: 260 + random() * 220, y: 150 + random() * 160 };
  const s = { A, B, C: Cc, showNames: false, showHint: false };
  const f = C.figure(s);
  const sine = Math.abs(C.cross(C.sub(B, A), C.sub(Cc, A))) /
    (C.dist(A, B) * C.dist(A, Cc));
  if (f.valid && f.circumcircle && f.circumcircle.radius < 4000 && sine > 0.2) general.push(s);
}
check("the arbitrary-triangle generator found 160 non-degenerate cases", general.length === 160);

const rightFigures = right.map((s) => C.figure(s));
const genFigures = general.map((s) => C.figure(s));
const scaleFor = (s) => Math.max(1, C.dist(s.A, s.B), C.dist(s.A, s.C), C.dist(s.B, s.C));

allAt("all right-triangle positions give a valid figure", right.map((s, i) => [s, rightFigures[i]]),
  ([, f]) => f.valid && !!f.mixtilinear && f.mixtilinear.radius > 0);
allAt("the incenter is equally far from all three sides",
  right.map((s, i) => [s, rightFigures[i]]), ([s, f]) => {
    const r = f.inradius;
    return close(C.distToLine(f.incenter, s.A, s.B), r, 1e-7 * scaleFor(s)) &&
      close(C.distToLine(f.incenter, s.B, s.C), r, 1e-7 * scaleFor(s)) &&
      close(C.distToLine(f.incenter, s.C, s.A), r, 1e-7 * scaleFor(s));
  });
allAt("BC really is the diameter: angle A is 90 degrees",
  right.map((s, i) => [s, rightFigures[i]]),
  ([, f]) => close(f.alpha, Math.PI / 2, 1e-10));
allAt("the contact chord D-I-E is perpendicular to I-A",
  right.map((s, i) => [s, rightFigures[i]]), ([s, f]) =>
    collinear(f.D, f.incenter, f.E, 1e-7 * scaleFor(s)) &&
    perpendicular(C.sub(f.incenter, f.D), C.sub(s.A, f.incenter), 1e-6 * scaleFor(s) ** 2));
allAt("D lies on AB and E lies on AC, as the applet constructs them",
  right.map((s, i) => [s, rightFigures[i]]), ([s, f]) =>
    onLine(f.D, s.A, s.B, 1e-7) && onLine(f.E, s.A, s.C, 1e-7));
allAt("the small circle touches both sides at D and E",
  right.map((s, i) => [s, rightFigures[i]]), ([s, f]) => {
    const k = f.mixtilinear.center, r = f.mixtilinear.radius;
    return close(C.dist(k, f.D), r, 1e-7 * scaleFor(s)) &&
      close(C.dist(k, f.E), r, 1e-7 * scaleFor(s));
  });
allAt("the small circle touches the big circle from inside",
  right.map((s, i) => [s, rightFigures[i]]),
  ([, f]) => close(f.tangentGap, 0, 1e-7 * Math.max(1, f.circle.radius)));
allAt("page claim 1: r1 = 2r, over all 220 positions",
  right.map((s, i) => [s, rightFigures[i]]),
  ([, f]) => close(f.ratio, 2, 1e-8));
allAt("page claim 2: r1 = leg + leg - hypotenuse, over all 220 positions",
  right.map((s, i) => [s, rightFigures[i]]), ([, f]) =>
    close(f.mixtilinear.radius, f.legsMinusDiameter, 1e-7 * Math.max(1, f.legs)));
allAt("page claim 3: r = r1 cos²(alpha/2), over all 220 positions",
  right.map((s, i) => [s, rightFigures[i]]), ([s, f]) =>
    close(f.inradius, f.mixtilinear.radius * Math.cos(f.alpha / 2) ** 2, 1e-7 * scaleFor(s)));
allAt("this is a droodle: no position has a win, loss or finish",
  right.map((s) => [s]), ([s]) => C.result(s) === null);

allAt("the cosine formula also holds with no diameter at all",
  general.map((s, i) => [s, genFigures[i]]), ([, f]) =>
    close(f.inradius, f.mixtilinear.radius * Math.cos(f.alpha / 2) ** 2, 1e-6 * Math.max(1, f.mixtilinear.radius)));
allAt("in an arbitrary triangle the circle still touches the circumcircle inside",
  general.map((s, i) => [s, genFigures[i]]), ([, f]) =>
    close(C.dist(f.mixtilinear.center, f.circumcircle.center) + f.mixtilinear.radius,
      f.circumcircle.radius, 1e-6 * f.circumcircle.radius));
check("r1 = 2r is special to the right angle, not every triangle",
  genFigures.some((f) => Math.abs(f.ratio - 2) > 0.01));

/* A pinned configuration, computed by hand from the isosceles right triangle. */
{
  const s = C.start({});
  const f = C.figure(s);
  const sqrt2 = Math.SQRT2;
  check("pinned: incircle radius is 125(√2-1)", close(f.inradius, 125 * (sqrt2 - 1), 1e-8));
  check("pinned: mixtilinear radius is twice that", close(f.mixtilinear.radius, 250 * (sqrt2 - 1), 1e-7));
  check("pinned: the contact points are symmetric about x = 250",
    closePt(f.D, { x: 125 + 125 * (sqrt2 - 1), y: 200 - 125 * (sqrt2 - 1) }, 1e-7) &&
    closePt(f.E, { x: 375 - 125 * (sqrt2 - 1), y: 200 - 125 * (sqrt2 - 1) }, 1e-7));
  check("pinned: the small circle's centre is on x = 250, just below the diameter",
    closePt(f.mixtilinear.center, { x: 250, y: 75 + sqrt2 * 250 * (sqrt2 - 1) }, 1e-7));
}

/* --------------------------------------------- 4. against the bytecode again */

const literal = (s) => aCompute(s.A, s.B, s.C);
const cases = right.concat(general);
const figures = rightFigures.concat(genFigures);
allAt("transcription: the incenter agrees with FindIncenter",
  cases.map((s, i) => [s, figures[i], literal(s)]), ([s, f, a]) =>
    closePt(f.incenter, a.ci.center, 1e-6 * scaleFor(s)) &&
    close(f.inradius, (3 * a.ci.radius) / 2, 1e-6 * scaleFor(s)));
allAt("the applet's blue circle is drawn at two thirds of the true inradius",
  cases.map((s, i) => [s, figures[i], literal(s)]), ([s, f, a]) =>
    !!f.drawnIncircle && close(f.drawnIncircle.radius, a.ci.radius, 1e-6 * scaleFor(s)) &&
    close(f.drawnIncircle.radius, (2 * f.inradius) / 3, 1e-7 * scaleFor(s)));
allAt("transcription: D and E agree with Compute's two intersections",
  cases.map((s, i) => [s, figures[i], literal(s)]), ([s, f, a]) =>
    closePt(f.D, a.D, 1e-5 * scaleFor(s)) && closePt(f.E, a.E, 1e-5 * scaleFor(s)));
allAt("transcription: the centre and radius of the small circle agree",
  cases.map((s, i) => [s, figures[i], literal(s)]), ([s, f, a]) =>
    closePt(f.mixtilinear.center, a.K, 1e-5 * scaleFor(s)) &&
    close(f.mixtilinear.radius, a.radius, 1e-6 * scaleFor(s)));
check("transcription: the pinned isosceles radius agrees", close(literal(C.start({})).radius,
  250 * (Math.SQRT2 - 1), 1e-7));
check("transcription: a narrow angle still gives the same circle", (() => {
  const s = C.start({ angle: 0.12 * Math.PI });
  const f = C.figure(s), a = literal(s);
  return closePt(f.mixtilinear.center, a.K, 1e-5) && close(f.mixtilinear.radius, a.radius, 1e-6);
})());

done("mixtilinear-sangaku");
