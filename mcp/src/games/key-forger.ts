/*
 * run_game_logic actions and saved-position reader for Forge the Secret Key
 * (RSA Cryptography path). The core lives in key-forger/ and is copied into
 * src/generated/cores/ at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["key-forger"].KeyForgerCore;

function intArg(v: unknown, name: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return n;
}

export function actions(): GameActions {
  return {
    invert: {
      describe: "Find the modular inverse d of e modulo phi using the Extended Euclidean Algorithm.",
      args: '{ "e": 17, "phi": 2668 }',
      run: (args) => {
        const C = core();
        const e = intArg(args.e, "e", 1, 10_000_000);
        const phi = intArg(args.phi, "phi", 2, 10_000_000);
        const eg = C.extGcd(e, phi);
        const d = C.modInverse(e, phi);
        return {
          e, phi,
          gcd: eg.g,
          inverse: d,
          check: d !== null ? (e * d) % phi === 1 : false,
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const n = typeof state.n === "number" ? state.n : 55;
  const phi = typeof state.phi === "number" ? state.phi : 40;
  const e = typeof state.e === "number" ? state.e : 3;
  const rowA = (state.rowA && typeof state.rowA === "object" ? state.rowA : { r: phi, ce: 0, cphi: 1 }) as { r: number; ce: number; cphi: number };
  const rowB = (state.rowB && typeof state.rowB === "object" ? state.rowB : { r: e, ce: 1, cphi: 0 }) as { r: number; ce: number; cphi: number };
  const status = typeof state.status === "string" ? state.status : "playing";
  return {
    puzzleId: state.puzzleId ?? null,
    n, phi, e,
    expectedD: C.modInverse(e, phi),
    rowA,
    rowB,
    invariantsHold: C.verifyInvariant(rowA, e, phi) && C.verifyInvariant(rowB, e, phi),
    steps: state.steps ?? 0,
    mistakes: state.mistakes ?? 0,
    forgedD: state.forgedD ?? null,
    status,
    finished: status === "win" || status === "lose",
  };
}
