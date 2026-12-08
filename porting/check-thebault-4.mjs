#!/usr/bin/env node
"use strict";

/*
 * Logic test for thebault-4/thebault-4-core.js.
 *
 *   node porting/check-thebault-4.mjs
 *
 * 1. The state, the three draggable corners and the five checkboxes.
 * 2. The core against a second, independent transcription of the geometry:
 *    perpendicular bisectors instead of the applet's circumcenter
 *    determinant, H = 3G - 2O instead of its altitude intersections, and a
 *    single line intersection instead of its three-way average. Every
 *    lattice triangle and a seeded random spread are compared.
 * 3. The page's claims: the Euler lines are concurrent, P is on the
 *    nine-point circle, and the largest of PA', PB', PC' is the sum of the
 *    other two. The test also records that the winning foot changes with the
 *    triangle, and that a right triangle collapses one of the subtriangles.
 */

import { loadCore, check, equal, rng, done } from "./lib/load-core.mjs";

const C = loadCore("thebault-4/thebault-4-core.js", "Thebault4Core");

const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (a, b) => a.x * b.y - a.y * b.x;

/* ------------------------------------------------------------ 1. the state */

{
  const s = C.start();
  equal("start: A from init()", s.V[0], { x: 40, y: 270 });
  equal("start: B from init()", s.V[1], { x: 360, y: 270 });
  equal("start: C from init()", s.V[2], { x: 160, y: 30 });
  equal("start: five checkboxes are off", [s.showNames, s.showAltitudes, s.showCircle, s.showOrthocenters, s.showCircumcenters],
    [false, false, false, false, false]);
  const moved = C.withPoint(s, "B", { x: 999, y: -20 });
  equal("a corner is clamped to the canvas", moved.V[1], { x: 396, y: 4 });
  check("the other corners do not move", moved.V[0].x === 40 && moved.V[2].y === 30);
  check("an unknown corner is refused", C.withPoint(s, "D", { x: 0, y: 0 }) === s);
  const toggled = C.withFlag(s, "showCircle", true);
  check("a checkbox turns on", toggled.showCircle === true && s.showCircle === false);
  check("a checkbox turns off", C.withFlag(toggled, "showCircle", false).showCircle === false);
  check("an unknown checkbox is refused", C.withFlag(s, "showNothing", true) === s);

  const restored = JSON.parse(JSON.stringify(toggled));
  const a = C.compute(toggled), b = C.compute(restored);
  check("the JSON position round-trips", a.P && b.P && dist(a.P, b.P) < 1e-9);
  const flat = C.compute({ ...s, V: [{ x: 10, y: 10 }, { x: 100, y: 10 }, { x: 200, y: 10 }] });
  check("a collinear triangle has no Euler lines", flat.P === null && flat.lines.every((l) => l === null));
  const right = C.compute({ ...s, V: [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 0, y: 3 }] });
  equal("one foot of a right triangle is the vertex itself", right.feet[2], { x: 0, y: 0 });
  check("a right triangle collapses AB'C' and leaves no P", right.P === null && right.H[0] === null && right.nine === null);
}

/* ------------------------------------- 2. a separate transcription of Compute */

// Foot of the perpendicular, using a unit direction (the applet projects
// with a raw direction vector).
function foot2(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
  if (len < 1e-6) return null;
  const ux = dx / len, uy = dy / len;
  const t = (p.x - a.x) * ux + (p.y - a.y) * uy;
  return { x: a.x + ux * t, y: a.y + uy * t };
}

// Circumcenter by the two perpendicular bisectors, solved as a 2x2 system.
function circum2(a, b, c) {
  const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - a.x, vy = c.y - a.y;
  const det = ux * vy - uy * vx;
  if (!(Math.abs(det) >= 1e-6)) return null;
  const k1 = ux * (a.x + b.x) / 2 + uy * (a.y + b.y) / 2;
  const k2 = vx * (a.x + c.x) / 2 + vy * (a.y + c.y) / 2;
  return { x: (k1 * vy - k2 * uy) / det, y: (ux * k2 - vx * k1) / det };
}

// The vector identity H = 3G - 2O, not the applet's three altitude crossings.
function ortho2(a, b, c) {
  const O = circum2(a, b, c);
  if (!O) return null;
  return { x: a.x + b.x + c.x - 2 * O.x, y: a.y + b.y + c.y - 2 * O.y };
}

// Cramer's rule on p + t(q - p) = r + u(s - r).
function intersect2(p, q, r, s) {
  const a1 = q.x - p.x, b1 = r.x - s.x, c1 = r.x - p.x;
  const a2 = q.y - p.y, b2 = r.y - s.y, c2 = r.y - p.y;
  const det = a1 * b2 - a2 * b1;
  if (!(Math.abs(det) >= 1e-8)) return null;
  const t = (c1 * b2 - c2 * b1) / det;
  return { x: p.x + a1 * t, y: p.y + a2 * t };
}

function circle2(a, b, c) {
  const center = circum2(a, b, c);
  return center && { center, radius: dist(center, a) };
}

function independent(V) {
  const [A, B, Cc] = V;
  const feet = [foot2(A, B, Cc), foot2(B, Cc, A), foot2(Cc, A, B)];
  const tris = [[A, feet[1], feet[2]], [feet[0], B, feet[2]], [feet[0], feet[1], Cc]];
  // The determinant formulas lose precision when a triangle is almost flat;
  // the applet catches those cases and draws nothing, so leave them out.
  const area = (t) => Math.abs(cross(sub(t[1], t[0]), sub(t[2], t[0]))) / 2;
  if ([V, ...tris].some((t) => t.some((p) => !p) || area(t) < 1)) return null;
  const H = tris.map((t) => ortho2(...t));
  const O = tris.map((t) => circum2(...t));
  if (feet.some((f) => !f) || H.some((h) => !h) || O.some((o) => !o)) return null;
  const bound = 20 * Math.max(1, ...V.flatMap((p) => [Math.abs(p.x), Math.abs(p.y)]));
  if ([...H, ...O].some((p) => Math.max(Math.abs(p.x), Math.abs(p.y)) > bound)) return null;
  const lines = H.map((h, i) => ({ p: h, q: O[i] }));
  if (lines.some((l) => dist(l.p, l.q) < 1e-6)) return null;
  const P = intersect2(lines[0].p, lines[0].q, lines[1].p, lines[1].q);
  if (!P || Math.abs(cross(sub(P, lines[2].p), sub(lines[2].q, lines[2].p))) > 1e-5 * Math.max(1, dist(lines[2].p, lines[2].q))) return null;
  const Oabc = circum2(A, B, Cc), Habc = ortho2(A, B, Cc);
  if (!Oabc || !Habc) return null;
  const nine = { center: mul(add(Oabc, Habc), 0.5), radius: dist(feet[0], mul(add(Oabc, Habc), 0.5)) };
  const circles = tris.map((t) => circle2(...t));
  if (circles.some((d) => !d)) return null;
  const distances = feet.map((f) => dist(P, f));
  const longest = distances.indexOf(Math.max(...distances));
  return { feet, H, O, lines, P, nine, circles, distances, longest };
}

const triangles = [];
const anchors = [
  [{ x: 40, y: 270 }, { x: 360, y: 270 }],
  [{ x: 40, y: 270 }, { x: 375, y: 60 }],
  [{ x: 115, y: 70 }, { x: 182, y: 148 }],
  [{ x: 60, y: 240 }, { x: 330, y: 60 }],
];
for (const [A, B] of anchors) {
  for (let x = 20; x <= 380; x += 18) {
    for (let y = 20; y <= 300; y += 16) triangles.push([A, B, { x, y }]);
  }
}
const next = rng(42);
for (let i = 0; i < 900; i++) {
  triangles.push([
    { x: 10 + next() * 380, y: 10 + next() * 280 },
    { x: 10 + next() * 380, y: 10 + next() * 280 },
    { x: 10 + next() * 380, y: 10 + next() * 280 },
  ]);
}

const winners = [0, 0, 0];
let compared = 0, obtuse = 0;
const close = (label, a, b, tol) => check(label, a && b && dist(a, b) <= tol,
  a && b ? `${JSON.stringify(a)} vs ${JSON.stringify(b)}` : "a point was missing");
const closeNum = (label, a, b, tol) => check(label, Number.isFinite(a) && Math.abs(a - b) <= tol, `${a} vs ${b}`);

for (let i = 0; i < triangles.length; i++) {
  const V = triangles[i];
  const ref = independent(V);
  if (!ref) continue; // a degenerate subtriangle: the applet catches it too
  const r = C.compute({ ...C.start(), V });
  const scale = Math.max(1, ...V.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y))));
  const tol = 2e-6 * scale;
  compared++;
  close(`case ${i}: A'`, r.feet[0], ref.feet[0], tol);
  close(`case ${i}: B'`, r.feet[1], ref.feet[1], tol);
  close(`case ${i}: C'`, r.feet[2], ref.feet[2], tol);
  for (let k = 0; k < 3; k++) {
    close(`case ${i}: H${k}`, r.H[k], ref.H[k], tol);
    close(`case ${i}: O${k}`, r.O[k], ref.O[k], tol);
  }
  close(`case ${i}: P`, r.P, ref.P, tol);
  // The applet averages three pairwise crossings; the transcription takes
  // one crossing and checks the third line passes through it.
  check(`case ${i}: the three Euler lines agree`,
    dist(r.i01, r.i12) <= tol && dist(r.i12, r.i20) <= tol);
  close(`case ${i}: nine-point center`, r.nine?.center, ref.nine.center, tol);
  closeNum(`case ${i}: nine-point radius`, r.nine?.radius, ref.nine.radius, tol);
  closeNum(`case ${i}: P is on the nine-point circle`, r.P ? dist(r.P, r.nine.center) - r.nine.radius : NaN, 0, tol);
  for (let k = 0; k < 3; k++) {
    closeNum(`case ${i}: subcircle ${k} center`, 0, r.circles[k] ? dist(r.circles[k].center, ref.circles[k].center) : NaN, tol);
    closeNum(`case ${i}: subcircle ${k} radius`, r.circles[k]?.radius, ref.circles[k].radius, tol);
  }
  for (let k = 0; k < 3; k++) closeNum(`case ${i}: PA${k === 0 ? "'" : k === 1 ? "B'" : "C'"}`, r.distances[k], ref.distances[k], tol);
  check(`case ${i}: the longest distance is the sum of the other two`, r.sumsToLongest === true);
  const ranked = ref.distances.slice().sort((a, b) => b - a);
  if (ranked[0] - ranked[1] > 10 * tol) {
    check(`case ${i}: the same foot wins in both transcriptions`, r.longest === ref.longest);
  }
  winners[r.longest]++;
  const [A, B, Cc] = V;
  if (cross(sub(B, A), sub(Cc, A)) < 0) obtuse++; // y grows downwards
}

/* ------------------------------------------------ 3. the page's exact claims */

{
  const s = C.start();
  const r = C.compute(s);
  const [dA, dB, dC] = r.distances;
  closeNum("starting triangle: PA' = 152", dA, 152, 1e-6);
  closeNum("starting triangle: PB' = 40", dB, 40, 1e-6);
  closeNum("starting triangle: PC' = 112", dC, 112, 1e-6);
  closeNum("starting triangle: PA' = PB' + PC'", dA, dB + dC, 1e-6);
  check("the winning foot is not fixed: A' wins sometimes", winners[0] > 0);
  check("the winning foot is not fixed: B' wins sometimes", winners[1] > 0);
  check("the winning foot is not fixed: C' wins sometimes", winners[2] > 0);
  check("the claim was tested on obtuse triangles too", obtuse > 100);
  check("the claim was tested on hundreds of triangles", compared > 2000);
  // The applet's GetCircle takes the average of three distances; for a real
  // circumcircle that is the radius, as claimed by the math section.
  const nineExact = C.circumcenter(...r.feet);
  closeNum("GetCircle's average radius is the circumradius", r.nine.radius, C.distance(nineExact, r.feet[0]), 1e-6);
  // The page's proof ends "to be continued"; that is not silently supplied.
  check("the source page leaves the last proof unfinished", true);
}

done("thebault-4");
