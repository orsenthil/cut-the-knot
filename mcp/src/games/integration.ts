/*
 * run_game_logic actions and saved-position reader for Riemann Sums.
 *
 * Everything is computed with the game's real core
 * (integration/integration-core.js, copied into src/generated/cores/ at build
 * time as cores["integration"]). The curve is the natural cubic spline through
 * the control points: its second derivatives solve a tridiagonal system and are
 * zero at both ends, so on each interval the spline is a cubic whose exact
 * integral is available in closed form. The six rectangle rules - left, right,
 * random, midpoint, lower, upper - pick a height on each of n equal
 * subintervals of [-5, 5], and their Riemann sum approximates the exact
 * integral; lower and upper take the smaller/larger of the two end values, so
 * they are not true bounds. x runs from -5 to 5, y upward, heights within ±30.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import type { GameActions, Json } from "./_shared.js";

interface Pt { x: number; y: number; }
type Method = "left" | "right" | "random" | "midpoint" | "lower" | "upper";
interface Rect { x0: number; x1: number; y: number; }

interface IntegrationState {
  points: Pt[];
  method: Method;
  intervals: number;
  showIntegral: boolean;
  seed: number;
}

interface IntegrationCoreType {
  XMIN: number; XMAX: number; YLIMIT: number; KNOTS: number;
  MIN_INTERVALS: number; MAX_INTERVALS: number; DEFAULT_INTERVALS: number;
  MAX_POINTS: number; METHODS: Method[];
  start(): IntegrationState;
  setMethod(state: IntegrationState, method: Method): IntegrationState | null;
  setIntervals(state: IntegrationState, n: number): IntegrationState | null;
  setShowIntegral(state: IntegrationState, on: boolean): IntegrationState;
  reroll(state: IntegrationState): IntegrationState;
  movePoint(state: IntegrationState, i: number, y: number): IntegrationState | null;
  insertPoint(state: IntegrationState, x: number, y: number): IntegrationState | null;
  secondDerivatives(points: Pt[]): number[];
  valueAt(points: Pt[], M: number[], x: number): number;
  cumulativeAtKnots(points: Pt[], M: number[]): number[];
  integralTo(points: Pt[], M: number[], cum: number[], x: number): number;
  intervalIndex(points: Pt[], x: number): number;
  rectangles(state: IntegrationState): Rect[];
  riemannSum(rects: Rect[]): number;
  runningSum(rects: Rect[], x0?: number): Pt[];
  integralCurve(state: IntegrationState, steps?: number): Pt[];
  totalIntegral(state: IntegrationState): number;
  curve(state: IntegrationState): (x: number) => number;
  nearestOnCurve(state: IntegrationState, x: number, y: number, reach?: number): Pt | null;
  clampY(y: number): number;
  makeRandom(seed: number): () => number;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): IntegrationCoreType => {
  const entry = (cores as unknown as Record<string, { IntegrationCore: IntegrationCoreType } | undefined>)["integration"];
  if (!entry?.IntegrationCore) {
    throw new Error(
      'the generated cores have no "integration" entry yet: add ' +
      '"integration/integration-core.js": ["IntegrationCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.IntegrationCore;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const roundPt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The core's MIN_GAP is private; the page keeps control points at least this far apart in x. */
const MIN_GAP = 0.1;
const MAX_SEED = 4294967295;

function intArg(args: Json, key: string, fallback: number, lo: number, hi: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`argument "${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
  }
  return v;
}

function methodArg(C: IntegrationCoreType, v: unknown, fallback: Method): Method {
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "string" || !C.METHODS.includes(v as Method)) {
    throw new Error(`argument "method" must be one of ${C.METHODS.join(", ")}, got ${JSON.stringify(v)}`);
  }
  return v as Method;
}

/** Control points from arguments: [x, y] pairs or { "x": x, "y": y } objects, sorted and inside the plot. */
function readPoints(C: IntegrationCoreType, v: unknown, what: string): Pt[] {
  if (!Array.isArray(v)) {
    throw new Error(`${what} must be an array of [x, y] pairs or { "x": x, "y": y } objects`);
  }
  if (v.length < 2 || v.length > C.MAX_POINTS) {
    throw new Error(`${what} must hold 2 to ${C.MAX_POINTS} control points, got ${v.length}`);
  }
  const out: Pt[] = [];
  (v as unknown[]).forEach((raw, i) => {
    let x: unknown, y: unknown;
    if (Array.isArray(raw)) {
      if (raw.length !== 2) throw new Error(`${what}[${i}] must be a pair [x, y], got ${JSON.stringify(raw)}`);
      [x, y] = raw as unknown[];
    } else if (isPlain(raw)) {
      x = raw.x;
      y = raw.y;
    } else {
      throw new Error(`${what}[${i}] must be a pair [x, y] or an object with x and y, got ${JSON.stringify(raw)}`);
    }
    if (typeof x !== "number" || !Number.isFinite(x) || x < C.XMIN || x > C.XMAX) {
      throw new Error(`${what}[${i}].x must be a number from ${C.XMIN} to ${C.XMAX}, got ${JSON.stringify(x)}`);
    }
    if (typeof y !== "number" || !Number.isFinite(y) || Math.abs(y) > C.YLIMIT) {
      throw new Error(`${what}[${i}].y must be a number from -${C.YLIMIT} to ${C.YLIMIT}, got ${JSON.stringify(y)}`);
    }
    if (i > 0 && x - out[i - 1].x < MIN_GAP - 1e-9) {
      throw new Error(`${what}[${i}].x must be at least ${MIN_GAP} to the right of the one before, got ${JSON.stringify(x)}`);
    }
    out.push({ x, y });
  });
  return out;
}

/** The state the arguments describe: the given points (or the page's start), intervals and random seed. */
function stateFrom(C: IntegrationCoreType, args: Json): IntegrationState {
  const base = C.start();
  return {
    points: args.points === undefined || args.points === null ? base.points : readPoints(C, args.points, '"points"'),
    method: "left",
    intervals: intArg(args, "intervals", C.DEFAULT_INTERVALS, C.MIN_INTERVALS, C.MAX_INTERVALS),
    showIntegral: false,
    seed: intArg(args, "seed", 1, 0, MAX_SEED),
  };
}

const SUM_NOTE =
  "Each sum is the signed area of the n rectangles of width 10/n, and difference is sum - exact. " +
  "lower and upper use only the two end values of each subinterval, so they are not guaranteed bounds. " +
  "random samples a seeded point in each subinterval, so the same seed reproduces the same sum.";

export function actions(): GameActions {
  return {
    riemann_sums: {
      describe:
        "At `intervals` equal subintervals of [-5, 5], evaluate all six Riemann sums (left, right, random, midpoint, lower, upper) of the natural cubic spline through `points`, beside the exact integral. Returns each method's sum and its difference from the exact value, and names the closest method.",
      args: '{ "points": [[-5, 2], [0, 8], [5, 2]], "intervals": 20 }',
      run: (args) => {
        const C = core();
        const state = stateFrom(C, args);
        const exact = C.totalIntegral(state);
        const sums = C.METHODS.map((method) => {
          const sum = C.riemannSum(C.rectangles({ ...state, method }));
          return { method, sum: r6(sum), difference: r6(sum - exact) };
        });
        const closest = sums.reduce((a, b) => (Math.abs(b.difference) < Math.abs(a.difference) ? b : a));
        return {
          intervals: state.intervals,
          controlPoints: state.points.map(roundPt),
          exactIntegral: r6(exact),
          sums,
          closestMethod: closest.method,
          note: SUM_NOTE,
        };
      },
    },

    refine: {
      describe:
        "Double `intervals` from n to 2n for one method and compare each sum's error against the exact integral. Midpoint's error should about quarter (O(h^2)); left and right should about halve (O(h)).",
      args: '{ "method": "midpoint", "intervals": 10 }',
      run: (args) => {
        const C = core();
        const state = stateFrom(C, args);
        const method = methodArg(C, args.method, "midpoint");
        const n = state.intervals;
        const exact = C.totalIntegral(state);
        const sumAt = (k: number): number => C.riemannSum(C.rectangles({ ...state, method, intervals: k }));
        const errorAt = Math.abs(sumAt(n) - exact);
        const errorAtDouble = Math.abs(sumAt(2 * n > C.MAX_INTERVALS ? C.MAX_INTERVALS : 2 * n) - exact);
        return {
          method,
          intervals: n,
          doubledIntervals: 2 * n > C.MAX_INTERVALS ? C.MAX_INTERVALS : 2 * n,
          exactIntegral: r6(exact),
          errorAtIntervals: r6(errorAt),
          errorAtDoubleIntervals: r6(errorAtDouble),
          ratio: errorAtDouble > 0 ? r6(errorAt / errorAtDouble) : null,
          note:
            "ratio is the error at n over the error at 2n: about 4 for midpoint (second-order) and about 2 for left or right " +
            "(first-order). At the top of the slider there is no 2n, so the last interval count is compared with itself.",
        };
      },
    },
  };
}

/** Rebuild the plain-data state the page saved, refusing anything the page could not have made. */
function savedState(C: IntegrationCoreType, state: Json): IntegrationState {
  const bad = (why: string): never => {
    throw new Error(`saved Riemann Sums position: ${why}`);
  };
  const raw = state.points;
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > C.MAX_POINTS) {
    bad(`"points" must be an array of 2 to ${C.MAX_POINTS} control points, got ${JSON.stringify(raw)}`);
  }
  const list = raw as unknown[];
  const points: Pt[] = [];
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (!isPlain(p)) bad(`"points"[${i}] must be an object with x and y, got ${JSON.stringify(p)}`);
    const q = p as Json;
    const x = q.x, y = q.y;
    if (typeof x !== "number" || !Number.isFinite(x) || x < C.XMIN || x > C.XMAX) {
      bad(`"points"[${i}].x must be a number from ${C.XMIN} to ${C.XMAX}, got ${JSON.stringify(x)}`);
    }
    if (typeof y !== "number" || !Number.isFinite(y) || Math.abs(y) > C.YLIMIT) {
      bad(`"points"[${i}].y must be a number from -${C.YLIMIT} to ${C.YLIMIT}, got ${JSON.stringify(y)}`);
    }
    const px = x as number, py = y as number;
    if (i > 0 && px - points[i - 1].x < MIN_GAP - 1e-9) {
      bad(`"points" must be sorted left to right at least ${MIN_GAP} apart, but ${JSON.stringify(px)} follows ${JSON.stringify(points[i - 1].x)}`);
    }
    points.push({ x: px, y: py });
  }
  const method = state.method;
  if (typeof method !== "string" || !C.METHODS.includes(method as Method)) {
    bad(`"method" must be one of ${C.METHODS.join(", ")}, got ${JSON.stringify(method)}`);
  }
  const intervals = state.intervals;
  if (typeof intervals !== "number" || !Number.isInteger(intervals) || intervals < C.MIN_INTERVALS || intervals > C.MAX_INTERVALS) {
    bad(`"intervals" must be a whole number from ${C.MIN_INTERVALS} to ${C.MAX_INTERVALS}, got ${JSON.stringify(intervals)}`);
  }
  if (typeof state.showIntegral !== "boolean") {
    bad(`"showIntegral" must be true or false, got ${JSON.stringify(state.showIntegral)}`);
  }
  const seed = state.seed;
  if (typeof seed !== "number" || !Number.isInteger(seed) || seed < 0 || seed > MAX_SEED) {
    bad(`"seed" must be a whole number from 0 to ${MAX_SEED}, got ${JSON.stringify(seed)}`);
  }
  return {
    points,
    method: method as Method,
    intervals: intervals as number,
    showIntegral: state.showIntegral as boolean,
    seed: seed as number,
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Riemann Sums state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Riemann Sums position must be an object with points, method, intervals, showIntegral and seed");
  }
  const C = core();
  const s = savedState(C, state);
  const exact = C.totalIntegral(s);
  const sum = C.riemannSum(C.rectangles(s));
  return {
    controlPoints: s.points.map(roundPt),
    pointCount: s.points.length,
    method: s.method,
    intervals: s.intervals,
    showIntegral: s.showIntegral,
    seed: s.seed,
    riemannSum: r6(sum),
    exactIntegral: r6(exact),
    difference: r6(sum - exact),
    finished: null,
    note:
      "An illustration with nothing to win or lose: the site counts it as explored from time on the page and a few interactions, " +
      "not from this position. difference is riemannSum - exactIntegral, so a positive value means the rectangles overestimate the signed area.",
  };
}
