/*
 * run_game_logic actions and saved-position reader for Equilic Quadrilateral:
 * One Triangle.
 *
 * Both call the page's real core
 * (equilic-quad-one-triangle/equilic-quad-one-triangle-core.js, copied into
 * src/generated/cores/ at build time). A and B are fixed on a circle, S slides
 * round it, and D and C lie the same signed distance `length` from A and B
 * along the lines AS and BS. Q is the tip of the equilateral triangle on CD.
 * While S is on the long arc (above AB) the lines meet at 60 degrees and ABQ
 * is equilateral too. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Options { names: boolean; construction: boolean; hint: boolean; }

interface State {
  S: Pt; C: Pt; D: Pt; length: number; options: Options; explored: boolean;
}

interface View {
  A: Pt; B: Pt; S: Pt; C: Pt; D: Pt; Q: Pt; length: number;
  ab: number; aq: number; bq: number; equilateral: boolean; longArc: boolean;
}

interface CoreType {
  CIRCLE: { c: Pt; r: number };
  A: Pt; B: Pt; HANDLES: string[];
  dist(p: Pt, q: Pt): number;
  fromCircle(angle: number): Pt;
  locate(length: number, p: Pt, q: Pt): Pt;
  start(): State;
  move(state: State, name: string, p: Pt): State;
  view(state: State): View;
  describe(state: State): string;
}

const SLUG = "equilic-quad-one-triangle";

/* Cast through Record so this typechecks with or without the registry entry. */
const core = (): CoreType => {
  const entry = (cores as unknown as Record<string, { EquilicQuadOneTriangleCore: CoreType } | undefined>)[SLUG];
  if (!entry?.EquilicQuadOneTriangleCore) {
    throw new Error(`the generated cores have no "${SLUG}" entry: add it to CORE_GLOBALS in scripts/build-index.mjs and rebuild`);
  }
  return entry.EquilicQuadOneTriangleCore;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 || 0;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** S's angle on the circle in degrees, 0 to 360, clockwise on screen from the right. */
function sDegrees(C: CoreType, S: Pt): number {
  const d = (Math.atan2(S.y - C.CIRCLE.c.y, S.x - C.CIRCLE.c.x) * 180) / Math.PI;
  return r6((d + 360) % 360);
}

/** The angle between the directions A to S and B to S, in degrees. */
function lean(C: CoreType, S: Pt): number {
  const ux = S.x - C.A.x, uy = S.y - C.A.y, vx = S.x - C.B.x, vy = S.y - C.B.y;
  return r6((Math.atan2(Math.abs(ux * vy - uy * vx), ux * vx + uy * vy) * 180) / Math.PI);
}

function explain(v: View): string {
  if (v.longArc) {
    return "S is on the long arc, so the lines AD and BC meet at 60 degrees. The 60-degree turn about Q that carries D onto C carries A onto B (DA and CB are equal), so QA = QB with angle AQB = 60 degrees: ABQ is equilateral and Q does not depend on S or the length.";
  }
  if (Math.abs(v.length) < 1e-6) {
    return "S is below AB, but the length is zero, so D is at A, C is at B and the triangle on CD is the triangle on AB.";
  }
  if (v.equilateral) {
    return "S is below AB (the lines are 120 degrees apart, so ABCD is not equilic), yet at this particular length Q lands on the mirror image of the usual apex, below AB, and ABQ is equilateral by coincidence.";
  }
  return "S is below AB: the lines AD and BC are 120 degrees apart instead of 60, so ABCD is not equilic, and here ABQ is not equilateral.";
}

function report(C: CoreType, s: State) {
  const v = C.view(s);
  return {
    A: pt(v.A), B: pt(v.B), S: pt(v.S), C: pt(v.C), D: pt(v.D), Q: pt(v.Q),
    sAngleDegrees: sDegrees(C, v.S),
    length: r6(v.length),
    AD: r6(C.dist(v.A, v.D)),
    BC: r6(C.dist(v.B, v.C)),
    CD: r6(C.dist(v.C, v.D)),
    AB: r6(v.ab), AQ: r6(v.aq), BQ: r6(v.bq),
    angleBetweenSidesDegrees: lean(C, v.S),
    longArc: v.longArc,
    equilateral: v.equilateral,
    note: explain(v),
  };
}

export function actions(): GameActions {
  return {
    place: {
      describe:
        "Put S at `sAngle` degrees on the circle (clockwise on screen from the rightmost point; B is at 30, A at 150, and the long arc above AB is every angle outside 30..150) and set the signed length AD = BC (negative runs away from S). Returns the points, the side lengths, the angle between the lines and whether ABQ is equilateral. Omitted values keep the starting picture's.",
      args: '{ "sAngle": 300, "length": 80 }',
      run: (args) => {
        const C = core();
        let s = C.start();
        const sAngle = num(args, "sAngle", sDegrees(C, s.S));
        const length = num(args, "length", s.length);
        if (Math.abs(length) > 1000) throw new Error(`argument "length" must be between -1000 and 1000, got ${length}`);
        const target = C.fromCircle((sAngle * Math.PI) / 180);
        if (C.dist(target, C.A) < 1 || C.dist(target, C.B) < 1) {
          throw new Error(`sAngle ${sAngle} puts S on A or B, where one of the two lines does not exist`);
        }
        s = C.move(s, "S", target);
        s = C.move(s, "D", C.locate(length, C.A, s.S));
        return report(C, s);
      },
    },

    drag: {
      describe:
        "One drag from the starting picture of handle \"S\", \"C\" or \"D\" to board point (x, y), on a 400 by 300 board with y downwards. S is held on the circle; C slides on line BS and D on line AS, and either one sets the shared length.",
      args: '{ "handle": "C", "x": 260, "y": 130 }',
      run: (args) => {
        const C = core();
        const handle = typeof args.handle === "string" ? args.handle.toUpperCase() : "";
        if (!C.HANDLES.includes(handle)) {
          throw new Error(`argument "handle" must be "S", "C" or "D", got ${JSON.stringify(args.handle)}`);
        }
        const before = C.start();
        const after = C.move(before, handle, { x: num(args, "x"), y: num(args, "y") });
        return { handle, moved: after !== before, ...report(C, after) };
      },
    },
  };
}

function fail(what: string): never {
  throw new Error(`saved Equilic Quadrilateral position ${what}`);
}

function savedPoint(state: Json, key: string): Pt {
  const v = state[key];
  if (!isPlain(v) || typeof v.x !== "number" || !Number.isFinite(v.x) || typeof v.y !== "number" || !Number.isFinite(v.y)) {
    fail(`needs a point "${key}" with finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

function savedBool(from: Json, key: string): boolean {
  const v = from[key];
  if (typeof v !== "boolean") fail(`needs "${key}" to be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** What the core says about the picture the page saved. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Equilic Quadrilateral state version ${stateVersion}`);
  if (!isPlain(state)) fail("must be an object");
  const C = core();
  const S = savedPoint(state, "S");
  if (Math.abs(C.dist(S, C.CIRCLE.c) - C.CIRCLE.r) > 1e-6) fail('has "S" off the circle');
  if (C.dist(S, C.A) < 1 - 1e-6 || C.dist(S, C.B) < 1 - 1e-6) fail('has "S" on A or B');
  const length = state.length;
  if (typeof length !== "number" || !Number.isFinite(length)) {
    fail(`needs a finite number "length", got ${JSON.stringify(length)}`);
  }
  if (!isPlain(state.options)) fail('needs an "options" object');
  const options: Options = {
    names: savedBool(state.options, "names"),
    construction: savedBool(state.options, "construction"),
    hint: savedBool(state.options, "hint"),
  };
  const s: State = {
    S, length, options, explored: false,
    C: C.locate(length, C.B, S),
    D: C.locate(length, C.A, S),
  };
  const v = C.view(s);
  for (const key of ["C", "D", "Q"] as const) {
    if (C.dist(savedPoint(state, key), v[key]) > 1e-6) fail(`has "${key}" that does not follow from "S" and "length"`);
  }
  for (const key of ["equilateral", "longArc"] as const) {
    if (savedBool(state, key) !== v[key]) fail(`has "${key}" that disagrees with the picture`);
  }
  return {
    stateVersion,
    ...report(C, s),
    options,
    statusLine: C.describe(s),
  };
}
