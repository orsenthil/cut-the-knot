#!/usr/bin/env node
"use strict";

/*
 * Logic test for parabolic-mirror/parabolic-mirror-core.js.
 *
 *   node porting/check-parabolic-mirror.mjs
 *
 * Four things are checked:
 *  1. the applet's own drawing, transcribed a second time from the bytecode:
 *     Parabola, Compute/a, DrawParabola, DrawFocus, DrawRays and SetN, compared
 *     over N = 0..60 and several board sizes/focal parameters;
 *  2. the cut-the-knot page's claim, exhaustively: light from the focus of the
 *     drawn parabola reflects parallel to the axis (and, in reverse, parallel
 *     light passes through the focus) for every sampled point at every A and
 *     Dh tested;
 *  3. the discrepancy between the page and the old Java illustration: its red
 *     dot is at the dish's rim, 150 board units from the focus of the curve it
 *     draws, so rays from that dot are not parallel;
 *  4. the controls, their ranges, refused moves, plain-data positions and the
 *     "done" result of an explored illustration.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parabolic-mirror/parabolic-mirror-core.js", "ParabolicMirrorCore");

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = 1e-9) => near(p.x, q.x, tol) && near(p.y, q.y, tol);
const sameSegment = (a, b) =>
  nearPoint(a.from, b.from) && nearPoint(a.to, b.to);

/* ----------------------- a second transcription of the applet's own methods */

/** ParabolicMirrorCanvas.SetN(int): Dn = Math.max(4.0, (W/2)/N). */
function appletSetN(N, W) {
  return Math.max(4.0, (W / 2) / N);
}

/** ParabolicMirrorCanvas.Parabola(D) = x*x/4.0/A. */
function appletParabola(x, A) {
  return (x * x) / 4 / A;
}

/** ParabolicMirrorCanvas.Compute(int, D) = (t-A) - Parabola(x) - Dh. */
function appletCompute(t, x, A, Dh) {
  return t - A - appletParabola(x, A) - Dh;
}

/** ParabolicMirrorCanvas.a(D) = Math.round(D). */
function appletA(v) {
  return Math.round(v);
}

/** ParabolicMirrorCanvas.DrawParabola: one drawLine per step from -L to +L. */
function appletDrawParabola(W, H, A, Dt, Dh) {
  const half = W / 2;
  const reach = Math.round(Math.sqrt(4 * A * (H - A))) + 1;
  const L = Math.min(half, reach);
  const lines = [];
  let x1 = half - L;
  let y1 = appletA(appletCompute(H, -L, A, Dh));
  for (let t = -L + Dt; t <= L; t += Dt) {
    const x2 = half + t;
    const y2 = appletA(appletCompute(H, t, A, Dh));
    lines.push([x1, y1, x2, y2]);
    x1 = x2;
    y1 = y2;
  }
  return lines;
}

/** DrawFocus: F = (W/2, H/2 - 2*A - Dh), rounded for the fillOval. */
function appletDrawFocus(W, H, A, Dh) {
  return { x: W / 2, y: appletA(H / 2 - 2 * A - Dh) };
}

/** DrawRays: light-gray incident pairs, then the vertical foreground rays. */
function appletDrawRays(N, W, H, A, Dh) {
  const half = W / 2;
  const Dn = appletSetN(N, W);
  const src = appletDrawFocus(W, H, A, Dh);
  const incident = [];
  const outgoing = [];
  if (N === 0) return { incident, outgoing, central: null };
  for (let i = 1; i < N; i++) {
    const y = appletA(appletCompute(H, i * Dn, A, Dh));
    const xr = appletA(half + i * Dn);
    const xl = appletA(2 * half - xr);
    incident.push([src.x, src.y, xr, y], [src.x, src.y, xl, y]);
  }
  for (let i = 0; i < N; i++) {
    if (i === 0) outgoing.push([src.x, src.y, half, 0]);
    else {
      const y = appletA(appletCompute(H, i * Dn, A, Dh));
      const xr = appletA(half + i * Dn);
      const xl = appletA(2 * half - xr);
      outgoing.push([xr, y, xr, 0], [xl, y, xl, 0]);
    }
  }
  return { incident, outgoing, central: outgoing[0] };
}

/** Independent reflection law: tangent from two nearby drawn curve points. */
function numericReflection(W, H, A, Dh, t, src) {
  const y = (x) => H - A - (x * x) / (4 * A) - Dh;
  const p = { x: W / 2 + t, y: y(t) };
  const e = 1e-5;
  const u = { x: 2 * e, y: -(y(t + e) - y(t - e)) }; // y up, unlike the screen
  const d = { x: p.x - src.x, y: src.y - p.y };
  const k = (2 * (d.x * u.x + d.y * u.y)) / (u.x * u.x + u.y * u.y);
  return { x: k * u.x - d.x, y: k * u.y - d.y };
}

/* ------------------------------------------------------- 1. the opening view */

{
  const s = C.start();
  equal("the applet's defaults are N=5, A=50, Dt=2, Dh=0 on a 400x300 board",
    [s.W, s.H, s.A, s.Dt, s.Dh, s.N], [400, 300, 50, 2, 0, 5]);
  equal("the sampled ray spacing is Dn = max(4, (W/2)/N) = 40", C.spacing(s), 40);
  equal("the curve runs from x=0 to x=400 at y=50 with its vertex at (200,250)",
    [C.curve(s)[0], C.curve(s)[C.curve(s).length - 1],
      C.curve(s).find((p) => p.x === 200)],
    [{ x: 0, y: 50 }, { x: 400, y: 50 }, { x: 200, y: 250 }]);
  equal("the old red dot is the applet's DrawFocus position (200,50)",
    C.originalSource(s), { x: 200, y: 50 });
  equal("the curve's true focus is one focal length above its vertex",
    C.focus(s), { x: 200, y: 200 });
  check("the port starts at the true focus, as the page describes", C.atFocus(s));
  equal("the inherited Tt=120 is the starting spot on the dish", C.hitPoint(s), { x: 320, y: 178 });
  check("a fresh picture has not been explored", C.result(s) === null && s.moves === 0);
  equal("the six controls match the slider, two handles and three buttons",
    C.legalMoves(s).map((m) => m.type),
    ["rays", "source", "hit", "focus", "original", "reset"]);
}

/* ---------------------------- 2. the applet's drawing over its whole range */

{
  const sizes = [
    [400, 300, 50, 2, 0],    // the applet's own parameters
    [400, 300, 50, 2, 7],    // a nonzero Dh, as in the theory sibling
    [400, 300, 25, 2, 0],
    [375, 250, 50, 2, 0],    // phone-sized board
    [320, 240, 30, 2, 3],
    [420, 320, 80, 2, 0],
  ];
  let pictures = 0, curveOk = true, raysOk = true, focusOk = true, spacingOk = true;
  for (const [W, H, A, Dt, Dh] of sizes) {
    for (let N = C.N_MIN; N <= C.N_MAX; N++) {
      const s = C.start({ width: W, height: H, A, Dt, Dh, N, originalSpot: true });
      const wantCurve = appletDrawParabola(W, H, A, Dt, Dh);
      const gotCurve = C.curve(s);
      curveOk = curveOk && gotCurve.length === wantCurve.length + 1 &&
        wantCurve.every((l, i) =>
          near(gotCurve[i].x, l[0]) && near(gotCurve[i].y, l[1]) &&
          near(gotCurve[i + 1].x, l[2]) && near(gotCurve[i + 1].y, l[3]));
      const wantRays = appletDrawRays(N, W, H, A, Dh);
      const gotRays = C.rays(s);
      raysOk = raysOk &&
        gotRays.incident.length === wantRays.incident.length &&
        gotRays.outgoing.length === wantRays.outgoing.length &&
        wantRays.incident.every((l, i) => sameSegment(gotRays.incident[i],
          { from: { x: l[0], y: l[1] }, to: { x: l[2], y: l[3] } })) &&
        wantRays.outgoing.every((l, i) => sameSegment(gotRays.outgoing[i],
          { from: { x: l[0], y: l[1] }, to: { x: l[2], y: l[3] } }));
      focusOk = focusOk && nearPoint(C.originalSource(s), appletDrawFocus(W, H, A, Dh));
      spacingOk = spacingOk && (N === 0 ? C.spacing(s) === Infinity
        : near(C.spacing(s), appletSetN(N, W)));
      pictures++;
    }
  }
  check("DrawParabola matches the bytecode on every board size", curveOk, `${pictures} pictures`);
  check("DrawRays matches both bytecode loops for N = 0..60", raysOk, `${pictures} settings`);
  check("DrawFocus places the old red dot exactly as the applet does", focusOk);
  check("SetN's 4-unit floor matches for every N, including N=0", spacingOk);
  const zero = C.start({ N: 0 }), one = C.start({ N: 1 }), max = C.start({ N: 60 });
  check("N=0 draws no rays at all", C.rays(zero).incident.length === 0 &&
    C.rays(zero).outgoing.length === 0 && C.rays(zero).central === null);
  check("N=1 draws only the central ray", C.rays(one).incident.length === 0 &&
    C.rays(one).outgoing.length === 1 && C.rays(one).central !== null);
  check("N=60 reaches the panel's maximum and uses the Dn floor",
    max.N === 60 && C.spacing(max) === 4 && C.rays(max).incident.length === 118);
  check("the slider refuses settings outside 0..60 and non-integers are rounded",
    C.move(s0Ref(), { type: "rays", N: 61 }) === null &&
    C.move(s0Ref(), { type: "rays", N: -1 }) === null &&
    C.move(s0Ref(), { type: "rays", N: 5.6 }).N === 6);
}
function s0Ref() { return C.start(); }

/* ------------------------- 3. the page's mirror-property claim, exhaustively */

{
  const rnd = rng(20261128);
  let focusSamples = 0, worstSideways = 0, numericOk = true;
  let reverseSamples = 0, worstReverse = 0;
  for (let A = 1; A <= 100; A++) {
    for (const Dh of [0, 2, 7]) {
      const s = C.start({ A, Dh, width: 400, height: 300 });
      const f = C.focus(s);
      const L = C.halfWidth(s);
      for (let t = -L; t <= L; t += s.Dt) {
        const r = C.reflection(s, t, f);
        const len = Math.hypot(r.x, r.y) || 1;
        worstSideways = Math.max(worstSideways, Math.abs(r.x) / len);
        focusSamples++;
        const n = numericReflection(s.W, s.H, A, Dh, t, f);
        numericOk = numericOk && near(r.x, n.x, 1e-6) && near(r.y, n.y, 1e-6);
        const cross = C.axisCrossing(s, t);
        worstReverse = Math.max(worstReverse, Math.abs(cross - C.focusMathY(s)));
        reverseSamples++;
      }
    }
  }
  check("light from the focus reflects exactly parallel to the axis, everywhere",
    focusSamples > 50000 && worstSideways < 1e-12,
    `${focusSamples} points, max sideways component ${worstSideways}`);
  check("the analytic reflection agrees with a finite-difference reflection law",
    numericOk, `${focusSamples} comparisons`);
  check("parallel light reflected by the dish passes through the focus (the reverse claim)",
    reverseSamples > 50000 && worstReverse < 1e-8,
    `${reverseSamples} points, max axis error ${worstReverse}`);

  let random = 0, randomWorst = 0;
  for (let k = 0; k < 6000; k++) {
    const A = 1 + rnd() * 120;
    const Dh = rnd() * 10;
    const H = 200 + rnd() * 200;
    const W = 300 + rnd() * 200;
    const s = C.start({ A, Dh, width: W, height: H });
    const L = C.halfWidth(s);
    const t = (rnd() * 2 - 1) * L;
    const r = C.reflection(s, t, C.focus(s));
    const len = Math.hypot(r.x, r.y) || 1;
    randomWorst = Math.max(randomWorst, Math.abs(r.x) / len);
    random++;
  }
  check("the property also holds at thousands of arbitrary board sizes and focal lengths",
    random === 6000 && randomWorst < 1e-12, `max sideways component ${randomWorst}`);
}

/* -------------------- 4. where the applet and the page disagree, and moves */

{
  const s = C.start();
  const f = C.focus(s), old = C.originalSource(s);
  check("the old red dot sits at the dish's rim, 150 units from the true focus",
    old.y === 50 && f.y === 200 && C.yAt(s, 200) === old.y && C.yAt(s, -200) === old.y);
  let wrong = 0, minAngle = Infinity;
  for (let t = 20; t <= 200; t += 2) {
    const angle = C.offAxis(s, t, old);
    minAngle = Math.min(minAngle, angle);
    if (angle > 0.01) wrong++;
  }
  check("rays from the old dot are visibly not parallel (except at the vertex)",
    wrong === 91 && minAngle > 0.05, `${wrong} tilted rays, smallest angle ${minAngle}`);
  check("the Original spot button reproduces that non-focus source",
    nearPoint(C.move(s, { type: "original" }).source, old) && !C.atFocus(C.move(s, { type: "original" })));
  const atFocus = C.move(C.move(s, { type: "original" }), { type: "focus" });
  check("the Put source at focus button restores the page's focus", C.atFocus(atFocus));
  check("a source drag stays on the axis and above the dish",
    C.move(s, { type: "source", point: { x: 999, y: -999 } }).source.y === C.EDGE &&
    C.move(s, { type: "source", point: { x: 0, y: 9999 } }).source.x === 200 &&
    C.move(s, { type: "source", point: { x: 0, y: 9999 } }).source.y === 300 - 50 - C.EDGE);
  check("a hit-point drag stays on the drawn curve",
    C.move(s, { type: "hit", t: 9999 }).t === C.halfWidth(s) &&
    C.move(s, { type: "hit", t: -9999 }).t === -C.halfWidth(s) &&
    near(C.move(s, { type: "hit", t: 55 }).t, 55));
  const moved = C.move(s, { type: "rays", N: 12 });
  check("changing the slider keeps the geometry and marks the picture explored",
    moved.N === 12 && moved.explored && moved.moves === 1 &&
    moved.source.x === s.source.x && moved.source.y === s.source.y &&
    C.result(moved) === "done" && C.result(s) === null);
  const reset = C.move(C.move(s, { type: "hit", t: -40 }), { type: "reset" });
  check("Reset restores the slider, point and source but not the exploration flag",
    reset.N === 5 && reset.t === C.TT_START && C.atFocus(reset) &&
    reset.explored && reset.moves === 2);
  check("unknown moves and non-finite positions are refused",
    C.move(s, { type: "spin" }) === null &&
    C.move(s, { type: "rays", N: NaN }) === null &&
    C.move(s, { type: "hit", t: Infinity }) === null &&
    C.move(s, { type: "source", point: { x: NaN, y: 10 } }) === null);
  const roundTrip = JSON.parse(JSON.stringify(moved));
  check("a saved position is plain data and still computes the same picture",
    C.result(roundTrip) === "done" && C.rays(roundTrip).incident.length === C.rays(moved).incident.length &&
    nearPoint(C.focus(roundTrip), C.focus(moved)));
  check("the parabola formula itself is x^2/(4*A)",
    [C.parabola(s, 0), C.parabola(s, 50), C.parabola(s, 100), C.parabola(s, 200)]
      .every((v, i) => near(v, [0, 12.5, 50, 200][i])));
  check("a refused or repeated move never changes the original position",
    C.move(s, { type: "focus" }).moves === 1 && s.moves === 0 && s.N === 5);
}

done("parabolic-mirror");
