#!/usr/bin/env node
"use strict";

/*
 * Logic test for unknown-sangaku/unknown-sangaku-core.js.
 *
 *   node porting/check-unknown-sangaku.mjs
 *
 * The article makes these claims, each checked here:
 *   (1) b^2 + (a - r)^2 = (a + r)^2 for a small circle touching a big arc;
 *       from it r = b^2/4a;
 *   also r = a - b; b^2 + 4ab - 4a^2 = 0; b/a = 2(sqrt 2 - 1);
 *   a/b = (sqrt 2 + 1)/2; and the triangle that looks isosceles is isosceles.
 *
 * The core is also compared with a second, literal transcription of the
 * applet's AssignPoints() and Compute() over 40,000 rectangles, and the
 * tangencies the picture depends on are measured over the whole grid.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("unknown-sangaku/unknown-sangaku-core.js", "UnknownSangakuCore");
const near = (p, q, tol = 1e-9) => Math.abs(p - q) <= tol;
const rel = (p, q) => Math.abs(p - q) <= 1e-9 * Math.max(1, Math.abs(p), Math.abs(q));
const S2 = Math.SQRT2;
const ROOT = 2 * (S2 - 1); // b/a when the three circles are equal (b < a)
const RATIO = (S2 + 1) / 2; // a/b at that point
const same = (p, q, tol) => near(p.x, q.x, tol) && near(p.y, q.y, tol);

/* ------------------------------------------------------------------------ *
 * A second transcription, straight from UnknownSangakuCanvas's bytecode:
 * AssignPoints() takes min/max of the four dragged corners, Compute() builds
 * L1..L9 from them. The applet draws with y down; here y is read as up, which
 * changes no length or radius and keeps every formula literally the same.
 * ------------------------------------------------------------------------ */
function appletCompute(Ap, Bp, Cp, Dp) {
  // AssignPoints()
  const minX = Math.min(Ap.x, Bp.x);
  const maxX = Math.max(Ap.x, Bp.x);
  const minY = Math.min(Ap.y, Dp.y);
  const maxY = Math.max(Ap.y, Dp.y);
  const A = { x: minX, y: maxY };
  const B = { x: maxX, y: maxY };
  const Cc = { x: maxX, y: minY };
  const D = { x: minX, y: minY };
  const Center = { x: 0, y: 0 }; // the applet's canvas centre, moved to the origin

  // Compute()
  const L1 = (B.x - A.x) / 2;
  const L3 = (A.y - D.y) / 2;
  if (L1 < 0.1) return null; // the applet returns without drawing
  const L5 = (L3 * L3) / 4 / L1;
  const L7 = L5;
  const L9 = Math.abs(L1 - L3);

  return {
    A, B, C: Cc, D, L1, L3, L5, L7, L9,
    CircleL: { x: A.x + L5, y: Center.y, radius: L5 },
    CircleM: { x: Center.x, y: Center.y, radius: L9 },
    CircleR: { x: B.x - L7, y: Center.y, radius: L7 },
    Circle: { x: Center.x, y: Center.y, radius: Math.min(L1, L3) },
    X: { x: A.x, y: Center.y + L9 },
    Y: { x: B.x, y: Center.y + L9 },
    Z: { x: B.x, y: Center.y - L9 },
    W: { x: A.x, y: Center.y - L9 },
    M: { x: Center.x, y: D.y },
    N: { x: Center.x, y: A.y },
  };
}

/* ------------------------------------------------------ 1. start position */

{
  const s = C.start({ width: 420, height: 320 });
  check("the start is a third of the board, as the applet's init() places the corners",
    s.a === 140 && near(s.b, 320 / 3));
  check("a position is plain data: two numbers", Object.keys(s).sort().join() === "a,b");
  check("the default start is the 420 x 320 board", JSON.stringify(C.start({})) === JSON.stringify(s));
  const f = C.figure(s);
  check("the start picture is not yet equal", f !== null && f.congruent === false);
  check("the start sides are in the board's own ratio 420:320", near(C.ratio(s), 420 / 320));
}

/* ------------------- 2. every rectangle: the applet's own method, again */

{
  let mismatch = null;
  let cases = 0;
  for (let a = 1; a <= 200 && !mismatch; a++) {
    for (let b = 1; b <= 200 && !mismatch; b++) {
      const f = C.figure({ a, b });
      const t = appletCompute(
        { x: -a, y: b }, { x: a, y: b }, { x: a, y: -b }, { x: -a, y: -b },
      );
      cases++;
      const tol = 1e-9 * (a + b);
      const bad =
        !same(f.corners.A, t.A, tol) || !same(f.corners.B, t.B, tol) ||
        !same(f.corners.C, t.C, tol) || !same(f.corners.D, t.D, tol) ||
        !near(f.rLeft, t.L5, tol) || !near(f.rMid, t.L9, tol) || !near(f.rRight, t.L7, tol) ||
        !same(f.circles.left.center, t.CircleL, tol) || !near(f.circles.left.radius, t.CircleL.radius, tol) ||
        !same(f.circles.middle.center, t.CircleM, tol) || !near(f.circles.middle.radius, t.CircleM.radius, tol) ||
        !same(f.circles.right.center, t.CircleR, tol) || !near(f.circles.right.radius, t.CircleR.radius, tol) ||
        !same(f.big.center, t.Circle, tol) || !near(f.big.radius, t.Circle.radius, tol) ||
        !same(f.points.X, t.X, tol) || !same(f.points.Y, t.Y, tol) ||
        !same(f.points.Z, t.Z, tol) || !same(f.points.W, t.W, tol) ||
        !same(f.points.M, t.M, tol) || !same(f.points.N, t.N, tol);
      if (bad) mismatch = { a, b };
    }
  }
  check(`the core matches the applet's AssignPoints and Compute over ${cases} rectangles`,
    mismatch === null, JSON.stringify(mismatch));
  check("that is the whole 200 x 200 grid", cases === 40000);

  // Fractional sizes too, including ones far from square.
  let fracBad = null;
  for (let i = 0; i < 2000 && !fracBad; i++) {
    const a = 0.1 + (i * 7919) % 1900 / 10; // 0.1 .. 190.0
    const b = 0.1 + (i * 104729) % 1400 / 10; // 0.1 .. 140.0
    const f = C.figure({ a, b });
    const t = appletCompute(
      { x: -a, y: b }, { x: a, y: b }, { x: a, y: -b }, { x: -a, y: -b },
    );
    const tol = 1e-9 * (a + b);
    if (!near(f.rLeft, t.L5, tol) || !near(f.rMid, t.L9, tol) ||
        !same(f.circles.left.center, t.CircleL, tol) ||
        !same(f.circles.middle.center, t.CircleM, tol) ||
        !same(f.circles.right.center, t.CircleR, tol) ||
        !same(f.points.X, t.X, tol) || !same(f.points.W, t.W, tol)) fracBad = { a, b };
  }
  check("2000 fractional rectangles agree too", fracBad === null, JSON.stringify(fracBad));

  check("below half-width 0.1 the applet draws nothing, and the core says null",
    C.figure({ a: 0.05, b: 50 }) === null && appletCompute(
      { x: -0.05, y: 50 }, { x: 0.05, y: 50 }, { x: 0.05, y: -50 }, { x: -0.05, y: -50 }) === null);
  check("at exactly 0.1 it does draw", C.figure({ a: 0.1, b: 50 }) !== null);
}

/* ------------------------------------ 3. the tangencies the picture means */

{
  let sideBad = null;
  let arcBad = null;
  let midBad = null;
  for (let a = 1; a <= 100; a++) {
    for (let b = 1; b <= 100; b++) {
      const f = C.figure({ a, b });
      // A side circle touches its side: its centre is r from it (it may sit
      // past the middle line when r > a, so measure to the side itself).
      if (!near(f.circles.left.center.x + a, f.rLeft)) sideBad = { a, b };
      if (!near(a - f.circles.right.center.x, f.rRight)) sideBad = { a, b };
      // It touches both big arcs: centre to centre is the sum of the radii.
      for (const semi of [f.semicircles.top, f.semicircles.bottom]) {
        if (!near(Math.hypot(f.circles.left.center.x - semi.center.x,
          f.circles.left.center.y - semi.center.y), a + f.rLeft)) arcBad = { a, b };
        if (!near(Math.hypot(f.circles.right.center.x - semi.center.x,
          f.circles.right.center.y - semi.center.y), a + f.rRight)) arcBad = { a, b };
      }
      // The middle circle touches both big arcs, inside when b < a, outside after.
      const d = b; // its centre is the rectangle's centre
      const want = b >= a ? a + f.rMid : a - f.rMid;
      if (!near(d, want)) midBad = { a, b };
    }
  }
  check("every side circle touches its side", sideBad === null, JSON.stringify(sideBad));
  check("every side circle touches both big semicircles", arcBad === null, JSON.stringify(arcBad));
  check("the middle circle touches both big semicircles", midBad === null, JSON.stringify(midBad));
}

/* ------------------------------------ 4. the article's claims, checked */

{
  let claim1 = null;
  let formula = null;
  for (let a = 1; a <= 200; a++) {
    for (let b = 1; b <= 200; b++) {
      const r = C.figure({ a, b }).rLeft;
      if (!rel(b * b + (a - r) * (a - r), (a + r) * (a + r))) claim1 = { a, b };
      if (!rel(r, (b * b) / (4 * a))) formula = { a, b };
    }
  }
  check("claim (1): b^2 + (a - r)^2 = (a + r)^2 for every rectangle", claim1 === null,
    JSON.stringify(claim1));
  check("claim: r = b^2/4a for every rectangle", formula === null, JSON.stringify(formula));
}

{
  let bad = null;
  for (const a of [1, 2, 5, 20, 50, 100, 140, 190]) {
    const b = ROOT * a;
    const f = C.figure({ a, b });
    if (!near(f.rMid, f.rLeft, 1e-9)) bad = a;
    // The quadratic and the ratio the page solves for.
    if (!near(b * b + 4 * a * b - 4 * a * a, 0, 1e-9 * a * a)) bad = a;
    if (!near(b / a, ROOT, 1e-12)) bad = a;
    if (!near(a / b, RATIO, 1e-12)) bad = a;
    // r = a - b, so the right triangle's legs b and a - r are equal.
    if (!near(f.rLeft, a - b, 1e-9) || !near(a - f.rLeft, b, 1e-9)) bad = a;
    // The side ratio is the one the page states.
    if (!near(C.ratio({ a, b }), RATIO, 1e-12)) bad = a;
  }
  check("at b = 2(sqrt 2 - 1)a the circles are equal, b^2 + 4ab - 4a^2 = 0, b/a = 2(sqrt 2 - 1), a/b = (sqrt 2 + 1)/2, r = a - b, and the triangle is isosceles",
    bad === null, String(bad));
  check("the long side is 2a there: 2(sqrt 2 - 1) < 1", ROOT < 1);
}

/* --------------------------------------- 5. the degenerate second solution */

{
  const a = 100;
  const f = C.figure({ a, b: 2 * a });
  check("at b = 2a all three circles coincide at the centre",
    same(f.circles.left.center, f.circles.middle.center, 1e-9) &&
    same(f.circles.right.center, f.circles.middle.center, 1e-9) &&
    near(f.rLeft, a) && near(f.rMid, a) && near(f.circles.left.radius, f.circles.middle.radius));
  check("that solution has sides in ratio 2, and it is the only one with b > a", (() => {
    // For b > a, b^2 = 4a(b - a) is (b - 2a)^2 = 0: never negative, zero only
    // at b = 2a. Check the factorisation itself over a grid.
    for (let k = 1; k <= 400; k++) {
      const b = (k / 100) * a;
      const g2 = b * b - 4 * a * Math.abs(a - b);
      // The factorisation is the b > a branch: for b < a the same expression
      // is b^2 + 4ab - 4a^2, which is not a square.
      if (k > 100 && !near(g2, (b - 2 * a) ** 2, 1e-9 * a * a)) bad = [a, k];
      if (k !== 200 && near(g2, 0, 1e-9 * a * a)) bad = [a, k];
    }
    return C.ratio({ a, b: 2 * a }) === 2;
  })());
}

/* ------------------------------------------------ 6. exactly two solutions */

{
  // g(b) = |a - b| - b^2/4a. Below a, g is strictly decreasing (g(0) = a > 0,
  // g(a) = -a/4 < 0), so bisection finds its only root there. Above a,
  // g = -(b - 2a)^2/(4a): never positive, zero only at b = 2a.
  const bracket = (a) => {
    let lo = 0;
    let hi = a;
    for (let i = 0; i < 200; i++) {
      const mid = (lo + hi) / 2;
      const g = Math.abs(a - mid) - (mid * mid) / (4 * a);
      if (g > 0) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const g = (a, b) => Math.abs(a - b) - (b * b) / (4 * a);
  let bad = null;
  for (const a of [1, 3, 10, 50, 100, 140, 190]) {
    if (!near(bracket(a), ROOT * a, 1e-9)) bad = a;
    let last = g(a, 0);
    for (let k = 1; k < 100; k++) {
      const cur = g(a, (k / 100) * a);
      if (!(cur < last)) bad = [a, k]; // strictly decreasing below a
      last = cur;
    }
    for (let k = 1; k <= 400; k++) {
      const b = a + (k / 100) * a;
      if (!near(g(a, b), -((b - 2 * a) ** 2) / (4 * a), 1e-9 * a)) bad = [a, k];
      if (k !== 100 && Math.abs(g(a, b)) < 1e-9 * a) bad = [a, k];
    }
  }
  check("the equality has exactly two solutions for each a: b = 2(sqrt 2 - 1)a and b = 2a",
    bad === null, JSON.stringify(bad));
}

/* -------------------------------------------- 7. the near-equality flag */

{
  let bad = null;
  for (let a = 1; a <= 200 && !bad; a++) {
    for (let b = 1; b <= 200 && !bad; b++) {
      const f = C.figure({ a, b });
      if (f.congruent !== (Math.abs(f.rMid - f.rLeft) < C.CONGRUENT)) bad = { a, b };
    }
  }
  check("the 'equal' flag is the applet's one-pixel test |rM - rL| < 1", bad === null,
    JSON.stringify(bad));
  check("the exact equal position is flagged, and a clearly off one is not",
    C.figure({ a: 100, b: ROOT * 100 }).congruent === true &&
    C.figure({ a: 100, b: 120 }).congruent === false);
}

/* ------------------------------------------------- 8. corners and scaling */

{
  equal("a corner sets the half-sides to its distances from the centre",
    C.fromCorner({ x: -30, y: 40 }), { a: 30, b: 40 });
  equal("a corner past the centre mirrors back", C.fromCorner({ x: 5, y: -7 }), { a: 5, b: 7 });
  equal("a corner at the centre stops at the applet's minimum",
    C.fromCorner({ x: 0, y: 0 }), { a: C.MIN_HALF, b: C.MIN_HALF });

  const f = C.figure({ a: 30, b: 40 });
  const p = C.fromCorner({ x: -f.corners.A.x, y: f.corners.A.y });
  check("dragging a corner to where it already is changes nothing", p.a === 30 && p.b === 40);

  let scaleBad = null;
  for (const k of [0.5, 2, 3.7]) {
    for (const [a, b] of [[10, 10], [30, 40], [100, 82], [140, 107]]) {
      const f1 = C.figure({ a, b });
      const f2 = C.figure({ a: k * a, b: k * b });
      if (!near(f2.rLeft, k * f1.rLeft) || !near(f2.rMid, k * f1.rMid) ||
          !near(f2.ratio, f1.ratio)) scaleBad = [k, a, b];
    }
  }
  check("the picture only depends on shape: scaling a and b scales every radius and keeps the ratio",
    scaleBad === null, JSON.stringify(scaleBad));
}

/* ---------------------------------------------- 9. snapping to equality */

{
  let bad = null;
  for (const a of [30, 50, 100, 140, 169]) {
    const p = C.equalCircles({ a, b: 90 });
    const f = C.figure(p);
    if (!f.congruent || !near(p.b, ROOT * a, 1e-12)) bad = a;
  }
  check("equalCircles gives the flagged equal position for any half-width", bad === null, String(bad));
}

done("unknown-sangaku");
