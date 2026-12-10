#!/usr/bin/env node
"use strict";

/*
 * Logic test for apollonius-gasket/apollonius-gasket-core.js.
 *
 *   node porting/check-apollonius-gasket.mjs
 *
 * The picture starts from three points, builds three touching circles on
 * them, then repeatedly puts the inner Soddy circle into each curvilinear
 * triangular gap (the circle tangent to all three circles bounding the
 * gap), keeping only circles of radius over 1, down to the chosen depth.
 *
 * Claims checked here:
 *  - the starting radii make the three circles just touch, for every
 *    triple of points on a coarse grid (4,096 triples);
 *  - for three mutually touching circles there is exactly one circle
 *    inscribed in the gap between them; the other tangent (Soddy) circle
 *    does not fit in the gap — it either encloses all three or touches
 *    them from outside in another pocket — and the curvatures obey
 *    Descartes' relation;
 *  - removing the inner circle leaves three smaller mutually touching
 *    triples, each with a strictly smaller inner circle;
 *  - at depth d a large picture has (3^d - 1) / 2 generated circles,
 *    while the radius-over-1 gate stops tiny pictures at once (the
 *    mathematical process continues, the drawing does not);
 *  - following one gap repeatedly, radii shrink towards 0;
 *  - the pieces do not all shrink by one ratio, so the leftover is not
 *    three scaled-down copies of itself.
 *
 * Section 3 is a second, literal transcription of the applet's
 * ApolloniusCircle.SetCircles/Compute and its DrawMore recursion for the
 * generated (inner) circles, with the same thresholds, the same radius
 * gate and the same colour-by-level rule. It is compared with the core
 * over thousands of configurations. The applet also stored the first
 * "second solution" it met as an outer ring; for nested triples that
 * second solution is a circle already drawn, so the port keeps only the
 * top-level second Soddy circle in the saved data and draws no extra ring.
 * The tight numerical bounds reported for the Hausdorff dimension are
 * deep estimates, not a finite check; what is checked here is the
 * varying shrink ratios behind the "not self-similar" claim.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("apollonius-gasket/apollonius-gasket-core.js", "ApolloniusGasketCore");
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
/* Make a state directly (the core clamps only in movePoint). */
const stateOf = (A, B, Cc, depth = 3, fill = false, width = 600, height = 520) =>
  ({ width: width, height: height, depth: depth, fill: fill, points: { A: A, B: B, C: Cc } });
const triplesOf = (s) => C.touchingCircles(s.points.A, s.points.B, s.points.C);

/* ------------------------------------------------------------ 1. the setup */

{
  equal("board size, depth and fill defaults", [C.DEFAULT_WIDTH, C.DEFAULT_HEIGHT, C.DEFAULT_DEPTH], [600, 520, 3]);
  const s = C.start({});
  equal("starting points A, B, C", [s.points.A, s.points.B, s.points.C],
    [{ x: 580, y: 260 }, { x: 20, y: 20 }, { x: 200, y: 500 }]);
  const small = C.start({ width: 400, height: 300 });
  equal("a 400x300 board puts C at floor(400/3)", [small.points.A, small.points.C],
    [{ x: 380, y: 150 }, { x: 133, y: 280 }]);
  check("reset restores the starting points, depth and fill",
    JSON.stringify(C.reset(C.setFill(C.setDepth(C.movePoint(s, "A", { x: 1, y: 1 }), 9), true))) ===
    JSON.stringify(s));
  check("depth is clamped to 1..10 and rounded",
    C.setDepth(s, 0).depth === 1 && C.setDepth(s, 11).depth === 10 && C.setDepth(s, 2.6).depth === 3);
  check("a non-numeric depth keeps the current depth", C.setDepth(s, "x").depth === 3);
  check("fill toggles and keeps the points",
    C.setFill(s, true).fill === true && C.setFill(s, true).points.A.x === 580);
}

{
  const s = C.start({});
  const moved = C.movePoint(s, "A", { x: -50, y: 9999 });
  check("dragging is clamped 5 units inside the board",
    moved.points.A.x === 5 && moved.points.A.y === 515);
  check("dragging keeps depth and fill", moved.depth === s.depth && moved.fill === s.fill);
  check("dragging leaves the input alone", s.points.A.x === 580 && s.points.A.y === 260);
  check("an unknown point is ignored", C.movePoint(s, "Q", { x: 1, y: 2 }) === s);
  const movedB = C.movePoint(s, "B", { x: 123, y: 456 });
  check("only the dragged point moves",
    movedB.points.B.x === 123 && movedB.points.A.x === 580 && movedB.points.C.x === 200);
}

/* ------------------------------------- 2. the three circles really touch */

{
  const coords = [0, 40, 80, 120];
  const pts = [];
  for (const x of coords) for (const y of coords) pts.push({ x: x, y: y });
  let identity = true, nonNegative = true, proper = 0, zeroCases = 0;
  for (const A of pts) for (const B of pts) for (const Cc of pts) {
    const [ca, cb, cc] = C.touchingCircles(A, B, Cc);
    identity = identity &&
      near(ca.radius + cb.radius, dist(A, B), 1e-9) &&
      near(cb.radius + cc.radius, dist(B, Cc), 1e-9) &&
      near(cc.radius + ca.radius, dist(A, Cc), 1e-9);
    nonNegative = nonNegative && ca.radius >= -1e-9 && cb.radius >= -1e-9 && cc.radius >= -1e-9;
    if (ca.radius > 1e-9 && cb.radius > 1e-9 && cc.radius > 1e-9) proper++;
    if (ca.radius <= 1e-9 || cb.radius <= 1e-9 || cc.radius <= 1e-9) zeroCases++;
  }
  check("rA+rB=|AB| etc. for all 4,096 grid triples", identity);
  check("no starting radius is negative (the distance triangle inequalities)", nonNegative);
  check("most grid triples give three proper circles", proper > 3000);
  check("collinear or coincident grid triples give a zero radius", zeroCases > 500);

  const line = C.touchingCircles({ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 120, y: 0 });
  check("collinear points: the middle circle has radius 0, the others 40 and 80",
    near(line[1].radius, 0, 1e-12) && near(line[0].radius, 40, 1e-12) && near(line[2].radius, 80, 1e-12));
  const g = C.gasket(stateOf({ x: 20, y: 100 }, { x: 300, y: 100 }, { x: 580, y: 100 }, 5));
  check("collinear centres: no generated circle and no second Soddy circle",
    g.inner.length === 0 && g.second === null);
  const coinc = C.gasket(stateOf({ x: 100, y: 100 }, { x: 100, y: 100 }, { x: 300, y: 100 }, 5));
  check("coincident points: no generated circle and no second Soddy circle",
    coinc.inner.length === 0 && coinc.second === null);
}

/* ------- 3. a second transcription of the applet's Compute and DrawMore */

/*
 * ApolloniusCircle has static Ci[], A1, A2, B1, B2, D1, D2, K, G, I and o.
 * This is the same list of arithmetic operations in the same order as the
 * bytecode shows, including the 0.01 and 0.001 thresholds, the
 * TreatZeroDeterminant stub (both branches return null), the
 * (-coef +/- disc) / 2.0 / L root order and the |t| radius fix-up.
 */
const applet = {
  Ci: [], A1: 0, A2: 0, B1: 0, B2: 0, D1: 0, D2: 0, K: 0, G: 0, I: 0, o: 0,
};

function appletCInfo(c) {
  return c.x * c.x + c.y * c.y - c.radius * c.radius;
}

function appletSetCircles(a, b, c) {
  applet.Ci[0] = a; applet.Ci[1] = b; applet.Ci[2] = c;
  applet.A1 = 2.0 * (b.x - a.x);
  applet.A2 = 2.0 * (c.x - a.x);
  applet.B1 = 2.0 * (b.y - a.y);
  applet.B2 = 2.0 * (c.y - a.y);
  applet.o = appletCInfo(a);
  applet.D1 = applet.o - appletCInfo(b);
  applet.D2 = applet.o - appletCInfo(c);
  applet.K = applet.A1 * applet.B2 - applet.A2 * applet.B1;
  applet.G = (applet.B1 * applet.D2 - applet.B2 * applet.D1) / applet.K;
  applet.I = -(applet.A1 * applet.D2 - applet.A2 * applet.D1) / applet.K;
}

/** Bytecode TreatZeroDeterminant: both arms jump to aconst_null. */
function appletTreatZeroDeterminant() {
  if (applet.A1 * applet.A1 + applet.B1 * applet.B1 < 0.1) return null;
  return null;
}

function appletCompute(s0, s1, s2) {
  if (Math.abs(applet.K) < 0.01) return appletTreatZeroDeterminant(s0, s1, s2);
  const a = applet.Ci[0];
  const d3 = 2.0 * (s0 * a.radius - s1 * applet.Ci[1].radius);
  const d5 = 2.0 * (s0 * a.radius - s2 * applet.Ci[2].radius);
  const v = (applet.B1 * d5 - applet.B2 * d3) / applet.K;
  const w = -(applet.A1 * d5 - applet.A2 * d3) / applet.K;
  const L = v * v + w * w - 1.0;
  if (Math.abs(L) < 0.001) return null;
  const coef = 2.0 * (v * applet.G + w * applet.I - v * a.x - w * a.y + s0 * a.radius);
  const q = applet.G * applet.G + applet.I * applet.I -
    2.0 * applet.G * a.x - 2.0 * applet.I * a.y + applet.o;
  let disc = coef * coef - 4.0 * L * q;
  if (disc < 0.0) return null;
  disc = Math.sqrt(disc);
  let t = (-coef + disc) / 2.0 / L;
  const first = { x: v * t + applet.G, y: w * t + applet.I, radius: Math.abs(t), signedR: t };
  t = (-coef - disc) / 2.0 / L;
  const second = { x: v * t + applet.G, y: w * t + applet.I, radius: Math.abs(t), signedR: t };
  return [first, second];
}

/** DrawMore for the generated circles: same recursion order and level colours. */
function appletInner(initial, totalDepth) {
  const out = [];
  function visit(c1, c2, c3, remaining) {
    if (remaining <= 0) return;
    const left = remaining - 1;
    appletSetCircles(c1, c2, c3);
    const pair = appletCompute(1, 1, 1);
    if (!pair) return;
    if (pair[0].radius > 1) {
      const level = totalDepth - left;
      out.push({
        x: pair[0].x, y: pair[0].y, radius: pair[0].radius, signedR: pair[0].signedR,
        level: level, colorIndex: level % 7,
      });
      const next = { x: pair[0].x, y: pair[0].y, radius: pair[0].radius };
      visit(c1, next, c2, left);
      visit(c2, next, c3, left);
      visit(c1, next, c3, left);
    }
  }
  visit(initial[0], initial[1], initial[2], totalDepth);
  return out;
}

function sameInner(a, b, tol) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (!near(a[i].x, b[i].x, tol) || !near(a[i].y, b[i].y, tol) ||
        !near(a[i].radius, b[i].radius, tol) || !near(a[i].signedR, b[i].signedR, tol) ||
        a[i].level !== b[i].level || a[i].colorIndex !== b[i].colorIndex) return false;
  }
  return true;
}

{
  const random = rng(771001);
  const SIGNS = [[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1],
    [1, -1, -1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]];
  let pairs = true, tested = 0;
  for (let t = 0; t < 1200; t++) {
    const gs = [0, 1, 2].map(() => ({
      x: random() * 600 - 300, y: random() * 520 - 260, radius: 1 + random() * 300,
    }));
    appletSetCircles(gs[0], gs[1], gs[2]);
    for (const s of SIGNS) {
      tested++;
      const mine = C.compute(gs, s);
      const theirs = appletCompute(s[0], s[1], s[2]);
      if ((mine === null) !== (theirs === null)) { pairs = false; continue; }
      if (!mine) continue;
      const tol = 1e-7 * Math.max(1, Math.abs(mine[0].x), Math.abs(mine[0].y), mine[0].radius);
      pairs = pairs &&
        near(mine[0].x, theirs[0].x, tol) && near(mine[0].y, theirs[0].y, tol) &&
        near(mine[0].radius, theirs[0].radius, tol) && near(mine[0].signedR, theirs[0].signedR, tol) &&
        near(mine[1].x, theirs[1].x, tol) && near(mine[1].y, theirs[1].y, tol) &&
        near(mine[1].radius, theirs[1].radius, tol) && near(mine[1].signedR, theirs[1].signedR, tol);
    }
  }
  check("all " + tested + " sign choices agree with the applet's Compute", pairs);

  let drawn = true, configs = 0;
  const s0 = C.start({});
  for (let d = 1; d <= 10; d++) {
    const st = C.setDepth(s0, d);
    drawn = drawn && sameInner(C.gasket(st).inner, appletInner(triplesOf(st), d), 1e-7 * 600);
    configs++;
  }
  for (let t = 0; t < 300; t++) {
    const A = { x: random() * 600, y: random() * 520 };
    const B = { x: random() * 600, y: random() * 520 };
    const Cc = { x: random() * 600, y: random() * 520 };
    const depth = 1 + Math.floor(random() * 10);
    const st = stateOf(A, B, Cc, depth);
    drawn = drawn && sameInner(C.gasket(st).inner, appletInner(triplesOf(st), depth), 1e-6 * 600);
    configs++;
  }
  check("generated circles agree with DrawMore over " + configs + " configurations and every depth", drawn);
}

/* ------------------ 4. one inscribed circle, one other Soddy circle */

{
  const random = rng(4451);
  let tangent = true, innerOnly = true, descartes = true, root0IsGap = true, proper = 0;
  let enclosing = 0, external = 0, enclosingIffTriangle = true;
  /* Barycentric coordinates of p in triangle a,b,c (all > 0 inside). */
  const bary = (p, a, b, c) => {
    const v0x = b.x - a.x, v0y = b.y - a.y, v1x = c.x - a.x, v1y = c.y - a.y;
    const v2x = p.x - a.x, v2y = p.y - a.y;
    const den = v0x * v1y - v1x * v0y;
    if (Math.abs(den) < 1e-12) return null;
    const u = (v2x * v1y - v1x * v2y) / den;
    const v = (v0x * v2y - v2x * v0y) / den;
    return [1 - u - v, u, v];
  };
  const inside = (p, a, b, c) => {
    const bc = bary(p, a, b, c);
    return !!bc && bc.every((v) => v > -1e-9);
  };
  for (let t = 0; t < 800; t++) {
    const A = { x: random() * 600, y: random() * 520 };
    const B = { x: random() * 600, y: random() * 520 };
    const Cc = { x: random() * 600, y: random() * 520 };
    const gs = C.touchingCircles(A, B, Cc);
    if (gs.some((c) => c.radius <= 1e-6)) continue;
    proper++;
    const pair = C.compute(gs, [1, 1, 1]);
    if (!pair) continue;
    const scale = Math.max(...gs.map((c) => c.radius));
    /* The gap circle is the smaller root; for mutually touching triples
       the first root of the quadratic is always that smaller root. */
    const inn = pair[0].radius < pair[1].radius ? pair[0] : pair[1];
    const other = pair[0].radius < pair[1].radius ? pair[1] : pair[0];
    root0IsGap = root0IsGap && inn === pair[0];
    const tol = 1e-6 * Math.max(scale, other.radius);
    for (let i = 0; i < 3; i++) {
      tangent = tangent &&
        near(dist(inn, gs[i]), inn.radius + gs[i].radius, tol) &&
        near(dist(other, gs[i]), Math.abs(other.signedR - gs[i].radius), tol);
    }
    if (other.signedR > 0) enclosing++; else external++;
    const otherInscribed = other.radius < Math.min(...gs.map((c) => c.radius)) &&
      inside(other, gs[0], gs[1], gs[2]);
    innerOnly = innerOnly &&
      near(inn.signedR, -inn.radius, tol) &&
      inn.radius < Math.min(...gs.map((c) => c.radius)) &&
      inside(inn, gs[0], gs[1], gs[2]) &&   // its centre is in the triangle of centres
      !otherInscribed;                       // the other root does not fit in the gap
    const k = gs.map((c) => 1 / c.radius);
    const u = k.map(Math.sqrt); // 1/sqrt(radius) for each circle
    const umax = Math.max(...u);
    enclosingIffTriangle = enclosingIffTriangle &&
      ((other.signedR > 0) === (umax < u[0] + u[1] + u[2] - umax));
    const root = Math.sqrt(k[0] * k[1] + k[1] * k[2] + k[2] * k[0]);
    /* Signed curvature is -1/t for a root t: positive for a circle
       touching the three from outside, negative for one enclosing them. */
    const kInn = -1 / inn.signedR;
    const kOther = -1 / other.signedR;
    const sum = k[0] + k[1] + k[2];
    descartes = descartes &&
      near(kInn, sum + 2 * root, 1e-6 * Math.max(1, Math.abs(kInn))) &&
      near(kOther, sum - 2 * root, 1e-6 * Math.max(1, Math.abs(kOther)));
  }
  check("the gap circle touches all three from outside, the other obeys its tangency equation (" + proper + " cases)", tangent);
  check("exactly one root is inscribed in the gap (smaller, centre inside the centres' triangle)", innerOnly);
  check("the first quadratic root is always the gap circle for mutually touching triples", root0IsGap);
  check("the other Soddy circle is sometimes enclosing and usually external", enclosing > 0 && external > enclosing);
  check("it encloses exactly when the lengths 1/sqrt(radius) form a triangle", enclosingIffTriangle);
  check("Descartes' relation holds for both roots with signed curvature -1/t", descartes);

  const eq = C.touchingCircles({ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 10, y: 10 * Math.sqrt(3) });
  const pair = C.compute(eq, [1, 1, 1]);
  check("three circles of radius 10 in an equilateral triangle: gap radius 10*(2/sqrt(3)-1), other enclosing",
    near(pair[0].radius, 10 * (2 / Math.sqrt(3) - 1), 1e-9) &&
    near(pair[1].radius, 10 * (2 / Math.sqrt(3) + 1), 1e-9) && pair[1].signedR > 0);
}

/* ----------------------------------- 5. three smaller gaps, and going on */

{
  const random = rng(9917);
  let smaller = true, mutual = true, tested = 0;
  for (let t = 0; t < 600; t++) {
    const A = { x: random() * 600, y: random() * 520 };
    const B = { x: random() * 600, y: random() * 520 };
    const Cc = { x: random() * 600, y: random() * 520 };
    const gs = C.touchingCircles(A, B, Cc);
    if (gs.some((c) => c.radius <= 1e-6)) continue;
    const pair = C.compute(gs, [1, 1, 1]);
    if (!pair) continue;
    const inn = { x: pair[0].x, y: pair[0].y, radius: pair[0].radius };
    /* The drawing only expands a gap circle of radius over 1, and only
       for those does the child-gap algebra always respond; at tiny
       scales its absolute thresholds can give up instead. */
    if (inn.radius <= 1) continue;
    tested++;
    const scale = Math.max(...gs.map((c) => c.radius));
    const tol = 1e-6 * scale;
    const childTriples = [
      [gs[0], inn, gs[1]], [gs[1], inn, gs[2]], [gs[0], inn, gs[2]],
    ];
    for (const tri of childTriples) {
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
        mutual = mutual && near(dist(tri[i], tri[j]), tri[i].radius + tri[j].radius, tol);
      }
      const childPair = C.compute(tri, [1, 1, 1]);
      smaller = smaller && !!childPair && childPair[0].radius < inn.radius;
    }
    smaller = smaller && inn.radius < Math.min(...gs.map((c) => c.radius));
  }
  check("removing a drawn inner circle leaves three mutually touching triples (" + tested + " cases)", mutual);
  check("each child gap's inner circle is strictly smaller than its parent gap's", smaller);

  // Following the first child gap repeatedly (ignoring the drawing gate):
  // radii shrink steadily towards 0 before the absolute thresholds of the
  // algebra matter at tiny scales.
  const eq = C.touchingCircles({ x: 0, y: 0 }, { x: 600, y: 0 }, { x: 300, y: 300 * Math.sqrt(3) });
  const radii = [];
  {
    let t1 = { x: eq[0].x, y: eq[0].y, radius: eq[0].radius };
    let t2 = { x: eq[1].x, y: eq[1].y, radius: eq[1].radius };
    let t3 = { x: eq[2].x, y: eq[2].y, radius: eq[2].radius };
    for (let i = 0; i < 12; i++) {
      const p = C.compute([t1, t2, t3], [1, 1, 1]);
      if (!p) break;
      const n = { x: p[0].x, y: p[0].y, radius: p[0].radius };
      radii.push(n.radius);
      const next = [t1, n, t2]; // always follow the first child gap
      t1 = next[0]; t2 = next[1]; t3 = next[2];
    }
  }
  let decreasing = radii.length >= 12;
  for (let i = 1; i < radii.length; i++) decreasing = decreasing && radii[i] < radii[i - 1];
  check("following one gap: radii strictly decrease for 12 steps", decreasing);
  check("following one gap: the radius falls below 0.01 (from 300)", radii[radii.length - 1] < 0.01);
}

/* ---------------------------------------------- 6. counts, the gate, ratios */

{
  const equiPts = {
    A: { x: 60, y: 60 }, B: { x: 540, y: 60 }, C: { x: 300, y: 60 + 240 * Math.sqrt(3) },
  };
  const expected = [1, 4, 13, 40];
  let counts = true;
  for (let d = 1; d <= 4; d++) {
    const g = C.gasket(stateOf(equiPts.A, equiPts.B, equiPts.C, d));
    counts = counts && g.inner.length === expected[d - 1];
    for (let level = 1; level <= d; level++) {
      counts = counts && g.inner.filter((c) => c.level === level).length === Math.pow(3, level - 1);
    }
  }
  check("a large picture has (3^depth - 1)/2 generated circles, 3^(level-1) per level", counts);

  const s = C.start({});
  const byDepth = [1, 2, 3].map((d) => C.gasket(C.setDepth(s, d)).inner.length);
  check("the default board at depths 1, 2, 3 has 1, 4, 13 generated circles",
    byDepth.join() === "1,4,13");
  const deep = C.gasket(C.setDepth(s, 10));
  check("even at depth 10 the default board stops at 95 circles (radius-over-1 gate)",
    deep.inner.length === 95 && deep.inner.every((c) => c.radius > 1 && c.level <= 10 &&
      c.colorIndex === c.level % 7));

  const tiny = C.gasket(stateOf({ x: 0, y: 0 }, { x: 6, y: 0 }, { x: 3, y: 3 * Math.sqrt(3) }, 10));
  check("three tiny starting circles: the first gap circle is already too small to draw",
    tiny.inner.length === 0);

  // Not self-similar: the three child gaps shrink by different factors for a
  // generic starting triangle, and even for an equilateral start the
  // third-level circles come in two different sizes.
  const g3 = C.gasket(C.setDepth(s, 3));
  const l1 = g3.inner.find((c) => c.level === 1).radius;
  const ratios = g3.inner.filter((c) => c.level === 2).map((c) => c.radius / l1);
  check("the three child gaps of the default triangle shrink by different ratios",
    Math.max(...ratios) - Math.min(...ratios) > 0.01);

  const eqPts = {
    A: { x: 0, y: 0 }, B: { x: 600, y: 0 }, C: { x: 300, y: 300 * Math.sqrt(3) },
  };
  const eq3 = C.gasket(stateOf(eqPts.A, eqPts.B, eqPts.C, 3)).inner.filter((c) => c.level === 3);
  const distinct = [...new Set(eq3.map((c) => c.radius.toFixed(3)))];
  check("an equilateral start still gives two different third-level sizes", eq3.length === 9 && distinct.length === 2);
}

/* --------------------------------------------------- 7. the saved position */

{
  const s = C.start({});
  const before = JSON.stringify(s);
  const p = C.position(s);
  check("the saved position carries points, initial circles and generated circles",
    p.width === 600 && p.height === 520 && p.depth === 3 && p.fill === false &&
    p.points.A.x === 580 && p.initial.length === 3 && p.count === 13 && p.inner.length === 13 &&
    p.initial.map((c) => c.name).join() === "A,B,C");
  check("the saved position includes the second Soddy circle of the default picture (enclosing, radius over 600)",
    !!p.second && p.second.radius > 600 && p.second.signedR > 0);
  check("the saved position is plain JSON data", JSON.stringify(p).length > 100);
  check("computing a position never changes the state", JSON.stringify(s) === before);
  check("this picture never ends: result is always null (a demo)",
    C.result(s) === null && C.result(C.setDepth(s, 10)) === null);
  const moved = C.movePoint(s, "C", { x: 250, y: 300 });
  const pm = C.position(moved);
  check("dragging a point changes the saved initial circles and stays serialisable",
    pm.points.C.x === 250 && pm.initial[2].x === 250 && pm.second !== null);
}

done("apollonius-gasket");
