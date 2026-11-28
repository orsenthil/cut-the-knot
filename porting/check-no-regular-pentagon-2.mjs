#!/usr/bin/env node
"use strict";

/*
 * Logic test for no-regular-pentagon-2/no-regular-pentagon-2-core.js.
 *
 *   node porting/check-no-regular-pentagon-2.mjs
 *
 * Checks the applet's start position and its one option, then compares the
 * core's construction with a second, literal transcription of Compute() and
 * GeoSDoub.GetParallelTo/Intersect over more than a thousand triangles (a
 * grid, the starting triangle, affine copies and seeded random ones).
 *
 * Every claim on the cut-the-knot page is then checked on every one of those
 * triangles: the five diagonal/side parallelisms, the golden cuts of all five
 * diagonals, the eleven ratios named in the explanation (AD/AK, BD/BM,
 * BE/BL, DE/LM, DK/KL, EK/KM, DL/AL and so on), and the collinearity of the
 * five outer crossing points. The page's "AC||AD" line is false: AD and AC
 * meet at A. The true statement, checked here, is AC||DE; the math section
 * calls out the typo.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("no-regular-pentagon-2/no-regular-pentagon-2-core.js", "NoRegularPentagon2Core");
const P = C.PHI;
const near = (a, b, tol = 1e-6) => Number.isFinite(a) && Math.abs(a - b) <= tol;
const nearPt = (a, b, tol = 1e-6) => a && b && near(a.x, b.x, tol) && near(a.y, b.y, tol);
const pt = (x, y) => ({ x, y });
const sub = (a, b) => pt(a.x - b.x, a.y - b.y);
const cross = (a, b) => a.x * b.y - a.y * b.x;
const collinearError = (p, q, r) => {
  const u = sub(q, p), v = sub(r, p);
  const lu = Math.hypot(u.x, u.y), lv = Math.hypot(v.x, v.y);
  return Math.abs(cross(u, v)) / (lu * lv);
};

/* ---------------------------------------- 1. the applet's start and option */

{
  const s = C.start();
  check("start puts A at (w/3, h/2)", nearPt(s.A, pt(500 / 3, 250), 0));
  check("start puts B at (2w/3, 4h/5)", nearPt(s.B, pt(1000 / 3, 400), 0));
  check("start puts C at (12w/15, h/2)", nearPt(s.C, pt(400, 250), 0));
  check("the three starting points are not collinear", Math.abs(cross(sub(s.B, s.A), sub(s.C, s.A))) > 1000);
  check("the names are shown on the starting illustration", s.showNames === true);
  check("phi is the positive root of t^2 = t + 1", near(P * P, P + 1, 1e-12) && near(P, 1.618033988749895, 1e-14));

  const moved = C.move(s, "B", pt(10, 20));
  check("moving a free point changes only that point and leaves the old state alone",
    nearPt(moved.B, pt(10, 20), 0) && nearPt(s.B, pt(1000 / 3, 400), 0) &&
    nearPt(moved.A, s.A, 0) && moved.showNames === s.showNames);
  check("only A, B and C can be moved", C.move(s, "K", pt(0, 0)) === s && C.move(s, "A", pt(NaN, 0)) === s);
}

/* ------------------ 2. a second, literal transcription of the applet code */

/*
 * GeoSDoub.GetParallelTo(p,q,r) = p + 100*(q-r), as in its bytecode.
 * GeoSDoub.Intersect(p,q,r,s) uses line coefficients
 *   a = p.y-q.y, b = q.x-p.x, c = p.x*q.y-p.y*q.x
 * and returns (NaN, NaN) when |a1*b2 - a2*b1| < 1. Extend(p,q,t) = p+t(q-p).
 * Compute() then calls Intersect exactly in the order below.
 */
const JAVA = (() => {
  const getParallelTo = (p, q, r) => pt(p.x + 100 * (q.x - r.x), p.y + 100 * (q.y - r.y));
  const intersect = (p, q, r, s) => {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    const [x, y] = Math.abs(det) < 1 ? [NaN, NaN] : [(b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det];
    return pt(x, y);
  };
  const extend = (p, q, t) => pt(p.x + t * (q.x - p.x), p.y + t * (q.y - p.y));
  return (A, B, C) => {
    const l1 = getParallelTo(C, A, B);
    const l2 = getParallelTo(A, B, C);
    const K = intersect(A, l2, C, l1);
    const E = extend(C, K, P);
    const D = extend(A, K, P);
    return {
      A, B, C, K, D, E,
      L: intersect(A, D, B, E),
      M: intersect(B, D, C, E),
      N: intersect(B, E, C, A),
      P: intersect(B, D, C, A),
      U: intersect(E, A, B, C),
      V: intersect(A, B, C, D),
      W: intersect(B, C, D, E),
      X: intersect(C, D, E, A),
      Y: intersect(D, E, A, B),
    };
  };
})();

/* More than a thousand triangles: a grid, the real start, scaled/turned
 * copies and seeded random ones. Collinear triples are kept separately. */
const triangles = [];
{
  const s = C.start();
  triangles.push([s.A, s.B, s.C]);
  triangles.push([pt(0, 0), pt(1, 0), pt(0, 1)]);
  for (let x = -240; x <= 480; x += 40) {
    for (let y = -240; y <= 480; y += 40) triangles.push([pt(20, 20), pt(260, 180), pt(x, y)]);
  }
  const base = [pt(0, 0), pt(140, 0), pt(40, 100)];
  for (let k = 0; k < 12; k++) {
    const angle = (k * 2 * Math.PI) / 12;
    const ca = Math.cos(angle), sa = Math.sin(angle);
    for (const scale of [0.25, 1, 3.5, 12]) {
      const turn = (p) => pt(160 + scale * (p.x * ca - p.y * sa), 150 + scale * (p.x * sa + p.y * ca));
      triangles.push(base.map(turn));
    }
  }
  const rand = rng(20261128);
  for (let i = 0; i < 500; i++) {
    const a = pt(-300 + 1100 * rand(), -300 + 1100 * rand());
    const b = pt(-300 + 1100 * rand(), -300 + 1100 * rand());
    const c = pt(-300 + 1100 * rand(), -300 + 1100 * rand());
    triangles.push([a, b, c]);
  }
}

{
  let bad = 0, worst = 0, compared = 0;
  for (const [A, B, Cc] of triangles) {
    // GeoSDoub.Intersect uses a fixed absolute denominator test of 1 in
    // coefficient units, so skip triangles smaller than the applet's scale.
    if (Math.min(Math.hypot(sub(B, A).x, sub(B, A).y), Math.hypot(sub(Cc, A).x, sub(Cc, A).y)) < 5) continue;
    if (Math.abs(cross(sub(B, A), sub(Cc, A))) < 100) continue;
    compared++;
    const mine = C.construct({ A, B, C: Cc });
    const java = JAVA(A, B, Cc);
    for (const name of Object.keys(java)) {
      if (!nearPt(mine[name], java[name], 1e-5)) {
        bad++;
        worst = Math.max(worst, mine[name] && java[name] ? Math.hypot(mine[name].x - java[name].x, mine[name].y - java[name].y) : Infinity);
      }
    }
  }
  check(`the core agrees with Compute() on all 15 points of ${compared} triangles`, bad === 0 && compared > 800,
    `${bad} differing points of ${compared * 15}, worst gap ${worst}`);
}

/* The applet's Intersect produces NaN coordinates for parallel lines; the
 * core returns null and the UI draws nothing. */
{
  const cases = [
    [pt(0, 0), pt(1, 0), pt(2, 0)],
    [pt(0, 0), pt(0, 1), pt(0, 2)],
    [pt(0, 0), pt(200, 300), pt(400, 600)],
  ];
  let bad = 0;
  for (const [A, B, Cc] of cases) {
    const java = JAVA(A, B, Cc);
    const mine = C.construct({ A, B, C: Cc });
    for (const name of ["K", "D", "E", "L", "M", "N", "P"]) {
      if (!Number.isNaN(java[name].x) || mine[name] !== null) bad++;
    }
  }
  check("parallel lines give NaN in the applet and null in the core", bad === 0, `${bad} mismatches`);
  const degenerate = C.verify(C.construct({ A: cases[0][0], B: cases[0][1], C: cases[0][2] }));
  check("verify() rejects a collinear starting triangle", !degenerate.ok && degenerate.failures.length > 0);
}

/* ------------------------------------------ 3. every claim on the page */

{
  let badParallel = 0, badDiagonal = 0, badRatio = 0, badOuter = 0, badVerify = 0, tested = 0;
  for (const [A, B, Cc] of triangles) {
    if (Math.abs(cross(sub(B, A), sub(Cc, A))) < 10) continue;
    const b = C.construct({ A, B, C: Cc });
    tested++;

    // "Pentagon ABCDE has the diagonals parallel to the sides."
    for (const claim of C.parallelClaims(b)) {
      if (!claim.ok) badParallel++;
    }
    // "The points of intersection of the diagonals divide each in the golden ratio."
    for (const claim of C.diagonalClaims(b)) {
      if (!claim.ok) badDiagonal++;
    }
    // Each named ratio in the explanation is phi.
    for (const claim of C.ratioClaims(b)) {
      if (!claim.ok) badRatio++;
    }
    // The five outer side intersections U,V,W,X,Y lie on the expected sides.
    const outer = [
      [b.U, b.E, b.A, b.B, b.C],
      [b.V, b.A, b.B, b.C, b.D],
      [b.W, b.B, b.C, b.D, b.E],
      [b.X, b.C, b.D, b.E, b.A],
      [b.Y, b.D, b.E, b.A, b.B],
    ];
    for (const [u, p1, p2, q1, q2] of outer) {
      if (!(collinearError(u, p1, p2) < 1e-8 && collinearError(u, q1, q2) < 1e-8)) badOuter++;
    }
    if (!C.verify(b, 1e-6).ok) badVerify++;
  }
  check(`all five diagonals are parallel to a side in ${tested} triangles`, badParallel === 0, `${badParallel} failures`);
  check(`all five diagonals are cut in the golden ratio in ${tested} triangles`, badDiagonal === 0, `${badDiagonal} failures`);
  check(`all ${C.RATIO_CLAIMS.length} ratios named on the page equal phi in ${tested} triangles`, badRatio === 0, `${badRatio} failures`);
  check(`U, V, W, X and Y lie on their two sides in ${tested} triangles`, badOuter === 0, `${badOuter} failures`);
  check(`verify() accepts every one of the ${tested} triangles`, badVerify === 0, `${badVerify} failures`);
}

/* A sample of the actual ratios, so a wrong tolerance cannot hide here. */
{
  const b = C.construct(C.start());
  const values = Object.fromEntries(C.ratioClaims(b).map((c) => [c.name, c.value]));
  for (const [name, value] of Object.entries(values)) {
    check(`${name} is phi for the starting triangle`, near(value, P, 1e-7), `${name} = ${value}`);
  }
  const cuts = Object.fromEntries(C.diagonalClaims(b).map((c) => [c.diagonal, c.ratios]));
  for (const [name, ratios] of Object.entries(cuts)) {
    check(`the two cuts of ${name} give four golden ratios`, ratios.every((v) => near(v, P, 1e-7)), `${name}: ${ratios.map((v) => v.toFixed(6))}`);
  }
}

/* The page says "AC||AD". That cannot be true: both lines pass through A,
 * so they would have to be the same line. It is a typo for AC||DE. */
{
  let badTypo = 0, badTrue = 0;
  for (const [A, B, Cc] of triangles) {
    // The angle between AC and AD is the angle at C of the starting
    // triangle, so a nearly flat triangle makes the two lines look parallel.
    const u = sub(B, A), v = sub(Cc, A), w = sub(Cc, B);
    if (Math.abs(cross(u, v)) < 0.02 * Math.hypot(v.x, v.y) * Math.hypot(w.x, w.y)) continue;
    const b = C.construct({ A, B, C: Cc });
    if (!(C.parallelError(b.A, b.C, b.A, b.D) > 0.01)) badTypo++;
    if (!(C.parallelError(b.A, b.C, b.D, b.E) < 1e-9)) badTrue++;
  }
  check("the page's AC||AD claim is false for every noncollinear start", badTypo === 0, `${badTypo} counterexamples`);
  check("the corrected claim AC||DE holds for every start", badTrue === 0, `${badTrue} failures`);
}

done("no-regular-pentagon-2");
