/*
 * run_game_logic actions and saved-position reader for Union of Two Squares,
 * Bogomolny's UnionOfTwoSquares applet.
 *
 * The real core is union-of-two-squares/union-of-two-squares-core.js (global
 * UnionOfTwoSquaresCore), copied into src/generated/cores/ at build time;
 * every corner, side and area below is measured by it. Coordinates are the
 * page's board units: O, the centre of the fixed square ABCD (side 10, area
 * 100), is (0, 0), x grows right and y grows down, and ABCD has corners
 * (±5, ±5). MNOP is the second square, with one corner at O and the opposite
 * corner at the draggable M, so OM is its diagonal.
 *
 * The sides ON and OP meet at right angles at O; their lines cut ABCD into
 * four congruent pieces of area 25, whatever direction M has. MNOP lies in
 * one of those quarters, so its overlap with ABCD is the whole quarter
 * exactly when it reaches the corner of ABCD in that quarter — a side
 * a > 5√2 (half the diagonal of ABCD) is enough in every direction, while a
 * smaller square may still reach in a favourable direction. The union then
 * follows inclusion–exclusion: 100 + a² − 25. Below that reach the core
 * clips the squares and measures the smaller overlap. This is a
 * demonstration, so there is no win or loss: the core's result is "done"
 * once something has been moved. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  M: Pt;
  showNames: boolean;
  showHint: boolean;
  moves: number;
  explored: boolean;
};
type Corners = Record<"A" | "B" | "C" | "D" | "M" | "N" | "O" | "P", Pt>;
type Measurements = {
  corners: Corners;
  abcd: Pt[];
  mnop: Pt[];
  side: number;
  degenerate: boolean;
  halfDiagonal: number;
  areaABCD: number;
  areaMNOP: number;
  quarterArea: number;
  quarterPolygon: Pt[];
  quarterPolygonArea: number;
  intersectionPolygon: Pt[];
  intersectionArea: number;
  unionArea: number;
  includesCorner: boolean;
  longEnough: boolean;
  coversQuarter: boolean;
};
type Move =
  | { type: "M"; x: number; y: number }
  | { type: "showNames" | "showHint"; value: boolean }
  | { type: "sameSize" }
  | { type: "reset" };
type Core = {
  SIDE: number;
  HALF: number;
  HALF_DIAGONAL: number;
  AREA_ABCD: number;
  QUARTER_AREA: number;
  BOUNDS: { xMin: number; xMax: number; yMin: number; yMax: number };
  O: Pt;
  START_M: Pt;
  start(options?: { M?: Pt; showNames?: boolean; showHint?: boolean }): State;
  move(state: State, m: Move): State | null;
  clampPoint(p: Pt): Pt;
  measurements(state: State): Measurements;
  describe(state: State): string;
  result(state: State): "done" | null;
};

const core = (): Core => {
  const mod = (
    cores as unknown as Record<string, { UnionOfTwoSquaresCore: Core } | undefined>
  )["union-of-two-squares"];
  if (!mod?.UnionOfTwoSquaresCore) {
    throw new Error("UnionOfTwoSquaresCore is not available in the generated cores");
  }
  return mod.UnionOfTwoSquaresCore;
};

const NO_GAME =
  "This is a demonstration, so there is no win or loss; the tracker records it as done once M or a switch has been moved.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const pts = (list: Pt[]): (Pt | null)[] => list.map((p) => pt(p));
const close = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** One coordinate: a finite number (or numeric string), never null/boolean. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label);
    y = coord(raw[1], label);
  } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const o = raw as Json;
    x = coord(o.x, label);
    y = coord(o.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function readBool(raw: unknown, label: string, fallback: boolean): boolean {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") {
    throw new Error(`${label} must be true or false, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

type Reading = ReturnType<typeof reading>;

/** One measurements() call, shaped for the model; the formula lines only recombine the core's areas. */
function reading(C: Core, state: State, requestedM: Pt | null) {
  const m = C.measurements(state);
  const cs = m.corners;
  return {
    M: pt(state.M),
    requestedM: pt(requestedM),
    clampedToBounds: requestedM
      ? state.M.x !== requestedM.x || state.M.y !== requestedM.y
      : false,
    bounds: { ...C.BOUNDS },
    corners: {
      A: pt(cs.A), B: pt(cs.B), C: pt(cs.C), D: pt(cs.D),
      M: pt(cs.M), N: pt(cs.N), O: pt(cs.O), P: pt(cs.P),
    },
    side: round(m.side),
    degenerate: m.degenerate,
    halfDiagonal: round(m.halfDiagonal),
    longEnoughForEveryDirection: m.longEnough,
    includesCornerOfABCD: m.includesCorner,
    coversQuarter: m.coversQuarter,
    areas: {
      abcd: round(m.areaABCD),
      mnop: round(m.areaMNOP),
      quarterOfABCD: round(m.quarterArea),
      quarterPieceMeasured: round(m.quarterPolygonArea),
      overlap: round(m.intersectionArea),
      union: round(m.unionArea),
    },
    formula: {
      unionWithMeasuredOverlap: round(m.areaABCD + m.areaMNOP - m.intersectionArea),
      unionResidual: sig(m.unionArea - (m.areaABCD + m.areaMNOP - m.intersectionArea)),
      overlapMinusQuarter: sig(m.intersectionArea - m.quarterArea),
      overlapEqualsQuarter: close(m.intersectionArea, m.quarterArea),
      unionIfOverlapIsQuarter: round(m.areaABCD + m.areaMNOP - m.quarterArea),
    },
    overlapPolygon: pts(m.intersectionPolygon),
    quarterPolygon: pts(m.quarterPolygon),
    shown: {
      showNames: state.showNames,
      showHint: state.showHint,
      moves: state.moves,
      explored: state.explored,
    },
    status: C.describe(state),
    result: C.result(state),
  };
}

function measureNote(r: Reading): string {
  if (r.degenerate) {
    return (
      `M is at O = (${r.M!.x}, ${r.M!.y}), so MNOP has shrunk to a point: side ${r.side}, ` +
      `overlap ${r.areas.overlap} and union ${r.areas.union} (ABCD alone). Drag M away from O to grow the blue square. ` +
      NO_GAME
    );
  }
  const reach = r.coversQuarter
    ? `MNOP reaches a corner of ABCD, so the overlap is exactly the quarter piece in its quadrant: ` +
      `${r.areas.overlap}, and the union is 100 + ${r.areas.mnop} − ${r.areas.overlap} = ${r.areas.union}. `
    : `MNOP does not reach a corner of ABCD yet, so the overlap is the core's clipped measure ` +
      `${r.areas.overlap} (quarter residual ${r.formula.overlapMinusQuarter}), not ${r.areas.quarterOfABCD}; ` +
      `the union is 100 + ${r.areas.mnop} − ${r.areas.overlap} = ${r.areas.union}. `;
  const threshold = r.longEnoughForEveryDirection
    ? `The side ${r.side} is longer than half the diagonal of ABCD (${r.halfDiagonal}), so it is big enough in every direction. `
    : `The side ${r.side} is not longer than half the diagonal of ABCD (${r.halfDiagonal}), though it may still reach in this direction. `;
  return (
    `M = (${r.M!.x}, ${r.M!.y})${r.clampedToBounds ? ` (clamped from the requested (${r.requestedM!.x}, ${r.requestedM!.y}))` : ""} ` +
    `gives N = (${r.corners.N!.x}, ${r.corners.N!.y}) and P = (${r.corners.P!.x}, ${r.corners.P!.y}) with O at the centre of ABCD. ` +
    reach +
    threshold +
    NO_GAME
  );
}

/**
 * Start at the applet's opening picture and drag M with the core's own
 * move(), exactly as the page drag does: M is clamped to the board bounds
 * and the picture counts as explored.
 */
function buildActionState(C: Core, args: Json) {
  if (!isPlain(args)) {
    throw new Error('arguments must be an object with M and optional showNames and showHint');
  }
  for (const k of Object.keys(args)) {
    if (k !== "M" && k !== "showNames" && k !== "showHint") {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  const showNames = readBool(args.showNames, 'argument "showNames"', true);
  const showHint = readBool(args.showHint, 'argument "showHint"', false);
  const base = C.start({ showNames, showHint });
  if (args.M === undefined || args.M === null) {
    return { state: base, requestedM: null as Pt | null };
  }
  const requestedM = readPoint(args.M, 'argument "M"');
  const state = C.move(base, { type: "M", x: requestedM.x, y: requestedM.y });
  if (!state) throw new Error(`the core refused M = (${requestedM.x}, ${requestedM.y})`);
  return { state, requestedM };
}

function sameSizeNote(before: Reading, after: Reading): string {
  const fromO = before.degenerate
    ? "With M at O there is no ray to follow, so the core uses the opening direction, as the page does. "
    : "";
  return (
    `The core moves M from (${before.M!.x}, ${before.M!.y}) along the same ray from O to ` +
    `(${after.M!.x}, ${after.M!.y}), so MNOP now has side ${after.side} like ABCD. ` +
    `Before: area ${before.areas.mnop}, overlap ${before.areas.overlap}, union ${before.areas.union}. ` +
    `After: area ${after.areas.mnop}, overlap ${after.areas.overlap}, union ${after.areas.union} — ` +
    `the congruent case, 100 + 100 − 25 = 175. ` +
    fromO +
    NO_GAME
  );
}

export function actions(): GameActions {
  return {
    measure: {
      describe:
        "Place M, the corner of the blue square MNOP opposite O, as [x, y] or {x, y} in board units (O is (0, 0), x right, y down; omit M for the opening (12.5, 10)), with optional booleans showNames (default true) and showHint (default false); an M outside the board is clamped exactly as on the page. It runs the real core and reports both squares' corners, the side a of MNOP and its area, the measured overlap with the fixed side-10 square ABCD and the union 100 + a² − overlap, saying whether MNOP reaches a corner of ABCD so the overlap is exactly a quarter (25); a smaller square that does not reach a corner gives the core's clipped overlap below 25.",
      args: '{"M":[13,10]}',
      run: (args) => {
        const C = core();
        const { state, requestedM } = buildActionState(C, args);
        const r = reading(C, state, requestedM);
        return {
          ...r,
          options: { showNames: state.showNames, showHint: state.showHint },
          note: measureNote(r),
        };
      },
    },

    same_size: {
      describe:
        "From the same M placement as measure (default the opening M), apply the page's 'Make the squares the same size' move with the real core, which moves M along its own ray from O until MNOP also has side 10 (from M at O the core uses the opening direction). It reports the before-and-after corners, sides, areas and unions; for congruent squares the overlap is a quarter of ABCD (25) and the union is 175, whatever the direction.",
      args: '{"M":[12.5,10]}',
      run: (args) => {
        const C = core();
        const { state, requestedM } = buildActionState(C, args);
        const before = reading(C, state, requestedM);
        const next = C.move(state, { type: "sameSize" });
        if (!next) throw new Error("the core refused the same-size move");
        const after = reading(C, next, null);
        return {
          beforeM: before.M,
          afterM: after.M,
          before,
          after,
          note: sameSizeNote(before, after),
        };
      },
    },
  };
}

const SAVED_FIELDS = ["M", "showNames", "showHint", "moves", "explored"] as const;

/**
 * Validate the page's saved position strictly, then rebuild it with the
 * core. Track.state saves the core's whole state: M (already clamped to the
 * board by the page), the two switches, the move count and whether anything
 * has been explored yet.
 */
function readSavedState(C: Core, state: Json): State {
  if (!isPlain(state)) {
    throw new Error(
      `saved Union of Two Squares position must be an object with M, showNames, showHint, moves and explored, got ${JSON.stringify(state)}`,
    );
  }
  for (const k of Object.keys(state)) {
    if (!(SAVED_FIELDS as readonly string[]).includes(k)) {
      throw new Error(`saved Union of Two Squares position has an unknown field "${k}"`);
    }
  }
  for (const k of SAVED_FIELDS) {
    if (!(k in state)) throw new Error(`saved Union of Two Squares position is missing "${k}"`);
  }

  const rawM = state.M;
  if (!isPlain(rawM)) {
    throw new Error(`saved M must be an {x, y} point, got ${JSON.stringify(rawM)}`);
  }
  for (const k of Object.keys(rawM)) {
    if (k !== "x" && k !== "y") throw new Error(`saved M has an unknown field "${k}"`);
  }
  if (!("x" in rawM) || !("y" in rawM)) {
    throw new Error(`saved M must have both x and y, got ${JSON.stringify(rawM)}`);
  }
  const mx = rawM.x;
  const my = rawM.y;
  if (typeof mx !== "number" || !Number.isFinite(mx) || typeof my !== "number" || !Number.isFinite(my)) {
    throw new Error(`saved M needs finite numeric coordinates, got ${JSON.stringify(rawM)}`);
  }
  const b = C.BOUNDS;
  if (mx < b.xMin || mx > b.xMax || my < b.yMin || my > b.yMax) {
    throw new Error(
      `saved M = (${mx}, ${my}) is outside the board bounds x ${b.xMin}..${b.xMax}, y ${b.yMin}..${b.yMax}; the page only saves M already clamped to the board`,
    );
  }

  for (const flag of ["showNames", "showHint", "explored"] as const) {
    if (typeof state[flag] !== "boolean") {
      throw new Error(`saved ${flag} must be true or false, got ${JSON.stringify(state[flag])}`);
    }
  }
  const moves = state.moves;
  if (typeof moves !== "number" || !Number.isInteger(moves) || moves < 0) {
    throw new Error(`saved moves must be a non-negative integer, got ${JSON.stringify(moves)}`);
  }

  const rebuilt = C.start({
    M: { x: mx, y: my },
    showNames: state.showNames as boolean,
    showHint: state.showHint as boolean,
  });
  rebuilt.moves = moves;
  rebuilt.explored = state.explored as boolean;
  return rebuilt;
}

/** Echo the saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Union of Two Squares state version ${stateVersion}`);
  }
  const C = core();
  const s = readSavedState(C, state);
  const r = reading(C, s, s.M);
  return {
    ...state,
    stateVersion,
    M: r.M,
    requestedM: r.requestedM,
    clampedToBounds: r.clampedToBounds,
    bounds: r.bounds,
    corners: r.corners,
    side: r.side,
    degenerate: r.degenerate,
    halfDiagonal: r.halfDiagonal,
    longEnoughForEveryDirection: r.longEnoughForEveryDirection,
    includesCornerOfABCD: r.includesCornerOfABCD,
    coversQuarter: r.coversQuarter,
    areas: r.areas,
    formula: r.formula,
    overlapPolygon: r.overlapPolygon,
    quarterPolygon: r.quarterPolygon,
    shown: r.shown,
    status: r.status,
    result: r.result,
    note:
      "Track.state saved the whole core state — M (already clamped to the board), showNames, showHint, moves and explored; " +
      "everything derived (N, P, the side of MNOP, the overlap polygon and both areas) is rebuilt here from M with the real core. " +
      measureNote(r),
  };
}
