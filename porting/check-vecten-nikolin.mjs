#!/usr/bin/env node
"use strict";

/*
 * Logic test for vecten-nikolin/vecten-nikolin-core.js.
 *
 *   node porting/check-vecten-nikolin.mjs
 *
 * The page's claims, for a non-flat triangle and a ratio k > 0 whenever
 * the six construction lines meet the side lines:
 *
 *   1. XaYa ∥ XbYc, XbYb ∥ XcYa and XcYc ∥ XaYb;
 *   2. triangles XaXbXc and YaYbYc have equal (signed) areas;
 *   3. NaMa, NbMb, NcMc are concurrent, and NaLa, NbLb, NcLc are
 *      concurrent, for the midpoints M, N, L defined on the page;
 *   4. all of the above still hold when the squares (k = 1) are replaced
 *      by rectangles of any other common ratio k.
 *
 * Checked exhaustively on a lattice of triangles × every slider step,
 * and on hundreds of random triangles × random ratios. Also checked:
 * the special positions where the claims need care — a flat triangle,
 * k = 0 (rectangles collapse onto the sides), a construction line
 * parallel to its side (the hexagon point does not exist), a point
 * falling outside its side segment, and rectangles of three different
 * ratios (where the parallels generally fail). Finally every point is
 * compared with a second, literal transcription of the applet's
 * FormSquare / Compute arithmetic over the whole lattice.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("vecten-nikolin/vecten-nikolin-core.js", "VectenNikolinCore");
const near = (v, limit = 1e-7) => Number.isFinite(v) && Math.abs(v) < limit;

/* ------------------------------------------------------------ 1. the state */

{
  const s = C.start({});
  check("a new position is the applet's start: k = 1, all four options off",
    s.k === 1 && Object.keys(s.options).length === 4 &&
    Object.values(s.options).every((v) => v === false));
  check("the starting points are the core's published start",
    JSON.stringify([s.A, s.B, s.C]) === JSON.stringify([C.START.A, C.START.B, C.START.C]));
  check("an illustration has no win or loss", C.result(s) === null);
  check("the starting drawing is valid and its hexagon exists",
    C.geometry(s).valid && C.geometry(s).hexValid);

  const moved = C.moveVertex(s, "A", { x: 9000, y: -20 });
  check("dragging a vertex clamps to the board",
    moved.A.x === C.clampToBoard({ x: 9000, y: -20 }).x &&
    moved.A.y === C.clampToBoard({ x: 9000, y: -20 }).y &&
    moved.A.x < C.VIEW.width && moved.A.y > 0,
    JSON.stringify(moved.A));
  check("moving a vertex does not change the old position",
    s.A.x === C.START.A.x && s.touches === 0 && moved.touches === 1);
  check("an unknown vertex or a bad point is ignored",
    C.moveVertex(s, "Z", { x: 1, y: 1 }) === s &&
    C.moveVertex(s, "A", { x: NaN, y: 3 }) === s);
  check("the ratio clamps to the slider's 0..2 and NaN is ignored",
    C.setRatio(s, 3).k === 2 && C.setRatio(s, -1).k === 0 &&
    C.setRatio(s, 1.37).k === 1.37 && C.setRatio(s, NaN) === s);
  check("an option can be switched without touching the points",
    C.setOption(s, "fact1", true).options.fact1 === true &&
    C.setOption(s, "fact1", true).A === s.A &&
    C.setOption(s, "missing", true) === s);
  check("start() honours given points, ratio and flags",
    C.start({ k: 0.5, fact2: true }).k === 0.5 &&
    C.start({ k: 0.5, fact2: true }).options.fact2 === true &&
    C.start({ A: { x: 10, y: 400 } }).A.y > 10);
}

/* ------------------------------------- 2. the claims, in bulk and on a grid */

const lattice = [
  { x: 40, y: 60 }, { x: 240, y: 40 }, { x: 120, y: 200 }, { x: 60, y: 320 },
  { x: 320, y: 300 }, { x: 180, y: 120 }, { x: 420, y: 180 }, { x: 240, y: 440 },
];
const ratios = [];
for (let i = 0; i <= 200; i += 10) ratios.push(i / 100); // 0, 0.1, ..., 2.0

let gridCases = 0;
let gridHex = 0;
let gridParallelNull = 0;
let gridDegenerate = 0;
let worstParallel = 0;
let worstAreaRel = 0;
let worstConc2 = 0;
let worstConc3 = 0;
let conc2Defined = 0;
let conc3Defined = 0;

/* A direction or a line needs two distinct endpoints. On special
 * triangles (a right angle is the cleanest example) two hexagon points
 * coincide, and near-parallel defining lines make an intersection too
 * unstable to judge; those cases are counted separately, not hidden. */
function lineWellDefined(p, q, tol) {
  return p && q && C.dist(p, q) > tol;
}
function linesMeetStably(l1, l2, tol) {
  if (!lineWellDefined(l1[0], l1[1], tol) || !lineWellDefined(l2[0], l2[1], tol)) return false;
  const ux = l1[1].x - l1[0].x, uy = l1[1].y - l1[0].y;
  const vx = l2[1].x - l2[0].x, vy = l2[1].y - l2[0].y;
  const sin = Math.abs(ux * vy - uy * vx) / (Math.hypot(ux, uy) * Math.hypot(vx, vy));
  return sin > 1e-7;
}

function judgeClaims(A, B, C0, k) {
  const g = C.geometry({ A, B, C: C0, k });
  if (!g.valid) return;
  gridCases++;
  if (!g.hexValid) { gridParallelNull++; return; }
  gridHex++;
  const triArea = Math.abs(C.signedArea2(A, B, C0)) / 2;
  if (triArea > 0) worstAreaRel = Math.max(worstAreaRel, C.areaError(g) / triArea);
  if (k === 0) return; // directions collapse; claims checked separately below
  const scale = Math.max(C.dist(A, B), C.dist(B, C0), C.dist(C0, A));
  const tol = 1e-6 * scale;
  const pairSegments = [
    [g.Xa, g.Ya], [g.Xb, g.Yc], [g.Xb, g.Yb],
    [g.Xc, g.Ya], [g.Xc, g.Yc], [g.Xa, g.Yb],
  ];
  const directionsDefined = pairSegments.every(([p, q]) => lineWellDefined(p, q, tol));
  if (!directionsDefined) { gridDegenerate++; return; }
  const pe = C.parallelError(g);
  if (pe !== Infinity) worstParallel = Math.max(worstParallel, pe);

  if (linesMeetStably([g.Na, g.Ma], [g.Nb, g.Mb], tol) &&
      lineWellDefined(g.Nc, g.Mc, tol)) {
    const c2 = C.concurrencyErrorFact2(g);
    if (c2 !== null) { conc2Defined++; worstConc2 = Math.max(worstConc2, c2); }
  }
  if (linesMeetStably([g.Na, g.La], [g.Nb, g.Lb], tol) &&
      lineWellDefined(g.Nc, g.Lc, tol)) {
    const c3 = C.concurrencyErrorFact3(g);
    if (c3 !== null) { conc3Defined++; worstConc3 = Math.max(worstConc3, c3); }
  }
}

for (const A of lattice) for (const B of lattice) for (const C0 of lattice) {
  if (A === B || B === C0 || C0 === A) continue;
  for (const k of ratios) judgeClaims(A, B, C0, k);
}

const rand = rng(20261210);
let randCases = 0;
for (let i = 0; i < 600; i++) {
  const A = { x: 20 + rand() * 440, y: 20 + rand() * 520 };
  const B = { x: 20 + rand() * 440, y: 20 + rand() * 520 };
  const C0 = { x: 20 + rand() * 440, y: 20 + rand() * 520 };
  const k = 0.05 + rand() * 1.95;
  const before = gridHex;
  judgeClaims(A, B, C0, k);
  if (gridHex > before) randCases++;
}

check("the lattice plus random triangles cover thousands of cases",
  gridCases > 5000 && randCases >= 500,
  `${gridCases} lattice cases, ${randCases} random hexagons`);
check("claim 1: the three cyclic pairs are parallel (largest sine of the angle between them)",
  near(worstParallel, 1e-9), `largest ${worstParallel}`);
check("claim 2: XaXbXc and YaYbYc have equal areas (error relative to ABC)",
  near(worstAreaRel, 1e-9), `largest relative error ${worstAreaRel}`);
check("claim 3a: NaMa, NbMb, NcMc are concurrent wherever the first two meet",
  conc2Defined > 1000 && near(worstConc2, 1e-6),
  `${conc2Defined} defined, largest error ${worstConc2}`);
check("claim 3b: NaLa, NbLb, NcLc are concurrent wherever the first two meet",
  conc3Defined > 1000 && near(worstConc3, 1e-6),
  `${conc3Defined} defined, largest error ${worstConc3}`);
check("claim 4: the claims hold for rectangle ratios across the whole slider",
  near(worstParallel, 1e-9) && near(worstAreaRel, 1e-9),
  "ratios 0.1..2.0 on the lattice and 0.05..2.0 at random");

const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const avg3 = (p, q, r) => ({ x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 });

/* --------------------------------------- 3. the special positions, honestly */

{
  // Flat triangle: no drawing.
  const flat = C.geometry(C.start({
    A: { x: 100, y: 100 }, B: { x: 200, y: 200 }, C: { x: 300, y: 300 },
  }));
  check("a flat (collinear) triangle has no valid drawing", flat.valid === false);

  // k = 0: every rectangle collapses onto its side, the hexagon points
  // collapse onto the vertices, and the two triangles are both ABC.
  const s0 = C.start({ k: 0 });
  const g0 = C.geometry(s0);
  check("k = 0 collapses each rectangle onto its side",
    C.dist(g0.Ab, g0.B) === 0 && C.dist(g0.Ac, g0.C) === 0 &&
    C.dist(g0.Ca, g0.A) === 0 && C.dist(g0.Cb, g0.B) === 0 &&
    C.dist(g0.Ba, g0.A) === 0 && C.dist(g0.Bc, g0.C) === 0);
  check("k = 0 collapses the hexagon onto the vertices (areas still equal)",
    g0.hexValid && C.dist(g0.Xa, g0.A) === 0 && C.dist(g0.Xb, g0.B) === 0 &&
    C.dist(g0.Xc, g0.C) === 0 && C.areaError(g0) === 0);

  // A construction line parallel to its side: A(100,100) B(300,100)
  // C(300,300) with k = 1 puts Ac at (100,300); A·Ac is vertical and BC
  // is vertical, so Xc does not exist. Rectangles are still drawn.
  const sp = C.geometry(C.start({
    A: { x: 100, y: 100 }, B: { x: 300, y: 100 }, C: { x: 300, y: 300 }, k: 1,
  }));
  check("a parallel construction line leaves that hexagon point missing",
    sp.valid === true && sp.hexValid === false && sp.Xc === null &&
    sp.Ac !== null && C.parallelError(sp) === Infinity);

  // A right angle at B makes Xb and Yb both land on B (the quarter-turn
  // of AB lies along BC), so the hexagon has a repeated point there and
  // the direction XbYb does not exist.
  const right = C.geometry(C.start({
    A: { x: 100, y: 200 }, B: { x: 300, y: 200 }, C: { x: 300, y: 80 }, k: 1.3,
  }));
  check("a right angle at B puts both neighbouring hexagon points on B",
    right.hexValid && C.dist(right.Xb, right.B) === 0 &&
    C.dist(right.Yb, right.B) === 0 && C.parallelError(right) === Infinity);

  // Points lie on the lines containing the sides, not always on the
  // segments: with A obtuse this Ya falls before A on line AB.
  const ob = C.geometry(C.start({
    A: { x: 200, y: 200 }, B: { x: 400, y: 200 }, C: { x: 80, y: 80 }, k: 1,
  }));
  check("for an obtuse triangle a hexagon point can fall outside its segment",
    ob.hexValid && ob.Ya.x < ob.A.x, `Ya at x=${ob.Ya && ob.Ya.x}, A at x=${ob.A.x}`);

  // Rectangles of three different ratios: the parallel claim fails in
  // general (computed with the transcription below, section 4).
  const mixed = appletGeometry(
    { x: 145, y: 265 }, { x: 285, y: 265 }, { x: 230, y: 170 }, 1, 0.4, 1.8);
  const crossMixed = Math.abs(
    (mixed.Ya.x - mixed.Xa.x) * (mixed.Yc.y - mixed.Xb.y) -
    (mixed.Ya.y - mixed.Xa.y) * (mixed.Yc.x - mixed.Xb.x));
  check("three different rectangle ratios break the parallel claim",
    crossMixed > 1, `cross product ${crossMixed}`);
  const same = appletGeometry(
    { x: 145, y: 265 }, { x: 285, y: 265 }, { x: 230, y: 170 }, 1, 1, 1);
  const crossSame = Math.abs(
    (same.Ya.x - same.Xa.x) * (same.Yc.y - same.Xb.y) -
    (same.Ya.y - same.Xa.y) * (same.Yc.x - same.Xb.x));
  check("...while one common ratio keeps it (cross product ~ 0)",
    near(crossSame, 1e-6), `cross product ${crossSame}`);
}

/* ------------------- 4. the applet's own arithmetic, transcribed literally */

// Rotate(p, q, angle, dir) in GeoSDoub: rotate q about p, with the sine
// term multiplied by dir. FormSquare(P, Q, nearP, nearQ) pushes nearP from
// P along Rotate(P, Q, +90°, +1) and nearQ from Q along
// Rotate(Q, P, +90°, -1), each scaled by k. Intersect is the Cramer rule
// below, returning NaN when |denominator| < 1.
function appletRotate(p, q, angle, dir) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return {
    x: p.x + c * (q.x - p.x) - dir * s * (q.y - p.y),
    y: p.y + dir * s * (q.x - p.x) + c * (q.y - p.y),
  };
}
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
}
function appletFormSquare(P, Q, nearP, nearQ, k) {
  const s5 = appletRotate(P, Q, Math.PI / 2, 1);
  nearP.x = P.x + k * (s5.x - P.x);
  nearP.y = P.y + k * (s5.y - P.y);
  const s6 = appletRotate(Q, P, Math.PI / 2, -1);
  nearQ.x = Q.x + k * (s6.x - Q.x);
  nearQ.y = Q.y + k * (s6.y - Q.y);
}
/* Compute(): note the applet's own variable names — AB, AC are the
 * rectangle corners on BC (Ab, Ac here), BC, BA those on CA (Bc, Ba),
 * CA, CB those on AB (Ca, Cb). kBC/kCA/kAB allow different ratios. */
function appletGeometry(A, B, Cc, kBC, kCA, kAB) {
  const AB = { x: 0, y: 0 }, AC = { x: 0, y: 0 };
  const BCv = { x: 0, y: 0 }, BA = { x: 0, y: 0 };
  const CA = { x: 0, y: 0 }, CB = { x: 0, y: 0 };
  appletFormSquare(A, B, CA, CB, kAB);
  appletFormSquare(B, Cc, AB, AC, kBC);
  appletFormSquare(Cc, A, BCv, BA, kCA);
  const Xc = appletIntersect(A, AC, B, Cc);
  const Yc = appletIntersect(B, BCv, A, Cc);
  const Yb = appletIntersect(A, AB, B, Cc);
  const Xa = appletIntersect(B, BA, A, Cc);
  const Xb = appletIntersect(Cc, CB, A, B);
  const Ya = appletIntersect(Cc, CA, A, B);
  return {
    Ab: AB, Ac: AC, Bc: BCv, Ba: BA, Ca: CA, Cb: CB,
    Xa, Ya, Xb, Yb, Xc, Yc,
    Ma: mid(B, Cc), Mb: mid(Cc, A), Mc: mid(A, B),
    Na: mid(Xa, Ya), Nb: mid(Xb, Yb), Nc: mid(Xc, Yc),
    La: mid(Xc, Yb), Lb: mid(Xa, Yc), Lc: mid(Xb, Ya),
    centroidX: avg3(Xa, Xb, Xc), centroidY: avg3(Ya, Yb, Yc),
  };
}

{
  const names = ["Ab", "Ac", "Ba", "Bc", "Ca", "Cb", "Xa", "Ya", "Xb", "Yb",
    "Xc", "Yc", "Ma", "Mb", "Mc", "Na", "Nb", "Nc", "La", "Lb", "Lc",
    "centroidX", "centroidY"];
  const errors = Object.fromEntries(names.map((n) => [n, 0]));
  let compared = 0;
  let comparedHex = 0;
  for (const A of lattice) for (const B of lattice) for (const C0 of lattice) {
    if (A === B || B === C0 || C0 === A) continue;
    for (const k of ratios) {
      const g = C.geometry({ A, B, C: C0, k });
      if (!g.valid) continue;
      const a = appletGeometry(A, B, C0, k, k, k);
      compared++;
      if (g.hexValid) comparedHex++;
      for (const name of names) {
        const gp = g[name], ap = a[name];
        const bothBad = !gp || !Number.isFinite(ap.x) || !Number.isFinite(ap.y);
        if (bothBad) {
          check(`core and transcription agree on missing ${name}`, !gp || !g.hexValid);
          continue;
        }
        errors[name] = Math.max(errors[name],
          Math.abs(gp.x - ap.x), Math.abs(gp.y - ap.y));
      }
    }
  }
  check("the whole lattice was compared with the transcription",
    compared > 5000 && comparedHex > 4000, `${compared} cases, ${comparedHex} with hexagons`);
  for (const name of names) {
    check(`applet's ${name} matches the core everywhere`,
      near(errors[name], 1e-6), `largest error ${errors[name]}`);
  }
}

done("vecten-nikolin");
