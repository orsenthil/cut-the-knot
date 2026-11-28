/*
 * run_game_logic actions and saved-position reader for Pascal in a Quadrilateral.
 *
 * The real core is pascal-in-quadrilateral/pascal-in-quadrilateral-core.js,
 * copied into src/generated/cores/ at build time. A, B, C are free points and
 * D slides on their circumcircle. E is perp(B, BD) ∩ perp(C, AC), F is
 * perp(A, AC) ∩ perp(D, BD), and X = AB ∩ CD. The page claims O, E, F, X are
 * collinear and that O is the midpoint of EF. The four perpendiculars also
 * make a parallelogram EFGH whose diagonals EF and GH share that midpoint O.
 * Taking the antipodes A' and D', Pascal's theorem on the hexagon A B D' D C A'
 * gives the three crossings X, E and O on the same line; F joins them because
 * O is the midpoint of EF. Every number below is measured by that core, in the
 * board units of its 600 x 550 view. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type State = {
  width: number;
  height: number;
  A: Pt; B: Pt; C: Pt; D: Pt;
  names: boolean;
  statement: boolean;
  hint: boolean;
  moves: number;
  explored: boolean;
};
type Compute = {
  circle: Circle;
  noDraw: boolean;
  lines: Record<string, { a: Pt; b: Pt }>;
  E: Pt; F: Pt; G: Pt; H: Pt; X: Pt;
  Ap: Pt; Dp: Pt;
  lineEF: { a: Pt; b: Pt; nan: boolean };
  nan: Record<string, boolean>;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  PARALLEL_EPS: number;
  OTHER_EPS: number;
  HANDLES: string[];
  OPTIONS: string[];
  dist(p: Pt, q: Pt): number;
  mid(p: Pt, q: Pt): Pt;
  finite(p: Pt): boolean;
  perp(p: Pt, q: Pt): Pt;
  intersect(p: Pt, q: Pt, r: Pt, s: Pt): Pt;
  circumcircle(A: Pt, B: Pt, C: Pt): Circle;
  lineCircle(p: Pt, q: Pt, c: Circle): Pt[] | null;
  snapD(c: Circle, C: Pt, D: Pt): Pt;
  start(options?: Json): State;
  compute(s: State): Compute;
  result(s: State): string | null;
};

const core = (): Core =>
  cores["pascal-in-quadrilateral"].PascalInQuadrilateralCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: round(p.x), y: round(p.y) }
    : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/* Board units: the page's own logic test held all residuals below 1e-6. */
const TOLERANCE = 1e-6;

function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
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
  if (!Number.isFinite(n)) {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  }
  return v;
}

/**
 * A real core state. Omitted points and options keep the page's opening ones;
 * if A, B or C changes but D is not given, D is re-snapped along CD as a drag
 * does. An explicit D is used as given, as in a saved position.
 */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points and options");
  const width = numArg(args, "width", C.WIDTH);
  const height = numArg(args, "height", C.HEIGHT);
  if (!(width > 0) || !(height > 0)) throw new Error("width and height must be positive");
  const s = C.start({
    width,
    height,
    names: boolArg(args, "names", true),
    statement: boolArg(args, "statement", false),
    hint: boolArg(args, "hint", false),
  });
  const A = pointArg(args, "A", s.A);
  const B = pointArg(args, "B", s.B);
  const Cc = pointArg(args, "C", s.C);
  s.A = A;
  s.B = B;
  s.C = Cc;
  if (args.D !== undefined && args.D !== null) {
    s.D = pointArg(args, "D", s.D);
  } else {
    const snapped = C.snapD(C.circumcircle(A, B, Cc), Cc, s.D);
    // The applet's exception handler keeps the old D when the line misses.
    if (C.finite(snapped)) s.D = snapped;
  }
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** Distance from p to the line ab, in the same board units the core uses. */
function distanceToLine(C: Core, p: Pt, a: Pt, b: Pt): number {
  if (!C.finite(p) || !C.finite(a) || !C.finite(b)) return NaN;
  const scale = C.dist(a, b);
  if (!(scale > 0)) return NaN;
  return Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / scale;
}

/** Which named point of the construction a computed crossing landed on. */
function match(C: Core, p: Pt, targets: Record<string, Pt>, eps = 1e-4): string | null {
  if (!C.finite(p)) return null;
  for (const [name, q] of Object.entries(targets)) {
    if (C.finite(q) && C.dist(p, q) < eps) return name;
  }
  return null;
}

/** Everything the position reader and the first two actions say about a picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const O = { x: g.circle.x, y: g.circle.y };
  const midEF = C.mid(g.E, g.F);
  const midGH = C.mid(g.G, g.H);
  const dX = g.lineEF.nan === true ? NaN : distanceToLine(C, g.X, g.E, g.F);
  const dO = g.lineEF.nan === true ? NaN : distanceToLine(C, O, g.E, g.F);
  const midpointGaps = {
    OToMidEF: C.dist(O, midEF),
    OToMidGH: C.dist(O, midGH),
    betweenTheTwoMidpoints: C.dist(midEF, midGH),
    OEminusOF: Math.abs(C.dist(O, g.E) - C.dist(O, g.F)),
  };
  const midpointHolds = Object.values(midpointGaps).every(
    (v) => Number.isFinite(v) && v < TOLERANCE,
  );
  const collinear = Number.isFinite(dX) && Number.isFinite(dO)
    && dX < TOLERANCE && dO < TOLERANCE;
  return {
    view: {
      width: s.width,
      height: s.height,
      names: s.names,
      statement: s.statement,
      hint: s.hint,
      moves: s.moves,
      explored: s.explored,
    },
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
    circle: { center: pt(O), radius: round(g.circle.r) },
    crossings: { E: pt(g.E), F: pt(g.F), G: pt(g.G), H: pt(g.H), X: pt(g.X) },
    hidden: g.nan,
    noDraw: g.noDraw,
    antipodes: { Ap: pt(g.Ap), Dp: pt(g.Dp) },
    lineEF: { drawn: g.lineEF.nan !== true, from: pt(g.E), to: pt(g.F) },
    collinearity: {
      distanceOfXToEF: sig(dX),
      distanceOfOToEF: sig(dO),
      tolerance: TOLERANCE,
      holds: collinear,
    },
    midpoint: {
      ofEF: pt(midEF),
      ofGH: pt(midGH),
      lengthEF: round(C.dist(g.E, g.F)),
      lengthGH: round(C.dist(g.G, g.H)),
      gaps: Object.fromEntries(
        Object.entries(midpointGaps).map(([k, v]) => [k, sig(v)]),
      ),
      tolerance: TOLERANCE,
      holds: midpointHolds,
    },
    result: C.result(s),
  };
}

/** The Pascal hexagon's three opposite-side crossings, each checked on EF. */
function pascalReading(C: Core, s: State) {
  const g = C.compute(s);
  const O = { x: g.circle.x, y: g.circle.y };
  const exact = {
    // Hexagon A B D' D C A': sides 1&4, 2&5, 3&6.
    X: C.intersect(s.A, s.B, s.D, s.C),
    E: C.intersect(s.B, g.Dp, s.C, g.Ap),
    O: C.intersect(g.Dp, s.D, g.Ap, s.A),
  };
  const targets: Record<string, Pt> = { X: g.X, E: g.E, O };
  const crossings = Object.fromEntries(
    Object.entries(exact).map(([name, p]) => [name, {
      point: pt(p),
      drawn: C.finite(p) && g.lineEF.nan !== true,
      distanceToEF: sig(distanceToLine(C, p, g.E, g.F)),
      identifiesAs: match(C, p, targets),
    }]),
  );
  const allOnEF = Object.values(exact).every((p) => {
    const d = distanceToLine(C, p, g.E, g.F);
    return Number.isFinite(d) && d < TOLERANCE;
  });
  const allIdentified = Object.values(crossings).every((v) => v.identifiesAs !== null);
  return {
    hexagon: ["A", "B", "D'", "D", "C", "A'"],
    oppositeSidePairs: ["AB with DC", "BD' with CA'", "D'D with A'A"],
    antipodes: { Ap: pt(g.Ap), Dp: pt(g.Dp) },
    crossings,
    allOnEF,
    allIdentified,
    pageCorrection:
      "The page says Pascal puts E, F and X on the line; strictly the hexagon gives X, E and O (the two diameters meet at the centre), and F lies on it because O is the midpoint of EF. If D' coincides with B the hexagon has two equal vertices and this proof degenerates, though the collinearity still holds.",
  };
}

/** Place D so CD is parallel to AB, then ask the core what happens to X. */
function parallelReading(C: Core, s: State) {
  const circle = C.circumcircle(s.A, s.B, s.C);
  const direction = { x: s.B.x - s.A.x, y: s.B.y - s.A.y };
  const throughC = { x: s.C.x + direction.x, y: s.C.y + direction.y };
  const D = C.snapD(circle, s.C, throughC);
  if (!C.finite(D)) {
    throw new Error("the line through C parallel to AB misses the circle; move A, B or C");
  }
  const parallelState = { ...s, D };
  const g = C.compute(parallelState);
  const O = { x: g.circle.x, y: g.circle.y };
  const dO = distanceToLine(C, O, g.E, g.F);
  // The determinant GeoSDoub.Intersect tests for AB against CD.
  const determinant =
    (s.B.x - s.A.x) * (s.C.y - D.y) - (s.C.x - D.x) * (s.B.y - s.A.y);
  return {
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(D) },
    determinant: sig(determinant),
    eAndO: {
      distanceOfOToEF: sig(dO),
      holds: Number.isFinite(dO) && dO < TOLERANCE,
    },
    parallelEpsilon: C.PARALLEL_EPS,
    x: {
      point: pt(g.X),
      drawn: g.nan.X !== true,
      why: `GeoSDoub.Intersect returns NaN when |determinant| < ${C.PARALLEL_EPS}, so the dot is hidden rather than drawn at infinity.`,
    },
    picture: reading(C, parallelState),
  };
}

const SAVED_ARGS =
  '{"width":600,"height":550,"A":{"x":183,"y":165},"B":{"x":300,"y":385},' +
  '"C":{"x":420,"y":165},"D":{"x":264.5653664803345,"y":106.06436812379349},' +
  '"names":true,"statement":false,"hint":false,"moves":1,"explored":true}';

const COLLINEARITY_NOTE =
  "With A, B, C, D on the circle, E is the crossing of the perpendicular to BD at B and the perpendicular to AC at C, F is the crossing of the perpendicular to AC at A and the perpendicular to BD at D, and X = AB ∩ CD. distanceOfXToEF and distanceOfOToEF are the core's distances from the line EF in board units; both stay below tolerance, confirming the page's four-points-on-a-line claim. The applet's intersect returns NaN for parallel lines (|determinant| below 1), which is how the infinity case is hidden.";
const MIDPOINT_NOTE =
  "The four perpendiculars meet in E, F, G, H; opposite sides are both perpendicular to AC or both perpendicular to BD, so they form a parallelogram. EF and GH are its diagonals, and the core measures both midpoints against O as well as |OE| - |OF|; all gaps stay below tolerance, so O is exactly the midpoint of EF.";

export function actions(): GameActions {
  return {
    collinearity: {
      describe:
        "Place A, B, C and D (each {x, y} or [x, y], y downward, in the page's 600 x 550 board; omit any to use the opening figure, and an omitted D is re-snapped to the new circumcircle) and rebuild the real construction. Report E, F, G, H and X, the circle centre O and radius, and measure how far X and O sit from the line EF; both residuals below tolerance confirm that O, E, F and X are collinear. Points, widths, heights, the three display options and move/explored flags are all validated.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        return { ...reading(C, readState(C, args)), note: COLLINEARITY_NOTE };
      },
    },

    midpoint: {
      describe:
        "For the same four points, measure the crossing points E, F, G, H of the four perpendiculars with the real core, the midpoints of the diagonals EF and GH, and their gaps to the circle's centre O. The gaps and the difference |OE| - |OF| being below tolerance confirm the page's stronger claim that O is the midpoint of EF, with EFGH a parallelogram.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        return {
          corners: r.corners,
          circle: r.circle,
          crossings: { E: r.crossings.E, F: r.crossings.F, G: r.crossings.G, H: r.crossings.H },
          midpoint: r.midpoint,
          result: r.result,
          note: MIDPOINT_NOTE,
        };
      },
    },

    pascal_hexagon: {
      describe:
        "Take the antipodes A' and D' from the core's circle and apply Pascal's theorem to the hexagon A B D' D C A'. The core's line intersections give the three opposite-side crossings AB ∩ DC = X, BD' ∩ CA' = E and D'D ∩ A'A = O; report each crossing, its distance from EF and which named point it identifies. This shows that Pascal supplies X, E and O, while F joins them only because O is the midpoint of EF; when D' coincides with B the proof degenerates.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...pascalReading(C, s),
          note:
            "The core's D'D and A'A are diameters, so their crossing is O, the circle's centre. "
            + "The page's own wording ('E, F and X on Pascal's line') is loose: the hexagon gives X, E and O, and F follows from the midpoint property.",
        };
      },
    },

    parallel_ab_cd: {
      describe:
        "Keep A, B and C, but place D at the other crossing of the circumcircle with the line through C parallel to AB, using the core's own circle-line intersection. Then AB and CD are parallel: report the determinant, show that the core returns NaN for X so its dot is hidden, and confirm that E, F and O are still collinear with O at the midpoint of EF. This is the page's infinity case, not a second theorem.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...parallelReading(C, s),
          note:
            "AB is parallel to CD here, so the core's X is NaN and the page hides the dot instead of drawing a point at infinity. "
            + `${COLLINEARITY_NOTE} ${MIDPOINT_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Pascal in a Quadrilateral state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("missing saved Pascal in a Quadrilateral state");
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saved with Track.state.
    width: s.width,
    height: s.height,
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
    names: s.names,
    statement: s.statement,
    hint: s.hint,
    moves: s.moves,
    explored: s.explored,
    // The core's reading of the same position.
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the board size, the four corner points, the three display options, the move count and the explored flag; the core rebuilds the circle, the four perpendiculars, E, F, G, H and X from those corners. "
        + `${COLLINEARITY_NOTE} ${MIDPOINT_NOTE}`,
    },
  };
}
