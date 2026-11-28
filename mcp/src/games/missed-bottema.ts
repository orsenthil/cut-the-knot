/*
 * run_game_logic actions and saved-position reader for Missed Bottema.
 *
 * On the sides BC and CA of a triangle ABC the applet erects outward
 * equilateral triangles A'BC and AB'C, and on AB a third one, ABC', facing
 * the other way. The page claims that the centre M' of ABC' satisfies
 * A'M' = B'M' and angle A'M'B' = 120 degrees. Both are true: two turns of 60
 * degrees about A and then about B carry B' to A', and their product is a
 * single turn of 120 degrees whose fixed point is M'.
 *
 * The real core is missed-bottema/missed-bottema-core.js, copied verbatim into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are the page's SVG board units, y downward. The two caveats the
 * core exposes are also read here: all three flanks must be turned in the same
 * fixed direction (so the third one faces the other way), and any side shorter
 * than the applet's 2-pixel minimum makes Compute draw nothing (NoDraw).
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { A: Pt; B: Pt; C: Pt; showNames: boolean; showHint: boolean };
type Figure = {
  A: Pt; B: Pt; C: Pt;
  Ap: Pt | null; Bp: Pt | null; Cp: Pt | null;
  M: Pt | null; Mp: Pt | null;
  noDraw: boolean;
};
type Claims = {
  equalArms: boolean; angle120: boolean; rotationProduct: boolean;
  equilateral: boolean; oppositeOrientation: boolean; centreIsCentroid: boolean;
};
type HintMark = { p: Pt; q: Pt; n: number };
type Core = {
  ANGLE: number;
  MIN_SIDE: number;
  rotate(pivot: Pt, point: Pt, angle: number, orientation: number): Pt;
  distance(p: Pt, q: Pt): number;
  nearestPoint(p: Pt, q: Pt, r: Pt): Pt;
  intersect(p: Pt, q: Pt, r: Pt, s: Pt): Pt | null;
  orientation(p: Pt, q: Pt, r: Pt): number;
  angleAt(vertex: Pt, p: Pt, q: Pt): number;
  start(o?: {
    width?: number; height?: number;
    points?: { A: Pt; B: Pt; C: Pt };
    showNames?: boolean; showHint?: boolean;
  }): State;
  withPoint(s: State, name: string, p: Pt): State;
  withOption(s: State, name: string, value: boolean): State;
  figure(s: State): Figure;
  claims(s: State): Claims;
  hint(s: State): HintMark[];
  result(s: State): null;
};

const core = (): Core => cores["missed-bottema"].MissedBottemaCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(2)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const near = (a: number, b: number, tol: number): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The triangle the live page saved in porting/live-fixtures/missed-bottema.json. */
const FIXTURE = {
  A: { x: 159, y: 187.5 },
  B: { x: 255, y: 187.5 },
  C: { x: 200, y: 75 },
};
const EXAMPLE_ARGS = JSON.stringify({ A: FIXTURE.A, B: FIXTURE.B, C: FIXTURE.C, showHint: true });

/** A point argument as [x, y] or { x, y }, with finite coordinates. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(raw[0]);
    y = Number(raw[1]);
  } else if (isPlain(raw)) {
    x = Number(raw.x);
    y = Number(raw.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function readBool(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false`);
  return v;
}

/** Resolve the three corners and the two checkboxes, then start the real core. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) {
    throw new Error("arguments must be an object with optional A, B, C, showNames and showHint");
  }
  const A = args.A === undefined || args.A === null ? { ...FIXTURE.A } : readPoint(args.A, "A");
  const B = args.B === undefined || args.B === null ? { ...FIXTURE.B } : readPoint(args.B, "B");
  const Ccorner = args.C === undefined || args.C === null ? { ...FIXTURE.C } : readPoint(args.C, "C");
  return C.start({
    points: { A, B, C: Ccorner },
    showNames: readBool(args, "showNames", false),
    showHint: readBool(args, "showHint", false),
  });
}

/** One figure() plus the page's claims, unrounded and shared by both actions. */
type Reading = ReturnType<typeof reading>;
function reading(C: Core, s: State) {
  const f = C.figure(s);
  const cl = C.claims(s);
  const marks = C.hint(s);
  const sides = [C.distance(s.B, s.C), C.distance(s.C, s.A), C.distance(s.A, s.B)];
  const arms = f.Ap && f.Bp && f.Mp
    ? [C.distance(f.Ap, f.Mp), C.distance(f.Bp, f.Mp)]
    : [NaN, NaN];
  const angle = f.Ap && f.Bp && f.Mp ? C.angleAt(f.Mp, f.Ap, f.Bp) : NaN;
  return { f, cl, marks, sides, arms, angle };
}

/** A JSON-safe, tutor-facing view of one measured configuration. */
function view(r: Reading) {
  const { f, cl, marks, sides, arms, angle } = r;
  return {
    triangle: { A: pt(f.A), B: pt(f.B), C: pt(f.C) },
    flanks: {
      AprimeBC: pt(f.Ap),
      ABprimeC: pt(f.Bp),
      ABCprime: pt(f.Cp),
    },
    centres: { M: pt(f.M), Mprime: pt(f.Mp) },
    sideLengths: { BC: round(sides[0]), CA: round(sides[1]), AB: round(sides[2]) },
    arms: {
      AprimeMprime: round(arms[0]),
      BprimeMprime: round(arms[1]),
      difference: sig(arms[0] - arms[1]),
      equal: cl.equalArms,
    },
    angleAtMprimeDegrees: round(angle),
    claims: { ...cl },
    hintMarks: marks.map((m) => ({ from: pt(m.p), to: pt(m.q), ticks: m.n })),
    noDraw: f.noDraw,
  };
}

const NO_GAME = "This is an illustration, so there is no win or loss; the tracker records exploration.";

export function actions(): GameActions {
  return {
    check_claims: {
      describe:
        "Erect the three equilateral flanks A'BC, AB'C and ABC' on a triangle A, B, C (each [x, y] or { x, y }; the live page's saved triangle is used when omitted) with the real Missed Bottema core and check the page's theorem at M', the centre of ABC': the arms A'M' and B'M' are equal and the angle A'M'B' is 120 degrees. Reports the constructed vertices, the equal-arm lengths and angle, all six core claims, the applet's hint tick marks, and whether the 2-pixel minimum side let the figure be drawn at all.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        const v = view(r);
        return {
          ...v,
          showNames: s.showNames,
          showHint: s.showHint,
          result: C.result(s),
          note: r.f.noDraw
            ? `One side is shorter than the applet's ${C.MIN_SIDE}-pixel minimum, or an altitude intersection failed, so Compute returns noDraw and none of the claims can be checked here. Move the corners farther apart and try again. ${NO_GAME}`
            : `The core builds A' = ${JSON.stringify(v.flanks.AprimeBC)}, B' = ${JSON.stringify(v.flanks.ABprimeC)} and C' = ${JSON.stringify(v.flanks.ABCprime)}, with M' at ${JSON.stringify(v.centres.Mprime)}. Both arms from M' measure ${v.arms.AprimeMprime} units (difference ${v.arms.difference}), so A'M' = B'M', and the angle A'M'B' is ${v.angleAtMprimeDegrees} degrees. The other four checks — three equilateral flanks, the third facing the other way, the two-turn product, and M' being the equilateral triangle's centre — are reported above. ${NO_GAME}`,
        };
      },
    },

    rotation_proof: {
      describe:
        "Show why the theorem holds with the real core: a 60-degree turn about A followed by a 60-degree turn about B carries B' to A', and their product is one 120-degree turn about M' that leaves M' fixed; residuals confirm each step. Also checks the fixed-turn-direction caveat (erecting the third flank with the opposite turn makes it face the same way as the others and breaks both claims) and the applet's 2-pixel NoDraw threshold. Takes the same optional A, B, C points as check_claims.",
      args: JSON.stringify({ A: FIXTURE.A, B: FIXTURE.B, C: FIXTURE.C }),
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        const { Ap, Bp, Cp, Mp } = r.f;
        if (r.f.noDraw || !Ap || !Bp || !Cp || !Mp) {
          throw new Error("the figure cannot be drawn here: give three corners with every side at least the 2-pixel minimum and a working altitude intersection");
        }
        const a = C.ANGLE;
        const base = Math.max(...r.sides, 1);
        const tol = 1e-7 * base;

        /* The proof the page gives: turn B' 60 degrees about A, then 60
         * degrees about B; the result should be A'. */
        const afterA = C.rotate(s.A, Bp, a, 1);
        const afterAB = C.rotate(s.B, afterA, a, 1);
        const twoTurnGap = C.distance(afterAB, Ap);

        /* The product of two 60-degree turns is a 120-degree turn whose
         * fixed point is M'. */
        const product = C.rotate(Mp, Bp, 2 * a, 1);
        const productGap = C.distance(product, Ap);
        const fixedGap = C.distance(C.rotate(Mp, Mp, 2 * a, 1), Mp);

        /* Caveat 1: build the third flank with the opposite turn, so ABC'
         * faces the same way as A'BC and AB'C instead of the other way. */
        const CpFlipped = C.rotate(s.B, s.A, a, -1);
        const footA = C.nearestPoint(s.A, s.B, CpFlipped);
        const footB = C.nearestPoint(s.B, CpFlipped, s.A);
        const MpFlipped = C.intersect(s.A, footA, s.B, footB);
        const flipArms = MpFlipped ? [C.distance(Ap, MpFlipped), C.distance(Bp, MpFlipped)] : [NaN, NaN];
        const flipAngle = MpFlipped ? C.angleAt(MpFlipped, Ap, Bp) : NaN;
        const correctOrientations = [
          C.orientation(s.A, Bp, s.C),
          C.orientation(Ap, s.B, s.C),
          C.orientation(s.A, s.B, Cp),
        ];

        /* Caveat 2: cross the applet's minimum-side cut-off by pulling C
         * to within one pixel of A, then nudge it just above the threshold. */
        const below = C.start({ points: { A: s.A, B: s.B, C: { x: s.A.x, y: s.A.y - 1 } } });
        const above = C.start({ points: { A: s.A, B: s.B, C: { x: s.A.x, y: s.A.y - (C.MIN_SIDE + 0.01) } } });
        const belowFigure = C.figure(below);
        const aboveFigure = C.figure(above);

        return {
          triangle: view(r).triangle,
          twoTurns: {
            turnAboutA: pt(afterA),
            thenTurnAboutB: pt(afterAB),
            targetAprime: pt(Ap),
            residual: sig(twoTurnGap),
            carriesBprimeToAprime: twoTurnGap < tol,
          },
          productTurn: {
            turnAboutMprime120Degrees: pt(product),
            targetAprime: pt(Ap),
            residual: sig(productGap),
            centreFixedResidual: sig(fixedGap),
            is120DegreeTurnAboutMprime: productGap < tol && fixedGap < tol,
          },
          directionCaveat: {
            orientationSigns: { AprimeBC: correctOrientations[0], ABprimeC: correctOrientations[1], ABCprime: correctOrientations[2] },
            thirdFacesOtherWay: correctOrientations[2] === -correctOrientations[0]
              && correctOrientations[0] === correctOrientations[1],
            flippedThirdPrime: pt(CpFlipped),
            flippedCentre: pt(MpFlipped),
            flippedArms: { AprimeMprime: round(flipArms[0]), BprimeMprime: round(flipArms[1]) },
            flippedAngleDegrees: round(flipAngle),
            armsStillEqual: near(flipArms[0], flipArms[1], tol),
            angleStill120: near(flipAngle, 120, 1e-5),
          },
          noDrawThreshold: {
            minimumSidePixels: C.MIN_SIDE,
            currentSideLengths: view(r).sideLengths,
            shorterThanMinimum: { CA: 1, noDraw: belowFigure.noDraw },
            justAboveMinimum: { CA: round(C.MIN_SIDE + 0.01), noDraw: aboveFigure.noDraw },
          },
          note:
            `Turning B' ${JSON.stringify(pt(Bp))} by 60 degrees about A and then about B lands ${sig(twoTurnGap)} units from A' ${JSON.stringify(pt(Ap))}; `
            + `the same two turns compose into a 120-degree turn about M', landing ${sig(productGap)} units from A' while M' itself moves only ${sig(fixedGap)} units. `
            + `All three flanks are built with the same +60-degree turn, which makes A'BC and AB'C face one way (sign ${correctOrientations[0]}) and ABC' the other (sign ${correctOrientations[2]}); `
            + `building ABC' with the opposite turn gives arms ${round(flipArms[0])} and ${round(flipArms[1])} and an angle of ${round(flipAngle)} degrees, so both claims fail. `
            + `Finally, a side under ${C.MIN_SIDE} pixels makes Compute return noDraw (here ${belowFigure.noDraw}), while a side of ${round(C.MIN_SIDE + 0.01)} pixels draws the figure (${aboveFigure.noDraw}). `
            + NO_GAME,
        };
      },
    },
  };
}

/** Echo the saved fields, then re-measure that picture with the real core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Missed Bottema state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Missed Bottema position must be an object");
  const C = core();
  const s: State = {
    A: readPoint(state.A, "saved A"),
    B: readPoint(state.B, "saved B"),
    C: readPoint(state.C, "saved C"),
    showNames: readBool(state, "showNames", false),
    showHint: readBool(state, "showHint", false),
  };
  const r = reading(C, s);
  const v = view(r);
  return {
    ...state,
    stateVersion,
    valid: !r.f.noDraw,
    A: v.triangle.A, B: v.triangle.B, C: v.triangle.C,
    showNames: s.showNames, showHint: s.showHint,
    reading: v,
    equalArms: r.cl.equalArms,
    angle120: r.cl.angle120,
    rotationProduct: r.cl.rotationProduct,
    noDraw: r.f.noDraw,
    note: r.f.noDraw
      ? "Track.state saved the three corners A, B, C and the names/hint checkboxes, but a side here is shorter than the applet's 2-pixel minimum (or an altitude intersection failed), so the core draws no figure and none of the claims can be checked."
      : `Track.state saved the three corners A, B, C and the names/hint checkboxes. The core rebuilds the equilateral flanks with A' at ${JSON.stringify(v.flanks.AprimeBC)}, B' at ${JSON.stringify(v.flanks.ABprimeC)} and M' at ${JSON.stringify(v.centres.Mprime)}: both arms from M' measure ${v.arms.AprimeMprime} units and the angle A'M'B' is ${v.angleAtMprimeDegrees} degrees, so the page's theorem holds at the saved position. ${NO_GAME}`,
  };
}
