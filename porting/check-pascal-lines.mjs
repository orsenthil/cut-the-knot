#!/usr/bin/env node
"use strict";

/*
 * Logic test for pascal-lines/pascal-lines-core.js.
 *
 *   node porting/check-pascal-lines.mjs
 *
 * The cut-the-knot page claims that six distinct points give 60 different
 * hexagons, that their opposite-side crossings are collinear on a circle (and
 * on a conic), that the Steiner and Kirkman triples of Pascal lines concur,
 * and that each of the 60 lines lies in one Steiner and three Kirkman triples.
 * Sections 1 and 2 check those claims exhaustively or on thousands of
 * configurations. Section 3 is an independent, literal second transcription of
 * the applet's DrawConfiguration, Cross, GetCircle, Permute and
 * RestrictToCircle bytecode, compared with the core over the whole parameter
 * space.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("pascal-lines/pascal-lines-core.js", "PascalLinesCore");
const R = C.RADIUS;
const BASE_ANGLES = [0, 1.037, 2.271, 3.443, 4.709, 5.811];
// A found by search where all three opposite-side crossings sit within 10
// units, so the applet takes its third/second fallback when drawing the line.
const CLUSTERED = {
  A: { x: 204.3153778762141, y: 150.00021220667185 },
  B: { x: 200.2671358656766, y: 142.4182033332451 },
  C: { x: 194.92000749164401, y: 148.939085383983 },
  D: { x: 209.36411772301628, y: 152.8514755237354 },
  E: { x: 194.693596276992, y: 138.85151426169807 },
  F: { x: 193.9047397367852, y: 155.47650631378943 },
};
const generic = (seed) => {
  const rnd = rng(seed);
  const angles = {};
  C.LABELS.forEach((name, i) => {
    angles[name] = BASE_ANGLES[i] + (rnd() - 0.5) * 0.2;
  });
  return angles;
};
const at = (angles, i) => {
  const p = C.LABELS[i];
  return { x: C.CENTRE.x + R * Math.cos(angles[p]), y: C.CENTRE.y + R * Math.sin(angles[p]) };
};
const hexPoints = (hex, state) => hex.map((i) => state.points[C.LABELS[i]]);
const D = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const good = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const near = (p, q, eps = 1e-6) => good(p) && good(q) && Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y)) < eps;
const det3 = (a, b, c) =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) -
  a[1] * (b[0] * c[2] - b[2] * c[0]) +
  a[2] * (b[0] * c[1] - b[1] * c[0]);

/** Exact Pascal-line coefficients of a hexagon (independent of the core's paint path). */
function exactLine(hex, points) {
  const p = hex.map((i) => points[C.LABELS[i]]);
  const x0 = C.intersectExact(p[0], p[1], p[3], p[4]);
  const x1 = C.intersectExact(p[1], p[2], p[4], p[5]);
  if (!x0 || !x1) return null;
  return C.lineCoefficients(x0, x1);
}

/* ----------------------------------------------------------------- helpers */

/* A second, literal transcription of GeoSDoub.Intersect from the bytecode,
   written with determinants in the opposite order from the core's version. */
function appletIntersect(a, b, c, d) {
  const rx = b.x - a.x, ry = b.y - a.y;
  const sx = d.x - c.x, sy = d.y - c.y;
  const den = rx * sy - ry * sx;
  if (Math.abs(den) < 1) return { x: NaN, y: NaN };
  const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / den;
  return { x: a.x + t * rx, y: a.y + t * ry };
}

/* PascalLinesCanvas.DrawConfiguration: side pairings and the >10 fallback. */
function appletDrawConfiguration(p, color) {
  const x0 = appletIntersect(p[0], p[1], p[3], p[4]);
  const x1 = appletIntersect(p[1], p[2], p[4], p[5]);
  const x2 = appletIntersect(p[2], p[3], p[5], p[0]);
  let u, v, pair;
  if (good(x0) && good(x1) && D(x0, x1) > 10) { u = x0; v = x1; pair = "01"; }
  else if (good(x0) && good(x2) && D(x0, x2) > 10) { u = x0; v = x2; pair = "02"; }
  else { u = x2; v = x1; pair = "21"; }
  return { a: u, b: v, pair, color, crossings: [x0, x1, x2] };
}

/* PascalLinesCanvas.Cross: average the finite pairwise intersections. */
function appletCross(l1, l2, l3) {
  const xs = [
    appletIntersect(l1.a, l1.b, l2.a, l2.b),
    appletIntersect(l2.a, l2.b, l3.a, l3.b),
    appletIntersect(l3.a, l3.b, l1.a, l1.b),
  ];
  let sx = 0, sy = 0, count = 0;
  for (const x of xs) {
    if (Number.isNaN(x.x) || Number.isNaN(x.y)) continue;
    sx += x.x; sy += x.y; count++;
  }
  return count ? { x: sx / count, y: sy / count, count } : { x: NaN, y: NaN, count: 0 };
}

/* PascalLinesCanvas.GetCircle, written from the average-of-three-radii code. */
function appletCircle(a, b, c) {
  const p = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const q = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const u = { x: p.x + b.y - a.y, y: p.y + a.x - b.x };
  const v = { x: q.x + c.y - b.y, y: q.y + b.x - c.x };
  const centre = appletIntersect(p, u, q, v);
  return { c: centre, r: (D(centre, a) + D(centre, b) + D(centre, c)) / 3 };
}

/* Permute(): the stored permutation is one-based, P[i] = Q[perm[i] - 1]. */
function appletPermute(points, oneBased) {
  return oneBased.map((v) => points[C.LABELS[v - 1]]);
}

/* CTKMoveableDoub.RestrictToCircle: radial projection from the circle centre. */
function appletRestrict(centre, radius, p) {
  const dx = p.x - centre.x, dy = p.y - centre.y;
  const d = Math.sqrt(dx * dx + dy * dy);
  return { x: centre.x + radius * (dx / d), y: centre.y + radius * (dy / d) };
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  check("the six applet points start at their applet angles on one circle",
    C.LABELS.every((n) => Math.abs(D(s.points[n], s.circle.c) - C.RADIUS) < 1e-9) &&
    Math.abs(s.points.A.y - 150) < 1e-9 &&
    s.points.D.y > s.points.A.y && s.points.E.y < s.points.A.y);
  check("the start keeps the applet's checkbox and radio defaults",
    s.perm.join("") === "012345" && s.mode === "steiner" &&
    s.colors.red && !s.colors.green && !s.colors.blue &&
    !s.showNames && s.showHexagon && s.moves === 0 && C.result(s) === null);
  equal("the applet's hexagon slot order is A B C D E F",
    C.hexagon(s, "red").map((p) => C.LABELS[C.LABELS.length &&
      C.LABELS.findIndex((n) => Math.abs(s.points[n].x - p.x) < 1e-9 && Math.abs(s.points[n].y - p.y) < 1e-9)]).join(""),
    "ABCDEF");
  check("GetCircle takes its radius as the average of three distances",
    near(appletCircle(s.points.A, s.points.C, s.points.E).c, s.circle.c) &&
    Math.abs(appletCircle(s.points.A, s.points.C, s.points.E).r - s.circle.r) < 1e-9);
  const raw = { x: 300, y: 200 };
  const after = C.movePoint(s, "A", raw);
  check("a drag is snapped back onto the fixed circle without changing the old state",
    after && Math.abs(D(after.points.A, s.circle.c) - s.circle.r) < 1e-9 &&
    D(s.points.A, { x: 315, y: 150 }) < 1e-9 && after.points.B.x === s.points.B.x);
  check("the circle is not recomputed when a point is dragged",
    near(after.circle.c, s.circle.c) && Math.abs(after.circle.r - s.circle.r) < 1e-12);
  check("drags near the border, non-finite points and unknown handles are refused",
    C.movePoint(s, "A", { x: 2, y: 100 }) === null &&
    C.movePoint(s, "A", { x: 419, y: 299 }) === null &&
    C.movePoint(s, "A", { x: NaN, y: 100 }) === null &&
    C.movePoint(s, "X", raw) === null &&
    C.movePoint(s, "A", { x: s.circle.c.x, y: s.circle.c.y }) === null);
  check("Permute refuses a non-bijection and Reset keeps mode and display options",
    C.permute(s, [0, 0, 2, 3, 4, 5]) === null &&
    C.reset(C.setOption(s, "mode", "kirkman")).mode === "kirkman");
  const explored = C.setOption(s, "green", true);
  check("any change finishes an illustration and illegal moves leave it alone",
    C.result(explored) === "done" && C.result(s) === null &&
    C.move(explored, { type: "bad" }) === null && explored.moves === 1);
  check("the status names the view, the hexagons and the number of lines",
    /Steiner view: 1 Pascal line/.test(C.describe(s, C.compute(s))) &&
    /ABCDEF/.test(C.describe(s, C.compute(s))) &&
    /3 Pascal lines shown/.test(C.describe(C.start({ colors: { red: true, green: true, blue: true } }))));
  check("after Permute the status names the shuffled hexagons, not the original letters",
    (() => {
      const shuffled = C.permute(s, [5, 4, 3, 2, 1, 0]);
      const text = C.describe(shuffled, C.compute(shuffled));
      return /FEDCBA/.test(text) && C.hexagonNames(shuffled, "red") === "FEDCBA";
    })());
}

/* ------------------------------------------- 2. every claim on the page */

{
  const allPerms = C.allPermutations();
  const hexes = C.allHexagons();
  equal("720 slot orders give exactly the page's 60 distinct hexagons", hexes.length, 60);
  check("all 720 permutations are distinct and canonicalisation keeps rotation and reversal",
    new Set(allPerms.map((p) => p.join(""))).size === 720 &&
    C.canonicalHexagon([3, 4, 5, 0, 1, 2]).join("") === C.canonicalHexagon([0, 1, 2, 3, 4, 5]).join("") &&
    C.canonicalHexagon([5, 4, 3, 2, 1, 0]).join("") === C.canonicalHexagon([0, 1, 2, 3, 4, 5]).join(""));

  let collinear = 0, degenerate = 0, worst = 0;
  for (let seed = 1; seed <= 160; seed++) {
    const s = C.start({ angles: generic(seed) });
    for (const h of hexes) {
      const p = hexPoints(h, s);
      const x0 = C.intersectExact(p[0], p[1], p[3], p[4]);
      const x1 = C.intersectExact(p[1], p[2], p[4], p[5]);
      const x2 = C.intersectExact(p[2], p[3], p[5], p[0]);
      if (!x0 || !x1 || !x2) { degenerate++; continue; }
      collinear++;
      worst = Math.max(worst, C.distanceToLine(x2, x0, x1) / R);
    }
  }
  check("Pascal: for all 60 hexagons on 160 circles the third crossing is on the line",
    collinear === 60 * 160 && degenerate === 0 && worst < 1e-8,
    `${collinear} configurations, worst ${worst}`);

  // An affine stretch sends the circle to an ellipse; incidences survive it.
  let ellipseWorst = 0, ellipseCount = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const s = C.start({ angles: generic(seed + 900) });
    for (const p of Object.values(s.points)) p.x = 400 + 1.7 * (p.x - 400);
    for (const h of hexes) {
      const p = hexPoints(h, s);
      const x0 = C.intersectExact(p[0], p[1], p[3], p[4]);
      const x1 = C.intersectExact(p[1], p[2], p[4], p[5]);
      const x2 = C.intersectExact(p[2], p[3], p[5], p[0]);
      if (!x0 || !x1 || !x2) continue;
      ellipseCount++;
      ellipseWorst = Math.max(ellipseWorst, C.distanceToLine(x2, x0, x1) / (1.7 * R));
    }
  }
  check("Pascal also holds after an affine stretch turns the circle into a conic",
    ellipseCount === 60 * 24 && ellipseWorst < 1e-8, `worst ${ellipseWorst}`);

  for (const kind of ["steiner", "kirkman"]) {
    let worstDet = 0, count = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = C.start({ angles: generic(seed + 400) });
      const lines = hexes.map((h) => exactLine(h, s.points));
      for (const triple of C.theoremTriples(kind)) {
        const l = triple.map((i) => lines[i]);
        if (!l.every(Boolean)) { worstDet = Infinity; continue; }
        worstDet = Math.max(worstDet, Math.abs(det3(...l)));
        count++;
      }
    }
    check(`${kind}: all generated triples concur on 40 fresh circles`,
      count === C.theoremTriples(kind).length * 40 && worstDet < 1e-8,
      `${count} triples, worst determinant ${worstDet}`);
  }

  const steiner = C.theoremTriples("steiner");
  const kirkman = C.theoremTriples("kirkman");
  equal("the page's 20 Steiner triples exist", steiner.length, 20);
  equal("the page's 60 Kirkman triples exist", kirkman.length, 60);
  const incidence = (triples) => {
    const counts = new Array(60).fill(0);
    for (const t of triples) for (const i of t) counts[i]++;
    return counts;
  };
  check("each Pascal line is in exactly one Steiner triple",
    incidence(steiner).every((n) => n === 1));
  check("each Pascal line is in exactly three Kirkman triples",
    incidence(kirkman).every((n) => n === 3));

  // The page counts only Steiner and Kirkman points; it does not say they are
  // all the triple points. This enumeration shows other triple points exist.
  const genericState = C.start({ angles: generic(7) });
  const lines = hexes.map((h) => exactLine(h, genericState.points));
  const concurrent = new Set();
  for (let i = 0; i < 60; i++) {
    for (let j = i + 1; j < 60; j++) {
      for (let k = j + 1; k < 60; k++) {
        if (!lines[i] || !lines[j] || !lines[k]) continue;
        if (Math.abs(det3(lines[i], lines[j], lines[k])) < 1e-8) concurrent.add(`${i},${j},${k}`);
      }
    }
  }
  const allCounts = incidence([...concurrent].map((s) => s.split(",").map(Number)));
  check("there are 260 triple points in all; the page's 20 + 60 name two families",
    concurrent.size === 260 && allCounts.every((n) => n === 13) &&
    steiner.every((t) => concurrent.has(t.join(","))) &&
    kirkman.every((t) => concurrent.has(t.join(","))),
    `${concurrent.size} triples, incidences ${[...new Set(allCounts)]}`);

  // GeoSDoub.Intersect refuses a determinant smaller than one pixel; with the
  // applet's starting angles all three coloured lines are still constructible.
  const startCompute = C.compute(C.start());
  check("the starting picture's three Pascal lines are all constructible",
    C.COLORS.every((color) => good(startCompute.lines[color].a) &&
      good(startCompute.lines[color].b)));
  check("the applet's one-unit parallel cut-off returns a NaN crossing",
    !good(C.intersect({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 4 }, { x: 100, y: 4 })) &&
    good(C.intersect({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 20 }, { x: 100, y: 40 })));
}

/* ------------------------------- 3. the applet's own methods, transcribed again */

{
  const rnd = rng(271828);
  let permCases = 0, configCases = 0, crossCases = 0;
  let chosenMismatch = 0, endMismatch = 0, crossMismatch = 0, permMismatch = 0;
  let restrictedMismatch = 0, circleMismatch = 0, hexQuirkMismatch = 0, fallbackCases = 0;

  for (const oneBased of C.allPermutations().map((p) => p.map((v) => v + 1))) {
    const zeroBased = oneBased.map((v) => v - 1);
    const s = C.permute(C.start({ angles: generic(1 + permCases % 60) }), zeroBased);
    const expected = appletPermute(s.points, oneBased);
    const actual = C.hexagon(s, "red"); // identity slot list under permute
    if (!expected.every((p, i) => near(p, actual[i]))) permMismatch++;
    permCases++;
  }
  check("Permute()'s one-based slot mapping matches the core on all 720 permutations",
    permCases === 720 && permMismatch === 0);

  for (let n = 0; n < 900; n++) {
    const opts = {
      perm: C.allPermutations()[n % 720],
      mode: C.MODES[n % 2],
      colors: { red: n % 3 !== 0, green: n % 4 === 0, blue: n % 5 === 0 },
    };
    const s = n % 50 === 0
      ? C.fromPoints(CLUSTERED, opts)
      : C.start({ angles: generic(1000 + n), ...opts });
    for (const color of C.COLORS) {
      const hex = C.hexagon(s, color);
      const applet = appletDrawConfiguration(hex, color);
      const core = C.pascalLine(hex);
      const pair = core.degenerate && !good(core.a) ? "21" :
        (near(core.a, core.crossings[0]) && near(core.b, core.crossings[1]) ? "01" :
          near(core.a, core.crossings[0]) && near(core.b, core.crossings[2]) ? "02" : "21");
      if (pair !== applet.pair) chosenMismatch++;
      if (!near(applet.a, core.a) || !near(applet.b, core.b)) endMismatch++;
      if (applet.pair === "21") fallbackCases++;
      configCases++;
    }

    // The colour/hexagon branch in DrawSteiner: one colour on shows its own
    // hexagon, two show none, three show all three.
    const active = C.COLORS.filter((color) => s.colors[color]);
    const want = active.length === 1 || active.length === 3 ? active : [];
    const got = C.compute(s).hexesShown;
    if (want.join() !== got.join()) hexQuirkMismatch++;
  }
  check("DrawConfiguration's >10 pair choice matches the core on 2700 cases",
    configCases === 2700 && chosenMismatch === 0, `${chosenMismatch} wrong pairs`);
  check("DrawConfiguration's two line ends match the applet transcription",
    endMismatch === 0, `${endMismatch} bad lines`);
  check("the >10 fallback really occurs in the sweep", fallbackCases > 0, `${fallbackCases} fallbacks`);
  check("ShowHexagon's one/two/three colour branch is faithful", hexQuirkMismatch === 0);

  for (let n = 0; n < 400; n++) {
    const s = C.start({ angles: generic(2000 + n), colors: { red: true, green: true, blue: true } });
    const g = C.compute(s);
    const lines = [g.lines.red, g.lines.green, g.lines.blue];
    for (const [i, j, k] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) {
      const a = appletCross(lines[i], lines[j], lines[k]);
      const b = C.crossPoint(lines[i], lines[j], lines[k]);
      if (!near(a, b.point, 1e-5) || (good(a) ? a.count : 0) !== b.count) crossMismatch++;
      crossCases++;
    }
  }
  check("Cross()'s averaged meeting dot matches the core on 1200 triples",
    crossCases === 1200 && crossMismatch === 0, `${crossMismatch} wrong dots`);

  for (let n = 0; n < 500; n++) {
    const angles = generic(3000 + n);
    const s = C.start({ angles });
    const a = appletCircle(s.points.A, s.points.C, s.points.E);
    if (!near(a.c, s.circle.c) || Math.abs(a.r - s.circle.r) > 1e-9) circleMismatch++;
    const q = { x: 120 + rnd() * 180, y: 40 + rnd() * 220 };
    const p = appletRestrict(s.circle.c, s.circle.r, q);
    const coreP = C.onCircle(s, q);
    if (!near(p, coreP, 1e-9)) restrictedMismatch++;
  }
  check("GetCircle's averaged radius matches the core on 500 pictures", circleMismatch === 0);
  check("RestrictToCircle's radial snap matches the core on 500 pointers", restrictedMismatch === 0);

  // A clustered hexagon has all three crossings within 10 units: the applet
  // then draws its third-to-second pair, and so does the core.
  const small = C.fromPoints(CLUSTERED);
  const smallLine = C.pascalLine(C.hexagon(small, "red"));
  check("a clustered hexagon takes the bytecode's third/second fallback",
    smallLine.chosen[0] === smallLine.crossings[2] &&
    smallLine.chosen[1] === smallLine.crossings[1]);
}

done("pascal-lines");
