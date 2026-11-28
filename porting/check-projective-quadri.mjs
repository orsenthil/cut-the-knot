#!/usr/bin/env node
"use strict";

/*
 * Logic test for projective-quadri/projective-quadri-core.js.
 *
 *   node porting/check-projective-quadri.mjs
 *
 * The core is compared with a second, literal transcription of the applet's
 * own DrawConfiguration(), CreateMidPoint(), UpdateMidPoint() and
 * GeoSDoub.Intersect() over a lattice sweep and thousands of random pictures.
 * The page's claims are then checked independently with exact intersections:
 * E, P and E' collinear (also with one pair of opposite sides parallel, and
 * for a parallelogram), the prime points on the opposite sides, and the
 * parallelogram symmetry of K', L', M', N' and E'.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("projective-quadri/projective-quadri-core.js", "ProjectiveQuadriCore");
const random = rng(20261128);
const near = (a, b, tol = 1e-9) =>
  (Number.isNaN(a) && Number.isNaN(b)) || Math.abs(a - b) <= tol;

/* ----------------------------------------- a second, literal transcription */

const apSub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });

/** GeoSDoub.Intersect(a,b,c,d) from bytecode: |det| < 1 is NaN. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y;
  const b1 = b.x - a.x;
  const c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y;
  const b2 = d.x - c.x;
  const c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/** DoubLine.CreateMidPoint(t), then the segment clamp of UpdateMidPoint. */
function appletAlong(p, q, t) {
  return { x: t * p.x + (1 - t) * q.x, y: t * p.y + (1 - t) * q.y };
}

function appletParameter(p, first, second) {
  const ux = first.x - second.x, uy = first.y - second.y;
  const len2 = ux * ux + uy * uy;
  if (!Number.isFinite(len2) || len2 === 0) return null;
  const scalar = ux * (second.x - p.x) + uy * (second.y - p.y);
  const t = -scalar / len2;
  return Math.max(0, Math.min(1, t)); // DoubLine's m_PointInSegment is true
}

function appletRiders(s) {
  return {
    K: appletAlong(s.A, s.B, s.tK),
    L: appletAlong(s.B, s.C, s.tL),
    M: appletAlong(s.C, s.D, s.tM),
    N: appletAlong(s.D, s.A, s.tN),
  };
}

/** ProjectiveQuadriCanvas.DrawConfiguration, in the bytecode's own order. */
function appletCompute(s) {
  const r = appletRiders(s);
  const P = appletIntersect(s.A, s.C, s.B, s.D);
  const E = appletIntersect(r.K, r.M, r.L, r.N); // the canvas calls this I
  const Kp = appletIntersect(P, r.K, s.C, s.D);
  const Lp = appletIntersect(P, r.L, s.D, s.A);
  const Mp = appletIntersect(P, r.M, s.A, s.B);
  const Np = appletIntersect(P, r.N, s.B, s.C);
  const Ep = appletIntersect(Kp, Mp, Lp, Np);    // the canvas calls this O
  return { P, E, Ep, Kp, Lp, Mp, Np, ...r };
}

const KEYS = ["P", "E", "Ep", "Kp", "Lp", "Mp", "Np", "K", "L", "M", "N"];
function flatten(g) {
  return KEYS.flatMap((k) => [g[k].x, g[k].y]);
}
function worstDifference(a, b) {
  let worst = 0;
  for (let i = 0; i < a.length; i++) {
    if (!near(a[i], b[i], 0)) {
      if (Number.isNaN(a[i]) !== Number.isNaN(b[i])) return Infinity;
      worst = Math.max(worst, Math.abs(a[i] - b[i]));
    }
  }
  return worst;
}

function compareOn(state, label, bucket) {
  const diff = worstDifference(flatten(C.compute(state)), flatten(appletCompute(state)));
  bucket.worst = Math.max(bucket.worst, diff === Infinity ? Infinity : diff);
  if (diff === Infinity) bucket.mismatch++;
  return diff;
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("starting corners from init() fractions",
    CORNERS_XY(), [s.A, s.B, s.C, s.D].map((p) => [p.x, p.y]));
  function CORNERS_XY() {
    return [
      [Math.floor((500 * 9) / 10), Math.floor((450 * 2) / 3)],
      [Math.floor((500 * 5) / 7), Math.floor(450 / 6)],
      [Math.floor(500 / 7), Math.floor(450 / 3)],
      [Math.floor((500 * 3) / 7), Math.floor((450 * 5) / 6)],
    ];
  }
  check("starting rider parameters are 0.3, 0.3, 0.5, 0.7",
    s.tK === 0.3 && s.tL === 0.3 && s.tM === 0.5 && s.tN === 0.7);
  check("a fresh picture has not been explored", C.result(s) === null && s.moves === 0);
  check("eight handles, one option and reset", C.legalMoves(s).length === 10);
  const g = C.compute(s);
  check("the four riders sit on their own sides",
    [["K", "A", "B"], ["L", "B", "C"], ["M", "C", "D"], ["N", "D", "A"]]
      .every(([r, a, b]) => C.distanceToLine(g[r], s[a], s[b]) < 1e-9));
  check("the four cevians meet at P",
    [["K", "Kp"], ["L", "Lp"], ["M", "Mp"], ["N", "Np"]]
      .every(([a, b]) => C.distanceToLine(g.P, g[a], g[b]) / C.WIDTH < 1e-9));
  check("each prime point lies on the opposite side",
    [["Kp", "C", "D"], ["Lp", "D", "A"], ["Mp", "A", "B"], ["Np", "B", "C"]]
      .every(([r, a, b]) => C.distanceToLine(g[r], s[a], s[b]) / C.WIDTH < 1e-9));
  check("the applet's names include E and E' as well as I and O's labels",
    g.NAMES.includes("E") && g.NAMES.includes("E'") && g.NAMES.length === 15);
}

/* --------------------------------------------------------------- 2. moves */

{
  const s = C.start();
  const moved = C.move(s, { type: "point", name: "B", point: { x: 300, y: 100 } });
  check("moving a corner keeps the rider parameters",
    moved.tK === s.tK && moved.tL === s.tL && moved.tM === s.tM && moved.tN === s.tN &&
    moved.B.x === 300 && moved.B.y === 100 && C.dist(moved.K, moved.A) !== C.dist(s.K, s.A));

  const beyond = C.move(s, { type: "point", name: "K", point: { x: -1000, y: -1000 } });
  check("a rider dragged past its end clamps t into the segment",
    beyond && beyond.tK >= 0 && beyond.tK <= 1 && C.distanceToLine(beyond.K, s.A, s.B) < 1e-9 &&
    C.dist(beyond.K, s.A) + C.dist(beyond.K, s.B) - C.dist(s.A, s.B) < 1e-6);
  check("a rider target is snapped back onto the side",
    C.dist(beyond.K, C.riderPoint({ x: -1000, y: -1000 }, "K", s)) < 1e-9);

  check("impossible moves are refused",
    C.move(s, { type: "point", name: "Z", point: { x: 1, y: 1 } }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 1 } }) === null &&
    C.move(s, { type: "option", name: "hint", value: true }) === null &&
    C.move(s, { type: "option", name: "names", value: "yes" }) === null &&
    C.move(s, { type: "unknown" }) === null && C.move(null, { type: "reset" }) === null);

  const named = C.move(s, { type: "option", name: "names", value: false });
  check("the names checkbox changes only the labels",
    named.names === false && worstDifference(flatten(C.compute(named)), flatten(C.compute(s))) === 0);
  const reset = C.move(named, { type: "reset" });
  check("reset keeps the checkbox and restores the picture",
    reset.names === false && reset.tK === 0.3 && reset.A.x === s.A.x && reset.moves === s.moves + 2);
  check("any change marks the picture done", C.result(reset) === "done" && C.result(moved) === "done");

  const coincident = C.start({ A: { x: 10, y: 10 }, B: { x: 10, y: 10 } });
  check("coincident side ends cannot give a rider a parameter",
    C.riderParameter({ x: 10, y: 10 }, "K", coincident) === null &&
    C.move(coincident, { type: "point", name: "K", point: { x: 20, y: 20 } }) === null);
}

/* ----------------------------- 3. the applet's method, over the whole sweep */

{
  const bucket = { worst: 0, mismatch: 0, cases: 0 };
  const spots = [8, 120, 250, 380, 492];
  for (const Axx of spots) for (const Ayy of spots) for (const Bxx of spots) for (const Byy of spots) {
    const s = C.start({
      A: { x: Axx, y: Ayy }, B: { x: Bxx, y: Byy },
      C: { x: 492 - Axx, y: 442 - Byy }, D: { x: 492 - Bxx, y: 442 - Ayy },
      tK: 0.2, tL: 0.6, tM: 0.35, tN: 0.8,
    });
    compareOn(s, "lattice", bucket);
    bucket.cases++;
  }
  check(`second transcription matches on ${bucket.cases} lattice pictures`,
    bucket.mismatch === 0 && bucket.worst < 1e-9,
    `worst difference ${bucket.worst}; mismatches ${bucket.mismatch}`);

  const bucket2 = { worst: 0, mismatch: 0, cases: 0 };
  for (let i = 0; i < 3000; i++) {
    const o = {};
    for (const n of C.CORNERS) o[n] = { x: 1 + random() * 498, y: 1 + random() * 448 };
    for (const n of C.RIDERS) o["t" + n] = random();
    compareOn(C.start(o), "random", bucket2);
    bucket2.cases++;
  }
  check(`second transcription matches on ${bucket2.cases} random pictures`,
    bucket2.mismatch === 0 && bucket2.worst < 1e-9,
    `worst difference ${bucket2.worst}; mismatches ${bucket2.mismatch}`);

  // Edge cases: parallel sides, coincident points, riders at both ends.
  const edge = { worst: 0, mismatch: 0, cases: 0 };
  const special = [
    { A: { x: 10, y: 10 }, B: { x: 400, y: 10 }, C: { x: 300, y: 400 }, D: { x: 20, y: 400 } },
    { A: { x: 10, y: 10 }, B: { x: 400, y: 300 }, C: { x: 10, y: 300 }, D: { x: 400, y: 10 } },
    { A: { x: 10, y: 10 }, B: { x: 10, y: 10 }, C: { x: 300, y: 300 }, D: { x: 400, y: 100 } },
    { A: { x: 0, y: 0 }, B: { x: 500, y: 450 }, C: { x: 500, y: 450 }, D: { x: 2, y: 2 } },
  ];
  for (const base of special) for (const t of [0, 1]) {
    const s = C.start({ ...base, tK: t, tL: 1 - t, tM: t, tN: 1 - t });
    compareOn(s, "edge", edge);
    edge.cases++;
  }
  check("both transcriptions agree on parallel, coincident and extreme cases",
    edge.mismatch === 0 && edge.worst < 1e-9, `worst difference ${edge.worst}`);

  // The applet's NaN cut-off: det just below and just above one.
  const nearParallel = appletIntersect({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0.5 }, { x: 1, y: 0.9 });
  const justOver = appletIntersect({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0.5 }, { x: 1, y: 1.6 });
  check("GeoSDoub's |det| < 1 parallel cut-off is kept",
    Number.isNaN(nearParallel.x) && Number.isNaN(nearParallel.y) &&
    Number.isFinite(justOver.x) && Number.isFinite(justOver.y) &&
    Number.isNaN(C.intersect({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0.5 }, { x: 1, y: 0.9 }).x));
}

/* -------------------------------------------- 4. the page's claims, exactly */

{
  const bucket = { max: 0, n: 0 };
  const spots = [10, 130, 250, 370, 490];
  const tvals = [0, 0.27, 0.75, 1];
  for (const ax of spots) for (const ay of spots) for (const bx of spots) for (const by of spots) {
    const A = { x: ax, y: ay }, B = { x: bx, y: by };
    const Cx = { x: spots[(ax + 2) % spots.length], y: spots[(by + 3) % spots.length] };
    const D = { x: spots[(bx + 1) % spots.length], y: spots[(ay + 4) % spots.length] };
    for (const tK of tvals) for (const tL of tvals) for (const tM of tvals) for (const tN of tvals) {
      const r = C.residuals(C.start({ A, B, C: Cx, D, tK, tL, tM, tN }));
      if (!r.valid) continue;
      bucket.n++;
      bucket.max = Math.max(bucket.max, r.collinearity);
    }
  }
  check(`E, P and E' collinear on all ${bucket.n} valid lattice pictures`,
    bucket.n > 10000 && bucket.max < 1e-8,
    `valid ${bucket.n}, worst scaled distance ${bucket.max}`);

  let max = 0, valid = 0;
  for (let i = 0; i < 4000; i++) {
    const o = {};
    for (const n of C.CORNERS) o[n] = { x: 1 + random() * 498, y: 1 + random() * 448 };
    for (const n of C.RIDERS) o["t" + n] = random();
    const r = C.residuals(C.start(o));
    if (!r.valid) continue;
    valid++;
    max = Math.max(max, r.collinearity);
  }
  check(`E, P and E' collinear on ${valid} random pictures`,
    valid > 3900 && max < 1e-8, `worst scaled distance ${max}`);

  // The page's proof: when AB || CD (X at infinity) the claim survives.
  let parallelN = 0, parallelMax = 0;
  for (let i = 0; i < 2500; i++) {
    const A = { x: 10 + random() * 320, y: 10 + random() * 300 };
    const B = { x: 10 + random() * 320, y: 10 + random() * 300 };
    const Cc = { x: 10 + random() * 320, y: 10 + random() * 300 };
    const k = 0.3 + random() * 1.4;
    const D = { x: Cc.x + k * (B.x - A.x), y: Cc.y + k * (B.y - A.y) };
    if (D.x < 0 || D.x > 500 || D.y < 0 || D.y > 450) continue;
    const o = { A, B, C: Cc, D };
    for (const n of C.RIDERS) o["t" + n] = random();
    const r = C.residuals(C.start(o));
    if (!r.valid) continue;
    parallelN++;
    parallelMax = Math.max(parallelMax, r.collinearity);
  }
  check(`the claim survives ${parallelN} pictures with AB parallel to CD`,
    parallelN > 1000 && parallelMax < 1e-8, `worst scaled distance ${parallelMax}`);

  // When both pairs are parallel the quadrilateral is a parallelogram: the
  // page says P is its centre and K', L', M', N', E' are mirrored in P.
  let paraN = 0, paraP = 0, paraK = 0, paraE = 0;
  for (let i = 0; i < 2500; i++) {
    const A = { x: 20 + random() * 300, y: 20 + random() * 250 };
    const B = { x: 20 + random() * 300, y: 20 + random() * 250 };
    const D = { x: 20 + random() * 300, y: 20 + random() * 250 };
    const Cc = { x: B.x + D.x - A.x, y: B.y + D.y - A.y };
    if (Cc.x < 0 || Cc.x > 500 || Cc.y < 0 || Cc.y > 450) continue;
    const o = { A, B, C: Cc, D };
    for (const n of C.RIDERS) o["t" + n] = random();
    const s = C.start(o), g = C.compute(s), r = C.residuals(s);
    if (!r.valid || !["P", "E", "Ep", "Kp", "Lp", "Mp", "Np"].every((k) => C.finite(g[k]))) continue;
    paraN++;
    paraP = Math.max(paraP, C.dist(g.P, { x: (A.x + Cc.x) / 2, y: (A.y + Cc.y) / 2 }) / r.scale);
    for (const [rider, prime] of [["K", "Kp"], ["L", "Lp"], ["M", "Mp"], ["N", "Np"]]) {
      paraK = Math.max(paraK, C.dist(g[prime], C.reflect(g[rider], g.P)) / r.scale);
    }
    paraE = Math.max(paraE, r.symmetry);
  }
  check(`P is the centre and the prime points mirror on ${paraN} parallelograms`,
    paraN > 500 && paraP < 1e-8 && paraK < 1e-8 && paraE < 1e-8,
    `P ${paraP}, riders ${paraK}, E' ${paraE}`);

  const saved = C.start({ tK: 0.11, names: false });
  const roundTrip = JSON.parse(JSON.stringify(saved));
  check("a saved position survives JSON and gives the same figure",
    worstDifference(flatten(C.compute(saved)), flatten(C.compute(roundTrip))) === 0);
}

done("projective-quadri");
