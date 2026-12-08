#!/usr/bin/env node
"use strict";

/*
 * Logic test for tangent-and-secant/tangent-and-secant-core.js.
 *
 *   node porting/check-tangent-and-secant.mjs
 *
 * The core transcribes TangentAndSecantCanvas.Draw() in the applet's order.
 * This test has a SECOND, literal transcription of the applet's own Java
 * helpers (GeoSDoub.Intersect with its |den| < 1 test, FindCircumcenter from
 * two perpendicular bisectors, ComputeAngle/FindOrientation/Rotate inside
 * FindAngleBisector, the average radius of GetCircle, and Draw()'s K/M and
 * swap choices) and compares every generated figure with it.
 *
 * Then it checks every claim on the cut-the-knot page independently: the
 * tangent at A, the secant BC through T, X on AB and Y on AC, TX bisecting
 * angle BTA, AX = AY, the equal base angles of AXY, and the diameter-right-
 * triangle argument. Where the page overstates a claim, the test says what is
 * actually true: it is AXY (not XTY) that is isosceles; the "supplementary"
 * angles are equal in some ray orders; and BAT = ACB, BAT = half arc AB and
 * ADB = ACB hold up to a supplement depending on the configuration. Thousands
 * of triangles cover acute, obtuse, near-isosceles and degenerate cases; the
 * opening Reset() position, the four checkbox defaults, dragging, and the
 * demo's "never ends" result are checked too.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("tangent-and-secant/tangent-and-secant-core.js", "TangentAndSecantCore");
const PI = Math.PI;
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * (1 + Math.abs(a) + Math.abs(b));
const pnear = (p, q, tol = 1e-5) => !!p && !!q && Number.isFinite(p.x) && Number.isFinite(q.x) &&
  C.dist(p, q) <= tol * (1 + C.dist(p, { x: 0, y: 0 }) + C.dist(q, { x: 0, y: 0 }));
const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const crs = (p, q) => p.x * q.y - p.y * q.x;
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const angle = (v, p, q) => {
  const a = sub(p, v), b = sub(q, v);
  const la = Math.hypot(a.x, a.y), lb = Math.hypot(b.x, b.y);
  if (la < 1e-12 || lb < 1e-12) return NaN;
  return Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (la * lb))));
};
const onLine = (p, a, b, scale = 1) => Math.abs(crs(sub(b, a), sub(p, a))) <= 1e-6 * (1 + d(a, b) * scale);
const mod = (x, m) => ((x % m) + m) % m;

/* ---------------------------- independent, literal applet transcription ---- */

function javaIntersect(a, b, c, e) {
  const u1 = a.y - b.y, v1 = b.x - a.x, w1 = a.x * b.y - a.y * b.x;
  const u2 = c.y - e.y, v2 = e.x - c.x, w2 = c.x * e.y - c.y * e.x;
  const den = u1 * v2 - u2 * v1;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN }; // GeoSDoub: NaN, never null
  return { x: (v1 * w2 - v2 * w1) / den, y: (w1 * u2 - w2 * u1) / den };
}
function javaCircumcenter(a, b, c) {
  const ab = mid(a, b), bc = mid(b, c);
  const ab2 = { x: ab.x + (b.y - a.y), y: ab.y - (b.x - a.x) };
  const bc2 = { x: bc.x + (c.y - b.y), y: bc.y - (c.x - b.x) };
  return javaIntersect(ab, ab2, bc, bc2);
}
function javaComputeAngle(p, a, b) { // the law-of-cosines form in the bytecode
  const t = (d(p, a) ** 2 + d(p, b) ** 2 - d(a, b) ** 2) / (2 * d(p, a) * d(p, b));
  return Math.acos(Math.max(-1, Math.min(1, t)));
}
function javaRotate(p, a, theta, ori) {
  const ct = Math.cos(theta), st = Math.sin(theta);
  return {
    x: p.x + ct * (a.x - p.x) - ori * st * (a.y - p.y),
    y: p.y + ori * st * (a.x - p.x) + ct * (a.y - p.y),
  };
}
function javaBisector(p, a, b) {
  const theta = javaComputeAngle(p, a, b) / 2;
  const ori = crs(sub(a, p), sub(b, p)) > 0 ? 1 : -1; // FindOrientation
  return javaIntersect(p, javaRotate(p, a, theta, ori), a, b);
}
function javaDraw(A, B, C) {
  const O = javaCircumcenter(A, B, C);
  if (!Number.isFinite(O.x) || !Number.isFinite(O.y)) return null;
  const R = (d(O, A) + d(O, B) + d(O, C)) / 3;
  const perp = { x: A.x + (O.y - A.y) * 10, y: A.y - (O.x - A.x) * 10 };
  const T = javaIntersect(A, perp, B, C);
  if (!Number.isFinite(T.x) || !Number.isFinite(T.y) || d(T, O) > 10000) return { O, R, T: null };
  // GeoSDoub.Dist then dcmpg/ifge: a tie picks B.
  const K = d(T, B) >= d(T, C) ? B : C;
  const M = K === B ? C : B;
  let X = javaBisector(T, A, K);
  let Y = javaIntersect(T, X, A, M);
  if (K === C) { const t = X; X = Y; Y = t; }
  return { O, R, T, K, M, X, Y };
}

/* ---------------------------------- a second way to find the bisector ------ */

/** Unit-vector bisector: direction TA/|TA| + TK/|TK|, not the applet's rotate. */
function bisectorByUnits(T, A, K, M, Cpt) {
  const u = sub(A, T), v = sub(K, T);
  const lu = d(u, { x: 0, y: 0 }), lv = d(v, { x: 0, y: 0 });
  if (lu < 1e-12 || lv < 1e-12) return null;
  const dir = { x: u.x / lu + v.x / lv, y: u.y / lu + v.y / lv };
  const p = C.intersect(T, { x: T.x + dir.x, y: T.y + dir.y }, A, K);
  if (!p) return null;
  const q = C.intersect(T, p, A, M);
  if (!q) return null;
  return K === Cpt ? { X: q, Y: p } : { X: p, Y: q };
}

/** Half the central angle of the arc AB that does not contain C. */
function arcAB(A, B, Cpt, O) {
  const aa = Math.atan2(A.y - O.y, A.x - O.x);
  const bb = Math.atan2(B.y - O.y, B.x - O.x);
  const cc = Math.atan2(Cpt.y - O.y, Cpt.x - O.x);
  const ccw = mod(bb - aa, 2 * PI);
  const cOnCcw = mod(cc - aa, 2 * PI) < ccw - 1e-9;
  return (cOnCcw ? 2 * PI - ccw : ccw) / 2;
}

/* ------------------------------------------------ 1. the opening figure ---- */

{
  const s = C.start();
  equal("Reset places A as in the applet", [Math.round(s.A.x * 1000) / 1000, s.A.y], [120, 185]);
  equal("Reset places B as in the applet", [Math.round(s.B.x * 1000) / 1000, s.B.y], [259.282, 145]);
  equal("Reset places C as in the applet", [Math.round(s.C.x * 1000) / 1000, Math.round(s.C.y * 1000) / 1000], [279.282, 295]);
  check("applet defaults: names on, premise, conclusion and proof off",
    s.showNames === true && !s.showPremise && !s.showConclusion && !s.showProof);
  check("a demo never reports a win, loss or done", C.result(s) === null);
  const f = C.compute(s);
  check("the opening figure has a circle, T, X and Y",
    !!f.O && !!f.T && !!f.X && !!f.Y && !f.far);
  // The original 300-high canvas clips the bottom of this circle; the SVG
  // board is 340 high so the whole opening figure fits.
  check("the opening circle fits the taller SVG board",
    f.O.x - f.R >= 0 && f.O.x + f.R <= C.WIDTH && f.O.y - f.R >= 0 && f.O.y + f.R <= C.BOARD_HEIGHT);
  check("the opening status states the conclusion", /AX = .*AY = .*equal/.test(C.describe(f)));
}

/* ------------------------------------------ 2. options, dragging, edges ---- */

{
  const s = C.start();
  const t = C.move(s, "A", { x: -40, y: 9999 });
  equal("a dragged point stays on the board", [t.A.x, t.A.y], [C.MARGIN, C.BOARD_HEIGHT - C.MARGIN]);
  check("dragging leaves the old position alone", C.start().A.x === 120 && t.B === s.B);
  check("an unknown point or option is ignored", C.move(s, "Z", { x: 1, y: 1 }) === s && C.option(s, "bogus", 1) === s);
  check("checkbox showNames starts on", s.showNames === true);
  for (const key of ["showPremise", "showConclusion", "showProof"]) {
    check("checkbox " + key + " turns on and off", C.option(s, key, true)[key] === true &&
      C.option(C.option(s, key, true), key, false)[key] === false && s[key] === false);
  }
  const collinear = C.compute({ A: { x: 10, y: 10 }, B: { x: 50, y: 50 }, C: { x: 90, y: 90 } });
  check("collinear corners: no circle and an honest status", !collinear.O && /one line/.test(C.describe(collinear)));
  const coincident = C.compute({ A: { x: 20, y: 20 }, B: { x: 20, y: 20 }, C: { x: 100, y: 60 } });
  check("two corners on top of each other: no circle", !coincident.O);
  // AB = AC makes the tangent at A parallel to the chord BC.
  const isosceles = { A: { x: 200, y: 100 }, B: { x: 100, y: 250 }, C: { x: 300, y: 250 } };
  const inf = C.compute(isosceles);
  check("AB = AC: the tangent at A is parallel to BC, so there is no T",
    !!inf.O && !inf.T && /parallel/.test(C.describe(inf)));
  check("the applet transcription agrees on the parallel case", javaDraw(isosceles.A, isosceles.B, isosceles.C).T === null);
  // Perturb by a thousandth: T exists but is far outside the applet's limit.
  const pushed = { A: isosceles.A, B: { x: 100, y: 250.001 }, C: isosceles.C };
  const far = C.compute(pushed);
  check("a near-isosceles secant puts T beyond the applet's 10000 limit", far.far && /10000/.test(C.describe(far)));
  check("the applet transcription applies the same 10000 cut-off", javaDraw(pushed.A, pushed.B, pushed.C).T === null);
  check("checkboxes do not change the figure",
    !!C.compute(C.option(C.option(s, "showProof", true), "showPremise", true)).T);
}

/* --------------------------- 3. thousands of figures, every page claim ----- */

const rand = rng(20261207);
const st = (A, B, Cpt) => ({ A, B, C: Cpt, showNames: true, showPremise: true, showConclusion: true, showProof: true });
const pt = () => ({ x: 20 + rand() * 360, y: 20 + rand() * 300 });
let n = 0, noTN = 0, swapN = 0, kC = 0, obtuseA = 0, sameOrder = 0, swappedOrder = 0,
  bNearCount = 0, farSideCount = 0;
const bad = {};

for (let i = 0; i < 5000; i++) {
  const A = pt(), B = pt(), Cpt = pt();
  if (Math.abs(crs(sub(B, A), sub(Cpt, A))) < 500) continue; // nearly collinear
  const f = C.compute(st(A, B, Cpt));
  const ref = javaDraw(A, B, Cpt);
  if (!f.O || !ref) {
    check("case " + i + ": both methods reject the same degenerate triangle", !f.O);
    continue;
  }
  check("case " + i + ": the circle's centre matches the applet transcription", pnear(f.O, ref.O, 1e-8));
  check("case " + i + ": the average radius matches GetCircle", near(f.R, ref.R, 1e-9));
  if (!f.T || !ref.T) {
    check("case " + i + ": both methods agree there is no usable T", !ref.T && !Number.isFinite(ref.T?.x ?? NaN));
    noTN++;
    continue;
  }
  n++;
  if (f.far) continue; // the applet gives up on figures this large
  const scale = 1 + d(f.T, f.O);
  const flag = (key, ok) => { if (!ok) { bad[key] = (bad[key] || 0) + 1; bad[key + "_i"] = i; } };

  // Match the applet's own construction, point by point.
  check("case " + i + ": T matches the literal Draw() intersection", pnear(f.T, ref.T, 1e-6));
  check("case " + i + ": K and M are the applet's farther/nearer choice",
    pnear(f.K, ref.K, 1e-9) && pnear(f.M, ref.M, 1e-9));
  check("case " + i + ": X matches the literal FindAngleBisector", pnear(f.X, ref.X, 1e-5));
  check("case " + i + ": Y matches the literal Draw() intersection", pnear(f.Y, ref.Y, 1e-5));
  const alt = bisectorByUnits(f.T, A, f.K, f.M, Cpt);
  check("case " + i + ": X and Y match an independent unit-vector bisector", !!alt &&
    pnear(f.X, alt.X, 1e-5) && pnear(f.Y, alt.Y, 1e-5),
    alt ? "X " + JSON.stringify(f.X) + " vs " + JSON.stringify(alt.X) + "; Y " + JSON.stringify(f.Y) + " vs " + JSON.stringify(alt.Y) : "no alt");
  if (f.K === Cpt) kC++;
  if ((f.K === Cpt && pnear(f.X, f.K, 1e-9)) || (f.K === B && !pnear(f.X, B, 1e-9))) swapN++;

  // The page's geometry: a tangent, a secant, and two cuts from A.
  flag("T lies on the tangent at A", Math.abs(dot(sub(A, f.O), sub(f.T, A))) < 1e-6 * scale * 400);
  flag("B, C and T are collinear", onLine(f.T, B, Cpt, scale));
  flag("B is on the circle", near(d(f.O, B), f.R, 1e-9));
  flag("C is on the circle", near(d(f.O, Cpt), f.R, 1e-9));
  flag("X is on line AB", onLine(f.X, A, B, scale));
  flag("Y is on line AC", onLine(f.Y, A, Cpt, scale));
  flag("TX bisects angle BTA", near(angle(f.T, B, f.X), angle(f.T, f.X, A), 1e-6));
  flag("AX = AY", near(d(A, f.X), d(A, f.Y), 1e-6));
  // The page calls XTY isosceles, but that is a slip: AX = AY makes AXY
  // isosceles, and TX = TY fails in most figures. The two angles below are
  // supplementary when T and Y lie on opposite rays from X, and equal when
  // they lie on the same ray - the page only mentions the first ordering.
  flag("triangle AXY is isosceles and XTY generally is not",
    near(d(A, f.X), d(A, f.Y), 1e-6) && !near(d(f.T, f.X), d(f.T, f.Y), 1e-6));
  flag("base angles AXY and AYX are equal", near(angle(f.X, A, f.Y), angle(f.Y, A, f.X), 1e-6));
  const xRaysSame = angle(f.X, f.Y, f.T) < PI / 2;
  flag("angle AXY equals or supplements AXT as the ray order demands",
    near(angle(f.X, A, f.Y), xRaysSame ? angle(f.X, A, f.T) : PI - angle(f.X, A, f.T), 1e-6));
  const yRaysSame = angle(f.Y, f.X, f.T) < PI / 2;
  flag("angle AYX equals or supplements CYT as the ray order demands",
    near(angle(f.Y, A, f.X), yRaysSame ? PI - angle(f.Y, Cpt, f.T) : angle(f.Y, Cpt, f.T), 1e-6));
  if (xRaysSame) swappedOrder++;
  else sameOrder++;
  flag("triangles AXT and CYT have equal angles at T", near(angle(f.T, A, f.X), angle(f.T, Cpt, f.Y), 1e-6));
  const equalAtXY = near(angle(f.X, A, f.T), angle(f.Y, Cpt, f.T), 1e-6);
  const equalAtAC = near(angle(A, f.X, f.T), angle(Cpt, f.Y, f.T), 1e-6);
  flag("the equal angles at X and Y are equivalent to equal angles at A and C", equalAtXY === equalAtAC);
  flag("angle XAT = angle YCT", equalAtAC);
  // The page's tangent-chord equality holds for the ray AT that points past
  // B. When T lies beyond C, the chosen ray gives the supplementary angle.
  const bNearer = d(f.T, B) < d(f.T, Cpt);
  if (bNearer) bNearCount++; else farSideCount++;
  flag("angle BAT equals or supplements angle ACB as the secant order demands",
    near(angle(A, B, f.T), bNearer ? angle(Cpt, A, B) : PI - angle(Cpt, A, B), 1e-6));
  const arc = arcAB(A, B, Cpt, f.O);
  flag("angle BAT is half the arc AB not containing C, or its supplement",
    near(angle(A, B, f.T), bNearer ? arc : PI - arc, 1e-6));
  flag("angle ACB is half the arc AB not containing C", near(angle(Cpt, A, B), arc, 1e-6));
  const D = { x: 2 * f.O.x - A.x, y: 2 * f.O.y - A.y };
  flag("AD is a diameter, perpendicular to the tangent AT", Math.abs(dot(sub(D, A), sub(f.T, A))) < 1e-6 * scale * 400);
  flag("triangle ABD is right at B", near(angle(B, A, D), PI / 2, 1e-6));
  flag("angle BAD + angle ADB = 90 degrees", near(angle(A, B, D) + angle(D, A, B), PI / 2, 1e-6));
  const dSameArc = crs(sub(B, A), sub(Cpt, A)) * crs(sub(B, A), sub(D, A)) > 0;
  flag("angle ADB equals or supplements angle ACB as the arcs demand",
    near(angle(D, A, B), dSameArc ? angle(Cpt, A, B) : PI - angle(Cpt, A, B), 1e-6));
  const abBetween = near(angle(A, D, f.T), angle(A, D, B) + angle(A, B, f.T), 1e-6);
  if (abBetween) obtuseA++;
  flag("when AB lies between AD and AT, BAD + BAT = 90 degrees", !abBetween ||
    near(angle(A, D, B) + angle(A, B, f.T), PI / 2, 1e-6));
}

check("at least 2500 usable random figures were tested", n >= 2500, "got " + n);
check("cases with T at infinity were exercised", noTN > 0, "got " + noTN);
check("both ray orders for X/Y, and both secant orders, were exercised",
  sameOrder > 100 && swappedOrder > 100 && bNearCount > 100 && farSideCount > 100,
  "ray orders " + sameOrder + "/" + swappedOrder + ", secant orders " + bNearCount + "/" + farSideCount);
check("both K choices and the X/Y swap were exercised", kC > 100 && kC < n - 100 && swapN > 100,
  "K=C " + kC + "/" + n + ", swaps " + swapN);
check("the complement of BAD was tested in both orders", obtuseA > 100 && obtuseA < n - 100,
  "AB between " + obtuseA + "/" + n);
for (const key of Object.keys(bad)) {
  if (key.endsWith("_i")) continue;
  check(key + " (" + bad[key] + " failures, first at case " + bad[key + "_i"] + ")", false);
}

/* --------------------------- 4. named special configurations --------------- */

{
  const scalene = st({ x: 100, y: 250 }, { x: 300, y: 250 }, { x: 150, y: 150 });
  const f = C.compute(scalene);
  check("a scalene triangle: X and Y exist and AX = AY", !!f.X && !!f.Y && near(d(f.A, f.X), d(f.A, f.Y)));
  check("the base angles of AXY match, while TX and TY need not",
    near(angle(f.X, f.A, f.Y), angle(f.Y, f.A, f.X)) && !near(d(f.T, f.X), d(f.T, f.Y)));
  const isosceles = st({ x: 100, y: 250 }, { x: 200, y: 100 }, { x: 300, y: 250 });
  const q = C.compute(isosceles);
  check("AB = BC is a valid isosceles case with AX = AY", !!q.X && !!q.Y && near(d(q.A, q.X), d(q.A, q.Y)));
  const obtuse = st({ x: 80, y: 260 }, { x: 320, y: 260 }, { x: 200, y: 150 });
  const g = C.compute(obtuse);
  check("an obtuse apex still gives AX = AY", !!g.X && near(d(g.A, g.X), d(g.A, g.Y)));
  const right = st({ x: 100, y: 200 }, { x: 300, y: 200 }, { x: 200, y: 100 });
  const h = C.compute(right);
  check("a right angle at C: the circle still gives a secant and a tangent", !!h.T);
  const flat = C.compute(st({ x: 20, y: 20 }, { x: 120, y: 20 }, { x: 220, y: 20 }));
  check("a flat triangle has no T", !flat.T && !flat.O);
}

done("tangent-and-secant");
