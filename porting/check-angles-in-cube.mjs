#!/usr/bin/env node
"use strict";

/*
 * Logic test for angles-in-cube/angles-in-cube-core.js.
 *
 *   node porting/check-angles-in-cube.mjs
 *
 * What is checked:
 *  - both pictures' points and segments transcribed a second time from the
 *    Reset() bytecode (single-precision floats, the 0.005 outside offset),
 *    compared with the core over 1,000 cube sizes and shifts;
 *  - the opening choices (two segments, see-through cube, the applet's
 *    turned view), every control in both directions, clamps and bad input;
 *  - the 60° page's claims over every corner triple of the cube: the three
 *    face diagonals HF = CF = CH do form an equilateral triangle, but the
 *    triangle named on the page, BCH, does not (its sides are a cube edge,
 *    a face diagonal and a body diagonal);
 *  - the 120° page's claims over all twelve edge midpoints: exactly six lie
 *    in the plane x - y - z = -1/2, they form a flat hexagon with equal
 *    sides and 120° angles, and the featured angle KLM is 120°;
 *  - the exact angles and lengths at five cube sizes, invariance under
 *    turning the view, and how far the slightly-outside drawn points sit
 *    from the exact corners and midpoints.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("angles-in-cube/angles-in-cube-core.js", "AnglesInCubeCore");

const V = (x, y, z) => ({ x: x, y: y, z: z });
const near = (a, b, tol = 1e-7) =>
  Number.isFinite(a) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearV = (p, q, tol = 1e-7) => !!p && !!q &&
  near(p.x, q.x, tol) && near(p.y, q.y, tol) && near(p.z, q.z, tol);
const sub = (p, q) => V(p.x - q.x, p.y - q.y, p.z - q.z);
const add = (p, q) => V(p.x + q.x, p.y + q.y, p.z + q.z);
const mul = (p, k) => V(p.x * k, p.y * k, p.z * k);
const dot = (p, q) => p.x * q.x + p.y * q.y + p.z * q.z;
const len = (p) => Math.sqrt(dot(p, p));
const dist = (p, q) => len(sub(p, q));
const angleAt = (a, v, b) => {
  const u = sub(a, v), w = sub(b, v);
  return Math.acos(Math.max(-1, Math.min(1, dot(u, w) / (len(u) * len(w))))) * 180 / Math.PI;
};

/* ------------------------- the applet's points, a second time from Reset() */

/* AnglesInCube60 Reset(), literally: e = 0.005f, points (-e,-e,-e),
 * (1+e, 1+e, -e), (1+e, -e, 1+e); segments P0P1, P1P2, P2P0; then the third
 * segment is removed, leaving segments 0 and 1. */
function jPoints60() {
  const f = Math.fround, e = f(0.005);
  return [V(f(0 - e), f(0 - e), f(0 - e)),
    V(f(1 + e), f(1 + e), f(0 - e)),
    V(f(1 + e), f(0 - e), f(1 + e))];
}

/* AnglesInCube120 Reset(), literally: e = 0.005f, h = e/2, points as listed;
 * segments QiQ(i+1 mod 6); then segments 2..5 are removed. */
function jPoints120() {
  const f = Math.fround, e = f(0.005), h = f(e / 2);
  return [
    V(f(0 - e), f(0.5 + h), f(0 - e)),
    V(f(0.5 + h), f(1 + e), f(0 - e)),
    V(f(1 + e), f(1 + e), f(0.5 + h)),
    V(f(1 + e), f(0.5 + h), f(1 + e)),
    V(f(0.5 + h), f(0 - e), f(1 + e)),
    V(f(-e), f(-e), f(0.5 + h)),
  ];
}

function jPairs(picture) {
  const n = picture === "sixty" ? 3 : 6;
  return Array.from({ length: n }, (unused, i) => [i, (i + 1) % n]);
}

/* Recentre on the cube's middle, scale, shift: the same change of frame the
 * core applies, written out here independently. */
function frame(raw, side, shift) {
  return raw.map((p) => add(mul(V(p.x - 0.5, p.y - 0.5, p.z - 0.5), side), shift));
}

const rand = rng(7709);
const randomSide = () => C.SIDE_MIN + rand() * (C.SIDE_MAX - C.SIDE_MIN);
const randomShift = () => V(rand() * 6 - 3, rand() * 6 - 3, rand() * 6 - 3);
const randomState = (extra) => C.start(Object.assign({
  yaw: rand() * 6.28 - 3.14, pitch: (rand() - 0.5) * 2.4,
  zoom: 0.6 + rand() * 1.2, side: randomSide(),
}, extra));

/* -------------------------------------------------- 1. the opening position */

{
  const s = C.start();
  check("the opening picture is the 120° hexagon", s.picture === "hundredtwenty");
  check("the opening shows two segments, as both applets do", s.segmentMode === "two");
  check("the cube starts see-through", s.transparent === true);
  check("the view keeps rotX(pi/8)", C.TILT === 0.39269908169872414);
  check("the view keeps rotZ(-pi/6)", C.TURN === -0.5235987755982988);
  check("the opening view is the applet's turn and tilt",
    s.yaw === C.TURN && s.pitch === C.TILT && s.zoom === 1);
  check("an illustration has no win, loss or finish", C.result(s) === null);
  check("a new picture is not marked explored", !s.explored);
  for (const picture of C.PICTURES) {
    const g = C.geometry(C.start({ picture: picture }));
    check(`${picture}: two segments show first, segments 0 and 1`,
      JSON.stringify(g.visibleIndex) === "[0,1]");
    check(`${picture}: the featured point is where segments 0 and 1 meet`,
      nearV(g.featured.vertex, g.points[C.FEATURED]) &&
      nearV(g.featured.a, g.points[0]) && nearV(g.featured.b, g.points[2]));
  }
}

/* ------------------------------------- 2. the applet's points, second time */

{
  let pointsSame = 0, segmentsSame = 0, total = 0;
  for (let i = 0; i < 1000; i++) {
    const side = randomSide(), shift = randomShift();
    for (const picture of C.PICTURES) {
      const raw = picture === "sixty" ? jPoints60() : jPoints120();
      const want = frame(raw, side, shift);
      const got = C.appletPoints(picture, side, shift);
      if (got.every((p, k) => nearV(p, want[k], 1e-6))) pointsSame++;

      const wantSegs = jPairs(picture).map(([a, b]) => [want[a], want[b]]);
      const gotSegs = C.appletSegments(picture, side, shift);
      if (gotSegs.segments.every((seg, k) =>
        nearV(seg.a, wantSegs[k][0], 1e-6) && nearV(seg.b, wantSegs[k][1], 1e-6)) &&
          JSON.stringify(gotSegs.initial) === "[0,1]") segmentsSame++;
      total++;
    }
  }
  check(`the applet's points match on all ${total} sizes and shifts (both pictures)`,
    pointsSame === total);
  check(`the applet's segments match on all ${total} sizes and shifts`,
    segmentsSame === total);

  /* The drawn (slightly outside) points are close to the exact ones. */
  let close60 = true, angles60 = 0, angles120 = 0;
  for (let i = 0; i < 500; i++) {
    const side = randomSide();
    const ap60 = C.appletPoints("sixty", side);
    const exact60 = C.idealPoints("sixty", side);
    if (!ap60.every((p, k) => Math.abs(p.x - exact60[k].x) <= 0.005 * side * 1.5 + 1e-9 &&
        Math.abs(p.y - exact60[k].y) <= 0.005 * side * 1.5 + 1e-9 &&
        Math.abs(p.z - exact60[k].z) <= 0.005 * side * 1.5 + 1e-9)) close60 = false;
    if ([0, 1, 2].every((k) =>
      near(angleAt(ap60[(k + 2) % 3], ap60[k], ap60[(k + 1) % 3]), 60, 2e-3))) angles60++;

    const ap120 = C.appletPoints("hundredtwenty", side);
    if ([0, 1, 2, 3, 4, 5].every((k) =>
      Math.abs(angleAt(ap120[(k + 5) % 6], ap120[k], ap120[(k + 1) % 6]) - 120) <= 0.2)) angles120++;
  }
  check("the outside points sit within a hair of the exact corners", close60);
  check(`the outside 60° points keep 60° on all 500 sizes`, angles60 === 500);
  check(`the outside 120° points keep 120° to within 0.2° on all 500 sizes`, angles120 === 500);
}

/* -------------------------------------------------- 3. every control, both ways */

{
  let s = C.start();
  s = C.setPicture(s, "sixty");
  check("switching to the 60° picture keeps the segment choice",
    s.picture === "sixty" && s.segmentMode === "two" && s.explored);
  s = C.setSegmentMode(s, "all");
  check("3 segments can be shown", C.geometry(s).visibleIndex.join() === "0,1,2");
  s = C.setSegmentMode(s, "two");
  check("and hidden again to 2", C.geometry(s).visibleIndex.join() === "0,1");
  s = C.setPicture(s, "hundredtwenty");
  s = C.setSegmentMode(s, "all");
  check("6 segments can be shown", C.geometry(s).visibleIndex.join() === "0,1,2,3,4,5");
  s = C.setSegmentMode(s, "two");
  check("and hidden again to 2", C.geometry(s).visibleIndex.join() === "0,1");

  s = C.setTransparent(s, false);
  const solid = C.geometry(s);
  s = C.setTransparent(s, true);
  const clear = C.geometry(s);
  check("making the cube solid changes no angle or side",
    solid.angles.every((a, i) => near(a, clear.angles[i], 1e-12)) &&
    solid.sides.every((v, i) => near(v, clear.sides[i], 1e-12)));

  const before = C.start();
  check("a bogus picture is refused", C.setPicture(before, "ninety") === before);
  check("a bogus segment choice is refused", C.setSegmentMode(before, "four") === before);
  check("geometry refuses a bogus picture", C.geometry({ picture: "ninety", side: 1, yaw: 0, pitch: 0, zoom: 1 }) === null);
  check("geometry refuses a broken position", C.geometry(null) === null && C.geometry({}) === null);

  let z = C.start();
  for (let i = 0; i < 50; i++) z = C.zoomBy(z, 1.5);
  check("zoom stops at the top", z.zoom === C.ZOOM_MAX);
  for (let i = 0; i < 100; i++) z = C.zoomBy(z, 0.5);
  check("zoom stops at the bottom", z.zoom === C.ZOOM_MIN);

  let r = C.start();
  for (let i = 0; i < 50; i++) r = C.rotate(r, 0, 1);
  check("tilt stops before the cube flips", r.pitch <= Math.PI / 2 - 0.05 + 1e-12);
  for (let i = 0; i < 100; i++) r = C.rotate(r, 0, -1);
  check("tilt stops the other way too", r.pitch >= -(Math.PI / 2 - 0.05) - 1e-12);

  const kept = C.setPicture(C.setSegmentMode(C.setTransparent(C.start(), false), "all"), "sixty");
  const reset = C.reset(kept);
  check("reset restores two segments, a see-through cube and the opening view",
    reset.picture === "sixty" && reset.segmentMode === "two" && reset.transparent &&
    reset.yaw === C.TURN && reset.pitch === C.TILT && reset.zoom === 1);

  check("describe names the featured angle in both pictures",
    /120\.00°/.test(C.describe(C.start())) && /60\.00°/.test(C.describe(C.start({ picture: "sixty" }))));
}

/* ----------------------------------- 4. the 60° claims, over the whole cube */

/* Page I's letters, written out here: bottom A(0,0,0) B(1,0,0) C(1,1,0)
 * D(0,1,0); top E above A, F above B, G above C, H above D. */
const corners8 = [];
for (let m = 0; m < 8; m++) corners8.push(V(m & 1 ? 1 : 0, m & 2 ? 1 : 0, m & 4 ? 1 : 0));
const hamming = (a, b) => [a.x, a.y, a.z].filter((v, i) => v !== [b.x, b.y, b.z][i]).length;

{
  const A = V(0, 0, 0), B = V(1, 0, 0), Cc = V(1, 1, 0), D = V(0, 1, 0);
  const E = V(0, 0, 1), F = V(1, 0, 1), G = V(1, 1, 1), H = V(0, 1, 1);
  const sqrt2 = Math.SQRT2, sqrt3 = Math.sqrt(3);

  check("HF, CF and CH are each the diagonal of a face",
    near(dist(H, F), sqrt2) && near(dist(Cc, F), sqrt2) && near(dist(Cc, H), sqrt2));
  check("triangle HCF is equilateral, with angle 60° at F",
    near(dist(H, F), dist(Cc, F)) && near(dist(Cc, F), dist(Cc, H)) &&
    near(angleAt(Cc, F, H), 60, 1e-9));
  /* The correction: the triangle actually named BCH is not equilateral. */
  check("triangle BCH is NOT equilateral (sides 1, sqrt(2), sqrt(3))",
    near(dist(B, Cc), 1) && near(dist(Cc, H), sqrt2) && near(dist(B, H), sqrt3));
  /* HF is parallel to BD, so the angle with CH is the angle at F. */
  const bd = sub(D, B), hf = sub(F, H), ch = sub(H, Cc);
  check("HF is parallel to BD (antiparallel as rays)",
    near(Math.abs(dot(hf, bd)) / (len(hf) * len(bd)), 1, 1e-12));
  const lineAngle = Math.acos(Math.min(1, Math.abs(dot(bd, ch)) / (len(bd) * len(ch)))) * 180 / Math.PI;
  check("the angle between lines BD and CH is 60°", near(lineAngle, 60, 1e-9));
  check("angle CFH equals that line angle", near(angleAt(Cc, F, H), lineAngle, 1e-9));
  void A; void E; void G;

  /* Every corner triple: equilateral (all sides a face diagonal) exactly
   * when every pair differs in two coordinates. There are 8 such triples. */
  let triples = 0, equilateralTriples = 0, mismatch = 0;
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) for (let k = j + 1; k < 8; k++) {
    triples++;
    const p = corners8[i], q = corners8[j], r = corners8[k];
    const isEqui = near(dist(p, q), sqrt2) && near(dist(q, r), sqrt2) && near(dist(p, r), sqrt2);
    const allFace = hamming(p, q) === 2 && hamming(q, r) === 2 && hamming(p, r) === 2;
    if (isEqui !== allFace) mismatch++;
    if (isEqui) equilateralTriples++;
  }
  check(`all ${triples} corner triples tried: equilateral exactly when pairwise face diagonals`,
    mismatch === 0);
  check("exactly 8 corner triples make a face-diagonal triangle", equilateralTriples === 8);
}

/* ---------------------------------- 5. the 120° claims, over every midpoint */

/* All twelve edge midpoints of the unit cube. */
const midpoints12 = [];
for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) {
  if (hamming(corners8[a], corners8[b]) === 1) {
    midpoints12.push(mul(add(corners8[a], corners8[b]), 0.5));
  }
}

{
  const plane = (p) => p.x - p.y - p.z;
  const onPlane = midpoints12.filter((p) => near(plane(p), -0.5, 1e-12));
  const ours = C.unitPoints("hundredtwenty");
  const sameSet = onPlane.length === ours.length &&
    ours.every((p) => onPlane.some((q) => nearV(p, q, 1e-12)));
  check(`exactly 6 of the ${midpoints12.length} edge midpoints lie in the plane x-y-z=-1/2`,
    onPlane.length === 6);
  check("those six are exactly the hexagon's points", sameSet);

  const g = C.geometry(C.start());
  const pts = g.points, n = 6;
  check("the hexagon is planar (every point in x-y-z=-1/2, unit cube)",
    ours.every((p) => near(plane(p), -0.5, 1e-12)));
  check("planarity alone is not the whole story: sides are also all equal",
    g.claims.hexagonPlanar && g.claims.hexagonSidesEqual);
  check("every side is sqrt(2)/2 and every angle is 120°",
    g.sides.every((s) => near(s, Math.SQRT2 / 2, 1e-12)) &&
    g.angles.every((a) => near(a, 120, 1e-9)));
  check("the hexagon is regular (flat, equal sides, equal angles, one radius)",
    g.claims.hexagonRegular);
  check("opposite points are antipodal through the cube's centre",
    pts.every((p, i) => nearV(add(p, pts[(i + 3) % n]), V(0, 0, 0), 1e-12)));
  check("the centre is the average of the six points",
    nearV(pts.reduce((s, p) => add(s, p), V(0, 0, 0)), V(0, 0, 0), 1e-12) ||
    nearV(mul(pts.reduce((s, p) => add(s, p), V(0, 0, 0)), 1 / n), V(0, 0, 0), 1e-12));
  /* K, L, M from the page: three consecutive midpoints, angle KLM = 120°. */
  check("the featured angle at the second midpoint is 120° with cos = -1/2",
    near(angleAt(pts[0], pts[1], pts[2]), 120, 1e-9) && near(g.featured.cos, -0.5, 1e-12));
  /* Turning the cube by 120° about the plane's normal cycles the points. */
  const edges = pts.map((p, i) => sub(pts[(i + 1) % n], p));
  const turns60 = edges.every((e, i) =>
    near(angleAt(add(pts[i], e), pts[i], add(pts[i], edges[(i + 1) % n])), 60, 1e-9) ||
    near(Math.acos(Math.max(-1, Math.min(1,
      dot(e, edges[(i + 1) % n]) / (len(e) * len(edges[(i + 1) % n]))))) * 180 / Math.PI, 60, 1e-9));
  check("each side turns 60° from the one before (a regular hexagon's turn)", turns60);
  check("every point is an edge midpoint and consecutive points share a face",
    g.claims.edgeMidpoints && g.claims.consecutiveShareFace);
}

/* ------------------------------ 6. sizes, views and the dot-product claims */

{
  const sizes = [C.SIDE_MIN, 0.5, 1, 2, C.SIDE_MAX];
  let ok60 = 0, ok120 = 0, total = 0;
  for (const side of sizes) {
    const g60 = C.geometry(C.start({ picture: "sixty", side: side }));
    if (g60.claims.triangleEquilateral && g60.claims.faceDiagonals &&
        g60.claims.allAnglesMatch && g60.claims.featuredIs60 &&
        near(g60.featured.cos, 0.5, 1e-12) &&
        g60.sides.every((s) => near(s, side * Math.SQRT2, 1e-9))) ok60++;

    const g120 = C.geometry(C.start({ picture: "hundredtwenty", side: side }));
    if (g120.claims.hexagonRegular && g120.claims.featuredIs120 &&
        near(g120.featured.cos, -0.5, 1e-12) &&
        g120.sides.every((s) => near(s, side * Math.SQRT2 / 2, 1e-9)) &&
        g120.radii.every((r) => near(r, side * Math.SQRT2 / 2, 1e-9))) ok120++;
    total++;
  }
  check(`60° claims (cos = 1/2, sides side*sqrt(2)) hold at all ${total} sizes`, ok60 === total);
  check(`120° claims (cos = -1/2, sides side*sqrt(2)/2) hold at all ${total} sizes`, ok120 === total);

  /* Turning and zooming the view cannot move a length or an angle. */
  let invariant = 0;
  for (let i = 0; i < 1000; i++) {
    const st = randomState();
    const g = C.geometry(st);
    const plain = C.geometry(C.start({ picture: st.picture, side: st.side }));
    if (g.angles.every((a, k) => near(a, plain.angles[k], 1e-9)) &&
        g.sides.every((s, k) => near(s, plain.sides[k], 1e-9)) &&
        g.claims.allAnglesMatch && g.claims.allSidesMatch) invariant++;
  }
  check("all lengths and angles survive all 1000 random turns, tilts and zooms",
    invariant === 1000);
}

done("angles-in-cube");
