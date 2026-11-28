#!/usr/bin/env node
"use strict";

/*
 * Logic test for napoleon-smyth/napoleon-smyth-core.js.
 *
 *   node porting/check-napoleon-smyth.mjs
 *
 * 1. The applet's only option (the 0..30 degree scrollbar), its three draggable
 *    corners and the fact that this is an illustration with no win or loss.
 * 2. A second, literal transcription of NapoleonSmythCanvas.Compute() and
 *    GeoSDoub.Rotate(), compared point by point with the core over dozens of
 *    triangles, every one of the 31 scrollbar values and both orientations.
 * 3. The page's claims checked, not copied: kappa = sqrt(3)/3 from vertex to
 *    centre; Napoleon's triangle equilateral for outward and inward triangles;
 *    the eight proportions; S on AC, R on AC'', P on BC, Q on BC'';
 *    PQ || CC'' || RS and RS = kappa*CC'' = PQ at 30 degrees; and the
 *    rotation-invariance of PQ and RS at every angle.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("napoleon-smyth/napoleon-smyth-core.js", "NapoleonSmythCore");
const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const area = (a, b, c) => Math.abs(cross(a, b, c)) / 2;

const W = C.VIEW.width, H = C.VIEW.height;
const R = Math.min(W, H) / 5;
const INITIAL = C.initialTriangle();
const TRIANGLES = [
  INITIAL,
  [P(W / 2 - R * 0.97, H / 2 - R * 0.25), P(W / 2 - R * 0.81, H / 2 + R * 0.59),
    P(W / 2 + R * 0.84, H / 2 + R * 0.35)],
  [P(80, 100), P(560, 120), P(320, 420)],
  [P(120, 380), P(520, 360), P(300, 60)],
  [P(100, 120), P(540, 120), P(320, 128)], // almost flat
  [P(30, 30), P(610, 430), P(45, 425)],    // very wide
];
const rand = rng(6692);
for (let i = 0; i < 36; i++) {
  TRIANGLES.push([
    P(25 + rand() * (W - 50), 25 + rand() * (H - 50)),
    P(25 + rand() * (W - 50), 25 + rand() * (H - 50)),
    P(25 + rand() * (W - 50), 25 + rand() * (H - 50)),
  ]);
}

/* ------------- a second transcription of the applet's own methods, by hand */

/* GeoSDoub.Rotate(P, Q, a, dir), read from its bytecode. */
function appRotate(p, q, a, dir) {
  const co = Math.cos(a), si = Math.sin(a);
  return P(
    p.x + co * (q.x - p.x) - dir * si * (q.y - p.y),
    p.y + dir * si * (q.x - p.x) + co * (q.y - p.y),
  );
}

/* NapoleonSmythCanvas.Midpoint, which is the centroid of three DoubPoints. */
function appMid(p, q, r) {
  return P((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);
}

/* NapoleonSmythCanvas.Compute() with its loop indices and argument signs. */
function appCompute(V, angleDeg, orientation) {
  const s = orientation;
  const Napoleons = new Array(3), Centers = new Array(3);
  for (let i = 0; i < 3; i++) {
    const nxt = (i + 1) % 3;
    Napoleons[i] = appRotate(V[i], V[nxt], Math.PI / 3, 1 * s);
    Centers[i] = appMid(V[i], V[nxt], Napoleons[i]);
  }
  const a = angleDeg * Math.PI / 180;
  const Segments = [
    [appRotate(V[1], Centers[1], a, -1 * s), appRotate(V[1], Centers[0], a, -1 * s)],
    [appRotate(V[0], Centers[0], a, 1 * s), appRotate(V[0], Centers[2], a, 1 * s)],
  ];
  return {
    Napoleons, Centers, Segments,
    centre: appMid(V[0], V[1], V[2]),
    showSegments: a > 0,
    showLabels: a > 0.523,
  };
}

/* ------------------------------------------------ 1. options and input */

{
  const s = C.start();
  equal("the scrollbar starts at 0 degrees", s.options.angle, 0);
  equal("the angle can reach 30 but no more (max 35, visible 5)",
    [C.normalize("angle", -3), C.normalize("angle", 31), C.normalize("angle", 999), C.LIMITS.angle.max],
    [0, 30, 30, 30]);
  check("the starting triangle is the applet's circle of radius min(width,height)/5",
    closePoint(s.A, P(W / 2 + R * Math.sin((Math.PI / 2 - Math.PI * C.INITIAL_DRAW) / 4),
      H / 2 - R * Math.cos((Math.PI / 2 - Math.PI * C.INITIAL_DRAW) / 4)), 1e-9));
  check("fresh diagram is not explored and has no result", !s.explored && C.result(s) === null);
  check("an illustration has exactly three legal drags", C.legalMoves(s).join(",") === "A,B,C");
  const moved = C.move(s, "C", P(1e5, -1e5));
  check("a corner is clamped to the canvas and marks the diagram explored",
    moved.C.x === W - C.PAD && moved.C.y === C.PAD && moved.explored && C.result(moved) === "done");
  check("unknown corners, a non-finite point and a missing state are refused",
    C.move(s, "D", P(5, 5)) === s && C.move(s, "A", P(NaN, 5)) === s && C.move(null, "A", P(1, 1)) === null);
  const turned = C.setOption(s, "angle", 30);
  check("setting the scrollbar keeps the corners and marks the diagram explored",
    turned.options.angle === 30 && turned.A === s.A && turned.explored && C.result(turned) === "done");
  check("unknown options are ignored", C.setOption(s, "nope", 1) === s);
  const reset = C.reset(C.setOption(C.move(s, "A", P(10, 10)), "angle", 30));
  check("Reset restores the starting triangle and scrollbar but keeps the visit",
    closePoint(reset.A, s.A, 1e-9) && reset.options.angle === 0 && reset.explored);
  check("the status line always describes the picture",
    /Turn 0/.test(C.describe(s)) && /30/.test(C.describe(turned)) && typeof C.describe(null) === "string");
  check("the core is DOM-free and refuses non-finite geometry",
    typeof globalThis.document === "undefined" && C.compute(P(NaN, 0), P(1, 2), P(3, 4), 30) === null
    && C.compute(P(0, 0), P(1, 2), P(3, 4), NaN) === null);
  check("the page's own applet-info leftover is not part of this illustration",
    !/Pythagorean/.test(C.describe(turned)) && C.KAPPA === Math.sqrt(3) / 3);
}

/* ---------------------- 2. every point against the applet's Compute() */

{
  let compared = 0, mismatches = 0;
  for (const V of TRIANGLES) {
    const scale = Math.max(1, ...[dist(V[0], V[1]), dist(V[1], V[2]), dist(V[2], V[0])]);
    const tol = 1e-7 * scale;
    for (const orientation of [1, -1]) {
      for (let deg = 0; deg <= 30; deg++) {
        const g = C.compute(V[0], V[1], V[2], deg, orientation);
        const app = appCompute(V, deg, orientation);
        if (!g) { mismatches++; continue; }
        for (let i = 0; i < 3; i++) {
          if (!closePoint(g.Napoleons[i], app.Napoleons[i], tol)
            || !closePoint(g.Centers[i], app.Centers[i], tol)) mismatches++;
        }
        for (let i = 0; i < 2; i++) {
          for (let j = 0; j < 2; j++) {
            if (!closePoint(g.Segments[i][j], app.Segments[i][j], tol)) mismatches++;
          }
        }
        if (!closePoint(g.centre, app.centre, tol)) mismatches++;
        if (g.showSegments !== app.showSegments || g.showLabels !== app.showLabels) mismatches++;
        compared++;
      }
    }
  }
  check(`core matches the applet's Compute() on ${compared} configurations (31 angles, 2 orientations)`,
    compared === TRIANGLES.length * 31 * 2 && mismatches === 0, `${mismatches} mismatches`);
  check("at 0 degrees the rotated segments are the original centre segments", (() => {
    const g = C.compute(INITIAL[0], INITIAL[1], INITIAL[2], 0);
    return closePoint(g.P, g.Centers[1], 1e-9) && closePoint(g.Q, g.Centers[0], 1e-9)
      && closePoint(g.R, g.Centers[0], 1e-9) && closePoint(g.S, g.Centers[2], 1e-9)
      && !g.showSegments && !g.showLabels;
  })());
  check("the applet's literal 0.523 threshold shows P,Q,R,S only at 30 degrees",
    C.compute(INITIAL[0], INITIAL[1], INITIAL[2], 29).showLabels === false
    && C.compute(INITIAL[0], INITIAL[1], INITIAL[2], 30).showLabels === true
    && Math.PI / 6 > C.LABEL_ANGLE);
}

/* ------------------------------------------- 3. the page's claims, checked */

{
  let equilateral = 0, badEquilateral = 0;
  let vertexRatio = 0, badVertexRatio = 0;
  for (const V of TRIANGLES) {
    const scale = Math.max(1, ...[dist(V[0], V[1]), dist(V[1], V[2]), dist(V[2], V[0])]);
    const tol = 1e-7 * scale;
    for (const orientation of [1, -1]) {
      const g = C.compute(V[0], V[1], V[2], 30, orientation);
      if (!g) { badEquilateral++; continue; }
      equilateral++;
      if (!g.claims.centreEquilateral) badEquilateral++;
      if (!g.claims.vertexToCenter) badVertexRatio++;
      vertexRatio++;
    }
  }
  check(`Napoleon's triangle is equilateral for ${equilateral} outward and inward configurations`,
    badEquilateral === 0 && equilateral === TRIANGLES.length * 2, `${badEquilateral} failures`);
  check(`the vertex-to-centre distance is sqrt(3)/3 of a side in ${vertexRatio} configurations`,
    badVertexRatio === 0 && vertexRatio === TRIANGLES.length * 2);
}

{
  let proofs = 0, badProofs = 0, worstLength = 0, worstParallel = 0, worstLine = 0;
  for (const V of TRIANGLES) {
    const scale = Math.max(1, ...[dist(V[0], V[1]), dist(V[1], V[2]), dist(V[2], V[0])]);
    const tol = 1e-7 * scale;
    if (area(V[0], V[1], V[2]) < 1e-3) continue;
    const g = C.compute(V[0], V[1], V[2], 30);
    if (!g || !g.claims.ratios || !g.claims.collinear || !g.claims.parallel
      || !g.claims.kappaLength || !g.claims.centreEquilateral || !g.claims.vertexToCenter) {
      badProofs++;
      continue;
    }
    proofs++;
    worstLength = Math.max(worstLength, ...g.measures.lengthErrors);
    worstParallel = Math.max(worstParallel, ...g.measures.parallels);
    worstLine = Math.max(worstLine, ...g.measures.lines);
  }
  check(`the page's eight kappa proportions hold on ${proofs} non-degenerate triangles`, proofs > 30 && badProofs === 0);
  check("S is on AC, R on AC'', P on BC and Q on BC'' at 30 degrees", badProofs === 0 && worstLine < 1e-7);
  check("PQ and RS are parallel to CC'' at 30 degrees", badProofs === 0 && worstParallel < 1e-9);
  check("RS = sqrt(3)/3 * CC'' = PQ at 30 degrees", badProofs === 0 && worstLength < 1e-7);
  check("the full two-rotation proof closes at the scrollbar's maximum",
    C.compute(INITIAL[0], INITIAL[1], INITIAL[2], 30).claims.fullProof === true);
}

{
  let badRotation = 0, comparedAngles = 0;
  for (const V of TRIANGLES) {
    for (let deg = 0; deg <= 30; deg++) {
      const g = C.compute(V[0], V[1], V[2], deg);
      if (!g || !g.claims.rotationLength) badRotation++;
      comparedAngles++;
    }
  }
  check(`PQ and RS keep the lengths of A'C' and B'C' at all ${comparedAngles} angle settings`,
    badRotation === 0);
  check("rotation is an isometry in the applet's Rotate routine", (() => {
    const centre = P(12, 34), p = P(200, 90), q = P(40, 210);
    for (const deg of [0, 7, 15, 30]) {
      for (const dir of [1, -1]) {
        const a = deg * Math.PI / 180;
        if (!close(dist(centre, p), dist(centre, C.rotate(centre, p, a, dir)), 1e-9)) return false;
        if (!close(dist(p, q), dist(C.rotate(centre, p, a, dir), C.rotate(centre, q, a, dir)), 1e-9)) return false;
      }
    }
    return true;
  })());
  check("the inward version also closes when both proof rotations are reversed", (() => {
    let tested = 0;
    for (const V of TRIANGLES) {
      const scale = Math.max(1, dist(V[0], V[1]), dist(V[1], V[2]), dist(V[2], V[0]));
      const g = C.compute(V[0], V[1], V[2], 30, -1);
      // For an equilateral ABC the inward apex on AB is C itself, so CC''
      // vanishes and the page's ratio proof has no line to be parallel to.
      if (!g || g.measures.CC < scale * 0.1) continue;
      if (!g.claims.fullProof) return false;
      tested++;
    }
    return tested > 30;
  })());
  check("a flat triangle still has an equilateral centre triangle", (() => {
    const g = C.compute(P(100, 200), P(500, 200), P(300, 201), 30);
    return !!g && g.claims.centreEquilateral && g.measures.sides.every((s) => close(s, g.measures.sides[0], 1e-6));
  })());
}

done("napoleon-smyth");
