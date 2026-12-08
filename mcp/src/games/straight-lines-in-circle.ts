/*
 * run_game_logic actions and saved-position reader for Straight Lines In
 * Circle (Triangle Sliding on Two Straight Lines).
 * Real core: straight-lines-in-circle/straight-lines-in-circle-core.js ->
 * src/generated/cores/ at build time; every drag, the third vertex P, the
 * circle and the status line come from StraightLinesInCircleCore. This file
 * validates, reports and measures. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Options = { names: boolean; hint: boolean; trace: boolean };
type S = { O: Pt; X: Pt; Y: Pt; A: Pt; B: Pt; len: number; angB: number; angA: number; options: Options };
type Geo = {
  P: Pt | null; circle: { c: Pt; r: number } | null; lengthAB: number;
  angleAOB: number; angleAPB: number; angleAtA: number; angleAtB: number; angleLines: number; lineOP: number | null;
};
type Core = {
  W: number; H: number; start(): S; drag(s: S, name: string, to: Pt): S;
  setOption(s: S, name: string, on: boolean): S; pointP(s: S): Pt | null;
  geometry(s: S): Geo; describe(s: S): string; valid(s: S): boolean;
};
const core = (): Core =>
  (cores as unknown as Record<string, { StraightLinesInCircleCore: Core }>)["straight-lines-in-circle"].StraightLinesInCircleCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;
const deg = (t: number): number => r4((t * 180) / Math.PI);
const pt = (p: Pt) => ({ x: r4(p.x), y: r4(p.y) });
const HANDLES = ["O", "X", "Y", "A", "B", "P"];

/** A finite point inside the 400 x 250 board. */
function point(C: Core, v: unknown, label: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" || !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
    throw new Error(`${label} must be a point {x,y} of finite numbers`);
  }
  if (v.x < 0 || v.x > C.W || v.y < 0 || v.y > C.H) throw new Error(`${label} must lie on the board: x 0..${C.W}, y 0..${C.H}`);
  return { x: v.x, y: v.y };
}
/** A target given as [x, y] in action arguments. */
function target(C: Core, v: unknown, label: string): Pt {
  if (!Array.isArray(v) || v.length !== 2) throw new Error(`${label} must be [x, y]`);
  const [x, y] = v as unknown[];
  return point(C, { x, y }, label);
}

function measure(C: Core, s: S) {
  const g = C.geometry(s);
  if (!g.P || !g.circle) throw new Error("this picture has no third vertex or circle (the lines are parallel or the points coincide)");
  const { c, r } = g.circle;
  const d = (p: Pt) => Math.hypot(p.x - c.x, p.y - c.y);
  const sin = Math.abs(Math.sin(g.angleLines));
  return {
    points: { O: pt(s.O), X: pt(s.X), Y: pt(s.Y), A: pt(s.A), B: pt(s.B), P: pt(g.P) },
    lengthAB: r4(g.lengthAB),
    anglesDegrees: {
      betweenTheTwoLines: deg(g.angleLines), AOB: deg(g.angleAOB), APB: deg(g.angleAPB),
      atA: deg(g.angleAtA), atB: deg(g.angleAtB), directionOfLineOP: g.lineOP === null ? null : deg(g.lineOP),
    },
    circle: { centre: pt(c), radius: r4(r), distanceFromCentre: { O: r4(d(s.O)), A: r4(d(s.A)), B: r4(d(s.B)), P: r4(d(g.P)) } },
    concyclic: [s.O, s.A, s.B, g.P].every((p) => Math.abs(d(p) - r) < 0.5),
    // |AB| = 2 r sin(angle between the lines), the chord seen from O.
    chordFormulaHolds: Math.abs(g.lengthAB - 2 * r * sin) < 0.5,
    says: C.describe(s),
  };
}

export function actions(): GameActions {
  return {
    opening: {
      describe: "Measure the opening picture: the third vertex P, the circle through O, A, B and P, every angle and the page's status line. Nothing needs to be supplied.",
      args: "{}",
      run: () => { const C = core(); return measure(C, C.start()); },
    },
    drag: {
      describe: "From the opening picture, drag one handle (O, X, Y, A, B or P) to the point [x, y] on the 400 x 250 board with the real drag rule, and report before and after. 'moved' is false when the page would refuse the drag (a point left the board, the lines got too close, no room for |AB|).",
      args: '{"handle":"A","to":[200,190]}',
      run: (args) => {
        const C = core(), s = C.start();
        const handle = String(args.handle);
        if (!HANDLES.includes(handle)) throw new Error(`argument "handle" must be one of ${HANDLES.join(", ")}`);
        const to = target(C, args.to, 'argument "to"');
        const next = C.drag(s, handle, to);
        return { handle, to: pt(to), moved: next !== s, before: measure(C, s), after: measure(C, next) };
      },
    },
    slide_triangle: {
      describe: "Slide A along its line from the opening picture to each x in 'xs' (the line is y = 190 at the start) and report, at each stop, the angle at P and the direction of line OP. The droodle: both stay fixed while the triangle slides, and O, A, B, P stay on one circle.",
      args: '{"xs":[120,140,167,200,250]}',
      run: (args) => {
        const C = core(), s0 = C.start();
        const xs = args.xs === undefined ? [120, 140, 167, 200, 250] : args.xs;
        if (!Array.isArray(xs) || xs.length < 1 || xs.length > 20) throw new Error('argument "xs" must be a list of 1 to 20 numbers');
        const y = s0.A.y;
        const stops = xs.map((x, i) => {
          if (typeof x !== "number" || !Number.isFinite(x)) throw new Error(`xs[${i}] is not a number`);
          const next = C.drag(s0, "A", { x, y });
          const g = C.geometry(next);
          const m = measure(C, next);
          return { requestedX: x, moved: next.A.x !== s0.A.x || next.B.y !== s0.B.y, A: pt(next.A), B: pt(next.B), apbDegrees: m.anglesDegrees.APB, directionOfLineOP: m.anglesDegrees.directionOfLineOP, concyclic: m.concyclic, lengthAB: r4(g.lengthAB) };
        });
        const ref = stops[0];
        return { stops,
          angleAtPStaysFixed: stops.every((t) => Math.abs(t.apbDegrees - ref.apbDegrees) < 0.01),
          lineOPKeepsItsDirection: stops.every((t) => Math.abs((t.directionOfLineOP as number) - (ref.directionOfLineOP as number)) < 0.01),
          note: "A drag the page would refuse (no room to keep |AB|) shows the picture unchanged, with moved false." };
      },
    },
    turn_a_line: {
      describe: "From the opening picture, move X or Y to [x, y] (the real rule keeps the lines at least about 6 degrees apart) and report how the angle between the lines, the angle at P and the circle radius change. The relation |AB| = 2 r sin(angle between the lines) is measured.",
      args: '{"handle":"X","to":[320,100]}',
      run: (args) => {
        const C = core(), s = C.start();
        const handle = String(args.handle);
        if (handle !== "X" && handle !== "Y") throw new Error('argument "handle" must be X or Y');
        const to = target(C, args.to, 'argument "to"');
        const next = C.drag(s, handle, to);
        return { handle, to: pt(to), moved: next !== s, before: measure(C, s), after: measure(C, next) };
      },
    },
  };
}

/** Check the saved picture is one the page can reach, then recompute it. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Straight Lines In Circle state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Straight Lines In Circle position must be an object");
  const C = core();
  const pts = {} as Record<string, Pt>;
  for (const k of ["O", "X", "Y", "A", "B", "P"]) pts[k] = point(C, state[k], `saved ${k}`);
  const ang = (k: string): number => {
    const v = state[k];
    if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > Math.PI + 1e-9) throw new Error(`saved ${k} must be an angle in radians from -pi to pi`);
    return v;
  };
  const angA = ang("angAtA"), angB = ang("angAtB");
  const len = state.lengthAB;
  if (typeof len !== "number" || !Number.isFinite(len) || len <= 0 || len > Math.hypot(C.W, C.H)) throw new Error("saved lengthAB must be a positive length that fits the board");
  const o = state.options;
  if (!isPlain(o) || typeof o.names !== "boolean" || typeof o.hint !== "boolean" || typeof o.trace !== "boolean") {
    throw new Error("saved options must be {names, hint, trace}, each true or false");
  }
  const s: S = { O: pts.O, X: pts.X, Y: pts.Y, A: pts.A, B: pts.B, len, angA, angB, options: { names: o.names, hint: o.hint, trace: o.trace } };
  const close = (a: number, b: number): boolean => Math.abs(a - b) < 1e-3;
  if (!close(Math.hypot(s.A.x - s.B.x, s.A.y - s.B.y), len)) throw new Error("saved lengthAB does not match the distance from A to B");
  const cross = (u: Pt, v: Pt): number => u.x * v.y - u.y * v.x;
  const off = (p: Pt, a: Pt, b: Pt): number => Math.abs(cross({ x: p.x - a.x, y: p.y - a.y }, { x: b.x - a.x, y: b.y - a.y })) / Math.hypot(b.x - a.x, b.y - a.y);
  if (Math.hypot(s.X.x - s.O.x, s.X.y - s.O.y) < 1 || Math.hypot(s.Y.x - s.O.x, s.Y.y - s.O.y) < 1) throw new Error("saved X and Y must not sit on O");
  if (off(s.A, s.O, s.X) > 0.5) throw new Error("saved A is not on the line OX");
  if (off(s.B, s.O, s.Y) > 0.5) throw new Error("saved B is not on the line OY");
  if (!C.valid(s)) throw new Error("saved picture is not one the page can show (a point is off the board or the lines are parallel)");
  const p = C.pointP(s) as Pt;
  if (!close(p.x, pts.P.x) || !close(p.y, pts.P.y)) throw new Error("saved P does not match the angles at A and B");
  const g = C.geometry(s);
  if (!g.circle) throw new Error("saved picture has no circle through O, A and B");
  const checks: [string, number, unknown][] = [["angleAOB", g.angleAOB, state.angleAOB], ["angleAPB", g.angleAPB, state.angleAPB]];
  for (const [k, want, got] of checks) if (typeof got !== "number" || !close(got, want)) throw new Error(`saved ${k} does not match the picture`);
  const c = state.circle;
  if (!isPlain(c) || !isPlain(c.c) || typeof c.r !== "number" || !close(c.r, g.circle.r) || !close(c.c.x as number, g.circle.c.x) || !close(c.c.y as number, g.circle.c.y)) {
    throw new Error("saved circle does not match the picture");
  }
  const opening = C.start();
  const moved = (["O", "X", "Y", "A", "B"] as const).some((k) => Math.hypot(s[k].x - opening[k].x, s[k].y - opening[k].y) > 1e-6) ||
    !close(angA, opening.angA) || !close(angB, opening.angB);
  const m = measure(C, s);
  return {
    stateVersion, kind: "demo", openingPicture: !moved,
    showing: { names: s.options.names, circleAndAnglesHint: s.options.hint, traceOfP: s.options.trace },
    ...m,
    note: "A picture to explore, with no win or loss. " + m.says +
      " The angles at A and B are what the page stores; P is where their rays meet, so P follows the circle through O, A and B.",
  };
}
