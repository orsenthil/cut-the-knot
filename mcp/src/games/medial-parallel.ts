/*
 * run_game_logic actions and saved-position reader for Medial Parallel.
 *
 * Everything is computed with the game's real core
 * (medial-parallel/medial-parallel-core.js, copied into src/generated/cores/
 * at build time as cores["medial-parallel"]). Take a triangle ABC and a point
 * P on side AB. Draw through P the parallel to BC until it meets CA, from
 * there the parallel to AB until it meets BC, then the parallel to CA, and so
 * on round the triangle six times (BC, AB, CA, BC, AB, CA). The sixth
 * parallel always ends exactly at P, whatever the triangle and wherever P is;
 * when P is the midpoint of AB the path collapses to the medial triangle.
 * P = t*A + (1-t)*B. Coordinates are the page's units: x to the right, y
 * downwards, canvas 400 x 250. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface MPState {
  A: Pt; B: Pt; C: Pt;
  t: number;
  showMedial: boolean;
  showMedians: boolean;
}

interface Computed {
  A: Pt; B: Pt; C: Pt; P: Pt; Ma: Pt; Mb: Pt; Mc: Pt;
  path: Pt[] | null;
  valid: boolean;
  gap: number;
}

interface MPCoreType {
  WIDTH: number;
  HEIGHT: number;
  START_T: number;
  start(): MPState;
  withCorner(state: MPState, name: "A" | "B" | "C", p: Pt): MPState;
  withPoint(state: MPState, p: Pt): MPState;
  withOption(state: MPState, name: string, on: boolean): MPState;
  fractionOf(state: MPState, p: Pt): number;
  compute(state: MPState): Computed;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): MPCoreType => {
  const entry = (cores as unknown as Record<string, { MedialParallelCore: MPCoreType } | undefined>)["medial-parallel"];
  if (!entry?.MedialParallelCore) {
    throw new Error(
      'the generated cores have no "medial-parallel" entry yet: add ' +
      '"medial-parallel/medial-parallel-core.js": ["MedialParallelCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.MedialParallelCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt3 = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const NOTE =
  "Board units: x to the right, y downwards, canvas 400 x 250. P = t*A + (1-t)*B on side AB. The path P, Q1 .. Q6 " +
  "follows the parallels to BC, AB, CA, BC, AB, CA; the sixth ends at P (closingGap is how far it misses, near zero " +
  "when the theorem holds). At t = 1/2 the path folds onto the medial triangle (the side midpoints).";

/** The picture the core computes from a position, rounded for reading. */
function summary(C: MPCoreType, s: MPState): Json {
  const c = C.compute(s);
  const path = c.path;
  const closing = path ? Math.hypot(path[6].x - c.P.x, path[6].y - c.P.y) : null;
  const midpoint = Math.abs(s.t - 0.5) < 1e-9;
  return {
    corners: { A: pt3(s.A), B: pt3(s.B), C: pt3(s.C) },
    t: r6(s.t),
    P: pt3(c.P),
    pathDefined: c.valid,
    path: path ? path.map(pt3) : null,
    closingGap: closing === null ? null : r6(closing),
    pathCloses: closing === null ? null : closing < 1e-6,
    medialTriangle: { Ma: pt3(c.Ma), Mb: pt3(c.Mb), Mc: pt3(c.Mc) },
    pIsMidpointOfAB: midpoint,
    pathIsMedialTriangle: path && midpoint
      ? [path[1], path[2], path[3]].every((q) => [c.Ma, c.Mb, c.Mc].some((m) => Math.hypot(q.x - m.x, q.y - m.y) < 1e-6))
      : null,
  };
}

function finitePt(v: unknown, what: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" || !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
    throw new Error(`${what} must be a point with finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

/** The opening triangle, with any of A, B, C moved (kept inside the canvas as a drag is) and t set. */
function stateFromArgs(C: MPCoreType, args: Json): MPState {
  let s = C.start();
  for (const name of ["A", "B", "C"] as const) {
    if (args[name] !== undefined && args[name] !== null) s = C.withCorner(s, name, finitePt(args[name], `argument "${name}"`));
  }
  if (args["t"] !== undefined && args["t"] !== null) {
    const t = num(args, "t");
    if (t < 0 || t > 1) throw new Error(`argument "t" must be between 0 and 1, got ${t}`);
    s = { ...s, t };
  }
  return s;
}

export function actions(): GameActions {
  return {
    construction: {
      describe:
        "Run the six parallels from P on side AB round a triangle and return the path P, Q1 .. Q6, how far the sixth lands from P (it closes for every triangle and every P), and the medial triangle. Corners A, B, C are {x, y} on the 400 x 250 canvas and t in [0, 1] places P = t*A + (1-t)*B; omit any to use the opening picture (t = 0.3).",
      args: '{ "A": { "x": 275.17, "y": 208.33 }, "B": { "x": 127.83, "y": 208.33 }, "C": { "x": 200, "y": 83.33 }, "t": 0.3 }',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args);
        return { ...summary(C, s), note: NOTE };
      },
    },

    drag_p: {
      describe:
        "Drag P to board x, y from the opening triangle (the page projects it onto the nearest point of segment AB, so `t` is where it actually landed) and show that the path still closes on P. At the midpoint of AB the path is the medial triangle.",
      args: '{ "x": 201.5, "y": 208.33 }',
      run: (args) => {
        const C = core();
        const x = num(args, "x");
        const y = num(args, "y");
        const before = C.start();
        const after = C.withPoint(before, { x, y });
        return {
          requested: { x, y },
          tBefore: r6(before.t),
          tAfter: r6(after.t),
          ...summary(C, after),
          note: "P stays on side AB, so only t changes. " + NOTE,
        };
      },
    },
  };
}

function savedState(C: MPCoreType, state: Json): MPState {
  const bad = (why: string): never => {
    throw new Error(`saved Medial Parallel position: ${why}`);
  };
  const corner = (name: string): Pt => {
    const v = state[name];
    if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" || !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
      return bad(`"${name}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    if (v.x < 0 || v.x > C.WIDTH || v.y < 0 || v.y > C.HEIGHT) {
      bad(`"${name}" (${v.x}, ${v.y}) is off the ${C.WIDTH} x ${C.HEIGHT} canvas; the page clamps corners to it`);
    }
    return { x: v.x, y: v.y };
  };
  const t = state["t"];
  if (typeof t !== "number" || !Number.isFinite(t) || t < 0 || t > 1) bad(`"t" must be a number from 0 to 1, got ${JSON.stringify(t)}`);
  const flag = (key: string): boolean => {
    const v = state[key];
    if (typeof v === "boolean") return v;
    return bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
  };
  return { A: corner("A"), B: corner("B"), C: corner("C"), t: t as number, showMedial: flag("showMedial"), showMedians: flag("showMedians") };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Medial Parallel state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Medial Parallel position must be an object with A, B, C, t, showMedial and showMedians");
  const C = core();
  const s = savedState(C, state);
  return {
    valid: true,
    showMedial: s.showMedial,
    showMedians: s.showMedians,
    ...summary(C, s),
    result: null,
    finished: null,
    note:
      "This is an exploration with no win or loss, so there is no result. The two boxes only change what the page draws; " +
      "the path is computed from the corners and t alone. " + NOTE,
  };
}
