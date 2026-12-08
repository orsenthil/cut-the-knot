// Logic test for three-pieces-dissection/three-pieces-dissection-core.js.
// Independent second transcription of ThreePiecesDissectionCanvas.Compute() and Draw(),
// plus exhaustive verification of every mathematical claim on the cut-the-knot page.

import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const src = readFileSync("three-pieces-dissection/three-pieces-dissection-core.js", "utf8");
const Core = new Function(src + "; return ThreePiecesDissectionCore;")();

let checks = 0;
function check(name, fn) {
  fn();
  checks++;
}

const EPS = 1e-6;
const near = (a, b, tol = EPS) => Math.abs(a - b) <= tol;
const ptNear = (p, q, tol = EPS) => Math.hypot(p.x - q.x, p.y - q.y) <= tol;

/* ---------- Independent second transcription of the Java applet ---------- */
function appletCompute(V, rotation, angleDeg, slantDeg) {
  const rot = ((rotation % 3) + 3) % 3;
  const A = V[rot];
  const B = V[(rot + 1) % 3];
  const C = V[(rot + 2) % 3];

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const orient = (p0, p1, p2) => {
    const det = p2.x * (p0.y - p1.y) + p2.y * (p1.x - p0.x) + (p0.x * p1.y - p1.x * p0.y);
    return det > 0 ? 1 : -1;
  };
  const rotate = (p0, p1, rad, dir) => {
    const c = Math.cos(rad), s = Math.sin(rad);
    return {
      x: p0.x + c * (p1.x - p0.x) - dir * s * (p1.y - p0.y),
      y: p0.y + dir * s * (p1.x - p0.x) + c * (p1.y - p0.y),
    };
  };
  const intersect = (p1, p2, p3, p4) => {
    const d = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
    if (Math.abs(d) < 1e-10) return null;
    const x = ((p1.x * p2.y - p1.y * p2.x) * (p3.x - p4.x) - (p1.x - p2.x) * (p3.x * p4.y - p3.y * p4.x)) / d;
    const y = ((p1.x * p2.y - p1.y * p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x * p4.y - p3.y * p4.x)) / d;
    return { x, y };
  };
  const inside = (p, p1, p2) =>
    (p.x - p1.x) * (p.x - p2.x) + (p.y - p1.y) * (p.y - p2.y) <= 1e-9;

  const M = mid(B, C);
  const L1 = orient(A, B, C);
  const F = mid(A, C);
  const E = mid(A, B);
  const slantRad = (slantDeg * Math.PI) / 180;
  const L4 = rotate(F, C, slantRad, -L1);
  const Fs = intersect(F, L4, B, C);
  let Es = null, good = false, doFill = false;
  if (Fs) {
    const L5 = { x: E.x + 100 * (F.x - Fs.x), y: E.y + 100 * (F.y - Fs.y) };
    Es = intersect(E, L5, B, C);
    if (Es) {
      good = Math.abs(dist(E, Es) + dist(F, Fs) - dist(Es, Fs)) < 1.5;
      doFill = inside(Fs, B, C) && inside(Es, B, C);
    }
  }
  const angleRad = (angleDeg * Math.PI) / 180;
  const Cm = rotate(F, C, angleRad, L1);
  const Fm = Fs ? rotate(F, Fs, angleRad, L1) : null;
  const Bm = rotate(E, B, angleRad, -L1);
  const Em = Es ? rotate(E, Es, angleRad, -L1) : null;
  const finished = good && doFill;

  const a = dist(B, C), b = dist(C, A), c = dist(A, B);
  const mA = dist(A, M), mB = dist(B, F), mC = dist(C, E);
  const s = (a + b + c) / 2;
  const h = (2 * Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)))) / a;

  return {
    Fs, Es, Bm, Cm, Em, Fm, good, doFill, finished, h, halfA: a / 2,
    medianOk: {
      A: (c > mA && mA > b) || (c < mA && mA < b),
      B: (a > mB && mB > c) || (a < mB && mB < c),
      C: (b > mC && mC > a) || (b < mC && mC < a),
    },
  };
}

/** Build a triangle with given angles Bdeg, Cdeg (Adeg = 180 - Bdeg - Cdeg) on base BC. */
function triangleFromAngles(Bdeg, Cdeg, base = 240) {
  const B = { x: 80, y: 260 };
  const C = { x: 80 + base, y: 260 };
  const radB = (Bdeg * Math.PI) / 180;
  const radC = (Cdeg * Math.PI) / 180;
  const radA = Math.PI - radB - radC;
  const cLen = (base * Math.sin(radC)) / Math.sin(radA);
  const A = { x: B.x + cLen * Math.cos(radB), y: B.y - cLen * Math.sin(radB) };
  return [A, B, C];
}

function polyArea(pts) {
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    sum += p.x * q.y - q.x * p.y;
  }
  return Math.abs(sum) / 2;
}

/* --------------------------------- Checks --------------------------------- */

check("1. Default state and initial 81.5 / 64.5 / 34 triangle", () => {
  const s = Core.start();
  assert.equal(s.rotation, 0);
  assert.equal(s.angle, 0);
  assert.equal(s.slant, 60);
  assert.equal(s.showInfo, false);
  assert.equal(s.showHint, false);

  const g = Core.compute(s);
  assert.equal(g.valid, true);
  assert.equal(g.isAcute, true);
  assert.ok(near(g.angles.A, 81.5, 1e-4), `A=${g.angles.A}`);
  assert.ok(near(g.angles.B, 64.5, 1e-4), `B=${g.angles.B}`);
  assert.ok(near(g.angles.C, 34.0, 1e-4), `C=${g.angles.C}`);
});

check("2. Independent transcription matches Core across 1,260 states", () => {
  const triangles = [
    Core.start().V,
    triangleFromAngles(60, 60),
    triangleFromAngles(30, 40),
    triangleFromAngles(45, 45),
    triangleFromAngles(70, 50),
    triangleFromAngles(80, 20),
    triangleFromAngles(25, 35),
    triangleFromAngles(55, 65),
    triangleFromAngles(90, 35),
    triangleFromAngles(110, 30),
    triangleFromAngles(40, 100),
    triangleFromAngles(75, 75),
    triangleFromAngles(20, 20),
    // Reflected (reversed orientation)
    Core.start().V.map((p) => ({ x: Core.WIDTH - p.x, y: p.y })),
    triangleFromAngles(35, 50).map((p) => ({ x: Core.WIDTH - p.x, y: p.y })),
  ];
  const slants = [-30, 0, 30, 60, 90, 120, 180];
  const angles = [0, 45, 120, 180];

  for (const V of triangles) {
    for (let rot = 0; rot < 3; rot++) {
      for (const sl of slants) {
        for (const ang of angles) {
          const st = Core.start({ V, rotation: rot, slant: sl, angle: ang });
          const g = Core.compute(st);
          const ref = appletCompute(V, rot, ang, sl);

          assert.equal(g.valid, true);
          assert.equal(g.good, ref.good);
          assert.equal(g.doFill, ref.doFill);
          assert.equal(g.finished, ref.finished);
          assert.ok(near(g.h, ref.h, 1e-5));
          assert.ok(near(g.halfA, ref.halfA, 1e-5));
          assert.deepEqual(g.medianOk, ref.medianOk);
          if (ref.Fs) {
            assert.ok(ptNear(g.Fs, ref.Fs, 1e-5));
            assert.ok(ptNear(g.Es, ref.Es, 1e-5));
            assert.ok(ptNear(g.Bm, ref.Bm, 1e-5));
            assert.ok(ptNear(g.Cm, ref.Cm, 1e-5));
            assert.ok(ptNear(g.Em, ref.Em, 1e-5));
            assert.ok(ptNear(g.Fm, ref.Fm, 1e-5));
          }
        }
      }
    }
  }
});

check("3. Claim: at Angle=180, any valid cut forms a parallelogram of equal area", () => {
  const triangles = [
    triangleFromAngles(35, 45),
    triangleFromAngles(50, 60),
    triangleFromAngles(25, 30),
    triangleFromAngles(64.5, 34),
  ];
  let tested = 0;
  for (const V of triangles) {
    for (let sl = -20; sl <= 170; sl += 10) {
      const g = Core.compute(Core.start({ V, angle: 180, slant: sl }));
      if (!g.doFill) continue;
      tested++;
      // B'' and C'' both land on A
      assert.ok(ptNear(g.Bm, g.A, 1e-5));
      assert.ok(ptNear(g.Cm, g.A, 1e-5));
      // Opposite sides of Es-Fs-Fm-Em are equal vectors
      assert.ok(near(g.Fs.x - g.Es.x, g.Fm.x - g.Em.x, 1e-5));
      assert.ok(near(g.Fs.y - g.Es.y, g.Fm.y - g.Em.y, 1e-5));
      assert.ok(near(g.Em.x - g.Es.x, g.Fm.x - g.Fs.x, 1e-5));
      assert.ok(near(g.Em.y - g.Es.y, g.Fm.y - g.Fs.y, 1e-5));
      // E is midpoint of Es-Em, F is midpoint of Fs-Fm
      assert.ok(ptNear(g.E, { x: (g.Es.x + g.Em.x) / 2, y: (g.Es.y + g.Em.y) / 2 }, 1e-5));
      assert.ok(ptNear(g.F, { x: (g.Fs.x + g.Fm.x) / 2, y: (g.Fs.y + g.Fm.y) / 2 }, 1e-5));
      // Area preservation
      const piecesArea = polyArea(g.pentagon) + polyArea(g.bMoving) + polyArea(g.cMoving);
      const quadArea = polyArea([g.Es, g.Fs, g.Fm, g.Em]);
      assert.ok(near(piecesArea, g.area, 1e-4));
      assert.ok(near(quadArea, g.area, 1e-4));
    }
  }
  assert.ok(tested > 20, `expected >20 valid cuts, got ${tested}`);
});

check("4. Claim: cuts of length EF/2 yield an exact rhombus with perpendicular diagonals", () => {
  let rhombusCount = 0;
  for (let B = 15; B <= 75; B += 10) {
    for (let C = 15; C <= 75; C += 10) {
      if (B + C >= 170) continue;
      const V = triangleFromAngles(B, C);
      const base = Core.compute(Core.start({ V, angle: 180 }));
      for (const sol of base.validSolutions) {
        rhombusCount++;
        const g = Core.compute(Core.start({ V, angle: 180, slant: sol.slantDeg }));
        assert.equal(g.good, true);
        assert.equal(g.doFill, true);
        assert.equal(g.finished, true);
        // All 4 sides equal |EF| = a/2
        const side = g.halfA;
        assert.ok(near(Math.hypot(g.Fs.x - g.Es.x, g.Fs.y - g.Es.y), side, 1e-4));
        assert.ok(near(Math.hypot(g.Fm.x - g.Fs.x, g.Fm.y - g.Fs.y), side, 1e-4));
        assert.ok(near(Math.hypot(g.Em.x - g.Fm.x, g.Em.y - g.Fm.y), side, 1e-4));
        assert.ok(near(Math.hypot(g.Es.x - g.Em.x, g.Es.y - g.Em.y), side, 1e-4));
        // Diagonals Fm-Es and Em-Fs are perpendicular and meet at X
        const d1x = g.Fm.x - g.Es.x, d1y = g.Fm.y - g.Es.y;
        const d2x = g.Em.x - g.Fs.x, d2y = g.Em.y - g.Fs.y;
        assert.ok(near(d1x * d2x + d1y * d2y, 0, 1e-3), "diagonals must be perpendicular");
        const mid1 = { x: (g.Fm.x + g.Es.x) / 2, y: (g.Fm.y + g.Es.y) / 2 };
        const mid2 = { x: (g.Em.x + g.Fs.x) / 2, y: (g.Em.y + g.Fs.y) / 2 };
        assert.ok(ptNear(mid1, g.X, 1e-4));
        assert.ok(ptNear(mid2, g.X, 1e-4));
      }
    }
  }
  assert.ok(rhombusCount >= 30, `expected >=30 rhombus solutions, got ${rhombusCount}`);
});

check("5. Claim: non-rhombus cuts produce a parallelogram with non-perpendicular diagonals", () => {
  const V = triangleFromAngles(30, 40);
  const g = Core.compute(Core.start({ V, angle: 180, slant: 90 }));
  assert.equal(g.doFill, true);
  assert.equal(g.good, false);
  const d1x = g.Fm.x - g.Es.x, d1y = g.Fm.y - g.Es.y;
  const d2x = g.Em.x - g.Fs.x, d2y = g.Em.y - g.Fs.y;
  assert.ok(Math.abs(d1x * d2x + d1y * d2y) > 10, "diagonals should not be perpendicular");
});

check("6. Claim: hint circles meet line BC iff h <= a/2", () => {
  for (let B = 15; B <= 80; B += 5) {
    for (let C = 15; C <= 80; C += 5) {
      if (B + C >= 170) continue;
      const V = triangleFromAngles(B, C);
      const g = Core.compute(Core.start({ V }));
      if (g.h < g.halfA - 1e-6) {
        assert.equal(g.solutions.length, 2, `B=${B} C=${C} should have 2 line intersections`);
      } else if (g.h > g.halfA + 1e-6) {
        assert.equal(g.solutions.length, 0, `B=${B} C=${C} should have 0 line intersections`);
      }
      // Every solution lies on circleF and circleE of radius EF/2
      for (const sol of g.solutions) {
        assert.ok(near(Math.hypot(sol.Fs.x - g.F.x, sol.Fs.y - g.F.y), g.circleF.radius, 1e-5));
        assert.ok(near(Math.hypot(sol.Es.x - g.E.x, sol.Es.y - g.E.y), g.circleE.radius, 1e-5));
      }
    }
  }
});

check("7. Claim: sometimes 2 pairs of solutions, sometimes 1, sometimes 0", () => {
  // 2 valid pairs: low triangle (e.g., B=35, C=40 -> A=105, or acute B=40, C=55? wait: let's check)
  // Acute with 2 valid pairs: B=30, C=65 -> A=85 (acute!).
  // Wait: let's verify!
  const twoPair = Core.compute(Core.start({ V: triangleFromAngles(35, 60) })); // A=85, B=35, C=60
  assert.equal(twoPair.isAcute, true);
  assert.equal(twoPair.validSolutions.length, 2, `expected 2 valid solutions, got ${twoPair.validSolutions.length}`);

  // 1 valid pair (tangent case): exact h = a/2, e.g. isosceles with h = a/2 -> tan B = 1 -> B = C = 45, A = 90
  // Or acute with h = a/2: A = 75, B = 60? Let's construct an exact h = a/2 acute triangle:
  // B=(80,260), C=(320,260), a=240, h=120, A=(160, 140) -> acute!
  const tangentV = [{ x: 160, y: 140 }, { x: 80, y: 260 }, { x: 320, y: 260 }];
  const oneTangent = Core.compute(Core.start({ V: tangentV }));
  assert.equal(oneTangent.isAcute, true);
  assert.ok(near(oneTangent.h, oneTangent.halfA, 1e-6));
  assert.equal(oneTangent.validSolutions.length, 1);

  // Also 1 valid pair when h < a/2 (one intersection inside BC, one outside):
  // B=80, C=15 -> A=85 (acute!), h < a/2, steep left side pushes one intersection past B
  const oneAsym = Core.compute(Core.start({ V: triangleFromAngles(80, 15) }));
  assert.equal(oneAsym.isAcute, true);
  assert.ok(oneAsym.h < oneAsym.halfA);
  assert.equal(oneAsym.solutions.length, 2);
  assert.equal(oneAsym.validSolutions.length, 1, `expected 1 valid solution, got ${oneAsym.validSolutions.length}`);

  // 0 valid pairs: Bogomolny's 81.5 / 64.5 / 34 triangle
  const zeroPair = Core.compute(Core.start());
  assert.equal(zeroPair.validSolutions.length, 0);
});

check("8. Claim: 81.5 / 64.5 / 34 counterexample fails at all 3 vertices despite premise holding at all 3", () => {
  const s0 = Core.start();
  const g0 = Core.compute(s0);
  assert.equal(g0.isAcute, true);
  assert.equal(g0.medianOk.A, true);
  assert.equal(g0.medianOk.B, true);
  assert.equal(g0.medianOk.C, true);

  for (let rot = 0; rot < 3; rot++) {
    const g = Core.compute(Core.start({ rotation: rot }));
    assert.ok(g.h > g.halfA, `rot ${rot}: expected h (${g.h}) > a/2 (${g.halfA})`);
    assert.ok(g.shutrickLhs > g.shutrickRhs, `rot ${rot}: expected 2 sin B sin C > sin A`);
    assert.equal(g.solutions.length, 0);
    assert.equal(g.validSolutions.length, 0);

    // Exhaustive sweep of every integer slant in [-30, 180]
    for (let sl = Core.SLANT_MIN; sl <= Core.SLANT_MAX; sl++) {
      const gs = Core.compute(Core.start({ rotation: rot, slant: sl, angle: 180 }));
      assert.equal(gs.finished, false, `rot=${rot} slant=${sl} should not form a rhombus`);
    }
  }
});

check("9. Claim: Hubert Shutrick's Law of Sines condition 2 sin B sin C <= sin A iff h <= a/2", () => {
  for (let B = 15; B <= 85; B += 5) {
    for (let C = 15; C <= 85; C += 5) {
      if (B + C >= 170) continue;
      const V = triangleFromAngles(B, C);
      const g = Core.compute(Core.start({ V }));
      const ratioGeom = g.h / g.halfA;
      const ratioTrig = g.shutrickLhs / g.shutrickRhs;
      assert.ok(near(ratioGeom, ratioTrig, 1e-9), `B=${B} C=${C}: ${ratioGeom} vs ${ratioTrig}`);
      assert.equal(g.h < g.halfA - 1e-9, g.shutrickLhs < g.shutrickRhs - 1e-9);
    }
  }
});

check("10. Applet median test is equivalent to median > min(adjacent sides)", () => {
  for (let B = 15; B <= 85; B += 7) {
    for (let C = 15; C <= 85; C += 7) {
      if (B + C >= 170) continue;
      const V = triangleFromAngles(B, C);
      const g = Core.compute(Core.start({ V }));
      assert.equal(g.medianOk.A, g.medians.A > Math.min(g.sides.b, g.sides.c) + 1e-9);
      assert.equal(g.medianOk.B, g.medians.B > Math.min(g.sides.a, g.sides.c) + 1e-9);
      assert.equal(g.medianOk.C, g.medians.C > Math.min(g.sides.a, g.sides.b) + 1e-9);
    }
  }
});

check("11. Rotate vertices cycles A, B, C cleanly and preserves V", () => {
  let s = Core.start();
  const v0 = s.V.map((p) => ({ ...p }));
  const a0 = Core.activeVertices(s);
  s = Core.rotateVertices(s);
  assert.equal(s.rotation, 1);
  assert.ok(ptNear(Core.activeVertices(s).A, v0[1]));
  s = Core.rotateVertices(s);
  assert.equal(s.rotation, 2);
  assert.ok(ptNear(Core.activeVertices(s).A, v0[2]));
  s = Core.rotateVertices(s);
  assert.equal(s.rotation, 0);
  assert.ok(ptNear(Core.activeVertices(s).A, a0.A));
  assert.deepEqual(s.V, v0);
});

check("12. Reflection invariance (orientation flips, geometry invariant)", () => {
  const V = triangleFromAngles(35, 60);
  const Vref = V.map((p) => ({ x: Core.WIDTH - p.x, y: p.y }));
  const g1 = Core.compute(Core.start({ V, slant: 50, angle: 180 }));
  const g2 = Core.compute(Core.start({ V: Vref, slant: 50, angle: 180 }));
  assert.equal(g1.orient, -g2.orient);
  assert.ok(near(g1.h, g2.h));
  assert.ok(near(g1.halfA, g2.halfA));
  assert.equal(g1.good, g2.good);
  assert.equal(g1.doFill, g2.doFill);
  assert.equal(g1.validSolutions.length, g2.validSolutions.length);
});

check("13. Degenerate collinear triangle and input clamping", () => {
  const flat = Core.compute(Core.start({
    V: [{ x: 100, y: 150 }, { x: 200, y: 150 }, { x: 300, y: 150 }],
  }));
  assert.equal(flat.valid, false);
  assert.equal(flat.doFill, false);
  assert.equal(flat.finished, false);

  let s = Core.start();
  s = Core.withVertex(s, 0, { x: -50, y: 999 });
  assert.ok(s.V[0].x >= 16 && s.V[0].y <= Core.HEIGHT - 16);
  s = Core.withAngle(s, 250);
  assert.equal(s.angle, 180);
  s = Core.withAngle(s, -20);
  assert.equal(s.angle, 0);
  s = Core.withSlant(s, 250);
  assert.equal(s.slant, 180);
  s = Core.withSlant(s, -90);
  assert.equal(s.slant, -30);
});

console.log(`ok (${checks} checks)`);
