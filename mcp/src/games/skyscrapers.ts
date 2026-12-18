/*
 * run_game_logic actions and saved-position reader for Skyscrapers.
 * The core lives in skyscrapers/ and is copied into src/generated/cores/
 * at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["skyscrapers"].SkyscrapersCore;

export function actions(): GameActions {
  return {
    solve: {
      describe: "Solve a Skyscrapers puzzle from its top, bottom, left, and right visibility clues.",
      args: '{ "n": 4, "clues": { "top": [1,2,3,2], "bottom": [2,3,1,2], "left": [1,2,3,2], "right": [2,3,1,2] } }',
      run: (args) => {
        const C = core();
        const n = typeof args.n === "number" ? args.n : 4;
        const clues = args.clues;
        const sol = C.solve(n, clues);
        return { n, solvable: Boolean(sol), solution: sol };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const n = typeof state.n === "number" ? state.n : C.DEFAULT_N;
  const grid = Array.isArray(state.grid) ? state.grid : C.emptyGrid(n);
  const clues = state.clues ?? null;
  let filled = 0;
  for (const row of grid) {
    if (Array.isArray(row)) {
      for (const v of row) if (typeof v === "number" && v > 0) filled++;
    }
  }
  const ev = clues ? C.evaluate(grid, clues) : null;
  return {
    n,
    filled,
    totalCells: n * n,
    clues,
    showNumbers: Boolean(state.showNumbers),
    showSkyscrapers: Boolean(state.showSkyscrapers),
    complete: Boolean(ev?.complete),
    errorKind: ev?.errorKind ?? null,
    solved: Boolean(state.solved),
    finished: Boolean(state.solved),
  };
}
