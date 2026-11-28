/*
 * run_game_logic actions and saved-position reader for Parallelogram Identity.
 *
 * The real core is parallelogram-identity/parallelogram-identity-core.js,
 * copied into src/generated/cores/ at build time. A, B, C, D are the corners of
 * a parallelogram, u = B - A and v = D - A its two side directions. The core
 * builds a square on each side by a quarter turn, measures the four sides
 * squared against the two diagonals squared, and rebuilds the coloured
 * dissection in the second view. Every number below is measured by that core;
 * see _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt; V: Pt;
  show1: boolean; show2: boolean; showColors: boolean;
  explored: boolean; moves: number;
};
type Measures = {
  sides: number; diagonals: number;
  vectorLeft: number; vectorRight: number;
  u: Pt; v: Pt; uPlusV: Pt; uMinusV: Pt; dot: number;
};
type Geometry = { squares: Pt[][] };
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  dot(p: Pt, q: Pt): number;
  norm2(p: Pt): number;
  start(options?: Json): State;
  centre(s: State): Pt;
  compute(s: State): Geometry;
  measurements(s: State): Measures;
  result(s: State): string | null;
  describe(s: State): string;
};

const core = (): Core => cores["parallelogram-identity"].ParallelogramIdentityCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;
const close = (a: number, b: number): boolean =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= TOL * Math.max(1, Math.abs(a), Math.abs(b));
const closePt = (a: Pt, b: Pt): boolean => close(a.x, b.x) && close(a.y, b.y);

const IDENTITY_NOTE =
  "With u = B - A and v = D - A, the four side squares total 2(||u||^2 + ||v||^2) and the two diagonals squared add to ||u+v||^2 + ||u-v||^2; expanding makes the cross terms cancel. The core measures both totals from the drawn corners, checks the parallelogram relation A + C = B + D, and verifies that each side square really has equal edges and right angles; if the corners stop being a parallelogram the totals need not agree.";
const POLAR_NOTE =
  "Both ways the page gives to recover the scalar product from lengths are identities of the Euclidean norm: u.v = (||u+v||^2 - ||u-v||^2)/4 and u.v = (||u+v||^2 - ||u||^2 - ||v||^2)/2. The core supplies all four squared lengths and its own u.v, so the two formulas can be checked against each other and against the core.";
const RECT_NOTE =
  "The page says a rectangle's diagonals 'coincide'; they do not, since they join different pairs of corners, but they are equal in length and that common squared length is ||u||^2 + ||v||^2, the Pythagorean theorem for perpendicular sides. The core builds the rectangle from A, width and height and measures the two diagonals separately.";
const POSITION_NOTE =
  "Track.state saves the four corners, the centre, the offset vector V, the three checkboxes, the two squared totals, the move count and the finished mark. The core rebuilds the same picture from the corners and V, then re-measures the centre and both totals and checks the parallelogram law; a mismatch means the saved position and the core have drifted apart.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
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

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function requiredNum(args: Json, key: string): number {
  const v = args[key];
  const n = Number(v);
  if (v === undefined || v === null || !Number.isFinite(n)) {
    throw new Error(`saved field "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

function movesArg(args: Json): number {
  const v = args.moves;
  if (v === undefined || v === null) return 0;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`argument "moves" must be a non-negative integer, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A real core state; omitted corners and options keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of corners and options");
  const opening = C.start();
  const s = C.start({
    A: pointArg(args, "A", opening.A), B: pointArg(args, "B", opening.B),
    C: pointArg(args, "C", opening.C), D: pointArg(args, "D", opening.D),
    V: pointArg(args, "V", opening.V),
    show1: boolArg(args, "show1", opening.show1),
    show2: boolArg(args, "show2", opening.show2),
    showColors: boolArg(args, "showColors", opening.showColors),
  });
  s.moves = movesArg(args);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** Everything the three actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const m = C.measurements(s);
  const residual = C.add(C.add(s.A, s.C), C.mul(C.add(s.B, s.D), -1));
  const squares = C.compute(s).squares.map((q) => {
    const edges = [0, 1, 2, 3].map((i) => C.norm2(C.sub(q[(i + 1) % 4], q[i])));
    const turns = [0, 1, 2, 3].map((i) =>
      C.dot(C.sub(q[(i + 1) % 4], q[i]), C.sub(q[(i + 2) % 4], q[(i + 1) % 4])));
    return {
      edgeLengthSquared: r6(edges[0]),
      equalEdges: edges.every((e) => close(e, edges[0])),
      rightAngles: turns.every((t) => close(t, 0)),
    };
  });
  return {
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
    centre: pt(C.centre(s)),
    V: pt(s.V),
    vectors: { u: pt(m.u), v: pt(m.v), uPlusV: pt(m.uPlusV), uMinusV: pt(m.uMinusV) },
    dot: r6(m.dot),
    sidesSquared: r6(m.sides),
    diagonalsSquared: r6(m.diagonals),
    sidesMinusDiagonals: r6(m.sides - m.diagonals),
    identityHolds: close(m.sides, m.diagonals),
    vectorLaw: { left: r6(m.vectorLeft), right: r6(m.vectorRight), holds: close(m.vectorLeft, m.vectorRight) },
    parallelogramResidual: pt(residual),
    isParallelogram: Math.abs(residual.x) <= TOL && Math.abs(residual.y) <= TOL,
    firstViewSquares: {
      count: squares.length,
      edgeLengthsSquared: squares.map((sq) => sq.edgeLengthSquared),
      allEqualEdges: squares.every((sq) => sq.equalEdges),
      allRightAngles: squares.every((sq) => sq.rightAngles),
      builtAsSquares: squares.every((sq) => sq.equalEdges && sq.rightAngles),
    },
    flags: { show1: s.show1, show2: s.show2, showColors: s.showColors },
    moves: s.moves,
    result: C.result(s),
    description: C.describe(s),
  };
}

/** The four corners saved in porting/live-fixtures/parallelogram-identity.json. */
const SAVED_ARGS =
  '{"A":[292.5,218.75],"B":[392.5,218.75],"C":[312.5,281.25],' +
  '"D":[212.5,281.25],"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    parallelogram_identity: {
      describe:
        "Given the four corners A, B, C, D as { x, y } or [x, y] (y downward, on the page's 600 x 500 board; omit any to use the saved picture), the real core draws a square on each side and measures the sum of the four sides squared against the sum of the two diagonals squared. It also reports the parallelogram residual A + C - B - D, the vector form 2(||u||^2 + ||v||^2), and whether the four drawn squares have equal edges and right angles; invalid points, flags or move counts are rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: IDENTITY_NOTE };
      },
    },

    polarization: {
      describe:
        "For the same parallelogram and optional corners, recover the scalar product u.v from the core's squared lengths in both ways the page gives: (||u+v||^2 - ||u-v||^2)/4 and (||u+v||^2 - ||u||^2 - ||v||^2)/2. The action reports all four squared lengths, both answers and the core's own dot product so the two polarisation identities can be checked against each other.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const m = C.measurements(s);
        const u2 = C.norm2(m.u);
        const v2 = C.norm2(m.v);
        const plus2 = C.norm2(m.uPlusV);
        const minus2 = C.norm2(m.uMinusV);
        const fromDifference = (plus2 - minus2) / 4;
        const fromSides = (plus2 - u2 - v2) / 2;
        return {
          corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
          vectors: { u: pt(m.u), v: pt(m.v), uPlusV: pt(m.uPlusV), uMinusV: pt(m.uMinusV) },
          lengthsSquared: { u: r6(u2), v: r6(v2), uPlusV: r6(plus2), uMinusV: r6(minus2) },
          fromDiagonalDifference: r6(fromDifference),
          fromSideLengths: r6(fromSides),
          coreDot: r6(m.dot),
          bothAgree: close(fromDifference, m.dot) && close(fromSides, m.dot),
          note: POLAR_NOTE,
        };
      },
    },

    rectangle_pythagoras: {
      describe:
        "Build a rectangle with one corner A (default: the page's opening A) and optional positive width and height, using the page's 600 x 500 board and its margins, then measure both diagonals with the real core. The core checks that they are distinct segments but equal in length, and that each squared length equals ||u||^2 + ||v||^2, which is the Pythagorean theorem; the rectangle must fit on the board.",
      args: '{"A":[150,150],"width":120,"height":90}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object of A, width and height");
        const C = core();
        const opening = C.start();
        const A = pointArg(args, "A", opening.A);
        const width = numArg(args, "width", Math.abs(opening.B.x - opening.A.x));
        const height = numArg(args, "height", Math.abs(opening.D.y - opening.A.y));
        if (!(width > 0) || !(height > 0)) {
          throw new Error(`"width" and "height" must be positive, got ${width} and ${height}`);
        }
        const B = { x: A.x + width, y: A.y };
        const D = { x: A.x, y: A.y + height };
        const opposite = C.add(B, C.sub(D, A));
        const inside = [A, B, opposite, D].every((p) =>
          p.x >= C.MARGIN && p.x <= C.WIDTH - C.MARGIN &&
          p.y >= C.MARGIN && p.y <= C.HEIGHT - C.MARGIN);
        if (!inside) throw new Error("the rectangle does not fit inside the board's margins");
        const s = readState(C, { ...args, A, B, C: opposite, D });
        const m = C.measurements(s);
        const dAC = C.norm2(C.sub(s.A, s.C));
        const dBD = C.norm2(C.sub(s.B, s.D));
        const pythagoras = C.norm2(m.u) + C.norm2(m.v);
        return {
          corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
          sidesSquared: r6(m.sides),
          diagonalsSquared: r6(m.diagonals),
          diagonalLengthsSquared: [r6(dAC), r6(dBD)],
          equalDiagonalLengths: close(dAC, dBD),
          diagonalsCoincide: C.norm2(C.sub(s.B, s.D)) === 0,
          pythagoras: r6(pythagoras),
          equalsPythagoras: close(dAC, pythagoras) && close(dBD, pythagoras),
          orthogonal: close(m.dot, 0),
          moves: s.moves,
          result: C.result(s),
          note: RECT_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Parallelogram Identity state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("saved state must be a plain object");
  const C = core();
  const savedResult = state.result;
  if (savedResult !== undefined && savedResult !== null && savedResult !== "done") {
    throw new Error(`unsupported saved result ${JSON.stringify(savedResult)}`);
  }
  const s = readState(C, { ...state, explored: savedResult === "done" });
  const r = reading(C, s);
  const savedCentre = pointArg(state, "centre", C.centre(s));
  const savedSides = requiredNum(state, "sidesSquared");
  const savedDiagonals = requiredNum(state, "diagonalsSquared");
  const measured = C.measurements(s);
  const centreMatchesCore = closePt(savedCentre, C.centre(s));
  const sidesMatchCore = close(savedSides, measured.sides);
  const diagonalsMatchCore = close(savedDiagonals, measured.diagonals);
  return {
    stateVersion,
    // The fields the page saved with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
    centre: pt(savedCentre),
    V: pt(s.V),
    show1: s.show1, show2: s.show2, showColors: s.showColors,
    sidesSquared: r6(savedSides),
    diagonalsSquared: r6(savedDiagonals),
    moves: s.moves,
    result: C.result(s),
    agreement: {
      centreMatchesCore, sidesMatchCore, diagonalsMatchCore,
      allMatch: centreMatchesCore && sidesMatchCore && diagonalsMatchCore,
    },
    // What the same core says about that picture.
    reading: { ...r, note: POSITION_NOTE },
  };
}
