"use strict";

/*
 * Odd Sum - the picture behind 1 + 3 + ... + (2N-1) = N^2.
 *
 * Bogomolny's OddSum applet draws an N by N square of dots (N = 8, a gap of 10
 * and a margin of 20 in the original). With the mouse up, every other L-shaped
 * layer of dots is drawn in a special colour: layer k, the dots with
 * max(i, j) = k, has exactly 2k + 1 dots, and the layers k = 0, 2, 4, ... take
 * the special colour.
 *
 * Pressing and dragging picks a cell; its corner is k = min(i, j). The k by k
 * block on the far side of the corner turns red, the corner dot turns yellow,
 * and the L joining them - row k and column k from the edge up to the corner -
 * turns blue. That L with the yellow dot is exactly layer k, with 2k + 1 dots,
 * always odd: the picture splits the (k+1) by (k+1) square into k^2 red dots
 * and one odd L.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, OddSumCore. Positions are plain data (numbers and a
 * boolean), so they can be saved for the player's record and the tutor.
 */

const OddSumCore = (() => {
  const VIEW = Object.freeze({ width: 500, height: 350, margin: 20, gap: 10 });
  const MIN_N = 1;
  const MAX_N = 12;
  const DEFAULT_N = 8;

  /** Truncation toward zero, the way Java's integer division and (int) cast work. */
  function truncDiv(a, b) { return Math.trunc(a / b); }

  /** The position a new picture starts from, matching the applet's m_N = 8. */
  function start(options) {
    let n = DEFAULT_N;
    if (options && Number.isFinite(options.n)) n = clampN(options.n);
    return { n: n, corner: -1, dragging: false };
  }

  function clampN(value) {
    if (!Number.isFinite(value)) return DEFAULT_N;
    return Math.min(MAX_N, Math.max(MIN_N, Math.round(value)));
  }

  /** A new side length; invalid input is ignored, out-of-range input is clamped. */
  function setN(state, value) {
    if (!Number.isFinite(value)) return state;
    const n = clampN(value);
    if (n === state.n) return state;
    const next = start({ n: n });
    return state.dragging
      ? { ...next, corner: Math.min(next.n - 1, Math.max(0, state.corner)), dragging: true }
      : next;
  }

  /** The applet's SetCircles(): dot radius and the two starting offsets. */
  function layout(state, dims) {
    const d = dims || {};
    const width = Number.isFinite(d.width) ? d.width : VIEW.width;
    const height = Number.isFinite(d.height) ? d.height : VIEW.height;
    const a = Number.isFinite(d.a) ? d.a : VIEW.gap;
    const margin = Number.isFinite(d.margin) ? d.margin : VIEW.margin;
    const n = state.n;
    const span = a * (n - 1);
    // (int)(Math.min(...) + .5) / 2: Java truncates twice, toward zero.
    const r = truncDiv(Math.trunc(Math.min(
      (width - span - 2 * margin) / n,
      (height - 2 * margin - span) / n,
    ) + 0.5), 2);
    const total = 2 * r * n;
    return {
      width: width, height: height, a: a, margin: margin, n: n,
      span: span, r: r, pitch: 2 * r + a, total: total,
      marginX: truncDiv(width - total - span, 2),
      marginY: truncDiv(height - total - span, 2),
    };
  }

  /** The centre of dot (i, j) in viewBox units. */
  function centre(L, i, j) {
    return { x: L.marginX + i * L.pitch + L.r, y: L.marginY + j * L.pitch + L.r };
  }

  /** The applet's LocateCursor(): integer division, min of the two cell indices. */
  function locate(state, x, y, dims) {
    const L = layout(state, dims);
    const i = truncDiv(x - L.marginX, L.pitch);
    const j = truncDiv(y - L.marginY, L.pitch);
    return { i: i, j: j, corner: Math.min(i, j) };
  }

  function clampCorner(state, value) {
    if (!Number.isFinite(value)) return -1;
    const k = Math.trunc(value);
    if (k < 0) return -1;
    return Math.min(state.n - 1, k);
  }

  function setCorner(state, value) {
    const k = clampCorner(state, value);
    if (k === state.corner) return state;
    return { ...state, corner: k };
  }

  /** Mouse pressed: remember the cell's corner and start the highlight. */
  function press(state, x, y, dims) {
    const k = locate(state, x, y, dims).corner;
    return { ...state, dragging: true, corner: k };
  }

  /** Mouse dragged: only a held-down mouse changes the corner. */
  function drag(state, x, y, dims) {
    if (!state.dragging) return state;
    return { ...state, corner: locate(state, x, y, dims).corner };
  }

  /** Mouse released: the applet clears the highlight. */
  function release(state) {
    return { ...state, dragging: false, corner: -1 };
  }

  /**
   * The applet's DrawCircles() colour choice for one dot. The names stand for
   * its colours: "inner" red, "corner" yellow, "shell" blue, "bright" the
   * brighter special colour, "even" the special colour, "base" the foreground.
   */
  function cellColor(state, i, j) {
    const k = state.corner;
    if (state.dragging) {
      if (i < k && j < k) return "inner";
      if (i === k && j === k) return "corner";
      if ((i === k && j < k) || (i < k && j === k)) return "shell";
      return "bright";
    }
    if ((j <= i && i % 2 === 0) || (i <= j && j % 2 === 0)) return "even";
    return "base";
  }

  /** All n*n rows of colour names, in drawing order. */
  function grid(state) {
    const rows = [];
    for (let i = 0; i < state.n; i++) {
      const row = [];
      for (let j = 0; j < state.n; j++) row.push(cellColor(state, i, j));
      rows.push(row);
    }
    return rows;
  }

  /** The k-th layer of an N by N square: max(i, j) = k, so 2k + 1 dots. */
  function shellSizes(n) {
    const sizes = [];
    for (let k = 0; k < n; k++) sizes.push(2 * k + 1);
    return sizes;
  }

  /** The page's claim: the first n odd numbers add to n squared. */
  function oddSum(n) {
    let total = 0;
    for (let k = 0; k < n; k++) total += 2 * k + 1;
    return total;
  }

  /** Dot counts in the pressed picture. The yellow plus blue L is the odd layer. */
  function highlightCounts(state) {
    const n = state.n, k = state.corner;
    if (!state.dragging || k < 0 || k >= n) return null;
    const inner = k * k;
    const corner = 1;
    const shell = 2 * k;
    return {
      inner: inner, corner: corner, shell: shell,
      layer: corner + shell,
      bright: n * n - (k + 1) * (k + 1),
    };
  }

  /** Number of dots drawn in the special colour when the mouse is up. */
  function evenShellCount(n) {
    let count = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if ((j <= i && i % 2 === 0) || (i <= j && j % 2 === 0)) count++;
    }
    return count;
  }

  /** Words for the status line; the demo has no win or loss to announce. */
  function describe(state) {
    const n = state.n;
    if (state.dragging && state.corner >= 0 && state.corner < n) {
      const h = highlightCounts(state);
      return `Corner ${state.corner + 1}: the red block holds ${h.inner} dots; ` +
        `the gold dot and blue L hold ${h.layer} dots - an odd number. ` +
        `${h.inner} + ${h.layer} + ${h.bright} = ${n * n}.`;
    }
    if (state.dragging) return `Drag on the dots to pick a corner of the ${n} by ${n} square.`;
    return `${n} by ${n}: ${n * n} dots. The L-shaped layers hold ` +
      `${shellSizes(n).join(", ")} dots - every one odd, and together they make ${n * n}.`;
  }

  return {
    VIEW: VIEW, MIN_N: MIN_N, MAX_N: MAX_N, DEFAULT_N: DEFAULT_N,
    start: start, setN: setN, clampN: clampN, clampCorner: clampCorner,
    layout: layout, centre: centre, locate: locate, setCorner: setCorner,
    press: press, drag: drag, release: release,
    cellColor: cellColor, grid: grid, shellSizes: shellSizes, oddSum: oddSum,
    highlightCounts: highlightCounts, evenShellCount: evenShellCount,
    describe: describe, truncDiv: truncDiv,
  };
})();
