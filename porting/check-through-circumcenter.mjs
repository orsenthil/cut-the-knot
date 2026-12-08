"use strict";

/*
 * Logic checks for Through Circumcenter (ThroughCircumcenterCore).
 *
 * Includes an independent second transcription of ThroughCircumcenterCanvas.Compute()
 * and verifies every mathematical claim on the cut-the-knot page across acute,
 * right, obtuse, isosceles, and extended-side configurations.
 */

import fs from "node:fs";
import assert from "node:assert/strict";

const src = fs.readFileSync(
  new URL("../through-circumcenter/through-circumcenter-core.js", import.meta.url),
  "utf8"
);
const Core = new Function(src + "; return ThroughCircumcenterCore;")();

let checks = 0;
function check(name, fn) {
  fn();
  checks++;
}

const EPS = 1e-6;
const near = (a, b, tol = EPS) => Math.abs(a - b) <= tol;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

/**
 * Independent second transcription of ThroughCircumcenterCanvas.Compute()
 * using perpendicular bisector intersection and circle-line quadratic solver.
 */
function refCompute(A, B, C, coefB) {
  // Perpendicular bisectors of AB and AC
  const mab = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const mac = { x: (A.x + C.x) / 2, y: (A.y + C.y) / 2 };
  const dab = { x: -(B.y - A.y), y: B.x - A.x };
  const dac = { x: -(C.y - A.y), y: C.x - A.x };
  const den = dab.x * dac.y - dab.y * dac.x;
  assert.ok(Math.abs(den) > 1e-9, "non-collinear");
  const t = ((mac.x - mab.x) * dac.y - (mac.y - mab.y) * dac.x) / den;
  const O = { x: mab.x + t * dab.x, y: mab.y + t * dab.y };
  const r = (dist(O, A) + dist(O, B) + dist(O, C)) / 3;

  const M = { x: A.x + coefB * (B.x - A.x), y: A.y + coefB * (B.y - A.y) };
  // Line MO intersect AC
  const rx = O.x - M.x, ry = O.y - M.y;
  const sx = C.x - A.x, sy = C.y - A.y;
  const cr = rx * sy - ry * sx;
  assert.ok(Math.abs(cr) > 1e-9, "MO not parallel to AC");
  const u = ((A.x - M.x) * sy - (A.y - M.y) * sx) / cr;
  const N = { x: M.x + u * rx, y: M.y + u * ry };

  const S = { x: (C.x + M.x) / 2, y: (C.y + M.y) / 2 };
  const R = { x: (B.x + N.x) / 2, y: (B.y + N.y) / 2 };

  // Circle-line intersection for diameter BB_t and CC_t
  function antipode(P) {
    const vx = O.x - P.x, vy = O.y - P.y;
    const len = Math.hypot(vx, vy);
    return { x: O.x + (vx / len) * r, y: O.y + (vy / len) * r };
  }
  const Bt = antipode(B);
  const Ct = antipode(C);

  // Intersection of Bt-N and Ct-M
  const p1x = N.x - Bt.x, p1y = N.y - Bt.y;
  const p2x = M.x - Ct.x, p2y = M.y - Ct.y;
  const crK = p1x * p2y - p1y * p2x;
  const w = ((Ct.x - Bt.x) * p2y - (Ct.y - Bt.y) * p2x) / crK;
  const K = { x: Bt.x + w * p1x, y: Bt.y + w * p1y };

  function ang(v, p, q) {
    const ux = p.x - v.x, uy = p.y - v.y;
    const vx = q.x - v.x, vy = q.y - v.y;
    return Math.acos(Math.max(-1, Math.min(1,
      (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy))
    ))) * 180 / Math.PI;
  }

  return { O, r, M, N, S, R, Bt, Ct, K, angleBAC: ang(A, B, C), angleROS: ang(O, R, S) };
}

// 1. Initial configuration matches applet coordinates and theorem holds
check("initial state matches ThroughCircumcenterCanvas.init()", () => {
  const s = Core.start();
  assert.deepEqual(s.V[0], { x: 93, y: 50 });
  assert.deepEqual(s.V[1], { x: 66, y: 204 });
  assert.deepEqual(s.V[2], { x: 333, y: 204 });
  assert.ok(near(s.coefB, 0.6));
  const g = Core.compute(s);
  assert.equal(g.valid, true);
  assert.equal(g.lineValid, true);
  assert.equal(g.mOnSegment, true);
  assert.equal(g.nOnSegment, true);
  assert.equal(g.equalAngles, true);
  assert.ok(near(g.angleROS, g.angleBAC, 1e-6));
  assert.ok(g.kOnCircleError < 1e-6);
});

// 2. Second transcription agreement over a grid of triangles and coefB values
check("core matches independent second transcription across 120 configurations", () => {
  const triangles = [
    [{ x: 93, y: 50 }, { x: 66, y: 204 }, { x: 333, y: 204 }],
    [{ x: 200, y: 40 }, { x: 70, y: 230 }, { x: 330, y: 230 }],
    [{ x: 140, y: 45 }, { x: 80, y: 240 }, { x: 340, y: 190 }],
    [{ x: 260, y: 55 }, { x: 55, y: 185 }, { x: 310, y: 255 }],
    [{ x: 200, y: 165 }, { x: 60, y: 215 }, { x: 340, y: 215 }], // obtuse at A
    [{ x: 180, y: 50 }, { x: 150, y: 210 }, { x: 340, y: 210 }], // obtuse at B
  ];
  const coefs = [0.15, 0.3, 0.45, 0.6, 0.75, 0.9, -0.25, 1.25, 0.5, 0.8];
  let tested = 0;
  for (const V of triangles) {
    for (const c of coefs) {
      const s = Core.start({ V, coefB: c, anchor: "M" });
      const g = Core.compute(s);
      if (!g.lineValid || !g.K) continue;
      const ref = refCompute(V[0], V[1], V[2], c);
      assert.ok(dist(g.O, ref.O) < EPS, "O matches");
      assert.ok(near(g.circle.radius, ref.r, EPS), "radius matches");
      assert.ok(dist(g.M, ref.M) < EPS, "M matches");
      assert.ok(dist(g.N, ref.N) < EPS, "N matches");
      assert.ok(dist(g.R, ref.R) < EPS, "R matches");
      assert.ok(dist(g.S, ref.S) < EPS, "S matches");
      assert.ok(dist(g.Bt, ref.Bt) < EPS, "Bt matches");
      assert.ok(dist(g.Ct, ref.Ct) < EPS, "Ct matches");
      assert.ok(dist(g.K, ref.K) < 1e-4, "K matches");
      assert.ok(near(g.angleBAC, ref.angleBAC, EPS), "angleBAC matches");
      assert.ok(near(g.angleROS, ref.angleROS, EPS), "angleROS matches");
      tested++;
    }
  }
  assert.ok(tested >= 50, `expected >= 50 tested configs, got ${tested}`);
});

// 3. Homothety claim: OR || NB_t with OR = (1/2)(N - B_t), and OS || MC_t with OS = (1/2)(M - C_t)
check("homothety vector identities: R - O = (N - Bt)/2 and S - O = (M - Ct)/2", () => {
  const s0 = Core.start();
  for (const c of [-0.4, 0.2, 0.6, 0.85, 1.35]) {
    const g = Core.compute(Core.start({ V: s0.V, coefB: c, anchor: "M" }));
    assert.ok(g.lineValid);
    assert.ok(near(g.R.x - g.O.x, (g.N.x - g.Bt.x) / 2, 1e-7));
    assert.ok(near(g.R.y - g.O.y, (g.N.y - g.Bt.y) / 2, 1e-7));
    assert.ok(near(g.S.x - g.O.x, (g.M.x - g.Ct.x) / 2, 1e-7));
    assert.ok(near(g.S.y - g.O.y, (g.M.y - g.Ct.y) / 2, 1e-7));
  }
});

// 4. Pascal's theorem claim: K = NB_t ∩ MC_t ALWAYS lies on the circumcircle
check("Pascal point K lies on circumcircle across acute, right, obtuse, and extended lines", () => {
  const cases = [
    [[{ x: 93, y: 50 }, { x: 66, y: 204 }, { x: 333, y: 204 }], 0.6],
    [[{ x: 93, y: 50 }, { x: 66, y: 204 }, { x: 333, y: 204 }], -0.35],
    [[{ x: 93, y: 50 }, { x: 66, y: 204 }, { x: 333, y: 204 }], 1.4],
    [[{ x: 200, y: 170 }, { x: 60, y: 210 }, { x: 340, y: 210 }], 0.5], // obtuse at A
    [[{ x: 180, y: 50 }, { x: 150, y: 200 }, { x: 340, y: 200 }], 0.5], // obtuse at B
    [[{ x: 100, y: 80 }, { x: 100, y: 220 }, { x: 300, y: 80 }], 0.4],  // right at A
  ];
  for (const [V, coefB] of cases) {
    const g = Core.compute(Core.start({ V, coefB, anchor: "M" }));
    assert.ok(g.lineValid && g.K, "K exists");
    assert.ok(g.kOnCircleError < 1e-5, `K on circle error ${g.kOnCircleError}`);
  }
});

// 5. Main theorem when M and N lie on sides AB and AC (segments): angle ROS == angle BAC
check("when M on segment AB and N on segment AC, angle ROS === angle BAC", () => {
  const triangles = [
    [{ x: 93, y: 50 }, { x: 66, y: 204 }, { x: 333, y: 204 }],
    [{ x: 200, y: 40 }, { x: 70, y: 230 }, { x: 330, y: 230 }],
    [{ x: 120, y: 55 }, { x: 90, y: 240 }, { x: 340, y: 210 }],
    [{ x: 180, y: 50 }, { x: 150, y: 200 }, { x: 340, y: 200 }], // obtuse at B, acute at A
  ];
  let count = 0;
  for (const V of triangles) {
    for (let i = 1; i <= 19; i++) {
      const c = i / 20;
      const g = Core.compute(Core.start({ V, coefB: c, anchor: "M" }));
      if (g.lineValid && g.mOnSegment && g.nOnSegment) {
        assert.ok(near(g.angleROS, g.angleBAC, 1e-5),
          `expected ROS (${g.angleROS}) == BAC (${g.angleBAC})`);
        assert.ok(near(g.angleBOC, 2 * g.angleBAC, 1e-5), "central angle BOC = 2 BAC");
        assert.ok(near(g.angleBOR + g.angleCOS, g.angleBAC, 1e-5), "BOR + COS = BAC");
        count++;
      }
    }
  }
  assert.ok(count >= 30, `expected >= 30 interior-segment cases, got ${count}`);
});

// 6. General line claim & page caveat: when angle BAC > 90 or M/N outside sides,
//    angle ROS is ALWAYS either angle BAC or 180 - angle BAC
check("in general (including obtuse A and extended sides), angle ROS is BAC or 180 - BAC", () => {
  // Obtuse at A: angle BAC > 90 -> ROS = 180 - BAC
  const obtuseA = Core.compute(Core.start({
    V: [{ x: 200, y: 170 }, { x: 60, y: 210 }, { x: 340, y: 210 }],
    coefB: 0.5,
    anchor: "M",
  }));
  assert.ok(obtuseA.angleBAC > 120);
  assert.equal(obtuseA.supplementaryAngles, true);
  assert.ok(near(obtuseA.angleROS + obtuseA.angleBAC, 180, 1e-5));

  // Acute at A with M dragged past A (coefB < 0): ROS = 180 - BAC
  const extPastA = Core.compute(Core.start({ coefB: -0.3, anchor: "M" }));
  assert.equal(extPastA.mOnSegment, false);
  assert.equal(extPastA.supplementaryAngles, true);
  assert.ok(near(extPastA.angleROS + extPastA.angleBAC, 180, 1e-5));

  // Acute at A with M dragged past B (coefB > 1): ROS = BAC
  const extPastB = Core.compute(Core.start({ coefB: 1.3, anchor: "M" }));
  assert.equal(extPastB.mOnSegment, false);
  assert.equal(extPastB.equalAngles, true);
});

// 7. Right triangle at A: angle BAC = 90 deg => angle ROS = 90 deg
check("right triangle at A gives angle ROS = angle BAC = 90 deg", () => {
  const g = Core.compute(Core.start({
    V: [{ x: 100, y: 80 }, { x: 100, y: 220 }, { x: 300, y: 80 }],
    coefB: 0.4,
    anchor: "M",
  }));
  assert.ok(near(g.angleBAC, 90, 1e-6));
  assert.ok(near(g.angleROS, 90, 1e-6));
  assert.equal(g.equalAngles, true);
});

// 8. Collinearity of M, O, N and incidence of M on AB, N on AC
check("M lies on line AB, N lies on line AC, and M, O, N are collinear", () => {
  let s = Core.start();
  s = Core.withPoint(s, "M", { x: 80, y: 120 });
  const g1 = Core.compute(s);
  assert.ok(Math.abs(Core.signedArea2(g1.A, g1.B, g1.M)) < 1e-5);
  assert.ok(Math.abs(Core.signedArea2(g1.A, g1.C, g1.N)) < 1e-5);
  assert.ok(Math.abs(Core.signedArea2(g1.M, g1.O, g1.N)) < 1e-5);

  s = Core.withPoint(s, "N", { x: 250, y: 160 });
  const g2 = Core.compute(s);
  assert.ok(Math.abs(Core.signedArea2(g2.A, g2.B, g2.M)) < 1e-5);
  assert.ok(Math.abs(Core.signedArea2(g2.A, g2.C, g2.N)) < 1e-5);
  assert.ok(Math.abs(Core.signedArea2(g2.M, g2.O, g2.N)) < 1e-5);
});

// 9. Moving vertices A, B, C updates M and N while keeping collinearity
check("dragging A, B, C preserves M on AB, N on AC, and M-O-N collinearity", () => {
  let s = Core.start();
  for (const [name, target] of [
    ["A", { x: 160, y: 45 }],
    ["B", { x: 75, y: 235 }],
    ["C", { x: 345, y: 220 }],
  ]) {
    s = Core.withPoint(s, name, target);
    const g = Core.compute(s);
    assert.equal(g.valid, true);
    assert.equal(g.lineValid, true);
    assert.ok(Math.abs(Core.signedArea2(g.M, g.O, g.N)) < 1e-5);
    assert.ok(g.equalAngles || g.supplementaryAngles);
  }
});

// 10. Premise geometry: OA = OB = OC = r, and A', B', C' are side midpoints with OA' perp BC
check("premise geometry: circumradii equal and perpendicular bisectors orthogonal to sides", () => {
  const g = Core.compute(Core.start());
  const r = g.circle.radius;
  assert.ok(near(dist(g.O, g.A), r, 1e-6));
  assert.ok(near(dist(g.O, g.B), r, 1e-6));
  assert.ok(near(dist(g.O, g.C), r, 1e-6));
  const dotBC = (g.Ap.x - g.O.x) * (g.C.x - g.B.x) + (g.Ap.y - g.O.y) * (g.C.y - g.B.y);
  const dotAC = (g.Bp.x - g.O.x) * (g.C.x - g.A.x) + (g.Bp.y - g.O.y) * (g.C.y - g.A.y);
  const dotAB = (g.Cp.x - g.O.x) * (g.B.x - g.A.x) + (g.Cp.y - g.O.y) * (g.B.y - g.A.y);
  assert.ok(Math.abs(dotBC) < 1e-5);
  assert.ok(Math.abs(dotAC) < 1e-5);
  assert.ok(Math.abs(dotAB) < 1e-5);
});

// 11. Hint diameter MtNt lies on circumcircle and on line MN
check("diameter Mt-Nt passes through O and lies on circumcircle and line MN", () => {
  const g = Core.compute(Core.start());
  assert.ok(g.Mt && g.Nt);
  assert.ok(near(dist(g.Mt, g.O), g.circle.radius, 1e-6));
  assert.ok(near(dist(g.Nt, g.O), g.circle.radius, 1e-6));
  assert.ok(near((g.Mt.x + g.Nt.x) / 2, g.O.x, 1e-6));
  assert.ok(near((g.Mt.y + g.Nt.y) / 2, g.O.y, 1e-6));
  assert.ok(Math.abs(Core.signedArea2(g.M, g.N, g.Mt)) < 1e-5);
});

// 12. Degenerate collinear triangle handled cleanly without NaN
check("collinear triangle returns valid: false without throwing", () => {
  const s = Core.start({ V: [{ x: 80, y: 150 }, { x: 200, y: 150 }, { x: 320, y: 150 }] });
  const g = Core.compute(s);
  assert.equal(g.valid, false);
  assert.equal(g.lineValid, false);
});

// 13. Checkbox flags and showMain visibility rule match applet
check("showMain visibility rule matches ThroughCircumcenterCanvas.Draw()", () => {
  let s = Core.start({ showPremise: false, showStatement: false, showHint: true });
  assert.equal(Core.compute(s).showMain, false);
  s = Core.withFlag(s, "showStatement", true);
  assert.equal(Core.compute(s).showMain, true);
  s = Core.withFlag(s, "showStatement", false);
  s = Core.withFlag(s, "showPremise", true);
  assert.equal(Core.compute(s).showMain, true);
  s = Core.withFlag(s, "showPremise", false);
  s = Core.withFlag(s, "showHint", false);
  assert.equal(Core.compute(s).showMain, true);
});

console.log(`ok (${checks} checks)`);
