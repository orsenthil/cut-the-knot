/*
 * run_game_logic actions and saved-position reader for Thebault's Problem I.
 * Real core: thebault-1/thebault-1-core.js -> src/generated/cores.js at build
 * time; the parallelogram, the four squares, the two families of centres and
 * the status line all come from Thebault1Core. This file only validates,
 * measures and reports. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Side = "in" | "out";
type State = { A: Pt; B: Pt; C: Pt; D: Pt; side: Side; both: boolean; showNames: boolean };
type Square = { centre: Pt; vertices: Pt[] };
type Family = {
  squares: Square[]; centres: Pt[]; sides: number[]; diagonals: number[];
  E: Pt; F: Pt; G: Pt; H: Pt; area: number; isSquare: boolean; O: Pt;
};
type Facts = {
  A: Pt; B: Pt; C: Pt; D: Pt; O: Pt;
  valid: boolean; area: number; sideArea: number;
  inside: Family; outside: Family; shown: Family[];
  side: Side; both: boolean; showNames: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number; NAMES: string[];
  start(options?: Json): State;
  move(s: State, name: string, p: Pt): State;
  option(s: State, key: string, value: unknown): State;
  compute(s: State): Facts;
  describe(f: Facts, s: State): string;
  family(s: State, side: Side): Family;
  square(p: Pt, q: Pt, side: Side): Square;
  dist(p: Pt, q: Pt): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { Thebault1Core: Core }>)["thebault-1"].Thebault1Core;

const CORNERS = ["A", "B", "C", "D"] as const;
const SIDES: Side[] = ["in", "out"];
const FLAGS = ["both", "showNames"] as const;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const near = (a: number, b: number, tol = 1e-9): boolean => Math.abs(a - b) < tol;

/** A {x,y} with only those two finite numbers, at a place the page can drag to. */
function point(K: Core, v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object {x,y}`);
  if (Object.keys(v).some((k) => k !== "x" && k !== "y")) throw new Error(`${label} must have only x and y`);
  const { x, y } = v;
  const xHi = K.WIDTH - K.MARGIN, yHi = K.HEIGHT - K.MARGIN;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      x < K.MARGIN || x > xHi || y < K.MARGIN || y > yHi) {
    throw new Error(`${label} must be {x,y} with x from ${K.MARGIN} to ${xHi} and y from ${K.MARGIN} to ${yHi}`);
  }
  return { x, y };
}

function side(v: unknown, label: string): Side {
  if (v !== "in" && v !== "out") throw new Error(`${label} must be "in" or "out"`);
  return v;
}

const POINTS = "A, B, C and D are optional drag targets {x,y} on the 400 by 300 board " +
  "(x 14..386, y 14..286); each is applied in that order with the core's own drag, " +
  "which moves the next corner by the same vector so the figure stays a parallelogram. " +
  'side is "in" or "out"; both and showNames are booleans. Anything omitted is as the page opens.';

/** The opening figure, with any drags and options from the arguments applied by the core. */
function picture(K: Core, a: Json): State {
  let s = K.start();
  for (const k of CORNERS) if (a[k] != null) s = K.move(s, k, point(K, a[k], `argument "${k}"`));
  if (a.side != null) s = K.option(s, "side", side(a.side, 'argument "side"'));
  for (const flag of FLAGS) {
    if (a[flag] == null) continue;
    if (typeof a[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
    s = K.option(s, flag, a[flag] as boolean);
  }
  return s;
}

function familyReport(f: Family) {
  return {
    centres: { E: pt(f.E), F: pt(f.F), G: pt(f.G), H: pt(f.H) },
    sides: f.sides.map(r6), diagonals: f.diagonals.map(r6),
    area: r6(f.area), isSquare: f.isSquare,
  };
}

/** Measure the figure with the core: nothing here re-derives the geometry. */
function report(K: Core, s: State) {
  const f = K.compute(s);
  return {
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
    centreOfParallelogram: pt(f.O),
    options: { side: s.side, both: s.both, showNames: s.showNames },
    figureDrawn: f.valid,
    parallelogramArea: r6(f.area), squaresOnTwoSidesArea: r6(f.sideArea),
    inside: familyReport(f.inside), outside: familyReport(f.outside),
    says: K.describe(f, s),
  };
}

export function actions(): GameActions {
  return {
    figure: {
      describe: "Build parallelogram ABCD with the four squares on its sides and report both families of centre points EFGH, their side lengths, diagonals, areas, whether each is a square, and the page's status line. " + POINTS,
      args: '{"A":{"x":120,"y":140},"side":"in","both":true}',
      run: (args) => report(core(), picture(core(), args)),
    },
    drag_corner: {
      describe: "Drag one corner toward a point with the page's own clamp, and report the figure before and after: where the corner and the following corner land, both families of centres and the status line in each. " + POINTS + ' "handle" is A, B, C or D and "to" is {x,y}.',
      args: '{"handle":"A","to":{"x":120,"y":140}}',
      run: (args) => {
        const K = core(), before = picture(K, args), h = args.handle;
        if (!K.NAMES.includes(String(h))) throw new Error('argument "handle" must be "A", "B", "C" or "D"');
        const to = point(K, args.to, 'argument "to"');
        const after = K.move(before, String(h), to);
        const afterCorners = after as unknown as Record<string, Pt>;
        const next = K.NAMES[(K.NAMES.indexOf(String(h)) + 1) % K.NAMES.length];
        return {
          handle: h, requested: pt(to), placedAt: pt(afterCorners[String(h)]),
          followingCorner: next, followingCornerAt: pt(afterCorners[next]),
          before: report(K, before), after: report(K, after),
          note: "The core's TranslateT moves the following corner by the same vector, " +
            "so ABCD stays a parallelogram and both sets of centres still make squares.",
        };
      },
    },
    centres_square: {
      describe: "Check Thebault's claim for one family: build its four squares, measure EFGH's four sides and two diagonals and report whether the core says it is a square. " + POINTS + ' "which" is "out" (the default) or "in".',
      args: '{"which":"out","C":{"x":260,"y":190}}',
      run: (args) => {
        const K = core(), s = picture(K, args);
        const which = args.which == null ? "out" : side(args.which, 'argument "which"');
        const f = K.family(s, which);
        return {
          which, centres: familyReport(f),
          equalSides: Math.max(...f.sides) - Math.min(...f.sides) < 1e-6,
          equalDiagonals: Math.abs(f.diagonals[0] - f.diagonals[1]) < 1e-6,
          isSquare: f.isSquare, says: K.describe(K.compute(s), s),
          note: "A quarter turn carries one square centre to the next, so EFGH is a square.",
        };
      },
    },
    both_cases: {
      describe: "Show both families at once and compare their four centres, sides, diagonals and areas with the area of the squares on AB and AD; the core says when both EFGH squares exist. " + POINTS,
      args: '{"A":{"x":120,"y":140},"D":{"x":40,"y":210}}',
      run: (args) => {
        const K = core(), s = K.option(picture(K, args), "both", true);
        const f = K.compute(s);
        const sum = f.inside.area + f.outside.area;
        return {
          inside: familyReport(f.inside), outside: familyReport(f.outside),
          areaOfEachEFGH: r6(f.inside.area), sumOfEFGHAreas: r6(sum),
          areaOfSquaresOnTwoSides: r6(f.sideArea),
          areasAddUp: Math.abs(sum - f.sideArea) < 1e-6 && f.inside.isSquare && f.outside.isSquare,
          says: K.describe(f, s),
          note: "Both sets of centres make squares; their areas add to the area of the squares on two sides of ABCD.",
        };
      },
    },
  };
}

/** Check the saved inputs are ones the page can reach, then recompute the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Thebault 1 state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Thebault 1 position must be an object");
  const K = core();
  const allowed = [...CORNERS, "side", ...FLAGS];
  for (const k of Object.keys(state)) {
    if (!allowed.includes(k)) throw new Error(`saved Thebault 1 position has an unknown field "${k}"`);
  }
  const corners = Object.fromEntries(CORNERS.map((k) => [k, point(K, state[k], `saved ${k}`)])) as
    Record<(typeof CORNERS)[number], Pt>;
  if (state.side !== "in" && state.side !== "out") throw new Error('saved side must be "in" or "out"');
  for (const flag of FLAGS) {
    if (typeof state[flag] !== "boolean") throw new Error(`saved ${flag} must be a boolean`);
  }
  // Each drag translates the next corner by the same vector: A + C = B + D.
  const { A, B, C, D } = corners;
  if (!near(A.x + C.x, B.x + D.x) || !near(A.y + C.y, B.y + D.y)) {
    throw new Error("saved corners must form a parallelogram: A + C must equal B + D");
  }
  const s = K.start(state);
  const opening = K.start();
  const openingPicture = CORNERS.every((k) => s[k].x === opening[k].x && s[k].y === opening[k].y) &&
    s.side === opening.side && s.both === opening.both && s.showNames === opening.showNames;
  const f = K.compute(s);
  return {
    stateVersion, kind: "demo", openingPicture,
    ...report(K, s),
    note: "A picture to explore, with no win or loss. The saved corners and options " +
      "are rebuilt with the same core the page draws from. " + K.describe(f, s),
  };
}
