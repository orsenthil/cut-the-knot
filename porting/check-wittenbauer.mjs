#!/usr/bin/env node
"use strict";

/*
 * Logic test for wittenbauer/wittenbauer-core.js.
 *
 *   node porting/check-wittenbauer.mjs
 *
 * Claims checked:
 *
 *   1. For every setting T, the four lines through the marked pairs
 *      next to A, B, C and D form a parallelogram whose sides are
 *      parallel to the diagonals BD and AC (when the diagonals are
 *      not parallel and the figure is drawn at all).
 *   2. The lines joining the triangle centroids M-N and P-Q cross at
 *      the quadrilateral's balance point: for a simple quadrilateral
 *      that is its ordinary lamina centroid.
 *   3. The centre of the inner parallelogram equals that balance
 *      point exactly at the thirds, T = 1/3 — and in general follows
 *      centre(T) = G + (6T - 2)(M - G), so it is the same point for
 *      every T only in the special case G = M (for example a
 *      parallelogram ABCD).
 *   4. Claim 3 holds as a signed-area identity for concave and even
 *      crossed quadrilaterals, but for a crossed quadrilateral the
 *      point met at the thirds is NOT the balance point of the two
 *      triangular lobes (which is area-weighted with both lobes
 *      positive); a pinned crossed case separates the two points.
 *   5. When the diagonals are parallel there is no inner
 *      parallelogram, no crossing of MN and PQ, and the signed
 *      lamina centroid is undefined.
 *   6. Dragging any marked point slides the shared setting T to the
 *      projection of the drag onto that point's side, clamped to the
 *      side; the setting counts as finished exactly when it lies
 *      within 0.01 of a third.
 *
 * Exhaustive where small: every ordered quadrilateral with corners
 * on the scaled 4x4 lattice {0,10,20,30} x {0,10,20,30} (65,536 of
 * them) is tried at T = 1/3 against an independent recomputation.
 * A second transcription of the original picture's arithmetic
 * (its weighted-average point update, its line intersections, its
 * dragged-point-to-setting table and its finishing test) is compared
 * with the core over fixed shapes, a T grid and random shapes.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("wittenbauer/wittenbauer-core.js", "WittenbauerCore");

const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const add = (p, q) => P(p.x + q.x, p.y + q.y);
const sub = (p, q) => P(p.x - q.x, p.y - q.y);
const mul = (p, k) => P(p.x * k, p.y * k);
const cross = (p, q) => p.x * q.y - p.y * q.x;
const mid = (p, q) => P((p.x + q.x) / 2, (p.y + q.y) / 2);
const centroid3 = (p, q, r) => P((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);
const along = (p, q, f) => P(p.x + (q.x - p.x) * f, p.y + (q.y - p.y) * f);
const close = (a, b, t) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= t;
const closePoint = (p, q, t) => !!p && !!q && close(p.x, q.x, t) && close(p.y, q.y, t);
const scaleOf = (a, b, c, d) => Math.max(1, dist(a, b), dist(b, c), dist(c, d), dist(d, a), dist(a, c), dist(b, d));

/* Line intersection by the determinant formula (independent). */
function lineInt(p1, p2, p3, p4) {
  const den = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
  const scale = dist(p1, p2) * dist(p3, p4);
  if (!scale || Math.abs(den) <= 1e-12 * scale) return null;
  const px = ((p1.x * p2.y - p1.y * p2.x) * (p3.x - p4.x)
    - (p1.x - p2.x) * (p3.x * p4.y - p3.y * p4.x)) / den;
  const py = ((p1.x * p2.y - p1.y * p2.x) * (p3.y - p4.y)
    - (p1.y - p2.y) * (p3.x * p4.y - p3.y * p4.x)) / den;
  return P(px, py);
}

/* Independent lamina centroid (signed shoelace), null if no signed area. */
function laminaOf(pts) {
  let a2 = 0, cx = 0, cy = 0;
  for (let i = 0; i < 4; i++) {
    const p = pts[i], q = pts[(i + 1) % 4];
    const cr = p.x * q.y - q.x * p.y;
    a2 += cr;
    cx += (p.x + q.x) * cr;
    cy += (p.y + q.y) * cr;
  }
  if (Math.abs(a2) < 1e-12) return null;
  return P(cx / (3 * a2), cy / (3 * a2));
}

/* The whole construction, recomputed independently of the core. */
function independent(a, b, c, d, t) {
  const div = {
    ABB: along(a, b, t), ABA: along(a, b, 1 - t),
    BCB: along(b, c, t), BCC: along(b, c, 1 - t),
    CDD: along(c, d, t), CDC: along(c, d, 1 - t),
    DAD: along(d, a, t), DAA: along(d, a, 1 - t),
  };
  const blocked = dist(div.ABB, div.DAA) < 1;
  let X = null, Y = null, Z = null, W = null;
  if (!blocked) {
    X = lineInt(div.ABB, div.DAA, div.ABA, div.BCB);
    Y = lineInt(div.ABA, div.BCB, div.BCC, div.CDD);
    Z = lineInt(div.BCC, div.CDD, div.CDC, div.DAD);
    W = lineInt(div.CDC, div.DAD, div.ABB, div.DAA);
  }
  const M = centroid3(a, c, d), N = centroid3(a, b, c);
  const Pp = centroid3(b, c, d), Q = centroid3(a, b, d);
  return {
    div, blocked, X, Y, Z, W,
    centre: X && Z ? mid(X, Z) : null,
    M, N, P: Pp, Q,
    bary: lineInt(M, N, Pp, Q),
    lamina: laminaOf([a, b, c, d]),
    cornerMean: P((a.x + b.x + c.x + d.x) / 4, (a.y + b.y + c.y + d.y) / 4),
    diagonalsParallel: Math.abs(cross(sub(c, a), sub(d, b)))
      <= 1e-12 * dist(a, c) * dist(b, d),
  };
}

const approxTo = (p, q, scale) => closePoint(p, q, 1e-7 * Math.max(1, scale));

/* ------------------------------------------------------------ 1. start/rules */

{
  const s = C.start({});
  const angles = [-1.4, 1.0, 1.8, 2.7];
  const keys = ["A", "B", "C", "D"];
  for (let i = 0; i < 4; i++) {
    const want = P(200 + 100 * Math.cos(angles[i]), 150 + 100 * Math.sin(angles[i]));
    check(`start corner ${keys[i]} is at its starting angle`, closePoint(s[keys[i]], want, 1e-12),
      `${JSON.stringify(s[keys[i]])} vs ${JSON.stringify(want)}`);
  }
  check("the shared setting starts at 0.22", s.T === 0.22);
  check("a fresh setting is not finished", C.result(s) === null && !C.finished(s.T));
  check("the diagonals box starts unticked", !s.options.showDiagonals);

  const movedCorner = C.move(s, "C", P(10, 10));
  check("moving a corner leaves the old position alone",
    dist(s.C, P(177.2797905306913, 247.38476308781952)) < 1e-9 && movedCorner.C.x === C.PAD);
  check("moving a corner marks the state moved", movedCorner.moved && !s.moved);
  check("an unknown name is ignored", C.move(s, "Z", P(5, 5)) === s);
  check("a non-finite drag is ignored", C.move(s, "A", P(NaN, 4)) === s);
  const far = C.move(s, "B", P(9999, -9999));
  check("corners are clamped inside the board",
    far.B.x === C.VIEW.width - C.PAD && far.B.y === C.PAD);

  /* Dragging a marked point off its side projects onto the side. */
  const ab = sub(s.B, s.A);
  const abLen = Math.hypot(ab.x, ab.y);
  const perp = P(-ab.y / abLen, ab.x / abLen);
  const target = P(along(s.A, s.B, 0.4).x + perp.x * 30, along(s.A, s.B, 0.4).y + perp.y * 30);
  check("dragging ABB sideways projects onto side AB",
    close(C.move(s, "ABB", target).T, 0.4, 1e-9));
  check("dragging ABA sideways projects onto side AB (partner end)",
    close(C.move(s, "ABA", target).T, 0.6, 1e-9));
  const beyondB = along(s.A, s.B, 1.6);
  const beyondA = along(s.A, s.B, -0.4);
  check("dragging ABB past B clamps the setting to 1", C.move(s, "ABB", beyondB).T === 1);
  check("dragging ABB past A clamps the setting to 0", C.move(s, "ABB", beyondA).T === 0);
  check("dragging ABA past B clamps the setting to 0", C.move(s, "ABA", beyondB).T === 0);

  check("setT clamps below 0", C.setT(s, -1).T === 0);
  check("setT clamps above 1", C.setT(s, 2).T === 1);
  check("setT ignores a non-finite value", C.setT(s, NaN) === s);

  check("the finishing test is within 0.01 of a third",
    C.finished(0.33) && C.finished(0.343) && !C.finished(0.32) && !C.finished(0.344)
    && C.result(C.setT(s, 1 / 3)) === "done" && C.result(C.setT(s, 0.22)) === null);

  const opted = C.setOption(s, "showDiagonals", true);
  check("Show diagonals toggles on", opted.options.showDiagonals && !s.options.showDiagonals);
  check("an unknown option is ignored", C.setOption(s, "nope", true) === s);

  const reset = C.reset(opted);
  check("reset restores the starting corners and setting",
    closePoint(reset.A, s.A, 1e-12) && closePoint(reset.D, s.D, 1e-12) && reset.T === 0.22);
  check("reset keeps the diagonals box", reset.options.showDiagonals);

  check("status asks for the thirds",
    /thirds/.test(C.describe(s)) && C.describe(C.setT(s, 1 / 3)).indexOf("Spot on") === 0);
  equal("the core exposes no document", typeof C.document, "undefined");
  equal("the core exposes no window", typeof C.window, "undefined");
}

/* ------------------------------------- 2. fixed quadrilaterals, the claims */

const tilted = [P(70, 180), P(260, 260), P(340, 110), P(140, 60)];
const dart = [P(90, 90), P(320, 150), P(200, 160), P(90, 260)];
const crossedPts = [P(0, 0), P(9, 7), P(10, 1), P(2, 9)];
const parallelogramPts = [P(40, 60), P(260, 110), P(320, 240), P(100, 190)];
const generic = [P(40, 60), P(300, 60), P(340, 220), P(70, 260)];
const parallelDiagPts = [P(0, 0), P(100, 100), P(100, 0), P(0, 100)];

function checkShape(name, q, expectKind) {
  const [a, b, c, d] = q;
  const scale = scaleOf(a, b, c, d);
  for (const t of [0.22, 1 / 3, 0.5, 0.83]) {
    const g = C.compute(a, b, c, d, t);
    const ind = independent(a, b, c, d, t);
    check(`${name} at T=${t.toFixed(3)}: classified ${expectKind}`, t !== 0.22 || g.kind === expectKind,
      `got ${g.kind}`);
    if (!ind.centre || !ind.bary || !ind.lamina) {
      check(`${name} at T=${t.toFixed(3)}: no centre/barycentre/lamina to compare`, false,
        "independent construction undefined");
      continue;
    }
    check(`${name} at T=${t.toFixed(3)}: core centre matches independent centre`,
      g.hasW && approxTo(g.centre, ind.centre, scale));
    check(`${name} at T=${t.toFixed(3)}: inner figure is a parallelogram, sides parallel to diagonals`,
      g.claims.parallelogram && g.claims.sidesParallelToDiagonals && g.measures.parallelError <= 1e-9);
    check(`${name} at T=${t.toFixed(3)}: MN x PQ is the signed lamina centroid`,
      g.claims.barycenterEqualsLamina && approxTo(g.bary, ind.lamina, scale));
    /* centre(T) = G + (6T - 2)(M - G), with G the lamina centroid. */
    const predicted = P(
      ind.lamina.x + (6 * t - 2) * (ind.cornerMean.x - ind.lamina.x),
      ind.lamina.y + (6 * t - 2) * (ind.cornerMean.y - ind.lamina.y));
    check(`${name} at T=${t.toFixed(3)}: centre follows G + (6T - 2)(M - G)`,
      approxTo(g.centre, predicted, scale));
    if (Math.abs(t - 1 / 3) < 1e-12) {
      check(`${name} at the thirds: centre = balance point`,
        g.claims.centreEqualsBarycenter && g.claims.centreEqualsBarycenter);
    }
  }
}

checkShape("a tilted quadrilateral", tilted, "convex");
checkShape("a dart (concave)", dart, "concave");
checkShape("a generic quadrilateral", generic, "convex");
checkShape("a crossed quadrilateral (signed reading)", crossedPts, "crossed");
checkShape("a parallelogram quadrilateral", parallelogramPts, "convex");

{
  /* Only at the thirds, in general. */
  const [a, b, c, d] = generic;
  for (const t of [0.22, 0.5, 0.83]) {
    const g = C.compute(a, b, c, d, t);
    check(`generic quadrilateral at T=${t}: centre is away from the balance point`,
      g.measures.centreBaryError > 1, `error ${g.measures.centreBaryError}`);
  }
  const atThird = C.compute(a, b, c, d, 1 / 3);
  check("generic quadrilateral at the thirds: centre lands on the balance point",
    atThird.measures.centreBaryError <= 1e-9 * atThird.measures.scale);

  /* A parallelogram keeps the two centres together at every setting. */
  const [pa, pb, pc, pd] = parallelogramPts;
  let allTogether = true;
  for (const t of [0.05, 0.22, 0.5, 0.87]) {
    const g = C.compute(pa, pb, pc, pd, t);
    if (!g.claims.centreEqualsBarycenter) allTogether = false;
  }
  check("parallelogram ABCD: the centres coincide at every setting", allTogether);

  /* Medians really meet at the triangle centroids. */
  const medMeet = (p, q, r) => {
    const m1 = lineInt(p, mid(q, r), q, mid(p, r));
    const m2 = lineInt(p, mid(q, r), r, mid(p, q));
    return closePoint(m1, centroid3(p, q, r), 1e-9) && closePoint(m2, centroid3(p, q, r), 1e-9);
  };
  check("medians of each corner triangle meet at its centroid",
    medMeet(a, b, c) && medMeet(a, c, d) && medMeet(b, c, d) && medMeet(a, b, d));
  const g = C.compute(a, b, c, d, 1 / 3);
  check("the core's median segments are the six vertex-to-midpoint segments",
    approxTo(g.mediansABC[0][1], mid(b, c), scaleOf(a, b, c, d))
    && approxTo(g.mediansADC[1][1], mid(a, c), scaleOf(a, b, c, d)));
}

{
  /* Crossed: signed identity holds, balance-of-lobes reading does not. */
  const [a, b, c, d] = crossedPts;
  const g = C.compute(a, b, c, d, 1 / 3);
  const ind = independent(a, b, c, d, 1 / 3);
  check("crossed quadrilateral: signed lamina point is outside the points' box",
    !!ind.lamina && ind.lamina.x < Math.min(a.x, b.x, c.x, d.x));
  const crossing = lineInt(a, b, c, d);
  const triArea = (p, q, r) => Math.abs(cross(sub(q, p), sub(r, p))) / 2;
  const a1 = triArea(crossing, b, c), a2 = triArea(crossing, d, a);
  const lobeCentroid = P(
    (a1 * centroid3(crossing, b, c).x + a2 * centroid3(crossing, d, a).x) / (a1 + a2),
    (a1 * centroid3(crossing, b, c).y + a2 * centroid3(crossing, d, a).y) / (a1 + a2));
  check("crossed quadrilateral: centre at the thirds is the signed point, "
    + "not the balance point of the two lobes",
    approxTo(g.centre, ind.lamina, 10) && dist(g.centre, lobeCentroid) > 1,
    `centre ${JSON.stringify(g.centre)} vs lobes ${JSON.stringify(lobeCentroid)}`);
}

{
  /* Parallel diagonals: nothing closes up. */
  const [a, b, c, d] = parallelDiagPts;
  const g = C.compute(a, b, c, d, 1 / 3);
  check("parallel diagonals: no inner parallelogram, no centre, no lamina point",
    g.diagonalsParallel && !g.hasW && g.centre === null && g.bary === null && g.lamina === null
    && !g.claims.parallelogram && !g.claims.centreEqualsBarycenter);
  check("parallel diagonals: MN runs parallel to PQ",
    Math.abs(cross(sub(g.N, g.M), sub(g.Q, g.P))) <= 1e-9 * dist(g.M, g.N) * dist(g.P, g.Q));
}

{
  /* End settings and drawing guards. */
  const [a, b, c, d] = generic;
  const g0 = C.compute(a, b, c, d, 0);
  check("T=0: marked pairs coincide at the corners and nothing is drawn",
    g0.blocked && !g0.hasW && closePoint(g0.ABB, a, 1e-12) && closePoint(g0.DAA, a, 1e-12));
  const g1 = C.compute(a, b, c, d, 1);
  const diagHit = lineInt(a, c, b, d);
  check("T=1: all four corners collapse onto the diagonal crossing",
    g1.hasW && closePoint(g1.X, diagHit, 1e-7) && closePoint(g1.Y, diagHit, 1e-7)
    && closePoint(g1.Z, diagHit, 1e-7) && closePoint(g1.W, diagHit, 1e-7)
    && !g1.claims.parallelogram);
  check("full inner lines are drawn only past T=1/2",
    C.compute(a, b, c, d, 0.6).showFullWLines === true
    && C.compute(a, b, c, d, 0.5).showFullWLines === false);
  check("side lines are flagged as extended only outside [0, 1]",
    C.compute(a, b, c, d, 1.2).showExtendedSides === true
    && C.compute(a, b, c, d, -0.2).showExtendedSides === true
    && C.compute(a, b, c, d, 0.4).showExtendedSides === false);
  /* The one-unit guard on the pair next to A. */
  const shortBD = [P(100, 100), P(112, 100), P(300, 300), P(100, 112)];
  check("a pair next to A closer than one unit suppresses the inner figure",
    C.compute(...shortBD, 0.05).blocked === true
    && C.compute(...shortBD, 0.05).hasW === false
    && C.compute(...shortBD, 0.22).hasW === true);
}

/* ----------------------- 3. exhaustive: every scaled 4x4-lattice quadrilateral */

{
  const lattice = [];
  for (let x = 0; x <= 3; x++) for (let y = 0; y <= 3; y++) lattice.push(P(x * 10, y * 10));
  let total = 0, defined = 0;
  let failCentre = 0, failPara = 0, failLam = 0, failDefined = 0, failThird = 0;
  for (const a of lattice) for (const b of lattice) for (const c of lattice) for (const d of lattice) {
    total++;
    const g = C.compute(a, b, c, d, 1 / 3);
    const ind = independent(a, b, c, d, 1 / 3);
    const scale = scaleOf(a, b, c, d);
    const tol = 1e-7 * scale;
    const indDefined = !!(ind.centre && ind.bary && ind.lamina);
    /* hasW alone can survive a repeated corner (A = C); the genuine
       figure is the one the core claims as a parallelogram. */
    if (indDefined !== g.claims.parallelogram) failDefined++;
    if (!indDefined) continue;
    defined++;
    if (!approxTo(g.centre, ind.centre, scale)) failCentre++;
    if (!(g.claims.parallelogram && g.claims.sidesParallelToDiagonals)) failPara++;
    if (!approxTo(g.bary, ind.lamina, tol)) failLam++;
    if (!(approxTo(g.centre, ind.bary, tol) && g.claims.centreEqualsBarycenter)) failThird++;
  }
  check(`exhaustive lattice: all ${total} ordered quadrilaterals tried at the thirds`, total === 65536);
  check(`exhaustive lattice: inner figure exists exactly when the independent one does (${defined} cases)`,
    failDefined === 0 && defined > 10000, `${failDefined} mismatches`);
  check("exhaustive lattice: core centre matches the independent centre", failCentre === 0, `${failCentre}`);
  check("exhaustive lattice: a parallelogram with sides parallel to the diagonals", failPara === 0, `${failPara}`);
  check("exhaustive lattice: MN x PQ is the lamina centroid", failLam === 0, `${failLam}`);
  check("exhaustive lattice: at the thirds the centre is the lamina centroid", failThird === 0, `${failThird}`);
}

/* --------------------------- 4. random quadrilaterals, the centre formula */

{
  const rand = rng(7701);
  let tested = 0, failures = 0;
  for (let trial = 0; trial < 2000; trial++) {
    const q = [0, 1, 2, 3].map(() => P(rand() * 400, rand() * 300));
    const [a, b, c, d] = q;
    const scale = scaleOf(a, b, c, d);
    for (const t of [0.07, 0.22, 1 / 3, 0.5, 0.93]) {
      const g = C.compute(a, b, c, d, t);
      const ind = independent(a, b, c, d, t);
      if (!ind.centre || !ind.bary || !ind.lamina || ind.blocked) continue;
      const predicted = P(
        ind.lamina.x + (6 * t - 2) * (ind.cornerMean.x - ind.lamina.x),
        ind.lamina.y + (6 * t - 2) * (ind.cornerMean.y - ind.lamina.y));
      if (!approxTo(g.centre, predicted, scale)
        || !approxTo(g.bary, ind.lamina, scale)
        || g.measures.parallelError > 1e-9) failures++;
    }
    tested++;
  }
  check(`centre formula and centroid identity hold on ${tested} random quadrilaterals`, failures === 0);
}

/* ---------------- 5. a second transcription of the original arithmetic */

{
  /* Weighted-average point update: target = t*first + (1 - t)*second. */
  const upd = (p1, p2, t) => P(t * p1.x + (1 - t) * p2.x, t * p1.y + (1 - t) * p2.y);
  function appletDivision(a, b, c, d, t) {
    const out = {};
    out.ABA = upd(a, b, t); out.ABB = upd(a, b, 1 - t);
    out.BCB = upd(b, c, 1 - t); out.BCC = upd(b, c, t);
    out.CDC = upd(c, d, t); out.CDD = upd(c, d, 1 - t);
    out.DAD = upd(d, a, 1 - t); out.DAA = upd(d, a, t);
    return out;
  }

  const rand = rng(4242);
  let compared = 0, mismatches = 0;
  const compareDiv = (q, t) => {
    const [a, b, c, d] = q;
    const ap = appletDivision(a, b, c, d, t);
    const core = C.divisionPoints(a, b, c, d, t);
    const g = C.compute(a, b, c, d, t);
    for (const k of Object.keys(ap)) {
      if (!closePoint(core[k], ap[k], 1e-12) || !closePoint(g[k], ap[k], 1e-12)) mismatches++;
    }
    if (distinctEnough(q)) {
      /* Inner corners by the same intersection formula, independently. */
      const blocked = dist(ap.ABB, ap.DAA) < 1;
      const Xi = blocked ? null : lineInt(ap.ABB, ap.DAA, ap.ABA, ap.BCB);
      const Zi = blocked ? null : lineInt(ap.BCC, ap.CDD, ap.CDC, ap.DAD);
      if (blocked) {
        if (g.hasW) mismatches++;
      } else if (Xi && Zi) {
        if (!approxTo(g.X, Xi, scaleOf(a, b, c, d)) || !approxTo(g.Z, Zi, scaleOf(a, b, c, d))) mismatches++;
      }
    }
    compared++;
  };
  function distinctEnough(q) {
    return scaleOf(...q) > 5;
  }
  const shapes = [tilted, dart, crossedPts, parallelogramPts, generic, parallelDiagPts, C.start({}).A ? [C.start({}).A, C.start({}).B, C.start({}).C, C.start({}).D] : null].filter(Boolean);
  for (const q of shapes) {
    for (let k = -5; k <= 25; k++) compareDiv(q, k / 20);
    compareDiv(q, 1 / 3);
    compareDiv(q, 0.22);
  }
  for (let trial = 0; trial < 500; trial++) {
    const q = [0, 1, 2, 3].map(() => P(rand() * 400, rand() * 300));
    compareDiv(q, rand() * 1.4 - 0.2);
  }
  check(`core marked points and inner corners match the transcribed arithmetic (${compared} cases)`,
    compared > 600 && mismatches === 0, `${mismatches} mismatches`);

  /* Dragged-point table: m_T of a point on line PQ is its weight
     towards P, i.e. 1 minus its fraction from P to Q. */
  const mT = (p, P0, Q0) => 1 - ((p.x - P0.x) * (Q0.x - P0.x) + (p.y - P0.y) * (Q0.y - P0.y))
    / dist(P0, Q0) ** 2;
  let dragCompared = 0, dragMismatches = 0;
  for (const q of [generic, tilted, dart]) {
    const [a, b, c, d] = q;
    const sides = [[a, b], [b, c], [c, d], [d, a]];
    const state = { A: a, B: b, C: c, D: d, T: 0.22, options: { showDiagonals: false }, moved: false };
    const table = [
      ["ABA", 0, (p) => mT(p, a, b)], ["ABB", 0, (p) => 1 - mT(p, a, b)],
      ["BCB", 1, (p) => 1 - mT(p, b, c)], ["BCC", 1, (p) => mT(p, b, c)],
      ["CDC", 2, (p) => mT(p, c, d)], ["CDD", 2, (p) => 1 - mT(p, c, d)],
      ["DAA", 3, (p) => mT(p, d, a)], ["DAD", 3, (p) => 1 - mT(p, d, a)],
    ];
    for (const [name, sideIdx, fn] of table) {
      const [p0, q0] = sides[sideIdx];
      for (const f of [0, 0.13, 1 / 3, 0.5, 0.87, 1]) {
        const p = along(p0, q0, f);
        const dragT = C.move(state, name, p).T;
        const want = Math.max(0, Math.min(1, fn(p)));
        if (!close(dragT, want, 1e-9)) dragMismatches++;
        dragCompared++;
      }
    }
  }
  check(`core dragged-point settings match the transcribed table (${dragCompared} drags)`,
    dragCompared === 144 && dragMismatches === 0, `${dragMismatches} mismatches`);

  /* Finishing test, transcribed literally. */
  let finCompared = 0, finMismatches = 0;
  for (let k = 0; k <= 1000; k++) {
    const t = k / 1000;
    const want = Math.abs(t - 0.3333333333333333) < 0.01;
    if (C.finished(t) !== want) finMismatches++;
    const st = { A: generic[0], B: generic[1], C: generic[2], D: generic[3], T: t, options: { showDiagonals: false } };
    if ((C.result(st) === "done") !== want) finMismatches++;
    if (C.geometry(st).showMedians !== want) finMismatches++;
    finCompared++;
  }
  check(`finishing test matches over a 0.001 grid (${finCompared} settings)`,
    finCompared === 1001 && finMismatches === 0, `${finMismatches} mismatches`);
}

/* ------------------------------------------------------------ 6. degenerate input */

{
  check("a non-finite corner gives no construction",
    C.compute(P(NaN, 10), P(50, 10), P(90, 20), P(40, 80), 1 / 3) === null);
  check("a non-finite setting gives no construction",
    C.compute(P(0, 0), P(50, 10), P(90, 20), P(40, 80), NaN) === null);
  check("describe works without a geometry", typeof C.describe({}) === "string");
  check("describe flags parallel diagonals",
    /parallel/.test(C.describe({
      A: P(0, 0), B: P(100, 100), C: P(100, 0), D: P(0, 100),
      T: 1 / 3, options: { showDiagonals: false },
    })));
  check("describe flags a crossed figure",
    /crosses itself/.test(C.describe({
      A: crossedPts[0], B: crossedPts[1], C: crossedPts[2], D: crossedPts[3],
      T: 0.4, options: { showDiagonals: false },
    })));
}

done("wittenbauer");
