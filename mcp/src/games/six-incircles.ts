/*
 * Actions and saved-position reader for Six Incircles. The geometry comes from
 * the page's core, SixIncirclesCore (copied into src/generated at build time).
 * The saved position is only M and the two boxes. See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type S = { m: P; names: boolean; hint: boolean };
type Feet = { Ap: P; Bp: P; Cp: P };
type Row = { pieces: { i: number }[]; total: number };
type Core = {
  VIEW: { x: number; y: number; width: number; height: number };
  EDGE: number; FLAT: number; A: P; B: P; C: P; SIDE: number; NAMES: string[];
  start(): S; clampPoint(p: P): P; inside(m: P): boolean; onSide(m: P): boolean;
  feet(m: P): Feet; parallels(m: P): Record<string, P>; circles(m: P): { x: number; y: number; r: number }[];
  bars(m: P): { widths: number[]; top: Row; bottom: Row };
  halves(m: P): { left: number; right: number }; hintNames(m: P): string[]; describe(s: S): string;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SixIncirclesCore: Core }>)["six-incircles"].SixIncirclesCore;

const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;
const pt = (p: P): P => ({ x: r4(p.x), y: r4(p.y) });
const gap = (p: P, q: P): number => Math.hypot(p.x - q.x, p.y - q.y);
const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-6;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A spot for M that the page can reach: finite numbers on the board. */
function spot(c: Core, v: unknown, label: string): P {
  if (!isPlain(v) || typeof v.x !== "number" || !Number.isFinite(v.x) || typeof v.y !== "number" || !Number.isFinite(v.y)) {
    throw new Error(`${label} needs finite numbers x and y`);
  }
  const p = { x: v.x, y: v.y }, q = c.clampPoint(p);
  if (Math.abs(p.x - q.x) > 1e-9 || Math.abs(p.y - q.y) > 1e-9) {
    const { x, y, width, height } = c.VIEW, e = c.EDGE;
    throw new Error(`${label} is off the board: x must be ${x + e}..${x + width - e}, y ${y + e}..${y + height - e}`);
  }
  return p;
}
const mArg = (c: Core, a: Json): P => (a.m === undefined ? c.start().m : spot(c, a.m, '"m"'));

function feetOnSides(c: Core, m: P): { A_prime_on_BC: boolean; B_prime_on_CA: boolean; C_prime_on_AB: boolean } {
  const f = c.feet(m);
  const on = (p: P, u: P, v: P) => gap(u, p) + gap(p, v) - c.SIDE < 1e-6;
  return { A_prime_on_BC: on(f.Ap, c.B, c.C), B_prime_on_CA: on(f.Bp, c.C, c.A), C_prime_on_AB: on(f.Cp, c.A, c.B) };
}

/** The six circles and the two bars; the page draws them only for M inside. */
function sums(c: Core, m: P) {
  const b = c.bars(m), circles = c.circles(m);
  const row = (r: Row) => ({ triangles: r.pieces.map((p) => c.NAMES[p.i]), diameters: r.pieces.map((p) => r4(b.widths[p.i])), total: r4(r.total) });
  return {
    circles: circles.map((k, i) => ({ triangle: c.NAMES[i], centre: pt(k), diameter: r4(b.widths[i]), shrunkToNothing: k.r < c.FLAT })),
    topBar: row(b.top), bottomBar: row(b.bottom),
    totalsEqual: same(b.top.total, b.bottom.total), difference: r4(b.top.total - b.bottom.total),
  };
}

export function actions(): GameActions {
  const c = core();
  return {
    six_circles: {
      describe: "For a point M (board units; default the opening spot), report the incircles of the six small right triangles and the two bars made of their diameters, three alternate ones each. Inside the triangle the totals agree. Outside, the page hides circles and bars; the figures given there still show whether the two sums agree.",
      args: '{ "m": {"x": 300, "y": 250} }',
      run: (args) => {
        const m = mArg(c, args), within = c.inside(m);
        return { M: pt(m), inside: within, onASide: c.onSide(m), shownOnPage: within, feetOnSides: feetOnSides(c, m),
          ...sums(c, m), status: c.describe({ m, names: false, hint: false }) };
      },
    },
    reduced_equation: {
      describe: "Strip each diameter to (leg + leg - long side): the legs from M and the lines to the corners occur in both triples, leaving AB' + BC' + CA' against A'B + B'C + C'A along the sides. Reports both sides for M, which feet lie on the sides themselves, and half the perimeter. They agree when all three feet are on the sides, even with M just outside; once a foot is past a corner they generally differ.",
      args: '{ "m": {"x": 200, "y": 300} }',
      run: (args) => {
        const m = mArg(c, args), h = c.halves(m), f = c.feet(m), on = feetOnSides(c, m);
        return { M: pt(m), inside: c.inside(m), feet: { A_prime: pt(f.Ap), B_prime: pt(f.Bp), C_prime: pt(f.Cp) }, feetOnSides: on,
          AB_prime_plus_BC_prime_plus_CA_prime: r4(h.left), A_prime_B_plus_B_prime_C_plus_C_prime_A: r4(h.right),
          halfPerimeter: r4(1.5 * c.SIDE), equal: same(h.left, h.right) };
      },
    },
    bar_length: {
      describe: "For M inside the triangle, show why each bar's length is s(3 + sqrt 3)/2 - (MA + MB + MC): by Viviani's theorem MA' + MB' + MC' is the triangle's height. So the bars are longest at the centre and shortest with M at a corner.",
      args: '{ "m": {"x": 300, "y": 220} }',
      run: (args) => {
        const m = mArg(c, args);
        if (!c.inside(m)) throw new Error('"m" must be inside the triangle: the length formula only holds there');
        const f = c.feet(m), b = c.bars(m);
        const legs = gap(m, f.Ap) + gap(m, f.Bp) + gap(m, f.Cp), corners = gap(m, c.A) + gap(m, c.B) + gap(m, c.C);
        return { M: pt(m), side: r4(c.SIDE), height: r4((c.SIDE * Math.sqrt(3)) / 2), MA_prime_plus_MB_prime_plus_MC_prime: r4(legs),
          MA_plus_MB_plus_MC: r4(corners), formula: r4((c.SIDE * (3 + Math.sqrt(3))) / 2 - corners),
          topBar: r4(b.top.total), bottomBar: r4(b.bottom.total), barAsFractionOfSide: r4(b.top.total / c.SIDE),
          longestAsFractionOfSide: r4((3 - Math.sqrt(3)) / 2), shortestAsFractionOfSide: r4((Math.sqrt(3) - 1) / 2) };
      },
    },
    parallel_lines: {
      describe: "The page's Hint: lines through M parallel to the sides make three small equilateral triangles with a corner at M, each foot the middle of a base. For M inside, reports the six line ends and the equal pieces of the sides that prove the reduced equation.",
      args: '{ "m": {"x": 320, "y": 260} }',
      run: (args) => {
        const m = mArg(c, args);
        if (!c.inside(m)) throw new Error('"m" must be inside the triangle: the page draws the hint only there');
        const p = c.parallels(m), f = c.feet(m), { A, B, C } = c;
        const pair = (u: number, v: number) => ({ first: r4(u), second: r4(v), equal: same(u, v) });
        return { M: pt(m), ends: Object.fromEntries(Object.entries(p).map(([k, v]) => [k, pt(v)])),
          halvesOfBases: { "A'Bc = A'Cb": pair(gap(f.Ap, p.Bc), gap(f.Ap, p.Cb)), "B'Ca = B'Ac": pair(gap(f.Bp, p.Ca), gap(f.Bp, p.Ac)),
            "C'Ab = C'Ba": pair(gap(f.Cp, p.Ab), gap(f.Cp, p.Ba)) },
          cornerPieces: { "ACa = BCb": pair(gap(A, p.Ca), gap(B, p.Cb)), "BAb = CAc": pair(gap(B, p.Ab), gap(C, p.Ac)),
            "CBc = ABa": pair(gap(C, p.Bc), gap(A, p.Ba)) },
          pointNamesThePageWrites: c.hintNames(m) };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Six Incircles state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Six Incircles position must be an object");
  const c = core(), m = spot(c, state.m, "saved m");
  const { names, hint } = state;
  if (typeof names !== "boolean" || typeof hint !== "boolean") throw new Error("saved names and hint must be true or false");
  const within = c.inside(m);
  return {
    stateVersion, M: pt(m), inside: within, onASide: c.onSide(m), namesShown: names, hintTicked: hint, hintShown: hint && within,
    hintPointNames: within && hint && names ? c.hintNames(m) : [],
    feetOnSides: feetOnSides(c, m),
    picture: within ? sums(c, m) : null,
    status: c.describe({ m, names, hint }),
    note: within
      ? "Each bar is three of the six diameters, taken alternately, and the two totals agree. Ask the player what a right triangle's incircle diameter is in terms of its sides before giving the reason."
      : "M is outside the triangle, so the page hides the circles and bars (and the hint). The equality of the sums does not necessarily fail there: it still holds while all three feet stay on the sides themselves, and generally fails once one slides past a corner. Use six_circles or reduced_equation to look.",
  };
}
