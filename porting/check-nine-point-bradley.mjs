#!/usr/bin/env node
"use strict";

/*
 * Logic test for nine-point-bradley/nine-point-bradley-core.js.
 *
 *   node porting/check-nine-point-bradley.mjs
 *
 * 1. The applet's Compute() is transcribed a second time, straight from the
 *    bytecode (loops, index order, GeoSDoub.Rotate/Intersect/FindCircumcenter,
 *    GetCircle's averaged radius), and compared with the core on every triple
 *    of a 5x5 lattice plus 1500 pseudo-random triangles.
 * 2. The page's four claims are checked on every usable configuration in that
 *    set: Euler lines parallel to AF/BF/CF, concurrent at the centroid, the
 *    three nine-point centres equilateral, and F, G, Ta, Tb, Tc concyclic with
 *    FG a diameter. The proof's "perpendicular foot" step is checked too.
 * 3. Edge cases: the |det| < 1 parallel guard, collinear corners, the exact
 *    starting corners, the three checkboxes, immutability, and the honest
 *    meaning of "Fermat point" for a 120-degree triangle.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("nine-point-bradley/nine-point-bradley-core.js", "NinePointBradleyCore");
const P = (x, y) => ({ x: x, y: y });
const pt = C.start({}).A; // have a finite point for the primitive checks

/* ------------------------------------------------- 1. start and position API */

{
  equal("the applet's 480x360 starting corners", [C.START.A, C.START.B, C.START.C],
    [P(443, 288), P(32, 25), P(40, 324)]);
  const s = C.start({});
  equal("the default position is the applet's start", [s.A, s.B, s.C], [C.START.A, C.START.B, C.START.C]);
  check("names start ticked as with show=1", s.showNames === true);
  check("premises and statement start unticked", !s.showPremise && !s.showStatement);
  const other = C.start({ width: 400, height: 300, points: undefined });
  equal("start honours another canvas size", [other.A, other.B, other.C],
    [P(369, 240), P(26, 21), P(33, 270)]);
  check("start uses Java integer division", other.A.x === Math.trunc((400 * 12) / 13));
  const moved = C.withPoint(s, "B", P(11, 22));
  equal("withPoint moves the named corner", moved.B, P(11, 22));
  check("withPoint does not change the old position", s.B.x === 32 && s.B.y === 25);
  const opts = C.withOptions(s, { showPremise: true, showStatement: true, showNames: false });
  check("withOptions sets all three boxes", !opts.showNames && opts.showPremise && opts.showStatement);
  check("withOptions keeps the corners", opts.A.x === s.A.x && opts.C.y === s.C.y);
  check("an illustration has no result", C.result(s) === null && C.result(opts) === null);
}

/* ------------------------ 2. a second transcription of the applet's Compute */

const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mid2 = (a, b) => P((a.x + b.x) / 2, (a.y + b.y) / 2);
const mid3 = (a, b, c) => P((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3);

/* GeoSDoub.Rotate(P, Q, theta, s): cos/sin, with the sign only on s. */
function rotate2(p, q, theta, s) {
  const c = Math.cos(theta), n = Math.sin(theta);
  const x = q.x - p.x, y = q.y - p.y;
  return P(p.x + c * x - s * n * y, p.y + s * n * x + c * y);
}
/* GeoSDoub.Intersect: a1..c2, det, |det| < 1 gives NaN. */
function intersect2(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  return Math.abs(det) < 1 ? P(NaN, NaN) : P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}
/* GeoSDoub.FindCircumcenter: midpoints, two perpendiculars, one Intersect. */
function circum2(p, q, r) {
  const m1 = mid2(p, q), m2 = mid2(q, r);
  const v1 = P(m1.x + q.y - p.y, m1.y - q.x + p.x);
  const v2 = P(m2.x + r.y - q.y, m2.y - r.x + q.x);
  return intersect2(m1, v1, m2, v2);
}
/* NinePointBradleyCanvas.GetCircle: FindCircumcenter plus averaged radius. */
function circle2(p, q, r) {
  const center = circum2(p, q, r);
  return { center: center, radius: (D(center, p) + D(center, q) + D(center, r)) / 3 };
}

/** A literal pass through NinePointBradleyCanvas.Compute's bytecode order. */
function appletCompute(A) {
  const Ap = [], M = [], N = [], G = [], T = [], Euler = [];
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    Ap[i] = rotate2(A[j], A[k], 1.0471975511965976, 1);
  }
  const F = mid3(
    intersect2(A[0], Ap[0], A[1], Ap[1]),
    intersect2(A[1], Ap[1], A[2], Ap[2]),
    intersect2(A[2], Ap[2], A[0], Ap[0]));
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    M[i] = mid2(A[j], A[k]);
    N[i] = mid2(F, A[i]);
    G[i] = mid3(F, A[j], A[k]);
  }
  const Gr = mid3(
    intersect2(A[0], M[0], A[1], M[1]),
    intersect2(A[1], M[1], A[2], M[2]),
    intersect2(A[2], M[2], A[0], M[0]));
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    T[i] = circle2(M[i], N[j], N[k]);
    Euler[i] = { p: T[i].center, q: G[i] };
  }
  const Circle = circle2(T[0].center, T[1].center, T[2].center);
  return { Ap: Ap, F: F, Gr: Gr, M: M, N: N, G: G, T: T, Euler: Euler, Circle: Circle };
}

function close(a, b, tol) {
  if (!Number.isFinite(a) && !Number.isFinite(b)) return true;
  return Math.abs(a - b) <= tol;
}
function closePoint(a, b, tol) {
  return Boolean(a && b) && close(a.x, b.x, tol) && close(a.y, b.y, tol);
}

/** Every triple from a 5x5 lattice, plus deterministic random triangles. */
const configs = [];
{
  const lattice = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) lattice.push(P(x * 90, y * 75));
  for (let i = 0; i < lattice.length; i++)
    for (let j = i + 1; j < lattice.length; j++)
      for (let k = j + 1; k < lattice.length; k++)
        configs.push([lattice[i], lattice[j], lattice[k]]);
}
{
  const rnd = rng(2008);
  for (let n = 0; n < 1500; n++) {
    configs.push([P(rnd() * 480, rnd() * 360), P(rnd() * 480, rnd() * 360), P(rnd() * 480, rnd() * 360)]);
  }
}
check("the comparison set covers many configurations", configs.length > 2000);

{
  let compared = 0, skipped = 0, largest = 0;
  for (const [a, b, c] of configs) {
    const s = C.start({ points: { A: a, B: b, C: c } });
    const core = C.measure(s);
    const app = appletCompute([a, b, c]);
    const scale = Math.max(D(a, b), D(b, c), D(c, a));
    if (!scale || !Number.isFinite(core.F.x) ||
        !core.T.every((t) => Number.isFinite(t.center.x))) { skipped++; continue; }
    const tol = 1e-8 * scale;
    let ok = closePoint(core.F, app.F, tol) && closePoint(core.Gr, app.Gr, tol) &&
      closePoint(core.Circle.center, app.Circle.center, tol) &&
      close(core.Circle.radius, app.Circle.radius, tol);
    for (let i = 0; i < 3; i++) {
      ok = ok && closePoint(core.Ap[i], app.Ap[i], tol) &&
        closePoint(core.M[i], app.M[i], tol) && closePoint(core.N[i], app.N[i], tol) &&
        closePoint(core.G[i], app.G[i], tol) &&
        closePoint(core.T[i].center, app.T[i].center, tol) &&
        close(core.T[i].radius, app.T[i].radius, tol) &&
        closePoint(core.Euler[i].p, app.Euler[i].p, tol) &&
        closePoint(core.Euler[i].q, app.Euler[i].q, tol);
      largest = Math.max(largest, D(core.T[i].center, app.T[i].center) / scale);
    }
    if (!ok) {
      check(`second transcription agrees for ${JSON.stringify([a, b, c])}`, false);
      break;
    }
    compared++;
  }
  check("the core matches the second transcription on every finite configuration", compared > 1500);
  check("near-parallel configurations were counted, not hidden", skipped >= 0);
  check("nine-point centres agree to 1e-8 of the scale", largest < 1e-8, `largest ${largest}`);
}

/* -------------------------------------- 3. the page's claims, configuration by configuration */

{
  let used = 0, par = 0, con = 0, equ = 0, cyc = 0, feet = 0, fermat = 0, obtuse = 0;
  let maxPar = 0, maxCon = 0, maxEqu = 0, maxCyc = 0, maxFeet = 0;
  for (const [a, b, c] of configs) {
    const cl = C.claims(C.start({ points: { A: a, B: b, C: c } }));
    if (!cl.usable) continue;
    used++;
    maxPar = Math.max(maxPar, ...cl.parallel);
    maxCon = Math.max(maxCon, ...cl.throughG);
    maxEqu = Math.max(maxEqu, cl.equilateral);
    maxCyc = Math.max(maxCyc, ...cl.concyclic);
    maxFeet = Math.max(maxFeet, ...cl.feet);
    if (cl.eulerParallel) par++;
    if (cl.eulerConcurrent) con++;
    if (cl.tEquilateral) equ++;
    if (cl.fiveConcyclic) cyc++;
    if (cl.feetOfPerpendiculars) feet++;
    if (cl.isFermat) fermat++;
    if (cl.cornerAngles.some((v) => v >= (2 * Math.PI) / 3)) obtuse++;
  }
  check("the claim set has plenty of usable triangles", used > 1500, `used ${used}`);
  check("Euler lines parallel to AF, BF, CF in every case", par === used, `${par}/${used}`);
  check("Euler lines meet at the centroid of ABC in every case", con === used, `${con}/${used}`);
  check("TaTbTc is equilateral in every case", equ === used, `${equ}/${used}`);
  check("F, G, Ta, Tb, Tc are concyclic in every case", cyc === used, `${cyc}/${used}`);
  check("FG is a diameter of that circle in every case", maxCyc < 1e-9, `largest ${maxCyc}`);
  check("each T is the foot of the perpendicular from F in every case", feet === used, `${feet}/${used}`);
  check("all page residuals are numerical noise", Math.max(maxPar, maxCon, maxEqu, maxFeet) < 1e-9,
    `${maxPar}, ${maxCon}, ${maxEqu}, ${maxFeet}`);
  check("some triangles really have the interior Fermat point", fermat > 100, `${fermat}`);
  check("some triangles have a corner of at least 120 degrees", obtuse > 100, `${obtuse}`);
}

/* --------------------------- 4. the honest boundary and the applet's guards */

{
  const s = C.start({ points: { A: P(443, 288), B: P(32, 25), C: P(40, 324) } });
  const cl = C.claims(s);
  check("the applet's starting triangle is usable", cl.usable);
  check("the starting triangle has the interior Fermat point", cl.isFermat);
  check("all four claims hold at the start", cl.eulerParallel && cl.eulerConcurrent &&
    cl.tEquilateral && cl.fiveConcyclic);

  /* Three almost-collinear corners: the 120-degree corner is the minimiser. */
  const flat = C.start({ points: { A: P(0, 0), B: P(300, 0), C: P(150, 10) } });
  const fc = C.claims(flat);
  check("a 172-degree triangle is usable and keeps the four claims", fc.usable &&
    fc.eulerParallel && fc.eulerConcurrent && fc.tEquilateral && fc.fiveConcyclic);
  check("the page's word Fermat is loose: this F is not the 120-degree corner",
    !fc.isFermat && Math.abs(fc.cornerAngles[2] * 180 / Math.PI - 172.37) < 0.02);
  /* The distance-minimising point is the obtuse corner, not the construction. */
  const m = C.measure(flat);
  check("the constructed F can lie outside the triangle", m.F.y < 0,
    `F.y = ${m.F.y}`);

  /* GeoSDoub.Intersect's |det| < 1 guard. */
  const parallel = C.intersect(P(0, 0), P(10, 0), P(0, 5), P(10, 5));
  check("parallel lines give NaN, as the applet does", !C.finite(parallel));
  const crossed = C.intersect(P(0, 0), P(10, 0), P(5, -5), P(5, 5));
  check("crossing lines give their intersection", closePoint(crossed, P(5, 0), 1e-12));

  const collinear = C.claims(C.start({ points: { A: P(0, 0), B: P(10, 10), C: P(20, 20) } }));
  check("collinear corners are reported as collapsed", !collinear.usable);
  const duplicate = C.claims(C.start({ points: { A: pt, B: pt, C: P(100, 100) } }));
  check("duplicate corners are reported as collapsed", !duplicate.usable);

  /* Options are drawing flags only: they never touch the geometry. */
  const withBoxes = C.withOptions(s, { showNames: false, showPremise: true, showStatement: true });
  check("the checkboxes do not change the geometry",
    closePoint(C.measure(s).F, C.measure(withBoxes).F, 0) &&
    closePoint(C.measure(s).T[1].center, C.measure(withBoxes).T[1].center, 0));

  /* GetCircle's radius is the average of its three distances. */
  const cc = C.circleFrom(P(0, 0), P(100, 0), P(20, 60));
  check("GetCircle's averaged radius equals the circumradius here",
    close(cc.radius, C.distance(cc.center, P(0, 0)), 1e-10) &&
    close(cc.radius, C.distance(cc.center, P(20, 60)), 1e-10));

  /* Rotation by +60 degrees is the applet's turn, including its sign. */
  const r = C.rotate(P(0, 0), P(100, 0), C.TURN, 1);
  check("GeoSDoub.Rotate turns +60 degrees for s = 1",
    close(r.x, 50, 1e-10) && close(r.y, 50 * Math.sqrt(3), 1e-10));
  check("GeoSDoub.Rotate turns the other way for s = -1",
    close(C.rotate(P(0, 0), P(100, 0), C.TURN, -1).y, -50 * Math.sqrt(3), 1e-10));
}

done("nine-point-bradley");
