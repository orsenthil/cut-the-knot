#!/usr/bin/env node
"use strict";

/*
 * Logic test for translated-triangles/translated-triangles-core.js.
 *
 *   node porting/check-translated-triangles.mjs
 *
 * Checks every claim of the page on a seeded family of thousands of triangles
 * (acute, right-ish, obtuse, thin, equilateral, isosceles) and on a grid:
 *  - the three corner triangles are translates of one another (by AF and FE);
 *  - the incenters, circumcenters, centroids and orthocenters of the three
 *    corner triangles each form a triangle with the same side vectors as the
 *    corner triangle, i.e. S and T are equal, parallel and equally oriented;
 *  - the core's incenter/circumcenter agree with a second transcription of
 *    the applet's own construction (angle bisectors by rotation; the
 *    perpendicular bisectors);
 *  - S and T are the same place only for an equilateral triangle.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("translated-triangles/translated-triangles-core.js", "TranslatedTrianglesCore");

// A small seeded generator, so a failure can be reproduced.
let seed = 123456789;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

const near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearP = (p, q, tol = 1e-7) => near(p.x, q.x, tol) && near(p.y, q.y, tol);
const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const area2 = (t) => (t[1].x - t[0].x) * (t[2].y - t[0].y) - (t[1].y - t[0].y) * (t[2].x - t[0].x);
const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });

/* ----- a second transcription of the applet's own construction (GeoSDoub) ----- */

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
function intersect(a, da, b, db) {
  // lines a + s*da and b + t*db
  const d = da.x * db.y - da.y * db.x;
  const s = ((b.x - a.x) * db.y - (b.y - a.y) * db.x) / d;
  return { x: a.x + s * da.x, y: a.y + s * da.y };
}
function rotate(v, ang) {
  return { x: v.x * Math.cos(ang) - v.y * Math.sin(ang), y: v.x * Math.sin(ang) + v.y * Math.cos(ang) };
}
function appletIncenter(p, q, r) {
  // ComputeAngle: acos((|PQ|^2 + |PR|^2 - |QR|^2)/2 /(|PQ||PR|)); then rotate the side by half the angle
  const ang = (v, a, b) => Math.acos(
    ((dist(v, a) ** 2 + dist(v, b) ** 2 - dist(a, b) ** 2) / 2) / dist(v, a) / dist(v, b));
  const orient = Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  const halfP = ang(p, q, r) / 2, halfQ = ang(q, r, p) / 2;
  const dp = rotate(sub(q, p), orient * halfP);
  const dq = rotate(sub(r, q), orient * halfQ);
  return intersect(p, dp, q, dq);
}
function appletCircumcenter(p, q, r) {
  const m1 = mid(p, q), m2 = mid(p, r);
  const d1 = { x: -(q.y - p.y), y: q.x - p.x }, d2 = { x: -(r.y - p.y), y: r.x - p.x };
  return intersect(m1, d1, m2, d2);
}

/* ----- the family of triangles ----- */

const triangles = [];
for (let n = 0; n < 3000; n++) {
  const V = [0, 1, 2].map(() => ({ x: 14 + rnd() * 372, y: 14 + rnd() * 272 }));
  if (Math.abs(area2(V)) > 60) triangles.push({ V });
}
for (let n = 0; n < 200; n++) triangles.push(C.start(rnd)); // the applet's own starts
triangles.push({ V: [{ x: 100, y: 200 }, { x: 300, y: 200 }, { x: 200, y: 200 - 100 * Math.sqrt(3) }] }); // equilateral
triangles.push({ V: [{ x: 50, y: 250 }, { x: 350, y: 250 }, { x: 50, y: 50 }] }); // right
triangles.push({ V: [{ x: 50, y: 250 }, { x: 350, y: 250 }, { x: 200, y: 245 }] }); // very flat obtuse

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start(() => 0.5);
  const r = C.BOARD.height / 3;
  check("a start has three corners", s.V.length === 3);
  // with rand = 0.5 the nudge is zero: corners at 0, 120, 240 degrees
  check("start with rand 0.5 puts corner 0 straight below the centre (sin 0, cos 0)",
    nearP(s.V[0], { x: 200, y: 150 + r }));
  const rs = Array.from({ length: 50 }, () => C.start(rnd));
  check("every random start lies on the board", rs.every((t) => t.V.every((p) => p.x >= 0 && p.x <= 400 && p.y >= 0 && p.y <= 300)));
  check("every random start is a real triangle", rs.every((t) => !C.compute(t).flat));
  check("corners of a start stay about 120 degrees apart (each corner nudged by up to 22.5 degrees)",
    rs.every((t) => t.V.every((p, i) => {
      const q = t.V[(i + 1) % 3];
      const a = Math.atan2(p.x - 200, p.y - 150), b = Math.atan2(q.x - 200, q.y - 150);
      const d = ((b - a) * 180 / Math.PI + 720) % 360;
      return d > 120 - 45.1 && d < 120 + 45.1;
    })));

  const t = { V: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 100 }] };
  const m = C.withVertex(t, 1, { x: 9999, y: -50 });
  equal("a corner dragged off the board is held at the margin", m.V[1], { x: 386, y: 14 });
  equal("withVertex leaves the other corners", [m.V[0], m.V[2]], [t.V[0], t.V[2]]);
  equal("withVertex does not change its argument", t.V[1], { x: 100, y: 0 });
  const tr = C.translate({ V: [{ x: 100, y: 100 }, { x: 200, y: 100 }, { x: 100, y: 200 }] }, 5000, -5000);
  equal("translate stops at the board edge, keeping the shape", tr.V, [{ x: 286, y: 14 }, { x: 386, y: 14 }, { x: 286, y: 114 }]);
  const flat = { V: [{ x: 10, y: 10 }, { x: 20, y: 20 }, { x: 30, y: 30 }] };
  const gf = C.compute(flat);
  check("a flat triangle is flagged and has no incenters or circumcenters", gf.flat && gf.inc === null && gf.circ === null);
}

/* ------------------------------------------- 2. the page's claims, every case */

{
  let ok = {
    midpoints: true, corners: true, translateAF: true, translateFE: true,
    inc: true, circ: true, cen: true, ortho: true, half: true, areaQuarter: true,
    orient: true, shiftConst: true, sepInc: true, sepCirc: true, radii: true,
    sidesEqual: true, bisect: true, perp: true,
  };
  for (const t of triangles) {
    const g = C.compute(t);
    const [A, B, Cc] = t.V;
    const [D, E, F] = g.M;
    if (!(nearP(D, mid(B, Cc)) && nearP(E, mid(Cc, A)) && nearP(F, mid(A, B)))) ok.midpoints = false;
    // corner triangles are AEF, BFD, CDE (the applet's order)
    const [c0, c1, c2] = g.corners;
    if (!(nearP(c0[1], E) && nearP(c0[2], F) && nearP(c1[1], F) && nearP(c1[2], D) && nearP(c2[1], D) && nearP(c2[2], E))) ok.corners = false;
    // FDB is AEF translated by AF: A->F, E->D, F->B
    const af = sub(F, A);
    if (!(nearP(F, { x: A.x + af.x, y: A.y + af.y }) && nearP(D, { x: E.x + af.x, y: E.y + af.y }) && nearP(B, { x: F.x + af.x, y: F.y + af.y }))) ok.translateAF = false;
    // ECD is FDB translated by FE (= BD): F->E, D->C, B->D
    const fe = sub(E, F);
    if (!(nearP(E, { x: F.x + fe.x, y: F.y + fe.y }) && nearP(Cc, { x: D.x + fe.x, y: D.y + fe.y }) && nearP(D, { x: B.x + fe.x, y: B.y + fe.y }))) ok.translateFE = false;
    if (!(nearP(fe, sub(D, B)))) ok.translateFE = false;

    for (const [name, key] of [["inc", "inc"], ["circ", "circ"], ["cen", "cen"], ["ortho", "ortho"]]) {
      const P = g[key];
      if (!P) { ok[name] = false; continue; }
      // consecutive centres differ by the translation vectors AF, FE, and the last pair closes the loop
      if (!(nearP(sub(P[1], P[0]), af, 1e-6) && nearP(sub(P[2], P[1]), fe, 1e-6))) ok[name] = false;
      // so the triangle of centres has the sides of AEF, in the same order and direction
      const side = (i, j) => sub(P[j], P[i]);
      const half = (i, j) => ({ x: (t.V[j].x - t.V[i].x) / 2, y: (t.V[j].y - t.V[i].y) / 2 });
      if (!(nearP(side(0, 1), half(0, 1), 1e-6) && nearP(side(1, 2), half(1, 2), 1e-6) && nearP(side(2, 0), half(2, 0), 1e-6))) ok.half = false;
      if (!near(area2(P), area2(t.V) / 4, 1e-6)) ok.areaQuarter = false;
      if (Math.sign(area2(P)) !== Math.sign(area2(t.V))) ok.orient = false;
    }
    // S = T as shapes: the same three side vectors, and the same constant offset at every corner
    const off = sub(g.circ[0], g.inc[0]);
    for (let i = 0; i < 3; i++) {
      if (!nearP(sub(g.circ[i], g.inc[i]), off, 1e-6)) ok.shiftConst = false;
      if (!nearP(sub(g.circ[(i + 1) % 3], g.circ[i]), sub(g.inc[(i + 1) % 3], g.inc[i]), 1e-6)) ok.sidesEqual = false;
    }
    if (!nearP(C.shift(g), off)) ok.shiftConst = false;
    // S, T are the same place only if the offset is zero: O = I in AEF, i.e. AEF equilateral
    // (the incenter-circumcenter distance squared is R(R - 2r), zero iff equilateral)
    const sd = C.sides(g.corners[0]);
    const equi = Math.max(...sd) - Math.min(...sd) < 1e-6 * Math.max(...sd);
    if (equi !== (Math.hypot(off.x, off.y) < 1e-6 * Math.max(...sd))) ok.sepInc = false;
    // the second transcription of the applet
    for (let i = 0; i < 3; i++) {
      const [p, q, r] = g.corners[i];
      if (!nearP(g.inc[i], appletIncenter(p, q, r), 1e-6)) ok.bisect = false;
      if (!nearP(g.circ[i], appletCircumcenter(p, q, r), 1e-6)) ok.perp = false;
      // inradius is the average distance from the incenter to the three side lines
      const lineDist = (x, a, b) => Math.abs((b.x - a.x) * (a.y - x.y) - (a.x - x.x) * (b.y - a.y)) / dist(a, b);
      const d = [lineDist(g.inc[i], p, q), lineDist(g.inc[i], q, r), lineDist(g.inc[i], r, p)];
      if (!near((d[0] + d[1] + d[2]) / 3, g.inradii[i], 1e-6) || !near(d[0], d[1], 1e-6) || !near(d[1], d[2], 1e-6)) ok.radii = false;
      if (!(near(dist(g.circ[i], p), g.circumradii[i], 1e-6) && near(dist(g.circ[i], q), g.circumradii[i], 1e-6) && near(dist(g.circ[i], r), g.circumradii[i], 1e-6))) ok.radii = false;
    }
    // the three corner triangles are congruent (equal sides)
    const sorted = (t) => C.sides(t).sort((x, y) => x - y);
    const s0 = sorted(g.corners[0]);
    for (let i = 1; i < 3; i++) {
      const si = sorted(g.corners[i]);
      if (!(near(si[0], s0[0]) && near(si[1], s0[1]) && near(si[2], s0[2]))) ok.sepCirc = false;
    }
  }
  check(`${triangles.length} triangles: D, E, F are the midpoints of BC, CA, AB`, ok.midpoints);
  check("corner triangles are AEF, BFD, CDE in the applet's order", ok.corners);
  check("FDB is AEF translated by the vector AF (A->F, E->D, F->B)", ok.translateAF);
  check("ECD is FDB translated by FE, which equals BD", ok.translateFE);
  check("the incenters of the corner triangles are moved by AF then FE", ok.inc);
  check("the circumcenters are moved by AF then FE", ok.circ);
  check("the centroids are moved by AF then FE", ok.cen);
  check("the orthocenters are moved by AF then FE", ok.ortho);
  check("S and T (and the centroid and orthocenter triangles) have the sides of ABC halved", ok.half);
  check("S and T have a quarter of the area of ABC and the same orientation", ok.areaQuarter && ok.orient);
  check("T is S slid by one constant vector, so S = T as shapes (same sides, parallel, same orientation)", ok.shiftConst && ok.sidesEqual);
  check("S and T are in the same place exactly when the corner triangle is equilateral", ok.sepInc);
  check("the three corner triangles are congruent", ok.sepCirc);
  check("incenter agrees with the applet's bisector construction", ok.bisect);
  check("circumcenter agrees with the applet's perpendicular-bisector construction", ok.perp);
  check("inradius and circumradius are consistent with the centres", ok.radii);
}

/* ------------------------------------------ 3. a grid, and the equilateral case */

{
  let bad = 0, n = 0, same = 0;
  for (let ax = 0; ax <= 400; ax += 100) for (let ay = 0; ay <= 300; ay += 100)
    for (let bx = 0; bx <= 400; bx += 100) for (let by = 0; by <= 300; by += 100)
      for (let cx = 0; cx <= 400; cx += 100) for (let cy = 0; cy <= 300; cy += 100) {
        const t = { V: [{ x: ax, y: ay }, { x: bx, y: by }, { x: cx, y: cy }] };
        const g = C.compute(t);
        if (g.flat) { if (g.inc || g.circ) bad++; continue; }
        n++;
        const off = C.shift(g);
        for (let i = 0; i < 3; i++) {
          const o = sub(g.circ[i], g.inc[i]);
          if (!nearP(o, off, 1e-6)) bad++;
        }
        if (Math.hypot(off.x, off.y) < 1e-6) same++;
      }
  check(`grid of ${n} triangles: S = T as shapes in every one; flat ones have no centres`, bad === 0 && n > 5000, `bad ${bad}`);
  check("on the grid S and T never coincide (no equilateral triangle has integer corners)", same === 0);
  const eq = { V: [{ x: 100, y: 200 }, { x: 300, y: 200 }, { x: 200, y: 200 - 100 * Math.sqrt(3) }] };
  const g = C.compute(eq);
  check("equilateral: S and T are one and the same triangle", nearP(C.shift(g), { x: 0, y: 0 }));
  check("equilateral: all four centres coincide at the centroid of each corner triangle",
    g.inc.every((p, i) => nearP(p, g.cen[i]) && nearP(g.circ[i], g.cen[i]) && nearP(g.ortho[i], g.cen[i])));
  const iso = { V: [{ x: 100, y: 250 }, { x: 300, y: 250 }, { x: 200, y: 100 }] };
  check("isosceles but not equilateral: S and T are apart", Math.hypot(C.shift(C.compute(iso)).x, C.shift(C.compute(iso)).y) > 1);
}

done("translated-triangles");
