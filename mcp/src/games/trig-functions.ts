/*
 * run_game_logic actions and saved-position reader for Trig Functions.
 *
 * The real core is trig-functions/trig-functions-core.js, copied into
 * src/generated/cores/ at build time; every value and point below is measured
 * by it. This is a demonstration, not a game: there is no win or loss, and the
 * core's result is "done" once the player has ticked at least one function.
 *
 * The picture is the circular definition. A point P on a circle of radius r
 * gives a right triangle whose legs are r·sin and r·cos, while the tangents
 * at P and at the ends of the horizontal diameter cut off r·tan, r·cot,
 * r·sec and r·csc, and the short gap BX is the versine r·(1 − cos). The page's
 * board is 400 x 300, so its radius is 60; the animation turns the angle by
 * the core's fixed 2 degrees every 50 ms. At 0°, 90°, 180° and 270° some
 * functions are undefined (a denominator is zero): the core returns NaN for
 * those and this module reports null instead.
 *
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type FnName = "sin" | "cos" | "tan" | "cot" | "sec" | "csc" | "versin";
type ShowMap = Record<FnName, boolean>;
type Pt = { x: number; y: number };
type TrigValues = Record<FnName, number>;
type State = {
  angle: number;
  step: number;
  tickMs: number;
  plus: boolean;
  running: boolean;
  show: ShowMap;
};
type CoreGeometry = {
  cx: number;
  cy: number;
  r: number;
  angle: number;
  P: Pt; X: Pt; Y: Pt; A: Pt; B: Pt;
  T: Pt; S: Pt; V: Pt; C: Pt;
  S1: Pt; S2: Pt; tangent: Pt; cotAim: Pt;
};
type Core = {
  FUNCTIONS: FnName[];
  PERIOD: number;
  STEP: number;
  TICK_MS: number;
  start(options?: { angle?: number; plus?: boolean; show?: Partial<ShowMap> }): State;
  normaliseAngle(degrees: number): number;
  setAngle(state: State, degrees: number): State;
  turn(state: State, direction?: boolean): State;
  advance(state: State, ticks: number): State;
  toggle(state: State, name: string): State;
  setDirection(state: State, plus: boolean): State;
  setRunning(state: State, running: boolean): State;
  values(degrees: number): TrigValues;
  geometry(state: State, width: number, height: number): CoreGeometry;
  result(state: State): string | null;
  label(state: State): string;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TrigFunctionsCore: Core }>)["trig-functions"].TrigFunctionsCore;

const PAGE_WIDTH = 400;
const PAGE_HEIGHT = 300;
const NO_GAME =
  "This is a demonstration, not a game: there is no win or loss, and the core calls the position \"done\" once any function is ticked.";

const round = (v: number, digits = 6): number => {
  const p = 10 ** digits;
  return Math.round(v * p) / p;
};
/** A core number as plain JSON: its NaNs (undefined functions) become null. */
const clean = (v: number, digits = 6): number | null =>
  Number.isFinite(v) ? round(v, digits) : null;
const pt = (p: Pt | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: round(p.x, 4), y: round(p.y, 4) }
    : null;

/** A finite number argument; booleans, nulls and objects are refused. */
function finiteNumber(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  return n;
}

function argObject(args: Json): Json {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error(`arguments must be an object, got ${JSON.stringify(args)}`);
  }
  return args;
}

function numArg(args: Json, key: string, fallback: number): number {
  return args[key] === undefined ? fallback : finiteNumber(args[key], `argument "${key}"`);
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

function boardSize(args: Json): { width: number; height: number } {
  const width = numArg(args, "width", PAGE_WIDTH);
  const height = numArg(args, "height", PAGE_HEIGHT);
  if (!(width > 0) || !(height > 0)) {
    throw new Error(`arguments "width" and "height" must be positive, got ${width} x ${height}`);
  }
  return { width, height };
}

/** The page's own starting state at the requested angle and direction. */
function baseState(C: Core, args: Json): { s: State; angleRequested: number; plus: boolean } {
  argObject(args);
  const angleRequested = numArg(args, "angle", 20);
  const plus = boolArg(args, "plus", true);
  return { s: C.start({ angle: angleRequested, plus }), angleRequested, plus };
}

/** Validate a `show` argument: a function name or list of names, de-duplicated. */
function readShow(C: Core, args: Json): FnName[] {
  const raw = args.show;
  if (raw === undefined || raw === null) return [];
  const list = typeof raw === "string" ? [raw] : raw;
  if (!Array.isArray(list)) {
    throw new Error(`argument "show" must be a function name or list of names (${C.FUNCTIONS.join(", ")})`);
  }
  const out: FnName[] = [];
  for (const item of list) {
    if (typeof item !== "string" || !(C.FUNCTIONS as string[]).includes(item)) {
      throw new Error(`argument "show" entries must be among ${C.FUNCTIONS.join(", ")}, got ${JSON.stringify(item)}`);
    }
    if (!out.includes(item as FnName)) out.push(item as FnName);
  }
  return out;
}

function quadrantOf(angle: number): string {
  if (angle === 0) return "on the +x axis";
  if (angle < 90) return "in the first quadrant, between 0 and 90 degrees";
  if (angle === 90) return "on the +y axis, a quarter turn from the +x axis";
  if (angle < 180) return "in the second quadrant, between 90 and 180 degrees";
  if (angle === 180) return "on the -x axis, a half turn";
  if (angle < 270) return "in the third quadrant, between 180 and 270 degrees";
  if (angle === 270) return "on the -y axis, three quarters of a turn";
  return "in the fourth quadrant, between 270 and 360 degrees";
}

/* The segment each function is drawn as, as the page draws it: sin is P to its
 * foot X on the horizontal diameter, tan is B to where the tangent at P meets
 * the vertical through B, and so on. versin is B to X. */
const SEGMENTS: Array<[FnName, (g: CoreGeometry) => [Pt, Pt]]> = [
  ["sin", (g) => [g.P, g.X]],
  ["cos", (g) => [g.P, g.Y]],
  ["tan", (g) => [g.B, g.T]],
  ["cot", (g) => [g.A, g.C]],
  ["sec", (g) => [{ x: g.cx, y: g.cy }, g.S]],
  ["csc", (g) => [{ x: g.cx, y: g.cy }, g.V]],
  ["versin", (g) => [g.B, g.X]],
];

type SegmentReading = { length: number | null; inRadii: number | null };

/** Everything the core can say about one state on one board. */
function reading(C: Core, s: State, width: number, height: number) {
  const raw = C.values(s.angle);
  const values = {} as Record<FnName, number | null>;
  const undefinedFunctions: FnName[] = [];
  for (const name of C.FUNCTIONS) {
    values[name] = clean(raw[name]);
    if (!Number.isFinite(raw[name])) undefinedFunctions.push(name);
  }
  const g = C.geometry(s, width, height);
  if (!(g.r > 0)) {
    throw new Error(`a ${width} x ${height} board is too small: the core's radius min(width/5, height/5) is not positive`);
  }
  const segments = {} as Record<FnName, SegmentReading>;
  for (const [name, ends] of SEGMENTS) {
    const [a, b] = ends(g);
    const length =
      Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(b.x) && Number.isFinite(b.y)
        ? Math.hypot(b.x - a.x, b.y - a.y)
        : NaN;
    segments[name] = {
      length: clean(length, 4),
      inRadii: clean(Number.isFinite(length) ? length / g.r : NaN),
    };
  }
  return {
    values,
    undefinedFunctions,
    shown: C.FUNCTIONS.filter((name) => s.show[name]),
    geometry: g,
    points: { P: pt(g.P), X: pt(g.X), Y: pt(g.Y), A: pt(g.A), B: pt(g.B), T: pt(g.T), S: pt(g.S), V: pt(g.V), C: pt(g.C) },
    segments,
    label: C.label(s),
    result: C.result(s),
  };
}
type Reading = ReturnType<typeof reading>;

function undefinedNote(r: Reading, angle: number): string {
  if (!r.undefinedFunctions.length) return `All seven functions are defined at ${angle} degrees.`;
  return (
    `${r.undefinedFunctions.join(", ")} ${r.undefinedFunctions.length === 1 ? "is" : "are"} undefined at ${angle} degrees ` +
    `(a denominator is zero there), so that segment has no end point to draw and is reported as null.`
  );
}

function geometryNote(r: Reading): string {
  const g = r.geometry;
  const p = r.points.P;
  return (
    `On this board the core puts the centre at (${g.cx}, ${g.cy}) with radius ${g.r}, and P at (${p!.x}, ${p!.y}). ` +
    "Each segment is its function times the radius: its length in radii is the absolute value of the function (the versine segment is r(1 - cos))."
  );
}

export function actions(): GameActions {
  return {
    values_at_angle: {
      describe:
        "For an angle in degrees (any number; the core normalises it to a whole degree in [0, 360)), report all seven circular trig functions from the real core — sin, cos, tan, cot, sec, csc and versin (null where undefined, such as tan and sec at 90 degrees) — plus the geometry on the page's 400 x 300 board (width/height may be overridden): centre, radius, point P and the other diagram points, and each function's segment length in board units and in radii. Use it to see which line shrinks, swaps or disappears as the angle moves round the circle.",
      args: '{"angle": 30}',
      run: (args) => {
        const C = core();
        const { s, angleRequested } = baseState(C, args);
        const { width, height } = boardSize(args);
        const r = reading(C, s, width, height);
        return {
          angleRequested,
          angleDegrees: s.angle,
          quadrant: quadrantOf(s.angle),
          functions: C.FUNCTIONS,
          values: r.values,
          undefinedFunctions: r.undefinedFunctions,
          board: { width, height, center: { x: r.geometry.cx, y: r.geometry.cy }, radius: r.geometry.r },
          points: r.points,
          segments: r.segments,
          note: `${undefinedNote(r, s.angle)} ${geometryNote(r)} ${NO_GAME}`,
        };
      },
    },

    compare_angles: {
      describe:
        "Compare the seven trig functions at a list of angles (1 to 24 numbers in degrees, each normalised by the core to [0, 360)): one row per angle with all seven values from the real core (null where undefined) and which functions are undefined there. This is the fastest way to read off the patterns — sine at a degrees equals cosine at 90 minus a degrees, tan and cot repeat after 180 degrees, and at 90 degrees tan and sec vanish while cot and csc are 0 and 1.",
      args: '{"angles": [0, 30, 60, 90, 180]}',
      run: (args) => {
        const C = core();
        argObject(args);
        const raw = args.angles;
        if (!Array.isArray(raw) || raw.length < 1 || raw.length > 24) {
          throw new Error('argument "angles" must be an array of 1 to 24 angles in degrees');
        }
        const rows = raw.map((item, i) => {
          const requested = finiteNumber(item, `argument "angles[${i}]"`);
          const s = C.start({ angle: requested });
          const v = C.values(s.angle);
          const values = {} as Record<FnName, number | null>;
          const undefinedFunctions: FnName[] = [];
          for (const name of C.FUNCTIONS) {
            values[name] = clean(v[name]);
            if (!Number.isFinite(v[name])) undefinedFunctions.push(name);
          }
          return {
            requestedAngle: requested,
            angleDegrees: s.angle,
            quadrant: quadrantOf(s.angle),
            values,
            undefinedFunctions,
          };
        });
        return {
          functions: C.FUNCTIONS,
          rows,
          note:
            "Nulls are undefined functions, not zeros: at 0 degrees cot and csc are undefined, at 90 degrees tan and sec are, at 180 degrees cot and csc are again. " +
            "Watch sin(a) = cos(90 - a) across the rows and the versine reaching 2 at 180 degrees. " + NO_GAME,
        };
      },
    },

    draw_functions: {
      describe:
        "Rebuild the page's picture with the named functions ticked on (show: a name or list of names among sin, cos, tan, cot, sec, csc, versin; plus optional angle in degrees, plus direction and board width/height), toggling each one with the real core exactly as its checkbox does. Returns the shown functions, their values at the angle (null where undefined), their segment lengths and end points on the board, the core's own status line, and its result (done once anything is ticked).",
      args: '{"angle": 60, "show": ["sin", "cos", "tan", "versin"], "plus": true}',
      run: (args) => {
        const C = core();
        const { s: startState, angleRequested } = baseState(C, args);
        const { width, height } = boardSize(args);
        let s = startState;
        for (const name of readShow(C, args)) s = C.toggle(s, name);
        const r = reading(C, s, width, height);
        const shownValues = {} as Record<string, number | null>;
        const shownSegments = {} as Record<string, SegmentReading>;
        for (const name of r.shown) {
          shownValues[name] = r.values[name];
          shownSegments[name] = r.segments[name];
        }
        return {
          angleRequested,
          angleDegrees: s.angle,
          quadrant: quadrantOf(s.angle),
          plus: s.plus,
          direction: s.plus ? "increasing (+)" : "decreasing (-)",
          show: s.show,
          shown: r.shown,
          values: shownValues,
          allValues: r.values,
          undefinedFunctions: r.undefinedFunctions,
          segments: shownSegments,
          points: r.points,
          board: { width, height, center: { x: r.geometry.cx, y: r.geometry.cy }, radius: r.geometry.r },
          label: r.label,
          result: r.result,
          note: `${r.label} ${undefinedNote(r, s.angle)} ${NO_GAME}`,
        };
      },
    },

    advance_angle: {
      describe:
        "Run the page's animation for a number of ticks (ticks: an integer from 0 to 720; each tick is the core's fixed 2-degree step every 50 ms, in the + or - direction chosen by plus) starting from an angle in degrees, using the real core's advance. Returns the start and end angles (wrapped into [0, 360)), the elapsed animation time, the angle trajectory for short runs, and the trig values and segment lengths at the final angle. 180 ticks is one full turn, back where it started.",
      args: '{"angle": 350, "plus": true, "ticks": 10}',
      run: (args) => {
        const C = core();
        const { s: startState, angleRequested, plus } = baseState(C, args);
        const ticks = args.ticks === undefined ? 0 : finiteNumber(args.ticks, 'argument "ticks"');
        if (!Number.isInteger(ticks) || ticks < 0 || ticks > 720) {
          throw new Error(`argument "ticks" must be an integer from 0 to 720, got ${JSON.stringify(args.ticks)}`);
        }
        let s = C.setDirection(startState, plus);
        const trajectory: number[] = [s.angle];
        for (let i = 0; i < ticks; i++) {
          s = C.advance(s, 1);
          if (ticks <= 72) trajectory.push(s.angle);
        }
        const r = reading(C, s, PAGE_WIDTH, PAGE_HEIGHT);
        return {
          angleRequested,
          startAngleDegrees: startState.angle,
          angleDegrees: s.angle,
          quadrant: quadrantOf(s.angle),
          plus: s.plus,
          direction: s.plus ? "increasing (+)" : "decreasing (-)",
          ticks,
          stepDegrees: C.STEP,
          tickMs: C.TICK_MS,
          elapsedMs: ticks * C.TICK_MS,
          trajectoryAngles: ticks <= 72 ? trajectory : null,
          values: r.values,
          undefinedFunctions: r.undefinedFunctions,
          segments: r.segments,
          label: r.label,
          result: r.result,
          note:
            `After ${ticks} tick${ticks === 1 ? "" : "s"} of ${C.STEP} degrees the angle is ${s.angle} degrees; ` +
            `${undefinedNote(r, s.angle)} ${NO_GAME}`,
        };
      },
    },
  };
}

/** Echo the saved core state, then re-measure the picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Trig Functions state version ${stateVersion} (expected 1)`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      'saved Trig Functions position must be an object like the page saves: { angle, step, tickMs, plus, running, show }',
    );
  }
  const C = core();
  const angle = finiteNumber(state.angle, 'saved "angle"');
  const plus =
    state.plus === undefined
      ? true
      : typeof state.plus === "boolean"
        ? state.plus
        : (() => { throw new Error(`saved "plus" must be true or false, got ${JSON.stringify(state.plus)}`); })();
  const running =
    state.running === undefined
      ? false
      : typeof state.running === "boolean"
        ? state.running
        : (() => { throw new Error(`saved "running" must be true or false, got ${JSON.stringify(state.running)}`); })();
  if (state.step !== undefined) finiteNumber(state.step, 'saved "step"');
  if (state.tickMs !== undefined) finiteNumber(state.tickMs, 'saved "tickMs"');

  const show: Partial<ShowMap> = {};
  if (state.show !== undefined) {
    if (!state.show || typeof state.show !== "object" || Array.isArray(state.show)) {
      throw new Error('saved "show" must be an object mapping function names (sin, cos, tan, cot, sec, csc, versin) to true/false');
    }
    for (const [name, value] of Object.entries(state.show)) {
      if (!(C.FUNCTIONS as string[]).includes(name)) {
        throw new Error(`saved "show" has unknown trig function "${name}" (expected among ${C.FUNCTIONS.join(", ")})`);
      }
      if (typeof value !== "boolean") {
        throw new Error(`saved "show.${name}" must be true or false, got ${JSON.stringify(value)}`);
      }
      show[name as FnName] = value;
    }
  }

  let s = C.start({ angle, plus, show });
  s = C.setRunning(s, running);
  const r = reading(C, s, PAGE_WIDTH, PAGE_HEIGHT);
  return {
    ...state,
    stateVersion,
    savedAngle: round(angle),
    angleDegrees: s.angle,
    quadrant: quadrantOf(s.angle),
    plus: s.plus,
    running: s.running,
    stepDegrees: s.step,
    tickMs: s.tickMs,
    shown: r.shown,
    show: s.show,
    values: r.values,
    undefinedFunctions: r.undefinedFunctions,
    board: { width: PAGE_WIDTH, height: PAGE_HEIGHT, center: { x: r.geometry.cx, y: r.geometry.cy }, radius: r.geometry.r },
    points: r.points,
    segments: r.segments,
    label: r.label,
    result: r.result,
    note:
      `Track.state saved the core state as-is; the core normalises the angle to ${s.angle} degrees (${quadrantOf(s.angle)}) and rebuilds the picture on the page's ${PAGE_WIDTH} x ${PAGE_HEIGHT} board (radius ${r.geometry.r}). ` +
      `${r.label} ${undefinedNote(r, s.angle)} ${geometryNote(r)} ${NO_GAME}`,
  };
}
