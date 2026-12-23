"use strict";

/*
 * Desert (the checker-jumping puzzle of sending scouts into the desert).
 *
 * The board has a desert strip on top (Level empty rows) and a solid army
 * below it (Y rows of scouts, X scouts wide). Start: every army cell holds a
 * scout, the desert is empty.
 *
 * A move (a checker jump): press a scout, then an empty cell exactly two
 * steps away horizontally or vertically (the straight-line distance is 2,
 * so diagonal and knight-like steps never qualify) with another scout in the
 * cell between. The moving scout lands on the target and the jumped-over
 * scout is removed, so each jump leaves one scout fewer on the board.
 *
 * Win when, after a jump, a scout stands in the top row (row 0) — that is,
 * a scout has crossed all Level desert rows. Merely entering the desert
 * (a row below the top) is not yet a win.
 *
 * Options: X 4-9 (default 6), Y 3-9 (default 3), Level 2-5 (default 2).
 * "Set position" toggles cells in the starting layout (adding a scout to an
 * empty cell, or removing one that belongs to the starting layout), and
 * "Take Back" undoes jumps, last one first.
 */
const DesertCore = (() => {
  const MIN_X = 4, MAX_X = 9, DEFAULT_X = 6;
  const MIN_Y = 3, MAX_Y = 9, DEFAULT_Y = 3;
  const MIN_LEVEL = 2, MAX_LEVEL = 5, DEFAULT_LEVEL = 2;
  const EMPTY = 0, SCOUT = 1, SELECTED = 2;

  function clamp(n, lo, hi, dflt) {
    n = Math.trunc(Number(n));
    if (!Number.isFinite(n)) n = dflt;
    return Math.max(lo, Math.min(hi, n));
  }

  function emptyBoard(cols, rows) {
    const b = [];
    for (let x = 0; x < cols; x++) {
      b[x] = [];
      for (let y = 0; y < rows; y++) b[x][y] = EMPTY;
    }
    return b;
  }

  function copyBoard(b) {
    return b.map((col) => col.slice());
  }

  function defaultStarting(cols, rows, level) {
    const s = emptyBoard(cols, rows);
    for (let x = 0; x < cols; x++) {
      for (let y = level; y < rows; y++) s[x][y] = SCOUT;
    }
    return s;
  }

  function start(options = {}) {
    const cols = clamp(options.cols ?? DEFAULT_X, MIN_X, MAX_X, DEFAULT_X);
    const army = clamp(options.army ?? options.habitable ?? DEFAULT_Y, MIN_Y, MAX_Y, DEFAULT_Y);
    const level = clamp(options.level ?? DEFAULT_LEVEL, MIN_LEVEL, MAX_LEVEL, DEFAULT_LEVEL);
    const rows = army + level;
    let starting;
    if (Array.isArray(options.starting)) {
      starting = copyBoard(options.starting);
    } else {
      starting = defaultStarting(cols, rows, level);
    }
    return {
      cols,
      army,
      level,
      rows,
      board: copyBoard(starting),
      starting: copyBoard(starting),
      selected: null,
      history: [],
      setting: !!options.setting,
      won: false,
    };
  }

  function inBounds(state, x, y) {
    return x >= 0 && y >= 0 && x < state.cols && y < state.rows;
  }

  /** True when a (plain, unselected) scout stands in the top row. */
  function topReached(state) {
    for (let x = 0; x < state.cols; x++) {
      if (state.board[x][0] === SCOUT) return true;
    }
    return false;
  }

  function clearSelection(state) {
    if (!state.selected) return state;
    const board = copyBoard(state.board);
    const { x, y } = state.selected;
    if (board[x][y] === SELECTED) board[x][y] = SCOUT;
    return Object.assign({}, state, { board, selected: null });
  }

  /** Toggle a cell while Set position is on. */
  function toggleStart(state, x, y) {
    if (!state.setting || !inBounds(state, x, y)) return state;
    const board = copyBoard(state.board);
    const starting = copyBoard(state.starting);
    if (board[x][y] === EMPTY) {
      board[x][y] = SCOUT;
      starting[x][y] = SCOUT;
    } else if (starting[x][y] === SCOUT) {
      board[x][y] = EMPTY;
      starting[x][y] = EMPTY;
    } else {
      return state;
    }
    return Object.assign({}, state, { board, starting, selected: null, history: [], won: false });
  }

  /**
   * Press cell (x,y): select a scout, complete a jump, deselect, or (while
   * setting) toggle the starting layout.
   */
  function click(state, x, y) {
    if (state.won) return state;
    if (state.setting) return toggleStart(state, x, y);
    if (!inBounds(state, x, y)) return state;

    if (!state.selected) {
      if (state.board[x][y] !== SCOUT) return state;
      const board = copyBoard(state.board);
      board[x][y] = SELECTED;
      return Object.assign({}, state, { board, selected: { x, y } });
    }

    const { x: sx, y: sy } = state.selected;
    const dx = x - sx;
    const dy = y - sy;
    const mx = (sx + x) / 2;
    const my = (sy + y) / 2;
    const board = copyBoard(state.board);

    // The jump qualifies only when the straight-line distance is exactly 2
    // (so (2,0)/(0,2) shapes only), the target is empty, and the cell in
    // between holds a scout.
    if (
      board[x][y] === EMPTY &&
      dx * dx + dy * dy === 4 &&
      board[mx][my] === SCOUT
    ) {
      board[sx][sy] = EMPTY;
      board[mx][my] = EMPTY;
      board[x][y] = SCOUT;
      const history = state.history.concat([{ from: { x: sx, y: sy }, to: { x, y } }]);
      const next = Object.assign({}, state, { board, selected: null, history });
      if (topReached(next)) next.won = true;
      return next;
    }

    // Anything else pressed while a scout is selected: put it back.
    board[sx][sy] = SCOUT;
    return Object.assign({}, state, { board, selected: null });
  }

  function undo(state) {
    if (!state.history.length) return state;
    const history = state.history.slice();
    const last = history.pop();
    const board = copyBoard(state.board);
    const mx = (last.from.x + last.to.x) / 2;
    const my = (last.from.y + last.to.y) / 2;
    board[last.to.x][last.to.y] = EMPTY;
    board[last.from.x][last.from.y] = SCOUT;
    board[mx][my] = SCOUT;
    return Object.assign({}, state, { board, history, selected: null, won: false });
  }

  /** Back to the starting layout; the Set position choice is kept. */
  function reset(state) {
    return Object.assign({}, state, {
      board: copyBoard(state.starting),
      selected: null,
      history: [],
      won: false,
    });
  }

  function setDims(state, dims) {
    const cols = clamp(dims.cols ?? state.cols, MIN_X, MAX_X, DEFAULT_X);
    const army = clamp(dims.army ?? dims.habitable ?? state.army, MIN_Y, MAX_Y, DEFAULT_Y);
    const level = clamp(dims.level ?? state.level, MIN_LEVEL, MAX_LEVEL, DEFAULT_LEVEL);
    return start({ cols, army, level, setting: state.setting });
  }

  function setSetting(state, on) {
    return Object.assign({}, clearSelection(state), { setting: !!on });
  }

  function result(state) {
    return state.won ? "win" : null;
  }

  function scoutCount(state) {
    let n = 0;
    for (let x = 0; x < state.cols; x++) {
      for (let y = 0; y < state.rows; y++) {
        if (state.board[x][y] === SCOUT || state.board[x][y] === SELECTED) n++;
      }
    }
    return n;
  }

  function legalMoves(state) {
    const out = [];
    const deltas = [
      [2, 0],
      [-2, 0],
      [0, 2],
      [0, -2],
    ];
    for (let x = 0; x < state.cols; x++) {
      for (let y = 0; y < state.rows; y++) {
        if (state.board[x][y] !== SCOUT && state.board[x][y] !== SELECTED) continue;
        for (const [dx, dy] of deltas) {
          const tx = x + dx;
          const ty = y + dy;
          const mx = x + dx / 2;
          const my = y + dy / 2;
          if (!inBounds(state, tx, ty)) continue;
          if (state.board[tx][ty] !== EMPTY) continue;
          if (state.board[mx][my] !== SCOUT) continue;
          out.push({ from: { x, y }, to: { x: tx, y: ty } });
        }
      }
    }
    return out;
  }

  function snapshot(state) {
    return {
      cols: state.cols,
      army: state.army,
      level: state.level,
      rows: state.rows,
      board: copyBoard(state.board),
      starting: copyBoard(state.starting),
      historyLength: state.history.length,
      won: state.won,
    };
  }

  function restore(snap) {
    const cols = clamp(snap.cols, MIN_X, MAX_X, DEFAULT_X);
    const army = clamp(snap.army ?? snap.habitable, MIN_Y, MAX_Y, DEFAULT_Y);
    const level = clamp(snap.level, MIN_LEVEL, MAX_LEVEL, DEFAULT_LEVEL);
    const rows = army + level;
    const board = snap.board ? copyBoard(snap.board) : defaultStarting(cols, rows, level);
    const starting = snap.starting ? copyBoard(snap.starting) : copyBoard(board);
    return {
      cols,
      army,
      level,
      rows,
      board,
      starting,
      selected: null,
      history: [],
      setting: false,
      won: !!snap.won,
    };
  }

  return {
    MIN_X, MAX_X, DEFAULT_X,
    MIN_Y, MAX_Y, DEFAULT_Y,
    MIN_LEVEL, MAX_LEVEL, DEFAULT_LEVEL,
    EMPTY, SCOUT, SELECTED,
    start,
    inBounds,
    topReached,
    click,
    undo,
    reset,
    setDims,
    setSetting,
    toggleStart,
    result,
    scoutCount,
    legalMoves,
    snapshot,
    restore,
  };
})();
