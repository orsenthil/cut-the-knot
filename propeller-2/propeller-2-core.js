"use strict";

/*
 * Propeller 2 -- Alexander Bogomolny's "Asymmetric Propeller" gizmo.
 *
 * A triangle A0 A1 A2 sits in the middle, and at each corner a second
 * triangle is attached: P_i can be dragged anywhere, and L_i is its image
 * under the one similarity centred at A_i that sends A_(i+1) to A_(i+2).
 * Every attached triangle is therefore similar to A0 A1 A2, with the same
 * orientation. Joining P_(i+1) to L_i and taking the three midpoints M_i gives
 * the blue triangle, and the theorem the page states is that it is similar to
 * A0 A1 A2 as well -- with the matching shifted by one: M_i matches A_(i+2).
 *
 * The key idea of the code is that nothing is stored but the six points:
 * every L_i and M_i is recomputed from them, and the whole position is plain
 * data. Functions take a position and return a new one; they never change
 * what they are given.
 *
 * This file is the illustration's logic and nothing else: no document, no
 * window, no storage. It defines one global, Propeller2Core, so the page loads
 * it with a plain <script> and porting/check-propeller-2.mjs loads it in Node.
 */
const Propeller2Core = (() => {
  // The archived cut-the-knot page embedded the applet at 500 by 400.
  const WIDTH = 500;
  const HEIGHT = 400;
  // Propeller2Canvas.PointIsEligible's two-pixel margin. The applet defined
  // that test but never called it; the port uses it so a dragged handle
  // cannot be lost off the board.
  const EDGE = 2;
  const HANDLES = ["A0", "A1", "A2", "P0", "P1", "P2"];

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const isPoint = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const copyPoint = (p) => ({ x: p.x, y: p.y });
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const dist = (p, q) => Math.sqrt(sqDist(p, q));

  /** Keeps a handle on the board, with the applet's own two-pixel margin. */
  function clampPoint(p, width, height) {
    const w = Number.isFinite(width) && width > 2 * EDGE ? width : WIDTH;
    const h = Number.isFinite(height) && height > 2 * EDGE ? height : HEIGHT;
    return {
      x: clamp(p.x, EDGE, w - EDGE),
      y: clamp(p.y, EDGE, h - EDGE),
    };
  }

  /** The centroid of the three A points. */
  function centroid(points) {
    return {
      x: (points[0].x + points[1].x + points[2].x) / 3,
      y: (points[0].y + points[1].y + points[2].y) / 3,
    };
  }

  /**
   * Propeller2Canvas.PointAway: a + (2a - b - c) / 3, which is 2a - the
   * centroid of a, b, c: the reflection of the centroid in a.
   */
  function pointAway(a, b, c) {
    return {
      x: a.x + (2 * a.x - b.x - c.x) / 3,
      y: a.y + (2 * a.y - b.y - c.y) / 3,
    };
  }

  /**
   * GeoSDoub.FindOrientation: +1 when the turn o -> p -> q is clockwise on
   * screen (y points down), -1 otherwise. Written exactly as the bytecode's
   * cross-product expression.
   */
  function orientation(o, p, q) {
    const cross = q.x * (o.y - p.y) + q.y * (p.x - o.x) + (o.x * p.y - p.x * o.y);
    return cross > 0 ? 1 : -1;
  }

  /**
   * GeoSDoub.ComputeSignedAngle, transcribed from its bytecode:
   * orientation * acos((|op|^2 + |oq|^2 - |pq|^2) / (2 |op| |oq|)).
   * The applet does not clamp the cosine; here it is clamped because rounding
   * can push a collinear triple a hair outside [-1, 1] and the applet would
   * then answer NaN.
   */
  function signedAngle(o, p, q) {
    const op = sqDist(o, p), oq = sqDist(o, q), pq = sqDist(p, q);
    const denominator = 2 * Math.sqrt(op) * Math.sqrt(oq);
    if (!denominator) return 0;
    const angle = Math.acos(clamp((op + oq - pq) / denominator, -1, 1));
    return orientation(o, p, q) === 1 ? angle : -angle;
  }

  /**
   * GeoSDoub.Rotate(o, p, angle, dir): p turned about o, the bytecode's own
   * argument order. dir = 1 turns the way the signed angle's sign says, in
   * the screen's y-down coordinates.
   */
  function rotate(o, p, angle, dir) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return {
      x: o.x + c * (p.x - o.x) - dir * s * (p.y - o.y),
      y: o.y + dir * s * (p.x - o.x) + c * (p.y - o.y),
    };
  }

  /**
   * Propeller2Canvas.UpdatePoint: the image of p under the similarity
   * centred at a that sends b to c. Rotate by the signed angle b-a-c, then
   * scale the distance from a by |ac| / |ab|. Null when a and b coincide:
   * the applet would divide by zero there.
   */
  function updatePoint(p, a, b, c) {
    const from = dist(a, b), to = dist(a, c);
    if (!from) return null;
    const turned = rotate(a, p, signedAngle(a, b, c), 1);
    const scale = to / from;
    return {
      x: a.x + (turned.x - a.x) * scale,
      y: a.y + (turned.y - a.y) * scale,
    };
  }

  /**
   * Everything the picture needs, computed from the six points: the three
   * images L_i, the three midpoints M_i, the centroid, the original triangle,
   * the three attached triangles and the blue triangle's three sides.
   * Null when the position is malformed or has two coincident A points.
   */
  function compute(state) {
    if (!state ||
        !Array.isArray(state.A) || state.A.length !== 3 ||
        !Array.isArray(state.P) || state.P.length !== 3 ||
        !state.A.every(isPoint) || !state.P.every(isPoint)) return null;
    const A = state.A.map(copyPoint);
    const P = state.P.map(copyPoint);
    const L = [0, 1, 2].map((i) =>
      updatePoint(P[i], A[i], A[(i + 1) % 3], A[(i + 2) % 3]));
    if (L.some((l) => !isPoint(l))) return null;
    const M = [0, 1, 2].map((i) => midpoint(P[(i + 1) % 3], L[i]));
    return {
      A,
      P,
      L,
      M,
      G: centroid(A),
      original: [A[0], A[1], A[2]],
      blades: [0, 1, 2].map((i) => [A[i], P[i], L[i]]),
      blue: [0, 1, 2].map((i) => [M[i], M[(i + 1) % 3]]),
    };
  }

  /**
   * Propeller2Canvas.init: A0, A1, A2 on a circle of radius min(w,h)/5
   * (between half and all of it), 120 degrees apart with up to 30 degrees of
   * random jitter; P_i is the centroid reflected in A_i. The six random
   * draws are taken in the applet's order: angle, radius, angle, radius, ...
   */
  function start(options) {
    const o = options || {};
    const width = Number.isFinite(o.width) && o.width > 0 ? o.width : WIDTH;
    const height = Number.isFinite(o.height) && o.height > 0 ? o.height : HEIGHT;
    const random = typeof o.random === "function" ? o.random : Math.random;
    const given = Array.isArray(o.randoms) ? o.randoms : null;
    const r = [0, 1, 2, 3, 4, 5].map((i) => {
      if (!given) return random();
      return Number.isFinite(given[i]) ? given[i] : 0;
    });
    const centre = { x: width / 2, y: height / 2 };
    const spread = Math.min(width, height) / 5;
    const A = [0, 1, 2].map((i) => {
      const angle = (Math.PI * r[2 * i]) / 6 + (2 * Math.PI * i) / 3;
      const radius = spread / 2 + (r[2 * i + 1] * spread) / 2;
      return {
        x: centre.x + radius * Math.sin(angle),
        y: centre.y - radius * Math.cos(angle),
      };
    });
    const P = A.map((a, i) => pointAway(a, A[(i + 1) % 3], A[(i + 2) % 3]));
    return { width, height, randoms: r, A, P, moves: 0 };
  }

  /** A deep copy, so a move never shares a point with the position before it. */
  function copyState(state) {
    return {
      width: state.width,
      height: state.height,
      randoms: state.randoms.slice(),
      A: state.A.map(copyPoint),
      P: state.P.map(copyPoint),
      moves: state.moves,
    };
  }

  /** The moves the page offers: drag any of the six points, reset, new shape. */
  function legalMoves(state) {
    if (!state) return [];
    return HANDLES.map((name) => ({ type: "point", name }))
      .concat([{ type: "reset" }, { type: "random" }]);
  }

  /**
   * The position after a move, or null if the move is not allowed. A drag
   * that would put two A points on the same spot is refused: the applet
   * divides by their distance there and draws nothing.
   */
  function move(state, m) {
    if (!state || !m) return null;
    if (m.type === "point") {
      const index = HANDLES.indexOf(m.name);
      if (index < 0 || !isPoint(m.point)) return null;
      const next = copyState(state);
      const p = clampPoint(m.point, state.width, state.height);
      if (index < 3) next.A[index] = p;
      else next.P[index - 3] = p;
      if (!compute(next)) return null;
      next.moves = state.moves + 1;
      return next;
    }
    if (m.type === "reset") {
      return start({ width: state.width, height: state.height, randoms: state.randoms });
    }
    if (m.type === "random") {
      return start({ width: state.width, height: state.height, randoms: m.randoms });
    }
    return null;
  }

  /** "done" once the picture has been explored, null before that. No win or loss. */
  function result(state) {
    return state && state.moves > 0 ? "done" : null;
  }

  return {
    start,
    move,
    legalMoves,
    result,
    compute,
    updatePoint,
    pointAway,
    centroid,
    midpoint,
    signedAngle,
    rotate,
    orientation,
    clampPoint,
    distance: dist,
    HANDLES,
    EDGE,
    WIDTH,
    HEIGHT,
  };
})();
