#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-intersecting-circles/two-intersecting-circles-core.js.
 *
 *   node porting/check-two-intersecting-circles.mjs
 *
 * The page's claim is checked head-on: with P the centre of the circle
 * through A, C, D, Q the centre of the circle through B, C, D and O the
 * midpoint of PQ, the circle centred at O through C meets line AB again
 * exactly at T, the midpoint of AB — for every ordering of A, B, C on
 * their line, and in the special case T = C where the two meetings
 * coincide. It also checks OC = OD, that the feet Y and Z are the
 * midpoints of AC and BC, and that the foot X from O is the midpoint of
 * CT and of YZ (not, in general, of AB).
 *
 * Everything is then compared with a second, literal transcription of
 * the applet's Compute(): the circumcentre by the determinant formula
 * with the radius taken as the mean of the three centre-to-point
 * distances, O and its radius dist(O, C), T as the midpoint, and X, Y, Z
 * as nearest points on AB. The drag rule is transcribed the same way:
 * line/circle intersections by the quadratic, then Other(), which takes
 * the intersection that is at least 1 unit from C.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("two-intersecting-circles/two-intersecting-circles-core.js", "TwoIntersectingCirclesCore");

const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const add = (a, b) => P(a.x + b.x, a.y + b.y);
const mul = (a, t) => P(a.x * t, a.y * t);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a, b) => P((a.x + b.x) / 2, (a.y + b.y) / 2);
const near = (a, b, eps = 1e-7) => dist(a, b) <= eps;
const close = (a, b, eps = 1e-7) => Math.abs(a - b) < eps;

/* ------------------------- the applet's own method, transcribed again */

// GeoSDoub.FindCircumcenter: the determinant formula.
function findCircumcenter(a, b, c) {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (!d) return P(NaN, NaN);
  const a2 = a.x * a.x + a.y * a.y, b2 = b.x * b.x + b.y * b.y, c2 = c.x * c.x + c.y * c.y;
  return P((a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
           (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d);
}
// GetCircle: radius is the mean of the three centre-to-point distances.
function getCircle(a, b, c) {
  const o = findCircumcenter(a, b, c);
  return { c: o, r: (dist(o, a) + dist(o, b) + dist(o, c)) / 3 };
}
// GeoSDoub.NearestPoint on line AB.
function nearest(center, a, b) {
  const v = sub(b, a);
  const t = dot(sub(center, a), v) / dot(v, v);
  return add(a, mul(v, t));
}
// TwoIntersectingCirclesCanvas.Compute(), method for method.
function appletCompute(A, B, Cc, D) {
  const circleA = getCircle(A, Cc, D);
  const circleB = getCircle(B, Cc, D);
  const O = mid(circleA.c, circleB.c);
  const circle = { c: O, r: dist(O, Cc) };
  return {
    circleA, circleB, circle, O, P: circleA.c, Q: circleB.c,
    T: mid(A, B),
    X: nearest(circle.c, A, B),
    Y: nearest(circleA.c, A, B),
    Z: nearest(circleB.c, A, B),
  };
}
// GeoSDoub.Intersect(DoubLine, DoubCircle) by the quadratic, points in
// order of increasing parameter from `from` towards `to`.
function lineCircle(from, to, circle) {
  const d = sub(to, from);
  const f = sub(from, circle.c);
  const a = dot(d, d), b = 2 * dot(f, d), c = dot(f, f) - circle.r * circle.r;
  const disc = b * b - 4 * a * c;
  if (disc < 0 || !a) return null;
  const s = Math.sqrt(Math.max(0, disc));
  return [add(from, mul(d, (-b - s) / (2 * a))), add(from, mul(d, (-b + s) / (2 * a)))];
}
// Other(): applet bytecode — points[0] when it is at least 1 from C.
function other(points, Cc) {
  return dist(points[0], Cc) >= 1 ? points[0] : points[1];
}

/* ------------------------------------------------------------- helpers */

const onLine = (A, B, t) => add(A, mul(sub(B, A), t));
const stateOf = (A, B, Cc, D) => ({ A, B, C: Cc, D, options: { names: true, hint: false }, explored: false });
const perpDot = (p, q, A, B) => dot(sub(p, q), sub(B, A)); // 0 when pq ⟂ AB

function theoremError(g) {
  // The biggest violation of the page's claims in one geometry result.
  return Math.max(
    Math.abs(dist(g.O, g.T) - dist(g.O, g.C)),
    Math.abs(dist(g.O, g.C) - dist(g.O, g.D)),
    dist(g.T, mid(g.A, g.B)),
    dist(g.Y, mid(g.A, g.C)),
    dist(g.Z, mid(g.B, g.C)),
    dist(g.X, mid(g.C, g.T)),
    dist(g.X, mid(g.Y, g.Z)),
    Math.abs(perpDot(g.O, g.X, g.A, g.B)),
    Math.abs(perpDot(g.P, g.Y, g.A, g.B)),
    Math.abs(perpDot(g.Q, g.Z, g.A, g.B)),
  );
}

/* -------------------------------------------------------- 1. the start */

{
  const s = C.start({});
  check("start: A is at (W/5, 2H/3)", near(s.A, P(80, 200), 1e-9));
  check("start: B is at (3W/4, 2H/3)", near(s.B, P(300, 200), 1e-9));
  check("start: C is at (W/3, 2H/3)", near(s.C, P(400 / 3, 200), 1e-9));
  check("start: D is at (W/3, H/3)", near(s.D, P(400 / 3, 100), 1e-9));
  check("start: names shown, hint hidden, not explored",
    s.options.names === true && s.options.hint === false && s.explored === false);
  check("start: geometry is defined", C.geometry(s) !== null);
  check("start: reset keeps options", (() => {
    const s2 = C.setOption(s, "hint", true);
    const s3 = C.reset(s2);
    return s3.options.hint === true && near(s3.A, s.A, 0) && s3.explored === true;
  })());
  check("setOption: unknown name leaves state alone", C.setOption(s, "nope", true) === s);
  check("move: unknown name leaves state alone", C.move(s, "Z", P(1, 1)) === s);
}

/* ------------------------------------------- 2. exact configurations */

const exact = [
  ["start shape", P(80, 200), P(300, 200), P(400 / 3, 200), P(400 / 3, 100)],
  ["C between A and B, D above", P(40, 180), P(340, 220), onLine(P(40, 180), P(340, 220), 0.37), P(90, 80)],
  ["C past B", P(50, 150), P(200, 180), onLine(P(50, 150), P(200, 180), 1.6), P(120, 60)],
  ["C past A", P(200, 120), P(340, 220), onLine(P(200, 120), P(340, 220), -0.5), P(260, 60)],
  ["vertical AB", P(200, 40), P(200, 260), P(200, 150), P(90, 140)],
  ["diagonal, D below", P(60, 80), P(360, 240), onLine(P(60, 80), P(360, 240), 0.25), P(300, 260)],
  ["C near B", P(60, 240), P(350, 120), onLine(P(60, 240), P(350, 120), 0.8), P(180, 60)],
  ["D below, C near A", P(80, 90), P(330, 210), onLine(P(80, 90), P(330, 210), 0.12), P(240, 270)],
];

for (const [name, A, B, Cc, D] of exact) {
  const g = C.geometry(stateOf(A, B, Cc, D));
  check(`${name}: geometry defined`, g !== null);
  if (!g) continue;
  check(`${name}: T on circle O, OC = OD, feet are midpoints`,
    theoremError(g) < 1e-7, `error ${theoremError(g)}`);
  check(`${name}: P equidistant from A, C, D`,
    close(dist(g.P, A), dist(g.P, Cc)) && close(dist(g.P, A), dist(g.P, D)));
  check(`${name}: Q equidistant from B, C, D`,
    close(dist(g.Q, B), dist(g.Q, Cc)) && close(dist(g.Q, B), dist(g.Q, D)));
  // The line meets circle O exactly at C and T (these are non-tangent).
  const hits = lineCircle(A, B, g.circle).map((p) => [dist(p, Cc), dist(p, g.T)]);
  check(`${name}: line AB meets circle O only at C and T`,
    hits.some(([dc, dt]) => dc < 1e-7) && hits.some(([dc, dt]) => dt < 1e-7) && hits.length === 2);
}

/* The tangent case: the midpoint of AB is C itself, so the two meetings
 * of circle O with line AB coincide at C = T. */
{
  const A = P(100, 200), B = P(300, 200), Cc = P(200, 200), D = P(200, 80);
  const g = C.geometry(stateOf(A, B, Cc, D));
  check("tangent case: geometry defined", g !== null);
  check("tangent case: T = C and OT = OC", g && near(g.T, Cc) && close(dist(g.O, g.T), dist(g.O, Cc)));
  check("tangent case: X = C = T", g && near(g.X, Cc));
}

/* Ordering is covered: exact cases include C between A and B, C past B
 * and C past A — the theorem held in all of them above. */

/* --------------------------------------- 3. degenerate configurations */

{
  const A = P(80, 200), B = P(300, 200), Cc = P(150, 200);
  check("D on line AB: no circles", C.geometry(stateOf(A, B, Cc, P(220, 200))) === null);
  check("D on line AB near C: no circles", C.geometry(stateOf(A, B, Cc, P(151, 200))) === null);
  check("A = C: no circles", C.geometry(stateOf(Cc, B, Cc, P(150, 100))) === null);
  check("B = C: no circles", C.geometry(stateOf(A, Cc, Cc, P(150, 100))) === null);
  check("A = B: no geometry", C.geometry(stateOf(A, A, Cc, P(150, 100))) === null);
  check("describe says so when D is on the line",
    /No circle is drawn/.test(C.describe(stateOf(A, B, Cc, P(220, 200)))));
  check("describe names T when the picture is defined",
    /midpoint of AB/.test(C.describe(C.start({}))));
}

/* ----------------------------------- 4. the applet's method, compared */

{
  let worst = 0;
  for (const [, A, B, Cc, D] of exact) {
    const g = C.geometry(stateOf(A, B, Cc, D));
    const h = appletCompute(A, B, Cc, D);
    worst = Math.max(worst,
      dist(g.P, h.P), dist(g.Q, h.Q), dist(g.O, h.O), dist(g.T, h.T),
      dist(g.X, h.X), dist(g.Y, h.Y), dist(g.Z, h.Z),
      Math.abs(g.circleA.r - h.circleA.r), Math.abs(g.circleB.r - h.circleB.r),
      Math.abs(g.circle.r - h.circle.r));
  }
  check("core matches applet Compute() on exact cases", worst < 1e-8, `worst ${worst}`);
}

/* ------------------------------------- 5. generated cases, everywhere */

const rand = rng(20261210);
function randCase() {
  let A, B, Cc, D;
  do {
    A = P(30 + rand() * 340, 30 + rand() * 240);
    B = P(30 + rand() * 340, 30 + rand() * 240);
  } while (dist(A, B) < 80);
  const t = -0.5 + rand() * 2.0; // C anywhere on the line's sweep
  Cc = onLine(A, B, t);
  do {
    D = P(rand() * 400, rand() * 300);
  } while (Math.abs(cross(sub(D, A), sub(B, A))) / dist(A, B) < 30 || dist(D, Cc) < 30);
  return { A, B, C: Cc, D, t };
}

{
  let worstTheorem = 0, worstApplet = 0, defined = 0;
  let between = 0, pastB = 0, pastA = 0;
  for (let i = 0; i < 250; i++) {
    const { A, B, C: Cc, D, t } = randCase();
    if (t > 0.02 && t < 0.98) between++;
    else if (t >= 0.98) pastB++;
    else pastA++;
    const g = C.geometry(stateOf(A, B, Cc, D));
    if (!g) continue;
    defined++;
    worstTheorem = Math.max(worstTheorem, theoremError(g));
    const h = appletCompute(A, B, Cc, D);
    worstApplet = Math.max(worstApplet,
      dist(g.P, h.P), dist(g.Q, h.Q), dist(g.O, h.O), dist(g.T, h.T),
      dist(g.X, h.X), dist(g.Y, h.Y), dist(g.Z, h.Z),
      Math.abs(g.circleA.r - h.circleA.r), Math.abs(g.circleB.r - h.circleB.r),
      Math.abs(g.circle.r - h.circle.r));
  }
  check("250 generated cases: theorem holds to 1e-7", defined === 250 && worstTheorem < 1e-7,
    `defined ${defined}, worst ${worstTheorem}`);
  check("250 generated cases: core matches applet Compute()", worstApplet < 1e-7,
    `worst ${worstApplet}`);
  check("generated cases cover C between, past B and past A",
    between > 50 && pastB > 30 && pastA > 30, `${between}/${pastB}/${pastA}`);
}

/* ------------------------------------------------- 6. dragging A and B */

{
  let worst = 0, compared = 0;
  const r2 = rng(777);
  for (let i = 0; i < 250; i++) {
    const { A, B, C: Cc, D } = randCase();
    const s = stateOf(A, B, Cc, D);
    const g0 = C.geometry(s);
    if (!g0) continue;

    // Drag A to a fresh board point: B must land on the old circle B,
    // on line A'C, and the new circle B must be the old one.
    const targetA = P(30 + r2() * 340, 30 + r2() * 240);
    const sA = C.move(s, "A", targetA);
    const gA = C.geometry(sA);
    if (gA && dist(sA.B, Cc) > 2) {
      worst = Math.max(worst,
        Math.abs(dist(sA.B, g0.circleB.c) - g0.circleB.r),
        Math.abs(cross(sub(sA.B, sA.A), sub(Cc, sA.A))) / Math.max(1, dist(sA.B, sA.A)),
        dist(gA.circleB.c, g0.circleB.c), Math.abs(gA.circleB.r - g0.circleB.r));
      // Second transcription: quadratic intersections + Other().
      const pts = lineCircle(sA.A, Cc, g0.circleB);
      if (pts) {
        worst = Math.max(worst, dist(other(pts, Cc), sA.B));
        compared++;
      }
    }

    // Drag B symmetrically.
    const targetB = P(30 + r2() * 340, 30 + r2() * 240);
    const sB = C.move(s, "B", targetB);
    const gB = C.geometry(sB);
    if (gB && dist(sB.A, Cc) > 2) {
      worst = Math.max(worst,
        Math.abs(dist(sB.A, g0.circleA.c) - g0.circleA.r),
        dist(gB.circleA.c, g0.circleA.c), Math.abs(gB.circleA.r - g0.circleA.r));
      const pts = lineCircle(sB.B, Cc, g0.circleA);
      if (pts) {
        worst = Math.max(worst, dist(other(pts, Cc), sB.A));
        compared++;
      }
    }
  }
  check("dragging A slides B on its unchanged circle; dragging B slides A",
    worst < 1e-7, `worst ${worst}`);
  check("drag rule matches applet UpdatePoint/Other transcription", compared > 100,
    `${compared} comparisons`);
}

/* ------------------------------------------ 7. dragging C and D, edges */

{
  const s = C.start({});
  const sC = C.move(s, "C", P(200, 40)); // off the line: must project onto AB
  check("dragging C: C lands on line AB (the horizontal start line)",
    close(sC.C.y, 200) && sC.C.x >= C.PAD && sC.C.x <= 400 - C.PAD);
  check("dragging C: A, B, D unchanged",
    near(sC.A, s.A, 0) && near(sC.B, s.B, 0) && near(sC.D, s.D, 0));

  const { A, B, C: Cc, D } = randCase();
  const s2 = stateOf(A, B, Cc, D);
  const sC2 = C.move(s2, "C", P(50 + rng(3)() * 300, 50 + rng(4)() * 200));
  check("dragging C on a slant line: C stays on the line and in the board",
    Math.abs(cross(sub(sC2.C, A), sub(B, A))) / dist(A, B) < 1e-7 &&
    sC2.C.x >= C.PAD - 1e-9 && sC2.C.x <= 400 - C.PAD + 1e-9 &&
    sC2.C.y >= C.PAD - 1e-9 && sC2.C.y <= 300 - C.PAD + 1e-9);

  const sD = C.move(s, "D", P(9999, -50));
  check("dragging D: D is clamped into the board, others unchanged",
    near(sD.D, P(400 - C.PAD, C.PAD), 0) && near(sD.A, s.A, 0) && near(sD.C, s.C, 0));

  const sA = C.move(s, "A", P(9999, 9999));
  check("dragging A: A is clamped into the board", near(sA.A, P(400 - C.PAD, 300 - C.PAD), 0));

  // Dragging A exactly onto C: no line AC, so B is left where it was.
  const sAC = C.move(s, "A", s.C);
  check("dragging A onto C: B left alone, geometry undefined",
    near(sAC.B, s.B, 0) && C.geometry(sAC) === null && sAC.explored === true);

  // A drag that misses the old circle cannot happen for the sliding
  // endpoint (the line goes through C on the circle), but dragging A
  // when circle B is undefined leaves B alone.
  const sd = stateOf(P(80, 200), P(300, 200), P(150, 200), P(220, 200)); // D on line
  const sdA = C.move(sd, "A", P(120, 160));
  check("dragging A with no circle B: B left alone", near(sdA.B, P(300, 200), 0));
}

done("two-intersecting-circles");
