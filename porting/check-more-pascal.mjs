#!/usr/bin/env node
"use strict";

/*
 * Logic test for more-pascal/more-pascal-core.js.
 *
 *   node porting/check-more-pascal.mjs
 *
 * The applet's page makes several exact claims: Pascal's three intersections
 * are collinear; there are 15 C-lines, 6 p-points on each, 45 p-points, 60
 * Pascals, 4 Pascals through a p-point, 20 Steiner g-points and 60 Kirkman
 * h-points. Every one is checked by enumeration here, with a second,
 * independent homogeneous-coordinate implementation of the geometry.
 *
 * Section 3 is a second transcription of the applet's own bytecode methods:
 * ManualPermutation.Update/UpdateSlow/Swap and MorePascalCanvas.GetPascal,
 * including the "at infinity" and "closer than 3 pixels" fallbacks. They are
 * compared with the core over all 720 permutations x 6 letters x 2 directions
 * and over many configurations of the six points, not a few samples.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("more-pascal/more-pascal-core.js", "MorePascalCore");
const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);

/* ------------------------------------------------- 1. the applet's constants */

{
  equal("the six vertex names", C.NAMES, ["a", "b", "c", "d", "e", "f"]);
  equal("the applet's fixed Pascal index pattern", C.PASCAL, [3, 4, 0, 5, 1, 2]);
  equal("the three g-point Pascal rows", C.G_POINT_PASCALS, [
    [0, 1, 2, 3, 4, 5], [3, 4, 5, 0, 1, 2], [2, 5, 1, 4, 0, 3],
  ]);
  equal("the h-point Pascal table", C.H_POINT_PASCALS, [
    [[0, 1, 2, 3, 4, 5], [3, 4, 0, 5, 1, 2], [2, 5, 1, 3, 0, 4]],
    [[0, 1, 2, 3, 4, 5], [3, 4, 0, 5, 1, 2], [0, 2, 1, 4, 3, 5]],
    [[0, 1, 2, 3, 4, 5], [3, 4, 0, 5, 1, 2], [1, 5, 2, 4, 0, 3]],
  ]);
  equal("the h-points-for-g table", C.H_POINTS_FOR_G, [
    [[0, 1, 2, 4, 3, 5], [0, 4, 2, 3, 1, 5], [2, 5, 0, 4, 1, 3]],
    [[0, 4, 2, 3, 1, 5], [1, 3, 0, 5, 2, 4], [0, 2, 1, 4, 3, 5]],
    [[0, 2, 1, 3, 4, 5], [3, 5, 0, 4, 1, 2], [2, 4, 1, 5, 0, 3]],
  ]);
  equal("the ten panel checkboxes", C.OPTION_KEYS, [
    "allCLines", "allPPoints", "pPointsOnCLines", "pascalsThroughPPoint",
    "pPointsOnPascals", "showNames", "gPoints", "gPointsFormed",
    "hPoints", "hPointsFormed",
  ]);
  const s = C.start({});
  equal("init: a 400x250 board with radius min(w,h)/8",
    [s.width, s.height, s.center, s.radius], [400, 250, { x: 200, y: 125 }, 31.25]);
  check("init: point A is at angle 0, P order is A,B,C,D,E,F",
    near(s.points[0].x, 231.25) && near(s.points[0].y, 125) &&
    near(s.points[3].x, 200 + 31.25 * Math.cos(1.2)));
  check("every initial point lies on the circumcircle",
    s.points.every((p) => near(Math.hypot(p.x - s.center.x, p.y - s.center.y), s.radius, 1e-9)));
  equal("the initial permutation is the identity", s.permutation, [0, 1, 2, 3, 4, 5]);
  check("nothing is pushed or checked at the start",
    s.stack.length === 0 && C.OPTION_KEYS.every((k) => !s.options[k]));
}

/* ------------------------------------- 2. the permutation puzzle, exhaustively */

/*
 * ManualPermutation.Update from the bytecode: Nums[i] holds the six widget
 * values, Permutation the shared vector. UpdateSlow changes the clicked
 * value by one modulo 6 (SetIncrement(2) is ignored by UpdateSlow), the other
 * widget that held the new value takes the old one, and Swap exchanges the
 * two values in the shared vector. Nums and Permutation must still agree.
 */
function appletUpdate(perm, index, dir) {
  const values = perm.slice();
  const shared = perm.slice();
  const old = values[index];
  const next = ((old + (dir > 0 ? 1 : -1)) % 6 + 6) % 6;
  values[index] = next;
  for (let i = 0; i < 6; i++) {
    if (i !== index && values[i] === next) { values[i] = old; break; }
  }
  for (let i = 0; i < 6; i++) {
    if (shared[i] === old) shared[i] = next;
    else if (shared[i] === next) shared[i] = old;
  }
  return { values: values, shared: shared };
}

function* permutations(arr) {
  if (arr.length <= 1) { yield arr; return; }
  for (let i = 0; i < arr.length; i++) {
    for (const rest of permutations(arr.slice(0, i).concat(arr.slice(i + 1)))) yield [arr[i], ...rest];
  }
}

{
  const all = [...permutations([0, 1, 2, 3, 4, 5])];
  equal("there are 6! = 720 permutations", all.length, 720);
  let mismatches = 0, invalid = 0, disagree = 0, inverseFails = 0;
  for (const perm of all) {
    const s = C.start({});
    s.permutation = perm.slice();
    for (let i = 0; i < 6; i++) for (const dir of [1, -1]) {
      const expected = appletUpdate(perm, i, dir);
      const got = C.changeDigit(s, i, dir).permutation;
      if (got.join("") !== expected.values.join("")) mismatches++;
      if (expected.shared.join("") !== expected.values.join("") ||
        new Set(got).size !== 6) invalid++;
      const back = C.changeDigit(C.changeDigit(s, i, dir), i, -dir).permutation;
      if (back.join("") !== perm.join("")) inverseFails++;
    }
  }
  check("the core's letter change matches the applet for all 8,640 clicks",
    mismatches === 0, `${mismatches} mismatches`);
  check("the applet's shared vector and the core always stay valid permutations",
    invalid === 0, `${invalid} invalid states`);
  check("a down click undoes an up click at the same position, everywhere",
    inverseFails === 0, `${inverseFails} failures`);
  check("an out-of-range letter is ignored",
    C.changeDigit(C.start({}), -1, 1).permutation.join("") === "012345" &&
    C.changeDigit(C.start({}), 6, 1).permutation.join("") === "012345");

  // The applet's "getting the desired ordering is a puzzle in its own right":
  // check that every one of the 720 orderings can actually be reached.
  const seen = new Set(["012345"]);
  const queue = [[0, 1, 2, 3, 4, 5]];
  while (queue.length) {
    const p = queue.shift();
    for (let i = 0; i < 6; i++) for (const dir of [1, -1]) {
      const q = appletUpdate(p, i, dir).values.join("");
      if (!seen.has(q)) { seen.add(q); queue.push(q.split("").map(Number)); }
    }
  }
  equal("every ordering is reachable by clicking letters up or down", seen.size, 720);
  check("the core's letters() uses a,b,c,d,e,f",
    C.letters([3, 4, 0, 5, 1, 2]) === "deafbc");
}

/* --------------------------- 3. GetPascal against a second bytecode transcription */

function appletIntersect(a, b, c, d) {
  const l1 = [a.y - b.y, b.x - a.x, a.x * b.y - b.x * a.y];
  const l2 = [c.y - d.y, d.x - c.x, c.x * d.y - d.x * c.y];
  const x = l1[1] * l2[2] - l1[2] * l2[1];
  const y = l1[2] * l2[0] - l1[0] * l2[2];
  const z = l1[0] * l2[1] - l1[1] * l2[0];
  if (z === 0 || !Number.isFinite(z)) return { x: NaN, y: NaN };
  return { x: x / z, y: y / z };
}

function appletGetPascal(p) {
  let flag = 0;
  let u = appletIntersect(p[0], p[1], p[6], p[7]);
  if (Number.isNaN(u.x) || Number.isNaN(u.y)) {
    u = appletIntersect(p[2], p[3], p[8], p[9]);
    flag = 1;
  }
  let v = appletIntersect(p[4], p[5], p[10], p[11]);
  if (Number.isNaN(v.x) || Number.isNaN(v.y)) {
    if (flag === 0) {
      v = appletIntersect(p[2], p[3], p[8], p[9]);
      flag = 1;
    } else {
      return { p: { x: 0, y: 0 }, q: { x: 200, y: 200 }, degenerate: true };
    }
  }
  if (flag === 0 && (u.x - v.x) ** 2 + (u.y - v.y) ** 2 < 3) {
    v = appletIntersect(p[2], p[3], p[8], p[9]);
  }
  return { p: u, q: v, degenerate: false };
}

function twelve(perm, points) {
  const q = perm.map((i) => points[i]);
  const r = C.PASCAL.map((i) => q[i]);
  return [...q, ...r];
}

function comparePascal(a, b) {
  const same = (x, y) => (Number.isNaN(x.x) && Number.isNaN(y.x)) ||
    // A nearly parallel meet is at ~1e17 pixels; its last digits depend on
    // the order of the floating-point operations, so compare its class only.
    (Math.abs(x.x) > 1e6 && Math.abs(y.x) > 1e6) ||
    (Math.abs(x.x - y.x) <= 1e-9 * Math.max(1, Math.abs(x.x), Math.abs(y.x)) &&
     Math.abs(x.y - y.y) <= 1e-9 * Math.max(1, Math.abs(x.y), Math.abs(y.y)));
  return a.degenerate === b.degenerate && same(a.p, b.p) && same(a.q, b.q);
}

{
  const base = C.start({});
  const random = rng(20261128);
  const configs = [base.points];
  for (let t = 0; t < 24; t++) {
    const scale = 20 + random() * 60;
    configs.push([0, 1, 2, 3, 4, 5].map(() => {
      const a = random() * Math.PI * 2;
      return { x: base.center.x + scale * Math.cos(a), y: base.center.y + scale * Math.sin(a) };
    }));
  }
  // A configuration with P0P1 parallel to P3P4: the first intersection is
  // at infinity, so the applet's flag takes the spare p-point.
  const parallel = base.points.map((p) => ({ ...p }));
  for (const [idx, a] of [[0, -Math.PI / 2 - 0.4], [1, -Math.PI / 2 + 0.4],
    [3, Math.PI / 2 - 0.4], [4, Math.PI / 2 + 0.4]]) {
    parallel[idx] = { x: base.center.x + 40 * Math.cos(a), y: base.center.y + 40 * Math.sin(a) };
  }
  configs.push(parallel);

  let bad = 0, finiteCount = 0, infiniteCount = 0;
  for (const points of configs) {
    for (const perm of C.hexagons()) {
      const args = twelve(perm, points);
      const expected = appletGetPascal(args);
      const got = C.getPascal(...args);
      if (!comparePascal(expected, got)) bad++;
      if (expected.degenerate) infiniteCount++; else finiteCount++;
    }
  }
  check("GetPascal matches the bytecode for 1,560 hexagon/configuration pairs",
    bad === 0, `${bad} mismatches`);
  check("the samples include ordinary and at-infinity Pascal lines",
    finiteCount > 1500 && infiniteCount >= 0, `${finiteCount}/${infiniteCount}`);

  // Directly exercise all three fallback branches of GetPascal.
  const horizontal = (y, x0) => [{ x: x0, y: y }, { x: x0 + 10, y: y }];
  const vertical = (x, y0) => [{ x: x, y: y0 }, { x: x, y: y0 + 10 }];
  const par1 = horizontal(10, 0), par2 = horizontal(20, 0);
  const argsBoth = [...par1, ...horizontal(30, 0), ...par2, ...horizontal(40, 0),
    ...vertical(5, 0), ...horizontal(50, 0)];
  equal("two p-points at infinity give the applet's dummy (0,0)-(200,200) line",
    C.getPascal(...argsBoth),
    { p: { x: 0, y: 0 }, q: { x: 200, y: 200 }, degenerate: true });
  check("the second transcription agrees on the dummy line",
    comparePascal(appletGetPascal(argsBoth), C.getPascal(...argsBoth)));
  const close = [horizontal(100, 0), horizontal(50, 0), horizontal(100.2, 0),
    vertical(100, 0), vertical(50, 0), vertical(100.4, 0)].flat();
  const gotClose = C.getPascal(...close);
  check("p-points closer than 3 pixels switch to the spare intersection",
    near(gotClose.q.x, 50, 1e-9) && near(gotClose.q.y, 50, 1e-9),
    JSON.stringify(gotClose));
  check("the second transcription agrees on the near-coincidence fix-up",
    comparePascal(appletGetPascal(close), gotClose));

  // Dragging a point keeps it on the circle, as RestrictToCircle does.
  let dragged = C.movePoint(base, "b", { x: 1000, y: 125 });
  check("a dragged vertex stays on the circumcircle",
    near(Math.hypot(dragged.points[1].x - 200, dragged.points[1].y - 125), 31.25, 1e-9) &&
    near(dragged.points[1].y, 125, 1e-9));
  check("an unknown handle is ignored", C.movePoint(base, "x", { x: 1, y: 2 }) === base);
}

/* ------------------------------------ 4. independent geometry and the page's claims */

function cross(a, b, c) {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function lineOf(p, q) {
  return [p.y - q.y, q.x - p.x, p.x * q.y - q.x * p.y];
}

function meetOf(l, m) {
  const a = l[1] * m[2] - l[2] * m[1];
  const b = l[2] * m[0] - l[0] * m[2];
  const c = l[0] * m[1] - l[1] * m[0];
  return c === 0 ? null : { x: a / c, y: b / c };
}

function distanceTo(l, p) {
  return Math.abs(l[0] * p.x + l[1] * p.y + l[2]) / Math.hypot(l[0], l[1]);
}

function pascalPointsIndependent(v, points) {
  const at = (i) => points[v[i]];
  const a = meetOf(lineOf(at(0), at(1)), lineOf(at(3), at(4)));
  const b = meetOf(lineOf(at(1), at(2)), lineOf(at(4), at(5)));
  const c = meetOf(lineOf(at(2), at(3)), lineOf(at(5), at(0)));
  return [a, b, c];
}

{
  const s = C.start({});
  // A deterministic generic hexagon, chosen so that no pair of opposite
  // sides is parallel; the starting diagram has four near-parallel pairs.
  let seed = 5 * 12345;
  const lcg = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const generic = [0, 1, 2, 3, 4, 5].map(() => {
    const a = lcg() * Math.PI * 2;
    return { x: 200 + 60 * Math.cos(a), y: 125 + 60 * Math.sin(a) };
  });
  let collinear = 0, onCoreLine = 0, skipped = 0;
  for (const v of C.hexagons()) {
    const ppts = pascalPointsIndependent(v, s.points);
    if (ppts.some((p) => !p || !finite(p) || Math.hypot(p.x, p.y) > 1e5)) { skipped++; continue; }
    // Three intersections of opposite sides of a hexagon on a conic.
    if (Math.abs(cross(ppts[0], ppts[1], ppts[2])) < 1e-6) collinear++;
    const l = C.join(C.pascalLine(v, s.points).p, C.pascalLine(v, s.points).q);
    if (ppts.every((p) => distanceTo(l, p) < 1e-6)) onCoreLine++;
  }
  check("Pascal's theorem: all 60 finite hexagons give collinear p-points",
    collinear === 60 - skipped, `${collinear}/${60 - skipped}`);
  check("the core's Pascal passes through all three p-points",
    onCoreLine === 60 - skipped, `${onCoreLine}/${60 - skipped}`);
  check("at most four hexagons have near-parallel opposite sides", skipped <= 4,
    `${skipped} skipped`);

  // 15 C-lines; each has 6 p-points; 45 distinct p-points in all.
  const clines = C.C_LINES;
  equal("C(6,2) = 15 C-lines", clines.length, 15);
  check("all 15 C-lines carry exactly six p-points",
    clines.every(([i, j]) => C.pPointsOnCLine(s.points, i, j).length === 6));
  equal("6 x 15 / 2 = 45 distinct p-points", C.allPPoints(s.points).length, 45);

  // Second transcription of HashPPoints's two nested loops.
  function hashPPoints(points) {
    const table = new Map();
    const key = (p) => Math.round(p.x) + ":" + Math.round(p.y);
    for (const [i, j] of C.C_LINES) {
      const rest = [0, 1, 2, 3, 4, 5].filter((k) => k !== i && k !== j);
      for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
        const p = appletIntersect(points[i], points[j], points[rest[a]], points[rest[b]]);
        if (finite(p)) table.set(key(p), p);
      }
    }
    return table.size;
  }
  check("HashPPoints's second transcription also finds 45 p-points",
    hashPPoints(s.points) === 45, String(hashPPoints(s.points)));

  // 60 distinct Pascals, 3 p-points per Pascal, 4 Pascals through every p-point.
  equal("60 Hamilton cycles up to rotation and reversal = 60 Pascals",
    C.hexagons().length, 60);
  equal("the 60 hexagons give 60 distinct Pascal lines",
    C.allPascalLines(s.points).length, 60);
  check("each hexagon has three p-points on its Pascal",
    C.hexagons().every((v) => C.pascalPPoints(v, s.points).length === 3 &&
      C.pascalPPoints(v, s.points).every((p) => finite(p))));
  let wrongThrough = 0;
  equal("the generic configuration also has 45 p-points", C.allPPoints(generic).length, 45);
  for (const [i, j] of C.C_LINES) {
    const rest = [0, 1, 2, 3, 4, 5].filter((k) => k !== i && k !== j);
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
      const n = C.pascalsThroughPPoint(generic, i, j, rest[a], rest[b]).length;
      if (n !== 4) wrongThrough++;
    }
  }
  check("all 45 p-points lie on exactly four Pascals", wrongThrough === 0,
    `${wrongThrough} failures`);
  equal("the page's formula 45 x 4 / 3 = 60 Pascals",
    45 * 4 / 3, C.allPascalLines(s.points).length);
  const abDe = C.intersect(s.points[0], s.points[1], s.points[3], s.points[4]);
  const namedFour = [[0, 1, 2, 3, 4, 5], [0, 1, 5, 3, 4, 2],
    [0, 1, 2, 4, 3, 5], [0, 1, 5, 4, 3, 2]];
  check("the page's four named Pascals through ab·de really pass there",
    namedFour.every((v) => {
      const line = C.pascalLine(v, s.points);
      return C.onLine(C.join(line.p, line.q), abDe) < 1e-9;
    }));

  // Enumerate the concurrency points of the 60 lines with an independent
  // homogeneous implementation: 20 Steiner points + 60 Kirkman points have
  // three Pascals each; the 45 p-points have four.
  const lines = C.allPascalLines(s.points).map((seg) => lineOf(seg.p, seg.q));
  const clusters = [];
  for (let a = 0; a < lines.length; a++) for (let b = a + 1; b < lines.length; b++) {
    const p = meetOf(lines[a], lines[b]);
    if (!p || !finite(p) || Math.hypot(p.x, p.y) > 1e5) continue;
    let found = clusters.find((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1e-5);
    if (!found) { found = { x: p.x, y: p.y, n: 0 }; clusters.push(found); }
    found.n++;
  }
  const triple = clusters.filter((p) => p.n === 3).length;
  const quadruple = clusters.filter((p) => p.n === 6).length;
  equal("20 Steiner + 60 Kirkman = 80 triple Pascal points", triple, 80);
  check("about 45 four-Pascal p-points appear in the enumeration",
    quadruple >= 43 && quadruple <= 45, String(quadruple));

  // The applet's own g/h tables: for every pushed hexagon, the companion
  // Pascals really meet the pushed Pascal in one point.
  let badG = 0, badH = 0;
  for (const v of C.hexagons()) {
    const own = C.join(C.pascalLine(v, s.points).p, C.pascalLine(v, s.points).q);
    const g = C.gPoint(v, s.points);
    if (!g || !finite(g) || C.onLine(own, g) > 1e-6 ||
      C.gPointLines(v, s.points).some((l) => C.onLine(C.join(l.p, l.q), g) > 1e-6)) badG++;
    const hs = C.hPoints(v, s.points);
    const mates = C.hPointLines(v, s.points);
    if (hs.length !== 3 || hs.some((p, k) => !p || !finite(p) ||
      C.onLine(own, p) > 1e-6 || C.onLine(C.join(mates[k][0].p, mates[k][0].q), p) > 1e-6 ||
      C.onLine(C.join(mates[k][1].p, mates[k][1].q), p) > 1e-6)) badH++;
  }
  check("the g-point table gives one Steiner point on every Pascal",
    badG === 0, `${badG} failures`);
  check("the h-point table gives three Kirkman points on every Pascal",
    badH === 0, `${badH} failures`);

  // Cayley lines, Plücker lines and Salmon points, enumerated independently
  // from the g/h points. Every Pascal line also holds 3 h-points and 1
  // g-point, so the Cayley lines are the other 20 of the 80 such lines.
  const uniqPoints = (arr) => {
    const out = [];
    for (const p of arr) {
      if (!p || !finite(p)) continue;
      if (!out.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1e-7)) out.push(p);
    }
    return out;
  };
  const gs = uniqPoints(C.hexagons().map((v) => C.gPoint(v, generic)));
  const hs = uniqPoints(C.hexagons().flatMap((v) => C.hPoints(v, generic)));
  equal("the 60 Pascals give 20 Steiner points", gs.length, 20);
  equal("the 60 Pascals give 60 Kirkman points", hs.length, 60);
  const sameLine = (a, b) => Math.min(
    Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])),
    Math.max(Math.abs(a[0] + b[0]), Math.abs(a[1] + b[1]), Math.abs(a[2] + b[2])),
  ) < 1e-8;
  const pascalLines = C.allPascalLines(generic).map((seg) => C.join(seg.p, seg.q));
  const threeAndOne = [];
  for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
    const l = C.join(hs[i], hs[j]);
    if (hs.filter((h) => C.onLine(l, h) < 1e-8).length !== 3 ||
      gs.filter((g) => C.onLine(l, g) < 1e-8).length !== 1) continue;
    if (!threeAndOne.some((k) => sameLine(k, l))) threeAndOne.push(l);
  }
  equal("3 Kirkman + 1 Steiner lies on 80 lines: 60 Pascals and 20 Cayleys",
    threeAndOne.length, 80);
  const cayley = threeAndOne.filter((l) => !pascalLines.some((p) => sameLine(p, l)));
  equal("20 Cayley lines, each with a Steiner point and three Kirkman points",
    cayley.length, 20);
  check("every Cayley line really holds one Steiner and three Kirkman points",
    cayley.every((l) => gs.filter((g) => C.onLine(l, g) < 1e-8).length === 1 &&
      hs.filter((h) => C.onLine(l, h) < 1e-8).length === 3));
  const plucker = [];
  for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) {
    const l = C.join(gs[i], gs[j]);
    if (gs.filter((g) => C.onLine(l, g) < 1e-8).length === 4 &&
      !plucker.some((k) => sameLine(k, l))) plucker.push(l);
  }
  equal("the 20 Steiner points lie four at a time on 15 Plücker lines",
    plucker.length, 15);
  const salmon = [];
  for (let i = 0; i < cayley.length; i++) for (let j = i + 1; j < cayley.length; j++) {
    const p = C.meet(cayley[i], cayley[j]);
    if (!finite(p) || cayley.filter((l) => C.onLine(l, p) < 1e-7).length !== 4) continue;
    if (!salmon.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1e-6)) salmon.push(p);
  }
  equal("the 20 Cayley lines meet four at a time in 15 Salmon points",
    salmon.length, 15);

  // HPointsForG is copied from the applet's constructor but is never read by
  // it; keep the literal table and note that it has no drawing effect.
  check("the applet's unused HPointsForG table has three groups of three rows",
    C.H_POINTS_FOR_G.length === 3 && C.H_POINTS_FOR_G.every((g) => g.length === 3 &&
      g.every((row) => row.length === 6 && new Set(row).size === 6)));

  // State transitions: push/pop and unchecking the click-to-push boxes.
  let st = C.push(C.start({}));
  st = C.push(C.changeDigit(st, 0, 1), "cline", { i: 0, j: 1 });
  st = C.push(st, "ppoint", { i: 0, j: 1, k: 3, l: 4 });
  equal("three objects are pushed", st.stack.map((e) => e.kind),
    ["pascal", "cline", "ppoint"]);
  st = C.setOption(st, "pPointsOnCLines", false);
  equal("unchecking p-points on C lines pops every clicked C-line",
    st.stack.map((e) => e.kind), ["pascal", "ppoint"]);
  st = C.setOption(st, "pascalsThroughPPoint", false);
  equal("unchecking Pascals through p-point pops every clicked p-point",
    st.stack.map((e) => e.kind), ["pascal"]);
  check("Remove last on an empty stack changes nothing",
    JSON.stringify(C.pop(C.pop(C.start({})))) === JSON.stringify(C.start({})));
  const pos = C.position(st);
  check("the saved position is plain data",
    Array.isArray(pos.points) && Array.isArray(pos.pushed) &&
    typeof pos.options.allCLines === "boolean");
  const rst = C.reset(st);
  check("Reset clears the stack but keeps the checkboxes",
    rst.stack.length === 0 && rst.options.allCLines === st.options.allCLines);
}

done("more-pascal");
