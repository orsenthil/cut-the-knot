/*
 * run_game_logic actions and saved-position reader for Tiling a Triangulated
 * Hexagon (Romb3dPuzzle). The core lives in romb3d-puzzle/ and is copied into
 * src/generated/cores/ at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["romb3d-puzzle"].Romb3dPuzzleCore;

function intArg(v: unknown, name: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return n;
}

export function actions(): GameActions {
  return {
    summary: {
      describe: "Compute the triangle count, required rhombus count per orientation (N^2), and canonical tiling for a regular side-N hexagon.",
      args: '{ "n": 3 }',
      run: (args) => {
        const C = core();
        const n = intArg(args.n, "n", C.MIN_N, C.MAX_N);
        const grid = C.buildGrid(n);
        return {
          n,
          triangles: grid.triangles.length,
          totalRhombi: C.totalRhombi(n),
          eachOrientation: n * n,
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const n = typeof state.n === "number" ? C.clampN(state.n) : C.DEFAULT_N;
  const rhombi = Array.isArray(state.rhombi) ? state.rhombi : [];
  const s = { ...C.start(n), mode: state.mode ?? "sticks", colorThem: Boolean(state.colorThem), selected: state.selected ?? null, rhombi };
  const res = C.result(s);
  return {
    n,
    mode: s.mode,
    placed: rhombi.length,
    totalRhombi: C.totalRhombi(n),
    counts: C.counts(s),
    hasAnyMove: C.hasAnyMove(s),
    result: res,
    finished: res === "win" || res === "lose",
  };
}
