#!/usr/bin/env node
"use strict";

/*
 * Logic test for tri-prelim/tri-prelim-core.js.
 *
 *   node porting/check-tri-prelim.mjs
 *
 * What is checked, and how far:
 *
 *   1. The applet's starting triangle and its two midpoints, from the
 *      bytecode: centre (w/2, 2h/3), radius min(w/2, 2h/3)/2, points 120°
 *      apart, and CreateMidPoint(t) = t*first + (1-t)*second (so 0.7 on AC).
 *   2. The page's claim: "the two points of intersection ... lie on a line
 *      parallel to the base" (XY ∥ AB), over a grid of every u and v in
 *      steps of 0.1 on 8 exact and 120 random triangles.
 *   3. The construction a second time, straight from the bytecode
 *      (GeoSDoub.GetParallelTo = p + 100(q-r), then Intersect), and a third,
 *      closed form X = C + k(B-C), Y = C + k(A-C) with k = (1-u)(1-v),
 *      compared with the core over that whole grid.
 *   4. Edge cases: a flat triangle, a corner on another, u and v at 0 and 1,
 *      sliding clamped to the side, corners clamped to the board, and the
 *      position surviving a JSON round trip.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("tri-prelim/tri-prelim-core.js", "TriPrelimCore");

const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const add = (a, b) => P(a.x + b.x, a.y + b.y);
const mul = (a, t) => P(a.x * t, a.y * t);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b, tol = 1e-9) => dist(a, b) <= tol;

/* ------------------------------------------ the applet's own construction */

// GeoSDoub.GetParallelTo(p, q, r) = p + 100*(q - r), exactly as the bytecode.
function getParallelTo(p, q, r) {
  return P(p.x + 100 * (q.x - r.x), p.y + 100 * (q.y - r.y));
}

// GeoSDoub.Intersect(a, b, c, d): solve a + t(b-a) = c + s(d-c) by Cramer's
// rule.  Written separately from the core, which uses a different formula.
function intersect(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c), w = sub(c, a);
  const den = cross(r, s);
  if (den === 0) return null;
  return P(a.x + (w.x * s.y - w.y * s.x) / den * r.x,
           a.y + (w.x * s.y - w.y * s.x) / den * r.y);
}

// TriPrelimCanvas.DrawLines, method for method: the applet's X and Y.
function appletFigure(A, B, Cc, u, v) {
  // DoubLine.CreateMidPoint(t) = t*m_1 + (1-t)*m_2, with t = 0.7 and 0.8;
  // u = 1 - t is the fraction from the base corner to C.
  const Pp = add(mul(A, 1 - u), mul(Cc, u));
  const Q = add(mul(B, 1 - v), mul(Cc, v));
  const X = intersect(Pp, getParallelTo(Pp, Q, A), B, Cc);
  const Y = intersect(Q, getParallelTo(Q, Pp, B), A, Cc);
  return { P: Pp, Q, X, Y };
}

// A third, independent telling: the homothety at C with ratio k.
function closedForm(A, B, Cc, u, v) {
  const k = (1 - u) * (1 - v);
  return { X: add(Cc, mul(sub(B, Cc), k)), Y: add(Cc, mul(sub(A, Cc), k)), k };
}

/* ------------------------------------------------------------ test cases */

const exact = [
  ["applet start", C.start().A, C.start().B, C.start().C],
  ["right", P(30, 40), P(330, 40), P(30, 260)],
  ["isosceles", P(200, 60), P(60, 240), P(340, 240)],
  ["obtuse", P(30, 240), P(430, 240), P(380, 40)],
  ["scalene", P(40, 60), P(420, 120), P(180, 270)],
  ["tiny", P(100, 100), P(110, 100), P(105, 106)],
  ["translated", P(120, 20), P(440, 20), P(300, 280)],
  ["nearly flat", P(30, 150), P(430, 150.5), P(200, 160)],
];

const rand = rng(20261212);
const triangles = exact.map(([name, a, b, c]) => ({ name, a, b, c }));
for (let i = 0; i < 120; i++) {
  triangles.push({
    name: `random ${i}`,
    a: P(20 + rand() * 420, 20 + rand() * 260),
    b: P(20 + rand() * 420, 20 + rand() * 260),
    c: P(20 + rand() * 420, 20 + rand() * 260),
  });
}

const steps = [];
for (let i = 0; i <= 10; i++) steps.push(i / 10);

/* ------------------------------------------------ 1. the applet's start */

{
  const s = C.start();
  const tol = 1e-9;
  check("start: equilateral", Math.abs(dist(s.A, s.B) - dist(s.B, s.C)) < tol
    && Math.abs(dist(s.B, s.C) - dist(s.C, s.A)) < tol);
  check("start: base horizontal, apex on top", Math.abs(s.A.y - s.B.y) < tol && s.C.y < s.A.y);
  // The applet's init() for WIDTH=460 HEIGHT=300: centre (230, 200), r = 100.
  const wantA = P(230 + 100 * Math.sin(2 * Math.PI / 3), 200 + 50);
  const wantB = P(230 - 100 * Math.sin(2 * Math.PI / 3), 200 + 50);
  const wantC = P(230, 100);
  check("start: matches the bytecode's init()", near(s.A, wantA, tol) && near(s.B, wantB, tol) && near(s.C, wantC, tol));

  // CreateMidPoint(0.7) on AC is 0.7A + 0.3C; CreateMidPoint(0.8) on BC is
  // 0.8B + 0.2C.  The core stores u = 0.3 and v = 0.2.
  const pq = C.points(s);
  check("start: P is the applet's 0.7 midpoint of AC", near(pq.P, add(mul(s.A, 0.7), mul(s.C, 0.3)), 1e-12));
  check("start: Q is the applet's 0.8 midpoint of BC", near(pq.Q, add(mul(s.B, 0.8), mul(s.C, 0.2)), 1e-12));
}

/* ------------------------- 2-3. the claim and the construction, over a grid */

{
  let worstParallel = 0, worstX = 0, worstY = 0, worstRatio = 0, worstOn = 0;
  let counted = 0;
  for (const t of triangles) {
    for (const u of steps) {
      for (const v of steps) {
        const state = { A: t.a, B: t.b, C: t.c, u, v, explored: false };
        const g = C.compute(state);
        if (!g) continue; // flat or corner-on-corner: checked separately
        counted++;
        const app = appletFigure(t.a, t.b, t.c, u, v);
        const cf = closedForm(t.a, t.b, t.c, u, v);
        worstX = Math.max(worstX, dist(g.X, app.X), dist(g.X, cf.X));
        worstY = Math.max(worstY, dist(g.Y, app.Y), dist(g.Y, cf.Y));

        // When k = 0 the green segment is a single point and its direction is
        // rounding noise; the claim is only about a segment of positive length.
        const ab = sub(t.b, t.a), xy = sub(g.Y, g.X);
        const denom = Math.hypot(ab.x, ab.y) * Math.hypot(xy.x, xy.y);
        if (cf.k > 1e-12 && denom) {
          worstParallel = Math.max(worstParallel, Math.abs(cross(ab, xy)) / denom);
        }
        worstRatio = Math.max(worstRatio, Math.abs(dist(g.X, g.Y) - cf.k * dist(t.a, t.b)));

        // X on BC, Y on AC (distance to the line, or the point is the endpoint).
        const dBC = Math.abs(cross(sub(t.c, t.b), sub(g.X, t.b))) / dist(t.b, t.c);
        const dAC = Math.abs(cross(sub(t.c, t.a), sub(g.Y, t.a))) / dist(t.a, t.c);
        worstOn = Math.max(worstOn, dBC, dAC);
      }
    }
  }
  check("grid: enough triangles were not degenerate", counted > 10000, String(counted));
  check("grid: X and Y agree with the applet's construction", worstX < 1e-7 && worstY < 1e-7,
    `worst ${Math.max(worstX, worstY)}`);
  check("page claim: XY is parallel to AB", worstParallel < 1e-9, `worst ${worstParallel}`);
  check("grid: |XY| = (1-u)(1-v)|AB|", worstRatio < 1e-7, `worst ${worstRatio}`);
  check("grid: X lies on BC and Y on AC", worstOn < 1e-7, `worst ${worstOn}`);
}

/* -------------------------------------------------- a pinned exact example */

{
  const g = C.compute({ A: P(0, 0), B: P(10, 0), C: P(0, 10), u: 0.3, v: 0.2 });
  check("exact: X = (5.6, 4.4)", near(g.X, P(5.6, 4.4), 1e-12), JSON.stringify(g.X));
  check("exact: Y = (0, 4.4)", near(g.Y, P(0, 4.4), 1e-12), JSON.stringify(g.Y));
  check("exact: k = 0.56", Math.abs(g.k - 0.56) < 1e-15);
}

/* ---------------------------------------------------------- edge cases */

{
  // A flat triangle: the parallels are parallel to the sides, so no X or Y.
  const flat = C.compute({ A: P(100, 100), B: P(200, 200), C: P(300, 300), u: 0.3, v: 0.2 });
  check("flat triangle has no figure", flat === null);

  // A corner on another: the side is a point, so the figure is not drawn.
  const pinned = C.compute({ A: P(100, 100), B: P(200, 100), C: P(100, 100), u: 0.5, v: 0.5 });
  check("A = C has no figure (no NaN)", pinned === null || (Number.isFinite(pinned.X.x) && Number.isFinite(pinned.Y.y)));

  // u = 1: P is C, so k = 0 and the green segment collapses to C.
  const collapse = C.compute({ A: P(0, 0), B: P(10, 0), C: P(0, 10), u: 1, v: 0.4 });
  check("u = 1: X = Y = C", near(collapse.X, P(0, 10), 1e-12) && near(collapse.Y, P(0, 10), 1e-12));

  // u = 0: P is A, but the claim still holds.
  const edge = C.compute({ A: P(0, 0), B: P(10, 0), C: P(0, 10), u: 0, v: 0.5 });
  check("u = 0: XY stays parallel to AB", Math.abs(cross(sub(P(10, 0), P(0, 0)), sub(edge.Y, edge.X))) < 1e-9);
}

/* ------------------------------------------------- moving and clamping */

{
  const s = C.start();
  const moved = C.move(s, "A", P(60, 250));
  const pq = C.points(moved);
  check("moving a corner keeps P's fraction along AC", near(pq.P, C.lerp(moved.A, moved.C, 0.3), 1e-12));
  check("moving a corner keeps Q's fraction along BC", near(pq.Q, C.lerp(moved.B, moved.C, 0.2), 1e-12));

  const slid = C.move(s, "P", P(1000, -1000));
  check("sliding P stops at an end of the side", slid.u >= 0 && slid.u <= 1, String(slid.u));

  const outside = C.move(s, "B", P(-500, 900));
  check("a corner is kept on the board", outside.B.x >= C.VIEW.x && outside.B.x <= C.VIEW.x + C.VIEW.width
    && outside.B.y >= C.VIEW.y && outside.B.y <= C.VIEW.y + C.VIEW.height, JSON.stringify(outside.B));

  const round = JSON.parse(JSON.stringify(s));
  equal("the position survives a JSON round trip", C.compute(round), C.compute(s));

  check("nothing is won or lost", C.result(s) === null);
  check("moving an unknown point changes nothing", C.move(s, "Z", P(0, 0)) === s);
}

done("tri-prelim");
