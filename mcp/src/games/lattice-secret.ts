/*
 * run_game_logic actions and saved-position reader for Lattice Secret Message
 * (Lattice Cryptography path). The core lives in lattice-secret/ and is copied into
 * src/generated/cores/ at build time. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["lattice-secret"].LatticeSecretCore;
const r3 = (x: number) => Math.round(x * 1000) / 1000;

function point(v: unknown): [number, number] {
  if (!Array.isArray(v) || v.length !== 2 || !v.every((x) => Number.isFinite(Number(x)) && Math.abs(Number(x)) <= 1e6)) {
    throw new Error("point must be two numbers, like [3.2, -1.7]");
  }
  return [Number(v[0]), Number(v[1])];
}

export function actions(): GameActions {
  return {
    round: {
      describe: "Babai's rounding of a point with the page's private (short) basis and public (long) basis, which make the same lattice; also the true nearest lattice point and both bases' safe radii.",
      args: '{ "point": [7.4, 3.9] }',
      run: (args) => {
        const C = core(), c = point(args.point);
        return {
          privateBasis: C.G, publicBasis: C.P, point: c,
          roundedWithPrivate: C.babai(C.G, c), roundedWithPublic: C.babai(C.P, c), nearest: C.nearest(c),
          safeRadius: { private: r3(C.safeRadius(C.G)), public: r3(C.safeRadius(C.P)) },
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const s = C.start({ seed: state.seed, noise: state.noise, basis: state.basis, pick: state.pick });
  const msg = C.message(s.seed, s.noise) as { v: number[]; c: number[] }[];
  const B = C.BASES[s.basis as "good" | "bad"];
  return {
    key: s.basis === "good" ? "short arrows (private)" : "long arrows (public)", shake: s.noise, seed: s.seed,
    safeRadius: { private: r3(C.safeRadius(C.G)), public: r3(C.safeRadius(C.P)) },
    readRight: { private: C.score(msg, "good"), public: C.score(msg, "bad"), of: msg.length },
    picked: { number: s.pick + 1, sent: msg[s.pick].v, received: msg[s.pick].c.map(r3), roundsTo: C.babai(B, msg[s.pick].c), right: C.same(C.babai(B, msg[s.pick].c), msg[s.pick].v) },
  };
}
