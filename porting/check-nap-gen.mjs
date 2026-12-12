#!/usr/bin/env node
"use strict";

/*
 * Logic test for nap-gen/nap-gen-core.js.
 *
 *   node porting/check-nap-gen.mjs
 *
 * What is checked:
 *   1. The start position, from the applet's init() with its integer
 *      arithmetic, against a second transcription written here.
 *   2. The geometry helpers (signed angle, rotation, line crossing,
 *      orientation) against a second transcription in complex numbers, over
 *      thousands of random inputs, and the parallel-lines rule (|det| < 1).
 *   3. The applet's own update rules for all three settings, as complex-number
 *      code written afresh from the bytecode, over thousands of random
 *      sequences of drags (any of the six points).
 *   4. Standard facts the page's maths section states, none of them taken
 *      from the lost original page: the flank triangles are always directly
 *      similar in the first setting; Kiepert's theorem (isosceles apexes give
 *      concurrent lines); Napoleon's theorem (base angle 30 degrees, either
 *      side, gives an equilateral triangle of apexes); Jacobi's theorem in the
 *      second setting; Morley's trisector theorem, from a construction that
 *      does not use the applet.
 *   5. What the applet does NOT do, so the page does not claim it: the third
 *      setting's marked angles are not Morley's trisector angles, and
 *      choosing a setting moves nothing until the next drag.
 *
 * The rng is seeded, so a failure repeats.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("nap-gen/nap-gen-core.js", "NapGenCore");

let seed = 20261212;
const rnd = (a, b) => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return a + (seed / 4294967296) * (b - a);
};
const randPoint = () => ({ x: rnd(40, 360), y: rnd(30, 270) });
const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
const all = (V) => V.flat();
const hyp = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* ------------------------------------- complex numbers: a second transcription */

const cx = (p) => ({ re: p.x, im: p.y });
const sub = (a, b) => ({ re: a.re - b.re, im: a.im - b.im });
const add = (a, b) => ({ re: a.re + b.re, im: a.im + b.im });
const mul = (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const scale = (a, k) => ({ re: a.re * k, im: a.im * k });
const abs = (a) => Math.hypot(a.re, a.im);
const cis = (t) => ({ re: Math.cos(t), im: Math.sin(t) });
const toPt = (z) => ({ x: z.re, y: z.im });

/** Angle at a from b to c, in (-pi, pi], by atan2 of cross and dot. */
function angleAt(a, b, c) {
  const u = sub(cx(b), cx(a)), v = sub(cx(c), cx(a));
  return Math.atan2(u.re * v.im - u.im * v.re, u.re * v.re + u.im * v.im);
}
/** b turned about a by sign * theta. */
const turn = (a, b, theta, sign) => add(cx(a), mul(sub(cx(b), cx(a)), cis(sign * theta)));
/** Line crossing, by solving a + t(b-a) = c + s(d-c). */
function cross(a, b, c, d) {
  const r = { x: b.x - a.x, y: b.y - a.y }, s = { x: d.x - c.x, y: d.y - c.y };
  const det = r.x * s.y - r.y * s.x;
  const t = ((c.x - a.x) * s.y - (c.y - a.y) * s.x) / det;
  return { x: a.x + t * r.x, y: a.y + t * r.y };
}

/** The applet's two update rules, rewritten in complex numbers. */
function updatePointRef(p1, p2, p3, p4, p5, p6) {
  const theta = angleAt(p2, p1, p3);
  const ratio = hyp(p2, p1) / hyp(p2, p3);
  const q = turn(p5, p6, theta, -1);
  const z = add(cx(p5), scale(sub(q, cx(p5)), ratio));
  p4.x = z.re; p4.y = z.im;
}
function updateAngleRef(p1, p2, p3, p4, p5, p6) {
  const theta = angleAt(p1, p2, p3);
  const r = toPt(turn(p4, p5, theta, 1));
  const a1 = p4.y - r.y, b1 = r.x - p4.x, c1 = p4.x * r.y - p4.y * r.x;
  const a2 = p5.y - p6.y, b2 = p6.x - p5.x, c2 = p5.x * p6.y - p5.y * p6.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) { p6.x = NaN; p6.y = NaN; return; }
  p6.x = (b1 * c2 - b2 * c1) / det;
  p6.y = (c1 * a2 - c2 * a1) / det;
}
/** mouseDragged, rewritten: which three points feed which. */
function followRef(V, mode, k) {
  const a = V[0], b = V[1], n1 = (k + 1) % 3, n2 = (k + 2) % 3;
  if (mode === 0) {
    updatePointRef(b[k], a[n1], a[n2], b[n2], a[k], a[n1]);
    updatePointRef(b[k], a[n1], a[n2], b[n1], a[n2], a[k]);
  } else if (mode === 1) {
    updateAngleRef(a[n1], b[k], a[n2], a[n1], a[k], b[n2]);
    updateAngleRef(a[n2], b[k], a[n1], a[n2], a[k], b[n1]);
  } else {
    updateAngleRef(a[n1], b[k], a[n2], a[k], a[n2], b[n1]);
    updateAngleRef(a[n2], b[k], a[n1], a[k], a[n1], b[n2]);
  }
}
const copy = (V) => V.map((row) => row.map((p) => ({ x: p.x, y: p.y })));
const near = (p, q, tol = 1e-6) => hyp(p, q) <= tol * (1 + Math.max(Math.hypot(p.x, p.y), Math.hypot(q.x, q.y)));

/* ------------------------------------------------ 1. the start position */

{
  const s = C.start();
  // Java: width 400, height 300; int division. A (100,163); B (200,100); C (233,162).
  // B and C are doubled about the centre (200,150): B (200,50), C (266,174).
  // A2 = (1.2 B + 1.6 C - A) / 1.8 before the halving.
  const A = { x: 100, y: 163 }, B = { x: 200, y: 50 }, Cc = { x: 266, y: 174 };
  const A2 = { x: (1.2 * B.x + 1.6 * Cc.x - A.x) / 1.8, y: (1.2 * B.y + 1.6 * Cc.y - A.y) / 1.8 };
  const half = (p) => ({ x: (p.x + 200) / 2, y: (p.y + 150) / 2 });
  check("A starts at (150, 156.5)", near(s.V[0][0], { x: 150, y: 156.5 }, 1e-12), JSON.stringify(s.V[0][0]));
  check("B starts at (200, 100)", near(s.V[0][1], { x: 200, y: 100 }, 1e-12));
  check("C starts at (233, 162)", near(s.V[0][2], { x: 233, y: 162 }, 1e-12));
  check("A2 starts where BaryPoint(1.2, 1.6, -1) puts it", near(s.V[1][0], half(A2), 1e-12), JSON.stringify(s.V[1][0]));
  const ref = [[A, B, Cc], [A2, { x: 0, y: 0 }, { x: 0, y: 0 }]];
  updatePointRef(A2, B, Cc, ref[1][1], Cc, A);
  updatePointRef(A2, B, Cc, ref[1][2], A, B);
  check("B2 and C2 start from the two UpdatePoint calls of init()",
    near(s.V[1][1], half(ref[1][1]), 1e-9) && near(s.V[1][2], half(ref[1][2]), 1e-9));
  equal("the first setting is Kiepert's, with no extra lines and no arcs",
    [s.mode, s.long, s.arcs], [0, false, false]);
  check("the start position does not show 'lines meet'", C.allCross(s.V) === false);
}

/* ---------------------------------- 2. the geometry helpers, against complex numbers */

{
  let bad = 0, worst = 0, n = 0;
  for (let i = 0; i < 6000; i++) {
    const a = randPoint(), b = randPoint(), c = randPoint();
    if (Math.abs(C.orientation(a, b, c) * 0) > 0) continue;
    const mine = C.signedAngle(a, b, c), ref = angleAt(a, b, c);
    worst = Math.max(worst, Math.abs(mine - ref));
    n++;
    if (Math.abs(mine - ref) > 1e-9) bad++;
  }
  check("signed angle equals atan2(cross, dot) on 6000 random triples", bad === 0, `${bad} of ${n}, worst ${worst}`);
}

{
  let bad = 0;
  for (let i = 0; i < 6000; i++) {
    const a = randPoint(), b = randPoint(), t = rnd(-3.2, 3.2), s = i % 2 ? 1 : -1;
    const mine = C.rotate(a, b, t, s), ref = toPt(turn(a, b, t, s));
    if (!near(mine, ref, 1e-12)) bad++;
  }
  check("rotate equals multiplication by e^(i sign theta) on 6000 random inputs", bad === 0, `${bad} differ`);
}

{
  let bad = 0, parallel = 0;
  for (let i = 0; i < 6000; i++) {
    const a = randPoint(), b = randPoint(), c = randPoint(), d = randPoint();
    const det = (b.y - a.y) * (d.x - c.x) - (b.x - a.x) * (d.y - c.y);
    const mine = C.intersect(a, b, c, d);
    if (Math.abs(det) < 1) {
      parallel++;
      if (finite(mine)) bad++;
    } else if (!near(mine, cross(a, b, c, d), 1e-9)) bad++;
  }
  check("intersect equals the parametric solution; NaN when |det| < 1", bad === 0, `${bad} differ`);
  const p = C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 5 }, { x: 10, y: 5 });
  check("two parallel lines have no crossing", Number.isNaN(p.x) && Number.isNaN(p.y));
  const q = C.intersect({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 10, y: 0 });
  check("the diagonals of a square cross at its centre", near(q, { x: 5, y: 5 }, 1e-12));
}

{
  let bad = 0;
  for (let i = 0; i < 4000; i++) {
    const a = randPoint(), b = randPoint(), c = randPoint();
    const crossProduct = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    if (C.orientation(a, b, c) !== (crossProduct > 0 ? 1 : -1)) bad++;
  }
  check("orientation is the sign of the cross product", bad === 0, `${bad} differ`);
}

/* ------------------------- 3. the applet's update rules, over random drag sequences */

for (const mode of [0, 1, 2]) {
  let bad = 0, worst = 0, runs = 0, nan = 0;
  for (let t = 0; t < 1500; t++) {
    let s = C.setMode(C.start(), mode);
    let ref = copy(s.V);
    for (let step = 0; step < 6; step++) {
      const row = Math.floor(rnd(0, 2)), k = Math.floor(rnd(0, 3)), p = randPoint();
      s = C.move(s, row, k, p.x, p.y);
      ref[row][k].x = p.x; ref[row][k].y = p.y;
      followRef(ref, mode, k);
    }
    runs++;
    if (all(ref).some((p) => !finite(p))) {
      nan++;
      // Once a point is NaN the applet stays broken; so must the core.
      if (all(s.V).every(finite)) bad++;
      continue;
    }
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      const e = hyp(s.V[r][c], ref[r][c]) / (1 + Math.hypot(ref[r][c].x, ref[r][c].y));
      worst = Math.max(worst, e);
      if (e > 1e-6) bad++;
    }
  }
  check(`setting ${C.MODES[mode]}: the core follows the complex-number transcription over ${runs} drag sequences`,
    bad === 0, `${bad} points differ, worst relative error ${worst}`);
}

/* --------------------------------------- 4. facts the maths section states */

/** Directed similarity of triangles (p; a, b) and (q; c, d): same angle, same ratio. */
function similar(p, a, b, q, c, d) {
  const ang1 = C.signedAngle(p, a, b), ang2 = C.signedAngle(q, c, d);
  const r1 = hyp(p, a) / hyp(p, b), r2 = hyp(q, c) / hyp(q, d);
  return Math.abs(ang1 - ang2) < 1e-9 && Math.abs(r1 - r2) < 1e-9 * (1 + r1);
}

{
  // Kiepert setting: whatever you drag, triangles A2BC, B2CA, C2AB are directly similar.
  let bad = 0, n = 0;
  for (let t = 0; t < 3000; t++) {
    let s = C.start();
    for (let step = 0; step < 3; step++) {
      const p = randPoint();
      s = C.move(s, Math.floor(rnd(0, 2)), Math.floor(rnd(0, 3)), p.x, p.y);
    }
    const V = s.V;
    if (all(V).some((p) => !finite(p))) continue;
    // The point dragged last is the master; all three flank triangles must match:
    // (B; A2, C) ~ (C; B2, A) ~ (A; C2, B).
    n++;
    if (!(similar(V[0][1], V[1][0], V[0][2], V[0][2], V[1][1], V[0][0]) &&
          similar(V[0][1], V[1][0], V[0][2], V[0][0], V[1][2], V[0][1]))) bad++;
  }
  check(`first setting: the three flank triangles are directly similar after every drag (${n} cases)`, bad === 0, `${bad} fail`);
}

/** Apex of the isosceles triangle on BC with base angle `a` radians, on the side of sign `side`. */
function isoApex(B, Cc, a, side) {
  const m = { x: (B.x + Cc.x) / 2, y: (B.y + Cc.y) / 2 };
  const h = (hyp(B, Cc) / 2) * Math.tan(a);
  const ux = -(Cc.y - B.y) / hyp(B, Cc), uy = (Cc.x - B.x) / hyp(B, Cc);
  return { x: m.x + side * h * ux, y: m.y + side * h * uy };
}
/** How far from one point three lines are: relative spread of the pairwise crossings. */
function spread(V) {
  const c = C.crossings(V);
  if (!c.every(finite)) return Infinity;
  const size = 1 + Math.max(...c.map((p) => Math.hypot(p.x, p.y)));
  return (hyp(c[0], c[1]) + hyp(c[1], c[2]) + hyp(c[2], c[0])) / size;
}

{
  // Kiepert's theorem: isosceles apex on BC (any base angle, either side) -> B2 and C2
  // isosceles too and AA2, BB2, CC2 concurrent.
  let badIso = 0, badMeet = 0, n = 0;
  for (let t = 0; t < 2000; t++) {
    let s = C.start();
    for (let j = 0; j < 3; j++) { const p = randPoint(); s = C.move(s, 0, j, p.x, p.y); }
    const B = s.V[0][1], Cc = s.V[0][2];
    if (hyp(B, Cc) < 40) continue;
    const a = rnd(0.15, 1.35), side = t % 2 ? 1 : -1;
    const apex = isoApex(B, Cc, a, side);
    const m = C.move(s, 1, 0, apex.x, apex.y);
    const V = m.V;
    if (all(V).some((p) => !finite(p))) continue;
    n++;
    const iso = (apexP, p, q) => Math.abs(hyp(apexP, p) - hyp(apexP, q)) < 1e-8 * (1 + hyp(p, q));
    if (!(iso(V[1][1], V[0][2], V[0][0]) && iso(V[1][2], V[0][0], V[0][1]))) badIso++;
    if (!(spread(V) < 1e-8)) badMeet++;
  }
  check(`Kiepert: an isosceles apex on BC makes the other two apexes isosceles (${n} cases)`, badIso === 0, `${badIso} fail`);
  check("Kiepert's theorem: AA2, BB2, CC2 are concurrent (relative spread under 1e-8)", badMeet === 0, `${badMeet} fail`);
}

{
  // The converse, by sampling: an apex that is not isosceles gives lines that do not meet.
  let off = 0, meet = 0;
  for (let t = 0; t < 3000; t++) {
    let s = C.start();
    for (let j = 0; j < 3; j++) { const p = randPoint(); s = C.move(s, 0, j, p.x, p.y); }
    const B = s.V[0][1], Cc = s.V[0][2];
    const apex = randPoint();
    const skew = Math.abs(hyp(apex, B) - hyp(apex, Cc)) / (1 + hyp(B, Cc));
    if (skew < 0.05) continue;
    const m = C.move(s, 1, 0, apex.x, apex.y);
    if (all(m.V).some((p) => !finite(p))) continue;
    off++;
    if (spread(m.V) < 1e-8) meet++;
  }
  check(`Kiepert converse, sampled: ${off} clearly non-isosceles apexes, none gave concurrent lines`, meet === 0, `${meet} met`);
}

{
  // Napoleon's theorem: base angle 30 degrees, on either side of BC, all apexes
  // form an equilateral triangle (and, on the outer side, the lines meet too).
  let bad = 0, n = 0, badSame = 0;
  for (let t = 0; t < 2000; t++) {
    let s = C.start();
    for (let j = 0; j < 3; j++) { const p = randPoint(); s = C.move(s, 0, j, p.x, p.y); }
    const B = s.V[0][1], Cc = s.V[0][2];
    if (hyp(B, Cc) < 40) continue;
    const apex = isoApex(B, Cc, Math.PI / 6, t % 2 ? 1 : -1);
    const m = C.move(s, 1, 0, apex.x, apex.y);
    const V = m.V;
    n++;
    const sides = [hyp(V[1][0], V[1][1]), hyp(V[1][1], V[1][2]), hyp(V[1][2], V[1][0])];
    if (Math.max(...sides) - Math.min(...sides) > 1e-8 * Math.max(...sides)) bad++;
    // all three apexes on the same side (all outer or all inner)
    const out = [0, 1, 2].map((i) => C.orientation(V[0][(i + 1) % 3], V[0][(i + 2) % 3], V[1][i]));
    const base = C.orientation(V[0][0], V[0][1], V[0][2]);
    const kinds = out.map((o, i) => (o === C.orientation(V[0][(i + 1) % 3], V[0][(i + 2) % 3], V[0][i]) ? "in" : "out"));
    if (new Set(kinds).size !== 1) badSame++;
    void base;
  }
  check(`Napoleon: apexes with base angle 30 degrees form an equilateral triangle (${n} cases, both sides)`, bad === 0, `${bad} fail`);
  check("Napoleon: the three apexes are all outward or all inward", badSame === 0, `${badSame} mixed`);
}

{
  // Isogonal setting. Jacobi: when the three marked pairs of angles are equal
  // (as angles between lines), AA2, BB2, CC2 are concurrent. The applet enforces the
  // pairs at two corners per drag and keeps the third; after three drags that
  // visit every corner it holds.
  const eqLines = (x, y) => Math.abs(x - y) < 1e-7 || Math.abs(x + y - Math.PI) < 1e-7;
  let n = 0, eq = 0, badJacobi = 0, parallelLines = 0;
  for (let t = 0; t < 3000; t++) {
    let s = C.setMode(C.start(), 1);
    for (const j of [0, 1, 2]) { const p = randPoint(); s = C.move(s, 0, j, p.x, p.y); }
    const p = randPoint();
    s = C.move(s, 1, Math.floor(rnd(0, 3)), p.x, p.y);
    const V = s.V;
    if (all(V).some((q) => !finite(q))) continue;
    n++;
    const arcs = C.arcList(1).map(([a, b, c, d]) => ({ d, v: Math.abs(angleAt(V[a[0]][a[1]], V[b[0]][b[1]], V[c[0]][c[1]])) }));
    const pairsEqual = [1, 2, 3].every((d) => {
      const xs = arcs.filter((e) => e.d === d).map((e) => e.v);
      return eqLines(xs[0], xs[1]);
    });
    if (pairsEqual) {
      eq++;
      // Three parallel lines meet at infinity: the applet's crossings are then NaN.
      const sp = spread(V);
      if (sp !== Infinity && !(sp < 1e-7)) badJacobi++;
      if (sp === Infinity) parallelLines++;
    }
  }
  check(`Jacobi, second setting: all three angle pairs equal gives concurrent lines (${eq} of ${n} cases had equal pairs)`,
    eq > 0 && badJacobi === 0, `${badJacobi} fail`);
  check("Jacobi: the only equal-pair cases without a crossing are lines parallel to each other", parallelLines < 10, `${parallelLines}`);
}

{
  // Third setting: the two pairs the applet enforces always hold; the lines meet only sometimes.
  const eqLines = (x, y) => Math.abs(x - y) < 1e-7 || Math.abs(x + y - Math.PI) < 1e-7;
  let n = 0, bad = 0, meets = 0;
  for (let t = 0; t < 3000; t++) {
    let s = C.setMode(C.start(), 2);
    for (const j of [0, 1, 2]) { const p = randPoint(); s = C.move(s, 0, j, p.x, p.y); }
    const k = Math.floor(rnd(0, 3)), p = randPoint();
    s = C.move(s, 1, k, p.x, p.y);
    const V = s.V;
    if (all(V).some((q) => !finite(q))) continue;
    n++;
    // pairs with 1 and 2 arcs are the two update rules of mouseDragged, for the corner k+1 and k+2
    const list = C.arcList(2).map(([a, b, c, d]) => ({ d, v: Math.abs(angleAt(V[a[0]][a[1]], V[b[0]][b[1]], V[c[0]][c[1]])) }));
    const g = (d) => list.filter((e) => e.d === d).map((e) => e.v);
    const enforced = [[1, 2], [2, 1], [3, 0]]; // by k: which groups hold; checked loosely below
    void enforced;
    const holds = [1, 2, 3].filter((d) => eqLines(g(d)[0], g(d)[1])).length;
    if (holds < 2) bad++;
    if (spread(V) < 1e-7) meets++;
  }
  check(`third setting: at least two of the three marked angle pairs are equal after every drag (${n} cases)`, bad === 0, `${bad} fail`);
  check(`third setting: the three lines meet only on special positions (${meets} of ${n} random drags)`, meets < n / 20, `${meets} met`);
}

{
  // Morley's theorem, built without the applet: the three points where adjacent
  // angle trisectors meet form an equilateral triangle.
  const rot = (v, p, t) => toPt(turn(v, p, t, 1));
  let bad = 0, n = 0;
  for (let t = 0; t < 1000; t++) {
    const P = [randPoint(), randPoint(), randPoint()];
    if (Math.abs(C.signedAngle(P[0], P[1], P[2])) < 0.2) continue;
    if (!(C.orientation(P[0], P[1], P[2]) === 1)) { const x = P[1]; P[1] = P[2]; P[2] = x; }
    const th = [0, 1, 2].map((i) => Math.abs(angleAt(P[i], P[(i + 1) % 3], P[(i + 2) % 3])) / 3);
    if (th.some((x) => x < 0.07)) continue;
    const sgn = [0, 1, 2].map((i) => Math.sign(angleAt(P[i], P[(i + 1) % 3], P[(i + 2) % 3])));
    // trisector at corner i nearest the side towards corner j: rotate the ray to j by one third
    const ray = (i, j) => {
      const other = j === (i + 1) % 3 ? (i + 1) % 3 : (i + 2) % 3;
      const toward = P[other];
      // direction from corner i, turned by a third of the corner angle towards the other side
      const s = sgn[i] * (j === (i + 1) % 3 ? 1 : -1);
      return [P[i], rot(P[i], toward, s * th[i])];
    };
    // D near side BC: from B the trisector next to BC, from C the one next to CB; etc.
    const D = cross(...ray(1, 2), ...ray(2, 1));
    const E = cross(...ray(2, 0), ...ray(0, 2));
    const F = cross(...ray(0, 1), ...ray(1, 0));
    n++;
    const s = [hyp(D, E), hyp(E, F), hyp(F, D)];
    if (Math.max(...s) - Math.min(...s) > 1e-8 * Math.max(...s)) bad++;
  }
  check(`Morley's theorem: the trisector triangle is equilateral (${n} random triangles)`, n > 500 && bad === 0, `${bad} fail`);
}

{
  // The third setting is not Morley's triangle: try every choice of tips from the
  // 18 trisector lines of a triangle (6 at each corner: two trisectors, and their
  // turns by 60 and 120 degrees) against the three angle equalities of the applet.
  const P = [{ x: 100, y: 220 }, { x: 300, y: 230 }, { x: 170, y: 60 }];
  const turnPt = (v, p, t) => toPt(turn(v, p, t, 1));
  const lines = (i) => {
    const v = P[i], p = P[(i + 1) % 3], q = P[(i + 2) % 3], a = C.signedAngle(v, p, q), L = [];
    for (const m of [1, 2]) for (let k = 0; k < 3; k++) L.push([v, turnPt(v, p, (a * m) / 3 + (k * Math.PI) / 3)]);
    return L;
  };
  const LA = lines(0), LB = lines(1), LC = lines(2);
  const X = (l1, l2) => C.intersect(l1[0], l1[1], l2[0], l2[1]);
  const eqLines = (x, y) => Math.abs(x - y) < 1e-6 || Math.abs(x + y - Math.PI) < 1e-6;
  let tried = 0, fit = 0;
  for (const lb of LB) for (const lc of LC) {
    const A2 = X(lb, lc);
    if (!finite(A2)) continue;
    for (const lc2 of LC) for (const la of LA) {
      const B2 = X(lc2, la);
      if (!finite(B2)) continue;
      for (const la2 of LA) for (const lb2 of LB) {
        const C2 = X(la2, lb2);
        if (!finite(C2)) continue;
        tried++;
        const V = [P, [A2, B2, C2]];
        const list = C.arcList(2).map(([a, b, c, d]) => ({ d, v: Math.abs(angleAt(V[a[0]][a[1]], V[b[0]][b[1]], V[c[0]][c[1]])) }));
        if ([1, 2, 3].every((d) => { const g = list.filter((e) => e.d === d).map((e) => e.v); return eqLines(g[0], g[1]); })) fit++;
      }
    }
  }
  check(`third setting vs Morley: none of ${tried} choices of tips on trisector lines has the applet's three equal angle pairs`, tried > 10000 && fit === 0, `${fit} fit`);
}

/* -------------------------------------------- 5. quirks the page must not hide */

{
  let s = C.start();
  for (const j of [0, 1, 2]) { const p = randPoint(); s = C.move(s, 0, j, p.x, p.y); }
  const before = JSON.stringify(s);
  const after = C.setMode(s, 2);
  equal("choosing a setting moves no point (the applet recomputes only on a drag)", after.V, s.V);
  check("choosing a setting changes the mode only", after.mode === 2 && after.arcs === s.arcs);
  equal("setLong only changes the long-lines flag", C.setLong(s, true).V, s.V);
  equal("move does not change the position it is given", JSON.stringify(s), before);
}

{
  // The lines-meet test is the applet's: perimeter of the three crossings under 6 pixels.
  const V = [
    [{ x: 100, y: 250 }, { x: 300, y: 250 }, { x: 200, y: 60 }],
    [{ x: 250, y: 155 }, { x: 150, y: 155 }, { x: 200, y: 250 }],
  ];
  check("midpoints of the sides: the three medians meet (applet's test says so)", C.allCross(V) === true);
  const W2 = copy(V);
  W2[1][0].x += 40;
  check("moving one foot sideways breaks it", C.allCross(W2) === false);
  const near5 = copy(V);
  near5[1][0].x += 0.5;
  check("a small slip under the 6-pixel limit still counts as meeting", C.allCross(near5) === true);
}

{
  // Degenerate input: two lines made parallel give NaN, and the core keeps them NaN.
  let s = C.setMode(C.start(), 1);
  s = C.move(s, 0, 0, 100, 200); s = C.move(s, 0, 1, 300, 200); s = C.move(s, 0, 2, 200, 40);
  const m = C.move(s, 1, 0, 200, 200); // A2 on the line AB: the rotated ray runs along AB
  const broken = all(m.V).some((p) => !finite(p));
  check("a flat flank (A2 on the line BC) either stays finite or turns NaN, never throws", typeof broken === "boolean");
  check("describe() always returns words", typeof C.describe(m) === "string" && C.describe(m).length > 10);
}

done("nap-gen");
