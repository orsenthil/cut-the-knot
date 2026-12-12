/*
 * run_game_logic actions and saved-position reader for Napoleon Generalized.
 *
 * Everything is computed with the game's real core
 * (nap-gen/nap-gen-core.js, copied into src/generated/cores/ at build time as
 * cores["nap-gen"]). A triangle ABC has three apexes A2, B2, C2, one on each
 * side; dragging any of the six points makes the core move the other apexes
 * to keep the chosen kind of tie (Kiepert, isogonal, or Morley's 3rd kind),
 * and the three lines AA2, BB2, CC2 are called concurrent when their three
 * pairwise crossings have a perimeter under 6 board units (the applet's
 * AllCross). Coordinates are the page's board units: x to the right, y
 * downwards, canvas 400 x 300. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface NapState { mode: number; long: boolean; arcs: boolean; V: Pt[][]; }
type Arc = [number[], number[], number[], number];

interface NapGenCoreType {
  W: number;
  H: number;
  MODES: string[];
  CROSS_LIMIT: number;
  start(): NapState;
  move(s: NapState, row: number, k: number, x: number, y: number): NapState;
  setMode(s: NapState, mode: number): NapState;
  setLong(s: NapState, on: boolean): NapState;
  arcList(mode: number): Arc[];
  measures(s: NapState): { mode: string; meet: boolean; spread: number | null; point: Pt | null };
  describe(s: NapState): string;
  allCross(V: Pt[][]): boolean;
  crossings(V: Pt[][]): Pt[];
  signedAngle(a: Pt, b: Pt, c: Pt): number;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): NapGenCoreType => {
  const entry = (cores as unknown as Record<string, { NapGenCore: NapGenCoreType } | undefined>)["nap-gen"];
  if (!entry?.NapGenCore) {
    throw new Error(
      'the generated cores have no "nap-gen" entry yet: add ' +
      '"nap-gen/nap-gen-core.js": ["NapGenCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.NapGenCore;
};

const NAMES = [["A", "B", "C"], ["A2", "B2", "C2"]];
const POINT_KEYS = ["A", "B", "C", "A2", "B2", "C2"];
const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt, f: (v: number) => number = r3): Pt | null =>
  finite(p.x) && finite(p.y) ? { x: f(p.x), y: f(p.y) } : null;

const NOTE =
  "Board units: x to the right, y downwards, canvas 400 x 300. A, B, C are the triangle and A2, B2, C2 the three apexes. " +
  "The lines AA2, BB2, CC2 count as meeting (the eyes open and arcs are drawn) when their three pairwise crossings have " +
  "a perimeter (spread) under 6. Each arc is the angle at a vertex between two named points, in degrees; " +
  "the page marks equal angles with the same number of strokes (in Kiepert mode the six angles come in equal groups, not all equal).";

const modeIndex = (C: NapGenCoreType, v: unknown): number => {
  if (v === undefined || v === null) return 0;
  const i = typeof v === "string" ? C.MODES.indexOf(v.toLowerCase()) : -1;
  if (i < 0) throw new Error(`argument "mode" must be one of ${C.MODES.join(", ")}, got ${JSON.stringify(v)}`);
  return i;
};

const nameOf = (r: number, k: number): string => NAMES[r][k];

/** The equal-angle arcs the page would draw for this mode, with the angle each measures. */
function arcReport(C: NapGenCoreType, s: NapState) {
  return C.arcList(s.mode).map(([v, p, q, strokes]) => ({
    angle: `${nameOf(v[0], v[1])}: ${nameOf(p[0], p[1])} to ${nameOf(q[0], q[1])}`,
    strokes,
    degrees: r3((Math.abs(C.signedAngle(s.V[v[0]][v[1]], s.V[p[0]][p[1]], s.V[q[0]][q[1]])) * 180) / Math.PI),
  }));
}

/** The picture the core computes from a position, rounded for reading. */
function summary(C: NapGenCoreType, s: NapState): Json {
  const m = C.measures(s);
  const broken = s.V.some((row) => row.some((p) => !finite(p.x) || !finite(p.y)));
  const points: Json = {};
  POINT_KEYS.forEach((key, i) => { points[key] = pt(s.V[Math.floor(i / 3)][i % 3]); });
  const cross = broken ? [] : C.crossings(s.V);
  const arcs = broken ? [] : arcReport(C, s);
  return {
    mode: m.mode,
    extendLines: s.long,
    ...points,
    crossings: cross.map((p) => pt(p)),
    spread: m.spread === null ? null : r3(m.spread),
    crossLimit: C.CROSS_LIMIT,
    linesMeet: m.meet,
    linesMeetByRecomputation: broken ? null : C.allCross(s.V),
    meetingPoint: m.point ? pt(m.point) : null,
    arcs,
    status: C.describe(s),
  };
}

const landmarks = (C: NapGenCoreType, s: NapState) => {
  const m = C.measures(s);
  return {
    linesMeet: m.meet,
    spread: m.spread === null ? null : r3(m.spread),
    meetingPoint: m.point ? pt(m.point) : null,
    apexes: { A2: pt(s.V[1][0]), B2: pt(s.V[1][1]), C2: pt(s.V[1][2]) },
  };
};

/** Six [x, y] pairs as the page's points, in the order A, B, C, A2, B2, C2. */
function pointsFrom(C: NapGenCoreType, base: NapState, raw: unknown): NapState {
  if (raw === undefined || raw === null) return base;
  if (!Array.isArray(raw) || raw.length !== 6) {
    throw new Error(`argument "points" must be 6 [x, y] pairs in the order A, B, C, A2, B2, C2, got ${JSON.stringify(raw)}`);
  }
  const V = base.V.map((row) => row.map((p) => ({ ...p })));
  raw.forEach((v, i) => {
    if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
      throw new Error(`points[${i}] must be a pair of finite numbers, got ${JSON.stringify(v)}`);
    }
    V[Math.floor(i / 3)][i % 3] = { x: v[0] as number, y: v[1] as number };
  });
  return { ...base, V };
}

export function actions(): GameActions {
  return {
    construction: {
      describe:
        "Describe a Napoleon-generalized picture: give the tie `mode` (kiepert, isogonal or morley) and optionally the six points A, B, C, A2, B2, C2 exactly as placed (no drag is applied, so the apexes are not recomputed). Returns the three pairwise crossings of AA2, BB2, CC2, their spread against the 6-unit limit, whether the lines count as meeting, and the equal-angle arcs in degrees. Omit `points` for the opening position.",
      args: '{ "mode": "kiepert", "points": [[100, 163], [200, 100], [233, 162], [257, 124], [177, 202], [154, 93]] }',
      run: (args) => {
        const C = core();
        const s = pointsFrom(C, C.setMode(C.start(), modeIndex(C, args["mode"])), args["points"]);
        return { ...summary(C, s), note: NOTE };
      },
    },

    drag_point: {
      describe:
        "From the opening position in the chosen `mode`, drag one of A, B, C, A2, B2, C2 to board x, y and let the core move the other apexes as the page does. Returns the position before and after, whether the three lines now meet and the spread of their crossings.",
      args: '{ "mode": "kiepert", "point": "A", "x": 120, "y": 150 }',
      run: (args) => {
        const C = core();
        const name = String(args["point"] ?? "").toUpperCase();
        const idx = POINT_KEYS.indexOf(name);
        if (idx < 0) throw new Error(`argument "point" must be one of ${POINT_KEYS.join(", ")}, got ${JSON.stringify(args["point"])}`);
        const x = num(args, "x");
        const y = num(args, "y");
        const before = C.setMode(C.start(), modeIndex(C, args["mode"]));
        const after = C.move(before, Math.floor(idx / 3), idx % 3, x, y);
        return {
          dragged: name,
          to: { x, y },
          before: landmarks(C, before),
          after: landmarks(C, after),
          picture: summary(C, after),
          note: "Only a drag recomputes the other apexes. " + NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Napoleon Generalized state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Napoleon Generalized position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Napoleon Generalized position: ${why}`);
  };
  const mode = typeof state.mode === "string" ? C.MODES.indexOf(state.mode) : -1;
  if (mode < 0) bad(`"mode" must be one of ${C.MODES.join(", ")}, got ${JSON.stringify(state.mode)}`);
  if (state.broken === true) {
    return {
      valid: true,
      mode: C.MODES[mode],
      broken: true,
      finished: false,
      note: "Two of the lines have become parallel, so the applet's rule has no answer and the page asks for Reset; no points were saved.",
    };
  }
  const V: Pt[][] = [[], []];
  POINT_KEYS.forEach((key, i) => {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    const p = v as Json;
    V[Math.floor(i / 3)][i % 3] = { x: p.x as number, y: p.y as number };
  });
  const long = state.extendLines;
  const meet = state.meet;
  if (typeof long !== "boolean") bad(`"extendLines" must be true or false, got ${JSON.stringify(long)}`);
  if (typeof meet !== "boolean") bad(`"meet" must be true or false, got ${JSON.stringify(meet)}`);
  const s: NapState = { mode, long: long as boolean, arcs: meet as boolean, V };
  return {
    valid: true,
    savedMeet: meet,
    ...summary(C, s),
    result: null,
    finished: null,
    note:
      "An exploration with no win or loss. savedMeet is the page's own flag; linesMeetByRecomputation reruns the core's " +
      "concurrency test on the saved points, and the two differ only for the opening position, where no drag has run the test yet. " +
      NOTE,
  };
}
