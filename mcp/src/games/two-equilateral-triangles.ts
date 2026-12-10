/*
 * run_game_logic actions and saved-position reader for Two Equilateral
 * Triangles (Bogomolny's TwoEquilateralTriangles applet).
 *
 * The real core is two-equilateral-triangles/two-equilateral-triangles-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by it. Coordinates are board units of the page's 430 x 300 SVG,
 * with y down. Triangle ABC is fixed and equilateral (A at the top, BC the
 * horizontal base, side 240); D slides along BC, stored by the core as a
 * fraction t from B (0) to C (1). ADE is the second equilateral triangle
 * built on AD, with E on the same side of AD as C.
 *
 * The claim is CE parallel to AB. The core's proof is a rotation: turn the
 * figure 60 degrees about A in the direction sending B to C, and D lands
 * exactly on E while C lands on C' (Cp). E therefore lies on CC', that
 * segment is the turned BC and is parallel to AB, and |CE| = |t| * side.
 * The one exception on the segment is t = 0: D = B and E = C, so there is
 * no line CE at all. This is an illustration, so there is no win or loss.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; Cp: Pt; t: number; side: number };
type Measurements = {
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; Cp: Pt; t: number; side: number;
  sidesABC: { AB: number; BC: number; CA: number };
  sidesADE: { AD: number; DE: number; EA: number };
  angles: {
    BAC: number; ABC: number; BCA: number;
    DAE: number; ADE: number; DEA: number; ACE: number; CACp: number;
  };
  ceLength: number; degenerateCE: boolean; ccPrimeLength: number;
  parallelCross: number; lineAngle: number | null;
  sameSide: boolean; eOnCCprime: boolean;
};
type Claims = {
  abcEquilateral: boolean; adeEquilateral: boolean; eSameSideAsC: boolean;
  rotationSendsBtoC: boolean; rotationMapsDE: boolean; rotationMapsCCp: boolean;
  eOnCCprimeLine: boolean; ccPrimeParallelAB: boolean; ceParallelAB: boolean;
  ceDirectionParallel: boolean; angleACE60: boolean; angleCACp60: boolean;
};
type Core = {
  BOARD: { width: number; height: number };
  SIDE: number; START_T: number; ROT: number;
  rotateAbout(P: Pt, Q: Pt, angle: number, orientation: number): Pt;
  start(options?: { t?: number }): State;
  fromT(t: number): State;
  withT(s: State, t: number): State;
  withPoint(s: State, p: Pt): State;
  measurements(s: State): Measurements;
  claims(s: State): Claims;
  result(s: State): null;
  distance(p: Pt, q: Pt): number;
  parallelCross(s: State): number;
};

const core = (): Core =>
  cores["two-equilateral-triangles"].TwoEquilateralTrianglesCore as unknown as Core;

const NO_GAME = "This is an illustration, so there is no win or loss; the tracker records exploration.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt): Pt => ({ x: round(p.x), y: round(p.y) });
const degrees = (radians: number): number => (radians * 180) / Math.PI;

/** A finite number (or numeric string), never null/boolean/array/object. */
function finiteNumber(raw: unknown, label: string): number {
  if (
    raw === null || raw === undefined || typeof raw === "boolean" ||
    typeof raw === "object" || (typeof raw === "string" && raw.trim() === "")
  ) {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as { x, y } or [x, y]; used only for a saved D with no saved t. */
function readPoint(raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return { x: finiteNumber(raw[0], label), y: finiteNumber(raw[1], label) };
  }
  if (raw && typeof raw === "object") {
    const o = raw as Json;
    return { x: finiteNumber(o.x, label), y: finiteNumber(o.y, label) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
}

/** A saved point echoed leniently, or null when it cannot be read. */
function savedPoint(raw: unknown): Pt | null {
  try {
    return pt(readPoint(raw, "saved point"));
  } catch {
    return null;
  }
}

type Reading = ReturnType<typeof reading>;

/** One measurements() and one claims() call, shaped for the model. */
function reading(C: Core, s: State) {
  const m = C.measurements(s);
  const cl = C.claims(s);
  const expectedCeLength = Math.abs(s.t) * s.side;
  const rotB = C.rotateAbout(s.A, s.B, C.ROT, -1);
  const rotD = C.rotateAbout(s.A, s.D, C.ROT, -1);
  const rotC = C.rotateAbout(s.A, s.C, C.ROT, -1);
  return {
    t: s.t,
    percentFromB: round(s.t * 100),
    onSegment: s.t >= 0 && s.t <= 1,
    side: s.side,
    points: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), E: pt(s.E), Cp: pt(s.Cp) },
    sidesABC: { AB: round(m.sidesABC.AB), BC: round(m.sidesABC.BC), CA: round(m.sidesABC.CA) },
    sidesADE: { AD: round(m.sidesADE.AD), DE: round(m.sidesADE.DE), EA: round(m.sidesADE.EA) },
    anglesDegrees: {
      BAC: round(degrees(m.angles.BAC)),
      ABC: round(degrees(m.angles.ABC)),
      BCA: round(degrees(m.angles.BCA)),
      DAE: round(degrees(m.angles.DAE)),
      ADE: round(degrees(m.angles.ADE)),
      DEA: round(degrees(m.angles.DEA)),
      // The core's angleAt returns 0 for a zero ray; at t = 0 there is no CE.
      ACE: m.degenerateCE ? null : round(degrees(m.angles.ACE)),
      CACp: round(degrees(m.angles.CACp)),
    },
    ceLength: round(m.ceLength),
    expectedCeLength: round(expectedCeLength),
    ceResidual: sig(m.ceLength - expectedCeLength),
    ccPrimeLength: round(m.ccPrimeLength),
    degenerateCE: m.degenerateCE,
    parallelCross: sig(m.parallelCross),
    lineAngleDegrees: m.lineAngle === null ? null : round(degrees(m.lineAngle)),
    rotation: {
      about: "A, by 60 degrees, in the direction sending B to C (Cp is C')",
      sendsBtoC: {
        image: pt(rotB), target: pt(s.C),
        distance: sig(C.distance(rotB, s.C)), holds: cl.rotationSendsBtoC,
      },
      mapsDtoE: {
        image: pt(rotD), target: pt(s.E),
        distance: sig(C.distance(rotD, s.E)), holds: cl.rotationMapsDE,
      },
      mapsCtoCp: {
        image: pt(rotC), target: pt(s.Cp),
        distance: sig(C.distance(rotC, s.Cp)), holds: cl.rotationMapsCCp,
      },
    },
    claims: cl,
    ceParallelAB: cl.ceParallelAB,
    result: C.result(s),
  };
}

function noteFor(r: Reading): string {
  if (r.degenerateCE) {
    return (
      `At t = 0, D is at B and E sits exactly on C (${r.points.E.x}, ${r.points.E.y}), so there is ` +
      `no line CE and no angle ACE to check. The direction claim still holds in the core ` +
      `(ceDirectionParallel = ${r.claims.ceDirectionParallel}, |CE| = 0 = 0 * ${r.side}), but ` +
      `ceParallelAB as a genuine line is false. Drag D away from B. ${NO_GAME}`
    );
  }
  const end =
    Math.abs(r.t - 1) < 1e-12
      ? " At t = 1, D = C and E = Cp itself, so CE is the segment CC'."
      : "";
  const where = r.onSegment
    ? `D is at t = ${r.t} (${r.percentFromB}% of the way from B to C), so E = (${r.points.E.x}, ${r.points.E.y}) ` +
      `and |CE| = ${r.ceLength} = t * ${r.side} (residual ${r.ceResidual}).`
    : `D is at t = ${r.t} on the whole line BC, outside the segment the page allows, so ` +
      `|CE| = ${r.ceLength} = |t| * ${r.side} (residual ${r.ceResidual}) and angle ACE is ` +
      `${r.anglesDegrees.ACE} degrees (${r.t > 0 ? "60" : "120"} degrees for the directed ray).`;
  const ace = r.anglesDegrees.ACE;
  const aceNote =
    ace !== null && Math.abs(ace - r.anglesDegrees.BAC) < 1e-6
      ? ` matches angle BAC = ${r.anglesDegrees.BAC} degrees, the corresponding-angle proof`
      : ace !== null && Math.abs(ace + r.anglesDegrees.BAC - 180) < 1e-6
        ? ` is supplementary to angle BAC = ${r.anglesDegrees.BAC} degrees (the directed ray points the other way, so the undirected lines are still parallel)`
        : "";
  return (
    `${where} The core measures the (undirected) angle between CE and AB as ` +
    `${r.lineAngleDegrees} degrees (parallelCross ${r.parallelCross}), so CE is parallel ` +
    `to AB: ceParallelAB = ${r.ceParallelAB}. Rotating about A by 60 degrees sends ` +
    `B to C, D to E and C to Cp (= C'), with distances ${r.rotation.sendsBtoC.distance}, ` +
    `${r.rotation.mapsDtoE.distance} and ${r.rotation.mapsCtoCp.distance}; hence E lies on ` +
    `CC', which is as long as BC (${r.ccPrimeLength}) and parallel to AB, and angle ACE = ` +
    `${r.anglesDegrees.ACE} degrees${aceNote}.${end} ${NO_GAME}`
  );
}

function readTArg(args: Json, C: Core): number {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error('arguments must be an object like {"t": 0.7}');
  }
  if (args.t === undefined || args.t === null) return C.START_T;
  return finiteNumber(args.t, 'argument "t"');
}

export function actions(): GameActions {
  return {
    check_ce_parallel: {
      describe:
        "Place D at fraction t of BC (0 at B, 1 at C; omit t for the page's opening 0.7; a t outside [0, 1] is clamped, as the page keeps D on the segment) and run the real core: it reports A, B, C, D, E and Cp (C'), the sides of equilateral ABC and ADE, every angle in degrees, |CE| checked against t*240, the parallel cross and line angle between CE and AB, the 60-degree rotation about A sending B->C, D->E and C->Cp, and the core's claim verdicts including ceParallelAB. At t = 0, E = C and there is no line CE.",
      args: '{"t": 0.7}',
      run: (args) => {
        const C = core();
        const requestedT = readTArg(args, C);
        const s = C.start({ t: requestedT });
        const r = reading(C, s);
        return {
          ...r,
          requestedT,
          clamped: requestedT !== s.t,
          note: noteFor(r),
        };
      },
    },

    whole_line_bc: {
      describe:
        "Place D at fraction t anywhere on the whole line BC, not clamped to the segment (the core's fromT; t is required), and run the real core with the same reading as check_ce_parallel. The CE direction stays parallel to AB for every t and |CE| = |t|*240; CE is a genuine line exactly when t is not 0, angle ACE is 60 degrees for t > 0 and 120 degrees for t < 0, and the 60-degree rotation about A still sends D to E. The page itself keeps D between B and C.",
      args: '{"t": 1.5}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error('arguments must be an object like {"t": 1.5}');
        }
        if (args.t === undefined || args.t === null) {
          throw new Error('missing required argument "t" (any fraction along the line BC, e.g. 1.5 or -0.5)');
        }
        const t = finiteNumber(args.t, 'argument "t"');
        const s = C.fromT(t);
        const r = reading(C, s);
        return {
          ...r,
          requestedT: t,
          clamped: false,
          note: noteFor(r),
        };
      },
    },
  };
}

/** Echo the saved core state, then rebuild and re-measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Equilateral Triangles state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      `saved Two Equilateral Triangles position must be an object with "t" (D's fraction along BC), got ${JSON.stringify(state)}`,
    );
  }
  const C = core();
  let s: State;
  let rebuiltFrom: string;
  if (state.t !== undefined && state.t !== null) {
    const t = finiteNumber(state.t, 'saved position "t"');
    // fromT agrees with start() inside [0, 1] and preserves a t the page
    // could not produce; the page itself only ever saves 0 <= t <= 1.
    s = C.fromT(t);
    rebuiltFrom = 'saved "t"';
  } else if (state.D !== undefined && state.D !== null) {
    const d = readPoint(state.D, 'saved position "D"');
    s = C.withPoint(C.start({}), d);
    rebuiltFrom = 'saved "D" point, projected onto BC by the core';
  } else {
    throw new Error(
      'saved Two Equilateral Triangles position needs a finite "t" (D\'s fraction along BC, as Track.state saves it) or a "D" point',
    );
  }
  const r = reading(C, s);
  const savedSide =
    typeof state.side === "number" && Number.isFinite(state.side) ? state.side : null;
  return {
    ...state,
    stateVersion,
    rebuiltFrom,
    saved: {
      A: savedPoint(state.A), B: savedPoint(state.B), C: savedPoint(state.C),
      D: savedPoint(state.D), E: savedPoint(state.E), Cp: savedPoint(state.Cp),
      t: typeof state.t === "number" && Number.isFinite(state.t) ? state.t : null,
      side: savedSide,
    },
    ...r,
    note:
      "Track.state saved the page's whole core state (A, B, C, D, E, Cp, t and side in the " +
      "430 x 300 board, y down); the core rebuilds every point from " + rebuiltFrom + ". " +
      noteFor(r),
  };
}
