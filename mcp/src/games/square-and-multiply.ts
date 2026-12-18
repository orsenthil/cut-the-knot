/*
 * run_game_logic actions and saved-position reader for Square and Multiply
 * (RSA Cryptography path). The core lives in square-and-multiply/ and is copied
 * into src/generated/cores/ at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["square-and-multiply"].SquareMultiplyCore;

function intArg(v: unknown, name: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return n;
}

export function actions(): GameActions {
  return {
    plan: {
      describe: "Compute M^e mod n and the optimal binary square-and-multiply move sequence.",
      args: '{ "M": 920, "e": 17, "n": 2773 }',
      run: (args) => {
        const C = core();
        const M = intArg(args.M, "M", 0, 1_000_000);
        const e = intArg(args.e, "e", 1, 100_000);
        const n = intArg(args.n, "n", 2, 1_000_000);
        return {
          M, e, n,
          binary: e.toString(2),
          result: C.modPow(M, e, n),
          par: C.optimalSteps(e),
          path: C.optimalPath(e),
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const M = typeof state.M === "number" ? state.M : 3;
  const e = typeof state.e === "number" ? state.e : 5;
  const n = typeof state.n === "number" ? state.n : 17;
  const k = typeof state.k === "number" ? state.k : 1;
  const val = typeof state.val === "number" ? state.val : M % n;
  const status = typeof state.status === "string" ? state.status : "playing";
  return {
    puzzleId: state.puzzleId ?? null,
    M, e, n,
    binaryTarget: e.toString(2),
    currentExponent: k,
    currentValue: val,
    targetValue: C.modPow(M, e, n),
    steps: state.steps ?? 0,
    par: C.optimalSteps(e),
    budget: state.budget ?? C.budgetFor(e),
    status,
    finished: status === "win" || status === "lose",
  };
}
