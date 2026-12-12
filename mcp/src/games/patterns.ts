/*
 * run_game_logic actions and saved-position reader for Dot Patterns.
 *
 * Everything is computed with the game's real core
 * (patterns/patterns-core.js, copied into src/generated/cores/ at build time as
 * cores["patterns"]). The board is a lattice of dots where each dot is the sum
 * of its two parents modulo N: in the triangle shape row i holds i + 1 dots and
 * is Pascal's triangle mod N, while the rectangle shape is a hexagonal lattice
 * whose rows alternate between `rows` and `rows - 1` dots, half a step apart.
 * Only the top row can be edited (a click cycles a dot through 0, 1, ..., N-1),
 * rows run from 5 to 50 and the modulus from 2 to 10. A parent just outside
 * the board counts as 0, which is why the right end of every other rectangle
 * row has one visible parent; "Skip zeros" hides zero dots and "Multiples"
 * swaps which residues are filled. The saved position is the options plus the
 * top row (the core's position()), so every row below is recomputed here.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Shape = "rectangle" | "triangle";
type FirstRow = "single" | "random" | "all";

interface PatternsOptions {
  modulo: number;
  rows: number;
  shape: Shape;
  first: FirstRow;
  digits: boolean;
  multiples: boolean;
  skipZeros: boolean;
}

interface PatternsState extends PatternsOptions {
  chips: number[][];
  stack: number[];
}

interface LatticeCell {
  row: number;
  col: number;
  value: number;
  x: number;
  y: number;
}

interface PatternsDisplay {
  kind: string;
  text: string | null;
  colour: number | null;
  fill: string | null;
}

interface PatternsCoreType {
  MIN_MODULO: number;
  MAX_MODULO: number;
  MIN_ROWS: number;
  MAX_ROWS: number;
  DEFAULT_ROWS: number;
  DEFAULT_MODULO: number;
  SHAPES: readonly Shape[];
  FIRST_ROW: readonly FirstRow[];
  create(opts?: Partial<PatternsOptions>, random?: () => number): PatternsState;
  refill(state: PatternsState): void;
  click(state: PatternsState, col: number): PatternsState;
  topCount(state: PatternsState): number;
  cells(state: PatternsState): LatticeCell[];
  extent(state: PatternsState): { width: number; height: number };
  display(state: PatternsState, value: number): PatternsDisplay;
  hidden(state: PatternsState, value: number): boolean;
  rowNumbers(state: PatternsState): boolean;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): PatternsCoreType => {
  const entry = (cores as unknown as Record<string, { PatternsCore: PatternsCoreType } | undefined>)["patterns"];
  if (!entry?.PatternsCore) {
    throw new Error(
      'the generated cores have no "patterns" entry yet: add ' +
      '"patterns/patterns-core.js": ["PatternsCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.PatternsCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A whole-number argument in [lo, hi], or the fallback when it is absent. */
function whole(args: Json, key: string, lo: number, hi: number, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = num(args, key);
  if (!Number.isInteger(n) || n < lo || n > hi) {
    throw new Error(`argument "${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
  }
  return n;
}

function flag(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function choice<T extends string>(args: Json, key: string, allowed: readonly T[], fallback: T): T {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "string" || !allowed.includes(v as T)) {
    throw new Error(`argument "${key}" must be one of ${allowed.map((a) => JSON.stringify(a)).join(", ")}, got ${JSON.stringify(v)}`);
  }
  return v as T;
}

/** A small deterministic random for "first": "random", so an action always draws the same board. */
function seeded(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const NOTE =
  "Every dot is the sum of the two dots above it modulo N: in the rectangle shape a dot at x has parents at x - 1 and x + 1 " +
  "(rows are half a step apart), in the triangle shape column j has parents j - 1 and j of the row above. A parent outside " +
  "the board counts as 0, as the page's omitted nodes do. The top row is the only editable one; Undo takes clicks back. " +
  "Skip zeros hides zero dots (rectangle only) and Multiples fills only the zeros.";

/** The options read from arguments, with the core's own defaults and limits. */
function optionsFrom(C: PatternsCoreType, args: Json): PatternsOptions {
  return {
    modulo: whole(args, "modulo", C.MIN_MODULO, C.MAX_MODULO, C.DEFAULT_MODULO),
    rows: whole(args, "rows", C.MIN_ROWS, C.MAX_ROWS, C.DEFAULT_ROWS),
    shape: choice(args, "shape", C.SHAPES, "rectangle"),
    first: choice(args, "first", C.FIRST_ROW, "single"),
    digits: flag(args, "digits", false),
    multiples: flag(args, "multiples", false),
    skipZeros: flag(args, "skipZeros", false),
  };
}

/** A fresh board from arguments; "random" first rows use `seed` so the answer repeats. */
function boardFrom(C: PatternsCoreType, args: Json): PatternsState {
  return C.create(optionsFrom(C, args), seeded(whole(args, "seed", 1, 2147483647, 1)));
}

/** The two parents above a cell, with an off-screen one counted as 0. */
function parentsOf(cells: LatticeCell[], s: PatternsState, at: LatticeCell) {
  const above = cells.filter((c) => c.row === at.row - 1);
  const wanted = s.shape === "triangle" ? [at.col - 1, at.col] : [at.x - 1, at.x + 1];
  return wanted.map((x, i) => {
    const parent = above.find((c) => (s.shape === "triangle" ? c.col === x : c.x === x));
    return {
      side: i === 0 ? "left" : "right",
      x,
      onScreen: parent !== undefined,
      value: parent ? parent.value : 0,
    };
  });
}

/** The saved options plus what the core says about the dots. */
function summary(C: PatternsCoreType, s: PatternsState) {
  const all = C.cells(s);
  const counts = new Array<number>(s.modulo).fill(0);
  for (const cell of all) counts[cell.value]++;
  const rowValues = (row: number): number[] => all.filter((c) => c.row === row).map((c) => c.value);
  const sampleRows = [...new Set([0, 1, Math.floor((s.rows - 1) / 2), s.rows - 1])].sort((a, b) => a - b);
  return {
    shape: s.shape,
    modulo: s.modulo,
    rows: s.rows,
    first: s.first,
    digits: s.digits,
    multiples: s.multiples,
    skipZeros: s.skipZeros,
    topCount: C.topCount(s),
    top: s.chips[0].slice(0, C.topCount(s)),
    rowNumbers: C.rowNumbers(s),
    extent: C.extent(s),
    dots: all.length,
    nonzeroDots: all.length - counts[0],
    dotsByRemainder: counts,
    sampleRows: sampleRows.map((row) => {
      const values = rowValues(row);
      return { row, length: values.length, firstValues: values.slice(0, 10) };
    }),
  };
}

export function actions(): GameActions {
  return {
    board: {
      describe:
        "Build the whole dot pattern for a `shape` (rectangle or triangle), `modulo` and number of `rows`, optionally choosing the first row (`single`, `random` or `all`) and the drawing options. Returns the top row, the dot count of every remainder, the board's extent and a few rows of the lattice.",
      args: '{ "shape": "rectangle", "modulo": 3, "rows": 9 }',
      run: (args) => {
        const C = core();
        const s = boardFrom(C, args);
        return {
          ...summary(C, s),
          note: `The triangle is Pascal's triangle mod N; the rectangle is the same rule on a hexagonal lattice. ${NOTE}`,
        };
      },
    },

    cell: {
      describe:
        "Read one dot: give its `row` and `col` (col counted from 0 inside that row) for the chosen `shape`, `modulo` and `rows`. Returns the dot's remainder, how the page would draw it (digit or dot, colour, fill), whether Skip zeros would hide it, and its two parents above with their remainders, an off-screen parent counting as 0.",
      args: '{ "row": 4, "col": 2, "shape": "rectangle", "modulo": 3, "rows": 9 }',
      run: (args) => {
        const C = core();
        const s = boardFrom(C, args);
        const row = whole(args, "row", 0, s.rows - 1);
        const width = s.shape === "triangle" ? row + 1 : s.rows - (row % 2);
        const col = whole(args, "col", 0, width - 1);
        const cells = C.cells(s);
        const at = cells.find((c) => c.row === row && c.col === col);
        if (!at) throw new Error(`the core drew no dot at row ${row}, col ${col}`);
        const parents = row === 0 ? [] : parentsOf(cells, s, at);
        return {
          shape: s.shape,
          modulo: s.modulo,
          at: { row, col, x: at.x, y: at.y, value: at.value },
          display: C.display(s, at.value),
          hiddenBySkipZeros: C.hidden(s, at.value),
          parents,
          sumOfParentsModulo:
            parents.length === 2 ? (parents[0].value + parents[1].value) % s.modulo : null,
          note: NOTE,
        };
      },
    },

    top_dot: {
      describe:
        "Click a dot of the top row `times` times (each click adds 1 modulo N and the core recomputes every row below) and get the top row before and after, the value it lands on, the undo depth, and the first rows of the picture. In the triangle the top row has a single clickable dot.",
      args: '{ "col": 5, "times": 1, "modulo": 2, "rows": 11 }',
      run: (args) => {
        const C = core();
        const start = boardFrom(C, args);
        const col = whole(args, "col", 0, C.topCount(start) - 1);
        const times = whole(args, "times", 1, 100, 1);
        const topRow = (s: PatternsState) => s.chips[0].slice(0, C.topCount(s));
        const before = { top: topRow(start), value: start.chips[0][col] };
        let s = start;
        for (let i = 0; i < times; i++) s = C.click(s, col);
        const rowsShown = [0, 1, 2].filter((row) => row < s.rows).map((row) => ({
          row,
          values: C.cells(s).filter((c) => c.row === row).map((c) => c.value),
        }));
        return {
          col,
          times,
          before,
          after: { top: topRow(s), value: s.chips[0][col], undoDepth: s.stack.length },
          rowsShown,
          note: `A click cycles the dot 0, 1, ..., ${s.modulo - 1}, 0. ${NOTE}`,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Dot Patterns state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Dot Patterns position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Dot Patterns position: ${why}`);
  };
  const wholeField = (key: string, lo: number, hi: number): number => {
    const v = state[key];
    if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
      bad(`"${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
    }
    return v as number;
  };
  const flagField = (key: string): boolean => {
    const v = state[key];
    if (typeof v !== "boolean") bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
    return v as boolean;
  };
  const modulo = wholeField("modulo", C.MIN_MODULO, C.MAX_MODULO);
  const rows = wholeField("rows", C.MIN_ROWS, C.MAX_ROWS);
  const shapeValue = state.shape;
  if (typeof shapeValue !== "string" || !C.SHAPES.includes(shapeValue as Shape)) {
    bad(`"shape" must be one of ${C.SHAPES.join(", ")}, got ${JSON.stringify(shapeValue)}`);
  }
  const shape = shapeValue as Shape;
  const firstValue = state.first;
  if (typeof firstValue !== "string" || !C.FIRST_ROW.includes(firstValue as FirstRow)) {
    bad(`"first" must be one of ${C.FIRST_ROW.join(", ")}, got ${JSON.stringify(firstValue)}`);
  }
  const first = firstValue as FirstRow;
  const digits = flagField("digits");
  const multiples = flagField("multiples");
  const skipZeros = flagField("skipZeros");
  const undo = state.undo;
  if (typeof undo !== "number" || !Number.isInteger(undo) || undo < 0) {
    bad(`"undo" must be a whole number of clicks, 0 or more, got ${JSON.stringify(undo)}`);
  }
  const topCount = shape === "triangle" ? 1 : rows;
  const top = state.top;
  if (!Array.isArray(top) || top.length !== topCount) {
    bad(`"top" must be an array of ${topCount} remainders (the clickable top row), got ${JSON.stringify(top)}`);
  }
  (top as unknown[]).forEach((v, i) => {
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v >= modulo) {
      bad(`"top[${i}]" must be a whole number from 0 to ${modulo - 1}, got ${JSON.stringify(v)}`);
    }
  });

  const s = C.create({ modulo, rows, shape, first, digits, multiples, skipZeros }, () => 0);
  s.chips[0] = s.chips[0].map((_, i) => (i < topCount ? (top as number[])[i] : 0));
  s.stack = [];
  C.refill(s);

  return {
    valid: true,
    ...summary(C, s),
    undo,
    result: null,
    finished: null,
    note:
      "A demo with nothing to win or lose. The saved position keeps only the options and the top row, so every row below " +
      "is recomputed by the core here; undo is how many clicks the page could take back, but the clicked columns are not saved. " +
      NOTE,
  };
}
