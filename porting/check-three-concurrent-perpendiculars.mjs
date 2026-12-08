// Logic test for Three Concurrent Perpendiculars ("Simson Line in Disguise").
// Compares the core against an independent second transcription of the applet
// and verifies every claim (and documents every typo) on the cut-the-knot page.
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(
  new URL("../three-concurrent-perpendiculars/three-concurrent-perpendiculars-core.js", import.meta.url),
  "utf8"
);
const Core = new Function(src + "; return ThreeConcurrentPerpendicularsCore;")();

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("ok -", name);
}

// ---------- Independent second transcription (vector / normal form) ----------

const EPS = 1e-9;
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dot = (a, b) => a.x * b.x + a.y * b.y;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const mid = (a, b) => ({ x: 0.5 * (a.x + b.x), y: 0.5 * (a.y + b.y) });

// Solve n1 . X = c1, n2 . X = c2 via Cramer's rule.
function solveLines(n1, c1, n2, c2) {
  const det = n1.x * n2.y - n1.y * n2.x;
  if (Math.abs(det) < EPS) return null;
  return { x: (c1 * n2.y - n1.y * c2) / det, y: (n1.x * c2 - c1 * n2.x) / det };
}

// Line through p with normal n: n . X = n . p
function intersectNormal(p1, n1, p2, n2) {
  return solveLines(n1, dot(n1, p1), n2, dot(n2, p2));
}

// Circumcenter via intersection of two perpendicular bisectors.
function circumcenterBisectors(a, b, c) {
  const n1 = sub(b, a), m1 = mid(a, b);
  const n2 = sub(c, a), m2 = mid(a, c);
  return intersectNormal(m1, n1, m2, n2);
}

function secondTranscription(A, B, C, D) {
  const perp = (v) => ({ x: -v.y, y: v.x });
  // DE perp DA (normal to DE is DA), E on BC (normal to BC is perp(C-B))
  const E = intersectNormal(D, sub(A, D), B, perp(sub(C, B)));
  const F = intersectNormal(D, sub(B, D), C, perp(sub(A, C)));
  const G = intersectNormal(D, sub(C, D), A, perp(sub(B, A)));
  if (!E || !F || !G) return null;

  const Em = mid(D, E), Fm = mid(D, F), Gm = mid(D, G);
  const Ap = circumcenterBisectors(D, F, G);
  const Bp = circumcenterBisectors(D, G, E);
  const Cp = circumcenterBisectors(D, E, F);
  if (!Ap || !Bp || !Cp) return null;

  const AA = intersectNormal(Bp, perp(sub(Cp, Bp)), B, perp(sub(C, B)));
  const BB = intersectNormal(Cp, perp(sub(Ap, Cp)), C, perp(sub(A, C)));
  const CC = intersectNormal(Ap, perp(sub(Bp, Ap)), A, perp(sub(B, A)));
  const O = circumcenterBisectors(Ap, Bp, Cp);
  if (!O) return null;
  const R = dist(O, Ap);

  // Dp: through C' parallel to AB (normal perp(B-A)), through A' parallel to BC (normal perp(C-B))
  const Dp = intersectNormal(Cp, perp(sub(B, A)), Ap, perp(sub(C, B)));
  if (!Dp) return null;

  return { E, F, G, Em, Fm, Gm, Ap, Bp, Cp, AA, BB, CC, O, R, Dp };
}

function nearPt(a, b, tol, msg) {
  assert.ok(a && b, `${msg}: missing point`);
  const d = dist(a, b);
  assert.ok(d <= tol, `${msg}: distance ${d} > ${tol}`);
}

// Deterministic PRNG for 200 varied configurations (acute, obtuse, right, D inside & outside).
let seed = 202607424;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

const configs = [];
// Start with the applet's own initial configuration.
{
  const s0 = Core.start();
  configs.push({ A: s0.A, B: s0.B, C: s0.C, D: s0.D, tag: "start" });
}
// Add an explicit obtuse triangle and a right triangle with D outside.
configs.push(
  { A: { x: 100, y: 120 }, B: { x: 200, y: 420 }, C: { x: 480, y: 390 }, D: { x: 260, y: 200 }, tag: "obtuse-outside" },
  { A: { x: 140, y: 120 }, B: { x: 140, y: 400 }, C: { x: 420, y: 400 }, D: { x: 250, y: 260 }, tag: "right-inside" }
);
while (configs.length < 200) {
  const A = { x: 40 + rand() * 520, y: 40 + rand() * 470 };
  const B = { x: 40 + rand() * 520, y: 40 + rand() * 470 };
  const C = { x: 40 + rand() * 520, y: 40 + rand() * 470 };
  const D = { x: 40 + rand() * 520, y: 40 + rand() * 470 };
  const area2 = Math.abs(cross(sub(B, A), sub(C, A)));
  if (area2 < 2000) continue;
  const g = Core.compute({ ...Core.start(), A, B, C, D });
  if (!g.E || !g.F || !g.G || !g.Ap || !g.Bp || !g.Cp || !g.outerCircle || !g.Dp) continue;
  if (g.outerCircle.radius > 1e5 || dist(g.E, g.F) < 1 || dist(g.F, g.G) < 1 || dist(g.G, g.E) < 1) continue;
  if (Math.max(dist(D, g.E), dist(D, g.F), dist(D, g.G), dist(D, g.Dp)) > 1e5) continue;
  configs.push({ A, B, C, D, tag: `rand-${configs.length}` });
}

// ------------------------------------------------------------------ Checks

check("1. Initial configuration matches init() at 600x550", () => {
  const s = Core.start();
  assert.deepEqual(s.A, { x: 240, y: 110 });
  assert.deepEqual(s.B, { x: 150, y: 412 });
  assert.deepEqual(s.C, { x: 300, y: 378 });
  assert.deepEqual(s.D, { x: 230, y: 300 });
  assert.equal(s.showNames, false);
  assert.equal(s.showPremise, false);
  assert.equal(s.showStatement, false);
  assert.equal(s.showHint, false);
});

check("2. Core agrees with independent second transcription over 200 configurations", () => {
  for (const cfg of configs) {
    const g = Core.compute({ ...Core.start(), ...cfg });
    const r = secondTranscription(cfg.A, cfg.B, cfg.C, cfg.D);
    assert.ok(r, `second transcription failed on ${cfg.tag}`);
    const scale = Math.max(1, r.R, dist(cfg.D, r.E), dist(cfg.D, r.F), dist(cfg.D, r.G));
    const tol = 1e-6 * scale;
    nearPt(g.E, r.E, tol, `${cfg.tag} E`);
    nearPt(g.F, r.F, tol, `${cfg.tag} F`);
    nearPt(g.G, r.G, tol, `${cfg.tag} G`);
    nearPt(g.Em, r.Em, tol, `${cfg.tag} Em`);
    nearPt(g.Fm, r.Fm, tol, `${cfg.tag} Fm`);
    nearPt(g.Gm, r.Gm, tol, `${cfg.tag} Gm`);
    nearPt(g.Ap, r.Ap, tol, `${cfg.tag} A'`);
    nearPt(g.Bp, r.Bp, tol, `${cfg.tag} B'`);
    nearPt(g.Cp, r.Cp, tol, `${cfg.tag} C'`);
    nearPt(g.outerCircle.center, r.O, tol, `${cfg.tag} O`);
    assert.ok(Math.abs(g.outerCircle.radius - r.R) <= tol, `${cfg.tag} R`);
    nearPt(g.Dp, r.Dp, tol, `${cfg.tag} D'`);
  }
});

check("3. Premise: DE perp DA (E on BC), DF perp DB (F on CA), DG perp DC (G on AB)", () => {
  for (const cfg of configs) {
    const { A, B, C, D } = cfg;
    const g = Core.compute({ ...Core.start(), A, B, C, D });
    const cos = (u, v) => Math.abs(dot(u, v)) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y));
    assert.ok(cos(sub(g.E, D), sub(A, D)) < 1e-10, `${cfg.tag}: DE not perp DA`);
    assert.ok(cos(sub(g.F, D), sub(B, D)) < 1e-10, `${cfg.tag}: DF not perp DB`);
    assert.ok(cos(sub(g.G, D), sub(C, D)) < 1e-10, `${cfg.tag}: DG not perp DC`);
    const scale = Math.max(1, dist(D, g.E), dist(D, g.F), dist(D, g.G));
    assert.ok(Core.pointLineDistance(g.E, B, C) < 1e-8 * scale, `${cfg.tag}: E not on BC`);
    assert.ok(Core.pointLineDistance(g.F, C, A) < 1e-8 * scale, `${cfg.tag}: F not on CA`);
    assert.ok(Core.pointLineDistance(g.G, A, B) < 1e-8 * scale, `${cfg.tag}: G not on AB`);
  }
});

check("4. Main theorem: E, F, G are collinear and satisfy Menelaus's signed ratio product = -1", () => {
  const signedRatio = (P, Q, X) => {
    const u = sub(X, P), v = sub(Q, X);
    const dir = sub(Q, P);
    return dot(u, dir) / dot(v, dir);
  };
  for (const cfg of configs) {
    const { A, B, C, D } = cfg;
    const g = Core.compute({ ...Core.start(), A, B, C, D });
    const [p, q] = g.efgSpan;
    const midPt = [g.E, g.F, g.G].find((x) => x !== p && x !== q);
    const scale = Math.max(1, dist(p, q));
    assert.ok(Core.pointLineDistance(midPt, p, q) < 1e-7 * scale, `${cfg.tag}: E, F, G not collinear`);

    const prod = signedRatio(B, C, g.E) * signedRatio(C, A, g.F) * signedRatio(A, B, g.G);
    assert.ok(Math.abs(prod + 1) < 1e-6, `${cfg.tag}: Menelaus product ${prod} != -1`);
  }
});

check("5. Page cyclic relabeling produces the exact same three collinear points", () => {
  const s = Core.start();
  const g = Core.compute(s);
  const { A, B, C, D } = s;
  // Page text: DE perp DC (E on BA), DF perp DA (F on BC), DG perp DB (G on AC)
  const E_page = Core.intersect(D, Core.rotate90(D, C), B, A);
  const F_page = Core.intersect(D, Core.rotate90(D, A), B, C);
  const G_page = Core.intersect(D, Core.rotate90(D, B), A, C);
  nearPt(E_page, g.G, 1e-9, "E_page == G_applet");
  nearPt(F_page, g.E, 1e-9, "F_page == E_applet");
  nearPt(G_page, g.F, 1e-9, "G_page == F_applet");
});

check("6. Center lines are perpendicular bisectors of DE, DF, DG (and page B'C' typo checked)", () => {
  for (const cfg of configs) {
    const { D } = cfg;
    const g = Core.compute({ ...Core.start(), ...cfg });
    const pairs = [
      [g.Bp, g.Cp, g.E, g.Em, "B'C'", "DE"],
      [g.Cp, g.Ap, g.F, g.Fm, "C'A'", "DF"],
      [g.Ap, g.Bp, g.G, g.Gm, "A'B'", "DG"],
    ];
    for (const [P, Q, X, Xm, lineName, chordName] of pairs) {
      const u = sub(Q, P), v = sub(X, D);
      const cos = Math.abs(dot(u, v)) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y));
      assert.ok(cos < 1e-8, `${cfg.tag}: ${lineName} not perp to ${chordName}`);
      const scale = Math.max(1, dist(P, Q), dist(D, X));
      assert.ok(Core.pointLineDistance(Xm, P, Q) < 1e-7 * scale, `${cfg.tag}: ${Xm} not on ${lineName}`);
    }
  }
  // Explicitly confirm the page's typo on the starting triangle:
  // C(DFG) has center A' and C(DGE) has center B', so their center line is A'B', NOT B'C'.
  const g0 = Core.compute(Core.start());
  const distGmToApBp = Core.pointLineDistance(g0.Gm, g0.Ap, g0.Bp);
  const distGmToBpCp = Core.pointLineDistance(g0.Gm, g0.Bp, g0.Cp);
  assert.ok(distGmToApBp < 1e-9, "Gm lies on A'B'");
  assert.ok(distGmToBpCp > 50, "Gm does NOT lie on B'C' (confirming page typo)");
});

check("7. Sides of A'B'C' are parallel to cevians AD, BD, CD", () => {
  for (const cfg of configs) {
    const { A, B, C, D } = cfg;
    const g = Core.compute({ ...Core.start(), A, B, C, D });
    const sin = (u, v) => Math.abs(cross(u, v)) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y));
    assert.ok(sin(sub(g.Cp, g.Bp), sub(D, A)) < 1e-8, `${cfg.tag}: B'C' not parallel to AD`);
    assert.ok(sin(sub(g.Ap, g.Cp), sub(D, B)) < 1e-8, `${cfg.tag}: C'A' not parallel to BD`);
    assert.ok(sin(sub(g.Bp, g.Ap), sub(D, C)) < 1e-8, `${cfg.tag}: A'B' not parallel to CD`);
  }
});

check("8. Simson line in disguise: D lies on C(A'B'C') and Em, Fm, Gm are its pedal points", () => {
  for (const cfg of configs) {
    const { D } = cfg;
    const g = Core.compute({ ...Core.start(), ...cfg });
    const { center: O, radius: R } = g.outerCircle;
    assert.ok(Math.abs(dist(O, D) - R) < 1e-7 * R, `${cfg.tag}: D not on circumcircle of A'B'C'`);
    const scale = Math.max(1, R);
    nearPt(Core.foot(D, g.Bp, g.Cp), g.Em, 1e-7 * scale, `${cfg.tag}: Em is foot of D on B'C'`);
    nearPt(Core.foot(D, g.Cp, g.Ap), g.Fm, 1e-7 * scale, `${cfg.tag}: Fm is foot of D on C'A'`);
    nearPt(Core.foot(D, g.Ap, g.Bp), g.Gm, 1e-7 * scale, `${cfg.tag}: Gm is foot of D on A'B'`);
  }
});

check("9. Maxwell's theorem: third cevian B'D' is parallel to CA", () => {
  for (const cfg of configs) {
    const { A, B, C } = cfg;
    const g = Core.compute({ ...Core.start(), ...cfg });
    const sin = (u, v) => Math.abs(cross(u, v)) / (Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y));
    assert.ok(sin(sub(g.Dp, g.Ap), sub(C, B)) < 1e-8, `${cfg.tag}: A'D' not parallel to BC`);
    assert.ok(sin(sub(g.Dp, g.Bp), sub(A, C)) < 1e-8, `${cfg.tag}: B'D' not parallel to CA`);
    assert.ok(sin(sub(g.Dp, g.Cp), sub(B, A)) < 1e-8, `${cfg.tag}: C'D' not parallel to AB`);
  }
});

check("10. Strengthened claim: E, F, G, D' are collinear (refuting page typo 'A, F, G, D' concurrent')", () => {
  for (const cfg of configs) {
    const g = Core.compute({ ...Core.start(), ...cfg });
    const [p, q] = g.efgSpan;
    const scale = Math.max(1, dist(p, q), dist(p, g.Dp));
    assert.ok(Core.pointLineDistance(g.Dp, p, q) < 1e-7 * scale, `${cfg.tag}: D' not on line EFG`);
  }
  // Refute the page's literal typo "A, F, G, and D' are concurrent" (neither collinear nor concyclic):
  const s0 = Core.start();
  const g0 = Core.compute(s0);
  const [p, q] = g0.efgSpan;
  assert.ok(Core.pointLineDistance(s0.A, p, q) > 100, "A is NOT on line EFG");
  const cAFG = Core.circle(s0.A, g0.F, g0.G);
  assert.ok(Math.abs(dist(cAFG.center, g0.Dp) - cAFG.radius) > 20, "A, F, G, D' are NOT concyclic");
});

check("11. Degenerate cases and state helpers (clamping, flags, parallel perpendicular)", () => {
  // Flat triangle ABC -> degenerate
  let s = Core.start();
  s = Core.withPoint(s, "A", { x: 100, y: 200 });
  s = Core.withPoint(s, "B", { x: 250, y: 200 });
  s = Core.withPoint(s, "C", { x: 400, y: 200 });
  const flat = Core.compute(s);
  assert.equal(flat.degenerate, true);
  assert.equal(flat.E, null);
  assert.equal(flat.Dp, null);

  // DA perpendicular to BC -> DE parallel to BC -> E is null, F and G still defined
  let s2 = Core.start();
  s2 = Core.withPoint(s2, "A", { x: 300, y: 100 });
  s2 = Core.withPoint(s2, "B", { x: 150, y: 400 });
  s2 = Core.withPoint(s2, "C", { x: 450, y: 400 });
  s2 = Core.withPoint(s2, "D", { x: 300, y: 250 }); // DA is vertical, BC is horizontal -> DE is horizontal || BC
  const par = Core.compute(s2);
  assert.equal(par.degenerate, false);
  assert.equal(par.E, null);
  assert.ok(par.F && par.G, "F and G still computed when E is at infinity");

  // Clamping & flags
  const clamped = Core.withPoint(Core.start(), "D", { x: -50, y: 9999 });
  assert.equal(clamped.D.x, Core.APPLET.margin);
  assert.equal(clamped.D.y, Core.APPLET.height - Core.APPLET.margin);
  const flagged = Core.withFlag(Core.start(), "showHint", true);
  assert.equal(flagged.showHint, true);
  assert.equal(Core.withFlag(flagged, "unknown", true), flagged);
});

console.log(`\n${passed} checks passed.`);
