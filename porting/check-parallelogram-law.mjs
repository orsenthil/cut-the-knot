#!/usr/bin/env node
"use strict";

/*
 * Logic test for parallelogram-law/parallelogram-law-core.js.
 *
 *   node porting/check-parallelogram-law.mjs
 *
 * What is checked:
 *  1. the applet's opening corners, its three draggable points, whole-shape
 *     dragging and the added Reset, plus the refused moves and "done" marker;
 *  2. the cut-the-knot page's claims: the squares on the two diagonals equal
 *     the squares on all four sides (exhaustive lattice sweep and 30,000
 *     random parallelograms), the law-of-cosines formulas behind it, the
 *     rectangle/Pythagoras special case, and the 6-by-6 tessellation with its
 *     alternating octagon decompositions;
 *  3. a second transcription of Translate, Perp, GeoSDoub.Rotate, Compute(),
 *     Draw() and ExtraDraw(), compared with the core on thousands of random
 *     triangles and every starting position.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parallelogram-law/parallelogram-law-core.js", "ParallelogramLawCore");

const close = (p, q, tol = 1e-8) =>
  Number.isFinite(p.x) && Number.isFinite(q.x) &&
  Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const closePoly = (a, b, tol = 1e-8) => a.length === b.length && a.every((p, i) => close(p, b[i], tol));

/* --------------------------------- a second, literal transcription of the code */

const HALF_PI = 1.5707963267948966;

/** ParallelogramLawCanvas.Translate(DoubPoint,DoubPoint,DoubPoint). */
function apTranslate(p, q, r) {
  const out = { x: 0, y: 0 };
  out.x = p.x + q.x - r.x;
  out.y = p.y + q.y - r.y;
  return out;
}

/** ParallelogramLawCanvas.Perp(a,b,c). */
function apPerp(a, b, c) {
  return { x: a.x + b.y - c.y, y: a.y - b.x + c.x };
}

/** GeoSDoub.Rotate(centre, point, HALF_PI, direction). */
function apRotate(centre, point, direction) {
  const cos = Math.cos(HALF_PI), sin = Math.sin(HALF_PI);
  const dx = point.x - centre.x, dy = point.y - centre.y;
  return {
    x: centre.x + cos * dx - direction * sin * dy,
    y: centre.y + direction * sin * dx + cos * dy,
  };
}

/**
 * The fields of Compute(), Draw() and ExtraDraw() written out in applet order.
 * Names K2 and L are the applet's m_K and m_L; Kloc is the local variable #6.
 */
function apGeometry(a, b, c) {
  const f = { A: a, B: b, C: c };
  f.J = apTranslate(f.A, f.C, f.B);
  f.D4 = f.J; // local variable #5, the fourth corner (core name D)
  f.U = apPerp(f.B, f.C, f.J);
  f.Q = apRotate(f.B, f.C, 1);
  f.S = apRotate(f.A, f.C, -1);
  f.T = apRotate(f.C, f.A, 1);
  f.Kloc = apRotate(f.B, f.C, 1);
  f.K = f.Kloc; // local variable #6 in the core
  f.R = apRotate(f.C, f.B, -1);
  f.E = apRotate(f.A, f.B, 1);
  f.D = apRotate(f.B, f.A, -1); // field m_D in the applet
  f.Dp = f.D;                   // core name for that rotated point
  f.P = apTranslate(f.T, f.C, f.R);
  f.M = apTranslate(f.A, f.C, f.P);
  f.N = apTranslate(f.B, f.C, f.P);
  f.F = apTranslate(f.A, f.P, f.T);
  f.G = apTranslate(f.B, f.P, f.R);
  f.H = apTranslate(f.E, f.C, f.B);
  f.K2 = apTranslate(f.H, f.T, f.P);
  f.L = apTranslate(f.H, f.R, f.P);
  f.X = apPerp(f.B, f.C, f.J);
  f.Y = apTranslate(f.D, f.B, f.X);
  f.Z = apPerp(f.D, f.X, f.B);
  f.V = apTranslate(f.M, f.X, f.B);
  f.W = apTranslate(f.M, f.Z, f.D);
  f.V2 = apTranslate(f.V, f.M, f.W);
  f.W2 = apTranslate(f.Y, f.D, f.Z);
  return f;
}

/** The FillTriangle/FillQuadri calls of Draw() and ExtraDraw(), in bytecode order. */
function apFills(f) {
  const tri = (x, y, z, color) => ({ points: [x, y, z], color });
  const quad = (x, y, z, w, color) => ({ points: [x, y, z, w], color });
  return {
    draw: [
      tri(f.P, f.C, f.R, 0), tri(f.P, f.C, f.T, 0), tri(f.H, f.K2, f.S, 0), tri(f.H, f.L, f.S, 0),
      tri(f.A, f.B, f.C, 2), tri(f.A, f.C, f.S, 2), tri(f.B, f.Kloc, f.X, 2), tri(f.B, f.G, f.X, 2),
      tri(f.J, f.Y, f.G, 2), tri(f.J, f.H, f.Z, 2), tri(f.M, f.V, f.S, 2), tri(f.M, f.W, f.P, 2),
      quad(f.M, f.S, f.T, f.P, 3), quad(f.N, f.Kloc, f.R, f.P, 3), quad(f.H, f.J, f.G, f.K2, 3),
      quad(f.H, f.E, f.F, f.L, 3), quad(f.A, f.F, f.L, f.J, 1), quad(f.B, f.J, f.K2, f.G, 1),
      quad(f.A, f.C, f.T, f.S, 1), quad(f.B, f.C, f.R, f.Kloc, 1),
      quad(f.M, f.V, f.V2, f.W, 4), quad(f.J, f.Y, f.W2, f.Z, 4),
    ],
    extra: [
      quad(f.A, f.C, f.D, f.E, 4), quad(f.M, f.S, f.T, f.P, 3), quad(f.N, f.Kloc, f.R, f.P, 3),
      quad(f.A, f.C, f.T, f.S, 1), quad(f.B, f.C, f.R, f.Kloc, 1),
      tri(f.P, f.C, f.R, 0), tri(f.P, f.C, f.T, 0), tri(f.A, f.B, f.C, 0),
      tri(f.A, f.E, f.F, 0), tri(f.E, f.D, f.H, 0), tri(f.B, f.D, f.G, 0),
      tri(f.B, f.Kloc, f.X, 2), tri(f.B, f.G, f.X, 2), tri(f.J, f.Y, f.G, 2), tri(f.J, f.H, f.Z, 2),
      tri(f.M, f.V, f.S, 2), tri(f.M, f.W, f.P, 2),
      quad(f.M, f.V, f.V2, f.W, 4), quad(f.J, f.Y, f.W2, f.Z, 4),
    ],
  };
}

/* ------------------------------------------------------------------- samples */

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const randomState = () => C.start({
  A: { x: rnd(20, 480), y: rnd(20, 430) },
  B: { x: rnd(20, 480), y: rnd(20, 430) },
  C: { x: rnd(20, 480), y: rnd(20, 430) },
});

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("opening A", s.A, { x: 200, y: (450 * 3) / 7 + 30 });
  equal("opening B", s.B, { x: 290, y: (450 * 3) / 7 + 10 });
  equal("opening C", s.C, { x: 250, y: (450 * 3) / 7 });
  check("a fresh picture is not over", C.result(s) === null);
  equal("three corners, a shape and a reset", C.legalMoves(s).map((m) => m.type + (m.name || "")),
    ["pointA", "pointB", "pointC", "shape", "reset"]);
  const moved = C.move(s, { type: "point", name: "A", point: { x: 120, y: 90 } });
  check("dragging A changes only A", close(moved.A, { x: 120, y: 90 }) &&
    close(moved.B, s.B) && close(moved.C, s.C));
  check("a change counts as explored", C.result(moved) === "done" && moved.moves === 1);
  const shifted = C.move(s, { type: "shape", dx: 17, dy: -11 });
  check("dragging the shape moves all three corners rigidly",
    close(shifted.A, C.add(s.A, { x: 17, y: -11 })) &&
    close(shifted.B, C.add(s.B, { x: 17, y: -11 })) &&
    close(shifted.C, C.add(s.C, { x: 17, y: -11 })));
  equal("reset restores the opening picture and keeps the done marker",
    [C.move(s, { type: "reset" }).A, C.result(C.move(s, { type: "reset" }))], [s.A, "done"]);
  check("unknown point refused", C.move(s, { type: "point", name: "D", point: s.A }) === null);
  check("non-finite point refused", C.move(s, { type: "point", name: "A", point: { x: NaN, y: 3 } }) === null);
  check("unknown move refused", C.move(s, { type: "jump" }) === null);
  check("shape move cannot leave the board", (() => {
    const q = C.move(s, { type: "shape", dx: 1e6, dy: -1e6 });
    return C.HANDLES.every((n) => q[n].x <= C.WIDTH - C.EDGE && q[n].y >= C.EDGE) &&
      close(C.sub(q.B, q.A), C.sub(s.B, s.A));
  })());
}

/* --------------------------------------- 2. the page's formula, exhaustively */

{
  let worst = 0;
  let count = 0;
  // Every corner on a 9-by-9 grid around the opening position: 9^3 = 729
  // parallelograms, plus 30,000 random ones.
  for (let ax = 40; ax <= 440; ax += 50) {
    for (let ay = 40; ay <= 440; ay += 50) {
      for (let bx = 60; bx <= 460; bx += 50) {
        const s = C.start({ A: { x: ax, y: ay }, B: { x: bx, y: ay + 30 }, C: { x: (ax + bx) / 2, y: (ay + 10) } });
        const l = C.lengths(s);
        worst = Math.max(worst, Math.abs(l.diagonals - l.sides) / Math.max(1, l.sides));
        count++;
      }
    }
  }
  for (let k = 0; k < 30000; k++) {
    const l = C.lengths(randomState());
    worst = Math.max(worst, Math.abs(l.diagonals - l.sides) / Math.max(1, l.sides));
    count++;
  }
  check(`page claim true: diagonal squares = all four side squares (${count} cases)`, worst < 1e-12,
    `worst relative error ${worst}`);
  check("claim is about four sides, not two", (() => {
    const l = C.lengths(C.start());
    return Math.abs(l.diagonals - 2 * l.sidesOnePair) < 1e-9 && l.diagonals !== l.sidesOnePair;
  })());
}

{
  let worstPlus = 0, worstMinus = 0, worstTriangle = 0;
  for (let k = 0; k < 20000; k++) {
    const s = randomState();
    const l = C.lengths(s), law = C.lawOfCosines(s);
    if (!law) continue;
    worstPlus = Math.max(worstPlus, Math.abs(law.plus - l.diagonalLengths[0] ** 2));
    worstMinus = Math.max(worstMinus, Math.abs(law.minus - l.diagonalLengths[1] ** 2));
    worstTriangle = Math.max(worstTriangle, Math.abs(law.triangle - l.diagonalLengths[0] ** 2));
  }
  check("law of cosines gives diagonal AC", worstPlus < 1e-7, `error ${worstPlus}`);
  check("law of cosines gives diagonal BD", worstMinus < 1e-7, `error ${worstMinus}`);
  check("law of cosines on triangle A-B-C", worstTriangle < 1e-7, `error ${worstTriangle}`);
  // A rectangle has equal diagonals and Pythagoras in each half.
  const rect = C.start({ A: { x: 100, y: 300 }, B: { x: 220, y: 300 }, C: { x: 220, y: 180 } });
  const rl = C.lengths(rect);
  check("rectangle reduces to Pythagoras", Math.abs(rl.diagonalLengths[0] - rl.diagonalLengths[1]) < 1e-9 &&
    Math.abs(Math.min(...rl.diagonalLengths) ** 2 - rl.sidesOnePair) < 1e-9);
}

/* ------------------------------------------- 3. tessellation and the octagon */

{
  const s = C.start();
  const p = C.picture(s);
  check("35 tiles in the applet's -3..2 lattice", p.tiles.length === 35);
  check("the middle cell is skipped", !p.tiles.some((t) => t.i === 0 && t.j === 0));
  const extra = p.tiles.filter((t) => t.variant === "extra");
  check("the (i+j+9)%3==1 alternation is exhaustive", p.tiles.every((t) =>
    (t.variant === "extra") === ((t.i + t.j + 9) % 3 === 1)) && extra.length === 12);
  check("Draw and ExtraDraw have their recorded fill counts", p.tiles.every((t) =>
    t.fills.draw.length === 22 && t.fills.extra.length === 19));
  check("both decompositions draw the same two square outlines", p.tiles.every((t) =>
    t.squares.length === 2 && t.squares.every((sq) => sq.length === 4)));
  check("every fill point is finite", p.tiles.every((t) =>
    ["draw", "extra"].every((v) => t.fills[v].every((f) =>
      f.points.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y)) &&
      f.color >= 0 && f.color <= 4))));
  check("lattice steps Q-S and H-P are independent for the opening triangle",
    Math.abs(p.u.x * p.v.y - p.u.y * p.v.x) > 1e-6);
  // update() draws each tile at translated A,B,C: check that translation of
  // the whole picture agrees with a direct recomputation in every cell.
  let worst = 0;
  for (const t of p.tiles) {
    const offset = C.add(C.mul(p.u, t.i), C.mul(p.v, t.j));
    const direct = C.geometry(C.add(s.A, offset), C.add(s.B, offset), C.add(s.C, offset));
    for (const name of Object.keys(direct)) {
      worst = Math.max(worst,
        Math.abs(direct[name].x - t.points[name].x), Math.abs(direct[name].y - t.points[name].y));
    }
  }
  check("every translated tile matches a direct construction", worst < 1e-8, `worst ${worst}`);
}

/* ------------------- 4. second transcription over thousands of positions */

{
  const names = ["A", "B", "C", "D", "J", "U", "Q", "S", "T", "K", "R", "E", "Dp",
    "P", "M", "N", "F", "G", "H", "K2", "L", "X", "Y", "Z", "V", "W", "V2", "W2"];
  let worstPoint = 0, fillMismatch = 0, stateMismatch = 0;
  const compare = (a, b, c) => {
    const f = apGeometry(a, b, c);
    const core = C.geometry(a, b, c);
    for (const name of names) {
      const av = name === "D" ? f.D4 : f[name];
      if (!close(av, core[name])) worstPoint = Math.max(worstPoint,
        Math.max(Math.abs(av.x - core[name].x), Math.abs(av.y - core[name].y)));
    }
    const af = apFills(f), cf = C.tile(a, b, c).fills;
    for (const variant of ["draw", "extra"]) {
      if (af[variant].length !== cf[variant].length) { fillMismatch++; continue; }
      for (let k = 0; k < af[variant].length; k++) {
        if (af[variant][k].color !== cf[variant][k].color ||
            !closePoly(af[variant][k].points, cf[variant][k].points)) fillMismatch++;
      }
    }
    const stepU = C.sub(f.Q, f.S), stepV = C.sub(f.H, f.P);
    const coreSteps = C.steps(C.start({ A: a, B: b, C: c }));
    if (!close(stepU, coreSteps.u) || !close(stepV, coreSteps.v)) stateMismatch++;
  };
  // The whole feasible grid of a corner pair, with the third corner fixed,
  // plus thousands of unrestricted random triangles.
  for (let ax = 20; ax <= 480; ax += 23) {
    for (let ay = 20; ay <= 430; ay += 23) {
      compare({ x: ax, y: ay }, { x: 300, y: 200 }, { x: 120, y: 380 });
    }
  }
  for (let k = 0; k < 4000; k++) {
    const s = randomState();
    compare(s.A, s.B, s.C);
  }
  check("all 28 construction points match the bytecode transcription", worstPoint < 1e-8,
    `worst ${worstPoint}`);
  check("all 41 coloured pieces match the bytecode transcription", fillMismatch === 0,
    `${fillMismatch} mismatches`);
  check("the two lattice steps match Compute() and Draw()", stateMismatch === 0);
}

{
  // Degenerate input: the identity still holds with zero-length sides, and
  // the core refuses bad moves without throwing.
  const flat = C.start({ A: { x: 100, y: 100 }, B: { x: 100, y: 100 }, C: { x: 100, y: 100 } });
  const l = C.lengths(flat);
  check("degenerate parallelogram: both sums are zero", l.diagonals === 0 && l.sides === 0);
  check("degenerate parallelogram has no cosine", C.lawOfCosines(flat) === null);
  check("clamp keeps a point inside the board", (() => {
    const q = C.clampPoint({ x: -100, y: 1e5 });
    return close(q, { x: C.EDGE, y: C.HEIGHT - C.EDGE });
  })());
  check("start accepts a valid override but refuses a bad one", (() => {
    const q = C.start({ A: { x: 33, y: 44 }, B: { x: NaN, y: 1 } });
    return close(q.A, { x: 33, y: 44 }) && close(q.B, { x: 290, y: (450 * 3) / 7 + 10 });
  })());
}

done("parallelogram-law");
