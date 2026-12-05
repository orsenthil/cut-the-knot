#!/usr/bin/env node
"use strict";

/*
 * Logic test for sierpinski-tremas/sierpinski-tremas-core.js.
 *
 *   node porting/check-sierpinski-tremas.mjs
 *
 * 1. The controls and the starting triangle are the applet's (0..8 steps,
 *    nine colours, bottom-left / bottom-right / top vertex order).
 * 2. A second transcription of Triangle.Transform/Shrink and of
 *    DrawSierpinski/LocateSierpinski, written with [x,y] tuples and its own
 *    even-odd Polygon.contains crossing test, agrees with the core on EVERY
 *    path of every depth 0..8 and on a grid of click positions for five step
 *    counts. Triangle.Contains really uses java.awt.Polygon.contains, so the
 *    two transcriptions must share its boundary behaviour to agree.
 * 3. Every claim on the cut-the-knot page is checked: 3^k triangles of area
 *    4^-k, total area (3/4)^k, removed area tending to the whole triangle,
 *    perimeter (3/2)^k, infinite length, zero area, dimension log 3 / log 2,
 *    nested compact sets with nonempty finite intersections, the address
 *    examples 11, 12, 21, 22, 311, 312, 313, and the fact that an address
 *    names one point of a nonempty gasket. Two readings of the page that a
 *    first draft of this test got wrong are asserted correctly here: the
 *    last address digit is not "further right" (3 is the top child), and a
 *    triangle's centroid is a removed trema, not a gasket point.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("sierpinski-tremas/sierpinski-tremas-core.js", "SierpinskiTremasCore");
const S = C.start({});
const V = [S.A, S.B, S.C];

/* ------------------------- a second, independent transcription of the applet */

const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const tuples = (v) => v.map((p) => [p.x, p.y]);

/** Every triangle on a path, built by repeatedly replacing the corner list. */
function triangleOnPath(vertices, digits) {
  let corners = vertices.map((p) => p.slice());
  for (const d of digits) {
    const corner = corners[Number(d) - 1];
    corners = corners.map((p) => mid(corner, p));
  }
  return { v: corners, id: digits.join("") };
}

/** All 3^depth digit strings, in a different order from the core's DFS. */
function paths(depth) {
  let out = [[]];
  for (let k = 0; k < depth; k++) {
    const next = [];
    for (const p of out) for (const d of ["1", "2", "3"]) next.push(p.concat(d));
    out = next;
  }
  return out;
}

/**
 * java.awt.Polygon.contains again, over [x,y] tuples, as a from-scratch
 * even-odd crossing (a hit counter, not the core's boolean toggle).
 * Triangle.Contains builds a Polygon from the rounded vertices and asks it
 * whether it holds the rounded click point, so a faithful second
 * transcription must use exactly this rule, including its boundary quirks.
 */
function polygonContains(verts, p) {
  const q = verts.map((v) => [Math.round(v[0]), Math.round(v[1])]);
  const px = Math.round(p.x), py = Math.round(p.y);
  let hits = 0;
  for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
    const yi = q[i][1], yj = q[j][1];
    if ((yi > py) !== (yj > py)) {
      const xi = q[i][0], xj = q[j][0];
      // Java's integer division truncates toward zero.
      const crossing = Math.trunc(((xj - xi) * (py - yi)) / (yj - yi)) + xi;
      if (px < crossing) hits++;
    }
  }
  return (hits & 1) === 1;
}

/** LocateSierpinski again, over tuples, with that faithful crossing test. */
function appletLocate(vertices, depth, p) {
  let found = null;
  function walk(v, id, d) {
    if (d < 0) return;
    if (d === 0 && polygonContains(v, p)) found = id;
    const kids = [];
    for (let i = 0; i < 3; i++) kids.push(v.map((q) => mid(v[i], q)));
    for (let i = 0; i < 3; i++) walk(kids[i], id + (i + 1), d - 1);
  }
  walk(vertices, "", depth);
  return found;
}

/* ----------------------------------------------------- 1. start and controls */

equal("opening step count is 5, so a pattern is visible", S.steps, 5);
equal("the applet's step range is 0 through 8", [C.STEPS.min, C.STEPS.max], [0, 8]);
equal("the applet's nine colours are in level order", C.PALETTE.join("|"),
  "red|pink|blue|orange|dark green|magenta|cyan|gray|purple");
// init() uses (int)(height / 12), i.e. floor(320/12) = 26: the low corners sit
// at y = 320 - 26 = 294 and the apex at y = 26.
equal("default vertex 1 is bottom left of a 420x320 board", S.A, { x: 35, y: 294 });
equal("default vertex 2 is bottom right", S.B, { x: 385, y: 294 });
equal("default vertex 3 is high and to the right, as in init()", S.C, { x: 268.3333333333333, y: 26 });
equal("digits name the left, right and upper triangles", C.DIGITS.join(""), "123");
check("steps clamp at both ends", [C.clampSteps(-3), C.clampSteps(0), C.clampSteps(8), C.clampSteps(99)].join(",") === "0,0,8,8");
check("a non-number step count returns the default", C.clampSteps(NaN) === 5);
check("setting steps keeps the vertices and clears the old address", (() => {
  const t = C.setSteps(C.reveal(S, { x: 120, y: 200 }), 8);
  return t.steps === 8 && t.address === null && t.A.x === S.A.x;
})());
check("toggling Colorful keeps the step count", C.setColorful(S, true).colorful && C.setColorful(S, true).steps === 5);
check("an unknown vertex is refused", C.withPoint(S, "D", { x: 1, y: 2 }) === S);
check("a move never changes the old position", (() => {
  const t = C.withPoint(S, "A", { x: 7, y: 9 });
  return S.A.x === 35 && t.A.x === 7 && t.B.x === S.B.x;
})());
check("there is no win or loss in an illustration", !("win" in S) && !("lose" in S) && S.address === null);

/* ----------------------- 2. the whole triangle tree, path by path, to depth 8 */

{
  let mismatches = 0, compared = 0;
  for (let depth = 0; depth <= 8; depth++) {
    for (const digits of paths(depth)) {
      const a = triangleOnPath(tuples(V), digits);
      const b = C.triangleForPath(S, digits.join(""));
      compared++;
      if (a.id !== b.id || a.v.some((q, i) => q[0] !== b.v[i].x || q[1] !== b.v[i].y)) mismatches++;
    }
    equal(`every path of depth ${depth} has the applet's vertices and id`, mismatches, 0);
  }
  check(`the two transcriptions agree on all ${compared} triangles through depth 8`, compared === 9841);
}

/* ---------------- 3. DrawSierpinski's fills, for both modes and every depth */

function expectedGroups(steps, colorful) {
  const groups = Array.from({ length: 9 }, () => []);
  for (let depth = 0; depth <= steps; depth++) {
    const n = steps - depth; // the level number passed to DrawSierpinski
    if (!colorful && n !== 0) continue;
    for (const digits of paths(depth)) {
      const t = triangleOnPath(tuples(V), digits);
      const pts = t.v.map((q) => `${Math.round(q[0])},${Math.round(q[1])}`);
      groups[colorful ? n % 9 : 0].push(`M${pts[0]}L${pts[1]}L${pts[2]}Z`);
    }
  }
  return groups.map((g) => g.sort());
}
function coreGroups(steps, colorful) {
  // Split each group's joined path list back into its "M...Z" tokens, keeping
  // the leading M that expectedGroups also has.
  return C.drawGroups(C.setSteps(C.setColorful(S, colorful), steps))
    .map((d) => (d.match(/M[^M]*Z/g) || []).sort());
}
for (let steps = 0; steps <= 8; steps++) {
  equal(`plain drawing at ${steps} steps paints only the deepest triangles`,
    coreGroups(steps, false), expectedGroups(steps, false));
  equal(`Colorful drawing at ${steps} cycles the nine colours by level`,
    coreGroups(steps, true), expectedGroups(steps, true));
}

/* ---------------------- 4. clicking: the two locate methods on a grid of hits */

{
  let compared = 0, wrong = 0;
  for (const steps of [0, 2, 4, 5, 8]) {
    let diffs = 0;
    for (let x = 30; x <= 390; x += 12) {
      for (let y = 20; y <= 300; y += 14) {
        const p = { x, y };
        const a = C.locate(C.setSteps(S, steps), p);
        const b = appletLocate(tuples(V), steps, p);
        if (a !== b) diffs++;
        compared++;
      }
    }
    wrong += diffs;
    check(`at ${steps} steps click addresses match the applet's walk`, diffs === 0, `${diffs} differences`);
  }
  check(`click addresses compared at ${compared} positions`, compared > 3000);
  check("the two transcriptions agree on every one of those clicks", wrong === 0);
}

{
  // The centre of every triangle through depth 5 reveals its own address.
  let wrong = 0, tested = 0;
  for (let depth = 0; depth <= 5; depth++) {
    for (const digits of paths(depth)) {
      const id = digits.join("");
      const t = C.triangleForPath(S, id);
      const p = C.centroid(t);
      const state = C.setSteps(S, depth);
      tested++;
      if (C.locate(state, p) !== id || C.addressAt(S, p, depth) !== id) wrong++;
    }
  }
  check(`all ${tested} triangle centres name their own address`, wrong === 0, `${wrong} wrong`);
  check("a click outside the triangle names nothing", C.locate(S, { x: 5, y: 5 }) === null);
  check("a click in the first middle hole names nothing at one step", (() => {
    const t = C.triangleForPath(S, "1");
    const p = C.centroid(t);
    // The barycentre of corner "1" is inside that corner, not the hole; the
    // centre of the whole triangle is the hole removed at the first step.
    return C.locate(C.setSteps(S, 1), { x: (S.A.x + S.B.x + S.C.x) / 3, y: (S.A.y + S.B.y + S.C.y) / 3 }) === null &&
      C.locate(C.setSteps(S, 1), p) === "1";
  })());
  const r = C.reveal(C.setSteps(S, 2), C.centroid(C.triangleForPath(S, "12")));
  check("a reveal saves the address and the click position for the tutor", r.address === "12" && r.addressAt.x > 0);
  check("an address is the prefix of the gasket points inside it", (() => {
    const p = C.centroid(C.triangleForPath(S, "31111111"));
    return C.addressAt(S, p, 8).startsWith("311");
  })());
}

/* ----------------------------------------- 5. the page's arithmetic, in full */

{
  const rootTri = C.root(S);
  const P0 = C.perimeter(rootTri);
  let countsOk = true, areaOk = true, perimOk = true;
  for (let k = 0; k <= 8; k++) {
    const c = C.counts(k);
    if (c.triangles !== 3 ** k) countsOk = false;
    if (Math.abs(c.areaEach - 4 ** -k) > 1e-15) countsOk = false;
    if (Math.abs(c.area - (3 / 4) ** k) > 1e-14) areaOk = false;
    if (Math.abs(c.perimeterFactor - (3 / 2) ** k) > 1e-12) perimOk = false;
  }
  check("after k steps there are 3^k triangles for every k from 0 to 8", countsOk);
  check("each has area 4^-k and together they have area (3/4)^k", areaOk);
  check("their total perimeter is (3/2)^k times the starting perimeter", perimOk);
  equal("the first three steps leave 3, 9 and 27 triangles", [1, 2, 3].map((k) => C.counts(k).triangles), [3, 9, 27]);

  // Four midlines triangles: the three kept at a corner and the middle hole.
  const kept = C.shrink(rootTri);
  // The three side midpoints are kept[0].v[1] (V0,V1), kept[1].v[2] (V1,V2)
  // and kept[2].v[0] (V2,V0). kept[2].v[1] is V1,V2 again: using it in place
  // of v[0] makes a degenerate "middle" triangle of zero area.
  const middle = C.makeTriangle([kept[0].v[1], kept[1].v[2], kept[2].v[0]], "0");
  const areas = kept.map((t) => Math.abs(C.twiceArea(t)));
  const whole = Math.abs(C.twiceArea(rootTri));
  check("the midlines give three corner triangles of equal size", areas.every((a) => Math.abs(a - whole / 4) < 1e-9));
  check("the middle triangle has the same area as each corner", Math.abs(Math.abs(C.twiceArea(middle)) - whole / 4) < 1e-9);
  check("three quarters of the area remains after one step", Math.abs(kept.reduce((a, t) => a + Math.abs(C.twiceArea(t)), 0) / whole - 3 / 4) < 1e-12);

  // Step k removes 3^(k-1) tremas of area 4^-k = (1/4)(3/4)^(k-1); the
  // series has first term 1/4 (not 3/4, which would sum to 3).
  const sum100 = (1 / 4) * (1 - (3 / 4) ** 100) / (1 - 3 / 4);
  check("the removed areas sum to the whole triangle in the limit", Math.abs(sum100 - 1) < 1e-12, String(sum100));
  check("after only 8 steps the removed area is about 90 percent, not all of it",
    C.counts(8).removed > 0.89 && C.counts(8).removed < 0.91);
  check("the remaining area tends to zero", (3 / 4) ** 200 < 1e-20);
  check("the similarity dimension solves 3*(1/2)^d = 1", Math.abs(3 * Math.pow(1 / 2, Math.log(3) / Math.log(2)) - 1) < 1e-14);
  equal("log 3 / log 2 is about 1.585", +(Math.log(3) / Math.log(2)).toFixed(3), 1.585);

  // The gasket contains the boundaries of every trema; their lengths diverge.
  let removedEdges = 0;
  for (let k = 1; k <= 20; k++) removedEdges += 3 ** (k - 1) * P0 / 2 ** k;
  check("the trema boundaries inside the gasket have unbounded total length", removedEdges > 1000 * P0);
  check("the count of triangles grows without bound while area shrinks", 3 ** 8 > 6000 && (3 / 4) ** 8 < 0.11);
}

/* ------------------------------------------ 6. addresses and nested triangles */

{
  const c = (id) => C.centroid(C.triangleForPath(S, id));
  check("address 1 is the left corner, 2 the right, 3 the top", c("1").x < c("2").x && c("3").y < c("1").y);
  check("second-level addresses run left to right as 11, 12, 21, 22",
    c("11").x < c("12").x && c("12").x < c("21").x && c("21").x < c("22").x);
  // The page's "11, 12, 21, 22 come further right" is one level-2 bottom row,
  // not a rule that the last digit increases x. Within "31", digits 1 and 2
  // are the two bottom children and 3 is the TOP child: 311 and 312 are the
  // side-by-side bottom pair, and 313 sits above them, between them in x.
  check("311 and 312 are the bottom pair; 313 is the top child above them",
    c("311").x < c("312").x &&
    c("311").x < c("313").x && c("313").x < c("312").x &&
    c("313").y < c("311").y);
  check("there are 3^8 distinct addresses of length 8", new Set(paths(8).map((p) => p.join(""))).size === 6561);

  // Closed nested triangles: the intersection of finitely many is the last.
  const inside = (t, p) => C.barycentric({ A: t.v[0], B: t.v[1], C: t.v[2] }, p).every((b) => b >= -1e-9);
  let nested = true, finite = true;
  for (const digits of paths(4)) {
    let parent = C.root(S);
    for (const d of digits) {
      const kid = C.transform(parent, Number(d) - 1);
      if (!inside(parent, C.centroid(kid))) nested = false;
      parent = kid;
    }
    const p = C.centroid(parent);
    for (const level of [0, 1, 2, 3, 4]) {
      if (!inside(C.triangleForPath(S, digits.slice(0, level).join("")), p)) finite = false;
    }
  }
  check("each child is nested in its parent for all 81 depth-4 triangles", nested);
  check("a triangle at level 4 lies in every earlier set, so finite intersections are nonempty", finite);

  // An infinite address is a nested sequence of shrinking closed triangles
  // with one point in common: the centres stay inside and the diameter tends 0.
  let shrinking = true, nonempty = true;
  for (const digits of paths(6)) {
    const path = digits.join("") + "123123123123";
    let t = C.root(S);
    const p0 = C.centroid(C.triangleForPath(S, path));
    for (const d of path) {
      t = C.transform(t, Number(d) - 1);
      const b = C.barycentric({ A: t.v[0], B: t.v[1], C: t.v[2] }, p0);
      if (b.some((v) => v < -1e-9)) nonempty = false;
    }
    const base = C.perimeter(C.root(S));
    if (C.perimeter(t) > base * Math.pow(1 / 2, 12) + 1e-9) shrinking = false;
  }
  check("an infinite address keeps one point inside every triangle of its chain", nonempty);
  check("the triangles of an infinite address shrink to a single point", shrinking);
  // A triangle's centroid is the middle trema removed at the next step, so it
  // is NOT a point of the gasket. The gasket's points are the corners, whose
  // addresses are infinite (A = 111..., B = 222..., C = 333...).
  check("the gasket is not empty: every corner has an infinite address",
    C.inGasket(S, S.A, 16) && C.inGasket(S, S.B, 16) && C.inGasket(S, S.C, 16));
  check("a triangle's centroid is a removed trema, not a gasket point",
    !C.inGasket(S, C.centroid(C.triangleForPath(S, "123123")), 16));
}

done("sierpinski-tremas");
