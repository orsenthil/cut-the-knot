/*
 * run_game_logic actions and saved-position reader for Orthologic Pedal.
 *
 * Every number below is derived from the game's real core, copied into
 * src/generated/cores/ at build time from orthologic-pedal-core.js. The core
 * builds the pedal triangle of P and checks the two classical claims: its
 * perpendiculars from A, B, C concur at P' (orthology), and P' is the isogonal
 * conjugate of P (equal angles, measured through sines). See _shared.ts for
 * the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["orthologic-pedal"].OrthologicPedalCore;

type Point = { x: number; y: number };

function readPoint(value: unknown, label: string): Point {
  const p = value as Json;
  if (!p || !Number.isFinite(Number(p.x)) || !Number.isFinite(Number(p.y))) {
    throw new Error(`${label} must have numeric x and y`);
  }
  return { x: Number(p.x), y: Number(p.y) };
}

/* The core writes NaN for points that cannot be built; JSON cannot carry it. */
function safeNum(n: unknown): number | null {
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

function safePoint(p: unknown): Point | null {
  if (!p || typeof p !== "object") return null;
  const q = p as Json;
  const x = safeNum(q.x), y = safeNum(q.y);
  return x === null || y === null ? null : { x, y };
}

/**
 * The core's start() only reads width/height - it always draws its own opening
 * figure - so the other fields are applied with the core's own movePoint and
 * setFlag. That is exactly how the page builds its state too.
 */
function readConfig(args: Json) {
  const C = core();
  let s = C.start({
    width: args.width === undefined ? undefined : num(args, "width"),
    height: args.height === undefined ? undefined : num(args, "height"),
  });
  for (const name of ["A", "B", "C", "P"] as const) {
    if (args[name] !== undefined) s = C.movePoint(s, name, readPoint(args[name], name));
  }
  for (const [key, flag] of [["showNames", "names"], ["showRightAngles", "rightAngles"], ["showIsogonal", "isogonal"]] as const) {
    if (args[key] !== undefined) s = C.setFlag(s, flag, args[key] === true);
  }
  return s;
}

/** The three sines returned by isogonalError; null marks a singular vertex. */
function isogonal(s: unknown, d: unknown) {
  const C = core();
  const e = (C.isogonalError(s, d) as unknown[]).map(safeNum);
  return {
    errors: { atA: e[0], atB: e[1], atC: e[2] },
    equalAngles: {
      atA: e[0] !== null && e[0] < 1e-6,
      atB: e[1] !== null && e[1] < 1e-6,
      atC: e[2] !== null && e[2] < 1e-6,
    },
  };
}

export function actions(): GameActions {
  return {
    pedal_orthology: {
      describe:
        "Drop the perpendiculars from P to the sides of triangle ABC to form the pedal triangle A'B'C', then drop perpendiculars from A, B, C onto its opposite sides. Report their meeting point P', the residual showing the third perpendicular also passes through it, and a sine-based check at each vertex showing P' is the isogonal conjugate of P. This is the triangle theorem, not the quadrilateral orthology of a different game.",
      args: '{ "A": {"x": 298.62, "y": 75.06}, "B": {"x": 201.95, "y": 338.52}, "C": {"x": 447.01, "y": 195.2}, "P": {"x": 300, "y": 225} }',
      run: (args) => {
        const C = core();
        const s = readConfig(args);
        const d = C.compute(s);
        const conc = safeNum(C.concurrencyError(s, d));
        const angles = isogonal(s, d);
        const right = (C.pedalRightAngles(s, d) as unknown[]).map(safeNum);
        return {
          A: s.A, B: s.B, C: s.C, P: s.P,
          feet: { Ap: safePoint(d.Ap), Bp: safePoint(d.Bp), Cp: safePoint(d.Cp) },
          oppositeFeet: { Aa: safePoint(d.Aa), Bb: safePoint(d.Bb), Cc: safePoint(d.Cc) },
          meetingPointPp: safePoint(d.Pp),
          concurrencyError: conc,
          orthologic: conc !== null && conc < 1e-6,
          isogonalErrors: angles.errors,
          equalAngles: angles.equalAngles,
          pedalRightAngles: { atAp: right[0], atBp: right[1], atCp: right[2] },
          pedalArea: safeNum(C.pedalArea(s, d)),
          note: C.describe(s, d),
        };
      },
    },
    simson_line: {
      describe:
        "Put P on the circumcircle of ABC (choose an arc angle, or pass P directly) and see the pedal feet collapse onto one line - the Simson line - while the meeting point P' runs off to infinity because two perpendiculars become parallel. Compare with P at the circumcenter, where the feet form the medial triangle and P' is the finite orthocenter.",
      args: '{ "A": {"x": 298.62, "y": 75.06}, "B": {"x": 201.95, "y": 338.52}, "C": {"x": 447.01, "y": 195.2} }',
      run: (args) => {
        const C = core();
        const s = readConfig(args);
        const O = safePoint(C.circumcenter(s.A, s.B, s.C));
        const side = Math.max(C.dist(s.A, s.B), C.dist(s.B, s.C), C.dist(s.A, s.C));
        const tolerance = 1e-6 * side * side;
        const onP = args.P ? readPoint(args.P, "P") : O
          ? (() => {
              const r = C.dist(O, s.A);
              const t = num(args, "angle", 0.6);
              return { x: O.x + r * Math.cos(t), y: O.y + r * Math.sin(t) };
            })()
          : s.P;
        const onState = args.P ? s : C.movePoint(s, "P", onP);
        const offState = O ? C.movePoint(s, "P", O) : s;
        const onD = C.compute(onState);
        const offD = C.compute(offState);
        const onArea = safeNum(C.pedalArea(onState, onD));
        const offArea = safeNum(C.pedalArea(offState, offD));
        const onFinite = safePoint(onD.Pp) !== null;
        const degenerate = onArea !== null && onArea < tolerance && !onFinite;
        return {
          circumcenter: O,
          circumradius: O ? C.dist(O, s.A) : null,
          onCircumcircle: {
            P: onState.P,
            feet: { Ap: safePoint(onD.Ap), Bp: safePoint(onD.Bp), Cp: safePoint(onD.Cp) },
            pedalArea: onArea,
            finitePp: onFinite,
            note: C.describe(onState, onD),
          },
          atCircumcenter: {
            P: offState.P,
            pedalArea: offArea,
            finitePp: safePoint(offD.Pp) !== null,
            meetingPointPp: safePoint(offD.Pp),
            note: C.describe(offState, offD),
          },
          simsonLine: degenerate,
          tolerance,
          note: degenerate
            ? "With P on the circumcircle the three feet lie on the Simson line, so the pedal triangle has zero area. The perpendiculars from A and B are then parallel and P' runs to infinity; with P at the circumcenter the feet are the medial triangle and P' is the finite orthocenter."
            : "The feet are not quite collinear here: keep P on the circumcircle (or pass a point on it) to see the Simson-line degeneracy and the non-finite P'.",
        };
      },
    },
  };
}

/** What the core says about the position saved by the page with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  const C = core();
  const s = readConfig(state);
  const d = C.compute(s);
  const conc = safeNum(C.concurrencyError(s, d));
  const angles = isogonal(s, d);
  const area = safeNum(C.pedalArea(s, d));
  const side = Math.max(C.dist(s.A, s.B), C.dist(s.B, s.C), C.dist(s.A, s.C));
  return {
    stateVersion,
    width: s.width, height: s.height,
    A: s.A, B: s.B, C: s.C, P: s.P,
    showNames: s.showNames, showRightAngles: s.showRightAngles, showIsogonal: s.showIsogonal,
    feet: { Ap: safePoint(d.Ap), Bp: safePoint(d.Bp), Cp: safePoint(d.Cp) },
    meetingPointPp: safePoint(d.Pp),
    concurrencyError: conc,
    orthologic: conc !== null && conc < 1e-6,
    isogonalErrors: angles.errors,
    equalAngles: angles.equalAngles,
    pedalArea: area,
    simsonLine: area !== null && area < 1e-6 * side * side,
    note: C.describe(s, d),
  };
}
