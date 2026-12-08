#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-circles-through-incenter/three-circles-through-incenter-core.js.
 *
 *   node porting/check-three-circles-through-incenter.mjs
 *
 * 1. State, draggable corners A/B/C, four checkboxes, JSON round-trip, and
 *    collinear/isosceles edge cases.
 * 2. Independent second transcription of the geometry:
 *    - Incenter I by intersecting two unit-vector angle bisectors (not weighted
 *      vertex average).
 *    - Excenters Ia, Ib, Ic by barycentric excenter formulas (not circle-line
 *      intersections).
 *    - Circles CircleA, CircleB, CircleC from their diameters I Ia, I Ib, I Ic
 *      (not circumcenter determinants).
 *    - Points X, Y by reflecting B and A across the internal bisector CI
 *      (not circle-line intersections).
 * 3. Every claim on the cut-the-knot page checked exhaustively over a grid of
 *    triangles plus seeded random triangles (acute, obtuse, right, isosceles).
 */

import { loadCore, check, equal, rng, done } from "./lib/load-core.mjs";

const C = loadCore(
  "three-circles-through-incenter/three-circles-through-incenter-core.js",
  "ThreeCirclesThroughIncenterCore"
);

const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const unit = (v) => {
  const n = Math.hypot(v.x, v.y);
  return n > 0 ? { x: v.x / n, y: v.y / n } : null;
};

/* ------------------------------------------------------------ 1. the state */

{
  const s = C.start();
  const cx = 200, cy = 150, r = 300 / 4.5;
  check("start: A matches init()", dist(s.V[0], { x: cx + r * Math.cos(-1.6), y: cy + r * Math.sin(-1.6) }) < 1e-12);
  check("start: B matches init()", dist(s.V[1], { x: cx + r * Math.cos(-4.0), y: cy + r * Math.sin(-4.0) }) < 1e-12);
  check("start: C matches init()", dist(s.V[2], { x: cx + r * Math.cos(-0.4), y: cy + r * Math.sin(-0.4) }) < 1e-12);
  equal("start: four checkboxes are off", [s.showStatement, s.showPremises, s.showHint, s.showNames],
    [false, false, false, false]);

  const moved = C.withPoint(s, "B", { x: 999, y: -20 });
  equal("a corner is clamped to the canvas", moved.V[1], { x: 396, y: 4 });
  check("the other corners do not move", moved.V[0].x === s.V[0].x && moved.V[2].y === s.V[2].y);
  check("an unknown corner is refused", C.withPoint(s, "D", { x: 0, y: 0 }) === s);

  const toggled = C.withFlag(s, "showHint", true);
  check("a checkbox turns on", toggled.showHint === true && s.showHint === false);
  check("a checkbox turns off", C.withFlag(toggled, "showHint", false).showHint === false);
  check("an unknown checkbox is refused", C.withFlag(s, "showNothing", true) === s);

  const restored = JSON.parse(JSON.stringify(toggled));
  const a = C.compute(toggled), b = C.compute(restored);
  check("the JSON position round-trips", !a.degenerate && !b.degenerate && dist(a.X, b.X) < 1e-9 && dist(a.Y, b.Y) < 1e-9);

  const flat = C.compute({ ...s, V: [{ x: 10, y: 10 }, { x: 100, y: 10 }, { x: 200, y: 10 }] });
  check("a collinear triangle is flagged degenerate", flat.degenerate === true && flat.I === null && flat.X === null);

  // Exact isosceles triangle with AC = BC: CircleC is tangent to AC at A and BC at B.
  const iso = C.compute({ ...s, V: [{ x: 120, y: 220 }, { x: 280, y: 220 }, { x: 200, y: 80 }] });
  check("isosceles AC = BC: CircleC is tangent at A (X = A)", !iso.degenerate && dist(iso.X, iso.A) < 1e-5);
  check("isosceles AC = BC: CircleC is tangent at B (Y = B)", !iso.degenerate && dist(iso.Y, iso.B) < 1e-5);
  check("isosceles AC = BC: AX = BY = 0", iso.ax < 1e-5 && iso.by < 1e-5 && iso.isosceles === true);
  // Check tangent condition: C'A perpendicular to AC
  const cPrime = iso.circles[2].center;
  check("isosceles AC = BC: radius C'A is perpendicular to AC",
    Math.abs(dot(sub(cPrime, iso.A), sub(iso.C, iso.A))) < 1e-5);
}

/* ----------------------------------- 2. independent second transcription */

function lineIntersect2(p, q, r, s) {
  const rx = q.x - p.x, ry = q.y - p.y;
  const sx = s.x - r.x, sy = s.y - r.y;
  const den = rx * sy - ry * sx;
  if (!(Math.abs(den) >= 1e-9)) return null;
  const t = ((r.x - p.x) * sy - (r.y - p.y) * sx) / den;
  return { x: p.x + rx * t, y: p.y + ry * t };
}

function reflect2(p, a, b) {
  const u = unit(sub(b, a));
  if (!u) return null;
  const ap = sub(p, a);
  const proj = dot(ap, u);
  const f = add(a, mul(u, proj));
  return sub(mul(f, 2), p);
}

function pointLineDist(p, a, b) {
  const len = dist(a, b);
  return len > 0 ? Math.abs(cross(sub(b, a), sub(p, a))) / len : NaN;
}

function independent(V) {
  const [A, B, Cc] = V;
  const area = Math.abs(cross(sub(B, A), sub(Cc, A))) / 2;
  if (area < 5) return null;
  const la = dist(B, Cc), lb = dist(Cc, A), lc = dist(A, B);

  // Incenter via intersection of unit-vector angle bisectors at A and B.
  const dirA = add(unit(sub(B, A)), unit(sub(Cc, A)));
  const dirB = add(unit(sub(A, B)), unit(sub(Cc, B)));
  const I = lineIntersect2(A, add(A, dirA), B, add(B, dirB));
  if (!I) return null;

  // Excenters via barycentric formulas: (-a A + b B + c C) / (-a + b + c), etc.
  const Ia = mul(add(add(mul(A, -la), mul(B, lb)), mul(Cc, lc)), 1 / (-la + lb + lc));
  const Ib = mul(add(add(mul(A, la), mul(B, -lb)), mul(Cc, lc)), 1 / (la - lb + lc));
  const Ic = mul(add(add(mul(A, la), mul(B, lb)), mul(Cc, -lc)), 1 / (la + lb - lc));
  const excenters = [Ia, Ib, Ic];

  // Circles from their diameters I Ia, I Ib, I Ic.
  const circles = excenters.map((Ex) => ({
    center: mul(add(I, Ex), 0.5),
    radius: dist(I, Ex) / 2,
  }));

  // Reflection in CI: when AC != BC, X = reflect(B, CI) and Y = reflect(A, CI).
  const isIso = Math.abs(lb - la) < 1e-4;
  const X = isIso ? A : reflect2(B, Cc, I);
  const Y = isIso ? B : reflect2(A, Cc, I);

  return { I, excenters, circles, X, Y, ax: dist(A, X), by: dist(B, Y) };
}

const triangles = [];
// Grid of triangles anchored on two edges (includes acute, obtuse, right, isosceles)
const anchors = [
  [{ x: 80, y: 230 }, { x: 310, y: 230 }],
  [{ x: 110, y: 90 }, { x: 260, y: 210 }],
  [{ x: 60, y: 250 }, { x: 340, y: 70 }],
];
for (const [A, B] of anchors) {
  for (let x = 25; x <= 375; x += 22) {
    for (let y = 25; y <= 275; y += 22) triangles.push([A, B, { x, y }]);
  }
}
// Seeded random triangles across the canvas
const next = rng(2009);
for (let i = 0; i < 800; i++) {
  triangles.push([
    { x: 20 + next() * 360, y: 20 + next() * 260 },
    { x: 20 + next() * 360, y: 20 + next() * 260 },
    { x: 20 + next() * 360, y: 20 + next() * 260 },
  ]);
}

let compared = 0, obtuse = 0, acute = 0, rightCount = 0;
const close = (label, a, b, tol) => check(label, a && b && dist(a, b) <= tol,
  a && b ? `${JSON.stringify(a)} vs ${JSON.stringify(b)} (d=${dist(a, b)})` : "a point was missing");
const closeNum = (label, a, b, tol) => check(label, Number.isFinite(a) && Math.abs(a - b) <= tol, `${a} vs ${b}`);

for (let i = 0; i < triangles.length; i++) {
  const V = triangles[i];
  const ref = independent(V);
  if (!ref) continue;
  const r = C.compute({ ...C.start(), V });
  if (r.degenerate) continue;
  const scale = r.scale;
  const tol = 1e-4 * scale;
  const [A, B, Cc] = V;

  // Skip near-collinear cases where excenters shoot far to infinity
  const maxCoord = Math.max(...ref.excenters.flatMap((p) => [Math.abs(p.x), Math.abs(p.y)]));
  if (maxCoord > 50 * scale) continue;

  compared++;
  close(`case ${i}: incenter I matches independent bisector intersection`, r.I, ref.I, tol);
  for (let k = 0; k < 3; k++) {
    close(`case ${i}: excenter ${k} matches barycentric formula`, r.excenters[k], ref.excenters[k], tol);
    close(`case ${i}: circle ${k} center is midpoint of I and excenter`, r.circles[k].center, ref.circles[k].center, tol);
    closeNum(`case ${i}: circle ${k} radius is half diameter`, r.circles[k].radius, ref.circles[k].radius, tol);
  }
  close(`case ${i}: X matches reflection of B across CI`, r.X, ref.X, tol);
  close(`case ${i}: Y matches reflection of A across CI`, r.Y, ref.Y, tol);

  // Claim 1: AX = BY
  closeNum(`case ${i}: AX = BY`, r.ax, r.by, tol);
  check(`case ${i}: equalAXBY flag is true`, r.equalAXBY === true);

  // Claim 2: Internal bisector CI and external bisectors Ae, Be concur at Ic
  const Ic = r.excenters[2];
  closeNum(`case ${i}: Ic lies on internal bisector CI`, pointLineDist(Ic, Cc, r.I), 0, tol);
  closeNum(`case ${i}: Ic lies on external bisector Ae`, pointLineDist(Ic, r.extLines[0].p, r.extLines[0].q), 0, tol);
  closeNum(`case ${i}: Ic lies on external bisector Be`, pointLineDist(Ic, r.extLines[1].p, r.extLines[1].q), 0, tol);

  // Claim 3: AI perp AIc and BI perp BIc
  const dotA = dot(sub(r.I, A), sub(Ic, A)) / Math.max(1, dist(r.I, A) * dist(Ic, A));
  const dotB = dot(sub(r.I, B), sub(Ic, B)) / Math.max(1, dist(r.I, B) * dist(Ic, B));
  closeNum(`case ${i}: AI perpendicular to AIc`, dotA, 0, 1e-6);
  closeNum(`case ${i}: BI perpendicular to BIc`, dotB, 0, 1e-6);

  // Claim 4 & 5: IAIcB is cyclic on CircleC, center C' lies on CI
  const cC = r.circles[2];
  closeNum(`case ${i}: Ic lies on CircleC`, dist(cC.center, Ic), cC.radius, tol);
  closeNum(`case ${i}: center C' lies on internal bisector CI`, pointLineDist(cC.center, Cc, r.I), 0, tol);

  // Classify triangle angles
  const d0 = dot(sub(B, A), sub(Cc, A));
  const d1 = dot(sub(A, B), sub(Cc, B));
  const d2 = dot(sub(A, Cc), sub(B, Cc));
  if (Math.min(d0, d1, d2) < -1e-6) obtuse++;
  else if (Math.min(Math.abs(d0), Math.abs(d1), Math.abs(d2)) < 1e-6) rightCount++;
  else acute++;
}

/* ------------------------------------------- 3. summary and special cases */

{
  const s = C.start();
  const r = C.compute(s);
  check("starting triangle is non-degenerate with AC != BC", !r.degenerate && !r.isosceles);
  closeNum("starting triangle: AX = BY", r.ax, r.by, 1e-9);
  check("starting triangle: X is reflection of B in CI", dist(r.X, C.reflect(r.B, r.C, r.I)) < 1e-9);
  check("starting triangle: Y is reflection of A in CI", dist(r.Y, C.reflect(r.A, r.C, r.I)) < 1e-9);

  // Right triangle check
  const rt = C.compute({ ...s, V: [{ x: 80, y: 240 }, { x: 300, y: 240 }, { x: 80, y: 100 }] });
  closeNum("right triangle: AX = BY", rt.ax, rt.by, 1e-9);
  check("right triangle: reflection in CI swaps A <-> Y", dist(rt.Y, C.reflect(rt.A, rt.C, rt.I)) < 1e-9);

  // GetCircle average radius equals true circumradius
  const cExact = C.circumcenter(r.A, r.B, r.I);
  closeNum("GetCircle average radius equals circumradius", r.circles[2].radius, C.distance(cExact, r.A), 1e-9);

  check("tested over 1000 triangles", compared > 1000);
  check("tested acute triangles", acute > 100);
  check("tested obtuse triangles", obtuse > 500);
}

done("three-circles-through-incenter");
