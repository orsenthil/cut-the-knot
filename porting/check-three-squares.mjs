import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../three-squares/three-squares-core.js", import.meta.url), "utf8");
const Core = new Function(src + "; return ThreeSquaresCore;")();

let checks = 0;
function check(name, fn) {
  fn();
  checks++;
}

const EPS = 1e-9;
function near(a, b, tol = EPS, msg = "") {
  assert.ok(Math.abs(a - b) <= tol, `${msg}: expected ${a} ≈ ${b} (diff ${Math.abs(a - b)})`);
}

// Independent transcription of ThreeSquaresCanvas.init() and MakeSquare() from bytecode.
function appletTranscribe(w, h) {
  const l2 = Math.floor(w / 4);
  const l3 = Math.floor(h / 3);
  const s = l2 <= l3 ? l2 : l3;
  const rx = Math.floor((w - s * 3) / 2);
  const ry = Math.floor((h - s * 2) / 2) + 1;
  const U = [
    { name: "A", x: rx, y: ry },
    { name: "B", x: rx + 3 * s, y: ry },
    { name: "C", x: rx + 3 * s, y: ry + s },
    { name: "D", x: rx, y: ry + s },
    { name: "E", x: rx + 2 * s, y: ry + s },
    { name: "F", x: rx + s, y: ry + s },
  ];
  const L = [
    { name: "K", x: rx + 2 * s, y: ry + 2 * s },
    { name: "G", x: rx + 3 * s, y: ry + 2 * s },
    { name: "H", x: rx, y: ry + 2 * s },
  ];
  // MakeSquare(): L1 = 7, L2 = 14, (L3, L4) = round(K)
  const sq = [
    { x: L[0].x, y: L[0].y },
    { x: L[0].x + 7, y: L[0].y - 14 },
    { x: L[0].x + 7 - 14, y: L[0].y - 14 - 7 },
    { x: L[0].x - 14, y: L[0].y - 7 },
  ];
  return { rx, ry, s, U, L, sq };
}

// 1. State defaults & immutability
check("start() defaults all flags to false and withFlag() is immutable", () => {
  const s0 = Core.start();
  assert.deepEqual(s0, { showNames: false, showAngles: false, hint: false });
  const s1 = Core.withFlag(s0, "showNames", true);
  assert.equal(s0.showNames, false);
  assert.equal(s1.showNames, true);
  const s2 = Core.withFlag(s1, "hint", true);
  const s3 = Core.withFlag(s2, "showAngles", true);
  assert.deepEqual(s3, { showNames: true, showAngles: true, hint: true });
  assert.equal(Core.withFlag(s3, "unknownFlag", true), s3);
});

// 2. Exact agreement with bytecode transcription across 100 canvas sizes
check("layoutFromSize() and compute() match ThreeSquaresCanvas.init() across 100 sizes", () => {
  for (let w = 200; w <= 650; w += 50) {
    for (let h = 150; h <= 600; h += 50) {
      const ref = appletTranscribe(w, h);
      const lay = Core.layoutFromSize(w, h);
      assert.equal(lay.x0, ref.rx);
      assert.equal(lay.y0, ref.ry);
      assert.equal(lay.s, ref.s);
      const g = Core.compute(Core.start(), lay);
      for (let i = 0; i < 6; i++) {
        assert.equal(g.U[i].x, ref.U[i].x);
        assert.equal(g.U[i].y, ref.U[i].y);
      }
      for (let i = 0; i < 3; i++) {
        assert.equal(g.L[i].x, ref.L[i].x);
        assert.equal(g.L[i].y, ref.L[i].y);
      }
    }
  }
});

// 3. MakeSquare() right-angle marker at K matches applet bytecode at s = 100
check("rightAngleSquare at K is a true square aligned with KB and KD and matches MakeSquare() at s=100", () => {
  const ref = appletTranscribe(400, 300); // s = 100
  const lay = Core.layoutFromSize(400, 300);
  const g = Core.compute(Core.start({ hint: true }), lay);
  for (let i = 0; i < 4; i++) {
    near(g.rightAngleSquare[i].x, ref.sq[i].x, EPS, `sq[${i}].x`);
    near(g.rightAngleSquare[i].y, ref.sq[i].y, EPS, `sq[${i}].y`);
  }
  const [p0, p1, p2, p3] = g.rightAngleSquare;
  const v1 = { x: p1.x - p0.x, y: p1.y - p0.y };
  const v3 = { x: p3.x - p0.x, y: p3.y - p0.y };
  near(v1.x * v3.x + v1.y * v3.y, 0, EPS, "perpendicular sides");
  near(Math.hypot(v1.x, v1.y), Math.hypot(v3.x, v3.y), EPS, "equal sides");
  near(p2.x, p0.x + v1.x + v3.x, EPS, "opposite corner x");
  near(p2.y, p0.y + v1.y + v3.y, EPS, "opposite corner y");
});

// 4. Main claim: ∠BDC + ∠BFC = ∠BEC = 45°
check("Page main claim: ∠BDC + ∠BFC = ∠BEC = 45°", () => {
  const g = Core.compute(Core.start());
  near(g.angles.gamma, 45, EPS, "∠BEC = 45°");
  near(g.angles.rad.alpha, Math.atan(1 / 3), EPS, "∠BDC = arctan(1/3)");
  near(g.angles.rad.beta, Math.atan(1 / 2), EPS, "∠BFC = arctan(1/2)");
  near(g.angles.alphaPlusBeta, g.angles.gamma, EPS, "α + β = ∠BEC");
  near(g.angles.alphaPlusBeta, 45, EPS, "α + β = 45°");
});

// 5. Corollary: arctan(1) + arctan(1/2) + arctan(1/3) = π/2 = 90°
check("Page corollary: arctan(1) + arctan(1/2) + arctan(1/3) = π/2 (90°)", () => {
  const g = Core.compute(Core.start());
  near(g.angles.sumAllThree, 90, EPS, "sum = 90°");
  near(Math.atan(1) + Math.atan(1 / 2) + Math.atan(1 / 3), Math.PI / 2, EPS, "radians sum = π/2");
});

// 6. Proof 1: △BKD is right isosceles (BK = DK = √5, ∠BKD = 90°, ∠BDK = ∠DBK = 45°)
check("Proof 1: △BKD is right isosceles with BK = DK = √5 and ∠BKD = 90°", () => {
  const g = Core.compute(Core.start({ hint: true }));
  near(g.lengths.BK, Math.sqrt(5), EPS, "BK = √5");
  near(g.lengths.DK, Math.sqrt(5), EPS, "DK = √5");
  near(g.lengths.BD, Math.sqrt(10), EPS, "BD = √10");
  near(g.angles.BKD, 90, EPS, "∠BKD = 90°");
  near(g.angles.BDK, 45, EPS, "∠BDK = 45°");
  near(g.angles.DBK, 45, EPS, "∠DBK = 45°");
});

// 7. Proof 1 congruence: △DEK ≅ △FCB, so ∠KDE = ∠CDK = ∠BFC = β
check("Proof 1: △DEK ≅ △FCB implies ∠CDK = ∠BFC = β", () => {
  const g = Core.compute(Core.start({ hint: true }));
  near(g.lengths.DE, g.lengths.FC, EPS, "DE = FC = 2");
  near(g.lengths.EK, g.lengths.BC, EPS, "EK = BC = 1");
  near(g.lengths.DK, g.lengths.BF, EPS, "DK = BF = √5");
  near(g.angles.CDK, g.angles.beta, EPS, "∠CDK = ∠BFC");
  near(g.angles.alpha + g.angles.CDK, g.angles.BDK, EPS, "∠BDC + ∠CDK = ∠BDK");
});

// 8. Proof 2: tangent addition formula (1/3 + 1/2) / (1 - 1/6) = 1
check("Proof 2: tan(α + β) = (1/3 + 1/2) / (1 - (1/3)(1/2)) = 1", () => {
  near(Core.tanSum(1 / 3, 1 / 2), 1, EPS, "tan(α + β) = 1");
});

// 9. Proof 3: △BDE ~ △FEB with scale factor √2
check("Proof 3: △BDE ~ △FEB with ratio DE/BE = BE/EF = BD/BF = √2", () => {
  const g = Core.compute(Core.start());
  const r = Math.SQRT2;
  near(g.lengths.DE, 2, EPS, "DE = 2");
  near(g.lengths.BE, Math.SQRT2, EPS, "BE = √2");
  near(g.lengths.EF, 1, EPS, "EF = 1");
  near(g.lengths.BD, Math.sqrt(10), EPS, "BD = √10");
  near(g.lengths.BF, Math.sqrt(5), EPS, "BF = √5");
  near(g.lengths.DE / g.lengths.BE, r, EPS, "DE / BE = √2");
  near(g.lengths.BE / g.lengths.EF, r, EPS, "BE / EF = √2");
  near(g.lengths.BD / g.lengths.BF, r, EPS, "BD / BF = √2");
  // Exterior angle ∠BEC = ∠FBE + ∠BFE
  const { B, E, F } = g.points;
  const fbe = Math.acos(((F.x - B.x) * (E.x - B.x) + (F.y - B.y) * (E.y - B.y)) /
    (Math.hypot(F.x - B.x, F.y - B.y) * Math.hypot(E.x - B.x, E.y - B.y))) * (180 / Math.PI);
  near(fbe, g.angles.alpha, EPS, "∠FBE = ∠BDC = α");
  near(fbe + g.angles.beta, g.angles.gamma, EPS, "exterior angle ∠BEC = ∠FBE + ∠BFE");
});

// 10. Proof 4: Hasan Unal's generalization for x² + y² = 1 across 999 angles + 3-4-5 triangle
check("Proof 4: Hasan Unal's identity arctan((1-x)/y) + arctan((1-y)/x) = π/4 for positive x²+y²=1", () => {
  // 3-4-5 Egyptian triangle
  near(Core.unalSum(3 / 5, 4 / 5), Math.PI / 4, EPS, "3-4-5 triangle");
  near((1 - 3 / 5) / (4 / 5), 1 / 2, EPS, "(1 - 3/5) / (4/5) = 1/2");
  near((1 - 4 / 5) / (3 / 5), 1 / 3, EPS, "(1 - 4/5) / (3/5) = 1/3");
  // Exhaustive sweep over the first quadrant
  for (let i = 1; i < 1000; i++) {
    const theta = (i / 1000) * (Math.PI / 2);
    const x = Math.cos(theta);
    const y = Math.sin(theta);
    near(Core.unalSum(x, y), Math.PI / 4, 1e-12, `theta=${theta}`);
  }
});

// 11. Related identity mentioned on the page: arctan(1) + arctan(2) + arctan(3) = π
check("Related identity on page: arctan(1) + arctan(2) + arctan(3) = π", () => {
  near(Math.atan(1) + Math.atan(2) + Math.atan(3), Math.PI, EPS, "arctan(1)+arctan(2)+arctan(3) = π");
});

// 12. Scale invariance: angles are identical for any positive square side length s
check("Scale invariance: all angles stay exact across side lengths s = 1..500", () => {
  for (const s of [1, 17, 50, 100, 136, 500]) {
    const g = Core.compute(Core.start({ hint: true }), { x0: 10, y0: 20, s });
    near(g.angles.alphaPlusBeta, 45, EPS, `s=${s} α+β=45°`);
    near(g.angles.BKD, 90, EPS, `s=${s} ∠BKD=90°`);
    near(g.angles.CDK, g.angles.beta, EPS, `s=${s} ∠CDK=β`);
  }
});

console.log(`ok (${checks} checks)`);
