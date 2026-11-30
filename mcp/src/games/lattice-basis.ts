/*
 * run_game_logic actions and saved-position reader for Same Grid, Different Arrows
 * (Lattice Cryptography path). The core lives in lattice-basis/ and is copied into
 * src/generated/cores/ at build time. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["lattice-basis"].LatticeBasisCore;
type V = [number, number];

function vec(v: unknown, name: string): V {
  if (!Array.isArray(v) || v.length !== 2 || !v.every((x) => Number.isInteger(Number(x)) && Math.abs(Number(x)) <= 1e6)) {
    throw new Error(`${name} must be two whole numbers, like [3, 1]`);
  }
  return [Number(v[0]), Number(v[1])];
}

function describe(a: V, b: V) {
  const C = core();
  const [u, v] = C.gauss(a, b) as V[];
  return {
    a, b, lengthSquared: { a: C.len2(a), b: C.len2(b) }, area: Math.abs(C.det(a, b)),
    reducedBasis: [u, v], successiveMinimaSquared: C.minima(a, b), reduced: C.isReduced(a, b),
  };
}

export function actions(): GameActions {
  return {
    reduce: {
      describe: "Lagrange-Gauss reduction of a 2D lattice basis (two integer arrows a, b with nonzero area): the shortest basis of the same lattice, the squared successive minima, the area, and whether a, b are already reduced.",
      args: '{ "a": [8, 3], "b": [19, 7] }',
      run: (args) => {
        const a = vec(args.a, "a"), b = vec(args.b, "b");
        if (core().det(a, b) === 0) throw new Error("a and b point the same way: they make a line, not a lattice");
        return describe(a, b);
      },
    },
    hint: {
      describe: "The move Gauss's method makes next on arrows a, b (one of a+b, a-b, b+a, b-a, meaning e.g. a := a + b), and the arrows after it; null when already reduced.",
      args: '{ "a": [4, 1], "b": [11, 3] }',
      run: (args) => {
        const C = core();
        const a = vec(args.a, "a"), b = vec(args.b, "b");
        if (C.det(a, b) === 0) throw new Error("a and b point the same way: they make a line, not a lattice");
        const s = { puzzle: 0, a, b, moves: 0, history: [] };
        const m = C.hint(s);
        return m ? { move: m, after: (({ a, b }) => ({ a, b }))(C.move(s, m)) } : { move: null, reduced: true };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const p = Number.isInteger(state.puzzle) && (state.puzzle as number) >= 0 && (state.puzzle as number) < C.PUZZLES.length ? (state.puzzle as number) : 0;
  const a = vec(state.a, "a"), b = vec(state.b, "b");
  const s = { puzzle: p, a, b, moves: Number(state.moves) || 0, history: [] };
  return {
    puzzle: p + 1, par: C.PUZZLES[p].par, moves: s.moves, ...describe(a, b),
    nextHint: C.hint(s), won: C.result(s) === "win",
  };
}
