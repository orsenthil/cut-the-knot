#!/usr/bin/env node
"use strict";

/*
 * Logic test for two-rectangles/two-rectangles-core.js.
 *
 *   node porting/check-two-rectangles.mjs
 *
 * The grid is every combination of M0.x, N0.x, M1.x and N1.x from nine values
 * spanning the board (9^4 = 6561 positions per slider value), at slider
 * values 10, 50 and 90, with the bottom row fixed as the drags keep it. Over
 * that grid (19683 positions, including coincident dots): the common-area
 * formula with its two integer divisions, the ordered corners, the Setup()
 * short-side return crossed onto the other rectangle, and the cut points,
 * triangles, central quadrilateral, cut segments, hint perpendicular feet
 * and tick counts are compared with a second, literal transcription of the
 * applet's Compute/Setup/Draw/Mark/Perp written below. The claims made for
 * the picture are checked on the same grid: both rectangles have the common
 * area; the four corner triangles are congruent with legs the two short
 * sides; the middle quadrilaterals are parallelograms of equal area
 * (common area minus short0*short1) on a common slanted side
 * sqrt(short0^2 + short1^2), with a common distance between the slanted
 * sides; the cut points lie on the rectangle sides; the pieces partition
 * each rectangle; the inequalities short0 <= long1 and short1 <= long0 hold,
 * strictly unless both rectangles are the same square; and a shorter leg
 * carries 1 tick, a longer leg 2, the hypotenuse 3. Dimension pairs of
 * equal area are also enumerated exhaustively at the integer level to pin
 * down exactly when those inequalities are strict.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("two-rectangles/two-rectangles-core.js", "TwoRectanglesCore");
const pt = (x, y) => ({ x, y });
const near = (a, b, eps = 1e-6) => a === b || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= eps);
const ptEq = (p, q) => !!p && !!q && near(p.x, q.x, 1e-6) && near(p.y, q.y, 1e-6);
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const EPS = 1e-6;

/* ------------------------------------------------------- the opening and rules */

{
  const s = C.start({});
  equal("the opening picture is as on a 400x300 canvas",
    [s.M, s.N, s.na, s.colorful, s.hint, s.explored],
    [[pt(20, 270), pt(260, 270)], [pt(100, 270), pt(380, 270)], 50, false, false, false]);

  const g = C.compute(s);
  check("the opening common area is 20000 (NA 50)", g.commonArea === 20000);
  check("the opening rectangles are 80 by 250 and 120 by 166.66...",
    near(g.rects[0].width, 80) && near(g.rects[0].height, 250) &&
    near(g.rects[1].width, 120) && near(g.rects[1].height, 20000 / 120));
  check("the opening short sides are 80 and 120, crossed onto each other",
    near(g.rects[0].shortSide, 80) && near(g.rects[1].shortSide, 120) &&
    near(g.rects[0].otherDist, 120) && near(g.rects[1].otherDist, 80));
  check("the opening middle area is 10400 on a slanted side of sqrt(20800)",
    near(g.rects[0].centralArea, 10400) && near(g.rects[1].centralArea, 10400) &&
    near(g.slantedBase, Math.sqrt(20800), 1e-9));
  check("the status line states the equal areas and matching legs",
    /area 20000: 80 by 250 and 120 by 167/.test(C.describe(s)) &&
    /legs 80 and 120/.test(C.describe(s)));

  const moved = C.movePoint(s, "N0", pt(95, 12));
  check("dragging N0 is Fix(2): only x changes, clamped to the board",
    moved.N[0].x === 95 && moved.N[0].y === 270 && moved.explored === true &&
    ptEq(moved.M[0], s.M[0]) && ptEq(moved.M[1], s.M[1]) && ptEq(moved.N[1], s.N[1]));
  check("a drag past the edge stops at the margin",
    C.movePoint(s, "M1", pt(-50, 0)).M[1].x === C.MARGIN &&
    C.movePoint(s, "M1", pt(9999, 0)).M[1].x === C.WIDTH - C.MARGIN);
  check("an unknown handle or a NaN drag changes nothing",
    C.movePoint(s, "A", pt(1, 1)) === s && C.movePoint(s, "M0", pt(NaN, 3)) === s);

  check("the area slider runs 10 to 90 (declared 100 less the visible 10) and rounds",
    C.setNA(s, 5).na === 10 && C.setNA(s, 500).na === 90 &&
    C.setNA(s, 33.6).na === 34 && C.setNA(s, NaN) === s &&
    C.commonAreaFor(10) === 4000 && C.commonAreaFor(50) === 20000 &&
    C.commonAreaFor(90) === 36000 && C.commonAreaFor(11) === 4400);
  check("Colorful and hint toggle without moving dots, and reset keeps them",
    (() => {
      const on = C.setHint(C.setColorful(s, true), true);
      const rst = C.reset(C.setNA(on, 70));
      return on.colorful === true && on.hint === true && on.explored === true &&
        C.setColorful(on, false).colorful === false &&
        rst.na === 70 && rst.colorful === true && rst.hint === true && rst.explored === false &&
        ptEq(rst.M[0], s.M[0]);
    })());
  check("an illustration never ends in a win or loss", C.result(s) === null && C.result(moved) === null);

  const flat = C.compute({ M: [pt(100, 270), pt(260, 270)], N: [pt(100, 270), pt(380, 270)], na: 50, colorful: false, hint: false, explored: true });
  check("coincident dots flag a degenerate rectangle and omit its pieces",
    flat.degenerate === true && flat.rects[0].triangles.length === 0 &&
    flat.rects[0].central === null && flat.rects[0].cuts.length === 0 &&
    /shrunk to a line/.test(C.describe({ M: [pt(100, 270), pt(260, 270)], N: [pt(100, 270), pt(380, 270)], na: 50 })));
}

/* ------------------------------------- second transcription of the applet */

function appletNearest(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if ((a.x - p.x) ** 2 + (a.y - p.y) ** 2 < 0.1) return { x: p.x, y: p.y };
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

function appletCompute(M, N, na) {
  const area = Math.trunc(Math.trunc((400 * 300 * na) / 100) / 3);
  const rects = [];
  for (let i = 0; i < 2; i++) {
    let A, B;
    if (M[i].x < N[i].x) { A = { ...M[i] }; B = { ...N[i] }; } else { A = { ...N[i] }; B = { ...M[i] }; }
    const Cc = { x: B.x, y: B.y - area / (B.x - A.x) };
    const Dd = { x: A.x, y: Cc.y };
    rects.push({ A, B, C: Cc, D: Dd });
  }
  const setups = rects.map((r) => {
    const hisLonger = Math.abs(r.A.x - r.B.x) > Math.abs(r.C.y - r.B.y);
    return { hisLonger, ret: hisLonger ? Math.abs(r.C.y - r.B.y) : Math.abs(r.A.x - r.B.x) };
  });
  for (let i = 0; i < 2; i++) {
    const r = rects[i];
    const other = setups[1 - i].ret;
    r.otherDist = other;
    r.hisLonger = setups[i].hisLonger;
    if (r.hisLonger) {
      r.p = { x: r.B.x - other, y: r.A.y };
      r.q = { x: r.D.x + other, y: r.C.y };
      r.triangles = [[r.p, r.B, r.C], [r.q, r.D, r.A]];
      r.markLegs = [[[r.p, r.B], [r.B, r.C], [r.C, r.p]], [[r.q, r.D], [r.D, r.A], [r.A, r.q]]];
      r.cuts = [[r.C, r.p], [r.A, r.q]];
      r.perpSpecs = [[r.A, r.p, r.C], [r.C, r.q, r.A]];
    } else {
      r.p = { x: r.B.x, y: r.B.y - other };
      r.q = { x: r.D.x, y: r.D.y + other };
      r.triangles = [[r.p, r.B, r.A], [r.q, r.D, r.C]];
      r.markLegs = [[[r.p, r.B], [r.B, r.A], [r.A, r.p]], [[r.q, r.D], [r.D, r.C], [r.C, r.q]]];
      r.cuts = [[r.A, r.p], [r.C, r.q]];
      r.perpSpecs = [[r.A, r.q, r.C], [r.C, r.p, r.A]];
    }
    r.centralPoints = [r.p, r.C, r.q, r.A];
    r.perps = r.perpSpecs.map(([from, lf, lt]) => ({
      from, foot: appletNearest(from, lf, lt), lineFrom: lf, lineTo: lt,
    }));
    r.marks = r.markLegs.map(([l1, l2, hyp]) => {
      const t = dist(l1[0], l1[1]) < dist(l2[0], l2[1]) ? [1, 2] : [2, 1];
      return [
        { from: l1[0], to: l1[1], ticks: t[0] },
        { from: l2[0], to: l2[1], ticks: t[1] },
        { from: hyp[0], to: hyp[1], ticks: 3 },
      ];
    });
  }
  return { commonArea: area, rects };
}

/* -------------------------------------------------------- the exhaustive grid */

const XS = [20, 60, 100, 140, 190, 240, 290, 340, 380];
const ROW = 270;
let nStates = 0;
let badFormula = 0, badCorners = 0, badPQ = 0, badTriangles = 0, badCentral = 0;
let badCuts = 0, badPerps = 0, badMarks = 0;
let badRectArea = 0, badCongruent = 0, badPartition = 0, badPara = 0;
let badSlanted = 0, badDistance = 0, badOnSide = 0, badInequality = 0, badTicks = 0;

const mid = (p, q) => pt((p.x + q.x) / 2, (p.y + q.y) / 2);
function onSegment(p, a, b) {
  const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  const scale = Math.max(1, dist(a, b));
  if (Math.abs(cross) > 1e-6 * scale) return false;
  return p.x >= Math.min(a.x, b.x) - 1e-6 && p.x <= Math.max(a.x, b.x) + 1e-6 &&
    p.y >= Math.min(a.y, b.y) - 1e-6 && p.y <= Math.max(a.y, b.y) + 1e-6;
}
const sortedSides = (pts) => [dist(pts[0], pts[1]), dist(pts[1], pts[2]), dist(pts[2], pts[0])].sort((x, y) => x - y);

for (const na of [10, 50, 90]) {
  for (const m0x of XS) for (const n0x of XS) for (const m1x of XS) for (const n1x of XS) {
    const s = {
      M: [pt(m0x, ROW), pt(m1x, ROW)],
      N: [pt(n0x, ROW), pt(n1x, ROW)],
      na, colorful: true, hint: true, explored: true,
    };
    const g = C.compute(s);
    const h = appletCompute(s.M, s.N, na);
    nStates++;

    if (!near(g.commonArea, h.commonArea, 0)) badFormula++;

    for (let i = 0; i < 2; i++) {
      const r = g.rects[i], hr = h.rects[i];
      if (!ptEq(r.A, hr.A) || !ptEq(r.B, hr.B) || !ptEq(r.C, hr.C) || !ptEq(r.D, hr.D) ||
          !near(r.otherDist, hr.otherDist, 1e-9) || r.hisLonger !== hr.hisLonger) badCorners++;
      if (!ptEq(r.p, hr.p) || !ptEq(r.q, hr.q)) badPQ++;
      if (r.degenerate) continue;

      /* Transcription comparison for the finite pieces. */
      const trisEq = r.triangles.length === 2 && r.triangles.every((t, k) =>
        t.points.every((p, j) => ptEq(p, hr.triangles[k][j])));
      if (!trisEq) badTriangles++;
      const cenEq = r.central && r.central.points.every((p, j) => ptEq(p, hr.centralPoints[j]));
      if (!cenEq) badCentral++;
      /* The core stores the same two segments as the slanted sides, in the
         central polygon's order; compare as unordered segment pairs. */
      const segEq = (u, v) => (ptEq(u[0], v[0]) && ptEq(u[1], v[1])) || (ptEq(u[0], v[1]) && ptEq(u[1], v[0]));
      const cutsSetEq = (r.cuts.length === 2 &&
        ((segEq(r.cuts[0], hr.cuts[0]) && segEq(r.cuts[1], hr.cuts[1])) ||
         (segEq(r.cuts[0], hr.cuts[1]) && segEq(r.cuts[1], hr.cuts[0]))));
      if (!cutsSetEq) badCuts++;
      const perpsEq = r.perps.length === 2 && r.perps.every((pp, k) =>
        ptEq(pp.from, hr.perps[k].from) && ptEq(pp.foot, hr.perps[k].foot) &&
        ptEq(pp.lineFrom, hr.perps[k].lineFrom) && ptEq(pp.lineTo, hr.perps[k].lineTo));
      if (!perpsEq) badPerps++;
      const marksEq = r.triangles.every((t, k) => t.marks.every((mk, j) =>
        mk.ticks === hr.marks[k][j].ticks && ptEq(mk.from, hr.marks[k][j].from) && ptEq(mk.to, hr.marks[k][j].to)));
      if (!marksEq) badMarks++;

      /* The claims. */
      const rectArea = C.areaOf([r.A, r.B, r.C, r.D]);
      if (!near(rectArea, g.commonArea, 1e-5)) badRectArea++;

      const s0 = g.shortSides[0], s1 = g.shortSides[1];
      const partSum = r.triangles.reduce((t, x) => t + x.area, 0) + r.centralArea;
      if (!near(partSum, rectArea, 1e-5)) badPartition++;

      const cp = r.central.points;
      const para = ptEq(mid(cp[0], cp[2]), mid(cp[1], cp[3]));
      if (!para) badPara++;

      const expectCentral = g.commonArea - s0 * s1;
      if (!near(r.centralArea, expectCentral, 1e-5) ||
          !near(r.slantedLength, Math.sqrt(s0 * s0 + s1 * s1), 1e-6)) badSlanted++;
    }

    if (!g.degenerate) {
      const s0 = g.shortSides[0], s1 = g.shortSides[1];
      const expectCentral = g.commonArea - s0 * s1;
      const expectDist = expectCentral / Math.sqrt(s0 * s0 + s1 * s1);
      const distsOk = g.rects.every((r) =>
        near(r.centralDistance, expectDist, 1e-6) &&
        r.perps.every((pp) => near(pp.distance, expectDist, 1e-6)));
      if (!distsOk) badDistance++;

      const allTris = [...g.rects[0].triangles, ...g.rects[1].triangles];
      const expectSides = [Math.min(s0, s1), Math.max(s0, s1), Math.sqrt(s0 * s0 + s1 * s1)];
      const congruent = allTris.length === 4 && allTris.every((t) => {
        const sides = sortedSides(t.points);
        return sides.every((v, j) => near(v, expectSides[j], 1e-6)) && near(t.area, (s0 * s1) / 2, 1e-5);
      });
      if (!congruent) badCongruent++;

      const sidesOk = g.rects.every((r) => r.hisLonger
        ? onSegment(r.p, r.A, r.B) && onSegment(r.q, r.D, r.C)
        : onSegment(r.p, r.B, r.C) && onSegment(r.q, r.D, r.A));
      if (!sidesOk) badOnSide++;

      const a = s0, b = g.rects[0].longSide, c = s1, d = g.rects[1].longSide;
      const bothSquares = g.squarePair;
      const ineqOk = a <= d + EPS && c <= b + EPS &&
        (bothSquares || (a < d - EPS && c < b - EPS)) &&
        g.rects.every((r) => r.otherDist <= r.longSide + EPS);
      if (!ineqOk) badInequality++;

      const ticksOk = [...g.rects[0].triangles, ...g.rects[1].triangles].every((t) => {
        const [m1, m2, m3] = t.marks;
        if (m3.ticks !== 3) return false;
        if (Math.abs(s0 - s1) <= EPS) return m2.ticks === 1 || m1.ticks === 1;
        const shortTicks = m1.length < m2.length ? m1.ticks : m2.ticks;
        const longTicks = m1.length < m2.length ? m2.ticks : m1.ticks;
        return shortTicks === 1 && longTicks === 2;
      });
      if (!ticksOk) badTicks++;
    }
  }
}

check(`the common-area formula matches everywhere (${nStates} positions)`, badFormula === 0, `${badFormula} bad`);
check("the ordered corners, Setup() return and cross-stored short side match everywhere", badCorners === 0, `${badCorners} bad`);
check("the cut points p and q match everywhere", badPQ === 0, `${badPQ} bad`);
check("the corner triangles match the second transcription everywhere", badTriangles === 0, `${badTriangles} bad`);
check("the central quadrilateral points match everywhere", badCentral === 0, `${badCentral} bad`);
check("the two cut segments match everywhere", badCuts === 0, `${badCuts} bad`);
check("the hint perpendicular feet match everywhere", badPerps === 0, `${badPerps} bad`);
check("the hint tick counts match everywhere", badMarks === 0, `${badMarks} bad`);
check("every rectangle has the common area everywhere", badRectArea === 0, `${badRectArea} bad`);
check("all four corner triangles are congruent with legs the two short sides", badCongruent === 0, `${badCongruent} bad`);
check("triangles plus middle piece partition each rectangle everywhere", badPartition === 0, `${badPartition} bad`);
check("each middle piece is a parallelogram (diagonals bisect) everywhere", badPara === 0, `${badPara} bad`);
check("the middle area is common minus the product of short sides, on slanted side sqrt(s0^2+s1^2)", badSlanted === 0, `${badSlanted} bad`);
check("both middle pieces share the distance between their slanted sides, and the hint drops show it", badDistance === 0, `${badDistance} bad`);
check("the cut points lie on the rectangle sides everywhere", badOnSide === 0, `${badOnSide} bad`);
check("short0 <= long1 and short1 <= long0, strict unless both are the same square", badInequality === 0, `${badInequality} bad`);
check("shorter legs carry 1 tick, longer legs 2, hypotenuses 3 everywhere", badTicks === 0, `${badTicks} bad`);

/* --------------------------- dimension pairs: when the inequalities bite */

{
  let bad = 0, nPairs = 0;
  const factorPairs = (area) => {
    const out = [];
    for (let a = 1; a * a <= area; a++) if (area % a === 0) out.push([a, area / a]);
    return out;
  };
  for (const area of [360, 3600]) {
    const pairs = factorPairs(area);
    for (const [a, b] of pairs) for (const [c, d] of pairs) {
      nPairs++;
      const bothSquares = a === b && c === d;
      const equality = a === d || c === b;
      if (!(a <= d && c <= b)) bad++;
      if (equality !== bothSquares) bad++;
      if (!bothSquares && !(a < d && c < b)) bad++;
      if (a < b && c < d && !(a < d && c < b)) bad++;
    }
  }
  check(`equal-area dimension pairs obey the inequalities, strict unless both are one square (${nPairs} ordered pairs)`, bad === 0, `${bad} bad`);
}

/* --------------------------------------------------- squares, as the limit */

{
  const sq = Math.sqrt(20000);
  const pair = C.compute({
    M: [pt(20, 270), pt(200, 270)], N: [pt(20 + sq, 270), pt(200 + sq, 270)],
    na: 50, colorful: true, hint: true, explored: true,
  });
  check("two identical squares: the middle piece collapses to the diagonal with area 0",
    pair.squarePair === true && near(pair.rects[0].centralArea, 0, 1e-6) &&
    near(pair.rects[1].centralArea, 0, 1e-6) &&
    pair.rects.every((r) => r.triangles.every((t) => near(t.area, 10000, 1e-6))));

  const one = C.compute({
    M: [pt(20, 270), pt(200, 270)], N: [pt(20 + sq, 270), pt(280, 270)],
    na: 50, colorful: true, hint: true, explored: true,
  });
  const s0 = one.shortSides[0], s1 = one.shortSides[1];
  check("one square and one long rectangle: the inequalities stay strict and pieces match",
    one.squarePair === false &&
    near(s0, sq, 1e-9) && near(s1, 80, 1e-9) &&
    s0 < one.rects[1].longSide && s1 < one.rects[0].longSide &&
    near(one.rects[0].centralArea, 20000 - sq * 80, 1e-6) &&
    near(one.rects[0].centralArea, one.rects[1].centralArea, 1e-6));
}

done("two-rectangles");
