#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-circles-in-square/two-circles-in-square-core.js.
 *
 *   node porting/check-two-circles-in-square.mjs
 *
 * The cut-the-knot page proves, for E on the semicircle inside the square,
 * that angle DAF equals angle EAF, by way of 2*DAF = ABF, DAG = ABG and
 * GBE = GAE, where G is the second meeting of AF with the small circle (the
 * applet calls that point T). This test measures every one of those angles
 * with an independent law-of-cosines transcription (GeoSDoub.ComputeAngle),
 * at 700+ positions of E all round the small circle, and compares the core's
 * F and T against a second, literal transcription of the applet's own
 * AdjustF()/Compute()/Other() from the bytecode: line-circle intersections
 * by foot-plus-half-chord, the y-side pick in AdjustF, and Other()'s
 * "within 1 of the given point" test. The core instead gets F from the ray
 * B->E and T from the chord parameter; the two must agree everywhere the
 * applet's pick is defined (E not level with B, where its index-0 fallback
 * depends on an ordering the bytecode does not show, and T not within 1 unit
 * of A, where Other()'s "within 1" test can hand back A itself instead of T
 * under one ordering of the intersections — the core keeps the true T).
 *
 * It also pins down the scope of the page's claim: with E on the lower half
 * of the small circle (which the applet lets the player reach) angle DAF is
 * supplementary to EAF, and the equality holds with Dp, the mirror of D
 * below A, in D's place — exactly the swap the applet's ShowStatement makes.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-circles-in-square/two-circles-in-square-core.js", "TwoCirclesInSquareCore");

/* ------------------------------------------- the applet's own method, again */

const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol;

/* GeoSDoub.ComputeAngle(p,q,r): angle at p, by the law of cosines. */
function computeAngle(p, q, r) {
  const pq = dist(p, q), pr = dist(p, r), qr = dist(q, r);
  if (!pq || !pr) return 0;
  return Math.acos(Math.max(-1, Math.min(1, (pq * pq + pr * pr - qr * qr) / (2 * pq * pr))));
}

/* GeoSDoub.Intersect(circle, line through p,q): foot of the centre on the
   line, plus/minus half the chord along the line direction. */
function intersect(circle, p, q) {
  const dx = q.x - p.x, dy = q.y - p.y;
  const len = Math.hypot(dx, dy);
  if (!len) return [];
  const ux = dx / len, uy = dy / len;
  const t = (circle.c.x - p.x) * ux + (circle.c.y - p.y) * uy;
  const fx = p.x + ux * t, fy = p.y + uy * t;
  const d2 = (circle.c.x - fx) ** 2 + (circle.c.y - fy) ** 2;
  const h2 = circle.r * circle.r - d2;
  if (h2 < -1e-9) return [];
  const h = Math.sqrt(Math.max(0, h2));
  if (h < 1e-12) return [P(fx, fy)];
  return [P(fx + ux * h, fy + uy * h), P(fx - ux * h, fy - uy * h)];
}

/* TwoCirclesInSquareCanvas.Other(points, p), literally: the first point,
   unless it is within 1 of p, in which case the second. */
function other(points, p) {
  return dist(points[0], p) < 1 ? points[1] : points[0];
}

/* TwoCirclesInSquareCanvas.init() for the suggested 400x300 canvas:
   side = min(W,H)/3, A = (W/5, 3H/5) with integer division. */
function appletInit(width, height) {
  const side = Math.min(width, height) / 3 | 0;
  const ax = width / 5 | 0, ay = (3 * height / 5) | 0;
  const A = P(ax, ay), B = P(ax + side, ay);
  const D = P(ax, ay - side), Dp = P(ax, ay + side);
  const mid = P(ax + side / 2, ay);
  const small = { c: mid, r: side / 2 };
  const big = { c: B, r: side };
  const F0 = P(B.x + side * Math.cos(2.356194490192345), B.y - side * Math.sin(2.356194490192345));
  const E0 = other(intersect(small, B, F0), B);
  return { A, B, D, Dp, mid, small, big, side, F0, E0 };
}

/* TwoCirclesInSquareCanvas.AdjustF(), literally, screen y and all. */
function appletAdjustF(big, B, E) {
  const pts = intersect(big, B, E);
  let idx = 0;
  if (E.y < B.y) { if (pts[0].y > pts[1].y) idx = 1; }
  else if (pts[0].y < pts[1].y) idx = 1;
  return pts[idx];
}

/* TwoCirclesInSquareCanvas.Compute(): T is the AF/small-circle meeting
   that Other() leaves after discarding A. */
function appletT(small, A, F) {
  return other(intersect(small, A, F), A);
}

const applet = appletInit(400, 300);

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start({});
  const g = C.geometry(s);
  check("the board is the applet's suggested 400x300", C.VIEW.width === 400 && C.VIEW.height === 300);
  check("side = min(W,H)/3 = 100 and A = (W/5, 3H/5) = (80,180)",
    C.SIDE === 100 && applet.side === 100 && C.A.x === 80 && C.A.y === 180 && applet.A.x === 80 && applet.A.y === 180);
  check("ABCD is a square of side 100",
    dist(C.A, C.B) === 100 && dist(C.B, C.C) === 100 && dist(C.C, C.D) === 100 && dist(C.D, C.A) === 100);
  check("the small circle has diameter AB and the big one is centred at B through A",
    dist(C.MID, C.A) === 50 && C.SMALL.r === 50 && C.BIG.r === 100 && dist(C.BIG.c, C.A) === 100);
  check("the opening F matches the applet's B + R*(cos 3pi/4, -sin 3pi/4)",
    dist(C.START_F, applet.F0) < 1e-12, `${JSON.stringify(C.START_F)} vs ${JSON.stringify(applet.F0)}`);
  check("the opening E matches the applet's AdjustE() and is (130,130)",
    dist(C.START_E, applet.E0) < 1e-9 && near(C.START_E.x, 130) && near(C.START_E.y, 130));
  check("every opening angle is 22.5° (DAF, EAF, ABT, TBF) or 45° (ABF)",
    near(g.angles.DAF, Math.PI / 8) && near(g.angles.EAF, Math.PI / 8)
    && near(g.angles.ABT, Math.PI / 8) && near(g.angles.TBF, Math.PI / 8)
    && near(g.angles.ABF, Math.PI / 4),
    JSON.stringify(g.angles));
  check("defaults: names and statement on, hint off, not yet explored",
    s.showNames === true && s.showStatement === true && s.showHint === false && s.explored === false);
  check("a drawing is not a game: no result", C.result(s) === null);
  check("the opening status quotes the equality at 22.5°",
    C.describe(s).includes("∠DAF = ∠EAF") && C.describe(s).includes("22.5°"));
}

/* ------------------------------- 2. dragging, clamping, options and reset */

{
  const s = C.start({});
  const dragged = C.move(s, P(400, 40));
  check("dragging marks the picture explored and leaves the old one alone",
    dragged.explored === true && s.explored === false && dist(s.E, dragged.E) > 1);
  check("a dragged E is slid onto the small circle (RestrictToCircle)",
    near(dist(dragged.E, C.MID), 50, 1e-9));
  check("a point offered at the centre is sent back to the start E",
    dist(C.move(s, C.MID).E, C.START_E) < 1e-12);
  const atB = C.move(s, C.B).E;
  check("E offered at B is held EPS_ANGLE short of B, on the offered side",
    near(dist(atB, C.MID), 50, 1e-9) && dist(atB, C.B) > 0.9 && dist(atB, C.B) < 1.1);
  const aboveA = C.move(s, P(81, 170)).E;
  const belowA = C.move(s, P(81, 190)).E;
  check("E offered just past A stays on its own side of AB",
    aboveA.y < C.A.y && belowA.y > C.A.y
    && near(dist(aboveA, C.MID), 50, 1e-9) && near(dist(belowA, C.MID), 50, 1e-9));
  check("an unknown option is refused and changes nothing",
    C.setOption(s, "nonsense", true) === s);
  const hinted = C.setOption(s, "showHint", true);
  check("setting an option keeps E and marks the picture explored",
    dist(hinted.E, s.E) < 1e-12 && hinted.showHint === true && hinted.explored === true);
  check("reset restores E but keeps the options and the explored flag",
    dist(C.reset(hinted).E, s.E) < 1e-12 && C.reset(hinted).showHint === true
    && C.reset(hinted).explored === true);
  const gBelow = C.geometry(C.move(s, P(130, 250)));
  check("below AB the statement point switches from D to Dp (ShowStatement)",
    gBelow.below === true && gBelow.statementPoint === C.Dp && C.geometry(s).statementPoint === C.D);
}

/* --------------------- 3. the page's claims, all round the small circle --- */

let used = 0, upperUsed = 0, lowerUsed = 0;
let onCircles = 0, collinear = 0, matchesApplet = 0, fMatches = 0, appletChecked = 0, nearA = 0, anglesAgree = 0;
let upperEquality = 0, upperChase = 0, upperInside = 0;
let lowerEquality = 0, lowerChase = 0, lowerSupplementary = 0;
let maxErr = 0;
const rand = rng(20261209);
const phis = [];
for (let i = 0; i < 720; i++) phis.push(-Math.PI + (i + 0.5) * 2 * Math.PI / 720);
for (let i = 0; i < 240; i++) phis.push(-Math.PI + rand() * 2 * Math.PI);

for (const phi of phis) {
  if (Math.abs(phi) < C.EPS_ANGLE + 0.002 || Math.abs(phi) > Math.PI - C.EPS_ANGLE - 0.002) continue;
  const E = C.pointOnCircle(C.SMALL, phi);
  const s = { E: E, showNames: true, showStatement: true, showHint: false, explored: true };
  const g = C.geometry(s);
  used++;
  const above = E.y < C.A.y;
  if (above) upperUsed++; else lowerUsed++;

  // Independent angles, by the law of cosines.
  const a = {
    DAF: computeAngle(C.A, C.D, g.F), DpAF: computeAngle(C.A, C.Dp, g.F),
    DAG: computeAngle(C.A, C.D, g.T), DpAG: computeAngle(C.A, C.Dp, g.T),
    EAF: computeAngle(C.A, E, g.F), ABF: computeAngle(C.B, C.A, g.F),
    ABE: computeAngle(C.B, C.A, E), ABT: computeAngle(C.B, C.A, g.T),
    TBF: computeAngle(C.B, g.T, g.F), TBE: computeAngle(C.B, g.T, E),
    TAE: computeAngle(C.A, g.T, E),
  };
  const coreAngles = [g.angles.DAF, g.angles.EAF, g.angles.ABF, g.angles.ABT, g.angles.TBF];
  const testAngles = [a.DAF, a.EAF, a.ABF, a.ABT, a.TBF];
  const worst = Math.max(...coreAngles.map((v, i) => Math.abs(v - testAngles[i])));
  maxErr = Math.max(maxErr, worst);
  if (worst < 1e-9) anglesAgree++;

  // E on the small circle, F on the big one, B-E-F in that order on one ray,
  // T on the small circle and on line AF, away from A.
  if (near(dist(E, C.MID), 50, 1e-9) && near(dist(g.F, C.B), 100, 1e-9)
      && near(dist(g.T, C.MID), 50, 1e-9) && dist(g.T, C.A) > 0.1) onCircles++;
  const cross = (E.x - C.B.x) * (g.F.y - C.B.y) - (E.y - C.B.y) * (g.F.x - C.B.x);
  const crossT = (g.T.x - C.A.x) * (g.F.y - C.A.y) - (g.T.y - C.A.y) * (g.F.x - C.A.x);
  if (Math.abs(cross) < 1e-7 && Math.abs(crossT) < 1e-7
      && dot(sub(g.F, C.B), sub(E, C.B)) > 0) collinear++;

  // The applet's own AdjustF/Compute, transcribed above. F must match
  // everywhere; T only where it is at least 1 unit from A, because inside
  // that distance Other()'s threshold can return A instead of T.
  const appF = appletAdjustF(C.BIG, C.B, E);
  if (dist(g.F, appF) < 1e-8) fMatches++;
  if (dist(g.T, C.A) >= 1) {
    appletChecked++;
    const appT = appletT(C.SMALL, C.A, appF);
    if (dist(g.T, appT) < 1e-8) matchesApplet++;
  } else {
    nearA++;
  }

  // The page's chase, with D above AB and Dp below it.
  const top = above ? a.DAF : a.DpAF;
  const topAG = above ? a.DAG : a.DpAG;
  if (near(top, a.EAF, 1e-9)) { if (above) upperEquality++; else lowerEquality++; }
  const chaseOk = near(2 * top, a.ABF, 1e-9) && near(topAG, a.ABT, 1e-9)
    && near(a.ABT, a.TBF, 1e-9) && near(a.TBE, a.ABT, 1e-9)
    && near(a.TAE, a.TBE, 1e-9) && near(a.ABE, a.ABF, 1e-9)
    && near(a.ABT + a.TBF, a.ABF, 1e-9);
  if (chaseOk) { if (above) upperChase++; else lowerChase++; }
  if (!above && near(a.DAF + a.EAF, Math.PI, 1e-9)) lowerSupplementary++;
  if (above && g.F.x >= C.A.x - 1e-9 && g.F.x <= C.B.x + 1e-9
      && g.F.y >= C.C.y - 1e-9 && g.F.y <= C.A.y + 1e-9) upperInside++;
}

{
  check(`sampled positions all round the small circle (${used})`, used > 900, `${used}`);
  check("E and T lie on the small circle, F on the big one, everywhere", onCircles === used, `${onCircles}/${used}`);
  check("B, E, F are collinear in that order, and A, T, F are collinear", collinear === used, `${collinear}/${used}`);
  check("the core matches the applet's AdjustF at every sampled position",
    fMatches === used, `${fMatches}/${used}`);
  check("the core matches the applet's Compute/Other T wherever T is 1+ from A",
    matchesApplet === appletChecked && appletChecked + nearA === used && nearA > 0,
    `${matchesApplet}/${appletChecked}, ${nearA} within 1 of A`);
  check(`core angles agree with the law of cosines to ${maxErr.toExponential(1)}`,
    anglesAgree === used && maxErr < 1e-9, `${anglesAgree}/${used}`);
  check("page claim: above AB, angle DAF = angle EAF at every position",
    upperEquality === upperUsed && upperUsed > 400, `${upperEquality}/${upperUsed}`);
  check("page chase above AB: 2*DAF = ABF, DAG = ABT, ABT = TBF = GBE = GAE",
    upperChase === upperUsed, `${upperChase}/${upperUsed}`);
  check("F stays inside the square when E is on the inside semicircle",
    upperInside === upperUsed, `${upperInside}/${upperUsed}`);
  check("below AB the equality holds with Dp: angle DpAF = angle EAF",
    lowerEquality === lowerUsed && lowerUsed > 400, `${lowerEquality}/${lowerUsed}`);
  check("below AB the whole chase survives with Dp in place of D",
    lowerChase === lowerUsed, `${lowerChase}/${lowerUsed}`);
  check("honest scope: below AB, angle DAF + angle EAF = 180°, so DAF ≠ EAF there",
    lowerSupplementary === lowerUsed, `${lowerSupplementary}/${lowerUsed}`);

  // AD is tangent to both circles at A: BA and MA both lie along AB, AD is
  // perpendicular to AB, so its distance to B is BA and to MID is MA.
  const distToAD = (p) => Math.abs((p.x - C.A.x) * (C.D.y - C.A.y) - (p.y - C.A.y) * (C.D.x - C.A.x)) / dist(C.A, C.D);
  check("AD is tangent to both circles at A (perpendicular to AB, at radius distance)",
    C.geometry(C.start({})).tangentDot === 0
    && near(distToAD(C.B), C.BIG.r, 1e-12) && near(distToAD(C.MID), C.SMALL.r, 1e-12));

  const above = C.start({});
  const below = C.move(above, P(130, 250));
  check("status above AB names DAF and EAF", C.describe(above).includes("∠DAF = ∠EAF"));
  check("status below AB names D′AF and EAF", C.describe(below).includes("∠D′AF = ∠EAF"));
  const hint = C.describe(C.setOption(above, "showHint", true));
  check("hint status reports BT halving ABF and the equality at A",
    hint.includes("∠ABT = ∠TBF") && hint.includes("∠DAF = ∠EAF"));
  check("the equality still holds after a drag below AB",
    Math.abs(C.geometry(below).angles.DpAF - C.geometry(below).angles.EAF) < 1e-9);
}

done("two-circles-in-square");
