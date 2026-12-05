#!/usr/bin/env node
"use strict";

/*
 * Logic test for simple-pascal/simple-pascal-core.js.
 *
 *   node porting/check-simple-pascal.mjs
 *
 * Section 1 is a SECOND transcription of SimplePascalCanvas.Compute() and its
 * helpers (GeoSDoub.Intersect, FindCircumcenter/GetCircle, IntersectX/Y and
 * Other) straight from the bytecode, written in a different style from the
 * core. It is compared with the core over an exhaustive grid of hexagon
 * angles plus random positions. The applet spells "no value" as a DoubPoint
 * with NaN coordinates (its Intersect methods) while the core uses null, so the
 * comparison normalises both to one sentinel; the applet itself treats NaN as
 * absent (Compute() tests Double.isNaN), so this is not a loose comparison.
 * Section 2 checks every claim on the page: Pascal collinearity, points at
 * infinity for parallel sides and the parahexagon, the added circle, the two
 * angle chains, the parallel/similar triangles and their perspective centre.
 * Two of the page's "always" claims are not literally true in the applet's own
 * arithmetic (a naive "Other" crossing test can collapse a B point onto a
 * vertex), so those checks assert what is actually true and count the rare
 * exceptions. Section 3 checks the controls and the illustration's "done"
 * state.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("simple-pascal/simple-pascal-core.js", "SimplePascalCore");
const rand = rng(20261204);
const mod = (k, n) => ((k % n) + n) % n;
const TAU = 2 * Math.PI;
const near = (a, b, eps = 1e-6) =>
  a === b || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b)));
const nearPoint = (p, q, eps = 1e-6) =>
  p === q || (!!p && !!q && near(p.x, q.x, eps) && near(p.y, q.y, eps));
const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
const collinear = (p, q, r, tol = 1e-7) => {
  const scale = Math.max(dist(p, q), dist(q, r), dist(r, p), 1);
  return Math.abs(cross(p, q, r)) <= tol * scale;
};

/* Angles used for the exhaustive comparison: all 720 orders of six distinct
   vertices, for each of two different six-angle grids (1440 distinct
   hexagons in all). A permutation is a different hexagon, not a different
   angle set, so every relative position of the three opposite-side pairs is
   tried. The second grid's values are chosen so no pair is exactly antipodal
   and none of the 1440 hexagons is skipped as degenerate. */
const GRID_A = [0, 0.4, -0.9, 2.1, -2.4, 3.1];
const GRID_B = [0.3, -0.5, 1.1, -1.7, 2.6, -2.9];
const permute = (list) => {
  if (list.length <= 1) return [list];
  return list.flatMap((v, i) => permute(list.slice(0, i).concat(list.slice(i + 1)))
    .map((rest) => [v].concat(rest)));
};
const gridTuples = permute(GRID_A).concat(permute(GRID_B));
const randomTuple = () => Array.from({ length: 6 }, () => (rand() - 0.5) * TAU);
const stateFor = (angles, options) => C.start(Object.assign({ angles }, options));

/* The applet's Other(pair, known) returns the "other" circle-line crossing
   only when that crossing is more than one pixel from the known vertex (its
   own `< 1` cutoff). When an added circle meets a side almost tangentially the
   two crossings are within one pixel and Other() can hand back the known
   vertex itself: the B point collapses and the picture degenerates. A picture
   is well-formed when both B points are genuine, well-separated crossings. */
const wellFormed = (g, s, k) =>
  !!g.B[k][0] && !!g.B[k][1] &&
  dist(g.B[k][0], s.A[mod(k + 1, 6)]) > 1 &&
  dist(g.B[k][1], s.A[mod(k + 4, 6)]) > 1;

/* ----------------------------------------------------------------------------
 * 1. Independent transcription of the applet's own methods.
 * -------------------------------------------------------------------------- */

/* GeoSDoub.Intersect: four line equations of the form
   (y0-y1)x + (x1-x0)y + (x0*y1-y0*x1) = 0, solved by Cramer's rule. The
   applet declares a crossing at infinity when |determinant| < 1. */
function bytecodeIntersect(p0, p1, p2, p3) {
  const aa = p0.y - p1.y, bb = p1.x - p0.x, cc = p0.x * p1.y - p0.y * p1.x;
  const dd = p2.y - p3.y, ee = p3.x - p2.x, ff = p2.x * p3.y - p2.y * p3.x;
  const det = aa * ee - dd * bb;
  if (!(Math.abs(det) >= 1)) return { x: NaN, y: NaN };
  return { x: (bb * ff - ee * cc) / det, y: (cc * dd - ff * aa) / det };
}

/* GetCircle(A,B,P): FindCircumcenter from two offset perpendicular bisectors,
   then the mean of the distances from that centre to the three points. */
function bytecodeCircle(a, b, c) {
  const mid1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const mid2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
  const ray1 = { x: mid1.x + b.y - a.y, y: mid1.y - (b.x - a.x) };
  const ray2 = { x: mid2.x + c.y - b.y, y: mid2.y - (c.x - b.x) };
  const o = bytecodeIntersect(mid1, ray1, mid2, ray2);
  return {
    center: o,
    radius: (Math.hypot(o.x - a.x, o.y - a.y) +
             Math.hypot(o.x - b.x, o.y - b.y) +
             Math.hypot(o.x - c.x, o.y - c.y)) / 3,
  };
}

/* GeoSDoub.Intersect(DoubCircle, DoubLine): when the line is steep it is
   written x = m*y + q (IntersectX); otherwise y = m*x + q (IntersectY). */
function bytecodeCircleLine(circle, p, q) {
  const dx = p.x - q.x, dy = p.y - q.y;
  const roots = [];
  if (Math.abs(dy) > 1) {
    const m = dx / dy, intercept = q.x - m * q.y;
    const big = 1 + m * m;
    const lin = 2 * (m * (intercept - circle.center.x) - circle.center.y);
    const con = (intercept - circle.center.x) ** 2 + circle.center.y ** 2 - circle.radius ** 2;
    const disc = lin * lin - 4 * big * con;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    roots.push((-lin + root) / (2 * big), (-lin - root) / (2 * big));
    return roots.map((t) => ({ x: m * t + intercept, y: t }));
  }
  if (Math.abs(dx) > 1) {
    const m = dy / dx, intercept = q.y - m * q.x;
    const big = 1 + m * m;
    const lin = 2 * (m * (intercept - circle.center.y) - circle.center.x);
    const con = circle.center.x ** 2 + (intercept - circle.center.y) ** 2 - circle.radius ** 2;
    const disc = lin * lin - 4 * big * con;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    roots.push((-lin + root) / (2 * big), (-lin - root) / (2 * big));
    return roots.map((t) => ({ x: t, y: m * t + intercept }));
  }
  return null;
}

/* The applet's Other(pair, known): candidates[0] is discarded only when it is
   within one pixel of the vertex that is already on the circle. */
function bytecodeOther(pair, known) {
  if (pair === null || pair === undefined) return null;
  if (Math.hypot(pair[0].x - known.x, pair[0].y - known.y) < 1) return pair[1] || null;
  return pair[0];
}

/** A literal Compute() using only the bytecode helpers above. */
function bytecodeCompute(A) {
  const P = [
    bytecodeIntersect(A[0], A[1], A[3], A[4]),
    bytecodeIntersect(A[1], A[2], A[4], A[5]),
    bytecodeIntersect(A[2], A[3], A[5], A[0]),
  ];
  const circles = [], B = [];
  for (let k = 0; k < 3; k++) {
    circles[k] = bytecodeCircle(A[mod(k + 1, 6)], A[mod(k + 4, 6)], P[mod(k + 1, 3)]);
    B[k] = [
      bytecodeOther(bytecodeCircleLine(circles[k], A[k], A[mod(k + 1, 6)]), A[mod(k + 1, 6)]),
      bytecodeOther(bytecodeCircleLine(circles[k], A[mod(k + 3, 6)], A[mod(k + 4, 6)]), A[mod(k + 4, 6)]),
    ];
  }
  return { P, circles, B };
}

{
  /* The applet writes "no value" as a DoubPoint whose coordinates are NaN;
     the core writes null. The applet's own Compute() discards such points
     (Double.isNaN), so they mean exactly the same thing. Normalise both to a
     single "no finite value" sentinel before comparing: the two independent
     transcriptions must agree on every finite number AND on which cases have
     no finite value at all. */
  const norm = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.y)) ? p : null;
  const normRadius = (v) => Number.isFinite(v) ? v : null;
  let badP = 0, badCircle = 0, badB = 0, n = 0, degenerateAgree = 0, degenerateCore = 0;
  const allCases = gridTuples.map((a) => ["grid", a]).concat(
    Array.from({ length: 1800 }, () => ["random", randomTuple()])
  );
  for (const [, angles] of allCases) {
    const g = C.compute(stateFor(angles));
    const r = bytecodeCompute(stateFor(angles).A);
    n++;
    for (let k = 0; k < 3; k++) {
      if (!nearPoint(norm(g.P[k]), norm(r.P[k]))) badP++;
      const gc = norm(g.centers[k]), rc = norm(r.circles[k].center);
      if (!nearPoint(gc, rc) ||
          !near(normRadius(g.circles[k] ? g.circles[k].radius : null),
                normRadius(r.circles[k].radius))) badCircle++;
      if ((gc === null) === (rc === null)) degenerateAgree++;
      if (gc === null) degenerateCore++;
      for (let j = 0; j < 2; j++) {
        if (!nearPoint(norm(g.B[k][j]), norm(r.B[k][j]))) badB++;
      }
    }
  }
  check("the exhaustive grid has many distinct hexagons", gridTuples.length > 1000, `${gridTuples.length}`);
  check("the core and bytecode agree on all P points", badP === 0, `${badP} of ${3 * n} wrong`);
  check("the core and bytecode agree on all added circles", badCircle === 0, `${badCircle} of ${3 * n} wrong`);
  check("the core and bytecode agree on all B points", badB === 0, `${badB} of ${6 * n} wrong`);
  check("the core and bytecode agree on which cases have no finite circle", degenerateAgree === 3 * n, `${degenerateAgree} of ${3 * n}`);
  check("some cases really are degenerate (no added circle at all)", degenerateCore > 0, `${degenerateCore}`);
}

/* ----------------------------------------------------------------------------
 * 2. Every claim on the cut-the-knot page.
 * -------------------------------------------------------------------------- */

{
  let bad = 0, tested = 0, skipped = 0;
  for (const angles of gridTuples) {
    const g = C.compute(stateFor(angles));
    if (!g.finite || g.span > 1e5) { skipped++; continue; }
    tested++;
    if (!g.collinear) bad++;
  }
  check("enough non-degenerate hexagons were tested for Pascal", tested > 1000, `${tested}, skipped ${skipped}`);
  check("P0, P1 and P2 are always collinear on a circle", bad === 0, `${bad} of ${tested} wrong`);

  let randomBad = 0, randomN = 0;
  for (let i = 0; i < 3000; i++) {
    const g = C.compute(stateFor(randomTuple()));
    if (!g.finite || g.span > 1e5) continue;
    randomN++;
    if (!collinear(g.P[0], g.P[1], g.P[2], 1e-6)) randomBad++;
  }
  check("random hexagons also satisfy Pascal", randomN > 2000 && randomBad === 0, `${randomBad} of ${randomN}`);
}

{
  /* A single parallel pair: A3 and A4 are the antipodes of A0 and A1. */
  const angles = [0.2, 1.4, 2.6, 0.2 + Math.PI, 1.4 + Math.PI, 4.1];
  const g = C.compute(stateFor(angles));
  check("parallel opposite sides give no finite P0", g.P[0] === null);
  check("the other two Pascal points stay finite", !!g.P[1] && !!g.P[2]);
  const text = C.describe(stateFor(angles));
  check("the status mentions the point at infinity", text.includes("infinity"));

  /* Let the parallel pair nearly happen: the far intersection escapes along
     the Pascal line determined by the other two points. */
  const eps = 1e-3;
  const nearParallel = [0.2, 1.4, 2.6, 0.2 + Math.PI, 1.4 + Math.PI + eps, 4.1];
  const h = C.compute(stateFor(nearParallel));
  const deviation = h.finite ? Math.abs(cross(h.P[0], h.P[1], h.P[2])) / h.span : Infinity;
  check("a near-parallel crossing recedes along the Pascal line", deviation < 1e-3, `${deviation}`);
}

{
  /* The parahexagon: a_k+3 = a_k + PI makes all three side pairs parallel. */
  const angles = [0, 1, 2, Math.PI, 1 + Math.PI, 2 + Math.PI];
  const g = C.compute(stateFor(angles));
  check("parahexagon: all three Pascal points are at infinity", g.P.every((p) => p === null));
  check("parahexagon: no added circle can be drawn", g.circles.every((c) => c === null));
  check("parahexagon: all B points are absent", g.B.every((b) => b.every((p) => p === null)));
}

{
  /* The added circle through A(k+1), A(k+4), P(k+1) is a real circumcircle. */
  let bad = 0, n = 0;
  for (const angles of gridTuples) {
    const s = stateFor(angles), g = C.compute(s);
    for (let k = 0; k < 3; k++) {
      const circle = g.circles[k];
      if (!circle || !Number.isFinite(circle.radius)) continue;
      n++;
      const trio = [s.A[mod(k + 1, 6)], s.A[mod(k + 4, 6)], g.P[mod(k + 1, 3)]];
      const radii = trio.map((p) => dist(p, circle.center));
      if (radii.some((r) => Math.abs(r - circle.radius) > 1e-6 * Math.max(1, circle.radius))) bad++;
    }
  }
  check("added circles were exercised", n > 1000, `${n}`);
  check("each added circle passes through its three points", bad === 0, `${bad} of ${n}`);
}

{
  const s = C.start({});
  const g = C.compute(s);
  const chain = g.chain;
  check("the default picture has all five listed angles", chain.every((a) => a !== null));
  check("B0B1A4 = B0P1A4 = B0A1A4 = A4A5P2 = A0A3A4", chain.every((a) => near(a, chain[0], 1e-6)),
        chain.map((a) => C.deg(a).toFixed(2)).join(", "));

  /* The page says the two sequences of angles are ALWAYS equal, or else
     "complementary to such". The angles that really occur add to 180 degrees,
     i.e. they are supplementary, not complementary. More importantly the
     "always" is false in the applet's own arithmetic: Other() can collapse a
     B point onto the known vertex in a near-tangent picture, and then the
     listed angles are no longer equal or supplementary. What is actually true:
     both sequences are equal or supplementary in EVERY well-formed picture,
     and the exceptions are exactly the collapsed-crossing ones. Assert that,
     and count the exceptions instead of pretending they never happen. */
  let bad = 0, n = 0, supp = 0, degenerate = 0;
  for (let i = 0; i < 1200; i++) {
    for (let k = 0; k < 3; k++) {
      const st = stateFor(randomTuple(), { index: k });
      const h = C.compute(st);
      if (h.chain.some((a) => a === null)) continue;
      if (!wellFormed(h, st, k)) { degenerate++; continue; }
      n++;
      if (h.chain.some((a) => Math.abs(a - h.chain[0]) > 1e-5)) supp++;
      if (h.chain.some((a) => !near(a, h.chain[0], 1e-6) && !near(a, Math.PI - h.chain[0], 1e-6))) bad++;
      const other = h.chain2.filter((a) => a !== null);
      if (other.some((a) => !near(a, other[0], 1e-6) && !near(a, Math.PI - other[0], 1e-6))) bad++;
    }
  }
  check("well-formed angle chains were exercised", n > 2500, `${n}`);
  check("both sequences agree or are supplementary in every well-formed picture", bad === 0, `${bad} of ${n}`);
  check("some well-formed cases use supplementary angles", supp > 0, `${supp}`);
  check("Other() collapses a crossing in some near-tangent pictures", degenerate > 0, `${degenerate}`);
}

{
  /* The page says the two triangles ALWAYS "have parallel sides, are similar
     and [are] perspective at P(k)". In exact geometry this is the theorem; in
     the applet's arithmetic the parallel sides (and hence the similarity) hold
     in every well-formed picture but fail in the rare near-tangent ones where
     Other() collapses a crossing. The perspective-centre claim does hold in
     every picture, degenerate ones included. Assert all three truths. */
  let parallelBad = 0, perspectiveBad = 0, n = 0, degenerate = 0;
  for (let i = 0; i < 900; i++) {
    const angles = randomTuple(), s = stateFor(angles);
    const g = C.compute(s);
    if (!g.finite || g.P.some((p) => !p)) continue;
    for (let k = 0; k < 3; k++) {
      if (g.B[k].some((p) => !p)) continue;
      const i0 = k, i3 = mod(k + 3, 6);
      const Pk = g.P[k];
      if (!collinear(s.A[i0], g.B[k][0], Pk) ||
          !collinear(s.A[i3], g.B[k][1], Pk) ||
          !collinear(g.P[mod(k + 1, 3)], g.P[mod(k + 2, 3)], Pk)) perspectiveBad++;
      if (!wellFormed(g, s, k)) { degenerate++; continue; }
      n++;
      for (const err of g.parallels[k]) {
        if (err === null || err > 1e-6) parallelBad++;
      }
    }
  }
  check("well-formed triangle comparisons were exercised", n > 1500, `${n}`);
  check("the two triangles have three pairs of parallel sides in every well-formed picture", parallelBad === 0, `${parallelBad} of ${3 * n}`);
  check("the triangles are perspective at P(k) in every picture", perspectiveBad === 0, `${perspectiveBad} of ${n + degenerate}`);
  check("near-tangent pictures were counted and set aside", degenerate > 0, `${degenerate}`);
}

/* ----------------------------------------------------------------------------
 * 3. Controls, position data and the illustration's finished state.
 * -------------------------------------------------------------------------- */

{
  const s = C.start({});
  equal("the base circle starts where the applet puts it", s.center, { x: 190, y: 160 });
  check("the base circle cannot be resized", s.radius === 64);
  check("there are six vertices", s.A.length === 6);
  check("every vertex is on the base circle", s.A.every((p) => near(dist(p, s.center), s.radius, 1e-9)));
  check("the first case is selected", s.index === 0);
  check("names and angles are off by default", !s.showNames && !s.showAngles);
  check("a fresh illustration has no result", C.result(s) === null);
  check("the default case satisfies Pascal", C.compute(s).collinear);
  check("the default status names the case", C.describe(s).startsWith("Case 0:"));
}

{
  const s = C.start({});
  const moved = C.movePoint(s, 2, { x: 400, y: 40 });
  check("a dragged vertex stays on the circle", near(dist(moved.A[2], moved.center), s.radius, 1e-9));
  check("only the dragged vertex changes", moved.A.every((p, i) => i === 2 || nearPoint(p, s.A[i])));
  check("dragging a vertex is not a change of centre", nearPoint(moved.center, s.center));
  check("the original position is untouched", nearPoint(s.A[2], C.start({}).A[2]));
  check("an unknown vertex is ignored", C.movePoint(s, 9, { x: 0, y: 0 }) === s);
  check("a vertex dragged to the centre keeps its old direction",
        nearPoint(C.movePoint(s, 0, s.center).A[0], s.A[0]));

  const shifted = C.moveCenter(s, { x: 300, y: 100 });
  check("the base circle follows the drag", nearPoint(shifted.center, { x: 300, y: 100 }));
  check("moving the circle translates all six vertices",
        shifted.A.every((p, i) => near(p.x - s.A[i].x, 110) && near(p.y - s.A[i].y, -60)));
  check("moving the circle preserves the picture", C.compute(shifted).collinear);
  const clamped = C.moveCenter(s, { x: -500, y: 900 });
  check("the centre is clamped inside the board",
        clamped.center.x >= s.radius + 8 && clamped.center.y <= C.HEIGHT - s.radius - 8);
  check("a null drag is ignored", C.moveCenter(s, null) === s);
}

{
  let s = C.start({});
  // `seen` is an array of booleans, so compare it as such (joining booleans
  // with "" would spell "falsetruefalse", not "010").
  equal("case 1 marks only case 1 as seen", C.setIndex(s, 1).seen, [false, true, false]);
  check("an unknown case is ignored", C.setIndex(s, 7) === s);
  s = C.setIndex(C.setIndex(C.setIndex(s, 0), 1), 2);
  check("viewing all cases is not enough on its own", C.result(s) === null);
  s = C.movePoint(s, 4, { x: 240, y: 100 });
  check("exploring all three cases after a drag finishes", C.result(s) === "done");
  check("every case stays marked after a drag", s.seen.every(Boolean));
  const changed = C.toggle(s, "showAngles");
  check("the angles checkbox flips only angles", changed.showAngles && !changed.showNames);
  check("an unknown checkbox is ignored", C.toggle(s, "nope") === s);
  const fresh = C.reset(changed);
  check("reset returns to the starting hexagon", fresh.A.every((p, i) => nearPoint(p, C.start({}).A[i])));
  check("reset clears exploration", C.result(fresh) === null && fresh.seen.every((v) => !v));
  check("reset keeps the display options", fresh.showAngles && !fresh.showNames);
  check("the finished status says what the picture shows", C.describe(s).includes("lie on one straight line"));
}

done("simple-pascal");
