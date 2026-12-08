#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-circles-in-circular-segment/three-circles-in-circular-segment-core.js.
 *
 *   node porting/check-three-circles-in-circular-segment.mjs
 *
 * 1. State, circle-constrained dragging, horizontal chord mirroring (UpgradePoint),
 *    the two checkboxes (names, hint), JSON round-trip, and degenerate cases.
 * 2. Independent second transcription of the geometry:
 *    - Incenter by intersecting two angle bisectors, radius by Heron's formula
 *      (Area / s) rather than the applet's weighted-vertex + 3-foot average.
 *    - Circles P and Q by direct quadratic solution of the tangency equation
 *      (K.x + side*rho - O.x)^2 + (K.y - sgn*rho - O.y)^2 = (R - rho)^2.
 * 3. Honest verification of every claim on the cut-the-knot page across a dense
 *    grid of chords AB and vertices C, plus seeded random configurations:
 *    - When K lies on segment AB: both circles touch O(R) internally,
 *      r1 + r2 = 2r, I is the midpoint of PQ, W is the midpoint of ST, and
 *      ST = UV = 2r.
 *    - When K lies outside AB and C is across the horizontal diameter from AB:
 *      I is still the midpoint of PQ, one circle crosses AB and touches O(R)
 *      externally, and |r1 - r2| = 2r (signed sum = 2r) instead of r1 + r2 = 2r.
 *    - When K lies outside AB and C is between AB and the horizontal diameter:
 *      the applet's circles P and Q belong to the other intersection C' of CK
 *      with O(R), so the midpoint of PQ is I(ABC') rather than I(ABC).
 */

import { loadCore, check, equal, rng, done } from "./lib/load-core.mjs";

const Core = loadCore(
  "three-circles-in-circular-segment/three-circles-in-circular-segment-core.js",
  "ThreeCirclesInCircularSegmentCore"
);

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const closeNum = (label, a, b, tol) =>
  check(label, Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol, `${a} vs ${b}`);
const closePt = (label, a, b, tol) =>
  check(label, a && b && dist(a, b) <= tol, a && b ? `${JSON.stringify(a)} vs ${JSON.stringify(b)}` : "missing point");

/* ------------------------------------------------------------ 1. the state */

{
  const s = Core.start();
  const { center: O, radius: R, startAlpha } = Core.APPLET;
  equal("start: A is left end of horizontal diameter", s.A, { x: O.x - R, y: O.y });
  equal("start: B is right end of horizontal diameter", s.B, { x: O.x + R, y: O.y });
  closePt("start: C is at angle -3*PI/8", s.C, {
    x: O.x + R * Math.cos(startAlpha),
    y: O.y + R * Math.sin(startAlpha),
  }, 1e-12);
  equal("start: both checkboxes are off", [s.showNames, s.showHint], [false, false]);

  // Dragging A projects onto O(R) and mirrors B across x = O.x at the same y.
  const movedA = Core.withPoint(s, "A", { x: 50, y: 220 });
  closeNum("dragging A keeps A on O(R)", dist(movedA.A, O), R, 1e-9);
  closeNum("dragging A keeps B on O(R)", dist(movedA.B, O), R, 1e-9);
  closeNum("dragging A keeps AB horizontal", movedA.A.y, movedA.B.y, 1e-9);
  closeNum("dragging A mirrors B across vertical diameter", (movedA.A.x + movedA.B.x) / 2, O.x, 1e-9);
  equal("dragging A does not move C", movedA.C, s.C);

  // Dragging B mirrors A similarly.
  const movedB = Core.withPoint(s, "B", { x: 350, y: 100 });
  closeNum("dragging B keeps A and B horizontal", movedB.A.y, movedB.B.y, 1e-9);
  closeNum("dragging B mirrors A across vertical diameter", (movedB.A.x + movedB.B.x) / 2, O.x, 1e-9);

  // Dragging C projects onto O(R) without moving A or B.
  const movedC = Core.withPoint(s, "C", { x: 240, y: 10 });
  closeNum("dragging C keeps C on O(R)", dist(movedC.C, O), R, 1e-9);
  equal("dragging C leaves A and B unchanged", [movedC.A, movedC.B], [s.A, s.B]);

  // Unknown points and flags are refused.
  check("unknown point name is refused", Core.withPoint(s, "D", { x: 0, y: 0 }) === s);
  const flagged = Core.withFlag(Core.withFlag(s, "showNames", true), "showHint", true);
  equal("flags turn on independently", [flagged.showNames, flagged.showHint], [true, true]);
  check("unknown flag is refused", Core.withFlag(s, "showOther", true) === s);

  // JSON round-trip.
  const restored = JSON.parse(JSON.stringify(movedA));
  const g1 = Core.compute(movedA), g2 = Core.compute(restored);
  closePt("JSON round-trip preserves P", g1.circleL.center, g2.circleL.center, 1e-12);
  closePt("JSON round-trip preserves Q", g1.circleR.center, g2.circleR.center, 1e-12);

  // Degenerate case: C coincides with A.
  const degen = Core.compute({ ...s, C: { ...s.A } });
  check("coincident vertices produce degenerate result", degen.degenerate === true && degen.incircle === null);

  // Degenerate case: A and B collapse at top of circle.
  const collapsedAB = Core.compute(Core.withPoint(s, "A", { x: O.x, y: O.y - R }));
  check("collapsed chord AB produces degenerate result", collapsedAB.degenerate === true);
}

/* ---------------------------------- 2. independent transcription of Compute */

function lineIntersect2(p, q, r, s) {
  const a1 = q.x - p.x, b1 = r.x - s.x, c1 = r.x - p.x;
  const a2 = q.y - p.y, b2 = r.y - s.y, c2 = r.y - p.y;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1e-12) return null;
  const t = (c1 * b2 - c2 * b1) / det;
  return { x: p.x + a1 * t, y: p.y + a2 * t };
}

/** Independent incircle: angle-bisector intersection + Heron's formula r = Area / s. */
function incircle2(A, B, C) {
  const a = dist(B, C), b = dist(A, C), c = dist(A, B);
  const s = (a + b + c) / 2;
  const area = Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
  if (area < 1e-9) return null;
  // Angle bisector from A meets BC at (b*B + c*C) / (b + c); from B meets AC at (a*A + c*C) / (a + c).
  const dA = { x: (b * B.x + c * C.x) / (b + c), y: (b * B.y + c * C.y) / (b + c) };
  const dB = { x: (a * A.x + c * C.x) / (a + c), y: (a * A.y + c * C.y) / (a + c) };
  const center = lineIntersect2(A, dA, B, dB);
  if (!center) return null;
  return { center, radius: area / s };
}

/**
 * Independent tangent circle: solve
 *   (dx + side * rho)^2 + (dy - sgn * rho)^2 = (R - rho)^2
 * directly as A*rho^2 + B*rho + C = 0 where A = 1.
 */
function mongrel2(K, C, O, R, side) {
  const dx = K.x - O.x;
  const dy = K.y - O.y;
  const sgn = C.y < K.y ? 1 : -1;
  // Expand: dx^2 + 2*side*dx*rho + rho^2 + dy^2 - 2*sgn*dy*rho + rho^2 = R^2 - 2*R*rho + rho^2
  // => rho^2 + 2*(side*dx - sgn*dy + R)*rho + (dx^2 + dy^2 - R^2) = 0
  const B = 2 * (side * dx - sgn * dy + R);
  const Ccoef = dx * dx + dy * dy - R * R;
  const disc = B * B - 4 * Ccoef;
  if (disc < 0) return null;
  const rho = (-B + Math.sqrt(disc)) / 2;
  return {
    center: { x: K.x + side * rho, y: K.y - sgn * rho },
    radius: Math.abs(rho),
    signedRadius: rho,
  };
}

/* ------------------------------------------- 3. exhaustive grid + page claims */

const { center: O, radius: R } = Core.APPLET;
const configs = [];

// Dense grid of chord angles and vertex C angles.
for (let aDeg = 105; aDeg <= 255; aDeg += 15) {
  const tA = (aDeg * Math.PI) / 180;
  const A = { x: O.x + R * Math.cos(tA), y: O.y + R * Math.sin(tA) };
  const B = { x: 2 * O.x - A.x, y: A.y };
  for (let cDeg = -175; cDeg <= 175; cDeg += 10) {
    const tC = (cDeg * Math.PI) / 180;
    const C = { x: O.x + R * Math.cos(tC), y: O.y + R * Math.sin(tC) };
    if (Math.abs(C.y - A.y) < 1e-2 || dist(C, A) < 1e-2 || dist(C, B) < 1e-2) continue;
    configs.push({ A, B, C });
  }
}

// Seeded random configurations on O(R).
const next = rng(2026);
for (let i = 0; i < 200; i++) {
  const tA = Math.PI * 0.58 + next() * Math.PI * 0.84;
  const tC = -Math.PI + next() * 2 * Math.PI;
  const A = { x: O.x + R * Math.cos(tA), y: O.y + R * Math.sin(tA) };
  const B = { x: 2 * O.x - A.x, y: A.y };
  const C = { x: O.x + R * Math.cos(tC), y: O.y + R * Math.sin(tC) };
  if (Math.abs(C.y - A.y) < 0.5 || dist(C, A) < 1 || dist(C, B) < 1) continue;
  configs.push({ A, B, C });
}

let insideCount = 0;
let outFarCount = 0;
let outNearCount = 0;
let maxCoreDiff = 0;
let maxInsideSumErr = 0;
let maxInsideMidErr = 0;
let maxOutFarSignedErr = 0;
let maxOutFarMidErr = 0;
let maxOutNearReflectedErr = 0;
let minOutNearDirectErr = Infinity;
let maxTangencyErr = 0;

for (let i = 0; i < configs.length; i++) {
  const { A, B, C } = configs[i];
  const g = Core.compute({ A, B, C, showNames: false, showHint: false });
  if (g.degenerate) continue;

  const refI = incircle2(A, B, C);
  const refL = mongrel2(g.K, C, O, R, -1);
  const refR = mongrel2(g.K, C, O, R, 1);

  // Compare core against independent transcription.
  maxCoreDiff = Math.max(
    maxCoreDiff,
    dist(g.incircle.center, refI.center),
    Math.abs(g.incircle.radius - refI.radius),
    dist(g.circleL.center, refL.center),
    Math.abs(g.circleL.radius - refL.radius),
    dist(g.circleR.center, refR.center),
    Math.abs(g.circleR.radius - refR.radius)
  );

  // Check tangencies of P(r1) and Q(r2) to CK, AB, and O(R).
  for (const circ of [g.circleL, g.circleR]) {
    const errCK = Math.abs(Math.abs(circ.center.x - g.K.x) - circ.radius);
    const errAB = Math.abs(Math.abs(circ.center.y - A.y) - circ.radius);
    const targetDist = circ.signedRadius >= 0 ? R - circ.radius : R + circ.radius;
    const errO = Math.abs(dist(circ.center, O) - targetDist);
    maxTangencyErr = Math.max(maxTangencyErr, errCK, errAB, errO);
  }

  if (g.kInside) {
    insideCount++;
    maxInsideSumErr = Math.max(maxInsideSumErr, Math.abs(g.sumRadii - 2 * g.incircle.radius));
    maxInsideMidErr = Math.max(maxInsideMidErr, g.midpointError);
    // Also check hint properties: W is midpoint of ST and ST = UV = 2r.
    const errW = dist(g.W, { x: (g.S.x + g.T.x) / 2, y: (g.S.y + g.T.y) / 2 });
    const errST = Math.abs(dist(g.S, g.T) - dist(g.U, g.V));
    maxInsideMidErr = Math.max(maxInsideMidErr, errW, errST);
  } else if (!g.sameSideOfDiam) {
    outFarCount++;
    maxOutFarMidErr = Math.max(maxOutFarMidErr, g.midpointError);
    maxOutFarSignedErr = Math.max(
      maxOutFarSignedErr,
      Math.abs(g.signedSumRadii - 2 * g.incircle.radius),
      Math.abs(Math.abs(g.circleL.radius - g.circleR.radius) - 2 * g.incircle.radius)
    );
  } else {
    outNearCount++;
    minOutNearDirectErr = Math.min(minOutNearDirectErr, g.midpointError);
    // Reflect C across horizontal diameter y = O.y: C' is the other intersection of CK with O(R).
    const Cprime = { x: C.x, y: 2 * O.y - C.y };
    const refIprime = incircle2(A, B, Cprime);
    maxOutNearReflectedErr = Math.max(maxOutNearReflectedErr, dist(g.midPQ, refIprime.center));
  }
}

check(`core agrees with independent transcription across ${configs.length} cases`, maxCoreDiff < 1e-7, `maxDiff=${maxCoreDiff}`);
check("P(r1) and Q(r2) are tangent to CK, AB, and O(R) in every case", maxTangencyErr < 1e-7, `maxErr=${maxTangencyErr}`);

check(`K on segment AB: tested ${insideCount} triangles (>300)`, insideCount > 300);
check("K on segment AB: r1 + r2 = 2r (1901 Fukushima sangaku)", maxInsideSumErr < 1e-7, `maxErr=${maxInsideSumErr}`);
check("K on segment AB: I is midpoint of PQ, W is midpoint of ST, and ST = UV", maxInsideMidErr < 1e-7, `maxErr=${maxInsideMidErr}`);

check(`K outside AB (far arc): tested ${outFarCount} triangles (>100)`, outFarCount > 100);
check("K outside AB (far arc): I is still midpoint of PQ", maxOutFarMidErr < 1e-7, `maxErr=${maxOutFarMidErr}`);
check("K outside AB (far arc): |r1 - r2| = 2r (one circle touches O externally)", maxOutFarSignedErr < 1e-7, `maxErr=${maxOutFarSignedErr}`);

check(`K outside AB (near arc): tested ${outNearCount} triangles (>100)`, outNearCount > 100);
check("K outside AB (near arc): I(ABC) is NOT midpoint of PQ (caveat to page claim)", minOutNearDirectErr > 1e-2, `minErr=${minOutNearDirectErr}`);
check("K outside AB (near arc): midpoint of PQ is instead I(ABC') for reflected C'", maxOutNearReflectedErr < 1e-7, `maxErr=${maxOutNearReflectedErr}`);

/* ------------------------------------------- 4. special & starting positions */

{
  // Starting triangle (right triangle with AB as diameter, C at -3*PI/8).
  const g = Core.compute(Core.start());
  check("starting triangle has K inside AB and both circles internal", g.kInside && g.bothInternal);
  closeNum("starting triangle: r1 + r2 = 2r", g.sumRadii, 2 * g.incircle.radius, 1e-9);
  closePt("starting triangle: I is midpoint of PQ", g.midPQ, g.incircle.center, 1e-9);
  closeNum("starting triangle: touchL lies on O(R)", dist(g.touchL, O), R, 1e-9);
  closeNum("starting triangle: touchR lies on O(R)", dist(g.touchR, O), R, 1e-9);
  // Check that touchL lies on circleL and touchR lies on circleR.
  closeNum("starting triangle: touchL lies on P(r1)", dist(g.touchL, g.circleL.center), g.circleL.radius, 1e-9);
  closeNum("starting triangle: touchR lies on Q(r2)", dist(g.touchR, g.circleR.center), g.circleR.radius, 1e-9);

  // Symmetric isosceles triangle: C at top of circle (O.x, O.y - R).
  const sym = Core.compute(Core.withPoint(Core.start(), "C", { x: O.x, y: O.y - R }));
  closeNum("isosceles case: r1 = r2 = r", sym.circleL.radius, sym.incircle.radius, 1e-9);
  closeNum("isosceles case: r2 = r", sym.circleR.radius, sym.incircle.radius, 1e-9);
  check("isosceles case: W coincides with K so W label is suppressed", sym.showWName === false);
}

done("three-circles-in-circular-segment");
