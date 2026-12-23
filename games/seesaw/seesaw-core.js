"use strict";

/*
 * See-Saw Lemma, from Alexander Bogomolny's applet SeeSaw
 * (https://www.cut-the-knot.org/Curriculum/Geometry/SeeSaw.shtml).
 *
 * A semicircle with center O and diameter AB sits on a horizontal line, with
 * radius R = |OX| determined by a moveable point X on the semicircle.
 *
 *   A, B  endpoints of the horizontal diameter through O: (O.x - R, O.y) and (O.x + R, O.y)
 *   E, F  where the tangent at X meets the perpendicular tangents at A and B
 *   Y     foot of the perpendicular from X to AB
 *   G     intersection of the diagonals AF and BE
 *
 * Six properties hold for every non-degenerate position of O and X:
 *   1. AF, BE and XY are concurrent at G.
 *   2. XY bisects angle EYF (Statement 1).
 *   3. GX = GY, so G is the midpoint of XY (Statement 2).
 *   4. OE is perpendicular to OF (Statement 3).
 *   5. XY is the harmonic mean of AE and BF: XY = 2 * AE * BF / (AE + BF).
 *   6. OA (= OB = R) is the geometric mean of AE and BF: R = sqrt(AE * BF).
 *
 * The Hint highlights the equal tangent segments from E and F: AE = EX and BF = FX.
 *
 * No DOM, no storage: the position is plain data (two points O and X, plus the
 * display options), so it can be saved and handed to the tutor as it is.
 */
const SeesawCore = (function () {
  /** The applet's canvas is 400 x 300 by default; the page's viewBox matches. */
  const VIEW = { width: 400, height: 300 };
  const MARGIN = 12;

  /**
   * Reset() in SeeSawCanvas places O at (width/2, height*3/4) = (200, 225) and X
   * at radius width/4 = 100 with a random angle in [3*PI/8, 5*PI/8]. Here we
   * pick a deterministic asymmetric angle in that range so the see-saw tilt is
   * immediately visible.
   */
  const START = {
    O: { x: 200, y: 225 },
    X: { x: 170, y: 130 },
  };

  const OVERLAYS = ["none", "statement1", "statement2", "statement3", "hint"];

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  function clampToBoard(p) {
    return {
      x: Math.max(MARGIN, Math.min(VIEW.width - MARGIN, p.x)),
      y: Math.max(MARGIN, Math.min(VIEW.height - MARGIN, p.y)),
    };
  }

  /**
   * Line through p1 perpendicular to p1->p2, matching SeeSawCanvas.Perp(p1, p2).
   * Returns a pair of points [p1, p3] defining the perpendicular line.
   */
  function perp(p1, p2) {
    const p3 = {
      x: p1.x + (p2.y - p1.y) * 10,
      y: p1.y - (p2.x - p1.x) * 10,
    };
    return [p1, p3];
  }

  /** Foot of the perpendicular from p to the line through a and b. */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (!(len2 > 0)) return { x: a.x, y: a.y };
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** Intersection of line(a, b) with line(c, d); null when parallel. */
  function intersect(a, b, c, d) {
    const rx = b.x - a.x, ry = b.y - a.y;
    const sx = d.x - c.x, sy = d.y - c.y;
    const det = rx * sy - ry * sx;
    if (Math.abs(det) < 1e-9) return null;
    const t = ((c.x - a.x) * sy - (c.y - a.y) * sx) / det;
    return { x: a.x + rx * t, y: a.y + ry * t };
  }

  /** Angle at v between rays v->p and v->q, in radians in [0, PI]. */
  function angle(v, p, q) {
    const ax = p.x - v.x, ay = p.y - v.y;
    const bx = q.x - v.x, by = q.y - v.y;
    const na = Math.hypot(ax, ay), nb = Math.hypot(bx, by);
    if (!(na > 0) || !(nb > 0)) return 0;
    const cos = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (na * nb)));
    return Math.acos(cos);
  }

  /**
   * Compute every point and measurement drawn by SeeSawCanvas.Draw().
   * Returns { valid: false } when X coincides with O or lies on the horizontal
   * line through O (where the tangent at X is parallel to the vertical walls).
   */
  function compute(state) {
    const O = state.O, X = state.X;
    if (!finite(O) || !finite(X)) return { valid: false };

    const R = dist(O, X);
    if (R < 1e-6) return { valid: false };
    if (Math.abs(X.y - O.y) < 1e-4) return { valid: false };

    const A = { x: O.x - R, y: O.y };
    const B = { x: O.x + R, y: O.y };
    const lineA = perp(A, O);
    const lineB = perp(B, O);
    const lineX = perp(X, O);

    const Y = nearestPoint(X, A, B);
    const E = intersect(lineA[0], lineA[1], lineX[0], lineX[1]);
    const F = intersect(lineB[0], lineB[1], lineX[0], lineX[1]);
    if (!E || !F) return { valid: false };

    const G = intersect(B, E, A, F);
    if (!G) return { valid: false };

    const AE = dist(A, E);
    const BF = dist(B, F);
    const EX = dist(E, X);
    const FX = dist(F, X);
    const XY = dist(X, Y);
    const GX = dist(G, X);
    const GY = dist(G, Y);
    const angleEYX = angle(Y, E, X);
    const angleFYX = angle(Y, F, X);
    const angleEOF = angle(O, E, F);
    const harmonicMean = (AE + BF) > 0 ? (2 * AE * BF) / (AE + BF) : 0;
    const geometricMean = Math.sqrt(AE * BF);
    const upper = X.y < O.y;

    return {
      valid: true,
      O, X, R, A, B, Y, E, F, G, upper,
      AE, BF, EX, FX, XY, GX, GY,
      angleEYX, angleFYX, angleEOF,
      harmonicMean, geometricMean,
    };
  }

  function defaultOptions() {
    return { names: true, overlay: "none" };
  }

  /** A fresh position. */
  function start(options) {
    const opts = defaultOptions();
    if (options) {
      if ("names" in options) opts.names = Boolean(options.names);
      if ("overlay" in options && OVERLAYS.includes(options.overlay)) {
        opts.overlay = options.overlay;
      }
    }
    return {
      O: { ...START.O },
      X: { ...START.X },
      options: opts,
    };
  }

  /** Move O or X; returns a new state without mutating the old one. */
  function movePoint(state, name, point) {
    if ((name !== "O" && name !== "X") || !finite(point)) return state;
    return { ...state, [name]: clampToBoard(point) };
  }

  function setOption(state, name, value) {
    if (name === "names") {
      return { ...state, options: { ...state.options, names: Boolean(value) } };
    }
    if (name === "overlay" && OVERLAYS.includes(value)) {
      return { ...state, options: { ...state.options, overlay: value } };
    }
    return state;
  }

  /** An illustration has no win or loss: it is explored, which Track handles. */
  function result() {
    return null;
  }

  return {
    VIEW, START, OVERLAYS, start, movePoint, moveVertex: movePoint,
    setOption, compute, result,
    dist, perp, nearestPoint, intersect, angle, clampToBoard,
  };
})();
