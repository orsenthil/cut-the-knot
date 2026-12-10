#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-homotheties-in-para/two-homotheties-in-para-core.js.
 *
 *   node porting/check-two-homotheties-in-para.mjs
 *
 * The applet is an illustration: corners A, B, C, D of a parallelogram slide
 * sideways, M slides along the line BD, lines through M parallel to the
 * sides meet AD at N and CD at P, and "Slide parallelogram" translates the
 * little parallelogram NMPD by A - N so that it lands as ATUS with U on AC.
 *
 * Checked here:
 *   1. the opening picture and the rules of each drag (corners sideways
 *      only, opposite corner follows; M projected on line BD, unclamped);
 *   2. a second, literal transcription of the applet's own arithmetic
 *      (DoubLine.CreateMidPoint(1-coef), GeoSDoub.GetParallelTo as
 *      p + 100*(a-b), GeoSDoub.Intersect with its |d| < 1 NaN guard,
 *      InsideTest.IsInside, UpgradePoints corner drags, and the slide
 *      step count trunc(|A.y - N.y|/2) with W = (A-N)*step/steps),
 *      compared with the core over a grid, random shapes, and coefficients
 *      inside, at, and outside the segment BD;
 *   3. every claim on the page: NMPD is homothetic to ABCD at D, the landed
 *      ATUS is homothetic to ABCD at A, U lies on AC, and Euclid VI.24/26
 *      about the diameter BD — including the honest qualifications: the
 *      segment statements need M between B and D, the endpoints degenerate,
 *      and past the ends U is on the line AC but outside the segment.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-homotheties-in-para/two-homotheties-in-para-core.js", "TwoHomothetiesInParaCore");
const pt = (x, y) => ({ x, y });
const near = (v, w, eps = 1e-7) => Math.abs(v - w) <= eps;
const samePt = (a, b, eps = 1e-7) =>
  (Number.isNaN(a.x) && Number.isNaN(b.x) && Number.isNaN(a.y) && Number.isNaN(b.y)) ||
  (near(a.x, b.x, eps) && near(a.y, b.y, eps));
const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
const cross2 = (a, b) => a.x * b.y - a.y * b.x;
const dot2 = (a, b) => a.x * b.x + a.y * b.y;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/* fraction from a to b of the projection of p on line ab */
const param = (p, a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  return ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
};
const onSegment = (p, a, b, eps = 1e-9) => {
  const t = param(p, a, b);
  return t >= -eps && t <= 1 + eps && Math.abs(cross2(sub(b, a), sub(p, a))) <= 1e-6 * Math.max(1, dist(a, b));
};

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("the opening lower side", [s.A, s.B], [pt(90, 320), pt(270, 320)]);
  equal("the opening upper side", [s.C, s.D], [pt(360, 80), pt(180, 80)]);
  check("the opening coefficient is 0.6 from B to D", s.coef === 0.6);
  check("an illustration has no result", C.result(s) === null);
  check("names start off, as in the applet", s.showNames === false);
  check("the Names option can be set and cleared", (() => {
    const t = C.setOption(C.setOption(s, "showNames", true), "showNames", false);
    return C.setOption(s, "showNames", true).showNames === true && t.showNames === false && t.explored;
  })());
  check("an unknown option is refused", C.setOption(s, "nonesuch", true) === s);
  check("reset restores the picture and keeps Names", (() => {
    const t = C.setOption(C.movePoint(s, "M", pt(150, 100)), "showNames", true);
    const r = C.reset(t);
    return r.A.x === 90 && r.coef === 0.6 && r.showNames && r.slide === null && !r.explored;
  })());
  check("an unknown handle is refused", C.movePoint(s, "X", pt(1, 1)) === s);
  check("a non-numeric pointer is refused",
    C.movePoint(s, "A", pt(NaN, 1)) === s && C.movePoint(s, "M", null) === s);

  const g = C.compute(s);
  equal("M starts at (216, 176)", [Math.round(g.M.x), Math.round(g.M.y)], [216, 176]);
  equal("N starts at (144, 176)", [Math.round(g.N.x), Math.round(g.N.y)], [144, 176]);
  equal("P starts at (252, 80)", [Math.round(g.P.x), Math.round(g.P.y)], [252, 80]);
  check("the opening picture is drawn and can slide", !g.noDraw && g.finite && g.slideEnabled && g.insideM);
  equal("the landed copy is A(90,320) T(162,320) U(198,224) S(126,224)",
    [g.landed.T, g.landed.U, g.landed.S].map((p) => [Math.round(p.x), Math.round(p.y)]),
    [[162, 320], [198, 224], [126, 224]]);
  check("the opening landed U is on AC at parameter 0.4",
    near(g.landed.uParam, 0.4, 1e-9) && Math.abs(g.landed.crossAUC) < 1e-9);
  check("the small parallelogram is 0.16 of the big one when coef is 0.6",
    near(g.smallArea / g.bigArea, 0.16, 1e-9));
}

/* Corner drags: sideways only, opposite corner follows (UpgradePoints). */
function appletCornerX(s, name, x) {
  /* Only x changes; Fix(2) locks y. Formulas from UpgradePoints: */
  const A = Object.assign({}, s.A), B = Object.assign({}, s.B);
  const Cc = Object.assign({}, s.C), D = Object.assign({}, s.D);
  if (name === "A") { A.x = x; D.x = Cc.x - (B.x - A.x); }
  else if (name === "B") { B.x = x; Cc.x = D.x + (B.x - A.x); }
  else if (name === "C") { Cc.x = x; D.x = Cc.x - (B.x - A.x); }
  else if (name === "D") { D.x = x; Cc.x = D.x + (B.x - A.x); }
  return { A, B, C: Cc, D };
}

{
  const s = C.start({});
  let bad = 0;
  for (const [name, x] of [["A", 120], ["A", 60], ["B", 230], ["B", 310],
                          ["C", 330], ["C", 390], ["D", 150], ["D", 210]]) {
    const m = C.movePoint(s, name, pt(x, 999)); // y must be ignored (Fix(2))
    const a = appletCornerX(s, name, x);
    if (!near(m.A.x, a.A.x) || !near(m.B.x, a.B.x) || !near(m.C.x, a.C.x) || !near(m.D.x, a.D.x)) bad++;
    if (m.A.y !== 320 || m.B.y !== 320 || m.C.y !== 80 || m.D.y !== 80) bad++;
    if (m.coef !== 0.6 || m.explored !== true || m.slide !== null) bad++;
  }
  check("eight corner drags match UpgradePoints and keep every y", bad === 0, `${bad} wrong`);
  check("a corner drag keeps the top and bottom sides equal and parallel", (() => {
    const m = C.movePoint(s, "B", pt(230, 0));
    return near(m.B.x - m.A.x, m.C.x - m.D.x) && m.A.y === m.B.y && m.C.y === m.D.y;
  })());
  check("corner drags are clamped to the board with a minimum side", (() => {
    const m1 = C.movePoint(s, "A", pt(-500, 0));
    const m2 = C.movePoint(s, "A", pt(500, 0));
    const m3 = C.movePoint(s, "C", pt(500, 0));
    return m1.A.x === C.EDGE && m1.D.x >= C.EDGE &&
      m2.B.x - m2.A.x >= C.MIN_SIDE - 1e-9 && m2.A.x >= C.EDGE &&
      m3.C.x === C.WIDTH - C.EDGE && m3.D.x <= C.WIDTH - C.EDGE;
  })());
  check("any drag clears a finished slide", (() => {
    const slid = C.slideFinish(C.startSlide(s));
    return C.movePoint(slid, "A", pt(100, 320)).slide === null &&
      C.movePoint(slid, "M", pt(200, 200)).slide === null;
  })());
}

/* M drags: projected on line BD, coefficient recovered unclamped. */
{
  const s = C.start({});
  let bad = 0;
  const rand = rng(4242);
  for (let i = 0; i < 500; i++) {
    const p = pt(rand() * 600 - 75, rand() * 500 - 50);
    const m = C.movePoint(s, "M", p);
    const want = dot2(sub(p, s.B), sub(s.D, s.B)) / (dist(s.B, s.D) ** 2);
    if (!near(m.coef, want, 1e-9)) bad++;
    const g = C.compute(m);
    if (!near(param(g.M, s.B, s.D), want, 1e-7)) bad++;
  }
  check("500 M drags reproduce the applet's projection coefficient", bad === 0, `${bad} wrong`);
  check("M can be dragged past either end of BD (coef leaves [0,1])", (() => {
    const pastD = C.movePoint(s, "M", pt(150, 40));
    const pastB = C.movePoint(s, "M", pt(300, 400));
    return pastD.coef > 1 && pastB.coef < 0;
  })());
}

/* ------------------------------------- 2. a second transcription of the code */

/* GeoSDoub.GetParallelTo(p, a, b) = p + 100*(a - b), from its bytecode. */
const appletParallel = (p, a, b) => pt(p.x + 100 * (a.x - b.x), p.y + 100 * (a.y - b.y));

/* GeoSDoub.Intersect(p1,p2,p3,p4), including the |d| < 1 NaN guard. */
function appletIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const d = a1 * b2 - a2 * b1;
  if (Math.abs(d) < 1) return pt(NaN, NaN);
  return pt((b1 * c2 - b2 * c1) / d, (c1 * a2 - c2 * a1) / d);
}

/* InsideTest.IsInside(p, a, b): dot product of p-a and p-b is <= 0. */
const appletInside = (p, a, b) => (p.x - a.x) * (p.x - b.x) + (p.y - a.y) * (p.y - b.y) <= 0;

/* Compute(): CreateMidPoint(1-coef) on B-D is B*(1-coef) + D*coef, then
   P = Intersect(M, parallel to BC, C, D), N = Intersect(M, parallel to
   AB, A, D). The landed corners translate [D, N, M, P] by A - N. */
function appletCompute(s) {
  const M = pt(s.B.x * (1 - s.coef) + s.D.x * s.coef,
               s.B.y * (1 - s.coef) + s.D.y * s.coef);
  const P = appletIntersect(M, appletParallel(M, s.B, s.C), s.C, s.D);
  const N = appletIntersect(M, appletParallel(M, s.A, s.B), s.A, s.D);
  const w = sub(s.A, N);
  return {
    M, N, P,
    S: pt(s.D.x + w.x, s.D.y + w.y),
    T: pt(M.x + w.x, M.y + w.y),
    U: pt(P.x + w.x, P.y + w.y),
    noDraw: !appletInside(M, s.B, s.D),
    steps: Math.trunc(Math.abs(s.A.y - N.y) / 2),
  };
}

/* Parallelograms of many shapes, coefficients inside, at, and off BD. */
function shape(ax, ay, wdt, skew, cy, coef) {
  return {
    A: pt(ax, ay), B: pt(ax + wdt, ay),
    C: pt(ax + skew + wdt, cy), D: pt(ax + skew, cy),
    coef, showNames: false, slide: null, explored: false,
  };
}
const shapes = [];
for (const ax of [30, 90, 150]) {
  for (const wdt of [120, 180, 240]) {
    for (const skew of [-60, 0, 90, 150]) {
      for (const coef of [-0.5, -0.2, 0, 0.25, 0.6, 0.85, 1, 1.3]) {
        shapes.push(shape(ax, 320, wdt, skew, 80, coef));
      }
    }
  }
}
{
  const rand = rng(20261210);
  for (let i = 0; i < 2000; i++) {
    shapes.push(shape(
      20 + rand() * 160, 240 + rand() * 100,
      90 + rand() * 180, -80 + rand() * 260,
      40 + rand() * 140, -0.6 + rand() * 2.2,
    ));
  }
}
/* Degenerate: A, B, C, D collinear, so AB is parallel to AD and the
   intersections come back NaN. */
shapes.push(shape(50, 200, 150, 50, 200, 0.5));
shapes.push(shape(50, 200, 150, 150, 200, 0.2));

{
  let badM = 0, badN = 0, badP = 0, badLanded = 0, badNoDraw = 0, badSteps = 0;
  let drawn = 0, hidden = 0, nonfinite = 0;
  for (const s of shapes) {
    const g = C.compute(s), a = appletCompute(s);
    if (!samePt(g.M, a.M)) badM++;
    if (!samePt(g.N, a.N)) badN++;
    if (!samePt(g.P, a.P)) badP++;
    if (g.noDraw !== a.noDraw) badNoDraw++;
    if (g.finite) {
      drawn++;
      if (!samePt(g.landed.S, a.S) || !samePt(g.landed.T, a.T) || !samePt(g.landed.U, a.U)) badLanded++;
      if (C.slideSteps(s) !== a.steps) badSteps++;
    } else nonfinite++;
    if (g.noDraw) hidden++;
  }
  const n = shapes.length;
  check(`${n} values of M match CreateMidPoint(1-coef)`, badM === 0, `${badM} wrong`);
  check(`${n} values of N match the applet's Intersect`, badN === 0, `${badN} wrong`);
  check(`${n} values of P match the applet's Intersect`, badP === 0, `${badP} wrong`);
  check(`${n} NoDraw flags match InsideTest.IsInside`, badNoDraw === 0, `${badNoDraw} wrong`);
  check(`${drawn} landed S/T/U match translating [D,N,M,P] by A-N`, badLanded === 0, `${badLanded} wrong`);
  check(`${drawn} step counts match trunc(|A.y-N.y|/2)`, badSteps === 0, `${badSteps} wrong`);
  check("the sample covers drawn, hidden and non-finite pictures",
    drawn > 2000 && hidden > 100 && nonfinite >= 2, `${drawn} drawn, ${hidden} hidden, ${nonfinite} non-finite`);
}
{
  /* The Intersect guard itself, and InsideTest at the ends of a segment. */
  check("Intersect returns NaN for parallel lines",
    Number.isNaN(C.intersect(pt(0, 0), pt(10, 0), pt(0, 5), pt(10, 5)).x));
  check("Intersect returns NaN when the determinant is under one",
    Number.isNaN(C.intersect(pt(0, 0), pt(0, 1), pt(5, 0), pt(5, 1)).x));
  check("IsInside accepts endpoints and the middle",
    C.inside(pt(0, 0), pt(0, 0), pt(10, 0)) && C.inside(pt(5, 0), pt(0, 0), pt(10, 0)));
  check("IsInside refuses points past either end",
    !C.inside(pt(11, 0), pt(0, 0), pt(10, 0)) && !C.inside(pt(-1, 0), pt(0, 0), pt(10, 0)));
  check("GetParallelTo is p + 100*(a-b)",
    (() => { const q = C.parallelPoint(pt(1, 2), pt(4, 6), pt(1, 1)); return q.x === 301 && q.y === 502; })());
  const g = C.compute(shape(50, 200, 150, 50, 200, 0.5));
  check("a collinear parallelogram gives NaN intersections and no slide", (() => {
    const s = C.start({}); const flat = shape(50, 200, 150, 50, 200, 0.5);
    return !g.finite && !g.slideEnabled && C.startSlide(flat) === flat && !!C.compute(s);
  })());
}

/* The slide animation, tick by tick, against ComputeMove transcribed. */
{
  let bad = 0, frames = 0;
  const cases = [C.start({}), shape(60, 300, 200, 70, 60, 0.3),
                 shape(40, 340, 150, -30, 90, 0.9), shape(100, 280, 240, 120, 120, 0.05)];
  for (const s0 of cases) {
    const a = appletCompute(s0);
    const steps = C.slideSteps(s0);
    let st = C.startSlide(s0);
    if (st === s0) { bad++; continue; }
    for (let step = 0; step <= steps; step++) {
      /* ComputeMove paints with the current step, then increments it. */
      st = C.slideStep(st);
      const w = pt((s0.A.x - a.N.x) * step / steps, (s0.A.y - a.N.y) * step / steps);
      const want = { S: pt(s0.D.x + w.x, s0.D.y + w.y), T: pt(a.M.x + w.x, a.M.y + w.y), U: pt(a.P.x + w.x, a.P.y + w.y) };
      const g = C.compute(st);
      if (!samePt(g.slid.S, want.S) || !samePt(g.slid.T, want.T) || !samePt(g.slid.U, want.U)) bad++;
      if (g.slid.done !== (step === steps)) bad++;
      frames++;
    }
    const g = C.compute(st);
    if (!g.slid.done || !samePt(g.slid.U, C.compute(s0).landed.U)) bad++;
    if (C.slideStep(st) !== st) bad++; // a finished slide does not move again
  }
  check(`${frames} slide frames match ComputeMove's W = (A-N)*step/steps`, bad === 0, `${bad} wrong`);
  check("slideStep on no slide is a no-op", (() => {
    const s = C.start({}); return C.slideStep(s) === s && C.slideFinish(s) === s;
  })());
  check("slideFinish jumps to the landed copy", (() => {
    const s0 = C.start({});
    const g = C.compute(C.slideFinish(C.startSlide(s0)));
    return g.slid.done && g.slid.t === 1 && samePt(g.slid.U, C.compute(s0).landed.U);
  })());
  check("a slide with zero steps lands at once (M at B gives U = C)", (() => {
    const s0 = shape(90, 320, 180, 90, 80, 0);
    const st = C.slideStep(C.startSlide(s0));
    const g = C.compute(st);
    return C.slideSteps(s0) === 0 && g.slid.done && samePt(g.slid.U, s0.C);
  })());
  check("startSlide is refused when M is off the segment BD", (() => {
    const s0 = shape(90, 320, 180, 90, 80, 1.4);
    const s1 = shape(90, 320, 180, 90, 80, -0.4);
    return C.startSlide(s0) === s0 && C.startSlide(s1) === s1 &&
      C.compute(s0).noDraw && C.compute(s1).noDraw;
  })());
}

/* ----------------------------------- 3. every claim the page makes */

{
  let badPar = 0, badSeg = 0, badHomD = 0, badSim = 0, badHomA = 0, badCollin = 0, badArea = 0;
  let n = 0;
  for (const s of shapes) {
    if (!(s.coef > 0 && s.coef < 1)) continue;
    const g = C.compute(s);
    if (!g.finite || g.noDraw) continue;
    n++;
    const eps = 1e-7 * Math.max(1, g.bigArea);
    /* MN parallel AB and MP parallel AD (BC): cross products vanish. */
    if (Math.abs(cross2(sub(g.M, g.N), sub(s.B, s.A))) > eps) badPar++;
    if (Math.abs(cross2(sub(g.P, g.M), sub(s.D, s.A))) > eps) badPar++;
    /* M on BD, N on AD, P on CD, and the landed U on AC: segments. */
    if (!onSegment(g.M, s.B, s.D) || !onSegment(g.N, s.A, s.D) ||
        !onSegment(g.P, s.C, s.D) || !onSegment(g.landed.U, s.A, s.C)) badSeg++;
    /* Homothety at D, factor k = 1-coef: A->N, B->M, C->P. */
    const k = 1 - s.coef;
    const hD = (p) => pt(s.D.x + k * (p.x - s.D.x), s.D.y + k * (p.y - s.D.y));
    if (!samePt(hD(s.A), g.N, 1e-6) || !samePt(hD(s.B), g.M, 1e-6) || !samePt(hD(s.C), g.P, 1e-6)) badHomD++;
    /* Similarity: the small sides are k times the big ones. */
    if (!near(dist(s.D, g.N), k * dist(s.D, s.A), 1e-6) ||
        !near(dist(s.D, g.P), k * dist(s.D, s.C), 1e-6) ||
        !near(g.smallArea, k * k * g.bigArea, eps)) badSim++;
    /* Homothety at A, same factor k: B->T, C->U, D->S; hence A, U, C collinear. */
    const hA = (p) => pt(s.A.x + k * (p.x - s.A.x), s.A.y + k * (p.y - s.A.y));
    if (!samePt(hA(s.B), g.landed.T, 1e-6) || !samePt(hA(s.C), g.landed.U, 1e-6) ||
        !samePt(hA(s.D), g.landed.S, 1e-6)) badHomA++;
    if (Math.abs(g.landed.crossAUC) > eps || !near(g.landed.uParam, k, 1e-7)) badCollin++;
    /* NMPD really is a parallelogram: opposite sides equal vectors. */
    if (Math.abs(sub(g.M, g.N).x - sub(g.P, s.D).x) > 1e-6 ||
        Math.abs(sub(g.M, g.N).y - sub(g.P, s.D).y) > 1e-6 ||
        Math.abs(sub(g.P, g.M).x - sub(s.D, g.N).x) > 1e-6 ||
        Math.abs(sub(g.P, g.M).y - sub(s.D, g.N).y) > 1e-6) badArea++;
  }
  check(`${n} interior cases: MN || AB and MP || AD`, badPar === 0, `${badPar} wrong`);
  check(`${n} interior cases: M, N, P and landed U lie on their segments`, badSeg === 0, `${badSeg} wrong`);
  check(`${n} interior cases: homothety at D (factor 1-coef) sends A,B,C to N,M,P`, badHomD === 0, `${badHomD} wrong`);
  check(`${n} interior cases: NMPD is similar to ABCD with side ratio 1-coef`, badSim === 0, `${badSim} wrong`);
  check(`${n} interior cases: homothety at A sends B,C,D to T,U,S`, badHomA === 0, `${badHomA} wrong`);
  check(`${n} interior cases: A, U, C are collinear with AU/AC = 1-coef`, badCollin === 0, `${badCollin} wrong`);
  check(`${n} interior cases: NMPD has equal opposite sides`, badArea === 0, `${badArea} wrong`);
  check("enough interior cases were checked", n > 900, `${n} cases`);
}

/* The qualifications, stated and tested honestly. */
{
  let bad = 0;
  for (const coef of [-0.5, -0.2, 1.2, 1.5]) {
    for (const s of [shape(90, 320, 180, 90, 80, coef), shape(40, 300, 220, -40, 70, coef)]) {
      const g = C.compute(s);
      /* On the line AC always, on the segment AC only inside [0,1]. */
      if (Math.abs(g.landed.crossAUC) > 1e-6) bad++;
      if (!near(g.landed.uParam, 1 - coef, 1e-7)) bad++;
      if (g.landed.uParam >= 0 && g.landed.uParam <= 1) bad++;
      if (!onSegment(g.N, s.A, s.D) !== true) bad++;
      if (!onSegment(g.P, s.C, s.D) !== true) bad++;
      if (!g.noDraw || g.slideEnabled) bad++;
    }
  }
  check("past B or D, U stays on line AC but leaves the segment, and the slide is off", bad === 0, `${bad} wrong`);

  const atB = C.compute(shape(90, 320, 180, 90, 80, 0));
  const atD = C.compute(shape(90, 320, 180, 90, 80, 1));
  check("at M = B the small copy is the whole parallelogram and U = C",
    samePt(atB.U || atB.landed.U, atB.C) && near(atB.smallArea, atB.bigArea, 1e-7));
  check("at M = D the small copy collapses to D and U = A",
    near(atD.smallArea, 0, 1e-7) && samePt(atD.landed.U, atD.A));
  check("endpoints are still inside BD, so the slide is enabled there",
    !atB.noDraw && !atD.noDraw && atB.slideEnabled && atD.slideEnabled);
  check("the status line says U is on AC only after the slide lands", (() => {
    const s = C.start({});
    return /Press “Slide parallelogram”/.test(C.describe(s)) &&
      /far corner U lies on the diagonal AC/.test(C.describe(C.slideFinish(C.startSlide(s)))) &&
      /off the diagonal segment BD/.test(C.describe(C.movePoint(s, "M", pt(150, 40))));
  })());
}

/* Euclid VI.26 in this picture: a parallelogram similar and similarly
   situated to ABCD, with the common angle at D, taken from the D corner,
   lies about the same diameter BD — its diagonal MD is part of BD. */
{
  let bad = 0, n = 0;
  for (const s of shapes) {
    if (!(s.coef >= 0 && s.coef <= 1)) continue;
    const g = C.compute(s);
    if (!g.finite) continue;
    n++;
    if (!onSegment(g.M, s.B, s.D)) bad++;
    if (Math.abs(cross2(sub(s.D, s.B), sub(g.M, s.B))) > 1e-6 * Math.max(1, dist(s.B, s.D))) bad++;
    /* common angle at D: DN along DA and DP along DC. */
    if (Math.abs(cross2(sub(g.N, s.D), sub(s.A, s.D))) > 1e-6) bad++;
    if (Math.abs(cross2(sub(g.P, s.D), sub(s.C, s.D))) > 1e-6) bad++;
  }
  check(`${n} cases: the copy at D sits about the diameter BD (VI.26 picture)`, bad === 0, `${bad} wrong`);
}

done("two-homotheties-in-para");
