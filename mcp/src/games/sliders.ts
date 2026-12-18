/*
 * run_game_logic actions and saved-position reader for Slider Puzzles (sliders).
 * The core lives in sliders/ and is copied into src/generated/cores/ at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["sliders"].SlidersCore;

export function actions(): GameActions {
  return {
    inspect: {
      describe: "Inspect a slider-puzzle permutation: its cycle decomposition, parity (even/odd), and whether it is solved.",
      args: '{ "grid": [2,1,3,4,5,6,7,8,9] }',
      run: (args) => {
        const C = core();
        const grid = Array.isArray(args.grid) ? args.grid.map(Number) : C.solvedGrid(3);
        return {
          solved: C.isSolved(grid),
          parity: C.parity(grid),
          cycles: C.toCyclesString(grid),
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const n = typeof state.n === "number" ? C.clampN(state.n) : C.DEFAULT_N;
  const surface = C.normalizeSurface(state.surface);
  const grid = Array.isArray(state.grid) ? state.grid.map(Number) : C.solvedGrid(n);
  return {
    n,
    surface,
    moves: state.moves ?? 0,
    shuffled: Boolean(state.shuffled),
    solved: C.isSolved(grid),
    parity: C.parity(grid),
    cycles: C.toCyclesString(grid),
    won: Boolean(state.won),
    finished: Boolean(state.won),
  };
}
