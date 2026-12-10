#!/usr/bin/env node
"use strict";

/*
 * Logic test for conway-circle/conway-circle-core.js.
 *
 *   node porting/check-conway-circle.mjs
 *
 * The picture makes these claims, and every one is tested here over a
 * whole grid of triangles (every triple of corners from a set of grid
 * points, so right, obtuse, skinny and equilateral triangles all occur)
 * crossed with a spread of extra lengths x, including the extremes of
 * the slider and values that make the extensions point backwards:
 *
 *   1. the six extended points are all the same distance from the
 *      incenter, at every corner and for every x;
 *   2. that common radius satisfies R^2 = (s + x)^2 + r^2, where s is
 *      the semiperimeter and r the inradius;
 *   3. the centre does not move as x changes (concentric circles);
 *   4. the circle through three of the points is centred on the
 *      incenter;
 *   5. at x = 0 the extensions measure exactly the opposite sides;
 *   6. at x = -s the radius is r: the six points lie on the incircle.
 *
 * A second, independent transcription of the applet's own geometry
 * (extension by walking along a side, the circumcentre from two
 * perpendicular bisectors, the incenter from intersecting angle
 * bisectors built from unit vectors) is compared with the core over
 * the same whole grid. Degenerate triangles (collinear or coincident
 * corners) are checked to fail honestly: no incenter, no claims.
 */

import { loadCore, check, done } from "./lib/load-core.mjs";

const C = loadCore("conway-circle/conway-circle-core.js", "ConwayCircleCore");

const near = (a, b, tol) => Math.abs(a - b) <= tol;
const ptNear = (p, q, tol) => near(p.x, q.x, tol) && near(p.y, q.y, tol);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* --------------------------------------------- the applet, transcribed again */

// DoubLine.Extend(from, to, d): from `to`, walk away from `from` by d.
function ext(from, to, d) {
  const len = dist(from, to);
  if (len === 0) return { x: to.x, y: to.y };
  return {
    x: to.x + ((to.x - from.x) / len) * d,
    y: to.y + ((to.y - from.y) / len) * d,
  };
}

// GeoSDoub.FindCircumcenter: intersect the perpendicular bisectors,
// built from midpoints and a perpendicular step, as the applet builds them.
function intersectLines(p, q, r, t) {
  const ux = q.x - p.x, uy = q.y - p.y;
  const vx = t.x - r.x, vy = t.y - r.y;
  const denom = ux * vy - uy * vx;
  if (denom === 0) return null;
  const u = ((r.x - p.x) * vy - (r.y - p.y) * vx) / denom;
  return { x: p.x + u * ux, y: p.y + u * uy };
}
function appletCircumcenter(p0, p1, p2) {
  const m01 = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
  const m12 = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  const perp01 = { x: m01.x + (m01.y - p0.y), y: m01.y - (m01.x - p0.x) };
  const perp12 = { x: m12.x + (m12.y - p1.y), y: m12.y - (m12.x - p1.x) };
  return intersectLines(m01, perp01, m12, perp12);
}

// The incenter as the applet's hint finds it: intersect two bisectors.
// Here a bisector is built from unit vectors along the two sides.
function bisectorHit(v, p, q) {
  const up = { x: (p.x - v.x) / dist(v, p), y: (p.y - v.y) / dist(v, p) };
  const uq = { x: (q.x - v.x) / dist(v, q), y: (q.y - v.y) / dist(v, q) };
  const dir = { x: up.x + uq.x, y: up.y + uq.y };
  const far = { x: v.x + dir.x, y: v.y + dir.y };
  return intersectLines(v, far, p, q); // foot on the opposite side
}
function appletIncenter(s) {
  const footA = bisectorHit(s.A, s.B, s.C);
  const footB = bisectorHit(s.B, s.A, s.C);
  return intersectLines(s.A, footA, s.B, footB);
}

// The six points, exactly as ExtendSides builds them (opposite side + x).
function appletPoints(s) {
  const lens = C.sides(s);
  return {
    AB: ext(s.B, s.A, lens.a + s.x),
    AC: ext(s.C, s.A, lens.a + s.x),
    BA: ext(s.A, s.B, lens.b + s.x),
    BC: ext(s.C, s.B, lens.b + s.x),
    CA: ext(s.A, s.C, lens.c + x_of(s)),
    CB: ext(s.B, s.C, lens.c + x_of(s)),
  };
  function x_of(st) { return st.x || 0; }
}

/* ------------------------------------------------------------- the grid */

const GRID_POINTS = [
  { x: 0, y: 0 }, { x: 60, y: 0 }, { x: 130, y: 10 }, { x: 200, y: 0 },
  { x: 30, y: 70 }, { x: 110, y: 60 }, { x: 180, y: 80 }, { x: 0, y: 130 },
  { x: 70, y: 140 }, { x: 150, y: 150 }, { x: 210, y: 120 }, { x: 100, y: 200 },
];
const X_VALUES = [-190, -137.5, -90, -16, 0, 1, 37, 120, 190];

function* gridTriangles() {
  for (let i = 0; i < GRID_POINTS.length; i++) {
    for (let j = i + 1; j < GRID_POINTS.length; j++) {
      for (let k = j + 1; k < GRID_POINTS.length; k++) {
        yield { A: GRID_POINTS[i], B: GRID_POINTS[j], C: GRID_POINTS[k] };
      }
    }
  }
}

const tolFor = (s) => 1e-7 * Math.max(1, ...Object.values(C.sides(s)));

/* -------------------------------------------------------- 1. the start */

{
  const s = C.start({});
  const m = C.measurements(s);
  check("the start is a genuine triangle", !m.degenerate);
  check("the slider starts left of zero, as the applet's does", s.x === C.DEFAULT_X && s.x < 0);
  check("nothing is won or lost in an illustration", C.result(s) === null);
  check("the start already satisfies every claim", Object.values(C.claims(s)).every(Boolean));
}

/* --------------------------- 2. the same points as the applet builds them */

{
  let ok = true;
  let compared = 0;
  for (const tri of gridTriangles()) {
    for (const x of X_VALUES) {
      const s = C.start({ points: tri, x });
      if (C.isDegenerate(s)) continue;
      const tol = tolFor(s) * 10;
      const mine = C.extendedPoints(s);
      const theirs = appletPoints(s);
      compared++;
      for (const n of Object.keys(mine)) {
        if (!ptNear(mine[n], theirs[n], tol)) ok = false;
      }
    }
  }
  check(`core and applet transcription agree on all six points (${compared} positions)`, ok);
}

/* ----------------- 3. the same centre and incenter as the applet finds them */

{
  let centreOk = true;
  let incenterOk = true;
  for (const tri of gridTriangles()) {
    const s = C.start({ points: tri, x: -16 });
    if (C.isDegenerate(s)) continue;
    const tol = tolFor(s) * 10;
    const circle = C.conwayCircle(s);
    const theirs = appletCircumcenter(
      C.extendedPoints(s).AC, C.extendedPoints(s).CB, C.extendedPoints(s).BA);
    if (!theirs || !ptNear(circle.center, theirs, tol)) centreOk = false;
    const mine = C.incenter(s);
    const alt = appletIncenter(s);
    if (!alt || !ptNear(mine, alt, tol)) incenterOk = false;
  }
  check("circumcentre by perpendicular bisectors matches the core", centreOk);
  check("incenter from intersecting bisectors matches the core", incenterOk);
}

/* ---------------------- 4. the six points are equidistant from the incenter */

{
  let ok = true;
  let pairsOk = true;
  let n = 0;
  for (const tri of gridTriangles()) {
    for (const x of X_VALUES) {
      const s = C.start({ points: tri, x });
      if (C.isDegenerate(s)) continue;
      n++;
      const m = C.measurements(s);
      const tol = tolFor(s) * 10;
      for (const d of m.distancesFromI) {
        if (!near(d, m.expectedRadius, tol)) ok = false;
      }
      const d = {};
      m.names.forEach((name, i) => { d[name] = m.distancesFromI[i]; });
      if (!(near(d.AB, d.AC, tol) && near(d.BA, d.BC, tol) && near(d.CA, d.CB, tol))) {
        pairsOk = false;
      }
      if (!Object.values(C.claims(s)).every(Boolean)) ok = false;
    }
  }
  check(`all six points equidistant from the incenter (${n} positions)`, ok);
  check("the two points at each corner are equidistant from the incenter", pairsOk);
}

/* ------------------------------ 5. the radius formula R^2 = (s+x)^2 + r^2 */

{
  let ok = true;
  for (const tri of gridTriangles()) {
    for (const x of X_VALUES) {
      const s = C.start({ points: tri, x });
      if (C.isDegenerate(s)) continue;
      const m = C.measurements(s);
      const tol = tolFor(s) * 10 * Math.max(1, m.radius);
      const lhs = m.radius * m.radius;
      const rhs = (m.semiperimeter + x) ** 2 + m.inradius ** 2;
      if (!near(lhs, rhs, tol)) ok = false;
    }
  }
  check("R^2 = (s + x)^2 + r^2 over the whole grid", ok);
}

/* ------------------------------------- 6. concentric: the centre never moves */

{
  let ok = true;
  const triangles = [
    { A: { x: 0, y: 0 }, B: { x: 90, y: 0 }, C: { x: 20, y: 60 } },       // obtuse
    { A: { x: 0, y: 0 }, B: { x: 80, y: 0 }, C: { x: 0, y: 60 } },       // right
    { A: { x: 0, y: 0 }, B: { x: 100, y: 0 }, C: { x: 50, y: 86.6 } },   // equilateral
    { A: { x: 0, y: 0 }, B: { x: 200, y: 0 }, C: { x: 10, y: 15 } },     // skinny
  ];
  for (const tri of triangles) {
    const home = C.incenter(C.start({ points: tri }));
    for (let x = -190; x <= 190; x += 5) {
      const s = C.start({ points: tri, x });
      const m = C.measurements(s);
      if (!m.center || !ptNear(m.center, home, tolFor(s) * 10)) ok = false;
    }
  }
  check("the centre is the incenter for every x (concentric circles)", ok);
}

/* --------------------- 7. x = 0 extends by exactly the opposite side */

{
  let ok = true;
  for (const tri of gridTriangles()) {
    const s = C.start({ points: tri, x: 0 });
    if (C.isDegenerate(s)) continue;
    const m = C.measurements(s);
    const tol = tolFor(s) * 10;
    const lens = m.sides;
    const want = {
      AB: lens.a, AC: lens.a, BA: lens.b, BC: lens.b, CA: lens.c, CB: lens.c,
    };
    const at = { AB: s.A, AC: s.A, BA: s.B, BC: s.B, CA: s.C, CB: s.C };
    for (const n of Object.keys(want)) {
      if (!near(dist(at[n], m.points[n]), want[n], tol)) ok = false;
    }
  }
  check("at x = 0 each extension measures the opposite side", ok);
}

/* ----------------------------------- 8. x = -s puts the points on the incircle */

{
  let ok = true;
  for (const tri of gridTriangles()) {
    const probe = C.start({ points: tri, x: 0 });
    if (C.isDegenerate(probe)) continue;
    const s = C.start({ points: tri, x: -C.semiperimeter(probe) });
    const m = C.measurements(s);
    const tol = tolFor(s) * 10;
    if (!near(m.radius, m.inradius, tol)) ok = false;
    for (const d of m.distancesFromI) {
      if (!near(d, m.inradius, tol)) ok = false;
    }
  }
  check("at x = -s all six points lie on the incircle", ok);
}

/* --------------------- 9. backwards extensions (x below -s) still concyclic */

{
  // When x < -(some side), that corner's points fall back along the main
  // side, yet all six must still share the one circle.
  let ok = true;
  const tri = { A: { x: 10, y: 10 }, B: { x: 70, y: 20 }, C: { x: 30, y: 55 } };
  const lens = C.sides(C.start({ points: tri, x: 0 }));
  for (const x of [-lens.a - 30, -lens.b - 30, -lens.c - 30, -300]) {
    const s = C.start({ points: tri, x });
    if (!Object.values(C.claims(s)).every(Boolean)) ok = false;
  }
  check("even backwards extensions stay on the incenter's circle", ok);
}

/* ------------------------------------------------ 10. degenerate triangles */

{
  const collinear = C.start({
    points: { A: { x: 0, y: 0 }, B: { x: 50, y: 50 }, C: { x: 100, y: 100 } },
  });
  const coincident = C.start({
    points: { A: { x: 10, y: 10 }, B: { x: 10, y: 10 }, C: { x: 80, y: 40 } },
  });
  check("collinear corners are degenerate", C.isDegenerate(collinear));
  check("coincident corners are degenerate", C.isDegenerate(coincident));
  check("a degenerate triangle has no incenter", C.incenter(collinear) === null);
  check("a degenerate triangle makes no claims", Object.values(C.claims(collinear)).every((v) => v === false));
  check("coincident corners make no claims", Object.values(C.claims(coincident)).every((v) => v === false));
}

/* ------------------------------------------------------- 11. the slider rules */

{
  const s = C.start({});
  const moved = C.withOffset(s, -16.4);
  check("the slider value is rounded to a whole number", moved.x === -16);
  check("the slider stops at the end of its rail", C.withOffset(s, 9999).x === C.X_MAX);
  check("the slider stops at the start of its rail", C.withOffset(s, -9999).x === C.X_MIN);
  check("moving the slider does not move the corners", dist(moved.A, s.A) === 0 && dist(moved.C, s.C) === 0);
  const lp = C.sliderPoint(moved);
  check("the red dot sits at the zero mark plus x", lp.x === C.SLIDER_ZERO.x + moved.x && lp.y === C.SLIDER_ZERO.y);
  const back = C.withOffset(s, 0);
  check("x = 0 puts the red dot on the zero mark", C.sliderPoint(back).x === C.SLIDER_ZERO.x);
}

/* --------------------------------------------------- 12. moves do not mutate */

{
  const s = C.start({});
  const before = JSON.stringify(s);
  const s2 = C.withPoint(s, "A", { x: 5, y: 7 });
  check("withPoint returns a new position", s2 !== s && s2.A !== s.A);
  check("withPoint leaves the given position alone", JSON.stringify(s) === before);
  check("withPoint moves only the named corner",
    s2.A.x === 5 && s2.A.y === 7 && dist(s2.B, s.B) === 0 && dist(s2.C, s.C) === 0);
  check("withPoint ignores unknown names", dist(C.withPoint(s, "Z", { x: 0, y: 0 }).A, s.A) === 0);
  check("the hint can be toggled without moving anything",
    C.withHint(s, true).showHint === true && dist(C.withHint(s, true).B, s.B) === 0);
}

/* ------------------------------ 13. at x = 0 the drawn circle is the theorem's */

{
  // The classical statement: the six points are concyclic, and the circle
  // the page draws (through three of them) passes through all six.
  let ok = true;
  for (const tri of gridTriangles()) {
    const s = C.start({ points: tri, x: 0 });
    if (C.isDegenerate(s)) continue;
    const m = C.measurements(s);
    const tol = tolFor(s) * 10;
    for (const n of m.names) {
      if (!near(dist(m.center, m.points[n]), m.radius, tol)) ok = false;
    }
  }
  check("at x = 0 the drawn circle passes through all six points", ok);
}

done("conway-circle");
