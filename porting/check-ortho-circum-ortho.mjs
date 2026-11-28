#!/usr/bin/env node
"use strict";

/*
 * Logic test for ortho-circum-ortho/ortho-circum-ortho-core.js.
 *
 *   node porting/check-ortho-circum-ortho.mjs
 *
 * Part 1 checks the moves, options and the demo's "done" result.
 * Part 2 checks every claim on the cut-the-knot page — Nagel's DE ⟂ CO, the
 * equivalent statement about all three sides of the orthic triangle, the
 * isogonal-conjugate and antiparallel explanation, and the right angle that
 * the applet marks at K = DE ∩ CO — over exact triangles and thousands of
 * seeded random ones, acute, right and obtuse.
 * Part 3 transcribes GeoSDoub.FindAltitude, FindCircumcenter, Intersect and
 * the applet's GetCircumcircle a second time, straight from the bytecode, and
 * compares them with the core on every triangle in the sample.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("ortho-circum-ortho/ortho-circum-ortho-core.js", "OrthoCircumOrthoCore");

/* ------------------------------------------- a second transcription of the applet */

const length = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), literally. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** GeoSDoub.FindAltitude(a,b,c): q = (a.x+c.y-b.y, a.y-c.x+b.x); Intersect(a,q,b,c). */
function appletAltitude(a, b, c) {
  const q = { x: a.x + c.y - b.y, y: a.y - c.x + b.x };
  return appletIntersect(a, q, b, c);
}

/** GeoSDoub.FindCircumcenter(a,b,c): intersect the two perpendicular bisectors. */
function appletCircumcenter(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const p = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
  const q = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
  return appletIntersect(m1, p, m2, q);
}

/** OrthoCircumOrthoCanvas.GetCircumcircle(A,B,C): center and mean radius. */
function appletCircumcircle(a, b, c) {
  const center = appletCircumcenter(a, b, c);
  return { center, radius: (length(center, a) + length(center, b) + length(center, c)) / 3 };
}

/** The applet's Compute(): D,E,F, H, the circle and K = Intersect(D,E,O,C). */
function appletCompute(s) {
  const D = appletAltitude(s.A, s.B, s.C);
  const E = appletAltitude(s.B, s.A, s.C);
  const F = appletAltitude(s.C, s.A, s.B);
  const H = appletIntersect(s.A, D, s.B, E);
  const circle = appletCircumcircle(s.A, s.B, s.C);
  const K = appletIntersect(D, E, circle.center, s.C);
  return { D, E, F, H, O: circle.center, r: circle.radius, K };
}

/* ------------------------------------------------------------- triangle sample */

const tri = (A, B, C) => ({ A, B, C });
const exact = [
  ["scalene acute (the opening picture)", C.start()],
  ["right at A", tri({ x: 80, y: 230 }, { x: 320, y: 230 }, { x: 80, y: 60 })],
  ["right at B", tri({ x: 70, y: 70 }, { x: 70, y: 240 }, { x: 300, y: 240 })],
  ["right at C", tri({ x: 60, y: 60 }, { x: 330, y: 260 }, { x: 60, y: 260 })],
  ["isosceles acute", tri({ x: 200, y: 30 }, { x: 70, y: 250 }, { x: 330, y: 250 })],
  ["obtuse at C", tri({ x: 60, y: 120 }, { x: 330, y: 120 }, { x: 190, y: 134 })],
  ["obtuse at A", tri({ x: 190, y: 132 }, { x: 50, y: 60 }, { x: 330, y: 60 })],
  ["very thin", tri({ x: 40, y: 40 }, { x: 360, y: 45 }, { x: 200, y: 61 })],
];
const random = [];
const next = rng(20261128);
for (let i = 0; i < 20000 && random.length < 6000; i++) {
  const s = tri(
    { x: 8 + next() * 384, y: 8 + next() * 284 },
    { x: 8 + next() * 384, y: 8 + next() * 284 },
    { x: 8 + next() * 384, y: 8 + next() * 284 },
  );
  if (Math.min(length(s.A, s.B), length(s.B, s.C), length(s.C, s.A)) < 40) continue;
  if (Math.abs(C.twiceArea(s.A, s.B, s.C)) < 1200) continue;
  // A few thin triangles hit the applet's determinant cut-off; those are its
  // NoDraw cases, checked separately below, not triangles its picture draws.
  if (C.compute(s).degenerate) continue;
  random.push(s);
}
// The right-at-C triangle is one of the applet's NoDraw cases: D = E = C, so
// Intersect(D,E,O,C) has no first line. It is checked below as a dead end.
const sample = [...exact.map(([, s]) => s), ...random].filter((s) => !C.compute(s).degenerate);

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("the opening triangle uses the applet's init formula", [s.A, s.B, s.C],
    [{ x: 80, y: 80 }, { x: 200, y: 240 }, { x: 320, y: 90 }]);
  check("the opening triangle is not degenerate", !C.compute(s).degenerate);
  check("names and hint start on, statement off, as in the page's ShowNames=1 applet",
    s.showNames === true && s.showHint === true && s.showStatement === false);
  equal("the opening counters", [s.moves, s.explored], [0, false]);
  check("a demo has no result until it has been explored", C.result(s) === null);
  check("legal moves cover three corners, three switches and reset", C.legalMoves(s).length === 7);
}

/* ------------------------------------------------------ 2. moves and options */

{
  const s = C.start();
  const moved = C.move(s, { type: "point", name: "C", point: { x: 300, y: 70 } });
  check("dragging a corner moves only that corner",
    moved && moved.C.x === 300 && moved.C.y === 70 && moved.A.x === s.A.x && moved.B.y === s.B.y);
  check("a drag is refused when it puts two corners together",
    C.move(s, { type: "point", name: "C", point: s.A }) === null);
  const outside = C.move(s, { type: "point", name: "A", point: { x: 9999, y: -9999 } });
  check("a corner dragged off the board is kept inside it",
    outside && outside.A.x <= C.WIDTH - 6 && outside.A.y >= 6);
  check("an unknown option is refused", C.move(s, { type: "option", key: "wrong", value: true }) === null);
  check("an unknown corner is refused", C.move(s, { type: "point", name: "Z", point: s.A }) === null);
  let t = s;
  for (const key of C.OPTION_KEYS) t = C.move(t, { type: "option", key, value: !t[key] });
  check("all three applet switches toggle, and the picture is then explored",
    C.OPTION_KEYS.every((k) => t[k] === !s[k]) && t.moves === 3 && C.result(t) === "done");
  check("ticking a switch leaves the corners where they were",
    [s.A, s.B, s.C].every((p, i) => length(p, [t.A, t.B, t.C][i]) === 0));
  const reset = C.move(t, { type: "reset" });
  check("reset restores the opening corners but keeps the switches",
    [s.A, s.B, s.C].every((p, i) => length(p, [reset.A, reset.B, reset.C][i]) === 0)
    && C.OPTION_KEYS.every((k) => reset[k] === t[k]));
  check("a move never changes the position it was given", s.moves === 0 && !s.explored && s.showStatement === false);
  check("three corners in a line are reported as the applet's NoDraw case",
    C.compute(tri({ x: 20, y: 20 }, { x: 100, y: 20 }, { x: 200, y: 20 })).degenerate === true);
  check("a right angle at C collapses D and E onto C, the applet's other NoDraw case",
    C.compute(exact[3][1]).degenerate === true);
  check("the applet's determinant cut-off makes an almost parallel pair non-finite",
    Number.isNaN(appletIntersect({ x: 0, y: 0 }, { x: 100, y: 0.1 },
      { x: 0, y: 2 }, { x: 100, y: 2.1005 }).x));
}

/* --------------------------------------- 3. the page's claims, over every sample */

{
  let nagel = 0, orthic = 0, right = 0, onDE = 0, onCO = 0, radius = 0;
  let altitudes = 0, feet = 0, isogonal = 0, antiparallel = 0, angles = 0;
  let acute = 0, obtuse = 0, rightTriangles = 0, degenerate = 0;
  for (const s of sample) {
    const g = C.compute(s);
    if (g.degenerate) { degenerate++; continue; }
    const r = C.residuals(g);
    nagel = Math.max(nagel, r.nagel);
    orthic = Math.max(orthic, r.orthic);
    right = Math.max(right, r.rightAtK);
    onDE = Math.max(onDE, r.KOnDE);
    onCO = Math.max(onCO, r.KOnCO);
    radius = Math.max(radius, r.circle);
    altitudes = Math.max(altitudes, r.altitudes);
    feet = Math.max(feet, r.feet);
    isogonal = Math.max(isogonal, r.isogonal);
    antiparallel = Math.max(antiparallel, r.antiparallel);
    angles = Math.max(angles, r.equalAngles);
    const a = [C.angleAt(s.A, s.B, s.C), C.angleAt(s.B, s.A, s.C), C.angleAt(s.C, s.A, s.B)];
    if (a.some((v) => v > Math.PI / 2 + 1e-9)) obtuse++;
    else if (a.some((v) => Math.abs(v - Math.PI / 2) < 1e-3)) rightTriangles++;
    else acute++;
  }
  check("no sample triangle was unexpectedly degenerate", degenerate === 0, `${degenerate} degenerate`);
  check("the sample contains enough acute, right and obtuse triangles",
    acute > 1000 && obtuse > 1000 && rightTriangles > 0,
    `${acute} acute, ${rightTriangles} right, ${obtuse} obtuse`);
  check("Nagel's page claim: DE is perpendicular to CO, on every triangle", nagel < 1e-9, `max ${nagel}`);
  check("the page's equivalent claim: all three orthic sides are perpendicular to their radii",
    orthic < 1e-9, `max ${orthic}`);
  check("the right angle the applet marks at K is really right", right < 1e-7, `max ${right}`);
  check("K lies on DE", onDE < 1e-9, `max ${onDE}`);
  check("K lies on the radius line CO", onCO < 1e-9, `max ${onCO}`);
  check("the mean radius used by GetCircumcircle equals all three distances to the corners",
    radius < 1e-9, `max ${radius}`);
  check("D, E and F are altitude feet and H lies on all three altitude lines",
    feet < 1e-9 && altitudes < 1e-9, `feet ${feet}, H ${altitudes}`);
  check("O and H are isogonal conjugates: altitudes reflect into circumradii",
    isogonal < 1e-9, `max ${isogonal}`);
  check("orthic sides are antiparallels of the opposite sides of ABC",
    antiparallel < 1e-9, `max ${antiparallel}`);
  check("the angles the hint marks at C (and their partners at A and B) are equal",
    angles < 1e-9, `max ${angles}`);
}

/* --------------------------- 4. the applet's own bytecode, transcribed twice */

{
  let feet = 0, centers = 0, radii = 0, orthos = 0, crossings = 0;
  let h = 0, k = 0, radius = 0;
  for (const s of sample) {
    const g = C.compute(s);
    const a = appletCompute(s);
    feet = Math.max(feet, length(a.D, g.D), length(a.E, g.E), length(a.F, g.F));
    centers = Math.max(centers, length(a.O, g.O));
    radii = Math.max(radii, Math.abs(a.r - g.r));
    orthos = Math.max(orthos, length(a.H, g.H));
    crossings = Math.max(crossings, length(a.K, g.K));
    h = Math.max(h, length(g.H, C.intersect(s.A, g.D, s.B, g.E)));
    k = Math.max(k, length(g.K, C.intersect(g.D, g.E, g.O, s.C)));
    radius = Math.max(radius, Math.abs(g.r -
      (length(g.O, s.A) + length(g.O, s.B) + length(g.O, s.C)) / 3));
  }
  check("GeoSDoub.FindAltitude matches the core's D, E and F on every triangle",
    feet < 1e-7, `max ${feet}`);
  check("GeoSDoub.FindCircumcenter matches the core's O on every triangle",
    centers < 1e-7, `max ${centers}`);
  check("GetCircumcircle's averaged radius matches the core on every triangle",
    radii < 1e-7, `max ${radii}`);
  check("GeoSDoub.Intersect gives the same orthocenter H as the core", orthos < 1e-7, `max ${orthos}`);
  check("the applet's Intersect(D,E,O,C) gives the same K as the core",
    crossings < 1e-7, `max ${crossings}`);
  check("the core recomputes H and K from its own stored points", h < 1e-9 && k < 1e-9,
    `H ${h}, K ${k}`);
  check("the core's circle radius is the mean of the three circumradii", radius < 1e-9, `max ${radius}`);
  const one = sample[0];
  const g = C.compute(one);
  check("the core's circumcircle really passes through all three corners",
    [one.A, one.B, one.C].every((p) => Math.abs(length(g.O, p) - g.r) < 1e-9));
  check("the second transcription agrees with the applet's own first triangle",
    length(appletCompute(one).K, g.K) < 1e-9);
}

done("ortho-circum-ortho");
