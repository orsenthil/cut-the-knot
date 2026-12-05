/*
 * Actions and saved-position reader for Simple Pascal. The real core
 * (SimplePascalCore) is copied into src/generated/cores/ at build time; every
 * figure/angle comes from compute()/describe(), not a second geometry.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";
type Pt = { x: number; y: number };
type S = { A: Pt[]; index: number; center: Pt; radius: number };
type G = {
  P: (Pt|null)[]; B: (Pt|null)[][]; centers: (Pt|null)[];
  circles: ({ center: Pt; radius: number }|null)[];
  collinear: boolean; finite: boolean;
  chain: (number|null)[]; chain2: (number|null)[]; parallels: (number|null)[][];
};
type Core = { start(o?: Json): S; compute(s: S): G; describe(s: S): string; deg(r: number): number };
/* Cast the generated JS map so the core's inferred type is not needed. */
const core = (): Core =>
  (cores as unknown as Record<string, { SimplePascalCore: Core }>)["simple-pascal"].SimplePascalCore;
/** Optional saved hexagon A (six {x,y} points) and case index 0/1/2. */
function stateFrom(args: Json): S {
  const index = Math.floor(num(args, "index", 0));
  if (index !== 0 && index !== 1 && index !== 2) throw new Error('"index" must be 0, 1 or 2');
  const s = core().start({ index });
  const A = args.A;
  if (A !== undefined) {
    if (!Array.isArray(A) || A.length !== 6) throw new Error('"A" must be six points');
    s.A = A.map((p, i) => {
      const q = (p && typeof p === "object" ? p : {}) as Json;
      const x = Number(q.x), y = Number(q.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`A[${i}] needs finite x,y`);
      return { x, y };
    });
  }
  return s;
}
const deg = (c: Core, a: number|null) => (a === null ? null : c.deg(a));
const relation = (chain: (number|null)[]) => {
  const a = chain.filter((v): v is number => v !== null);
  return a.length < 5 ? "undefined (crossing at infinity)" : a.every((v) => Math.abs(v-a[0]) < 1e-4)
    ? "all equal" : "equal or supplementary (180 degrees)";
};
export function actions(): GameActions {
  return {
    figure: {
      describe: "Compute the picture for case index (0, 1 or 2; optional A = six {x,y} points, defaulting to the opening hexagon): the three opposite-side crossings P, whether they are collinear and finite, the three added circles, their B crossings, and the parallel-side errors of triangle A0A3P2 against B0B1P1. All from the real core.",
      args: '{ "index": 0 }',
      run: (args) => {
        const s = stateFrom(args), c = core(), g = c.compute(s);
        return { index: s.index, A: s.A, P: g.P, collinear: g.collinear, finite: g.finite,
          addedCircles: g.circles.map((k) => k ? { center: k.center, radius: k.radius } : null),
          B: g.B, parallels: g.parallels, note: c.describe(s) };
      },
    },
    angles: {
      describe: "Report the two families of marked angles (in degrees) for a case and whether the first family is equal throughout or only equal up to supplementary angles (adding to 180 degrees); verdict is the core's own description.",
      args: '{ "index": 1 }',
      run: (args) => {
        const s = stateFrom(args), c = core(), g = c.compute(s);
        return { index: s.index, firstFamilyDegrees: g.chain.map((a) => deg(c, a)),
          firstFamilyRelation: relation(g.chain), secondFamilyDegrees: g.chain2.map((a) => deg(c, a)),
          verdict: c.describe(s) };
      },
    },
    bpoints: {
      describe: "Describe the two B points of the chosen case: the second crossings of the added circle (through A(index+1), A(index+4), P(index+1)) with the two opposite sides, its centre and radius, and the parallel-side errors of triangle B0B1P1 against A0A3P2.",
      args: '{ "index": 2 }',
      run: (args) => {
        const s = stateFrom(args), c = core(), g = c.compute(s), k = s.index;
        return { index: k, circleThrough: [`A${(k+1)%6}`, `A${(k+4)%6}`, `P${(k+1)%3}`],
          center: g.centers[k], radius: g.circles[k]?.radius ?? null,
          B: g.B[k], parallelErrors: g.parallels[k], note: c.describe(s) };
      },
    },
  };
}
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Simple Pascal state version ${stateVersion}`);
  const center = state.center as Json, cx = Number(center?.x), cy = Number(center?.y), radius = Number(state.radius);
  if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(radius) || radius <= 0)
    throw new Error('saved "center"/"radius" must be finite, radius positive');
  const s = stateFrom({ index: state.index, A: state.A }); // validates index and A
  const c = core(), g = c.compute(s);
  return { stateVersion, center: { x: cx, y: cy }, radius, index: s.index,
    collinear: g.collinear, finite: g.finite, P: g.P,
    firstFamilyDegrees: g.chain.map((a) => deg(c, a)), firstFamilyRelation: relation(g.chain),
    verdict: c.describe(s),
    note: "A demonstration with nothing to win or lose: six points on one circle give three opposite-side crossings P0, P1, P2 that stay on one straight (Pascal) line; this case adds a circle whose second crossings B0, B1 make equal or supplementary angles and a triangle similar to A0A3P2." };
}
