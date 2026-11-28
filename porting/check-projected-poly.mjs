#!/usr/bin/env node
"use strict";

/*
 * Logic test for projected-poly/projected-poly-core.js.
 *
 *   node porting/check-projected-poly.mjs
 *
 * Four groups of checks:
 *  1. the applet's opening position, its two controls' ranges and its moves,
 *     including the N change that calls Reset in the original;
 *  2. a second transcription of FindFoot, GeoSDoub.Rotate/GetParallelTo/
 *     Intersect and Reset, compared with the core over every integer angle
 *     (10..170), every N (2..20) and thousands of point configurations;
 *  3. every claim on the cut-the-knot page: the shape-and-size invariant, the
 *     side-length formula, the N=2 circle of radius R/2 at 90 degrees, and the
 *     two angle sums the page says are always 180 (they are not);
 *  4. ends of a play, refusals, and the |det| < 1 parallel cut-off.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("projected-poly/projected-poly-core.js", "ProjectedPolyCore");
const D = Math.PI / 180;
const near = (a, b, tol = 1e-7) =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearPt = (p, q, tol) => near(p.x, q.x, tol) && near(p.y, q.y, tol);
const finitePt = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
const onCircle = (p, c) => near(Math.hypot(p.x - c.x, p.y - c.y), c.r, 1e-8);
const P = (c, theta) => ({ x: c.x + c.r * Math.cos(theta), y: c.y + c.r * Math.sin(theta) });
const phi = (p, c) => Math.atan2(p.y - c.y, p.x - c.x);
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/* ------------------------------------------- a second, bytecode-close transcription */

/*
 * GeoSDoub.Rotate(a, o, t, 1): x' = ox + cos(t)*dx - sin(t)*dy,
 *                               y' = oy + sin(t)*dx + cos(t)*dy.
 */
function rotate2(a, o, t) {
  const ct = Math.cos(t), st = Math.sin(t);
  return {
    x: o.x + ct * (a.x - o.x) - st * (a.y - o.y),
    y: o.y + st * (a.x - o.x) + ct * (a.y - o.y),
  };
}

/** GeoSDoub.GetParallelTo(a, b, c) = a + 100*(b-c). */
function parallel2(a, b, c) {
  return { x: a.x + 100 * (b.x - c.x), y: a.y + 100 * (b.y - c.y) };
}

/** GeoSDoub.Intersect(a,b,c,d): Cramer's rule, NaN when |det| < 1. */
function intersect2(a, b, c, e) {
  const u = a.y - b.y, v = b.x - a.x, w = a.x * b.y - a.y * b.x;
  const u2 = c.y - e.y, v2 = e.x - c.x, w2 = c.x * e.y - c.y * e.x;
  const det = u * v2 - u2 * v;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (v * w2 - v2 * w) / det, y: (w * u2 - w2 * u) / det };
}

/** ProjectedPolyCanvas.FindFoot(g, P, O, A_i, Angle), line for line. */
function findFoot2(p, o, a, angle) {
  const turned = rotate2(a, o, angle * D);
  const far = parallel2(p, o, turned);
  return intersect2(a, o, p, far);
}

/** ProjectedPolyCanvas.Reset's theta_i and initial P, from its four locals. */
function reset2(width, height, count, us) {
  const cx = width / 2, cy = height / 2, r = Math.min(width, height) / 5;
  const step = (2 * Math.PI) / count;
  const a = us.map((u, i) => {
    const theta = step * i + u * (2 * (step / 5)) - step / 5;
    return { x: cx + r * Math.cos(theta), y: cy + r * Math.sin(theta) };
  });
  const p = { x: cx + r * Math.cos(2.5132741228718345), y: cy - r * Math.sin(2.5132741228718345) };
  return { a, p, c: { x: cx, y: cy, r } };
}

/* --------------------------------------------------------------- 1. the rules */

{
  const s = C.start({ random: () => 0.5 });
  equal("the APPLET is 500 by 500", [s.width, s.height], [500, 500]);
  check("the opening angle is the scrollbar's 90", s.angle === 90);
  check("the opening N is the spinner's 3", s.n === 3 && s.a.length === 3);
  check("the opening checkbox is off", s.showAngles === false);
  check("the opening circle is centred with radius 100", nearPt(C.circle(s), { x: 250, y: 250, r: 100 }));
  check("a fresh illustration has not been explored", C.result(s) === null && s.moves === 0);
  check("every opening point is on the circle", [s.p, ...s.a].every((p) => onCircle(p, C.circle(s))));

  const us = [0.1, 0.9, 0.5];
  const deterministic = C.start({ n: 3, random: (() => { let i = 0; return () => us[i++ % 3]; })() });
  const expected = reset2(500, 500, 3, us);
  check("Reset's jittered A_i match the applet", deterministic.a.every((p, i) => nearPt(p, expected.a[i])));
  check("Reset's P matches the applet's mirrored 0.8*pi", nearPt(deterministic.p, expected.p));
  check("A_i stay in their jitter window", deterministic.a.every((p, i) => {
    const step = (2 * Math.PI) / 3;
    const th = phi(p, expected.c);
    const diff = Math.atan2(Math.sin(th - step * i), Math.cos(th - step * i));
    return Math.abs(diff) <= step / 5 + 1e-9;
  }));

  equal("the angle scrollbar clamps at 10 and 170",
    [C.clampOption("angle", 9), C.clampOption("angle", 171), C.clampOption("angle", 90.9)], [10, 170, 90]);
  equal("the N spinner clamps at 2 and 20",
    [C.clampOption("n", 1), C.clampOption("n", 21), C.clampOption("n", 3.9)], [2, 20, 3]);
  check("unknown options are refused", C.clampOption("showAngles", 1) === null && C.clampOption("angle", NaN) === null);

  const angleMove = C.move(s, { type: "option", name: "angle", value: 140 });
  check("moving the angle keeps both A_i and P", angleMove.angle === 140 &&
    s.a.every((p, i) => nearPt(p, angleMove.a[i])) && nearPt(s.p, angleMove.p));
  const flagMove = C.move(s, { type: "option", name: "showAngles", value: true });
  check("Show angles only changes the drawing flag", flagMove.showAngles === true &&
    flagMove.angle === s.angle && flagMove.a.every((p, i) => nearPt(p, s.a[i])));
  const nMove = C.move(s, { type: "option", name: "n", value: 20, random: () => 0.25 });
  check("changing N calls Reset and makes N points", nMove.n === 20 && nMove.a.length === 20 &&
    nearPt(nMove.p, expected.p));
  const reset = C.move(s, { type: "reset", random: () => 0.9 });
  check("Reset keeps the controls but replaces the points", reset.angle === 90 && reset.n === 3 &&
    (!nearPt(reset.p, s.p) || !reset.a.every((p, i) => nearPt(p, s.a[i]))));
  check("a moved point is snapped onto the circle", (() => {
    const m = C.move(s, { type: "handle", name: "p", point: { x: 999, y: 250 } });
    return m && onCircle(m.p, C.circle(s)) && near(m.p.y, 250);
  })());
  check("a handle move keeps every other point", (() => {
    const m = C.move(s, { type: "handle", name: "a1", point: { x: 250, y: 50 } });
    return m && nearPt(m.a[0], s.a[0]) && nearPt(m.a[2], s.a[2]) && nearPt(m.a[1], { x: 250, y: 150 });
  })());
  check("illegal moves are refused", C.move(s, { type: "handle", name: "p", point: { x: NaN, y: 0 } }) === null &&
    C.move(s, { type: "handle", name: "a99", point: { x: 1, y: 2 } }) === null &&
    C.move(s, { type: "unknown" }) === null && C.move(null, { type: "reset" }) === null);
  check("exploring the illustration ends the play as done",
    C.result(reset) === "done" && reset.moves === 1 && reset.explored === true);
  check("every offered move names a real control or handle", (() => {
    const ms = C.legalMoves(s);
    return ms.length === 3 + 1 + s.n + 1 && ms.filter((m) => m.type === "handle").length === s.n + 1;
  })());
}

/* ---------------------------------- 2. the second transcription, everywhere */

{
  let compared = 0;
  let worst = 0;
  // Every integer inclination and every N, over several point layouts.
  for (let n = C.N.min; n <= C.N.max; n++) {
    for (let trial = 0; trial < 4; trial++) {
      const r = rng(n * 101 + trial);
      const s = C.start({ n, random: r });
      for (let angle = C.ANGLE.min; angle <= C.ANGLE.max; angle++) {
        const g = C.compute({ ...s, angle });
        const feet2 = s.a.map((a) => findFoot2(s.p, C.circle(s), a, angle));
        if (g.feet.length !== n || feet2.length !== n) { worst = Infinity; break; }
        for (let i = 0; i < n; i++) {
          const err = Math.max(Math.abs(g.feet[i].x - feet2[i].x), Math.abs(g.feet[i].y - feet2[i].y));
          if (Number.isNaN(err) || err > worst) worst = Number.isNaN(err) ? Infinity : err;
          compared++;
        }
      }
    }
  }
  check(`FindFoot matches a second transcription at every angle and N (${compared} feet)`, worst < 1e-8,
    `worst error ${worst}`);

  // Thousands of arbitrary positions: A_i at random angles, P at random angles.
  const r = rng(9182);
  let randomCompared = 0;
  for (let k = 0; k < 1200; k++) {
    const n = 2 + Math.floor(r() * 19);
    const angle = C.ANGLE.min + Math.floor(r() * (C.ANGLE.max - C.ANGLE.min + 1));
    const c = { x: 250, y: 250, r: 100 };
    const a = Array.from({ length: n }, () => P(c, r() * 2 * Math.PI));
    const p = P(c, r() * 2 * Math.PI);
    const got = C.foot(p, c, a[0], angle);
    const want = findFoot2(p, c, a[0], angle);
    if (!nearPt(got, want, 1e-9)) break;
    randomCompared++;
  }
  check(`the constructions agree on ${randomCompared} random positions`, randomCompared === 1200);

  // Reset's random jitter, compared for all N and many random draws.
  let resetOK = true;
  for (let n = C.N.min; n <= C.N.max; n++) {
    for (let k = 0; k < 40; k++) {
      const ur = rng(k * 97 + n * 13 + 7);
      const us = Array.from({ length: n }, () => ur());
      let i = 0;
      const s = C.start({ n, random: () => us[i++] });
      const w = reset2(500, 500, n, us);
      if (!s.a.every((p, j) => nearPt(p, w.a[j], 1e-9)) || !nearPt(s.p, w.p, 1e-9)) resetOK = false;
    }
  }
  check("Reset agrees with the applet across all N and 760 random jitters", resetOK);

  // GeoSDoub.Intersect's odd |det| < 1 cut-off, in both directions.
  const parallel = C.intersect({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 0.5 }, { x: 100, y: 0.5 });
  const almost = C.intersect({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 0.02 }, { x: 100, y: 0.05 });
  check("near-parallel lines give NaN, steeper ones do not",
    Number.isNaN(parallel.x) && Number.isNaN(parallel.y) && finitePt(almost) &&
    nearPt(almost, intersect2({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 0.02 }, { x: 100, y: 0.05 }), 1e-9));
  check("the second transcription has the same cut-off",
    Number.isNaN(intersect2({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 0.5 }, { x: 100, y: 0.5 }).x));
}

/* ------------------------------------------------- 3. every claim on the page */

{
  const c = { x: 250, y: 250, r: 100 };
  const rr = rng(4477);
  let invariantOK = true, formulaOK = true, triangleOK = true;
  for (let n = 2; n <= 20; n++) {
    const a = Array.from({ length: n }, (_, i) => P(c, (2 * Math.PI * i) / n + (rr() - 0.5) * 0.7));
    for (const angle of [10, 37, 90, 121, 170]) {
      let first = null;
      for (let k = 0; k < 24; k++) {
        const p = P(c, (2 * Math.PI * k) / 24);
        const g = C.compute({ n, angle, width: 500, height: 500, a, p, showAngles: false });
        const points = g.feet.map((m) => [m.x, m.y]);
        const shape = points.map((m, i) => {
          const prev = points[(i - 1 + n) % n], next = points[(i + 1) % n];
          return C.angleAt(g.feet[i], { x: prev[0], y: prev[1] }, { x: next[0], y: next[1] });
        });
        const signature = { lens: g.segmentLengths, shape };
        if (!first) first = signature;
        else if (signature.lens.length !== first.lens.length ||
          !signature.lens.every((v, i) => near(v, first.lens[i], 1e-5)) ||
          !signature.shape.every((v, i) => near(v, first.shape[i], 1e-4))) invariantOK = false;
        // M_i = O + (R/sin(angle)) * (cos,sin)(phi_i) * sin(phi_i + angle - p_angle)
        for (let i = 0; i < n; i++) {
          const th = phi(a[i], c);
          const s = (c.r / Math.sin(angle * D)) * Math.sin(th + angle * D - phi(p, c));
          const want = { x: c.x + s * Math.cos(th), y: c.y + s * Math.sin(th) };
          if (!nearPt(g.feet[i], want, 1e-5)) formulaOK = false;
        }
      }
      if (n === 3) {
        // The triangle's shape comes from the A_i alone; its size is 1/sin(angle).
        const sides = (ang) => {
          const p = P(c, 0.7);
          return C.compute({ n: 3, angle: ang, width: 500, height: 500, a, p }).sideLengths;
        };
        const base = sides(90), scaled = sides(angle);
        if (!base.every((v, i) => near(scaled[i], v / Math.sin(angle * D), 1e-5))) triangleOK = false;
      }
    }
  }
  check("side lengths and angles stay fixed as P moves, for every N and angle", invariantOK);
  check("the closed form for each projected foot holds everywhere", formulaOK);
  check("an N=3 triangle keeps its shape and scales by 1/sin(angle)", triangleOK);

  // The page says the polygon itself does not depend on P. Its coordinates do:
  // what stays fixed is the congruence class, not the place on the board.
  const fixedA = [P(c, 0.3), P(c, 1.7), P(c, 4.1)];
  const at = (t) => C.compute({ n: 3, angle: 90, width: 500, height: 500, a: fixedA, p: P(c, t) }).feet;
  const f0 = at(0), f1 = at(0.8);
  check("the literal claim is corrected: the feet move as P moves",
    f0.some((m, i) => d(m, f1[i]) > 1));
  check("but the sides keep their lengths (the true claim)",
    [0, 1, 2].every((i) => near(d(f0[i], f0[(i + 1) % 3]), d(f1[i], f1[(i + 1) % 3]), 1e-6)));

  // N = 2: the page's 90-degree circle has radius R/2 and centre midway on OP.
  let rightAngleOK = true, circleOK = true, radiusOK = true;
  for (let k = 0; k < 300; k++) {
    const a = [P(c, rr() * 2 * Math.PI), P(c, rr() * 2 * Math.PI)];
    const p = P(c, rr() * 2 * Math.PI);
    const g = C.compute({ n: 2, angle: 90, width: 500, height: 500, a, p });
    if (!g.anglesAtFeet.every((t) => near(t, 90, 1e-6))) rightAngleOK = false;
    if (!g.aux || !near(g.aux.r, 50, 1e-6) ||
      !nearPt(g.aux, { x: (p.x + c.x) / 2, y: (p.y + c.y) / 2 }, 1e-6)) circleOK = false;
    if (!finitePt(g.feet[1]) || !near(d(g.aux, g.feet[1]), g.aux.r, 1e-6)) circleOK = false;
    if (!near(g.circumradius, 50, 1e-12)) radiusOK = false;
  }
  check("at 90 degrees both angles PM_iO are right angles", rightAngleOK);
  check("the N=2 circle is centred halfway along OP with radius R/2", circleOK);
  check("the circumradius formula gives R/2 at 90 degrees", radiusOK);

  // The page says PM1O + PM2O = 180 for every inclination. It is false.
  let eachAngleOK = true, sums = new Set(), sum180 = 0, not180 = 0;
  for (const angle of [30, 60, 90, 120, 150]) {
    for (let k = 0; k < 200; k++) {
      const a = [P(c, rr() * 2 * Math.PI), P(c, rr() * 2 * Math.PI)];
      const p = P(c, (2 * Math.PI * k) / 200);
      const g = C.compute({ n: 2, angle, width: 500, height: 500, a, p });
      const want = [angle, 180 - angle];
      if (!g.anglesAtFeet.every((t) => want.some((w) => near(t, w, 1e-5)))) eachAngleOK = false;
      const sum = g.anglesAtFeet[0] + g.anglesAtFeet[1];
      sums.add(Math.round(sum));
      if (near(sum, 180, 1e-4)) sum180++; else not180++;
      if (angle === 90 && !near(sum, 180, 1e-4)) eachAngleOK = false;
    }
  }
  check("each angle PM_iO is the inclination or its supplement", eachAngleOK);
  check("the page's PM1O+PM2O=180 claim is corrected: all three sums occur",
    not180 > 0 && sum180 > 0 && sums.has(60) && sums.has(180) && sums.has(300),
    `observed sums ${[...sums].sort((a, b) => a - b).join(",")}`);

  // Circle radius R/(2 sin(angle)) and concyclicity survive every P.
  let circumOK = true;
  for (const angle of [10, 30, 90, 130, 170]) {
    for (let k = 0; k < 100; k++) {
      const a = [P(c, rr() * 2 * Math.PI), P(c, rr() * 2 * Math.PI)];
      const p = P(c, (2 * Math.PI * k) / 100);
      const g = C.compute({ n: 2, angle, width: 500, height: 500, a, p });
      if (!g.aux || !near(g.aux.r, c.r / (2 * Math.sin(angle * D)), 1e-5) ||
        !near(d(g.aux, g.feet[1]), g.aux.r, 1e-5)) circumOK = false;
    }
  }
  check("P, M1, O and M2 are always concyclic with radius R/(2 sin(angle))", circumOK);

  // The page's second 180-degree claim is also only sometimes true.
  let pairOK = true, equalCases = 0, supplementCases = 0;
  for (let k = 0; k < 600; k++) {
    const angle = 10 + rr() * 160;
    const a = [P(c, rr() * 2 * Math.PI), P(c, rr() * 2 * Math.PI)];
    const p = P(c, rr() * 2 * Math.PI);
    const g = C.compute({ n: 2, angle, width: 500, height: 500, a, p });
    const atP = C.angleAt(p, g.feet[0], g.feet[1]);
    const atO = C.angleAt(c, g.feet[0], g.feet[1]);
    if (near(atP, atO, 1e-5)) equalCases++;
    else if (near(atP + atO, 180, 1e-5)) supplementCases++;
    else pairOK = false;
  }
  check("M1PM2 and M1OM2 are always equal or supplementary", pairOK);
  check("the page's M1PM2+M1OM2=180 claim is corrected: both cases occur",
    equalCases > 0 && supplementCases > 0,
    `${equalCases} equal, ${supplementCases} supplementary`);

  // The chord length M1M2, independent of P and equal to R|sin(dphi)|/sin(angle).
  let chordOK = true;
  for (const angle of [10, 45, 90, 145, 170]) {
    for (let k = 0; k < 80; k++) {
      const ph1 = rr() * 2 * Math.PI, ph2 = rr() * 2 * Math.PI;
      const a = [P(c, ph1), P(c, ph2)];
      const p = P(c, rr() * 2 * Math.PI);
      const g = C.compute({ n: 2, angle, width: 500, height: 500, a, p });
      const want = (c.r * Math.abs(Math.sin(ph2 - ph1))) / Math.sin(angle * D);
      if (!near(d(g.feet[0], g.feet[1]), want, 1e-5)) chordOK = false;
    }
  }
  check("M1M2 = R|sin(phi2-phi1)|/sin(angle) for all P, A_i and angles", chordOK);

  // Projecting a handle onto the circle, including the degenerate centre case.
  check("snapping to the circle is idempotent", [0, 1.3, 3.9].every((t) => {
    const q = C.projectToCircle(P(c, t), c);
    return onCircle(q, c) && nearPt(C.projectToCircle(q, c), q);
  }));
  check("a handle dropped on the centre goes to the circle's right edge",
    nearPt(C.projectToCircle({ x: 250, y: 250 }, c), { x: 350, y: 250 }));
  check("a non-finite handle is refused", C.projectToCircle({ x: NaN, y: 1 }, c) === null);
}

done("projected-poly");
