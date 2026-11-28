/*
 * run_game_logic actions and saved-position reader for Parallelogram Law.
 *
 * The real core is parallelogram-law/parallelogram-law-core.js, copied into
 * src/generated/cores/ at build time. Three draggable corners A, B and C
 * define one parallelogram with fourth corner D = A + C - B. With side vectors
 * u = B-A and v = C-B the diagonals are u+v and v-u, so the squares on the two
 * diagonals add to 2(|u|²+|v|²): exactly the squares on all four sides. The
 * law of cosines has the ±2|u||v|cosθ mixed terms cancelling; at a rectangle
 * that term is zero and the two diagonals are equal (Pythagoras). The applet
 * also repeats one tile in a 6-by-6 lattice, skipping the middle cell, using
 * two colourings of the same two square outlines.
 *
 * Every number below is measured by that core: the example corners are the
 * ones the live page saved in porting/live-fixtures/parallelogram-law.json,
 * coordinates in the page's 500 x 450 board with y downward. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Handle = "A" | "B" | "C";
type Handles = Record<Handle, Pt>;
type State = Handles & { moves: number; explored: boolean };
type Lengths = {
  a: Pt; b: Pt;
  sidesOnePair: number; sides: number; diagonals: number;
  sideLengths: number[]; diagonalLengths: number[];
};
type Cosines = {
  plus: number; minus: number; triangle: number; cos: number; interiorCos: number;
};
type Tile = {
  i: number; j: number; variant: string;
  points: Record<string, Pt>;
  fills: { draw: unknown[]; extra: unknown[] };
  squares: unknown[];
};
type Picture = { u: Pt; v: Pt; tiles: Tile[] };
type Core = {
  WIDTH: number; HEIGHT: number;
  START: Handles;
  start(options?: Partial<Handles>): State;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  dot(p: Pt, q: Pt): number;
  dist2(p: Pt): number;
  translate(p: Pt, q: Pt, r: Pt): Pt;
  lengths(s: State): Lengths;
  lawOfCosines(s: State): Cosines | null;
  picture(s: State): Picture;
  result(s: State): string | null;
};

const core = (): Core =>
  cores["parallelogram-law"].ParallelogramLawCore as unknown as Core;

/** The page's saved picture, used when an action omits a corner. */
const FIXTURE: State = {
  A: { x: 203, y: 222.85714285714286 },
  B: { x: 290, y: 202.85714285714286 },
  C: { x: 250, y: 192.85714285714286 },
  moves: 1,
  explored: true,
};

/** u = (100, 0) and v = (0, -100): a right angle at B, so a square. */
const RECTANGLE: Handles = {
  A: { x: 200, y: 300 },
  B: { x: 300, y: 300 },
  C: { x: 300, y: 200 },
};

const HANDLES: Handle[] = ["A", "B", "C"];

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A corner given as { x, y } or [x, y], with finite coordinates. */
function pointArg(raw: unknown, label: string, fallback: Pt): Pt {
  if (raw === undefined || raw === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`argument "${label}" must be [x, y] or { x, y }`);
    x = Number(raw[0]);
    y = Number(raw[1]);
  } else if (isPlain(raw)) {
    x = Number(raw.x);
    y = Number(raw.y);
  } else {
    throw new Error(`argument "${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** A real core state; omitted corners use `defaults`, and start() clamps them. */
function readState(C: Core, raw: Json, defaults: Handles = FIXTURE): State {
  if (!isPlain(raw)) throw new Error("arguments must be an object of corners, moves and explored");
  const corners = {} as Handles;
  for (const name of HANDLES) {
    corners[name] = pointArg(raw[name], name, defaults[name]);
  }
  const s = C.start(corners);
  const rawMoves = raw.moves === undefined ? 0 : Number(raw.moves);
  if (!Number.isFinite(rawMoves) || !Number.isInteger(rawMoves) || rawMoves < 0) {
    throw new Error(`argument "moves" must be a non-negative integer, got ${JSON.stringify(raw.moves)}`);
  }
  if (raw.explored !== undefined && typeof raw.explored !== "boolean") {
    throw new Error(`argument "explored" must be a boolean, got ${JSON.stringify(raw.explored)}`);
  }
  s.moves = rawMoves;
  s.explored = raw.explored === true;
  return s;
}

type Measure = {
  L: Lengths; K: Cosines | null;
  gap: number; relativeGap: number; holds: boolean; tol: number;
};

/** All the numbers the page could want, taken straight from the core. */
function measure(C: Core, s: State): Measure {
  const L = C.lengths(s);
  const K = C.lawOfCosines(s);
  const tol = 1e-9;
  const scale = Math.max(1, L.sides, L.diagonals);
  const gap = L.diagonals - L.sides;
  return { L, K, gap, relativeGap: Math.abs(gap) / scale, holds: Math.abs(gap) < tol * scale, tol };
}

function cosView(m: Measure) {
  const K = m.K;
  if (!K) return null;
  const cancellationGap = K.plus + K.minus - m.L.sides;
  return {
    angleCos: r6(K.cos),
    interiorAngleCos: r6(K.interiorCos),
    diagonalSquares: { AC: r6(K.plus), BD: r6(K.minus), triangleSide: r6(K.triangle) },
    cancellationGap: sig(cancellationGap),
    cancellationHolds: Math.abs(cancellationGap) < m.tol * Math.max(1, m.L.sides),
    triangleMatchesPlus: Math.abs(K.triangle - K.plus) < m.tol * Math.max(1, Math.abs(K.plus)),
    interiorCosineOpposite: Math.abs(K.interiorCos + K.cos) < 1e-9,
    rightAngle: Math.abs(K.cos) < 1e-9,
    equalDiagonals: Math.abs(K.plus - K.minus) < m.tol * Math.max(1, Math.abs(K.plus)),
  };
}

function reading(C: Core, s: State) {
  const m = measure(C, s);
  const squares = {
    sideVectors: { AB: pt(m.L.a), BC: pt(m.L.b) },
    sideLengths: m.L.sideLengths.map(r6),
    diagonalLengths: m.L.diagonalLengths.map(r6),
    sidesOnePair: r6(m.L.sidesOnePair),
    sidesAllFour: r6(m.L.sides),
    diagonals: r6(m.L.diagonals),
  };
  return {
    handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    fourthCorner: pt(C.translate(s.A, s.C, s.B)),
    squares,
    identity: {
      holds: m.holds,
      gap: sig(m.gap),
      relativeGap: sig(m.relativeGap),
      tolerance: m.tol,
    },
    cosines: cosView(m),
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const SAVED_ARGS = JSON.stringify(FIXTURE);
const IDENTITY_NOTE =
  "The core's lengths() takes u = B-A and v = C-B, puts the fourth corner at A+C-B and squares all four sides and both diagonals. The diagonals are u+v and v-u, so their squared lengths add to 2(|u|²+|v|²), exactly the four side squares; counting only the two sides meeting at one corner gives half that total. The page's wording is right if 'sides' means all four.";
const COSINE_NOTE =
  "The core's lawOfCosines() gives the diagonals as |u|²+|v|² ± 2|u||v|cosθ. Adding them cancels the mixed term, which is the parallelogram law; for triangle A-B-C the interior angle at B uses -u, so its cosine is the negative of the angle between u and v. In a rectangle cosθ = 0, the diagonals are equal and the identity becomes Pythagoras.";
const LATTICE_NOTE =
  "picture() repeats one coloured tile over the applet's i,j = -3..2 grid, skipping the middle cell, and switches between its Draw and ExtraDraw colourings when (i+j+9)%3 == 1. Both colourings use the same two square outlines; the translation steps come from the core's own geometry, so the copies meet edge to edge.";

export function actions(): GameActions {
  return {
    square_area_identity: {
      describe:
        "For three corners A, B and C of a parallelogram ({ x, y } or [x, y] on the page's 500 x 450 board; omit any for the position the live page saved), the core puts the fourth corner at A+C-B and measures the squares on all four sides and on the two diagonals. It reports both totals, their gap and whether the parallelogram-law identity holds; a bad point or move count is rejected and off-board corners are clamped.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...reading(C, s),
          note: `${IDENTITY_NOTE} Explore this by dragging a corner: the two diagonal squares sway but their total stays fixed.`,
        };
      },
    },

    law_of_cosines_cancellation: {
      describe:
        "On the same parallelogram, measure both diagonals with the real core's law-of-cosines step: |u|²+|v|² plus or minus 2|u||v|cosθ. The action reports both diagonal squares, their mixed-term cancellation, the triangle's interior cosine at B (the opposite sign), and whether the figure is a rectangle. It rejects a flat parallelogram with a zero side vector, where those cosines do not exist.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        if (r.cosines === null) {
          throw new Error("A, B and C need two non-zero side vectors before the law of cosines applies");
        }
        return {
          handles: r.handles,
          fourthCorner: r.fourthCorner,
          cosines: r.cosines,
          squares: r.squares,
          identity: r.identity,
          moves: r.moves,
          explored: r.explored,
          result: r.result,
          note: `${COSINE_NOTE} The cosine here is measured from the corner vectors, not assumed from a drawing.`,
        };
      },
    },

    rectangle_case: {
      describe:
        "Take A, B and C with perpendicular neighbouring sides (the default is the square A=(200,300), B=(300,300), C=(300,200); supply any three corners to check another rectangle). The core's law of cosines then has cosine zero, so both diagonals have the same square and the two-diagonal total equals Pythagoras on one pair of sides. A figure whose cosine is not zero is rejected rather than reported as a rectangle.",
      args: JSON.stringify(RECTANGLE),
      run: (args) => {
        const C = core();
        const s = readState(C, args, RECTANGLE);
        const m = measure(C, s);
        if (m.K === null || Math.abs(m.K.cos) > 1e-9) {
          throw new Error(
            `the neighbouring sides are not perpendicular (cos ${r6(m.K?.cos ?? NaN)}); pass a rectangle A, B, C`,
          );
        }
        const r = reading(C, s);
        return {
          ...r,
          pythagoras: {
            legs: r.squares.sideLengths,
            sumOfLegSquares: r.squares.sidesOnePair,
            diagonalSquare: r.cosines?.diagonalSquares.AC ?? null,
            bothDiagonalsEqual: r.cosines?.equalDiagonals === true,
            holds: Math.abs(m.K.plus - m.L.sidesOnePair) < m.tol * Math.max(1, m.L.sidesOnePair),
          },
          note: `${COSINE_NOTE} This picture has cosθ = 0, so each diagonal square equals the sum of the squares on the two perpendicular sides.`,
        };
      },
    },

    tessellation_lattice: {
      describe:
        "Rebuild the applet's 6-by-6 tessellation from the same three corners: the core makes 35 translated tiles (the middle cell is skipped), alternating its two colourings by (i+j+9)%3 == 1. The action gives the core's two translation steps, the colouring counts and a check that every tile corner is exactly its translated copy; both colourings keep the same two square outlines. Bad corners or move counts are rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const pic = C.picture(s);
        const translationErrors = pic.tiles.map((t) => {
          const offset = C.add(C.mul(pic.u, t.i), C.mul(pic.v, t.j));
          const expected = C.add(s.A, offset);
          return C.dist2(C.sub(t.points.A, expected));
        });
        const maxTranslationError = Math.max(...translationErrors);
        const extra = pic.tiles.filter((t) => t.variant === "extra").length;
        const patternHolds = pic.tiles.every(
          (t) => t.variant === ((t.i + t.j + 9) % 3 === 1 ? "extra" : "draw"),
        );
        return {
          handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          latticeStep: { u: pt(pic.u), v: pt(pic.v) },
          cellCount: pic.tiles.length,
          skippedMiddle: !pic.tiles.some((t) => t.i === 0 && t.j === 0),
          variants: { draw: pic.tiles.length - extra, extra },
          patternHolds,
          everyCellTranslated: maxTranslationError < 1e-9,
          maxTranslationError: sig(maxTranslationError),
          squareOutlinesPerTile: pic.tiles[0]?.squares.length ?? 0,
          fillCounts: {
            draw: pic.tiles[0]?.fills.draw.length ?? 0,
            extra: pic.tiles[0]?.fills.extra.length ?? 0,
          },
          sampleCells: pic.tiles.slice(0, 3).map((t) => ({
            i: t.i, j: t.j, variant: t.variant, A: pt(t.points.A),
          })),
          moves: s.moves,
          explored: s.explored,
          note: LATTICE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Parallelogram Law state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The exact fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    moves: s.moves,
    explored: s.explored,
    // The core's reading of the same picture.
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the three draggable corners, the move count and the explored flag; the core restores the fourth corner A+C-B and measures the four side squares, the two diagonal squares, the law-of-cosines cancellation and the play result from them. "
        + `${IDENTITY_NOTE} ${COSINE_NOTE}`,
    },
  };
}
