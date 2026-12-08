#!/usr/bin/env node
"use strict";

/*
 * Logic test for through-orthocenter/through-orthocenter-core.js.
 *
 *   node porting/check-through-orthocenter.mjs
 *
 * Verifies:
 *  1. Start state matches ThroughOrthocenterCanvas.init() exactly.
 *  2. Circle projection, withPoint, withAngle, withFlag, and degenerate triangles.
 *  3. Independent second transcription of ThroughOrthocenterCanvas.Draw()
 *     across 120 diverse configurations (acute, right, obtuse, isosceles,
 *     equilateral, scalene, P on all three arcs, P at vertices and antipodes).
 *  4. Every geometric claim and proof step on the original cut-the-knot page:
 *     - Main theorem: Pa, Pb, Pc, and H are always collinear.
 *     - Wallace-Simson line: Ta, Tb, Tc are always collinear.
 *     - Homothety (P, 2): Pa, Pb, Pc are images of Ta, Tb, Tc under dilation
 *       by 2 from P, so reflection line PaPbPc is parallel to TaTbTc.
 *     - Reflections Ka, Kb, Kc of H in the sides lie on the circumcircle.
 *     - Cyclic quadrilateral PTaTbC (circle with diameter PC).
 *     - Proof angle identities (1)-(4) in directed angles mod 180 deg, and
 *       reflection symmetry of HPb and KbP across AC.
 *     - Corollary: the Simson line always bisects PH at T = midpoint(P, H).
 *     - Edge cases: right triangles, obtuse triangles, and P coinciding with
 *       a triangle vertex.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("through-orthocenter/through-orthocenter-core.js", "ThroughOrthocenterCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const nearPt = (p, q, tol = 1e-7) => dist(p, q) <= tol;

/** Shortest angular difference modulo 180 degrees. */
function angleDiffMod180(a, b) {
  let d = Math.abs(((a - b) % 180 + 180) % 180);
  if (d > 90) d = 180 - d;
  return d;
}

/** Directed angle mod 180 deg from line(v, p) to line(v, q). */
function dirAngle180(v, p, q) {
  const a1 = Math.atan2(p.y - v.y, p.x - v.x);
  const a2 = Math.atan2(q.y - v.y, q.x - v.x);
  return ((((a2 - a1) * 180) / Math.PI) % 180 + 180) % 180;
}

/** Perpendicular distance from p to line(a, b). */
function ptToLineDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-12) return 0;
  return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
}

/* ------------------------------------------- 1. start, projection, flags */

{
  const s = C.start();
  equal("start angles match ThroughOrthocenterCanvas.init()", s.angles, {
    A: -1.6,
    B: -4.0,
    C: -0.2,
    P: -2.0,
  });
  equal("circumcircle center is (200, 150)", C.CENTER, { x: 200, y: 150 });
  equal("circumcircle radius is 60 (min(400,300)/5)", C.RADIUS, 60);
  check("all five checkboxes start unchecked (matching constructor)",
    s.showNames === false &&
    s.showAltitudes === false &&
    s.showSimson === false &&
    s.showHalvedSegment === false &&
    s.showHint === false);

  const proj = C.projectToCircle({ x: 320, y: 150 });
  check("projectToCircle projects onto circle of radius 60", nearPt(proj, { x: 260, y: 150 }, 1e-9));

  const moved = C.withPoint(s, "P", { x: 200, y: 300 });
  check("withPoint moves P onto bottom of circle", near(moved.angles.P, Math.PI / 2, 1e-9));
  equal("withPoint ignores unknown point name", C.withPoint(s, "Z", { x: 0, y: 0 }), s);

  const flagged = C.withFlag(C.withFlag(s, "showHint", true), "showSimson", true);
  check("withFlag toggles showHint and showSimson", flagged.showHint === true && flagged.showSimson === true);
  equal("withFlag ignores unknown flag", C.withFlag(s, "bogus", true), s);

  // Degenerate: two triangle vertices coincide
  const dup = C.withAngle(s, "B", s.angles.A);
  check("coincident triangle vertices return valid = false", C.compute(dup).valid === false);
}

/* --------------------- 2. independent second transcription of the applet */

/**
 * Independent transcription using unit-vector perpendicular projection and the
 * circumcenter vector identity H = O + (A - O) + (B - O) + (C - O), calling no
 * helper on ThroughOrthocenterCore.
 */
function referenceCompute(angles) {
  const O = { x: 200, y: 150 };
  const R = 60;
  const pt = (a) => ({ x: O.x + R * Math.cos(a), y: O.y + R * Math.sin(a) });
  const A = pt(angles.A);
  const B = pt(angles.B);
  const Cpt = pt(angles.C);
  const P = pt(angles.P);

  const projFoot = (p, u, v) => {
    const len = dist(u, v);
    const ux = (v.x - u.x) / len;
    const uy = (v.y - u.y) / len;
    const s = (p.x - u.x) * ux + (p.y - u.y) * uy;
    return { x: u.x + s * ux, y: u.y + s * uy };
  };
  const refl = (p, m) => ({ x: 2 * m.x - p.x, y: 2 * m.y - p.y });

  const Ha = projFoot(A, B, Cpt);
  const Hb = projFoot(B, A, Cpt);
  const Hc = projFoot(Cpt, B, A);
  const H = {
    x: O.x + (A.x - O.x) + (B.x - O.x) + (Cpt.x - O.x),
    y: O.y + (A.y - O.y) + (B.y - O.y) + (Cpt.y - O.y),
  };

  const Ka = refl(H, Ha);
  const Kb = refl(H, Hb);
  const Kc = refl(H, Hc);

  const Ta = projFoot(P, B, Cpt);
  const Tb = projFoot(P, A, Cpt);
  const Tc = projFoot(P, B, A);

  const Pa = refl(P, Ta);
  const Pb = refl(P, Tb);
  const Pc = refl(P, Tc);

  const T = { x: (P.x + H.x) / 2, y: (P.y + H.y) / 2 };

  return { A, B, C: Cpt, P, Ha, Hb, Hc, H, Ka, Kb, Kc, Ta, Tb, Tc, Pa, Pb, Pc, T };
}

/* --------------------- 3. build 120 diverse configurations */

const configs = [
  // Default starting configuration from init()
  { name: "default", angles: { A: -1.6, B: -4.0, C: -0.2, P: -2.0 } },
  // Equilateral triangle, P at various positions
  { name: "equilateral-1", angles: { A: -Math.PI / 2, B: Math.PI / 6, C: (5 * Math.PI) / 6, P: 0.3 } },
  { name: "equilateral-2", angles: { A: -Math.PI / 2, B: Math.PI / 6, C: (5 * Math.PI) / 6, P: Math.PI / 2 } },
  // Right triangle (angle at C is 90 deg because AB is a diameter)
  { name: "right-at-C", angles: { A: 0, B: Math.PI, C: -Math.PI / 3, P: 0.7 } },
  // Right triangle (angle at A is 90 deg)
  { name: "right-at-A", angles: { A: 0.4, B: -Math.PI / 2, C: Math.PI / 2, P: 2.3 } },
  // Strongly obtuse triangle (H far outside the circumcircle)
  { name: "obtuse-1", angles: { A: -1.8, B: -1.2, C: -0.7, P: 1.5 } },
  { name: "obtuse-2", angles: { A: 0.1, B: 0.5, C: 1.0, P: -2.4 } },
  // Isosceles acute
  { name: "isosceles", angles: { A: -Math.PI / 2, B: 0.5, C: Math.PI - 0.5, P: -0.8 } },
  // P coinciding with vertices A, B, C
  { name: "P-at-A", angles: { A: -1.6, B: -4.0, C: -0.2, P: -1.6 } },
  { name: "P-at-B", angles: { A: -1.6, B: -4.0, C: -0.2, P: -4.0 } },
  { name: "P-at-C", angles: { A: -1.6, B: -4.0, C: -0.2, P: -0.2 } },
  // P antipodal to A (so Simson line is side BC? No, antipode of A gives perpendiculars at B and C!)
  { name: "P-antipode-A", angles: { A: -1.6, B: -4.0, C: -0.2, P: -1.6 + Math.PI } },
];

// Add 108 deterministic pseudo-random configurations covering all arcs and shapes.
let seed = 1337;
const nextRand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 0x100000000;
};
while (configs.length < 120) {
  const a = (nextRand() * 2 - 1) * Math.PI;
  const b = a + 0.35 + nextRand() * 2.2;
  const c = b + 0.35 + nextRand() * 2.2;
  if (Math.abs(Math.sin((c - a) / 2)) < 0.12) continue;
  const p = (nextRand() * 2 - 1) * Math.PI;
  configs.push({ name: "rand-" + configs.length, angles: { A: a, B: b, C: c, P: p } });
}

/* --------------------- 4. run exhaustive checks over all 120 configs */

let matchRef = true;
let collinearOK = true;
let simsonOK = true;
let homothetyOK = true;
let reflHOnCircleOK = true;
let cyclicPTaTbCOK = true;
let reflHPbKbPOK = true;
let proofEq1OK = true;
let proofEq2OK = true;
let proofEq3OK = true;
let proofEq4OK = true;
let parallelOK = true;
let corollaryOK = true;

for (const cfg of configs) {
  const s = { ...C.start(), angles: cfg.angles };
  const g = C.compute(s);
  const r = referenceCompute(cfg.angles);

  if (!g.valid) {
    matchRef = false;
    continue;
  }

  // Compare every computed point against the independent reference.
  for (const key of ["A", "B", "C", "P", "Ha", "Hb", "Hc", "H", "Ka", "Kb", "Kc", "Ta", "Tb", "Tc", "Pa", "Pb", "Pc", "T"]) {
    if (!nearPt(g[key], r[key], 1e-6)) matchRef = false;
  }

  // Main theorem: Pa, Pb, Pc, and H are collinear.
  if (g.reflectionError > 1e-7) collinearOK = false;

  // Simson line: Ta, Tb, Tc, and T are collinear.
  if (g.simsonError > 1e-7) simsonOK = false;

  // Homothety centered at P with ratio 2: Pa = P + 2(Ta - P), etc.
  for (const [Ppt, Tpt] of [[g.Pa, g.Ta], [g.Pb, g.Tb], [g.Pc, g.Tc]]) {
    const expected = { x: g.P.x + 2 * (Tpt.x - g.P.x), y: g.P.y + 2 * (Tpt.y - g.P.y) };
    if (!nearPt(Ppt, expected, 1e-8)) homothetyOK = false;
  }

  // Reflections Ka, Kb, Kc of H in the sides lie on the circumcircle.
  for (const K of [g.Ka, g.Kb, g.Kc]) {
    if (!near(dist(K, C.CENTER), C.RADIUS, 1e-6)) reflHOnCircleOK = false;
  }

  // Cyclic quad PTaTbC: Ta and Tb lie on the circle with diameter PC.
  const midPC = { x: (g.P.x + g.C.x) / 2, y: (g.P.y + g.C.y) / 2 };
  const radPC = dist(g.P, g.C) / 2;
  if (!near(dist(g.Ta, midPC), radPC, 1e-6) || !near(dist(g.Tb, midPC), radPC, 1e-6)) {
    cyclicPTaTbCOK = false;
  }

  // Reflection symmetry: HPb is the reflection of KbP across AC (so |HPb| = |KbP|
  // and midpoint of HKb and midpoint of PPb both lie on line AC).
  if (!near(dist(g.H, g.Pb), dist(g.Kb, g.P), 1e-6)) reflHPbKbPOK = false;
  const midHKb = { x: (g.H.x + g.Kb.x) / 2, y: (g.H.y + g.Kb.y) / 2 };
  const midPPb = { x: (g.P.x + g.Pb.x) / 2, y: (g.P.y + g.Pb.y) / 2 };
  if (ptToLineDist(midHKb, g.A, g.C) > 1e-6 || ptToLineDist(midPPb, g.A, g.C) > 1e-6) {
    reflHPbKbPOK = false;
  }

  // Proof equations (1)-(4) in directed angles mod 180 deg, when all rays are non-degenerate.
  const nonDeg =
    dist(g.Ta, g.Tb) > 1e-3 &&
    dist(g.Tb, g.P) > 1e-3 &&
    dist(g.Ta, g.C) > 1e-3 &&
    dist(g.C, g.P) > 1e-3 &&
    dist(g.B, g.Kb) > 1e-3 &&
    dist(g.Kb, g.P) > 1e-3 &&
    dist(g.H, g.Kb) > 1e-3 &&
    dist(g.H, g.Pb) > 1e-3 &&
    dist(g.H, g.Hb) > 1e-3;
  if (nonDeg) {
    // (1) ∠(TaTb, TbP) = ∠(TaC, CP)
    const aTaTbP = dirAngle180(g.Tb, g.Ta, g.P);
    const aTaCP = dirAngle180(g.C, g.Ta, g.P);
    if (angleDiffMod180(aTaTbP, aTaCP) > 1e-4) proofEq1OK = false;

    // (2) ∠(BKb, KbP) = ∠(PbH, HKb)  (reflection in AC reverses orientation)
    const aBKbP = dirAngle180(g.Kb, g.B, g.P);
    const aPbHKb = dirAngle180(g.H, g.Pb, g.Kb);
    if (angleDiffMod180(aBKbP, aPbHKb) > 1e-4) proofEq2OK = false;

    // (3) ∠(BKb, KbP) = ∠(BC, CP)  (inscribed angles subtending arc BP)
    const aBCP = dirAngle180(g.C, g.B, g.P);
    if (angleDiffMod180(aBKbP, aBCP) > 1e-4) proofEq3OK = false;

    // (4) ∠(TaTb, TbP) = ∠(PbH, HHb)  =>  HPb || TaTb
    const aPbHHb = dirAngle180(g.H, g.Pb, g.Hb);
    if (angleDiffMod180(aTaTbP, aPbHHb) > 1e-4) proofEq4OK = false;

    // Direct check that HPb is parallel to TaTb.
    const cross =
      (g.Pb.x - g.H.x) * (g.Tb.y - g.Ta.y) -
      (g.Pb.y - g.H.y) * (g.Tb.x - g.Ta.x);
    const norm = dist(g.H, g.Pb) * dist(g.Ta, g.Tb);
    if (Math.abs(cross) / norm > 1e-6) parallelOK = false;
  }

  // Corollary: Simson line bisects PH at T = midpoint(P, H).
  if (
    !near(g.distances.pt, g.distances.th, 1e-7) ||
    !near(g.distances.pt * 2, g.distances.ph, 1e-7) ||
    ptToLineDist(g.T, g.simsonSpan[0], g.simsonSpan[1]) > 1e-7
  ) {
    corollaryOK = false;
  }
}

check("independent second transcription matches core on all 120 configs", matchRef);
check("Main theorem: Pa, Pb, Pc, and H are collinear on all 120 configs", collinearOK);
check("Simson line: Ta, Tb, Tc, and T are collinear on all 120 configs", simsonOK);
check("Homothety (P, 2) maps Ta, Tb, Tc to Pa, Pb, Pc on all 120 configs", homothetyOK);
check("Reflections Ka, Kb, Kc of H in the sides lie on the circumcircle", reflHOnCircleOK);
check("Claim (1) setup: quadrilateral PTaTbC is cyclic (diameter PC)", cyclicPTaTbCOK);
check("Claim (2) setup: HPb is the reflection of KbP across AC", reflHPbKbPOK);
check("Proof equation (1): directed ∠(TaTb, TbP) = ∠(TaC, CP)", proofEq1OK);
check("Proof equation (2): directed ∠(BKb, KbP) = ∠(PbH, HKb)", proofEq2OK);
check("Proof equation (3): directed ∠(BKb, KbP) = ∠(BC, CP)", proofEq3OK);
check("Proof equation (4): directed ∠(TaTb, TbP) = ∠(PbH, HHb)", proofEq4OK);
check("Consequence: HPb is parallel to the Simson line TaTb", parallelOK);
check("Corollary: Simson line bisects segment PH at midpoint T", corollaryOK);

/* --------------------- 5. explicit edge-case checks */

{
  // Right triangle at C: H must coincide with C.
  const rightC = C.compute({ ...C.start(), angles: { A: 0, B: Math.PI, C: -Math.PI / 3, P: 0.7 } });
  check("right triangle at C has orthocenter H = C", nearPt(rightC.H, rightC.C, 1e-6));

  // P at vertex A: Simson line is altitude A-Ha, and Pa, Pb, Pc, H all lie on A-Ha.
  const pAtA = C.compute({ ...C.start(), angles: { A: -1.6, B: -4.0, C: -0.2, P: -1.6 } });
  check("when P = A, Pb = Pc = A and Pa, H lie on altitude A-Ha",
    nearPt(pAtA.Pb, pAtA.A, 1e-6) &&
    nearPt(pAtA.Pc, pAtA.A, 1e-6) &&
    pAtA.reflectionError < 1e-7 &&
    pAtA.simsonError < 1e-7);
}

done("through-orthocenter");
