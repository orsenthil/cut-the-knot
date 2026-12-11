/*
 * run_game_logic actions and saved-position reader for Kardemsky
 * (Subtraction in a Rectangular Array).
 *
 * An N by M board of non-negative numbers; one step takes the same amount
 * from two neighbouring cells, and the board is cleared when every cell is
 * zero. Colour the board like a chessboard: a step always touches one dark
 * and one light square, so it removes the same amount from each and the
 * difference (dark total - light total) never changes. The applet deals
 * boards by adding weighted dominoes (plus one extra pair joining opposite
 * colours), so a new board starts with difference 0. That is necessary for
 * clearing but not sufficient: a board can be stuck - some cell is not zero
 * yet no two neighbours are both positive - with equal colour totals.
 *
 * Everything is computed with the game's real core
 * (kardemsky/kardemsky-core.js, copied into src/generated/cores/ at build
 * time as cores["kardemsky"]). The page saves plain data: n, m, d, fast,
 * values, selected and taken (the number of takes made, since the undo
 * history itself is not saved). See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pair = [number, number];

interface HistoryPair { a: Pair; b: Pair; va: number; vb: number; }

interface KState {
  n: number;
  m: number;
  d: number;
  fast: boolean;
  values: number[][];
  selected: Pair | null;
  pairs: HistoryPair[];
}

interface KardemskyCoreType {
  MIN_SIZE: number; MAX_SIZE: number; MIN_D: number; MAX_D: number; MAX_WEIGHT: number;
  start(options?: { n?: number; m?: number; d?: number; fast?: boolean }, rand?: () => number): KState;
  click(state: KState, i: number, j: number): KState;
  undo(state: KState): KState;
  finished(state: KState): "zero" | "stuck" | null;
  hasMove(values: number[][], i: number, j: number): boolean;
  isNeighbour(a: Pair, b: Pair): boolean;
  neighbours(n: number, m: number, i: number, j: number): Pair[];
  setTake(state: KState, d: number): KState;
  setFast(state: KState, fast: boolean): KState;
  resize(state: KState, n: number, m: number, rand?: () => number): KState;
  randomGrid(n: number, m: number, rand: () => number): number[][];
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): KardemskyCoreType => {
  const entry = (cores as unknown as Record<string, { KardemskyCore: KardemskyCoreType } | undefined>)["kardemsky"];
  if (!entry?.KardemskyCore) {
    throw new Error(
      'the generated cores have no "kardemsky" entry yet: add ' +
      '"kardemsky/kardemsky-core.js": ["KardemskyCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.KardemskyCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const INVARIANT_NOTE =
  "Dark and light are the two colours of a chessboard; a take removes the same amount from one of each, " +
  "so dark minus light never changes, and a dealt board starts at 0. A board is done when it is cleared " +
  "(every cell zero) or stuck (some cell is not zero but no two neighbours are both positive).";

function colourTotals(values: number[][]): { dark: number; light: number; difference: number } {
  let dark = 0;
  let light = 0;
  values.forEach((row, i) => row.forEach((v, j) => {
    if ((i + j) % 2 === 0) dark += v;
    else light += v;
  }));
  return { dark, light, difference: dark - light };
}

interface Take { a: Pair; b: Pair; amount: number; }

/** What the core and the invariant say about a board: totals, status, and every possible take. */
function boardSummary(C: KardemskyCoreType, s: KState) {
  const totals = colourTotals(s.values);
  const status = C.finished(s);
  const clean: KState = { ...s, selected: null, pairs: [] };
  const movable: Pair[] = [];
  const takes: Take[] = [];
  for (let i = 0; i < s.n; i++) {
    for (let j = 0; j < s.m; j++) {
      if (!C.hasMove(s.values, i, j)) continue;
      movable.push([i, j]);
      for (const [r, c] of C.neighbours(s.n, s.m, i, j)) {
        if (r < i || (r === i && c < j)) continue; // each neighbouring pair once
        if (s.values[r][c] <= 0) continue;
        const after = C.click(C.click(clean, i, j), r, c);
        takes.push({ a: [i, j], b: [r, c], amount: s.values[i][j] - after.values[i][j] });
      }
    }
  }
  return {
    n: s.n,
    m: s.m,
    d: s.d,
    fast: s.fast,
    values: s.values,
    total: s.values.reduce((t, row) => t + row.reduce((u, v) => u + v, 0), 0),
    colourTotals: totals,
    darkMinusLight: totals.difference,
    status,
    cleared: status === "zero",
    stuck: status === "stuck",
    result: status === null ? null : "done",
    finished: status !== null,
    movableCells: movable.length,
    movable,
    possibleTakes: takes.length,
    largestTake: takes.reduce((max, t) => Math.max(max, t.amount), 0),
    takes,
  };
}

function argValues(args: Json, key: string, C: KardemskyCoreType): number[][] {
  const v = args[key];
  if (!Array.isArray(v)) throw new Error(`argument "${key}" must be an array of rows of whole numbers`);
  const rows = v as unknown[];
  if (rows.length < C.MIN_SIZE || rows.length > C.MAX_SIZE) {
    throw new Error(`argument "${key}" must have ${C.MIN_SIZE} to ${C.MAX_SIZE} rows, got ${rows.length}`);
  }
  const values = rows.map((row, i) => {
    if (!Array.isArray(row)) throw new Error(`argument "${key}"[${i}] must be an array of whole numbers`);
    const cells = row as unknown[];
    if (cells.length < C.MIN_SIZE || cells.length > C.MAX_SIZE) {
      throw new Error(`argument "${key}"[${i}] must have ${C.MIN_SIZE} to ${C.MAX_SIZE} cells, got ${cells.length}`);
    }
    return cells.map((x, j) => {
      if (typeof x !== "number" || !Number.isSafeInteger(x) || x < 0) {
        throw new Error(`argument "${key}"[${i}][${j}] must be a whole number, 0 or more, got ${JSON.stringify(x)}`);
      }
      return x;
    });
  });
  const width = values[0].length;
  if (values.some((row) => row.length !== width)) throw new Error(`argument "${key}" must be rectangular`);
  return values;
}

function argInt(args: Json, key: string, lo: number, hi: number, fallback: number): number {
  const n = num(args, key, fallback);
  if (!Number.isInteger(n) || n < lo || n > hi) {
    throw new Error(`argument "${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

function flag(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function argPair(args: Json, key: string, n: number, m: number): Pair {
  const v = args[key];
  if (!Array.isArray(v) || v.length !== 2) {
    throw new Error(`argument "${key}" must be [row, column], got ${JSON.stringify(v)}`);
  }
  const [i, j] = v as unknown[];
  if (typeof i !== "number" || typeof j !== "number" || !Number.isInteger(i) || !Number.isInteger(j) ||
      i < 0 || i >= n || j < 0 || j >= m) {
    throw new Error(`argument "${key}" must be a cell of the ${n} by ${m} board as [row, column], got ${JSON.stringify(v)}`);
  }
  return [i, j] as Pair;
}

export function actions(): GameActions {
  return {
    describe_board: {
      describe:
        "Describe a Kardemsky board with the core: its size, the take amount D and speed flag, the dark and light square totals and their difference (the invariant), whether it is cleared, stuck or still playable, and every take possible between two neighbouring positive cells. A take removes min(D, both values) from the pair, or with speed subtraction as many whole D's as both cells allow.",
      args: '{ "values": [[10, 5, 3], [7, 6, 6], [3, 7, 3]], "d": 1, "fast": false }',
      run: (args) => {
        const C = core();
        const values = argValues(args, "values", C);
        const d = argInt(args, "d", C.MIN_D, C.MAX_D, 1);
        const fast = flag(args, "fast", false);
        const s: KState = { n: values.length, m: values[0].length, d, fast, values, selected: null, pairs: [] };
        return { ...boardSummary(C, s), note: INVARIANT_NOTE };
      },
    },

    take: {
      describe:
        "Take from two neighbouring positive cells on a Kardemsky board with the core, as two clicks (first `a`, then `b`), and return the board before and after, the amount removed from each cell, the colour totals on both sides and whether the board is finished. The colour difference must come out unchanged, which is the puzzle's invariant.",
      args: '{ "values": [[10, 5, 3], [7, 6, 6], [3, 7, 3]], "d": 1, "fast": false, "a": [0, 0], "b": [0, 1] }',
      run: (args) => {
        const C = core();
        const values = argValues(args, "values", C);
        const d = argInt(args, "d", C.MIN_D, C.MAX_D, 1);
        const fast = flag(args, "fast", false);
        const s: KState = { n: values.length, m: values[0].length, d, fast, values, selected: null, pairs: [] };
        const a = argPair(args, "a", s.n, s.m);
        const b = argPair(args, "b", s.n, s.m);
        if (!C.isNeighbour(a, b)) throw new Error(`cells ${JSON.stringify(a)} and ${JSON.stringify(b)} are not neighbours`);
        const va = s.values[a[0]][a[1]];
        const vb = s.values[b[0]][b[1]];
        if (va <= 0 || vb <= 0) {
          throw new Error(`both cells must be positive, got ${JSON.stringify(a)} = ${va} and ${JSON.stringify(b)} = ${vb}`);
        }
        const after = C.click(C.click(s, a[0], a[1]), b[0], b[1]);
        const removed = va - after.values[a[0]][a[1]];
        const beforeTotals = colourTotals(s.values);
        const afterTotals = colourTotals(after.values);
        const status = C.finished(after);
        return {
          board: { n: s.n, m: s.m, d, fast },
          pair: { a, b, before: [va, vb], removed },
          valuesBefore: s.values,
          valuesAfter: after.values,
          colourTotalsBefore: beforeTotals,
          colourTotalsAfter: afterTotals,
          differenceUnchanged: beforeTotals.difference === afterTotals.difference,
          statusAfter: status,
          resultAfter: status === null ? null : "done",
          finishedAfter: status !== null,
          note: INVARIANT_NOTE,
        };
      },
    },
  };
}

/** Rebuild the plain-data state the page saved, refusing anything the core could not have made. */
function savedState(C: KardemskyCoreType, state: Json): { state: KState; taken: number } {
  const bad = (why: string): never => {
    throw new Error(`saved Kardemsky position: ${why}`);
  };
  const int = (v: unknown, lo: number, hi: number, what: string): number => {
    if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
      bad(`${what} must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
    }
    return v as number;
  };
  const n = int(state.n, C.MIN_SIZE, C.MAX_SIZE, '"n"');
  const m = int(state.m, C.MIN_SIZE, C.MAX_SIZE, '"m"');
  const d = int(state.d, C.MIN_D, C.MAX_D, '"d"');
  const fast = state.fast;
  if (typeof fast !== "boolean") bad(`"fast" must be true or false, got ${JSON.stringify(fast)}`);
  const rawValues = state.values;
  if (!Array.isArray(rawValues) || rawValues.length !== n) {
    bad(`"values" must be ${n} rows of ${m} whole numbers, got ${JSON.stringify(rawValues)}`);
  }
  const values = (rawValues as unknown[]).map((row, i) => {
    if (!Array.isArray(row) || row.length !== m) {
      bad(`"values"[${i}] must be ${m} whole numbers, got ${JSON.stringify(row)}`);
    }
    return (row as unknown[]).map((v, j) => {
      if (typeof v !== "number" || !Number.isSafeInteger(v) || v < 0) {
        bad(`"values"[${i}][${j}] must be a whole number, 0 or more, got ${JSON.stringify(v)}`);
      }
      return v as number;
    });
  });
  const rawSelected = state.selected;
  let selected: Pair | null = null;
  if (rawSelected !== null) {
    if (!Array.isArray(rawSelected) || rawSelected.length !== 2) {
      bad(`"selected" must be null or [row, column], got ${JSON.stringify(rawSelected)}`);
    }
    const pair = (rawSelected as unknown[]).map((v) => {
      if (typeof v !== "number" || !Number.isInteger(v)) {
        bad(`"selected" must be null or a pair of whole numbers, got ${JSON.stringify(rawSelected)}`);
      }
      return v as number;
    });
    const [i, j] = pair;
    if (i < 0 || i >= n || j < 0 || j >= m) bad(`"selected" ${JSON.stringify(rawSelected)} is not on the board`);
    if (!(values[i][j] > 0)) bad(`"selected" ${JSON.stringify(rawSelected)} is not a positive cell`);
    if (!C.hasMove(values, i, j)) {
      bad(`"selected" ${JSON.stringify(rawSelected)} has no positive neighbour, so the page could not have picked it`);
    }
    selected = [i, j];
  }
  const taken = int(state.taken, 0, Number.MAX_SAFE_INTEGER, '"taken"');
  return { state: { n, m, d, fast: fast as boolean, values, selected, pairs: [] }, taken };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Kardemsky state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Kardemsky position must be an object with n, m, d, fast, values, selected and taken");
  }
  const C = core();
  const saved = savedState(C, state);
  const s = saved.state;
  return {
    valid: true,
    ...boardSummary(C, s),
    selected: s.selected,
    movesTaken: saved.taken,
    note: INVARIANT_NOTE + " The page saves only how many takes have been made, not the pairs, so the put-back history is not part of the position.",
  };
}
