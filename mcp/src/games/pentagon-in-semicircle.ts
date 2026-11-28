/*
 * run_game_logic actions and saved-position reader for Pentagon in a
 * Semicircle (Bogomolny's PentagonInSemicircle applet, USAMO 2010 Problem 1).
 *
 * A = (50, 375) and B = (550, 375) are the ends of a diameter of a 250-unit
 * circle centred at O = (300, 375); X, Y and Z sit on the upper arc in the
 * order A-X-Y-Z-B. P, Q, R, S are the feet of the perpendiculars from Y onto
 * AX, BX, AZ and BZ. P, Q and the foot I of Y on AB form the Simson line of Y
 * in triangle ABX; R, S, I form the other one in triangle ABZ. The acute angle
 * between those two lines is always half of the central angle XOZ.
 *
 * Every number below is measured by the real core in
 * pentagon-in-semicircle/pentagon-in-semicircle-core.js, copied into
 * src/generated/cores/ at build time; coordinates are board units, y down,
 * angles printed here are degrees. The core also exposes the page's two
 * signed "Solution 2" residuals: its absolute form is the correct identity,
 * the page's signed subtraction can be negative. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Arcs = {
  AX: number; AY: number; BY: number; BZ: number; XZ: number;
  X: number; Y: number; Z: number;
};
type State = {
  X: Pt; Y: Pt; Z: Pt;
  showNames: boolean; showHint: boolean; showPremise: boolean;
  explored: boolean; moves: number;
};
type Geometry = {
  P: Pt; Q: Pt; R: Pt; S: Pt; I: Pt; C: Pt;
  circles: Record<string, { center: Pt; radius: number }>;
};
type Residuals = {
  simson: number; footOnAB: number; collinearPQ: number; collinearRS: number;
  pis: number; piyPay: number; siySby: number; arcIdentity: number;
  solution2: number; solution2Signed: number;
};
interface Core {
  WIDTH: number; HEIGHT: number; CX: number; CY: number; RADIUS: number;
  A: Pt; B: Pt; O: Pt;
  HANDLES: string[]; OPTIONS: string[];
  RANGE: Record<string, [number, number]>;
  pointAt(angle: number): Pt;
  polarAngle(p: Pt): number;
  projectToCircle(p: Pt): Pt | null;
  atAngles(angles?: Record<string, number>, options?: Json): State;
  movePoint(state: State, name: string, p: Pt): State | null;
  compute(state: State): Geometry;
  angle(u: Pt, v: Pt, w: Pt): number;
  acuteAngle(a: Pt, b: Pt, c: Pt, d: Pt): number;
  centralAngle(state: State): number;
  arcs(state: State): Arcs;
  isConvex(state: State): boolean;
  residuals(state: State): Residuals;
  describe(state: State): string;
  result(state: State): string | null;
}

const core = (): Core => cores["pentagon-in-semicircle"].PentagonInSemicircleCore as unknown as Core;

/* Core arithmetic keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Number(v.toFixed(6)) : NaN);
const deg = (radians: number): number => r6((radians * 180) / Math.PI);
const sig = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/* The logic test's tolerances: a millionth of a board unit, 1e-7 of a radian. */
const TOL_BOARD = 1e-6;
const TOL_ANGLE = 1e-7;
const within = (v: number, tol: number): boolean => Number.isFinite(v) && Math.abs(v) < tol;

function readPoint(raw: unknown, label: string): Pt {
  let x = NaN;
  let y = NaN;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y] or { x, y }`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (isPlain(raw)) {
    [x, y] = [Number(raw.x), Number(raw.y)];
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function readNumber(raw: unknown, label: string, fallback?: number): number {
  if (raw === undefined || raw === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${label}"`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`"${label}" must be a finite number, got ${JSON.stringify(raw)}`);
  return n;
}

function readBool(raw: unknown, label: string, fallback: boolean): boolean {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") throw new Error(`"${label}" must be true or false`);
  return raw;
}

/**
 * A real core state: X, Y and Z are either degrees under `angles` or board
 * points; a point is projected back onto the circle as the applet's drag does.
 * Omitted handles keep the applet's midpoint angles, so the picture is convex.
 */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of handles, angles and display options");
  const anglesArg = args.angles;
  if (anglesArg !== undefined && anglesArg !== null && !isPlain(anglesArg)) {
    throw new Error('"angles" must be an object with numeric X, Y and Z in degrees');
  }
  const options: Json = {
    showNames: readBool(args.showNames, "showNames", false),
    showHint: readBool(args.showHint, "showHint", false),
    showPremise: readBool(args.showPremise, "showPremise", false),
  };
  const angles: Record<string, number> = {};
  const points: Record<string, Pt> = {};
  for (const name of C.HANDLES) {
    const rawPoint = args[name];
    const rawAngle = isPlain(anglesArg) ? anglesArg[name] : undefined;
    if (rawPoint !== undefined && rawPoint !== null && rawAngle !== undefined && rawAngle !== null) {
      throw new Error(`"${name}" is given both as a point and as angles.${name}; give one or the other`);
    }
    if (rawAngle !== undefined && rawAngle !== null) {
      angles[name] = (readNumber(rawAngle, `angles.${name}`) * Math.PI) / 180;
    } else if (rawPoint !== undefined && rawPoint !== null) {
      const snapped = C.projectToCircle(readPoint(rawPoint, name));
      if (!snapped) throw new Error(`"${name}" is at O, where the applet's radial projection has no direction`);
      points[name] = snapped;
    }
  }
  let s = C.atAngles(angles, options);
  for (const [name, p] of Object.entries(points)) s = { ...s, [name]: p };
  const moves = readNumber(args.moves, "moves", 0);
  if (!Number.isInteger(moves) || moves < 0) throw new Error('"moves" must be a non-negative integer');
  s.moves = moves;
  s.explored = readBool(args.explored, "explored", false);
  return s;
}

/** Everything the actions and position() say about one picture, all from the core. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const r = C.residuals(s);
  const ac = C.arcs(s);
  const central = C.centralAngle(s);
  const half = central / 2;
  const between = C.acuteAngle(g.P, g.Q, g.R, g.S);
  return {
    board: {
      width: C.WIDTH, height: C.HEIGHT, center: pt(C.O), radius: r6(C.RADIUS),
      A: pt(C.A), B: pt(C.B),
    },
    handles: { X: pt(s.X), Y: pt(s.Y), Z: pt(s.Z) },
    anglesFromB: { X: deg(ac.X), Y: deg(ac.Y), Z: deg(ac.Z) },
    centralAngleXozDeg: deg(central),
    halfOfXozDeg: deg(half),
    anglePQ_RS_Deg: deg(between),
    halfAngleResidualDeg: sig(Number.isFinite(between) ? ((between - half) * 180) / Math.PI : NaN),
    feet: { P: pt(g.P), Q: pt(g.Q), R: pt(g.R), S: pt(g.S) },
    crossing: { I: pt(g.I), C: pt(g.C) },
    arcsDeg: {
      AX: deg(ac.AX), AY: deg(ac.AY), BY: deg(ac.BY),
      BZ: deg(ac.BZ), XZ: deg(ac.XZ),
    },
    arcIdentityResidualDeg: sig((r.arcIdentity * 180) / Math.PI),
    residuals: {
      simson: sig(r.simson), footOnAB: sig(r.footOnAB),
      collinearPQ: sig(r.collinearPQ), collinearRS: sig(r.collinearRS),
      anglePIS_minus_half: sig(r.pis),
      anglePIY_minus_PAY: sig(r.piyPay),
      angleSIY_minus_SBY: sig(r.siySby),
      arcIdentity: sig(r.arcIdentity),
      solution2: sig(r.solution2), solution2Signed: sig(r.solution2Signed),
    },
    tolerance: { board: TOL_BOARD, angle: TOL_ANGLE },
    holds: {
      convexPentagon: C.isConvex(s),
      halfAngleIdentity: within(r.simson, TOL_ANGLE),
      feetOnDiameter: within(r.footOnAB, TOL_BOARD),
      PQThroughI: within(r.collinearPQ, TOL_BOARD),
      RSThroughI: within(r.collinearRS, TOL_BOARD),
      cyclicQuadrilaterals: within(r.pis, TOL_ANGLE)
        && within(r.piyPay, TOL_ANGLE) && within(r.siySby, TOL_ANGLE),
      arcIdentity: within(r.arcIdentity, TOL_ANGLE),
      correctedSolution2: within(r.solution2, TOL_ANGLE),
    },
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    status: C.describe(s),
  };
}

const HALF_NOTE =
  "P, Q are the feet from Y on AX and BX, so P, Q and I (Y's foot on AB) are the Simson line of Y in triangle ABX; R, S and I are the one in triangle ABZ. The core drops the four feet with its own nearest-point routine, intersects the two lines, and checks that I lies on AB, that each triple is collinear, and that the acute angle between the lines equals half of angle XOZ. The status line is the core's own description of this picture.";
const ARC_NOTE =
  "Angle XAY is half the arc XY and angle ZBY is half the arc ZY, so their sum is half the arc XZ. Since the semicircle is 180 degrees, arc AY + arc BY = 180 and arc AX + arc BZ + arc XZ = 180; subtracting gives arc AY + arc BY - arc AX - arc BZ = arc XZ. Every angle here is measured by the core from the saved points.";
const SOLUTION2_NOTE =
  "The page writes angle PIS = angle PQY + angle SRY - angle RCB. QYR and RCB have pairwise perpendicular sides, so they are equal or supplementary; in the supplementary case the page's signed subtraction is negative instead of half of XOZ. The core reports that signed value alongside its acute (absolute) value, which is the correct identity. This is a correction to Solution 2, not a change to the theorem.";
const DRAG_NOTE =
  "The page's blue handles stay on the circle: a pointer position is shifted by the grab delta and then projected radially back from O, while a click exactly at O leaves the point where it was. This action runs that same core move; the reading below is the new picture, with the half-angle and Simson residuals re-measured.";

/* The page's own saved example, as action arguments. */
const SAVED_ARGS =
  '{"X":[93.39226061431452,234.24048157962216],' +
  '"Y":[161.10744174509952,167.13259692436364],' +
  '"Z":[438.89255825490056,167.1325969243637],' +
  '"showNames":false,"showHint":false,"showPremise":false,"explored":true,"moves":1}';

export function actions(): GameActions {
  return {
    half_angle_and_simson: {
      describe:
        "For the pentagon A-X-Y-Z-B on the semicircle, give X, Y, Z either as angles in degrees under `angles` or as [x, y] board points (y downward, on a 600 x 500 board with A = (50, 375), B = (550, 375)); omit a handle to keep the applet's midpoint angle. The real core drops the perpendicular feet P, Q, R, S from Y to AX, BX, AZ, BZ, intersects PQ with RS at I, and measures the acute angle between them against half of angle XOZ, the two Simson collinearities, I's position on AB and the cyclic-quadrilateral angle equalities. Bad points, a point at O, a bad option or a negative move count is rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        return { ...reading(C, readState(C, args)), note: HALF_NOTE };
      },
    },

    arc_identity: {
      describe:
        "For the same picture (arguments as in half_angle_and_simson), measure the five arcs from B in degrees and the two inscribed angles at A and B, and check the identity arc AY + arc BY - arc AX - arc BZ = arc XZ that the first solution on the page uses. It also compares angle XAY with half the arc XY and angle ZBY with half the arc ZY, and returns the core's residual in degrees; the identity is exact on any placement of the handles on the arc.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const ac = C.arcs(s);
        const inscribedXAY = C.angle(s.X, C.A, s.Y);
        const inscribedZBY = C.angle(s.Z, C.B, s.Y);
        const halfXY = Math.abs(ac.X - ac.Y) / 2;
        const halfZY = Math.abs(ac.Y - ac.Z) / 2;
        return {
          anglesFromB: { X: deg(ac.X), Y: deg(ac.Y), Z: deg(ac.Z) },
          arcsDeg: reading(C, s).arcsDeg,
          semicircle: {
            arcAYPlusBYDeg: deg(ac.AY + ac.BY),
            arcAXPlusBZPlusXZDeg: deg(ac.AX + ac.BZ + ac.XZ),
            bothAre180: within(ac.AY + ac.BY - Math.PI, TOL_ANGLE)
              && within(ac.AX + ac.BZ + ac.XZ - Math.PI, TOL_ANGLE),
          },
          inscribed: {
            XAYDeg: deg(inscribedXAY), halfArcXYDeg: deg(halfXY),
            ZBYDeg: deg(inscribedZBY), halfArcZYDeg: deg(halfZY),
            sumDeg: deg(inscribedXAY + inscribedZBY), halfArcXZDeg: deg(ac.XZ / 2),
            inscribedSumMatchesHalfArcXZ: within(inscribedXAY + inscribedZBY - ac.XZ / 2, TOL_ANGLE),
          },
          identity: {
            arcAYPlusBYMinusAXMinusBZDeg: deg(ac.AY + ac.BY - ac.AX - ac.BZ),
            arcXZDeg: deg(ac.XZ),
            residualDeg: sig((C.residuals(s).arcIdentity * 180) / Math.PI),
            exact: within(C.residuals(s).arcIdentity, TOL_ANGLE),
          },
          note: ARC_NOTE,
        };
      },
    },

    solution2_signed_vs_absolute: {
      describe:
        "For the same picture (arguments as in half_angle_and_simson), compare the page's Solution 2 with the corrected one: angle PQY + angle SRY - angle RCB can be negative because QYR and RCB may be supplementary, while its absolute value equals half of angle XOZ. Returns each of the three angles, the core's signed residual and its absolute residual in degrees, and says whether the page's expression would print a negative number. The example arguments reproduce the page's negative case.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const r = C.residuals(s);
        const half = C.centralAngle(s) / 2;
        return {
          anglesFromB: reading(C, s).anglesFromB,
          inscribedDeg: {
            PQY: deg(C.angle(g.P, g.Q, s.Y)),
            SRY: deg(C.angle(g.S, g.R, s.Y)),
            RCB: deg(C.angle(g.R, g.C, C.B)),
          },
          centralAngleXozDeg: deg(2 * half),
          halfOfXozDeg: deg(half),
          pageSignedExpressionDeg: deg(r.solution2Signed + half),
          pageSignedResidualDeg: sig((r.solution2Signed * 180) / Math.PI),
          correctedAcuteResidualDeg: sig((r.solution2 * 180) / Math.PI),
          pageExpressionNegative: Number.isFinite(r.solution2Signed) && r.solution2Signed < 0,
          correctedMatchesHalfAngle: within(r.solution2, TOL_ANGLE),
          note: SOLUTION2_NOTE,
        };
      },
    },

    drag_handle: {
      describe:
        "Take one handle named in `handle` (X, Y or Z) and move it to `to`, either a [x, y] board point or an angle in degrees on the circle; the other handles and the display options are given as in half_angle_and_simson. The core projects the target radially back onto the circle exactly as the page's drag does and re-measures the Simson lines and the half-angle identity; a target at the centre O is rejected because the applet leaves such a point alone.",
      args: '{"handle":"Y","to":132,"angles":{"X":135,"Z":63},"explored":true,"moves":1}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object with a handle and its target");
        const handle = args.handle;
        if (typeof handle !== "string" || !C.HANDLES.includes(handle)) {
          throw new Error(`"handle" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(handle)}`);
        }
        const to = args.to;
        if (to === undefined || to === null) throw new Error('missing required argument "to"');
        const target = typeof to === "number" || typeof to === "string"
          ? C.pointAt((readNumber(to, "to") * Math.PI) / 180)
          : readPoint(to, "to");
        const s = readState(C, args);
        const next = C.movePoint(s, handle, target);
        if (!next) throw new Error('that target is at O, where the applet cannot project a point onto the circle');
        const before = reading(C, s);
        const after = reading(C, next);
        const moved = next[handle as "X" | "Y" | "Z"];
        return {
          handle,
          requestedPoint: pt(target),
          applied: true,
          snappedToCircleError: sig(Math.hypot(moved.x - C.CX, moved.y - C.CY) - C.RADIUS),
          movesBefore: s.moves,
          movesAfter: next.moves,
          exploredAfter: next.explored,
          before: {
            anglesFromB: before.anglesFromB,
            centralAngleXozDeg: before.centralAngleXozDeg,
            halfOfXozDeg: before.halfOfXozDeg,
            anglePQ_RS_Deg: before.anglePQ_RS_Deg,
          },
          after: {
            handles: after.handles,
            anglesFromB: after.anglesFromB,
            centralAngleXozDeg: after.centralAngleXozDeg,
            halfOfXozDeg: after.halfOfXozDeg,
            anglePQ_RS_Deg: after.anglePQ_RS_Deg,
            residuals: after.residuals,
            holds: after.holds,
            convexPentagon: after.holds.convexPentagon,
            status: after.status,
          },
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Pentagon in a Semicircle state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("saved Pentagon in a Semicircle position must be an object");
  const C = core();
  const s = readState(C, state);
  const r = reading(C, s);
  return {
    stateVersion,
    saved: {
      X: pt(s.X), Y: pt(s.Y), Z: pt(s.Z),
      anglesFromB: r.anglesFromB,
      showNames: s.showNames, showHint: s.showHint, showPremise: s.showPremise,
      explored: s.explored, moves: s.moves,
    },
    reading: r,
    coreDescription: C.describe(s),
    note:
      "Track.state saves the three arc handles, the three display options, the explored flag and the move count; the core rebuilds the four feet, the two Simson lines and their intersection from those handles and re-measures every residual. "
      + HALF_NOTE + " " + ARC_NOTE,
  };
}
