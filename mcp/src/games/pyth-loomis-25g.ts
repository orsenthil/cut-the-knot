/*
 * run_game_logic actions and saved-position reader for Versluys' Proof by
 * Dissection (Loomis' geometric proof #25).
 *
 * The real core is pyth-loomis-25g/pyth-loomis-25g-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Board coordinates are those of the page's 550 x 500 SVG, y downward. Five
 * polygons are cut from the two leg squares and merely translated into the
 * square on AB, so their total area is both a² + b² and c². The applet's
 * CollectEqual() is empty, so nearly equal legs draw no pieces, and its
 * Intersect returns NaN on nearly parallel hint lines. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt; angle: number;
  hint: boolean; moves: number; explored: boolean;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; rotated: boolean;
  aIsGreater: boolean; legsAreEqual: boolean; bc: number; ac: number;
  poly: Pt[][]; transPoly: Pt[][]; hintLines: Pt[][];
  colors: { poly: number[]; transPoly: number[] };
  squares: { legA: Pt[]; legB: Pt[]; hyp: Pt[] };
  finiteGeometry: boolean;
};
type Facts = {
  a: number; b: number; c: number; rightAngle: number; theta: number;
  aIsGreater: boolean; legsAreEqual: boolean;
  polySum: number; transSum: number; legSquares: number; hypSquare: number;
  pythResidual: number; finiteGeometry: boolean; hintCount: number; pieces: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number; ANGLE_A: number;
  HANDLES: string[]; OPTION_NAMES: string[]; COLORS: number;
  copy(p: Pt): Pt; finite(p: Pt | null | undefined): boolean;
  dist(p: Pt, q: Pt): number; signedArea(points: Pt[]): number;
  findOrientation(a: Pt, b: Pt, c: Pt): number;
  computeC(a: Pt, b: Pt, angle: number): Pt;
  start(options?: Json): State;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  compute(state: State): Geometry | null;
  facts(state: State): Facts | null;
  hintSegments(lines: Pt[][]): Pt[][];
};

const core = (): Core => cores["pyth-loomis-25g"].PythLoomis25GCore as unknown as Core;

/* The core keeps full precision; only what the tutor prints is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const shape = (list: Pt[][]): (Pt | null)[][] => list.map((poly) => poly.map(pt));
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;
const close = (x: number, y: number, scale = 1): boolean =>
  Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= TOL * Math.max(1, Math.abs(scale));

function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function numArg(args: Json, key: string, fallback: number, min = -Infinity, max = Infinity): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be a finite number in [${min}, ${max}], got ${JSON.stringify(v)}`);
  }
  return n;
}

function intArg(args: Json, key: string, fallback: number): number {
  const n = numArg(args, key, fallback, 0, 1e6);
  if (!Number.isInteger(n)) throw new Error(`argument "${key}" must be an integer, got ${JSON.stringify(args[key])}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** The angle at A in degrees; the applet starts at 30 degrees. */
function degArg(args: Json, key: string, fallback: number): number {
  return (numArg(args, key, fallback, 0.1, 89.9) * Math.PI) / 180;
}

/**
 * A real core state. A, B and C may be given; angleDegrees instead rebuilds C
 * from A and B at that angle with the core's own ComputeC. The core's Intersect
 * can return NaN for very thin triangles, so the computed C is checked.
 */
function readState(C: Core, args: Json, where: string): { s: State; g: Geometry; f: Facts } {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const fresh = C.start();
  const A = pointArg(args, "A", fresh.A);
  const B = pointArg(args, "B", fresh.B);
  const explicitDeg = args.angleDegrees !== undefined && args.angleDegrees !== null;
  const angle = explicitDeg
    ? degArg(args, "angleDegrees", 30)
    : numArg(args, "angle", fresh.angle, 1e-4, Math.PI - 1e-4);
  const built = C.computeC(A, B, angle);
  if (!C.finite(built)) throw new Error(`${where}: the core cannot rebuild C from A, B and that angle`);
  const c = explicitDeg ? built : pointArg(args, "C", built);
  const s = C.start({ hint: boolArg(args, "hint", false) });
  s.A = A; s.B = B; s.C = c; s.angle = angle;
  s.moves = intArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  const g = C.compute(s);
  const f = C.facts(s);
  if (!g || !f) throw new Error(`${where}: the core cannot draw this triangle`);
  return { s, g, f };
}

/** The branch of Collect the applet actually takes for one picture. */
const branchOf = (g: Geometry, f: Facts): string =>
  g.aIsGreater ? "CollectAIsGreater" : f.legsAreEqual ? "CollectEqual" : "CollectBIsGreater";

/** What every action and position() says about one legal picture. */
function reading(C: Core, s: State, g: Geometry, f: Facts) {
  const scale = Math.max(1, f.c * f.c);
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      a: r6(f.a), b: r6(f.b), c: r6(f.c),
      angleAtA: r6(s.angle), rightDot: r6(f.rightAngle),
      rightAtC: close(f.rightAngle, 0, f.c * f.c),
    },
    options: {
      hint: s.hint, moves: s.moves, explored: s.explored, result: C.result(s),
    },
    pieces: {
      count: f.pieces, finiteGeometry: f.finiteGeometry,
      branch: branchOf(g, f), aIsGreater: g.aIsGreater,
      legsAreEqual: f.legsAreEqual, legGap: r6(Math.abs(f.a - f.b)),
      hintLines: f.hintCount,
    },
    pythagoras: {
      legSquares: r6(f.legSquares), hypSquare: r6(f.hypSquare),
      residual: r6(f.pythResidual), holds: close(f.pythResidual, 0, scale),
    },
  };
}

/** The saved position from porting/live-fixtures/pyth-loomis-25g.json. */
const SAVED_ARGS =
  '{"A":{"x":187.33333333333334,"y":281.25},"B":{"x":346.66666666666663,"y":281.25},' +
  '"C":{"x":306.83333333333337,"y":212.2566428318397},' +
  '"angle":0.5235987755982988,"hint":false,"moves":1,"explored":true}';

const TILING_NOTE =
  "Compute builds three outward squares on the sides of the right triangle. CollectAIsGreater or CollectBIsGreater cuts five polygons from the two leg squares; translating each one by a single offset puts a congruent copy in the square on AB. The core's areas therefore satisfy a² + b² = c², which is Versluys' dissection proof of the Pythagorean theorem.";
const GAP_NOTE =
  "CollectEqual() is an empty method in the applet: if the legs differ by less than half a board unit and BC is not the longer leg, no pieces are collected at all. The theorem still holds, but the page's claim that the picture works for every right triangle is a little too generous; near exactly 45 degrees floating-point round-off decides which branch runs.";
const HINT_NOTE =
  "The Hint checkbox draws five guide lines through the cut points. GeoSDoub.Intersect returns (NaN, NaN) when the cross product of two directions is below 1, so at extremely thin angles one of the five lines has non-finite endpoints and cannot be drawn; the pieces themselves still tile the squares.";
const MOVE_NOTE =
  "Dragging C snaps it onto the circle with diameter AB (Thales' theorem) and updates the angle at A; dragging A or B holds that angle fixed and rebuilds C. After any point drag the applet swaps A and B when FindOrientation is positive, while dragging the whole shape only translates it. Every accepted move sets explored and result 'done'; Reset returns to the opening picture.";

export function actions(): GameActions {
  return {
    five_piece_dissection: {
      describe:
        "Rebuild the five-piece dissection with the real core and check that pure translations of the pieces fill the square on AB. Optional A, B and C are { x, y } or [x, y] on the 550 x 500 board (y downward); angle, hint, moves and explored are optional saved options, and angleDegrees instead rebuilds C. The action reports each piece against its copy, the two leg-square areas against the piece sum, and a² + b² against c².",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const scale = Math.max(1, f.c * f.c);
        const pieces = g.poly.map((piece, i) => {
          const copy = g.transPoly[i] ?? [];
          const dx = copy.length ? copy[0].x - piece[0].x : NaN;
          const dy = copy.length ? copy[0].y - piece[0].y : NaN;
          const area = Math.abs(C.signedArea(piece));
          const copyArea = Math.abs(C.signedArea(copy));
          const pureTranslation = copy.length === piece.length && piece.length >= 3 && copy.every((p, j) =>
            close(p.x - piece[j].x, dx, scale) && close(p.y - piece[j].y, dy, scale));
          return {
            vertices: piece.length,
            piece: shape([piece])[0], copy: shape([copy])[0],
            area: r6(area), copyArea: r6(copyArea),
            offset: { dx: r6(dx), dy: r6(dy) },
            sameArea: close(area, copyArea, scale),
            pureTranslation,
          };
        });
        const squareArea = (corners: Pt[]): number => Math.abs(C.signedArea(corners));
        return {
          ...reading(C, s, g, f),
          dissection: {
            squares: {
              legA: r6(squareArea(g.squares.legA)),
              legB: r6(squareArea(g.squares.legB)),
              hyp: r6(squareArea(g.squares.hyp)),
            },
            pieces,
            pieceSum: r6(f.polySum), copySum: r6(f.transSum),
            coversLegSquares: close(f.polySum, f.legSquares, scale),
            fillsHypSquare: close(f.transSum, f.hypSquare, scale),
            allCopiesAreTranslations: pieces.length === 5 && pieces.every((p) => p.pureTranslation && p.sameArea),
          },
          note: TILING_NOTE,
        };
      },
    },

    equal_legs_gap: {
      describe:
        "Compare a scalene right triangle with one whose two legs differ by less than half a board unit, using the core's own Collect dispatch. Points and options are validated as in five_piece_dissection; angleDegrees (0.1 to 89.9, default 44.9) sets the angle at A and rebuilds C, while the control always uses 30 degrees. The action reports the branch, leg gap and piece count of each picture, including the empty CollectEqual case.",
      args: '{"angleDegrees":44.9}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("argument must be an object of angles and options");
        const target = readState(C, args, "argument");
        const control = readState(C, { ...args, angleDegrees: 30 }, "control");
        const summary = (x: { s: State; g: Geometry; f: Facts }, deg: number) => ({
          angleDegrees: deg,
          a: r6(x.f.a), b: r6(x.f.b), legGap: r6(Math.abs(x.f.a - x.f.b)),
          shorterThanHalf: Math.abs(x.f.a - x.f.b) < 0.5,
          legsAreEqual: x.f.legsAreEqual, aIsGreater: x.g.aIsGreater,
          branch: branchOf(x.g, x.f), pieces: x.f.pieces,
          finiteGeometry: x.f.finiteGeometry,
          pieceSum: r6(x.f.polySum), copySum: r6(x.f.transSum),
          pythagorasHolds: close(x.f.pythResidual, 0, Math.max(1, x.f.c * x.f.c)),
        });
        const deg = args.angleDegrees === undefined || args.angleDegrees === null
          ? 44.9 : numArg(args, "angleDegrees", 44.9, 0.1, 89.9);
        return {
          ...reading(C, target.s, target.g, target.f),
          target: summary(target, deg),
          control: summary(control, 30),
          note: GAP_NOTE,
        };
      },
    },

    hint_and_nan_lines: {
      describe:
        "Toggle Hint with the core's own move and measure its five guide lines, including the thin-angle NaN quirk. Points and options are validated as in five_piece_dissection; pass angleDegrees 1 (or another small angle) to see a non-finite line while the pieces still tile. The action reports the line counts, how many are finite, and which indices GeoSDoub.Intersect made NaN.",
      args: '{"angleDegrees":1,"hint":false}',
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const hinted = C.move(s, { type: "toggle", option: "hint" });
        if (!hinted) throw new Error("hint_and_nan_lines: the core refused the Hint toggle");
        const gh = C.compute(hinted);
        const fh = C.facts(hinted);
        if (!gh || !fh) throw new Error("hint_and_nan_lines: the core cannot draw the hinted picture");
        const finiteLines = C.hintSegments(gh.hintLines);
        const nanIndices = gh.hintLines
          .map((line, i) => line.every((p) => C.finite(p)) ? -1 : i)
          .filter((i) => i >= 0);
        return {
          ...reading(C, s, g, f),
          before: { hint: s.hint, hintLines: f.hintCount },
          after: {
            hint: hinted.hint, hintLines: fh.hintCount,
            finiteLines: finiteLines.length,
            nanLines: fh.hintCount - finiteLines.length,
            nanIndices, moves: hinted.moves, explored: hinted.explored,
            result: C.result(hinted),
          },
          note: HINT_NOTE,
        };
      },
    },

    drag_moves_and_swap: {
      describe:
        "Apply the core's point drags, whole-shape drag, Hint toggle and Reset to one picture and report what each move really changes. Points and options are validated as in five_piece_dissection; dragC is an optional { x, y } or [x, y] destination for C (by default just below the midpoint of AB, which triggers the A/B swap). The action shows A/B's fixed angle, C's circle constraint and orientation swap, pure translation of the shape, the hint lines and the reset.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const dragC = pointArg(args, "dragC", { x: (s.A.x + s.B.x) / 2, y: Math.max(s.A.y, s.B.y) + 60 });
        const movedA = C.move(s, { type: "point", name: "A", point: { x: s.A.x + 20, y: s.A.y } });
        const movedC = C.move(s, { type: "point", name: "C", point: dragC });
        const shapeMove = C.move(s, { type: "shape", dx: 10, dy: -5 });
        const hinted = C.move(s, { type: "toggle", option: "hint" });
        const reset = C.move(s, { type: "reset" });
        if (!movedA || !movedC || !shapeMove || !hinted || !reset) {
          throw new Error("drag_moves_and_swap: the core refused a move");
        }
        const snap = (x: State) => {
          const fx = C.facts(x);
          return {
            A: pt(x.A), B: pt(x.B), C: pt(x.C),
            angle: r6(x.angle), hint: x.hint, moves: x.moves,
            explored: x.explored, result: C.result(x),
            pieces: fx?.pieces ?? null,
            pythResidual: fx ? r6(fx.pythResidual) : null,
          };
        };
        const fresh = C.start();
        const atStart = (x: State): boolean =>
          C.dist(x.A, fresh.A) <= TOL && C.dist(x.B, fresh.B) <= TOL && C.dist(x.C, fresh.C) <= TOL;
        const fa = C.facts(movedA);
        const fh = C.facts(hinted);
        return {
          ...reading(C, s, g, f),
          moves: {
            dragA: snap(movedA), dragC: snap(movedC),
            shape: snap(shapeMove), hint: snap(hinted), reset: snap(reset),
          },
          checks: {
            dragAKeepsAngle: close(movedA.angle, s.angle),
            dragARebuildsRightTriangle: !!fa && close(fa.rightAngle, 0, Math.max(1, fa.c * fa.c)),
            dragCSwapsAandB: C.dist(movedC.A, s.B) <= TOL && C.dist(movedC.B, s.A) <= TOL,
            dragCKeepsRightAngle: (() => {
              const fc = C.facts(movedC);
              return !!fc && close(fc.rightAngle, 0, Math.max(1, fc.c * fc.c));
            })(),
            shapeTranslatesAll:
              close(shapeMove.A.x - s.A.x, 10) && close(shapeMove.A.y - s.A.y, -5) &&
              close(shapeMove.B.x - s.B.x, 10) && close(shapeMove.B.y - s.B.y, -5) &&
              close(shapeMove.C.x - s.C.x, 10) && close(shapeMove.C.y - s.C.y, -5),
            shapeKeepsAngle: close(shapeMove.angle, s.angle),
            hintAddsLines: !!fh && fh.hintCount === 5 && f.hintCount === 0,
            resetReturnsToStart: atStart(reset),
          },
          legalMoves: C.legalMoves(s).map((m) => ({ type: m.type, name: m.name ?? null, option: m.option ?? null })),
          note: MOVE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported pyth-loomis-25g state version ${stateVersion}`);
  }
  const C = core();
  const { s, g, f } = readState(C, state, "saved state");
  const scale = Math.max(1, f.c * f.c);
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), angle: r6(s.angle),
    hint: s.hint, moves: s.moves, explored: s.explored,
    result: C.result(s),
    // What the core says about the same picture.
    reading: {
      ...reading(C, s, g, f),
      sides: { BC: r6(f.a), AC: r6(f.b), AB: r6(f.c) },
      squares: {
        legA: shape([g.squares.legA])[0],
        legB: shape([g.squares.legB])[0],
        hyp: shape([g.squares.hyp])[0],
      },
      areas: {
        pieceSum: r6(f.polySum), copySum: r6(f.transSum),
        legSquares: r6(f.legSquares), hypSquare: r6(f.hypSquare),
        residual: r6(f.pythResidual),
      },
      hint: {
        lines: f.hintCount, finite: C.hintSegments(g.hintLines).length,
      },
      note:
        "Track.state saves the three corners, the angle at A, the Hint flag and the move and explored counts. The core rebuilds the three outward squares and the five cut pieces, then checks that translating them covers the AB square and that a² + b² = c². "
        + `${TILING_NOTE} ${GAP_NOTE} ${HINT_NOTE}`,
    },
  };
}
