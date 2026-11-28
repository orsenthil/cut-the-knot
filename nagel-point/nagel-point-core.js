"use strict";

/*
 * Nagel Point, from Alexander Bogomolny's applet NagelPoint (page:
 * cut-the-knot.org/Curriculum/Geometry/NagelPoint.shtml). This is an
 * illustration, not a game: drag A, B or C and the drawing updates.
 *
 * The page's claim: let D, E, F be where the excircles opposite A, B, C touch
 * BC, CA, AB. Then AD, BE, CF are concurrent, at a point called the Nagel
 * point. The proof uses the equal tangents from each vertex: on the C-excircle
 * AF = AT, BF = BU and CF's tangents give CT = CU, so F splits the perimeter
 * as b + AF = a + BF = s. Ceva's theorem then gives concurrence.
 *
 * The code follows the applet's own ComputePoints(): GeoSDoub.FindExcenter
 * (external angle bisectors rotated in opposite senses), NearestPoint
 * (projection onto a whole line, with Java's SqDist < 0.1 guard), and
 * Intersect (Cramer's rule, with Java's |det| < 1 guard). porting/check-
 * nagel-point.mjs compares all of this with a second transcription of the
 * bytecode and with independent side-length formulas over thousands of
 * triangles.
 *
 * No document, no window, no storage. One global, NagelPointCore; the position
 * is plain data so it can be saved for the tutor.
 */
const NagelPointCore = (() => {
  /** The original applet is 400 x 300; its init() uses these constants. */
  const WIDTH = 400;
  const HEIGHT = 300;
  const GAP = 70;
  const ANGLE = Math.PI / 3;

  /** Checkboxes: "Show names" starts checked, "Hint" starts unchecked. */
  const DEFAULT_SHOW_NAMES = true;
  const DEFAULT_SHOW_HINT = false;

  const EPS = 1e-9;
  const add = (p, q) => ({ x: p.x + q.x, y: p.y + q.y });
  const sub = (p, q) => ({ x: p.x - q.x, y: p.y - q.y });
  const scale = (p, t) => ({ x: p.x * t, y: p.y * t });
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const sqDist = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2;
  const finite = (p) => Number.isFinite(p.x) && Number.isFinite(p.y);

  /* ---- GeoSDoub methods, transcribed from the applet's bytecode ---- */

  /** GeoSDoub.ComputeAngle(p,q,r): angle at p; the guard only covers rounding. */
  function angleAt(p, q, r) {
    const pq = dist(p, q), pr = dist(p, r);
    if (pq * pr < EPS) return NaN;
    const co = (sqDist(p, q) + sqDist(p, r) - sqDist(q, r)) / (2 * pq * pr);
    return Math.acos(Math.max(-1, Math.min(1, co)));
  }

  /** GeoSDoub.FindOrientation: +1 when (q-p) x (r-p) is positive. */
  function orientation(p, q, r) {
    return cross(sub(q, p), sub(r, p)) > 0 ? 1 : -1;
  }

  /** GeoSDoub.Rotate: turn q about center by theta, in the triangle's sense. */
  function rotate(center, q, theta, sense) {
    const co = Math.cos(theta), si = Math.sin(theta);
    const dx = q.x - center.x, dy = q.y - center.y;
    return {
      x: center.x + co * dx - sense * si * dy,
      y: center.y + sense * si * dx + co * dy,
    };
  }

  /** GeoSDoub.Intersect: Java returns NaN when |determinant| < 1. */
  function intersect(p, q, r, s) {
    const a1 = p.y - q.y, b1 = q.x - p.x;
    const c1 = p.x * q.y - p.y * q.x;
    const a2 = r.y - s.y, b2 = s.x - r.x;
    const c2 = r.x * s.y - r.y * s.x;
    const det = a1 * b2 - a2 * b1;
    if (Math.abs(det) < 1) return { x: NaN, y: NaN };
    return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
  }

  /**
   * GeoSDoub.FindExcenter(p,q,r): excenter opposite p. It bisects the outside
   * angles at q and r, with opposite rotation senses.
   */
  function findExcenter(p, q, r) {
    const atQ = (Math.PI - angleAt(q, p, r)) / 2;
    const atR = (Math.PI - angleAt(r, p, q)) / 2;
    const sense = orientation(q, p, r);
    return intersect(q, rotate(q, r, atQ, sense), r, rotate(r, q, atR, -sense));
  }

  /**
   * GeoSDoub.NearestPoint(p,a,b): projection on the whole line ab. Java's
   * guard returns p itself when SqDist(a,p) < 0.1.
   */
  function nearestPoint(p, a, b) {
    if (sqDist(a, p) < 0.1) return { x: p.x, y: p.y };
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < EPS) return { x: a.x, y: a.y };
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    return { x: a.x + dx * t, y: a.y + dy * t };
  }

  /** NagelPointCanvas.GetExcircle(p,q,r): excenter opposite p plus its radius. */
  function getExcircle(p, q, r) {
    const center = findExcenter(p, q, r);
    const foot = nearestPoint(center, q, r);
    return { center, foot, radius: dist(center, foot) };
  }

  /* ------------------------------------ position ---------------------------------- */

  /**
   * NagelPointCanvas.init(), with the applet's 400x300 canvas:
   *   cx = w/2, cy = 3h/5, u = w/5
   *   A = (cx-u/2, cy+70), B = (cx+u, A.y)
   *   C = (cx+u cos60, cy-u sin60-35)
   */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? WIDTH : o.width;
    const height = o.height === undefined ? HEIGHT : o.height;
    const cx = width / 2, cy = (3 * height) / 5, u = width / 5;
    return {
      width, height,
      A: { x: cx - u / 2, y: cy + GAP },
      B: { x: cx + u, y: cy + GAP },
      C: { x: cx + u * Math.cos(ANGLE), y: cy - u * Math.sin(ANGLE) - GAP / 2 },
      showNames: o.showNames === undefined ? DEFAULT_SHOW_NAMES : !!o.showNames,
      showHint: o.showHint === undefined ? DEFAULT_SHOW_HINT : !!o.showHint,
    };
  }

  /** Reset keeps the view and the two switches, and rebuilds ABC. */
  function reset(state, options) {
    const o = options || {};
    return start({
      width: state.width, height: state.height,
      showNames: o.showNames === undefined ? state.showNames : o.showNames,
      showHint: o.showHint === undefined ? state.showHint : o.showHint,
    });
  }

  /** Move one draggable corner; the other corners and switches stay put. */
  function withPoint(state, name, point) {
    if (name !== "A" && name !== "B" && name !== "C") return state;
    return { ...state, [name]: { x: point.x, y: point.y } };
  }

  /** Toggle one of the applet's two checkboxes. */
  function withOption(state, name, value) {
    const key = { names: "showNames", hint: "showHint" }[name];
    return key ? { ...state, [key]: !!value } : state;
  }

  /* ------------------------------------ geometry ---------------------------------- */

  /**
   * NagelPointCanvas.ComputePoints(), verbatim in its choice of points:
   * CircleA/CircleB/CircleC are the excircles opposite A/B/C; D,E,F are their
   * contacts with BC, CA, AB; P,Q,R,S,T,U are the other six tangent points;
   * M is AD n BE. All points are in board units, ready for the tutor.
   */
  function compute(state) {
    const { A, B, C } = state;
    const circleA = getExcircle(A, B, C);
    const circleB = getExcircle(B, C, A);
    const circleC = getExcircle(C, A, B);

    const D = nearestPoint(circleA.center, B, C);
    const E = nearestPoint(circleB.center, C, A);
    const F = nearestPoint(circleC.center, A, B);
    const M = intersect(A, D, B, E);

    const P = nearestPoint(circleA.center, A, B);
    const Q = nearestPoint(circleA.center, A, C);
    const R = nearestPoint(circleB.center, B, C);
    const S = nearestPoint(circleB.center, B, A);
    const T = nearestPoint(circleC.center, C, A);
    const U = nearestPoint(circleC.center, C, B);

    const a = dist(B, C), b = dist(C, A), c = dist(A, B);
    const s = (a + b + c) / 2;
    const area = Math.abs(cross(sub(B, A), sub(C, A))) / 2;

    // Java's NearestPoint returns p rather than a projection below SqDist 0.1.
    const guards = [
      [B, circleA.center], [A, circleA.center], [A, circleA.center],
      [C, circleB.center], [B, circleB.center], [B, circleB.center],
      [A, circleC.center], [C, circleC.center], [C, circleC.center],
    ];
    const points = [A, B, C, D, E, F, M, P, Q, R, S, T, U,
      circleA.center, circleB.center, circleC.center];
    const valid = area > 1e-6 && a > 1e-3 && b > 1e-3 && c > 1e-3
      && points.every(finite)
      && [circleA, circleB, circleC].every((cir) => Number.isFinite(cir.radius) && cir.radius > 1e-6)
      && guards.every(([p, q]) => sqDist(p, q) >= 0.1);

    return {
      A, B, C, D, E, F, M, P, Q, R, S, T, U,
      circleA, circleB, circleC, excircles: [circleA, circleB, circleC],
      sides: { a, b, c, s }, area, valid,
    };
  }

  /* ------------------------------------ claims ------------------------------------ */

  /** Barycentric combination of A,B,C with weights u,v,w. */
  function bary(A, B, C, u, v, w) {
    const t = u + v + w;
    return {
      x: (u * A.x + v * B.x + w * C.x) / t,
      y: (u * A.y + v * B.y + w * C.y) / t,
    };
  }

  /** Barycentric coordinates of p in ABC, normalised to sum 1. */
  function baryCoords(p, A, B, C) {
    const ax = A.x - C.x, ay = A.y - C.y;
    const bx = B.x - C.x, by = B.y - C.y;
    const det = ax * by - bx * ay;
    if (Math.abs(det) < EPS) return null;
    const px = p.x - C.x, py = p.y - C.y;
    const u = (px * by - bx * py) / det;
    const v = (ax * py - px * ay) / det;
    return { u, v, w: 1 - u - v };
  }

  /** True when p lies on the infinite line qr (relative to the diagram's size). */
  function onLine(p, q, r, tol, size) {
    const len = dist(q, r);
    if (len < EPS) return false;
    return Math.abs(cross(sub(p, q), sub(r, q))) / len <= tol * size;
  }

  /**
   * Check every statement on the page, including the equal-tangent steps of
   * its proof. Returns null when the applet's own guards make the picture
   * unusable (a flat or extremely thin triangle).
   */
  function claims(state, tolerance) {
    const m = compute(state);
    if (!m.valid) return null;
    const tol = tolerance === undefined ? 1e-6 : tolerance;
    const { A, B, C, D, E, F, P, Q, R, S, T, U, M } = m;
    const { a, b, c, s } = m.sides;
    const size = Math.max(a, b, c);
    const close = (x, y) => Math.abs(x - y) <= tol * size;
    const near = (p, q) => dist(p, q) <= tol * size;

    // The page's three equal-tangent identities (the C-excircle at F,T,U).
    const AT_AF = close(dist(A, T), dist(A, F));
    const BU_BF = close(dist(B, U), dist(B, F));
    const CT_CU = close(dist(C, T), dist(C, U));

    // F splits the perimeter: AC + AF = BC + BF = s.
    const splitter = close(b + dist(A, F), a + dist(B, F))
      && close(b + dist(A, F), s);

    // All six tangent lengths stated on the page.
    const lengths = close(dist(A, F), s - b) && close(dist(B, F), s - a)
      && close(dist(A, E), s - c) && close(dist(C, E), s - a)
      && close(dist(C, D), s - b) && close(dist(B, D), s - c);

    // Ceva's product, (AE/CE)(CD/BD)(BF/AF) = 1.
    const ceva = close((dist(A, E) / dist(C, E)) * (dist(C, D) / dist(B, D))
      * (dist(B, F) / dist(A, F)), 1);

    // AD, BE and CF meet at M. The other two intersections are only compared
    // when Java's Intersect would have returned a point.
    const xDM = intersect(A, D, C, F);
    const xEM = intersect(B, E, C, F);
    const concurrence = onLine(M, A, D, tol, size) && onLine(M, B, E, tol, size)
      && onLine(M, C, F, tol, size)
      && (!finite(xDM) || near(M, xDM)) && (!finite(xEM) || near(M, xEM));

    // M is the Nagel point: barycentric coordinates (s-a : s-b : s-c).
    const nagel = near(M, bary(A, B, C, s - a, s - b, s - c));
    const coords = baryCoords(M, A, B, C);
    const nagelCoords = Boolean(coords)
      && close(coords.u / (s - a), coords.v / (s - b))
      && close(coords.v / (s - b), coords.w / (s - c));

    // D,E,F are the excircle contacts; P,Q,R,S,T,U are the other six.
    const contacts = near(D, m.circleA.foot) && near(E, m.circleB.foot)
      && near(F, m.circleC.foot)
      && onLine(D, B, C, tol, size) && onLine(E, C, A, tol, size)
      && onLine(F, A, B, tol, size);
    const otherTangents = onLine(P, A, B, tol, size) && onLine(Q, A, C, tol, size)
      && onLine(R, B, C, tol, size) && onLine(S, B, A, tol, size)
      && onLine(T, C, A, tol, size) && onLine(U, C, B, tol, size)
      && Math.abs(dot(sub(P, m.circleA.center), sub(B, A))) <= tol * size * size
      && Math.abs(dot(sub(Q, m.circleA.center), sub(C, A))) <= tol * size * size
      && Math.abs(dot(sub(T, m.circleC.center), sub(A, C))) <= tol * size * size
      && Math.abs(dot(sub(U, m.circleC.center), sub(B, C))) <= tol * size * size;

    const all = AT_AF && BU_BF && CT_CU && splitter && lengths && ceva
      && concurrence && nagel && nagelCoords && contacts && otherTangents;

    return {
      valid: true, AT_AF, BU_BF, CT_CU, splitter, lengths, ceva,
      concurrence, nagel, nagelCoords, contacts, otherTangents, all,
    };
  }

  return {
    WIDTH, HEIGHT, GAP, ANGLE, DEFAULT_SHOW_NAMES, DEFAULT_SHOW_HINT,
    start, reset, withPoint, withOption, compute, claims,
    // Exported so the logic test can compare them with a second transcription.
    add, sub, scale, dot, cross, dist, sqDist, finite,
    angleAt, orientation, rotate, intersect, findExcenter, nearestPoint,
    getExcircle, bary, baryCoords, onLine,
  };
})();
