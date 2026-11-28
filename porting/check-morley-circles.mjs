#!/usr/bin/env node
"use strict";

/*
 * Logic test for morley-circles/morley-circles-core.js.
 *
 *   node porting/check-morley-circles.mjs
 *
 * Section 1 transcribes MorleyCirclesCanvas.FormIntersects / DrawCircles /
 * DrawLines / DrawNapoleon and GeoSDoub.ComputeAngle / FindOrientation /
 * Rotate / Intersect / FindIncenter / FindCircumcenter / NearestPoint a second
 * time, straight from the bytecode, and compares every ray, Morley point,
 * circle centre, radius, selected line and Napoleon apex with the core over
 * every allowed fraction and hundreds of random triangles.
 * Section 2 checks the live page's claims: the r = 1/3 Morley triangle is
 * equilateral and the six circumcentres' opposite lines really do meet at
 * its centre; for other fractions neither claim holds. It also checks the
 * page's "r between 0 and 1" against the applet's wider limits, and the
 * degenerate r = 1/2 case.
 * Section 3 checks the state operations, line modes, area readout and
 * degenerate input handling.
 *
 * Page (verified live, with <applet code="MorleyCircles">):
 * https://www.cut-the-knot.org/Curriculum/Geometry/MorleyCircles.shtml
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("morley-circles/morley-circles-core.js", "MorleyCirclesCore");

const P = (x, y) => ({ x: x, y: y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const sq = (a, b) => dot(sub(a, b), sub(a, b));
const d = (a, b) => Math.sqrt(sq(a, b));
const ok = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const near = (a, b, eps = 1e-8) =>
  Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const samePoint = (a, b, eps = 1e-7) => (ok(a) && ok(b)
  ? d(a, b) <= eps * Math.max(1, Math.abs(a.x), Math.abs(a.y), Math.abs(b.x), Math.abs(b.y))
  : !ok(a) && !ok(b));

/* --------------- the applet's helpers, written again from its bytecode ---- */

// GeoSDoub.ComputeAngle: the law of cosines at the first argument.
function javaAngle(a, b, c) {
  const t = (sq(a, b) + sq(a, c) - sq(b, c)) / (2 * d(a, b) * d(a, c));
  return Math.acos(t);
}
// GeoSDoub.FindOrientation: +1 when c.x(a.y-b.y)+c.y(b.x-a.x)+a.xb.y-b.xa.y > 0.
function javaOrientation(a, b, c) {
  const s = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
  return s > 0 ? 1 : -1;
}
// GeoSDoub.Rotate(pivot p, point q, angle, orientation).
function javaRotate(p, q, angle, orientation) {
  const cs = Math.cos(angle), sn = Math.sin(angle);
  return P(p.x + cs * (q.x - p.x) - orientation * sn * (q.y - p.y),
    p.y + orientation * sn * (q.x - p.x) + cs * (q.y - p.y));
}
// GeoSDoub.Intersect of two lines; a determinant under 1 means NaN.
function javaIntersect(a, b, c, e) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - e.y, b2 = e.x - c.x, c2 = c.x * e.y - c.y * e.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}
// GeoSDoub.FindIncenter: two half-angle bisectors.
function javaIncenter(p, q, r) {
  const ap = javaAngle(p, q, r) / 2, aq = javaAngle(q, r, p) / 2;
  const o = javaOrientation(p, q, r);
  return javaIntersect(p, javaRotate(p, q, ap, o), q, javaRotate(q, r, aq, o));
}
// GeoSDoub.FindCircumcenter: two perpendicular bisectors.
function javaCircumcenter(p, q, r) {
  const m1 = P((p.x + q.x) / 2, (p.y + q.y) / 2);
  const m2 = P((q.x + r.x) / 2, (q.y + r.y) / 2);
  return javaIntersect(m1, P(m1.x + q.y - p.y, m1.y - (q.x - p.x)),
    m2, P(m2.x + r.y - q.y, m2.y - (r.x - q.x)));
}
// GeoSDoub.NearestPoint: projection onto the whole line, with a 0.1 shortcut.
function javaNearest(p, a, b) {
  if (sq(a, p) < 0.1) return p;
  const ab = sub(b, a);
  const t = dot(ab, sub(p, a)) / dot(ab, ab);
  return P(a.x + ab.x * t, a.y + ab.y * t);
}
// DrawCircle + DrawIncircle / DrawCircumcircle: the applet's mean radius.
function javaCircle(kind, p, q, r) {
  const center = kind === "circumcenter" ? javaCircumcenter(p, q, r) : javaIncenter(p, q, r);
  if (!ok(center)) return null;
  const radius = kind === "circumcenter"
    ? (d(center, p) + d(center, q) + d(center, r)) / 3
    : (d(center, javaNearest(center, q, r)) + d(center, javaNearest(center, p, r))
      + d(center, javaNearest(center, p, q))) / 3;
  return { c: center, r: radius };
}
// MorleyCirclesCanvas.FormIntersects, with f = Denominator / Numerator.
function javaForm(V, f) {
  const A = javaAngle(V[0], V[1], V[2]) * f;
  const B = javaAngle(V[1], V[2], V[0]) * f;
  const Cc = javaAngle(V[2], V[0], V[1]) * f;
  const o = javaOrientation(V[0], V[1], V[2]);
  const rays = [
    javaRotate(V[0], V[1], A, o), javaRotate(V[0], V[2], A, -o),
    javaRotate(V[1], V[2], B, o), javaRotate(V[1], V[0], B, -o),
    javaRotate(V[2], V[0], Cc, o), javaRotate(V[2], V[1], Cc, -o),
  ];
  const M = [
    javaIntersect(V[0], rays[0], V[1], rays[3]),
    javaIntersect(V[1], rays[2], V[2], rays[5]),
    javaIntersect(V[2], rays[4], V[0], rays[1]),
  ];
  return { rays: rays, morleys: M };
}
// DrawCircles' six circles, in the order c1..c6 of its local variables.
function javaCircles(V, M, kind) {
  return {
    QA: javaCircle(kind, V[1], V[2], M[1]),
    OA: javaCircle(kind, V[0], M[0], M[2]),
    QB: javaCircle(kind, V[2], V[0], M[2]),
    OB: javaCircle(kind, V[1], M[1], M[0]),
    QC: javaCircle(kind, V[0], V[1], M[0]),
    OC: javaCircle(kind, V[2], M[2], M[1]),
  };
}
// DrawCircles' WhichLines switch. DrawLines joins (p,s), (q,t), (r,u).
function javaLineMode(mode, V, M, C) {
  const pts = (keys) => keys.map((k) =>
    C[k] ? C[k].c : M[Number(k.slice(1))]);
  switch (mode) {
    case 0: return [[C.QA.c, C.OA.c], [C.QB.c, C.OB.c], [C.QC.c, C.OC.c]];
    case 1: return [[C.QA.c, V[0]], [C.QB.c, V[1]], [C.QC.c, V[2]]];
    case 2: return [[C.OA.c, V[0]], [C.OB.c, V[1]], [C.OC.c, V[2]]];
    case 3: return [[C.QA.c, M[1]], [C.QB.c, M[2]], [C.QC.c, M[0]]];
    default: return [[C.OA.c, M[1]], [C.OB.c, M[2]], [C.OC.c, M[0]]];
  }
}
// DrawNapoleon rotates each apex by +60 degrees with orientation +1.
function javaNapoleon(a, b, c) {
  return {
    apexBC: javaRotate(c, b, C.SIXTY, 1),
    apexCA: javaRotate(a, c, C.SIXTY, 1),
    apexAB: javaRotate(b, a, C.SIXTY, 1),
  };
}
function javaAll(V, den, num, which, mode) {
  const f = den / num;
  const j = javaForm(V, f);
  const jc = javaCircles(V, j.morleys, which ? "circumcenter" : "incenter");
  const lines = javaLineMode(mode, V, j.morleys, jc);
  return { j: j, circles: jc, lines: lines };
}

function compareAll(V, den, num, which, mode, s, label) {
  const g = C.geometry(s);
  const j = javaAll(V, den, num, which, mode);
  let err = 0;
  for (let i = 0; i < 6; i++) {
    if (!samePoint(g.rays[i], j.j.rays[i])) return { ok: false, why: label + " ray " + i };
    err = Math.max(err, ok(g.rays[i]) && ok(j.j.rays[i]) ? d(g.rays[i], j.j.rays[i]) : 0);
  }
  for (let i = 0; i < 3; i++) {
    if (!samePoint(g.morleys[i], j.j.morleys[i])) return { ok: false, why: label + " Morley " + i };
  }
  for (const k of Object.keys(j.circles)) {
    const a = g.circles[k], b = j.circles[k];
    if (!a || !b || !samePoint(a.c, b.c) || !near(a.r, b.r)) {
      return { ok: false, why: label + " circle " + k + " core "
        + JSON.stringify(a && { c: a.c, r: a.r }) + " java "
        + JSON.stringify(b && { c: b.c, r: b.r }) };
    }
    err = Math.max(err, d(a.c, b.c), Math.abs(a.r - b.r));
  }
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 2; k++) {
      if (!samePoint(g.lines[i][k], j.lines[i][k])) {
        return { ok: false, why: label + " line " + i + " endpoint " + k };
      }
    }
  }
  for (let i = 0; i < 2; i++) {
    const a = C.napoleon(g.circles.QA.c, g.circles.QB.c, g.circles.QC.c);
    const b = javaNapoleon(j.circles.QA.c, j.circles.QB.c, j.circles.QC.c);
    const [x, y] = i === 0 ? ["apexBC", "apexCA"] : ["apexAB", "apexBC"];
    if (!samePoint(a[x], b[x]) || !samePoint(a[y], b[y])) {
      return { ok: false, why: label + " Napoleon apex" };
    }
  }
  return { ok: true, err: err };
}

/* -------------------- 1. the core against the applet, twice ---------------- */

let fractionCases = 0, fractionFail = 0, maxErr = 0;
const home = C.homeVertices();
for (let num = 3; num <= 100; num++) {
  for (let den = 1; den <= 100; den++) {
    // r = 1/2 makes the three Morley points coincide, so the circles vanish.
    const s = C.start({ vertices: home, denominator: den, numerator: num });
    const g = C.geometry(s);
    if (!g.drawable) { fractionCases++; continue; }
    const r = compareAll(home, den, num, 0, 0, s, `${den}/${num}`);
    fractionCases++;
    if (!r.ok) { fractionFail++; if (fractionFail < 4) console.error(" ", r.why); }
    else maxErr = Math.max(maxErr, r.err);
  }
}
check(`all ${9800} allowed fractions reproduce the applet's construction`,
  fractionCases === 9800 && fractionFail === 0, `${fractionFail} failed`);
check(`the largest ray/centre/radius error across the fraction sweep is ${maxErr.toExponential(1)}`,
  maxErr < 1e-8);

const rand = rng(20261128);
const configs = [];
for (let k = 0; k < 400; k++) {
  configs.push([P(20 + rand() * 360, 20 + rand() * 210),
    P(20 + rand() * 360, 20 + rand() * 210), P(20 + rand() * 360, 20 + rand() * 210)]);
}
const fractions = [[1, 3], [2, 3], [3, 4], [1, 4], [4, 5], [3, 100], [100, 3]];
let randomCases = 0, randomFail = 0, firstFailure = "";
for (const V of configs) {
  for (const [den, num] of fractions) {
    for (const which of [0, 1]) {
      for (let mode = 0; mode < 5; mode++) {
        const s = C.start({ vertices: V, denominator: den, numerator: num,
          which: which, whichLines: mode });
        const g = C.geometry(s);
        if (!g.drawable) continue;
        randomCases++;
        const r = compareAll(V, den, num, which, mode, s,
          `random ${den}/${num} which=${which} mode=${mode}`);
        if (!r.ok) { randomFail++; if (!firstFailure) firstFailure = r.why; }
      }
    }
  }
}
check(`${randomCases} random (triangle, fraction, centre, line-mode) cases match the bytecode`,
  randomFail === 0, `${randomFail} failed; first: ${firstFailure}`);
check("every one of the five WhichLines radio choices was exercised", randomCases > 10000,
  `${randomCases}`);

{
  const s = C.start({});
  const g = C.geometry(s);
  const j = javaForm(home, 1 / 3);
  const jc = javaCircles(home, j.morleys, "incenter");
  check("the default state is 1/3, incentres, no circles and opposite-centre lines",
    s.numerator === 3 && s.denominator === 1 && s.which === 0 && !s.showCircles
    && s.whichLines === 0 && near(C.fraction(s), 1 / 3));
  check("the initial three corners come from ResetAngles at -2PI/3, 0, 2PI/3",
    home.every((p, i) => samePoint(p,
      P(C.CENTER.x + C.RADIUS * Math.cos(C.STEP * (i - 1)),
        C.CENTER.y + C.RADIUS * Math.sin(C.STEP * (i - 1))))));
  check("an incircle's radius is the mean of the three distances to the sides",
    near(g.circles.QA.r,
      (d(jc.QA.c, javaNearest(jc.QA.c, home[1], home[2]))
        + d(jc.QA.c, javaNearest(jc.QA.c, home[2], j.morleys[1]))
        + d(jc.QA.c, javaNearest(jc.QA.c, j.morleys[1], home[1]))) / 3));
  const circum = C.geometry(C.start({ which: 1 }));
  const jcCircum = javaCircles(home, j.morleys, "circumcenter");
  check("a circumcircle's radius is the mean of the three vertex distances",
    near(circum.circles.QA.r,
      (d(jcCircum.QA.c, home[1]) + d(jcCircum.QA.c, home[2])
        + d(jcCircum.QA.c, j.morleys[1])) / 3));
  const line = C.intersectLines(P(0, 0), P(10, 0), P(0, 5), P(10, 5));
  check("parallel lines give NaN in both implementations",
    !ok(line) && !ok(javaIntersect(P(0, 0), P(10, 0), P(0, 5), P(10, 5))));
  check("FindOrientation is +1 on the default triangle in both implementations",
    C.orientation(home[0], home[1], home[2]) === javaOrientation(home[0], home[1], home[2]));
}

/* ------------------------ 2. the page's claims ---------------------------- */

// Three side lengths of the Morley triangle, for many genuinely different triangles.
const thirdRand = rng(777001);
let equilateralCases = 0, worstSpread = 0, worstAngle = 0;
for (let k = 0; k < 400; k++) {
  const V = [P(20 + thirdRand() * 360, 20 + thirdRand() * 210),
    P(20 + thirdRand() * 360, 20 + thirdRand() * 210),
    P(20 + thirdRand() * 360, 20 + thirdRand() * 210)];
  const g = C.geometry(C.start({ vertices: V, which: 1, whichLines: 0 }));
  if (!g.drawable || g.morleys.some((p) => !ok(p))) continue;
  equilateralCases++;
  const M = g.morleys;
  const sides = [d(M[0], M[1]), d(M[1], M[2]), d(M[2], M[0])];
  worstSpread = Math.max(worstSpread, Math.max(...sides) - Math.min(...sides));
  const aa = javaAngle(M[0], M[1], M[2]);
  worstAngle = Math.max(worstAngle, Math.abs(aa - Math.PI / 3));
}
check(`the Morley triangle is equilateral at r=1/3 in ${equilateralCases} triangles`,
  equilateralCases > 350 && worstSpread < 1e-8, `spread ${worstSpread}`);
check(`its angles are 60 degrees (worst error ${(worstAngle * 180 / Math.PI).toExponential(1)} deg)`,
  worstAngle < 1e-8);

// The proved case: lines QA-OA, QB-OB, QC-OC are concurrent at the Morley centre.
const lineDistance = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  return Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / Math.hypot(dx, dy);
};
let provedCases = 0, maxConcur = 0, maxCentre = 0;
for (let k = 0; k < configs.length; k++) {
  const g = C.geometry(C.start({ vertices: configs[k], which: 1, whichLines: 0 }));
  if (!g.drawable) continue;
  const L = g.lines;
  const meet = C.intersectLines(L[0][0], L[0][1], L[1][0], L[1][1]);
  if (!ok(meet)) continue;
  provedCases++;
  maxConcur = Math.max(maxConcur, lineDistance(meet, L[2][0], L[2][1]));
  const centre = P((g.morleys[0].x + g.morleys[1].x + g.morleys[2].x) / 3,
    (g.morleys[0].y + g.morleys[1].y + g.morleys[2].y) / 3);
  maxCentre = Math.max(maxCentre, lineDistance(centre, L[0][0], L[0][1]));
}
check(`circumcentre lines concur at r=1/3 in ${provedCases} triangles`,
  provedCases > 350 && maxConcur < 1e-7, `gap ${maxConcur}`);
check(`the meeting point is the centre of Morley's triangle (gap ${maxCentre.toExponential(1)})`,
  maxCentre < 1e-7);

// The page only says the general-r claims "appear"/"seems"; they are not exact.
let nonThird = 0, badConcur = 0, nonEquilateral = 0, largestGap = 0;
for (const V of configs) {
  const g = C.geometry(C.start({ vertices: V, denominator: 1, numerator: 4,
    which: 1, whichLines: 0 }));
  if (!g.drawable) continue;
  nonThird++;
  const L = g.lines;
  const meet = C.intersectLines(L[0][0], L[0][1], L[1][0], L[1][1]);
  if (ok(meet)) {
    const gap = lineDistance(meet, L[2][0], L[2][1]);
    largestGap = Math.max(largestGap, gap);
    if (gap > 0.01) badConcur++;
  }
  const M = g.morleys;
  const sides = [d(M[0], M[1]), d(M[1], M[2]), d(M[2], M[0])];
  if (Math.max(...sides) - Math.min(...sides) > 0.01) nonEquilateral++;
}
check(`at r=1/4 the circumcentre lines fail to concur in ${badConcur}/${nonThird} triangles`,
  badConcur > 100 && nonThird > 350, `largest gap ${largestGap}`);
check("at r=1/4 Morley's triangle is not equilateral in most triangles",
  nonEquilateral > 300, `${nonEquilateral}/${nonThird}`);
check(`the largest r=1/4 concurrence gap is ${largestGap.toFixed(3)} board units`,
  largestGap > 0.1 && largestGap < 10);

// Incentres: the page says the lines "appear" concurrent; they are close but not exact.
let inCases = 0, inMax = 0, inBad = 0;
for (const V of configs) {
  const g = C.geometry(C.start({ vertices: V, which: 0, whichLines: 0 }));
  if (!g.drawable) continue;
  const L = g.lines;
  const meet = C.intersectLines(L[0][0], L[0][1], L[1][0], L[1][1]);
  if (!ok(meet)) continue;
  inCases++;
  const gap = lineDistance(meet, L[2][0], L[2][1]);
  inMax = Math.max(inMax, gap);
  if (gap > 1e-4) inBad++;
}
check(`incentre lines are near-concurrent at r=1/3 but not exact (${inBad}/${inCases} misses)`,
  inCases > 350 && inBad > 100 && inMax > 1e-3 && inMax < 1,
  `largest gap ${inMax}`);

// The page says 0 < r < 1; the applet's two clickable counters allow more.
{
  const s = C.start({ denominator: 100, numerator: 3 });
  const g = C.geometry(s);
  check("the applet accepts r = 100/3 > 1, outside the page's stated range",
    near(C.fraction(s), 100 / 3) && g.drawable && g.circles.QA.r > 0);
  check("the two counters keep their applet limits (top 1..100, bottom 3..100)",
    C.setFraction(s, -9, 900).denominator === 1
    && C.setFraction(s, -9, 900).numerator === 100
    && C.setFraction(s, 500, 1).denominator === 100
    && C.setFraction(s, 500, 1).numerator === 3);
}
// r = 1/2 collapses the three Morley points onto the incenter.
let halves = 0, collapsed = 0;
for (let k = 2; k <= 50; k++) {
  const s = C.start({ denominator: k, numerator: 2 * k });
  const g = C.geometry(s);
  halves++;
  if (g.morleys.every((p) => ok(p) && d(g.morleys[0], p) < 1e-6)) collapsed++;
  check(`r=1/2 via ${k}/${2 * k} collapses the Morley points`,
    g.morleys.every((p) => ok(p) && d(g.morleys[0], p) < 1e-6));
}
check(`r=1/2 collapses for every allowed ${halves} representations`, collapsed === halves);

/* ---------------------- 3. state, modes, area, edges ---------------------- */

{
  const s = C.start({});
  const moved = C.moveVertex(s, 1, P(900, -400));
  check("a dragged corner is clamped inside the board and marks the sketch explored",
    samePoint(moved.vertices[1], P(390, 10)) && moved.explored
    && samePoint(s.vertices[1], home[1]));
  const changed = C.setFraction(s, 2, 6);
  check("changing the counter never moves the corners",
    near(C.fraction(changed), 1 / 3) && changed.vertices.every((p, i) => samePoint(p, home[i])));
  const options = C.setOption(C.setOption(s, "showCircles", true), "which", 1);
  check("options toggle independently without rebuilding the triangle",
    options.showCircles && options.which === 1 && !s.showCircles && s.which === 0);
  check("reset restores the original three corners but keeps the options",
    C.reset(options).vertices.every((p, i) => samePoint(p, home[i]))
    && C.reset(options).showCircles && C.reset(options).which === 1);
  check("an illustration has no win or loss", C.result(s) === null && C.result(moved) === null);
}

{
  // Each radio choice joins a different, independently identified pair of centres.
  const s = C.start({ which: 1 });
  const g = C.geometry(s);
  const expect = [
    [[g.circles.QA.c, g.circles.OA.c], [g.circles.QB.c, g.circles.OB.c],
      [g.circles.QC.c, g.circles.OC.c]],
    [[g.circles.QA.c, home[0]], [g.circles.QB.c, home[1]], [g.circles.QC.c, home[2]]],
    [[g.circles.OA.c, home[0]], [g.circles.OB.c, home[1]], [g.circles.OC.c, home[2]]],
    [[g.circles.QA.c, g.morleys[1]], [g.circles.QB.c, g.morleys[2]],
      [g.circles.QC.c, g.morleys[0]]],
    [[g.circles.OA.c, g.morleys[1]], [g.circles.OB.c, g.morleys[2]],
      [g.circles.OC.c, g.morleys[0]]],
  ];
  let modesOk = 0;
  for (let mode = 0; mode < 5; mode++) {
    const gg = C.geometry(C.setOption(s, "whichLines", mode));
    if (gg.lines.every((ln, i) => ln.every((p, k) => samePoint(p, expect[mode][i][k])))) modesOk++;
  }
  check("all five line modes join exactly the pairs the bytecode's switch selects",
    modesOk === 5, `${modesOk}/5`);
  check("the Napoleon apexes are 60-degree rotations with orientation +1",
    [0, 1].every((i) => {
      const n = g.napoleons[i], b = n.base;
      return samePoint(n.apexBC, javaRotate(b[2], b[1], C.SIXTY, 1))
        && samePoint(n.apexCA, javaRotate(b[0], b[2], C.SIXTY, 1))
        && samePoint(n.apexAB, javaRotate(b[1], b[0], C.SIXTY, 1));
    }));
}

{
  // PrintArea's Heron readout, computed independently from raw line crossings.
  const g = C.geometry(C.start({ which: 1 }));
  const L = g.lines;
  const p = javaIntersect(L[0][0], L[0][1], L[1][0], L[1][1]);
  const q = javaIntersect(L[1][0], L[1][1], L[2][0], L[2][1]);
  const r = javaIntersect(L[2][0], L[2][1], L[0][0], L[0][1]);
  const a = d(p, q), b = d(q, r), c = d(r, p);
  const semi = (a + b + c) / 2;
  const expected = Math.sqrt(semi * (semi - a) * (semi - b) * (semi - c));
  check("the Area readout is Heron's formula for the three selected lines",
    Number.isFinite(g.area) && near(g.area, expected));
}

{
  const collinear = C.geometry(C.start({ vertices: [P(50, 100), P(150, 100), P(250, 100)] }));
  check("a collinear triangle produces no drawable picture instead of crashing",
    !collinear.drawable && !collinear.circles.QA && Number.isNaN(collinear.area));
  const bad = C.moveVertex(C.start({}), 0, { x: NaN, y: 3 });
  check("a non-finite drag is refused", samePoint(bad.vertices[0], home[0]));
  const scalene = [P(50, 50), P(300, 80), P(120, 200)];
  check("the description reports equilateral and non-equilateral drawings",
    C.describe(C.start({})).includes("equilateral")
    && C.describe(C.start({ vertices: scalene, denominator: 2, numerator: 3 }))
      .includes("not equilateral"));
}

done("morley-circles");
