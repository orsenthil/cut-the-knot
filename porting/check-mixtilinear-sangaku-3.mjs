#!/usr/bin/env node
"use strict";

/*
 * Logic test for mixtilinear-sangaku-3/mixtilinear-sangaku-3-core.js.
 *
 *   node porting/check-mixtilinear-sangaku-3.mjs
 *
 * Part 1 checks the rules: the applet's 500 × 400 board and opening triangle,
 * its two checkboxes (both off because the page sets no ShowNames parameter),
 * the three draggable vertices, the refusal of a degenerate triangle and the
 * absence of a win or loss.
 *
 * Part 2 walks about a thousand triangles (a fixed grid plus every case of a
 * seeded sweep).  On each one it compares the core with a second, literal
 * transcription of the applet's FindCircumcenter, FindIncenter, NearestPoint,
 * Compute(V,P,Q), PerpAt and Compare bytecode, and checks the page's claims:
 * the three tangencies, r_A = r/cos²(A/2), both denominators positive, the
 * half-angle identities and the reconstructed circumcircle diameter.  It also
 * tests the page's printed denominator, which ends in (x−y)²x² instead of the
 * (x−y)²z² used by the preceding sentence and by Compare().
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("mixtilinear-sangaku-3/mixtilinear-sangaku-3-core.js", "MixtilinearSangaku3Core");
const V = C.VIEW;
const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol;

/* --------------------------------------------------------------------------
 * A second transcription of GeoSDoub / MixtilinearSangaku3Canvas, written
 * from javap -c output rather than from the core above.  Deliberately uses
 * separate helpers and the bytecode's own operation order.
 * ------------------------------------------------------------------------ */

const pt = (x, y) => ({ x: x, y: y });
const hypot = (p, q) => Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);
const sq = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;

/* GeoSDoub.Intersect(DoubPoint,DoubPoint,DoubPoint,DoubPoint) */
function crossing(u0, u1, v0, v1) {
  const ua = u1.y - u0.y, ub = u0.x - u1.x, uc = ua * u0.x + ub * u0.y;
  const va = v1.y - v0.y, vb = v0.x - v1.x, vc = va * v0.x + vb * v0.y;
  const d = ua * vb - va * ub;
  if (d === 0) return pt(NaN, NaN);
  return pt((uc * vb - vc * ub) / d, (ua * vc - va * uc) / d);
}

/* GeoSDoub.FindCircumcenter(A,B,C) */
function circum(p, q, r) {
  const mAB = pt((p.x + q.x) / 2, (p.y + q.y) / 2);
  const mBC = pt((q.x + r.x) / 2, (q.y + r.y) / 2);
  const nAB = pt(mAB.x + q.y - p.y, mAB.y - q.x + p.x);
  const nBC = pt(mBC.x + r.y - q.y, mBC.y - r.x + q.x);
  return crossing(mAB, nAB, mBC, nBC);
}

/* GeoSDoub.ComputeAngle(P,Q,R) is the angle at P. */
function angle(p, q, r) {
  const c = (sq(p, q) + sq(p, r) - sq(q, r)) / (2 * hypot(p, q) * hypot(p, r));
  return Math.acos(Math.max(-1, Math.min(1, c)));
}

/* GeoSDoub.FindOrientation and Rotate(p,q,angle,n) */
function winding(p, q, r) {
  const twice = r.x * p.y - r.x * q.y + r.y * q.x - r.y * p.x + p.x * q.y - q.x * p.y;
  return twice > 0 ? 1 : -1;
}
function turned(p, q, theta, n) {
  const co = Math.cos(theta), si = Math.sin(theta);
  return pt(p.x + co * (q.x - p.x) - n * si * (q.y - p.y),
    p.y + n * si * (q.x - p.x) + co * (q.y - p.y));
}

/* GeoSDoub.FindIncenter */
function inCentre(p, q, r) {
  const halfP = angle(p, q, r) / 2;
  const halfQ = angle(q, r, p) / 2;
  const n = winding(p, q, r);
  const rayP = turned(p, q, halfP, n);
  const rayQ = turned(q, r, halfQ, n);
  return crossing(p, rayP, q, rayQ);
}

/* GeoSDoub.NearestPoint(P,A,B) */
function foot(p, a, b) {
  if (sq(b, a) < 0.1) return p;
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return pt(a.x + t * dx, a.y + t * dy);
}

/* Canvas.PerpAt(P,Q), then Canvas.Compute(V,P,Q) with Incircle.I */
function across(p, q) {
  return pt(p.x - 10 * (q.y - p.y), p.y + 10 * (q.x - p.x));
}
function mixtilinear(v, p, q, I) {
  const line = across(I, v);
  const t1 = crossing(I, line, v, p);
  const t2 = crossing(I, line, v, q);
  const n1 = across(t1, v);
  const n2 = across(t2, v);
  const centre = crossing(t1, n1, t2, n2);
  return { centre: centre, radius: hypot(centre, t1), t1: t1, t2: t2 };
}

function applet(A, B, C) {
  const O = circum(A, B, C);
  const R = (hypot(O, A) + hypot(O, B) + hypot(O, C)) / 3;
  const I = inCentre(A, B, C);
  const r = (hypot(I, foot(I, A, B)) + hypot(I, foot(I, B, C)) + hypot(I, foot(I, C, A))) / 3;
  const a = mixtilinear(A, B, C, I);
  const b = mixtilinear(B, C, A, I);
  const c = mixtilinear(C, A, B, I);
  return { O: O, R: R, I: I, r: r, a: a, b: b, c: c };
}

/* Canvas.Compare(): slots 4, 6, 8, 10, 12, 18, 20, 22 of the bytecode. */
function appletCompare(g) {
  const l4 = 0.2 * g.R;
  const l6 = 0.2 * g.a.radius;
  const l8 = 0.2 * g.b.radius;
  const l10 = 0.2 * g.c.radius;
  const l12 = l6 * l8;
  const l14 = l6 * l6;
  const l16 = l8 * l8;
  const l18 = l14 * l16 - (l6 - l8) * (l6 - l8) * l10 * l10;
  const l20 = (l6 + l8) * l10 - l12;
  let l22 = l12 / l18 + 0.5 / l20;
  l22 = l22 * l12 * l10;
  return { actual: l4, computed: l22, x: l6, y: l8, z: l10 };
}

function samePoint(a, b, tol) {
  return near(a.x, b.x, tol) && near(a.y, b.y, tol);
}

/* ------------------------------------------------------------ 1. the rules */

{
  equal("the board is the applet's 500 × 400 canvas", V, { width: 500, height: 400 });
  const s = C.start({});
  check("A starts at the applet's (width/2, height/6)",
    s.A.x === 250 && s.A.y === 400 / 6);
  check("B starts at (width/4, 2*height/3)", s.B.x === 125 && s.B.y === 800 / 3);
  check("C starts at (3*width/4, 5*height/9)", s.C.x === 375 && s.C.y === 2000 / 9);
  check("the page sets no ShowNames parameter and Compare starts off",
    s.options.names === false && s.options.compare === false);
  equal("only the three vertices can be dragged", C.legalMoves(s), ["A", "B", "C"]);
  check("an illustration has no win or loss", C.result(s) === null);
  check("a fresh drawing has not been explored", s.explored === false);
  check("the opening triangle has all four circles",
    [C.geometry(s).circumRadius, C.geometry(s).inradius,
      C.geometry(s).circleA.r, C.geometry(s).circleB.r, C.geometry(s).circleC.r]
      .every((v) => Number.isFinite(v) && v > 0));

  const moved = C.move(s, "A", { x: 210, y: 90 });
  check("dragging A keeps the other vertices and marks the drawing explored",
    moved.A.x === 210 && moved.A.y === 90 && moved.B === s.B && moved.C === s.C &&
    moved.explored === true && s.explored === false);
  check("a drag outside the board stops at the margin",
    C.move(s, "B", { x: -500, y: 9999 }).B.x === 24 &&
    C.move(s, "B", { x: -500, y: 9999 }).B.y === 376);
  check("an unknown handle and a non-finite point are refused",
    C.move(s, "D", { x: 1, y: 2 }) === s && C.move(s, "A", { x: NaN, y: 2 }) === s);
  check("a move that would flatten the triangle is refused",
    C.move(s, "A", { x: 125, y: 800 / 3 }) === s);
  check("collinear points have no geometry",
    C.geometry({ A: pt(0, 0), B: pt(100, 100), C: pt(200, 200), options: {} }) === null);

  const toggled = C.setOption(C.setOption(s, "names", true), "compare", true);
  check("the two checkboxes switch independently and set the explored flag",
    toggled.options.names && toggled.options.compare && toggled.explored &&
    C.setOption(s, "unknown", true) === s);
  const reset = C.reset(toggled);
  check("reset restores the triangle but keeps options and the explored flag",
    reset.A.x === 250 && reset.A.y === 400 / 6 && reset.B.x === 125 &&
    reset.options.compare && reset.explored);
  check("the status speaks the two numbers only when Check computations is on",
    /Corner diameters/.test(C.describe(s)) &&
    /Diameter [\d.]+ · Computed [\d.]+/.test(C.describe(toggled)));
}

/* ---------------------------------- 2. every triangle, against the bytecode */

{
  const rand = rng(1795);
  const cases = [];
  const gridA = [pt(250, 60), pt(120, 300), pt(380, 300), pt(250, 200)];
  const grid = [pt(70, 60), pt(180, 100), pt(300, 80), pt(430, 130),
    pt(90, 300), pt(200, 340), pt(320, 300), pt(440, 330)];
  for (const A of gridA) {
    for (let i = 0; i < grid.length; i++) {
      for (let j = i + 1; j < grid.length; j++) {
        const B = grid[i], Cc = grid[j];
        const cross = (B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x);
        if (Math.abs(cross) > 2500) cases.push([A, B, Cc]);
      }
    }
  }
  for (let k = 0; k < 1400; k++) {
    const A = pt(40 + rand() * 420, 40 + rand() * 320);
    const B = pt(40 + rand() * 420, 40 + rand() * 320);
    const Cc = pt(40 + rand() * 420, 40 + rand() * 320);
    const cross = (B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x);
    if (Math.abs(cross) > 4000) cases.push([A, B, Cc]);
  }

  let agree = true, rule = true, tangent = true, radii = true;
  let positive = true, halfAngle = true, printedDiff = 0, printedAgree = 0;
  let worstAgree = 0, worstRule = 0, worstTangent = 0, worstRadius = 0;

  for (const [A, B, Cc] of cases) {
    const state = { A: A, B: B, C: Cc, options: { names: false, compare: true }, explored: true };
    const g = C.geometry(state);
    const a = applet(A, B, Cc);
    const cmp = C.compare(g);
    const ac = appletCompare(a);
    if (!g || !Number.isFinite(a.R)) { agree = false; continue; }

    /* The core and the second transcription must give the same geometry. */
    const tol = 1e-6 * Math.max(1, a.R);
    agree = agree &&
      samePoint(g.circumcenter, a.O, tol) && near(g.circumRadius, a.R, tol) &&
      samePoint(g.incenter, a.I, tol) && near(g.inradius, a.r, tol) &&
      samePoint(g.circleA, a.a.centre, tol) && near(g.circleA.r, a.a.radius, tol) &&
      samePoint(g.circleB, a.b.centre, tol) && near(g.circleB.r, a.b.radius, tol) &&
      samePoint(g.circleC, a.c.centre, tol) && near(g.circleC.r, a.c.radius, tol) &&
      samePoint(g.touchA.p, a.a.t1, tol) && samePoint(g.touchB.q, a.b.t2, tol);
    worstAgree = Math.max(worstAgree, Math.abs(g.circleA.r - a.a.radius),
      Math.abs(g.circumRadius - a.R));

    /* The page's rule, reconstructed independently by Compare(). */
    const err = Math.abs(cmp.computed - ac.computed) + Math.abs(cmp.actual - ac.actual);
    worstRule = Math.max(worstRule, Math.abs(ac.computed - ac.actual));
    rule = rule && err < 1e-6 * Math.max(1, a.R) &&
      near(ac.computed, ac.actual, 1e-5 * Math.max(1, a.R / 5));

    /* Each circle touches two sides and the circumcircle from inside, and its
     * centre is one radius from the two tangency points Compute() found. */
    const t = C.tangency(g);
    worstTangent = Math.max(worstTangent, t);
    tangent = tangent && t < 1e-6 * Math.max(1, a.R / 100);

    /* The page never states rho_A, but the rule follows from it; verify it
     * against the applet's own construction at every triangle. */
    const k = g.inradius / 5;
    const rA = k / Math.cos(g.angles.A / 2) ** 2;
    const rB = k / Math.cos(g.angles.B / 2) ** 2;
    const rC = k / Math.cos(g.angles.C / 2) ** 2;
    worstRadius = Math.max(worstRadius,
      Math.abs(g.circleA.r / 5 - rA), Math.abs(g.circleB.r / 5 - rB),
      Math.abs(g.circleC.r / 5 - rC));
    radii = radii && near(g.circleA.r / 5, rA, 1e-7 * Math.max(1, rA)) &&
      near(g.circleB.r / 5, rB, 1e-7 * Math.max(1, rB)) &&
      near(g.circleC.r / 5, rC, 1e-7 * Math.max(1, rC));

    /* With alpha = tan(A/2) etc., alpha*beta + beta*gamma + gamma*alpha = 1
     * and x,y,z are k(1+alpha²), k(1+beta²), k(1+gamma²).  Both denominators
     * therefore stay positive, with these exact forms. */
    const al = Math.tan(g.angles.A / 2);
    const be = Math.tan(g.angles.B / 2);
    const ga = Math.tan(g.angles.C / 2);
    const u = 1 + al * al, v = 1 + be * be, w = 1 + ga * ga;
    const root = Math.sqrt(u * v * w);
    positive = positive && cmp.den1 > 0 && cmp.den2 > 0 &&
      near(al * be + be * ga + ga * al, 1, 1e-12);
    halfAngle = halfAngle &&
      near(cmp.den1, 4 * k * al * be * cmp.x * cmp.y * cmp.z, 1e-6 * Math.max(1, cmp.den1)) &&
      near(cmp.den2, 2 * ga * k * k * root, 1e-6 * Math.max(1, cmp.den2)) &&
      near(cmp.computed, k * root / (4 * al * be * ga), 1e-5 * Math.max(1, cmp.actual));

    /* The page's printed denominator uses x² where its prose and Compare()
     * use z²; it fails for a typical scalene triangle. */
    printedDiff = Math.max(printedDiff, Math.abs(cmp.printed - cmp.actual));
    if (near(cmp.printed, cmp.actual, 1e-6 * Math.max(1, cmp.actual))) printedAgree++;
  }

  check(`${cases.length} triangles were computed`, cases.length > 900);
  check("the core reproduces the applet's geometry in every case", agree);
  check(`the largest geometry disagreement is ${worstAgree.toExponential(1)}`, worstAgree < 1e-6);
  check("the page's rule reconstructs the circumcircle diameter in every case", rule);
  check(`the largest rule error is ${worstRule.toExponential(1)}`, worstRule < 1e-5);
  check("all three circles are tangent to both sides, the circumcircle and their touch points", tangent);
  check(`the largest tangency error is ${worstTangent.toExponential(1)}`, worstTangent < 1e-6);
  check("each corner circle has radius (r/5)/cos²(half angle)", radii);
  check(`the largest half-angle radius error is ${worstRadius.toExponential(1)}`, worstRadius < 1e-7);
  check("both denominators of the rule are positive for every triangle", positive);
  check("the half-angle identities give the applet's two denominators and its answer", halfAngle);
  check(`the page's printed formula errs by up to ${printedDiff.toFixed(2)} applet units`,
    printedDiff > 0.1);
  check(`the printed formula agrees only for the ${printedAgree} symmetric cases`,
    printedAgree < cases.length / 20);
}

/* ------------------------------------- 3. the symmetric case and the page typo */

{
  const R = 140, centre = pt(250, 200);
  const eq = {
    A: pt(centre.x, centre.y - R),
    B: pt(centre.x + R * Math.sqrt(3) / 2, centre.y + R / 2),
    C: pt(centre.x - R * Math.sqrt(3) / 2, centre.y + R / 2),
    options: { names: false, compare: true }, explored: true,
  };
  const g = C.geometry(eq);
  const cmp = C.compare(g);
  check("in an equilateral triangle the three corner circles are equal",
    near(cmp.x, cmp.y, 1e-9) && near(cmp.y, cmp.z, 1e-9));
  check("for equilateral diameters both the applet's and the page's formulas work",
    near(cmp.computed, cmp.actual, 1e-9) && near(cmp.printed, cmp.actual, 1e-9));
  check("the equilateral corner radius is 2R/3", near(g.circleA.r, 2 * g.circumRadius / 3, 1e-9));

  const startCmp = C.compare(C.geometry(C.start({})));
  check("the page's printed denominator is wrong for the opening scalene triangle",
    Math.abs(startCmp.printed - startCmp.actual) > 0.1 &&
    Math.abs(startCmp.computed - startCmp.actual) < 1e-6);
  check("the printed and correct denominators differ on a scalene triangle",
    Math.abs(startCmp.x - startCmp.y) > 0.01 &&
    Math.abs(startCmp.x - startCmp.z) > 0.01 &&
    Math.abs(startCmp.printed - startCmp.computed) > 0.1);
  const pos = {
    A: { x: C.START.A.x, y: C.START.A.y },
    B: { x: C.START.B.x, y: C.START.B.y },
    C: { x: C.START.C.x, y: C.START.C.y },
    options: { names: false, compare: true }, explored: true,
  };
  check("the state handed to Track is plain, readable data",
    /"circumRadius"/.test(JSON.stringify(C.geometry(pos))) &&
    typeof C.describe(pos) === "string" && C.describe(pos).length > 10);
}

done("mixtilinear-sangaku-3");
