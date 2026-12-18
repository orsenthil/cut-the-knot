"use strict";

/*
 * Skyscrapers — pure puzzle logic (DOM-free).
 *
 * Place buildings of heights 1..N in an N x N grid so that every row and every
 * column forms a Latin square (each height appears once) and the numbers around
 * the border match the count of visible skyscrapers looking from that side
 * (a taller building hides every shorter building behind it).
 *
 * Key idea: visibility from any edge is the number of strict left-to-right
 * maxima (records) in that line's permutation of 1..N.
 */

const SkyscrapersCore = (function () {
  const MIN_N = 2;
  const MAX_N = 8;
  const DEFAULT_N = 4;

  function clampN(n) {
    const v = Math.floor(Number(n));
    if (!Number.isFinite(v)) return DEFAULT_N;
    return Math.max(MIN_N, Math.min(MAX_N, v));
  }

  function cloneGrid(grid) {
    return grid.map((row) => row.slice());
  }

  function emptyGrid(n) {
    const g = [];
    for (let r = 0; r < n; r++) {
      g.push(new Array(n).fill(0));
    }
    return g;
  }

  /**
   * Count how many buildings are visible looking from index 0 towards the end.
   * A building is visible iff it is strictly taller than every building before it.
   */
  function countVisible(line) {
    let max = 0;
    let visible = 0;
    for (let i = 0; i < line.length; i++) {
      const h = line[i];
      if (h > max) {
        max = h;
        visible++;
      }
    }
    return visible;
  }

  /**
   * Compute all 4N visibility clues for an N x N grid.
   * left[r]:  row r, left to right
   * right[r]: row r, right to left
   * top[c]:   col c, top to bottom
   * bottom[c]: col c, bottom to top
   */
  function computeClues(grid) {
    const n = grid.length;
    const left = new Array(n);
    const right = new Array(n);
    const top = new Array(n);
    const bottom = new Array(n);

    for (let r = 0; r < n; r++) {
      left[r] = countVisible(grid[r]);
      const rev = new Array(n);
      for (let c = 0; c < n; c++) rev[c] = grid[r][n - 1 - c];
      right[r] = countVisible(rev);
    }

    for (let c = 0; c < n; c++) {
      const col = new Array(n);
      const rev = new Array(n);
      for (let r = 0; r < n; r++) {
        col[r] = grid[r][c];
        rev[r] = grid[n - 1 - r][c];
      }
      top[c] = countVisible(col);
      bottom[c] = countVisible(rev);
    }

    return { top, bottom, left, right };
  }

  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  /**
   * Generate a random N x N Latin square by starting from the cyclic square
   * ((r + c) % N) + 1 and randomly permuting rows, columns, and symbols.
   */
  function generateLatinSquare(n, rng = Math.random) {
    const size = clampN(n);
    const rowPerm = [];
    const colPerm = [];
    const symPerm = [];
    for (let i = 0; i < size; i++) {
      rowPerm.push(i);
      colPerm.push(i);
      symPerm.push(i + 1);
    }
    shuffle(rowPerm, rng);
    shuffle(colPerm, rng);
    shuffle(symPerm, rng);

    const grid = emptyGrid(size);
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        grid[r][c] = symPerm[(rowPerm[r] + colPerm[c]) % size];
      }
    }
    return grid;
  }

  function isPermutation1ToN(line, n) {
    if (line.length !== n) return false;
    let mask = 0;
    const full = (1 << n) - 1;
    for (let i = 0; i < n; i++) {
      const v = line[i];
      if (!Number.isInteger(v) || v < 1 || v > n) return false;
      const bit = 1 << (v - 1);
      if (mask & bit) return false;
      mask |= bit;
    }
    return mask === full;
  }

  function isLatinSquare(grid) {
    const n = grid.length;
    if (n < MIN_N || n > MAX_N) return false;
    for (let r = 0; r < n; r++) {
      if (!isPermutation1ToN(grid[r], n)) return false;
    }
    for (let c = 0; c < n; c++) {
      const col = new Array(n);
      for (let r = 0; r < n; r++) col[r] = grid[r][c];
      if (!isPermutation1ToN(col, n)) return false;
    }
    return true;
  }

  /**
   * Evaluate a grid against the Latin square rule and the 4N visibility clues.
   * Matches the applet's feedback messages ("Check row #k" / "Check column #k")
   * while enforcing the true Latin square rule (no duplicates in any row or column).
   */
  function evaluate(grid, clues) {
    const n = grid.length;

    // 1. Must be completely filled before reporting errors or a win.
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (grid[r][c] === 0) {
          return {
            complete: false,
            solved: false,
            message: null,
            errorKind: null,
            errorIndex: -1,
          };
        }
      }
    }

    // 2. Check each row is a permutation of 1..n.
    for (let r = 0; r < n; r++) {
      if (!isPermutation1ToN(grid[r], n)) {
        return {
          complete: true,
          solved: false,
          message: `Check row #${r + 1}`,
          errorKind: "row",
          errorIndex: r,
        };
      }
    }

    // 3. Check each column is a permutation of 1..n.
    for (let c = 0; c < n; c++) {
      const col = new Array(n);
      for (let r = 0; r < n; r++) col[r] = grid[r][c];
      if (!isPermutation1ToN(col, n)) {
        return {
          complete: true,
          solved: false,
          message: `Check column #${c + 1}`,
          errorKind: "col",
          errorIndex: c,
        };
      }
    }

    // 4. Check visibility clues in the applet's order: left, right, top, bottom.
    const actual = computeClues(grid);
    for (let r = 0; r < n; r++) {
      if (actual.left[r] !== clues.left[r]) {
        return {
          complete: true,
          solved: false,
          message: `Check row #${r + 1}`,
          errorKind: "row",
          errorIndex: r,
        };
      }
    }
    for (let r = 0; r < n; r++) {
      if (actual.right[r] !== clues.right[r]) {
        return {
          complete: true,
          solved: false,
          message: `Check row #${r + 1}`,
          errorKind: "row",
          errorIndex: r,
        };
      }
    }
    for (let c = 0; c < n; c++) {
      if (actual.top[c] !== clues.top[c]) {
        return {
          complete: true,
          solved: false,
          message: `Check column #${c + 1}`,
          errorKind: "col",
          errorIndex: c,
        };
      }
    }
    for (let c = 0; c < n; c++) {
      if (actual.bottom[c] !== clues.bottom[c]) {
        return {
          complete: true,
          solved: false,
          message: `Check column #${c + 1}`,
          errorKind: "col",
          errorIndex: c,
        };
      }
    }

    return {
      complete: true,
      solved: true,
      message: "Solved! Every skyscraper matches the clues.",
      errorKind: null,
      errorIndex: -1,
    };
  }

  function cloneClues(clues) {
    return {
      top: clues.top.slice(),
      bottom: clues.bottom.slice(),
      left: clues.left.slice(),
      right: clues.right.slice(),
    };
  }

  function newGame(n = DEFAULT_N, rng = Math.random, display = {}) {
    const size = clampN(n);
    const solution = generateLatinSquare(size, rng);
    const clues = computeClues(solution);
    const showSkyscrapers = Boolean(display.showSkyscrapers);
    const showNumbers = showSkyscrapers ? Boolean(display.showNumbers !== undefined ? display.showNumbers : true) : true;
    return {
      n: size,
      grid: emptyGrid(size),
      clues,
      solution,
      undoStack: [],
      stored: [],
      showNumbers,
      showSkyscrapers,
    };
  }

  function fromClues(n, clues, solution = null, display = {}) {
    const size = clampN(n);
    const showSkyscrapers = Boolean(display.showSkyscrapers);
    const showNumbers = showSkyscrapers ? Boolean(display.showNumbers !== undefined ? display.showNumbers : true) : true;
    return {
      n: size,
      grid: emptyGrid(size),
      clues: cloneClues(clues),
      solution: solution ? cloneGrid(solution) : null,
      undoStack: [],
      stored: [],
      showNumbers,
      showSkyscrapers,
    };
  }

  function clickCell(state, r, c) {
    if (r < 0 || r >= state.n || c < 0 || c >= state.n) return state;
    const prev = state.grid[r][c];
    const nextVal = (prev + 1) % (state.n + 1);
    const grid = cloneGrid(state.grid);
    grid[r][c] = nextVal;
    const undoStack = state.undoStack.concat([{ r, c, prev }]);
    return Object.assign({}, state, { grid, undoStack });
  }

  function setCell(state, r, c, value) {
    if (r < 0 || r >= state.n || c < 0 || c >= state.n) return state;
    const v = Math.floor(Number(value));
    if (!Number.isFinite(v) || v < 0 || v > state.n) return state;
    const prev = state.grid[r][c];
    if (prev === v) return state;
    const grid = cloneGrid(state.grid);
    grid[r][c] = v;
    const undoStack = state.undoStack.concat([{ r, c, prev }]);
    return Object.assign({}, state, { grid, undoStack });
  }

  function undo(state) {
    if (state.undoStack.length === 0) return state;
    const last = state.undoStack[state.undoStack.length - 1];
    const grid = cloneGrid(state.grid);
    grid[last.r][last.c] = last.prev;
    const undoStack = state.undoStack.slice(0, -1);
    return Object.assign({}, state, { grid, undoStack });
  }

  function restart(state) {
    return Object.assign({}, state, {
      grid: emptyGrid(state.n),
      undoStack: [],
      stored: [],
    });
  }

  function store(state) {
    const stored = state.stored.concat([cloneGrid(state.grid)]);
    return Object.assign({}, state, {
      stored,
      undoStack: [],
    });
  }

  function restore(state) {
    if (state.stored.length === 0) return state;
    const grid = cloneGrid(state.stored[state.stored.length - 1]);
    const stored = state.stored.slice(0, -1);
    return Object.assign({}, state, {
      grid,
      stored,
      undoStack: [],
    });
  }

  function setDisplay(state, opts) {
    const showSkyscrapers = opts.showSkyscrapers !== undefined
      ? Boolean(opts.showSkyscrapers)
      : state.showSkyscrapers;
    let showNumbers = opts.showNumbers !== undefined
      ? Boolean(opts.showNumbers)
      : state.showNumbers;
    // Applet rule: at least one of Numbers or Skyscrapers is always enabled.
    if (!showSkyscrapers && !showNumbers) {
      showNumbers = true;
    }
    return Object.assign({}, state, { showNumbers, showSkyscrapers });
  }

  /**
   * Backtracking solver for an N x N Skyscrapers puzzle.
   * Returns up to `limit` valid Latin square solutions matching `clues`.
   */
  function solve(n, clues, limit = 2) {
    const size = clampN(n);
    const grid = emptyGrid(size);
    const rowMask = new Array(size).fill(0);
    const colMask = new Array(size).fill(0);
    const solutions = [];

    function checkRowComplete(r) {
      const leftVis = countVisible(grid[r]);
      if (leftVis !== clues.left[r]) return false;
      let max = 0;
      let rightVis = 0;
      for (let c = size - 1; c >= 0; c--) {
        if (grid[r][c] > max) {
          max = grid[r][c];
          rightVis++;
        }
      }
      return rightVis === clues.right[r];
    }

    function checkColComplete(c) {
      let max = 0;
      let topVis = 0;
      for (let r = 0; r < size; r++) {
        if (grid[r][c] > max) {
          max = grid[r][c];
          topVis++;
        }
      }
      if (topVis !== clues.top[c]) return false;
      max = 0;
      let botVis = 0;
      for (let r = size - 1; r >= 0; r--) {
        if (grid[r][c] > max) {
          max = grid[r][c];
          botVis++;
        }
      }
      return botVis === clues.bottom[c];
    }

    function backtrack(pos) {
      if (solutions.length >= limit) return;
      if (pos === size * size) {
        solutions.push(cloneGrid(grid));
        return;
      }
      const r = Math.floor(pos / size);
      const c = pos % size;
      const used = rowMask[r] | colMask[c];

      for (let v = 1; v <= size; v++) {
        const bit = 1 << (v - 1);
        if (used & bit) continue;

        // Quick pruning: if clue from left is 1, first cell must be size;
        // if clue from left is size, cell c must be c + 1.
        if (c === 0 && clues.left[r] === 1 && v !== size) continue;
        if (c === 0 && clues.left[r] === size && v !== 1) continue;
        if (r === 0 && clues.top[c] === 1 && v !== size) continue;
        if (r === 0 && clues.top[c] === size && v !== 1) continue;

        grid[r][c] = v;
        rowMask[r] |= bit;
        colMask[c] |= bit;

        let ok = true;
        if (c === size - 1 && !checkRowComplete(r)) ok = false;
        if (ok && r === size - 1 && !checkColComplete(c)) ok = false;

        if (ok) backtrack(pos + 1);

        grid[r][c] = 0;
        rowMask[r] ^= bit;
        colMask[c] ^= bit;
        if (solutions.length >= limit) return;
      }
    }

    backtrack(0);
    return solutions;
  }

  return {
    MIN_N,
    MAX_N,
    DEFAULT_N,
    cloneGrid,
    emptyGrid,
    countVisible,
    computeClues,
    generateLatinSquare,
    isLatinSquare,
    evaluate,
    newGame,
    fromClues,
    clickCell,
    setCell,
    undo,
    restart,
    store,
    restore,
    setDisplay,
    solve,
  };
})();
