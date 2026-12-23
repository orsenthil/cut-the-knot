"use strict";

/*
 * Müller-Lyer illusion, from Alexander Bogomolny's applet Muller
 * (MullerIllusionCanvas.Draw / Arrow).
 *
 * Two horizontal bars of exactly the same length are drawn one above the other.
 * Each end of a bar carries a pair of slanted strokes. On the top bar the
 * strokes point outward at both ends (arrowheads, like "<-->"); on the bottom
 * bar they point the other way (tails, like ">--<"). The bars are equal, yet
 * the bar with the tails looks longer.
 *
 * The one idea the code relies on: nothing about the two bars differs but the
 * sign of the strokes' horizontal slant. Every stroke is the same call,
 * Arrow(x, y, len, dx), and the eight calls differ only in the signs of len
 * and dx, so the bars are equal by construction.
 *
 * The applet has five scroll bars (its option ranges are the AWT Scrollbar
 * minimum and maximum minus the "visible" size, since a scroll bar's value
 * cannot reach its maximum):
 *   L  half the bar's length, in percent of the canvas width: 10..43
 *   W  half the bar's thickness, in pixels ......... 0..18
 *   H  height of the strokes, in pixels ............. 10..108
 *   A  horizontal slant of the strokes, in pixels ... -90..80
 *   B  thickness of each stroke, in pixels .......... 1..30
 *
 * The applet draws on a canvas whose size we take as 400 x 210 (an applet of
 * 400 x 300 less the 90 pixel panel of scroll bars). The core returns the
 * drawing as the same list of operations the applet gives AWT: fillRect and
 * drawLine, in the applet's order, in whole pixels.
 *
 * No document, no window. The position is plain data.
 */
const MullerCore = (() => {
  const WIDTH = 400;
  const HEIGHT = 210;

  /** Each option: the applet's scroll bar value, minimum and (reachable) maximum. */
  const RANGES = {
    L: { def: 20, min: 10, max: 43 },
    W: { def: 2, min: 0, max: 18 },
    H: { def: 50, min: 10, max: 108 },
    A: { def: 50, min: -90, max: 80 },
    B: { def: 5, min: 1, max: 30 },
  };
  const KEYS = ["L", "W", "H", "A", "B"];

  function clamp(key, v) {
    const r = RANGES[key];
    v = Math.round(Number(v));
    if (!Number.isFinite(v)) v = r.def;
    return Math.min(r.max, Math.max(r.min, v));
  }

  /** The position a new page starts from: the scroll bars' own values. */
  function start(options) {
    const s = { moved: false };
    for (const k of KEYS) s[k] = clamp(k, options && options[k] !== undefined ? options[k] : RANGES[k].def);
    return s;
  }

  /** The position after one option changes, or the same position if nothing does. */
  function setOption(state, key, value) {
    if (!RANGES[key]) return null;
    const v = clamp(key, value);
    if (v === state[key]) return state;
    return Object.assign({}, state, { [key]: v, moved: true });
  }

  /** Java int division (truncating toward zero). */
  const idiv = (a, b) => Math.trunc(a / b);

  /**
   * One slanted stroke group: B parallel lines, each shifted one pixel
   * right of the last (the applet's Arrow). `len` is signed: positive goes up
   * the screen from the bar's top edge, negative down from its bottom edge.
   */
  function arrow(ops, state, x, y, len, dx) {
    const sign = idiv(len, Math.abs(len));
    const y1 = y - state.W * sign;
    const y2 = y1 - len;
    for (let i = 0; i < state.B; i++) {
      ops.push({ op: "line", x1: x + i, y1, x2: x + dx + i, y2 });
    }
  }

  /** Everything the applet draws, in order, for a canvas of width x height. */
  function drawing(state, width, height) {
    width = width === undefined ? WIDTH : width;
    height = height === undefined ? HEIGHT : height;
    const ops = [];
    const cy = idiv(height, 2);
    const x0 = Math.floor(width * (100 - 2 * state.L) / 100 / 2 + 0.5);
    const upper = idiv(cy * 2, 3);
    const lower = idiv(cy * 4, 3);
    const barH = 2 * state.W + 1;
    const barW = width - 2 * x0;
    ops.push({ op: "rect", x: x0, y: upper - state.W, w: barW, h: barH });
    ops.push({ op: "rect", x: x0, y: lower - state.W, w: barW, h: barH });
    const right = width - x0 - state.B;
    const { H, A } = state;
    arrow(ops, state, x0, upper, H, A);
    arrow(ops, state, x0, upper, -H, A);
    arrow(ops, state, right, upper, H, -A);
    arrow(ops, state, right, upper, -H, -A);
    arrow(ops, state, x0, lower, H, -A);
    arrow(ops, state, x0, lower, -H, -A);
    arrow(ops, state, right, lower, H, A);
    arrow(ops, state, right, lower, -H, A);
    return ops;
  }

  /** The two bars: x, y, width and height of each, and their common length. */
  function bars(state, width, height) {
    const r = drawing(state, width, height).filter((o) => o.op === "rect");
    return { top: r[0], bottom: r[1], length: r[0].w };
  }

  /**
   * Which bar the strokes make look longer: "bottom" for the usual case (the
   * top bar has arrowheads, the bottom bar has tails), "top" when the slant is
   * negative, "none" when the slant is zero (the strokes are upright ticks).
   */
  function looksLonger(state) {
    if (state.A > 0) return "bottom";
    if (state.A < 0) return "top";
    return "none";
  }

  return { WIDTH, HEIGHT, RANGES, KEYS, start, setOption, drawing, bars, looksLonger };
})();
