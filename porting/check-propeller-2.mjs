#!/usr/bin/env node
"use strict";

/*
 * Logic test for propeller-2/propeller-2-core.js.
 *
 *   node porting/check-propeller-2.mjs
 *
 * What is checked:
 *  1. the applet's opening picture (Propeller2Canvas.init) and the six
 *     draggable points, plus the port's reset/new-shape controls;
 *  2. a second transcription of UpdatePoint, written with complex
 *     multiplication instead of a signed angle and a rotation, compared
 *     with the core over a lattice sweep and random triangles, with every
 *     P point moved freely;
 *  3. the bytecode's own angle and rotation, transcribed literally;
 *  4. each claim on the cut-the-knot page: four similar triangles of the
 *     same orientation, and a midpoint triangle similar to them;
 *  5. the page's complex-number proof: its X, Y, Z formulas and the three
 *     side identities that follow from them;
 *  6. the applet's structure: P_i reflects the centroid in A_i, M_i halves
 *     P_(i+1) and L_i;
 *  7. edges: the port's board clamp, collinear and coincident points,
 *     malformed positions, and positions never sharing objects.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("propeller-2/propeller-2-core.js", "Propeller2Core");

/* ------------------------------------------------------------- small tools */

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (p, q, tol = 1e-9) => dist(p, q) <= tol;
const cross = (u, v) => u.x * v.y - u.y * v.x;
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);

/* ----------------------- a second transcription, from the bytecode alone */

/* Complex division (c-a)/(b-a): the direct similarity taking b-a to c-a. */
const cdiv = (a, b) => {
  const d = b.x * b.x + b.y * b.y;
  return { x: (a.x * b.x + a.y * b.y) / d, y: (a.y * b.x - a.x * b.y) / d };
};
/* Complex product, used for the similarity's action on P_i - A_i. */
const cmul = (a, b) => ({
  x: a.x * b.x - a.y * b.y,
  y: a.x * b.y + a.y * b.x,
});

/** UpdatePoint, re-derived without angles: A + ((C-A)/(B-A)) * (P-A). */
function refUpdate(P, A, B, Cc) {
  return add(A, cmul(cdiv(sub(Cc, A), sub(B, A)), sub(P, A)));
}

/** Propeller2Canvas.init, with the six random draws supplied as data. */
function refStart(width, height, r) {
  const centre = { x: width / 2, y: height / 2 };
  const spread = Math.min(width, height) / 5;
  const A = [0, 1, 2].map((i) => {
    const angle = 2 * Math.PI * i / 3 + Math.PI * r[2 * i] / 6;
    const radius = spread / 2 + r[2 * i + 1] * spread / 2;
    return { x: centre.x + radius * Math.sin(angle), y: centre.y - radius * Math.cos(angle) };
  });
  const P = A.map((a, i) => ({
    x: a.x + (2 * a.x - A[(i + 1) % 3].x - A[(i + 2) % 3].x) / 3,
    y: a.y + (2 * a.y - A[(i + 1) % 3].y - A[(i + 2) % 3].y) / 3,
  }));
  return { A, P };
}

/** GeoSDoub.FindOrientation, literally the bytecode's expression. */
function refOrientation(o, p, q) {
  const expr = q.x * (o.y - p.y) + q.y * (p.x - o.x) + (o.x * p.y - p.x * o.y);
  return expr > 0 ? 1 : -1;
}

/** GeoSDoub.ComputeSignedAngle, literally: no clamping, no zero guard. */
function refSignedAngle(o, p, q) {
  const a = (o.x - p.x) ** 2 + (o.y - p.y) ** 2;
  const b = (o.x - q.x) ** 2 + (o.y - q.y) ** 2;
  const c = (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const cos = (a + b - c) / (2 * Math.sqrt(a) * Math.sqrt(b));
  return (refOrientation(o, p, q) === 1 ? 1 : -1) * Math.acos(cos);
}

/** GeoSDoub.Rotate(o, p, angle, dir), literally the bytecode's matrix. */
function refRotate(o, p, angle, dir) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return {
    x: o.x + c * (p.x - o.x) - dir * s * (p.y - o.y),
    y: o.y + dir * s * (p.x - o.x) + c * (p.y - o.y),
  };
}

/** Direct similarity: (q-p)/(b-a) == (r-p)/(c-a), with a scale tolerance. */
function directlySimilar(p, q, r, a, b, c) {
  const u = cdiv(sub(q, p), sub(b, a));
  const v = cdiv(sub(r, p), sub(c, a));
  const scale = Math.max(1, Math.hypot(u.x, u.y), Math.hypot(v.x, v.y));
  return Math.hypot(u.x - v.x, u.y - v.y) <= 1e-9 * scale;
}

/* -------------------------------------------------------------- samples */

const next = rng(20261212);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const samples = [];

/* A lattice sweep: three A points on a coarse grid, each P moved by a
   lattice of offsets around the applet's own position. */
const grid = [{ x: 90, y: 80 }, { x: 320, y: 70 }, { x: 150, y: 320 }, { x: 400, y: 280 }];
for (const a of grid) for (const b of grid) for (const c of grid) {
  if (dist(a, b) < 45 || dist(b, c) < 45 || dist(c, a) < 45) continue;
  if (Math.abs(cross(sub(b, a), sub(c, a))) < 800) continue;      // keep a real triangle
  const A = [a, b, c];
  for (const dx of [-70, 0, 70]) for (const dy of [-70, 0, 70]) {
    const P = A.map((p, i) => add(refStart(500, 400, [0, 0, 0, 0, 0, 0]).P[i], { x: dx, y: dy }));
    samples.push({ A, P });
  }
}

/* Random triangles and freely moved P points. */
for (let i = 0; i < 600; i++) {
  const A = [
    { x: rnd(40, 460), y: rnd(40, 360) },
    { x: rnd(40, 460), y: rnd(40, 360) },
    { x: rnd(40, 460), y: rnd(40, 360) },
  ];
  if (Math.abs(cross(sub(A[1], A[0]), sub(A[2], A[0]))) < 300) continue;
  const P = [0, 1, 2].map(() => ({ x: rnd(-100, 600), y: rnd(-100, 500) }));
  samples.push({ A, P });
}

/* ------------------------------------------------- 1. the opening picture */

{
  const r = [0.05, 0.4, 0.55, 0.9, 0.7, 0.2];
  const s = C.start({ width: 500, height: 400, randoms: r });
  const want = refStart(500, 400, r);
  check("init puts A0,A1,A2 on the jittered circle of radius min(w,h)/5",
    s.A.every((p, i) => near(p, want.A[i], 1e-12)));
  check("init puts P_i at the centroid reflected in A_i",
    s.P.every((p, i) => near(p, want.P[i], 1e-12) &&
      near(mid(C.centroid(s.A), p), s.A[i], 1e-12)));
  check("the six draggable points follow the applet",
    C.HANDLES.join(",") === "A0,A1,A2,P0,P1,P2" && C.EDGE === 2 &&
    C.WIDTH === 500 && C.HEIGHT === 400);
  check("the page's moves are the six drags plus reset and new shape",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")).join(",") ===
      "point:A0,point:A1,point:A2,point:P0,point:P1,point:P2,reset,random");
  check("a fresh picture is not finished yet", C.result(s) === null && s.moves === 0);
}

/* ------------------------------------ 2. UpdatePoint against the complex form */

{
  let worstL = 0, worstM = 0, checked = 0;
  for (const { A, P } of samples) {
    const g = C.compute({ A, P, width: 500, height: 400 });
    if (!g) throw new Error("a sample became degenerate");
    for (let i = 0; i < 3; i++) {
      const ref = refUpdate(P[i], A[i], A[(i + 1) % 3], A[(i + 2) % 3]);
      worstL = Math.max(worstL, dist(g.L[i], ref));
      worstM = Math.max(worstM, dist(g.M[i], mid(P[(i + 1) % 3], ref)));
      checked++;
    }
  }
  check(`all ${checked} L_i match the complex transcription in ${samples.length} positions`,
    worstL < 1e-9, "worst " + worstL);
  check("all M_i are the midpoints of P_(i+1) and L_i",
    worstM < 1e-9, "worst " + worstM);
}

/* ------------------------------- 3. the bytecode's angle and rotation */

{
  let worstAngle = 0, worstRotate = 0, count = 0;
  for (let i = 0; i < 4000; i++) {
    const o = { x: rnd(-100, 100), y: rnd(-100, 100) };
    const p = { x: rnd(-100, 100), y: rnd(-100, 100) };
    const q = { x: rnd(-100, 100), y: rnd(-100, 100) };
    if (dist(o, p) < 1e-6 || dist(o, q) < 1e-6) continue;
    worstAngle = Math.max(worstAngle, Math.abs(C.signedAngle(o, p, q) - refSignedAngle(o, p, q)));
    const angle = rnd(-Math.PI, Math.PI);
    for (const dir of [-1, 1]) {
      worstRotate = Math.max(worstRotate, dist(C.rotate(o, p, angle, dir), refRotate(o, p, angle, dir)));
    }
    count++;
  }
  check(`the signed angle is the bytecode's acos formula in ${count} triples`,
    worstAngle < 1e-12, "worst " + worstAngle);
  check("rotate is the bytecode's matrix in both directions",
    worstRotate < 1e-12, "worst " + worstRotate);
  check("FindOrientation is +1 for a clockwise turn on screen",
    C.orientation({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }) === 1 &&
    C.orientation({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 1, y: 0 }) === -1 &&
    C.orientation({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }) === -1);
}

/* --------------------------------- 4. the page's theorem, numerically */

{
  let attached = 0, orientation = 0, midpointTriangle = 0;
  const total = samples.length;
  for (const { A, P } of samples) {
    const g = C.compute({ A, P });
    const base = sign(cross(sub(A[1], A[0]), sub(A[2], A[0])));
    let bladesOK = true, orientOK = true;
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      if (!directlySimilar(A[i], P[i], g.L[i], A[i], A[j], A[k])) bladesOK = false;
      if (sign(cross(sub(P[i], A[i]), sub(g.L[i], A[i]))) !== base) orientOK = false;
    }
    if (bladesOK) attached++;
    if (orientOK) orientation++;
    /* The page's midpoint triangle is similar with a cyclic matching:
       M0 matches A2, M1 matches A0, M2 matches A1. */
    if (directlySimilar(g.M[0], g.M[1], g.M[2], A[2], A[0], A[1])) midpointTriangle++;
  }
  check(`the three attached triangles are similar to ABC in all ${total} positions`,
    attached === total, `${attached}/${total}`);
  check("all four triangles have the same orientation",
    orientation === total, `${orientation}/${total}`);
  check("the midpoint triangle is similar to ABC (M0,M1,M2 match A2,A0,A1)",
    midpointTriangle === total, `${midpointTriangle}/${total}`);
}

/* The page's premise: the theorem generalises the three-equilateral case. */
{
  const R = 140, cx = 250, cy = 220;
  const A = [0, 1, 2].map((i) => ({
    x: cx + R * Math.cos(2 * Math.PI * i / 3),
    y: cy + R * Math.sin(2 * Math.PI * i / 3),
  }));
  const sides = (t) => [dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0])];
  const equilateral = (t) => {
    const s = sides(t);
    return Math.max(...s) - Math.min(...s) < 1e-9;
  };
  let good = 0;
  const rounds = 200;
  for (let i = 0; i < rounds; i++) {
    const P = [0, 1, 2].map(() => ({ x: rnd(-100, 600), y: rnd(-100, 500) }));
    const g = C.compute({ A, P });
    if (equilateral(g.original) && g.blades.every(equilateral) && equilateral(g.M)) good++;
  }
  check(`with an equilateral ABC all four triangles and the midpoint triangle stay equilateral (${rounds} positions)`,
    good === rounds, `${good}/${rounds}`);
}

/* ----------------------------- 5. the page's complex-number proof */

{
  const scale = (p) => Math.max(1, Math.hypot(p.x, p.y));
  let worst = 0;
  for (let i = 0; i < 500; i++) {
    const a = { x: rnd(-5, 5), y: rnd(-5, 5) };
    const b = { x: rnd(-5, 5), y: rnd(-5, 5) };
    const c = { x: rnd(-5, 5), y: rnd(-5, 5) };
    const d = { x: rnd(-5, 5), y: rnd(-5, 5) };
    const k = { x: rnd(-2, 2), y: rnd(-2, 2) };
    const half = (p) => mul(p, 0.5);
    const X = half(add(cmul(k, a), add(sub(a, c), cmul(k, d))));
    const Y = half(sub(sub(a, cmul(sub({ x: 1, y: 0 }, k), c)), cmul(k, b)));
    const Z = half(add(add(sub(a, c), d), add(sub(a, cmul(sub({ x: 1, y: 0 }, k), c)), cmul(sub({ x: 1, y: 0 }, k), b))));
    const sum = sub(add(a, b), sub(c, d));
    const tol = (p, q) => dist(p, q) / Math.max(scale(p), scale(q), scale(sum));
    worst = Math.max(worst,
      tol(sub(Z, Y), half(sum)),
      tol(sub(X, Y), half(cmul(k, sum))),
      tol(sub(Z, X), half(cmul(sub({ x: 1, y: 0 }, k), sum))));
  }
  check("the page's YZ, YX, XZ side identities hold for random complex data",
    worst < 1e-12, "worst " + worst);
}

/* --------------------------- 6. the port's moves and the applet's structure */

{
  const s = C.start({ randoms: [0.15, 0.55, 0.62, 0.75, 0.3, 0.45] });
  const moved = C.move(s, { type: "point", name: "A0", point: { x: 300, y: 120 } });
  check("dragging A0 moves only A0 and finishes the picture",
    moved && near(moved.A[0], { x: 300, y: 120 }) &&
    [1, 2].every((i) => near(moved.A[i], s.A[i])) &&
    moved.P.every((p, i) => near(p, s.P[i])) &&
    C.result(moved) === "done" && moved.moves === 1);
  check("the old position is untouched (no shared objects)",
    near(s.A[0], { x: s.A[0].x, y: s.A[0].y }) && moved.A[0] !== s.A[0] &&
    moved.randoms !== s.randoms);
  const clamped = C.move(s, { type: "point", name: "P1", point: { x: -50, y: 999 } });
  check("a drag outside the board is clamped to the two-pixel box",
    clamped && near(clamped.P[1], { x: C.EDGE, y: 400 - C.EDGE }) &&
    near(clamped.A[0], s.A[0]));
  const reset = C.move(moved, { type: "reset" });
  check("reset restores the opening picture of the same shape",
    reset && reset.randoms.join() === s.randoms.join() &&
    reset.A.every((p, i) => near(p, s.A[i])) && reset.moves === 0);
  const fresh = C.move(s, { type: "random", randoms: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5] });
  const want = refStart(500, 400, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]);
  check("new shape rebuilds all six points from fresh random draws",
    fresh && fresh.A.every((p, i) => near(p, want.A[i], 1e-12)) &&
    fresh.P.every((p, i) => near(p, want.P[i], 1e-12)));
  check("unknown handles, points and move types are refused",
    C.move(s, { type: "point", name: "A3", point: s.A[0] }) === null &&
    C.move(s, { type: "point", name: "A0", point: { x: NaN, y: 1 } }) === null &&
    C.move(s, { type: "point", name: "A0" }) === null &&
    C.move(s, { type: "jump" }) === null &&
    C.move(null, { type: "reset" }) === null);

  const onTop = C.move(s, { type: "point", name: "A1", point: s.A[0] });
  check("a drag that puts two A points on one spot is refused", onTop === null);

  let ok = 0, cells = 0;
  for (let x = -6; x <= 506; x += 2) for (let y = -6; y <= 406; y += 2) {
    const q = C.clampPoint({ x, y }, 500, 400);
    cells++;
    if (q.x === Math.max(2, Math.min(498, x)) &&
        q.y === Math.max(2, Math.min(398, y)) &&
        near(C.clampPoint(q, 500, 400), q, 1e-12)) ok++;
  }
  check(`clampPoint matches the two-pixel box on all ${cells} grid points`, ok === cells);
}

/* ------------------------------------------------------------- 7. edges */

{
  const collinear = { A: [{ x: 50, y: 200 }, { x: 200, y: 200 }, { x: 350, y: 200 }], P: [{ x: 120, y: 80 }, { x: 260, y: 300 }, { x: 400, y: 120 }] };
  const g = C.compute(collinear);
  check("a collinear ABC still gives a finite picture",
    g && g.L.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)) &&
    g.M.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  check("coincident A points and malformed positions give no geometry",
    C.compute({ A: [{ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 9, y: 9 }], P: collinear.P }) === null &&
    C.compute(null) === null && C.compute({ A: [], P: [] }) === null &&
    C.compute({ A: collinear.A, P: [{ x: NaN, y: 1 }, { x: 2, y: 3 }, { x: 4, y: 5 }] }) === null);
  check("UpdatePoint refuses a zero-length A side instead of dividing by zero",
    C.updatePoint({ x: 3, y: 4 }, { x: 1, y: 1 }, { x: 1, y: 1 }, { x: 5, y: 5 }) === null);
  check("the signed angle guards a zero-length ray",
    C.signedAngle({ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 5, y: 5 }) === 0);
  const s = C.start({ randoms: [0, 0, 0, 0, 0, 0] });
  const moved = C.move(s, { type: "point", name: "P2", point: { x: 250, y: 200 } });
  check("a legal drag always leaves a drawable geometry",
    moved !== null && C.compute(moved) !== null &&
    C.compute(moved).blades.flat().every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
}

done("propeller-2");
