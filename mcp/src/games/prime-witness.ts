/*
 * run_game_logic actions and saved-position reader for Prime or Impostor?
 * (RSA Cryptography path). The core lives in prime-witness/ and is copied into
 * src/generated/cores/ at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["prime-witness"].PrimeWitnessCore;

function intArg(v: unknown, name: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return n;
}

export function actions(): GameActions {
  return {
    test: {
      describe: "Run both the Fermat witness test and the strong square-root (Miller-Rabin) witness test on candidate n with base a.",
      args: '{ "n": 561, "a": 2 }',
      run: (args) => {
        const C = core();
        const n = intArg(args.n, "n", 3, 1_000_000);
        const a = intArg(args.a, "a", 2, n - 1);
        return {
          n, a,
          kind: C.classifyKind(n),
          isPrime: C.isPrime(n),
          isCarmichael: C.isCarmichael(n),
          factors: C.factorize(n),
          fermat: C.fermatTest(n, a),
          strong: C.strongTest(n, a),
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const candidate = typeof state.candidate === "number" ? state.candidate : 97;
  const status = typeof state.status === "string" ? state.status : "playing";
  return {
    mode: state.mode ?? "standard",
    batchIndex: state.batchIndex ?? 0,
    selected: state.selected ?? 0,
    candidate,
    candidateKind: C.classifyKind(candidate),
    candidateIsPrime: C.isPrime(candidate),
    candidateIsCarmichael: C.isCarmichael(candidate),
    solved: state.solved ?? 0,
    mistakes: state.mistakes ?? 0,
    status,
    finished: status === "win" || status === "lose",
  };
}
