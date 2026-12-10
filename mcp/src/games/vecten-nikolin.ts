/*
 * run_game_logic actions and saved-position reader for Vecten-Nikolin.
 *
 * The real core is vecten-nikolin/vecten-nikolin-core.js (global
 * VectenNikolinCore), copied into src/generated/cores/ at build time. Every
 * point and error reported here comes from it. See _shared.ts for the module
 * shape.
 *
 * On each side of triangle ABC sits a rectangle built in the same cyclic
 * sense, of height k times the side (k = 1 gives Vecten's three squares).
 * Joining each vertex to the two opposite rectangle corners meets the side
 * lines in the six hexagon points Xa, Ya, Xb, Yb, Xc, Yc. The core measures
 * the page's three facts: XaYa is parallel to XbYc (and cyclically),
 * triangles XaXbXc and YaYbYc have equal signed area, and the midpoint
 * lines NaMa/NbMb/NcMc (Fact 2) and NaLa/NbLb/NcLc (Fact 3) are concurrent.
 * All three survive any common ratio k > 0, which vary_ratio shows.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Options = { names: boolean; fact1: boolean; fact2: boolean; fact3: boolean };
type State = { A: Pt; B: Pt; C: Pt; k: number; options: Options };
type Geometry = {
  valid: boolean;
  hexValid: boolean;
  k: number;
  A: Pt;
  B: Pt;
  C: Pt;
  Ab?: Pt | null;
  Ac?: Pt | null;
  Ba?: Pt | null;
  Bc?: Pt | null;
  Ca?: Pt | null;
  Cb?: Pt | null;
  Xa?: Pt | null;
  Ya?: Pt | null;
  Xb?: Pt | null;
  Yb?: Pt | null;
  Xc?: Pt | null;
  Yc?: Pt | null;
};
type Core = {
  VIEW: { width: number; height: number };
  START: { A: Pt; B: Pt; C: Pt };
  K_MIN: number;
  K_MAX: number;
  start(options?: { A?: Pt; B?: Pt; C?: Pt; k?: number; options?: Options }): State;
  geometry(state: State): Geometry;
  signedArea2(p: Pt, q: Pt, r: Pt): number;
  parallelError(g: Geometry): number;
  areaError(g: Geometry): number;
  concurrencyErrorFact2(g: Geometry): number | null;
  concurrencyErrorFact3(g: Geometry): number | null;
};

const OPTION_KEYS = ["names", "fact1", "fact2", "fact3"] as const;
const HEX_NAMES = ["Xa", "Ya", "Xb", "Yb", "Xc", "Yc"] as const;
const RECT_NAMES = ["Ab", "Ac", "Ba", "Bc", "Ca", "Cb"] as const;
const DEFAULT_RATIOS = [0.25, 1, 1.75];
const PARALLEL_TOL = 1e-9;
const AREA_TOL = 1e-6;
const CONCURRENCY_TOL = 1e-6;

const core = (): Core => {
  const mod = (cores as unknown as Record<string, { VectenNikolinCore?: Core }>)[
    "vecten-nikolin"
  ]?.VectenNikolinCore;
  if (!mod) throw new Error('the "vecten-nikolin" core is not loaded');
  return mod;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const finitePoint = (p: Pt | null | undefined): p is Pt =>
  !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const ptOrNull = (p: Pt | null | undefined): Pt | null => (finitePoint(p) ? pt(p) : null);
const finiteOrNull = (v: number | null): number | null =>
  v !== null && Number.isFinite(v) ? r6(v) : null;

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function onlyArgs(args: Json, allowed: readonly string[]): void {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
}

function readPoint(value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object with numeric x and y`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
    throw new Error(`${label} must have finite numeric x and y`);
  }
  return { x, y };
}

/** The page's starting triangle when a vertex argument is omitted. */
function readVertex(C: Core, value: unknown, name: "A" | "B" | "C", label: string): Pt {
  return value === undefined ? { ...C.START[name] } : readPoint(value, label);
}

function readK(C: Core, value: unknown, label: string, fallback: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== "number" || !Number.isFinite(value) || value < C.K_MIN || value > C.K_MAX) {
    throw new Error(`${label} must be a finite number in ${C.K_MIN}..${C.K_MAX}`);
  }
  return value;
}

/**
 * Display flags. A saved position carries all four; tool arguments may give
 * any subset (the rest stay off, as on the page). The flags never change
 * the geometry, only what the page draws.
 */
function readOptions(value: unknown, label: string, requireAll: boolean): Options {
  const out: Options = { names: false, fact1: false, fact2: false, fact3: false };
  if (value === undefined) {
    if (requireAll) throw new Error(`${label} is required`);
    return out;
  }
  if (!isPlain(value)) throw new Error(`${label} must be an object`);
  if (requireAll) exactFields(value, OPTION_KEYS, label);
  else {
    for (const k of Object.keys(value)) {
      if (!(OPTION_KEYS as readonly string[]).includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
    }
  }
  for (const k of OPTION_KEYS) {
    if (k in value) {
      if (typeof value[k] !== "boolean") throw new Error(`${label}.${k} must be true or false`);
      out[k] = value[k] as boolean;
    }
  }
  return out;
}

/** Rebuild a position with the core (which clamps points and k as the page drag does). */
function buildState(C: Core, input: State): State {
  const s = C.start({ A: input.A, B: input.B, C: input.C, k: input.k, options: input.options });
  return { A: s.A, B: s.B, C: s.C, k: s.k, options: { ...s.options } };
}

function readRatios(value: unknown): number[] {
  if (value === undefined) return [...DEFAULT_RATIOS];
  if (!Array.isArray(value)) throw new Error('argument "ratios" must be an array of numbers in 0..2');
  if (value.length < 1 || value.length > 20) {
    throw new Error('argument "ratios" must contain between 1 and 20 ratios');
  }
  return value.map((v, i) => {
    if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 2) {
      throw new Error(`argument "ratios"[${i}] must be a finite number in 0..2`);
    }
    return v;
  });
}

function pointsReport(g: Geometry) {
  const rectangleCorners = {} as Record<(typeof RECT_NAMES)[number], Pt | null>;
  for (const name of RECT_NAMES) rectangleCorners[name] = ptOrNull(g[name]);
  const hexagon = {} as Record<(typeof HEX_NAMES)[number], Pt | null>;
  for (const name of HEX_NAMES) hexagon[name] = ptOrNull(g[name]);
  return { rectangleCorners, hexagon };
}

/** The page's three facts, measured by the core's own error functions. */
function factSummary(C: Core, g: Geometry) {
  const missingHexagonPoints = HEX_NAMES.filter((name) => !finitePoint(g[name]));
  const signedAreaXaXbXc =
    finitePoint(g.Xa) && finitePoint(g.Xb) && finitePoint(g.Xc)
      ? r6(C.signedArea2(g.Xa, g.Xb, g.Xc) / 2)
      : null;
  const signedAreaYaYbYc =
    finitePoint(g.Ya) && finitePoint(g.Yb) && finitePoint(g.Yc)
      ? r6(C.signedArea2(g.Ya, g.Yb, g.Yc) / 2)
      : null;
  const parallelError = C.parallelError(g);
  const areaError = C.areaError(g);
  const fact2Error = C.concurrencyErrorFact2(g);
  const fact3Error = C.concurrencyErrorFact3(g);
  const parallelPairsHold =
    g.hexValid && Number.isFinite(parallelError) && parallelError < PARALLEL_TOL;
  const areasEqual = g.hexValid && Number.isFinite(areaError) && areaError < AREA_TOL;
  const fact2Holds = fact2Error !== null && fact2Error < CONCURRENCY_TOL;
  const fact3Holds = fact3Error !== null && fact3Error < CONCURRENCY_TOL;
  return {
    missingHexagonPoints,
    triangleArea: r6(Math.abs(C.signedArea2(g.A, g.B, g.C)) / 2),
    signedAreaXaXbXc,
    signedAreaYaYbYc,
    signedAreaDifference: finiteOrNull(areaError),
    areasEqual,
    parallelError: finiteOrNull(parallelError),
    parallelPairsHold,
    fact2ConcurrencyError: finiteOrNull(fact2Error),
    fact2Holds,
    fact3ConcurrencyError: finiteOrNull(fact3Error),
    fact3Holds,
    allFactsHold: parallelPairsHold && areasEqual && fact2Holds && fact3Holds,
  };
}

function noteFor(g: Geometry, missingHexagonPoints: readonly string[]): string {
  if (!g.valid) {
    return "A, B and C are collinear or coincide, so there is no triangle and no hexagon; move a corner off the line.";
  }
  if (!g.hexValid) {
    return `A joining line is parallel to its side line, so ${missingHexagonPoints.join(", ")} do(es) not exist; the triangle and rectangles are still determined, and the other points are reported.`;
  }
  return "parallelError is the largest sine of the angle between a Fact 1 pair (0 means parallel); the area difference and the Fact 2/Fact 3 concurrency errors are 0 up to rounding when the facts hold.";
}

function constructionReport(C: Core, state: State) {
  const g = C.geometry(state);
  const facts = factSummary(C, g);
  return {
    A: pt(state.A),
    B: pt(state.B),
    C: pt(state.C),
    k: r6(state.k),
    rectanglesAreSquares: state.k === 1,
    valid: g.valid,
    hexValid: g.hexValid,
    ...pointsReport(g),
    ...facts,
    shown: { ...state.options },
    note: noteFor(g, facts.missingHexagonPoints),
  };
}

/** Tool arguments: A, B, C and k default to the page's start (squares, k = 1). */
function stateFromArgs(C: Core, args: Json, k: number): State {
  return buildState(C, {
    A: readVertex(C, args.A, "A", 'argument "A"'),
    B: readVertex(C, args.B, "B", 'argument "B"'),
    C: readVertex(C, args.C, "C", 'argument "C"'),
    k,
    options: readOptions(args.options, 'argument "options"', false),
  });
}

export function actions(): GameActions {
  return {
    hexagon: {
      describe:
        "Build the Vecten-Nikolin picture for triangle ABC with one common rectangle ratio k (0..2; default 1, the squares; A, B, C default to the page's starting triangle): it reports the rectangle corners, the hexagon Xa..Yc where vertex-to-opposite-corner lines meet the side lines, and the core's errors for the Fact 1 parallels, the equal signed areas of XaXbXc and YaYbYc, and Fact 2/Fact 3 concurrency. parallelError is a sine (0 = parallel) and the other errors are near 0 when the facts hold; a missing hexagon point is named when a joining line is parallel to its side.",
      args: '{ "A": {"x":150,"y":265}, "B": {"x":285,"y":265}, "C": {"x":230,"y":170}, "k": 1 }',
      run: (args) => {
        const C = core();
        onlyArgs(args, ["A", "B", "C", "k", "options"]);
        const state = stateFromArgs(C, args, readK(C, args.k, 'argument "k"', 1));
        return constructionReport(C, state);
      },
    },
    vary_ratio: {
      describe:
        "For one triangle A, B, C (default the page's start), rebuild the picture at each ratio in ratios (1 to 20 numbers in 0..2, default [0.25, 1, 1.75]) and report the Fact 1 parallel error, the equal-area difference and the Fact 2/Fact 3 concurrency errors at every ratio. The facts hold for every common k > 0 that has a hexagon; k = 0 collapses the rectangles onto the sides, so the parallel pairs degenerate there.",
      args: '{ "A": {"x":150,"y":265}, "B": {"x":285,"y":265}, "C": {"x":230,"y":170}, "ratios": [0.25, 1, 1.75] }',
      run: (args) => {
        const C = core();
        onlyArgs(args, ["A", "B", "C", "options", "ratios"]);
        const options = readOptions(args.options, 'argument "options"', false);
        const triangle = {
          A: readVertex(C, args.A, "A", 'argument "A"'),
          B: readVertex(C, args.B, "B", 'argument "B"'),
          C: readVertex(C, args.C, "C", 'argument "C"'),
        };
        const ratios = readRatios(args.ratios).map((k) => {
          const state = buildState(C, { ...triangle, k, options });
          const g = C.geometry(state);
          const facts = factSummary(C, g);
          return {
            k: r6(state.k),
            valid: g.valid,
            hexValid: g.hexValid,
            missingHexagonPoints: facts.missingHexagonPoints,
            parallelError: facts.parallelError,
            parallelPairsHold: facts.parallelPairsHold,
            signedAreaDifference: facts.signedAreaDifference,
            areasEqual: facts.areasEqual,
            fact2ConcurrencyError: facts.fact2ConcurrencyError,
            fact2Holds: facts.fact2Holds,
            fact3ConcurrencyError: facts.fact3ConcurrencyError,
            fact3Holds: facts.fact3Holds,
            allFactsHold: facts.allFactsHold,
          };
        });
        const rebuilt = buildState(C, { ...triangle, k: 1, options });
        return {
          A: pt(rebuilt.A),
          B: pt(rebuilt.B),
          C: pt(rebuilt.C),
          shown: { ...options },
          ratios,
          everyRatioHasHexagon: ratios.every((r) => r.hexValid),
          factsHoldForEveryRatio: ratios.every((r) => r.allFactsHold),
          note: "One common ratio k is used on all three rectangles, as on the page; that shared k is what keeps the Fact 1 pairs parallel, the two signed areas equal and both midpoint triples concurrent.",
        };
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported vecten-nikolin stateVersion ${stateVersion}`);
  const C = core();
  if (!isPlain(state)) throw new Error("saved vecten-nikolin position must be an object");
  exactFields(state, ["A", "B", "C", "k", "options"], "saved vecten-nikolin position");
  const rebuilt = buildState(C, {
    A: readPoint(state.A, "state A"),
    B: readPoint(state.B, "state B"),
    C: readPoint(state.C, "state C"),
    k: readK(C, state.k, "state k", 1),
    options: readOptions(state.options, "state options", true),
  });
  const g = C.geometry(rebuilt);
  const facts = factSummary(C, g);
  return {
    stateVersion,
    kind: "demo",
    A: pt(rebuilt.A),
    B: pt(rebuilt.B),
    C: pt(rebuilt.C),
    k: r6(rebuilt.k),
    options: { ...rebuilt.options },
    valid: g.valid,
    hexValid: g.hexValid,
    ...pointsReport(g),
    ...facts,
    note: noteFor(g, facts.missingHexagonPoints),
  };
}
