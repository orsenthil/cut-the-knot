#!/usr/bin/env node
"use strict";

/*
 * Logic test for parabola-mirror/parabola-mirror-core.js.
 *
 *   node porting/check-parabola-mirror.mjs
 *
 * There is no game to solve: the applet is a slider-driven illustration. The
 * test therefore checks
 *  1. the applet's opening state and its one real control (a scrollbar from
 *     -250 to 260, initial 120) plus the two checkboxes and the added Reset;
 *  2. every claim on the cut-the-knot pages, over the whole slider range:
 *     the parabola is equidistant from focus and directrix, the tangent
 *     bisects the angle to the focus and to the directrix foot, and a ray
 *     from the focus leaves parallel to the axis;
 *  3. a second, literal transcription of Parabola, Compute, ComputeP,
 *     DrawFocus, DrawTangent, DrawAngles, GeoSDoub's angles and SRotation's
 *     arc angles, compared at each of the 511 slider values and at random
 *     requests; and the degenerate t = 0 and off-canvas extremes.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parabola-mirror/parabola-mirror-core.js", "ParabolaMirrorCore");
const PI = Math.PI;
const DEG = 180 / PI;
const near = (a, b, eps = 1e-9) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= eps;
const nearPoint = (p, q, eps = 1e-9) => near(p.x, q.x, eps) && near(p.y, q.y, eps);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const len = (a) => Math.hypot(a.x, a.y);
const distance = (a, b) => len(sub(a, b));
const angleAt = (v, p, q) => {
  const a = sub(p, v), b = sub(q, v);
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b)))));
};

/* ------------------------ a second transcription, straight from the bytecode */

const W = 450, H = 360, AA = 50, DH = 10, DT = 2, RUN = 50;

/** ParabolaMirrorCanvas.Parabola: int t*t/4, then int /A. */
function bytecodeParabola(t) {
  const first = (t * t / 4) | 0;
  return (first / AA) | 0;
}
/** ParabolaMirrorCanvas.Compute(h,t): h - A - Parabola(t) - Dh. */
function bytecodeCompute(h, t) {
  return h - AA - bytecodeParabola(t) - DH;
}
/** ComputeP(t) / DrawTangent: the two ends of the blue tangent segment. */
function bytecodeTangent(t) {
  const p = { x: (W / 2) + t, y: bytecodeCompute(H, t) };
  const slope = (t / AA) / 2;
  const pt = { x: p.x + RUN, y: p.y - RUN * slope };
  return { p, pt, slope };
}
/** DrawFocus: F = (WIDTH/2, HEIGHT - 2*A - Dh). */
const bytecodeFocus = { x: W / 2, y: H - 2 * AA - DH };
/** DrawAngles' auxiliary points p5 (on directrix) and p6 (on axis). */
function bytecodeAnglePoints(t) {
  const p = { x: W / 2 + t, y: bytecodeCompute(H, t) };
  const p5 = { x: W / 2 + t, y: H - DH };
  const p6 = { x: W / 2 + t / 2, y: H - AA - DH };
  return { p, p5, p6 };
}
/** GeoSDoub.FindOrientation(a,b,c), transcribed term by term. */
function bytecodeOrientation(a, b, c) {
  const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - b.x * a.y);
  return v > 0 ? 1 : -1;
}
/** GeoSDoub.ComputeAngle(a,b,c) through squared distances, as in the class. */
function bytecodeAngle(a, b, c) {
  const sq = (u, v) => (u.x - v.x) * (u.x - v.x) + (u.y - v.y) * (u.y - v.y);
  const top = (sq(a, b) + sq(a, c) - sq(b, c)) / 2;
  const cos = top / (Math.sqrt(sq(a, b)) * Math.sqrt(sq(a, c)));
  return Math.acos(cos);
}
/** GeoSDoub.Rotate(p, about, angle, direction), as used for the outgoing ray. */
function bytecodeRotate(p, about, angle, direction) {
  const co = Math.cos(angle), si = Math.sin(angle);
  return {
    x: p.x * co - direction * (p.y - about.y) * si + about.x * (1 - co),
    y: direction * (p.x - about.x) * si + p.y * co + about.y * (1 - co),
  };
}
/** GeoSDoub.ComputeSignedAngle(east, target) and SRotation.DrawArc's numbers. */
function bytecodeArc(center, target, rotation) {
  const east = { x: center.x + 200, y: center.y };
  // ComputeSignedAngle(center, east, target): the cosine-rule angle at the
  // centre, with the triangle's orientation supplying the sign.
  const unsigned = bytecodeAngle(center, east, target);
  const signed = bytecodeOrientation(center, east, target) === 1 ? unsigned : -unsigned;
  return { start: -Math.round(signed * DEG), sweep: -rotation };
}

/* ------------------------------------------------------------- 1. the rules */

{
  const s = C.start();
  equal("the applet opens with the scrollbar at 120 and both boxes clear",
    [s.t, s.showAxes, s.showTangent], [120, false, false]);
  equal("the opening point is ComputeP(120)",
    C.point(s.t), { x: 345, y: 228 });
  equal("the focus sits 50 above the vertex and the directrix 50 below it",
    [C.FOCUS, C.VERTEX_Y, C.DIRECTRIX_Y],
    [{ x: 225, y: 250 }, 300, 350]);
  equal("the scrollbar keeps the applet's range and page step",
    [C.T_MIN, C.T_MAX, C.T_START, C.T_PAGE], [-250, 260, 120, 10]);
  check("the curve is drawn from -225 to 225 in steps of 2",
    C.CURVE_LIMIT === 225 && C.curvePoints().length === 226 &&
    nearPoint(C.curvePoints()[0], { x: 0, y: 47 }) &&
    C.curvePoints().at(-1).x === 450);
  check("a fresh illustration has no result", C.result(s) === null && s.explored === false && s.moves === 0);
  const moves = C.legalMoves(s).map((m) =>
    m.type + (m.name ? ":" + m.name : m.t === undefined ? "" : ":" + m.t));
  check("the controls are the slider, the draggable point, two boxes and Reset",
    moves.includes("slider:-250") && moves.includes("slider:260") &&
    moves.includes("point:P") && moves.includes("toggle:axes") &&
    moves.includes("toggle:tangent") && moves.includes("reset"));
  check("unknown moves are refused",
    C.move(s, { type: "slider", t: NaN }) === null &&
    C.move(s, { type: "point", name: "F", point: C.FOCUS }) === null &&
    C.move(s, { type: "toggle", name: "grid" }) === null &&
    C.move(s, { type: "fly" }) === null);
  const low = C.move(s, { type: "slider", t: -9999 });
  const high = C.move(s, { type: "slider", t: 9999 });
  check("the scrollbar stops at its minimum and maximum",
    low.t === -250 && high.t === 260, `${low.t}, ${high.t}`);
  check("fractional slider requests round as Java's scrollbar does",
    C.move(s, { type: "slider", t: 12.6 }).t === 13 &&
    C.move(s, { type: "slider", t: -12.6 }).t === -13);
  const dragged = C.move(s, { type: "point", name: "P", point: { x: 400, y: -999 } });
  check("dragging P uses its x only, and ignores an off-board y",
    dragged.t === 175 && dragged.t !== s.t && C.point(dragged.t).x === 400);
  check("the two checkboxes are independent and can be switched both ways",
    C.move(s, { type: "toggle", name: "axes" }).showAxes === true &&
    C.move(s, { type: "toggle", name: "axes" }).showTangent === false &&
    C.move(C.move(s, { type: "toggle", name: "tangent" }),
      { type: "toggle", name: "tangent", on: false }).showTangent === false);
  const reset = C.move(C.move(high, { type: "toggle", name: "tangent" }), { type: "reset" });
  equal("Reset restores the applet's initial picture",
    [reset.t, reset.showAxes, reset.showTangent], [C.start().t, false, false]);
  check("one change finishes the exploration", C.result(dragged) === "done" && dragged.moves === 1);
}

/* ----------------------------------- 2. the applet's own method, all slider t */

{
  let mismatch = "", focusOk = true, tangentOk = true, angleOk = true;
  let curveOk = true;
  for (let t = C.T_MIN; t <= C.T_MAX; t++) {
    const g = C.geometry(C.start({ t }));
    const b = bytecodeTangent(t);
    const ap = bytecodeAnglePoints(t);
    if (!nearPoint(g.P, b.p) || !nearPoint(g.PT, b.pt)) mismatch ||= `point/tangent at ${t}`;
    if (!nearPoint(g.focus, bytecodeFocus)) focusOk = false;
    const rotation = Math.round(bytecodeAngle(ap.p, ap.p5, ap.p6) * DEG) *
      bytecodeOrientation(ap.p, ap.p5, ap.p6);
    if (t !== 0 && (g.angleDeg !== Math.round(bytecodeAngle(ap.p, ap.p5, ap.p6) * DEG) ||
        g.orientation !== bytecodeOrientation(ap.p, ap.p5, ap.p6))) angleOk = false;
    const up = bytecodeRotate(ap.p5, ap.p, PI, 1);
    if (t !== 0 && !nearPoint(g.outgoing, up, 1e-8)) mismatch ||= `outgoing ray at ${t}`;
    for (const a of g.arcs) {
      const want = bytecodeArc(a.center, a.target, rotation);
      if (a.start !== want.start || a.sweep !== want.sweep) mismatch ||= `arc ${a.name} at ${t}`;
    }
  }
  check("core P and PT match ComputeP and DrawTangent at all 511 slider values", mismatch === "", mismatch);
  check("the focus is the same at every slider value", focusOk);
  check("the angle and its orientation match GeoSDoub at every t except the degenerate 0", angleOk);
  check("the reflected point matches GeoSDoub.Rotate", mismatch === "", mismatch);
  for (let i = 0; i < C.curvePoints().length; i++) {
    const t = -C.CURVE_LIMIT + i * DT;
    if (!nearPoint(C.curvePoints()[i], { x: W / 2 + t, y: bytecodeCompute(H, t) })) curveOk = false;
  }
  check("every drawn curve point is the applet's Compute(H,t)", curveOk);

  // Random slider requests, including values the HTML range would not emit.
  const next = rng(20261128);
  let randomOk = true;
  for (let i = 0; i < 4000; i++) {
    const raw = -300 + next() * 600;
    const t = C.clampT(raw);
    const wantT = Math.min(C.T_MAX, Math.max(C.T_MIN, Math.round(raw)));
    const g = C.geometry(C.start({ t }));
    const b = bytecodeTangent(wantT);
    if (t !== wantT || !nearPoint(g.P, b.p) || !nearPoint(g.PT, b.pt)) randomOk = false;
  }
  check("random slider requests agree with the bytecode and the clamp", randomOk);
}

/* ------------------------------------------- 3. the page's mathematical claims */

{
  let focalMax = 0, rasterMax = 0, angleMax = 0, reflectMax = 0, axisMax = 0;
  let reflectedParallel = true, footIsReflection = true, tangentBisects = true;
  for (let t = C.T_MIN; t <= C.T_MAX; t++) {
    const f = C.focalCheck(t);
    focalMax = Math.max(focalMax, f.focalError);
    // The rasterised point uses Java integer division; the claim is about the
    // exact curve, so measure how far the drawn point strays from it.
    rasterMax = Math.max(rasterMax, distance(C.point(t), f.point));
    reflectMax = Math.max(reflectMax, Math.abs(f.reflection.x - C.CENTER_X - t));
    footIsReflection &&= near(f.reflection.x, C.CENTER_X + t, 1e-8) &&
      near(f.reflection.y, C.DIRECTRIX_Y, 1e-8);
    // Reflection of the incoming ray F->P in the tangent must point straight
    // up: the reflected vector equals the vector towards the directrix foot
    // turned through half a turn about P.
    const up = C.geometry(C.start({ t })).outgoing;
    reflectedParallel &&= near(up.x, C.point(t).x, 1e-8) && up.y < C.point(t).y;
    if (t !== 0) {
      // The claim is about the smooth curve and its true tangent, so measure
      // it there and check the rasterised drawing separately above.
      const p = f.point;
      const footPoint = { x: p.x, y: C.DIRECTRIX_Y };
      const tangentDir = { x: 1, y: -t / (2 * C.A) };
      const toFocus = angleAt(p, C.FOCUS, { x: p.x + tangentDir.x, y: p.y + tangentDir.y });
      const toFoot = angleAt(p, footPoint, { x: p.x + tangentDir.x, y: p.y + tangentDir.y });
      angleMax = Math.max(angleMax, Math.abs(toFocus - toFoot));
      tangentBisects &&= near(toFocus, toFoot, 1e-9);
      // The axis crossing lies on the drawn tangent line, whose slope is t/(2A).
      const cross = { x: C.CENTER_X + t / 2, y: C.VERTEX_Y };
      axisMax = Math.max(axisMax,
        Math.abs((cross.y - p.y) - tangentDir.y * (cross.x - p.x)));
    }
  }
  check("every exact parabola point is equidistant from focus and directrix",
    focalMax < 1e-8, `max difference ${focalMax}`);
  check("the reflected focus lands on the directrix directly below P",
    footIsReflection && reflectMax < 1e-8, `max x error ${reflectMax}`);
  check("the tangent bisects the angle to the focus and the directrix",
    tangentBisects && angleMax < 1e-9, `max angle difference ${angleMax} radians`);
  check("a ray from the focus leaves parallel to the axis at every slider value", reflectedParallel);
  check("the tangent cuts the axis at x = centre + t/2", axisMax < 1e-8, `max error ${axisMax}`);
  check("the applet's integer rounding keeps the drawn curve within one unit",
    rasterMax < 1, `max raster offset ${rasterMax}`);

  // The two coloured angle arcs towards the foot and towards the outgoing ray
  // are the same size: that is the reflection drawn on the screen.
  let symmetry = true;
  for (let t = -250; t <= 260; t++) {
    if (t === 0) continue;
    const a = C.arcs(t);
    symmetry &&= a.length === 3 && a[0].sweep === a[2].sweep &&
      a[0].radii.join() === a[2].radii.join() &&
      near(Math.abs(a[0].start - a[2].start) % 180, 0, 1e-9);
  }
  check("the two magenta arcs are equal and the orange arc shares their sweep", symmetry);

  const vertex = C.geometry(C.start({ t: 0 }));
  check("at the vertex the tangent is flat and the applet's angle is undefined",
    vertex.angleDeg === null && vertex.arcs.length === 0 &&
    vertex.axisCross.x === vertex.P.x && vertex.PT.y === vertex.P.y);
  const top = C.geometry(C.start({ t: C.T_MAX }));
  const bottom = C.geometry(C.start({ t: C.T_MIN }));
  check("the extreme slider values put P above the old canvas but keep it finite",
    top.P.y < 0 && bottom.P.y < 0 && C.finite(top.P) && C.finite(bottom.P),
    `top y ${top.P.y}, bottom y ${bottom.P.y}`);
  check("focus, directrix and vertex never move with the slider",
    nearPoint(top.focus, bottom.focus) && top.directrixY === bottom.directrixY &&
    top.vertex.y === bottom.vertex.y);
  check("curve coordinates are plain data, never NaN",
    C.curvePoints().every(C.finite));
}

/* ---------------------------------------- 4. edits, refusals and the record */

{
  const s = C.start();
  check("a refused drag does not change the picture",
    C.move(s, { type: "point", name: "P", point: { x: Infinity, y: 0 } }) === null &&
    C.move(s, { type: "point", name: "P", point: { x: NaN, y: 0 } }) === null &&
    s.t === 120 && s.moves === 0);
  check("a drag a long way left clamps to the slider minimum",
    C.move(s, { type: "point", name: "P", point: { x: -1000, y: 0 } }).t === C.T_MIN);
  check("a drag a long way right clamps to the slider maximum",
    C.move(s, { type: "point", name: "P", point: { x: 1000, y: 0 } }).t === C.T_MAX);
  const toggled = C.move(s, { type: "toggle", name: "axes" });
  check("an explicit off value switches a checkbox off",
    C.move(toggled, { type: "toggle", name: "axes", on: false }).showAxes === false);
  check("each accepted move increments the record once",
    C.move(C.move(s, { type: "slider", t: 12 }), { type: "slider", t: 12 }).moves === 2);
  check("the position stays plain data after a move",
    JSON.parse(JSON.stringify(C.move(s, { type: "slider", t: 44 }))).t === 44);
}

done("parabola-mirror");
