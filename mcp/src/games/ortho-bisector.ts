/*
 * run_game_logic actions and saved-position reader for Ortho Bisector.
 *
 * The real core is ortho-bisector/ortho-bisector-core.js, copied into
 * src/generated/cores/ at build time. ABC is an isosceles right triangle with
 * its square corner at C; D on CA and E on CB are the same distance from C.
 * The perpendiculars from D and from C to AE meet the hypotenuse AB at K and
 * L, and the page asks why KL = BL. The core measures the construction, checks
 * each step of the proof, and turns triangle CEA a quarter turn about C onto
 * CFB (the applet's Animate button). See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["ortho-bisector"].OrthoBisectorCore;
type Core = ReturnType<typeof core>;
type Pt = { x: number; y: number };
type State = { A: Pt; B: Pt; C: Pt; D: Pt; E: Pt };

const round = (v: number, dp = 6): number =>
  Number.isFinite(v) ? Math.round(v * 10 ** dp) / 10 ** dp : NaN;
const maybe = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : round(v);
const xy = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;

/** Accept the page's saved {x, y} points and [x, y] argument arrays alike. */
function point(value: unknown, key: string): Pt {
  let x: unknown, y: unknown;
  if (Array.isArray(value)) {
    if (value.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    [x, y] = value;
  } else if (value !== null && typeof value === "object") {
    const o = value as Json;
    x = o.x;
    y = o.y;
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
  }
  const px = Number(x), py = Number(y);
  if (!Number.isFinite(px) || !Number.isFinite(py)) {
    throw new Error(`argument "${key}" needs finite x and y coordinates`);
  }
  return { x: px, y: py };
}

/**
 * Build the core's state. The applet's four handles keep A and D on the
 * vertical leg and B and E on the horizontal one, moving the partner point so
 * CA = CB and CD = CE stay exact; supplied points go through the core's own
 * move() so an argument list cannot quietly break that invariant. Supplying
 * d (the common distance CD = CE) is a shorter way to place both D and E.
 */
function readState(C: Core, args: Json): State {
  const width = num(args, "width", C.WIDTH);
  const height = num(args, "height", C.HEIGHT);
  if (!(width > 0) || !(height > 0)) throw new Error("width and height must be positive numbers");

  let s = C.start({ width, height }) as State;
  if (args.C !== undefined && args.C !== null) {
    const next = point(args.C, "C");
    const dx = next.x - s.C.x, dy = next.y - s.C.y;
    s = { C: next, A: { x: s.A.x + dx, y: s.A.y + dy }, B: { x: s.B.x + dx, y: s.B.y + dy },
          D: { x: s.D.x + dx, y: s.D.y + dy }, E: { x: s.E.x + dx, y: s.E.y + dy } };
  }

  if (args.d !== undefined && args.d !== null) {
    const d = num(args, "d");
    if (args.e !== undefined && args.e !== null && Math.abs(num(args, "e") - d) > 1e-6) {
      throw new Error("the applet always keeps CD = CE: give one distance d, not different d and e");
    }
    /* One move sets both points, since move() moves the partner as well. */
    s = C.move(s, "D", { x: s.C.x, y: s.C.y - d });
  } else if (args.e !== undefined && args.e !== null) {
    s = C.move(s, "E", { x: s.C.x + num(args, "e"), y: s.C.y });
  }
  for (const name of ["A", "B", "D", "E"] as const) {
    if (args[name] !== undefined && args[name] !== null) {
      s = C.move(s, name, point(args[name], name));
    }
  }
  if (!(C.dist(s.C, s.A) > 1e-9) || !(C.dist(s.C, s.B) > 1e-9)) {
    throw new Error("A and B must be away from C: the triangle needs two legs");
  }
  return s;
}

/** A saved page position is the core's state verbatim; echo it as it stands. */
function restore(C: Core, state: Json): State {
  const names = ["A", "B", "C", "D", "E"] as const;
  if (!names.every((name) => state[name] !== undefined && state[name] !== null)) return readState(C, state);
  const s = { A: point(state.A, "A"), B: point(state.B, "B"), C: point(state.C, "C"),
              D: point(state.D, "D"), E: point(state.E, "E") };
  if (!(C.dist(s.C, s.A) > 1e-9) || !(C.dist(s.C, s.B) > 1e-9)) {
    throw new Error("the saved triangle needs two nonzero legs at C");
  }
  return s;
}

/** The measured KL, BL and KL/BL are attached after the literal in the core. */
type Measurements = ReturnType<Core["measurements"]> & { KL: number; BL: number; KLoverBL: number };

/** The construction and every proof step, all measured by the real core. */
function reading(C: Core, s: State) {
  const m = C.measurements(s) as Measurements;
  const checks = C.claims(s) as Record<string, boolean>;
  const failed = Object.keys(checks).filter((k) => checks[k] !== true);
  return {
    vertices: { A: xy(s.A), B: xy(s.B), C: xy(s.C), D: xy(s.D), E: xy(s.E) },
    drawn: !m.noDraw,
    lengths: {
      CA: maybe(m.CA), CB: maybe(m.CB), CD: maybe(m.CD), CE: maybe(m.CE),
      KL: maybe(m.KL), BL: maybe(m.BL), KL_over_BL: maybe(m.KLoverBL),
    },
    feetOnAE: { X: xy(m.X), Y: xy(m.Y) },
    onHypotenuse: { K: xy(m.K), L: xy(m.L) },
    reflectedPointF: m.noDraw ? null : xy(m.F),
    claims: checks,
    allClaimsHold: failed.length === 0,
    failed,
    note: m.noDraw
      ? "Nothing is drawn while D or E is off its own leg: keep D between A and C and E between C and B."
      : "A quarter turn about C sends E to F and A to B, so BF turns out perpendicular to AE and parallel to the perpendiculars DK and CL. Three parallels cut AB and AC in matching ratios: CD/CF = KL/LB. Since CD = CF, KL = BL.",
  };
}

/** The full quarter turn's landing points, checked against the core's own F. */
function turnTargets(C: Core, s: State, forward: boolean): Pt[] {
  const m = C.measurements(s);
  if (m.noDraw) throw new Error("the construction is not drawn: keep D between A and C and E between C and B");
  return forward ? [s.C, m.F as Pt, s.B] : [s.C, s.E, s.A];
}

function animation(C: Core, s: State, direction: "forward" | "back", step: number) {
  const forward = direction === "forward";
  const vertices = turnTargets(C, s, !forward);
  const angle = forward ? C.QUARTER : -C.QUARTER;
  const target = turnTargets(C, s, forward);
  const atStep = C.rotate(vertices, angle, step, C.MSTEP) as Pt[];
  const finished = C.rotate(vertices, angle, C.MSTEP, C.MSTEP) as Pt[];
  let error = 0;
  for (let i = 0; i < target.length; i++) error = Math.max(error, C.dist(finished[i], target[i]) as number);
  return {
    direction,
    step,
    frames: C.MSTEP,
    turnDegrees: round((step / C.MSTEP) * 90, 3),
    pivot: xy(s.C),
    turningTriangle: vertices.map(xy),
    rotatedTriangle: atStep.map(xy),
    finalTriangle: finished.map(xy),
    targetTriangle: target.map(xy),
    maxLandingError: round(error),
    landsOnTarget: error < 1e-7,
    note: forward
      ? "The forward Animate turn carries C, E, A to C, F, B: E lands on F (with CF = CE) and A lands on B (with CB = CA). The whole triangle is congruent after the turn, so BF is AE turned by 90 degrees."
      : "The return Animate turn carries C, F, B back to C, E, A. The two directions alternate in the applet; each press runs all 50 frames.",
  };
}

export function actions(): GameActions {
  return {
    diagram: {
      describe:
        "For an isosceles right triangle ABC (right angle at C; A, D on the vertical leg and B, E on the horizontal leg), report the perpendicular feet X and Y on AE, the points K and L where the perpendiculars from D and C meet the hypotenuse AB, the reflected point F below C, the lengths CA, CB, CD, CE, KL, BL and KL/BL, and all ten claim checks from the page including KL = BL. Coordinates are page pixels (450 by 400 by default); give d for the common distance CD = CE (or e), with optional width and height, or A, B, C, D, E as [x, y] or {x, y} points (supplied points pass through the core's own move(), which keeps the legs equal).",
      args: '{ "d": 80 }',
      run: (args) => {
        const C = core();
        return reading(C, readState(C, args));
      },
    },
    quarter_turn: {
      describe:
        "Follow the applet's Animate button one frame at a time: direction 'forward' turns triangle CEA about C towards CFB, and 'back' turns CFB towards CEA; step is an integer from 0 to 50 (the core's MSTEP). Reports the turning triangle's coordinates at this frame and at the last frame, the target it should land on, and the landing error. Accepts the same d (or e), width, height or point arguments as diagram; needs D between A and C and E between C and B, as Animate does.",
      args: '{ "d": 80, "direction": "forward", "step": 25 }',
      run: (args) => {
        const C = core();
        const direction = args.direction === undefined || args.direction === null ? "forward" : args.direction;
        if (direction !== "forward" && direction !== "back") {
          throw new Error('argument "direction" must be "forward" or "back"');
        }
        const step = num(args, "step", C.MSTEP);
        if (!Number.isInteger(step) || step < 0 || step > C.MSTEP) {
          throw new Error(`argument "step" must be an integer from 0 to ${C.MSTEP}`);
        }
        return animation(C, readState(C, args), direction, step);
      },
    },
  };
}

/** The page's saved five points, echoed with the core's reading of them. */
export function position(state: Json, stateVersion: number): unknown {
  const C = core();
  const s = restore(C, state);
  const m = C.measurements(s) as Measurements;
  const proof = m.noDraw
    ? null
    : {
        forward: animation(C, s, "forward", C.MSTEP),
        back: animation(C, s, "back", C.MSTEP),
      };
  return {
    stateVersion,
    A: xy(s.A), B: xy(s.B), C: xy(s.C), D: xy(s.D), E: xy(s.E),
    reading: {
      ...reading(C, s),
      // This illustration has no winner and no loser; the core's result is null.
      result: C.result(),
      proofSteps: proof,
    },
  };
}
