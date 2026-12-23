"use strict";

/*
 * Dot patterns from Pascal's rule in modular arithmetic.
 *
 * Every dot is the sum of its two parents, kept as a remainder modulo a
 * number N: p = (q1 + q2) mod N. The first row is chosen (a single 1 in the
 * middle, a random row, or all 1s) and every row below it is filled from the
 * row above, so a single 1 grows Pascal's triangle modulo N.
 *
 * Two shapes, as in the original cut-the-knot applet "Patterns":
 *   - rectangle: a hexagonal lattice. Rows alternate between N cells at
 *     x = 0, 2, 4, ... and N-1 cells at x = 1, 3, 5, ..., so a cell really
 *     does sit between the two cells above it.
 *   - triangle: Pascal's triangle, row i holding i+1 cells at x = 0..i.
 *
 * The applet's own quirks are kept where they show:
 *   - the rightmost cell of an even rectangle row treats its off-screen
 *     right parent as 0 (the page's "omitted nodes are assigned 0");
 *   - "Skip zeros" and the row numbers have no effect on the triangle;
 *   - "Multiples" swaps which residues are filled, but a digit's colour is
 *     still its residue's colour;
 *   - the n-th entry of an odd row is never written (the applet returns
 *     before it), though nothing reads it either.
 *
 * No DOM. The position is plain data. The global is PatternsCore.
 */
var PatternsCore = (function () {
  const MIN_MODULO = 2, MAX_MODULO = 10;
  const MIN_ROWS = 5, MAX_ROWS = 50, DEFAULT_ROWS = 11, DEFAULT_MODULO = 2;
  const SHAPES = ["rectangle", "triangle"];
  const FIRST_ROW = ["single", "random", "all"];
  const PALETTE_SIZE = 10;
  const ROW_NUMBERS_BELOW = 21;

  const clampModulo = (v) => {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) ? Math.min(MAX_MODULO, Math.max(MIN_MODULO, n)) : DEFAULT_MODULO;
  };
  const clampRows = (v) => {
    const n = Math.floor(Number(v));
    return Number.isFinite(n) ? Math.min(MAX_ROWS, Math.max(MIN_ROWS, n)) : DEFAULT_ROWS;
  };

  /** Fill row i from row i-1, exactly as PatternsCanvas.FillRow does. */
  function fillRow(chips, i, modulo) {
    const n = chips.length;
    const row = chips[i], prev = chips[i - 1];
    if (i % 2 === 1) {
      // Odd row, n-1 cells: cell j sits between prev[j] and prev[j+1]. The
      // n-th entry is never touched (the applet returns before it).
      for (let j = 0; j < n - 1; j++) row[j] = (prev[j] + prev[j + 1]) % modulo;
    } else {
      // Even row, n cells: cell j sits between prev[j-1] and prev[j]. The left
      // edge has only prev[0]; the right edge takes prev[n-2] alone, so its
      // off-screen right parent counts as 0 (the page's omitted nodes).
      row[0] = prev[0];
      for (let j = 1; j < n - 1; j++) row[j] = (prev[j - 1] + prev[j]) % modulo;
      row[n - 1] = prev[n - 2];
    }
  }

  /** Fill row i of the triangle: Pascal's rule with the two edges kept. */
  function fillTriangle(chips, i, modulo) {
    const row = chips[i], prev = chips[i - 1];
    row[0] = prev[0];
    for (let j = 1; j < i; j++) row[j] = (prev[j - 1] + prev[j]) % modulo;
    row[i] = prev[i - 1];
  }

  /** A fresh grid built from the top row, as PatternsCanvas.Reset does. */
  function build(state, random) {
    const n = state.rows, m = state.modulo;
    const chips = Array.from({ length: n }, () => new Array(n + 1).fill(0));
    if (state.shape === "triangle") {
      chips[0][0] = 1;
      for (let i = 1; i < n; i++) fillTriangle(chips, i, m);
    } else {
      if (state.first === "random") {
        for (let j = 0; j < n; j++) chips[0][j] = Math.floor(random() * m);
      } else if (state.first === "single") {
        chips[0][Math.floor(n / 2)] = 1;
      } else {
        for (let j = 0; j < n; j++) chips[0][j] = 1;
      }
      for (let i = 1; i < n; i++) fillRow(chips, i, m);
    }
    return chips;
  }

  /** Recompute every row below the top one, after a click or an undo. */
  function refill(state) {
    for (let i = 1; i < state.rows; i++) {
      if (state.shape === "triangle") fillTriangle(state.chips, i, state.modulo);
      else fillRow(state.chips, i, state.modulo);
    }
  }

  function copy(state) {
    return Object.assign({}, state, { chips: state.chips.map((r) => r.slice()), stack: state.stack.slice() });
  }

  function create(opts, random) {
    opts = opts || {};
    const state = {
      modulo: clampModulo(opts.modulo),
      rows: clampRows(opts.rows),
      shape: SHAPES.indexOf(opts.shape) >= 0 ? opts.shape : "rectangle",
      first: FIRST_ROW.indexOf(opts.first) >= 0 ? opts.first : "single",
      digits: !!opts.digits,
      multiples: !!opts.multiples,
      skipZeros: !!opts.skipZeros,
      chips: null,
      stack: [],
    };
    state.chips = build(state, random || Math.random);
    return state;
  }

  /**
   * Change options the way the applet's checkboxes and spinners do: a size, a
   * shape or a first-row change regenerates the pattern and clears Undo; the
   * three appearance boxes only repaint.
   */
  function configure(state, patch, random) {
    const next = Object.assign({}, state);
    let reset = false;
    if (patch.modulo !== undefined) { next.modulo = clampModulo(patch.modulo); reset = true; }
    if (patch.rows !== undefined) { next.rows = clampRows(patch.rows); reset = true; }
    if (patch.shape !== undefined && SHAPES.indexOf(patch.shape) >= 0 && patch.shape !== state.shape) {
      next.shape = patch.shape;
      reset = true;
    }
    if (patch.first !== undefined && FIRST_ROW.indexOf(patch.first) >= 0 && patch.first !== state.first) {
      next.first = patch.first;
      reset = true;
    }
    if (patch.digits !== undefined) next.digits = !!patch.digits;
    if (patch.multiples !== undefined) next.multiples = !!patch.multiples;
    if (patch.skipZeros !== undefined) next.skipZeros = !!patch.skipZeros;
    if (!reset) return next;
    next.stack = [];
    next.chips = build(next, random || Math.random);
    return next;
  }

  /** How many cells of the top row can be clicked: one in the triangle. */
  function topCount(state) {
    return state.shape === "triangle" ? 1 : state.rows;
  }

  /** Cycle one top-row cell through 0, 1, ..., N-1 (a click in the applet). */
  function click(state, col) {
    if (!Number.isInteger(col) || col < 0 || col >= topCount(state)) return state;
    const next = copy(state);
    next.chips[0][col] = (next.chips[0][col] + 1) % next.modulo;
    refill(next);
    next.stack.push(col);
    return next;
  }

  /** Take the last click back; the applet's Undo. */
  function undo(state) {
    if (!state.stack.length) return state;
    const next = copy(state);
    const col = next.stack.pop();
    next.chips[0][col] = (next.chips[0][col] - 1 + next.modulo) % next.modulo;
    refill(next);
    return next;
  }

  /** Every drawn cell, with its lattice place (in cell units). */
  function cells(state) {
    const out = [];
    for (let row = 0; row < state.rows; row++) {
      const count = state.shape === "triangle" ? row + 1 : state.rows - (row % 2);
      for (let col = 0; col < count; col++) {
        out.push({
          row: row,
          col: col,
          value: state.chips[row][col],
          x: state.shape === "triangle" ? col : 2 * col + (row % 2),
          y: row,
        });
      }
    }
    return out;
  }

  /** The board's size in cell units (one cell is 1 x 1). */
  function extent(state) {
    return { width: state.shape === "triangle" ? state.rows : 2 * state.rows, height: state.rows };
  }

  /**
   * What a cell shows: a digit or a dot, and which palette entry fills it.
   * `fill` is "colour" (palette[colour]), "zero" (the zero colour) or "none"
   * (an empty outlined dot); digits are always drawn in palette[colour].
   */
  function display(state, value) {
    if (state.digits) {
      return {
        kind: "digit",
        text: state.multiples ? (value ? "1" : "0") : String(value),
        colour: value,
        fill: null,
      };
    }
    if (state.multiples) {
      return { kind: "dot", text: null, colour: value ? null : 0, fill: value ? "none" : "zero" };
    }
    return { kind: "dot", text: null, colour: value || null, fill: value ? "colour" : "none" };
  }

  /** Whether the applet would leave this cell out ("Skip zeros", rectangle only, dots only). */
  function hidden(state, value) {
    return !state.digits && state.skipZeros && state.shape === "rectangle" && value === 0;
  }

  /** Whether the applet draws its row numbers (it stops at 21 rows). */
  function rowNumbers(state) {
    return state.rows < ROW_NUMBERS_BELOW;
  }

  /** The position saved for the tutor: plain data, small enough to store. */
  function position(state) {
    return {
      modulo: state.modulo,
      rows: state.rows,
      shape: state.shape,
      first: state.first,
      digits: state.digits,
      multiples: state.multiples,
      skipZeros: state.skipZeros,
      undo: state.stack.length,
      top: state.chips[0].slice(0, topCount(state)),
    };
  }

  return {
    MIN_MODULO, MAX_MODULO, MIN_ROWS, MAX_ROWS, DEFAULT_ROWS, DEFAULT_MODULO,
    SHAPES, FIRST_ROW, PALETTE_SIZE, ROW_NUMBERS_BELOW,
    clampModulo, clampRows,
    fillRow, fillTriangle, build, refill,
    create, configure, click, undo,
    topCount, cells, extent, display, hidden, rowNumbers, position,
  };
})();
