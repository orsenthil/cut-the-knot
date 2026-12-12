/*
 * run_game_logic actions and saved-position reader for Graph of a Polynomial.
 *
 * Everything is computed with the game's real core
 * (polynomial-test/polynomial-test-core.js, copied into src/generated/cores/ at
 * build time as cores["polynomial-test"]). The picture is the graph of
 * P(x) = c0 + c1 x + ... + c(d-1) x^(d-1) drawn in a window minX..maxX by
 * minY..maxY: coefficients are stored low to high, the degree d is one less
 * than their number and is kept in 1..10, and the curve is sampled every 4
 * pixels by reading the pixel x as a math x, evaluating P with Horner's rule
 * and mapping the value back to a pixel y. A segment more than 30000 pixels
 * from the axis is left out, which is why a steep curve can break into pieces.
 *
 * A new coefficient is the applet's (int)(Math.random() * 11 - 5). The cast
 * truncates towards zero rather than flooring, so a negative draw is rounded
 * up: -5 is all but impossible (it needs random() exactly 0) and 0 comes up
 * twice as often as any other value. The position is plain data
 * ({ coef, minX, maxX, minY, maxY }), so it can be saved and handed to the
 * tutor as it is. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface PolyState { coef: number[]; minX: number; maxX: number; minY: number; maxY: number; }
interface Scale { a: number; b: number; }
interface Box { x: number; y: number; width: number; height: number; }
interface Term { index: number; power: number; coef: number; op: string; sup: string; }
interface ChangeTarget { kind: string; index?: number; which?: string; up?: boolean; }
interface PressResult { hit: boolean; up: boolean; state: PolyState; }
interface StartOptions {
  width?: number;
  height?: number;
  random?: () => number;
  degree?: number;
  coef?: number[];
  minX?: number;
  maxX?: number;
  minY?: number;
  maxY?: number;
}

interface PolynomialTestCoreType {
  MIN_DEGREE: number;
  MAX_DEGREE: number;
  START_DEGREE: number;
  COEF_MIN: number;
  COEF_MAX: number;
  STEP: number;
  Y_LIMIT: number;
  DEFAULT_Y: number;
  randomCoef(random: () => number): number;
  randomCoefs(n: number, random: () => number): number[];
  start(options?: StartOptions): PolyState;
  degree(state: PolyState): number;
  value(coef: number[], x: number): number;
  getScale(extentX: number, extentY: number, offset: number, length: number): Scale;
  apply(scale: Scale, v: number): number;
  reverse(scale: Scale, v: number): number;
  inverse(scale: Scale): Scale;
  pixelScales(state: PolyState, width: number, height: number): Scale[];
  valueAtPixel(state: PolyState, px: number, width: number, height: number): number;
  sample(state: PolyState, width: number, height: number, step?: number): number[][];
  isHit(box: Box, x: number, y: number): boolean;
  isUp(box: Box, x: number): boolean;
  press(state: PolyState, target: ChangeTarget, box: Box, x: number, y: number, options?: { random?: () => number }): PressResult;
  change(state: PolyState, target: ChangeTarget, options?: { random?: () => number }): PolyState;
  resetView(state: PolyState, width?: number, height?: number): PolyState;
  terms(state: PolyState): Term[];
  formula(state: PolyState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): PolynomialTestCoreType => {
  const entry = (cores as unknown as Record<string, { PolynomialTestCore: PolynomialTestCoreType } | undefined>)["polynomial-test"];
  if (!entry?.PolynomialTestCore) {
    throw new Error(
      'the generated cores have no "polynomial-test" entry yet: add ' +
      '"polynomial-test/polynomial-test-core.js": ["PolynomialTestCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.PolynomialTestCore;
};

const WIDTH = 600;
const HEIGHT = 380;

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A coefficient list from the arguments: whole numbers, low to high, degree 1 to 10. */
function coefArg(C: PolynomialTestCoreType, args: Json): number[] {
  const raw = args["coef"];
  if (!Array.isArray(raw)) {
    throw new Error(`argument "coef" must be an array of coefficients low to high (c0 first), got ${JSON.stringify(raw)}`);
  }
  if (raw.length < C.MIN_DEGREE + 1 || raw.length > C.MAX_DEGREE + 1) {
    throw new Error(
      `argument "coef" must have ${C.MIN_DEGREE + 1} to ${C.MAX_DEGREE + 1} coefficients (degree ${C.MIN_DEGREE} to ${C.MAX_DEGREE}), got ${raw.length}`,
    );
  }
  return raw.map((v, i) => {
    if (typeof v !== "number" || !Number.isInteger(v)) {
      throw new Error(`coef[${i}] must be a whole number, got ${JSON.stringify(v)}`);
    }
    return v;
  });
}

/** A whole-number argument, defaulting when it is absent (the page steps bounds by one). */
function intArg(args: Json, key: string, fallback: number): number {
  const n = num(args, key, fallback);
  if (!Number.isInteger(n)) throw new Error(`argument "${key}" must be a whole number, got ${JSON.stringify(args[key])}`);
  return n;
}

/** The state the core builds from a coefficient list and optional window bounds. */
function stateFrom(C: PolynomialTestCoreType, coef: number[], args: Json): PolyState {
  const base = C.start({ coef, degree: coef.length - 1, width: WIDTH, height: HEIGHT });
  return {
    ...base,
    minX: intArg(args, "minX", base.minX),
    maxX: intArg(args, "maxX", base.maxX),
    minY: intArg(args, "minY", base.minY),
    maxY: intArg(args, "maxY", base.maxY),
  };
}

/** The formula, the degree and P at the window's ends and at 0, from the core. */
function summary(C: PolynomialTestCoreType, s: PolyState): Json {
  const segments = C.sample(s, WIDTH, HEIGHT);
  return {
    degree: C.degree(s),
    coefficients: s.coef,
    window: { minX: s.minX, maxX: s.maxX, minY: s.minY, maxY: s.maxY },
    formula: C.formula(s),
    values: {
      atLeftEnd: { x: s.minX, value: r6(C.value(s.coef, s.minX)) },
      atZero: r6(C.value(s.coef, 0)),
      atRightEnd: { x: s.maxX, value: r6(C.value(s.coef, s.maxX)) },
    },
    curve: { width: WIDTH, height: HEIGHT, step: C.STEP, segments: segments.length, drawn: segments.length > 0 },
  };
}

const NOTE =
  "The curve is drawn on the page's 600 by 380 canvas, sampled every 4 pixels: curve.segments counts the line pieces kept " +
  "(a piece with an end more than 30000 pixels from the axis is dropped) and curve.drawn is false when nothing is left, " +
  "as when the window has no width or height. values are P at the window's left end, at 0 and at its right end, " +
  "computed by Horner's rule. The degree is the number of coefficients minus one.";

export function actions(): GameActions {
  return {
    evaluate: {
      describe:
        "Evaluate P(x) = c0 + c1 x + ... + cd x^d at one x with Horner's rule, from the coefficients low to high (c0 first), and print the formula. The list length minus one is the degree, so 2 to 11 coefficients give a degree 1 to 10 polynomial. Returns P(x), the degree and the formula.",
      args: '{ "coef": [3, -3, 3, -4], "x": 2 }',
      run: (args) => {
        const C = core();
        const coef = coefArg(C, args);
        const x = num(args, "x");
        const s = C.start({ coef, degree: coef.length - 1, width: WIDTH, height: HEIGHT });
        return {
          formula: C.formula(s),
          degree: C.degree(s),
          x,
          value: r6(C.value(s.coef, x)),
          note: "Horner's rule starts at the leading coefficient and repeats v = v*x + c, high to low: d multiplications instead of all the powers.",
        };
      },
    },

    graph: {
      describe:
        "Sample the curve of P over a window exactly as the page draws it: every 4 pixels the pixel x is read as a math x, P is evaluated by Horner and the value mapped back to a pixel y. Give the coefficients low to high and optionally the window bounds minX, maxX, minY, maxY (default -15 to 15 by -10 to 10, whole numbers). Returns the formula, P at the window ends and at 0, and how many line segments survive the 30000-pixel cut.",
      args: '{ "coef": [3, -3, 3, -4], "minX": -15, "maxX": 15, "minY": -10, "maxY": 10 }',
      run: (args) => {
        const C = core();
        const coef = coefArg(C, args);
        const s = stateFrom(C, coef, args);
        return {
          ...summary(C, s),
          note: "A lower bound larger than its upper one flips the picture, and equal bounds leave nothing to draw. " + NOTE,
        };
      },
    },

    press_coefficient: {
      describe:
        "Click one coefficient button of P: the right half of the number raises it by one and the left half lowers it, exactly the page's rule. Give the coefficients low to high, the power index (0 is the constant term) and the side, \"right\" (default) or \"left\". Returns whether the click landed, which way it went, the coefficient before and after, and the new formula.",
      args: '{ "coef": [3, -3, 3, -4], "index": 2, "side": "left" }',
      run: (args) => {
        const C = core();
        const coef = coefArg(C, args);
        const index = num(args, "index");
        if (!Number.isInteger(index) || index < 0 || index >= coef.length) {
          throw new Error(`argument "index" must be a whole power from 0 to ${coef.length - 1}, got ${JSON.stringify(args["index"])}`);
        }
        const side = args["side"] ?? "right";
        if (side !== "right" && side !== "left") {
          throw new Error(`argument "side" must be "right" or "left", got ${JSON.stringify(side)}`);
        }
        const s = stateFrom(C, coef, {});
        // The button is taken as 100 by 40: x = 25 is its left half, x = 75 its right.
        const box: Box = { x: 0, y: 0, width: 100, height: 40 };
        const r = C.press(s, { kind: "coef", index }, box, side === "right" ? 75 : 25, 20);
        return {
          hit: r.hit,
          up: r.up,
          power: index,
          before: coef[index],
          after: r.state.coef[index],
          coefficients: r.state.coef,
          formula: C.formula(r.state),
          note: "The button is 100 by 40, so x = 25 is the left half and x = 75 the right; a click outside it reports hit false and changes nothing.",
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Graph of a Polynomial state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Graph of a Polynomial position must be an object with coef, minX, maxX, minY and maxY");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Graph of a Polynomial position: ${why}`);
  };

  const raw = state.coef;
  if (!Array.isArray(raw) || raw.length < C.MIN_DEGREE + 1 || raw.length > C.MAX_DEGREE + 1) {
    bad(`"coef" must be ${C.MIN_DEGREE + 1} to ${C.MAX_DEGREE + 1} coefficients low to high (degree ${C.MIN_DEGREE} to ${C.MAX_DEGREE}), got ${JSON.stringify(raw)}`);
  }
  const coef = (raw as unknown[]).map((v, i) => {
    if (typeof v !== "number" || !Number.isInteger(v)) bad(`coef[${i}] must be a whole number, got ${JSON.stringify(v)}`);
    return v as number;
  });

  const bound = (key: string): number => {
    const v = state[key];
    if (typeof v !== "number" || !Number.isInteger(v)) bad(`"${key}" must be a whole number, got ${JSON.stringify(v)}`);
    return v as number;
  };
  const s: PolyState = { coef, minX: bound("minX"), maxX: bound("maxX"), minY: bound("minY"), maxY: bound("maxY") };

  return {
    valid: true,
    ...summary(C, s),
    result: null,
    finished: null,
    note:
      "This is an illustration with nothing to win or lose, so finished is null (the saved position does not record exploration). " +
      "The window may be flipped (a lower bound above its upper one) or empty (equal bounds). " + NOTE,
  };
}
