/*
 * run_game_logic actions and saved-position reader for Poly Star.
 *
 * The real core is poly-star/poly-star-core.js, copied into
 * src/generated/cores/ at build time. Its start/clampOptions and basePoints
 * build the {n/d} star, cycles and distinct count the overlapping copies,
 * twistedPoints/advance make the applet's 8n-step alternating slide,
 * starPattern reads the step around the circle in index order, and drag uses
 * the applet's unsigned angle from the dragged dot. Every number below comes
 * from that core (or from arithmetic on its own points). See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type State = {
  n: number;
  d: number;
  manual: boolean;
  running: boolean;
  step: number;
  selected: number | null;
  points: Point[];
  explored: boolean;
  changes: number;
};
type Core = {
  TAU: number; WIDTH: number; HEIGHT: number; CX: number; CY: number; RADIUS: number;
  MIN_N: number; MAX_N: number; MIN_D: number; DEFAULT_N: number; DEFAULT_D: number;
  K: number; HIT_RADIUS: number;
  clampOptions(n: number, d: number): { n: number; d: number; maxD: number };
  onCircle(angle: number): Point;
  basePoints(n: number, d: number): Point[];
  twistedPoints(n: number, d: number, k: number): Point[];
  manualPoints(n: number, d: number, selected: number, t: number): Point[];
  computeAngle(a: Point, b: Point, c: Point): number | null;
  eligible(p: Point): boolean;
  isHit(point: Point, p: Point): boolean;
  start(options?: Json): State;
  setOptions(s: State, options?: Json): State;
  reset(s: State): State;
  setManual(s: State, manual: boolean): State;
  go(s: State): State | null;
  stop(s: State): State;
  advance(s: State): State;
  drag(s: State, index: number, pointer: Point): State | null;
  cycles(n: number, d: number): { count: number; length: number };
  starPattern(points: Point[]): number[];
  distinct(points: Point[]): number;
  result(s: State): string | null;
};

const core = (): Core => cores["poly-star"].PolyStarCore as unknown as Core;

const round = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Point): Point => ({ x: round(p.x), y: round(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const close = (p: Point, q: Point): boolean => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6;

const PATTERN_NOTE =
  "The core's cycles(n,d) gives gcd(n,d) overlapping copies of an n/gcd(n,d)-gon, and distinct(points) counts physical places. starPattern reads how far index order jumps between neighbours around the circle: a regular {n/q} gives the same q at every vertex. At the untouched start of an overlapping star, dots a full turn apart can sort as neighbours through atan2 rounding, so a few entries may differ even though the copies are regular; cycles and distinct are the reliable overlap readings there.";
const TWIST_NOTE =
  "At step k the applet puts dot i at angle d*2*pi*i/n plus k*2*pi/(8*n) for odd i and minus it for even i (UpdatePoints). The sweep uses those same core points: a window is reported only when every index-order jump is one constant q and all n dots are in distinct places. For {14/2} the first such window starts at step 25 with q = 9, which draws the same edges as {14/5} traversed backwards; the first pairing is at step 8, and step 8*n returns every dot to its start.";
const FAMILY_NOTE =
  "For n = 2p with p an odd prime, the sweep finds the new single star at step p+2, coprime to n, exactly as the page claims. For multiples of four the page's 'halfway' remark is not an exact new star: the core finds no constant index-order step anywhere in the sweep, but at step 8 the dots sit in only n/4 distinct places. Both statements are measured from twistedPoints, not assumed.";
const DRAG_NOTE =
  "With 'Drag manually' on, the applet measures an unsigned angle from the dragged dot's own starting place and adds it to that dot's parity class while subtracting it from the other. The core reports that angle, each vertex's signed turn, and whether the resulting picture matches its manualPoints formula; dragging a dot of the other parity turns the two classes the opposite way.";
const POSITION_NOTE =
  "Track.state saves n, d, the manual/running/step/selected controls and the actual vertex coordinates. The core reads overlaps, the index-order pattern, the star's perimeter and its circle residual from those saved coordinates, so a twisted or dragged picture is measured as drawn, not rebuilt at its starting shape.";

function readPoint(v: unknown, label: string): Point {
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
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string, fallback?: Point): Point {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  return readPoint(v, `argument "${key}"`);
}

function intArg(args: Json, key: string, fallback: number): number {
  const v = num(args, key, fallback);
  if (!Number.isInteger(v)) throw new Error(`argument "${key}" must be an integer, got ${JSON.stringify(args[key])}`);
  return v;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

/** The applet's own option bounds: n in 3..34 and d in 1..n-1. */
function starOptions(C: Core, args: Json): { n: number; d: number } {
  const n = intArg(args, "n", C.DEFAULT_N);
  const d = intArg(args, "d", C.DEFAULT_D);
  const safe = C.clampOptions(n, d);
  if (safe.n !== n || safe.d !== d) {
    throw new Error(`n must be ${C.MIN_N}..${C.MAX_N} and d must be 1..n-1, got n=${n}, d=${d}`);
  }
  return { n, d };
}

/** A real core state: omitted controls keep the applet's opening values. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const { n, d } = starOptions(C, args);
  const s = C.start({ n, d });
  s.manual = boolArg(args, "manual", s.manual);
  s.running = boolArg(args, "running", s.running);
  s.step = intArg(args, "step", s.step);
  if (s.step < 0) throw new Error(`argument "step" must be non-negative, got ${s.step}`);
  const selected = args.selected;
  if (selected !== undefined && selected !== null) {
    const i = intArg(args, "selected", 0);
    if (i < 0 || i >= n) throw new Error(`argument "selected" must be null or 0..${n - 1}, got ${i}`);
    s.selected = i;
  } else {
    s.selected = null;
  }
  if (args.points !== undefined && args.points !== null) {
    if (!Array.isArray(args.points) || args.points.length !== n) {
      throw new Error(`argument "points" must have ${n} vertices, got ${JSON.stringify(args.points)}`);
    }
    s.points = args.points.map((p, i) => readPoint(p, `points[${i}]`));
  }
  s.explored = boolArg(args, "explored", s.explored);
  s.changes = intArg(args, "changes", s.changes);
  if (s.changes < 0) throw new Error(`argument "changes" must be non-negative, got ${s.changes}`);
  return s;
}

/** Geometry measured from the core's points, not from a formula copied here. */
function reading(C: Core, s: State) {
  const cyc = C.cycles(s.n, s.d);
  const edges = s.points.map((p, i) => Math.hypot(p.x - s.points[(i + 1) % s.n].x, p.y - s.points[(i + 1) % s.n].y));
  const residual = Math.max(...s.points.map((p) => Math.abs(Math.hypot(p.x - C.CX, p.y - C.CY) - C.RADIUS)));
  return {
    notation: `{${s.n}/${s.d}}`,
    overlap: { count: cyc.count, length: cyc.length, distinct: C.distinct(s.points) },
    pattern: C.starPattern(s.points),
    perimeter: round(edges.reduce((a, b) => a + b, 0)),
    edgeLengths: edges.slice(0, 6).map(round),
    circleResidual: round(residual),
    status: C.result(s),
  };
}

type Row = { k: number; distinct: number; step: number | null; coprime: boolean };
type Window = { from: number; to: number; step: number; reverseStep: number };

/** One full 8n sweep of the applet's twist, sampled from its own points. */
function sweep(C: Core, n: number, d: number): { rows: Row[]; windows: Window[] } {
  const rows: Row[] = [];
  for (let k = 0; k <= C.K * n; k++) {
    const points = C.twistedPoints(n, d, k);
    const pattern = C.starPattern(points);
    const step = pattern.every((q) => q === pattern[0]) ? pattern[0] : null;
    const distinct = C.distinct(points);
    rows.push({ k, distinct, step, coprime: step !== null && distinct === n && gcd(step, n) === 1 });
  }
  const windows: Window[] = [];
  for (const row of rows) {
    if (!row.coprime || row.step === null) continue;
    const last = windows[windows.length - 1];
    if (last && last.to === row.k - 1 && last.step === row.step) last.to = row.k;
    else windows.push({ from: row.k, to: row.k, step: row.step, reverseStep: n - row.step });
  }
  return { rows, windows };
}

function intArrayArg(args: Json, key: string, fallback: number[]): number[] {
  const v = args[key];
  if (v === undefined || v === null) return [...fallback];
  if (!Array.isArray(v)) throw new Error(`argument "${key}" must be an array of integers`);
  return v.map((x, i) => {
    const n = Number(x);
    if (!Number.isInteger(n)) throw new Error(`${key}[${i}] must be an integer, got ${JSON.stringify(x)}`);
    return n;
  });
}

export function actions(): GameActions {
  return {
    star_construction: {
      describe:
        "Build the star polygon {n/d}: n dots at angles d*2*pi*i/n, joined in index order. The core clamps n to 3..34 and d to 1..n-1, counts gcd(n,d) overlapping copies and distinct physical dots, reads the index-order step, and measures the perimeter and circle residual from its own points. The optional `points` array (n of {x,y} or [x,y]) measures a dragged picture instead of the fresh one.",
      args: '{"n":14,"d":2}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...reading(C, s),
          options: C.clampOptions(s.n, s.d),
          vertices: s.points.map(pt),
          note: PATTERN_NOTE,
        };
      },
    },

    twist_sweep: {
      describe:
        "Run the applet's alternating twist on {n/d} for its whole 8n-step period (defaults n=14, d=2). The core slides even and odd dots opposite ways and reports the windows where index order is one constant coprime step, the first step where dots coincide in pairs, and whether step 8n returns them to the start; step 25 of {14/2} is {14/9}, which has the same edges as {14/5} backwards.",
      args: '{"n":14,"d":2}',
      run: (args) => {
        const C = core();
        const { n, d } = starOptions(C, args);
        const s = sweep(C, n, d);
        const firstOverlap = s.rows.find((r) => r.k > 0 && r.distinct < n) ?? null;
        const start = C.basePoints(n, d);
        const end = C.twistedPoints(n, d, C.K * n);
        return {
          n, d,
          steps: C.K * n,
          stepPerDot: C.K,
          singleStarWindows: s.windows,
          firstOverlap: firstOverlap ? { step: firstOverlap.k, distinct: firstOverlap.distinct } : null,
          fullReturn: { step: C.K * n, matchesStart: end.every((p, i) => close(p, start[i])) },
          halfway: { step: C.K * n / 2, distinct: s.rows[C.K * n / 2].distinct },
          sampledSteps: s.rows.filter((r) => r.k === 0 || r.coprime || r.k % C.K === 0)
            .map((r) => ({ step: r.k, distinct: r.distinct, indexStep: r.step })),
          note: TWIST_NOTE,
        };
      },
    },

    family_cases: {
      describe:
        "Check the page's two families over full core sweeps. For n=2p with odd primes p (default 3,5,7,11,13,17) it finds the first constant coprime star step and compares it with p+2; for multiples of four (default 8..32) it counts constant steps, measures how many dots remain at step 8, and compares with n/4. Both lists can be overridden with arrays of integers.",
      args: '{}',
      run: (args) => {
        const C = core();
        const primes = intArrayArg(args, "primes", [3, 5, 7, 11, 13, 17]);
        const fours = intArrayArg(args, "multiplesOfFour", [8, 12, 16, 20, 24, 28, 32]);
        const twicePrime = primes.map((p) => {
          if (p < 3 || p % 2 === 0 || 2 * p > C.MAX_N) {
            throw new Error(`primes must be odd and at most ${C.MAX_N / 2}, got ${p}`);
          }
          const { windows } = sweep(C, 2 * p, 2);
          const first = windows[0] ?? null;
          return {
            p, n: 2 * p, expectedStep: p + 2,
            firstSingleStar: first ? { from: first.from, to: first.to, step: first.step } : null,
            newStep: first?.step ?? null,
            coprime: first !== null,
            matchesClaim: first?.step === p + 2,
          };
        });
        const multiplesOfFour = fours.map((n) => {
          if (n < C.MIN_N || n > C.MAX_N || n % 4 !== 0) {
            throw new Error(`multiplesOfFour must be divisible by four in ${C.MIN_N}..${C.MAX_N}, got ${n}`);
          }
          const s = sweep(C, n, 2);
          const at8 = s.rows[8].distinct;
          return {
            n,
            constantStepCount: s.windows.length,
            distinctAtStep8: at8,
            quarter: n / 4,
            matchesQuarter: at8 === n / 4,
            halfwayDistinct: s.rows[C.K * n / 2].distinct,
          };
        });
        return { twicePrime, multiplesOfFour, note: FAMILY_NOTE };
      },
    },

    manual_drag: {
      describe:
        "Turn one dot by hand, as the applet's 'Drag manually' mode does. Give an index and either a `pointer` ({x,y} or [x,y]) or a `pointerDeg` angle on the guide circle (default 45 degrees); n and d default to 5 and 2. The core measures the unsigned angle from that dot's start, moves its parity class forward and the other backward, and reports each vertex's signed turn in degrees.",
      args: '{"n":5,"d":2,"index":0,"pointerDeg":45}',
      run: (args) => {
        const C = core();
        const { n, d } = starOptions(C, args);
        const index = intArg(args, "index", 0);
        if (index < 0 || index >= n) throw new Error(`argument "index" must be 0..${n - 1}, got ${index}`);
        const pointer = args.pointer !== undefined && args.pointer !== null
          ? readPoint(args.pointer, 'argument "pointer"')
          : C.onCircle(num(args, "pointerDeg", 45) * Math.PI / 180);
        if (!C.eligible(pointer)) throw new Error(`argument "pointer" must be inside the ${C.WIDTH}x${C.HEIGHT} board`);
        const reference = C.onCircle(C.TAU * d / n * index);
        const t = C.computeAngle({ x: C.CX, y: C.CY }, reference, pointer);
        const next = C.drag(C.setManual(C.start({ n, d }), true), index, pointer);
        if (t === null || !next) throw new Error("the core could not measure that drag");
        const base = C.start({ n, d }).points;
        const deltas = next.points.map((p, i) => {
          const a = Math.atan2(p.y - C.CY, p.x - C.CX) - Math.atan2(base[i].y - C.CY, base[i].x - C.CX);
          return round((Math.atan2(Math.sin(a), Math.cos(a)) * 180) / Math.PI);
        });
        const formula = C.manualPoints(n, d, index, t);
        return {
          n, d, index,
          selected: next.selected,
          pointer: pt(pointer),
          angleRad: round(t),
          angleDeg: round(t * 180 / Math.PI),
          signedTurnsDeg: deltas,
          matchesManualFormula: next.points.every((p, i) => close(p, formula[i])),
          changes: next.changes,
          explored: next.explored,
          status: C.result(next),
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Poly Star state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saved.
    n: s.n,
    d: s.d,
    manual: s.manual,
    running: s.running,
    step: s.step,
    selected: s.selected,
    points: s.points.map(pt),
    explored: s.explored,
    changes: s.changes,
    // The core's reading of the same position.
    reading: {
      ...reading(C, s),
      note: POSITION_NOTE,
    },
  };
}
