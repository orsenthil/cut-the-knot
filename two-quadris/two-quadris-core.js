"use strict";

/*
 * Two Quadrilaterals: four points A, B, C, D move on a circle. The tangent
 * to the circle at each point meets the neighbouring tangents in the corners
 * A', B', C', D' of a quadrilateral circumscribed about the circle. The
 * picture never changes in one respect: M, where the sidelines AB and CD
 * meet, lies on the diagonal B'D', and K, where AD and BC meet, lies on the
 * diagonal A'C' (the two diagonals of ABCD and of A'B'C'D' also cross at one
 * shared point P).
 *
 * This file is the geometry and nothing else: no document, no window. It
 * defines one global, TwoQuadrisCore, so the page loads it with a plain
 * <script> and the logic test can load it in Node. Positions are plain data
 * in the board's viewBox units: the centre O, the radius, the direction of
 * the radius handle R, and the four angles round the circle.
 *
 * Dragging follows the applet: A, B, C and D are held on the circle (a drag
 * is projected radially onto it), O moves the whole circle, and R sets the
 * radius by its distance from O. A corner A' is absent (null) when the
 * tangents at its two points are parallel; if any corner is absent or too
 * far away the outer quadrilateral cannot be drawn (`valid` is false),
 * which is the applet's own guard against intersections at infinity.
 */

const TwoQuadrisCore = (() => {
  const VIEW = { x: 0, y: 0, width: 460, height: 360 };
  const PAD = 16;
  const MIN_RADIUS = 18;
  const MAX_RADIUS = 170;
  const FAR = 10000; // an intersection further than this counts as at infinity

  const KEYS = ["A", "B", "C", "D"];

  /* The starting angles, in radians: 0, 99 degrees, 240 degrees, 300 degrees. */
  const START_ANGLES = {
    A: 0,
    B: 1.727875959474386,
    C: 4.1887902047863905,
    D: 5.235987755982989,
  };
  const START_CENTRE = { x: 230, y: 180 };
  const START_RADIUS = 64;

  const point = (x, y) => ({ x, y });
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clampNum = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function pointOnCircle(state, angle) {
    return point(
      state.O.x + state.radius * Math.cos(angle),
      state.O.y + state.radius * Math.sin(angle),
    );
  }

  /** Intersection of the lines a-b and c-d, or null when they are parallel. */
  function intersect(a, b, c, d) {
    const r = sub(b, a);
    const s = sub(d, c);
    const den = cross(r, s);
    const scale = Math.hypot(r.x, r.y) * Math.hypot(s.x, s.y);
    if (!Number.isFinite(den) || !scale || Math.abs(den) < 1e-12 * scale) return null;
    const q = add(a, mul(r, cross(sub(c, a), s) / den));
    return Number.isFinite(q.x) && Number.isFinite(q.y) ? q : null;
  }

  /** Distance from p to the line through a and b. */
  function distanceToLine(p, a, b) {
    const n = dist(a, b);
    return n > 0 ? Math.abs(cross(sub(b, a), sub(p, a))) / n : dist(p, a);
  }

  /** A second point on the tangent at p: p turned a quarter turn about O. */
  function tangentPartner(state, p) {
    return point(p.x - (p.y - state.O.y), p.y + (p.x - state.O.x));
  }

  function finitePoint(p) {
    return p && Number.isFinite(p.x) && Number.isFinite(p.y)
      && Math.abs(p.x) <= FAR && Math.abs(p.y) <= FAR;
  }

  function optionsIn(o) {
    const src = o || {};
    return {
      names: src.names === undefined ? true : !!src.names,
      extendLines: src.extendLines === undefined ? true : !!src.extendLines,
      diagonals: src.diagonals === undefined ? true : !!src.diagonals,
    };
  }

  /** The starting picture: points at 0, 99, 240 and 300 degrees. */
  function start(options) {
    return {
      O: point(START_CENTRE.x, START_CENTRE.y),
      radius: START_RADIUS,
      radiusAngle: Math.PI,
      angles: Object.assign({}, START_ANGLES),
      options: optionsIn(options),
      explored: false,
    };
  }

  function reset(state) {
    const s = start(state.options);
    s.explored = !!state.explored;
    return s;
  }

  function clampFor(state, name, p) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    if (KEYS.indexOf(name) >= 0) {
      const v = sub(p, state.O);
      const d = Math.hypot(v.x, v.y);
      if (d < 1e-9) return pointOnCircle(state, state.angles[name]);
      return pointOnCircle(state, Math.atan2(v.y, v.x));
    }
    if (name === "O") {
      return point(
        clampNum(p.x, VIEW.x + PAD, VIEW.x + VIEW.width - PAD),
        clampNum(p.y, VIEW.y + PAD, VIEW.y + VIEW.height - PAD),
      );
    }
    if (name === "R") {
      const v = sub(p, state.O);
      const d = Math.hypot(v.x, v.y);
      const a = d < 1e-9 ? state.radiusAngle : Math.atan2(v.y, v.x);
      const r = clampNum(d, MIN_RADIUS, MAX_RADIUS);
      return point(state.O.x + r * Math.cos(a), state.O.y + r * Math.sin(a));
    }
    return point(p.x, p.y);
  }

  function move(state, name, p) {
    const q = clampFor(state, name, p);
    if (!q) return state;
    if (name === "O") {
      return Object.assign({}, state, { O: q, explored: true });
    }
    if (name === "R") {
      const v = sub(q, state.O);
      const d = Math.hypot(v.x, v.y);
      return Object.assign({}, state, {
        radius: d,
        radiusAngle: d < 1e-9 ? state.radiusAngle : Math.atan2(v.y, v.x),
        explored: true,
      });
    }
    if (KEYS.indexOf(name) >= 0) {
      const angles = Object.assign({}, state.angles);
      angles[name] = Math.atan2(q.y - state.O.y, q.x - state.O.x);
      return Object.assign({}, state, { angles, explored: true });
    }
    return state;
  }

  function setOption(state, name, on) {
    if (!Object.prototype.hasOwnProperty.call(state.options, name)) return state;
    return Object.assign({}, state, {
      options: Object.assign({}, state.options, { [name]: !!on }),
      explored: true,
    });
  }

  /**
   * Every point of the drawing, from the centre, radius and four angles.
   * Corners and meeting points are null when the lines are parallel.
   */
  function geometry(state) {
    const A = pointOnCircle(state, state.angles.A);
    const B = pointOnCircle(state, state.angles.B);
    const C = pointOnCircle(state, state.angles.C);
    const D = pointOnCircle(state, state.angles.D);
    const R = pointOnCircle(
      { O: state.O, radius: state.radius }, state.radiusAngle,
    );

    const tA = tangentPartner(state, A);
    const tB = tangentPartner(state, B);
    const tC = tangentPartner(state, C);
    const tD = tangentPartner(state, D);

    const Ap = intersect(A, tA, B, tB);
    const Bp = intersect(B, tB, C, tC);
    const Cp = intersect(C, tC, D, tD);
    const Dp = intersect(D, tD, A, tA);

    const valid = [Ap, Bp, Cp, Dp].every(finitePoint);

    const M = intersect(A, B, C, D);
    const K = intersect(A, D, B, C);
    const P = intersect(A, C, B, D);
    const outerP = valid ? intersect(Ap, Cp, Bp, Dp) : null;
    const U = valid ? intersect(Ap, Bp, Cp, Dp) : null;
    const V = valid ? intersect(Bp, Cp, Dp, Ap) : null;

    const claims = {
      diagonalGap: P && outerP ? dist(P, outerP) : null,
      mToBpDp: M && Bp && Dp ? distanceToLine(M, Bp, Dp) : null,
      kToApCp: K && Ap && Cp ? distanceToLine(K, Ap, Cp) : null,
      uToMK: U && M && K && dist(M, K) > 1e-9 ? distanceToLine(U, M, K) : null,
      vToMK: V && M && K && dist(M, K) > 1e-9 ? distanceToLine(V, M, K) : null,
    };

    return {
      O: state.O, R, radius: state.radius,
      A, B, C, D,
      Ap, Bp, Cp, Dp,
      M, K, P, outerP, U, V,
      valid, claims,
    };
  }

  function describe(state) {
    const g = geometry(state);
    if (!g.valid) {
      return "Two neighbouring tangents are parallel, or meet too far away, "
        + "so the outer shape is off the board. Drag A, B, C or D on the circle.";
    }
    if (!g.M || !g.K) {
      return "A pair of opposite side lines is parallel, so they meet at infinity. "
        + "Drag a point on the circle to move them again.";
    }
    return "M lies on B\u2032D\u2032 and K lies on A\u2032C\u2032, and both pairs "
      + "of diagonals cross at P. Drag A, B, C or D around the circle.";
  }

  /** This is an illustration: explored once anything has been moved. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  return {
    VIEW, START_ANGLES, KEYS,
    start, reset, move, setOption, clampFor,
    geometry, describe, result,
    intersect, distanceToLine, tangentPartner, pointOnCircle,
    cross, sub, add, dist, point,
  };
})();
