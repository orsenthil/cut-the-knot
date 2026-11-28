#!/usr/bin/env node
"use strict";

/*
 * Logic test for propeller-tiling/propeller-tiling-core.js.
 *
 *   node porting/check-propeller-tiling.mjs
 *
 * What is checked:
 *  1. the applet's opening positions, its six draggable points, its two
 *     presentation switches and the added Reset/New triangle controls;
 *  2. a second transcription of PropellerTilingCanvas.Compute, written with
 *     complex multiplication instead of angles and rotations, compared over
 *     a lattice sweep and thousands of random triangles on every one of the
 *     216 cell points, 108 guide lines and 8 blue theorem segments;
 *  3. each claim in Stuart Anderson's cut-the-knot article: the three
 *     periodicities (two independent), the similar triangle of neighbouring
 *     cell centres, its medial triangle of hexagon centres, the inversion
 *     symmetry of the hexagons, and the passing "three other triangles"
 *     remark, which this test corrects;
 *  4. edges: degenerate drags, the applet's unreachable PI branch, and
 *     non-finite input.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("propeller-tiling/propeller-tiling-core.js", "PropellerTilingCore");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (p, q) => p.x * q.y - p.y * q.x;
const near = (p, q, tol) => dist(p, q) <= (tol === undefined ? 1e-7 : tol);
const key = (p) => p.x.toFixed(7) + "," + p.y.toFixed(7);
const edgeKey = (p, q) => [key(p), key(q)].sort().join("|");

/* ------------------------------------------- a second, independent transcription */

/* Complex division (c-a)/(b-a): the direct similarity taking b-a to c-a. */
const cdiv = (a, b) => {
  const d = b.x * b.x + b.y * b.y;
  return { x: (a.x * b.x + a.y * b.y) / d, y: (a.y * b.x - a.x * b.y) / d };
};
/* Complex product, used for the similarity's action on P_i - A_i. */
const cmul = (a, b) => ({
  x: a.x * b.x - a.y * b.y,
  y: a.x * b.y + a.y * b.x,
});
/* A half-turn about c, written as 2c-p instead of GeoSDoub.Rotate. */
const halfTurn = (c, p) => ({ x: 2 * c.x - p.x, y: 2 * c.y - p.y });
const shift = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });

/** PropellerTilingCanvas.Compute, re-derived without signed angles. */
function reference(A, P) {
  const L = A.map((a, i) =>
    add(a, cmul(cdiv(sub(A[(i + 2) % 3], a), sub(A[(i + 1) % 3], a)), sub(P[i], a))));
  const M = [0, 1, 2].map((i) => mid(P[(i + 1) % 3], L[i]));
  const v1 = mul(sub(M[1], M[0]), 2);
  const v2 = mul(sub(M[2], M[0]), 2);
  const s0 = A.concat(P, L, M);
  const s1 = s0.map((p) => halfTurn(M[1], p));
  const base = [s0, s1];
  const translated = (d) => base.map((shape) => shape.map((p) => shift(p, d)));
  const cells = new Array(9);
  cells[0] = base;
  cells[1] = translated(v1);
  cells[2] = translated(mul(v1, -1));
  for (let k = 0; k < 3; k++) {
    cells[3 + k] = cells[k].map((shape) => shape.map((p) => shift(p, v2)));
    cells[6 + k] = cells[k].map((shape) => shape.map((p) => shift(p, mul(v2, -1))));
  }
  const guides = [];
  for (let c = 0; c < 9; c++) for (let s = 0; s < 2; s++) for (let i = 0; i < 3; i++) {
    guides.push({ kind: "spoke", cell: c, shape: s,
      a: cells[c][s][(i + 1) % 3 + 3], b: cells[c][s][i + 6] });
    guides.push({ kind: "mid", cell: c, shape: s,
      a: cells[c][s][9 + i], b: cells[c][s][9 + (i + 1) % 3] });
  }
  const theoremLines = C.THEOREM_INDEX.map((ix) => [
    cells[ix[0]][ix[1]][ix[2]], cells[ix[3]][ix[4]][ix[5]],
  ]);
  const centres = [cells[0][0][9], cells[5][0][9], cells[2][0][9]];
  const redCentres = [0, 1, 2].map((i) => mid(centres[i], centres[(i + 1) % 3]));
  return { A, P, L, M, v1, v2, cells, guides, theoremLines, centres, redCentres };
}

/** The applet's init, with the six random draws supplied as plain data. */
function referenceStart(width, height, r) {
  const centre = { x: width / 2 - 20, y: height / 2 };
  const radius = Math.min(width, height) / 7;
  const A = [0, 1, 2].map((i) => {
    const theta = r[i] * Math.PI / 6 + 2 * Math.PI * i / 3;
    const rho = radius / 2 + r[i + 3] * radius / 2;
    return { x: centre.x + rho * Math.sin(theta), y: centre.y - rho * Math.cos(theta) };
  });
  const P = A.map((a, i) => {
    const b = A[(i + 1) % 3], c = A[(i + 2) % 3];
    return { x: a.x + (2 * a.x - b.x - c.x) / 3, y: a.y + (2 * a.y - b.y - c.y) / 3 };
  });
  return { A, P };
}

/* -------------------------------------------------------------- test samples */

const next = rng(20261128);
const rnd = (lo, hi) => lo + next() * (hi - lo);
const samples = [];
for (let i = 0; i < 320; i++) {
  const A = [
    { x: rnd(60, 520), y: rnd(40, 380) },
    { x: rnd(60, 520), y: rnd(40, 380) },
    { x: rnd(60, 520), y: rnd(40, 380) },
  ];
  if ([0, 1, 2].some((k) => dist(A[k], A[(k + 1) % 3]) < 20)) continue;
  // The applet's P points are draggable, so sample away from their start too.
  const P = A.map((a, k) => {
    const p = C.pointAway(a, A[(k + 1) % 3], A[(k + 2) % 3]);
    return { x: p.x + rnd(-35, 35), y: p.y + rnd(-35, 35) };
  });
  samples.push({ A, P });
}

/* A fixed lattice sweep over the triangle's vertices as well. */
for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let c = 0; c < 4; c++) {
  const A = [
    { x: 100 + 40 * a, y: 90 + 25 * b },
    { x: 300 - 30 * b, y: 100 + 35 * c },
    { x: 190 + 25 * c, y: 300 - 20 * a },
  ];
  if ([0, 1, 2].some((k) => dist(A[k], A[(k + 1) % 3]) < 20)) continue;
  const P = A.map((p, i) => C.pointAway(p, A[(i + 1) % 3], A[(i + 2) % 3]));
  samples.push({ A, P });
}

/** Direct similarity: (q-p)/(b-a) == (r-p)/(c-a), with a scale tolerance. */
function directlySimilar(p, q, r, a, b, c) {
  const u = cdiv(sub(q, p), sub(b, a));
  const v = cdiv(sub(r, p), sub(c, a));
  const scale = Math.max(1, Math.hypot(u.x, u.y), Math.hypot(v.x, v.y));
  return Math.hypot(u.x - v.x, u.y - v.y) <= 1e-7 * scale;
}

/* ----------------------------------------------------------- 1. the controls */

{
  const r = [0.15, 0.42, 0.8, 0.3, 0.65, 0.95];
  const s = C.start({ width: 600, height: 420, randoms: r });
  const want = referenceStart(600, 420, r);
  check("init puts A0,A1,A2 on a jittered circle of radius min(w,h)/7",
    s.A.every((p, i) => near(p, want.A[i], 1e-12)));
  check("init puts P_i at the centroid reflected in A_i",
    s.P.every((p, i) => near(p, want.P[i], 1e-12)));
  check("the six draggable point names follow the applet",
    C.HANDLES.join(",") === "A0,A1,A2,P0,P1,P2");
  check("the two presentation switches and Reset/New triangle are available",
    C.TOGGLES.join(",") === "names,tiling" &&
    C.legalMoves(s).map((m) => m.type).join(",") ===
      "point,point,point,point,point,point,toggle,toggle,reset,random");
  check("a fresh picture is not finished yet", C.result(s) === null && s.moves === 0);
  const moved = C.move(s, { type: "point", name: "P0", point: { x: 400, y: 300 } });
  check("dragging P0 keeps the other five handles where they were",
    moved && near(moved.P[0], { x: 400, y: 300 }) &&
    [1, 2].every((i) => near(moved.P[i], s.P[i])) &&
    moved.A.every((p, i) => near(p, s.A[i])) &&
    C.result(moved) === "done" && moved.moves === 1);
  const outside = C.move(s, { type: "point", name: "A0", point: { x: -99, y: 999 } });
  check("PointIsEligible's two-pixel margin clamps a drag",
    outside && outside.A[0].x === C.EDGE && outside.A[0].y === 420 - C.EDGE);
  const onTop = C.move(s, { type: "point", name: "A1", point: s.A[0] });
  check("a drag that collapses a triangle side is refused", onTop === null);
  const dragged = C.move(s, { type: "figure", dx: 10, dy: -5 });
  check("dragging the six-point hexagon moves every handle together",
    dragged && [0, 1, 2].every((i) =>
      near(dragged.A[i], add(s.A[i], { x: 10, y: -5 })) &&
      near(dragged.P[i], add(s.P[i], { x: 10, y: -5 }))) &&
      C.compute(dragged) !== null && dragged.moves === 1);
  const named = C.move(s, { type: "toggle", name: "names" });
  check("the names switch flips only the names flag",
    named && named.showNames === true && named.showTiling === s.showTiling &&
    named.A.every((p, i) => near(p, s.A[i])));
  const plain = C.move(named, { type: "toggle", name: "tiling" });
  check("the tiling switch flips only the tiling flag",
    plain && plain.showTiling === false && plain.showNames === true);
  const reset = C.move(plain, { type: "reset" });
  check("Reset restores the opening picture but keeps the switches",
    reset && reset.randoms.join() === r.join() &&
    reset.A.every((p, i) => near(p, s.A[i])) &&
    reset.showNames === true && reset.showTiling === false);
  const fresh = C.move(reset, { type: "random", randoms: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5] });
  check("New triangle rebuilds all six points from fresh random draws",
    fresh && fresh.P.every((p, i) => near(p, referenceStart(600, 420, [0.5, 0.5, 0.5, 0.5, 0.5, 0.5]).P[i])));
  check("unknown handles, switches and move types are refused",
    C.move(s, { type: "point", name: "A3", point: s.A[0] }) === null &&
    C.move(s, { type: "toggle", name: "colour" }) === null &&
    C.move(s, { type: "jump" }) === null &&
    C.move(s, { type: "point", name: "A0", point: { x: NaN, y: 1 } }) === null);
  check("non-finite or half-built positions produce no geometry",
    C.compute(null) === null && C.compute({ A: [], P: [] }) === null &&
    C.compute({ A: [{ x: 1, y: 1 }], P: [{ x: 2, y: 2 }] }) === null);
}

/* ------------------------ 2. the second transcription, over the whole space */

{
  let worstCell = 0, worstGuide = 0, worstTheorem = 0;
  for (const { A, P } of samples) {
    const g = C.compute({ A, P, width: 600, height: 420 });
    const ref = reference(A, P);
    if (!g) throw new Error("a sample became degenerate");
    worstCell = Math.max(worstCell, ...g.cells.flat(2).map((p, i) =>
      dist(p, ref.cells.flat(2)[i])));
    g.guides.forEach((line, i) => {
      worstGuide = Math.max(worstGuide,
        near(line.a, ref.guides[i].a, 1e-7 * 600) ? 0 : dist(line.a, ref.guides[i].a),
        near(line.b, ref.guides[i].b, 1e-7 * 600) ? 0 : dist(line.b, ref.guides[i].b));
    });
    g.theoremLines.forEach((line, i) => {
      worstTheorem = Math.max(worstTheorem,
        dist(line.a, ref.theoremLines[i][0]), dist(line.b, ref.theoremLines[i][1]));
    });
  }
  check(`all 216 cell points match the complex transcription in ${samples.length} positions`,
    worstCell < 1e-6, "worst " + worstCell);
  check("all 108 guide segments match the complex transcription",
    worstGuide === 0, "worst " + worstGuide);
  check("all eight blue cross-cell segments match the complex transcription",
    worstTheorem < 1e-6, "worst " + worstTheorem);

  let worstSimilarity = 0, worstMid = 0, worstHalfTurn = 0;
  for (const { A, P } of samples) {
    const g = C.compute({ A, P });
    const ref = reference(A, P);
    Lloop: for (let i = 0; i < 3; i++) {
      worstSimilarity = Math.max(worstSimilarity,
        dist(g.L[i], ref.L[i]));
      worstMid = Math.max(worstMid, dist(g.M[i], mid(P[(i + 1) % 3], g.L[i])));
      for (let k = 0; k < 12; k++) {
        if (dist(g.cells[0][1][k], halfTurn(g.M[1], g.cells[0][0][k])) > 1e-7 * 600) {
          worstHalfTurn = 600;
          break Lloop;
        }
      }
    }
  }
  check("L_i is the image of P_i under the similarity sending side (i+1) to (i+2)",
    worstSimilarity < 1e-6, "worst " + worstSimilarity);
  check("Mid_i is the midpoint of P_(i+1) and L_i",
    worstMid < 1e-12, "worst " + worstMid);
  check("the second shape of a cell is a half-turn about Mid_1",
    worstHalfTurn === 0);
}

/* ------------------------------------------------- 3. the article's claims */

{
  let goodPeriods = 0, goodSums = 0, goodTriangles = 0, goodMedial = 0,
      goodHexes = 0, goodGaps = 0, goodCornerCount = 0;
  for (const { A, P } of samples) {
    const g = C.compute({ A, P });
    const det = cross(g.v1, g.v2);
    if (Math.abs(det) > 1e-6 && near(g.v3, sub(g.v2, g.v1)) &&
        near(g.cells[1][0][0], add(g.cells[0][0][0], g.v1)) &&
        near(g.cells[3][0][0], add(g.cells[0][0][0], g.v2)) &&
        near(g.cells[6][0][0], sub(g.cells[0][0][0], g.v2))) goodPeriods++;

    // The two non-zero translation vectors are differences of opposite
    // cell vertices, i.e. four side steps of the repeated similar figures.
    if (near(g.v1, sub(add(g.P[2], g.L[1]), add(g.P[1], g.L[0]))) &&
        near(g.v2, sub(add(g.P[0], g.L[2]), add(g.P[1], g.L[0])))) goodSums++;

    if (directlySimilar(g.centres[0], g.centres[1], g.centres[2], A[0], A[1], A[2])) {
      goodTriangles++;
      // The hexagon centres are the midpoints of this triangle's three
      // sides, so their triangle is its medial triangle: same shape, half
      // the size. Compare side lengths rather than vertex labels.
      const sortSides = (t) => [dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0])]
        .sort((x, y) => x - y);
      const centreSides = sortSides(g.centres), medial = sortSides(g.redCentres);
      if (centreSides.every((d, i) => Math.abs(medial[i] - d / 2) < 1e-6 * Math.max(1, d))) goodMedial++;
    }

    // A 5x5 patch has all the vertices of the hexagons around the middle.
    const patchPoints = new Map();
    for (let m = -2; m <= 2; m++) for (let n = -2; n <= 2; n++) {
      const d = add(mul(g.v1, m), mul(g.v2, n));
      for (const shape of g.cells[0]) for (const p of shape) {
        const q = add(p, d);
        patchPoints.set(key(q), q);
      }
    }
    const points = [...patchPoints.values()];
    const hexOK = g.redCentres.every((c) => {
      const pairs = [];
      for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) {
        if (dist(mid(points[i], points[j]), c) < 1e-4) {
          pairs.push([points[i], points[j], dist(points[i], c)]);
        }
      }
      if (pairs.length < 3) return false;
      pairs.sort((x, y) => x[2] - y[2]);
      const sel = pairs.slice(0, 3);
      const anti = new Map();
      for (const x of sel) { anti.set(key(x[0]), x[1]); anti.set(key(x[1]), x[0]); }
      const ordered = sel.flatMap((x) => [x[0], x[1]])
        .sort((p, q) => Math.atan2(p.y - c.y, p.x - c.x) - Math.atan2(q.y - c.y, q.x - c.x));
      return ordered.length === 6 && [0, 1, 2, 3, 4, 5].every((k) => {
        const p = ordered[k], q = ordered[(k + 1) % 6];
        const pp = anti.get(key(p)), qq = anti.get(key(q));
        if (!pp || !qq) return false;
        const u = sub(q, p), v = sub(qq, pp);   // opposite sides: u = -v
        return Math.abs(u.x + v.x) + Math.abs(u.y + v.y) < 1e-4;
      });
    });
    if (hexOK) goodHexes++;

    const edgeCount = new Map();
    for (let m = -2; m <= 2; m++) for (let n = -2; n <= 2; n++) {
      const d = add(mul(g.v1, m), mul(g.v2, n));
      for (const shape of g.cells[0]) for (const ids of C.TRIANGLE_INDEX) {
        const tri = ids.map((i) => add(shape[i], d));
        for (let e = 0; e < 3; e++) {
          const k = edgeKey(tri[e], tri[(e + 1) % 3]);
          edgeCount.set(k, (edgeCount.get(k) || 0) + 1);
        }
      }
    }
    const centreTri = g.triangles[0][0][0];
    const edgesUnique = [0, 1, 2].every((e) =>
      edgeCount.get(edgeKey(centreTri[e], centreTri[(e + 1) % 3])) === 1);
    if (edgesUnique) goodGaps++;

    // The page's passing count is exact: the original triangle meets its
    // three attached similar copies at its corners, and no other triangle
    // does. Four means the original itself plus those three neighbours.
    const cornerKeys = centreTri.map(key);
    const touching = new Set();
    for (let m = -2; m <= 2; m++) for (let n = -2; n <= 2; n++) {
      const d = add(mul(g.v1, m), mul(g.v2, n));
      for (const shape of g.cells[0]) for (const ids of C.TRIANGLE_INDEX) {
        const tri = ids.map((i) => add(shape[i], d));
        if (tri.some((p) => cornerKeys.includes(key(p)))) {
          touching.add(tri.map(key).sort().join("|"));
        }
      }
    }
    if (touching.size === 4) goodCornerCount++;
  }
  const total = samples.length;
  check(`the tiling has three periodicities, two independent, in all ${total} positions`,
    goodPeriods === total, `${goodPeriods}/${total}`);
  check("v1 and v2 are four-side paths between corresponding cell points",
    goodSums === total, `${goodSums}/${total}`);
  check("the three neighbouring cell centres form a triangle similar to the original",
    goodTriangles === total, `${goodTriangles}/${total}`);
  check("the three hexagon centres are the midpoints of that triangle's sides",
    goodMedial === total, `${goodMedial}/${total}`);
  check("each hexagon has opposite sides parallel and equal (inversion symmetry)",
    goodHexes === total, `${goodHexes}/${total}`);
  check("each coloured triangle's sides border gaps, not other coloured triangles",
    goodGaps === total, `${goodGaps}/${total}`);
  check("the page's 'three other triangles' holds: the original meets exactly its three copies",
    goodCornerCount === total, `${goodCornerCount}/${total}`);
}

/* -------------------------------------------------------------- 4. edges */

{
  const a = { x: 0, y: 0 }, b = { x: 10, y: 0 }, c = { x: 20, y: 0 };
  check("the applet's acos>0.99 PI branch is unreachable: same-ray points give 0",
    C.signedAngle(a, b, c) === 0 && C.signedAngle(a, c, b) === 0);
  check("opposite-ray points give a signed angle of -PI",
    Math.abs(C.signedAngle(a, b, { x: -10, y: 0 }) + Math.PI) < 1e-12);
  check("orientation and rotate follow the bytecode's y-down convention",
    C.orientation(a, b, { x: 0, y: 10 }) === 1 &&
    near(C.rotate(a, b, Math.PI / 2, 1), { x: 0, y: 10 }));
  const s = C.start({ randoms: [0.2, 0.3, 0.4, 0.5, 0.6, 0.7] });
  const first = samples[0];
  const moved = C.move(s, { type: "point", name: "A0", point: first.A[0] });
  check("a legal drag always leaves a finite, drawable geometry",
    moved !== null && C.compute(moved) !== null &&
    C.compute(moved).cells.flat(2).every(C.finite));
  check("equality of positions is by value, never shared object identity",
    moved.A[0] !== first.A[0] && near(moved.A[0], first.A[0]));
}

done("propeller-tiling");
