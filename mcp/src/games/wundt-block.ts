/*
 * run_game_logic actions and saved-position reader for Wundt Block.
 *
 * The real core is wundt-block/wundt-block-core.js (global WundtBlockCore),
 * copied into src/generated/cores/ at build time. Every number reported here
 * comes from it. See _shared.ts for the module shape.
 *
 * Both strips are built from the four raw slider values:
 *   R = radius/100 * 320, D = gap/100 * 320,
 *   alpha = pi * sweep/1000, K = lower/100,
 * so the second strip at the stacked start is only the first slid straight
 * down by D: a translation, hence congruent in width, height, area and
 * perimeter. When stacked and aligned, the upper strip's lower edge and the
 * lower strip's top edge lie on the same circle, but the top edge spans
 * 2*alpha against the lower edge's 2*K*alpha, leaving 2*R*alpha*(1-K) of
 * arc exposed in total -- the extra neighbouring arc that fools the eye.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type SliderKey = "radius" | "gap" | "sweep" | "lower";
type Raw = Record<SliderKey, number>;
type Point = { x: number; y: number };
type State = Raw & { centres: Point[]; order: number[]; moves: number };

type Derived = {
  Rcoef: number;
  Dcoef: number;
  AlphaCoef: number;
  Kcoef: number;
  R: number;
  D: number;
  Alpha: number;
  K: number;
  N: number;
  X: number;
  Y: number;
};

type Lamina = {
  index: number;
  centre: Point;
  handle: Point;
  points: Point[];
  bbox: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number };
  area: number;
  perimeter: number;
  topArc: { centre: Point; radius: number; halfAngle: number };
  bottomArc: { centre: Point; radius: number; halfAngle: number };
  topChord: number;
  bottomChord: number;
  topArcLength: number;
  bottomArcLength: number;
  middleThickness: number;
};

type Core = {
  BOARD: { width: number; height: number };
  DEFAULTS: Raw;
  LIMITS: Record<SliderKey, [number, number]>;
  OPTIONS: SliderKey[];
  start(options?: Partial<Raw>): State;
  derived(raw: Raw): Derived;
  lamina(state: State, index: number): Lamina;
  moveLamina(state: State, index: number, dx: number, dy: number): State;
  edgesShareCircle(state: State): boolean;
  describe(state: State): string;
};

const SLIDERS: SliderKey[] = ["radius", "gap", "sweep", "lower"];
const STATE_FIELDS = ["radius", "gap", "sweep", "lower", "centres", "order", "moves"] as const;
const MAX_DISPLACEMENT = 1000;

const core = (): Core =>
  (cores as unknown as Record<string, { WundtBlockCore: Core }>)["wundt-block"].WundtBlockCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const close = (a: number, b: number): boolean =>
  Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

/** Saved positions and arguments have exactly the fields the page/core use; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function checkUnknownArgs(args: Json, allowed: readonly string[]): void {
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
}

function validateSlider(C: Core, key: SliderKey, value: unknown, label: string): number {
  const [lo, hi] = C.LIMITS[key];
  if (typeof value !== "number" || !Number.isInteger(value) || value < lo || value > hi) {
    throw new Error(`${label} must be an integer in ${lo}..${hi}`);
  }
  return value;
}

/** Optional slider arguments, defaulting to the core's opening values. */
function rawFromArgs(C: Core, args: Json, extra: readonly string[] = []): Raw {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  checkUnknownArgs(args, [...SLIDERS, ...extra]);
  const raw: Raw = { ...C.DEFAULTS };
  for (const key of SLIDERS) {
    if (key in args) raw[key] = validateSlider(C, key, args[key], `argument "${key}"`);
  }
  return raw;
}

function validateDisplacement(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || Math.abs(value) > MAX_DISPLACEMENT) {
    throw new Error(`${label} must be a finite number in -${MAX_DISPLACEMENT}..${MAX_DISPLACEMENT}`);
  }
  return value;
}

function laminaSummary(l: Lamina) {
  return {
    index: l.index,
    centre: { x: r6(l.centre.x), y: r6(l.centre.y) },
    handle: { x: r6(l.handle.x), y: r6(l.handle.y) },
    width: r6(l.bbox.width),
    height: r6(l.bbox.height),
    area: r6(l.area),
    perimeter: r6(l.perimeter),
    topChord: r6(l.topChord),
    bottomChord: r6(l.bottomChord),
    topArcLength: r6(l.topArcLength),
    bottomArcLength: r6(l.bottomArcLength),
    middleThickness: r6(l.middleThickness),
    pointCount: l.points.length,
  };
}

/** What the core measures for a position: derived sliders, both strips, and the shared-circle test. */
function report(C: Core, state: State) {
  const p = C.derived(state);
  const a = C.lamina(state, 0);
  const b = C.lamina(state, 1);
  const upper = C.lamina(state, state.order[0]);
  const lower = C.lamina(state, state.order[1]);
  const exposedArcLength = lower.topArcLength - upper.bottomArcLength;
  const alphaDeg = (p.Alpha * 180) / Math.PI;
  return {
    radius: state.radius,
    gap: state.gap,
    sweep: state.sweep,
    lower: state.lower,
    R: r6(p.R),
    D: r6(p.D),
    alphaDeg: r6(alphaDeg),
    K: r6(p.K),
    stepsPerArc: p.N,
    derived: {
      R: r6(p.R),
      D: r6(p.D),
      Alpha: r6(p.Alpha),
      alphaDeg: r6(alphaDeg),
      K: r6(p.K),
      stepsPerArc: p.N,
      outlinePointsPerLamina: a.points.length,
      stackedCentreX: p.X,
      stackedTopCentreY: p.Y,
    },
    width: r6(a.bbox.width),
    height: r6(a.bbox.height),
    area: r6(a.area),
    perimeter: r6(a.perimeter),
    laminas: [laminaSummary(a), laminaSummary(b)],
    congruent:
      close(a.bbox.width, b.bbox.width) &&
      close(a.bbox.height, b.bbox.height) &&
      close(a.area, b.area) &&
      close(a.perimeter, b.perimeter),
    centreSeparation: {
      dx: r6(state.centres[1].x - state.centres[0].x),
      dy: r6(state.centres[1].y - state.centres[0].y),
    },
    edgesShareCircle: C.edgesShareCircle(state),
    exposedArcLength: r6(exposedArcLength),
    exposedArcPerEnd: r6(exposedArcLength / 2),
    description: C.describe(state),
  };
}

function readState(C: Core, source: Json): State {
  const label = "saved Wundt Block position";
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, STATE_FIELDS, label);

  const raw = {} as Raw;
  for (const key of SLIDERS) {
    raw[key] = validateSlider(C, key, source[key], `${label} ${key}`);
  }

  if (!Array.isArray(source.centres) || source.centres.length !== 2) {
    throw new Error(`${label} centres must be an array of two {x, y} points`);
  }
  const centres = source.centres.map((value, i) => {
    const centreLabel = `${label} centres[${i}]`;
    if (!isPlain(value)) throw new Error(`${centreLabel} must be an object`);
    exactFields(value, ["x", "y"], centreLabel);
    for (const coord of ["x", "y"] as const) {
      if (typeof value[coord] !== "number" || !Number.isFinite(value[coord])) {
        throw new Error(`${centreLabel} ${coord} must be a finite number`);
      }
    }
    return { x: value.x as number, y: value.y as number };
  });

  const order = source.order;
  if (
    !Array.isArray(order) ||
    order.length !== 2 ||
    !order.every((v) => v === 0 || v === 1) ||
    new Set(order).size !== 2
  ) {
    throw new Error(`${label} order must be a permutation of [0, 1]`);
  }

  const moves = source.moves;
  if (typeof moves !== "number" || !Number.isInteger(moves) || moves < 0) {
    throw new Error(`${label} moves must be a non-negative integer`);
  }

  // The core's position is plain data: rebuild the opening stack from the
  // saved sliders with start(), then put the saved centres, stacking order
  // and move count back on it, exactly as the page saved them.
  return { ...C.start(raw), centres, order: [...order], moves };
}

export function actions(): GameActions {
  return {
    measure: {
      describe:
        "Measure both Wundt Block strips for slider values with the real core: R, D, alpha, K, width, height, area, perimeter and arc lengths, showing the two laminas are congruent translates. Optional integer sliders radius (20..398), gap (1..55), sweep (20..150) and lower (80..95) default to the opening 200, 15, 100 and 90.",
      args: '{ "radius": 200, "gap": 15, "sweep": 100, "lower": 90 }',
      run: (args) => {
        const C = core();
        const state = C.start(rawFromArgs(C, args));
        return {
          ...report(C, state),
          note: "Both laminas are built from the same numbers and the second is only the first translated, so no slider setting can make one strip longer than the other.",
        };
      },
    },
    touching_edges: {
      describe:
        "Start from the stacked Wundt Block position and move the lower lamina by (dx, dy) with the real core, then test whether the touching edges lie on the same circle and how much of the lower strip's top arc sticks out beyond the upper strip's bottom arc. Optional sliders as in measure, plus dx and dy in -1000..1000 (both default to 0).",
      args: '{ "dx": 5, "dy": 0 }',
      run: (args) => {
        const C = core();
        const raw = rawFromArgs(C, args, ["dx", "dy"]);
        const dx = "dx" in args ? validateDisplacement(args.dx, 'argument "dx"') : 0;
        const dy = "dy" in args ? validateDisplacement(args.dy, 'argument "dy"') : 0;
        const state = C.moveLamina(C.start(raw), 1, dx, dy);
        return {
          ...report(C, state),
          displacement: { dx, dy },
          centres: state.centres.map((c) => ({ x: r6(c.x), y: r6(c.y) })),
          note: "The touching edges share a circle only when the lower centre is exactly D below the upper centre with the same x; the exposed arc totals 2*R*alpha*(1-K), which is the extra neighbouring arc that makes the lower strip look longer.",
        };
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Wundt Block state version ${stateVersion}`);
  const C = core();
  const rebuilt = readState(C, state);
  return {
    stateVersion,
    centres: rebuilt.centres.map((c) => ({ x: c.x, y: c.y })),
    order: [...rebuilt.order],
    moves: rebuilt.moves,
    ...report(C, rebuilt),
    note: "Wundt Block is a demo with no win or loss: the saved sliders and centres are fed to WundtBlockCore, which measures both strips as congruent translates; the touching edges share a circle only in the aligned stacked placement.",
  };
}
