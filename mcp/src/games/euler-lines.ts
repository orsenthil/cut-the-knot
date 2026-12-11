/*
 * run_game_logic actions and saved-position reader for Euler Lines in
 * Siamese Triangles.
 *
 * Everything geometric comes from the game's real core
 * (euler-lines/euler-lines-core.js). Three lines through A cross a base line
 * at B, C and D, on a 400 by 360 board with y growing downwards. The core
 * measures how far the Euler line of ACD is from parallel to AB and that of
 * ABC from parallel to AD (both count as parallel within PARALLEL_DEG), and
 * finds the C that makes the first pair parallel. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import type { GameActions, Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface State {
  points: Record<string, Pt>;
  options: Record<string, boolean>;
  moved: boolean;
}

interface Centres { H: Pt; O: Pt; G: Pt; euler: boolean; }

interface Core {
  WIDTH: number; HEIGHT: number; MARGIN: number; MIN_EULER: number; PARALLEL_DEG: number;
  OPTIONS: string[]; POINTS: string[];
  start(): State;
  movePoint(state: State, name: string, p: Pt): State | null;
  crossings(state: State): { A: Pt; B: Pt | null; C: Pt | null; D: Pt | null };
  triangles(state: State): Array<{ name: string; centres: Centres | null }>;
  measure(state: State): { acd: number | null; abc: number | null; parallel: boolean; meet: Pt | null };
  parallelC(state: State): { point?: Pt; any?: boolean; none?: boolean };
  makeParallel(state: State): State | null;
  result(state: State): string | null;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): Core => {
  const entry = (cores as unknown as Record<string, { EulerLinesCore: Core } | undefined>)["euler-lines"];
  if (!entry?.EulerLinesCore) {
    throw new Error(
      'the generated cores have no "euler-lines" entry: add "euler-lines/euler-lines-core.js": ["EulerLinesCore"] ' +
      "to scripts/build-index.mjs and rebuild",
    );
  }
  return entry.EulerLinesCore;
};

const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;
const pt = (p: Pt | null): Pt | null => (p ? { x: r4(p.x), y: r4(p.y) } : null);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function readPoint(v: unknown, what: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || !Number.isFinite(v.x) ||
      typeof v.y !== "number" || !Number.isFinite(v.y)) {
    throw new Error(`${what} must be a point {x, y} with finite numbers, got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

/** The opening figure with any of the six draggable points moved by the core. */
function figure(C: Core, args: Json): State {
  let s = C.start();
  for (const [key, value] of Object.entries(args)) {
    if (!C.POINTS.includes(key)) {
      throw new Error(`unknown argument "${key}"; the points that can be set are ${C.POINTS.join(", ")}`);
    }
    const next = C.movePoint(s, key, readPoint(value, `argument "${key}"`));
    if (!next) throw new Error(`the core would not move "${key}"`);
    s = next;
  }
  return s;
}

/** What the core says about a figure. */
function describe(C: Core, s: State) {
  const x = C.crossings(s);
  const m = C.measure(s);
  const special = C.parallelC(s);
  const { B, C: c, D } = x;
  const average = B && c && D ? { x: (B.x + c.x + D.x) / 3, y: (B.y + c.y + D.y) / 3 } : null;
  return {
    crossings: { A: pt(x.A), B: pt(B), C: pt(c), D: pt(D) },
    cBetweenBAndD: B && c && D ? (B.x - c.x) * (D.x - c.x) + (B.y - c.y) * (D.y - c.y) < 0 : null,
    triangles: C.triangles(s).map((t) => ({
      name: t.name,
      flat: t.centres === null,
      orthocenter: pt(t.centres?.H ?? null),
      circumcenter: pt(t.centres?.O ?? null),
      centroid: pt(t.centres?.G ?? null),
      hasEulerLine: t.centres?.euler ?? false,
    })),
    degreesFromParallel: {
      eulerLineOfACDToAB: m.acd === null ? null : r4(m.acd),
      eulerLineOfABCToAD: m.abc === null ? null : r4(m.abc),
    },
    bothParallel: m.parallel,
    eulerLinesMeet: pt(m.meet),
    averageOfBCD: pt(average),
    meetDistanceFromAverage: m.meet && average ? r4(Math.hypot(m.meet.x - average.x, m.meet.y - average.y)) : null,
    specialC: special.point
      ? { kind: "one point", point: pt(special.point) }
      : { kind: special.any ? "every C works" : "none", point: null },
  };
}

const conventions = (C: Core): string =>
  `Board units, y downwards. "Parallel" means within ${C.PARALLEL_DEG} degrees. An angle is null when that triangle ` +
  `is flat or its H and O are at most ${C.MIN_EULER} unit apart (as when equilateral), or the paired side's end ` +
  "does not exist. A triangle also counts as flat when a corner is missing (its line is parallel " +
  "to the base). eulerLinesMeet is given only when both are parallel; for exactly parallel lines it is " +
  "(B+C+D)/3, which is on the base line.";

export function actions(): GameActions {
  return {
    measure_figure: {
      describe:
        "Start from the opening figure, move any of the points A, baseRight, baseLeft, endB, endC, endD (kept on the 400 by 360 board), and report B, C, D, each shown triangle's H, O, G, how far the two Euler lines are from parallel, and the special position of C.",
      args: '{ "A": { "x": 160, "y": 40 }, "endC": { "x": 240, "y": 340 } }',
      run: (args) => {
        const C = core();
        const s = figure(C, args);
        return { points: s.points, ...describe(C, s), note: conventions(C) };
      },
    },
    make_parallel: {
      describe:
        "Set up a figure as in measure_figure, then press the page's \"Make them parallel\": the core turns line AC through the special C for these A, B and D, and the result is measured.",
      args: '{ "A": { "x": 120, "y": 60 } }',
      run: (args) => {
        const C = core();
        const before = figure(C, args);
        const after = C.makeParallel(before);
        const s = after ?? before;
        return {
          turned: after !== null,
          points: s.points,
          ...describe(C, s),
          note:
            (after ? "" : "Line AC was not turned: the core found no single usable C (see specialC). ") +
            conventions(C),
        };
      },
    },
  };
}

/** Rebuild the page's saved state, refusing anything the page could not have saved. */
function savedState(C: Core, state: Json): State {
  const where = "saved Euler Lines position";
  if (!isPlain(state)) throw new Error(`${where} must be an object with points, options and moved`);
  const { points, options, moved } = state;
  if (!isPlain(points)) throw new Error(`${where} needs "points", got ${JSON.stringify(points)}`);
  if (!isPlain(options)) throw new Error(`${where} needs "options", got ${JSON.stringify(options)}`);
  if (typeof moved !== "boolean") throw new Error(`${where} "moved" must be true or false, got ${JSON.stringify(moved)}`);
  const s: State = { points: {}, options: {}, moved };
  for (const key of C.POINTS) {
    const p = readPoint(points[key], `${where} "points.${key}"`);
    const slack = 1e-6;
    if (p.x < C.MARGIN - slack || p.x > C.WIDTH - C.MARGIN + slack ||
        p.y < C.MARGIN - slack || p.y > C.HEIGHT - C.MARGIN + slack) {
      throw new Error(`${where} "points.${key}" is off the board: ${JSON.stringify(p)}`);
    }
    s.points[key] = p;
  }
  for (const key of C.OPTIONS) {
    const on = options[key];
    if (typeof on !== "boolean") {
      throw new Error(`${where} "options.${key}" must be true or false, got ${JSON.stringify(on)}`);
    }
    s.options[key] = on;
  }
  return s;
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Euler Lines state version ${stateVersion}`);
  const C = core();
  const s = savedState(C, state);
  return {
    points: s.points,
    options: s.options,
    moved: s.moved,
    eulerLinesShown: s.options.euler,
    ...describe(C, s),
    explored: C.result(s) === "done",
    note: "A demonstration with no win or loss; it counts as explored once something has moved with Euler lines ticked. " +
      conventions(C),
  };
}
