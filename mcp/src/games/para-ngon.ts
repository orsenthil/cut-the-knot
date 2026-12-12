/*
 * run_game_logic actions and saved-position reader for Para Ngon.
 *
 * A polygon P has N corners; for each corner the core averages the N/2
 * corners in a row centred on it, giving the balance-point polygon Q (the
 * page's blue polygon). Sliding that window one corner along cancels every
 * shared term, so Q(i+1) - Q(i) = (P(i+N/2) - P(i))/(N/2), and half a turn
 * later the same vector returns negated: every side of Q is matched by the
 * side opposite it, parallel and equal (Q is a paragon). Adding the two
 * equations instead gives Q(i) + Q(i+N/2) = 2G, so each long diagonal of Q
 * is bisected at the common centroid G. Both facts need N even; the applet's
 * spinner wrap-around is off by one and can still reach odd N, where the
 * core reports no opposite side. Everything below is computed with the real
 * core (para-ngon/para-ngon-core.js, copied into src/generated/cores/ at
 * build time as cores["para-ngon"]). See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface State { n: number; points: Pt[]; cycle: number; hint: boolean; }
interface Claims { nEven: boolean; paragon: boolean; diagonalsMeet: boolean; sideFormula: boolean; }

interface ParaNgonCoreType {
  LIMITS: { min: number; max: number; step: number; initial: number };
  halfCount(n: number): number;
  windowIndices(n: number, i: number): number[];
  centroid(points: Pt[]): Pt;
  barycenters(points: Pt[]): Pt[];
  start(options?: { n?: number; width?: number; height?: number; random?: () => number }): State;
  stepN(n: number, up: boolean): number;
  nextCycle(n: number, cycle: number): number;
  cycleWindow(n: number, cycle: number): number[];
  hintPairs(n: number): number[][];
  sideVector(points: Pt[], i: number): Pt;
  paragonGap(points: Pt[]): number;
  isParagon(points: Pt[]): boolean;
  diagonalSpread(points: Pt[]): number;
  sideFormulaError(points: Pt[]): number;
  claims(state: { n: number; points: Pt[] }): Claims;
  result(state?: State): null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): ParaNgonCoreType => {
  const entry = (cores as unknown as Record<string, { ParaNgonCore: ParaNgonCoreType } | undefined>)["para-ngon"];
  if (!entry?.ParaNgonCore) {
    throw new Error(
      'the generated cores have no "para-ngon" entry yet: add ' +
      '"para-ngon/para-ngon-core.js": ["ParaNgonCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.ParaNgonCore;
};

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null => (Number.isFinite(v) ? Number(v.toExponential(3)) : null);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const PARAGON_NOTE =
  "Board units: x to the right, y downwards, canvas 400 x 300. Qi is the average of the N/2 corners in the window " +
  "centred on Pi, so Q0..Q(N-1) is the blue polygon. For even N the page's theorem says Q is a paragon: each side and " +
  "the side half a turn away are parallel and equal. paragonGap is the core's largest mismatch over all pairs (the " +
  "length of the two opposite side vectors added), diagonalSpread is the largest distance of Qi + Qi+N/2 from 2G, and " +
  "isParagon / claims apply the core's tolerance of 1e-9 times the picture's span. For odd N there is no opposite side: " +
  "both measures are Infinity, shown as null, and isParagon is false.";

const CYCLE_NOTE =
  "Cycle runs 0, 1, ..., N and wraps back to 0. At step k > 0 the page highlights the N/2 corners averaged into Q(k-1), " +
  "and Hint draws the chords joining each corner to the one half a turn away. The spinner's wrap-around is the " +
  "applet's own off-by-one, which is why an odd N can appear even though the paragon theorem needs N even.";

const POSITION_NOTE =
  "Track.state saves n, the n corners, the Cycle step and the Hint flag. The core rebuilds the balance-point polygon " +
  "Q from those corners and re-measures the paragon and centroid claims; an odd n has no opposite sides, so those " +
  "measures are null. There is nothing to win or lose, so result and finished are null.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function readPoint(v: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function intArg(args: Json, key: string, fallback: number, min: number, max: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be an integer between ${min} and ${max}, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** The polygon an action works on: n corners, or the core's opening picture. */
function polygonArg(C: ParaNgonCoreType, args: Json): { n: number; points: Pt[] } {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const raw = args["points"];
  if (raw === undefined || raw === null) {
    const n = intArg(args, "n", C.LIMITS.initial, C.LIMITS.min, C.LIMITS.max);
    let seed = 0;
    const random = (): number => (seed = (seed + 0.6180339887498949) % 1);
    const s = C.start({ n, random });
    return { n: s.n, points: s.points };
  }
  if (!Array.isArray(raw)) throw new Error(`argument "points" must be an array of points, got ${JSON.stringify(raw)}`);
  const points = raw.map((v, i) => readPoint(v, `points[${i}]`));
  if (points.length < C.LIMITS.min || points.length > C.LIMITS.max) {
    throw new Error(`argument "points" must have ${C.LIMITS.min} to ${C.LIMITS.max} corners, got ${points.length}`);
  }
  if (args["n"] !== undefined && args["n"] !== null && Number(args["n"]) !== points.length) {
    throw new Error(`argument "n" is ${JSON.stringify(args["n"])} but "points" has ${points.length} corners`);
  }
  return { n: points.length, points };
}

/** Each side of Q against the side half a turn away, measured by the core. */
function oppositeSides(C: ParaNgonCoreType, Q: Pt[]): Json[] {
  const n = Q.length;
  const half = Math.floor(n / 2);
  return Array.from({ length: half }, (_, i) => {
    const a = C.sideVector(Q, i);
    const b = C.sideVector(Q, i + half);
    const sum = { x: a.x + b.x, y: a.y + b.y };
    return {
      side: `Q${i}->Q${(i + 1) % n}`,
      opposite: `Q${i + half}->Q${(i + half + 1) % n}`,
      vector: pt(a),
      oppositeVector: pt(b),
      summed: pt(sum),
      lengths: [r6(Math.hypot(a.x, a.y)), r6(Math.hypot(b.x, b.y))],
      mismatch: r6(Math.hypot(sum.x, sum.y)),
    };
  });
}

/** What the core says about one position. */
function summary(C: ParaNgonCoreType, s: State): Json {
  const Q = C.barycenters(s.points);
  return {
    n: s.n,
    nEven: s.n % 2 === 0,
    Q: Q.map(pt),
    centroid: pt(C.centroid(s.points)),
    oppositeSides: s.n % 2 === 0 ? oppositeSides(C, Q) : null,
    paragonGap: sig(C.paragonGap(Q)),
    isParagon: C.isParagon(Q),
    diagonalSpread: sig(C.diagonalSpread(s.points)),
    sideFormulaError: sig(C.sideFormulaError(s.points)),
    claims: C.claims(s),
  };
}

export function actions(): GameActions {
  return {
    paragon: {
      describe:
        "Average half the corners of a polygon, in a row and centred on each corner, to get its balance-point polygon Q. The core checks every side of Q against the side half a turn away, which should be parallel and equal, and reports Q, each pair's vectors, lengths and mismatch, whether Q is a paragon, how far the long diagonals are from meeting at the centroid, and the sliding-window identity residual. Give `points` as [x, y] or { x, y } corners (4 to 20), or only `n` for the core's opening polygon.",
      args: '{"n":6,"points":[[80,60],[200,40],[280,120],[220,220],[100,240],[40,160]]}',
      run: (args) => {
        const C = core();
        const { n, points } = polygonArg(C, args);
        const s: State = { n, points, cycle: 0, hint: false };
        return { ...summary(C, s), note: PARAGON_NOTE };
      },
    },

    cycle: {
      describe:
        "Step the Cycle button once on an N-corner polygon: the core wraps 0, 1, ..., N back to 0, lists the N/2 corners highlighted at the new step (the half whose balance point is drawn), the opposite pairs Hint joins, and where one press of the spinner would take N. `n` is 4 to 20 and `cycle` is 0 to n.",
      args: '{"n":6,"cycle":0}',
      run: (args) => {
        const C = core();
        const n = intArg(args, "n", C.LIMITS.initial, C.LIMITS.min, C.LIMITS.max);
        const cycle = intArg(args, "cycle", 0, 0, n);
        const next = C.nextCycle(n, cycle);
        return {
          n,
          cycle,
          nextCycle: next,
          halfCount: C.halfCount(n),
          highlighted: C.cycleWindow(n, next),
          windowCentredOnCornerZero: C.windowIndices(n, 0),
          hintPairs: C.hintPairs(n),
          spinnerUpFromN: C.stepN(n, true),
          spinnerDownFromN: C.stepN(n, false),
          limits: C.LIMITS,
          note: CYCLE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Para Ngon state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Para Ngon position must be an object");
  const C = core();
  const bad: (why: string) => never = (why) => {
    throw new Error(`saved Para Ngon position: ${why}`);
  };
  const n = state["n"];
  if (typeof n !== "number" || !Number.isInteger(n) || n < C.LIMITS.min || n > C.LIMITS.max) {
    bad(`"n" must be an integer from ${C.LIMITS.min} to ${C.LIMITS.max}, got ${JSON.stringify(state["n"])}`);
  }
  const raw = state["points"];
  if (!Array.isArray(raw) || raw.length !== n) {
    bad(`"points" must be an array of ${n} points, got ${Array.isArray(raw) ? `${raw.length} entries` : JSON.stringify(raw)}`);
  }
  const points: Pt[] = raw.map((v, i) => {
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) bad(`points[${i}] must be a point with finite x and y, got ${JSON.stringify(v)}`);
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  });
  const cycle = state["cycle"];
  if (typeof cycle !== "number" || !Number.isInteger(cycle) || cycle < 0 || cycle > n) {
    bad(`"cycle" must be an integer from 0 to ${n}, got ${JSON.stringify(state["cycle"])}`);
  }
  const hint = state["hint"];
  if (typeof hint !== "boolean") bad(`"hint" must be true or false, got ${JSON.stringify(state["hint"])}`);
  const s: State = { n, points, cycle, hint };
  return {
    valid: true,
    stateVersion,
    n,
    points: points.map(pt),
    cycle,
    hint,
    ...summary(C, s),
    cycleWindow: C.cycleWindow(n, cycle),
    hintPairs: C.hintPairs(n),
    result: C.result(s),
    finished: null,
    note: POSITION_NOTE,
  };
}
