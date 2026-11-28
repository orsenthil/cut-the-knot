/*
 * run_game_logic actions and saved-position reader for No Regular Pentagon 2.
 *
 * The real core is no-regular-pentagon-2/no-regular-pentagon-2-core.js (global
 * NoRegularPentagon2Core), copied into src/generated/cores/ at build time; every
 * number below is measured by it. Coordinates are the applet's own 500 x 500
 * board, y downward. Only A, B and C are free: K completes parallelogram ABCK
 * (K = A + C - B), D = A + phi (K - A), E = C + phi (K - C), and the pentagon
 * ABCDE then has each diagonal parallel to a side and cut in the golden ratio.
 *
 * The original applet page prints "AC||AD" among its parallel lines. Both AC
 * and AD pass through A, so that cannot be a parallelism: it is a typo for
 * AC||DE, one of the five pairs the core actually checks. The eleven length
 * ratios named on the page are read straight from the core and all equal phi.
 *
 * This is an illustration with no win or loss. See _shared.ts for the module
 * shape and docs/contracts.md for how Track.state positions reach the tutor.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type State = { A: Point; B: Point; C: Point; showNames: boolean };
type Built = Record<"A" | "B" | "C" | "K" | "D" | "E" | "L" | "M" | "N" | "P" | "U" | "V" | "W" | "X" | "Y", Point | null>;
type ParallelClaim = { diagonal: string; side: string; error: number; ok: boolean };
type DiagonalClaim = {
  diagonal: string; at: string[]; t1?: number; t2?: number; ratios?: number[]; ok: boolean;
};
type RatioClaim = { name: string; value: number; ok: boolean };
type Verify = { ok: boolean; failures: string[] };
type Core = {
  PHI: number;
  SIZE: { width: number; height: number };
  START: { A: Point; B: Point; C: Point };
  PARALLEL_PAIRS: Array<{ diagonal: string; side: string }>;
  DIAGONAL_CUTS: Array<{ diagonal: string; at: string[] }>;
  RATIO_CLAIMS: Array<{ name: string; ends: string[]; parts: string[] }>;
  start(): State;
  move(state: State, name: string, p: Point): State;
  construct(state: State): Built;
  parallelClaims(b: Built): ParallelClaim[];
  diagonalClaims(b: Built): DiagonalClaim[];
  ratioClaims(b: Built): RatioClaim[];
  verify(b: Built, tolerance?: number): Verify;
};

const core = (): Core =>
  cores["no-regular-pentagon-2"].NoRegularPentagon2Core as unknown as Core;

/* Only printed values are rounded; the real core runs at full precision. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const maybe = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? r6(v) : null;
/** Parallel residuals can be ~1e-16: keep them in scientific notation. */
const sig = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Point | null | undefined): Point | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isObj = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const TYPO_NOTE =
  "The applet's page lists AC||AD as one of its five parallel lines. Both pass through A, so that is impossible; " +
  "it is a typo for AC||DE, which the core verifies as one of the five true pairs (AD||BC, BE||CD, CE||AB, AC||DE, BD||AE).";

const THEOREM_NOTE =
  "From any three non-collinear points A, B, C the core completes parallelogram ABCK with K = A + C - B, then sets " +
  "D = A + phi (K - A) and E = C + phi (K - C) for phi = (1 + sqrt(5))/2. The resulting pentagon ABCDE has each diagonal " +
  "parallel to a side; on every diagonal the two inner crossings sit at fractions 1/phi^2 and 1/phi, so the three pieces " +
  "are phi^2 : phi : phi^2 and all eleven length ratios named on the page equal phi. Every step is a line crossing or a " +
  "point on a line, so stretching or shearing the starting triangle leaves all the ratios unchanged.";

/** Accept [x, y] or { x, y }, with finite coordinates; omit for the seed point. */
function readPoint(raw: unknown, label: string, fallback?: Point): Point {
  if (raw === undefined || raw === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing argument "${label}": give [x, y] or { "x": ..., "y": ... }`);
  }
  let x = NaN, y = NaN;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y]`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (isObj(raw)) {
    if (raw.x === undefined || raw.x === null || raw.y === undefined || raw.y === null) {
      throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
    }
    [x, y] = [Number(raw.x), Number(raw.y)];
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function readBool(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** The real core state: omitted corners keep the applet's opening triangle. */
function buildState(C: Core, args: Json): State {
  if (!isObj(args)) throw new Error("arguments must be an object with optional A, B, C and showNames");
  let s = C.start();
  for (const name of ["A", "B", "C"] as const) {
    if (args[name] !== undefined && args[name] !== null) {
      s = C.move(s, name, readPoint(args[name], name));
    }
  }
  return { ...s, showNames: readBool(args, "showNames", s.showNames) };
}

/** Everything the page claims, measured by the real core at one position. */
function reading(C: Core, s: State) {
  const b = C.construct(s);
  const parallelClaims = C.parallelClaims(b).map((c) => ({
    diagonal: c.diagonal, side: c.side, parallelError: sig(c.error), ok: c.ok,
  }));
  const diagonalCuts = C.diagonalClaims(b).map((c) => ({
    diagonal: c.diagonal,
    at: c.at,
    fractions: c.t1 === undefined || c.t2 === undefined
      ? null
      : { first: maybe(c.t1), second: maybe(c.t2) },
    ratios: c.ratios ? c.ratios.map(maybe) : null,
    ok: c.ok,
  }));
  const pageRatios = C.ratioClaims(b).map((c) => ({
    name: c.name, value: maybe(c.value), ok: c.ok,
  }));
  return {
    board: { ...C.SIZE },
    phi: maybe(C.PHI),
    triangle: { A: pt(b.A), B: pt(b.B), C: pt(b.C) },
    options: { showNames: s.showNames },
    constructed: {
      K: pt(b.K), D: pt(b.D), E: pt(b.E), L: pt(b.L), M: pt(b.M), N: pt(b.N), P: pt(b.P),
      U: pt(b.U), V: pt(b.V), W: pt(b.W), X: pt(b.X), Y: pt(b.Y),
    },
    parallelClaims,
    diagonalCuts,
    pageRatios,
    verify: C.verify(b),
  };
}

const EXAMPLE_TRIANGLE =
  '{"A":[171.66666666666666,250],"B":[333.3333333333333,400],"C":[400,250]}';

export function actions(): GameActions {
  return {
    pentagon_construction: {
      describe:
        "Build the crooked pentagon from three non-collinear points A, B, C (as [x, y] or { x, y } on the applet's 500x500 board, y downward; omit a corner for the opening triangle) with the real No Regular Pentagon 2 core. It reports K = A + C - B, D and E from extending AK and CK by phi, the five inner crossings L, M, N, P and K, the five diagonal-to-side parallelisms with their residuals, the golden-ratio cuts on each diagonal, the eleven page ratios, and the core's overall verdict. Optional showNames mirrors the page checkbox. The applet page's AC||AD line is a typo for AC||DE, which holds; this is an illustration with no win or loss.",
      args: EXAMPLE_TRIANGLE,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        return {
          ...r,
          pageTypo: { asPrinted: "AC || AD", corrected: "AC || DE", note: TYPO_NOTE },
          summary:
            `The core builds K, D and E from the triangle; ${r.verify.ok ? "all five diagonals are parallel to their sides, every diagonal is cut in phi, and all eleven page ratios equal phi" : `the construction is degenerate here (${r.verify.failures.join("; ")}), so the claims below fail`}. ` +
            TYPO_NOTE + " " + THEOREM_NOTE,
        };
      },
    },

    golden_ratio_cuts: {
      describe:
        "Check the golden-ratio cuts and the eleven length ratios named on the applet's page with the real core. Pass an optional 'triangles' array of 1 to 6 entries, each with A, B, C as in pentagon_construction (omitted corners use the opening triangle), to see that the fractions 1/phi^2 and 1/phi and every ratio stay at phi as the starting triangle changes. Optional 'tolerance' (positive, default 1e-8) sets the core's verdict tolerance. The page's AC||AD is a typo for AC||DE; this is an illustration with no win or loss.",
      args: `{"triangles":[${EXAMPLE_TRIANGLE},{"A":[70,140],"B":[420,410],"C":[470,120]}],"tolerance":1e-8}`,
      run: (args) => {
        const C = core();
        if (!isObj(args)) throw new Error("arguments must be an object with an optional triangles array");
        const tolerance = args.tolerance === undefined ? 1e-8 : num(args, "tolerance");
        if (!(tolerance > 0)) throw new Error('argument "tolerance" must be positive');
        const raw = args.triangles;
        const list: Json[] = raw === undefined || raw === null
          ? [{ A: C.START.A, B: C.START.B, C: C.START.C }]
          : Array.isArray(raw) ? raw as Json[] : (() => {
            throw new Error('argument "triangles" must be an array of 1 to 6 { A, B, C } objects');
          })();
        if (list.length < 1 || list.length > 6) {
          throw new Error('argument "triangles" must have between 1 and 6 entries');
        }
        const rows = list.map((entry, i) => {
          if (!isObj(entry)) throw new Error(`triangles[${i}] must be an object with A, B and C`);
          const s = buildState(C, entry);
          const r = reading(C, s);
          return {
            triangle: r.triangle,
            diagonalCuts: r.diagonalCuts,
            pageRatios: r.pageRatios,
            phi: r.phi,
            verify: C.verify(C.construct(s), tolerance),
          };
        });
        return {
          phi: maybe(C.PHI),
          tolerance,
          rows,
          allClaimsHold: rows.every((row) => row.verify.ok),
          pageTypo: { asPrinted: "AC || AD", corrected: "AC || DE", note: TYPO_NOTE },
          note:
            "On each diagonal the two crossings lie at fractions 1/phi^2 and 1/phi, so the three pieces are phi^2 : phi : phi^2 " +
            "and each long piece is phi times the middle one. Every named ratio (AD/AK, AK/DK, CK/KE, BD/BM, BE/BL, BL/EL, " +
            "DE/LM, DK/KL, EK/KM, DL/AL and (AL+KL)/DK) equals phi for every usable triangle. " + TYPO_NOTE,
        };
      },
    },
  };
}

/* Reading a saved position must never throw on a damaged or older record. */
const savedPoint = (raw: unknown, fallback: Point): Point => {
  try { return readPoint(raw, "saved point", fallback); } catch { return { ...fallback }; }
};

/** Echo the fields Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported No Regular Pentagon 2 state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved No Regular Pentagon 2 position must be an object");
  }
  const C = core();
  const seed = C.start();
  const savedReadable =
    isObj(state.A) && isObj(state.B) && isObj(state.C) && typeof state.showNames === "boolean";
  const s: State = {
    A: savedPoint(state.A, seed.A),
    B: savedPoint(state.B, seed.B),
    C: savedPoint(state.C, seed.C),
    showNames: typeof state.showNames === "boolean" ? state.showNames : seed.showNames,
  };
  const r = reading(C, s);
  return {
    ...state,
    stateVersion,
    savedReadable,
    saved: { A: pt(s.A), B: pt(s.B), C: pt(s.C), showNames: s.showNames },
    isIllustration: true,
    page: { slug: "no-regular-pentagon-2", applet: "NoRegularPentagon2", kind: "demo" },
    phi: r.phi,
    pentagon: {
      points: {
        A: pt(s.A), B: pt(s.B), C: pt(s.C), D: r.constructed.D, E: r.constructed.E,
        K: r.constructed.K, L: r.constructed.L, M: r.constructed.M, N: r.constructed.N, P: r.constructed.P,
      },
      parallelClaims: r.parallelClaims,
      diagonalCuts: r.diagonalCuts,
      pageRatios: r.pageRatios,
      verify: r.verify,
    },
    note:
      (!savedReadable
        ? "Some saved fields could not be read, so the reading below is of the reconstructed opening triangle and default checkbox. "
        : "Track.state saved the three draggable corners and the Show names checkbox; the core rebuilds K, D, E and all five crossings, then checks every parallelism and golden ratio. ") +
      (!r.verify.ok ? "The saved corners are nearly collinear, so the pentagon cannot be drawn properly here. " : "") +
      TYPO_NOTE,
  };
}
