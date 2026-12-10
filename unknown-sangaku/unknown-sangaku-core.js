"use strict";

/*
 * Unknown Sangaku: a rectangle holds two big semicircles, one standing on its
 * top edge and one on its bottom edge (both of radius a, the half-width), and
 * three small circles on the middle line: one touching each side, one at the
 * centre. A corner is dragged to resize the rectangle, which stays centred.
 *
 * The one idea: every radius follows from the two half-sides. A side circle of
 * radius r touches its side and both big arcs, so the right triangle from the
 * centre of the rectangle to the centre of a big arc and on to the small
 * circle has legs b and a - r and hypotenuse a + r:
 *
 *     b^2 + (a - r)^2 = (a + r)^2,   so   r = b^2 / (4a).
 *
 * The middle circle is centred on the rectangle's centre, at distance b from
 * each big arc's centre, so its radius is |a - b|. The three are equal only
 * near a square (a/b = (sqrt 2 + 1)/2) or in the degenerate case b = 2a, where
 * all three circles become the same circle.
 *
 * This file is geometry and nothing else: no document, no window. It defines
 * one global, UnknownSangakuCore. The position is plain data, { a, b } in
 * board units with y pointing up, and every function returns new data rather
 * than changing what it is given.
 */
const UnknownSangakuCore = (() => {
  // The applet stops drawing once the half-width drops below this.
  const MIN_HALF = 0.1;
  // Radii closer than this (a pixel in the original) count as equal.
  const CONGRUENT = 1;

  /** The position a fresh page starts from: the applet's thirds of the board. */
  function start(options) {
    const o = options || {};
    const width = o.width === undefined ? 420 : o.width;
    const height = o.height === undefined ? 320 : o.height;
    return { a: width / 3, b: height / 3 };
  }

  function clampHalf(value) {
    return Math.max(value, MIN_HALF);
  }

  /**
   * The position after dragging a corner to `point`, measured from the centre.
   * The rectangle stays centred, so a corner only says how far out it is: the
   * half-width is |x| and the half-height |y|.
   */
  function fromCorner(point) {
    return { a: clampHalf(Math.abs(point.x)), b: clampHalf(Math.abs(point.y)) };
  }

  /** The four corners, A top left, then round clockwise. */
  function corners(pos) {
    return {
      A: { x: -pos.a, y: pos.b },
      B: { x: pos.a, y: pos.b },
      C: { x: pos.a, y: -pos.b },
      D: { x: -pos.a, y: -pos.b },
    };
  }

  /**
   * Everything the page draws for a position, or null when the rectangle is
   * too thin to draw (the applet's own cut-off). Circles are { center, radius };
   * the semicircles are the halves that lie inside the rectangle.
   */
  function figure(pos) {
    const a = pos.a;
    const b = pos.b;
    if (a < MIN_HALF) return null;
    const rLeft = (b * b) / (4 * a);
    const rMid = Math.abs(a - b);
    const rRight = rLeft;
    return {
      a: a,
      b: b,
      corners: corners(pos),
      rLeft: rLeft,
      rMid: rMid,
      rRight: rRight,
      congruent: Math.abs(rMid - rLeft) < CONGRUENT,
      // The sides as a ratio of the longer to the shorter, always at least 1.
      ratio: Math.max(a, b) / Math.min(a, b),
      big: { center: { x: 0, y: 0 }, radius: Math.min(a, b) },
      semicircles: {
        top: { center: { x: 0, y: b }, radius: a },
        bottom: { center: { x: 0, y: -b }, radius: a },
      },
      circles: {
        left: { center: { x: -a + rLeft, y: 0 }, radius: rLeft },
        middle: { center: { x: 0, y: 0 }, radius: rMid },
        right: { center: { x: a - rRight, y: 0 }, radius: rRight },
      },
      // The same named points the original code uses, in this order.
      points: {
        M: { x: 0, y: -b },
        N: { x: 0, y: b },
        X: { x: -a, y: rMid },
        Y: { x: a, y: rMid },
        Z: { x: a, y: -rMid },
        W: { x: -a, y: -rMid },
      },
    };
  }

  /** A position with the three circles exactly equal (the near-square one). */
  function equalCircles(pos) {
    return { a: pos.a, b: 2 * (Math.SQRT2 - 1) * pos.a };
  }

  /** The sides' ratio, longer to shorter. */
  function ratio(pos) {
    return Math.max(pos.a, pos.b) / Math.min(pos.a, pos.b);
  }

  /** The ratio of the sides when the three circles are equal and distinct. */
  const equalRatio = (Math.SQRT2 + 1) / 2;

  return {
    MIN_HALF: MIN_HALF,
    CONGRUENT: CONGRUENT,
    equalRatio: equalRatio,
    start: start,
    fromCorner: fromCorner,
    corners: corners,
    figure: figure,
    equalCircles: equalCircles,
    ratio: ratio,
  };
})();
