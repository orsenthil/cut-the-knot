"use strict";

/*
 * Triangular numbers as a rectangle of dots, from Alexander Bogomolny's
 * applet Triangle ("Triangular numbers").
 *
 * N rows of N + 1 dots make an oblong. A staircase splits it into two equal
 * triangles of 1 + 2 + ... + N dots, so 1 + 2 + ... + N = N(N + 1) / 2. The
 * applet has two views of that picture:
 *   Greeks (and No animation): the two triangles, drawn one pixel apart;
 *   Gauss: one row at a time is picked out; it holds N - j dots of the upper
 *          triangle and j + 1 of the lower one, always N + 1 together, which
 *          is Gauss's way of pairing the numbers 1..N.
 *
 * This file is the logic only: no document, no window. It defines one global,
 * TriangleCore. The position is plain data {n, mode, step}; functions return
 * a new position and never change the one they are given.
 *
 * The applet repaints after every change and once a second while a view is
 * animated, and each repaint first advances `step` (its update() method):
 * Gauss goes (step + 1) mod N, the other views count down, so they are never
 * back at 0 and the Greeks triangles stay shifted. tick() is that repaint.
 */
const TriangleCore = (() => {
  const MIN_N = 1, MAX_N = 10;
  const MODES = ["none", "greeks", "gauss"];
  // The applet's canvas (its page asks for 500 x 350), margin 20, spacing a = 10, shift d = 1.
  const W = 500, H = 350, MARGIN = 20, GAP = 10, SHIFT = 1;

  /** The position the applet opens with: N = 10, "No animation", step 0. */
  function start(options) {
    const o = options || {};
    const n = Number.isInteger(o.n) && o.n >= MIN_N && o.n <= MAX_N ? o.n : MAX_N;
    const mode = MODES.includes(o.mode) ? o.mode : "none";
    return tick({ n, mode, step: 0 });
  }

  /** One repaint: the applet's update() moves `step`, then draws. */
  function tick(state) {
    const step = state.mode === "gauss" ? (state.step + 1) % state.n : state.step - 1;
    return { n: state.n, mode: state.mode, step };
  }

  /** The "<" and ">" buttons: one less or one more, stopping at 1 and 10. */
  function stepN(state, delta) {
    const n = delta < 0 ? (state.n > MIN_N ? state.n - 1 : state.n) : (state.n < MAX_N ? state.n + 1 : state.n);
    return tick({ n, mode: state.mode, step: 0 });
  }

  /**
   * Typing in the N box and pressing Enter. The applet reads an int
   * (non-numbers throw and change nothing); a value outside 1..10 puts the
   * old N back in the box. Returns the new position and the text to show.
   */
  function enterN(state, text) {
    const t = String(text).trim();
    if (!/^[+-]?\d+$/.test(t)) return { state, text: String(state.n), valid: false };
    const v = parseInt(t, 10);
    if (v < MIN_N || v > MAX_N) return { state, text: String(state.n), valid: false };
    return { state: tick({ n: v, mode: state.mode, step: 0 }), text: String(v), valid: true };
  }

  /** Picking a view: the applet resets (step 0) and repaints. */
  function setMode(state, mode) {
    if (!MODES.includes(mode)) return state;
    return tick({ n: state.n, mode, step: 0 });
  }

  /** Whether this view repaints once a second. */
  function animated(state) {
    return state.mode !== "none";
  }

  /** The applet's SetCircles: dot diameter 2R and the margins, for N. */
  function layout(n) {
    const nx = n + 1, ny = n;
    const s1 = GAP * (nx - 1), s3 = GAP * (ny - 1);
    const r = Math.trunc(Math.trunc(Math.min((W - s1 - 2 * MARGIN) / nx, (H - s3 - 2 * MARGIN) / ny) + 0.5) / 2);
    const marginX = Math.trunc((W - 2 * r * nx - s1) / 2);
    const marginY = Math.trunc((H - 2 * r * ny - s3) / 2);
    return { width: W, height: H, r, stride: 2 * r + GAP, marginX, marginY };
  }

  /**
   * Every dot as {col, row, part, x, y, lit}. part is "upper" for dots with
   * col + row < N (the applet's NX - col - 1 > row) and "lower" for the rest.
   * x, y are the top-left corner of the dot's square (diameter 2R).
   * Greeks view: the upper triangle is moved by -1 and the lower by +1 in
   * both directions whenever step is not 0. Gauss view: `lit` marks row === step.
   */
  function dots(state) {
    const n = state.n, L = layout(n), out = [];
    for (let col = 0; col < n + 1; col++) {
      for (let row = 0; row < n; row++) {
        const upper = n + 1 - col - 1 > row;
        let shift = 0;
        if (state.mode !== "gauss") shift = state.step === 0 ? 0 : (upper ? -SHIFT : SHIFT);
        out.push({
          col, row, part: upper ? "upper" : "lower",
          x: L.marginX + col * L.stride + shift,
          y: L.marginY + row * L.stride + shift,
          lit: state.mode === "gauss" && row === state.step,
        });
      }
    }
    return out;
  }

  /** Counts for the caption: dots in each triangle and in the lit row. */
  function describe(state) {
    const n = state.n;
    const tri = (n * (n + 1)) / 2;
    const d = { n, triangle: tri, oblong: n * (n + 1), mode: state.mode };
    if (state.mode === "gauss") {
      d.row = state.step + 1;
      d.upperInRow = n - state.step;
      d.lowerInRow = state.step + 1;
      d.rowTotal = n + 1;
    }
    return d;
  }

  return { MIN_N, MAX_N, MODES, start, tick, stepN, enterN, setMode, animated, layout, dots, describe };
})();
