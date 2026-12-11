/*
 * run_game_logic actions and saved-position reader for Iterations On Parabola.
 *
 * Everything is computed with the game's real core
 * (iterations-on-parabola/iterations-on-parabola-core.js, copied into
 * src/generated/cores/ at build time as cores["iterations-on-parabola"]).
 * The picture is a cobweb for f(x) = 1 - x^2: from (x, x) on the line y = x
 * up to the parabola at (x, f(x)), across to (f(x), f(x)), and again. Where
 * the parabola crosses the line nothing moves: x = 1 - x^2 has the fixed
 * points (sqrt 5 - 1)/2 = 0.618... and -(sqrt 5 + 1)/2 = -1.618.... The pair
 * 0 <-> 1 is a 2-cycle (f(0) = 1, f(1) = 0), and once |x| is past 1.618 the
 * orbit runs away to -infinity. The applet draws on whole pixels (the square
 * [-3, 3]^2 on a 520-pixel board with an 11-pixel margin) and the core keeps
 * that rounding, so these readings describe the same cobweb the page shows.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Box { x: number; y: number; width: number; height: number; }
interface FixedPoints { positive: number; negative: number; }

/** The core's position: the pixel stack, the board width and which point comes next. */
interface DrawnState {
  width: number;
  x0: number;
  y0: number;
  which: boolean;
  points: number[][];
}

type Fate = "running" | "two-cycle" | "fixed" | "escapes";

interface IterationsCoreType {
  MARGIN: number;
  PORT_R: Box;
  MAX_POINTS: number;
  DEFAULT_WIDTH: number;
  TICK_MS: number;
  F(x: number): number;
  fixedPoints(): FixedPoints;
  portD(width: number): Box;
  toRealX(px: number, width?: number): number;
  toRealY(py: number, width?: number): number;
  toDeviceX(rx: number, width?: number): number;
  toDeviceY(ry: number, width?: number): number;
  start(options?: { width?: number; x0?: number; y0?: number }): DrawnState;
  step(state: DrawnState): DrawnState;
  fate(state: DrawnState): Fate;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): IterationsCoreType => {
  const entry = (cores as unknown as Record<string, { IterationsOnParabolaCore: IterationsCoreType } | undefined>)["iterations-on-parabola"];
  if (!entry?.IterationsOnParabolaCore) {
    throw new Error(
      'the generated cores have no "iterations-on-parabola" entry yet: add ' +
      '"iterations-on-parabola/iterations-on-parabola-core.js": ["IterationsOnParabolaCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.IterationsOnParabolaCore;
};

const FATES: Fate[] = ["running", "two-cycle", "fixed", "escapes"];

const OUTCOME: Record<Fate, string> = {
  running: "still following the cobweb",
  "two-cycle": "caught in the 2-cycle 0 -> 1 -> 0",
  fixed: "stuck at a fixed point",
  escapes: "the numbers ran away to -infinity",
};

/* The page saves to three decimals, so round the same way: +value.toFixed(3). */
const r3 = (v: number): number => Number(v.toFixed(3));
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const inSquare = (C: IterationsCoreType, x: number): boolean =>
  x >= C.PORT_R.x && x <= C.PORT_R.x + C.PORT_R.width;

/**
 * The pixel whose three-decimal real value is x, or null when no pixel rounds
 * to it. Adjacent pixels differ by 6/498 = 0.012..., so there is at most one.
 */
function pixelOf(C: IterationsCoreType, x: number): number | null {
  const W = C.DEFAULT_WIDTH;
  const D = C.portD(W);
  const found: number[] = [];
  for (let p = D.x; p <= D.x + D.width; p++) {
    if (Number(C.toRealX(p, W).toFixed(3)) === x) found.push(p);
  }
  return found.length === 1 ? found[0] : null;
}

interface OrbitPoint { pixel: number[]; x: number; value: number; }
interface OrbitEntry extends OrbitPoint { step: number; }

/** One drawn point read as a number: its board x and f there. */
function drawnPoint(C: IterationsCoreType, p: number[]): OrbitPoint {
  const rx = C.toRealX(p[0], C.DEFAULT_WIDTH);
  return { pixel: [p[0], p[1]], x: r3(rx), value: r3(C.F(rx)) };
}

/** Step on until the core's fate leaves "running" (every start settles within 42 steps), or a cap. */
function settle(C: IterationsCoreType, s: DrawnState): { state: DrawnState; furtherSteps: number } {
  let state = s;
  for (let i = 1; i <= 1000; i++) {
    state = C.step(state);
    if (C.fate(state) !== "running") return { state, furtherSteps: i };
  }
  return { state, furtherSteps: 1000 };
}

const FIXED = (C: IterationsCoreType): FixedPoints => {
  const f = C.fixedPoints();
  return { positive: r6(f.positive), negative: r6(f.negative) };
};

export function actions(): GameActions {
  return {
    iterate: {
      describe:
        "Feed x0 into f(x) = 1 - x^2 for `steps` steps with the game's real core, which rounds every iterate to a pixel of its 520-pixel board. Returns each drawn point as a board pixel, as a number and as f there, then the core's fate: still running, caught in the 2-cycle 0 <-> 1, stuck at a fixed point, or escaped off the board.",
      args: '{ "x0": 0.602, "steps": 2 }',
      run: (args) => {
        const C = core();
        const W = C.DEFAULT_WIDTH;
        const x0 = num(args, "x0");
        if (!inSquare(C, x0)) {
          throw new Error(`argument "x0" must be in the drawn square [-3, 3], got ${JSON.stringify(x0)}`);
        }
        const steps = num(args, "steps", 1);
        if (!Number.isInteger(steps) || steps < 0 || steps > C.MAX_POINTS - 2) {
          throw new Error(`argument "steps" must be a whole number from 0 to ${C.MAX_POINTS - 2}, got ${JSON.stringify(args.steps)}`);
        }
        const pixel = C.toDeviceX(x0, W);
        let s = C.start({ width: W, x0: pixel });
        const orbit: OrbitEntry[] = [];
        for (let i = 1; i <= steps; i++) {
          s = C.step(s);
          orbit.push({ step: i, ...drawnPoint(C, s.points[s.points.length - 1]) });
        }
        return {
          start: { x: r3(x0), pixel, shownAs: r3(C.toRealX(pixel, W)) },
          steps,
          orbit,
          last: drawnPoint(C, s.points[s.points.length - 1]),
          fate: C.fate(s),
          fixedPoints: FIXED(C),
          twoCycle: [0, 1],
          note: "The page rounds every iterate to a pixel, so this orbit is the applet's, not the exact real one. The fixed points are where the parabola meets y = x; 0 and 1 form the 2-cycle.",
        };
      },
    },

    classify: {
      describe:
        "Start at x0 and step the real core until its fate leaves \"running\", then say what the orbit settles into: the 2-cycle 0 <-> 1, a fixed point, or an escape to -infinity. Returns the steps taken, the fate, the last value, and the fixed points of 1 - x^2.",
      args: '{ "x0": 0.602 }',
      run: (args) => {
        const C = core();
        const W = C.DEFAULT_WIDTH;
        const x0 = num(args, "x0");
        if (!inSquare(C, x0)) {
          throw new Error(`argument "x0" must be in the drawn square [-3, 3], got ${JSON.stringify(x0)}`);
        }
        const pixel = C.toDeviceX(x0, W);
        const { state, furtherSteps } = settle(C, C.start({ width: W, x0: pixel }));
        const fate = C.fate(state);
        return {
          start: { x: r3(x0), pixel, shownAs: r3(C.toRealX(pixel, W)) },
          stepsToSettle: furtherSteps,
          fate,
          outcome: OUTCOME[fate],
          settledAt: drawnPoint(C, state.points[state.points.length - 1]),
          fixedPoints: FIXED(C),
          twoCycle: [0, 1],
          note: "With the core's pixel rounding every starting pixel ends in the 2-cycle or an escape. The fixed points repel (|f'| there is 1.236 and 3.236), so even a start on 0.618 drifts away.",
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Iterations On Parabola state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Iterations On Parabola position must be an object with x0, value, steps and fate");
  const C = core();
  const W = C.DEFAULT_WIDTH;
  const bad = (why: string): never => {
    throw new Error(`saved Iterations On Parabola position: ${why}`);
  };

  const { x0, value, steps, fate } = state;
  if (typeof x0 !== "number" || !Number.isFinite(x0)) bad(`"x0" must be a number, got ${JSON.stringify(x0)}`);
  const startX = x0 as number;
  if (!inSquare(C, startX)) bad(`"x0" must be in the drawn square [-3, 3], got ${JSON.stringify(startX)}`);
  const found = pixelOf(C, startX);
  if (found === null) bad(`"x0" ${JSON.stringify(startX)} is not a value the page can show (it saves the start dot to three decimals)`);
  const pixel = found as number;

  if (typeof value !== "number" || !Number.isFinite(value)) bad(`"value" must be the number f shows, got ${JSON.stringify(value)}`);
  const savedValue = value as number;
  if (savedValue < -8 || savedValue > 1) bad(`"value" must be f for a point of the square, from -8 to 1, got ${JSON.stringify(savedValue)}`);

  if (typeof steps !== "number" || !Number.isInteger(steps) || steps < 0 || steps > C.MAX_POINTS - 2) {
    bad(`"steps" must be a whole number from 0 to ${C.MAX_POINTS - 2}, got ${JSON.stringify(steps)}`);
  }
  const savedSteps = steps as number;

  if (typeof fate !== "string") bad(`"fate" must be one of ${FATES.join(", ")}, got ${JSON.stringify(fate)}`);
  const savedFate = fate as Fate;
  if (!FATES.includes(savedFate)) bad(`"fate" must be one of ${FATES.join(", ")}, got ${JSON.stringify(fate)}`);

  let s = C.start({ width: W, x0: pixel });
  for (let i = 0; i < savedSteps; i++) s = C.step(s);
  const last = s.points[s.points.length - 1];
  const shownValue = r3(C.F(C.toRealX(last[0], W)));
  const shownFate = C.fate(s);
  if (shownValue !== savedValue) {
    bad(`"value" is ${JSON.stringify(savedValue)}, but after ${savedSteps} steps the core shows ${JSON.stringify(shownValue)}`);
  }
  if (shownFate !== savedFate) {
    bad(`"fate" is ${JSON.stringify(savedFate)}, but after ${savedSteps} steps the core says ${JSON.stringify(shownFate)}`);
  }

  const settled = savedFate === "running" ? settle(C, s) : { state: s, furtherSteps: 0 };
  const eventual = C.fate(settled.state);

  return {
    valid: true,
    start: { x: startX, pixel, shownAs: r3(C.toRealX(pixel, W)) },
    steps: savedSteps,
    last: drawnPoint(C, last),
    fate: savedFate,
    outcome: OUTCOME[savedFate],
    next: { fate: eventual, steps: settled.furtherSteps },
    fixedPoints: FIXED(C),
    twoCycle: [0, 1],
    finished: savedFate !== "running",
    result: savedFate === "running" ? null : "done",
    note: "finished follows the page: it marks the play done (status .done) once the orbit is caught in the 2-cycle, stuck at a fixed point or escaped, so a running orbit is not finished. `next` is what the core says from here: the fate it settles into and how many more steps that takes. With pixel rounding every starting pixel ends in the 2-cycle or an escape; the fixed points 0.618 and -1.618 repel.",
  };
}
