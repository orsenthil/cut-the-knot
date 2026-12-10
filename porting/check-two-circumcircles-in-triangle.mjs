#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-circumcircles-in-triangle/two-circumcircles-in-triangle-core.js.
 *
 *   node porting/check-two-circumcircles-in-triangle.mjs
 *
 * The claims checked here are the ones the picture makes:
 *   - O (centre of circumcircle APC) lies on AC exactly when O' (centre
 *     of circumcircle BPC) lies on BC; both happen exactly when angle
 *     APC (and BPC) is a right angle, i.e. CP is perpendicular to AB.
 *   - In that special position M is the midpoint of CD, so CM = DM;
 *     angles AMC, CMO' and CDB are right angles and MO' is parallel BD.
 *   - BM = DM does NOT follow (a counter-example is exhibited below);
 *     the equal pair is CM and DM.
 *   - MO' is parallel to BD in every position of P, not only the
 *     special one; the angles AMC, CMO' and CDB then agree as line
 *     directions (equal or supplementary, by the order on their lines).
 * The core is also compared, point by point, with a second literal
 * transcription of the applet's own Compute(): circumcentres from
 * intersecting perpendicular bisectors, circle/line intersections from
 * the quadratic equation, Other() picking the intersection that is not
 * the named vertex, GetCircle's mean radius, and the "finished" test
 * dist(midpoint AC, O) + dist(midpoint BC, O') < 2.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-circumcircles-in-triangle/two-circumcircles-in-triangle-core.js", "TwoCircumcirclesInTriangleCore");

/* ------------------------------------------- the applet's own construction */

const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const add = (a, b) => P(a.x + b.x, a.y + b.y);
const mul = (a, t) => P(a.x * t, a.y * t);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a, b) => P((a.x + b.x) / 2, (a.y + b.y) / 2);

function intersectLines(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c);
  const den = cross(r, s);
  return P(a.x + r.x * cross(sub(c, a), s) / den,
           a.y + r.y * cross(sub(c, a), s) / den);
}
// GeoSDoub.FindCircumcenter: intersection of two perpendicular bisectors.
function findCircumcenter(a, b, c) {
  const ab = mid(a, b), bc = mid(b, c);
  const t1 = P(ab.x + (b.y - a.y), ab.y - (b.x - a.x));
  const t2 = P(bc.x + (c.y - b.y), bc.y - (c.x - b.x));
  return intersectLines(ab, t1, bc, t2);
}
// GetCircle: centre from FindCircumcenter, radius the mean of the three
// centre-to-vertex distances.
function getCircle(a, b, c) {
  const o = findCircumcenter(a, b, c);
  return { c: o, r: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
}
// GeoSDoub.Intersect(DoubLine, DoubCircle), from the quadratic equation
// |v + s*d - centre|^2 = r^2 along the line through v towards `towards`.
function intersectLineCircle(v, towards, circle) {
  const d = sub(towards, v);
  const f = sub(v, circle.c);
  const qa = dot(d, d), qb = 2 * dot(f, d), qc = dot(f, f) - circle.r * circle.r;
  const disc = Math.max(0, qb * qb - 4 * qa * qc);
  const sq = Math.sqrt(disc);
  return [add(v, mul(d, (-qb - sq) / (2 * qa))), add(v, mul(d, (-qb + sq) / (2 * qa)))];
}
// TwoCircumcirclesInTriangleCanvas.Other: the first intersection unless
// it is within 1 of the named vertex, in which case the second.
function other(points, vertex) {
  return dist(points[0], vertex) >= 1 ? points[0] : points[1];
}
// TwoCircumcirclesInTriangleCanvas.Compute(), method for method.
function appletCompute(a, b, c, p) {
  if (dist(p, a) < 2 || dist(p, b) < 2) return null; // NoDraw near the ends
  const circleA = getCircle(a, p, c);
  const circleB = getCircle(b, p, c);
  const M = other(intersectLineCircle(a, circleB.c, circleA), a);
  const D = other(intersectLineCircle(c, M, circleB), c);
  return {
    circleA, circleB, M, D,
    finished: dist(mid(a, c), circleA.c) + dist(mid(b, c), circleB.c) < 2,
  };
}

/* ------------------------------------------------------------- test cases */

const exactTriangles = [
  ["isosceles", P(60, 240), P(340, 240), P(180, 60)],
  ["scalene", P(50, 220), P(350, 200), P(120, 50)],
  ["apex right", P(70, 230), P(330, 180), P(260, 60)],
  ["apex left", P(80, 200), P(320, 240), P(100, 60)],
  ["obtuse at C", P(60, 220), P(340, 220), P(200, 170)],
  ["tilted base", P(90, 260), P(340, 140), P(150, 70)],
];

/** Fraction along A->B of the foot of the perpendicular from C. */
function footT(a, b, c) {
  const v = sub(b, a);
  return dot(sub(c, a), v) / dot(v, v);
}
function at(a, b, t) { return P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t); }

function usable(a, b, c) {
  const area = Math.abs(cross(sub(b, a), sub(c, a))) / 2;
  if (area < 2500) return false;
  const ang = [C.angle(a, b, c), C.angle(b, a, c), C.angle(c, a, b)];
  return ang.every((x) => x > 0.12 && x < 2.95)
    && [dist(b, c), dist(a, c), dist(a, b)].every((s) => s > 60);
}

/* Cases: every exact triangle at many fractions t along AB, at its foot
 * fraction, and offset from the foot; plus generated triangles likewise. */
const cases = []; // {name, a, b, c, p, foot:boolean}
for (const [name, a, b, c] of exactTriangles) {
  const tf = footT(a, b, c);
  for (let t = 0.08; t <= 0.921; t += 0.04) {
    cases.push({ name: `${name}-t${t.toFixed(2)}`, a, b, c, p: at(a, b, t), foot: false });
  }
  if (tf > 0.08 && tf < 0.92) {
    cases.push({ name: `${name}-foot`, a, b, c, p: at(a, b, tf), foot: true });
    for (const dt of [-0.06, -0.02, 0.001, 0.02, 0.06]) {
      const t = tf + dt;
      if (t > 0.05 && t < 0.95) cases.push({ name: `${name}-foot${dt}`, a, b, c, p: at(a, b, t), foot: false });
    }
  }
}
{
  const rand = rng(20261210);
  let made = 0;
  while (made < 400) {
    const a = P(30 + rand() * 80, 190 + rand() * 80);
    const b = P(300 + rand() * 70, 160 + rand() * 110);
    const c = P(80 + rand() * 240, 30 + rand() * 110);
    if (!usable(a, b, c)) continue;
    const tf = footT(a, b, c);
    const t = 0.12 + rand() * 0.76;
    cases.push({ name: `random-${made}`, a, b, c, p: at(a, b, t), foot: false });
    if (tf > 0.1 && tf < 0.9 && made % 3 === 0) {
      cases.push({ name: `random-${made}-foot`, a, b, c, p: at(a, b, tf), foot: true });
    }
    made++;
  }
}

/* ------------------------------------------------------------ 1. the core */

{
  const s = C.start({});
  check("start: names on, hint off, nothing explored yet",
    s.options.names === true && s.options.hint === false && s.explored === false);
  check("start: P is 0.3 of the way from A to B and on segment AB",
    Math.abs(s.t - 0.3) < 1e-12 && C.distanceToLine(s.P, s.A, s.B) < 1e-9
    && s.t > 0 && s.t < 1);
  check("start has no result, and a geometry exists", C.result(s) === null && !!C.geometry(s));

  const movedA = C.move(s, "A", P(100, 210));
  check("dragging A keeps P's fraction of AB (and the old state is intact)",
    Math.abs(movedA.t - 0.3) < 1e-12 && dist(movedA.P, C.pointAt(movedA.A, movedA.B, 0.3)) < 1e-9
    && dist(s.A, C.HOME.A) < 1e-12 && movedA.explored === true);
  const movedB = C.move(s, "B", P(300, 250));
  check("dragging B keeps P's fraction of AB",
    Math.abs(movedB.t - 0.3) < 1e-12 && dist(movedB.P, C.pointAt(movedB.A, movedB.B, 0.3)) < 1e-9);
  const movedP = C.move(s, "P", P(180, 90));
  check("dragging P projects it onto AB and stores the new fraction",
    C.distanceToLine(movedP.P, movedP.A, movedP.B) < 1e-9 && movedP.t > 0.3 && movedP.t < 0.5);
  const beyond = C.move(s, "P", P(9999, 240));
  check("dragging P past B stops at B (t clamped to the segment)", beyond.t === 1);
  const clampedC = C.move(s, "C", P(9999, -9999));
  check("dragging C clamps to the board", clampedC.C.x <= C.VIEW.width - C.PAD && clampedC.C.y >= C.PAD);
  check("an unknown handle and a bad point are refused",
    C.move(s, "Z", P(1, 1)) === s && C.move(s, "A", { x: NaN, y: 1 }) === s);
  const optioned = C.setOption(s, "hint", true);
  check("toggling an option keeps the old state", optioned.options.hint && !s.options.hint && optioned.explored);
  check("reset keeps the options and restores the home triangle",
    C.reset(optioned).options.hint === true && dist(C.reset(optioned).A, s.A) < 1e-12
    && C.reset(optioned).explored === true);
  check("an explored state reports done (a demo: no win or loss)", C.result(optioned) === "done");

  const atEnd = C.move(s, "P", s.A);
  check("P at A: no geometry is drawn (the end tolerance)",
    C.geometry(atEnd) === null && /too close/.test(C.describe(atEnd)));
  const footHome = C.move(s, "P", P(180, 240)); // foot of the altitude from C(180,60)
  const gf = C.geometry(footHome);
  check("the home triangle at its foot: finished, both centres on their sides",
    !!gf && gf.finished && gf.distOToMidAC < 1e-9 && gf.distOpToMidBC < 1e-9);
  check("finished status quotes the equal lengths CM and DM",
    /CM =/.test(C.describe(footHome)) && /DM =/.test(C.describe(footHome)));
  check("hint status names the right angles and the parallel",
    /right angles/.test(C.describe(C.setOption(footHome, "hint", true))));
  check("unfinished status says both centres are off their sides",
    /off AC/.test(C.describe(s)));
}

/* --------------------------------- 2. the claims, on every generated case */

let live = 0, feet = 0, circlesOk = 0, constructionOk = 0, appletOk = 0;
let equivOk = 0, angleSumOk = 0, thalesOk = 0, footZeroOk = 0;
let suppOk = 0, equalAnglesOk = 0, parallelOk = 0;
let specialOk = 0, specialAnglesOk = 0, midOk = 0, bdOk = 0;
let bmCounterexamples = 0, tolUnlocks = 0, farNotFinished = 0;
let maxErr = 0, maxAppletErr = 0;
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;

for (const { name, a, b, c, p, foot } of cases) {
  const g = C.compute(a, b, c, p);
  const x = appletCompute(a, b, c, p);
  if (!g || !x) continue;
  // Skip near-degenerate constructions (a tangent second point, say).
  if (dist(g.M, a) < 5 || dist(g.D, c) < 5 || dist(g.Op, a) < 5 || dist(g.M, c) < 5) continue;
  live++;
  if (foot) feet++;

  const vals = [g.O.x, g.O.y, g.Op.x, g.Op.y, g.M.x, g.M.y, g.D.x, g.D.y,
                g.circleA.r, g.circleB.r];
  maxErr = Math.max(maxErr, 0);

  // The two circles really pass through their three defining points.
  const onErr = Math.max(
    ...[g.A, g.P, g.C].map((q) => Math.abs(dist(g.O, q) - g.circleA.r)),
    ...[g.B, g.P, g.C].map((q) => Math.abs(dist(g.Op, q) - g.circleB.r)),
    Math.abs(dist(g.O, g.M) - g.circleA.r),
    Math.abs(dist(g.Op, g.D) - g.circleB.r));
  maxErr = Math.max(maxErr, onErr);
  if (onErr < 1e-6) circlesOk++;

  // M is on line A-O' and on circle A; D is on line C-M and on circle B.
  if (C.distanceToLine(g.M, a, g.Op) < 1e-6 && C.distanceToLine(g.D, c, g.M) < 1e-6
      && dist(g.M, a) > 1e-6 && dist(g.D, c) > 1e-6) constructionOk++;

  // Second transcription: same centres, points, radii and finished flag.
  const errs = [dist(g.O, x.circleA.c), dist(g.Op, x.circleB.c),
    dist(g.M, x.M), dist(g.D, x.D),
    Math.abs(g.circleA.r - x.circleA.r), Math.abs(g.circleB.r - x.circleB.r)];
  const worst = Math.max(...errs);
  maxAppletErr = Math.max(maxAppletErr, worst);
  if (worst < 1e-6 && g.finished === x.finished) appletOk++;

  // The equivalence at the heart of the picture: the two centres reach
  // their sides together.  At the foot both distances vanish; away from
  // it, neither does.
  const oOn = g.distOToMidAC < 1e-7, opOn = g.distOpToMidBC < 1e-7;
  if (oOn === opOn) equivOk++;
  if (foot && near(g.distOToMidAC, 0, 1e-6) && near(g.distOpToMidBC, 0, 1e-6)
      && near(g.finishErr, 0, 1e-6)) footZeroOk++;

  // Supplementary angles at P, and Thales: distance from O to the
  // midpoint of AC is R_A * |cos(angle APC)| (likewise for O').
  if (near(g.angles.APC + g.angles.BPC, Math.PI, 1e-9)) angleSumOk++;
  const thalesErr = Math.abs(g.distOToMidAC - g.circleA.r * Math.abs(Math.cos(g.angles.APC)))
                  + Math.abs(g.distOpToMidBC - g.circleB.r * Math.abs(Math.cos(g.angles.BPC)));
  maxErr = Math.max(maxErr, thalesErr);
  if (thalesErr < 1e-6) thalesOk++;

  // In every position the *line* directions agree: angle CMO' is equal
  // to angle AMC or supplementary to it (whichever the order of A, M, O'
  // on their line gives — cos^2 cannot tell the two apart), angle CDB
  // likewise matches angle CMO', and MO' is parallel to BD.  In the
  // special position all three angles are right, so the distinction
  // disappears there; the absolute-angle versions fail in general, as
  // the counts above honestly record by testing cos^2 instead.
  if (near(Math.cos(g.angles.CMOp) ** 2, Math.cos(g.angles.AMC) ** 2, 1e-9)) suppOk++;
  if (near(Math.cos(g.angles.CDB) ** 2, Math.cos(g.angles.CMOp) ** 2, 1e-9)) equalAnglesOk++;
  const sinPar = Math.abs(cross(sub(g.M, g.Op), sub(g.D, b)))
    / Math.max(1e-9, dist(g.M, g.Op) * dist(g.D, b));
  maxErr = Math.max(maxErr, sinPar);
  if (sinPar < 1e-7) parallelOk++;

  // In the special position: M is the midpoint of CD (CM = DM) and the
  // three angles of the hint are right angles.
  if (foot) {
    if (near(g.lengths.CM, g.lengths.DM, 1e-6) && dist(g.M, mid(c, g.D)) < 1e-6) specialOk++;
    if (near(g.angles.AMC, Math.PI / 2, 1e-7) && near(g.angles.CMOp, Math.PI / 2, 1e-7)
        && near(g.angles.CDB, Math.PI / 2, 1e-7)) specialAnglesOk++;
    if (dist(g.M, mid(c, g.D)) < 1e-6) midOk++;
    // The equal pair is CM and DM — not BM: count foot cases where
    // |BM - DM| is plainly more than a drawing tolerance.
    if (Math.abs(g.lengths.BM - g.lengths.DM) > 1) bmCounterexamples++;
  }

  // The hint line is B-D, except in the D = B limit where the applet
  // draws the tangent to circle B at D (perpendicular to radius O'D).
  if (!g.bd.tangent && dist(g.bd.p, b) < 1e-9 && dist(g.bd.q, g.D) < 1e-9) bdOk++;
  else if (g.bd.tangent && near(dot(sub(g.bd.q, g.bd.p), sub(g.D, g.Op)), 0, 1e-6)
           && C.distanceToLine(g.D, g.bd.p, g.bd.q) < 1e-9) bdOk++;

  // The applet's < 2 recognition: near the foot the hint unlocks while
  // the distances are still (slightly) positive; far away it does not.
  if (!foot && g.finished && g.distOToMidAC > 1e-7 && g.distOpToMidBC > 1e-7) tolUnlocks++;
  if (!foot && !g.finished && g.finishErr > 5) farNotFinished++;
}

{
  check(`every generated case has a drawable geometry (${live} live, ${feet} at the foot)`, live > 400 && feet > 50, `${live}/${feet}`);
  check("both circumcircles pass through their defining points", circlesOk === live, `${circlesOk}/${live}`);
  check("M is on AO' and circle A; D is on CM and circle B", constructionOk === live, `${constructionOk}/${live}`);
  check("the core matches the applet's Compute() transcription (points, radii, finished)",
    appletOk === live, `${appletOk}/${live}`);
  check("O on AC exactly when O' on BC (both vanish together)", equivOk === live, `${equivOk}/${live}`);
  check("at the foot both centre distances vanish", footZeroOk === feet && feet > 0, `${footZeroOk}/${feet}`);
  check("angles APC and BPC are supplementary (P between A and B)", angleSumOk === live, `${angleSumOk}/${live}`);
  check("Thales: dist(O, midpoint AC) = R·|cos(angle APC)|, and likewise for O'",
    thalesOk === live, `${thalesOk}/${live}`);
  check("angle CMO' equals angle AMC or its supplement (same line directions)", suppOk === live, `${suppOk}/${live}`);
  check("angle CDB equals angle CMO' or its supplement in every position", equalAnglesOk === live, `${equalAnglesOk}/${live}`);
  check("MO' is parallel to BD in every position", parallelOk === live, `${parallelOk}/${live}`);
  check("in the special position CM = DM and M is the midpoint of CD",
    specialOk === feet && midOk === feet, `${specialOk}/${feet}`);
  check("in the special position angles AMC, CMO' and CDB are right angles",
    specialAnglesOk === feet, `${specialAnglesOk}/${feet}`);
  check("BM = DM fails on plain special cases (the equal pair is CM, DM)",
    bmCounterexamples >= 20, `${bmCounterexamples}/${feet}`);
  check("the hint line is BD, or the tangent at D in the D = B limit", bdOk === live, `${bdOk}/${live}`);
  check("taking the applet's < 2 test at face value unlocks the hint slightly off the foot",
    tolUnlocks > 0, `${tolUnlocks}`);
  check("well away from the foot the picture is not finished", farNotFinished > 100, `${farNotFinished}`);
  check(`geometry identities hold to ${maxErr.toExponential(1)}`, maxErr < 1e-5);
  check(`the core matches the applet transcription to ${maxAppletErr.toExponential(1)}`, maxAppletErr < 1e-6);
}

/* ------------------------------- 3. the foot is where the error least */

{
  let minAtFoot = 0, total = 0;
  for (const [, a, b, c] of exactTriangles) {
    const tf = footT(a, b, c);
    if (tf <= 0.1 || tf >= 0.9) continue;
    total++;
    const atFoot = C.compute(a, b, c, at(a, b, tf));
    let least = true;
    for (let t = 0.1; t <= 0.901; t += 0.05) {
      const g = C.compute(a, b, c, at(a, b, t));
      if (g && g.finishErr < atFoot.finishErr - 1e-9) least = false;
    }
    if (least) minAtFoot++;
  }
  check("the finish error is least exactly at the foot of the altitude",
    minAtFoot === total && total > 0, `${minAtFoot}/${total}`);
}

/* --------- 4. an obtuse corner: the foot falls outside the segment ------ */

{
  // Angle at A is obtuse here (vectors AB and AC point against each other),
  // so the foot of the perpendicular from C lies beyond A: no interior P
  // ever puts either centre on its side.
  const a = P(120, 210), b = P(340, 240), c = P(70, 60);
  const tf = footT(a, b, c);
  let allOff = tf < 0;
  for (let t = 0.05; t <= 0.951; t += 0.05) {
    const g = C.compute(a, b, c, at(a, b, t));
    if (!g || g.distOToMidAC < 1 || g.distOpToMidBC < 1 || g.finished) allOff = false;
  }
  check("with A obtuse the foot is outside AB and no interior P finishes", allOff);
}

done("two-circumcircles-in-triangle");
