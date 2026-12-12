/*
 * run_game_logic actions and saved-position reader for NBottle Coloring.
 *
 * Everything is computed with the game's real core
 * (n-bottle-coloring/n-bottle-coloring-core.js, copied into src/generated/cores/
 * at build time as cores["n-bottle-coloring"]). Equal bottles stack in a rack
 * between two walls in 2N-1 alternating rows, each bottle resting in the hollow
 * above two below. Bowler's proof of the surprising fact that the top row comes
 * out level: with unit diameter, the stack behaves exactly when every two
 * adjacent bottom bottles are at most sqrt(3) apart, i.e. gap <= 2*sqrt(3)*r.
 * Coordinates are the page's board units: x to the right, y downwards, canvas
 * 400 x 300 (the core's WIDTH x HEIGHT). See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface NBState {
  n: number;
  percent: number;
  bottom: Pt[];
  showStatement: boolean;
  picked: number | null;
  explored: boolean;
}

interface Picture {
  width: number;
  height: number;
  n: number;
  m: number;
  percent: number;
  radius: number;
  p1: Pt;
  p2: Pt;
  rows: (Pt | null)[][];
}

type RowPair = [number, number];

interface Chain {
  joins: { x: number; y: number }[][];
  otherSides: number[][];
  bold: [RowPair, RowPair][];
  thin: [RowPair, RowPair][];
}

interface Shelf { y: number; count: number; }

interface NBottleColoringCoreType {
  WIDTH: number;
  HEIGHT: number;
  N_MIN: number;
  N_MAX: number;
  N_DEFAULT: number;
  P_MIN: number;
  P_MAX: number;
  P_DEFAULT: number;
  start(options?: { n?: number; percent?: number; showStatement?: boolean }): NBState;
  drag(s: NBState, index: number, x: number): NBState;
  pick(s: NBState, index: number | null): NBState;
  picture(s: NBState): Picture;
  chain(s: NBState): Chain | null;
  levels(row: Pt[], tol?: number): Shelf[];
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): NBottleColoringCoreType => {
  const entry = (cores as unknown as Record<string, { NBottleColoringCore: NBottleColoringCoreType } | undefined>)["n-bottle-coloring"];
  if (!entry?.NBottleColoringCore) {
    throw new Error(
      'the generated cores have no "n-bottle-coloring" entry yet: add ' +
      '"n-bottle-coloring/n-bottle-coloring-core.js": ["NBottleColoringCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.NBottleColoringCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });

/** Whole number in [lo, hi], or the fallback when the argument is absent. */
const int = (args: Json, key: string, lo: number, hi: number, fallback?: number): number => {
  const raw = args[key];
  if (raw === undefined || raw === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const v = Number(raw);
  if (!Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`argument "${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(raw)}`);
  }
  return v;
};

const note = (C: NBottleColoringCoreType): string =>
  `Board units: x to the right, y downwards, canvas ${C.WIDTH} x ${C.HEIGHT}. ` +
  "With N bottles on the floor the stack has 2N-1 rows, each bottle tangent to the two below it. " +
  "Bowler's condition for a well-behaved stack (unit diameter) is that adjacent bottom bottles be at most sqrt(3) apart, " +
  "i.e. widestGap <= 2*sqrt(3)*radius = bowlerLimit. topRowShelves groups the top row by height: one shelf means the top row is level.";

/** The chain of Bowler's proof for the picked second-row bottle, or null. */
function chainReport(C: NBottleColoringCoreType, s: NBState): Json | null {
  const ch = C.chain(s);
  if (!ch) return null;
  const m = 2 * s.n - 1;
  const rows = new Set<number>();
  for (const [a, b] of ch.bold) {
    rows.add(a[0]);
    rows.add(b[0]);
  }
  return {
    pickedSecondRowBottle: s.picked,
    boldSides: ch.bold.length,
    faintSides: ch.thin.length,
    rowsTouched: [...rows].sort((a, b) => a - b),
    reachesTopRow: ch.bold.some(([a]) => a[0] === m - 1),
  };
}

/** Everything the core can say about a rack, rounded for reading. */
function summary(C: NBottleColoringCoreType, s: NBState): Json {
  const pic = C.picture(s);
  const top = pic.rows[pic.m - 1].filter((p): p is Pt => p !== null);
  const shelves = C.levels(top, 1e-4).map((g) => ({ y: r3(g.y), count: g.count }));
  const gaps: number[] = [];
  for (let i = 1; i < s.bottom.length; i++) gaps.push(s.bottom[i].x - s.bottom[i - 1].x);
  const widest = gaps.length ? Math.max(...gaps) : 0;
  const limit = 2 * Math.sqrt(3) * pic.radius;
  const expected = (row: number): number => (row % 2 === 0 ? s.n : s.n - 1);
  const rowsComplete = pic.rows.every((row, i) => row.length === expected(i) && row.every((p) => p !== null));
  const overlapping = gaps
    .map((g, i) => (g < 2 * pic.radius - 1e-9 ? [i, i + 1] : null))
    .filter((pair): pair is number[] => pair !== null);
  return {
    n: s.n,
    percent: s.percent,
    rows: pic.m,
    radius: r3(pic.radius),
    walls: { left: r3(pic.p1.x), right: r3(pic.p2.x), floorY: r3(pic.p1.y) },
    bottom: s.bottom.map(pt),
    adjacentGaps: gaps.map(r3),
    widestGap: r3(widest),
    bowlerLimit: r3(limit),
    withinBowlerLimit: widest <= limit + 1e-9,
    overlappingPairs: overlapping,
    wallGaps: { left: r3(s.bottom[0].x - pic.p1.x), right: r3(pic.p2.x - s.bottom[s.n - 1].x) },
    rowsComplete,
    topRowShelves: shelves,
    topRowIsLevel: shelves.length === 1,
    showStatement: s.showStatement,
    picked: s.picked,
    chain: chainReport(C, s),
  };
}

export function actions(): GameActions {
  return {
    rack: {
      describe:
        "Describe the opening rack of `n` equal bottles (3 to 10) with the size slider at `percent` (0 to 100): the bottom row centres, their adjacent gaps against Bowler's sqrt(3) limit 2*sqrt(3)*radius, and the top row's shelves (one shelf means the top row is level). Board units: x to the right, y downwards.",
      args: '{ "n": 4, "percent": 50 }',
      run: (args) => {
        const C = core();
        const n = int(args, "n", C.N_MIN, C.N_MAX, C.N_DEFAULT);
        const percent = int(args, "percent", C.P_MIN, C.P_MAX, C.P_DEFAULT);
        return { ...summary(C, C.start({ n, percent })), note: note(C) };
      },
    },

    drag_bottle: {
      describe:
        "From the opening rack of `n` bottles at slider `percent`, drag bottom bottle `index` (1 to n-2, counting from the left) to board x; the core pushes its neighbours aside exactly as the page does. Returns the gaps, Bowler limit and top-row shelves before and after, plus any overlapping pairs.",
      args: '{ "n": 5, "percent": 0, "index": 1, "x": 180 }',
      run: (args) => {
        const C = core();
        const n = int(args, "n", C.N_MIN, C.N_MAX, C.N_DEFAULT);
        const percent = int(args, "percent", C.P_MIN, C.P_MAX, C.P_DEFAULT);
        const index = int(args, "index", 1, n - 2);
        const x = num(args, "x");
        const before = C.start({ n, percent });
        const after = C.drag(before, index, x);
        return {
          dragged: { index, toX: x },
          before: summary(C, before),
          after: summary(C, after),
          note: "A drag only moves the bottom row; the stack above is rebuilt from it. " + note(C),
        };
      },
    },

    pick_chain: {
      describe:
        "Click second-row bottle `index` (0 to n-2, counting from the left) in the opening rack of `n` bottles and follow the chain of Bowler's proof: how many bold rhombus sides and faint triangle bases the page would draw, which rows it touches, and whether it reaches the top row.",
      args: '{ "n": 4, "index": 1 }',
      run: (args) => {
        const C = core();
        const n = int(args, "n", C.N_MIN, C.N_MAX, C.N_DEFAULT);
        const index = int(args, "index", 0, n - 2);
        const s = C.pick(C.start({ n }), index);
        return {
          n,
          chain: chainReport(C, s),
          note: "Bold sides are sides of rhombi made of four touching bottles; faint sides are the other sides of those rhombi and the bases of isosceles triangles against the walls. " + note(C),
        };
      },
    },
  };
}

/** What the core says about a position the page saved with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported NBottle Coloring state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved NBottle Coloring position must be an object");
  const C = core();
  const bad = (why: string): Error => new Error(`saved NBottle Coloring position: ${why}`);

  const n = state.n;
  if (!finite(n) || !Number.isInteger(n) || n < C.N_MIN || n > C.N_MAX) {
    throw bad(`"n" must be a whole number from ${C.N_MIN} to ${C.N_MAX}, got ${JSON.stringify(n)}`);
  }
  const percent = state.percent;
  if (!finite(percent) || !Number.isInteger(percent) || percent < C.P_MIN || percent > C.P_MAX) {
    throw bad(`"percent" must be a whole number from ${C.P_MIN} to ${C.P_MAX}, got ${JSON.stringify(percent)}`);
  }
  const bottomRaw = state.bottom;
  if (!Array.isArray(bottomRaw) || bottomRaw.length !== n) {
    throw bad(`"bottom" must be an array of ${n} points, one per bottom bottle, got ${JSON.stringify(bottomRaw)}`);
  }
  const bottom: Pt[] = (bottomRaw as unknown[]).map((p, i) => {
    if (!isPlain(p) || !finite(p.x) || !finite(p.y)) {
      throw bad(`bottom[${i}] must be a point with finite x and y, got ${JSON.stringify(p)}`);
    }
    return { x: p.x, y: p.y };
  });
  const showStatement = state.showStatement;
  if (typeof showStatement !== "boolean") {
    throw bad(`"showStatement" must be true or false, got ${JSON.stringify(showStatement)}`);
  }
  const pickedRaw = state.picked;
  let picked: number | null = null;
  if (pickedRaw !== null) {
    if (!finite(pickedRaw) || !Number.isInteger(pickedRaw) || pickedRaw < 0 || pickedRaw > n - 2) {
      throw bad(`"picked" must be null or a second-row bottle from 0 to ${n - 2}, got ${JSON.stringify(pickedRaw)}`);
    }
    picked = pickedRaw;
  }

  const s: NBState = { n, percent, bottom, showStatement, picked, explored: false };
  return {
    valid: true,
    ...summary(C, s),
    result: null,
    finished: null,
    note: "An exploration with no win or loss, so there is no result to report. " + note(C),
  };
}
