#!/usr/bin/env node
// Logic check for three-tangents-ptolemy/three-tangents-ptolemy-core.js.
// Transcribes ThreeTangentsPtolemyCanvas.Compute() independently (using
// quadratic line-circle intersection for SecondPoint + Other) and verifies
// every mathematical claim from the cut-the-knot page across external and
// internal tangency, all three arcs, and degenerate boundary cases.

import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(
  new URL("../three-tangents-ptolemy/three-tangents-ptolemy-core.js", import.meta.url),
  "utf8"
);
const Core = new Function(src + "; return ThreeTangentsPtolemyCore;")();

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("ok -", name);
}

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const dot = (ax, ay, bx, by) => ax * bx + ay * by;

// Deterministic PRNG (mulberry32) for repeatable geometry sweeps.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Independent second transcription of ThreeTangentsPtolemyCanvas.Compute()
// using direct perpendicular-bisector circumcenter, quadratic line-circle
// intersection for SecondPoint + Other, and algebraic circle-tangent points.
function appletReference(A, B, C, S) {
  // Circumcenter via intersection of perpendicular bisectors of AB and AC.
  const m1x = (A.x + B.x) / 2, m1y = (A.y + B.y) / 2;
  const n1x = -(B.y - A.y), n1y = B.x - A.x;
  const m2x = (A.x + C.x) / 2, m2y = (A.y + C.y) / 2;
  const n2x = -(C.y - A.y), n2y = C.x - A.x;
  const det = n1x * n2y - n1y * n2x;
  if (Math.abs(det) < 1e-9) return null;
  const t = ((m2x - m1x) * n2y - (m2y - m1y) * n2x) / det;
  const O = { x: m1x + t * n1x, y: m1y + t * n1y };
  const r = (dist(O, A) + dist(O, B) + dist(O, C)) / 3;

  const dOS = dist(O, S);
  if (dOS < 1e-6) return null;
  const rho = Math.abs(dOS - r);
  const M = {
    x: O.x + (r / dOS) * (S.x - O.x),
    y: O.y + (r / dOS) * (S.y - O.y),
  };

  // Literal SecondPoint(P): intersect line PM with circle (S, rho) via quadratic,
  // then Other(pts, M) picks the root farther from M.
  function secondPoint(P) {
    const dx = M.x - P.x;
    const dy = M.y - P.y;
    const a = dx * dx + dy * dy;
    if (a < 1e-12 || rho < 1e-12) return { x: M.x, y: M.y };
    const fx = P.x - S.x;
    const fy = P.y - S.y;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - rho * rho;
    const disc = Math.max(0, b * b - 4 * a * c);
    const sq = Math.sqrt(disc);
    const u1 = (-b + sq) / (2 * a);
    const u2 = (-b - sq) / (2 * a);
    const p1 = { x: P.x + u1 * dx, y: P.y + u1 * dy };
    const p2 = { x: P.x + u2 * dx, y: P.y + u2 * dy };
    return dist(p1, M) > dist(p2, M) ? p1 : p2;
  }

  // Tangent point from P to (S, rho) on the same side of PS as Q.
  function tangentFrom(P, Q) {
    if (rho < 1e-9) return { x: S.x, y: S.y };
    const d = dist(P, S);
    if (d <= rho + 1e-9) return { x: M.x, y: M.y };
    const phi = Math.atan2(P.y - S.y, P.x - S.x);
    const alpha = Math.acos(rho / d);
    const cand1 = { x: S.x + rho * Math.cos(phi + alpha), y: S.y + rho * Math.sin(phi + alpha) };
    const cand2 = { x: S.x + rho * Math.cos(phi - alpha), y: S.y + rho * Math.sin(phi - alpha) };
    const cross = (u, v, w) => (v.x - u.x) * (w.y - u.y) - (v.y - u.y) * (w.x - u.x);
    const sQ = cross(P, S, Q);
    const s1 = cross(P, S, cand1);
    return s1 * sQ > 0 ? cand1 : cand2;
  }

  return {
    O, r, rho, M,
    Ta: tangentFrom(A, B),
    Tb: tangentFrom(B, C),
    Tc: tangentFrom(C, A),
    Ap: secondPoint(A),
    Bp: secondPoint(B),
    Cp: secondPoint(C),
  };
}

// Generate 500 diverse non-degenerate configurations covering external tangency,
// internal tangency ((S) inside (ABC)), and all three arcs AB, BC, CA.
const rng = mulberry32(20261208);
const samples = [];
for (let i = 0; i < 500; i++) {
  const cx = 180 + rng() * 200;
  const cy = 160 + rng() * 180;
  const rad = 50 + rng() * 110;
  // Pick three well-separated angles for A, B, C.
  const base = rng() * 2 * Math.PI;
  const g1 = 0.4 + rng() * 1.5;
  const g2 = 0.4 + rng() * 1.5;
  const aA = base;
  const aB = base + g1;
  const aC = base + g1 + g2;
  const A = { x: cx + rad * Math.cos(aA), y: cy + rad * Math.sin(aA) };
  const B = { x: cx + rad * Math.cos(aB), y: cy + rad * Math.sin(aB) };
  const C = { x: cx + rad * Math.cos(aC), y: cy + rad * Math.sin(aC) };
  // Alternate external (dOS > r) and internal (0 < dOS < r) tangency.
  const aS = rng() * 2 * Math.PI;
  const factor = i % 2 === 0 ? (1.15 + rng() * 1.1) : (0.15 + rng() * 0.7);
  const S = { x: cx + rad * factor * Math.cos(aS), y: cy + rad * factor * Math.sin(aS) };
  samples.push({ A, B, C, S, showNames: true, showExtra: false });
}

check("initial configuration matches Reset() at 560x500", () => {
  const st = Core.start();
  const g = Core.compute(st);
  assert.equal(g.valid, true);
  assert.equal(Core.APPLET.width, 560);
  assert.equal(Core.APPLET.height, 500);
  assert.equal(g.tangency, "external");
  assert.ok(Math.abs(g.abcCircle.radius - 125) < 0.2);
  assert.ok(Math.abs(g.sCircle.radius - 20) < 0.2);
  assert.equal(g.arc, "CA");
  assert.equal(g.opposite, "B");
  assert.ok(g.casey.error < 1e-8);
  assert.ok(g.ptolemy.error < 1e-8);
});

check("independent transcription agrees across 500 external and internal cases", () => {
  for (const st of samples) {
    const g = Core.compute(st);
    const ref = appletReference(st.A, st.B, st.C, st.S);
    assert.ok(g.valid && ref);
    assert.ok(dist(g.abcCircle.center, ref.O) < 1e-7);
    assert.ok(Math.abs(g.abcCircle.radius - ref.r) < 1e-7);
    assert.ok(Math.abs(g.sCircle.radius - ref.rho) < 1e-7);
    assert.ok(dist(g.M, ref.M) < 1e-7);
    assert.ok(dist(g.Ta, ref.Ta) < 1e-7);
    assert.ok(dist(g.Tb, ref.Tb) < 1e-7);
    assert.ok(dist(g.Tc, ref.Tc) < 1e-7);
    assert.ok(dist(g.Ap, ref.Ap) < 1e-6);
    assert.ok(dist(g.Bp, ref.Bp) < 1e-6);
    assert.ok(dist(g.Cp, ref.Cp) < 1e-6);
  }
});

check("circles (ABC) and (S) are tangent at M with O, M, S collinear", () => {
  let extCount = 0;
  let intCount = 0;
  for (const st of samples) {
    const g = Core.compute(st);
    const O = g.abcCircle.center;
    const { r, rho, dOS } = g.lengths;
    assert.ok(Math.abs(dist(O, g.M) - r) < 1e-8);
    assert.ok(Math.abs(dist(st.S, g.M) - rho) < 1e-8);
    assert.ok(Math.abs(Core.signedArea2(O, g.M, st.S)) < 1e-6);
    if (g.tangency === "external") {
      extCount++;
      assert.ok(Math.abs(dOS - (r + rho)) < 1e-8);
    } else {
      intCount++;
      assert.ok(Math.abs(dOS - (r - rho)) < 1e-8);
    }
  }
  assert.equal(extCount, 250);
  assert.equal(intCount, 250);
});

check("ATa, BTb, CTc are true tangents to (S)", () => {
  for (const st of samples) {
    const g = Core.compute(st);
    const { S } = st;
    const { rho } = g.lengths;
    for (const [P, T] of [[st.A, g.Ta], [st.B, g.Tb], [st.C, g.Tc]]) {
      assert.ok(Math.abs(dist(S, T) - rho) < 1e-8);
      // Radius ST perpendicular to tangent PT.
      const perp = dot(T.x - S.x, T.y - S.y, P.x - T.x, P.y - T.y);
      assert.ok(Math.abs(perp) < 1e-6);
      // Pythagorean relation: PT^2 + rho^2 = PS^2.
      const pt2 = dist(P, T) ** 2;
      const ps2 = dist(P, S) ** 2;
      assert.ok(Math.abs(pt2 + rho * rho - ps2) < 1e-5);
    }
  }
});

check("center of similitude: A'M/AM = B'M/BM = C'M/CM = rho/r", () => {
  for (const st of samples) {
    const g = Core.compute(st);
    const { r, rho, AM, BM, CM, ApM, BpM, CpM } = g.lengths;
    const target = rho / r;
    for (const [P, Pp, PM, PpM] of [
      [st.A, g.Ap, AM, ApM],
      [st.B, g.Bp, BM, BpM],
      [st.C, g.Cp, CM, CpM],
    ]) {
      assert.ok(Math.abs(dist(st.S, Pp) - rho) < 1e-7);
      assert.ok(Math.abs(Core.signedArea2(P, g.M, Pp)) < 1e-5);
      if (PM > 1e-3) {
        assert.ok(Math.abs(PpM / PM - target) < 1e-8);
      }
    }
  }
});

check("secant ratio AA'/AM = (r +- rho)/r (and page's (r +- rho)/rho fails)", () => {
  let pageWrongCount = 0;
  for (const st of samples) {
    const g = Core.compute(st);
    const { r, rho, AM, BM, CM, AAp, BBp, CCp } = g.lengths;
    const sign = g.tangency === "external" ? 1 : -1;
    const truth = (r + sign * rho) / r;
    const pageFormula = (r + sign * rho) / rho;
    for (const [PM, PPp] of [[AM, AAp], [BM, BBp], [CM, CCp]]) {
      if (PM > 1e-3) {
        assert.ok(Math.abs(PPp / PM - truth) < 1e-8);
      }
    }
    if (Math.abs(r - rho) > 5 && AM > 1) {
      if (Math.abs(AAp / AM - pageFormula) > 0.05) pageWrongCount++;
    }
  }
  assert.ok(pageWrongCount > 450, "expected page's (r +- rho)/rho to fail almost everywhere");
});

check("Power of a Point: AM*AA' = ATa^2, BM*BB' = BTb^2, CM*CC' = CTc^2", () => {
  for (const st of samples) {
    const g = Core.compute(st);
    const { AM, BM, CM, AAp, BBp, CCp, ATa, BTb, CTc } = g.lengths;
    assert.ok(Math.abs(AM * AAp - ATa * ATa) < 1e-5);
    assert.ok(Math.abs(BM * BBp - BTb * BTb) < 1e-5);
    assert.ok(Math.abs(CM * CCp - CTc * CTc) < 1e-5);
  }
});

check("constant ratio AM/ATa = sqrt(r/(r +- rho)) (and page's sqrt(rho/(r +- rho)) fails)", () => {
  let tested = 0;
  let pageWrongCount = 0;
  for (const st of samples) {
    const g = Core.compute(st);
    const { r, rho, AM, BM, CM, ATa, BTb, CTc } = g.lengths;
    const sign = g.tangency === "external" ? 1 : -1;
    const truth = Math.sqrt(r / (r + sign * rho));
    const pageFormula = Math.sqrt(rho / (r + sign * rho));
    for (const [PM, PT] of [[AM, ATa], [BM, BTb], [CM, CTc]]) {
      if (PT > 1e-3) {
        assert.ok(Math.abs(PM / PT - truth) < 1e-6);
      }
      assert.ok(Math.abs(PM - PT * truth) < 1e-7);
    }
    if (Math.abs(r - rho) > 5 && ATa > 1) {
      tested++;
      if (Math.abs(AM / ATa - pageFormula) > 1e-2) pageWrongCount++;
    }
  }
  assert.ok(tested > 400 && pageWrongCount === tested,
    `expected page's sqrt(rho/(r +- rho)) to fail on all ${tested} cases with r != rho (failed on ${pageWrongCount})`);
});

check("Three-point Casey and Ptolemy hold on all three arcs (AB, BC, CA)", () => {
  const arcCounts = { AB: 0, BC: 0, CA: 0 };
  for (const st of samples) {
    const g = Core.compute(st);
    arcCounts[g.arc]++;
    assert.ok(g.casey.error < 1e-6, `Casey error ${g.casey.error}`);
    assert.ok(g.ptolemy.error < 1e-6, `Ptolemy error ${g.ptolemy.error}`);
  }
  assert.ok(arcCounts.AB > 50 && arcCounts.BC > 50 && arcCounts.CA > 50);
});

check("point-circle limit (S on circumcircle, rho = 0) reduces Casey to Ptolemy", () => {
  const base = Core.start();
  const g0 = Core.compute(base);
  const O = g0.abcCircle.center;
  const r = g0.abcCircle.radius;
  // Place S right on arc AB (angle pi/2, between A at pi/6 and B at 5*pi/6).
  const S = { x: O.x + r * Math.cos(Math.PI / 2), y: O.y + r * Math.sin(Math.PI / 2) };
  const g = Core.compute({ ...base, S });
  assert.equal(g.valid, true);
  assert.equal(g.tangency, "point");
  assert.equal(g.arc, "AB");
  assert.ok(g.sCircle.radius < 1e-9);
  assert.ok(Math.abs(g.lengths.ATa - g.lengths.AM) < 1e-8);
  assert.ok(Math.abs(g.lengths.BTb - g.lengths.BM) < 1e-8);
  assert.ok(Math.abs(g.lengths.CTc - g.lengths.CM) < 1e-8);
  assert.ok(g.casey.error < 1e-8);
  assert.equal(g.casey.formula, "BC·ATa + AC·BTb = AB·CTc");
});

check("vertex-tangency limit (M = A) gives ATa = 0 and exact identity", () => {
  const base = Core.start();
  const g0 = Core.compute(base);
  const O = g0.abcCircle.center;
  // Put S on ray OA beyond A, so M coincides with A.
  const S = { x: O.x + 1.4 * (base.A.x - O.x), y: O.y + 1.4 * (base.A.y - O.y) };
  const g = Core.compute({ ...base, S });
  assert.equal(g.valid, true);
  assert.ok(dist(g.M, base.A) < 1e-8);
  assert.ok(g.lengths.ATa < 1e-7);
  assert.ok(dist(g.Ta, base.A) < 1e-7);
  assert.ok(dist(g.Ap, base.A) < 1e-7);
  assert.ok(g.casey.error < 1e-6);
});

check("degenerate collinear ABC and concentric S = O report valid = false", () => {
  const flat = {
    A: { x: 100, y: 200 },
    B: { x: 250, y: 200 },
    C: { x: 400, y: 200 },
    S: { x: 300, y: 120 },
    showNames: true,
    showExtra: false,
  };
  const gf = Core.compute(flat);
  assert.equal(gf.valid, false);
  assert.equal(gf.reason, "collinear");

  const st = Core.start();
  const O = Core.compute(st).abcCircle.center;
  const gc = Core.compute({ ...st, S: O });
  assert.equal(gc.valid, false);
  assert.equal(gc.reason, "concentric");
});

check("withPoint clamps to board margin and withFlag toggles cleanly", () => {
  const st0 = Core.start();
  const st1 = Core.withPoint(st0, "S", { x: -50, y: 9999 });
  assert.equal(st1.S.x, Core.APPLET.margin);
  assert.equal(st1.S.y, Core.APPLET.height - Core.APPLET.margin);
  assert.notEqual(st1, st0);
  assert.equal(Core.withPoint(st0, "Z", { x: 10, y: 10 }), st0);

  const st2 = Core.withFlag(st0, "showExtra", true);
  assert.equal(st2.showExtra, true);
  assert.equal(st0.showExtra, false);
  assert.equal(Core.withFlag(st0, "bogus", true), st0);
});

console.log(`All ${passed} checks passed.`);
