/*
 * run_game_logic actions and saved-position reader for Necklace Multiplication
 * (Lattice Cryptography path). The core lives in ring-necklace/ and is copied into
 * src/generated/cores/ at build time. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["ring-necklace"].RingNecklaceCore;

function poly(v: unknown, name: string, n?: number): number[] {
  if (!Array.isArray(v) || v.length < 1 || v.length > 64 || !v.every((x) => Number.isInteger(Number(x)) && Math.abs(Number(x)) <= 1e6)) {
    throw new Error(`${name} must be a list of 1 to 64 whole numbers (the coefficients, x^0 first)`);
  }
  if (n !== undefined && v.length !== n) throw new Error(`${name} must have ${n} coefficients, like a`);
  return v.map(Number);
}

export function actions(): GameActions {
  return {
    multiply: {
      describe: "Multiply a and s in the ring Z[x]/(x^n + 1) (n = length of a; coefficients x^0 first). Also lists the turned copies x^i * a, times s_i, that add up to the product.",
      args: '{ "a": [1, 2, 3, 4], "s": [0, 1, 0, 0] }',
      run: (args) => {
        const C = core(), a = poly(args.a, "a"), s = poly(args.s, "s", a.length);
        return { product: C.mul(a, s), turnedCopies: a.length <= 16 ? C.rows(a, s).map((r: { i: number; coef: number; row: number[] }) => ({ power: r.i, times: r.coef, copy: r.row })) : undefined };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const st = C.start({ puzzle: state.puzzle, s: state.s });
  const p = C.PUZZLES[st.puzzle], prod = C.product(st), t = C.target(p);
  return {
    puzzle: st.puzzle + 1, n: p.a.length, a: p.a, target: t, secretSoFar: st.s, product: prod,
    matching: prod.filter((v: number, i: number) => v === t[i]).length, clicks: Number(state.clicks) || 0,
    solved: C.result(st) === "win",
  };
}
