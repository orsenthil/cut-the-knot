#!/usr/bin/env node
"use strict";

/*
 * Logic test for sym-antiparallel/sym-antiparallel-core.js.
 *
 *   node porting/check-sym-antiparallel.mjs
 *
 * 1. The start position is the applet's Reset.
 * 2. The core's S, U, V against a second transcription of the applet's own
 *    method (GetSymmedian, circumcenter, Perp, GetParallelTo, Intersect), on
 *    a few thousand random triangles and T positions.
 * 3. Every claim on the page, numerically on the same triangles: T halves UV;
 *    UV is antiparallel (CUV ~ CBA); CS is the mirror of the median CM in the
 *    bisector of C; midpoints of antiparallels lie on CS; in a right triangle
 *    the symmedian point is the midpoint of the altitude to the hypotenuse.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("sym-antiparallel/sym-antiparallel-core.js", "SymAntiparallelCore");

let seed = 20240607;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearP = (p, q, tol = 1e-6) => near(p.x, q.x, tol) && near(p.y, q.y, tol);
const d2 = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;

/* ---------------------------------------------- 1. the applet's Reset */
{
  const s = C.start();
  check("start: C is (250, 63.397...)", near(s.C.x, 250) && near(s.C.y, 150 - 100 * Math.sin(Math.PI / 3)));
  equal("start: A", s.A, { x: 100, y: 220 });
  equal("start: B", s.B, { x: 300, y: 230 });
  equal("start: T is 0.4 of the way from C to S", s.t, 0.4);
  const m = C.compute(s);
  check("start: not degenerate", !m.degenerate);
  check("start: T = C + 0.4 (S - C)", nearP(m.T, { x: s.C.x + 0.4 * (m.S.x - s.C.x), y: s.C.y + 0.4 * (m.S.y - s.C.y) }));
  check("start: S lies on AB", Math.abs(C.cross(s.A, s.B, m.S)) < 1e-6);
}

/* ------------------- 2. a second transcription of the applet's method */
// Lines as a x + b y = c; the applet's Perp, GetParallelTo, Intersect.
function lineThrough(p, q) { const a = q.y - p.y, b = p.x - q.x; return { a, b, c: a * p.x + b * p.y }; }
function intersect(l, m) { const det = l.a * m.b - m.a * l.b; return { x: (l.c * m.b - m.c * l.b) / det, y: (l.a * m.c - m.a * l.c) / det }; }
function appletSymmedian(c, a, b) {
  const x = d2(c, a), y = d2(c, b), sum = x + y; // SqDist(C,A), SqDist(C,B)
  const p = x / sum, q = y / sum;
  return { x: q * a.x + p * b.x, y: q * a.y + p * b.y };
}
function appletCircumcenter(a, b, c) { // perpendicular bisectors of AB and AC
  const m1 = C.midpoint(a, b), m2 = C.midpoint(a, c);
  const l1 = { a: b.x - a.x, b: b.y - a.y }; l1.c = l1.a * m1.x + l1.b * m1.y;
  const l2 = { a: c.x - a.x, b: c.y - a.y }; l2.c = l2.a * m2.x + l2.b * m2.y;
  return intersect(l1, l2);
}
function appletAntiparallel(a, b, c, t) { // GetAntiparallel(C, A, B, T)
  const o = appletCircumcenter(c, a, b);
  const far = { x: c.x + (o.y - c.y) * 10, y: c.y - (o.x - c.x) * 10 }; // Perp(C, O)
  const tangent = lineThrough(c, far);
  const par = { a: tangent.a, b: tangent.b, c: tangent.a * t.x + tangent.b * t.y }; // parallel through T
  return { U: intersect(par, lineThrough(c, a)), V: intersect(par, lineThrough(c, b)) };
}

const randomTriangle = () => {
  for (;;) {
    const s = { ...C.start(), t: rnd() * 2 - 0.3 };
    for (const n of C.CORNERS) s[n] = { x: 10 + rnd() * 380, y: 10 + rnd() * 280 };
    if (Math.abs(C.cross(s.A, s.B, s.C)) > 2000) return s;
  }
};

const N = 4000;
let mismatch = 0, notMid = 0, notSimilar = 0, notMirror = 0, notIn = 0, count = 0;
for (let i = 0; i < N; i++) {
  const s = randomTriangle();
  const m = C.compute(s);
  count++;
  // the applet's own route
  const S2 = appletSymmedian(s.C, s.A, s.B);
  const ap = appletAntiparallel(s.A, s.B, s.C, m.T);
  if (!nearP(m.S, S2, 1e-9) || !nearP(m.U, ap.U, 1e-6) || !nearP(m.V, ap.V, 1e-6)) mismatch++;
  // T is the midpoint of UV (page: the symmedian halves the antiparallel)
  if (!nearP(C.midpoint(m.U, m.V), m.T, 1e-6)) notMid++;
  // U on line CA, V on line CB, UV antiparallel: CU/CB = CV/CA = UV/AB (similar CUV ~ CBA)
  const cu = Math.sqrt(d2(s.C, m.U)), cv = Math.sqrt(d2(s.C, m.V));
  const ca = Math.sqrt(d2(s.C, s.A)), cb = Math.sqrt(d2(s.C, s.B)), ab = Math.sqrt(d2(s.A, s.B));
  const uv = Math.sqrt(d2(m.U, m.V));
  if (!(near(cu / cb, cv / ca, 1e-6) && near(uv / ab, cu / cb, 1e-6)) || Math.abs(C.cross(s.C, s.A, m.U)) > 1e-4 * ca * cu + 1e-6) notSimilar++;
  // CS is the mirror of CM in the bisector of C: angle ACS = angle MCB
  if (!near(C.angleAt(s.C, s.A, m.S), C.angleAt(s.C, m.M, s.B), 1e-6)) notMirror++;
  // the midpoint of any antiparallel lies on line CS (cross product with CS is 0)
  if (Math.abs(C.cross(s.C, m.S, C.midpoint(m.U, m.V))) > 1e-6 * Math.max(1, d2(s.C, m.S))) notIn++;
}
equal("random triangles tested", count, N);
equal("core's S, U, V match the applet's method", mismatch, 0);
equal("T is the midpoint of UV (page's main claim)", notMid, 0);
equal("UV is antiparallel: triangle CUV is similar to CBA", notSimilar, 0);
equal("angle ACS equals angle MCB (symmedian = mirror of median)", notMirror, 0);
equal("midpoints of antiparallels lie on the symmedian (locus form)", notIn, 0);

/* ----------------------------- a point NOT on the symmedian does not work */
{
  let wrong = 0;
  for (let i = 0; i < 200; i++) {
    const s = randomTriangle(), m = C.compute(s);
    // slide T off CS by moving it towards A: the midpoint of UV is then not T
    const off = { x: m.T.x + (s.A.x - m.T.x) * 0.05, y: m.T.y + (s.A.y - m.T.y) * 0.05 };
    const ap = appletAntiparallel(s.A, s.B, s.C, off);
    if (!nearP(C.midpoint(ap.U, ap.V), off, 1e-6)) wrong++;
  }
  check("a point off the symmedian is not the midpoint of its antiparallel", wrong >= 190, `wrong=${wrong}`);
}

/* ------------------ the median's own chord is not halved (contrast) */
{
  let halved = 0;
  for (let i = 0; i < 200; i++) {
    const s = randomTriangle();
    const M = C.midpoint(s.A, s.B);
    const mm = { ...s, t: 0.5 };
    const m = C.compute(mm);
    // T on the median instead of the symmedian: midpoint of UV through that T
    const T = { x: s.C.x + 0.5 * (M.x - s.C.x), y: s.C.y + 0.5 * (M.y - s.C.y) };
    const ap = appletAntiparallel(s.A, s.B, s.C, T);
    if (nearP(C.midpoint(ap.U, ap.V), T, 1e-6)) halved++;
    void m;
  }
  check("antiparallels are halved only on the symmedian: the median halves them only when CA = CB", halved <= 5, `halved=${halved}`);
}

/* ----------------------------------------------------- the corollary */
{
  // Right angle at B: the symmedian point K = (a^2 A + b^2 B + c^2 C)/(a^2+b^2+c^2).
  let bad = 0, badAnti = 0, n = 0;
  for (let i = 0; i < 500; i++) {
    const B = { x: 50 + rnd() * 300, y: 50 + rnd() * 200 };
    const ang = rnd() * Math.PI * 2, la = 30 + rnd() * 150, lc = 30 + rnd() * 150;
    const A = { x: B.x + la * Math.cos(ang), y: B.y + la * Math.sin(ang) };
    const Cc = { x: B.x - lc * Math.sin(ang), y: B.y + lc * Math.cos(ang) };
    n++;
    // altitude foot H from B on AC
    const dx = Cc.x - A.x, dy = Cc.y - A.y, k = ((B.x - A.x) * dx + (B.y - A.y) * dy) / (dx * dx + dy * dy);
    const H = { x: A.x + k * dx, y: A.y + k * dy };
    const mid = C.midpoint(B, H);
    // the symmedian from C (foot on AB) and from A (foot on CB) both pass through mid
    const SC = C.symmedianFoot(Cc, A, B), SA = C.symmedianFoot(A, Cc, B);
    const scale = Math.max(1, d2(Cc, SC));
    if (Math.abs(C.cross(Cc, SC, mid)) > 1e-6 * scale || Math.abs(C.cross(A, SA, mid)) > 1e-6 * Math.max(1, d2(A, SA))) bad++;
    // symmedian point by barycentrics a^2:b^2:c^2 equals that midpoint
    const a2 = d2(B, Cc), b2 = d2(A, Cc), c2 = d2(A, B), w = a2 + b2 + c2;
    const K = { x: (a2 * A.x + b2 * B.x + c2 * Cc.x) / w, y: (a2 * A.y + b2 * B.y + c2 * Cc.y) / w };
    if (!nearP(K, mid, 1e-9)) bad++;
    // BH is antiparallel to BC for angle A: angle ABH = angle ACB, and to AB for angle C: angle CBH = angle BAC
    if (!near(C.angleAt(B, A, H), C.angleAt(Cc, A, B), 1e-6) || !near(C.angleAt(B, Cc, H), C.angleAt(A, Cc, B), 1e-6)) badAnti++;
  }
  equal("right triangle: symmedian point = midpoint of the altitude (500 triangles)", bad, 0);
  equal("right triangle: BH is antiparallel to BC (at A) and to AB (at C)", badAnti, 0);
}

/* ----------------------------------------------------- edge cases */
{
  const s = C.start();
  const flat = { ...s, C: { x: 200, y: 150 }, A: { x: 100, y: 150 }, B: { x: 300, y: 150 } };
  check("three corners in a line: degenerate", C.compute(flat).degenerate);
  const moved = C.withPoint(s, "A", { x: -50, y: 999 });
  equal("a corner is kept inside the canvas", [moved.A.x, moved.A.y], [10, 290]);
  check("moving a corner keeps the fraction t", moved.t === s.t);
  const m = C.compute(s);
  const dragged = C.withT(s, { x: m.S.x, y: m.S.y });
  check("dragging T to S gives t = 1", near(dragged.t, 1, 1e-9), String(dragged.t));
  const away = C.withT(s, { x: 1e6, y: -1e6 });
  const T = C.pointT(away, C.compute(away).S);
  check("T is kept on the canvas", T.x >= 9.999 && T.x <= 390.001 && T.y >= 9.999 && T.y <= 290.001, JSON.stringify(T));
  let st = s;
  for (let i = 0; i < 3; i++) st = C.withPoint(st, "B", { x: 280 + i, y: 230 });
  check("explored after three moves", st.explored && !s.explored);
  const isoc = { ...s, A: { x: 100, y: 220 }, B: { x: 300, y: 220 }, C: { x: 200, y: 60 } };
  const mi = C.compute(isoc);
  check("isosceles CA = CB: symmedian = median (S = M)", nearP(mi.S, mi.M, 1e-9));
}

done("sym-antiparallel");
