#!/usr/bin/env node
"use strict";

/*
 * Logic test for triangulation-dual/triangulation-dual-core.js.
 *
 *   node porting/check-triangulation-dual.mjs
 *
 * What is checked, and how far:
 *  - the applet's own method (corner placement, the 2-pixel crossing test, the
 *    refusals and their words, FullTest, Populate) against the core;
 *  - every triangulation of a convex n-gon for n = 4..10 (Catalan numbers
 *    2, 5, 14, 42, 132, 429, 1430), built by drawing diagonals through the
 *    core, with every claim of the page tested on each one: the dual is a tree,
 *    its nodes have at most three neighbours, it has at least two leaves, and
 *    a leaf is an ear;
 *  - a second transcription: triangles found as 3-cliques of the polygon plus
 *    diagonals, ears found by the geometric definition (the open chord V1V3 is
 *    inside the polygon), and the vertex colouring checked on every triangle;
 *  - Meisters' Two Ears Theorem on thousands of random simple (non-convex)
 *    polygons, triangulated by ear clipping and then run through the core.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("triangulation-dual/triangulation-dual-core.js", "TriangulationDualCore");

/** A small seeded generator, so a failure can be repeated. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/* ---------------------------------------------- helpers: the second method */

const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
const area2 = (pts) => pts.reduce((s, p, i) => {
  const q = pts[(i + 1) % pts.length];
  return s + (p.x * q.y - q.x * p.y);
}, 0);

/** Proper crossing of two segments by exact orientation tests. */
function properCross(a, b, c, d) {
  const d1 = cross(a, b, c), d2 = cross(a, b, d), d3 = cross(c, d, a), d4 = cross(c, d, b);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

/** Is a polygon (list of points) simple? Exact, all pairs of non-adjacent sides. */
function isSimple(pts) {
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (properCross(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) return false;
    }
  }
  return true;
}

function pointInTriangle(p, a, b, c) {
  const s1 = cross(a, b, p), s2 = cross(b, c, p), s3 = cross(c, a, p);
  return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);
}

/** Ear by the definition: the corner is convex and no other corner is in the triangle. */
function earsOf(pts) {
  const n = pts.length;
  const ccw = area2(pts) > 0 ? 1 : -1;
  const ears = [];
  for (let v = 0; v < n; v++) {
    const a = pts[(v + n - 1) % n], b = pts[v], c = pts[(v + 1) % n];
    if (cross(a, b, c) * ccw <= 0) continue;
    let empty = true;
    for (let k = 0; k < n && empty; k++) {
      if (k === v || k === (v + 1) % n || k === (v + n - 1) % n) continue;
      if (pointInTriangle(pts[k], a, b, c)) empty = false;
    }
    if (empty) ears.push(v);
  }
  return ears;
}

/** Ear clipping: the diagonals of one triangulation of a simple polygon. */
function earClip(pts) {
  const idx = pts.map((_, i) => i);
  const diags = [];
  const ccw = area2(pts) > 0 ? 1 : -1;
  while (idx.length > 3) {
    let clipped = false;
    for (let k = 0; k < idx.length; k++) {
      const ia = idx[(k + idx.length - 1) % idx.length], ib = idx[k], ic = idx[(k + 1) % idx.length];
      const a = pts[ia], b = pts[ib], c = pts[ic];
      if (cross(a, b, c) * ccw <= 0) continue;
      if (idx.some((m) => m !== ia && m !== ib && m !== ic && pointInTriangle(pts[m], a, b, c))) continue;
      diags.push([Math.min(ia, ic), Math.max(ia, ic)]);
      idx.splice(k, 1);
      clipped = true;
      break;
    }
    if (!clipped) return null;
  }
  return diags;
}

/** Triangles as the 3-cliques of the graph: sides plus diagonals. */
function cliques(n, drawn) {
  const adj = Array.from({ length: n }, () => new Set());
  const add = (a, b) => { adj[a].add(b); adj[b].add(a); };
  for (let i = 0; i < n; i++) add(i, (i + 1) % n);
  for (const [a, b] of drawn) add(a, b);
  const out = [];
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) {
    if (adj[a].has(b) && adj[a].has(c) && adj[b].has(c)) out.push([a, b, c]);
  }
  return out;
}

/** Union-find connectivity of the dual. */
function isTree(count, edges) {
  if (edges.length !== count - 1) return false;
  const p = Array.from({ length: count }, (_, i) => i);
  const find = (x) => (p[x] === x ? x : (p[x] = find(p[x])));
  for (const [a, b] of edges) {
    const ra = find(a), rb = find(b);
    if (ra === rb) return false;
    p[ra] = rb;
  }
  return true;
}

/** Every claim of the page and the applet about one finished triangulation. */
function claims(state, T) {
  const n = state.n;
  const tris = T.triangles.map((t) => t.join(","));
  const want = cliques(n, state.drawn).map((t) => t.join(","));
  const sameTriangles = JSON.stringify([...tris].sort()) === JSON.stringify([...want].sort());
  const count = T.triangles.length === n - 2;
  const tree = isTree(T.triangles.length, T.dual);
  const deg = Math.max(0, ...T.degree) <= 3;
  const leaves = T.degree.filter((d) => d <= 1).length;
  const twoLeaves = leaves >= 2;
  // a leaf is an ear: the polygon's own ear definition says the same
  const geoEars = earsOf(state.pts);
  const leafTips = T.ears.map((e) => e.tip).sort((a, b) => a - b);
  const leafIsEar = leafTips.every((v) => geoEars.includes(v)) && T.ears.length === leaves;
  const proper = T.triangles.every((t) => new Set(t.map((v) => T.colors[v])).size === 3);
  const areaSum = T.triangles.reduce((s, t) => s + Math.abs(cross(state.pts[t[0]], state.pts[t[1]], state.pts[t[2]])), 0);
  const areaOk = Math.abs(areaSum - Math.abs(area2(state.pts))) < 1e-6;
  return { sameTriangles, count, tree, deg, twoLeaves, leafIsEar, proper, areaOk };
}

/* ------------------------------------------------------------ 1. the rules */

{
  equal("applet's messages, in its order", C.MESSAGES, [
    "A diagonal of zero length? Indeed!",
    "Diagonals should not cross.",
    "Diagonals should not cross sides.",
    "Please reset the board.",
    "Sides should not cross.",
    "Outside diagonals make no sense.",
  ]);
  equal("spinner range 4..40, start 5", [C.MIN_N, C.MAX_N, C.START_N], [4, 40, 5]);
  equal("n is clamped", [C.clampN(3), C.clampN(41), C.clampN(17.4), C.clampN("x")], [4, 40, 17, 5]);

  const s = C.start({ rng: seeded(1) });
  check("a new board has 5 corners, nothing drawn", s.n === 5 && s.pts.length === 5 && s.drawn.length === 0);
  check("it is not finished", !C.finished(s));
  equal("a pentagon needs n-3 = 2 diagonals", [C.finished(s), C.finished({ ...s, drawn: [[0, 2]] }), C.finished({ ...s, drawn: [[0, 2], [0, 3]] })], [false, false, true]);
}

/* ---------------------------------------------- 2. corner placement (MakeDots) */

{
  let allOk = true, order = true;
  for (let n = 4; n <= 40; n++) {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seeded(seed * 97 + n);
      const pts = C.makeDots(n, rng);
      const cx = C.WIDTH / 2, cy = C.HEIGHT / 2, r = Math.min(C.WIDTH, C.HEIGHT) / 2 - 26;
      const step = (2 * Math.PI) / n;
      let prev = -Infinity;
      pts.forEach((p, i) => {
        const rr = Math.hypot(p.x - cx, p.y - cy);
        if (Math.abs(rr - r) > 1.5 || !Number.isInteger(p.x) || !Number.isInteger(p.y)) allOk = false;
        let a = Math.atan2(p.y - cy, p.x - cx);
        while (a < i * step - step / 2) a += 2 * Math.PI;
        // the corner's angle is i*step plus a jitter in (-step/4.4, step/4.4)
        if (Math.abs(a - i * step) > step / 4.4 + 0.02) allOk = false;
        if (a <= prev) order = false;
        prev = a;
      });
    }
  }
  check("every corner is a whole pixel on the circle, within the applet's angular jitter, n = 4..40", allOk);
  check("corners keep their order round the circle (a convex polygon)", order);
  let convex = true;
  for (let n = 4; n <= 40; n++) {
    const pts = C.makeDots(n, seeded(n));
    if (!isSimple(pts)) convex = false;
  }
  check("a fresh board is always a simple polygon", convex);
}

/* ---------- 3. the crossing test against the applet's InsideSegment formula */

{
  // Second transcription of SegmentsCross: Intersect the two lines, then ask
  // |d(A,B) - d(A,P) - d(P,B)| < 2 for both segments.
  function lines(p1, p2, p3, p4) {
    const a1 = p2.y - p1.y, b1 = p1.x - p2.x, c1 = a1 * p1.x + b1 * p1.y;
    const a2 = p4.y - p3.y, b2 = p3.x - p4.x, c2 = a2 * p3.x + b2 * p3.y;
    const det = a1 * b2 - a2 * b1;
    if (det === 0) return null;
    return { x: (b2 * c1 - b1 * c2) / det, y: (a1 * c2 - a2 * c1) / det };
  }
  const D = (p, q) => Math.sqrt((p.x - q.x) ** 2 + (p.y - q.y) ** 2);
  const inside = (p, a, b) => Math.abs(D(a, b) - D(a, p) - D(p, b)) < 2;
  const rng = seeded(7);
  let same = 0, differ = 0;
  for (let t = 0; t < 20000; t++) {
    const P = () => ({ x: Math.floor(rng() * 460), y: Math.floor(rng() * 340) });
    const [a, b, c, d] = [P(), P(), P(), P()];
    const m = lines(a, b, c, d);
    const want = m && inside(m, a, b) && inside(m, c, d) ? m : null;
    const got = C.segmentsCross(a, b, c, d);
    if ((want === null) === (got === null) && (!want || Math.hypot(want.x - got.x, want.y - got.y) < 1e-6)) same++;
    else differ++;
  }
  check("segmentsCross matches the applet's formula on 20000 random pairs", differ === 0, `${differ} differ`);

  // away from the 2-pixel slack it is the usual proper crossing
  let wrong = 0;
  const rng2 = seeded(11);
  for (let t = 0; t < 20000; t++) {
    const P = () => ({ x: Math.floor(rng2() * 460), y: Math.floor(rng2() * 340) });
    const [a, b, c, d] = [P(), P(), P(), P()];
    const near = (p, u, v) => Math.abs(cross(u, v, p)) / (D(u, v) || 1) < 4;
    if (near(a, c, d) || near(b, c, d) || near(c, a, b) || near(d, a, b)) continue;
    const got = C.segmentsCross(a, b, c, d) !== null;
    if (got !== properCross(a, b, c, d)) wrong++;
  }
  check("away from the 2-pixel slack it agrees with an exact orientation test", wrong === 0, `${wrong} wrong`);
}

/* ---------------------- 4. the inside test (java.awt.Polygon.contains) */

{
  const rng = seeded(5);
  let bad = 0, tested = 0;
  for (let t = 0; t < 3000; t++) {
    const n = 4 + Math.floor(rng() * 8);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI, r = 40 + rng() * 130;
      pts.push({ x: Math.round(230 + r * Math.cos(a)), y: Math.round(170 + r * Math.sin(a)) });
    }
    if (!isSimple(pts)) continue;
    for (let k = 0; k < 20; k++) {
      const p = { x: rng() * 460 + 0.37, y: rng() * 340 + 0.21 };
      // winding number, by angles: a point not on an edge is inside iff it winds
      let w = 0;
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        const a1 = Math.atan2(a.y - p.y, a.x - p.x), a2 = Math.atan2(b.y - p.y, b.x - p.x);
        let d = a2 - a1;
        while (d > Math.PI) d -= 2 * Math.PI;
        while (d < -Math.PI) d += 2 * Math.PI;
        w += d;
      }
      const inside = Math.abs(w) > Math.PI;
      tested++;
      if (inside !== C.polygonContains(pts, p.x, p.y)) bad++;
    }
  }
  check("polygonContains agrees with the winding number", bad === 0 && tested > 10000, `${bad} of ${tested}`);
}

/* ---- 5. every triangulation of a convex n-gon, n = 4..10, through the core */

{
  const catalan = { 4: 2, 5: 5, 6: 14, 7: 42, 8: 132, 9: 429, 10: 1430 };
  for (let n = 4; n <= 10; n++) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI;
      pts.push({ x: Math.round(230 + 150 * Math.cos(a)), y: Math.round(170 + 150 * Math.sin(a)) });
    }
    const base = { n, pts, drawn: [] };
    const seen = new Set();
    const stack = [base];
    let finishedCount = 0;
    const claimsOk = { sameTriangles: true, count: true, tree: true, deg: true, twoLeaves: true, leafIsEar: true, proper: true, areaOk: true };
    let refusedFinished = true;
    let allEarsConvex = true;
    while (stack.length) {
      const s = stack.pop();
      const key = s.drawn.map((d) => d.join("-")).sort().join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      if (C.finished(s)) {
        finishedCount++;
        const T = C.triangulate(s);
        if (!T) { claimsOk.count = false; continue; }
        const r = claims(s, T);
        for (const k of Object.keys(claimsOk)) if (!r[k]) claimsOk[k] = false;
        // a finished board accepts nothing more
        const extra = C.addDiagonal(s, 0, 2);
        if (extra.state !== null || extra.message !== C.MESSAGES[3]) refusedFinished = false;
        if (T.ears.length < 2) allEarsConvex = false;
        continue;
      }
      for (let a = 0; a < n; a++) for (let b = a + 2; b < n; b++) {
        if (a === 0 && b === n - 1) continue;
        const r = C.addDiagonal(s, a, b);
        if (r.state) stack.push(r.state);
      }
    }
    equal(`n = ${n}: ${catalan[n]} triangulations (Catalan number C(n-2))`, finishedCount, catalan[n]);
    if (n === 4 || n === 10) {
      for (const [k, v] of Object.entries(claimsOk)) check(`n = ${n}, all triangulations: ${k}`, v);
    } else {
      check(`n = ${n}, all triangulations: every claim holds`, Object.values(claimsOk).every(Boolean));
    }
    check(`n = ${n}: a finished board refuses more diagonals ("Please reset the board.")`, refusedFinished);
    check(`n = ${n}: at least two ears (leaves) in every triangulation`, allEarsConvex);
  }
}

/* ------------- 6. random fresh boards: the applet's own start, n = 4..40 */

{
  const rng = seeded(99);
  let boards = 0, bad = 0;
  const failed = {};
  for (let n = 4; n <= 40; n++) {
    for (let rep = 0; rep < 12; rep++) {
      let s = C.start({ n, rng });
      // draw random diagonals until the core says it is complete
      let guard = 0;
      while (!C.finished(s) && guard++ < 4000) {
        const a = Math.floor(rng() * n), b = Math.floor(rng() * n);
        const r = C.addDiagonal(s, a, b);
        if (r.state) s = r.state;
      }
      boards++;
      const T = C.triangulate(s);
      if (!T) { bad++; continue; }
      const r = claims(s, T);
      for (const [k, v] of Object.entries(r)) if (!v) { bad++; failed[k] = (failed[k] || 0) + 1; }
      // the mean ears: the page says two at least
    }
  }
  check(`random boards (n = 4..40): triangulated, tree, degree <= 3, >= 2 leaves = ears, 3-coloured (${boards} boards)`, bad === 0, JSON.stringify(failed));
}

/* --- 7. Two Ears Theorem on random simple, non-convex polygons (ear clipping) */

{
  const rng = seeded(2024);
  let grazing = 0, polys = 0, coreAccepted = 0, noTwoEars = 0, overlapAll = 0, tooFew = 0, badClaims = 0, leafMismatch = 0;
  for (let t = 0; t < 6000; t++) {
    const n = 4 + Math.floor(rng() * 12);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI + (rng() - 0.5) * (Math.PI / n);
      const r = 30 + rng() * 120;
      pts.push({ x: Math.round(230 + r * Math.cos(a)), y: Math.round(170 + r * Math.sin(a)) });
    }
    if (!isSimple(pts)) continue;
    polys++;
    // Meisters: at least two ears, and two of them with disjoint interiors
    const ears = earsOf(pts);
    if (ears.length < 2) noTwoEars++;
    const tri = (v) => [pts[(v + n - 1) % n], pts[v], pts[(v + 1) % n]];
    let nonOverlap = false;
    for (let i = 0; i < ears.length && !nonOverlap; i++) for (let j = i + 1; j < ears.length && !nonOverlap; j++) {
      const A = tri(ears[i]), B = tri(ears[j]);
      // interiors are disjoint iff some side line of one separates (weakly) the two triangles
      const sep = (X, Y) => {
        const o = area2(X) > 0 ? 1 : -1;
        for (let k = 0; k < 3; k++) {
          const a = X[k], b = X[(k + 1) % 3];
          if (Y.every((p) => cross(a, b, p) * o <= 0)) return true;
        }
        return false;
      };
      if (sep(A, B) || sep(B, A)) nonOverlap = true;
    }
    if (!nonOverlap) overlapAll++;

    // the dual of an ear-clipping triangulation, through the core
    const diags = earClip(pts);
    let s = { n, pts, drawn: [] };
    let ok = !!diags;
    if (ok) for (const [a, b] of diags) {
      const r = C.addDiagonal(s, a, b);
      if (!r.state) { ok = false; break; }
      s = r.state;
    }
    if (!ok) continue; // the applet's 2-pixel rule or midpoint test refused one: nothing to compare
    coreAccepted++;
    const T = C.triangulate(s);
    if (!T) {
      // The applet's 2-pixel slack: a diagonal that grazes a corner is read as
      // crossing the side next to it. Then FullTest says so, near a corner.
      const f = C.fullTest(s);
      const nearCorner = f.alarm && pts.some((p) => Math.hypot(p.x - f.alarm.x, p.y - f.alarm.y) < 2.5);
      if (f.ok || f.message !== C.MESSAGES[2] || !nearCorner) badClaims++;
      else grazing++;
      continue;
    }
    const r = claims(s, T);
    if (!(r.sameTriangles && r.count && r.tree && r.deg && r.twoLeaves && r.proper && r.areaOk)) badClaims++;
    if (!r.leafIsEar) leafMismatch++;
    if (T.ears.length < 2) tooFew++;
  }
  check(`Meisters: every simple polygon has two ears (${polys} random polygons)`, polys > 1000 && noTwoEars === 0, `${noTwoEars} without`);
  check("Meisters: two of those ears never overlap", overlapAll === 0, `${overlapAll} polygons`);
  check(`the core accepts ear-clipping diagonals on most non-convex polygons (${coreAccepted} of ${polys})`, coreAccepted > polys * 0.9);
  check("non-convex: triangles = 3-cliques, n-2 of them, dual a tree, degree <= 3, area adds up", badClaims === 0, `${badClaims} wrong`);
  check("non-convex: every leaf of the dual is an ear by the geometric definition", leafMismatch === 0, `${leafMismatch} wrong`);
  check("the only boards FullTest rejects are diagonals grazing a corner (the 2-pixel slack)", grazing < polys * 0.1, `${grazing}`);
  check("non-convex: the dual has at least two leaves", tooFew === 0, `${tooFew} polygons`);
}

/* -------- 8. the page's remark about triangles: the theorem excludes them */

{
  // A triangle is its own ear three times over, and the three ears overlap.
  const tri = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 80 }];
  equal("a triangle has 3 ears (every corner)", earsOf(tri), [0, 1, 2]);
  // Its dual is a single node: no leaf pair, which is why the page excludes it.
  // (n = 3 is outside the applet's spinner, so the core cannot draw it.)
  equal("the applet's smallest polygon is a quadrilateral", C.MIN_N, 4);
}

/* ------------------------------------------------ 9. refusals, in the applet's words */

{
  const rng = seeded(3);
  const s = C.start({ n: 8, rng });
  let r = C.addDiagonal(s, 3, 3);
  check("zero length", r.state === null && r.message === C.MESSAGES[0]);
  r = C.addDiagonal(s, 2, 3);
  check("neighbours are refused with the applet's third message", r.state === null && r.message === C.MESSAGES[2]);
  r = C.addDiagonal(s, 0, 7);
  check("the closing side 7-0 is a neighbour pair too", r.state === null && r.message === C.MESSAGES[2]);
  const a = C.addDiagonal(s, 0, 4).state;
  check("a long diagonal is accepted", a && a.drawn.length === 1 && a.drawn[0][0] === 0 && a.drawn[0][1] === 4);
  const b = C.addDiagonal(a, 2, 6);
  check("a crossing diagonal is refused and the crossing point reported", b.state === null && b.message === C.MESSAGES[1] && b.alarm && Number.isFinite(b.alarm.x));
  const c = C.addDiagonal(a, 4, 0);
  check("the same diagonal again is refused (the applet allowed it)", c.state === null && c.message === C.REPEATED);
  const d = C.addDiagonal(a, 0, 2).state;
  check("a diagonal sharing a corner with another is fine", d && d.drawn.length === 2);
  check("pop takes back the last diagonal", JSON.stringify(C.pop(d).drawn) === JSON.stringify(a.drawn) && C.pop(s) === null);
  check("addDiagonal does not change the board it is given", s.drawn.length === 0 && a.drawn.length === 1);

  // outside diagonals: a dent in the polygon
  const dent = { n: 5, pts: [{ x: 50, y: 50 }, { x: 400, y: 50 }, { x: 400, y: 300 }, { x: 225, y: 100 }, { x: 50, y: 300 }], drawn: [] };
  const o = C.addDiagonal(dent, 2, 4);
  check("a diagonal outside the polygon is refused", o.state === null && o.message === C.MESSAGES[5]);
  check("a diagonal inside a dented polygon is accepted", C.addDiagonal(dent, 1, 3).state !== null);
  check("nearest corner (Manhattan distance)", C.findNearest(s, s.pts[5].x + 3, s.pts[5].y - 2) === 5);
}

/* ---------------------------- 10. moving a corner: FullTest, as the applet does */

{
  const rng = seeded(8);
  let s = C.start({ n: 6, rng });
  check("a fresh board passes FullTest", C.fullTest(s).ok);
  s = C.addDiagonal(s, 0, 3).state;
  s = C.addDiagonal(s, 0, 2).state;
  s = C.addDiagonal(s, 3, 5).state;
  check("three diagonals make a triangulation", C.finished(s) && C.triangulate(s) !== null);
  equal("it has n - 2 = 4 triangles", C.triangulate(s).triangles.length, 4);

  // drag corner 1 across the polygon: sides cross
  const bow = C.withPoint(s, 1, { x: s.pts[4].x, y: s.pts[4].y + 40 });
  const t = C.fullTest(bow);
  check("a corner dragged through the polygon makes sides (or diagonals) cross", !t.ok && t.alarm && t.message !== null);
  check("no triangulation while the board is invalid", C.triangulate(bow) === null);

  // a diagonal falls outside when a corner is pushed in
  const dent = { n: 5, pts: [{ x: 50, y: 50 }, { x: 400, y: 50 }, { x: 400, y: 300 }, { x: 225, y: 200 }, { x: 50, y: 300 }], drawn: [[1, 4]] };
  check("diagonal 1-4 is inside before the dent", C.fullTest(dent).ok);
  const pushed = C.withPoint(dent, 3, { x: 225, y: 20 });
  const t2 = C.fullTest(pushed);
  check("pushing corner 3 above the diagonal leaves it outside", !t2.ok && t2.message !== null);
  check("withPoint changes only that corner", s.pts[0] === C.withPoint(s, 1, { x: 1, y: 1 }).pts[0] && C.withPoint(s, 1, { x: 1, y: 1 }).pts[1].x === 1);
}

/* ----------------------------- 11. the dual: a worked example (hexagon) */

{
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 2 * Math.PI;
    pts.push({ x: Math.round(230 + 150 * Math.cos(a)), y: Math.round(170 + 150 * Math.sin(a)) });
  }
  // a fan from corner 0
  let s = { n: 6, pts, drawn: [] };
  for (const b of [2, 3, 4]) s = C.addDiagonal(s, 0, b).state;
  const T = C.triangulate(s);
  equal("fan triangulation: triangles", T.triangles, [[0, 1, 2], [0, 2, 3], [0, 3, 4], [0, 4, 5]]);
  equal("fan: dual is a path 0-1-2-3", T.dual, [[0, 1], [1, 2], [2, 3]]);
  equal("fan: two leaves, the ears at corners 1 and 5", T.ears.map((e) => e.tip), [1, 5]);
  // a triangle in the middle: the dual is a star with three leaves
  let t = { n: 6, pts, drawn: [] };
  for (const [a, b] of [[0, 2], [2, 4], [0, 4]]) t = C.addDiagonal(t, a, b).state;
  const U = C.triangulate(t);
  equal("inner triangle: dual is a star", U.degree.slice().sort(), [1, 1, 1, 3]);
  equal("inner triangle: three ears", U.ears.map((e) => e.tip).sort(), [1, 3, 5]);
  check("the star is the most leaves a hexagon can have, 3", U.ears.length === 3);
}

done("triangulation-dual");
