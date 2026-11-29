"use strict";

/*
 * Logic test for PythLoomis27GCore.
 *
 * 1. A second, independent transcription of ComputeC and Compute (straight
 *    from the javap listing of PythLoomis27GCanvas and GeoSDoub) is compared
 *    with the core on a lattice sweep and thousands of random positions.
 * 2. Each claim on the cut-the-knot page is tested: the right-triangle
 *    dissection, the "all lines parallel or perpendicular" remark, and the
 *    comparison with proof #72's line count taken from its own bytecode.
 *    Where the page's implication is too strong, the test records what the
 *    construction actually does instead.
 * 3. The moves, the two checkboxes and the degenerate positions are checked.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-loomis-27g/pyth-loomis-27g-core.js", "PythLoomis27GCore");
const PI = Math.PI;
const HALF = PI / 2;

/* ------------------------------------------------- second transcription */

// GeoSDoub.Rotate, written from its bytecode with different variable names.
function turn(origin, end, radians, sign) {
  const c = Math.cos(radians);
  const s = Math.sin(radians) * sign;
  const vx = end.x - origin.x, vy = end.y - origin.y;
  return { x: origin.x + c * vx - s * vy, y: origin.y + s * vx + c * vy };
}

// GeoSDoub.Intersect: line coefficients are x1*y2-y1*x2 in the applet.
function meet(p, q, r, s) {
  const A1 = p.y - q.y, B1 = q.x - p.x, K1 = p.x * q.y - p.y * q.x;
  const A2 = r.y - s.y, B2 = s.x - r.x, K2 = r.x * s.y - r.y * s.x;
  const D = A1 * B2 - A2 * B1;
  if (Math.abs(D) < 1) return { x: NaN, y: NaN };
  return { x: (B1 * K2 - B2 * K1) / D, y: (K1 * A2 - K2 * A1) / D };
}

function along(p, q, r) {
  return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
}

function winding(p, q, r) {
  const v = r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - p.y * q.x;
  return v > 0 ? 1 : -1;
}

function len2(p, q) {
  return (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
}

function length(p, q) {
  return Math.sqrt(len2(p, q));
}

function angleAt(vertex, p, q) {
  const v = (len2(vertex, p) + len2(vertex, q) - len2(p, q)) /
    (2 * length(vertex, p) * length(vertex, q));
  return Math.acos(v);
}

function bisectorAt(vertex, p, q) {
  const tip = turn(vertex, p, angleAt(vertex, p, q) / 2, winding(vertex, p, q));
  return meet(vertex, tip, p, q);
}

function drop(p, a, b) {
  if (len2(a, p) < 0.1) return { x: p.x, y: p.y };
  const vx = b.x - a.x, vy = b.y - a.y;
  const t = (vx * (p.x - a.x) + vy * (p.y - a.y)) / (vx * vx + vy * vy);
  return { x: a.x + vx * t, y: a.y + vy * t };
}

// The applet's own ComputeC, transcribed separately from the class file.
function appletC(A, B, angle) {
  return meet(A, turn(A, B, -angle, -1), B, turn(B, A, HALF - angle, 1));
}

// The right-triangle correction used by this port, transcribed separately.
function rightC(A, B, angle) {
  return meet(A, turn(A, B, angle, -1), B, turn(B, A, HALF - angle, 1));
}

// PythLoomis27GCanvas.Compute, line for line, with the same local shortcuts.
function drawnFigure(A, B, Cc) {
  if (length(A, Cc) < 1 || length(B, Cc) < 1) return null;
  const g = { A, B, C: Cc };
  g.Cq = turn(B, Cc, HALF, 1);
  g.Aq = turn(Cc, B, HALF, -1);
  g.Bq = turn(Cc, A, HALF, 1);
  g.Cp = turn(A, Cc, HALF, -1);
  g.Ap = turn(B, A, HALF, -1);
  g.Bp = turn(A, B, HALF, 1);
  g.L = bisectorAt(Cc, A, B);

  const cb = along(g.L, Cc, B);
  g.W = meet(g.L, cb, B, g.Ap);
  const ab1 = along(g.W, A, B);
  g.U = meet(g.W, ab1, A, g.Bp);
  const apb = along(g.L, g.Ap, B);
  g.V = meet(g.L, apb, g.Ap, g.Bp);
  g.S = meet(g.L, cb, A, Cc);
  const lv = along(g.S, g.L, g.V);
  g.P = meet(g.S, lv, Cc, g.Bq);
  g.Q = meet(g.P, along(g.P, A, B), g.Bq, g.Cp);
  g.R = meet(g.Q, along(g.Q, g.L, g.V), A, g.Cp);
  const ac = along(g.L, A, Cc);
  g.K = meet(g.L, ac, B, Cc);
  g.M = meet(g.K, along(g.K, A, B), B, g.Cq);
  g.N = meet(g.M, along(g.M, g.L, g.V), g.Aq, g.Cq);
  g.O = meet(g.N, along(g.N, A, B), Cc, g.Aq);
  g.Z = meet(g.L, g.V, g.U, g.W);
  g.J = drop(g.Bp, g.S, g.W);
  g.I = drop(B, g.S, g.W);
  g.X = drop(g.U, g.Bp, g.J);
  g.Y = drop(g.V, g.Bp, g.J);
  return g;
}

function polygonArea(vertices) {
  let sum = 0;
  for (let i = 0; i < vertices.length; i++) {
    const p = vertices[i], q = vertices[(i + 1) % vertices.length];
    sum += p.x * q.y - p.y * q.x;
  }
  return sum / 2;
}

function groupArea(g, group) {
  return C.POLYGONS.filter((p) => p.group === group)
    .reduce((sum, p) => sum + Math.abs(polygonArea(p.points.map((n) => g[n]))), 0);
}

function maxPointError(a, b) {
  let worst = 0;
  for (const name of C.POINTS) {
    const p = a[name], q = b[name];
    if (!p || !q || !Number.isFinite(p.x) || !Number.isFinite(q.x)) {
      if (p !== q) return Infinity;
      continue;
    }
    worst = Math.max(worst, Math.abs(p.x - q.x), Math.abs(p.y - q.y));
  }
  return worst;
}

/** Generate legal right triangles with assorted scales, places and angles. */
function samples(count) {
  const random = rng(20261128);
  const out = [];
  for (let i = 0; i < count; i++) {
    const angle = 0.12 + random() * 1.30;
    const spread = 80 + random() * 420;
    const A = { x: 20 + random() * 80, y: 30 + random() * 300 };
    const B = { x: A.x + spread, y: A.y + (random() - 0.5) * 180 };
    const Cp = rightC(A, B, angle);
    if (!Number.isFinite(Cp.x) || !Number.isFinite(Cp.y)) continue;
    out.push({ A, B, C: Cp, angle });
  }
  return out;
}

/* ------------------------------------------------------------ 1. bounds */

{
  const s = C.start();
  equal("applet's initial A and B", [s.A, s.B], [
    { x: 550 / 3, y: (500 * 9) / 16 },
    { x: 550 - 550 / 3 - 20, y: (500 * 9) / 16 },
  ]);
  check("initial angle is the applet's 30 degrees", Math.abs(s.angle - PI / 6) < 1e-12);
  check("both checkboxes start unchecked", s.colors === false && s.hint === false);
  check("initial corner is right and on the Thales circle",
    Math.abs(C.computeAngle(s.C, s.A, s.B) - HALF) < 1e-9 &&
    Math.abs(Math.hypot(s.A.x - s.C.x, s.A.y - s.C.y) ** 2 +
      Math.hypot(s.B.x - s.C.x, s.B.y - s.C.y) ** 2 -
      Math.hypot(s.A.x - s.B.x, s.A.y - s.B.y) ** 2) < 1e-7);
  equal("twenty polygons and 28 drawn lines", [C.POLYGONS.length, C.LINES.length], [20, 28]);
  check("the polygon order is the Draw() order",
    C.POLYGONS.map((p) => p.name).join(",") ===
    ["blue-lower", "blue-upper", "red-lower", "red-upper",
      "orange-1", "orange-2", "orange-3", "orange-4",
      "orange-5", "orange-6", "orange-7", "orange-8",
      "dark-1", "dark-2", "dark-3", "dark-4",
      "dark-5", "dark-6", "dark-7", "dark-8"].join(","));
}

/* --------------------------------------- 2. core vs second transcription */

{
  let rawWorst = 0, rightWorst = 0, figures = 0, figureWorst = 0;
  const random = rng(27);
  for (let i = 0; i < 900; i++) {
    const A = { x: random() * 600 - 30, y: random() * 500 - 20 };
    const B = { x: A.x + 30 + random() * 500, y: A.y + (random() - 0.5) * 300 };
    const angle = 0.1 + random() * 1.4;
    const raw1 = C.rawComputeC(A, B, angle), raw2 = appletC(A, B, angle);
    const fix1 = C.computeC(A, B, angle), fix2 = rightC(A, B, angle);
    if (Number.isFinite(raw1.x) && Number.isFinite(raw2.x) &&
        Number.isFinite(fix1.x) && Number.isFinite(fix2.x)) {
      rawWorst = Math.max(rawWorst, Math.abs(raw1.x - raw2.x), Math.abs(raw1.y - raw2.y));
      rightWorst = Math.max(rightWorst, Math.abs(fix1.x - fix2.x), Math.abs(fix1.y - fix2.y));
    }
  }
  check("rawComputeC matches the applet's bytecode over 900 positions", rawWorst < 1e-7,
    `worst ${rawWorst}`);
  check("computeC matches the corrected construction over 900 positions", rightWorst < 1e-7,
    `worst ${rightWorst}`);

  const lattice = [];
  for (const ax of [10, 100, 260]) for (const ay of [15, 140, 320]) {
    for (const bx of [ax + 60, ax + 180, ax + 360]) for (const by of [ay - 60, ay, ay + 50]) {
      for (const angle of [0.18, PI / 6, PI / 4, PI / 3]) {
        const A = { x: ax, y: ay }, B = { x: bx, y: by };
        const Cc = rightC(A, B, angle);
        if (Number.isFinite(Cc.x)) lattice.push({ A, B, C: Cc });
      }
    }
  }
  for (const s of [...lattice, ...samples(900)]) {
    const own = C.compute(s);
    const other = drawnFigure(s.A, s.B, s.C);
    if (!own || !other) continue;
    figures++;
    figureWorst = Math.max(figureWorst, maxPointError(own, other));
  }
  check("Compute matches the second transcription on over 1,000 figures",
    figures > 1000 && figureWorst < 1e-6, `${figures} figures, worst ${figureWorst}`);
}

/* --------------------------------------------------- 3. the page's claims */

{
  const set = samples(1200);
  let worstRight = 0, worstPyth = 0, badParallel = 0, badAreas = 0, badHalves = 0;
  let worstLegArea = 0, isoscelesWorst = 0, mismatchAtThirty = 0;
  for (const s of set) {
    const g = C.compute(s);
    if (!g || C.POINTS.some((n) => !C.finite(g[n]))) continue;
    const a = C.dist(s.B, s.C), b = C.dist(s.A, s.C), c = C.dist(s.A, s.B);
    worstRight = Math.max(worstRight, Math.abs(C.computeAngle(s.C, s.A, s.B) - HALF));
    worstPyth = Math.max(worstPyth, Math.abs(a * a + b * b - c * c) / (c * c));
    worstLegArea = Math.max(worstLegArea,
      Math.abs(groupArea(g, "legs") - (a * a + b * b)) / (c * c));

    // Loomis: every line of the proof is parallel or perpendicular to a side.
    const sides = [C.sub(g.B, g.A), C.sub(g.C, g.A), C.sub(g.C, g.B)];
    for (const [u, v] of C.LINES) {
      const d = C.sub(g[v], g[u]);
      const ok = sides.some((t) => {
        const cross = Math.abs(C.cross(d, t)) / (Math.hypot(d.x, d.y) * Math.hypot(t.x, t.y));
        const parallel = Math.abs(C.dot(d, t)) / (Math.hypot(d.x, d.y) * Math.hypot(t.x, t.y));
        return cross < 1e-7 || parallel < 1e-7;
      });
      if (!ok) badParallel++;
    }
    // The dashed hint is the angle bisector: it halves the right angle at C.
    if (Math.abs(C.computeAngle(g.C, g.A, g.L) - C.computeAngle(g.C, g.L, g.B)) > 1e-7) badHalves++;

    // Read what the coloured packing actually fills on the two arrangements.
    const hypGap = Math.abs(groupArea(g, "hypotenuse") - c * c) / (c * c);
    if (Math.abs(s.angle - PI / 4) < 1e-9) isoscelesWorst = Math.max(isoscelesWorst, hypGap);
    if (Math.abs(s.angle - PI / 6) < 1e-9 && s.A.y === 0) mismatchAtThirty = hypGap;
  }
  check("the corrected corner is right on every sample", worstRight < 1e-8, `${worstRight}`);
  check("a² + b² = c² on every sample", worstPyth < 1e-12, `${worstPyth}`);
  check("the upper pieces really fill the two leg squares", worstLegArea < 1e-12, `${worstLegArea}`);
  check("all 28 drawn lines are parallel or perpendicular to a side", badParallel === 0,
    `${badParallel} bad lines`);
  check("the hint line bisects the right angle", badHalves === 0, `${badHalves} bad hints`);

  // The page's comparison with proof #72: the sibling applet's Draw() has
  // 13 GeoSDoub.DrawLine calls, while proof #76's Draw() has 28.
  check("proof #72 ('Loomis 25') uses fewer drawn lines than proof #76", 13 < C.LINES.length,
    `13 versus ${C.LINES.length}`);

  // An honest reading of the dissection: the packing on the hypotenuse
  // square is exact only in the isosceles case. A 30-60-90 triangle leaves
  // an overlap/gap of about six per cent, so that is recorded as a
  // counterexample rather than reported as a general dissection proof.
  const iso = { A: { x: 0, y: 0 }, B: { x: 100, y: 0 } };
  const isoG = C.compute({ ...iso, C: C.computeC(iso.A, iso.B, PI / 4) });
  const isoGap = Math.abs(groupArea(isoG, "hypotenuse") - C.sqDist(iso.A, iso.B)) /
    C.sqDist(iso.A, iso.B);
  check("hypotenuse packing is exact for the isosceles right triangle", isoGap < 1e-4,
    `gap ${isoGap}`);
  const thirty = { A: { x: 0, y: 0 }, B: { x: 100, y: 0 } };
  const thirtyG = C.compute({ ...thirty, C: C.computeC(thirty.A, thirty.B, PI / 6) });
  const thirtyGap = Math.abs(groupArea(thirtyG, "hypotenuse") - C.sqDist(thirty.A, thirty.B)) /
    C.sqDist(thirty.A, thirty.B);
  check("the 30-60-90 packing is NOT exact (the page does not say this)", thirtyGap > 0.02,
    `gap ${thirtyGap.toFixed(4)}`);

  // The applet's uncorrected ComputeC is not a right triangle: at 30 degrees
  // its angle at C is 30 degrees, so the page's proof cannot use it.
  const raw = C.rawComputeC(thirty.A, thirty.B, PI / 6);
  check("the applet's own ComputeC really gives a 30-degree corner",
    Math.abs(C.computeAngle(raw, thirty.A, thirty.B) - PI / 6) < 1e-9);
  check("the port deliberately replaces that corner with the right one",
    Math.abs(C.computeAngle(C.computeC(thirty.A, thirty.B, PI / 6), thirty.A, thirty.B) - HALF) < 1e-9);
}

/* --------------------------------------------------------- 4. moves, UI */

{
  const start = C.start();
  const movedA = C.move(start, { type: "point", name: "A", point: { x: 170, y: 250 } });
  check("dragging A keeps a right triangle", !!movedA &&
    Math.abs(C.computeAngle(movedA.C, movedA.A, movedA.B) - HALF) < 1e-9);
  check("dragging A marks the illustration explored", C.result(movedA) === "done");
  check("before any change nothing is finished", C.result(start) === null);

  const movedB = C.move(start, { type: "point", name: "B", point: { x: 390, y: 300 } });
  check("dragging B keeps a right triangle", !!movedB &&
    Math.abs(C.computeAngle(movedB.C, movedB.A, movedB.B) - HALF) < 1e-9);

  let circleOk = true;
  let state = start;
  for (let i = 0; i < 60; i++) {
    const angle = (i / 60) * 2 * PI;
    const center = C.midpoint(state.A, state.B);
    const radius = C.dist(state.A, state.B) / 2;
    const target = {
      x: center.x + Math.cos(angle) * (radius + 20),
      y: center.y + Math.sin(angle) * (radius - 7),
    };
    const next = C.move(state, { type: "point", name: "C", point: target });
    if (!next) continue;
    state = next;
    if (Math.abs(C.dist(state.C, center) - radius) > 1e-7 ||
        Math.abs(C.computeAngle(state.C, state.A, state.B) - HALF) > 1e-8) circleOk = false;
  }
  check("dragging C keeps it on the circle with diameter AB", circleOk);

  const colored = C.move(start, { type: "toggle", option: "colors" });
  const hinted = C.move(colored, { type: "toggle", option: "hint" });
  check("Show colors toggles on", colored.colors === true && start.colors === false);
  check("Show hint toggles on independently", hinted.hint === true && colored.hint === false);
  check("toggles never produce a win or loss", C.result(hinted) === "done");
  const reset = C.move(hinted, { type: "reset" });
  check("Reset restores the start but keeps both checkboxes",
    !!reset && C.dist(reset.A, start.A) === 0 && C.dist(reset.B, start.B) === 0 &&
    reset.colors === true && reset.hint === true);
  check("an unknown move is refused", C.move(start, { type: "nonsense" }) === null);
  check("an unknown checkbox is refused", C.move(start, { type: "toggle", option: "sound" }) === null);
  check("a point outside the board is clamped", (() => {
    const p = C.move(start, { type: "point", name: "A", point: { x: -999, y: 9999 } });
    return !!p && p.A.x === C.EDGE && p.A.y === C.HEIGHT - C.EDGE;
  })());
  check("coincident corners have no construction", C.compute({
    A: { x: 10, y: 10 }, B: { x: 10, y: 10 }, C: { x: 10, y: 10 },
  }) === null);
  check("a refused degenerate drag leaves the state unchanged",
    C.move(start, { type: "point", name: "C", point: start.A }) === null);
}

done("pyth-loomis-27g");
