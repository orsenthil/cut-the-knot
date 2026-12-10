#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-trapezoids/two-trapezoids-core.js.
 *
 *   node porting/check-two-trapezoids.mjs
 *
 * What is checked, and how far:
 *  - a second, literal transcription of the trapezoid completion and of
 *    the six dragging rules, compared with the core on grids of targets
 *    from several starting positions;
 *  - 300 seeded random drags: the first two quadrilaterals stay isosceles
 *    trapezoids (parallel bases, equal legs), the first two pairs of
 *    opposite sides stay parallel, and the three long diagonals
 *    O1O4, O2O5, O3O6 stay equal;
 *  - the page's claims: if two of the circles coincide the third does too;
 *    the green quadrilateral is an isosceles trapezoid exactly when the
 *    three circles coincide; a hexagon with opposite sides parallel is
 *    concyclic exactly when all three opposite-side quadrilaterals are
 *    isosceles trapezoids (tested on 500 random parallel hexagons, where
 *    both sides are normally false, and on 200 constructed concyclic
 *    parallel hexagons, where both are true);
 *  - one corrected claim: matching radii alone do not make the circles
 *    coincide. A crossing arrangement is exhibited where the three radii
 *    agree to 0.02 units while the centres are over 200 units apart.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-trapezoids/two-trapezoids-core.js", "TwoTrapezoidsCore");

const pt = (x, y) => ({ x, y });
const sub = (a, b) => pt(a.x - b.x, a.y - b.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Math.abs(a - b) <= tol;
const ptClose = (p, q, tol) => dist(p, q) <= tol;

/* ---------------------------------- a second transcription, from scratch */

// NearestPoint(p, a, b), written out again: foot onto line ab, with the
// early return when p is within sqrt(0.1) of a.
function litNearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return pt(p.x, p.y);
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return pt(a.x + dx * t, a.y + dy * t);
}

// GetParallelTo(p, a, b) = p + 100*(a-b); then the completion formula.
function litTrapezoid(a, b, c) {
  const far = pt(c.x + 100 * (b.x - a.x), c.y + 100 * (b.y - a.y));
  const f = litNearest(b, c, far);
  return pt(c.x + 2 * (f.x - c.x) + (a.x - b.x), c.y + 2 * (f.y - c.y) + (a.y - b.y));
}

// The six dragging rules, again: which points follow a dragged point.
function litDrag(points, i, p) {
  const v = points.map((q) => pt(q.x, q.y));
  v[i] = pt(p.x, p.y);
  if (i === 0) v[3] = litTrapezoid(v[1], v[0], v[4]);
  else if (i === 1) { v[4] = litTrapezoid(v[0], v[1], v[3]); v[5] = litTrapezoid(v[1], v[2], v[4]); }
  else if (i === 2) v[5] = litTrapezoid(v[1], v[2], v[4]);
  else if (i === 3) v[0] = litTrapezoid(v[4], v[3], v[1]);
  else if (i === 4) { v[1] = litTrapezoid(v[3], v[4], v[0]); v[5] = litTrapezoid(v[1], v[2], v[4]); }
  else v[2] = litTrapezoid(v[4], v[5], v[1]);
  return v;
}

// Independent circumcentre: the determinant formula, not line intersections.
function formulaCentre(p, q, r) {
  const d = 2 * cross(sub(q, p), sub(r, p));
  if (Math.abs(d) < 1e-12) return null;
  const pp = dot(p, p), qq = dot(q, q), rr = dot(r, r);
  return pt(
    (pp * (q.y - r.y) + qq * (r.y - p.y) + rr * (p.y - q.y)) / d,
    (pp * (r.x - q.x) + qq * (p.x - r.x) + rr * (q.x - p.x)) / d);
}

function litStart() {
  const c = { x: 200, y: 150 }, r = 60;
  const on = (a) => pt(c.x + r * Math.cos(a), c.y + r * Math.sin(a));
  const v = new Array(6);
  v[0] = on(-1.6); v[1] = on(-4.0); v[3] = on(1.0);
  v[4] = litTrapezoid(v[0], v[1], v[3]);
  const f = litNearest(v[1], v[4], v[3]);
  v[2] = pt(f.x + 0.5 * (f.x - v[1].x), f.y + 0.5 * (f.y - v[1].y));
  v[5] = litTrapezoid(v[1], v[2], v[4]);
  return v;
}

/* ------------------------------------------------------------ 1. the start */

{
  const s = C.start({});
  const lit = litStart();
  check("start has six finite points", s.points.length === 6 &&
    s.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  check("start matches the literal construction", s.points.every((p, i) => ptClose(p, lit[i], 1e-12)));
  check("O1, O2, O4 and O5 start on the circle radius 60 about the centre",
    [0, 1, 3, 4].every((i) => close(dist(s.points[i], C.CENTER), 60, 1e-9)));
  check("names start hidden", s.showNames === false);
  check("an illustration never ends at the start", C.result(s) === null);
}

/* ------------------------------------- 2. dragging: the literal table */

{
  const bases = [C.start({}).points];
  const rnd = rng(777);
  let cur = C.start({}).points;
  for (let k = 0; k < 5; k++) {
    cur = litDrag(cur, Math.floor(rnd() * 6), pt(20 + rnd() * 360, 20 + rnd() * 260));
    bases.push(cur);
  }
  const xs = [20, 120, 200, 330, 390], ys = [20, 90, 150, 240, 290];
  for (let i = 0; i < 6; i++) {
    let ok = true;
    for (const base of bases) {
      for (const x of xs) for (const y of ys) {
        const want = litDrag(base, i, pt(x, y));
        const got = C.movePoint({ points: base, showNames: false }, i, pt(x, y)).points;
        if (!got.every((p, j) => ptClose(p, want[j], 1e-9))) ok = false;
      }
    }
    check(`dragging ${C.NAMES[i]} matches the literal table on a grid from 6 bases`, ok);
  }
  const s = C.start({});
  check("an unknown point name changes nothing", C.movePoint(s, "O9", pt(1, 1)) === s);
  check("a non-finite drag changes nothing", C.movePoint(s, 0, pt(NaN, 3)) === s);
  const before = JSON.stringify(s.points);
  C.movePoint(s, 1, pt(123, 234));
  check("dragging does not change the given position", JSON.stringify(s.points) === before);
  // The guard case: B essentially at C, where the foot is B itself.
  const a = pt(10, 10), b = pt(100.1, 100.1), c = pt(100, 100);
  check("the near-coincidence guard in the foot matches the literal formula",
    ptClose(C.getTrapezoid(a, b, c), litTrapezoid(a, b, c), 1e-12));
}

/* --------------------------- 3. invariants over 300 random drags */

{
  const rnd = rng(20261210);
  let state = C.start({});
  let iso12 = true, parallels12 = true, diagonalsEqual = true, centresOk = true;
  const TOL = 1e-9;
  for (let step = 0; step < 300; step++) {
    const i = Math.floor(rnd() * 6);
    state = C.movePoint(state, i, pt(15 + rnd() * 370, 15 + rnd() * 270));
    const g = C.compute(state);
    for (const qi of [0, 1]) {
      if (!(g.quads[qi].baseSin < TOL && g.quads[qi].legDiffRel < TOL)) iso12 = false;
    }
    if (!(g.parallelSins[0] < TOL && g.parallelSins[1] < TOL)) parallels12 = false;
    const ds = g.diagonals;
    const scale = Math.max(...ds, 1e-12);
    if (Math.max(...ds) - Math.min(...ds) > TOL * scale) diagonalsEqual = false;
    if (g.allFinite) {
      // The fourth point of each of the first two (isosceles) trapezoids
      // lies on its drawn circle. The green quadrilateral's fourth point
      // does so only when the circles coincide, so it is not checked here.
      for (let qi = 0; qi < 2; qi++) {
        const cen = g.circles[qi].center;
        for (const pi of C.QUADS[qi]) {
          if (!close(dist(state.points[pi], cen), g.circles[qi].radius, 1e-6)) centresOk = false;
        }
      }
    }
  }
  check("first two quadrilaterals stay isosceles trapezoids over 300 random drags", iso12);
  check("first two pairs of opposite sides stay parallel over 300 random drags", parallels12);
  check("the three long diagonals stay equal over 300 random drags", diagonalsEqual);
  check("the first two trapezoids' vertices lie on their drawn circles", centresOk);
}

/* --------------------------------- 4. circumcentre, a second way */

{
  const rnd = rng(4242);
  let ok = true, tried = 0;
  while (tried < 200) {
    const p = pt(rnd() * 400, rnd() * 300), q = pt(rnd() * 400, rnd() * 300), r = pt(rnd() * 400, rnd() * 300);
    const want = formulaCentre(p, q, r);
    if (!want || Math.abs(cross(sub(q, p), sub(r, p))) < 100) continue;
    tried++;
    const got = C.circumcircle(p, q, r);
    if (!ptClose(got.center, want, 1e-7)) ok = false;
    if (!close(got.radius, dist(want, p), 1e-7)) ok = false;
  }
  check("circumcentre agrees with the determinant formula on 200 triangles", ok);
}

/* ---------------------- 5. concyclic parallel hexagons (the lemma, =>) */

function angleFamily(rnd) {
  const centre = pt(320 + rnd() * 160, 240 + rnd() * 120);
  const radius = 60 + rnd() * 90;
  const t = [rnd() * 6.283, rnd() * 6.283, rnd() * 6.283, 0, rnd() * 6.283, 0];
  t[3] = t[0] + t[1] - t[4];
  t[5] = t[1] + t[2] - t[4];
  const pts = t.map((a) => pt(centre.x + radius * Math.cos(a), centre.y + radius * Math.sin(a)));
  return { centre, radius, pts };
}

{
  const rnd = rng(99);
  let par = true, legs = true, coinc = true, simpleCount = 0, tried = 0;
  while (tried < 200) {
    const { centre, radius, pts } = angleFamily(rnd);
    let separated = true;
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
      if (dist(pts[i], pts[j]) < 8) separated = false;
    }
    if (!separated) continue;
    tried++;
    const state = { points: pts, showNames: false };
    const g = C.compute(state);
    if (g.parallelSins.some((v) => !(v < 1e-9))) par = false;
    if (g.quads.some((q) => !(q.baseSin < 1e-9 && q.legDiffRel < 1e-9))) legs = false;
    if (g.quads.every((q) => q.simple)) {
      simpleCount++;
      if (!(g.maxCentreDist < 1e-6 && g.maxRadiusDiff < 1e-6 && g.greenIsosceles)) coinc = false;
      if (!g.quads.every((q) => q.isosceles)) coinc = false;
    }
    if (!pts.every((p) => close(dist(p, centre), radius, 1e-9))) coinc = false;
  }
  check("constructed concyclic hexagons have all three pairs of opposite sides parallel", par);
  check("constructed concyclic hexagons give three isosceles trapezoids (equal legs, parallel bases)", legs);
  check(`in ${simpleCount} non-crossing constructed cases all three circles coincide and all three trapezoids are isosceles`,
    coinc && simpleCount >= 10, `simple=${simpleCount}`);
}

/* ----------------- 6. a reaching-the-goal fixture, by dragging O1,O2,O3 */

const goal = (() => {
  let s = C.start({});
  s = C.movePoint(s, 0, pt(182.63, 74.69));
  s = C.movePoint(s, 1, pt(160.12, 119.78));
  s = C.movePoint(s, 2, pt(204.99, 176.86));
  return s;
})();

{
  const g = C.compute(goal);
  check("dragging O1, O2, O3 to the fixture positions makes the three circles coincide",
    g.allFinite && g.maxCentreDist < 0.05 && g.maxRadiusDiff < 0.05,
    `centre=${g.maxCentreDist} radius=${g.maxRadiusDiff}`);
  check("at the fixture the green trapezoid has parallel bases and equal legs",
    g.quads[2].simple && g.parallelSins[2] < 1e-3 && g.quads[2].legDiffRel < 1e-3 &&
    g.parallelSins.every((v) => v < 1e-3));
  check("at the fixture all six points are equidistant from the common centre",
    g.allFinite && goal.points.every((p) => close(dist(p, g.circles[0].center), g.circles[0].radius, 0.01)));
  check("the status line announces the coincidence", C.describe(goal).includes("coincide"));
  check("even at the goal an illustration does not end", C.result(goal) === null);
}

/* ------------- 7. the lemma over random parallel hexagons (both =>, <=) */

function lineMeet(p, dirP, q, dirQ) {
  const den = cross(dirP, dirQ);
  if (Math.abs(den) < 1e-12) return null;
  const t = cross(sub(q, p), dirQ) / den;
  return pt(p.x + dirP.x * t, p.y + dirP.y * t);
}

{
  const rnd = rng(31415);
  let par = true, equiv = true, bothTrue = 0, bothFalse = 0;
  for (let n = 0; n < 500; n++) {
    const o1 = pt(rnd() * 400, rnd() * 300);
    const s1 = pt(rnd() * 2 - 1, rnd() * 2 - 1), s2 = pt(rnd() * 2 - 1, rnd() * 2 - 1), s3 = pt(rnd() * 2 - 1, rnd() * 2 - 1);
    if (Math.hypot(s1.x, s1.y) < 0.2 || Math.hypot(s2.x, s2.y) < 0.2 || Math.hypot(s3.x, s3.y) < 0.2) continue;
    const o2 = pt(o1.x + 120 * s1.x, o1.y + 120 * s1.y);
    const o3 = pt(o2.x + 120 * s2.x, o2.y + 120 * s2.y);
    const o4 = pt(o3.x + 120 * s3.x, o3.y + 120 * s3.y);
    const a = 0.3 + rnd(), b = 0.3 + rnd();
    const o5 = pt(o4.x + a * 120 * s1.x, o4.y + a * 120 * s1.y);
    const o6 = lineMeet(o5, s2, o1, s3);
    if (!o6) continue;
    const pts = [o1, o2, o3, o4, o5, o6];
    const g = C.compute({ points: pts, showNames: false });
    if (g.parallelSins.some((v) => !(v < 1e-9))) par = false;
    const cen = formulaCentre(o1, o2, o3);
    if (!cen) continue;
    const radii = pts.map((p) => dist(p, cen));
    const concyclic = Math.max(...radii) - Math.min(...radii) < 1e-7 * Math.max(...radii);
    const allIso = g.quads.every((q) => q.baseSin < 1e-9 && q.legDiffRel < 1e-9);
    if (concyclic !== allIso) equiv = false;
    if (concyclic && allIso) bothTrue++; else if (!concyclic && !allIso) bothFalse++;
  }
  check("the random hexagons really have opposite sides parallel", par);
  check("over 500 random parallel hexagons: concyclic exactly when all three trapezoids are isosceles",
    equiv && bothFalse > 400, `bothTrue=${bothTrue} bothFalse=${bothFalse}`);
}

/* ------------- 8. two circles coincide => the third; green iff coincide */

{
  const rnd = rng(555);
  let impl = true, equiv = true;
  // Random applet positions: both predicates are normally false; the
  // implication and the equivalence must still hold on every one.
  for (let n = 0; n < 300; n++) {
    let s = C.start({});
    for (let k = 0; k < 4; k++) {
      s = C.movePoint(s, Math.floor(rnd() * 6), pt(15 + rnd() * 370, 15 + rnd() * 270));
    }
    const g = C.compute(s);
    if (!g.allFinite) continue;
    const c12 = g.centreDists[0] < 1e-9 && g.radiusDiffs[0] < 1e-9;
    const c23 = g.centreDists[1] < 1e-9 && g.radiusDiffs[1] < 1e-9;
    if (c12 && !(g.centreDists[1] < 1e-9 && g.radiusDiffs[1] < 1e-9)) impl = false;
    if (c23 && !(g.centreDists[0] < 1e-9 && g.radiusDiffs[0] < 1e-9)) impl = false;
    if (g.quads.every((q) => q.simple)) {
      const green = g.parallelSins[2] < 1e-9 && g.quads[2].legDiffRel < 1e-9;
      const coinc = g.maxCentreDist < 1e-9 && g.maxRadiusDiff < 1e-9;
      if (green !== coinc) equiv = false;
    }
  }
  check("whenever two circles coincide over random drags, the third does too", impl);
  check("over random drags the green trapezoid is an isosceles trapezoid exactly when the circles coincide", equiv);
}

/* ------------- 9. corrected claim: equal radii alone are not enough */

{
  // A crossing arrangement (the second quadrilateral crosses itself), built
  // with the literal completion so the first two trapezoids are as usual.
  const pts = new Array(6);
  pts[0] = pt(151.12, 133.75); pts[1] = pt(162.32, 75.85);
  pts[2] = pt(51.31, 84.41); pts[4] = pt(281.86, 305.54);
  pts[3] = litTrapezoid(pts[1], pts[0], pts[4]);
  pts[5] = litTrapezoid(pts[1], pts[2], pts[4]);
  const g = C.compute({ points: pts, showNames: false });
  check("fixture with matching radii: the radii agree to better than 0.02 units",
    g.allFinite && g.maxRadiusDiff < 0.02, `maxRadiusDiff=${g.maxRadiusDiff}`);
  check("fixture with matching radii: the centres are over 200 units apart, so the circles differ",
    g.minCentreGap > 200 || Math.min(...g.centreDists) > 200, `centreDists=${g.centreDists}`);
  check("fixture with matching radii is not reported as coincident",
    g.coincident === false && g.radiiClose === true);
  check("fixture with matching radii has a crossing second quadrilateral",
    g.quads[1].simple === false && g.quads[0].simple === true);
  check("the status line warns that matching radii are not enough",
    C.describe({ points: pts, showNames: false }).includes("radii match"));
}

/* -------------------------------------------------- 10. options and text */

{
  const s = C.start({});
  const t = C.toggle(s, "showNames");
  check("toggling names flips only the names setting", t.showNames === true && t.points === s.points);
  check("toggling anything else changes nothing", C.toggle(s, "other") === s);
  const r = C.reset(t);
  check("reset restores the opening points and keeps the names setting",
    r.showNames === true && r.points.every((p, i) => ptClose(p, s.points[i], 1e-12)));
  check("the opening status invites the goal", C.describe(s).includes("coincide"));
}

done("two-trapezoids");
