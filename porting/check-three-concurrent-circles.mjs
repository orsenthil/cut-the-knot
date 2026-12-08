#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-concurrent-circles/three-concurrent-circles-core.js.
 *
 *   node porting/check-three-concurrent-circles.mjs
 *
 * 1. State, starting configuration, horizontal coupling of B/C/D (UpgradePoints),
 *    checkbox dependencies (midpoints requires hint), JSON round-trip, and all
 *    four NoDraw degeneracy guards from Compute().
 * 2. Independent second transcription of the applet's geometry (circumcenter
 *    via 2x2 perpendicular-bisector system instead of the determinant formula,
 *    radius from one vertex instead of the 3-vertex average, collinear span via
 *    1D projection) compared against the core across a systematic grid and
 *    seeded random configurations covering all 6 orderings of B, C, D and A
 *    above and below line BCD.
 * 3. Exhaustive check of every claim on the cut-the-knot page:
 *    - A, O1, O2, O3 are always concyclic.
 *    - In the unmodified initial diagram, ∠AO2B = 2∠ADB and
 *      ∠AO2O1 = ∠AO3O1 = ∠ADB.
 *    - Across all configurations, ∠AO2O1 and ∠AO3O1 are each equal or
 *      supplementary to ∠ADB, and both equal and supplementary cases occur.
 *    - Book's claim: △ACD ~ △AO1O2 (and △ABD ~ △AO1O3, △ABC ~ △AO2O3).
 *    - Nathan Bowler's Simson-Wallace converse observation: midpoints Mb, Mc,
 *      Md of AB, AC, AD are the feet of the perpendiculars from A to the sides
 *      of △O1O2O3, and lie on a line parallel to BCD at y = (A.y + B.y) / 2.
 */

import { loadCore, check, equal, rng, done } from "./lib/load-core.mjs";

const C = loadCore("three-concurrent-circles/three-concurrent-circles-core.js", "ThreeConcurrentCirclesCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (label, a, b, tol) => check(label, a && b && dist(a, b) <= tol,
  a && b ? `${JSON.stringify(a)} vs ${JSON.stringify(b)}` : "missing point");
const closeNum = (label, a, b, tol) => check(label, Number.isFinite(a) && Math.abs(a - b) <= tol, `${a} vs ${b}`);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("start: A from init()", s.A, { x: 160, y: 60 });
  equal("start: B from init()", s.B, { x: 80, y: 240 });
  equal("start: C from init()", s.C, { x: 200, y: 240 });
  equal("start: D from init()", s.D, { x: 320, y: 240 });
  equal("start: three checkboxes are off", [s.showNames, s.showHint, s.showMidpoints], [false, false, false]);

  // Moving A only moves A and clamps to canvas margins.
  const movedA = C.withPoint(s, "A", { x: -50, y: 999 });
  equal("A is clamped to canvas", movedA.A, { x: 4, y: 296 });
  equal("moving A leaves B, C, D untouched", [movedA.B, movedA.C, movedA.D], [s.B, s.C, s.D]);

  // Moving B, C, or D vertically moves the whole horizontal line BCD (UpgradePoints).
  const movedB = C.withPoint(s, "B", { x: 55, y: 190 });
  equal("moving B sets B and drags C.y, D.y to B.y", [movedB.B, movedB.C, movedB.D],
    [{ x: 55, y: 190 }, { x: 200, y: 190 }, { x: 320, y: 190 }]);
  const movedC = C.withPoint(s, "C", { x: 215, y: 210 });
  equal("moving C sets C and drags B.y, D.y to C.y", [movedC.B, movedC.C, movedC.D],
    [{ x: 80, y: 210 }, { x: 215, y: 210 }, { x: 320, y: 210 }]);
  const movedD = C.withPoint(s, "D", { x: 450, y: -10 });
  equal("moving D clamps and drags B.y, C.y to D.y", [movedD.B, movedD.C, movedD.D],
    [{ x: 80, y: 4 }, { x: 200, y: 4 }, { x: 396, y: 4 }]);
  check("unknown point name is refused", C.withPoint(s, "E", { x: 10, y: 10 }) === s);

  // Checkbox rules matching ThreeConcurrentCirclesPanel.itemStateChanged().
  const withNames = C.withFlag(s, "showNames", true);
  check("showNames toggles on", withNames.showNames === true && s.showNames === false);
  const midBlocked = C.withFlag(s, "showMidpoints", true);
  check("showMidpoints stays off while showHint is off", midBlocked.showMidpoints === false);
  const withHint = C.withFlag(s, "showHint", true);
  const withBoth = C.withFlag(withHint, "showMidpoints", true);
  check("showMidpoints turns on when showHint is on", withBoth.showHint === true && withBoth.showMidpoints === true);
  const hintOff = C.withFlag(withBoth, "showHint", false);
  check("turning showHint off also clears showMidpoints", hintOff.showHint === false && hintOff.showMidpoints === false);
  check("unknown flag is refused", C.withFlag(s, "showMagic", true) === s);

  // JSON round-trip.
  const restored = JSON.parse(JSON.stringify(withBoth));
  const g1 = C.compute(withBoth), g2 = C.compute(restored);
  check("JSON position round-trips", !g1.noDraw && !g2.noDraw && dist(g1.circleO.center, g2.circleO.center) < 1e-12);

  // All four NoDraw degeneracy conditions from Compute().
  check("NoDraw when |A.y - B.y| < 1", C.compute({ ...s, A: { x: 160, y: 240.5 } }).noDraw === true);
  check("NoDraw when |B.x - C.x| < 1", C.compute({ ...s, C: { x: 80.5, y: 240 } }).noDraw === true);
  check("NoDraw when |C.x - D.x| < 1", C.compute({ ...s, D: { x: 200.5, y: 240 } }).noDraw === true);
  check("NoDraw when |D.x - B.x| < 1", C.compute({ ...s, D: { x: 80.4, y: 240 } }).noDraw === true);
}

/* ------------------------------ 2. independent transcription of Compute() */

// Circumcenter via intersection of two perpendicular bisectors (2x2 linear system).
function circum2(a, b, c) {
  const ux = b.x - a.x, uy = b.y - a.y;
  const vx = c.x - a.x, vy = c.y - a.y;
  const det = ux * vy - uy * vx;
  if (Math.abs(det) < 1e-9) return null;
  const k1 = (ux * (a.x + b.x) + uy * (a.y + b.y)) / 2;
  const k2 = (vx * (a.x + c.x) + vy * (a.y + c.y)) / 2;
  return { x: (k1 * vy - k2 * uy) / det, y: (ux * k2 - vx * k1) / det };
}

function circle2(a, b, c) {
  const center = circum2(a, b, c);
  return center ? { center, radius: dist(center, a) } : null;
}

// Foot of perpendicular using unit vector projection.
function foot2(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  if (len < 1e-9) return null;
  const ux = dx / len, uy = dy / len;
  const t = (p.x - a.x) * ux + (p.y - a.y) * uy;
  return { x: a.x + ux * t, y: a.y + uy * t };
}

// Collinear span via 1D projection onto the axis with larger spread.
function span2(p, q, r) {
  const pts = [p, q, r];
  const dx = Math.max(p.x, q.x, r.x) - Math.min(p.x, q.x, r.x);
  const dy = Math.max(p.y, q.y, r.y) - Math.min(p.y, q.y, r.y);
  const sorted = pts.slice().sort((u, v) => (dx >= dy ? u.x - v.x : u.y - v.y));
  return { p: sorted[0], q: sorted[2] };
}

function sameSegment(s1, s2, tol) {
  return (dist(s1.p, s2.p) <= tol && dist(s1.q, s2.q) <= tol) ||
         (dist(s1.p, s2.q) <= tol && dist(s1.q, s2.p) <= tol);
}

function triAngles(p, q, r) {
  return [C.angle(p, q, r), C.angle(q, p, r), C.angle(r, p, q)].sort((a, b) => a - b);
}

function independent(A, B, Cc, D) {
  if (Math.abs(A.y - B.y) < 1 || Math.abs(B.x - Cc.x) < 1 ||
      Math.abs(Cc.x - D.x) < 1 || Math.abs(D.x - B.x) < 1) {
    return null;
  }
  const cABC = circle2(A, B, Cc);
  const cABD = circle2(A, B, D);
  const cACD = circle2(A, Cc, D);
  if (!cABC || !cABD || !cACD) return null;
  const O1 = cABC.center, O2 = cABD.center, O3 = cACD.center;
  const cO = circle2(O1, O2, O3);
  if (!cO) return null;
  const Mb = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const Mc = { x: (A.x + Cc.x) / 2, y: (A.y + Cc.y) / 2 };
  const Md = { x: (A.x + D.x) / 2, y: (A.y + D.y) / 2 };
  return {
    cABC, cABD, cACD, cO, O1, O2, O3, Mb, Mc, Md,
    hintSpans: { ab: span2(Mb, O1, O2), ac: span2(Mc, O1, O3), ad: span2(Md, O3, O2) },
  };
}

// Build a thorough test suite:
// (a) All 6 orderings of B, C, D across a grid of A positions (above & below BCD)
// (b) 800 seeded random configurations across the full 400x300 canvas.
const cases = [];
const perms = [
  [80, 200, 320], [80, 320, 200], [200, 80, 320],
  [200, 320, 80], [320, 80, 200], [320, 200, 80],
];
for (const [bx, cx, dx] of perms) {
  for (let ax = 30; ax <= 370; ax += 68) {
    for (const ay of [35, 110, 210, 275]) {
      const yLine = 170;
      cases.push({ A: { x: ax, y: ay }, B: { x: bx, y: yLine }, C: { x: cx, y: yLine }, D: { x: dx, y: yLine } });
    }
  }
}
const next = rng(184);
for (let i = 0; i < 800; i++) {
  const yLine = 20 + next() * 260;
  let ay = 20 + next() * 260;
  if (Math.abs(ay - yLine) < 5) ay = yLine > 150 ? yLine - 30 : yLine + 30;
  const xs = [20 + next() * 360, 20 + next() * 360, 20 + next() * 360];
  if (Math.abs(xs[0] - xs[1]) < 4 || Math.abs(xs[1] - xs[2]) < 4 || Math.abs(xs[0] - xs[2]) < 4) continue;
  cases.push({
    A: { x: 20 + next() * 360, y: ay },
    B: { x: xs[0], y: yLine },
    C: { x: xs[1], y: yLine },
    D: { x: xs[2], y: yLine },
  });
}

let compared = 0;
let ao2EqualCount = 0, ao2SuppCount = 0;
let ao3EqualCount = 0, ao3SuppCount = 0;
let aboveCount = 0, belowCount = 0;

for (let i = 0; i < cases.length; i++) {
  const { A, B, C: Cc, D } = cases[i];
  const ref = independent(A, B, Cc, D);
  if (!ref) continue;
  const r = C.compute({ ...C.start(), A, B, C: Cc, D });
  check(`case ${i}: core draws valid configuration`, !r.noDraw);

  const scale = Math.max(
    1, r.circleABC.radius, r.circleABD.radius, r.circleACD.radius, r.circleO.radius
  );
  const tol = 1e-6 * scale;
  compared++;
  if (A.y < B.y) aboveCount++; else belowCount++;

  // Compare core against independent transcription.
  close(`case ${i}: O1`, r.O1, ref.O1, tol);
  close(`case ${i}: O2`, r.O2, ref.O2, tol);
  close(`case ${i}: O3`, r.O3, ref.O3, tol);
  close(`case ${i}: circleO center`, r.circleO.center, ref.cO.center, tol);
  closeNum(`case ${i}: circleABC radius`, r.circleABC.radius, ref.cABC.radius, tol);
  closeNum(`case ${i}: circleABD radius`, r.circleABD.radius, ref.cABD.radius, tol);
  closeNum(`case ${i}: circleACD radius`, r.circleACD.radius, ref.cACD.radius, tol);
  closeNum(`case ${i}: circleO radius`, r.circleO.radius, ref.cO.radius, tol);
  check(`case ${i}: hint span AB matches`, sameSegment(r.hintSpans.ab, ref.hintSpans.ab, tol));
  check(`case ${i}: hint span AC matches`, sameSegment(r.hintSpans.ac, ref.hintSpans.ac, tol));
  check(`case ${i}: hint span AD matches`, sameSegment(r.hintSpans.ad, ref.hintSpans.ad, tol));

  // Page Claim 1: A, O1, O2, O3 are always concyclic.
  check(`case ${i}: A lies on circumcircle of O1O2O3`, r.concyclicError <= tol,
    `err=${r.concyclicError}, tol=${tol}`);

  // Page Claim 3: ∠AO3O1 = ∠ADB always (since △AO1O3 ~ △ABD), while ∠AO2O1 = ∠ADC
  // always (since △AO1O2 ~ △ACD), which equals ∠ADB when B and C are on the same
  // side of D and is supplementary (π - ∠ADB) when D lies between B and C.
  const angTol = 1e-5;
  const dBetweenBC = (B.x < D.x && D.x < Cc.x) || (Cc.x < D.x && D.x < B.x);
  const eq2 = Math.abs(r.angles.AO2O1 - r.angles.ADB) <= angTol;
  const sup2 = Math.abs(r.angles.AO2O1 + r.angles.ADB - Math.PI) <= angTol;
  check(`case ${i}: ∠AO2O1 matches ∠ADB when D is outside BC, else π - ∠ADB`,
    dBetweenBC ? sup2 : eq2,
    `dBetweenBC=${dBetweenBC}, AO2O1=${r.angles.AO2O1}, ADB=${r.angles.ADB}`);
  if (eq2) ao2EqualCount++;
  if (sup2) ao2SuppCount++;

  const eq3 = Math.abs(r.angles.AO3O1 - r.angles.ADB) <= angTol;
  check(`case ${i}: ∠AO3O1 always equals ∠ADB`, eq3,
    `AO3O1=${r.angles.AO3O1}, ADB=${r.angles.ADB}`);
  if (eq3) ao3EqualCount++; else ao3SuppCount++;

  // Page Claim 4 (Book's claim): △ACD ~ △AO1O2 (and the other two pairs).
  const aACD = triAngles(A, Cc, D), aAO1O2 = triAngles(A, r.O1, r.O2);
  check(`case ${i}: triangle ACD is similar to triangle AO1O2`,
    aACD.every((v, k) => Math.abs(v - aAO1O2[k]) <= 1e-4));

  // Page Claim 5 (Nathan Bowler's Simson-Wallace converse observation):
  // Mb, Mc, Md are the feet of the perpendiculars from A to O1O2, O1O3, O2O3
  // and lie on the horizontal line y = (A.y + B.y) / 2 parallel to BCD.
  close(`case ${i}: Mb is foot of A on O1O2`, r.Mb, foot2(A, r.O1, r.O2), tol);
  close(`case ${i}: Mc is foot of A on O1O3`, r.Mc, foot2(A, r.O1, r.O3), tol);
  close(`case ${i}: Md is foot of A on O2O3`, r.Md, foot2(A, r.O2, r.O3), tol);
  const simsonY = (A.y + B.y) / 2;
  closeNum(`case ${i}: Mb on line parallel to BCD`, r.Mb.y, simsonY, 1e-9);
  closeNum(`case ${i}: Mc on line parallel to BCD`, r.Mc.y, simsonY, 1e-9);
  closeNum(`case ${i}: Md on line parallel to BCD`, r.Md.y, simsonY, 1e-9);
}

/* ------------------------------------------------ 3. exact page claims */

{
  const s = C.start();
  const g = C.compute(s);
  const angTol = 1e-9;

  // On the unmodified starting diagram, ∠AO2B = 2∠ADB and ∠AO2O1 = ∠AO3O1 = ∠ADB.
  const angAO2B = C.angle(g.O2, g.A, g.B);
  closeNum("initial diagram: ∠AO2B = 2∠ADB", angAO2B, 2 * g.angles.ADB, angTol);
  closeNum("initial diagram: ∠AO2O1 = ∠ADB", g.angles.AO2O1, g.angles.ADB, angTol);
  closeNum("initial diagram: ∠AO3O1 = ∠ADB", g.angles.AO3O1, g.angles.ADB, angTol);
  closeNum("initial diagram: A lies on circumcircle of O1O2O3", g.concyclicError, 0, 1e-9);

  // Confirm all three similarity pairs hold on the initial diagram too.
  const aABD = triAngles(g.A, g.B, g.D), aAO1O3 = triAngles(g.A, g.O1, g.O3);
  const aABC = triAngles(g.A, g.B, g.C), aAO2O3 = triAngles(g.A, g.O2, g.O3);
  check("initial diagram: △ABD ~ △AO1O3", aABD.every((v, k) => Math.abs(v - aAO1O3[k]) <= 1e-9));
  check("initial diagram: △ABC ~ △AO2O3", aABC.every((v, k) => Math.abs(v - aAO2O3[k]) <= 1e-9));

  // Confirm broad coverage and that both equal and supplementary angle cases occur.
  check("tested hundreds of configurations", compared > 800, `compared=${compared}`);
  check("tested A both above and below line BCD", aboveCount > 200 && belowCount > 200);
  check("∠AO2O1 equals ∠ADB in some configurations and is supplementary in others",
    ao2EqualCount > 100 && ao2SuppCount > 100, `eq=${ao2EqualCount}, supp=${ao2SuppCount}`);
  check("∠AO3O1 equals ∠ADB across every tested configuration",
    ao3EqualCount === compared && ao3SuppCount === 0, `eq=${ao3EqualCount}, supp=${ao3SuppCount}`);

  // GetCircle averages three distances from the circumcenter; verify it equals the exact radius.
  closeNum("GetCircle averaged radius matches exact circumradius",
    g.circleO.radius, dist(g.circleO.center, g.O1), 1e-9);
}

done("three-concurrent-circles");
