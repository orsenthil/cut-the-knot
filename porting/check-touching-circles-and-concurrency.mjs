import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(
  new URL("../touching-circles-and-concurrency/touching-circles-and-concurrency-core.js", import.meta.url),
  "utf8"
);
const Core = new Function(src + "; return TouchingCirclesAndConcurrencyCore;")();

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("  ok:", name);
}

// Deterministic PRNG for reproducible tests.
function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Generate an acute triangle inscribed in (200, 150, R=105) by choosing 3 arcs < pi.
function randomAcute(rng) {
  while (true) {
    const a0 = rng() * 2 * Math.PI;
    const d1 = 0.45 + rng() * (Math.PI - 0.9);
    const d2 = 0.45 + rng() * (Math.PI - 0.9);
    const d3 = 2 * Math.PI - d1 - d2;
    if (d3 > 0.45 && d3 < Math.PI - 0.45) {
      const angs = [a0, a0 + d1, a0 + d1 + d2];
      return angs.map((t) => ({ x: 200 + 105 * Math.cos(t), y: 150 + 105 * Math.sin(t) }));
    }
  }
}

// Generate an obtuse triangle (one arc > pi + 0.3).
function randomObtuse(rng) {
  const a0 = rng() * 2 * Math.PI;
  const span = 0.6 + rng() * (Math.PI - 1.1);
  const split = 0.25 + rng() * 0.5;
  const angs = [a0, a0 + span * split, a0 + span];
  return angs.map((t) => ({ x: 200 + 105 * Math.cos(t), y: 150 + 105 * Math.sin(t) }));
}

// --- Independent second transcription of TouchingCirclesAndConcurrencyCanvas.Compute() ---
function refCompute(V, coefs, showPremises) {
  const [A, B, C] = V;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const mid2 = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const mid3 = (p, q, r) => ({ x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 });
  const alt = (p, q, r) => {
    const dx = r.x - q.x, dy = r.y - q.y;
    const t = ((p.x - q.x) * dx + (p.y - q.y) * dy) / (dx * dx + dy * dy);
    return { x: q.x + t * dx, y: q.y + t * dy };
  };
  const inter = (a, b, c, d) => {
    const a1 = b.y - a.y, b1 = a.x - b.x, c1 = a1 * a.x + b1 * a.y;
    const a2 = d.y - c.y, b2 = c.x - d.x, c2 = a2 * c.x + b2 * c.y;
    const det = a1 * b2 - a2 * b1;
    return { x: (b2 * c1 - b1 * c2) / det, y: (a1 * c2 - a2 * c1) / det };
  };
  const getCircle = (p, q, r) => {
    const m1 = mid2(p, q), m2 = mid2(q, r);
    const n1 = { x: m1.x - (q.y - p.y), y: m1.y + (q.x - p.x) };
    const n2 = { x: m2.x - (r.y - q.y), y: m2.y + (r.x - q.x) };
    const center = inter(m1, n1, m2, n2);
    return { center, radius: (dist(center, p) + dist(center, q) + dist(center, r)) / 3 };
  };
  const getLine = (p1, p2, m) => {
    const sc = 200 / dist(p1, p2);
    return { a: m, b: { x: m.x + (p1.y - p2.y) * sc, y: m.y - (p1.x - p2.x) * sc } };
  };
  const keepOn = (ln, t) => ({ x: ln.a.x + t * (ln.b.x - ln.a.x), y: ln.a.y + t * (ln.b.y - ln.a.y) });
  const circleThru = (p1, p2, c) => ({ center: c, radius: (dist(c, p1) + dist(c, p2)) / 2 });
  const prorate = (p1, p2, d) => {
    const s = d / dist(p1, p2);
    return { x: p1.x + s * (p2.x - p1.x), y: p1.y + s * (p2.y - p1.y) };
  };
  const orient = (a, b, c) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
  const checkTouch = (c1, c2, p3, p4, p5) => {
    const r1 = c1.radius, r2 = c2.radius;
    const q1 = prorate(c1.center, c2.center, r1 * (r1 < r2 ? -1 : 1));
    const q2 = prorate(c2.center, c1.center, r2 * (r2 < r1 ? -1 : 1));
    if (dist(q1, q2) < 1) {
      const m = mid2(q1, q2);
      if (orient(p3, p4, p5) !== orient(p3, p4, m)) return m;
    }
    return null;
  };

  const Ha = alt(A, B, C), Hb = alt(B, C, A), Hc = alt(C, A, B);
  const Ma = mid2(Hb, Hc), Mb = mid2(Hc, Ha), Mc = mid2(Ha, Hb);
  const OA = getLine(Hb, Hc, Ma), OB = getLine(Hc, Ha, Mb), OC = getLine(Ha, Hb, Mc);
  const Oa = keepOn(OA, coefs[0]), Ob = keepOn(OB, coefs[1]), Oc = keepOn(OC, coefs[2]);
  const Circle = getCircle(A, B, C);
  const CircleA = circleThru(Hb, Hc, Oa);
  const CircleB = circleThru(Hc, Ha, Ob);
  const CircleC = circleThru(Ha, Hb, Oc);
  const CircleN = getCircle(Ha, Hb, Hc);
  const Ap = checkTouch(Circle, CircleA, B, C, A);
  const Bp = checkTouch(Circle, CircleB, C, A, B);
  const Cp = checkTouch(Circle, CircleC, A, B, C);
  const finished = Boolean(Ap && Bp && Cp && !showPremises);
  const P = finished ? mid3(inter(A, Ap, B, Bp), inter(B, Bp, C, Cp), inter(C, Cp, A, Ap)) : null;
  const K = finished ? mid3(inter(Ha, Ap, Hb, Bp), inter(Hb, Bp, Hc, Cp), inter(Hc, Cp, Ha, Ap)) : null;
  const G = mid3(A, B, C);
  const H = mid3(inter(A, Ha, B, Hb), inter(B, Hb, C, Hc), inter(C, Hc, A, Ha));
  return { Ha, Hb, Hc, Oa, Ob, Oc, Circle, CircleA, CircleB, CircleC, CircleN, Ap, Bp, Cp, finished, P, K, G, H };
}

function assertPtClose(a, b, tol, msg) {
  assert.ok(a && b, msg + " (missing point)");
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  assert.ok(d < tol, `${msg}: dist=${d} >= ${tol}`);
}

console.log("Checking TouchingCirclesAndConcurrencyCore...");

check("1. Initial state matches TouchingCirclesAndConcurrencyCanvas.init()", () => {
  const s = Core.start();
  const g = Core.compute(s);
  assert.equal(g.valid, true);
  assert.equal(g.isAcute, true);
  assert.deepEqual(s.coefs, [0.6, 0.3, 0.5]);
  assertPtClose(g.circle.center, { x: 200, y: 165 }, 1e-6, "circumcenter");
  assert.ok(Math.abs(g.circle.radius - 300 / 2.7) < 1e-6, "circumradius");
  assert.equal(g.finished, false, "initial coefs are not all tangent");
});

check("2. Core matches independent second transcription on initial, snapped, and 50 random acute triangles", () => {
  const rng = makeRng(2026);
  const states = [Core.start(), Core.snapTangent(Core.start())];
  for (let i = 0; i < 50; i++) {
    const base = { ...Core.start(), V: randomAcute(rng) };
    states.push(i % 2 === 0 ? Core.snapTangent(base) : base);
  }
  for (const s of states) {
    const g = Core.compute(s);
    const r = refCompute(s.V, s.coefs, s.showPremises);
    assertPtClose(g.Ha, r.Ha, 1e-9, "Ha");
    assertPtClose(g.Hb, r.Hb, 1e-9, "Hb");
    assertPtClose(g.Hc, r.Hc, 1e-9, "Hc");
    assertPtClose(g.centers[0], r.Oa, 1e-9, "Oa");
    assertPtClose(g.centers[1], r.Ob, 1e-9, "Ob");
    assertPtClose(g.centers[2], r.Oc, 1e-9, "Oc");
    assertPtClose(g.circle.center, r.Circle.center, 1e-8, "O");
    assert.ok(Math.abs(g.circle.radius - r.Circle.radius) < 1e-8, "R");
    assertPtClose(g.circleN.center, r.CircleN.center, 1e-7, "N");
    assertPtClose(g.G, r.G, 1e-9, "G");
    assertPtClose(g.H, r.H, 1e-7, "H");
    assert.equal(g.finished, r.finished, "finished");
    if (r.finished) {
      assertPtClose(g.Ap, r.Ap, 1e-8, "Ap");
      assertPtClose(g.Bp, r.Bp, 1e-8, "Bp");
      assertPtClose(g.Cp, r.Cp, 1e-8, "Cp");
      assertPtClose(g.P, r.P, 1e-6, "P");
      assertPtClose(g.K, r.K, 1e-6, "K");
    }
  }
});

check("3. Acute triangles always have 2 internally tangent circles per side; obtuse triangles lack tangent circles on 2 sides", () => {
  const rng = makeRng(101);
  for (let i = 0; i < 200; i++) {
    const s = { ...Core.start(), V: randomAcute(rng) };
    const g = Core.compute(s);
    assert.equal(g.isAcute, true);
    for (let k = 0; k < 3; k++) {
      assert.equal(g.solutions[k].length, 2, "2 solutions per side");
      assert.ok(g.solutions[k].every((sol) => sol.internal), "both internally tangent");
      assert.ok(g.targets[k], "opposite-side target exists");
    }
  }
  for (let i = 0; i < 100; i++) {
    const s = { ...Core.start(), V: randomObtuse(rng) };
    const g = Core.compute(s);
    assert.equal(g.isAcute, false);
    const emptyCount = g.solutions.filter((arr) => arr.length === 0).length;
    assert.equal(emptyCount, 2, "exactly 2 altitude-foot pairs straddle the circumcircle in an obtuse triangle");
  }
});

check("4. AA', BB', CC' concur at P across 200 acute triangles (all three opposite-side)", () => {
  const rng = makeRng(303);
  for (let i = 0; i < 200; i++) {
    const s = Core.snapTangent({ ...Core.start(), V: randomAcute(rng) });
    const g = Core.compute(s);
    assert.equal(g.finished, true);
    assert.ok(g.pSpread < 1e-5, `AA', BB', CC' spread too large: ${g.pSpread}`);
  }
});

check("5. Orientation test: line HbHc separation === line BC separation for acute triangles, and 4 of 8 combinations concur", () => {
  const rng = makeRng(404);
  for (let trial = 0; trial < 80; trial++) {
    const s = { ...Core.start(), V: randomAcute(rng) };
    const g = Core.compute(s);
    const { A, B, C, Ha, Hb, Hc } = g;
    const pairs = [
      { sols: g.solutions[0], v: A, p: B, q: C, h1: Hb, h2: Hc },
      { sols: g.solutions[1], v: B, p: C, q: A, h1: Hc, h2: Ha },
      { sols: g.solutions[2], v: C, p: A, q: B, h1: Ha, h2: Hb },
    ];
    for (const item of pairs) {
      for (const sol of item.sols) {
        const sepSide = Core.orientation(item.p, item.q, item.v) * Core.orientation(item.p, item.q, sol.tangencyPoint);
        const sepH = Core.orientation(item.h1, item.h2, item.v) * Core.orientation(item.h1, item.h2, sol.tangencyPoint);
        assert.equal(sepSide, sepH, "line BC separation matches line HbHc separation on acute triangles");
      }
    }
    // Check all 8 combinations of tangent circles.
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        for (let k = 0; k < 2; k++) {
          const Ap = g.solutions[0][i].tangencyPoint;
          const Bp = g.solutions[1][j].tangencyPoint;
          const Cp = g.solutions[2][k].tangencyPoint;
          const sA = Core.orientation(B, C, A) * Core.orientation(B, C, Ap);
          const sB = Core.orientation(C, A, B) * Core.orientation(C, A, Bp);
          const sC = Core.orientation(A, B, C) * Core.orientation(A, B, Cp);
          const oddSeparated = (sA * sB * sC) === -1;
          const p1 = Core.lineIntersection(A, Ap, B, Bp);
          const p2 = Core.lineIntersection(B, Bp, C, Cp);
          if (oddSeparated) {
            assert.ok(p1 && p2 && Core.distance(p1, p2) < 1e-4, "odd-separated combination must concur");
          } else {
            // Even-separated combinations do not concur (unless symmetric degenerate; check at least non-zero or parallel).
            if (p1 && p2) {
              assert.ok(Core.distance(p1, p2) > 1e-2, "even-separated combination should not concur");
            }
          }
        }
      }
    }
  }
});

check("6. Trigonometric Ceva identity: BA1'/CA1' == BA2'/CA2' and cyclic product == 1 across 100 acute triangles", () => {
  const rng = makeRng(505);
  for (let i = 0; i < 100; i++) {
    const s = { ...Core.start(), V: randomAcute(rng) };
    const g = Core.compute(s);
    const rA0 = Core.distance(g.B, g.solutions[0][0].tangencyPoint) / Core.distance(g.C, g.solutions[0][0].tangencyPoint);
    const rA1 = Core.distance(g.B, g.solutions[0][1].tangencyPoint) / Core.distance(g.C, g.solutions[0][1].tangencyPoint);
    const rB0 = Core.distance(g.C, g.solutions[1][0].tangencyPoint) / Core.distance(g.A, g.solutions[1][0].tangencyPoint);
    const rB1 = Core.distance(g.C, g.solutions[1][1].tangencyPoint) / Core.distance(g.A, g.solutions[1][1].tangencyPoint);
    const rC0 = Core.distance(g.A, g.solutions[2][0].tangencyPoint) / Core.distance(g.B, g.solutions[2][0].tangencyPoint);
    const rC1 = Core.distance(g.A, g.solutions[2][1].tangencyPoint) / Core.distance(g.B, g.solutions[2][1].tangencyPoint);
    assert.ok(Math.abs(rA0 - rA1) < 1e-7, "rA0 == rA1");
    assert.ok(Math.abs(rB0 - rB1) < 1e-7, "rB0 == rB1");
    assert.ok(Math.abs(rC0 - rC1) < 1e-7, "rC0 == rC1");
    assert.ok(Math.abs(rA0 * rB0 * rC0 - 1) < 1e-7, "product == 1");
  }
});

check("7. HaA', HbB', HcC' concur at the exact same point K for all 8 tangent-circle combinations", () => {
  const rng = makeRng(606);
  for (let trial = 0; trial < 100; trial++) {
    const s = Core.snapTangent({ ...Core.start(), V: randomAcute(rng) });
    const g = Core.compute(s);
    assert.ok(g.kSpread < 1e-5, `HaA', HbB', HcC' spread: ${g.kSpread}`);
    for (let i = 0; i < 2; i++) {
      for (let j = 0; j < 2; j++) {
        const kTest = Core.lineIntersection(
          g.Ha, g.solutions[0][i].tangencyPoint,
          g.Hb, g.solutions[1][j].tangencyPoint
        );
        assertPtClose(kTest, g.K, 1e-5, "K invariant across tangent circle choices");
      }
    }
  }
});

check("8. K lies on the Euler line OGNH and matches O + (R^2 / (ON^2 + 3R^2/4)) * (H - O)", () => {
  const rng = makeRng(707);
  for (let i = 0; i < 200; i++) {
    const s = Core.snapTangent({ ...Core.start(), V: randomAcute(rng) });
    const g = Core.compute(s);
    const O = g.circle.center;
    const R = g.circle.radius;
    const N = g.circleN.center;
    const H = g.H;
    const dON = Core.distance(O, N);
    const lam = (R * R) / (dON * dON + 0.75 * R * R);
    const Kexact = {
      x: O.x + lam * (H.x - O.x),
      y: O.y + lam * (H.y - O.y),
    };
    assertPtClose(g.K, Kexact, 1e-5, "K matches Euler-line pole formula");
    if (Core.distance(O, g.G) > 1e-3) {
      const cross = Math.abs((g.G.x - O.x) * (g.K.y - O.y) - (g.G.y - O.y) * (g.K.x - O.x)) / Core.distance(O, g.G);
      assert.ok(cross < 1e-5, `K distance to Euler line: ${cross}`);
    }
  }
});

check("9. checkCircleTouching enforces 1-unit tolerance and opposite-side orientation", () => {
  const s = Core.snapTangent(Core.start());
  const g = Core.compute(s);
  assert.ok(g.Ap, "exact tangent accepted");

  // Perturb Oa by 0.002 along bisector (0.4 units) -> still within 1 unit tolerance.
  const sNear = { ...s, coefs: [s.coefs[0] + 0.002, s.coefs[1], s.coefs[2]] };
  assert.ok(Core.compute(sNear).Ap, "small perturbation still accepted");

  // Perturb Oa by 0.05 along bisector (10 units) -> rejected.
  const sFar = { ...s, coefs: [s.coefs[0] + 0.05, s.coefs[1], s.coefs[2]] };
  assert.equal(Core.compute(sFar).Ap, null, "far perturbation rejected");

  // Same-side tangent circle -> rejected by orientation check.
  const sameSideSol = g.solutions[0].find((sol) => sol !== g.targets[0]);
  assert.ok(sameSideSol, "same-side tangent solution exists");
  const sSame = { ...s, coefs: [sameSideSol.coef, s.coefs[1], s.coefs[2]] };
  assert.equal(Core.compute(sSame).Ap, null, "same-side tangent circle rejected");
});

check("10. showPremises disables finished and effectiveShowExtra, matching applet", () => {
  let s = Core.snapTangent(Core.start());
  s = Core.withFlag(s, "showExtra", true);
  let g = Core.compute(s);
  assert.equal(g.finished, true);
  assert.equal(g.effectiveShowExtra, true);
  assert.ok(g.P && g.K);

  s = Core.withFlag(s, "showPremises", true);
  g = Core.compute(s);
  assert.equal(g.allTouching, true);
  assert.equal(g.finished, false, "showPremises turns off finished");
  assert.equal(g.effectiveShowExtra, false, "showPremises suppresses extra");
  assert.equal(g.P, null);
  assert.equal(g.K, null);
});

check("11. withCenter constrains Oa, Ob, Oc to their perpendicular bisectors", () => {
  let s = Core.start();
  const g0 = Core.compute(s);
  s = Core.withCenter(s, 0, { x: 10, y: 10 });
  const g1 = Core.compute(s);
  const dHb = Core.distance(g1.centers[0], g1.Hb);
  const dHc = Core.distance(g1.centers[0], g1.Hc);
  assert.ok(Math.abs(dHb - dHc) < 1e-8, "Oa remains equidistant from Hb and Hc");
  assert.notEqual(s.coefs[0], g0.coefs?.[0]);
});

check("12. Degenerate collinear triangles return valid: false without throwing", () => {
  const s = {
    ...Core.start(),
    V: [{ x: 50, y: 150 }, { x: 200, y: 150 }, { x: 350, y: 150 }],
  };
  const g = Core.compute(s);
  assert.equal(g.valid, false);
});

console.log(`All ${passed} checks passed.`);
