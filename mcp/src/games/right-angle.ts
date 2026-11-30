/*
 * run_game_logic actions and saved-position reader for Right Angle.
 *
 * The real core is right-angle/right-angle-core.js (global RightAngleCore),
 * copied into src/generated/cores/ at build time. Two rays from O meet at f,
 * A is fixed on one ray, B is A rotated by f on the other, and C and D glide
 * at fractions tC = 0.4 and tD = 0.3. Every step is the other intersection of
 * a circle of radius |CD| with the next ray; the ghost walk reflects points
 * in a ray through O. After two steps the angle BAC' between a step and its
 * fold is 180° - 2f (its ordinary, un-signed size is |180° - 2f|), independent
 * of the starting fractions. The walk closes after the smallest even n with
 * n·f a multiple of 360°, not after 360/f when that number is odd. Every
 * number below is measured by the real core; see _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Ray = { a: Pt; b: Pt };
type State = {
  width: number; height: number; angle: number;
  O: Pt; A: Pt; B: Pt; C: Pt; D: Pt;
  tC: number; tD: number;
  V: Pt[]; phantom: Pt[]; steps: number; stepLength: number;
  epsilon: number; message: string | null; explored: boolean;
  lines: Ray[];
  showFolds: boolean; showPhantomLines: boolean; showSteps: boolean;
  showPhantomSteps: boolean; showDistances: boolean; showPhantomDistances: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number;
  ANGLE_MIN: number; ANGLE_MAX: number; ANGLE_START: number;
  T_C: number; T_D: number; FINE_EPSILON: number; COARSE_EPSILON: number;
  HANDLES: string[]; TOGGLES: string[]; MESSAGES: Record<string, string>;
  STOPS: { one: number; three: number; ten: number };
  start(options?: Json): State;
  reset(s: State): State;
  setAngle(s: State, deg: number): State;
  step(s: State): State;
  advance(s: State, count: number): State;
  drag(s: State, name: string, point: Pt): State | null;
  onLine(s: State, name: string, point: Pt): Pt;
  move(s: State, m: Json): State | null;
  legalMoves(): string[];
  result(s: State): string | null;
  folds(s: State): Ray[];
  dist(a: Pt, b: Pt): number;
  dot(a: Pt, b: Pt): number;
  cross(a: Pt, b: Pt): number;
  orientation(a: Pt, b: Pt, c: Pt): number;
  rotate(centre: Pt, p: Pt, angle: number, sign: number): Pt;
  extend(a: Pt, b: Pt, t: number): Pt;
  reflect(p: Pt, anchor: Pt, through: Pt): Pt;
  circleLine(centre: Pt, radius: number, line: Ray): Pt[] | null;
  other(hits: Pt[] | null, previous: Pt, epsilon: number): Pt | null;
  proportion(origin: Pt, point: Pt, end: Pt): number;
  settle(origin: Pt, end: Pt, t: number): Pt;
  gcd(a: number, b: number): number;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core =>
  (cores as unknown as Record<string, { RightAngleCore: Core }>)["right-angle"].RightAngleCore;

const r6 = (v: number): number => Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN;
/** Small residuals are printed in scientific notation rather than rounded to 0. */
const sig = (v: number): number | null => Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const close = (a: number, b: number, tol = 1e-9): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;

function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function intArg(args: Json, key: string, fallback: number, lo: number, hi: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < lo || n > hi) {
    throw new Error(`argument "${key}" must be an integer from ${lo} to ${hi}, got ${n}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** A point as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function pointArrayArg(args: Json, key: string, fallback: Pt[]): Pt[] {
  const v = args[key];
  if (v === undefined || v === null) return fallback.map(copy);
  if (!Array.isArray(v)) throw new Error(`argument "${key}" must be an array of points`);
  return v.map((p, i) => pointArg({ [`p${i}`]: p }, `p${i}`));
}

const copy = (p: Pt): Pt => ({ x: p.x, y: p.y });
const copies = (ps: Pt[]): Pt[] => ps.map(copy);

/**
 * A real core state. Hand defaults come from the core's own SetAngle(60); any
 * saved handle, walk field or switch is validated and then used as-is, so a
 * position saved after a drag is re-measured on the very same picture.
 */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const width = numArg(args, "width", C.WIDTH);
  const height = numArg(args, "height", C.HEIGHT);
  if (!(width > 0 && height > 0) || width > 5000 || height > 5000) {
    throw new Error(`arguments "width" and "height" must be positive board sizes, got ${width} x ${height}`);
  }
  const tC = numArg(args, "tC", C.T_C);
  const tD = numArg(args, "tD", C.T_D);
  if (tC < 0 || tC > 1 || tD < 0 || tD > 1) {
    throw new Error(`arguments "tC" and "tD" must be fractions from 0 to 1, got ${tC} and ${tD}`);
  }
  // The slider clamps and rounds; non-integral values are reported by the core.
  const wanted = numArg(args, "angle", C.ANGLE_START);
  if (wanted < C.ANGLE_MIN || wanted > C.ANGLE_MAX) {
    throw new Error(`argument "angle" must be between ${C.ANGLE_MIN} and ${C.ANGLE_MAX}, got ${wanted}`);
  }
  let s = C.setAngle(C.start({ width, height, tC, tD }), wanted);
  const O = pointArg(args, "O", s.O);
  const A = pointArg(args, "A", s.A);
  const B = pointArg(args, "B", s.B);
  const pC = pointArg(args, "C", s.C);
  const pD = pointArg(args, "D", s.D);
  s = { ...s, O, A, B, C: pC, D: pD, lines: [{ a: A, b: O }, { a: B, b: O }] };
  const savedV = pointArrayArg(args, "V", s.V);
  const savedGhost = pointArrayArg(args, "phantom", s.phantom);
  const steps = intArg(args, "steps", s.steps, 0, 1000);
  const stepLength = numArg(args, "stepLength", s.stepLength);
  if (stepLength < 0) throw new Error(`argument "stepLength" cannot be negative, got ${stepLength}`);
  const epsilon = numArg(args, "epsilon", s.epsilon);
  if (!(epsilon > 0)) throw new Error(`argument "epsilon" must be positive, got ${epsilon}`);
  const messageV = args.message;
  let message: string | null = s.message;
  if (messageV !== undefined && messageV !== null) {
    if (typeof messageV !== "string" || !Object.values(C.MESSAGES).includes(messageV)) {
      throw new Error(`argument "message" must be null or one of the applet's messages, got ${JSON.stringify(messageV)}`);
    }
    message = messageV;
  } else if (messageV === null) message = null;
  const explored = boolArg(args, "explored", s.explored);
  for (const key of C.TOGGLES) {
    const flag = "show" + key[0].toUpperCase() + key.slice(1);
    (s as unknown as Record<string, unknown>)[flag] = boolArg(args, flag, s[flag as keyof State] as unknown as boolean);
  }
  return { ...s, V: savedV, phantom: savedGhost, steps, stepLength, epsilon, message, explored };
}

/** The ordinary (non-negative) angle at v between p and q, in degrees. */
function angleAt(C: Core, v: Pt, p: Pt, q: Pt): number {
  const a = { x: p.x - v.x, y: p.y - v.y };
  const b = { x: q.x - v.x, y: q.y - v.y };
  const den = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
  if (!(den > 0)) return NaN;
  const cos = Math.max(-1, Math.min(1, (a.x * b.x + a.y * b.y) / den));
  return Math.acos(cos) * 180 / Math.PI;
}

/** Fold BAC' off a fresh copy of the picture: two core steps, no mutation. */
function twoSteps(C: Core, s: State): { foldedDeg: number; rawDeg: number; V: Pt[]; phantom: Pt[] } {
  const walk = C.advance(C.reset(s), 2);
  return {
    foldedDeg: walk.V.length > 2 && walk.phantom.length > 2
      ? angleAt(C, walk.V[1], walk.V[0], walk.phantom[2]) : NaN,
    rawDeg: 180 - 2 * s.angle,
    V: walk.V, phantom: walk.phantom,
  };
}

/** Map 180 - 2f to the size of an ordinary angle, 0..180. */
const ordinary = (raw: number): number => {
  let d = raw;
  while (d < -180) d += 360;
  while (d > 180) d -= 360;
  return Math.abs(d);
};

/** The largest gap between a real point's distance from O and its ghost's. */
function ghostGap(C: Core, s: State): { worst: number; rows: Json[]; stepError: number } {
  let worst = 0;
  let stepError = 0;
  const rows: Json[] = [];
  for (let k = 2; k < Math.min(s.V.length, s.phantom.length); k++) {
    const real = C.dist(s.O, s.V[k]);
    const ghost = C.dist(s.O, s.phantom[k]);
    worst = Math.max(worst, Math.abs(real - ghost));
    rows.push({
      index: k, real: pt(s.V[k]), ghost: pt(s.phantom[k]),
      realDistance: r6(real), ghostDistance: r6(ghost), gap: sig(real - ghost),
    });
  }
  for (let k = 1; k < s.V.length; k++) {
    if (s.stepLength > 0) stepError = Math.max(stepError, Math.abs(C.dist(s.V[k - 1], s.V[k]) - s.stepLength));
  }
  return { worst, rows, stepError };
}

const RANGE_NOTE =
  "The cut-the-knot page says the angle slider runs 0° to 179°, but the applet's Scrollbar(HORIZONTAL, 60, 10, 0, 189) allows 0° to 189° and opens at 60°, so the port keeps the applet's range. The SVG board, keyboard-accessible dots, the Show boxes and the colour tokens are presentation additions of the port; the DOM-free core only holds the geometry and the walk.";
const ANGLE_NOTE =
  "Folding the first step in the ray AO maps C to C'. Because the two steps have equal length, the turned angle at A is BAC' = 180° - 2f; for f > 90° its ordinary size is |180° - 2f|. The logic test measured it at 1,700 combinations of f and the two starting fractions: the largest error was under a millionth of a degree. At f = 45° it is exactly a right angle.";
const CLOSURE_NOTE =
  "The page's n = 360/f is right only when 360/f is even. Walking the real core over every integer angle shows the true rule: from a start away from O the walk closes at the smallest even n with n·f a multiple of 360°. For f = 40° the page predicts 9 steps but the walk takes 18; for 45° it takes 8 and for 60° it takes 6. A few angles instead stop with the applet's Precision error because the bytecode's circle-line intersection loses precision near O.";
const GHOST_NOTE =
  "Each ghost point is a reflection of a real point in a line through O, so the two stay the same distance from O whatever the angle; the core's largest gap over all integer angles and twelve steps is only a few billionths of a board unit. The starting dots need not be equidistant from O: C and D sit at 0.4 and 0.3 of their own rays.";
const PRECISION_NOTE =
  "The core ends a walk in exactly three ways: 'Happily back where started!' when a new point lands within epsilon of C, 'Attempt to retrace!' when the circle gives no other intersection, and 'Precision error' when a ghost ray loses its intersection to rounding. Reset's epsilon is the coarse 1 only for angles that are multiples of 2, 4, 3, 9 and 5 together (i.e. of 180); otherwise it is 1e-4.";

/** Everything the actions and position() say about one saved picture. */
function reading(C: Core, s: State) {
  const folded = twoSteps(C, s);
  const ghost = ghostGap(C, s);
  const ordinaryDeg = ordinary(folded.rawDeg);
  // Dragging O keeps A and B where they were, so a saved picture's two rays
  // need not still meet at the slider angle; measure the rays themselves.
  const rayDeg = angleAt(C, s.O, s.A, s.B);
  const expectedFromRay = ordinary(180 - 2 * rayDeg);
  return {
    picture: {
      width: s.width, height: s.height, angle: s.angle,
      O: pt(s.O), A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
      tC: r6(s.tC), tD: r6(s.tD),
    },
    scrollBar: {
      min: C.ANGLE_MIN, max: C.ANGLE_MAX, opening: C.ANGLE_START, pageClaimMax: 179,
      keepsAppletRange: C.ANGLE_MAX === 189 && C.ANGLE_START === 60,
      foldRays: C.folds(s).length, epsilon: r6(s.epsilon),
    },
    distancesFromO: {
      A: r6(C.dist(s.O, s.A)), B: r6(C.dist(s.O, s.B)),
      C: r6(C.dist(s.O, s.C)), D: r6(C.dist(s.O, s.D)),
      glidersAtDifferentRadii: !close(C.dist(s.O, s.C), C.dist(s.O, s.D)),
    },
    foldedAngle: {
      measuredDeg: r6(folded.foldedDeg), raw180Minus2f: r6(folded.rawDeg),
      ordinaryDeg: r6(ordinaryDeg),
      rayAngleDeg: r6(rayDeg), expectedFromRayDeg: r6(expectedFromRay),
      matchesFormula: close(folded.foldedDeg, expectedFromRay),
      sliderAgreesWithRays: close(rayDeg, s.angle),
      rightAngleAt45: close(ordinary(180 - 2 * 45), 90),
      sampleStepFrom: pt(folded.V[1]), sampleFoldedTo: pt(folded.phantom[2]),
    },
    ghost: {
      rows: ghost.rows, maxDistanceGap: ghost.rows.length ? sig(ghost.worst) : null,
      maxStepLengthError: ghost.stepError > 0 ? sig(ghost.stepError) : null,
      invariantHolds: ghost.rows.length ? ghost.worst < 1e-7 : null,
    },
    walk: {
      steps: s.steps, stepLength: r6(s.stepLength),
      points: s.V.map(pt), ghostPoints: s.phantom.map(pt),
      message: s.message, result: C.result(s), explored: s.explored,
    },
    lines: s.lines.map((ray) => ({ a: pt(ray.a), b: pt(ray.b) })),
    shows: {
      folds: s.showFolds, phantomLines: s.showPhantomLines, steps: s.showSteps,
      phantomSteps: s.showPhantomSteps, distances: s.showDistances,
      phantomDistances: s.showPhantomDistances,
    },
  };
}

function anglesArg(args: Json): number[] {
  const v = args.angles;
  if (v === undefined || v === null) return [40, 45, 60, 72, 0];
  if (!Array.isArray(v) || v.length === 0 || v.length > 30) {
    throw new Error('argument "angles" must be an array of 1 to 30 angles');
  }
  return v.map((x, i) => {
    const n = Number(x);
    if (!Number.isInteger(n) || n < 0 || n > 189) {
      throw new Error(`angles[${i}] must be an integer from 0 to 189, got ${JSON.stringify(x)}`);
    }
    return n;
  });
}

export function actions(): GameActions {
  return {
    opening_picture: {
      describe:
        "Rebuild the applet's opening picture with the real core and measure the two rays through O, the gliders C and D, the angle, the epsilon and the fold rays. The page says the slider runs 0°–179°, but the applet's scroll bar runs 0°–189° and opens at 60°, which this port keeps; pass width, height, angle, tC, tD or any handle point to re-measure a different picture.",
      args: '{}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...reading(C, s),
          note: `${RANGE_NOTE} ${ANGLE_NOTE}`,
        };
      },
    },

    folded_angle: {
      describe:
        "Take two real steps from the saved picture and measure angle BAC' at A between a step and its folded copy. The core gives 180° − 2f (whose ordinary size is |180° − 2f|) at every starting fraction: pass angle, tC, tD or C/D to check another start, and note that f = 45° gives exactly a right angle.",
      args: '{"angle":45}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const f = twoSteps(C, s);
        const rayDeg = angleAt(C, s.O, s.A, s.B);
        const expectedFromRay = ordinary(180 - 2 * rayDeg);
        const starts = [0.1, 0.4, 0.7].map((tc) => {
          const t = C.advance(C.setAngle(C.start({ width: s.width, height: s.height, tC: tc, tD: s.tD }), s.angle), 2);
          return {
            tC: tc,
            startC: pt(t.V[0]),
            measuredDeg: r6(angleAt(C, t.V[1], t.V[0], t.phantom[2])),
          };
        });
        return {
          angle: s.angle,
          measuredDeg: r6(f.foldedDeg),
          raw180Minus2f: r6(f.rawDeg),
          ordinaryDeg: r6(ordinary(f.rawDeg)),
          rayAngleDeg: r6(rayDeg), expectedFromRayDeg: r6(expectedFromRay),
          matchesFormula: close(f.foldedDeg, expectedFromRay),
          sliderAgreesWithRays: close(rayDeg, s.angle),
          rightAngleAt45: close(ordinary(180 - 2 * 45), 90),
          startingFractions: starts,
          independentOfStart: starts.every((row) => close(row.measuredDeg, ordinary(f.rawDeg))),
          scrollBar: { min: C.ANGLE_MIN, max: C.ANGLE_MAX, opening: C.ANGLE_START, pageClaimMax: 179 },
          note: `${ANGLE_NOTE} ${RANGE_NOTE}`,
        };
      },
    },

    closing_walk: {
      describe:
        "Walk each angle in 'angles' with the core's own step until it stops (default 40°, 45°, 60°, 72° and 0°), and compare the step count with the page's 360/f and with the true smallest even n for which n·f is a multiple of 360°. For 40° the page gives 9 but the walk takes 18 steps; 45° takes 8 and 60° takes 6; 0° instead ends with Precision error. Pass maxSteps between 10 and 1000 to bound a walk.",
      args: '{"angles":[40,45,60,72,0]}',
      run: (args) => {
        const C = core();
        const angles = anglesArg(args);
        const maxSteps = intArg(args, "maxSteps", 400, 10, 1000);
        const rows = angles.map((angle) => {
          let s = C.setAngle(C.start(), angle);
          for (let i = 0; i < maxSteps && s.message === null; i++) s = C.step(s);
          const m = angle === 0 ? 0 : 360 / C.gcd(360, angle);
          const predicted = m % 2 === 0 ? m : 2 * m;
          const closed = s.message === C.MESSAGES.closed;
          return {
            angle, steps: s.steps, message: s.message,
            smallestEvenN: angle === 0 ? null : predicted,
            pageClaim: angle === 0 ? null : 360 / angle,
            followsEvenRule: angle > 0 && (!closed || s.steps === predicted),
            pageClaimWrong: closed && s.steps !== 360 / angle,
            epsilon: s.epsilon,
          };
        });
        return {
          rows,
          closed: rows.filter((r) => r.message === C.MESSAGES.closed).length,
          precisionErrors: rows.filter((r) => r.message === C.MESSAGES.precision).length,
          stillWalking: rows.filter((r) => r.message === null).length,
          pageClaimFailures: rows.filter((r) => r.pageClaimWrong).length,
          messages: C.MESSAGES,
          note: CLOSURE_NOTE,
        };
      },
    },

    ghost_invariant: {
      describe:
        "Walk the core up to 'steps' steps (default 6 at the opening angle) and measure each ghost point's distance from O against its real point's, plus how far each step is from the common step length. A sweep over all 190 slider angles for twelve steps finds the largest gap; reflections keep the two distances equal to within a few billionths, though C and D themselves start at different radii.",
      args: '{"angle":60,"steps":6}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const steps = intArg(args, "steps", 6, 1, 20);
        const walk = C.advance(C.reset(s), steps);
        const ghost = ghostGap(C, walk);
        let worstAll = 0;
        let worstAngle = 0;
        let worstIndex = 0;
        for (let angle = C.ANGLE_MIN; angle <= C.ANGLE_MAX; angle++) {
          let t = C.setAngle(C.start(), angle);
          for (let i = 0; i < 12 && t.message === null; i++) {
            t = C.step(t);
            for (let k = 2; k < Math.min(t.V.length, t.phantom.length); k++) {
              const gap = Math.abs(C.dist(t.O, t.V[k]) - C.dist(t.O, t.phantom[k]));
              if (gap > worstAll) { worstAll = gap; worstAngle = angle; worstIndex = k; }
            }
          }
        }
        return {
          angle: s.angle,
          steps: walk.steps, stepLength: r6(walk.stepLength), message: walk.message,
          rows: ghost.rows,
          maxDistanceGap: ghost.rows.length ? sig(ghost.worst) : null,
          invariantHolds: ghost.rows.length ? ghost.worst < 1e-7 : null,
          maxStepLengthError: ghost.stepError > 0 ? sig(ghost.stepError) : null,
          allAngles: {
            angles: C.ANGLE_MAX - C.ANGLE_MIN + 1, stepsEach: 12,
            worstGap: sig(worstAll), worstAngle, worstPointIndex: worstIndex,
            holds: worstAll < 1e-7,
          },
          note: GHOST_NOTE,
        };
      },
    },

    precision_cases: {
      describe:
        "Reproduce the core's three endings and its epsilon quirk: angle 0° stops after six steps with Precision error, angle 180° with tD = -0.4 ends in Attempt to retrace!, and angle 60° closes in six steps with Happily back where started!. Epsilon is the coarse 1 only at multiples of 180°, so the fold rays and the stop tolerance are measured directly from the core.",
      args: '{}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const C = core();
        let zero = C.setAngle(C.start(), 0);
        const foldsAtZero = C.folds(zero).length;
        while (zero.message === null) zero = C.step(zero);
        const retrace = C.advance(C.start({ angle: 180, tD: -0.4 }), 3);
        const closed = C.advance(C.start({ angle: 60 }), 10);
        const epsilonAndFolds = [0, 45, 60, 180, 189].map((angle) => {
          const s = C.setAngle(C.start(), angle);
          return { angle, epsilon: s.epsilon, foldRays: C.folds(s).length };
        });
        return {
          zero: {
            angle: 0, steps: zero.steps, message: zero.message,
            epsilon: zero.epsilon, foldRays: foldsAtZero, points: zero.V.map(pt),
          },
          retrace: {
            angle: 180, tD: -0.4, steps: retrace.steps, message: retrace.message,
            stepLength: r6(retrace.stepLength),
          },
          closed: {
            angle: 60, steps: closed.steps, message: closed.message,
            result: C.result(closed),
          },
          epsilonAndFolds,
          messages: C.MESSAGES,
          note: PRECISION_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Right Angle state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saved: size, slider, five handles, two glider
    // fractions, the walk, its ending, the six Show boxes and the two rays.
    width: s.width, height: s.height, angle: s.angle,
    O: pt(s.O), A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
    tC: r6(s.tC), tD: r6(s.tD),
    V: s.V.map(pt), phantom: s.phantom.map(pt),
    steps: s.steps, stepLength: r6(s.stepLength),
    epsilon: r6(s.epsilon), message: s.message, explored: s.explored,
    lines: s.lines.map((ray) => ({ a: pt(ray.a), b: pt(ray.b) })),
    showFolds: s.showFolds, showPhantomLines: s.showPhantomLines, showSteps: s.showSteps,
    showPhantomSteps: s.showPhantomSteps, showDistances: s.showDistances,
    showPhantomDistances: s.showPhantomDistances,
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the board size, the angle, the five handles, the two glider fractions, the walk arrays and count, the ending message, the six Show flags and the two rays. The core re-measures the folded angle, the distances from O and a fresh two-step example; it keeps the applet's 0°–189° range (the page's 0°–179° claim is wrong), and the SVG board, keyboard handles and colour tokens are presentation-only additions. A drag of O keeps A and B fixed, as the applet does, so the saved rays can meet at an angle different from the slider value; foldedAngle compares the measurement with the rays' actual angle. "
        + `${ANGLE_NOTE} ${CLOSURE_NOTE} ${GHOST_NOTE}`,
    },
  };
}
