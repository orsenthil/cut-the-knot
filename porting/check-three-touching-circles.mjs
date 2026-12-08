#!/usr/bin/env node
// Logic checks for Three Touching Circles (ThreeTouchingCirclesCore).
// Independent second transcription + exhaustive verification of every page claim.

import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(
  new URL("../three-touching-circles/three-touching-circles-core.js", import.meta.url),
  "utf8"
);
const Core = new Function(src + "; return ThreeTouchingCirclesCore;")();

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("  ok:", name);
}

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const crossVec = (u, v) => u.x * v.y - u.y * v.x;
const vec = (a, b) => ({ x: b.x - a.x, y: b.y - a.y });

/**
 * Independent second transcription of ThreeTouchingCirclesCanvas.Compute().
 * Uses direct foot-reflection on S3 instead of quadratic line-circle intersection:
 * since A is on circle (Q, r3), the other intersection of line AC with S3 is
 * the reflection of A across the foot of Q on line AC.
 */
function referenceCompute(O, P, Q, externally) {
  const d12 = dist(O, P);
  const d23 = dist(P, Q);
  const d31 = dist(Q, O);
  const s = (d12 + d23 + d31) / 2;
  const r3 = externally ? s - d12 : s;
  const r1 = externally ? s - d23 : r3 - d31;
  const r2 = externally ? s - d31 : r3 - d23;

  const mix = (p1, p2, t) => ({
    x: t * p1.x + (1 - t) * p2.x,
    y: t * p1.y + (1 - t) * p2.y,
  });

  const C = mix(O, P, r2 / d12);
  const B = mix(O, Q, r3 / d31);
  const A = mix(P, Q, r3 / d23);

  const secondHit = (onCircle, otherPt) => {
    const dx = otherPt.x - onCircle.x;
    const dy = otherPt.y - onCircle.y;
    const len2 = dx * dx + dy * dy;
    const t = ((Q.x - onCircle.x) * dx + (Q.y - onCircle.y) * dy) / len2;
    return {
      x: onCircle.x + 2 * t * dx,
      y: onCircle.y + 2 * t * dy,
    };
  };

  const D = secondHit(A, C);
  const E = secondHit(B, C);
  return { r1, r2, r3, A, B, C, D, E };
}

// Deterministic PRNG for reproducible test triangles.
function makeRng(seed) {
  let x = seed >>> 0;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

const rng = makeRng(0x3c12c1e);
const triangles = [];
while (triangles.length < 200) {
  const O = { x: 20 + rng() * 360, y: 20 + rng() * 300 };
  const P = { x: 20 + rng() * 360, y: 20 + rng() * 300 };
  const Q = { x: 20 + rng() * 360, y: 20 + rng() * 300 };
  const area2 = Math.abs(cross(O, P, Q));
  if (dist(O, P) > 15 && dist(P, Q) > 15 && dist(Q, O) > 15 && area2 > 400) {
    triangles.push([O, P, Q]);
  }
}

console.log("Checking ThreeTouchingCirclesCore...");

check("1. default state matches applet defaults and computes validly", () => {
  const s = Core.start();
  assert.equal(s.externally, true);
  assert.equal(s.showNames, true);
  assert.equal(s.showStatement, false);
  assert.equal(s.showHint, false);
  const g = Core.compute(s);
  assert.equal(g.valid, true);
  assert.ok(g.circles.S1.radius > 10);
  assert.ok(g.circles.S2.radius > 10);
  assert.ok(g.circles.S3.radius > 10);
});

check("2. pairwise external tangency holds across 200 triangles", () => {
  for (const centers of triangles) {
    const g = Core.compute({ ...Core.start(), centers, externally: true });
    assert.equal(g.valid, true);
    const { S1, S2, S3 } = g.circles;
    assert.ok(Math.abs(dist(g.O, g.P) - (S1.radius + S2.radius)) < 1e-8);
    assert.ok(Math.abs(dist(g.P, g.Q) - (S2.radius + S3.radius)) < 1e-8);
    assert.ok(Math.abs(dist(g.Q, g.O) - (S3.radius + S1.radius)) < 1e-8);
    assert.ok(Math.abs(dist(g.C, g.O) - S1.radius) < 1e-8);
    assert.ok(Math.abs(dist(g.C, g.P) - S2.radius) < 1e-8);
    assert.ok(Math.abs(dist(g.B, g.O) - S1.radius) < 1e-8);
    assert.ok(Math.abs(dist(g.B, g.Q) - S3.radius) < 1e-8);
    assert.ok(Math.abs(dist(g.A, g.P) - S2.radius) < 1e-8);
    assert.ok(Math.abs(dist(g.A, g.Q) - S3.radius) < 1e-8);
  }
});

check("3. pairwise internal tangency (S1, S2 inside S3) holds across 200 triangles", () => {
  for (const centers of triangles) {
    const g = Core.compute({ ...Core.start(), centers, externally: false });
    assert.equal(g.valid, true);
    const { S1, S2, S3 } = g.circles;
    assert.ok(Math.abs(dist(g.O, g.P) - (S1.radius + S2.radius)) < 1e-8);
    assert.ok(Math.abs(dist(g.Q, g.O) - (S3.radius - S1.radius)) < 1e-8);
    assert.ok(Math.abs(dist(g.P, g.Q) - (S3.radius - S2.radius)) < 1e-8);
    assert.ok(Math.abs(dist(g.C, g.O) - S1.radius) < 1e-8);
    assert.ok(Math.abs(dist(g.C, g.P) - S2.radius) < 1e-8);
    assert.ok(Math.abs(dist(g.B, g.O) - S1.radius) < 1e-8);
    assert.ok(Math.abs(dist(g.B, g.Q) - S3.radius) < 1e-8);
    assert.ok(Math.abs(dist(g.A, g.P) - S2.radius) < 1e-8);
    assert.ok(Math.abs(dist(g.A, g.Q) - S3.radius) < 1e-8);
  }
});

check("4. independent second transcription agrees across 200 triangles in both modes", () => {
  for (const externally of [true, false]) {
    for (const centers of triangles) {
      const g = Core.compute({ ...Core.start(), centers, externally });
      const ref = referenceCompute(centers[0], centers[1], centers[2], externally);
      assert.ok(Math.abs(g.circles.S1.radius - ref.r1) < 1e-8);
      assert.ok(Math.abs(g.circles.S2.radius - ref.r2) < 1e-8);
      assert.ok(Math.abs(g.circles.S3.radius - ref.r3) < 1e-8);
      assert.ok(dist(g.A, ref.A) < 1e-8);
      assert.ok(dist(g.B, ref.B) < 1e-8);
      assert.ok(dist(g.C, ref.C) < 1e-8);
      assert.ok(dist(g.D, ref.D) < 1e-7);
      assert.ok(dist(g.E, ref.E) < 1e-7);
    }
  }
});

check("5. page claim: O-C-P, O-B-Q, P-A-Q are collinear in both modes", () => {
  for (const externally of [true, false]) {
    for (const centers of triangles) {
      const g = Core.compute({ ...Core.start(), centers, externally });
      assert.ok(Math.abs(cross(g.O, g.C, g.P)) < 1e-6);
      assert.ok(Math.abs(cross(g.O, g.B, g.Q)) < 1e-6);
      assert.ok(Math.abs(cross(g.P, g.A, g.Q)) < 1e-6);
    }
  }
});

check("6. page claim: D is second hit of AC with S3, E is second hit of BC with S3", () => {
  for (const externally of [true, false]) {
    for (const centers of triangles) {
      const g = Core.compute({ ...Core.start(), centers, externally });
      const r3 = g.circles.S3.radius;
      assert.ok(Math.abs(dist(g.D, g.Q) - r3) < 1e-7);
      assert.ok(Math.abs(dist(g.E, g.Q) - r3) < 1e-7);
      assert.ok(Math.abs(cross(g.A, g.C, g.D)) < 1e-6);
      assert.ok(Math.abs(cross(g.B, g.C, g.E)) < 1e-6);
      assert.ok(dist(g.D, g.A) > 1e-4);
      assert.ok(dist(g.E, g.B) > 1e-4);
    }
  }
});

check("7. page claim: CP || DQ and CO || EQ across 200 triangles in both modes", () => {
  for (const externally of [true, false]) {
    for (const centers of triangles) {
      const g = Core.compute({ ...Core.start(), centers, externally });
      const cp = vec(g.C, g.P);
      const dq = vec(g.D, g.Q);
      const co = vec(g.C, g.O);
      const eq = vec(g.E, g.Q);
      const sin1 = Math.abs(crossVec(cp, dq)) / (Math.hypot(cp.x, cp.y) * Math.hypot(dq.x, dq.y));
      const sin2 = Math.abs(crossVec(co, eq)) / (Math.hypot(co.x, co.y) * Math.hypot(eq.x, eq.y));
      assert.ok(sin1 < 1e-8, `CP not parallel to DQ: sin=${sin1}`);
      assert.ok(sin2 < 1e-8, `CO not parallel to EQ: sin=${sin2}`);
    }
  }
});

check("8. ShowHint angle equalities: ∠OCB = ∠QEB and ∠PCA = ∠QDA in both modes", () => {
  for (const externally of [true, false]) {
    for (const centers of triangles) {
      const g = Core.compute({ ...Core.start(), centers, externally });
      assert.ok(Math.abs(g.angles.ocb - g.angles.qeb) < 1e-6);
      assert.ok(Math.abs(g.angles.pca - g.angles.qda) < 1e-6);
    }
  }
});

check("9. main theorem: D, Q, E are collinear, Q is midpoint of DE, |DE| = 2*r3, DE || OP", () => {
  for (const externally of [true, false]) {
    for (const centers of triangles) {
      const g = Core.compute({ ...Core.start(), centers, externally });
      const r3 = g.circles.S3.radius;
      assert.ok(g.metrics.distQtoDE < 1e-7, `distQtoDE=${g.metrics.distQtoDE}`);
      assert.ok(Math.abs(g.metrics.lengthDE - 2 * r3) < 1e-7);
      const mid = { x: (g.D.x + g.E.x) / 2, y: (g.D.y + g.E.y) / 2 };
      assert.ok(dist(mid, g.Q) < 1e-7);
      assert.ok(g.metrics.parallelErrorDeg < 1e-5);
    }
  }
});

check("10. degenerate cases: coincident centers and collinear collapse", () => {
  // Too close: Q within 1.5 of O
  const close = Core.compute({
    ...Core.start(),
    centers: [{ x: 100, y: 100 }, { x: 240, y: 120 }, { x: 101, y: 100 }],
    externally: true,
  });
  assert.equal(close.valid, false);
  assert.equal(close.reason, "too-close");

  // Collinear in external mode: Q between O and P -> r3 = 0
  const colExt = Core.compute({
    ...Core.start(),
    centers: [{ x: 100, y: 150 }, { x: 300, y: 150 }, { x: 200, y: 150 }],
    externally: true,
  });
  assert.equal(colExt.valid, false);
  assert.equal(colExt.reason, "collinear");

  // Collinear in internal mode: O between P and Q -> r2 = 0
  const colIntBad = Core.compute({
    ...Core.start(),
    centers: [{ x: 200, y: 150 }, { x: 300, y: 150 }, { x: 100, y: 150 }],
    externally: false,
  });
  assert.equal(colIntBad.valid, false);
  assert.equal(colIntBad.reason, "collinear");

  // Collinear in internal mode: Q between O and P -> all 3 radii positive, DE is still a diameter!
  const colIntOk = Core.compute({
    ...Core.start(),
    centers: [{ x: 100, y: 150 }, { x: 300, y: 150 }, { x: 180, y: 150 }],
    externally: false,
  });
  assert.equal(colIntOk.valid, true);
  assert.ok(colIntOk.metrics.distQtoDE < 1e-7);
  assert.ok(Math.abs(colIntOk.metrics.lengthDE - 2 * colIntOk.circles.S3.radius) < 1e-7);
});

check("11. state transitions clamp coordinates and stay immutable", () => {
  const s0 = Core.start();
  const s1 = Core.withCenter(s0, "O", { x: -50, y: 999 });
  assert.equal(s1.centers[0].x, Core.BOARD.margin);
  assert.equal(s1.centers[0].y, Core.BOARD.height - Core.BOARD.margin);
  assert.equal(s0.centers[0].x, Core.DEFAULT_CENTERS[0].x);

  const s2 = Core.withMode(s1, false);
  assert.equal(s2.externally, false);
  assert.equal(s1.externally, true);

  const s3 = Core.withFlag(s2, "showStatement", true);
  assert.equal(s3.showStatement, true);
  assert.equal(s2.showStatement, false);

  const s4 = Core.withFlag(s3, "unknownFlag", true);
  assert.equal(s4, s3);
});

check("12. original 400x300 applet initial centers satisfy all claims in both modes", () => {
  const appletCenters = [
    { x: 133, y: 100 },
    { x: 240, y: 120 },
    { x: 200, y: 200 },
  ];
  for (const externally of [true, false]) {
    const g = Core.compute({ ...Core.start(), centers: appletCenters, externally });
    assert.equal(g.valid, true);
    assert.ok(g.metrics.distQtoDE < 1e-7);
    assert.ok(Math.abs(g.metrics.lengthDE - 2 * g.circles.S3.radius) < 1e-7);
    assert.ok(Math.abs(g.angles.ocb - g.angles.qeb) < 1e-6);
    assert.ok(Math.abs(g.angles.pca - g.angles.qda) < 1e-6);
  }
});

console.log(`All ${passed} checks passed.`);
