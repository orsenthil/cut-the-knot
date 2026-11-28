#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-hex-lattice/pyth-hex-lattice-core.js.
 *
 *   node porting/check-pyth-hex-lattice.mjs
 *
 * What is checked:
 *  1. the applet's constants, modes, triangle dragging (Select / UpdateRef /
 *     GetA / GetB) and the port's new Reset button;
 *  2. a second, literal transcription of the bytecode's CreateStraightImage,
 *     MoveableHexLattice.Draw and the two hexagon polygons, compared with the
 *     core for every a,b in 1..40 and for 1,000 random pairs;
 *  3. all of Proof #38's claims: equal hexagon areas, the lattice cell area,
 *     the two dissections, the parahexagon claim and an edge-to-edge tiling
 *     with the same lattice vectors, sampled on the whole fundamental cell.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-hex-lattice/pyth-hex-lattice-core.js", "PythHexLatticeCore");
const W = C.WIDTH, H = C.HEIGHT;
const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const samePoints = (P, Q, tol = 1e-9) =>
  P.length === Q.length && P.every((p, i) => near(p.x, Q[i].x, tol) && near(p.y, Q[i].y, tol));

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the applet opens with legs 50 and 90", [s.a, s.b], [50, 90]);
  equal("the opening mode is Triangle", s.mode, "triangle");
  check("the opening triangle has an axis-parallel right angle at its middle corner",
    s.triangle[0].y === s.triangle[1].y && s.triangle[1].x === s.triangle[2].x);
  check("the opening triangle is centred on the canvas",
    s.triangle[0].x === 175 && s.triangle[2].y === 125 && s.triangle[1].y === 215);
  check("nothing has been explored at the start", C.result(s) === null);
  equal("the applet's four checkboxes are the four modes", C.MODES,
    ["triangle", "demo", "stationary", "moving"]);
  equal("the modes have the applet's codes", C.MODE_CODES,
    { triangle: 0, demo: 1, stationary: 2, moving: 3 });
  equal("legal moves are the four modes, three corners, the overlay and Reset",
    C.legalMoves(s).length, 9);
}

/* ------------------------- 2. the triangle's own methods, instruction by instruction */

function appletTriangle(a, b) {
  // RightHexTriangle(PythHexLatticeCanvas, a, b)
  return [
    { x: ((W - a) / 2) | 0, y: ((H + b) / 2) | 0 },
    { x: ((W + a) / 2) | 0, y: ((H + b) / 2) | 0 },
    { x: ((W + a) / 2) | 0, y: ((H - b) / 2) | 0 },
  ];
}
function appletUpdateRef(T, index, dx, dy) {
  const P = T.map((p) => ({ ...p }));
  if (index === 0) {
    P[0].x += dx; P[0].y += dy; P[1].y += dy;
  } else if (index === 1) {
    for (const p of P) { p.x += dx; p.y += dy; }
  } else {
    P[2].x += dx; P[2].y += dy; P[1].x += dx;
  }
  return P;
}
function appletGetLegs(T) {
  const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  return { a: Math.round(d(T[0], T[1])), b: Math.round(d(T[2], T[1])) };
}
function appletSelect(T, x, y) {
  const d = (p) => Math.hypot(p.x - x, p.y - y);
  let best = d(T[0]), index = 0;
  for (let i = 1; i < 3; i++) if (d(T[i]) < best) { best = d(T[i]); index = i; }
  return index;
}

{
  let worstTri = 0, badSelect = 0, badUpdate = 0, badLegs = 0, badDrag = 0;
  for (let k = 0; k < 1200; k++) {
    const a = 1 + Math.floor(next() * 160), b = 1 + Math.floor(next() * 160);
    const T = appletTriangle(a, b);
    worstTri = Math.max(worstTri, ...T.map((p, i) =>
      Math.abs(p.x - C.triangleFromLegs(a, b)[i].x) + Math.abs(p.y - C.triangleFromLegs(a, b)[i].y)));
    for (let i = 0; i < 3; i++) {
      const target = { x: T[i].x, y: T[i].y };
      if (appletSelect(T, target.x, target.y) !== C.selectVertex(T, target.x, target.y)) badSelect++;
    }
    const index = Math.floor(next() * 3);
    const dx = Math.floor(rnd(-30, 31)), dy = Math.floor(rnd(-30, 31));
    if (!samePoints(appletUpdateRef(T, index, dx, dy), C.updateTriangle(T, index, dx, dy))) badUpdate++;
    const legs = appletGetLegs(T), coreLegs = C.legsFromTriangle(T);
    if (legs.a !== coreLegs.a || legs.b !== coreLegs.b) badLegs++;
    const target = { x: Math.round(rnd(0, W)), y: Math.round(rnd(0, H)) };
    const expected = appletUpdateRef(T, index,
      Math.round(target.x - T[index].x), Math.round(target.y - T[index].y));
    const expectedLegs = appletGetLegs(expected);
    if (expectedLegs.a < 1 || expectedLegs.b < 1) continue;  // the port refuses a zero leg
    const moved = C.dragVertex(T, index, target);
    if (!moved || !samePoints(moved, expected)) badDrag++;
  }
  check("the triangle constructor matches the bytecode on 1200 random leg pairs", worstTri === 0);
  check("Select picks the nearest vertex for all three corners", badSelect === 0, `${badSelect} misses`);
  check("UpdateRef shifts exactly the same corners as the applet", badUpdate === 0, `${badUpdate} misses`);
  check("GetA and GetB round the same pixel distances", badLegs === 0, `${badLegs} misses`);
  check("a dragged vertex applies the applet's integer delta", badDrag === 0, `${badDrag} misses`);

  equal("a tie in Select goes to the lower vertex",
    C.selectVertex([{ x: 0, y: 0 }, { x: 2, y: 0 }, { x: -2, y: 0 }], 1, 0), 0);
  check("a non-finite target is refused", C.dragVertex(C.start().triangle, 0, { x: NaN, y: 0 }) === null);
  check("an unknown vertex is refused", C.dragVertex(C.start().triangle, 7, { x: 10, y: 10 }) === null);
  check("an unknown move is refused", C.move(C.start(), { type: "teleport" }) === null);
  check("an illegal mode is refused", C.move(C.start(), { type: "mode", value: "chess" }) === null);
}

/* --------------------- 3. a second transcription of the two tessellations */

function appletDiv(n, d) { return Math.trunc(n / d); }  // Java int division
function appletStraightHex(x, y, a, b) {
  return [
    [x, y], [x - a, y], [x - a - b, y - a],
    [x - a - b, y - a - b], [x - b, y - a - b], [x, y - b],
  ].map(([px, py]) => ({ x: px, y: py }));
}
function appletSkewedHex(x, y, a, b) {
  return [
    [x, y + a], [x - a, y + a], [x - a, y],
    [x - a - b, y], [x - a - b, y - b], [x, y - b],
  ].map(([px, py]) => ({ x: px, y: py }));
}
function appletN(a, b) {
  const s1 = a + appletDiv(b * b, a);
  const s2 = b + appletDiv(a * a, b);
  let n = Math.round(2 / (W / s1)) + 1;
  const n2 = Math.round(2 / (W / s2)) + 1;
  if (n < n2) n = n2;
  return n;
}
function appletLattice(a, b, kind, origin) {
  const N = appletN(a, b) * (kind === "skewed" ? 3 : 1);
  const o = origin || { x: 0, y: 0 };
  const cells = [];
  for (let i = -N; i < N; i++) {
    for (let j = -N; j < N; j++) {
      const x = o.x + i * (-a) + j * (a + b);
      const y = o.y + i * b + j * a;
      cells.push({
        i, j, x, y,
        even: ((i + j) % 2 + 2) % 2 === 0,
        hex: kind === "skewed" ? appletSkewedHex(x, y, a, b) : appletStraightHex(x, y, a, b),
      });
    }
  }
  return { N, cells };
}
function sameLattices(A, B) {
  if (A.N !== B.N || A.cells.length !== B.cells.length) return false;
  for (let i = 0; i < A.cells.length; i++) {
    const a = A.cells[i], b = B.cells[i];
    if (a.i !== b.i || a.j !== b.j || a.x !== b.x || a.y !== b.y ||
        a.even !== b.even || !samePoints(a.hex, b.hex)) return false;
  }
  return true;
}
function spanOnly(lat) {
  return [lat.N, lat.cells.length, lat.cells[0] && lat.cells[0].x,
    lat.cells[lat.cells.length - 1] && lat.cells[lat.cells.length - 1].y];
}

{
  let badSpan = 0;
  for (let a = 1; a <= 300; a++) {
    for (let b = 1; b <= 300; b++) {
      if (C.latticeSpan(a, b, W) !== appletN(a, b)) badSpan++;
    }
  }
  check("the lattice span matches the bytecode for all 90,000 leg pairs up to 300",
    badSpan === 0, `${badSpan} mismatches`);

  let badCells = 0;
  for (let a = 1; a <= 40; a++) {
    for (let b = 1; b <= 40; b++) {
      for (const kind of ["straight", "skewed"]) {
        if (!sameLattices(appletLattice(a, b, kind), C.lattice(a, b, kind))) badCells++;
      }
    }
  }
  check("both full tessellations match a literal bytecode transcription for all a,b in 1..40",
    badCells === 0, `${badCells} mismatches`);

  let badRandom = 0;
  for (let k = 0; k < 1000; k++) {
    const a = 1 + Math.floor(next() * 80), b = 1 + Math.floor(next() * 80);
    const origin = { x: Math.floor(rnd(-100, 100)), y: Math.floor(rnd(-100, 100)) };
    for (const kind of ["straight", "skewed"]) {
      if (!sameLattices(appletLattice(a, b, kind, origin), C.lattice(a, b, kind, origin))) badRandom++;
    }
  }
  check("1,000 random positions, including pans, match the transcription",
    badRandom === 0, `${badRandom} mismatches`);

  let badLarge = 0;
  for (let k = 0; k < 400; k++) {
    const a = 81 + Math.floor(next() * 400), b = 81 + Math.floor(next() * 400);
    for (const kind of ["straight", "skewed"]) {
      const x = spanOnly(C.lattice(a, b, kind)), y = spanOnly(appletLattice(a, b, kind));
      if (x.some((v, i) => v !== y[i])) badLarge++;
    }
  }
  check("large legs still produce the applet's span and cell endpoints", badLarge === 0);

  const c = C.claims(C.start());
  check("the skewed overlay is drawn with three times the straight span",
    C.lattice(50, 90, "skewed").N === 3 * C.lattice(50, 90, "straight").N);
  check("the parity alternates with the cell indices, as in the applet",
    C.lattice(50, 90, "straight").cells.every((cell) =>
      cell.even === (((cell.i + cell.j) % 2 + 2) % 2 === 0)));
  check("both lattices share the same two translation vectors",
    C.lattice(50, 90, "straight").basis.u.x === C.lattice(50, 90, "skewed").basis.u.x &&
    C.lattice(50, 90, "straight").basis.v.y === C.lattice(50, 90, "skewed").basis.v.y);
  check("the opening lattice still has the applet's 16 straight cells",
    C.lattice(c.a, c.b, "straight").cells.length === 16);
}

/* ------------------------------------------- 4. every claim, exhaustively */

{
  let areaBad = 0, cellBad = 0, proofBad = 0, cutBad = 0, paraBad = 0, sideBad = 0;
  for (let a = 1; a <= 100; a++) {
    for (let b = 1; b <= 100; b++) {
      const c = C.claims({ a, b });
      if (c.straight !== c.skewed) areaBad++;
      if (c.straight !== c.cell || c.skewed !== c.cell) cellBad++;
      if (c.straight - c.triangles !== a * a + b * b) proofBad++;
      if (Math.abs(c.straightDecomposition - c.straight) > 1e-9 ||
          Math.abs(c.skewedDecomposition - c.skewed) > 1e-9) cutBad++;
      if (!c.straightParahexagon || c.skewedParahexagon) paraBad++;
      const sides = c.straightSideLengths.map((s) => Math.round(s)).sort((x, y) => x - y);
      const want = [a, b, Math.round(Math.hypot(a, b))].sort((x, y) => x - y);
      if (sides.some((s, i) => s !== want[i])) sideBad++;
    }
  }
  check("Proof #38: the two hexagons have equal area for all a,b in 1..100",
    areaBad === 0, `${areaBad} failures`);
  check("each hexagon has the area of one lattice cell, a^2+ab+b^2",
    cellBad === 0, `${cellBad} failures`);
  check("removing two ab/2 triangles leaves a^2+b^2 in both hexagons",
    proofBad === 0, `${proofBad} failures`);
  check("the explicit dissections cover each hexagon exactly",
    cutBad === 0, `${cutBad} failures`);
  check("exactly one of the two tessellations is by parahexagons, as the page says",
    paraBad === 0, `${paraBad} failures`);
  check("the straight hexagon's sides are a, b and the rounded hypotenuse",
    sideBad === 0, `${sideBad} failures`);

  const c = C.claims(C.start());
  equal("the straight hexagon holds the c-square", c.straightSquare, 50 * 50 + 90 * 90);
  equal("the skewed hexagon holds the a-square and the b-square",
    c.skewedSquares.map(Math.round), [2500, 8100]);
  check("the two halves cut off each hexagon have area ab/2",
    C.polygonArea(C.decomposition("straight", 50, 90).triangles[0]) === 50 * 90 / 2 &&
    C.polygonArea(C.decomposition("skewed", 50, 90).triangles[1]) === 50 * 90 / 2);
}

/** Ray casting, good for the skewed hexagon's concave L shape. */
function inside(poly, p) {
  let insideResult = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) &&
        p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) insideResult = !insideResult;
  }
  return insideResult;
}

{
  const pairs = [[1, 1], [1, 2], [3, 4], [5, 7], [8, 13], [17, 5], [20, 30], [50, 90], [2, 9]];
  for (let k = 0; k < 20; k++) pairs.push([1 + Math.floor(next() * 60), 1 + Math.floor(next() * 60)]);
  let gaps = 0, overlaps = 0, samples = 0;
  for (const [a, b] of pairs) {
    for (const kind of ["straight", "skewed"]) {
      const u = { x: -a, y: b }, v = { x: a + b, y: a };
      const cells = [];
      for (let i = -5; i <= 5; i++) {
        for (let j = -5; j <= 5; j++) {
          const x = i * u.x + j * v.x, y = i * u.y + j * v.y;
          cells.push(kind === "straight" ? C.straightHex(x, y, a, b) : C.skewedHex(x, y, a, b));
        }
      }
      for (let s = 0; s < 9; s++) {
        for (let t = 0; t < 9; t++) {
          const alpha = (s + 0.317) / 9, beta = (t + 0.577) / 9;
          const p = { x: alpha * u.x + beta * v.x, y: alpha * u.y + beta * v.y };
          const count = cells.filter((poly) => inside(poly, p)).length;
          samples++;
          if (count === 0) gaps++;
          if (count > 1) overlaps++;
        }
      }
    }
  }
  check("both tessellations cover the whole lattice cell: no gaps",
    gaps === 0, `${gaps} uncovered samples of ${samples}`);
  check("both tessellations use the same lattice: no overlaps",
    overlaps === 0, `${overlaps} doubly covered samples of ${samples}`);
}

/* ---------------------------------------- 5. state transitions and records */

{
  const s = C.start();
  const toDemo = C.move(s, { type: "mode", value: "demo" });
  check("switching modes does not change the triangle or the legs",
    samePoints(toDemo.triangle, s.triangle) && toDemo.a === s.a && toDemo.b === s.b);
  check("a second view marks the illustration explored", C.result(toDemo) === "done");
  const back = C.move(toDemo, { type: "mode", value: "triangle" });
  check("the Triangle checkbox can be selected again", back.mode === "triangle");
  check("the same mode cannot be selected twice", C.move(back, { type: "mode", value: "triangle" }) === null);

  const pan = C.move(back, { type: "pan", point: { x: C.CENTER.x + 12.4, y: C.CENTER.y - 7.6 } });
  equal("a pan is stored as integer board-unit offsets", pan.offset, { x: 12, y: -8 });
  const more = C.move(pan, { type: "pan", point: { x: 10, y: 20 } });
  check("a second pan replaces the first offset", more.offset.x !== pan.offset.x);

  const dragged = C.move(back, { type: "vertex", index: 0,
    point: { x: back.triangle[0].x + 17.2, y: back.triangle[0].y + 3.6 } });
  equal("dragging the left corner changes a but not b", [dragged.a, dragged.b], [33, 94]);
  check("dragging the left corner moves the shared y of the right-angle corner",
    dragged.triangle[1].y === back.triangle[1].y + 4);
  const draggedB = C.move(back, { type: "vertex", index: 2,
    point: { x: back.triangle[2].x + 4, y: back.triangle[2].y + 21 } });
  equal("dragging the top corner changes b but not a", [draggedB.a, draggedB.b], [54, 69]);

  const reset = C.move(dragged, { type: "reset" });
  equal("Reset restores the applet's opening legs", [reset.a, reset.b], [50, 90]);
  check("Reset keeps the current mode", reset.mode === dragged.mode);
  check("Reset keeps the exploration record", C.result(reset) === "done");

  const revived = JSON.parse(JSON.stringify(more));
  check("a saved plain-data position can still be moved",
    !!C.move(revived, { type: "mode", value: "moving" }));
  check("a zero or negative leg produces no lattices rather than a Java exception",
    C.lattice(0, 90, "straight").cells.length === 0 &&
    C.lattice(50, -1, "skewed").cells.length === 0);
  check("the pan handle's position is spoken in board units, not screen pixels",
    C.CENTER.x === W / 2 && C.CENTER.y === H / 2);
}

done("pyth-hex-lattice");
