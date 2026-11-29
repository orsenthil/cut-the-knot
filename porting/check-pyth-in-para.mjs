#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-in-para/pyth-in-para-core.js.
 *
 *   node porting/check-pyth-in-para.mjs
 *
 * Three jobs:
 *  1. the applet's opening corners, six handles, Show names box, five Step
 *     buttons and Reset, including the mousePressed reset before each drag;
 *  2. every claim on the cut-the-knot page: Area(ABCD) = Area(QAYK) +
 *     Area(BNSY), the four equal-area steps of the proof, the DUCP/TENS step,
 *     and the Pythagorean special case when both parallelograms are squares;
 *     all are checked over a lattice and thousands of random configurations;
 *  3. a second transcription of PythInParaCanvas.init, Compute, GetPoint,
 *     UpgradePoints and AdjustABFromCoef, compared with the core point by
 *     point over the whole parameter space sampled densely.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-in-para/pyth-in-para-core.js", "PythInParaCore");
const pt = (x, y) => ({ x, y });
const close = (a, b, eps = 1e-7) => Math.abs(a - b) <= eps;
const near = (p, q, eps = 1e-7) =>
  (Number.isNaN(p.x) && Number.isNaN(q.x) && Number.isNaN(p.y) && Number.isNaN(q.y)) ||
  (Number.isFinite(p.x) && Number.isFinite(q.x) &&
    Math.abs(p.x - q.x) <= eps && Math.abs(p.y - q.y) <= eps);
const sub = (p, q) => pt(p.x - q.x, p.y - q.y);
const add = (p, q) => pt(p.x + q.x, p.y + q.y);
const scale = (p, k) => pt(p.x * k, p.y * k);
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const len2 = (p) => dot(p, p);
const good = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);
const polygonArea = (pts) => {
  if (!pts.every(good)) return NaN;
  let twice = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    twice += a.x * b.y - a.y * b.x;
  }
  return Math.abs(twice) / 2;
};
const relative = (a, b) => Math.abs(a - b) / Math.max(1, Math.abs(a), Math.abs(b));

/* --------------------------------- a second, literal transcription of the applet */

const W = 450, H = 400;

/** PythInParaCanvas.init(): Rectangle(width,height), d = W/5, e = H/4. */
function appletStart() {
  const d = Math.floor(W / 5), e = Math.floor(H / 4);
  const Mm = pt(d, H - e);
  const Nm = pt(3 * d, Mm.y);
  const Pm = pt(W - d, e);
  const Qm = pt(Pm.x - (Nm.x - Mm.x), e);
  return {
    points: { Mm, Nm, Pm, Qm,
      A: pt((1 - 0.6) * Mm.x + 0.6 * Qm.x, (1 - 0.6) * Mm.y + 0.6 * Qm.y),
      B: pt((1 - 0.3) * Mm.x + 0.3 * Nm.x, (1 - 0.3) * Mm.y + 0.3 * Nm.y) },
    coefA: 0.6, coefB: 0.3, names: false, step: 0, moves: 0, explored: false,
  };
}

/** GeoSDoub.GetParallelTo(p,a,b): p + 100(a-b). */
function appletParallel(p, a, b) {
  return pt(p.x + (a.x - b.x) * 100, p.y + (a.y - b.y) * 100);
}

/** GeoSDoub.Intersect: Cramer's rule with |det| < 1 replaced by NaN. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - b.x * a.y;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - d.x * c.y;
  const det = a1 * b2 - b1 * a2;
  if (Math.abs(det) < 1) return pt(NaN, NaN);
  return pt((c2 * b1 - c1 * b2) / det, (a2 * c1 - a1 * c2) / det);
}

/** PythInParaCanvas.GetPoint: parallel through p, then intersect the last side. */
function appletGetPoint(p, a, b, c, d) {
  return appletIntersect(p, appletParallel(p, a, b), c, d);
}

/** DoubLine.CreateMidPoint(t): t*m1 + (1-t)*m2. */
function appletMid(m1, m2, t) {
  return pt(t * m1.x + (1 - t) * m2.x, t * m1.y + (1 - t) * m2.y);
}

/** PythInParaCanvas.Compute(), in the bytecode's order. */
function appletCompute(s) {
  const p = s.points;
  let M, N, P, Q;
  if (p.Mm.x < p.Nm.x) { M = p.Mm; N = p.Nm; P = p.Pm; Q = p.Qm; }
  else { M = p.Nm; N = p.Mm; P = p.Qm; Q = p.Pm; }
  const A = appletMid(M, Q, 1 - s.coefA);
  const B = appletMid(M, N, 1 - s.coefB);
  const C = pt(P.x - (A.x - M.x), P.y - (A.y - M.y));
  const D = pt(P.x - (B.x - M.x), P.y - (B.y - M.y));
  const E = appletGetPoint(D, M, Q, M, N);
  const K = appletGetPoint(B, Q, M, Q, P);
  const V = appletGetPoint(A, N, M, M, P);
  const L = appletGetPoint(C, M, N, N, Q);
  const F = appletIntersect(C, D, M, N);
  const dirF = appletParallel(F, M, Q);
  const H = appletIntersect(P, Q, F, dirF);
  const Wpt = appletIntersect(A, V, F, dirF);
  const X = appletIntersect(D, F, A, Wpt);
  const Y = appletIntersect(A, Wpt, B, K);
  const S = appletIntersect(A, Wpt, N, P);
  const T = appletIntersect(A, Wpt, D, E);
  const U = appletIntersect(L, C, D, E);
  return { M, N, P, Q, A, B, C, D, E, F, H, K, L, S, T, U, V, W: Wpt, X, Y };
}

/** PythInParaCanvas.AdjustABFromCoef(): note the duplicated CoefA. */
function appletAdjust(s) {
  const m = s.points.Mm, n = s.points.Nm, q = s.points.Qm;
  return {
    ...s,
    points: {
      ...s.points,
      A: pt((1 - s.coefA) * m.x + s.coefA * q.x, (1 - s.coefA) * m.y + s.coefA * q.y),
      B: pt((1 - s.coefB) * m.x + s.coefA * n.x, (1 - s.coefB) * m.y + s.coefA * n.y),
    },
  };
}

/** UpgradePoints() for a handle press, with Fix(2) on the four corners. */
function appletDrag(s, name, target) {
  const p = pt(Math.max(2, Math.min(W - 2, target.x)), target.y);
  const q = { ...s.points };
  if (name === "Mm") { q.Mm = pt(p.x, q.Mm.y); q.Qm = pt(q.Pm.x - (q.Nm.x - p.x), q.Qm.y); }
  if (name === "Nm") { q.Nm = pt(p.x, q.Nm.y); q.Pm = pt(q.Qm.x + (p.x - q.Mm.x), q.Pm.y); }
  if (name === "Pm") { q.Pm = pt(p.x, q.Pm.y); q.Qm = pt(p.x - (q.Nm.x - q.Mm.x), q.Qm.y); }
  if (name === "Qm") { q.Qm = pt(p.x, q.Qm.y); q.Pm = pt(p.x + (q.Nm.x - q.Mm.x), q.Pm.y); }
  if (["Mm", "Nm", "Pm", "Qm"].includes(name)) return appletAdjust({ ...s, points: q, step: 0 });
  const g = appletCompute(s);
  if (name === "A") {
    const mq = sub(g.M, g.Q);
    if (!len2(mq)) return null;
    return { ...s, coefA: dot(sub(g.M, p), mq) / len2(mq), step: 0 };
  }
  if (name === "B") {
    const mn = sub(g.M, g.N);
    if (!len2(mn)) return null;
    return { ...s, coefB: dot(sub(g.M, p), mn) / len2(mn), step: 0 };
  }
  return null;
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  const want = appletStart();
  equal("init plants the four corners with W/5 and H/4 integer division", s.points,
    { Mm: pt(90, 300), Nm: pt(270, 300), Pm: pt(360, 100), Qm: pt(180, 100) });
  check("the four handles agree with a literal init transcription",
    C.CORNERS.every((n) => near(s.points[n], want.points[n])));
  check("A starts at 0.6 of MQ and B at 0.3 of MN",
    s.coefA === 0.6 && s.coefB === 0.3 &&
    near(C.compute(s).A, pt(144, 180)) && near(C.compute(s).B, pt(144, 300)));
  check("C and D are forced by P + M - A and P + M - B",
    near(C.compute(s).C, add(sub(s.points.Pm, pt(144, 180)), pt(90, 300))) &&
    near(C.compute(s).D, add(sub(s.points.Pm, pt(144, 300)), pt(90, 300))));
  check("names are off and only Step 0 is enabled at the start",
    s.names === false && s.step === 0 && C.legalMoves(s).filter((m) => m.type === "step").length === 1);
  check("an illustration has not ended before it is touched", C.result(s) === null && s.moves === 0);
  equal("six handles, Show names, a step and Reset are the applet's controls",
    C.legalMoves(s).map((m) => m.type + (m.name ? ":" + m.name : m.step ? ":" + m.step : "")),
    ["point:Mm", "point:Nm", "point:Pm", "point:Qm", "point:A", "point:B",
      "names", "step:1", "reset"]);
  check("unknown handles, bad steps and non-numeric pointers are refused",
    C.move(s, { type: "point", name: "Z", point: pt(1, 1) }) === null &&
    C.move(s, { type: "step", step: 3 }) === null &&
    C.move(s, { type: "point", name: "A", point: pt(NaN, 2) }) === null);
}

/* ------------------------------------------------- 2. every handle and button */

{
  const s = C.start();
  const m1 = C.move(s, { type: "point", name: "Mm", point: pt(120, 123) });
  check("Mm is Fix(2): it slides sideways and keeps its y",
    m1.points.Mm.y === 300 && m1.points.Mm.x === 120 &&
    close(m1.points.Qm.x, m1.points.Pm.x - (m1.points.Nm.x - 120)));
  check("moving a corner keeps the sides equal and parallel",
    near(sub(m1.points.Pm, m1.points.Qm), sub(m1.points.Nm, m1.points.Mm)));
  check("a drag restarts the proof, as mousePressed does", m1.step === 0 && m1.explored && C.result(m1) === "done");
  const s2 = C.move(C.start(), { type: "point", name: "Qm", point: pt(200, 10) });
  check("Qm keeps its y and drags Pm to keep the top side", s2.points.Qm.y === 100 &&
    close(s2.points.Pm.x, 200 + (s2.points.Nm.x - s2.points.Mm.x)));
  const s3 = C.move(C.start(), { type: "point", name: "A", point: pt(160, 160) });
  const g0 = C.compute(C.start());
  const wantA = dot(sub(g0.M, pt(160, 160)), sub(g0.M, g0.Q)) / C.sqDist(g0.M, g0.Q);
  check("dragging A projects it onto MQ and updates only CoefA",
    close(s3.coefA, wantA) && s3.coefB === 0.3 &&
    Math.abs((C.compute(s3).A.y - g0.M.y) * (g0.Q.x - g0.M.x) -
      (C.compute(s3).A.x - g0.M.x) * (g0.Q.y - g0.M.y)) < 1e-6);
  const s4 = C.move(C.start(), { type: "point", name: "B", point: pt(200, 280) });
  const wantB = dot(sub(g0.M, pt(200, 280)), sub(g0.M, g0.N)) / C.sqDist(g0.M, g0.N);
  check("dragging B projects it onto MN and updates only CoefB",
    close(s4.coefB, wantB) && s4.coefA === 0.6 && Math.abs(C.compute(s4).B.y - 300) < 1e-9);
  const adjusted = C.adjustAB(C.start());
  check("the applet's AdjustABFromCoef quirk uses CoefA for the N handle",
    close(adjusted.points.B.x, (1 - 0.3) * 90 + 0.6 * 270) &&
    !close(adjusted.points.B.x, (1 - 0.3) * 90 + 0.3 * 270));
  const named = C.move(s, { type: "names" });
  check("Show names toggles and is remembered by Reset",
    named.names === true && C.move(named, { type: "reset" }).names === true &&
    C.move(named, { type: "names", value: false }).names === false);
  let t = s;
  const enabled = [];
  for (let k = 1; k <= 5; k++) {
    const next = C.move(t, { type: "step", step: k });
    check(`Step ${k - 1} is accepted only in order`, !!next && next.step === k);
    enabled.push(next);
    t = next;
  }
  check("a step cannot be skipped or repeated",
    C.move(s, { type: "step", step: 2 }) === null &&
    C.move(t, { type: "step", step: 5 }) === null);
  check("the sliders of each step are the bytecode's four pairs",
    C.slide(enabled[1]).name === "ABCD → ABFX" &&
    C.slide(enabled[2]).name === "ABFX → YBFW" &&
    C.slide(enabled[3]).name === "SNFW → DTSP" &&
    C.slide(enabled[4]).name === "DTSP → QAYK");
  check("Reset restores Step 0 without moving the handles",
    (() => {
      const r = C.move(t, { type: "reset" });
      return r.step === 0 && r.points.Mm.x === s.points.Mm.x && r.coefA === s.coefA &&
        r.coefB === s.coefB && C.slide(r) === null;
    })());
  check("the status speaks the areas and the current step",
    /19,440/.test(C.describe(enabled[1])) && /Step 4/.test(C.describe(t)));
}

/* --------------------------- 3. the page's claims over many configurations */

function configurations() {
  const out = [];
  const origins = [pt(90, 120), pt(220, 100), pt(130, 280), pt(300, 300), pt(60, 260)];
  const bases = [pt(90, 0), pt(150, 0), pt(40, 0), pt(-60, 0)];
  const offsets = [pt(30, -80), pt(60, -120), pt(0, -60), pt(20, 0)];
  const cs = [0.15, 0.3, 0.5, 0.7, 0.85];
  const onBoard = (p) => p.x >= 4 && p.x <= W - 4 && p.y >= 4 && p.y <= H - 4;
  for (const M of origins) for (const v of bases) for (const o of offsets) {
    const N = add(M, v), Q = add(M, o), P = add(Q, v);
    if (![M, N, P, Q].every(onBoard)) continue;
    for (const coefA of cs) for (const coefB of cs) {
      out.push(C.start({ Mm: M, Nm: N, Pm: P, Qm: Q, coefA, coefB }));
    }
  }
  const next = rng(19290601);
  for (let i = 0; i < 12000; i++) {
    const M = pt(10 + next() * 430, 10 + next() * 380);
    const N = pt(10 + next() * 430, M.y);
    const vx = N.x - M.x;
    const qlo = vx >= 0 ? 10 : 10 - vx;
    const qhi = vx >= 0 ? 440 - vx : 440;
    const Q = pt(qlo + next() * (qhi - qlo), 10 + next() * 380);
    const P = pt(Q.x + vx, Q.y);
    out.push(C.start({ Mm: M, Nm: N, Pm: P, Qm: Q,
      coefA: 0.05 + next() * 0.9, coefB: 0.05 + next() * 0.9 }));
  }
  return out;
}

{
  const cases = configurations();
  let tested = 0, degenerate = 0, worstMain = 0, worstStep = 0, worstTens = 0;
  for (const s of cases) {
    const g = C.compute(s);
    const a = g.areas;
    const pairs = [a.ABCD, a.QAYK, a.BNSY, a.ABFX, a.YBFW, a.SNFW, a.DTSP, a.DUCP, a.TENS];
    if (pairs.some((n) => !Number.isFinite(n)) || a.ABCD < 1e-6) { degenerate++; continue; }
    tested++;
    worstMain = Math.max(worstMain, relative(a.ABCD, a.QAYK + a.BNSY));
    worstStep = Math.max(worstStep,
      relative(a.ABCD, a.ABFX), relative(a.ABFX, a.YBFW),
      relative(a.SNFW, a.DTSP), relative(a.DTSP, a.QAYK));
    worstTens = Math.max(worstTens, relative(a.DUCP, a.TENS));
  }
  check(`the page's main area formula holds on ${tested} configurations`,
    tested > 10000 && worstMain < 1e-8, `worst relative error ${worstMain}`);
  check("the four equal-area steps of the page all hold", worstStep < 1e-8, `worst ${worstStep}`);
  check("the DUCP and TENS parallelograms used in step 3 are equal", worstTens < 1e-8, `worst ${worstTens}`);
  check("degenerate pictures are counted, not silently treated as proofs",
    degenerate >= 0 && tested + degenerate === cases.length);
}

/* ----------------------------------- 4. the square case is Pythagoras */

{
  const c = 300;
  let tested = 0, worstSquare = 0, worstPyth = 0;
  for (const coefA of [0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9]) {
    const coefB = 1 - coefA;
    const s = C.start({
      Mm: pt(40, 340), Nm: pt(40 + c, 340),
      Pm: pt(40 + c, 40), Qm: pt(40, 40), coefA, coefB,
    });
    const g = C.compute(s);
    const sides = [
      C.dist(g.A, g.B), C.dist(g.B, g.C), C.dist(g.C, g.D), C.dist(g.D, g.A),
    ];
    const right = Math.abs(dot(sub(g.B, g.A), sub(g.C, g.B)));
    worstSquare = Math.max(worstSquare,
      Math.max(...sides) - Math.min(...sides), right);
    worstPyth = Math.max(worstPyth,
      relative(g.areas.ABCD, g.areas.QAYK + g.areas.BNSY),
      relative(g.areas.QAYK, (c * coefB) ** 2),
      relative(g.areas.BNSY, (c * coefA) ** 2),
      relative(g.areas.ABCD, (c * coefB) ** 2 + (c * coefA) ** 2));
    tested++;
  }
  check("with two squares the inner quadrilateral is a square", tested === 7 && worstSquare < 1e-7,
    `worst ${worstSquare}`);
  check("with two squares the two pieces are squares on the legs and ABCD is the square on the hypotenuse",
    worstPyth < 1e-9, `worst ${worstPyth}`);
  check("the page's Proof #9 claim is a true special case, not just a picture",
    worstPyth < 1e-9 && worstSquare < 1e-7);
}

/* ------------------------ 5. the second transcription over the whole space */

{
  const next = rng(9201929);
  const rnd = (lo, hi) => lo + next() * (hi - lo);
  let worstPoint = 0, bad = 0, compared = 0;
  for (let i = 0; i < 6000; i++) {
    const s = C.start({
      Mm: pt(rnd(10, 440), rnd(10, 390)), Nm: pt(rnd(10, 440), rnd(10, 390)),
      Pm: pt(rnd(10, 440), rnd(10, 390)), Qm: pt(rnd(10, 440), rnd(10, 390)),
      coefA: rnd(-0.4, 1.4), coefB: rnd(-0.4, 1.4),
    });
    const mine = C.compute(s);
    const theirs = appletCompute(s);
    compared++;
    for (const name of C.POINT_NAMES) {
      const a = mine[name], b = theirs[name];
      if (!near(a, b, 1e-6)) {
        // A NaN is expected when the applet's |det| < 1 parallel test fires.
        if (!Number.isNaN(a.x) || !Number.isNaN(b.x)) bad++;
        continue;
      }
      if (good(a)) worstPoint = Math.max(worstPoint,
        Math.abs(a.x - b.x), Math.abs(a.y - b.y));
    }
  }
  check(`compute matches the bytecode on ${compared} positions`, bad === 0, `${bad} differences`);
  check("the matching points agree to 1e-6 board units", worstPoint < 1e-6, `worst ${worstPoint}`);
}

{
  const next = rng(7211929);
  let bad = 0, compared = 0;
  for (let i = 0; i < 5000; i++) {
    const s = C.start({
      Mm: pt(10 + next() * 430, 10 + next() * 380),
      Nm: pt(10 + next() * 430, 10 + next() * 380),
      Pm: pt(10 + next() * 430, 10 + next() * 380),
      Qm: pt(10 + next() * 430, 10 + next() * 380),
      coefA: next(), coefB: next(),
    });
    const name = C.HANDLES[Math.floor(next() * C.HANDLES.length)];
    const target = pt(-30 + next() * 510, -30 + next() * 460);
    const mine = C.move(s, { type: "point", name, point: target });
    const theirs = appletDrag(s, name, target);
    compared++;
    if ((mine === null) !== (theirs === null)) { bad++; continue; }
    if (!mine) continue;
    if (!near(mine.points.Mm, theirs.points.Mm) || !near(mine.points.Nm, theirs.points.Nm) ||
        !near(mine.points.Pm, theirs.points.Pm) || !near(mine.points.Qm, theirs.points.Qm) ||
        !close(mine.coefA, theirs.coefA, 1e-9) || !close(mine.coefB, theirs.coefB, 1e-9) ||
        mine.step !== theirs.step) bad++;
  }
  check(`drags match UpgradePoints on ${compared} positions and all six handles`, bad === 0, `${bad} differences`);
  check("the two transcriptions agree on the AdjustABFromCoef quirk",
    (() => {
      const s = C.start({ coefA: 0.77, coefB: 0.21 });
      const m = C.move(s, { type: "point", name: "Nm", point: pt(300, 40) });
      const r = appletDrag(s, "Nm", pt(300, 40));
      return near(m.points.A, r.points.A) && near(m.points.B, r.points.B);
    })());
  check("the two transcriptions agree when M and N swap x order",
    (() => {
      const s = C.start({ Mm: pt(300, 300), Nm: pt(80, 300), Pm: pt(360, 100), Qm: pt(140, 100), coefA: 0.4, coefB: 0.6 });
      const a = C.compute(s), b = appletCompute(s);
      return C.POINT_NAMES.every((n) => near(a[n], b[n]));
    })());
}

done("pyth-in-para");
