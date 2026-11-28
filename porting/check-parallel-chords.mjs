#!/usr/bin/env node
"use strict";

/*
 * Logic test for parallel-chords/parallel-chords-core.js.
 *
 *   node porting/check-parallel-chords.mjs
 *
 * What is checked:
 *  1. the applet's opening angles, its six circle handles and three switches,
 *     including "hold chords parallel" forcing "hint" off;
 *  2. a second transcription of ParallelChordsCanvas.init/UpdatePoint/Compute,
 *     GeoSDoub.Intersect/IntersectX/IntersectY and the panel's itemStateChanged,
 *     compared with the core over a lattice and thousands of random pictures;
 *  3. every claim on the cut-the-knot page: XY || AB || CD when the chords are
 *     parallel, the equal angles AQC = BPD and CQP = CDP = XYP = XQP, the cyclic
 *     quadrilateral PXYQ and Pascal's collinear Z, X, Y when they are not.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parallel-chords/parallel-chords-core.js", "ParallelChordsCore");

const nearPoint = (p, q, tol = 1e-7) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol);
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
/**
 * An undirected inscribed angle may be the supplement of its directed value,
 * so the page's equality (directed angles modulo 180°) is tested as
 * min(|a-b|, |a+b-180°|).
 */
const angleGap = (a, b) => Math.min(Math.abs(a - b), Math.abs(a + b - Math.PI));
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dot = (p, q) => p.x * q.x + p.y * q.y;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const HANDLES = C.HANDLES;

/* ------------------------------------------------ a second, literal applet */

const c = C.CENTRE, r = C.RADIUS;
const at = (t) => ({ x: c.x + r * Math.cos(t), y: c.y + r * Math.sin(t) });
const d2 = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/** CTKMoveableDoub.UpdateLocation: p = centre + (p-centre)*r/|p-centre|. */
function appletOnCircle(p) {
  const dd = d2(p, c);
  if (!(dd > 0)) return null;
  return { x: c.x + ((p.x - c.x) * r) / dd, y: c.y + ((p.y - c.y) * r) / dd };
}

/** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint) from javap. */
function appletIntersect(a, b, p, q) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = p.y - q.y, b2 = q.x - p.x, c2 = p.x * q.y - p.y * q.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** GeoSDoub.IntersectX(DoubLine,DoubCircle): x = m*y + b, solve for y. */
function appletIntersectX(p, q) {
  const m = (p.x - q.x) / (p.y - q.y);
  const b = q.x - m * q.y;
  const a = m * m + 1;
  const bb = m * (b - c.x) - c.y;
  const cc = c.y * c.y + (b - c.x) * (b - c.x) - r * r;
  const disc = bb * bb - a * cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const y1 = (-bb + root) / a, y2 = (-bb - root) / a;
  return [{ x: m * y1 + b, y: y1 }, { x: m * y2 + b, y: y2 }];
}

/** GeoSDoub.IntersectY(DoubLine,DoubCircle): y = m*x + b, solve for x. */
function appletIntersectY(p, q) {
  const m = (p.y - q.y) / (p.x - q.x);
  const b = q.y - m * q.x;
  const a = m * m + 1;
  const bb = m * (b - c.y) - c.x;
  const cc = c.x * c.x + (b - c.y) * (b - c.y) - r * r;
  const disc = bb * bb - a * cc;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const x1 = (-bb + root) / a, x2 = (-bb - root) / a;
  return [{ x: x1, y: m * x1 + b }, { x: x2, y: m * x2 + b }];
}

function appletLineCircle(p, q) {
  if (Math.abs(p.y - q.y) > 1) return appletIntersectX(p, q);
  if (Math.abs(p.x - q.x) > 1) return appletIntersectY(p, q);
  return null;
}

/** ParallelChordsCanvas.Other(): intersection at distance > 1 from anchor. */
function appletOther(anchor, hits) {
  if (!hits) return null;
  return d2(anchor, hits[0]) > 1 ? hits[0] : hits[1];
}

/** ParallelChordsCanvas.UpdatePoint(): keep AB parallel to CD. */
function appletUpdate(s, dragged, otherChordEnd, anchor, target) {
  // GeoSDoub.GetParallelTo(anchor, dragged, otherChordEnd).
  const direction = {
    x: anchor.x + 100 * (dragged.x - otherChordEnd.x),
    y: anchor.y + 100 * (dragged.y - otherChordEnd.y),
  };
  const hit = appletOther(anchor, appletLineCircle(anchor, direction));
  if (!hit || !finite(hit)) return false;
  target.x = hit.x;
  target.y = hit.y;
  return true;
}

/** ParallelChordsCanvas.init(): angles, then UpdatePoint(A,B,C,D). */
function appletStart(angles) {
  const s = {};
  for (const name of HANDLES) s[name] = at(angles[name]);
  appletUpdate(s, s.A, s.B, s.C, s.D);
  return { ...s, hold: true, names: false, hint: false, moves: 0, explored: false };
}

/** ParallelChordsCanvas.mouseDragged + ParallelChordsPanel.itemStateChanged. */
function appletMove(s, m) {
  if (!m) return null;
  let next;
  if (m.type === "point") {
    if (!HANDLES.includes(m.name) || !finite(m.point)) return null;
    next = { ...s, [m.name]: appletOnCircle(m.point) };
    if (!next[m.name]) return null;
    if (next.hold) {
      if (m.name === "A") appletUpdate(next, next.A, next.B, next.C, next.D);
      else if (m.name === "B") appletUpdate(next, next.B, next.A, next.C, next.D);
      else if (m.name === "C") appletUpdate(next, next.C, next.D, next.A, next.B);
      else if (m.name === "D") appletUpdate(next, next.D, next.C, next.A, next.B);
      if (!finite(next.A) || !finite(next.B) || !finite(next.C) || !finite(next.D)) return null;
    }
  } else if (m.type === "option") {
    if (!C.OPTIONS.includes(m.key) || typeof m.value !== "boolean") return null;
    next = { ...s, [m.key]: m.value };
    if (!next.hold) next.hint = false;
    if (m.key === "hint" && !next.hold) return null;
  } else if (m.type === "reset") {
    next = appletStart(C.ANGLES);
    next.hold = s.hold;
    next.names = s.names;
    next.hint = s.hint;
  } else return null;
  return { ...next, moves: s.moves + 1, explored: true };
}

/** DoubCircle.Tangent: (p.y + centre.y - p.y, p.y - centre.x + p.x). */
function appletTangent(p) {
  return { x: p.x + (c.y - p.y), y: p.y - (c.x - p.x) };
}

/** ParallelChordsCanvas.Compute(), line by line from the bytecode. */
function appletCompute(s) {
  const AB = d2(s.A, s.B) > 1 ? [s.A, s.B] : [s.A, appletTangent(s.A)];
  const CD = d2(s.C, s.D) > 1 ? [s.C, s.D] : [s.C, appletTangent(s.C)];
  const X = appletIntersect(s.B, s.P, s.C, s.Q);
  const Y = appletIntersect(s.D, s.P, s.A, s.Q);
  const Z = appletIntersect(s.A, s.B, s.C, s.D);
  return { AB, CD, XY: [X, Y], X, Y, Z };
}

/* --------------------------------- independent measurements of the claims */

const exactIntersect = (a, b, p, q) => {
  const r1 = sub(b, a), r2 = sub(q, p), den = cross(r1, r2);
  if (Math.abs(den) < 1e-12) return null;
  const t = cross(sub(p, a), r2) / den;
  return { x: a.x + t * r1.x, y: a.y + t * r1.y };
};
const perp = (p, a, b) => {
  const d = sub(b, a), len = Math.hypot(d.x, d.y);
  return len ? Math.abs(cross(d, sub(p, a))) / len : Infinity;
};
const sine = (a, b, p, q) => {
  const u = sub(b, a), v = sub(q, p);
  return Math.abs(cross(u, v)) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y) || 1);
};
const angle = (v, p, q) => {
  const a = sub(p, v), b = sub(q, v);
  const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
  if (!la || !lb) return NaN;
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (la * lb))));
};
const theta = (p) => Math.atan2(p.y - c.y, p.x - c.x);
const arc = (p, q) => {
  const d = Math.abs(theta(p) - theta(q)) % (2 * Math.PI);
  return Math.min(d, 2 * Math.PI - d);
};
/** Circle through p, q, x: is y on it as well? */
function concyclic(p, q, x, y) {
  const [a, b, d] = [sub(q, p), sub(x, p), sub(y, p)];
  const aa = a.x * a.x + a.y * a.y, bb = b.x * b.x + b.y * b.y;
  const dd = d.x * d.x + d.y * d.y;
  const area = Math.abs(a.x * b.y - a.y * b.x) / (r * r);
  if (area < 1e-3) return null; // the circumcircle is ill-conditioned
  const det = 2 * (a.x * b.y - a.y * b.x);
  // Solve 2*o·a = |a|², 2*o·b = |b|² for the circumcentre o (relative to p).
  const ox = (aa * b.y - bb * a.y) / det;
  const oy = (a.x * bb - b.x * aa) / det;
  // The centre o is measured from p, so |o - d| = |o| means 2 o·d = |d|².
  const denom = 2 * Math.hypot(ox, oy) * Math.sqrt(dd) + dd;
  return denom ? Math.abs(2 * (ox * d.x + oy * d.y) - dd) / denom : 0;
}

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const randomAngles = () => {
  const o = {};
  for (const name of HANDLES) o[name] = rnd(0, 2 * Math.PI);
  return o;
};
const stateFrom = (angles, options = {}) => C.start({
  ...Object.fromEntries(HANDLES.map((n) => [n, at(angles[n])])), ...options,
});

/* ---------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("the six opening points are the applet's angles on its circle",
    HANDLES.map((n) => s[n]), HANDLES.map((n) => {
      if (n === "D") {
        const t = appletStart(C.ANGLES);
        return t.D;
      }
      return at(C.ANGLES[n]);
    }));
  check("AB is parallel to CD in the opening picture",
    C.parallelResidual(s.A, s.B, s.C, s.D) < 1e-7);
  check("the three switches start hold on, names and hint off",
    s.hold === true && s.names === false && s.hint === false);
  check("a fresh picture has no result and nine moves",
    C.result(s) === null && s.moves === 0 &&
    C.legalMoves(s).map((m) => m.type + (m.name || m.key || "")).join(",") ===
    "pointA,pointB,pointC,pointD,pointQ,pointP," +
    "optionhold,optionnames,optionhint,reset");
  check("all six handles start on the circle",
    HANDLES.every((n) => near(dist(s[n], C.CENTRE), C.RADIUS, 1e-9)));
  const moved = C.move(s, { type: "point", name: "A", point: { x: 120, y: 110 } });
  check("dragging A keeps CD parallel to the new AB",
    moved && near(dist(moved.A, C.CENTRE), C.RADIUS) &&
    C.parallelResidual(moved.A, moved.B, moved.C, moved.D) < 1e-7 &&
    nearPoint(moved.P, s.P) && nearPoint(moved.Q, s.Q));
  const free = C.move(s, { type: "option", key: "hold", value: false });
  check("switching hold off unchecks hint and leaves the points alone",
    free && !free.hold && !free.hint && HANDLES.every((n) => nearPoint(free[n], s[n])));
  check("hint cannot be switched on while hold is off",
    C.move(free, { type: "option", key: "hint", value: true }) === null);
  check("names toggles independently and exploration finishes the picture",
    C.move(free, { type: "option", key: "names", value: true }).names === true &&
    C.result(free) === "done" && free.explored === true);
  check("unknown handles, options and non-finite points are refused",
    C.move(s, { type: "point", name: "Z", point: s.A }) === null &&
    C.move(s, { type: "option", key: "mode", value: true }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 3 } }) === null &&
    C.move(s, { type: "point", name: "A", point: C.CENTRE }) === null);
  const reset = C.move(C.move(s, { type: "option", key: "names", value: true }),
    { type: "reset" });
  check("New picture restores the opening points and keeps the switches",
    reset && HANDLES.every((n) => nearPoint(reset[n], C.start()[n], 1e-7)) &&
    reset.names === true && reset.hold === true && reset.moves === 2);
  check("the picture has no win or loss",
    C.result(C.move(s, { type: "point", name: "P", point: at(0.7) })) === "done" &&
    C.result(s) !== "win" && C.result(s) !== "lose");
}

/* ------------------------- 2. page claims over a lattice and random cases */

{
  let parallel = 0, parallelMax = 0, angleCases = 0, angleMax = 0;
  let arcCases = 0, arcMax = 0, tangentSkip = 0, overlapSkip = 0;
  // A lattice over the four chord endpoints, with P and Q swept separately.
  const grid = [0.11, 0.85, 1.9, 2.9, 3.8, 4.7, 5.5, 6.05];
  for (let ia = 0; ia < grid.length; ia++) for (let ib = 0; ib < grid.length; ib++) {
    for (let ic = 0; ic < grid.length; ic++) for (let id = 0; id < grid.length; id++) {
      if (ia === ib || ic === id) continue;
      const angles = { A: grid[ia], B: grid[ib], C: grid[ic], D: grid[id], Q: 1.0, P: 2.2 };
      const s = stateFrom(angles);
      if (!HANDLES.every((n) => finite(s[n]))) continue;
      // When C is exactly the midpoint of arc AB, the line through C
      // parallel to AB is tangent to the circle: the applet's intersection
      // fails and it cannot move D. Those pictures are counted as degenerate.
      if (C.parallelResidual(s.A, s.B, s.C, s.D) > 1e-8) { tangentSkip++; continue; }
      // A = C (or B = D) makes the two chords overlap: the six-point hexagon
      // collapses and the claim is no longer a statement about six points.
      if (dist(s.A, s.C) < 1e-6 || dist(s.B, s.D) < 1e-6) { overlapSkip++; continue; }
      const g = C.compute(s);
      if (g.xNan || g.yNan) continue;
      parallel++;
      parallelMax = Math.max(parallelMax,
        C.parallelResidual(g.X, g.Y, s.A, s.B), C.parallelResidual(g.X, g.Y, s.C, s.D));
      const R = C.residuals(s);
      if (Object.values(R.angles).every(Number.isFinite)) {
        angleCases++;
        angleMax = Math.max(angleMax, angleGap(R.angles.AQC, R.angles.BPD),
          angleGap(R.angles.CQP, R.angles.CDP),
          angleGap(R.angles.XYP, R.angles.XQP));
      }
      if (sine(s.A, s.B, s.C, s.D) < 1e-6) {
        arcCases++;
        arcMax = Math.max(arcMax, Math.abs(arc(s.A, s.C) - arc(s.B, s.D)));
      }
    }
  }
  check("XY || AB and XY || CD on every parallel-chord lattice picture",
    parallel > 2500 && parallelMax < 1e-8,
    `${parallel} pictures, max |sin angle| ${parallelMax}, ${tangentSkip} tangent and ${overlapSkip} overlap cases skipped`);
  check("the page's four inscribed angles agree modulo 180° on the lattice",
    angleCases > 2500 && angleMax < 1e-7,
    `${angleCases} pictures, max directed angle gap ${angleMax} rad`);
  check("parallel chords cut off equal arcs AC and BD",
    arcCases > 2500 && arcMax < 1e-7,
    `${arcCases} pictures, max arc gap ${arcMax} rad`);

  let randomParallel = 0, randomParallelMax = 0, cyclic = 0, cyclicMax = 0;
  let pascal = 0, pascalMax = 0, randomSkip = 0;
  for (let k = 0; k < 5000; k++) {
    const angles = randomAngles();
    const s = stateFrom(angles);
    const g = C.compute(s);
    if (!g.xNan && !g.yNan && C.parallelResidual(s.A, s.B, s.C, s.D) < 1e-8) {
      randomParallel++;
      randomParallelMax = Math.max(randomParallelMax,
        C.parallelResidual(g.X, g.Y, s.A, s.B), C.parallelResidual(g.X, g.Y, s.C, s.D));
      const onCircle = concyclic(s.P, s.Q, g.X, g.Y);
      if (onCircle !== null) { cyclic++; cyclicMax = Math.max(cyclicMax, onCircle); }
    } else randomSkip++;
    // With the parallel constraint released, Z is finite and Pascal's line
    // through Z and X must contain Y (the page's hexagon ABPDCQ).
    const free = { ...stateFrom(angles, { hold: false }), D: at(angles.D + 0.7) };
    const e = C.exact(free);
    if (finite(e.X) && finite(e.Y) && finite(e.Z) &&
        sine(free.A, free.B, free.C, free.D) > 1e-5) {
      pascal++;
      pascalMax = Math.max(pascalMax,
        perp(e.Y, e.X, e.Z) / C.RADIUS, C.residuals(free).pascal);
    }
  }
  check("XY is parallel on thousands of random chord pairs",
    randomParallel > 4500 && randomParallelMax < 1e-8,
    `${randomParallel} pictures, max |sin angle| ${randomParallelMax}, ${randomSkip} skipped`);
  check("P, Q, X, Y are concyclic, as the page's proof needs",
    cyclic > 4500 && cyclicMax < 1e-7,
    `${cyclic} pictures, max relative radius gap ${cyclicMax}`);
  check("Z, X and Y are collinear for Pascal's hexagon ABPDCQ",
    pascal > 4500 && pascalMax < 1e-8,
    `${pascal} pictures, max distance ${pascalMax} board units`);
}

/* ------------------------- 3. the core against the applet's own bytecode */

{
  const same = (a, b, tol = 1e-7) => {
    if (!a || !b) return !a && !b;
    return HANDLES.every((n) => nearPoint(a[n], b[n], tol)) &&
      a.hold === b.hold && a.names === b.names && a.hint === b.hint;
  };
  let starts = 0, moves = 0, computes = 0;
  for (let k = 0; k < 6000; k++) {
    const angles = randomAngles();
    const s = stateFrom(angles, {
      hold: k % 2 === 0, names: k % 3 === 0, hint: false,
    });
    const a0 = appletStart(angles);
    a0.hold = k % 2 === 0;
    a0.names = k % 3 === 0;
    if (!same(s, a0, 1e-6)) {
      check("init matches a literal second transcription", false, `sample ${k}`);
      break;
    }
    starts++;

    const name = HANDLES[k % HANDLES.length];
    const target = { x: rnd(c.x - r * 2, c.x + r * 2), y: rnd(c.y - r * 2, c.y + r * 2) };
    const got = C.move(s, { type: "point", name, point: target });
    const want = appletMove(a0, { type: "point", name, point: target });
    if (!same(got, want, 1e-6)) {
      check("a circle drag matches a literal second transcription", false,
        `sample ${k}, ${name} to ${JSON.stringify(target)}`);
      break;
    }
    moves++;

    const g = C.compute(got || s), h = appletCompute(want || a0);
    const pairs = [[g.X, h.X], [g.Y, h.Y], [g.Z, h.Z],
      [g.AB.a, h.AB[0]], [g.AB.b, h.AB[1]],
      [g.CD.a, h.CD[0]], [g.CD.b, h.CD[1]],
      [g.XY.a, h.XY[0]], [g.XY.b, h.XY[1]]];
    if (!pairs.every(([p, q]) => nearPoint(p, q, 1e-6))) {
      check("Compute matches a literal second transcription", false, `sample ${k}`);
      break;
    }
    computes++;
  }
  check("every opening picture matches the applet's init", starts === 6000, `${starts} pictures`);
  check("every drag matches the applet's UpdateLocation and UpdatePoint", moves === 6000, `${moves} moves`);
  check("every construction matches the applet's Compute", computes === 6000, `${computes} pictures`);

  // Option changes in both directions, including the disabled hint.
  let options = 0;
  for (let k = 0; k < 1000; k++) {
    const s = C.start({ hold: k % 2 === 0, names: k % 3 === 0, hint: false });
    const a = { ...s };
    for (const m of [
      { type: "option", key: "hold", value: false },
      { type: "option", key: "names", value: true },
      { type: "option", key: "hint", value: true },
      { type: "option", key: "hold", value: true },
      { type: "option", key: "hint", value: true },
      { type: "option", key: "hold", value: false },
      { type: "option", key: "hold", value: true },
      { type: "option", key: "names", value: false },
    ]) {
      const g = C.move(s, m), w = appletMove(a, m);
      if (!same(g, w, 1e-9)) {
        check("switch changes match the panel's itemStateChanged", false, JSON.stringify(m));
        options = -1;
        break;
      }
      if (g) { s.hold = g.hold; s.names = g.names; s.hint = g.hint; a.hold = w.hold; a.names = w.names; a.hint = w.hint; }
      options++;
    }
    if (options < 0) break;
  }
  check("all switches in both directions match the applet's panel", options === 8000,
    `${options} switch changes`);
}

/* ------------------------------------------------------------- 4. edges */

{
  // The applet's dist <= 1 fallback draws a tangent at A or C.
  const s = C.start();
  const collapsedA = { ...s, B: { ...s.A } };
  const g = C.compute(collapsedA), a = appletCompute(collapsedA);
  const radiusAtA = sub(s.A, C.CENTRE);
  check("coincident chord ends fall back to the circle's tangent",
    g.AB.tangent === true && nearPoint(g.AB.b, a.AB[1]) &&
    near(dot(sub(g.AB.b, g.AB.a), radiusAtA), 0, 1e-9));
  const collapsedC = { ...s, D: { ...s.C } };
  check("the CD tangent fallback is drawn the same way",
    C.compute(collapsedC).CD.tangent === true &&
    nearPoint(C.compute(collapsedC).CD.b, appletCompute(collapsedC).CD[1]));

  // Two diameters are opposite sides of Pascal's hexagon, so Z is finite
  // and the crossings still exist.
  const square = C.start({
    A: at(0), B: at(Math.PI), C: at(Math.PI / 2), D: at((3 * Math.PI) / 2),
    P: at(0.4), Q: at(2.1), hold: false,
  });
  const sg = C.compute(square);
  check("crossings are still defined when both chords are diameters",
    !sg.xNan && !sg.yNan,
    `X=${JSON.stringify(sg.X)}, Y=${JSON.stringify(sg.Y)}, Z=${JSON.stringify(sg.Z)}`);

  const bpParallel = C.start({
    A: at(0.2), B: at(0.6), C: at(2.5), D: at(3.7),
    P: at(0.6), Q: at(0.6 + (2.5 - 0.2)), hold: false,
  });
  const bg = C.compute(bpParallel), bh = appletCompute(bpParallel);
  check("parallel BP and CQ give NaN crossings in both the core and applet",
    bg.xNan === Number.isNaN(bh.X.x) && nearPoint(bg.X, bh.X),
    `core X=${JSON.stringify(bg.X)}, applet X=${JSON.stringify(bh.X)}`);

  check("a degenerate drag leaves the last good picture",
    C.move(s, { type: "point", name: "A", point: C.CENTRE }) === null &&
    C.move(s, { type: "point", name: "B", point: { x: NaN, y: 12 } }) === null &&
    C.result(s) === null);
  check("a refused move does not change the picture or the move count",
    C.move(s, { type: "reset" }).moves === 1 && s.moves === 0 &&
    HANDLES.every((n) => nearPoint(C.move(s, { type: "reset" })[n], s[n])));
  check("the exact intersection agrees with the core's pixel-scale version",
    nearPoint(C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 3, y: -4 }, { x: 3, y: 4 }),
      C.intersectExact({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 3, y: -4 }, { x: 3, y: 4 })) &&
    Number.isNaN(C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 1, y: 1 }, { x: 9, y: 1 }).x));
  check("the circle projection is faithful to the applet's radial glider",
    HANDLES.every((n) => nearPoint(C.onCircle({ x: c.x + 123, y: c.y - 77 }),
      appletOnCircle({ x: c.x + 123, y: c.y - 77 })) && near(dist(s[n], c), r, 1e-9)));
}

done("parallel-chords");
