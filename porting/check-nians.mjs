#!/usr/bin/env node
"use strict";

/*
 * Logic test for nians/nians-core.js.
 *
 *   node porting/check-nians.mjs
 *
 * Part 1 is a literal second transcription of the applet's own drawing code
 * (LinComb, GeoSDoub.Intersect, DrawParallels, DrawTransversals,
 * DrawOneExtension, PaintOneParalellogram, DrawMedianTriangle), compared with
 * the core for every N the panel allows (2..20) over many triangles. Part 2
 * checks the page's claims: the middle triangle is 1/7 for N = 3 (600 random
 * triangles), the middle triangle has area (N-2)^2/(N^2-N+1) for every N,
 * the three medians meet at one point at N = 2, and the red triangle drawn by
 * the applet at N = 2 covers 3/4 of the original. Rotation, reflection and
 * translation of a triangle must not change any ratio.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("nians/nians-core.js", "NiansCore");

const pt = (x, y) => ({ x, y });
const arr = (p) => [p.x, p.y];
const near = (a, b, tol = 1e-7) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const nearPt = (p, q, tol = 1e-7) => near(p[0], q[0], tol) && near(p[1], q[1], tol);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  const d = Math.min((C.WIDTH * 4) / 5, (C.HEIGHT * 4) / 5);
  equal("A starts at (30,H/2), as in init()", s.A, pt(C.RADIUS, C.HEIGHT / 2));
  check("B starts at d + 30cos(pi/6), H/2 - 30sin(pi/6)",
    near(s.B.x, d + C.RADIUS * Math.cos(Math.PI / 6)) &&
    near(s.B.y, C.HEIGHT / 2 - C.RADIUS * Math.sin(Math.PI / 6)));
  check("C starts at d + 30cos(pi/6), H/2 + 30sin(pi/6)",
    near(s.C.x, d + C.RADIUS * Math.cos(Math.PI / 6)) &&
    near(s.C.y, C.HEIGHT / 2 + C.RADIUS * Math.sin(Math.PI / 6)));
  check("the panel's Num starts at 3", s.N === 3);
  check("both checkboxes start off, as in NiansCanvas", !s.showGrid && !s.addColor);
  check("an illustration has no result to report", C.result(s) === null);
  check("the status names N and the 1/7 claim", /N = 3/.test(C.describe(s)) && /1\/7/.test(C.describe(s)));

  let clampOk = true;
  for (const n of [-50, 0, 1, 2, 3, 19.6, 20, 21, 999, NaN, "abc", null]) {
    const got = C.normalizeN(n);
    const want = Number.isFinite(Number(n)) && n !== null && n !== ""
      ? Math.max(2, Math.min(20, Math.round(Number(n)))) : 3;
    if (got !== want) clampOk = false;
  }
  check("every N is rounded and clamped to the panel's 2..20 range", clampOk);
  check("changing N leaves the three corners alone",
    C.setN(s, 9).N === 9 && C.setN(s, 9).A === s.A && s.N === 3);
  check("both checkboxes are independent and reversible",
    C.setOption(C.setOption(s, "showGrid", true), "addColor", true).addColor &&
    !C.setOption(C.setOption(s, "showGrid", true), "showGrid", false).showGrid);
  check("an unknown option is refused", C.setOption(s, "nonsense", true) === s);
  check("a drag stays inside the canvas", C.movePoint(s, "A", pt(-80, 999)).A.x === 1 &&
    C.movePoint(s, "A", pt(-80, 999)).A.y === C.HEIGHT - 1);
  check("a drag does not change the object handed in", s.A.x === C.RADIUS && C.movePoint(s, "B", pt(5, 5)) !== s);
  check("unknown points and non-numeric pointers are refused",
    C.movePoint(s, "Q", pt(1, 1)) === s && C.movePoint(s, "A", pt(NaN, 1)) === s);
  check("LinComb(A,B,t) weights A first", (() => {
    const p = C.linComb(pt(10, 20), pt(30, 60), 0.25);
    return p.x === 25 && p.y === 50;
  })());
}

/* ----------------------------- 2. a literal second transcription of the code */

/*
 * These use plain [x,y] arrays and the exact operation order of the Java
 * bytecode, so they share no code with the core's object-based version.
 */
function jLinComb(a, b, t) {
  return [t * a[0] + (1 - t) * b[0], t * a[1] + (1 - t) * b[1]];
}

function jIntersect(a, b, c, d) {
  const a1 = a[1] - b[1], b1 = b[0] - a[0], c1 = a[0] * b[1] - a[1] * b[0];
  const a2 = c[1] - d[1], b2 = d[0] - c[0], c2 = c[0] * d[1] - c[1] * d[0];
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return [NaN, NaN];
  return [(b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det];
}

function jCorner(A, B, C, N) {
  const t = (N - 1) / N;
  const p = jLinComb(A, B, t), q = jLinComb(C, A, t);
  const X = jIntersect(p, C, q, B);
  return { X: X, D: [C[0] + B[0] - X[0], C[1] + B[1] - X[1]] };
}

function jParallels(X, Y, Z, count) {
  const out = [];
  for (let i = 1; i < count; i++) {
    const t = i / count;
    out.push([jLinComb(X, Y, t), jLinComb(X, Z, t)]);
  }
  return out;
}

function jGrid(A, B, C, N) {
  const t = (N - 1) / N, big = N * (N - 1);
  const P = jLinComb(B, C, t), Q = jLinComb(C, A, t), R = jLinComb(A, B, t);
  return [].concat(
    jParallels(A, B, Q, big), jParallels(C, B, Q, N),
    jParallels(C, A, P, big), jParallels(B, A, P, N),
    jParallels(B, C, R, big), jParallels(A, C, R, N),
  );
}

function jExtension(A, B, C, N) {
  const corner = jCorner(A, B, C, N), t = (N - 1) / N;
  const fromSide = jLinComb(B, C, t), mirrorSide = jLinComb(C, B, t);
  return [
    [C, corner.D], [corner.D, B],
    ...jParallels(C, B, corner.D, N),
    ...jParallels(B, C, corner.D, N * (N - 1)),
    ...jParallels(C, fromSide, corner.D, N),
    ...jParallels(B, mirrorSide, corner.D, N * (N - 1)),
    [fromSide, corner.D],
  ];
}

function jMedian(A, B, C) {
  const G = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3];
  const o0 = jLinComb(G, A, 2), o1 = jLinComb(G, B, 2), o2 = jLinComb(G, C, 2);
  return { G: G, outer: [o0, o1, o2],
    red: [jLinComb(o0, B, 0.5), jLinComb(o1, C, 0.5), jLinComb(o2, A, 0.5)] };
}

const rand = rng(20261128);
function randomTriangle() {
  for (;;) {
    const a = pt(15 + rand() * 370, 15 + rand() * 220);
    const b = pt(15 + rand() * 370, 15 + rand() * 220);
    const c = pt(15 + rand() * 370, 15 + rand() * 220);
    const cross = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    if (cross > 4000 && dist(a, b) > 40 && dist(b, c) > 40 && dist(c, a) > 40) return { A: a, B: b, C: c };
  }
}

function segmentsMatch(actual, expected, label, problems) {
  if (actual.length !== expected.length) {
    problems.push(`${label}: ${actual.length} segments, expected ${expected.length}`);
    return;
  }
  for (let i = 0; i < actual.length; i++) {
    if (!nearPt(arr(actual[i].from), expected[i][0]) || !nearPt(arr(actual[i].to), expected[i][1])) {
      problems.push(`${label}: segment ${i} differs`);
      return;
    }
  }
}

{
  const bad = [];
  let cases = 0;
  const shapes = Array.from({ length: 6 }, randomTriangle);
  for (let N = C.MIN_N; N <= C.MAX_N; N++) {
    for (const shape of shapes) {
      const s = Object.assign({}, shape, { N: N });
      const g = C.compute(s);
      const A = arr(s.A), B = arr(s.B), Cc = arr(s.C), t = (N - 1) / N;
      cases++;

      // DrawNians and the three marked side points.
      const P = jLinComb(B, Cc, t), Q = jLinComb(Cc, A, t), R = jLinComb(A, B, t);
      if (!nearPt(arr(g.marks.P), P) || !nearPt(arr(g.marks.Q), Q) || !nearPt(arr(g.marks.R), R)) {
        bad.push(`N=${N}: marks`);
      }
      const cev = [[A, P], [B, Q], [Cc, R]];
      if (g.cevians.some((seg, i) => !nearPt(arr(seg.from), cev[i][0]) || !nearPt(arr(seg.to), cev[i][1]))) {
        bad.push(`N=${N}: cevians`);
      }

      // PaintOneParalellogram and DrawOneExtension, all three cycles.
      const cycles = [[A, B, Cc], [B, Cc, A], [Cc, A, B]];
      cycles.forEach(([u, v, w], i) => {
        const jc = jCorner(u, v, w, N);
        if (!nearPt(arr(g.routh[i]), jc.X) || !nearPt(arr(g.parallelograms[i].points[3]), jc.D) ||
            !nearPt(arr(g.parallelograms[i].points[0]), w) ||
            !nearPt(arr(g.parallelograms[i].points[2]), v)) {
          bad.push(`N=${N}: corner ${i}`);
        }
        segmentsMatch(g.extensions[i].lines, jExtension(u, v, w, N), `N=${N}: extension ${i}`, bad);
      });

      // DrawTransversals and DrawParallels.
      segmentsMatch(g.grid, jGrid(A, B, Cc, N), `N=${N}: grid`, bad);

      // DrawMedianTriangle (drawn by the applet at N = 2 with Show grid).
      const jm = jMedian(A, B, Cc);
      if (!nearPt(arr(g.median.G), jm.G) ||
          g.median.outer.some((p, i) => !nearPt(arr(p), jm.outer[i])) ||
          g.median.red.some((p, i) => !nearPt(arr(p), jm.red[i]))) {
        bad.push(`N=${N}: median triangle`);
      }
    }
  }
  check(`core matches the bytecode transcription in ${cases} configurations (N=2..20)`,
    bad.length === 0, bad.slice(0, 3).join("; "));
  check("grid line count is 3(N^2-2) for every N", (() => {
    for (let N = 2; N <= 20; N++) {
      const g = C.compute(C.setN(C.start({}), N));
      if (g.grid.length !== 3 * (N * N - 2)) return false;
    }
    return true;
  })());
  check("each extension has 2N^2-1 lines for every N", (() => {
    for (let N = 2; N <= 20; N++) {
      const g = C.compute(C.setN(C.start({}), N));
      if (g.extensions.some((e) => e.lines.length !== 2 * N * N - 1)) return false;
    }
    return true;
  })());
}

/* -------------------------------------- 3. the page's claims, exhaustively */

{
  const claimTriangles = Array.from({ length: 600 }, randomTriangle);
  let worst = 0;
  for (const shape of claimTriangles) {
    const r = C.compute(Object.assign({}, shape, { N: 3 })).ratio;
    worst = Math.max(worst, Math.abs(r - 1 / 7));
  }
  check("N=3: the middle triangle is 1/7 of the whole in 600 random triangles",
    worst < 1e-9, `largest error ${worst}`);

  // An independent Routh computation: no intersections, just the determinant.
  const routhFormula = (x, y, z) =>
    ((x * y * z - 1) ** 2) / ((x * y + x + 1) * (y * z + y + 1) * (z * x + z + 1));
  let formulaOk = true;
  for (let N = 3; N <= 20; N++) {
    const f = C.ratioFraction(N);
    const x = 1 / (N - 1);
    if (!near(f.value, routhFormula(x, x, x), 1e-12) ||
        f.rawNum !== (N - 2) * (N - 2) || f.rawDen !== N * N - N + 1) formulaOk = false;
  }
  check("Routh's theorem gives (N-2)^2/(N^2-N+1) for every N in 3..20", formulaOk);
  check("the fraction is reduced, and N=3 is exactly 1/7",
    C.ratioFraction(3).num === 1 && C.ratioFraction(3).den === 7 &&
    C.ratioFraction(4).num === 4 && C.ratioFraction(4).den === 13 &&
    C.ratioFraction(5).num === 3 && C.ratioFraction(5).den === 7);

  let allN = true;
  let worstN = 0;
  for (let N = 3; N <= 20; N++) {
    for (let i = 0; i < 20; i++) {
      const shape = claimTriangles[i];
      const r = C.compute(Object.assign({}, shape, { N: N })).ratio;
      worstN = Math.max(worstN, Math.abs(r - C.ratioFraction(N).value));
      if (!near(r, C.ratioFraction(N).value, 1e-8)) allN = false;
    }
  }
  check("measured area agrees with the formula for all N and 20 triangles each",
    allN, `largest error ${worstN}`);

  let concurrent = true;
  for (const shape of claimTriangles.slice(0, 200)) {
    const g = C.compute(Object.assign({}, shape, { N: 2 }));
    if (dist(g.routh[0], g.median.G) > 1e-7 || dist(g.routh[1], g.median.G) > 1e-7 ||
        dist(g.routh[2], g.median.G) > 1e-7 || !near(g.ratio, 0, 1e-9)) concurrent = false;
  }
  check("N=2: the three cevians are medians and meet at the centroid", concurrent);
  check("N=2: the middle triangle has area 0 and the status says so",
    /area 0/.test(C.describe(C.setN(C.start({}), 2))));

  let redOk = true;
  let worstRed = 0;
  for (const shape of claimTriangles.slice(0, 300)) {
    const g = C.compute(Object.assign({}, shape, { N: 2 }));
    const ratio = C.area(g.median.red) / C.area([shape.A, shape.B, shape.C]);
    worstRed = Math.max(worstRed, Math.abs(ratio - 3 / 4));
    if (!near(ratio, 3 / 4, 1e-9)) redOk = false;
  }
  check("N=2: the red triangle from DrawMedianTriangle covers 3/4 of the whole",
    redOk, `largest error ${worstRed}`);

  let invariant = true;
  for (const shape of claimTriangles.slice(0, 200)) {
    const f = (p) => pt(17 + 0.8 * p.x - 0.6 * p.y, 31 + 0.6 * p.x + 0.8 * p.y);
    const moved = { A: f(shape.A), B: f(shape.B), C: f(shape.C), N: 5 };
    const a = C.compute(Object.assign({}, shape, { N: 5 })).ratio;
    const b = C.compute(moved).ratio;
    if (!near(a, b, 1e-8) || !near(a, C.ratioFraction(5).value, 1e-8)) invariant = false;
  }
  check("ratios survive rotation, reflection and translation (affine invariance)", invariant);

  check("twiceArea and area agree on a right triangle",
    C.twiceArea([pt(0, 0), pt(8, 0), pt(0, 5)]) === 40 &&
    C.area([pt(0, 0), pt(8, 0), pt(0, 5)]) === 20);
  check("a clockwise triangle has the same area",
    C.area([pt(0, 5), pt(8, 0), pt(0, 0)]) === 20);
  check("intersect returns NaN for nearly parallel lines, like GeoSDoub",
    !Number.isFinite(C.intersect(pt(0, 0), pt(1000, 0), pt(0, 0.1), pt(1000, 0.1)).x));
  check("the option names reach the status line",
    /grid lines shown/.test(C.describe(C.setOption(C.start({}), "showGrid", true))) &&
    /parallelograms coloured/.test(C.describe(C.setOption(C.start({}), "addColor", true))));
}

done("nians");
