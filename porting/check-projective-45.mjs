#!/usr/bin/env node
"use strict";

/*
 * Logic test for projective-45/projective-45-core.js.
 *
 *   node porting/check-projective-45.mjs
 *
 * Three things are checked:
 *  1. the applet's opening picture, its one draggable point, its four overlays
 *     and its Reset, including the 30-60 degree starting range and the Hint
 *     checkbox that the applet copies from the ShowNames parameter;
 *  2. every claim on the cut-the-knot page across the whole angle range and
 *     thousands of random points on the circle: angle MPN = 90 degrees,
 *     BM² + NC² = MN², the two 45-degree base angles, AB = AC, angle MAN =
 *     45 degrees, and the hint's equal lengths;
 *  3. a second transcription of the applet's reset(), Compute(), GeoSDoub's
 *     Rotate/Intersect/ComputeAngle and CTKMoveableDoub's circle glider,
 *     compared with the core over every starting angle and thousands of drags.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("projective-45/projective-45-core.js", "Projective45Core");

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = 1e-9) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);
const deg = (r) => (r * 180) / Math.PI;

/* ------------------------ a second transcription of the applet's own methods */

const W = 400, H = 300;
const O = { x: W / 2, y: (H * 5) / 6 };
const R = W / 10;

/** Projective45Canvas.reset(), with the random angle supplied by the caller. */
function appletReset(angle) {
  const M = { x: O.x - R, y: O.y };
  const N = { x: O.x + R, y: O.y };
  const P = { x: O.x + R * Math.cos(angle), y: O.y - R * Math.sin(angle) };
  return { center: O, radius: R, P, M, N, names: true, premise: false,
    statement: false, hint: true, explored: false, moves: 0 };
}

/** GeoSDoub.Dist / ComputeAngle, as written in the class file. */
function appletDist(p, q) {
  return Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);
}
function appletAngle(p, q, r) {
  const pq = appletDist(p, q), pr = appletDist(p, r), qr = appletDist(q, r);
  return Math.acos((pq * pq + pr * pr - qr * qr) / (2 * pq * pr));
}

/** GeoSDoub.Rotate(centre, point, angle, sign) from its bytecode. */
function appletRotate(centre, point, theta, sign) {
  const c = Math.cos(theta), s = Math.sin(theta);
  return {
    x: centre.x + c * (point.x - centre.x) - sign * s * (point.y - centre.y),
    y: centre.y + sign * s * (point.x - centre.x) + c * (point.y - centre.y),
  };
}

/** GeoSDoub.Intersect(a,b,c,d) from its bytecode, |det| < 1 gives NaN. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** Projective45Canvas.Compute() in the bytecode's own order. */
function appletCompute(P) {
  const d1 = appletDist(P, { x: O.x - R, y: O.y });
  const d2 = appletDist(P, { x: O.x + R, y: O.y });
  const M = { x: O.x - R - d1, y: O.y };
  const N = { x: O.x + R + d2, y: O.y };
  // The applet also computes (N.x - M.x)/2 into local 5 and never uses it.
  const unusedMid = (N.x - M.x) / 2;
  const half = appletAngle(P, { x: O.x - R, y: O.y }, { x: O.x + R, y: O.y }) / 2;
  const rayB = appletRotate(M, N, half, -1);
  const rayC = appletRotate(N, M, half, 1);
  const A = appletIntersect(M, rayB, N, rayC);
  const Cp = { x: N.x, y: N.y - (N.x - M.x) };
  const Mp = { x: N.x, y: N.y - d1 };
  return { M, N, A, Cp, Mp, half, rayB, rayC, d1, d2, unusedMid };
}

/** CTKMoveableDoub.UpdateLocation(x,y) with m_Fixed = 3 (circle glider). */
function appletGlider(point, offset) {
  const x = point.x + offset.x, y = point.y + offset.y;
  const d = appletDist(O, { x, y });
  return { x: O.x + ((x - O.x) * R) / d, y: O.y + ((y - O.y) * R) / d };
}

/** The panel's itemStateChanged and the canvas's reset(), as the bytecode has them. */
function appletMove(s, m) {
  if (!m) return null;
  if (m.type === "option") {
    if (!C.OPTIONS.includes(m.name) || typeof m.value !== "boolean") return null;
    return { ...s, [m.name]: m.value, moves: s.moves + 1, explored: true };
  }
  if (m.type === "reset") {
    // reset() rebuilds the picture; it never touches the checkboxes.
    const fresh = appletReset(C.MIN_ANGLE + Math.random() * (C.MAX_ANGLE - C.MIN_ANGLE));
    for (const name of C.OPTIONS) fresh[name] = s[name];
    return { ...fresh, options: s.options, moves: s.moves + 1, explored: true };
  }
  if (m.type !== "point" || m.name !== "P" ||
      !Number.isFinite(m.point.x) || !Number.isFinite(m.point.y)) return null;
  const o = m.offset || { x: 0, y: 0 };
  const x = m.point.x + o.x - O.x, y = m.point.y + o.y - O.y;
  if (Math.hypot(x, y) < 1e-9) return null; // the applet would divide by zero
  const P = appletGlider(m.point, o);
  return { ...s, P, angle: Math.atan2(O.y - P.y, P.x - O.x),
    moves: s.moves + 1, explored: true };
}

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);

/* Starting angles and arbitrary points on the circle. The applet's own start
   only uses [30°, 60°], but a drag may put P anywhere on the circle. */
const ANGLES = [];
for (let i = 0; i <= 1440; i++) ANGLES.push((i / 1440) * 2 * Math.PI);
// Near P = M or P = N the unclamped acos of the bytecode may go slightly out
// of [-1,1] through round-off and give NaN; those pictures are counted apart.
const usable = (a) => Math.min(2 * R * Math.abs(Math.sin(a / 2)),
  2 * R * Math.abs(Math.cos(a / 2))) > 0.1;

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start({ angle: Math.PI / 4 });
  equal("the centre and radius are reset()'s W/2, 5H/6 and W/10",
    [s.center, s.radius], [{ x: 200, y: 250 }, 40]);
  equal("M and N are the ends of the horizontal diameter",
    [s.M, s.N], [{ x: 160, y: 250 }, { x: 240, y: 250 }]);
  check("P starts on the circle at the supplied angle",
    nearPoint(s.P, { x: 200 + 40 * Math.cos(Math.PI / 4), y: 250 - 40 * Math.sin(Math.PI / 4) }));
  check("the default overlays follow the applet's ShowNames parameter",
    s.names === true && s.hint === true && s.premise === false && s.statement === false);
  let lo = Infinity, hi = -Infinity;
  for (let k = 0; k < 5000; k++) {
    const a = C.start().angle;
    lo = Math.min(lo, a); hi = Math.max(hi, a);
  }
  check("a fresh picture picks its angle between 30 and 60 degrees",
    lo >= C.MIN_ANGLE && hi <= C.MAX_ANGLE && hi - lo > 0.4,
    `range ${deg(lo).toFixed(2)}°..${deg(hi).toFixed(2)}°`);
  check("a fresh picture has no result yet", C.result(s) === null && s.moves === 0);
  equal("the one handle, four overlays and a fresh picture are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:P", "option:names", "option:premise", "option:statement", "option:hint", "reset"]);
  check("unknown handles, options and move types are refused",
    C.move(s, { type: "point", name: "A", point: s.P }) === null &&
    C.move(s, { type: "option", name: "labels", value: true }) === null &&
    C.move(s, { type: "option", name: "hint", value: "yes" }) === null &&
    C.move(s, { type: "fly", point: s.P }) === null &&
    C.move(s, { type: "point", name: "P", point: { x: NaN, y: 0 } }) === null);
  check("a pointer dropped on the circle centre is refused, not turned into NaN",
    C.move(s, { type: "point", name: "P", point: { x: 200, y: 250 } }) === null);

  const drag = C.move(s, { type: "point", name: "P", point: { x: 200, y: 180 } });
  check("a drag lands back on the circle and marks the picture explored",
    drag && near(C.dist(drag.P, drag.center), 40, 1e-9) &&
    C.result(drag) === "done" && drag.moves === 1 && s.moves === 0 && !s.explored);
  const withOffset = C.move(s, { type: "point", name: "P",
    point: { x: 200, y: 180 }, offset: { x: 12, y: -7 } });
  check("the grab offset is kept, as in CTKMoveableDoub.IsHit/UpdateLocation",
    withOffset && near(C.dist(withOffset.P, withOffset.center), 40, 1e-9) &&
    !nearPoint(withOffset.P, drag.P, 1e-3));
  const toggled = C.move(drag, { type: "option", name: "statement", value: true });
  const reset = C.move(toggled, { type: "reset" });
  check("an overlay toggles and Reset keeps the overlays but restores the picture",
    toggled.statement === true && reset.statement === true &&
    reset.names === true && reset.hint === true && reset.moves === 3 &&
    near(C.dist(reset.P, reset.center), 40, 1e-9));
}

/* -------------------------------------------- 2. the page's claims, exhaustively */

{
  let maxRight = 0, maxPyth = 0, maxBase = 0, maxApex = 0, maxEqual = 0;
  let maxTarget = 0, minGap = Infinity, maxHint = 0, maxCongruence = 0;
  let maxRotation = 0, count = 0;
  const observe = (angle) => {
    const g = C.compute(C.start({ angle }));
    const m = C.measures(g);
    if (!Number.isFinite(m.angleMAN)) return; // P = M or P = N: the applet makes NaN
    count++;
    maxRight = Math.max(maxRight, Math.abs(deg(m.angleMPN) - 90));
    maxPyth = Math.max(maxPyth, Math.abs(m.BM ** 2 + m.CN ** 2 - m.MN ** 2));
    maxBase = Math.max(maxBase, Math.abs(deg(m.angleABC) - 45), Math.abs(deg(m.angleACB) - 45));
    maxApex = Math.max(maxApex, Math.abs(deg(m.angleBAC) - 90));
    maxEqual = Math.max(maxEqual, Math.abs(m.AB - m.AC));
    maxTarget = Math.max(maxTarget, Math.abs(deg(m.angleMAN) - 45));
    minGap = Math.min(minGap, g.M.x - g.B.x, g.N.x - g.M.x, g.C.x - g.N.x);
    maxHint = Math.max(maxHint, Math.abs(m.CMp - m.BM), Math.abs(m.NMp - m.MN),
      Math.abs(deg(m.angleMAMp) - 90));
    maxCongruence = Math.max(maxCongruence, Math.abs(m.AM - m.AMp));
    // The page also says CC' is equal and perpendicular to BC.
    const BC = C.dist(g.B, g.C);
    maxRotation = Math.max(maxRotation, Math.abs(m.CCp - BC),
      Math.abs((g.Cp.x - g.C.x) * (g.C.x - g.B.x) +
        (g.Cp.y - g.C.y) * (g.C.y - g.B.y)) / (m.CCp * BC));
    // MN is common to the two triangles in the SSS step, so no extra check.
  };
  for (const a of ANGLES) if (usable(a)) observe(a);
  for (let k = 0; k < 4000; k++) {
    const a = rnd(0, 2 * Math.PI);
    if (usable(a)) observe(a);
  }
  check("angle MPN is 90° all round the circle (Thales)",
    count > 5200 && maxRight < 1e-9, `${count} pictures, max error ${maxRight}`);
  check("the page's premise BM² + NC² = MN² holds at every point",
    maxPyth < 1e-8, `max residual ${maxPyth}`);
  check("triangle ABC is right isosceles: both base angles are 45°",
    maxBase < 1e-8, `max error ${maxBase}°`);
  check("the apex angle BAC is 90° and AB = AC",
    maxApex < 1e-8 && maxEqual < 1e-8, `${maxApex}°, length error ${maxEqual}`);
  check("the page's target angle MAN is 45° at every point",
    maxTarget < 1e-9, `${count} pictures, max error ${maxTarget}°`);
  check("B, M, N and C stay in that order along the hypotenuse",
    minGap > 0 && near(C.measures(C.compute(C.start({ angle: Math.PI / 4 }))).MN, 80),
    `smallest gap ${minGap}`); // MN itself is always 80 board units
  check("the hint's lengths match: CM' = BM, NM' = NM and angle MAM' = 90°",
    maxHint < 1e-8, `max error ${maxHint}`);
  check("the SSS step has AM = AM' (and MN is shared)",
    maxCongruence < 1e-8, `max error ${maxCongruence}`);
  check("the page's CC' is equal and perpendicular to BC",
    maxRotation < 1e-8, `max error ${maxRotation}`);
  check("PM = BM and PN = CN, the premise the construction builds in",
    [Math.PI / 6, Math.PI / 4, Math.PI / 3].every((a) => {
      const g = C.compute(C.start({ angle: a }));
      const m = C.measures(g);
      return near(m.PM, m.BM) && near(m.PN, m.CN);
    }));
}

/* --------------------------- 3. the core against a second transcription */

{
  const core0 = C.start({ angle: Math.PI / 4 });
  const app0 = appletReset(Math.PI / 4);
  check("the second transcription's opening picture matches the core",
    nearPoint(core0.P, app0.P) && nearPoint(core0.M, app0.M) && nearPoint(core0.N, app0.N) &&
    core0.hint === app0.hint && core0.premise === app0.premise);

  let geometries = 0, drags = 0, options = 0, resets = 0, maxGeom = 0, maxDrag = 0;
  for (let k = 0; k <= 1440; k++) {
    const a = (k / 1440) * 2 * Math.PI;
    if (!usable(a) || Math.abs(Math.sin(a)) < 1e-6) continue; // P = M or P = N makes NaN
    const s = C.start({ angle: a });
    const g = C.compute(s);
    const h = appletCompute(s.P);
    // The applet's fields B and C are the extended base ends; the core's
    // B and C are those same points, while its M and N are the diameter ends.
    const pairs = [["B", "M"], ["C", "N"], ["A", "A"], ["Cp", "Cp"],
      ["Mp", "Mp"], ["rayB", "rayB"], ["rayC", "rayC"]];
    const worst = Math.max(...pairs.map(([a, b]) =>
      Math.max(Math.abs(g[a].x - h[b].x), Math.abs(g[a].y - h[b].y))));
    maxGeom = Math.max(maxGeom, worst);
    if (!near(g.half, h.half) || !near(g.BM, h.d1) || !near(g.CN, h.d2) || worst > 1e-9) {
      check("Compute matches the applet's bytecode", false, `angle ${a}: ${worst}`);
      break;
    }
    geometries++;
  }
  check("every starting angle reproduces the applet's Compute(), A, Cp and Mp",
    geometries > 1430 && maxGeom < 1e-9,
    `${geometries} angles, max coordinate difference ${maxGeom}`);

  for (let k = 0; k < 6000; k++) {
    const s = C.start({ angle: rnd(0, 2 * Math.PI) });
    const point = { x: rnd(0, W), y: rnd(0, H) };
    const offset = { x: rnd(-15, 15), y: rnd(-15, 15) };
    if (!Number.isFinite(appletDist(O, { x: point.x + offset.x, y: point.y + offset.y })) ||
        appletDist(O, { x: point.x + offset.x, y: point.y + offset.y }) < 1e-9) continue;
    const got = C.move(s, { type: "point", name: "P", point, offset });
    const want = appletMove(s, { type: "point", name: "P", point, offset });
    const d = Math.max(Math.abs(got.P.x - want.P.x), Math.abs(got.P.y - want.P.y),
      Math.abs(got.angle - want.angle));
    maxDrag = Math.max(maxDrag, d);
    if (d > 1e-9 || !nearPoint(got.A, want.A) || !nearPoint(got.Mp, want.Mp)) {
      check("a drag matches the applet's circle glider and Compute", false, `sample ${k}: ${d}`);
      break;
    }
    drags++;

    const option = C.OPTIONS[k % C.OPTIONS.length];
    const value = k % 2 === 0;
    const optGot = C.move(got, { type: "option", name: option, value });
    const optWant = appletMove(want, { type: "option", name: option, value });
    if (optGot[option] !== optWant[option] || optGot.moves !== optWant.moves ||
        !nearPoint(optGot.A, optWant.A)) {
      check("a checkbox matches itemStateChanged", false, `sample ${k}`);
      break;
    }
    options++;

    if (k % 100 === 0) {
      const resetGot = C.move(optGot, { type: "reset" });
      const resetWant = appletMove(optWant, { type: "reset" });
      // Both pick a fresh random angle, so compare what reset deliberately
      // preserves: the overlays, the circle and the incrementing move count.
      if (C.OPTIONS.some((n) => resetGot[n] !== resetWant[n]) ||
          resetGot.moves !== resetWant.moves ||
          !near(C.dist(resetGot.P, resetGot.center), C.RADIUS) ||
          !near(C.dist(resetWant.P, resetWant.center), C.RADIUS)) {
        check("Reset matches the applet while keeping the overlays", false, `sample ${k}`);
        break;
      }
      resets++;
    }
  }
  check("6000 random drags match a second transcription of the circle glider",
    drags > 5900 && maxDrag < 1e-9, `${drags} drags, max difference ${maxDrag}`);
  check("every overlay toggle matches the applet's itemStateChanged", options > 5900,
    `${options} toggles`);
  check("Reset keeps the overlays and restores a point on the circle", resets > 50,
    `${resets} resets`);

  const atM = C.start({ angle: 0 });
  const atN = C.start({ angle: Math.PI });
  check("at P = M or P = N the applet's acos divides by zero; the core makes NaN, not a crash",
    Number.isNaN(C.measures(C.compute(atM)).angleMPN) &&
    Number.isNaN(C.measures(C.compute(atN)).angleMPN) &&
    Number.isNaN(atM.A.x));
  check("a refused or repeated move never changes the picture",
    C.move(core0, { type: "option", name: "bogus", value: true }) === null &&
    C.move(core0, { type: "reset" }).moves === 1 && core0.moves === 0 && !core0.explored);
  check("board units, not screen pixels: the diameter is W/5",
    near(C.measures(C.compute(core0)).MN, 80) &&
    near(C.dist(core0.N, core0.M), 2 * C.RADIUS));
}

done("projective-45");
