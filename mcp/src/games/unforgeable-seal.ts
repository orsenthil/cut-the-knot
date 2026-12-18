/*
 * run_game_logic actions and saved-position reader for The Unforgeable Seal
 * (RSA Cryptography path). The core lives in unforgeable-seal/ and is copied
 * into src/generated/cores/ at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["unforgeable-seal"].UnforgeableSealCore;

function intArg(v: unknown, name: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return n;
}

export function actions(): GameActions {
  return {
    signAndVerify: {
      describe: "Sign a message M with Alice's private key (d_A mod n_A) and optionally double-lock it with Bob's public key (e_B mod n_B).",
      args: '{ "M": 42, "doubleLock": true }',
      run: (args) => {
        const C = core();
        const M = intArg(args.M, "M", 1, C.ALICE.n - 1);
        const sig = C.modPow(M, C.ALICE.d, C.ALICE.n);
        const verified = C.modPow(sig, C.ALICE.e, C.ALICE.n);
        const doubleLocked = args.doubleLock ? C.modPow(sig, C.BOB.e, C.BOB.n) : null;
        return {
          alice: { n: C.ALICE.n, e: C.ALICE.e },
          bob: { n: C.BOB.n, e: C.BOB.e },
          M,
          signature: sig,
          verified,
          doubleLocked,
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const idx = typeof state.index === "number" ? state.index : 0;
  const dispatch = C.CASES[idx] ?? C.CASES[0];
  const status = typeof state.status === "string" ? state.status : "playing";
  return {
    index: idx,
    totalCases: C.CASES.length,
    caseId: state.caseId ?? dispatch.id,
    claimedMessage: dispatch.claimed,
    expectedVerdict: dispatch.expectedVerdict,
    currentValue: state.current ?? dispatch.packet,
    stepsApplied: Array.isArray(state.steps) ? state.steps : [],
    correct: state.correct ?? 0,
    mistakes: state.mistakes ?? 0,
    status,
    finished: status === "win" || status === "lose",
  };
}
