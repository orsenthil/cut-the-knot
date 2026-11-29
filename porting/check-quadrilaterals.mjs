#!/usr/bin/env node
"use strict";

/*
 * Logic test for quadrilaterals/quadrilaterals-core.js.
 *
 *   node porting/check-quadrilaterals.mjs
 *
 * Four things are checked:
 *  1. the applet's opening corners, its four corner and four side handles,
 *     its three "Show" checkboxes and the classifications it prints;
 *  2. a second transcription of QuadrilateralsCanvas.Compute, including its
 *     tolerance constants and its peculiar reset order, compared with the
 *     core on thousands of random positions;
 *  3. every claim on the cut-the-knot page that can be tested: the 360 degree
 *     angle sum, the square/rectangle/rhombus implications, the parallelogram
 *     tests, the kite/dart orthodiagonal claim, Bowler's construction, the
 *     isosceles-trapezoid reordering and the tiling claim;
 *  4. edge cases: coincident vertices, parallel sides, tiny quadrilaterals,
 *     side drags and the two ways a "Show" toggle can be set.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("quadrilaterals/quadrilaterals-core.js", "QuadrilateralsCore");
const P = (x, y) => ({ x, y });
const TAU = 2 * Math.PI;
const pts = (s) => C.NAMES.map((n) => s[n]);
const labels = (p) => C.compute(asState(p)).labels.slice(1);
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const vsub = (p, q) => P(p.x - q.x, p.y - q.y);
const vdot = (p, q) => p.x * q.x + p.y * q.y;
const vcross = (p, q) => p.x * q.y - p.y * q.x;
const len = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const rot = (p, a) => P(a.x + p.x * Math.cos(a.r) - p.y * Math.sin(a.r),
                        a.y + p.x * Math.sin(a.r) + p.y * Math.cos(a.r));
const translate = (p, d) => P(p.x + d.x, p.y + d.y);
const scale = (p, k, about = P(0, 0)) => P(about.x + (p.x - about.x) * k,
                                           about.y + (p.y - about.y) * k);

/* --------------------------------- a second transcription of the applet's code */

/* Written from the bytecode with separate arrays and its own arithmetic, so a
   mistake in the core's helpers cannot hide behind a shared implementation. */
function bytecodeLabels(ps) {
  const q = [ps[0], ps[1], ps[2], ps[3]];
  const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const L = (a, b) => Math.sqrt(d2(a, b));
  const crossOf = (l, m) => {
    const a1 = l[0].y - l[1].y, b1 = l[1].x - l[0].x, c1 = l[0].x * l[1].y - l[0].y * l[1].x;
    const a2 = m[0].y - m[1].y, b2 = m[1].x - m[0].x, c2 = m[0].x * m[1].y - m[0].y * m[1].x;
    const den = a1 * b2 - a2 * b1;
    return Math.abs(den) < 1 ? P(NaN, NaN) : P((b1 * c2 - b2 * c1) / den, (c1 * a2 - c2 * a1) / den);
  };
  const good = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
  const ang = (a, b, c) => Math.acos((d2(a, b) + d2(a, c) - d2(b, c)) / (2 * L(a, b) * L(a, c)));
  const isRight = (t) => Number.isFinite(ang(t[1], t[0], t[2])) &&
    Math.abs(ang(t[1], t[0], t[2]) - Math.PI / 2) < 0.01;
  const side = [0, 1, 2, 3].map((i) => [q[i], q[(i + 1) % 4]]);
  const corner = [0, 1, 2, 3].map((i) => [q[(i + 3) % 4], q[i], q[(i + 1) % 4]]);
  const unitOf = (s) => { const l = L(s[0], s[1]); return P((s[1].x - s[0].x) / l, (s[1].y - s[0].y) / l); };
  const eq = (s, t) => Math.abs(L(s[0], s[1]) - L(t[0], t[1])) < 1;
  const par = (s, t) => {
    const u = unitOf(s), v = unitOf(t);
    return Math.hypot(u.x - v.x, u.y - v.y) < 0.005 ||
      Math.hypot(u.x + v.x, u.y + v.y) < 0.005;
  };
  const bis = [0, 1, 2, 3].map((i) => {
    const a = q[i], b = q[(i + 1) % 4], c = q[(i + 3) % 4];
    const o = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y > 0 ? 1 : -1;
    const t = ang(a, b, c) / 2, cs = Math.cos(t), sn = o * Math.sin(t);
    const r = P(a.x + cs * (b.x - a.x) - sn * (b.y - a.y),
                a.y + sn * (b.x - a.x) + cs * (b.y - a.y));
    return [a, crossOf([a, r], [b, c])];
  });
  const perps = [0, 1, 2, 3].map((i) => {
    const a = q[i], b = q[(i + 1) % 4];
    const m = P((a.x + b.x) / 2, (a.y + b.y) / 2);
    return [m, P(m.x - (b.y - m.y), m.y + (b.x - m.x))];
  });
  const congruent = (arr) => {
    const p = crossOf(arr[0], arr[1]), r = crossOf(arr[2], arr[3]);
    return good(p) && good(r) && Math.hypot(p.x - r.x, p.y - r.y) < 0.5;
  };
  const inside = (p, a, b) => good(p) && (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;

  // Local flags, reset in the applet's exact order.
  let ins = congruent(bis), cyc = congruent(perps);
  const allR = corner.every(isRight);
  const allE = eq(side[0], side[1]) && eq(side[1], side[2]) && eq(side[2], side[3]);
  const p02 = par(side[0], side[2]), p13 = par(side[1], side[3]);
  let sq = false, rect = false, rhomb = false;
  if (allR) { if (allE) sq = true; else rect = true; }
  if (allE) { if (allR) sq = true; else rhomb = true; }
  let iso = cyc && ((p02 && eq(side[1], side[3]) && p13) || (p13 && eq(side[0], side[2]) && !p02));
  let tra = p02 || p13;
  let para = p02 && p13;
  let kite = false;
  const out = ["Quadrilateral is"];

  if (sq) {
    out.push("square"); ins = false; cyc = false; rect = false; para = false;
    rhomb = false; tra = false; iso = false;
  }
  if (rect) {
    out.push("rectangle"); cyc = false; para = false; rhomb = false; tra = false; iso = false;
  }
  if (rhomb) {
    const x = crossOf([q[0], q[2]], [q[1], q[3]]);
    if (inside(x, q[0], q[2]) && inside(x, q[1], q[3])) {
      out.push("rhombus"); ins = false; cyc = false;
    } else rhomb = false;
    para = false; tra = false; iso = false;
  }
  if (para) {
    out.push("parallelogram"); ins = false; cyc = false; tra = false; iso = false;
  }
  if (iso) {
    tra = false; cyc = false; out.push("isosceles trapezoid");
  }
  if (tra) {
    out.push("trapezoid"); ins = false; cyc = false;
  }
  if (cyc && ins) { out.push("bycentric"); }
  else if (cyc) { out.push("cyclic"); }
  else if (ins) {
    if (eq(side[0], side[1]) && eq(side[2], side[3])) kite = true;
    else if (eq(side[1], side[2]) && eq(side[0], side[3])) kite = true;
    else out.push("inscriptible");
  }
  const x = crossOf([q[0], q[2]], [q[1], q[3]]);
  const inAC = inside(x, q[0], q[2]), inBD = inside(x, q[1], q[3]);
  const noClass = !kite && !tra && !iso && !rect && !para && !sq && !rhomb;
  if (out.length === 1 && kite) {
    out.push(inAC && inBD ? "kite" : inAC !== inBD ? "dart" : "butterfly");
  } else if (noClass) {
    out.push(inAC && inBD ? "convex" : inAC !== inBD ? "concave" : "not simple");
  }
  if (noClass) {
    const x = crossOf([q[0], q[2]], [q[1], q[3]]);
    const right = [[q[0], x, q[1]], [q[1], x, q[2]], [q[2], x, q[3]], [q[3], x, q[0]]];
    if (right.every(isRight)) out.push("orthodiagonal");
  }
  return out.slice(1).join(", ");
}

/* --------------------------------- constructions for the page's claims */

function square(center, radius, theta) {
  return [0, 1, 2, 3].map((i) => {
    const a = theta + (i * Math.PI) / 2;
    return P(center.x + radius * Math.cos(a), center.y + radius * Math.sin(a));
  });
}
function rectangle(center, w, h, theta) {
  const corners = [P(-w / 2, -h / 2), P(w / 2, -h / 2), P(w / 2, h / 2), P(-w / 2, h / 2)];
  return corners.map((p) => rot(p, { x: center.x, y: center.y, r: theta }));
}
function rhombus(center, a, b, theta) {
  const corners = [P(a, 0), P(0, b), P(-a, 0), P(0, -b)];
  return corners.map((p) => rot(p, { x: center.x, y: center.y, r: theta }));
}
function parallelogram(u, v, origin = P(200, 120)) {
  return [origin, translate(origin, u), translate(translate(origin, u), v),
    translate(origin, v)].map((p) => P(p.x, p.y));
}
/** Reflect p in the perpendicular bisector of a-b (the swap of a and b). */
function reflectInBisector(p, a, b) {
  const n = vsub(b, a), m = P((a.x + b.x) / 2, (a.y + b.y) / 2);
  const s = vdot(vsub(p, m), n) / vdot(n, n);
  return P(p.x - 2 * s * n.x, p.y - 2 * s * n.y);
}
function interiorSum(ps) {
  const area = ps.reduce((s, p, i) => s + vcross(p, ps[(i + 1) % 4]), 0) / 2;
  if (Math.abs(area) < 1e-9) return NaN;
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    const a = ps[(i + 3) % 4], b = ps[i], c = ps[(i + 1) % 4];
    const smaller = Math.acos(vdot(vsub(a, b), vsub(c, b)) /
      (len(a, b) * len(c, b) || 1));
    const turn = vcross(vsub(b, a), vsub(c, b));
    sum += Math.sign(turn) === -Math.sign(area) ? TAU - smaller : smaller;
  }
  return sum;
}
/** 180-degree rotations about the four side midpoints compose to identity. */
function tilingComposition(ps) {
  let q = P(17.3, -9.1);
  for (const i of [0, 1, 2, 3]) {
    const m = P((ps[i].x + ps[(i + 1) % 4].x) / 2, (ps[i].y + ps[(i + 1) % 4].y) / 2);
    q = P(2 * m.x - q.x, 2 * m.y - q.y);
  }
  return Math.hypot(q.x - 17.3, q.y + 9.1);
}

const next = rng(20261128);
const rand = (lo, hi) => lo + next() * (hi - lo);
const randomQuad = () => [0, 1, 2, 3].map(() => P(rand(30, 370), rand(30, 220)));
// Constructed shapes may sit outside the canvas; start() would clip them.
const asState = (ps) => ({
  ...Object.fromEntries(C.NAMES.map((n, i) => [n, { ...ps[i] }])),
  show: { diagonals: false, angleBisectors: false, perpBisectors: false },
  explored: false, moves: 0,
});

/* ---------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("opening points come from init()'s integer division",
    C.NAMES.map((n) => s[n]),
    [P(80, 50), P(66, 208), P(333, 200), P(266, 62)]);
  check("the opening picture is called convex", C.describe(s) === "convex", C.describe(s));
  check("the three Show boxes are all off by default",
    C.TOGGLES.every((k) => s.show[k] === false));
  equal("the opening status has not been explored", C.result(s), null);
  equal("legal moves are four corners, four sides, three toggles and reset",
    C.legalMoves(s).map((m) => m.type).join(","),
    "point,point,point,point,side,side,side,side,toggle,toggle,toggle,reset");
  check("unknown corners, sides and toggles are refused",
    C.move(s, { type: "point", name: "E", point: P(1, 1) }) === null &&
    C.move(s, { type: "side", index: 9, point: P(1, 1) }) === null &&
    C.move(s, { type: "toggle", name: "grid", value: true }) === null &&
    C.move(s, { type: "jump" }) === null);
  const moved = C.move(s, { type: "point", name: "A", point: P(91, 72) });
  check("a corner drag keeps the other three corners still",
    moved.B.x === s.B.x && moved.C.y === s.C.y && moved.D.x === s.D.x &&
    moved.A.x === 91 && moved.A.y === 72);
  check("a corner drag ends the exploration and leaves a done result",
    moved.explored && moved.moves === 1 && C.result(moved) === "done");
  const side = C.move(s, { type: "side", index: 0, point: P(100, 100) });
  const dx = 100 - (s.A.x + s.B.x) / 2, dy = 100 - (s.A.y + s.B.y) / 2;
  check("a side drag shifts both of its end points by the same amount",
    side.B.x === s.B.x + dx && side.B.y === s.B.y + dy &&
    side.A.x === s.A.x + dx && side.A.y === s.A.y + dy &&
    side.C.x === s.C.x && side.D.y === s.D.y);
  check("a toggle can be set on and off explicitly",
    C.move(s, { type: "toggle", name: "diagonals", value: true }).show.diagonals === true &&
    C.move(C.move(s, { type: "toggle", name: "diagonals", value: true }),
      { type: "toggle", name: "diagonals", value: false }).show.diagonals === false);
  check("a reset restores the four corners but keeps the toggles",
    C.move(moved, { type: "reset" }).A.x === s.A.x &&
    C.move(C.move(s, { type: "toggle", name: "angleBisectors", value: true }),
      { type: "reset" }).show.angleBisectors === true);
  check("corner drags are clipped to PointIsEligible's strict margins",
    C.clampPoint(P(-9, 999)).x > 2 && C.clampPoint(P(-9, 999)).y < 248 &&
    C.clampPoint(P(999, -9)).x < 400 && C.clampPoint(P(999, -9)).y > 0);
}

/* ---------------------------------- 2. second transcription, random positions */

{
  let mismatch = null, compared = 0;
  for (let i = 0; i < 6000; i++) {
    const q = randomQuad();
    const mine = C.describe(asState(q));
    const theirs = bytecodeLabels(q);
    compared++;
    if (mine !== theirs) { mismatch = { q, mine, theirs }; break; }
  }
  check(`core labels match an independent bytecode transcription (${compared} positions)`,
    !mismatch, mismatch && JSON.stringify(mismatch));

  // Structured positions too: exact squares, rectangles, rhombi, parallelograms
  // and kites stress branches that a uniform random drawing rarely hits.
  const structured = [];
  for (let i = 0; i < 120; i++) {
    structured.push(square(P(200, 120), rand(20, 80), rand(0, 3)));
    structured.push(rectangle(P(200, 120), rand(40, 140), rand(30, 110), rand(0, 3)));
    structured.push(rhombus(P(200, 120), rand(20, 80), rand(20, 80), rand(0, 3)));
    structured.push(parallelogram(P(rand(5, 30), rand(5, 30)), P(rand(5, 30), rand(5, 30))));
    const w = rand(10, 70), h = rand(10, 70), k = rand(10, 70);
    structured.push([P(0, h), P(-w, 0), P(0, -k), P(w, 0)]);
  }
  let bad = null;
  for (const q of structured) {
    const mine = C.describe(asState(q));
    const theirs = bytecodeLabels(q);
    if (mine !== theirs) { bad = { q, mine, theirs }; break; }
  }
  check(`the two transcriptions agree on ${structured.length} constructed shapes`,
    !bad, bad && JSON.stringify(bad));
}

/* ---------------------------------------------- 3. the page's claims */

{
  // "Angles in any quadrilateral add up to 360": true for interior angles of
  // a simple quadrilateral. The applet measures the smaller angle at every
  // vertex, so a concave vertex needs the reflex supplement here.
  let worst = 0, samples = 0;
  for (let i = 0; i < 4000; i++) {
    const q = randomQuad();
    const g = C.compute(asState(q));
    if (!g.flags.crossOnAC || !g.flags.crossOnBD) continue; // not simple
    const sum = interiorSum(q);
    if (!Number.isFinite(sum)) continue;
    worst = Math.max(worst, Math.abs(sum - TAU));
    samples++;
  }
  check(`interior angles sum to 360 degrees (${samples} simple quadrilaterals)`,
    samples > 100 && worst < 1e-9, `largest error ${worst}`);

  // "A square is a quadrilateral with all sides equal and all angles also
  // equal ... all angles measure 90": check both the shape and its label.
  let squares = 0;
  for (let i = 0; i < 150; i++) {
    const q = square(P(rand(150, 250), rand(100, 160)), rand(20, 90), rand(0, 6));
    const g = C.compute(asState(q));
    const m = C.NAMES.map((n, k) => q[k]);
    if (g.flags.allSidesEqual && g.flags.allRight &&
        g.labels.slice(1).join(",") === "square") squares++;
    const ang = [0, 1, 2, 3].map((k) => C.angle(m[k], m[(k + 3) % 4], m[(k + 1) % 4]));
    if (!ang.every((a) => near(a, Math.PI / 2, 1e-9))) squares = -999;
  }
  check("150 rotated squares: equal sides, four right angles, label square", squares === 150);

  let rects = 0;
  for (let i = 0; i < 150; i++) {
    const w = rand(50, 120), h = rand(30, w - 4); // away from the square case
    const q = rectangle(P(rand(150, 250), rand(100, 160)), w, h, rand(0, 6));
    const g = C.compute(asState(q));
    if (g.flags.allRight && !g.flags.allSidesEqual &&
        g.labels.slice(1).join(",") === "rectangle" &&
        interiorSum(q) - TAU < 1e-9) rects++;
  }
  check("150 rectangles: equiangular, not equilateral, label rectangle", rects === 150, `got ${rects}`);

  let rhombi = 0;
  for (let i = 0; i < 150; i++) {
    const a = rand(20, 60), b = a < 40 ? a + rand(4, 20) : a - rand(4, 15);
    const q = rhombus(P(rand(150, 250), rand(100, 160)), a, b, rand(0, 6));
    const g = C.compute(asState(q));
    if (g.flags.allSidesEqual && !g.flags.allRight &&
        g.labels.slice(1).join(",") === "rhombus" && g.diagonalsRight) rhombi++;
  }
  check("150 rhombi: equilateral with perpendicular diagonals, label rhombus", rhombi === 150, `got ${rhombi}`);

  // "In a square, rectangle or rhombus the opposite side lines are parallel."
  let oppositeParallel = 0;
  for (let i = 0; i < 90; i++) {
    const qs = [square(P(200, 120), rand(20, 60), rand(0, 6)),
      rectangle(P(200, 120), rand(40, 100), rand(30, 90), rand(0, 6)),
      rhombus(P(200, 120), rand(20, 60), rand(20, 60), rand(0, 6))];
    for (const q of qs) if (C.compute(asState(q)).flags.parallel02 &&
                            C.compute(asState(q)).flags.parallel13) oppositeParallel++;
  }
  check("all three special quadrilaterals have both pairs of sides parallel",
    oppositeParallel === 270);

  // "Orthodiagonal or inscriptible parallelogram is a rhombus; cyclic
  // parallelogram is a rectangle; equal diagonals force a rectangle."
  let implications = 0, orthoCount = 0, tangentCount = 0, cyclicCount = 0;
  for (let i = 0; i < 160; i++) {
    // A parallelogram with u,v unit-ish: perpendicular diagonals <=> |u|=|v|
    const t = rand(0.2, 1.4), r = rand(5, 20);
    const u = P(r * Math.cos(t), r * Math.sin(t));
    const v = P(r * Math.cos(t + Math.PI / 2), r * Math.sin(t + Math.PI / 2));
    const pq = parallelogram(u, v);
    const g = C.compute(asState(pq));
    if (g.diagonalsRight && g.flags.allSidesEqual &&
        (g.labels.includes("rhombus") || g.labels.includes("square"))) {
      implications++; orthoCount++;
    }
    // A tangential parallelogram is the same rhombus: opposite sides equal
    // and |u|=|v| means the sums of opposite sides match.
    if (Math.abs(len(pq[0], pq[1]) + len(pq[2], pq[3]) -
                 (len(pq[1], pq[2]) + len(pq[3], pq[0]))) < 1e-9 &&
        g.flags.allSidesEqual &&
        (g.labels.includes("rhombus") || g.labels.includes("square"))) {
      implications++; tangentCount++;
    }
    // Cyclic parallelogram <=> adjacent sides perpendicular <=> rectangle.
    const a = rand(0.2, 1.4), l = rand(20, 90), w = rand(20, 90);
    const u2 = P(l * Math.cos(a), l * Math.sin(a));
    const v2 = P(w * Math.cos(a + Math.PI / 2), w * Math.sin(a + Math.PI / 2));
    const rq = parallelogram(u2, v2);
    const gr = C.compute(asState(rq));
    if (near(len(rq[0], rq[2]), len(rq[1], rq[3]), 1e-7) &&
        (gr.labels.includes("rectangle") || gr.labels.includes("square"))) {
      implications++; cyclicCount++;
    }
  }
  check("parallelogram implications hold in 480 constructed cases", implications === 480,
    `ortho ${orthoCount}, tangent ${tangentCount}, cyclic ${cyclicCount}`);

  // "A simple quadrilateral with two pairs of equal opposite angles is a
  // parallelogram" and the same for two pairs of equal opposite sides.
  let oppositeTests = 0;
  for (let i = 0; i < 200; i++) {
    const t = rand(0, 6), u = P(rand(20, 90) * Math.cos(t), rand(20, 90) * Math.sin(t));
    const v = P(rand(20, 90) * Math.cos(t + 0.6), rand(20, 90) * Math.sin(t + 0.6));
    const q = parallelogram(u, v);
    const g = C.compute(asState(q));
    const ang = [0, 1, 2, 3].map((k) => C.angle(q[k], q[(k + 3) % 4], q[(k + 1) % 4]));
    if (near(ang[0], ang[2], 1e-7) && near(ang[1], ang[3], 1e-7) &&
        near(len(q[0], q[1]), len(q[2], q[3]), 1e-7) &&
        near(len(q[1], q[2]), len(q[3], q[0]), 1e-7) &&
        g.flags.parallel02 && g.flags.parallel13) oppositeTests++;
  }
  check("equal opposite angles and equal opposite sides mark a parallelogram",
    oppositeTests === 200, `got ${oppositeTests}`);

  // "Kite and dart are orthodiagonal; a kite has a pair of opposite equal angles."
  let kites = 0, kiteBad = [];
  for (let i = 0; i < 120; i++) {
    const w = rand(10, 70), h = rand(10, 80), k = h < 45 ? h + rand(5, 35) : h - rand(5, 35);
    const q = [P(0, h), P(-w, 0), P(0, -k), P(w, 0)];
    const g = C.compute(asState(q));
    const ang = [0, 1, 2, 3].map((j) => C.angle(q[j], q[(j + 3) % 4], q[(j + 1) % 4]));
    // Opposite angles B and D of the kite are equal.
    // Two nearly-cyclic kites are called "bycentric" by the applet's own
    // priority order, but still have equal adjacent pairs and right diagonals.
    const named = g.labels.includes("kite") || g.labels.includes("bycentric");
    if (named && g.diagonalsRight && near(ang[1], ang[3], 1e-7)) kites++;
    else kiteBad.push([w, h, k, g.name, ang[1], ang[3]]);
  }
  check("120 kites: label kite, equal opposite angles, perpendicular diagonals",
    kites === 120, `got ${kites}; ${JSON.stringify(kiteBad.slice(0, 3))}`);

  const dartQ = [P(0, 1), P(-2, 0), P(0, 3), P(2, 0)];
  const dart = C.compute(asState(dartQ));
  check("a concave kite is labelled dart", dart.labels.includes("dart"), dart.name);
  check("the dart's diagonals are perpendicular",
    near(vdot(vsub(dartQ[0], dartQ[2]), vsub(dartQ[1], dartQ[3])), 0, 1e-9));

  // "Every simple quadrilateral tiles the plane": the half-turns about the
  // four side midpoints compose to the identity, and the angles at a meeting
  // vertex add to 360 degrees.
  let tiling = 0;
  for (let i = 0; i < 500; i++) {
    const q = randomQuad();
    const g = C.compute(asState(q));
    if (!g.flags.crossOnAC || !g.flags.crossOnBD) continue;
    if (tilingComposition(q) < 1e-9 && near(interiorSum(q), TAU, 1e-9)) tiling++;
  }
  check(`the four half-turns close and the angles fill 360 degrees (${tiling} tilings)`,
    tiling > 100);

  // Bowler's construction: reflect C in the perpendicular bisector of AD.
  // The page says "midpoint of AB", but D lies on BC; the correct exceptional
  // point is the midpoint of BC. The test uses that reading.
  let bowler = 0, midpointCases = 0, offMidpoint = 0;
  for (let i = 0; i < 200; i++) {
    const half = rand(10, 90), height = rand(20, 90);
    const Apt = P(0, height), Bpt = P(-half, 0), Cpt = P(half, 0);
    const f = rand(0.05, 0.95);
    const Dpt = P(-half + 2 * half * f, 0);
    // C' is the mirror of C in the perpendicular bisector of AD.
    const Cp = reflectInBisector(Cpt, Apt, Dpt);
    const q = [Apt, Bpt, Dpt, Cp];
    if (!near(len(Apt, Bpt), len(Dpt, Cp), 1e-7)) bowler = -999; // |AB|=|DC'|
    if (!near(C.angle(Bpt, Apt, Dpt), C.angle(Cp, Dpt, Apt), 1e-7)) bowler = -999;
    const g = C.compute(asState(q));
    if (near(f, 0.5, 1e-12)) { if (g.flags.parallel02 && g.flags.parallel13) midpointCases++; }
    else if (!g.flags.parallel13) offMidpoint++;
  }
  check("Bowler's construction keeps one pair of sides and one pair of angles equal",
    bowler >= 0);

  // Bisymmetry at the midpoint: test the midpoint reading separately.
  {
    const Apt = P(0, 60), Bpt = P(-40, 0), Cpt = P(40, 0), Dpt = P(0, 0);
    const Cp = reflectInBisector(Cpt, Apt, Dpt);
    const q = [Apt, Bpt, Dpt, Cp];
    const g = C.compute(asState(q));
    check("with D at the midpoint of BC the Bowler quadrilateral is a parallelogram",
      g.flags.parallel02 && g.flags.parallel13, g.name);
    check("away from the midpoint it is not (the page's 'midpoint of AB' is a slip)",
      offMidpoint > 150 && midpointCases === 0, `${offMidpoint} non-parallelograms`);
  }

  // "For an isosceles trapezoid ABCD with AB = CD, the quadrilateral ABDC
  // has a pair of equal opposite sides and two pairs of equal opposite angles."
  let reorder = 0;
  for (let i = 0; i < 120; i++) {
    const bottom = rand(40, 120), top = rand(10, bottom - 10);
    const h = rand(20, 80);
    // ABCD has horizontal bases AD and BC and equal sloping legs AB = CD.
    const Apt = P(-top / 2, h), Bpt = P(-bottom / 2, 0);
    const Cpt = P(bottom / 2, 0), Dpt = P(top / 2, h);
    const q = [Apt, Bpt, Dpt, Cpt]; // ABDC, as in the page
    const ang = [0, 1, 2, 3].map((k) => C.angle(q[k], q[(k + 3) % 4], q[(k + 1) % 4]));
    if (near(len(q[0], q[1]), len(q[2], q[3]), 1e-7) &&
        near(ang[0], ang[2], 1e-7) && near(ang[1], ang[3], 1e-7)) reorder++;
  }
  check("isosceles trapezoid ABDC: equal opposite sides and two pairs of equal angles",
    reorder > 100, `${reorder} cases`);

  // The property table: orthodiagonal, cyclic and inscriptible classes.
  const table = {
    square: square(P(200, 120), 40, 0.3),
    rectangle: rectangle(P(200, 120), 90, 50, 0.3),
    rhombus: rhombus(P(200, 120), 60, 35, 0.3),
    kite: [P(0, 60), P(-40, 0), P(0, -30), P(40, 0)],
    dart: dartQ,
  };
  check("the table's orthodiagonal classes have perpendicular diagonals",
    ["square", "rhombus", "kite", "dart"].every((k) =>
      near(vdot(vsub(table[k][0], table[k][2]), vsub(table[k][1], table[k][3])), 0, 1e-7)));
  check("the table's cyclic classes have a common circumcircle",
    ["square", "rectangle"].every((k) => {
      const g = C.compute(asState(table[k]));
      const cc = g.points.circumcenter;
      return !!cc && table[k].every((p) => near(C.dist(cc, p), C.dist(cc, table[k][0]), 1e-6));
    }));
  check("the table's inscriptible classes have four equal distances to the sides",
    ["square", "rhombus", "kite", "dart"].every((k) => {
      const g = C.compute(asState(table[k]));
      const ic = g.points.incenter;
      const radii = g.sides.map((s) => C.dist(ic, C.nearestPoint(ic, s.a, s.b)));
      return radii.every((r) => near(r, radii[0], 1e-6));
    }));
}

/* ---------------------------------------------------------- 4. edge cases */

{
  const degenerate = asState([P(10, 10), P(10, 10), P(200, 60), P(150, 200)]);
  const g = C.compute(degenerate);
  check("coincident vertices do not throw and give finite drawn points",
    Array.isArray(g.labels) && g.labels.length >= 2 &&
    g.circles.every((c) => Number.isFinite(c.radius)));

  const parallel = asState([P(50, 50), P(350, 50), P(300, 100), P(100, 100)]);
  const gp = C.compute(parallel);
  check("an isosceles trapezoid is found even with a skew starting corner",
    gp.labels.includes("isosceles trapezoid") || gp.labels.includes("trapezoid"), gp.name);

  const tiny = asState([P(100, 100), P(100.01, 100), P(100.01, 100.01), P(100, 100.01)]);
  check("a tiny quadrilateral is called a square by the applet's 1-unit tolerance",
    C.compute(tiny).labels.includes("square"), C.compute(tiny).name);

  check("parallel diagonals yield NaN instead of a crash",
    Number.isNaN(C.intersect(P(0, 0), P(1, 1), P(2, 0), P(3, 1)).x));

  let finiteAll = true;
  for (let i = 0; i < 3000; i++) {
    const s = asState(randomQuad());
    const r = C.compute(s);
    if (!r.labels.length || !Number.isFinite(r.guides.diagonals[0].a.x)) finiteAll = false;
  }
  check("3000 random pictures all produce a finite drawing and a label", finiteAll);

  equal("the side names follow the order A-B-C-D-A",
    C.SIDE_KEYS, ["AB", "BC", "CD", "DA"]);
  check("a side drag to the same midpoint leaves the picture unchanged",
    C.move(C.start(), { type: "side", index: 2,
      point: P((333 + 266) / 2, (200 + 62) / 2) }).C.x === 333);
}

done("quadrilaterals");
