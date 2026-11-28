/*
 * run_game_logic actions and saved-position reader for Parabola Focal.
 *
 * The real core is parabola-focal/parabola-focal-core.js, copied into
 * src/generated/cores/ at build time. It draws y = x^2/(4a) with a = 50 in a
 * 400 x 300 board: the slider puts A above x = W/2 + t, the focus is a above
 * the vertex and the directrix a below it, and T is the midpoint of the foot
 * A' on the directrix and the focus. Its `compute` reports the applet's
 * pixel-rounded picture; its `ideal` measures the exact curve. This module
 * only reports what those two functions say: AF = AA', the equal tangent
 * angles, the perpendicular bisector AT, and the signed side of the tangent.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Toggles = {
  names: boolean; focus: boolean; axes: boolean;
  directrix: boolean; tangent: boolean; statement: boolean;
};
type State = Toggles & { t: number; moves: number; explored: boolean; P: Pt };
type Compute = {
  t: number; origin: Pt; focus: Pt; P: Pt; AP: Pt; T: Pt; PT: Pt;
  slope: number; curve: Pt[]; directrixY: number; focusRadius: number;
  angleDeg: number; orientation: number; show: Toggles;
};
type Ideal = {
  A: Pt; F: Pt; AP: Pt; T: Pt; tangent: Pt;
  AF: number; AAp: number; equidistanceError: number;
  angleErrorDeg: number; bisectorErrorDeg: number;
  halfAF: number; halfAAp: number; perpendicularDot: number;
  tangentAtMidpoint: number; focusSide: number;
  side: (u: number) => number;
};
type Core = {
  WIDTH: number; HEIGHT: number; FOCAL: number; DH: number; DT: number;
  T_START: number; T_MIN: number; T_MAX: number;
  TOGGLES: string[]; SHOW: Toggles;
  start(options?: Json): State;
  compute(state: State): Compute;
  ideal(t: number): Ideal;
  angleDeg(p: Pt, q: Pt, r: Pt): number;
  clampT(t: number): number;
  dist(p: Pt, q: Pt): number;
  result(state: State): string | null;
};

const core = (): Core =>
  cores["parabola-focal"].ParabolaFocalCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number | null =>
  Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null;
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt): { x: number | null; y: number | null } => ({ x: r6(p.x), y: r6(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const FOCAL_NOTE =
  "A parabola is the set of points whose distance to the focus F equals the distance to the directrix; A' is the foot of A on that line. The core's ideal() uses the exact curve y = x^2/(4a) with a = 50, so AF = AA' to floating-point precision at every slider value. The drawn picture rounds the height to a whole pixel (the applet's integer division), so the two lengths measured on screen can differ by up to about two board units; that is a drawing artefact, not a failure of the rule.";
const ANGLE_NOTE =
  "Since AF = AA', the triangle FAA' is isosceles, and the tangent at A is the perpendicular bisector of FA'. The core measures the two angles at A between the tangent ray and AF and AA'; they agree to within a tiny floating-point error. Its compute() also reports the angle it draws between AA' and AT, where T is the midpoint of FA'. At t = 0, T coincides with A: the applet's angle routine divides by zero, and this port draws a horizontal tangent with right angles instead, so the drawn angle is reported as null there.";
const SIDE_NOTE =
  "The core's signed perpendicular distance from the tangent at slider value t to the exact curve point at horizontal offset u, divided by the length of its tangent direction, is -(u-t)^2/(4a) with a = 50; that divided-out cross product is the quantity in the page's prose. It is zero only at u = t and negative for every other u, including the focus, which is why the line touches the curve once.";
const RANGE_NOTE =
  "The slider is an integer from -250 to 260 starting at 50. A supplied t is snapped to an integer and clamped into that range; the six Show switches only control what is painted and never change a measurement.";

/** The page's core state: t, six Show switches, move count and explored flag. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object with a slider value t");
  const t = C.clampT(num(args, "t", C.T_START));
  const options: Json = { t };
  const defaults = C.SHOW as unknown as Record<string, unknown>;
  for (const name of C.TOGGLES) {
    const v = args[name];
    if (v !== undefined && v !== null && typeof v !== "boolean") {
      throw new Error(`argument "${name}" must be a boolean Show switch, got ${JSON.stringify(v)}`);
    }
    options[name] = typeof v === "boolean" ? v : defaults[name];
  }
  const s = C.start(options);
  s.moves = Math.trunc(num(args, "moves", 0));
  s.explored = args.explored === true;
  return s;
}

/** The largest residuals over every one of the core's 511 slider values. */
function wholeRange(C: Core) {
  let maxExactError = 0;
  let exactAt = C.T_MIN;
  let maxDrawnDifference = 0;
  let drawnAt = C.T_MIN;
  let maxAngleError = 0;
  let angleAt = C.T_MIN;
  for (let t = C.T_MIN; t <= C.T_MAX; t++) {
    const i = C.ideal(t);
    if (i.equidistanceError > maxExactError) {
      maxExactError = i.equidistanceError;
      exactAt = t;
    }
    if (Number.isFinite(i.angleErrorDeg) && i.angleErrorDeg > maxAngleError) {
      maxAngleError = i.angleErrorDeg;
      angleAt = t;
    }
    const g = C.compute(C.start({ t }));
    const difference = Math.abs(C.dist(g.P, g.focus) - C.dist(g.P, g.AP));
    if (difference > maxDrawnDifference) {
      maxDrawnDifference = difference;
      drawnAt = t;
    }
  }
  return {
    from: C.T_MIN,
    to: C.T_MAX,
    count: C.T_MAX - C.T_MIN + 1,
    maxExactEquidistanceError: sig(maxExactError),
    worstExactAt: exactAt,
    maxDrawnDifference: r6(maxDrawnDifference),
    worstDrawnAt: drawnAt,
    maxHalfAngleDifferenceDeg: sig(maxAngleError),
    worstAngleAt: angleAt,
  };
}

const SAVED_ARGS = '{"t":51}';

export function actions(): GameActions {
  return {
    focal_equality: {
      describe:
        "At slider value t (an integer from -250 to 260, default 50), measure the two distances that define the parabola: AF from A to the focus and AA' from A to its foot on the directrix. Reports both the exact lengths from the core's continuous curve and the pixel-rounded lengths in the drawn picture, then scans all 511 slider values for the largest errors. The exact lengths agree everywhere; the drawn ones can differ by about two units because the applet rounds the curve's height to a whole pixel.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const i = C.ideal(s.t);
        const drawnToFocus = C.dist(g.P, g.focus);
        const drawnToFoot = C.dist(g.P, g.AP);
        return {
          slider: s.t,
          drawn: {
            A: pt(g.P),
            focus: pt(g.focus),
            footOnDirectrix: pt(g.AP),
            directrixY: r6(g.directrixY),
            toFocus: r6(drawnToFocus),
            toFoot: r6(drawnToFoot),
            difference: r6(Math.abs(drawnToFocus - drawnToFoot)),
          },
          exact: {
            A: pt(i.A),
            F: pt(i.F),
            footOnDirectrix: pt(i.AP),
            AF: r6(i.AF),
            AAp: r6(i.AAp),
            equidistanceError: sig(i.equidistanceError),
          },
          wholeSliderRange: wholeRange(C),
          note: `${FOCAL_NOTE} ${RANGE_NOTE}`,
        };
      },
    },

    tangent_angles: {
      describe:
        "At slider value t, measure the two angles the tangent at A makes with AF and with AA' on the exact curve, and the angle the applet draws at A between AA' and the bisector AT. The equal-angle halves agree to floating-point precision across the slider range; at t = 0 the drawn angle is null because T falls on A and the applet's angle routine divides by zero.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const i = C.ideal(s.t);
        const tolerance = 1e-8;
        return {
          slider: s.t,
          drawn: {
            A: pt(g.P),
            midpointT: pt(g.T),
            tangentSlope: r6(g.slope),
            tangentSamplePoint: pt(g.PT),
            angleAtA_footToBisectorDeg: r6(g.angleDeg),
            orientationCode: g.orientation,
          },
          exact: {
            tangentDirection: pt(i.tangent),
            angleTangentToFocusDeg: r6(i.halfAF),
            angleTangentToFootDeg: r6(i.halfAAp),
            differenceDeg: sig(i.angleErrorDeg),
          },
          tolerance,
          halvesEqual: Number.isFinite(i.angleErrorDeg) && i.angleErrorDeg < tolerance,
          wholeSliderRange: wholeRange(C),
          note: `${ANGLE_NOTE} ${RANGE_NOTE}`,
        };
      },
    },

    perpendicular_bisector: {
      describe:
        "At slider value t, check that T is the midpoint of F and A' and that AT is the perpendicular bisector of FA': the core reports the dot product of the tangent direction with FA', the tangent's signed residual at the midpoint, and the two angles at T between AT and AF or AA'. All vanish or are right angles on the exact curve; at t = 0 the midpoint T coincides with A, so those angles are null and only the dot product and residual remain meaningful.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const i = C.ideal(s.t);
        const atFocus = C.angleDeg(i.T, i.A, i.F);
        const atFoot = C.angleDeg(i.T, i.A, i.AP);
        return {
          slider: s.t,
          midpointFromDrawnPicture: pt(g.T),
          midpointFromExactCurve: pt(i.T),
          focus: pt(i.F),
          footOnDirectrix: pt(i.AP),
          tangentDirection: pt(i.tangent),
          perpendicularDot: r6(i.perpendicularDot),
          tangentResidualAtMidpoint: sig(i.tangentAtMidpoint),
          anglesAtTDegrees: { toFocus: r6(atFocus), toFoot: r6(atFoot) },
          bisectorErrorDeg: sig(i.bisectorErrorDeg),
          rightAngles:
            Number.isFinite(atFocus) && Number.isFinite(atFoot) &&
            Math.abs(atFocus - 90) < 1e-8 && Math.abs(atFoot - 90) < 1e-8,
          degenerateAtVertex: s.t === 0,
          note: `${ANGLE_NOTE} The midpoint and perpendicular checks use exact coordinates; the drawn midpoint T comes from compute().`,
        };
      },
    },

    signed_tangent_distance: {
      describe:
        "For slider value t, measure the core's signed perpendicular distance from the tangent at A to the exact parabola at horizontal offsets u (default t-50, t and t+50; supply an array u of at most twenty numbers to choose others), and multiply by the tangent direction's length to compare with the page's cross product -(u-t)^2/(4a), a = 50. Also reports the focus's signed side. The value is zero only at u = t and negative for every other u, including the focus, which is why the line touches the curve once.",
      args: '{"t":51,"u":[0,51,100]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const i = C.ideal(s.t);
        const offsets = args.u === undefined || args.u === null
          ? [s.t - 50, s.t, s.t + 50]
          : numArray(args, "u");
        if (offsets.length === 0 || offsets.length > 20) {
          throw new Error('argument "u" must have between 1 and 20 offsets');
        }
        // The core divides the cross product by |(1, slope)| to get a true
        // perpendicular distance; the page's prose prints the cross product.
        const directionLength = Math.hypot(i.tangent.x, i.tangent.y);
        const rows = offsets.map((u) => {
          const measured = i.side(u);
          const pageQuantity = -((u - s.t) ** 2) / (4 * C.FOCAL);
          return {
            u: r6(u),
            signedDistance: sig(measured),
            pageCrossProduct: r6(pageQuantity),
            matchesPageFormula: Math.abs(measured * directionLength - pageQuantity) < 1e-9,
          };
        });
        return {
          slider: s.t,
          focusSignedDistance: r6(i.focusSide),
          focusOnNegativeSide: i.focusSide < 0,
          tangentSlope: r6(i.tangent.y),
          tangentDirectionLength: r6(directionLength),
          offsets: rows,
          onlyContactAtA: offsets.every((u, k) =>
            u === s.t ? Math.abs(rows[k].signedDistance ?? 0) < 1e-8 : (rows[k].signedDistance ?? 0) < 0),
          note: `${SIDE_NOTE} ${RANGE_NOTE}`,
        };
      },
    },
  };
}

/** An optional saved point, as plain { x, y } with finite coordinates. */
function savedPoint(v: unknown): Pt | null {
  if (!isPlain(v)) return null;
  const x = Number(v.x);
  const y = Number(v.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x, y };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Parabola Focal state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("a Parabola Focal position must be an object");
  const C = core();
  const s = readState(C, state);
  const g = C.compute(s);
  const i = C.ideal(s.t);
  const saved = savedPoint(state.P);
  return {
    stateVersion,
    // The fields the page saved with Track.state.
    t: s.t,
    names: s.names,
    focus: s.focus,
    axes: s.axes,
    directrix: s.directrix,
    tangent: s.tangent,
    statement: s.statement,
    moves: s.moves,
    explored: s.explored,
    savedP: saved ? pt(saved) : null,
    // The core's reading of the same slider value.
    reading: {
      sliderRange: { min: C.T_MIN, max: C.T_MAX, start: C.T_START },
      pointOnCurve: pt(g.P),
      savedPointOffset: saved ? { x: r6(saved.x - g.P.x), y: r6(saved.y - g.P.y) } : null,
      focus: pt(g.focus),
      footOnDirectrix: pt(g.AP),
      midpointT: pt(g.T),
      tangentSamplePoint: pt(g.PT),
      directrixY: r6(g.directrixY),
      tangentSlope: r6(g.slope),
      drawnAngleAtA_footToBisectorDeg: r6(g.angleDeg),
      exact: {
        AF: r6(i.AF),
        AAp: r6(i.AAp),
        equidistanceError: sig(i.equidistanceError),
        angleTangentToFocusDeg: r6(i.halfAF),
        angleTangentToFootDeg: r6(i.halfAAp),
        angleErrorDeg: sig(i.angleErrorDeg),
        bisectorErrorDeg: sig(i.bisectorErrorDeg),
        perpendicularDot: r6(i.perpendicularDot),
        tangentResidualAtMidpoint: sig(i.tangentAtMidpoint),
        focusSignedDistance: r6(i.focusSide),
      },
      focusOnNegativeSide: i.focusSide < 0,
      result: C.result(s),
      note:
        "Track.state saves the slider value, the six Show switches, the move count, the explored flag and the drawn point P. The core rebuilds the picture from the slider value alone (the switches only decide what is painted) and measures the ideal curve at that value, so the saved P can be compared with the core's own pixel-rounded point. "
        + `${FOCAL_NOTE} ${ANGLE_NOTE} ${SIDE_NOTE}`,
    },
  };
}
