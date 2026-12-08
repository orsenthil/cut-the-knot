#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-incircles-in-right-triangle/three-incircles-in-right-triangle-core.js.
 *
 *   node porting/check-three-incircles-in-right-triangle.mjs
 *
 * 1. State, clamping, ShowNames toggle, JSON round-trip, degenerate angles.
 * 2. Independent second transcription of the geometry: incenter by intersecting
 *    two internal angle bisectors, and inradius by 2 * Area / perimeter
 *    (instead of the applet's weighted average and 3-way perpendicular average).
 * 3. Every claim on the cut-the-knot page checked across 1,000 angles on the
 *    Thales semicircle and exact right triangles, including the page's typo
 *    writing b^2/2 instead of b^2/c for side AD of triangle ADC.
 */

import { loadCore, check, equal, rng, done } from "./lib/load-core.mjs";

const Core = loadCore(
  "three-incircles-in-right-triangle/three-incircles-in-right-triangle-core.js",
  "ThreeIncirclesInRightTriangleCore"
);

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const eps = 1e-9;

/* ------------------------------------------------------------ 1. the state */

{
  const s = Core.start();
  check("start angle lies inside the applet's [3*pi/8, 5*pi/8] band",
    s.angle >= (3 * Math.PI) / 8 && s.angle <= (5 * Math.PI) / 8);
  equal("start has showNames off (matching ThreeIncirclesInRightTrianglePanel)", s.showNames, false);

  const low = Core.withAngle(s, -1);
  const high = Core.withAngle(s, 4);
  equal("withAngle clamps below MIN_ANGLE", low.angle, Core.MIN_ANGLE);
  equal("withAngle clamps above MAX_ANGLE", high.angle, Core.MAX_ANGLE);

  const below = Core.withPoint(s, { x: Core.CX + 200, y: Core.CY + 100 });
  equal("dragging below AB clamps onto the upper semicircle", below.angle, Core.MIN_ANGLE);

  const toggled = Core.withShowNames(s, true);
  check("withShowNames turns names on without mutating old state",
    toggled.showNames === true && s.showNames === false);
  check("withShowNames turns names off",
    Core.withShowNames(toggled, false).showNames === false);

  const roundTrip = JSON.parse(JSON.stringify(toggled));
  const g1 = Core.compute(toggled);
  const g2 = Core.compute(roundTrip);
  check("JSON position round-trips identically",
    g1.valid && g2.valid && Math.abs(g1.sum - g2.sum) < eps && dist(g1.C, g2.C) < eps);

  const deg0 = Core.compute({ angle: 0, showNames: false });
  const degPi = Core.compute({ angle: Math.PI, showNames: false });
  check("degenerate angles 0 and pi are flagged invalid",
    !deg0.valid && !degPi.valid && deg0.circleI === null && degPi.circleI === null);
}

/* --------------------- 2. independent second transcription of GetIncircle */

function lineIntersect(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y;
  const sx = d.x - c.x, sy = d.y - c.y;
  const det = rx * sy - ry * sx;
  if (Math.abs(det) < 1e-12) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / det;
  return { x: a.x + rx * t, y: a.y + ry * t };
}

function unitVec(from, to) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const d = Math.hypot(dx, dy);
  return { x: dx / d, y: dy / d };
}

// Independent incircle: intersect the angle bisectors at p1 and p2;
// compute radius from 2 * Area / perimeter.
function independentIncircle(p1, p2, p3) {
  const u12 = unitVec(p1, p2), u13 = unitVec(p1, p3);
  const b1 = { x: p1.x + u12.x + u13.x, y: p1.y + u12.y + u13.y };
  const u21 = unitVec(p2, p1), u23 = unitVec(p2, p3);
  const b2 = { x: p2.x + u21.x + u23.x, y: p2.y + u21.y + u23.y };
  const center = lineIntersect(p1, b1, p2, b2);
  const s1 = dist(p2, p3), s2 = dist(p3, p1), s3 = dist(p1, p2);
  const area2 = Math.abs((p2.x - p1.x) * (p3.y - p1.y) - (p2.y - p1.y) * (p3.x - p1.x));
  const radius = area2 / (s1 + s2 + s3);
  return { center, radius };
}

function pointToLineDist(p, a, b) {
  const len = dist(a, b);
  return Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / len;
}

/* ---------------- 3. exhaustive sweep of angles and every page claim */

{
  const N = 1000;
  const rand = rng(7427);
  const angles = [];
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    angles.push(Core.MIN_ANGLE + t * (Core.MAX_ANGLE - Core.MIN_ANGLE));
  }
  for (let i = 0; i < 200; i++) {
    angles.push(Core.MIN_ANGLE + rand() * (Core.MAX_ANGLE - Core.MIN_ANGLE));
  }

  let maxIncircleErr = 0;
  let maxSumErr = 0;
  let maxRightAngleErr = 0;
  let maxSimilarityErr = 0;
  let maxAdcSideErr = 0;
  let maxBdcSideErr = 0;
  let maxFormulaErr = 0;
  let maxChainErr = 0;
  let maxAreaErr = 0;
  let maxTangencyErr = 0;
  let maxBarErr = 0;
  let pageTypoDisagreesCount = 0;

  for (const angle of angles) {
    const g = Core.compute({ angle, showNames: false });
    const { A, B, C, D, a, b, c, h, r1, r2, r3, sum, circleI, circleL, circleR, I, L, R, bars } = g;

    // Right angle at C and altitude CD perpendicular to AB.
    const dotC = Math.abs((A.x - C.x) * (B.x - C.x) + (A.y - C.y) * (B.y - C.y));
    const dotD = Math.abs((C.x - D.x) * (B.x - A.x) + (C.y - D.y) * (B.y - A.y));
    maxRightAngleErr = Math.max(maxRightAngleErr, dotC, dotD);

    // Compare against independent incircle transcription.
    const indI = independentIncircle(A, B, C);
    const indL = independentIncircle(A, D, C);
    const indR = independentIncircle(B, D, C);
    maxIncircleErr = Math.max(
      maxIncircleErr,
      dist(circleI.center, indI.center), Math.abs(r1 - indI.radius),
      dist(circleL.center, indL.center), Math.abs(r2 - indL.radius),
      dist(circleR.center, indR.center), Math.abs(r3 - indR.radius)
    );

    // Main Sangaku theorem: r1 + r2 + r3 = CD.
    maxSumErr = Math.max(maxSumErr, Math.abs(sum - h));

    // Similarity of ABC, ADC, BDC (ratios b/c and a/c).
    const ad = dist(A, D);
    const bd = dist(B, D);
    maxSimilarityErr = Math.max(
      maxSimilarityErr,
      Math.abs(ad / b - b / c),
      Math.abs(h / a - b / c),
      Math.abs(bd / a - a / c),
      Math.abs(h / b - a / c)
    );

    // Actual sides of ADC: b^2/c, ab/c, b.
    maxAdcSideErr = Math.max(
      maxAdcSideErr,
      Math.abs(ad - (b * b) / c),
      Math.abs(h - (a * b) / c),
      Math.abs(dist(A, C) - b)
    );

    // Page typo check: page writes b^2/2 instead of b^2/c for AD and in r2.
    const pageTypoAD = (b * b) / 2;
    const pageTypoR2 = (pageTypoAD + (a * b) / c - b) / 2;
    if (Math.abs(pageTypoAD - ad) > 1 && Math.abs(pageTypoR2 - r2) > 1) {
      pageTypoDisagreesCount++;
    }

    // Sides of BDC: ab/c, a^2/c, a.
    maxBdcSideErr = Math.max(
      maxBdcSideErr,
      Math.abs(h - (a * b) / c),
      Math.abs(bd - (a * a) / c),
      Math.abs(dist(B, C) - a)
    );

    // Inradius formulas (1) with corrected b^2/c.
    const f1 = (a + b - c) / 2;
    const f2Corrected = ((b * b) / c + (a * b) / c - b) / 2;
    const f2Scaled = (b / c) * f1;
    const f3 = ((a * b) / c + (a * a) / c - a) / 2;
    const f3Scaled = (a / c) * f1;
    maxFormulaErr = Math.max(
      maxFormulaErr,
      Math.abs(r1 - f1),
      Math.abs(r2 - f2Corrected),
      Math.abs(r2 - f2Scaled),
      Math.abs(r3 - f3),
      Math.abs(r3 - f3Scaled)
    );

    // Algebraic sum chain (2).
    const step1 = ((a + b - c) * (a + b + c)) / (2 * c);
    const step2 = ((a + b) * (a + b) - c * c) / (2 * c);
    const step3 = (a * a + b * b - c * c + 2 * a * b) / (2 * c);
    const step4 = (a * b) / c;
    maxChainErr = Math.max(
      maxChainErr,
      Math.abs(sum - step1),
      Math.abs(step1 - step2),
      Math.abs(step2 - step3),
      Math.abs(step3 - step4),
      Math.abs(step4 - h)
    );

    // Area relation: 2S = ab = ch.
    const area2 = Math.abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x));
    maxAreaErr = Math.max(maxAreaErr, Math.abs(area2 - a * b), Math.abs(area2 - c * h));

    // Tangency of all three incircles to all three sides and vertical radius feet L, R, I.
    maxTangencyErr = Math.max(
      maxTangencyErr,
      Math.abs(pointToLineDist(circleI.center, A, B) - r1),
      Math.abs(pointToLineDist(circleI.center, B, C) - r1),
      Math.abs(pointToLineDist(circleI.center, C, A) - r1),
      Math.abs(pointToLineDist(circleL.center, A, D) - r2),
      Math.abs(pointToLineDist(circleL.center, D, C) - r2),
      Math.abs(pointToLineDist(circleL.center, C, A) - r2),
      Math.abs(pointToLineDist(circleR.center, B, D) - r3),
      Math.abs(pointToLineDist(circleR.center, D, C) - r3),
      Math.abs(pointToLineDist(circleR.center, C, B) - r3),
      Math.abs(dist(circleI.center, I) - r1),
      Math.abs(dist(circleL.center, L) - r2),
      Math.abs(dist(circleR.center, R) - r3)
    );

    // ShowBars comparison: stacked bar top matches altitude bar top C.y.
    maxBarErr = Math.max(maxBarErr, Math.abs(bars.right.y1 - bars.altitude.y1));
  }

  check(`right angle at C and CD ⊥ AB across ${angles.length} positions (max err ${maxRightAngleErr.toExponential(2)})`,
    maxRightAngleErr < 1e-8);
  check(`independent angle-bisector incircle matches applet GetIncircle (max err ${maxIncircleErr.toExponential(2)})`,
    maxIncircleErr < eps);
  check(`Sangaku identity r1 + r2 + r3 = CD across ${angles.length} positions (max err ${maxSumErr.toExponential(2)})`,
    maxSumErr < eps);
  check(`triangles ABC, ADC, BDC are similar with ratios b/c and a/c (max err ${maxSimilarityErr.toExponential(2)})`,
    maxSimilarityErr < eps);
  check(`sides of ADC are b^2/c, ab/c, b (max err ${maxAdcSideErr.toExponential(2)})`,
    maxAdcSideErr < eps);
  equal(`page typo b^2/2 (instead of b^2/c) disagrees with AD and r2 on every non-c=2 triangle`,
    pageTypoDisagreesCount, angles.length);
  check(`sides of BDC are ab/c, a^2/c, a (max err ${maxBdcSideErr.toExponential(2)})`,
    maxBdcSideErr < eps);
  check(`inradius formulas (1) match computed r1, r2, r3 (max err ${maxFormulaErr.toExponential(2)})`,
    maxFormulaErr < eps);
  check(`algebraic sum chain (2) equals ab/c = h (max err ${maxChainErr.toExponential(2)})`,
    maxChainErr < eps);
  check(`area identity 2S = ab = ch (max err ${maxAreaErr.toExponential(2)})`,
    maxAreaErr < 1e-7);
  check(`all three incircles are tangent to all three sides and feet L, R, I (max err ${maxTangencyErr.toExponential(2)})`,
    maxTangencyErr < eps);
  check(`ShowBars stacked height matches altitude CD (max err ${maxBarErr.toExponential(2)})`,
    maxBarErr < eps);
}

/* --------------------- 4. classic Pythagorean triples & converse check */

{
  // Exact Pythagorean triples (a, b, c) -> r1, r2, r3, h.
  const triples = [
    [3, 4, 5],
    [5, 12, 13],
    [8, 15, 17],
    [7, 24, 25],
  ];
  let maxTripleErr = 0;
  for (const [a, b, c] of triples) {
    const r1 = (a + b - c) / 2;
    const r2 = (b / c) * r1;
    const r3 = (a / c) * r1;
    const h = (a * b) / c;
    maxTripleErr = Math.max(maxTripleErr, Math.abs(r1 + r2 + r3 - h));
  }
  check(`exact Pythagorean triples satisfy r1 + r2 + r3 = ab/c (max err ${maxTripleErr.toExponential(2)})`,
    maxTripleErr < eps);

  // Converse of Pythagorean theorem: ((a+b-c)(a+b+c))/(2c) - ab/c = (a^2 + b^2 - c^2)/(2c).
  // So for non-right triangles (a^2 + b^2 != c^2), the algebraic sum != ab/c.
  const nonRight = [[3, 4, 6], [5, 5, 5], [7, 8, 9]];
  check("Pythagorean converse: non-right (a,b,c) gives (a+b-c)(a+b+c)/(2c) != ab/c",
    nonRight.every(([a, b, c]) => {
      const lhs = ((a + b - c) * (a + b + c)) / (2 * c);
      const rhs = (a * b) / c;
      const diff = (a * a + b * b - c * c) / (2 * c);
      return Math.abs(lhs - rhs - diff) < eps && Math.abs(lhs - rhs) > 0.1;
    }));
}

done("three-incircles-in-right-triangle");
