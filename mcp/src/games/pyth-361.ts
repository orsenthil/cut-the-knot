/*
 * run_game_logic actions and saved-position reader for Böttcher's Second
 * Dissection.
 *
 * A triangle ABC has a square on each side. The squares on the legs
 * a = BC and c = AB are cut into eight coloured triangles each, and copies of
 * the same triangles are drawn inside the square on b = CA. The coloured
 * areas match exactly when the angle at B is right, which is Böttcher's
 * proof that a² + c² = b². A only slides horizontally and C only vertically,
 * so only dragging B can break the right angle.
 *
 * Everything is computed with the game's real core
 * (pyth-361/pyth-361-core.js, copied into src/generated/cores/ at build time
 * as cores["pyth-361"]). Coordinates are board units: x to the right,
 * y downwards, canvas 500 x 380. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface Pyth361State {
  A: Pt;
  B: Pt;
  C: Pt;
  moves: number;
  explored: boolean;
  last: string;
}

interface Pyth361Facts {
  a: number;
  b: number;
  c: number;
  rightDot: number;
  right: boolean;
  squareAreas: { BC: number; CA: number; AB: number };
  piece: Record<string, number[]>;
  smallTotals: Record<string, number>;
  bigTotals: Record<string, number>;
  smallTotal: number;
  bigTotal: number;
  blueRed: number;
  greenYellow: number;
  blueRedGap: number;
  greenYellowGap: number;
  greenGap: number;
  yellowGap: number;
  match: boolean;
  cutsFillLegs: boolean;
  cutsFillHyp: boolean;
}

type Move = { type: "point"; name: string; point: Pt } | { type: "reset" };

interface Pyth361CoreType {
  WIDTH: number;
  HEIGHT: number;
  COLOR_NAMES: string[];
  start(options?: { A?: Pt; B?: Pt; C?: Pt }): Pyth361State;
  clampPoint(p: Pt): Pt | null;
  move(state: Pyth361State, m: Move): Pyth361State | null;
  result(state: Pyth361State): string | null;
  facts(state: Pyth361State): Pyth361Facts | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): Pyth361CoreType => {
  const entry = (cores as unknown as Record<string, { Pyth361Core: Pyth361CoreType } | undefined>)["pyth-361"];
  if (!entry?.Pyth361Core) {
    throw new Error(
      'the generated cores have no "pyth-361" entry yet: add ' +
      '"pyth-361/pyth-361-core.js": ["Pyth361Core"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.Pyth361Core;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function pointArg(v: unknown, name: string): Pt {
  if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
    throw new Error(`"${name}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x: v.x as number, y: v.y as number };
}

const note = (C: Pyth361CoreType): string =>
  `Board units: x to the right, y downwards, canvas ${C.WIDTH} x ${C.HEIGHT}. ` +
  "The blue and red pieces inside the CA square have together the area of BC², and the green and the yellow pieces " +
  "separately have the areas of their copies cut from the AB square, exactly when the angle at B is right.";

/** The page's saved fields, unchanged. */
function saved(s: Pyth361State): Json {
  return {
    A: { x: s.A.x, y: s.A.y },
    B: { x: s.B.x, y: s.B.y },
    C: { x: s.C.x, y: s.C.y },
    moves: s.moves,
    explored: s.explored,
    last: s.last,
  };
}

/** What the core can measure from a position: the dissection's areas and the match. */
function geometry(C: Pyth361CoreType, s: Pyth361State): Json {
  const f = C.facts(s);
  if (!f) return { degenerate: true };
  return {
    degenerate: false,
    sides: { BC: r3(f.a), AB: r3(f.c), CA: r3(f.b) },
    squares: { BC: r3(f.squareAreas.BC), AB: r3(f.squareAreas.AB), CA: r3(f.squareAreas.CA) },
    angleAtBIsRight: f.right,
    angleAtBDot: r6(f.rightDot),
    pieces: C.COLOR_NAMES.map((colour) => ({
      colour,
      fromTheLegSquares: r3(f.smallTotals[colour]),
      inTheCASquare: r3(f.bigTotals[colour]),
    })),
    totals: { fromTheLegSquares: r3(f.smallTotal), inTheCASquare: r3(f.bigTotal) },
    blueRedInTheCASquare: r3(f.blueRed),
    greenYellowInTheCASquare: r3(f.greenYellow),
    match: f.match,
    gaps: {
      blueRedAgainstBC: r6(f.blueRedGap),
      greenYellowAgainstAB: r6(f.greenYellowGap),
      greenAgainstItsLegPiece: r6(f.greenGap),
      yellowAgainstItsLegPiece: r6(f.yellowGap),
    },
    piecesFillTheLegSquares: f.cutsFillLegs,
    piecesFillTheCASquare: f.cutsFillHyp,
  };
}

const degenerateNote = (g: Json): string =>
  g["degenerate"] === true
    ? "Two of the points coincide or a cut line is parallel, so the applet cannot build the picture; move the points apart. "
    : "";

export function actions(): GameActions {
  return {
    dissection: {
      describe:
        "Describe Böttcher's dissection for a triangle: give the corners A, B and C in board units, or omit them for the opening right triangle. Returns the side lengths, the three square areas, whether the angle at B is right, and for each colour the area cut from the leg squares against the copy inside the CA square. The picture proves a² + c² = b² exactly when `match` is true.",
      args: '{ "A": { "x": 225, "y": 235 }, "B": { "x": 275, "y": 235 }, "C": { "x": 275, "y": 145 } }',
      run: (args) => {
        const C = core();
        const base = C.start();
        const s = C.start({
          A: args["A"] === undefined ? base.A : pointArg(args["A"], "A"),
          B: args["B"] === undefined ? base.B : pointArg(args["B"], "B"),
          C: args["C"] === undefined ? base.C : pointArg(args["C"], "C"),
        });
        const g = geometry(C, s);
        return { ...saved(s), ...g, note: degenerateNote(g) + note(C) };
      },
    },

    move_vertex: {
      describe:
        "Drag one corner as the page does: A slides only horizontally (its y is ignored), C only vertically (its x is ignored) and B moves freely; name \"reset\" puts the opening triangle back. The point is kept on the board. Returns the position before and after, with the side lengths and whether the coloured pieces still match.",
      args: '{ "name": "B", "x": 300, "y": 220 }',
      run: (args) => {
        const C = core();
        const before = C.start();
        const raw = String(args["name"] ?? "").trim().toLowerCase();
        let after: Pyth361State;
        if (raw === "reset") {
          const moved = C.move(before, { type: "reset" });
          if (!moved) throw new Error("the core refused to reset the triangle");
          after = moved;
        } else {
          const name = raw.toUpperCase();
          if (!["A", "B", "C"].includes(name)) {
            throw new Error(`argument "name" must be A, B, C or reset, got ${JSON.stringify(args["name"])}`);
          }
          const p = C.clampPoint({ x: num(args, "x"), y: num(args, "y") });
          if (!p) throw new Error("the dragged point must have finite x and y");
          const moved = C.move(before, { type: "point", name, point: p });
          if (!moved) throw new Error(`the core refused to move ${name} to ${JSON.stringify(p)}`);
          after = moved;
        }
        const g = geometry(C, after);
        return {
          dragging: raw === "reset" ? "reset" : raw.toUpperCase(),
          before: { ...saved(before), ...geometry(C, before) },
          after: { ...saved(after), ...g },
          note: degenerateNote(g) + note(C),
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Böttcher's Second Dissection state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("saved Böttcher's Second Dissection position must be an object");
  const C = core();
  // A function declaration (not an arrow) so TypeScript narrows after it.
  function bad(why: string): never {
    throw new Error(`saved Böttcher's Second Dissection position: ${why}`);
  }
  const savedPoint = (key: string): Pt => {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };
  const A = savedPoint("A");
  const B = savedPoint("B");
  const Cp = savedPoint("C");
  const moves = state["moves"];
  if (!finite(moves) || moves < 0 || !Number.isInteger(moves)) {
    bad(`"moves" must be a whole number of moves, got ${JSON.stringify(moves)}`);
  }
  const explored = state["explored"];
  if (typeof explored !== "boolean") bad(`"explored" must be true or false, got ${JSON.stringify(explored)}`);
  const last = state["last"];
  if (typeof last !== "string") bad(`"last" must be the name of the last move, got ${JSON.stringify(last)}`);
  const s: Pyth361State = { A, B, C: Cp, moves, explored, last };
  const result = C.result(s);
  const g = geometry(C, s);
  return {
    valid: true,
    ...saved(s),
    ...g,
    result,
    finished: result === "done",
    note:
      degenerateNote(g) +
      "An exploration with no win or lose, done once the triangle has been changed. " +
      note(C),
  };
}
