#!/usr/bin/env node
"use strict";

/*
 * Logic test for parallels-in-triangle/parallels-in-triangle-core.js.
 *
 *   node porting/check-parallels-in-triangle.mjs
 *
 * Five things are checked:
 *  1. the applet's opening points, handles, checkboxes and refused moves;
 *  2. a second transcription of ParallelsInTriangleCanvas (init, Compute,
 *     UpgradePoints, RestrictToLine, SetCenter) compared with the core over
 *     thousands of drags of every handle, both checkboxes and resets;
 *  3. every claim on the cut-the-knot page — DE || BC, 1/DE = 1/BX + 1/CX,
 *     EV/AW = CE/CW = EX/BW, DV/BD = AW/BW, EP = BX and DP/DE = BX/CX —
 *     on a lattice and thousands of random triangles;
 *  4. the page's claim is false when X is dragged past B or C, which the
 *     applet allows: the test asserts the counterexample, not the claim;
 *  5. the edges: the y-only collinearity guard, the |det| < 1 parallel test,
 *     board clamping, stale points after a refused Compute, and the demo's
 *     "done" marker (there is no win or loss).
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parallels-in-triangle/parallels-in-triangle-core.js", "ParallelsInTriangleCore");

const W = 500, H = 400;
const near = (x, y, tol = 1e-6) => Math.abs(x - y) <= tol;
const nearPoint = (p, q, tol = 1e-6) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    near(p.x, q.x, tol) && near(p.y, q.y, tol));
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const len = (p) => Math.hypot(p.x, p.y);
const dist = (p, q) => len(sub(p, q));
const parallel = (p, q, r, s, tol = 1e-7) =>
  Math.abs(cross(sub(q, p), sub(s, r))) <= tol * Math.max(1, len(sub(q, p)) * len(sub(s, r)));
const onLine = (p, a, b, tol = 1e-6) =>
  Math.abs(cross(sub(p, a), sub(b, a))) <= tol * Math.max(1, dist(a, b));
const ratio = (p, q) => (Number.isFinite(p) && Number.isFinite(q) && q !== 0 ? p / q : NaN);

/* --------------------------------- second transcription of the Java bytecode */

/** Canvas.init(), reading the live page's WIDTH=500 HEIGHT=400 applet. */
function appletStart() {
  const w = W, h = H;
  const B = { x: Math.trunc(w / 5), y: Math.trunc((h * 5) / 6) };
  const Cc = { x: Math.trunc((w * 4) / 5), y: B.y };
  const A = { x: 0.3 * B.x + 0.7 * Cc.x, y: 30 };
  const X = { x: Math.trunc((w * 2) / 3), y: B.y };
  return { A, B, C: Cc, X, names: true, statement: false, moves: 0,
    V: null, W: null, D: null, E: null, P: null, Q: null, T: null,
    valid: false, lengths: null };
}

function appletDist(p, q) {
  return Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));
}

/** GeoSDoub.GetParallelTo(p, q, r), straight from its vector arithmetic. */
function appletParallel(p, q, r) {
  return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
}

/** GeoSDoub.Intersect: ax+by+c=0 from each point pair, then Cramer's rule. */
function appletIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x;
  const c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x;
  const c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - c1 * b2) / det, y: (a2 * c1 - a1 * c2) / det };
}

const javaRound = (v) => (Number.isFinite(v) ? Math.round(v) : 0);

/** Canvas.Compute(): six guards, then the intersections in bytecode order. */
function appletCompute(s) {
  const stop = appletDist(s.B, s.X) < 1 || appletDist(s.C, s.X) < 1 ||
    appletDist(s.B, s.C) < 1 || appletDist(s.A, s.B) < 1 ||
    appletDist(s.A, s.C) < 1 ||
    Math.abs(s.A.y - s.B.y) + Math.abs(s.A.y - s.C.y) < 1;
  if (stop) return s; // Compute() returns without touching its fields
  const u = appletParallel(s.X, s.A, s.B);
  const V = appletIntersect(s.X, u, s.A, s.C);
  const v = appletParallel(s.X, s.A, s.C);
  const W = appletIntersect(s.X, v, s.A, s.B);
  const D = appletIntersect(s.B, V, s.X, W);
  const E = appletIntersect(s.C, W, s.X, V);
  const P = appletIntersect(D, E, s.A, s.B);
  const Q = appletIntersect(D, E, s.A, s.C);
  return {
    ...s, V, W, D, E, P, Q, valid: true,
    T: {
      x: javaRound((s.A.x + D.x + s.B.x + s.C.x) / 4),
      y: javaRound((s.A.y + D.y + s.B.y + s.C.y) / 4),
    },
    lengths: {
      BX: appletDist(s.B, s.X), CX: appletDist(s.C, s.X),
      BC: appletDist(s.B, s.C), DE: appletDist(D, E),
    },
  };
}

/** Canvas.mouseDragged + UpgradePoints + RestrictToLine + panel checkboxes. */
function appletMove(s, m) {
  if (!m) return null;
  if (m.type === "reset") {
    const fresh = appletStart();
    return appletCompute({ ...fresh, names: s.names, statement: s.statement,
      moves: s.moves + 1, explored: true });
  }
  if (m.type === "option") {
    if (!["names", "statement"].includes(m.name)) return null;
    return { ...s, [m.name]: !!m.value, moves: s.moves + 1, explored: true };
  }
  if (m.type !== "point" || !C.HANDLES.includes(m.name)) return null;
  if (!Number.isFinite(m.point.x) || !Number.isFinite(m.point.y)) return null;
  const p = {
    x: Math.min(W - C.EDGE, Math.max(C.EDGE, m.point.x)),
    y: Math.min(H - C.EDGE, Math.max(C.EDGE, m.point.y)),
  };
  let t = { ...s };
  if (m.name === "X") {
    t.X = { x: p.x, y: t.B.y };
  } else if (m.name === "B") {
    t.B = p;
    t.C = { ...t.C, y: p.y };
    t.X = { ...t.X, y: p.y };
  } else if (m.name === "C") {
    t.C = p;
    t.B = { ...t.B, y: p.y };
    t.X = { ...t.X, y: p.y };
  } else {
    t.A = p;
  }
  return { ...appletCompute(t), moves: s.moves + 1, explored: true };
}

function nearState(a, b, tol = 1e-6) {
  if (!a || !b) return a === b;
  if (!C.HANDLES.every((n) => nearPoint(a[n], b[n], tol))) return false;
  if (a.names !== b.names || a.statement !== b.statement || a.valid !== b.valid) return false;
  for (const k of ["V", "W", "D", "E", "P", "Q", "T"]) {
    if (finite(a[k]) !== finite(b[k])) return false;
    if (finite(a[k]) && !nearPoint(a[k], b[k], tol)) return false;
  }
  for (const k of ["BX", "CX", "BC", "DE"]) {
    const x = a.lengths && a.lengths[k], y = b.lengths && b.lengths[k];
    if (finitePoint(x) !== finitePoint(y)) return false;
    if (finitePoint(x) && !near(x, y, tol)) return false;
  }
  return true;
}
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const finitePoint = (v) => typeof v === "number" && Number.isFinite(v);

const nextRandom = rng(20261128);
const rnd = (lo, hi) => lo + nextRandom() * (hi - lo);
const rndPoint = () => ({ x: rnd(8, W - 8), y: rnd(8, H - 8) });

/* --------------------------------------------------- 1. the opening picture */

{
  const s = C.start();
  const a = appletStart();
  check("the opening A, B, C and X match Canvas.init() exactly",
    nearPoint(s.A, a.A, 0) && nearPoint(s.B, a.B, 0) &&
    nearPoint(s.C, a.C, 0) && nearPoint(s.X, a.X, 0));
  check("the opening points are (310,30), (100,333), (400,333) and (333,333)",
    s.A.x === 310 && s.A.y === 30 && s.B.x === 100 && s.B.y === 333 &&
    s.C.x === 400 && s.C.y === 333 && s.X.x === 333 && s.X.y === 333);
  check("the second copy of the page starts with names on and statement off",
    s.names === true && s.statement === false && s.moves === 0 &&
    s.explored === false && C.result(s) === null);
  equal("the four handles, two checkboxes and reset are legal moves",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:A", "point:B", "point:C", "point:X",
      "option:names", "option:statement", "reset"]);
  check("unknown handles, options and move types are refused",
    C.move(s, { type: "point", name: "D", point: s.A }) === null &&
    C.move(s, { type: "option", name: "sound" }) === null &&
    C.move(s, { type: "teleport" }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 10 } }) === null);
  const g = C.compute(s), h = appletCompute(a);
  check("the opening six intersections and the label centre match the applet",
    ["V", "W", "D", "E", "P", "Q"].every((k) => nearPoint(g[k], h[k])) &&
    nearPoint(g.T, h.T, 0));
  check("the label centre averages A, D, B and C, not just the triangle",
    nearPoint(g.T, { x: 282, y: 244 }, 0) && !nearPoint(g.T,
      { x: (s.A.x + s.B.x + s.C.x) / 3, y: (s.A.y + s.B.y + s.C.y) / 3 }, 1));
}

/* --------------------------- 2. the core against the bytecode transcription */

{
  let dragged = 0, pictures = 0;
  for (let k = 0; k < 6000; k++) {
    const A = rndPoint(), B = rndPoint(), Cc = rndPoint();
    if (appletDist(B, Cc) < 20) continue;
    const t = rnd(-0.5, 1.5);
    if (Math.abs(t) * appletDist(B, Cc) < 2 || Math.abs(1 - t) * appletDist(B, Cc) < 2) continue;
    const X = { x: B.x + t * (Cc.x - B.x), y: B.y };
    const s = C.start({ A, B, C: Cc, X, names: k % 3 === 0, statement: k % 5 === 0 });
    // Compare independent starts by their derived geometry, not by identity.
    const s0 = C.start({ A, B, C: Cc, X, names: k % 3 === 0, statement: k % 5 === 0 });
    const a0 = appletCompute({ ...appletStart(), A: s0.A, B: s0.B, C: s0.C, X: s0.X,
      names: s0.names, statement: s0.statement });
    if (!nearState(s, a0, 1e-5)) {
      check("random starting diagrams match the bytecode", false, `sample ${k}`);
      break;
    }
    const name = C.HANDLES[k % C.HANDLES.length];
    const m = k % 11 === 0
      ? { type: "option", name: k % 2 ? "names" : "statement", value: k % 3 === 0 }
      : { type: "point", name, point: rndPoint() };
    const got = C.move(s, m);
    const want = appletMove(a0, m);
    if (!nearState(got, want, 1e-5)) {
      check("every drag and checkbox matches the bytecode", false,
        `sample ${k}, ${m.type} ${m.name || ""}`);
      break;
    }
    dragged++;
    if (got.valid) pictures++; // the incidence identities are checked in section 3
  }
  check("thousands of random drags and checkbox presses match the applet",
    dragged > 5000, `${dragged} matching moves`);
  check("all their derived constructions match too",
    pictures > 4000, `${pictures} matching pictures`);

  const reset = C.move(C.move(C.start(), { type: "option", name: "names", value: false }),
    { type: "reset" });
  const reset2 = appletMove(appletMove(appletStart(),
    { type: "option", name: "names", value: false }), { type: "reset" });
  check("Reset restores the opening diagram but keeps both checkboxes",
    nearState(reset, reset2) && reset.names === false && reset.statement === false &&
    nearPoint(reset.A, { x: 310, y: 30 }, 0));
}

/* --------------------------------------- 3. every claim on the applet's page */

/** Length along VX from V to X, and along AB from A to B. */
{
  let lattice = 0, worstFormula = 0, worstRatio = 0, worstProof = 0;
  const A = { x: 210, y: 60 }, B = { x: 60, y: 330 }, Cc = { x: 360, y: 330 };
  const n = 40;
  for (let i = 1; i < n; i++) {
    const X = { x: B.x + ((Cc.x - B.x) * i) / n, y: B.y };
    const s = C.start({ A, B, C: Cc, X });
    const g = C.compute(s);
    if (!["V", "W", "D", "E", "P", "Q"].every((k) => g.shown[k])) continue;
    lattice++;
    const L = g.lengths;
    worstFormula = Math.max(worstFormula,
      Math.abs(L.DE - (L.BX * L.CX) / L.BC) / L.DE,
      Math.abs(1 / L.DE - 1 / L.BX - 1 / L.CX) * L.DE);
    const trio = [dist(g.V, g.E) / dist(g.A, g.W),
      dist(g.C, g.E) / dist(g.C, g.W),
      dist(g.X, g.E) / dist(g.B, g.W)];
    worstRatio = Math.max(worstRatio,
      Math.abs(trio[0] - trio[1]), Math.abs(trio[1] - trio[2]));
    const second = [dist(g.V, g.D) / dist(g.B, g.D),
      dist(g.A, g.W) / dist(g.B, g.W),
      dist(g.V, g.E) / dist(g.X, g.E)];
    worstProof = Math.max(worstProof,
      Math.abs(second[0] - second[1]), Math.abs(second[1] - second[2]));
    check(`lattice X=${i}/${n}: DE is parallel to BC`,
      parallel(g.D, g.E, g.B, g.C, 1e-8) && near(g.D.y, g.E.y, 1e-8));
    check(`lattice X=${i}/${n}: the page's first ratio identity holds`,
      trio.every((v) => near(v, trio[0], 1e-8)) && second.every((v) => near(v, second[0], 1e-8)));
    check(`lattice X=${i}/${n}: EP = BX and DP/DE = BX/CX`,
      near(dist(g.E, g.P), L.BX, 1e-6) &&
      near(dist(g.D, g.P) / L.DE, L.BX / L.CX, 1e-8));
  }
  check("DE = BX*CX/BC and 1/DE = 1/BX + 1/CX across the whole BC lattice",
    lattice === 39 && worstFormula < 1e-8,
    `${lattice} positions, worst error ${worstFormula}`);
  check("EV/AW = CE/CW = EX/BW and DV/BD = AW/BW = EV/EX (page's proof)",
    worstRatio < 1e-8 && worstProof < 1e-8,
    `${worstRatio}, ${worstProof}`);
}

{
  let random = 0, formula = 0, other = 0;
  for (let k = 0; k < 5000; k++) {
    const A = rndPoint(), B = rndPoint(), Cc = rndPoint();
    if (appletDist(B, Cc) < 40 || onLine(A, B, Cc, 0.01)) continue;
    const t = rnd(0.02, 0.98);
    const X = { x: B.x + t * (Cc.x - B.x), y: B.y };
    const s = C.start({ A, B, C: Cc, X });
    const g = C.compute(s);
    if (!["V", "W", "D", "E", "P", "Q"].every((n) => g.shown[n])) continue;
    random++;
    const L = g.lengths;
    formula = Math.max(formula,
      Math.abs(1 / L.DE - 1 / L.BX - 1 / L.CX) * L.DE,
      Math.abs(L.DE - (L.BX * L.CX) / L.BC) / L.DE);
    if (!parallel(g.D, g.E, g.B, g.C, 1e-7) ||
        !near(dist(g.E, g.P), L.BX, 1e-5 * L.BC) ||
        !near(dist(g.D, g.P) / L.DE, L.BX / L.CX, 1e-5 * L.BC) ||
        !near((L.BX - L.DE) / L.DE, L.BX / L.CX, 1e-7) ||
        !near(L.BX / L.DE, 1 + L.BX / L.CX, 1e-7) ||
        !near(dist(g.V, g.D) / dist(g.V, g.B),
              dist(g.V, g.E) / dist(g.V, g.X), 1e-7)) other++;
    // V lies on AC, W on AB, D on BV and XW, E on CW and XV, P on AB, Q on AC.
    if (!onLine(g.V, g.A, g.C, 1e-6) || !onLine(g.W, g.A, g.B, 1e-6) ||
        !onLine(g.D, g.B, g.V, 1e-6) || !onLine(g.D, g.X, g.W, 1e-6) ||
        !onLine(g.E, g.C, g.W, 1e-6) || !onLine(g.E, g.X, g.V, 1e-6) ||
        !onLine(g.P, g.A, g.B, 1e-6) || !onLine(g.Q, g.A, g.C, 1e-6)) other++;
  }
  check("the reciprocal formula survives thousands of random triangles",
    random > 4000 && formula < 1e-7, `${random} triangles, worst ${formula}`);
  check("all six incidences and the page's remaining algebra hold randomly",
    other === 0, `${other} failures`);
}

/* ------------------- 4. the page's claim is false outside segment BC */

{
  let outside = 0;
  for (const x of [20, 50, 440, 480]) {
    const s = C.start({ X: { x, y: 333 } });
    const g = C.compute(s);
    const L = g.lengths;
    const holds = near(1 / L.DE, 1 / L.BX + 1 / L.CX, 1e-9);
    if (!g.onSegment && !holds && parallel(g.D, g.E, s.B, s.C, 1e-8)) outside++;
  }
  check("outside BC, DE is still parallel but the reciprocal identity fails",
    outside === 4, `${outside} counterexamples`);
  const x = C.start({ X: { x: 20, y: 333 } });
  check("the port reports the outside case plainly",
    C.describe(x).includes("past B or C") && C.describe(x).includes("false"));
}

/* -------------------------------------------- 5. edges and faithful quirks */

{
  const s = C.start();
  const before = { V: s.V, D: s.D, E: s.E, T: s.T, valid: s.valid };
  // Compute()'s IsOnLine() compares y coordinates only: a triangle with a
  // 0.4-unit lift is called collinear even though it is not.
  const tilted = C.move(s, { type: "point", name: "A", point: { x: 310, y: 333.4 } });
  check("the y-only collinearity guard leaves the old construction in place",
    tilted.valid && nearPoint(tilted.V, before.V, 0) &&
    nearPoint(tilted.D, before.D, 0) && nearPoint(tilted.T, before.T, 0));
  const lifted = C.start({ A: { x: 310, y: 332 } });
  check("a larger lift passes that guard and recomputes",
    lifted.valid && !nearPoint(lifted.V, before.V, 1e-6));

  const close = C.move(s, { type: "point", name: "X", point: { x: 100.5, y: 333 } });
  check("the Dist(B,X) guard also keeps the stale construction",
    close.X.x === 100.5 && nearPoint(close.D, before.D, 0));

  const parallelLines = C.intersect({ x: 0, y: 0 }, { x: 100, y: 0 },
    { x: 0, y: 0.0001 }, { x: 100, y: 0.0001 });
  const parallelSecond = appletIntersect({ x: 0, y: 0 }, { x: 100, y: 0 },
    { x: 0, y: 0.0001 }, { x: 100, y: 0.0001 });
  check("|det| < 1 gives NaN in both Intersect transcriptions",
    Number.isNaN(parallelLines.x) && Number.isNaN(parallelLines.y) &&
    nearPoint(parallelLines, parallelSecond, 0));
  const ordinary = C.intersect({ x: 0, y: 0 }, { x: 100, y: 0 },
    { x: 0, y: 0 }, { x: 0, y: 100 });
  check("an ordinary intersection is (0,0)", nearPoint(ordinary, { x: 0, y: 0 }, 0));
  check("Math.round(NaN) is 0 in Java and in the port's centre helper",
    C.javaRound(NaN) === 0 && javaRound(NaN) === 0 &&
    nearPoint(C.parallelThrough({ x: 1, y: 2 }, { x: 3, y: 4 }, { x: 3, y: 4 }),
      { x: 1, y: 2 }, 0));

  const cx = C.move(s, { type: "point", name: "X", point: { x: 600, y: 10 } });
  check("X is clamped to the board and pinned to the BC line",
    cx.X.x === W - C.EDGE && cx.X.y === s.B.y);
  const cb = C.move(s, { type: "point", name: "B", point: { x: 120, y: 250 } });
  check("dragging B relevels C and X onto its y, as UpgradePoints does",
    cb.B.y === 250 && cb.C.y === 250 && cb.X.y === 250 &&
    cb.C.x === s.C.x && cb.X.x === s.X.x);
  const cc = C.move(s, { type: "point", name: "C", point: { x: 380, y: 210 } });
  check("dragging C relevels B and X onto its y",
    cc.B.y === 210 && cc.C.y === 210 && cc.X.y === 210 && cc.B.x === s.B.x);

  const ticked = C.move(s, { type: "option", name: "statement", value: true });
  check("the statement checkbox switches on and the third line becomes finite",
    ticked.statement === true && C.compute(ticked).shown.P &&
    C.compute(ticked).shown.Q);
  const unticked = C.move(ticked, { type: "option", name: "statement", value: false });
  check("the statement checkbox switches back off and A, B, C, X are untouched",
    unticked.statement === false &&
    ["A", "B", "C", "X"].every((n) => nearPoint(unticked[n], s[n], 0)));

  const afterReset = C.move(s, { type: "reset" });
  check("an illustration has only an explored marker, never a win or loss",
    C.result(s) === null && C.result(ticked) === "done" &&
    C.result(afterReset) === "done" && C.result(close) === "done" &&
    !["win", "lose"].includes(C.result(ticked)));
  check("a refused move does not start a play",
    C.result(s) === null && s.moves === 0 && s.explored === false);
}

done("parallels-in-triangle");
