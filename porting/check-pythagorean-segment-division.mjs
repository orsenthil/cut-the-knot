#!/usr/bin/env node
"use strict";

/*
 * Logic test for pythagorean-segment-division/pythagorean-segment-division-core.js.
 *
 *   node porting/check-pythagorean-segment-division.mjs
 *
 * Four things are checked:
 *  1. the opening picture from init(), every legal move (the two level drags,
 *     the N spinner over 2..20, the two Show boxes, the added Reset) and every
 *     refused move;
 *  2. a second, independent transcription of Canvas.Compute() and
 *     GeoSDoub.Intersect/IntersectCirclesX/Y from the bytecode, plus a closed
 *     form obtained by subtracting the two circle equations, compared point by
 *     point with the core for every allowed N on a lattice and thousands of
 *     seeded random positions;
 *  3. every claim on the cut-the-knot page: AC = N·AB, AE = AB, the right
 *     angles at E and P, similar triangles AEC and APE, AP/AE = AE/AC, AP =
 *     AB/N, the common projection of E and D, the N=2 bisection, and the N
 *     equal steps from A to C marked by the applet's dots;
 *  4. edges: A and B coincident or reversed, tiny and huge segments, and the
 *     two ends of the option range.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore(
  "pythagorean-segment-division/pythagorean-segment-division-core.js",
  "PythagoreanSegmentDivisionCore",
);

const near = (u, v, tol = 1e-7) => Number.isFinite(u) && Number.isFinite(v) && Math.abs(u - v) <= tol;
const same = (p, q, tol = 1e-7) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const vsub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const vdot = (p, q) => p.x * q.x + p.y * q.y;
const len = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const stateAt = (A, B, n) => ({
  A: { ...A }, B: { ...B }, n, names: true, hint: true, moves: 0, explored: false,
});

/* ------------------- 1. a second transcription of the applet's own method */

/** GeoSDoub.Intersect(circle,circle), X branch, written straight from javap. */
function bytecodeIntersect(c0, c1) {
  const x0 = c0.c.x, y0 = c0.c.y, x1 = c1.c.x, y1 = c1.c.y;
  const r0 = c0.r, r1 = c1.r;
  if (Math.abs(x0 - x1) <= 1) {
    if (Math.abs(y0 - y1) <= 1) return [{ x: x0, y: y0 }, { x: x0, y: y0 }];
    const m = -(x0 - x1) / (y0 - y1);
    const b = ((y0 * y0 - y1 * y1) + (x0 * x0 - x1 * x1) - r0 * r0 + r1 * r1) / 2 / (y0 - y1);
    const t = b - y0;
    const k = 1 + m * m;
    const lin = m * t - x0;
    const quad = t * t + x0 * x0 - r0 * r0;
    const disc = lin * lin - k * quad;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const xa = (-lin + root) / k, xb = (-lin - root) / k;
    return [{ x: xa, y: m * xa + b }, { x: xb, y: m * xb + b }];
  }
  const m = -(y0 - y1) / (x0 - x1);
  const b = ((x0 * x0 - x1 * x1) + (y0 * y0 - y1 * y1) - r0 * r0 + r1 * r1) / 2 / (x0 - x1);
  const t = b - x0;
  const k = 1 + m * m;
  const lin = m * t - y0;
  const quad = t * t + y0 * y0 - r0 * r0;
  const disc = lin * lin - k * quad;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const ya = (-lin + root) / k, yb = (-lin - root) / k;
  return [{ x: m * ya + b, y: ya }, { x: m * yb + b, y: yb }];
}

/**
 * Canvas.Compute(), a second time. The intersections are also obtained in a
 * third, wholly different way by subtracting the circle equations; for these
 * two circles (centres on one horizontal line) x = A.x + AB/N is immediate.
 */
function appletCompute(A, B, n) {
  const step = len(A, B);
  const Pc = { x: A.x + n * step, y: A.y };
  const dots = [];
  for (let k = 0; k < n - 1; k++) dots.push({ x: A.x + (k + 2) * step, y: A.y });
  const circleAB = { c: { ...A }, r: step };
  const mid = { x: (A.x + Pc.x) / 2, y: (A.y + Pc.y) / 2 };
  const circleAC = { c: mid, r: len(mid, A) };
  const hits = bytecodeIntersect(circleAB, circleAC);
  const closed = {
    x: A.x + step / n,
    up: A.y - Math.sqrt(Math.max(0, step * step - (step / n) ** 2)),
    down: A.y + Math.sqrt(Math.max(0, step * step - (step / n) ** 2)),
  };
  const [h0, h1] = hits || [];
  const E = h0 && h1 ? (h0.y < h1.y ? h0 : h1) : null;
  const D = h0 && h1 ? (h0.y < h1.y ? h1 : h0) : null;
  return { step, C: Pc, dots, circleAB, circleAC, hits, closed,
    E, D, P: E ? { x: E.x, y: A.y } : null };
}

/* Positions sampled for both the transcription comparison and the claims. */
const positions = [];
for (const ax of [20, 100, 200, 300]) {
  for (const bx of [20, 100, 200, 300]) {
    for (const y of [25, 125, 225]) positions.push(stateAt({ x: ax, y }, { x: bx, y }, 3));
  }
}
const random = rng(7194);
for (let i = 0; i < 2200; i++) {
  const y = 20 + 210 * random();
  positions.push(stateAt(
    { x: 10 + 380 * random(), y },
    { x: 10 + 380 * random(), y },
    2 + Math.floor(random() * 19),
  ));
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the opening A and B are the applet's (w-4s)/2, h/2-10 construction",
    [s.A, s.B], [{ x: 100, y: 115 }, { x: 150, y: 115 }]);
  check("the opening N is the spinner's 3, with both Show boxes ticked",
    s.n === 3 && s.names === true && s.hint === true);
  check("a fresh illustration has neither won nor lost", C.result(s) === null);
  const types = C.legalMoves().map((m) => m.type + (m.name || ""));
  equal("only the two drags, N, the two boxes and the added Reset can be used",
    types, ["pointA", "pointB", "n", "names", "hint", "reset"]);

  const a = C.move(s, { type: "point", name: "A", point: { x: 60, y: 90 } });
  check("dragging A moves A and levels B at the new y",
    same(a.A, { x: 60, y: 90 }) && same(a.B, { x: 150, y: 90 }));
  const b = C.move(s, { type: "point", name: "B", point: { x: 210, y: 70 } });
  check("dragging B moves B and levels A at the new y",
    same(b.B, { x: 210, y: 70 }) && same(b.A, { x: 100, y: 70 }));
  check("a level drag keeps A.y = B.y and leaves the other x alone",
    [a, b].every((m) => m.A.y === m.B.y) && a.B.x === s.B.x && b.A.x === s.A.x);
  check("the N spinner accepts every value in the applet's range",
    Array.from({ length: 19 }, (_, i) => C.move(s, { type: "n", value: i + 2 }).n)
      .every((n, i) => n === i + 2));
  check("N outside the applet's range is clamped, not accepted raw",
    C.move(s, { type: "n", value: -5 }).n === 2 && C.move(s, { type: "n", value: 500 }).n === 20);
  check("both Show boxes toggle independently",
    C.move(s, { type: "names", value: false }).names === false &&
    C.move(s, { type: "hint", value: false }).hint === false &&
    C.move(s, { type: "names", value: false }).hint === true);
  check("a bad move is refused without touching the position",
    C.move(s, { type: "point", name: "C", point: { x: 1, y: 2 } }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 2 } }) === null &&
    C.move(s, { type: "n", value: NaN }) === null &&
    C.move(s, { type: "names", value: "yes" }) === null &&
    C.move(s, { type: "nonsense" }) === null && C.move(null, { type: "reset" }) === null);
  check("any move, including Reset, marks the illustration explored",
    C.result(a) === "done" && C.result(C.move(s, { type: "n", value: 5 })) === "done" &&
    C.result(C.move(a, { type: "reset" })) === "done" && a.moves === 1);
  check("the added Reset restores A, B and the options but keeps N",
    (() => {
      const r = C.move(C.move({ ...s, n: 7 }, { type: "point", name: "A", point: { x: 10, y: 30 } }),
        { type: "reset" });
      return same(r.A, C.START.A) && same(r.B, C.START.B) && r.n === 7 && r.names && r.hint;
    })());
  check("the original position is never mutated by a move",
    s.A.x === 100 && s.B.x === 150 && s.n === 3 && !s.explored && s.moves === 0);
  check("a dragged handle is kept on the board",
    (() => {
      const q = C.move(s, { type: "point", name: "B", point: { x: -99, y: 999 } });
      return q.B.x === C.EDGE && q.B.y === C.HEIGHT - C.EDGE;
    })());
}

/* ------------------- 2. the second transcription, over the whole range */

{
  let badCore = 0, badClosed = 0, worst = 0, badDots = 0, badCircles = 0;
  let compared = 0, shortCircuits = 0, badShort = 0;
  for (const pos of positions) {
    for (let n = C.MIN_N; n <= C.MAX_N; n++) {
      const s = stateAt(pos.A, pos.B, n);
      const g = C.compute(s);
      const ref = appletCompute(pos.A, pos.B, n);
      if (!g || !ref.hits || !g.finiteGeometry || !g.E || !g.D || !g.P) { badCore++; continue; }
      compared++;
      const tol = Math.max(1e-7, 1e-10 * Math.max(g.AB, 1));
      const wantHits = [ref.E, ref.D];
      for (let i = 0; i < 2; i++) {
        const got = i === 0 ? g.E : g.D;
        if (!same(got, wantHits[i], tol)) badCore++;
        worst = Math.max(worst, Math.abs(got.x - wantHits[i].x), Math.abs(got.y - wantHits[i].y));
      }
      if (!same(g.P, ref.P, tol) || !same(g.C, ref.C, tol) || !same(g.O, ref.circleAC.c, tol) ||
          !near(g.radius, ref.step, tol) || !near(g.circleAC.r, ref.circleAC.r, tol)) badCore++;
      if (g.dots.length !== n - 1 || ref.dots.length !== n - 1 ||
          g.dots.some((p, i) => !same(p, ref.dots[i], tol))) badDots++;
      if (!same(g.circleAB.c, ref.circleAB.c, tol) || !near(g.circleAB.r, ref.circleAB.r, tol)) badCircles++;
      // GeoSDoub.Intersect returns the first centre twice when the two circle
      // centres are within one pixel in both coordinates (here n·AB/2 <= 1).
      if (n * g.AB / 2 <= 1) {
        shortCircuits++;
        if (!same(g.E, g.A, tol) || !same(g.D, g.A, tol) || !same(g.P, g.A, tol)) badShort++;
      } else if (!near(g.E.x, ref.closed.x, tol) || !near(g.E.y, ref.closed.up, tol) ||
          !near(g.D.y, ref.closed.down, tol) || !near(g.P.x, ref.closed.x, tol)) badClosed++;
    }
  }
  check(`the core matches a literal second transcription of Compute() on every position (${compared} cases)`,
    badCore === 0, `${badCore} differences, worst coordinate error ${worst.toExponential(2)}`);
  check("the circle equations give the same intersections by a third, closed form",
    badClosed === 0, `${badClosed} differences`);
  check(`the applet's one-pixel short circuit makes E = D = P = A (${shortCircuits} cases)`,
    badShort === 0, `${badShort} failures`);
  check("the dots are A+(k+2)AB, exactly as the applet stores DotsToShow", badDots === 0,
    `${badDots} differences`);
  check("the circle A(B) and the diameter circle match the applet's objects", badCircles === 0,
    `${badCircles} differences`);
}

/* -------------------------------------------- 3. every claim on the page */

{
  let badAC = 0, badAE = 0, badRightE = 0, badRightP = 0, badSimilar = 0;
  let badFormula = 0, badProjection = 0, badSteps = 0, badTwo = 0, noFacts = 0;
  let checkedClaims = 0, shortCircuits = 0, badShort = 0, reversed = 0, reversedOk = 0;
  for (const pos of positions) {
    for (let n = C.MIN_N; n <= C.MAX_N; n++) {
      const s = stateAt(pos.A, pos.B, n);
      const g = C.compute(s);
      const f = C.facts(s);
      if (!g || !f || !g.finiteGeometry) { noFacts++; continue; }
      checkedClaims++;
      const tol = Math.max(1e-7, 1e-9 * g.AB);
      const rel = 1e-9;
      const scale = Math.max(1, g.AB);
      // The page's claims need two conditions the prose does not state:
      // the circles must really intersect (centres more than one pixel apart)
      // and B must lie to the right of A for A->B->...->C to be an ordered chain.
      const drawn = n * g.AB / 2 > 1;
      const rightWay = pos.B.x > pos.A.x;
      if (!drawn) {
        shortCircuits++;
        if (!same(g.E, g.A, 1e-9) || !same(g.P, g.A, 1e-9)) badShort++;
        continue;
      }

      // "C a point on line AB satisfying AC = N AB."
      if (!near(g.AC, n * g.AB, tol * scale) || g.C.y !== g.A.y) badAC++;
      // "One A(B) with centre A and radius AB": E lies on it.
      if (!near(g.AE, g.AB, tol * scale) || !near(g.circleAC.r, g.AC / 2, tol * scale) ||
          !same(g.O, C.midpoint(g.A, g.C), tol)) badAE++;
      // "triangles AEC and APE are right" (Thales and the projection).
      if (Math.abs(f.rightAEC) > rel * g.AC * g.AC) badRightE++;
      if (Math.abs(f.rightAPE) > rel * g.AB * g.AB) badRightP++;
      // "They are therefore similar": all three corresponding ratios agree.
      if (!near(f.ratioAP_AE, 1 / n, rel) || !near(f.ratioAE_AC, 1 / n, rel) ||
          !near(f.ratioEP_EC, 1 / n, rel)) badSimilar++;
      // "(1) AP / AE = AE / AC" and "(2) AP = AE² / AC = AE / N = AB / N".
      if (!near(f.ratioAP_AE, f.ratioAE_AC, rel) ||
          !near(g.AP, g.AE * g.AE / g.AC, tol * scale) ||
          !near(g.AP, g.AB / n, tol * scale) ||
          !near(g.AP, g.AE / n, tol * scale)) badFormula++;
      // "P is their common projection on line AB": E, D and P share x.
      if (!f.commonProjection) badProjection++;
      if (rightWay) {
        // The dots mark the N equal steps from A to C, the last one at C.
        if (f.pieces.length !== n || f.pieces.some((p) => !near(p, g.AB, tol * scale)) ||
            !f.lastDotIsC) badSteps++;
        // "a clear generalization of dividing a segment into two (N = 2)".
        if (n === 2 && (!near(f.midpointForTwo, 0, tol * scale) ||
            !near(g.AP, g.AB / 2, tol * scale))) badTwo++;
      } else {
        reversed++;
        // Dragging A past B leaves C to the right of A, so B is no longer a
        // step on AC; the AP = AB/N construction itself still works.
        if (near(g.AP, g.AB / n, tol * scale) && near(g.AC, n * g.AB, tol * scale) &&
            f.pieces.some((p) => !near(p, g.AB, tol * scale))) reversedOk++;
      }
    }
  }
  check("the core produced finite geometry in all cases", noFacts === 0, `${noFacts} failures`);
  check(`AC = N AB and C lies on line AB (${checkedClaims} cases)`, badAC === 0, `${badAC} failures`);
  check("AE = AB, the circle on AC has radius AC/2, and O is the midpoint", badAE === 0, `${badAE} failures`);
  check("angle AEC is right (Thales)", badRightE === 0, `${badRightE} failures`);
  check("angle APE is right at the projection", badRightP === 0, `${badRightP} failures`);
  check("triangles AEC and APE are similar (all three side ratios are 1/N)", badSimilar === 0,
    `${badSimilar} failures`);
  check("the page's proportion AP/AE = AE/AC and formula AP = AB/N", badFormula === 0,
    `${badFormula} failures`);
  check("E, D and P share one projection on AB", badProjection === 0, `${badProjection} failures`);
  check("the applet's dots mark N equal steps A->B->...->C, with the last dot on C",
    badSteps === 0, `${badSteps} failures`);
  check("N = 2 really is the ordinary bisection of AB", badTwo === 0, `${badTwo} failures`);
  check(`for ${shortCircuits} one-pixel cases the page's formula fails: E=D=P=A, AP=0`,
    badShort === 0, `${badShort} failures`);
  check(`for ${reversed} reversed drags the chain A->B->...->C breaks but AP = AB/N still holds`,
    reversed > 0 && reversedOk === reversed, `${reversed - reversedOk} failures`);
}

/* -------------------------------------------------------------- 4. edges */

{
  const zero = stateAt({ x: 100, y: 120 }, { x: 100, y: 120 }, 7); // AB = 0
  const gz = C.compute(zero);
  check("coincident A and B do not throw and give AP = AB/N = 0",
    !!gz && gz.finiteGeometry && near(gz.AP, 0, 1e-9) && same(gz.E, gz.A, 1e-9));
  const tiny = stateAt({ x: 100, y: 120 }, { x: 100.001, y: 120 }, 20);
  const gt = C.compute(tiny);
  check("a tiny segment hits the applet's one-pixel short circuit: P = A, AP = 0",
    !!gt && gt.finiteGeometry && near(gt.AP, 0, 1e-9) && same(gt.E, gt.A, 1e-9));
  const huge = stateAt({ x: -2000, y: 5000 }, { x: 6000, y: 5000 }, 11);
  const gh = C.compute(huge);
  check("a huge segment keeps finite circles and the exact ratio",
    !!gh && gh.finiteGeometry && near(gh.AP, gh.AB / 11, 1e-6));
  check("A to the right of B uses the same positive AB length",
    (() => {
      const g = C.compute(stateAt({ x: 300, y: 100 }, { x: 120, y: 100 }, 4));
      return !!g && g.finiteGeometry && near(g.AB, 180, 1e-9) &&
        near(g.AP, 45, 1e-9) && near(g.C.x, 300 + 720, 1e-9);
    })());
  check("changing N leaves A and B alone but moves C, E and P as AB/N",
    (() => {
      const a = C.compute(stateAt({ x: 80, y: 90 }, { x: 180, y: 90 }, 2));
      const b = C.compute(stateAt({ x: 80, y: 90 }, { x: 180, y: 90 }, 20));
      return same(a.A, b.A, 0) && same(a.B, b.B, 0) && a.C.x === 280 && b.C.x === 2080 &&
        near(a.AP, 50, 1e-9) && near(b.AP, 5, 1e-9);
    })());
  check("the second transcription agrees at every edge",
    [zero, tiny, huge, stateAt({ x: 300, y: 100 }, { x: 120, y: 100 }, 4)].every((s) => {
      const g = C.compute(s), ref = appletCompute(s.A, s.B, s.n);
      if (!g || !ref.hits || !g.E || !ref.E) return false;
      const tol = Math.max(1e-7, 1e-9 * Math.max(g.AB, 1));
      return same(g.E, ref.E, tol) && same(g.D, ref.D, tol) && same(g.P, ref.P, tol);
    }));
  check("a reset after changing N keeps the illustration 'done'",
    C.result(C.move(C.move(C.start(), { type: "n", value: 9 }), { type: "reset" })) === "done");
}

done("pythagorean-segment-division");
