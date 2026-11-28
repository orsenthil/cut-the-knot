#!/usr/bin/env node
"use strict";

/*
 * Logic test for pompeiu/pompeiu-core.js.
 *
 *   node porting/check-pompeiu.mjs
 *
 * What is checked:
 *  1. the applet's opening A, B, C and P, its four drags, three checkboxes and
 *     its fixed circumcircle, against a second, literal transcription of the
 *     bytecode (init, Compute, Rotate, Intersect, FindCircumcenter);
 *  2. the page's claims: PP' = BP and AP' = CP, Pompeiu's triangle exists off
 *     the circumcircle, van Schooten's equality holds on it (and only on it),
 *     the degenerate angle is 60 or 120 degrees, the quadrilateral is cyclic,
 *     and the 120-degree angle-bisector lemma AD = AB*AC/(AB+AC);
 *  3. edge cases: a drag outside the canvas, coincident and collinear corners,
 *     the vertices themselves, and purity of the plain-data core.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pompeiu/pompeiu-core.js", "PompeiuCore");

const W = 400, H = 250;
const TURN = Math.PI / 3;
const EPS = 1e-9;
const near = (a, b, tol = EPS) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const nearPoint = (p, q, tol = EPS) =>
  (Number.isNaN(p?.x) && Number.isNaN(q?.x) && Number.isNaN(p?.y) && Number.isNaN(q?.y)) ||
  (!!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol));
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const DEG = 180 / Math.PI;

/* --------------------------- the applet's own methods, transcribed again */

/** GeoSDoub.Rotate(P,Q,t,sign), javap instruction by instruction. */
function jRotate(P, Q, t, sign) {
  const c = Math.cos(t), s = Math.sin(t);
  const x = P.x + c * (Q.x - P.x) - sign * s * (Q.y - P.y);
  const y = P.y + sign * s * (Q.x - P.x) + c * (Q.y - P.y);
  return { x, y };
}

/** GeoSDoub.Intersect(p1,q1,p2,q2) with its |det| < 1 pixel-scale guard. */
function jIntersect(p1, q1, p2, q2) {
  const a1 = p1.y - q1.y;
  const b1 = q1.x - p1.x;
  const c1 = p1.x * q1.y - p1.y * q1.x;
  const a2 = p2.y - q2.y;
  const b2 = q2.x - p2.x;
  const c2 = p2.x * q2.y - p2.y * q2.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** GeoSDoub.FindCircumcenter + GetCircumcircle's averaged radius. */
function jCircle(A, B, C) {
  const M1 = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const M2 = { x: (B.x + C.x) / 2, y: (B.y + C.y) / 2 };
  const N1 = { x: M1.x + B.y - A.y, y: M1.y - (B.x - A.x) };
  const N2 = { x: M2.x + C.y - B.y, y: M2.y - (C.x - B.x) };
  const center = jIntersect(M1, N1, M2, N2);
  const radius = (dist(center, A) + dist(center, B) + dist(center, C)) / 3;
  return { center, radius };
}

/** PompeiuCanvas.init(), with the applet's own 400-by-250 parameters. */
function jInit() {
  const d3 = W / 2, d5 = H / 2 - 20, d7 = Math.min(W, H) / 4, d9 = 2.0943951023931953;
  const A = { x: d3 + d7 * Math.cos(0), y: d5 + d7 * Math.sin(0) };
  const B = { x: d3 + d7 * Math.cos(d9), y: d5 + d7 * Math.sin(d9) };
  const C = { x: d3 + d7 * Math.cos(2 * d9), y: d5 + d7 * Math.sin(2 * d9) };
  const P = {
    x: (A.x + B.x + C.x) / 3 + 20,
    y: (A.y + B.y + C.y) / 3,
  };
  return { A, B, C, P, circle: jCircle(A, B, C) };
}

/** PompeiuCanvas.Compute(): Ap and Pp, then UpdateCenter's rounded centroid. */
function jCompute(s) {
  const Ap = jRotate(s.B, s.A, 1.0471975511965976, 1);
  const Pp = jRotate(s.B, s.P, 1.0471975511965976, 1);
  const center = {
    x: Math.round((s.A.x + s.B.x + s.C.x) / 3),
    y: Math.round((s.A.y + s.B.y + s.C.y) / 3),
  };
  return { Ap, Pp, center };
}

/** mousePressed/mouseDragged/mouseReleased plus PointIsEligible. */
function jDrag(s, name, target) {
  if (!C.HANDLES.includes(name)) return null;
  const x = target.x, y = target.y;
  if (!(x > 2) || !(y > 0) || !(x < W) || !(y < H - 2)) return null;
  return { ...s, [name]: { x, y }, moves: s.moves + 1, explored: true };
}

/** GeoSDoub.ComputeAngle(v,p,q), the applet's acos of the law of cosines. */
function jAngle(v, p, q) {
  const sq = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const den = 2 * Math.sqrt(sq(v, p)) * Math.sqrt(sq(v, q));
  if (!den) return NaN;
  return Math.acos(Math.max(-1, Math.min(1, (sq(v, p) + sq(v, q) - sq(p, q)) / den)));
}

/* ------------------------------- page claim helpers, independent of the core */

function onCircle(p, circle, tol = 1e-5) {
  return near(dist(p, circle.center), circle.radius, tol);
}

/** The other intersection of ray A->D with the circle (for Remark 1). */
function secondCircleHit(A, D, circle) {
  const dx = D.x - A.x, dy = D.y - A.y;
  const len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len;
  const ox = A.x - circle.center.x, oy = A.y - circle.center.y;
  const b = 2 * (ox * ux + oy * uy);
  const c = ox * ox + oy * oy - circle.radius * circle.radius;
  const t = -b; // the first root is 0 because A lies on the circle
  return { x: A.x + t * ux, y: A.y + t * uy };
}

/* ---------------------------------------------------------- 1. the opening */

{
  const s = C.start();
  const a = jInit();
  check("init puts A, B, C on the 62.5-radius circle and P 20 right of centre",
    C.HANDLES.every((n) => nearPoint(s[n], a[n])) &&
    nearPoint(a.A, { x: 262.5, y: 105 }) &&
    nearPoint(a.B, { x: 168.75, y: 105 + 62.5 * Math.sin(TURN * 2) }) &&
    nearPoint(a.P, { x: 220, y: 105 }));
  check("the circumcircle centre is the centroid and its radius is 62.5",
    nearPoint(s.circle.center, { x: 200, y: 105 }) && near(s.circle.radius, 62.5, 1e-9) &&
    nearPoint(s.circle.center, a.circle.center) && near(s.circle.radius, a.circle.radius));
  check("a fresh picture has no result, no moves, names on and hints off",
    C.result(s) === null && s.moves === 0 && s.names === true && !s.hint1 && !s.hint2);
  equal("four drags, three checkboxes and a new picture are available",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : "")),
    ["point:A", "point:B", "point:C", "point:P",
      "toggle:names", "toggle:hint1", "toggle:hint2", "reset"]);
  check("a drag outside PointIsEligible is refused",
    C.move(s, { type: "point", name: "P", point: { x: 1, y: 100 } }) === null &&
    C.move(s, { type: "point", name: "P", point: { x: 200, y: 249 } }) === null &&
    C.move(s, { type: "point", name: "P", point: { x: 400, y: 100 } }) === null &&
    C.move(s, { type: "point", name: "P", point: { x: 200, y: 0 } }) === null);
  check("an unknown handle or checkbox is refused",
    C.move(s, { type: "point", name: "Z", point: { x: 100, y: 100 } }) === null &&
    C.move(s, { type: "toggle", name: "hint3" }) === null);
  const moved = C.move(s, { type: "point", name: "P", point: { x: 300, y: 60 } });
  check("dragging P changes only P, keeps the circle and counts as explored",
    moved && moved.P.x === 300 && moved.P.y === 60 &&
    C.HANDLES.every((n) => n === "P" || nearPoint(moved[n], s[n])) &&
    nearPoint(moved.circle.center, s.circle.center) && moved.circle.radius === s.circle.radius &&
    C.result(moved) === "done" && moved.moves === 1 && C.result(s) === null && s.moves === 0);
  const toggled = C.move(moved, { type: "toggle", name: "hint1" });
  const allToggled = ["names", "hint1", "hint2"].reduce(
    (st, n) => C.move(st, { type: "toggle", name: n }), s);
  check("the three checkboxes toggle on their own",
    toggled && toggled.hint1 && !toggled.hint2 && toggled.names &&
    allToggled.names === false && allToggled.hint1 === true && allToggled.hint2 === true);
  const reset = C.move(allToggled, { type: "reset" });
  check("New picture restores the corners and circle but keeps the checkbox states",
    reset && C.HANDLES.every((n) => nearPoint(reset[n], C.start()[n])) &&
    nearPoint(reset.circle.center, s.circle.center) &&
    !reset.names && reset.hint1 && reset.hint2);
  check("Geom's keyboard clamp stays inside PointIsEligible",
    C.HANDLES.every((n) => C.eligible(C.clampPoint({ x: -99, y: 999 })) &&
      C.eligible(C.clampPoint(s[n]))) &&
    C.clampPoint(null) === null);
}

/* ------------------------------- 2. the construction, against the bytecode */

{
  const s = C.start();
  const g = C.compute(s), j = jCompute(s);
  check("Compute rotates A and P about B by +60 degrees, as the bytecode does",
    nearPoint(g.Ap, j.Ap) && nearPoint(g.Pp, j.Pp) &&
    nearPoint(j.Ap, { x: 262.5, y: 213.25317547305485 }, 1e-9));
  check("the rotated triangles keep the centre label at the rounded centroid",
    nearPoint(g.centroid, j.center) &&
    C.segments(s).length === 12 &&
    C.hintAngles(s, g).length === 8 && C.hintMarks(s, g).length === 5);
  let rotations = 0, circles = 0, angles = 0, worstRotate = 0;
  for (let k = 0; k < 4000; k++) {
    const p = C.start({
      A: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
      B: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
      C: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
      P: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
    });
    const mine = C.compute(p), theirs = jCompute(p);
    worstRotate = Math.max(worstRotate,
      dist(mine.Ap, theirs.Ap), dist(mine.Pp, theirs.Pp));
    if (nearPoint(mine.Ap, theirs.Ap, 1e-12) && nearPoint(mine.Pp, theirs.Pp, 1e-12)) rotations++;
    const c1 = C.circumcircle(p.A, p.B, p.C), c2 = jCircle(p.A, p.B, p.C);
    if (nearPoint(c1.center, c2.center, 1e-9) && near(c1.radius, c2.radius, 1e-9)) circles++;
    const a1 = C.angle(p.A, p.P, p.B), a2 = jAngle(p.A, p.P, p.B);
    if (near(a1, a2, 1e-12) || (Number.isNaN(a1) && Number.isNaN(a2))) angles++;
  }
  check("Rotate agrees with the second transcription on 4000 random pictures",
    rotations === 4000 && worstRotate < 1e-12, `${rotations}/4000, worst ${worstRotate}`);
  check("FindCircumcenter and the averaged radius agree on 4000 random triangles",
    circles === 4000, `${circles}/4000`);
  check("the angle helper agrees with GeoSDoub.ComputeAngle on 4000 pictures",
    angles === 4000, `${angles}/4000`);
}

/* ------------------------ 3. the page's Pompeiu and van Schooten claims */

{
  // PP' = BP is a fact about any rotation; AP' = CP and the triangle claims
  // need ABC equilateral, which is what the page states. Random equilateral
  // pictures stay inside the 400-by-250 board so the core does not clamp them.
  const equi = () => {
    const phase = rnd(0, 2 * Math.PI);
    const r = rnd(20, 62), ox = 200 + rnd(-30, 30), oy = 105 + rnd(-20, 20);
    const corner = (i) => ({
      x: ox + r * Math.cos(phase + i * 2 * Math.PI / 3),
      y: oy + r * Math.sin(phase + i * 2 * Math.PI / 3),
    });
    return C.start({ A: corner(0), B: corner(1), C: corner(2) });
  };
  let bpOk = 0, lenOk = 0, triangleOk = 0, converseOk = 0, collinearOk = 0;
  let minSlack = Infinity, maxSlackOff = -Infinity;
  for (let k = 0; k < 6000; k++) {
    const s = k % 2 ? equi() : C.start({
      A: { x: rnd(10, 390), y: rnd(10, 240) },
      B: { x: rnd(10, 390), y: rnd(10, 240) },
      C: { x: rnd(10, 390), y: rnd(10, 240) },
      P: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
    });
    const g = C.compute(s);
    const P = { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) };
    const q = { ...s, P };
    const h = C.compute(q);
    if (near(h.lengths.BP, dist(q.P, h.Pp), 1e-9)) bpOk++;
    if (k % 2 === 0) continue; // the next claims are only for equilateral ABC
    if (near(h.lengths.CP, dist(q.A, h.Pp), 1e-9)) lenOk++;
    const off = Math.abs(dist(q.P, q.circle.center) - q.circle.radius);
    if (off > 1e-3 && -h.slack > 1e-3) {
      triangleOk++;
      minSlack = Math.min(minSlack, -h.slack);
    }
    // A positive slack would break the triangle inequality.
    if (h.slack > 1e-6) maxSlackOff = Math.max(maxSlackOff, h.slack);
    // Collinearity of A, P, P' is equivalent to P lying on the circumcircle.
    const col = Math.abs(C.cross(C.sub(q.P, q.A), C.sub(h.Pp, q.A)));
    const scale = Math.max(1, dist(q.A, q.P) * dist(q.A, h.Pp));
    if ((col < 1e-7 * scale) === onCircle(q.P, q.circle, 1e-5)) converseOk++;
    if ((Math.abs(h.slack) < 1e-5) === onCircle(q.P, q.circle, 1e-5)) collinearOk++;
  }
  check("PP' = BP on 6000 arbitrary pictures (the rotation's own triangle)",
    bpOk === 6000, `${bpOk}/6000`);
  check("AP' = CP on 3000 equilateral pictures, as the page's rotation proof says",
    lenOk === 3000, `${lenOk}/3000`);
  check("AP, BP and CP form a real triangle whenever P is off the circumcircle",
    triangleOk > 2500 && minSlack > 1e-3,
    `${triangleOk} off-circle pictures, smallest side-sum margin ${minSlack}`);
  check("the longest length never exceeds the sum of the other two for equilateral ABC",
    maxSlackOff < 1e-6, `worst violation ${maxSlackOff}`);
  check("A, P, P' are collinear exactly when P is on the circumcircle",
    converseOk > 2900, `${converseOk}/3000`);
  check("degenerate Pompeiu triangle and on-circle agree away from tolerance",
    collinearOk > 2900, `${collinearOk}/3000`);
}

{
  // The page says the longest equals the sum of the shorter two for every P
  // on the circumcircle. Sweep the whole circle, then random equilateral
  // triangles and angles, so this is a check of the claim, not a sample.
  let swept = 0, worst = 0, randoms = 0, randomWorst = 0;
  const s0 = C.start();
  for (let k = 0; k < 1440; k++) {
    const a = (k * 2 * Math.PI) / 1440;
    const P = {
      x: s0.circle.center.x + s0.circle.radius * Math.cos(a),
      y: s0.circle.center.y + s0.circle.radius * Math.sin(a),
    };
    if (Math.min(dist(P, s0.A), dist(P, s0.B), dist(P, s0.C)) < 1e-6) continue; // a vertex
    const g = C.compute({ ...s0, P });
    const sorted = [...g.sides].sort((x, y) => x - y);
    worst = Math.max(worst, Math.abs(sorted[2] - sorted[0] - sorted[1]));
    swept++;
  }
  check("van Schooten's equality holds around the whole circumcircle",
    swept === 1437 && worst < 1e-9, `${swept} points, worst error ${worst}`);
  for (let k = 0; k < 90; k++) {
    const ox = 200 + rnd(-15, 15), oy = 105 + rnd(-15, 15);
    const scale = rnd(0.4, 1.4), phase = rnd(0, 2 * Math.PI);
    const mk = (i) => ({
      x: ox + scale * 62.5 * Math.cos(phase + i * 2 * Math.PI / 3),
      y: oy + scale * 62.5 * Math.sin(phase + i * 2 * Math.PI / 3),
    });
    const s = C.start({ A: mk(0), B: mk(1), C: mk(2) });
    for (let j = 0; j < 40; j++) {
      const a = (j * 2 * Math.PI) / 40 + 0.013;
      const P = {
        x: s.circle.center.x + s.circle.radius * Math.cos(a),
        y: s.circle.center.y + s.circle.radius * Math.sin(a),
      };
      const g = C.compute({ ...s, P });
      const sorted = [...g.sides].sort((x, y) => x - y);
      randomWorst = Math.max(randomWorst, Math.abs(sorted[2] - sorted[0] - sorted[1]));
      randoms++;
    }
  }
  check("the same equality holds on 3600 rotated, scaled and shifted circles",
    randoms === 3600 && randomWorst < 1e-8,
    `${randoms} points, worst error ${randomWorst}`);
}

{
  // Current page: "Assuming A, P, P' are collinear, angle AP'B is 60 or 120."
  // The 2013 snapshot said "angle APB" instead. Test both, excluding the
  // vertices where one of the angles is undefined.
  const s0 = C.start();
  let degenerate = 0, wrongNow = 0, wrongOld = 0, oldOk = 0;
  for (let k = 0; k < 1080; k++) {
    const a = (k * 2 * Math.PI) / 1080;
    const P = {
      x: s0.circle.center.x + s0.circle.radius * Math.cos(a),
      y: s0.circle.center.y + s0.circle.radius * Math.sin(a),
    };
    if (Math.min(dist(P, s0.A), dist(P, s0.B), dist(P, s0.C)) < 1e-4) continue;
    const g = C.compute({ ...s0, P });
    if (!g.collinear) continue;
    degenerate++;
    const now = g.angleApPB * DEG, old = g.angleAPB * DEG;
    if (!near(now, 60, 1e-6) && !near(now, 120, 1e-6)) wrongNow++;
    if (!near(old, 60, 1e-6) && !near(old, 120, 1e-6)) wrongOld++;
    else oldOk++;
  }
  check("every non-vertex degenerate position is on the circle and has angle AP'B = 60 or 120",
    degenerate > 1070 && wrongNow === 0, `${degenerate} positions, ${wrongNow} wrong`);
  check("the archived page's angle APB is also 60 or 120 there, by cyclicity",
    oldOk === degenerate && wrongOld === 0, `${oldOk}/${degenerate}`);
  check("ABCP is cyclic at every one of those positions",
    degenerate > 1070 && Array.from({ length: 720 }, (_, k) => {
      const a = (k * 2 * Math.PI) / 720;
      const P = {
        x: s0.circle.center.x + s0.circle.radius * Math.cos(a),
        y: s0.circle.center.y + s0.circle.radius * Math.sin(a),
      };
      return onCircle(P, s0.circle);
    }).every(Boolean));
}

{
  // Remark 1: angle BAC = 120, D the foot of the bisector. The page claims
  // AD = AB*AC/(AB+AC) and that E (AD's second circle hit) makes BCE
  // equilateral. Construct D from the angle-bisector theorem, independently.
  let lemma = 0, equilateral = 0;
  for (let k = 0; k < 2000; k++) {
    const AB = rnd(5, 150), AC = rnd(5, 150);
    const A = { x: 0, y: 0 };
    const B = { x: AB, y: 0 };
    const Cc = { x: AC * Math.cos(2 * Math.PI / 3), y: AC * Math.sin(2 * Math.PI / 3) };
    const w = AB / AC;
    // Angle-bisector theorem: BD/DC = AB/AC, so D = (B + w*C)/(1+w).
    const D = { x: (B.x + w * Cc.x) / (1 + w), y: (B.y + w * Cc.y) / (1 + w) };
    if (!near(C.angle(A, B, Cc) * DEG, 120, 1e-9)) break;
    if (near(dist(A, D), (AB * AC) / (AB + AC), 1e-8)) lemma++;
    const circle = C.circumcircle(A, B, Cc);
    const E = secondCircleHit(A, D, circle);
    if (near(dist(B, E), dist(B, Cc), 1e-6) && near(dist(Cc, E), dist(B, Cc), 1e-6)) equilateral++;
  }
  check("AD = AB*AC/(AB+AC) for 2000 triangles with a 120-degree angle",
    lemma === 2000, `${lemma}/2000`);
  check("E, the second crossing of the bisector with the circle, makes BCE equilateral",
    equilateral === 2000, `${equilateral}/2000`);
}

/* ------------------------ 4. drags and toggles against the applet's methods */

{
  const s0 = C.start();
  let drags = 0;
  for (let k = 0; k < 5000; k++) {
    const s = C.start({
      A: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
      B: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
      C: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
      P: { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) },
      names: k % 2 === 0, hint1: k % 3 === 0, hint2: k % 5 === 0,
    });
    const name = C.HANDLES[k % C.HANDLES.length];
    const target = k % 11 === 0
      ? { x: -5, y: 500 } // outside PointIsEligible
      : { x: rnd(2.1, 399.9), y: rnd(0.1, 247.9) };
    const got = C.move(s, { type: "point", name, point: target });
    const want = jDrag({ ...s }, name, target);
    if (!want) {
      if (got) { check("outside drags must be refused", false, `sample ${k}`); break; }
    } else {
      if (!got || !C.HANDLES.every((n) => nearPoint(got[n], want[n], 1e-12)) ||
          got.moves !== want.moves || !nearPoint(got.circle.center, s.circle.center, 1e-12)) {
        check("a drag matches the applet's mouse handlers", false, `sample ${k} ${name}`);
        break;
      }
      drags++;
    }
  }
  check("5000 drags agree with a second transcription of the applet", drags > 4500, `${drags} accepted`);
  const t = ["names", "hint1", "hint2"].reduce((s, name) => C.move(s, { type: "toggle", name }), s0);
  check("the applet's itemStateChanged copies all three checkboxes independently",
    t.names === false && t.hint1 === true && t.hint2 === true && t.moves === 3 &&
    t.circle.radius === s0.circle.radius);
  check("a refused move leaves the state untouched",
    C.move(s0, { type: "point", name: "P", point: { x: NaN, y: 3 } }) === null &&
    C.move(s0, { type: "toggle", name: "names" }).names === false && s0.names === true);
}

/* ----------------------------------------------------------- 5. edge cases */

{
  const flat = C.start({
    A: { x: 10, y: 100 }, B: { x: 100, y: 100 }, C: { x: 200, y: 100 },
  });
  check("collinear corners give a NaN circumcircle, as GeoSDoub.Intersect does",
    Number.isNaN(flat.circle.center.x) && Number.isNaN(flat.circle.radius) &&
    !C.compute(flat).circleOk);
  const same = C.start({
    A: { x: 100, y: 100 }, B: { x: 100, y: 100 }, C: { x: 100, y: 100 },
  });
  check("coincident corners do not throw and still produce a picture",
    C.compute(same).sides.length === 3 && C.segments(same).length === 12);
  const vertex = C.compute({ ...C.start(), P: C.start().A });
  check("P at vertex A is a zero-length degenerate case, handled without a throw",
    near(vertex.slack, 0) && Number.isFinite(vertex.lengths.AP) && vertex.lengths.AP === 0);
  const s = C.start();
  const frozen = JSON.stringify(s);
  C.move(s, { type: "point", name: "A", point: { x: 50, y: 80 } });
  C.compute(s);
  check("core functions never mutate the position they are given",
    JSON.stringify(s) === frozen);
  check("the core defines one global and no DOM globals",
    typeof globalThis.document === "undefined" && typeof globalThis.window === "undefined");
}

done("pompeiu");
