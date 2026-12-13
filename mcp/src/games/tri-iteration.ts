/*
 * run_game_logic actions and saved-position reader for Tri Iterations.
 *
 * Everything is computed with the game's real core
 * (tri-iteration/tri-iteration-core.js, copied into src/generated/cores/ at
 * build time as cores["tri-iteration"]). A point jumps half way toward A,
 * then B, then C, over and over. One whole lap sends P to
 * (P + A + 2B + 4C)/8, a contraction by 1/8 whose fixed point is
 * (A + 2B + 4C)/7; cycling the corners gives the three resting points of the
 * limit triangle, an affine copy of ABC with exactly 1/7 of its area. The
 * page's write-up has two slips, both corrected here: it writes
 * f(P) = (P + D)/8 with D = (A + 2B + 4C)/8 (D is A + 2B + 4C, no division by
 * 8), and it sums the laps as (1 + 1/2 + ... + 1/2^(m-n))*2^-n although each
 * lap is 1/8 of the previous, so the true sum is (1/7)(8^-n - 8^-m); its
 * answer Q = (A + 2B + 4C)/7 and its Cauchy conclusion are right either way.
 * Coordinates are the page's board units: x to the right, y downwards,
 * canvas 460 x 300. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface TriState {
  width: number;
  height: number;
  vertices: Pt[];
  iterates: Pt[] | null;
  which: number;
  count: number;
  running: boolean;
  hint: boolean;
  selected: number | null;
}

/* Only the exports the real core returns (see the end of tri-iteration-core.js). */
interface TriIterationCoreType {
  W: number;
  H: number;
  TRIM: number;
  DELAY: number;
  NAMES: string[];
  vertex(w: number, h: number, i: number): Pt;
  start(options?: { width?: number; height?: number }): TriState;
  setHint(s: TriState, on: unknown): TriState;
  eligible(s: TriState, p: Pt | null): boolean;
  press(s: TriState, i: number): TriState;
  move(s: TriState, i: number, p: Pt): TriState;
  drag(s: TriState, p: Pt | null): TriState;
  release(s: TriState, p: Pt | null): TriState;
  step(s: TriState): TriState;
  advance(s: TriState, k: number): TriState;
  reset(s: TriState): TriState;
  lap(s: TriState, p: Pt): Pt;
  limitPoint(s: TriState, i: number): Pt;
  cycle(s: TriState): Pt[];
  cevianFoot(s: TriState, i: number): Pt;
  hintSegments(s: TriState): { from: Pt; to: Pt }[];
  fanSegments(s: TriState): { from: Pt; to: Pt }[];
  delay(s: TriState): number;
  position(s: TriState): Json;
  describe(s: TriState): string;
  result(s: TriState): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): TriIterationCoreType => {
  const entry = (cores as unknown as Record<string, { TriIterationCore: TriIterationCoreType } | undefined>)["tri-iteration"];
  if (!entry?.TriIterationCore) {
    throw new Error(
      'the generated cores have no "tri-iteration" entry yet: add ' +
      '"tri-iteration/tri-iteration-core.js": ["TriIterationCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.TriIterationCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const roundPt = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const lastPoint = (s: TriState): Pt | null =>
  s.iterates && s.iterates.length ? s.iterates[s.iterates.length - 1] : null;

const NOTE =
  "Board units: x to the right, y downwards, canvas 460 x 300. Each jump moves the point half way from where it is " +
  "toward the next corner, cycling A, B, C. One whole lap is a contraction by 1/8, so every start settles onto the same " +
  "3-cycle; cycle[i] is the resting point just before the walk heads for vertex i (0-based: A, B, C), and each hint " +
  "cevian from a vertex passes through one of them. The limit triangle is an affine copy of ABC with 1/7 of its area.";

const triangleArea = (p: Pt[]): number =>
  Math.abs((p[1].x - p[0].x) * (p[2].y - p[0].y) - (p[2].x - p[0].x) * (p[1].y - p[0].y)) / 2;

/** The factor one whole lap shrinks every distance by, measured on the core's own lap map. */
function lapContraction(C: TriIterationCoreType, s: TriState): number {
  const p = { x: 0, y: 0 };
  const q = { x: 8, y: 0 };
  const lp = C.lap(s, p);
  const lq = C.lap(s, q);
  return Math.hypot(lq.x - lp.x, lq.y - lp.y) / 8;
}

/** What the core says about a triangle: resting points, area ratio, contraction and the next jump. */
function summary(C: TriIterationCoreType, s: TriState): Json {
  const cycle = C.cycle(s);
  const big = triangleArea(s.vertices);
  const small = triangleArea(cycle);
  const ratio = big > 0 ? small / big : null;
  const last = lastPoint(s);
  const next = last ? lastPoint(C.step(s)) : null;
  const resting = C.limitPoint(s, s.which);
  return {
    cycle: cycle.map(roundPt),
    areaABC: r3(big),
    areaCycle: r3(small),
    areaRatio: ratio === null ? null : r6(ratio),
    areaRatioIsOneSeventh: ratio === null ? null : Math.abs(ratio - 1 / 7) < 1e-9,
    lapContraction: r6(lapContraction(C, s)),
    nextPoint: next ? roundPt(next) : null,
    nextRestingPoint: roundPt(resting),
    distanceToNextRestingPoint: last ? r6(Math.hypot(last.x - resting.x, last.y - resting.y)) : null,
  };
}

const pair = (v: unknown, what: string): Pt => {
  if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
    throw new Error(`${what} must be a pair of finite numbers, got ${JSON.stringify(v)}`);
  }
  return { x: v[0] as number, y: v[1] as number };
};

const intArg = (args: Json, key: string, min: number, max: number, fallback: number): number => {
  const v = num(args, key, fallback);
  if (!Number.isInteger(v) || v < min || v > max) {
    throw new Error(`argument "${key}" must be a whole number from ${min} to ${max}, got ${JSON.stringify(args[key])}`);
  }
  return v;
};

/** The page's opening triangle, with optional dragged corners. */
function stateFrom(C: TriIterationCoreType, args: Json): TriState {
  const s = C.start();
  const raw = args["vertices"];
  if (raw === undefined || raw === null) return s;
  if (!Array.isArray(raw) || raw.length !== 3) {
    throw new Error(`argument "vertices" must be 3 [x, y] pairs in the order A, B, C, got ${JSON.stringify(raw)}`);
  }
  return { ...s, vertices: raw.map((v, i) => pair(v, `vertices[${i}]`)) };
}

export function actions(): GameActions {
  return {
    cycle_points: {
      describe:
        "The three resting points of the walk for a triangle, one just before each jump toward A, B or C, from the core's own limit formula. Give `vertices` as three [x, y] pairs in the order A, B, C (default: the equilateral triangle the page starts with). Returns the resting points, the limit triangle's area as a fraction of ABC's (1/7), the factor one whole lap shrinks every distance by (1/8), and the cevian feet the hint draws.",
      args: '{ "vertices": [[181, 64], [330, 150], [181, 236]] }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        return {
          vertices: s.vertices.map(roundPt),
          ...summary(C, s),
          cevianFeet: [0, 1, 2].map((i) => roundPt(C.cevianFoot(s, i))),
          hintSegments: C.hintSegments(s).map((seg) => ({ from: roundPt(seg.from), to: roundPt(seg.to) })),
          stepDelayMs: C.delay(s),
          note: NOTE,
        };
      },
    },

    walk_steps: {
      describe:
        "Start the jumping point at board x, y and take `steps` jumps toward A, B, C in turn (default 9, at most 60), using the core's own step. Returns every jump (the corner it headed for and where it landed), then how far the last point is from the resting point it is approaching.",
      args: '{ "x": 120, "y": 150, "steps": 9, "vertices": [[181, 64], [330, 150], [181, 236]] }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        const x = num(args, "x");
        const y = num(args, "y");
        const steps = intArg(args, "steps", 1, 60, 9);
        const started = C.release(s, { x, y });
        if (!started.iterates) {
          throw new Error(
            `the point (${x}, ${y}) cannot start the walk: the applet needs x > 2, x < ${C.W}, y > 0 and y < ${C.H - 2}`,
          );
        }
        let w = started;
        const trail: Json[] = [];
        for (let k = 0; k < steps; k++) {
          const toward = w.which;
          w = C.step(w);
          const p = lastPoint(w) as Pt;
          trail.push({ step: w.count, toward: C.NAMES[toward], point: roundPt(p) });
        }
        const p = lastPoint(w) as Pt;
        const resting = C.limitPoint(w, w.which);
        return {
          from: { x, y },
          steps,
          vertices: w.vertices.map(roundPt),
          trail,
          point: roundPt(p),
          which: w.which,
          headingFor: C.NAMES[w.which],
          count: w.count,
          nextRestingPoint: roundPt(resting),
          distanceToNextRestingPoint: r6(Math.hypot(p.x - resting.x, p.y - resting.y)),
          lapContraction: r6(lapContraction(C, w)),
          note: NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tri Iterations state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tri Iterations position must be an object");
  const C = core();
  const bad: (why: string) => never = (why) => {
    throw new Error(`saved Tri Iterations position: ${why}`);
  };
  const savedPt = (v: unknown, what: string): Pt => {
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`"${what}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };
  const bool = (v: unknown, what: string): boolean => {
    if (typeof v !== "boolean") bad(`"${what}" must be true or false, got ${JSON.stringify(v)}`);
    return v;
  };
  const whole = (v: unknown, min: number, max: number, what: string): number => {
    if (!finite(v) || !Number.isInteger(v) || v < min || v > max) {
      bad(`"${what}" must be a whole number from ${min} to ${max}, got ${JSON.stringify(v)}`);
    }
    return v;
  };

  const A = savedPt(state.A, "A");
  const B = savedPt(state.B, "B");
  const C3 = savedPt(state.C, "C");
  const hint = bool(state.hint, "hint");
  const which = whole(state.which, 0, 2, "which");
  const count = whole(state.count, 0, Number.MAX_SAFE_INTEGER, "count");
  const running = state.running === undefined ? false : bool(state.running, "running");
  const point = state.point === null || state.point === undefined ? null : savedPt(state.point, "point");
  let trail: Pt[] | null = null;
  if (state.trail !== null && state.trail !== undefined) {
    if (!Array.isArray(state.trail)) {
      bad(`"trail" must be null or an array of points, got ${JSON.stringify(state.trail)}`);
    }
    trail = (state.trail as unknown[]).map((v, i) => savedPt(v, `trail[${i}]`));
  }
  const iterates: Pt[] | null = trail && trail.length ? trail.map((p) => ({ ...p })) : point ? [{ ...point }] : null;

  const s: TriState = {
    width: C.W,
    height: C.H,
    vertices: [A, B, C3],
    iterates,
    which,
    count,
    running,
    hint,
    selected: null,
  };
  return {
    valid: true,
    A: roundPt(A),
    B: roundPt(B),
    C: roundPt(C3),
    hint,
    which,
    count,
    running,
    point: point ? roundPt(point) : null,
    trail: trail ? trail.map(roundPt) : null,
    ...summary(C, s),
    stepDelayMs: C.delay(s),
    status: C.describe(s),
    result: C.result(s),
    finished: null,
    note:
      "This is an illustration with no win or loss, so result and finished stay null. distanceToNextRestingPoint " +
      "compares the last saved point with the core's resting spot just before the next corner. " + NOTE,
  };
}
