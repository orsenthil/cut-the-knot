#!/usr/bin/env node
"use strict";

/*
 * Logic test for parabola-lambert/parabola-lambert-core.js.
 *
 *   node porting/check-parabola-lambert.mjs
 *
 * 1. The applet's opening spots, its two scrollbars (-250..260 by 10), its
 *    three checkboxes and its Reset are checked, including the validation of
 *    every legal scrollbar value and the snapping of a drag to the lattice.
 * 2. A second transcription of the bytecode's Parabola(int), Compute(H,t),
 *    ComputeP(which,t), DrawTangent1/2, DrawTangents' Intersect and GetCircle
 *    is compared with the core on the whole 52 x 52 scrollbar grid, plus the
 *    degenerate equal-t case.
 * 3. Every one of the page's five claims is checked on the smooth parabola,
 *    first over the whole grid and then on 10,000 random continuous pairs.
 *    The orthoptic "if and only if" and the 90-degree conclusion are checked
 *    in both directions. The pixel-rounding quirk of the applet is measured,
 *    not silently corrected in the port.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("parabola-lambert/parabola-lambert-core.js", "ParabolaLambertCore");

const TS = [];
for (let t = C.T_MIN; t <= C.T_MAX; t += C.STEP) TS.push(t);

const close = (x, y, tol = 1e-7) =>
  (Number.isNaN(x) && Number.isNaN(y)) || Math.abs(x - y) <= tol;
const closePoint = (p, q, tol = 1e-7) => close(p.x, q.x, tol) && close(p.y, q.y, tol);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const angle = (p, v, q) => {
  const u = sub(p, v), w = sub(q, v);
  return (Math.acos(Math.max(-1, Math.min(1, dot(u, w) /
    (Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y))))) * 180) / Math.PI;
};
const spread = (xs) => Math.max(...xs) - Math.min(...xs);

/* ------------------------ a second transcription of the applet's own code */

const W = 560, H = 500, A = 60, DH = 100; // constructor + archived APPLET tag

/** Java int division, truncating toward zero (Parabola(x) = x*x/4/a). */
const jdiv = (x, y) => Math.trunc(Math.trunc(x / y));
function appletParabola(x) {
  return jdiv(jdiv(x * x, 4), A);
}
function appletCompute(Hh, t) {
  return Hh - A - appletParabola(t) - DH;
}
/** ComputeP(which, t): a point on the pixel-rounded curve. */
function appletComputeP(which, t) {
  return { x: W / 2 + (which === 1 ? t : t), y: appletCompute(H, t) };
}
/** DrawTangent1/2: A/AT and B/BT, with AT.x = A.x + 50. */
function appletTangent(t) {
  const p = appletComputeP(1, t);
  const run = 50;
  return {
    p,
    q: { x: p.x + run, y: p.y - run * (t / A) / 2 },
  };
}
/** DrawTangents -> GeoSDoub.Intersect, written as a slope/intercept solve. */
function appletIntersect(l, m) {
  const m1 = (l.q.y - l.p.y) / (l.q.x - l.p.x);
  const m2 = (m.q.y - m.p.y) / (m.q.x - m.p.x);
  const b1 = l.p.y - m1 * l.p.x;
  const b2 = m.p.y - m2 * m.p.x;
  if (Math.abs(m1 - m2) < 1e-12) return { x: NaN, y: NaN };
  const x = (b2 - b1) / (m1 - m2);
  return { x, y: m1 * x + b1 };
}
/** GetCircle: FindCircumcenter via two perpendicular bisectors, mean radius. */
function appletCircle(p, q, r) {
  const bisect = (u, v) => {
    const mid = { x: (u.x + v.x) / 2, y: (u.y + v.y) / 2 };
    const n = sub(v, u);
    return { p: mid, q: { x: mid.x - n.y, y: mid.y + n.x } };
  };
  const center = appletIntersect(bisect(p, q), bisect(p, r));
  return { center, radius: (d(center, p) + d(center, q) + d(center, r)) / 3 };
}
/** The whole drawn construction, independently of the core. */
function appletDraw(t1, t2) {
  const tangentA = appletTangent(t1);
  const tangentB = appletTangent(t2);
  const F = { x: W / 2, y: H - 2 * A - DH };
  const AP = { x: W / 2 + t1, y: H - DH };
  const BP = { x: W / 2 + t2, y: H - DH };
  const AA = { x: tangentA.p.x, y: tangentA.p.y };
  const BB = { x: tangentB.p.x, y: tangentB.p.y };
  return {
    A: AA, B: BB, AT: tangentA.q, BT: tangentB.q, F, AP, BP,
    S: appletIntersect(tangentA, tangentB),
    circle: appletCircle(F, AP, BP),
  };
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the scrollbars start at 180 and -130 and all three boxes are off",
    [s.t1, s.t2, s.showNames, s.showAngles, s.showCircle], [180, -130, false, false, false]);
  check("the opening A and B sit at Compute(H,t) on the pixel-rounded curve",
    closePoint(C.compute(s).A, { x: 460, y: 205 }) &&
    closePoint(C.compute(s).B, { x: 150, y: 270 }));
  check("the focus and directrix are one focal length from the vertex",
    C.focus().y === C.compute(s).vertex.y - A &&
    C.compute(s).directrixY === C.compute(s).vertex.y + A);
  check("a fresh picture has not been explored", C.result(s) === null && s.moves === 0);
  equal("both scrollbars offer every ten-unit spot from -250 to 260",
    TS.length, 52);
  check("every legal move is available",
    C.legalMoves(s).length === 2 * TS.length + 4 &&
    C.legalMoves(s).some((m) => m.type === "reset") &&
    C.FLAGS.every((name) => C.legalMoves(s).some((m) => m.type === "toggle" && m.name === name)));
  check("unknown moves, names and non-numbers are refused",
    C.move(s, { type: "nonsense" }) === null &&
    C.move(s, { type: "toggle", name: "nope" }) === null &&
    C.move(s, { type: "t1", t: NaN }) === null &&
    C.move(s, { type: "drag", name: "S", point: { x: 300, y: 100 } }) === null);
  const moved = C.move(s, { type: "t1", t: 90 });
  check("moving a scrollbar keeps the other point and makes the picture explored",
    moved.t1 === 90 && moved.t2 === -130 && moved.moves === 1 &&
    C.result(moved) === "done" && C.result(s) === null);
  const shown = C.move(moved, { type: "show", name: "showCircle", on: true });
  const toggled = C.move(shown, { type: "toggle", name: "showCircle" });
  check("the three checkboxes turn on and off without moving the points",
    shown.showCircle === true && toggled.showCircle === false &&
    toggled.t1 === 90 && toggled.t2 === -130);
  const reset = C.move(toggled, { type: "reset" });
  check("Reset restores the two scrollbars and the three boxes",
    [reset.t1, reset.t2, reset.showNames, reset.showAngles, reset.showCircle]
      .every((v, i) => v === [180, -130, false, false, false][i]));
  check("a drag snaps to the scrollbar lattice and clamps at both ends",
    C.move(s, { type: "drag", name: "A", point: { x: 280 + 87, y: 100 } }).t1 === 90 &&
    C.move(s, { type: "drag", name: "B", point: { x: 280 - 999, y: 100 } }).t2 === -250 &&
    C.move(s, { type: "drag", name: "A", point: { x: 9999, y: 100 } }).t1 === 260);
  check("every scrollbar value in the range is accepted and nothing beyond it is",
    TS.every((t) => C.clampT(t) === t) &&
    C.clampT(-251) === -250 && C.clampT(261) === 260);
}

/* ------------------------- 2. the second transcription over the whole grid */

{
  let worst = 0, tested = 0, nanPairs = 0;
  for (const t1 of TS) for (const t2 of TS) {
    const g = C.compute({ t1, t2 });
    const a = appletDraw(t1, t2);
    for (const name of ["A", "B", "AT", "BT", "AP", "BP", "F"]) {
      if (!closePoint(g[name], a[name], 1e-9)) {
        throw new Error(`drawn ${name} differs at ${t1},${t2}: ${JSON.stringify(g[name])} vs ${JSON.stringify(a[name])}`);
      }
    }
    for (const name of ["S", "center"]) {
      const got = name === "S" ? g.S : g.circle.center;
      const want = name === "S" ? a.S : a.circle.center;
      if (Number.isNaN(got.x) !== Number.isNaN(want.x) ||
          (!Number.isNaN(got.x) && !closePoint(got, want, 1e-7))) {
        throw new Error(`${name} differs at ${t1},${t2}: ${JSON.stringify(got)} vs ${JSON.stringify(want)}`);
      }
      if (Number.isNaN(got.x)) nanPairs++;
    }
    if (Number.isFinite(g.circle.radius) && Number.isFinite(a.circle.radius)) {
      worst = Math.max(worst, Math.abs(g.circle.radius - a.circle.radius));
    }
    tested++;
  }
  check(`the core matches the bytecode on all ${tested} scrollbar pairs`, tested === 2704);
  check("intersections and circumcentres agree with the second transcription, including NaN cases",
    nanPairs === 2 * TS.length);
  check("the circle radii agree to the last bit", worst < 1e-8);
  check("Parabola(int) uses two truncating integer divisions, unlike the smooth formula",
    C.parabola(130) === 70 && 130 * 130 / 240 > 70 &&
    C.parabola(-250) === Math.trunc(Math.trunc(62500 / 4) / A));
  check("Compute(H,t) keeps the applet's pixel rounding for every scrollbar spot",
    TS.every((t) => C.computeY(t) === appletCompute(H, t)));
  check("the curve samples at Dt = 2 from -280 to 280 relative to the centre",
    C.curve().length === 281 && C.curve()[0].x === 0 &&
    C.curve()[280].x === 560);
}

/* --------------------------------------- 3. the page's claims, exhaustively */

{
  const grid = [];
  for (const t1 of TS) for (const t2 of TS) if (t1 !== t2) grid.push({ t1, t2 });
  let failures = 0, orthoptic = 0, maxRound = 0, maxCircle = 0;
  for (const position of grid) {
    const m = C.measures(position);
    const scale = Math.max(1, Math.abs(position.t1), Math.abs(position.t2));
    if (!(m.circumradiusSpread < 1e-7 * scale) ||
        !(m.angle1Spread < 1e-6) || !(m.angle2Spread < 1e-6) ||
        !(m.triangleSpread < 1e-7) ||
        !(Math.abs(m.tangentBisect) < 1e-7) ||
        !(m.centralAngleGap < 1e-4)) failures++;
    const onAB = Math.abs(m.fOnAB) < 1e-9;
    const onDirectrix = Math.abs(m.sOnAprimeBprime) < 1e-9;
    if (onAB !== onDirectrix) failures++;
    if (onAB) {
      orthoptic++;
      if (!(Math.abs(m.tangentDot) < 1e-9) || !close(m.asb, 90, 1e-6)) failures++;
    } else if (!(Math.abs(m.tangentDot) > 1e-6)) failures++;
    const g = C.compute(position);
    maxRound = Math.max(maxRound,
      Math.abs(g.A.y - C.idealPoint(position.t1).y),
      Math.abs(g.B.y - C.idealPoint(position.t2).y));
    maxCircle = Math.max(maxCircle, d(g.S, g.circle.center));
  }
  check(`all five claims hold on all ${grid.length} grid pairs`, failures === 0);
  check("the orthoptic case is reached by the scrollbars, not vacuously true", orthoptic > 10);
  check("the tangent at A is the perpendicular bisector of FA' on the ideal curve",
    grid.every((p) => Math.abs(C.measures(p).tangentBisect) < 1e-7));
  check("central angle FSB' is twice inscribed angle FA'B', reflex branch included",
    grid.every((p) => C.measures(p).centralAngleGap < 1e-4) &&
    C.measures({ t1: 230, t2: 240 }).centralAngleGap < 1e-4);
  check("the focal definition holds: every point is as far from F as from the directrix",
    TS.every((t) => close(d(C.idealPoint(t), C.focus()), C.HEIGHT - C.DH - C.idealPoint(t).y, 1e-9)));
  check("the drawn points are pixel-rounded, never more than one unit off the curve",
    maxRound > 0 && maxRound <= 1);
  check("the rounding can shift the drawn circumcentre away from the drawn tangent crossing",
    maxCircle > 0.1 && maxCircle < 20);

  const rand = rng(20261128);
  let rf = 0;
  for (let i = 0; i < 10000; i++) {
    const t1 = -250 + 500 * rand(), t2 = -250 + 500 * rand();
    if (Math.abs(t1 - t2) < 1e-3) continue;
    const m = C.measures({ t1, t2 });
    const scale = Math.max(1, Math.abs(t1), Math.abs(t2));
    const onAB = Math.abs(m.fOnAB) < 1e-7;
    const onDirectrix = Math.abs(m.sOnAprimeBprime) < 1e-7;
    if (!(m.circumradiusSpread < 1e-7 * scale) ||
        !(m.angle1Spread < 1e-6) || !(m.angle2Spread < 1e-6) ||
        !(m.triangleSpread < 1e-7) || onAB !== onDirectrix) rf++;
    if (Math.abs(m.fOnAB) < 1e-8 &&
        !(Math.abs(m.tangentDot) < 1e-9 && close(m.asb, 90, 1e-5))) rf++;
  }
  check("the claims also survive 10,000 random non-lattice positions", rf === 0);

  // The orthoptic pair at the opening A: t1=180 needs t2=-80 (= -4a^2/t1).
  const right = C.measures({ t1: 180, t2: -80 });
  check("the applet's opening A paired with B at -80 gives perpendicular tangents",
    Math.abs(right.sOnAprimeBprime) < 1e-9 && Math.abs(right.tangentDot) < 1e-9 &&
    close(right.asb, 90, 1e-6));
}

done("parabola-lambert");
