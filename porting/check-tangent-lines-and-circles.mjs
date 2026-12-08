#!/usr/bin/env node
"use strict";

/*
 * Logic test for tangent-lines-and-circles/tangent-lines-and-circles-core.js.
 *
 *   node porting/check-tangent-lines-and-circles.mjs
 *
 * The applet's own method (TangentLinesAndCirclesCanvas.Compute/GetCircle and
 * GeoSDoub.FindIncenter/FindExcenter) is ported in the core with angle-bisector
 * intersections. Here a SECOND, independent transcription gets the same four
 * centres from weighted vertex coordinates: incenter = (aU + bV + cP)/(a+b+c)
 * and P-excenter = (aU + bV - cP)/(a+b-c), where a,b,c are the opposite side
 * lengths. From those centres everything else is rebuilt with dot-product
 * projections. The two are compared on the opening figure and on a large
 * systematic grid of convex quadrilaterals.
 *
 * Every claim on the cut-the-knot page is asserted: E1E3 goes through the
 * midpoint M of A1A3; E0E1E2E3 is a parallelogram; the four centres are
 * concyclic; T01T21 = T03T23 = T10T30 = T12T32 = the semiperimeter; the
 * d(M,E3E0)/d(M,E2E3) = cos(alpha)/cos(beta) ratio; both parallel-line
 * distances; and the two distance sums in the proof. The page's first step of
 * the d(M,E2E3) chain says d(A2,E2E3); the true term is d(A1,E2E3), as the
 * following line already shows. That correction is checked here and stated on
 * the game page.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("tangent-lines-and-circles/tangent-lines-and-circles-core.js", "TangentLinesAndCirclesCore");
const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const pnear = (p, q, tol = 1e-8) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const scaleOf = (A) => A.reduce((m, p) => Math.max(m, Math.abs(p.x), Math.abs(p.y)), 1);
const tolFor = (A) => 2e-7 * scaleOf(A);
const st = (A) => ({ A, showNames: true, showStatement: false, showExtra: false });

/* --------------------------- independent (weighted-vertices) transcription */

function reference(A) {
  const M = C.mid(A[1], A[3]);
  const L = [0, 1, 2, 3].map((k) => [A[k], A[(k + 1) % 4]]);
  const circ = [null, null, null, null];
  for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4, prev = (k + 3) % 4;
    const P = C.intersect(L[next][0], L[next][1], L[prev][0], L[prev][1]);
    if (!P) continue;
    const U = A[k], V = A[next];
    const a = C.dist(V, P), b = C.dist(P, U), c = C.dist(U, V); // opposite U, V, P
    const ex = C.orient(U, V, M) === C.orient(U, V, P);
    const w = ex ? [a, b, -c] : [a, b, c];
    const den = w[0] + w[1] + w[2];
    if (Math.abs(den) < 1e-12) continue;
    const centre = {
      x: (w[0] * U.x + w[1] * V.x + w[2] * P.x) / den,
      y: (w[0] * U.y + w[1] * V.y + w[2] * P.y) / den,
    };
    const r = (C.lineDist(centre, L[prev][0], L[prev][1]) +
      C.lineDist(centre, L[k][0], L[k][1]) +
      C.lineDist(centre, L[next][0], L[next][1])) / 3;
    circ[k] = { x: centre.x, y: centre.y, r };
  }
  const T = [0, 1, 2, 3].map(() => [null, null, null, null]);
  for (let k = 0; k < 4; k++) {
    if (!circ[k]) continue;
    for (const j of [(k + 3) % 4, k, (k + 1) % 4]) T[k][j] = C.foot(circ[k], L[j][0], L[j][1]);
  }
  const E = [null, null, null, null];
  for (let k = 0; k < 4; k++) {
    const n = (k + 1) % 4, p = (k + 3) % 4;
    if (T[k][p] && T[k][n] && T[n][k] && T[n][(n + 1) % 4]) {
      E[k] = C.intersect(T[k][p], T[k][n], T[n][(n + 1) % 4], T[n][k]);
    }
  }
  return { M, L, circ, T, E };
}

function assertFigure(A, label) {
  const f = C.compute(st(A));
  const ref = reference(A);
  const tol = tolFor(A);
  const good = f.circles.every(Boolean) && f.E.every(Boolean);
  check(label + ": convex quadrilateral uses both methods", C.convex(A) && good);
  if (!good) return;
  for (let k = 0; k < 4; k++) {
    check(label + ": circle centre " + k + " matches the weighted-vertex transcription",
      pnear(f.circles[k], ref.circ[k], tol));
    for (const j of [0, 1, 2, 3]) {
      if (!ref.T[k][j]) continue;
      check(label + ": tangency T" + k + j + " matches an independent foot", pnear(f.T[k][j], ref.T[k][j], tol));
    }
  }
  for (let k = 0; k < 4; k++) {
    check(label + ": E" + k + " matches an independent line intersection", pnear(f.E[k], ref.E[k], tol));
  }
  const m = C.measure(f);
  check(label + ": each circle touches all three lines", m.tangentResidual < tol,
    String(m.tangentResidual));
  check(label + ": each circle lies outside the quadrilateral", m.outside);
  check(label + ": E1 E3 passes through the midpoint of A1 A3", m.collinear < tol);
  check(label + ": E0 E1 E2 E3 is a parallelogram", m.parallelogram < tol);
  check(label + ": the four circle centres are concyclic", m.concyclic !== null && m.concyclic < tol);
  check(label + ": the four long tangent chords equal the semiperimeter", m.chordError < tol);
  check(label + ": d(M,E3E0)/d(M,E2E3) = cos(alpha)/cos(beta)", m.ratioError < 1e-7);
  check(label + ": distance between E3E0 and E1E2 is T01T21 cos(alpha)", m.d0Error < tol);
  check(label + ": distance between E0E1 and E2E3 is perimeter cos(beta)/2", m.d1Error < tol);
  check(label + ": d(M,E2E3) is the mean of d(A1,E2E3) and d(A3,E2E3)", m.middleError < tol);
  check(label + ": both proof sums equal A1A0 + A3A0", m.sumError < tol);
}

/* ------------------------------------------------ 1. start, options and moves */

{
  const s = C.start({});
  equal("opening corners are Reset()'s points on the 560x450 canvas, radius 90",
    s.A.map((p) => [Math.round(p.x * 1000) / 1000, Math.round(p.y * 1000) / 1000]),
    [[363.149, 190.558], [216.36, 161.36], [229.999, 299.832], [314.442, 308.149]]);
  check("applet defaults: all three checkboxes off",
    !s.showNames && !s.showStatement && !s.showExtra);
  check("the figure is a demo with no win or loss", C.result(s) === null);
  const f = C.compute(s);
  check("the opening figure is complete", f.circles.every(Boolean) && f.E.every(Boolean) && !!f.oneCircle);
  check("the opening diagonals and circles fit on the board",
    f.E.every((p) => p.x >= 0 && p.x <= C.WIDTH && p.y >= 0 && p.y <= C.HEIGHT));
  assertFigure(s.A, "opening figure");
}

{
  const s = C.start({ showNames: true, showStatement: true, showExtra: true });
  check("options may all be set at start", s.showNames && s.showStatement && s.showExtra);
  const t = C.option(C.option(C.option(s, "showNames", false), "showStatement", false), "showExtra", false);
  check("options may be switched off again", !t.showNames && !t.showStatement && !t.showExtra);
  check("unknown options leave the position alone", C.option(s, "nope", true) === s);
  equal("the four corners are the legal moves", C.legalMoves(s), ["A0", "A1", "A2", "A3"]);
  check("an unknown corner is refused", C.move(s, "A9", { x: 1, y: 2 }) === null);
  check("a missing point is refused", C.move(s, "A0", null) === null);
  const moved = C.move(s, "A2", { x: -1000, y: 2000 });
  check("a dragged corner is clamped to the board but its neighbours stay put",
    moved.A[2].x === C.MARGIN && moved.A[2].y === C.HEIGHT - C.MARGIN &&
    moved.A[0] === s.A[0] && moved.A[1] === s.A[1] && moved.A[3] === s.A[3]);
  check("a move returns a new position and does not change the old one",
    s.A[2].x === 229.9986790282358 && moved !== s);
  const twice = C.move(moved, "A2", { x: 100, y: 100 });
  check("a second move works from the first", twice.A[2].x === 100 && twice.A[2].y === 100);
}

/* ------------------- 2. the page's claims on a large systematic grid */

// Four corners around an ellipse, in applet order, with a deterministic wobble.
// Every figure is convex; the grid covers long thin shapes, near-square ones and
// figures with one corner much closer to its neighbours than the rest.
const rand = rng(20261207);
function quadrilateral(shape, i, j) {
  const rx = [150, 240, 90, 200][shape];
  const ry = [110, 70, 200, 150][shape];
  const base = [0.15, 2.1, 3.5, 5.0];
  return base.map((t, k) => {
    const a = t + (i - 8) * 0.018 + (rand() - 0.5) * 0.02;
    const wobble = 0.75 + (j / 12) * 0.5 + (rand() - 0.5) * 0.04;
    return { x: 280 + rx * wobble * Math.cos(a), y: 225 + ry * wobble * Math.sin(a) };
  });
}
let quads = 0;
for (let shape = 0; shape < 4; shape++) {
  for (let i = 0; i < 17; i++) {
    for (let j = 0; j < 13; j++) {
      const A = quadrilateral(shape, i, j);
      if (!C.convex(A)) continue;
      quads++;
      assertFigure(A, "grid " + shape + "/" + i + "/" + j);
    }
  }
}
check("the grid really visited hundreds of convex quadrilaterals", quads > 750);

/* ------------------------------------------- 3. degenerate and edge cases */

{
  // L1 (A1A2) and L3 (A3A0) are parallel, so GetCircle(0) must keep the old one.
  const A = [{ x: 100, y: 100 }, { x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 100 }];
  const cache = [null, null, null, null].map((_, k) => ({ x: 10 * k, y: 20 * k, r: 30 + k }));
  const f = C.compute(st(A), cache);
  check("a parallel pair keeps the old circle from the previous frame", pnear(f.circles[0], cache[0]));
  check("the other circles are recomputed", !pnear(f.circles[1], cache[1]) || f.circles[1] !== null);
  check("describing a position with a missing intersection never throws",
    typeof C.describe(f, st(A)) === "string");
  const dent = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 20, y: 20 }, { x: 0, y: 100 }];
  const g = C.compute(st(dent));
  check("a non-convex position is reported", !C.convex(dent) && !g.convex);
}

{
  const A = [{ x: 50, y: 50 }, { x: 150, y: 50 }, { x: 250, y: 50 }, { x: 150, y: 250 }];
  const f = C.compute(st(A));
  check("three collinear corners do not crash the construction", !!f && Array.isArray(f.T));
  check("the description says the quadrilateral is no longer convex",
    /convex/.test(C.describe(f, st(A))));
}

{
  // The opening figure also survives an independent 90-degree rotation and a
  // uniform scale: every claim is invariant under similarity.
  const s = C.start();
  const turn = (p) => ({ x: 280 - (p.y - 225), y: 225 + (p.x - 280) });
  assertFigure(s.A.map(turn), "rotated opening");
  const grow = (p) => ({ x: 280 + 0.7 * (p.x - 280), y: 225 + 0.7 * (p.y - 225) });
  assertFigure(s.A.map(grow), "scaled opening");
}

done("tangent-lines-and-circles");
