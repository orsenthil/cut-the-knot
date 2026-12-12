/*
 * run_game_logic actions and saved-position reader for Reversed Walk.
 *
 * Everything is computed with the game's real core
 * (reversed-walk/reversed-walk-core.js, copied into src/generated/cores/ at
 * build time as cores["reversed-walk"]). A blue walk runs right from A on a
 * 20 by 10 lattice, one square right and one square up or down per step; a red
 * walk is built from B by undoing the same steps, so read from A it takes the
 * blue steps in the opposite order. The parity fix: after N steps the height
 * has changed by an amount with N's parity, so when N and the height
 * difference disagree one step is dropped (Java's remainder, so only an odd
 * remainder of exactly 1 counts). A and B are grid indices (x to the right,
 * y up from the origin O); O, X and Y are points on the page's 400 x 250
 * canvas (x right, y down), and one cell is what the core's stretch reads
 * from them. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Plan { steps: number; goal: number; parityFixed: boolean; }
interface Walk { forward: Pt[]; reverse: Pt[]; stepList: number[]; steps: number; goal: number; parityFixed: boolean; }

interface ReversedWalkCoreType {
  NX: number;
  NY: number;
  round(v: number): number;
  stretch(origin: Pt, X: Pt, Y: Pt): { dx: number; dy: number };
  toBoard(index: Pt, origin: Pt, dx: number, dy: number): Pt;
  toIndex(point: Pt, origin: Pt, dx: number, dy: number): Pt;
  plan(a: Pt, b: Pt): Plan;
  nextStep(y: number, remaining: number, goal: number, random: () => number): number;
  makeWalk(a: Pt, b: Pt, random?: () => number): Walk;
  start(): { A: Pt; B: Pt; showNames: boolean };
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): ReversedWalkCoreType => {
  const entry = (cores as unknown as Record<string, { ReversedWalkCore: ReversedWalkCoreType } | undefined>)["reversed-walk"];
  if (!entry?.ReversedWalkCore) {
    throw new Error(
      'the generated cores have no "reversed-walk" entry yet: add ' +
      '"reversed-walk/reversed-walk-core.js": ["ReversedWalkCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.ReversedWalkCore;
};

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A grid point given as [x, y]. */
const pair = (v: unknown, what: string): Pt => {
  if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
    throw new Error(`argument "${what}" must be [x, y] with two finite numbers, got ${JSON.stringify(v)}`);
  }
  return { x: v[0] as number, y: v[1] as number };
};

/** A small seeded generator, so an action's coin tosses can be replayed. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Whether the blue walk can end exactly on B's row. Each step moves one row
 * up or down, so a height difference of more rows than steps is out of reach,
 * and when it fits the core's forced last steps always land on the row.
 */
const canArrive = (a: Pt, p: Plan): boolean => p.steps > 0 && Math.abs(p.goal - a.y) <= p.steps;

/**
 * The red walk read from A is the blue walk read backwards, turned half a turn
 * about the midpoint of A and B: reverse[k] is the half turn of
 * forward[N - k] for every step, whatever the coin tosses did. Checked on a
 * real walk rather than assumed.
 */
function isHalfTurn(a: Pt, b: Pt, w: Walk): boolean {
  const n = Math.max(0, w.steps);
  if (w.forward.length !== n + 1 || w.reverse.length !== n + 1) return false;
  return w.forward.every((p, k) => {
    const r = w.reverse[n - k];
    return r.x === a.x + b.x - p.x && r.y === a.y + b.y - p.y;
  });
}

/** Both walks run exactly from A to B: no step dropped and the row reached (or A is B, with no steps). */
const runsFromAToB = (a: Pt, b: Pt, p: Plan): boolean =>
  p.steps === 0 ? a.x === b.x && a.y === b.y : !p.parityFixed && canArrive(a, p);

/** A saved walk from the page is at most a few hundred steps; this keeps a hand-edited state cheap. */
const SAMPLE_STEP_LIMIT = 1000;

const NOTE =
  "Board units: A and B are grid indices (x right, y up from O); O, X and Y are points on the page's 400 x 250 canvas " +
  "(x right, y down), and one cell is dx by dy as the core's stretch reads them. This is a demo: nothing is won or lost. " +
  "By construction the red walk read from A is always the blue walk read backwards, turned half a turn about the midpoint of A and B. " +
  "When the parity fix drops a step, the blue walk stops one square short of B and the red one starts one square right of A, " +
  "so the walks run exactly from A to B only when no step was dropped and the blue walk reaches B's row.";

export function actions(): GameActions {
  return {
    walks: {
      describe:
        "Send one walk from A to B on the 20 by 10 grid and return both paths: the blue walk from A (one square right and one up or down per step) and the red walk built from B by undoing the same steps. " +
        "`seed` makes the coin tosses repeatable; the reply also says whether the blue walk lands on B's row, whether the walks start and end at A and B, and that the red walk is the blue walk's half turn.",
      args: '{ "A": [1, 3], "B": [18, 4], "seed": 7 }',
      run: (args) => {
        const C = core();
        const a = pair(args["A"], "A");
        const b = pair(args["B"], "B");
        const seed = num(args, "seed", 1);
        const w = C.makeWalk(a, b, mulberry32(seed));
        const last = w.forward[w.forward.length - 1];
        const arrival = canArrive(a, w);
        return {
          A: a,
          B: b,
          seed,
          steps: w.steps,
          stepsDroppedForParity: b.x - a.x - w.steps,
          goal: w.goal,
          parityFixed: w.parityFixed,
          blueArrivesAtGoalRow: w.steps > 0 && last.y === w.goal,
          blueArrivesAtGoalRowByPlan: arrival,
          blueEndsAtB: last.x === b.x && last.y === b.y,
          redStartsAtA: w.reverse[0].x === a.x && w.reverse[0].y === a.y,
          redIsBlueHalfTurn: isHalfTurn(a, b, w),
          walksRunFromAToB: last.x === b.x && last.y === b.y && w.reverse[0].x === a.x && w.reverse[0].y === a.y,
          blueSteps: w.stepList,
          blueWalk: w.forward,
          redWalkFromA: w.reverse,
          redWalkFromB: [...w.reverse].reverse(),
          note:
            "The core's red walk is ordered from the A end to B (redWalkFromA) because each new point is put in front; " +
            "redWalkFromB is the same red walk read from B, the order it is built in. " + NOTE,
        };
      },
    },

    arrival: {
      describe:
        "Test whether a walk from A can land on B's row, using the core's plan: the step count is B.x - A.x, one less when that count and the height difference disagree in parity, and the goal is B's row. " +
        "Returns the step count, the height to climb, whether the row is reachable, and whether the walks would then run exactly from A to B.",
      args: '{ "A": [1, 3], "B": [18, 5] }',
      run: (args) => {
        const C = core();
        const a = pair(args["A"], "A");
        const b = pair(args["B"], "B");
        const p = C.plan(a, b);
        const height = p.goal - a.y;
        const arrival = canArrive(a, p);
        const parityNote = p.parityFixed
          ? ` One step was dropped: ${b.x - a.x} steps and a height change of ${height} disagree in parity.`
          : "";
        return {
          A: a,
          B: b,
          columnsApart: b.x - a.x,
          heightToClimb: height,
          steps: p.steps,
          goal: p.goal,
          parityFixed: p.parityFixed,
          stepsDroppedForParity: b.x - a.x - p.steps,
          blueArrivesAtGoalRow: arrival,
          walksRunFromAToB: runsFromAToB(a, b, p),
          why: (arrival
            ? `The walk has ${p.steps} steps and must change height by ${height}, which fits, so the forced last steps land exactly on row ${p.goal}.`
            : `The walk has ${p.steps} steps but B's row is ${Math.abs(height)} rows away: out of reach, so the blue walk stops short.`) + parityNote,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Reversed Walk state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Reversed Walk position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Reversed Walk position: ${why}`);
  };
  const savedPoint = (key: string): Pt => {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };

  const A = savedPoint("A");
  const B = savedPoint("B");
  const O = savedPoint("O");
  const X = savedPoint("X");
  const Y = savedPoint("Y");
  if (typeof state.showNames !== "boolean") bad(`"showNames" must be true or false, got ${JSON.stringify(state.showNames)}`);
  if (state.walk !== null && !isPlain(state.walk)) bad(`"walk" must be null or an object, got ${JSON.stringify(state.walk)}`);

  let walk: Json | null = null;
  if (state.walk !== null) {
    const w = state.walk as Json;
    if (!finite(w.steps)) bad(`"walk.steps" must be a finite number, got ${JSON.stringify(w.steps)}`);
    if (!finite(w.goal)) bad(`"walk.goal" must be a finite number, got ${JSON.stringify(w.goal)}`);
    if (typeof w.parityFixed !== "boolean") bad(`"walk.parityFixed" must be true or false, got ${JSON.stringify(w.parityFixed)}`);
    if (!finite(w.shown)) bad(`"walk.shown" must be a finite number, got ${JSON.stringify(w.shown)}`);
    walk = {
      steps: w.steps as number,
      goal: w.goal as number,
      parityFixed: w.parityFixed as boolean,
      shown: w.shown as number,
      done: (w.shown as number) >= (w.steps as number),
    };
  }

  const frame = C.stretch(O, X, Y);
  const plan = C.plan(A, B);
  const arrival = canArrive(A, plan);
  // A saved position keeps no walk points, so the half-turn identity is
  // checked on a sample walk from the saved A and B (it holds for every seed).
  const sample = plan.steps >= 0 && plan.steps <= SAMPLE_STEP_LIMIT ? C.makeWalk(A, B, () => 0.5) : null;
  return {
    valid: true,
    A,
    B,
    O,
    X,
    Y,
    showNames: state.showNames,
    walk,
    cell: { dx: Math.max(1, frame.dx), dy: Math.max(1, frame.dy) },
    grid: { columns: C.NX, rows: C.NY },
    plan,
    stepsDroppedForParity: B.x - A.x - plan.steps,
    blueArrivesAtGoalRow: arrival,
    halfTurnAbout: { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 },
    redIsBlueHalfTurn: sample === null ? null : isHalfTurn(A, B, sample),
    walksRunFromAToB: runsFromAToB(A, B, plan),
    savedWalkMatchesPlan:
      walk === null ? null : walk.steps === plan.steps && walk.goal === plan.goal && walk.parityFixed === plan.parityFixed,
    result: null,
    finished: null,
    note: NOTE,
  };
}
