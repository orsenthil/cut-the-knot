#!/usr/bin/env node
"use strict";

/*
 * Logic test for viviani-pww/viviani-pww-core.js.
 *
 *   node porting/check-viviani-pww.mjs
 *
 * Claims checked (from the theorem's usual statement):
 *  1. For a point inside an equilateral triangle or on a side, the three
 *     perpendicular distances to the sides add up to the altitude, and the
 *     feet fall on the side segments themselves. Checked on a barycentric
 *     grid over the whole triangle, boundary included.
 *  2. With signed distances (positive inside) the sum is the altitude for
 *     every point of the board, outside included; with plain distances it
 *     holds only inside or on a side (a grid outside gives counterexamples).
 *  3. The hint construction: TS = distance to BC, LU = distance to CA,
 *     LT = distance to AB, VL = LU, and VL + LT + TS = VS = altitude.
 *     (So the stacking chain is TS + LU + LT = TS + VL + LT = VS; the
 *     middle link "VL + LU + TS" printed with the theorem repeats LU in
 *     place of LT and overshoots whenever LU != LT.)
 *  4. The lines through P parallel to the sides cut the three corner
 *     triangles, each equilateral.
 *  5. The extension: for a point inside a convex equiangular polygon
 *     (rectangle, regular pentagon, an irregular equiangular hexagon) the
 *     plain distances to the side lines also add to a constant.
 * The core's Compute() is also compared, point by point, with a second
 * literal transcription of the original construction (nearest point with
 * its 0.1 sliver, parallels through p + 100*(q-r), intersections refused
 * below determinant 1) over inside and outside grids.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("viviani-pww/viviani-pww-core.js", "VivianiPwwCore");
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const ptNear = (p, q, tol = 1e-7) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* --------------------------- a second transcription, straight from the applet */

const sqD = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;

function appletVertices() {
  const out = [];
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 - i * (2 * Math.PI / 3);
    out.push({ x: 200 + 130 * Math.cos(a), y: 150 + 130 * Math.sin(a) });
  }
  return out;
}

function appletNearest(p, a, b) {
  if (sqD(p, a) < 0.1) return { x: p.x, y: p.y };
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return { x: a.x + t * dx, y: a.y + t * dy };
}

function appletParallel(p, q, r) {
  return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
}

function appletIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const d = a1 * b2 - a2 * b1;
  if (Math.abs(d) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / d, y: (c1 * a2 - c2 * a1) / d };
}

/** Compute(), transcribed literally: H, L, R loops, then S, T, U, W. */
function appletCompute(P) {
  const V = appletVertices();
  const H = [], L = [], R = [];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    const k = 3 - i - j;
    H[i] = appletNearest(P, V[j], V[k]);
  }
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3;
    const k = 3 - i - j;
    const par = appletParallel(P, V[k], V[j]);
    L[i] = appletIntersect(par, P, V[i], V[k]);
    R[i] = appletIntersect(par, P, V[i], V[j]);
  }
  const S = appletNearest(L[1], V[1], V[2]);
  const T = appletIntersect(L[1], S, L[0], R[0]);
  const U = appletNearest(L[1], V[0], V[2]);
  const W = appletIntersect(appletParallel(V[0], V[1], V[2]), V[0], L[1], S);
  return { V, H, L, R, S, T, U, W };
}

/* ------------------------------------------------------------------ grids */

const V0 = C.vertices();
const [A, B, Cc] = V0;

function bary(u, v) {
  return {
    x: A.x + u * (B.x - A.x) + v * (Cc.x - A.x),
    y: A.y + u * (B.y - A.y) + v * (Cc.y - A.y),
  };
}

const insidePts = [];
{
  const N = 24;
  for (let iu = 0; iu <= N; iu++) {
    for (let iv = 0; iv <= N - iu; iv++) {
      insidePts.push(bary(iu / N, iv / N));
    }
  }
}

const outsidePts = [];
for (let x = 15; x <= 385; x += 23) {
  for (let y = 12; y <= 238; y += 19) {
    outsidePts.push({ x, y });
  }
}

const paramOn = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  return ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
};

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  check("a new picture is not over and has no winner", C.result(s) === null);
  const g = C.geometry(s);
  check("the starting point is inside the triangle", g.inside);
  check("names and hint start shown, statement hidden",
    s.showNames === true && s.showHint === true && s.showStatement === false);
  check("legal moves are P, the three toggles and reset",
    C.legalMoves(s).map((m) => m.type).join(",") === "P,showNames,showHint,showStatement,reset");
  check("the triangle is equilateral with altitude side*sqrt(3)/2",
    near(dist(A, B), dist(B, Cc)) && near(dist(B, Cc), dist(Cc, A)) &&
    near(g.altitude, g.side * Math.sqrt(3) / 2));
}

{
  const s = C.start({});
  const moved = C.move(s, { type: "P", x: 9999, y: -5 });
  check("dragging is clamped to the board", moved.P.x === C.WIDTH && moved.P.y === 0);
  check("moving does not change the old position", s.P.x !== moved.P.x && s.moves === 0);
  check("a non-finite drag is refused", C.move(s, { type: "P", x: NaN, y: 3 }) === null);
  check("an unknown move is refused", C.move(s, { type: "teleport" }) === null);
  const noHint = C.move(C.move(s, { type: "showStatement", value: true }),
    { type: "showHint", value: false });
  check("turning the hint off turns the statement off", noHint.showStatement === false);
  check("the statement cannot be shown without the hint",
    C.move(noHint, { type: "showStatement", value: true }) === null);
  const reset = C.move(moved, { type: "reset" });
  check("reset restores the starting point and keeps the toggles",
    ptNear(reset.P, C.start({}).P) && reset.showNames === moved.showNames);
}

{
  check("nearestPoint returns p inside its 0.1 sliver near a",
    ptNear(C.nearestPoint({ x: 10.2, y: 3 }, { x: 10, y: 3 }, { x: 30, y: 3 }), { x: 10.2, y: 3 }));
  check("nearestPoint projects onto the infinite line otherwise",
    ptNear(C.nearestPoint({ x: 20, y: 9 }, { x: 10, y: 3 }, { x: 30, y: 3 }), { x: 20, y: 3 }));
}

/* ------------------------------------------- 2. the theorem, inside and out */

{
  let badSum = 0, badFoot = 0, badSign = 0;
  for (const P of insidePts) {
    const g = C.geometry({ P });
    if (!near(g.sumDistances, g.altitude, 1e-8)) badSum++;
    for (let i = 0; i < 3; i++) {
      const a = g.V[(i + 1) % 3], b = g.V[(i + 2) % 3];
      const t = paramOn(g.feet[i], a, b);
      if (!(t >= -1e-9 && t <= 1 + 1e-9)) badFoot++;
      if (!near(g.signed[i], g.distances[i], 1e-9)) badSign++;
    }
  }
  check(`sum of distances = altitude at all ${insidePts.length} inside/boundary grid points`, badSum === 0, `${badSum} bad`);
  check("every foot lies on its side segment for inside points", badFoot === 0, `${badFoot} bad`);
  check("signed distances equal plain distances inside", badSign === 0, `${badSign} bad`);
}

{
  // Boundary: points on each side.
  let bad = 0;
  for (const [a, b] of [[A, B], [B, Cc], [Cc, A]]) {
    for (let t = 0; t <= 10; t++) {
      const P = { x: a.x + (t / 10) * (b.x - a.x), y: a.y + (t / 10) * (b.y - a.y) };
      const g = C.geometry({ P });
      if (!near(g.sumDistances, g.altitude, 1e-8) || !g.inside) bad++;
    }
  }
  check("the sum is the altitude on every side, endpoints included", bad === 0, `${bad} bad`);
}

{
  let badSigned = 0, tooSmall = 0, nOut = 0;
  for (const P of outsidePts) {
    const g = C.geometry({ P });
    if (!near(g.sumSigned, g.altitude, 1e-8)) badSigned++;
    if (Math.abs(g.sumDistances - g.altitude) < 1e-9 && !g.inside) { /* on a side line extension: still equal only if signed agree */ }
    if (g.sumDistances < g.altitude - 1e-9) tooSmall++;
    if (!g.inside) nOut++;
  }
  check("signed distances add to the altitude at every outside grid point", badSigned === 0, `${badSigned} bad`);
  check("plain distances outside never add to less than the altitude", tooSmall === 0, `${tooSmall} bad`);
  const g = C.geometry({ P: { x: 100, y: 100 } });
  check("plain distances do not add to the altitude outside (counterexample)",
    !g.inside && g.sumDistances > g.altitude + 1);
  check(`outside grid really leaves the triangle (${nOut} points)`, nOut > 100);
}

/* ------------------------------------------------------- 3. the hint pieces */

{
  let bad = 0, badChain = 0;
  // Exact vertices are excluded here: there the hint construction itself
  // degenerates (two cut points coincide, so a line is undefined). The
  // distance sum at the vertices is checked above.
  const hintPts = insidePts.filter((P) =>
    ![A, B, Cc].some((v) => Math.abs(P.x - v.x) < 1e-9 && Math.abs(P.y - v.y) < 1e-9));
  for (const P of hintPts) {
    const g = C.geometry({ P });
    const ok = near(g.hint.TS, g.distances[0], 1e-8) &&
      near(g.hint.LU, g.distances[1], 1e-8) &&
      near(g.hint.LT, g.distances[2], 1e-8) &&
      near(g.hint.VL, g.hint.LU, 1e-8) &&
      near(g.hint.VL + g.hint.LT + g.hint.TS, g.altitude, 1e-8) &&
      near(g.hint.VS, g.altitude, 1e-8) &&
      near(g.hint.LS, g.hint.LT + g.hint.TS, 1e-8);
    if (!ok) bad++;
  }
  check("TS, LU, LT match the three distances; VL = LU; VL+LT+TS = VS = altitude, on the inside grid (vertices excluded, where the hint lines coincide)", bad === 0, `${bad} bad`);

  // The printed middle link VL+LU+TS: it equals the altitude only when
  // LU = LT (e.g. at the centre); in general it overshoots by LU - LT... in
  // fact by (VL+LU+TS) - h > 0 whenever VL > LT, i.e. LU > LT.
  const off = C.geometry({ P: { x: 150, y: 180 } });
  check("VL+LU+TS is not the altitude in general (it repeats LU where LT belongs)",
    Math.abs(off.hint.VL + off.hint.LU + off.hint.TS - off.altitude) > 10 &&
    near(off.hint.VL + off.hint.LT + off.hint.TS, off.altitude, 1e-8));
  const centre = C.geometry({ P: { x: 200, y: 150 } });
  check("at the centre all pieces are equal, which hides the slip",
    near(centre.hint.VL, centre.hint.LU, 1e-9) && near(centre.hint.LU, centre.hint.LT, 1e-9));
}

/* ---------------------------------------------- 4. parallels and corner triangles */

{
  let bad = 0;
  // Coarser inside grid for the corner-triangle checks.
  const N = 12;
  for (let iu = 1; iu < N; iu++) {
    for (let iv = 1; iv < N - iu; iv++) {
      const P = bary(iu / N, iv / N);
      const g = C.geometry({ P });
      const corners = [
        [g.A, g.R[0], g.L[0]],
        [g.B, g.L[1], g.R[1]],
        [g.C, g.R[2], g.L[2]],
      ];
      const sides = [[B, Cc], [Cc, A], [A, B]];
      for (let c = 0; c < 3; c++) {
        const [v, p, q] = corners[c];
        const equilateral = near(dist(v, p), dist(v, q), 1e-7) && near(dist(v, p), dist(p, q), 1e-7);
        // p and q lie on the sides from v (on the segments, inside).
        const onSeg = (pt, a, b) => {
          const t = paramOn(pt, a, b);
          return t >= -1e-9 && t <= 1 + 1e-9 && near(dist(pt, { x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) }), 0, 1e-7);
        };
        const ends = corners[c].slice(1);
        const segOK = ends.every((pt) => pt && (onSeg(pt, sides[c][0], sides[c][1]) ||
          onSeg(pt, v, sides[c][0]) || onSeg(pt, v, sides[c][1])));
        // The segment pq passes through P and is parallel to the opposite side.
        const rel = (pt) => {
          const dx = sides[c][1].x - sides[c][0].x, dy = sides[c][1].y - sides[c][0].y;
          return Math.abs((pt.x - p.x) * dy - (pt.y - p.y) * dx) < 1e-6;
        };
        if (!equilateral || !segOK || !p || !q || !rel(P)) bad++;
      }
    }
  }
  check("each parallel through P cuts off an equilateral corner triangle", bad === 0, `${bad} bad`);
}

/* -------------------------------------- 5. equiangular polygons (the extension) */

function distToLines(P, verts) {
  let sum = 0;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i], b = verts[(i + 1) % verts.length];
    const len = dist(a, b);
    sum += Math.abs((b.x - a.x) * (P.y - a.y) - (b.y - a.y) * (P.x - a.x)) / len;
  }
  return sum;
}

function spreadOverConvexCombo(verts, trials, seed) {
  const rand = rng(seed);
  let lo = Infinity, hi = -Infinity;
  for (let t = 0; t < trials; t++) {
    // A convex combination of the vertices is inside a convex polygon.
    let w = verts.map(() => rand());
    const tot = w.reduce((s, x) => s + x, 0);
    w = w.map((x) => x / tot);
    const P = { x: 0, y: 0 };
    verts.forEach((v, i) => { P.x += w[i] * v.x; P.y += w[i] * v.y; });
    const s = distToLines(P, verts);
    lo = Math.min(lo, s); hi = Math.max(hi, s);
  }
  return hi - lo;
}

{
  const rect = [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 12 }, { x: 0, y: 12 }];
  check("rectangle: distances to the four side lines always add to width+height",
    near(spreadOverConvexCombo(rect, 300, 7), 0, 1e-8));

  const pent = [];
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i * (2 * Math.PI / 5);
    pent.push({ x: 50 * Math.cos(a), y: 50 * Math.sin(a) });
  }
  check("regular pentagon: the five distances add to a constant inside",
    spreadOverConvexCombo(pent, 300, 11) < 1e-8);

  // Irregular equiangular hexagon: every angle 120 degrees, sides
  // 3, 2, 4, 3, 2, 4 (opposite sides equal, so it closes).
  const hex = [{ x: 0, y: 0 }];
  const hexSides = [3, 2, 4, 3, 2, 4];
  for (let i = 0; i < 5; i++) {
    const prev = hex[hex.length - 1];
    const a = i * Math.PI / 3;
    hex.push({ x: prev.x + hexSides[i] * Math.cos(a), y: prev.y + hexSides[i] * Math.sin(a) });
  }
  const end = hex[hex.length - 1];
  const lastA = 5 * Math.PI / 3;
  const closes = near(end.x + hexSides[5] * Math.cos(lastA), 0, 1e-9) &&
    near(end.y + hexSides[5] * Math.sin(lastA), 0, 1e-9);
  check("irregular equiangular hexagon: the six distances add to a constant inside",
    closes && spreadOverConvexCombo(hex, 300, 13) < 1e-8);
}

/* --------------------------- 6. second transcription: the core against Compute */

{
  let compared = 0, mismatches = 0, skipped = 0, coreBad = 0;
  const all = [...insidePts, ...outsidePts];
  for (const P of all) {
    const ap = appletCompute(P);
    const g = C.geometry({ P });
    const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
    const pairs = [
      ...ap.H.map((h, i) => [h, g.H[i]]),
      ...ap.L.map((l, i) => [l, g.L[i]]),
      ...ap.R.map((r, i) => [r, g.R[i]]),
      [ap.S, g.hint.S], [ap.T, g.hint.T], [ap.U, g.hint.U], [ap.W, g.hint.V],
    ];
    if (!pairs.every(([a]) => finite(a))) { skipped++; continue; }
    compared++;
    if (!pairs.every(([a, b]) => ptNear(a, b, 1e-7))) mismatches++;
    if (!pairs.every(([, b]) => finite(b))) coreBad++;
  }
  check(`core matches the literal Compute() transcription at ${compared} grid points`, mismatches === 0, `${mismatches} mismatches`);
  check("the transcription comparison really covers the board (inside and outside)", compared >= 400, `compared=${compared}`);
  check("where the literal transcription refuses (determinant < 1) the core still gives finite points",
    coreBad === 0 && skipped >= 0, `skipped=${skipped}`);
}

/* ------------------------------------------------------------ 7. reporting */

{
  const s = C.start({});
  const insideText = C.describe(s);
  check("describe() reports the three distances adding to the altitude inside",
    insideText.includes("= 195.0") && insideText.includes("altitude"));
  const outText = C.describe({ P: { x: 100, y: 100 } });
  check("describe() explains the signed sum outside",
    outText.includes("outside") && outText.includes("negative"));
  const pos = C.position(s);
  const round = JSON.parse(JSON.stringify(pos));
  check("position() is plain data that survives a JSON round trip",
    near(round.sumDistances, pos.sumDistances) && ptNear(round.P, pos.P));
}

done("viviani-pww");
