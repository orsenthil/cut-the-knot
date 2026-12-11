"use strict";

/*
 * Iterations On Parabola, from Alexander Bogomolny's applet IterationsOnParabola.
 *
 * The picture is a cobweb: a number is fed into f(x) = 1 - x^2 again and again.
 * Each step goes from (x, x) on the diagonal up to the parabola at (x, f(x)),
 * then across to (f(x), f(x)) on the diagonal. Where the parabola crosses the
 * diagonal nothing moves: f(x) = x. The pair 0, 1 is a 2-cycle (0 -> 1 -> 0),
 * and almost every other start runs away to -infinity.
 *
 * The applet works on whole screen pixels: the square [-3, 3] x [-3, 3] is
 * mapped onto a square of `width` pixels with an 11 pixel margin, and every
 * iterate is rounded to a pixel. That rounding is part of what the applet
 * shows, so this file reproduces it, together with the stack of at most 100
 * drawn points and the alternation between the point on the parabola and the
 * point on the diagonal.
 *
 * No document, no window, no storage: one global, IterationsOnParabolaCore.
 * The position is plain data, so it can be saved and handed to the tutor.
 */
const IterationsOnParabolaCore = (() => {
  const MARGIN = 11; // m_Margin, set in the applet's constructor
  const PORT_R = { x: -3, y: -3, width: 6, height: 6 }; // PortR: the square it draws
  const MAX_POINTS = 100; // MaxStack
  const DEFAULT_WIDTH = 520; // the applet tag's width; the page passes no width parameter
  const TICK_MS = 200; // the applet sleeps 200 ms between iterations

  /** f(x) = 1 - x^2, the parabola. */
  function F(x) {
    return 1 - x * x;
  }

  /** The two fixed points of f: the roots of x = 1 - x^2, (-1 +/- sqrt 5) / 2. */
  function fixedPoints() {
    const root = Math.sqrt(5);
    return { positive: (-1 + root) / 2, negative: (-1 - root) / 2 };
  }

  /** PortD: the drawing area inside the margin, for a square of `width` pixels. */
  function portD(width) {
    return { x: MARGIN, y: MARGIN, width: width - 2 * MARGIN, height: width - 2 * MARGIN };
  }

  /*
   * The four coordinate changes, as the applet's RtoD/RtoDx/DtoRx/DtoRy do
   * them: ratios are Java floats (32 bit), the products and sums that mix a
   * float ratio with a double are doubles, and DtoRy keeps the applet's
   * integer division (it is defined but never called by the applet).
   */

  /** Device x -> real x (DtoRx). */
  function toRealX(px, width = DEFAULT_WIDTH) {
    const D = portD(width);
    const ratio = Math.fround(Math.fround(PORT_R.width) / Math.fround(D.width));
    const term = Math.fround(ratio * Math.fround(px - D.x));
    return Math.fround(Math.fround(PORT_R.x) + term);
  }

  /** Device y -> real y (DtoRy; unused by the applet, integer division and all). */
  function toRealY(py, width = DEFAULT_WIDTH) {
    const D = portD(width);
    const ratio = (PORT_R.height / D.height) | 0; // Java int division
    return PORT_R.y + ((ratio * (D.y + D.height - py)) | 0);
  }

  /** Real x -> device x (RtoD, first coordinate). */
  function toDeviceX(rx, width = DEFAULT_WIDTH) {
    const D = portD(width);
    const ratio = Math.fround(Math.fround(D.width) / Math.fround(PORT_R.width));
    return Math.round(D.x + ratio * (rx - PORT_R.x));
  }

  /** Real y -> device y (RtoD, second coordinate; SVG y grows downwards). */
  function toDeviceY(ry, width = DEFAULT_WIDTH) {
    const D = portD(width);
    const ratio = Math.fround(Math.fround(D.height) / Math.fround(PORT_R.height));
    return Math.round(D.y + D.height - ratio * (ry - PORT_R.y));
  }

  /**
   * A fresh position: the stack holds the starting point twice, exactly as
   * after the applet's mouseClicked, and the next pushed point is on the
   * parabola (bWhich = true). x0 and y0 are device pixels; y0 only ever affects
   * the first drawn segment, never the orbit.
   */
  function start(options = {}) {
    const width = options.width === undefined ? DEFAULT_WIDTH : Math.round(options.width);
    const x0 = options.x0 === undefined ? toDeviceX(0.5, width) : Math.round(options.x0);
    const y0 = options.y0 === undefined ? x0 : Math.round(options.y0);
    return { width, x0, y0, which: true, points: [[x0, y0], [x0, y0]] };
  }

  /** One tick of the applet's thread: Iterate(), on a copy of the position. */
  function step(state) {
    const points = state.points.slice();
    if (points.length >= MAX_POINTS) points.shift(); // drop the oldest drawn point
    const x = points.length ? points[points.length - 1][0] : state.x0;
    const rx = toRealX(x, state.width);
    const y = F(rx);
    const onCurve = [toDeviceX(rx, state.width), toDeviceY(y, state.width)];
    const onDiagonal = [toDeviceX(y, state.width), toDeviceY(y, state.width)];
    points.push(state.which ? onCurve : onDiagonal);
    return { width: state.width, x0: state.x0, y0: state.y0, which: !state.which, points };
  }

  /** What the drawn orbit is doing, read off its last point. */
  function fate(state) {
    const last = state.points[state.points.length - 1];
    if (!last) return "running";
    const D = portD(state.width);
    const y = last[1];
    if (!Number.isFinite(y) || y < D.y || y > D.y + D.height) return "escapes";
    const x = last[0];
    if (x === toDeviceX(0, state.width) || x === toDeviceX(1, state.width)) return "two-cycle";
    const value = toRealX(x, state.width);
    if (Math.abs(F(value) - value) < 1e-9) return "fixed";
    return "running";
  }

  return {
    MARGIN, PORT_R, MAX_POINTS, DEFAULT_WIDTH, TICK_MS,
    F, fixedPoints, portD,
    toRealX, toRealY, toDeviceX, toDeviceY,
    start, step, fate,
  };
})();
