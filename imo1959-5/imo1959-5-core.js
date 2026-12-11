"use strict";

/*
 * Squares in Circles — the geometry of Alexander Bogomolny's applet IMO1959_5,
 * on the cut-the-knot page "Squares in Circles"
 * (Curriculum/Geometry/IMO1959-5.shtml). It illustrates Problem 5 of the 1959
 * International Mathematical Olympiad:
 *
 *   M is a point on the line AB. Squares AMCD and MBEF stand on AM and MB, on
 *   the same side of AB. Their circumcircles, with centres P and Q, meet at M
 *   and at another point N. The lines AF and BC meet at N too. The line MN
 *   always passes through the fixed point S at the bottom of the circle with
 *   AB as diameter. The midpoint T of PQ stays a quarter of AB above AB, so it
 *   runs over a segment. The circle with PQ as diameter passes through M and
 *   through U, the meeting point of the two diagonals AC and BF.
 *
 * The key idea: N sees AM and MB under 45° each (a square's circumcircle turns
 * a side into a quarter circle), so ∠ANB is a right angle; N sits on the circle
 * on AB, and the two 45° angles make MN an angle bisector, which must run
 * through the bottom S of that circle.
 *
 * This is a transcription of IMO1959_5Canvas.Compute and the helper methods it
 * calls (GeoSDoub.Rotate, Midpoint, Intersect, IntersectCirclesX/Y,
 * CTKMoveableDoub.RestrictToLine, GeoSDoub.NearestPoint), with the applet's
 * formulas kept as they are. That includes its Circle radius |B.x − A.x|/2,
 * which is the circle on AB as diameter only while AB is horizontal.
 *
 * One deliberate difference: the applet let A and B be dragged anywhere, and
 * UpgradePoints then copied A.y onto M (or B.y), which could pull M off the
 * line AB. Here A and B slide along one horizontal base, so M is always on AB;
 * the picture stays the one the theorem is about.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, IMO1959Core, so the page loads it with a
 * plain <script> and porting/check-imo1959-5.mjs loads it in Node. Positions
 * are plain data, and every function returns a new object without changing
 * what it was given.
 */
const IMO1959Core = (() => {
  /* The board is 600×560. AB sits at y = 380 and is 180 to 320 long, so the
   * tallest square (at most 380) still fits above it, S (at most 160 below)
   * fits under it and the circle on AB stays on the board. */
  const VIEW = { width: 600, height: 560 };
  const BASE_Y = 380;
  const EDGE = 24;
  const MIN_L = 180;
  const MAX_L = 320;
  const MARGIN = 60; // M may leave the segment AB by this much, as in the applet
  const HANDLES = ["A", "B", "M"]; // M last, so it is painted on top and stays grabbable
  const OPTIONS = ["statement1", "statement2", "statement3", "extra", "hint", "names"];
  const HALF_PI = Math.PI / 2;
  const FLAT = 1; // GeoSDoub.Intersect: |det| < 1 means no crossing
  const SNAP = 0.1; // GeoSDoub.NearestPoint: SqDist under this keeps the point

  const copy = (p) => ({ x: p.x, y: p.y });
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const midpoint = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
  const dist = (p, q) => Math.sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y));

  /** GeoSDoub.Rotate(p, c, angle, sign), exactly as its byte code evaluates it. */
  function rotate(p, c, angle, sign) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    return {
      x: p.x + cos * (c.x - p.x) - sign * sin * (c.y - p.y),
      y: p.y + sign * sin * (c.x - p.x) + cos * (c.y - p.y),
    };
  }

  /** GeoSDoub.NearestPoint(p, a, b): onto the line ab, with its snap to a. */
  function nearestPoint(p, a, b) {
    if ((p.x - a.x) * (p.x - a.x) + (p.y - a.y) * (p.y - a.y) < SNAP) return copy(p);
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy);
    return { x: a.x + t * dx, y: a.y + t * dy };
  }

  /** GeoSDoub.Intersect for the lines p1 p2 and p3 p4, or null if nearly parallel. */
  function lineIntersect(p1, p2, p3, p4) {
    const a = p1.y - p2.y, b = p2.x - p1.x, c = p1.x * p2.y - p1.y * p2.x;
    const d = p3.y - p4.y, e = p4.x - p3.x, f = p3.x * p4.y - p3.y * p4.x;
    const det = a * e - d * b;
    if (!(Math.abs(det) >= FLAT)) return null;
    return { x: (b * f - e * c) / det, y: (c * d - f * a) / det };
  }

  /** GeoSDoub.IntersectCirclesX: the radical line solved for y. */
  function intersectCirclesX(c1, c2) {
    const slope = -(c1.y - c2.y) / (c1.x - c2.x);
    const xm = ((c1.x * c1.x - c2.x * c2.x) + (c1.y * c1.y - c2.y * c2.y)
      - c1.r * c1.r + c2.r * c2.r) / 2 / (c1.x - c2.x);
    const dx = xm - c1.x;
    const a = slope * slope + 1;
    const b = slope * dx - c1.y;
    const c = dx * dx + c1.y * c1.y - c1.r * c1.r;
    const disc = b * b - a * c;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const y1 = (-b + root) / a, y2 = (-b - root) / a;
    return [
      { x: slope * y1 + xm, y: y1 },
      { x: slope * y2 + xm, y: y2 },
    ];
  }

  /** GeoSDoub.IntersectCirclesY: the radical line solved for x. */
  function intersectCirclesY(c1, c2) {
    const slope = -(c1.x - c2.x) / (c1.y - c2.y);
    const ym = ((c1.y * c1.y - c2.y * c2.y) + (c1.x * c1.x - c2.x * c2.x)
      - c1.r * c1.r + c2.r * c2.r) / 2 / (c1.y - c2.y);
    const dy = ym - c1.y;
    const a = slope * slope + 1;
    const b = slope * dy - c1.x;
    const c = dy * dy + c1.x * c1.x - c1.r * c1.r;
    const disc = b * b - a * c;
    if (disc < 0) return null;
    const root = Math.sqrt(disc);
    const x1 = (-b + root) / a, x2 = (-b - root) / a;
    return [
      { x: x1, y: slope * x1 + ym },
      { x: x2, y: slope * x2 + ym },
    ];
  }

  /** GeoSDoub.Intersect(circle, circle): its two branches, or null. */
  function intersectCircles(c1, c2) {
    if (Math.abs(c1.x - c2.x) > 1) return intersectCirclesX(c1, c2);
    if (Math.abs(c1.y - c2.y) > 1) return intersectCirclesY(c1, c2);
    return [copy(c1), copy(c1)];
  }

  /** Other(points, p): the crossing that is not p (the applet's distance test). */
  function other(points, p) {
    if (!points) return null;
    return dist(points[0], p) >= 1 ? points[0] : points[1];
  }

  /**
   * Everything IMO1959_5Canvas.Compute works out from A, B and M, in the
   * applet's own order, plus Nline: the AF ∩ BC value the applet computes first
   * and then overwrites. The page's first statement is that Nline = N.
   */
  function compute(state) {
    const A = state.A, B = state.B, M = state.M;
    const D = rotate(A, M, HALF_PI, -1);
    const C = rotate(M, A, HALF_PI, 1);
    const E = rotate(B, M, HALF_PI, 1);
    const F = rotate(M, B, HALF_PI, -1);
    const P = midpoint(A, C);
    const Q = midpoint(B, F);
    const T = midpoint(P, Q);
    const circleT = { x: T.x, y: T.y, r: dist(P, Q) / 2 };
    const Nline = lineIntersect(A, F, B, C);
    const circleA = { x: P.x, y: P.y, r: dist(P, M) };
    const circleB = { x: Q.x, y: Q.y, r: dist(Q, M) };
    const N = other(intersectCircles(circleA, circleB), M);
    const MN = N ? { p: copy(M), q: copy(N) } : null;
    const centre = midpoint(A, B);
    const circle = { x: centre.x, y: centre.y, r: Math.abs(B.x - A.x) / 2 };
    const S = { x: circle.x, y: circle.y + circle.r };
    const U = { x: circle.x, y: circle.y - circle.r };
    const d = (B.x - A.x) / 4;
    const PP = { x: A.x + d, y: A.y - d };
    const QQ = { x: B.x - d, y: B.y - d };
    const PQ = { p: copy(PP), q: copy(QQ) };
    const P0 = { x: P.x, y: A.y };
    const Q0 = { x: Q.x, y: A.y };
    const nice = { x: (A.x + D.x + B.x + C.x) / 4, y: (A.y + D.y + B.y + C.y) / 4 };
    return {
      A: copy(A), B: copy(B), M: copy(M),
      C, D, E, F, P, Q, T,
      circleT, circleA, circleB, N, Nline, MN, circle, S, U, PP, QQ, PQ, P0, Q0, nice,
    };
  }

  /** The picture a new session opens with: hint and names on, as the applet. */
  function start(options) {
    const o = options || {};
    return {
      A: { x: 150, y: BASE_Y },
      B: { x: 450, y: BASE_Y },
      M: { x: 350, y: BASE_Y },
      statement1: false,
      statement2: false,
      statement3: false,
      extra: false,
      hint: true,
      names: true,
      explored: false,
      moves: 0,
      ...o,
    };
  }

  function afterAction(state) {
    return { ...state, moves: state.moves + 1, explored: true };
  }

  /** A new position with one of the three handles moved. */
  function withPoint(state, name, q) {
    if (!HANDLES.includes(name) || !finite(q)) return state;
    const next = { ...state, A: copy(state.A), B: copy(state.B), M: copy(state.M) };
    if (name === "A") {
      next.A = { x: clamp(q.x, Math.max(EDGE, next.B.x - MAX_L), next.B.x - MIN_L), y: BASE_Y };
    } else if (name === "B") {
      next.B = {
        x: clamp(q.x, next.A.x + MIN_L, Math.min(VIEW.width - EDGE, next.A.x + MAX_L)),
        y: BASE_Y,
      };
    } else {
      // RestrictToLine: M glides on the line AB.
      const on = nearestPoint(q, next.A, next.B);
      next.M = { x: clamp(on.x, next.A.x - MARGIN, next.B.x + MARGIN), y: on.y };
    }
    // Keep M on the (horizontal) base and within reach of A and B.
    next.M = {
      x: clamp(next.M.x, Math.max(EDGE, next.A.x - MARGIN), Math.min(VIEW.width - EDGE, next.B.x + MARGIN)),
      y: BASE_Y,
    };
    return afterAction(next);
  }

  /** A new position with one of the applet's checkboxes changed. */
  function withOption(state, name, value) {
    if (!OPTIONS.includes(name)) return state;
    return afterAction({ ...state, [name]: Boolean(value) });
  }

  /** An illustration has nothing to win; exploring it finishes it. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    VIEW, BASE_Y, EDGE, MIN_L, MAX_L, MARGIN, HANDLES, OPTIONS, FLAT, SNAP,
    start, compute, withPoint, withOption, afterAction, result,
    copy, finite, clamp, midpoint, dist, rotate, nearestPoint, lineIntersect,
    intersectCircles, intersectCirclesX, intersectCirclesY, other,
  };
})();
