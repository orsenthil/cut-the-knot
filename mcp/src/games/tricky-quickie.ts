/*
 * run_game_logic actions and saved-position reader for Tricky Quickie,
 * Bogomolny's applet TrickyQuickie: two chains of circles walk around an
 * n-gon, one step at each corner.
 *
 * The real core is tricky-quickie/tricky-quickie-core.js, copied into
 * src/generated/cores/ at build time; every point below is computed by it.
 * Start with a point B0 on the last side A(n-1)A0. The circle centred at A0
 * through B0 meets the next side line at B1, the circle centred at A1 through
 * B1 meets the next at B2, and so on round to C0 on the last side; a second
 * lap then ends at D. One step is a fold: a signed distance x from a corner
 * becomes |x| - L along the next side, so after an odd number of sides the
 * second lap retraces the first (D = B0, every gap BiCi equal in length, and
 * the gap midpoints never move as B0 slides), while after an even number the
 * two laps run the same way and every gap is one thickness t that depends
 * only on the polygon, not on B0 (a square, with t = 0, is the exception
 * that closes exactly). The applet picks the nearer crossing on the side
 * *line*, so all of this holds only while every crossing lands between the
 * corners; the readings below flag that regime (`inRegularRegime`) and the
 * invariants are only claimed inside it.
 *
 * Coordinates are board units of the page's 480 x 400 SVG. `coefM` is the
 * starting fraction along the last side: 0 is A0, 1 is A(n-1). This is an
 * illustration, so there is no win or loss and the core's result is null.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Opts = {
  names: boolean;
  points: boolean;
  restrictToSegment: boolean;
  allowInternalTouch: boolean;
};
type State = { n: number; A: Pt[]; coefM: number; options: Opts; touches: number };
type Circle = { x: number; y: number; r: number };
type Geometry = {
  A: Pt[];
  B: Array<Pt | undefined>;
  C: Array<Pt | undefined>;
  circle1: Circle[];
  circle2: Circle[];
  M: Pt;
  D: Pt | null;
  MP: Pt[] | null;
  valid: boolean;
  gaps: number[];
};
type Core = {
  VIEW: { width: number; height: number };
  MIN_N: number;
  MAX_N: number;
  DEFAULT_N: number;
  DEFAULT_T: number;
  OPTION_KEYS: string[];
  start(options?: { n?: number; t?: number; options?: Partial<Opts> }): State;
  polygon(n: number): Pt[];
  geometry(s: State): Geometry;
  dist(p: Pt, q: Pt): number;
  result(s: State): null;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TrickyQuickieCore: Core }>)["tricky-quickie"]
    .TrickyQuickieCore;

/** Board-unit tolerance for "the same length / the same point" verdicts. */
const TOL = 1e-4;
/** Default B0 fractions for slide_b0, from near A0 to near A(n-1). */
const DEFAULT_TS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8];
const NO_GAME = "This is an illustration, so there is no win or loss.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const pts = (list: Array<Pt | undefined> | null | undefined): Array<Pt | null> | null =>
  list ? list.map((p) => pt(p)) : null;

/** One coordinate: a finite number (or numeric string), never null/boolean. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const v = Number(raw);
  if (!Number.isFinite(v)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return v;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label);
    y = coord(raw[1], label);
  } else if (raw && typeof raw === "object") {
    const o = raw as Json;
    x = coord(o.x, label);
    y = coord(o.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** A side fraction: a finite number between 0 and 1 inclusive. */
function fraction(raw: unknown, label: string): number {
  if (typeof raw === "boolean" || raw === null || raw === undefined || typeof raw === "object") {
    throw new Error(`${label} must be a number between 0 and 1, got ${JSON.stringify(raw)}`);
  }
  const v = Number(raw);
  if (!Number.isFinite(v) || v < 0 || v > 1) {
    throw new Error(`${label} must be a number between 0 and 1, got ${JSON.stringify(raw)}`);
  }
  return v;
}

function readN(C: Core, args: Json): number {
  const n = num(args, "n", C.DEFAULT_N);
  if (!Number.isInteger(n) || n < C.MIN_N || n > C.MAX_N) {
    throw new Error(`argument "n" must be an integer between ${C.MIN_N} and ${C.MAX_N}, got ${n}`);
  }
  return n;
}

function readAllowInternalTouch(args: Json): boolean {
  const v = args.allowInternalTouch;
  if (v === undefined || v === null) return false;
  if (typeof v !== "boolean") {
    throw new Error(`argument "allowInternalTouch" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** Custom vertices A (optional), each an [x, y] or {x, y} point. */
function readVertices(raw: unknown, n: number): Pt[] | null {
  if (raw === undefined || raw === null) return null;
  if (!Array.isArray(raw)) {
    throw new Error(`argument "A" must be an array of ${n} points, got ${JSON.stringify(raw)}`);
  }
  if (raw.length !== n) {
    throw new Error(`argument "A" must have exactly n = ${n} points, got ${raw.length}`);
  }
  return raw.map((p, i) => readPoint(p, `argument "A[${i}]"`));
}

/** Validate the shared arguments and build a core state. */
function buildState(
  C: Core,
  args: Json,
  coefM: number,
): { state: State; n: number; allowInternalTouch: boolean; customVertices: boolean } {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error('arguments must be an object with optional n, coefM, A and allowInternalTouch');
  }
  const n = readN(C, args);
  const allowInternalTouch = readAllowInternalTouch(args);
  const A = readVertices(args.A, n);
  const seed = C.start({ n, t: coefM, options: { allowInternalTouch } });
  return {
    state: A ? { ...seed, A } : seed,
    n,
    allowInternalTouch,
    customVertices: A !== null,
  };
}

/**
 * Is p on the finite segment a-b (within board-unit tolerance)? The applet
 * intersects side *lines*; the page's claims need the crossings to land
 * between the corners, which is what this measures on the core's points.
 */
function onSegment(p: Pt | undefined, a: Pt, b: Pt): boolean {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return false;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (!(len2 > 0)) return false;
  const u = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
  const perp = Math.abs((p.x - a.x) * dy - (p.y - a.y) * dx) / Math.sqrt(len2);
  return u >= -1e-9 && u <= 1 + 1e-9 && perp <= TOL;
}

/** Every crossing on its finite side: the regime where the claims hold. */
function inRegularRegime(g: Geometry): boolean {
  if (!g.valid || !g.D) return false;
  const A = g.A;
  const n = A.length;
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    if (!onSegment(g.B[k], A[i], A[k]) || !onSegment(g.C[k], A[i], A[k])) return false;
  }
  const last = A[n - 1];
  const first = A[0];
  return onSegment(g.B[0], last, first) && onSegment(g.C[0], last, first) && onSegment(g.D, last, first);
}

/** One geometry() call, shaped for the model. */
function reading(C: Core, state: State) {
  const g = C.geometry(state);
  const n = state.n;
  const b0 = g.B[0];
  const gapSpread = g.valid && g.gaps.length ? Math.max(...g.gaps) - Math.min(...g.gaps) : null;
  const dDistance = g.valid && g.D && b0 ? C.dist(g.D, b0) : null;
  return {
    g,
    n,
    coefM: state.coefM,
    parity: n % 2 === 1 ? "odd" : "even",
    sideLengths: state.A.map((a, i) => round(C.dist(a, state.A[(i + 1) % n]))),
    b0: pt(b0),
    firstRoundB: pts(g.B),
    secondRoundC: pts(g.C),
    d: pt(g.D),
    radiiFirst: g.circle1.map((c) => round(c.r)),
    radiiSecond: g.circle2.map((c) => round(c.r)),
    valid: g.valid,
    inRegularRegime: inRegularRegime(g),
    gaps: g.gaps.map((v) => round(v)),
    gap: g.gaps.length ? round(g.gaps[0]) : null,
    gapSpread: gapSpread === null ? null : round(gapSpread),
    equalGaps: gapSpread !== null && gapSpread <= TOL,
    dDistanceFromB0: dDistance === null ? null : round(dDistance),
    returnsToStart: dDistance !== null && dDistance <= TOL,
    midpoints: pts(g.MP),
    result: C.result(state),
  };
}

type Reading = ReturnType<typeof reading>;

function chainNote(r: Reading): string {
  if (!r.valid) {
    return (
      "A circle misses its side line, so the chain stops there (the page says the same and " +
      "shows no dots). Slide B0 along the last side, or move a corner, until every circle " +
      `meets the next side. ${NO_GAME} The fold behind it: a signed distance x from a corner ` +
      "becomes |x| minus the next side's length along that side."
    );
  }
  const regime = r.inRegularRegime
    ? "Every crossing lands on its finite side, so this is the regime where the page's claims hold. "
    : "Some crossing lands on a side extension rather than between the corners, so the page's " +
      "odd/even claims need not hold here — that is the one qualification the logic test found. ";
  const claim =
    r.parity === "odd"
      ? `With ${r.n} sides (odd) the second lap retraces the first: D lands back on B0 ` +
        `(distance ${sig(r.dDistanceFromB0)}), every gap BiCi is ${r.gap} drawing units ` +
        `(spread ${sig(r.gapSpread)}), and the yellow midpoints stay put as B0 slides. `
      : `With ${r.n} sides (even) every gap BiCi in this regime is the one thickness ` +
        `t = ${r.gap} (spread ${sig(r.gapSpread)}), which depends only on the polygon, ` +
        `never on B0; D is ${sig(r.dDistanceFromB0)} drawing units from B0, so the chain can be ` +
        "continued from D — except for t = 0 polygons such as a square, which close exactly. ";
  return (
    regime +
    claim +
    `One step folds a signed distance x from a corner into |x| minus the next side's length; ` +
    `an odd count of folds reverses the two laps, an even count keeps them running the same way. ${NO_GAME}`
  );
}

function slideNote(runs: Reading[], regular: Reading[], midpointDrift: number | null, thicknessSpread: number | null): string {
  const excluded = runs.length - regular.length;
  const excludedText =
    excluded > 0
      ? ` ${excluded} of the ${runs.length} starts left the finite sides (inRegularRegime false) and are excluded from the invariant — outside that regime the claims can fail.`
      : "";
  if (!regular.length) {
    return (
      "None of these starting fractions kept every crossing between the corners, so there is no " +
      `regular run to compare. Try fractions nearer the A0 end of the last side. ${NO_GAME}`
    );
  }
  const first = regular[0];
  if (first.parity === "odd") {
    return (
      `Over the ${regular.length} regular start(s) on this ${first.n}-sided polygon (odd), the gap ` +
      `midpoints drift by at most ${sig(midpointDrift)} drawing units — they do not move, while ` +
      `the gap itself changes (${regular.map((r) => r.gap).join(", ")}). D returns to B0 in every ` +
      `regular run.${excludedText} ${NO_GAME}`
    );
  }
  return (
    `Over the ${regular.length} regular start(s) the ${first.n} sides are even, and the common ` +
    `gap thickness is ${first.gap} drawing units in every run (spread ${sig(thicknessSpread)}) — ` +
    `it depends only on the polygon, not on where B0 starts.${excludedText} ${NO_GAME}`
  );
}

export function actions(): GameActions {
  return {
    chain: {
      describe:
        "Run the real TrickyQuickie core once: n sides (3-20, default 5), the starting fraction coefM along the last side (0 at A0, 1 at A(n-1), alias t, default 0.6), optional allowInternalTouch, and optional custom vertices A as [x, y] points on the 480 x 400 board. It reports the first-lap B points, second-lap C points, final D, both circle radii, side lengths and the gaps BiCi, whether all gaps are equal, and how far D is from B0. Odd n retraces itself so D = B0 in the on-sides regime; even n gives one polygon-only thickness (t = 0, e.g. a square, also closes).",
      args: '{"n":5,"coefM":0.6}',
      run: (args) => {
        const C = core();
        const rawCoef = args.coefM !== undefined && args.coefM !== null ? args.coefM : args.t;
        const coefM = rawCoef === undefined || rawCoef === null ? C.DEFAULT_T : fraction(rawCoef, 'argument "coefM"');
        const { state, n, allowInternalTouch, customVertices } = buildState(C, args, coefM);
        const r = reading(C, state);
        return {
          n: r.n,
          parity: r.parity,
          coefM: state.coefM,
          allowInternalTouch,
          customVertices,
          board: C.VIEW,
          A: pts(state.A),
          sideLengths: r.sideLengths,
          b0: r.b0,
          firstRoundB: r.firstRoundB,
          secondRoundC: r.secondRoundC,
          d: r.d,
          radiiFirst: r.radiiFirst,
          radiiSecond: r.radiiSecond,
          valid: r.valid,
          inRegularRegime: r.inRegularRegime,
          gaps: r.gaps,
          gap: r.gap,
          gapSpread: r.gapSpread,
          equalGaps: r.equalGaps,
          dDistanceFromB0: r.dDistanceFromB0,
          returnsToStart: r.returnsToStart,
          midpoints: r.midpoints,
          result: r.result,
          note: chainNote(r),
        };
      },
    },

    slide_b0: {
      describe:
        "Slide the starting point B0 along the last side of one polygon (same n, A and allowInternalTouch arguments as chain; ts lists the fractions to try, each 0-1, default [0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8]) and rerun the core at each. For odd n it measures how far the gap midpoints drift across the runs that stay on the finite sides (they should not move at all); for even n it measures the spread of the common gap thickness (constant for a given polygon, whatever B0). Runs that leave the sides are flagged and excluded from the invariant.",
      args: '{"n":5,"ts":[0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8]}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error('arguments must be an object with optional n, ts, A and allowInternalTouch');
        }
        let ts = DEFAULT_TS;
        if (args.ts !== undefined && args.ts !== null) {
          if (!Array.isArray(args.ts) || args.ts.length === 0) {
            throw new Error('argument "ts" must be a non-empty array of fractions between 0 and 1');
          }
          if (args.ts.length > 20) {
            throw new Error(`argument "ts" may have at most 20 fractions, got ${args.ts.length}`);
          }
          ts = args.ts.map((t, i) => fraction(t, `argument "ts[${i}]"`));
        }
        const runs: Reading[] = [];
        const regularMidpoints: Pt[][] = [];
        for (const t of ts) {
          const { state } = buildState(C, args, t);
          const r = reading(C, state);
          runs.push(r);
          if (r.inRegularRegime && r.g.MP) regularMidpoints.push(r.g.MP);
        }
        const regular = runs.filter((r) => r.inRegularRegime);
        let midpointDrift: number | null = null;
        if (regularMidpoints.length > 1) {
          midpointDrift = 0;
          const ref = regularMidpoints[0];
          for (const mp of regularMidpoints.slice(1)) {
            for (let i = 0; i < ref.length; i++) {
              midpointDrift = Math.max(midpointDrift, C.dist(mp[i], ref[i]));
            }
          }
          midpointDrift = round(midpointDrift);
        }
        const thicknesses = regular.map((r) => r.gap).filter((v): v is number => v !== null);
        const thicknessSpread =
          thicknesses.length > 1 ? round(Math.max(...thicknesses) - Math.min(...thicknesses)) : null;
        const first = runs[0];
        return {
          n: first.n,
          parity: first.parity,
          allowInternalTouch: readAllowInternalTouch(args),
          fractions: ts,
          runs: runs.map((r) => ({
            coefM: round(r.coefM),
            valid: r.valid,
            inRegularRegime: r.inRegularRegime,
            gap: r.gap,
            gapSpread: r.gapSpread,
            equalGaps: r.equalGaps,
            dDistanceFromB0: r.dDistanceFromB0,
            returnsToStart: r.returnsToStart,
            midpoint0: r.midpoints ? pt(r.midpoints[0]) : null,
          })),
          regularRunCount: regular.length,
          midpointDrift,
          midpointsFixed: midpointDrift !== null ? midpointDrift <= TOL : null,
          midpoints: regularMidpoints.length ? pts(regularMidpoints[0]) : null,
          thickness: thicknesses.length ? thicknesses[0] : null,
          thicknessSpread,
          thicknessConstant: thicknessSpread !== null ? thicknessSpread <= TOL : null,
          note: slideNote(runs, regular, midpointDrift, thicknessSpread),
        };
      },
    },
  };
}

/**
 * Echo the saved position (n, A, coefM, options — exactly what the page puts
 * in Track.state), then rebuild it with the core and read the two laps back.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Tricky Quickie state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Tricky Quickie position must be an object with n, A, coefM and options");
  }
  const C = core();
  const n = readN(C, state);
  if (state.A === undefined || state.A === null) {
    throw new Error('saved Tricky Quickie position is missing "A", the polygon vertices');
  }
  const A = readVertices(state.A, n);
  const coefM = fraction(state.coefM, 'saved "coefM"');
  const rawOptions =
    state.options && typeof state.options === "object" && !Array.isArray(state.options)
      ? (state.options as Json)
      : ({} as Json);
  if (state.options !== undefined && state.options !== null && (typeof state.options !== "object" || Array.isArray(state.options))) {
    throw new Error('saved "options" must be an object of display flags');
  }
  const options: Opts = {
    names: Boolean(rawOptions.names),
    points: Boolean(rawOptions.points),
    restrictToSegment: Boolean(rawOptions.restrictToSegment),
    allowInternalTouch: Boolean(rawOptions.allowInternalTouch),
  };
  // Track.state does not save `touches`; display flags do not move points
  // (except allowInternalTouch, which the core's geometry reads).
  const rebuilt: State = { ...C.start({ n, t: coefM, options }), A: A as Pt[], options };
  const r = reading(C, rebuilt);
  return {
    n: r.n,
    A: pts(rebuilt.A),
    coefM: rebuilt.coefM,
    options,
    stateVersion,
    parity: r.parity,
    board: C.VIEW,
    sideLengths: r.sideLengths,
    b0: r.b0,
    firstRoundB: r.firstRoundB,
    secondRoundC: r.secondRoundC,
    d: r.d,
    valid: r.valid,
    inRegularRegime: r.inRegularRegime,
    gaps: r.gaps,
    gap: r.gap,
    gapSpread: r.gapSpread,
    equalGaps: r.equalGaps,
    dDistanceFromB0: r.dDistanceFromB0,
    returnsToStart: r.returnsToStart,
    midpoints: r.midpoints,
    result: r.result,
    note:
      "Track.state saved the polygon vertices A, the side count n, the starting fraction " +
      "coefM along the last side, and the display options; the core rebuilds both laps from " +
      `those. ${chainNote(r)}`,
  };
}
