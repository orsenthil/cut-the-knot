"use strict";

/*
 * Sum Of Arctangents, from Alexander Bogomolny's applet SumOfArctangents
 * ("Hunting Right Angles").
 *
 * Three corners A, B, C sit on the points of a square grid (N squares a side,
 * N from 3 to 100, 10 to begin with). The applet marks a right angle whenever
 * the triangle has one; the page then turns each right triangle into an
 * identity between arctangents: the angles at the acute corners are arctangents
 * of fractions, and the two angles that make up a right angle (or a 45 degree
 * angle) add up to a known sum.
 *
 * The one idea the code relies on: with grid corners every squared side is a
 * whole number, so "is it right?" is Pythagoras on integers
 * (|AB|^2 + |BC|^2 = |CA|^2, exactly), and the tangent of every angle is a
 * fraction, |cross| / dot of the two sides leaving the corner.
 *
 * The position is plain data: { n, pts: [[ax, ay], [bx, by], [cx, cy]] }, grid
 * coordinates counted from the lower left corner. Functions return new
 * positions. As in the applet, changing N keeps the corners where they are in
 * grid units, so a corner can end up outside a smaller grid.
 */
const SumOfArctangentsCore = (() => {
  const MIN_N = 3;
  const MAX_N = 100;
  const DEFAULT_N = 10;
  const NAMES = ["A", "B", "C"];
  // The applet's starting corners (grid units).
  const START_POINTS = [[3, 7], [8, 1], [1, 2]];

  function start(options) {
    const n = options && options.n != null ? clampN(options.n) : DEFAULT_N;
    return { n, pts: START_POINTS.map((p) => p.slice()) };
  }

  function clampN(n) {
    n = Math.round(Number(n));
    if (!Number.isFinite(n)) n = DEFAULT_N;
    return Math.max(MIN_N, Math.min(MAX_N, n));
  }

  /** New grid size; the corners keep their grid coordinates (as in the applet). */
  function setN(state, n) {
    return { n: clampN(n), pts: state.pts.map((p) => p.slice()) };
  }

  /** The grid point nearest to a position given in grid units (never below 0). */
  function snap(v) {
    return Math.max(0, Math.floor(v + 0.5));
  }

  /** Move corner i (0, 1, 2) to grid point (x, y), or null if not allowed. */
  function move(state, m) {
    if (!m || !(m.i >= 0 && m.i <= 2) || !Number.isInteger(m.i)) return null;
    if (!Number.isInteger(m.x) || !Number.isInteger(m.y) || m.x < 0 || m.y < 0) return null;
    const pts = state.pts.map((p) => p.slice());
    pts[m.i] = [m.x, m.y];
    return { n: state.n, pts };
  }

  function sq(p, q) {
    const dx = p[0] - q[0];
    const dy = p[1] - q[1];
    return dx * dx + dy * dy;
  }

  /** Squared sides: ab, bc, ca. */
  function sides(state) {
    const [A, B, C] = state.pts;
    return { ab: sq(A, B), bc: sq(B, C), ca: sq(C, A) };
  }

  /**
   * Which corners hold a right angle: an array of corner indexes (0 = A).
   * Pythagoras on the three squared sides. Two coincident corners are not a
   * triangle, so nothing is reported for them (the applet marks one; see the
   * page's maths section).
   */
  function rightCorners(state) {
    const s = sides(state);
    if (s.ab === 0 || s.bc === 0 || s.ca === 0) return [];
    const out = [];
    if (s.ab + s.ca === s.bc) out.push(0);
    if (s.ab + s.bc === s.ca) out.push(1);
    if (s.bc + s.ca === s.ab) out.push(2);
    return out;
  }

  function isTriangle(state) {
    const [A, B, C] = state.pts;
    return (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) !== 0;
  }

  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b) { [a, b] = [b, a % b]; }
    return a;
  }

  /** tan of the angle at corner i as a reduced fraction { num, den } (den 0 = right angle). */
  function tangent(state, i) {
    const P = state.pts[i];
    const Q = state.pts[(i + 1) % 3];
    const R = state.pts[(i + 2) % 3];
    const ux = Q[0] - P[0], uy = Q[1] - P[1];
    const vx = R[0] - P[0], vy = R[1] - P[1];
    const cross = Math.abs(ux * vy - uy * vx);
    const dot = ux * vx + uy * vy;
    if (cross === 0 && dot === 0) return null; // a coincident corner: no angle
    // tan = cross / dot, with the sign carried by dot (obtuse angles are negative).
    const g = gcd(cross, dot) || 1;
    return { num: cross / g, den: dot / g };
  }

  /** The angle at corner i in degrees, or null when a side has no length. */
  function angle(state, i) {
    const P = state.pts[i];
    const Q = state.pts[(i + 1) % 3];
    const R = state.pts[(i + 2) % 3];
    const ux = Q[0] - P[0], uy = Q[1] - P[1];
    const vx = R[0] - P[0], vy = R[1] - P[1];
    if ((ux === 0 && uy === 0) || (vx === 0 && vy === 0)) return null;
    return Math.atan2(Math.abs(ux * vy - uy * vx), ux * vx + uy * vy) * 180 / Math.PI;
  }

  /** "p/q" or "p" for a reduced fraction. */
  function fraction(f) {
    if (f.den === 0) return "undefined";
    const sign = f.den < 0 ? "-" : "";
    const d = Math.abs(f.den);
    return d === 1 ? sign + f.num : sign + f.num + "/" + d;
  }

  /** "demo" has no result: the page counts a play as explored. */
  function result() {
    return null;
  }

  /** Right isosceles triangle from C and the vector (u, v): A = C + (u, v), B = C + (v, -u). */
  function isoscelesRight(c, u, v) {
    return { A: [c[0] + u, c[1] + v], B: [c[0] + v, c[1] - u], C: c.slice() };
  }

  return {
    MIN_N, MAX_N, DEFAULT_N, NAMES,
    start, setN, snap, move, sides, rightCorners, isTriangle,
    tangent, angle, fraction, result, isoscelesRight, gcd,
  };
})();
