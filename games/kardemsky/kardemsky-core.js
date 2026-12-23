"use strict";

/*
 * Subtraction in a Rectangular Array, from Alexander Bogomolny's applet
 * Kardemsky (after B. A. Kordemsky's bird-cage puzzle).
 *
 * An N by M board of non-negative numbers. One step: choose two neighbouring
 * cells and subtract the same number from both. The board is cleared when
 * every cell is zero; it is stuck when some cell is not zero but no two
 * neighbours are both positive. Can every board be cleared?
 *
 * The key idea is that a step subtracts the same amount from one dark and one
 * light cell of a chessboard colouring, so the difference of the two colour
 * totals never changes. Each new board is made by adding weighted dominoes
 * (plus one extra pair, as in the applet), so that difference starts at 0 -
 * which is necessary for clearing but, as the page's counterexample shows, not
 * sufficient.
 *
 * This file is the game's logic and nothing else: no document, no window, no
 * storage. It defines one global, KardemskyCore, so the page loads it with a
 * plain <script> and porting/check-kardemsky.mjs loads it in Node. The position
 * is plain data, so it can be saved and handed to the tutor as it is.
 */
const KardemskyCore = (() => {
  const DEFAULT_N = 3;
  const DEFAULT_M = 3;
  const MIN_SIZE = 2;
  const MAX_SIZE = 10;
  const DEFAULT_D = 1;
  const MIN_D = 1;
  const MAX_D = 20;
  // FillSquares draws Random(0, 5), i.e. round(5u), which reaches 5.
  const MAX_WEIGHT = 5;

  const clampInt = (value, low, high, fallback) => {
    const v = Math.trunc(Number(value));
    return Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : fallback;
  };

  const copyValues = (values) => values.map((row) => row.slice());

  /** The applet's a(double): Math.round to an int. */
  const roundInt = (x) => Math.round(x);

  /** The applet's Random(min, max) = a(Math.random()*(max-min)+min). */
  const randomFrom = (rand, min, max) => roundInt(rand() * (max - min) + min);

  /** The in-bounds orthogonal neighbours of (i, j), in the applet's order. */
  function neighbours(n, m, i, j) {
    const out = [];
    if (i > 0) out.push([i - 1, j]);
    if (i + 1 < n) out.push([i + 1, j]);
    if (j > 0) out.push([i, j - 1]);
    if (j + 1 < m) out.push([i, j + 1]);
    return out;
  }

  /** SqId.IsNeighbor: Manhattan distance 1. */
  function isNeighbour(a, b) {
    return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1;
  }

  /** SqId.HasMove: this cell is positive and some neighbour is positive too. */
  function hasMove(values, i, j) {
    if (values[i][j] <= 0) return false;
    const n = values.length;
    const m = values[0].length;
    return neighbours(n, m, i, j).some(([r, c]) => values[r][c] > 0);
  }

  /**
   * KardemskyCanvas.FillSquares: every horizontal and vertical domino gets a
   * random weight in 0..5, then one extra weighted pair joins (0, 0) with
   * (N-1, 0) for even N and (N-1, 1) for odd N. That pair keeps the two cells
   * on opposite chessboard colours, but it is only a real domino when N = 2.
   */
  function randomGrid(n, m, rand) {
    const values = Array.from({ length: n }, () => new Array(m).fill(0));
    const weight = () => randomFrom(rand, 0, MAX_WEIGHT);
    for (let i = 0; i < n; i++) {
      for (let j = 1; j < m; j++) {
        const w = weight();
        values[i][j - 1] += w;
        values[i][j] += w;
      }
    }
    for (let j = 0; j < m; j++) {
      for (let i = 1; i < n; i++) {
        const w = weight();
        values[i - 1][j] += w;
        values[i][j] += w;
      }
    }
    const w = weight();
    values[0][0] += w;
    const j = n % 2 === 1 ? Math.min(1, m - 1) : 0;
    values[n - 1][j] += w;
    return values;
  }

  /** A fresh board: the applet's defaults and ranges, filled by FillSquares. */
  function start(options = {}, rand = Math.random) {
    const n = clampInt(options.n, MIN_SIZE, MAX_SIZE, DEFAULT_N);
    const m = clampInt(options.m, MIN_SIZE, MAX_SIZE, DEFAULT_M);
    const d = clampInt(options.d, MIN_D, MAX_D, DEFAULT_D);
    return {
      n,
      m,
      d,
      fast: Boolean(options.fast),
      values: randomGrid(n, m, rand),
      selected: null,
      pairs: [],
    };
  }

  /**
   * KardemskyCanvas.CheckFinished, as a plain answer:
   *   "zero"  every cell is zero,
   *   "stuck" no cell has a move but some cell is not zero,
   *   null    a move is still possible.
   */
  function finished(state) {
    const { n, m, values } = state;
    let allZero = true;
    for (let i = 0; i < n && allZero; i++) {
      for (let j = 0; j < m; j++) {
        if (values[i][j] !== 0) {
          allZero = false;
          break;
        }
      }
    }
    if (allZero) return "zero";
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < m; j++) {
        if (hasMove(values, i, j)) return null;
      }
    }
    return "stuck";
  }

  /**
   * One click on cell (i, j), exactly KardemskyCanvas.mouseClicked:
   * a zero cell (or a click off the board) clears the selection; the first
   * click picks a positive cell that has a positive neighbour; a second click
   * on a neighbour removes min(D, both values) from the pair (and, with Speed
   * subtraction, keeps removing D while both are at least D). Any other
   * second click clears the selection. Returns a new state.
   */
  function click(state, i, j) {
    const { n, m, values, selected } = state;
    const onBoard = i >= 0 && j >= 0 && i < n && j < m;
    if (!onBoard || values[i][j] === 0) {
      if (!selected) return state;
      return { ...state, selected: null };
    }
    if (!selected) {
      if (!hasMove(values, i, j)) return state;
      return { ...state, selected: [i, j] };
    }
    if (!isNeighbour(selected, [i, j])) {
      return { ...state, selected: null };
    }
    const [i1, j1] = selected;
    const pair = { a: [i1, j1], b: [i, j], va: values[i1][j1], vb: values[i][j] };
    const next = copyValues(values);
    const take = Math.min(state.d, next[i1][j1], next[i][j]);
    next[i1][j1] -= take;
    next[i][j] -= take;
    if (state.fast) {
      while (next[i1][j1] >= state.d && next[i][j] >= state.d) {
        next[i1][j1] -= state.d;
        next[i][j] -= state.d;
      }
    }
    return { ...state, values: next, selected: null, pairs: state.pairs.concat([pair]) };
  }

  /**
   * KardemskyCanvas.Pop: put the last removed pair back, exactly as it was
   * (the applet stores a clone of both cells before removing). The applet
   * leaves any highlighted cell selected, so this does too.
   */
  function undo(state) {
    if (!state.pairs.length) return state;
    const pair = state.pairs[state.pairs.length - 1];
    const values = copyValues(state.values);
    values[pair.a[0]][pair.a[1]] = pair.va;
    values[pair.b[0]][pair.b[1]] = pair.vb;
    return { ...state, values, pairs: state.pairs.slice(0, -1) };
  }

  /** Change the amount a step removes; the board stays as it is. */
  function setTake(state, d) {
    return { ...state, d: clampInt(d, MIN_D, MAX_D, state.d) };
  }

  /** Turn the "Speed subtraction" box on or off; the board stays. */
  function setFast(state, fast) {
    return { ...state, fast: Boolean(fast) };
  }

  /** Change N or M; the applet resets the board and forgets the pairs. */
  function resize(state, n, m, rand = Math.random) {
    return start({ n, m, d: state.d, fast: state.fast }, rand);
  }

  return {
    // constants
    MIN_SIZE, MAX_SIZE, MIN_D, MAX_D, MAX_WEIGHT,
    // the position
    start, click, undo, finished, hasMove, isNeighbour, neighbours,
    // options
    setTake, setFast, resize,
    // the applet's board maker, for the logic test
    randomGrid,
  };
})();
