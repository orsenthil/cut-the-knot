/*
 * run_game_logic actions and saved-position reader for Unexpected Median,
 * Bogomolny's applet of that name.
 *
 * The real core is unexpected-median/unexpected-median-core.js, copied into
 * src/generated/cores/ at build time; every point, length, ratio and claim
 * below is measured by it. Coordinates are board units of the page's
 * 400 x 300 SVG, with y down. The page saves only the two draggable points
 * A and P with Track.state: A is the point where the two circles touch,
 * the big circle has diameter AB, the small one (inside it, in the intended
 * picture) has diameter AE with AE : EB = 2 : 1, P lies on the small circle,
 * C is where AP meets the big circle again, and D is where BC meets OP,
 * O being the big circle's centre. The surprise is BC = CD.
 *
 * The proof the core checks: the homothety centred at A with factor 3/2
 * sends the small circle to the big one, P to C and E to B; angles ACB and
 * APE are right angles (Thales), so BC is parallel to EP; DO is a median of
 * triangle ABD and P, with OP/OD = 1/3, is its centroid, so the A-median
 * meets BD at its midpoint C. All of that needs P on B's side of A: drag P
 * to the far side and the circles are no longer internally tangent and
 * BC != CD. Degenerate positions (P = A, P on the tangent line through A,
 * P on the line AB) have no D at all. This is a demo illustration, so there
 * is no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { A: Pt; P: Pt };
type Lengths = Record<string, number | null>;
type Ratios = Record<string, number | null>;
type Compute = {
  A: Pt; P: Pt;
  Q: Pt | null; O: Pt | null; B: Pt | null; C: Pt | null; D: Pt | null; E: Pt | null;
  smallRadius: number | null; bigRadius: number | null;
  coincident: boolean; vertical: boolean; onDiameter: boolean;
  degenerate: boolean; internalTangency: boolean;
  lengths: Lengths; ratios: Ratios;
  anglesDeg: { ACB: number | null; APE: number | null };
  dx: number; dy: number;
};
type Claims = {
  internalTangency: boolean; eTrisectsAB: boolean; homothety32: boolean;
  acLength32: boolean; pTrisectsAC: boolean; angleACBRight: boolean;
  angleAPERight: boolean; bcParallelEP: boolean; doMedian: boolean;
  pCentroidABD: boolean; acMedianABD: boolean; opOdOneThird: boolean;
  opPdOneHalf: boolean; oeObOneThird: boolean; printedProportion: boolean;
  bcEqualsCd: boolean; theorem: boolean;
};
type Core = {
  start(options?: { points?: State }): State;
  withPoint(s: State, name: string, p: Pt): State;
  compute(s: State): Compute;
  claims(s: State): Claims;
  distance(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  angleAt(v: Pt, p: Pt, q: Pt): number;
  result(s: State): null;
};

const core = (): Core =>
  (cores as unknown as Record<string, { UnexpectedMedianCore: Core }>)["unexpected-median"].UnexpectedMedianCore;

const NO_GAME = "This is a demo illustration, so there is no win or loss; the tracker records exploration.";

const r6 = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toFixed(6));
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x) as number, y: r6(p.y) as number } : null;
const roundedMap = (o: Record<string, number | null>): Record<string, number | null> =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r6(v)]));
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** One coordinate: a finite number (or numeric string), never null/boolean/empty. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  if (typeof raw === "string" && raw.trim() === "") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function parsePoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label); y = coord(raw[1], label);
  } else if (isPlain(raw)) {
    x = coord(raw.x, label); y = coord(raw.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** An action argument point, falling back to the opening picture when omitted. */
function pointArg(raw: unknown, label: string, fallback: Pt): Pt {
  if (raw === undefined || raw === null) return { ...fallback };
  return parsePoint(raw, label);
}

/** A saved point: the page always saves both A and P, so absence is an error. */
function requiredPoint(raw: unknown, label: string): Pt {
  if (raw === undefined || raw === null) {
    throw new Error(`saved Unexpected Median position needs ${label} as { x, y }, got ${JSON.stringify(raw)}`);
  }
  return parsePoint(raw, label);
}

/**
 * Start at the page's opening picture and move A and/or P when given.
 * B, C, D, E, O and Q are never taken from the arguments: the core derives
 * them from A and P alone, exactly as the page does.
 */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) {
    throw new Error('arguments must be an object with optional "A" and "P" points');
  }
  let s = C.start();
  for (const name of ["A", "P"] as const) {
    const v = args[name];
    if (v !== undefined && v !== null) s = C.withPoint(s, name, pointArg(v, `argument "${name}"`, s[name]));
  }
  return s;
}

type Measured = ReturnType<typeof measure>;

/** One compute() and one claims() call, shaped for the model. */
function measure(C: Core, s: State) {
  const m = C.compute(s);
  const cl = C.claims(s);
  const bc = m.lengths.BC, cd = m.lengths.CD;
  const reading = {
    points: {
      A: pt(m.A), P: pt(m.P), Q: pt(m.Q), O: pt(m.O),
      B: pt(m.B), C: pt(m.C), D: pt(m.D), E: pt(m.E),
    },
    circles: {
      small: { centre: pt(m.Q), radius: r6(m.smallRadius) },
      big: { centre: pt(m.O), radius: r6(m.bigRadius) },
      internallyTangentAtA: cl.internalTangency,
    },
    lengths: roundedMap(m.lengths),
    ratios: roundedMap(m.ratios),
    anglesDegrees: { ACB: r6(m.anglesDeg.ACB), APE: r6(m.anglesDeg.APE) },
    flags: {
      coincident: m.coincident, vertical: m.vertical, onDiameter: m.onDiameter,
      degenerate: m.degenerate, internalTangency: m.internalTangency,
    },
    dx: r6(m.dx), dy: r6(m.dy),
    sideOfA: m.dx < 0
      ? "P is to the left of A, on B's side: the intended configuration"
      : m.dx > 0
        ? "P is to the right of A, on the far side from B: the claim does not apply here"
        : "P is on the vertical line through A: no finite small circle fits",
    equalSegments: {
      BC: r6(bc), CD: r6(cd),
      differenceBCminusCD: bc !== null && cd !== null ? sig(bc - cd) : null,
      ratioBCoverCD: r6(m.ratios.BC_CD),
    },
    bcEqualsCd: cl.bcEqualsCd,
    theorem: cl.theorem,
    claims: cl,
    result: C.result(s),
  };
  return { m, cl, reading };
}

function degenerateReason(m: Compute): string {
  if (m.coincident) return "A and P coincide, so there is no circle through them";
  if (m.vertical) return "P is straight above or below A (dx = 0), so no finite small circle through A and P fits";
  if (m.onDiameter) return "P lies on the diameter line AB (dy = 0), so C lands on B and D is not defined";
  if (!m.D) return "lines BC and OP do not meet here, so D does not exist";
  return "the picture is degenerate here";
}

/** Build a position from the arguments and refuse one with no D to measure. */
function live(C: Core, args: Json): { s: State } & Measured {
  const s = buildState(C, args);
  const meas = measure(C, s);
  if (meas.m.degenerate || !meas.m.D || !meas.m.B || !meas.m.C || !meas.m.E || !meas.m.O || !meas.m.Q) {
    throw new Error(
      `A and P must form the intended picture (P off the line AB, not on the tangent line through A, and not at A): here ${degenerateReason(meas.m)}. ` +
      "Move P to the same side of A as B and off the diameter line, as the page asks.",
    );
  }
  return { s, ...meas };
}

function mainNote({ m, cl, reading }: Measured): string {
  const { BC, CD } = reading.equalSegments;
  if (cl.theorem) {
    return (
      `The circles are internally tangent at A = (${reading.points.A!.x}, ${reading.points.A!.y}): the small centre is ` +
      `Q = (${reading.points.Q!.x}, ${reading.points.Q!.y}) with radius ${reading.circles.small.radius} and the big centre is ` +
      `O = (${reading.points.O!.x}, ${reading.points.O!.y}) with radius ${reading.circles.big.radius}, so E trisects AB ` +
      `(AE = ${reading.lengths.AE}, EB = ${reading.lengths.EB}). The core puts C at (${reading.points.C!.x}, ${reading.points.C!.y}) ` +
      `and D, where BC meets OP, at (${reading.points.D!.x}, ${reading.points.D!.y}). It measures BC = ${BC} and CD = ${CD} ` +
      `(difference ${reading.equalSegments.differenceBCminusCD}, ratio BC/CD = ${reading.equalSegments.ratioBCoverCD}): ` +
      "C is the midpoint of BD, as claimed. " + NO_GAME
    );
  }
  return (
    `Here P is on the other side of A from B (dx = ${reading.dx}), so the small circle's centre flips to the right of A ` +
    `and the circles are not internally tangent: the core measures BC = ${BC} and CD = ${CD} ` +
    `(ratio BC/CD = ${reading.equalSegments.ratioBCoverCD}, bcEqualsCd = ${cl.bcEqualsCd}), so the equal-length claim fails here. ` +
    "Drag P across to B's side of A (and off the line AB) for the intended configuration. " + NO_GAME
  );
}

function proofNote({ cl, reading }: Measured): string {
  const r = reading.ratios;
  const printed =
    `One printed proportion is wrong and the core says so: OP/OD = OE/BE = 1/2 is false here ` +
    `(printedProportion = ${cl.printedProportion}); the true values are OP/OD = ${r.OP_OD} and OE/BE = ${r.OE_BE}. `;
  if (!cl.theorem) {
    return (
      "On this side of A the ingredients break one by one: " +
      `internalTangency = ${cl.internalTangency}, homothety32 = ${cl.homothety32} (the signed factor along AP is -3/2, not +3/2), ` +
      `pTrisectsAC = ${cl.pTrisectsAC}, bcParallelEP = ${cl.bcParallelEP}, pCentroidABD = ${cl.pCentroidABD}, ` +
      `but acLength32 = ${cl.acLength32} still holds as a length alone. ` + printed +
      "Move P to B's side for the homothety, the centroid and BC = CD. " + NO_GAME
    );
  }
  return (
    "The homothety centred at A with factor 3/2 sends P to C and E to B: " +
    `AC/AP = ${r.AC_AP}, P trisects AC (AP = ${reading.lengths.AP}, PC = ${reading.lengths.PC}), and E trisects AB. ` +
    `Thales gives the right angles ACB = ${reading.anglesDegrees.ACB}° and APE = ${reading.anglesDegrees.APE}°, so BC is parallel to EP. ` +
    `DO is a median of triangle ABD and P is its centroid (OP/OD = ${r.OP_OD}, OP/PD = ${r.OP_PD}, OE/OB = ${r.OE_OB}), ` +
    "so the A-median through P meets BD at its midpoint C and BC = CD. " + printed + NO_GAME
  );
}

export function actions(): GameActions {
  return {
    bc_equals_cd: {
      describe:
        "For points A and P as [x, y] or {x, y} in the page's 400 x 300 board units (omit either for the opening picture), run the real core on the two tangent circles (big diameter AB, small diameter AE with AE:EB = 2:1), C where AP meets the big circle again and D where BC meets OP, and report BC and CD with their difference and ratio, every derived point (B, C, D, E, O, Q), both circles, all lengths, ratios and angles, and the core's claim verdicts including theorem. The equality holds only with P on B's side of A; on the far side BC and CD differ, and degenerate positions (P = A, P on the tangent or diameter line through A) are refused. This is a demo illustration with no win or loss.",
      args: '{"A":{"x":305,"y":155},"P":{"x":196,"y":121}}',
      run: (args) => {
        const C = core();
        const meas = live(C, args);
        return { ...meas.reading, note: mainNote(meas) };
      },
    },

    homothety_and_centroid: {
      describe:
        "For the same A and P (arguments as in bc_equals_cd), report the proof ingredients measured by the real core: E trisecting AB, the 3/2 homothety at A sending P to C and P trisecting AC, the right angles at C and P, BC parallel to EP, DO a median of ABD with P its centroid (OP/OD, OP/PD, OE/OB), and the printed proportion OP/OD = OE/BE = 1/2 tested and found false (OP/OD is 1/3). On the far side of A it reports which ingredients fail instead of the theorem.",
      args: '{"A":{"x":305,"y":155},"P":{"x":196,"y":121}}',
      run: (args) => {
        const C = core();
        const meas = live(C, args);
        const { m, cl, reading } = meas;
        const menelaus =
          m.O && m.C && m.D && m.B && m.P
            ? (C.distance(m.A, m.O) / C.distance(m.O, m.B)) *
              (C.distance(m.B, m.D) / C.distance(m.D, m.C)) *
              (C.distance(m.C, m.P) / C.distance(m.P, m.A))
            : null;
        return {
          points: reading.points,
          circles: reading.circles,
          premise: {
            AE: reading.lengths.AE, EB: reading.lengths.EB, AB: reading.lengths.AB,
            eTrisectsAB: cl.eTrisectsAB,
          },
          homothety: {
            homothety32: cl.homothety32, acLength32: cl.acLength32, pTrisectsAC: cl.pTrisectsAC,
            AC_AP: reading.ratios.AC_AP,
            AP: reading.lengths.AP, PC: reading.lengths.PC, AC: reading.lengths.AC,
          },
          rightAngles: {
            ACB: reading.anglesDegrees.ACB, APE: reading.anglesDegrees.APE,
            angleACBRight: cl.angleACBRight, angleAPERight: cl.angleAPERight,
          },
          parallel: { bcParallelEP: cl.bcParallelEP, EP: reading.lengths.EP, BC: reading.lengths.BC },
          centroid: {
            doMedian: cl.doMedian, pCentroidABD: cl.pCentroidABD, acMedianABD: cl.acMedianABD,
            OP_OD: reading.ratios.OP_OD, OP_PD: reading.ratios.OP_PD, OE_OB: reading.ratios.OE_OB,
            opOdOneThird: cl.opOdOneThird, opPdOneHalf: cl.opPdOneHalf, oeObOneThird: cl.oeObOneThird,
          },
          menelaus: {
            productAO_OB_times_BD_DC_times_CP_PA: sig(menelaus),
            equalsOne: menelaus !== null && Math.abs(menelaus - 1) <= 1e-7,
          },
          printedProportion: {
            holds: cl.printedProportion,
            OP_OD: reading.ratios.OP_OD, OE_BE: reading.ratios.OE_BE,
            claimedValue: 0.5,
          },
          equalSegments: reading.equalSegments,
          bcEqualsCd: cl.bcEqualsCd,
          theorem: cl.theorem,
          claims: cl,
          note: proofNote(meas),
        };
      },
    },
  };
}

/** Echo the saved A and P, then rebuild the whole picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Unexpected Median state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error(`saved Unexpected Median position must be an object { A, P }, got ${JSON.stringify(state)}`);
  }
  const A = requiredPoint(state.A, "saved A");
  const P = requiredPoint(state.P, "saved P");
  const C = core();
  const s = C.start({ points: { A, P } });
  const meas = measure(C, s);
  const { m, reading } = meas;
  const savedNote =
    "Track.state saved only the two draggable points A and P in board units; B, C, D, E, O and Q are not saved, " +
    "so the core rebuilds both circles and every derived point from A and P alone. ";
  if (m.degenerate || !m.D) {
    return {
      ...state,
      stateVersion,
      saved: { A: pt(A), P: pt(P) },
      valid: false,
      ...reading,
      note:
        savedNote +
        `Here ${degenerateReason(m)}, so there is no D and no BC = CD claim to check. ` +
        "Drag P off the line AB, off the tangent line through A and away from A itself. " + NO_GAME,
    };
  }
  return {
    ...state,
    stateVersion,
    saved: { A: pt(A), P: pt(P) },
    valid: true,
    ...reading,
    note: savedNote + mainNote(meas),
  };
}
