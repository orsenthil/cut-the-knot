#!/usr/bin/env node
"use strict";

/*
 * Logic test for octagon-by-overlap/octagon-by-overlap-core.js.
 *
 *   node porting/check-octagon-by-overlap.mjs
 *
 * OctagonByOverlap is an illustration: it has no moves to win, no opponent
 * and no messages beyond the drawing. What it does have is a page full of
 * precise claims, so this test checks them over the whole reachable board.
 *
 *  1. the opening position and the drag rules, from Canvas.init() and
 *     Canvas.mouseDragged();
 *  2. a second, literal transcription of Canvas.Compute() compared with the
 *     core over 486 shapes and 2,000 random moves, including the exact order
 *     of X1..X8, the four overlap quadrilaterals and the eight triangles;
 *  3. every claim on the page: the eight triangles are each 1/4, I and J are
 *     each 1/4, K and L each 1/3, the twelve pieces cover every point exactly
 *     three times except inside the octagon where they cover it four times,
 *     the written sum 8/4 + 2/4 + 2/3 = 3 + O, and O = 1/6.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("octagon-by-overlap/octagon-by-overlap-core.js", "OctagonByOverlapCore");
const pt = (x, y) => ({ x, y });
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const samePoint = (a, b) => near(a.x, b.x) && near(a.y, b.y);
const samePoints = (as, bs) => as.length === bs.length && as.every((p, i) => samePoint(p, bs[i]));

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("init(): A = (200-75, 150+75)", s.A, pt(125, 225));
  equal("init(): B = (200+round(1.5*75), 150+75)", s.B, pt(313, 225));
  equal("init(): C = (200+75, 150-75)", s.C, pt(275, 75));
  equal("init(): D = (200-round(1.5*75), 150-75)", s.D, pt(87, 75));
  check("the start is a parallelogram: A+C = B+D = twice the canvas centre",
    samePoint(pt(s.A.x + s.C.x, s.A.y + s.C.y), pt(400, 300)) &&
    samePoint(pt(s.B.x + s.D.x, s.B.y + s.D.y), pt(400, 300)));
  check("the start has horizontal top and bottom sides", s.A.y === s.B.y && s.C.y === s.D.y);
  check("an illustration has no result to report", C.result(s) === null);
  check("all 17 checkboxes start off, as the applet's fields do",
    C.FILL_KEYS.concat(C.GRID_KEYS, C.TRI_KEYS).every((k) => s[k] === false) && s.names === false);
  check("an unknown option is refused", C.setOption(s, "nonesuch", true) === s);
  check("an unknown point is refused", C.moveVertex(s, "Q", pt(140, 140)) === s);
  check("a non-numeric pointer is refused",
    C.moveVertex(s, "A", pt(NaN, 1)) === s && C.moveVertex(s, "A", null) === s);
  check("a move leaves the old position untouched", (() => {
    const m = C.moveVertex(s, "A", pt(160, 200));
    return m !== s && samePoint(s.A, pt(125, 225)) && samePoint(s.C, pt(275, 75));
  })());
  check("a drag is remembered as explored", C.moveVertex(s, "B", pt(300, 200)).explored === true);
  check("a pointer outside the board is clamped",
    samePoint(C.moveVertex(s, "A", pt(-999, 999)).A, pt(C.MARGIN, C.HEIGHT - C.MARGIN)));
  check("options toggle both ways and mark the picture explored", (() => {
    let t = C.setOption(s, "fill2", true);
    t = C.setOption(t, "grid3", true);
    t = C.setOption(t, "tri7", true);
    t = C.setOption(t, "names", true);
    const off = C.setOption(C.setOption(C.setOption(C.setOption(t, "fill2", false),
      "grid3", false), "tri7", false), "names", false);
    return t.fill2 && t.grid3 && t.tri7 && t.names && t.explored &&
      !off.fill2 && !off.grid3 && !off.tri7 && !off.names;
  })());
  check("Show all / Clear all cover every checkbox", (() => {
    const all = C.setAll(s, true), none = C.setAll(all, false);
    return C.FILL_KEYS.concat(C.GRID_KEYS, C.TRI_KEYS).every((k) => all[k] === true && none[k] === false);
  })());
  check("reset restores the shape but keeps the checkboxes", (() => {
    const moved = C.setOption(C.moveVertex(s, "D", pt(110, 90)), "fill0", true);
    const r = C.reset(moved);
    return samePoint(r.A, s.A) && samePoint(r.D, s.D) && r.fill0 === true && r.explored === false;
  })());
  check("fromHandles() builds the same invariant for any two free handles", (() => {
    const s2 = C.fromHandles(pt(150, 210), pt(120, 90));
    return samePoint(pt(s2.A.x + s2.C.x, s2.A.y + s2.C.y), pt(400, 300)) &&
      samePoint(pt(s2.B.x + s2.D.x, s2.B.y + s2.D.y), pt(400, 300)) &&
      s2.A.y === s2.B.y && s2.C.y === s2.D.y;
  })());
}

/* --------------------------------- 2. a literal transcription of the code */

/* Canvas.Midpoint(P1,P2,P3) writes into its first argument; this keeps the
   same expression order but returns a fresh point. */
function appletMid(p, q) {
  const out = { x: p.x, y: p.y };
  out.x = (p.x + q.x) / 2.0;
  out.y = (p.y + q.y) / 2.0;
  return out;
}
/* Canvas.Centroid(P1,P2,P3,P4): the first three arguments. */
function appletCentroid(p, q, r) {
  const out = { x: p.x, y: p.y };
  out.x = (p.x + q.x + r.x) / 3.0;
  out.y = (p.y + q.y + r.y) / 3.0;
  return out;
}

/* OctagonByOverlapCanvas.Compute(), transcribed from its bytecode: the eight
   X points in the order 0,2,4,6,1,3,5,7, then Tri12 and Tri8 in the order the
   constructor built them. */
function appletCompute(A, B, C0, D) {
  const M = appletMid(A, B);
  const N = appletMid(B, C0);
  const P = appletMid(C0, D);
  const Q = appletMid(D, A);
  const X = [];
  for (let i = 0; i < 8; i++) X[i] = { x: 0, y: 0 };
  X[0] = appletCentroid(A, B, D);
  X[2] = appletCentroid(B, C0, A);
  X[4] = appletCentroid(C0, D, B);
  X[6] = appletCentroid(D, A, C0);
  X[1] = appletMid(A, N);
  X[3] = appletMid(B, P);
  X[5] = appletMid(C0, Q);
  X[7] = appletMid(D, M);
  const Tri12 = [[X[0], M, B], [X[2], N, C0], [X[4], P, D], [X[6], Q, A]];
  const Tri8 = [[X[1], B, N], [X[3], C0, P], [X[5], D, Q], [X[7], A, M]];
  return { M, N, P, Q, X, Tri12, Tri8 };
}

/* Canvas.UpdatePoints(Opposite, Selected) plus the four mouseDragged branches.
   The pointer stays inside the board here, so the port's safety clamp is a
   no-op and this is exactly the applet's arithmetic. */
function appletDrag(state, name, pointer) {
  const Center = pt(200, 150);
  const update = (opposite, selected) => {
    opposite.x = 2 * Center.x - selected.x;
    opposite.y = 2 * Center.y - selected.y;
  };
  const out = {
    A: pt(state.A.x, state.A.y), B: pt(state.B.x, state.B.y),
    C: pt(state.C.x, state.C.y), D: pt(state.D.x, state.D.y),
  };
  const p = pt(pointer.x, pointer.y);
  if (name === "A") {
    out.A = p; update(out.C, out.A); out.B.y = out.A.y; out.D.y = out.C.y;
  } else if (name === "B") {
    out.B = p; update(out.D, out.B); out.A.y = out.B.y; out.C.y = out.D.y;
  } else if (name === "C") {
    out.C = p; update(out.A, out.C); out.D.y = out.C.y; out.B.y = out.A.y;
  } else {
    out.D = p; update(out.B, out.D); out.C.y = out.D.y; out.A.y = out.B.y;
  }
  return out;
}

/* 486 shapes: every A and D handle on a 40-unit grid. None is degenerate. */
const shapes = [];
for (let ax = 40; ax <= 360; ax += 40) {
  for (let ay = 40; ay <= 260; ay += 40) {
    for (let dx = 40; dx <= 360; dx += 40) {
      shapes.push(C.fromHandles(pt(ax, ay), pt(dx, 260 - ay)));
    }
  }
}
check("the shape grid covers 486 distinct board positions", shapes.length === 486);
/* ax + dx = 400 collapses A with B and C with D: Keep those 54 degenerate
   positions in the bytecode comparison, but not in the area-claim checks. */
const goodShapes = shapes.filter((s) => C.compute(s).area > 1e-9);
check("432 of the 486 positions are genuine parallelograms", goodShapes.length === 432);

{
  let wrongPoints = 0, wrongRegions = 0, wrongTriangles = 0, wrongDrag = 0;
  for (const s of shapes) {
    const g = C.compute(s);
    const a = appletCompute(s.A, s.B, s.C, s.D);
    for (const key of ["M", "N", "P", "Q"]) if (!samePoint(g[key], a[key])) wrongPoints++;
    for (let i = 0; i < 8; i++) if (!samePoint(g.X[i], a.X[i])) wrongPoints++;
    for (let i = 0; i < 4; i++) {
      if (!samePoints(g.regions["IJKL"[i]],
        i === 0 ? [a.M, a.X[3], a.P, a.X[7]] :
        i === 1 ? [a.N, a.X[1], a.Q, a.X[5]] :
        i === 2 ? [s.B, a.X[0], s.D, a.X[4]] :
        [s.A, a.X[2], s.C, a.X[6]])) wrongRegions++;
    }
    for (let i = 0; i < 4; i++) {
      if (!samePoints(g.tri12[i], a.Tri12[i]) ||
          !samePoints(g.tri8[i], a.Tri8[i])) wrongTriangles++;
    }
    /* TriangleFill() in checkbox order T0..T7. */
    const fillTriangles = [
      [s.D, s.A, a.M], [s.A, s.B, a.Q], [s.B, s.C, a.M], [s.C, s.D, a.N],
      [s.D, s.A, a.P], [s.A, s.B, a.N], [s.B, s.C, a.P], [s.C, s.D, a.Q],
    ];
    for (let i = 0; i < 8; i++) {
      if (!samePoints(g.triangles[i], fillTriangles[i])) wrongTriangles++;
    }
    for (const name of ["A", "B", "C", "D"]) {
      const q = pt(30 + (s.A.x + s.B.y + name.charCodeAt(0)) % 340,
        30 + (s.C.x + s.D.y + name.charCodeAt(0)) % 240);
      const core = C.moveVertex(s, name, q);
      const second = appletDrag(s, name, q);
      for (const key of ["A", "B", "C", "D"]) {
        if (!samePoint(core[key], second[key])) wrongDrag++;
      }
    }
  }
  check("Compute() matches a second transcription: M,N,P,Q and X1..X8 on 486 shapes",
    wrongPoints === 0, `${wrongPoints} wrong points`);
  check("the four overlap quadrilaterals use the bytecode's X indices",
    wrongRegions === 0, `${wrongRegions} wrong regions`);
  check("the eight triangles and the Tri12/Tri8 tables use the bytecode's order",
    wrongTriangles === 0, `${wrongTriangles} wrong triangles`);
  check("all four drag branches match mouseDragged() on 486 shapes", wrongDrag === 0, `${wrongDrag} wrong corners`);
}

{
  const rand = rng(6882);
  let wrong = 0, badShape = 0;
  for (let i = 0; i < 2000; i++) {
    const s = C.fromHandles(pt(25 + rand() * 350, 25 + rand() * 250),
      pt(25 + rand() * 350, 150));
    const name = ["A", "B", "C", "D"][Math.floor(rand() * 4)];
    const q = pt(C.MARGIN + rand() * (C.WIDTH - 2 * C.MARGIN),
      C.MARGIN + rand() * (C.HEIGHT - 2 * C.MARGIN));
    const m = C.moveVertex(s, name, q);
    const a = appletDrag(s, name, q);
    for (const key of ["A", "B", "C", "D"]) if (!samePoint(m[key], a[key])) wrong++;
    if (!samePoint(pt(m.A.x + m.C.x, m.A.y + m.C.y), pt(400, 300)) ||
        !samePoint(pt(m.B.x + m.D.x, m.B.y + m.D.y), pt(400, 300)) ||
        m.A.y !== m.B.y || m.C.y !== m.D.y) badShape++;
  }
  check("2,000 random drags match the applet's own UpdatePoints arithmetic", wrong === 0, `${wrong} wrong`);
  check("every random drag keeps a parallelogram with horizontal sides", badShape === 0, `${badShape} bad`);
}

/* ----------------------------------------------- 3. every claim on the page */

function twiceSigned(poly) {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    sum += p.x * q.y - q.x * p.y;
  }
  return sum;
}

/* Point in a polygon, independent of the core's area code. Sample points are
   chosen off every grid line, so no boundary case can be counted twice. */
function inside(p, poly) {
  let odd = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) &&
        p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) odd = !odd;
  }
  return odd;
}

{
  let wrongRatio = 0, wrongTri = 0, wrongI = 0, wrongK = 0, wrongSum = 0;
  let worstRatio = 0, worstTri = 0;
  for (const s of goodShapes) {
    const g = C.compute(s);
    const e = Math.abs(g.ratio - 1 / 6);
    worstRatio = Math.max(worstRatio, e);
    if (e > 1e-12) wrongRatio++;
    for (const t of g.triAreas) {
      const d = Math.abs(t / g.area - 1 / 4);
      worstTri = Math.max(worstTri, d);
      if (d > 1e-12) wrongTri++;
    }
    if (!near(g.regionAreas.I / g.area, 1 / 4) || !near(g.regionAreas.J / g.area, 1 / 4)) wrongI++;
    if (!near(g.regionAreas.K / g.area, 1 / 3) || !near(g.regionAreas.L / g.area, 1 / 3)) wrongK++;
    if (!near(g.sumAreas, 3 * g.area + g.octagonArea, 1e-8)) wrongSum++;
    /* The page writes this with area(ABCD) = 1. */
    if (!near(8 / 4 + 2 / 4 + 2 / 3, 3 + 1 / 6)) wrongSum++;
  }
  check("the octagon is exactly 1/6 of the parallelogram on all 432 shapes",
    wrongRatio === 0, `${wrongRatio} wrong, worst error ${worstRatio}`);
  check("each of the eight AMD/ABQ/... triangles is exactly 1/4",
    wrongTri === 0, `${wrongTri} wrong, worst error ${worstTri}`);
  check("regions I and J are each exactly 1/4", wrongI === 0, `${wrongI} wrong`);
  check("regions K and L are each exactly 1/3", wrongK === 0, `${wrongK} wrong`);
  check("8/4 + 2/4 + 2/3 = 3 + O, with O = 1/6, on all 432 shapes",
    wrongSum === 0, `${wrongSum} wrong`);
  check("the page's arithmetic O = 2 + 1/2 + 2/3 - 3 gives 1/6",
    near(2 + 1 / 2 + 2 / 3 - 3, 1 / 6));
  check("the octagon's area is |shoelace|/2, whatever the vertex orientation",
    Math.abs(twiceSigned(C.compute(C.start({})).X)) === 9400 && C.compute(C.start({})).octagonArea === 4700);
}

{
  let wrongCoverage = 0, sampled = 0, octagonSamples = 0, otherSamples = 0;
  const sampleShapes = goodShapes.filter((_, i) => i % 19 === 0); // 23 shapes
  for (const s of sampleShapes) {
    const g = C.compute(s);
    const pieces = g.triangles.concat(Object.values(g.regions));
    for (let i = 0; i < 37; i++) {
      for (let j = 0; j < 37; j++) {
        const u = (i + 0.137) / 37, v = (j + 0.311) / 37;
        if (u + v >= 1) continue;
        const p = pt(s.A.x + u * (s.B.x - s.A.x) + v * (s.D.x - s.A.x),
          s.A.y + u * (s.B.y - s.A.y) + v * (s.D.y - s.A.y));
        let count = 0;
        for (const piece of pieces) if (inside(p, piece)) count++;
        const oct = inside(p, g.octagon);
        sampled++;
        if (oct) octagonSamples++; else otherSamples++;
        if (count !== (oct ? 4 : 3)) wrongCoverage++;
      }
    }
  }
  check("all twelve pieces cover every sampled point three times, octagon points four",
    wrongCoverage === 0, `${wrongCoverage} of ${sampled} wrong`);
  check("the sample includes both octagon points and outside points",
    octagonSamples > 1000 && otherSamples > 1000, `${octagonSamples} inside, ${otherSamples} outside`);
}

{
  const s = C.setOption(C.start({}), "fill0", true);
  const text = C.describe(s);
  check("the status line states the one-sixth result and the overlap counts",
    /one sixth/.test(text) && /one quarter/.test(text) && /one third/.test(text) && /four times/.test(text));
  check("the status line's measured ratio agrees with the theorem",
    /0\.166667 of the parallelogram/.test(text));
}

done("octagon-by-overlap");
