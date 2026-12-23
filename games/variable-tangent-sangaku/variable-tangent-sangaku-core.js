"use strict";

/*
 * Variable Tangent Sangaku, from Alexander Bogomolny's applet
 * VariableTangentSangaku.
 *
 * Points A and B on a line carry two circles, centred at C above A and at
 * D above B, tangent to the line at A and B and tangent to each other.
 * A third circle Q, also tangent to the line, fits between them. However
 * the radii R1 and R2 change (keeping the circles tangent, so
 * AB^2 = 4*R1*R2), Q always touches one fixed circle through A and B,
 * of radius 5/8 * AB on the opposite side of the line.
 *
 * The key identities: with r the radius of Q and x, y the gaps between
 * the feet of A, Q and B along the line, x^2 = 4*R1*r, y^2 = 4*R2*r and
 * (x + y)^2 = 4*R1*R2. The radius used here is the applet's own:
 * r = 1 / (1/sqrt(R1) + 1/sqrt(R2))^2, which the tangency condition turns
 * into the page's r. The fixed circle's centre is offset 3/8 * AB from
 * the midpoint of AB, making a 3-4-5 triangle with legs 3/8*AB (centre
 * offset), 4/8*AB (half of AB) and hypotenuse 5/8*AB (its radius).
 *
 * This file is the geometry and nothing else: no document, no window, no
 * storage. It defines one global, VariableTangentSangakuCore, so the page
 * loads it with a plain <script> and the Node check loads it too. The
 * position is plain data and every function returns a new position.
 */
const VariableTangentSangakuCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 300;
  const EPS = 1e-12;

  const distance = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const clone = (p) => ({ x: p.x, y: p.y });

  /**
   * The starting position. With AB = 160 and R1 = 64 the tangency condition
   * AB^2 = 4*R1*R2 gives R2 = 100, so Q has radius 1/(1/8 + 1/10)^2 and
   * everything fits inside the 400 by 300 board.
   */
  function start(options) {
    const o = options || {};
    const Ap = o.Ap ? clone(o.Ap) : { x: 110, y: 210 };
    const Bp = o.Bp ? clone(o.Bp) : { x: 270, y: 210 };
    const Cp = o.Cp ? clone(o.Cp) : { x: Ap.x, y: Ap.y - 64 };
    const Dp = o.Dp ? clone(o.Dp) : { x: Bp.x, y: Bp.y - 100 };
    return {
      width: o.width === undefined ? WIDTH : o.width,
      height: o.height === undefined ? HEIGHT : o.height,
      Ap: Ap, Bp: Bp, Cp: Cp, Dp: Dp,
      showExtra: !!o.showExtra,
      explored: !!o.explored,
    };
  }

  /** A fresh diagram, keeping the "Show extra" choice. */
  function reset(state) {
    return start({ showExtra: state ? !!state.showExtra : false });
  }

  /**
   * The applet's SecondRadius: given a signed radius r on one side, the
   * radius on the other side that keeps the two circles tangent. Returns
   * 1 when |r| < 0.1 or AB < 0.1, exactly as the applet does.
   */
  function secondRadius(state, r) {
    if (Math.abs(r) < 0.1 || distance(state.Ap, state.Bp) < 0.1) return 1;
    const d = distance(state.Ap, state.Bp);
    return (d * d) / 4 / r;
  }

  /**
   * Adjust(target, base, otherCentre, otherBase): move target vertically
   * so its signed radius from the base line is SecondRadius(signed radius
   * of otherCentre). This is the applet's Adjust, verbatim in effect.
   */
  function adjustInPlace(s, target, base, otherCentre, otherBase) {
    const signed = otherBase.y - otherCentre.y;
    const r2 = secondRadius(s, signed);
    target.y = base.y - r2;
  }

  /**
   * Move one of the four points the way the applet's drag handler does:
   * dragging A slides C with it, keeps B on A's line and recomputes D's
   * height; dragging B mirrors this; dragging C or D only recomputes the
   * other centre. C and D never change x (they are fixed in x).
   * Returns a new position; unknown names return a copy unchanged.
   */
  function movePoint(state, name, point) {
    const s = {
      width: state.width, height: state.height,
      Ap: clone(state.Ap), Bp: clone(state.Bp),
      Cp: clone(state.Cp), Dp: clone(state.Dp),
      showExtra: !!state.showExtra, explored: true,
    };
    if (name === "Ap") {
      s.Ap = { x: point.x, y: point.y };
      s.Cp.x = s.Ap.x;
      s.Bp.y = s.Ap.y;
      adjustInPlace(s, s.Dp, s.Bp, s.Cp, s.Ap);
    } else if (name === "Bp") {
      s.Bp = { x: point.x, y: point.y };
      s.Dp.x = s.Bp.x;
      s.Ap.y = s.Bp.y;
      adjustInPlace(s, s.Cp, s.Ap, s.Dp, s.Bp);
    } else if (name === "Cp") {
      s.Cp = { x: s.Cp.x, y: point.y };
      adjustInPlace(s, s.Dp, s.Bp, s.Cp, s.Ap);
    } else if (name === "Dp") {
      s.Dp = { x: s.Dp.x, y: point.y };
      adjustInPlace(s, s.Cp, s.Ap, s.Dp, s.Bp);
    } else {
      return state;
    }
    return s;
  }

  /** Extend the ray from `from` through `to` to distance `len` from `from`. */
  function extendLine(from, to, len) {
    const d = distance(from, to);
    if (d < EPS) return clone(from);
    return {
      x: from.x + ((to.x - from.x) * len) / d,
      y: from.y + ((to.y - from.y) * len) / d,
    };
  }

  /**
   * The whole figure, ordered so A is the left-hand base point (A and B,
   * with C and D, swap when Ap is not left of Bp, as in the applet).
   * Returns plain data: base points, centres, radii, the gaps x and y
   * along the line between the feet of A, Q and B, the fixed circle and
   * the point P where Q touches it.
   */
  function geometry(state) {
    let A, B, C, D;
    if (state.Ap.x < state.Bp.x) {
      A = state.Ap; B = state.Bp; C = state.Cp; D = state.Dp;
    } else {
      A = state.Bp; B = state.Ap; C = state.Dp; D = state.Cp;
    }
    const M = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 };
    const R1 = distance(A, C);
    const R2 = distance(B, D);
    const s1 = Math.sqrt(R1);
    const s2 = Math.sqrt(R2);
    // The applet computes this in two steps: sum of reciprocals, then
    // (1/sum)/sum. Kept in that form so the floats match the applet's.
    let sum = 1 / s1 + 1 / s2;
    let r = 1 / sum / sum;
    const sign = C.y < A.y ? 1 : -1;
    const x = Math.sqrt(4 * r * R1);
    const qCenter = { x: A.x + x, y: A.y - sign * r };
    const ab = distance(A, B);
    const bigR = (ab * 5) / 8;
    const half = B.x - A.x;
    const bigCenter = {
      x: (A.x + B.x) / 2,
      y: A.y + sign * Math.sqrt(Math.max(0, bigR * bigR - (half * half) / 4)),
    };
    const P = extendLine(bigCenter, qCenter, bigR);
    return {
      A: clone(A), B: clone(B), C: clone(C), D: clone(D), M: M,
      R1: R1, R2: R2, r: r, x: x, y: ab - x,
      sign: sign, ab: ab,
      circleA: { center: clone(C), radius: R1 },
      circleB: { center: clone(D), radius: R2 },
      circleQ: { center: qCenter, radius: r },
      bigCircle: { center: bigCenter, radius: bigR },
      P: P,
    };
  }

  /** The division points of the "Show extra" overlay: the 3-4-5 triangle. */
  function extraDots(state) {
    const g = geometry(state);
    const divide = (p, q, n) => {
      const pts = [];
      for (let i = 1; i < n; i++) {
        pts.push({
          x: p.x + ((q.x - p.x) * i) / n,
          y: p.y + ((q.y - p.y) * i) / n,
        });
      }
      return pts;
    };
    return {
      triangle: [g.bigCircle.center, g.M, g.B],
      dots: [
        { p: clone(g.M), radius: 5 },
        { p: clone(g.B), radius: 5 },
        { p: clone(g.bigCircle.center), radius: 5 },
      ],
      divisions: [
        ...divide(g.M, g.B, 4),
        ...divide(g.M, g.bigCircle.center, 3),
        ...divide(g.bigCircle.center, g.B, 5),
      ],
    };
  }

  /** "done" once the player has moved a point: a demo with no win or loss. */
  function result(state) {
    return state && state.explored ? "done" : null;
  }

  /** The position saved for the player's record and the tutor. */
  function position(state) {
    const g = geometry(state);
    return {
      A: g.A, B: g.B, C: g.C, D: g.D, M: g.M,
      R1: g.R1, R2: g.R2, r: g.r, x: g.x, y: g.y,
      Q: g.circleQ, big: g.bigCircle, P: g.P,
      showExtra: !!state.showExtra,
    };
  }

  /** A spoken report for the status line, in board units. */
  function describe(state) {
    const g = geometry(state);
    const n = (v) => Math.round(v * 10) / 10;
    return (
      "Left circle radius " + n(g.R1) + ", right circle radius " + n(g.R2) +
      ", small circle radius " + n(g.r) + ". The fixed circle has radius " +
      n(g.bigCircle.radius) + " (5/8 of AB) and the small circle touches it."
    );
  }

  return {
    WIDTH: WIDTH, HEIGHT: HEIGHT,
    start: start, reset: reset,
    secondRadius: secondRadius, movePoint: movePoint,
    extendLine: extendLine, geometry: geometry, extraDots: extraDots,
    result: result, position: position, describe: describe,
    distance: distance, clamp: clamp,
  };
})();
