/*
 * run_game_logic actions and saved-position reader for Taylor Series of cos x.
 *
 * Everything is computed with the game's real core
 * (r-polynomial-test/r-polynomial-test-core.js, copied into src/generated/cores/
 * at build time as cores["r-polynomial-test"]). The picture draws the Taylor
 * partial sums T0 .. T(N-1) of cos x on top of the true cosine, in a window
 * minX..maxX by minY..maxY. Tk = 1 - x^2/2! + ... + (-1)^k x^(2k)/(2k)! has
 * degree 2k, and N is kept in 1..11, so the highest curve is T10 of degree 20.
 *
 * Why more terms help near 0 only: the error |cos x - Tk(x)| is bounded by the
 * next term |x|^(2k+2)/(2k+2)!, and the factorial grows faster than any power of
 * x, so close to 0 each new term improves the approximation. Far from 0 the
 * terms x^(2k)/(2k)! grow before they shrink, so the partial sums swing wildly
 * and a higher Tk can be worse there. The curve is sampled every 4 pixels: each
 * pixel x is read as a math x, the polynomial is evaluated by Horner's rule and
 * the value mapped back to a pixel y; a segment more than 30000 pixels from the
 * axis is left out. The position is plain data ({ n, minX, maxX, minY, maxY }),
 * so it can be saved and handed to the tutor as it is. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface TaylorState { n: number; minX: number; maxX: number; minY: number; maxY: number; }
interface Scale { a: number; b: number; }
interface Box { x: number; y: number; width: number; height: number; }
interface ChangeTarget { kind: string; which?: string; up?: boolean; }
interface PressResult { hit: boolean; up: boolean; state: TaylorState; }
interface StartOptions {
  width?: number;
  height?: number;
  n?: number;
  minX?: number;
  maxX?: number;
  minY?: number;
  maxY?: number;
}

interface RPolynomialTestCoreType {
  N_MIN: number;
  N_MAX: number;
  START_N: number;
  MAX_DEGREE: number;
  STEP: number;
  Y_LIMIT: number;
  DEFAULT_Y: number;
  javaRound(v: number): number;
  halfX(width?: number, height?: number): number;
  start(options?: StartOptions): TaylorState;
  degree(state: TaylorState): number;
  taylor(k: number): number[];
  polys(state: TaylorState): number[][];
  value(coef: number[], x: number): number;
  getScale(extentX: number, extentY: number, offset: number, length: number): Scale;
  apply(scale: Scale, v: number): number;
  reverse(scale: Scale, v: number): number;
  inverse(scale: Scale): Scale;
  scales(state: TaylorState, width: number, height: number): { x: Scale; y: Scale };
  valueAtPixel(state: TaylorState, coef: number[], px: number, width: number, height: number): number;
  cosAtPixel(state: TaylorState, px: number, width: number, height: number): number;
  samplePoly(state: TaylorState, coef: number[], width: number, height: number, step?: number): number[][];
  sample(state: TaylorState, width: number, height: number, step?: number): number[][][];
  sampleCos(state: TaylorState, width: number, height: number, step?: number): number[][];
  isHit(box: Box, x: number, y: number): boolean;
  isUp(box: Box, x: number): boolean;
  press(state: TaylorState, target: ChangeTarget, box: Box, x: number, y: number): PressResult;
  change(state: TaylorState, target: ChangeTarget): TaylorState;
  resetView(state: TaylorState, width?: number, height?: number): TaylorState;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): RPolynomialTestCoreType => {
  const entry = (cores as unknown as Record<string, { RPolynomialTestCore: RPolynomialTestCoreType } | undefined>)["r-polynomial-test"];
  if (!entry?.RPolynomialTestCore) {
    throw new Error(
      'the generated cores have no "r-polynomial-test" entry yet: add ' +
      '"r-polynomial-test/r-polynomial-test-core.js": ["RPolynomialTestCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.RPolynomialTestCore;
};

const WIDTH = 600;
const HEIGHT = 380;
const BOUNDS = ["minX", "maxX", "minY", "maxY"] as const;

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A whole-number argument, defaulting when it is absent (the page steps numbers by one). */
function intArg(args: Json, key: string, fallback: number): number {
  const n = num(args, key, fallback);
  if (!Number.isInteger(n)) throw new Error(`argument "${key}" must be a whole number, got ${JSON.stringify(args[key])}`);
  return n;
}

/** The state the core builds from optional n and window bounds, validated. */
function stateFrom(C: RPolynomialTestCoreType, args: Json): TaylorState {
  const base = C.start({ width: WIDTH, height: HEIGHT });
  const n = intArg(args, "n", base.n);
  if (n < C.N_MIN || n > C.N_MAX) throw new Error(`argument "n" must be from ${C.N_MIN} to ${C.N_MAX}, got ${n}`);
  return {
    n,
    minX: intArg(args, "minX", base.minX),
    maxX: intArg(args, "maxX", base.maxX),
    minY: intArg(args, "minY", base.minY),
    maxY: intArg(args, "maxY", base.maxY),
  };
}

/** The value of one of the page's five numbers. */
const numberAt = (s: TaylorState, which: string): number =>
  which === "n" ? s.n : s[which as (typeof BOUNDS)[number]];

/** The picture the core computes from a position, rounded for reading. */
function summary(C: RPolynomialTestCoreType, s: TaylorState): Json {
  const curves = C.polys(s);
  const top = curves[curves.length - 1];
  const drawn = C.sample(s, WIDTH, HEIGHT);
  const segmentCounts = drawn.map((segments) => segments.length);
  return {
    degree: C.degree(s),
    coefficients: top,
    window: { minX: s.minX, maxX: s.maxX, minY: s.minY, maxY: s.maxY },
    values: {
      atLeftEnd: { x: s.minX, polynomial: r6(C.value(top, s.minX)), cos: r6(Math.cos(s.minX)) },
      atZero: { polynomial: r6(C.value(top, 0)), cos: r6(Math.cos(0)) },
      atRightEnd: { x: s.maxX, polynomial: r6(C.value(top, s.maxX)), cos: r6(Math.cos(s.maxX)) },
    },
    curves: {
      count: s.n,
      drawnSegments: segmentCounts,
      totalDrawnSegments: segmentCounts.reduce((a, b) => a + b, 0),
    },
    cosine: { drawnSegments: C.sampleCos(s, WIDTH, HEIGHT).length },
  };
}

const NOTE =
  "The picture is drawn on the page's 600 by 380 canvas, sampled every 4 pixels: curves.drawnSegments counts each curve's kept line pieces, " +
  "T0 first, and a piece with an end more than 30000 pixels from the axis is dropped (at ordinary windows none are). coefficients are T(n-1)'s, " +
  "low power first, and every lower Tk is a prefix of them; values compare T(n-1) with cos x at the window's ends and at 0. " +
  "More terms help near 0 only: the error is bounded by the next term |x|^(2k+2)/(2k+2)!, which the factorial makes small close to 0, " +
  "while far from 0 the terms grow before they shrink and the partial sums swing.";

export function actions(): GameActions {
  return {
    family: {
      describe:
        "Draw the Taylor family of cos x exactly as the page does: N partial sums T0 .. T(N-1) of cos (N from 1 to 11, so the highest degree is 20) in a window minX..maxX by minY..maxY (whole numbers, default -6 to 6 by -4 to 4). Returns the degree, the coefficients of the highest curve low power first, T(n-1) and cos x at the window ends and at 0, and how many line segments each curve keeps out of the 4-pixel sampling.",
      args: '{ "n": 4, "minX": -6, "maxX": 6, "minY": -4, "maxY": 4 }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        return { ...summary(C, s), note: NOTE };
      },
    },

    press_number: {
      describe:
        "Click one of the page's numbers: \"which\" is n (how many polynomials are drawn, kept in 1..11) or a window bound minX, maxX, minY or maxY, and \"side\" is \"right\" (the default, raises it) or \"left\" (lowers it). Returns whether the click landed, which way it went, the number before and after, and the new degree and segment counts.",
      args: '{ "n": 4, "which": "n", "side": "right" }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        const which = String(args["which"] ?? "n");
        if (which !== "n" && !(BOUNDS as readonly string[]).includes(which)) {
          throw new Error(`argument "which" must be n, minX, maxX, minY or maxY, got ${JSON.stringify(args["which"])}`);
        }
        const side = args["side"] ?? "right";
        if (side !== "right" && side !== "left") {
          throw new Error(`argument "side" must be "right" or "left", got ${JSON.stringify(side)}`);
        }
        // The button is taken as 100 by 40: x = 25 is its left half, x = 75 its right.
        const box: Box = { x: 0, y: 0, width: 100, height: 40 };
        const target: ChangeTarget = which === "n" ? { kind: "n" } : { kind: "bound", which };
        const r = C.press(s, target, box, side === "right" ? 75 : 25, 20);
        const before = numberAt(s, which);
        const after = numberAt(r.state, which);
        const drawn = C.sample(r.state, WIDTH, HEIGHT);
        return {
          hit: r.hit,
          up: r.up,
          which,
          before,
          after,
          changed: after !== before,
          atTheLimit: which === "n" ? after === C.N_MIN || after === C.N_MAX : null,
          state: r.state,
          degree: C.degree(r.state),
          drawnSegments: drawn.map((segments) => segments.length),
          note:
            "The button is 100 by 40, so x = 25 is the left half and x = 75 the right; a click outside it reports hit false and changes nothing. " +
            "n is clamped to 1..11 and the bounds have no limit, exactly the page's rule.",
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Taylor Series of cos x state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Taylor Series of cos x position must be an object with n, minX, maxX, minY and maxY");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Taylor Series of cos x position: ${why}`);
  };

  const rawN = state.n;
  if (typeof rawN !== "number" || !Number.isInteger(rawN) || rawN < C.N_MIN || rawN > C.N_MAX) {
    bad(`"n" must be a whole number from ${C.N_MIN} to ${C.N_MAX}, got ${JSON.stringify(rawN)}`);
  }
  const n = rawN as number;

  const bound = (key: string): number => {
    const v = state[key];
    if (typeof v !== "number" || !Number.isInteger(v)) bad(`"${key}" must be a whole number, got ${JSON.stringify(v)}`);
    return v as number;
  };
  const s: TaylorState = { n, minX: bound("minX"), maxX: bound("maxX"), minY: bound("minY"), maxY: bound("maxY") };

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
