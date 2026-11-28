/*
 * run_game_logic actions and saved-position reader for Mixtilinear Sangaku 3.
 *
 * The real core is mixtilinear-sangaku-3/mixtilinear-sangaku-3-core.js, copied
 * into src/generated/cores/ at build time. It draws the three mixtilinear
 * circles (one in each corner of a triangle, each tangent to two sides and to
 * the circumcircle) by the applet's straightedge construction, and its compare()
 * applies the 1795 temple rule to their diameters.
 *
 * Two things matter for reading the output. First, compare() multiplies each
 * radius by UNIT = 0.2, i.e. each of its numbers is one tenth of a *diameter*,
 * so the rule is applied consistently to all four circles. Second, the page
 * prints the first denominator as (x−y)²x² while its prose and the applet both
 * use (x−y)²z²; core.compare() returns both versions (`computed` and `printed`).
 * This is the three-circle sangaku, not the one-circle Mixtilinear Sangaku,
 * where BC is a diameter (A is a right angle) and one circle has radius 2r.
 *
 * See _shared.ts for the shape of a game module. This is an illustration: the
 * drawing has no win and no loss.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["mixtilinear-sangaku-3"].MixtilinearSangaku3Core;
type Core = ReturnType<typeof core>;
type Point = { x: number; y: number };
type Geometry = NonNullable<ReturnType<Core["geometry"]>>;
type Comparison = NonNullable<ReturnType<Core["compare"]>>;

/** compare() can return null when given a null geometry; ours is always valid. */
function compareOrThrow(C: Core, g: Geometry): Comparison {
  const cmp = C.compare(g);
  if (!cmp) throw new Error("the core could not compare this drawing");
  return cmp;
}

/* The core is exact up to floating point; only what we print is rounded. */
const round = (v: number, digits = 6): number => Number(v.toFixed(digits));
const sig = (v: number): number => Number(v.toExponential(2));
const close = (a: number, b: number, tol = 1e-8): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
const pt = (p: Point | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x, 4), y: round(p.y, 4) } : null;

/** A board point, accepted as [x, y] or { x, y }, with finite coordinates. */
function readPoint(raw: unknown, label: string): Point {
  let x = NaN, y = NaN;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y] or { x, y }`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (raw !== null && typeof raw === "object") {
    const o = raw as Json;
    [x, y] = [num(o, "x"), num(o, "y")];
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`"${label}" needs finite numeric x and y`);
  return { x, y };
}

/** Three corner-circle diameters (applet units) through the core's own compare(). */
function compareFromDiameters(C: Core, x: number, y: number, z: number, measured?: number) {
  /* compare() only reads the four radii; the two passes below either use the
   * supplied measured circumdiameter or let the rule supply it, so that a
   * triple taken from a real triangle is reported with zero difference. */
  const probe = {
    circleA: { x: 0, y: 0, r: x / C.UNIT },
    circleB: { x: 0, y: 0, r: y / C.UNIT },
    circleC: { x: 0, y: 0, r: z / C.UNIT },
    circumRadius: 1,
  };
  const first = compareOrThrow(C, probe as unknown as Geometry);
  const assumed = measured === undefined;
  probe.circumRadius = (assumed ? first.computed : measured) / C.UNIT;
  const cmp = compareOrThrow(C, probe as unknown as Geometry);
  return { cmp, assumed };
}

/** The core's measurements of one valid triangle, in plain JSON. */
function reading(C: Core, g: Geometry) {
  const cmp = compareOrThrow(C, g);
  const tangency = C.tangency(g);
  const circles = { A: g.circleA, B: g.circleB, C: g.circleC };
  /* In angle A the mixtilinear radius is r / cos²(A/2); check all three. */
  const corner = (name: "A" | "B" | "C") => {
    const predicted = g.inradius / Math.cos(g.angles[name] / 2) ** 2;
    const measured = circles[name].r;
    return {
      predicted: round(predicted), measured: round(measured),
      residual: sig(measured - predicted), holds: close(measured, predicted, 1e-6),
    };
  };
  const typoMatches = close(cmp.printed, cmp.computed, 1e-10);
  return {
    triangle: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    sides: { a: round(g.sides.a), b: round(g.sides.b), c: round(g.sides.c) },
    anglesDegrees: { A: round(g.angles.A * 180 / Math.PI, 4), B: round(g.angles.B * 180 / Math.PI, 4), C: round(g.angles.C * 180 / Math.PI, 4) },
    circumcenter: pt(g.circumcenter), circumRadius: round(g.circumRadius),
    incenter: pt(g.incenter), inradius: round(g.inradius),
    circles: {
      A: { center: pt(g.circleA), radius: round(g.circleA.r) },
      B: { center: pt(g.circleB), radius: round(g.circleB.r) },
      C: { center: pt(g.circleC), radius: round(g.circleC.r) },
    },
    diametersInAppletUnits: { x: round(cmp.x), y: round(cmp.y), z: round(cmp.z) },
    trueDiameters: { x: round(2 * cmp.x / C.UNIT), y: round(2 * cmp.y / C.UNIT), z: round(2 * cmp.z / C.UNIT) },
    rule: {
      expression: "xyz [ xy / (x²y² − (x−y)²z²) + 0.5 / ((x + y)z − xy) ]",
      printedFirstDenominator: "(x−y)²x² (the misprint)",
      correctFirstDenominator: "(x−y)²z²",
      denominators: { x2y2Minus: round(cmp.den1), xPlusYTimesZMinusXY: round(cmp.den2) },
      computed: round(cmp.computed), printed: round(cmp.printed),
      relativeErrorOfPrinted: round((cmp.printed - cmp.computed) / cmp.computed, 9),
      printedAgrees: typoMatches,
    },
    measuredCircumdiameterInAppletUnits: round(cmp.actual),
    differenceBetweenRuleAndDrawing: sig(cmp.difference),
    trueCircumdiameter: round(2 * cmp.actual / C.UNIT),
    worstTangencyError: tangency === null ? null : sig(tangency),
    radiusOverCosSquaredHalfAngle: {
      A: corner("A"), B: corner("B"), C: corner("C"),
      allHold: ["A", "B", "C"].every((n) => corner(n as "A" | "B" | "C").holds),
    },
  };
}

/** A core state from optional triangle corners, rejecting degenerate ones. */
function stateFromArgs(C: Core, args: Json) {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object with A, B, C points and display options");
  }
  const seed = C.start({ names: args.names === true, compare: args.compare === true });
  const A = args.A === undefined || args.A === null ? seed.A : readPoint(args.A, "A");
  const B = args.B === undefined || args.B === null ? seed.B : readPoint(args.B, "B");
  const Cc = args.C === undefined || args.C === null ? seed.C : readPoint(args.C, "C");
  const state = { ...seed, A, B, C: Cc, explored: true };
  const g = C.geometry(state);
  if (!g) throw new Error('"A", "B" and "C" must be three different, non-collinear points in board units');
  return { state, g };
}

export function actions(): GameActions {
  return {
    sangaku_rule: {
      describe:
        "Given the three corner-circle diameters x, y, z in the applet's printed units (one tenth of true diameters), run the core's compare() and report the circumcircle diameter from the correct rule and from the misprint (x−y)²x² instead of (x−y)²z²; x, y, z must be positive and an optional actual may give the measured diameter in the same units. The rule is homogeneous of degree one, so the same factor scales the answer, and the two versions coincide only when x = y or x = z — try the opening triangle to see the misprint give about 27.15 where the rule gives about 26.90.",
      args: '{ "x": 19.33894080470533, "y": 15.327827823340423, "z": 17.499831285383998 }',
      run: (args) => {
        const C = core();
        const x = num(args, "x"), y = num(args, "y"), z = num(args, "z");
        if (!(x > 0 && y > 0 && z > 0)) throw new Error('"x", "y" and "z" must be positive diameters');
        let measured: number | undefined;
        if (args.actual !== undefined && args.actual !== null) {
          measured = num(args, "actual");
          if (!(measured > 0)) throw new Error('"actual" must be a positive measured circumdiameter');
        }
        const { cmp, assumed } = compareFromDiameters(C, x, y, z, measured);
        if (!Number.isFinite(cmp.computed) || cmp.computed <= 0 || !Number.isFinite(cmp.printed)) {
          throw new Error("these x, y, z make the rule's denominators vanish; they cannot be three mixtilinear circles of a real triangle");
        }
        /* The two cases where the misprint is harmless, both run through the core. */
        const sameXY = compareFromDiameters(C, x, x, z).cmp;
        const sameXZ = compareFromDiameters(C, x, y, x).cmp;
        const scale = 2 / C.UNIT; // printed number = UNIT × radius = diameter/10
        return {
          diametersInAppletUnits: { x: round(x), y: round(y), z: round(z) },
          trueDiameters: { x: round(scale * x), y: round(scale * y), z: round(scale * z) },
          rule: {
            expression: "xyz [ xy / (x²y² − (x−y)²z²) + 0.5 / ((x + y)z − xy) ]",
            correctDenominator: "(x−y)²z²",
            printedDenominator: "(x−y)²x²",
            denominators: { x2y2Minus: round(cmp.den1), xPlusYTimesZMinusXY: round(cmp.den2) },
            computed: round(cmp.computed), printed: round(cmp.printed),
            relativeErrorOfPrinted: round((cmp.printed - cmp.computed) / cmp.computed, 9),
          },
          circumdiameterInAppletUnits: {
            fromCorrectRule: round(cmp.computed),
            fromPrintedFormula: round(cmp.printed),
            measured: assumed ? null : round(cmp.actual),
            measuredWasSuppliedByCaller: !assumed,
          },
          trueCircumdiameter: round(scale * cmp.computed),
          whereTheMisprintAgrees: {
            whenXEqualsY: { printed: round(sameXY.printed), computed: round(sameXY.computed), agrees: close(sameXY.printed, sameXY.computed, 1e-10) },
            whenXEqualsZ: { printed: round(sameXZ.printed), computed: round(sameXZ.computed), agrees: close(sameXZ.printed, sameXZ.computed, 1e-10) },
          },
          note: `The 1795 rule returns ${round(cmp.computed)} for the circumcircle in the applet's units; the printed formula, whose first denominator ends in (x−y)²x² instead of (x−y)²z², returns ${round(cmp.printed)}. Each applet number is one tenth of a true diameter (compare() prints ${C.UNIT}× a radius), so the true circumcircle diameter is ${round(scale * cmp.computed)}. ${assumed ? "No measured diameter was supplied, so the drawing's number is taken to equal the rule's; use triangle_check to measure it independently." : `The supplied measured diameter differs from the rule by ${sig(cmp.difference)}.`} The misprint happens to agree when x = y or x = z; this is the three-circle sangaku, not the one-circle problem where BC is a diameter and the single circle has radius 2r.`,
        };
      },
    },

    triangle_check: {
      describe:
        "Place the triangle's corners A, B, C (each [x, y] or { x, y } in board units; omit any to keep the core's opening picture) and let the real core construct the three mixtilinear circles, then report their diameters x, y, z in the applet's units of one tenth of a true diameter, the rule's answer against the measured one, and the largest tangency error. It also checks r/cos²(A/2) at each corner and shows this is the three-circle 1795 sangaku, not the one-circle problem where BC is a diameter (A right) and one circle has radius 2r.",
      args: '{ "A": [253, 66.66666666666667], "B": [125, 266.6666666666667], "C": [375, 222.22222222222223] }',
      run: (args) => {
        const C = core();
        const { state, g } = stateFromArgs(C, args);
        const m = reading(C, g);
        return {
          ...m,
          showNames: state.options.names,
          checkComputations: state.options.compare,
          note: `The core measures corner diameters x = ${m.diametersInAppletUnits.x}, y = ${m.diametersInAppletUnits.y}, z = ${m.diametersInAppletUnits.z} (one tenth of the true diameters), and the 1795 rule gives ${m.rule.computed} for the circumcircle against ${m.measuredCircumdiameterInAppletUnits} drawn, a difference of ${m.differenceBetweenRuleAndDrawing}; the misprint gives ${m.rule.printed}. Each corner circle has radius r/cos²(A/2), and the worst tangency error is ${m.worstTangencyError} board units. This is an illustration with no win or loss — the one-circle sangaku is a different puzzle, with BC a diameter and a single circle of radius 2r.`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved and re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Mixtilinear Sangaku 3 state version ${stateVersion}`);
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Mixtilinear Sangaku 3 position must be an object");
  }
  const saved = { ...state, stateVersion };
  const C = core();
  let g: Geometry | null = null;
  let error: string | null = null;
  try {
    const A = readPoint(state.A, "A");
    const B = readPoint(state.B, "B");
    const Cc = readPoint(state.C, "C");
    const options = (state.options && typeof state.options === "object" ? state.options : {}) as Json;
    g = C.geometry({
      ...C.start({ names: options.names === true, compare: options.compare === true }),
      A, B, C: Cc, explored: true,
    });
    if (!g) error = "saved A, B and C do not make a valid triangle";
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }
  if (!g) {
    return {
      ...saved, valid: false, error: error ?? "the core could not draw this triangle",
      isIllustration: true,
      note: "The saved fields need three finite, non-collinear points A, B, C; the core could not reconstruct the drawing from them.",
    };
  }

  const m = reading(C, g);
  const savedNumber = (value: unknown): number | null => {
    if (value === undefined || value === null) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  };
  const diameters = (state.diameters && typeof state.diameters === "object" ? state.diameters : {}) as Json;
  const fields: Array<[string, number | null, number]> = [
    ["circumRadius", savedNumber(state.circumRadius), g.circumRadius],
    ["inradius", savedNumber(state.inradius), g.inradius],
    ["circleA.r", savedNumber((state.circleA as Json | undefined)?.r), g.circleA.r],
    ["circleB.r", savedNumber((state.circleB as Json | undefined)?.r), g.circleB.r],
    ["circleC.r", savedNumber((state.circleC as Json | undefined)?.r), g.circleC.r],
    ["diameters.x", savedNumber(diameters.x), m.diametersInAppletUnits.x],
    ["diameters.y", savedNumber(diameters.y), m.diametersInAppletUnits.y],
    ["diameters.z", savedNumber(diameters.z), m.diametersInAppletUnits.z],
    ["actual", savedNumber(state.actual), m.measuredCircumdiameterInAppletUnits],
    ["computed", savedNumber(state.computed), m.rule.computed],
    ["difference", savedNumber(state.difference), Number(m.differenceBetweenRuleAndDrawing)],
  ];
  const differences = fields
    .filter(([, page]) => page !== null)
    .map(([field, page, coreValue]) => ({
      field, page, core: round(coreValue), diff: sig(Math.abs((page as number) - coreValue)),
    }));
  const savedMatchesCore = differences.every((d) => close(d.page as number, d.core, 1e-4));

  return {
    ...saved,
    valid: true,
    core: m,
    savedMatchesCore,
    differences,
    isIllustration: true,
    note: `Track.state saved the three corners, the circles they produce and the rule's numbers in the applet's units of one tenth of a true diameter. Rebuilt from A, B, C, the core measures corner diameters ${m.diametersInAppletUnits.x}, ${m.diametersInAppletUnits.y}, ${m.diametersInAppletUnits.z}, a circumcircle of ${m.measuredCircumdiameterInAppletUnits}, and the 1795 rule gives ${m.rule.computed} (the misprint would give ${m.rule.printed}). ${savedMatchesCore ? "The saved numbers agree with this construction." : "Some saved numbers differ from the core; see `differences`."} This is the three-circle sangaku and an illustration with no win or loss, not the one-circle problem where BC is a diameter and one circle has radius 2r.`,
  };
}
