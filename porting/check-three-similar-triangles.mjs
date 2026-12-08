// Logic check for three-similar-triangles/three-similar-triangles-core.js:
// transcribes ThreeSimilarTrianglesCanvas.FindApex directly from the bytecode
// and independently via complex similarity (Y = B + lambda(C - B),
// Z = X + conj(lambda)(Y - X)), then verifies every claim on the cut-the-knot
// page across a broad sweep of configurations.
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(
  new URL("../three-similar-triangles/three-similar-triangles-core.js", import.meta.url),
  "utf8"
);
const Core = new Function(src + "; return ThreeSimilarTrianglesCore;")();

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
}

const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const area2 = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/**
 * Independent complex-number transcription of the construction:
 *   lambda = (X - A) / (B - A)
 *   Y = B + lambda * (C - B)       (directly similar: ABX ~ BCY)
 *   Z = X + conj(lambda) * (Y - X) (oppositely similar: ABX ~ XYZ)
 */
function complexConstruct(A, B, C, X) {
  const bax = B.x - A.x, bay = B.y - A.y;
  const ab2 = bax * bax + bay * bay;
  if (ab2 < 1e-12) return null;
  const xax = X.x - A.x, xay = X.y - A.y;
  // lambda = (X - A) / (B - A)
  const re = (xax * bax + xay * bay) / ab2;
  const im = (xay * bax - xax * bay) / ab2;
  if (Math.abs(im) < 1e-9) return null;
  // Y = B + lambda * (C - B)
  const cbx = C.x - B.x, cby = C.y - B.y;
  const Y = {
    x: B.x + re * cbx - im * cby,
    y: B.y + re * cby + im * cbx,
  };
  // Z = X + conj(lambda) * (Y - X)
  const yxx = Y.x - X.x, yxy = Y.y - X.y;
  const Z = {
    x: X.x + re * yxx + im * yxy,
    y: X.y + re * yxy - im * yxx,
  };
  return { Y, Z, lambda: { re, im } };
}

/**
 * Direct transcription of GeoSDoub.ComputeSignedAngle + Rotate + Intersect
 * from the ThreeSimilarTrianglesCanvas.FindApex bytecode.
 */
function bytecodeFindApex(A, B, X, P, Q, dir) {
  if (dist(P, Q) < 0.1) return { x: P.x, y: P.y };
  if (dist(A, B) < 0.1) return null;
  const lawCosSigned = (o, p, q) => {
    const d1 = dist(o, p), d2 = dist(o, q), d3 = dist(p, q);
    const cosA = Math.max(-1, Math.min(1, (d1 * d1 + d2 * d2 - d3 * d3) / (2 * d1 * d2)));
    const orient = Math.sign(area2(o, p, q));
    return orient * Math.acos(cosA);
  };
  const a1 = lawCosSigned(A, B, X);
  const a2 = lawCosSigned(B, A, X);
  const rot = (o, p, theta, d) => {
    const c = Math.cos(theta), s = d * Math.sin(theta);
    const dx = p.x - o.x, dy = p.y - o.y;
    return { x: o.x + c * dx - s * dy, y: o.y + s * dx + c * dy };
  };
  const r1 = rot(P, Q, a1, dir);
  const r2 = rot(Q, P, a2, dir);
  const rx = r1.x - P.x, ry = r1.y - P.y;
  const sx = r2.x - Q.x, sy = r2.y - Q.y;
  const det = rx * sy - ry * sx;
  if (Math.abs(det) < 1e-9) return null;
  const t = ((Q.x - P.x) * sy - (Q.y - P.y) * sx) / det;
  return { x: P.x + rx * t, y: P.y + ry * t };
}

// Build a diverse suite of >100 configurations:
// A, B, C in all 6 orderings, X above/below, acute/right/obtuse/isosceles/equilateral,
// and multiple line heights.
const configs = [];
const lineYs = [60, 140, 214];
const abcSets = [
  [66, 166, 300],   // default order A < B < C
  [40, 200, 350],   // wide A < B < C
  [50, 90, 340],    // short AB, long BC
  [50, 280, 340],   // long AB, short BC
  [300, 166, 66],   // reversed C < B < A
  [166, 66, 300],   // B < A < C (B outside AC)
  [66, 300, 166],   // A < C < B (B outside AC)
  [120, 220, 170],  // C between A and B
  [240, 120, 340],  // B < A < C
];
const xOffsets = [
  [0.6, -0.7133],   // default scalene above
  [0.5, -0.8660254],// equilateral above
  [0.5, -0.4],      // obtuse isosceles above
  [0.0, -1.0],      // right isosceles above (at A)
  [1.0, -0.8],      // right triangle (at B)
  [-0.35, -0.65],   // obtuse at A
  [1.4, -0.55],     // obtuse at B
  [0.3, 0.7],       // X below the line
  [0.75, 0.5],      // X below, acute
  [-0.2, 0.9],      // X below, obtuse at A
  [0.5, -1.5],      // tall acute isosceles
  [0.2, -0.25],     // flat obtuse
];
for (const y of lineYs) {
  for (const [ax, bx, cx] of abcSets) {
    for (const [u, v] of xOffsets) {
      const ab = bx - ax;
      configs.push({
        A: { x: ax, y },
        B: { x: bx, y },
        C: { x: cx, y },
        X: { x: ax + u * ab, y: y + v * Math.abs(ab) },
      });
    }
  }
}

// 1. Exact start() coordinates matching ThreeSimilarTrianglesCanvas.init()
check("start() matches applet init() coordinates for 400x250", () => {
  const s = Core.start();
  assert.equal(Core.APPLET.width, 400);
  assert.equal(Core.APPLET.height, 250);
  assert.deepEqual(s.A, { x: 66, y: 214 });
  assert.deepEqual(s.B, { x: 166, y: 214 });
  assert.deepEqual(s.C, { x: 300, y: 214 });
  assert.ok(near(s.X.x, 126, 1e-12));
  assert.ok(near(s.X.y, 428 / 3, 1e-12));
  assert.equal(s.showNames, true);
  assert.equal(s.showHint, false);
});

// 2. Complex-number transcription agrees with Core.compute() across all configs
check("Core.compute() matches independent complex similarity across all configs", () => {
  assert.ok(configs.length >= 100, `expected >= 100 configs, got ${configs.length}`);
  for (const cfg of configs) {
    const g = Core.compute({ ...cfg, showNames: true, showHint: false });
    const ref = complexConstruct(cfg.A, cfg.B, cfg.C, cfg.X);
    assert.ok(g.valid && ref, "config should be valid");
    assert.ok(dist(g.Y, ref.Y) < 1e-7, `Y mismatch: ${dist(g.Y, ref.Y)}`);
    assert.ok(dist(g.Z, ref.Z) < 1e-7, `Z mismatch: ${dist(g.Z, ref.Z)}`);
  }
});

// 3. Bytecode GeoSDoub transcription agrees with Core.findApex() across all configs
check("Core.findApex() matches bytecode GeoSDoub transcription across all configs", () => {
  for (const cfg of configs) {
    const g = Core.compute({ ...cfg, showNames: true, showHint: false });
    const Y2 = bytecodeFindApex(cfg.A, cfg.B, cfg.X, cfg.B, cfg.C, 1);
    const Z2 = bytecodeFindApex(cfg.A, cfg.B, cfg.X, cfg.X, Y2, -1);
    assert.ok(Y2 && Z2);
    assert.ok(dist(g.Y, Y2) < 1e-7, `bytecode Y mismatch: ${dist(g.Y, Y2)}`);
    assert.ok(dist(g.Z, Z2) < 1e-7, `bytecode Z mismatch: ${dist(g.Z, Z2)}`);
  }
});

// 4. Page claim: Z is ALWAYS collinear with A, B, and C
check("Page claim: Z is always collinear with A, B, and C", () => {
  for (const cfg of configs) {
    const g = Core.compute({ ...cfg, showNames: true, showHint: false });
    assert.ok(g.valid);
    assert.ok(g.collinearError < 1e-7, `Z not on line ABC: |Z.y - A.y| = ${g.collinearError}`);
    assert.ok(Math.abs(area2(cfg.A, cfg.B, g.Z)) < 1e-5);
  }
});

// 5. Page claim: ABX and BCY are similarly oriented; XYZ has opposite orientation
check("Page claim: ABX and BCY share orientation; XYZ has opposite orientation", () => {
  for (const cfg of configs) {
    const g = Core.compute({ ...cfg, showNames: true, showHint: false });
    const o1 = Math.sign(area2(cfg.A, cfg.B, cfg.X));
    const o2 = Math.sign(area2(cfg.B, cfg.C, g.Y));
    const o3 = Math.sign(area2(cfg.X, g.Y, g.Z));
    assert.notEqual(o1, 0);
    assert.equal(o2, o1, "BCY must have the same orientation as ABX");
    assert.equal(o3, -o1, "XYZ must have the opposite orientation to ABX");
  }
});

// 6. Page claim: all three triangles ABX, BCY, XYZ are similar (matching angles & ratios)
check("Page claim: triangles ABX, BCY, XYZ have identical angles and side ratios", () => {
  for (const cfg of configs) {
    const g = Core.compute({ ...cfg, showNames: true, showHint: false });
    const { ABX, BCY, XYZ } = g.angles;
    for (let i = 0; i < 3; i++) {
      assert.ok(near(ABX[i], BCY[i], 1e-7), `angle ${i} ABX vs BCY`);
      assert.ok(near(ABX[i], XYZ[i], 1e-7), `angle ${i} ABX vs XYZ`);
    }
    const rAX = dist(cfg.A, cfg.X) / dist(cfg.A, cfg.B);
    const rBY = dist(cfg.B, g.Y) / dist(cfg.B, cfg.C);
    const rXZ = dist(cfg.X, g.Z) / dist(cfg.X, g.Y);
    assert.ok(near(rAX, rBY, 1e-7));
    assert.ok(near(rAX, rXZ, 1e-7));
    const rBX = dist(cfg.B, cfg.X) / dist(cfg.A, cfg.B);
    const rCY = dist(cfg.C, g.Y) / dist(cfg.B, cfg.C);
    const rYZ = dist(g.Y, g.Z) / dist(cfg.X, g.Y);
    assert.ok(near(rBX, rCY, 1e-7));
    assert.ok(near(rBX, rYZ, 1e-7));
  }
});

// 7. Page claim: quadrilateral BXYZ is cyclic
check("Page claim: B, X, Y, Z are always concyclic", () => {
  let checkedCount = 0;
  for (const cfg of configs) {
    const g = Core.compute({ ...cfg, showNames: true, showHint: false });
    if (!g.cyclicCircle) continue;
    const { center, radius } = g.cyclicCircle;
    const err = Math.abs(dist(center, g.Z) - radius);
    assert.ok(err < 1e-6, `Z off circumcircle(B,X,Y) by ${err}`);
    checkedCount++;
  }
  assert.ok(checkedCount >= 100);
});

// 8. Page proof step 1: XBY = 180 - ABX - CBY = XZY when B is between A and C;
//    when B is outside AC, X and Y lie on opposite sides of line ABC so
//    XBY = ABX + CBY = 180 - XZY (opposite angles sum to 180°, still cyclic).
check("Page proof step 1: angle XBY equals XZY (B between A,C) or 180 - XZY (B outside)", () => {
  let betweenCount = 0;
  let outsideCount = 0;
  for (const cfg of configs) {
    const g = Core.compute({ ...cfg, showNames: true, showHint: false });
    const abx = g.angles.ABX[1];
    const cby = g.angles.BCY[0];
    const xzy = g.angles.XYZ[2];
    const xby = g.angles.XBY;
    assert.ok(near(Math.PI - abx - cby, xzy, 1e-7), "180 - ABX - CBY always equals XZY");
    if (g.bBetweenAC) {
      assert.ok(near(xby, xzy, 1e-7), `when B is between A and C, XBY (${xby}) == XZY (${xzy})`);
      betweenCount++;
    } else {
      assert.ok(near(xby, abx + cby, 1e-7), "when B is outside AC, XBY == ABX + CBY");
      assert.ok(near(xby + xzy, Math.PI, 1e-7), "when B is outside AC, XBY + XZY == 180°");
      outsideCount++;
    }
  }
  assert.ok(betweenCount > 0 && outsideCount > 0);
});

// 9. Page proof step 2: YBZ = YXZ = YBC (same ray) or YBZ = 180 - YXZ = 180 - YBC (opposite ray)
check("Page proof step 2: YBZ matches YXZ and YBC (or supplement on opposite ray)", () => {
  let sameRay = 0;
  let oppRay = 0;
  for (const cfg of configs) {
    const g = Core.compute({ ...cfg, showNames: true, showHint: false });
    if (dist(cfg.B, g.Z) < 1e-6) continue;
    const ybz = Math.abs(Core.signedAngle(cfg.B, g.Y, g.Z));
    const yxz = g.angles.XYZ[0];
    const ybc = g.angles.BCY[0];
    assert.ok(near(yxz, ybc, 1e-7));
    const sameSide = (g.Z.x - cfg.B.x) * (cfg.C.x - cfg.B.x) > 0;
    if (sameSide) {
      assert.ok(near(ybz, yxz, 1e-7));
      sameRay++;
    } else {
      assert.ok(near(ybz, Math.PI - yxz, 1e-7));
      oppRay++;
    }
  }
  assert.ok(sameRay > 0 && oppRay > 0);
});

// 10. Closed-form affine formula for Z and special equilateral/isosceles cases
check("Closed-form position of Z and equilateral/isosceles specializations", () => {
  for (const cfg of configs) {
    const g = Core.compute({ ...cfg, showNames: true, showHint: false });
    const ref = complexConstruct(cfg.A, cfg.B, cfg.C, cfg.X);
    const { re, im } = ref.lambda;
    const mod2 = re * re + im * im;
    const expectedZx = cfg.A.x + (2 * re - mod2) * (cfg.B.x - cfg.A.x) + mod2 * (cfg.C.x - cfg.B.x);
    assert.ok(near(g.Z.x, expectedZx, 1e-7));
  }
  // Equilateral ABX: |lambda|^2 = 1, 2 Re(lambda) = 1 => Z.x = A.x + C.x - B.x
  const eq = {
    A: { x: 80, y: 200 },
    B: { x: 180, y: 200 },
    C: { x: 310, y: 200 },
    X: { x: 130, y: 200 - 50 * Math.sqrt(3) },
    showNames: true,
    showHint: false,
  };
  const geq = Core.compute(eq);
  assert.ok(near(geq.Z.x, eq.A.x + eq.C.x - eq.B.x, 1e-7));
  assert.ok(near(geq.Z.y, 200, 1e-7));
});

// 11. withPoint keeps A, B, C collinear (UpgradePointsV) and clamps to canvas
check("withPoint moves shared horizontal line for A/B/C and clamps inside canvas", () => {
  const s0 = Core.start();
  const s1 = Core.withPoint(s0, "B", { x: 210, y: 180 });
  assert.equal(s1.A.y, 180);
  assert.equal(s1.B.y, 180);
  assert.equal(s1.C.y, 180);
  assert.equal(s1.B.x, 210);
  assert.equal(s1.A.x, s0.A.x);
  assert.equal(s1.C.x, s0.C.x);
  assert.deepEqual(s1.X, s0.X);

  const s2 = Core.withPoint(s1, "X", { x: -50, y: 999 });
  assert.equal(s2.X.x, Core.APPLET.margin);
  assert.equal(s2.X.y, Core.APPLET.height - Core.APPLET.margin);
  assert.equal(s2.A.y, 180);
});

// 12. Degenerate configurations handled cleanly without NaN
check("Degenerate cases (X on line, A = B, B = C) handled cleanly", () => {
  const s0 = Core.start();
  // X on line ABC
  const flat = Core.compute(Core.withPoint(s0, "X", { x: 140, y: s0.A.y }));
  assert.equal(flat.valid, false);
  assert.equal(flat.reason, "X-on-line");

  // A coincident with B
  const abSame = Core.compute(Core.withPoint(s0, "A", { x: s0.B.x, y: s0.B.y }));
  assert.equal(abSame.valid, false);
  assert.equal(abSame.reason, "AB-coincident");

  // B coincident with C: FindApex(B, C) returns B, Z still lands on line ABC
  const bcSame = Core.compute(Core.withPoint(s0, "C", { x: s0.B.x, y: s0.B.y }));
  assert.equal(bcSame.valid, true);
  assert.ok(dist(bcSame.Y, bcSame.B) < 1e-9);
  assert.ok(bcSame.collinearError < 1e-7);
});

// 13. withFlag toggles showNames / showHint immutably
check("withFlag toggles showNames and showHint without mutating prior state", () => {
  const s0 = Core.start();
  const s1 = Core.withFlag(s0, "showHint", true);
  const s2 = Core.withFlag(s1, "showNames", false);
  const s3 = Core.withFlag(s2, "unknownFlag", true);
  assert.equal(s0.showHint, false);
  assert.equal(s1.showHint, true);
  assert.equal(s2.showNames, false);
  assert.deepEqual(s3, s2);
});

console.log(`check-three-similar-triangles: ${passed} checks passed (${configs.length} configurations verified)`);
