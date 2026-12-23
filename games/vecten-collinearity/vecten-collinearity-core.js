"use strict";

/*
 * Vecten Collinearity, from Alexander Bogomolny's applet VectenCollinearity.
 *
 * On each side of a triangle ABC build a square: outward (away from the
 * opposite vertex) or inward (toward it). The three lines from a vertex to
 * the centre of the square on the opposite side meet in one point, the
 * Vecten point for that choice: the first Vecten point for the outward
 * squares, the second for the inward ones. The claim tested here is that
 * those two points and the centre of the nine-point circle (the circle
 * through the three side midpoints) always lie on one straight line.
 *
 * The centre of a square is the midpoint of a diagonal, so a square centre
 * is the side's midpoint plus half the side vector turned through a right
 * angle. The nine-point centre is found as in the applet: the circumcentre
 * of the medial triangle, with the radius the mean of its distances to the
 * three midpoints.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, VectenCollinearityCore, so the page loads it
 * with a plain <script> and porting/check-vecten-collinearity.mjs loads it in Node.
 * The position is plain data and every function returns a new position.
 */
const VectenCollinearityCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const EPS = 1e-12;

  const clone = (p) => ({ x: p.x, y: p.y });
  const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const mul = (a, s) => ({ x: a.x * s, y: a.y * s });
  const midpoint = (a, b) => mul(add(a, b), 0.5);
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finitePoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** Twice the signed area of triangle ABC; 0 exactly when it is flat. */
  function doubledArea(a, b, c) {
    return cross(sub(b, a), sub(c, a));
  }

  /**
   * Intersection of the lines through (a,b) and (c,d), or null when the
   * lines are parallel (or one of them is not a line at all).
   */
  function lineIntersection(a, b, c, d) {
    const r = sub(b, a);
    const s = sub(d, c);
    const den = cross(r, s);
    const scale = Math.hypot(r.x, r.y) * Math.hypot(s.x, s.y);
    if (scale <= EPS || Math.abs(den) <= 1e-12 * scale) return null;
    const t = cross(sub(c, a), s) / den;
    return add(a, mul(r, t));
  }

  /** The starting diagram: the applet's three vertices on a 400x300 board. */
  function start(options) {
    const o = options || {};
    const point = (p, fallback) => (finitePoint(p) ? clone(p) : clone(fallback));
    return {
      width: WIDTH,
      height: HEIGHT,
      // A = (W/6, 26H/55), B = (2W/3, 3H/5), C = (3W/10, 18H/55), in integers.
      A: point(o.A, { x: Math.floor(WIDTH / 6), y: Math.floor(HEIGHT * 26 / 55) }),
      B: point(o.B, { x: Math.floor(2 * WIDTH / 3), y: Math.floor(3 * HEIGHT / 5) }),
      C: point(o.C, { x: Math.floor(3 * WIDTH / 10), y: Math.floor(18 * HEIGHT / 55) }),
      showOuter: !!o.showOuter,
      showInner: !!o.showInner,
      showNinePoint: !!o.showNinePoint,
    };
  }

  function copyState(state) {
    return {
      width: state.width,
      height: state.height,
      A: clone(state.A),
      B: clone(state.B),
      C: clone(state.C),
      showOuter: !!state.showOuter,
      showInner: !!state.showInner,
      showNinePoint: !!state.showNinePoint,
    };
  }

  /** The state with one vertex moved (clamped to the board), or null. */
  function movePoint(state, name, to) {
    if (name !== "A" && name !== "B" && name !== "C") return null;
    if (!finitePoint(to)) return null;
    const next = copyState(state);
    next[name] = {
      x: clamp(to.x, 0, WIDTH),
      y: clamp(to.y, 0, HEIGHT),
    };
    return next;
  }

  /** The state with one of the three layers shown or hidden, or null. */
  function setShow(state, key, value) {
    if (key !== "showOuter" && key !== "showInner" && key !== "showNinePoint") return null;
    const next = copyState(state);
    next[key] = !!value;
    return next;
  }

  /**
   * The square on side pq. `outward` puts it on the opposite side of pq
   * from the opposite vertex, otherwise on the same side. The vertices are
   * returned in order around the square; the centre is their average (the
   * midpoint of either diagonal).
   */
  function squareOn(p, q, opposite, outward) {
    const edge = sub(q, p);
    // One of the two vectors perpendicular to pq, at full side length.
    let off = { x: -edge.y, y: edge.x };
    const mid = midpoint(p, q);
    if (dot(off, sub(opposite, mid)) >= 0) {
      // `off` points toward the opposite vertex.
      if (outward) off = mul(off, -1);
    } else if (!outward) {
      off = mul(off, -1);
    }
    const vertices = [clone(p), clone(q), add(q, off), add(p, off)];
    const center = add(mid, mul(off, 0.5));
    return { vertices: vertices, center: center };
  }

  const SIDES = [
    { side: "AB", from: "A", to: "B", opposite: "C" },
    { side: "BC", from: "B", to: "C", opposite: "A" },
    { side: "CA", from: "C", to: "A", opposite: "B" },
  ];

  /** The three squares for "outer" or "inner", in AB, BC, CA order. */
  function squares(state, kind) {
    if (kind !== "outer" && kind !== "inner") return null;
    const outward = kind === "outer";
    return SIDES.map((s) => {
      const sq = squareOn(state[s.from], state[s.to], state[s.opposite], outward);
      return {
        side: s.side,
        from: s.from,
        to: s.to,
        opposite: s.opposite,
        vertices: sq.vertices,
        center: sq.center,
      };
    });
  }

  /** The centre of the square on the side opposite `vertex`, for a kind. */
  function oppositeCentre(state, kind, vertex) {
    const sqs = squares(state, kind);
    for (const sq of sqs) {
      if (sq.opposite === vertex) return sq.center;
    }
    return null;
  }

  /**
   * The Vecten point for "outer" (first) or "inner" (second): the meeting
   * point of the lines from each vertex to the centre of the opposite
   * square. Any two of those lines determine it; the first pair that does
   * is used, so a triangle whose first pair happen to be parallel or to
   * pass through the same point still gets its Vecten point from the
   * others. Null when no pair of lines meets in a single finite point:
   * the lines are then parallel, or lie on top of one another.
   */
  function vectenPoint(state, kind) {
    if (kind !== "outer" && kind !== "inner") return null;
    const lines = ["A", "B", "C"].map((v) => [state[v], oppositeCentre(state, kind, v)]);
    const pairs = [[0, 1], [1, 2], [2, 0]];
    for (const pair of pairs) {
      const p = lineIntersection(lines[pair[0]][0], lines[pair[0]][1], lines[pair[1]][0], lines[pair[1]][1]);
      if (p) return p;
    }
    return null;
  }

  /** Circumcentre of three points, or null when they are collinear. */
  function circumcentre(a, b, c) {
    const perp = (p, q) => {
      const m = midpoint(p, q);
      return [m, { x: m.x - (q.y - p.y), y: m.y + (q.x - p.x) }];
    };
    const u = perp(a, b);
    const v = perp(b, c);
    return lineIntersection(u[0], u[1], v[0], v[1]);
  }

  /**
   * The nine-point circle: centre the circumcentre of the medial triangle
   * (the applet's construction), radius the mean of the distances from
   * that centre to the three midpoints. Null for a flat triangle.
   */
  function ninePointCircle(state) {
    if (Math.abs(doubledArea(state.A, state.B, state.C)) <= EPS) return null;
    const midpoints = {
      a: midpoint(state.B, state.C),
      b: midpoint(state.C, state.A),
      c: midpoint(state.A, state.B),
    };
    const center = circumcentre(midpoints.a, midpoints.b, midpoints.c);
    if (!center) return null;
    const radius = (distance(center, midpoints.a) +
      distance(center, midpoints.b) +
      distance(center, midpoints.c)) / 3;
    return { center: center, radius: radius, midpoints: midpoints };
  }

  /**
   * The three points of the claim, and whether they are collinear.
   * `defined` is false when a Vecten point is not a single finite point
   * (or the triangle is flat, so there is no nine-point circle);
   * `collinear` compares the doubled area of the three points with the
   * square of their spread, so it is scale-free.
   */
  function collinearity(state) {
    const outer = vectenPoint(state, "outer");
    const inner = vectenPoint(state, "inner");
    const nine = ninePointCircle(state);
    const nineCenter = nine ? nine.center : null;
    if (!outer || !inner || !nineCenter) {
      return {
        outer: outer, inner: inner, nineCenter: nineCenter, nine: nine,
        defined: false, collinear: false, area2: null, allCoincide: false,
      };
    }
    const area2 = cross(sub(inner, outer), sub(nineCenter, outer));
    const spread = Math.max(1, distance(outer, inner), distance(outer, nineCenter), distance(inner, nineCenter));
    const tol = Math.max(1e-9, 1e-12 * spread * spread);
    return {
      outer: outer,
      inner: inner,
      nineCenter: nineCenter,
      nine: nine,
      defined: true,
      collinear: Math.abs(area2) <= 1e-7 * spread * spread + tol,
      area2: area2,
      allCoincide: distance(outer, inner) <= 1e-9 * spread &&
        distance(outer, nineCenter) <= 1e-9 * spread,
    };
  }

  /** True when the three vertices do not make a genuine triangle. */
  function isDegenerate(state) {
    return Math.abs(doubledArea(state.A, state.B, state.C)) <= EPS;
  }

  /** A picture has no win or loss, so a play never ends. */
  function result() {
    return null;
  }

  /** The plain position saved for the player's record and the tutor. */
  function position(state) {
    const col = collinearity(state);
    return {
      A: clone(state.A),
      B: clone(state.B),
      C: clone(state.C),
      showOuter: !!state.showOuter,
      showInner: !!state.showInner,
      showNinePoint: !!state.showNinePoint,
      outer: col.outer ? clone(col.outer) : null,
      inner: col.inner ? clone(col.inner) : null,
      nineCenter: col.nineCenter ? clone(col.nineCenter) : null,
      nineRadius: col.nine ? col.nine.radius : null,
      collinear: col.defined ? col.collinear : null,
    };
  }

  return {
    WIDTH: WIDTH,
    HEIGHT: HEIGHT,
    EPS: EPS,
    distance: distance,
    doubledArea: doubledArea,
    lineIntersection: lineIntersection,
    start: start,
    movePoint: movePoint,
    setShow: setShow,
    squareOn: squareOn,
    squares: squares,
    vectenPoint: vectenPoint,
    circumcentre: circumcentre,
    ninePointCircle: ninePointCircle,
    collinearity: collinearity,
    isDegenerate: isDegenerate,
    result: result,
    position: position,
  };
})();
