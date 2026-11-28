/*
 * run_game_logic actions and saved-position reader for ParaAndAngleBisector.
 *
 * The real core is para-and-angle-bisector/para-and-angle-bisector-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by that core. Coordinates are the page's 500 x 400 board, with y
 * downward. ABCD is a parallelogram, G slides on the line BC with G = C +
 * coef*(B - C), F is where AG crosses DC, and E is the circumcentre of CFG,
 * so EF = EG = EC automatically. The IMO 2007 claim is that E lies on the
 * circle through B, C and D exactly when AG bisects angle DAB, provided F is
 * on the segment DC. This is an illustration with no win or loss.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt; G: Pt;
  center: Pt; coef: number;
  showNames: boolean; hintWanted: boolean;
  moves: number; explored: boolean;
  F: Pt | null;
};
type Compute = {
  A: Pt; B: Pt; C: Pt; D: Pt; G: Pt;
  F: Pt | null; E: Pt | null; K: Pt; L: Pt | null; M: Pt;
  circleBCD: Circle | null; circleCFG: Circle | null;
  finished: boolean;
  dag: number; bag: number; bisects: boolean; angleGap: number;
  showHint: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; CX: number; CY: number; S: number;
  COEF0: number; PAD: number; PARALLEL_EPS: number; FINISH_TOL: number;
  HANDLES: string[];
  dist(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  midpoint(p: Pt, q: Pt): Pt;
  reflect(p: Pt, center: Pt): Pt;
  dot(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  along(p: Pt, q: Pt, t: number): Pt;
  clampPoint(p: Pt): Pt | null;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  circumcircle(p: Pt, q: Pt, r: Pt): Circle | null;
  segmentParam(p: Pt, a: Pt, b: Pt): number;
  coefFromPoint(p: Pt, b: Pt, c: Pt, previous: number): number;
  angleDeg(v: Pt, p: Pt, q: Pt): number;
  compute(s: State): Compute;
  start(options?: Json): State;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

const core = (): Core =>
  cores["para-and-angle-bisector"].ParaAndAngleBisectorCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number => (Number.isFinite(v) ? Number(v.toExponential(3)) : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const circle = (c: Circle | null): { center: Pt | null; radius: number } | null =>
  c ? { center: pt(c.center), radius: r6(c.radius) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;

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

/** A point that may be null (the construction's F). */
function optionalPt(args: Json, key: string, fallback: Pt | null): Pt | null {
  const v = args[key];
  if (v === undefined || v === null) return pt(fallback);
  return pt(pointArg(args, key, fallback ?? { x: 0, y: 0 }));
}

/**
 * A real core state. The four corners may be supplied; the core mirrors the
 * opposite corner across midpoint(A, C) whenever a corner is dragged, keeps G
 * on the line BC via its coefficient, and clamps handles to the board. Supply
 * either G (the core projects it onto BC) or coef; omit both for the opening
 * coefficient -0.4. Checkbox flags, moves and explored are optional.
 */
function readState(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object of handles and options`);
  const opening = C.start({});
  const options: Json = {};
  for (const name of ["A", "B", "C", "D"]) {
    options[name] = pointArg(args, name, opening[name as keyof State] as Pt);
  }
  if (args.G !== undefined && args.G !== null) {
    options.G = pointArg(args, "G", opening.G);
  } else if (args.coef !== undefined && args.coef !== null) {
    options.coef = num(args, "coef");
  }
  for (const flag of ["showNames", "hintWanted"] as const) {
    if (args[flag] !== undefined && args[flag] !== null) {
      if (typeof args[flag] !== "boolean") {
        throw new Error(`${where}.${flag} must be true or false, got ${JSON.stringify(args[flag])}`);
      }
      options[flag] = args[flag];
    }
  }
  const s = C.start(options);
  if (args.moves !== undefined && args.moves !== null) {
    const moves = num(args, "moves");
    if (!Number.isInteger(moves) || moves < 0) {
      throw new Error(`${where}.moves must be a non-negative integer`);
    }
    s.moves = moves;
  }
  if (args.explored !== undefined && args.explored !== null) {
    if (typeof args.explored !== "boolean") {
      throw new Error(`${where}.explored must be true or false, got ${JSON.stringify(args.explored)}`);
    }
    s.explored = args.explored;
  }
  return s;
}

/** Raw core measurements behind both the printed reading and the identities. */
function measures(C: Core, s: State) {
  const g = C.compute(s);
  const p = C.dist(s.C, s.G);              // CG
  const q = C.dist(s.C, s.B);              // CB
  const side = C.dist(s.C, s.D);           // CD = AB
  const k = p + q > 0 ? p / (p + q) : NaN;
  const fParam = g.F ? C.segmentParam(g.F, s.C, s.D) : NaN;
  const cf = g.F ? C.dist(s.C, g.F) : NaN;
  const kPicture = side > 0 ? cf / side : NaN;
  const centreDistance = g.circleBCD && g.E ? C.dist(g.circleBCD.center, g.E) : NaN;
  const centreGap = centreDistance - (g.circleBCD ? g.circleBCD.radius : NaN);
  const insideDC = Number.isFinite(fParam) && fParam >= 0 && fParam <= 1;
  const simson = g.F && g.L
    ? ((g.L.x - g.K.x) * (g.M.y - g.K.y) - (g.L.y - g.K.y) * (g.M.x - g.K.x)) /
      Math.max(1, C.dist(g.K, g.L) * C.dist(g.K, g.M))
    : NaN;
  return { g, p, q, side, k, fParam, cf, kPicture, centreDistance, centreGap, insideDC, simson };
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const m = measures(C, s);
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
    G: pt(s.G),
    derived: { F: pt(m.g.F), E: pt(m.g.E), K: pt(m.g.K), L: pt(m.g.L), M: pt(m.g.M) },
    circles: {
      BCD: circle(m.g.circleBCD),
      CFG: circle(m.g.circleCFG),
      centreDistance: r6(m.centreDistance),
      centreGap: sig(m.centreGap),
      appletTolerance: C.FINISH_TOL,
      E_on_BCD: m.g.finished,
    },
    lengths: {
      p_CG: r6(m.p), q_CB: r6(m.q), s_CD: r6(m.side),
      pPlusQ: r6(m.p + m.q),
      pPlusQMinusS: sig(m.p + m.q - m.side),
      squaredResidual: sig((m.p + m.q) ** 2 - m.side ** 2),
    },
    fraction: {
      k: r6(m.k), kFromPicture: r6(m.kPicture), difference: sig(m.k - m.kPicture),
      CF: r6(m.cf),
    },
    angles: {
      DAGDeg: r6(m.g.dag), GABDeg: r6(m.g.bag),
      gapDeg: sig(m.g.angleGap), bisects: m.g.bisects,
    },
    F: { parameterFromCtoD: r6(m.fParam), insideDC: m.insideDC },
    simsonLineResidual: sig(m.simson),
    iffHoldsUnderHypothesis: !m.insideDC || m.g.finished === m.g.bisects,
    showHint: m.g.showHint,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const SOLVE_NOTE =
  "With p = CG, q = CB and s = CD, the circle condition reduces to p(p + 2q)[(p + q)^2 - s^2] = 0, so for positive p and q it says p + q = s. The action puts G at distance s - q beyond C, which the core then checks: E lands on the circle through BCD and the two angles at A match. G is clamped to the board by the core, so a shape whose solution lies off the board is reported as unreachable.";
const FRACTION_NOTE =
  "The line AG cuts CD at F with CF = k*s and k = p/(p + q) = CG/(CG + CB); the action measures k both from the two lengths and from CF/CD on the drawn picture. When p + q = s, that makes CG + CB = CD, so BG = AB, triangle ABG is isosceles and AG bisects angle DAB; the core's circle test and angle test agree whenever F lies on the segment DC.";
const QUIRK_NOTE =
  "The applet only tests whether E is within one pixel of the circle through B, C and D; it never checks that F lies inside DC. With G almost at C, E is almost at C, which is already on that circle, so the test lights up while the angles at A are far apart; moving G just past C puts F outside the segment. These are drawing quirks outside the olympiad problem's hypotheses, not counterexamples to the proved iff.";
const POSITION_NOTE =
  "Track.state saves the four corners, the fixed midpoint of AC, the coefficient that places G on line BC, the two checkbox flags, the move count, the explored flag and the derived F and G. The core rebuilds G from the coefficient and F where AG meets DC, then measures the two circles, the angle split, the fraction k = p/(p + q) and the Simson-line residual.";

/** Example: the fixture saved by the real page in porting/live-fixtures/. */
const SAVED_ARGS =
  '{"A":[153,300],"B":[370,300],"C":[347,175],"D":[130,175],"coef":-0.4,' +
  '"showNames":true,"hintWanted":false,"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    solve_bisector: {
      describe:
        "Given the parallelogram corners A, B, C and D (default: the page's opening parallelogram, each as [x, y] or { x, y } in the page's 500 x 400 board; the example uses the saved position), slide G along the line BC to the exact spot where the centre E of the circle through C, F and G lands on the circle through B, C, D. The action computes p = CG = CD - CB and k = p/(p+q), rebuilds that picture with the real core, and checks the applet's one-pixel finish test, the two equal angles at A and the length identity; it reports when the needed G is off the board.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const q = C.dist(s.C, s.B);
        const side = C.dist(s.C, s.D);
        const p = side - q;
        if (!(p > 0) || !(q > 0)) {
          throw new Error("this shape needs CD > CB to place G beyond C; move a corner and try again");
        }
        const wanted = -p / q;                 // G = C + coef*(B - C)
        const solved = C.start({
          A: s.A, B: s.B, C: s.C, D: s.D, coef: wanted,
          showNames: s.showNames, hintWanted: s.hintWanted,
        });
        solved.moves = s.moves;
        solved.explored = s.explored;
        const reachable = Math.abs(solved.coef - wanted) < 1e-9;
        const m = measures(C, solved);
        return {
          requestedCoef: r6(wanted),
          realizedCoef: sig(solved.coef),
          CG_needed: r6(p),
          k_expected: r6(p / side),
          G: pt(solved.G),
          reachableOnBoard: reachable,
          solutionFound: m.g.finished && m.g.bisects,
          reading: reading(C, solved),
          note: reachable
            ? SOLVE_NOTE
            : `${SOLVE_NOTE} Here the core clamped the requested G to the board, so the exact solution is not reachable from this shape.`,
        };
      },
    },

    length_fraction: {
      describe:
        "Measure an arbitrary saved picture: give the corners A, B, C, D and either G or coef (or omit them for the page's opening coefficient -0.4), with optional checkbox flags and move count. The action reports p = CG, q = CB, s = CD, the fraction k = p/(p+q) against CF/CD measured on the drawing, the residuals of (p+q)^2 = s^2, and whether the circle test and angle test agree under the problem's hypothesis that F is inside DC.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const m = measures(C, s);
        return {
          ...reading(C, s),
          identities: {
            kMatchesCFOverCD: Math.abs(m.k - m.kPicture) < TOL,
            pPlusQEqualsS: Math.abs(m.p + m.q - m.side) < TOL * Math.max(1, m.side),
            squaredEquals: Math.abs((m.p + m.q) ** 2 - m.side ** 2) < TOL * Math.max(1, m.side ** 2),
          },
          note: `${FRACTION_NOTE} ${QUIRK_NOTE}`,
        };
      },
    },

    circle_test_quirk: {
      describe:
        "Show why the applet's finish test is not the theorem: starting from the optional corners A, B, C, D, place G at three near-degenerate coefficients (-0.01, 0.001 and 0.01, all close to C) and report for each whether the circle test fires, how far E is from C, whether F lies on the segment DC, and the gap between the two angles at A. The one-pixel test can fire here with no angle bisector, outside the problem's hypotheses.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const cases = [-0.01, 0.001, 0.01].map((coef) => {
          const t = C.start({
            A: s.A, B: s.B, C: s.C, D: s.D, coef,
            showNames: s.showNames, hintWanted: s.hintWanted,
          });
          const m = measures(C, t);
          return {
            coef: r6(coef),
            realizedCoef: sig(t.coef),
            G: pt(t.G), F: pt(m.g.F), E: pt(m.g.E),
            E_to_C: r6(m.g.E ? C.dist(m.g.E, t.C) : NaN),
            F_parameterFromCtoD: sig(m.fParam),
            F_inside_DC: m.insideDC,
            centreGap: sig(m.centreGap),
            finished: m.g.finished,
            bisects: m.g.bisects,
            angleGapDeg: sig(m.g.angleGap),
            firesWithoutBisector: m.g.finished && !m.g.bisects,
          };
        });
        return { cases, note: QUIRK_NOTE };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported ParaAndAngleBisector state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state, "saved state");
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
    center: pt(s.center),
    coef: sig(s.coef),
    showNames: s.showNames,
    hintWanted: s.hintWanted,
    moves: s.moves,
    explored: s.explored,
    F: optionalPt(state, "F", s.F),
    G: optionalPt(state, "G", s.G),
    reading: {
      ...reading(C, s),
      note: POSITION_NOTE,
    },
  };
}
