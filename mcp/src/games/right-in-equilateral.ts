/*
 * run_game_logic actions and saved-position reader for Right Angle in an
 * Equilateral Triangle.
 *
 * The real core is right-in-equilateral/right-in-equilateral-core.js (global
 * RightInEquilateralCore), copied into src/generated/cores/ at build time.
 * ABC is equilateral, P slides on the line AB, the parallel to AC through P
 * meets the line BC at M, D is the centre of BMP and E the midpoint of CP.
 * With t = BP/BA (signed), D goes the fraction t from B to the centre O of
 * ABC, and E the same fraction from E' (midpoint of BC) to E'' (midpoint of
 * AC).
 *
 * The page asks for the angles of ADE and leaves them for the reader to find,
 * so position(), place_point and check_tracks give neither those angles nor
 * the sides of ADE; measure_angles and smallest_triangle are the actions that
 * do. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  t: number; P: Pt; showNames: boolean; showHint: boolean; moves: number; explored: boolean;
};
type Drawing = {
  A: Pt; B: Pt; C: Pt; O: Pt; P: Pt; M: Pt; D: Pt; E: Pt; E1: Pt; E2: Pt;
  angles: { A: number; D: number; E: number };
};
type Core = {
  WIDTH: number; HEIGHT: number; START_T: number; T_MIN: number; T_MAX: number;
  A: Pt; B: Pt; C: Pt; O: Pt; E1: Pt; E2: Pt;
  dist(p: Pt, q: Pt): number;
  pointAt(t: number): Pt;
  parameterOf(q: Pt): number;
  place(state: State): string;
  start(options?: Json): State;
  compute(state: State): Drawing;
  result(state: State): string | null;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core =>
  (cores as unknown as Record<string, { RightInEquilateralCore: Core }>)["right-in-equilateral"]
    .RightInEquilateralCore;

const r6 = (v: number): number => {
  const n = Math.round(v * 1e6) / 1e6;
  return n === 0 ? 0 : n;
};
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const isNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** A value of t = BP/BA that the page can reach. */
function reachable(C: Core, v: unknown, name: string): number {
  if (!isNumber(v)) throw new Error(`${name} must be a finite number, got ${JSON.stringify(v)}`);
  if (v < C.T_MIN - 1e-9 || v > C.T_MAX + 1e-9) {
    throw new Error(`${name} must be from ${r6(C.T_MIN)} to ${r6(C.T_MAX)} (the part of line AB on the board), got ${v}`);
  }
  return Math.max(C.T_MIN, Math.min(C.T_MAX, v));
}

/** The single place asked for: "t", or a pointer "point" dropped onto AB as a drag is; else the opening one. */
function placeArg(C: Core, args: Json): number {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const hasT = args.t !== undefined && args.t !== null;
  const hasPoint = args.point !== undefined && args.point !== null;
  if (hasT && hasPoint) throw new Error('give "t" or "point", not both');
  if (hasPoint) {
    const q = args.point;
    if (!isPlain(q) || !isNumber(q.x) || !isNumber(q.y)) {
      throw new Error(`argument "point" must be { x, y } with finite numbers, got ${JSON.stringify(q)}`);
    }
    return C.parameterOf({ x: q.x, y: q.y });
  }
  return hasT ? reachable(C, args.t, 'argument "t"') : C.START_T;
}

function placesArg(C: Core, args: Json, fallback: number[]): number[] {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const v = args.places;
  if (v === undefined || v === null) return fallback;
  if (!Array.isArray(v) || v.length < 1 || v.length > 20) {
    throw new Error('argument "places" must be an array of 1 to 20 values of t');
  }
  return v.map((x, i) => reachable(C, x, `places[${i}]`));
}

/** Where P is, from the core's own stretches of the line. */
function whereText(C: Core, s: State): string {
  switch (C.place(s)) {
    case "atB": return "P is at B (or within half a percent of AB from it), where triangle BMP shrinks to a point.";
    case "atA": return "P is at A (or within half a percent of AB from it), where M reaches C.";
    case "pastB": return "P is on the line AB, outside the side, past B.";
    case "pastA": return "P is on the line AB, outside the side, past A.";
    default: return `P is on side AB, ${Math.round(s.t * 100)}% of the way from B to A.`;
  }
}

/** The construction at one place, without anything about the shape of ADE. */
function construction(C: Core, s: State) {
  const g = C.compute(s);
  return {
    t: r6(s.t), place: C.place(s), where: whereText(C, s),
    points: {
      A: pt(g.A), B: pt(g.B), C: pt(g.C), P: pt(g.P), M: pt(g.M), D: pt(g.D), E: pt(g.E),
    },
    sideOfABC: r6(C.dist(g.A, g.B)),
    sideOfBMP: r6(C.dist(g.B, g.P)),
  };
}

/** D and E measured along their two straight tracks. */
function tracks(C: Core, t: number) {
  const g = C.compute(C.start({ t }));
  const along = (from: Pt, to: Pt, p: Pt) => {
    const ux = to.x - from.x, uy = to.y - from.y;
    const len = Math.hypot(ux, uy);
    return {
      fraction: ((p.x - from.x) * ux + (p.y - from.y) * uy) / (len * len),
      off: Math.abs((p.x - from.x) * uy - (p.y - from.y) * ux) / len,
    };
  };
  const d = along(g.B, g.O, g.D);
  const e = along(g.E2, g.E1, g.E);
  const ratio = (a: number, b: number): number | null => (b > 1e-9 ? r6(a / b) : null);
  return {
    t: r6(t),
    P: pt(g.P), D: pt(g.D), E: pt(g.E),
    DFractionFromBToO: r6(d.fraction), EFractionFromEPrimeToEDoublePrime: r6(e.fraction),
    DDistanceFromLineBO: r6(d.off), EDistanceFromMidline: r6(e.off),
    BPoverPA: ratio(C.dist(g.B, g.P), C.dist(g.P, g.A)),
    BDoverDO: ratio(C.dist(g.B, g.D), C.dist(g.D, g.O)),
    EPrimeEoverEEDoublePrime: ratio(C.dist(g.E2, g.E), C.dist(g.E, g.E1)),
  };
}

/** The angles and side ratios of ADE at one place, measured on the core's points. */
function shape(C: Core, t: number) {
  const s = C.start({ t });
  const g = C.compute(s);
  const AD = C.dist(g.A, g.D), AE = C.dist(g.A, g.E), DE = C.dist(g.D, g.E);
  return {
    t: r6(t), place: C.place(s),
    angles: { atA: r6(g.angles.A), atD: r6(g.angles.D), atE: r6(g.angles.E) },
    sides: { AD: r6(AD), AE: r6(AE), DE: r6(DE) },
    DEoverAD: r6(DE / AD), AEoverAD: r6(AE / AD),
  };
}

export function actions(): GameActions {
  return {
    place_point: {
      describe:
        "Put P somewhere on the line AB with the real core and get M, D and E, without the angles of ADE, so it is safe while the learner is still guessing. Pass t = BP/BA (0 is B, 1 is A, values outside 0..1 are past the ends, about -0.77 to 1.77) or point { x, y } on the 500 x 450 board (y down), which is dropped onto AB as a drag is. Defaults to the opening place t = 0.3.",
      args: '{"t":0.75}',
      run: (args) => {
        const C = core();
        const t = placeArg(C, args);
        return construction(C, C.start({ t }));
      },
    },

    check_tracks: {
      describe:
        "A hint short of the answer: measure at several places of P (places: 1 to 20 values of t) that D stays on the line BO through the centre of ABC, that E stays on the line joining the midpoints E' of BC and E'' of AC, and that both have gone the same fraction t of their way. A ratio is null where its denominator is zero.",
      args: '{"places":[-0.5,0,0.5,1,1.5]}',
      run: (args) => {
        const C = core();
        const rows = placesArg(C, args, [-0.5, 0, 0.3, 0.5, 1, 1.5]).map((t) => tracks(C, t));
        return {
          fixedPoints: { B: pt(C.B), O: pt(C.O), EPrime: pt(C.E2), EDoublePrime: pt(C.E1) },
          rows,
          note: "D = B + t(O - B) and E = E' + t(E'' - E'): two points moving straight and in step.",
        };
      },
    },

    measure_angles: {
      describe:
        "This gives away the answer to the page's question, so use it after the learner has guessed. Measure the angles and side ratios of triangle ADE with the real core at several places of P (places: 1 to 20 values of t = BP/BA; by default both ends of the side, places between and places past the ends).",
      args: '{"places":[0,0.5,1]}',
      run: (args) => {
        const C = core();
        const rows = placesArg(C, args, [-0.5, 0, 0.3, 0.5, 1, 1.5]).map((t) => shape(C, t));
        return {
          rows,
          note:
            "ADE keeps one shape wherever P is, past the ends of the side too. At t = 0 it is the triangle ABE' and at t = 1 it is AOE''; the two are similar, listed in matching order and turning the same way, and every other ADE is a blend of them (D and E move straight and in step), which keeps the shape.",
        };
      },
    },

    smallest_triangle: {
      describe:
        "For the page's closing tip: find where on the reachable line AB the blue triangle ADE is smallest and which way AE points there. This answers the tip, so let the learner try first.",
      args: '{}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        // ADE keeps its shape, so it is smallest when AE is: E at the foot of
        // the perpendicular from A to the line E'E''.
        const ux = C.E1.x - C.E2.x, uy = C.E1.y - C.E2.y;
        const t = ((C.A.x - C.E2.x) * ux + (C.A.y - C.E2.y) * uy) / (ux * ux + uy * uy);
        const g = C.compute(C.start({ t }));
        const here = shape(C, t);
        let sampledShortest = Infinity;
        for (let i = 0; i <= 2000; i++) {
          const q = C.compute(C.start({ t: C.T_MIN + (C.T_MAX - C.T_MIN) * i / 2000 }));
          sampledShortest = Math.min(sampledShortest, C.dist(q.A, q.E));
        }
        return {
          t: r6(t), P: pt(g.P), D: pt(g.D), E: pt(g.E),
          AE: here.sides.AE, AD: here.sides.AD, DE: here.sides.DE,
          shortestSampledAE: r6(sampledShortest),
          noSampledPlaceSmaller: sampledShortest >= C.dist(g.A, g.E) - 1e-9,
          AEPerpendicularToAB: Math.abs((g.E.x - g.A.x) * (C.A.x - C.B.x) + (g.E.y - g.A.y) * (C.A.y - C.B.y)) < 1e-6,
          note: "P is past A, outside the side. AE stands at right angles to AB there, because E runs along a line parallel to AB.",
        };
      },
    },
  };
}

/** The saved picture, checked, then rebuilt by the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Right Angle in an Equilateral Triangle state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("the saved position must be an object");
  const C = core();
  const t = reachable(C, state.t, "saved t");
  const { P, showNames, showHint, moves, explored } = state;
  const want = C.pointAt(t);
  if (!isPlain(P) || !isNumber(P.x) || !isNumber(P.y) || Math.hypot(P.x - want.x, P.y - want.y) > 1e-6) {
    throw new Error("saved P must be the point of line AB given by t");
  }
  if (typeof showNames !== "boolean" || typeof showHint !== "boolean" || typeof explored !== "boolean") {
    throw new Error("saved showNames, showHint and explored must be true or false");
  }
  if (!isNumber(moves) || !Number.isInteger(moves) || moves < 0) {
    throw new Error("saved moves must be a whole number, 0 or more");
  }
  if (explored !== moves > 0) throw new Error("saved explored does not agree with saved moves");
  const s: State = { t, P: want, showNames, showHint, moves, explored };
  return {
    ...construction(C, s),
    showNames, showHint, moves, explored,
    result: C.result(s),
    hintOnScreen: showHint
      ? "The hint is shown: the line through E' and E'' (the midpoints of BC and AC), with E on it, and matching marks on CE and EP."
      : null,
    forTheTutor:
      "The page asks what happens to the corners of triangle ADE as P slides, and this reading leaves that answer out. " +
      "Ask the learner to guess and to compare two far-apart places, for instance P at B and P at A. " +
      (showHint
        ? "With the hint on, ask what path D follows too; check_tracks measures both paths."
        : 'The "Show hint" box shows the path of E.') +
      " measure_angles gives the answer when they are ready.",
  };
}
