"use strict";

/*
 * Equal Circles, Medial Triangle and Orthocenter, from Alexander Bogomolny's
 * applet MedialOrhocenter (the page is at cut-the-knot.org/Curriculum/
 * Geometry/MedialOrthocenter.shtml).
 *
 * The problem (Altshiller-Court, Theorem 181): draw three circles of the same
 * radius about the corners A, B, C of a triangle. Circle A cuts the line
 * through the midpoints Mb, Mc (the side of the medial triangle opposite Ma)
 * in two points U and U'; circle B cuts McMa in V, V'; circle C cuts MaMb in
 * W, W'. Those six points are all the same distance from the orthocenter H.
 * The idea: if P is the midpoint of the foot D of the altitude from A, then
 * HU^2 = AU^2 - AH*HD (signed), and AH*HD is the same for all three vertices.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, MedialOrthocenterCore, so the page loads it
 * with a plain <script> and porting/check-medial-orthocenter.mjs loads it in
 * Node. The position is plain data: the three corners, the radius (the
 * applet's scrollbar, 0 to 200) and the applet's three tick boxes.
 *
 * The applet's own order of work is kept: Canvas.Compute() builds the circles
 * and the medial lines, intersects each circle with its line (GeoSDoub.
 * Intersect, which cuts the whole line, not just the segment), takes the
 * circle through the points it has (GetCircle), then the feet of the
 * altitudes and H as the average of the three pairwise crossings.
 */
const MedialOrthocenterCore = (() => {
  /** The drawing area in SVG units: the applet's canvas was about this big. */
  const VIEW = { width: 500, height: 340 };
  const MARGIN = 10;
  /** The scrollbar: Scrollbar(HORIZONTAL, 50, 10, 0, 210) gives 0..200. */
  const RADIUS = { min: 0, max: 200, start: 50 };
  const OPTION_KEYS = ["showNames", "showStatement", "showHint"];

  /** Canvas.init(): angles 60, 144 and 36 degrees on a circle of min(w,h)/3. */
  const ANGLES = { A: Math.PI / 3, B: 2.5132741228718345, C: 0.6283185307179586 };
  const CX = VIEW.width / 2;
  const CY = VIEW.height / 2;
  const R0 = Math.min(VIEW.width, VIEW.height) / 3;

  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const round = (v) => Math.round(v * 1000) / 1000;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clampPoint = (p) => ({
    x: round(clamp(p.x, MARGIN, VIEW.width - MARGIN)),
    y: round(clamp(p.y, MARGIN, VIEW.height - MARGIN)),
  });
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const NAN_POINT = () => ({ x: NaN, y: NaN });

  /** GeoSDoub.Intersect(P1,P2,P3,P4): two lines; NaN when |determinant| < 1. */
  function intersect(p1, p2, p3, p4) {
    const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
    const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return NAN_POINT();
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** GeoSDoub.NearestPoint(P, L1, L2): the foot of the perpendicular from P. */
  function nearestPoint(p, l1, l2) {
    const dx = l2.x - l1.x, dy = l2.y - l1.y;
    if (sqDist(l1, p) < 0.1) return { x: p.x, y: p.y };
    const t = (dx * (p.x - l1.x) + dy * (p.y - l1.y)) / (dx * dx + dy * dy);
    return { x: l1.x + dx * t, y: l1.y + dy * t };
  }

  /** GeoSDoub.FindCircumcenter: two perpendicular bisectors, crossed. */
  function circumcenter(p0, p1, p2) {
    const m01 = midpoint(p0, p1), m12 = midpoint(p1, p2);
    const q01 = { x: m01.x + (p1.y - p0.y), y: m01.y - (p1.x - p0.x) };
    const q12 = { x: m12.x + (p2.y - p1.y), y: m12.y - (p2.x - p1.x) };
    return intersect(m01, q01, m12, q12);
  }

  /**
   * GeoSDoub.Intersect(DoubLine, DoubCircle): the line through m1, m2 with the
   * circle (c, r). Null when they miss or the two points are within a pixel
   * of each other; otherwise two points. The line is used in the form
   * x = k*y + b when it is steeper than flat, else y = k*x + b.
   */
  function lineCircle(m1, m2, c, r) {
    if (Math.abs(m1.y - m2.y) > 1) return solveAlong(m1, m2, c, r, false);
    if (Math.abs(m1.x - m2.x) > 1) return solveAlong(m1, m2, c, r, true);
    return null;
  }

  function solveAlong(m1, m2, c, r, swap) {
    // IntersectX works with t = y and x = k*t + b; IntersectY swaps the axes.
    const X = (p) => (swap ? p.y : p.x);
    const Y = (p) => (swap ? p.x : p.y);
    const k = (X(m1) - X(m2)) / (Y(m1) - Y(m2));
    const b = X(m2) - k * Y(m2);
    const a = k * k + 1;
    const h = k * (b - X(c)) - Y(c);
    const f = Y(c) * Y(c) + (b - X(c)) * (b - X(c)) - r * r;
    const disc = h * h - a * f;
    if (disc < 0) return null;
    const s = Math.sqrt(disc);
    const at = (t) => (swap ? { x: t, y: k * t + b } : { x: k * t + b, y: t });
    return [at((-h + s) / a), at((-h - s) / a)];
  }

  /** Canvas.GetCircle(p, q, r): circumcircle, radius = mean of 3 distances. */
  function circleThrough(p, q, r) {
    const c = circumcenter(p, q, r);
    return { c, r: (dist(c, p) + dist(c, q) + dist(c, r)) / 3 };
  }

  /** Canvas.GetCircle(U[], V[]): the longer chord's first point plus the other pair. */
  function circleFromPairs(u, v) {
    if (dist(u[0], u[1]) > dist(v[0], v[1])) return circleThrough(u[0], u[1], v[0]);
    return circleThrough(u[0], v[1], v[0]);
  }

  const usable = (pair) => !!pair && !Number.isNaN(pair[0].x);

  /** The applet's circle-through-the-points choice in Compute(). */
  function pickCircle(U, V, W) {
    if (usable(U) && usable(V) && usable(W)) return circleThrough(U[0], V[0], W[0]);
    if (usable(U) && usable(V)) return circleFromPairs(U, V);
    if (usable(V) && usable(W)) return circleFromPairs(V, W);
    if (usable(W) && usable(U)) return circleFromPairs(W, U);
    return null;
  }

  /** The position a new game starts from. */
  function start(options) {
    const o = options || {};
    const at = (angle, up) => ({
      x: CX + R0 * Math.cos(angle),
      y: CY + (up ? -1 : 1) * R0 * Math.sin(angle),
    });
    const base = { A: at(ANGLES.A, true), B: at(ANGLES.B, false), C: at(ANGLES.C, false) };
    const radius = Number.isFinite(o.radius) ? clamp(Math.round(o.radius), RADIUS.min, RADIUS.max) : RADIUS.start;
    return {
      A: clampPoint(finite(o.A) ? o.A : base.A),
      B: clampPoint(finite(o.B) ? o.B : base.B),
      C: clampPoint(finite(o.C) ? o.C : base.C),
      radius,
      showNames: o.showNames === true,
      showStatement: o.showStatement === true,
      showHint: o.showHint === true,
      moves: 0,
      explored: false,
    };
  }

  function moveVertex(state, name, point) {
    if (!["A", "B", "C"].includes(name) || !finite(point)) return state;
    return { ...state, [name]: clampPoint(point), moves: state.moves + 1, explored: true };
  }

  function setRadius(state, value) {
    if (!Number.isFinite(value)) return state;
    const radius = clamp(Math.round(value), RADIUS.min, RADIUS.max);
    return { ...state, radius, moves: state.moves + 1, explored: true };
  }

  function setOption(state, name, on) {
    if (!OPTION_KEYS.includes(name)) return state;
    return { ...state, [name]: Boolean(on), explored: true };
  }

  /** An illustration has no win or loss; exploring it counts as done. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** Canvas.Compute(): every point, line and circle the picture needs. */
  function compute(state) {
    const { A, B, C, radius } = state;
    const Ma = midpoint(B, C), Mb = midpoint(C, A), Mc = midpoint(A, B);
    const U = lineCircle(Mb, Mc, A, radius);
    const V = lineCircle(Mc, Ma, B, radius);
    const W = lineCircle(Ma, Mb, C, radius);
    const circle = pickCircle(U, V, W);
    const Ha = nearestPoint(A, B, C);
    const Hb = nearestPoint(B, C, A);
    const Hc = nearestPoint(C, A, B);
    const p = intersect(A, Ha, B, Hb);
    const q = intersect(B, Hb, C, Hc);
    const r = intersect(C, Hc, A, Ha);
    const H = { x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 };
    const cuts = [U, V, W].filter(usable).length;
    return {
      A, B, C, Ma, Mb, Mc, Ha, Hb, Hc, H, radius,
      U: usable(U) ? U : null, V: usable(V) ? V : null, W: usable(W) ? W : null,
      circle: circle && finite(circle.c) ? circle : null,
      hasCircle: circle !== null,
      cuts,
      hOk: finite(H),
    };
  }

  /** The six points that exist, in the applet's order U, U', V, V', W, W'. */
  function points(g) {
    const out = [];
    for (const [name, pair] of [["U", g.U], ["V", g.V], ["W", g.W]]) {
      if (!pair) continue;
      out.push({ name, p: pair[0] }, { name: name + "′", p: pair[1] });
    }
    return out;
  }

  /** What the picture shows, in words, for the status line. */
  function describe(g) {
    const cuts = g.cuts;
    if (cuts === 0) {
      return "The three circles do not reach the dashed lines yet: make the radius bigger.";
    }
    if (cuts === 1) {
      return "Only one circle reaches its dashed line. Make the radius a little bigger to see more points.";
    }
    if (!g.hOk) {
      return "The triangle is too flat for the orthocenter H: drag a corner away from the line.";
    }
    const d = points(g).map((q) => dist(g.H, q.p));
    const lo = Math.min(...d), hi = Math.max(...d);
    const what = cuts === 3 ? "All six points" : "The four points";
    const spread = hi - lo < 1e-6 * Math.max(1, hi) ? "are" : "are almost";
    return `${what} on the dashed lines ${spread} ${hi.toFixed(1)} from the orthocenter H, so they lie on one circle around H.`;
  }

  return {
    VIEW, MARGIN, RADIUS, OPTION_KEYS, ANGLES,
    start, moveVertex, setRadius, setOption, result, compute, points, describe,
    clampPoint, finite, dist, intersect, nearestPoint, circumcenter, lineCircle, midpoint,
  };
})();
