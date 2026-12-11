/*
 * run_game_logic actions and saved-position reader for Fibonacci Dissection.
 *
 * Both call the game's real core (fibonacci-dissection/fibonacci-dissection-core.js,
 * copied into src/generated/cores/ at build time). A square is cut into two
 * right triangles and two four-sided pieces that are carried into a rectangle
 * whose area differs from the square's by one cell; the difference hides in a
 * thin parallelogram along the diagonal, as a gap or an overlap. The saved
 * position is {n, at: [{dx, dy} x 4], order, moves}. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
type Cell = [number, number];

interface State { n: number; at: { dx: number; dy: number }[]; order: number[]; moves: number; }

interface Piece {
  id: number; key: string; name: string; turns: boolean;
  cells: Cell[]; goalCells: Cell[]; from: Pt; to: Pt;
}

interface Facts {
  a: number; b: number; c: number; d: number;
  square: number; rectangle: number; kind: "gap" | "overlap"; sliver: Cell[];
}

interface CoreType {
  N_MIN: number; N_MAX: number; N_DEFAULT: number; HEIGHT: number; SNAP: number;
  VIEW_LEFT: number; VIEW_RIGHT: number; KEYS: string[];
  pieces(n: number): Piece[];
  area(poly: Pt[]): number;
  centreOf(state: State, id: number): Pt;
  turnAngle(piece: Piece, centre: Pt): number;
  placed(state: State, id: number): boolean;
  placedCount(state: State): number;
  shape(state: State, id: number): Pt[];
  start(options?: { n?: number }): State;
  move(state: State, m: { type: string; id: number; dx?: number; dy?: number }): State | null;
  result(state: State): string | null;
  facts(n: number): Facts;
}

// Cast through Record so this typechecks whether or not the generated registry has the entry yet.
const core = (): CoreType => {
  const entry = (cores as unknown as Record<string, { FibonacciDissectionCore: CoreType } | undefined>)["fibonacci-dissection"];
  if (!entry?.FibonacciDissectionCore) {
    throw new Error('the generated cores have no "fibonacci-dissection" entry: add it to scripts/build-index.mjs and rebuild');
  }
  return entry.FibonacciDissectionCore;
};

const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const asPoints = (cells: Cell[]): Pt[] => cells.map(([x, y]) => ({ x, y }));

function sizeArg(C: CoreType, args: Json): number {
  const n = num(args, "n", C.N_DEFAULT);
  if (!Number.isInteger(n) || n < C.N_MIN || n > C.N_MAX) {
    throw new Error(`argument "n" must be a whole number from ${C.N_MIN} to ${C.N_MAX}, got ${JSON.stringify(args.n)}`);
  }
  return n;
}

/** The two areas, the two slopes along the diagonal and the sliver, in grid cells. */
function numbers(C: CoreType, n: number) {
  const f = C.facts(n);
  return {
    n,
    square: { side: f.a, cells: f.square },
    rectangle: { width: f.b, height: f.d, cells: f.rectangle },
    rectangleMinusSquare: f.rectangle - f.square,
    sliver: {
      kind: f.kind,
      cornersInRectangleCells: f.sliver,
      areaInCells: r4(C.area(asPoints(f.sliver))),
      middleCornersFromDiagonalInCells: r4(1 / Math.hypot(f.b, f.d)),
    },
    slopesAcrossPerUp: {
      triangleLongSide: { across: f.c, up: f.a, value: r4(f.c / f.a) },
      fourSidedPieceSlant: { across: f.b - f.c, up: f.b, value: r4((f.b - f.c) / f.b) },
    },
  };
}

/** Where one piece is, according to the core. Distances are in board units. */
function pieceOut(C: CoreType, state: State, id: number) {
  const p = C.pieces(state.n)[id];
  const centre = C.centreOf(state, id);
  const placed = C.placed(state, id);
  const fromHome = Math.hypot(centre.x - p.from.x, centre.y - p.from.y);
  // As in the core's shape(): a triangle is drawn unturned near home, turned a quarter in place.
  const turned = !p.turns ? 0 : placed ? 90 : fromHome < C.SNAP ? 0 : (C.turnAngle(p, centre) * 180) / Math.PI;
  return {
    piece: p.key,
    name: p.name,
    placed,
    offsetFromCut: { dx: r4(state.at[id].dx), dy: r4(state.at[id].dy) },
    stillToMove: { dx: r4(p.to.x - centre.x), dy: r4(p.to.y - centre.y) },
    distanceToPlace: r4(Math.hypot(p.to.x - centre.x, p.to.y - centre.y)),
    turnedDegrees: r4(turned),
  };
}

export function actions(): GameActions {
  return {
    dissection: {
      describe:
        "For size `n` (2 to 10, default 5): the square's and rectangle's sides and cell counts, whether the thin parallelogram along the diagonal is a gap or an overlap and its area, the two slopes that fail to match, and each piece's corners in grid cells (x across, y down) before and after.",
      args: '{ "n": 5 }',
      run: (args) => {
        const C = core();
        const n = sizeArg(C, args);
        return {
          ...numbers(C, n),
          pieces: C.pieces(n).map((p) => ({
            piece: p.key,
            turnsAQuarter: p.turns,
            areaInCells: r4(C.area(asPoints(p.cells))),
            cornersInSquare: p.cells,
            cornersInRectangle: p.goalCells,
          })),
        };
      },
    },

    drag_piece: {
      describe:
        "On a fresh square of size `n`, put the middle of piece `piece` (red, pink, blue or green) `dx` board units right and `dy` down from where it was cut, and report whether it clicks into place, how far it still is, and how far a triangle has turned. Omit dx and dy to get the offset that takes it exactly to its place.",
      args: '{ "n": 5, "piece": "red", "dx": 100, "dy": 0 }',
      run: (args) => {
        const C = core();
        const n = sizeArg(C, args);
        const id = C.KEYS.indexOf(String(args.piece));
        if (id < 0) throw new Error(`argument "piece" must be one of ${C.KEYS.join(", ")}, got ${JSON.stringify(args.piece)}`);
        const exact = args.dx === undefined && args.dy === undefined;
        const next = C.move(C.start({ n }), exact ? { type: "place", id } : { type: "drag", id, dx: num(args, "dx"), dy: num(args, "dy") });
        if (!next) throw new Error("the core refused that move");
        return {
          n,
          ...pieceOut(C, next, id),
          snapDistance: C.SNAP,
          note: `A piece clicks into place when its middle is less than ${C.SNAP} board units from its goal; its middle is kept on the visible board.`,
        };
      },
    },
  };
}

/** The saved position, checked field by field. */
function savedState(C: CoreType, state: Json): State {
  const bad = (what: string): never => {
    throw new Error(`saved Fibonacci Dissection position: ${what}`);
  };
  const { n, at, order, moves } = state;
  if (typeof n !== "number" || !Number.isInteger(n) || n < C.N_MIN || n > C.N_MAX) {
    bad(`"n" must be a whole number from ${C.N_MIN} to ${C.N_MAX}, got ${JSON.stringify(n)}`);
  }
  if (!Array.isArray(at) || at.length !== 4) bad('"at" must be a list of four offsets {dx, dy}');
  const pieces = C.pieces(n as number);
  const offsets = (at as unknown[]).map((o, i) => {
    if (!isPlain(o) || !Number.isFinite(o.dx) || !Number.isFinite(o.dy)) {
      return bad(`"at"[${i}] must have finite dx and dy, got ${JSON.stringify(o)}`);
    }
    const dx = o.dx as number, dy = o.dy as number;
    const x = pieces[i].from.x + dx, y = pieces[i].from.y + dy;
    if (x < C.VIEW_LEFT - 1e-6 || x > C.VIEW_RIGHT + 1e-6 || y < -1e-6 || y > C.HEIGHT + 1e-6) {
      bad(`"at"[${i}] puts the ${pieces[i].name} off the board`);
    }
    return { dx, dy };
  });
  if (!Array.isArray(order) || order.length !== 4 || [0, 1, 2, 3].some((id) => !order.includes(id))) {
    bad(`"order" must list the pieces 0, 1, 2, 3 once each, got ${JSON.stringify(order)}`);
  }
  if (typeof moves !== "number" || !Number.isInteger(moves) || moves < 0) {
    bad(`"moves" must be a whole number, 0 or more, got ${JSON.stringify(moves)}`);
  }
  return { n: n as number, at: offsets, order: order as number[], moves: moves as number };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Fibonacci Dissection state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Fibonacci Dissection position must be an object {n, at, order, moves}");
  const C = core();
  const s = savedState(C, state);
  const result = C.result(s);
  return {
    ...numbers(C, s.n),
    pieces: [0, 1, 2, 3].map((id) => pieceOut(C, s, id)),
    placedCount: C.placedCount(s),
    topPiece: C.KEYS[s.order[3]],
    dragUpdates: s.moves,
    finished: result === "done",
    result,
    note:
      "dragUpdates counts every position update while pieces were dragged or nudged, not separate moves. The page is a demo: nothing is won or lost, and it is done when all four pieces are in the rectangle. Let the learner look along the diagonal before naming the sliver.",
  };
}
