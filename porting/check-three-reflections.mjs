#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-reflections/three-reflections-core.js.
 *
 *   node porting/check-three-reflections.mjs
 *
 * Checks the start state, clamping, flags, degenerate triangles, an
 * independent second transcription of ThreeReflectionsCanvas.Compute() across
 * 80 diverse triangles (acute, right, obtuse, isosceles, equilateral, scalene,
 * b > c, b < c, and D outside segment BC), and every geometric and angle-chase
 * claim on the original cut-the-knot page (including the case distinction
 * between b > c and b < c, the page's typo for angle IDB, and the boundary
 * where D coincides with B or lies outside segment BC).
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("three-reflections/three-reflections-core.js", "ThreeReflectionsCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const nearPt = (p, q, tol = 1e-7) => dist(p, q) <= tol;
const ptToLineDist = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  return Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / len;
};

/* ------------------------------------------- 1. start, clamping, flags, edge */

{
  const s = C.start();
  equal("start A matches init() (240, 60)", s.V[0], { x: 240, y: 60 });
  equal("start B matches init() (100, 240)", s.V[1], { x: 100, y: 240 });
  equal("start C matches init() (300, 240)", s.V[2], { x: 300, y: 240 });
  check("start flags are booleans",
    typeof s.showNames === "boolean" &&
    typeof s.showConstruction === "boolean" &&
    typeof s.showStatement === "boolean" &&
    typeof s.showHint === "boolean");

  const clamped = C.withPoint(s, "A", { x: -50, y: 999 });
  equal("withPoint clamps A inside applet margin", clamped.V[0], { x: 4, y: 296 });
  equal("withPoint ignores unknown point name", C.withPoint(s, "Z", { x: 10, y: 10 }), s);

  const toggled = C.withFlag(C.withFlag(s, "showHint", true), "showNames", false);
  check("withFlag toggles showHint and showNames", toggled.showHint === true && toggled.showNames === false);
  equal("withFlag ignores unknown flag", C.withFlag(s, "bogus", true), s);

  const flat = { ...s, V: [{ x: 50, y: 150 }, { x: 200, y: 150 }, { x: 350, y: 150 }] };
  check("collinear triangle returns valid = false", C.compute(flat).valid === false);

  const dup = { ...s, V: [{ x: 100, y: 100 }, { x: 100, y: 100 }, { x: 250, y: 200 }] };
  check("coincident vertices return valid = false", C.compute(dup).valid === false);
}

/* --------------------- 2. independent second transcription of the applet */

/**
 * Literal transcription of ThreeReflectionsCanvas.Compute() using independent
 * vector algebra (unit-vector projection/reflection and perpendicular-bisector
 * circumcenter) rather than calling any helper on ThreeReflectionsCore.
 */
function appletComputeRef(A, B, Cpt) {
  const a = dist(B, Cpt), b = dist(A, Cpt), c = dist(A, B);
  const perim = a + b + c;
  const I = {
    x: (a * A.x + b * B.x + c * Cpt.x) / perim,
    y: (a * A.y + b * B.y + c * Cpt.y) / perim,
  };
  // Angle bisector AI meets BC at L: BL / LC = c / b.
  const L = {
    x: (b * B.x + c * Cpt.x) / (b + c),
    y: (b * B.y + c * Cpt.y) / (b + c),
  };
  // Unit vector along BC.
  const ux = (Cpt.x - B.x) / a, uy = (Cpt.y - B.y) / a;
  const bx = (I.x - B.x) * ux + (I.y - B.y) * uy;
  const X = { x: B.x + bx * ux, y: B.y + bx * uy };
  const r = Math.abs((I.x - B.x) * uy - (I.y - B.y) * ux);
  const D = { x: 2 * X.x - L.x, y: 2 * X.y - L.y };

  // Reflect point p across line through q and r using unit direction vector.
  const reflectVec = (p, q, rpt) => {
    const d = dist(q, rpt);
    const vx = (rpt.x - q.x) / d, vy = (rpt.y - q.y) / d;
    const proj = (p.x - q.x) * vx + (p.y - q.y) * vy;
    const fx = q.x + proj * vx, fy = q.y + proj * vy;
    return { x: 2 * fx - p.x, y: 2 * fy - p.y, foot: { x: fx, y: fy } };
  };
  const rB = reflectVec(D, B, I);
  const rC = reflectVec(D, Cpt, I);
  const Bp = { x: rB.x, y: rB.y };
  const Cp = { x: rC.x, y: rC.y };
  const Bq = rB.foot;
  const Cq = rC.foot;

  // Circumcircle via intersection of perpendicular bisectors of PQ and PR.
  const cc = (P, Q, R) => {
    const m1x = (P.x + Q.x) / 2, m1y = (P.y + Q.y) / 2;
    const m2x = (P.x + R.x) / 2, m2y = (P.y + R.y) / 2;
    const d1x = -(Q.y - P.y), d1y = Q.x - P.x;
    const d2x = -(R.y - P.y), d2y = R.x - P.x;
    const det = d1x * d2y - d1y * d2x;
    if (Math.abs(det) < 1e-9) return null;
    const t = ((m2x - m1x) * d2y - (m2y - m1y) * d2x) / det;
    const center = { x: m1x + t * d1x, y: m1y + t * d1y };
    return { center, radius: dist(center, P) };
  };

  const c1 = cc(B, Cpt, Bp);
  const c2 = cc(B, Cpt, Cp);
  const circle = c1 && c2
    ? {
        center: { x: (c1.center.x + c2.center.x) / 2, y: (c1.center.y + c2.center.y) / 2 },
        radius: (c1.radius + c2.radius) / 2,
      }
    : (c1 || c2);
  const eCircle = cc(A, Bp, Cp);

  return { I, r, L, X, D, Bp, Cp, Bq, Cq, c1, c2, circle, eCircle };
}

// Build 80 diverse triangles: default, equilateral, isosceles, right, acute,
// obtuse (including D outside BC on both sides), and a systematic family.
const triangles = [
  [{ x: 240, y: 60 }, { x: 100, y: 240 }, { x: 300, y: 240 }], // applet default (b < c)
  [{ x: 160, y: 60 }, { x: 100, y: 240 }, { x: 300, y: 240 }], // mirror (b > c)
  [{ x: 200, y: 60 }, { x: 100, y: 240 }, { x: 300, y: 240 }], // isosceles AB = AC
  [{ x: 200, y: 50 }, { x: 100, y: 50 + 100 * Math.sqrt(3) }, { x: 300, y: 50 + 100 * Math.sqrt(3) }], // equilateral
  [{ x: 100, y: 60 }, { x: 100, y: 240 }, { x: 320, y: 240 }], // right at B
  [{ x: 300, y: 60 }, { x: 80, y: 240 }, { x: 300, y: 240 }],  // right at C
  [{ x: 200, y: 140 }, { x: 100, y: 240 }, { x: 300, y: 240 }], // right at A
  [{ x: 50, y: 180 }, { x: 150, y: 240 }, { x: 360, y: 240 }], // obtuse at B, D outside BC (tD < 0)
  [{ x: 350, y: 180 }, { x: 40, y: 240 }, { x: 250, y: 240 }], // obtuse at C, D outside BC (tD > 1)
  [{ x: 200, y: 210 }, { x: 40, y: 250 }, { x: 360, y: 250 }], // wide obtuse at A
];
for (let i = 0; i < 70; i++) {
  const th1 = 0.15 + (i * 0.61803398875) % 1 * (Math.PI * 0.8);
  const th2 = 2.1 + ((i * 0.38196601125) % 1) * 1.1;
  const th3 = 4.2 + ((i * 0.75487766625) % 1) * 1.3;
  const rA = 80 + (i % 5) * 18;
  const rB = 90 + ((i * 3) % 7) * 12;
  const rC = 85 + ((i * 5) % 6) * 15;
  const A = { x: 200 + rA * Math.cos(th1), y: 150 - rA * Math.sin(th1) };
  const B = { x: 200 + rB * Math.cos(th2), y: 150 - rB * Math.sin(th2) };
  const Cpt = { x: 200 + rC * Math.cos(th3), y: 150 - rC * Math.sin(th3) };
  if (Math.abs(C.signedArea2(A, B, Cpt)) > 500) triangles.push([A, B, Cpt]);
}

let refMatches = 0;
let bpOnAB = 0;
let cpOnAC = 0;
let equidistantI = 0;
let cyclicBCCpBp = 0;
let cyclicABpICp = 0;
let powerOfA = 0;
let perpFootOk = 0;
let interiorCount = 0;
let interiorAngleChaseOk = 0;
let interiorDOutsideCount = 0;
let bGreaterC = 0;
let bLessC = 0;

for (const V of triangles) {
  const s = { ...C.start(), V };
  const g = C.compute(s);
  const ref = appletComputeRef(V[0], V[1], V[2]);
  const [A, B, Cpt] = V;

  const same =
    g.valid &&
    nearPt(g.I, ref.I) &&
    near(g.incircle.radius, ref.r) &&
    nearPt(g.L, ref.L) &&
    nearPt(g.X, ref.X) &&
    nearPt(g.D, ref.D) &&
    nearPt(g.Bp, ref.Bp) &&
    nearPt(g.Cp, ref.Cp) &&
    nearPt(g.Bq, ref.Bq) &&
    nearPt(g.Cq, ref.Cq) &&
    nearPt(g.circle.center, ref.circle.center, 1e-5) &&
    near(g.circle.radius, ref.circle.radius, 1e-5) &&
    nearPt(g.eCircle.center, ref.eCircle.center, 1e-5) &&
    near(g.eCircle.radius, ref.eCircle.radius, 1e-5);
  if (same) refMatches++;

  if (ptToLineDist(g.Bp, A, B) < 1e-8) bpOnAB++;
  if (ptToLineDist(g.Cp, A, Cpt) < 1e-8) cpOnAC++;

  const { il, id, ibp, icp } = g.lengths;
  if (near(il, id) && near(id, ibp) && near(id, icp)) equidistantI++;

  if (g.cyclicError < 1e-6 && (!ref.c1 || !ref.c2 || nearPt(ref.c1.center, ref.c2.center, 1e-5))) {
    cyclicBCCpBp++;
  }
  if (g.eCyclicError < 1e-6) cyclicABpICp++;

  // Antiparallelism / Power of A: signed(AB) * signed(AB') = signed(AC) * signed(AC').
  const sABp = ((g.Bp.x - A.x) * (B.x - A.x) + (g.Bp.y - A.y) * (B.y - A.y));
  const sACp = ((g.Cp.x - A.x) * (Cpt.x - A.x) + (g.Cp.y - A.y) * (Cpt.y - A.y));
  if (near(sABp, sACp, 1e-4)) powerOfA++;

  // Bq is midpoint of D, Bp on BI, and DB' ⊥ BI; similarly for Cq.
  const dotB = (g.Bp.x - g.D.x) * (g.I.x - B.x) + (g.Bp.y - g.D.y) * (g.I.y - B.y);
  const dotC = (g.Cp.x - g.D.x) * (g.I.x - Cpt.x) + (g.Cp.y - g.D.y) * (g.I.y - Cpt.y);
  if (
    nearPt(g.Bq, C.midpoint(g.D, g.Bp)) &&
    nearPt(g.Cq, C.midpoint(g.D, g.Cp)) &&
    Math.abs(dotB) < 1e-6 &&
    Math.abs(dotC) < 1e-6
  ) {
    perpFootOk++;
  }

  // Page angle-chase claims when D lies strictly inside segment BC.
  if (g.dOnSegment) {
    interiorCount++;
    const { alpha, beta, gamma, alb, idl, idb, idc, abpI, acpI, bpICp, abpCp, acpBp } = g.angles;
    const bLen = dist(A, Cpt), cLen = dist(A, B);
    const idlExpected = Math.abs(bLen - cLen) < 1e-6 ? null : (bLen > cLen ? gamma + alpha / 2 : beta + alpha / 2);
    if (bLen > cLen + 1e-6) bGreaterC++;
    if (cLen > bLen + 1e-6) bLessC++;

    const chaseOk =
      near(alb, gamma + alpha / 2, 1e-6) &&
      near(idb, beta + alpha / 2, 1e-6) &&
      near(idc, gamma + alpha / 2, 1e-6) &&
      (idlExpected === null || near(idl, idlExpected, 1e-6)) &&
      near(abpI, gamma + alpha / 2, 1e-6) &&
      near(acpI, beta + alpha / 2, 1e-6) &&
      near(abpI + acpI, 180, 1e-6) &&
      near(bpICp, 180 - alpha, 1e-6) &&
      near(abpCp, gamma, 1e-6) &&
      near(acpBp, beta, 1e-6);
    if (chaseOk) interiorAngleChaseOk++;
  } else {
    interiorDOutsideCount++;
  }
}

const N = triangles.length;
check(`all ${N} triangles match independent bytecode transcription`, refMatches === N);
check(`B' lies on line AB for all ${N} triangles`, bpOnAB === N);
check(`C' lies on line AC for all ${N} triangles`, cpOnAC === N);
check(`IL = ID = IB' = IC' for all ${N} triangles`, equidistantI === N);
check(`quadrilateral BCC'B' is cyclic for all ${N} triangles`, cyclicBCCpBp === N);
check(`quadrilateral AB'IC' is cyclic for all ${N} triangles`, cyclicABpICp === N);
check(`power of A (AB·AB' = AC·AC', antiparallelism) holds for all ${N} triangles`, powerOfA === N);
check(`Bq, Cq are midpoints of DB', DC' and DB' ⊥ BI, DC' ⊥ CI for all ${N} triangles`, perpFootOk === N);
check(`angle chase holds on all ${interiorCount} triangles with D inside BC (${bGreaterC} with b>c, ${bLessC} with b<c)`,
  interiorCount > 40 && interiorAngleChaseOk === interiorCount);
check(`obtuse triangles with D outside BC were tested (${interiorDOutsideCount}) and remain cyclic`,
  interiorDOutsideCount >= 2);

/* ------------------------------------------- 3. special & boundary cases */

{
  // Isosceles triangle AB = AC: L = X = D = midpoint of BC, B'C' || BC.
  const iso = C.compute({ ...C.start(), V: [{ x: 200, y: 60 }, { x: 100, y: 240 }, { x: 300, y: 240 }] });
  const midBC = { x: 200, y: 240 };
  check("isosceles AB = AC: L = X = D = midpoint of BC",
    nearPt(iso.L, midBC) && nearPt(iso.X, midBC) && nearPt(iso.D, midBC));
  check("isosceles AB = AC: B'C' is parallel to BC (horizontal)",
    near(iso.Bp.y, iso.Cp.y, 1e-7));
  check("isosceles AB = AC: BCC'B' is still cyclic", iso.cyclicError < 1e-7);

  // Boundary case where D = B (when b^2 = a*b + c^2, e.g. a = 150, c = 120, b = (150 + sqrt(150^2 + 4*120^2))/2).
  const a = 150, c = 120;
  const b = (a + Math.sqrt(a * a + 4 * c * c)) / 2;
  const cosB = (a * a + c * c - b * b) / (2 * a * c);
  const sinB = Math.sqrt(1 - cosB * cosB);
  const B = { x: 150, y: 240 };
  const Cpt = { x: 150 + a, y: 240 };
  const A = { x: B.x + c * cosB, y: B.y - c * sinB };
  const bnd = C.compute({ ...C.start(), V: [A, B, Cpt] });
  check("boundary D = B: B' coincides with B and circle still resolves via (B, C, C')",
    bnd.valid && nearPt(bnd.D, B, 1e-6) && nearPt(bnd.Bp, B, 1e-6) && bnd.circle !== null && bnd.cyclicError < 1e-5);

  // Page typo verification: on the default triangle, angle IDB = beta + alpha/2, NOT beta + alpha.
  const def = C.compute(C.start());
  const { alpha, beta, idb } = def.angles;
  check("default triangle confirms angle IDB = beta + alpha/2 (not beta + alpha from page typo)",
    near(idb, beta + alpha / 2, 1e-6) && Math.abs(idb - (beta + alpha)) > 10);
}

done("three-reflections");
