/*
 * run_game_logic actions and saved-position reader for Family Statistics.
 *
 * Both call the page's real core (family-statistics/family-statistics-core.js,
 * copied into src/generated/cores/ at build time as
 * cores["family-statistics"]). A position is plain data: rows[n][b] is how
 * many families so far have n children, b of them boys, and `last` is the
 * newest family. A family of b boys and g girls gives its boys b*g sisters in
 * all and its girls g*(g-1). See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Family { b: number; g: number; }
interface State { rows: number[][]; last: Family; }
interface Totals {
  families: number; children: number; boys: number; girls: number;
  boySisters: number; girlSisters: number; sizes: number[];
}
interface Averages {
  children: number; boys: number; girls: number;
  sistersPerBoy: number; sistersPerGirl: number;
}

interface CoreType {
  SIZE_CUM: number[]; MAX_CHILDREN: number; BATCHES: number[]; DONE_AT: number;
  start(): State;
  run(state: State, count: number, rand?: () => number): State | null;
  totals(state: State): Totals;
  averages(state: State): Averages;
  format3(x: number): string;
  result(state: State): string | null;
}

/* Cast through Record so this typechecks before and after the registry has
   the entry. */
const core = (): CoreType => {
  const entry = (cores as unknown as Record<string, { FamilyStatisticsCore: CoreType } | undefined>)["family-statistics"];
  if (!entry?.FamilyStatisticsCore) {
    throw new Error('the generated cores have no "family-statistics" entry: add it to scripts/build-index.mjs and rebuild');
  }
  return entry.FamilyStatisticsCore;
};

/** The largest family size the "exact" action lists birth orders for. */
const MAX_EXACT = 20;
/** Far more families than a player can add; keeps every total an exact integer. */
const MAX_CELL = 1e12;

/** A small seeded generator (mulberry32), so a simulation can be repeated. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function binomial(n: number, k: number): number {
  let c = 1;
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
  return Math.round(c);
}

/** The totals and averages of a table, with null where there is nobody to average over. */
function summary(C: CoreType, state: State) {
  const t = C.totals(state);
  const a = C.averages(state);
  return {
    families: t.families,
    children: t.children,
    boys: t.boys,
    girls: t.girls,
    familiesBySize: t.sizes,
    boysSistersInAll: t.boySisters,
    girlsSistersInAll: t.girlSisters,
    childrenPerFamily: t.families ? a.children : null,
    sistersPerBoy: t.boys ? a.sistersPerBoy : null,
    sistersPerGirl: t.girls ? a.sistersPerGirl : null,
    boyMinusGirl: t.boys && t.girls ? a.sistersPerBoy - a.sistersPerGirl : null,
    shownOnPage: {
      childrenPerFamily: C.format3(a.children),
      boysPerFamily: C.format3(a.boys),
      girlsPerFamily: C.format3(a.girls),
      sistersPerBoy: C.format3(a.sistersPerBoy),
      sistersPerGirl: C.format3(a.sistersPerGirl),
    },
  };
}

export function actions(): GameActions {
  return {
    simulate: {
      describe:
        "Add random families to an empty table with the page's own core: `families` is one of the page's buttons (1, 10, 100, 1000 or 10000), and `seed` (default 1) makes the run repeatable. Returns the table and the average sisters per boy and per girl; try several seeds to see how far apart small samples can be.",
      args: '{ "families": 1000, "seed": 1 }',
      run: (args) => {
        const C = core();
        const families = num(args, "families", 1000);
        const seed = num(args, "seed", 1);
        if (!Number.isSafeInteger(seed) || seed < 0) {
          throw new Error(`argument "seed" must be a whole number, 0 or more, got ${JSON.stringify(args.seed)}`);
        }
        const state = C.run(C.start(), families, seeded(seed));
        if (!state) {
          throw new Error(`argument "families" must be one of ${C.BATCHES.join(", ")}, got ${JSON.stringify(args.families)}`);
        }
        return { seed, rows: state.rows, last: state.last, ...summary(C, state), result: C.result(state) };
      },
    },

    exact: {
      describe:
        `No chance involved. With "children" (0 to ${MAX_EXACT}), counts every equally likely birth order of that many children. Without it, gives the long-run figures for the page's own mix of family sizes (0 to 5 children). Gives the answer to the puzzle, so let the learner guess first.`,
      args: '{ "children": 3 }',
      run: (args) => {
        const C = core();
        if (args.children !== undefined && args.children !== null) {
          const n = num(args, "children");
          if (!Number.isInteger(n) || n < 0 || n > MAX_EXACT) {
            throw new Error(`argument "children" must be a whole number from 0 to ${MAX_EXACT}, got ${JSON.stringify(args.children)}`);
          }
          // One row of the table: how many of the 2^n birth orders have b boys.
          const rows: number[][] = Array.from({ length: n }, () => []);
          rows.push(Array.from({ length: n + 1 }, (_, b) => binomial(n, b)));
          const t = C.totals({ rows, last: { b: 0, g: 0 } });
          return {
            children: n,
            birthOrders: t.families,
            birthOrdersByNumberOfBoys: rows[n],
            boys: t.boys,
            girls: t.girls,
            boysSistersInAll: t.boySisters,
            girlsSistersInAll: t.girlSisters,
            sistersPerBoy: t.boys ? t.boySisters / t.boys : null,
            sistersPerGirl: t.girls ? t.girlSisters / t.girls : null,
          };
        }
        // The expected table: each cell is the chance of that family.
        const total = C.SIZE_CUM[C.MAX_CHILDREN];
        const chances = C.SIZE_CUM.map((c, n) => (c - (n ? C.SIZE_CUM[n - 1] : 0)) / total);
        const rows = chances.map((p, n) => Array.from({ length: n + 1 }, (_, b) => (p * binomial(n, b)) / 2 ** n));
        const a = C.averages({ rows, last: { b: 0, g: 0 } });
        return {
          chanceOfEachFamilySize: chances,
          childrenPerFamily: a.children,
          boysPerFamily: a.boys,
          girlsPerFamily: a.girls,
          sistersPerBoy: a.sistersPerBoy,
          sistersPerGirl: a.sistersPerGirl,
          note: "Each child is a boy or a girl on a fair coin, whatever the family size. The two sister averages are both 65/94.",
        };
      },
    },
  };
}

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function count(v: unknown, where: string): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > MAX_CELL) {
    throw new Error(`saved Family Statistics position: ${where} must be a whole number, 0 or more, got ${JSON.stringify(v)}`);
  }
  return v;
}

function savedState(C: CoreType, state: Json): State {
  const sizes = C.MAX_CHILDREN + 1;
  const raw = state.rows;
  if (!Array.isArray(raw) || raw.length !== sizes) {
    throw new Error(`saved Family Statistics position: "rows" must be a list of ${sizes} rows, one for each family size 0 to ${C.MAX_CHILDREN}`);
  }
  const rows = raw.map((row: unknown, n) => {
    if (!Array.isArray(row) || row.length !== n + 1) {
      throw new Error(`saved Family Statistics position: rows[${n}] must hold ${n + 1} counts (0 to ${n} boys), got ${JSON.stringify(row)}`);
    }
    return row.map((v: unknown, b) => count(v, `rows[${n}][${b}]`));
  });
  if (!isPlain(state.last)) {
    throw new Error('saved Family Statistics position: "last" must be the newest family, {b, g}');
  }
  const last = { b: count(state.last.b, "last.b"), g: count(state.last.g, "last.g") };
  const n = last.b + last.g;
  if (n > C.MAX_CHILDREN) {
    throw new Error(`saved Family Statistics position: "last" has ${n} children, more than ${C.MAX_CHILDREN}`);
  }
  const empty = rows.every((row) => row.every((v) => v === 0));
  if (empty ? n !== 0 : rows[n][last.b] === 0) {
    throw new Error(`saved Family Statistics position: "last" (${last.b} boys, ${last.g} girls) is not among the families counted in "rows"`);
  }
  return { rows, last };
}

/** What the core says about the table the page saved with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Family Statistics state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error('saved Family Statistics position must be an object with "rows" and "last"');
  const C = core();
  const s = savedState(C, state);
  const sum = summary(C, s);
  const result = C.result(s);

  return {
    rows: s.rows,
    last: s.last,
    ...sum,
    result,
    finished: result === "done",
    familiesStillNeeded: Math.max(0, C.DONE_AT - sum.families),
    note:
      (sum.families === 0
        ? "No families have been added yet. Ask for a guess first: who has more sisters on average, a boy or a girl? "
        : "These are random families, so the two sister averages are a sample: a difference between them is not by itself evidence that one sex has more sisters. ") +
      `rows[n][b] counts the families with n children, b of them boys. The experiment counts as done at ${C.DONE_AT} families; nothing is won or lost.`,
  };
}
