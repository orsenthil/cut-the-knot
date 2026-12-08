#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-parallels-in-triangle/three-parallels-in-triangle-core.js.
 *
 *   node porting/check-three-parallels-in-triangle.mjs
 *
 * Checks:
 *   1. Initial state, input clamping, flag handling, and degenerate triangles.
 *   2. Exact construction distances and ray orientations (AE=BD=c, AK=CL=b, CM=BN=a).
 *   3. Parallelism of DE, KL, and MN across 60+ triangles covering all 6 side
 *      orderings, acute, right, obtuse, and isosceles shapes, plus equilateral collapse.
 *   4. Every mathematical claim on the cut-the-knot page:
 *        - Menelaus' theorem & T = KL ∩ AC: CT = b(b - c)/(a - c) and CE/CT = CD/CL.
 *        - Nathan Bowler's reflection in the internal angle bisector of A.
 *        - Michel Cabart's vector identity: ab·ED = ac·LK = bc·NM = ab·AB + bc·BC + ca·CA.
 *        - Parallelism to the line through the external angle bisector intersections.
 *        - Perpendicularity to the incenter–circumcenter line OI.
 *        - Equidistance (midpoint property) of (D,L), (E,M), (K,N) from the incircle touchpoints.
 *   5. Independent literal transcription of ThreeParallelsInTriangleCanvas bytecode.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore(
  "three-parallels-in-triangle/three-parallels-in-triangle-core.js",
  "ThreeParallelsInTriangleCore"
);

const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (u, v) => u.x * v.y - u.y * v.x;
const dot = (u, v) => u.x * v.x + u.y * v.y;

function lineIntersect(p1, p2, p3, p4) {
  const r = sub(p2, p1);
  const s = sub(p4, p3);
  const denom = cross(r, s);
  if (Math.abs(denom) < 1e-12) return null;
  const t = cross(sub(p3, p1), s) / denom;
  return { x: p1.x + r.x * t, y: p1.y + r.y * t };
}

/** Build a rich corpus of 60+ non-degenerate triangles across all shapes & side orderings. */
function makeTriangles() {
  const list = [];
  // 0. The applet's own initial triangle.
  list.push({ name: "applet-start", V: C.start().V });
  // 1. Classic scalene triangles covering all 6 permutations of a, b, c.
  const baseScalene = [
    { x: 60, y: 200 },
    { x: 250, y: 200 },
    { x: 110, y: 70 },
  ];
  const perms = [
    [0, 1, 2], [0, 2, 1], [1, 0, 2],
    [1, 2, 0], [2, 0, 1], [2, 1, 0],
  ];
  perms.forEach((p, idx) => {
    list.push({ name: `perm-${idx}`, V: p.map((i) => baseScalene[i]) });
  });
  // 2. Right triangles (3-4-5 and 5-12-13 scaled).
  list.push({ name: "right-345", V: [{ x: 80, y: 200 }, { x: 240, y: 200 }, { x: 80, y: 80 }] });
  list.push({ name: "right-5-12-13", V: [{ x: 60, y: 220 }, { x: 300, y: 220 }, { x: 60, y: 120 }] });
  // 3. Obtuse triangles (obtuse at A, B, C).
  list.push({ name: "obtuse-A", V: [{ x: 150, y: 180 }, { x: 310, y: 180 }, { x: 80, y: 90 }] });
  list.push({ name: "obtuse-B", V: [{ x: 80, y: 180 }, { x: 200, y: 180 }, { x: 320, y: 90 }] });
  list.push({ name: "obtuse-C", V: [{ x: 50, y: 190 }, { x: 350, y: 190 }, { x: 180, y: 130 }] });
  // 4. Isosceles triangles (a = b, b = c, c = a).
  list.push({ name: "iso-b=c", V: [{ x: 200, y: 40 }, { x: 120, y: 210 }, { x: 280, y: 210 }] });
  list.push({ name: "iso-a=c", V: [{ x: 120, y: 210 }, { x: 200, y: 40 }, { x: 280, y: 210 }] });
  list.push({ name: "iso-a=b", V: [{ x: 120, y: 210 }, { x: 280, y: 210 }, { x: 200, y: 40 }] });
  // 5. Parametric sweep of 48 varied acute/obtuse/tall/flat triangles.
  for (let i = 0; i < 48; i++) {
    const a1 = (i * 0.41) % (2 * Math.PI);
    const a2 = a1 + 1.1 + (i % 5) * 0.28;
    const a3 = a2 + 1.3 + ((i * 3) % 7) * 0.22;
    const r1 = 55 + (i % 4) * 18;
    const r2 = 65 + ((i + 1) % 5) * 14;
    const r3 = 50 + ((i + 2) % 6) * 16;
    const cx = 200, cy = 125;
    list.push({
      name: `sweep-${i}`,
      V: [
        { x: cx + r1 * Math.cos(a1), y: cy + r1 * Math.sin(a1) },
        { x: cx + r2 * Math.cos(a2), y: cy + r2 * Math.sin(a2) },
        { x: cx + r3 * Math.cos(a3), y: cy + r3 * Math.sin(a3) },
      ],
    });
  }
  return list;
}

const triangles = makeTriangles();

/* ----------------------------------------------------- 1. state and rules */

{
  const s = C.start();
  equal("start A.x matches W / 2.5", s.V[0].x, 160);
  equal("start A.y matches floor(2H / 3)", s.V[0].y, 166);
  equal("start B.x matches floor(2W / 3)", s.V[1].x, 266);
  equal("start B.y matches floor(2H / 3)", s.V[1].y, 166);
  equal("start C.x matches floor(W / 3)", s.V[2].x, 133);
  equal("start C.y matches floor(H / 4)", s.V[2].y, 62);
  equal("start showNames is true", s.showNames, true);
  equal("start showConstruction is false", s.showConstruction, false);
  equal("start showIncircle is false", s.showIncircle, false);

  const g = C.compute(s);
  check("initial triangle is valid with a > b > c", g.valid && g.sides.a > g.sides.b && g.sides.b > g.sides.c);

  const clamped = C.withPoint(s, "A", { x: -50, y: 999 });
  equal("withPoint clamps x to margin", clamped.V[0].x, C.APPLET.margin);
  equal("withPoint clamps y to height - margin", clamped.V[0].y, C.APPLET.height - C.APPLET.margin);

  const unchanged = C.withPoint(s, "Z", { x: 100, y: 100 });
  check("withPoint ignores invalid vertex names", unchanged === s);

  const flagged = C.withFlag(s, "showConstruction", true);
  equal("withFlag toggles showConstruction", flagged.showConstruction, true);
  check("withFlag ignores unknown flags", C.withFlag(s, "bogus", true) === s);

  const flat = { ...s, V: [{ x: 50, y: 100 }, { x: 200, y: 100 }, { x: 350, y: 100 }] };
  check("collinear triangle is invalid", !C.compute(flat).valid);
}

/* ------------------------------------------- 2. construction & parallelism */

{
  let distOk = true;
  let rayOk = true;
  let parallelOk = true;
  let nonEquilateralCount = 0;

  for (const t of triangles) {
    const g = C.compute({ ...C.start(), V: t.V });
    if (!g.valid || g.equilateral) continue;
    nonEquilateralCount++;
    const { A, B, C: Cv } = g;
    const { a, b, c } = g.sides;
    const { D, E, K, L, M, N } = g.points;

    if (
      !near(dist(A, E), c) || !near(dist(B, D), c) ||
      !near(dist(A, K), b) || !near(dist(Cv, L), b) ||
      !near(dist(Cv, M), a) || !near(dist(B, N), a)
    ) {
      distOk = false;
    }

    // Check ray orientation: P - P1 is a positive multiple of P3 - P1.
    const onRay = (p, p1, p3) => {
      const u = sub(p, p1);
      const v = sub(p3, p1);
      return Math.abs(cross(u, v)) <= 1e-6 * dist(p, p1) * dist(p3, p1) + 1e-7 && dot(u, v) > 0;
    };
    if (
      !onRay(D, B, Cv) || !onRay(E, A, Cv) ||
      !onRay(K, A, B) || !onRay(L, Cv, B) ||
      !onRay(M, Cv, A) || !onRay(N, B, A)
    ) {
      rayOk = false;
    }

    // Parallelism of DE, KL, MN.
    const vDE = sub(E, D);
    const vKL = sub(L, K);
    const vMN = sub(N, M);
    const scale1 = Math.hypot(vDE.x, vDE.y) * Math.hypot(vKL.x, vKL.y);
    const scale2 = Math.hypot(vDE.x, vDE.y) * Math.hypot(vMN.x, vMN.y);
    const scale3 = Math.hypot(vKL.x, vKL.y) * Math.hypot(vMN.x, vMN.y);
    if (
      Math.abs(cross(vDE, vKL)) > 1e-7 * scale1 ||
      Math.abs(cross(vDE, vMN)) > 1e-7 * scale2 ||
      Math.abs(cross(vKL, vMN)) > 1e-7 * scale3
    ) {
      parallelOk = false;
    }
  }

  check(`tested ${nonEquilateralCount} non-equilateral triangles`, nonEquilateralCount >= 60);
  check("AE = BD = c, AK = CL = b, CM = BN = a on all triangles", distOk);
  check("D, E, K, L, M, N lie on the correct positive rays on all triangles", rayOk);
  check("DE, KL, and MN are mutually parallel on all non-equilateral triangles", parallelOk);
}

/* ------------------------------------------- 3. equilateral triangle case */

{
  const side = 120;
  const eqV = [
    { x: 140, y: 190 },
    { x: 140 + side, y: 190 },
    { x: 140 + side / 2, y: 190 - (side * Math.sqrt(3)) / 2 },
  ];
  const g = C.compute({ ...C.start(), V: eqV });
  check("equilateral triangle is valid and flagged equilateral", g.valid && g.equilateral);
  check(
    "equilateral collapses D=E=C, K=L=B, M=N=A",
    dist(g.points.D, g.C) < 1e-7 &&
    dist(g.points.E, g.C) < 1e-7 &&
    dist(g.points.K, g.B) < 1e-7 &&
    dist(g.points.L, g.B) < 1e-7 &&
    dist(g.points.M, g.A) < 1e-7 &&
    dist(g.points.N, g.A) < 1e-7
  );
}

/* -------------------------- 4. Menelaus' theorem & T = KL ∩ AC (page eqs 1-2) */

{
  let menelausOk = true;
  let tested = 0;

  for (const t of triangles) {
    const g = C.compute({ ...C.start(), V: t.V });
    if (!g.valid || g.equilateral) continue;
    const { A, B, C: Cv } = g;
    const { a, b, c } = g.sides;
    if (Math.abs(a - c) < 1e-4 || Math.abs(b - c) < 1e-4 || Math.abs(a - b) < 1e-4) continue;
    tested++;

    const { K, L } = g.points;
    const T = lineIntersect(K, L, A, Cv);
    if (!T) { menelausOk = false; continue; }

    // Signed coordinate along ray C -> A: T = C + (x / b) * (A - C).
    const uCA = { x: (A.x - Cv.x) / b, y: (A.y - Cv.y) / b };
    const xSigned = dot(sub(T, Cv), uCA);
    const expectedX = (b * (b - c)) / (a - c);
    if (!near(xSigned, expectedX, 1e-5)) menelausOk = false;

    // Signed Menelaus product: (AK/KB)*(BL/LC)*(CT/TA) = -1.
    // AK = b, KB = c - b, BL = a - b, LC = b, CT = xSigned, TA = b - xSigned.
    const prod = (b / (c - b)) * ((a - b) / b) * (xSigned / (b - xSigned));
    if (!near(prod, -1, 1e-6)) menelausOk = false;

    // Proportion (2): CE/CT = CD/CL = (a - c)/b (in signed form along rays CA and CB).
    const ceSigned = b - c;
    const cdSigned = a - c;
    if (!near(ceSigned / xSigned, cdSigned / b, 1e-6)) menelausOk = false;
  }

  check(`Menelaus eq (1), x = b(b-c)/(a-c), and CE/CT = CD/CL hold on ${tested} triangles`, tested >= 50 && menelausOk);
}

/* ----------------------------- 5. Nathan Bowler's angle-bisector reflection */

{
  let bowlerOk = true;
  let tested = 0;

  for (const t of triangles) {
    const g = C.compute({ ...C.start(), V: t.V });
    if (!g.valid || g.equilateral) continue;
    const { A, B, C: Cv } = g;
    const { b, c } = g.sides;
    if (Math.abs(b - c) < 1e-4) continue; // EK || BC when b = c
    tested++;

    const { D, E, K, L } = g.points;
    const X = lineIntersect(E, K, B, Cv);
    if (!X) { bowlerOk = false; continue; }

    // Angle bisector theorem: X divides BC in ratio c : b.
    const expectedX = {
      x: (b * B.x + c * Cv.x) / (b + c),
      y: (b * B.y + c * Cv.y) / (b + c),
    };
    if (dist(X, expectedX) > 1e-5) bowlerOk = false;

    // Signed ratios along lines BC and EK: (D - X)/(L - X) = c/b = (E - X)/(K - X).
    const uBC = sub(Cv, B);
    const sD = dot(sub(D, X), uBC);
    const sL = dot(sub(L, X), uBC);
    const uEK = sub(K, E);
    const sE = dot(sub(E, X), uEK);
    const sK = dot(sub(K, X), uEK);
    if (!near(sD / sL, -c / b, 1e-5) || !near(sE / sK, -c / b, 1e-5)) {
      bowlerOk = false;
    }
  }

  check(`Bowler's reflection & bisector ratio XB:XC = XD:XL = XE:XK = c:b hold on ${tested} triangles`, tested >= 50 && bowlerOk);
}

/* ---------------------------------- 6. Michel Cabart's vector identity */

{
  let cabartOk = true;

  for (const t of triangles) {
    const g = C.compute({ ...C.start(), V: t.V });
    if (!g.valid) continue;
    const { A, B, C: Cv } = g;
    const { a, b, c } = g.sides;
    const { D, E, K, L, M, N } = g.points;

    const AB = sub(B, A);
    const BC = sub(Cv, B);
    const CA = sub(A, Cv);
    const sym = {
      x: a * b * AB.x + b * c * BC.x + c * a * CA.x,
      y: a * b * AB.y + b * c * BC.y + c * a * CA.y,
    };

    const ED = sub(D, E);
    const LK = sub(K, L);
    const NM = sub(M, N);

    const v1 = { x: a * b * ED.x, y: a * b * ED.y };
    const v2 = { x: a * c * LK.x, y: a * c * LK.y };
    const v3 = { x: b * c * NM.x, y: b * c * NM.y };

    if (
      dist(v1, sym) > 1e-5 ||
      dist(v2, sym) > 1e-5 ||
      dist(v3, sym) > 1e-5
    ) {
      cabartOk = false;
    }
  }

  check("Cabart's identity ab·ED = ac·LK = bc·NM = ab·AB + bc·BC + ca·CA holds everywhere", cabartOk);
}

/* ---------- 7. External angle bisector line, OI perpendicularity, incircle */

{
  let extBisectorOk = true;
  let oiPerpOk = true;
  let incircleMidOk = true;
  let extTested = 0;

  for (const t of triangles) {
    const g = C.compute({ ...C.start(), V: t.V });
    if (!g.valid || g.equilateral) continue;
    const { A, B, C: Cv } = g;
    const { a, b, c } = g.sides;
    const { D, E, K, L, M, N } = g.points;
    const vDE = sub(E, D);

    // OI perpendicular to DE, KL, MN.
    const I = g.incircle.center;
    const O = g.circumcenter;
    const vOI = sub(I, O);
    const oiLen = Math.hypot(vOI.x, vOI.y);
    const deLen = Math.hypot(vDE.x, vDE.y);
    if (oiLen > 1e-6 && deLen > 1e-6) {
      if (Math.abs(dot(vOI, vDE)) > 1e-6 * oiLen * deLen) oiPerpOk = false;
    }

    // Incircle touchpoints are the exact midpoints of (D,L) on BC, (E,M) on AC, (K,N) on AB.
    const [Ta, Tb, Tc] = g.incircle.touch;
    if (
      dist(C.midpoint(D, L), Ta) > 1e-6 ||
      dist(C.midpoint(E, M), Tb) > 1e-6 ||
      dist(C.midpoint(K, N), Tc) > 1e-6
    ) {
      incircleMidOk = false;
    }

    // External angle bisector intersections with opposite sides (when a, b, c all distinct):
    // External bisector of A meets BC at Pa = (b*B - c*C)/(b - c), etc.
    if (Math.abs(a - b) > 1e-3 && Math.abs(b - c) > 1e-3 && Math.abs(c - a) > 1e-3) {
      extTested++;
      const Pa = { x: (b * B.x - c * Cv.x) / (b - c), y: (b * B.y - c * Cv.y) / (b - c) };
      const Pb = { x: (c * Cv.x - a * A.x) / (c - a), y: (c * Cv.y - a * A.y) / (c - a) };
      const Pc = { x: (a * A.x - b * B.x) / (a - b), y: (a * A.y - b * B.y) / (a - b) };
      const vExt = sub(Pb, Pa);
      const extLen = Math.hypot(vExt.x, vExt.y);
      // Collinearity of Pa, Pb, Pc and parallelism with DE.
      const vExt2 = sub(Pc, Pa);
      const extLen2 = Math.hypot(vExt2.x, vExt2.y);
      if (
        Math.abs(cross(vExt, vExt2)) > 1e-5 * extLen * extLen2 ||
        Math.abs(cross(vExt, vDE)) > 1e-5 * extLen * deLen
      ) {
        extBisectorOk = false;
      }
    }
  }

  check(`DE, KL, MN are parallel to the external-angle-bisector line on ${extTested} scalene triangles`, extTested >= 50 && extBisectorOk);
  check("DE, KL, MN are perpendicular to the incenter–circumcenter line OI", oiPerpOk);
  check("incircle touchpoints Ta, Tb, Tc are the midpoints of (D,L), (E,M), (K,N)", incircleMidOk);
}

/* --------------------- 8. Independent bytecode transcription comparison */

{
  // Literal transcription of ThreeParallelsInTriangleCanvas.PlacePoint & Compute & GetIncircle.
  function javaPlacePoint(p1, p2, p3) {
    const d12 = Math.hypot(p1.x - p2.x, p1.y - p2.y);
    const d13 = Math.hypot(p1.x - p3.x, p1.y - p3.y);
    const dx = ((p3.x - p1.x) * d12) / d13;
    const dy = ((p3.y - p1.y) * d12) / d13;
    return { x: p1.x + dx, y: p1.y + dy };
  }

  function javaCompute(A, B, C) {
    const D0 = javaPlacePoint(B, A, C);
    const E0 = javaPlacePoint(A, B, C);
    const D1 = javaPlacePoint(A, C, B);
    const E1 = javaPlacePoint(C, A, B);
    const D2 = javaPlacePoint(C, B, A);
    const E2 = javaPlacePoint(B, C, A);
    const a = Math.hypot(B.x - C.x, B.y - C.y);
    const b = Math.hypot(A.x - C.x, A.y - C.y);
    const c = Math.hypot(A.x - B.x, A.y - B.y);
    const I = {
      x: (a * A.x + b * B.x + c * C.x) / (a + b + c),
      y: (a * A.y + b * B.y + c * C.y) / (a + b + c),
    };
    const area = Math.abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x)) / 2;
    const r = (2 * area) / (a + b + c);
    return { D: [D0, D1, D2], E: [E0, E1, E2], I, r };
  }

  let matchOk = true;
  for (const t of triangles) {
    const g = C.compute({ ...C.start(), V: t.V });
    if (!g.valid) continue;
    const ref = javaCompute(t.V[0], t.V[1], t.V[2]);
    const pts = [
      [g.points.D, ref.D[0]],
      [g.points.E, ref.E[0]],
      [g.points.K, ref.D[1]],
      [g.points.L, ref.E[1]],
      [g.points.M, ref.D[2]],
      [g.points.N, ref.E[2]],
      [g.incircle.center, ref.I],
    ];
    for (const [p, q] of pts) {
      if (dist(p, q) > 1e-9) matchOk = false;
    }
    if (!near(g.incircle.radius, ref.r, 1e-9)) matchOk = false;
  }

  check("core matches literal bytecode transcription to < 1e-9 across all triangles", matchOk);
}

done("three-parallels-in-triangle");
