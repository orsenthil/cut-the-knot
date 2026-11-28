#!/usr/bin/env node
"use strict";

/*
 * Logic test for perp-in-diameter/perp-in-diameter-core.js.
 *
 *   node porting/check-perp-in-diameter.mjs
 *
 * What is checked:
 *  1. the applet's opening points (500x450 canvas, integer division), its
 *     three draggable vertices and its four switches, plus the added reset;
 *  2. a literal second transcription of PerpIndiameterCanvas.Compute(),
 *     GetIncircle/GetExcircle and GeoSDoub's angleAt/orientation/rotate/
 *     nearestPoint/intersect, compared point by point on thousands of random
 *     triangles and on an exhaustive 4x4 lattice of vertex triples;
 *  3. every claim on the cut-the-knot page, measured with an independent
 *     barycentric construction over every non-degenerate triple on that
 *     lattice and over more random triangles: AN = CL, AN = CL = p-a,
 *     AL = CN = p-c, LN = |a-c|, EF || AC, MN ⟂ AC, EF tangent at M,
 *     L and N the excircle/incircle touch points on AC, and the five equal
 *     tangent pairs AY=AL, AX=AN, CW=CL, CN=CZ, XY=ZW;
 *  4. edges: parallel test, coincident vertices, NaN moves, clamping and
 *     the "done" result that ends an illustration.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("perp-in-diameter/perp-in-diameter-core.js", "PerpInDiameterCore");

const nearPoint = (p, q, tol = 1e-7) => {
  const pNaN = Number.isNaN(p.x) && Number.isNaN(p.y);
  const qNaN = Number.isNaN(q.x) && Number.isNaN(q.y);
  if (pNaN || qNaN) return pNaN && qNaN;
  return Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
};
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dot = (p, q) => p.x * q.x + p.y * q.y;
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

/* ------------------------- a second, literal transcription of the bytecode */

const W = 500, H = 450;

/** GeoSDoub.ComputeAngle(p,q,r): law of cosines, angle at p. */
function appletAngle(p, q, r) {
  const num = C.sqDist(p, q) + C.sqDist(p, r) - C.sqDist(q, r);
  return Math.acos(num / (2 * C.dist(p, q) * C.dist(p, r)));
}
/** GeoSDoub.FindOrientation(a,b,c): cross(b-a,c-a) > 0 ? 1 : -1. */
function appletOrientation(a, b, c) {
  return cross(sub(b, a), sub(c, a)) > 0 ? 1 : -1;
}
/** GeoSDoub.Rotate(pivot,point,angle,orientation). */
function appletRotate(pivot, point, angle, orient) {
  const co = Math.cos(angle), si = Math.sin(angle);
  const v = sub(point, pivot);
  return {
    x: pivot.x + co * v.x - orient * si * v.y,
    y: pivot.y + orient * si * v.x + co * v.y,
  };
}
/** GeoSDoub.Intersect(a,b,c,d), |det| < 1 -> NaN. */
function appletIntersect(a, b, c, d) {
  if (!finite(a) || !finite(b) || !finite(c) || !finite(d)) return { x: NaN, y: NaN };
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}
/** GeoSDoub.NearestPoint(p,a,b), including its 0.1 short circuit. */
function appletNearest(p, a, b) {
  if (!finite(p) || !finite(a) || !finite(b)) return { x: NaN, y: NaN };
  if (C.sqDist(a, p) < 0.1) return { x: p.x, y: p.y };
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}
/** GeoSDoub.FindIncenter(a,b,c). */
function appletIncenter(a, b, c) {
  const orient = appletOrientation(a, b, c);
  return appletIntersect(a, appletRotate(a, b, appletAngle(a, b, c) / 2, orient),
    b, appletRotate(b, c, appletAngle(b, c, a) / 2, orient));
}
/** GeoSDoub.FindExcenter(a,b,c): external bisectors at b and c. */
function appletExcenter(a, b, c) {
  const alpha = appletAngle(b, a, c);
  const beta = appletAngle(c, a, b);
  const orient = appletOrientation(b, a, c);
  return appletIntersect(b, appletRotate(b, c, (Math.PI - alpha) / 2, orient),
    c, appletRotate(c, b, (Math.PI - beta) / 2, -orient));
}
/** PerpIndiameterCanvas.GetIncircle(c,a,b) and GetExcircle(b,c,a). */
function appletCircles(A, B, Cc) {
  const exCenter = appletExcenter(B, Cc, A);
  const exRadius = finite(exCenter) ? dist(exCenter, appletNearest(exCenter, Cc, A)) : NaN;
  const inCenter = appletIncenter(Cc, A, B);
  const inRadius = finite(inCenter) ? dist(inCenter, appletNearest(inCenter, A, B)) : NaN;
  return {
    inc: { center: inCenter, radius: inRadius },
    ex: { center: exCenter, radius: exRadius },
  };
}
/** PerpIndiameterCanvas.Compute(), in the bytecode's exact order. */
function appletCompute(s) {
  const { inc, ex } = appletCircles(s.A, s.B, s.C);
  const N = appletNearest(inc.center, s.A, s.C);
  const M = { x: 2 * inc.center.x - N.x, y: 2 * inc.center.y - N.y };
  const L = appletIntersect(s.B, M, s.A, s.C);
  const P = { x: M.x + 100 * (s.A.x - s.C.x), y: M.y + 100 * (s.A.y - s.C.y) };
  const E = appletIntersect(s.A, s.B, M, P);
  const F = appletIntersect(s.C, s.B, M, P);
  return {
    inc, ex, N, M, L, E, F,
    X: appletNearest(inc.center, s.A, s.B),
    Y: appletNearest(ex.center, s.A, s.B),
    Z: appletNearest(inc.center, s.B, s.C),
    W: appletNearest(ex.center, s.B, s.C),
  };
}
/** CTKMoveableDoub.UpdateLocation / MoveablePoly.UpdateLocation. */
function appletMove(s, m) {
  if (!m) return null;
  if (m.type === "point") {
    if (!C.HANDLES.includes(m.name) || !finite(m.point)) return null;
    return { ...s, [m.name]: { x: m.point.x, y: m.point.y } };
  }
  if (m.type === "shape") {
    if (!Number.isFinite(m.dx) || !Number.isFinite(m.dy)) return null;
    const next = { ...s };
    for (const n of C.HANDLES) {
      next[n] = { x: s[n].x + m.dx, y: s[n].y + m.dy };
    }
    return next;
  }
  if (m.type === "option") {
    return C.OPTIONS.includes(m.key) && typeof m.value === "boolean"
      ? { ...s, [m.key]: m.value } : null;
  }
  if (m.type === "reset") {
    return {
      A: { x: W / 2, y: (7 * H) / 8 }, B: { x: W / 8, y: (7 * H) / 8 },
      C: { x: Math.floor(W / 7), y: Math.floor(H / 2) },
      names: s.names, premises: s.premises, statement: s.statement, hint: s.hint,
    };
  }
  return null;
}

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const randomState = () => C.start({
  A: { x: rnd(8, W - 8), y: rnd(8, H - 8) },
  B: { x: rnd(8, W - 8), y: rnd(8, H - 8) },
  C: { x: rnd(8, W - 8), y: rnd(8, H - 8) },
});

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("opening A is (w/2, 7h/8) on the live page's 500x450 canvas",
    s.A, { x: 250, y: 393.75 });
  equal("opening B is (w/8, 7h/8)", s.B, { x: 62.5, y: 393.75 });
  equal("opening C is (w/7, h/2) with Java integer division",
    s.C, { x: 71, y: 225 });
  equal("ShowNames defaults to on; premises, statement and hint are off",
    [s.names, s.premises, s.statement, s.hint], [true, false, false, false]);
  check("a fresh picture has no result and no moves",
    C.result(s) === null && s.moves === 0 && !s.explored);
  equal("three handles, four switches, a shape drag and a reset are offered",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : m.key ? ":" + m.key : "")),
    ["point:A", "point:B", "point:C", "shape", "option:names", "option:premises",
      "option:statement", "option:hint", "reset"]);
  check("unknown handles, options and moves are refused",
    C.move(s, { type: "point", name: "M", point: s.A }) === null &&
    C.move(s, { type: "option", key: "grids", value: true }) === null &&
    C.move(s, { type: "teleport", x: 1 }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 10 } }) === null);
  const moved = C.move(s, { type: "point", name: "B", point: { x: 100, y: 200 } });
  check("a corner drag keeps the other two corners and marks the picture done",
    moved && nearPoint(moved.B, { x: 100, y: 200 }) && nearPoint(moved.A, s.A) &&
    nearPoint(moved.C, s.C) && C.result(moved) === "done" && moved.moves === 1);
  const shifted = C.move(s, { type: "shape", dx: 20, dy: -30 });
  check("moving the whole triangle shifts all three vertices",
    shifted && C.HANDLES.every((n) => nearPoint(shifted[n],
      { x: s[n].x + 20, y: s[n].y - 30 })) && C.result(shifted) === "done");
  const outside = C.move(s, { type: "point", name: "A", point: { x: -999, y: 9999 } });
  check("a drag past the canvas is clamped so the handle stays reachable",
    outside && outside.A.x > 5 && outside.A.x < 6 &&
    outside.A.y > H - 6 && outside.A.y < H - 5);
  const toggled = C.move(s, { type: "option", key: "hint", value: true });
  const reset = C.move(toggled, { type: "reset" });
  check("reset restores the opening picture but keeps the switches",
    reset && C.HANDLES.every((n) => nearPoint(reset[n], C.start()[n])) &&
    reset.hint === true && reset.names === true && reset.moves === 2);
  check("point-in-triangle accepts the centre of the opening triangle",
    C.insideTriangle({ x: 150, y: 330 }, s) && !C.insideTriangle({ x: 490, y: 20 }, s));
}

/* --------------------- 2. the core against the applet's own geometry, twice */

{
  const g = C.compute(C.start()), a = appletCompute(C.start());
  check("the opening construction matches the literal bytecode transcription",
    ["inc", "ex"].every((k) => nearPoint(g[k].center, a[k].center, 1e-6) &&
      near(g[k].radius, a[k].radius, 1e-6)) &&
    ["N", "M", "L", "E", "F", "X", "Y", "Z", "W"].every((k) => nearPoint(g[k], a[k], 1e-6)));

  const names = ["N", "M", "L", "E", "F", "X", "Y", "Z", "W"];
  let compared = 0, finiteCount = 0, nanCount = 0, worst = 0, firstFailure = null;
  for (let k = 0; k < 12000; k++) {
    const s = randomState();
    const g1 = C.compute(s), g2 = appletCompute(s);
    for (const key of ["inc", "ex"]) {
      if (!nearPoint(g1[key].center, g2[key].center, 1e-6) ||
          !near(g1[key].radius, g2[key].radius, 1e-6)) {
        firstFailure = firstFailure || `sample ${k}: ${key}`;
      }
    }
    for (const key of names) {
      if (!nearPoint(g1[key], g2[key], 1e-6)) firstFailure = firstFailure || `sample ${k}: ${key}`;
    }
    if (finite(g1.L)) {
      finiteCount++;
      if (finite(g2.L)) worst = Math.max(worst, dist(g1.L, g2.L));
    } else nanCount++;
    compared++;
  }
  check(`all ${compared} random constructions match the applet's Compute`,
    !firstFailure && finiteCount > 11000, firstFailure || `${finiteCount} finite, ${nanCount} parallel`);
  check("the matching points agree to well under a pixel", worst < 1e-6,
    `worst gap ${worst}`);

  // An exhaustive sweep over every ordered triple of a 4x4 vertex lattice.
  const coords = [60, 180, 300, 420];
  const lattice = [];
  for (const x1 of coords) for (const y1 of coords)
    for (const x2 of coords) for (const y2 of coords)
      for (const x3 of coords) for (const y3 of coords) {
        const A = { x: x1, y: y1 }, B = { x: x2, y: y2 }, Cc = { x: x3, y: y3 };
        if (!C.sqDist(A, B) || !C.sqDist(B, Cc) || !C.sqDist(Cc, A)) continue;
        if (Math.abs(cross(sub(B, A), sub(Cc, A))) < 1e-9) continue;
        lattice.push(C.start({ A, B, C: Cc }));
      }
  let latticeMatches = 0;
  for (const s of lattice) {
    const g1 = C.compute(s), g2 = appletCompute(s);
    if (["N", "M", "L", "E", "F", "X", "Y", "Z", "W"].every((k) => nearPoint(g1[k], g2[k], 1e-6)) &&
        nearPoint(g1.inc.center, g2.inc.center, 1e-6) &&
        nearPoint(g1.ex.center, g2.ex.center, 1e-6)) latticeMatches++;
  }
  check(`the applet transcription also matches on all ${lattice.length} lattice triangles`,
    lattice.length > 3000 && latticeMatches === lattice.length,
    `${latticeMatches}/${lattice.length}`);

  let moveMatches = 0;
  for (let k = 0; k < 4000; k++) {
    const s = randomState();
    const name = C.HANDLES[k % 3];
    const m = { type: "point", name, point: { x: rnd(6, W - 6), y: rnd(6, H - 6) } };
    const got = C.move(s, m), want = appletMove(s, m);
    if (got && want && C.HANDLES.every((n) => nearPoint(got[n], want[n], 1e-12))) moveMatches++;
  }
  check("point drags match CTKMoveableDoub.UpdateLocation", moveMatches === 4000,
    `${moveMatches}/4000`);
}

/* --------------------------------------- 3. the page's claims, exhaustively */

{
  const coords = [60, 180, 300, 420];
  const tests = [];
  for (const x1 of coords) for (const y1 of coords)
    for (const x2 of coords) for (const y2 of coords)
      for (const x3 of coords) for (const y3 of coords) {
        const s = C.start({ A: { x: x1, y: y1 }, B: { x: x2, y: y2 }, C: { x: x3, y: y3 } });
        if (C.exact(s)) tests.push(s);
      }
  const maxima = {};
  const fields = ["main", "anFormula", "cnFormula", "alFormula", "clFormula",
    "lnFormula", "tangentAY", "tangentAX", "tangentCW", "tangentCN",
    "tangentXY", "tangentSum", "efParallel", "mnPerp", "tangentAtM"];
  for (const f of fields) maxima[f] = 0;
  let checkedCases = 0, bothOrders = 0;
  for (const s of tests) {
    const r = C.residuals(s);
    if (!r) continue;
    for (const f of fields) maxima[f] = Math.max(maxima[f], Math.abs(r[f]) / r.scale);
    if (r.sides.a > r.sides.c) bothOrders++;
    checkedCases++;
  }
  check(`AN = CL holds on all ${checkedCases} non-degenerate lattice triangles`,
    checkedCases > 3000 && maxima.main < 1e-9,
    `max ${maxima.main}`);
  check("AN = p-a and CN = p-c (hence AL = p-c and CL = p-a)",
    fields.slice(1, 5).every((f) => maxima[f] < 1e-9),
    fields.slice(1, 5).map((f) => `${f}:${maxima[f].toExponential(1)}`).join(" "));
  check("LN = |a-c| on both sides of the a=c case",
    bothOrders > 1000 && checkedCases - bothOrders > 1000 && maxima.lnFormula < 1e-9,
    `${bothOrders} with a>c, ${checkedCases - bothOrders} with a<c, max ${maxima.lnFormula}`);
  check("AY=AL, AX=AN, CW=CL, CN=CZ and XY=ZW",
    ["tangentAY", "tangentAX", "tangentCW", "tangentCN", "tangentXY"]
      .every((f) => maxima[f] < 1e-9),
    ["tangentAY", "tangentAX", "tangentCW", "tangentCN", "tangentXY"]
      .map((f) => `${f}:${maxima[f].toExponential(1)}`).join(" "));
  check("CL + CN = AL + AN, as the page combines the five tangent lengths",
    maxima.tangentSum < 1e-9, `max ${maxima.tangentSum}`);
  check("EF || AC and MN ⟂ AC, and EF touches the incircle at M",
    maxima.efParallel < 1e-7 && maxima.mnPerp < 1e-9 && maxima.tangentAtM < 1e-9,
    `parallel ${maxima.efParallel}, perpendicular ${maxima.mnPerp}, tangent ${maxima.tangentAtM}`);

  // The solution's penultimate paragraph calls E and F the touch points of
  // (I) on AB and BC, but E and F were defined as the ends of the tangent at
  // M. They are different points; the applet computes the touch points as X
  // and Z. Using X and Z is what makes the tangent identities true.
  const opening = C.start(), openingGeometry = C.compute(opening);
  check("the page mislabels E,F as the incircle's touch points; they are X,Z",
    C.dist(openingGeometry.E, openingGeometry.X) > 1 &&
    C.dist(openingGeometry.F, openingGeometry.Z) > 1 &&
    near(C.residuals(opening).tangentAX, 0, 1e-8));

  // L is the B-excircle's touch point on AC; N is the incircle's.
  let touchCases = 0, worstTouch = 0;
  for (const s of tests.slice(0, 1500)) {
    const g = C.compute(s), r = C.residuals(s);
    if (!finite(g.ex.center) || !r) continue;
    const footEx = C.foot(g.ex.center, s.A, s.C);
    if (!footEx) continue;
    worstTouch = Math.max(worstTouch,
      C.dist(footEx, r.sides.L) / r.scale,
      Math.abs(C.dist(g.ex.center, footEx) - g.ex.radius) / r.scale);
    touchCases++;
  }
  check(`L is where the excircle touches AC in all ${touchCases} sampled pictures`,
    touchCases > 1000 && worstTouch < 1e-7, `max ${worstTouch}`);

  // More random triangles, including long thin ones the lattice cannot make.
  // Nearly collinear vertices are excluded: the barycentric formulas are
  // algebraically exact there but floating-point division loses precision.
  let randomClaims = 0, randomWorst = 0, skippedThin = 0;
  for (let k = 0; k < 8000; k++) {
    const s = randomState(), r = C.residuals(s);
    if (!r) continue;
    const area2 = Math.abs(cross(sub(s.B, s.A), sub(s.C, s.A)));
    if (area2 < 1e-4 * r.sides.a * r.sides.c) { skippedThin++; continue; }
    const err = Math.max(...fields.map((f) => Math.abs(r[f]) / r.scale));
    randomWorst = Math.max(randomWorst, err);
    if (err < 1e-8) randomClaims++;
  }
  // A few random triangles are so skinny that double precision loses four
  // digits in the barycentric subtraction; the lattice sweep above pins the
  // identities to 1e-9 on well-conditioned pictures.
  check("the page's claims also hold on 8000 random triangles",
    randomClaims > 7000 && randomWorst < 1e-4,
    `${randomClaims} clean to 1e-8, ${skippedThin} nearly collinear, worst ${randomWorst}`);

  // The homothety of the solution: B, M, L are collinear and M is on EF.
  let homo = 0;
  for (const s of tests.slice(0, 500)) {
    const g = C.compute(s), r = C.residuals(s);
    if (!r || !finite(g.M) || !finite(g.L) || !finite(g.E) || !finite(g.F)) continue;
    if (Math.abs(cross(sub(g.M, s.B), sub(g.L, s.B))) / r.scale < 1e-7 &&
        Math.abs(cross(sub(g.M, g.E), sub(g.F, g.E))) / r.scale < 1e-7) homo++;
  }
  check("B, M, L are collinear and M lies on the tangent EF", homo > 400,
    `${homo}/500 pictures`);
}

/* ------------------------------------------------------------ 4. edge cases */

{
  // GeoSDoub.Intersect calls lines parallel when |det| < 1, not when det = 0.
  // This skinny triangle (found by a sweep) puts B almost exactly on M.
  const par = C.start({
    A: { x: 477.3149713873863, y: 38.26638292009011 },
    B: { x: 347.40818156674504, y: 207.60884832730517 },
    C: { x: 199.48395550996065, y: 426.27032365696505 },
  });
  const g = C.compute(par), a = appletCompute(par);
  check("a near-parallel B.M and A.C gives the applet's NaN point",
    Number.isNaN(g.L.x) && Number.isNaN(a.L.x) && nearPoint(g.L, a.L));
  check("the exact construction still measures the claim where the applet returns NaN",
    C.residuals(par) !== null && Number.isFinite(C.residuals(par).main));

  const degenerate = C.start({ A: { x: 100, y: 100 }, B: { x: 200, y: 100 },
    C: { x: 300, y: 100 } });
  check("collinear vertices make the exact construction undefined",
    C.exact(degenerate) === null && C.residuals(degenerate) === null);
  const same = C.start({ A: { x: 100, y: 100 }, B: { x: 100, y: 100 },
    C: { x: 100, y: 100 } });
  let noThrow = false;
  try {
    const s = C.compute(same);
    noThrow = !!s && C.POINTS.every((k) => !!s.points[k]);
  } catch (e) {
    noThrow = false;
  }
  check("coincident vertices do not throw in compute", noThrow);
  check("an exact intersection reports null for parallel lines",
    C.intersectExact({ x: 0, y: 0 }, { x: 10, y: 0 },
      { x: 0, y: 5 }, { x: 10, y: 5 }) === null);
  check("clampPoint rejects a non-finite point", C.clampPoint({ x: NaN, y: 1 }) === null);
  check("a refused move changes nothing",
    C.move(C.start(), { type: "option", key: "hint", value: "yes" }) === null &&
    C.move(C.start(), { type: "shape", dx: NaN, dy: 0 }) === null);
  check("the position stays plain data with no functions or DOM",
    JSON.stringify(C.start()).includes("A") &&
    !/(function|document|window)/.test(JSON.stringify(C.start())));
}

done("perp-in-diameter");
