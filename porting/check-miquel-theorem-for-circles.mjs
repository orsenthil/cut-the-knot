#!/usr/bin/env node
"use strict";

/*
 * Logic test for miquel-theorem-for-circles/miquel-theorem-for-circles-core.js.
 *
 *   node porting/check-miquel-theorem-for-circles.mjs
 *
 * Section 1 transcribes the applet's own methods a second time straight from
 * the bytecode (MiquelTheoremForCirclesCanvas.Compute / CrossCircles /
 * IsConcyclic / GetCircle, GeoSDoub.FindCircumcenter / Intersect /
 * IntersectCirclesX,Y) and compares every answer with the core. Section 2
 * checks the page's claim on hundreds of configurations built to make the
 * first three circles concur: the other three must concur too. Section 3
 * covers the state operations and the applet's documented yellow-dot quirk.
 *
 * Page (verified live, with <applet code="MiquelTheoremForCircles">):
 * https://www.cut-the-knot.org/Curriculum/Geometry/MiquelTheoremForCircles.shtml
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("miquel-theorem-for-circles/miquel-theorem-for-circles-core.js",
  "MiquelTheoremForCirclesCore");

/* ------------------------------------------------ the applet, transcribed again */

const P = (x, y) => ({ x: x, y: y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const dist = (a, b) => Math.sqrt(dot(sub(a, b), sub(a, b)));
const mid = (a, b) => P((a.x + b.x) / 2, (a.y + b.y) / 2);
const valid = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

// GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint) — 1-unit tolerance.
function javaIntersectLines(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / den, (c1 * a2 - c2 * a1) / den);
}
// GeoSDoub.FindCircumcenter: perpendicular bisectors of p1p2 and p2p3.
function javaCircumcenter(a, b, c) {
  const m1 = mid(a, b), m2 = mid(b, c);
  return javaIntersectLines(m1, P(m1.x + (b.y - a.y), m1.y - (b.x - a.x)),
                            m2, P(m2.x + (c.y - b.y), m2.y - (c.x - b.x)));
}
// MiquelCanvas.GetCircle: radius is the MEAN of the three distances.
function javaGetCircle(a, b, c) {
  const center = javaCircumcenter(a, b, c);
  return { c: center, r: (dist(center, a) + dist(center, b) + dist(center, c)) / 3 };
}
// GeoSDoub.IntersectCirclesX: quadratic in y, root with + first.
function javaIntersectCirclesX(a, b) {
  const m = -(a.c.y - b.c.y) / (a.c.x - b.c.x);
  const q = (a.c.x * a.c.x - b.c.x * b.c.x + a.c.y * a.c.y - b.c.y * b.c.y
             - a.r * a.r + b.r * b.r) / (2 * (a.c.x - b.c.x));
  const d = q - a.c.x, k = 1 + m * m, cc = m * d - a.c.y;
  const disc = cc * cc - k * (d * d + a.c.y * a.c.y - a.r * a.r);
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const y1 = (-cc + root) / k, y2 = (-cc - root) / k;
  return [P(m * y1 + q, y1), P(m * y2 + q, y2)];
}
// GeoSDoub.IntersectCirclesY: the same quadratic in x.
function javaIntersectCirclesY(a, b) {
  const m = -(a.c.x - b.c.x) / (a.c.y - b.c.y);
  const q = (a.c.y * a.c.y - b.c.y * b.c.y + a.c.x * a.c.x - b.c.x * b.c.x
             - a.r * a.r + b.r * b.r) / (2 * (a.c.y - b.c.y));
  const d = q - a.c.y, k = 1 + m * m, cc = m * d - a.c.x;
  const disc = cc * cc - k * (d * d + a.c.x * a.c.x - a.r * a.r);
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const x1 = (-cc + root) / k, x2 = (-cc - root) / k;
  return [P(x1, m * x1 + q), P(x2, m * x2 + q)];
}
// GeoSDoub.Intersect(DoubCircle,DoubCircle), comparing centres to 1 unit.
function javaIntersectCircles(a, b) {
  if (Math.abs(a.c.x - b.c.x) > 1) return javaIntersectCirclesX(a, b);
  if (Math.abs(a.c.y - b.c.y) > 1) return javaIntersectCirclesY(a, b);
  return [P(a.c.x, a.c.y), P(a.c.x, a.c.y)];
}
// MiquelCanvas.IsConcyclic: |distance to centre - radius| < 1.
function javaIsConcyclic(p, c) {
  return Math.abs(dist(p, c.c) - c.r) < 1;
}
// MiquelCanvas.CrossCircles: the second crossing is tested but the first returned.
function javaCrossCircles(circles) {
  const pair = javaIntersectCircles(circles[0], circles[1]);
  if (!pair || !pair[0] || !pair[1]) return null;
  if (javaIsConcyclic(pair[0], circles[2]) || javaIsConcyclic(pair[1], circles[2])) return pair[0];
  return null;
}
// MiquelCanvas.Compute: W is not even looked for when V is missing.
function javaCompute(A, B) {
  const circlesA = [0, 1, 2].map((i) => javaGetCircle(B[(i + 1) % 3], B[(i + 2) % 3], A[i]));
  const circlesB = [0, 1, 2].map((i) => javaGetCircle(A[(i + 1) % 3], A[(i + 2) % 3], B[i]));
  const V = javaCrossCircles(circlesA);
  const W = V ? javaCrossCircles(circlesB) : null;
  return { circlesA: circlesA, circlesB: circlesB, V: V, W: W };
}
// Independent (standard radical-axis) circle intersections for the theorem claim.
function standardIntersections(a, b) {
  const dx = b.c.x - a.c.x, dy = b.c.y - a.c.y, d = Math.hypot(dx, dy);
  if (!d || d > a.r + b.r || d < Math.abs(a.r - b.r)) return [];
  const t = (a.r * a.r - b.r * b.r + d * d) / (2 * d);
  const h2 = a.r * a.r - t * t;
  if (h2 < 0) return [];
  const h = Math.sqrt(h2);
  const base = P(a.c.x + (dx * t) / d, a.c.y + (dy * t) / d);
  if (h < 1e-9) return [base];
  return [P(base.x - (dy * h) / d, base.y + (dx * h) / d),
          P(base.x + (dy * h) / d, base.y - (dx * h) / d)];
}
const gap = (p, circles) =>
  Math.max.apply(null, circles.map((c) => Math.abs(dist(p, c.c) - c.r)));
function bestCommon(circles) {
  const candidates = standardIntersections(circles[0], circles[1]);
  let best = null;
  for (const p of candidates) {
    const g = gap(p, circles);
    if (!best || g < best.gap) best = { point: p, gap: g };
  }
  return best;
}
const same = (a, b) => (valid(a) && valid(b) ? dist(a, b) < 1e-5 : !valid(a) && !valid(b));

/* --------------------------------------------------------- 1. the six circles */

let compared = 0, circlesAgree = 0, crossingsAgree = 0, dotsAgree = 0;
let maxCircleError = 0, maxDotError = 0;
const rand = rng(20261128);
const configs = [];
for (let k = 0; k < 420; k++) {
  const make = () => P(25 + rand() * 450, 25 + rand() * 450);
  const A = [make(), make(), make()], B = [make(), make(), make()];
  const j = javaCompute(A, B);
  if (!j.circlesA.every((c) => valid(c.c) && Number.isFinite(c.r) && c.r > 1)
      || !j.circlesB.every((c) => valid(c.c) && Number.isFinite(c.r) && c.r > 1)) continue;
  configs.push({ A: A, B: B, j: j });
}

for (const { A, B, j } of configs) {
  const s = C.start({ A: A, B: B });
  const g = C.geometry(s);
  compared++;
  let err = 0;
  for (const key of ["circlesA", "circlesB"]) {
    for (let i = 0; i < 3; i++) {
      err = Math.max(err, dist(g[key][i].c, j[key][i].c),
        Math.abs(g[key][i].r - j[key][i].r));
    }
  }
  maxCircleError = Math.max(maxCircleError, err);
  if (err < 1e-6) circlesAgree++;
  // The candidate order of GeoSDoub.IntersectCircles matters for CrossCircles.
  const corePairs = C.intersectCircles(g.circlesA[0], g.circlesA[1]);
  const javaPairs = javaIntersectCircles(j.circlesA[0], j.circlesA[1]);
  if (!!corePairs === !!javaPairs && (!corePairs || (same(corePairs[0], javaPairs[0])
      && same(corePairs[1], javaPairs[1])))) crossingsAgree++;
  if (same(g.V, j.V) && same(g.W, j.W)) dotsAgree++;
  maxDotError = Math.max(maxDotError, valid(g.V) && valid(j.V) ? dist(g.V, j.V) : 0);
}

check(`${compared} random six-point configurations have six drawable circles`, compared > 300,
  `${compared}`);
check("core and bytecode agree on all six centres and radii", circlesAgree === compared,
  `${circlesAgree}/${compared}`);
check(`the largest centre/radius difference is ${maxCircleError.toExponential(1)}`,
  maxCircleError < 1e-6);
check("core and bytecode pick the same two circle crossings, in order", crossingsAgree === compared,
  `${crossingsAgree}/${compared}`);
check("core and bytecode find the same V and W dots", dotsAgree === compared,
  `${dotsAgree}/${compared}`);
check(`the largest V-dot difference is ${maxDotError.toExponential(1)}`, maxDotError < 1e-5);

{
  const a = C.getCircle(P(100, 100), P(300, 100), P(200, 300));
  const b = javaGetCircle(P(100, 100), P(300, 100), P(200, 300));
  check("GetCircle's radius is the mean of three distances, not the first",
    Math.abs(a.r - b.r) < 1e-12 && Math.abs(a.r - dist(a.c, P(100, 100))) < 1e-12);
  check("parallel lines are reported as NaN by both implementations",
    !valid(C.intersectLines(P(0, 0), P(10, 0), P(0, 5), P(10, 5)))
    && !valid(javaIntersectLines(P(0, 0), P(10, 0), P(0, 5), P(10, 5))));
  const c = { c: P(0, 0), r: 10 };
  check("IsConcyclic uses a one-unit tolerance in both implementations",
    C.isConcyclic(P(10.5, 0), c) && javaIsConcyclic(P(10.5, 0), c)
    && !C.isConcyclic(P(11, 0), c) && !javaIsConcyclic(P(11, 0), c));
}

/* --------------------------------------------- 2. the page's conditional claim */

/* Build a configuration where the first three circles really do meet at V:
 * choose B freely, then put A_i on the circumcircle of V,B_{i+1},B_{i+2}.
 * Inversion at V takes the three circles to the sides of a triangle B', with
 * A' on the sides — the ordinary Miquel configuration. */
const concurrent = [];
for (let k = 0; k < 360 && concurrent.length < 260; k++) {
  const V = P(60 + rand() * 380, 60 + rand() * 380);
  const ring = 40 + rand() * 70, turn = rand() * Math.PI * 2;
  const B = [0, 1, 2].map((i) => P(V.x + ring * Math.cos(turn + 2.0943951023931953 * i),
                                  V.y + ring * Math.sin(turn + 2.0943951023931953 * i)));
  const ca = [0, 1, 2].map((i) => javaGetCircle(V, B[(i + 1) % 3], B[(i + 2) % 3]));
  if (ca.some((c) => !valid(c.c) || !Number.isFinite(c.r) || c.r < 10)) continue;
  const A = [0, 1, 2].map((i) => {
    const away = Math.atan2(V.y - ca[i].c.y, V.x - ca[i].c.x) + Math.PI;
    const a = away + (rand() - 0.5) * 2.4;
    return P(ca[i].c.x + ca[i].r * Math.cos(a), ca[i].c.y + ca[i].r * Math.sin(a));
  });
  const all = [V].concat(A, B);
  if (all.some((p, i) => all.slice(i + 1).some((q) => dist(p, q) < 10))) continue;
  const g = C.geometry(C.start({ A: A, B: B }));
  if (!g.circlesA.every(Boolean) || !g.circlesB.every(Boolean)) continue;
  const first = bestCommon(g.circlesA);
  const second = bestCommon(g.circlesB);
  if (!first || !second || first.gap > 1e-4 || dist(first.point, V) > 1e-4) continue;
  concurrent.push({ A: A, B: B, V: V, first: first, second: second, g: g });
}

let firstConcur = 0, secondConcur = 0, distinctV = 0, wDistinct = 0;
let maxFirst = 0, maxSecond = 0, claimDotsAgree = 0;
let quirkDots = 0, quirkReproduced = 0;
for (const { A, B, V, first, second, g } of concurrent) {
  const j = javaCompute(A, B);
  if (first.gap < 1e-6) firstConcur++;
  maxFirst = Math.max(maxFirst, first.gap);
  if (second.gap < 1e-6) secondConcur++;
  maxSecond = Math.max(maxSecond, second.gap);
  if (A.concat(B).every((p) => dist(p, V) > 10)) distinctV++; // V is not one of the six
  if (dist(second.point, V) > 10) wDistinct++;
  if (same(g.V, j.V) && same(g.W, j.W)) claimDotsAgree++;
  // The applet returns the first crossing even when only the second works.
  if (g.V && gap(g.V, g.circlesA) > 1) {
    quirkDots++;
    if (j.V && dist(g.V, j.V) < 1e-6) quirkReproduced++;
  }
}

check(`${concurrent.length} configurations with V off all six points`, concurrent.length > 150
  && distinctV === concurrent.length, `${concurrent.length}/${distinctV}`);
check("the first three circles pass through V in every construction",
  firstConcur === concurrent.length, `${firstConcur}/${concurrent.length}`);
check(`the first concurrency holds to ${maxFirst.toExponential(1)}`, maxFirst < 1e-6);
check("the page's claim holds: the other three circles also concur",
  secondConcur === concurrent.length, `${secondConcur}/${concurrent.length}`);
check(`the second concurrency holds to ${maxSecond.toExponential(1)}`, maxSecond < 1e-6);
check("the second common point W is different from V", wDistinct === concurrent.length,
  `${wDistinct}/${concurrent.length}`);
check("core and bytecode agree on V and W in all constructed configurations",
  claimDotsAgree === concurrent.length, `${claimDotsAgree}/${concurrent.length}`);
check(`the applet's first-candidate dot quirk occurs (${quirkDots} cases)`, quirkDots > 0);
check("the core reproduces every quirk dot exactly", quirkReproduced === quirkDots,
  `${quirkReproduced}/${quirkDots}`);

/* The implication is conditional. Nudge A0 off its circle: both concurrences
 * disappear, as the symmetry of the two triples suggests. */
let equivalent = 0, brokenBoth = 0;
for (const { A, B } of concurrent.slice(0, 120)) {
  const moved = A.map((p, i) => (i === 0 ? P(p.x + 6, p.y - 6) : p));
  const g = C.geometry(C.start({ A: moved, B: B }));
  const a = bestCommon(g.circlesA), b = bestCommon(g.circlesB);
  const aConcur = !!a && a.gap < 1e-4, bConcur = !!b && b.gap < 1e-4;
  if (aConcur === bConcur) equivalent++;
  if (!aConcur && !bConcur) brokenBoth++;
}
check("after a nudge, the two triples concur or fail together", equivalent === 120,
  `${equivalent}/120`);
check("a nudge usually breaks both concurrences", brokenBoth >= 100, `${brokenBoth}/120`);

/* --------------------------------------------------- 3. state, buttons, status */

{
  const s = C.start({});
  check("start uses the applet's six initial points",
    s.A.every((p, i) => dist(p, C.HOME.A[i]) < 1e-12)
    && s.B.every((p, i) => dist(p, C.HOME.B[i]) < 1e-12));
  check("the initial A points sit on the applet's 7/12 radius",
    s.A.every((p) => Math.abs(dist(p, C.CENTER) - C.RADIUS) < 1e-9));
  check("the initial B points sit halfway out, turned by 30 degrees",
    s.B.every((p, i) => {
      const a = 2.0943951023931953 * i + 0.5235987755982988;
      const expected = P(C.CENTER.x + C.RADIUS / 2 * Math.cos(a),
                         C.CENTER.y + C.RADIUS / 2 * Math.sin(a));
      return dist(p, expected) < 1e-9;
    }));
  check("the illustration has no win and no loss", C.result(s) === null
    && C.result(C.makeConcur(s)) === null);
  check("a new drawing starts unexplored", !s.explored);
  const moved = C.movePoint(s, "A", 0, P(9999, -9999));
  check("dragging a point clamps it into the board",
    moved.A[0].x <= C.VIEW.width - C.PAD && moved.A[0].y >= C.PAD);
  check("dragging keeps the other five points still",
    moved.A.slice(1).every((p, i) => dist(p, s.A[i + 1]) === 0)
    && moved.B.every((p, i) => dist(p, s.B[i]) === 0));
  check("dragging marks the drawing explored and reset preserves that",
    moved.explored && C.reset(moved).explored && !C.reset(s).explored);
  check("an unknown point is refused", C.movePoint(s, "C", 0, P(1, 1)) === s
    && C.movePoint(s, "A", 9, P(1, 1)) === s);
  const back = C.reset(moved);
  check("reset restores all six initial points",
    back.A.every((p, i) => dist(p, C.HOME.A[i]) === 0)
    && back.B.every((p, i) => dist(p, C.HOME.B[i]) === 0));

  const demo = C.makeConcur(s);
  const dg = C.geometry(demo);
  check("the demo button builds a genuine concurrency",
    dg.concurA && dg.concurB && dg.concurA.gap < 1e-4 && dg.concurB.gap < 1e-4);
  check("the demo button shows both yellow dots at the true points",
    dg.V && dg.W && dist(dg.V, dg.concurA.point) < 1 && dist(dg.W, dg.concurB.point) < 1);
  check("the demo button keeps both dots inside the board",
    dg.V.x > 0 && dg.V.x < C.VIEW.width && dg.W.y > 0 && dg.W.y < C.VIEW.height);
  check("the demo's dots match the bytecode transcription",
    same(dg.V, javaCompute(demo.A, demo.B).V)
    && same(dg.W, javaCompute(demo.A, demo.B).W));
  check("the status line reports V and W when both are found", /V/.test(C.describe(demo))
    && /W/.test(C.describe(demo)));
  check("the status line invites dragging when there is no V",
    /Slide/.test(C.describe(s)));
}

done("miquel-theorem-for-circles");
