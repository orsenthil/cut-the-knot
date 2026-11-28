/*
 * run_game_logic actions and saved-position reader for Perp Indiameter.
 *
 * The real core is perp-in-diameter/perp-in-diameter-core.js, copied into
 * src/generated/cores/ at build time. A circle is inscribed in triangle ABC;
 * MN is the diameter perpendicular to AC, N is its touch point on AC, and
 * L = BM ∩ AC. The page asks whether AN = CL. The core's exact() rebuilding
 * from side lengths (I = (aA+bB+cC)/(a+b+c), I_b = (aA-bB+cC)/(a-b+c)) is
 * what measures AN = CL = p-a, CN = AL = p-c and LN = |a-c|; its compute()
 * follows the applet's drawing, including the tangent at M and the B-excircle.
 * Every number below is measured by that core, never hard-coded.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type State = {
  A: Pt; B: Pt; C: Pt;
  names: boolean; premises: boolean; statement: boolean; hint: boolean;
  moves: number; explored: boolean;
};
type Compute = {
  inc: Circle; ex: Circle;
  N: Pt; M: Pt; L: Pt; parallelEnd: Pt; E: Pt; F: Pt;
  X: Pt; Y: Pt; Z: Pt; W: Pt;
  points: Record<string, Pt>;
  nan: boolean;
};
type Exact = {
  a: number; b: number; c: number; p: number;
  I: Pt; Ib: Pt; N: Pt; M: Pt; L: Pt; X: Pt; Y: Pt; Z: Pt; W: Pt;
  E: Pt; F: Pt; radius: number;
};
type Residuals = {
  sides: Exact; scale: number;
  AN: number; CN: number; AL: number; CL: number; LN: number;
  main: number; anFormula: number; cnFormula: number;
  alFormula: number; clFormula: number; lnFormula: number;
  tangentAY: number; tangentAX: number; tangentCW: number;
  tangentCN: number; tangentXY: number; tangentSum: number;
  efParallel: number; mnPerp: number; tangentAtM: number;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  START: Record<string, Pt>;
  HANDLES: string[];
  OPTIONS: string[];
  start(options?: Json): State;
  compute(s: State): Compute;
  exact(s: State): Exact | null;
  residuals(s: State): Residuals | null;
  result(s: State): string | null;
  dist(p: Pt, q: Pt): number;
};

const core = (): Core => cores["perp-in-diameter"].PerpInDiameterCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const FORMULA_NOTE =
  "AN = CL is the page's question; the core's independent barycentric construction confirms that both are p-a, with CN = AL = p-c and LN = |a-c| (a = BC, c = AB, p the semiperimeter). Each residual is a signed difference in board units, and holds means its size is below tolerance = 1e-9 times the longest side; very thin triangles lose a few digits but no counterexample appeared.";
const TANGENT_NOTE =
  "The tangent through M parallel to AC meets AB at E and BC at F; the homothety from B sends the incircle to the B-excircle and M to L, so L and N are the two touch points on AC. Equal tangents from A and C give AY = AL, AX = AN, CW = CL, CN = CZ and XY = ZW, and adding them gives CL + CN = AL + AN. X and Z are the incircle's touch points; Y and W belong to the excircle opposite B.";
const LABEL_NOTE =
  "The page's written solution calls E and F the incircle's touch points on AB and BC, but they are the intersections of the tangent at M with those sides; the applet names the real touch points X and Z. On the opening triangle E is about 21 units from X and F about 24 units from Z, and both gaps stay nonzero; this action measures them from the same core the page draws with.";
const POSITION_NOTE =
  "Track.state saves the three corners, the four checkbox switches, the move count and the explored flag; the core rebuilds the incircle, the diameter MN, L, E, F and the B-excircle from the corners, then re-measures the page's formulas and equal tangents. ";

/** A corner argument as { x, y } or [x, y], with finite coordinates. */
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

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

function countArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) {
    throw new Error(`argument "${key}" must be a non-negative integer, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A real core state; omitted corners and switches keep the opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of triangle corners and switches");
  const s = C.start({
    A: pointArg(args, "A", C.START.A),
    B: pointArg(args, "B", C.START.B),
    C: pointArg(args, "C", C.START.C),
    names: boolArg(args, "names", true),
    premises: boolArg(args, "premises", false),
    statement: boolArg(args, "statement", false),
    hint: boolArg(args, "hint", false),
  });
  // start() always begins a fresh play; restore the record's own counters.
  s.moves = countArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** One signed residual and whether it is small enough to confirm the claim. */
function claim(v: number | null | undefined, tolerance: number) {
  return {
    residual: sig(v ?? null),
    holds: v !== null && v !== undefined && Number.isFinite(v) && Math.abs(v) < tolerance,
  };
}

/** Everything the actions and position() say about one triangle. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const r = C.residuals(s);
  const e = r ? r.sides : null;
  const tolerance = r ? 1e-9 * r.scale : 1e-8;
  const formula = r ? {
    "AN = CL": claim(r.main, tolerance),
    "AN = p-a": claim(r.anFormula, tolerance),
    "CL = p-a": claim(r.clFormula, tolerance),
    "CN = p-c": claim(r.cnFormula, tolerance),
    "AL = p-c": claim(r.alFormula, tolerance),
    "LN = |a-c|": claim(r.lnFormula, tolerance),
  } : null;
  const tangent = r ? {
    "AY = AL": claim(r.tangentAY, tolerance),
    "AX = AN": claim(r.tangentAX, tolerance),
    "CW = CL": claim(r.tangentCW, tolerance),
    "CN = CZ": claim(r.tangentCN, tolerance),
    "XY = ZW": claim(r.tangentXY, tolerance),
    "CL + CN = AL + AN": claim(r.tangentSum, tolerance),
  } : null;
  const geometry = r ? {
    "EF || AC": claim(r.efParallel, tolerance),
    "MN perpendicular to AC": claim(r.mnPerp, tolerance),
    "tangent at M is one radius away": claim(r.tangentAtM, tolerance),
  } : null;
  const allClaims = [...Object.values(formula ?? {}), ...Object.values(tangent ?? {}), ...Object.values(geometry ?? {})];
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    points: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      N: pt(g.N), M: pt(g.M), L: pt(g.L),
      E: pt(g.E), F: pt(g.F), X: pt(g.X), Y: pt(g.Y), Z: pt(g.Z), W: pt(g.W),
    },
    incircle: { center: pt(g.inc.center), radius: r6(g.inc.radius) },
    excircleB: { center: pt(g.ex.center), radius: r6(g.ex.radius) },
    sides: e ? { a: r6(e.a), b: r6(e.b), c: r6(e.c), p: r6(e.p) } : null,
    lengths: r ? { AN: r6(r.AN), CL: r6(r.CL), CN: r6(r.CN), AL: r6(r.AL), LN: r6(r.LN) } : null,
    expected: e ? {
      "AN = CL = p-a": r6(e.p - e.a),
      "CN = AL = p-c": r6(e.p - e.c),
      "LN = |a-c|": r6(Math.abs(e.a - e.c)),
    } : null,
    formulas: formula,
    tangentEqualities: tangent,
    geometry,
    labelCheck: {
      dist_E_X: r6(C.dist(g.E, g.X)),
      dist_F_Z: r6(C.dist(g.F, g.Z)),
      E_is_not_X: C.dist(g.E, g.X) > 1e-6,
      F_is_not_Z: C.dist(g.F, g.Z) > 1e-6,
    },
    tolerance: sig(tolerance),
    allHold: allClaims.length > 0 && allClaims.every((c) => c.holds),
    degenerate: r === null,
    constructionBroken: g.nan === true,
    result: C.result(s),
  };
}

/** The position saved by the browser fixture: one small drag of corner A. */
const SAVED_ARGS =
  '{"A":[253,393.75],"B":[62.5,393.75],"C":[71,225],' +
  '"names":true,"premises":false,"statement":false,"hint":false,"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    an_equals_cl: {
      describe:
        "With triangle corners A, B, C as {x, y} or [x, y] (y downward, in the page's 500 by 450 board; omit any to use the opening triangle), rebuild the incircle, the diameter MN perpendicular to AC and L = BM ∩ AC, then measure AN and CL with an independent construction from the side lengths. The page's formulas AN = CL = p-a, CN = AL = p-c and LN = |a-c| are each reported as a signed residual and a holds flag, where a = BC, c = AB and p is the semiperimeter. Points off the board are clamped; a non-finite corner or a bad switch is rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const read = reading(C, s);
        return {
          board: read.board,
          handles: { A: read.points.A, B: read.points.B, C: read.points.C },
          constructed: { N: read.points.N, M: read.points.M, L: read.points.L },
          sides: read.sides,
          lengths: read.lengths,
          expected: read.expected,
          formulas: read.formulas,
          tolerance: read.tolerance,
          holds: read.formulas !== null && Object.values(read.formulas).every((c) => c.holds),
          degenerate: read.degenerate,
          result: read.result,
          note: FORMULA_NOTE,
        };
      },
    },

    tangent_equalities: {
      describe:
        "On the same triangle, use the real core to check the equal-tangent chain from the incircle's touch points X (on AB) and Z (on BC) and the B-excircle's touch points Y (on AB) and W (on BC), with N the incircle's touch point on AC and L the excircle's: AY = AL, AX = AN, CW = CL, CN = CZ, XY = ZW and CL + CN = AL + AN. It also checks that EF is parallel to AC, that MN is perpendicular to AC, and that the tangent at M is one inradius away from the incenter. Every claim is a signed residual with a holds flag; the touch points and both circles' centres and radii come from the core.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const read = reading(C, s);
        return {
          board: read.board,
          touchPoints: { X: read.points.X, Y: read.points.Y, Z: read.points.Z, W: read.points.W },
          onAC: { N: read.points.N, L: read.points.L },
          incircle: read.incircle,
          excircleB: read.excircleB,
          tangentEqualities: read.tangentEqualities,
          geometry: read.geometry,
          tolerance: read.tolerance,
          holds: read.tangentEqualities !== null && read.geometry !== null &&
            Object.values(read.tangentEqualities).every((c) => c.holds) &&
            Object.values(read.geometry).every((c) => c.holds),
          degenerate: read.degenerate,
          result: read.result,
          note: TANGENT_NOTE,
        };
      },
    },

    corrected_labels: {
      describe:
        "The page's written solution mislabels E and F as the incircle's touch points on AB and BC; in the applet and this core they are where the tangent at M parallel to AC meets those sides, and the real touch points are X and Z. This action rebuilds both pairs from the same corners, measures the distances EX and FZ (about 21 and 24 units on the opening triangle), reports Y and W for the B-excircle, and checks EF || AC and that the tangent at M is one inradius away. Both gaps stay nonzero, so E and F must not be read as touch points.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const read = reading(C, s);
        return {
          board: read.board,
          tangentThroughM: { M: read.points.M, E: read.points.E, F: read.points.F },
          incircleTouchPoints: { X: read.points.X, Z: read.points.Z },
          excircleTouchPoints: { Y: read.points.Y, W: read.points.W },
          labelCheck: read.labelCheck,
          geometry: read.geometry,
          tolerance: read.tolerance,
          mislabelConfirmed: read.labelCheck.E_is_not_X && read.labelCheck.F_is_not_Z,
          degenerate: read.degenerate,
          result: read.result,
          note: LABEL_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Perp Indiameter state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const read = reading(C, s);
  return {
    stateVersion,
    // The fields the page saved (A, B and C are the corners; the rest are switches).
    A: read.points.A, B: read.points.B, C: read.points.C,
    names: s.names, premises: s.premises, statement: s.statement, hint: s.hint,
    moves: s.moves, explored: s.explored,
    // The core's reading of the same position.
    reading: {
      ...read,
      note: POSITION_NOTE + FORMULA_NOTE + " " + TANGENT_NOTE + " " + LABEL_NOTE,
    },
  };
}
