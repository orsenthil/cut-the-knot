/*
 * run_game_logic actions and saved-position reader for Equivalent Fractions.
 *
 * The picture is sixteen rows: row d holds 0/d, 1/d, ..., d/d, and the
 * fraction p/d is drawn at x = origin + track * p/d, so every way of writing
 * the same value lands in one column. A narrow window (the applet's two guide
 * lines 8 pixels either side of the pointer, inset by 2) lights exactly the
 * fractions whose column falls inside it, which is why moving it slowly makes
 * 1/2 = 2/4 = 3/6 = ... light together.
 *
 * Everything is computed with the game's real core
 * (fractions/fractions-core.js, copied into src/generated/cores/ at build
 * time as cores["fractions"]): layout, selectedCells, summary, describe and
 * result, plus the reduction helpers reduce, key and same. The page saves
 * only the cursor, whether the guides are on, the values seen so far and
 * whether two equal fractions have ever been lit together; the board geometry
 * is not part of the saved position, so position() rebuilds with the core's
 * default board (the applet's own 640 by 450, 35 units per denominator).
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Frac { num: number; den: number; }

interface Cell { row: number; num: number; den: number; key: string; x: number; barY: number; }

interface Group { key: string; cells: Cell[]; }

interface Guide { x: number; y1: number; y2: number; }

interface Layout {
  n: number; width: number; height: number; cell: number;
  track: number; origin: number; rowH: number; rows: Cell[][];
}

interface Options { n?: number; width?: number; height?: number; cell?: number; }

interface State {
  n: number; width: number; height: number; cell: number;
  cursor: number; active: boolean; seen: string[]; matched: boolean; moves: number;
}

interface Summary {
  cursor: number; active: boolean; lit: Cell[];
  groups: Group[]; mixed: boolean; equalGroup: Group | null;
}

interface FractionsCoreType {
  N: number; CELL: number; WIDTH: number; HEIGHT: number; WW: number; INSET: number;
  gcd(a: number, b: number): number;
  reduce(p: number, q: number): Frac | null;
  key(p: number, q: number): string;
  add(a: Frac, b: Frac): Frac | null;
  mul(a: Frac, b: Frac): Frac | null;
  div(a: Frac, b: Frac): Frac | null;
  same(a: Frac, b: Frac): boolean;
  idiv(a: number, b: number): number;
  layout(state: State): Layout;
  selectedCells(state: State): Cell[];
  guides(state: State): Guide[];
  start(options?: Options): State;
  moveTo(state: State, x: number): State;
  setActive(state: State, on: boolean): State;
  summary(state: State): Summary;
  describe(state: State): string;
  result(state: State): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): FractionsCoreType => {
  const entry = (cores as unknown as Record<string, { FractionsCore: FractionsCoreType } | undefined>)["fractions"];
  if (!entry?.FractionsCore) {
    throw new Error(
      'the generated cores have no "fractions" entry yet: add ' +
      '"fractions/fractions-core.js": ["FractionsCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.FractionsCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const cellOut = (c: Cell) => ({ fraction: `${c.num}/${c.den}`, value: c.key, x: c.x });
const groupOut = (g: Group) => ({
  value: g.key,
  fractions: g.cells.map((c) => `${c.num}/${c.den}`),
  x: g.cells.length ? g.cells[0].x : null,
});
const boardOut = (s: State) => ({ rows: s.n, width: s.width, height: s.height, cell: s.cell });

/** What the core says about a position: the lit cells, their values and the line under the board. */
function summaryOut(C: FractionsCoreType, s: State) {
  const sum = C.summary(s);
  return {
    cursor: s.cursor,
    active: s.active,
    guides: C.guides(s).map((g) => g.x),
    lit: sum.lit.map(cellOut),
    litCount: sum.lit.length,
    groups: sum.groups.map(groupOut),
    mixed: sum.mixed,
    equalGroup: sum.equalGroup ? groupOut(sum.equalGroup) : null,
    describe: C.describe(s),
    result: C.result(s),
  };
}

/** The board options an action may set, checked rather than silently defaulted by the core. */
function boardOptions(args: Json): Options {
  const o: Options = {};
  if (args.n !== undefined) {
    const n = num(args, "n");
    if (!Number.isInteger(n) || n < 2 || n > 24) {
      throw new Error(`argument "n" must be a whole number of rows from 2 to 24, got ${JSON.stringify(args.n)}`);
    }
    o.n = n;
  }
  for (const key of ["width", "height", "cell"] as const) {
    if (args[key] === undefined) continue;
    const v = num(args, key);
    if (!(v > 0)) throw new Error(`argument "${key}" must be a positive number, got ${JSON.stringify(args[key])}`);
    o[key] = v;
  }
  return o;
}

export function actions(): GameActions {
  return {
    look: {
      describe:
        "Move the guide lines to x = `cursor` on a fresh picture and report what they light, grouped by value. Optional `n` (rows, 2 to 24), `width`, `height` and `cell` size the board as the core's start() does; on the default board a fraction p/d sits at x = 40 + 560 p/d, so equal fractions share a column and cursor 460 lights 3/4 = 6/8 = 9/12 = 12/16.",
      args: '{ "cursor": 460 }',
      run: (args) => {
        const C = core();
        const cursor = num(args, "cursor");
        const s = C.moveTo(C.start(boardOptions(args)), cursor);
        return { board: boardOut(s), ...summaryOut(C, s) };
      },
    },

    equivalent: {
      describe:
        "List every way the picture writes the same value as `num`/`den`: reduce it with the core, then scan all rows for cells with that value, giving each fraction and the x they share. `num` and `den` are whole numbers and `den` is not 0; 3 and 4 give 3/4 = 6/8 = 9/12 = 12/16.",
      args: '{ "num": 3, "den": 4 }',
      run: (args) => {
        const C = core();
        const p = num(args, "num");
        const q = num(args, "den");
        if (!Number.isInteger(p) || !Number.isInteger(q)) {
          throw new Error(`"num" and "den" must be whole numbers, got ${JSON.stringify([args.num, args.den])}`);
        }
        if (q === 0) throw new Error('"den" must not be 0');
        const reduced = C.reduce(p, q);
        if (!reduced) throw new Error(`cannot reduce ${p}/${q}`);
        const value = C.key(p, q);
        const cells: Cell[] = [];
        for (const row of C.layout(C.start()).rows) {
          for (const c of row) if (c.key === value) cells.push(c);
        }
        return {
          asked: `${p}/${q}`,
          value,
          reduced,
          count: cells.length,
          cells: cells.map(cellOut),
          x: cells.length ? cells[0].x : null,
          note:
            "Every cell with the same value sits at the same x, because p/d is placed p/d of the way along the strip; that is why one window can light them all.",
        };
      },
    },
  };
}

/** Rebuild the plain-data state the page saved, refusing anything the core could not have made. */
function savedState(C: FractionsCoreType, state: Json): State {
  const bad = (why: string): Error => new Error(`saved Fractions position: ${why}`);
  const board = C.start();
  const { cursor, active, seen, matched } = state;

  if (typeof cursor !== "number" || !Number.isInteger(cursor)) {
    throw bad(`"cursor" must be a whole number, got ${JSON.stringify(cursor)}`);
  }
  if (typeof active !== "boolean") throw bad(`"active" must be true or false, got ${JSON.stringify(active)}`);
  if (!Array.isArray(seen)) throw bad(`"seen" must be an array of reduced fraction keys, got ${JSON.stringify(seen)}`);
  const keys = (seen as unknown[]).map((v, i) => {
    if (typeof v !== "string") throw bad(`"seen"[${i}] must be a string like "1/2", got ${JSON.stringify(v)}`);
    const m = /^(-?\d+)\/(\d+)$/.exec(v);
    if (!m) throw bad(`"seen"[${i}] is not a fraction key like "1/2": ${JSON.stringify(v)}`);
    const p = Number(m[1]);
    const q = Number(m[2]);
    if (C.key(p, q) !== v) throw bad(`"seen"[${i}] (${v}) is not a fraction in lowest terms`);
    if (q < 1 || q > board.n || p < 0 || p > q) {
      throw bad(`"seen"[${i}] (${v}) is not a value that appears on the ${board.n}-row board`);
    }
    return v;
  });
  if (new Set(keys).size !== keys.length) throw bad('"seen" repeats a value');
  if (typeof matched !== "boolean") throw bad(`"matched" must be true or false, got ${JSON.stringify(matched)}`);
  if (matched && keys.length === 0) throw bad('"matched" is true but nothing was seen');

  return {
    ...board,
    cursor,
    active,
    seen: keys,
    matched,
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Fractions state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Fractions position must be an object with cursor, active, seen and matched");
  }
  const C = core();
  const s = savedState(C, state);
  const result = C.result(s);
  return {
    valid: true,
    board: boardOut(s),
    ...summaryOut(C, s),
    seen: s.seen,
    matched: s.matched,
    finished: result === "done",
    note:
      "This is a demo with nothing to win or lose: it counts as done once a window has lit two fractions of the same size, which sets matched. " +
      "The page saves only the cursor, active, seen and matched, not the board geometry, so the reading uses the core's default 16-row 640 by 450 board; " +
      "the guides are the applet's two lines at cursor ± 8 (cursor - WW and cursor + WW).",
  };
}
