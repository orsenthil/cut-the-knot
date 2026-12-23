"use strict";

/*
 * Right Angle in an Equilateral Triangle: the geometry of Alexander
 * Bogomolny's applet RightInEquilateral, from the cut-the-knot page
 * /Curriculum/Geometry/RightInEquilateral.shtml.
 *
 * ABC is equilateral. P slides on the line AB; the line through P parallel to
 * AC meets the line BC at M, so BMP is equilateral. D is the centre of BMP and
 * E is the midpoint of CP. With t = BP/BA (signed), D = B + t*(O - B), where O
 * is the centre of ABC, and E = E' + t*(E'' - E'), where E' and E'' are the
 * midpoints of BC and AC. Both move straight and in step, so triangle ADE is a
 * blend of the triangles ABE' (t = 0) and AOE'' (t = 1). Those two are
 * directly similar 30-60-90 triangles with the common vertex A, hence so is
 * every ADE.
 *
 * Coordinates are the applet's, y pointing down: the vertices sit on a circle
 * of radius min(width, height) / 4 about the middle of the canvas, A at 30
 * degrees, B at 150 and C at 270. The page embeds the applet at 500 x 500,
 * but its checkboxes take some of that height, so the canvas here is 500 x 450.
 *
 * As in the applet, P is held to the whole line AB, not just the side: the
 * pointer is kept 3 units inside the canvas and then dropped onto the line.
 *
 * Logic only: no document, no window, one global. A position is plain data,
 * and move() returns a new one (or null if nothing would change).
 */
const RightInEquilateralCore = (() => {
  const WIDTH = 500;
  const HEIGHT = 450;
  const MARGIN = 3;                       // VerifyPoint
  const CX = Math.floor(WIDTH / 2);
  const CY = Math.floor(HEIGHT / 2);
  const RADIUS = Math.floor(Math.min(WIDTH, HEIGHT) / 4);
  const START_T = 0.3;                    // Base.CreateMidPoint(0.3) in init()

  const vertex = (i) => {
    const angle = 2.0943951023931953 * i + 0.5235987755982988;
    return { x: CX + RADIUS * Math.cos(angle), y: CY + RADIUS * Math.sin(angle) };
  };
  const A = vertex(0), B = vertex(1), C = vertex(2);

  const lerp = (p, q, k) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k });
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const centroid = (p, q, r) => ({ x: (p.x + q.x + r.x) / 3, y: (p.y + q.y + r.y) / 3 });
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const O = centroid(A, B, C);
  const E1 = midpoint(A, C);              // the applet's E1, labelled E''
  const E2 = midpoint(B, C);              // the applet's E2, labelled E'

  /* The part of line AB that fits on the canvas, as values of t. */
  const T_MIN = (MARGIN - B.x) / (A.x - B.x);
  const T_MAX = (WIDTH - MARGIN - B.x) / (A.x - B.x);

  const clampT = (t) => clamp(t, T_MIN, T_MAX);
  const pointAt = (t) => lerp(B, A, t);

  /** Where P goes for a pointer at (x, y): VerifyPoint, then NearestPoint. */
  function parameterOf(q) {
    const x = clamp(q.x, MARGIN, WIDTH - MARGIN);
    const y = clamp(q.y, MARGIN, HEIGHT - MARGIN);
    const dx = A.x - B.x, dy = A.y - B.y;
    return clampT(((x - B.x) * dx + (y - B.y) * dy) / (dx * dx + dy * dy));
  }

  function snapshot(t, showNames, showHint, moves, explored) {
    return { t, P: pointAt(t), showNames, showHint, moves, explored };
  }

  /** The opening picture: "names" ticked, "hint" as the ShowHint parameter. */
  function start(options) {
    const o = options || {};
    const t = Number.isFinite(o.t) ? clampT(o.t) : START_T;
    return snapshot(t, o.showNames !== false, o.showHint === true, 0, false);
  }

  /* GeoSDoub.Intersect of line p-q with line r-s. */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x, c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x, c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /** Angle at v between the rays to p and q, in degrees. */
  function angleAt(v, p, q) {
    const ux = p.x - v.x, uy = p.y - v.y, wx = q.x - v.x, wy = q.y - v.y;
    return Math.atan2(Math.abs(ux * wy - uy * wx), ux * wx + uy * wy) * 180 / Math.PI;
  }

  /** Every point of the drawing, and the three angles of ADE. */
  function compute(state) {
    if (!state || !Number.isFinite(state.t)) return null;
    const P = pointAt(state.t);
    // GetParallelTo(P, A, C): a far point on the parallel to AC through P.
    const Q = { x: P.x + 100 * (A.x - C.x), y: P.y + 100 * (A.y - C.y) };
    const M = intersect(B, C, P, Q);
    const E = midpoint(C, P);
    const D = centroid(B, P, M);
    return {
      A, B, C, O, P, M, D, E, E1, E2,
      angles: { A: angleAt(A, D, E), D: angleAt(D, A, E), E: angleAt(E, A, D) },
    };
  }

  /** Which stretch of the line AB P is on. */
  function place(state) {
    const t = state.t;
    if (Math.abs(t) < 0.005) return "atB";
    if (Math.abs(t - 1) < 0.005) return "atA";
    if (t < 0) return "pastB";
    if (t > 1) return "pastA";
    return "side";
  }

  function legalMoves() {
    return [
      { type: "drag" },
      { type: "toggle", name: "names" },
      { type: "toggle", name: "hint" },
      { type: "reset" },
    ];
  }

  /** The next position, or null when the move is unknown or changes nothing. */
  function move(state, m) {
    if (!state || !m) return null;
    let { t, showNames, showHint } = state;
    if (m.type === "drag") {
      const q = m.point;
      if (!q || !Number.isFinite(q.x) || !Number.isFinite(q.y)) return null;
      t = parameterOf(q);
      if (Math.abs(t - state.t) < 1e-12) return null;
    } else if (m.type === "toggle" && m.name === "names") {
      showNames = !showNames;
    } else if (m.type === "toggle" && m.name === "hint") {
      showHint = !showHint;
    } else if (m.type === "reset") {
      if (state.t === START_T && showNames && !showHint) return null;
      t = START_T;
      showNames = true;
      showHint = false;
    } else {
      return null;
    }
    return snapshot(t, showNames, showHint, state.moves + 1, true);
  }

  /** A picture has no winner: it is "done" once it has been changed. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  return {
    WIDTH, HEIGHT, MARGIN, RADIUS, START_T, T_MIN, T_MAX,
    A, B, C, O, E1, E2,
    dist, midpoint, pointAt, parameterOf, angleAt, place,
    start, compute, legalMoves, move, result,
  };
})();
