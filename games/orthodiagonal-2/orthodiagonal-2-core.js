"use strict";

/*
 * Orthodiagonal 2: two squares share the corner Mc. Their other two corners
 * form a quadrilateral whose diagonals AC2 and BC1 are always perpendicular.
 * The squares drawn on the four sides then satisfy
 *
 *     area(BC2) + area(C1A) = area(AB) + area(C2C1)
 *                           = 2 * (area(APBMc) + area(C1McC2Q)).
 *
 * The code below is the applet's own construction, transcribed from
 * Orthodiagonal2Canvas.Compute / FormSquareFromDiagonal and GeoSDoub.Rotate /
 * Intersect. It is pure geometry: no document, no window, no storage, one
 * global. The position is plain data so it can be saved for the tutor.
 */
const Orthodiagonal2Core = (() => {
  // The live applet is <APPLET WIDTH=500 HEIGHT=500>; its init() uses these.
  const BOARD = { width: 500, height: 500 };
  const QUARTER_TURN = 1.5707963267948966; // Java's Math.PI / 2 literal
  const GOT_IT_DISTANCE = 2; // Compute(): Dist(intersection, Mc) < 2

  const midpoint = (p, q) => ({
    x: (p.x + q.x) / 2,
    y: (p.y + q.y) / 2,
  });

  /* GeoSDoub.Rotate(center, point, angle, dir), for a quarter turn only. */
  function rotate(center, point, dir) {
    const cos = Math.cos(QUARTER_TURN);
    const sin = Math.sin(QUARTER_TURN);
    const dx = point.x - center.x;
    const dy = point.y - center.y;
    return {
      x: center.x + cos * dx - dir * sin * dy,
      y: center.y + dir * sin * dx + cos * dy,
    };
  }

  /* GeoSDoub.Intersect(a, b, c, d): lines through pairs of points. */
  function intersect(a, b, c, d) {
    const a1 = a.y - b.y;
    const b1 = b.x - a.x;
    const c1 = a.x * b.y - a.y * b.x;
    const a2 = c.y - d.y;
    const b2 = d.x - c.x;
    const c2 = c.x * d.y - c.y * d.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN }; // Java returns DoubPoint(NaN, NaN)
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  function dist(p, q) {
    return Math.hypot(p.x - q.x, p.y - q.y);
  }

  function sqDist(p, q) {
    const dx = p.x - q.x;
    const dy = p.y - q.y;
    return dx * dx + dy * dy;
  }

  /* FormSquareFromDiagonal(d1, d2, out1, out2). */
  function squareFromDiagonal(d1, d2) {
    const center = midpoint(d1, d2);
    return {
      first: rotate(center, d2, 1),
      second: rotate(center, d1, 1),
    };
  }

  /* The other two corners of the square whose side runs from u to v. */
  function squareOnSide(u, v) {
    return {
      vertices: [u, v, rotate(v, u, 1), rotate(u, v, -1)],
    };
  }

  /** The position a new illustration starts from. */
  function start(width, height) {
    const w = width === undefined ? BOARD.width : width;
    const h = height === undefined ? BOARD.height : height;
    return {
      // Java integer division first, then the double conversion.
      P: { x: Math.trunc(w / 3), y: Math.trunc(h / 2) + 20 },
      M: { x: w / 2, y: h / 2 + 20 },
      Q: { x: Math.trunc((3 * w) / 4), y: Math.trunc(h / 2) - 30 },
      showNames: false,
    };
  }

  /** A copy of the position with one point moved. Never mutates its argument. */
  function withPoint(state, name, point) {
    return { ...state, [name]: { x: point.x, y: point.y } };
  }

  function withShowNames(state, on) {
    return { ...state, showNames: !!on };
  }

  /**
   * Compute(), straight from the applet: build the two squares on the
   * diagonals P-Mc and Q-Mc, intersect the quadrilateral's diagonals, and
   * set GotIt when that crossing is within two pixels of Mc.
   */
  function config(state) {
    const P = state.P, M = state.M, Q = state.Q;
    const pm = squareFromDiagonal(P, M);
    const A = pm.first, B = pm.second;
    const qm = squareFromDiagonal(Q, M);
    const C2 = qm.first, C1 = qm.second;
    const crossing = intersect(A, C2, B, C1);
    return {
      P, M, Q, A, B, C1, C2, crossing,
      gotIt: dist(crossing, M) < GOT_IT_DISTANCE,
    };
  }

  /** Areas of the three groups of squares named on the page. */
  function areas(state) {
    const g = config(state);
    const blue = sqDist(g.A, g.B) + sqDist(g.C1, g.C2);
    const red = sqDist(g.B, g.C2) + sqDist(g.C1, g.A);
    return {
      blue, red, original: (sqDist(g.P, g.M) + sqDist(g.Q, g.M)) / 2,
      diagonalDot: (g.A.x - g.C2.x) * (g.B.x - g.C1.x) +
        (g.A.y - g.C2.y) * (g.B.y - g.C1.y),
      diagonalLengths: [sqDist(g.A, g.C2), sqDist(g.B, g.C1)],
    };
  }

  return {
    BOARD, QUARTER_TURN, GOT_IT_DISTANCE,
    midpoint, rotate, intersect, dist, sqDist,
    squareFromDiagonal, squareOnSide,
    start, withPoint, withShowNames, config, areas,
  };
})();
