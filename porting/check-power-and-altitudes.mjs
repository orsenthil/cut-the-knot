#!/usr/bin/env node
"use strict";

/*
 * Logic test for power-and-altitudes/power-and-altitudes-core.js.
 *
 *   node porting/check-power-and-altitudes.mjs
 *
 * What is checked:
 *  1. the applet's opening points at several canvas sizes, its two circle
 *     gliders, four switches and Reset, and its 2-pixel refusal;
 *  2. a literal second transcription of PowerAndAltitudesCanvas.Compute(),
 *     GeoSDoub.Intersect / IntersectX / IntersectY and InsideTest.IsInside,
 *     compared point by point on a 2.5-degree grid and on thousands of random
 *     placements of C and D on the circle;
 *  3. every claim on the cut-the-knot page: GH² = EH·FH, AH·BH = EH·FH =
 *     GH², AH/EH = FH/BH, Thales' right angles at C and D, the midpoint
 *     equivalence (solved by bisection, not sampled), and the golden-ratio
 *     claim in both directions;
 *  4. edges: near-coincident points, nearly horizontal EF, NaN moves,
 *     round-tripping through the circle glider and the "done" result.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("power-and-altitudes/power-and-altitudes-core.js", "PowerAndAltitudesCore");

const p = (x, y) => ({ x: x, y: y });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const finite = (q) => !!q && Number.isFinite(q.x) && Number.isFinite(q.y);
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;
const nearPoint = (a, b, tol = 1e-6) => finite(a) && finite(b) &&
  Math.abs(a.x - b.x) <= tol && Math.abs(a.y - b.y) <= tol;

/* ---------------------------------------------------- 1. the opening picture */

for (const [w, h] of [[450, 400], [480, 400], [800, 600], [1000, 320]]) {
  const s = C.starting(w, h);
  const o = C.circleOf(s);
  // Java's (int) division rounds w/4 down before the point is made.
  check(`opening A at w/4 in ${w}x${h}`, near(s.A.x, Math.floor(w / 4), 1e-9) && near(s.A.y, h * 5 / 6, 1e-9));
  check(`opening B mirrors A in ${w}x${h}`, near(s.B.x, w - s.A.x, 1e-9) && near(s.B.y, s.A.y, 1e-9));
  check(`diameter circle in ${w}x${h}`,
    near(o.x, (s.A.x + s.B.x) / 2, 1e-9) && near(o.y, s.A.y, 1e-9) &&
    near(o.r, dist(s.A, s.B) / 2, 1e-9));
  const C0 = C.fromCircle(o, -Math.PI / 5), D0 = C.fromCircle(o, -11 * Math.PI / 20);
  check(`opening C and D on the arc in ${w}x${h}`,
    nearPoint(s.C, C0) && nearPoint(s.D, D0));
  check("opening picture has four switches and two gliders",
    JSON.stringify(C.OPTIONS) === JSON.stringify(["names", "statement", "premise", "hint"]) &&
    JSON.stringify(C.HANDLES) === JSON.stringify(["C", "D"]));
}

{
  const s = C.start();
  const g = C.compute(s);
  check("opening picture constructs all eight named points",
    g.ok && C.POINTS.every((n) => n === "A" || n === "B" || n === "C" || n === "D" || finite(g[n])));
  equal("opening result is not explored yet", C.result(s), null);
  check("E is inside the circle and F outside on the opening arc",
    dist(g.E, g.circle) < g.circle.r && dist(g.F, g.circle) > g.circle.r);
  check("H is on the diameter chord between A and B",
    near(g.H.y, s.A.y, 1e-9) && g.H.x > s.A.x && g.H.x < s.B.x);
  const after = C.move(s, { type: "point", name: "C", point: p(0, 0) });
  check("a drag glues C back onto the circle", finite(after.C) && near(dist(after.C, C.circleOf(after)), after.C && C.circleOf(after).r, 1e-9));
  equal("an explored picture is done", C.result(after), "done");
  equal("an unknown move is refused", C.move(s, { type: "jump" }), null);
  equal("an unknown handle is refused", C.move(s, { type: "point", name: "E", point: p(1, 2) }), null);
  equal("an unknown switch is refused", C.move(s, { type: "option", key: "music", value: true }), null);
  const toggled = C.move(s, { type: "option", key: "hint", value: true });
  check("a switch flips and keeps the geometry", toggled.hint === true && nearPoint(toggled.C, s.C));
  check("Reset returns to the opening picture and keeps the switches",
    (() => { const r = C.move(toggled, { type: "reset" }); return nearPoint(r.C, s.C) && r.hint === true && r.explored === false; })());
}

/* ----------------------- 2. a second, literal transcription of the bytecode */

/** GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint), |det| < 1. */
function appletIntersect(a, b, c, d) {
  const a1 = a.y - b.y, b1 = b.x - a.x, c1 = a.x * b.y - a.y * b.x;
  const a2 = c.y - d.y, b2 = d.x - c.x, c2 = c.x * d.y - c.y * d.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return p(NaN, NaN);
  return p((b1 * c2 - b2 * c1) / det, (c1 * a2 - c2 * a1) / det);
}

/** GeoSDoub.IntersectX(DoubLine,DoubCircle): x = slope*y + intercept. */
function appletIntersectX(c, a, b) {
  const slope = (a.x - b.x) / (a.y - b.y);
  const int = b.x - slope * b.y;
  const aa = slope * slope + 1;
  const bb = slope * (int - c.x) - c.y;
  const cc = c.y * c.y + (int - c.x) * (int - c.x) - c.r * c.r;
  const disc = bb * bb - aa * cc;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const y1 = (-bb + s) / aa, y2 = (-bb - s) / aa;
  return [p(slope * y1 + int, y1), p(slope * y2 + int, y2)];
}

/** GeoSDoub.IntersectY(DoubLine,DoubCircle): y = slope*x + intercept. */
function appletIntersectY(c, a, b) {
  const slope = (a.y - b.y) / (a.x - b.x);
  const int = b.y - slope * b.x;
  const aa = slope * slope + 1;
  const bb = slope * (int - c.y) - c.x;
  const cc = c.x * c.x + (int - c.y) * (int - c.y) - c.r * c.r;
  const disc = bb * bb - aa * cc;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  const x1 = (-bb + s) / aa, x2 = (-bb - s) / aa;
  return [p(x1, slope * x1 + int), p(x2, slope * x2 + int)];
}

/** InsideTest.IsInside(q,a,b): (q-a)·(q-b) <= 0. */
function appletInside(q, a, b) {
  return dot(p(a.x - q.x, a.y - q.y), p(b.x - q.x, b.y - q.y)) <= 0;
}

/** PowerAndAltitudesCanvas.Compute(), including its G branch and two eyes. */
function appletCompute(s) {
  const c = C.circleOf(s);
  const bad = { ok: false, G: null, E: null, F: null, H: null, eMid: false, gMidEH: false };
  if (dist(s.C, s.D) < 2 || dist(s.A, s.C) < 2 || dist(s.B, s.C) < 2 ||
      dist(s.A, s.D) < 2 || dist(s.B, s.D) < 2) return bad;
  const E = appletIntersect(s.A, s.C, s.B, s.D);
  const F = appletIntersect(s.A, s.D, s.B, s.C);
  const H = appletIntersect(E, F, s.A, s.B);
  if (!finite(E) || !finite(F) || !finite(H)) return bad;
  const roots = Math.abs(E.y - F.y) > 1 ? appletIntersectX(c, E, F)
    : Math.abs(E.x - F.x) > 1 ? appletIntersectY(c, E, F) : null;
  if (!roots) return Object.assign({}, bad, { E: E, F: F, H: H });
  // dcmpg: iflt means strictly smaller, ifge means greater or equal.
  const G = roots[0].y < E.y || roots[0].y < F.y ? roots[0] : roots[1];
  if (!finite(G)) return Object.assign({}, bad, { E: E, F: F, H: H });
  const eMid = appletInside(E, G, H) && Math.abs(dist(G, E) - dist(E, H)) < 1;
  const gMidEH = appletInside(G, E, H) && Math.abs(dist(G, E) - dist(G, H)) < 1;
  return { ok: true, E: E, F: F, G: G, H: H, eMid: eMid, gMidEH: gMidEH };
}

function positionAt(da, db) {
  const s = C.start();
  const o = C.circleOf(s);
  return C.move(C.move(s, { type: "point", name: "D", point: C.fromCircle(o, da) }),
    { type: "point", name: "C", point: C.fromCircle(o, db) });
}

let compared = 0, skipped = 0, worst = 0, validSeen = 0;
function compare(s, label) {
  const a = appletCompute(s), b = C.compute(s);
  if (!a.ok || !b.ok) {
    skipped++;
    check(label + " refuses the same degenerate picture", !a.ok && !b.ok);
    return;
  }
  compared++;
  if (b.found || b.eMid) validSeen++;
  for (const name of ["E", "F", "G", "H"]) {
    check(label + " " + name + " matches the bytecode",
      nearPoint(a[name], b[name], 1e-5), `${JSON.stringify(a[name])} vs ${JSON.stringify(b[name])}`);
    worst = Math.max(worst, dist(a[name], b[name]));
  }
  check(label + " midpoint eyes match", a.eMid === b.eMid && a.gMidEH === b.gMidEH);
}

{
  const rad = Math.PI / 180;
  for (let da = -175; da <= -10; da += 2.5) {
    for (let db = da + 5; db <= -5; db += 2.5) {
      compare(positionAt(da * rad, db * rad), `grid ${da}/${db}`);
    }
  }
  const rnd = rng(20261128);
  for (let i = 0; i < 6000; i++) {
    const da = -Math.PI + 0.02 + rnd() * (Math.PI - 0.04);
    const db = -Math.PI + 0.02 + rnd() * (Math.PI - 0.04);
    compare(positionAt(da, db), `random ${i}`);
  }
  check("the comparison covered thousands of pictures", compared > 5000);
  check("the second transcription agrees to 1e-5 board units", worst < 1e-5, `worst ${worst}`);
  check("the grid and random draws hit midpoint pictures", validSeen > 20, `${validSeen} found`);
}

/* ------------------------------------------ 3. every claim on the page holds */

let identityWorst = 0, powerWorst = 0, ratioWorst = 0, thalesWorst = 0;
let claimCount = 0;
{
  const rad = Math.PI / 180;
  for (let da = -172; da <= -12; da += 4) {
    for (let db = da + 4; db <= -4; db += 4) {
      const s = positionAt(da * rad, db * rad);
      const g = C.compute(s);
      if (!g.ok) continue;
      claimCount++;
      const scale = Math.max(1, g.gh2);
      identityWorst = Math.max(identityWorst, Math.abs(g.gh2 - g.ehfh) / scale);
      powerWorst = Math.max(powerWorst, Math.abs(g.ahbh - g.ehfh) / scale);
      ratioWorst = Math.max(ratioWorst, Math.abs(g.ahOverEh - g.fhOverBh));
      thalesWorst = Math.max(thalesWorst,
        Math.abs(dot(p(s.A.x - s.C.x, s.A.y - s.C.y), p(s.B.x - s.C.x, s.B.y - s.C.y))),
        Math.abs(dot(p(s.A.x - s.D.x, s.A.y - s.D.y), p(s.B.x - s.D.x, s.B.y - s.D.y))));
    }
  }
}
check("GH² = EH·FH across the whole arc grid", claimCount > 800 && identityWorst < 1e-10, `${claimCount} pictures, worst ${identityWorst}`);
check("AH·BH = EH·FH (the power of H)", powerWorst < 1e-10, `worst ${powerWorst}`);
check("AH/EH = FH/BH, the page's similarity proportion", ratioWorst < 1e-9, `worst ${ratioWorst}`);
check("angles ACB and ADB are right (Thales)", thalesWorst < 1e-8, `worst ${thalesWorst}`);
{
  const g = C.compute(C.start());
  const o = g.circle;
  // H is inside the circle, so its signed power is negative: AH·BH is the
  // magnitude, i.e. r² - OH², as in the right-triangle altitude theorem.
  const power = o.r * o.r - dist(g.H, o) * dist(g.H, o);
  check("AH·BH equals the magnitude of the power of H",
    near(power, g.ahbh, 1e-8), `${power} vs ${g.ahbh}`);
}

/** Bisect a continuous function of D's angle with C's angle held fixed. */
function solveD(beta, fn) {
  const o = C.circleOf(C.start());
  const f = (alpha) => {
    const g = C.compute(positionAt(alpha, beta));
    return g.ok && g.eMid !== null ? fn(g) : NaN;
  };
  const lo = -Math.PI + 0.02, hi = beta - 0.02;
  const roots = [];
  let prevA = lo, prev = f(lo);
  for (let i = 1; i <= 240; i++) {
    const alpha = lo + ((hi - lo) * i) / 240;
    const cur = f(alpha);
    if (Number.isFinite(prev) && Number.isFinite(cur) && prev * cur < 0) {
      let a = prevA, b = alpha, fa = prev;
      for (let k = 0; k < 80; k++) {
        const m = (a + b) / 2, fm = f(m);
        if (!Number.isFinite(fm)) break;
        if (fa * fm <= 0) b = m; else { a = m; fa = fm; }
      }
      const root = (a + b) / 2;
      if (Number.isFinite(f(root)) && Math.abs(f(root)) < 1e-7) roots.push(root);
    }
    prevA = alpha; prev = cur;
  }
  return roots;
}

{
  let solved = 0, worstMid = 0, bothWays = 0, golden = 0, goldenReverse = 0;
  const phi = (1 + Math.sqrt(5)) / 2;
  for (let deg = -165; deg <= -20; deg += 5) {
    const beta = (deg * Math.PI) / 180;
    for (const alpha of solveD(beta, (g) => g.lengths.GE - g.lengths.EH)) {
      const g = C.compute(positionAt(alpha, beta));
      solved++;
      worstMid = Math.max(worstMid, Math.abs(g.lengths.GE - g.lengths.EH));
      if (g.eMid && g.gMidFH && g.found) bothWays++;
    }
    for (const alpha of solveD(beta, (g) => g.lengths.GE / g.lengths.EH - phi)) {
      const g = C.compute(positionAt(alpha, beta));
      golden++;
      check("E dividing GH by the golden ratio makes G divide FH by it",
        near(g.lengths.GF / g.lengths.GH, phi, 1e-6));
    }
    for (const alpha of solveD(beta, (g) => g.lengths.GF / g.lengths.GH - 1 / phi)) {
      const g = C.compute(positionAt(alpha, beta));
      goldenReverse++;
      check("G dividing FH by the golden ratio makes E divide GH by it",
        near(g.lengths.GE / g.lengths.EH, 1 / phi, 1e-6));
    }
  }
  check("the midpoint curve was solved, not sampled", solved >= 10, `${solved} solutions`);
  check("both midpoint statements hold at every solution", solved > 0 && bothWays === solved,
    `${bothWays}/${solved}`);
  check("the midpoint is exact to 1e-7 board units", worstMid < 1e-7, `worst ${worstMid}`);
  check("the golden-ratio claim was found in both directions", golden >= 2 && goldenReverse >= 2,
    `${golden}/${goldenReverse} solutions`);
}

/* ------------------------------------------------------------- 4. edges */

{
  const s = C.start();
  const o = C.circleOf(s);
  check("coincident gliders are refused", !C.compute(C.move(s, { type: "point", name: "D", point: s.C })).ok);
  check("C on A is refused", !C.compute(C.move(s, { type: "point", name: "C", point: s.A })).ok);
  check("C on B is refused", !C.compute(C.move(s, { type: "point", name: "C", point: s.B })).ok);
  check("C at the centre still lands on the circle",
    finite(C.move(s, { type: "point", name: "C", point: p(o.x, o.y) }).C));
  const nan = C.move(s, { type: "point", name: "C", point: p(NaN, NaN) });
  equal("a NaN pointer is refused", nan, null);
  const nearE = C.compute(positionAt(-49 * Math.PI / 180, -13 * Math.PI / 180));
  check("the play scenario reaches the midpoint condition", nearE.ok && nearE.found);
  check("the applet's dead second eye stays false at that midpoint", !nearE.gMidEH);
  // GeoSDoub uses IntersectY for an almost horizontal line, and refuses a line
  // shorter than a pixel in both directions. Both transcriptions agree.
  const flatO = C.circleOf(C.start());
  const flatA = p(100, 220), flatB = p(300, 220.5);
  const flatCore = C.circleLine(flatO, flatA, flatB);
  const flatApplet = appletIntersectY(flatO, flatA, flatB);
  check("nearly horizontal EF uses IntersectY in both transcriptions",
    !!flatCore && !!flatApplet && flatCore.length === 2 &&
    flatCore.every((q, i) => nearPoint(q, flatApplet[i], 1e-6)));
  equal("a line shorter than a pixel in both directions gives no crossing",
    C.circleLine(flatO, p(200, 220), p(200.5, 220.5)), null);
}

done("power-and-altitudes");
