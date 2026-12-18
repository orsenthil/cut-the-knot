/*
 * run_game_logic actions and saved-position reader for Shuttle Puzzle Practice I
 * (ShuttlePuzzle). The core lives in shuttle-puzzle/ and is copied into
 * src/generated/cores/ at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["shuttle-puzzle"].ShuttlePuzzleCore;

export function actions(): GameActions {
  return {
    trace: {
      describe: "Trace the shuttle itinerary from a starting pole across a given list of bars.",
      args: '{ "n": 3, "startPole": 0, "bars": [{"a":0,"b":1,"h":30},{"a":1,"b":2,"h":80}] }',
      run: (args) => {
        const C = core();
        const n = typeof args.n === "number" ? C.clampN(args.n) : C.DEFAULT_N;
        const startPole = typeof args.startPole === "number" ? args.startPole : 0;
        const bars = Array.isArray(args.bars) ? args.bars : [];
        const s = { n, bars, startPole };
        const path = C.itinerary(s, startPole);
        return {
          n,
          startPole,
          endPole: path.to,
          steps: path.points.length,
          permutation: C.permutation(s),
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const n = typeof state.n === "number" ? C.clampN(state.n) : C.DEFAULT_N;
  const bars = Array.isArray(state.bars) ? state.bars : [];
  const startPole = typeof state.startPole === "number" ? state.startPole : 0;
  const targetPole = typeof state.targetPole === "number" ? state.targetPole : 1;
  const s = { n, bars, startPole };
  const path = C.itinerary(s, startPole);
  const verdict = state.verdict ?? null;
  return {
    n,
    maxShuttles: state.maxShuttles ?? C.DEFAULT_SHUTTLES,
    remaining: state.remaining ?? 0,
    startPole,
    targetPole,
    currentEndPole: path.to,
    barCount: bars.length,
    permutation: C.permutation(s),
    verdict,
    finished: verdict === "win" || verdict === "lose",
  };
}
