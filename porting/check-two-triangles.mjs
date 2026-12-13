#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-triangles/two-triangles-core.js.
 *
 *   node porting/check-two-triangles.mjs
 *
 * The applet is an illustration, so there is no game tree to walk: the whole
 * parameter space is a triangle, a concurrency point and a fraction along one
 * side. This test
 *
 *   1. checks the opening figure against the applet's init() formula,
 *   2. writes the applet's own methods a second time, straight from the
 *      bytecode (GeoSDoub.Intersect with its |det| < 1 threshold,
 *      GetParallelTo, Barycentrics' Heron areas and orientation signs,
 *      DrawOneReflection and ComputeCenter), and compares every constructed
 *      point with the core on a grid of triangles and fractions,
 *   3. checks the claims the page makes about this applet: the walk always
 *      returns to AB; with X at the centroid it closes into a triangle at
 *      s = 2/3 (red) and s = 1/3 (blue) whatever the triangle; the two closed
 *      triangles are equal and centrally symmetric about the applet's centre,
 *      the complement of the isotomic conjugate of the point where the
 *      cevians meet; and the page's Tucker-circle remark (the six points are
 *      concyclic when the cevians are altitudes, and not in general).
 *
 * The page's billiard, Lemoine-circle and Katsuura-iteration applets are
 * other Java classes on the same page; only TwoTriangles is ported here.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-triangles/two-triangles-core.js", "TwoTrianglesCore");

/* ==================================================== the applet, a second time
 * As literal as the bytecode allows, keeping the Java names and their order.
 */

const jp = (x, y) => ({ x, y });
const jDist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** GeoSDoub.GetParallelTo(A,B,C) = A + 100*(B - C). */
function jGetParallelTo(A, B, Cp) {
  return jp(A.x + 100 * (B.x - Cp.x), A.y + 100 * (B.y - Cp.y));
}

/**
 * GeoSDoub.Intersect(a,b,c,d): its exact determinant, and a point with no
 * position when |det| is below 1.
 */
function jIntersect(a, b, c, d) {
  const l4 = a.y - b.y;
  const l6 = b.x - a.x;
  const l8 = a.x * b.y - a.y * b.x;
  const l10 = c.y - d.y;
  const l12 = d.x - c.x;
  const l14 = c.x * d.y - c.y * d.x;
  const l16 = l6 * l14 - l12 * l8;
  const l18 = l8 * l10 - l14 * l4;
  const l20 = l4 * l12 - l10 * l6;
  if (Math.abs(l20) < 1) return jp(NaN, NaN);
  return jp(l16 / l20, l18 / l20);
}

/** GeoSDoub.FindOrientation(p,q,r): +1 above the line, -1 on or below. */
function jOrientation(p, q, r) {
  const v = r.x * (p.y - q.y) + r.y * (q.x - p.x) + (p.x * q.y - q.x * p.y);
  return v > 0 ? 1 : -1;
}

/** Barycentrics.Area(p,q,r): Heron's formula. */
function jArea(p, q, r) {
  const a = jDist(q, r), b = jDist(r, p), c = jDist(p, q);
  const s = (a + b + c) / 2;
  return Math.sqrt(s * (s - a) * (s - b) * (s - c));
}

/** Barycentrics.FromPoint(P, [A,B,C]). */
function jFromPoint(P, tri) {
  const [A, B, Cp] = tri;
  const total = jArea(A, B, Cp);
  const o = jOrientation(A, B, Cp);
  const part = (p, q, r) => ((o === jOrientation(p, q, r) ? jArea(p, q, r) : -jArea(p, q, r)) / total);
  return [part(P, B, Cp), part(A, P, Cp), part(A, B, P)];
}

/** Barycentrics.FromCoordinates(coords, [A,B,C]). */
function jFromCoordinates(coords, tri) {
  const sum = coords[0] + coords[1] + coords[2];
  return jp(
    (coords[0] * tri[0].x + coords[1] * tri[1].x + coords[2] * tri[2].x) / sum,
    (coords[0] * tri[0].y + coords[1] * tri[1].y + coords[2] * tri[2].y) / sum,
  );
}

/** TwoTrianglesCanvas.ComputeCenter: invert, then add pairs (see the core). */
function jComputeCenter(mid, tri) {
  const b = jFromPoint(mid, tri);
  if (b[0] === 0 || b[1] === 0 || b[2] === 0) return null;
  const x = [1 / b[0], 1 / b[1], 1 / b[2]];
  const y = [x[1] + x[2], x[2] + x[0], x[0] + x[1]];
  return jFromCoordinates(y, tri);
}

/** TwoTrianglesCanvas.DrawOneReflection(g,P,L3,L4,L5,color,show): its 3 points. */
function jDrawOneReflection(P, L3, L4, L5, mid) {
  const arr = new Array(3);
  let q = jIntersect(P, jGetParallelTo(P, L4, mid), L3, L5);
  arr[0] = q;
  q = jIntersect(q, jGetParallelTo(q, L3, mid), L4, L5);
  arr[1] = q;
  q = jIntersect(q, jGetParallelTo(q, L5, mid), L3, L4);
  arr[2] = q;
  return arr;
}

/**
 * The fixed point of the walk, found from the transcription alone: the walk
 * from fraction s ends at an affine function of s, so two evaluations at 0
 * and 1 give the whole map.
 */
function jFixedPoint(tri, X, order) {
  const at = (s) => {
    const P = C.lerp(tri[0], tri[1], s);
    const arr = jDrawOneReflection(P, tri[order[0]], tri[order[1]], tri[order[2]], X);
    const b = jFromPoint(arr[2], tri);
    return b[1];
  };
  const f0 = at(0), f1 = at(1);
  const a = f1 - f0;
  if (!Number.isFinite(a) || Math.abs(1 - a) < 1e-12) return null;
  return f0 / (1 - a);
}

/** TwoTrianglesCanvas.init: the three corners laid out on the canvas. */
function jInitPoints(width, height) {
  const angle = 2.0943951023931953; // the class constant
  const rx = width / 2;
  const ry = height * 2 / 3;
  const size = Math.min(rx, ry) / 2;
  const points = new Array(3);
  for (let i = 0; i < 3; i++) {
    const t = i - 1;
    const x = rx + size * Math.sin(angle * t);
    const y = ry - size * Math.cos(angle * t);
    points[(i + 1) % 3] = jp(x, y);
  }
  return points;
}

const jCentroid = (A, B, Cp) => jp((A.x + B.x + Cp.x) / 3, (A.y + B.y + Cp.y) / 3);

/* ============================================================== small helpers */

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const isNaNPoint = (p) => !!p && (Number.isNaN(p.x) || Number.isNaN(p.y));
const samePoint = (a, b, tol = 1e-7) => {
  if (a === null || b === null) return a === b;
  if (isNaNPoint(a) || isNaNPoint(b)) return isNaNPoint(a) && isNaNPoint(b);
  return C.dist(a, b) <= tol;
};
const cross = (p, q) => p.x * q.y - p.y * q.x;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const onSide = (P, tri, tol = 1e-9) => {
  const b = C.barycentric(P, tri);
  return !!b && b.every((v) => v > -tol);
};
const sideOf = (P, tri, index, tol = 1e-9) => {
  const b = C.barycentric(P, tri);
  return !!b && Math.abs(b[index]) <= tol && b[(index + 1) % 3] > -tol && b[(index + 2) % 3] > -tol;
};
const parallel = (p, q, r, s, tol = 1e-9) => {
  const u = sub(q, p), v = sub(s, r);
  return Math.abs(cross(u, v)) <= tol * Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
};

function circumcenter(P, Q, R) {
  const d = 2 * (P.x * (Q.y - R.y) + Q.x * (R.y - P.y) + R.x * (P.y - Q.y));
  if (Math.abs(d) < 1e-12) return null;
  const p2 = P.x * P.x + P.y * P.y, q2 = Q.x * Q.x + Q.y * Q.y, r2 = R.x * R.x + R.y * R.y;
  return {
    x: (p2 * (Q.y - R.y) + q2 * (R.y - P.y) + r2 * (P.y - Q.y)) / d,
    y: (p2 * (R.x - Q.x) + q2 * (P.x - R.x) + r2 * (Q.x - P.x)) / d,
  };
}
function concyclic(points, tol = 1e-7) {
  const centre = circumcenter(points[0], points[1], points[2]);
  if (!centre) return false;
  const radius = C.dist(centre, points[0]);
  return points.every((p) => Math.abs(C.dist(centre, p) - radius) <= tol);
}

/* The parameter space: every integer triangle A=(0,0), B=(10,0),
   C=(cx,cy) with cx from -4 to 10 and cy from 2 to 10, by 2, and nine
   fractions along AB. 40 shapes x 9 fractions per order. */
const TRIANGLES = [];
for (let cx = -4; cx <= 10; cx += 2) {
  for (let cy = 2; cy <= 10; cy += 2) {
    TRIANGLES.push([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: cx, y: cy }]);
  }
}
const FRACTIONS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];

/* ==================================================== 1. the opening figure */

{
  const s = C.start();
  const j = jInitPoints(C.WIDTH, C.HEIGHT);
  check("the opening corners are the applet's init() formula",
    [s.A, s.B, s.C].every((p, i) => samePoint(p, j[i])), JSON.stringify([s.A, s.B, s.C]));
  const sides = [C.dist(s.A, s.B), C.dist(s.B, s.C), C.dist(s.C, s.A)];
  check("the opening triangle is equilateral (the corners are 120 degrees apart)",
    near(sides[0], sides[1], 1e-9) && near(sides[1], sides[2], 1e-9), sides.join(" "));
  check("the opening boxes match the applet: Red on, the other five off",
    s.show.red && !s.show.blue && !s.show.cevians && !s.show.connections &&
    !s.show.center && !s.show.reflection);
  const f = C.compute(s);
  check("the opening dots are at 0.7 and 0.2 of AB (CreateMidPoint(0.3) and (0.8))",
    near(C.parameterOnSide(s.A, s.B, f.red.start), 0.7) &&
    near(C.parameterOnSide(s.A, s.B, f.blue.start), 0.2));
  check("the meeting point starts at the centroid of the opening triangle",
    samePoint(s.X, jCentroid(s.A, s.B, s.C)) && samePoint(f.centroid, jCentroid(s.A, s.B, s.C)));
}

/* ============================ 2. the core against the applet's own methods */

{
  let worstRed = 0, worstBlue = 0, worstFeet = 0, worstCentre = 0, cases = 0;
  let badRed = 0, badBlue = 0, badFeet = 0, badCentre = 0;
  for (const tri of TRIANGLES) {
    const [A, B, Cp] = tri;
    const O = circumcenter(A, B, Cp);
    const points = [
      jCentroid(A, B, Cp),
      C.fromBarycentric([0.3, 0.5, 0.2], tri),
      { x: A.x + B.x + Cp.x - 2 * O.x, y: A.y + B.y + Cp.y - 2 * O.y },
    ];
    for (const X of points) {
      for (const s of FRACTIONS) {
        const P = C.lerp(A, B, s);
        const coreRed = C.construct(P, tri, X, C.RED_ORDER);
        const javaRed = jDrawOneReflection(P, A, B, Cp, X);
        const coreBlue = C.construct(P, tri, X, C.BLUE_ORDER);
        const javaBlue = jDrawOneReflection(P, B, A, Cp, X);
        for (let i = 0; i < 3; i++) {
          if ((coreRed[i] === null) !== isNaNPoint(javaRed[i])) badRed++;
          else if (coreRed[i]) worstRed = Math.max(worstRed, C.dist(coreRed[i], javaRed[i]));
          if ((coreBlue[i] === null) !== isNaNPoint(javaBlue[i])) badBlue++;
          else if (coreBlue[i]) worstBlue = Math.max(worstBlue, C.dist(coreBlue[i], javaBlue[i]));
        }
        cases++;
      }
      for (const [p, q, r, t] of [[A, X, B, Cp], [B, X, Cp, A], [Cp, X, A, B]]) {
        const core = C.intersect(p, q, r, t);
        const java = jIntersect(p, q, r, t);
        if ((core === null) !== isNaNPoint(java)) badFeet++;
        else if (core) worstFeet = Math.max(worstFeet, C.dist(core, java));
      }
      const coreCentre = C.computeCenter(X, tri);
      const rawCentre = jComputeCenter(X, tri);
      const javaCentre = rawCentre && Number.isFinite(rawCentre.x) ? rawCentre : null;
      if ((coreCentre === null) !== (javaCentre === null)) badCentre++;
      else if (coreCentre) worstCentre = Math.max(worstCentre, C.dist(coreCentre, javaCentre));
    }
  }
  check(`the red walk matches DrawOneReflection on ${TRIANGLES.length} triangles x 3 points x ${FRACTIONS.length} fractions`,
    badRed === 0 && worstRed < 1e-6, `worst ${worstRed}, ${badRed} different`);
  check("the blue walk matches DrawOneReflection too", badBlue === 0 && worstBlue < 1e-6,
    `worst ${worstBlue}, ${badBlue} different`);
  check("the cevian feet match DrawReflections' Intersect calls", badFeet === 0 && worstFeet < 1e-6,
    `worst ${worstFeet}, ${badFeet} different`);
  check("the centre matches ComputeCenter (Heron areas, orientation signs, pairwise sums)",
    badCentre === 0 && worstCentre < 1e-6, `worst ${worstCentre}, ${badCentre} different, ${cases} walk cases`);
}

/* ================================== 3. the page's claims, over every shape */

{
  // "after bouncing twice from each side... returns to its starting point":
  // the walk always ends on the line AB again.
  let worstSide = 0;
  for (const tri of TRIANGLES) {
    const G = C.centroid(...tri);
    for (const s of FRACTIONS) {
      for (const order of [C.RED_ORDER, C.BLUE_ORDER]) {
        const path = C.construct(C.lerp(tri[0], tri[1], s), tri, G, order);
        if (!path[2]) { worstSide = Infinity; continue; }
        const b = C.barycentric(path[2], tri);
        worstSide = Math.max(worstSide, Math.abs(b[2]));
      }
    }
  }
  check("every walk ends on the line AB again", worstSide < 1e-9, `worst ${worstSide}`);

  // The fixed points: 2/3 for the red order, 1/3 for the blue one, for every
  // triangle, and the two are different.
  let worstFixed = 0;
  for (const tri of TRIANGLES) {
    const G = C.centroid(...tri);
    const fr = C.fixedPoint(tri, G, C.RED_ORDER);
    const fb = C.fixedPoint(tri, G, C.BLUE_ORDER);
    worstFixed = Math.max(worstFixed, Math.abs(fr - 2 / 3), Math.abs(fb - 1 / 3));
    if (near(fr, fb)) worstFixed = Infinity;
  }
  check("the red walk closes exactly at s = 2/3 and the blue one at s = 1/3, for every triangle",
    worstFixed < 1e-9, `worst ${worstFixed}`);

  // At those fractions each closed triangle is inscribed (a vertex on each
  // side) and its sides are parallel to the medians.
  let worstInside = 0, worstParallel = 0;
  for (const tri of TRIANGLES) {
    const [A, B, Cp] = tri;
    const G = C.centroid(A, B, Cp);
    const red = C.construct(C.lerp(A, B, 2 / 3), tri, G, C.RED_ORDER);
    const blue = C.construct(C.lerp(A, B, 1 / 3), tri, G, C.BLUE_ORDER);
    const redTri = [C.lerp(A, B, 2 / 3), red[0], red[1]];
    const blueTri = [C.lerp(A, B, 1 / 3), blue[0], blue[1]];
    for (const T of [redTri, blueTri]) {
      if (!T.every((P) => onSide(P, tri))) worstInside = Infinity;
    }
    if (!sideOf(redTri[0], tri, 2) || !sideOf(redTri[1], tri, 1) || !sideOf(redTri[2], tri, 0)) worstInside = Infinity;
    if (!sideOf(blueTri[0], tri, 2) || !sideOf(blueTri[1], tri, 0) || !sideOf(blueTri[2], tri, 1)) worstInside = Infinity;
    // Red: P->R1 is parallel to GB, R1->R2 to GA, R2->P to GC.
    const pairsRed = [[redTri[0], redTri[1], B, G], [redTri[1], redTri[2], A, G], [redTri[2], redTri[0], Cp, G]];
    // Blue: Q->B1 is parallel to GA, B1->B2 to GB, B2->Q to GC.
    const pairsBlue = [[blueTri[0], blueTri[1], A, G], [blueTri[1], blueTri[2], B, G], [blueTri[2], blueTri[0], Cp, G]];
    for (const [p, q, r, t] of pairsRed.concat(pairsBlue)) {
      if (!parallel(p, q, r, t)) worstParallel = Infinity;
    }
  }
  check("each closed triangle has one vertex on each side, in the order the walk visits them",
    worstInside === 0, "a vertex left its side");
  check("each side of a closed triangle is parallel to a median",
    worstParallel === 0, "a side was not parallel");

  // "the triangles are still equal and centrally symmetric": congruent side
  // lengths, and a half turn about the centre swaps the two triangles.
  let worstEqual = 0, worstSymmetric = 0;
  for (const tri of TRIANGLES) {
    const [A, B, Cp] = tri;
    const G = C.centroid(A, B, Cp);
    const red = C.construct(C.lerp(A, B, 2 / 3), tri, G, C.RED_ORDER);
    const blue = C.construct(C.lerp(A, B, 1 / 3), tri, G, C.BLUE_ORDER);
    const T1 = [C.lerp(A, B, 2 / 3), red[0], red[1]];
    const T2 = [C.lerp(A, B, 1 / 3), blue[0], blue[1]];
    const sides = (T) => [C.dist(T[0], T[1]), C.dist(T[1], T[2]), C.dist(T[2], T[0])].sort((a, b) => a - b);
    const s1 = sides(T1), s2 = sides(T2);
    worstEqual = Math.max(worstEqual, ...s1.map((v, i) => Math.abs(v - s2[i]) / Math.max(1, v)));
    for (const v of T1) {
      const mirror = { x: 2 * G.x - v.x, y: 2 * G.y - v.y };
      worstSymmetric = Math.max(worstSymmetric, Math.min(...T2.map((w) => C.dist(w, mirror))));
    }
  }
  check("the two closed triangles are equal (the same three side lengths)",
    worstEqual < 1e-9, `worst ${worstEqual}`);
  check("a half turn about the centroid swaps the two closed triangles",
    worstSymmetric < 1e-9, `worst ${worstSymmetric}`);

  // For the equilateral opening triangle the two are equilateral and make the
  // Star of David.
  const s0 = C.start();
  const tri0 = [s0.A, s0.B, s0.C];
  const G0 = C.centroid(...tri0);
  const red0 = C.construct(C.lerp(s0.A, s0.B, 2 / 3), tri0, G0, C.RED_ORDER);
  const blue0 = C.construct(C.lerp(s0.A, s0.B, 1 / 3), tri0, G0, C.BLUE_ORDER);
  const equi = (T) => {
    const d = [C.dist(T[0], T[1]), C.dist(T[1], T[2]), C.dist(T[2], T[0])];
    return near(d[0], d[1], 1e-9) && near(d[1], d[2], 1e-9);
  };
  check("on the opening equilateral triangle both closed triangles are equilateral (the Star of David)",
    equi([C.lerp(s0.A, s0.B, 2 / 3), red0[0], red0[1]]) &&
    equi([C.lerp(s0.A, s0.B, 1 / 3), blue0[0], blue0[1]]));
}

/* ============================== 4. the same theorem for any concurrent cevians */

{
  const rnd = rng(7);
  const randomTriangle = () => {
    const A = { x: 0, y: 0 };
    const B = { x: 8 + 4 * rnd(), y: 0 };
    const Cp = { x: -1 + 11 * rnd(), y: 2 + 8 * rnd() };
    return [A, B, Cp];
  };
  let worstEqual = 0, worstSym = 0, worstCentre = 0, cases = 0, notClosed = 0;
  for (let k = 0; k < 900; k++) {
    const tri = randomTriangle();
    if (Math.abs(cross(sub(tri[1], tri[0]), sub(tri[2], tri[0]))) < 8) continue;
    const u = 0.1 + 0.6 * rnd(), v = 0.1 + 0.6 * rnd();
    if (u + v > 0.9) continue;
    const X = C.fromBarycentric([1 - u - v, u, v], tri);
    const sr = jFixedPoint(tri, X, C.RED_ORDER);
    const sb = jFixedPoint(tri, X, C.BLUE_ORDER);
    if (sr === null || sb === null || sr < 0 || sr > 1 || sb < 0 || sb > 1) continue;
    const red = C.construct(C.lerp(tri[0], tri[1], sr), tri, X, C.RED_ORDER);
    const blue = C.construct(C.lerp(tri[0], tri[1], sb), tri, X, C.BLUE_ORDER);
    if (red.some((p) => !p) || blue.some((p) => !p)) continue;
    const rr = C.returnFraction(sr, tri, X, C.RED_ORDER);
    const rb = C.returnFraction(sb, tri, X, C.BLUE_ORDER);
    if (rr === null || rb === null ||
        C.dist(C.lerp(tri[0], tri[1], rr), C.lerp(tri[0], tri[1], sr)) > 1e-9 ||
        C.dist(C.lerp(tri[0], tri[1], rb), C.lerp(tri[0], tri[1], sb)) > 1e-9) notClosed++;
    const T1 = [C.lerp(tri[0], tri[1], sr), red[0], red[1]];
    const T2 = [C.lerp(tri[0], tri[1], sb), blue[0], blue[1]];
    const sides = (T) => [C.dist(T[0], T[1]), C.dist(T[1], T[2]), C.dist(T[2], T[0])].sort((a, b) => a - b);
    const s1 = sides(T1), s2 = sides(T2);
    worstEqual = Math.max(worstEqual, ...s1.map((v, i) => Math.abs(v - s2[i]) / Math.max(1, v)));
    const centre = C.computeCenter(X, tri);
    if (!centre) continue;
    for (const v of T1) {
      const mirror = { x: 2 * centre.x - v.x, y: 2 * centre.y - v.y };
      worstSym = Math.max(worstSym, Math.min(...T2.map((w) => C.dist(w, mirror))));
    }
    const mid = C.lerp(C.centroid(...T1), C.centroid(...T2), 0.5);
    worstCentre = Math.max(worstCentre, C.dist(mid, centre));
    cases++;
  }
  check(`for ${cases} random cevian points, the two closed triangles are equal`, notClosed === 0 && worstEqual < 1e-8,
    `worst ${worstEqual}`);
  check("and a half turn about the applet's centre for the cevian point swaps them",
    worstSym < 1e-8, `worst ${worstSym}`);
  check("the centre is the midpoint of the two triangles' centroids", worstCentre < 1e-8, `worst ${worstCentre}`);
}

/* ==================== 5. the centre: complement of the isotomic conjugate */

{
  const rnd = rng(11);
  const tri = [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: 2.5, y: 7 }];
  const G = C.centroid(...tri);
  // The applet's centre read another way: the isotomic conjugate, then the
  // half-size turn about the centroid (the "complement" map).
  const complementOfIsotomic = (P) => {
    const b = C.barycentric(P, tri);
    const iso = C.fromBarycentric(b.map((v) => 1 / v), tri);
    return { x: G.x - (iso.x - G.x) / 2, y: G.y - (iso.y - G.y) / 2 };
  };
  let worstCentre = 0, count = 0;
  for (let k = 0; k < 200; k++) {
    const P = C.fromBarycentric([0.1 + rnd(), 0.1 + rnd(), 0.1 + rnd()], tri);
    const applet = C.computeCenter(P, tri);
    if (!applet) continue;
    worstCentre = Math.max(worstCentre, C.dist(applet, complementOfIsotomic(P)));
    count++;
  }
  check(`the centre is the complement of the isotomic conjugate (${count} points)`, worstCentre < 1e-9,
    `worst ${worstCentre}`);

  check("for the centroid the centre is the centroid itself", samePoint(C.computeCenter(G, tri), G));

  // The orthocenter's centre is the Lemoine point, the centre of the second
  // Lemoine circle the page names for the Tucker hexagon.
  const O = circumcenter(...tri);
  const H = { x: tri[0].x + tri[1].x + tri[2].x - 2 * O.x, y: tri[0].y + tri[1].y + tri[2].y - 2 * O.y };
  const a = C.dist(tri[1], tri[2]), b = C.dist(tri[2], tri[0]), c = C.dist(tri[0], tri[1]);
  const lemoine = C.fromBarycentric([a * a, b * b, c * c], tri);
  check("for the orthocenter the centre is the Lemoine point (the second Lemoine circle's centre)",
    samePoint(C.computeCenter(H, tri), lemoine));

  // The centroid cuts each median two to one.
  const feet = {
    a: C.intersect(tri[0], G, tri[1], tri[2]),
    b: C.intersect(tri[1], G, tri[2], tri[0]),
    c: C.intersect(tri[2], G, tri[0], tri[1]),
  };
  check("the centroid cuts each median in the ratio 2:1",
    near(C.dist(tri[0], G), 2 * C.dist(G, feet.a), 1e-9) &&
    near(C.dist(tri[1], G), 2 * C.dist(G, feet.b), 1e-9) &&
    near(C.dist(tri[2], G), 2 * C.dist(G, feet.c), 1e-9));
  check("each median foot is the midpoint of its side",
    samePoint(feet.a, C.lerp(tri[1], tri[2], 0.5)) &&
    samePoint(feet.b, C.lerp(tri[2], tri[0], 0.5)) &&
    samePoint(feet.c, C.lerp(tri[0], tri[1], 0.5)));
}

/* ============================== 6. the page's cyclic remark: Tucker, and beyond */

{
  // "When the Cevians are altitudes, the triangles combine into a Tucker
  // hexagon inscribed into the second Lemoine circle": for the orthocenter the
  // six points are concyclic. In the general case ("no longer cyclic") they are
  // not; the centroid of a scalene triangle is the general case here.
  const triangles = [
    [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 3, y: 8 }],
    [{ x: 0, y: 0 }, { x: 9, y: 0 }, { x: -1, y: 6 }],
    [{ x: 1, y: 1 }, { x: 11, y: 2 }, { x: 4, y: 9 }],
  ];
  let orthoCyclic = true, generalCyclic = false;
  for (const tri of triangles) {
    const O = circumcenter(...tri);
    const orthocentre = { x: tri[0].x + tri[1].x + tri[2].x - 2 * O.x, y: tri[0].y + tri[1].y + tri[2].y - 2 * O.y };
    {
      const sr = jFixedPoint(tri, orthocentre, C.RED_ORDER), sb = jFixedPoint(tri, orthocentre, C.BLUE_ORDER);
      const red = C.construct(C.lerp(tri[0], tri[1], sr), tri, orthocentre, C.RED_ORDER);
      const blue = C.construct(C.lerp(tri[0], tri[1], sb), tri, orthocentre, C.BLUE_ORDER);
      const six = [C.lerp(tri[0], tri[1], sr), red[0], red[1], C.lerp(tri[0], tri[1], sb), blue[0], blue[1]];
      if (!concyclic(six)) orthoCyclic = false;
    }
    const G = C.centroid(...tri);
    const sr = jFixedPoint(tri, G, C.RED_ORDER), sb = jFixedPoint(tri, G, C.BLUE_ORDER);
    const red = C.construct(C.lerp(tri[0], tri[1], sr), tri, G, C.RED_ORDER);
    const blue = C.construct(C.lerp(tri[0], tri[1], sb), tri, G, C.BLUE_ORDER);
    const six = [C.lerp(tri[0], tri[1], sr), red[0], red[1], C.lerp(tri[0], tri[1], sb), blue[0], blue[1]];
    if (concyclic(six)) generalCyclic = true;
  }
  check("when the cevians are the altitudes the six points are concyclic (the page's Tucker hexagon)", orthoCyclic);
  check("with the medians of a scalene triangle they are not (the page: \"no longer cyclic\")", !generalCyclic);
}

/* ============================================================== 7. edge cases */

{
  // A flat triangle has no centre, and nothing throws.
  const flat = [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 100, y: 0 }];
  const s = { ...C.start(), A: flat[0], B: flat[1], C: flat[2] };
  let threw = false, f = null;
  try { f = C.compute(s); } catch (e) { threw = true; }
  check("a flat triangle gives no centre and no crash", !threw && f.center === null);

  // Clamping: corners stay on the board, dots stay on the side.
  let ok = true;
  for (const q of [{ x: -50, y: -50 }, { x: 500, y: 500 }, { x: 200, y: 400 }]) {
    const moved = C.move(C.start(), "A", q);
    if (moved.A.x < C.MARGIN || moved.A.x > C.WIDTH - C.MARGIN || moved.A.y > C.VIEW_HEIGHT - C.MARGIN) ok = false;
    const red = C.move(C.start(), "red", q);
    if (red.red < 0 || red.red > 1) ok = false;
  }
  check("moving a corner keeps it on the board and a dot keeps it on the side", ok);

  // The endpoints of AB are legal starting dots.
  const tri = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 3, y: 8 }];
  const G = C.centroid(...tri);
  check("a walk may start at either end of AB",
    !!C.construct(tri[0], tri, G, C.RED_ORDER)[2] && !!C.construct(tri[1], tri, G, C.BLUE_ORDER)[2]);

  // option() and move() leave the position they are given alone.
  const before = C.start();
  const frozen = JSON.stringify(before);
  C.option(before, "cevians", true);
  C.move(before, "A", { x: 1, y: 1 });
  check("option() and move() do not change the position they are given", JSON.stringify(before) === frozen);
}

done("two-triangles");
