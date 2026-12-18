/*
 * run_game_logic actions and saved-position reader for The Hidden Clock
 * (RSA Cryptography path). The core lives in totient-clock/ and is copied into
 * src/generated/cores/ at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["totient-clock"].TotientClockCore;

function intArg(v: unknown, name: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return n;
}

export function actions(): GameActions {
  return {
    inspect: {
      describe: "Inspect power mapping x -> x^e mod n on the units of n = p*q, reporting collisions and whether e is a valid RSA exponent.",
      args: '{ "p": 3, "q": 5, "e": 3 }',
      run: (args) => {
        const C = core();
        const p = intArg(args.p, "p", 2, 97);
        const q = intArg(args.q, "q", 2, 97);
        const e = intArg(args.e, "e", 2, 10_000);
        const n = p * q;
        const phi = C.totient(p, q);
        const mapped = C.mapPowers(n, e);
        return {
          p, q, n, phi, e,
          gcdWithPhi: C.gcd(e, phi),
          bijection: C.gcd(e, phi) === 1,
          collisionCount: mapped.collisions.length,
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const p = typeof state.p === "number" ? state.p : 3;
  const q = typeof state.q === "number" ? state.q : 5;
  const n = typeof state.n === "number" ? state.n : p * q;
  const phi = C.totient(p, q);
  const spoke = typeof state.selectedSpoke === "number" ? state.selectedSpoke : 2;
  const orbit = C.gcd(spoke, n) === 1 ? C.orbit(spoke, n) : [];
  const outcome = state.outcome ?? null;
  return {
    n, p, q, phi,
    mode: state.mode ?? "lock",
    unitCount: C.units(n).length,
    strikes: state.strikes ?? 0,
    tried: Array.isArray(state.tried) ? state.tried : [],
    selectedSpoke: spoke,
    selectedOrbitLength: orbit.length,
    outcome,
    finished: outcome === "win" || outcome === "lose",
  };
}
