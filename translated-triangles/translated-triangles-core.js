"use strict";

/*
 * Translated Triangles, from Alexander Bogomolny's applet TranslatedTriangles
 * (cut-the-knot.org/Curriculum/Geometry/TranslatedTriangles.shtml).
 *
 * In triangle ABC, D, E, F are the midpoints of BC, CA and AB. The three
 * corner triangles AEF, FDB and ECD are copies of one another: FDB is AEF
 * slid by the vector AF, and ECD is FDB slid by the vector FE (= BD).
 * Whatever "centre" a triangle has (incenter, circumcenter, centroid,
 * orthocenter) goes along with the slide, so the three incenters form a
 * triangle S, the three circumcenters a triangle T, and S and T are the same
 * triangle in two places: equal sides, parallel sides, same orientation, and
 * each is a half-size copy of ABC. They are not the same place: T is S slid by
 * (circumcenter - incenter) of AEF, so S and T coincide only when AEF (and so
 * ABC) is equilateral.
 *
 * As in the applet, the incenter of triangle (P, Q, R) is found where the
 * bisectors of the angles at P and Q meet, the circumcenter where two
 * perpendicular bisectors meet. Here the incenter uses the equal formula
 * weighted by opposite sides, and the check test re-does the applet's own
 * construction.
 *
 * This file has no DOM and no storage. It defines one global,
 * TranslatedTrianglesCore. A position is { V: [A, B, C] } of {x, y}.
 */
const TranslatedTrianglesCore = (() => {
  const BOARD = Object.freeze({ width: 400, height: 300, margin: 14 });
  const EPS = 1e-9;

  const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** The applet's start: corners 120 degrees apart, each nudged by up to +-45/4 degrees. */
  function start(rand) {
    const rnd = typeof rand === "function" ? rand : Math.random;
    const cx = BOARD.width / 2, cy = BOARD.height / 2;
    const r = Math.min(BOARD.width, BOARD.height) / 3;
    const V = [];
    for (let i = 0; i < 3; i++) {
      const a = 2.0943951023931953 * i + (1.5707963267948966 - 3.141592653589793 * rnd()) / 4;
      V.push({ x: cx + r * Math.sin(a), y: cy + r * Math.cos(a) });
    }
    return { V };
  }

  function cross(a, b, c) {
    return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  }

  /** Incenter of triangle PQR (null if flat). */
  function incenter(p, q, r) {
    const a = dist(q, r), b = dist(p, r), c = dist(p, q), s = a + b + c;
    if (!s || Math.abs(cross(p, q, r)) < EPS) return null;
    return { x: (a * p.x + b * q.x + c * r.x) / s, y: (a * p.y + b * q.y + c * r.y) / s };
  }

  /** Circumcenter of triangle PQR (null if flat). */
  function circumcenter(p, q, r) {
    const d = 2 * cross(p, q, r);
    if (Math.abs(d) < EPS) return null;
    const p2 = p.x * p.x + p.y * p.y, q2 = q.x * q.x + q.y * q.y, r2 = r.x * r.x + r.y * r.y;
    return {
      x: (p2 * (q.y - r.y) + q2 * (r.y - p.y) + r2 * (p.y - q.y)) / d,
      y: (p2 * (r.x - q.x) + q2 * (p.x - r.x) + r2 * (q.x - p.x)) / d,
    };
  }

  function centroid(p, q, r) {
    return { x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 };
  }

  /** Orthocenter of triangle PQR (null if flat). */
  function orthocenter(p, q, r) {
    const o = circumcenter(p, q, r);
    if (!o) return null;
    return { x: p.x + q.x + r.x - 2 * o.x, y: p.y + q.y + r.y - 2 * o.y };
  }

  /** Radius of the inscribed circle: the applet averages the distances from the incenter to the three sides. */
  function inradius(p, q, r) {
    const a = dist(q, r), b = dist(p, r), c = dist(p, q);
    const s = (a + b + c) / 2;
    return s ? Math.abs(cross(p, q, r)) / 2 / s : 0;
  }

  function circumradius(p, q, r) {
    const o = circumcenter(p, q, r);
    return o ? dist(o, p) : 0;
  }

  /**
   * Everything the page shows. Corner triangle i is (V[i], M[j], M[k]) with
   * j = i+1, k = i+2 (mod 3), where M[i] is the midpoint of the side opposite
   * V[i]: so corner 0 is AEF, corner 1 is BFD, corner 2 is CDE.
   * `inc`, `circ`, `cen`, `ortho` are the three centres, in that order, or
   * null when the triangle is flat.
   */
  function compute(state) {
    const V = state.V;
    const M = [0, 1, 2].map((i) => mid(V[(i + 1) % 3], V[(i + 2) % 3]));
    const corners = [0, 1, 2].map((i) => [V[i], M[(i + 1) % 3], M[(i + 2) % 3]]);
    const per = (f) => corners.map((t) => f(t[0], t[1], t[2]));
    const all = (arr) => (arr.every((p) => p) ? arr : null);
    const inc = all(per(incenter));
    const circ = all(per(circumcenter));
    return {
      M,
      corners,
      flat: Math.abs(cross(V[0], V[1], V[2])) < EPS,
      inc,
      circ,
      cen: per(centroid),
      ortho: all(per(orthocenter)),
      inradii: per(inradius),
      circumradii: per(circumradius),
    };
  }

  /** Side lengths of a triangle given as three points, in the order |01|, |12|, |20|. */
  function sides(t) {
    return [dist(t[0], t[1]), dist(t[1], t[2]), dist(t[2], t[0])];
  }

  /** The vector from triangle S to triangle T (circ[0] - inc[0]). */
  function shift(g) {
    if (!g.inc || !g.circ) return null;
    return { x: g.circ[0].x - g.inc[0].x, y: g.circ[0].y - g.inc[0].y };
  }

  /** A good spot for the name of a triangle of three points: its centroid. */
  function triangleCentre(t) {
    return centroid(t[0], t[1], t[2]);
  }

  function clampPoint(p) {
    const m = BOARD.margin;
    return {
      x: Math.max(m, Math.min(BOARD.width - m, p.x)),
      y: Math.max(m, Math.min(BOARD.height - m, p.y)),
    };
  }

  /** The position with corner i moved to p (kept inside the board). */
  function withVertex(state, i, p) {
    const V = state.V.map((q) => ({ x: q.x, y: q.y }));
    V[i] = clampPoint(p);
    return { V };
  }

  /** The position with the whole triangle slid by (dx, dy), as far as the board allows. */
  function translate(state, dx, dy) {
    const m = BOARD.margin;
    const xs = state.V.map((q) => q.x), ys = state.V.map((q) => q.y);
    dx = Math.max(m - Math.min(...xs), Math.min(BOARD.width - m - Math.max(...xs), dx));
    dy = Math.max(m - Math.min(...ys), Math.min(BOARD.height - m - Math.max(...ys), dy));
    return { V: state.V.map((q) => ({ x: q.x + dx, y: q.y + dy })) };
  }

  return {
    BOARD, start, compute, withVertex, translate, clampPoint, sides, shift, triangleCentre,
    incenter, circumcenter, centroid, orthocenter, inradius, circumradius,
  };
})();
