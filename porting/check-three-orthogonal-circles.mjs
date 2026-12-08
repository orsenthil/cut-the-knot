#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-orthogonal-circles/three-orthogonal-circles-core.js.
 *
 *   node porting/check-three-orthogonal-circles.mjs
 *
 * Checks:
 *   1. Initial state, option ranges, mode switching, snapping (< 3 px),
 *      finished flag (< 1 px), extraEnabled rule, and degenerate triangles.
 *   2. Every mathematical claim on the cut-the-knot page, tested over a broad
 *      family of acute, obtuse, and skewed triangles, all five line modes, and
 *      angles across [5 deg, 180 deg]:
 *      - Reformulation as orthogonal circles at phi = 90 deg.
 *      - The formula angle(C A' B) = 270 - 2A (and second solution 2A - 90).
 *      - The involution claim f(f(A')) = A':
 *          * TRUE for perpendicular bisectors for all phi.
 *          * TRUE for angle bisectors and altitudes ONLY at phi = 90 (and 180);
 *            FALSE for general phi.
 *          * FALSE for medians and symmedians even at phi = 90.
 *      - Perspectivity of ABC and A'B'C' (constant center for vertex lines;
 *        phi-dependent center for perpendicular bisectors at solutions).
 *   3. Independent second transcription of the applet's Java bytecode
 *      (ThreeOrthogonalCirclesCanvas + GeoSDoub + CTKGeometryPlus + DoubLine)
 *      compared against the core over all 5 modes, angles, and positions.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("three-orthogonal-circles/three-orthogonal-circles-core.js", "ThreeOrthogonalCirclesCore");

const close = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const ptClose = (p, q, tol = 1e-6) => (!p && !q) || (Boolean(p && q) && Math.hypot(p.x - q.x, p.y - q.y) <= tol);

/* ------------------------------------------------------ 1. rules and state */

{
  const s0 = C.start();
  equal("start A", s0.V[0], { x: 133, y: 75 });
  equal("start B", s0.V[1], { x: 266, y: 100 });
  equal("start C", s0.V[2], { x: 180, y: 220 });
  equal("start mode", s0.mode, "perp");
  equal("start angleDeg", s0.angleDeg, 90);
  equal("start coefA", s0.coefA, 1.05);
  equal("start flags", [s0.showNames, s0.showExtra, s0.showOutline], [false, false, false]);

  const g0 = C.compute(s0);
  check("start configuration is valid", g0.valid);
  check("start is not finished", !g0.finished && !g0.extraEnabled);
  check("start has A''' = A' on perp bisectors", g0.involutionErr < 1e-9);

  // Angle clamping matches Java Scrollbar(0, 90, 5, 5, 185) -> [5, 180]
  equal("angle clamped low", C.withAngle(s0, 0).angleDeg, 5);
  equal("angle clamped high", C.withAngle(s0, 250).angleDeg, 180);
  equal("angle rounded", C.withAngle(s0, 42.6).angleDeg, 43);

  // Mode switching clamps coefA <= 1.05 when returning to perp bisectors
  const sMed = C.withMode({ ...s0, coefA: 2.5 }, "median");
  equal("median keeps coefA", sMed.coefA, 2.5);
  const sBack = C.withMode(sMed, "perp");
  equal("perp clamps coefA to 1.05", sBack.coefA, 1.05);

  // Snapping: moving A' within 3 px of a fixed point snaps to the solution
  const roots = C.solveFixedPoints(s0.V, "perp", 90);
  check("start triangle has 2 fixed points at 90 deg", roots.length === 2);
  const La = g0.lines[0];
  const solPt = C.pointOnLine(La, roots[1]);
  const nearPt = { x: solPt.x + 0.6, y: solPt.y + 0.6 };
  const sSnap = C.withAp(s0, nearPt);
  const gSnap = C.compute(sSnap);
  check("dragging near solution snaps and finishes", gSnap.finished && gSnap.gap < 1.0);
  check("extraEnabled becomes true on perp solution", gSnap.extraEnabled);
  check("three circles are computed at perp solution", Array.isArray(gSnap.circles) && gSnap.circles.length === 3);

  // extraEnabled is false in non-perp modes even when finished
  const medRoots = C.solveFixedPoints(s0.V, "median", 90);
  check("median mode has fixed points at 90 deg", medRoots.length >= 1);
  const sMedSol = { ...s0, mode: "median", coefA: medRoots[0] };
  const gMedSol = C.compute(sMedSol);
  check("median solution is finished but extraEnabled is false", gMedSol.finished && !gMedSol.extraEnabled);

  // Degenerate (collinear) triangle
  const sFlat = C.withVertex(C.withVertex(C.withVertex(s0, "A", { x: 50, y: 100 }), "B", { x: 150, y: 100 }), "C", { x: 250, y: 100 });
  check("collinear triangle is reported invalid", !C.compute(sFlat).valid);
}

/* ------------------------------------------- 2. every claim on the page */

const testTriangles = [
  // Applet's default triangle
  [{ x: 133, y: 75 }, { x: 266, y: 100 }, { x: 180, y: 220 }],
  // Acute scalene
  [{ x: 90, y: 45 }, { x: 320, y: 95 }, { x: 150, y: 255 }],
  // Obtuse scalene (obtuse at A)
  [{ x: 170, y: 130 }, { x: 340, y: 80 }, { x: 60, y: 240 }],
  // Obtuse scalene (obtuse at B)
  [{ x: 60, y: 60 }, { x: 190, y: 160 }, { x: 350, y: 210 }],
  // Skewed scalene
  [{ x: 60, y: 50 }, { x: 340, y: 70 }, { x: 120, y: 260 }],
  // Tall thin acute
  [{ x: 195, y: 30 }, { x: 250, y: 260 }, { x: 130, y: 250 }],
  // Near-right triangle (angles ~88, 56, 36; avoids exact 90 deg altitude degeneracy)
  [{ x: 100, y: 70 }, { x: 300, y: 70 }, { x: 105, y: 220 }],
];

// Claim A: 1937 Olympiad reformulation & 270 - 2A formula at phi = 90 deg
{
  let maxRadiusErr = 0;
  let maxRightAngleErr = 0;
  let maxFormulaErr = 0;
  let maxOrthoPairErr = 0;
  let checkedCount = 0;

  for (const V of testTriangles) {
    const [A, B, Cpt] = V;
    const angA = C.angleDeg(A, B, Cpt);
    const roots = C.solveFixedPoints(V, "perp", 90);
    // Avoid exact 45 or 135 deg where one solution goes to infinity
    if (Math.abs(angA - 45) < 1e-3 || Math.abs(angA - 135) < 1e-3) continue;
    check(`perp 90 deg has 2 finite solutions for A=${angA.toFixed(1)}`, roots.length === 2);

    const lines = C.createLines(V, "perp");
    const La = lines[0];
    const pts = roots.map((r) => C.pointOnLine(La, r));
    // The two A' solutions subtend 90 deg at B
    maxOrthoPairErr = Math.max(maxOrthoPairErr, Math.abs(C.angleDeg(B, pts[0], pts[1]) - 90));

    const anglesAtAp = [];
    for (const r of roots) {
      const g = C.compute({ ...C.start(), V, mode: "perp", angleDeg: 90, coefA: r });
      // Radii equality: A'B = A'C, B'A = B'C, C'A = C'B
      maxRadiusErr = Math.max(
        maxRadiusErr,
        Math.abs(C.distance(g.Ap, B) - C.distance(g.Ap, Cpt)),
        Math.abs(C.distance(g.Bp, A) - C.distance(g.Bp, Cpt)),
        Math.abs(C.distance(g.Cp, A) - C.distance(g.Cp, B)),
      );
      // Orthogonality: A'B perp C'B, A'C perp B'C, B'A perp C'A
      maxRightAngleErr = Math.max(
        maxRightAngleErr,
        Math.abs(C.angleDeg(B, g.Ap, g.Cp) - 90),
        Math.abs(C.angleDeg(Cpt, g.Ap, g.Bp) - 90),
        Math.abs(C.angleDeg(A, g.Bp, g.Cp) - 90),
      );
      anglesAtAp.push(C.angleDeg(g.Ap, B, Cpt));
      checkedCount++;
    }

    // Page formula: one solution gives |270 - 2A| (folded into [0, 180]),
    // the other gives |2A - 90| (folded into [0, 180]).
    const fold = (deg) => {
      let x = ((deg % 360) + 360) % 360;
      if (x > 180) x = 360 - x;
      return x;
    };
    const expected = [fold(270 - 2 * angA), fold(2 * angA - 90)].sort((u, v) => u - v);
    const actual = anglesAtAp.slice().sort((u, v) => u - v);
    maxFormulaErr = Math.max(maxFormulaErr, Math.abs(actual[0] - expected[0]), Math.abs(actual[1] - expected[1]));
  }

  check(`all ${checkedCount} orthogonal-circle solutions have equal radii (err=${maxRadiusErr.toExponential(2)})`, maxRadiusErr < 1e-8);
  check(`all ${checkedCount} orthogonal-circle solutions meet at 90 deg (err=${maxRightAngleErr.toExponential(2)})`, maxRightAngleErr < 1e-6);
  check(`page formula 270 - 2A & 2A - 90 matches all solutions (err=${maxFormulaErr.toExponential(2)})`, maxFormulaErr < 1e-6);
  check(`two A' solutions subtend 90 deg at B (err=${maxOrthoPairErr.toExponential(2)})`, maxOrthoPairErr < 1e-6);
}

// Claim B: Involution claim f(f(A')) = A' across all 5 modes and angles
{
  const angles = [15, 30, 45, 60, 75, 90, 105, 120, 135, 150, 165];
  let maxPerpErr = 0;
  let maxAngleAt90Err = 0;
  let maxAltAt90Err = 0;
  let maxAngleOff90Err = 0;
  let maxAltOff90Err = 0;
  let maxMedAt90Err = 0;
  let maxSymAt90Err = 0;

  for (const V of testTriangles) {
    for (const deg of angles) {
      const rad = (deg * Math.PI) / 180;
      for (const mode of C.MODES) {
        const lines = C.createLines(V, mode);
        const La = lines[0];
        for (const t of [0.3, 0.7, 1.05]) {
          const Ap = C.pointOnLine(La, t);
          const p1 = C.stepOnce(V, lines, rad, Ap);
          if (!p1.Aq) continue;
          const p2 = C.stepOnce(V, lines, rad, p1.Aq);
          if (!p2.Aq) continue;
          const err = C.distance(Ap, p2.Aq);
          if (mode === "perp") maxPerpErr = Math.max(maxPerpErr, err);
          if (mode === "angle" && deg === 90) maxAngleAt90Err = Math.max(maxAngleAt90Err, err);
          if (mode === "altitude" && deg === 90) maxAltAt90Err = Math.max(maxAltAt90Err, err);
          if (mode === "angle" && deg !== 90) maxAngleOff90Err = Math.max(maxAngleOff90Err, err);
          if (mode === "altitude" && deg !== 90) maxAltOff90Err = Math.max(maxAltOff90Err, err);
          if (mode === "median" && deg === 90) maxMedAt90Err = Math.max(maxMedAt90Err, err);
          if (mode === "symmedian" && deg === 90) maxSymAt90Err = Math.max(maxSymAt90Err, err);
        }
      }
    }
  }

  check(`perp bisectors: f is an involution for ALL phi (max err=${maxPerpErr.toExponential(2)})`, maxPerpErr < 1e-7);
  check(`angle bisectors: f is an involution at phi = 90 (max err=${maxAngleAt90Err.toExponential(2)})`, maxAngleAt90Err < 1e-7);
  check(`altitudes: f is an involution at phi = 90 (max err=${maxAltAt90Err.toExponential(2)})`, maxAltAt90Err < 1e-7);
  check(`page claim DISPROVED for angle bisectors off 90 deg (max |A'''-A'|=${maxAngleOff90Err.toFixed(2)} px)`, maxAngleOff90Err > 1.0);
  check(`page claim DISPROVED for altitudes off 90 deg (max |A'''-A'|=${maxAltOff90Err.toFixed(2)} px)`, maxAltOff90Err > 5.0);
  check(`page claim DISPROVED for medians even at 90 deg (max |A'''-A'|=${maxMedAt90Err.toFixed(2)} px)`, maxMedAt90Err > 5.0);
  check(`page claim DISPROVED for symmedians even at 90 deg (max |A'''-A'|=${maxSymAt90Err.toFixed(2)} px)`, maxSymAt90Err > 5.0);
}

// Claim C: Perspectivity of ABC and A'B'C'
{
  let maxPerpPerspErr = 0;
  let perpPerspMoves = false;
  let maxVertexPerspErr = 0;

  for (const V of testTriangles) {
    const [A, B, Cpt] = V;
    // Perp bisectors: at solutions, AA', BB', CC' concur and center varies with phi
    const centers = [];
    for (const deg of [30, 60, 90, 120, 150]) {
      const roots = C.solveFixedPoints(V, "perp", deg);
      for (const r of roots) {
        const g = C.compute({ ...C.start(), V, mode: "perp", angleDeg: deg, coefA: r });
        const pAB = C.lineIntersection(A, g.Ap, B, g.Bp);
        const pAC = C.lineIntersection(A, g.Ap, Cpt, g.Cp);
        if (pAB && pAC) {
          maxPerpPerspErr = Math.max(maxPerpPerspErr, C.distance(pAB, pAC));
          if (deg === 60 || deg === 90) centers.push({ deg, p: pAB });
        }
      }
    }
    const c60 = centers.filter((x) => x.deg === 60);
    const c90 = centers.filter((x) => x.deg === 90);
    if (c60.length && c90.length) {
      const minDiff = Math.min(...c60.flatMap((u) => c90.map((v) => C.distance(u.p, v.p))));
      if (minDiff > 1.0) perpPerspMoves = true;
    }

    // Vertex-passing lines: center of perspective is the fixed concurrency point of La, Lb, Lc
    for (const mode of ["angle", "median", "symmedian", "altitude"]) {
      const lines = C.createLines(V, mode);
      const center = C.lineIntersection(lines[0].p, lines[0].q, lines[1].p, lines[1].q);
      const center2 = C.lineIntersection(lines[0].p, lines[0].q, lines[2].p, lines[2].q);
      maxVertexPerspErr = Math.max(maxVertexPerspErr, C.distance(center, center2));
      for (const deg of [45, 90, 120]) {
        const g = C.compute({ ...C.start(), V, mode, angleDeg: deg, coefA: 0.4 });
        const pAB = C.lineIntersection(A, g.Ap, B, g.Bp);
        if (pAB) maxVertexPerspErr = Math.max(maxVertexPerspErr, C.distance(pAB, center));
      }
    }
  }

  check(`perp bisectors: ABC and A'B'C' are perspective at solutions (err=${maxPerpPerspErr.toExponential(2)})`, maxPerpPerspErr < 1e-6);
  check("perp bisectors: center of perspective depends on phi", perpPerspMoves);
  check(`vertex lines: center of perspective is constant and independent of phi (err=${maxVertexPerspErr.toExponential(2)})`, maxVertexPerspErr < 1e-6);
}

/* ------------------ 3. independent second transcription of applet bytecode */

{
  // Literal transcription of GeoSDoub, CTKGeometryPlus, DoubLine, and
  // ThreeOrthogonalCirclesCanvas.Compute() / CreateLines() from bytecode.
  const jDist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const jMid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const jPerp = (a, b, m) => ({ x: m.x + (a.y - b.y) * 10, y: m.y - (a.x - b.x) * 10 });
  const jRotate = (p0, p1, ang, dir) => {
    const co = Math.cos(ang);
    const si = Math.sin(ang);
    return {
      x: p0.x + co * (p1.x - p0.x) - dir * si * (p1.y - p0.y),
      y: p0.y + dir * si * (p1.x - p0.x) + co * (p1.y - p0.y),
    };
  };
  const jIntersect = (p1, p2, p3, p4) => {
    const a1 = p2.y - p1.y, b1 = p1.x - p2.x, c1 = a1 * p1.x + b1 * p1.y;
    const a2 = p4.y - p3.y, b2 = p3.x - p4.x, c2 = a2 * p3.x + b2 * p3.y;
    const d = a1 * b2 - a2 * b1;
    if (Math.abs(d) < 1e-12) return null;
    return { x: (b2 * c1 - b1 * c2) / d, y: (a1 * c2 - a2 * c1) / d };
  };
  const jNearest = (p, a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
    return { x: a.x + t * dx, y: a.y + t * dy };
  };
  const jAngle = (v, p, q) => {
    const ax = p.x - v.x, ay = p.y - v.y, bx = q.x - v.x, by = q.y - v.y;
    return Math.acos(Math.max(-1, Math.min(1, (ax * bx + ay * by) / (Math.hypot(ax, ay) * Math.hypot(bx, by)))));
  };
  const jOrient = (v, p, q) => {
    const cr = (p.x - v.x) * (q.y - v.y) - (p.y - v.y) * (q.x - v.x);
    return cr >= 0 ? 1 : -1;
  };
  // Exact bytecode of GeoSDoub.FindAngleBisector
  const jFindAngleBisector = (p0, p1, p2) => {
    const half = jAngle(p0, p1, p2) / 2;
    const dir = jOrient(p0, p1, p2);
    const p8 = jRotate(p0, p1, half, dir);
    return jIntersect(p0, p8, p1, p2);
  };
  // Exact bytecode of GeoSDoub.ReflectPointInLine(p0, p1, p2)
  const jReflect = (p0, p1, p2) => {
    const ang = jAngle(p2, p0, p1);
    const dir = jOrient(p2, p0, p1);
    return jRotate(p2, p0, 2 * ang, dir);
  };
  // Exact bytecode of DoubLine.CreateMidPoint & UpdateMidPoint
  const jCreateMid = (L, t) => ({
    x: L.m1.x * t + L.m2.x * (1 - t),
    y: L.m1.y * t + L.m2.y * (1 - t),
  });
  const jUpdateMidT = (L, pt) => {
    const dx = L.m1.x - L.m2.x, dy = L.m1.y - L.m2.y;
    const d2 = dx * dx + dy * dy;
    const d4 = dx * (L.m2.x - pt.x) + dy * (L.m2.y - pt.y);
    return -d4 / d2;
  };

  function javaRun(V, useWhich, deg, coefA) {
    const [A, B, Cpt] = V;
    const ang = (deg * Math.PI) / 180;
    let La, Lb, Lc;
    if (useWhich === 0) {
      const mk = (u, v) => { const m = jMid(u, v); return { m1: m, m2: jPerp(u, v, m) }; };
      La = mk(B, Cpt); Lb = mk(Cpt, A); Lc = mk(A, B);
    } else if (useWhich === 1) {
      La = { m1: jFindAngleBisector(A, B, Cpt), m2: A };
      Lb = { m1: jFindAngleBisector(B, Cpt, A), m2: B };
      Lc = { m1: jFindAngleBisector(Cpt, A, B), m2: Cpt };
    } else if (useWhich === 2) {
      La = { m1: jMid(B, Cpt), m2: A };
      Lb = { m1: jMid(Cpt, A), m2: B };
      Lc = { m1: jMid(A, B), m2: Cpt };
    } else if (useWhich === 3) {
      const mk = (u, v, w) => ({ m1: jReflect(jMid(v, w), jFindAngleBisector(u, v, w), u), m2: u });
      La = mk(A, B, Cpt); Lb = mk(B, Cpt, A); Lc = mk(Cpt, A, B);
    } else {
      La = { m1: jNearest(A, B, Cpt), m2: A };
      Lb = { m1: jNearest(B, Cpt, A), m2: B };
      Lc = { m1: jNearest(Cpt, A, B), m2: Cpt };
    }
    const produce = (p, q, L) => jIntersect(p, jRotate(p, q, ang, 1), L.m1, L.m2);
    let Ap = jCreateMid(La, coefA);
    let Cp = produce(B, Ap, Lc);
    let Bp = produce(A, Cp, Lb);
    let Aq = produce(Cpt, Bp, La);
    if (Aq && jDist(Ap, Aq) < 3.0) {
      Ap = jMid(Ap, Aq);
      coefA = jUpdateMidT(La, Ap);
      Cp = produce(B, Ap, Lc);
      Bp = produce(A, Cp, Lb);
      Aq = produce(Cpt, Bp, La);
    }
    const Cq = Aq ? produce(B, Aq, Lc) : null;
    const Bq = Cq ? produce(A, Cq, Lb) : null;
    const AA = Bq ? produce(Cpt, Bq, La) : null;
    const bFinished = Boolean(Aq && jDist(Ap, Aq) < 1.0);
    return { Ap, Bp, Cp, Aq, Bq, Cq, AA, bFinished, coefA };
  }

  let compared = 0;
  let mismatches = 0;
  for (const V of testTriangles) {
    for (let u = 0; u < 5; u++) {
      const mode = C.MODES[u];
      for (const deg of [5, 15, 30, 45, 60, 90, 120, 135, 150, 175, 180]) {
        for (const coefA of [0.35, 1.05]) {
          const ref = javaRun(V, u, deg, coefA);
          const got = C.compute({ ...C.start(), V, mode, angleDeg: deg, coefA });
          compared++;
          const ok =
            ptClose(ref.Ap, got.Ap, 1e-6) &&
            ptClose(ref.Bp, got.Bp, 1e-6) &&
            ptClose(ref.Cp, got.Cp, 1e-6) &&
            ptClose(ref.Aq, got.Aq, 1e-6) &&
            ptClose(ref.Bq, got.Bq, 1e-6) &&
            ptClose(ref.Cq, got.Cq, 1e-6) &&
            ptClose(ref.AA, got.AA, 1e-6) &&
            ref.bFinished === got.finished &&
            close(ref.coefA, got.coefA, 1e-6);
          if (!ok) mismatches++;
        }
      }
    }
  }
  equal(`core matches literal Java bytecode over ${compared} configurations`, mismatches, 0);
}

done("three-orthogonal-circles");
