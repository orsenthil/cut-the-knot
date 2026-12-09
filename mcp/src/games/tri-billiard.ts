/*
 * run_game_logic actions and saved-position reader for Triangular Billiard.
 *
 * The real core is tri-billiard/tri-billiard-core.js (global TriBilliardCore),
 * copied into src/generated/cores/ at build time. Every number reported here
 * comes from it, in board units of the page's 400 x 250 board, y down.
 * See _shared.ts for the module shape.
 *
 * A ball leaves side P0P1 parallel to a side of the orthic triangle and then
 * bounces by the law of reflection. The page says the path closes after six
 * legs in acute triangles, that the special start at the foot of the altitude
 * gives the three-legged orbit round the orthic triangle, and that every leg
 * meets a side at one of the triangle's own angles. The actions measure these
 * claims on the core's own traces.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { pts: Pt[]; t: number; n: number; orthic: boolean; altitudes: boolean; stopAtStart: boolean };
type Trace = { points: Pt[]; legs: number; reason: string };
type Core = {
  BOARD: { width: number; height: number; margin: number };
  MIN_N: number;
  MAX_N: number;
  start(): State;
  withVertex(s: State, i: number, p: Pt): State;
  withT(s: State, t: number): State;
  withN(s: State, n: number): State;
  withFlag(s: State, name: string, on: boolean): State;
  withStartNear(s: State, p: Pt): State;
  startPoint(s: State): Pt;
  feet(s: State): Pt[];
  kind(s: State): string;
  trace(s: State): Trace;
  period(s: State, maxLegs?: number): number;
};

const FIELDS = ["pts", "t", "n", "orthic", "altitudes", "stopAtStart"] as const;
const ARG_FIELDS = ["pts", "t", "n", "stopAtStart"] as const;
const FLAGS = ["orthic", "altitudes", "stopAtStart"] as const;
const MAX_SCAN = 400;

const core = (): Core =>
  (cores as unknown as Record<string, { TriBilliardCore: Core }>)["tri-billiard"].TriBilliardCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });

function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function pointValue(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  const m = C.BOARD.margin;
  if (typeof x !== "number" || !Number.isFinite(x) || x < m || x > C.BOARD.width - m) {
    throw new Error(`${label}.x must be a finite number in ${m}..${C.BOARD.width - m}`);
  }
  if (typeof y !== "number" || !Number.isFinite(y) || y < m || y > C.BOARD.height - m) {
    throw new Error(`${label}.y must be a finite number in ${m}..${C.BOARD.height - m}`);
  }
  return { x, y };
}

function ptsValue(C: Core, value: unknown, label: string): Pt[] {
  if (!Array.isArray(value) || value.length !== 3) throw new Error(`${label} must be an array of three corners`);
  return value.map((p, i) => pointValue(C, p, `${label}[${i}]`));
}

function tValue(v: unknown, label: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v > 1) throw new Error(`${label} must be a number from 0 to 1`);
  return v;
}

function nValue(C: Core, v: unknown, label: string): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < C.MIN_N || v > C.MAX_N) {
    throw new Error(`${label} must be a whole number in ${C.MIN_N}..${C.MAX_N}`);
  }
  return v;
}

function build(C: Core, pts: Pt[], t: number, n: number, flags: Record<string, boolean>): State {
  let s = C.start();
  for (let i = 0; i < 3; i++) s = C.withVertex(s, i, pts[i]);
  s = C.withT(s, t);
  s = C.withN(s, n);
  for (const f of FLAGS) s = C.withFlag(s, f, flags[f]);
  return s;
}

/** Saved positions have exactly the fields the page records. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, FIELDS, label);
  const flags: Record<string, boolean> = {};
  for (const f of FLAGS) {
    if (typeof source[f] !== "boolean") throw new Error(`${label} ${f} must be a boolean`);
    flags[f] = source[f] as boolean;
  }
  return build(C, ptsValue(C, source.pts, `${label} pts`), tValue(source.t, `${label} t`), nValue(C, source.n, `${label} n`), flags);
}

/** Arguments start from the opening picture; pts, t, n and stopAtStart may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed: readonly string[] = ARG_FIELDS;
  for (const k of Object.keys(args)) if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  const o = C.start();
  const flags: Record<string, boolean> = { orthic: false, altitudes: false, stopAtStart: false };
  if ("stopAtStart" in args) {
    if (typeof args.stopAtStart !== "boolean") throw new Error('argument "stopAtStart" must be true or false');
    flags.stopAtStart = args.stopAtStart;
  }
  return build(
    C,
    "pts" in args ? ptsValue(C, args.pts, 'argument "pts"') : o.pts,
    "t" in args ? tValue(args.t, 'argument "t"') : o.t,
    "n" in args ? nValue(C, args.n, 'argument "n"') : o.n,
    flags,
  );
}

const sideAngleDeg = (a: Pt, b: Pt, c: Pt, d: Pt): number => {
  // angle between lines ab and cd, 0..90
  const u = Math.atan2(b.y - a.y, b.x - a.x), v = Math.atan2(d.y - c.y, d.x - c.x);
  let g = Math.abs(u - v) % Math.PI;
  if (g > Math.PI / 2) g = Math.PI - g;
  return (g * 180) / Math.PI;
};

function triangleAngles(s: State): number[] {
  return [0, 1, 2].map((i) => {
    const a = s.pts[i], b = s.pts[(i + 1) % 3], c = s.pts[(i + 2) % 3];
    const u = Math.atan2(b.y - a.y, b.x - a.x), v = Math.atan2(c.y - a.y, c.x - a.x);
    let g = Math.abs(u - v);
    if (g > Math.PI) g = 2 * Math.PI - g;
    return (g * 180) / Math.PI;
  });
}

function summary(C: Core, s: State) {
  const t = C.trace(s);
  return {
    triangle: { corners: s.pts.map(pt), kind: C.kind(s), anglesDegrees: triangleAngles(s).map(r6) },
    start: { t: s.t, point: pt(C.startPoint(s)) },
    options: { n: s.n, stopAtStart: s.stopAtStart },
    orthicFeet: C.feet(s).map(pt),
    path: { legs: t.legs, stoppedBecause: t.reason, points: t.points.map(pt) },
    comesHomeAfter: C.period(s) || null,
  };
}

function angleCheck(C: Core, s: State) {
  const t = C.trace(s);
  const angles = triangleAngles(s);
  const rows = [];
  let allMatch = true;
  for (let i = 1; i < t.points.length; i++) {
    const a = t.points[i - 1], b = t.points[i];
    // the side the leg ends on: the one the end point is nearest
    let side = -1, best = Infinity;
    for (let k = 0; k < 3; k++) {
      const p = s.pts[(k + 1) % 3], q = s.pts[(k + 2) % 3];
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      const d = Math.abs((q.x - p.x) * (p.y - b.y) - (p.x - b.x) * (q.y - p.y)) / len;
      if (d < best) { best = d; side = k; }
    }
    const p = s.pts[(side + 1) % 3], q = s.pts[(side + 2) % 3];
    const g = sideAngleDeg(a, b, p, q);
    const nearest = angles.reduce((m, v, j) => (Math.abs(Math.min(v, 180 - v) - g) < Math.abs(Math.min(angles[m], 180 - angles[m]) - g) ? j : m), 0);
    const diff = Math.abs(Math.min(angles[nearest], 180 - angles[nearest]) - g);
    const ok = diff < 0.5;
    if (!ok) allMatch = false;
    rows.push({ leg: i, endsOnSide: side, angleWithSideDegrees: r6(g), nearestTriangleAngle: ["P0", "P1", "P2"][nearest], difference: r6(diff), matches: ok });
  }
  return {
    triangleAnglesDegrees: angles.map(r6),
    legs: rows,
    everyLegMeetsASideAtATriangleAngle: allMatch,
    note: "Angles are folded to 0..90 degrees; the first leg starts on side P0P1 and is measured at the side it reaches. Tolerance 0.5 degrees, because path points are rounded by the applet's own 2 pixel side test.",
  };
}

function orthicOrbit(C: Core, s: State) {
  const foot = C.feet(s)[2];
  const o = C.withStartNear(s, foot);
  const home = C.trace({ ...o, n: C.MAX_N, stopAtStart: true });
  const feet = C.feet(s);
  const near = home.points.slice(0, 4).map((p) => feet.some((f) => Math.hypot(f.x - p.x, f.y - p.y) < 1));
  return {
    triangle: { kind: C.kind(s), corners: s.pts.map(pt) },
    footOnSideP0P1: pt(foot),
    startT: r6(o.t),
    startPoint: pt(C.startPoint(o)),
    legsUntilHome: home.reason === "back" ? home.legs : null,
    stoppedBecause: home.reason,
    firstFourPoints: home.points.slice(0, 4).map(pt),
    firstFourPointsAreOrthicFeet: near,
    note: "Starts on side P0P1 at the foot of the altitude from P2 and stops when the ball is within 3 units of its start.",
  };
}

function scanPeriods(C: Core, s: State, steps: number) {
  const counts: Record<string, number> = {};
  const examples: Record<string, number> = {};
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = C.period(C.withT(s, t), C.MAX_N);
    const key = p === 0 ? "none" : String(p);
    counts[key] = (counts[key] || 0) + 1;
    if (!(key in examples)) examples[key] = r6(t);
  }
  return {
    triangle: { kind: C.kind(s), corners: s.pts.map(pt) },
    startsTried: steps + 1,
    startsWithClosedPathByLegs: counts,
    firstStartFoundForEachLength: examples,
    note: `For each start t along side P0P1, the number of legs until the ball is home again within 3 units, tried up to ${C.MAX_N} legs; "none" means it did not come home in that many.`,
  };
}

export function actions(): GameActions {
  return {
    trace: {
      describe:
        "Roll the ball in a triangle on the 400 by 250 board (y down) and report the path: its points, number of legs, why it stopped, the triangle's kind and angles, the orthic feet, and whether it comes home. pts is three { x, y } corners inside 10..390 by 10..240; t in 0..1 places the start along side P0P1; n is the leg limit (1..100); stopAtStart true ignores revisits. Anything omitted is as the page opens.",
      args: '{ "t": 0.3, "n": 8 }',
      run: (args) => {
        const C = core();
        return summary(C, stateFromArgs(C, args));
      },
    },
    angle_check: {
      describe:
        "Measure the angle each leg of the path makes with the side it ends on and compare it with the triangle's own three angles. Accepts the same arguments as trace.",
      args: '{ "t": 0.3, "n": 6 }',
      run: (args) => {
        const C = core();
        return angleCheck(C, stateFromArgs(C, args));
      },
    },
    orthic_orbit: {
      describe:
        "Start the ball at the foot of the altitude on side P0P1 and report how many legs bring it home, and whether its first points are the altitude feet. Takes pts only; t, n and stopAtStart are fixed.",
      args: "{}",
      run: (args) => {
        const C = core();
        for (const k of Object.keys(args)) if (k !== "pts") throw new Error(`unknown argument "${k}"`);
        return orthicOrbit(C, stateFromArgs(C, args));
      },
    },
    scan_closed_paths: {
      describe:
        "Slide the start along side P0P1 in equal steps and count how many starts bring the ball home after each number of legs, to see which closed paths exist in this triangle. Takes pts, plus steps (1..400, default 200).",
      args: '{ "steps": 200 }',
      run: (args) => {
        const C = core();
        const rest: Json = { ...args };
        delete rest.steps;
        const steps = "steps" in args ? num(args, "steps") : 200;
        if (!Number.isInteger(steps) || steps < 1 || steps > MAX_SCAN) throw new Error(`argument "steps" must be a whole number in 1..${MAX_SCAN}`);
        return scanPeriods(C, stateFromArgs(C, rest), steps);
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Triangular Billiard state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Triangular Billiard position");
  const o = C.start();
  const openingPicture =
    s.pts.every((p, i) => p.x === o.pts[i].x && p.y === o.pts[i].y) && s.t === o.t && s.n === o.n &&
    FLAGS.every((f) => s[f] === o[f]);
  const sum = summary(C, s);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...sum,
    shown: { orthicTriangle: s.orthic, altitudes: s.altitudes },
    note:
      "A picture to explore, with no win or loss. The path is rebuilt with the same core the page draws with. Ask the learner what they notice about how many legs it takes to come home and how the triangle's shape changes that, before naming the angles.",
  };
}
