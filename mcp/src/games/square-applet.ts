/*
 * run_game_logic actions and saved-position reader for Triangular Numbers in
 * a Square (the applet Square). The core lives in square-applet/ and is
 * copied into src/generated/cores/ at build time as cores["square-applet"].
 *
 * The picture is an N by N grid of dots, N cycling 3..9. The anti-diagonal
 * splits it into two staircases: the upper has rows of N, N-1, ..., 1 dots,
 * T(N) = N(N+1)/2, and the lower has T(N-1) = N(N-1)/2. Counting the square
 * both ways gives T(N-1) + T(N) = N^2, the applet's proof without words. Each
 * click moves to the next N and swaps which staircase is highlighted.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import type { GameActions, Json } from "./_shared.js";

interface SquareAppletState { n: number; whichUp: boolean; }
interface StaircaseCounts { upper: number; lower: number; total: number; }

interface SquareAppletCoreType {
  MIN_N: number;
  MAX_N: number;
  start(): SquareAppletState;
  next(state: SquareAppletState): SquareAppletState;
  counts(n: number): StaircaseCounts;
  highlighted(state: SquareAppletState): "upper" | "lower";
  describe(state: SquareAppletState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): SquareAppletCoreType => {
  const entry = (cores as unknown as Record<string, { SquareAppletCore: SquareAppletCoreType } | undefined>)["square-applet"];
  if (!entry?.SquareAppletCore) {
    throw new Error(
      'the generated cores have no "square-applet" entry yet: add ' +
      '"square-applet/square-applet-core.js": ["SquareAppletCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.SquareAppletCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const nInRange = (C: SquareAppletCoreType, v: unknown): number => {
  const n = Number(v);
  if (!Number.isInteger(n) || n < C.MIN_N || n > C.MAX_N) {
    throw new Error(`argument "n" must be a whole number from ${C.MIN_N} to ${C.MAX_N}, got ${JSON.stringify(v)}`);
  }
  return n;
};

const flag = (v: unknown, key: string): boolean => {
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
};

/** The picture the core computes from a position. */
function summary(C: SquareAppletCoreType, s: SquareAppletState): Json {
  const c = C.counts(s.n);
  const highlighted = C.highlighted(s);
  const other = highlighted === "upper" ? "lower" : "upper";
  return {
    n: s.n,
    whichUp: s.whichUp,
    highlightedStaircase: highlighted,
    counts: { upper: c.upper, lower: c.lower, total: c.total },
    identity: `T(${s.n - 1}) + T(${s.n}) = ${c.lower} + ${c.upper} = ${c.total} = ${s.n}²`,
    identityHolds: c.lower + c.upper === c.total,
    dotsPerColour: { highlighted: c[highlighted], plain: c[other] },
    status: C.describe(s),
  };
}

export function actions(): GameActions {
  return {
    staircases: {
      describe:
        "Count the dots of an N by N square split along its anti-diagonal: the upper staircase has T(N) = N(N+1)/2 dots and the lower T(N-1) = N(N-1)/2, and the two always add up to N². Give n from 3 to 9, or omit it for every N the applet can show.",
      args: '{ "n": 7 }',
      run: (args) => {
        const C = core();
        if (args["n"] === undefined || args["n"] === null) {
          return {
            rows: Array.from({ length: C.MAX_N - C.MIN_N + 1 }, (_, i) => {
              const n = C.MIN_N + i;
              const c = C.counts(n);
              return { n, upper: c.upper, lower: c.lower, total: c.total };
            }),
            note: "Each row is T(n) + T(n-1) = n²: two consecutive triangular numbers make a square.",
          };
        }
        const n = nInRange(C, args["n"]);
        const c = C.counts(n);
        return {
          n,
          upper: c.upper,
          lower: c.lower,
          total: c.total,
          identity: `T(${n - 1}) + T(${n}) = ${c.lower} + ${c.upper} = ${c.total} = ${n}²`,
          identityHolds: c.upper + c.lower === c.total,
          note: "The upper staircase is the anti-diagonal and above it; the lower staircase is everything below.",
        };
      },
    },

    advance: {
      describe:
        "Advance the applet one click: N cycles 3, 4, ..., 9 and back to 3, and the special colour swaps to the other staircase. Give the current n (3 to 9) and whichUp (true when the lower staircase is highlighted); both default to the opening position N = 6 with the upper staircase highlighted.",
      args: '{ "n": 7, "whichUp": true }',
      run: (args) => {
        const C = core();
        const opening = C.start();
        const before: SquareAppletState = {
          n: args["n"] === undefined || args["n"] === null ? opening.n : nInRange(C, args["n"]),
          whichUp: args["whichUp"] === undefined || args["whichUp"] === null ? opening.whichUp : flag(args["whichUp"], "whichUp"),
        };
        const after = C.next(before);
        return {
          before: { n: before.n, whichUp: before.whichUp, highlighted: C.highlighted(before) },
          after: { n: after.n, whichUp: after.whichUp, highlighted: C.highlighted(after), counts: C.counts(after.n) },
          status: C.describe(after),
          note: "After N = 9 the next click returns to N = 3; the highlighted staircase swaps on every click.",
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Triangular Numbers in a Square state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Triangular Numbers in a Square position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Triangular Numbers in a Square position: ${why}`);
  };
  const n = Number(state.n);
  if (!Number.isInteger(n) || n < C.MIN_N || n > C.MAX_N) {
    bad(`"n" must be a whole number from ${C.MIN_N} to ${C.MAX_N}, got ${JSON.stringify(state.n)}`);
  }
  if (typeof state.whichUp !== "boolean") bad(`"whichUp" must be true or false, got ${JSON.stringify(state.whichUp)}`);
  const s: SquareAppletState = { n, whichUp: state.whichUp as boolean };
  return {
    valid: true,
    ...summary(C, s),
    result: null,
    finished: null,
    note:
      "An exploration with no win or loss (a demo): N cycles 3..9 and each click swaps which staircase is highlighted. " +
      "dotsPerColour counts the dots in the highlighted (special-colour) staircase and in the other one.",
  };
}
