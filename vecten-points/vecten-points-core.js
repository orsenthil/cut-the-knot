"use strict";

/*
 * Vecten Points — squares built on a triangle's three sides.
 *
 * On each side of triangle ABC a square is built, all three on the same
 * rotational side of their side (in the starting position that side is
 * outward, away from the triangle).  Joining each corner to the centre of
 * the square on the opposite side gives three lines that meet in one
 * point: the first Vecten point.  Dragging a corner across the opposite
 * side flips the orientation, the squares fall on the inward side, and the
 * meeting point becomes the second Vecten point.
 *
 * The picture also draws a square on the segment joining the two free
 * corners nearest each vertex of ABC (the segments A_bC_b near B, A_cB_c
 * near C and B_aC_a near A, where A_b and A_c are the free corners of the
 * square on BC, and so on).  The centre of each of those corner squares
 * lies on the same line as the corresponding vertex and opposite square
 * centre, so the three green lines in the drawing are the Vecten lines
 * drawn a second way.  Every square is drawn with its two diagonals, whose
 * crossing is its centre.
 *
 * This file is the geometry and nothing else: no document, no window.  It
 * defines one global, VectenPointsCore.  Points are plain {x, y} objects
 * in the board's viewBox units (the screen convention, y pointing down),
 * and every function returns fresh objects.
 *
 * The one algebraic fact used throughout: rotating the vector (dx, dy) by
 * a quarter turn in these coordinates gives (-dy, dx).  The free corners
 * of the square on PQ are P + rot(Q-P) and Q + rot(Q-P), and its centre is
 * the midpoint of PQ plus half of that same rotated vector.
 */

const VectenPointsCore = (() => {
  const VIEW = { x: 0, y: 0, width: 520, height: 460 };
  const PAD = 24;

  const point = (x, y) => ({ x, y });
  const add = (p, q) => point(p.x + q.x, p.y + q.y);
  const sub = (p, q) => point(p.x - q.x, p.y - q.y);
  const mul = (p, k) => point(p.x * k, p.y * k);
  const dot = (p, q) => p.x * q.x + p.y * q.y;
  const cross = (p, q) => p.x * q.y - p.y * q.x;
  const rot90 = (v) => point(-v.y, v.x);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const midpoint = (p, q) => point((p.x + q.x) / 2, (p.y + q.y) / 2);

  /** Intersection of line(a,b) with line(c,d), or null when parallel. */
  function lineIntersection(a, b, c, d) {
    const r = sub(b, a), s = sub(d, c);
    const den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-12) return null;
    return add(a, mul(r, cross(sub(c, a), s) / den));
  }

  /** Perpendicular distance from p to the line through a and b. */
  function distanceToLine(p, a, b) {
    const v = sub(b, a);
    const n = Math.hypot(v.x, v.y);
    return n ? Math.abs(cross(sub(p, a), v)) / n : dist(p, a);
  }

  /** Keep a dragged corner inside the board, clear of its label. */
  function clamp(p) {
    return point(
      Math.max(VIEW.x + PAD, Math.min(VIEW.x + VIEW.width - PAD, p.x)),
      Math.max(VIEW.y + PAD, Math.min(VIEW.y + VIEW.height - PAD, p.y)),
    );
  }

  /* The starting triangle: an equilateral triangle of side 140 centred in
   * the board, A below-left, B below-right and C above.  Its orientation
   * sign (the cross product of B-A with C-A) is negative in these
   * coordinates; that sign is what "outward" is measured against. */
  const START = {
    A: point(190, 280),
    B: point(330, 280),
    C: point(260, 280 - 140 * Math.sqrt(3) / 2),
  };
  const START_SIGN = Math.sign(cross(sub(START.B, START.A), sub(START.C, START.A)));

  function start(options) {
    void options;
    return {
      A: point(START.A.x, START.A.y),
      B: point(START.B.x, START.B.y),
      C: point(START.C.x, START.C.y),
      explored: false,
    };
  }

  function reset(state) {
    const s = start({});
    s.explored = state.explored;
    return s;
  }

  function move(state, name, p) {
    if (name !== "A" && name !== "B" && name !== "C") return state;
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return state;
    return Object.assign({}, state, { [name]: clamp(point(p.x, p.y)), explored: true });
  }

  /** Move the whole triangle by (dx, dy); each corner is clamped in turn. */
  function shift(state, d) {
    if (!d || !Number.isFinite(d.x) || !Number.isFinite(d.y)) return state;
    return Object.assign({}, state, {
      A: clamp(add(state.A, d)),
      B: clamp(add(state.B, d)),
      C: clamp(add(state.C, d)),
      explored: true,
    });
  }

  /**
   * The square built on segment PQ with the board's quarter-turn offset:
   * free corners nearP = P + rot(Q-P) and nearQ = Q + rot(Q-P), centre at
   * the crossing of the diagonals.
   */
  function squareOn(p, q) {
    const o = rot90(sub(q, p));
    return {
      nearP: add(p, o),
      nearQ: add(q, o),
      center: add(midpoint(p, q), mul(o, 1 / 2)),
    };
  }

  /**
   * Every point of the picture for the triangle a, b, c, or null when the
   * three points do not make a genuine triangle (two corners together, or
   * all three on one line, so some pair of Vecten lines is parallel).
   *
   * Naming follows the usual convention: the square on BC (side a) has
   * free corners A_b (near B) and A_c (near C) and centre T_a; the square
   * on CA (side b) has B_c (near C) and B_a (near A), centre T_b; the
   * square on AB (side c) has C_a (near A) and C_b (near B), centre T_c.
   * The corner squares sit on A_bC_b (near B), A_cB_c (near C) and
   * B_aC_a (near A), with centres N_b, N_c and N_a.
   */
  function compute(a, b, c) {
    if (dist(a, b) < 1e-9 || dist(b, c) < 1e-9 || dist(c, a) < 1e-9) return null;
    const twiceArea = cross(sub(b, a), sub(c, a));
    if (Math.abs(twiceArea) < 1e-9) return null;

    const onBC = squareOn(b, c);
    const onCA = squareOn(c, a);
    const onAB = squareOn(a, b);

    const Ab = onBC.nearP, Ac = onBC.nearQ, Ta = onBC.center;
    const Bc = onCA.nearP, Ba = onCA.nearQ, Tb = onCA.center;
    const Ca = onAB.nearP, Cb = onAB.nearQ, Tc = onAB.center;

    const nearB = squareOn(Cb, Ab);
    const nearC = squareOn(Ac, Bc);
    const nearA = squareOn(Ba, Ca);

    // Null only for the inward right-angled isosceles triangle, where a
    // centre lands on a corner and the other two centres coincide, so
    // the three lines collapse instead of meeting in one point.
    const vecten = lineIntersection(a, Ta, b, Tb);

    return {
      A: a, B: b, C: c,
      Ab: Ab, Ac: Ac, Ba: Ba, Bc: Bc, Ca: Ca, Cb: Cb,
      Ta: Ta, Tb: Tb, Tc: Tc,
      Na: nearA.center, Nb: nearB.center, Nc: nearC.center,
      cornerFree: {
        nearA: { nearP: nearA.nearP, nearQ: nearA.nearQ },
        nearB: { nearP: nearB.nearP, nearQ: nearB.nearQ },
        nearC: { nearP: nearC.nearP, nearQ: nearC.nearQ },
      },
      vecten: vecten,
      outward: Math.sign(twiceArea) === START_SIGN,
      twiceArea: twiceArea,
    };
  }

  function geometry(state) {
    return compute(state.A, state.B, state.C);
  }

  /* This is a picture, not a game: there is no win and no loss. */
  function result(state) {
    void state;
    return null;
  }

  /** What the status line says. */
  function describe(state) {
    const g = geometry(state);
    if (!g) return "Move a corner so the three points make a triangle.";
    if (!g.vecten) {
      return "This exact right-angled isosceles triangle is special: with the squares pointing in, the lines do not meet in a single point.";
    }
    if (g.outward) {
      return "The squares point outward, and the three green lines meet at the first Vecten point.";
    }
    return "The squares point inward now, and the green lines meet at the second Vecten point.";
  }

  return {
    VIEW: VIEW, PAD: PAD, START: START,
    point: point, add: add, sub: sub, mul: mul, dot: dot, cross: cross,
    rot90: rot90, dist: dist, midpoint: midpoint,
    lineIntersection: lineIntersection, distanceToLine: distanceToLine,
    clamp: clamp,
    start: start, reset: reset, move: move, shift: shift,
    squareOn: squareOn, compute: compute, geometry: geometry,
    result: result, describe: describe,
  };
})();
