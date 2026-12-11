/*
 * run_game_logic actions and saved-position reader for Fejér's Solution
 * (Fagnano's problem).
 *
 * Everything is worked out by the game's real core (fejer/fejer-core.js,
 * cores["fejer"]). A position is the corners A, B, C, the ratios tP, tQ, tR
 * that place P on line BC, Q on CA and R on AB, and the Hint tick. The core's
 * measure() mirrors P in CA (P') and in AB (P'') and compares the way round
 * PQR with the straight line P'P''; best() says where that line crosses the
 * other two lines. It is a demonstration: there is no win or loss. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface FejerState {
  A: Pt; B: Pt; C: Pt;
  tP: number; tQ: number; tR: number;
  hint: boolean;
}

interface FejerMeasure {
  P: Pt; Q: Pt; R: Pt; P1: Pt; P2: Pt;
  perimeter: number; path: number; straight: number;
  feet: Pt[];
  isStraight: boolean; atFoot: boolean; inside: boolean; acute: boolean;
}

interface FejerCoreType {
  BOX: { x0: number; x1: number; y0: number; y1: number };
  start(): FejerState;
  measure(state: FejerState): FejerMeasure;
  best(state: FejerState): { tQ: number; tR: number } | null;
  largestAngle(state: FejerState): number;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): FejerCoreType => {
  const entry = (cores as unknown as Record<string, { FejerCore: FejerCoreType } | undefined>)["fejer"];
  if (!entry?.FejerCore) {
    throw new Error(
      'the generated cores have no "fejer" entry: add "fejer/fejer-core.js": ["FejerCore"] to the CORES list in scripts/build-index.mjs and rebuild',
    );
  }
  return entry.FejerCore;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A corner as the page keeps it: whole board units inside the drag box. */
function corner(C: FejerCoreType, v: unknown, what: string): Pt {
  const { x0, x1, y0, y1 } = C.BOX;
  if (!isPlain(v) || !Number.isInteger(v.x) || !Number.isInteger(v.y)) {
    throw new Error(`${what} must be a point {x, y} in whole board units, got ${JSON.stringify(v)}`);
  }
  const x = v.x as number;
  const y = v.y as number;
  if (x < x0 || x > x1 || y < y0 || y > y1) {
    throw new Error(`${what} must have x from ${x0} to ${x1} and y from ${y0} to ${y1}, got (${x}, ${y})`);
  }
  return { x, y };
}

function distinct(s: FejerState, what: string): void {
  const same = (p: Pt, q: Pt) => p.x === q.x && p.y === q.y;
  if (same(s.A, s.B) || same(s.B, s.C) || same(s.C, s.A)) {
    throw new Error(`${what}: the corners A, B and C must be three different points`);
  }
}

/** Corners are whole numbers, so a flat triangle has a cross product of exactly 0. */
const flat = ({ A, B, C }: FejerState): boolean =>
  (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x) === 0;

/** The position the arguments describe; anything left out is the opening picture's. */
function fromArgs(C: FejerCoreType, args: Json): FejerState {
  const s = C.start();
  for (const name of ["A", "B", "C"] as const) {
    if (args[name] !== undefined && args[name] !== null) s[name] = corner(C, args[name], `argument "${name}"`);
  }
  for (const key of ["tP", "tQ", "tR"] as const) {
    s[key] = num(args, key, s[key]);
    if (Math.abs(s[key]) > 1000) throw new Error(`argument "${key}" must be between -1000 and 1000, got ${s[key]}`);
  }
  distinct(s, "arguments");
  if (flat(s)) throw new Error("A, B and C are on one line, so there is no triangle");
  return s;
}

/** The core's measurements of a position, with the points rounded. */
function reading(C: FejerCoreType, s: FejerState) {
  const m = C.measure(s);
  return {
    P: pt(m.P), Q: pt(m.Q), R: pt(m.R),
    mirrorInCA: pt(m.P1),
    mirrorInAB: pt(m.P2),
    perimeterPQR: r6(m.perimeter),
    mirroredPathLength: r6(m.path),
    straightMirrorToMirror: r6(m.straight),
    excessOverStraight: r6(m.perimeter - m.straight),
    pathIsStraight: m.isStraight,
    pAtAltitudeFoot: m.atFoot,
    pointsOnTheirSides: m.inside,
    triangleAcute: m.acute,
    largestAngleDegrees: r6(C.largestAngle(s)),
  };
}

/** What is shortest for the whole triangle ABC (not flat). */
function overall(C: FejerCoreType, s: FejerState) {
  const m = C.measure(s);
  const [HA, HB, HC] = m.feet as [Pt, Pt, Pt];
  if (m.acute) {
    return {
      triangleAcute: true,
      orthicTriangle: { P: pt(HA), Q: pt(HB), R: pt(HC) },
      shortestPerimeter: r6(dist(HA, HB) + dist(HB, HC) + dist(HC, HA)),
      note: "ABC is acute, so the shortest inscribed triangle is the orthic triangle: P, Q and R at the feet of the three altitudes.",
    };
  }
  const shortestAltitude = Math.min(dist(s.A, HA), dist(s.B, HB), dist(s.C, HC));
  return {
    triangleAcute: false,
    greatestLowerBound: r6(2 * shortestAltitude),
    note: "ABC has a right or obtuse angle, so no triangle with three different corners on the three sides is shortest: their perimeters come as close as you like to twice the shortest altitude without reaching it.",
  };
}

/**
 * Q and R where the line P'P'' crosses lines CA and AB, measured by the core.
 * If the path through them is straight, no other Q and R beat them for this P.
 */
function crossingsForP(C: FejerCoreType, s: FejerState) {
  const b = C.best(s);
  if (!b) return null;
  const at = reading(C, { ...s, tQ: b.tQ, tR: b.tR });
  return {
    tQ: r6(b.tQ),
    tR: r6(b.tR),
    Q: at.Q,
    R: at.R,
    perimeterPQR: at.perimeterPQR,
    pathIsStraight: at.pathIsStraight,
    pointsOnTheirSides: at.pointsOnTheirSides,
    note: at.pathIsStraight
      ? "The path through these Q and R is straight, so no other Q and R give a shorter way round for this P."
      : "The line between the mirror images crosses lines CA and AB here, but the path through these points is still bent, so they are not claimed to be the best Q and R.",
  };
}

export function actions(): GameActions {
  return {
    measure_triangle: {
      describe:
        "Measure an inscribed triangle PQR: its perimeter, the mirror images of P in CA and AB, and the straight line between them, which the perimeter can never beat. A, B, C are whole board points and tP, tQ, tR place P on BC (P = tP*B + (1-tP)*C), Q on CA (Q = tQ*C + (1-tQ)*A) and R on AB (R = tR*A + (1-tR)*B); all are optional and default to the opening picture.",
      args: '{ "tP": 0.5, "tQ": 0.5, "tR": 0.5 }',
      run: (args) => {
        const C = core();
        const s = fromArgs(C, args);
        return { A: s.A, B: s.B, C: s.C, tP: s.tP, tQ: s.tQ, tR: s.tR, ...reading(C, s) };
      },
    },

    best_triangle: {
      describe:
        "For a given P (tP along BC) find where the line between P's two mirror images crosses lines CA and AB, which gives Q and R, and report the shortest answer over every P for this triangle. A, B, C and tP are optional and default to the opening picture. This gives the answer away, so let the learner try first.",
      args: '{ "A": { "x": 174, "y": 87 }, "B": { "x": 87, "y": 263 }, "C": { "x": 261, "y": 176 }, "tP": 0.4 }',
      run: (args) => {
        const C = core();
        const s = fromArgs(C, args);
        return { A: s.A, B: s.B, C: s.C, tP: s.tP, lineCrossings: crossingsForP(C, s), overall: overall(C, s) };
      },
    },
  };
}

/** Rebuild the core's plain-data state as the page saved it with Track.state. */
function savedState(C: FejerCoreType, state: Json): FejerState {
  const what = "saved Fejér position";
  const ratio = (key: string): number => {
    const v = state[key];
    if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > 1000) {
      throw new Error(`${what} needs a number "${key}" between -1000 and 1000, got ${JSON.stringify(v)}`);
    }
    return v;
  };
  if (typeof state.hint !== "boolean") {
    throw new Error(`${what} "hint" must be true or false, got ${JSON.stringify(state.hint)}`);
  }
  const s: FejerState = {
    A: corner(C, state.A, `${what} "A"`),
    B: corner(C, state.B, `${what} "B"`),
    C: corner(C, state.C, `${what} "C"`),
    tP: ratio("tP"),
    tQ: ratio("tQ"),
    tR: ratio("tR"),
    hint: state.hint,
  };
  distinct(s, what);
  return s;
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Fejér state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Fejér position must be an object with A, B, C, tP, tQ, tR and hint");
  const C = core();
  const s = savedState(C, state);
  const degenerate = flat(s);
  const now = reading(C, s);
  return {
    stateVersion,
    A: s.A, B: s.B, C: s.C,
    tP: s.tP, tQ: s.tQ, tR: s.tR,
    hintShown: s.hint,
    degenerate,
    ...now,
    lineCrossings: degenerate ? null : crossingsForP(C, s),
    overall: degenerate ? null : overall(C, s),
    note: degenerate
      ? "A, B and C are on one line, so there is no triangle to solve; the learner can drag a corner off the line."
      : "This is a demonstration with no win or loss. lineCrossings and overall give the answers away: let the learner straighten the red path and guess where P should go before naming them.",
  };
}
