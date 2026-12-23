"use strict";

/*
 * Average In Square, from Alexander Bogomolny's applet AverageInSquare.
 *
 * A grid of whole numbers. Every square also shows, small in its corner,
 * the average of the numbers in a little neighbourhood of itself: either
 * the 8 surrounding squares or just the 4 up/down/left/right ones, with
 * or without the square's own number included. Squares outside the grid
 * are simply not counted, so a corner square averages fewer numbers than
 * one in the middle.
 *
 * Pressing a square changes its number by one: the right half of a
 * square makes it one bigger, the left half one smaller. There is no
 * floor or ceiling: numbers can go below zero and above the starting
 * maximum. Reset fills the grid with fresh random numbers from 0 up to
 * one less than the chosen maximum.
 *
 * The idea the code relies on: an average here is a sum over the counted
 * squares divided by how many were counted, written as a reduced
 * fraction. The centre square is counted only when "Self included" is
 * on, and a corner or edge square counts only the squares that exist.
 *
 * This file is the game's logic and nothing else: no document, no window,
 * no storage. It defines one global, AverageInSquareCore, so the page loads it
 * with a plain <script> and porting/check-average-in-square.mjs loads it in Node.
 * The position is plain data (numbers, strings, arrays, plain objects), so
 * it can be saved and handed to the tutor as it is. Functions take a
 * position and return a new one; they do not change what they are given.
 */
const AverageInSquareCore = (() => {
  const ROWS_DEFAULT = 3;
  const COLS_DEFAULT = 5;
  const MAX_DEFAULT = 20;
  const MIN_VALUE = 0;
  const ROWS_MIN = 2;
  const ROWS_MAX = 12;
  const COLS_MIN = 2;
  const COLS_MAX = 12;
  const VALUE_MAX_MIN = 10;
  const VALUE_MAX_MAX = 100;

  /** An integer clamped into [lo, hi], or `fallback` when not an integer. */
  function clampInt(value, lo, hi, fallback) {
    if (!Number.isInteger(value)) return fallback;
    return Math.max(lo, Math.min(hi, value));
  }

  /** The applet's option ranges, with its starting values as defaults. */
  function saneOptions(options) {
    const o = options || {};
    return {
      rows: clampInt(o.rows, ROWS_MIN, ROWS_MAX, ROWS_DEFAULT),
      cols: clampInt(o.cols, COLS_MIN, COLS_MAX, COLS_DEFAULT),
      max: clampInt(o.max, VALUE_MAX_MIN, VALUE_MAX_MAX, MAX_DEFAULT),
      eight: o.eight === undefined ? true : Boolean(o.eight),
      included: o.included === undefined ? true : Boolean(o.included),
    };
  }

  function copyValues(values) {
    return values.map((row) => row.slice());
  }

  /**
   * A fresh grid of random numbers, as Refresh fills it: each square is
   * the whole part of random * (max - min) + min, with min 0, so the
   * numbers run from 0 up to one less than max. `rng` is injectable so
   * the logic test can pin down the exact squares produced.
   */
  function randomGrid(rows, cols, max, rng) {
    const next = rng || Math.random;
    const grid = [];
    for (let y = 0; y < rows; y++) {
      const row = [];
      for (let x = 0; x < cols; x++) {
        row.push(Math.trunc(next() * (max - MIN_VALUE) + MIN_VALUE));
      }
      grid.push(row);
    }
    return grid;
  }

  /** The position a new game starts from. */
  function start(options) {
    const o = saneOptions(options);
    const rng = options && typeof options.rng === "function" ? options.rng : Math.random;
    return {
      rows: o.rows,
      cols: o.cols,
      max: o.max,
      eight: o.eight,
      included: o.included,
      values: randomGrid(o.rows, o.cols, o.max, rng),
    };
  }

  /**
   * A position with the given squares, for tests and for rebuilding one
   * by hand. Returns null unless the squares are exactly rows by cols
   * whole numbers.
   */
  function makeState(rows, cols, values, options) {
    const o = saneOptions(Object.assign({}, options, { rows: rows, cols: cols }));
    if (!Array.isArray(values) || values.length !== o.rows) return null;
    for (const row of values) {
      if (!Array.isArray(row) || row.length !== o.cols) return null;
      for (const v of row) if (!Number.isInteger(v)) return null;
    }
    return {
      rows: o.rows,
      cols: o.cols,
      max: o.max,
      eight: o.eight,
      included: o.included,
      values: copyValues(values),
    };
  }

  function inBounds(state, y, x) {
    return Number.isInteger(y) && Number.isInteger(x) &&
      y >= 0 && y < state.rows && x >= 0 && x < state.cols;
  }

  /**
   * The squares counted in the average of (y, x), in the order the
   * applet visits them. With 8 neighbours it is the whole 3-by-3 block
   * that lies inside the grid; with 4 it is the centre (when included)
   * and the up, down, left and right squares that exist. The centre is
   * left out when "Self included" is off.
   */
  function cellsInAverage(state, y, x) {
    const cells = [];
    if (!inBounds(state, y, x)) return cells;
    if (state.eight) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!inBounds(state, y + dy, x + dx)) continue;
          if (!state.included && dy === 0 && dx === 0) continue;
          cells.push([y + dy, x + dx]);
        }
      }
    } else {
      if (state.included) cells.push([y, x]);
      for (let d = -1; d <= 1; d += 2) {
        if (inBounds(state, y + d, x)) cells.push([y + d, x]);
        if (inBounds(state, y, x + d)) cells.push([y, x + d]);
      }
    }
    return cells;
  }

  /** The sum of the counted squares, and how many of them there are. */
  function averageSumCount(state, y, x) {
    let sum = 0;
    const cells = cellsInAverage(state, y, x);
    for (const [cy, cx] of cells) sum += state.values[cy][cx];
    return { sum: sum, count: cells.length };
  }

  /** Greatest common divisor, Java-style: gcd(0, 0) is 0. */
  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b !== 0) {
      const t = a % b;
      a = b;
      b = t;
    }
    return a;
  }

  /**
   * A fraction written the way the applet writes it: a negative
   * denominator flips both signs, the fraction is reduced by the gcd,
   * a whole number is written without "/1", and 0/0 is written "0".
   */
  function formatRational(n, d) {
    if (d < 0) { n = -n; d = -d; }
    const g = gcd(n, d);
    if (g === 0) return "0";
    if (g === d) return String(n / d);
    return (n / g) + "/" + (d / g);
  }

  /** The average of (y, x) as reduced-fraction text, or null outside. */
  function averageText(state, y, x) {
    if (!inBounds(state, y, x)) return null;
    const sc = averageSumCount(state, y, x);
    return formatRational(sc.sum, sc.count);
  }

  /** Every square's average text, row by row. */
  function averages(state) {
    const grid = [];
    for (let y = 0; y < state.rows; y++) {
      const row = [];
      for (let x = 0; x < state.cols; x++) row.push(averageText(state, y, x));
      grid.push(row);
    }
    return grid;
  }

  /** The moves allowed from this position: each square up or down by one. */
  function legalMoves(state) {
    const moves = [];
    for (let y = 0; y < state.rows; y++) {
      for (let x = 0; x < state.cols; x++) {
        moves.push({ y: y, x: x, delta: 1 });
        moves.push({ y: y, x: x, delta: -1 });
      }
    }
    return moves;
  }

  /** The position after a move, or null if the move is not allowed. */
  function move(state, m) {
    if (!m || !inBounds(state, m.y, m.x)) return null;
    if (m.delta !== 1 && m.delta !== -1) return null;
    const values = copyValues(state.values);
    values[m.y][m.x] += m.delta;
    return {
      rows: state.rows,
      cols: state.cols,
      max: state.max,
      eight: state.eight,
      included: state.included,
      values: values,
    };
  }

  /** Square (y, x) up or down by one: the right or left half press. */
  function nudge(state, y, x, delta) {
    return move(state, { y: y, x: x, delta: delta });
  }

  /**
   * Fresh random squares with the state's own options (the Reset press).
   * `rng` is injectable for the logic test.
   */
  function reset(state, rng) {
    return {
      rows: state.rows,
      cols: state.cols,
      max: state.max,
      eight: state.eight,
      included: state.included,
      values: randomGrid(state.rows, state.cols, state.max, rng),
    };
  }

  /**
   * The position under new options. Changing the rows, columns or
   * maximum fills the grid again, as pressing a spin control did;
   * changing 4/8 or "Self included" keeps the squares and only changes
   * which squares each average counts.
   */
  function setOptions(state, options, rng) {
    const o = saneOptions(Object.assign({
      rows: state.rows,
      cols: state.cols,
      max: state.max,
      eight: state.eight,
      included: state.included,
    }, options || {}));
    const resized = o.rows !== state.rows || o.cols !== state.cols || o.max !== state.max;
    return {
      rows: o.rows,
      cols: o.cols,
      max: o.max,
      eight: o.eight,
      included: o.included,
      values: resized
        ? randomGrid(o.rows, o.cols, o.max, rng)
        : copyValues(state.values),
    };
  }

  /** A demonstration with nothing to win or lose: never over. */
  function result(state) {
    return null;
  }

  return {
    ROWS_DEFAULT: ROWS_DEFAULT,
    COLS_DEFAULT: COLS_DEFAULT,
    MAX_DEFAULT: MAX_DEFAULT,
    ROWS_MIN: ROWS_MIN,
    ROWS_MAX: ROWS_MAX,
    COLS_MIN: COLS_MIN,
    COLS_MAX: COLS_MAX,
    VALUE_MAX_MIN: VALUE_MAX_MIN,
    VALUE_MAX_MAX: VALUE_MAX_MAX,
    saneOptions: saneOptions,
    start: start,
    makeState: makeState,
    inBounds: inBounds,
    cellsInAverage: cellsInAverage,
    averageSumCount: averageSumCount,
    formatRational: formatRational,
    averageText: averageText,
    averages: averages,
    legalMoves: legalMoves,
    move: move,
    nudge: nudge,
    reset: reset,
    setOptions: setOptions,
    result: result,
  };
})();
