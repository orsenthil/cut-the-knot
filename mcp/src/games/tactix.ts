/*
 * run_game_logic actions and saved-position reader for TacTix.
 * The core lives in tactix/ and is copied into src/generated/cores/ at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["tactix"].TactixCore;

function intArg(v: unknown, name: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return n;
}

export function actions(): GameActions {
  return {
    evaluate: {
      describe: "Classify a 4x4 TacTix board bitmask (0..65535) as a winning (N) or losing (P) position in misere or normal mode, and count winning moves.",
      args: '{ "mask": 65535, "mode": "misere" }',
      run: (args) => {
        const C = core();
        const mask = intArg(args.mask, "mask", 0, C.FULL_MASK);
        const mode = args.mode === C.MODE_NORMAL ? C.MODE_NORMAL : C.MODE_MISERE;
        const winMoves = C.winningMoves(mask, mode);
        return {
          mask,
          mode,
          countersLeft: C.popcount(mask),
          winning: C.isWinning(mask, mode),
          winningMoveCount: winMoves.length,
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const mask = typeof state.mask === "number" ? state.mask : C.FULL_MASK;
  const mode = state.mode === C.MODE_NORMAL ? C.MODE_NORMAL : C.MODE_MISERE;
  const winner = typeof state.winner === "number" ? state.winner : 0;
  return {
    mask,
    mode,
    level: state.level ?? C.LEVEL_EXPERT,
    countersLeft: C.popcount(mask),
    toMoveWins: C.isWinning(mask, mode),
    legalMoveCount: C.legalMoves(mask).length,
    moves: state.moves ?? 0,
    winner,
    finished: winner !== 0,
  };
}
