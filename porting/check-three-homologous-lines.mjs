#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-homologous-lines/three-homologous-lines-core.js.
 *
 *   node porting/check-three-homologous-lines.mjs
 *
 * Checks:
 *   1. Initial state, endpoint dragging, midpoint translation, clamping, and
 *      the eight checkbox flags.
 *   2. Every mathematical claim on Bogomolny's ThreeHomologousLines page,
 *      tested across hundreds of deterministic configurations:
 *      - O1, O2, O3 match the exact complex spiral similarity centers
 *      - D1O1, D2O2, D3O3 concur at U (triangles D1D2D3 and O1O2O3 in perspective)
 *      - Pivot Theorem: the three A-circles concur at V and the three B-circles at W
 *      - Circles D1A2A3 and O1A2A3 coincide (and cyclically for A and B)
 *      - All six points O1, O2, O3, U, V, W are concyclic on the circle of similitude
 *      - Varying homologous lines within fixed directly similar figures traces the
 *        circle of similitude with U
 *      - Two triplets of homologous lines give directly similar triangles D1D2D3
 *        whose spiral similarity center also lies on the circle of similitude
 *      - Edge cases: parallel segments (translation and pure homothety),
 *        zero-length segments, and non-convex quadrilateral O2VO3U
 *   3. Independent second transcription of ThreeHomologousLinesCanvas.Compute()
 *      straight from the bytecode, compared against ThreeHomologousLinesCore.
 */

import { loadCore, check, done } from "./lib/load-core.mjs";

const C = loadCore(
  "three-homologous-lines/three-homologous-lines-core.js",
  "ThreeHomologousLinesCore"
);

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b, tol = 1e-6) => a && b && dist(a, b) <= tol;

// Complex arithmetic for independent algebraic spiral-similarity verification.
const cAdd = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const cSub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const cMul = (a, b) => ({ x: a.x * b.x - a.y * b.y, y: a.x * b.y + a.y * b.x });
const cDiv = (a, b) => {
  const d = b.x * b.x + b.y * b.y;
  if (d < 1e-18) return null;
  return { x: (a.x * b.x + a.y * b.y) / d, y: (a.y * b.x - a.x * b.y) / d };
};
const spiCenterAlg = (a1, b1, a2, b2) =>
  cDiv(cSub(cMul(a1, b2), cMul(a2, b1)), cSub(cSub(a1, b1), cSub(a2, b2)));

/* ----------------------------------------------------- 1. state and moves */

{
  const s = C.start();
  check("start has 3 A and 3 B points inside 400x300",
    s.A.length === 3 && s.B.length === 3 &&
    s.A.every((p) => p.x >= 0 && p.x <= 400 && p.y >= 0 && p.y <= 300) &&
    s.B.every((p) => p.x >= 0 && p.x <= 400 && p.y >= 0 && p.y <= 300));

  const flags = [
    "showNames", "showTriangle", "showCircle", "showPerspective",
    "showLines", "showCenters", "showHintA", "showHintB",
  ];
  check("all 8 checkboxes start false", flags.every((f) => s[f] === false));

  let sFlags = s;
  for (const f of flags) sFlags = C.withFlag(sFlags, f, true);
  check("withFlag toggles all 8 flags", flags.every((f) => sFlags[f] === true));
  check("withFlag ignores unknown flag", C.withFlag(s, "bogus", true) === s);

  const clamped = C.withPoint(s, "A1", { x: -50, y: 999 });
  check("withPoint clamps endpoint to board margin",
    clamped.A[0].x === C.APPLET.margin &&
    clamped.A[0].y === C.APPLET.height - C.APPLET.margin);

  const vBefore = cSub(s.B[1], s.A[1]);
  const moved = C.withPoint(s, "M2", { x: 200, y: 150 });
  const vAfter = cSub(moved.B[1], moved.A[1]);
  check("midpoint drag translates segment without changing vector",
    dist(vBefore, vAfter) < 1e-12 &&
    dist(C.midpoint(moved.A[1], moved.B[1]), { x: 200, y: 150 }) < 1e-12);

  const clampedMid = C.withPoint(s, "M1", { x: -100, y: -100 });
  check("midpoint drag keeps both endpoints inside board margin",
    clampedMid.A[0].x >= C.APPLET.margin - 1e-9 &&
    clampedMid.B[0].x >= C.APPLET.margin - 1e-9 &&
    clampedMid.A[0].y >= C.APPLET.margin - 1e-9 &&
    clampedMid.B[0].y >= C.APPLET.margin - 1e-9);

  check("withPoint ignores invalid handle name", C.withPoint(s, "Z9", { x: 10, y: 10 }) === s);
}

/* ------------------------------------------- 2. verifying every page claim */

// Deterministic pseudo-random generator for reproducible wide coverage.
let seed = 202607426;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 0x100000000;
};

function makeRandomConfig() {
  const A = [], B = [];
  for (let i = 0; i < 3; i++) {
    const ax = 40 + rand() * 320;
    const ay = 30 + rand() * 240;
    const len = 35 + rand() * 85;
    const ang = (i * 2.1 + rand() * 1.4) % (2 * Math.PI);
    A.push({ x: ax, y: ay });
    B.push({ x: ax + len * Math.cos(ang), y: ay + len * Math.sin(ang) });
  }
  return { ...C.start(), A, B };
}

{
  // Test start() plus 400 diverse configurations.
  const configs = [C.start()];
  for (let n = 0; n < 400; n++) configs.push(makeRandomConfig());

  let checkedCount = 0;
  let maxSpiErr = 0;
  let maxUErr = 0;
  let maxVErr = 0;
  let maxWErr = 0;
  let maxCoincErr = 0;
  let maxSixCircleErr = 0;
  let maxBestCircleErr = 0;
  let nonConvexCount = 0;

  const cross2 = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

  for (const st of configs) {
    const g = C.compute(st);
    if (!g.U || !g.V || !g.W || !g.simCircle || !g.circleP) continue;
    // Skip nearly-collinear / astronomically large circles where floating-point
    // condition number is huge.
    const R = g.simCircle.radius;
    if (R > 5000 || R < 1) continue;
    if (g.D.some((d) => !d || dist(d, { x: 200, y: 150 }) > 5000)) continue;
    if (g.O.some((o) => !o || dist(o, { x: 200, y: 150 }) > 5000)) continue;
    if (g.circles.some((pair) => pair.some((c) => !c || c.radius > 5000))) continue;

    checkedCount++;
    const tol = 1e-4 * Math.max(1, R / 100);

    // Claim 1: O[i] equals exact algebraic spiral similarity center.
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      const oAlg = spiCenterAlg(st.A[j], st.B[j], st.A[k], st.B[k]);
      const err = dist(g.O[i], oAlg);
      if (err > maxSpiErr) maxSpiErr = err;
      // Also verify the spiral similarity about O[i] maps A[j]->A[k] and B[j]->B[k].
      const ratioA = cDiv(cSub(st.A[k], g.O[i]), cSub(st.A[j], g.O[i]));
      const ratioB = cDiv(cSub(st.B[k], g.O[i]), cSub(st.B[j], g.O[i]));
      if (ratioA && ratioB) {
        const rErr = dist(ratioA, ratioB);
        if (rErr > 1e-3) {
          check("spiral similarity ratios match", false);
        }
      }
    }

    // Claim 2: D1O1, D2O2, D3O3 concur at U.
    if (g.u01 && g.u12 && g.u20) {
      const uErr = Math.max(dist(g.u01, g.u12), dist(g.u12, g.u20), dist(g.u20, g.u01));
      if (uErr / R > maxUErr) maxUErr = uErr / R;
    }

    // Claim 4: Pivot Theorem for V and W.
    if (g.v01 && g.v12 && g.v20) {
      const vErr = Math.max(dist(g.v01, g.v12), dist(g.v12, g.v20), dist(g.v20, g.v01));
      if (vErr / R > maxVErr) maxVErr = vErr / R;
    }
    if (g.w01 && g.w12 && g.w20) {
      const wErr = Math.max(dist(g.w01, g.w12), dist(g.w12, g.w20), dist(g.w20, g.w01));
      if (wErr / R > maxWErr) maxWErr = wErr / R;
    }

    // Claim 5: Circles D_i A_j A_k and O_i A_j A_k coincide (O_i lies on circles[i][0] and [1]).
    for (let i = 0; i < 3; i++) {
      const eA = Math.abs(dist(g.O[i], g.circles[i][0].center) - g.circles[i][0].radius) / g.circles[i][0].radius;
      const eB = Math.abs(dist(g.O[i], g.circles[i][1].center) - g.circles[i][1].radius) / g.circles[i][1].radius;
      if (Math.max(eA, eB) > maxCoincErr) maxCoincErr = Math.max(eA, eB);
    }

    // Claim 3 & 6: All six points O1, O2, O3, U, V, W lie on the circle of similitude.
    for (const P of [g.O[0], g.O[1], g.O[2], g.U, g.V, g.W]) {
      const e = Math.abs(dist(P, g.simCircle.center) - R) / R;
      if (e > maxSixCircleErr) maxSixCircleErr = e;
    }

    // BestCircle() agrees with circumcircle(O1, O2, O3).
    const bcErr = (dist(g.circleP.center, g.simCircle.center) + Math.abs(g.circleP.radius - R)) / R;
    if (bcErr > maxBestCircleErr) maxBestCircleErr = bcErr;

    // Check whether quadrilateral O2-V-O3-U is non-convex (proof's own caveat).
    const quad = [g.O[1], g.V, g.O[2], g.U];
    const signs = [0, 1, 2, 3].map((idx) =>
      Math.sign(cross2(quad[idx], quad[(idx + 1) % 4], quad[(idx + 2) % 4]))
    );
    if (!(signs.every((s) => s > 0) || signs.every((s) => s < 0))) nonConvexCount++;
  }

  check(`tested ${checkedCount} well-conditioned configurations (>= 300)`, checkedCount >= 300);
  check(`Claim 1: O_i matches algebraic spiral similarity center (max err ${maxSpiErr.toExponential(2)})`, maxSpiErr < 1e-4);
  check(`Claim 2: D_i O_i concur at U (max rel err ${maxUErr.toExponential(2)})`, maxUErr < 1e-4);
  check(`Claim 4a: three A-circles concur at V (max rel err ${maxVErr.toExponential(2)})`, maxVErr < 1e-4);
  check(`Claim 4b: three B-circles concur at W (max rel err ${maxWErr.toExponential(2)})`, maxWErr < 1e-4);
  check(`Claim 5: O_i lies on circles D_i A_j A_k and D_i B_j B_k (max rel err ${maxCoincErr.toExponential(2)})`, maxCoincErr < 1e-5);
  check(`Claim 3 & 6: O1, O2, O3, U, V, W are concyclic (max rel err ${maxSixCircleErr.toExponential(2)})`, maxSixCircleErr < 1e-4);
  check(`BestCircle() matches circumcircle(O1,O2,O3) (max rel err ${maxBestCircleErr.toExponential(2)})`, maxBestCircleErr < 1e-4);
  check(`proof caveat confirmed: non-convex O2VO3U occurs (${nonConvexCount}/${checkedCount}) yet 6-point concyclicity still holds`, nonConvexCount > 50);
}

/* --------------------- 2b. locus of U and two-triplet claim (fixed F1,F2,F3) */

{
  // Fix three directly similar figures F1, F2, F3.
  const mapPt = (z, scale, ang, tr) =>
    cAdd(cMul(z, { x: scale * Math.cos(ang), y: scale * Math.sin(ang) }), tr);
  const f1 = (z) => z;
  const f2 = (z) => mapPt(z, 0.78, 1.05, { x: 130, y: 75 });
  const f3 = (z) => mapPt(z, 1.25, -0.85, { x: 55, y: 205 });

  const pRef = { x: 20, y: 30 }, qRef = { x: 90, y: 55 };
  const baseState = {
    ...C.start(),
    A: [f1(pRef), f2(pRef), f3(pRef)],
    B: [f1(qRef), f2(qRef), f3(qRef)],
  };
  const baseG = C.compute(baseState);
  const simC = baseG.simCircle;

  // Sweep 72 homologous lines around F1; check O1, O2, O3 stay fixed and U
  // traces the entire circle of similitude.
  let maxFixedOErr = 0;
  let maxLocusErr = 0;
  const angles = [];

  for (let k = 0; k < 72; k++) {
    const theta = (k / 72) * 2 * Math.PI;
    const p = { x: 40 + 30 * Math.cos(theta), y: 50 + 30 * Math.sin(theta) };
    const q = { x: p.x + 60 * Math.cos(theta + 0.7), y: p.y + 60 * Math.sin(theta + 0.7) };
    const st = { ...C.start(), A: [f1(p), f2(p), f3(p)], B: [f1(q), f2(q), f3(q)] };
    const g = C.compute(st);
    for (let i = 0; i < 3; i++) {
      const e = dist(g.O[i], baseG.O[i]);
      if (e > maxFixedOErr) maxFixedOErr = e;
    }
    const eU = Math.abs(dist(g.U, simC.center) - simC.radius) / simC.radius;
    if (eU > maxLocusErr) maxLocusErr = eU;
    angles.push(Math.atan2(g.U.y - simC.center.y, g.U.x - simC.center.x));
  }

  angles.sort((a, b) => a - b);
  let maxGap = 2 * Math.PI - (angles[angles.length - 1] - angles[0]);
  for (let i = 1; i < angles.length; i++) maxGap = Math.max(maxGap, angles[i] - angles[i - 1]);

  check(`fixed figures keep O1, O2, O3 invariant across 72 homologous lines (max err ${maxFixedOErr.toExponential(2)})`, maxFixedOErr < 1e-6);
  check(`Claim 3 (locus): U traces the full circle of similitude (max rel err ${maxLocusErr.toExponential(2)}, max gap ${(maxGap * 180 / Math.PI).toFixed(1)} deg)`,
    maxLocusErr < 1e-6 && maxGap < 0.35);

  // Claim 7: two triplets of homologous lines give directly similar triangles
  // D1D2D3 and D'1D'2D'3 whose spiral similarity center lies on the circle of similitude.
  let maxSimDiff = 0;
  let maxTriCenterErr = 0;
  for (let k = 0; k < 20; k++) {
    const a1 = k * 0.31, a2 = a1 + 1.2;
    const p1 = { x: 10 + 40 * Math.cos(a1), y: 20 + 40 * Math.sin(a1) };
    const q1 = { x: p1.x + 55 * Math.cos(a1 + 0.5), y: p1.y + 55 * Math.sin(a1 + 0.5) };
    const p2 = { x: 35 + 45 * Math.cos(a2), y: -15 + 45 * Math.sin(a2) };
    const q2 = { x: p2.x + 65 * Math.cos(a2 - 0.9), y: p2.y + 65 * Math.sin(a2 - 0.9) };
    const g1 = C.compute({ ...C.start(), A: [f1(p1), f2(p1), f3(p1)], B: [f1(q1), f2(q1), f3(q1)] });
    const g2 = C.compute({ ...C.start(), A: [f1(p2), f2(p2), f3(p2)], B: [f1(q2), f2(q2), f3(q2)] });

    const r1 = cDiv(cSub(g1.D[1], g1.D[0]), cSub(g1.D[2], g1.D[0]));
    const r2 = cDiv(cSub(g2.D[1], g2.D[0]), cSub(g2.D[2], g2.D[0]));
    maxSimDiff = Math.max(maxSimDiff, dist(r1, r2));

    const S = spiCenterAlg(g1.D[0], g1.D[1], g2.D[0], g2.D[1]);
    if (S) {
      const eS = Math.abs(dist(S, simC.center) - simC.radius) / simC.radius;
      maxTriCenterErr = Math.max(maxTriCenterErr, eS);
    }
  }
  check(`Claim 7: two triplets give directly similar D1D2D3 triangles (max shape diff ${maxSimDiff.toExponential(2)})`, maxSimDiff < 1e-8);
  check(`Claim 7: spiral similarity center between D1D2D3 and D'1D'2D'3 lies on circle of similitude (max rel err ${maxTriCenterErr.toExponential(2)})`, maxTriCenterErr < 1e-6);
}

/* ----------------------------------------------------- 2c. edge cases */

{
  // Parallel equal-length segments (pure translation): O[2] is at infinity.
  const trState = {
    ...C.start(),
    A: [{ x: 50, y: 100 }, { x: 120, y: 180 }, { x: 240, y: 70 }],
    B: [{ x: 150, y: 100 }, { x: 220, y: 180 }, { x: 290, y: 160 }],
  };
  const gTr = C.compute(trState);
  check("pure translation (parallel equal segments) gives null D3 and O3 without NaN",
    gTr.D[2] === null && gTr.O[2] === null && gTr.circleP === null);

  // Parallel unequal-length segments (pure homothety): algebraic center exists,
  // but D3 is at infinity so the circle-intersection construction returns null.
  const homState = {
    ...C.start(),
    A: [{ x: 50, y: 100 }, { x: 120, y: 180 }, { x: 240, y: 70 }],
    B: [{ x: 150, y: 100 }, { x: 270, y: 180 }, { x: 290, y: 160 }],
  };
  const gHom = C.compute(homState);
  const oHomAlg = spiCenterAlg(homState.A[0], homState.B[0], homState.A[1], homState.B[1]);
  check("pure homothety: algebraic center exists while applet circle construction gives null D3/O3",
    oHomAlg !== null && Number.isFinite(oHomAlg.x) && gHom.D[2] === null && gHom.O[2] === null);

  // Zero-length segment: no crash, no NaN.
  const zeroState = {
    ...C.start(),
    A: [{ x: 100, y: 100 }, { x: 180, y: 150 }, { x: 250, y: 80 }],
    B: [{ x: 100, y: 100 }, { x: 140, y: 110 }, { x: 260, y: 140 }],
  };
  const gZero = C.compute(zeroState);
  check("zero-length segment degrades cleanly without NaN",
    gZero.sides[0] === null && gZero.D[1] === null && gZero.D[2] === null);
}

/* ------------------ 3. independent second transcription of bytecode */

function appletCompute(A, B) {
  // Literal transcription of ThreeHomologousLinesCanvas.Compute(),
  // GetSpiSimU(), GetCircle(), Other(), BestCircle(), Average().
  const lineInt = (p1, p2, p3, p4) => {
    const dx1 = p2.x - p1.x, dy1 = p2.y - p1.y;
    const dx2 = p4.x - p3.x, dy2 = p4.y - p3.y;
    const den = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(den) < 1e-12) return null;
    const t = ((p3.x - p1.x) * dy2 - (p3.y - p1.y) * dx2) / den;
    return { x: p1.x + dx1 * t, y: p1.y + dy1 * t };
  };
  const getCircle = (p1, p2, p3) => {
    // Circumcenter via perpendicular bisectors (independent of determinant form).
    const m1 = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    const m2 = { x: (p2.x + p3.x) / 2, y: (p2.y + p3.y) / 2 };
    const q1 = { x: m1.x - (p2.y - p1.y), y: m1.y + (p2.x - p1.x) };
    const q2 = { x: m2.x - (p3.y - p2.y), y: m2.y + (p3.x - p2.x) };
    const c = lineInt(m1, q1, m2, q2);
    if (!c) return null;
    const r = (dist(c, p1) + dist(c, p2) + dist(c, p3)) / 3;
    return { center: c, radius: r };
  };
  const circInt = (c1, c2) => {
    if (!c1 || !c2) return null;
    const dx = c2.center.x - c1.center.x, dy = c2.center.y - c1.center.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-12 || d > c1.radius + c2.radius + 1e-6 || d < Math.abs(c1.radius - c2.radius) - 1e-6) return null;
    const a = (c1.radius * c1.radius - c2.radius * c2.radius + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, c1.radius * c1.radius - a * a));
    const xm = c1.center.x + (a * dx) / d, ym = c1.center.y + (a * dy) / d;
    return [
      { x: xm + (h * dy) / d, y: ym - (h * dx) / d },
      { x: xm - (h * dy) / d, y: ym + (h * dx) / d },
    ];
  };
  const other = (pts, p) => {
    if (!pts) return null;
    return dist(pts[0], p) < 1 ? pts[1] : pts[0];
  };
  const avg3 = (p, q, r) => ({ x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 });

  const D = [], O = [], Circles = [[], [], []];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    D[i] = lineInt(A[j], B[j], A[k], B[k]);
    Circles[i][0] = getCircle(A[j], A[k], D[i]);
    Circles[i][1] = getCircle(B[j], B[k], D[i]);
    O[i] = other(circInt(Circles[i][0], Circles[i][1]), D[i]);
  }
  const cevians = [0, 1, 2].map((i) => (dist(O[i], D[i]) > 2 ? [O[i], D[i]] : null));
  const U = avg3(
    lineInt(cevians[0][0], cevians[0][1], cevians[1][0], cevians[1][1]),
    lineInt(cevians[1][0], cevians[1][1], cevians[2][0], cevians[2][1]),
    lineInt(cevians[2][0], cevians[2][1], cevians[0][0], cevians[0][1])
  );
  const V = avg3(
    other(circInt(Circles[0][0], Circles[1][0]), A[2]),
    other(circInt(Circles[1][0], Circles[2][0]), A[0]),
    other(circInt(Circles[2][0], Circles[0][0]), A[1])
  );
  const W = avg3(
    other(circInt(Circles[0][1], Circles[1][1]), B[2]),
    other(circInt(Circles[1][1], Circles[2][1]), B[0]),
    other(circInt(Circles[2][1], Circles[0][1]), B[1])
  );
  let i0 = 0, i1 = 1;
  let dMax = dist(O[0], O[1]);
  if (dist(O[0], O[2]) > dMax) { i1 = 2; dMax = dist(O[0], O[2]); }
  if (dist(O[1], O[2]) > dMax) { i0 = 1; i1 = 2; }
  const CircleP = getCircle(U, O[i0], O[i1]);
  return { D, O, U, V, W, CircleP };
}

{
  let compared = 0;
  let maxDiff = 0;
  const cases = [C.start()];
  for (let n = 0; n < 100; n++) cases.push(makeRandomConfig());

  for (const st of cases) {
    const g = C.compute(st);
    if (!g.U || !g.V || !g.W || !g.circleP || g.circleP.radius > 3000) continue;
    if (g.D.some((d, i) => !d || !g.O[i] || dist(d, g.O[i]) <= 2.5)) continue;
    // Skip cases where O_i is within 1 px of D_i (where the applet's <1 Other() threshold is ambiguous).
    if (g.O.some((o, i) => dist(o, g.D[i]) < 2)) continue;
    if (dist(g.V, st.A[0]) < 2 || dist(g.V, st.A[1]) < 2 || dist(g.V, st.A[2]) < 2) continue;
    if (dist(g.W, st.B[0]) < 2 || dist(g.W, st.B[1]) < 2 || dist(g.W, st.B[2]) < 2) continue;
    try {
      const ref = appletCompute(st.A, st.B);
      if (!ref.U || !ref.V || !ref.W || !ref.CircleP) continue;
      compared++;
      for (let i = 0; i < 3; i++) {
        maxDiff = Math.max(maxDiff, dist(g.D[i], ref.D[i]), dist(g.O[i], ref.O[i]));
      }
      maxDiff = Math.max(
        maxDiff,
        dist(g.U, ref.U),
        dist(g.V, ref.V),
        dist(g.W, ref.W),
        dist(g.circleP.center, ref.CircleP.center),
        Math.abs(g.circleP.radius - ref.CircleP.radius)
      );
    } catch (_) {
      // Skip degenerate cases in literal transcription.
    }
  }
  check(`core agrees with independent bytecode transcription over ${compared} cases (max diff ${maxDiff.toExponential(2)})`,
    compared >= 50 && maxDiff < 1e-4);
}

done("three-homologous-lines");
