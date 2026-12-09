#!/usr/bin/env node
"use strict";

/*
 * Logic test for touch-point/touch-point-core.js.
 *
 *   node porting/check-touch-point.mjs
 *
 * Checks every claim on the cut-the-knot page (tangent lengths, BX and CX in
 * terms of TX, s_B - s_C, Theorems 1 and 1', both Remarks) over thousands of
 * random triangles and positions of X; the same for the excircle mode the
 * applet adds; the applet's own method (bisector-intersection incenter,
 * mean distance to the three side lines, reflected points for the excenter)
 * written a second time and compared with the core on a dense grid; and the
 * moves, the clamps and the 1-pixel "touch" test.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("touch-point/touch-point-core.js", "TouchPointCore");
const rand = rng(7);
const between = (lo, hi) => lo + (hi - lo) * rand();
const near = (a, b, e = 1e-7) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

function randomTriangle() {
  for (;;) {
    const A = { x: between(10, 390), y: between(10, 290) };
    const B = { x: between(10, 390), y: between(10, 290) };
    const K = { x: between(10, 390), y: between(10, 290) };
    const ar = Math.abs((B.x - A.x) * (K.y - A.y) - (B.y - A.y) * (K.x - A.x)) / 2;
    if (ar > 1500) return { A, B, C: K };
  }
}
const stateOf = (T, t, mode = "in") => ({ A: T.A, B: T.B, C: T.C, t, mode });

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  check("start: P is 0.3 of the way from B to C", near(s.t, 0.3) && s.mode === "in");
  check("start: B and C are level, A is above the middle-right", s.B.y === s.C.y && s.A.y < s.B.y && s.A.x > (s.B.x + s.C.x) / 2);
  const P = C.pOf(s);
  check("start: P lies on BC", near(d(s.B, P) + d(P, s.C), d(s.B, s.C)));
  const m = C.withCorner(s, "A", { x: -50, y: 999 });
  check("a corner cannot leave the area", m.A.x === 10 && m.A.y === 290);
  check("withCorner does not change its argument", s.A.x !== 10);
  const q = C.withP(s, { x: 1e6, y: -1e6 });
  check("P stays on the segment BC", q.t === 1);
  check("P clamps at B", C.withP(s, { x: -1e6, y: 0 }).t === 0);
  check("P follows the foot of the pointer", near(C.withP(s, { x: s.B.x + 0.5 * (s.C.x - s.B.x), y: 0 }).t, 0.5));
  check("moving B keeps P at the same fraction", C.withCorner(s, "B", { x: 100, y: 200 }).t === s.t);
  equal("modes", C.MODES, ["in", "ex"]);
  check("a bad mode is ignored", C.withMode(s, "x") === s && C.withMode(s, "ex").mode === "ex");
  check("a bad corner name is ignored", C.withCorner(s, "Z", { x: 1, y: 1 }) === s);
}

/* ------------------- 2. the page's proof, over random triangles and points */

let tangentOK = true, bxOK = true, cxOK = true, sbscOK = true, th1p = true, th1 = true, converse = true;
let exGap = true, exTouch = true, signedOK = true;
for (let i = 0; i < 4000; i++) {
  const T3 = randomTriangle();
  const { A, B, C: Cc } = T3;
  const a = d(B, Cc), b = d(Cc, A), c = d(A, B), s = (a + b + c) / 2;
  const t = between(0.02, 0.98);
  const g = C.compute(stateOf(T3, t));
  const P = g.P, X = P;
  // the incircle of ABC touches BC at T, BT = s - b, CT = s - c
  const T = C.compute(stateOf(T3, 0.5)).incircleTouch;
  if (!near(d(B, T), s - b) || !near(d(Cc, T), s - c)) tangentOK = false;
  // signed TX along B->C
  const u = { x: (Cc.x - B.x) / a, y: (Cc.y - B.y) / a };
  const TX = (X.x - T.x) * u.x + (X.y - T.y) * u.y;
  if (!near(d(B, X), s - b + TX)) bxOK = false;
  if (!near(d(Cc, X), s - c - TX)) cxOK = false;
  // s_B, s_C, and X T_B = s_B - c, X T_C = s_C - b
  const AX = d(A, X), BX = d(B, X), CX = d(Cc, X);
  const sB = (c + AX + BX) / 2, sC = (b + AX + CX) / 2;
  if (!near(sB - sC, c - b + TX)) sbscOK = false;
  if (!near(d(X, g.touchB), sB - c) || !near(d(X, g.touchC), sC - b)) tangentOK = false;
  // Theorem 1': T_B T_C = TX
  if (!near(g.touchGap, Math.abs(TX), 1e-6)) th1p = false;
  // the touch points are ordered as in the proof: T_B T_C = XT_B - XT_C (signed)
  if (!near((sB - c) - (sC - b), TX)) signedOK = false;
  // excircle mode: the same with the excircle of ABC opposite A (page does not say this)
  const ge = C.compute(stateOf(T3, t, "ex"));
  const U = ge.excircleTouch;
  if (!near(d(B, U), s - c)) exTouch = false;
  if (!near(ge.touchGap, d(P, U), 1e-6)) exGap = false;
  // Theorem 1: X = T => the two touch points coincide
  const g1 = C.compute({ A, B, C: Cc, t: d(B, T) / a, mode: "in" });
  if (!(g1.touchGap < 1e-6)) th1 = false;
  if (!g1.finished || !g1.whole) th1 = false;
  // converse: touch points coincide only at T (gap = |TX| grows linearly)
  if (Math.abs(TX) > 1e-3 && g.touchGap < 1e-9) converse = false;
}
check("tangent length from a vertex = s minus the opposite side (touch points T, T_B, T_C)", tangentOK);
check("page: BX = s - b + TX", bxOK);
check("page: CX = s - c - TX", cxOK);
check("page: s_B - s_C = c - b + TX", sbscOK);
check("page: T_B T_C = XT_B - XT_C = TX (signed)", signedOK);
check("page Theorem 1': the distance between the touch points on AP equals TX", th1p);
check("page Theorem 1: with X = T both incircles touch AX at the same point", th1);
check("converse: the touch points only coincide when X = T", converse);
check("excircle mode: the touch point of the A-excircle is s - c from B", exTouch);
check("excircle mode: the excircles opposite P touch AP |PU| apart, U the A-excircle's touch point", exGap);

/* ----- Remark 2 (one pair of incircles touch iff the other pair do), and Remark 1 */

function incircle(p, q, r) { return C.circleOf("in", p, q, r); }
function quadGaps(Q) {
  const [A, B, Cc, D] = Q;
  const g = (p1, p2, p3, q1, q2, q3) => {
    const x = incircle(p1, p2, p3), y = incircle(q1, q2, q3);
    return d(x.center, y.center) - x.radius - y.radius;
  };
  // pair sharing AC: ABC and ADC; pair sharing BD: BCD and BAD
  return [g(A, B, Cc, A, D, Cc), g(B, Cc, D, B, A, D)];
}
{
  // tangential quadrilaterals: circle of radius r, tangent points at angles a1..a4
  let bothZero = true, n = 0;
  for (let i = 0; i < 1500; i++) {
    const ang = [0, 0, 0, 0].map(() => between(0, 2 * Math.PI)).sort((x, y) => x - y);
    let ok = true;
    for (let k = 0; k < 4; k++) if (((ang[(k + 1) % 4] - ang[k] + 2 * Math.PI) % (2 * Math.PI)) > 3 || ((ang[(k + 1) % 4] - ang[k] + 2 * Math.PI) % (2 * Math.PI)) < 0.3) ok = false;
    if (!ok) continue;
    // vertices are the intersections of consecutive tangents
    const r = 100, V = [];
    for (let k = 0; k < 4; k++) {
      const h = ((ang[(k + 1) % 4] - ang[k] + 2 * Math.PI) % (2 * Math.PI)) / 2, m = ang[k] + h;
      V.push({ x: r / Math.cos(h) * Math.cos(m), y: r / Math.cos(h) * Math.sin(m) });
    }
    const [g1, g2] = quadGaps(V);
    n++;
    if (Math.abs(g1) > 1e-6 * Math.max(1, d(V[0], V[2]), d(V[1], V[3])) || Math.abs(g2) > 1e-6 * Math.max(1, d(V[0], V[2]), d(V[1], V[3]))) bothZero = false;
  }
  check("Remark 2: in a quadrilateral with an inscribed circle, both pairs of incircles touch (" + n + " quads)", n > 300 && bothZero);
  // arbitrary convex quads: the circles of one pair can never overlap (they lie on opposite sides of the
  // shared diagonal), so each gap is >= 0 and "touch" means gap = 0. Slide D along its ray until the
  // Pitot sum AB + CD - BC - DA changes sign (the quadrilateral becomes tangential): both gaps vanish there
  // together, and at that point only.
  let found = 0, vanish = true, nonneg = true, apart = true;
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const pitot = (Q) => d(Q[0], Q[1]) + d(Q[2], Q[3]) - d(Q[1], Q[2]) - d(Q[3], Q[0]);
  for (let i = 0; i < 3000; i++) {
    const rr = [0, 1, 2, 3].map(() => between(40, 140));
    const jit = [0, 1, 2, 3].map(() => between(-0.3, 0.3));
    const mk = (kD) => [0, 1, 2, 3].map((k) => { const rad = k === 3 ? kD : rr[k]; return { x: 200 + rad * Math.cos(k * Math.PI / 2 + jit[k]), y: 150 + rad * Math.sin(k * Math.PI / 2 + jit[k]) }; });
    const convex = (Q) => [0, 1, 2, 3].every((k) => cross(Q[k], Q[(k + 1) % 4], Q[(k + 2) % 4]) > 0);
    const Q0 = mk(rr[3]);
    if (!convex(Q0)) continue;
    const [g1, g2] = quadGaps(Q0);
    if (g1 < -1e-9 || g2 < -1e-9) nonneg = false;
    if (Math.abs(pitot(Q0)) > 1e-3 && (g1 < 1e-9 || g2 < 1e-9)) apart = false;
    let lo = 30, hi = 160;
    if (Math.sign(pitot(mk(lo))) === Math.sign(pitot(mk(hi)))) continue;
    for (let it = 0; it < 80; it++) { const mid = (lo + hi) / 2; if (Math.sign(pitot(mk(mid))) === Math.sign(pitot(mk(lo)))) lo = mid; else hi = mid; }
    const Q1 = mk((lo + hi) / 2);
    if (!convex(Q1)) continue;
    const [h1, h2] = quadGaps(Q1);
    found++;
    if (Math.abs(h1) > 1e-6 || Math.abs(h2) > 1e-6) vanish = false;
  }
  check("Remark 2: the circles of a pair never overlap (gap >= 0) in arbitrary convex quadrilaterals", nonneg);
  check("Remark 2: when AB+CD != BC+DA neither pair touches", apart);
  check("Remark 2: sliding a vertex until the quadrilateral is tangential makes both pairs touch (" + found + " quads)", found > 200 && vanish);
}
{
  // Remark 1: X fixed on k (the x axis), l through X; circles b, g inscribed in the angles AXB, AXC;
  // A slides over l, the tangents from A to b and g meet k at B and C; the incenters of ABC project to one point of k.
  let okAll = true, count = 0, xs = [];
  for (let trial = 0; trial < 40; trial++) {
    const th = between(0.9, 2.2);                 // direction of l from X (origin)
    const rb = between(15, 40), rg = between(15, 40);
    const dirA = { x: Math.cos(th), y: Math.sin(th) };
    // circle b in the angle between ray XA and the negative x axis; g between XA and the positive x axis
    const bis = (u, v) => { const w = { x: u.x + v.x, y: u.y + v.y }; const n = Math.hypot(w.x, w.y); return { x: w.x / n, y: w.y / n }; };
    const half = (u, v) => Math.acos(u.x * v.x + u.y * v.y) / 2;
    const left = { x: -1, y: 0 }, right = { x: 1, y: 0 };
    const cb = bis(dirA, left), cg = bis(dirA, right);
    const Ob = { x: cb.x * rb / Math.sin(half(dirA, left)), y: cb.y * rb / Math.sin(half(dirA, left)) };
    const Og = { x: cg.x * rg / Math.sin(half(dirA, right)), y: cg.y * rg / Math.sin(half(dirA, right)) };
    const proj = [];
    for (const dist of [2.5, 3.5, 5, 8]) {
      const Apt = { x: dirA.x * dist * 80, y: dirA.y * dist * 80 };
      // second tangent from A to circle: reflect line AX over line A-O
      const tan = (O) => {
        const ao = { x: O.x - Apt.x, y: O.y - Apt.y }, n = Math.hypot(ao.x, ao.y);
        const e = { x: ao.x / n, y: ao.y / n }, v = { x: -dirA.x, y: -dirA.y }; // A -> X
        const dp = v.x * e.x + v.y * e.y;
        const rf = { x: 2 * dp * e.x - v.x, y: 2 * dp * e.y - v.y };
        const t = -Apt.y / rf.y;               // meet y = 0
        return { x: Apt.x + rf.x * t, y: 0 };
      };
      const Bp = tan(Ob), Cp = tan(Og);
      const tri = incircle(Apt, Bp, Cp);
      proj.push(tri.center.x);
    }
    count++;
    if (proj.some((x) => !near(x, proj[0], 1e-6))) okAll = false;
    xs.push(proj[0]);
  }
  check("Remark 1: sliding A along l, the incenters of ABC all project to one point of BC (" + count + " set-ups)", okAll && new Set(xs.map((x) => x.toFixed(3))).size > 20);
}

/* ------------ 3. the applet's own method, written a second time, compared */

// GeoSDoub-style helpers: the applet's circle has the incenter found by bisectors
// and the radius as the mean distance to the three side lines.
function lineIntersect(p1, d1, p2, d2) {
  const den = d1.x * d2.y - d1.y * d2.x;
  const t = ((p2.x - p1.x) * d2.y - (p2.y - p1.y) * d2.x) / den;
  return { x: p1.x + d1.x * t, y: p1.y + d1.y * t };
}
const unit = (p, q) => { const n = d(p, q); return { x: (q.x - p.x) / n, y: (q.y - p.y) / n }; };
function nearestOnLine(p, a, b) {
  const u = unit(a, b), t = (p.x - a.x) * u.x + (p.y - a.y) * u.y;
  return { x: a.x + u.x * t, y: a.y + u.y * t };
}
function findIncenter(p, q, r) {
  const bisAt = (v, a, b) => { const u = unit(v, a), w = unit(v, b); return { x: u.x + w.x, y: u.y + w.y }; };
  return lineIntersect(p, bisAt(p, q, r), q, bisAt(q, p, r));
}
const extendBeyond = (a, b) => ({ x: 2 * b.x - a.x, y: 2 * b.y - a.y });
function appletIncircle(a, b, c) {
  const o = findIncenter(a, b, c);
  return { center: o, radius: (d(o, nearestOnLine(o, a, b)) + d(o, nearestOnLine(o, b, c)) + d(o, nearestOnLine(o, c, a))) / 3 };
}
function appletExcircle(a, b, c) {
  const s5 = extendBeyond(a, b), s6 = findIncenter(b, c, s5);
  const s7 = extendBeyond(a, c), s8 = findIncenter(c, s7, b);
  const o = lineIntersect(c, unit(c, s8), b, unit(b, s6));
  return { center: o, radius: (d(o, nearestOnLine(o, a, b)) + d(o, nearestOnLine(o, b, c)) + d(o, nearestOnLine(o, c, a))) / 3 };
}
function appletCompute(state) {
  const { A, B, C: Cc, t, mode } = state;
  const P = { x: B.x + (Cc.x - B.x) * t, y: B.y + (Cc.y - B.y) * t };
  const a = d(B, Cc), b = d(Cc, A), c = d(A, B), s = (a + b + c) / 2;
  const target = mode === "in" ? s - b : s - c;
  const finished = Math.abs(target - d(B, P)) < 1;
  const mk = mode === "in" ? appletIncircle : appletExcircle;
  const c1 = mode === "in" ? mk(A, B, P) : mk(P, A, B), c2 = mode === "in" ? mk(A, Cc, P) : mk(P, A, Cc);
  return { P, finished, c1, c2, whole: finished ? mk(A, B, Cc) : null };
}
{
  let same = true, finishedCount = 0, runs = 0, flagOK = true;
  for (let i = 0; i < 1500; i++) {
    const T3 = randomTriangle();
    for (const mode of ["in", "ex"]) {
      const t = between(0.03, 0.97);
      const st = stateOf(T3, t, mode);
      const g = C.compute(st), ap = appletCompute(st);
      runs++;
      const eq = (x, y) => x.center.x !== undefined && near(x.center.x, y.center.x, 1e-6) && near(x.center.y, y.center.y, 1e-6) && near(x.radius, y.radius, 1e-6);
      if (!eq(g.circleB, ap.c1) || !eq(g.circleC, ap.c2) || g.finished !== ap.finished) same = false;
      if (ap.finished) { finishedCount++; if (!g.whole || !eq(g.whole, ap.whole)) same = false; } else if (g.whole) same = false;
      // finish at the exact touch point: always finished
      const exact = C.compute(stateOf(T3, (mode === "in" ? (d(T3.B, T3.C) + d(T3.C, T3.A) + d(T3.A, T3.B)) / 2 - d(T3.C, T3.A) : (d(T3.B, T3.C) + d(T3.C, T3.A) + d(T3.A, T3.B)) / 2 - d(T3.A, T3.B)) / d(T3.B, T3.C), mode));
      if (!exact.finished || !exact.whole) flagOK = false;
    }
  }
  check("the core agrees with the applet's own method on circles and the touch test (" + runs + " cases)", same);
  check("the touch test is true at the exact touch point (both modes)", flagOK);
  check("the touch test fires only within 1 pixel (some sampled cases are on, most are off)", finishedCount < runs / 5);
}
{
  // each drawn circle really is tangent to the three side lines of its triangle
  let tangent = true;
  for (let i = 0; i < 1000; i++) {
    const T3 = randomTriangle(), t = between(0.05, 0.95);
    for (const mode of ["in", "ex"]) {
      const g = C.compute(stateOf(T3, t, mode));
      const lines = mode === "in" ? [[T3.A, g.P], [T3.A, T3.B], [g.P, T3.B]] : [[T3.A, g.P], [T3.A, T3.B], [g.P, T3.B]];
      for (const [p, q] of lines) if (!near(d(g.circleB.center, C.foot(g.circleB.center, p, q)), g.circleB.radius, 1e-6)) tangent = false;
      for (const [p, q] of [[T3.A, g.P], [T3.A, T3.C], [g.P, T3.C]]) if (!near(d(g.circleC.center, C.foot(g.circleC.center, p, q)), g.circleC.radius, 1e-6)) tangent = false;
    }
  }
  check("every circle is tangent to all three side lines of its triangle", tangent);
}
{
  // the gap along BC: touchGap is exactly a|t - t0| for the incircle mode (so it is zero only at T)
  const T3 = { A: { x: 260, y: 60 }, B: { x: 60, y: 240 }, C: { x: 340, y: 240 } };
  const a = 280, b = d(T3.C, T3.A), c = d(T3.A, T3.B), s = (a + b + c) / 2, t0 = (s - b) / a;
  let linear = true, zeros = 0;
  for (let k = 1; k < 1000; k++) {
    const t = k / 1000, g = C.compute(stateOf(T3, t));
    if (!near(g.touchGap, a * Math.abs(t - t0), 1e-6)) linear = false;
    if (g.touchGap < 1e-6) zeros++;
  }
  check("on a fixed triangle the gap between the touch points is a*|t - t0|, linear in P's position", linear);
  check("... and it vanishes at no sampled position but the touch point itself", zeros <= 1);
  const fin = [];
  for (let k = 0; k <= 2800; k++) { const t = k / 2800; if (C.compute(stateOf(T3, t)).finished) fin.push(t); }
  check("the touch test is true on a window of about 2 pixels around T, and nowhere else", fin.length >= 2 && fin.every((t) => Math.abs(t - t0) * a < 1 + 1e-9) && near(fin.length / 2800 * a, 2, 0.1));
}

done("touch-point");
