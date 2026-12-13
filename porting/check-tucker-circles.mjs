#!/usr/bin/env node
"use strict";

/*
 * Logic test for tucker-circles/tucker-circles-core.js.
 *
 *   node porting/check-tucker-circles.mjs
 *
 * The applet is an illustration, so its "parameter space" is every triangle
 * and every point P on AB. This test walks a whole grid of integer triangles
 * and P values (171,875 drawings), and for each one:
 *
 *   1. runs the applet's own DrawReflections a second time, transcribed as
 *      literally as possible from the bytecode (FindAltitude, GetParallelTo,
 *      Intersect with its determinant test, FindCircumcenter, the averaged
 *      radius and the NaN fallback), and compares every point with the core;
 *   2. checks the claims the cut-the-knot page makes: the hexagon always
 *      closes (the last point is P again), the six corners are always
 *      concyclic, the three antiparallel sides are equal, and the trapezoids
 *      of the page's proof are isosceles;
 *   3. checks the orthic triangle: feet on the sides, altitudes
 *      perpendicular, sides antiparallel to the triangle's sides.
 *
 * A right or collinear triangle divides by zero in the applet as well; those
 * cases are checked to give nothing (or the applet's circumcircle fallback)
 * without an exception.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("tucker-circles/tucker-circles-core.js", "TuckerCirclesCore");
const P = (x, y) => ({ x, y });
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const closePoint = (p, q, tol) => finite(p) && finite(q) && C.dist(p, q) <= tol;
const scaleOf = (...pts) => Math.max(1, ...pts.filter(finite).map((p) => Math.hypot(p.x, p.y)));

/** The angle at v between the rays v->p and v->q, in [0, PI]. */
function angleAt(v, p, q) {
  const u = C.sub(p, v), w = C.sub(q, v);
  const nu = Math.hypot(u.x, u.y), nw = Math.hypot(w.x, w.y);
  if (!nu || !nw) return 0;
  return Math.acos(Math.max(-1, Math.min(1, C.dot(u, w) / (nu * nw))));
}

/* ------------------------------------------------ 1. the opening figure */

{
  const s = C.start();
  const side = (p, q) => C.dist(p, q);
  const ab = side(s.A, s.B), bc = side(s.B, s.C), ca = side(s.C, s.A);
  check("the opening triangle is equilateral, as the applet's init makes it",
    near(ab, bc, 1e-9) && near(bc, ca, 1e-9), `${ab} ${bc} ${ca}`);
  check("the opening triangle fits the board",
    [s.A, s.B, s.C, s.P].every(finite) &&
    [s.A, s.B, s.C].every((p) => p.x >= 0 && p.x <= C.WIDTH && p.y >= 0 && p.y <= C.HEIGHT));
  check("the opening P is a third of the way from B to A",
    near(C.tOf(s), C.START_T, 1e-12) && near(C.dist(s.P, C.pointOnSide(s, C.START_T)), 0, 1e-12));
  check("the opening checkboxes are the applet's: both off", !s.showPedal && !s.showCircle);
  const f = C.solve(s);
  check("the opening drawing has a Tucker circle",
    !!f.circle && !f.fallback && f.circle.r > 0);
  check("the opening Q6 is P again", closePoint(f.Q[5], s.P, 1e-9));
}

/* -------------------------------------- 2. one exact triangle, by hand */

{
  // A=(0,0), B=(6,0), C=(1,4), P = 0.3A + 0.7B = (4.2, 0).
  // Feet, by hand: D = (96/41, 120/41), E = (6/17, 24/17), F = (1, 0).
  const s = Object.assign(C.start(), { A: P(0, 0), B: P(6, 0), C: P(1, 4) });
  s.P = C.pointOnSide(s, 0.3);
  const f = C.solve(s);
  check("an exact triangle gives D, the foot from A", closePoint(f.D, P(96 / 41, 120 / 41), 1e-12));
  check("an exact triangle gives E, the foot from B", closePoint(f.E, P(6 / 17, 24 / 17), 1e-12));
  check("an exact triangle gives F, the foot from C", closePoint(f.F, P(1, 0), 1e-12));
  check("an exact triangle gives P = (4.2, 0)", closePoint(f.P, P(4.2, 0), 1e-12));
}

/* ----------------------- 3. the applet's own method, transcribed again */

/*
 * GeoSDoub.FindAltitude(p1,p2,p3), from the bytecode: the temporary point
 * (p1.x + p3.y - p2.y, p1.y - (p3.x - p2.x)) is on the perpendicular from p1,
 * and the answer is its line with p2p3.
 */
function appletAltitude(p1, p2, p3) {
  const t = P(p1.x + p3.y - p2.y, p1.y - (p3.x - p2.x));
  return appletIntersect(p1, t, p2, p3);
}

/* GeoSDoub.GetParallelTo(p,a,b) = p + 100*(a-b). */
function appletParallel(p, a, b) {
  return P(p.x + 100 * (a.x - b.x), p.y + 100 * (a.y - b.y));
}

/*
 * GeoSDoub.Intersect(p,q,r,s), determinant for determinant:
 * d4 = p.y-q.y, d6 = q.x-p.x, d8 = p.x*q.y-p.y*q.x,
 * d10 = r.y-s.y, d12 = s.x-r.x, d14 = r.x*s.y-r.y*s.x,
 * answer ((d6*d14-d12*d8)/d20, (d8*d10-d14*d4)/d20),
 * d20 = d4*d12-d10*d6, or NaN when |d20| < 1.
 */
function appletIntersect(p, q, r, s) {
  const d4 = p.y - q.y, d6 = q.x - p.x, d8 = p.x * q.y - p.y * q.x;
  const d10 = r.y - s.y, d12 = s.x - r.x, d14 = r.x * s.y - r.y * s.x;
  const d16 = d6 * d14 - d12 * d8;
  const d18 = d8 * d10 - d14 * d4;
  const d20 = d4 * d12 - d10 * d6;
  if (Math.abs(d20) < 1) return P(NaN, NaN);
  return P(d16 / d20, d18 / d20);
}

/* GeoSDoub.FindCircumcenter(p1,p2,p3): perpendicular bisectors of p1p2 and p2p3. */
function appletCircumcenter(p1, p2, p3) {
  const t1 = P((p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
  const t2 = P((p2.x + p3.x) / 2, (p2.y + p3.y) / 2);
  const t3 = P(t1.x + (p2.y - p1.y), t1.y - (p2.x - p1.x));
  const t4 = P(t2.x + (p3.y - p2.y), t2.y - (p3.x - p2.x));
  return appletIntersect(t1, t3, t2, t4);
}

/* TuckerCirclesCanvas.DrawReflections, block by block, from the bytecode. */
function appletSolve(A, B, Cp, Pm) {
  const pts = [A, B, Cp];
  const D = appletAltitude(pts[0], pts[1], pts[2]);
  const E = appletAltitude(pts[1], pts[2], pts[0]);
  const F = appletAltitude(pts[2], pts[0], pts[1]);
  const steps = [
    [D, F, B, Cp], [A, B, A, Cp], [E, F, A, B],
    [A, Cp, B, Cp], [D, E, A, Cp], [B, Cp, A, B],
  ];
  const Q = [];
  let cur = Pm;
  for (const [u, v, m, n] of steps) {
    cur = appletIntersect(cur, appletParallel(cur, u, v), m, n);
    Q.push(cur);
  }
  const qCenter = appletCircumcenter(Q[0], Q[1], Q[2]);
  let center = qCenter;
  let radius = (C.dist(Q[0], center) + C.dist(Q[1], center) + C.dist(Q[2], center)) / 3;
  let fallback = false;
  if (Number.isNaN(center.x) || Number.isNaN(center.y)) {
    fallback = true;
    center = appletCircumcenter(A, B, Cp);
    radius = (C.dist(A, center) + C.dist(B, center) + C.dist(Cp, center)) / 3;
  }
  return { D, E, F, Q, qCenter, center, radius, fallback };
}

{
  let cases = 0, compared = 0, skipped = 0, worst = 0, worstWhere = "";
  let circleCases = 0, worstCircle = 0, appletFallbacks = 0, circleMisses = 0;
  let thresholdOnly = 0, fallbackCompared = 0, worstFallback = 0;
  let appletFiniteCoreNull = 0;
  const GRID = 5;
  for (let ax = 0; ax < GRID; ax++) for (let ay = 0; ay < GRID; ay++)
  for (let bx = 0; bx < GRID; bx++) for (let by = 0; by < GRID; by++)
  for (let cx = 0; cx < GRID; cx++) for (let cy = 0; cy < GRID; cy++) {
    const A = P(ax, ay), B = P(bx, by), Cp = P(cx, cy);
    for (let k = 0; k <= 10; k++) {
      const t = k / 10;
      const s = Object.assign(C.start(), { A, B, C: Cp });
      s.P = C.pointOnSide(s, t);
      const f = C.solve(s);
      const a = appletSolve(A, B, Cp, s.P);
      cases++;
      const pairs = [["D", f.D, a.D], ["E", f.E, a.E], ["F", f.F, a.F]];
      for (let i = 0; i < 6; i++) pairs.push([`Q${i + 1}`, f.Q[i], a.Q[i]]);
      for (const [name, mine, theirs] of pairs) {
        if (!finite(theirs)) {
          // The applet's determinant test is much blunter than the core's,
          // so it may give NaN where the core still has a point. The other
          // way round is impossible and is a failure.
          if (mine === null) continue;
          skipped++;
          continue;
        }
        if (mine === null) { appletFiniteCoreNull++; continue; }
        const scale = scaleOf(theirs, s.A, s.B, s.C);
        const err = C.dist(mine, theirs) / scale;
        compared++;
        if (err > worst) { worst = err; worstWhere = `${name} at A=(${A.x},${A.y}) B=(${B.x},${B.y}) C=(${Cp.x},${Cp.y}) t=${t}`; }
      }
      if (finite(a.qCenter)) {
        circleCases++;
        if (!f.circle || f.fallback) circleMisses++;
        else {
          const scale = scaleOf(a.qCenter, A, B, Cp);
          const err = Math.max(C.dist(f.circle, a.qCenter), Math.abs(f.circle.r - a.radius)) / scale;
          if (err > worstCircle) worstCircle = err;
        }
      } else {
        appletFallbacks++;
        if (!f.fallback) thresholdOnly++;
        else if (f.circle && finite(a.center)) {
          fallbackCompared++;
          worstFallback = Math.max(worstFallback,
            Math.max(C.dist(f.circle, a.center), Math.abs(f.circle.r - a.radius)) / scaleOf(a.center, A, B, Cp));
        }
      }
    }
  }
  check("a 5x5x5 grid of triangles and eleven P values each gives 171875 drawings", cases === 171875);
  check(`every constructed point matches the applet's transcription (${compared} points, max ${worst.toExponential(2)}${worstWhere ? ` at ${worstWhere}` : ""})`,
    compared > 500000 && worst < 1e-6);
  check(`the applet never gives a point the core calls undefined (${appletFiniteCoreNull} cases)`, appletFiniteCoreNull === 0);
  check(`the applet's blunt determinant test skipped ${skipped} points the core still draws`, skipped < 1000);
  check(`every circle the applet computes matches the core's (${circleCases} circles, max ${worstCircle.toExponential(2)})`,
    circleCases > 40000 && circleMisses === 0 && worstCircle < 1e-6);
  check(`the applet fell back to the triangle's circumcircle ${appletFallbacks} times: ${thresholdOnly} were its threshold alone, ${fallbackCompared} matched the core's fallback (max ${worstFallback.toExponential(2)})`,
    appletFallbacks > 0 && (fallbackCompared === 0 || worstFallback < 1e-6));
}

/* ------------------ 4. the page's claims, over the whole grid again */

/*
 * The cut-the-knot page (TuckerCircle.shtml) says: start anywhere on the
 * perimeter, draw parallels and antiparallels alternately, "you will always
 * get closed hexagons", and "those hexagons are always cyclic". Its proof
 * calls PQRS and RSTU isosceles trapezoids, so PQ = RS and RS = TU.
 */
{
  const rnd = rng(20261212);
  let n = 0, worstClosure = 0, worstCircle = 0, worstEqual = 0;
  let worstTrap1 = 0, worstTrap2 = 0, worstParallel = 0, worstRadius = 0, worstSymmedian = 0;
  let badClose = 0;
  const cases = [];
  for (let i = 0; i < 5000; i++) {
    const A = P(rnd() * 300, rnd() * 250);
    const B = P(rnd() * 300, rnd() * 250);
    const Cp = P(rnd() * 300, rnd() * 250);
    const area = Math.abs(C.cross(C.sub(B, A), C.sub(Cp, A)));
    const longest = Math.max(C.dist(A, B), C.dist(B, Cp), C.dist(Cp, A));
    if (area < 0.2 * longest * longest) continue; // skip nearly collinear triangles
    for (const t of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      const s = Object.assign(C.start(), { A, B, C: Cp });
      s.P = C.pointOnSide(s, t);
      const f = C.solve(s);
      if (!f.circle || f.Q.some((q) => !q)) continue;
      n++;
      const scale = scaleOf(A, B, Cp, f.Q[5]);
      const hex = [f.P, f.Q[0], f.Q[1], f.Q[2], f.Q[3], f.Q[4]];
      worstClosure = Math.max(worstClosure, C.dist(f.Q[5], f.P) / scale);
      if (C.dist(f.Q[5], f.P) / scale > 1e-9) badClose++;
      for (const h of hex) worstCircle = Math.max(worstCircle, Math.abs(C.dist(h, f.circle) - f.circle.r) / scale);
      // PQ = RS and RS = TU: the three antiparallel sides.
      const legs = [C.dist(f.P, f.Q[0]), C.dist(f.Q[1], f.Q[2]), C.dist(f.Q[3], f.Q[4])];
      worstEqual = Math.max(worstEqual, Math.abs(legs[0] - legs[1]) / scale, Math.abs(legs[1] - legs[2]) / scale);
      // The isosceles trapezoids of the proof: PQRS and RSTU have equal base angles.
      worstTrap1 = Math.max(worstTrap1, Math.abs(angleAt(f.P, f.Q[0], f.Q[2]) - angleAt(f.Q[2], f.Q[1], f.P)));
      worstTrap2 = Math.max(worstTrap2, Math.abs(angleAt(f.Q[2], f.Q[1], f.Q[3]) - angleAt(f.Q[3], f.Q[2], f.Q[4])));
      // The six sides alternate parallel to a side of ABC and to a side of
      // the orthic triangle, as the construction says.
      const par = (p, q, r, s2) => Math.abs(C.cross(C.sub(q, p), C.sub(s2, r))) / (C.dist(p, q) * C.dist(r, s2));
      worstParallel = Math.max(worstParallel,
        par(f.P, f.Q[0], f.D, f.F), par(f.Q[0], f.Q[1], A, B), par(f.Q[1], f.Q[2], f.E, f.F),
        par(f.Q[2], f.Q[3], A, Cp), par(f.Q[3], f.Q[4], f.D, f.E), par(f.Q[4], f.Q[5], B, Cp));
      // The applet averages three distances; they are equal, so it is exact.
      for (const q of [f.Q[0], f.Q[1], f.Q[2]]) {
        worstRadius = Math.max(worstRadius, Math.abs(C.dist(q, f.circle) - f.circle.r) / scale);
      }
      // The centre of a Tucker circle lies on the line from the triangle's
      // circumcentre O to its symmedian point K (MathWorld's Tucker circles).
      const O = C.circumcenter(A, B, Cp);
      if (O) {
        const a2 = C.dist(B, Cp) ** 2, b2 = C.dist(Cp, A) ** 2, c2 = C.dist(A, B) ** 2;
        const K = {
          x: (a2 * A.x + b2 * B.x + c2 * Cp.x) / (a2 + b2 + c2),
          y: (a2 * A.y + b2 * B.y + c2 * Cp.y) / (a2 + b2 + c2),
        };
        const ok = C.dist(K, O) * C.dist(f.circle, O);
        if (ok > 0) worstSymmedian = Math.max(worstSymmedian, Math.abs(C.cross(C.sub(K, O), C.sub(f.circle, O))) / ok);
      }
    }
  }
  check(`the page's closure claim holds on ${n} well-conditioned drawings (max ${worstClosure.toExponential(2)}, ${badClose} failures)`,
    n > 10000 && badClose === 0);
  check(`the page's cyclicity claim holds on the same drawings (max ${worstCircle.toExponential(2)})`, worstCircle < 1e-9);
  check(`the page's PQ = RS = TU holds (max ${worstEqual.toExponential(2)})`, worstEqual < 1e-9);
  check(`the trapezoid PQRS has equal base angles (max ${worstTrap1.toExponential(2)})`, worstTrap1 < 1e-9);
  check(`the trapezoid RSTU has equal base angles (max ${worstTrap2.toExponential(2)})`, worstTrap2 < 1e-9);
  check(`the sides alternate parallel to ABC and to its orthic triangle (max ${worstParallel.toExponential(2)})`, worstParallel < 1e-9);
  check(`the averaged radius equals each of the three distances (max ${worstRadius.toExponential(2)})`, worstRadius < 1e-9);
  check(`the circle's centre is on the line from the circumcentre to the symmedian point (max ${worstSymmedian.toExponential(2)})`, worstSymmedian < 1e-9);
}

/* ------------------------- 5. the orthic triangle and its antiparallels */

{
  const rnd = rng(818);
  let n = 0, worstOnSide = 0, worstRight = 0, worstAnti = 0, worstCyclic = 0;
  for (let i = 0; i < 2000; i++) {
    const A = P(rnd() * 300, rnd() * 250);
    const B = P(rnd() * 300, rnd() * 250);
    const Cp = P(rnd() * 300, rnd() * 250);
    const area = Math.abs(C.cross(C.sub(B, A), C.sub(Cp, A)));
    const longest = Math.max(C.dist(A, B), C.dist(B, Cp), C.dist(Cp, A));
    if (area < 0.2 * longest * longest) continue;
    const s = Object.assign(C.start(), { A, B, C: Cp });
    s.P = C.pointOnSide(s, 0.3);
    const f = C.solve(s);
    n++;
    const scale = scaleOf(A, B, Cp);
    // Each foot lies on its side line.
    const onLine = (p, a, b) => Math.abs(C.cross(C.sub(b, a), C.sub(p, a))) / C.dist(a, b) / scale;
    worstOnSide = Math.max(worstOnSide, onLine(f.D, B, Cp), onLine(f.E, Cp, A), onLine(f.F, A, B));
    // Each altitude is perpendicular to its side.
    const perp = (p, q, r, s2) => Math.abs(C.dot(C.sub(q, p), C.sub(s2, r))) / (C.dist(p, q) * C.dist(r, s2));
    worstRight = Math.max(worstRight, perp(A, f.D, B, Cp), perp(B, f.E, Cp, A), perp(Cp, f.F, A, B));
    // The orthic sides are antiparallel: angle AEF = angle ABC and so on.
    worstAnti = Math.max(worstAnti,
      Math.abs(angleAt(f.E, A, f.F) - angleAt(B, A, Cp)),
      Math.abs(angleAt(f.F, A, f.E) - angleAt(Cp, A, B)),
      Math.abs(angleAt(f.F, B, f.D) - angleAt(Cp, B, A)),
      Math.abs(angleAt(f.D, B, f.F) - angleAt(A, B, Cp)));
    // The right angles make BCEF, CAFD and ABDE cyclic.
    const cyclic = (p, q, r, s2) => {
      const m = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
      const rad = C.dist(p, q) / 2;
      return Math.max(Math.abs(C.dist(r, m) - rad), Math.abs(C.dist(s2, m) - rad)) / scale;
    };
    worstCyclic = Math.max(worstCyclic, cyclic(B, Cp, f.E, f.F), cyclic(Cp, A, f.F, f.D), cyclic(A, B, f.D, f.E));
  }
  check(`a random grid of triangles: every altitude foot is on its side (max ${worstOnSide.toExponential(2)})`, n > 1000 && worstOnSide < 1e-9);
  check(`every altitude is perpendicular to its side (max ${worstRight.toExponential(2)})`, worstRight < 1e-9);
  check(`the orthic sides are antiparallel to the triangle's sides (max ${worstAnti.toExponential(2)})`, worstAnti < 1e-9);
  check(`BCEF, CAFD and ABDE are cyclic (max ${worstCyclic.toExponential(2)})`, worstCyclic < 1e-9);
}

/* ------------------------------- 6. dragging, options and the status line */

{
  const s = C.start();
  const moved = C.move(s, "A", P(40, 60));
  check("dragging A leaves B, C and P alone",
    C.dist(moved.B, s.B) === 0 && C.dist(moved.C, s.C) === 0 && C.dist(moved.P, s.P) === 0);
  // P glides along AB and stays on the segment, as the applet clamps it.
  const out = C.move(s, "P", P(1000, -1000));
  const t = C.tOf(out);
  check("P is clamped to the segment AB", t >= 0 && t <= 1);
  const onLine = Math.abs(C.cross(C.sub(s.A, s.B), C.sub(out.P, s.B))) / C.dist(s.A, s.B);
  check("P always stays on the line AB", onLine < 1e-12, String(onLine));
  const inside = C.move(s, "P", C.pointOnSide(s, 0.75));
  check("P follows the nearest point when dragged inside", near(C.tOf(inside), 0.75, 1e-12));
  const far = C.move(s, "A", P(1000, -1000));
  check("vertices are clamped inside the board",
    far.A.x <= C.WIDTH - C.MARGIN && far.A.y >= C.MARGIN);
  check("move returns the same position for an unknown point", C.move(s, "Z", P(1, 1)) === s);
  const both = C.option(C.option(s, "showPedal", true), "showCircle", true);
  check("the two checkboxes are independent", both.showPedal && both.showCircle);
  check("unchecking one leaves the other on", C.option(both, "showPedal", false).showCircle === true);
  const f = C.solve(s);
  check("the status line reports P's place and the circle's radius",
    /P is 30% of the way from B to A/.test(C.describe(f)) && /circle of radius /.test(C.describe(f)));
}

/* -------------------- 7. degenerate drawings: nothing, without a crash */

{
  const collinear = Object.assign(C.start(), { A: P(0, 0), B: P(100, 50), C: P(200, 100) });
  collinear.P = C.pointOnSide(collinear, 0.3);
  let f = null, threw = false;
  try { f = C.solve(collinear); } catch (e) { threw = true; }
  check("a collinear triangle draws nothing instead of crashing",
    !threw && f && f.circle === null && f.Q.every((q) => q === null));

  const right = Object.assign(C.start(), { A: P(0, 0), B: P(100, 0), C: P(0, 100) });
  right.P = C.pointOnSide(right, 0.3);
  threw = false;
  try { f = C.solve(right); } catch (e) { threw = true; }
  check("a right triangle follows the applet into undefined points without crashing",
    !threw && f && f.D && f.F && f.Q[1] && f.Q.slice(2).some((q) => q === null));
  check("its status line falls back to the triangle's circumcircle", /circumcircle/.test(C.describe(f)));
}

done("tucker-circles");
