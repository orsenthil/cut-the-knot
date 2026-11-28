#!/usr/bin/env node
"use strict";

/*
 * Logic test for orthic-axis/orthic-axis-core.js.
 *
 *   node porting/check-orthic-axis.mjs
 *
 * Part 1 pins the applet's opening triangle and its four checkboxes. Part 2
 * writes GeoSDoub.Intersect / FindAltitude / Rotate and the applet's Draw
 * pipeline a second time, straight from javap, using [x,y] arrays, and
 * compares every constructed point with the core over a grid and thousands of
 * random triangles - including right and near-parallel cases where Java
 * returns NaN. Parts 3 to 5 check the page's claims exhaustively over those
 * triangles: the equal distances to L, the square on the side line, the
 * analogous squares on the other two sides, and the collinearity of L, M, N.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("orthic-axis/orthic-axis-core.js", "OrthicAxisCore");
const K = C; // compare() takes a point named C, so keep an unshadowed alias
const TOL = 1e-7;

/* ------------------------------------------------ 1. the opening figure */

{
  const s = C.start();
  equal("the opening A, B, C are the applet's fractions of the 500x500 canvas",
    [s.A, s.B, s.C],
    [
      { x: 500 * 4 / 7, y: 500 * 2 / 3 },
      { x: 500 * 4 / 7, y: 500 * 2 / 5 },
      { x: 500 / 6, y: 500 * 19 / 24 },
    ]);
  check("the page's second applet has names on and the other three boxes off",
    s.showNames && !s.showOrthic && !s.showAltitudes && !s.showSquare);
  const f = C.compute(s);
  const scale = C.dist(f.A, f.B);
  check("the opening L lies on AB and on HaHb",
    Math.abs(C.area2(f.A, f.B, f.L)) / scale < TOL &&
    Math.abs(C.area2(f.Ha, f.Hb, f.L)) / scale < TOL);
  check("the opening perpendicular meets AC at Lb and BC at La",
    Math.abs(C.area2(f.C, f.A, f.squareL.q)) / scale < TOL &&
    Math.abs(C.area2(f.C, f.B, f.squareL.p)) / scale < TOL);
  check("the opening L is equally far from La and Lb",
    Math.abs(C.dist(f.L, f.squareL.p) - C.dist(f.L, f.squareL.q)) / scale < TOL);
  check("the two quarter turns put the opening square's other vertices on AB",
    Math.abs(C.area2(f.A, f.B, f.squareL.rotatedP)) / scale < TOL &&
    Math.abs(C.area2(f.A, f.B, f.squareL.rotatedQ)) / scale < TOL);
  check("the opening L, M and N are collinear",
    Math.abs(C.area2(f.L, f.M, f.N)) / scale < TOL);
}

/* ------------------- 2. a second, literal transcription of the bytecode */

/*
 * GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint):
 *   a1=p.y-q.y; b1=q.x-p.x; c1=p.x*q.y-p.y*q.x;
 *   a2=r.y-s.y; b2=s.x-r.x; c2=r.x*s.y-r.y*s.x;
 *   d=a1*b2-a2*b1;
 *   if (abs(d) < 1) return (NaN,NaN) else return ((b1*c2-b2*c1)/d,(c1*a2-c2*a1)/d)
 */
function rIntersect(p, q, r, s) {
  const a1 = p[1] - q[1];
  const b1 = q[0] - p[0];
  const c1 = p[0] * q[1] - p[1] * q[0];
  const a2 = r[1] - s[1];
  const b2 = s[0] - r[0];
  const c2 = r[0] * s[1] - r[1] * s[0];
  const d = a1 * b2 - a2 * b1;
  if (Math.abs(d) < 1) return [NaN, NaN];
  return [(b1 * c2 - b2 * c1) / d, (c1 * a2 - c2 * a1) / d];
}

/* GeoSDoub.FindAltitude(p,q,r): one perpendicular point, then Intersect. */
function rAltitude(p, q, r) {
  const t = [p[0] + r[1] - q[1], p[1] - (r[0] - q[0])];
  return rIntersect(p, t, q, r);
}

/* OrthicAxisCanvas.Perp(a,b,c). */
function rPerp(a, b, c) {
  return [a[0] + b[1] - c[1], a[1] - (b[0] - c[0])];
}

/* GeoSDoub.Rotate(centre, p, angle, dir), in the applet's own order. */
function rRotate(centre, p, angle, dir) {
  const co = Math.cos(angle);
  const si = Math.sin(angle);
  const n = Number(dir);
  return [
    centre[0] + co * (p[0] - centre[0]) - n * si * (p[1] - centre[1]),
    centre[1] + n * si * (p[0] - centre[0]) + co * (p[1] - centre[1]),
  ];
}

/* The whole drawing pipeline, with the sides passed in the call order of
 * Draw -> DrawSquare(g, L, A, B, C). */
function rDraw(A, B, C) {
  const H = rIntersect(A, rAltitude(A, B, C), B, rAltitude(B, A, C));
  const Ha = rIntersect(A, H, B, C);
  const Hb = rIntersect(B, H, C, A);
  const Hc = rIntersect(C, H, A, B);
  const L = rIntersect(A, B, Ha, Hb);
  const M = rIntersect(B, C, Hb, Hc);
  const N = rIntersect(C, A, Ha, Hc);
  const sideSquare = (centre, x, y, z) => {
    const perp = rPerp(centre, x, y);
    const q = rIntersect(centre, perp, z, x);
    const p = rIntersect(centre, perp, z, y);
    const rp = rRotate(centre, p, Math.PI / 2, 1);
    const rq = rRotate(centre, q, Math.PI / 2, 1);
    return { perp, p, q, rp, rq };
  };
  return {
    H, Ha, Hb, Hc, L, M, N,
    squareL: sideSquare(L, A, B, C),
    squareM: sideSquare(M, B, C, A),
    squareN: sideSquare(N, C, A, B),
  };
}

const point = (p) => [p.x, p.y];
const same = (p, q) => {
  const a = point(p), b = q;
  if (!a.every(Number.isFinite) || !b.every(Number.isFinite)) {
    return a.every(Number.isFinite) === b.every(Number.isFinite);
  }
  return Math.hypot(a[0] - b[0], a[1] - b[1]) <= 1e-6;
};
const FIELDS = ["H", "Ha", "Hb", "Hc", "L", "M", "N"];
const SQFIELDS = [["perpendicular", "perp"], ["p", "p"], ["q", "q"], ["rotatedP", "rp"], ["rotatedQ", "rq"]];

function compare(A, B, Cp) {
  const core = K.compute({ A, B, C: Cp, showNames: true, showOrthic: false, showAltitudes: false, showSquare: false });
  const ref = rDraw(point(A), point(B), point(Cp));
  const bad = [];
  for (const key of FIELDS) if (!same(core[key], ref[key])) bad.push(key);
  for (const name of ["squareL", "squareM", "squareN"]) {
    for (const [coreKey, refKey] of SQFIELDS) {
      if (!same(core[name][coreKey], ref[name][refKey])) bad.push(`${name}.${coreKey}`);
    }
  }
  return bad;
}

{
  let bad = [], cases = 0, nanCases = 0;
  const xs = [40, 90, 160, 250, 340, 460];
  for (const ax of xs) for (const ay of xs) for (const bx of xs) for (const by of [40, 160, 300, 460]) {
    const A = { x: ax, y: ay }, B = { x: bx, y: by }, Cp = { x: 500 - ax / 3, y: 500 - by / 2 };
    const diffs = compare(A, B, Cp);
    if (diffs.length) bad.push({ A, B, C: Cp, diffs });
    cases++;
    if (!K.compute({ A, B, C: Cp }).axisValid) nanCases++;
  }
  const rnd = rng(6912);
  for (let i = 0; i < 3000; i++) {
    const A = { x: 12 + rnd() * 476, y: 12 + rnd() * 476 };
    const B = { x: 12 + rnd() * 476, y: 12 + rnd() * 476 };
    const Cp = { x: 12 + rnd() * 476, y: 12 + rnd() * 476 };
    const diffs = compare(A, B, Cp);
    if (diffs.length) bad.push({ A, B, C: Cp, diffs });
    cases++;
    if (!K.compute({ A, B, C: Cp }).axisValid) nanCases++;
  }
  check(`the second transcription agrees on all ${cases} triangles`, bad.length === 0,
    bad.length ? JSON.stringify(bad.slice(0, 2)) : "");
  check(`the comparison includes ${nanCases} cases where the applet returns NaN points`, nanCases > 20);
}

/* ------------------------ 3. the page's equal-distance and square claims */

{
  const rnd = rng(42);
  let n = 0, worstEq = 0, worstOn = 0, worstSides = 0, worstRight = 0;
  for (let i = 0; i < 6000; i++) {
    const A = { x: 20 + rnd() * 460, y: 20 + rnd() * 460 };
    const B = { x: 20 + rnd() * 460, y: 20 + rnd() * 460 };
    const Cp = { x: 20 + rnd() * 460, y: 20 + rnd() * 460 };
    const f = C.compute({ A, B, C: Cp });
    if (!f.orthicValid || !C.finite(f.L) || !f.squareL.valid) continue;
    n++;
    const base = C.dist(A, B);
    const sq = f.squareL;
    const radius = C.dist(f.L, sq.p);
    // Near-parallel lines can put L far outside the board; every error is
    // measured relative to the construction, not to the board size.
    worstEq = Math.max(worstEq, Math.abs(radius - C.dist(f.L, sq.q)) / radius);
    worstOn = Math.max(worstOn,
      Math.abs(C.area2(A, B, sq.rotatedP)) / (base * Math.max(1, C.dist(f.L, sq.rotatedP))),
      Math.abs(C.area2(A, B, sq.rotatedQ)) / (base * Math.max(1, C.dist(f.L, sq.rotatedQ))));
    const sides = [C.dist(sq.p, sq.rotatedP), C.dist(sq.rotatedP, sq.q),
      C.dist(sq.q, sq.rotatedQ), C.dist(sq.rotatedQ, sq.p)];
    const u = C.sub(sq.rotatedP, sq.p), v = C.sub(sq.q, sq.rotatedP);
    worstSides = Math.max(worstSides,
      (Math.max(...sides) - Math.min(...sides)) / Math.max(...sides),
      Math.abs(Math.abs(C.cross(u, v)) / (C.dist(sq.p, sq.rotatedP) * C.dist(sq.rotatedP, sq.q)) - 1));
    worstRight = Math.max(worstRight,
      Math.abs(C.dist(sq.p, sq.q) - 2 * radius) / radius,
      Math.abs(sides[0] - Math.SQRT2 * radius) / radius);
  }
  check(`${n} configurations were usable for the equal-distance claim`, n > 4000);
  check(`6000 triangles: La and Lb are equidistant from L (max ${worstEq.toExponential(2)})`, worstEq < 1e-7);
  check(`6000 triangles: the quarter turns land on AB (max ${worstOn.toExponential(2)})`, worstOn < 1e-7);
  check(`6000 triangles: the four points make a square (max ${worstSides.toExponential(2)})`, worstSides < 1e-7);
  check(`6000 triangles: La-Lb is the diagonal, 2r, and the side is r√2 (max ${worstRight.toExponential(2)})`, worstRight < 1e-7);
}

/* ------------------ 4. the other two sides and the orthic-axis claim */

{
  let n = 0, worstEq = 0, worstOn = 0, worstAxis = 0, distinct = 0;
  for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) {
    const A = { x: a * 40 + 20, y: 60 + b * 12 };
    const B = { x: 40, y: 440 };
    const Cp = { x: 460, y: 440 };
    const f = C.compute({ A, B, C: Cp });
    if (!f.orthicValid || !f.axisValid || !f.squareM.valid || !f.squareN.valid) continue;
    n++;
    const scale = Math.max(C.dist(A, B), C.dist(B, Cp), C.dist(Cp, A));
    worstEq = Math.max(worstEq,
      Math.abs(C.dist(f.M, f.squareM.p) - C.dist(f.M, f.squareM.q)) / scale,
      Math.abs(C.dist(f.N, f.squareN.p) - C.dist(f.N, f.squareN.q)) / scale);
    worstOn = Math.max(worstOn,
      Math.abs(C.area2(B, Cp, f.squareM.rotatedP)) / scale,
      Math.abs(C.area2(B, Cp, f.squareM.rotatedQ)) / scale,
      Math.abs(C.area2(Cp, A, f.squareN.rotatedP)) / scale,
      Math.abs(C.area2(Cp, A, f.squareN.rotatedQ)) / scale);
    worstAxis = Math.max(worstAxis, Math.abs(C.area2(f.L, f.M, f.N)) / scale);
    if (C.dist(f.L, f.M) > 1 && C.dist(f.M, f.N) > 1) distinct++;
  }
  check(`the grid supplies ${n} triangles with three finite centres`, n >= 80);
  check(`M and N have the equal-distance property (max ${worstEq.toExponential(2)})`, worstEq < 1e-6);
  check(`their quarter turns land on BC and CA (max ${worstOn.toExponential(2)})`, worstOn < 1e-6);
  check(`L, M and N are collinear on every grid triangle (max ${worstAxis.toExponential(2)})`, worstAxis < 1e-6);
  check(`L, M and N are three distinct points on ${distinct} grid triangles`, distinct === n);
}

/* ------------------------ 5. edges, options and the status line */

{
  const right = C.compute({
    A: { x: 100, y: 100 }, B: { x: 300, y: 100 }, C: { x: 100, y: 300 },
    showNames: true, showOrthic: false, showAltitudes: false, showSquare: false,
  });
  check("a right triangle has no finite centre L, as the applet's Intersect returns NaN",
    !C.finite(right.L) && !right.orthicValid);
  check("the status line says why the construction is missing there",
    C.describe(right).includes("parallel"));

  const s = C.start();
  const moved = C.move(s, "A", { x: -50, y: 999 });
  check("a dragged vertex is clamped inside the board",
    moved.A.x === C.MARGIN && moved.A.y === C.HEIGHT - C.MARGIN);
  check("moving one vertex leaves the other two and the boxes alone",
    C.dist(moved.B, s.B) === 0 && C.dist(moved.C, s.C) === 0 &&
    moved.showNames === s.showNames && moved.showSquare === s.showSquare);
  check("an unknown vertex or a non-finite point is refused",
    C.move(s, "L", { x: 1, y: 1 }) === s &&
    C.move(s, "B", { x: NaN, y: 1 }) === s);
  const options = C.option(C.option(s, "showSquare", true), "showNames", false);
  check("the four checkboxes can be toggled independently",
    options.showSquare && !options.showNames && !options.showAltitudes && !options.showOrthic);
  check("an unknown option is ignored", C.option(s, "showNonesuch", true) === s);
  check("the status line reports the equal distances for a good triangle",
    C.describe(C.compute(s)).includes("L is at") &&
    C.describe(C.compute(s)).includes("orthic axis"));
  check("the square at L is marked valid for the opening triangle",
    C.compute(s).squareL.valid && !right.squareL.valid);
}

done("orthic-axis");
