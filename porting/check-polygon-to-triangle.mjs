#!/usr/bin/env node
"use strict";

/*
 * Logic test for polygon-to-triangle/polygon-to-triangle-core.js.
 *
 *   node porting/check-polygon-to-triangle.mjs
 *
 * Three things are checked:
 *  1. the applet's controls and starting polygon (N = 3..40, default 7, random
 *     jitter PI/N, Reset) plus the tolerant collinearity test at its boundary;
 *  2. the cut-the-knot page's claims: an ear keeps its area all along the
 *     shear line, every convex triple is an ear, every randomly generated
 *     simple polygon has at least two ears, dropping a collinear neighbour
 *     keeps both convexity and area, and the process stops at a triangle;
 *  3. a second, literal transcription of the applet's Reset, GetParallelTo,
 *     PointInSegment.Compute/Upgrade, CheckDrag and ZoomIn/ZoomOut, compared
 *     with the core on thousands of positions, including the exact slide
 *     targets that remove a corner.
 */

import { loadCore, check, done, rng } from "./lib/load-core.mjs";

const C = loadCore("polygon-to-triangle/polygon-to-triangle-core.js", "PolygonToTriangleCore");

const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
const mul = (p, k) => ({ x: p.x * k, y: p.y * k });
const dot = (p, q) => p.x * q.x + p.y * q.y;
const cross = (p, q) => p.x * q.y - p.y * q.x;
const near = (a, b, tol = 1e-8) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const nearPoint = (p, q, tol = 1e-8) => near(p.x, q.x, tol) && near(p.y, q.y, tol);
const nearPoints = (as, bs, tol = 1e-8) =>
  as.length === bs.length && as.every((p, i) => nearPoint(p, bs[i], tol));
const shoelace = (pts) => {
  let twice = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    twice += cross(p, q);
  }
  return Math.abs(twice) / 2;
};
const ear = (a, b, c) => Math.abs(cross(sub(b, a), sub(c, a))) / 2;

/* ------------------------- a second transcription of the applet's own code */

const W = 400, H = 380;
const CX = W / 2, CY = (H * 10) / 19, R = Math.min(W, H) / 4;

/** PolygonToTriangleCanvas.Reset(): angle = 2*PI*i/N + random*PI/N. */
function appletReset(n, random) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const angle = ((2 * Math.PI) / n) * i + (random() * Math.PI) / n;
    pts.push({ x: CX + R * Math.cos(angle), y: CY + R * Math.sin(angle) });
  }
  return pts;
}

/** GeoSDoub.GetParallelTo(p, a, b) = p + 100*(a-b). */
function appletParallel(p, a, b) {
  return { x: p.x + 100 * (a.x - b.x), y: p.y + 100 * (a.y - b.y) };
}

/** GeoSDoub.NearestPoint(p, a, b), including its 0.1 early return. */
function appletNearest(p, a, b) {
  if (dot(sub(a, p), sub(a, p)) < 0.1) return { x: p.x, y: p.y };
  const d = sub(b, a);
  const t = dot(d, sub(p, a)) / dot(d, d);
  return add(a, mul(d, t));
}

/** PolygonToTriangleCanvas.IsCollinear(P, Q, R). */
function appletCollinear(P, Q, R) {
  const s = cross(sub(Q, P), sub(R, P));
  return Math.abs(s) < 50;
}

/** PointInSegment.Compute(P, Q, R) and Upgrade(). */
function appletCoefficient(P, Q, R) {
  return ((P.x - R.x) * (P.x - Q.x) + (P.y - R.y) * (P.y - Q.y)) /
    ((P.x - Q.x) ** 2 + (P.y - Q.y) ** 2);
}
function appletUpgrade(P, Q, coef) {
  return { x: P.x - coef * (P.x - Q.x), y: P.y - coef * (P.y - Q.y) };
}

/**
 * mousePressed + mouseDragged + mouseReleased on corner j. `target` is the
 * pointer position in board units; CheckDrag looks at PIS1 first, then PIS2.
 */
function appletShear(pts, j, target) {
  const n = pts.length;
  if (n <= 2) return { pts, dropped: -1 };
  const prev = (j + n - 1) % n, next = (j + 1) % n;
  const line2a = pts[j], line2b = appletParallel(pts[j], pts[prev], pts[next]);
  const moved = appletNearest(target, line2a, line2b);
  const cands = [
    { P: pts[(j + n - 2) % n], Q: moved, R: pts[prev], rIndex: prev },
    { P: pts[(j + 2) % n], Q: moved, R: pts[next], rIndex: next },
  ];
  const out = pts.map((p) => ({ x: p.x, y: p.y }));
  out[j] = moved;
  for (const c of cands) {
    if (!appletCollinear(c.P, c.Q, c.R)) continue;
    const coef = appletCoefficient(c.P, c.Q, c.R);
    out[c.rIndex] = appletUpgrade(c.P, c.Q, coef);
    out.splice(c.rIndex, 1);
    return { pts: out, dropped: c.rIndex, coef };
  }
  return { pts: out, dropped: -1 };
}

/** ZoomOut multiplies about getSize()/2; ZoomIn divides. The buttons swap. */
function appletZoom(pts, direction) {
  const factor = direction === "in" ? 1.2 : 1 / 1.2;
  return pts.map((p) => ({
    x: W / 2 + (p.x - W / 2) * factor,
    y: H / 2 + (p.y - H / 2) * factor,
  }));
}

/** Exact intersection used only to aim the pointer at a removal position. */
function intersection(a, b, c, d) {
  const r = sub(b, a), s = sub(d, c);
  const den = cross(r, s);
  if (!den) return null;
  return add(a, mul(r, cross(sub(c, a), s) / den));
}
function appletRemovalTarget(pts, j, side) {
  const n = pts.length;
  const prev = (j + n - 1) % n, next = (j + 1) % n;
  const P = side === "previous" ? pts[(j + n - 2) % n] : pts[(j + 2) % n];
  const R = side === "previous" ? pts[prev] : pts[next];
  return intersection(P, R, pts[j], appletParallel(pts[j], pts[prev], pts[next]));
}

/* ------------------------------------------- 1. controls and starting state */

{
  const s = C.start({});
  check("the applet starts with seven corners", s.n === 7 && s.points.length === 7);
  check("the starting corners sit on the applet's circle",
    s.points.every((p) => near(Math.hypot(p.x - 200, p.y - 200), 95, 1e-12)));
  check("the starting corners are spread in cyclic order",
    s.points.every((p, i) => {
      if (i === 0) return true;
      const a = Math.atan2(p.y - 200, p.x - 200);
      const previous = Math.atan2(s.points[i - 1].y - 200, s.points[i - 1].x - 200);
      const step = (a - previous + 2 * Math.PI) % (2 * Math.PI);
      return step > 0 && step < Math.PI;
    }));
  check("N is clamped to the spinner's 3..40 range",
    C.start({ n: 1 }).n === 3 && C.start({ n: 99 }).n === 40 &&
    C.start({ n: 5.6 }).n === 6 && C.start({ n: NaN }).n === 7);
  check("a seed makes the random picture repeatable",
    nearPoints(C.start({ seed: 42 }).points, C.start({ seed: 42 }).points) &&
    !nearPoints(C.start({ seed: 42, n: 9 }).points, C.start({ seed: 43, n: 9 }).points));
  check("nothing is done before the first change",
    C.result(C.start({})) === null && C.result(C.zoom(C.start({}), "in")) === "done");
  check("a reset keeps N and forgets the drag and removed corners",
    (() => {
      const s0 = C.setN(C.start({}), 12);
      const grabbed = C.grab(s0, 0);
      const after = C.reset(grabbed, { seed: 7 });
      return after.n === 12 && after.points.length === 12 && after.drag === null &&
        after.removed.length === 0 && after.moves === 0;
    })());
}

/* --------------------------------------------------- 2. the page's claims */

{
  // An ear's area depends on the base ac and the distance from b to ac. Sliding
  // b parallel to ac keeps both, for every corner and every position on the
  // line, not just at the two removal positions.
  let kept = 0, tested = 0;
  for (let n = 3; n <= 40; n++) {
    const pts = C.start({ n, seed: 1000 + n }).points;
    const s = C.start({ n, points: pts });
    for (let j = 0; j < n; j++) {
      const prev = (j + n - 1) % n, next = (j + 1) % n;
      const d = sub(pts[prev], pts[next]);
      const before = ear(pts[prev], pts[j], pts[next]);
      const g = C.grab(s, j);
      for (const t of [-3, -0.5, 0, 0.37, 2, 10]) {
        const target = add(pts[j], mul(d, t));
        const moved = C.dragTo(g, target);
        tested++;
        if (moved && near(ear(moved.points[prev], moved.points[j], moved.points[next]), before, 1e-10)) kept++;
      }
    }
  }
  check("sliding a corner along the parallel keeps the ear's area", kept === tested, `${kept}/${tested}`);

  // In a convex polygon every three successive corners make an ear: their
  // triangle is inside the polygon (check its centroid and edge midpoints).
  const insideConvex = (p, pts) => {
    let sign = 0;
    for (let i = 0; i < pts.length; i++) {
      const z = cross(sub(pts[(i + 1) % pts.length], pts[i]), sub(p, pts[i]));
      if (Math.abs(z) < 1e-10) continue;
      if (sign && Math.sign(z) !== sign) return false;
      sign = Math.sign(z);
    }
    return true;
  };
  let convexEars = 0, convexTriples = 0;
  for (let n = 3; n <= 40; n++) {
    const pts = C.start({ n, seed: 2000 + n }).points;
    for (let j = 0; j < n; j++) {
      const tri = [pts[(j + n - 1) % n], pts[j], pts[(j + 1) % n]];
      const probes = [tri,
        mul(add(tri[0], tri[1]), 0.5), mul(add(tri[1], tri[2]), 0.5),
        mul(add(tri[0], tri[2]), 0.5),
        mul(add(add(tri[0], tri[1]), tri[2]), 1 / 3)];
      convexTriples++;
      if (probes.every((p) => insideConvex(p, pts))) convexEars++;
    }
  }
  check("every successive triple of a convex polygon is an ear",
    convexEars === convexTriples, `${convexEars}/${convexTriples}`);

  // The page's parenthetical claim: every simple polygon with at least four
  // vertices has at least two ears. Build random star-shaped (hence simple)
  // polygons by sorting angles around a centre, then count ears independently.
  const segmentsCross = (a, b, c, d) => {
    const o = (p, q, r) => Math.sign(cross(sub(q, p), sub(r, p)));
    return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
  };
  const simple = (pts) => {
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        if (segmentsCross(pts[i], pts[(i + 1) % n], pts[j], pts[(j + 1) % n])) return false;
      }
    }
    return true;
  };
  const inTriangle = (p, a, b, c) => {
    const d1 = cross(sub(b, a), sub(p, a));
    const d2 = cross(sub(c, b), sub(p, b));
    const d3 = cross(sub(a, c), sub(p, c));
    return (d1 >= -1e-9 && d2 >= -1e-9 && d3 >= -1e-9) ||
      (d1 <= 1e-9 && d2 <= 1e-9 && d3 <= 1e-9);
  };
  const countEars = (pts) => {
    let count = 0;
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const a = pts[(i + n - 1) % n], b = pts[i], c = pts[(i + 1) % n];
      if (cross(sub(b, a), sub(c, b)) <= 1e-9) continue; // reflex or straight
      let empty = true;
      for (let k = 0; k < n; k++) {
        if (k === (i + n - 1) % n || k === i || k === (i + 1) % n) continue;
        if (inTriangle(pts[k], a, b, c)) { empty = false; break; }
      }
      if (empty) count++;
    }
    return count;
  };
  const r2 = rng(777);
  let simpleCount = 0, twoEars = 0, minEars = Infinity;
  for (let k = 0; k < 1500; k++) {
    const n = 4 + (k % 17);
    const pts = [];
    for (let i = 0; i < n; i++) {
      const angle = (2 * Math.PI * i) / n + (r2() - 0.5) * (Math.PI / n);
      const radius = 55 + r2() * 40;
      pts.push({ x: 200 + radius * Math.cos(angle), y: 200 + radius * Math.sin(angle) });
    }
    if (!simple(pts)) continue;
    simpleCount++;
    const ears = countEars(pts);
    minEars = Math.min(minEars, ears);
    if (ears >= 2) twoEars++;
  }
  check("every sampled simple polygon has at least two ears",
    simpleCount > 1400 && twoEars === simpleCount,
    `${twoEars}/${simpleCount}, fewest ${minEars}`);

  // The actual construction: dropping a collinear neighbour keeps the area
  // and convexity, and one corner goes away. Try every corner of every n.
  let reduced = 0, tried = 0;
  for (let n = 4; n <= 12; n++) {
    const pts = C.start({ n, seed: 3000 + n }).points;
    const before = shoelace(pts);
    for (let j = 0; j < n; j++) {
      for (const side of ["previous", "next"]) {
        const target = appletRemovalTarget(pts, j, side);
        if (!target) continue;
        const after = C.shear(C.start({ n, points: pts }), j, target);
        tried++;
        if (after && after.points.length === n - 1 && C.isConvex(after.points) &&
            near(shoelace(after.points), before, 1e-7)) reduced++;
      }
    }
  }
  check("both removal choices at every corner keep convexity and area",
    tried >= 140 && reduced === tried, `${reduced}/${tried}`);

  // Repeated reductions must reach a triangle of the original area.
  let reached = 0, areaKept = 0;
  for (let n = 4; n <= 20; n++) {
    let s = C.start({ n, seed: 4000 + n });
    const before = C.area(s);
    for (let step = 0; step <= n; step++) {
      if (s.points.length === 3) break;
      const targets = C.earTargets(s, 0);
      const target = targets.find((t) => t.point && Number.isFinite(t.point.x));
      if (!target) break;
      s = C.shear(s, 0, target.point);
      if (!s) break;
    }
    if (s.points.length === 3) reached++;
    if (near(C.area(s), before, 1e-7)) areaKept++;
  }
  check("repeated shearing reaches three corners", reached === 17, `${reached}/17`);
  check("the final triangle has the starting polygon's area", areaKept === 17, `${areaKept}/17`);

  // At a non-degenerate triangle the two candidate cross products are
  // ±twice the triangle's area, constant along the whole shear line, so no
  // further corner can line up. The page's "no further reduction" is true
  // there; the applet's tolerance only breaks it for a collapsed triangle.
  let locked = 0, triangles = 0, thinnest = Infinity;
  for (let n = 4; n <= 20; n++) {
    let s = C.start({ n, seed: 5000 + n });
    for (let step = 0; step <= n && s.points.length > 3; step++) {
      const target = C.earTargets(s, 0).find((t) => t.point && Number.isFinite(t.point.x));
      if (!target) break;
      s = C.shear(s, 0, target.point);
      if (!s) break;
    }
    if (s.points.length !== 3) continue;
    triangles++;
    thinnest = Math.min(thinnest, 2 * C.area(s));
    let stuck = true;
    for (let j = 0; j < 3 && stuck; j++) {
      const g = C.grab(s, j);
      const prev = (j + 2) % 3, next = (j + 1) % 3;
      const d = sub(s.points[prev], s.points[next]);
      for (const t of [-5, -1, 0, 0.5, 2, 7]) {
        const moved = C.dragTo(g, add(s.points[j], mul(d, t)));
        const done = moved ? C.finishDrag(moved) : null;
        if (!done || done.points.length !== 3) stuck = false;
      }
    }
    if (stuck) locked++;
  }
  check("a non-degenerate triangle cannot be reduced further",
    triangles === 17 && locked === 17, `${locked}/${triangles}, smallest cross ${thinnest.toFixed(1)}`);

  // The tolerance itself is part of the construction: the applet calls three
  // points collinear only when |cross(Q-P,R-P)| < 50.
  check("collinearity really cuts off at |cross| = 50",
    C.isCollinear({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 0.49 }) &&
    !C.isCollinear({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 0.51 }));

  // PointInSegment.Compute gives the parameter of R along PQ, and Upgrade
  // places R on that segment exactly, so the dependent dot stays on the side.
  {
    const P = { x: 10, y: 20 }, Q = { x: 110, y: 60 }, R = { x: 70, y: 48 };
    const t = C.coefficient(P, Q, R);
    const onSide = { x: P.x + t * (Q.x - P.x), y: P.y + t * (Q.y - P.y) };
    check("the stored coefficient is the projection onto the new side",
      near(t, dot(sub(R, P), sub(Q, P)) / dot(sub(Q, P), sub(Q, P))) &&
      Math.abs(cross(sub(Q, P), sub(onSide, P))) < 1e-9 && t > 0 && t < 1);
  }

  // The two buttons: "Zoom in" calls the applet's ZoomOut and grows the board
  // figure by 1.2, so its area grows by 1.44; "Zoom out" divides it.
  {
    const s = C.start({ n: 7, seed: 7 });
    const a = C.area(s);
    const bigger = C.zoom(s, "in"), smaller = C.zoom(s, "out");
    check("Zoom in grows and Zoom out shrinks about the canvas centre",
      near(C.area(bigger) / a, 1.44) && near(C.area(smaller) / a, 1 / 1.44) &&
      nearPoint(bigger.points[0],
        { x: 200 + (s.points[0].x - 200) * 1.2, y: 190 + (s.points[0].y - 190) * 1.2 }));
  }
}

/* ---------------------- 3. the same answers as a second transcription */

{
  const r = rng(20261128);
  let compared = 0, removals = 0, plain = 0, zoomed = 0;
  for (let k = 0; k < 6000; k++) {
    const n = 3 + (k % 38); // every option 3..40, many times each
    const seed = 1 + (k % 991);
    const pts = appletReset(n, seededFor(seed));
    const s = C.start({ n, points: pts });
    const j = k % n;
    const exact = k % 3 === 0 ? appletRemovalTarget(pts, j, k % 2 ? "next" : "previous") : null;
    const target = exact && Number.isFinite(exact.x)
      ? exact
      : { x: 20 + r() * 360, y: 20 + r() * 340 };

    const got = C.shear(s, j, target);
    const want = appletShear(pts, j, target);
    if (!got || !nearPoints(got.points, want.pts, 1e-7) ||
        got.points.length !== want.pts.length || got.removed.length !== (want.dropped < 0 ? 0 : 1)) {
      check("shear matches a literal transcription of mousePressed/CheckDrag", false,
        `case ${k}, n=${n}, j=${j}`);
      break;
    }
    compared++;
    if (want.dropped >= 0) removals++; else plain++;

    const dir = k % 2 ? "in" : "out";
    const gz = C.zoom(got, dir);
    const wz = appletZoom(want.pts, dir);
    if (!nearPoints(gz.points, wz, 1e-7)) {
      check("zoom matches a literal transcription of ZoomIn/ZoomOut", false, `case ${k}`);
      break;
    }
    zoomed++;
  }
  check("6000 shears match the applet's own method over N = 3..40",
    compared === 6000 && removals > 50 && plain > 50,
    `${compared} compared, ${removals} with a removed corner`);
  check("6000 zooms match the applet's cross-wired buttons", zoomed === 6000, `${zoomed}`);

  // Boundaries: too few corners, a non-finite pointer and an unknown button
  // are refused without touching the picture.
  check("a two-corner picture cannot be grabbed, and bad moves are refused",
    C.grab({ ...C.start(), points: C.start().points.slice(0, 2) }, 0) === null &&
    C.dragTo(C.start({}), { x: NaN, y: 0 }) === null &&
    C.move(C.start({}), { type: "zoom", direction: "sideways" }) === null &&
    C.move(C.start({}), { type: "n", n: 3 }).n === 3);
}

/** A fresh deterministic random stream for each Reset comparison. */
function seededFor(seed) {
  let s = seed >>> 0;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

done("polygon-to-triangle");
