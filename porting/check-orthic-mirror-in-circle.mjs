#!/usr/bin/env node
"use strict";

/*
 * Logic test for orthic-mirror-in-circle/orthic-mirror-in-circle-core.js.
 *
 *   node porting/check-orthic-mirror-in-circle.mjs
 *
 * The page's claim is that X, the crossing of PV and CT, lies on the chord KN
 * through Q.  The applet's Compute() instead defines X as PV ∩ KN, so the test
 * checks the nontrivial half of the claim: CT passes through that same X, SV
 * passes through Q, the two angles by the diameter are right, S is the mirror
 * of T, and QN bisects angle TQV.  All of those are measured on every valid
 * configuration in a grid of O/P/Q/R heights plus 2,000 random setups.
 *
 * Section 3 contains a second, independent transcription of the applet's own
 * Compute() and of GeoSDoub (javap -c -p on OrthicMirrorInCircleCanvas.class
 * and GeoSDoub.class from classes.zip): law-of-cosines angles, rotate by half
 * an angle, ax+by+c line intersection, IntersectX/IntersectY for line/circle,
 * Other() and Extend().  It shares no code with the core and is compared over
 * the whole grid, including the invalid setups the applet refuses to draw.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("orthic-mirror-in-circle/orthic-mirror-in-circle-core.js", "OrthicMirrorInCircleCore");
const pt = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePt = (p, q, tol) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const setup = (O, P, Q, R) => ({ O: pt(...O), P: pt(...P), Q: pt(...Q), R: pt(...R), showNames: true, showHint: false });

/* ------------------------------------------- the applet, transcribed twice */

// GeoSDoub.SqDist / Dist.
const apSq = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const apDist = (p, q) => Math.sqrt(apSq(p, q));

// GeoSDoub.ComputeAngle: the angle at the first point (no clamping in Java).
function apAngle(p, q, r) {
  const num = apSq(p, q) + apSq(p, r) - apSq(q, r);
  return Math.acos(num / 2 / apDist(p, q) / apDist(p, r));
}

// GeoSDoub.FindOrientation, exactly as in the bytecode.
function apOrientation(p, q, r) {
  const s = r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - q.x * p.y;
  return s > 0 ? 1 : -1;
}

// GeoSDoub.Rotate: screen-coordinate rotation with a signed sine term.
function apRotate(p, q, angle, sgn) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  return pt(p.x + cs * (q.x - p.x) - sgn * sn * (q.y - p.y),
            p.y + sgn * sn * (q.x - p.x) + cs * (q.y - p.y));
}

// GeoSDoub.Intersect(DoubPoint x4): ax+by+c = 0, |det| < 1 becomes NaN.
function apIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return pt(NaN, NaN);
  return pt((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

// GeoSDoub.FindAngleBisector: rotate one ray by half the angle, then intersect.
function apBisector(v, p, q) {
  const half = apAngle(v, p, q) / 2;
  const ray = apRotate(v, p, half, apOrientation(v, p, q));
  return apIntersect(v, ray, p, q);
}

// GeoSDoub.IntersectX: solve x = m*y + c against the circle.
function apIntersectX(a, b, circle) {
  const m = (a.x - b.x) / (a.y - b.y);
  const c = b.x - m * b.y;
  const A = m * m + 1;
  const B = m * (c - circle.c.x) - circle.c.y;
  const Cc = circle.c.y ** 2 + (c - circle.c.x) ** 2 - circle.r ** 2;
  const disc = B * B - A * Cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const y1 = (-B + root) / A, y2 = (-B - root) / A;
  return [pt(m * y1 + c, y1), pt(m * y2 + c, y2)];
}

// GeoSDoub.IntersectY: solve y = m*x + c against the circle.
function apIntersectY(a, b, circle) {
  const m = (a.y - b.y) / (a.x - b.x);
  const c = b.y - m * b.x;
  const A = m * m + 1;
  const B = m * (c - circle.c.y) - circle.c.x;
  const Cc = circle.c.x ** 2 + (c - circle.c.y) ** 2 - circle.r ** 2;
  const disc = B * B - A * Cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const x1 = (-B + root) / A, x2 = (-B - root) / A;
  return [pt(x1, m * x1 + c), pt(x2, m * x2 + c)];
}

// GeoSDoub.Intersect(DoubLine, DoubCircle): pick X or Y by the 1-pixel guard.
function apLineCircle(a, b, circle) {
  if (Math.abs(a.y - b.y) > 1) return apIntersectX(a, b, circle);
  if (Math.abs(a.x - b.x) > 1) return apIntersectY(a, b, circle);
  return null;
}

// InsideTest.IsInside(R,P,C).
const apInside = (p, a, b) => (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;

// Canvas.Other(): the crossing at least one pixel from the known point.
function apOther(points, known) {
  return apDist(points[0], known) >= 1 ? points[0] : points[1];
}

// Canvas.Extend(): start + k units from start towards end.
function apExtend(start, end, k) {
  const dx = end.x - start.x, dy = end.y - start.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  return pt(start.x + dx * k / length, start.y + dy * k / length);
}

// OrthicMirrorInCircleCanvas.Compute(), method for method.
function appletCompute(s) {
  const O = s.O, P = s.P, Q0 = s.Q, R0 = s.R;
  const circle = { c: O, r: apDist(O, P) };
  const Cc = pt(O.x, O.y + circle.r); // the applet's named point C
  if (apDist(Q0, R0) < 1 || !apInside(R0, P, Cc)) return null;
  let Q = Q0, R = R0;
  if (Q.y > R.y) { Q = R0; R = Q0; }

  const atR = apLineCircle(R, pt(R.x + 200, R.y), circle);
  if (!atR) return null;
  const S = atR[0].x < atR[1].x ? atR[0] : atR[1];
  const T = atR[0].x < atR[1].x ? atR[1] : atR[0];
  const atQ = apLineCircle(Q, pt(Q.x + 200, Q.y), circle);
  if (!atQ) return null;
  const K = atQ[0].x < atQ[1].x ? atQ[0] : atQ[1];
  const N = atQ[0].x < atQ[1].x ? atQ[1] : atQ[0];

  const atV = apLineCircle(S, Q, circle);
  if (!atV) return null;
  const V = apOther(atV, S);
  const U = pt(2 * O.x - V.x, V.y);

  const foot = apBisector(Q, V, T);
  const ang = apAngle(Q, V, foot);
  const PQ = apDist(P, Q), RQ = apDist(R, Q);
  const h = PQ * RQ / (PQ + RQ);
  const scale = h / Math.sin(ang);
  const M = apExtend(Q, foot, scale);
  const circleM = { c: M, r: h };
  const W = apExtend(O, M, circle.r);
  const A = pt(circleM.c.x - circleM.r, circleM.c.y);
  const B = pt(circleM.c.x + circleM.r, circleM.c.y);
  const X = apIntersect(P, V, K, N);
  if (!Number.isFinite(X.x) || !Number.isFinite(M.x)) return null;
  return { circle, C: Cc, Q, R, S, T, K, N, V, U, W, A, B, circleM, foot, X };
}

/* ------------------------------------------------- 1. the start and options */

{
  const s = C.start();
  equal("O starts at the applet's integer position", s.O, { x: 133, y: 155 });
  equal("P starts at the applet's integer position", s.P, { x: 133, y: 60 });
  equal("Q starts at the applet's integer position", s.Q, { x: 133, y: 130 });
  equal("R starts at the applet's integer position", s.R, { x: 133, y: 200 });
  check("the panel's two checkboxes start as in the applet", s.showNames === true && s.showHint === false);
  check("a fresh diagram has no win or loss", !("result" in C) && !/won|lost/i.test(C.describe(s, C.compute(s))));
  const moved = C.move(s, "Q", { x: 12, y: 88 });
  check("a dragged point keeps its fixed x and takes the new y", moved.Q.x === 133 && moved.Q.y === 88);
  check("moving a point leaves the old position alone", s.Q.y === 130 && moved !== s);
  check("an unknown handle is refused", C.move(s, "Z", { x: 5, y: 5 }) === s);
  check("dragging below the board is clamped", C.move(s, "R", { x: 133, y: 999 }).R.y === C.HEIGHT);
  const hinted = C.option(s, "showHint", true);
  check("ticking a box leaves the old position alone", hinted.showHint && !s.showHint);
  check("reset restores the points but keeps the boxes", C.reset(hinted).Q.y === 130 && C.reset(hinted).showHint === true);
  check("the opening configuration is drawable", !!C.compute(s));
}

/* ------------------------------------- 2. the grid and the random setups */

const cases = [];
for (const oy of [80, 110, 155, 200, 240]) {
  for (const rise of [30, 60, 100, 140]) {
    const py = oy - rise;
    if (py < 5) continue;
    const cy = oy + rise;
    for (let qy = py + 5; qy <= cy - 5; qy += 15) {
      for (let ry = py + 5; ry <= cy - 5; ry += 15) {
        if (Math.abs(qy - ry) < 1) continue;
        cases.push(setup([133, oy], [133, py], [133, qy], [133, ry]));
      }
    }
  }
}
const rand = rng(6922);
for (let i = 0; i < 2000; i++) {
  const oy = 70 + rand() * 180;
  const rise = 25 + rand() * 130;
  const py = oy - rise, cy = oy + rise;
  const between = () => py + 4 + rand() * (cy - py - 8);
  cases.push(setup([133, oy], [133, py], [133, between()], [133, between()]));
}
check(`the sweep covers ${cases.length} configurations`, cases.length > 2000);

let valid = 0, refused = 0, compared = 0, maxPointErr = 0, mismatches = 0;
const names = ["C", "S", "T", "K", "N", "V", "U", "W", "A", "B", "foot", "X"];
for (const s of cases) {
  const core = C.compute(s);
  const applet = appletCompute(s);
  if (!core || !applet) {
    // The applet catches the exception and stops recomputing (NoDraw).
    if (!core && !applet) refused++; else mismatches++;
    continue;
  }
  valid++;
  const tol = 2e-5 * Math.max(100, core.circle.r);
  for (const name of names) {
    if (!closePt(core[name], applet[name], tol)) {
      maxPointErr = Math.max(maxPointErr,
        Number.isFinite(core[name].x) && Number.isFinite(applet[name].x)
          ? dist(core[name], applet[name]) : Infinity);
      mismatches++;
    }
  }
  if (!close(core.circle.r, applet.circle.r, tol) ||
      !closePt(core.circleM.c, applet.circleM.c, tol) ||
      !close(core.circleM.r, applet.circleM.r, 1e-6 * Math.max(1, core.circleM.r))) mismatches++;
  compared++;
}
check("the core and the literal bytecode transcription agree everywhere", mismatches === 0,
  `${mismatches} mismatches, largest point error ${maxPointErr}`);
check(`the comparison covered ${compared} drawn configurations`, compared > 1500);
check(`both implementations refuse ${refused} invalid setups the same way`, refused > 0);
check(`the largest disagreement is ${maxPointErr}`, maxPointErr < 1e-6);

/* -------------------------------------- 3. the page's claims, everywhere */

let claimed = 0;
let worst = { kN: 0, cT: 0, pV: 0, axis: 0, svQ: 0, rightCVP: 0, rightCTP: 0,
              mirrorST: 0, bisect: 0 };
const bad = [];
for (const s of cases) {
  const f = C.compute(s);
  if (!f) continue;
  const cl = C.claims(f);
  const scale = Math.max(1, f.circle.r);
  for (const key of Object.keys(worst)) {
    const v = key === "bisect" ? cl[key] : cl[key] / scale;
    worst[key] = Math.max(worst[key], Number.isFinite(v) ? v : Infinity);
  }
  // The page's headline: X lies on KN, and CT passes through that same point.
  const ok = cl.kN < 1e-6 * scale && cl.cT < 1e-6 * scale &&
             cl.svQ < 1e-6 * scale && cl.axis < 1e-6 * scale &&
             cl.rightCVP < 1e-7 && cl.rightCTP < 1e-7 &&
             cl.mirrorST < 1e-6 * scale && cl.bisect < 1e-6;
  if (ok) claimed++; else if (bad.length < 3) bad.push(JSON.stringify(cl));
}
check("every claim holds on every drawn configuration", bad.length === 0 && claimed === compared,
  `claimed ${claimed}/${compared}; first failures: ${bad.join(" | ")}`);
check(`X lies on KN in all ${compared} cases (max ${worst.kN})`, worst.kN < 1e-6);
check(`CT passes through the same X in all ${compared} cases (max ${worst.cT})`, worst.cT < 1e-6);
check(`SV passes through Q in all ${compared} cases (max ${worst.svQ})`, worst.svQ < 1e-6);
check(`X is above Q on the diameter (max ${worst.axis})`, worst.axis < 1e-6);
check(`angle CVP is right (max ${worst.rightCVP})`, worst.rightCVP < 1e-7);
check(`angle CTP is right (max ${worst.rightCTP})`, worst.rightCTP < 1e-7);
check(`S is the reflection of T in CP (max ${worst.mirrorST})`, worst.mirrorST < 1e-6);
check(`QN bisects angle TQV (max ${worst.bisect} radians)`, worst.bisect < 1e-6);

/* ------------------------------------------------ 4. the applet's guard */

{
  const s = C.start();
  const coincident = C.move(s, "R", { x: 133, y: s.Q.y });
  check("Q and R less than one pixel apart give no drawing", C.compute(coincident) === null);
  const outside = C.move(s, "R", { x: 133, y: 10 });
  check("R outside the diameter gives no drawing", C.compute(outside) === null);
  const above = C.move(s, "R", { x: 133, y: 20 });
  check("the invalid setup has an honest status line",
    C.describe(above, C.compute(above)).includes("no drawing"));
  const start = C.compute(s);
  check("the valid setup's status line reports the concurrency",
    C.describe(s, start).includes("one point"));
  check("the two crossings are ordered left to right", start.S.x < start.T.x && start.K.x < start.N.x);
  check("the bisector foot lies on the chord VT", (() => {
    const d = dist(start.V, start.T);
    return Math.abs(dist(start.V, start.foot) + dist(start.foot, start.T) - d) < 1e-6;
  })());
}

done("orthic-mirror-in-circle");
