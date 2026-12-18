/*
 * run_game_logic actions and saved-position reader for The Prime Padlock
 * (RSA Cryptography path). The core lives in prime-padlock/ and is copied into
 * src/generated/cores/ at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["prime-padlock"].PrimePadlockCore;

function intArg(v: unknown, name: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return n;
}

export function actions(): GameActions {
  return {
    analyze: {
      describe: "Inspect a lock modulus n: whether it is prime, its smallest prime factor, its factor pair if composite, and the worst-case trial-division count up to sqrt(n).",
      args: '{ "n": 2773 }',
      run: (args) => {
        const C = core();
        const n = intArg(args.n, "n", 2, 10_000_000);
        const f = C.smallestFactor(n);
        return {
          n,
          isPrime: f === n,
          factors: f === n ? [n] : [f, n / f],
          sqrtBound: C.sqrtBound(n),
          worstCaseTrials: C.worstCaseTrials(n),
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const n = typeof state.n === "number" ? state.n : 77;
  const f = C.smallestFactor(n);
  const probes = Array.isArray(state.probes) ? state.probes : [];
  const status = typeof state.status === "string" ? state.status : "playing";
  return {
    mode: state.mode ?? "crack",
    tier: state.tier ?? "2-digit",
    n,
    factors: f === n ? [n] : [f, n / f],
    probesTried: probes.length,
    budget: state.budget ?? null,
    worstCaseTrials: C.worstCaseTrials(n),
    status,
    finished: status === "win" || status === "lose",
  };
}
