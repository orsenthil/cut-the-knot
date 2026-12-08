// Logic test for three-polars (La Hire's Theorem / ThreePolars).
// Checks ThreePolarsCore against an independent trigonometric/analytic
// transcription and verifies every mathematical claim on the cut-the-knot page.

import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../three-polars/three-polars-core.js", import.meta.url), "utf8");
const Core = new Function(src + "; return ThreePolarsCore;")();

let checks = 0;
function check(name, fn) {
  fn();
  checks++;
}

const EPS = 1e-7;
const near = (a, b, tol = EPS) => Math.abs(a - b) <= tol;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

// Independent second transcription using polar angles (atan2 +/- acos(r/d))
// and direct dot-product polar equation (P - O) . (X - O) = r^2.
function refTangents(O, r, P) {
  const dx = P.x - O.x;
  const dy = P.y - O.y;
  const d = Math.hypot(dx, dy);
  if (d < r) return null;
  if (d <= r + 0.1) return [{ x: P.x, y: P.y }, { x: P.x, y: P.y }];
  const base = Math.atan2(dy, dx);
  const alpha = Math.acos(r / d);
  return [
    { x: O.x + r * Math.cos(base + alpha), y: O.y + r * Math.sin(base + alpha) },
    { x: O.x + r * Math.cos(base - alpha), y: O.y + r * Math.sin(base - alpha) },
  ];
}

function refPolarDist(O, r, pole, testPt) {
  const px = pole.x - O.x;
  const py = pole.y - O.y;
  const d = Math.hypot(px, py);
  assert.ok(d > 1e-12);
  const dot = px * (testPt.x - O.x) + py * (testPt.y - O.y);
  return Math.abs(dot - r * r) / d;
}

function samePointSet(p1, p2, q1, q2, tol = 1e-6) {
  const direct = dist(p1, q1) <= tol && dist(p2, q2) <= tol;
  const swapped = dist(p1, q2) <= tol && dist(p2, q1) <= tol;
  return direct || swapped;
}

// 1. Initial state matches ThreePolarsCanvas.init() on 400x300.
check("initial state matches applet init()", () => {
  const s = Core.start();
  assert.deepEqual(s.O, { x: 80, y: 200 });
  assert.deepEqual(s.R, { x: 42.5, y: 200 });
  assert.deepEqual(s.A, { x: 230, y: 200 });
  assert.deepEqual(s.B, { x: 80, y: 125 });
  assert.equal(s.showNames, true);
  const g = Core.compute(s);
  assert.ok(near(g.r, 37.5));
  assert.ok(near(g.distA, 150));
  assert.ok(near(g.distB, 75));
  assert.equal(g.aInside, false);
  assert.equal(g.bInside, false);
  assert.equal(g.touchA, false);
  assert.equal(g.touchB, false);
  // Polar of A is x = 80 + 37.5^2 / 150 = 89.375; B is at x = 80 => dist = 9.375
  assert.ok(near(g.distBToCD, 9.375, 1e-6));
  // Polar of B is y = 200 - 37.5^2 / 75 = 181.25; A is at y = 200 => dist = 18.75
  assert.ok(near(g.distAToEF, 18.75, 1e-6));
});

// 2. Tangency points match independent trigonometric transcription across 100 configurations.
check("tangency points match independent angle transcription (100 configs)", () => {
  for (let i = 0; i < 100; i++) {
    const O = { x: 70 + (i * 17) % 180, y: 60 + (i * 23) % 160 };
    const r = 18 + (i * 7) % 55;
    const angA = (i * 0.71) % (2 * Math.PI);
    const angB = (i * 1.37 + 0.5) % (2 * Math.PI);
    const dA = r * (1.15 + (i % 9) * 0.35);
    const dB = r * (1.08 + ((i * 3) % 11) * 0.28);
    const A = { x: O.x + dA * Math.cos(angA), y: O.y + dA * Math.sin(angA) };
    const B = { x: O.x + dB * Math.cos(angB), y: O.y + dB * Math.sin(angB) };
    const R = { x: O.x - r, y: O.y };
    const g = Core.compute({ O, R, A, B, showNames: true });
    const rA = refTangents(O, r, A);
    const rB = refTangents(O, r, B);
    assert.ok(samePointSet(g.C, g.D, rA[0], rA[1], 1e-6));
    assert.ok(samePointSet(g.E, g.F, rB[0], rB[1], 1e-6));
  }
});

// 3. Tangency geometry: C, D lie on circle(O, r) and OC ⊥ AC, OD ⊥ AD.
check("tangency points lie on circle and radii are perpendicular to tangents", () => {
  for (let k = 0; k < 40; k++) {
    const O = { x: 150, y: 140 };
    const r = 20 + k * 1.5;
    const theta = k * 0.43;
    const d = r * (1.2 + (k % 7) * 0.4);
    const A = { x: O.x + d * Math.cos(theta), y: O.y + d * Math.sin(theta) };
    const [C, D] = Core.getTangents(O, r, A);
    assert.ok(near(dist(O, C), r, 1e-6));
    assert.ok(near(dist(O, D), r, 1e-6));
    const dotC = (C.x - O.x) * (C.x - A.x) + (C.y - O.y) * (C.y - A.y);
    const dotD = (D.x - O.x) * (D.x - A.x) + (D.y - O.y) * (D.y - A.y);
    assert.ok(near(dotC, 0, 1e-5));
    assert.ok(near(dotD, 0, 1e-5));
    // Equal tangent lengths AC = AD = sqrt(d^2 - r^2)
    const expectedT = Math.sqrt(d * d - r * r);
    assert.ok(near(dist(A, C), expectedT, 1e-6));
    assert.ok(near(dist(A, D), expectedT, 1e-6));
  }
});

// 4. Page claim: chord of contact CD IS the polar of exterior point A.
check("chord of contact CD equals analytic polar (A - O).(X - O) = r^2", () => {
  for (let k = 0; k < 50; k++) {
    const O = { x: 100 + (k * 13) % 150, y: 80 + (k * 19) % 120 };
    const r = 25 + (k % 5) * 11;
    const theta = k * 0.51;
    const d = r * (1.1 + (k % 8) * 0.35);
    const A = { x: O.x + d * Math.cos(theta), y: O.y + d * Math.sin(theta) };
    const [C, D] = Core.getTangents(O, r, A);
    const lineCD = Core.getLine(O, C, D);
    const polar = Core.polarLine(O, r, A);
    // Both C and D lie on the analytic polar (distance 0)
    assert.ok(near(refPolarDist(O, r, A, C), 0, 1e-6));
    assert.ok(near(refPolarDist(O, r, A, D), 0, 1e-6));
    // Foot of polar lies on lineCD, and |O-foot| * |OA| = r^2
    assert.ok(near(Core.pointLineDist(polar.foot, lineCD), 0, 1e-6));
    assert.ok(near(dist(O, polar.foot) * d, r * r, 1e-5));
  }
});

// 5. Main page claim (La Hire's Theorem, exterior case): if B lies on CD, then A lies on EF.
check("La Hire's theorem: if B lies on CD, then A lies on EF (60 cases)", () => {
  for (let k = 0; k < 60; k++) {
    const O = { x: 140 + (k * 7) % 80, y: 120 + (k * 11) % 60 };
    const r = 22 + (k % 6) * 8;
    const theta = k * 0.31;
    const dA = r * (1.25 + (k % 5) * 0.45);
    const A = { x: O.x + dA * Math.cos(theta), y: O.y + dA * Math.sin(theta) };
    const polarA = Core.polarLine(O, r, A);
    // Pick B on CD strictly outside the circle: foot + t * unitPerp, |t| > r
    const ux = -(A.y - O.y) / dA;
    const uy = (A.x - O.x) / dA;
    const sign = k % 2 === 0 ? 1 : -1;
    const t = sign * r * (1.2 + (k % 7) * 0.35);
    const B = { x: polarA.foot.x + t * ux, y: polarA.foot.y + t * uy };
    assert.ok(dist(O, B) > r, "B must be outside circle");

    const g = Core.compute({ O, R: { x: O.x - r, y: O.y }, A, B, showNames: true });
    assert.ok(near(g.distBToCD, 0, 1e-6), `B should lie on CD, got ${g.distBToCD}`);
    assert.ok(near(g.distAToEF, 0, 1e-6), `A should lie on EF, got ${g.distAToEF}`);
    assert.equal(g.touchA, true);
    assert.equal(g.touchB, true);
  }
});

// 6. Converse symmetry: if A lies on EF, then B lies on CD.
check("La Hire converse: if A lies on EF, then B lies on CD (60 cases)", () => {
  for (let k = 0; k < 60; k++) {
    const O = { x: 180, y: 150 };
    const r = 30 + (k % 5) * 7;
    const theta = k * 0.41;
    const dB = r * (1.3 + (k % 6) * 0.4);
    const B = { x: O.x + dB * Math.cos(theta), y: O.y + dB * Math.sin(theta) };
    const polarB = Core.polarLine(O, r, B);
    const ux = -(B.y - O.y) / dB;
    const uy = (B.x - O.x) / dB;
    const t = (k % 2 === 0 ? 1 : -1) * r * (1.15 + (k % 5) * 0.4);
    const A = { x: polarB.foot.x + t * ux, y: polarB.foot.y + t * uy };

    const g = Core.compute({ O, R: { x: O.x - r, y: O.y }, A, B, showNames: true });
    assert.ok(near(g.distAToEF, 0, 1e-6));
    assert.ok(near(g.distBToCD, 0, 1e-6));
  }
});

// 7. General La Hire's Theorem (including interior and on-circle points).
check("general La Hire's theorem holds for interior, boundary, and exterior points", () => {
  const O = { x: 200, y: 150 };
  const r = 45;
  const radiiFactors = [0.25, 0.5, 0.85, 1.0, 1.4, 2.5];
  for (let i = 0; i < radiiFactors.length; i++) {
    const dA = r * radiiFactors[i];
    const theta = 0.3 + i * 0.9;
    const A = { x: O.x + dA * Math.cos(theta), y: O.y + dA * Math.sin(theta) };
    const polarA = Core.polarLine(O, r, A);
    const ux = -(A.y - O.y) / dA;
    const uy = (A.x - O.x) / dA;
    for (const t of [-80, -25, 0, 35, 90]) {
      const B = { x: polarA.foot.x + t * ux, y: polarA.foot.y + t * uy };
      const polarB = Core.polarLine(O, r, B);
      assert.ok(near(Core.pointLineDist(B, polarA), 0, 1e-6));
      assert.ok(near(Core.pointLineDist(A, polarB), 0, 1e-6));
      assert.ok(near(refPolarDist(O, r, B, A), 0, 1e-6));
    }
  }
});

// 8. Reciprocity identity: dist(B, CD) * |OA| === dist(A, EF) * |OB| === |(A-O).(B-O) - r^2|.
check("distance reciprocity identity dist(B,CD)*|OA| = dist(A,EF)*|OB|", () => {
  for (let k = 0; k < 50; k++) {
    const O = { x: 110 + (k * 9) % 120, y: 90 + (k * 13) % 100 };
    const r = 20 + (k % 7) * 6;
    const A = { x: O.x + (r + 15 + (k * 17) % 110) * Math.cos(k), y: O.y + (r + 15 + (k * 17) % 110) * Math.sin(k) };
    const B = { x: O.x + (r + 12 + (k * 23) % 95) * Math.cos(k + 1.2), y: O.y + (r + 12 + (k * 23) % 95) * Math.sin(k + 1.2) };
    const g = Core.compute({ O, R: { x: O.x - r, y: O.y }, A, B, showNames: true });
    const lhs = g.distBToCD * g.distA;
    const rhs = g.distAToEF * g.distB;
    const expected = Math.abs((A.x - O.x) * (B.x - O.x) + (A.y - O.y) * (B.y - O.y) - r * r);
    assert.ok(near(lhs, rhs, 1e-5));
    assert.ok(near(lhs, expected, 1e-5));
  }
});

// 9. Boundary case: A on the circle -> C = D = A, polar is TangentAt(A), and B on tangent => A on EF.
check("boundary case: A on circle uses tangent line and satisfies La Hire", () => {
  const O = { x: 150, y: 150 };
  const r = 50;
  const A = { x: O.x + r, y: O.y }; // exactly on circle
  const B = { x: O.x + r, y: O.y - 90 }; // on tangent x = O.x + r, outside circle
  const g = Core.compute({ O, R: { x: O.x - r, y: O.y }, A, B, showNames: true });
  assert.ok(g.C && g.D);
  assert.ok(near(dist(g.C, A), 0));
  assert.ok(near(dist(g.D, A), 0));
  assert.ok(g.lineCD !== null);
  assert.ok(near(g.distBToCD, 0, 1e-6));
  assert.ok(near(g.distAToEF, 0, 1e-6));
  assert.equal(g.touchA, true);
  // In fact A is one of the tangency points E or F from B!
  assert.ok(near(dist(A, g.E), 0, 1e-6) || near(dist(A, g.F), 0, 1e-6));
});

// 10. Interior point case: when A or B is strictly inside circle, applet returns null tangents & line.
check("interior points produce null tangents and polar line as in applet", () => {
  const s = Core.start();
  const sInA = Core.withPoint(s, "A", { x: s.O.x + 10, y: s.O.y });
  const gA = Core.compute(sInA);
  assert.equal(gA.aInside, true);
  assert.equal(gA.C, null);
  assert.equal(gA.D, null);
  assert.equal(gA.lineCD, null);
  assert.equal(gA.distBToCD, null);
  assert.ok(gA.lineEF !== null); // B is still outside

  const sInB = Core.withPoint(s, "B", { x: s.O.x, y: s.O.y - 10 });
  const gB = Core.compute(sInB);
  assert.equal(gB.bInside, true);
  assert.equal(gB.E, null);
  assert.equal(gB.F, null);
  assert.equal(gB.lineEF, null);
  assert.equal(gB.distAToEF, null);
  assert.equal(gB.touchA, false);
});

// 11. Immutability, clamping, O-translation preserves radius, and R enforces MIN_RADIUS.
check("state updates are immutable, clamped, and preserve minimum radius", () => {
  const s0 = Core.start();
  const r0 = Core.dist(s0.O, s0.R);
  const s1 = Core.withPoint(s0, "O", { x: 160, y: 150 });
  assert.deepEqual(s0.O, { x: 80, y: 200 }); // s0 untouched
  assert.ok(near(Core.dist(s1.O, s1.R), r0, 1e-6));

  // Clamping out-of-bounds
  const sClamp = Core.withPoint(s0, "A", { x: 999, y: -50 });
  assert.equal(sClamp.A.x, Core.WIDTH - 10);
  assert.equal(sClamp.A.y, 10);

  // Minimum radius enforced when dragging R onto O
  const sMinR = Core.withPoint(s0, "R", { x: s0.O.x, y: s0.O.y });
  assert.ok(Core.dist(sMinR.O, sMinR.R) >= Core.MIN_RADIUS - 1e-6);

  // Flag toggle
  const sNoNames = Core.withFlag(s0, "showNames", false);
  assert.equal(sNoNames.showNames, false);
  assert.equal(s0.showNames, true);
});

// 12. CheckTouch threshold matches applet (Dist(A, LineA) < 1.0).
check("CheckTouch threshold matches applet's Dist(A, LineA) < 1.0", () => {
  const s0 = Core.start();
  // Polar of B is y = 181.25. Moving A to (230, 181.25 + 0.5) => distAToEF = 0.5 < 1.0
  const sNear = Core.withPoint(s0, "A", { x: 230, y: 181.75 });
  assert.equal(Core.compute(sNear).touchA, true);
  // Moving A to (230, 181.25 + 1.5) => distAToEF = 1.5 >= 1.0
  const sFar = Core.withPoint(s0, "A", { x: 230, y: 182.75 });
  assert.equal(Core.compute(sFar).touchA, false);
});

console.log(`ok (${checks} checks)`);
