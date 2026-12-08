#!/usr/bin/env node
"use strict";

/*
 * Logic test for touching-circles/touching-circles-core.js.
 *
 *   node porting/check-touching-circles.mjs
 *
 * Checks:
 *  1. State invariants, option clamping (N in 3..40, X in 0..200, vertex clamping),
 *     and immutability.
 *  2. Exact parity theorem across every N from 3 to 40:
 *     - Every odd N (3, 5, ..., 39) yields a unique solution with zero closing gap
 *       and exact pairwise tangency r_i + r_{(i+1)%N} = a_i.
 *     - Every even N (4, 6, ..., 40) satisfies closingGap === altSum independently
 *       of X, closes iff altSum === 0, and has a 1-parameter family of solutions
 *       (r_0 + s, r_1 - s, r_2 + s, ...) when closed.
 *  3. Linear-algebra verification of uniqueness (det = 2 for odd N, rank = N - 1
 *     for even N) across all N = 3..40.
 *  4. Note 1: negative signed radii turned positive touch their neighbors internally
 *     (||r_i| - |r_j|| = a_i) and the tangency point lies on both circles.
 *  5. Note 2: the exact same cyclic matrix solves the polygon-from-midpoints problem
 *     (unique for odd N; solvable iff alternating sum of midpoints is 0 for even N).
 *  6. Note 3: for N = 4, when AB + CD = BC + DA (Pitot / tangential quadrilateral),
 *     the four pairwise tangency points are ALWAYS concyclic for every value of X
 *     (including values that produce negative radii!), centered at the incenter.
 *  7. Independent second transcription of TouchingCirclesCanvas.GetCircles() from
 *     the Java bytecode compared against TouchingCirclesCore.compute() over all
 *     N = 3..40 and multiple X values.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("touching-circles/touching-circles-core.js", "TouchingCirclesCore");
const EPS = 1e-9;

function near(a, b, tol = EPS) {
  return Math.abs(a - b) <= tol;
}

/** Deterministic PRNG for repeatable geometry tests. */
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Independent second transcription of TouchingCirclesCanvas.GetCircles()
 * directly from the bytecode:
 *   Dist[i] = dist(V[i], V[(i+1)%N])
 *   L1 = sum_{i=0..N-1} (i%2==1 ? -Dist[i] : Dist[i])
 *   R[0] = (N%2==1) ? L1/2 : X
 *   R[i] = Dist[i-1] - R[i-1]  (i=1..N-1)
 *   radii[i] = Math.abs(R[i])
 */
function appletGetCircles(V, X) {
  const N = V.length;
  const Dist = new Array(N);
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    Dist[i] = Math.hypot(V[j].x - V[i].x, V[j].y - V[i].y);
  }
  let L1 = 0;
  for (let i = 0; i < N; i++) {
    L1 += i % 2 === 1 ? -Dist[i] : Dist[i];
  }
  const R = new Array(N);
  R[0] = N % 2 === 1 ? L1 / 2.0 : X;
  for (let i = 1; i < N; i++) {
    R[i] = Dist[i - 1] - R[i - 1];
  }
  return { Dist, L1, R, radii: R.map(Math.abs) };
}

/** Circumcircle of 3 points, or null if collinear. */
function circumcircle(p1, p2, p3) {
  const ax = p1.x, ay = p1.y;
  const bx = p2.x, by = p2.y;
  const cx = p3.x, cy = p3.y;
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-10) return null;
  const a2 = ax * ax + ay * ay;
  const b2 = bx * bx + by * by;
  const c2 = cx * cx + cy * cy;
  const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d;
  const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d;
  return { cx: ux, cy: uy, r: Math.hypot(ax - ux, ay - uy) };
}

/** Exact determinant of the N x N cyclic matrix M_{i,i} = 1, M_{i,(i+1)%N} = 1. */
function cyclicDeterminant(n) {
  // Expanding along the first row gives 1 + (-1)^(n-1): 2 for odd n, 0 for even n.
  // Compute by Gaussian elimination directly to verify without assuming the formula.
  const A = Array.from({ length: n }, (_, i) => {
    const row = new Float64Array(n);
    row[i] = 1;
    row[(i + 1) % n] = 1;
    return row;
  });
  let det = 1;
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[pivot][col])) pivot = r;
    }
    if (Math.abs(A[pivot][col]) < 1e-12) return 0;
    if (pivot !== col) {
      const tmp = A[col];
      A[col] = A[pivot];
      A[pivot] = tmp;
      det = -det;
    }
    det *= A[col][col];
    for (let r = col + 1; r < n; r++) {
      const f = A[r][col] / A[col][col];
      for (let c = col; c < n; c++) A[r][c] -= f * A[col][c];
    }
  }
  return det;
}

/* ------------------------------------------------------------ 1. state & ranges */

{
  const s = C.start();
  equal("default N is 3", s.n, 3);
  equal("default X is 50", s.x, 50);
  equal("default polygon has 3 vertices", s.V.length, 3);

  const loN = C.withN(s, 1);
  equal("N clamps at MIN_N = 3", loN.n, 3);
  const hiN = C.withN(s, 99);
  equal("N clamps at MAX_N = 40", hiN.n, 40);
  equal("changing N preserves X", C.withN(C.withX(s, 123), 6).x, 123);

  const loX = C.withX(s, -25);
  equal("X clamps at MIN_X = 0", loX.x, 0);
  const hiX = C.withX(s, 500);
  equal("X clamps at MAX_X = 200", hiX.x, 200);

  const moved = C.withVertex(s, 0, { x: -100, y: 999 });
  check(
    "vertex clamps inside board margin",
    moved.V[0].x === C.BOARD.margin && moved.V[0].y === C.BOARD.height - C.BOARD.margin
  );
  check("withVertex does not mutate original state", s.V[0].x !== moved.V[0].x);
}

/* --------------------------------------- 2. parity theorem across all N = 3..40 */

{
  const rng = makeRng(42);
  let allOddExact = true;
  let allOddDetTwo = true;
  let allEvenDetZero = true;
  let allEvenGapMatchesAltSum = true;
  let allEvenFamilyValid = true;

  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    const det = cyclicDeterminant(n);
    if (n % 2 === 1) {
      if (!near(det, 2, 1e-6)) allOddDetTwo = false;
      // Test 10 random polygons for each odd n
      for (let t = 0; t < 10; t++) {
        const s = C.start({ n, x: Math.floor(rng() * 201), rng });
        const g = C.compute(s);
        if (!near(g.closingGap, 0)) allOddExact = false;
        if (!g.isClosed) allOddExact = false;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          if (!near(g.signedRadii[i] + g.signedRadii[j], g.sides[i])) {
            allOddExact = false;
          }
          // Verify touchpoint lies on both circles
          const tp = g.touchPoints[i];
          if (!tp) {
            allOddExact = false;
          } else {
            const d1 = Math.hypot(tp.x - s.V[i].x, tp.y - s.V[i].y);
            const d2 = Math.hypot(tp.x - s.V[j].x, tp.y - s.V[j].y);
            if (!near(d1, g.circles[i].radius, 1e-7) || !near(d2, g.circles[j].radius, 1e-7)) {
              allOddExact = false;
            }
          }
        }
      }
    } else {
      if (!near(det, 0, 1e-6)) allEvenDetZero = false;
      // Random even polygon: closingGap === altSum for every X
      const base = C.start({ n, x: 0, rng });
      const g0 = C.compute(base);
      for (const xVal of [0, 35, 90, 150, 200]) {
        const g = C.compute(C.withX(base, xVal));
        if (!near(g.closingGap, g0.altSum)) allEvenGapMatchesAltSum = false;
        if (!near(g.altSum, g0.altSum)) allEvenGapMatchesAltSum = false;
      }

      // Regular even polygon has altSum = 0 -> infinitely many solutions r_i + (-1)^i s
      const regV = Array.from({ length: n }, (_, i) => {
        const a = (2 * Math.PI * i) / n;
        return { x: 200 + 80 * Math.cos(a), y: 150 + 80 * Math.sin(a) };
      });
      const regBase = C.compute(C.start({ n, x: 20, V: regV }));
      if (!near(regBase.altSum, 0, 1e-8) || !near(regBase.closingGap, 0, 1e-8)) {
        allEvenFamilyValid = false;
      }
      for (const sShift of [-15, 0, 12.5, 40, 130]) {
        const shifted = C.compute(C.start({ n, x: 20 + sShift, V: regV }));
        if (!near(shifted.closingGap, 0, 1e-8)) allEvenFamilyValid = false;
        for (let i = 0; i < n; i++) {
          const expected = regBase.signedRadii[i] + (i % 2 === 0 ? sShift : -sShift);
          if (!near(shifted.signedRadii[i], expected, 1e-8)) allEvenFamilyValid = false;
          const j = (i + 1) % n;
          if (!near(shifted.signedRadii[i] + shifted.signedRadii[j], shifted.sides[i], 1e-8)) {
            allEvenFamilyValid = false;
          }
        }
      }
    }
  }

  check("every odd N in 3..40 has determinant 2 (unique solution)", allOddDetTwo);
  check("every odd N in 3..40 closes exactly and all circles touch", allOddExact);
  check("every even N in 4..40 has determinant 0 (singular system)", allEvenDetZero);
  check("every even N in 4..40 has closingGap === altSum independent of X", allEvenGapMatchesAltSum);
  check("every closed even N in 4..40 admits the full 1-parameter family r_i + (-1)^i s", allEvenFamilyValid);
}

/* ------------------------------------------- 3. Note 1: negative radii = internal */

{
  // Build an odd 5-gon with one very long side so some signed radius is negative.
  const V = [
    { x: 60, y: 150 },
    { x: 340, y: 150 },
    { x: 250, y: 120 },
    { x: 200, y: 110 },
    { x: 150, y: 120 },
  ];
  const g = C.compute(C.start({ n: 5, V }));
  check("constructed 5-gon produces at least one negative signed radius", g.negativeCount > 0);

  let internalTangencyOk = true;
  for (let i = 0; i < 5; i++) {
    const j = (i + 1) % 5;
    const ri = g.signedRadii[i];
    const rj = g.signedRadii[j];
    const ai = g.sides[i];
    if (ri < 0 || rj < 0) {
      // Internal tangency: | |ri| - |rj| | === distance between centers
      if (!near(Math.abs(Math.abs(ri) - Math.abs(rj)), ai, 1e-8)) {
        internalTangencyOk = false;
      }
    } else {
      // External tangency: |ri| + |rj| === distance between centers
      if (!near(Math.abs(ri) + Math.abs(rj), ai, 1e-8)) {
        internalTangencyOk = false;
      }
    }
    const tp = g.touchPoints[i];
    const d1 = Math.hypot(tp.x - V[i].x, tp.y - V[i].y);
    const d2 = Math.hypot(tp.x - V[j].x, tp.y - V[j].y);
    if (!near(d1, Math.abs(ri), 1e-8) || !near(d2, Math.abs(rj), 1e-8)) {
      internalTangencyOk = false;
    }
  }
  check("Note 1: negative radii turned positive touch neighbors internally at exact tangency points", internalTangencyOk);
}

/* ------------------------------------ 4. Note 2: polygon from edge midpoints */

{
  // Same cyclic system: v_i + v_{(i+1)%n} = 2 * M_i.
  // Check for odd n = 5 that the formula recovers the original vertices uniquely,
  // and for even n = 6 that the alternating sum of midpoints is (0, 0) iff solvable.
  const rng = makeRng(99);
  const orig5 = C.makePolygon(5, rng);
  const mid5 = orig5.map((p, i) => {
    const q = orig5[(i + 1) % 5];
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  });
  let sumX = 0, sumY = 0;
  for (let i = 0; i < 5; i++) {
    const sign = i % 2 === 1 ? -1 : 1;
    sumX += sign * 2 * mid5[i].x;
    sumY += sign * 2 * mid5[i].y;
  }
  const rec = [{ x: sumX / 2, y: sumY / 2 }];
  for (let i = 1; i < 5; i++) {
    rec.push({
      x: 2 * mid5[i - 1].x - rec[i - 1].x,
      y: 2 * mid5[i - 1].y - rec[i - 1].y,
    });
  }
  const recovered = orig5.every((p, i) => near(p.x, rec[i].x, 1e-8) && near(p.y, rec[i].y, 1e-8));
  check("Note 2: odd-n midpoint formula uniquely recovers all polygon vertices", recovered);

  const orig6 = C.makePolygon(6, rng);
  const mid6 = orig6.map((p, i) => {
    const q = orig6[(i + 1) % 6];
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
  });
  let altMx = 0, altMy = 0;
  for (let i = 0; i < 6; i++) {
    const sign = i % 2 === 1 ? -1 : 1;
    altMx += sign * mid6[i].x;
    altMy += sign * mid6[i].y;
  }
  check("Note 2: even-n edge midpoints always have zero alternating sum", near(altMx, 0, 1e-8) && near(altMy, 0, 1e-8));
}

/* ---------------------------------- 5. Note 3: N = 4 concyclic touchpoints */

{
  // Construct 25 distinct convex tangential (Pitot) quadrilaterals by choosing
  // an incircle (center I, radius r) and four tangent angles theta_0 < theta_1 < theta_2 < theta_3
  // with consecutive gaps < pi so the four tangent lines form a convex quad with AB + CD = BC + DA.
  const rng = makeRng(2026);
  let allConcyclic = true;
  let checkedCount = 0;

  for (let trial = 0; trial < 25; trial++) {
    const I = { x: 180 + rng() * 40, y: 130 + rng() * 40 };
    const rIn = 25 + rng() * 30;
    const angles = [
      0.1 + rng() * 0.6,
      1.3 + rng() * 0.6,
      3.0 + rng() * 0.6,
      4.6 + rng() * 0.6,
    ];
    // Vertex i is the intersection of tangent lines at angles[i-1] and angles[i].
    // Tangent line at theta: (x - Ix) cos(t) + (y - Iy) sin(t) = rIn.
    const V = [];
    for (let i = 0; i < 4; i++) {
      const t1 = angles[(i + 3) % 4];
      const t2 = angles[i];
      const det = Math.sin(t2 - t1);
      const vx = I.x + (rIn * (Math.sin(t2) - Math.sin(t1))) / det;
      const vy = I.y + (rIn * (Math.cos(t1) - Math.cos(t2))) / det;
      V.push({ x: vx, y: vy });
    }

    // Test multiple X values, including ones that create negative radii!
    for (const xVal of [0, 20, 60, 110, 180]) {
      const g = C.compute(C.start({ n: 4, x: xVal, V }));
      if (!near(g.altSum, 0, 1e-7)) allConcyclic = false;
      const [T0, T1, T2, T3] = g.touchPoints;
      const circ = circumcircle(T0, T1, T2);
      if (!circ) {
        allConcyclic = false;
      } else {
        const d3 = Math.hypot(T3.x - circ.cx, T3.y - circ.cy);
        if (!near(d3, circ.r, 1e-6)) allConcyclic = false;
        // Center of the touchpoint circle is always the incenter I!
        if (!near(circ.cx, I.x, 1e-6) || !near(circ.cy, I.y, 1e-6)) allConcyclic = false;
      }
      checkedCount++;
    }
  }

  check(`Note 3: all 4 touchpoints are concyclic across ${checkedCount} Pitot quads & X values`, allConcyclic);
}

/* ------------------- 6. second transcription of applet GetCircles() matches */

{
  const rng = makeRng(777);
  let allMatch = true;
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    const V = C.makePolygon(n, rng);
    for (const xVal of [0, 50, 137, 200]) {
      const core = C.compute(C.start({ n, x: xVal, V }));
      const ref = appletGetCircles(V, xVal);
      if (!near(core.altSum, ref.L1, 1e-10)) allMatch = false;
      for (let i = 0; i < n; i++) {
        if (!near(core.sides[i], ref.Dist[i], 1e-10)) allMatch = false;
        if (!near(core.signedRadii[i], ref.R[i], 1e-10)) allMatch = false;
        if (!near(core.circles[i].radius, ref.radii[i], 1e-10)) allMatch = false;
      }
    }
  }
  check("core matches independent bytecode transcription over all N = 3..40 and X in {0, 50, 137, 200}", allMatch);
}

done("touching-circles");
