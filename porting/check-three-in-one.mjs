#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-in-one/three-in-one-core.js.
 *
 *   node porting/check-three-in-one.mjs
 *
 * The applet is an illustration, so its "parameter space" is every position of
 * four dots. The checks:
 *
 *  1. The starting position against a literal transcription of
 *     ThreeInOneCanvas.GetPoint (angle 2*PI*(i-1)/3, radius min(w,h)/5,
 *     truncation to whole pixels, K the centroid).
 *  2. A second, independent transcription of the applet's own
 *     GeoSDoub.Intersect (including its |determinant| < 1 parallel test),
 *     GeoSDoub.GetParallelTo, and of both proof constructions (G, H and D'),
 *     compared with the core over a deterministic grid of K covering the whole
 *     picture and far outside it, for four different triangles, plus random
 *     triangles and K, plus every special K (the three vertices, the side
 *     midpoints, points on the sides, the centroid, far away).
 *  3. The page's claims, at every one of those positions: the Ceva product is
 *     1 (both the signed ratios and the plain lengths), Menelaus in triangle
 *     ABD is -1, van Obel's AK/KD = AE/EC + AF/FB, proof #1's similar-triangle
 *     ratios, and proof #2's CD' parallel to BK with AE/EC = AK/KD'.
 *  4. Exact worked examples where every ratio is a small integer, so the
 *     formulas are pinned to real numbers and not only to floating point.
 *  5. The edge cases: K on a vertex, K on a side, a flat triangle, parallel
 *     lines on both sides of the applet's determinant threshold, and the move
 *     rules (a new position, never a changed one).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("three-in-one/three-in-one-core.js", "ThreeInOneCore");

/* ------------------------------------------------------------------ helpers */

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const finite = (v) => typeof v === "number" && Number.isFinite(v);
const close = (a, b, tol) => finite(a) && finite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => Boolean(p && q) && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const onLine = (p, a, b, tol) =>
  Boolean(p) && Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) <= tol;

/* ------------- the applet's own methods, transcribed a second time --------- */

/* ThreeInOneCanvas.GetPoint(int), from the bytecode. */
function appletGetPoint(width, height, i) {
  const r = Math.trunc(Math.min(width, height) / 5);
  const cx = Math.trunc(width / 2);
  const cy = Math.trunc(height / 2);
  const angle = (2 * Math.PI * (i - 1)) / 3;
  return {
    x: cx + Math.trunc(r * Math.cos(angle)),
    y: cy + Math.trunc(r * Math.sin(angle)),
  };
}

/* GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), literally:
   a NaN point when |det| < 1, as Java would get from the divisions. */
function appletIntersect(p1, p2, p3, p4) {
  const dx1 = p1.y - p2.y, dy1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const dx2 = p3.y - p4.y, dy2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const det = dx1 * dy2 - dx2 * dy1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (dy1 * c2 - dy2 * c1) / det, y: (c1 * dx2 - c2 * dx1) / det };
}

/* GeoSDoub.GetParallelTo(p,q,r): p + 100*(q - r). */
function appletParallelTo(p, q, r) {
  return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
}

/* DrawCevians' three feet, then the two proof constructions. */
function appletDraw(s) {
  const D = appletIntersect(s.A, s.K, s.B, s.C);
  const E = appletIntersect(s.B, s.K, s.A, s.C);
  const F = appletIntersect(s.C, s.K, s.A, s.B);
  const P1 = appletParallelTo(s.A, s.B, s.C);
  const H = appletIntersect(s.A, P1, s.C, F);
  const G = appletIntersect(s.A, P1, s.B, E);
  const P2 = appletParallelTo(s.C, s.B, E);
  const Dp = appletIntersect(s.C, P2, s.A, D);
  return { D, E, F, G, H, Dp };
}

/* A core point (null for parallel) against an applet point (NaN for parallel). */
function samePoint(app, core, tol) {
  const appParallel = !app || !Number.isFinite(app.x) || !Number.isFinite(app.y);
  if (appParallel) return core === null;
  return Boolean(core) && closePoint(app, core, tol);
}

/* ------------------------------------------------------- 1. the start */

{
  for (const [w, h] of [[400, 300], [500, 360], [600, 450], [375, 900]]) {
    const s = C.start({ width: w, height: h });
    const A = appletGetPoint(w, h, 0), B = appletGetPoint(w, h, 1), Cp = appletGetPoint(w, h, 2);
    check(`start ${w}x${h}: A, B, C match GetPoint`,
      closePoint(s.A, A, 0) && closePoint(s.B, B, 0) && closePoint(s.C, Cp, 0),
      JSON.stringify(s));
    check(`start ${w}x${h}: K is the exact centroid of A, B, C`,
      closePoint(s.K, { x: (A.x + B.x + Cp.x) / 3, y: (A.y + B.y + Cp.y) / 3 }, 1e-12));
  }
  const s = C.start({});
  equal("the default board is 400x300, as the applet's parameter info says",
    { A: s.A, B: s.B, C: s.C },
    { A: { x: 171, y: 99 }, B: { x: 260, y: 150 }, C: { x: 171, y: 201 } });
  check("the start has the Ceva point inside the triangle", C.insideTriangle(s));
}

/* ------------------------------------ 2. the second transcription, everywhere */

const triangles = [
  { A: { x: 40, y: 60 }, B: { x: 360, y: 100 }, C: { x: 120, y: 270 } },
  { A: { x: 20, y: 250 }, B: { x: 380, y: 250 }, C: { x: 200, y: 30 } },
  { A: { x: 200, y: 20 }, B: { x: 380, y: 280 }, C: { x: 20, y: 280 } },
  { A: { x: 30, y: 30 }, B: { x: 370, y: 60 }, C: { x: 60, y: 290 } },
];

const positions = [];
for (const tri of triangles) {
  for (let x = -60; x <= 460; x += 20) {
    for (let y = -60; y <= 360; y += 20) {
      positions.push({ ...tri, K: { x, y } });
    }
  }
}
{
  const rand = rng(20261212);
  for (let t = 0; t < 1200; t++) {
    positions.push({
      A: { x: rand() * 400, y: rand() * 300 },
      B: { x: rand() * 400, y: rand() * 300 },
      C: { x: rand() * 400, y: rand() * 300 },
      K: { x: -80 + rand() * 560, y: -80 + rand() * 460 },
    });
  }
}
{
  // Every special position: vertices, midpoint of every side, points on sides.
  const s = C.start({});
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  for (const p of [s.A, s.B, s.C, s.K, mid(s.A, s.B), mid(s.B, s.C), mid(s.C, s.A),
    { x: s.A.x + (s.B.x - s.A.x) / 3, y: s.A.y + (s.B.y - s.A.y) / 3 },
    { x: 0, y: 0 }, { x: 400, y: 300 }, { x: -1000, y: 500 }]) {
    positions.push({ ...s, K: p });
  }
}

{
  const TOL = 1e-7;
  let compared = 0, badPoint = 0, parallelSeen = 0, parallelMismatch = 0;
  let claimCount = 0, badClaims = 0, badInsideCeva = 0, badMenelausSign = 0;
  let degenerate = 0;
  const badNames = {};
  const sideDistance = (p, a, b) =>
    Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) /
      Math.max(1e-12, Math.hypot(b.x - a.x, b.y - a.y));
  for (const s of positions) {
    const core = { ...C.feet(s), ...C.proof1(s), ...C.proof2(s) };
    const app = appletDraw(s);
    for (const key of ["D", "E", "F", "G", "H", "Dp"]) {
      const scale = Math.max(1, Math.abs(app[key]?.x ?? 0), Math.abs(app[key]?.y ?? 0));
      const appParallel = !app[key] || !Number.isFinite(app[key].x) || !Number.isFinite(app[key].y);
      if (appParallel) {
        parallelSeen++;
        if (core[key] !== null) parallelMismatch++;
      } else if (!samePoint(app[key], core[key], TOL * scale)) {
        badPoint++;
        badNames[key] = (badNames[key] || 0) + 1;
      }
    }

    const r = C.ratios(s);
    const scale = Math.max(1, dist(s.A, s.B), dist(s.B, s.C), dist(s.C, s.A));
    const awayFromSides = Math.min(
      sideDistance(s.K, s.A, s.B), sideDistance(s.K, s.B, s.C), sideDistance(s.K, s.C, s.A),
    ) > 1e-6 * scale;
    if (r.finite && awayFromSides) {
      claimCount++;
      const cl = C.claims(s);
      for (const [name, ok] of Object.entries(cl)) {
        if (!ok) {
          badClaims++;
          badNames[name] = (badNames[name] || 0) + 1;
        }
      }
      if (r.inside && !close(r.cevaLengths, 1, 1e-8)) badInsideCeva++;
      if (Math.abs(r.menelaus + 1) > 1e-8) badMenelausSign++;
    } else if (C.claims(s).feetFinite) {
      degenerate++; // K on a side line: a ratio is 0 or infinite, and the formulas do not apply
    }
    compared++;
  }
  check(`${compared} positions: the core's D, E, F, G, H, D' are the applet's`,
    badPoint === 0, `${badPoint} mismatches ${JSON.stringify(badNames)}`);
  check(`${parallelSeen} parallel constructions: the core returns null exactly then`,
    parallelMismatch === 0 && parallelSeen > 0, `${parallelMismatch} mismatches`);
  check(`${claimCount} regular positions: every claim holds`,
    badClaims === 0, `${badClaims} failures ${JSON.stringify(badNames)}`);
  check(`${claimCount} regular positions: the Ceva product of the plain lengths is 1 when K is inside`,
    badInsideCeva === 0, `${badInsideCeva} failures`);
  check(`${claimCount} regular positions: the Menelaus product in ABD is -1`, badMenelausSign === 0,
    `${badMenelausSign} failures`);
  check(`the sweep visits ${degenerate} degenerate positions (K on a side), where the formulas are not asserted`,
    degenerate > 0);
  check("the sweep covers more than 3,500 regular positions", claimCount > 3500);
}

/* ----------------------------- 3. exact examples, every ratio a whole number */

{
  // A right triangle and K chosen so every foot lands on a whole coordinate.
  const s = { A: { x: 0, y: 0 }, B: { x: 6, y: 0 }, C: { x: 0, y: 6 }, K: { x: 2, y: 2 } };
  const { D, E, F } = C.feet(s);
  check("example: D = AK ∩ BC is (3,3)", closePoint(D, { x: 3, y: 3 }, 1e-12), JSON.stringify(D));
  check("example: E = BK ∩ CA is (0,3)", closePoint(E, { x: 0, y: 3 }, 1e-12), JSON.stringify(E));
  check("example: F = CK ∩ AB is (3,0)", closePoint(F, { x: 3, y: 0 }, 1e-12), JSON.stringify(F));
  const r = C.ratios(s);
  check("example: AK/KD = 2", close(r.vanObelLeft, 2, 1e-12), String(r.vanObelLeft));
  check("example: AE/EC = 1 and AF/FB = 1", close(r.vanObelRight, 2, 1e-12), String(r.vanObelRight));
  check("example: Ceva's product is 1", close(r.ceva, 1, 1e-12));
  check("example: Menelaus in ABD is -1", close(r.menelaus, -1, 1e-12));
  const q1 = C.proof1(s);
  check("example: proof #1's G and H are on the parallel through A",
    onLine(q1.G, s.A, q1.P, 1e-9) && onLine(q1.H, s.A, q1.P, 1e-9));
  check("example: proof #1's ratios are AH/BC = AF/FB = 1",
    close(dist(s.A, q1.H) / dist(s.B, s.C), dist(s.A, F) / dist(F, s.B), 1e-12));
  check("example: proof #1's ratios are AG/BD = AH/DC = AK/KD = 2",
    close(dist(s.A, q1.G) / dist(s.B, D), 2, 1e-12) &&
    close(dist(s.A, q1.H) / dist(D, s.C), 2, 1e-12));
  const q2 = C.proof2(s);
  check("example: proof #2's D' is on AK and CD' is parallel to BK",
    onLine(q2.Dp, s.A, s.K, 1e-9) &&
    close((s.B.x - s.K.x) * (q2.Dp.y - s.C.y) - (s.B.y - s.K.y) * (q2.Dp.x - s.C.x), 0, 1e-9));
  check("example: proof #2's AE/EC = AK/KD' = 1",
    close(dist(s.A, E) / dist(E, s.C), dist(s.A, s.K) / dist(s.K, q2.Dp), 1e-12));
}
{
  // The centroid: the medians, where every foot is a midpoint.
  const s = { A: { x: 0, y: 0 }, B: { x: 9, y: 0 }, C: { x: 3, y: 6 },
    K: { x: (0 + 9 + 3) / 3, y: (0 + 0 + 6) / 3 } };
  const r = C.ratios(s);
  check("medians: Ceva's product is 1 and van Obel gives AK/KD = 1 + 1 = 2",
    close(r.ceva, 1, 1e-12) && close(r.vanObelLeft, 2, 1e-12) && close(r.vanObelRight, 2, 1e-12));
}

/* ------------------------------------------------- 4. the edge cases */

{
  const s = C.start({});
  const atA = C.feet({ ...s, K: { ...s.A } });
  check("K on A: the degenerate line AK has no intersection with BC",
    atA.D === null && atA.E !== null && atA.F !== null);
  check("K on A: the claims know it is not a full diagram", C.claims({ ...s, K: { ...s.A } }).feetFinite === false);
  const onSide = C.feet({ ...s, K: { x: (s.B.x + s.C.x) / 2, y: (s.B.y + s.C.y) / 2 } });
  check("K on BC: D is K itself", closePoint(onSide.D, { x: (s.B.x + s.C.x) / 2, y: (s.B.y + s.C.y) / 2 }, 1e-12));
  const flat = { A: { x: 0, y: 0 }, B: { x: 10, y: 5 }, C: { x: 20, y: 10 }, K: { x: 4, y: 4 } };
  check("a flat triangle is not called a triangle", C.insideTriangle(flat) === false);
  check("a flat triangle: every foot still lies on the common line",
    [C.feet(flat).D, C.feet(flat).E, C.feet(flat).F].every((p) => !p || onLine(p, flat.A, flat.C, 1e-9)));

  // Both sides of the applet's |det| < 1 threshold.
  const p1 = { x: 0, y: 0 }, p2 = { x: 10, y: 0 }, p3 = { x: 0, y: 5 };
  check("parallel lines have no intersection", C.intersect(p1, p2, p3, { x: 10, y: 5 }) === null);
  check("|det| = 0.5 is still called parallel", C.intersect(p1, p2, p3, { x: 10, y: 5.05 }) === null);
  const near = C.intersect(p1, p2, p3, { x: 10, y: 5.2 });
  check("|det| = 2 gives a point", Boolean(near) && finite(near.x) && finite(near.y));
  check("the point is on both lines", onLine(near, p1, p2, 1e-9) && onLine(near, p3, { x: 10, y: 5.2 }, 1e-9));

  // The core's point is the true intersection, not just the same formula.
  const rand = rng(77);
  let bad = 0, tested = 0;
  for (let t = 0; t < 500; t++) {
    const a = { x: rand() * 400, y: rand() * 300 }, b = { x: rand() * 400, y: rand() * 300 };
    const c = { x: rand() * 400, y: rand() * 300 }, d = { x: rand() * 400, y: rand() * 300 };
    const p = C.intersect(a, b, c, d);
    if (!p) continue;
    tested++;
    if (!onLine(p, a, b, 1e-6) || !onLine(p, c, d, 1e-6)) bad++;
  }
  check(`${tested} random pairs of lines: a returned point lies on both`, bad === 0 && tested > 400);
}

/* -------------------------------------------- 5. moving a dot, and the move API */

{
  const s = C.start({});
  const before = JSON.stringify(s);
  const moved = C.movePoint(s, "K", { x: 250, y: 120 });
  check("movePoint returns a new position and leaves the old one alone",
    JSON.stringify(s) === before && moved.K.x === 250 && moved.K.y === 120 && moved.A.x === s.A.x);
  check("an unknown name is ignored", JSON.stringify(C.movePoint(s, "Q", { x: 1, y: 2 })) === before);
  check("a non-finite point is ignored", JSON.stringify(C.movePoint(s, "K", { x: NaN, y: 2 })) === before);
  check("move() refuses an unknown move",
    C.move(s, { name: "Q", point: { x: 1, y: 2 } }) === null && C.move(s, null) === null &&
    C.move(s, { name: "A" }) === null);
  check("move() accepts each of the four dots",
    C.legalMoves().every((name) => {
      const m = C.move(s, { name, point: { x: 100, y: 100 } });
      return m !== null && m[name].x === 100 && m[name].y === 100;
    }));
  equal("the four draggable dots are the legal moves", C.legalMoves(), ["A", "B", "C", "K"]);
}

done("three-in-one");
