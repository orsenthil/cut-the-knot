#!/usr/bin/env node
"use strict";

/*
 * Logic test for pascal-hexagon/pascal-hexagon-core.js.
 *
 *   node porting/check-pascal-hexagon.mjs
 *
 * It checks (1) the applet's opening circle, handles, Permute and Reset;
 * (2) a second transcription of the applet's Intersect, GetCircle,
 *     RestrictToCircle, CreateRandom and DrawConfiguration over thousands of
 *     positions; (3) every claim on the linked cut-the-knot pages: the
 *     collinearity of the three crossings for every one of the 720 hexagon
 *     orders and thousands of random circles, its projective invariance, the
 *     homogeneous-coordinate determinant proof, the 60-hexagon count, the
 *     parallel-side caveat, and the page's mistaken "60 quadrilaterals".
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pascal-hexagon/pascal-hexagon-core.js", "PascalHexagonCore");

const nearPoint = (p, q, tol = 1e-9) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);
const nearState = (a, b, tol = 1e-9) =>
  C.NAMES.every((n) => nearPoint(a.points[n], b.points[n], tol)) &&
  nearPoint(a.circle.center, b.circle.center, tol) &&
  Math.abs(a.circle.radius - b.circle.radius) <= tol &&
  a.order.join("") === b.order.join("") && a.addons === b.addons && a.extend === b.extend;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const perp = (p, a, b) => {
  const d = sub(b, a), len = Math.hypot(d.x, d.y);
  return len ? Math.abs(cross(d, sub(p, a))) / len : Infinity;
};
const det3 = (a, b, c) =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) -
  a[1] * (b[0] * c[2] - b[2] * c[0]) +
  a[2] * (b[0] * c[1] - b[1] * c[0]);

/* --------------------------- a second transcription of the applet's code */

const W = 500, H = 450, CX = 250, CY = 225;
const ANG = { A: 0, D: 1.2, B: 2.5, F: 3.1, C: 4.9, E: 5.5 };
const NAMES = ["A", "B", "C", "D", "E", "F"];

/** PascalCanvas.init(): six MoveablePoints, P[i] = Q[i] = A,B,C,D,E,F. */
function appletStart() {
  const r = Math.min(W, H) / 8;
  const points = {};
  for (const n of NAMES) {
    points[n] = { x: CX + r * Math.cos(ANG[n]), y: CY + r * Math.sin(ANG[n]) };
  }
  return {
    points,
    circle: appletGetCircle(points.A, points.C, points.E),
    order: [...NAMES],
    addons: false,
    extend: false,
    moves: 0,
    explored: false,
  };
}

/** PascalCanvas.GetCircle(A,C,E) via GeoSDoub.FindCircumcenter. */
function appletGetCircle(a, c, e) {
  const mid1 = { x: (a.x + c.x) / 2, y: (a.y + c.y) / 2 };
  const mid2 = { x: (c.x + e.x) / 2, y: (c.y + e.y) / 2 };
  const u1 = { x: mid1.x + c.y - a.y, y: mid1.y - (c.x - a.x) };
  const u2 = { x: mid2.x + e.y - c.y, y: mid2.y - (e.x - c.x) };
  const center = appletIntersect(mid1, u1, mid2, u2);
  const d = (p) => Math.hypot(p.x - center.x, p.y - center.y);
  return { center, radius: (d(a) + d(c) + d(e)) / 3 };
}

/** GeoSDoub.Intersect, copied from the bytecode with its |det| < 1 test. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
}

/** CTKMoveableDoub.UpdateLocation for m_Fixed == STAY_ON_CIRCLE. */
function appletDrag(s, name, point, defect) {
  const p = defect ? { x: point.x + defect.x, y: point.y + defect.y } : point;
  const circle = s.circle;
  const R = circle.radius;
  const d = Math.hypot(p.x - circle.center.x, p.y - circle.center.y);
  const q = {
    x: ((p.x - circle.center.x) * R) / d + circle.center.x,
    y: ((p.y - circle.center.y) * R) / d + circle.center.y,
  };
  return { ...s, points: { ...s.points, [name]: q }, moves: s.moves + 1, explored: true };
}

/** Permutation.CreateRandom(): values[i] = i+1, then Fisher-Yates down from 6. */
function appletPermute(s, random) {
  const v = [1, 2, 3, 4, 5, 6];
  for (let n = 6; n > 0; n--) {
    const r = Math.floor(random() * n);
    const held = v[n - 1];
    v[n - 1] = v[r];
    v[r] = held;
  }
  return { ...s, order: v.map((k) => NAMES[k - 1]), moves: s.moves + 1, explored: true };
}

/** PascalCanvas.Reset(): P[i] = Q[i]; the point coordinates are untouched. */
function appletReset(s) {
  return { ...s, order: [...NAMES], moves: s.moves + 1, explored: true };
}

/** DrawConfiguration(): the three intersections and the line through J and K. */
function appletDraw(s) {
  const P = s.order.map((n) => s.points[n]);
  const J = appletIntersect(P[0], P[1], P[3], P[4]);
  const K = appletIntersect(P[4], P[5], P[1], P[2]);
  const L = appletIntersect(P[2], P[3], P[5], P[0]);
  const bounds = { x: 0, y: 0, width: W, height: H };
  return { P, J, K, L, line: { a: J, b: K, bounds } };
}

/* --------------------------------------------------------- test utilities */

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const circlePoints = (radii) => {
  const points = {};
  for (const n of NAMES) {
    const a = radii[n];
    points[n] = { x: CX + radii.r * Math.cos(a), y: CY + radii.r * Math.sin(a) };
  }
  return points;
};
const randomAngles = (r = 56.25, spread = Math.PI * 2) => {
  const angles = { r };
  const base = rnd(0, Math.PI * 2);
  const offsets = NAMES.map(() => rnd(0, spread));
  NAMES.forEach((n, i) => { angles[n] = base + offsets[i]; });
  return angles;
};

function* permutations(arr) {
  if (arr.length <= 1) { yield [...arr]; return; }
  for (let i = 0; i < arr.length; i++) {
    for (const rest of permutations(arr.filter((_, k) => k !== i))) yield [arr[i], ...rest];
  }
}
function canonicalCycle(order) {
  const rev = [...order].reverse();
  const all = [];
  for (const seq of [order, rev]) {
    for (let k = 0; k < 6; k++) all.push(seq.slice(k).concat(seq.slice(0, k)).join(""));
  }
  return all.sort()[0];
}

/** A projective map M acting on (x,y,1); used to check the page's claim. */
function mapPoint(p, M) {
  const X = M[0][0] * p.x + M[0][1] * p.y + M[0][2];
  const Y = M[1][0] * p.x + M[1][1] * p.y + M[1][2];
  const Z = M[2][0] * p.x + M[2][1] * p.y + M[2][2];
  return { x: X / Z, y: Y / Z };
}

/* -------------------------------------------------- 1. the applet's rules */

{
  const s = C.start();
  const a = appletStart();
  equal("the six starting points are A(0), D(1.2), B(2.5), F(3.1), C(4.9), E(5.5)",
    s.points, a.points);
  check("the circle is centred on the canvas with radius min(W,H)/8",
    nearPoint(s.circle.center, { x: 250, y: 225 }, 1e-9) &&
    Math.abs(s.circle.radius - 56.25) < 1e-9);
  check("all six handles start exactly on the circle",
    C.NAMES.every((n) => Math.abs(C.dist(s.points[n], s.circle.center) - s.circle.radius) < 1e-10));
  check("a fresh picture has neither option on and no result yet",
    !s.addons && !s.extend && !s.explored && C.result(s) === null && s.moves === 0);
  equal("Permute, Reset, six points and the two checkboxes are the only moves",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:A", "point:B", "point:C", "point:D", "point:E", "point:F",
      "permute", "reset", "option:addons", "option:extend"]);
  check("unknown handles, options and moves are refused",
    C.move(s, { type: "point", name: "G", point: s.points.A }) === null &&
    C.move(s, { type: "option", name: "names", value: true }) === null &&
    C.move(s, { type: "fly" }) === null && C.move(s, null) === null);
  const drag = C.move(s, { type: "point", name: "B", point: { x: 340, y: 90 } });
  check("a drag projects B back onto the fixed circle",
    drag && Math.abs(C.dist(drag.points.B, s.circle.center) - s.circle.radius) < 1e-9 &&
    C.NAMES.every((n) => n === "B" || nearPoint(drag.points[n], s.points[n])));
  check("an explored picture reports 'done', exactly once per move",
    C.result(drag) === "done" && drag.moves === 1 && drag.explored &&
    C.result(C.move(drag, { type: "reset" })) === "done");
  const reset = C.move(drag, { type: "reset" });
  check("Reset restores A B C D E F order but keeps dragged positions",
    reset.order.join("") === "ABCDEF" && nearPoint(reset.points.B, drag.points.B));
  const permuted = C.move(drag, { type: "permute", random: [0, 0, 0, 0, 0, 0] });
  check("Permute only rearranges the hexagon order, not the six points",
    permuted.order.join("") === "BCDEFA" &&
    C.NAMES.every((n) => nearPoint(permuted.points[n], drag.points[n])));
  const options = C.move(C.move(s, { type: "option", name: "addons" }),
    { type: "option", name: "extend", value: true });
  check("the two checkboxes toggle independently",
    options.addons && options.extend && !s.addons && !s.extend);
  check("a drag to the circle's centre is refused instead of creating NaN",
    C.move(s, { type: "point", name: "A", point: s.circle.center }) === null);
  check("a non-finite drag is refused",
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 3 } }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: 0, y: Infinity } }) === null);
}

/* --------------------------- 2. the page's claim, for all 720 orders */

{
  const s = C.start();
  let count = 0, worst = 0, degenerate = 0;
  for (const order of permutations(NAMES)) {
    const r = C.residuals({ ...s, order });
    if (!Number.isFinite(r.collinearity)) { degenerate++; continue; }
    count++;
    worst = Math.max(worst, r.collinearity);
  }
  check("all 720 hexagon orders put the three crossings on one line",
    count === 720 && worst < 1e-9, `${count} orders, max residual ${worst}`);

  let random = 0, randomWorst = 0;
  for (let k = 0; k < 4000; k++) {
    const s2 = C.start({ points: circlePoints(randomAngles(rnd(20, 90))), order: C.permuteOrder(next) });
    const r = C.residuals(s2);
    if (!Number.isFinite(r.collinearity)) continue;
    random++;
    randomWorst = Math.max(randomWorst, r.collinearity);
    if (randomWorst >= 1e-8) break;
  }
  check("the claim holds on thousands of random circles and hexagon orders",
    random > 3900 && randomWorst < 1e-8, `${random} pictures, max residual ${randomWorst}`);

  const cycles = new Set();
  for (const order of permutations(NAMES)) cycles.add(canonicalCycle(order));
  const quads = NAMES.reduce((n, _, i) => n + NAMES.slice(i + 1).length, 0);
  check("60 distinct hexagons, not 60 quadrilaterals: (6-1)!/2 = 60, C(6,4) = 15",
    cycles.size === 60 && quads === 15, `${cycles.size} cycles, ${quads} quadrilaterals`);
}

/* --------------------- 3. the homogeneous-coordinate proof on the page */

{
  // Substituting A=(1,0,0), C=(0,1,0), E=(0,0,1) into
  // a x² + b y² + c z² + fxy + gxz + hyz = 0 forces a = b = c = 0.
  const forceZero = (p) => [p[0] * p[0], p[1] * p[1], p[2] * p[2]];
  check("A, C and E forcing a=b=c=0 is correct",
    forceZero([1, 0, 0]).join("") === "100" &&
    forceZero([0, 1, 0]).join("") === "010" &&
    forceZero([0, 0, 1]).join("") === "001");
  let proved = 0, worst = 0;
  for (let k = 0; k < 3000; k++) {
    const f = rnd(0.3, 3), g = rnd(0.3, 3);
    const x1 = rnd(0.2, 3), y1 = rnd(0.2, 3);
    const x2 = rnd(0.2, 3), y2 = rnd(0.2, 3);
    const x3 = rnd(0.2, 3), y3 = rnd(0.2, 3);
    const h = rnd(0.1, 2);
    const s1 = f / x1 + g / y1, s2 = f / x2 + g / y2, s3 = f / x3 + g / y3;
    // f/x + g/y + h/z = 0 fixes z for each of D, F and B.
    const z1 = -h / s1, z2 = -h / s2, z3 = -h / s3;
    const R = [1, y2 / x2, z3 / x3];
    const P = [x1 / y1, 1, z3 / y3];
    const Q = [x1 / z1, y2 / z2, 1];
    const d = det3(R, P, Q);
    const scale = Math.max(1, ...R.map(Math.abs), ...P.map(Math.abs), ...Q.map(Math.abs));
    worst = Math.max(worst, Math.abs(d) / scale ** 3);
    if (worst < 1e-8) proved++;
  }
  check("the page's determinant is zero whenever D, F, B satisfy f/x+g/y+h/z=0",
    proved === 3000 && worst < 1e-8, `${proved} conics, max normalised determinant ${worst}`);
}

/* ------------------- 4. projective invariance and parallel sides */

{
  const s = C.start();
  const M = [[1.4, 0.25, 0.1], [-0.15, 0.8, 0.2], [0.004, -0.002, 1]];
  const mapped = C.start({ points: Object.fromEntries(NAMES.map((n) => [n, mapPoint(s.points[n], M)])) });
  const r = C.residuals(mapped);
  check("the three crossings stay collinear under a projective map (circle to conic)",
    Number.isFinite(r.collinearity) && r.collinearity < 1e-8,
    `normalised residual ${r.collinearity}`);

  // A = (r,0), D = (-r,0), B = (0,r), E = (0,-r) gives AB ∥ DE.
  const r0 = 56.25;
  const parallel = C.start({
    points: {
      A: { x: 250 + r0, y: 225 }, D: { x: 250 - r0, y: 225 },
      B: { x: 250, y: 225 + r0 }, E: { x: 250, y: 225 - r0 },
      C: { x: 250 + r0 * Math.cos(3.7), y: 225 + r0 * Math.sin(3.7) },
      F: { x: 250 + r0 * Math.cos(5.1), y: 225 + r0 * Math.sin(5.1) },
    },
  });
  const g = C.compute(parallel);
  const h = appletDraw(parallel);
  check("opposite parallel sides give the applet's NaN crossing (a point at infinity)",
    Number.isNaN(g.crossings.J.x) && Number.isNaN(h.J.x) &&
    !Number.isNaN(g.crossings.K.x) && !Number.isNaN(g.crossings.L.x) &&
    g.line.nan && !Number.isNaN(g.crossings.L.y));
  check("an exact intersection agrees that those sides meet at infinity",
    C.intersectExact(parallel.points.A, parallel.points.B,
      parallel.points.D, parallel.points.E) === null);
  const direction = sub(parallel.points.B, parallel.points.A);
  const finiteLine = sub(g.crossings.L, g.crossings.K);
  check("the finite crossings K and L lie on a line parallel to the missing one",
    Number.isFinite(g.crossings.K.x) && Number.isFinite(g.crossings.L.x) &&
    Math.abs(cross(direction, finiteLine)) / (C.dist(parallel.points.A, parallel.points.B) *
      Math.hypot(finiteLine.x, finiteLine.y)) < 1e-9);
  const movedParallel = C.move(parallel, { type: "permute", random: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6] });
  check("Permute escapes the parallel-side degeneration",
    Number.isFinite(C.residuals(movedParallel).collinearity));
  const collapsed = C.start({ points: { ...s.points, B: { ...s.points.A } } });
  check("coincident neighbouring points do not crash or invent a crossing",
    !Number.isFinite(C.compute(collapsed).crossings.J.x) &&
    !Number.isFinite(C.residuals(collapsed).collinearity));
}

/* ---------------------- 5. the core against the applet's own bytecode */

{
  check("the second transcription's opening position equals C.start()", nearState(C.start(), appletStart()));
  let drags = 0, pictures = 0, bad = 0;
  for (let k = 0; k < 8000; k++) {
    const s = C.start({
      points: circlePoints(randomAngles(rnd(30, 70))),
      addons: k % 3 === 0,
      extend: k % 2 === 0,
    });
    const a = { ...s, points: { ...s.points }, circle: { ...s.circle } };
    const name = NAMES[k % 6];
    const defect = k % 5 === 0 ? { x: rnd(-8, 8), y: rnd(-8, 8) } : null;
    const target = { x: rnd(-30, 530), y: rnd(-30, 480) };
    const got = C.move(s, { type: "point", name, point: target, defect });
    const want = appletDrag(a, name, target, defect);
    if (!got || !nearState(got, want)) { bad++; break; }
    drags++;
    const g = C.compute(got), h = appletDraw(want);
    if (!nearPoint(g.crossings.J, h.J) || !nearPoint(g.crossings.K, h.K) ||
        !nearPoint(g.crossings.L, h.L) ||
        !g.p.every((p, i) => nearPoint(p, h.P[i])) ||
        (g.line.nan !== !Number.isFinite(h.line.a.x + h.line.b.y))) { bad++; break; }
    pictures++;
  }
  check("8000 circle drags match CTKMoveableDoub.UpdateLocation", bad === 0 && drags === 8000,
    `${drags} drags, ${bad} mismatches`);
  check("8000 DrawConfiguration crossings match GeoSDoub.Intersect", bad === 0 && pictures === 8000,
    `${pictures} pictures`);

  let permutationsMatched = 0;
  for (let k = 0; k < 2000; k++) {
    const s = C.start();
    const rand = Array.from({ length: 6 }, () => next());
    let i = 0;
    const random = () => rand[i++];
    const got = C.move(s, { type: "permute", random });
    let j = 0;
    const want = appletPermute(s, () => rand[j++]);
    if (got.order.join("") !== want.order.join("")) break;
    permutationsMatched++;
  }
  check("Permute reproduces Permutation.CreateRandom for 2000 shuffles",
    permutationsMatched === 2000, `${permutationsMatched} shuffles`);

  const custom = C.start({ points: circlePoints(randomAngles(60)) });
  check("GetCircle's mean radius matches a second transcription",
    nearState(C.start({ points: custom.points }), appletStart2(custom.points)));
  function appletStart2(points) {
    return { points, circle: appletGetCircle(points.A, points.C, points.E),
      order: [...NAMES], addons: false, extend: false, moves: 0, explored: false };
  }
  const collinear = C.start({
    points: { A: { x: 10, y: 10 }, C: { x: 20, y: 20 }, E: { x: 30, y: 30 } },
  });
  check("three collinear A,C,E leave the circle at the canvas default",
    !Number.isFinite(C.circumcenter(collinear.points.A, collinear.points.C, collinear.points.E).x) &&
    nearPoint(collinear.circle.center, { x: 250, y: 225 }));
  check("the parallel test is the applet's |det| < 1, not a tiny epsilon",
    C.PARALLEL_EPS === 1 &&
    Number.isNaN(C.intersect({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0.4 }, { x: 1, y: 0.4 }).x) &&
    C.intersectExact({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0.4 }, { x: 1, y: 0.4 }) === null);
}

done("pascal-hexagon");
