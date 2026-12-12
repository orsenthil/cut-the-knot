#!/usr/bin/env node
"use strict";

/*
 * Logic test for nap-from-prop/nap-from-prop-core.js.
 *
 *   node porting/check-nap-from-prop.mjs
 *
 * What is checked:
 *  1. the start position (three points on the applet's circle, options as the
 *     applet's check boxes start) and what each option combination draws;
 *  2. a second, literal transcription of the applet (ComputeTriangle, Draw's
 *     midpoint loop, GeoSDoub.Rotate with plain objects) against the core on
 *     every position of a 36 x 36 x 36 grid of angles on the circle, and on a
 *     grid of dragged positions all over the 400 x 250 board;
 *  3. each claim of the cut-the-knot page "Napoleon's Propeller", on the same
 *     positions: O Pi Bi equilateral; B0B1B2 equal to P0P1P2; the midpoints of
 *     Bi and P(i+1) form an equilateral triangle; corresponding midpoints are
 *     similar to the triangle (Wells); the link with Napoleon's theorem
 *     (formula (3) and the size of the triangle) on 2,000 random triangles.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("nap-from-prop/nap-from-prop-core.js", "NapFromPropCore");

const close = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const O = C.CENTRE;

/* ------------------------------------------------------------ 1. the rules */

{
  equal("board size is the applet's 400 x 250", [C.W, C.H], [400, 250]);
  check("circle radius is a third of the short side", close(C.RADIUS, 250 / 3));
  check("three blades turn through 60 degrees", close(C.ANGLE, Math.PI / 3));
  let ok = true;
  let seq = 0;
  const s = C.start(() => ((seq++ * 0.37 + 0.11) % 1));
  ok = s.P.length === 3 && s.P.every((p) => close(dist(p, O), C.RADIUS));
  check("start: three points on the circle about the centre", ok);
  check("start: Three equilateral triangles on, Two equal triangles off", s.three === true && s.two === false);

  // Draw(): fills only when Three and not Two; outlines when Three; two outlines when Two; midpoints when either.
  const table = [
    [false, false, { fills: false, blades: false, bTriangle: false, pTriangle: false, mids: false }],
    [true, false, { fills: true, blades: true, bTriangle: false, pTriangle: false, mids: true }],
    [false, true, { fills: false, blades: false, bTriangle: true, pTriangle: true, mids: true }],
    [true, true, { fills: false, blades: true, bTriangle: true, pTriangle: true, mids: true }],
  ];
  for (const [three, two, want] of table) {
    equal(`options three=${three} two=${two} draw what the applet draws`, C.layers({ P: s.P, three, two }), want);
  }

  const moved = C.withPoint(s, 1, { x: 10, y: 20 });
  check("withPoint moves one point and leaves the old state alone", moved.P[1].x === 10 && s.P[1].x !== 10 && moved.P[0].x === s.P[0].x);
  const opt = C.withOption(s, "two", true);
  check("withOption changes one option and leaves the old state alone", opt.two === true && s.two === false && opt.three === true);
}

/* --------------------------------- positions to try (grids, not samples) */

const circleStates = [];
{
  const K = 36;
  for (let a = 0; a < K; a++)
    for (let b = 0; b < K; b++)
      for (let c = 0; c < K; c++) {
        const pt = (k) => {
          const t = (2 * Math.PI * k) / K;
          return { x: O.x + C.RADIUS * Math.sin(t), y: O.y - C.RADIUS * Math.cos(t) };
        };
        circleStates.push({ P: [pt(a), pt(b), pt(c)], three: true, two: false });
      }
}
const boardStates = [];
{
  const xs = [0, 57, 130, 200, 271, 343, 400];
  const ys = [0, 40, 125, 211, 250];
  const pts = [];
  for (const x of xs) for (const y of ys) pts.push({ x, y });
  for (const a of pts)
    for (const b of pts)
      for (const c of pts) boardStates.push({ P: [a, b, c], three: true, two: false });
}
const allStates = circleStates.concat(boardStates);
console.log(`  ${circleStates.length} positions on the circle, ${boardStates.length} on the board`);
check("grids are not tiny", circleStates.length === 46656 && boardStates.length === 42875);

/* --------------------- 2. the same answers as the applet's own method */

// A second transcription, straight from the bytecode of NapFromPropCanvas:
// Draw() fills B[i] = ComputeTriangle(i), then for i in 0..N-1 with k = (i+1)%N
// the midpoint of B[i] and m_Points[k]; GeoSDoub.Rotate(Circle, p, ang, 1).
function appletMethod(points) {
  const N = 3;
  const Circle = { x: 400 / 2, y: 250 / 2 };
  const GeoSDoubRotate = (c, p, ang, flag) => {
    const co = Math.cos(ang), si = Math.sin(ang);
    const x = c.x + co * (p.x - c.x) - flag * si * (p.y - c.y);
    const y = c.y + flag * si * (p.x - c.x) + co * (p.y - c.y);
    return { x, y };
  };
  const ComputeTriangle = (i) => {
    const p = points[i];
    const ang = N === 3 ? 1.0471975511965976 : 1.5707963267948966;
    return GeoSDoubRotate(Circle, p, ang, 1);
  };
  const B = [];
  for (let i = 0; i < N; i++) B[i] = ComputeTriangle(i);
  const mid = [];
  for (let i = 0; i < N; i++) {
    const k = (i + 1) % N;
    mid[i] = { x: (B[i].x + points[k].x) / 2, y: (B[i].y + points[k].y) / 2 };
  }
  return { B, mid };
}

{
  let bad = 0;
  for (const s of allStates) {
    const a = appletMethod(s.P);
    const c = C.compute(s);
    for (let i = 0; i < 3; i++) {
      if (!close(a.B[i].x, c.B[i].x, 1e-12) || !close(a.B[i].y, c.B[i].y, 1e-12)) bad++;
      if (!close(a.mid[i].x, c.M[i].x, 1e-12) || !close(a.mid[i].y, c.M[i].y, 1e-12)) bad++;
    }
  }
  check(`core equals the applet's own method on all ${allStates.length} positions`, bad === 0, `${bad} differences`);
}

/* ------------------------------------------ 3. the claims, one at a time */

const equi = (t, tol = 1e-9) => C.sides(t).equilateral || C.sides(t).degenerate;

{
  let bad = 0, badEqual = 0, badRot = 0;
  for (const s of allStates) {
    const c = C.compute(s);
    for (let i = 0; i < 3; i++) {
      // the origin, Pi and Bi form an equilateral triangle
      if (!C.sides([O, s.P[i], c.B[i]]).equilateral && dist(O, s.P[i]) > 1e-9) bad++;
      // B0B1B2 is an equal copy of P0P1P2
      const j = (i + 1) % 3;
      if (!close(dist(c.B[i], c.B[j]), dist(s.P[i], s.P[j]), 1e-9)) badEqual++;
      // and it is the P triangle turned about O through 60 degrees (each Bi is one turn from Pi)
      if (!close(dist(c.B[i], O), dist(s.P[i], O), 1e-9)) badRot++;
    }
  }
  check("O, Pi, Bi is equilateral for every blade, everywhere", bad === 0, `${bad} failures`);
  check("B0B1B2 has the same sides as P0P1P2 everywhere", badEqual === 0);
  check("each Bi is as far from O as Pi", badRot === 0);
}

{
  let bad = 0;
  for (const s of allStates) if (!equi(C.compute(s).M)) bad++;
  check(`the midpoints of Bi and P(i+1) always form an equilateral triangle (${allStates.length} positions)`, bad === 0, `${bad} failures`);
}

{
  // The other cyclic pairing, Pi with B(i+1), is equilateral too (page: "after a cyclic permutation").
  let bad = 0;
  for (const s of allStates) {
    const B = C.compute(s).B;
    const M = [0, 1, 2].map((i) => ({ x: (s.P[i].x + B[(i + 1) % 3].x) / 2, y: (s.P[i].y + B[(i + 1) % 3].y) / 2 }));
    if (!equi(M)) bad++;
  }
  check("Pi with B(i+1) gives an equilateral triangle as well", bad === 0, `${bad} failures`);
}

{
  // Wells: the midpoints of corresponding vertices of two similar, similarly turned triangles
  // form a third triangle similar to them (here: sides scaled by sqrt(3)/2).
  let bad = 0;
  for (const s of boardStates) {
    const B = C.compute(s).B;
    const M = [0, 1, 2].map((i) => ({ x: (s.P[i].x + B[i].x) / 2, y: (s.P[i].y + B[i].y) / 2 }));
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      if (!close(dist(M[i], M[j]), (Math.sqrt(3) / 2) * dist(s.P[i], s.P[j]), 1e-9)) bad++;
    }
  }
  check("midpoints of corresponding vertices: a triangle similar to P0P1P2, scale sqrt(3)/2", bad === 0, `${bad} failures`);
}

{
  // The centre of the midpoint triangle is ((1+d)/2) times the centre of P, measured from O.
  let bad = 0;
  const d = { re: Math.cos(Math.PI / 3), im: Math.sin(Math.PI / 3) };
  for (const s of boardStates) {
    const M = C.compute(s).M;
    const g = (t) => ({ x: (t[0].x + t[1].x + t[2].x) / 3 - O.x, y: (t[0].y + t[1].y + t[2].y) / 3 - O.y });
    const gp = g(s.P), gm = g(M);
    // midpoint of d*Gp and Gp  (Mi = (d*Pi + P(i+1))/2 averages to (d+1)/2 * Gp)
    const re = ((d.re + 1) / 2) * gp.x - (d.im / 2) * gp.y;
    const im = (d.im / 2) * gp.x + ((d.re + 1) / 2) * gp.y;
    if (!close(gm.x, re, 1e-9) || !close(gm.y, im, 1e-9)) bad++;
  }
  check("centroid of the midpoints is (1+d)/2 times the centroid of P (d = 60 degree turn)", bad === 0);
}

{
  // Napoleon (random triangles ABC, many of both orientations).
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const third = (p, q, dir) => C.rotate(p, q, Math.PI / 3, dir);
  const centre3 = (p, q, r) => ({ x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 });
  let badSize = 0, badFormula = 0, badX = 0, badRef = 0, ccw = 0;
  for (let k = 0; k < 2000; k++) {
    const A = [0, 1, 2].map(() => ({ x: 20 + 360 * rnd(), y: 20 + 210 * rnd() }));
    const G = { x: (A[0].x + A[1].x + A[2].x) / 3, y: (A[0].y + A[1].y + A[2].y) / 3 };
    // X_A = (B + C - 2A)/3: two thirds of the median, so G + X_A is the reflection of A through G
    const X = A.map((a, i) => {
      const b = A[(i + 1) % 3], c = A[(i + 2) % 3];
      return { x: (b.x + c.x - 2 * a.x) / 3, y: (b.y + c.y - 2 * a.y) / 3 };
    });
    for (let i = 0; i < 3; i++) {
      if (!close(X[i].x, -(A[i].x - G.x), 1e-9) || !close(X[i].y, -(A[i].y - G.y), 1e-9)) badX++;
    }
    // Put the centre of the propeller at G: Pi = O + Xi (the picture of the page).
    const P = X.map((x) => ({ x: O.x + x.x, y: O.y + x.y }));
    const m = C.measurements({ P, three: true, two: false });
    // Napoleon triangle by turning the second end of each side about the first through -60 degrees
    const N = [0, 1, 2].map((i) => {
      const p = A[i], q = A[(i + 1) % 3];
      return centre3(p, q, third(p, q, -1));
    });
    const ns = C.sides(N);
    if (!ns.equilateral) badSize++;
    if (!close(m.mid.s[0], (Math.sqrt(3) / 2) * ns.s[0], 1e-8)) badRef++;
    // formula (3) of the page: O_A O_B = X_B + d X_C, where d is the turn used to erect the triangles.
    // It holds for either turn (outer or inner Napoleon triangles), whatever the orientation of ABC.
    const orient = (A[1].x - A[0].x) * (A[2].y - A[0].y) - (A[1].y - A[0].y) * (A[2].x - A[0].x);
    if (orient > 0) ccw++;
    for (const dir of [1, -1]) {
      const OA = centre3(A[1], A[2], third(A[1], A[2], dir)); // on BC
      const OB = centre3(A[2], A[0], third(A[2], A[0], dir)); // on CA
      const OC = centre3(A[0], A[1], third(A[0], A[1], dir)); // on AB
      const turned = (v) => C.rotate({ x: 0, y: 0 }, v, Math.PI / 3, dir);
      const want = (u, v) => ({ x: X[u].x + turned(X[v]).x, y: X[u].y + turned(X[v]).y });
      const pairs = [[OA, OB, 1, 2], [OB, OC, 2, 0], [OC, OA, 0, 1]];
      for (const [from, to, u, v] of pairs) {
        const w = want(u, v);
        if (!close(to.x - from.x, w.x, 1e-8) || !close(to.y - from.y, w.y, 1e-8)) badFormula++;
      }
    }
  }
  check("X_A = (B + C - 2A)/3 is the reflection of A through the centroid", badX === 0);
  check("the Napoleon triangle of ABC is equilateral", badSize === 0);
  check("with O at the centroid, the midpoint triangle has sqrt(3)/2 times a Napoleon side", badRef === 0, `${badRef} failures`);
  check(`formula (3) O_A O_B = X_B + d X_C holds for both turns (${ccw} of 2000 triangles positively oriented)`, badFormula === 0, `${badFormula} failures`);
  check("both orientations of triangle occurred", ccw > 700 && ccw < 1300);
}

{
  // Degenerate: three equal points. The picture collapses; the applet draws a point.
  const p = { x: 123, y: 77 };
  const m = C.measurements({ P: [p, p, p], three: true, two: false });
  check("three equal points give a degenerate midpoint triangle", m.mid.degenerate && m.p.degenerate);
  // Six turns of 60 degrees make a full turn.
  let q = { x: 311, y: 40 };
  for (let i = 0; i < 6; i++) q = C.rotate(O, q, Math.PI / 3, 1);
  check("six 60 degree turns return a point", close(q.x, 311, 1e-9) && close(q.y, 40, 1e-9));
}

done("nap-from-prop");
