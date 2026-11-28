/*
 * run_game_logic actions and saved-position reader for Nians.
 *
 * Every number below comes from the site's own nians-core.js (copied into
 * src/generated/cores/ at build time): compute() is the applet's Draw method
 * wrapped with measurements, and ratioFraction() is Routh's theorem. See
 * _shared.ts for the shape of a game module.
 *
 * Mark the point 1/N of the way round each side and join it to the opposite
 * vertex. The three cevians enclose a middle triangle whose area, by Routh's
 * theorem with x = y = z = 1/(N-1), is (N-2)^2/(N^2-N+1) of the whole: 1/7 at
 * N = 3, 4/13 at N = 4. The ratio is affine-invariant, so it never depends on
 * the shape of the triangle. At N = 2 the marks are midpoints, the cevians are
 * the medians and the middle triangle collapses to area 0; the red triangle
 * drawn in the grid case reflects the corners in the centroid and always takes
 * exactly 3/4 of ABC.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["nians"].NiansCore;
type NiansCore = ReturnType<typeof core>;
type Point = { x: number; y: number };
type State = { A: Point; B: Point; C: Point; N: number; showGrid: boolean; addColor: boolean };

const round = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Point): { x: number; y: number } => ({ x: round(p.x), y: round(p.y) });

/** Accept either the page's saved {x, y} or an [x, y] argument array. */
function readPoint(v: unknown, label: string): Point {
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${label}" must be [x, y]`);
    const x = Number(v[0]), y = Number(v[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error(`argument "${label}" must have finite numeric coordinates`);
    }
    return { x, y };
  }
  const p = v as Json | null;
  if (!p || typeof p !== "object") {
    throw new Error(`argument "${label}" must be [x, y] or { "x": ..., "y": ... }`);
  }
  const x = Number(p.x), y = Number(p.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${label}" must have finite numeric x and y`);
  }
  return { x, y };
}

/** The panel's N field: an integer in the applet's range, checked before use. */
function readN(C: NiansCore, v: unknown, fallback: number): number {
  if (v === undefined || v === null || v === "") return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error('argument "N" must be a number');
  if (!Number.isInteger(n)) throw new Error('argument "N" must be a whole number');
  if (n < C.MIN_N || n > C.MAX_N) {
    throw new Error(`argument "N" must be an integer from ${C.MIN_N} to ${C.MAX_N}`);
  }
  return C.normalizeN(n);
}

/** Missing corners and options fall back to the applet's own starting figure. */
function readState(C: NiansCore, args: Json): State {
  const fresh = C.start({}) as State;
  const s: State = {
    A: args.A !== undefined && args.A !== null ? readPoint(args.A, "A") : fresh.A,
    B: args.B !== undefined && args.B !== null ? readPoint(args.B, "B") : fresh.B,
    C: args.C !== undefined && args.C !== null ? readPoint(args.C, "C") : fresh.C,
    N: readN(C, args.N, fresh.N),
    showGrid: args.showGrid === undefined ? fresh.showGrid : !!args.showGrid,
    addColor: args.addColor === undefined ? fresh.addColor : !!args.addColor,
  };
  if (Math.abs(C.twiceArea([s.A, s.B, s.C])) < 1e-9) {
    throw new Error("A, B and C are collinear; give three corners that form a triangle");
  }
  return s;
}

/** The core's middle-triangle measurement beside the closed-form prediction. */
function reading(C: NiansCore, s: State) {
  const g = C.compute(s);
  return {
    N: s.N,
    vertices: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    sideMarkParameter: round(g.marks.t),
    middleVertices: g.routh.map(pt),
    wholeArea: round(C.area([s.A, s.B, s.C])),
    middleArea: round(C.area(g.routh)),
    formula: "(N-2)^2 / (N^2-N+1)",
    predictedFraction: {
      numerator: g.fraction.num,
      denominator: g.fraction.den,
      unreduced: `${g.fraction.rawNum}/${g.fraction.rawDen}`,
      value: round(g.fraction.value),
    },
    measuredRatio: round(g.ratio),
    matchesFormula: Math.abs(g.ratio - g.fraction.value) < 1e-9,
  };
}

export function actions(): GameActions {
  return {
    routh_ratio: {
      describe:
        "For each side cut 1/N of the way round (N = 2 to 20, default 3), report the area of the middle triangle the three cevians enclose and compare it with Routh's theorem (N-2)^2/(N^2-N+1) of the whole triangle. The corners A, B, C are [x, y] or {x, y} and default to the applet's start; at N = 3 the ratio is exactly 1/7 and it never depends on the triangle's shape.",
      args: '{ "N": 3, "A": [30, 125], "B": [225.98, 110], "C": [225.98, 140] }',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        const f = r.predictedFraction;
        return {
          ...r,
          note: s.N === 2
            ? "At N = 2 the marks are midpoints, the cevians are the medians and they meet at one point, so the middle triangle has area 0; the formula gives 0/3."
            : `Routh's theorem predicts ${f.numerator}/${f.denominator} of the whole; the drawn middle triangle measures ${r.measuredRatio}, so the two agree.`,
        };
      },
    },
    median_red_triangle: {
      describe:
        "Set N to 2 and describe the median case: the three cevians are medians that meet at one point (middle triangle area 0), while the red triangle obtained by reflecting the corners in the centroid and halving always covers exactly 3/4 of ABC. Give optional corners A, B, C as [x, y] or {x, y}; the red vertices, its area and its share of ABC are reported.",
      args: '{ "A": [30, 125], "B": [225.98, 110], "C": [225.98, 140] }',
      run: (args) => {
        const C = core();
        const s = readState(C, { ...args, N: 2 });
        const g = C.compute(s);
        const whole = C.area([s.A, s.B, s.C]);
        const redArea = C.area(g.median.red);
        const share = whole > 0 ? redArea / whole : 0;
        return {
          vertices: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          centroid: pt(g.median.G),
          middleArea: round(C.area(g.routh)),
          mediansMeet: C.area(g.routh) < 1e-9,
          redVertices: g.median.red.map(pt),
          redArea: round(redArea),
          wholeArea: round(whole),
          redShare: round(share),
          exactlyThreeQuarters: Math.abs(share - 0.75) < 1e-9,
          note: "With halves, the side marks are midpoints and the medians concur, collapsing the middle triangle to area 0. Reflecting the vertices in the centroid and taking midpoints gives the red triangle, whose area is always 3/4 of ABC no matter how it is shaped.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, plus the core's reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Nians state version ${stateVersion}`);
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Nians position must be an object");
  }
  const C = core();
  const s = readState(C, state);
  return {
    ...state,
    stateVersion,
    saved: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      N: s.N, showGrid: s.showGrid, addColor: s.addColor,
    },
    valid: true,
    reading: reading(C, s),
    line: C.describe(s),
  };
}
