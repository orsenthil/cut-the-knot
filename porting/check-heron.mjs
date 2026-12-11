#!/usr/bin/env node
"use strict";

/*
 * Logic test for heron/heron-core.js.
 *
 *   node porting/check-heron.mjs
 *
 * 1. The opening, constants, drag folding, C's projection onto the line and
 *    the applet's "eyes open" threshold (dist(C,K) < 1).
 * 2. A second transcription of the applet's own method, written from the
 *    bytecode: GeoSDoub.ReflectPointInLine (ComputeAngle, FindOrientation,
 *    Rotate), GeoSDoub.Intersect (line coefficients, |det| < 1 -> NaN), and
 *    CheckFinished. Compared with the core over a grid of A/B positions and
 *    every kind of drag, plus the degenerate case where the lines coincide.
 * 3. Every claim on the cut-the-knot page: MB = MB' for M on the mirror,
 *    AM + MB = AM + MB', AM + MB' >= AB', equality only on the segment AB'
 *    (the page does not say "segment", so the truth is stated here), the
 *    crossing K minimises AM + MB, equal angles of incidence/reflection at
 *    K, and the Japanese formula p = kc/(c+d), checked exhaustively over a
 *    grid against a brute-force minimum.
 *
 * Claims of history (Heron's Catoptrica, the 1830 sangaku) and the remark
 * about curved surfaces/ellipses are not mathematical assertions this test
 * can decide; the maths section says so.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("heron/heron-core.js", "HeronCore");
const P = (x, y) => ({ x, y });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const same = (p, q, tol = 1e-6) =>
  !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  Math.abs(p.x - q.x) <= tol && Math.abs(p.y - q.y) <= tol;
const INSET = C.INSET, MID = C.MID, W = C.WIDTH;

/* ------------------------------------------- the applet, transcribed again */

// GeoSDoub.SqDist, Dist, ComputeAngle, FindOrientation, Rotate.
const SqDist = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const Dist = (a, b) => Math.sqrt(SqDist(a, b));
function ComputeAngle(p0, p1, p2) {
  const cosine = (SqDist(p0, p1) + SqDist(p0, p2) - SqDist(p1, p2)) /
    (2 * Dist(p0, p1) * Dist(p0, p2));
  return Math.acos(Math.max(-1, Math.min(1, cosine)));
}
function FindOrientation(p0, p1, p2) {
  const value = p2.x * (p0.y - p1.y) + p2.y * (p1.x - p0.x) +
    p0.x * p1.y - p1.x * p0.y;
  return value > 0 ? 1 : -1;
}
function Rotate(o, p, angle, sign) {
  const co = Math.cos(angle), si = Math.sin(angle);
  return P(
    o.x + co * (p.x - o.x) - sign * si * (p.y - o.y),
    o.y + sign * si * (p.x - o.x) + co * (p.y - o.y));
}
// The applet's fixed line: P1=(10,150), P2=(390,150), in that field order.
const LINE = { m1: P(INSET, MID), m2: P(W - INSET, MID) };
function ReflectPointInLine(p, line = LINE) {
  const angle = ComputeAngle(line.m2, p, line.m1);
  const sign = FindOrientation(line.m2, p, line.m1);
  return Rotate(line.m2, p, 2 * angle, sign);
}
// GeoSDoub.Intersect(p0,p1,p2,p3) with its |det| < 1 guard.
function Intersect(p0, p1, p2, p3) {
  const a1 = p0.y - p1.y, b1 = p1.x - p0.x;
  const c1 = p0.x * p1.y - p0.y * p1.x;
  const a2 = p2.y - p3.y, b2 = p3.x - p2.x;
  const c2 = p2.x * p3.y - p2.y * p3.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return P(NaN, NaN);
  return P((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}
// HeronCanvas.ComputePoints + CheckFinished.
function ComputePoints(A, B, Cp) {
  const AA = ReflectPointInLine(A);
  const BB = ReflectPointInLine(B);
  const K = Intersect(A, BB, B, AA);
  return { AA, BB, K, finished: Dist(Cp, K) < 1 };
}
// HeronCanvas.mouseDragged/mouseReleased: the selected point follows the
// mouse, then A/B are folded above the line while C is projected onto it.
function appletDrag(A, B, Cp, name, to) {
  const q = P(to.x, to.y);
  if (name === "A" || name === "B") {
    q.y = q.y > MID ? 2 * MID - q.y : q.y;
    return { A: name === "A" ? q : A, B: name === "B" ? q : B, C: Cp };
  }
  // GeoSDoub.NearestPoint on the horizontal line through the two endpoints.
  if (name === "C") return { A, B, C: P(q.x, MID) };
  return null;
}

/* ---------------------------------------------------------- 1. the opening */

{
  const seq = [0.2, 0.7, 0.4];
  let i = 0;
  const random = () => seq[i++];
  const s = C.start({ random });
  const dropA = Math.floor(seq[0] * (MID / 4) + MID / 4);
  const dropB = Math.floor(seq[1] * (MID / 4) + MID / 4);
  const cx = INSET * seq[2] + (W - INSET) * (1 - seq[2]);
  check("A opens at x=WIDTH/4 with the applet's random height", same(s.A, P(W / 4, MID - dropA)));
  check("B opens at 3*WIDTH/4 with its own random height", same(s.B, P((3 * W) / 4, MID - dropB)));
  check("C opens at the applet's random fraction of the line", same(s.C, P(cx, MID)));
  equal("the three random values are used in init's order", i, 3);
  equal("the line, inset and snap threshold are the applet's", [W, C.HEIGHT, MID, INSET, C.SNAP], [400, 300, 150, 10, 1]);
  equal("A, B and C are the only movable points", C.NAMES, ["A", "B", "C"]);
  check("the opening has no result", C.result(s) === null);
  check("the mirror lines start on", s.showHelpers);
  check("A and B open above the line", s.A.y <= MID && s.B.y <= MID);
  check("a position survives a JSON round trip", same(C.measure(JSON.parse(JSON.stringify(s))).K, s.K));
  const copy = JSON.parse(JSON.stringify(s));
  C.move(s, "A", P(55, 40));
  check("moving a copy does not change the original", same(copy.A, P(W / 4, MID - dropA)));
}

/* ---------------------- 2. the same answers as the applet's own computation */

{
  const xs = [20, 80, 140, 200, 260, 320, 380];
  const ys = [20, 60, 100, 140];
  let cases = 0, reflBad = 0, crossBad = 0, angleBad = 0, straightBad = 0;
  for (const ax of xs) for (const bx of xs) {
    if (ax === bx) continue; // the applet's Intersect returns NaN here
    for (const ay of ys) for (const by of ys) {
      const A = P(ax, ay), B = P(bx, by);
      // Put C on the crossing, where the page says the angles match.
      const Cp = C.crossing(A, B) || P((ax + bx) / 2, MID);
      const core = C.derive({ A, B, C: Cp });
      const ap = ComputePoints(A, B, Cp);
      cases++;
      if (!same(core.AA, ap.AA) || !same(core.BB, ap.BB)) reflBad++;
      if (!same(core.K, ap.K)) crossBad++;
      if (core.K) {
        const m = C.measure(core);
        if (!m.anglesEqual) angleBad++;
        const straight = dist(A, ap.BB);
        if (Math.abs(dist(A, core.K) + dist(core.BB, core.K) - straight) > 1e-6) straightBad++;
        if (Math.abs(core.K.y - MID) > 1e-9 ||
            core.K.x < Math.min(ax, bx) - 1e-9 || core.K.x > Math.max(ax, bx) + 1e-9) crossBad++;
      }
    }
  }
  check(`the grid has many two-point layouts (${cases})`, cases === 7 * 6 * 4 * 4, String(cases));
  equal("reflection matches GeoSDoub's angle-and-rotate method everywhere", reflBad, 0);
  equal("K matches GeoSDoub.Intersect everywhere", crossBad, 0);
  equal("the incidence and reflection angles agree at K", angleBad, 0);
  equal("A-K-BB' is a straight line at K", straightBad, 0);
}

/* --------------------------- 3. drags, the finish test and degeneracy */

{
  let foldBad = 0, projectBad = 0, dragBad = 0, finishBad = 0;
  const base = C.start();
  for (const name of ["A", "B"]) {
    for (let y = 0; y <= 300; y += 5) {
      for (const x of [15, 90, 200, 310, 385]) {
        const to = P(x, y);
        const ap = appletDrag(base.A, base.B, base.C, name, to);
        const mine = C.move(base, name, to);
        if (!same(mine[name], ap[name])) foldBad++;
        // Any derived point must still agree with ComputePoints.
        const theirs = ComputePoints(ap.A, ap.B, ap.C);
        if (!same(mine.K, theirs.K)) dragBad++;
      }
    }
  }
  for (const x of [10, 55, 123.5, 200, 299.25, 390]) {
    for (const y of [10, 100, 150, 220, 290]) {
      const ap = appletDrag(base.A, base.B, base.C, "C", P(x, y));
      const mine = C.move(base, "C", P(x, y));
      if (!same(mine.C, ap.C)) projectBad++;
      if (!same(mine.K, ComputePoints(ap.A, ap.B, ap.C).K)) dragBad++;
    }
  }
  equal("A and B fold down from below the line exactly as the applet does", foldBad, 0);
  equal("C is projected onto the line exactly as the applet does", projectBad, 0);
  equal("derived points agree after every drag", dragBad, 0);

  const K = base.K;
  for (const gap of [0, 0.25, 0.5, 0.999]) {
    const Cp = P(K.x + gap, MID);
    const ap = ComputePoints(base.A, base.B, Cp);
    const mine = C.derive({ ...base, C: Cp });
    const want = ap.finished ? "done" : null;
    if (C.result(mine) !== want || !ap.finished || !mine.close) finishBad++;
  }
  for (const gap of [1.001, 2, 40]) {
    const Cp = P(K.x + gap, MID);
    const ap = ComputePoints(base.A, base.B, Cp);
    const mine = C.derive({ ...base, C: Cp });
    if (C.result(mine) !== null || ap.finished || mine.close) finishBad++;
  }
  equal("the eyes open only for dist(C,K) < 1, near 1 either way", finishBad, 0);
  // Exactly 1 away, measured from each one's own K, must not count: the
  // applet tests < 1, not <= 1.
  const appletK = ComputePoints(base.A, base.B, base.C).K;
  check("a distance of exactly 1 is not finished",
    ComputePoints(base.A, base.B, P(appletK.x + 1, MID)).finished === false &&
    C.derive({ ...base, C: P(K.x + 1, MID) }).close === false);

  const snapped = C.snap(base);
  check("the hint button lands on K and finishes", same(snapped.C, K) && C.result(snapped) === "done");
  check("an unknown point, bad coordinates or a bad flag are refused",
    C.move(base, "D", P(1, 2)) === null && C.move(base, "A", P(NaN, 2)) === null &&
    C.setFlag(base, "nope", true) === null);
  const hidden = C.setFlag(base, "showHelpers", false);
  check("the mirror lines turn off and back on",
    !hidden.showHelpers && C.setFlag(hidden, "showHelpers", true).showHelpers);
  equal("starting over restores the opening", C.start().A, base.A);

  const flat = C.derive({ ...base, A: P(200, 60), B: P(200, 90) });
  check("coincident supporting lines give no K (the applet's NaN)", flat.K === null && C.result(flat) === null);
  check("there is nothing to snap when K does not exist", C.snap(flat) === null);
}

/* ----------------------------------------------- 4. the page's mirror claims */

{
  let mirrorBad = 0, sumBad = 0, triBad = 0, minBad = 0;
  let segmentEqual = 0, lineStrict = 0, layouts = 0;
  const ax = [40, 100, 160, 220, 280, 340], ay = [20, 60, 100, 140];
  const bx = [60, 120, 180, 240, 300, 360], by = [30, 70, 110];
  for (const A of ax.flatMap((x) => ay.map((y) => P(x, y)))) {
    for (const B of bx.flatMap((x) => by.map((y) => P(x, y)))) {
      if (A.x === B.x) continue;
      layouts++;
      const K = C.crossing(A, B);
      const BB = C.reflect(B);
      const straight = dist(A, BB);
      // Where the line AB' meets the mirror; on it AM + MB' is shortest.
      const X = C.intersect(A, BB, P(0, MID), P(400, MID));
      if (K && X && !same(X, K, 1e-9)) segmentEqual++;
      if (X && Math.abs(dist(A, X) + dist(X, BB) - straight) > 1e-9) segmentEqual++;
      for (let mx = 0; mx <= 400; mx += 8) {
        const M = P(mx, MID);
        const d = dist(M, B), dr = dist(M, BB);
        if (Math.abs(d - dr) > 1e-9) mirrorBad++;
        const arm = dist(A, M), total = arm + d, reflected = arm + dr;
        if (Math.abs(total - reflected) > 1e-9) sumBad++;
        if (reflected < straight - 1e-9) triBad++;
        if (K && total < dist(A, K) + dist(B, K) - 1e-9) minBad++;
        // On the mirror, equality can only happen at X, and it does there.
        const equalHere = Math.abs(reflected - straight) < 1e-9;
        const atX = X && Math.abs(mx - X.x) < 1e-9;
        if (equalHere !== Boolean(atX)) segmentEqual++;
      }
      // Along the whole line AB', equality holds exactly on the segment:
      // that is the page's "equality only when M lies on AB'", made exact.
      for (let i = -10; i <= 30; i++) {
        const t = i / 20;
        const M = C.pt(A.x + t * (BB.x - A.x), A.y + t * (BB.y - A.y));
        const reflected = dist(A, M) + dist(M, BB);
        const equalHere = Math.abs(reflected - straight) < 1e-9;
        const onSegment = t >= 0 && t <= 1;
        if (equalHere !== onSegment) segmentEqual++;
        if (!onSegment && reflected > straight + 1e-9) lineStrict++;
      }
    }
  }
  check("the mirror claims are tested on many layouts", layouts === 24 * 18, String(layouts));
  equal("MB = MB' for every point M on the mirror", mirrorBad, 0);
  equal("AM + MB = AM + MB' for every point M on the mirror", sumBad, 0);
  equal("AM + MB' >= AB' always (triangle inequality)", triBad, 0);
  equal("K really gives the minimum of AM + MB", minBad, 0);
  equal("equality happens exactly on the segment AB'", segmentEqual, 0);
  check("the triangle inequality is strict beyond the segment", lineStrict > 0, String(lineStrict));

  // The same minimum, with an independent brute-force scan at a finer step.
  const A = P(100, 70), B = P(300, 110), K = C.crossing(A, B);
  let bestX = 0, best = Infinity;
  for (let x = 0; x <= 400; x += 0.25) {
    const total = dist(A, P(x, MID)) + dist(B, P(x, MID));
    if (total < best) { best = total; bestX = x; }
  }
  check("the brute-force minimiser is K to a quarter of a unit", Math.abs(bestX - K.x) <= 0.25,
    `best ${bestX}, K ${K.x}`);

  // The page's remark that the ellipse is an application: at every point of
  // an ellipse the tangent makes equal angles with the two foci, which is the
  // mirror law again (a ray from one focus reflects to the other), and the
  // path through any point is the constant 2a.
  {
    const a = 5, b = 3, c = Math.sqrt(a * a - b * b);
    const F1 = P(-c, 0), F2 = P(c, 0);
    let angleBad = 0, lengthBad = 0, worst = 0;
    for (let i = 0; i < 720; i++) {
      const t = (i * Math.PI) / 360;
      const M = P(a * Math.cos(t), b * Math.sin(t));
      const T = P(-a * Math.sin(t), b * Math.cos(t)); // the tangent
      // The angle with the tangent line (not the ray): always the acute one.
      const angleTo = (Q) => {
        const u = P(Q.x - M.x, Q.y - M.y);
        const dot = T.x * u.x + T.y * u.y;
        const len = Math.hypot(T.x, T.y) * Math.hypot(u.x, u.y);
        const angle = Math.acos(Math.max(-1, Math.min(1, Math.abs(dot) / len)));
        return angle;
      };
      const gap = Math.abs(angleTo(F1) - angleTo(F2));
      worst = Math.max(worst, gap);
      if (gap > 1e-9) angleBad++;
      if (Math.abs(dist(M, F1) + dist(M, F2) - 2 * a) > 1e-9) lengthBad++;
    }
    equal("the ellipse's tangent splits the foci equally: a ray from one focus reaches the other",
      [angleBad, lengthBad], [0, 0], `worst angle gap ${worst}`);
  }
}

/* -------------------------- 5. the Japanese sangaku formula on the page */

{
  let formulaBad = 0, minimumBad = 0, cases = 0;
  for (let c = 10; c <= 100; c += 10) {
    for (let d = 10; d <= 100; d += 10) {
      for (let k = 50; k <= 300; k += 25) {
        const p = (k * c) / (c + d);
        // The reflection construction: D=(k,-d) is mirrored to D'=(k,d) in
        // AB (y=0), and P is where CD' crosses AB.
        const crossing = C.crossing(P(0, c), P(k, d), 0);
        cases++;
        if (!crossing || Math.abs(crossing.x - p) > 1e-9) formulaBad++;
        const length = (x) =>
          Math.hypot(x, c) + Math.hypot(k - x, d);
        let bruteX = 0, brute = Infinity;
        for (let x = 0; x <= k; x += 0.25) {
          const v = length(x);
          if (v < brute) { brute = v; bruteX = x; }
        }
        if (Math.abs(bruteX - p) > 0.25 || length(p) > brute + 1e-9) minimumBad++;
      }
    }
  }
  check(`the formula is tested on ${cases} sangaku layouts`, cases === 10 * 10 * 11, String(cases));
  equal("p = kc/(c+d) is exactly the reflected crossing in every case", formulaBad, 0);
  equal("p = kc/(c+d) is the brute-force minimum in every case", minimumBad, 0);
}

done("heron");
