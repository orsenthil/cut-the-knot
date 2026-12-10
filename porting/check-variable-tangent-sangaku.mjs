#!/usr/bin/env node
"use strict";

/*
 * Logic test for variable-tangent-sangaku/variable-tangent-sangaku-core.js.
 *
 *   node porting/check-variable-tangent-sangaku.mjs
 *
 * The page claims: with R1, R2 the radii of the two circles on A and B and
 * r the radius of the small circle Q between them, x^2 = 4*R1*r,
 * y^2 = 4*R2*r and (x + y)^2 = 4*R1*R2 for the gaps x, y along AB; the
 * identity 2*R*r = x*y - 2*r*h for the fixed circle (radius R, centre
 * offset h from the midpoint of AB); a right triangle with a + c = 2b must
 * be 3-4-5; and Q stays tangent to a fixed circle through A and B of
 * radius 5/8 * AB. Every claim is tested over a grid of configurations,
 * and a second, literal transcription of the applet's Compute and drag
 * adjustment is compared with the core everywhere.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("variable-tangent-sangaku/variable-tangent-sangaku-core.js", "VariableTangentSangakuCore");

const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

// A configuration with the two base circles tangent: AB^2 = 4*R1*R2.
function config(ab, r1, flip, below) {
  const r2 = (ab * ab) / (4 * r1);
  const ay = 200, ax = 100;
  const s = below ? 1 : -1; // centres below the line when `below`
  const A = { x: ax, y: ay }, B = { x: ax + ab, y: ay };
  const Cc = { x: ax, y: ay + s * r1 }, D = { x: ax + ab, y: ay + s * r2 };
  if (!flip) return { Ap: A, Bp: B, Cp: Cc, Dp: D };
  return { Ap: B, Bp: A, Cp: D, Dp: Cc };
}

/* ------------------- second transcription: the applet's own Compute ------ */
function appletCompute(Ap, Bp, Cp, Dp) {
  let A, B, Cc, D;
  if (Ap.x < Bp.x) { A = Ap; B = Bp; Cc = Cp; D = Dp; }
  else { A = Bp; B = Ap; Cc = Dp; D = Cp; }
  const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
  const circleA = { center: Cc, radius: dist(A, Cc) };
  const circleB = { center: D, radius: dist(B, D) };
  const l1 = Math.sqrt(circleA.radius);
  const l3 = Math.sqrt(circleB.radius);
  let l5 = 1 / l1 + 1 / l3;
  l5 = 1 / l5 / l5;
  const sign = Cc.y < A.y ? 1 : -1;
  const l9 = Math.sqrt(4 * l5 * circleA.radius);
  const circle = { center: { x: A.x + l9, y: A.y - sign * l5 }, radius: l5 };
  const l11 = (dist(A, B) * 5) / 8;
  const big = {
    center: {
      x: (A.x + B.x) / 2,
      y: A.y + sign * Math.sqrt(l11 * l11 - ((B.x - A.x) * (B.x - A.x)) / 4),
    },
    radius: l11,
  };
  const d = dist(big.center, circle.center);
  const P = {
    x: big.center.x + ((circle.center.x - big.center.x) * big.radius) / d,
    y: big.center.y + ((circle.center.y - big.center.y) * big.radius) / d,
  };
  return { A, B, C: Cc, D, M, circleA, circleB, circleQ: circle, bigCircle: big, P, r: l5, sign };
}

/* ------------------- second transcription: the applet's drag adjustment -- */
function appletSecondRadius(Ap, Bp, r) {
  if (Math.abs(r) < 0.1) return 1;
  if (dist(Ap, Bp) < 0.1) return 1;
  const d2 = dist(Ap, Bp) * dist(Ap, Bp);
  return d2 / 4 / r;
}
function appletAdjust(target, base, otherCentre, otherBase, Ap, Bp) {
  const signed = otherBase.y - otherCentre.y;
  target.y = base.y - appletSecondRadius(Ap, Bp, signed);
}

const ABS = [40, 100, 160, 240, 317.5];
const R1S = [3, 7.5, 16, 25, 40, 64, 100, 150];

/* ------------------------------------------------------------ 1. basics */

{
  const s = C.start({});
  equal("start points", [s.Ap, s.Bp, s.Cp, s.Dp],
    [{ x: 110, y: 210 }, { x: 270, y: 210 }, { x: 110, y: 146 }, { x: 270, y: 110 }]);
  check("a fresh diagram is not explored yet", C.result(s) === null);
  check("start circles are tangent", near(dist(s.Cp, s.Dp), 64 + 100, 1e-9));
  const moved = C.movePoint(s, "Cp", { x: 999, y: 130 });
  check("moving a point marks the diagram explored", C.result(moved) === "done");
  check("reset returns to the start, keeping Show extra",
    (() => { const r = C.reset({ ...moved, showExtra: true }); return r.showExtra === true && !r.explored && near(r.Cp.y, 146); })());
}

/* ------------------------------------- 2. the page's formulas (1), on a grid */

{
  let ok = true;
  for (const ab of ABS) for (const r1 of R1S) for (const flip of [false, true]) for (const below of [false, true]) {
    const g = C.geometry(C.start(config(ab, r1, flip, below)));
    ok = ok && near(g.x * g.x, 4 * g.R1 * g.r) && near(g.y * g.y, 4 * g.R2 * g.r);
    ok = ok && near((g.x + g.y) * (g.x + g.y), ab * ab) && near(ab * ab, 4 * g.R1 * g.R2);
    // Q tangent to the line and externally to both base circles.
    ok = ok && near(Math.abs(g.circleQ.center.y - g.A.y), g.r);
    ok = ok && near(dist(g.circleQ.center, g.C), g.r + g.R1);
    ok = ok && near(dist(g.circleQ.center, g.D), g.r + g.R2);
    // The two base circles tangent to each other and to the line at A, B.
    ok = ok && near(dist(g.C, g.D), g.R1 + g.R2);
    ok = ok && near(Math.abs(g.C.y - g.A.y), g.R1) && near(Math.abs(g.D.y - g.B.y), g.R2);
    ok = ok && near(g.C.x, g.A.x) && near(g.D.x, g.B.x);
  }
  check("formulas (1) and all tangencies hold over the whole grid", ok);
}

/* --------------------------- 3. the fixed circle: radius, centre, invariant */

{
  let ok = true;
  for (const ab of ABS) for (const r1 of R1S) {
    const g = C.geometry(C.start(config(ab, r1, false, false)));
    const O = g.bigCircle.center, R = g.bigCircle.radius;
    ok = ok && near(R, (5 / 8) * ab);
    ok = ok && near(dist(O, g.A), R) && near(dist(O, g.B), R); // through A and B
    ok = ok && near(dist(O, g.circleQ.center), R - g.r); // internally tangent to Q
    ok = ok && near(dist(O, g.M), (3 / 8) * ab); // centre offset h
    ok = ok && near(dist(g.M, g.B), ab / 2);
    // The 3-4-5 triangle O-M-B is right-angled at M.
    const dot = (O.x - g.M.x) * (g.B.x - g.M.x) + (O.y - g.M.y) * (g.B.y - g.M.y);
    ok = ok && near(dot, 0);
  }
  check("fixed circle: radius 5/8 AB, through A and B, tangent to Q, 3-4-5 centre triangle", ok);

  // Invariance: with AB fixed, changing R1 moves Q but not the fixed circle.
  let invariant = true;
  const first = C.geometry(C.start(config(200, 30, false, false))).bigCircle;
  for (const r1 of R1S) {
    const g = C.geometry(C.start(config(200, r1, false, false)));
    invariant = invariant && near(g.bigCircle.radius, first.radius) &&
      near(g.bigCircle.center.x, first.center.x) && near(g.bigCircle.center.y, first.center.y);
  }
  check("the fixed circle does not move as the radii change", invariant);
}

/* ------------------------------------------------- 4. the page's identity (2) */

{
  let ok = true;
  for (const ab of ABS) for (const r1 of R1S) {
    const g = C.geometry(C.start(config(ab, r1, false, false)));
    const R = g.bigCircle.radius;
    const h = dist(g.bigCircle.center, g.M);
    ok = ok && near(2 * R * g.r, g.x * g.y - 2 * g.r * h);
    // And its consequence: R + h = x + y.
    ok = ok && near(R + h, g.x + g.y);
  }
  check("2*R*r = x*y - 2*r*h and R + h = x + y", ok);
}

/* ------------------------------------------- 5. the Egyptian triangle is forced */

{
  // a + c = 2b with a^2 + b^2 = c^2 gives 3b^2 - 4ab = 0, so for b > 0,
  // a = 3b/4 and c = 5b/4: the ratios 3:4:5, for every b.
  let ok = true;
  for (const b of [1, 2, 4, 7.5, 40, 123.4]) {
    const a = (3 * b) / 4, c = (5 * b) / 4;
    ok = ok && near(a + c, 2 * b) && near(a * a + b * b, c * c);
    ok = ok && near(3 * b, 4 * a) && near(3 * c, 5 * a) && near(4 * c, 5 * b);
  }
  check("a + c = 2b forces 3-4-5 (3b = 4a, 3c = 5a, 4c = 5b)", ok);
  // The inversion route: t = 1/2 gives sin = 2t/(1+t^2) = 4/5, hence
  // R = AB / (2 sin) = 5/8 AB.
  const t = 1 / 2;
  check("inversion numbers: sin = 4/5 and R = 5/8 AB",
    near((2 * t) / (1 + t * t), 4 / 5) && near(1 / (2 * (4 / 5)), 5 / 8));
}

/* ------------------------------------------------- 6. the touch point P */

{
  let ok = true;
  for (const ab of ABS) for (const r1 of R1S) {
    const g = C.geometry(C.start(config(ab, r1, false, false)));
    ok = ok && near(dist(g.P, g.bigCircle.center), g.bigCircle.radius);
    ok = ok && near(dist(g.P, g.circleQ.center), g.r);
    const cross = (g.P.x - g.bigCircle.center.x) * (g.circleQ.center.y - g.bigCircle.center.y) -
      (g.P.y - g.bigCircle.center.y) * (g.circleQ.center.x - g.bigCircle.center.x);
    ok = ok && near(cross, 0);
  }
  check("P lies on both the fixed circle and Q, on the line of centres", ok);
}

/* ------------------------- 7. second transcription: Compute, over the grid */

{
  let ok = true;
  for (const ab of ABS) for (const r1 of R1S) for (const flip of [false, true]) for (const below of [false, true]) {
    const pts = config(ab, r1, flip, below);
    const g = C.geometry(C.start(pts));
    const a = appletCompute(pts.Ap, pts.Bp, pts.Cp, pts.Dp);
    ok = ok && near(g.r, a.r, 1e-12) && near(g.sign, a.sign);
    ok = ok && near(g.circleQ.center.x, a.circleQ.center.x, 1e-12) &&
      near(g.circleQ.center.y, a.circleQ.center.y, 1e-12);
    ok = ok && near(g.bigCircle.center.x, a.bigCircle.center.x, 1e-12) &&
      near(g.bigCircle.center.y, a.bigCircle.center.y, 1e-12) &&
      near(g.bigCircle.radius, a.bigCircle.radius, 1e-12);
    ok = ok && near(g.P.x, a.P.x, 1e-12) && near(g.P.y, a.P.y, 1e-12);
    ok = ok && near(g.M.x, a.M.x) && near(g.M.y, a.M.y);
  }
  check("core Compute matches a literal transcription everywhere on the grid", ok);
}

/* ------------------------- 8. dragging: constraints and the second radius */

{
  const s = C.start({});
  let ok = true;
  // Dragging A: C follows in x, B keeps A's new y, D is recomputed.
  {
    const m = C.movePoint(s, "Ap", { x: 150, y: 180 });
    ok = ok && near(m.Cp.x, 150) && near(m.Bp.y, 180) && near(m.Dp.x, 270);
    ok = ok && near(m.Dp.y, 180 - C.secondRadius(m, m.Ap.y - m.Cp.y));
    ok = ok && near(dist(m.Cp, m.Dp), dist(m.Ap, m.Cp) + dist(m.Bp, m.Dp), 1e-9);
  }
  // Dragging B mirrors it.
  {
    const m = C.movePoint(s, "Bp", { x: 300, y: 230 });
    ok = ok && near(m.Dp.x, 300) && near(m.Ap.y, 230) && near(m.Cp.x, 110);
    ok = ok && near(m.Cp.y, 230 - C.secondRadius(m, m.Bp.y - m.Dp.y));
    ok = ok && near(dist(m.Cp, m.Dp), dist(m.Ap, m.Cp) + dist(m.Bp, m.Dp), 1e-9);
  }
  // Dragging C: x is fixed, D is recomputed.
  {
    const m = C.movePoint(s, "Cp", { x: 999, y: 120 });
    ok = ok && near(m.Cp.x, 110) && near(m.Cp.y, 120);
    ok = ok && near(dist(m.Cp, m.Dp), dist(m.Ap, m.Cp) + dist(m.Bp, m.Dp), 1e-9);
  }
  // Dragging D: x is fixed, C is recomputed.
  {
    const m = C.movePoint(s, "Dp", { x: -50, y: 90 });
    ok = ok && near(m.Dp.x, 270) && near(m.Dp.y, 90);
    ok = ok && near(dist(m.Cp, m.Dp), dist(m.Ap, m.Cp) + dist(m.Bp, m.Dp), 1e-9);
  }
  check("dragging keeps C, D above A, B and the circles tangent", ok);

  // The applet's adjustment, transcribed separately, gives the same D / C.
  let same = true;
  for (const r1 of R1S) for (const ab of ABS) {
    const pts = config(ab, r1, false, false);
    const st = C.start(pts);
    const m = C.movePoint(st, "Cp", { x: pts.Cp.x, y: pts.Cp.y - 5 });
    const Cp2 = { x: pts.Cp.x, y: pts.Cp.y - 5 }, Dp2 = { ...pts.Dp };
    appletAdjust(Dp2, pts.Bp, Cp2, pts.Ap, pts.Ap, pts.Bp);
    same = same && near(m.Dp.y, Dp2.y, 1e-12);
    const m2 = C.movePoint(st, "Dp", { x: pts.Dp.x, y: pts.Dp.y + 7 });
    const Dp3 = { x: pts.Dp.x, y: pts.Dp.y + 7 }, Cp3 = { ...pts.Cp };
    appletAdjust(Cp3, pts.Ap, Dp3, pts.Bp, pts.Ap, pts.Bp);
    same = same && near(m2.Cp.y, Cp3.y, 1e-12);
  }
  check("core dragging matches the applet's Adjust and SecondRadius", same);
}

/* ------------------------------------------------- 9. the SecondRadius guard */

{
  const s = C.start({});
  check("SecondRadius returns 1 for a near-zero signed radius",
    C.secondRadius(s, 0) === 1 && C.secondRadius(s, 0.09) === 1 && C.secondRadius(s, -0.05) === 1);
  const collapsed = C.start({ Ap: { x: 200, y: 210 }, Bp: { x: 200, y: 210 }, Cp: { x: 200, y: 150 }, Dp: { x: 200, y: 150 } });
  check("SecondRadius returns 1 when A and B coincide",
    C.secondRadius(collapsed, 60) === 1);
}

/* ------------------------------------------- 10. ordering swap and extras */

{
  const flipped = C.start(config(160, 64, true, false));
  const g = C.geometry(flipped);
  check("when Ap is right of Bp, A and B swap roles",
    near(g.A.x, flipped.Bp.x) && near(g.B.x, flipped.Ap.x) && near(g.C.x, flipped.Dp.x));
  const extras = C.extraDots(C.start({}));
  check("Show extra divisions match 4, 3 and 5 parts",
    extras.divisions.length === 3 + 2 + 4 && near(extras.triangle[1].x, 190) && near(extras.triangle[1].y, 210));
  check("position() carries the radii and centres for the record",
    (() => { const p = C.position(C.start({})); return near(p.R1, 64) && near(p.R2, 100) && near(p.big.radius, 100) && near(p.r, 1 / (1 / 8 + 1 / 10) ** 2, 1e-12); })());
}

done("variable-tangent-sangaku");
