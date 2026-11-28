#!/usr/bin/env node
"use strict";

/*
 * Logic test for parallels-through-point/parallels-through-point-core.js.
 *
 *   node porting/check-parallels-through-point.mjs
 *
 * Three kinds of checks:
 *  1. the applet's opening circle points, its -30,-10 offset for R, its four
 *     draggable handles and its three panel checkboxes, and the "done" result;
 *  2. every claim on the cut-the-knot page: the six area formulas, the main
 *     identity, the three squared identities, the three parallelogram
 *     identities and the lambda ratios. These are checked on an interior
 *     barycentric lattice (91 points), on thousands of random triangles and
 *     on deliberately outside and near-degenerate positions;
 *  3. a second, literal transcription of the applet's init(), Compute(),
 *     FindIntersection(), GeoSDoub.GetParallelTo(), GeoSDoub.Intersect() and
 *     GeoSDoub.Dist() compared with the core over the whole random sample.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parallels-through-point/parallels-through-point-core.js", "ParallelsThroughPointCore");

/* ------------------------------- a second transcription of the applet's code */

const W = 600, H = 500;
const ptOnCircle = (center, radius, angle) => ({
  x: center.x + radius * Math.cos(angle),
  y: center.y + radius * Math.sin(angle),
});

/** ParallelsThroughPointCanvas.init() in its original order. */
function appletStart() {
  const center = { x: W / 2, y: (H * 11) / 20 };
  const radius = Math.min(W, H) / 2;
  const A = ptOnCircle(center, radius, 0.39269908169872414);
  const B = ptOnCircle(center, radius, 2.5132741228718345);
  const Cpt = ptOnCircle(center, radius, 3.8397243543875246);
  const mid = { x: (A.x + B.x + Cpt.x) / 3, y: (A.y + B.y + Cpt.y) / 3 };
  return { A, B, C: Cpt, R: { x: mid.x - 30, y: mid.y - 10 } };
}

/** GeoSDoub.GetParallelTo(p, q, r): p + 100*(q-r), as in the class file. */
const appletParallel = (p, q, r) => ({
  x: p.x + 100 * (q.x - r.x),
  y: p.y + 100 * (q.y - r.y),
});

/** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint). */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** Canvas.FindIntersection(p,u,v,w,z). */
const appletFind = (p, u, v, w, z) => appletIntersect(p, appletParallel(p, u, v), w, z);

/** GeoSDoub.Dist(DoubPoint, DoubLine): distance to the infinite line. */
function appletDistLine(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dx * dx + dy * dy < 0.1) return 0;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
}

/** Canvas.Compute(): the six points and the one-pixel early return. */
function appletCompute(s) {
  const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  if (d(s.R, s.A) < 1 || d(s.R, s.B) < 1 || d(s.R, s.C) < 1 ||
      appletDistLine(s.R, s.A, s.B) < 1 ||
      appletDistLine(s.R, s.B, s.C) < 1 ||
      appletDistLine(s.R, s.C, s.A) < 1) return { valid: false, points: {} };
  return {
    valid: true,
    points: {
      J: appletFind(s.R, s.B, s.C, s.A, s.C),
      Q: appletFind(s.R, s.B, s.C, s.A, s.B),
      K: appletFind(s.R, s.A, s.B, s.B, s.C),
      M: appletFind(s.R, s.A, s.B, s.A, s.C),
      N: appletFind(s.R, s.C, s.A, s.B, s.C),
      P: appletFind(s.R, s.C, s.A, s.B, s.A),
    },
  };
}

/** Polygon area from the applet's FillT/FillQuad point lists (shoelace). */
function shoelace(points) {
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i], q = points[(i + 1) % points.length];
    sum += p.x * q.y - p.y * q.x;
  }
  return Math.abs(sum) / 2;
}

const near = (a, b, tol = 1e-7) =>
  Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearPoint = (p, q, tol = 1e-7) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (near(p.x, q.x, tol) && near(p.y, q.y, tol));
const samePoints = (a, b, tol = 1e-7) =>
  ["J", "Q", "K", "M", "N", "P"].every((n) => nearPoint(a[n], b[n], tol));

/* ----------------------------------------------------------------- the sample */

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const states = [];
const opening = C.start();
states.push(opening);
for (let i = 0; i < 2400; i++) {
  const A = { x: rnd(30, 570), y: rnd(30, 470) };
  const B = { x: rnd(30, 570), y: rnd(30, 470) };
  const Cc = { x: rnd(30, 570), y: rnd(30, 470) };
  if (Math.abs(C.signedArea(A, B, Cc)) < 800) continue;
  // Half the pictures put R inside, a quarter outside, a quarter near a side.
  const r = next(), s = next(), t = next();
  const sum = r + s + t || 1;
  let w = [r / sum, s / sum, t / sum];
  if (i % 4 === 1) w = [rnd(-0.4, 0.2), rnd(-0.4, 0.2), 1];
  if (i % 4 === 2) w = [0.002, 0.5, 0.998];
  const R = {
    x: w[0] * A.x + w[1] * B.x + w[2] * Cc.x,
    y: w[0] * A.y + w[1] * B.y + w[2] * Cc.y,
  };
  states.push(C.start({ A, B, C: Cc, R, names: i % 2 === 0, view: i % 3 ? "triangles" : "parallelograms" }));
}
const interior = states.filter((s) => {
  const b = C.barycentric(s);
  return C.compute(s).valid && b && Math.min(b.alpha, b.beta, b.gamma) > 0.02;
});

/* ------------------------------------------------------------ 1. the opening */

{
  const app = appletStart();
  const core = C.start();
  check("opening circle is centred at (300, 275) with radius 250",
    C.CENTER.x === 300 && C.CENTER.y === 275 && C.RADIUS === 250);
  check("the applet's three angles are pi/8, 4pi/5 and 11pi/9",
    near(C.ANGLES.A, Math.PI / 8, 1e-14) && near(C.ANGLES.B, 4 * Math.PI / 5, 1e-14) &&
    near(C.ANGLES.C, 11 * Math.PI / 9, 1e-14));
  check("A, B and C match the applet's FromCircle positions",
    ["A", "B", "C"].every((n) => nearPoint(core[n], app[n], 1e-13)));
  check("R starts 30 left and 10 above the centroid",
    nearPoint(core.R, { x: (app.A.x + app.B.x + app.C.x) / 3 - 30,
      y: (app.A.y + app.B.y + app.C.y) / 3 - 10 }, 1e-13));
  check("R really is inside the opening triangle",
    (() => { const b = C.barycentric(core); return b.alpha > 0 && b.beta > 0 && b.gamma > 0; })());
  check("names are off and parallelograms selected, as on the archived page",
    core.names === false && core.view === "parallelograms");
  check("a fresh picture is not marked explored", C.result(core) === null && core.moves === 0 && !core.explored);
  equal("four handles, two fill views and a reset are available",
    C.legalMoves(core).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:A", "point:B", "point:C", "point:R", "names", "view", "reset"]);
  check("the applet fills JMR, PQR and KNR always, and the other three in Triangles view",
    C.TRIANGLE_NAMES.join(",") === "JMR,PQR,KNR,JNR,KQR,MPR" &&
    C.PARALLELOGRAM_NAMES.join(",") === "BKRQ,AMRP,CJRN");
}

/* ------------------------------------------------------- 2. applying moves */

{
  const moved = C.move(opening, { type: "point", name: "R", point: { x: 240, y: 260 } });
  check("dragging R changes only R and marks the picture explored",
    moved && moved.R.x === 240 && moved.R.y === 260 &&
    ["A", "B", "C"].every((n) => nearPoint(moved[n], opening[n])) &&
    C.result(moved) === "done" && moved.moves === 1);
  check("drags are clamped to the board, but a non-finite point is refused",
    (() => { const p = C.move(opening, { type: "point", name: "A", point: { x: 1e6, y: -1e6 } });
      return p && p.A.x === W - C.EDGE && p.A.y === C.EDGE &&
        C.move(opening, { type: "point", name: "A", point: { x: NaN, y: 3 } }) === null; })());
  check("unknown handles, unknown views and unknown moves are refused",
    C.move(opening, { type: "point", name: "X", point: opening.A }) === null &&
    C.move(opening, { type: "view", value: "both" }) === null &&
    C.move(opening, { type: "jump" }) === null);
  const named = C.move(opening, { type: "names", value: true });
  const flipped = C.move(named, { type: "view", value: "triangles" });
  check("the two panel views switch and names toggle without moving the points",
    named.names === true && flipped.view === "triangles" &&
    C.HANDLES.every((n) => nearPoint(flipped[n], opening[n])) &&
    C.compute(flipped).valid && C.areas(flipped).ABC === C.areas(opening).ABC &&
    C.result(flipped) === "done");
  const reset = C.move(flipped, { type: "reset" });
  check("Reset restores the opening points but keeps the checkboxes",
    reset && ["A", "B", "C", "R"].every((n) => nearPoint(reset[n], C.start()[n])) &&
    reset.names === true && reset.view === "triangles" && reset.moves === 3);
  check("the degenerate guard is reported, not crashed on",
    (() => { const onVertex = C.start({ R: C.start().A });
      return !C.compute(onVertex).valid && C.describe(onVertex).includes("away from the corners"); })());
  check("an outside R is described as outside",
    (() => { const s = C.start({ R: { x: 20, y: 20 } });
      return C.compute(s).valid && C.describe(s).includes("outside"); })());
}

/* --------------------------- 3. the second transcription over the sample */

{
  let compared = 0, guardMismatch = 0, pointMismatch = 0;
  for (const s of states) {
    const app = appletCompute(s);
    const core = C.compute(s);
    if (app.valid !== core.valid) guardMismatch++;
    else if (app.valid && !samePoints(app.points, core.points, 1e-8)) pointMismatch++;
    compared++;
  }
  check(`the applet's guard matches the core on ${compared} positions`, guardMismatch === 0,
    `${guardMismatch} mismatches`);
  check(`the applet's six intersections match the core on ${compared} positions`,
    pointMismatch === 0, `${pointMismatch} mismatches`);
  check("GeoSDoub.Intersect's |det| < 1 cut-off is reproduced",
    (() => { const nan = C.intersect({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0.5, y: 0 }, { x: 0.5, y: 1 });
      const a = appletIntersect({ x: 0, y: 0 }, { x: 0, y: 1 }, { x: 0.5, y: 0 }, { x: 0.5, y: 1 });
      return Number.isNaN(nan.x) && Number.isNaN(nan.y) && Number.isNaN(a.x); })());
  check("the exact intersection agrees with Intersect where it is defined",
    states.filter((s) => C.compute(s).valid).every((s) => {
      const g = C.compute(s), e = C.intersectExact(s.R, C.parallelThrough(s.R, s.B, s.C), s.A, s.C);
      return e && nearPoint(e, g.points.J, 1e-9);
    }));
  check("the fill-view checkboxes do not change the geometry",
    states.slice(0, 60).filter((s) => C.compute(s).valid).every((s) => samePoints(
      C.compute(C.move(s, { type: "names", value: !s.names })).points,
      C.compute(C.move(s, { type: "view", value: "triangles" })).points, 1e-12)));
}

/* --------------------------------------- 4. the page's claims, exhaustively */

{
  // A barycentric lattice with denominator 15 has 91 strictly interior points.
  const A = { x: 120, y: 390 }, B = { x: 470, y: 360 }, Cc = { x: 260, y: 80 };
  const lattice = [];
  for (let i = 1; i < 15; i++) {
    for (let j = 1; i + j < 15; j++) {
      const k = 15 - i - j;
      const R = { x: (i * A.x + j * B.x + k * Cc.x) / 15,
        y: (i * A.y + j * B.y + k * Cc.y) / 15 };
      lattice.push(C.start({ A, B, C: Cc, R }));
    }
  }
  check("the interior lattice has 91 valid points", lattice.length === 91 &&
    lattice.every((s) => C.compute(s).valid));
  const tested = [...lattice, ...interior];

  const worst = (fn) => tested.reduce((m, s) => Math.max(m, fn(C.claims(s))), 0);
  const f = {
    JMR: (c) => c.formula.JMR, PQR: (c) => c.formula.PQR, KNR: (c) => c.formula.KNR,
    JNR: (c) => c.formula.JNR, KQR: (c) => c.formula.KQR, MPR: (c) => c.formula.MPR,
  };
  for (const name of Object.keys(f)) {
    check(`the page's ${name} area formula holds on every sample`, worst(f[name]) < 1e-8,
      `worst relative error ${worst(f[name]).toExponential(2)}`);
  }
  check("the main identity (JMR)(PQR)(KNR) = (JNR)(KQR)(MPR) holds",
    worst((c) => c.main) < 1e-8, `worst ${worst((c) => c.main).toExponential(2)}`);
  for (const name of ["MPR", "JNR", "KQR"]) {
    check(`the squared identity for ${name} holds`, worst((c) => c.sq[name]) < 1e-8,
      `worst ${worst((c) => c.sq[name]).toExponential(2)}`);
  }
  for (const name of ["CJRN", "AMRP", "BKRQ"]) {
    check(`the parallelogram identity for ${name} holds`, worst((c) => c.para[name]) < 1e-8,
      `worst ${worst((c) => c.para[name]).toExponential(2)}`);
  }
  check("the parallelogram product identity with factor 8 holds",
    worst((c) => c.parallelogram) < 1e-8,
    `worst ${worst((c) => c.parallelogram).toExponential(2)}`);
  for (const name of ["CJRN", "AMRP", "BKRQ"]) {
    check(`the ${name} area formula holds`, worst((c) => c.formula[name]) < 1e-8);
  }
  check("all six small triangles have positive area for an interior R",
    tested.every((s) => { const a = C.areas(s);
      return C.TRIANGLE_NAMES.every((n) => a[n] > 0); }));
  check("the page's lambda = MR/KM and KR/KM = 1-lambda are literally true",
    tested.every((s) => {
      const g = C.compute(s), lam = C.lambda(s);
      const km = C.dist(g.points.M, g.points.K);
      const mr = C.dist(g.points.M, s.R), kr = C.dist(g.points.K, s.R);
      return lam > 0 && lam < 1 && near(mr / km, lam, 1e-7) && near(kr / km, 1 - lam, 1e-7);
    }));
  for (const [name, fn] of [
    ["JMR/CMK = lambda^2", (c) => c.lambdaRatio],
    ["KNR/CMK = (1-lambda)^2", (c) => c.lambdaRatio2],
    ["CJRN/CMK = 2*lambda*(1-lambda)", (c) => c.lambdaRatio3],
  ]) {
    check(`${name} holds on every sample`, worst(fn) < 1e-7,
      `worst ${worst(fn).toExponential(2)}`);
  }
  check("the optional factor-8 form needs positive areas (true inside, not asserted outside)",
    (() => { const outside = C.start({ A, B, C: Cc, R: { x: 20, y: 20 } });
      const c = C.claims(outside);
      return !!c && c.main < 1e-8 && c.parallelogram < 1e-8 &&
        Math.min(c.barycentric.alpha, c.barycentric.beta, c.barycentric.gamma) < 0; })());
  check("shoelace areas of the drawn polygons agree with the core's areas",
    tested.slice(0, 300).every((s) => {
      const g = C.compute(s), a = C.areas(s);
      return near(shoelace(g.triangles.JMR), a.JMR, 1e-9) &&
        near(shoelace(g.parallelograms.CJRN), a.CJRN, 1e-9);
    }));
  check("the page's three named quadrilaterals are not the three filled parallelograms",
    ["JMPQ", "KMJN", "KNPQ"].every((n) => !C.PARALLELOGRAM_NAMES.includes(n)));
  check("the core's own claims() reports tiny errors on the opening picture",
    (() => { const c = C.claims(opening);
      return c.main < 1e-10 && c.parallelogram < 1e-10 &&
        Object.values(c.sq).every((v) => v < 1e-10) &&
        Object.values(c.para).every((v) => v < 1e-10); })());
  check("the status text quotes both identities and their agreement",
    (() => { const text = C.describe(opening);
      return text.includes("JMR, PQR, KNR") && text.includes("products match"); })());
}

done("parallels-through-point");
