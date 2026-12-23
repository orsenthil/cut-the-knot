"use strict";

/*
 * Mixtilinear Concurrence — Alexander Bogomolny's applet MixtilinearConcurrence.
 *
 * Drag the corners A, B, C of a triangle and watch the three circles that each
 * touch two sides at a corner and the fixed circle from the inside. If A' is
 * the point where the circle at A touches the fixed circle (and B', C' likewise),
 * then AA', BB' and CC' meet at one point M, and M lies on the line through the
 * fixed circle's centre O and the triangle's incenter I. The page states this
 * for a triangle inside the circle, yet notes that the proof never uses that
 * restriction: this port keeps the applet's own construction for any position
 * of the corners.
 *
 * The one idea the code relies on is the applet's GetTouchyCircle: a circle
 * touching the two rays from a vertex has its centre on the internal angle
 * bisector, at V + t·u. Writing its radius as t·sin(angle/2) and asking for
 * internal tangency to C(O,R) gives one quadratic in t, whose + root the
 * applet always takes. This is transcribed literally, including the small
 * shortcuts of its helpers (Intersect, NearestPoint), so that the check script
 * can compare a second transcription over many configurations.
 *
 * No document, no window, no storage: one global, plain-data positions, and
 * functions that never change the object they are given. There is no win or
 * loss in this illustration, so result() is always null.
 */
const MixtilinearConcurrenceCore = (() => {
  /* Java's GeoSDoub uses these exact cutoffs, not a round-off epsilon. */
  const INTERSECT_CUTOFF = 1;
  const NEAREST_CUTOFF = 0.1;

  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const scale = (p, k) => ({ x: p.x * k, y: p.y * k });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const dist = (p, q) => Math.sqrt(sqDist(p, q));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

  /** GeoSDoub.FindOrientation: +1 for the usual positive area, else -1. */
  function orientation(P, Q, R) {
    const s = R.x * (P.y - Q.y) + R.y * (Q.x - P.x) + P.x * Q.y - Q.x * P.y;
    return s > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate: turn the ray PQ about P by angle, with a signed sense. */
  function rotate(P, Q, angle, sign) {
    const cs = Math.cos(angle);
    const sn = Math.sin(angle);
    return {
      x: P.x + cs * (Q.x - P.x) - sign * sn * (Q.y - P.y),
      y: P.y + sign * sn * (Q.x - P.x) + cs * (Q.y - P.y),
    };
  }

  /** GeoSDoub.ComputeAngle: the usual angle at the first of three points. */
  function computeAngle(P, Q, R) {
    const num = (sqDist(P, Q) + sqDist(P, R) - sqDist(Q, R)) / 2;
    return Math.acos(num / (dist(P, Q) * dist(P, R)));
  }

  /** GeoSDoub.Intersect: NaN point if the determinant is below 1. */
  function intersect(P, Q, R, S) {
    const a1 = P.y - Q.y, b1 = Q.x - P.x, c1 = P.x * Q.y - P.y * Q.x;
    const a2 = R.y - S.y, b2 = S.x - R.x, c2 = R.x * S.y - R.y * S.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < INTERSECT_CUTOFF) return { x: NaN, y: NaN };
    return {
      x: (b1 * c2 - b2 * c1) / det,
      y: (c1 * a2 - c2 * a1) / det,
    };
  }

  /** GeoSDoub.NearestPoint(p,a,b): the foot of the perpendicular, with a cutoff. */
  function nearestPoint(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (sqDist(a, p) < NEAREST_CUTOFF) return { x: p.x, y: p.y };
    const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** GeoSDoub.FindAngleBisector: where the internal bisector at P meets QR. */
  function angleBisector(P, Q, R) {
    const half = computeAngle(P, Q, R) / 2;
    const sign = orientation(P, Q, R);
    return intersect(P, rotate(P, Q, half, sign), Q, R);
  }

  /** GetIncircle's centre: GeoSDoub.FindIncenter, from two bisectors. */
  function incenter(A, B, C) {
    const sign = orientation(A, B, C);
    const fromA = rotate(A, B, computeAngle(A, B, C) / 2, sign);
    const fromB = rotate(B, C, computeAngle(B, C, A) / 2, sign);
    return intersect(A, fromA, B, fromB);
  }

  /** GetIncircle(A,B,C,color): radius is the mean distance to the three sides. */
  function incircle(A, B, C) {
    const I = incenter(A, B, C);
    const r = (dist(I, nearestPoint(I, A, B)) +
      dist(I, nearestPoint(I, B, C)) +
      dist(I, nearestPoint(I, C, A))) / 3;
    return { center: I, radius: r };
  }

  /**
   * GetTouchyCircle(V, P, Q, circle): the circle at vertex V touching the two
   * sides VP, VQ and the given circle. Transcribed from the applet's bytecode.
   * A null result is the applet's answer when the quadratic has no real root.
   */
  function tangentCircle(V, P, Q, circle) {
    const bis = angleBisector(V, P, Q);
    const d = dist(bis, V);
    const u = { x: (bis.x - V.x) / d, y: (bis.y - V.y) / d };
    const half = computeAngle(V, P, Q) / 2;
    const c2 = Math.cos(half) ** 2;
    const O = circle.center, R = circle.radius;
    const b = (V.x - O.x) * u.x + (V.y - O.y) * u.y + R * Math.sin(half);
    const c = sqDist(V, O) - R * R;
    const disc = b * b - c2 * c;
    if (disc < 0) return null;
    const t = (-b + Math.sqrt(disc)) / c2;
    const center = { x: V.x + t * u.x, y: V.y + t * u.y };
    const radius = dist(center, nearestPoint(center, V, P));
    return { center, radius };
  }

  /** CommonPoint: the tangency point on the second circle, away from the first. */
  function commonPoint(c1, c2) {
    const dx = c2.center.x - c1.center.x, dy = c2.center.y - c1.center.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const s = d / c2.radius;
    return { x: c2.center.x + dx / s, y: c2.center.y + dy / s };
  }

  /** Perpendicular distance from p to the infinite line through a and b. */
  function distToLine(p, a, b) {
    const len = dist(a, b);
    return Math.abs(cross(sub(b, a), sub(p, a))) / len;
  }

  /** The starting picture of a 400x300 applet: A high, B and C low, circle fixed. */
  function start(options) {
    const o = options || {};
    if (o.points) {
      return {
        A: { ...o.points.A }, B: { ...o.points.B }, C: { ...o.points.C },
        circle: o.circle
          ? { center: { ...o.circle.center }, radius: o.circle.radius }
          : { center: { x: 200, y: 150 }, radius: 120 },
        showNames: o.showNames !== false,
        showIncircle: !!o.showIncircle,
        showLine: !!o.showLine,
      };
    }
    const width = o.width === undefined ? 400 : o.width;
    const height = o.height === undefined ? 300 : o.height;
    const u = Math.min(width, height) / 5;
    return {
      A: { x: width / 3, y: u / 2 },
      B: { x: width / 4, y: height - u },
      C: { x: (4 * width) / 5, y: height - u },
      circle: { center: { x: width / 2, y: height / 2 }, radius: Math.min(width, height) * 0.4 },
      showNames: o.showNames !== false,
      showIncircle: !!o.showIncircle,
      showLine: !!o.showLine,
    };
  }

  /** Drag one corner. Unknown handles and non-finite coordinates are refused. */
  function move(state, m) {
    if (!m || !["A", "B", "C"].includes(m.point)) return null;
    if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return null;
    return { ...state, [m.point]: { x: m.x, y: m.y } };
  }

  /** Everything Compute() makes, plus the two extra checks the page's claim needs. */
  function figure(state) {
    const { A, B, C, circle } = state;
    const O = circle.center, R = circle.radius;
    const circles = [
      tangentCircle(A, B, C, circle),
      tangentCircle(B, C, A, circle),
      tangentCircle(C, A, B, circle),
    ];
    const inc = incircle(A, B, C);
    const touches = [
      circles[0] && circles[0].radius !== 0 ? commonPoint(circle, circles[0]) : null,
      circles[1] && circles[1].radius !== 0 ? commonPoint(circle, circles[1]) : null,
      circles[2] && circles[2].radius !== 0 ? commonPoint(circle, circles[2]) : null,
    ];
    const [Ap, Bp, Cp] = touches;
    // Compute() uses AA' ∩ BB' for its point M; the other two intersections
    // are added here only so the test can measure the concurrence claim.
    const M = Ap && Bp ? intersect(A, Ap, B, Bp) : null;
    const M2 = Bp && Cp ? intersect(B, Bp, C, Cp) : null;
    const M3 = Cp && Ap ? intersect(C, Cp, A, Ap) : null;
    const concurrency = finite(M) && finite(M2) && finite(M3)
      ? Math.max(dist(M, M2), dist(M, M3)) : null;
    const collinearity = finite(M) && finite(inc.center) && dist(O, inc.center) > 0
      ? distToLine(M, O, inc.center) : null;
    // The applet's + root only gives the page's mixtilinear incircle when it
    // lies inside the given circle; otherwise it encloses the given circle.
    const allInside = circles.every((c) => c && Number.isFinite(c.radius) && c.radius > 0 &&
      c.radius < R && Math.abs(dist(c.center, O) - (R - c.radius)) < 1e-6 * Math.max(1, R));
    return {
      circle, circles, incircle: inc, touches, M, M2, M3,
      concurrency, collinearity, allInside,
    };
  }

  /** This is a theorem illustration: there is no win and no loss. */
  function result(state) {
    return null;
  }

  /** Plain data for the player's record and the tutor, in board units. */
  function position(state) {
    return {
      A: { ...state.A }, B: { ...state.B }, C: { ...state.C },
      circle: { center: { ...state.circle.center }, radius: state.circle.radius },
      showNames: !!state.showNames,
      showIncircle: !!state.showIncircle,
      showLine: !!state.showLine,
    };
  }

  return {
    start, move, figure, result, position,
    add, sub, scale, dot, cross, sqDist, dist, finite,
    orientation, rotate, computeAngle, intersect, nearestPoint,
    angleBisector, incenter, incircle, tangentCircle, commonPoint, distToLine,
  };
})();
