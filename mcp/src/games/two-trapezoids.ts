/*
 * run_game_logic actions and saved-position reader for Two Trapezoids.
 *
 * Six points O1..O6 are the vertices of a hexagon, and pairing opposite
 * sides gives three quadrilaterals: O1 O2 O4 O5, O2 O3 O5 O6 and
 * O3 O4 O6 O1. Dragging any point (the core's movePoint) recomputes the
 * points that depend on it, so the first two quadrilaterals stay isosceles
 * trapezoids and O1O2 stays parallel to O4O5, O2O3 to O5O6. The third
 * (green) quadrilateral becomes an isosceles trapezoid exactly when the
 * three circumcircles through (O1,O2,O5), (O2,O3,O6) and (O3,O4,O1)
 * coincide — centres and radii both matching, within the core's display
 * tolerances; equal radii alone do not make circles coincide.
 *
 * The real core is two-trapezoids/two-trapezoids-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by
 * it (compute(), describe(), movePoint() and dist()). Coordinates are
 * board units of the page's 400 x 300 board, with y down. The page saves
 * the core state itself with Track.state: { points, showNames }. This is
 * an illustration (data-kind="demo"), so there is no win or loss. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { points: Pt[]; showNames: boolean };
type Circle = { center: Pt; radius: number };
type Quad = {
  indices: number[]; points: Pt[];
  baseSin: number; leg1: number; leg2: number;
  legDiff: number; legDiffRel: number;
  simple: boolean; isosceles: boolean;
};
type Computed = {
  points: Pt[]; circles: Circle[]; radii: number[];
  centreDists: number[]; maxCentreDist: number;
  radiusDiffs: number[]; maxRadiusDiff: number;
  allFinite: boolean; radiiClose: boolean; coincident: boolean;
  quads: Quad[]; parallelSins: number[]; diagonals: number[];
  greenIsosceles: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; CENTER: Pt; RADIUS: number;
  NAMES: string[]; QUADS: number[][]; CIRCLE_POINTS: number[][];
  PARALLEL_PAIRS: number[][]; DIAGONALS: number[][];
  COINCIDE_TOL: number; RADII_TOL: number;
  start(options?: { showNames?: boolean }): State;
  movePoint(s: State, name: string | number, p: Pt): State;
  compute(s: State): Computed;
  describe(s: State): string;
  result(s: State): null;
};

const core = (): Core => {
  const map = cores as unknown as Record<string, { TwoTrapezoidsCore?: Core } | undefined>;
  const entry = map["two-trapezoids"]?.TwoTrapezoidsCore;
  if (!entry) {
    throw new Error("TwoTrapezoidsCore is not in the generated cores yet (add it to CORE_GLOBALS and rebuild)");
  }
  return entry;
};

const NO_GAME = "This is an illustration to explore, not a game with a win or loss.";

const round = (v: number, digits = 6): number => (Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN);
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const ptList = (pts: Pt[] | null | undefined): (Pt | null)[] => (pts ?? []).map((p) => pt(p));

/** One coordinate: a finite number (or numeric string), never null/boolean/object. */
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
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return { x: coord(raw[0], label), y: coord(raw[1], label) };
  }
  if (raw && typeof raw === "object") {
    const o = raw as Json;
    return { x: coord(o.x, label), y: coord(o.y, label) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
}

/** Exactly the six saved points O1..O6, in order. */
function readPoints(raw: unknown, label: string): Pt[] {
  if (!Array.isArray(raw) || raw.length !== 6) {
    throw new Error(`${label} needs exactly six points O1..O6 as [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return raw.map((p, i) => readPoint(p, `${label} point O${i + 1}`));
}

function readShowNames(raw: unknown, label: string): boolean {
  if (raw === undefined || raw === null) return false;
  if (typeof raw !== "boolean") {
    throw new Error(`${label} "showNames" must be true or false, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

function readArgs(args: Json): Json {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error('arguments must be an object: optionally "points" (six [x, y] points O1..O6) and "showNames"');
  }
  return args;
}

/** The starting state: the given six points, or the core's opening picture. */
function startState(C: Core, args: Json): State {
  const showNames = readShowNames(args.showNames, "argument");
  if (args.points !== undefined && args.points !== null) {
    return { points: readPoints(args.points, 'argument "points"'), showNames };
  }
  return C.start({ showNames });
}

function readPointName(C: Core, raw: unknown, label: string): string {
  if (typeof raw === "number") {
    if (Number.isInteger(raw) && raw >= 0 && raw < C.NAMES.length) return C.NAMES[raw];
    throw new Error(`${label} must be a point name O1 to O6 (or index 0 to 5), got ${JSON.stringify(raw)}`);
  }
  if (typeof raw === "string") {
    const name = raw.trim().toUpperCase();
    if (C.NAMES.includes(name)) return name;
  }
  throw new Error(`${label} must be a point name O1 to O6 (or index 0 to 5), got ${JSON.stringify(raw)}`);
}

type DragMove = { point: string; to: Pt };

/** One drag step, or a whole "moves" list, from a single-move shorthand. */
function readMoves(C: Core, args: Json): DragMove[] {
  const one = (raw: unknown, label: string): DragMove => {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error(`${label} must be an object {"point": "O3", "to": [x, y]}`);
    }
    const m = raw as Json;
    if (m.point === undefined || m.point === null) {
      throw new Error(`${label} is missing "point" (O1 to O6)`);
    }
    if (m.to === undefined || m.to === null) {
      throw new Error(`${label} is missing "to" (the [x, y] place to drag to)`);
    }
    return {
      point: readPointName(C, m.point, `${label} "point"`),
      to: readPoint(m.to, `${label} "to"`),
    };
  };
  if (args.moves !== undefined && args.moves !== null) {
    if (!Array.isArray(args.moves) || args.moves.length === 0) {
      throw new Error('argument "moves" must be a non-empty array of {"point": "O3", "to": [x, y]}');
    }
    return args.moves.map((m, i) => one(m, `moves[${i}]`));
  }
  if (args.point !== undefined && args.point !== null || args.to !== undefined && args.to !== null) {
    return [one(args, "argument")];
  }
  throw new Error('drag_point needs either a single {"point": "O3", "to": [x, y]} or "moves": [{"point": ..., "to": ...}, ...]');
}

type Reading = ReturnType<typeof reading>;

/** One compute() call, shaped for the model. The geometry is all the core's. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const pointsLabelled: Record<string, Pt | null> = {};
  C.NAMES.forEach((name, i) => { pointsLabelled[name] = pt(s.points[i]); });
  const diagonalSpread =
    g.diagonals.length && g.diagonals.every((d) => Number.isFinite(d))
      ? Math.max(...g.diagonals) - Math.min(...g.diagonals)
      : NaN;
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    showNames: s.showNames,
    points: ptList(s.points),
    pointsLabelled,
    circles: g.circles.map((c, i) => ({
      through: C.CIRCLE_POINTS[i].map((idx) => C.NAMES[idx]).join(" "),
      center: pt(c.center),
      radius: round(c.radius),
    })),
    radii: g.radii.map((r) => round(r)),
    centreDists: g.centreDists.map((d) => round(d)),
    centreDistsOrder: "circles 1-2, 2-3, 1-3",
    maxCentreDist: round(g.maxCentreDist),
    radiusDiffs: g.radiusDiffs.map((d) => round(d)),
    maxRadiusDiff: round(g.maxRadiusDiff),
    tolerances: { coincident: C.COINCIDE_TOL, radiiClose: C.RADII_TOL },
    allFinite: g.allFinite,
    radiiClose: g.radiiClose,
    coincident: g.coincident,
    parallelPairs: C.PARALLEL_PAIRS.map((pr, i) => ({
      sides: `${C.NAMES[pr[0]]}-${C.NAMES[pr[1]]} / ${C.NAMES[pr[2]]}-${C.NAMES[pr[3]]}`,
      sin: sig(g.parallelSins[i]),
    })),
    parallelSins: g.parallelSins.map((v) => sig(v)),
    diagonals: C.DIAGONALS.map((d, i) => ({
      segment: `${C.NAMES[d[0]]}-${C.NAMES[d[1]]}`,
      length: round(g.diagonals[i]),
    })),
    diagonalSpread: sig(diagonalSpread),
    trapezoids: g.quads.map((q) => ({
      vertices: q.indices.map((idx) => C.NAMES[idx]).join(" "),
      points: q.indices.map((idx) => pt(s.points[idx])),
      baseSin: sig(q.baseSin),
      leg1: round(q.leg1),
      leg2: round(q.leg2),
      legDiff: sig(q.legDiff),
      legDiffRel: sig(q.legDiffRel),
      simple: q.simple,
      isosceles: q.isosceles,
    })),
    firstTwoIsosceles: g.quads[0].isosceles && g.quads[1].isosceles,
    greenIsosceles: g.greenIsosceles,
    description: C.describe(s),
    result: C.result(s),
  };
}

function summary(r: Reading) {
  return {
    coincident: r.coincident,
    radiiClose: r.radiiClose,
    greenIsosceles: r.greenIsosceles,
    firstTwoIsosceles: r.firstTwoIsosceles,
    maxCentreDist: r.maxCentreDist,
    maxRadiusDiff: r.maxRadiusDiff,
    diagonalSpread: r.diagonalSpread,
    description: r.description,
  };
}

function measureNote(r: Reading): string {
  return (
    `The core's status line is "${r.description}" ` +
    `The first two trapezoids are isosceles (firstTwoIsosceles = ${r.firstTwoIsosceles}) and the three long ` +
    `diagonals ${r.diagonals.map((d) => `${d.segment} = ${d.length}`).join(", ")} agree to a spread of ` +
    `${r.diagonalSpread}. The three circles coincide (coincident = ${r.coincident}) only when both the ` +
    `centre distances (max ${r.maxCentreDist}) and the radius differences (max ${r.maxRadiusDiff}) are under ` +
    `${r.tolerances.coincident}; radiiClose = ${r.radiiClose} (within ${r.tolerances.radiiClose}) is not enough on ` +
    `its own, because the centres may sit apart. For a genuine non-crossing green quadrilateral, the green ` +
    `trapezoid is isosceles (greenIsosceles = ${r.greenIsosceles}) exactly at that same moment. ` +
    NO_GAME
  );
}

export function actions(): GameActions {
  return {
    measure_circles: {
      describe:
        "Measure six points O1..O6 on the page's 400 by 300 board (y down): give \"points\" as six [x, y] or { x, y } points in order, or omit points for the opening picture (\"showNames\" is optional). Runs the real core's compute() and reports the three circumcircles (centre, radius, and the triple each passes through), the centre distances and radius differences with the core's coincident and radiiClose verdicts, each quadrilateral's parallel-base |sin| angle, legs, and simple/isosceles verdicts, the three opposite-side parallel pairs, and the long diagonals O1-O4, O2-O5, O3-O6. The circles coincide only when centres and radii both match within the core tolerances; matching radii alone is not enough.",
      args: '{"points":[[182.63,74.69],[160.12,119.78],[204.99,176.86],[250.291,168.454],[275.725,117.507],[234.498,65.062]]}',
      run: (args) => {
        const C = core();
        const r = reading(C, startState(C, readArgs(args)));
        return {
          ...r,
          note: measureNote(r),
        };
      },
    },

    drag_point: {
      describe:
        "Drag points through the core's own movePoint rules, starting from the opening picture or from optional \"points\" as in measure_circles: give either a single {\"point\": \"O3\", \"to\": [x, y]} (point name O1-O6 or index 0-5; \"to\" as [x, y] or { x, y }) or \"moves\": [{\"point\": ..., \"to\": ...}, ...] applied in order, where moving a point recomputes its dependents so the first two trapezoids stay isosceles trapezoids. Reports the moves applied and the six resulting points with the full circle and trapezoid reading afterwards, beside a short summary of the starting reading (coincident, radiiClose, greenIsosceles, centre and radius spreads). The example drags O1, O2 and O3 to a position where all three circles coincide and the green trapezoid becomes isosceles too.",
      args: '{"moves":[{"point":"O1","to":[182.63,74.69]},{"point":"O2","to":[160.12,119.78]},{"point":"O3","to":[204.99,176.86]}]}',
      run: (args) => {
        const C = core();
        const a = readArgs(args);
        let s = startState(C, a);
        const moves = readMoves(C, a);
        const before = reading(C, s);
        for (const m of moves) s = C.movePoint(s, m.point, m.to);
        const r = reading(C, s);
        return {
          ...r,
          movesApplied: moves.map((m) => ({ point: m.point, to: pt(m.to) })),
          before: summary(before),
          note:
            `Starting from the opening reading (coincident = ${before.coincident}, ` +
            `greenIsosceles = ${before.greenIsosceles}), the core applied ${moves.length} drag(s) ` +
            `(${moves.map((m) => `${m.point} to (${round(m.to.x)}, ${round(m.to.y)})`).join("; ")}), recomputing dependent ` +
            `points each time so the first two trapezoids stay isosceles. Afterwards: ` + measureNote(r),
        };
      },
    },
  };
}

/**
 * Echo the saved six points and showNames, then rebuild the picture with
 * the core and re-measure it: the three circumcircles, the trapezoids,
 * the parallel pairs and the long diagonals, with the core's verdict on
 * whether the circles coincide and the green trapezoid is isosceles.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Trapezoids state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Two Trapezoids position must be an object with points (six {x, y} points O1..O6) and optional showNames");
  }
  const C = core();
  const showNames = readShowNames(state.showNames, "saved position");
  if (state.points === undefined || state.points === null) {
    throw new Error('saved Two Trapezoids position is missing "points" (the page saves the six points O1..O6)');
  }
  const s: State = { points: readPoints(state.points, "saved position"), showNames };
  const r = reading(C, s);
  return {
    ...state,
    stateVersion,
    ...r,
    note:
      "Track.state saved the six points O1..O6 in board units plus showNames (no derived circles or trapezoids); " +
      "the core rebuilds the picture from those six points and measures it. " +
      measureNote(r),
  };
}
