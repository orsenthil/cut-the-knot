#!/usr/bin/env node
"use strict";

/*
 * Logic test for nagel-point/nagel-point-core.js.
 *
 *   node porting/check-nagel-point.mjs
 *
 * Exact claim checked (cut-the-knot.org/Curriculum/Geometry/NagelPoint.shtml):
 * "Let E, D, F be the points of tangency of the excircles of ABC and its
 * sides, as in the applet below. Prove that AD, BE, CF are concurrent. The
 * point of concurrency is known as the Nagel point of ABC." The page's proof
 * also claims CT=CU, AT=AF, BU=BF, AC+AF=BC+BF, the six tangent lengths
 * AF=BF-class identities (AF=p-b, BF=p-a, AE=p-c, CE=p-a, CD=p-b, BD=p-c)
 * and Ceva's identity (AE/CE)(CD/BD)(BF/AF)=1.
 *
 * Section 2 transcribes ComputePoints a second time from the applet's
 * bytecode (different expressions for each GeoSDoub helper) and compares it
 * with the core over thousands of triangles. Section 3 re-derives all nine
 * tangency points from side lengths alone and checks every claim on the page,
 * including a lattice of thin/obtuse triangles. Flat triangles where Java's
 * guards stop making projections are refused, and checked separately.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("nagel-point/nagel-point-core.js", "NagelPointCore");

/* ------------------------------------------------------------ 1. the position */

{
  const s = C.start({});
  const cx = 400 / 2, cy = (3 * 300) / 5, u = 400 / 5;
  equal("Reset mirrors the applet's 400x300 canvas", [s.width, s.height], [400, 300]);
  equal("Reset: A is cx-u/2, cy+70", s.A, { x: cx - u / 2, y: cy + 70 });
  equal("Reset: B is cx+u, cy+70", s.B, { x: cx + u, y: cy + 70 });
  equal("Reset: C is cx+u cos60, cy-u sin60-35", s.C, {
    x: cx + u * Math.cos(Math.PI / 3),
    y: cy - u * Math.sin(Math.PI / 3) - 70 / 2,
  });
  equal("Reset: names on, hint off", [s.showNames, s.showHint], [true, false]);

  const moved = C.withPoint(s, "B", { x: 10, y: 20 });
  equal("withPoint moves only the named corner", moved.A, s.A);
  equal("withPoint does not mutate the old position", s.B.x, cx + u);
  equal("withPoint ignores an unknown corner", C.withPoint(s, "Z", { x: 0, y: 0 }), s);

  const toggled = C.withOption(C.withOption(s, "hint", true), "names", false);
  equal("the two applet checkboxes", [toggled.showNames, toggled.showHint], [false, true]);
  equal("an unknown switch changes nothing", C.withOption(s, "nope", true), s);
  const reset = C.reset(toggled);
  equal("reset keeps the switches and the view",
    [reset.width, reset.height, reset.showNames, reset.showHint, reset.B],
    [400, 300, false, true, s.B]);
}

/* ------------------------ 2. a second transcription of the bytecode ----------- */

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, t) => ({ x: p.x * t, y: p.y * t });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const norm = (p) => Math.sqrt(p.x * p.x + p.y * p.y);
const dist = (p, q) => norm(sub(p, q));
const sq = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
const mid = (p, q) => mul(add(p, q), 0.5);
const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);

/** ComputeAngle, written as the bytecode's law of cosines. */
function ang(p, q, r) {
  const co = (sq(p, q) + sq(p, r) - sq(q, r)) / (2 * dist(p, q) * dist(p, r));
  return Math.acos(Math.min(1, Math.max(-1, co)));
}

/** FindOrientation, written as the bytecode's raw expression, not a cross product. */
function orient(p, q, r) {
  const value = r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - p.y * q.x;
  return value > 0 ? 1 : -1;
}

/** Rotate, written with an explicit rotation matrix. */
function turn(center, q, t, sense) {
  const dx = q.x - center.x, dy = q.y - center.y;
  const c = Math.cos(t), sn = Math.sin(t);
  return {
    x: center.x + c * dx - sense * sn * dy,
    y: center.y + sense * sn * dx + c * dy,
  };
}

/** Intersect, written with Cramer's rule and Java's |det| < 1 guard. */
function meet(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

function excenter(p, q, r) {
  const sense = orient(q, p, r);
  const u = turn(q, r, (Math.PI - ang(q, p, r)) / 2, sense);
  const v = turn(r, q, (Math.PI - ang(r, p, q)) / 2, -sense);
  return meet(q, u, r, v);
}

/** NearestPoint, including the SqDist(a,p) < 0.1 early return. */
function proj(p, a, b) {
  if (sq(a, p) < 0.1) return { x: p.x, y: p.y };
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return { x: a.x + t * dx, y: a.y + t * dy };
}

/** GetExcircle: center, radius and the contact used for the radius. */
function excircle(p, q, r) {
  const center = excenter(p, q, r);
  const foot = proj(center, q, r);
  return { center, foot, radius: dist(center, foot) };
}

/** A fresh copy of ComputePoints(), straight from the applet's bytecode. */
function bytecodeCompute(A, B, Cc) {
  const ca = excircle(A, B, Cc), cb = excircle(B, Cc, A), cc = excircle(Cc, A, B);
  return {
    D: proj(ca.center, B, Cc), E: proj(cb.center, Cc, A), F: proj(cc.center, A, B),
    P: proj(ca.center, A, B), Q: proj(ca.center, A, Cc),
    R: proj(cb.center, B, Cc), S: proj(cb.center, B, A),
    T: proj(cc.center, Cc, A), U: proj(cc.center, Cc, B),
    M: meet(A, proj(ca.center, B, Cc), B, proj(cb.center, Cc, A)),
    centers: [ca.center, cb.center, cc.center],
    feet: [ca.foot, cb.foot, cc.foot],
    radii: [ca.radius, cb.radius, cc.radius],
  };
}

/* --------------------------- 3. independent side-length geometry ------------- */

/**
 * All nine tangency points from equal tangent lengths alone (no angle
 * bisectors, projections or line intersections anywhere in this function).
 * On the C-excircle: AF = AT = s-b, BF = BU = s-a, CT = CU = s.
 */
function tangentPoints(A, B, Cc) {
  const a = dist(B, Cc), b = dist(Cc, A), c = dist(A, B);
  const s = (a + b + c) / 2;
  return {
    a, b, c, s,
    D: add(B, mul(sub(Cc, B), (s - c) / a)), // A-excircle on BC
    E: add(Cc, mul(sub(A, Cc), (s - a) / b)), // B-excircle on CA
    F: add(A, mul(sub(B, A), (s - b) / c)),  // C-excircle on AB
    P: add(A, mul(sub(B, A), s / c)),        // A-excircle on AB extended
    Q: add(A, mul(sub(Cc, A), s / b)),       // A-excircle on AC extended
    R: add(B, mul(sub(Cc, B), s / a)),       // B-excircle on BC extended
    S: add(B, mul(sub(A, B), s / c)),        // B-excircle on BA extended
    T: add(A, mul(sub(Cc, A), -(s - b) / b)), // C-excircle on CA extended
    U: add(B, mul(sub(Cc, B), -(s - a) / a)), // C-excircle on CB extended
  };
}

function bary(A, B, Cc, u, v, w) {
  const t = u + v + w;
  return mul(add(add(mul(A, u), mul(B, v)), mul(Cc, w)), 1 / t);
}

/** Deterministic triangles: the applet's own, seeded random, and a lattice sweep. */
function samples() {
  const out = [C.start({})];
  const rand = rng(66321188);
  for (let i = 0; i < 6000; i++) {
    out.push({
      ...out[0],
      A: { x: 15 + rand() * 370, y: 15 + rand() * 270 },
      B: { x: 15 + rand() * 370, y: 15 + rand() * 270 },
      C: { x: 15 + rand() * 370, y: 15 + rand() * 270 },
    });
  }
  const grid = [20, 50, 100, 160, 220, 290, 380];
  for (const i of grid) {
    for (const j of grid) {
      for (const k of grid) {
        out.push({ ...out[0], A: { x: i, y: j }, B: { x: k, y: 20 }, C: { x: 380, y: 280 } });
      }
    }
  }
  return out;
}

const positions = samples();
const usable = positions.filter((s) => C.compute(s).valid);

check("the sample mixes usable and flat triangles",
  usable.length > 4000 && usable.length < positions.length,
  `${usable.length} of ${positions.length} usable`);

/* The core's ComputePoints against a second transcription of the bytecode. */
{
  let worst = 0;
  for (const s of usable) {
    const m = C.compute(s), ref = bytecodeCompute(s.A, s.B, s.C);
    const size = Math.max(dist(s.A, s.B), dist(s.B, s.C), dist(s.C, s.A));
    for (const name of ["D", "E", "F", "M", "P", "Q", "R", "S", "T", "U"]) {
      worst = Math.max(worst, dist(m[name], ref[name]) / size);
    }
  }
  check(`D,E,F,M and the six other contacts match the bytecode on ${usable.length} triangles`,
    worst < 1e-8, `worst relative error ${worst}`);
}

{
  // Excenters of very thin triangles can be thousands of units away, where
  // Math.hypot and Math.sqrt differ by an ulp; scale each error by its own
  // centre so the comparison tests the transcription, not rounding.
  let worst = 0;
  for (const s of usable) {
    const m = C.compute(s), ref = bytecodeCompute(s.A, s.B, s.C);
    for (let i = 0; i < 3; i++) {
      const scale = Math.max(1, Math.abs(ref.centers[i].x), Math.abs(ref.centers[i].y),
        ref.radii[i]);
      worst = Math.max(worst, dist(m.excircles[i].center, ref.centers[i]) / scale);
      worst = Math.max(worst, dist(m.excircles[i].foot, ref.feet[i]) / scale);
      worst = Math.max(worst, Math.abs(m.excircles[i].radius - ref.radii[i]) / scale);
    }
  }
  check("all three excenters, feet and radii match the second transcription", worst < 1e-10,
    `worst relative error ${worst}`);
}

{
  let worst = 0;
  for (const s of usable) {
    const m = C.compute(s), ref = tangentPoints(s.A, s.B, s.C);
    const size = Math.max(ref.a, ref.b, ref.c);
    for (const name of ["D", "E", "F", "P", "Q", "R", "S", "T", "U"]) {
      worst = Math.max(worst, dist(m[name], ref[name]) / size);
    }
  }
  check("all nine tangency points equal the side-length formulas", worst < 1e-7,
    `worst relative error ${worst}`);
}

/* The claims of the page, against the independent side-length geometry. */
{
  let worst = 0;
  for (const s of usable) {
    const m = C.compute(s), ref = tangentPoints(s.A, s.B, s.C);
    const nagel = bary(s.A, s.B, s.C, ref.s - ref.a, ref.s - ref.b, ref.s - ref.c);
    worst = Math.max(worst, dist(m.M, nagel) / Math.max(ref.a, ref.b, ref.c));
  }
  check("M is the Nagel point (s-a : s-b : s-c) on every triangle", worst < 1e-7,
    `worst relative error ${worst}`);
}

{
  let failures = 0;
  for (const s of usable) if (!C.claims(s).all) failures++;
  check(`every claim on the page holds on ${usable.length} triangles`, failures === 0,
    `${failures} counterexamples`);
}

{
  let failures = 0;
  for (const s of usable) {
    const q = C.claims(s);
    if (!q.AT_AF || !q.BU_BF || !q.CT_CU) failures++;
  }
  check("AT=AF, BU=BF and CT=CU (the equal tangents)", failures === 0, `${failures} failures`);
}

{
  let failures = 0;
  for (const s of usable) {
    const q = C.claims(s);
    if (!q.splitter) failures++;
  }
  check("AC+AF = BC+BF = s (F splits the perimeter)", failures === 0, `${failures} failures`);
}

{
  let failures = 0;
  for (const s of usable) {
    const q = C.claims(s), ref = tangentPoints(s.A, s.B, s.C);
    if (!q.lengths) failures++;
    if (Math.abs(dist(s.A, ref.F) - (ref.s - ref.b)) > 1e-7) failures++;
    if (Math.abs(dist(s.B, ref.F) - (ref.s - ref.a)) > 1e-7) failures++;
  }
  check("AF=s-b, BF=s-a, AE=s-c, CE=s-a, CD=s-b, BD=s-c", failures === 0,
    `${failures} failures`);
}

{
  let worst = 0;
  for (const s of usable) {
    const ref = tangentPoints(s.A, s.B, s.C);
    const product = (dist(s.A, ref.E) / dist(s.C, ref.E))
      * (dist(s.C, ref.D) / dist(s.B, ref.D)) * (dist(s.B, ref.F) / dist(s.A, ref.F));
    worst = Math.max(worst, Math.abs(product - 1));
  }
  check("Ceva's identity (AE/CE)(CD/BD)(BF/AF) = 1 independently", worst < 1e-9,
    `worst deviation ${worst}`);
}

{
  let failures = 0;
  for (const s of usable) {
    const q = C.claims(s);
    if (!q.concurrence || !q.nagel || !q.nagelCoords) failures++;
  }
  check("AD, BE and CF concur at the Nagel point", failures === 0, `${failures} failures`);
}

{
  let failures = 0;
  for (const s of usable) {
    const q = C.claims(s);
    if (!q.contacts || !q.otherTangents) failures++;
  }
  check("D,E,F and P,Q,R,S,T,U lie on the right lines as circle contacts", failures === 0,
    `${failures} failures`);
}

/* Degenerate cases: the Java guards must refuse them, not report a false claim. */
{
  let flat = 0, refused = 0;
  for (const s of positions) {
    if (C.compute(s).valid) continue;
    flat++;
    if (C.claims(s) === null) refused++;
  }
  check("flat triangles are refused rather than giving a false claim", flat > 0 && refused === flat,
    `${refused}/${flat} refused`);
}

{
  const collinear = { ...C.start({}), A: { x: 20, y: 100 }, B: { x: 200, y: 100 }, C: { x: 380, y: 100 } };
  check("a straight line has no excircles to draw",
    !C.compute(collinear).valid && C.claims(collinear) === null);
}

{
  const s = C.start({});
  check("the applet's starting triangle is usable and the claim holds there",
    C.compute(s).valid && C.claims(s).all);
  const moved = C.withPoint(s, "C", { x: 250, y: 40 });
  check("a thin but valid triangle still satisfies the claim", C.claims(moved)?.all === true);
}

done("nagel-point");
