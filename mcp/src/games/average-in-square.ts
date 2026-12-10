/*
 * run_game_logic actions and saved-position reader for Average In Square.
 *
 * The core (average-in-square/ in the site, copied into src/generated/cores/ at
 * build time) knows the neighbourhood averages: with 8 neighbours a square
 * averages the 3 by 3 block around it, with 4 only up/down/left/right, with
 * "Self included" on the square itself is counted too, and squares outside the
 * grid are never counted. See _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

/*
 * Cast through a record of the one entry this module needs: the generated
 * cores index is written by the build, and this keeps the module compiling
 * before and after that entry is added, while still reading the real core
 * verbatim through cores["average-in-square"].
 */
const core = (): any => {
  const entry = (cores as unknown as Record<string, { AverageInSquareCore: any }>)["average-in-square"];
  if (!entry?.AverageInSquareCore) {
    throw new Error('the average-in-square core is not available in the generated cores; add "average-in-square/average-in-square-core.js" to the build');
  }
  return entry.AverageInSquareCore;
};

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v === "boolean") return v;
  throw new Error(`"${key}" must be true or false`);
}

/** The grid of whole numbers in `values`, row by row, within the core's size limits. */
function readValues(args: Json): number[][] {
  const C = core();
  const raw = args.values;
  if (!Array.isArray(raw)) throw new Error('"values" must be a grid of whole numbers, row by row');
  if (raw.length < C.ROWS_MIN || raw.length > C.ROWS_MAX) {
    throw new Error(`"values" must have ${C.ROWS_MIN} to ${C.ROWS_MAX} rows, got ${raw.length}`);
  }
  let cols = -1;
  return raw.map((row, y) => {
    if (!Array.isArray(row)) throw new Error(`values[${y}] must be an array of whole numbers`);
    if (cols === -1) {
      cols = row.length;
      if (cols < C.COLS_MIN || cols > C.COLS_MAX) {
        throw new Error(`"values" must have ${C.COLS_MIN} to ${C.COLS_MAX} columns, got ${cols}`);
      }
    } else if (row.length !== cols) {
      throw new Error(`values[${y}] must have ${cols} entries like the first row, got ${row.length}`);
    }
    return row.map((entry, x) => {
      const n = Number(entry);
      if (!Number.isInteger(n)) throw new Error(`values[${y}][${x}] must be a whole number`);
      return n;
    });
  });
}

/** A grid rebuilt through the core, with its mode (8 or 4 neighbours, self included or not). */
function readGrid(args: Json) {
  const C = core();
  const values = readValues(args);
  const rows = values.length;
  const cols = values[0].length;
  const eight = boolArg(args, "eight", true);
  const included = boolArg(args, "included", true);
  let max = C.MAX_DEFAULT;
  if (args.max !== undefined && args.max !== null) {
    max = num(args, "max");
    if (!Number.isInteger(max) || max < C.VALUE_MAX_MIN || max > C.VALUE_MAX_MAX) {
      throw new Error(`"max" must be an integer from ${C.VALUE_MAX_MIN} to ${C.VALUE_MAX_MAX}`);
    }
  }
  const state = C.makeState(rows, cols, values, { eight, included, max });
  if (!state) throw new Error(`"values" must be a ${rows} by ${cols} grid of whole numbers`);
  return { state, rows, cols, max, eight, included };
}

type GridState = { rows: number; cols: number; max: number; eight: boolean; included: boolean; values: number[][] };

/** Every square's sum and count over its counted neighbourhood, from the core. */
function sumsAndCounts(state: GridState) {
  const C = core();
  const sums: number[][] = [];
  const counts: number[][] = [];
  for (let y = 0; y < state.rows; y++) {
    const sumRow: number[] = [];
    const countRow: number[] = [];
    for (let x = 0; x < state.cols; x++) {
      const sc = C.averageSumCount(state, y, x) as { sum: number; count: number };
      sumRow.push(sc.sum);
      countRow.push(sc.count);
    }
    sums.push(sumRow);
    counts.push(countRow);
  }
  return { sums, counts };
}

export function actions(): GameActions {
  return {
    averages: {
      describe:
        "Every square's neighbourhood average for a grid of whole numbers (`values`, row by row), written as the core's reduced fractions. With `eight` true it counts the surrounding 3 by 3 block, with `eight` false only up/down/left/right, and `included` adds the square itself; squares outside the grid are not counted, so corners count fewer squares.",
      args: '{ "values": [[1, 2, 3], [4, 5, 6], [7, 8, 9]], "eight": true, "included": true }',
      run: (args) => {
        const C = core();
        const { state, rows, cols, eight, included } = readGrid(args);
        const { sums, counts } = sumsAndCounts(state);
        return {
          rows,
          cols,
          eight,
          included,
          values: state.values,
          averages: C.averages(state),
          sums,
          counts,
        };
      },
    },
    press: {
      describe:
        "Press one square up (`delta` 1) or down (`delta` -1) and show the ripple through the small corner averages. Exactly the averages that count the pressed square move, each by `delta` divided by its own count, and the `changed` list names them with their before and after fractions.",
      args: '{ "values": [[1, 2, 3], [4, 5, 6], [7, 8, 9]], "y": 1, "x": 1, "delta": 1, "eight": true, "included": true }',
      run: (args) => {
        const C = core();
        const { state, rows, cols, eight, included } = readGrid(args);
        const y = num(args, "y");
        const x = num(args, "x");
        if (!Number.isInteger(y) || y < 0 || y >= rows) throw new Error(`"y" must be a row from 0 to ${rows - 1}`);
        if (!Number.isInteger(x) || x < 0 || x >= cols) throw new Error(`"x" must be a column from 0 to ${cols - 1}`);
        const delta = num(args, "delta");
        if (delta !== 1 && delta !== -1) throw new Error('"delta" must be 1 or -1');
        const next = C.nudge(state, y, x, delta);
        if (!next) throw new Error(`square (${y}, ${x}) cannot be pressed by ${delta}`);
        const before: string[][] = C.averages(state);
        const after: string[][] = C.averages(next);
        const changed: { y: number; x: number; before: string; after: string; count: number; change: string }[] = [];
        for (let cy = 0; cy < rows; cy++) {
          for (let cx = 0; cx < cols; cx++) {
            const counts = C.cellsInAverage(state, cy, cx).some(([py, px]: [number, number]) => py === y && px === x);
            if (!counts) continue;
            const sc = C.averageSumCount(state, cy, cx) as { sum: number; count: number };
            changed.push({
              y: cy,
              x: cx,
              before: before[cy][cx],
              after: after[cy][cx],
              count: sc.count,
              change: C.formatRational(delta, sc.count),
            });
          }
        }
        return {
          rows,
          cols,
          eight,
          included,
          pressed: { y, x, delta, before: state.values[y][x], after: next.values[y][x] },
          valuesAfter: next.values,
          averagesBefore: before,
          averagesAfter: after,
          changed,
          averagesChanged: changed.length,
          averagesUnchanged: rows * cols - changed.length,
        };
      },
    },
  };
}

/**
 * The fields the page saved with Track.state, plus what the core says about
 * them: every square's average, sum and count, and the selected square's own
 * average worked out over the squares it counts.
 */
export function position(state: Json, stateVersion: number): unknown {
  const C = core();
  if (stateVersion !== 1) {
    throw new Error(`unsupported Average In Square state version ${stateVersion}`);
  }
  const { state: game, rows, cols, max, eight, included } = readGrid(state);
  if (state.rows !== undefined && state.rows !== null) {
    const savedRows = num(state, "rows");
    if (savedRows !== rows) throw new Error(`saved "rows" is ${savedRows} but "values" has ${rows} rows`);
  }
  if (state.cols !== undefined && state.cols !== null) {
    const savedCols = num(state, "cols");
    if (savedCols !== cols) throw new Error(`saved "cols" is ${savedCols} but "values" has ${cols} columns`);
  }
  let selected = { y: 0, x: 0 };
  const rawSelected = state.selected;
  if (rawSelected !== undefined && rawSelected !== null) {
    if (typeof rawSelected !== "object" || Array.isArray(rawSelected)) {
      throw new Error('"selected" must be a square {y, x}');
    }
    const sel = rawSelected as Json;
    const y = num(sel, "y");
    const x = num(sel, "x");
    if (!Number.isInteger(y) || y < 0 || y >= rows) throw new Error(`"selected.y" must be a row from 0 to ${rows - 1}`);
    if (!Number.isInteger(x) || x < 0 || x >= cols) throw new Error(`"selected.x" must be a column from 0 to ${cols - 1}`);
    selected = { y, x };
  }
  const { sums, counts } = sumsAndCounts(game);
  const sc = C.averageSumCount(game, selected.y, selected.x) as { sum: number; count: number };
  const counted = (C.cellsInAverage(game, selected.y, selected.x) as [number, number][]).map(([cy, cx]) => ({
    y: cy,
    x: cx,
    value: game.values[cy][cx],
  }));
  const onRowEdge = selected.y === 0 || selected.y === rows - 1;
  const onColEdge = selected.x === 0 || selected.x === cols - 1;
  const kind = onRowEdge && onColEdge ? "corner" : onRowEdge || onColEdge ? "edge" : "middle";
  const allSquaresEqual = game.values.every((row: number[]) => row.every((v: number) => v === game.values[0][0]));
  const neighbourhood = eight ? "the 8 squares around it" : "the 4 squares up, down, left and right of it";
  const self = included ? ", with itself included" : ", itself not included";
  return {
    // The page's saved fields, with the same names.
    stateVersion,
    rows,
    cols,
    max,
    eight,
    included,
    values: game.values,
    selected,
    // What the core adds.
    averages: C.averages(game),
    sums,
    counts,
    selectedDetail: {
      y: selected.y,
      x: selected.x,
      value: game.values[selected.y][selected.x],
      kind,
      sum: sc.sum,
      count: sc.count,
      average: C.averageText(game, selected.y, selected.x),
      counted,
    },
    allSquaresEqual,
    note:
      `Row ${selected.y + 1}, column ${selected.x + 1} is ${game.values[selected.y][selected.x]}. ` +
      `Averaging ${neighbourhood}${self}: ${sc.sum} over ${sc.count} squares is ${C.formatRational(sc.sum, sc.count)}. ` +
      `Squares outside the grid are not counted, so a corner counts fewer squares than a middle square.` +
      (allSquaresEqual ? ` Every square holds the same number, so every average is that number.` : ""),
  };
}
