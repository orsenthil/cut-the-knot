#!/usr/bin/env node
"use strict";

/*
 * Logic test for nagel-line/nagel-line-core.js.
 *
 *   node porting/check-nagel-line.mjs
 *
 * The exact claim on https://www.cut-the-knot.org/Curriculum/Geometry/NagelLine.shtml:
 *   "In any triangle ABC, four points, the incenter (I), the centroid (G),
 *    the Spieker center (S) and the Nagel point (M) are collinear. Moreover,
 *    IS = SM, IG = 2·GS, MG = 2·IG."
 * The page also says that S is the incenter of the medial triangle DEF, that
 * the homothety at G with coefficient -1/2 sends A,B,C to D,E,F (so I -> S),
 * and that the Nagel point of DEF is the incenter of ABC. Unlike the NagelPoint
 * applet (which only proves that AD, BE, CF concur at M by Ceva), this applet
 * draws both the ABC and DEF constructions and four points on one line.
 *
 * Section 2 transcribes Compute() a second time, straight from the bytecode,
 * with different algebra for every GeoSDoub helper, and compares it with the
 * core over thousands of triangles. Section 3 re-derives the four centres from
 * side lengths and barycentric weights and checks the ratios and the proof's
 * steps on every usable triangle, including thin and obtuse ones.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("nagel-line/nagel-line-core.js", "NagelLineCore");

/* ------------------------------------------------------------ 1. the position */

{
  const s = C.start({});
  const cx = 500 / 2, cy = 450 / 2, u = 500 / 8;
  equal("the applet is declared 500 x 450", [s.width, s.height], [500, 450]);
  equal("Reset: A is w/6, 5h/6", s.A, { x: 500 / 6, y: (5 * 450) / 6 });
  equal("Reset: B is 5w/6, h/2", s.B, { x: (5 * 500) / 6, y: cy });
  equal("Reset: C is cx + u cos60 - u/2, cy - u sin60 - 70", s.C, {
    x: cx + u * Math.cos(Math.PI / 3) - u / 2,
    y: cy - u * Math.sin(Math.PI / 3) - 70,
  });
  equal("the page's applet has names on and the seven other switches off",
    [s.showNames, s.showIncircle, s.showBary, s.showNagel, s.showSpieker,
      s.showIncircleM, s.showBaryM, s.showNagelM],
    [true, false, false, false, false, false, false, false]);

  const wide = C.start({ width: 600, height: 500 });
  equal("the page's first applet (600 x 500) has the same start rule",
    [wide.A.x, wide.B.x, wide.C.x], [100, 500, 300 + 75 * Math.cos(Math.PI / 3) - 75 / 2]);

  const moved = C.withPoint(s, "B", { x: 10, y: 20 });
  equal("withPoint moves only the named corner", [moved.A, moved.C], [s.A, s.C]);
  check("withPoint does not mutate the old position", s.B.x === (5 * 500) / 6);
  check("withPoint ignores an unknown corner", C.withPoint(s, "Z", { x: 0, y: 0 }) === s);

  const toggled = C.withOption(C.withOption(s, "nagel", true), "spieker", true);
  equal("the applet's Nagel and Spieker switches", [toggled.showNagel, toggled.showSpieker], [true, true]);
  check("an unknown switch changes nothing", C.withOption(s, "nope", true) === s);
  const reset = C.reset(toggled);
  equal("reset keeps the switches and the view",
    [reset.width, reset.height, reset.showNagel, reset.showSpieker, reset.B],
    [500, 450, true, true, s.B]);
}

/* ------------------------ 2. a second transcription of the bytecode ----------- */

const plus = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const minus = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const times = (p, k) => ({ x: k * p.x, y: k * p.y });
const inner = (p, q) => p.x * q.x + p.y * q.y;
const outer = (p, q) => p.x * q.y - p.y * q.x;
const norm = (p) => Math.sqrt(inner(p, p));
const length = (p, q) => norm(minus(p, q));
const square = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
const half = (p, q) => times(plus(p, q), 1 / 2);
const isFinitePoint = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);

/** ComputeAngle written as the bytecode's law of cosines, not a dot product. */
function ang(p, q, r) {
  const numerator = (square(p, q) + square(p, r) - square(q, r)) / 2;
  const co = numerator / length(p, q) / length(p, r);
  return Math.acos(Math.min(1, Math.max(-1, co)));
}

/** FindOrientation as the bytecode's expanded determinant. */
function orient(p, q, r) {
  const value = r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - p.y * q.x;
  return value > 0 ? 1 : -1;
}

/** Rotate through an explicit 2x2 matrix. */
function turn(center, q, theta, sense) {
  const dx = q.x - center.x, dy = q.y - center.y;
  const co = Math.cos(theta), si = Math.sin(theta);
  return {
    x: center.x + co * dx + (-sense * si) * dy,
    y: center.y + (sense * si) * dx + co * dy,
  };
}

/** GeoSDoub.Intersect by Cramer's rule, with Java's |det| < 1 guard. */
function meet(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x;
  const c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x;
  const c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (c2 * b1 - c1 * b2) / det, y: (c1 * a2 - c2 * a1) / det };
}

function incenter(p, q, r) {
  const sense = orient(p, q, r);
  const u = turn(p, q, ang(p, q, r) / 2, sense);
  const v = turn(q, r, ang(q, r, p) / 2, sense);
  return meet(p, u, q, v);
}

function excenter(p, q, r) {
  const sense = orient(q, p, r);
  const u = turn(q, r, (Math.PI - ang(q, p, r)) / 2, sense);
  const v = turn(r, q, (Math.PI - ang(r, p, q)) / 2, -sense);
  return meet(q, u, r, v);
}

/** NearestPoint with the SqDist(a,p) < 0.1 early return. */
function proj(p, a, b) {
  if (square(a, p) < 0.1) return { x: p.x, y: p.y };
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = inner(minus(p, a), { x: dx, y: dy }) / (dx * dx + dy * dy);
  return { x: a.x + t * dx, y: a.y + t * dy };
}

function inCircle(p, q, r) {
  const o = incenter(p, q, r);
  const radius = (length(o, proj(o, q, r)) + length(o, proj(o, r, p))
    + length(o, proj(o, p, q))) / 3;
  return { center: o, radius };
}

function exCircle(p, q, r) {
  const o = excenter(p, q, r);
  return { center: o, radius: length(o, proj(o, q, r)) };
}

/** A fresh copy of NagelLineCanvas.Compute(), from the bytecode's field order. */
function bytecodeCompute(A, B, Cc) {
  const D = half(B, Cc), E = half(Cc, A), F = half(A, B);
  const CircleS = inCircle(D, E, F);
  const CircleI = inCircle(A, B, Cc);
  const ExA = exCircle(A, B, Cc), ExB = exCircle(B, Cc, A), ExC = exCircle(Cc, A, B);
  const ExD = exCircle(D, E, F), ExE = exCircle(E, F, D), ExF = exCircle(F, D, E);
  const P = proj(ExA.center, B, Cc);
  const Q = proj(ExB.center, Cc, A);
  const R = proj(ExC.center, A, B);
  const Pm = proj(ExD.center, E, F);
  const Qm = proj(ExE.center, F, D);
  const Rm = proj(ExF.center, D, E);
  return {
    D, E, F, P, Q, R, Pm, Qm, Rm,
    M: meet(A, P, B, Q), G: meet(A, D, B, E),
    I: CircleI.center, S: CircleS.center,
    circles: [CircleI, CircleS],
    ex: [ExA, ExB, ExC, ExD, ExE, ExF],
  };
}

/* --------------------------------- samples ----------------------------------- */

function samples() {
  const out = [C.start({})];
  const rand = rng(66226109);
  for (let i = 0; i < 5000; i++) {
    out.push({
      ...out[0],
      A: { x: 15 + rand() * 470, y: 15 + rand() * 420 },
      B: { x: 15 + rand() * 470, y: 15 + rand() * 420 },
      C: { x: 15 + rand() * 470, y: 15 + rand() * 420 },
    });
  }
  const grid = [25, 60, 110, 180, 260, 340, 470];
  for (const x of grid) for (const y of grid) for (const z of grid) {
    out.push({ ...out[0], A: { x, y }, B: { x: z, y: 25 }, C: { x: 470, y: 425 } });
  }
  return out;
}

const positions = samples();
const usable = positions.filter((s) => C.compute(s).valid);

check("the sample mixes thousands of usable triangles with flat ones",
  usable.length > 3500 && usable.length < positions.length,
  `${usable.length} of ${positions.length} usable`);

{
  let worst = 0;
  for (const s of usable) {
    const m = C.compute(s), ref = bytecodeCompute(s.A, s.B, s.C);
    const size = Math.max(length(s.A, s.B), length(s.B, s.C), length(s.C, s.A));
    for (const name of ["D", "E", "F", "P", "Q", "R", "Pm", "Qm", "Rm", "M", "G", "I", "S"]) {
      worst = Math.max(worst, length(m[name], ref[name]) / size);
    }
  }
  check(`midpoints, six touch points, M, G, I and S match the bytecode on ${usable.length} triangles`,
    worst < 1e-8, `worst relative error ${worst}`);
}

{
  let worst = 0;
  for (const s of usable) {
    const m = C.compute(s), ref = bytecodeCompute(s.A, s.B, s.C);
    worst = Math.max(worst, length(m.CircleI.center, ref.circles[0].center),
      length(m.CircleS.center, ref.circles[1].center),
      Math.abs(m.CircleI.radius - ref.circles[0].radius),
      Math.abs(m.CircleS.radius - ref.circles[1].radius));
  }
  check("both incircles match the second transcription (centre and radius)", worst < 1e-8,
    `worst absolute error ${worst}`);
}

{
  let worst = 0;
  for (const s of usable) {
    const m = C.compute(s), ref = bytecodeCompute(s.A, s.B, s.C);
    const size = Math.max(length(s.A, s.B), length(s.B, s.C), length(s.C, s.A));
    for (const [key, i] of [["ExCircleA", 0], ["ExCircleB", 1], ["ExCircleC", 2],
      ["ExCircleD", 3], ["ExCircleE", 4], ["ExCircleF", 5]]) {
      worst = Math.max(worst, length(m[key].center, ref.ex[i].center) / size,
        Math.abs(m[key].radius - ref.ex[i].radius) / size);
    }
  }
  check("all six excircles match GetExcircle in the bytecode", worst < 1e-8,
    `worst relative error ${worst}`);
}

/* ------------------------- 3. the page's claims, independently ---------------- */

/** Barycentric point of ABC from weights u,v,w. */
function baryABC(A, B, Cc, u, v, w) {
  const total = u + v + w;
  return times(plus(plus(times(A, u), times(B, v)), times(Cc, w)), 1 / total);
}

function exactCenters(A, B, Cc) {
  const a = length(B, Cc), b = length(Cc, A), c = length(A, B);
  const s = (a + b + c) / 2;
  return {
    a, b, c, s,
    I: baryABC(A, B, Cc, a, b, c),
    G: baryABC(A, B, Cc, 1, 1, 1),
    S: baryABC(A, B, Cc, b + c, c + a, a + b),
    M: baryABC(A, B, Cc, s - a, s - b, s - c),
  };
}

/** Nagel point of DEF, converted back to ABC barycentrics. */
function nagelOfMedial(A, B, Cc) {
  const D = half(B, Cc), E = half(Cc, A), F = half(A, B);
  const d = length(E, F), e = length(D, F), f = length(D, E);
  const s = (d + e + f) / 2;
  // D=(0:1:1), E=(1:0:1), F=(1:1:0) in ABC: this point of DEF is a
  // concrete point of the plane, so no conversion formula is needed here.
  return baryABC(D, E, F, s - d, s - e, s - f);
}

/** Position of p on I->M from the side-length centres, independently of the core. */
function param(p, I, M) {
  const d = minus(M, I);
  return inner(minus(p, I), d) / inner(d, d);
}

{
  let worst = 0;
  for (const s of usable) {
    const e = exactCenters(s.A, s.B, s.C);
    const m = C.compute(s);
    worst = Math.max(worst, length(m.I, e.I), length(m.G, e.G), length(m.S, e.S), length(m.M, e.M));
  }
  check("I, G, S and M equal the incenter, centroid, Spieker and Nagel barycentres",
    worst < 1e-6, `worst absolute error ${worst}`);
}

{
  let worst = 0;
  for (const s of usable) {
    const e = exactCenters(s.A, s.B, s.C);
    const T = nagelOfMedial(s.A, s.B, s.C);
    worst = Math.max(worst, length(T, e.I));
  }
  check("the Nagel point of the medial triangle is the incenter of ABC", worst < 1e-6,
    `worst absolute error ${worst}`);
}

{
  let worst = 0;
  for (const s of usable) {
    const e = exactCenters(s.A, s.B, s.C);
    const size = Math.max(e.a, e.b, e.c);
    worst = Math.max(worst,
      Math.abs(outer(minus(e.G, e.I), minus(e.M, e.I))) / size / size,
      Math.abs(outer(minus(e.S, e.I), minus(e.M, e.I))) / size / size);
  }
  check("I, G, S and M are exactly collinear on every triangle", worst < 1e-9,
    `worst relative area ${worst}`);
}

{
  let worst = 0;
  for (const s of usable) {
    const e = exactCenters(s.A, s.B, s.C);
    worst = Math.max(worst,
      Math.abs(param(e.G, e.I, e.M) - 1 / 3),
      Math.abs(param(e.S, e.I, e.M) - 1 / 2));
  }
  check("G is a third and S a half of the way from I to M", worst < 1e-7,
    `worst error ${worst}`);
}

{
  let worst = 0;
  for (const s of usable) {
    const e = exactCenters(s.A, s.B, s.C);
    worst = Math.max(worst,
      Math.abs(length(e.I, e.S) - length(e.S, e.M)) / Math.max(e.a, e.b, e.c),
      Math.abs(length(e.I, e.G) - 2 * length(e.G, e.S)) / Math.max(e.a, e.b, e.c),
      Math.abs(length(e.M, e.G) - 2 * length(e.I, e.G)) / Math.max(e.a, e.b, e.c));
  }
  check("IS = SM, IG = 2·GS and MG = 2·IG on every usable triangle", worst < 1e-7,
    `worst relative error ${worst}`);
}

{
  let worst = 0;
  for (const s of usable) {
    const e = exactCenters(s.A, s.B, s.C);
    const g = param(e.G, e.I, e.M), h = param(e.S, e.I, e.M);
    worst = Math.max(worst, Math.abs(g - 1 / 3), Math.abs(h - 1 / 2));
    if (!(0 < g && g < h && h < 1)) worst = Infinity;
  }
  check("the order along the line is I, G, S, M", worst < 1e-7, `worst error ${worst}`);
}

{
  let worst = 0;
  for (const s of usable) {
    const m = C.compute(s);
    const e = exactCenters(s.A, s.B, s.C);
    worst = Math.max(worst,
      length(m.D, plus(e.G, times(minus(s.A, e.G), -0.5))),
      length(m.E, plus(e.G, times(minus(s.B, e.G), -0.5))),
      length(m.F, plus(e.G, times(minus(s.C, e.G), -0.5))),
      length(m.S, times(plus(e.I, e.M), 0.5)));
  }
  check("homothety at G with ratio -1/2 sends A,B,C to D,E,F and I to S", worst < 1e-6,
    `worst absolute error ${worst}`);
}

{
  let failures = 0;
  for (const s of usable) if (!C.claims(s).all) failures++;
  check(`every page claim holds in the core on all ${usable.length} triangles`, failures === 0,
    `${failures} counterexamples`);
}

{
  let failures = 0;
  for (const s of usable) {
    const q = C.claims(s);
    if (!q.centers || !q.nagelOfMedial || !q.homothety) failures++;
  }
  check("the four centres and the homothety steps hold on every triangle", failures === 0,
    `${failures} failures`);
}

{
  let failures = 0;
  for (const s of usable) {
    const q = C.claims(s);
    if (!q.collinear || !q.ratios || !q.order || !q.midpointIS) failures++;
  }
  check("collinearity, the three ratios and the midpoint identity hold everywhere", failures === 0,
    `${failures} failures`);
}

{
  let failures = 0;
  for (const s of usable) if (!C.claims(s).cevians) failures++;
  check("the excircle cevians meet at M and the medians meet at G", failures === 0,
    `${failures} failures`);
}

{
  let flat = 0, refused = 0;
  for (const s of positions) {
    if (C.compute(s).valid) continue;
    flat++;
    if (C.claims(s) === null) refused++;
  }
  check("flat configurations are refused rather than giving false ratios", flat > 0 && refused === flat,
    `${refused}/${flat} refused`);
}

{
  const straight = { ...C.start({}), A: { x: 20, y: 100 }, B: { x: 200, y: 100 }, C: { x: 470, y: 100 } };
  check("three points on one line have no Nagel line to draw",
    !C.compute(straight).valid && C.claims(straight) === null);
}

{
  const s = C.start({});
  const moved = C.withPoint(s, "C", { x: 80, y: 390 });
  check("the applet's starting triangle and a moved obtuse triangle both satisfy the claim",
    C.claims(s).all === true && C.compute(moved).valid && C.claims(moved).all === true);
}

{
  const s = C.withOption(C.start({}), "nagelM", true);
  const m = C.compute(s);
  const ref = bytecodeCompute(s.A, s.B, s.C);
  check("the medial Nagel construction is present even when its switch is off",
    isFinitePoint(m.Pm) && isFinitePoint(m.Qm) && isFinitePoint(m.Rm)
      && length(m.Pm, ref.Pm) < 1e-8 && s.showNagelM === true);
}

done("nagel-line");
