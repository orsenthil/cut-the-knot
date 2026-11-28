#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-ag/pyth-ag-core.js.
 *
 *   node porting/check-pyth-ag.mjs
 *
 * What is checked:
 *  1. the applet's opening triangle, its Y/X-fixed vertex drags, its free
 *     triangle drag and its two switches (names, hint);
 *  2. every claim on the cut-the-knot page: the unique x, y, z with
 *     a = y+z, b = x+y, c = x+y+z; (1) reducing to (2) y² = 2xz; and the
 *     power-of-a-point identity (3) being equivalent to (2).  These are
 *     swept over an integer lattice and thousands of random right triangles,
 *     with both orientations and with every leg longer in turn;
 *  3. a second transcription of PythAGCanvas.Compute/Draw/ShowHint and of the
 *     CTKMoveableDoub Fix(1)/Fix(2) drags, compared with the core over the
 *     whole range of positions.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-ag/pyth-ag-core.js", "PythAGCore");
const W = 500, H = 450, EDGE = C.EDGE;
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearPoint = (p, q, tol = 1e-7) =>
  (p && q && Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (p && q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
    near(p.x, q.x, tol) && near(p.y, q.y, tol));
const nearState = (a, b, tol = 1e-7) =>
  C.HANDLES.every((n) => nearPoint(a[n], b[n], tol)) && a.names === b.names && a.hint === b.hint;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/* ------------------------------------------------ a second transcription */

/** PythAGCanvas.init(): W*3/8, H/10, with C at (B.x, A.y). */
function appletReset() {
  const padX = Math.floor(W * 3 / 8);
  const padY = Math.floor(H / 10);
  const A = { x: W - padX, y: H / 2 + padY };
  const B = { x: padX, y: H / 2 - padY };
  const Cpt = { x: B.x, y: A.y };
  return { A, B, C: Cpt, names: false, hint: false, moves: 0, explored: false };
}

/** GeoSDoub.FindOrientation, written out with the determinant instead. */
function orientation(a, b, c) {
  const det = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - a.y * b.x;
  return det > 0 ? 1 : -1;
}

/** GeoSDoub.Rotate, using complex numbers rather than the core's formula. */
function turn(p, q, radians, sense) {
  // An ordinary rotation matrix applied through the signed angle; the Java
  // method folds that sign into the sine term instead.
  const phi = radians * sense;
  const co = Math.cos(phi), si = Math.sin(phi);
  const dx = q.x - p.x, dy = q.y - p.y;
  return {
    x: p.x + co * dx - si * dy,
    y: p.y + si * dx + co * dy,
  };
}

/** The same rotation, in the applet's exact arithmetic. */
function rotateJava(p, q, radians, sense) {
  const co = Math.cos(radians), si = Math.sin(radians) * sense;
  return {
    x: p.x + co * (q.x - p.x) - si * (q.y - p.y),
    y: p.y + si * (q.x - p.x) + co * (q.y - p.y),
  };
}

/** PythAGCanvas.MeasureTo(from,to,len,extend) with Java's Math.sqrt. */
function measure(from, to, len, extend) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const k = (extend ? len + d : len) / d;
  return { x: from.x + dx * k, y: from.y + dy * k };
}

function append(a, b, c, len) {
  const t = measure(a, b, len);
  return { x: t.x + c.x - a.x, y: t.y + c.y - a.y };
}

/** PythAGCanvas.Compute + Draw + ShowHint, as one independent transcription. */
function appletPicture(s) {
  const { A, B, C } = s;
  const sense = -orientation(A, B, C);
  const n = Math.PI / 2;
  const Bc = rotateJava(C, A, n, sense);
  const Ba = rotateJava(A, C, n, -sense);
  const Ab = rotateJava(B, C, n, sense);
  const Ac = rotateJava(C, B, n, -sense);
  const Ca = rotateJava(A, B, n, sense);
  const Cb = rotateJava(B, A, n, -sense);
  const Bp = measure(A, B, Math.sqrt((A.x - C.x) ** 2 + (A.y - C.y) ** 2), false);
  const Ap = measure(B, A, Math.sqrt((B.x - C.x) ** 2 + (B.y - C.y) ** 2), false);
  const mx = Math.sqrt((A.x - Ap.x) ** 2 + (A.y - Ap.y) ** 2);
  const my = Math.sqrt((Ap.x - Bp.x) ** 2 + (Ap.y - Bp.y) ** 2);
  const mz = Math.sqrt((Bp.x - B.x) ** 2 + (Bp.y - B.y) ** 2);
  const Aq = measure(A, C, mx, false);
  const Bq = measure(B, C, mz, false);
  const circles = [
    [A, mx], [B, mz], [A, mx + my], [B, mz + my], [C, my],
  ];
  const strips = [
    [C, Bc, Bc, my], [C, Bc, A, my], [C, B, Ac, my], [C, Ac, B, my],
    [A, B, Ca, mx], [A, Ca, B, mx],
    [B, A, Cb, mz], [Cb, B, Ca, mz],
  ].map(([p, q, r, len]) => {
    const t = measure(p, q, len, false);
    return [t, { x: t.x + r.x - p.x, y: t.y + r.y - p.y }];
  });
  const t2 = measure(A, B, mz, true);
  const t3 = measure(A, B, mz + my, true);
  const u = measure(B, Cb, mx, false);
  const v = append(B, t3, u, mz);
  const w = append(B, t3, u, mz + my);
  return {
    A, B, C, Ab, Ac, Ba, Bc, Ca, Cb, Ap, Bp, Aq, Bq, mx, my, mz, circles, strips,
    hintLines: [[t3, w], [t2, v], [u, w]],
    extended: measure(A, B, my + mz, true),
    squares: [[A, B, Cb, Ca], [B, C, Ac, Ab], [C, A, Ba, Bc]],
  };
}

/** CTKMoveableDoub.UpdateLocation with m_Fixed 0 (free), 1 (X), 2 (Y). */
function updateFixed(p, dx, dy, fixed) {
  return {
    x: fixed === 1 ? p.x : p.x + dx,
    y: fixed === 2 ? p.y : p.y + dy,
  };
}

/** Mouse press/drag/release in PythAGCanvas, with the presentation clamp. */
function appletMove(s, m) {
  if (!m) return null;
  const clamped = (p) => p && ({ x: clamp(p.x, EDGE, W - EDGE), y: clamp(p.y, EDGE, H - EDGE) });
  if (m.type === "toggle") {
    return C.OPTION_NAMES.includes(m.option)
      ? { ...s, [m.option]: m.value === undefined ? !s[m.option] : !!m.value, moves: s.moves + 1, explored: true }
      : null;
  }
  if (m.type === "reset") return { ...appletReset(), names: s.names, hint: s.hint, moves: s.moves + 1, explored: true };
  if (m.type === "shape") {
    if (!Number.isFinite(m.dx) || !Number.isFinite(m.dy)) return null;
    return {
      ...s,
      A: clamped(updateFixed(s.A, m.dx, m.dy, 0)),
      B: clamped(updateFixed(s.B, m.dx, m.dy, 0)),
      C: clamped(updateFixed(s.C, m.dx, m.dy, 0)),
      moves: s.moves + 1, explored: true,
    };
  }
  if (m.type !== "point" || !C.HANDLES.includes(m.name)) return null;
  const q = clamped(m.point);
  if (!q) return null;
  const dx = q.x - s[m.name].x, dy = q.y - s[m.name].y;
  if (m.name === "A") {
    const A = updateFixed(s.A, dx, dy, 2);
    return { ...s, A, moves: s.moves + 1, explored: true };
  }
  if (m.name === "B") {
    const B = updateFixed(s.B, dx, dy, 1);
    return { ...s, B, moves: s.moves + 1, explored: true };
  }
  const Cpt = updateFixed(s.C, dx, dy, 0);
  return {
    ...s,
    C: Cpt,
    A: { x: s.A.x, y: Cpt.y },
    B: { x: Cpt.x, y: s.B.y },
    moves: s.moves + 1, explored: true,
  };
}

/* --------------------------------------------------------------- samples */

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/** An arbitrary right triangle, with the right angle at C, in either sense. */
function rightTriangle(bx, by, ax, cy) {
  return C.start({ A: { x: ax, y: cy }, B: { x: bx, y: by }, C: { x: bx, y: cy } });
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  const a = appletReset();
  check("applet's opening A, B and C from W*3/8 and H/10", nearState(s, a));
  equal("applet has exactly two switches", C.OPTION_NAMES, ["names", "hint"]);
  check("both switches start off, as the Java Checkboxes do", !s.names && !s.hint);
  check("the opening corner is a right angle at C", s.C.x === s.B.x && s.C.y === s.A.y);
  check("a fresh picture has no result yet", C.result(s) === null && s.moves === 0);
  equal("three handles, a shape drag, two switches and Reset",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : m.option ? ":" + m.option : "")),
    ["point:A", "point:B", "point:C", "shape", "toggle:names", "toggle:hint", "reset"]);
  check("unknown handles, switches and move types are refused",
    C.move(s, { type: "point", name: "D", point: s.A }) === null &&
    C.move(s, { type: "toggle", option: "colors" }) === null &&
    C.move(s, { type: "fly" }) === null && C.move(s, null) === null);
  const draggedA = C.move(s, { type: "point", name: "A", point: { x: 400, y: 10 } });
  check("A is Fix(Y_FIXED): its x changes, its y does not",
    draggedA && draggedA.A.x === 400 && draggedA.A.y === s.A.y && draggedA.C.y === s.C.y);
  const draggedB = C.move(s, { type: "point", name: "B", point: { x: 10, y: 120 } });
  check("B is Fix(X_FIXED): its y changes, its x does not",
    draggedB && draggedB.B.y === 120 && draggedB.B.x === s.B.x && draggedB.C.x === s.C.x);
  const draggedC = C.move(s, { type: "point", name: "C", point: { x: 210, y: 100 } });
  check("dragging C carries A's y and B's x with it",
    draggedC && draggedC.C.x === 210 && draggedC.C.y === 100 &&
    draggedC.A.y === 100 && draggedC.B.x === 210 && draggedC.A.x === s.A.x && draggedC.B.y === s.B.y);
  const shifted = C.move(s, { type: "shape", dx: -20, dy: 15 });
  check("dragging the triangle translates all three vertices",
    shifted && C.HANDLES.every((n) => nearPoint(shifted[n], {
      x: s[n].x - 20, y: s[n].y + 15,
    })));
  const hinted = C.move(s, { type: "toggle", option: "hint" });
  check("the hint switch is on and the picture counts as explored",
    hinted && hinted.hint && C.result(hinted) === "done" && hinted.moves === 1);
  const reset = C.move(hinted, { type: "reset" });
  check("Reset restores the opening picture and keeps the switches",
    reset && reset.hint && !reset.names && nearState(reset, { ...a, hint: true }));
  check("outside points are clamped to the board, as the port's canvas requires",
    C.move(s, { type: "point", name: "A", point: { x: 1e6, y: -1e6 } }).A.x === W - EDGE);
}

/* --------------------------------- 2. the page's claims, on a lattice sweep */

{
  let lattice = 0, worstSplit = 0, worstEquation = 0, worstPower = 0;
  let worstUnique = 0, worstPyth = 0;
  const legs = [8, 15, 20, 36, 48, 63, 80, 91, 120, 180];
  for (const a of legs) for (const b of legs) {
    if (a === b) continue;
    for (const sx of [1, -1]) for (const sy of [1, -1]) {
      const s = rightTriangle(200, 225 + sy * a / 2, 200 + sx * b, 225);
      const f = C.facts(s);
      if (!f) continue;
      lattice++;
      worstSplit = Math.max(worstSplit,
        Math.abs(f.a - f.y - f.z), Math.abs(f.b - f.x - f.y), Math.abs(f.c - f.x - f.y - f.z));
      worstEquation = Math.max(worstEquation, Math.abs(f.equation1), Math.abs(f.equation2));
      worstPower = Math.max(worstPower, Math.abs(f.equation3));
      worstPyth = Math.max(worstPyth, Math.abs(f.pythGap));
      // Cramer's rule on M = [[0,1,1],[1,1,0],[1,1,1]] with rhs (a,b,c).
      const det3 = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1])
        - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0])
        + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
      const system = [[0, 1, 1], [1, 1, 0], [1, 1, 1]];
      const rhs = [f.a, f.b, f.c];
      const replace = (col) => system.map((row, i) =>
        row.map((entry, j) => (j === col ? rhs[i] : entry)));
      const determinant = det3(system);
      const u = det3(replace(0)) / determinant;
      const v = det3(replace(1)) / determinant;
      const wv = det3(replace(2)) / determinant;
      worstUnique = Math.max(worstUnique, Math.abs(u - f.x), Math.abs(v - f.y), Math.abs(wv - f.z));
    }
  }
  check("a = y+z, b = x+y, c = x+y+z on the whole lattice sweep",
    lattice === legs.length * (legs.length - 1) * 4 && worstSplit < 1e-9,
    `${lattice} right triangles, worst split error ${worstSplit}`);
  check("claim (1) holds and reduces to y² = 2xz",
    worstEquation < 1e-8, `worst |equation1| and |y²-2xz| = ${worstEquation}`);
  check("claim (3), the power of A w.r.t. circle B(C), holds",
    worstPower < 1e-8, `worst residual ${worstPower}`);
  check("the page's construction is the unique solution of its three equations",
    worstUnique < 1e-9, `determinant ${C.facts(C.start()).uniquenessDeterminant}, worst ${worstUnique}`);
  check("the three out-facing squares have the expected sides and areas",
    Math.abs(worstPyth) < 1e-8, `worst |c²-a²-b²| ${worstPyth}`);

  // Algebraic equivalence, independent of any triangle: for arbitrary positive
  // x and z, (1) holds exactly when (2) holds, and (3) has the same condition.
  let algebraic = 0;
  for (let xi = 1; xi <= 24; xi++) for (let zi = 1; zi <= 24; zi++) {
    const x = xi / 3, z = zi / 5;
    const y = Math.sqrt(2 * x * z);
    const e1 = (y + z) ** 2 + (x + y) ** 2 - (x + y + z) ** 2;
    const e2 = y * y - 2 * x * z;
    const e3 = (x + y) ** 2 - x * (x + 2 * (y + z));
    if (near(e1, 0, 1e-12) && near(e2, 0, 1e-12) && near(e3, 0, 1e-12)) algebraic++;
    const off = y + 1;
    if (!near((off + z) ** 2 + (x + off) ** 2 - (x + off + z) ** 2, off * off - 2 * x * z, 1e-10) ||
        !near((x + off) ** 2 - x * (x + 2 * (off + z)), off * off - 2 * x * z, 1e-10)) algebraic = -1;
  }
  check("(1), (2) and (3) are equivalent for 576 independent (x,z) pairs",
    algebraic === 576, `matched ${algebraic}`);
}

/* -------------------------- 3. random right triangles, all four orientations */

{
  let samples = 0, worstSplit = 0, worstSquares = 0, worstCircles = 0, worstPyth = 0;
  for (let k = 0; k < 4000; k++) {
    const bx = rnd(60, 440), by = rnd(60, 390);
    const ax = bx + (k % 2 ? -1 : 1) * rnd(25, 230);
    const cy = by + (k % 4 < 2 ? 1 : -1) * rnd(25, 150);
    const s = rightTriangle(bx, by, ax, cy);
    const f = C.facts(s), g = C.compute(s);
    if (!f || !g.finiteGeometry) continue;
    samples++;
    worstSplit = Math.max(worstSplit,
      Math.abs(f.a - f.y - f.z), Math.abs(f.b - f.x - f.y), Math.abs(f.c - f.x - f.y - f.z),
      Math.abs(f.pythGap));
    worstPyth = Math.max(worstPyth, Math.abs(f.equation2), Math.abs(f.equation3));
    for (const key of ["hyp", "legA", "legB"]) {
      const want = key === "hyp" ? f.c : key === "legA" ? f.a : f.b;
      worstSquares = Math.max(worstSquares,
        Math.abs(f.squareAreas[key] - want * want) / want / want,
        ...f.squareSides[key].map((side) => Math.abs(side - want) / want));
    }
    worstCircles = Math.max(worstCircles,
      Math.abs(g.circles[0].r - f.x), Math.abs(g.circles[1].r - f.z),
      Math.abs(g.circles[2].r - f.b), Math.abs(g.circles[3].r - f.a),
      Math.abs(g.circles[4].r - f.y));
  }
  check("4,000 random right triangles satisfy the three splits and Pythagoras",
    samples === 4000 && worstSplit < 1e-9, `${samples} samples, worst ${worstSplit}`);
  check("(2) and the power identity stay true under every orientation",
    worstPyth < 1e-8, `worst residual ${worstPyth}`);
  check("the three drawn squares are true squares of areas c², a², b²",
    worstSquares < 1e-9, `worst relative error ${worstSquares}`);
  check("the hint's five circles have radii x, z, b, a, y",
    worstCircles < 1e-9, `worst error ${worstCircles}`);
}

/* --------------------- 4. core against a second bytecode transcription */

{
  const s0 = C.start(), a0 = appletReset();
  check("the second transcription's opening picture is the core's", nearState(s0, a0));

  /* A complex-number version of Rotate must agree with the Java formula
     before it is used to check the core's transcription. */
  let rotationAgrees = 0;
  for (let k = 0; k < 200; k++) {
    const p = { x: rnd(-200, 200), y: rnd(-200, 200) };
    const q = { x: rnd(-200, 200), y: rnd(-200, 200) };
    if (nearPoint(turn(p, q, Math.PI / 2, 1), rotateJava(p, q, Math.PI / 2, 1))) rotationAgrees++;
  }
  check("the two independent Rotate transcriptions agree", rotationAgrees === 200);

  let pictures = 0, moves = 0;
  for (let k = 0; k < 5000; k++) {
    const bx = rnd(40, 460), by = rnd(40, 410);
    const s = rightTriangle(bx, by,
      bx + (k % 2 ? -1 : 1) * rnd(20, 250),
      by + (k % 4 < 2 ? 1 : -1) * rnd(20, 180));
    const h = appletPicture(s), g = C.compute(s);
    const keys = ["Ap", "Bp", "Aq", "Bq", "Ab", "Ac", "Ba", "Bc", "Ca", "Cb"];
    const okPicture = keys.every((key) => nearPoint(g[key], h[key])) &&
      near(g.mx, h.mx) && near(g.my, h.my) && near(g.mz, h.mz) &&
      h.circles.every((c, i) => nearPoint(c[0], g.circles[i].center) && near(c[1], g.circles[i].r)) &&
      h.strips.every((seg, i) => seg.every((p, j) => nearPoint(p, g.strips[i][j]))) &&
      h.hintLines.every((seg, i) => seg.every((p, j) => nearPoint(p, g.hintLines[i][j]))) &&
      nearPoint(h.extended, g.hintExtended[0]) &&
      h.squares.every((sq, i) => sq.every((p, j) => nearPoint(p, g.squares[["hyp", "legA", "legB"][i]][j])));
    if (!okPicture) {
      check("Compute/Draw/ShowHint matches the bytecode transcription", false, `sample ${k}`);
      break;
    }
    pictures++;

    const name = C.HANDLES[k % 3];
    const target = { x: rnd(2, W - 2), y: rnd(2, H - 2) };
    const m = { type: "point", name, point: target };
    const got = C.move(s, m), want = appletMove(s, m);
    if (!got || !nearState(got, want)) {
      check("a vertex drag matches Fix(1)/Fix(2) and the C snap", false,
        `${name} -> ${JSON.stringify(target)} at sample ${k}`);
      break;
    }
    moves++;
  }
  check("5,000 computed pictures match a second transcription of Compute/Draw",
    pictures === 5000, `${pictures} pictures`);
  check("5,000 drags match the applet's mover and C constraint", moves === 5000);

  // The free triangle drag and the two switches, over the same transcription.
  let otherMoves = 0;
  for (let k = 0; k < 1200; k++) {
    const s = rightTriangle(rnd(40, 460), rnd(40, 410), rnd(40, 460), rnd(40, 410));
    const m = k % 3 === 0
      ? { type: "shape", dx: rnd(-80, 80), dy: rnd(-80, 80) }
      : { type: "toggle", option: C.OPTION_NAMES[k % 2] };
    const got = C.move(s, m), want = appletMove(s, m);
    if (got && nearState(got, want)) otherMoves++;
  }
  check("shape drags and both switches match the applet", otherMoves === 1200);
}

/* ------------------------------------------------------------- 5. edges */

{
  const s0 = C.start();
  check("a collapsed hypotenuse gives the applet's NaN measurement, not a crash",
    (() => {
      const s = C.start({ A: { x: 300, y: 200 }, B: { x: 300, y: 200 }, C: { x: 300, y: 200 } });
      const g = C.compute(s);
      return g && Number.isNaN(g.Bp.x) && !g.finiteGeometry && C.facts(s) === null;
    })());
  check("refused moves leave the picture untouched",
    C.move(s0, { type: "toggle" }) === null &&
    C.move(s0, { type: "shape", dx: NaN, dy: 0 }) === null &&
    C.move(s0, { type: "toggle", option: "hint", value: true }).hint === true);
  check("the position is plain data and survives a JSON round trip",
    JSON.stringify(C.start()) === JSON.stringify(C.start(JSON.parse(JSON.stringify(C.start())))));
  check("clampPoint keeps a handle on the board",
    nearPoint(C.clampPoint({ x: -100, y: 5000 }), { x: EDGE, y: H - EDGE }));
  check("an isosceles right triangle gives x = z and y² = 2xz",
    (() => {
      const f = C.facts(rightTriangle(160, 300, 300, 160));
      return f && near(f.x, f.z) && near(f.y, Math.SQRT2 * f.x, 1e-9) && near(f.equation2, 0, 1e-9);
    })());
}

done("pyth-ag");
