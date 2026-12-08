"use strict";

/*
 * Logic verification for ToothpickConstructionCore against an independent
 * transcription of ToothpickConstructionCanvas.Compute() and analytic polar
 * geometry, checking every claim made on the cut-the-knot page.
 *
 * Run with: node porting/check-toothpick-construction.mjs
 */

import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const coreSrc = fs.readFileSync(
  path.resolve("toothpick-construction/toothpick-construction-core.js"),
  "utf8"
);
const Core = new Function(coreSrc + "; return ToothpickConstructionCore;")();

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;

/**
 * Independent analytic reference for the applet's construction.
 * Given signed displacement s = C.x - A.x (with 0 < |s| < 2R and s != R):
 *   cos(theta) = s / (2R), theta in (0, pi).
 *   E = A + R (cos(theta), +sin(theta))   (below AB, larger y)
 *   D = A + R (cos(theta), -sin(theta))   (above AB, smaller y)
 * Rotating E by -60 deg, -120 deg, -180 deg around A gives F, G, H.
 * Rotating D by -60 deg around A gives I.
 * Line GH and line DI are mirror images across x = A.x and meet at
 *   J = (A.x, A.y - (R * sqrt(3) / 2) / cos(pi/3 - theta)).
 */
function independentCompute(coefC) {
  const width = 400, height = 300;
  const R = Math.min(width, height) / 2.5;
  const A = { x: (width - 0.9 * R) / 2, y: height / 1.8 };
  const B = { x: A.x + R, y: A.y };
  const C = { x: coefC * A.x + (1 - coefC) * B.x, y: A.y };
  const s = C.x - A.x;
  if (Math.abs(s) < 2.0 || Math.abs(C.x - B.x) < 2.0 || Math.abs(s) >= 2 * R) {
    return { valid: false };
  }
  const theta = Math.acos(s / (2 * R)); // in (0, pi)
  const polar = (ang) => ({ x: A.x + R * Math.cos(ang), y: A.y + R * Math.sin(ang) });
  const E = polar(theta);
  const D = polar(-theta);
  const F = polar(theta - Math.PI / 3);
  const G = polar(theta - (2 * Math.PI) / 3);
  const H = polar(theta - Math.PI);
  const I = polar(-theta - Math.PI / 3);
  const denom = Math.cos(Math.PI / 3 - theta);
  if (Math.abs(denom) < 1e-9) return { valid: false };
  const J = { x: A.x, y: A.y - (R * Math.sqrt(3) / 2) / denom };
  const K = { x: A.x, y: A.y - R };
  const L = { x: A.x + R, y: A.y - R };
  return { valid: true, A, B, C, D, E, F, G, H, I, J, K, L, R, theta };
}

// 1. Applet initial geometry matches ToothpickConstructionCanvas.init()
check("initial layout matches applet init()", () => {
  const s = Core.start();
  const g = Core.compute(s);
  assert.equal(g.valid, true);
  assert.ok(near(g.radius, 120));
  assert.ok(near(g.A.x, 146));
  assert.ok(near(g.A.y, 300 / 1.8));
  assert.ok(near(g.B.x, 266));
  assert.ok(near(g.B.y, 300 / 1.8));
  assert.ok(near(g.coefC, 0.7));
  // C = 0.7*A + 0.3*B = A + 0.3*(B - A) = (182, 166.6667)
  assert.ok(near(g.C.x, 182));
  assert.ok(near(g.C.y, g.A.y));
});

// 2. Core agrees with independent analytic transcription across 200 positions of C
check("matches independent analytic construction across entire line AB", () => {
  for (let i = -95; i <= 210; i++) {
    const coefC = i / 100; // C.x from B.x + 0.95*R down to B.x - 2.10*R
    const g = Core.compute(Core.withCoef(Core.start(), coefC));
    const ref = independentCompute(coefC);
    assert.equal(g.valid, ref.valid, `validity mismatch at coefC=${coefC}`);
    if (!g.valid) continue;
    for (const k of ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K", "L"]) {
      assert.ok(
        dist(g[k], ref[k]) < 1e-7,
        `point ${k} mismatch at coefC=${coefC}: got (${g[k].x},${g[k].y}) vs (${ref[k].x},${ref[k].y})`
      );
    }
  }
});

// 3. All 16 toothpicks have exact length R across all valid C
check("all 16 toothpicks have exact length R", () => {
  for (const coefC of [-0.9, -0.5, -0.1, 0.1, 0.3, 0.5, 0.7, 0.9, 1.2, 1.8, 2.5]) {
    const g = Core.compute(Core.withCoef(Core.start(), coefC));
    assert.equal(g.valid, true);
    assert.equal(g.toothpicks.length, 16);
    assert.equal(g.hintTicks.length, 14);
    for (const [p, q] of g.toothpicks) {
      assert.ok(near(dist(g[p], g[q]), g.radius), `toothpick ${p}${q} length mismatch at coefC=${coefC}`);
    }
  }
});

// 4. Four equilateral triangles AEF, AFG, AGH, ADI each have all three sides = R
check("triangles AEF, AFG, AGH, and ADI are equilateral of side R", () => {
  for (const coefC of [-0.6, 0.25, 0.7, 0.92, 1.5]) {
    const g = Core.compute(Core.withCoef(Core.start(), coefC));
    assert.equal(g.valid, true);
    for (const [p, q, r] of [["A", "E", "F"], ["A", "F", "G"], ["A", "G", "H"], ["A", "D", "I"]]) {
      assert.ok(near(dist(g[p], g[q]), g.radius));
      assert.ok(near(dist(g[q], g[r]), g.radius));
      assert.ok(near(dist(g[r], g[p]), g.radius));
    }
  }
});

// 5. Page claim: E, A, H form a straight line segment (angle EAH = 180 deg)
check("E, A, H are collinear with A the midpoint of EH", () => {
  for (const coefC of [-0.8, 0.2, 0.7, 0.95, 1.4]) {
    const g = Core.compute(Core.withCoef(Core.start(), coefC));
    assert.equal(g.valid, true);
    assert.ok(near(g.angles.EAH, 180, 1e-6));
    assert.ok(near((g.E.x + g.H.x) / 2, g.A.x));
    assert.ok(near((g.E.y + g.H.y) / 2, g.A.y));
  }
});

// 6. Page claim: angle CAD = angle CAE = alpha, and angle BAH = 180 - alpha for C on segment AB
check("angles CAD = CAE = BAD = alpha and BAH = 180 - alpha for C on AB", () => {
  for (let t = 5; t <= 95; t += 5) {
    const coefC = t / 100;
    const g = Core.compute(Core.withCoef(Core.start(), coefC));
    assert.equal(g.valid, true);
    assert.ok(near(g.angles.CAD, g.angles.CAE, 1e-6));
    assert.ok(near(g.angles.CAD, g.angles.BAD, 1e-6));
    assert.ok(near(g.angles.BAH, 180 - g.angles.CAD, 1e-6));
  }
});

// 7. Page claim: AH and AD are symmetric across the perpendicular to AB at A; angles HAJ = DAJ = 90 - alpha on AB
check("D & H and G & I are mirror pairs across x = A.x; HAJ = DAJ = 90 - alpha on AB", () => {
  for (let t = 5; t <= 95; t += 5) {
    const coefC = t / 100;
    const g = Core.compute(Core.withCoef(Core.start(), coefC));
    assert.equal(g.valid, true);
    assert.ok(near(g.D.x - g.A.x, -(g.H.x - g.A.x)));
    assert.ok(near(g.D.y, g.H.y));
    assert.ok(near(g.G.x - g.A.x, -(g.I.x - g.A.x)));
    assert.ok(near(g.G.y, g.I.y));
    const expected = 90 - g.angles.CAD;
    assert.ok(near(g.angles.DAJ, expected, 1e-6));
    assert.ok(near(g.angles.HAJ, expected, 1e-6));
  }
});

// 8. Main theorem: angle BAJ = angle BAK = 90 deg for ALL valid C on line AB
check("angle BAJ and angle BAK are always 90 degrees (independent of C)", () => {
  for (const coefC of [-0.95, -0.5, -0.1, 0.05, 0.3, 0.7, 0.95, 1.2, 2.0, 2.9]) {
    const g = Core.compute(Core.withCoef(Core.start(), coefC));
    assert.equal(g.valid, true);
    assert.ok(near(g.J.x, g.A.x, 1e-7), `J.x != A.x at coefC=${coefC}`);
    assert.ok(near(g.angles.BAJ, 90, 1e-6), `angle BAJ != 90 at coefC=${coefC}`);
    assert.ok(near(g.angles.BAK, 90, 1e-6), `angle BAK != 90 at coefC=${coefC}`);
  }
});

// 9. Page typo check: the page writes "angle BAI is right", which is FALSE (it meant BAJ / BAK)
check("page typo: angle BAI is NOT 90 deg on AB (it equals 60 + alpha in (120, 150))", () => {
  for (let t = 5; t <= 95; t += 10) {
    const g = Core.compute(Core.withCoef(Core.start(), t / 100));
    assert.equal(g.valid, true);
    const expectedBAI = 60 + g.angles.CAD;
    assert.ok(near(g.angles.BAI, expectedBAI, 1e-6));
    assert.ok(g.angles.BAI > 120 && g.angles.BAI < 150);
  }
});

// 10. For every C strictly inside segment AB, J lies strictly on toothpicks GH, DI, and AK
check("for C strictly inside AB, J lies on segments GH, DI, and AK (no extensions needed)", () => {
  for (let t = 5; t <= 95; t += 5) {
    const g = Core.compute(Core.withCoef(Core.start(), t / 100));
    assert.equal(g.valid, true);
    assert.equal(g.onSegmentAB, true);
    assert.equal(g.jOnSegments, true, `J left segments at t=${t}`);
    assert.equal(g.extraC, null);
    assert.equal(g.extraJ, null);
  }
});

// 11. BAKL is a square of side R
check("BAKL is a square of side R with four right angles", () => {
  const g = Core.compute(Core.start());
  assert.equal(g.valid, true);
  assert.ok(near(dist(g.A, g.B), g.radius));
  assert.ok(near(dist(g.B, g.L), g.radius));
  assert.ok(near(dist(g.L, g.K), g.radius));
  assert.ok(near(dist(g.K, g.A), g.radius));
  assert.ok(near(dist(g.A, g.L), g.radius * Math.SQRT2));
  assert.ok(near(dist(g.B, g.K), g.radius * Math.SQRT2));
});

// 12. Degenerate / NoDraw cases match the applet: C near A, C near B, |CA| >= 2R, and GH || DI
check("NoDraw triggers when C is within 2px of A or B, when |CA| >= 2R, or when GH || DI", () => {
  // Too close to A (coefC = 1)
  const nearA = Core.compute(Core.withCoef(Core.start(), 1.0));
  assert.equal(nearA.valid, false);
  assert.equal(nearA.reason, "too-close-A");

  // Too close to B (coefC = 0 -> G = D and I = H so GH and DI coincide)
  const nearB = Core.compute(Core.withCoef(Core.start(), 0.0));
  assert.equal(nearB.valid, false);
  assert.equal(nearB.reason, "too-close-B");

  // Too far from A (|CA| >= 2R -> coefC <= -1 or coefC >= 3)
  const tooFarRight = Core.compute(Core.withCoef(Core.start(), -1.05));
  assert.equal(tooFarRight.valid, false);
  assert.equal(tooFarRight.reason, "too-far-A");

  const tooFarLeft = Core.compute(Core.withCoef(Core.start(), 3.05));
  assert.equal(tooFarLeft.valid, false);
  assert.equal(tooFarLeft.reason, "too-far-A");

  // Parallel lines GH || DI when C is to the left of A at distance R * sqrt(3)
  const parallel = Core.compute(Core.withCoef(Core.start(), 1 + Math.sqrt(3)));
  assert.equal(parallel.valid, false);
  assert.equal(parallel.reason, "parallel");
});

// 13. Extra extension lines trigger when C is outside AB or J is outside AK
check("extraC and extraJ extension lines activate outside segments AB and AK", () => {
  // C to the left of A (coefC = 1.5) -> extraC = [C, A]
  const left = Core.compute(Core.withCoef(Core.start(), 1.5));
  assert.equal(left.valid, true);
  assert.ok(left.extraC !== null);
  assert.ok(near(left.extraC[1].x, left.A.x));

  // C far to the right of B (coefC = -0.85 -> alpha < 30 deg -> J above K)
  const farRight = Core.compute(Core.withCoef(Core.start(), -0.85));
  assert.equal(farRight.valid, true);
  assert.ok(farRight.extraC !== null);
  assert.ok(near(farRight.extraC[1].x, farRight.B.x));
  assert.ok(farRight.extraJ !== null);
  assert.ok(farRight.J.y < farRight.K.y);
});

// 14. Round-trip point <-> coefC and flag immutability
check("withPoint/coefFromPoint round-trip and withFlag immutability", () => {
  const s0 = Core.start();
  const p = Core.pointFromCoef(0.42);
  const s1 = Core.withPoint(s0, { x: p.x, y: p.y + 50 }); // y ignored, projected to AB
  assert.ok(near(s1.coefC, 0.42));
  assert.equal(s0.coefC, 0.7);
  const s2 = Core.withFlag(s1, "showHint", true);
  assert.equal(s2.showHint, true);
  assert.equal(s1.showHint, false);
});

console.log(`ok (${passed} checks)`);
