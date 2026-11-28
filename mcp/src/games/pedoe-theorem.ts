/*
 * run_game_logic actions and saved-position reader for Pedoe's theorem.
 *
 * The real core is pedoe-theorem/pedoe-theorem-core.js, copied into
 * src/generated/cores/ at build time. Four corner dots keep ABCD a
 * parallelogram; M slides on the bisector at A. CircleM is centred at M and
 * tangent to AB at H and AD at G, and its crossings E, F with the diagonal BD
 * also lie on a second circle, centred at O and tangent to CD at U and CB at V.
 * Every number below is measured by that core. Its `claims` routine gives the
 * independent residuals; this file only rounds what it prints.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type State = {
  Am: Pt; Bm: Pt; Cm: Pt; Dm: Pt; M: Pt; coef: number;
  names: boolean; circle: boolean; line: boolean; secondBisector: boolean;
  explored: boolean; moves: number;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; D: Pt; M: Pt; G: Pt; H: Pt;
  E: Pt | null; F: Pt | null; U: Pt | null; V: Pt | null; W: Pt | null; O: Pt | null;
  circleM: Circle; circleO: Circle | null;
  bisectorFoot: Pt; bisectorC: Pt | null;
  noDraw: boolean; edges: Pt[][];
};
type Claims = {
  good: boolean; noDraw: boolean; parallelogram: number; onM: number;
  radiusM: [number, number]; alpha: number;
  throughEF: [number, number]; tangentLines: [number, number];
  DU_DG: [number, number]; CU: number; CD_plus_DG: number;
  BH: number; tangentB: number; DG: number; tangentD: number; BV: number;
  UGV_collinear: number; EGH_collinear: number; GHV_collinear: number;
  vertexUDG: number; vertexGAH: number; vertexHBV: number;
  alphaAngle: number; supplement: number; baseAngles: number[];
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number;
  HANDLES: string[]; OPTIONS: string[]; START: Record<string, Pt>;
  sub(p: Pt, q: Pt): Pt;
  dot(p: Pt, q: Pt): number;
  sqDist(p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  start(options?: Json): State;
  vertices(s: State): { A: Pt; B: Pt; C: Pt; D: Pt };
  compute(s: State): Geometry;
  claims(s: State): Claims;
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

const core = (): Core => cores["pedoe-theorem"].PedoeTheoremCore as unknown as Core;

/* Keep full precision inside the core; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const circ = (c: Circle | null): { x: number; y: number; r: number } | null =>
  c && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.r)
    ? { x: r6(c.x), y: r6(c.y), r: r6(c.r) } : null;
const deg = (v: number): number => r6(v * 180 / Math.PI);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const INTRO_NOTE =
  "Pedoe's observation (Urquhart's theorem in another form): a circle through the two crossings E, F of the diagonal BD with the circle tangent to AB and AD at H and G also touches CD and CB. Turn on Show names and Show circle to see the points this core measures.";
const TANGENT_NOTE =
  "BD is the radical axis of the two circles, so B and D have equal tangent lengths to each circle: at D, DU = DG, and at B, BV = BH = the tangent from B to the second circle. The residuals are signed distances in board units, also printed divided by the board's scale; near zero they confirm those equalities.";
const COLLINEAR_NOTE =
  "U, G, H and V lie on one line, and the triangles UDG, GAH and HBV are isosceles with vertex angle equal to the angle A, so their six base angles are all 90° - A/2. The page adds 'GH is a continuation of EG and of HV': the core confirms GH continues HV (and UG), but E is far from that line in ordinary pictures, so EG is a typo for UG.";
const CU_NOTE =
  "The page states CU = CD + DG without a condition. That holds only when U lies beyond D on the line CD; when U falls on the segment CD the true relation is CU = CD - DG, and beyond C it is CU = DG - CD. The core measures where U falls and checks the right formula for that case.";

/** A point argument as { x, y } or [x, y]; omitted corners keep the page's opening ones. */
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

/** A real core state; the core clamps handles to the board and coef to [-2, 3]. */
function readState(C: Core, args: Json, coefFallback: number): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of corners, coef and options");
  return C.start({
    Am: pointArg(args, "Am", C.START.Am),
    Bm: pointArg(args, "Bm", C.START.Bm),
    Cm: pointArg(args, "Cm", C.START.Cm),
    Dm: pointArg(args, "Dm", C.START.Dm),
    coef: numArg(args, "coef", coefFallback),
    names: args.names === true,
    circle: args.circle === true,
    line: args.line === true,
    secondBisector: args.secondBisector === true,
  });
}

/** Where U falls on line CD, and which CU relation the core actually satisfies. */
function cuReading(C: Core, g: Geometry, c: Claims, scale: number) {
  if (!c.good || !g.U || !g.C || !g.D) return null;
  const den = C.sqDist(g.C, g.D);
  if (!den) return null;
  const t = C.dot(C.sub(g.U, g.D), C.sub(g.C, g.D)) / den;
  if (!Number.isFinite(t)) return null;
  const where = t < 0 ? "beyond D" : t <= 1 ? "between D and C" : "beyond C";
  const formula = t < 0 ? "CU = CD + DG" : t <= 1 ? "CU = CD - DG" : "CU = DG - CD";
  const expected = t < 0 ? c.CD_plus_DG
    : t <= 1 ? c.CD_plus_DG - 2 * c.DU_DG[0]
    : c.DU_DG[0] - c.CD_plus_DG;
  const residual = Math.abs(c.CU - expected);
  return {
    where,
    parameter: r6(t),
    formula,
    pageFormula: "CU = CD + DG",
    CU: r6(c.CU), CD: r6(C.dist(g.C, g.D)), DG: r6(c.DG), DU: r6(c.DU_DG[0]),
    expected: r6(expected),
    residual: sig(residual),
    scaledResidual: sig(residual / scale),
    holds: residual / scale < 1e-6,
  };
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const c = C.claims(s);
  const scale = Math.max(C.WIDTH, ...[s.Am, s.Bm, s.Cm, s.Dm].map((p) =>
    Math.max(Math.abs(p.x), Math.abs(p.y))));
  const near = (v: number | null | undefined): boolean =>
    v !== null && v !== undefined && Number.isFinite(v) && Math.abs(v) / scale < 1e-6;
  const scaled = (v: number): number | null => sig(v / scale);
  const tangentResiduals = [...c.radiusM, ...c.throughEF, ...c.tangentLines];
  const equalResiduals = [
    c.DU_DG[0] - c.DU_DG[1], c.BH - c.tangentB, c.BV - c.BH, c.DG - c.tangentD,
  ];
  const vertexResiduals = [c.vertexUDG - c.alpha, c.vertexGAH - c.alpha, c.vertexHBV - c.alpha];
  const baseResiduals = c.baseAngles.map((b) => b - (Math.PI / 2 - c.alpha / 2));
  return {
    scale: r6(scale),
    tolerance: 1e-6,
    good: c.good,
    noDraw: g.noDraw,
    result: C.result(s),
    handles: { Am: pt(s.Am), Bm: pt(s.Bm), Cm: pt(s.Cm), Dm: pt(s.Dm) },
    vertices: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
    M: pt(g.M),
    coefficient: r6(s.coef),
    feet: { G: pt(g.G), H: pt(g.H), U: pt(g.U), V: pt(g.V) },
    crossings: { E: pt(g.E), F: pt(g.F), W: pt(g.W) },
    bisectors: { atA: pt(g.bisectorFoot), atC: pt(g.bisectorC) },
    circles: { M: circ(g.circleM), C: circ(g.circleO) },
    onBisectorAtA: sig(c.onM),
    parallelogramError: sig(c.parallelogram),
    tangency: {
      circleMToAB_AD: [sig(c.radiusM[0]), sig(c.radiusM[1])],
      EAndFOnCircleC: [sig(c.throughEF[0]), sig(c.throughEF[1])],
      circleCToCD_CB: [sig(c.tangentLines[0]), sig(c.tangentLines[1])],
      scaled: tangentResiduals.map(scaled),
      holds: c.good && tangentResiduals.every(near),
    },
    tangentLengths: {
      atD: {
        DU: r6(c.DU_DG[0]), DG: r6(c.DU_DG[1]), tangentFromD: r6(c.tangentD),
      },
      atB: {
        BH: r6(c.BH), BV: r6(c.BV), tangentFromB: r6(c.tangentB),
      },
      residuals: {
        DU_minus_DG: sig(equalResiduals[0]),
        BH_minus_tangentFromB: sig(equalResiduals[1]),
        BV_minus_BH: sig(equalResiduals[2]),
        DG_minus_tangentFromD: sig(equalResiduals[3]),
      },
      holds: c.good && equalResiduals.every(near),
    },
    collinearity: {
      U_and_V_off_line_UG: [sig(c.UGV_collinear), sig(c.GHV_collinear)],
      E_off_line_GH: sig(c.EGH_collinear),
      scaledUGV: scaled(c.UGV_collinear),
      scaledGHV: scaled(c.GHV_collinear),
      UGVH: c.good && near(c.UGV_collinear) && near(c.GHV_collinear),
      pageEGClaim: c.good && near(c.EGH_collinear),
    },
    angles: {
      angleA: deg(c.alpha),
      verticesUDG_GAH_HBV: [deg(c.vertexUDG), deg(c.vertexGAH), deg(c.vertexHBV)],
      baseAngles: c.baseAngles.map(deg),
      expectedBaseAngle: deg(Math.PI / 2 - c.alpha / 2),
      isoscelesWithAngleA: c.good
        && vertexResiduals.every((v) => Number.isFinite(v) && Math.abs(v) < 1e-8)
        && baseResiduals.every((v) => Number.isFinite(v) && Math.abs(v) < 1e-8),
    },
    cu: cuReading(C, g, c, scale),
  };
}

/* The saved corners at coef 0.9: past D, so both circles really cross. */
const SAVED_ARGS = '{"Am":[93,288],"Bm":[270,288],"Cm":[360,72],"Dm":[183,72],"coef":0.9}';
const CU_ARGS = '{"Am":[93,288],"Bm":[270,288],"Cm":[360,72],"Dm":[183,72],"coef":0.9,"compareCoef":1.9}';

export function actions(): GameActions {
  return {
    construct_picture: {
      describe:
        "Rebuild Pedoe's figure from four corner dots Am, Bm, Cm, Dm ([x, y] or { x, y }, y downward, in the page's 450 x 360 board; omitted corners keep the opening ones) and a bisector parameter coef, which places M along the angle bisector at A. It reports the corners, M, the feet G and H of the perpendiculars from M to AD and AB, the crossings E and F of the circle with the diagonal BD, the second centre O with its feet U and V, both circles and whether E, F exist at all. The saved opening has coef 0.6 and no crossings; the example moves M to coef 0.9.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, 0.9);
        return { ...reading(C, s), note: INTRO_NOTE };
      },
    },

    tangent_identities: {
      describe:
        "With the same corners and coef, measure the equal tangent lengths forced by BD being the radical axis of the two circles: DU = DG at D and BV = BH = the tangent from B to the second circle. The answer gives those four lengths, their residuals, how far each circle is from its tangencies, and whether they all hold to a scaled tolerance, so the tutor can show the equality rather than quote it.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, 0.9);
        const r = reading(C, s);
        return {
          good: r.good,
          noDraw: r.noDraw,
          coefficient: r.coefficient,
          tangency: r.tangency,
          tangentLengths: r.tangentLengths,
          scale: r.scale,
          tolerance: r.tolerance,
          note: TANGENT_NOTE,
        };
      },
    },

    collinear_chain: {
      describe:
        "With the same corners and coef, measure how far U and V sit from the line through G and H, and how far E sits from it, then compare the vertex angles of triangles UDG, GAH and HBV with the angle at A and their base angles with 90 degrees minus half of A. U, G, H, V really are collinear; the page's claim that GH continues EG is not, and this action reports both residuals so the correction is visible.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, 0.9);
        const r = reading(C, s);
        return {
          good: r.good,
          noDraw: r.noDraw,
          coefficient: r.coefficient,
          collinearity: r.collinearity,
          angles: r.angles,
          scale: r.scale,
          tolerance: r.tolerance,
          note: COLLINEAR_NOTE,
        };
      },
    },

    cu_relation: {
      describe:
        "Check the page's CU = CD + DG claim at two positions of M on the same angle bisector: coef (default 0.9, where U falls beyond D) and compareCoef (default 1.9, where U falls on segment CD). For each, the core reports where U falls, CU, CD, DG, the formula that actually holds and the residual, showing that the page's equality is not universal.",
      args: CU_ARGS,
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object of corners, coef and compareCoef");
        const compareCoef = numArg(args, "compareCoef", 1.9);
        const cases = [numArg(args, "coef", 0.9), compareCoef].map((coef, i) => {
          const s = readState(C, { ...args, coef }, coef);
          const r = reading(C, s);
          return { at: i === 0 ? "coef" : "compareCoef", coefficient: r.coefficient, cu: r.cu };
        });
        return {
          cases,
          bothHold: cases.every((c) => c.cu !== null && c.cu.holds),
          note: CU_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pedoe theorem state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, 0.6);
  s.moves = Math.trunc(numArg(state, "moves", 0));
  s.explored = state.explored === true;
  return {
    stateVersion,
    // The fields the page saved; M is rebuilt from the corners and coef.
    Am: pt(s.Am), Bm: pt(s.Bm), Cm: pt(s.Cm), Dm: pt(s.Dm),
    coef: r6(s.coef), M: pt(s.M),
    names: s.names, circle: s.circle, line: s.line, secondBisector: s.secondBisector,
    moves: s.moves, explored: s.explored,
    result: C.result(s),
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the four corners, the bisector parameter coef (from which M is rebuilt), the four checkbox flags, the move count and the explored flag. "
        + `${INTRO_NOTE} ${TANGENT_NOTE} ${COLLINEAR_NOTE} ${CU_NOTE}`,
    },
  };
}
