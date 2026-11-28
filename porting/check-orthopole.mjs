#!/usr/bin/env node
"use strict";

/*
 * Logic test for orthopole/orthopole-core.js.
 *
 *   node porting/check-orthopole.mjs
 *
 * Checked: OrthopoleCanvas.init's exact starting positions, the bytecode's
 * DrawPerpendicular / DrawPerpendicular1 / Draw / BaryCenter and GeoSDoub's
 * Intersect / NearestPoint (its SqDist < 0.1 snap included), transcribed a
 * second time here and compared on the start position, on hundreds of random
 * drawings and on degenerate cases. Then the page's claims, over the same
 * drawings: the three perpendiculars really concur, the six right angles are
 * right, the article's three length ratios hold, and their product gives
 * Pa = Qa. The check prints the worst error it saw for each claim.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("orthopole/orthopole-core.js", "OrthopoleCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const same = (a, b, tol) => (Number.isNaN(a) && Number.isNaN(b)) || near(a, b, tol);
const samePt = (p, q, tol) => Boolean(p && q) && same(p.x, q.x, tol) && same(p.y, q.y, tol);

/* ----------- a second transcription, straight from the applet's bytecode ---- */

/* GeoSDoub.Intersect(P1,P2,P3,P4), with the applet's |det| < 1 NaN test. */
function appletIntersect(P1, P2, P3, P4) {
  const a1 = P1.y - P2.y;
  const b1 = P2.x - P1.x;
  const c1 = P1.x * P2.y - P1.y * P2.x;
  const a2 = P3.y - P4.y;
  const b2 = P4.x - P3.x;
  const c2 = P3.x * P4.y - P3.y * P4.x;
  const den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / den, y: (c1 * a2 - c2 * a1) / den };
}

/* GeoSDoub.NearestPoint(P,X,Y): SqDist(X,P) < 0.1 returns P unchanged. */
function appletNearest(P, X, Y) {
  const dx = Y.x - X.x, dy = Y.y - X.y;
  if ((X.x - P.x) ** 2 + (X.y - P.y) ** 2 < 0.1) return { x: P.x, y: P.y };
  const t = (dx * (P.x - X.x) + dy * (P.y - X.y)) / (dx * dx + dy * dy);
  return { x: X.x + dx * t, y: X.y + dy * t };
}

/* OrthopoleCanvas.DrawPerpendicular(g, V, P, Q, red): line through V and
   (V.x + P.y − Q.y, V.y − P.x + Q.x), then V's foot on PQ. */
function appletFoot(V, P, Q) {
  const other = { x: V.x + P.y - Q.y, y: V.y - P.x + Q.x };
  return { other, foot: appletIntersect(other, V, P, Q) };
}

/* OrthopoleCanvas.DrawPerpendicular1(g, F, X, Y, dark): line F → foot. */
function appletSideLine(F, X, Y) {
  const foot = appletNearest(F, X, Y);
  return [F, foot];
}

/** OrthopoleCanvas.Draw, in the bytecode's order, plus the proof's D. */
function appletDraw(s) {
  const pa = appletFoot(s.A, s.P, s.Q);
  const pb = appletFoot(s.B, s.P, s.Q);
  const pc = appletFoot(s.C, s.P, s.Q);
  const lA = appletSideLine(pa.foot, s.B, s.C);
  const lB = appletSideLine(pb.foot, s.C, s.A);
  const lC = appletSideLine(pc.foot, s.A, s.B);
  const bc = appletIntersect(lB[0], lB[1], lC[0], lC[1]);
  const ca = appletIntersect(lC[0], lC[1], lA[0], lA[1]);
  const ab = appletIntersect(lA[0], lA[1], lB[0], lB[1]);
  const round = (v) => (Number.isNaN(v) ? 0 : Math.round(v));
  const center = { x: round((bc.x + ca.x + ab.x) / 3), y: round((bc.y + ca.y + ab.y) / 3) };
  const D = appletIntersect(s.A, pa.other, s.B, s.C);
  return { pa, pb, pc, lA, lB, lC, bc, ca, ab, center, D };
}

/** Compare every value the applet computes with the core's value. */
function compareWithApplet(label, s) {
  const core = C.compute(s);
  const ref = appletDraw(s);
  const tol = 1e-7; // absolute pixel tolerance
  const pairs = [
    ["a", core.a, ref.pa.foot], ["b", core.b, ref.pb.foot], ["c", core.c, ref.pc.foot],
    ["pa.other", core.pa.other, ref.pa.other],
    ["pb.other", core.pb.other, ref.pb.other],
    ["pc.other", core.pc.other, ref.pc.other],
    ["bc", core.bc, ref.bc], ["ca", core.ca, ref.ca], ["ab", core.ab, ref.ab],
    ["center", core.center, ref.center], ["D", core.D, ref.D],
  ];
  const diffs = [];
  let worst = 0;
  for (const [name, a, b] of pairs) {
    const d = Number.isNaN(a.x) && Number.isNaN(b.x) ? 0
      : Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    worst = Number.isFinite(d) ? Math.max(worst, d) : worst;
    if (!samePt(a, b, tol)) diffs.push(name);
  }
  const lines = [["lineA", core.lineA, ref.lA], ["lineB", core.lineB, ref.lB], ["lineC", core.lineC, ref.lC]];
  for (const [name, a, b] of lines) {
    if (!samePt(a.through, b[0], tol) || !samePt(a.foot, b[1], tol)) diffs.push(name);
  }
  check(`${label}: core matches the bytecode transcription (max ${worst.toExponential(1)})`,
    diffs.length === 0, diffs.join(", "));
}

/** Deterministic non-degenerate drawings: a triangle and a free line. */
function genericConfigs(count, seed = 20261128) {
  const rand = rng(seed);
  const out = [];
  for (let i = 0; out.length < count && i < count * 100; i++) {
    const O = { x: 120 + rand() * 260, y: 90 + rand() * 260 };
    const R = 55 + rand() * 65;
    const onCircle = (a) => ({ x: O.x + R * Math.cos(a), y: O.y + R * Math.sin(a) });
    const t1 = rand() * Math.PI * 2;
    const t2 = t1 + 0.7 + rand() * 1.8;
    const t3 = t2 + 0.7 + rand() * 1.8;
    const A = onCircle(t1), B = onCircle(t2), Cp = onCircle(t3);
    const theta = rand() * Math.PI * 2;
    const half = 90 + rand() * 70;
    const d = { x: Math.cos(theta), y: Math.sin(theta) };
    const P = { x: O.x - half * d.x, y: O.y - half * d.y };
    const Q = { x: O.x + half * d.x, y: O.y + half * d.y };
    const s = C.makeState(A, B, Cp, P, Q);
    const area = Math.abs((B.x - A.x) * (Cp.y - A.y) - (B.y - A.y) * (Cp.x - A.x)) / 2;
    const sines = [
      (B.x - A.x) * d.y - (B.y - A.y) * d.x,
      (Cp.x - B.x) * d.y - (Cp.y - B.y) * d.x,
      (A.x - Cp.x) * d.y - (A.y - Cp.y) * d.x,
    ];
    if (area < R * R / 3 || sines.some((v) => Math.abs(v) < 8)) continue;
    if (!Number.isFinite(C.concurrencyError(s)) || !Number.isFinite(C.ratioErrors(s).r1)) continue;
    out.push(s);
  }
  return out;
}

/* -------------------------------- 1. the applet's starting state ----------- */

{
  const s = C.start();
  const cx = C.VIEW.width / 2, cy = C.VIEW.height / 2;
  const r = Math.floor(Math.min(C.VIEW.width, C.VIEW.height) / 3);
  const onCircle = (a) => ({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  check("VIEW is the page's WIDTH=500 HEIGHT=450", C.VIEW.width === 500 && C.VIEW.height === 450);
  equal("start A is init's cos/sin(−1.6)", s.A, onCircle(-1.6));
  equal("start B is init's cos/sin(−4)", s.B, onCircle(-4));
  equal("start C is init's cos/sin(−0.2)", s.C, onCircle(-0.2));
  equal("start P is init's (width/2 − 20, 20)", s.P, { x: 230, y: 20 });
  equal("start Q is init's (width/2 + 20, height − 20)", s.Q, { x: 270, y: 430 });
  check("the three overlays start on", s.showNames && s.showPerps && s.showFeet);
  check("an illustration has no result", C.result(s) === null);
  check("Java Math.round(NaN) is 0, as in BaryCenter", C.javaRound(NaN) === 0);
  compareWithApplet("start", s);
}

/* ------------------ 2. the second transcription over many drawings -------- */

{
  const rand = rng(918273);
  let worst = 0;
  for (let i = 0; i < 180; i++) {
    const A = { x: 30 + rand() * 440, y: 30 + rand() * 390 };
    const B = { x: 30 + rand() * 440, y: 30 + rand() * 390 };
    const Cpt = { x: 30 + rand() * 440, y: 30 + rand() * 390 };
    const P = { x: 30 + rand() * 440, y: 30 + rand() * 390 };
    const Q = { x: 30 + rand() * 440, y: 30 + rand() * 390 };
    const s = C.makeState(A, B, Cpt, P, Q);
    const d = C.compute(s), ref = appletDraw(s);
    for (const [p, q] of [[d.a, ref.pa.foot], [d.b, ref.pb.foot], [d.c, ref.pc.foot],
      [d.bc, ref.bc], [d.ca, ref.ca], [d.ab, ref.ab], [d.D, ref.D]]) {
      const e = Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y));
      worst = Number.isFinite(e) ? Math.max(worst, e) : worst;
    }
    compareWithApplet(`random ${i}`, s);
  }
  check("180 arbitrary drawings agree with the applet (max " + worst.toExponential(1) + ")", worst < 1e-8);
}

/* ---------------------- 3. the applet's own edge cases ---------------------- */

{
  // Collinear vertices: the three opposite perpendiculars are parallel, so
  // GeoSDoub.Intersect returns NaN and BaryCenter rounds NaN to 0.
  const A = { x: 100, y: 100 }, B = { x: 200, y: 100 }, Cp = { x: 300, y: 100 };
  const P = { x: 80, y: 250 }, Q = { x: 420, y: 250 };
  const s = C.makeState(A, B, Cp, P, Q);
  const d = C.compute(s);
  check("collinear vertices give a NaN pairwise intersection", !Number.isFinite(d.ab.x));
  check("NaN intersections make the marked barycentre round to (0,0)",
    d.center.x === 0 && d.center.y === 0);
  check("concurrency error is infinite in a degenerate drawing", C.concurrencyError(s) === Infinity);
  compareWithApplet("collinear vertices and a parallel line", s);

  // P == Q: the direction of m vanishes; the applet divides by zero.
  const degenerate = C.makeState(A, B, Cp, P, P);
  compareWithApplet("coincident P and Q", degenerate);

  // NearestPoint's SqDist(X,P) < 0.1 quirk: the foot snaps to F itself.
  const F = { x: 200.01, y: 200.02 };
  const X = { x: 200, y: 200 }, Y = { x: 300, y: 200 };
  check("NearestPoint snaps within sqrt(0.1) of the side's first point",
    samePt(C.nearest(F, X, Y), F, 0) && samePt(appletNearest(F, X, Y), F, 0));
  check("NearestPoint projects normally just outside that zone",
    near(C.nearest({ x: 200.4, y: 205 }, X, Y).x, 200.4, 1e-9));

  // A on m, and a vertex pair on top of each other.
  const onLine = C.makeState({ x: 100, y: 250 }, B, Cp, P, Q);
  const stacked = C.makeState(A, A, Cp, P, Q);
  compareWithApplet("A on the line m", onLine);
  compareWithApplet("coincident vertices", stacked);
}

/* ------------------------ 4. the page's claims ----------------------------- */

{
  const configs = genericConfigs(240);
  check("240 non-degenerate drawings were generated", configs.length === 240);

  let worstConc = 0, worstMark = 0, worstPerp = 0;
  let worstR1 = 0, worstR2 = 0, worstR3 = 0, worstPaQa = 0, worstD = 0;
  for (const s of configs) {
    const d = C.compute(s);
    const scale = Math.max(C.dist(s.A, s.B), C.dist(s.B, s.C), C.dist(s.C, s.A));
    worstConc = Math.max(worstConc, C.concurrencyError(s));
    worstMark = Math.max(worstMark,
      C.dist(d.centerExact, d.ab) / scale,
      C.dist(d.centerExact, d.bc) / scale,
      C.dist(d.centerExact, d.ca) / scale);
    worstPerp = Math.max(worstPerp, C.perpendicularError(s));
    const r = C.ratioErrors(s);
    worstR1 = Math.max(worstR1, Math.abs(r.r1));
    worstR2 = Math.max(worstR2, Math.abs(r.r2));
    worstR3 = Math.max(worstR3, Math.abs(r.r3));
    worstPaQa = Math.max(worstPaQa, Math.abs(r.paMinusQa));
    // D is the proof's point on BC, where the perpendicular from A meets BC.
    const cross = (s.C.x - s.B.x) * (d.D.y - s.B.y) - (s.C.y - s.B.y) * (d.D.x - s.B.x);
    worstD = Math.max(worstD, Math.abs(cross) / (scale * scale));
  }
  check("the three perpendiculars concur (worst gap " + worstConc.toExponential(1) + ")", worstConc < 1e-6);
  check("the applet's marked barycentre is the same point (worst " + worstMark.toExponential(1) + ")",
    worstMark < 1e-6);
  check("all six right angles are right (worst |cos| " + worstPerp.toExponential(1) + ")",
    worstPerp < 1e-9);
  check("page claim (1) AD/CD = ab/Pa (worst " + worstR1.toExponential(1) + ")", worstR1 < 1e-6);
  check("page claim (2) BD/AD = Qa/ac (worst " + worstR2.toExponential(1) + ")", worstR2 < 1e-6);
  check("page claim (3) CD/BD = ac/ab (worst " + worstR3.toExponential(1) + ")", worstR3 < 1e-6);
  check("multiplying the ratios gives Pa = Qa (worst " + worstPaQa.toExponential(1) + ")",
    worstPaQa < 1e-8);
  check("the proof's D lies on BC (worst " + worstD.toExponential(1) + ")", worstD < 1e-9);

  // The ratios are live, not an identity for any point: moving m changes them.
  const s = configs[0];
  const moved = C.shift(s, "line", 17, -11);
  const before = C.compute(s), after = C.compute(moved);
  check("moving the line m changes the orthopole", C.dist(before.centerExact, after.centerExact) > 0.5);
  check("moving m keeps the three lines concurrent", C.concurrencyError(moved) < 1e-6);
}

/* ------------------- 5. positions saved for the tutor ----------------------- */

{
  const s = C.start();
  const moved = C.withPoint(s, "C", { x: 400, y: 400 });
  check("a moved handle gives a new plain-data position",
    moved !== s && Number.isFinite(moved.C.x) && moved.C.x !== s.C.x);
  check("a handle stays on the board", moved.C.x <= C.VIEW.width - C.MARGIN && moved.C.y <= C.VIEW.height - C.MARGIN);
  check("the triangle drag moves exactly A, B and C", (() => {
    const t = C.shift(s, "triangle", 12, -9);
    return ["A", "B", "C"].every((n) => near(t[n].x - s[n].x, 12, 1e-9) && near(t[n].y - s[n].y, -9, 1e-9)) &&
      t.P.x === s.P.x && t.Q.x === s.Q.x;
  })());
  check("the line drag moves exactly P and Q", (() => {
    const t = C.shift(s, "line", -30, 5);
    return near(t.P.x - s.P.x, -30, 1e-9) && near(t.Q.y - s.Q.y, 5, 1e-9) &&
      t.A.x === s.A.x && t.B.x === s.B.x && t.C.x === s.C.x;
  })());
  check("an unknown handle or shape is ignored",
    C.withPoint(s, "Z", { x: 1, y: 2 }) === s && C.shift(s, "other", 1, 1) === s);
  check("presentation options are independent and immutable",
    C.withOption(s, "showNames", false).showNames === false &&
    C.withOption(s, "showFeet", false).showFeet === false &&
    C.withOption(s, "showPerps", false).showPerps === false &&
    s.showNames && C.withOption(s, "bogus", true) === s);
}

done("orthopole");
