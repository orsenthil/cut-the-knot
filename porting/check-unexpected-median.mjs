#!/usr/bin/env node
"use strict";

/*
 * Logic test for unexpected-median/unexpected-median-core.js.
 *
 *   node porting/check-unexpected-median.mjs
 *
 * Checked:
 *  - the start position and every degenerate position (P = A, P directly
 *    above/below A, P on the diameter line);
 *  - every claim made for the picture over a whole grid of positions of
 *    P around A: internal tangency, E trisecting AB, the 3/2 homothety
 *    taking P to C and P trisecting AC, the two right angles at C and P,
 *    BC parallel to EP, DO a median of ABD, P the centroid of ABD,
 *    OP/OD and OP/PD, OE/OB, Menelaus' product for triangle ABC, and
 *    BC = CD itself. The grid covers both sides of A, because the equal
 *    segments hold only on one side: with P to the right of A the small
 *    circle's centre flips to the right and BC != CD everywhere on the
 *    grid. The printed proportion OP/OD = OE/BE = 1/2 is tested too and
 *    is false in the intended configuration (OP/OD = 1/3, OE/BE = 1/2).
 *  - a second, literal transcription of the applet's own construction
 *    (its GetCircle: midpoint, the perpendicular-bisector point, the
 *    intersection with the horizontal through A, radius the mean of the
 *    distances to A and P; then the big circle, B, the line-circle
 *    intersections with Other picking the point at distance >= 1 from
 *    A, D as the intersection of lines BC and OP, and E) compared with
 *    the core's closed form over the same whole grid.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("unexpected-median/unexpected-median-core.js", "UnexpectedMedianCore");

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => p && q && close(p.x, q.x, tol) && close(p.y, q.y, tol);

/* ------------------- second transcription: the applet's own construction */

/* GeoSDoub.Intersect(p1,p2,p3,p4): lines in a*x+b*y+c form; |denominator| < 1
 * gives a NaN point. */
function appletIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const den = a1 * b2 - a2 * b1;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  return {
    x: (b1 * c2 - b2 * c1) / den,
    y: (c1 * a2 - c2 * a1) / den,
  };
}

/* UnexpectedMedianCanvas.GetCircle(A, P). */
function appletGetCircle(A, P) {
  const mid = { x: (A.x + P.x) / 2, y: (A.y + P.y) / 2 };
  const perpPt = {
    x: mid.x + (A.y - P.y),
    y: mid.y - (A.x - P.x),
  };
  const west = { x: A.x - 200, y: A.y };
  const centre = appletIntersect(mid, perpPt, A, west);
  const radius = (dist(centre, A) + dist(centre, P)) / 2;
  return { centre, radius };
}

/* Line through p1,p2 against a circle: both intersection points. */
function appletLineCircle(p1, p2, centre, r) {
  const dx = p2.x - p1.x, dy = p2.y - p1.y;
  const fx = p1.x - centre.x, fy = p1.y - centre.y;
  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - r * r;
  const disc = b * b - 4 * a * c;
  if (disc < 0 || a === 0) return null;
  const sq = Math.sqrt(disc);
  return [
    { x: p1.x + ((-b + sq) / (2 * a)) * dx, y: p1.y + ((-b + sq) / (2 * a)) * dy },
    { x: p1.x + ((-b - sq) / (2 * a)) * dx, y: p1.y + ((-b - sq) / (2 * a)) * dy },
  ];
}

/* UnexpectedMedianCanvas.Other(points, A). */
function appletOther(points, A) {
  return dist(points[0], A) < 1 ? points[1] : points[0];
}

/* UnexpectedMedianCanvas.Compute(). */
function appletCompute(A, P) {
  const small = appletGetCircle(A, P);
  const bigR = (small.radius * 3) / 2;
  const bigCentre = { x: A.x - bigR, y: A.y };
  const B = { x: A.x - 2 * bigR, y: A.y };
  const hits = appletLineCircle(A, P, bigCentre, bigR);
  const Cc = hits ? appletOther(hits, A) : null;
  const D = Cc ? appletIntersect(B, Cc, bigCentre, P) : null;
  const E = { x: A.x - 2 * small.radius, y: A.y };
  return { Q: small.centre, smallRadius: small.radius, O: bigCentre, bigRadius: bigR, B, C: Cc, D, E };
}

/* ------------------------------------------------------------- 1. the start */

{
  const s = C.start();
  equal("start A", s.A, { x: 305, y: 155 });
  equal("start P", s.P, { x: 196, y: 121 });
  const m = C.compute(s);
  check("start is not degenerate", !m.degenerate);
  check("start has a small and a big circle", m.Q !== null && m.O !== null && m.smallRadius > 0);
  check("start: the small circle lies inside the big one, tangent at A",
    m.internalTangency && close(dist(m.O, m.Q) + m.smallRadius, m.bigRadius, 1e-9));
  check("start: BC equals CD", close(m.lengths.BC, m.lengths.CD, 1e-9),
    `BC=${m.lengths.BC} CD=${m.lengths.CD}`);
  check("start: every intended claim holds", (() => {
    const cl = C.claims(s);
    return Object.entries(cl).filter(([k]) => k !== "printedProportion").every(([, v]) => v);
  })(), JSON.stringify(C.claims(s)));
  check("start: the printed proportion OP/OD = OE/BE = 1/2 does NOT hold",
    C.claims(s).printedProportion === false &&
    close(m.ratios.OP_OD, 1 / 3, 1e-9) && close(m.ratios.OE_BE, 1 / 2, 1e-9),
    `OP/OD=${m.ratios.OP_OD} OE/BE=${m.ratios.OE_BE}`);
  check("a fresh diagram has no result", C.result(s) === null);
  check("withPoint does not change the old position", (() => {
    const next = C.withPoint(s, "P", { x: 10, y: 20 });
    return s.P.x === 196 && next.P.x === 10 && next.A.x === s.A.x;
  })());
  check("an unknown handle name leaves the position alone",
    C.withPoint(s, "Z", { x: 1, y: 2 }).P.x === 196);
  check("compute does not change its input", (() => {
    const before = JSON.stringify(s);
    C.compute(s); C.claims(s);
    return JSON.stringify(s) === before;
  })());
}

/* ------------------------------------------ 2. degenerate positions refuse */

{
  const A = { x: 300, y: 160 };
  const coincident = { A, P: { x: 300, y: 160 } };
  const vertical = { A, P: { x: 300, y: 90 } };
  const onLineLeft = { A, P: { x: 220, y: 160 } };
  const onLineRight = { A, P: { x: 380, y: 160 } };
  check("P = A: degenerate, no circles, no claims",
    C.compute(coincident).degenerate && C.compute(coincident).Q === null &&
    !Object.values(C.claims(coincident)).some(Boolean));
  check("P above A: degenerate, no small circle",
    C.compute(vertical).degenerate && C.compute(vertical).vertical &&
    C.compute(vertical).Q === null);
  check("P on the diameter line (left): degenerate, C coincides with B, no D",
    (() => {
      const m = C.compute(onLineLeft);
      return m.degenerate && m.onDiameter && m.D === null &&
        closePoint(m.C, m.B, 1e-9) && !C.claims(onLineLeft).bcEqualsCd;
    })());
  check("P on the diameter line (right): degenerate, C coincides with B, no D",
    (() => {
      const m = C.compute(onLineRight);
      return m.degenerate && m.D === null && closePoint(m.C, m.B, 1e-9);
    })());
}

/* ------------- 3. every claim over a whole grid, both sides of A --------- */

{
  const A = { x: 310, y: 175 };
  let left = 0, right = 0, leftFailures = 0, rightTheorem = 0;
  for (let dx = -150; dx <= 150; dx += 6) {
    if (dx === 0) continue;
    for (let dy = -150; dy <= 150; dy += 6) {
      if (dy === 0) continue;
      const s = { A, P: { x: A.x + dx, y: A.y + dy } };
      const m = C.compute(s);
      const cl = C.claims(s);
      const tol = 1e-6 * Math.max(1, m.smallRadius);
      if (dx < 0) {
        left++;
        const main = [
          cl.internalTangency, cl.eTrisectsAB, cl.homothety32, cl.acLength32,
          cl.pTrisectsAC, cl.angleACBRight, cl.angleAPERight, cl.bcParallelEP,
          cl.doMedian, cl.pCentroidABD, cl.acMedianABD, cl.opOdOneThird,
          cl.opPdOneHalf, cl.oeObOneThird, cl.bcEqualsCd, cl.theorem,
        ];
        if (!main.every(Boolean) || cl.printedProportion) {
          leftFailures++;
          if (leftFailures <= 3) {
            check(`left grid dx=${dx} dy=${dy}: all intended claims`, false, JSON.stringify(cl));
          }
        }
        // Menelaus for triangle ABC with transversal O-P-D.
        const menelaus =
          close((dist(A, m.O) / dist(m.O, m.B)) * (dist(m.B, m.D) / dist(m.D, m.C)) *
            (dist(m.C, s.P) / dist(s.P, A)), 1, 1e-7);
        if (!menelaus) {
          leftFailures++;
          check(`left grid dx=${dx} dy=${dy}: Menelaus product is 1`, false);
        }
        if (!close(m.lengths.BC, m.lengths.CD, tol)) leftFailures++;
      } else {
        right++;
        if (cl.bcEqualsCd || cl.theorem) rightTheorem++;
        // On this side the length AC = 3/2 AP and the right angle at C and
        // E trisecting AB still hold, but the signed homothety, P
        // trisecting AC, the right angle at P, the parallels and the
        // centroid do not, and neither do the equal segments.
        if (!(cl.acLength32 && cl.angleACBRight && cl.eTrisectsAB &&
          !cl.internalTangency && !cl.homothety32 && !cl.pTrisectsAC &&
          !cl.angleAPERight && !cl.bcParallelEP && !cl.pCentroidABD)) {
          check(`right grid dx=${dx} dy=${dy}: expected pattern of claims`,
            false, JSON.stringify(cl));
        }
      }
    }
  }
  check(`left of A: all intended claims on all ${left} grid positions`, leftFailures === 0 && left > 1000);
  check(`right of A: BC = CD on none of the ${right} grid positions`, rightTheorem === 0 && right > 1000);
}

/* -------------------- 4. the applet's construction vs the core, everywhere */

{
  const positions = [];
  // The two canvas sizes the applet was embedded at, with its own start.
  positions.push([{ x: 200, y: 200 }, { x: 240, y: (250 * 7) / 13 }]);
  positions.push([{ x: 200, y: 320 }, { x: 240, y: (400 * 7) / 13 }]);
  // The framed start.
  positions.push([{ x: 305, y: 155 }, { x: 196, y: 121 }]);
  // A grid around several A positions, both sides, off the axes.
  for (const A of [{ x: 310, y: 175 }, { x: 120, y: 90 }, { x: 260, y: 260 }]) {
    for (let dx = -140; dx <= 140; dx += 14) {
      if (dx === 0) continue;
      for (let dy = -140; dy <= 140; dy += 14) {
        if (dy === 0) continue;
        if (Math.hypot(dx, dy) < 12) continue; // keep C at distance >= 1 from A ("Other")
        positions.push([A, { x: A.x + dx, y: A.y + dy }]);
      }
    }
  }
  // Random positions too (deterministic seed).
  const rand = rng(4242);
  for (let i = 0; i < 600; i++) {
    const A = { x: 40 + rand() * 320, y: 40 + rand() * 220 };
    let P = { x: 40 + rand() * 320, y: 40 + rand() * 220 };
    const dx = P.x - A.x, dy = P.y - A.y;
    if (Math.abs(dx) < 8 || Math.abs(dy) < 8) continue;
    positions.push([A, P]);
  }

  let compared = 0;
  for (const [A, P] of positions) {
    const s = { A: { ...A }, P: { ...P } };
    const core = C.compute(s);
    const app = appletCompute(A, P);
    if (!Number.isFinite(app.D.x) || !Number.isFinite(app.Q.x)) {
      check(`applet NaN case A=${A.x},${A.y} P=${P.x},${P.y}`, false, "unexpected NaN in transcription");
      continue;
    }
    const tol = 1e-6 * Math.max(1, app.smallRadius);
    const ok =
      closePoint(core.Q, app.Q, tol) && close(core.smallRadius, app.smallRadius, tol) &&
      closePoint(core.O, app.O, tol) && close(core.bigRadius, app.bigRadius, tol) &&
      closePoint(core.B, app.B, tol) && closePoint(core.C, app.C, tol) &&
      closePoint(core.D, app.D, tol) && closePoint(core.E, app.E, tol);
    if (!ok) {
      check(`core matches applet construction at A=${A.x},${A.y} P=${P.x},${P.y}`, false,
        `core D=${JSON.stringify(core.D)} applet D=${JSON.stringify(app.D)}`);
    }
    compared++;
  }
  check(`core and the applet's construction agree on all ${compared} positions`, compared > 1500);
}

/* ------------------------------- 5. tangency and the tangent at A -------- */

{
  const m = C.compute(C.start());
  check("both centres and A lie on the horizontal diameter line",
    m.Q.y === m.A.y && m.O.y === m.A.y && m.B.y === m.A.y && m.E.y === m.A.y);
  check("A is on both circles", (() => {
    const t = 1e-9 * Math.max(1, m.smallRadius);
    return close(dist(m.Q, m.A), m.smallRadius, t) && close(dist(m.O, m.A), m.bigRadius, t);
  })());
  check("P is on the small circle and C is on the big circle", (() => {
    const t = 1e-9 * Math.max(1, m.smallRadius);
    return close(dist(m.Q, m.P), m.smallRadius, t) && close(dist(m.O, m.C), m.bigRadius, t);
  })());
  check("the two circles touch at A and nowhere else in the intended position", (() => {
    const gap = dist(m.O, m.Q);
    return close(gap + m.smallRadius, m.bigRadius, 1e-9) && gap > 0;
  })());
}

done("unexpected-median");
