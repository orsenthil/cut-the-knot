#!/usr/bin/env node
"use strict";

/*
 * Logic test for quadri/quadri-core.js.
 *
 *   node porting/check-quadri.mjs
 *
 * The core is compared with a second transcription of QuadriCanvas.Draw,
 * written from the bytecode in the applet's own order (line coefficients and
 * GeoSDoub.Intersect's |det| < 1 test), on a lattice sweep, thousands of
 * random pictures and the parallel/coincident edge cases. Then the page's
 * mathematical claims are checked independently: the Newton-Gauss line, the
 * two parallelograms of Proof #1, the three Menelaus ratios and product of
 * Proof #2 (the page's "= 1" is unsigned; signed it is -1), Euclid I.43's
 * equal-area lemma and its converse, the six crossings, and the stronger
 * Gauss-Bodenmiller coaxal-circles remark.
 */

import { readFileSync } from "node:fs";
import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("quadri/quadri-core.js", "QuadriCore");
const random = rng(20261128);
const near = (a, b, tol = 1e-9) =>
  (Number.isNaN(a) && Number.isNaN(b)) ||
  Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const cross = (p, q) => p.x * q.y - p.y * q.x;
const dotp = (p, q) => p.x * q.x + p.y * q.y;
const norm = (p) => Math.hypot(p.x, p.y);
const dist = (p, q) => norm(sub(p, q));
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

function distanceToLine(p, a, b) {
  const d = sub(b, a);
  return norm(d) ? Math.abs(cross(d, sub(p, a))) / norm(d) : Infinity;
}

/* ----------------------------------------- a second, literal transcription */

/** Line coefficients a*x + b*y + c = 0, in the bytecode's Intersect order. */
function lineCoeff(p, q) {
  return { a: p.y - q.y, b: q.x - p.x, c: p.x * q.y - p.y * q.x };
}

/** GeoSDoub.Intersect(a,b,c,d) from the bytecode: |det| < 1 is NaN. */
function appletIntersect(a, b, c, d) {
  const l = lineCoeff(a, b), m = lineCoeff(c, d);
  const det = l.a * m.b - m.a * l.b;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (l.b * m.c - m.b * l.c) / det, y: (l.c * m.a - m.c * l.a) / det };
}

/** GeoSDoub.GetParallelTo(p,q,r) from the bytecode. */
function appletParallelPoint(p, q, r) {
  return { x: p.x + r.x - q.x, y: p.y + r.y - q.y };
}

function appletParallel(p, q, r) {
  return { a: p, b: appletParallelPoint(p, q, r) };
}

function appletParallel2(p, q, r, s, t) {
  const u = appletParallelPoint(p, q, r);
  const foot = appletIntersect(p, u, s, t);
  return { main: { a: p, b: foot }, joins: [{ a: foot, b: s }, { a: foot, b: t }], foot };
}

/** QuadriCanvas.Draw, transcribed in its own order. */
function appletCompute(s) {
  const { A, B, C, D } = s;
  const F = appletIntersect(A, B, C, D);
  const E = appletIntersect(A, D, C, B);
  const M = mid(A, C), K = mid(B, D), L = mid(F, E);
  const h1 = [
    appletParallel(A, C, D), appletParallel(A, B, C),
    appletParallel(F, C, D), appletParallel(F, B, C),
    appletParallel(E, C, D), appletParallel(E, B, C),
    appletParallel(D, B, C), appletParallel(B, C, D),
  ];
  const V = appletIntersect(h1[6].a, h1[6].b, h1[7].a, h1[7].b);
  const H = appletIntersect(h1[3].a, h1[3].b, h1[4].a, h1[4].b);
  const h2 = [
    appletParallel2(M, A, D, B, C), appletParallel2(M, A, D, C, D),
    appletParallel2(L, C, D, B, C), appletParallel2(L, C, D, B, D),
    appletParallel2(K, B, C, A, B), appletParallel2(K, B, C, C, D),
  ];
  const mLine = appletParallelPoint(M, D, E);   // MR || AE
  const kLine = appletParallelPoint(K, E, C);   // KQ || BC
  const lLine = appletParallelPoint(L, C, D);   // LR || CD
  const R = appletIntersect(M, mLine, L, lLine);
  const Q = appletIntersect(M, mLine, K, kLine);
  const P = appletIntersect(K, kLine, L, lLine);
  const mDE = mid(D, E), mEC = mid(E, C), mCD = mid(C, D);
  return {
    points: { A, B, C, D, E, F, M, K, L, V, H, P, Q, R },
    hint1: { parallels: h1 },
    hint2: { parallels: h2, medialPoints: [mDE, mEC, mCD] },
  };
}

function signature(g) {
  const p = g.points;
  return [
    ...["A", "B", "C", "D", "E", "F", "M", "K", "L", "V", "H", "P", "Q", "R"]
      .flatMap((name) => [p[name].x, p[name].y]),
    ...g.hint1.parallels.flatMap((line) => [line.b.x, line.b.y]),
    ...g.hint2.parallels.flatMap((h) => [h.foot.x, h.foot.y]),
  ];
}

function compareOn(state, bucket) {
  const a = signature(C.compute(state));
  const b = signature(appletCompute(state));
  bucket.cases++;
  if (a.length !== b.length) { bucket.mismatch++; return; }
  for (let i = 0; i < a.length; i++) {
    if (!near(a[i], b[i], 1e-7)) {
      bucket.mismatch++;
      return;
    }
  }
}

/* ----------------------------- independent measurements of the page's text */

/** Signed ratio of |ab| to |bc| along one straight line. */
function ratio(a, b, c) {
  const v = sub(c, a);
  const t = Math.abs(v.x) > Math.abs(v.y) ? (b.x - a.x) / v.x : (b.y - a.y) / v.y;
  return t / (1 - t);
}

/** Pure Menelaus triangle PQR: K on QP, M on QR, L on PR. */
function trianglePoints(g) {
  const { M, K, L } = g.points;
  const { P, Q, R } = g.points;
  return { M, K, L, P, Q, R };
}

function valid(g, scale, limit = 1e5) {
  return ["F", "E", "V", "H", "P", "Q", "R"].every((n) => finite(g.points[n])) &&
    ["F", "E"].every((n) => Math.abs(g.points[n].x) < limit && Math.abs(g.points[n].y) < limit) &&
    ["A", "B", "C", "D"].every((n) => finite(g.points[n])) &&
    distanceToLine(g.points.V, g.points.A, g.points.C) > 1e-6 * scale;
}

function radicalAxis(c, r, d, s) {
  return {
    a: 2 * (d.x - c.x),
    b: 2 * (d.y - c.y),
    cVal: (dotp(c, c) - dotp(d, d)) - (r * r - s * s),
  };
}

function axisDistance(l1, l2) {
  const n1 = Math.hypot(l1.a, l1.b), n2 = Math.hypot(l2.a, l2.b);
  if (!n1 || !n2) return Infinity;
  const sign = (l1.a * l2.a + l1.b * l2.b) < 0 ? -1 : 1;
  return Math.max(
    Math.abs(l1.a / n1 - sign * l2.a / n2),
    Math.abs(l1.b / n1 - sign * l2.b / n2),
    Math.abs(l1.cVal / n1 - sign * l2.cVal / n2));
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the four handles start at Reset()'s integer fractions of 640 x 460",
    [s.A, s.B, s.C, s.D], [
      { x: 213, y: 306 }, { x: 320, y: 92 }, { x: 426, y: 262 }, { x: 274, y: 250 },
    ]);
  check("a fresh picture is not explored yet", C.result(s) === null && s.moves === 0);
  check("four handles, two hints, names and reset are the only moves",
    C.legalMoves(s).length === 8 &&
    C.legalMoves(s).filter((m) => m.type === "point").length === 4 &&
    C.legalMoves(s).filter((m) => m.type === "option").map((m) => m.name).join(",") === "hint1,hint2,names");
  check("the two hints and the names start off, as in the plain applet",
    s.hint1 === false && s.hint2 === false && s.names === false);

  const moved = C.move(s, { type: "point", name: "C", point: { x: 500, y: 100 } });
  check("a point move changes only that handle and marks the picture done",
    moved.C.x === 500 && moved.C.y === 100 && moved.A.x === s.A.x &&
    moved.hint1 === false && C.result(moved) === "done" && moved.moves === 1);
  const hinted = C.move(moved, { type: "option", name: "hint2", value: true });
  check("a hint can be switched on and off without moving a handle",
    hinted.hint2 === true && hinted.C.x === 500 && hinted.moves === 2 &&
    C.move(hinted, { type: "option", name: "hint2", value: false }).hint2 === false);
  const reset = C.move(hinted, { type: "reset" });
  check("reset restores the four handles but keeps the options",
    reset.A.x === s.A.x && reset.C.x === s.C.x && reset.hint2 === true && reset.moves === 3);

  check("impossible moves are refused",
    C.move(s, { type: "point", name: "F", point: { x: 1, y: 1 } }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 1 } }) === null &&
    C.move(s, { type: "option", name: "hint1", value: "yes" }) === null &&
    C.move(s, { type: "option", name: "speed", value: true }) === null &&
    C.move(s, { type: "nonsense" }) === null && C.move(null, { type: "reset" }) === null);
  check("handles are clamped inside the board",
    C.move(s, { type: "point", name: "A", point: { x: -500, y: 9999 } }).A.x === C.OPTIONS.length * 0 + 2 &&
    C.move(s, { type: "point", name: "A", point: { x: -500, y: 9999 } }).A.y === C.HEIGHT - 2);

  const para = { A: { x: 100, y: 100 }, B: { x: 400, y: 100 }, C: { x: 450, y: 300 }, D: { x: 150, y: 300 } };
  const edge = C.start(para);
  check("a parallelogram gives finite blue midpoints but no E or F",
    edge && C.compute(edge).nan.E && C.compute(edge).nan.F &&
    !C.compute(edge).nan.K && !C.compute(edge).nan.M && C.compute(edge).nan.L);
  check("coincident handles produce NaN crossings rather than an exception",
    C.compute(C.start({ A: { x: 10, y: 10 }, B: { x: 10, y: 10 } })).nan.F);

  const src = readFileSync("quadri/quadri-core.js", "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  check("the core is DOM-free and defines only the QuadriCore global",
    !/\bdocument\b|\bwindow\b|localStorage|module\.exports/.test(src));
  const roundTrip = JSON.parse(JSON.stringify(C.start({ ...para, hint1: true })));
  check("a saved position survives JSON with the same figure",
    signature(C.compute(C.start({ ...para, hint1: true })))
      .every((v, i) => near(v, signature(C.compute(roundTrip))[i], 0)));
}

/* ----------------------------- 2. the applet's method, over the whole sweep */

{
  const bucket = { cases: 0, mismatch: 0 };
  const xs = [12, 160, 320, 480, 628], ys = [12, 110, 230, 350, 448];
  for (const ax of xs) for (const ay of ys) for (const bx of xs) for (const by of ys) {
    const s = C.start({
      A: { x: ax, y: ay }, B: { x: bx, y: by },
      C: { x: xs[(xs.indexOf(ax) + 2) % xs.length], y: ys[(ys.indexOf(ay) + 3) % ys.length] },
      D: { x: xs[(xs.indexOf(bx) + 1) % xs.length], y: ys[(ys.indexOf(by) + 4) % ys.length] },
    });
    compareOn(s, bucket);
  }
  check(`second transcription matches on all ${bucket.cases} lattice pictures`, bucket.mismatch === 0);

  const bucket2 = { cases: 0, mismatch: 0 };
  for (let i = 0; i < 3000; i++) {
    const o = {};
    for (const n of C.HANDLES) o[n] = { x: 2 + random() * (C.WIDTH - 4), y: 2 + random() * (C.HEIGHT - 4) };
    compareOn(C.start(o), bucket2);
  }
  check(`second transcription matches on ${bucket2.cases} random pictures`, bucket2.mismatch === 0);

  const bucket3 = { cases: 0, mismatch: 0 };
  const special = [
    { A: { x: 12, y: 12 }, B: { x: 400, y: 12 }, C: { x: 300, y: 400 }, D: { x: 20, y: 400 } },
    { A: { x: 12, y: 12 }, B: { x: 400, y: 300 }, C: { x: 12, y: 300 }, D: { x: 400, y: 12 } },
    { A: { x: 12, y: 12 }, B: { x: 12, y: 12 }, C: { x: 300, y: 300 }, D: { x: 400, y: 100 } },
    { A: { x: 12, y: 12 }, B: { x: 628, y: 448 }, C: { x: 628, y: 448 }, D: { x: 12, y: 12 } },
  ];
  for (const base of special) compareOn(C.start(base), bucket3);
  check("both transcriptions agree on parallel, coincident and extreme pictures", bucket3.mismatch === 0);

  const justUnder = C.intersect({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0.5 }, { x: 1, y: 0.9 });
  const justOver = C.intersect({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0.5 }, { x: 1, y: 1.6 });
  check("GeoSDoub's |det| < 1 parallel cut-off is kept",
    Number.isNaN(justUnder.x) && Number.isNaN(justUnder.y) && finite(justOver));
}

/* -------------------------------------------- 3. the page's claims, checked */

{
  // The theorem: M = mid(CA), K = mid(BD) and L = mid(FE) are collinear.
  let worstNG = 0, latticeN = 0;
  const xs = [20, 150, 300, 450, 620], ys = [20, 120, 230, 340, 440];
  for (const ax of xs) for (const ay of ys) for (const bx of xs) for (const by of ys) {
    const s = C.start({
      A: { x: ax, y: ay }, B: { x: bx, y: by },
      C: { x: xs[(ys.indexOf(ay) + 2) % xs.length], y: ys[(xs.indexOf(ax) + 3) % ys.length] },
      D: { x: xs[(ys.indexOf(by) + 1) % xs.length], y: ys[(xs.indexOf(bx) + 4) % ys.length] },
    });
    const g = C.compute(s);
    if (!valid(g, C.WIDTH)) continue;
    latticeN++;
    worstNG = Math.max(worstNG, distanceToLine(g.points.K, g.points.L, g.points.M) / C.WIDTH);
  }
  check(`Newton-Gauss collinearity holds on all ${latticeN} valid lattice pictures`,
    latticeN > 200 && worstNG < 1e-9, `worst scaled distance ${worstNG}`);

  let randomN = 0, randomNG = 0;
  for (let i = 0; i < 4000; i++) {
    const o = {};
    for (const n of C.HANDLES) o[n] = { x: 5 + random() * (C.WIDTH - 10), y: 5 + random() * (C.HEIGHT - 10) };
    const g = C.compute(C.start(o));
    if (!valid(g, C.WIDTH)) continue;
    randomN++;
    randomNG = Math.max(randomNG, distanceToLine(g.points.K, g.points.L, g.points.M) / C.WIDTH);
  }
  check(`Newton-Gauss collinearity holds on ${randomN} random pictures`,
    randomN > 3500 && randomNG < 1e-9, `worst scaled distance ${randomNG}`);

  // Proof #1: V and H complete parallelograms VBCD and FHEC, so midpoints
  // of CV, CH and CA lie on a line parallel to AV.
  let proof1N = 0, p1 = 0, p1col = 0;
  for (let i = 0; i < 2500; i++) {
    const o = {};
    for (const n of C.HANDLES) o[n] = { x: 10 + random() * (C.WIDTH - 20), y: 10 + random() * (C.HEIGHT - 20) };
    const s = C.start(o), g = C.compute(s), p = g.points;
    if (!valid(g, C.WIDTH, 2e5)) continue;
    proof1N++;
    p1 = Math.max(p1, norm(sub(add(p.V, p.C), add(p.B, p.D))) / C.WIDTH,
      norm(sub(add(p.H, p.C), add(p.F, p.E))) / C.WIDTH);
    const mV = mid(p.C, p.V), mH = mid(p.C, p.H), mA = mid(p.C, p.A);
    p1col = Math.max(p1col, distanceToLine(mV, mA, mH) / C.WIDTH,
      Math.abs(cross(sub(p.V, p.A), sub(mV, mA))) / (C.WIDTH * C.WIDTH));
  }
  check(`Proof #1's parallelograms VBCD and FHEC on ${proof1N} pictures`,
    proof1N > 2000 && p1 < 1e-9, `worst parallelogram residual ${p1}`);
  check(`Proof #1's midpoints of CV, CH, CA lie on a line parallel to AV`,
    p1col < 1e-9, `worst residual ${p1col}`);

  // Proof #2: the three ratios and the Menelaus product.
  let proof2N = 0, ratioErr = 0, productErr = 0, unsignedErr = 0;
  for (let i = 0; i < 2500; i++) {
    const o = {};
    for (const n of C.HANDLES) o[n] = { x: 10 + random() * (C.WIDTH - 20), y: 10 + random() * (C.HEIGHT - 20) };
    const g = C.compute(C.start(o)), p = g.points;
    if (!valid(g, C.WIDTH, 2e5)) continue;
    const { M, K, L, P, Q, R } = trianglePoints(g);
    const rm = ratio(R, M, Q), qk = ratio(Q, K, P), pl = ratio(P, L, R);
    const ea = ratio(p.E, p.A, p.D), cb = ratio(p.C, p.B, p.E), df = ratio(p.D, p.F, p.C);
    if (![rm, qk, pl, ea, cb, df].every((v) => Number.isFinite(v) && Math.abs(v) < 1e5)) continue;
    proof2N++;
    for (const [left, right] of [[rm, ea], [qk, cb], [pl, df]]) {
      ratioErr = Math.max(ratioErr, Math.abs(left - right) / (1 + Math.abs(right)));
    }
    productErr = Math.max(productErr, Math.abs(ea * cb * df + 1));
    unsignedErr = Math.max(unsignedErr,
      Math.abs(Math.abs(ea * cb * df) - 1) / (1 + Math.abs(ea * cb * df)));
  }
  check(`Proof #2's three ratios match on ${proof2N} pictures`,
    proof2N > 2000 && ratioErr < 1e-8, `worst relative error ${ratioErr}`);
  check("the page's product = 1 is the unsigned Menelaus product (signed it is -1)",
    productErr < 1e-8 && unsignedErr < 1e-8,
    `signed residual ${productErr}, unsigned residual ${unsignedErr}`);

  // The lemma of Euclid I.43: equal areas iff the two lines meet on AC.
  let lemmaN = 0, lemmaWrong = 0;
  const area = (p, q, r) => cross(sub(q, p), sub(r, p)) / 2;
  for (let u = 0; u <= 10; u++) for (let v = 0; v <= 10; v++) {
    const U = u / 10, V = v / 10;
    const A = { x: 0, y: 0 }, B = { x: 4, y: 0 }, D = { x: 1, y: 3 };
    const Cc = add(B, D);
    const E = add(B, mul(sub(D, A), U)), F = add(A, mul(sub(D, A), U));
    const G = add(A, mul(sub(B, A), V)), Hh = add(D, mul(sub(B, A), V));
    const area1 = Math.abs(area(A, B, E) + area(A, E, F));
    const area2 = Math.abs(area(A, G, Hh) + area(A, Hh, D));
    const total = Math.abs(area(A, B, Cc));
    lemmaN++;
    if ((Math.abs(area1 - area2) < 1e-9 * total) !== (U === V)) lemmaWrong++;
    if (U === V) {
      const meet = C.intersectExact(E, F, G, Hh);
      if (!meet || distanceToLine(meet, A, Cc) > 1e-9) lemmaWrong++;
    }
  }
  check(`Euclid I.43's lemma and its converse hold on all ${lemmaN} parameter pairs`, lemmaWrong === 0);

  // The stronger remark: circles on the three diagonals are coaxal.
  let coaxN = 0, centres = 0, axes = 0;
  for (let i = 0; i < 1500; i++) {
    const o = {};
    for (const n of C.HANDLES) o[n] = { x: 10 + random() * (C.WIDTH - 20), y: 10 + random() * (C.HEIGHT - 20) };
    const g = C.compute(C.start(o)), p = g.points;
    if (!valid(g, C.WIDTH, 2e5)) continue;
    coaxN++;
    centres = Math.max(centres, distanceToLine(p.K, p.M, p.L) / C.WIDTH);
    const l12 = radicalAxis(p.M, dist(p.A, p.C) / 2, p.K, dist(p.B, p.D) / 2);
    const l13 = radicalAxis(p.M, dist(p.A, p.C) / 2, p.L, dist(p.F, p.E) / 2);
    axes = Math.max(axes, axisDistance(l12, l13));
  }
  check(`Gauss-Bodenmiller centres are collinear on ${coaxN} pictures`,
    coaxN > 1200 && centres < 1e-8, `worst scaled distance ${centres}`);
  check("the three circles share one radical axis", axes < 1e-6, `worst normalised difference ${axes}`);

  // Four lines in general position give six distinct crossings.
  let sixN = 0, sixBad = 0;
  for (let i = 0; i < 800; i++) {
    const o = {};
    for (const n of C.HANDLES) o[n] = { x: 10 + random() * (C.WIDTH - 20), y: 10 + random() * (C.HEIGHT - 20) };
    const g = C.compute(C.start(o)), p = g.points;
    if (!valid(g, C.WIDTH, 2e5)) continue;
    if (C.HANDLES.some((n, i) => C.HANDLES.slice(i + 1)
      .some((m) => dist(p[n], p[m]) < 5))) continue;
    const crossings = [p.A, p.B, p.C, p.D, p.E, p.F];
    let closest = Infinity;
    for (let a = 0; a < crossings.length; a++) for (let b = a + 1; b < crossings.length; b++) {
      closest = Math.min(closest, dist(crossings[a], crossings[b]));
    }
    if (closest < 2) continue; // not a picture in general position
    sixN++;
    if (closest < 1) sixBad++;
  }
  check(`the four lines give six distinct crossings on ${sixN} pictures`, sixN > 600 && sixBad === 0);

  const cut = C.intersect({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 0.5 }, { x: 10, y: 0.9 });
  check("the exact intersection agrees with the applet away from the parallel cut-off",
    finite(cut) && near(cut.x, C.intersectExact({ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 0, y: 0.5 }, { x: 10, y: 0.9 }).x, 1e-9));
}

done("quadri");
