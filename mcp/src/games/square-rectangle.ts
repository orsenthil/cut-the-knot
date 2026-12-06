/*
 * run_game_logic actions and saved-position reader for Square Rectangle: a
 * square and a slanted rectangle of equal area, cut into the same pieces. All
 * geometry comes from SquareRectangleCore (figure / move / status / area),
 * copied into src/generated at build time. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type S = { a: number; b: number; u: number; colorful: boolean; explored: boolean; moves: number };
type Piece = { name: string; color: number | null; square: P[]; rect: P[]; shift: P };
type Figure = {
  s: number; w: number; A: P; B: P; C: P; D: P; U: P; cut: boolean; pieces: Piece[];
  E: P; F: P; t: number; strips: number; length: number; width: number; ratio: number; tiny: number;
};
type Core = {
  BASE: number; MIN_SIDE: number; MAX_SIDE: number; A_MIN: number; U_MIN: number; X_MAX: number;
  SLACK: number; TINY: number;
  start(): S; range(s: S, name: string): [number, number]; move(s: S, name: string, x: number): S;
  figure(s: S): Figure; status(s: S): string; area(poly: P[]): number;
};
const core = (): Core =>
  (cores as unknown as Record<string, { SquareRectangleCore: Core }>)["square-rectangle"].SquareRectangleCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt = (p: P): P => ({ x: r6(p.x), y: r6(p.y) });

function whole(v: unknown, label: string, lo: number, hi: number): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`${label} must be a whole number from ${lo} to ${hi}`);
  }
  return v;
}

/** A, B and U as the page can hold them: whole units, on the board. */
function points(C: Core, v: Json, label: (k: string) => string): { a: number; b: number; u: number } {
  const a = whole(v.a, label("a"), C.A_MIN, C.X_MAX - C.MIN_SIDE);
  const b = whole(v.b, label("b"), a + C.MIN_SIDE, Math.min(C.X_MAX, a + C.MAX_SIDE));
  const u = whole(v.u, label("u"), C.U_MIN, C.X_MAX);
  return { a, b, u };
}

/** The opening picture, with whichever of a, b and u the caller gives. */
function fromArgs(C: Core, args: Json): S {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const o = C.start();
  const pick = (k: "a" | "b" | "u") => (args[k] === undefined ? o[k] : args[k]);
  return { ...o, ...points(C, { a: pick("a"), b: pick("b"), u: pick("u") }, (k) => `argument "${k}"`) };
}

function whyNotCut(C: Core, f: Figure): string {
  return f.w > f.s
    ? `AU is longer than AB, but U is no more than ${C.SLACK} units past B. The cuts would still work here; the applet and the page wait a little longer.`
    : "U is not to the right of B. The page draws the cuts only when AU is longer than AB, which means a rectangle more than twice as long as wide.";
}

function picture(C: Core, s: S): Json {
  const f = C.figure(s);
  const out: Json = {
    slidingPoints: { a: s.a, b: s.b, u: s.u },
    corners: { A: pt(f.A), B: pt(f.B), C: pt(f.C), D: pt(f.D), U: pt(f.U) },
    squareSide: f.s, AU: f.w, squareArea: f.s * f.s, cut: f.cut, statusLine: C.status(s),
  };
  if (!f.cut) return { ...out, pieceCount: 0, whyNotCut: whyNotCut(C, f) };
  return {
    ...out,
    corners: { ...(out.corners as Json), E: pt(f.E), F: pt(f.F) },
    rectangle: { name: "DEFU", length: r6(f.length), width: r6(f.width), area: r6(f.length * f.width),
      lengthOverWidth: r6(f.ratio) },
    cutSpacingDownSquare: r6(f.t), AUOverSide: r6(f.w / f.s),
    pieceCount: f.pieces.length, piecesTooSmallToSee: f.tiny,
    pieces: f.pieces.map((p) => ({
      name: p.name, stays: p.shift.x === 0 && p.shift.y === 0, slide: pt(p.shift),
      area: r6(C.area(p.square)), tooSmallToSee: C.area(p.square) < C.TINY,
    })),
  };
}

const UNITS = "Board units, y pointing down. a, b, u are the places of A, B and U along their line.";

export function actions(): GameActions {
  return {
    picture: {
      describe: `The square ABCD, the rectangle DEFU of equal area and every piece with the slide that carries it from one to the other. Give whole numbers a, b, u (defaults are the opening picture): a at least 95, b - a from 50 to 180, b at most 590, u from 10 to 590.`,
      args: '{ "a": 120, "b": 240, "u": 481 }',
      run: (args) => {
        const C = core();
        return { ...picture(C, fromArgs(C, args)), note: `${UNITS} A slide is a translation (x right, y down); no piece turns.` };
      },
    },
    move_point: {
      describe: "Slide one of A, B or U along the line to x, exactly as the page allows (rounded to a whole unit and kept in range), and report the picture before and after. Optional a, b, u set the starting picture.",
      args: '{ "point": "U", "x": 560 }',
      run: (args) => {
        const C = core(), s = fromArgs(C, args), name = args.point, x = args.x;
        if (name !== "A" && name !== "B" && name !== "U") throw new Error('"point" must be "A", "B" or "U"');
        if (typeof x !== "number" || !Number.isFinite(x)) throw new Error('"x" must be a number');
        const next = C.move(s, name, x), key = name.toLowerCase() as "a" | "b" | "u";
        const before = C.figure(s), [lo, hi] = C.range(s, name);
        return {
          point: name, askedFor: x, landedAt: next[key], allowedRange: [lo, hi], changed: next !== s,
          pieceCountBefore: before.cut ? before.pieces.length : 0, after: picture(C, next),
        };
      },
    },
    check_pieces: {
      describe: "Measure with the core's area function that the pieces add up to the square and to the rectangle, and that each keeps its area as it slides. Optional a, b, u as in picture.",
      args: '{ "u": 570 }',
      run: (args) => {
        const C = core(), s = fromArgs(C, args), f = C.figure(s);
        if (!f.cut) return { cut: false, whyNotCut: whyNotCut(C, f), statusLine: C.status(s) };
        const inSquare = f.pieces.map((p) => C.area(p.square)), inRect = f.pieces.map((p) => C.area(p.rect));
        const sum = (v: number[]) => v.reduce((x, y) => x + y, 0);
        return {
          cut: true, pieceCount: f.pieces.length, squareArea: f.s * f.s, rectangleArea: r6(f.length * f.width),
          sumOfPiecesInSquare: r6(sum(inSquare)), sumOfPiecesInRectangle: r6(sum(inRect)),
          largestAreaChangeOfOnePiece: r6(Math.max(...inSquare.map((v, i) => Math.abs(v - inRect[i])))),
          pieces: f.pieces.map((p) => ({ name: p.name, cornersInSquare: p.square.map(pt), cornersInRectangle: p.rect.map(pt), slide: pt(p.shift) })),
          note: `${UNITS} Matching areas are a check on the numbers; that the pieces cover both shapes without overlapping follows from the cuts and slides.`,
        };
      },
    },
    piece_counts: {
      describe: "Keep the square (optional a, b) and run U through every whole position on the board: the stretches of U over which the number of pieces stays the same. Count 0 means only the square is drawn.",
      args: '{ "a": 120, "b": 240 }',
      run: (args) => {
        const C = core(), s = fromArgs(C, args);
        const runs: { pieceCount: number; uFrom: number; uTo: number; AUFrom: number; AUTo: number }[] = [];
        for (let u = C.U_MIN; u <= C.X_MAX; u++) {
          const f = C.figure({ ...s, u }), n = f.cut ? f.pieces.length : 0, last = runs[runs.length - 1];
          if (last && last.pieceCount === n) { last.uTo = u; last.AUTo = u - s.a; }
          else runs.push({ pieceCount: n, uFrom: u, uTo: u, AUFrom: u - s.a, AUTo: u - s.a });
        }
        return { a: s.a, b: s.b, squareSide: s.b - s.a, stretches: runs };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Square Rectangle state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Square Rectangle position must be an object");
  const C = core(), o = C.start();
  const flag = (k: string): boolean => {
    if (typeof state[k] !== "boolean") throw new Error(`saved ${k} must be true or false`);
    return state[k] as boolean;
  };
  const colorful = flag("colorful"), explored = flag("explored");
  const moves = whole(state.moves, "saved moves", 0, Number.MAX_SAFE_INTEGER);
  const s: S = { ...points(C, state, (k) => `saved ${k}`), colorful, explored, moves };
  /* Each move changes one thing, and Reset puts all back with the count. */
  const changed = [s.a !== o.a, s.b !== o.b, s.u !== o.u, colorful !== o.colorful].filter(Boolean).length;
  if (changed > moves) throw new Error("saved picture differs from the opening one by more than its moves allow");
  if (moves > 0 && !explored) throw new Error("a saved picture with moves must be marked explored");
  return {
    stateVersion, colorful, explored, moves, openingPicture: changed === 0,
    ...picture(C, s),
    note: `${UNITS} The reading is rebuilt from a, b, u and the Colorful box. This is a demonstration with nothing to win: the question is where each piece of the square goes, and how the number of pieces changes as the rectangle gets longer.`,
  };
}
