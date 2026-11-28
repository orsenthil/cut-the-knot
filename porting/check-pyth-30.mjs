#!/usr/bin/env node
"use strict";

/*
 * Logic test for pyth-30/pyth-30-core.js.
 *
 *   node porting/check-pyth-30.mjs
 *
 * Four things are checked:
 *  1. the applet's opening triangle, its three constrained drags, Reset and
 *     the fact that an illustration finishes ("done") once explored;
 *  2. a second, independent transcription of RightTrianglePyth30.TheProof
 *     (including GeoSDoub.FindOrientation / Rotate / Dist) compared point by
 *     point with the core over a lattice sweep and 4,000 random triangles;
 *  3. every claim on the cut-the-knot page and its Proof #30 explanation,
 *     checked on each of those triangles: four congruent right isosceles
 *     triangles of hypotenuse b and area b²/4, mutually perpendicular
 *     hypotenuses with outward apices, an apex square of side c, hypotenuses
 *     cutting its sides at midpoints, an equal pair of green triangles, and
 *     a² + 4(b²/4) = c²;
 *  4. edges: zero legs, a tie, tiny and huge triangles, and both orientations.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pyth-30/pyth-30-core.js", "Pyth30Core");
const POINTS = ["A", "B", "C", "P9", "P10", "P11", "P12", "P13", "P14",
  "P15", "P16", "P17", "P18", "P19", "P20", "P21", "P22", "P23"];

const near = (u, v, tol) => Math.abs(u - v) <= tol;
const close = (p, q, tol) => !!p && !!q && near(p.x, q.x, tol) && near(p.y, q.y, tol);
const vsub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const vdot = (p, q) => p.x * q.x + p.y * q.y;
const vcross = (p, q) => p.x * q.y - p.y * q.x;
const vlen = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const area = (pts) => {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    s += p.x * q.y - p.y * q.x;
  }
  return Math.abs(s / 2);
};
/** Where a whole line meets a square side: t along the line, w along the side. */
function lineCrossing(segment, square, index) {
  const [p, q] = segment;
  const [u, v] = [square[index], square[(index + 1) % square.length]];
  const r = vsub(q, p), s = vsub(v, u);
  const den = vcross(r, s);
  if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
  return { t: vcross(vsub(u, p), s) / den, w: vcross(vsub(u, p), r) / den };
}
const stateAt = (A, B, Cpt, extra) => ({
  A: { ...A }, B: { ...B }, C: { ...Cpt },
  moves: 0, explored: false, ...(extra || {}),
});
/** A right triangle with the right angle at B: A keeps B.y, C keeps B.x. */
const rightTriangle = (B, ax, cy) => stateAt(
  { x: B.x + ax, y: B.y }, B, { x: B.x, y: cy });

/* ------------------- 1. a second transcription of TheProof, from bytecode */

/** GeoSDoub.FindOrientation written out as the applet's cross-product sum. */
function sense(a, b, c) {
  const value = c.x * (a.y - b.y) + c.y * (b.x - a.x) + (a.x * b.y - b.x * a.y);
  return value > 0 ? 1 : -1;
}
/** GeoSDoub.Rotate: centre first, rotated point second. */
function turned(centre, point, angle, direction) {
  const cosine = Math.cos(angle);
  const sine = direction * Math.sin(angle);
  const dx = point.x - centre.x;
  const dy = point.y - centre.y;
  return {
    x: centre.x + cosine * dx - sine * dy,
    y: centre.y + sine * dx + cosine * dy,
  };
}
/** A half turn about centre (Rotate with angle PI and flag 1). */
function opposite(centre, point) {
  return { x: 2 * centre.x - point.x, y: 2 * centre.y - point.y };
}
/** The applet's point-plus-difference construction: target + (q - origin). */
function translateLike(target, q, origin) {
  return { x: target.x + q.x - origin.x, y: target.y + q.y - origin.y };
}

/** RightTrianglePyth30.TheProof, transcribed a second time. */
function appletProof(s) {
  const A = { ...s.A }, B = { ...s.B }, C = { ...s.C };
  const flag = sense(C, B, A);                       // FindOrientation(C,B,A)
  const CB = Math.sqrt((C.x - B.x) ** 2 + (C.y - B.y) ** 2);
  const vertical = C.y > B.y ? -1 : 1;
  const p9 = { x: C.x, y: C.y + vertical * CB / Math.sqrt(2.0) };
  const p10 = turned(C, p9, 0.7853981633974483, -flag);
  const p11 = translateLike(p10, A, C);
  const p12 = turned(p11, p10, 1.5707963267948966, -flag);
  const p13 = turned(p12, p11, 1.5707963267948966, -flag);
  const p14 = turned(p11, A, 1.5707963267948966, flag);
  const p15 = opposite(p10, B);
  const p16 = opposite(p10, C);
  const p17 = translateLike(p12, p15, p10);
  const p18 = translateLike(p12, p16, p10);
  const p19 = opposite(p11, A);
  const p20 = opposite(p11, p14);
  const p21 = translateLike(p13, p19, p11);
  const p22 = translateLike(p13, p20, p11);
  const p23 = { x: (p12.x + p13.x) / 2.0, y: (p12.y + p13.y) / 2.0 };
  return { A, B, C, P9: p9, P10: p10, P11: p11, P12: p12, P13: p13,
    P14: p14, P15: p15, P16: p16, P17: p17, P18: p18, P19: p19,
    P20: p20, P21: p21, P22: p22, P23: p23 };
}

/** Every position sampled for the comparison and the page's claims. */
const samples = [];
for (const bx of [30, 100, 265, 400, 450]) {
  for (const by of [30, 100, 250, 330, 370]) {
    for (const ax of [20, 50, 120, 250, 430]) {
      for (const cy of [20, 90, 160, 300, 380]) {
        samples.push(rightTriangle({ x: bx, y: by }, ax, cy));
      }
    }
  }
}
const random = rng(30);
for (let i = 0; i < 4000; i++) {
  samples.push(rightTriangle(
    { x: random() * 480, y: random() * 400 },
    (random() - 0.5) * 700,
    random() * 400,
  ));
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("the opening triangle is the applet's (W±a)/2, (H±b)/2 construction",
    [s.A, s.B, s.C], [{ x: 215, y: 250 }, { x: 265, y: 250 }, { x: 265, y: 100 }]);
  check("a fresh illustration has neither won nor lost", C.result(s) === null);
  const legal = C.legalMoves(s).map((m) => m.type + (m.name || m.option || ""));
  equal("only the three vertices and the added Reset can be used",
    legal, ["pointA", "pointB", "pointC", "reset"]);

  const mA = C.move(s, { type: "point", name: "A", point: { x: 180, y: 210 } });
  check("dragging A moves A and shifts B vertically, leaving B.x and C alone",
    mA.A.x === 180 && mA.A.y === 210 && mA.B.x === s.B.x && mA.B.y === 210 &&
    mA.C.x === s.C.x && mA.C.y === s.C.y);
  const mB = C.move(s, { type: "point", name: "B", point: { x: 300, y: 200 } });
  check("dragging B translates the whole right triangle",
    mB.A.x === s.A.x + 35 && mB.A.y === s.A.y - 50 &&
    mB.B.x === 300 && mB.B.y === 200 &&
    mB.C.x === s.C.x + 35 && mB.C.y === s.C.y - 50);
  const mC = C.move(s, { type: "point", name: "C", point: { x: 300, y: 60 } });
  check("dragging C moves C and shifts B horizontally, leaving A and B.y alone",
    mC.C.x === 300 && mC.C.y === 60 && mC.B.x === 300 && mC.B.y === s.B.y &&
    mC.A.x === s.A.x && mC.A.y === s.A.y);
  check("the right angle survives all three drags",
    [mA, mB, mC].every((m) => m.A.y === m.B.y && m.C.x === m.B.x));
  check("bad moves are refused without changing anything",
    C.move(s, { type: "point", name: "Z", point: { x: 1, y: 2 } }) === null &&
    C.move(s, { type: "point", name: "A", point: { x: NaN, y: 2 } }) === null &&
    C.move(s, { type: "unknown" }) === null && C.move(null, { type: "reset" }) === null);
  check("any move, even Reset, marks the illustration explored",
    C.result(mA) === "done" && C.result(mB) === "done" &&
    C.result(C.move(mA, { type: "reset" })) === "done" && mA.moves === 1);
  check("an explicit position is snapped back to a right angle at B",
    (() => {
      const t = C.start({ A: { x: 10, y: 999 }, B: { x: 20, y: 30 }, C: { x: 999, y: 40 } });
      return t.A.y === 30 && t.C.x === 20 && t.A.x === 10 && t.C.y === 40;
    })());
}

/* ------------------- 2. the second transcription, over the whole sample */

{
  let worst = 0;
  let badPoints = 0;
  let badNumbers = 0;
  for (const s of samples) {
    const g = C.compute(s);
    const ref = appletProof(s);
    if (!g) { badPoints++; continue; }
    const tol = Math.max(1e-8, 1e-10 * g.c);
    for (const name of POINTS) {
      if (!close(g[name], ref[name], tol)) {
        badPoints++;
        break;
      }
      worst = Math.max(worst, Math.abs(g[name].x - ref[name].x), Math.abs(g[name].y - ref[name].y));
    }
    if (!near(g.a, vlen(ref.A, ref.B), tol) ||
        !near(g.b, vlen(ref.B, ref.C), tol) ||
        !near(g.c, vlen(ref.A, ref.C), tol) ||
        g.orient !== sense(ref.C, ref.B, ref.A)) badNumbers++;
  }
  check(`the second transcription matches all ${samples.length} positions point by point`,
    badPoints === 0, `${badPoints} differences, largest absolute coordinate error ${worst.toExponential(2)}`);
  check("side lengths and orientation agree on every sampled position", badNumbers === 0,
    `${badNumbers} differences`);
}

/* -------------------------------------------- 3. every claim on the pages */

{
  let notCongruent = 0, notSquare = 0, notPerp = 0, notAway = 0;
  let badArea = 0, badIdentity = 0, badCut = 0, badPair = 0, noFacts = 0;
  let badLine = 0, badShortLeg = 0, longLegCases = 0, shortLegCases = 0;
  for (const s of samples) {
    const g = C.compute(s);
    const f = C.facts(s);
    if (!g || !f || !g.finiteGeometry) { noFacts++; continue; }
    const tol = Math.max(1e-7, 1e-9 * g.c);

    // "construct 4 congruent right isosceles triangles", each with area b²/4.
    for (const [p, q, apex] of g.triangles) {
      if (!near(vlen(p, q), g.b, tol) ||
          !near(vlen(apex, p), g.b / Math.SQRT2, tol) ||
          !near(vlen(apex, q), g.b / Math.SQRT2, tol) ||
          Math.abs(vdot(vsub(p, apex), vsub(q, apex))) > tol * g.b * g.b ||
          Math.abs(area([p, q, apex]) - g.b * g.b / 4) > tol * g.b * g.b) notCongruent++;
    }

    // "The apices of the isosceles triangles form a square with the side
    //  equal to the hypotenuse of the given triangle."
    for (let i = 0; i < 4; i++) {
      const [p, q, r] = [g.square[i], g.square[(i + 1) % 4], g.square[(i + 2) % 4]];
      if (!near(vlen(p, q), g.c, tol) ||
          Math.abs(Math.abs(vcross(vsub(q, p), vsub(r, q))) - g.c * g.c) > tol * g.c * g.c) notSquare++;
    }

    // "hypotenuses of any subsequent two perpendicular and apices away".
    for (let i = 0; i < 4; i++) {
      const h1 = vsub(g.hypotenuses[i][1], g.hypotenuses[i][0]);
      const h2 = vsub(g.hypotenuses[(i + 1) % 4][1], g.hypotenuses[(i + 1) % 4][0]);
      if (Math.abs(vdot(h1, h2)) > tol * g.b * g.b) notPerp++;
      const centre = {
        x: g.square.reduce((sum, p) => sum + p.x, 0) / 4,
        y: g.square.reduce((sum, p) => sum + p.y, 0) / 4,
      };
      const [u, v] = g.hypotenuses[i];
      const apex = g.triangles[i][2];
      const sideOf = (p) => vcross(vsub(v, u), vsub(p, u));
      if (sideOf(apex) * sideOf(centre) >= 0) notAway++;
    }

    // "each has area b²/4" and "a² + 4b²/4 = c²".
    if (f.triangleAreas.some((x) => !near(x, g.b * g.b / 4, tol * g.b * g.b))) badArea++;
    if (Math.abs(f.identity) > tol * g.c * g.c) badIdentity++;

    // "The hypotenuses of those triangles cut the sides of the square at
    //  their midpoints." True of the four *lines* always; of the segments
    //  only when the first leg b is the longer one. When a > b the segment
    //  ends early, at b/(2a) of the side, and the midpoint lies beyond it.
    const sides = new Set();
    for (let i = 0; i < 4; i++) {
      const middle = [];
      for (let j = 0; j < 4; j++) {
        const hit = lineCrossing(g.hypotenuses[i], g.square, j);
        if (hit && near(hit.w, 0.5, 1e-6)) middle.push([j, hit]);
      }
      // At the a = b tie a hypotenuse runs through two adjacent midpoints,
      // so there are two equally valid crossings for that one line.
      if (middle.length < 1 || middle.length > 2) badLine++;
      const cuts = [];
      for (let j = 0; j < 4; j++) {
        const w = C.crossing(g.hypotenuses[i], g.square, j);
        if (w !== null) cuts.push([j, w]);
      }
      if (g.b >= g.a) {
        longLegCases++;
        if (cuts.length < 1 || cuts.length > 2 ||
            cuts.some(([, w]) => !near(w, 0.5, 1e-6))) badCut++;
        cuts.forEach(([j]) => sides.add(j));
      } else {
        shortLegCases++;
        if (cuts.length !== 1 || !near(cuts[0][1], g.b / (2 * g.a), 1e-6) ||
            !middle.length || middle[0][1].t <= 1 + 1e-9) badShortLeg++;
        if (cuts.length === 1) sides.add(cuts[0][0]);
      }
    }
    if (sides.size !== 4) badCut++;

    // "4 pairs of equal triangles (one of the pairs is in green)": the two
    // filled green polygons have equal signed area with opposite winding.
    if (!near(g.areas.green[0], -g.areas.green[1], tol * g.b * g.b)) badPair++;
  }
  check("no sampled position failed to produce finite geometry", noFacts === 0,
    `${noFacts} positions`);
  check("all four triangles are congruent right isosceles ones of area b²/4",
    notCongruent === 0, `${notCongruent} triangles failed`);
  check("the apices form a square whose side is the original hypotenuse c",
    notSquare === 0, `${notSquare} corners failed`);
  check("successive hypotenuses are perpendicular and apices point away",
    notPerp === 0 && notAway === 0, `${notPerp} perpendicular, ${notAway} outward failures`);
  check("each isosceles triangle has area b²/4", badArea === 0, `${badArea} positions`);
  check("the page's identity a² + 4(b²/4) = c² holds on every sample",
    badIdentity === 0, `${badIdentity} positions`);
  check(`when b >= a (${longLegCases} cases) each hypotenuse segment cuts a different square side at its midpoint`,
    badCut === 0, `${badCut} failed cases`);
  check("the four hypotenuse lines cut the square sides at midpoints in every case",
    badLine === 0, `${badLine} lines`);
  check(`when a > b (${shortLegCases} cases) a segment stops at b/(2a) and the midpoint lies past its end`,
    badShortLeg === 0, `${badShortLeg} failed cases`);
  check("the two green triangles of a pair have equal area",
    badPair === 0, `${badPair} positions`);
}

/* -------------------------------------------------------------- 4. edges */

{
  const tie = rightTriangle({ x: 240, y: 220 }, 100, 120); // a = b = 100
  const gtie = C.compute(tie);
  check("the a = b tie still builds a valid square", !!gtie && gtie.finiteGeometry &&
    near(vlen(gtie.A, gtie.B), vlen(gtie.B, gtie.C), 1e-9));
  const flatA = rightTriangle({ x: 240, y: 220 }, 0, 120);  // a = 0
  const flatB = rightTriangle({ x: 240, y: 220 }, 100, 220); // b = 0
  check("a zero-length leg does not throw and keeps drawing finite points",
    C.compute(flatA) !== null && C.compute(flatB) !== null &&
    C.compute(flatA).finiteGeometry && C.compute(flatB).finiteGeometry);
  const huge = rightTriangle({ x: -5000, y: -5000 }, 8000, 10000);
  const tiny = rightTriangle({ x: 100, y: 100 }, 1e-4, 100.0001);
  check("very large and very small triangles are handled faithfully",
    C.compute(huge).finiteGeometry && C.compute(tiny).finiteGeometry &&
    C.facts(huge) !== null && C.facts(tiny) !== null);
  check("the second transcription agrees at all four edges",
    [tie, flatA, flatB, huge, tiny].every((s) => {
      const g = C.compute(s), ref = appletProof(s);
      return POINTS.every((name) => close(g[name], ref[name], Math.max(1e-8, 1e-10 * g.c)));
    }));
  const mirrored = rightTriangle({ x: 240, y: 220 }, -100, 320); // C below B
  const flipped = rightTriangle({ x: 240, y: 220 }, -100, 120); // C above B
  check("both orientations of the triangle work (the s and orient branches)",
    C.compute(mirrored).side === -1 && C.compute(flipped).side === 1 &&
    C.compute(mirrored).orient === -1 && C.compute(flipped).orient === 1);
  check("Reset restores exactly the opening picture but keeps progress",
    (() => {
      const moved = C.move(C.start({}), { type: "point", name: "B", point: { x: 1, y: 2 } });
      const reset = C.move(moved, { type: "reset" });
      return reset.A.x === C.START.A.x && reset.B.y === C.START.B.y &&
        reset.C.y === C.START.C.y && reset.explored && reset.moves === 2;
    })());
}

done("pyth-30");
