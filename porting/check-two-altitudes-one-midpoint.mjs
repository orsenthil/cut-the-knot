#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-altitudes-one-midpoint/two-altitudes-one-midpoint-core.js.
 *
 *   node porting/check-two-altitudes-one-midpoint.mjs
 *
 * Checks the state/move rules, then every claim on the cut-the-knot page
 * over an exhaustive grid of ordered triples (16 board points, every
 * distinct A/B/C), exact triangles (equilateral, right at A, at B and at C,
 * obtuse at each corner, isosceles, thin, and collinear corners) and a
 * seeded random sample of several thousand triangles. The page claims:
 * AE and BD are altitudes to BC and AC, triangles ABD and ABE are right,
 * A, B, D, E are concyclic on the circle with diameter AB and centre the
 * midpoint M of AB, and MD = AB/2 = ME. Finally it transcribes the applet's
 * own GeoSDoub.FindAltitude / CTKGeometryPlus.Midpoint / DoubCircle radius a
 * second time, straight from the bytecode, and compares them with the core
 * on every triangle in the sample.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-altitudes-one-midpoint/two-altitudes-one-midpoint-core.js", "TwoAltitudesOneMidpointCore");

/* ------------------------------------------- a second transcription of the applet */

const length = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), literally. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1e-12) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** GeoSDoub.FindAltitude(A,B,C) — push A along a perpendicular of BC, intersect. */
function appletAltitude(a, b, c) {
  const q = { x: a.x + (c.y - b.y), y: a.y - (c.x - b.x) };
  return appletIntersect(a, q, b, c);
}

/** CTKGeometryPlus.Midpoint(p,q): ((p.x+q.x)/2, (p.y+q.y)/2). */
function appletMidpoint(p, q) {
  return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
}

/* ------------------------------------------------------------- triangle sample */

const tri = (A, B, C) => ({ A, B, C });
const exact = [
  ["equilateral", tri({ x: 180, y: 60 }, { x: 180 - 70 * Math.sqrt(3), y: 180 }, { x: 180 + 70 * Math.sqrt(3), y: 180 })],
  ["right at A", tri({ x: 60, y: 180 }, { x: 300, y: 180 }, { x: 60, y: 60 })],
  ["right at B", tri({ x: 60, y: 60 }, { x: 60, y: 200 }, { x: 300, y: 200 })],
  ["right at C", tri({ x: 180, y: 40 }, { x: 320, y: 180 }, { x: 180, y: 180 })],
  ["obtuse at A", tri({ x: 180, y: 130 }, { x: 60, y: 200 }, { x: 300, y: 200 })],
  ["obtuse at B", tri({ x: 40, y: 60 }, { x: 160, y: 110 }, { x: 320, y: 200 })],
  ["obtuse at C", tri({ x: 50, y: 60 }, { x: 310, y: 60 }, { x: 180, y: 95 })],
  ["isosceles", tri({ x: 180, y: 30 }, { x: 70, y: 200 }, { x: 290, y: 200 })],
  ["very thin", tri({ x: 40, y: 40 }, { x: 320, y: 45 }, { x: 190, y: 60 })],
  ["collinear horizontal", tri({ x: 40, y: 120 }, { x: 180, y: 120 }, { x: 320, y: 120 })],
  ["collinear diagonal", tri({ x: 50, y: 200 }, { x: 180, y: 110 }, { x: 310, y: 20 })],
  ["scalene (applet start)", C.start()],
];

// Every ordered triple of distinct points from a 4x4 lattice: 16*15*14 = 3360,
// including collinear rows, columns and diagonals.
const lattice = [];
for (const x of [20, 120, 220, 320]) for (const y of [20, 90, 160, 220]) lattice.push({ x, y });
const grid = [];
for (const A of lattice) for (const B of lattice) for (const Z of lattice) {
  if (A === B || B === Z || A === Z) continue;
  grid.push(tri(A, B, Z));
}

const random = [];
const next = rng(20261126);
for (let i = 0; i < 8000 && random.length < 4000; i++) {
  const A = { x: 10 + next() * 340, y: 10 + next() * 220 };
  const B = { x: 10 + next() * 340, y: 10 + next() * 220 };
  const Z = { x: 10 + next() * 340, y: 10 + next() * 220 };
  if (Math.min(length(A, B), length(A, Z), length(B, Z)) < 25) continue;
  random.push(tri(A, B, Z));
}
const sample = [...exact.map(([, s]) => s), ...grid, ...random];

/** Classify by the signs of the three corner dot products. */
function kindOf(s) {
  const dots = [
    C.dot(C.sub(s.B, s.A), C.sub(s.C, s.A)),
    C.dot(C.sub(s.A, s.B), C.sub(s.C, s.B)),
    C.dot(C.sub(s.A, s.C), C.sub(s.B, s.C)),
  ];
  if (dots.some((d) => d < -1e-6)) return "obtuse";
  if (dots.some((d) => Math.abs(d) <= 1e-6)) return "right";
  return "acute";
}

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  check("the opening picture has three corners", [s.A, s.B, s.C].every(C.finite));
  check("the opening triangle is not degenerate", !C.compute(s).degenerate);
  check("the demo has not been explored yet", C.result(s) === null);
  check("all four applet switches start unticked (no ShowNames parameter on the page)",
    s.showStatement === false && s.showPremises === false && s.showHint === false && s.showNames === false);
  equal("start counters", [s.moves, s.explored], [0, false]);
  check("legal moves cover three corners, four options and reset", C.legalMoves(s).length === 8);
  // The applet's init: centre (w/2, h/2), radius min(w,h)/4, angles -1.6/-4.0/-0.2.
  const at = (ang) => ({
    x: Math.round((C.CENTER.x + C.SCALE * Math.cos(ang)) * 1000) / 1000,
    y: Math.round((C.CENTER.y + C.SCALE * Math.sin(ang)) * 1000) / 1000,
  });
  check("the opening corners sit at the applet's angles -1.6, -4.0, -0.2",
    length(s.A, at(-1.6)) < 1e-9 && length(s.B, at(-4.0)) < 1e-9 && length(s.C, at(-0.2)) < 1e-9);
}

/* ------------------------------------------------------ 2. moves and options */

{
  const s = C.start();
  const moved = C.move(s, { type: "point", name: "C", point: { x: 300, y: 60 } });
  check("dragging a corner moves only that corner",
    moved && moved.C.x === 300 && moved.C.y === 60 && moved.A.x === s.A.x && moved.B.y === s.B.y);
  check("a drag is refused when it puts two corners together",
    C.move(s, { type: "point", name: "C", point: s.A }) === null);
  const outside = C.move(s, { type: "point", name: "A", point: { x: 9999, y: -9999 } });
  check("a point dragged off the board is kept inside it",
    outside && outside.A.x <= C.WIDTH - 6 && outside.A.y >= 6);
  check("an unknown corner is refused", C.move(s, { type: "point", name: "D", point: { x: 1, y: 1 } }) === null);
  check("an unknown option is refused", C.move(s, { type: "option", key: "wrong", value: true }) === null);
  check("a non-boolean option is refused", C.move(s, { type: "option", key: "showHint", value: "yes" }) === null);
  check("empty moves are refused", C.move(s, null) === null && C.move(s, {}) === null);
  let t = s;
  for (const key of C.OPTION_KEYS) t = C.move(t, { type: "option", key, value: true });
  check("all four applet switches can be ticked",
    C.OPTION_KEYS.every((k) => t[k] === true) && t.moves === 4 && C.result(t) === "done");
  check("the switches do not move the corners", [s.A, s.B, s.C].every((p, i) => length(p, [t.A, t.B, t.C][i]) === 0));
  const reset = C.move(t, { type: "reset" });
  check("reset restores the opening corners but keeps the switches",
    [s.A, s.B, s.C].every((p, i) => length(p, [reset.A, reset.B, reset.C][i]) === 0)
    && C.OPTION_KEYS.every((k) => reset[k] === true));
  check("the source position is never changed by a move", s.moves === 0 && !s.explored && s.showHint === false);
  const coincident = C.compute(tri({ x: 20, y: 20 }, { x: 20, y: 20 }, { x: 200, y: 20 }));
  check("two coincident corners are reported as degenerate",
    coincident.degenerate === true && C.residuals(tri({ x: 20, y: 20 }, { x: 20, y: 20 }, { x: 200, y: 20 }), coincident) === null);
  const collinear = C.compute(tri({ x: 40, y: 120 }, { x: 180, y: 120 }, { x: 320, y: 120 }));
  check("three collinear corners still compute (feet are projections on the side lines)",
    collinear.degenerate === false);
}

/* --------------------------------------- 3. the page's claims, over every sample */

{
  const res = { altitude: 0, feetOnSideLines: 0, rightAngles: 0, midpoint: 0,
    radiusHalfAB: 0, radiusToA: 0, radiusToB: 0, onCircle: 0, equalMDME: 0 };
  const kinds = { acute: 0, right: 0, obtuse: 0 };
  for (const s of sample) {
    const g = C.compute(s);
    if (g.degenerate) continue;
    const r = C.residuals(s, g);
    for (const k of Object.keys(res)) res[k] = Math.max(res[k], r[k]);
    kinds[kindOf(s)]++;
  }
  check(`the grid is exhaustive (${grid.length} ordered triples)`, grid.length === 3360, `${grid.length}`);
  check("AE and BD are perpendicular to BC and AC (the altitudes)", res.altitude < 1e-6, `max ${res.altitude}`);
  check("E lies on line BC and D lies on line AC", res.feetOnSideLines < 1e-6, `max ${res.feetOnSideLines}`);
  check("triangles ABE and ABD are right-angled (at E and at D)", res.rightAngles < 1e-6, `max ${res.rightAngles}`);
  check("M is the midpoint of AB", res.midpoint < 1e-9, `max ${res.midpoint}`);
  check("the circle radius is AB/2, and MA = MB = that radius", 
    res.radiusHalfAB < 1e-9 && res.radiusToA < 1e-9 && res.radiusToB < 1e-9,
    `max ${Math.max(res.radiusHalfAB, res.radiusToA, res.radiusToB)}`);
  check("D and E lie on the circle with diameter AB (A, B, D, E concyclic)",
    res.onCircle < 1e-6, `max ${res.onCircle}`);
  check("MD = ME for every grid, exact and random triangle", res.equalMDME < 1e-6, `max ${res.equalMDME}`);
  check("the sample really contains acute, right and obtuse triangles",
    kinds.acute > 1000 && kinds.right > 10 && kinds.obtuse > 1000,
    `${kinds.acute} acute, ${kinds.right} right, ${kinds.obtuse} obtuse`);
  const eq = C.compute(exact[0][1]);
  check("an equilateral triangle has MD = ME = AB/2",
    Math.abs(C.dist(eq.M, eq.D) - C.dist(exact[0][1].A, exact[0][1].B) / 2) < 1e-9
    && Math.abs(C.dist(eq.M, eq.E) - C.dist(eq.M, eq.D)) < 1e-9);
  // The corner cases the page does not spell out: when ABC is right-angled,
  // D and E collapse onto a corner, and MD = ME = AB/2 still holds.
  const [rA, rB, rC] = [exact[1][1], exact[2][1], exact[3][1]];
  const gA = C.compute(rA), gB = C.compute(rB), gC = C.compute(rC);
  check("right at A: D = A (the altitude from B falls on A) and MD = ME = AB/2",
    length(gA.D, rA.A) < 1e-9
    && Math.abs(C.dist(gA.M, gA.D) - C.dist(rA.A, rA.B) / 2) < 1e-9
    && Math.abs(C.dist(gA.M, gA.E) - C.dist(rA.A, rA.B) / 2) < 1e-9);
  check("right at B: E = B (the altitude from A falls on B) and MD = ME = AB/2",
    length(gB.E, rB.B) < 1e-9
    && Math.abs(C.dist(gB.M, gB.D) - C.dist(rB.A, rB.B) / 2) < 1e-9
    && Math.abs(C.dist(gB.M, gB.E) - C.dist(rB.A, rB.B) / 2) < 1e-9);
  check("right at C: D = E = C and MD = ME = AB/2 (the median to the hypotenuse)",
    length(gC.D, rC.C) < 1e-9 && length(gC.E, rC.C) < 1e-9
    && Math.abs(C.dist(gC.M, gC.D) - C.dist(rC.A, rC.B) / 2) < 1e-9);
  const col = C.compute(exact[9][1]);
  check("collinear corners: MD = ME = AB/2 still holds",
    Math.abs(C.dist(col.M, col.D) - C.dist(col.M, col.E)) < 1e-9
    && Math.abs(C.dist(col.M, col.D) - C.dist(exact[9][1].A, exact[9][1].B) / 2) < 1e-9);
}

/* --------------------------- 4. the applet's own bytecode, transcribed twice */

{
  let feet = 0, mids = 0, radii = 0, centres = 0;
  for (const s of sample) {
    if (Math.abs(C.twiceArea(s.A, s.B, s.C)) < 1e-9
      || C.dist(s.B, s.C) < 1e-9 || C.dist(s.A, s.C) < 1e-9) continue;
    const g = C.compute(s);
    // Ha = FindAltitude(A,B,C) is shown as E; Hb = FindAltitude(B,A,C) as D.
    feet = Math.max(feet,
      length(appletAltitude(s.A, s.B, s.C), g.E),
      length(appletAltitude(s.B, s.A, s.C), g.D));
    mids = Math.max(mids, length(appletMidpoint(s.A, s.B), g.M));
    centres = Math.max(centres, length(appletMidpoint(s.A, s.B), g.circle.center));
    radii = Math.max(radii, Math.abs(length(s.A, s.B) / 2 - g.radius));
  }
  check("GeoSDoub.FindAltitude matches the core's E and D on every triangle", feet < 1e-6, `max ${feet}`);
  check("CTKGeometryPlus.Midpoint matches the core's M on every triangle", mids < 1e-9, `max ${mids}`);
  check("the applet's DoubCircle centre is M on every triangle", centres < 1e-9, `max ${centres}`);
  check("the applet's DoubCircle radius Dist(A,B)/2 matches the core on every triangle",
    radii < 1e-9, `max ${radii}`);
}

done("two-altitudes-one-midpoint");
