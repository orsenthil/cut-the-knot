// Logic test for Three Tangents Theorem II (ThreeTangents2).
// Run with: node porting/check-three-tangents-2.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../three-tangents-2/three-tangents-2-core.js", import.meta.url), "utf8");
const Core = new Function(src + "; return ThreeTangents2Core;")();

let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks++; };
const near = (a, b, eps, msg) => ok(Math.abs(a - b) <= eps, `${msg}: got ${a}, expected ${b}`);

/**
 * Independent second transcription of ThreeTangents2Canvas.GetCircle(),
 * Perp(), and Draw() using perpendicular-bisector intersection for the
 * circumcenter and explicit ax + by = c line equations for intersections.
 */
function refAppletDraw(A, B, X) {
  // Perpendicular bisector of AB and AX
  const mAB = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const nAB = { x: B.x - A.x, y: B.y - A.y }; // normal to perp bisector = AB
  const cAB = nAB.x * mAB.x + nAB.y * mAB.y;

  const mAX = { x: (A.x + X.x) / 2, y: (A.y + X.y) / 2 };
  const nAX = { x: X.x - A.x, y: X.y - A.y };
  const cAX = nAX.x * mAX.x + nAX.y * mAX.y;

  const det = nAB.x * nAX.y - nAB.y * nAX.x;
  if (Math.abs(det) < 1e-12) return null;
  const O = {
    x: (cAB * nAX.y - nAB.y * cAX) / det,
    y: (nAB.x * cAX - cAB * nAX.x) / det,
  };
  const R = (
    Math.hypot(O.x - A.x, O.y - A.y) +
    Math.hypot(O.x - B.x, O.y - B.y) +
    Math.hypot(O.x - X.x, O.y - X.y)
  ) / 3;

  // Line through p perpendicular to (p - O): (p - O) . (q - p) = 0
  const tangentEq = (p) => {
    const a = p.x - O.x, b = p.y - O.y;
    return { a, b, c: a * p.x + b * p.y };
  };
  const lineEq = (p, q) => {
    const a = q.y - p.y, b = p.x - q.x;
    return { a, b, c: a * p.x + b * p.y };
  };
  const meet = (l1, l2) => {
    const d = l1.a * l2.b - l1.b * l2.a;
    if (Math.abs(d) < 1e-12) return null;
    return {
      x: (l1.c * l2.b - l1.b * l2.c) / d,
      y: (l1.a * l2.c - l1.c * l2.a) / d,
    };
  };

  const tA = tangentEq(A), tB = tangentEq(B), tX = tangentEq(X);
  const E = meet(tA, tX);
  const F = meet(tB, tX);
  const W = meet(tA, tB);
  const G = E && F ? meet(lineEq(A, F), lineEq(B, E)) : null;
  return { O, R, E, F, W, G };
}

/** Signed ratio (P - U) / (V - P) along collinear points U, P, V. */
function signedRatio(U, P, V) {
  const vx = V.x - U.x, vy = V.y - U.y;
  const px = P.x - U.x, py = P.y - U.y;
  const qx = V.x - P.x, qy = V.y - P.y;
  const useX = Math.abs(vx) >= Math.abs(vy);
  return useX ? px / qx : py / qy;
}

/** Check concurrency of three lines given as {a, b, c} (ax + by = c) via 3x3 det. */
function linesConcurrent(l1, l2, l3) {
  const norm = (l) => {
    const s = Math.hypot(l.a, l.b) || 1;
    return { a: l.a / s, b: l.b / s, c: l.c / s };
  };
  const a = norm(l1), b = norm(l2), c = norm(l3);
  // Meet of first two, then distance to third
  const d = a.a * b.b - a.b * b.a;
  if (Math.abs(d) < 1e-12) return NaN;
  const x = (a.c * b.b - a.b * b.c) / d;
  const y = (a.a * b.c - a.c * b.a) / d;
  return Math.abs(c.a * x + c.b * y - c.c);
}

// 1. Default starting state
{
  const s = Core.start();
  const g = Core.compute(s);
  ok(g.valid, "default start is valid");
  ok(g.role === "excircle", "default start is an excircle configuration");
  ok(g.E && g.F && g.W && g.G, "default start has finite E, F, W, G");
  ok(g.concurrencyError < 1e-9, `default start concurrency residual (${g.concurrencyError})`);
  // Full circle fits inside 400x300 viewBox
  ok(
    g.circle.center.x - g.circle.radius > 0 &&
    g.circle.center.x + g.circle.radius < Core.APPLET.width &&
    g.circle.center.y - g.circle.radius > 0 &&
    g.circle.center.y + g.circle.radius < Core.APPLET.height,
    "default circle fits cleanly inside 400x300 board"
  );
}

// 2. Exact applet Reset() coordinates for 400x300
{
  const rp = Core.appletResetPoints(400, 300);
  near(rp.X.x, 133, 1e-9, "Reset X.x");
  near(rp.X.y, 168, 1e-9, "Reset X.y");
  near(rp.A.x, 76, 1e-9, "Reset A.x");
  near(rp.A.y, 195, 1e-9, "Reset A.y");
  near(rp.B.x, 190, 1e-9, "Reset B.x");
  near(rp.B.y, 195, 1e-9, "Reset B.y");
  const g = Core.compute({ ...rp, showNames: true });
  const ref = refAppletDraw(rp.A, rp.B, rp.X);
  ok(g.valid && ref, "Reset configuration is valid");
  ok(g.concurrencyError < 1e-9, "Reset configuration is concurrent");
  near(g.G.x, ref.G.x, 1e-9, "Reset G.x matches independent transcription");
  near(g.G.y, ref.G.y, 1e-9, "Reset G.y matches independent transcription");
}

// 3. Independent second transcription across 120 varied triangles
{
  const angles = [0.1, 0.7, 1.3, 2.0, 2.8, 3.6, 4.4, 5.2, 5.9];
  let tested = 0;
  let maxDiff = 0;
  let maxErr = 0;
  const cx = 195, cy = 152, R = 68;
  for (let i = 0; i < angles.length; i++) {
    for (let j = i + 1; j < angles.length; j++) {
      for (let k = j + 1; k < angles.length; k++) {
        const A = { x: cx + R * Math.cos(angles[i]), y: cy + R * Math.sin(angles[i]) };
        const B = { x: cx + R * Math.cos(angles[j]), y: cy + R * Math.sin(angles[j]) };
        const X = { x: cx + R * Math.cos(angles[k]), y: cy + R * Math.sin(angles[k]) };
        const g = Core.compute({ A, B, X, showNames: true });
        const ref = refAppletDraw(A, B, X);
        if (!g.valid || !ref || !ref.E || !ref.F || !ref.W || !ref.G) continue;
        tested++;
        maxErr = Math.max(maxErr, g.concurrencyError);
        for (const key of ["E", "F", "W", "G"]) {
          maxDiff = Math.max(maxDiff, Math.hypot(g[key].x - ref[key].x, g[key].y - ref[key].y));
        }
      }
    }
  }
  ok(tested >= 80, `tested ${tested} configurations against independent transcription`);
  ok(maxDiff < 1e-7, `max diff vs independent transcription (${maxDiff})`);
  ok(maxErr < 1e-7, `max concurrency error across all ${tested} triples (${maxErr})`);
}

// 4. Incircle case: G is the exact Gergonne point of triangle EFW
{
  // Three angles spaced so O is strictly inside triangle ABX (all arcs < pi)
  const triples = [
    [0.2, 2.3, 4.5],
    [0.5, 2.6, 4.9],
    [0.1, 2.0, 4.1],
    [1.0, 3.2, 5.4],
  ];
  for (const [a1, a2, a3] of triples) {
    const cx = 200, cy = 150, R = 60;
    const A = { x: cx + R * Math.cos(a1), y: cy + R * Math.sin(a1) };
    const B = { x: cx + R * Math.cos(a2), y: cy + R * Math.sin(a2) };
    const X = { x: cx + R * Math.cos(a3), y: cy + R * Math.sin(a3) };
    const g = Core.compute({ A, B, X, showNames: true });
    ok(g.role === "incircle", `triple [${a1},${a2},${a3}] is incircle`);

    // Gergonne point barycentric weights for triangle EFW:
    // opposite sides e = |FW|, f = |WE|, w = |EF|, s = (e+f+w)/2
    // weights: 1/(s-e) at E, 1/(s-f) at F, 1/(s-w) at W
    const eLen = Core.distance(g.F, g.W);
    const fLen = Core.distance(g.W, g.E);
    const wLen = Core.distance(g.E, g.F);
    const s = (eLen + fLen + wLen) / 2;
    const wE = 1 / (s - eLen);
    const wF = 1 / (s - fLen);
    const wW = 1 / (s - wLen);
    const wSum = wE + wF + wW;
    const gergonne = {
      x: (wE * g.E.x + wF * g.F.x + wW * g.W.x) / wSum,
      y: (wE * g.E.y + wF * g.F.y + wW * g.W.y) / wSum,
    };
    const dist = Core.distance(g.G, gergonne);
    ok(dist < 1e-8, `G equals Gergonne point of EFW (dist=${dist})`);
  }
}

// 5. Excircle case: equal tangent lengths and Ceva's signed product = +1
{
  const triples = [
    [0.1, 0.8, 1.7],
    [0.3, 1.2, 2.2],
    [2.0, 2.6, 3.5],
    [4.0, 4.8, 5.5],
  ];
  for (const [a1, a2, a3] of triples) {
    const cx = 200, cy = 150, R = 60;
    const A = { x: cx + R * Math.cos(a1), y: cy + R * Math.sin(a1) };
    const B = { x: cx + R * Math.cos(a2), y: cy + R * Math.sin(a2) };
    const X = { x: cx + R * Math.cos(a3), y: cy + R * Math.sin(a3) };
    const g = Core.compute({ A, B, X, showNames: true });
    ok(g.role === "excircle", `triple [${a1},${a2},${a3}] is excircle`);
    ok(g.concurrencyError < 1e-8, `excircle concurrency error (${g.concurrencyError})`);

    // Equal tangent segments from each vertex of EFW
    near(Core.distance(g.E, A), Core.distance(g.E, X), 1e-8, "|EA| = |EX|");
    near(Core.distance(g.F, B), Core.distance(g.F, X), 1e-8, "|FB| = |FX|");
    near(Core.distance(g.W, A), Core.distance(g.W, B), 1e-8, "|WA| = |WB|");

    // Ceva signed product: (EX/XF) * (FB/BW) * (WA/AE) = 1
    const ceva = signedRatio(g.E, X, g.F) * signedRatio(g.F, B, g.W) * signedRatio(g.W, A, g.E);
    near(ceva, 1, 1e-7, `Ceva signed product in excircle case`);
  }
}

// 6. Projective limit (See-Saw Lemma): two points diametrically opposite -> parallel tangents
{
  const cx = 200, cy = 150, R = 60;
  // AB is horizontal diameter (W at infinity)
  const gW = Core.compute({
    A: { x: cx - R, y: cy },
    B: { x: cx + R, y: cy },
    X: { x: cx + R * Math.cos(0.9), y: cy + R * Math.sin(0.9) },
    showNames: true,
  });
  ok(gW.valid && gW.role === "parallel" && gW.W === null, "AB diameter puts W at infinity");
  ok(gW.E && gW.F && gW.G, "See-Saw case still finds E, F, G");
  ok(gW.concurrencyError < 1e-9, `See-Saw concurrency error (${gW.concurrencyError})`);

  // AX is diameter (E at infinity)
  const gE = Core.compute({
    A: { x: cx - R, y: cy },
    B: { x: cx + R * Math.cos(1.1), y: cy + R * Math.sin(1.1) },
    X: { x: cx + R, y: cy },
    showNames: true,
  });
  ok(gE.valid && gE.role === "parallel" && gE.E === null && gE.concurrencyError < 1e-9,
    "AX diameter puts E at infinity and stays concurrent");

  // BX is diameter (F at infinity)
  const gF = Core.compute({
    A: { x: cx + R * Math.cos(2.1), y: cy + R * Math.sin(2.1) },
    B: { x: cx - R, y: cy },
    X: { x: cx + R, y: cy },
    showNames: true,
  });
  ok(gF.valid && gF.role === "parallel" && gF.F === null && gF.concurrencyError < 1e-9,
    "BX diameter puts F at infinity and stays concurrent");
}

// 7. Projective generalization to ellipses: x^2/a^2 + y^2/b^2 = 1
{
  const a = 5, b = 3;
  const ptOnEllipse = (t) => ({ x: a * Math.cos(t), y: b * Math.sin(t) });
  const tanEllipse = (p) => ({ a: p.x / (a * a), b: p.y / (b * b), c: 1 });
  const meet = (l1, l2) => {
    const d = l1.a * l2.b - l1.b * l2.a;
    return { x: (l1.c * l2.b - l1.b * l2.c) / d, y: (l1.a * l2.c - l1.c * l2.a) / d };
  };
  const line = (p, q) => ({ a: q.y - p.y, b: p.x - q.x, c: (q.y - p.y) * p.x + (p.x - q.x) * p.y });

  const ts = [[0.2, 1.4, 3.1], [0.5, 2.5, 4.7], [0.1, 0.9, 2.1]];
  for (const [t1, t2, t3] of ts) {
    const U = ptOnEllipse(t1), V = ptOnEllipse(t2), W = ptOnEllipse(t3);
    const P = meet(tanEllipse(V), tanEllipse(W));
    const Q = meet(tanEllipse(W), tanEllipse(U));
    const R = meet(tanEllipse(U), tanEllipse(V));
    const err = linesConcurrent(line(P, U), line(Q, V), line(R, W));
    ok(err < 1e-9, `ellipse Three Tangents concurrency (err=${err})`);
  }
}

// 8. Projective generalization to parabolas: y = x^2
{
  const ptOnParab = (t) => ({ x: t, y: t * t });
  // Tangent at (t, t^2): 2tx - y = t^2
  const tanParab = (t) => ({ a: 2 * t, b: -1, c: t * t });
  const meet = (l1, l2) => {
    const d = l1.a * l2.b - l1.b * l2.a;
    return { x: (l1.c * l2.b - l1.b * l2.c) / d, y: (l1.a * l2.c - l1.c * l2.a) / d };
  };
  const line = (p, q) => ({ a: q.y - p.y, b: p.x - q.x, c: (q.y - p.y) * p.x + (p.x - q.x) * p.y });

  for (const [t1, t2, t3] of [[-2, 0.5, 3], [-1.5, -0.2, 2.4], [0.1, 1.2, 4.5]]) {
    const U = ptOnParab(t1), V = ptOnParab(t2), W = ptOnParab(t3);
    const P = meet(tanParab(t2), tanParab(t3));
    const Q = meet(tanParab(t3), tanParab(t1));
    const R = meet(tanParab(t1), tanParab(t2));
    const err = linesConcurrent(line(P, U), line(Q, V), line(R, W));
    ok(err < 1e-9, `parabola Three Tangents concurrency (err=${err})`);
  }
}

// 9. Projective generalization to hyperbolas: x * y = 1 (including both branches)
{
  const ptOnHyp = (t) => ({ x: t, y: 1 / t });
  // Tangent at (t, 1/t): (1/t)x + t y = 2
  const tanHyp = (t) => ({ a: 1 / t, b: t, c: 2 });
  const meet = (l1, l2) => {
    const d = l1.a * l2.b - l1.b * l2.a;
    return { x: (l1.c * l2.b - l1.b * l2.c) / d, y: (l1.a * l2.c - l1.c * l2.a) / d };
  };
  const line = (p, q) => ({ a: q.y - p.y, b: p.x - q.x, c: (q.y - p.y) * p.x + (p.x - q.x) * p.y });

  for (const [t1, t2, t3] of [[0.4, 1.5, 3.2], [-2.5, 0.6, 2.0], [-3.0, -0.5, 1.8]]) {
    const U = ptOnHyp(t1), V = ptOnHyp(t2), W = ptOnHyp(t3);
    const P = meet(tanHyp(t2), tanHyp(t3));
    const Q = meet(tanHyp(t3), tanHyp(t1));
    const R = meet(tanHyp(t1), tanHyp(t2));
    const err = linesConcurrent(line(P, U), line(Q, V), line(R, W));
    ok(err < 1e-9, `hyperbola Three Tangents concurrency (err=${err})`);
  }
}

// 10. Degenerate / collinear points handled cleanly
{
  const col = Core.compute({
    A: { x: 80, y: 150 },
    B: { x: 200, y: 150 },
    X: { x: 320, y: 150 },
    showNames: true,
  });
  ok(!col.valid && col.role === "degenerate" && col.circle === null, "collinear points -> valid: false");

  const dup = Core.compute({
    A: { x: 150, y: 150 },
    B: { x: 150, y: 150 },
    X: { x: 250, y: 200 },
    showNames: true,
  });
  ok(!dup.valid && dup.circle === null, "coincident points -> valid: false");
}

// 11. State transitions: withPoint clamping and withFlag
{
  const s0 = Core.start();
  const s1 = Core.withPoint(s0, "A", { x: -50, y: 999 });
  near(s1.A.x, Core.APPLET.margin, 1e-9, "withPoint clamps min x");
  near(s1.A.y, Core.APPLET.height - Core.APPLET.margin, 1e-9, "withPoint clamps max y");
  ok(s0.A.x !== s1.A.x, "withPoint does not mutate previous state");
  ok(Core.withPoint(s0, "Z", { x: 100, y: 100 }) === s0, "unknown point name ignored");

  const s2 = Core.withFlag(s0, "showNames", false);
  ok(s2.showNames === false && s0.showNames === true, "withFlag toggles showNames immutably");
  ok(Core.withFlag(s0, "bogus", true) === s0, "unknown flag ignored");
}

console.log(`ok (${checks} checks)`);
