"use strict";

/*
 * Lagrange, from Alexander Bogomolny's applet Lagrange.
 *
 * N dots are joined by the one polynomial of degree at most N-1 that passes
 * through them. The applet prepares Newton's divided differences once and
 * evaluates them for every pixel column; that is the same polynomial as
 * Lagrange's formula y1 P1 + ... + yN PN, only cheaper. "Show polynomial #k"
 * (k > 0) instead puts dot k at height 1 and every other dot at 0, so the
 * curve drawn is the k-th Lagrange basis polynomial; #0 restores the dots'
 * starting parabola y = 1/3 - t^2.
 *
 * This file is the logic and nothing else: no document, no window. It defines
 * one global, LagrangeCore, so the page loads it with a plain <script> and
 * porting/check-lagrange.mjs loads it in Node. A position is plain data
 * ({ n, l, drawL, points }), so it can be saved and handed to the tutor.
 */
const LagrangeCore = (() => {
  /* The applet's own constants (LagrangeCanvas fields and init()). */
  const N_MIN = 1;
  const N_MAX = 25;
  const N_START = 11;
  const XMARGIN = 20;
  const LSTEP = 4;
  const Y_GUARD = 30000;
  /* The canvas of the 600x380 applet after its 10px imprint strip: 600x370. */
  const WIDTH = 600;
  const HEIGHT = 370;

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /** The applet's t for dot i: -1 ... 1, or 0 when there is a single dot. */
  function normalised(i, n) {
    return n === 1 ? 0 : (2 * i) / (n - 1) - 1;
  }

  /** The starting "function" the page calls a parabola: 1/3 - t^2. */
  function parabolaValue(t) {
    return 1 / 3 - t * t;
  }

  /** Scale.Do from the CTK library: a * value + b. */
  function scale(v, factor, offset) {
    return v * factor + offset;
  }

  /** Reset(): N dots on the starting parabola, rounded to whole pixels. */
  function defaultPoints(n, width = WIDTH, height = HEIGHT) {
    const xf = (width - 2 * XMARGIN) / 2, xo = width / 2;
    const yf = height / 2 - 40, yo = height / 2;
    const points = [];
    for (let i = 0; i < n; i++) {
      const t = normalised(i, n);
      points.push({
        x: Math.round(scale(t, xf, xo)),
        y: Math.round(scale(parabolaValue(t), yf, yo)),
      });
    }
    return points;
  }

  /** Reset(int L): dot L at 1, every other dot at 0 -- a basis polynomial. */
  function basisPoints(n, l, width = WIDTH, height = HEIGHT) {
    const xf = (width - 2 * XMARGIN) / 2, xo = width / 2;
    const yf = height / 4, yo = height / 2;
    const points = [];
    for (let i = 0; i < n; i++) {
      const t = normalised(i, n);
      points.push({
        x: Math.round(scale(t, xf, xo)),
        y: Math.round(scale(i + 1 === l ? 1 : 0, yf, yo)),
      });
    }
    return points;
  }

  /** The dots Reset() would make for this dot count and polynomial number. */
  function pointsFor(n, l, width = WIDTH, height = HEIGHT) {
    return l === 0 ? defaultPoints(n, width, height) : basisPoints(n, l, width, height);
  }

  /** A fresh picture: 11 dots on the parabola, polynomial #0. */
  function start(options = {}) {
    const n = clamp(Math.round(options.n === undefined ? N_START : options.n), N_MIN, N_MAX);
    const l = clamp(Math.round(options.l === undefined ? 0 : options.l), 0, n);
    return { n, l, drawL: l, points: pointsFor(n, l) };
  }

  /**
   * A new dot count. The number of the polynomial shown is clamped to the new
   * count, but -- exactly as in the applet's mousePressed -- the field used for
   * drawing (drawL) is left alone, so it can still name a dot that is gone.
   */
  function setN(state, n) {
    const count = clamp(Math.round(n), N_MIN, N_MAX);
    const l = clamp(state.l, 0, count);
    const points = state.drawL === 0 ? defaultPoints(count) : basisPoints(count, state.drawL);
    return { n: count, l, drawL: state.drawL, points };
  }

  /** A new polynomial number: 0 is the dots' parabola, k > 0 the k-th basis. */
  function setL(state, l) {
    const shown = clamp(Math.round(l), 0, state.n);
    return { n: state.n, l: shown, drawL: shown, points: pointsFor(state.n, shown) };
  }

  /** Put the dots back where the current count and polynomial number start. */
  function reset(state) {
    const points = state.drawL === 0 ? defaultPoints(state.n) : basisPoints(state.n, state.drawL);
    return { n: state.n, l: state.l, drawL: state.drawL, points };
  }

  /** Drag dot i to p (whole pixels, as the applet's java.awt.Point). */
  function movePoint(state, i, p) {
    const points = state.points.map((q, j) =>
      j === i ? { x: Math.round(p.x), y: Math.round(p.y) } : q);
    return { n: state.n, l: state.l, drawL: state.drawL, points };
  }

  /** Newton's divided differences of the dots (LagrangeInterpolation). */
  function dividedDifferences(points) {
    const n = points.length - 1;
    const diff = new Array(n + 1);
    for (let i = 0; i <= n; i++) diff[i] = points[i].y;
    for (let i = 1; i <= n; i++) {
      for (let j = n; j >= i; j--) {
        diff[j] = (diff[j] - diff[j - 1]) / (points[j].x - points[j - i].x);
      }
    }
    return diff;
  }

  /** Value at x, by Horner's rule on those differences (Value(double)). */
  function valueAt(points, diff, x) {
    let result = diff[diff.length - 1];
    for (let k = diff.length - 2; k >= 0; k--) {
      result = diff[k] + (x - points[k].x) * result;
    }
    return result;
  }

  /**
   * The line segments LagrangeInterpolation.Draw would draw: from x = 0 right
   * across the canvas in steps of LSTEP, each segment skipped when either end
   * is off the 30000 guard. Whole-pixel y, as the applet rounds.
   */
  function curveSegments(points, step = LSTEP, width = WIDTH) {
    const diff = dividedDifferences(points);
    const segments = [];
    let x = 0;
    let y = Math.round(valueAt(points, diff, x));
    while (x < width) {
      const nx = x + step;
      const ny = Math.round(valueAt(points, diff, nx));
      /* The applet skips a segment when either end is over the guard. A NaN
       * end is not over it (NaN >= guard is false), so it is kept, as there. */
      if (!(Math.abs(y) >= Y_GUARD || Math.abs(ny) >= Y_GUARD)) {
        segments.push({ x1: x, y1: y, x2: nx, y2: ny });
      }
      x = nx;
      y = ny;
    }
    return segments;
  }

  return {
    N_MIN, N_MAX, N_START, XMARGIN, LSTEP, Y_GUARD, WIDTH, HEIGHT,
    clamp, normalised, parabolaValue, scale,
    defaultPoints, basisPoints, pointsFor,
    start, setN, setL, reset, movePoint,
    dividedDifferences, valueAt, curveSegments,
  };
})();
