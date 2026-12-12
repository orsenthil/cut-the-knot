/*
 * run_game_logic actions and saved-position reader for NGon Iterations.
 *
 * Everything is computed with the game's real core
 * (n-gon-iterations/n-gon-iterations-core.js, copied into src/generated/cores/
 * at build time as cores["n-gon-iterations"]). A point walks toward the
 * corners of a polygon in turn, each step a fraction rn/(rn+rd) of the way, so
 * one whole lap is a contraction with factor (rd/(rn+rd))^n and every starting
 * point is drawn onto the same N-cycle. The resting spot just before the walk
 * heads for corner i is limitPoint(s, i), a weighted mean of the corners, and
 * the page's hint line from corner i passes through it. Coordinates are the
 * page's board units: x to the right, y downwards, canvas 460 x 300. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface NGonState {
  width: number;
  height: number;
  n: number;
  rn: number;
  rd: number;
  hint: boolean;
  vertices: Pt[];
  iterates: Pt[] | null;
  which: number;
  count: number;
  running: boolean;
  skipUp: boolean;
}

interface Range { min: number; max: number; }

interface NGonIterationsCoreType {
  W: number;
  H: number;
  N: Range & { def: number };
  RATE: Range & { def: number };
  TRAIL: number;
  DELAY: number;
  LABELS: { n: string; rate: string; sep: string; hint: string };
  limit(value: unknown, range: Range, fallback: number): number;
  vertex(w: number, h: number, n: number, i: number): Pt;
  initialVertices(w: number, h: number, n: number): Pt[];
  start(options?: { width?: number; height?: number; n?: number; rn?: number; rd?: number }): NGonState;
  setOption(s: NGonState, key: string, value: unknown): NGonState;
  setHint(s: NGonState, on: unknown): NGonState;
  selectVertex(s: NGonState, i: number): NGonState;
  moveVertex(s: NGonState, i: number, p: Pt): NGonState;
  begin(s: NGonState, p: Pt | null): NGonState;
  reset(s: NGonState): NGonState;
  pause(s: NGonState): NGonState;
  resume(s: NGonState): NGonState;
  release(s: NGonState): NGonState;
  eligible(s: NGonState, p: Pt | null): boolean;
  step(s: NGonState): NGonState;
  advance(s: NGonState, k: number): NGonState;
  alpha(s: NGonState): number;
  sigma(s: NGonState): number;
  hintPoint(s: NGonState, i: number): Pt;
  limitPoint(s: NGonState, i: number): Pt;
  delay(s: NGonState): number;
  position(s: NGonState): Json;
  describe(s: NGonState): string;
  result(s: NGonState): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): NGonIterationsCoreType => {
  const entry = (cores as unknown as Record<string, { NGonIterationsCore: NGonIterationsCoreType } | undefined>)["n-gon-iterations"];
  if (!entry?.NGonIterationsCore) {
    throw new Error(
      'the generated cores have no "n-gon-iterations" entry yet: add ' +
      '"n-gon-iterations/n-gon-iterations-core.js": ["NGonIterationsCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.NGonIterationsCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const roundPt = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });

const NOTE =
  "Board units: x to the right, y downwards, canvas 460 x 300. Each step moves the point a fraction rn/(rn+rd) of the way " +
  "from where it is toward the next corner, cycling through the corners in order. One whole lap is a contraction with factor " +
  "(rd/(rn+rd))^n = (1/alpha)^n, so every start settles onto the same N-cycle; restingPoints[i] is the limiting spot just before " +
  "the walk heads for corner i (0-based), and the hint line drawn from corner i passes through it.";

const inRange = (v: number, range: Range): boolean => Number.isInteger(v) && v >= range.min && v <= range.max;

const intArg = (args: Json, key: string, range: Range, fallback: number): number => {
  const v = num(args, key, fallback);
  if (!inRange(v, range)) {
    throw new Error(`argument "${key}" must be a whole number from ${range.min} to ${range.max}, got ${JSON.stringify(args[key])}`);
  }
  return v;
};

const pair = (v: unknown, what: string): Pt => {
  if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
    throw new Error(`${what} must be a pair of finite numbers, got ${JSON.stringify(v)}`);
  }
  return { x: v[0] as number, y: v[1] as number };
};

/** The page's opening state for n, rn and rd, with optional dragged corners. */
function stateFrom(C: NGonIterationsCoreType, args: Json): NGonState {
  const n = intArg(args, "n", C.N, C.N.def);
  const rn = intArg(args, "rn", C.RATE, C.RATE.def);
  const rd = intArg(args, "rd", C.RATE, C.RATE.def);
  const s = C.start({ n, rn, rd });
  const raw = args["vertices"];
  if (raw === undefined || raw === null) return s;
  if (!Array.isArray(raw) || raw.length !== n) {
    throw new Error(`argument "vertices" must be ${n} [x, y] pairs, got ${JSON.stringify(raw)}`);
  }
  return { ...s, vertices: raw.map((v, i) => pair(v, `vertices[${i}]`)) };
}

export function actions(): GameActions {
  return {
    cycle_points: {
      describe:
        "The N resting points of the walk, one just before each corner, for a polygon with `n` corners and ratio `rn:rd`. Optionally give `vertices` as n [x, y] pairs (default: the regular n-gon the page starts with). Returns the resting points, the hint points the page draws when Show hint is ticked, and the factor by which one lap shrinks every distance.",
      args: '{ "n": 3, "rn": 1, "rd": 1 }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        const a = C.alpha(s);
        return {
          n: s.n,
          ratio: `${s.rn}:${s.rd}`,
          vertices: s.vertices.map(roundPt),
          alpha: r6(a),
          sigma: r6(C.sigma(s)),
          lapContraction: r6(Math.pow(1 / a, s.n)),
          restingPoints: Array.from({ length: s.n }, (_, i) => roundPt(C.limitPoint(s, i))),
          hintPoints: Array.from({ length: s.n }, (_, i) => roundPt(C.hintPoint(s, i))),
          stepDelayMs: C.delay(s),
          note: NOTE,
        };
      },
    },

    walk_steps: {
      describe:
        "Start the walking point at board x, y and take `steps` steps toward the corners in turn (default 7, at most 100), using the core's own step. Returns every step (the corner it headed for and where it landed), then how far the last point is from the resting point it is approaching.",
      args: '{ "n": 3, "rn": 1, "rd": 1, "x": 120, "y": 150, "steps": 7 }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        const x = num(args, "x");
        const y = num(args, "y");
        const steps = intArg(args, "steps", { min: 1, max: 100 }, 7);
        const started = C.begin(s, { x, y });
        if (started === s || !started.iterates) {
          throw new Error(
            `the point (${x}, ${y}) cannot start the walk: the applet needs x > 2, x < ${C.W}, y > 0 and y < ${C.H - 2}`,
          );
        }
        let w = started;
        const trail: Json[] = [];
        for (let k = 0; k < steps; k++) {
          const towardCorner = w.which + 1;
          w = C.step(w);
          const points = w.iterates as Pt[];
          trail.push({ step: w.count, towardCorner, point: roundPt(points[points.length - 1]) });
        }
        const p = (w.iterates as Pt[])[(w.iterates as Pt[]).length - 1];
        const resting = C.limitPoint(w, w.which);
        return {
          n: w.n,
          ratio: `${w.rn}:${w.rd}`,
          from: { x, y },
          steps,
          trail,
          point: roundPt(p),
          which: w.which,
          headingForCorner: w.which + 1,
          count: w.count,
          nextRestingPoint: roundPt(resting),
          distanceToNextRestingPoint: r6(Math.hypot(p.x - resting.x, p.y - resting.y)),
          note: NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported NGon Iterations state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved NGon Iterations position must be an object");
  const C = core();
  const bad: (why: string) => never = (why) => {
    throw new Error(`saved NGon Iterations position: ${why}`);
  };
  const whole = (v: unknown, range: Range, what: string): number => {
    if (!finite(v) || !inRange(v, range)) {
      bad(`"${what}" must be a whole number from ${range.min} to ${range.max}, got ${JSON.stringify(v)}`);
    }
    return v;
  };
  const bool = (v: unknown, what: string): boolean => {
    if (typeof v !== "boolean") bad(`"${what}" must be true or false, got ${JSON.stringify(v)}`);
    return v;
  };
  const savedPt = (v: unknown, what: string): Pt => {
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`"${what}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };

  const n = whole(state.n, C.N, "n");
  const rn = whole(state.rn, C.RATE, "rn");
  const rd = whole(state.rd, C.RATE, "rd");
  const which = whole(state.which, { min: 0, max: n - 1 }, "which");
  const count = whole(state.count, { min: 0, max: Number.MAX_SAFE_INTEGER }, "count");
  const hint = bool(state.hint, "hint");
  const running = bool(state.running, "running");
  const raw = state.vertices;
  if (!Array.isArray(raw) || raw.length !== n) {
    bad(`"vertices" must be an array of ${n} points, got ${JSON.stringify(raw)}`);
  }
  const vertices = (raw as unknown[]).map((v, i) => savedPt(v, `vertices[${i}]`));
  const point = state.point === null || state.point === undefined ? null : savedPt(state.point, "point");

  const s: NGonState = {
    width: C.W,
    height: C.H,
    n,
    rn,
    rd,
    hint,
    vertices,
    iterates: point ? [{ ...point }] : null,
    which,
    count,
    running,
    skipUp: false,
  };
  const a = C.alpha(s);
  const next = C.limitPoint(s, which);
  return {
    valid: true,
    n,
    rn,
    rd,
    ratio: `${rn}:${rd}`,
    hint,
    vertices: vertices.map(roundPt),
    which,
    headingForCorner: which + 1,
    count,
    running,
    point: point ? roundPt(point) : null,
    restingPoints: Array.from({ length: n }, (_, i) => roundPt(C.limitPoint(s, i))),
    nextRestingPoint: roundPt(next),
    distanceToNextRestingPoint: point ? r6(Math.hypot(point.x - next.x, point.y - next.y)) : null,
    hintPoints: hint ? Array.from({ length: n }, (_, i) => roundPt(C.hintPoint(s, i))) : [],
    alpha: r6(a),
    sigma: r6(C.sigma(s)),
    lapContraction: r6(Math.pow(1 / a, n)),
    stepDelayMs: C.delay(s),
    status: C.describe(s),
    result: C.result(s),
    finished: null,
    note:
      "This is an exploration with no win or loss, so result and finished stay null. " +
      "distanceToNextRestingPoint compares the saved point with the core's resting spot just before the next corner. " + NOTE,
  };
}
