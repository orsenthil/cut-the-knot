/*
 * run_game_logic actions and saved-position reader for Sangaku Iterations.
 *
 * The real core is sangaku-iterations/sangaku-iterations-core.js (global
 * SangakuIterationsCore), copied into src/generated/cores/ at build time; it
 * needs nothing else (assets/geom.js only draws the page). A point walks
 * towards A, B, C in turn: two weighted steps, then each step as long as the
 * mean of the two before it. The lengths always settle on (L1 + 2 L2) / 3;
 * the points need not settle, and when they do the walk is an equilateral
 * triangle or a six-sided path. There is nothing to win. Every number below
 * is measured by the real core, and every walk run here is bounded.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Iterate = Pt & { index: number };
type State = {
  vertices: Pt[]; rateN: number; rateD: number; iterates: Iterate[];
  which: number; stationary: boolean; broken: boolean; running: boolean; steps: number;
};
type Shape = "triangle" | "hexagon" | null;
type Core = {
  WIDTH: number; HEIGHT: number; NAMES: string[]; MIN_RATE: number; MAX_RATE: number;
  STATIONARY_AFTER: number; KEEP: number; FRAME_MS: number; GRAB: number;
  eligible(p: Pt): boolean;
  dist(a: Pt, b: Pt): number;
  initialVertices(): Pt[];
  start(): State;
  prorate(a: Pt, b: Pt, k: number): Pt;
  step(s: State): State | null;
  move(s: State, m: Json): State | null;
  stepLengths(s: State): number[];
  targetLength(s: State): number | null;
  longestSide(v: Pt[]): number;
  angles(v: Pt[]): number[];
  shape(s: State): Shape;
  result(s: State): string | null;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's CORES line is inserted. */
const core = (): Core =>
  (cores as unknown as Record<string, { SangakuIterationsCore: Core }>)["sangaku-iterations"]
    .SangakuIterationsCore;

const MAX_WALK = 5000;       // frames one "walk" may run
const LOOK = 1500;           // frames position() looks ahead
const FAR = 1e6;             // no walk point is anywhere near this far out
const SAME = 1e-6;           // saved points must follow the walking rule this closely

const RULE_NOTE =
  "From a start p0 the walk heads for A, B, C, A, ... . The first two steps go the fraction Rn/(Rn+Rd) of the way to the corner; every later step goes towards the next corner by the mean of the lengths of the two steps before it, so it may stop short of the corner or pass it.";
const LENGTH_NOTE =
  "Because each new length is the mean of the last two, (L(n-1) + 2 L(n))/3 never changes and each difference between neighbouring lengths is minus half the one before. So the lengths always settle on (L1 + 2 L2)/3. That does not make the points settle.";
const SHAPE_NOTE =
  "If the points come to repeat every three steps, the walk is an equilateral triangle whose side lines pass through A, B and C. It can instead close into a six-sided path with equal sides. Obtuse triangles can end that way, and so can some long thin acute ones, while many obtuse triangles close into a triangle. Some walks had done neither after thousands of steps. If the steps are heading for more than the longest equilateral triangle through A, B and C, the walk cannot close into a triangle.";
const CLOSED_NOTE =
  "'Closed' is a numerical test by the core: the last six sides agree and the points repeat to within 0.2% of a step, and still do in the same place 60 steps later. 'null' means not closed within the steps run, not a proof that it never will.";
const PORT_NOTE =
  "As in the applet, after 30 steps old points are rubbed out, and touching a corner, Rn or Rd erases the walk. Pause, One step, Reset, the readout and the keyboard ring are the port's additions. Where the applet would divide 0 by 0 (a point exactly on the corner it must head for, with no direction), the port stops the walk as 'broken'.";

const r6 = (v: number): number | null => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null);
const pt = (p: Pt): Pt => ({ x: r6(p.x) as number, y: r6(p.y) as number });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function checkArgs(args: Json): void {
  if (!isPlain(args)) throw new Error("arguments must be an object");
}

function intArg(args: Json, key: string, fallback: number, lo: number, hi: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`argument "${key}" must be an integer from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** A point as { x, y } or [x, y] with number coordinates. */
function readPoint(v: unknown, what: string): Pt {
  let x: unknown, y: unknown;
  if (Array.isArray(v) && v.length === 2) [x, y] = v;
  else if (isPlain(v)) ({ x, y } = v);
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${what} must be { x, y } or [x, y] with finite numbers, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** A point on the picture, rounded to a whole pixel as the applet's mouse is. */
function pixelOn(C: Core, v: unknown, what: string): Pt {
  const p = readPoint(v, what);
  const q = { x: Math.round(p.x), y: Math.round(p.y) };
  if (!C.eligible(q)) {
    throw new Error(`${what} (${q.x}, ${q.y}) is off the picture: x must be 3 to ${C.WIDTH - 1}, y 1 to ${C.HEIGHT - 3}`);
  }
  return q;
}

function readVertices(C: Core, v: unknown, what: string): Pt[] {
  if (v === undefined || v === null) return C.initialVertices();
  if (!Array.isArray(v) || v.length !== 3) throw new Error(`${what} must be an array of three corners A, B, C`);
  return v.map((p, i) => pixelOn(C, p, `corner ${C.NAMES[i]}`));
}

/** The picture with the given corners and numbers, and no walk. */
function scene(C: Core, args: Json): State {
  checkArgs(args);
  return {
    ...C.start(),
    vertices: readVertices(C, args.vertices, 'argument "vertices"'),
    rateN: intArg(args, "rateN", 1, C.MIN_RATE, C.MAX_RATE),
    rateD: intArg(args, "rateD", 1, C.MIN_RATE, C.MAX_RATE),
  };
}

function seeded(C: Core, args: Json): State {
  const s = scene(C, args);
  if (args.start === undefined || args.start === null) throw new Error('missing required argument "start"');
  const p = pixelOn(C, args.start, 'argument "start"');
  const next = C.move(s, { type: "seed", point: p });
  if (!next) {
    throw new Error(`argument "start" (${p.x}, ${p.y}) is within ${C.GRAB} of a corner, so a press there takes the corner instead of starting a walk`);
  }
  return next;
}

/** Walk until the core sees a closed shape, the walk breaks, or the cap. */
function run(C: Core, from: State, cap: number): { state: State; shape: Shape; frames: number } {
  let s = from;
  let shape = C.shape(s);
  let frames = 0;
  while (!shape && !s.broken && frames < cap) {
    const next = C.step(s);
    if (!next) break;
    s = next;
    frames++;
    shape = C.shape(s);
  }
  return { state: s, shape, frames };
}

function triangleFacts(C: Core, v: Pt[]) {
  const angles = C.angles(v);
  const twice = Math.abs((v[1].x - v[0].x) * (v[2].y - v[0].y) - (v[2].x - v[0].x) * (v[1].y - v[0].y));
  const widest = Math.max(...angles);
  return {
    corners: { A: pt(v[0]), B: pt(v[1]), C: pt(v[2]) },
    degenerate: twice === 0,
    anglesDeg: twice === 0 ? null : angles.map((a) => r6(a)),
    kind: twice === 0 ? "corners in one line" : Math.abs(widest - 90) < 1e-9 ? "right" : widest > 90 ? "obtuse" : "acute",
    longestEquilateralSide: r6(C.longestSide(v)),
  };
}

/** Distance from p to the line through a and b. */
const offLine = (C: Core, p: Pt, a: Pt, b: Pt): number => {
  const d = C.dist(a, b);
  return d > 0 ? Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / d : NaN;
};

function crossings(poly: Pt[]): number {
  const side = (p: Pt, q: Pt, r: Pt) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
  const n = poly.length;
  let count = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const a = poly[i], b = poly[(i + 1) % n], c = poly[j], d = poly[(j + 1) % n];
      if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) count++;
    }
  }
  return count;
}

/** The closed shape in the walk's latest points. */
function closedShape(C: Core, s: State, shape: Shape) {
  if (!shape) return null;
  const count = shape === "triangle" ? 3 : 6;
  const p = s.iterates.slice(-(count + 1));
  const sides = p.slice(1).map((q, i) => r6(C.dist(p[i], q)));
  const corners = p.slice(1);
  return {
    shape,
    corners: corners.map(pt),
    sides,
    ...(shape === "triangle"
      ? {
          sideLines: p.slice(1).map((q, i) => ({
            through: C.NAMES[q.index],
            missesItBy: r6(offLine(C, s.vertices[q.index], p[i], q)),
          })),
        }
      : { selfCrossings: crossings(corners) }),
  };
}

/** The lengths the walk is heading for, against what would fit. */
function fit(C: Core, s: State) {
  const target = s.iterates.length ? C.targetLength(s) : null;
  const longest = C.longestSide(s.vertices);
  return {
    stepsHeadingFor: target === null ? null : r6(target),
    longestEquilateralSide: r6(longest),
    tooLongForATriangle: target === null ? null : target > longest * 1.001,
  };
}

function walked(C: Core, from: State, cap: number) {
  const end = run(C, from, cap);
  const s = end.state;
  return {
    shape: end.shape,
    stepsTaken: s.steps,
    stepsAllowed: cap,
    broken: s.broken,
    ...fit(C, s),
    lastStepLengths: C.stepLengths(s).slice(-6).map((l) => r6(l)),
    latestPoints: s.iterates.slice(-7).map((p) => ({ ...pt(p), aimedAt: C.NAMES[p.index] })),
    closed: closedShape(C, s, end.shape),
  };
}

/** The walks quoted in the maths section and checked by the game's logic test. */
const EXAMPLES: { name: string; vertices: number[][] | null; start: number[] }[] = [
  { name: "the opening triangle", vertices: null, start: [60, 60] },
  { name: "a long thin acute triangle", vertices: [[210, 142], [65, 36], [196, 160]], start: [426, 27] },
  { name: "a very blunt triangle", vertices: [[80, 200], [380, 200], [230, 170]], start: [230, 60] },
  { name: "a small, nearly equilateral triangle and a far start", vertices: [[224, 140], [242, 150], [224, 161]], start: [450, 290] },
];

export function actions(): GameActions {
  return {
    triangle: {
      describe:
        "Describe a triangle ABC on the 460 x 300 picture (the opening one if 'vertices' is omitted): its angles and the side of the longest equilateral triangle whose side lines pass through A, B and C, with the walking rule.",
      args: '{"vertices":[[80,200],[380,200],[230,170]]}',
      run: (args) => {
        const C = core();
        const s = scene(C, args);
        return { ...triangleFacts(C, s.vertices), rule: RULE_NOTE, note: `${SHAPE_NOTE} ${PORT_NOTE}` };
      },
    },

    walk: {
      describe:
        "Start a walk at 'start' with the core and run it until it closes into a triangle or a six-sided path, or maxSteps (1 to 5000, default 1500) is reached. Optional vertices (three corners), rateN and rateD (integers 1 to 1000). Reports the last points, the step length being approached and whether it is too long for any triangle to fit.",
      args: '{"start":[60,60],"rateN":1,"rateD":1,"maxSteps":1500}',
      run: (args) => {
        const C = core();
        const s = seeded(C, args);
        const cap = intArg(args, "maxSteps", 1500, 1, MAX_WALK);
        return {
          triangle: triangleFacts(C, s.vertices),
          rateN: s.rateN, rateD: s.rateD, start: pt(s.iterates[0]),
          ...walked(C, s, cap),
          note: `${SHAPE_NOTE} ${CLOSED_NOTE}`,
        };
      },
    },

    step_lengths: {
      describe:
        "List the first steps (3 to 40, default 10) of a walk from 'start': each step's length and target corner, the change from the step before, and (L(n-1) + 2 L(n))/3, which stays the same. Optional vertices, rateN, rateD.",
      args: '{"start":[60,60],"steps":10}',
      run: (args) => {
        const C = core();
        let s = seeded(C, args);
        const count = intArg(args, "steps", 10, 3, 40);
        const rows: Json[] = [];
        const lengths: number[] = [];
        for (let n = 1; n <= count; n++) {
          const next = C.step(s) as State;
          s = next;
          if (s.broken) break;
          const a = s.iterates[s.iterates.length - 2], b = s.iterates[s.iterates.length - 1];
          const length = C.dist(a, b);
          const before = lengths[lengths.length - 1];
          lengths.push(length);
          rows.push({
            step: n, towards: C.NAMES[b.index], to: pt(b), length: r6(length),
            changeFromPrevious: before === undefined ? null : r6(length - before),
            invariant: before === undefined ? null : r6((before + 2 * length) / 3),
          });
        }
        return {
          rows,
          broken: s.broken,
          limit: lengths.length < 2 ? null : r6((lengths[0] + 2 * lengths[1]) / 3),
          note: `${RULE_NOTE} ${LENGTH_NOTE}`,
        };
      },
    },

    examples: {
      describe:
        "Run four fixed walks with Rn = Rd = 1 through the core: one closing into a triangle, a long thin acute triangle and a very blunt one that end in a self-crossing hexagon, and a small nearly equilateral triangle whose steps are too long to close into a triangle.",
      args: "{}",
      run: (args) => {
        checkArgs(args);
        const C = core();
        return {
          examples: EXAMPLES.map((e) => {
            const s = seeded(C, { vertices: e.vertices, start: e.start });
            return {
              name: e.name,
              triangle: triangleFacts(C, s.vertices),
              start: pt(s.iterates[0]),
              ...walked(C, s, 3000),
            };
          }),
          note: `${SHAPE_NOTE} ${CLOSED_NOTE}`,
        };
      },
    },

    survey_starts: {
      describe:
        "Try a grid of start points on one triangle and count which walks end as a triangle, a six-sided path, or neither within maxSteps (50 to 1000, default 600). 'spacing' is the grid gap in pixels, 40 to 150 (default 60). Optional vertices, rateN, rateD.",
      args: '{"vertices":[[210,142],[65,36],[196,160]],"spacing":60}',
      run: (args) => {
        const C = core();
        const s = scene(C, args);
        const spacing = intArg(args, "spacing", 60, 40, 150);
        const cap = intArg(args, "maxSteps", 600, 50, 1000);
        const counts = { triangle: 0, hexagon: 0, neitherYet: 0, broken: 0 };
        const rows: Json[] = [];
        for (let y = 20; y < C.HEIGHT - 2; y += spacing) {
          for (let x = 20; x < C.WIDTH; x += spacing) {
            const from = C.move(s, { type: "seed", point: { x, y } });
            if (!from) continue;
            const end = run(C, from, cap);
            counts[end.state.broken ? "broken" : end.shape ?? "neitherYet"]++;
            rows.push({ start: { x, y }, shape: end.shape, broken: end.state.broken, steps: end.state.steps });
          }
        }
        return {
          triangle: triangleFacts(C, s.vertices),
          rateN: s.rateN, rateD: s.rateD, spacing, maxSteps: cap,
          tried: rows.length, counts, rows,
          note: `This is a sample of starts, not all of them. ${SHAPE_NOTE} ${CLOSED_NOTE}`,
        };
      },
    },
  };
}

/** The saved position, checked against how the core can have produced it. */
function readState(C: Core, state: Json): State {
  const bad = (why: string): never => {
    throw new Error(`not a Sangaku Iterations position: ${why}`);
  };
  if (!isPlain(state)) bad("the state must be an object");
  if (!Array.isArray(state.vertices)) bad('"vertices" must be an array of three corners');
  const vertices = readVertices(C, state.vertices, '"vertices"');
  const whole = (v: unknown, lo: number, hi: number, what: string): number => {
    if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) bad(`"${what}" must be an integer from ${lo} to ${hi}`);
    return v as number;
  };
  const flag = (what: string): boolean => {
    if (typeof state[what] !== "boolean") bad(`"${what}" must be true or false`);
    return state[what] as boolean;
  };
  const rateN = whole(state.rateN, C.MIN_RATE, C.MAX_RATE, "rateN");
  const rateD = whole(state.rateD, C.MIN_RATE, C.MAX_RATE, "rateD");
  const steps = whole(state.steps, 0, 1e9, "steps");
  const which = whole(state.which, 0, 2, "which");
  const stationary = flag("stationary"), broken = flag("broken"), running = flag("running");
  const raw = state.iterates;
  const most = C.STATIONARY_AFTER + 2;
  if (!Array.isArray(raw) || raw.length > most) bad(`"iterates" must be an array of at most ${most} points`);
  const iterates = (raw as unknown[]).map((v, i): Iterate => {
    const p = readPoint(v, `iterates[${i}]`);
    if (Math.abs(p.x) > FAR || Math.abs(p.y) > FAR) bad(`iterates[${i}] is far outside any walk`);
    return { ...p, index: whole((v as Json).index, 0, 2, `iterates[${i}].index`) };
  });
  const s: State = { vertices, rateN, rateD, iterates, which, stationary, broken, running, steps };
  if (!iterates.length) {
    if (steps || which || stationary || broken || running) bad("with no walk there can be no steps, aim or flags");
    return s;
  }
  const held = steps <= C.STATIONARY_AFTER + 1 ? steps + 1 : Math.max(C.KEEP + 1, most - 2 * (steps - C.STATIONARY_AFTER - 1));
  if (iterates.length !== held) bad(`after ${steps} steps the walk holds ${held} points, not ${iterates.length}`);
  if (which !== steps % 3) bad(`after ${steps} steps the next corner is number ${steps % 3}`);
  if (stationary !== steps > C.STATIONARY_AFTER) bad('"stationary" does not match the number of steps');
  if (broken && running) bad("a broken walk cannot be running");
  const untrimmed = iterates.length === steps + 1;
  if (untrimmed) {
    const p = iterates[0];
    if (p.index !== 0 || !Number.isInteger(p.x) || !Number.isInteger(p.y) || !C.eligible(p)) bad("the start must be a pixel on the picture");
    if (vertices.some((v) => C.dist(v, p) < C.GRAB)) bad("the start is too near a corner");
  }
  const last = iterates[iterates.length - 1];
  if (steps && last.index !== (which + 2) % 3) bad("the latest point is aimed at the wrong corner");
  for (let i = 1; i < iterates.length; i++) {
    const q = iterates[i];
    const v = vertices[q.index];
    let want: Pt | null = null;
    if (untrimmed && i < 3) {
      if (q.index !== i - 1) bad("the corners are not taken in turn");
      const a = iterates[i - 1];
      want = { x: (a.x * rateD + v.x * rateN) / (rateN + rateD), y: (a.y * rateD + v.y * rateN) / (rateN + rateD) };
    } else {
      if (q.index !== (iterates[i - 1].index + 1) % 3) bad("the corners are not taken in turn");
      if (i >= 3) {
        const a = iterates[i - 3], b = iterates[i - 2], c = iterates[i - 1];
        want = C.prorate(c, v, (C.dist(a, b) + C.dist(b, c)) / 2);
      }
    }
    if (want && !(C.dist(want, q) <= SAME)) bad(`iterates[${i}] does not follow the walking rule`);
  }
  if (broken) {
    const again = C.step({ ...s, broken: false });
    if (!again || !again.broken) bad("the walk is marked broken but has a next step");
  }
  return s;
}

/** What the core says about the position the page saved. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Sangaku Iterations state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const walking = s.iterates.length > 0;
  const shape = C.shape(s);
  const status = !walking ? "no walk yet" : s.broken ? "broken" : shape ? `closed into a ${shape === "triangle" ? "triangle" : "six-sided path"}` : "not closed yet";
  let ahead: Json | null = null;
  if (walking && !s.broken && !shape) {
    const end = run(C, s, LOOK);
    ahead = {
      shape: end.shape, broken: end.state.broken,
      moreSteps: end.frames, lookedAheadAtMost: LOOK,
    };
  }
  return {
    stateVersion,
    status,
    triangle: triangleFacts(C, s.vertices),
    rateN: s.rateN, rateD: s.rateD,
    walk: walking
      ? {
          steps: s.steps, pointsHeld: s.iterates.length, running: s.running,
          oldStepsRubbedOut: s.stationary,
          nextCorner: s.broken ? null : C.NAMES[s.which],
          latestPoint: pt(s.iterates[s.iterates.length - 1]),
          lastStepLengths: C.stepLengths(s).slice(-3).map((l) => r6(l)),
        }
      : null,
    ...fit(C, s),
    shape,
    closed: closedShape(C, s, shape),
    ifLeftToRun: ahead,
    result: C.result(s),
    note: `There is nothing to win; a walk that closes counts as done. ${RULE_NOTE} ${LENGTH_NOTE} ${SHAPE_NOTE} ${CLOSED_NOTE} ${PORT_NOTE} Let the learner guess what ifLeftToRun holds before saying it.`,
  };
}
