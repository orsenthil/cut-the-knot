/*
 * run_game_logic actions and saved-position reader for Cubic Spline.
 *
 * Everything is computed with the game's real core
 * (spline-test/spline-test-core.js, copied into src/generated/cores/ at build
 * time as cores["spline-test"]). The picture is a natural cubic spline through
 * draggable points: between neighbouring points the curve is a cubic, the
 * value, the slope and the curvature agree at every interior point, and the
 * curvature is zero at the two open ends. The curvature M at the interior
 * points solves the tridiagonal system
 *
 *   h[i-1] M[i-1]/6 + (h[i-1] + h[i]) M[i]/3 + h[i] M[i+1]/6
 *       = (y[i+1] - y[i])/h[i] - (y[i] - y[i-1])/h[i-1]
 *
 * (h[i] = x[i+1] - x[i], M = 0 at the two ends), and the core also gives the
 * spline's slope and its running area from the first point. Coordinates are
 * the graph's own numbers in board units: x to the right and y as a value,
 * drawn with y pointing down, so a larger y is lower on the screen. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface SplineState { points: Pt[]; }
interface Tangent { x: number; y: number; slope: number; }

/* Only the exports spline-test-core.js really returns. */
interface SplineTestCoreType {
  POINT_COUNT: number;
  X_FIRST: number;
  X_STEP: number;
  Y_VERTEX: number;
  start(): SplineState;
  firstX(pos: SplineState): number;
  lastX(pos: SplineState): number;
  findInterval(pos: SplineState, x: number): number;
  secondDerivatives(pos: SplineState): number[];
  value(pos: SplineState, x: number): number;
  derivative(pos: SplineState, x: number): number;
  secondDerivative(pos: SplineState, x: number): number;
  integralPrefix(pos: SplineState): number[];
  integral(pos: SplineState, x: number, prefix?: number[]): number;
  tangent(pos: SplineState, x: number, curve: string): Tangent;
  movePoint(pos: SplineState, index: number, y: number): SplineState;
  hitPoint(pos: SplineState, x: number, y: number, dx: number, dy: number): number;
  addPointNear(pos: SplineState, x: number, y: number, threshold: number, minGap: number): { pos: SplineState; index: number } | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): SplineTestCoreType => {
  const entry = (cores as unknown as Record<string, { SplineTestCore: SplineTestCoreType } | undefined>)["spline-test"];
  if (!entry?.SplineTestCore) {
    throw new Error(
      'the generated cores have no "spline-test" entry yet: add ' +
      '"spline-test/spline-test-core.js": ["SplineTestCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.SplineTestCore;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const EPS = 1e-9;

const NOTE =
  "Board units: x to the right, y as a value, drawn with y pointing down (a larger y is lower on the screen). " +
  "The curve is the natural cubic spline through the points: the pieces agree in value, slope and curvature at every " +
  "interior point, and the curvature is 0 at the two ends. Its second derivatives solve the tridiagonal system " +
  "h[i-1] M[i-1]/6 + (h[i-1] + h[i]) M[i]/3 + h[i] M[i+1]/6 = (y[i+1] - y[i])/h[i] - (y[i] - y[i-1])/h[i-1] with M = 0 at the ends.";

/** A point given as an [x, y] pair (action arguments) or an {x, y} object (what the page saves). */
function pairOf(v: unknown): Pt | null {
  if (Array.isArray(v) && v.length === 2 && v.every(finite)) return { x: v[0] as number, y: v[1] as number };
  if (isPlain(v) && finite(v.x) && finite(v.y)) return { x: v.x as number, y: v.y as number };
  return null;
}

/** A validated point list: at least two finite points, with x strictly increasing. */
function pointsFrom(raw: unknown, where: string): SplineState {
  if (!Array.isArray(raw)) throw new Error(`${where} must be an array of points, got ${JSON.stringify(raw)}`);
  if (raw.length < 2) throw new Error(`${where} needs at least two points, got ${raw.length}`);
  const points: Pt[] = raw.map((v, i) => {
    const p = pairOf(v);
    if (!p) throw new Error(`${where}[${i}] must be an [x, y] pair or an {x, y} point of finite numbers, got ${JSON.stringify(v)}`);
    return p;
  });
  for (let i = 1; i < points.length; i++) {
    if (!(points[i].x > points[i - 1].x)) {
      throw new Error(`${where} must be sorted by strictly increasing x, but x[${i - 1}] = ${points[i - 1].x} and x[${i}] = ${points[i].x}`);
    }
  }
  return { points };
}

/** The position from an action's optional `points` argument, or the page's opening eleven points. */
function basePosition(args: Json, C: SplineTestCoreType): SplineState {
  const raw = args["points"];
  return raw === undefined || raw === null ? C.start() : pointsFrom(raw, 'argument "points"');
}

/** Everything the core says about one spline, rounded for reading. */
function report(C: SplineTestCoreType, pos: SplineState): Json {
  const n = pos.points.length;
  const M = C.secondDerivatives(pos);
  const values = pos.points.map((p) => C.value(pos, p.x));
  const slopes = pos.points.map((p) => C.derivative(pos, p.x));
  let jump = 0;
  for (let i = 1; i < n - 1; i++) {
    const x = pos.points[i].x;
    jump = Math.max(jump, Math.abs(C.derivative(pos, x - EPS) - C.derivative(pos, x + EPS)));
  }
  const prefix = C.integralPrefix(pos);
  const x0 = C.firstX(pos);
  const x1 = C.lastX(pos);
  const end0 = C.secondDerivative(pos, x0);
  const end1 = C.secondDerivative(pos, x1);
  return {
    points: n,
    from: r6(x0),
    to: r6(x1),
    secondDerivatives: M.map(r6),
    valuesAtNodes: values.map(r6),
    slopesAtNodes: slopes.map(r6),
    maxValueError: r6(Math.max(...pos.points.map((p, i) => Math.abs(values[i] - p.y)))),
    naturalEnds: {
      curvatureAtFirst: r6(end0),
      curvatureAtLast: r6(end1),
      isNatural: Math.abs(end0) < 1e-12 && Math.abs(end1) < 1e-12,
    },
    maxSlopeJumpAcrossJoins: r6(jump),
    slopeIsContinuous: jump < 1e-6,
    integralPrefix: prefix.map(r6),
    integralFromFirstToLast: r6(C.integral(pos, x1, prefix)),
  };
}

export function actions(): GameActions {
  return {
    solve: {
      describe:
        "Fit the natural cubic spline through a list of [x, y] points and report what the core computes: the second derivatives at the interior points (the tridiagonal solve), the spline's value and slope at each point, the running area from the first point, the total area to the last point, the curvature at the two ends (0 for a natural spline) and the largest jump in slope across a join. Omit `points` for the page's opening eleven points on y = 25/3 - x^2.",
      args: '{ "points": [[-5, -16.67], [-4, -7.6667], [-3, -0.6667], [-2, 4.3333], [-1, 7.3333], [0, 8.3333], [1, 7.3333], [2, 4.3333], [3, -0.6667], [4, -7.6667], [5, -16.6667]] }',
      run: (args) => {
        const C = core();
        return { ...report(C, basePosition(args, C)), note: NOTE };
      },
    },

    move_point: {
      describe:
        "Move one point of the picture straight up or down (the core keeps its x) and report the curve before and after: the second derivatives, the values and slopes at the points, and the total area. Give the point's `index` (0-based) and its new `y`; optionally give the whole `points` list first, otherwise the page's opening eleven points are used.",
      args: '{ "index": 5, "y": 12 }',
      run: (args) => {
        const C = core();
        const base = basePosition(args, C);
        const index = num(args, "index");
        if (!Number.isInteger(index) || index < 0 || index >= base.points.length) {
          throw new Error(`argument "index" must be a whole number from 0 to ${base.points.length - 1}, got ${JSON.stringify(args["index"])}`);
        }
        const y = num(args, "y");
        const before = base.points[index];
        const moved = C.movePoint(base, index, y);
        return {
          moved: { index, x: r6(before.x), from: r6(before.y), to: r6(y) },
          atThatX: { value: r6(C.value(moved, before.x)), slope: r6(C.derivative(moved, before.x)) },
          before: report(C, base),
          after: report(C, moved),
          note: "A point only moves vertically: its x never changes. " + NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Cubic Spline state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Cubic Spline position must be an object");
  const C = core();
  const pos = pointsFrom(state.points, "saved Cubic Spline position: points");
  const flags: Record<string, boolean> = {};
  for (const key of ["derivative", "integral", "tangent", "shade"]) {
    const v = state[key];
    if (v !== undefined && typeof v !== "boolean") {
      throw new Error(`saved Cubic Spline position: "${key}" must be true or false, got ${JSON.stringify(v)}`);
    }
    flags[key] = v === true;
  }
  return {
    valid: true,
    ...report(C, pos),
    showDerivative: flags.derivative,
    showIntegral: flags.integral,
    showTangent: flags.tangent,
    shade: flags.shade,
    result: null,
    finished: null,
    note:
      "An exploration with no win or loss: the saved picture is read back with the core. naturalEnds gives the curvature at the " +
      "two ends (0, 0 for a natural spline, so isNatural is true), maxValueError measures how far the curve is from the saved " +
      "points (it passes through them), and maxSlopeJumpAcrossJoins measures the mismatch of the slope from the two sides of " +
      "each join (it should be ~0, so slopeIsContinuous is true). " +
      NOTE,
  };
}
