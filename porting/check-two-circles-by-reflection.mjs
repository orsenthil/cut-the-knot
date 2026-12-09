#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-circles-by-reflection/two-circles-by-reflection-core.js.
 *
 *   node porting/check-two-circles-by-reflection.mjs
 *
 * The page's claims are checked, not copied:
 *  - the circumcircles (B, Ci, Cx) and (C, Bi, Bx) are congruent (equal
 *    radii), and are reflections of each other in AX;
 *  - two reflections in lines through A compose to a rotation about A
 *    mapping Bx -> Bi and Cx -> Ci, and angle ACiCx equals angle ABiBx;
 *  - Bj (the reflection of Bi in AX) lies on the (B, Ci, Cx) circle, so
 *    B, Ci, Cx, Bj is cyclic and the page's first angle sum is 180 degrees;
 *  - the page's second angle sum, angle ABiBx + angle CBiBx = 180, holds
 *    only in the pictured case AB < AC (where Bi lies between A and C on
 *    the line AC). When AB > AC the two unsigned angles at Bi are equal
 *    instead and their sum is generally not 180. The theorem itself
 *    survives in both cases, as shown by the cyclic check above.
 * A second, literal transcription of the applet's own methods (bisector
 * feet by rotating a ray through half the angle, pairwise bisector
 * intersections averaged, circumcentres by the determinant formula with
 * the applet's mean-of-three-distances radius) is compared with the core
 * over an exhaustive small grid and over seeded random configurations.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-circles-by-reflection/two-circles-by-reflection-core.js", "TwoCirclesByReflectionCore");

const pt = (x, y) => ({ x, y });
const close = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const closePt = (p, q, tol = 1e-7) => !!p && !!q && close(p.x, q.x, tol) && close(p.y, q.y, tol);
const cross2 = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const DEG = 180 / Math.PI;
const angleDeg = (v, p, q) => C.angle(v, p, q) * DEG;

/* ----------------- second transcription: the applet's own methods ------- */

/** GeoSDoub.FindAngleBisector: rotate ray v->p by half the angle to q, meet pq. */
function appletBisectorFoot(v, p, q) {
  const u = C.sub(p, v), w = C.sub(q, v);
  const half = C.signedAngle(u, w) / 2;
  const rot = C.rotate(p, v, half);
  return C.lineIntersection(v, rot, p, q);
}

/** Two x/y scalar helpers, written out instead of reusing the core's. */
function appletFoot(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
  return pt(a.x + dx * t, a.y + dy * t);
}

/** ReflectPointInLine: nearest point on the line, then 2*foot - p. */
function appletReflect(p, a, b) {
  const f = appletFoot(p, a, b);
  return pt(2 * f.x - p.x, 2 * f.y - p.y);
}

/** Barycenter(p,q,r): the plain average, as the applet's Incenter uses it. */
function appletBarycenter(p, q, r) {
  return pt((p.x + q.x + r.x) / 3, (p.y + q.y + r.y) / 3);
}

/** Incenter(): pairwise intersections of the three bisectors, averaged. */
function appletIncenter(A, B, Cc) {
  const La = appletBisectorFoot(A, B, Cc);
  const Lb = appletBisectorFoot(B, Cc, A);
  const Lc = appletBisectorFoot(Cc, A, B);
  const I1 = C.lineIntersection(A, La, B, Lb);
  const I2 = C.lineIntersection(B, Lb, Cc, Lc);
  const I3 = C.lineIntersection(Cc, Lc, A, La);
  if (!I1 || !I2 || !I3) return null;
  return appletBarycenter(I1, I2, I3);
}

/** GetCircle: circumcentre (here by the determinant formula) and the
 * applet's radius, the mean of the centre-to-vertex distances. */
function appletCircle(p, q, r) {
  const d = 2 * (p.x * (q.y - r.y) + q.x * (r.y - p.y) + r.x * (p.y - q.y));
  if (Math.abs(d) < 1e-12) return null;
  const p2 = p.x * p.x + p.y * p.y, q2 = q.x * q.x + q.y * q.y, r2 = r.x * r.x + r.y * r.y;
  const o = pt(
    (p2 * (q.y - r.y) + q2 * (r.y - p.y) + r2 * (p.y - q.y)) / d,
    (p2 * (r.x - q.x) + q2 * (p.x - r.x) + r2 * (q.x - p.x)) / d,
  );
  return { center: o, radius: (C.dist(o, p) + C.dist(o, q) + C.dist(o, r)) / 3 };
}

/** appletCompute: the whole construction by the applet's literal steps. */
function appletCompute(A, B, Cc, X) {
  const I = appletIncenter(A, B, Cc);
  if (!I) return null;
  const Bi = appletReflect(B, A, I), Bx = appletReflect(B, A, X);
  const Ci = appletReflect(Cc, A, I), Cx = appletReflect(Cc, A, X);
  const Bj = appletReflect(Bi, A, X);
  return {
    I: I, Bi: Bi, Bx: Bx, Ci: Ci, Cx: Cx, Bj: Bj,
    circleB: appletCircle(B, Ci, Cx),
    circleC: appletCircle(Cc, Bi, Bx),
  };
}

/* --------------------------------------------------------- configurations */

function gridCases() {
  const A = pt(0, 0);
  const pts = [pt(60, 10), pt(10, 70), pt(90, 50), pt(-60, 40), pt(40, -80), pt(-80, -50), pt(120, 130), pt(-30, 110)];
  const cases = [];
  for (const B of pts) for (const Cc of pts) for (const X of pts) {
    if (Math.abs(cross2(A, B, Cc)) < 100) continue;
    cases.push({ A: A, B: B, C: Cc, X: X });
  }
  return cases;
}

function randomCases(count, seed) {
  const rand = rng(seed);
  const cases = [];
  for (let i = 0; i < count; i++) {
    const A = pt((rand() - 0.5) * 400, (rand() - 0.5) * 300);
    const B = pt((rand() - 0.5) * 400, (rand() - 0.5) * 300);
    const Cc = pt((rand() - 0.5) * 400, (rand() - 0.5) * 300);
    const X = pt((rand() - 0.5) * 400, (rand() - 0.5) * 300);
    if (C.dist(A, B) < 25 || C.dist(A, Cc) < 25 || C.dist(A, X) < 25) continue;
    if (Math.abs(cross2(A, B, Cc)) < 300) continue;
    cases.push({ A: A, B: B, C: Cc, X: X });
  }
  return cases;
}

const grid = gridCases();
const random = randomCases(1600, 7657);
const allCases = grid.concat(random);

/* ------------------------------------------------------------ 1. basics */

{
  const s = C.start({});
  check("the applet's starting points (fractions of the canvas)",
    closePt(s.A, pt(160, 100)) && closePt(s.B, pt(400 / 3, 200))
    && closePt(s.C, pt(300, 200)) && closePt(s.X, pt(800 / 3, 225)));
  check("panel defaults: names on (ShowNames=1), the rest off",
    s.options.names === true && s.options.bisectors === false
    && s.options.reflections === false && s.options.extra === false
    && s.options.bigCircles === false);
  check("a fresh picture is unexplored and has no result", s.explored === false && C.result(s) === null);

  const moved = C.move(s, "X", pt(9999, -50));
  check("move clamps to the board and marks explored",
    moved.explored === true && moved.X.x === C.WIDTH - C.PAD && moved.X.y === C.PAD);
  check("move does not change the given state", s.X.x === 800 / 3 && s.explored === false);
  equal("an unknown point name leaves the state alone", C.move(s, "Z", pt(1, 1)), s);

  const toggled = C.setOption(s, "bigCircles", true);
  check("setOption ticks a known box and marks explored",
    toggled.options.bigCircles === true && toggled.explored === true && s.options.bigCircles === false);
  equal("an unknown option leaves the state alone", C.setOption(s, "nope", true), s);

  const reset = C.reset(toggled);
  check("reset restores the points but keeps the settings",
    closePt(reset.A, s.A) && closePt(reset.X, s.X)
    && reset.options.bigCircles === true && reset.explored === true);
}

/* ------------------------------------- 2. reflections and the incenter */

{
  let ok = true, onLine = true, lenOk = true;
  for (const cfg of allCases) {
    const g = C.compute(cfg);
    if (!g) { ok = false; continue; }
    const g2 = appletCompute(cfg.A, cfg.B, cfg.C, cfg.X);
    ok = ok && closePt(g.I, g2.I, 1e-6) && closePt(g.Bi, g2.Bi, 1e-6)
      && closePt(g.Bx, g2.Bx, 1e-6) && closePt(g.Ci, g2.Ci, 1e-6)
      && closePt(g.Cx, g2.Cx, 1e-6) && closePt(g.Bj, g2.Bj, 1e-6);
    // AI bisects angle BAC, so reflecting B in AI lands on the line AC.
    onLine = onLine && Math.abs(cross2(cfg.A, g.Bi, cfg.C)) < 1e-6
      && Math.abs(cross2(cfg.A, g.Ci, cfg.B)) < 1e-6;
    lenOk = lenOk && close(C.dist(cfg.A, g.Bi), C.dist(cfg.A, cfg.B), 1e-7)
      && close(C.dist(cfg.A, g.Bx), C.dist(cfg.A, cfg.B), 1e-7)
      && close(C.dist(cfg.A, g.Ci), C.dist(cfg.A, cfg.C), 1e-7)
      && close(C.dist(cfg.A, g.Cx), C.dist(cfg.A, cfg.C), 1e-7);
  }
  check("core reflections and incenter match the applet transcription (grid + random)", ok);
  check("Bi lies on line AC and Ci on line AB, at distances AB and AC from A", onLine && lenOk);

  let eqDist = true;
  for (const cfg of allCases) {
    const g = C.compute(cfg);
    const d1 = C.distanceToLine(g.I, cfg.A, cfg.B);
    const d2 = C.distanceToLine(g.I, cfg.B, cfg.C);
    const d3 = C.distanceToLine(g.I, cfg.C, cfg.A);
    eqDist = eqDist && close(d1, d2, 1e-7) && close(d2, d3, 1e-7);
  }
  check("the incenter is equidistant from all three sides", eqDist);
}

/* ------------------------------- 3. circumcircles vs the applet method */

{
  const known = C.circumcircle(pt(0, 0), pt(4, 0), pt(0, 3));
  check("circumcircle of (0,0),(4,0),(0,3) is centre (2,1.5), radius 2.5",
    known && closePt(known.center, pt(2, 1.5)) && close(known.radius, 2.5));
  check("collinear or repeated points have no circumcircle",
    C.circumcircle(pt(0, 0), pt(1, 1), pt(2, 2)) === null
    && C.circumcircle(pt(0, 0), pt(0, 0), pt(2, 2)) === null);

  let ok = true, seen = 0;
  for (const cfg of allCases) {
    const g = C.compute(cfg);
    const g2 = appletCompute(cfg.A, cfg.B, cfg.C, cfg.X);
    if (!g.circleB || !g.circleC) continue;
    seen++;
    ok = ok && !!g2.circleB && !!g2.circleC
      && closePt(g.circleB.center, g2.circleB.center, 1e-6)
      && close(g.circleB.radius, g2.circleB.radius, 1e-6)
      && closePt(g.circleC.center, g2.circleC.center, 1e-6)
      && close(g.circleC.radius, g2.circleC.radius, 1e-6);
  }
  check("core circumcircles match the applet GetCircle transcription", ok && seen > 1000);
}

/* ------------------------------------------------- 4. the page's theorem */

{
  let radii = true, centres = true, cyclic = true, seen = 0;
  for (const cfg of allCases) {
    const g = C.compute(cfg);
    if (!g.circleB || !g.circleC) continue;
    seen++;
    radii = radii && close(g.circleB.radius, g.circleC.radius, 1e-7);
    centres = centres && closePt(C.reflect(g.circleC.center, cfg.A, cfg.X), g.circleB.center, 1e-6);
    cyclic = cyclic && close(C.dist(g.Bj, g.circleB.center), g.circleB.radius, 1e-6);
  }
  check("CONGRUENT: the two circumradii are equal in every defined case", radii && seen > 1000);
  check("the circles are reflections of each other in AX (centres reflect)", centres);
  check("Bj lies on circle (B, Ci, Cx): B, Ci, Cx, Bj is cyclic", cyclic);
}

/* ------------------------------------------- 5. rotation and angle claims */

{
  let rot = true, baseAngles = true, triRefl = true;
  let sum1 = true, pictured = true, beyond = true, seen = 0, seenPictured = 0, seenBeyond = 0;
  for (const cfg of allCases) {
    const g = C.compute(cfg);
    if (!g.circleB || !g.circleC) continue;
    // Composition reflect-in-AI after reflect-in-AX is the rotation about A
    // through twice the signed angle from AX to AI; it maps Bx -> Bi, Cx -> Ci.
    const theta = 2 * C.signedAngle(C.sub(cfg.X, cfg.A), C.sub(g.I, cfg.A));
    rot = rot && closePt(C.rotate(g.Bx, cfg.A, theta), g.Bi, 1e-6)
      && closePt(C.rotate(g.Cx, cfg.A, theta), g.Ci, 1e-6);
    baseAngles = baseAngles && close(angleDeg(g.Ci, cfg.A, g.Cx), angleDeg(g.Bi, cfg.A, g.Bx), 1e-6);
    triRefl = triRefl
      && closePt(C.reflect(cfg.B, cfg.A, cfg.X), g.Bx, 1e-7)
      && closePt(C.reflect(g.Cx, cfg.A, cfg.X), cfg.C, 1e-7)
      && closePt(C.reflect(g.Bj, cfg.A, cfg.X), g.Bi, 1e-7);

    const degenerateAngle = [g.Ci, g.Bj, g.Bi].some((v) =>
      C.dist(v, cfg.B) < 1e-6 || C.dist(v, cfg.C) < 1e-6 || C.dist(v, cfg.A) < 1e-6
      || C.dist(v, g.Cx) < 1e-6 || C.dist(v, g.Bx) < 1e-6);
    if (degenerateAngle) continue;
    seen++;
    // The page's first sum: opposite angles of the cyclic quadrilateral.
    sum1 = sum1 && close(angleDeg(g.Ci, cfg.B, g.Cx) + angleDeg(g.Bj, cfg.B, g.Cx), 180, 1e-6);
    const angleABiC = angleDeg(g.Bi, cfg.A, cfg.C);
    const sum2 = angleDeg(g.Bi, cfg.A, g.Bx) + angleDeg(g.Bi, cfg.C, g.Bx);
    if (C.dist(cfg.A, cfg.B) < C.dist(cfg.A, cfg.C) - 1e-6) {
      seenPictured++;
      pictured = pictured && close(sum2, 180, 1e-6) && close(angleABiC, 180, 1e-3);
    } else if (C.dist(cfg.A, cfg.B) > C.dist(cfg.A, cfg.C) + 1e-6) {
      seenBeyond++;
      // acos is ill-conditioned near 0, so this one uses a looser tolerance.
      beyond = beyond && close(angleABiC, 0, 1e-3);
    }
  }
  check("reflecting twice is the rotation about A mapping Bx->Bi and Cx->Ci", rot);
  check("angle ACiCx equals angle ABiBx (the page's base-angle claim)", baseAngles);
  check("triangle BCxBj reflects in AX onto triangle BxCBi", triRefl);
  check("angle BCiCx + angle BBjCx = 180 degrees (cyclic)", sum1 && seen > 1000);
  check("the page's 180-degree step holds in the pictured case AB < AC", pictured && seenPictured > 100);
  check("when AB > AC, Bi is beyond C on line AC (angle ABiC = 0, not 180)", beyond && seenBeyond > 100);
}

/* ------------------------------------------------------ 6. the big circles */

{
  let ok = true, seen = 0;
  for (const cfg of allCases) {
    const g = C.compute(cfg);
    const bigB = C.circumcircle(cfg.B, g.Bx, g.Bi);
    const bigC = C.circumcircle(cfg.C, g.Cx, g.Ci);
    if (!bigB || !bigC) continue;
    seen++;
    ok = ok && closePt(bigB.center, cfg.A, 1e-6) && close(bigB.radius, C.dist(cfg.A, cfg.B), 1e-7)
      && closePt(bigC.center, cfg.A, 1e-6) && close(bigC.radius, C.dist(cfg.A, cfg.C), 1e-7)
      && closePt(g.bigCircleB.center, bigB.center, 1e-7) && close(g.bigCircleB.radius, bigB.radius, 1e-7)
      && closePt(g.bigCircleC.center, bigC.center, 1e-7) && close(g.bigCircleC.radius, bigC.radius, 1e-7);
  }
  check("the big circles are centred at A with radii AB and AC", ok && seen > 500);
}

/* --------------------------------------------------------- 7. degenerates */

{
  const s = C.start({});
  check("X on A gives no construction", C.geometry(s.A, s.B, s.C, s.A) === null);
  check("collinear A, B, C gives no construction",
    C.geometry(pt(0, 0), pt(60, 0), pt(120, 0), pt(30, 40)) === null);
  check("the applet's 3-unit guard: B within 3 of A gives no construction",
    C.geometry(pt(0, 0), pt(2, 0), pt(0, 60), pt(30, 40)) === null);
  check("X within 3 of A gives no construction",
    C.geometry(pt(0, 0), pt(60, 10), pt(10, 70), pt(2, 1)) === null);

  const I = C.incenter(s.A, s.B, s.C);
  const XonAI = pt(s.A.x + 2 * (I.x - s.A.x), s.A.y + 2 * (I.y - s.A.y));
  const g = C.geometry(s.A, s.B, s.C, XonAI);
  check("X on line AI: Bi = Bx and Ci = Cx, so both circles are undefined",
    !!g && closePt(g.Bi, g.Bx, 1e-9) && closePt(g.Ci, g.Cx, 1e-9)
    && g.circleB === null && g.circleC === null);
  check("describe() says so instead of naming a radius",
    /not defined/.test(C.describe({ A: s.A, B: s.B, C: s.C, X: XonAI, options: s.options, explored: true })));
}

/* ------------------------------------------------------------ 8. position */

{
  const s = C.start({});
  const g = C.compute(s);
  const p = C.position(s);
  check("position() reports congruent radii for the starting picture",
    p.congruent === true && close(p.radiusB, g.circleB.radius, 1e-9)
    && close(p.radiusC, g.circleC.radius, 1e-9));
  check("position() is plain data (JSON round-trip)",
    JSON.stringify(JSON.parse(JSON.stringify(p))) === JSON.stringify(p));
  check("describe() reports the shared radius",
    C.describe(s).indexOf(g.circleB.radius.toFixed(1)) >= 0);
  check("the grid and random sweeps were not vacuous",
    grid.length > 200 && random.length > 1000);
}

done("two-circles-by-reflection");
