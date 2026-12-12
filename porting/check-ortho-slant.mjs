#!/usr/bin/env node
"use strict";

/*
 * Logic test for ortho-slant/ortho-slant-core.js.
 *
 *   node porting/check-ortho-slant.mjs
 *
 * What is checked:
 *   1. The start position, against a second transcription of the applet's
 *      init() written here (the circle, the four points, the angle, the trail).
 *   2. FindFoot against two independent things: a literal transcription of
 *      the bytecode (Rotate, GetParallelTo, Intersect) and an analytic
 *      solution that solves the equal-angle condition along the side, over a
 *      grid of points and every angle from 5 to 175.
 *   3. DrawSlants' choice of line (A'B', or A'C' when A' and B' are closer
 *      than 2), including the case P = C where the two feet coincide.
 *   4. The picture's own claims, exhaustively over the whole circle and the
 *      whole angle range: the three feet are always collinear (the slanted
 *      Simson line), the P line and the Q line are always perpendicular, and
 *      the meeting point always lies on the circle of radius R/(2 sin angle)
 *      around O + (1 - i cot angle)(N - O) -- which at 90 degrees is exactly
 *      the nine-point circle, and whose Simson line bisects PH.
 *   5. The position's bookkeeping: drags pull points onto the circle, add one
 *      trail point, keep the circle fixed, keep at most 400 and drop the
 *      oldest, beginDrag clears the trail, the angle is clamped to 5..175,
 *      and nothing changes the position it was given.
 *   6. A picture cannot be won or lost: result is always null.
 *
 * The original cut-the-knot page could not be found, so the claims come from
 * the applet's code and from the theorems above, not from a page.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("ortho-slant/ortho-slant-core.js", "OrthoSlantCore");

const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const area2 = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
const rad = (d) => (d * Math.PI) / 180;
const onCircle = (p, o, r, eps = 1e-9) => near(dist(p, o), r, eps);

/* ------------------------------------------ a second transcription of the applet */

function appletRotate(a, b, angle, sign) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return {
    x: a.x + c * (b.x - a.x) - sign * s * (b.y - a.y),
    y: a.y + sign * s * (b.x - a.x) + c * (b.y - a.y),
  };
}
function appletGetParallelTo(p, q, r) {
  return { x: p.x + 100 * (q.x - r.x), y: p.y + 100 * (q.y - r.y) };
}
function appletIntersect(p, q, r, s) {
  const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
  const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
  const den = a * b2 - a2 * b;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (b * c2 - b2 * c) / den, y: (c * a2 - c2 * a) / den };
}
/** FindFoot from the bytecode: Rotate(p2, p3, angle, 1), parallel through p, cross. */
function appletFoot(p, p2, p3, angleDeg) {
  const turned = appletRotate(p2, p3, rad(angleDeg), 1);
  const par = appletGetParallelTo(p, p2, turned);
  return appletIntersect(p2, p3, p, par);
}
/** init(): the applet's integer-free arithmetic, written again. */
function appletStart() {
  const W = 400, H = 250, cx = W / 2, cy = H / 2, s = Math.min(W, H) / 5;
  const A = { x: cx + s * Math.cos(-1.6), y: cy + s * Math.sin(-1.6) };
  const B = { x: cx + s * Math.cos(-4.0), y: cy + s * Math.sin(-4.0) };
  const Cc = { x: cx + s * Math.cos(-0.2), y: cy + s * Math.sin(-0.2) };
  const t = 2.5132741228718345;
  const R = s; // all three points are at distance s from (cx, cy)
  const P = { x: cx + R * Math.cos(t), y: cy - R * Math.sin(t) };
  return { A, B, C: Cc, P, circle: { x: cx, y: cy, r: R }, angle: 90, trail: [] };
}

/* ---------------------------------------------- 1. the start of the picture */

{
  const s = C.start();
  const a = appletStart();
  check("start: the circumcircle has centre (200, 125) and radius 50",
    near(s.circle.x, 200) && near(s.circle.y, 125) && near(s.circle.r, 50));
  check("start: A, B, C, P all lie on that circle",
    [s.A, s.B, s.C, s.P].every((p) => onCircle(p, s.circle, s.circle.r, 1e-9)));
  check("start: the four points match a second transcription of init()",
    ["A", "B", "C", "P"].every((k) => dist(s[k], a[k]) < 1e-9));
  check("start: P is at 0.8 PI, with the y term subtracted, as the applet writes it",
    near(s.P.x, 200 + 50 * Math.cos(2.5132741228718345)) &&
    near(s.P.y, 125 - 50 * Math.sin(2.5132741228718345)));
  check("start: the angle is 90 and the trail is empty", s.angle === 90 && s.trail.length === 0);
}

/* -------------------------------- 2. FindFoot against a literal transcription */

{
  // A grid of the points involved, every angle the slider offers.
  const grid = [
    { p: { x: 30, y: 40 }, p2: { x: 200, y: 210 }, p3: { x: 330, y: 60 } },
    { p: { x: 250, y: 30 }, p2: { x: 60, y: 120 }, p3: { x: 140, y: 230 } },
    { p: { x: 10, y: 240 }, p2: { x: 310, y: 180 }, p3: { x: 380, y: 220 } },
    { p: { x: 190, y: 125 }, p2: { x: 190, y: 125 }, p3: { x: 200, y: 125 } },
  ];
  let worst = 0, worstCase = "";
  for (const g of grid) {
    for (let a = C.ANGLE_MIN; a <= C.ANGLE_MAX; a++) {
      const got = C.findFoot(g.p, g.p2, g.p3, a);
      const want = appletFoot(g.p, g.p2, g.p3, a);
      const d = Math.hypot(got.x - want.x, got.y - want.y);
      if (d > worst) { worst = d; worstCase = `angle ${a}`; }
    }
  }
  check(`FindFoot matches the bytecode's Rotate/GetParallelTo/Intersect everywhere (max ${worst.toExponential(2)} at ${worstCase})`, worst < 1e-9);
}

/* ------------------------------- 2b. FindFoot against the equal-angle solution */

/*
 * Independent route: the foot F = p2 + t u (u the unit vector along p2p3)
 * must satisfy |cross(F - p, u)| = |F - p| sin(angle). With v = p2 - p and
 * c = cross(v, u), and the applet's line running along -Rotate(+angle)u, the
 * dot product with u gives t = -(v.u) - c cot(angle) with no sign choice
 * left. This is compared with the core for every point and angle.
 */
{
  const solve = (g, a) => {
    const L = dist(g.p2, g.p3);
    const u = { x: (g.p3.x - g.p2.x) / L, y: (g.p3.y - g.p2.y) / L };
    const v = { x: g.p2.x - g.p.x, y: g.p2.y - g.p.y };
    const vu = v.x * u.x + v.y * u.y;
    const c = v.x * u.y - v.y * u.x;
    const t = -vu - c / Math.tan(rad(a));
    return { x: g.p2.x + t * u.x, y: g.p2.y + t * u.y };
  };
  let worst = 0;
  for (const gg of [
    { p: { x: 30, y: 40 }, p2: { x: 200, y: 210 }, p3: { x: 330, y: 60 } },
    { p: { x: 250, y: 30 }, p2: { x: 60, y: 120 }, p3: { x: 140, y: 230 } },
    { p: { x: 10, y: 240 }, p2: { x: 310, y: 180 }, p3: { x: 380, y: 220 } },
  ]) {
    for (let a = C.ANGLE_MIN; a <= C.ANGLE_MAX; a++) {
      const got = C.findFoot(gg.p, gg.p2, gg.p3, a);
      worst = Math.max(worst, dist(got, solve(gg, a)));
    }
  }
  check(`FindFoot is the equal-angle point of the side, from the analytic solution (max ${worst.toExponential(2)})`, worst < 1e-9);
}

/* ------------------------------------------------- 3. DrawSlants' line choice */

{
  const s = C.start();
  const atC = C.move(s, "P", s.C.x, s.C.y); // P onto C: A' and B' both become C
  const sl = C.slantLine(atC.P, atC);
  check("P = C: A' and B' coincide, so the applet's line is A'C'",
    dist(sl.feet[0], sl.feet[1]) < 2 && dist(sl.line[0], sl.feet[0]) < 1e-9 && dist(sl.line[1], sl.feet[2]) < 1e-9);
  let ok = true, checked = 0;
  for (let k = 0; k < 24; k++) {
    const t = (k / 24) * 2 * Math.PI;
    const P = { x: s.circle.x + s.circle.r * Math.cos(t), y: s.circle.y + s.circle.r * Math.sin(t) };
    const st = C.move(s, "P", P.x, P.y);
    const l = C.slantLine(st.P, st);
    const want = dist(l.feet[0], l.feet[1]) < 2 ? l.feet[2] : l.feet[1];
    if (dist(l.line[1], want) > 1e-12) ok = false;
    checked++;
  }
  check(`the line is A'B' whenever A'B' >= 2 (${checked} positions around the circle)`, ok);
}

/* ----------------------- 4. the picture's claims, over the circle and the angles */

{
  const s = C.start();
  const O = s.circle, R = s.circle.r;
  const H = { x: s.A.x + s.B.x + s.C.x - 2 * O.x, y: s.A.y + s.B.y + s.C.y - 2 * O.y };
  const N = { x: (O.x + H.x) / 2, y: (O.y + H.y) / 2 };
  const SAMPLES = 72;
  const P_AT = (t) => ({ x: O.x + R * Math.cos(t), y: O.y + R * Math.sin(t) });

  let worstArea = 0, worstDot = 0, worstLocus = 0, worstNine = 0, worstSimson = 0;
  let allFinite = true;
  for (let a = C.ANGLE_MIN; a <= C.ANGLE_MAX; a++) {
    const th = rad(a);
    // The locus circle: the nine-point circle under z -> O + (1 - i cot th)(z - O).
    const f = { x: 1, y: -Math.cos(th) / Math.sin(th) };
    const centre = {
      x: O.x + f.x * (N.x - O.x) - f.y * (N.y - O.y),
      y: O.y + f.x * (N.y - O.y) + f.y * (N.x - O.x),
    };
    const radius = R / (2 * Math.sin(th));
    const base = C.setAngle(s, a);
    for (let k = 0; k < SAMPLES; k++) {
      const t = (k / SAMPLES) * 2 * Math.PI;
      const st = C.move(base, "P", P_AT(t).x, P_AT(t).y);
      const lp = C.slantLine(st.P, st);
      const lq = C.slantLine(C.antipode(st), st);
      worstArea = Math.max(worstArea, Math.abs(area2(lp.feet[0], lp.feet[1], lp.feet[2])));
      const dp = { x: lp.line[1].x - lp.line[0].x, y: lp.line[1].y - lp.line[0].y };
      const dq = { x: lq.line[1].x - lq.line[0].x, y: lq.line[1].y - lq.line[0].y };
      worstDot = Math.max(worstDot, Math.abs(dp.x * dq.x + dp.y * dq.y) / (Math.hypot(dp.x, dp.y) * Math.hypot(dq.x, dq.y)));
      const m = C.meet(st);
      if (!finite(m)) { allFinite = false; continue; }
      worstLocus = Math.max(worstLocus, Math.abs(dist(m, centre) - radius));
      if (a === 90) {
        worstNine = Math.max(worstNine, Math.abs(dist(m, N) - R / 2));
        const mid = { x: (st.P.x + H.x) / 2, y: (st.P.y + H.y) / 2 };
        worstSimson = Math.max(worstSimson, Math.abs(area2(lp.line[0], lp.line[1], mid)) / Math.hypot(dp.x, dp.y));
      }
    }
  }
  check(`the three feet are always collinear (max triangle area ${worstArea.toExponential(2)})`, worstArea < 1e-6);
  check(`the P line and the Q line are always perpendicular (max |cos| ${worstDot.toExponential(2)})`, worstDot < 1e-9);
  check(`every meeting point is finite (${SAMPLES} points times 35 angles)`, allFinite);
  check(`the meeting point lies on the circle of radius R/(2 sin angle) (max error ${worstLocus.toExponential(2)})`, worstLocus < 1e-6);
  check(`at 90 degrees that circle is exactly the nine-point circle (max error ${worstNine.toExponential(2)})`, worstNine < 1e-6);
  check(`at 90 degrees the line is the Simson line: it bisects PH (max error ${worstSimson.toExponential(2)})`, worstSimson < 1e-6);
  check("the locus radius is R/(2 sin angle) at the ends of the slider too",
    near(C.locusRadius(C.setAngle(s, 5)), R / (2 * Math.sin(rad(5)))) &&
    near(C.locusRadius(C.setAngle(s, 175)), R / (2 * Math.sin(rad(175)))));
}

/* ------------------------------------- 5. the bookkeeping of a drag and options */

{
  const s = C.start();
  const before = JSON.stringify(s);
  const moved = C.move(s, "A", 1000, -1000);
  check("move does not change the position it was given", JSON.stringify(s) === before);
  check("a dragged point is pulled back onto the circle",
    onCircle(moved.A, moved.circle, moved.circle.r, 1e-9));
  check("dragging does not move the circle", JSON.stringify(moved.circle) === JSON.stringify(s.circle));
  check("a drag adds exactly one trail point", moved.trail.length === 1);
  check("the trail point is the meeting point of the new position",
    near(dist(moved.trail[0], C.meet(moved)), 0, 1e-12));

  let many = s;
  for (let i = 0; i < 450; i++) {
    const t = (i / 450) * 2 * Math.PI;
    many = C.move(many, "P", s.circle.x + s.circle.r * Math.cos(t), s.circle.y + s.circle.r * Math.sin(t));
  }
  check("the trail keeps at most 400 points and drops the oldest",
    many.trail.length === 400 && near(dist(many.trail[399], C.meet(many)), 0, 1e-12));

  check("beginDrag clears the trail", C.beginDrag(many).trail.length === 0);
  check("clearTrail clears the trail", C.clearTrail(many).trail.length === 0);
  const kept = C.setAngle(many, 30);
  check("changing the angle keeps the trail, as the applet's NPC is kept", kept.trail.length === 400);
  check("the angle is rounded and clamped to 5..175",
    C.setAngle(s, 0).angle === 5 && C.setAngle(s, 999).angle === 175 && C.setAngle(s, 60.4).angle === 60);
  check("the antipode is on the circle, opposite P",
    near(dist(C.antipode(s), s.P), 2 * s.circle.r) &&
    near((C.antipode(s).x + s.P.x) / 2, s.circle.x) && near((C.antipode(s).y + s.P.y) / 2, s.circle.y));
  check("an unknown point name is refused without a change", C.move(s, "Z", 1, 2) === s);
}

/* ------------------------------------------------------- 6. nothing to win */

{
  const s = C.start();
  check("result is always null: a picture cannot be won or lost",
    C.result(s) === null && C.result(C.move(s, "P", 100, 100)) === null);
}

done("ortho-slant");
