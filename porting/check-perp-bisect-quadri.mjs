#!/usr/bin/env node
"use strict";

/*
 * Logic test for perp-bisect-quadri/perp-bisect-quadri-core.js.
 *
 *   node porting/check-perp-bisect-quadri.mjs
 *
 * The first transcription is the page's core. The second below is written
 * independently from the geometry: circumcentres come from a linear solve,
 * lines are kept in normal form and intersected by Cramer's rule, and the
 * concyclicity test measures a distance from a centre instead of a determinant.
 * The two are compared over thousands of quadrilaterals. Then every claim on
 * the cut-the-knot page is measured: which circumcentres A1..D1 are, that the
 * diagonals are perpendicular bisectors, that BD is parallel to B2D2, that
 * the second copy is similar with parallel sides, and King's two improvements
 * about degeneracy and cyclic first iterates.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("perp-bisect-quadri/perp-bisect-quadri-core.js", "PerpBisectQuadriCore");

/* ------------------------------------------------- independent transcription */

const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const len = (a) => Math.hypot(a.x, a.y);
const dist = (a, b) => len(sub(a, b));
const ok = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

/** Circumcentre by solving 2(A-c)·(B-A)=0 and 2(A-c)·(C-A)=0. */
function circum(A, B, D) {
  const u = sub(B, A), v = sub(D, A);
  const k1 = dot(B, B) / 2 - dot(A, A) / 2;
  const k2 = dot(D, D) / 2 - dot(A, A) / 2;
  const det = cross(u, v);
  if (!Number.isFinite(det) || Math.abs(det) < 1e-9) return { x: NaN, y: NaN };
  const x = (k1 * v.y - k2 * u.y) / det;
  const y = (u.x * k2 - v.x * k1) / det;
  return { x, y };
}

/** A line as n·x = c, through the segment's midpoint with n along it. */
const line = (p, q) => {
  const n = sub(q, p);
  return { n, c: dot(n, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }) };
};
function meet(L, M) {
  const det = cross(L.n, M.n);
  if (!Number.isFinite(det) || Math.abs(det) < 1e-9) return { x: NaN, y: NaN };
  return {
    x: (L.c * M.n.y - M.c * L.n.y) / det,
    y: (L.n.x * M.c - M.n.x * L.c) / det,
  };
}
/** A1..D1 in the page's order: DA∩AB, AB∩BC, BC∩CD, CD∩DA. */
function iter(P) {
  const L = [line(P[0], P[1]), line(P[1], P[2]), line(P[2], P[3]), line(P[3], P[0])];
  return [meet(L[3], L[0]), meet(L[0], L[1]), meet(L[1], L[2]), meet(L[2], L[3])];
}

/** Distance of the fourth point from the circumcircle of the first three. */
function circleError(P) {
  const o = circum(P[0], P[1], P[2]);
  if (!ok(o)) return Infinity;
  const r = dist(o, P[0]);
  const span = Math.max(1e-9, ...P.map((p) => dist(p, o)));
  return Math.abs(dist(o, P[3]) - r) / span;
}
const dev = (p, a, b) => {
  const r = sub(b, a);
  return !ok(p) || !ok(a) || !ok(b) || len(r) === 0 ? Infinity : Math.abs(cross(r, sub(p, a))) / len(r);
};
const same = (p, q) => {
  if (!ok(p) || !ok(q)) return !ok(p) && !ok(q);
  return dist(p, q) <= 1e-5 * Math.max(1, Math.hypot(p.x, p.y), Math.hypot(q.x, q.y));
};

/** Well-spaced, visibly non-cyclic quadrilaterals on a 400 by 300 board. */
function cases() {
  const out = [C.start()];
  const random = rng(20261128);
  let tried = 0;
  while (out.length < 1601 && tried < 30000) {
    tried++;
    const P = [0, 1, 2, 3].map(() => ({
      x: 15 + random() * 370,
      y: 15 + random() * 270,
    }));
    if (P.some((p, i) => P.slice(i + 1).some((q) => dist(p, q) < 45))) continue;
    if (circleError(P) < 0.02) continue;            // near-cyclic originals
    const Q = iter(P);
    if (!Q.every(ok)) continue;
    if (Q.some((p, i) => Q.slice(i + 1).some((q) => dist(p, q) < 2))) continue;
    const spread = Math.max(...Q.map((p, i) => Q.slice(i + 1).map((q) => dist(p, q)).reduce((a, b) => Math.max(a, b), 0)));
    if (spread > 4000) continue;                    // near-parallel bisectors
    out.push({
      ...C.start(), A: P[0], B: P[1], C: P[2], D: P[3],
    });
  }
  check("1600 well-spaced non-cyclic sample quadrilaterals were generated", out.length === 1601);
  return out;
}

const samples = cases();

/* ------------------------------------------------ 1. start and options */

{
  const s = C.start();
  check("A starts at (w/2-77, h/2+38)", same(s.A, { x: 123, y: 188 }));
  check("B starts at (5w/8-77, h/2+18)", same(s.B, { x: 173, y: 168 }));
  check("C starts at (3w/4-57, h/3+18)", same(s.C, { x: 243, y: 118 }));
  check("D starts at (3w/4-52, 3h/5+18)", same(s.D, { x: 248, y: 198 }));
  check("only bisectors and one iterate are checked at the start",
    s.bisectors === true && s.names === false && s.circles === false &&
    s.diagonals === false && s.K === 1);
  check("a fresh illustration is not yet explored", s.moves === 0 && C.result(s) === null);
  const small = C.start({ width: 400, height: 300, names: true, circles: true, K: 2 });
  check("the applet's 400x300 parameter size and option overrides work",
    same(small.A, { x: 123, y: 188 }) && small.names === true && small.circles === true && small.K === 2);
  const legal = C.legalMoves(s);
  check("legalMoves lists four corners, four switches, the iterate choice and reset",
    legal.length === 10 &&
    legal.filter((m) => m.type === "point").map((m) => m.name).join("") === "ABCD" &&
    legal.filter((m) => m.type === "option").map((m) => m.name).join(",") === "names,bisectors,circles,diagonals" &&
    legal.some((m) => m.type === "iterate" && m.value === 2) &&
    legal.some((m) => m.type === "reset"));
}

/* ------------------------------ 2. core against the second transcription */

{
  let bad1 = 0, bad2 = 0, badCentre = 0, worst = 0;
  for (const s of samples) {
    const g = C.compute(s);
    const P = [s.A, s.B, s.C, s.D];
    const Q = iter(P);
    const R = Q.every(ok) ? iter(Q) : null;
    if (!g.P1 || Q.some((p, i) => !same(p, g.P1[i]))) bad1++;
    if (!g.P2 || !R || R.some((p, i) => !same(p, g.P2[i]))) bad2++;
    for (const [i, triple] of [
      [0, [P[3], P[0], P[1]]], [1, [P[0], P[1], P[2]]],
      [2, [P[1], P[2], P[3]]], [3, [P[2], P[3], P[0]]],
    ]) {
      if (!same(circum(...triple), Q[i])) badCentre++;
    }
    if (g.P1 && Q.every(ok)) {
      for (let i = 0; i < 4; i++) worst = Math.max(worst, dist(g.P1[i], Q[i]) / Math.max(1, len(Q[i])));
    }
  }
  check("first iterates match the independent line-normal transcription on 1601 positions", bad1 === 0, `${bad1} mismatches`);
  check("second iterates match on the same positions", bad2 === 0, `${bad2} mismatches`);
  check("A1..D1 match the independent circumcentre solve", badCentre === 0, `${badCentre} mismatches`);
  check("the largest relative coordinate error stays tiny", worst < 1e-6, `${worst}`);

  const s = C.start();
  const g = C.compute(s);
  check("GetCircle uses the average of the three centre-to-corner distances",
    Math.abs(g.circles[0].r - [dist(g.circles[0].c, s.A), dist(g.circles[0].c, s.B), dist(g.circles[0].c, s.D)]
      .reduce((a, b) => a + b, 0) / 3) < 1e-9 &&
    Math.abs(g.circles[0].r - dist(g.circles[0].c, s.A)) < 1e-9);
}

/* --------------------------------------------- 3. the page's own claims */

{
  let badCentres = 0, badBD = 0, badA1C1 = 0, badParallelBD = 0;
  let badSides = 0, badRatio = 0, badDistinct = 0, badCollinear = 0, badCyclic = 0;
  let worstRatio = 0, checked = 0;
  for (const s of samples) {
    const g = C.compute(s);
    if (!g.P1 || !g.P2 || !g.similar) continue;
    checked++;
    const P = [s.A, s.B, s.C, s.D];
    const Q = g.P1, R = g.P2;

    // The page: A1 is the circumcenter of ABD, C1 of BCD.
    const triples = [[P[0], P[1], P[3]], [P[0], P[1], P[2]], [P[1], P[2], P[3]], [P[2], P[3], P[0]]];
    for (let i = 0; i < 4; i++) {
      const o = circum(...triples[i]);
      if (!ok(o) || dist(o, Q[i]) > 1e-5 * Math.max(1, len(o))) badCentres++;
      for (const v of triples[i]) {
        if (Math.abs(dist(o, v) - dist(Q[i], v)) > 1e-5 * Math.max(1, dist(o, v))) badCentres++;
      }
    }

    // A1C1 is the perpendicular bisector of BD.
    const midBD = mul(add(s.B, s.D), 0.5);
    const bd = sub(s.D, s.B);
    const ac = sub(Q[2], Q[0]);
    if (Math.abs(dot(ac, bd)) > 1e-5 * len(ac) * len(bd) || dev(midBD, Q[0], Q[2]) > 1e-5) badBD++;

    // B2D2 is the perpendicular bisector of A1C1, hence BD || B2D2.
    const midAC = mul(add(Q[0], Q[2]), 0.5);
    const b2d2 = sub(R[3], R[1]);
    if (Math.abs(dot(b2d2, ac)) > 1e-5 * len(b2d2) * len(ac) || dev(midAC, R[1], R[3]) > 1e-5) badA1C1++;
    if (Math.abs(cross(bd, b2d2)) > 1e-5 * len(bd) * len(b2d2)) badParallelBD++;

    // Corresponding sides are parallel with one common ratio (similar, in
    // fact homothetic; the ratio may be negative).
    for (let i = 0; i < 4; i++) {
      const a = sub(P[(i + 1) % 4], P[i]);
      const b = sub(R[(i + 1) % 4], R[i]);
      if (Math.abs(cross(a, b)) > 1e-5 * len(a) * len(b)) badSides++;
      if (Math.abs(g.ratios[i] - len(b) / len(a)) > 1e-9) badRatio++;
      worstRatio = Math.max(worstRatio, Math.abs(g.ratios[i] - g.ratios[0]));
    }

    // King (1) and its lemmas: for a non-cyclic quadrilateral the first
    // iterate has four distinct points, no three of them collinear.
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) if (dist(Q[i], Q[j]) < 1) badDistinct++;
    }
    for (const triple of [[0, 1, 2], [0, 1, 3], [0, 2, 3], [1, 2, 3]]) {
      const [i, j, k] = triple;
      const area = Math.abs(cross(sub(Q[j], Q[i]), sub(Q[k], Q[i]))) / 2;
      if (area <= 1e-4) badCollinear++;
    }
    // King (2): the first iterate is not cyclic (well away from degeneracy).
    if (circleError(Q) < 1e-4) badCyclic++;
  }
  check("1601 positions were checked for the page's geometry", checked === samples.length, `${checked}`);
  check("A1=circumcenter ABD, B1=ABC, C1=BCD, D1=CDA", badCentres === 0, `${badCentres} failures`);
  check("A1C1 is the perpendicular bisector of BD", badBD === 0, `${badBD} failures`);
  check("B2D2 is the perpendicular bisector of A1C1", badA1C1 === 0, `${badA1C1} failures`);
  check("BD is parallel to B2D2", badParallelBD === 0, `${badParallelBD} failures`);
  check("all four corresponding sides of ABCD and A2B2C2D2 are parallel", badSides === 0, `${badSides} failures`);
  check("the four side ratios are the same to 1e-9", badRatio === 0 && worstRatio < 1e-9, `${badRatio}/${worstRatio}`);
  check("King: the first iterate has four distinct points (Lemma 1)", badDistinct === 0, `${badDistinct} failures`);
  check("King: no three first-iterate points are collinear (Lemma 2)", badCollinear === 0, `${badCollinear} failures`);
  check("King: the first iterate is never cyclic on these positions", badCyclic === 0, `${badCyclic} failures`);
}

/* --------------------------------- 4. the ratio the page asks for */

{
  const ratios = samples.map((s) => C.compute(s).ratios[0]).filter(Number.isFinite);
  const signed = samples.map((s) => C.compute(s).signedRatios[0]).filter(Number.isFinite);
  const lo = Math.min(...ratios), hi = Math.max(...ratios);
  const negative = signed.filter((r) => r < 0).length;
  check("the ratio of similitude is not a universal constant", hi - lo > 0.1, `${lo} .. ${hi}`);
  check("the ratio changes by more than a factor of ten across the samples", hi / Math.max(1e-9, lo) > 10, `${lo} .. ${hi}`);
  check("some similarities have a negative ratio (a homothety through a centre)", negative > 0 && negative < signed.length,
    `${negative} of ${signed.length}`);
  const startRatio = C.compute(C.start()).ratios[0];
  const other = samples.find((s) => Math.abs(C.compute(s).ratios[0] - startRatio) > 0.01);
  check("two explicit quadrilaterals have different, correct ratios", !!other &&
    Math.abs(startRatio - C.compute(other).ratios[0]) > 0.01 && C.compute(other).similar);
}

/* ------------------------------------------ 5. degenerate cases and quirks */

{
  // A cyclic quadrilateral collapses the first iterate to one point.
  const circle = { x: 120, y: 110 }, radius = 70;
  const at = (t) => ({ x: circle.x + radius * Math.cos(t), y: circle.y + radius * Math.sin(t) });
  const cyclic = {
    ...C.start(),
    A: at(0.2), B: at(1.9), C: at(3.4), D: at(5.1),
  };
  const gCycle = C.compute(cyclic);
  const spread = Math.max(...gCycle.P1.map((p, i) => gCycle.P1.slice(i + 1)
    .reduce((m, q) => Math.max(m, dist(p, q)), 0)));
  check("a cyclic ABCD collapses A1B1C1D1 to the common circumcenter, as the page says",
    gCycle.P1 !== null && spread < 1e-6 && dist(gCycle.P1[0], circle) < 1e-6, `${spread}`);
  check("cyclicMeasure separates that cyclic quadrilateral from the samples",
    C.cyclicMeasure([cyclic.A, cyclic.B, cyclic.C, cyclic.D]) < 1e-6 &&
    C.cyclicMeasure([samples[10].A, samples[10].B, samples[10].C, samples[10].D]) > 1e-4);

  // The bytecode rejects an intersection at exactly (0,0).
  const zero = {
    ...C.start(),
    A: { x: -100, y: 0 }, B: { x: 0, y: -100 },
    C: { x: 100, y: 0 }, D: { x: 0, y: 100 },
  };
  check("an iterate at exactly (0,0) is refused, as GetIterate does", C.compute(zero).P1 === null);

  // GeoSDoub.Intersect's determinant cutoff is copied exactly.
  const p = { x: 0, y: 0 }, q = { x: 100, y: 100 };
  check("|determinant| just below 1 gives NaN", !ok(C.intersect(p, q, { x: 0, y: 0.5 }, { x: 100, y: 100.5 })));
  check("|determinant| just above 1 gives a finite point", ok(C.intersect(p, q, { x: 0, y: 1.5 }, { x: 100, y: 101.515 })));

  const s = C.start();
  const g = C.compute(s);
  check("the side bisector goes through the midpoint at right angles",
    C.bisector(s.A, s.B).a.x === (s.A.x + s.B.x) / 2 &&
    Math.abs(C.dot(C.sub(C.bisector(s.A, s.B).b, C.bisector(s.A, s.B).a), C.sub(s.B, s.A))) < 1e-9);
  check("the applet's array order is [D1,A1,B1,C1], one step behind the page",
    g.P1 && [0, 1, 2, 3].every((i) => same(C.appletOrder(g.P1)[i], g.P1[(i + 3) % 4])));
  check("the two drawn circles are centred at A1 and C1",
    same(g.circles[0].c, g.P1[0]) && same(g.circles[1].c, g.P1[2]));
  check("clampPoint keeps a handle on the board and refuses NaN",
    C.clampPoint({ x: -5, y: 999 }, 400, 300).x > 0 &&
    C.clampPoint({ x: -5, y: 999 }, 400, 300).y < 300 &&
    C.clampPoint({ x: NaN, y: 1 }) === null);
}

/* ------------------------------------------------ 6. moves and controls */

{
  const s = C.start();
  let refused = 0;
  const random = rng(4242);
  for (let i = 0; i < 500; i++) {
    const m = { type: "point", name: C.HANDLES[i % 4], point: { x: random() * 400, y: random() * 300 } };
    const next = C.move(s, m);
    if (!next || !same(next[m.name], C.clampPoint(m.point)) || next.moves !== 1 ||
        next.explored !== true || C.result(next) !== "done") refused++;
  }
  check("500 corner moves are accepted, clamped and marked done", refused === 0, `${refused} failures`);
  check("illegal handles, options, iterate values and null states are refused",
    C.move(s, { type: "point", name: "Z", point: s.A }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 0 } }) === null &&
    C.move(s, { type: "option", name: "names", value: 1 }) === null &&
    C.move(s, { type: "option", name: "mode", value: true }) === null &&
    C.move(s, { type: "iterate", value: 3 }) === null &&
    C.move(null, { type: "reset" }) === null);
  let toggles = 0;
  for (const name of C.OPTIONS) {
    const on = C.move(s, { type: "option", name, value: true });
    const off = C.move(on, { type: "option", name, value: false });
    if (on[name] === true && off[name] === false) toggles++;
  }
  check("each of the four switches can be pressed on and off", toggles === 4);
  const two = C.move(s, { type: "iterate", value: 2 });
  const one = C.move(two, { type: "iterate", value: 1 });
  check("one iterate and two iterates switch both ways", two.K === 2 && one.K === 1);
  let altered = s;
  for (const name of C.OPTIONS) altered = C.move(altered, { type: "option", name, value: true });
  altered = C.move(altered, { type: "point", name: "A", point: { x: 77, y: 66 } });
  altered = C.move(altered, { type: "iterate", value: 2 });
  const reset = C.move(altered, { type: "reset" });
  check("Reset restores the four corners but keeps the switches and iterate choice",
    same(reset.A, C.start().A) && same(reset.D, C.start().D) &&
    C.OPTIONS.every((name) => reset[name] === true) && reset.K === 2 && C.result(reset) === "done");
}

done("perp-bisect-quadri");
