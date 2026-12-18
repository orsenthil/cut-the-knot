/*
 * run_game_logic actions and saved-position reader for The Silver Dollar Game
 * (SilverDollar). The core lives in silver-dollar/ and is copied into
 * src/generated/cores/ at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["silver-dollar"].SilverDollarCore;

export function actions(): GameActions {
  return {
    analyze: {
      describe: "Compute Conway's alternating-gap Nim heaps, Nim-sum, and an optimal winning move (if any) for a Silver Dollar position.",
      args: '{ "positions": [4, 7, 11], "silver": 2, "grab": false }',
      run: (args) => {
        const C = core();
        const positions = Array.isArray(args.positions) ? args.positions.map(Number) : [4, 7, 11];
        const silver = typeof args.silver === "number" ? args.silver : positions.length - 1;
        const grab = Boolean(args.grab);
        const s = C.restore({ length: Math.max(25, ...positions) + 2, positions, silver, grab, turn: "you", over: false, winner: null, moves: 0 });
        return {
          positions: s.positions,
          silver: s.silver,
          grab: s.grab,
          heaps: C.heaps(s),
          nimSum: C.nimSum(s),
          winningMove: C.winningMove(s),
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const s = C.restore(state);
  return {
    length: s.length,
    positions: s.positions,
    silver: s.silver,
    grab: s.grab,
    turn: s.turn,
    heaps: C.heaps(s),
    nimSum: C.nimSum(s),
    legalMoveCount: C.legalMoves(s).length,
    moves: s.moves,
    winner: s.winner,
    finished: Boolean(s.over),
  };
}
