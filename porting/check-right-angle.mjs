#!/usr/bin/env node
"use strict";

/*
 * Logic test for right-angle/right-angle-core.js.
 *
 *   node porting/check-right-angle.mjs
 *
 * What is checked:
 *  1. the applet's opening picture, scroll-bar range, six checkboxes, three
 *     step buttons, messages, epsilon quirk and fold rays;
 *  2. a second, literal transcription of GeoSDoub's slope/intercept circle-line
 *     intersection, angle-based reflection, MakeOneStep, MakePhantomMove,
 *     SetAngle, Reset and CheckPointsToAdjust. It is compared with the core's
 *     vector implementation on every angle 0..189 and on a grid of starting
 *     fractions, step by step, including V, phantom, steps and messages;
 *  3. the page's claims: angle BAC' = 180° - 2f independent of the starting
 *     points (1,701 configurations), the closing-step rule for off-O starts
 *     over the whole angle range, and the equal distances of real and folded
 *     points. Where the page's n = 360/f is wrong for odd n, and where the
 *     applet stops early with "Precision error", the test says so explicitly.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("right-angle/right-angle-core.js", "RightAngleCore");
const PI = Math.PI;
const MSG = {
  closed: "Happily back where started!",
  retrace: "Attempt to retrace!",
  precision: "Precision error",
};

const sq = (p) => p.x * p.x + p.y * p.y;
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const dist = (a, b) => Math.sqrt(d2(a, b));
const gcd = (a, b) => { while (b) { const r = a % b; a = b; b = r; } return a; };
const near = (a, b, tol) =>
  a === b || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol);
const samePoint = (a, b, tol = 1e-6) => !!a && !!b && near(a.x, b.x, tol) && near(a.y, b.y, tol);
const angleAt = (v, p, q) => {
  const a = { x: p.x - v.x, y: p.y - v.y }, b = { x: q.x - v.x, y: q.y - v.y };
  const cos = (a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y) || 1);
  return Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / PI;
};
const foldedAngle = (f) => {
  let d = 180 - 2 * f;
  while (d < -180) d += 360;
  while (d > 180) d -= 360;
  return Math.abs(d);
};

/* -------------------------------- the applet's methods, transcribed literally */

/** GeoSDoub.ComputeAngle(a,b,c) — the angle at the FIRST argument. */
function jAngle(a, b, c) {
  return Math.acos((d2(a, b) + d2(a, c) - d2(b, c)) / (2 * dist(a, b) * dist(a, c)));
}
/** GeoSDoub.FindOrientation(a,b,c), whose bytecode uses this exact expression. */
function jOrientation(a, b, c) {
  return c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y > 0 ? 1 : -1;
}
/** GeoSDoub.Rotate(centre, p, angle, sign). */
function jRotate(centre, p, angle, sign) {
  const co = Math.cos(angle), si = Math.sin(angle);
  return {
    x: centre.x + co * (p.x - centre.x) - sign * si * (p.y - centre.y),
    y: centre.y + sign * si * (p.x - centre.x) + co * (p.y - centre.y),
  };
}
/** GeoSDoub.ReflectPointInLine(P,O,A): rotate P about A by twice angle APO. */
function jReflect(p, o, a) {
  return jRotate(a, p, 2 * jAngle(a, p, o), jOrientation(a, p, o));
}
const jExtend = (a, b, t) => ({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });

/** GeoSDoub.Intersect(DoubCircle,DoubLine): IntersectX or IntersectY, verbatim. */
function jCircleLine(circle, line) {
  const m1 = line[0], m2 = line[1];
  if (Math.abs(m1.y - m2.y) > 1) {
    const k = (m1.x - m2.x) / (m1.y - m2.y);
    const b = m2.x - k * m2.y;
    const B = k * (b - circle.x) - circle.y;
    const Cc = circle.y * circle.y + (b - circle.x) * (b - circle.x) - circle.r * circle.r;
    const D = B * B - (1 + k * k) * Cc;
    if (D < 0) return null;
    const s = Math.sqrt(D);
    const y1 = (-B + s) / (1 + k * k), y2 = (-B - s) / (1 + k * k);
    return [{ x: k * y1 + b, y: y1 }, { x: k * y2 + b, y: y2 }];
  }
  if (Math.abs(m1.x - m2.x) > 1) {
    const k = (m1.y - m2.y) / (m1.x - m2.x);
    const b = m2.y - k * m2.x;
    const B = k * (b - circle.y) - circle.x;
    const Cc = circle.x * circle.x + (b - circle.y) * (b - circle.y) - circle.r * circle.r;
    const D = B * B - (1 + k * k) * Cc;
    if (D < 0) return null;
    const s = Math.sqrt(D);
    const x1 = (-B + s) / (1 + k * k), x2 = (-B - s) / (1 + k * k);
    return [{ x: x1, y: k * x1 + b }, { x: x2, y: k * x2 + b }];
  }
  return null;
}

/** GeoSDoub.Other(): return the intersection that is not the previous point. */
function jOther(hits, previous, epsilon) {
  if (!hits || hits.length < 2) return null;
  if (dist(hits[0], previous) < epsilon) {
    return dist(hits[1], previous) > epsilon ? hits[1] : null;
  }
  return dist(hits[0], previous) > epsilon ? hits[0] : null;
}

function jEpsilon(angle) {
  return angle % 2 === 0 && angle % 4 === 0 && angle % 3 === 0 &&
    angle % 9 === 0 && angle % 5 === 0 ? 1 : 1e-4;
}
function jInit(angle, tC, tD, width, height) {
  const O = { x: width / 2, y: height / 2 };
  const A = { x: 20, y: height / 2 };
  let B = { x: width / 2, y: 20 };
  const rotated = jRotate(O, A, angle * PI / 180, jOrientation(O, A, B));
  B = rotated;
  const s = {
    O, A, B, tC, tD,
    C: jExtend(O, A, tC), D: jExtend(O, B, tD),
    angle, V: [], Ph: [], Step: 0, Steps: 0, eps: jEpsilon(angle), announce: null,
    lines: [[A, O], [B, O]],
  };
  return s;
}
/** RightAngleCanvas.Reset(): clearing the walk and recomputing epsilon. */
function jReset(s) {
  s.Steps = 0; s.V = []; s.Ph = []; s.announce = null; s.eps = jEpsilon(s.angle);
}
function jSetAngle(s, deg) {
  const sign = jOrientation(s.O, s.A, s.B);
  const r = jRotate(s.O, s.A, deg * PI / 180, sign);
  s.B.x = r.x; s.B.y = r.y;
  s.D.x = s.O.x + s.tD * (s.B.x - s.O.x);
  s.D.y = s.O.y + s.tD * (s.B.y - s.O.y);
  s.angle = deg;
  jReset(s);
}
function jPhantomMove(s) {
  const Ph = s.Ph, n = Ph.length;
  if (n < 3) return;
  const p2 = Ph[n - 2], p3 = Ph[n - 1];
  const hits = jCircleLine({ x: p3.x, y: p3.y, r: s.Step },
    dist(s.O, p2) < 1
      ? [s.O, jExtend(s.O, p2, 1000)]
      : [s.O, p2]);
  if (!hits) { s.announce = MSG.precision; return; }
  const q = jOther(hits, p2, s.eps);
  if (!q) return; // the applet would dereference null; no sweep configuration gets here
  let r = jReflect(q, s.O, p3);
  if (!r || !Number.isFinite(r.x) || !Number.isFinite(r.y)) r = q;
  Ph.push(r);
}
function jCommit(s, q, centre) {
  s.V.push(q);
  if (s.V.length === 3) s.Ph.push(jReflect(q, s.O, centre));
  else jPhantomMove(s);
  s.Steps++;
}
/** RightAngleCanvas.MakeOneStep(). */
function jStep(s) {
  if (s.announce !== null) return false;
  if (s.V.length === 0) {
    s.V.push(s.C, s.D); s.Ph.push(s.C, s.D); s.Steps++;
    s.Step = dist(s.C, s.D);
    return true;
  }
  const parity = s.V.length % 2;
  const p2 = s.V[s.V.length - 1], p3 = s.V[s.V.length - 2];
  const hits = jCircleLine({ x: p2.x, y: p2.y, r: s.Step }, s.lines[parity]);
  const q = jOther(hits, p3, s.eps);
  if (q && dist(q, s.C) > s.eps) jCommit(s, q, p2);
  else if (q) { jCommit(s, q, p2); s.announce = MSG.closed; }
  else s.announce = MSG.retrace;
  return s.announce === null;
}
/** CheckPointsToAdjust() plus mousePressed()'s unconditional Reset(). */
function jDrag(s, name, point) {
  jReset(s);
  const proportion = (o, p, q) => {
    const den = d2(q, o);
    return den < 0.1 ? 0 : ((p.x - o.x) * (q.x - o.x) + (p.y - o.y) * (q.y - o.y)) / den;
  };
  const settle = (p, o, q, t) => { p.x = o.x + t * (q.x - o.x); p.y = o.y + t * (q.y - o.y); };
  if (name === "C") { s.tC = proportion(s.O, point, s.A); settle(s.C, s.O, s.A, s.tC); }
  else if (name === "D") { s.tD = proportion(s.O, point, s.B); settle(s.D, s.O, s.B, s.tD); }
  else if (name === "O") {
    s.O = { x: point.x, y: point.y };
    s.lines = [[s.A, s.O], [s.B, s.O]];
    settle(s.C, s.O, s.A, s.tC); settle(s.D, s.O, s.B, s.tD);
  } else if (name === "A") { s.A = { x: point.x, y: point.y }; settle(s.C, s.O, s.A, s.tC); }
  else if (name === "B") { s.B = { x: point.x, y: point.y }; settle(s.D, s.O, s.B, s.tD); }
  return s;
}

/* ------------------------------------------------------------ 1. the applet */

{
  const s = C.start();
  const t = jInit(60, 0.4, 0.3, 400, 300);
  check("opening O, A, B, C, D are init()'s points after SetAngle(60)",
    C.WIDTH === 400 && C.HEIGHT === 300 && s.angle === 60 &&
    ["O", "A", "B", "C", "D"].every((n) => samePoint(s[n], t[n], 1e-9)) &&
    Math.abs(s.B.x - 110) < 1e-9 && Math.abs(s.B.y + 5.88457268119896) < 1e-9);
  check("tC and tD are the applet's 0.4 and 0.3, and the walk starts empty",
    s.tC === 0.4 && s.tD === 0.3 && s.steps === 0 && s.V.length === 0 &&
    s.phantom.length === 0 && s.message === null && C.result(s) === null);
}
{
  check("the scroll bar really runs 0..189 and opens at 60 (the page says 0..179)",
    C.ANGLE_MIN === 0 && C.ANGLE_MAX === 189 && C.ANGLE_START === 60);
  check("all six Show checkboxes start off, as in RightAnglePanel",
    C.TOGGLES.length === 6 && C.TOGGLES.every((k) => !C.start()["show" + k[0].toUpperCase() + k.slice(1)]));
  equal("the three step buttons are One step, Three steps and Ten steps",
    [C.STOPS.one, C.STOPS.three, C.STOPS.ten], [1, 3, 10]);
  let epsOK = true, foldOK = true;
  for (let a = 0; a <= 189; a++) {
    const s = C.setAngle(C.start(), a);
    if (s.epsilon !== jEpsilon(a)) epsOK = false;
    const d = gcd(180, a);
    const expected = d <= 1 ? 0 : 180 / d;
    if (C.folds(s).length !== expected) foldOK = false;
  }
  check("Reset's epsilon rule matches the bytecode at every angle (1 only at multiples of 180)", epsOK);
  check("ComputeFolds draws 180/gcd(180,f) rays, or none when gcd is 1", foldOK);
  check("slider changes outside 0..189 clamp, and non-integers round",
    C.setAngle(C.start(), -9).angle === 0 && C.setAngle(C.start(), 999).angle === 189 &&
    C.setAngle(C.start(), 60.4).angle === 60);
}
{
  const s = C.start();
  check("unknown moves, unknown handles and toggles are refused",
    C.move(s, null) === null && C.move(s, { type: "nonsense" }) === null &&
    C.move(s, { type: "drag", name: "X", point: s.O }) === null &&
    C.move(s, { type: "drag", name: "C", point: { x: NaN, y: 0 } }) === null &&
    C.move(s, { type: "toggle", key: "nope" }) === null &&
    C.move(s, { type: "step", count: 99 }) === null);
  const toggled = C.move(s, { type: "toggle", key: "phantomLines" });
  check("a Show toggle changes only that option and does not clear the walk",
    toggled.showPhantomLines === true && !toggled.showFolds && toggled.steps === 0);
  check("Reset clears V, phantom, steps and the message but keeps the angle and options",
    C.move(C.advance(C.start(), 3), { type: "reset" }).steps === 0 &&
    C.move(C.advance(C.start(), 3), { type: "reset" }).V.length === 0 &&
    C.move(C.setAngle(toggled, 45), { type: "reset" }).showPhantomLines === true);
}

/* --------------------------------- 2. second transcription, whole angle range */

{
  let maxDiff = 0, mismatches = 0, compared = 0;
  const configs = [];
  for (let a = 0; a <= 189; a++) configs.push([a, 0.4, 0.3]);
  for (const a of [0, 15, 20, 45, 60, 90, 120, 144, 180, 189]) {
    for (const tc of [0.05, 0.25, 0.6, 0.9]) {
      for (const td of [0.1, 0.35, 0.7]) configs.push([a, tc, td]);
    }
  }
  for (const [angle, tc, td] of configs) {
    let core = C.start({ angle, tC: tc, tD: td });
    const javaState = jInit(angle, tc, td, 400, 300);
    for (const n of ["O", "A", "B", "C", "D"]) {
      if (!samePoint(core[n], javaState[n], 1e-7)) mismatches++;
    }
    for (let i = 0; i < 40; i++) {
      core = C.step(core);
      jStep(javaState);
      compared++;
      if (core.steps !== javaState.Steps || core.message !== javaState.announce ||
          core.V.length !== javaState.V.length || core.phantom.length !== javaState.Ph.length) {
        mismatches++;
        continue;
      }
      if (!near(core.stepLength, javaState.Step, 1e-7)) mismatches++;
      for (const [u, v] of [...core.V.map((p, k) => [p, javaState.V[k]]),
        ...core.phantom.map((p, k) => [p, javaState.Ph[k]])]) {
        const scale = Math.max(1, Math.abs(u.x), Math.abs(u.y), Math.abs(v.x), Math.abs(v.y));
        const relative = dist(u, v) / scale; // 1 ppm, even after the walk runs off the board
        if (relative > 1e-5) mismatches++;
        else maxDiff = Math.max(maxDiff, relative);
      }
      if (core.message !== null) break;
    }
  }
  check("core matches the literal bytecode transcription step by step on 310 configurations",
    mismatches === 0, `${mismatches} mismatches in ${compared} steps`);
  check("the two independent geometries agree to 10 ppm", maxDiff < 1e-5,
    `largest difference ${maxDiff}`);
}
{
  let bad = 0;
  let pairs = 0;
  for (const angle of [0, 1, 30, 45, 60, 90, 120, 180, 189, -5, 999]) {
    let core = C.start();
    const javaState = jInit(60, 0.4, 0.3, 400, 300);
    for (const deg of [angle, 20, 189, 0]) {
      core = C.setAngle(core, deg);
      jSetAngle(javaState, Math.max(0, Math.min(189, Math.round(deg))));
      pairs++;
      if (!["O", "A", "B", "C", "D"].every((n) => samePoint(core[n], javaState[n], 1e-7)) ||
          core.angle !== javaState.angle || core.steps !== javaState.Steps) bad++;
    }
  }
  check("repeated scroll-bar moves, including past 180°, agree with SetAngle", bad === 0,
    `${bad} of ${pairs} angle changes differed`);
}
{
  let bad = 0, cases = 0;
  const points = {
    O: { x: 210, y: 140 }, A: { x: 30, y: 170 }, B: { x: 250, y: 60 },
    C: { x: 150, y: 120 }, D: { x: 240, y: 180 },
  };
  for (const angle of [0, 60, 90, 180, 189]) {
    for (const name of C.HANDLES) {
      let core = C.advance(C.start({ angle }), 3);
      const javaState = jInit(angle, 0.4, 0.3, 400, 300);
      jStep(javaState); jStep(javaState); jStep(javaState);
      const got = C.drag(core, name, points[name]);
      jDrag(javaState, name, points[name]);
      cases++;
      if (!got || got.steps !== javaState.Steps || got.message !== javaState.announce ||
          !["O", "A", "B", "C", "D"].every((n) => samePoint(got[n], javaState[n], 1e-7)) ||
          !near(got.tC, javaState.tC, 1e-9) || !near(got.tD, javaState.tD, 1e-9)) bad++;
      if (name === "C" && !near(C.dist(got.O, got.C), C.dist(got.O, got.A) * Math.abs(got.tC), 1e-7)) bad++;
      if (name === "D" && !near(C.dist(got.O, got.D), C.dist(got.O, got.B) * Math.abs(got.tD), 1e-7)) bad++;
    }
  }
  check("all five drags follow CheckPointsToAdjust and Reset in the bytecode", bad === 0,
    `${bad} of ${cases} drags differed`);
  check("a drag marks the illustration explored, so the page can say done",
    C.result(C.drag(C.start(), "A", { x: 40, y: 150 })) === "done");
}

/* --------------------------------------------------------- 3. the page's claims */

{
  let worst = 0, checkedCases = 0, skipped = 0;
  for (let f = 1; f <= 189; f++) {
    for (const tc of [0.1, 0.4, 0.7]) {
      for (const td of [0.2, 0.3, 0.6]) {
        let s = C.start({ angle: f, tC: tc, tD: td });
        s = C.step(s); s = C.step(s);
        if (!s.phantom[2]) { skipped++; continue; }
        // Mapping to the page's labels: A = the second starting point,
        // B = the first, C = the new point on B's line, C' = its fold.
        const err = Math.abs(angleAt(s.V[1], s.V[0], s.phantom[2]) - foldedAngle(f));
        worst = Math.max(worst, err);
        checkedCases++;
      }
    }
  }
  check("angle BAC' = |180° - 2f| for 1,700 starts, independent of alpha",
    checkedCases >= 1699 && worst < 1e-6,
    `${checkedCases} cases, ${skipped} degenerate, worst error ${worst}`);
  check("the applet's name fits: BAC' is 90° exactly at f = 45°",
    Math.abs(foldedAngle(45) - 90) < 1e-12);
}
{
  const counts = { closed: 0, precision: 0, running: 0, wrong: 0 };
  const closedAt = new Map();
  for (let f = 0; f <= 189; f++) {
    let s = C.start({ angle: f });
    for (let i = 0; i < 400 && s.message === null; i++) s = C.step(s);
    const m = f === 0 ? 0 : 360 / gcd(360, f);
    const predicted = m % 2 === 0 ? m : 2 * m;
    if (s.message === MSG.closed) {
      counts.closed++;
      closedAt.set(f, s.steps);
      if (f !== 0 && s.steps !== predicted) counts.wrong++;
    } else if (s.message === MSG.precision) counts.precision++;
    else counts.running++;
  }
  check("off-O closing is the smallest even n with n·f a multiple of 360°",
    counts.wrong === 0 && closedAt.size === counts.closed && counts.closed >= 170,
    JSON.stringify(counts));
  check("the sweep found the page's case and the corrected odd-n case",
    closedAt.get(45) === 8 && closedAt.get(40) === 18 && closedAt.get(60) === 6);
  check("the page's n = 360/f fails when n is odd (f = 40 gives 18 steps, not 9)",
    closedAt.get(40) === 18 && closedAt.get(72) === 10 && closedAt.get(20) === 18);
  check("floating point really does stop some walks early with Precision error",
    counts.precision >= 10 && counts.precision <= 20, JSON.stringify(counts));
}
{
  let maxDiff = 0;
  for (let f = 0; f <= 189; f++) {
    let s = C.start({ angle: f });
    for (let i = 0; i < 12 && s.message === null; i++) {
      s = C.step(s);
      for (let k = 2; k < Math.min(s.V.length, s.phantom.length); k++) {
        maxDiff = Math.max(maxDiff,
          Math.abs(C.dist(s.O, s.V[k]) - C.dist(s.O, s.phantom[k])));
      }
    }
  }
  check("each folded point stays the same distance from O as its real point",
    maxDiff < 1e-7, `largest difference ${maxDiff}`);
}
{
  const precision = C.start({ angle: 0 });
  let s = precision;
  while (s.message === null) s = C.step(s);
  check("angle 0 ends with the applet's own Precision error message",
    s.message === MSG.precision && s.steps === 6);
  const retrace = C.advance(C.start({ angle: 180, tD: -0.4 }), 3);
  check("a zero-length step ends with Attempt to retrace!",
    retrace.message === MSG.retrace && retrace.steps === 1);
  const closed = C.advance(C.start({ angle: 60 }), 3);
  check("Ten steps stops when the walk returns, with Happily back where started!",
    C.advance(C.start({ angle: 60 }), 10).steps === 6 &&
    C.advance(C.start({ angle: 60 }), 10).message === MSG.closed &&
    closed.message === null);
  check("the original position is never mutated by a step or a drag",
    C.start().V.length === 0 && C.start().steps === 0 &&
    C.start().C.x === 128 && Math.abs(C.start().B.x - 110) < 1e-9);
}

done("right-angle");
