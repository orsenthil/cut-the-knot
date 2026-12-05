/*
 * Actions and saved-position reader for Squares on a Quadrilateral. Squares,
 * centres, lengths, angle and shape come from the page's core
 * (SqOnQuadriCore, copied into src/generated at build time). See _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type Name = "A" | "B" | "C" | "D";
type S = Record<Name, P> & { moves: number; explored: boolean };
type D = {
  squares: { corners: P[]; center: P }[]; centers: P[]; len13: number; len24: number; collapsed: boolean;
  angle: number | null; diagAC: number; diagBD: number; shape: "outward" | "inward" | "crossed" | "flat"; cut: boolean;
};
type Core = {
  VIEW: { x: number; y: number; width: number; height: number }; ZERO: number; NAMES: Name[];
  start(): S; snap(p: P): P; withPoint(s: S, name: string, p: P): S | null; compute(s: S): D;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SqOnQuadriCore: Core }>)["sq-on-quadri"].SqOnQuadriCore;

const LIMIT = 10000;
const TOL = 1e-6;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const rp = (p: P): P => ({ x: r6(p.x), y: r6(p.y) });
const sub = (a: P, b: P): P => ({ x: a.x - b.x, y: a.y - b.y });
const mid = (a: P, b: P): P => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const len = (v: P): number => Math.hypot(v.x, v.y);
const same = (a: P, b: P): boolean => len(sub(a, b)) < TOL;
/** A quarter turn clockwise on the screen (y grows downwards). */
const turned = (v: P): P => ({ x: -v.y, y: v.x });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function point(v: unknown, label: string): P {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
      !Number.isFinite(v.x) || !Number.isFinite(v.y)) throw new Error(`${label} must be {x, y} with finite numbers`);
  if (Math.abs(v.x) > LIMIT || Math.abs(v.y) > LIMIT) throw new Error(`${label} is out of range (at most ${LIMIT} either way)`);
  return { x: v.x, y: v.y };
}

/** Four corners for an action: the opening picture unless supplied. */
function readCorners(c: Core, args: Json): S {
  const s = c.start();
  for (const n of c.NAMES) if (args[n] !== undefined) s[n] = point(args[n], `argument "${n}"`);
  return s;
}

const SHAPES: Record<D["shape"], string> = {
  outward: "All four squares point out of ABCD.",
  inward: "All four squares point into ABCD.",
  crossed: "ABCD crosses itself, and the squares still all turn the same way.",
  flat: "ABCD is squashed: it encloses no area or touches itself.",
};

function together(c: Core, s: S): string[] {
  const out: string[] = [];
  c.NAMES.forEach((a, i) => c.NAMES.slice(i + 1).forEach((b) => { if (same(s[a], s[b])) out.push(`${a} = ${b}`); }));
  return out;
}

function diagonals(s: S) {
  const u = sub(s.C, s.A), v = sub(s.D, s.B), a = len(u), b = len(v);
  const equal = Math.abs(a - b) < TOL;
  const perpendicular = a < TOL || b < TOL ? null : Math.abs(u.x * v.x + u.y * v.y) / (a * b) < 1e-9;
  const clockwise = same(v, turned(u));
  const anticlockwise = same(u, turned(v));
  return { AC: r6(a), BD: r6(b), equal, perpendicular, BDisACturnedClockwise: clockwise,
    BDisACturnedAnticlockwise: anticlockwise };
}

function measure(c: Core, s: S) {
  const d = c.compute(s), O = d.centers;
  return {
    corners: { A: rp(s.A), B: rp(s.B), C: rp(s.C), D: rp(s.D) },
    centers: { O1: rp(O[0]), O2: rp(O[1]), O3: rp(O[2]), O4: rp(O[3]) },
    O1O3: r6(d.len13), O2O4: r6(d.len24),
    angleBetweenDegrees: d.angle === null ? null : r6(d.angle),
    bothSegmentsHaveNoLength: d.collapsed, shape: d.shape, shapeMeaning: SHAPES[d.shape],
    cornersTogether: together(c, s), partOfASquareOffTheBoard: d.cut,
  };
}

function words(d: D): string {
  return d.collapsed
    ? "O1 and O3 are one point, and so are O2 and O4: both segments have length 0, so there is no angle between them."
    : "O1O3 and O2O4 are equally long and their lines are at right angles (Van Aubel's theorem).";
}

export function actions(): GameActions {
  const c = core();
  return {
    picture: {
      describe: "Build the squares on the sides of ABCD (all on the same hand walking A, B, C, D) and report their centres O1..O4, the lengths of O1O3 and O2O4, the angle between those lines (null when both have no length) and the shape. Corners are {x, y} in screen units with y downwards; any left out keep the opening picture.",
      args: '{ "A": {"x":100,"y":100}, "B": {"x":100,"y":200}, "C": {"x":200,"y":200}, "D": {"x":200,"y":100} }',
      run: (args) => {
        const s = readCorners(c, args), d = c.compute(s);
        return { ...measure(c, s), note: words(d) };
      },
    },
    about_midpoint: {
      describe: "Look from M, the midpoint of the diagonal AC: report the arrows MO1, MO2, MO3, MO4 and check that MO1 is MO2 given a quarter turn clockwise on the screen, and MO3 is MO4 given the same turn. Corners as in picture.",
      args: '{ "B": {"x":220,"y":163} }',
      run: (args) => {
        const s = readCorners(c, args), d = c.compute(s), M = mid(s.A, s.C);
        const m = d.centers.map((o) => sub(o, M));
        return { M: rp(M),
          arrows: { MO1: rp(m[0]), MO2: rp(m[1]), MO3: rp(m[2]), MO4: rp(m[3]) },
          lengths: { MO1: r6(len(m[0])), MO2: r6(len(m[1])), MO3: r6(len(m[2])), MO4: r6(len(m[3])) },
          MO1isMO2Turned: same(m[0], turned(m[1])), MO3isMO4Turned: same(m[2], turned(m[3])),
          note: "One quarter turn about M carries O2 to O1 and O4 to O3, so it carries the segment O2O4 onto O1O3. This holds even when that segment has no length; only the right angle then has no meaning." };
      },
    },
    when_do_they_vanish: {
      describe: "Compare the diagonals AC and BD of ABCD with the segments O1O3 and O2O4. The segments have no length exactly when BD is AC given a quarter turn clockwise on the screen; equal and perpendicular diagonals alone are not enough. Corners as in picture.",
      args: '{ "A": {"x":100,"y":100}, "B": {"x":200,"y":100}, "C": {"x":200,"y":200}, "D": {"x":100,"y":200} }',
      run: (args) => {
        const s = readCorners(c, args), d = c.compute(s), g = diagonals(s);
        return { diagonals: g, O1O3: r6(d.len13), O2O4: r6(d.len24), bothSegmentsHaveNoLength: d.collapsed,
          shape: d.shape,
          note: "O3 - O1 = ((1 - i)u + (1 + i)v) / 2 with u = C - A, v = D - B and i the clockwise quarter turn on the screen; it is zero exactly when v = i u. With BD turned the other way (v = -i u), O1O3 is AC times the square root of 2." };
      },
    },
    move_corner: {
      describe: "Move one corner (A, B, C or D) as the page does, snapping to its drag grid and keeping it on the board, from the opening picture or from supplied corners, and report the new picture.",
      args: '{ "corner": "B", "to": {"x":220,"y":163} }',
      run: (args) => {
        const s = readCorners(c, args);
        const name = args.corner;
        if (typeof name !== "string" || !(c.NAMES as string[]).includes(name)) throw new Error('"corner" must be "A", "B", "C" or "D"');
        const next = c.withPoint(s, name, point(args.to, 'argument "to"')) as S;
        return { corner: name, landedAt: rp(next[name as Name]), changed: next !== s,
          ...measure(c, next), note: words(c.compute(next)) };
      },
    },
  };
}

/** The saved corners and counters; every measurement is rebuilt by the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Squares on a Quadrilateral state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved position must be an object");
  const c = core(), start = c.start(), v = c.VIEW;
  const moves = state.moves, explored = state.explored;
  if (typeof moves !== "number" || !Number.isInteger(moves) || moves < 0) throw new Error("saved moves must be a whole number, 0 or more");
  if (typeof explored !== "boolean") throw new Error("saved explored must be a boolean");
  const s: S = { ...start, moves, explored };
  for (const n of c.NAMES) {
    const p = point(state[n], `saved ${n}`);
    if (p.x < v.x || p.x > v.x + v.width || p.y < v.y || p.y > v.y + v.height || !same(c.snap(p), p))
      throw new Error(`saved ${n} is not a place the page can put a corner`);
    s[n] = p;
  }
  const moved = c.NAMES.filter((n) => !same(s[n], start[n]));
  if (moves > 0 && !explored) throw new Error("saved position has moves but is not marked explored");
  if (moved.length > moves || (moves === 1 && moved.length !== 1)) throw new Error("saved corners do not fit the number of moves");
  const d = c.compute(s);
  return {
    stateVersion, moves, explored, openingPicture: moved.length === 0, cornersAwayFromOpening: moved,
    ...measure(c, s), diagonals: diagonals(s),
    note: words(d) + " " + SHAPES[d.shape] +
      " This is a picture to explore, with no win or loss; it counts as explored once a corner has moved. Lengths are in screen units, y grows downwards.",
  };
}
