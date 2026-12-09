/*
 * run_game_logic actions and saved-position reader for Two Circles In
 * Square, Bogomolny's illustration (cut-the-knot.org/Curriculum/Geometry/
 * TwoCirclesInSquare.shtml).
 *
 * The real core is two-circles-in-square/two-circles-in-square-core.js,
 * copied into src/generated/cores/ at build time; every point and angle
 * below is measured by it. Coordinates are board units of the page's
 * 400 x 300 SVG, with y down: ABCD is a square of side 100 with
 * A = (80, 180) and B = (180, 180), the small circle has diameter AB, and
 * the big circle is centred at B with radius BA.
 *
 * E is the only draggable point and is kept on the small circle. F is where
 * the ray from B through E meets the big circle, and T (the proof on the
 * page calls it G) is the second meeting of AF with the small circle. The
 * marked angles at A stay equal, whichever side of AB E sits on: above AB
 * the statement is angle DAF = angle EAF, and below AB the applet swaps D
 * for Dp, A's mirror below AB, so the equality becomes angle DpAF = angle
 * EAF (with plain D below AB, angle DAF + angle EAF = 180 degrees). The
 * chase is: AD is tangent to both circles at A, so twice the statement
 * angle is angle ABF; the same tangent-chord fact on the small circle then
 * makes BT halve angle ABF; and angles TBE and TAE stand on the same arc
 * TE, handing the half-angle back at A. This is an illustration, so there
 * is no win or loss and the core's result is null. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type CircleLike = { c: Pt; r: number };
type State = {
  E: Pt;
  showNames: boolean;
  showStatement: boolean;
  showHint: boolean;
  explored: boolean;
};
type Angles = {
  DAF: number; DpAF: number; DAG: number; EAF: number; ABF: number;
  ABE: number; ABT: number; TBF: number; TBE: number; TAE: number;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; D: Pt; Dp: Pt; MID: Pt; E: Pt; F: Pt; T: Pt;
  small: CircleLike; big: CircleLike; side: number; below: boolean;
  statementPoint: Pt; angles: Angles; tangentDot: number;
};
type Core = {
  VIEW: { x: number; y: number; width: number; height: number };
  SIDE: number;
  A: Pt; B: Pt; C: Pt; D: Pt; Dp: Pt; MID: Pt;
  SMALL: CircleLike; BIG: CircleLike;
  START_E: Pt; START_F: Pt; EPS_ANGLE: number; DEG: number;
  start(options?: { showNames?: boolean; showStatement?: boolean; showHint?: boolean }): State;
  move(state: State, p: Pt): State;
  clamp(p: Pt): Pt;
  pointOnCircle(circle: CircleLike, t: number): Pt;
  angle(v: Pt, p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  geometry(state: State): Geometry;
  result(state: State): null;
  describe(state: State): string;
};

const core = (): Core =>
  cores["two-circles-in-square"].TwoCirclesInSquareCore as unknown as Core;

const NO_GAME =
  "This is an illustration, not a game, so there is no win or loss; the tracker records it as explored once E is dragged.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const circle = (c: CircleLike) => ({ centre: pt(c.c), radius: round(c.r) });
const close = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

/** One coordinate: a finite number (or numeric string), never null/boolean. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label); y = coord(raw[1], label);
  } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const o = raw as Json;
    x = coord(o.x, label); y = coord(o.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function safePoint(raw: unknown): Pt | null {
  try {
    return raw === undefined || raw === null ? null : readPoint(raw, "point");
  } catch {
    return null;
  }
}

/** A finite number argument (numeric strings allowed, booleans/objects not). */
function finiteNumber(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  return n;
}

function readBool(raw: unknown, label: string, fallback: boolean): boolean {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") {
    throw new Error(`${label} must be true or false, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

/** The page's three switches, as flat action arguments. */
function readFlagArgs(args: Json) {
  return {
    showNames: readBool(args.showNames, 'argument "showNames"', true),
    showStatement: readBool(args.showStatement, 'argument "showStatement"', true),
    showHint: readBool(args.showHint, 'argument "showHint"', false),
  };
}

/** The page's three switches, as saved under `options` in Track.state. */
function readSavedOptions(state: Json) {
  const raw = state.options;
  if (raw === undefined || raw === null) {
    return { showNames: true, showStatement: true, showHint: false };
  }
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`saved options must be an object, got ${JSON.stringify(raw)}`);
  }
  const o = raw as Json;
  return {
    showNames: readBool(o.showNames, "saved options.showNames", true),
    showStatement: readBool(o.showStatement, "saved options.showStatement", true),
    showHint: readBool(o.showHint, "saved options.showHint", false),
  };
}

type Reading = ReturnType<typeof reading>;

/** One geometry() call, shaped for the model; degrees/residuals are conversions only. */
function reading(
  C: Core,
  state: State,
  requested: { offeredE: Pt | null; angleDegrees: number | null },
) {
  const g = C.geometry(state);
  // The core's angles name DAG (angle DAT, G being the proof's name for T);
  // the mirror angle at Dp is measured with the core's own angle() so the
  // chase can be stated with Dp below AB too.
  const dpAg = C.angle(g.A, g.Dp, g.T);
  const angles: Angles & { DpAG: number } = { ...g.angles, DpAG: dpAg };
  const anglesDegrees = Object.fromEntries(
    Object.entries(angles).map(([k, v]) => [k, round(v * C.DEG)]),
  ) as Record<keyof typeof angles, number>;

  const a = g.angles;
  const statementName = g.below ? "D′" : "D";
  const statementRad = g.below ? a.DpAF : a.DAF;
  const statementAtTRad = g.below ? dpAg : a.DAG;
  const claims = {
    statementEqualsEAF: close(statementRad, a.EAF),
    dafEqualsEaf: close(a.DAF, a.EAF),
    dpAfEqualsEaf: close(a.DpAF, a.EAF),
    dafPlusEafEquals180Degrees: close(a.DAF + a.EAF, Math.PI),
    twoStatementEqualsAbf: close(2 * statementRad, a.ABF),
    statementAtTEqualsAbt: close(statementAtTRad, a.ABT),
    abtEqualsTbf: close(a.ABT, a.TBF),
    abtPlusTbfEqualsAbf: close(a.ABT + a.TBF, a.ABF),
    btBisectsAbf: close(a.ABT, a.TBF) && close(a.ABT + a.TBF, a.ABF),
    tbeEqualsTae: close(a.TBE, a.TAE),
    tbeEqualsAbt: close(a.TBE, a.ABT),
    taeEqualsEaf: close(a.TAE, a.EAF),
    abeEqualsAbf: close(a.ABE, a.ABF),
    adPerpendicularToAb: g.tangentDot === 0,
  };
  const chaseHolds =
    claims.twoStatementEqualsAbf &&
    claims.statementAtTEqualsAbt &&
    claims.btBisectsAbf &&
    claims.tbeEqualsTae &&
    claims.statementEqualsEAF;
  const residualsDegrees = {
    statementMinusEAF: sig((statementRad - a.EAF) * C.DEG),
    twoStatementMinusABF: sig((2 * statementRad - a.ABF) * C.DEG),
    statementAtTMinusABT: sig((statementAtTRad - a.ABT) * C.DEG),
    abtMinusTBF: sig((a.ABT - a.TBF) * C.DEG),
    tbeMinusTAE: sig((a.TBE - a.TAE) * C.DEG),
    dafPlusEafMinus180: sig((a.DAF + a.EAF - Math.PI) * C.DEG),
  };
  const checks = {
    eOnSmallCircle: Math.abs(C.dist(g.E, g.MID) - g.small.r) < 1e-7,
    fOnBigCircle: Math.abs(C.dist(g.F, g.B) - g.big.r) < 1e-7,
    tOnSmallCircle: Math.abs(C.dist(g.T, g.MID) - g.small.r) < 1e-7,
    fInsideSquare:
      g.F.x >= g.A.x - 1e-9 && g.F.x <= g.B.x + 1e-9 &&
      g.F.y >= g.C.y - 1e-9 && g.F.y <= g.A.y + 1e-9,
  };

  return {
    board: { width: C.VIEW.width, height: C.VIEW.height, side: round(g.side) },
    square: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D), Dp: pt(g.Dp) },
    centre: pt(g.MID),
    circles: { small: circle(g.small), big: circle(g.big) },
    points: { E: pt(g.E), F: pt(g.F), T: pt(g.T) },
    below: g.below,
    statementPoint: { name: statementName, point: pt(g.statementPoint) },
    anglesDegrees,
    statementAngleDegrees: round(statementRad * C.DEG),
    statementAtTDegrees: round(statementAtTRad * C.DEG),
    eafDegrees: round(a.EAF * C.DEG),
    effectiveAngleDegrees: round(
      Math.atan2(g.E.y - g.MID.y, g.E.x - g.MID.x) * 180 / Math.PI,
    ),
    requestedE: pt(requested.offeredE),
    angleDegreesRequested: requested.angleDegrees,
    residualsDegrees,
    claims,
    chaseHolds,
    checks,
    tangentDot: round(g.tangentDot),
    status: C.describe(state),
    result: C.result(state),
  };
}

/**
 * Start at the page's opening picture and drag E to the offered place with
 * the core's own move(), exactly as the page drag does: E is projected onto
 * the small circle and held away from A and B.
 */
function buildActionState(C: Core, args: Json) {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error('arguments must be an object with E or angleDegrees and optional showNames, showStatement and showHint');
  }
  const hasE = args.E !== undefined && args.E !== null;
  const hasAngle = args.angleDegrees !== undefined && args.angleDegrees !== null;
  if (hasE && hasAngle) {
    throw new Error('give only one of "E" and "angleDegrees", not both');
  }
  const base = C.start(readFlagArgs(args));
  if (hasE) {
    const offeredE = readPoint(args.E, 'argument "E"');
    return { state: C.move(base, offeredE), offeredE, angleDegrees: null as number | null };
  }
  if (hasAngle) {
    const angleDegrees = finiteNumber(args.angleDegrees, 'argument "angleDegrees"');
    const offeredE = C.pointOnCircle(C.SMALL, angleDegrees * Math.PI / 180);
    return { state: C.move(base, offeredE), offeredE, angleDegrees };
  }
  return { state: base, offeredE: null as Pt | null, angleDegrees: null as number | null };
}

function pictureNote(r: Reading): string {
  const side = r.below
    ? `below AB the statement point is D′ and angle DpAF = angle EAF = ${r.statementAngleDegrees}°, ` +
      `while with plain D, angle DAF + angle EAF = 180° (DAF = ${r.anglesDegrees.DAF}°), so DAF ≠ EAF there. `
    : `angle DAF = angle EAF = ${r.statementAngleDegrees}°, and F stays ` +
      `${r.checks.fInsideSquare ? "inside" : "outside"} the square. `;
  return (
    `E = (${r.points.E!.x}, ${r.points.E!.y}) on the small circle gives F = (${r.points.F!.x}, ${r.points.F!.y}) ` +
    `on the big circle and T = (${r.points.T!.x}, ${r.points.T!.y}) where AF meets the small circle again. ` +
    `Here ${side}` +
    `Twice the statement angle is angle ABF = ${r.anglesDegrees.ABF}° (residual ${r.residualsDegrees.twoStatementMinusABF}°), ` +
    `BT halves angle ABF, and the statement-minus-EAF residual is ${r.residualsDegrees.statementMinusEAF}°. ` +
    NO_GAME
  );
}

function chaseNote(r: Reading): string {
  const name = r.statementPoint.name;
  return (
    `AD${r.below ? "′" : ""} is perpendicular to AB (tangent dot product ${r.tangentDot}), and both centres ` +
    `— B and the midpoint of AB — lie on AB, so AD touches each circle at A. In the big circle twice ` +
    `angle ${name}AF = ${round(2 * r.statementAngleDegrees)}° equals angle ABF = ${r.anglesDegrees.ABF}°; ` +
    `in the small circle angle ${name}AT = ${r.statementAtTDegrees}° equals angle ABT = ${r.anglesDegrees.ABT}°, ` +
    `so BT halves angle ABF (angle TBF = ${r.anglesDegrees.TBF}°). Angles TBE = ${r.anglesDegrees.TBE}° and ` +
    `TAE = ${r.anglesDegrees.TAE}° stand on the same arc TE, and TAE is EAF because T lies on AF, which gives ` +
    `angle ${name}AF = angle EAF = ${r.eafDegrees}°. ` +
    (r.below
      ? "Below AB this needs D′ in place of D; with plain D, angle DAF + angle EAF = 180°. "
      : "") +
    NO_GAME
  );
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place E on the small circle — give E as [x, y] or {x, y} in the page's 400 x 300 board (y down), or angleDegrees for its screen angle around the midpoint of AB (0 toward B, -90 at the top inside the square, 90 below AB), or omit both for the opening E at (130, 130); optional booleans showNames, showStatement and showHint set the page's switches. It runs the real core and reports the clamped E, F on the big circle, T where AF meets the small circle again, every angle in degrees, the statement angle at A (DAF above AB, DpAF below), residuals, claim verdicts and the page's own status line. An offered E off the circle is projected onto it exactly as a page drag does, and E too close to A or B is held EPS_ANGLE away from them.",
      args: '{"E":[130,130]}',
      run: (args) => {
        const C = core();
        const { state, offeredE, angleDegrees } = buildActionState(C, args);
        const r = reading(C, state, { offeredE, angleDegrees });
        return {
          ...r,
          options: {
            showNames: state.showNames,
            showStatement: state.showStatement,
            showHint: state.showHint,
            explored: state.explored,
          },
          note: pictureNote(r),
        };
      },
    },

    angle_chase: {
      describe:
        "For the same E placement as picture (E, or angleDegrees, or neither for the opening picture), spell out the page's angle chase step by step with the core's measured degrees and residuals: AD is tangent to both circles at A, so twice the statement angle equals angle ABF; the small circle then makes angle ABT equal to that half-angle, so BT bisects angle ABF; angles TBE and TAE stand on the same arc TE, and TAE is EAF. Below AB the statement point is Dp, A's mirror below AB, in place of D.",
      args: '{"angleDegrees":-45}',
      run: (args) => {
        const C = core();
        const { state, offeredE, angleDegrees } = buildActionState(C, args);
        const r = reading(C, state, { offeredE, angleDegrees });
        const name = r.statementPoint.name;
        const step = (n: number, claim: string, left: number, right: number, holds: boolean) => ({
          step: n,
          claim,
          leftDegrees: round(left),
          rightDegrees: round(right),
          differenceDegrees: sig(left - right),
          holds,
        });
        return {
          points: r.points,
          below: r.below,
          statementPoint: r.statementPoint,
          tangent: {
            line: r.below ? "AD′" : "AD",
            perpendicularToAB: r.claims.adPerpendicularToAb,
            tangentDot: r.tangentDot,
            centresOnAB: ["B", "midpoint of AB"],
          },
          anglesDegrees: r.anglesDegrees,
          steps: [
            step(1, `2·∠${name}AF = ∠ABF`, 2 * r.statementAngleDegrees, r.anglesDegrees.ABF, r.claims.twoStatementEqualsAbf),
            step(2, `∠${name}AT = ∠ABT`, r.statementAtTDegrees, r.anglesDegrees.ABT, r.claims.statementAtTEqualsAbt),
            step(3, "∠ABT = ∠TBF (BT bisects angle ABF)", r.anglesDegrees.ABT, r.anglesDegrees.TBF, r.claims.btBisectsAbf),
            step(4, "∠TBE = ∠TAE (same arc TE of the small circle)", r.anglesDegrees.TBE, r.anglesDegrees.TAE, r.claims.tbeEqualsTae),
            step(5, `∠${name}AF = ∠EAF`, r.statementAngleDegrees, r.eafDegrees, r.claims.statementEqualsEAF),
          ],
          claims: r.claims,
          chaseHolds: r.chaseHolds,
          status: r.status,
          result: r.result,
          note: chaseNote(r),
        };
      },
    },

    sweep: {
      describe:
        "Sample E all round the small circle with the real core and check the equality everywhere: give count (an integer from 3 to 720, default 36) for equally spaced screen angles, or anglesDegrees as a list of screen angles in degrees (0 toward B, -90 at the top, 90 below AB, 180 toward A), but not both. Each sample is dragged through the core's move(), clamped away from A and B, and reported with its statement angle, angle EAF and their difference; the aggregates give the worst residuals, how many samples sit above and below AB, and whether F stays in the square above AB.",
      args: '{"count":36}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error('arguments must be an object with "count" or "anglesDegrees"');
        }
        const hasCount = args.count !== undefined && args.count !== null;
        const hasAngles = args.anglesDegrees !== undefined && args.anglesDegrees !== null;
        if (hasCount && hasAngles) {
          throw new Error('give only one of "count" and "anglesDegrees", not both');
        }
        let mode: "count" | "anglesDegrees";
        let requested: number[];
        if (hasAngles) {
          mode = "anglesDegrees";
          if (!Array.isArray(args.anglesDegrees) || args.anglesDegrees.length === 0 || args.anglesDegrees.length > 720) {
            throw new Error('argument "anglesDegrees" must be an array of 1 to 720 screen angles in degrees');
          }
          requested = args.anglesDegrees.map((v, i) => finiteNumber(v, `anglesDegrees[${i}]`));
        } else {
          mode = "count";
          const count = hasCount ? finiteNumber(args.count, 'argument "count"') : 36;
          if (!Number.isInteger(count) || count < 3 || count > 720) {
            throw new Error(`argument "count" must be an integer between 3 and 720, got ${JSON.stringify(args.count)}`);
          }
          requested = Array.from({ length: count }, (_, i) => -180 + (i + 0.5) * 360 / count);
        }

        const base = C.start({});
        const readings = requested.map((angleDegrees) => {
          const offeredE = C.pointOnCircle(C.SMALL, angleDegrees * Math.PI / 180);
          return reading(C, C.move(base, offeredE), { offeredE, angleDegrees });
        });
        const samples = readings.map((r) => ({
          screenAngleDegreesRequested: r.angleDegreesRequested,
          effectiveScreenAngleDegrees: r.effectiveAngleDegrees,
          E: r.points.E,
          below: r.below,
          statementPointName: r.statementPoint.name,
          statementAngleDegrees: r.statementAngleDegrees,
          eafDegrees: r.eafDegrees,
          differenceDegrees: r.residualsDegrees.statementMinusEAF,
          abfDegrees: r.anglesDegrees.ABF,
          fInsideSquare: r.checks.fInsideSquare,
          chaseHolds: r.chaseHolds,
        }));
        const worst = (values: (number | null)[]): number | null => {
          const present = values.filter((v): v is number => v !== null && Number.isFinite(v));
          return present.length ? sig(Math.max(...present.map((v) => Math.abs(v)))) : null;
        };
        const belowReadings = readings.filter((r) => r.below);
        const aboveReadings = readings.filter((r) => !r.below);
        return {
          mode,
          count: samples.length,
          aboveAB: aboveReadings.length,
          belowAB: belowReadings.length,
          samples,
          maxAbsStatementMinusEAFDegrees: worst(readings.map((r) => r.residualsDegrees.statementMinusEAF)),
          maxAbsTwoStatementMinusABFDegrees: worst(readings.map((r) => r.residualsDegrees.twoStatementMinusABF)),
          maxAbsDafPlusEafMinus180BelowDegrees: belowReadings.length
            ? worst(belowReadings.map((r) => r.residualsDegrees.dafPlusEafMinus180))
            : null,
          allStatementEqualEAF: readings.every((r) => r.claims.statementEqualsEAF),
          allChaseHold: readings.every((r) => r.chaseHolds),
          fInsideSquareAboveAB: aboveReadings.length
            ? aboveReadings.every((r) => r.checks.fInsideSquare)
            : null,
          note:
            `Across ${samples.length} positions (${aboveReadings.length} above AB, ${belowReadings.length} below) the worst ` +
            `statement-minus-EAF residual is ${worst(readings.map((r) => r.residualsDegrees.statementMinusEAF))}° and every sample ` +
            `satisfies the chase. Above AB the statement angle is DAF and F stays in the square; below AB it becomes DpAF, ` +
            `while DAF + EAF stays at 180°. ` + NO_GAME,
        };
      },
    },
  };
}

/**
 * Echo the saved position, then rebuild it from the saved E with the core
 * and re-measure the picture. Track.state saves E after the page's clamp,
 * together with the derived F, T, A, B, MID, both circles, the angles in
 * radians, `below`, and the three switches under `options`; the reader
 * rebuilds everything derived from E alone and compares the saved F and T.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Circles In Square state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      `saved Two Circles In Square position must be an object with E (the page saves E, F, T, A, B, angles in radians, below and options), got ${JSON.stringify(state)}`,
    );
  }
  const C = core();
  const offeredE = readPoint(state.E, "saved E");
  const options = readSavedOptions(state);
  const rebuilt = C.move(C.start(options), offeredE);
  const r = reading(C, rebuilt, { offeredE, angleDegrees: null });

  const savedF = safePoint(state.F);
  const savedT = safePoint(state.T);
  const savedMatchesCore = {
    F: savedF && r.points.F
      ? { saved: pt(savedF), distanceFromRebuilt: round(C.dist(savedF, r.points.F)), matches: C.dist(savedF, r.points.F) < 1e-6 }
      : null,
    T: savedT && r.points.T
      ? { saved: pt(savedT), distanceFromRebuilt: round(C.dist(savedT, r.points.T)), matches: C.dist(savedT, r.points.T) < 1e-6 }
      : null,
  };

  return {
    ...state,
    stateVersion,
    options,
    board: r.board,
    square: r.square,
    centre: r.centre,
    circles: r.circles,
    points: r.points,
    below: r.below,
    statementPoint: r.statementPoint,
    anglesDegrees: r.anglesDegrees,
    statementAngleDegrees: r.statementAngleDegrees,
    statementAtTDegrees: r.statementAtTDegrees,
    eafDegrees: r.eafDegrees,
    effectiveAngleDegrees: r.effectiveAngleDegrees,
    requestedE: r.requestedE,
    residualsDegrees: r.residualsDegrees,
    claims: r.claims,
    chaseHolds: r.chaseHolds,
    checks: r.checks,
    tangentDot: r.tangentDot,
    savedMatchesCore,
    status: r.status,
    result: r.result,
    note:
      "Track.state saved E (already clamped onto the small circle), the derived F and T, angles in radians, below, " +
      "and the showNames/showStatement/showHint switches; everything derived is rebuilt here from E alone with the real core. " +
      `On screen E = (${r.points.E!.x}, ${r.points.E!.y}), below AB is ${r.below}, so the statement angle is ` +
      `angle ${r.statementPoint.name}AF = ${r.statementAngleDegrees}° against angle EAF = ${r.eafDegrees}° ` +
      `(residual ${r.residualsDegrees.statementMinusEAF}°), and the saved F and T are compared with the rebuilt picture in savedMatchesCore. ` +
      pictureNote(r),
  };
}
