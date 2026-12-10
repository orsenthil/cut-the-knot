/*
 * run_game_logic actions and saved-position reader for Two To Three, Bogomolny's
 * "Segment Trisection Induced by Parallels to Medians" (applet TwoToThree).
 *
 * The real core is two-to-three/two-to-three-core.js (global TwoToThreeCore),
 * copied into src/generated/cores/ at build time; every point and length below
 * is measured by it. In triangle ABC, K is the midpoint of BC and L of AB, so
 * AK and CL are medians meeting at the centroid O. P slides on AC; the parallel
 * through P to AK meets BC at E, the parallel through P to CL meets AB at F,
 * and the claim is that the medians cut EF into three equal pieces in the order
 * F-M-N-E, wherever P is between A and C. The core's coefficient is the weight
 * on A in P = coef*A + (1-coef)*C (0.4 at the opening), so t = 1-coef is the
 * fraction of the way from A to C.
 *
 * At the ends the statement breaks: P = A makes EF the median AK itself (F = A,
 * E = K, no single M), and P = C makes it CL (E = C, F = L, no single N). A
 * flat triangle has no medians to speak of. This is an illustration, so there is
 * no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt; P: Pt; coef: number;
  showNames: boolean; showStatement: boolean; showHint: boolean;
};
type Lengths = {
  EF: number | null; FM: number | null; MN: number | null; NE: number | null;
  AO: number | null; KO: number | null; CO: number | null; LO: number | null;
  ER: number | null; CR: number | null; PR: number | null; FN: number | null;
};
type Measurements = {
  A: Pt; B: Pt; C: Pt; P: Pt; coef: number; t: number;
  L: Pt | null; K: Pt | null; E: Pt | null; F: Pt | null; O: Pt | null;
  M: Pt | null; N: Pt | null; Q: Pt | null; R: Pt | null;
  degenerate: boolean;
  lengths: Lengths;
  ratios: {
    AO_KO: number | null; CO_LO: number | null; ER_KO: number | null; CR_CO: number | null;
    PR_AO: number | null; PR_ER: number | null; FN_NE: number | null;
    FM_EF: number | null; MN_EF: number | null; NE_EF: number | null;
  };
  params: {
    R_on_CL: number | null; M_on_EF: number | null; N_on_EF: number | null;
    E_on_BC: number | null; F_on_BA: number | null; P_on_AC: number | null;
  };
  onSegments: { P: boolean; E: boolean; F: boolean; M: boolean; N: boolean };
};
type Claims = {
  mediansDefined: boolean; centroid2to1: boolean; similarRatios: boolean;
  prEr2to1: boolean; fnNe2to1: boolean; trisection: boolean;
  pointsOnSides: boolean; dividersBetween: boolean;
};
type Core = {
  DEFAULT_COEF: number;
  start(options?: { coef?: number }): State;
  withPoint(s: State, name: string, p: Pt): State;
  withCoef(s: State, coef: number): State;
  withOptions(
    s: State,
    options: { showNames?: boolean; showStatement?: boolean; showHint?: boolean },
  ): State;
  pointOnAC(A: Pt, C: Pt, coef: number): Pt;
  measurements(s: State): Measurements;
  claims(s: State): Claims;
  isDegenerate(s: State): boolean;
  result(s: State): null;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core => {
  const entry = (
    cores as unknown as Record<string, { TwoToThreeCore?: Core } | undefined>
  )["two-to-three"];
  const c = entry?.TwoToThreeCore;
  if (!c) throw new Error('the generated cores do not include "two-to-three" yet');
  return c;
};

const NO_GAME =
  "This is an illustration with nothing to win or lose (the core's result is null); " +
  "on the page, checking the thirds at an interior place is the finished outcome.";

const round = (v: number, digits = 6): number => {
  const n = Number(v.toFixed(digits));
  return n === 0 ? 0 : n;
};
const num = (v: number | null | undefined, digits = 6): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : round(v, digits);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const showPt = (p: Pt | null): string => (p ? `(${p.x}, ${p.y})` : "null");
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const given = (v: unknown): boolean => v !== undefined && v !== null;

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

/** A point argument as [x, y] or { x, y }. */
function argPoint(raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return { x: coord(raw[0], label), y: coord(raw[1], label) };
  }
  if (isPlain(raw)) return { x: coord(raw.x, label), y: coord(raw.y, label) };
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
}

/** A point exactly as the page saves it: { x, y } with finite numbers. */
function savedPoint(raw: unknown, label: string): Pt {
  if (!isPlain(raw) || typeof raw.x !== "number" || typeof raw.y !== "number" ||
      !Number.isFinite(raw.x) || !Number.isFinite(raw.y)) {
    throw new Error(`${label} must be a saved { x, y } point with finite numbers, got ${JSON.stringify(raw)}`);
  }
  return { x: raw.x, y: raw.y };
}

/** A fraction between 0 and 1, endpoints included. */
function fraction(raw: unknown, label: string, ends: string): number {
  const n = coord(raw, label);
  if (n < 0 || n > 1) {
    throw new Error(`${label} must be a number from 0 to 1 (${ends}), got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** The triangle asked for; corners not given are the page's opening ones. */
function triangleArg(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object with optional A, B, C points");
  let s = C.start({});
  for (const name of ["A", "B", "C"] as const) {
    if (given(args[name])) s = C.withPoint(s, name, argPoint(args[name], `argument "${name}"`));
  }
  if (C.isDegenerate(s)) {
    throw new Error(
      "A, B and C must form a genuine, non-collinear triangle: here the two medians coincide " +
      "and there is no centroid, no E or F, and nothing to trisect. Move a corner apart.",
    );
  }
  return s;
}

/** P where asked, by exactly one of coef, t or a dropped P point; default coef. */
function placeP(C: Core, base: State, args: Json): { s: State; placedBy: string } {
  const asked = ["coef", "t", "P"].filter((k) => given(args[k]));
  if (asked.length > 1) {
    throw new Error(`give only one of "coef", "t" and "P" to place P, got ${asked.join(", ")}`);
  }
  if (given(args.P)) {
    // A dropped P is projected onto segment AC by the core, as a drag is.
    return { s: C.withPoint(base, "P", argPoint(args.P, 'argument "P"')), placedBy: "P dropped onto AC" };
  }
  if (given(args.coef)) {
    const coef = fraction(args.coef, 'argument "coef"', "coef = 1 is P at A, coef = 0 is P at C");
    return { s: C.withCoef(base, coef), placedBy: "coef" };
  }
  if (given(args.t)) {
    const t = fraction(args.t, 'argument "t"', "t = 0 is P at A, t = 1 is P at C");
    return { s: C.withCoef(base, 1 - t), placedBy: "t" };
  }
  return { s: C.withCoef(base, C.DEFAULT_COEF), placedBy: "default coef" };
}

/** One measurements() and one claims() call on the real core, shaped for the model. */
function reading(C: Core, s: State) {
  const m = C.measurements(s);
  const cl = C.claims(s);
  const L = m.lengths;
  const third = L.EF === null ? null : L.EF / 3;
  const deviation =
    third === null || L.FM === null || L.MN === null || L.NE === null
      ? null
      : Math.max(Math.abs(L.FM - third), Math.abs(L.MN - third), Math.abs(L.NE - third));
  return {
    triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    P: pt(s.P),
    coef: round(s.coef, 9),
    t: round(m.t, 9),
    points: {
      K: pt(m.K), L: pt(m.L), O: pt(m.O),
      E: pt(m.E), F: pt(m.F), M: pt(m.M), N: pt(m.N), Q: pt(m.Q), R: pt(m.R),
    },
    lengths: {
      EF: num(L.EF), FM: num(L.FM), MN: num(L.MN), NE: num(L.NE),
      AO: num(L.AO), KO: num(L.KO), CO: num(L.CO), LO: num(L.LO),
      ER: num(L.ER), CR: num(L.CR), PR: num(L.PR), FN: num(L.FN),
    },
    thirds: {
      order: "F-M-N-E",
      EFthird: num(third),
      FM: num(L.FM), MN: num(L.MN), NE: num(L.NE),
      maxDeviationFromThird: num(deviation, 9),
      sharesOfEF: { FM: num(m.ratios.FM_EF, 9), MN: num(m.ratios.MN_EF, 9), NE: num(m.ratios.NE_EF, 9) },
      M_on_EF: num(m.params.M_on_EF, 9),
      N_on_EF: num(m.params.N_on_EF, 9),
      trisected: cl.trisection,
    },
    ratios: {
      AO_KO: num(m.ratios.AO_KO, 9), CO_LO: num(m.ratios.CO_LO, 9),
      ER_KO: num(m.ratios.ER_KO, 9), CR_CO: num(m.ratios.CR_CO, 9), PR_AO: num(m.ratios.PR_AO, 9),
      PR_ER: num(m.ratios.PR_ER, 9), FN_NE: num(m.ratios.FN_NE, 9),
    },
    params: {
      P_on_AC: num(m.params.P_on_AC, 9),
      E_on_BC: num(m.params.E_on_BC, 9),
      F_on_BA: num(m.params.F_on_BA, 9),
      M_on_EF: num(m.params.M_on_EF, 9),
      N_on_EF: num(m.params.N_on_EF, 9),
      R_on_CL: num(m.params.R_on_CL, 9),
    },
    onSegments: m.onSegments,
    claims: cl,
    degenerate: m.degenerate,
    result: C.result(s),
  };
}

type Reading = ReturnType<typeof reading>;

const endOf = (r: Reading): "A" | "C" | null =>
  r.t <= 1e-12 ? "A" : r.t >= 1 - 1e-12 ? "C" : null;

function noteFor(r: Reading): string {
  if (r.degenerate) {
    return (
      "The saved corners do not form a genuine triangle, so the medians coincide and the core " +
      "defines no centroid or trisection here (every claim is false). Move a corner off the line. " +
      NO_GAME
    );
  }
  const end = endOf(r);
  if (end === "A") {
    return (
      `P is at A (coef ${r.coef}, t ${r.t}), so F is at ${showPt(r.points.F)} = A and E is at ` +
      `${showPt(r.points.E)} = K: EF is the median AK itself, there is no single M (M is null), ` +
      `and the median from C meets EF at N = ${showPt(r.points.N)}, the centroid O. ` +
      "The trisection claim is false at the end; slide P a little way along AC. " + NO_GAME
    );
  }
  if (end === "C") {
    return (
      `P is at C (coef ${r.coef}, t ${r.t}), so E is at ${showPt(r.points.E)} = C and F is at ` +
      `${showPt(r.points.F)} = L: EF is the median CL itself, there is no single N (N is null), ` +
      `and the median from A meets EF at M = ${showPt(r.points.M)}, the centroid O. ` +
      "The trisection claim is false at the end; slide P a little way along AC. " + NO_GAME
    );
  }
  return (
    `K = ${showPt(r.points.K)} and L = ${showPt(r.points.L)} are the midpoints, the medians AK and CL ` +
    `meet at the centroid O = ${showPt(r.points.O)}, and the parallels through P = ${showPt(r.P)} meet ` +
    `BC at E = ${showPt(r.points.E)} and AB at F = ${showPt(r.points.F)}. In the order F-M-N-E the pieces are ` +
    `FM = ${r.lengths.FM}, MN = ${r.lengths.MN} and NE = ${r.lengths.NE}, each EF/3 = ${r.thirds.EFthird} ` +
    `(largest deviation ${r.thirds.maxDeviationFromThird}; M is at ${r.thirds.M_on_EF} and N at ` +
    `${r.thirds.N_on_EF} of the way from F to E). The proof ratios measured by the core are ` +
    `AO/KO = ${r.ratios.AO_KO} and CO/LO = ${r.ratios.CO_LO} (the centroid's 2:1), ` +
    `ER/KO = ${r.ratios.ER_KO} = CR/CO = ${r.ratios.CR_CO} = PR/AO = ${r.ratios.PR_AO}, ` +
    `PR/ER = ${r.ratios.PR_ER} and FN/NE = ${r.ratios.FN_NE}. ` +
    "The medians trisect EF wherever P is strictly between A and C. " + NO_GAME
  );
}

function placesArg(args: Json): number[] {
  if (!given(args.places)) return [0, 0.25, 0.5, 0.75, 1];
  const v = args.places;
  if (!Array.isArray(v) || v.length < 1 || v.length > 20) {
    throw new Error('argument "places" must be an array of 1 to 20 numbers');
  }
  return v.map((x, i) => fraction(x, `places[${i}]`, "t = 0 is P at A, t = 1 is P at C"));
}

export function actions(): GameActions {
  return {
    trisection: {
      describe:
        "For a triangle ABC (corners as [x, y] or { x, y } in the page's 400 x 300 board, y down; omitted corners use the opening A(70, 240), B(185, 55), C(335, 240)), place P on AC by exactly one of coef (the core's weight on A in P = coef*A + (1-coef)*C, from 0 to 1, default 0.4), t (the fraction of the way from A to C, from 0 to 1), or P itself as a point that the core drops onto segment AC as a drag is. It runs the real core and reports the midpoints K and L, the centroid O, E and F where the parallels through P meet BC and AB, the dividers M and N on EF, the lengths EF, FM, MN and NE against EF/3, the proof ratios (AO/KO, CO/LO, ER/KO = CR/CO = PR/AO, PR/ER, FN/NE), and every claim verdict. At t = 0 or 1 (P at an end) the reading reports the broken trisection instead of refusing it; a flat triangle is refused.",
      args: '{"A":[70,240],"B":[185,55],"C":[335,240],"coef":0.4}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        const { s, placedBy } = placeP(C, triangleArg(C, args), args);
        const r = reading(C, s);
        return { ...r, placedBy, end: endOf(r), note: noteFor(r) };
      },
    },

    slide_p: {
      describe:
        "Slide P along AC in one triangle (A, B, C as for trisection; only places, 1 to 20 values of t = the fraction from A to C, may also be given, default [0, 0.25, 0.5, 0.75, 1]) and measure EF and its pieces FM, MN, NE at each place, with M and N as shares of EF, the parameters of M and N along EF, and the trisection, points-on-sides and dividers-between claims. It shows P dropping out of the answer: EF changes length and direction while every interior place still gives equal thirds, and at the two ends (t = 0 and t = 1) one divider is missing and the trisection fails. A flat triangle is refused.",
      args: '{"A":[70,240],"B":[185,55],"C":[335,240],"places":[0,0.25,0.5,0.75,1]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        if (given(args.coef) || given(args.t) || given(args.P)) {
          throw new Error('slide_p places P by "places" alone; give "coef", "t" or "P" to trisection instead');
        }
        const C = core();
        const base = triangleArg(C, args);
        const rows = placesArg(args).map((t) => {
          const r = reading(C, C.withCoef(base, 1 - t));
          return {
            t: r.t,
            coef: r.coef,
            end: endOf(r),
            P: r.P,
            E: r.points.E, F: r.points.F, M: r.points.M, N: r.points.N,
            lengths: { EF: r.lengths.EF, FM: r.lengths.FM, MN: r.lengths.MN, NE: r.lengths.NE },
            EFthird: r.thirds.EFthird,
            maxDeviationFromThird: r.thirds.maxDeviationFromThird,
            sharesOfEF: r.thirds.sharesOfEF,
            M_on_EF: r.params.M_on_EF,
            N_on_EF: r.params.N_on_EF,
            trisection: r.claims.trisection,
            pointsOnSides: r.claims.pointsOnSides,
            dividersBetween: r.claims.dividersBetween,
          };
        });
        const interior = rows.filter((row) => row.end === null);
        const interiorAllTrisect =
          interior.length === 0
            ? null
            : interior.every((row) => row.trisection && row.pointsOnSides && row.dividersBetween);
        const deviations = interior
          .map((row) => row.maxDeviationFromThird)
          .filter((v): v is number => v !== null);
        const efLengths = rows
          .map((row) => row.lengths.EF)
          .filter((v): v is number => v !== null);
        const note =
          (interior.length === 0
            ? "No interior place was asked for, so nothing here can show the trisection. "
            : interiorAllTrisect
              ? `At every interior place asked for, FM = MN = NE = EF/3 (largest deviation ${Math.max(...deviations)}), ` +
                "even as EF itself changes length and direction: the position of P drops out. "
              : "Some interior place asked for does not trisect EF, contrary to the page's claim; the rows show where. ") +
          "At t = 0 (P at A) EF is the median AK and M is missing; at t = 1 (P at C) EF is the median CL " +
          "and N is missing, so the trisection fails at the ends. " +
          (efLengths.length ? `EF ranged from ${Math.min(...efLengths)} to ${Math.max(...efLengths)} over the places asked for. ` : "") +
          NO_GAME;
        return {
          triangle: { A: pt(base.A), B: pt(base.B), C: pt(base.C) },
          rows,
          interiorPlaces: interior.length,
          interiorAllTrisect,
          note,
        };
      },
    },
  };
}

/* ------------------------------------------------------------ the position */

/**
 * The saved picture, rebuilt with the core. Track.state saves the core state
 * itself: A, B, C, P, coef and the three show flags. Anything else, a coef
 * outside [0, 1], a non-boolean flag, or a P that does not sit where coef puts
 * it on AC is malformed and refused. A flat saved triangle is a position the
 * page can reach, so it is read and reported degenerate rather than refused.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two To Three state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error(
      "the saved Two To Three position must be an object with A, B, C, P, coef, " +
      "showNames, showStatement and showHint",
    );
  }
  const C = core();
  const A = savedPoint(state.A, "saved A");
  const B = savedPoint(state.B, "saved B");
  const Cp = savedPoint(state.C, "saved C");
  const P = savedPoint(state.P, "saved P");
  if (typeof state.coef !== "number" || !Number.isFinite(state.coef) ||
      state.coef < 0 || state.coef > 1) {
    throw new Error(
      `saved coef must be a number from 0 to 1 (1 is P at A, 0 is P at C), got ${JSON.stringify(state.coef)}`,
    );
  }
  const coef = state.coef;
  for (const key of ["showNames", "showStatement", "showHint"] as const) {
    if (typeof state[key] !== "boolean") {
      throw new Error(`saved ${key} must be true or false, got ${JSON.stringify(state[key])}`);
    }
  }
  const showNames = state.showNames as boolean;
  const showStatement = state.showStatement as boolean;
  const showHint = state.showHint as boolean;

  const wantP = C.pointOnAC(A, Cp, coef);
  if (Math.hypot(P.x - wantP.x, P.y - wantP.y) > 0.01) {
    throw new Error(
      `saved P ${showPt(pt(P))} does not sit where saved coef ${coef} puts it on AC ` +
      `(${showPt(pt(wantP))}); the saved position does not agree with itself`,
    );
  }

  let s = C.start({ coef });
  s = C.withPoint(s, "A", A);
  s = C.withPoint(s, "B", B);
  s = C.withPoint(s, "C", Cp);
  s = C.withCoef(s, coef);
  s = C.withOptions(s, { showNames, showStatement, showHint });
  const r = reading(C, s);

  return {
    A: pt(A), B: pt(B), C: pt(Cp),
    ...r,
    P: pt(P),
    coef: round(coef, 9),
    showNames, showStatement, showHint,
    end: endOf(r),
    note:
      "Track.state saved the core state (A, B, C, P, coef and the show flags, in the page's " +
      "400 x 300 board); the reader checked P against coef on AC and rebuilt the rest with the " +
      "same core. " + noteFor(r),
  };
}
