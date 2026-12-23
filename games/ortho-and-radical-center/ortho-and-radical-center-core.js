"use strict";

/*
 * Ortho And Radical Center, from Alexander Bogomolny's applet
 * OrthoAndRadicalCenter ("Cherchez le quadrilatère cyclique II").
 *
 * Four points A, B, C, D sit on one circle with centre O. The other two
 * circles through (O, B, C) and (O, A, D) meet again at K; the lines AC and BD
 * meet at L and the lines AB and CD meet at M. The page claims that KM is
 * perpendicular to KO, even when AB is not a diameter and the two inequalities
 * from the original olympiad problem are dropped. Its proof puts L on KM by
 * making M the radical centre of three circles, then shows KO ⟂ KL.
 *
 * The one idea the code relies on is the applet's own construction, transcribed
 * from OrthoAndRadicalCenterCanvas.Compute and GetCircle and from GeoSDoub's
 * FindCircumcenter, Intersect(DoubCircle, DoubCircle) and Intersect(four
 * DoubPoints). All four points are constrained to the given circle, exactly as
 * the applet's RestrictToCircle does.
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, OrthoAndRadicalCenterCore, so the page loads it
 * with a plain <script> and porting/check-ortho-and-radical-center.mjs loads it
 * in Node. Positions are plain data and no function changes what it is given.
 */
const OrthoAndRadicalCenterCore = (() => {
  /** The page embeds the applet at 450 by 400; these are its own defaults. */
  const DEFAULT_WIDTH = 450;
  const DEFAULT_HEIGHT = 400;
  /** The applet's init(): A is at (width/4, 3*height/5) with integer division. */
  const A_X_DIVISOR = 4;
  const A_Y_NUM = 3;
  const A_Y_DIVISOR = 5;
  /** FromCircle(circle, angle) with the applet's two starting angles. */
  const START_ANGLES = [-0.39269908169872414, -1.8849555921538759];
  /** Compute()'s guards and Other()'s one-pixel test. */
  const MIN_CHORD = 2;
  const MIN_DIAMETER = 10;
  const OTHER_EPS = 1;
  const LINE_EPS = 1;
  const NAMES = ["A", "B", "C", "D"];

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y);
  const copy = (p) => ({ x: p.x, y: p.y });

  /** A point on a circle at an angle measured the way Java's Math.sin does. */
  function fromCircle(center, radius, angle) {
    return { x: center.x + radius * Math.cos(angle), y: center.y + radius * Math.sin(angle) };
  }

  /**
   * The applet's init(): A, B are a horizontal chord and C, D are placed on the
   * circle by FromCircle. A/B start fixed (the panel's "Fix A, B" checkbox).
   */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? DEFAULT_WIDTH : o.width;
    const height = o.height === undefined ? DEFAULT_HEIGHT : o.height;
    const a = { x: Math.trunc(width / A_X_DIVISOR), y: Math.trunc(height * A_Y_NUM / A_Y_DIVISOR) };
    const b = { x: width - a.x, y: a.y };
    const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const radius = (b.x - a.x) / 2;
    return {
      width, height, center, radius,
      points: {
        A: a, B: b,
        C: fromCircle(center, radius, START_ANGLES[0]),
        D: fromCircle(center, radius, START_ANGLES[1]),
      },
      fixedAB: true,
    };
  }

  /** Reset keeps the board size and the A/B lock, as the applet's Restart did. */
  function reset(state) {
    const s = start({ width: state.width, height: state.height });
    return { ...s, fixedAB: state.fixedAB };
  }

  /** The panel's two radio buttons: Fix A, B / Free A, B. */
  function setFixedAB(state, fixed) {
    return { ...state, fixedAB: !!fixed };
  }

  /**
   * Drag a point. CTKMoveableDoub.UpdateLocation adds the drag offset and then
   * projects back onto the guide circle, so every vertex stays on the circle:
   * new point = centre + radius * (target - centre) / distance.
   * A and B ignore a drag while they are fixed.
   */
  function movePoint(state, name, target) {
    if (NAMES.indexOf(name) < 0) return state;
    if (state.fixedAB && (name === "A" || name === "B")) return state;
    const p = state.points[name];
    const dx = target.x - state.center.x, dy = target.y - state.center.y;
    const d = Math.hypot(dx, dy);
    if (!(d > 0)) return state;
    const moved = {
      x: state.center.x + state.radius * dx / d,
      y: state.center.y + state.radius * dy / d,
    };
    if (moved.x === p.x && moved.y === p.y) return state;
    return { ...state, points: { ...state.points, [name]: moved } };
  }

  /** GeoSDoub.Intersect(DoubPoint x4): NaN when the denominator is under 1. */
  function intersectLines(p, q, u, v) {
    const a = p.y - q.y, b = q.x - p.x, c = p.x * q.y - p.y * q.x;
    const d = u.y - v.y, e = v.x - u.x, f = u.x * v.y - u.y * v.x;
    const den = a * e - d * b;
    if (Math.abs(den) < LINE_EPS) return { x: NaN, y: NaN };
    return { x: (b * f - e * c) / den, y: (c * d - f * a) / den };
  }

  /**
   * GeoSDoub.FindCircumcenter plus GetCircle: the centre is where the two
   * perpendicular bisectors meet and the radius is the mean of the three
   * distances (equal for a true circumcircle, so the mean is just for setup).
   */
  function circumcircle(a, b, c) {
    const m1 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const m2 = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const p1 = { x: m1.x + (b.y - a.y), y: m1.y - (b.x - a.x) };
    const p2 = { x: m2.x + (c.y - b.y), y: m2.y - (c.x - b.x) };
    const center = intersectLines(m1, p1, m2, p2);
    const radius = (dist(center, a) + dist(center, b) + dist(center, c)) / 3;
    return { center, radius };
  }

  /* ---- GeoSDoub.Intersect(DoubCircle, DoubCircle), x and y branches ---- */

  function intersectCirclesX(a, b) {
    const slope = -(a.center.y - b.center.y) / (a.center.x - b.center.x);
    const B = (a.center.x * a.center.x - b.center.x * b.center.x +
      a.center.y * a.center.y - b.center.y * b.center.y -
      a.radius * a.radius + b.radius * b.radius) / 2 / (a.center.x - b.center.x);
    const h = B - a.center.x;
    const qa = slope * slope + 1;
    const qb = slope * h - a.center.y;
    const qc = h * h + a.center.y * a.center.y - a.radius * a.radius;
    let disc = qb * qb - qa * qc;
    if (disc < 0) return null;
    disc = Math.sqrt(disc);
    const y0 = (-qb + disc) / qa, y1 = (-qb - disc) / qa;
    return [{ x: slope * y0 + B, y: y0 }, { x: slope * y1 + B, y: y1 }];
  }

  function intersectCirclesY(a, b) {
    const slope = -(a.center.x - b.center.x) / (a.center.y - b.center.y);
    const B = (a.center.y * a.center.y - b.center.y * b.center.y +
      a.center.x * a.center.x - b.center.x * b.center.x -
      a.radius * a.radius + b.radius * b.radius) / 2 / (a.center.y - b.center.y);
    const h = B - a.center.y;
    const qa = slope * slope + 1;
    const qb = slope * h - a.center.x;
    const qc = h * h + a.center.x * a.center.x - a.radius * a.radius;
    let disc = qb * qb - qa * qc;
    if (disc < 0) return null;
    disc = Math.sqrt(disc);
    const x0 = (-qb + disc) / qa, x1 = (-qb - disc) / qa;
    return [{ x: x0, y: slope * x0 + B }, { x: x1, y: slope * x1 + B }];
  }

  function intersectCircles(a, b) {
    if (Math.abs(a.center.x - b.center.x) > 1) return intersectCirclesX(a, b);
    if (Math.abs(a.center.y - b.center.y) > 1) return intersectCirclesY(a, b);
    return [copy(a.center), copy(a.center)];
  }

  /** Other(pts, O): O is one intersection, so this picks the other one. */
  function other(pts, ref) {
    if (!pts || !pts[0] || !pts[1]) return null;
    return dist(pts[0], ref) < OTHER_EPS ? pts[1] : pts[0];
  }

  /**
   * OrthoAndRadicalCenterCanvas.Compute. The six guards are the dcmpg/iflt
   * tests in the bytecode; a skipped frame has no K, L or M.
   */
  function compute(state) {
    const { A, B, C, D } = state.points;
    const O = state.center;
    if (dist(C, D) < MIN_CHORD || dist(A, B) < MIN_DIAMETER ||
        dist(A, C) < MIN_CHORD || dist(B, C) < MIN_CHORD ||
        dist(A, D) < MIN_CHORD || dist(B, D) < MIN_CHORD) {
      return { skipped: true, center: O, K: null, L: null, M: null, circleC: null, circleD: null };
    }
    const circleC = circumcircle(O, B, C);
    const circleD = circumcircle(O, A, D);
    return {
      skipped: false, center: O,
      K: other(intersectCircles(circleC, circleD), O),
      L: intersectLines(A, C, B, D),
      M: intersectLines(A, B, C, D),
      circleC, circleD,
    };
  }

  /** Power of a point for a circle, used for the radical-centre claim. */
  function power(circle, p) {
    return sqDist(circle.center, p) - circle.radius * circle.radius;
  }

  /** How far d is from the circle through a, b, c, relative to its radius. */
  function cyclicError(a, b, c, d) {
    const circle = circumcircle(a, b, c);
    if (!(circle.radius > 0)) return NaN;
    return Math.abs(dist(circle.center, d) - circle.radius) / circle.radius;
  }

  /** Dot-product error for KO perpendicular to KM, and for K,L,M collinear. */
  function rightAngleError(result) {
    if (!result || result.skipped || !result.K || !result.M) return NaN;
    const u = { x: result.center.x - result.K.x, y: result.center.y - result.K.y };
    const v = { x: result.M.x - result.K.x, y: result.M.y - result.K.y };
    const un = Math.hypot(u.x, u.y), vn = Math.hypot(v.x, v.y);
    if (!(un > 0) || !(vn > 0)) return NaN;
    return Math.abs((u.x * v.x + u.y * v.y) / (un * vn));
  }

  function collinearError(result) {
    if (!result || result.skipped || !result.K || !result.L || !result.M) return NaN;
    const u = { x: result.K.x - result.M.x, y: result.K.y - result.M.y };
    const v = { x: result.L.x - result.M.x, y: result.L.y - result.M.y };
    const un = Math.hypot(u.x, u.y), vn = Math.hypot(v.x, v.y);
    if (!(un > 0) || !(vn > 0)) return NaN;
    return Math.abs((u.x * v.y - u.y * v.x) / (un * vn));
  }

  /** The plain position saved for the player's record and the tutor. */
  function position(state, result) {
    const info = result || compute(state);
    return {
      width: state.width, height: state.height,
      center: copy(state.center), radius: state.radius,
      points: Object.keys(state.points).reduce((acc, name) => {
        acc[name] = copy(state.points[name]);
        return acc;
      }, {}),
      fixedAB: state.fixedAB,
      skipped: info.skipped,
      K: info.K && copy(info.K), L: info.L && copy(info.L), M: info.M && copy(info.M),
    };
  }

  return {
    DEFAULT_WIDTH, DEFAULT_HEIGHT, START_ANGLES,
    MIN_CHORD, MIN_DIAMETER, OTHER_EPS, LINE_EPS, NAMES,
    dist, sqDist, copy, fromCircle, start, reset, setFixedAB, movePoint,
    intersectLines, circumcircle, intersectCirclesX, intersectCirclesY,
    intersectCircles, other, compute, power, cyclicError,
    rightAngleError, collinearError, position,
  };
})();
