#!/usr/bin/env node
"use strict";

/*
 * Logic test for circumcircle-in-equal-segments/circumcircle-in-equal-segments-core.js.
 *
 *   node porting/check-circumcircle-in-equal-segments.mjs
 *
 * The picture makes one claim: with E on BC and F on AD at the same
 * fraction of their sides (BE/BC = DF/DA), the circle through P (the
 * diagonals' meeting), Q (EF on BD) and R (EF on AC) always passes through
 * O, the second meeting of the circles PBC and PAD. It is checked on
 * hundreds of generated quadrilaterals, with the fraction on, past and
 * before the ends of the sides. The same test shows the fraction really
 * must match: unequal fractions, and equal lengths BE = DF in place of
 * equal fractions, both let O leave the circle.
 *
 * Section 3 is a second, literal transcription of the applet's own methods
 * from the bytecode: DoubLine.CreateMidPoint (pointAt), UpdateE/UpdateF and
 * UpgradePoints (the shared coefficient), GeoSDoub.Intersect,
 * FindCircumcenter, GetCircle (radius the mean of the three distances),
 * IntersectCirclesX/Y and Other, and Compute's trail bookkeeping. The two
 * implementations share no geometry code, and their answers are compared
 * on every case.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("circumcircle-in-equal-segments/circumcircle-in-equal-segments-core.js", "CircumcircleInEqualSegmentsCore");

/* ------------------------------------------------ the applet, transcribed again */

const P = (x, y) => ({ x: x, y: y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const midpoint = (a, b) => P((a.x + b.x) / 2, (a.y + b.y) / 2);
const lerp = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);

// DoubLine.CreateMidPoint(1-coef): x = a*(1-coef) + b*coef (weighted to b).
const javaPointAt = (a, b, w) => P(a.x * w + b.x * (1 - w), a.y * w + b.y * (1 - w));
// DoubLine.UpdateMidPoint: the parameter t with the point at a*t + b*(1-t).
function javaParameter(p, a, b) {
  const u = sub(a, b);
  return -dot(u, sub(b, p)) / dot(u, u);
}
// UpdateE / UpdateF with a given coef, and UpgradePoints when E is dragged:
// coef = 1 - m_T, then F is rebuilt; when F is dragged, E is rebuilt.
const javaEF = (v, coef) => [javaPointAt(v[1], v[2], 1 - coef), javaPointAt(v[3], v[0], 1 - coef)];
function javaDragE(v, p) {
  const coef = 1 - javaParameter(p, v[1], v[2]);
  return { coef: coef, ef: javaEF(v, coef) };
}
function javaDragF(v, p) {
  const coef = 1 - javaParameter(p, v[3], v[0]);
  return { coef: coef, ef: javaEF(v, coef) };
}
// GeoSDoub.Intersect(DoubPoint, DoubPoint, DoubPoint, DoubPoint).
function javaIntersectLines(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / den, (c1 * a2 - c2 * a1) / den);
}
// GeoSDoub.FindCircumcenter + GetCircle: radius is the mean distance.
function javaGetCircle(a, b, c) {
  const m1 = midpoint(a, b), m2 = midpoint(b, c);
  const t1 = P(m1.x + (b.y - a.y), m1.y - (b.x - a.x));
  const t2 = P(m2.x + (c.y - b.y), m2.y - (c.x - b.x));
  const o = javaIntersectLines(m1, t1, m2, t2);
  const r = (distance(o, a) + distance(o, b) + distance(o, c)) / 3;
  return { c: o, r: r };
}
// GeoSDoub.IntersectCirclesX / Y, chosen by which centre coordinate differs.
function javaIntersectCirclesX(a, b) {
  const m = -(a.c.y - b.c.y) / (a.c.x - b.c.x);
  const q = (a.c.x * a.c.x - b.c.x * b.c.x + a.c.y * a.c.y - b.c.y * b.c.y
           - a.r * a.r + b.r * b.r) / (2 * (a.c.x - b.c.x));
  const d = q - a.c.x;
  const k = 1 + m * m;
  const c = m * d - a.c.y;
  const disc = c * c - k * (d * d + a.c.y * a.c.y - a.r * a.r);
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const y1 = (-c + root) / k, y2 = (-c - root) / k;
  return [P(m * y1 + q, y1), P(m * y2 + q, y2)];
}
function javaIntersectCirclesY(a, b) {
  const m = -(a.c.x - b.c.x) / (a.c.y - b.c.y);
  const q = (a.c.y * a.c.y - b.c.y * b.c.y + a.c.x * a.c.x - b.c.x * b.c.x
           - a.r * a.r + b.r * b.r) / (2 * (a.c.x - b.c.x));
  const d = q - a.c.y;
  const k = 1 + m * m;
  const c = m * d - a.c.x;
  const disc = c * c - k * (d * d + a.c.x * a.c.x - a.r * a.r);
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const x1 = (-c + root) / k, x2 = (-c - root) / k;
  return [P(x1, m * x1 + q), P(x2, m * x2 + q)];
}
function javaIntersectCircles(a, b) {
  if (Math.abs(a.c.x - b.c.x) > 1) return javaIntersectCirclesX(a, b);
  if (Math.abs(a.c.y - b.c.y) > 1) return javaIntersectCirclesY(a, b);
  return [P(a.c.x, a.c.y), P(a.c.x, a.c.y)];
}
// Canvas.Other: the meeting farthest from the shared point.
function javaOther(points, ref) {
  return distance(points[0], ref) >= distance(points[1], ref) ? points[0] : points[1];
}
// Canvas.Compute, in the applet's own order, for given vertices and coef.
function javaCompute(v, coef) {
  const ef = javaEF(v, coef);
  const p = javaIntersectLines(v[0], v[2], v[1], v[3]);
  const q = javaIntersectLines(ef[0], ef[1], v[1], v[3]);
  const r = javaIntersectLines(ef[0], ef[1], v[0], v[2]);
  const circle = javaGetCircle(p, q, r);
  const pbc = javaGetCircle(p, v[1], v[2]);
  const pad = javaGetCircle(p, v[0], v[3]);
  const pair = javaIntersectCircles(pbc, pad);
  const o = pair ? javaOther(pair, p) : null;
  return { E: ef[0], F: ef[1], P: p, Q: q, R: r, circle: circle, pbc: pbc, pad: pad, O: o };
}
// Compute's trail bookkeeping (CountCircles, CircleSpread 5, NCircles cap).
function javaPushTrail(box, circle, maxCircles) {
  box.count = (box.count + 1) % 5;
  if (box.count === 0 && box.trail.length) box.trail.pop();
  box.trail.push(circle);
  while (box.trail.length > maxCircles) box.trail.shift();
}

/* ---------------------------------------------------------------- 1. the state */

{
  const s = C.start({});
  const W = C.VIEW.width, H = C.VIEW.height;
  const expect = [P(Math.trunc(W / 5), Math.trunc(4 * H / 5)),
                  P(Math.trunc(W / 3), Math.trunc(4 * H / 5)),
                  P(Math.trunc(4 * W / 5), Math.trunc(3 * H / 5)),
                  P(Math.trunc(W / 3), Math.trunc(H / 6))];
  check("the corners start at the applet's integer-division positions",
    s.vertices.every((p, i) => p.x === expect[i].x && p.y === expect[i].y));
  check("the starting fraction is the applet's coef 0.6", s.t === 0.6);
  const ef = C.sidePoints(s);
  check("E is 0.6 of the way from B to C and F 0.6 from D to A",
    Math.abs(C.dist(s.vertices[1], ef[0]) / C.dist(s.vertices[1], s.vertices[2]) - 0.6) < 1e-12
    && Math.abs(C.dist(s.vertices[3], ef[1]) / C.dist(s.vertices[3], s.vertices[0]) - 0.6) < 1e-12);
  check("the illustration has no win and no loss", C.result(s) === null && C.result(C.reset(s)) === null);
  check("the trail starts with the one drawn circle (NCircles = 1)",
    s.trail.length === 1 && s.maxCircles === 1);

  const moved = C.moveVertex(s, 0, P(9999, -9999));
  check("dragging a corner clamps it inside the board",
    moved.vertices[0].x <= C.VIEW.width - C.PAD && moved.vertices[0].y >= C.PAD);
  check("dragging a corner keeps the shared fraction", moved.t === s.t);
  check("moving a corner does not change the state it was given",
    s.vertices[0].x === expect[0].x && s.trail.length === 1 && !s.explored);
  check("moving something marks the picture explored", moved.explored === true);
  check("unknown corners and side points are refused",
    C.moveVertex(s, 4, P(1, 1)) === s && C.moveVertex(s, -1, P(1, 1)) === s
    && C.moveSidePoint(s, 2, P(1, 1)) === s && C.moveSidePoint(s, -1, P(1, 1)) === s);

  const draggedE = C.moveSidePoint(s, 0, P(10, 280));
  check("dragging E projects it onto the line BC",
    C.distanceToLine(C.sidePoints(draggedE)[0], s.vertices[1], s.vertices[2]) < 1e-9);
  const fFrac = C.dist(s.vertices[3], C.sidePoints(draggedE)[1]) / C.dist(s.vertices[3], s.vertices[0]);
  const eFrac = C.dist(s.vertices[1], C.sidePoints(draggedE)[0]) / C.dist(s.vertices[1], s.vertices[2]);
  // (signed fractions: compare through the core's own fraction function)
  check("dragging E slides F to the same fraction of AD",
    Math.abs(C.fractionOnLine(C.sidePoints(draggedE)[1], s.vertices[3], s.vertices[0]) - draggedE.t) < 1e-12
    && Math.abs(C.fractionOnLine(C.sidePoints(draggedE)[0], s.vertices[1], s.vertices[2]) - draggedE.t) < 1e-12
    && eFrac >= 0 && fFrac >= 0);
  const draggedF = C.moveSidePoint(s, 1, P(390, 20));
  check("dragging F projects it onto the line AD and moves E with it",
    C.distanceToLine(C.sidePoints(draggedF)[1], s.vertices[3], s.vertices[0]) < 1e-9
    && Math.abs(C.fractionOnLine(C.sidePoints(draggedF)[0], s.vertices[1], s.vertices[2]) - draggedF.t) < 1e-12);

  // Points may sit on the extension of a side (RestrictToLine, not segment).
  const beyond = C.moveSidePoint(s, 0, lerp(s.vertices[1], s.vertices[2], -0.4));
  check("E can be dragged past B onto the extension, with fraction < 0",
    beyond.t < 0 && Math.abs(beyond.t + 0.4) < 1e-12);
  const clamped = C.clampOnLine(P(9999, -9999), s.vertices[1], s.vertices[2]);
  check("clampOnLine keeps a dragged side point on its line inside the board",
    C.distanceToLine(clamped, s.vertices[1], s.vertices[2]) < 1e-9
    && clamped.x >= C.PAD && clamped.x <= C.VIEW.width - C.PAD
    && clamped.y >= C.PAD && clamped.y <= C.VIEW.height - C.PAD);

  check("the #circles option is clamped to the applet's 1..100",
    C.setMaxCircles(s, 0).maxCircles === 1 && C.setMaxCircles(s, 250).maxCircles === 100
    && C.setMaxCircles(s, 7.9).maxCircles === 7 && C.setMaxCircles(s, NaN).maxCircles === 1);
  check("grabbing a point clears the trail", C.resetTrail(s).trail.length === 0);
  const reset = C.reset(C.setShowHint(C.moveVertex(s, 2, P(30, 30)), false));
  check("reset restores the corners and fraction but keeps the options",
    reset.vertices.every((p, i) => p.x === expect[i].x && p.y === expect[i].y)
    && reset.t === 0.6 && reset.showHint === false && reset.explored === true);
}

/* ------------------------------------- 2. generated quadrilaterals: the claim */

const rand = rng(7718);
const cases = [];
for (let i = 0; i < 900 && cases.length < 240; i++) {
  const v = [P(25 + rand() * 350, 25 + rand() * 250),
             P(25 + rand() * 350, 25 + rand() * 250),
             P(25 + rand() * 350, 25 + rand() * 250),
             P(25 + rand() * 350, 25 + rand() * 250)];
  const polyArea = Math.abs((v[1].x - v[0].x) * (v[3].y - v[0].y)
                          - (v[3].x - v[0].x) * (v[1].y - v[0].y)) / 2
                 + Math.abs((v[2].x - v[1].x) * (v[3].y - v[1].y)
                          - (v[3].x - v[1].x) * (v[2].y - v[1].y)) / 2;
  if (polyArea < 9000) continue;
  // Fractions on the sides, and (every third case) on their extensions.
  const t = (i % 3 === 2) ? -0.5 + rand() * 2 : 0.08 + rand() * 0.84;
  if (Math.abs(t) < 0.05 || Math.abs(t - 1) < 0.05) continue;
  cases.push({ v: v, t: t });
}

let live = 0, finite = 0, onLines = 0, claimHolds = 0, maxGap = 0;
let unequalLeaves = 0, equalLengthsLeaves = 0, offOtherCircles = 0;

for (const { v, t } of cases) {
  const state = { vertices: v, t: t, explored: false, maxCircles: 1, showNames: true, showHint: true, trail: [], trailCount: 0 };
  const g = C.geometry(state);
  if (!g || !g.circle || !g.O) continue;
  const vals = [g.P, g.Q, g.R, g.O, g.E, g.F, g.circle.c]
    .flatMap((p) => [p.x, p.y]).concat([g.circle.r]);
  if (!vals.every(Number.isFinite)) continue;
  live++;

  const near = (a, b) => Math.abs(a - b) < 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
  if (C.distanceToLine(g.P, v[0], v[2]) < 1e-7 && C.distanceToLine(g.P, v[1], v[3]) < 1e-7
      && C.distanceToLine(g.Q, v[1], v[3]) < 1e-7 && C.distanceToLine(g.R, v[0], v[2]) < 1e-7
      && C.distanceToLine(g.E, v[1], v[2]) < 1e-7 && C.distanceToLine(g.F, v[3], v[0]) < 1e-7
      && near(C.fractionOnLine(g.E, v[1], v[2]), t) && near(C.fractionOnLine(g.F, v[3], v[0]), t)) onLines++;

  // The claim: O lies on the circle through P, Q and R.
  const gap = Math.abs(C.dist(g.circle.c, g.O) - g.circle.r);
  maxGap = Math.max(maxGap, gap / Math.max(1, g.circle.r));
  if (gap < 1e-6 * Math.max(1, g.circle.r)) claimHolds++;

  const tol = 1e-4 * Math.max(1, g.circle.r);
  // Necessity, part 1: shift only F's fraction and O leaves the circle.
  {
    const ef2 = [g.E, lerp(v[3], v[0], t + 0.3)];
    const q2 = C.lineIntersection(ef2[0], ef2[1], v[1], v[3]);
    const r2 = C.lineIntersection(ef2[0], ef2[1], v[0], v[2]);
    const c2 = q2 && r2 && C.circumcircle(g.P, q2, r2);
    if (c2 && Math.abs(C.dist(c2.c, g.O) - c2.r) > tol) unequalLeaves++;
  }
  // Necessity, part 2: equal lengths BE = DF (not equal fractions) fails too.
  {
    const beam = C.dist(v[1], g.E);
    const tf = beam / C.dist(v[3], v[0]);
    const ef2 = [g.E, lerp(v[3], v[0], tf)];
    const q2 = C.lineIntersection(ef2[0], ef2[1], v[1], v[3]);
    const r2 = C.lineIntersection(ef2[0], ef2[1], v[0], v[2]);
    const c2 = q2 && r2 && C.circumcircle(g.P, q2, r2);
    if (c2 && Math.abs(C.dist(c2.c, g.O) - c2.r) > tol
        && Math.abs(tf - t) > 1e-3) equalLengthsLeaves++;
  }
  // O is on the two hint circles by construction, but not on (PAB) in
  // general: the claim is about (PBC), (PAD) and (PQR), not all four.
  {
    const pab = C.circumcircle(g.P, v[0], v[1]);
    if (pab && Math.abs(C.dist(pab.c, g.O) - pab.r) > tol) offOtherCircles++;
  }
}

check(`${cases.length} quadrilaterals were generated`, live === cases.length, `${live}/${cases.length}`);
check("P, Q, R, E and F all lie on their lines", onLines === live, `${onLines}/${live}`);
check("O lies on the circle through P, Q and R whenever the fractions match",
  claimHolds === live, `${claimHolds}/${live}`);
check(`the claim holds to ${maxGap.toExponential(1)} of the radius`, maxGap < 1e-9);
check("shifting only F's fraction puts O off the circle",
  unequalLeaves >= Math.floor(live * 0.9), `${unequalLeaves}/${live}`);
check("equal lengths BE = DF do not suffice: O leaves when the fractions differ",
  equalLengthsLeaves >= Math.floor(live * 0.6), `${equalLengthsLeaves}/${live}`);
check("O is not in general on the circle PAB", offOtherCircles >= Math.floor(live * 0.8),
  `${offOtherCircles}/${live}`);

/* --------------------------------- 3. the same answers as the applet's own method */

let liveJ = 0, sameEF = 0, samePQR = 0, sameCircles = 0, sameO = 0, sameDrags = 0, dragCases = 0;
let maxJavaGap = 0;

for (const { v, t } of cases) {
  const state = { vertices: v, t: t, explored: false, maxCircles: 1, showNames: true, showHint: true, trail: [], trailCount: 0 };
  const g = C.geometry(state);
  const j = javaCompute(v, t);
  // The applet's line intersection gives up (NaN) on near-parallel lines;
  // those few cases have no bytecode answer to compare against.
  if (!g || !g.circle || !g.O || !j.O || !Number.isFinite(j.O.x)
      || !Number.isFinite(j.circle.c.x) || !Number.isFinite(j.circle.r)) continue;
  liveJ++;
  const rel = (a, b) => distance(a, b) < 1e-5 * Math.max(1, distance(a, P(0, 0)), distance(b, P(0, 0)));

  if (rel(g.E, j.E) && rel(g.F, j.F)) sameEF++;
  if (rel(g.P, j.P) && rel(g.Q, j.Q) && rel(g.R, j.R)) samePQR++;
  if (rel(g.circle.c, j.circle.c)
      && Math.abs(g.circle.r - j.circle.r) < 1e-5 * Math.max(1, j.circle.r)
      && rel(g.hintPBC.c, j.pbc.c) && rel(g.hintPAD.c, j.pad.c)) sameCircles++;
  if (rel(g.O, j.O)) sameO++;
  maxJavaGap = Math.max(maxJavaGap, Math.abs(distance(j.circle.c, j.O) - j.circle.r) / Math.max(1, j.circle.r));

  // UpgradePoints: drag E (and F) to a stray point; the other follows.
  const stray = P(v[1].x + 137, v[2].y - 91);
  const jd = javaDragE(v, stray);
  const cd = C.moveSidePoint(C.start({ vertices: v, t: t }), 0, stray);
  dragCases++;
  if (Math.abs(cd.t - jd.coef) < 1e-10
      && rel(C.sidePoints(cd)[0], jd.ef[0]) && rel(C.sidePoints(cd)[1], jd.ef[1])) sameDrags++;
  const jdF = javaDragF(v, stray);
  const cdF = C.moveSidePoint(C.start({ vertices: v, t: t }), 1, stray);
  if (Math.abs(cdF.t - jdF.coef) < 1e-10
      && rel(C.sidePoints(cdF)[0], jdF.ef[0]) && rel(C.sidePoints(cdF)[1], jdF.ef[1])) sameDrags++;
}

check("core and bytecode agree on E and F (CreateMidPoint) in every case", sameEF === liveJ, `${sameEF}/${liveJ}`);
check("core and bytecode agree on P, Q and R (Intersect) in every case", samePQR === liveJ, `${samePQR}/${liveJ}`);
check("core and bytecode agree on all three centres and radii (GetCircle)", sameCircles === liveJ, `${sameCircles}/${liveJ}`);
check("core and bytecode agree on O (IntersectCircles + Other) in every case", sameO === liveJ, `${sameO}/${liveJ}`);
check(`the bytecode transcription's circle also passes through O (to ${maxJavaGap.toExponential(1)})`, maxJavaGap < 1e-9);
check("dragging E or F follows UpgradePoints in every case", sameDrags === 2 * dragCases, `${sameDrags}/${2 * dragCases}`);

/* ------------------------------------------------------ 4. the trail, exactly */

{
  // A scripted sequence of circles through the bookkeeping, transcribed
  // twice (core pushCircle vs the javaPushTrail above).
  const fake = (i) => ({ c: P(i, -i), r: i + 0.5 });
  const seq = [];
  for (let i = 0; i < 37; i++) seq.push(fake(i));
  for (const max of [1, 2, 3, 5, 100]) {
    let coreTrail = [], coreCount = 0;
    const box = { trail: [], count: 0 };
    let ok = true;
    for (const c of seq) {
      const out = C.pushCircle(coreTrail, coreCount, c, max);
      coreTrail = out.trail; coreCount = out.count;
      javaPushTrail(box, c, max);
      if (coreTrail.length !== box.trail.length
          || coreTrail.some((p, i) => p.r !== box.trail[i].r || p.c.x !== box.trail[i].c.x)) ok = false;
    }
    check(`the trail matches Compute's bookkeeping at ${max} circle(s)`, ok);
  }

  // Driving the core through real moves: every retained circle is a (PQR)
  // circle of some position visited, so each one passes through that
  // position's O — and with the trail full, the newest is the current one.
  let s = C.start({ maxCircles: 4 });
  const spots = [P(60, 210), P(350, 90), P(210, 250), P(90, 60)];
  for (let k = 0; k < 14; k++) {
    s = C.moveVertex(s, k % 4, spots[k % 4]);
    s = C.moveSidePoint(s, k % 2, P(120 + 13 * k, 240 - 9 * k));
    const g = C.geometry(s);
    if (!g || !g.circle) { check("a scripted move keeps a drawable circle", false); break; }
    const last = s.trail[s.trail.length - 1];
    check("the newest retained circle is the current circle",
      Math.abs(last.r - g.circle.r) < 1e-9 && C.dist(last.c, g.circle.c) < 1e-9);
  }
  check("the trail never grows past #circles", s.trail.length <= 4, `${s.trail.length}`);
  check("shrinking #circles keeps the newest circles",
    C.setMaxCircles(s, 2).trail.every((c, i) => c === s.trail[s.trail.length - 2 + i]));
}

/* ------------------------------- 5. the initial drawing and the degenerate case */

{
  const s = C.start({});
  const g = C.geometry(s);
  const j = javaCompute(s.vertices, s.t);
  check("the opening drawing has a circle through P, Q, R and O",
    !!g && !!g.circle && !!g.O && g.gap < 1e-9 * Math.max(1, g.circle.r));
  check("the opening O matches the bytecode transcription", distance(g.O, j.O) < 1e-6);

  // A parallelogram: the diagonals bisect each other, EF passes through P
  // for every fraction, so Q = R = P and there is no circle to draw.
  const para = [P(60, 60), P(300, 80), P(340, 230), P(100, 210)];
  const gp = C.geometry({ vertices: para, t: 0.45, explored: false, maxCircles: 1, showNames: true, showHint: true, trail: [], trailCount: 0 });
  check("in a parallelogram EF goes through P, so the circle is degenerate",
    !gp || !gp.circle || (C.dist(gp.Q, gp.P) < 1e-9 && C.dist(gp.R, gp.P) < 1e-9));

  const words = C.describe(s);
  check("the status states the claim", /passes through O/.test(words));
}

done("circumcircle-in-equal-segments");
