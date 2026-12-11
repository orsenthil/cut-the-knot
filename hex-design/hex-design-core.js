"use strict";

/*
 * Hex Design, from Alexander Bogomolny's applet HexDesign on the cut-the-knot
 * page "Freaky Links" (https://www.cut-the-knot.org/ctk/Quasi.shtml).
 *
 * The applet shows an n by n rhombus of dots on the triangular grid. Choose
 * two dots p and q; the applet briefly colours the two grid points p * q and
 * q * q, where p * q is q turned 60 degrees clockwise about p. In grid
 * coordinates (i, j) -- i steps along u = (1, 0), j steps along
 * v = (cos 60, sin 60) -- the clockwise turn f sends u to u - v and v to u,
 * so
 *
 *     p * q = p + f(q - p) = (q.i + q.j - p.j, p.i + p.j - q.i)
 *     q * p = q + f(p - q) = (p.i + p.j - q.j, q.i + q.j - p.i)
 *
 * These are exactly the two index pairs the applet computes in DrawProducts
 * from the integer Point.x = row and Point.y = column of the two chosen dots.
 * With "Wrap" on, an index outside 0..n-1 is reduced by the applet's own
 * Java remainder rules (see wrapIndex). With "Do not wrap" it is simply
 * skipped. There is no opponent and nothing to win: this is an illustration.
 *
 * This file is the logic and nothing else: no document, no window, no
 * storage. It defines one global, HexDesignCore. The position is plain data
 * so it can be saved for the player's record and handed to the tutor.
 */
const HexDesignCore = (() => {
  const MIN_N = 3;
  const MAX_N = 40;
  const DEFAULT_N = 10;             // the page uses <param name="num" value="10">
  const SIN60 = Math.sqrt(3) / 2;

  const clampN = (n) => Math.min(MAX_N, Math.max(MIN_N, Math.trunc(n)));
  const same = (p, q) => !!p && !!q && p[0] === q[0] && p[1] === q[1];

  /** A fresh board. Options may name n and wrap; the applet's wrap is on. */
  function start(options) {
    const o = options || {};
    const n = clampN(o.n === undefined ? DEFAULT_N : o.n);
    return { n, wrap: o.wrap !== false, first: null, second: null };
  }

  /** Changing the applet's number control rebuilds the dots and clears both picks. */
  function setN(state, n) {
    return start({ n, wrap: state.wrap });
  }

  /** The Wrap / Do not wrap checkboxes do not clear the picks. */
  function setWrap(state, wrap) {
    return { ...state, wrap: !!wrap };
  }

  /**
   * The applet's reduction of an out-of-range index. Java's % keeps the sign
   * of the dividend, so a negative multiple of n lands on n (outside the
   * board) while a positive multiple lands on 0. The reachable products of
   * two board points never equal -n, but the rule is kept literally.
   */
  function wrapIndex(value, n) {
    if (value >= n) return value % n;
    if (value < 0) return (value % n) + n;
    return value;
  }

  /** Turn q 60 degrees clockwise about p, in grid coordinates. */
  function product(p, q) {
    return [q[0] + q[1] - p[1], p[0] + p[1] - q[0]];
  }

  /** Both points the applet colours after two picks, before wrapping. */
  function rawProducts(state) {
    if (!state.first || !state.second) return [];
    return [product(state.first, state.second), product(state.second, state.first)];
  }

  /**
   * The two highlights as the applet draws them. `inside` says whether the
   * applet would colour a dot there (and otherwise draws nothing).
   */
  function derived(state) {
    return rawProducts(state).map((raw, which) => {
      const i = state.wrap ? wrapIndex(raw[0], state.n) : raw[0];
      const j = state.wrap ? wrapIndex(raw[1], state.n) : raw[1];
      return {
        which,
        raw,
        i,
        j,
        inside: i >= 0 && i < state.n && j >= 0 && j < state.n,
      };
    });
  }

  /** A click on a dot, transcribed from the applet's mouseClicked branches. */
  function click(state, i, j) {
    if (!Number.isInteger(i) || !Number.isInteger(j) ||
        i < 0 || j < 0 || i >= state.n || j >= state.n) return state;
    const hit = [i, j];
    if (same(hit, state.second)) return { ...state, second: null };
    if (same(hit, state.first)) return { ...state, first: state.second, second: null };
    // A third pick replaces the second dot, leaving the first where it is.
    const first = state.first === null ? hit : state.first;
    const second = state.first === null ? null : hit;
    return { ...state, first, second };
  }

  /** The illustration has been explored once two dots have been picked. */
  function result(state) {
    return state.first && state.second ? "done" : null;
  }

  /** The grid point (i, j) in board units, as the UI lays the rhombus out. */
  function pointAt(n, i, j) {
    const span = n - 1;
    const step = Math.min(328 / (1.5 * span + 1), 250 / (SIN60 * span + 1));
    return { x: 16 + (i + j / 2) * step, y: 268 - j * step * SIN60 };
  }

  /** Radius of a dot in the same board units. */
  function dotRadius(n) {
    return Math.max(2, Math.min(8, pointAt(n, 1, 0).x - pointAt(n, 0, 0).x) * 0.34);
  }

  /** Cartesian coordinates of a grid point, for independent geometric checks. */
  function cartesian(p) {
    return { x: p[0] + p[1] / 2, y: (p[1] * Math.sqrt(3)) / 2 };
  }

  return {
    MIN_N, MAX_N, DEFAULT_N, SIN60,
    start, setN, setWrap, wrapIndex, product, rawProducts, derived,
    click, result, pointAt, dotRadius, cartesian,
  };
})();
