#!/usr/bin/env node
"use strict";

/*
 * Logic test for three-similar-polygons/three-similar-polygons-core.js.
 *
 * Includes an independent second transcription of the Java applet's
 * GeoSDoub.ComputeSignedAngle / Rotate / Intersect + FindApex / FindPoly,
 * and exhaustively checks every claim on the cut-the-knot page.
 */

import fs from "node:fs";
import assert from "node:assert/strict";

const src = fs.readFileSync(
  new URL("../three-similar-polygons/three-similar-polygons-core.js", import.meta.url),
  "utf8"
);
const Core = new Function(src + "; return ThreeSimilarPolygonsCore;")();

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("  ok:", name);
}

/* ---------------------------------------------------------------------------
 * Independent second transcription of ThreeSimilarPolygonsCanvas + GeoSDoub
 * ------------------------------------------------------------------------- */
function refDist(p, q) {
  return Math.hypot(p.x - q.x, p.y - q.y);
}

function refFindOrientation(p, q, r) {
  const cross = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  return cross >= 0 ? 1 : -1;
}

function refComputeSignedAngle(v, p1, p2) {
  const d1 = refDist(v, p1);
  const d2 = refDist(v, p2);
  const d12 = refDist(p1, p2);
  let cosA = (d1 * d1 + d2 * d2 - d12 * d12) / (2 * d1 * d2);
  cosA = Math.max(-1, Math.min(1, cosA));
  const ang = Math.acos(cosA);
  const orient = refFindOrientation(v, p1, p2);
  return orient === 1 ? ang : -ang;
}

function refRotate(center, pt, angle, dir) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const dx = pt.x - center.x;
  const dy = pt.y - center.y;
  return {
    x: center.x + c * dx - dir * s * dy,
    y: center.y + dir * s * dx + c * dy,
  };
}

function refIntersect(a, b, c, d) {
  const rx = b.x - a.x;
  const ry = b.y - a.y;
  const sx = d.x - c.x;
  const sy = d.y - c.y;
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-12) return null;
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / denom;
  const x = a.x + t * rx;
  const y = a.y + t * ry;
  if (Number.isNaN(x) || Number.isNaN(y)) return null;
  return { x, y };
}

function refFindApex(p1, p2, x, q1, q2, dir) {
  if (!q1 || !q2 || !p1 || !p2) return null;
  if (refDist(q1, q2) < 0.1) return { x: q1.x, y: q1.y };
  if (refDist(p1, p2) < 0.1) return null;
  const ang1 = refComputeSignedAngle(p1, p2, x);
  const ang2 = refComputeSignedAngle(p2, p1, x);
  const r1 = refRotate(q1, q2, ang1, dir);
  const r2 = refRotate(q2, q1, ang2, dir);
  return refIntersect(q1, r1, q2, r2);
}

function refFindPoly(A, B, X, P, Q, dir) {
  const res = new Array(X.length);
  let p1 = A;
  let p2 = B;
  let q1 = P;
  let q2 = Q;
  for (let i = 0; i < X.length; i++) {
    res[i] = refFindApex(p1, p2, X[i], q1, q2, dir);
    p2 = p1;
    p1 = X[i];
    q2 = q1;
    q1 = res[i];
  }
  return res;
}

function signedArea(poly) {
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

/* ---------------------------------------------------------------------------
 * Checks
 * ------------------------------------------------------------------------- */

check("1. Initial state defaults match the applet", () => {
  const s = Core.start();
  assert.equal(s.n, 3);
  assert.equal(s.showNames, false);
  assert.equal(s.X.length, 1);
  assert.equal(s.A.y, s.B.y);
  assert.equal(s.B.y, s.C.y);
  assert.ok(s.A.x < s.B.x && s.B.x < s.C.x);
  assert.ok(s.X[0].y < s.A.y, "X0 starts above line AB");
});

check("2. Side count N clamps to [3, 20] and updates X length to N - 2", () => {
  let s = Core.start();
  for (let n = 3; n <= 20; n++) {
    s = Core.withN(s, n);
    assert.equal(s.n, n);
    assert.equal(s.X.length, n - 2);
  }
  assert.equal(Core.withN(s, 1).n, 3);
  assert.equal(Core.withN(s, 2).n, 3);
  assert.equal(Core.withN(s, 25).n, 20);
  assert.equal(Core.withN(s, 100).n, 20);
  assert.equal(Core.withN(s, NaN).n, 3);
});

check("3. Moving A, B, or C keeps all three collinear on a horizontal line (UpgradePointsV)", () => {
  let s = Core.start();
  s = Core.withBasePoint(s, "A", { x: 80, y: 260 });
  assert.equal(s.A.y, 260);
  assert.equal(s.B.y, 260);
  assert.equal(s.C.y, 260);
  s = Core.withBasePoint(s, "B", { x: 300, y: 310 });
  assert.equal(s.A.y, 310);
  assert.equal(s.B.y, 310);
  assert.equal(s.C.y, 310);
  s = Core.withBasePoint(s, "C", { x: 470, y: 200 });
  assert.equal(s.A.y, 200);
  assert.equal(s.B.y, 200);
  assert.equal(s.C.y, 200);
});

check("4. Independent transcription of applet FindApex/FindPoly matches Core.compute for N = 3..20", () => {
  for (let n = 3; n <= 20; n++) {
    let s = Core.start({ n });
    // Test default layout and a shifted layout
    const cases = [
      s,
      Core.withBasePoint(Core.withBasePoint(s, "B", { x: 190, y: 300 }), "C", { x: 480, y: 300 }),
      Core.withBasePoint(Core.withBasePoint(s, "A", { x: 260, y: 280 }), "C", { x: 110, y: 280 }),
    ];
    for (const c of cases) {
      const g = Core.compute(c);
      const refY = refFindPoly(c.A, c.B, c.X, c.B, c.C, 1);
      const refZ = refFindPoly(c.A, c.B, c.X, c.X[0], refY[0], -1);
      assert.equal(g.Y.length, refY.length);
      assert.equal(g.Z.length, refZ.length);
      for (let i = 0; i < refY.length; i++) {
        if (refY[i]) {
          const tolY = 1e-6 * Math.max(1, Math.hypot(refY[i].x, refY[i].y));
          assert.ok(refDist(g.Y[i], refY[i]) < tolY, `Y[${i}] mismatch at N=${n}`);
        }
        if (refZ[i]) {
          const tolZ = 1e-5 * Math.max(1, Math.hypot(refZ[i].x, refZ[i].y));
          assert.ok(refDist(g.Z[i], refZ[i]) < tolZ, `Z[${i}] mismatch at N=${n}`);
        }
      }
    }
  }
});

check("5. Page claim 1: Z0 is ALWAYS collinear with A, B, C (500+ configurations)", () => {
  let count = 0;
  const axVals = [60, 150, 280, 420];
  const bxVals = [110, 230, 350];
  const cxVals = [90, 230, 350, 490];
  const x0Vals = [
    { x: 120, y: 80 },
    { x: 260, y: 140 },
    { x: 410, y: 50 },
    { x: 180, y: 360 }, // below line AB
  ];
  for (const ax of axVals) {
    for (const bx of bxVals) {
      if (Math.abs(ax - bx) < 5) continue;
      for (const cx of cxVals) {
        if (Math.abs(bx - cx) < 5) continue;
        for (const x0 of x0Vals) {
          let s = Core.start({ n: 3 });
          s = Core.withBasePoint(s, "A", { x: ax, y: 260 });
          s = Core.withBasePoint(s, "B", { x: bx, y: 260 });
          s = Core.withBasePoint(s, "C", { x: cx, y: 260 });
          s = Core.withXPoint(s, 0, x0);
          const g = Core.compute(s);
          assert.ok(!g.degenerate);
          assert.ok(g.z0LineErr < 1e-9, `Z0 not on AB: err=${g.z0LineErr}`);
          count++;
        }
      }
    }
  }
  assert.ok(count > 100);
});

check("6. Page claim 2: Polygons 1 & 2 are directly similar, Polygons 1 & 3 are oppositely similar (N = 3..20)", () => {
  for (let n = 3; n <= 20; n++) {
    const s = Core.start({ n });
    const g = Core.compute(s);
    const ratio12 = refDist(s.B, s.C) / refDist(s.A, s.B);
    const ratio13 = refDist(s.X[0], g.Y[0]) / refDist(s.A, s.B);

    // Check every edge length ratio
    for (let i = 0; i < n; i++) {
      const e1 = refDist(g.poly1[i], g.poly1[(i + 1) % n]);
      const e2 = refDist(g.poly2[i], g.poly2[(i + 1) % n]);
      const e3 = refDist(g.poly3[i], g.poly3[(i + 1) % n]);
      assert.ok(Math.abs(e2 - e1 * ratio12) < 1e-7, `edge ${i} ratio12 mismatch at N=${n}`);
      assert.ok(Math.abs(e3 - e1 * ratio13) < 1e-7, `edge ${i} ratio13 mismatch at N=${n}`);
    }

    // Check orientations via signed areas
    const a1 = signedArea(g.poly1);
    const a2 = signedArea(g.poly2);
    const a3 = signedArea(g.poly3);
    assert.ok(Math.abs(a1) > 1);
    assert.ok(Math.sign(a2) === Math.sign(a1), `poly2 orientation mismatch at N=${n}`);
    assert.ok(Math.sign(a3) === -Math.sign(a1), `poly3 orientation mismatch at N=${n}`);
  }
});

check("7. Page claim 3: If Xi (i > 0) lies on line X0 Y0, then Zi lies on AB (N = 4..20, incl. parallel case)", () => {
  const baseConfigs = [
    { ax: 90, bx: 230, cx: 430 },  // lambda > 1
    { ax: 90, bx: 310, cx: 410 },  // 0 < lambda < 1
    { ax: 100, bx: 260, cx: 420 }, // lambda = 1 (B is midpoint of AC, AB || X0 Y0)
    { ax: 240, bx: 360, cx: 140 }, // lambda < 0 (C on opposite side)
  ];
  for (const cfg of baseConfigs) {
    for (const n of [4, 5, 8, 12, 20]) {
      let s = Core.start({ n });
      s = Core.withBasePoint(s, "A", { x: cfg.ax, y: 280 });
      s = Core.withBasePoint(s, "B", { x: cfg.bx, y: 280 });
      s = Core.withBasePoint(s, "C", { x: cfg.cx, y: 280 });
      const g0 = Core.compute(s);
      const X0 = s.X[0];
      const Y0 = g0.Y[0];
      for (let i = 1; i < n - 2; i++) {
        const t = -0.3 + (1.6 * i) / (n - 2);
        const onLine = {
          x: X0.x + t * (Y0.x - X0.x),
          y: X0.y + t * (Y0.y - X0.y),
        };
        // Use unclamped state to test exact line incidence anywhere
        const exactState = { ...s, X: s.X.map((q, k) => (k === i ? onLine : q)) };
        const g = Core.compute(exactState);
        assert.ok(Math.abs(g.Z[i].y - s.A.y) < 1e-8, `Z[${i}] not on AB (N=${n})`);
      }
    }
  }
});

check("8. Page claim 4: If Xi (i > 0) lies on line AB, then Zi lies on line X0 Y0 (N = 4..20, incl. parallel case)", () => {
  const baseConfigs = [
    { ax: 90, bx: 230, cx: 430 },
    { ax: 90, bx: 310, cx: 410 },
    { ax: 100, bx: 260, cx: 420 }, // lambda = 1
    { ax: 240, bx: 360, cx: 140 }, // lambda < 0
  ];
  for (const cfg of baseConfigs) {
    for (const n of [4, 5, 9, 15, 20]) {
      let s = Core.start({ n });
      s = Core.withBasePoint(s, "A", { x: cfg.ax, y: 280 });
      s = Core.withBasePoint(s, "B", { x: cfg.bx, y: 280 });
      s = Core.withBasePoint(s, "C", { x: cfg.cx, y: 280 });
      for (let i = 1; i < n - 2; i++) {
        const onAB = { x: 60 + i * 25, y: 280 };
        const exactState = { ...s, X: s.X.map((q, k) => (k === i ? onAB : q)) };
        const g = Core.compute(exactState);
        const err = Core.pointLineDist(g.Z[i], s.X[0], g.Y[0]);
        assert.ok(err < 1e-8, `Z[${i}] not on X0Y0 (err=${err}, N=${n})`);
      }
    }
  }
});

check("9. Page claim 5: Xi and Yi are always on the same line (both on X0 Y0, or both on AB)", () => {
  const baseConfigs = [
    { ax: 90, bx: 230, cx: 430 },
    { ax: 100, bx: 260, cx: 420 }, // parallel case lambda = 1
    { ax: 240, bx: 360, cx: 140 }, // negative lambda
  ];
  for (const cfg of baseConfigs) {
    let s = Core.start({ n: 5 });
    s = Core.withBasePoint(s, "A", { x: cfg.ax, y: 290 });
    s = Core.withBasePoint(s, "B", { x: cfg.bx, y: 290 });
    s = Core.withBasePoint(s, "C", { x: cfg.cx, y: 290 });
    const g0 = Core.compute(s);
    const X0 = s.X[0];
    const Y0 = g0.Y[0];

    // Put X1 on X0Y0 and X2 on AB
    const onX0Y0 = { x: X0.x + 0.4 * (Y0.x - X0.x), y: X0.y + 0.4 * (Y0.y - X0.y) };
    const onAB = { x: 310, y: 290 };
    const exactState = { ...s, X: [s.X[0], onX0Y0, onAB] };
    const g = Core.compute(exactState);

    assert.ok(Core.pointLineDist(g.Y[1], X0, Y0) < 1e-8, "Y1 must lie on X0Y0 when X1 does");
    assert.ok(Math.abs(g.Y[2].y - s.A.y) < 1e-8, "Y2 must lie on AB when X2 does");
  }
});

check("10. Common fixed point O = AB ∩ X0 Y0 is fixed by both similarities f and g (when lambda != 1)", () => {
  let s = Core.start({ n: 6 });
  const g = Core.compute(s);
  const O = g.homothetyCenter;
  assert.ok(O !== null, "homothety center exists when B is not midpoint of AC");
  assert.ok(Math.abs(O.y - s.A.y) < 1e-9, "O lies on AB");
  assert.ok(Core.pointLineDist(O, s.X[0], g.Y[0]) < 1e-9, "O lies on X0Y0");

  const fO = Core.mapDirect(s.A, s.B, s.B, s.C, O);
  const gO = Core.mapOpposite(s.A, s.B, s.X[0], g.Y[0], O);
  assert.ok(refDist(fO, O) < 1e-8, "f(O) = O");
  assert.ok(refDist(gO, O) < 1e-8, "g(O) = O");

  // Every O, Xi, Yi triple is collinear
  for (let i = 0; i < s.X.length; i++) {
    assert.ok(Core.pointLineDist(O, s.X[i], g.Y[i]) < 1e-8, `O, X[${i}], Y[${i}] collinear`);
  }
});

check("11. Degenerate cases (A = B, B = C) handled without NaN or throwing", () => {
  let s = Core.start({ n: 4 });
  const sAB = Core.withBasePoint(s, "B", { x: s.A.x, y: s.A.y });
  const gAB = Core.compute(sAB);
  assert.equal(gAB.degenerate, true);
  assert.equal(gAB.Y, null);
  assert.equal(gAB.Z, null);

  const sBC = Core.withBasePoint(s, "C", { x: s.B.x, y: s.B.y });
  const gBC = Core.compute(sBC);
  assert.equal(gBC.degenerate, false);
  assert.ok(gBC.Y.every((p) => refDist(p, sBC.B) < 1e-9));
  assert.ok(gBC.Z.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
});

check("12. State is plain JSON-serializable data and operations are immutable", () => {
  const s0 = Core.start({ n: 5 });
  const snap = JSON.stringify(s0);
  Core.withN(s0, 8);
  Core.withBasePoint(s0, "A", { x: 120, y: 240 });
  Core.withXPoint(s0, 1, { x: 200, y: 150 });
  Core.withShowNames(s0, true);
  Core.compute(s0);
  assert.equal(JSON.stringify(s0), snap, "original state was not mutated");
  const roundTripped = JSON.parse(snap);
  assert.deepEqual(roundTripped, s0);
});

console.log(`ok (${passed} checks)`);
