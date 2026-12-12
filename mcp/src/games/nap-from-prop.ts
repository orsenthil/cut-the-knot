/*
 * run_game_logic actions and saved-position reader for Napoleon's Propeller.
 *
 * Everything is computed with the game's real core
 * (nap-from-prop/nap-from-prop-core.js, copied into src/generated/cores/ at
 * build time as cores["nap-from-prop"]). Three points P0, P1, P2 sit around a
 * centre O. Turning each Pi about O through 60 degrees gives Bi, so O, Pi, Bi
 * is an equilateral triangle (a blade of the propeller). The midpoints Mi of
 * Bi and P(i+1) always form an equilateral triangle, wherever the Pi are,
 * because Mi = (d Pi + P(i+1)) / 2 with d the 60 degree turn, and
 * M0 + j^2 M1 + j M2 = 0 for j the 120 degree turn. Board coordinates are the
 * page's: x to the right, y downwards, on a 400 by 250 board with O at its
 * centre. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface NapState { P: Pt[]; three: boolean; two: boolean; }
interface Sides { s: number[]; equilateral: boolean; degenerate: boolean; }
interface Layers { fills: boolean; blades: boolean; bTriangle: boolean; pTriangle: boolean; mids: boolean; }
interface Measures { B: Pt[]; M: Pt[]; mid: Sides; p: Sides; b: Sides; }

interface NapCoreType {
  W: number;
  H: number;
  CENTRE: Pt;
  RADIUS: number;
  N: number;
  start(rand?: () => number): NapState;
  layers(state: NapState): Layers;
  measurements(state: NapState): Measures;
  withPoint(state: NapState, i: number, p: Pt): NapState;
  withOption(state: NapState, name: "three" | "two", on: boolean): NapState;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): NapCoreType => {
  const entry = (cores as unknown as Record<string, { NapFromPropCore: NapCoreType } | undefined>)["nap-from-prop"];
  if (!entry?.NapFromPropCore) {
    throw new Error(
      'the generated cores have no "nap-from-prop" entry yet: add ' +
      '"nap-from-prop/nap-from-prop-core.js": ["NapFromPropCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.NapFromPropCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const NOTE =
  "Board units: x to the right, y downwards, 400 x 250 with O at the centre (200, 125). Bi is Pi turned 60 degrees about O; " +
  "Mi is the midpoint of Bi and P(i+1). The blue triangle M0 M1 M2 is equilateral for any three points, so its three sides " +
  "are equal up to rounding; B0 B1 B2 is an equal copy of P0 P1 P2 turned through 60 degrees.";

function sidesOut(t: Sides) {
  return { sides: t.s.map(r6), equilateral: t.equilateral, degenerate: t.degenerate };
}

/** The picture the core computes from a position, rounded for reading. */
function summary(C: NapCoreType, s: NapState): Json {
  const m = C.measurements(s);
  const spread = Math.max(...m.mid.s) - Math.min(...m.mid.s);
  return {
    P: s.P.map(pt),
    B: m.B.map(pt),
    midpoints: m.M.map(pt),
    midTriangle: { ...sidesOut(m.mid), spread: r6(spread) },
    pTriangle: sidesOut(m.p),
    bTriangle: sidesOut(m.b),
    bCopiesP: m.b.s.every((v, i) => Math.abs(v - m.p.s[i]) <= 1e-9 * Math.max(1, v)),
    options: { three: s.three, two: s.two },
    layers: C.layers(s),
  };
}

function pointFrom(v: unknown, what: string): Pt {
  if (!Array.isArray(v) && !isPlain(v)) throw new Error(`${what} must be [x, y] or {x, y}, got ${JSON.stringify(v)}`);
  const [x, y] = Array.isArray(v) ? v : [v.x, v.y];
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${what} must have finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** Three [x, y] points as the page's dots, each as the core takes them. */
function stateFromPoints(C: NapCoreType, args: Json): NapState {
  const raw = args["points"];
  let s: NapState = { ...C.start(() => 0), three: true, two: true };
  if (raw === undefined || raw === null) return s;
  if (!Array.isArray(raw) || raw.length !== C.N) {
    throw new Error(`argument "points" must be ${C.N} [x, y] pairs, got ${JSON.stringify(raw)}`);
  }
  raw.forEach((v, i) => {
    s = C.withPoint(s, i, pointFrom(v, `points[${i}]`));
  });
  return s;
}

export function actions(): GameActions {
  return {
    propeller: {
      describe:
        "Give three points P0, P1, P2 and return what the core builds: the turned points B0 to B2, the midpoints M0 to M2 of Bi and P(i+1), and the side lengths of the blue midpoint triangle (always equilateral), of P0 P1 P2 and of B0 B1 B2 (an equal copy of P0 P1 P2). Omit `points` for the core's start with a fixed random source (all three points at the top of the circle).",
      args: '{ "points": [[135, 173], [197, 42], [148, 60]] }',
      run: (args) => {
        const C = core();
        const s = stateFromPoints(C, args);
        return { ...summary(C, s), note: NOTE };
      },
    },

    drag_point: {
      describe:
        "Drag one point (index 0, 1 or 2) to board x, y from the given or opening points and compare the midpoint triangle before and after: its side stays equal in all three places, only its size and place change.",
      args: '{ "index": 0, "x": 120, "y": 200, "points": [[135, 173], [197, 42], [148, 60]] }',
      run: (args) => {
        const C = core();
        const index = Number(args["index"]);
        if (!Number.isInteger(index) || index < 0 || index >= C.N) {
          throw new Error(`argument "index" must be 0, 1 or 2, got ${JSON.stringify(args["index"])}`);
        }
        const to = pointFrom({ x: args["x"], y: args["y"] }, "x and y");
        const before = stateFromPoints(C, args);
        const after = C.withPoint(before, index, to);
        const a = C.measurements(before);
        const b = C.measurements(after);
        return {
          point: index,
          from: pt(before.P[index]),
          to: pt(to),
          before: { midpoints: a.M.map(pt), sides: a.mid.s.map(r6), equilateral: a.mid.equilateral },
          after: { midpoints: b.M.map(pt), sides: b.mid.s.map(r6), equilateral: b.mid.equilateral },
          note: NOTE,
        };
      },
    },
  };
}

function savedState(C: NapCoreType, state: Json): NapState {
  const bad = (why: string): never => {
    throw new Error(`saved Napoleon's Propeller position: ${why}`);
  };
  const raw = state["P"];
  if (!Array.isArray(raw) || raw.length !== C.N) bad(`"P" must be ${C.N} points, got ${JSON.stringify(raw)}`);
  const P = (raw as unknown[]).map((v, i) => {
    if (!isPlain(v)) return bad(`P[${i}] must be a point with x and y, got ${JSON.stringify(v)}`);
    const { x, y } = v;
    if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
      return bad(`P[${i}] must have finite x and y, got ${JSON.stringify(v)}`);
    }
    if (x < 0 || x > C.W || y < 0 || y > C.H) bad(`P[${i}] (${x}, ${y}) is off the ${C.W} by ${C.H} board`);
    return { x, y };
  });
  const flag = (key: "three" | "two"): boolean => {
    const v = state[key];
    if (typeof v === "boolean") return v;
    return bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
  };
  return { P, three: flag("three"), two: flag("two") };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Napoleon's Propeller state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Napoleon's Propeller position must be an object with P, three and two");
  const C = core();
  const s = savedState(C, state);
  const shown = C.layers(s).mids;
  return {
    valid: true,
    ...summary(C, s),
    shown,
    result: null,
    finished: null,
    note:
      "This is an exploration with no win or loss, so there is no result. " +
      (shown ? "" : "Neither option is ticked, so the page draws no triangles. ") +
      NOTE,
  };
}
