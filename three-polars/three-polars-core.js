"use strict";

/*
 * Three Polars (La Hire's Theorem), from Alexander Bogomolny's applet ThreePolars.
 *
 * Given a circle centered at O (with radius point R) and two points A and B
 * outside the circle, draw the tangents AC, AD from A and BE, BF from B.
 * The chord of contact CD is the polar of A, and EF is the polar of B.
 * By La Hire's theorem, B lies on line CD if and only if A lies on line EF.
 *
 * The core relies on the circle-circle intersection method of ThreePolarsCanvas:
 * for an exterior point P at distance d > r from O, the tangency points are the
 * intersections of circle(O, r) with circle(P, sqrt(d^2 - r^2)). When P lies on
 * the circle (d <= r + 0.1), the polar falls back to the tangent at P.
 *
 * This file is the geometry and nothing else: no document, no window, no DOM.
 * It defines one global, ThreePolarsCore, so the page loads it with a plain
 * <script> and porting/check-three-polars.mjs loads it in Node.
 */
const ThreePolarsCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const MARGIN = 10;
  const MIN_RADIUS = 12;
  const TANGENT_EPS = 0.1;   // ThreePolarsCanvas.GetTangents threshold
  const LINE_EPS = 0.5;      // ThreePolarsCanvas.GetLine threshold
  const TOUCH_TOL = 1.0;     // ThreePolarsCanvas.CheckTouch threshold

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** Initial state matching ThreePolarsCanvas.init() on a 400x300 canvas. */
  function start(opts) {
    const ox = Math.floor(WIDTH / 5);
    const oy = HEIGHT * (2 / 3);
    const r = (HEIGHT / 2) / 4; // 37.5
    return {
      O: { x: ox, y: oy },
      R: { x: ox - r, y: oy },
      A: { x: ox + 4 * r, y: oy },
      B: { x: ox, y: oy - 2 * r },
      showNames: opts && typeof opts.showNames === "boolean" ? opts.showNames : true,
    };
  }

  /** Return a new state with one draggable point moved, clamped to the board. */
  function withPoint(state, name, pt) {
    if (!pt || !["O", "R", "A", "B"].includes(name)) return state;
    const nx = clamp(pt.x, MARGIN, WIDTH - MARGIN);
    const ny = clamp(pt.y, MARGIN, HEIGHT - MARGIN);

    if (name === "O") {
      const dx = nx - state.O.x;
      const dy = ny - state.O.y;
      let rx = clamp(state.R.x + dx, MARGIN, WIDTH - MARGIN);
      let ry = clamp(state.R.y + dy, MARGIN, HEIGHT - MARGIN);
      const d = Math.hypot(rx - nx, ry - ny);
      if (d < MIN_RADIUS) {
        const ux = d > 1e-9 ? (rx - nx) / d : -1;
        const uy = d > 1e-9 ? (ry - ny) / d : 0;
        rx = clamp(nx + ux * MIN_RADIUS, MARGIN, WIDTH - MARGIN);
        ry = clamp(ny + uy * MIN_RADIUS, MARGIN, HEIGHT - MARGIN);
      }
      return { ...state, O: { x: nx, y: ny }, R: { x: rx, y: ry } };
    }

    if (name === "R") {
      let rx = nx;
      let ry = ny;
      const dx = rx - state.O.x;
      const dy = ry - state.O.y;
      const d = Math.hypot(dx, dy);
      if (d < MIN_RADIUS) {
        const ux = d > 1e-9 ? dx / d : -1;
        const uy = d > 1e-9 ? dy / d : 0;
        rx = clamp(state.O.x + ux * MIN_RADIUS, MARGIN, WIDTH - MARGIN);
        ry = clamp(state.O.y + uy * MIN_RADIUS, MARGIN, HEIGHT - MARGIN);
      }
      return { ...state, R: { x: rx, y: ry } };
    }

    return { ...state, [name]: { x: nx, y: ny } };
  }

  /** Return a new state with a boolean option updated. */
  function withFlag(state, flag, value) {
    if (flag !== "showNames") return state;
    return { ...state, [flag]: Boolean(value) };
  }

  /**
   * Intersection points of circle(c1, r1) and circle(c2, r2).
   * Mirrors GeoSDoub.Intersect(DoubCircle, DoubCircle).
   */
  function circleIntersect(c1, r1, c2, r2) {
    const dx = c2.x - c1.x;
    const dy = c2.y - c1.y;
    const d = Math.hypot(dx, dy);
    if (d < 1e-12 || d > r1 + r2 + 1e-9 || d < Math.abs(r1 - r2) - 1e-9) {
      return null;
    }
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
    const xm = c1.x + (a * dx) / d;
    const ym = c1.y + (a * dy) / d;
    const rx = (-dy * h) / d;
    const ry = (dx * h) / d;
    return [
      { x: xm + rx, y: ym + ry },
      { x: xm - rx, y: ym - ry },
    ];
  }

  /**
   * Tangency points from P to circle(O, r), mirroring ThreePolarsCanvas.GetTangents.
   * Returns null if P is strictly inside the circle, [P, P] if P is on the circle
   * (within TANGENT_EPS), or [T1, T2] if P is outside.
   */
  function getTangents(O, r, P) {
    const d = dist(O, P);
    if (d < r) return null;
    if (d <= r + TANGENT_EPS) {
      return [{ x: P.x, y: P.y }, { x: P.x, y: P.y }];
    }
    const t = Math.sqrt(d * d - r * r);
    return circleIntersect(O, r, P, t);
  }

  /**
   * Tangent line to circle(O, r) at point P on the circle,
   * mirroring ThreePolarsCanvas.TangentAt.
   */
  function tangentAt(O, P) {
    return {
      p1: { x: P.x, y: P.y },
      p2: { x: P.x + (P.y - O.y), y: P.y - (P.x - O.x) },
    };
  }

  /**
   * Line through p1 and p2, or tangent at p1 when p1 and p2 are closer than LINE_EPS,
   * mirroring ThreePolarsCanvas.GetLine.
   */
  function getLine(O, p1, p2) {
    if (!p1 || !p2) return null;
    if (dist(p1, p2) < LINE_EPS) return tangentAt(O, p1);
    return { p1, p2 };
  }

  /** Perpendicular distance from point p to the infinite line { p1, p2 }. */
  function pointLineDist(p, line) {
    if (!line) return null;
    const dx = line.p2.x - line.p1.x;
    const dy = line.p2.y - line.p1.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-12) return null;
    return Math.abs((p.x - line.p1.x) * dy - (p.y - line.p1.y) * dx) / len;
  }

  /**
   * General analytic polar of any point P != O with respect to circle(O, r):
   * the set of points X satisfying (P - O) . (X - O) = r^2.
   */
  function polarLine(O, r, P) {
    const dx = P.x - O.x;
    const dy = P.y - O.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < 1e-12 || r <= 0) return null;
    const scale = (r * r) / d2;
    const foot = { x: O.x + dx * scale, y: O.y + dy * scale };
    return {
      p1: foot,
      p2: { x: foot.x - dy, y: foot.y + dx },
      foot,
    };
  }

  /** Compute all derived points, polars, distances and touch state. */
  function compute(state) {
    const { O, R, A, B } = state;
    const r = dist(O, R);
    const distA = dist(O, A);
    const distB = dist(O, B);

    const tanA = getTangents(O, r, A);
    const C = tanA ? tanA[0] : null;
    const D = tanA ? tanA[1] : null;

    const tanB = getTangents(O, r, B);
    const E = tanB ? tanB[0] : null;
    const F = tanB ? tanB[1] : null;

    // In ThreePolarsCanvas: LineB = GetLine(C, D) (polar of A), LineA = GetLine(E, F) (polar of B).
    const lineCD = getLine(O, C, D);
    const lineEF = getLine(O, E, F);

    const distBToCD = pointLineDist(B, lineCD);
    const distAToEF = pointLineDist(A, lineEF);

    // ThreePolarsCanvas.CheckTouch() checks Dist(A, LineA) < 1.0.
    const touchA = distAToEF !== null && distAToEF < TOUCH_TOL;
    const touchB = distBToCD !== null && distBToCD < TOUCH_TOL;

    const polarA = polarLine(O, r, A);
    const polarB = polarLine(O, r, B);

    return {
      r,
      distA,
      distB,
      aInside: distA < r,
      bInside: distB < r,
      C,
      D,
      E,
      F,
      lineCD,
      lineEF,
      distBToCD,
      distAToEF,
      touchA,
      touchB,
      aligned: touchA || touchB,
      polarA,
      polarB,
    };
  }

  return {
    WIDTH,
    HEIGHT,
    MIN_RADIUS,
    TOUCH_TOL,
    dist,
    start,
    withPoint,
    withFlag,
    circleIntersect,
    getTangents,
    tangentAt,
    getLine,
    pointLineDist,
    polarLine,
    compute,
  };
})();
