#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-361/pyth-361-core.js.
 *
 *   node porting/check-pyth-361.mjs
 *
 * Four things are checked:
 *  1. the applet's opening right triangle, the three constrained drags and
 *     the added Reset button;
 *  2. a second, independent transcription of DrawPythagoras, with explicit
 *     quarter turns and a cross-product intersection instead of GeoSDoub's
 *     trigonometry and line constants, compared over a 6^6 lattice of
 *     positions plus thousands of right triangles in every orientation;
 *  3. the picture's claims: the sixteen coloured triangles tile their three
 *     squares, and when the angle at B is right the blue+red half of the CA
 *     square has the area of the BC square while the green+yellow half has
 *     the area of the AB square (to machine precision) - Böttcher's proof of
 *     the Pythagorean theorem. Swept over every leg pair up to 24 in eight
 *     orientations at three board positions.
 *  4. the other half of the story: off the right angle those identities fail
 *     by a wide margin, so the picture proves the theorem exactly when the
 *     corner is square; and degenerate positions do not throw.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-361/pyth-361-core.js", "Pyth361Core");

const TOL = 1e-9;
const close = (u, v, tol = TOL) =>
  (Number.isNaN(u) && Number.isNaN(v)) ||
  (Number.isFinite(u) && Number.isFinite(v) && Math.abs(u - v) <= tol * Math.max(1, Math.abs(u), Math.abs(v)));
const near = (p, q, tol = TOL) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dot = (p, q) => p.x * q.x + p.y * q.y;
const len = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const area = (t) => Math.abs(cross(sub(t[1], t[0]), sub(t[2], t[0]))) / 2;

function stateFrom(A, B, C0) {
  return { A: { ...A }, B: { ...B }, C: { ...C0 }, moves: 0, explored: false, last: "" };
}
/** A right triangle with the right angle at B, in any orientation. */
function rightTriangle(B, legAB, legBC, angle) {
  const ux = Math.cos(angle), uy = Math.sin(angle);
  const vx = -uy, vy = ux;
  return stateFrom(
    { x: B.x + ux * legAB, y: B.y + uy * legAB },
    B,
    { x: B.x + vx * legBC, y: B.y + vy * legBC },
  );
}

/* ------------------- a second transcription of DrawPythagoras -------------- */

/** GeoSDoub.Rotate(p,q,PI/2,s): q turns about p by a quarter turn, s = +-1. */
function quarter(p, q, s) {
  const dx = q.x - p.x, dy = q.y - p.y;
  return s > 0 ? { x: p.x - dy, y: p.y + dx } : { x: p.x + dy, y: p.y - dx };
}
/** Intersection from the vector cross product rather than line constants. */
function meet(a, b, c, d) {
  const p = cross(a, b), q = cross(c, d);
  const u = sub(b, a), v = sub(d, c);
  const det = cross(u, v);
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (u.x * q - v.x * p) / det, y: (u.y * q - v.y * p) / det };
}
function along(p, q, r) {
  return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
}

/** The bytecode again, line by line, with the arguments in its own order. */
function transcribe(A, B, C0) {
  const o = cross(sub(B, A), sub(C0, A)) > 0 ? 1 : -1;
  const L3 = quarter(B, C0, -o);
  const L4 = quarter(C0, B, o);
  const L5 = quarter(C0, A, -o);
  const L6 = quarter(A, C0, o);
  const L7 = quarter(A, B, -o);
  const L8 = quarter(B, A, o);
  const L9 = along(B, A, C0);
  const L10 = meet(B, L9, C0, L3);
  const L11 = meet(B, L9, A, L8);
  const L13 = meet(C0, L3, L4, along(C0, B, L3));
  const L14 = meet(A, L8, L7, along(L7, B, L9));
  const L15 = { x: L5.x + B.x - C0.x, y: L5.y + B.y - C0.y };
  const L16 = { x: A.x + C0.x - B.x, y: A.y + C0.y - B.y };
  const L17 = meet(A, C0, L16, along(L16, C0, L3));
  const L18 = meet(L6, L5, L15, along(L15, C0, L3));
  const cut = along(L16, L7, L4);
  const L19 = meet(L16, cut, L6, A);
  const L20 = meet(L16, cut, L5, C0);
  return { L3, L4, L5, L6, L7, L8, L9, L10, L11, L13, L14, L15, L16, L17, L18, L19, L20 };
}
const POINT_NAMES = ["L3", "L4", "L5", "L6", "L7", "L8", "L9", "L10", "L11",
  "L13", "L14", "L15", "L16", "L17", "L18", "L19", "L20"];

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("the opening corners are the applet's init()", [s.A, s.B, s.C],
    [{ x: 225, y: 235 }, { x: 275, y: 235 }, { x: 275, y: 145 }]);
  check("a new picture is not over", C.result(s) === null);
  check("nothing has moved yet", s.moves === 0 && s.explored === false);
  const f = C.facts(s);
  check("the opening triangle has a right angle at B", f.right && Math.abs(f.rightDot) < 1e-12,
    `dot=${f.rightDot}`);
  check("the opening legs are 90 and 50", close(f.a, 90) && close(f.c, 50));
  check("the opening hypotenuse is sqrt(10600)", close(f.b, Math.sqrt(10600)));

  const aMove = C.move(s, { type: "point", name: "A", point: { x: 100, y: 7 } });
  equal("A keeps its row", aMove.A, { x: 100, y: 235 });
  const cMove = C.move(s, { type: "point", name: "C", point: { x: 9, y: 60 } });
  equal("C keeps its column", cMove.C, { x: 275, y: 60 });
  const bMove = C.move(s, { type: "point", name: "B", point: { x: 321, y: 199 } });
  equal("B is free", bMove.B, { x: 321, y: 199 });
  check("a move marks the picture explored", bMove.moves === 1 && bMove.explored === true);
  check("exploring ends the demo", C.result(bMove) === "done");
  check("the old position is untouched", s.B.x === 275 && s.moves === 0);
  check("an unknown point is refused", C.move(s, { type: "point", name: "D", point: { x: 1, y: 1 } }) === null);
  check("a missing point is refused", C.move(s, { type: "point", name: "A", point: { x: NaN, y: 1 } }) === null);
  check("an unknown move is refused", C.move(s, { type: "spin" }) === null);
  const reset = C.move(bMove, { type: "reset" });
  equal("Reset restores the opening corners", [reset.A, reset.B, reset.C], [s.A, s.B, s.C]);
  check("Reset is a move too", reset.moves === 2 && C.result(reset) === "done");
  equal("the legal moves are the three points and Reset",
    C.legalMoves(s).map((m) => m.name || m.type), ["A", "B", "C", "reset"]);

  equal("a handle is clamped to the board", C.clampPoint({ x: -40, y: 900 }),
    { x: C.EDGE, y: C.HEIGHT - C.EDGE });
  check("a clamp refuses a non-finite point", C.clampPoint({ x: Infinity, y: 0 }) === null);
}

/* ----------------------------- 2. the same points as the second transcription */

{
  const grid = [40, 120, 200, 280, 360, 440];
  let compared = 0, mismatched = 0, firstBad = "";
  for (const ax of grid) for (const ay of grid) {
    for (const bx of grid) for (const by of grid) {
      for (const cx of grid) for (const cy of grid) {
        const A = { x: ax, y: ay }, B = { x: bx, y: by }, C0 = { x: cx, y: cy };
        const g = C.compute(stateFrom(A, B, C0));
        if (!g) continue;
        const t = transcribe(A, B, C0);
        for (const name of POINT_NAMES) {
          compared++;
          if (!near(g[name], t[name])) {
            mismatched++;
            if (!firstBad) firstBad = `${name} at ${JSON.stringify([A, B, C0])}: ${JSON.stringify(g[name])} vs ${JSON.stringify(t[name])}`;
          }
        }
      }
    }
  }
  check("the second transcription agrees on the 6^6 lattice", mismatched === 0,
    `${mismatched} of ${compared} point comparisons differ, first: ${firstBad}`);

  let rightCompared = 0, rightMismatched = 0;
  for (let p = 1; p <= 18; p++) for (let q = 1; q <= 18; q++) {
    for (let k = 0; k < 6; k++) {
      const angle = (k * Math.PI) / 3 + 0.13;
      const s = rightTriangle({ x: 250, y: 190 }, p, q, angle);
      const g = C.compute(s);
      const t = transcribe(s.A, s.B, s.C);
      for (const name of POINT_NAMES) {
        rightCompared++;
        if (!near(g[name], t[name], 1e-7)) rightMismatched++;
      }
    }
  }
  check("the second transcription agrees on right triangles in every orientation",
    rightMismatched === 0, `${rightMismatched} of ${rightCompared} differ`);
}

/* ----------------------------------- 3. the claims: tiling and Böttcher's proof */

{
  let cases = 0;
  let maxTotal = 0, maxLegs = 0, maxPairAB = 0, maxPairBC = 0, maxGreen = 0;
  let badRight = 0, badMatch = 0, badPythagoras = 0;
  for (let p = 1; p <= 24; p++) for (let q = 1; q <= 24; q++) {
    for (const B of [{ x: 120, y: 260 }, { x: 250, y: 190 }, { x: 380, y: 120 }]) {
      for (let k = 0; k < 8; k++) {
        const angle = (k * Math.PI) / 4 + 0.07;
        const s = rightTriangle(B, p, q, angle);
        const f = C.facts(s);
        cases++;
        if (!f.right) badRight++;
        if (!f.match) badMatch++;
        maxTotal = Math.max(maxTotal, Math.abs(f.bigTotal - f.b * f.b) / (f.b * f.b));
        maxLegs = Math.max(maxLegs, Math.abs(f.smallTotal - (f.a * f.a + f.c * f.c)) / f.smallTotal);
        maxPairBC = Math.max(maxPairBC, f.blueRedGap / (f.a * f.a));
        maxPairAB = Math.max(maxPairAB, f.greenYellowGap / (f.c * f.c));
        maxGreen = Math.max(maxGreen, f.greenGap / (f.c * f.c));
        if (Math.abs(f.b * f.b - (f.a * f.a + f.c * f.c)) > 1e-9 * f.b * f.b) badPythagoras++;
      }
    }
  }
  check("the sweep ran over every leg pair up to 24", cases === 24 * 24 * 3 * 8, `${cases}`);
  check("every swept triangle has a right angle at B", badRight === 0);
  check("the eight CA triangles tile the CA square", maxTotal < 1e-9, `worst relative error ${maxTotal}`);
  check("the eight leg triangles tile the two leg squares", maxLegs < 1e-9, `worst relative error ${maxLegs}`);
  check("with a right angle, blue+red in the CA square is the BC square",
    maxPairBC < 1e-9, `worst relative error ${maxPairBC}`);
  check("with a right angle, green+yellow in the CA square is the AB square",
    maxPairAB < 1e-9, `worst relative error ${maxPairAB}`);
  check("green alone matches between the squares too", maxGreen < 1e-9, `worst ${maxGreen}`);
  check("so every right triangle satisfies CA^2 = BC^2 + AB^2", badPythagoras === 0);
  check("Böttcher's matching is recognised as exact", badMatch === 0);
}

/* --------------------------------- 4. off the right angle the identities fail */

{
  let cases = 0, stillRight = 0, stillMatching = 0;
  let minRelBC = Infinity, minRelAB = Infinity;
  const rnd = rng(361);
  for (let i = 0; i < 500; i++) {
    const B = { x: 100 + rnd() * 300, y: 80 + rnd() * 220 };
    const p = 20 + rnd() * 120, q = 20 + rnd() * 120;
    const skew = 0.2 + rnd() * 1.2;
    const A = { x: B.x - p, y: B.y };
    const C0 = { x: B.x + q * Math.sin(skew), y: B.y - q * Math.cos(skew) };
    const f = C.facts(stateFrom(A, B, C0));
    cases++;
    if (f.right) stillRight++;
    if (f.match) stillMatching++;
    minRelBC = Math.min(minRelBC, f.blueRedGap / (f.a * f.a));
    minRelAB = Math.min(minRelAB, f.greenYellowGap / (f.c * f.c));
  }
  check("the skewed triangles are not right-angled", stillRight === 0, `${stillRight} of ${cases}`);
  check("the pieces stop matching off the right angle", stillMatching === 0);
  check("the BC pair identity fails by a wide margin", minRelBC > 1e-3, `smallest ${minRelBC}`);
  check("the AB pair identity fails by a wide margin", minRelAB > 1e-3, `smallest ${minRelAB}`);

  // Degenerate positions: collinear points must not throw.
  let threw = false;
  let degenerate = null;
  try {
    degenerate = C.compute(stateFrom({ x: 100, y: 100 }, { x: 200, y: 150 }, { x: 300, y: 200 }));
  } catch (err) {
    threw = true;
  }
  check("collinear corners do not throw", !threw);
  check("compute always reports whether it went degenerate",
    !!degenerate && typeof degenerate.nan === "boolean");
  check("facts exists exactly when nothing went degenerate",
    (C.facts(stateFrom({ x: 100, y: 100 }, { x: 200, y: 150 }, { x: 300, y: 200 })) === null) === degenerate.nan);
}

/* ----------------------------------------------- 5. the squares are squares */

{
  let worst = 0;
  for (let p = 1; p <= 20; p++) for (let q = 1; q <= 20; q++) for (let k = 0; k < 4; k++) {
    const s = rightTriangle({ x: 250, y: 190 }, p, q, (k * Math.PI) / 2 + 0.21);
    const g = C.compute(s);
    for (const name of ["BC", "AB", "CA"]) {
      const [u, v, w, z] = g.squares[name];
      const sides = [len(u, v), len(v, w), len(w, z), len(z, u)];
      const expected = name === "BC" ? q : name === "AB" ? p : Math.hypot(p, q);
      for (const side of sides) worst = Math.max(worst, Math.abs(side - expected));
      const corners = [
        Math.abs(dot(sub(v, u), sub(z, u))),
        Math.abs(dot(sub(u, v), sub(w, v))),
      ];
      for (const corner of corners) worst = Math.max(worst, corner / (expected * expected));
    }
  }
  check("each erected square has four equal sides and square corners", worst < 1e-12,
    `worst ${worst}`);
  const g = C.compute(C.start({}));
  equal("the four corners of the BC square are its four corners",
    g.squares.BC.map((p) => [Math.round(p.x), Math.round(p.y)]),
    [[275, 235], [275, 145], [365, 145], [365, 235]]);
}

done("pyth-361");
