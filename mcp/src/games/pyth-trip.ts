/*
 * run_game_logic actions and saved-position reader for Pyth Trip.
 *
 * Everything is computed with the game's real core
 * (pyth-trip/pyth-trip-core.js, copied into src/generated/cores/ at build time
 * as cores["pyth-trip"]). A unit circle sits at the origin O and a line through
 * the fixed point P = (-1, 0) cuts it again at Q. Writing the slope as
 * t = y/(x + 1) = b/a and substituting gives Q = ((a² - b²)/(a² + b²),
 * 2ab/(a² + b²)) - Euclid's formula - so every whole slope pair makes a
 * Pythagorean triple (a² - b², 2ab, a² + b²). With "snap" on, a and b are the
 * dot's grid x plus one and its grid y; with snap off they are its truncated
 * pixel offsets from P. Coordinates are the page's board units: x to the
 * right, y downwards, canvas 480 x 320. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface PythTripState {
  origin: Pt;
  scale: number;
  dot: Pt;
  snap: boolean;
  moves: number;
  explored: boolean;
}

type Move =
  | { type: "dot"; x: number; y: number }
  | { type: "origin"; x: number; y: number }
  | { type: "unit"; x: number }
  | { type: "snap"; value: boolean }
  | { type: "reset" };

interface Triple { X: number; Y: number; Z: number; }
interface Solution extends Triple { a: number; b: number; q: Pt | null; degenerate: boolean; }
interface SlateSection { title: string; lines: string[]; }
interface Slate extends Solution { dx: number; dy: number; sections: SlateSection[]; }

interface PythTripCoreType {
  BOARD: { w: number; h: number };
  MARGIN: number;
  MIN_SCALE: number;
  MAX_SCALE: number;
  START_ORIGIN: Pt;
  START_SCALE: number;
  START_DOT: Pt;
  start(options?: { snap?: boolean }): PythTripState;
  move(state: PythTripState, m: Move): PythTripState | null;
  result(state: PythTripState): string | null;
  toBoard(state: PythTripState, p: Pt): Pt;
  toModel(state: PythTripState, p: Pt): Pt;
  fixedPoint(state: PythTripState): Pt;
  unitPoint(state: PythTripState): Pt;
  triple(a: number, b: number): Triple;
  solution(state: PythTripState): Solution;
  enclose(n: number): string;
  tripleText(X: number, Y: number, Z: number): string;
  lineText(dx: number, dy: number): string;
  slate(state: PythTripState): Slate;
  describe(state: PythTripState): string;
  gcd(a: number, b: number): number;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): PythTripCoreType => {
  const entry = (cores as unknown as Record<string, { PythTripCore: PythTripCoreType } | undefined>)["pyth-trip"];
  if (!entry?.PythTripCore) {
    throw new Error(
      'the generated cores have no "pyth-trip" entry yet: add ' +
      '"pyth-trip/pyth-trip-core.js": ["PythTripCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.PythTripCore;
};

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const pt = (p: Pt, f: (v: number) => number = r3): Pt => ({ x: f(p.x), y: f(p.y) });

const NOTE =
  "Board units: x to the right, y downwards, canvas 480 x 320. The circle is the unit circle about O and the line goes " +
  "through P = (-1, 0) and the dot. With snap on, a = (grid x) + 1 and b = (grid y) are whole; with snap off they are the " +
  "dot's pixel offsets from P, truncated. The triple is (a² - b², 2ab, a² + b²) and the second point of the circle is " +
  "(X/Z, Y/Z); a line with a = 0 is tangent at P and has no second point.";

/** n/d in lowest terms; a zero denominator is a vertical (or undefined) slope. */
const fraction = (C: PythTripCoreType, n: number, d: number): string => {
  if (d === 0) return n === 0 ? "undefined" : "vertical";
  const g = C.gcd(Math.abs(n), Math.abs(d)) || 1;
  const num = n / g;
  const den = d / g;
  return den === 1 ? String(num) : `${num}/${den}`;
};

/** What the core says about a position: slope, triple, second point, tangent case. */
function summary(C: PythTripCoreType, s: PythTripState): Json {
  const sol = C.solution(s);
  const slate = C.slate(s);
  const q = sol.q;
  const tangent = !sol.degenerate && q !== null && Math.abs(q.x + 1) < 1e-12 && Math.abs(q.y) < 1e-12;
  const g = C.gcd(C.gcd(sol.X, sol.Y), sol.Z);
  return {
    slope: { a: sol.a, b: sol.b, reduced: fraction(C, sol.b, sol.a) },
    triple: { X: sol.X, Y: sol.Y, Z: sol.Z },
    commonFactor: g,
    primitiveTriple: g > 0 ? { X: sol.X / g, Y: sol.Y / g, Z: sol.Z / g } : null,
    secondIntersection:
      q === null || tangent
        ? null
        : {
            fraction: { x: fraction(C, sol.X, sol.Z), y: fraction(C, sol.Y, sol.Z) },
            decimal: { x: r3(q.x), y: r3(q.y) },
          },
    tangent,
    degenerate: sol.degenerate,
    slate: slate.sections.map((section) => ({ title: section.title, lines: section.lines })),
    status: C.describe(s),
  };
}

export function actions(): GameActions {
  return {
    triple_at: {
      describe:
        "Print what the applet shows for a dot at grid (x, y): the two equations, the fractions x = X/Z and y = Y/Z of the circle's second point, and the Pythagorean triple X² + Y² = Z². With `snap` on (the default) a = x + 1 and b = y stay whole; with it off the dot moves freely.",
      args: '{ "x": 3, "y": 2 }',
      run: (args) => {
        const C = core();
        const snap = args["snap"] !== false;
        const moved = C.move(C.start({ snap }), { type: "dot", x: num(args, "x"), y: num(args, "y") });
        if (!moved) throw new Error("the core refused that dot position");
        return { dot: pt(C.toModel(moved, moved.dot)), snap, ...summary(C, moved), note: NOTE };
      },
    },

    drag_dot: {
      describe:
        "From the opening picture, drag the dot to grid (x, y) and report the picture before and after: the slope numbers, the triple and the second point of the circle. The dot snaps to the grid unless `snap` is false.",
      args: '{ "x": 0, "y": 1 }',
      run: (args) => {
        const C = core();
        const before = C.start({ snap: args["snap"] !== false });
        const after = C.move(before, { type: "dot", x: num(args, "x"), y: num(args, "y") });
        if (!after) throw new Error("the core refused that dot position");
        return {
          draggedTo: pt(C.toModel(after, after.dot)),
          moves: after.moves,
          before: summary(C, before),
          after: summary(C, after),
          note: NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pyth Trip state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Pyth Trip position must be an object");
  const C = core();
  function bad(why: string): never {
    throw new Error(`saved Pyth Trip position: ${why}`);
  }
  const readPoint = (v: unknown, key: string): Pt => {
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };
  const origin = readPoint(state.origin, "origin");
  const dot = readPoint(state.dot, "dot");
  const scale = state.scale;
  if (!finite(scale) || scale <= 0) bad(`"scale" must be a positive number, got ${JSON.stringify(scale)}`);
  const snap = state.snap;
  if (typeof snap !== "boolean") bad(`"snap" must be true or false, got ${JSON.stringify(snap)}`);
  const moves = state.moves;
  if (!finite(moves) || moves < 0) bad(`"moves" must be a number of moves, got ${JSON.stringify(moves)}`);
  const explored = state.explored;
  if (typeof explored !== "boolean") bad(`"explored" must be true or false, got ${JSON.stringify(explored)}`);
  const s: PythTripState = { origin, scale, dot, snap, moves, explored };
  const grid = C.toModel(s, dot);
  return {
    valid: true,
    origin: pt(origin),
    scale,
    dot: pt(dot),
    snap,
    moves,
    explored,
    gridDot: { x: r3(grid.x), y: r3(grid.y) },
    ...summary(C, s),
    result: null,
    finished: null,
    note: "An exploration with no win or loss (a demo). " + NOTE,
  };
}
