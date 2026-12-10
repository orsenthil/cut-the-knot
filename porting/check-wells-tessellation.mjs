#!/usr/bin/env node
"use strict";

/*
 * Logic test for wells-tessellation/wells-tessellation-core.js.
 *
 * What is checked, exhaustively where the sizes allow:
 *
 *   1. The opening points, the layer range (0..15, starting at 4) and the
 *      three colour modes.
 *   2. The hinge drags: A on its circle, C on its circle, B on the
 *      perpendicular bisector. From the equal-sided start, random drags
 *      keep all four rhombus sides equal.
 *   3. Every hexagon is regular and every triangle equilateral, for
 *      rhombus angles 1..179 degrees in both orientations, and the
 *      hexagon/triangles sit opposite the rhombus interior.
 *   4. The two pairs of opposite sides: a hexagon edge lies on A-D and
 *      (from a neighbouring copy) on B-C; triangle edges lie on B-A, D-C.
 *   5. The translation vector: |V|^2 = s^2 (4 + 2 sqrt(3) sin(phi)), the
 *      lattice cell area, and the gap area of two rhombi per cell.
 *   6. The two gap rhombi per cell (positive orientation): they have side
 *      s and the rhombus area, no face overlaps another, and faces
 *      (rhombus, hexagon, triangles, gap rhombi) cover sampled points
 *      exactly once. At phi = 90 degrees the faces around A are
 *      60, 90, 90, 120 degrees: the square case.
 *   7. A second, literal transcription of the construction (DrawHex,
 *      DrawTr, Draw and ShowOneLayer, written again below) agrees with
 *      the core for every layer count 0..15, both orientations and many
 *      hinge angles.
 *   8. Colour indices for every mode, kind and layer, the square-making
 *      control, and degenerate inputs.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("wells-tessellation/wells-tessellation-core.js", "WellsTessellationCore");

const near = (a, b, eps = 1e-8) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const pointNear = (a, b, eps = 1e-7) => near(a.x, b.x, eps) && near(a.y, b.y, eps);
const polyNear = (a, b, eps = 1e-7) =>
  a.length === b.length && a.every((p, i) => pointNear(p, b[i], eps));
const P = (x, y) => ({ x, y });
const sub = (a, b) => P(a.x - b.x, a.y - b.y);
const add = (a, b) => P(a.x + b.x, a.y + b.y);
const mul = (a, k) => P(a.x * k, a.y * k);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const cross = (a, b) => a.x * b.y - a.y * b.x;
const dot = (a, b) => a.x * b.x + a.y * b.y;

/** A rhombus of side s with interior angle phi (degrees) at A, rotated by rot, translated. */
function rhombusState(phiDeg, s = 2, rot = 0, at = P(0, 0), reflected = false) {
  const phi = (phiDeg * Math.PI) / 180;
  const sgn = reflected ? -1 : 1;
  const u = mul(P(Math.cos(rot), Math.sin(rot)), s);
  const w = mul(P(Math.cos(rot + sgn * phi), Math.sin(rot + sgn * phi)), s);
  const A = at;
  const B = add(A, u);
  const Dp = add(A, w);
  const Cc = add(B, w);
  return { A, B, C: Cc, layers: 4, colorMode: "one" };
}
function interiorAngle(vertex, p, q) {
  const u = sub(p, vertex), w = sub(q, vertex);
  const nu = Math.hypot(u.x, u.y), nw = Math.hypot(w.x, w.y);
  if (!nu || !nw) return 0;
  return (Math.acos(C.clamp(dot(u, w) / (nu * nw), -1, 1)) * 180) / Math.PI;
}
function polygonArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    a += p.x * q.y - q.x * p.y;
  }
  return Math.abs(a) / 2;
}
function signedArea(poly) {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}
function pointInPolygon(pt, poly) {
  let inside = false;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    if ((a.y > pt.y) !== (b.y > pt.y)) {
      const x = a.x + ((pt.y - a.y) * (b.x - a.x)) / (b.y - a.y);
      if (x > pt.x) inside = !inside;
    }
  }
  return inside;
}
function distToSegment(pt, a, b) {
  const d = sub(b, a);
  const n = dot(d, d);
  const t = n ? C.clamp(dot(sub(pt, a), d) / n, 0, 1) : 0;
  return dist(pt, add(a, mul(d, t)));
}
function distToEdge(pt, poly) {
  let m = Infinity;
  for (let i = 0; i < poly.length; i++) m = Math.min(m, distToSegment(pt, poly[i], poly[(i + 1) % poly.length]));
  return m;
}
/** Intersection area of two convex polygons (Sutherland clipping). */
function intersectionArea(subject, clipPoly) {
  const sign = signedArea(clipPoly) >= 0 ? 1 : -1;
  let out = subject.slice();
  for (let i = 0; i < clipPoly.length && out.length; i++) {
    const a = clipPoly[i], b = clipPoly[(i + 1) % clipPoly.length];
    const edge = sub(b, a);
    const inp = out;
    out = [];
    for (let j = 0; j < inp.length; j++) {
      const cur = inp[j], prev = inp[(j + inp.length - 1) % inp.length];
      const curIn = sign * cross(edge, sub(cur, a)) >= -1e-12;
      const prevIn = sign * cross(edge, sub(prev, a)) >= -1e-12;
      if (curIn !== prevIn) {
        const d1 = sign * cross(edge, sub(prev, a));
        const d2 = sign * cross(edge, sub(cur, a));
        const t = d1 / (d1 - d2);
        out.push(add(prev, mul(sub(cur, prev), t)));
      }
      if (curIn) out.push(cur);
    }
  }
  return out.length >= 3 ? polygonArea(out) : 0;
}

/* ------------------------------------------------ 1. opening and options */

{
  const s = C.start();
  equal("the layer spinner starts at 4", s.layers, 4);
  equal("the colour radio starts on one colour", s.colorMode, "one");
  const radius = Math.trunc(Math.min(s.width / 3, s.height / 3)) - 120;
  equal("starting circle radius for the 640x460 board", radius, 33);
  check("B is at angle 0 on the starting circle", pointNear(s.B, P(s.width / 2 + radius, s.height / 2)));
  check("A is at 3.7699 radians", pointNear(s.A, P(
    s.width / 2 + radius * Math.cos(3.7699111843077517),
    s.height / 2 + radius * Math.sin(3.7699111843077517))));
  check("C is at -3.7699 radians", pointNear(s.C, P(
    s.width / 2 + radius * Math.cos(-3.7699111843077517),
    s.height / 2 + radius * Math.sin(-3.7699111843077517))));
  check("the opening rhombus has all sides equal", C.rhombusInfo(s).sides.every((x) => near(x, C.rhombusInfo(s).side, 1e-9)));
  check("the opening angle at A is 144 degrees", near(C.angleAtA(s), 144, 1e-9), String(C.angleAtA(s)));
  equal("layers stop at 15", C.withOption(s, "layers", 99).layers, 15);
  equal("layers stop at 0", C.withOption(s, "layers", -2).layers, 0);
  equal("layers round to a whole number", C.withOption(s, "layers", 4.6).layers, 5);
  equal("an unknown colour mode is refused", C.withOption(s, "colorMode", "rainbow").colorMode, "one");
  equal("colour mode by number: 1 is two colours", C.withOption(s, "colorMode", 1).colorMode, "two");
  equal("colour mode by number: 2 is colour bands", C.withOption(s, "colorMode", 2).colorMode, "bands");
  equal("there are ten colour names", C.COLOR_NAMES.length, 10);
  check("the opening position is not finished", C.result(s) === null);
}

/* --------------------------------------------- 2. the hinge constraints */

{
  const random = rng(7699);
  let bad = 0;
  let state = C.start();
  for (let step = 0; step < 600; step++) {
    const name = ["A", "B", "C"][step % 3];
    const target = P(random() * 640, random() * 460);
    const q = C.constrainPoint(state, name, target);
    const next = C.withPoint(state, name, q);
    const info = C.rhombusInfo(next);
    if (!info.sides.every((x) => near(x, info.side, 1e-8))) bad++;
    if (name === "A" && !near(dist(q, next.B), dist(next.B, next.C), 1e-9)) bad++;
    if (name === "C" && !near(dist(q, next.B), dist(next.B, next.A), 1e-9)) bad++;
    if (name === "B") {
      if (!near(dist(q, next.A), dist(q, next.C), 1e-8)) bad++;
      const mid = mul(add(next.A, next.C), 0.5);
      if (!near(dot(sub(q, mid), sub(next.C, next.A)), 0, 1e-7)) bad++;
    }
    state = next;
  }
  check("600 random constrained drags keep all four sides equal", bad === 0, String(bad));
  check("after those drags the points are still finite",
    [state.A, state.B, state.C].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));

  // The constraints as projections, point by point.
  const s = rhombusState(70, 3);
  const dA = C.constrainPoint(s, "A", P(99, -40));
  check("dragged A lands on the circle about B through C", near(dist(dA, s.B), dist(s.B, s.C), 1e-10));
  const dC = C.constrainPoint(s, "C", P(-80, 55));
  check("dragged C lands on the circle about B through A", near(dist(dC, s.B), dist(s.B, s.A), 1e-10));
  const dB = C.constrainPoint(s, "B", P(12, 34));
  check("dragged B is equidistant from A and C", near(dist(dB, s.A), dist(dB, s.C), 1e-10));
}

/* --------------------------- 3. regular hexagons, equilateral triangles */

{
  let badHexSides = 0, badHexAngles = 0, badHexArea = 0, badTri = 0, badOutward = 0, cases = 0;
  for (const reflected of [false, true]) {
    for (let phi = 1; phi <= 179; phi++) {
      for (const rot of [0, 0.7]) {
        const st = rhombusState(phi, 2.5, rot, P(3, -1), reflected);
        const g = C.group(st.A, st.B, st.C, 0);
        const s = dist(st.A, g.D);
        cases++;
        for (let i = 0; i < 6; i++) {
          if (!near(dist(g.hex[i], g.hex[(i + 1) % 6]), s, 1e-9)) badHexSides++;
          const prev = g.hex[(i + 5) % 6], cur = g.hex[i], nxt = g.hex[(i + 1) % 6];
          if (!near(interiorAngle(cur, prev, nxt), 120, 1e-7)) badHexAngles++;
        }
        if (!near(polygonArea(g.hex), (3 * Math.sqrt(3) / 2) * s * s, 1e-9)) badHexArea++;
        for (const tri of [g.tri1, g.tri2]) {
          const base = dist(tri[0], tri[1]);
          if (!near(dist(tri[1], tri[2]), base, 1e-9) || !near(dist(tri[2], tri[0]), base, 1e-9)) badTri++;
          if (!near(polygonArea(tri), (Math.sqrt(3) / 4) * base * base, 1e-9)) badTri++;
          for (let i = 0; i < 3; i++) {
            if (!near(interiorAngle(tri[i], tri[(i + 2) % 3], tri[(i + 1) % 3]), 60, 1e-7)) badTri++;
          }
        }
        // Outward: hexagon centre and B are on opposite sides of line A-D;
        // triangle apexes are opposite the rhombus interior.
        const hexCentre = mul(add(g.hex[0], g.hex[3]), 0.5);
        const sideOf = (p, a, b) => Math.sign(cross(sub(b, a), sub(p, a)));
        if (sideOf(hexCentre, st.A, g.D) === sideOf(st.B, st.A, g.D)) badOutward++;
        if (sideOf(g.tri1Apex, st.B, st.A) === sideOf(st.C, st.B, st.A)) badOutward++;
        if (sideOf(g.tri2Apex, g.D, st.C) === sideOf(st.A, g.D, st.C)) badOutward++;
      }
    }
  }
  check(`${cases} rhombus cases: every hexagon side equals the rhombus side`, badHexSides === 0, String(badHexSides));
  check(`${cases} cases: every hexagon angle is 120 degrees`, badHexAngles === 0, String(badHexAngles));
  check(`${cases} cases: hexagon area is 3*sqrt(3)/2 * s^2`, badHexArea === 0, String(badHexArea));
  check(`${cases} cases: both triangles are equilateral`, badTri === 0, String(badTri));
  check(`${cases} cases: hexagon and triangles lie outward`, badOutward === 0, String(badOutward));
}

/* --------------------------------- 4. hexagons and triangles on both pairs */

{
  let bad = 0, cases = 0;
  const hasEdge = (polys, p, q) => polys.some((poly) => {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if ((pointNear(a, p, 1e-8) && pointNear(b, q, 1e-8)) ||
          (pointNear(a, q, 1e-8) && pointNear(b, p, 1e-8))) return true;
    }
    return false;
  });
  for (const reflected of [false, true]) {
    for (let phi = 5; phi <= 175; phi += 5) {
      const st = rhombusState(phi, 2, 0.4, P(1, 2), reflected);
      const t = C.tessellate(st);
      const hexes = t.cells.map((c) => c.hex);
      const tris = t.cells.flatMap((c) => [c.tri1, c.tri2]);
      cases++;
      if (!hasEdge(hexes, st.A, t.D)) bad++;        // the cell's own hexagon on A-D
      if (!hasEdge(hexes, st.B, st.C)) bad++;       // a neighbour's hexagon on B-C
      if (!hasEdge(tris, st.B, st.A)) bad++;        // triangle on B-A
      if (!hasEdge(tris, t.D, st.C)) bad++;         // triangle on D-C
    }
  }
  check(`${cases} cases: hexagons on both sides of one pair, triangles on both of the other`, bad === 0, String(bad));
}

/* ------------------------------ 5. the vector V, the cell, and the gaps */

{
  let badV = 0, badCell = 0, cases = 0;
  for (const reflected of [false, true]) {
    for (let phi = 1; phi <= 179; phi++) {
      const st = rhombusState(phi, 1.7, 0.3, P(-2, 5), reflected);
      const t = C.tessellate(st);
      const s = t.side;
      const sinPhi = Math.sin((phi * Math.PI) / 180);
      const v2 = dot(t.V, t.V);
      if (!near(v2, s * s * (4 + 2 * Math.sqrt(3) * sinPhi), 1e-8)) badV++;
      if (!near(t.cellArea, s * s * (3 * sinPhi + 2 * Math.sqrt(3)), 1e-8)) badCell++;
      const tileArea = t.rhombusArea + t.hexArea + 2 * t.triArea;
      if (!near(t.cellArea - tileArea, 2 * t.rhombusArea, 1e-8)) badCell++;
      if (!near(dot(t.Vr, t.Vr), v2, 1e-10)) badV++;
      if (!near(Math.abs(cross(t.V, t.Vr)), v2 * Math.sin(Math.PI / 3), 1e-8)) badV++;
      cases++;
    }
  }
  check(`${cases} cases: |V|^2 = s^2 (4 + 2 sqrt(3) sin(phi)) and |Vr| = |V| at 60 degrees`, badV === 0, String(badV));
  check(`${cases} cases: lattice cell = tiles + exactly two rhombus areas`, badCell === 0, String(badCell));
}

/* ------------------------------------- 6. the gap rhombi and covering */

function facesOf(st) {
  // Positive orientation only: tiles of copies at m*V + n*Vr (m,n in -2..2)
  // together with the two gap rhombi of each copy.
  const base = C.group(st.A, st.B, st.C, 0);
  const V = base.V;
  const Vr = C.rotate60(V);
  const copies = [];
  for (let m = -2; m <= 2; m++) {
    for (let n = -2; n <= 2; n++) {
      const off = add(mul(V, m), mul(Vr, n));
      const g = C.group(add(st.A, off), add(st.B, off), add(st.C, off), 0);
      const back = sub(V, Vr); // offset of the copy used in the gap formulas, relative to g
      const gBack = C.group(add(g.A, back), add(g.B, back), add(g.C, back), 0);
      const negVr = mul(Vr, -1);
      const gNegVr = C.group(add(g.A, negVr), add(g.B, negVr), add(g.C, negVr), 0);
      const gap1 = [g.hex[3], g.hex[4], gBack.D, gNegVr.tri1Apex];
      const gap2 = [g.hex[4], g.A, g.tri1Apex, gBack.C];
      copies.push({
        off, g, gap1, gap2,
        faces: [
          ["rhombus", g.rhombus], ["hex", g.hex],
          ["tri", g.tri1], ["tri", g.tri2],
          ["gap", gap1], ["gap", gap2],
        ],
      });
    }
  }
  return { base, V, Vr, copies };
}

{
  let badGap = 0, badOverlap = 0, badCover = 0, cases = 0, sampled = 0;
  for (const phi of [20, 40, 60, 80, 90, 100, 120, 140, 160]) {
    const st = rhombusState(phi, 2, 0.35, P(0.5, -0.25), false);
    const { copies } = facesOf(st);
    const s = 2;
    const rhombusArea = polygonArea(C.group(st.A, st.B, st.C, 0).rhombus);
    cases++;
    const central = copies.find((c) => c.off.x === 0 && c.off.y === 0);
    for (const gap of [central.gap1, central.gap2]) {
      for (let i = 0; i < 4; i++) {
        if (!near(dist(gap[i], gap[(i + 1) % 4]), s, 1e-8)) badGap++;
      }
      if (!near(polygonArea(gap), rhombusArea, 1e-8)) badGap++;
      const angles = [0, 1, 2, 3].map((i) =>
        interiorAngle(gap[i], gap[(i + 3) % 4], gap[(i + 1) % 4]));
      const want = phi <= 90 ? [phi, 180 - phi] : [180 - phi, phi];
      if (!near(Math.min(...angles), want[0], 1e-6) || !near(Math.max(...angles), want[1], 1e-6)) badGap++;
    }
    // No two faces (among the central ring of copies) overlap in area.
    const nearFaces = copies
      .filter((c) => Math.abs(c.off.x) < 6 && Math.abs(c.off.y) < 6)
      .flatMap((c) => c.faces.map(([, poly]) => poly));
    for (let i = 0; i < nearFaces.length; i++) {
      for (let j = i + 1; j < nearFaces.length; j++) {
        if (intersectionArea(nearFaces[i], nearFaces[j]) > 1e-7) badOverlap++;
      }
    }
    // Sampled points are covered exactly once (points on an edge are skipped).
    const allFaces = copies.flatMap((c) => c.faces.map(([, poly]) => poly));
    const centre = mul(add(st.A, st.C), 0.5);
    for (let ix = -18; ix <= 18; ix++) {
      for (let iy = -18; iy <= 18; iy++) {
        const pt = P(centre.x + ix * 0.31 + 0.037, centre.y + iy * 0.29 + 0.021);
        if (dist(pt, centre) > 4.4) continue;
        if (allFaces.some((poly) => distToEdge(pt, poly) < 1e-6)) continue;
        sampled++;
        const hits = allFaces.filter((poly) => pointInPolygon(pt, poly)).length;
        if (hits !== 1) badCover++;
      }
    }
  }
  check(`${cases} cases: both gap faces are rhombi of side s and rhombus area`, badGap === 0, String(badGap));
  check(`${cases} cases: no two faces overlap`, badOverlap === 0, String(badOverlap));
  check(`${cases} cases: ${sampled} sampled points each lie in exactly one face`, badCover === 0, String(badCover));

  // The square case: the four faces at A.
  const st = rhombusState(90, 2, 0, P(0, 0), false);
  const g = C.group(st.A, st.B, st.C, 0);
  const { copies } = facesOf(st);
  const central = copies.find((c) => c.off.x === 0 && c.off.y === 0);
  const angleAt = (poly, pt) => {
    const i = poly.findIndex((p) => pointNear(p, pt, 1e-8));
    return interiorAngle(poly[i], poly[(i + poly.length - 1) % poly.length], poly[(i + 1) % poly.length]);
  };
  const around = [
    angleAt(g.rhombus, st.A),
    angleAt(g.tri1, st.A),
    angleAt(g.hex, st.A),
    angleAt(central.gap2, st.A),
  ].sort((a, b) => a - b);
  check("at a square rhombus the faces at A are 60, 90, 90, 120 degrees",
    around.every((a, i) => near(a, [60, 90, 90, 120][i], 1e-7)), around.join(","));
  check("those four angles sum to 360 degrees", near(around.reduce((a, b) => a + b, 0), 360, 1e-7));

  // ... and the same four angles meet at every other vertex of the central group.
  const allFaces = copies.flatMap((c) => c.faces.map(([, poly]) => poly));
  const vertexPts = [];
  for (const poly of [g.rhombus, g.hex, g.tri1, g.tri2, central.gap1, central.gap2]) {
    for (const p of poly) {
      if (!vertexPts.some((q) => pointNear(p, q, 1e-8))) vertexPts.push(p);
    }
  }
  let badVertex = 0;
  for (const pt of vertexPts) {
    const here = [];
    for (const poly of allFaces) {
      if (poly.some((p) => pointNear(p, pt, 1e-8))) here.push(angleAt(poly, pt));
    }
    here.sort((a, b) => a - b);
    if (here.length !== 4 || !here.every((a, i) => near(a, [60, 90, 90, 120][i], 1e-6))) badVertex++;
  }
  check(`at a square rhombus all ${vertexPts.length} central vertices have faces 60, 90, 90, 120`, badVertex === 0, String(badVertex));
}

/* ------------------------------------------ 7. a second transcription */

const T2 = (() => {
  const P2 = (x, y) => ({ x, y });
  const add2 = (a, b) => P2(a.x + b.x, a.y + b.y);
  const sub2 = (a, b) => P2(a.x - b.x, a.y - b.y);
  const mul2 = (a, k) => P2(a.x * k, a.y * k);
  function orient2(a, b, c) {
    const v = c.x * (a.y - b.y) + c.y * (b.x - a.x) + a.x * b.y - b.x * a.y;
    return v > 0 ? 1 : -1;
  }
  function rotate2(centre, point, angle, sign) {
    const co = Math.cos(angle), si = Math.sin(angle);
    return P2(centre.x + co * (point.x - centre.x) - sign * si * (point.y - centre.y),
      centre.y + sign * si * (point.x - centre.x) + co * (point.y - centre.y));
  }
  // Stranger.Draw: DrawHex(A, D, B), DrawTr(B, A, C), DrawTr(D, C, A).
  function stranger2(A, B, Cc, D, layer) {
    const oH = orient2(A, D, B);
    const p8 = rotate2(D, A, 2.0943951023931953, oH);
    const p9 = rotate2(p8, D, 2.0943951023931953, oH);
    const p10 = rotate2(p9, p8, 2.0943951023931953, oH);
    const p11 = rotate2(p10, p9, 2.0943951023931953, oH);
    const hex = [P2(D.x, D.y), p8, p9, p10, p11, P2(A.x, A.y)];
    const o1 = orient2(B, A, Cc);
    const ap1 = rotate2(A, B, 1.0471975511965976, o1);
    const tri1 = [P2(B.x, B.y), P2(A.x, A.y), ap1];
    const o2 = orient2(D, Cc, A);
    const ap2 = rotate2(Cc, D, 1.0471975511965976, o2);
    const tri2 = [P2(D.x, D.y), P2(Cc.x, Cc.y), ap2];
    const V = P2(ap1.x - p8.x, ap1.y - p8.y);
    return { A, B, C: Cc, D, hex, tri1, tri2, V, layer };
  }
  // ShowOneLayer: cumulative translates along vec1, then (fresh clones) along vec2.
  function showOneLayer2(A, B, Cc, D, vec1, vec2, baseLayer, n, out) {
    let a = P2(A.x, A.y), b = P2(B.x, B.y), c = P2(Cc.x, Cc.y), d = P2(D.x, D.y);
    for (let i = 0; i < n; i++) {
      a = add2(a, vec1); b = add2(b, vec1); c = add2(c, vec1); d = add2(d, vec1);
      out.push(stranger2(a, b, c, d, baseLayer));
    }
    a = P2(A.x, A.y); b = P2(B.x, B.y); c = P2(Cc.x, Cc.y); d = P2(D.x, D.y);
    for (let i = 0; i < n; i++) {
      a = add2(a, vec2); b = add2(b, vec2); c = add2(c, vec2); d = add2(d, vec2);
      out.push(stranger2(a, b, c, d, baseLayer));
    }
  }
  // Canvas.Draw.
  function draw2(A0, B0, C0, D0, n) {
    const out = [];
    if (n <= 0) return out;
    const S = stranger2(A0, B0, C0, D0, 0);
    out.push(S);
    const V = S.V;
    const co = Math.cos(1.0471975511965976), si = Math.sin(1.0471975511965976);
    const Vr = P2(co * V.x - si * V.y, si * V.x + co * V.y);
    const negV = P2(-V.x, -V.y);
    const negVr = P2(-Vr.x, -Vr.y);
    showOneLayer2(A0, B0, C0, D0, V, negV, 0, n, out);
    let a = P2(A0.x, A0.y), b = P2(B0.x, B0.y), c = P2(C0.x, C0.y), d = P2(D0.x, D0.y);
    for (let i = 0; i < n; i++) {
      a = add2(a, Vr); b = add2(b, Vr); c = add2(c, Vr); d = add2(d, Vr);
      out.push(stranger2(a, b, c, d, i + 1));
      showOneLayer2(a, b, c, d, V, negV, i + 1, n, out);
    }
    a = P2(A0.x, A0.y); b = P2(B0.x, B0.y); c = P2(C0.x, C0.y); d = P2(D0.x, D0.y);
    for (let i = 0; i < n; i++) {
      a = add2(a, negVr); b = add2(b, negVr); c = add2(c, negVr); d = add2(d, negVr);
      out.push(stranger2(a, b, c, d, i + 2));
      showOneLayer2(a, b, c, d, V, negV, i + 2, n, out);
    }
    return out;
  }
  return { draw2, P2, add2, sub2, mul2 };
})();

{
  let bad = 0, comparisons = 0;
  const states = [];
  for (const reflected of [false, true]) {
    for (let phi = 10; phi <= 170; phi += 20) states.push(rhombusState(phi, 2, 0.5, P(7, -3), reflected));
  }
  states.push(C.start());
  const random = rng(4242);
  for (let k = 0; k < 6; k++) {
    states.push({
      A: P(random() * 300, random() * 300),
      B: P(random() * 300, random() * 300),
      C: P(random() * 300, random() * 300),
    });
  }
  for (const st of states) {
    const D = C.fourth(st.A, st.B, st.C);
    for (let n = 0; n <= 15; n++) {
      const coreState = Object.assign({}, st, { layers: n, colorMode: "one", width: 640, height: 460 });
      const core = C.tessellate(coreState).cells;
      const second = T2.draw2(st.A, st.B, st.C, D, n);
      comparisons++;
      if (core.length !== second.length) { bad++; continue; }
      for (let i = 0; i < core.length; i++) {
        const a = core[i], b = second[i];
        if (a.layer !== b.layer ||
            !pointNear(a.A, b.A, 1e-7) || !pointNear(a.B, b.B, 1e-7) ||
            !pointNear(a.C, b.C, 1e-7) || !pointNear(a.D, b.D, 1e-7) ||
            !polyNear(a.hex, b.hex, 1e-7) || !polyNear(a.tri1, b.tri1, 1e-7) ||
            !polyNear(a.tri2, b.tri2, 1e-7)) bad++;
      }
    }
  }
  check(`${comparisons} state/layer pairs: second transcription matches the core cell for cell`, bad === 0, String(bad));

  let badOffset = 0;
  for (let n = 0; n <= 15; n++) {
    const st = Object.assign(rhombusState(80, 2), { layers: n });
    const t = C.tessellate(st);
    const want = n === 0 ? 0 : (2 * n + 1) * (2 * n + 1);
    if (t.cells.length !== want) badOffset++;
    if (n > 0) {
      const keys = new Set(t.cells.map((c) => `${Math.round((c.A.x - st.A.x) * 1e6)},${Math.round((c.A.y - st.A.y) * 1e6)}`));
      if (keys.size !== want) badOffset++;
    }
  }
  check("every layer count 0..15 gives (2N+1)^2 distinct copies (0 gives none)", badOffset === 0, String(badOffset));
}

/* -------------------------------------- 8. colours, the square, degenerate */

{
  let bad = 0;
  for (let layer = 0; layer <= 99; layer++) {
    if (C.colorIndex("hex", layer, "one") !== 0) bad++;
    if (C.colorIndex("tri", layer, "one") !== 0) bad++;
    if (C.colorIndex("hex", layer, "two") !== 0) bad++;
    if (C.colorIndex("tri", layer, "two") !== 1) bad++;
    if (C.colorIndex("hex", layer, "bands") !== layer % 10) bad++;
    if (C.colorIndex("tri", layer, "bands") !== layer % 10) bad++;
    if (C.colorIndex("hex", layer, 2) !== layer % 10) bad++;
  }
  check("colour indices: one colour, two colours, and bands cycling over ten, for layers 0..99", bad === 0, String(bad));
  equal("band layer 10 wraps to colour 0", C.colorIndex("hex", 10, "bands"), 0);
  equal("band layer 16 wraps to colour 6", C.colorIndex("tri", 16, "bands"), 6);

  const random = rng(777);
  let badSquare = 0;
  for (let k = 0; k < 200; k++) {
    let st = {
      A: P(random() * 400, random() * 400),
      B: P(random() * 400, random() * 400),
      C: P(random() * 400, random() * 400),
      layers: 3, colorMode: "two",
    };
    // Equalise the sides first, as the hinges would.
    st = C.withPoint(st, "A", C.constrainPoint(st, "A", st.A));
    st = C.withPoint(st, "C", C.constrainPoint(st, "C", st.C));
    const info = C.rhombusInfo(st);
    const sq = C.makeSquare(st);
    const sqInfo = C.rhombusInfo(sq);
    if (!sqInfo.isSquare) badSquare++;
    if (!near(sqInfo.side, info.side, 1e-9)) badSquare++;
    const centreBefore = mul(add(st.A, st.C), 0.5);
    const centreAfter = mul(add(sq.A, sq.C), 0.5);
    if (!pointNear(centreBefore, centreAfter, 1e-9)) badSquare++;
    if (C.result(sq) !== "done") badSquare++;
  }
  check("200 random hinges: Make square keeps centre and side, and finishes", badSquare === 0, String(badSquare));

  const flat = { A: P(5, 5), B: P(5, 5), C: P(5, 5), layers: 2, colorMode: "one" };
  const flatSquare = C.makeSquare(flat);
  check("a collapsed rhombus stays finite under Make square",
    [flatSquare.A, flatSquare.B, flatSquare.C].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
  check("a collapsed rhombus is not finished", C.result(flat) === null);
  const mid = C.constrainPoint({ A: P(5, 5), B: P(0, 0), C: P(5, 5) }, "B", P(9, 9));
  check("B with A = C falls back to their midpoint, finitely", Number.isFinite(mid.x) && Number.isFinite(mid.y));
  const onCentre = C.constrainPoint({ A: P(0, 0), B: P(3, 4), C: P(3, 4) }, "A", P(3, 4));
  check("A with zero radius lands on B", pointNear(onCentre, P(3, 4)));
  const g = C.group(P(1, 1), P(1, 1), P(1, 1), 0);
  check("a collapsed group has finite vertices",
    [...g.hex, ...g.tri1, ...g.tri2].every((p) => Number.isFinite(p.x) && Number.isFinite(p.y)));
}

done("wells-tessellation");
