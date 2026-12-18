/*
 * run_game_logic actions and saved-position reader for Crack the Cipher
 * (RSA Cryptography path). The core lives in rsa-129-crack/ and is copied into
 * src/generated/cores/ at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["rsa-129-crack"].Rsa129CrackCore;

function intArg(v: unknown, name: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return n;
}

export function actions(): GameActions {
  return {
    gcd: {
      describe: "Compute gcd(a, b) to test whether two RSA moduli accidentally share a prime factor.",
      args: '{ "a": 4187, "b": 7031 }',
      run: (args) => {
        const C = core();
        const a = intArg(args.a, "a", 2, 100_000_000);
        const b = intArg(args.b, "b", 2, 100_000_000);
        const g = C.gcd(a, b);
        return { a, b, gcd: g, sharedFactor: g > 1 && g < a && g < b };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const level = (state.level === "shared" || state.level === "fermat" || state.level === "sieve" ? state.level : "shared") as "shared" | "fermat" | "sieve";
  const puzzleId = typeof state.puzzleId === "string" ? state.puzzleId : "shared-1";
  const outcome = state.outcome ?? null;
  const list = C.PUZZLES[level] ?? [];
  const puzzle = list.find((p: { id: string }) => p.id === puzzleId) ?? list[0] ?? null;
  return {
    level,
    puzzleId,
    puzzleLabel: puzzle?.label ?? null,
    strikes: state.strikes ?? 0,
    testedCount: state.testedCount ?? 0,
    outcome,
    finished: outcome === "win" || outcome === "lose",
  };
}
