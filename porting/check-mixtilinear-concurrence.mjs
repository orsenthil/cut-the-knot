#!/usr/bin/env node
"use strict";

/*
 * Logic test for mixtilinear-concurrence/mixtilinear-concurrence-core.js.
 *
 *   node porting/check-mixtilinear-concurrence.mjs
 *
 * Checked: the applet's start picture and its three draggable corners; a second,
 * literal transcription of GetTouchyCircle / GetIncircle / CommonPoint / Compute
 * and of the GeoSDoub helpers they call, compared with the core over 240
 * generated configurations (vertices on the circle, inside it, the applet's
 * own outside starting shape, and general positions); and both claims on the
 * page — AA', BB', CC' meet in one point, and that point lies on OI. The check
 * also tests the limit the page states in parentheses: when the applet's + root
 * produces a circle enclosing the given circle, those three circles are not the
 * page's mixtilinear incircles, and the theorem need not hold. One pinned such
 * position is kept so that the port does not quietly "fix" the applet's root.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("mixtilinear-concurrence/mixtilinear-concurrence-core.js", "MixtilinearConcurrenceCore");

const { sub, cross, dist } = C;
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePt = (p, q, tol) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const finitePt = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

function allAt(label, cases, fn, note = "") {
  let bad = null;
  for (const args of cases) if (!fn(args) && !bad) bad = args;
  check(label + (bad ? ` (first failure ${JSON.stringify(bad)})` : ""), !bad, note);
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("start: the applet's A is width/3 and min/10 down", s.A, { x: 400 / 3, y: 30 });
  equal("start: the applet's B is width/4, height minus min/5", s.B, { x: 100, y: 240 });
  equal("start: the applet's C is 4·width/5, height minus min/5", s.C, { x: 320, y: 240 });
  equal("start: the fixed circle is centred in the panel, 0.8·min/2 across", s.circle,
    { center: { x: 200, y: 150 }, radius: 120 });
  equal("start: names on, incircle and OI line off, like the checkboxes",
    [s.showNames, s.showIncircle, s.showLine], [true, false, false]);

  const w = C.start({ width: 500, height: 400 });
  equal("start: another panel size uses min(width,height)/5 = 80",
    [w.A.y, w.B.y, w.circle.radius], [40, 320, 160]);
  const explicit = C.start({ points: { A: { x: 1, y: 2 }, B: { x: 3, y: 4 }, C: { x: 5, y: 6 } },
    circle: { center: { x: 7, y: 8 }, radius: 9 }, showNames: false, showIncircle: true, showLine: true });
  equal("start: explicit points and circle are copied", [explicit.A, explicit.circle],
    [{ x: 1, y: 2 }, { center: { x: 7, y: 8 }, radius: 9 }]);
  equal("start: explicit display flags are kept",
    [explicit.showNames, explicit.showIncircle, explicit.showLine], [false, true, true]);

  const moved = C.move(s, { point: "B", x: 50, y: 90 });
  equal("move: only the named corner changes", [moved.A, moved.B, moved.C],
    [s.A, { x: 50, y: 90 }, s.C]);
  check("move: the starting object is left alone", s.B.x === 100 && s.B.y === 240);
  check("move: an unknown handle is refused", C.move(s, { point: "O", x: 1, y: 2 }) === null);
  check("move: a non-finite coordinate is refused", C.move(s, { point: "A", x: NaN, y: 2 }) === null);
  check("move: a missing move is refused", C.move(s, null) === null);
  equal("move: the circle cannot be dragged like a corner", C.move(s, { point: "C", x: 7, y: 8 }).circle, s.circle);

  const pos = C.position(s);
  pos.A.x = 999;
  pos.circle.center.x = 999;
  check("position: plain data is a copy, not a live reference", s.A.x === 400 / 3 && s.circle.center.x === 200);
  check("a demo has no win or loss anywhere", C.result(s) === null && C.result(moved) === null);
}

/* --------------------------- 2. a second transcription of the applet's code */

const sq = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
const aDist = (p, q) => Math.sqrt(sq(p, q));
function aAngle(P, Q, R) {
  const num = (sq(P, Q) + sq(P, R) - sq(Q, R)) / 2;
  return Math.acos(num / (aDist(P, Q) * aDist(P, R)));
}
function aOrientation(P, Q, R) {
  const s = R.x * (P.y - Q.y) + R.y * (Q.x - P.x) + P.x * Q.y - Q.x * P.y;
  return s > 0 ? 1 : -1;
}
function aRotate(P, Q, angle, sign) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  return {
    x: P.x + cs * (Q.x - P.x) - sign * sn * (Q.y - P.y),
    y: P.y + sign * sn * (Q.x - P.x) + cs * (Q.y - P.y),
  };
}
/* GeoSDoub.Intersect: line coefficients, determinant cutoff 1, NaN if flat. */
function aIntersect(P, Q, R, S) {
  const a1 = P.y - Q.y, b1 = Q.x - P.x, c1 = P.x * Q.y - P.y * Q.x;
  const a2 = R.y - S.y, b2 = S.x - R.x, c2 = R.x * S.y - R.y * S.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}
function aBisector(P, Q, R) {
  return aIntersect(P, aRotate(P, Q, aAngle(P, Q, R) / 2, aOrientation(P, Q, R)), Q, R);
}
function aNearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (sq(a, p) < 0.1) return { x: p.x, y: p.y };
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}
function aIncenter(A, B, Cc) {
  const sign = aOrientation(A, B, Cc);
  return aIntersect(
    A, aRotate(A, B, aAngle(A, B, Cc) / 2, sign),
    B, aRotate(B, Cc, aAngle(B, Cc, A) / 2, sign),
  );
}
function aIncircle(A, B, Cc) {
  const I = aIncenter(A, B, Cc);
  const r = (aDist(I, aNearest(I, A, B)) + aDist(I, aNearest(I, B, Cc)) +
    aDist(I, aNearest(I, Cc, A))) / 3;
  return { center: I, radius: r };
}
/* GetTouchyCircle, straight from its bytecode: bisector, unit direction,
 * b = (V−O)·u + R·sin(half), c = |V−O|²−R², t = (−b+√(b²−a·c))/a. */
function aTouchy(V, P, Q, cir) {
  const bis = aBisector(V, P, Q);
  const d = aDist(bis, V);
  const u = { x: (bis.x - V.x) / d, y: (bis.y - V.y) / d };
  const half = aAngle(V, P, Q) / 2;
  const a = Math.cos(half) ** 2;
  const b = (V.x - cir.center.x) * u.x + (V.y - cir.center.y) * u.y + cir.radius * Math.sin(half);
  const c = sq(V, cir.center) - cir.radius * cir.radius;
  const disc = b * b - a * c;
  if (disc < 0) return null;
  const t = (-b + Math.sqrt(disc)) / a;
  const center = { x: V.x + t * u.x, y: V.y + t * u.y };
  return { center, radius: aDist(center, aNearest(center, V, P)) };
}
function aCommon(c1, c2) {
  const dx = c2.center.x - c1.center.x, dy = c2.center.y - c1.center.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  const s = d / c2.radius;
  return { x: c2.center.x + dx / s, y: c2.center.y + dy / s };
}
function aCompute(A, B, Cc, circle) {
  const circles = [aTouchy(A, B, Cc, circle), aTouchy(B, Cc, A, circle), aTouchy(Cc, A, B, circle)];
  const inc = aIncircle(A, B, Cc);
  const touches = circles.map((c) => c && c.radius !== 0 ? aCommon(circle, c) : null);
  const M = touches[0] && touches[1] ? aIntersect(A, touches[0], B, touches[1]) : null;
  return { circles, inc, touches, M };
}

/* ------------------------------------- 3. configurations, and the two claims */

const random = rng(20261128);
const configs = [];
const modes = [
  // Yiu's case: the three corners on the given circle.
  () => {
    const O = { x: 200, y: 150 }, R = 40 + random() * 80;
    const ang = [random() * 6.283, random() * 6.283, random() * 6.283];
    return { A: { x: O.x + R * Math.cos(ang[0]), y: O.y + R * Math.sin(ang[0]) },
      B: { x: O.x + R * Math.cos(ang[1]), y: O.y + R * Math.sin(ang[1]) },
      C: { x: O.x + R * Math.cos(ang[2]), y: O.y + R * Math.sin(ang[2]) }, circle: { center: O, radius: R } };
  },
  // Lee's stated case: the whole triangle inside the given circle.
  () => {
    const O = { x: 200, y: 150 }, R = 60 + random() * 60;
    let p;
    do {
      p = [{ x: 30 + random() * 340, y: 20 + random() * 260 },
        { x: 30 + random() * 340, y: 20 + random() * 260 },
        { x: 30 + random() * 340, y: 20 + random() * 260 }];
    } while (p.some((q) => dist(q, O) > R - 3));
    return { A: p[0], B: p[1], C: p[2], circle: { center: O, radius: R } };
  },
  // The applet's own starting shape: A high, B and C low, often outside.
  () => ({
    A: { x: 20 + random() * 360, y: 10 + random() * 60 },
    B: { x: 20 + random() * 160, y: 220 + random() * 70 },
    C: { x: 240 + random() * 140, y: 220 + random() * 70 },
    circle: { center: { x: 200, y: 150 }, radius: 60 + random() * 60 },
  }),
  // Corners and circle anywhere in the panel, keeping the triangle non-flat.
  () => ({
    A: { x: 20 + random() * 360, y: 10 + random() * 280 },
    B: { x: 20 + random() * 360, y: 10 + random() * 280 },
    C: { x: 20 + random() * 360, y: 10 + random() * 280 },
    circle: { center: { x: 180 + random() * 40, y: 130 + random() * 40 }, radius: 30 + random() * 90 },
  }),
];

for (let mode = 0; mode < modes.length; mode++) {
  let kept = 0;
  for (let i = 0; i < 20000 && kept < 60; i++) {
    const s = modes[mode]();
    if (Math.abs(cross(sub(s.B, s.A), sub(s.C, s.A))) < 400) continue;
    const f = C.figure(s);
    if (!f.allInside || !finitePt(f.M) || !finitePt(f.M2) || !finitePt(f.M3) ||
        !finitePt(f.incircle.center) || f.concurrency === null || f.collinearity === null ||
        dist(f.circle.center, f.incircle.center) < 1e-6) continue;
    configs.push({ ...s, mode, f });
    kept++;
  }
  check(`configuration generator: 60 usable positions of mode ${mode}`, kept === 60);
}
check("all 240 configurations are distinct triangles", configs.length === 240);
configs.push({ ...C.start({}), mode: 4, f: C.figure(C.start({})) });

const figures = configs.map((s) => s.f);
const literal = configs.map((s) => aCompute(s.A, s.B, s.C, s.circle));

allAt("transcription: all three circle centres and radii agree with the core",
  figures.map((f, i) => [f, literal[i]]),
  ([f, a]) => f.circles.every((c, k) => closePt(c.center, a.circles[k].center, 1e-8) &&
    close(c.radius, a.circles[k].radius, 1e-8 * Math.max(1, c.radius))));
allAt("transcription: the incenter and its radius agree",
  figures.map((f, i) => [f, literal[i]]),
  ([f, a]) => closePt(f.incircle.center, a.inc.center, 1e-8) &&
    close(f.incircle.radius, a.inc.radius, 1e-8));
allAt("transcription: A', B', C' agree with CommonPoint",
  figures.map((f, i) => [f, literal[i]]),
  ([f, a]) => f.touches.every((p, k) => closePt(p, a.touches[k], 1e-8)));
allAt("transcription: the applet's M = AA' ∩ BB' agrees",
  figures.map((f, i) => [f, literal[i]]),
  ([f, a]) => closePt(f.M, a.M, 1e-7));

allAt("each circle touches the two sides at its vertex",
  configs.map((s) => [s, s.f]),
  ([s, f]) => {
    const sides = [[s.A, s.B], [s.A, s.C]]; // circle at A
    const sideB = [[s.B, s.C], [s.B, s.A]]; // circle at B
    const sideC = [[s.C, s.A], [s.C, s.B]]; // circle at C
    return [sides, sideB, sideC].every((pair, k) => pair.every(([p, q]) =>
      close(C.distToLine(f.circles[k].center, p, q), f.circles[k].radius,
        1e-6 * Math.max(1, f.circles[k].radius))));
  });
allAt("each circle touches the given circle from inside",
  figures.map((f) => f),
  (f) => f.circles.every((c) => close(dist(c.center, f.circle.center), f.circle.radius - c.radius,
    1e-8 * Math.max(1, f.circle.radius))));
allAt("A', B', C' lie on both circles",
  configs.map((s) => s.f),
  (f) => f.touches.every((p, k) => close(dist(p, f.circle.center), f.circle.radius, 1e-7) &&
    close(dist(p, f.circles[k].center), f.circles[k].radius, 1e-7)));
allAt("the incircle centre is equally far from all three sides",
  configs.map((s) => [s, s.f]),
  ([s, f]) => {
    const I = f.incircle.center, a = C.distToLine(I, s.A, s.B);
    return close(a, C.distToLine(I, s.B, s.C), 1e-7) &&
      close(a, C.distToLine(I, s.C, s.A), 1e-7);
  });

allAt("page claim 1: AA', BB' and CC' meet in one point (all 241 cases)",
  figures.map((f) => f),
  (f) => f.concurrency !== null && f.concurrency < 1e-7 * Math.max(1, f.circle.radius));
allAt("page claim 2: that point M lies on the line OI (all 241 cases)",
  figures.map((f) => f),
  (f) => f.collinearity !== null && f.collinearity < 1e-7 * Math.max(1, f.circle.radius));
allAt("the theorem holds beyond Lee's stated inside-the-circle case",
  configs.filter((s) => s.mode === 2 || s.mode === 3).map((s) => s.f),
  (f) => f.concurrency < 1e-7 * Math.max(1, f.circle.radius) &&
    f.collinearity < 1e-7 * Math.max(1, f.circle.radius));
check("the applet's starting picture also satisfies both claims",
  figures[figures.length - 1].concurrency < 1e-7 &&
  figures[figures.length - 1].collinearity < 1e-7);
allAt("no configuration is a win or a loss", configs.map((s) => s),
  (s) => C.result(s) === null);

/* ---------------------------- 4. the limits of the applet's quadratic root */

{
  // Pinned against the running applet's own + root. Here each constructed circle
  // encloses the given one instead of lying inside it, so the page's hypothesis
  // fails. The port keeps the applet's behaviour; it does not switch roots.
  const s = {
    A: { x: 320.71659594774246, y: 205.26943041943014 },
    B: { x: 94.36098823323846, y: 163.1896288599819 },
    C: { x: 166.2869790289551, y: 100.62251904048026 },
    circle: { center: { x: 200, y: 150 }, radius: 21.43646316137165 },
  };
  const f = C.figure(s), a = aCompute(s.A, s.B, s.C, s.circle);
  check("outer root: all three circles still exist", f.circles.every((c) => c && c.radius > 0));
  check("outer root: the page's inside-the-circle hypothesis fails", !f.allInside);
  check("outer root: the theorem is genuinely not true here",
    f.concurrency > 5 && f.collinearity > 1,
    `concurrency ${f.concurrency}, collinearity ${f.collinearity}`);
  check("outer root: the second transcription chooses the same root",
    f.circles.every((c, k) => closePt(c.center, a.circles[k].center, 1e-8) &&
      close(c.radius, a.circles[k].radius, 1e-8)) && closePt(f.M, a.M, 1e-7));
  check("the pinned radii are reproduced",
    f.circles.every((c, k) => close(c.radius, [27.877978218643474, 62.390461683344654,
      82.7178433952238][k], 1e-8)));
}

{
  // Nearly collinear corners: GeoSDoub.Intersect returns NaN rather than a
  // huge point, and both transcriptions must keep that quirk.
  const s = { A: { x: 10, y: 10 }, B: { x: 200, y: 10.1 }, C: { x: 390, y: 10.2 },
    circle: { center: { x: 200, y: 150 }, radius: 100 } };
  const f = C.figure(s), a = aCompute(s.A, s.B, s.C, s.circle);
  check("near-flat triangle: the applet's intersection gives NaN", !finitePt(a.M));
  check("near-flat triangle: the core agrees", !finitePt(f.M) && f.concurrency === null);
  check("near-flat triangle: measure is reported as unavailable, not as a success",
    f.collinearity === null && !(f.concurrency < 0));
  check("a moved corner keeps the fixed circle", C.move(s, { point: "A", x: 5, y: 5 }).circle === s.circle);
  check("the demo cannot end in any position", C.result(s) === null);
}

done("mixtilinear-concurrence");
