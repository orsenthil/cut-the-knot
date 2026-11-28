/*
 * run_game_logic actions and saved-position reader for Pappus.
 *
 * The real core is pappus/pappus-core.js, copied into src/generated/cores/ at
 * build time. Six handles A, B, C on one line and a, b, c on another give six
 * joins whose three crossings are labelled 1 = Bc∩bC, 2 = Ac∩aC and
 * 3 = Ab∩aB; Pappus' theorem says those three crossings are collinear. The
 * same nine points and nine lines also make the three triples {A,B,C},
 * {a,b,c}, {1,2,3} interchangeable. Every number below is measured by that
 * core, including its exact intersections for the collinearity residual.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Crossing = { point: Pt; nan: boolean };
type State = {
  A: Pt; C: Pt; a: Pt; c: Pt; B: Pt; b: Pt;
  tB: number; tb: number;
  mode: string;
  moves: number;
  explored: boolean;
};
type Compute = {
  crossings: Record<string, Crossing>;
  pappusLine: { a: Pt; b: Pt; nan: boolean };
};
type Residuals = {
  crossings: Record<string, Pt>;
  collinearity: number;
  scale: number;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  MODES: string[];
  START: Record<string, Pt>;
  T: { B: number; b: number };
  start(options?: Json): State;
  compute(s: State): Compute;
  residuals(s: State): Residuals;
  projectParameter(p: Pt, first: Pt, second: Pt): number | null;
  result(s: State): string | null;
};

const core = (): Core => cores["pappus"].PappusCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The page's own labels for the three crossings. */
const LABELS: Record<string, string> = {
  "1": "Bc ∩ bC",
  "2": "Ac ∩ aC",
  "3": "Ab ∩ aB",
};

const THEOREM_NOTE =
  "Pappus' two-line theorem: with A, B, C on one line and a, b, c on another, the crossings 1 = Bc ∩ bC, 2 = Ac ∩ aC and 3 = Ab ∩ aB lie on one line. collinearityError is the core's exact distance from crossing 2 to the line through crossings 3 and 1, divided by the picture's scale; below tolerance it confirms the theorem. If a marked point sits where the two base lines cross, the triples share a point and the crossings run off — the degenerate case the page hedges about.";
const DUAL_NOTE =
  "The Dual button does not draw a different figure: it hides the point names and shows the same nine lines' names, illustrating duality. The page's dual statement prints '3 = Ab ∩ bA', but bA is the same line as Ab, so that is a typo for aB — the direct statement and this core use Ab ∩ aB. This is the two-line collinearity theorem, not PappusDual (three vertical and three horizontal lines with concurrent joins) and not PappusPyth (parallelograms on a triangle's sides generalising Euclid I.47).";
const INTERCHANGE_NOTE =
  "The Pappus configuration has nine points on nine lines, each point on three lines, so the three collinear triples {A,B,C}, {a,b,c} and {1,2,3} play the same role. Rebuilding from two of them recovers the third: on the Pappus line the construction's three positions are crossings 1, 3, 2, and using those with {A,B,C} recovers {a,b,c} while using them with {a,b,c} recovers {A,B,C}.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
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
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** A real core state; omitted handles and parameters keep the page's opening ones. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of handles and parameters");
  const mode = args.mode === undefined || args.mode === null ? C.MODES[0] : String(args.mode);
  if (!C.MODES.includes(mode)) {
    throw new Error(`argument "mode" must be one of ${C.MODES.join(", ")}, got ${JSON.stringify(args.mode)}`);
  }
  const s = C.start({
    A: pointArg(args, "A", C.START.A),
    C: pointArg(args, "C", C.START.C),
    a: pointArg(args, "a", C.START.a),
    c: pointArg(args, "c", C.START.c),
    tB: numArg(args, "tB", C.T.B),
    tb: numArg(args, "tb", C.T.b),
    mode,
  });
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = args.explored === true;
  return s;
}

/** Everything the two actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const r = C.residuals(s);
  const tolerance = 1e-8;
  const collinear = Number.isFinite(r.collinearity) && r.collinearity < tolerance;
  const crossings = Object.fromEntries(["1", "2", "3"].map((k) => {
    const c = g.crossings[k];
    return [k, {
      label: LABELS[k],
      drawn: c.nan !== true,
      point: pt(c.point),
      exact: pt(r.crossings[k]),
    }];
  }));
  return {
    view: s.mode,
    handles: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      a: pt(s.a), b: pt(s.b), c: pt(s.c),
    },
    parameters: { tB: r6(s.tB), tb: r6(s.tb) },
    crossings,
    pappusLine: {
      through: ["3", "1"],
      drawn: g.pappusLine.nan !== true,
      from: pt(r.crossings["3"]),
      to: pt(r.crossings["1"]),
    },
    collinearityError: sig(r.collinearity),
    scale: r6(r.scale),
    tolerance,
    collinear,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

/** Which named point of a triple a rebuilt crossing has landed on. */
function match(p: Pt | null, targets: Record<string, Pt>, eps = 1e-4): string | null {
  if (!p) return null;
  for (const [name, q] of Object.entries(targets)) {
    if (Math.hypot(p.x - q.x, p.y - q.y) < eps) return name;
  }
  return null;
}

const SAVED_ARGS =
  '{"A":[136.33333333333334,82.5],"C":[266.6666666666667,62.5],' +
  '"a":[133.33333333333334,177.5],"c":[266.6666666666667,187.5],' +
  '"tB":0.5,"tb":0.3333333333333333,"mode":"pappus"}';

export function actions(): GameActions {
  return {
    crossings_collinear: {
      describe:
        "For six handle points A, B, C on one line and a, b, c on another (each {x, y} or [x, y], y downward, in the page's 400 x 250 board; omit any to use the page's opening positions), with optional tB/tb parameters and view mode, draw the two base lines, six joins and three crossings labelled 1 = Bc∩bC, 2 = Ac∩aC, 3 = Ab∩aB, and measure how far crossing 2 sits from the line through crossings 3 and 1. That scaled residual confirms Pappus' theorem when it is below tolerance; points off the board are clamped, a bad mode or point is rejected, and Dual only swaps which names are drawn. The page's dual statement writes 'Ab∩bA', a typo for Ab∩aB.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...reading(C, s),
          note: `${THEOREM_NOTE} ${DUAL_NOTE}`,
        };
      },
    },

    interchangeable_triples: {
      describe:
        "Starting from the same six handles, take two of the three collinear triples {A,B,C}, {a,b,c}, {1,2,3} as the two base lines and rebuild the construction with the real core; the third triple is recovered. This action does both directions — {A,B,C} with the Pappus crossings recovers {a,b,c}, and those crossings with {a,b,c} recovers {A,B,C} — naming each recovered crossing, which checks that the three triples are interchangeable.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const x = C.residuals(s).crossings;
        // On the Pappus line the construction's three positions are 1, 3, 2.
        const P = { A: x["1"], C: x["3"], B: x["2"] };
        const tOnP = C.projectParameter(P.B, P.A, P.C);
        if (tOnP === null || !Number.isFinite(tOnP)) {
          throw new Error("the three crossings do not determine a finite line here; move a handle apart and try again");
        }
        const fromAC = C.start({ A: s.A, C: s.C, tB: s.tB, a: P.A, c: P.C, tb: tOnP, mode: s.mode });
        const fromP = C.start({ A: P.A, C: P.C, tB: tOnP, a: s.a, c: s.c, tb: s.tb, mode: s.mode });
        const r1 = C.residuals(fromAC).crossings;
        const r2 = C.residuals(fromP).crossings;
        const recover = (r: Record<string, Pt>, targets: Record<string, Pt>) => ({
          "1": { point: pt(r["1"]), recovers: match(r["1"], targets) },
          "2": { point: pt(r["2"]), recovers: match(r["2"], targets) },
          "3": { point: pt(r["3"]), recovers: match(r["3"], targets) },
        });
        const abc = { a: s.a, b: s.b, c: s.c };
        const ABC = { A: s.A, B: s.B, C: s.C };
        const recoveredABC = recover(r1, abc);
        const recoveredUpper = recover(r2, ABC);
        const allRecovered = Object.values(recoveredABC).every((v) => v.recovers !== null)
          && Object.values(recoveredUpper).every((v) => v.recovers !== null);
        return {
          view: s.mode,
          pappusLineRoles: { A: "crossing 1", C: "crossing 3", B: "crossing 2", tB: r6(tOnP) },
          fromUpperAndPappus: {
            baseLines: ["A,B,C", "1,3,2"],
            recovered: recoveredABC,
            target: "a,b,c",
          },
          fromPappusAndLower: {
            baseLines: ["1,3,2", "a,b,c"],
            recovered: recoveredUpper,
            target: "A,B,C",
          },
          interchangeable: allRecovered,
          collinearityErrors: {
            rebuiltFromUpper: sig(C.residuals(fromAC).collinearity),
            rebuiltFromPappus: sig(C.residuals(fromP).collinearity),
          },
          note: `${INTERCHANGE_NOTE} ${DUAL_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pappus state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saved (B and b are the core's riders on the two bases).
    A: pt(s.A), C: pt(s.C), a: pt(s.a), c: pt(s.c),
    tB: r6(s.tB), tb: r6(s.tb),
    B: pt(s.B), b: pt(s.b),
    mode: s.mode,
    moves: s.moves,
    explored: s.explored,
    // The core's reading of the same position.
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the four base-line ends, the two rider parameters, the derived riders B and b, the chosen view, the move count and the explored flag; the core rebuilds the six joins and three crossings from those ends and measures how far crossing 2 is from the line through crossings 3 and 1. "
        + `${THEOREM_NOTE} ${DUAL_NOTE}`,
    },
  };
}
