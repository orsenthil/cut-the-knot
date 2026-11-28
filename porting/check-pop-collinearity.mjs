#!/usr/bin/env node
"use strict";

/*
 * Logic test for pop-collinearity/pop-collinearity-core.js.
 *
 *   node porting/check-pop-collinearity.mjs
 *
 * Four things are checked:
 *  1. the applet's opening triangle, its six draggable points, its four
 *     checkboxes, and the D/E dragging quirk that sets CoefB and CoefC equal;
 *  2. a second transcription of GeoSDoub's intersections, circumcircles,
 *     Other() and Compute(), compared with the core on thousands of positions;
 *  3. every claim on the cut-the-knot page — A,P,Q collinear, both power-of-a-
 *     point equalities, DE||BC and its ratio, the four concyclicity claims, and
 *     "P anywhere except BC and DE" — on lattice and random configurations;
 *  4. the edge cases: the pixel-level parallel and coincident-centre branches,
 *     P on AB or AC, and the near-A case where the applet's own branch fails
 *     the page's collinearity claim. That case is reported, not hidden.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pop-collinearity/pop-collinearity-core.js", "PoPCollinearityCore");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const len = (p) => Math.hypot(p.x, p.y);
const dist = (p, q) => len(sub(p, q));
const cross = (p, q) => p.x * q.y - p.y * q.x;
const close = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const ptClose = (p, q, tol = 1e-6) =>
  !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;

/* -------------------------- exact geometry for the page's claims -------- */

/** Circumcentre by the perpendicular-bisector equations, no pixel rounding. */
function exactCircle(a, b, c) {
  const m1 = (len(b) ** 2 - len(a) ** 2) / 2;
  const m2 = (len(c) ** 2 - len(a) ** 2) / 2;
  const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - a.x, vy = c.y - a.y;
  const det = ux * vy - uy * vx;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-10) return null;
  const o = {
    x: (m1 * vy - m2 * uy) / det,
    y: (ux * m2 - vx * m1) / det,
  };
  return { o, r: dist(o, a) };
}

/** Signed distance from p to the exact circle through a,b,c, in radii. */
function onCircle(p, a, b, c) {
  const circle = exactCircle(a, b, c);
  if (!circle || !Number.isFinite(circle.r) || circle.r === 0) return NaN;
  return Math.abs(dist(p, circle.o) - circle.r) / circle.r;
}

/** An exact construction, used to test the mathematical claims separately. */
function exactConstruction(s) {
  const F = C.lineIntersectionExact(s.D, s.E, s.B, s.P);
  const G = C.lineIntersectionExact(s.D, s.E, s.C, s.P);
  if (!F || !G) return null;
  const c1 = exactCircle(s.P, s.D, G), c2 = exactCircle(s.P, F, s.E);
  if (!c1 || !c2 || dist(c1.o, c2.o) < 1e-8) return null;
  const d = sub(c2.o, c1.o), dd = len(d);
  const a = (c1.r ** 2 - c2.r ** 2 + dd ** 2) / (2 * dd);
  const h2 = c1.r ** 2 - a * a;
  if (!(h2 > 0)) return null;
  const base = add(c1.o, { x: d.x * (a / dd), y: d.y * (a / dd) });
  const perp = { x: -d.y / dd, y: d.x / dd };
  const h = Math.sqrt(h2);
  const pair = [add(base, { x: perp.x * h, y: perp.y * h }),
    add(base, { x: -perp.x * h, y: -perp.y * h })];
  const Q = dist(pair[0], s.P) > dist(pair[1], s.P) ? pair[0] : pair[1];

  function second(circle, first, u, v) {
    const d2 = sub(v, u), l2 = len(d2);
    const t = dot(sub(circle.o, u), d2) / (l2 * l2);
    const foot = add(u, { x: d2.x * t, y: d2.y * t });
    const hsq = circle.r ** 2 - dist(foot, circle.o) ** 2;
    if (!(hsq > 0)) return null;
    const hh = Math.sqrt(hsq), unit = { x: d2.x / l2, y: d2.y / l2 };
    const p1 = add(foot, { x: unit.x * hh, y: unit.y * hh });
    const p2 = add(foot, { x: -unit.x * hh, y: -unit.y * hh });
    return dist(p1, first) > dist(p2, first) ? p1 : p2;
  }
  const M = second(c1, s.D, s.A, s.B);
  const N = second(c2, s.E, s.A, s.C);
  if (!M || !N) return null;
  return { F, G, Q, M, N };
}

/* ------------------- a second transcription of the bytecode ------------ */

/** GeoSDoub.Intersect(a,b,c,d) written as two line equations in x and y. */
function refIntersect(a, b, c, d) {
  const A1 = b.y - a.y, B1 = a.x - b.x, Cc1 = -(A1 * a.x + B1 * a.y);
  const A2 = d.y - c.y, B2 = c.x - d.x, Cc2 = -(A2 * c.x + B2 * c.y);
  const det = A1 * B2 - A2 * B1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (B1 * Cc2 - B2 * Cc1) / det, y: (Cc1 * A2 - Cc2 * A1) / det };
}

/** FindCircumcenter as the intersection of two perpendicular bisectors. */
function refCircle(a, b, c) {
  const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const p1 = { x: m1.x + b.y - a.y, y: m1.y - (b.x - a.x) };
  const p2 = { x: m2.x + c.y - b.y, y: m2.y - (c.x - b.x) };
  const center = refIntersect(m1, p1, m2, p2);
  if (!Number.isFinite(center.x)) return { center, r: NaN };
  return {
    center,
    r: (dist(center, a) + dist(center, b) + dist(center, c)) / 3,
  };
}

/** Circle-line cuts: X/Y as in GeoSDoub, solved with the full quadratic formula. */
function refCircleLine(line, circle) {
  const [p, q] = line;
  const roots = (A, B, Cc) => {
    const disc = B * B - 4 * A * Cc;
    if (!(disc >= 0)) return null;
    const s = Math.sqrt(disc);
    return [(-B + s) / (2 * A), (-B - s) / (2 * A)];
  };
  if (Math.abs(p.y - q.y) > 1) {
    const k = (p.x - q.x) / (p.y - q.y), b = q.x - k * q.y, d = b - circle.center.x;
    const ys = roots(k * k + 1, 2 * (k * d - circle.center.y),
      d * d + circle.center.y ** 2 - circle.r ** 2);
    return ys && ys.map((y) => ({ x: k * y + b, y }));
  }
  if (Math.abs(p.x - q.x) > 1) {
    const k = (p.y - q.y) / (p.x - q.x), b = q.y - k * q.x, d = b - circle.center.y;
    const xs = roots(k * k + 1, 2 * (k * d - circle.center.x),
      d * d + circle.center.x ** 2 - circle.r ** 2);
    return xs && xs.map((x) => ({ x, y: k * x + b }));
  }
  return null;
}

/** Circle-circle cuts: same X/Y choice and order, stable quadratic formula. */
function refCircleCircle(c1, c2) {
  const dx = c1.center.x - c2.center.x, dy = c1.center.y - c2.center.y;
  if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) {
    return [{ x: c1.center.x, y: c1.center.y }, { x: c1.center.x, y: c1.center.y }];
  }
  const quadratic = (A, B, Cc) => {
    const disc = B * B - 4 * A * Cc;
    if (!(disc >= 0)) return null;
    const s = Math.sqrt(disc);
    return [(-B + s) / (2 * A), (-B - s) / (2 * A)];
  };
  if (Math.abs(dx) > 1) {
    const k = -dy / dx;
    const b = (c1.center.x ** 2 - c2.center.x ** 2 + c1.center.y ** 2 - c2.center.y ** 2 -
      c1.r ** 2 + c2.r ** 2) / (2 * dx);
    const d = b - c1.center.x;
    const roots = quadratic(k * k + 1, 2 * (k * d - c1.center.y),
      d * d + c1.center.y ** 2 - c1.r ** 2);
    return roots && roots.map((y) => ({ x: k * y + b, y }));
  }
  const k = -dx / dy;
  const b = (c1.center.y ** 2 - c2.center.y ** 2 + c1.center.x ** 2 - c2.center.x ** 2 -
    c1.r ** 2 + c2.r ** 2) / (2 * dy);
  const d = b - c1.center.y;
  const roots = quadratic(k * k + 1, 2 * (k * d - c1.center.x),
    d * d + c1.center.x ** 2 - c1.r ** 2);
  return roots && roots.map((x) => ({ x, y: k * x + b }));
}

/** GeoSDoub.Other: squared-distance form of its one-unit tolerance test. */
function refOther(pair, known) {
  if (!pair || pair.length < 2) return null;
  const dx = pair[0].x - known.x, dy = pair[0].y - known.y;
  return dx * dx + dy * dy < 1 ? pair[1] : pair[0];
}

function refCompute(s) {
  if (dist(s.P, s.B) === 0 || C.collinear(s.P, s.B, s.C) ||
      C.collinear(s.P, s.D, s.E)) return { ok: false };
  const F = refIntersect(s.D, s.E, s.B, s.P);
  const G = refIntersect(s.D, s.E, s.C, s.P);
  if (!Number.isFinite(F.x) || !Number.isFinite(G.x)) return { ok: false };
  const c1 = refCircle(s.P, s.D, G), c2 = refCircle(s.P, F, s.E);
  const Q = refOther(refCircleCircle(c1, c2), s.P);
  const M = refOther(refCircleLine([s.A, s.B], c1), s.D);
  const N = refOther(refCircleLine([s.A, s.C], c2), s.E);
  if (![Q, M, N].every((p) => p && Number.isFinite(p.x))) return { ok: false };
  return { ok: true, F, G, Q, M, N };
}

/* -------------------------------------------------- opening configuration */

const W = C.WIDTH;
const p0 = C.initialPoints();
check("opening A is (7W/30, W/6)", ptClose(p0.A, { x: (7 * W) / 30, y: W / 6 }, 0));
check("opening B is (W/6, 15W/22)", ptClose(p0.B, { x: W / 6, y: (15 * W) / 22 }, 0));
check("opening C is (5W/6, 15W/22)", ptClose(p0.C, { x: (5 * W) / 6, y: (15 * W) / 22 }, 0));
const s0 = C.start();
equal("six draggable handles", C.HANDLES, ["A", "B", "C", "D", "E", "P"]);
// along(p,q,t) = t*p + (1-t)*q, so 0.4*P + 0.6*Q is 0.6 of the way from P to Q.
check("D sits 0.6 of the way from A to B", ptClose(s0.D, C.along(s0.A, s0.B, 0.4), 0));
check("E sits 0.6 of the way from A to C", ptClose(s0.E, C.along(s0.A, s0.C, 0.4), 0));
check("P is the centroid of A, D, E", ptClose(s0.P, {
  x: (s0.A.x + s0.D.x + s0.E.x) / 3, y: (s0.A.y + s0.D.y + s0.E.y) / 3,
}, 0));
check("DE is parallel to BC at the start", close(C.claims(s0, C.compute(s0)).parallel, 0, 0));
equal("checkbox defaults: names on, others off (Show=1 applet)", s0.show,
  { names: true, premises: false, statement: false, hint: false });
check("an untouched picture has not ended", C.result(s0) === null);
check("the position is plain JSON data", typeof structuredClone(s0) === "object" &&
  !!JSON.parse(JSON.stringify(s0)).A);

/* --------------------------------------------------------------- movement */

check("an unknown handle is refused", C.move(s0, { type: "point", name: "X", point: p0.A }) === null);
check("a non-finite point is refused", C.move(s0, { type: "point", name: "A", point: { x: NaN, y: 3 } }) === null);
const movedP = C.move(s0, { type: "point", name: "P", point: { x: 500, y: 130 } });
check("P is free and moving it explores the picture",
  ptClose(movedP.P, { x: 500, y: 130 }, 0) && movedP.explored && C.result(movedP) === "done");
const movedA = C.move(s0, { type: "point", name: "A", point: { x: 200, y: 90 } });
check("dragging A rebuilds D and E from the stored coefficients",
  ptClose(movedA.D, C.along(movedA.A, movedA.B, 0.4), 0) &&
  ptClose(movedA.E, C.along(movedA.A, movedA.C, 0.4), 0) &&
  movedA.coefB === 0.6 && movedA.coefC === 0.6);
const movedC = C.move(s0, { type: "point", name: "C", point: { x: 600, y: 420 } });
check("dragging C rebuilds E but leaves D alone",
  ptClose(movedC.D, s0.D, 0) && ptClose(movedC.E, C.along(movedC.A, movedC.C, 0.4), 0));

// D dragged to a point off the segment: project onto AB, clamp, set both coefs.
const off = { x: s0.A.x - 100, y: s0.A.y - 100 };
const movedD = C.move(s0, { type: "point", name: "D", point: off });
const tRaw = C.projectParameter(off, s0.A, s0.B);
check("dragging D projects and clamps its parameter to [0,1]",
  tRaw > 1 && movedD.coefB === 0 && movedD.coefC === 0 &&
  ptClose(movedD.D, s0.A, 1e-9));
const midTarget = C.along(s0.A, s0.B, 0.75);
const movedD2 = C.move(s0, { type: "point", name: "D", point: midTarget });
check("dragging D copies 1-t into BOTH coefficients (applet quirk)",
  close(movedD2.coefB, 0.25, 1e-12) && close(movedD2.coefC, 0.25, 1e-12) &&
  ptClose(movedD2.D, midTarget, 1e-9) &&
  ptClose(movedD2.E, C.along(s0.A, s0.C, 0.75), 1e-9));
const movedE = C.move(s0, { type: "point", name: "E", point: C.along(s0.A, s0.C, 0.8) });
check("dragging E copies its parameter back onto D",
  close(movedE.coefB, 0.2, 1e-12) && close(movedE.coefC, 0.2, 1e-12) &&
  ptClose(movedE.D, C.along(s0.A, s0.B, 0.8), 1e-9));
check("DE stays parallel to BC after a rider drag",
  close(C.claims(movedE).parallel, 0, 1e-8));
const toggled = C.move(s0, { type: "toggle", key: "hint", value: true });
check("a checkbox toggles and counts as exploration",
  toggled.show.hint && !s0.show.hint && toggled.explored && toggled.moves === 1);
check("an unknown checkbox is refused", C.move(s0, { type: "toggle", key: "nope", value: true }) === null);
const reset = C.move(toggled, { type: "reset" });
check("Reset restores the opening points but keeps the checkboxes",
  ptClose(reset.A, p0.A, 0) && ptClose(reset.P, p0.P, 0) &&
  reset.show.hint === true && reset.coefB === 0.6 && reset.moves === 2);

/* ------------------------------------------------- the applet's branches */

check("Collinear uses a one-pixel tolerance", C.collinear({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 0.04 }) &&
  !C.collinear({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 5, y: 0.2 }));
const onBC = C.move(s0, { type: "point", name: "P", point: C.along(s0.B, s0.C, 0.4) });
const onDE = C.move(s0, { type: "point", name: "P", point: C.along(s0.D, s0.E, 0.4) });
check("Compute stops for P on BC, the page's stated exception", C.compute(onBC).ok === false);
check("Compute stops for P on DE, the page's stated exception", C.compute(onDE).ok === false);
check("a parallel line-line intersection is NaN at |det| < 1",
  Number.isNaN(C.lineIntersection({ x: 0, y: 0 }, { x: 100, y: 0 },
    { x: 0, y: 0.5 }, { x: 100, y: 0.5 }).x));
check("Other picks the second point only within one unit",
  C.other([{ x: 0, y: 0 }, { x: 9, y: 0 }], { x: 0.5, y: 0 }).x === 9 &&
  C.other([{ x: 0, y: 0 }, { x: 9, y: 0 }], { x: 1.5, y: 0 }).x === 0);
check("coincident circle centres return two copies of centre 1", (() => {
  const c = { center: { x: 40, y: 50 }, r: 7 };
  const pair = C.circleCircle(c, { center: { x: 40.4, y: 50.2 }, r: 9 });
  return pair.length === 2 && pair.every((p) => ptClose(p, c.center, 0));
})());

/* --------------------------- second transcription ----------------------- */

const r = rng(20261128);
const randPoint = (x0, x1, y0, y1) => ({ x: x0 + r() * (x1 - x0), y: y0 + r() * (y1 - y0) });
let comparedIntersections = 0, comparedCircles = 0, comparedLineCircles = 0;
let comparedCirclePairs = 0, comparedComputes = 0, refMatches = 0;
for (let i = 0; i < 4000; i++) {
  const a = randPoint(0, 650, 0, 600), b = randPoint(0, 650, 0, 600);
  const c = randPoint(0, 650, 0, 600), d = randPoint(0, 650, 0, 600);
  const x = C.lineIntersection(a, b, c, d), y = refIntersect(a, b, c, d);
  if (Number.isFinite(x.x) === Number.isFinite(y.x) && Number.isFinite(x.x)) {
    comparedIntersections++;
    if (!ptClose(x, y, 1e-7)) throw new Error(`intersection mismatch at ${i}`);
  }
  if (Math.abs(cross(sub(b, a), sub(c, a))) > 20) {
    const cc = C.circumcircle(a, b, c), rc = refCircle(a, b, c);
    comparedCircles++;
    if (!ptClose(cc.center, rc.center, 1e-6) || !close(cc.r, rc.r, 1e-6))
      throw new Error(`circumcircle mismatch at ${i}`);
  }
  const circle = refCircle(a, b, c);
  if (Number.isFinite(circle.r) && Math.abs(a.y - b.y) > 3 && Math.abs(a.x - b.x) > 3) {
    const lc = C.circleLine([a, b], circle), rl = refCircleLine([a, b], circle);
    if (lc && rl) {
      comparedLineCircles++;
      if (!ptClose(lc[0], rl[0], 1e-5) && !ptClose(lc[0], rl[1], 1e-5))
        throw new Error(`circle-line mismatch at ${i}`);
    }
  }
  const otherCircle = refCircle(c, d, a);
  if (Number.isFinite(circle.r) && Number.isFinite(otherCircle.r)) {
    const cp = C.circleCircle(circle, otherCircle);
    const rp = refCircleCircle(circle, otherCircle);
    if (cp && rp) {
      comparedCirclePairs++;
      if (!ptClose(cp[0], rp[0], 1e-5) && !ptClose(cp[0], rp[1], 1e-5))
        throw new Error(`circle-circle mismatch at ${i}`);
    }
  }
}
check(`line intersections match the bytecode transcription (${comparedIntersections})`, comparedIntersections > 3000);
check(`circumcircles match the bytecode transcription (${comparedCircles})`, comparedCircles > 3000);
check(`circle-line cuts match an independent projection (${comparedLineCircles})`, comparedLineCircles > 1000);
check(`circle-circle cuts match an independent radical axis (${comparedCirclePairs})`, comparedCirclePairs > 1000);

for (let i = 0; i < 5000; i++) {
  const st = C.start({
    A: randPoint(80, 320, 40, 190),
    B: randPoint(30, 250, 360, 590),
    C: randPoint(350, 630, 350, 590),
    P: randPoint(10, 640, 10, 590),
  });
  const g = C.compute(st), ref = refCompute(st);
  if (!g.ok || !ref.ok) continue;
  comparedComputes++;
  for (const name of ["F", "G", "Q", "M", "N"]) {
    if (!ptClose(g[name], ref[name], 2e-5)) {
      throw new Error(`Compute mismatch at ${i} for ${name}: ${JSON.stringify(g[name])} vs ${JSON.stringify(ref[name])}`);
    }
  }
}
check(`the whole Compute agrees with a second transcription (${comparedComputes} pictures)`, comparedComputes > 4000);

/* --------------------------------- every claim on the cut-the-knot page -- */

const claimR = rng(91573);
const claimRand = (x0, x1, y0, y1) => ({ x: x0 + claimR() * (x1 - x0), y: y0 + claimR() * (y1 - y0) });
let claimsChecked = 0, skippedCoincident = 0, invalid = 0, tangencies = 0;
let maxAPQ = 0, maxPowA = 0, maxPowExact = 0, maxRatio = 0, maxParallel = 0;
let maxBCMN = 0, maxDEMN = 0, maxBuilt1 = 0, maxBuilt2 = 0, maxAPQExact = 0;
for (let i = 0; i < 8000; i++) {
  const st = C.start({
    A: claimRand(80, 320, 40, 190),
    B: claimRand(30, 250, 360, 590),
    C: claimRand(350, 630, 350, 590),
    P: claimRand(10, 640, 10, 590),
  });
  const g = C.compute(st);
  if (!g.ok) { invalid++; continue; }
  if (Math.abs(g.circlePDG.center.x - g.circlePFE.center.x) <= 1 &&
      Math.abs(g.circlePDG.center.y - g.circlePFE.center.y) <= 1) {
    skippedCoincident++; continue; // the applet's centre-copy branch, below
  }
  const cl = C.claims(st, g);
  const exact = exactConstruction(st);
  const scale = Math.max(1, dist(st.A, st.P), dist(st.A, g.Q));
  maxAPQ = Math.max(maxAPQ, Math.abs(cl.APQ) / scale);
  maxRatio = Math.max(maxRatio, Math.abs(cl.ratioD - cl.ratioE), Math.abs(cl.ratioD - 0.6));
  maxParallel = Math.max(maxParallel, cl.parallel);
  maxPowA = Math.max(maxPowA, Math.abs(cl.powerAD - cl.powerAE) / Math.max(1, cl.powerAD, cl.powerAE));
  maxPowA = Math.max(maxPowA, Math.abs(cl.powerAB - cl.powerAC) / Math.max(1, cl.powerAB, cl.powerAC));
  maxBCMN = Math.max(maxBCMN, onCircle(g.M, st.B, st.C, st.P) || 0,
    onCircle(g.N, st.B, st.C, st.P) || 0);
  // A near-tangent cut gives M = D or N = E; then "circle D,E,M" is not a
  // circle at all, so leave those few pictures to the separate count.
  if (dist(g.M, st.D) < 0.5 || dist(g.N, st.E) < 0.5) tangencies++;
  else maxDEMN = Math.max(maxDEMN, onCircle(g.N, st.D, st.E, g.M) || 0);
  maxBuilt1 = Math.max(maxBuilt1, onCircle(g.M, st.D, st.P, g.G) || 0);
  maxBuilt2 = Math.max(maxBuilt2, onCircle(g.N, st.P, g.F, st.E) || 0);
  if (exact) {
    claimsChecked++;
    maxAPQExact = Math.max(maxAPQExact,
      Math.abs(C.collinearResidual(st.A, st.P, exact.Q)) /
      Math.max(1, dist(st.A, st.P), dist(st.A, exact.Q)));
    const pAD = dist(st.A, st.D) * dist(st.A, exact.M);
    const pAE = dist(st.A, st.E) * dist(st.A, exact.N);
    const pAB = dist(st.A, st.B) * dist(st.A, exact.M);
    const pAC = dist(st.A, st.C) * dist(st.A, exact.N);
    maxPowExact = Math.max(maxPowExact,
      Math.abs(pAD - pAE) / Math.max(1, pAD), Math.abs(pAB - pAC) / Math.max(1, pAB));
  }
}
check(`A, P, Q are collinear in ${8000 - invalid - skippedCoincident} applet pictures`, maxAPQ < 1e-8,
  `largest relative residual ${maxAPQ}`);
check(`the exact construction has A, P, Q collinear (${claimsChecked})`, claimsChecked > 7000 && maxAPQExact < 1e-7,
  `largest relative residual ${maxAPQExact}`);
check("AD*AM = AE*AN and AB*AM = AC*AN in the exact construction", maxPowExact < 1e-8,
  `largest relative error ${maxPowExact}`);
check("the applet's averaged radius keeps both power equalities near-true", maxPowA < 0.01,
  `largest relative error ${maxPowA}`);
check("AD/AB = AE/AC always", maxRatio < 1e-10, `largest difference ${maxRatio}`);
check("DE is parallel to BC always", maxParallel < 1e-7, `largest cross product ${maxParallel}`);
check("B, C, M, N, P are concyclic as the page says", maxBCMN < 0.005,
  `largest relative radius error ${maxBCMN}`);
check(`D, E, M, N are concyclic as the page says (${tangencies} tangencies skipped)`,
  maxDEMN < 1e-8, `largest relative radius error ${maxDEMN}`);
check("M lies on the PDG circle by construction", maxBuilt1 < 1e-8);
check("N lies on the PFE circle by construction", maxBuilt2 < 1e-8);

// The page's "spurious interior" claim: P may sit outside triangle ADE, and
// even on the sides AB or AC that share A with DE.
// t = 0.4 is exactly D/E, where the applet stops; skip it here.
for (const t of [0.1, 0.2, 0.9, 1.3, -0.4]) {
  for (const side of ["B", "C"]) {
    const st = C.move(s0, { type: "point", name: "P", point: C.along(s0.A, s0[side], t) });
    const g = C.compute(st);
    check(`P on line A${side} at t=${t} still gives A,P,Q collinear`, g.ok &&
      Math.abs(C.claims(st, g).APQ) / Math.max(1, C.dist(st.A, st.P), C.dist(st.A, g.Q)) < 1e-8);
  }
}

// Correction to the page: when the two circle centres fall within one pixel
// in both coordinates, GeoSDoub.Intersect returns TWO COPIES OF CENTRE 1.
// For P very close to A the circles nearly coincide, and Q is then that
// centre, which is not on the line AP. The page's "anywhere except BC and DE"
// is therefore a little too broad for the applet's own pixel-scale branch.
let centreBranch = 0, collinearityFailures = 0, worstNearA = 0;
for (let k = 1; k <= 6; k++) {
  const d = k / 2;
  const st = C.start({ P: { x: p0.A.x + d, y: p0.A.y + 0.3 * d } });
  const g = C.compute(st);
  if (!g.ok) continue;
  const sameCentre = Math.abs(g.circlePDG.center.x - g.circlePFE.center.x) <= 1 &&
    Math.abs(g.circlePDG.center.y - g.circlePFE.center.y) <= 1;
  if (sameCentre) {
    centreBranch++;
    if (ptClose(g.Q, g.circlePDG.center, 0)) {
      const rel = Math.abs(C.claims(st, g).APQ) / Math.max(1, C.dist(st.A, st.P), C.dist(st.A, g.Q));
      worstNearA = Math.max(worstNearA, rel);
      if (rel > 1e-3) collinearityFailures++;
    }
  }
}
check("near-A pictures hit GeoSDoub's coincident-centre branch", centreBranch >= 4);
check("that branch copies centre 1 into Q", collinearityFailures >= 4,
  `largest relative collinearity error ${worstNearA}`);
check("the failure is a quirk, not a broken core: the exact construction still works", (() => {
  const st = C.start({ P: { x: p0.A.x + 2, y: p0.A.y + 0.6 } });
  const ex = exactConstruction(st);
  return ex && Math.abs(C.collinearResidual(st.A, st.P, ex.Q)) < 1e-8;
})());

done("pop-collinearity");
