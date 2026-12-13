/*
 * run_game_logic actions and saved-position reader for TriPrelim
 * ("A Line Parallel to the Base").
 *
 * The real core is tri-prelim/tri-prelim-core.js, copied into
 * src/generated/cores/ at build time as cores["tri-prelim"]. A triangle ABC
 * has P on CA and Q on CB: through P the line parallel to AQ meets BC at X,
 * and through Q the line parallel to PB meets AC at Y. Writing
 * P = (1-u)A + uC and Q = (1-v)B + vC, both X and Y land at the same fraction
 * k = (1-u)(1-v) from C, so triangle CXY is triangle CBA scaled about C:
 * XY is parallel to AB and |XY| = k|AB|. Coordinates are the page's board
 * units: x to the right, y downwards, canvas 460 x 300. Every number below is
 * computed by that core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface TriState { A: Pt; B: Pt; C: Pt; u: number; v: number; explored: boolean; }
interface Figure { A: Pt; B: Pt; C: Pt; P: Pt; Q: Pt; X: Pt; Y: Pt; k: number; }

interface TriPrelimCoreType {
  VIEW: { x: number; y: number; width: number; height: number };
  PAD: number;
  point(x: number, y: number): Pt;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, t: number): Pt;
  cross(p: Pt, q: Pt): number;
  dot(p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  lerp(p: Pt, q: Pt, t: number): Pt;
  lineIntersection(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  parameterOnSegment(p: Pt, a: Pt, b: Pt): number;
  clampVertex(p: Pt): Pt;
  clampGlider(s: TriState, name: string, p: Pt): number;
  start(): TriState;
  reset(s: TriState): TriState;
  move(s: TriState, name: string, p: Pt): TriState;
  points(s: TriState): { P: Pt; Q: Pt };
  compute(s: TriState): Figure | null;
  result(s: TriState): string | null;
  describe(s: TriState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): TriPrelimCoreType => {
  const entry = (cores as unknown as Record<string, { TriPrelimCore: TriPrelimCoreType } | undefined>)["tri-prelim"];
  if (!entry?.TriPrelimCore) {
    throw new Error(
      'the generated cores have no "tri-prelim" entry yet: add ' +
      '"tri-prelim/tri-prelim-core.js": ["TriPrelimCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.TriPrelimCore;
};

/** The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt): Pt | null =>
  finite(p.x) && finite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const savedPoint = (v: unknown): Pt | null =>
  isPlain(v) && finite(v.x) && finite(v.y) ? { x: r6(v.x), y: r6(v.y) } : null;

/** Below this sine of the angle between XY and AB the two count as parallel. */
const PARALLEL_TOL = 1e-9;

const NOTE =
  "Board units: x to the right, y downwards, canvas 460 x 300. P sits at u of the way from A to C and Q at v from B to C. " +
  "Through P the line parallel to AQ meets BC at X, and through Q the line parallel to PB meets AC at Y; both land at " +
  "k = (1-u)(1-v) from C, so XY is parallel to AB and |XY| = k|AB|.";

const POSITION_NOTE =
  "Track.state saves the triangle, the two side fractions and the page's P, Q, X and Y (null when the parallels do not meet); " +
  "the core rebuilds P, Q, X and Y from A, B, C, u and v. `saved` is what the page stored, everything outside it is the core's " +
  "reading. This is an exploration with no win or loss. " + NOTE;

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** A fraction of a side: the page keeps P and Q on their sides, so 0 to 1. */
function fraction(args: Json, key: string, fallback: number): number {
  const t = num(args, key, fallback);
  if (t < 0 || t > 1) throw new Error(`argument "${key}" must be between 0 and 1, got ${JSON.stringify(t)}`);
  return t;
}

/** A real core state; omitted handles keep the page's opening picture. */
function readState(C: TriPrelimCoreType, args: Json): TriState {
  const d = C.start();
  return {
    A: pointArg(args, "A", d.A),
    B: pointArg(args, "B", d.B),
    C: pointArg(args, "C", d.C),
    u: fraction(args, "u", d.u),
    v: fraction(args, "v", d.v),
    explored: false,
  };
}

/** The picture the core computes from a position, rounded for reading. */
function summary(C: TriPrelimCoreType, s: TriState): Json {
  const g = C.compute(s);
  const { P, Q } = C.points(s);
  if (!g) {
    return {
      P: pt(P), Q: pt(Q), X: null, Y: null,
      k: r6((1 - s.u) * (1 - s.v)),
      XY: null, AB: r6(C.dist(s.A, s.B)), ratio: null,
      parallel: null, parallelSine: null,
      status: C.describe(s),
    };
  }
  const xy = C.dist(g.X, g.Y);
  const ab = C.dist(s.A, s.B);
  const ux = C.sub(g.Y, g.X);
  const ua = C.sub(s.B, s.A);
  const lx = Math.hypot(ux.x, ux.y);
  const la = Math.hypot(ua.x, ua.y);
  const sine = lx && la ? Math.abs(C.cross(ux, ua)) / (lx * la) : null;
  return {
    P: pt(g.P), Q: pt(g.Q), X: pt(g.X), Y: pt(g.Y),
    k: r6(g.k),
    XY: r6(xy),
    AB: r6(ab),
    ratio: ab ? r6(xy / ab) : null,
    parallelSine: sine === null ? null : r6(sine),
    parallel: sine === null ? null : sine < PARALLEL_TOL,
    status: C.describe(s),
  };
}

export function actions(): GameActions {
  return {
    construction: {
      describe:
        "Build the applet's picture for triangle A, B, C (board units on the 460 x 300 canvas) with P at fraction u from A to C and Q at fraction v from B to C: through P draw the line parallel to AQ to meet BC at X, through Q the line parallel to PB to meet AC at Y. Returns P, Q, X, Y, k = (1-u)(1-v), the lengths XY and AB, and whether XY is parallel to AB. Omit any argument for the applet's opening picture.",
      args: '{ "A": [321.6025403784439, 250], "B": [143.39745962155612, 250], "C": [230, 100], "u": 0.3, "v": 0.2 }',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          A: pt(s.A), B: pt(s.B), C: pt(s.C),
          u: r6(s.u), v: r6(s.v),
          ...summary(C, s),
          note: NOTE,
        };
      },
    },

    slide_glider: {
      describe:
        "Start from the opening picture (or the triangle and u, v given) and slide the glider `glider` (P or Q) along its side to fraction t, 0 at A or B and 1 at C, through the core's own move (which clamps to the side). Returns the picture before and after: k and XY change while XY stays parallel to AB.",
      args: '{ "glider": "P", "t": 0.8 }',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const name = String(args["glider"] ?? "").toUpperCase();
        if (name !== "P" && name !== "Q") {
          throw new Error(`argument "glider" must be "P" or "Q", got ${JSON.stringify(args["glider"])}`);
        }
        const t = fraction(args, "t", 0.5);
        const target = C.lerp(name === "P" ? s.A : s.B, s.C, t);
        const after = C.move(s, name, target);
        return {
          glider: name,
          slidTo: r6(t),
          before: { u: r6(s.u), v: r6(s.v), ...summary(C, s) },
          after: { u: r6(after.u), v: r6(after.v), ...summary(C, after) },
          note: "The core projects the target onto the side, so u or v is the clamped fraction actually reached. " + NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then rebuild that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported TriPrelim state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved TriPrelim position must be an object");
  const C = core();
  const bad: (why: string) => never = (why) => {
    throw new Error(`saved TriPrelim position: ${why}`);
  };
  const readPoint = (v: unknown, key: string): Pt => {
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    return { x: v.x, y: v.y };
  };
  const readFraction = (v: unknown, key: string): number => {
    if (!finite(v) || v < 0 || v > 1) bad(`"${key}" must be a number between 0 and 1, got ${JSON.stringify(v)}`);
    return v;
  };
  const A = readPoint(state.A, "A");
  const B = readPoint(state.B, "B");
  const cPt = readPoint(state.C, "C");
  const u = readFraction(state.u, "u");
  const v = readFraction(state.v, "v");
  let explored = false;
  if (state.explored !== undefined) {
    if (typeof state.explored !== "boolean") {
      bad(`"explored" must be true or false, got ${JSON.stringify(state.explored)}`);
    }
    explored = state.explored;
  }
  const s: TriState = { A, B, C: cPt, u, v, explored };
  return {
    stateVersion,
    A: pt(A), B: pt(B), C: pt(cPt),
    u: r6(u), v: r6(v),
    explored,
    // What the page itself stored (null when the saved value is absent or not a point).
    saved: {
      P: savedPoint(state.P), Q: savedPoint(state.Q),
      X: savedPoint(state.X), Y: savedPoint(state.Y),
    },
    // The core's reading of the same position.
    ...summary(C, s),
    result: C.result(s),
    finished: null,
    note: POSITION_NOTE,
  };
}
