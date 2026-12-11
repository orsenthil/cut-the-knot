"use strict";

/*
 * Grunbaum, from Alexander Bogomolny's Grunbaum.zip applet.
 *
 * The applet draws an equilateral triangle and one red point on the side
 * from the top corner A to the lower-right corner B. Dragging that point
 * sets a number t (0 at B, 1 at A). Five more red points are built from the
 * three corners with barycentric weights (t, 1-t) taken in every order, and
 * the six are joined into a closed path. The key idea is that t and 1-t name
 * the same pair of points in the opposite order, so at t = 1/2 the six
 * corners collapse in pairs onto the three side midpoints and the path
 * becomes the medial triangle walked twice. Each of the six edges has length
 * t*side or (1-t)*side, three of each, so the path's perimeter is always
 * exactly the triangle's.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, GrunbaumCore, so the page loads it with a
 * plain <script> and porting/check-grunbaum.mjs loads it in Node. Positions
 * are plain data and every function returns a new position.
 */
const GrunbaumCore = (() => {
  // The applet's own constants. Both WIDTH and HEIGHT advertise their defaults
  // as "seems optimal"; the moving point starts at t = 0.3 (CreateMidPoint);
  // SetDrawingParams(5, red) makes its hit radius five board units.
  const THETA = 2.0943951023931953; // 2*pi/3, straight from init()
  const START_T = 0.3;
  const DEFAULT_WIDTH = 400;
  const DEFAULT_HEIGHT = 250;
  const HIT_RADIUS = 5;
  const EPS = 1e-9;

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

  /** The three corners in the applet's m_Points order: 0 top, 1 lower right, 2 lower left. */
  function vertices(width, height) {
    const centreX = width / 2;
    const centreY = height / 2;
    // init() uses min(width/2, height*2/3), then sin/cos of i*2*pi/3 for
    // i = -1, 0, 1, storing each point in slot (i+3)%3.
    const radius = Math.min(width / 2, (height * 2) / 3);
    const out = new Array(3);
    for (let i = -1; i <= 1; i++) {
      out[(i + 3) % 3] = {
        x: centreX + radius * Math.sin(THETA * i),
        y: centreY - radius * Math.cos(THETA * i),
      };
    }
    return out;
  }

  /** GetBaryPoint(a, b, c): a*A + b*B + c*C, with a + b + c = 1. */
  function bary(p, a, b, c) {
    return {
      x: p[0].x * a + p[1].x * b + p[2].x * c,
      y: p[0].y * a + p[1].y * b + p[2].y * c,
    };
  }

  /**
   * The seven points DrawReflections visits: six corners of the closed red
   * path and then the first one again, in the bytecode's order.
   */
  function redPath(p, t) {
    const u = 1 - t;
    return [
      bary(p, t, u, 0),
      bary(p, t, 0, u),
      bary(p, 0, t, u),
      bary(p, u, t, 0),
      bary(p, u, 0, t),
      bary(p, 0, u, t),
      bary(p, t, u, 0),
    ];
  }

  /**
   * DoubLine.UpdateMidPoint: t = -(A-B).(B-P)/|A-B|², clamped to the
   * segment; the red point is then put back at A*t + B*(1-t), wherever the
   * pointer was on the canvas.
   */
  function parameterFor(p, point) {
    const a = p[0], b = p[1];
    const dx = a.x - b.x, dy = a.y - b.y;
    const denominator = dx * dx + dy * dy || 1;
    const raw = -((dx * (b.x - point.x) + dy * (b.y - point.y)) / denominator);
    return clamp(raw, 0, 1);
  }

  /** The applet's PointIsEligible: a strict inset on the canvas rectangle. */
  function eligible(state, point) {
    return point.x > 2 && point.y > 0 &&
      point.x < state.width && point.y < state.height - 2;
  }

  /** The position a fresh applet shows. */
  function start(options) {
    const opts = options || {};
    const width = Number.isFinite(opts.width) ? opts.width : DEFAULT_WIDTH;
    const height = Number.isFinite(opts.height) ? opts.height : DEFAULT_HEIGHT;
    const t = Number.isFinite(opts.t) ? clamp(opts.t, 0, 1) : START_T;
    return { width, height, t, explored: false };
  }

  /** Slide the red point to a new value of t. */
  function setT(state, t) {
    const next = clamp(Number(t), 0, 1);
    if (!Number.isFinite(next)) return state;
    return {
      width: state.width,
      height: state.height,
      t: next,
      explored: state.explored || Math.abs(next - state.t) > EPS,
    };
  }

  /** A drag inside the canvas: project onto the side and re-anchor the dot. */
  function dragTo(state, point) {
    if (!eligible(state, point)) return state;
    return setT(state, parameterFor(vertices(state.width, state.height), point));
  }

  /** All the derived geometry the page draws, in board units. */
  function measure(state) {
    const p = vertices(state.width, state.height);
    const path = redPath(p, state.t);
    let perimeter = 0;
    for (let i = 1; i < path.length; i++) {
      perimeter += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y);
    }
    const side = Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y);
    const key = (q) => `${Math.round(q.x * 1e6)},${Math.round(q.y * 1e6)}`;
    const distinct = new Set(path.slice(0, 6).map(key)).size;
    return {
      vertices: p,
      A: p[0], B: p[1], C: p[2],
      point: path[0],
      path,
      side,
      perimeter,
      distinctCorners: distinct,
      radius: Math.min(state.width / 2, (state.height * 2) / 3),
    };
  }

  /** A plain-data snapshot for Track.state and the tutor. */
  function position(state) {
    const m = measure(state);
    return {
      width: state.width,
      height: state.height,
      t: state.t,
      point: { x: m.point.x, y: m.point.y },
      triangle: m.vertices.map((v) => ({ x: v.x, y: v.y })),
      path: m.path.slice(0, 6).map((v) => ({ x: v.x, y: v.y })),
      perimeter: m.perimeter,
      distinctCorners: m.distinctCorners,
    };
  }

  /** Demos have no winner; they are finished once the picture has moved. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  /* The page discusses regular star polygons {n/d}: with g = gcd(n, d) the
     construction visits n/g distinct positions. These two helpers let the
     logic test check that claim with no drawing code. */
  function gcd(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    while (b) {
      const r = a % b;
      a = b;
      b = r;
    }
    return a;
  }

  function starPolygon(n, d) {
    const points = [];
    for (let k = 0; k < n; k++) {
      const angle = (2 * Math.PI * k * d) / n;
      points.push({ x: Math.cos(angle), y: Math.sin(angle) });
    }
    const key = (q) => `${Math.round(q.x * 1e9)},${Math.round(q.y * 1e9)}`;
    return { n, d, gcd: gcd(n, d), distinct: new Set(points.map(key)).size, points };
  }

  return {
    THETA, START_T, HIT_RADIUS,
    clamp, lerp, vertices, bary, redPath, parameterFor, eligible,
    start, setT, dragTo, measure, position, result,
    gcd, starPolygon,
  };
})();
