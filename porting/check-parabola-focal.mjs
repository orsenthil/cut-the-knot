#!/usr/bin/env node
"use strict";

/*
 * Logic test for parabola-focal/parabola-focal-core.js.
 *
 *   node porting/check-parabola-focal.mjs
 *
 * Three things are checked:
 *  1. the applet's opening state and its one slider (all 511 values), its six
 *     switches and the added reset;
 *  2. the cut-the-knot page's claims, tested exhaustively where the slider
 *     range allows: focal equidistance, the equal tangent angles, the
 *     perpendicular-bisector tangent, the focus side of the tangent, and
 *     BB' < BA' for every other point of the curve;
 *  3. a second transcription of the applet's Parabola, Compute, ComputeP,
 *     DrawFocus, DrawDirectrix, DrawTangent, DrawParabola, ComputeAngle and
 *     FindOrientation, compared with the core for every slider value.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parabola-focal/parabola-focal-core.js", "ParabolaFocalCore");

/* ------------------------------- a second transcription of the applet's code */

// ParabolaFocalCanvas fields; ParabolaFocalPanel's Scrollbar(0,50,10,-250,260).
const W = 400, H = 300, A = 50, DH = 10, DT = 2;

/** ParabolaFocalCanvas.Parabola(int): t*t/4/A with Java integer division. */
function appletParabola(t) {
  return Math.trunc(Math.trunc((t * t) / 4) / A);
}

/** ParabolaFocalCanvas.Compute(int height, int t). */
function appletCompute(height, t) {
  return height - A - appletParabola(t) - DH;
}

/** ComputeP(int): the slider moves P onto the rounded curve. */
function appletP(t) {
  return { x: W / 2 + t, y: appletCompute(H, t) };
}

/** DrawFocus(): the focus the applet always computes. */
function appletFocus() {
  return { x: W / 2, y: H - 2 * A - DH, r: 3 };
}

/** DrawDirectrix(): A' and T, with T the midpoint of F and A'. */
function appletDirectrix(t) {
  const F = appletFocus(), P = appletP(t);
  const AP = { x: P.x, y: H - DH };
  const T = { x: (F.x + AP.x) / 2, y: (F.y + AP.y) / 2 };
  return { AP, T, lineY: H - DH };
}

/** DrawTangent(): PT 50 units to the right of A, with slope -t/(2A). */
function appletTangent(t) {
  const P = appletP(t);
  const slope = t / A / 2;
  return { P, PT: { x: P.x + 50, y: P.y - 50 * slope }, slope: -slope };
}

/** DrawParabola(): a polyline from -reach to +reach in steps of Dt. */
function appletCurve() {
  const reach = Math.min(W / 2, Math.round(Math.sqrt(4 * A * (H - A))) + 1);
  const pts = [];
  for (let x = -reach; x <= reach; x += DT) pts.push({ x: W / 2 + x, y: appletCompute(H, x) });
  return pts;
}

/** GeoSDoub.ComputeAngle: (d(p,q)+d(p,r)-d(q,r)) / (2 d(p,q) d(p,r)). */
function appletAngle(p, q, r) {
  const sq = (u, v) => (u.x - v.x) ** 2 + (u.y - v.y) ** 2;
  const d = (u, v) => Math.sqrt(sq(u, v));
  const cos = (sq(p, q) + sq(p, r) - sq(q, r)) / (2 * d(p, q) * d(p, r));
  return Math.round((Math.acos(cos) * 180) / Math.PI);
}

/** GeoSDoub.FindOrientation(p,q,r): r.x(p.y-q.y) + r.y(q.x-p.x) + p.x q.y - q.x p.y. */
function appletOrientation(p, q, r) {
  const area = r.x * (p.y - q.y) + r.y * (q.x - p.x) + p.x * q.y - q.x * p.y;
  return area > 0 ? 1 : -1;
}

const near = (p, q, tol = 1e-9) =>
  Number.isFinite(p.x) && Number.isFinite(q.x) &&
  Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;

const everyT = [];
for (let t = C.T_MIN; t <= C.T_MAX; t++) everyT.push(t);

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("the scrollbar starts at 50, with all six Show switches off",
    [s.t, ...C.TOGGLES.map((n) => s[n])], [50, false, false, false, false, false, false]);
  check("the opening point A sits on the rounded curve at x = W/2 + 50",
    near(C.compute(s).P, appletP(50)) && C.compute(s).P.x === 250);
  check("a fresh picture has no result yet", C.result(s) === null && s.moves === 0 && !s.explored);
  equal("the slider, drag, six switches and reset are the available moves",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : m.name ? ":" + m.name : "")),
    ["slider", "point:A", "toggle:names", "toggle:focus", "toggle:axes",
      "toggle:directrix", "toggle:tangent", "toggle:statement", "reset"]);
  check("out-of-range slider values and unknown switches are refused",
    C.move(s, { type: "slider", t: -251 }) === null &&
    C.move(s, { type: "slider", t: 261 }) === null &&
    C.move(s, { type: "slider", t: 50.5 }) === null &&
    C.move(s, { type: "toggle", name: "grids", value: true }) === null &&
    C.move(s, { type: "point", name: "F", point: { x: 200, y: 190 } }) === null);
  const slid = C.move(s, { type: "slider", t: -250 });
  check("moving the slider to its minimum puts A at x = -50 and sets done",
    slid && slid.t === -250 && near(C.compute(slid).P, { x: -50, y: H - A - 312 - DH }) &&
    slid.moves === 1 && C.result(slid) === "done");
  const high = C.move(slid, { type: "slider", t: 260 });
  const dragged = C.move(high, { type: "point", name: "A", point: { x: 323.4, y: 42 } });
  check("dragging A uses its x as a slider value and ignores its y",
    dragged && dragged.t === 123 && near(C.compute(dragged).P, appletP(123)));
  const dragFar = C.move(s, { type: "point", name: "A", point: { x: 9999, y: 0 } });
  check("a pointer past the right edge clamps to the slider maximum",
    dragFar && dragFar.t === 260 && C.sliderFromPoint({ x: -9999, y: 0 }) === -250);
  check("a non-finite pointer is refused", C.move(s, { type: "point", name: "A", point: { x: NaN, y: 0 } }) === null);
  const switched = C.move(dragged, { type: "toggle", name: "statement", value: true });
  const g = C.compute(switched);
  check("switches change only what is shown, never the geometry",
    switched.statement && !switched.axes && near(g.P, C.compute(dragged).P) &&
    near(g.focus, C.compute(dragged).focus) && g.show.statement && !g.show.axes);
  const reset = C.move(switched, { type: "reset" });
  check("reset restores t = 50 and keeps the Show switches",
    reset && reset.t === 50 && reset.statement && !reset.axes &&
    reset.explored && reset.moves === 5);
}

/* ------------------------------------------- 2. every case, where it is small */

{
  let parabolaMismatch = 0, pMismatch = 0;
  for (const t of everyT) {
    if (C.parabola(t) !== appletParabola(t)) parabolaMismatch++;
    if (!near(C.compute(C.start({ t })).P, appletP(t))) pMismatch++;
  }
  check("Parabola(t) matches Java trunc(t*t/4/A) for all 511 slider values", parabolaMismatch === 0);
  check("ComputeP(t) puts A at the applet's pixel for all 511 values", pMismatch === 0);

  const s = C.start();
  const g = C.compute(s);
  check("DrawFocus's F matches the core at every slider value",
    everyT.every((t) => near(C.compute(C.start({ t })).focus, appletFocus())));
  const dr = appletDirectrix(s.t);
  check("DrawDirectrix's A' and T match the midpoint of F and A'",
    near(g.AP, dr.AP) && near(g.T, dr.T) && g.directrixY === dr.lineY &&
    everyT.every((t) => near(C.compute(C.start({ t })).AP, appletDirectrix(t).AP) &&
      near(C.compute(C.start({ t })).T, appletDirectrix(t).T)));

  let tangentMismatch = 0;
  for (const t of everyT) {
    const want = appletTangent(t), got = C.compute(C.start({ t }));
    if (!near(got.PT, want.PT) || Math.abs(got.slope - want.slope) > 1e-12) tangentMismatch++;
  }
  check("DrawTangent's PT and slope match the applet for all 511 values", tangentMismatch === 0);

  const curve = C.compute(s).curve;
  check("DrawParabola's vertex list matches the applet's rounded polyline",
    curve.length === appletCurve().length &&
    curve.every((p, i) => near(p, appletCurve()[i])));

  let angleMismatch = 0, orientMismatch = 0;
  for (const t of everyT) {
    const { P, AP, T } = C.compute(C.start({ t }));
    if (t !== 0 && Math.round(C.angleDeg(P, AP, T)) !== appletAngle(P, AP, T)) angleMismatch++;
    if (C.orientation(P, AP, T) !== appletOrientation(P, AP, T)) orientMismatch++;
  }
  check("the statement's angle matches GeoSDoub.ComputeAngle (except t=0)", angleMismatch === 0);
  check("the arc orientation matches GeoSDoub.FindOrientation at every t", orientMismatch === 0);
  check("t = 0 is guarded instead of dividing by zero",
    Number.isNaN(C.compute(C.start({ t: 0 })).angleDeg) &&
    C.orientation(C.compute(C.start({ t: 0 })).P,
      C.compute(C.start({ t: 0 })).AP, C.compute(C.start({ t: 0 })).T) === -1);
}

/* ------------------------------------ 3. the page's claims, across the range */

{
  let distanceErr = 0, pixelErr = 0, angleErr = 0, bisectorErr = 0, perpErr = 0, midErr = 0;
  for (const t of everyT) {
    const i = C.ideal(t), g = C.compute(C.start({ t }));
    distanceErr = Math.max(distanceErr, i.equidistanceError);
    pixelErr = Math.max(pixelErr, Math.abs(C.dist(g.P, g.focus) - C.dist(g.P, g.AP)));
    angleErr = Math.max(angleErr, i.angleErrorDeg);
    bisectorErr = Math.max(bisectorErr, i.bisectorErrorDeg);
    perpErr = Math.max(perpErr, Math.abs(i.perpendicularDot));
    midErr = Math.max(midErr, Math.abs(i.tangentAtMidpoint));
  }
  check("the focal definition holds exactly: AF = AA' on the exact curve", distanceErr < 1e-9);
  check("the applet's pixel-rounded drawing keeps AF = AA' within two units", pixelErr < 2.0000001);
  check("the tangent makes equal angles with AF and AA' at every t", angleErr < 1e-9);
  check("AT is the perpendicular bisector of FA' at every t", bisectorErr < 1e-9 && midErr < 1e-9);
  check("FA' is perpendicular to the tangent direction at every t", perpErr < 1e-9);

  // The tangent's focus side, checked for every slider value and every point
  // of a 2-unit lattice along the whole drawn width.
  let wrongSide = 0, badEqual = 0;
  const latticeU = [];
  for (let u = C.T_MIN; u <= C.T_MAX; u += 2) latticeU.push(u);
  for (const t of everyT) {
    const i = C.ideal(t);
    if (!(i.focusSide < 0)) badEqual++;
    for (const u of latticeU) {
      const side = i.side(u);
      if (u === t ? Math.abs(side) > 1e-9 : side > 1e-9) wrongSide++;
    }
    for (const u of [t - 0.25, t + 0.25, t - 1e-4, t + 1e-4]) {
      if (i.side(u) > 1e-9) wrongSide++;
    }
  }
  check("the focus is always on the same side of the tangent", badEqual === 0);
  check("every other point of the curve is on the focus side of the tangent", wrongSide === 0);

  // The page's proof uses BB' (shortest segment to the directrix) and BA'.
  let shortFailures = 0;
  for (const t of everyT) {
    const AP = C.ideal(t).AP;
    for (let u = C.T_MIN; u <= C.T_MAX; u += 10) {
      if (u === t) continue;
      const B = { x: u, y: C.idealY(u) };
      const BBp = H - DH - B.y;
      const FB = C.dist(B, C.ideal(t).F);
      const BAp = C.dist(B, AP);
      if (!(BBp > 0) || Math.abs(FB - BBp) > 1e-9 || !(BBp < BAp)) shortFailures++;
    }
  }
  check("BB' < BA' and FB = BB' for every other lattice point of the curve", shortFailures === 0);

  const next = rng(74201);
  let randomErr = 0;
  for (let k = 0; k < 4000; k++) {
    const t = C.T_MIN + Math.floor(next() * (C.T_MAX - C.T_MIN + 1));
    const i = C.ideal(t);
    randomErr = Math.max(randomErr, i.equidistanceError, i.angleErrorDeg,
      i.bisectorErrorDeg, Math.abs(i.perpendicularDot));
  }
  check("4,000 random slider values also satisfy the focal claims", randomErr < 1e-9);
}

done("parabola-focal");
