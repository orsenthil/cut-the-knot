"use strict";

/*
 * Three Incircles in a Right Triangle — DOM-free geometry core.
 *
 * Port of Alexander Bogomolny's ThreeIncirclesInRightTriangle applet, based on
 * an undated Sangaku from the Iwate prefecture (Fukagawa & Pedoe, Japanese
 * Temple Geometry Problems, #2.3.2):
 *
 *   Triangle ABC has a right angle at C, and CD is the altitude to hypotenuse
 *   AB. If r1, r2, r3 are the inradii of ABC, ADC, and BDC respectively, then
 *
 *     r1 + r2 + r3 = CD.
 *
 * Point C moves along the Thales semicircle with diameter AB, keeping angle
 * ACB = 90 degrees. Each incircle is computed the same way as the applet's
 * GetIncircle(P1, P2, P3): find the incenter and average its perpendicular
 * distances to the three sides. The comparison bars on the right mirror the
 * applet's ShowBars(): altitude CD beside the stacked segments r2 + r1 + r3.
 */

const ThreeIncirclesInRightTriangleCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 250;
  const CX = WIDTH / 2;
  const CY = (HEIGHT * 5) / 6;
  const RADIUS = WIDTH / 3;
  const A = Object.freeze({ x: CX - RADIUS, y: CY });
  const B = Object.freeze({ x: CX + RADIUS, y: CY });

  // Inside the applet's random initial band [3*pi/8, 5*pi/8], chosen off-center
  // so ADC and BDC start with visibly distinct sizes.
  const DEFAULT_ANGLE = Math.PI * 0.6;
  const MIN_ANGLE = 0.05;
  const MAX_ANGLE = Math.PI - 0.05;
  const BAR_X = CX + RADIUS + 26;
  const BAR_GAP = 8;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  /** Foot of the perpendicular from p to the line through a and b. */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-18) return { x: a.x, y: a.y };
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** Incenter of triangle (p1, p2, p3), or null if degenerate. */
  function findIncenter(p1, p2, p3) {
    const s1 = dist(p2, p3);
    const s2 = dist(p3, p1);
    const s3 = dist(p1, p2);
    const perim = s1 + s2 + s3;
    if (perim < 1e-9) return null;
    return {
      x: (s1 * p1.x + s2 * p2.x + s3 * p3.x) / perim,
      y: (s1 * p1.y + s2 * p2.y + s3 * p3.y) / perim,
    };
  }

  /**
   * Faithful port of ThreeIncirclesInRightTriangleCanvas.GetIncircle:
   * finds the incenter and averages its perpendicular distances to all 3 sides.
   */
  function getIncircle(p1, p2, p3) {
    const center = findIncenter(p1, p2, p3);
    if (!center) return null;
    const d1 = dist(center, nearestPoint(center, p1, p2));
    const d2 = dist(center, nearestPoint(center, p2, p3));
    const d3 = dist(center, nearestPoint(center, p3, p1));
    return { center, radius: (d1 + d2 + d3) / 3 };
  }

  /** Point C on the upper Thales semicircle for angle theta in (0, pi). */
  function pointForAngle(angle) {
    return {
      x: CX + RADIUS * Math.cos(angle),
      y: CY - RADIUS * Math.sin(angle),
    };
  }

  /** Project a pointer coordinate onto the upper semicircle, clamped away from A and B. */
  function angleFromPoint(p) {
    const dx = p.x - CX;
    const dy = Math.max(0, CY - p.y);
    if (dx * dx + dy * dy < 1e-12) return DEFAULT_ANGLE;
    return clamp(Math.atan2(dy, dx), MIN_ANGLE, MAX_ANGLE);
  }

  function start() {
    return { angle: DEFAULT_ANGLE, showNames: false };
  }

  function withAngle(state, angle) {
    return {
      angle: clamp(angle, MIN_ANGLE, MAX_ANGLE),
      showNames: Boolean(state.showNames),
    };
  }

  function withPoint(state, p) {
    return withAngle(state, angleFromPoint(p));
  }

  function withShowNames(state, on) {
    return {
      angle: state.angle,
      showNames: Boolean(on),
    };
  }

  /**
   * Faithful port of ThreeIncirclesInRightTriangleCanvas.Compute() and ShowBars().
   */
  function compute(state) {
    const angle = state.angle;
    const C = pointForAngle(angle);
    const D = nearestPoint(C, A, B);
    const a = dist(B, C);
    const b = dist(A, C);
    const c = dist(A, B);
    const h = dist(C, D);

    if (h < 1e-6 || a < 1e-6 || b < 1e-6) {
      return {
        valid: false,
        angle,
        A,
        B,
        C,
        D,
        a,
        b,
        c,
        h,
        r1: 0,
        r2: 0,
        r3: 0,
        sum: 0,
        circleI: null,
        circleL: null,
        circleR: null,
        I: null,
        L: null,
        R: null,
        bars: null,
      };
    }

    const circleL = getIncircle(A, D, C);
    const circleR = getIncircle(B, D, C);
    const circleI = getIncircle(A, B, C);

    const L = nearestPoint(circleL.center, A, B);
    const R = nearestPoint(circleR.center, A, B);
    const I = nearestPoint(circleI.center, A, B);

    const r1 = circleI.radius;
    const r2 = circleL.radius;
    const r3 = circleR.radius;
    const sum = r1 + r2 + r3;

    // ShowBars: altitude bar at BAR_X; stacked r2 (left), r1 (main), r3 (right) beside it.
    const stackX = BAR_X + BAR_GAP;
    const yL = CY - r2;
    const yI = yL - r1;
    const yR = yI - r3;

    const bars = {
      altitude: { x: BAR_X, y0: CY, y1: C.y },
      left: { x: stackX, y0: CY, y1: yL },
      main: { x: stackX, y0: yL, y1: yI },
      right: { x: stackX, y0: yI, y1: yR },
    };

    return {
      valid: true,
      angle,
      A,
      B,
      C,
      D,
      a,
      b,
      c,
      h,
      r1,
      r2,
      r3,
      sum,
      circleI,
      circleL,
      circleR,
      I,
      L,
      R,
      bars,
    };
  }

  return {
    WIDTH,
    HEIGHT,
    CX,
    CY,
    RADIUS,
    A,
    B,
    DEFAULT_ANGLE,
    MIN_ANGLE,
    MAX_ANGLE,
    dist,
    nearestPoint,
    findIncenter,
    getIncircle,
    pointForAngle,
    angleFromPoint,
    start,
    withAngle,
    withPoint,
    withShowNames,
    compute,
  };
})();
