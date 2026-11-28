/*
 * run_game_logic actions and saved-position reader for Ortho System In Rect.
 *
 * The real core is ortho-system-in-rect/ortho-system-in-rect-core.js, copied
 * into src/generated/cores/ at build time; every number below is measured by
 * it. Coordinates are the page's board units, y down.
 *
 * ABCD is a rectangle whose corners lie on one circle and P is a point on
 * that circle. Dropping P onto the four side lines gives X on AB, Y on BC,
 * Z on CD and W on DA, and those four feet form an orthocentric system:
 * XZ is perpendicular to YW, XY to ZW, and XW to YZ. BD is a diameter, so
 * angle BPD is right, and the two small rectangles BXPY and DZPW split it
 * into the complementary angles behind the angle identities. The core also
 * keeps the applet's 2-pixel degeneracy guard: a side under 2 px, or P within
 * 2 px of a corner, stops the construction. See _shared.ts for the module
 * shape. This is an illustration, so there is no win or loss.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type State = { circle: Circle; A: Point; B: Point; C: Point; D: Point; P: Point };
type Segment = { a: Point; b: Point };
type Construct = {
  circle: Circle; valid: boolean;
  X: Point | null; Y: Point | null; Z: Point | null; W: Point | null;
  XY: Segment | null; ZW: Segment | null; K: Point | null; concurrent: boolean;
};
type Claims = {
  valid: boolean; concurrent: boolean; onCircle: boolean; rectangle: boolean;
  BDdiameter: boolean; XZperpYW: boolean; XYperpZW: boolean; XWperpYZ: boolean;
  orthocentric: boolean; rightAtK: boolean; rightAtProjections: boolean;
  angleBPD: number; angleBPXplusDWZ: number;
  angleBPXequalsBYX: boolean; angleDWZequalsDPZ: boolean;
};
type Core = {
  MIN_SIDE: number;
  start(options?: Json): State;
  withPoint(s: State, name: string, p: Point): State;
  construct(s: State): Construct;
  claims(s: State): Claims;
  result(s: State): null;
  dist(p: Point, q: Point): number;
};

const core = (): Core =>
  cores["ortho-system-in-rect"].OrthoSystemInRectCore as unknown as Core;

const CORNERS = ["A", "B", "C", "D"] as const;
const RIGHT = Math.PI / 2;
const ANGLE_TOL = 1e-6;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const maybe = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const deg = (radians: number): number | null => maybe((radians * 180) / Math.PI);
const pt = (p: Point | null | undefined): Point | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const circleOf = (c: Circle) => ({
  center: { x: r6(c.x), y: r6(c.y) }, radius: r6(c.r),
});

const MATH_NOTE =
  "BD is a diameter of the rectangle's circumcircle, so angle BPD is a right angle. " +
  "In the small rectangles BXPY and DZPW the perpendicular feet split that right angle into complementary pairs, which is why the four feet form an orthocentric system: XZ is square to YW, XY to ZW and XW to YZ. " +
  "The right-angle corner at K is where XY meets ZW, and angle BPX = angle BYX with angle DWZ = angle DPZ are the matching angle identities. " +
  "This is an illustration, so there is no win or loss.";
const GUARD_NOTE =
  "The core's 2-pixel guard has stopped the drawing: it refuses a side under 2 px or a P within 2 px of a corner, and the page asks you to make the rectangle bigger or drag P away. " +
  "Every other claim needs a valid construction before it can be measured.";

/** The live page's saved geometry, from porting/live-fixtures/ortho-system-in-rect.json. */
const FIXTURE: Json = {
  circle: { x: 225, y: 200, r: 152.6892268629323 },
  A: { x: 153.09368599461698, y: 65.30225686315578 },
  B: { x: 153.09368599461698, y: 334.6977431368442 },
  C: { x: 296.906314005383, y: 334.6977431368442 },
  D: { x: 296.906314005383, y: 65.30225686315578 },
  P: { x: 375.80936910700416, y: 223.88585752170926 },
};
const EXAMPLE_ARGS = '{ "width": 450, "height": 400, "angle": 9 }';
const SWEEP_ARGS = '{ "width": 450, "height": 400, "angles": [0, 45, 90, 135, 180, 225, 270, 315] }';

/** A board point as [x, y] or { x, y }, with finite coordinates. */
function readPoint(raw: unknown, label: string): Point {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y] or { x, y }`);
    const x = Number(raw[0]), y = Number(raw[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error(`"${label}" must hold two finite numbers`);
    }
    return { x, y };
  }
  if (!isPlain(raw)) {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x: num(raw, "x"), y: num(raw, "y") };
}

function readCircle(raw: unknown, label: string): Circle {
  if (!isPlain(raw)) throw new Error(`"${label}" must be { x, y, r }`);
  const r = num(raw, "r");
  if (!(r > 0)) throw new Error(`"${label}".r must be a positive radius`);
  return { x: num(raw, "x"), y: num(raw, "y"), r };
}

/** P at a given angle (degrees) on a circle; screen y grows down. */
function atAngle(c: Circle, degrees: number): Point {
  const t = (degrees * Math.PI) / 180;
  return { x: c.x + c.r * Math.cos(t), y: c.y + c.r * Math.sin(t) };
}

/**
 * A genuine core state. A whole saved diagram (circle plus all of A, B, C, D,
 * P) is read as is; otherwise start() seeds the rectangle and every supplied
 * corner and P go through the same withPoint() the page's drag handles use.
 */
function build(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const full = args.circle !== undefined && args.circle !== null &&
    CORNERS.every((name) => args[name] !== undefined && args[name] !== null) &&
    args.P !== undefined && args.P !== null;
  if (full) {
    if (args.angle !== undefined && args.angle !== null) {
      throw new Error("a saved diagram already has P; do not also give angle");
    }
    return {
      circle: readCircle(args.circle, "circle"),
      A: readPoint(args.A, "A"), B: readPoint(args.B, "B"),
      C: readPoint(args.C, "C"), D: readPoint(args.D, "D"),
      P: readPoint(args.P, "P"),
    };
  }
  if (args.circle !== undefined && args.circle !== null) {
    throw new Error("a supplied circle needs the whole saved diagram: A, B, C, D and P");
  }
  const width = num(args, "width", 450);
  const height = num(args, "height", 400);
  if (!(width > 0) || !(height > 0)) throw new Error("width and height must be positive numbers");
  let s = C.start({ width, height });
  for (const name of CORNERS) {
    if (args[name] !== undefined && args[name] !== null) {
      s = C.withPoint(s, name, readPoint(args[name], name));
    }
  }
  const given = args.P !== undefined && args.P !== null ? readPoint(args.P, "P") : null;
  const angle = args.angle !== undefined && args.angle !== null ? num(args, "angle") : null;
  if (given && angle !== null) throw new Error("give either P or angle, not both");
  if (given) s = C.withPoint(s, "P", given);
  else if (angle !== null) s = C.withPoint(s, "P", atAngle(s.circle, angle));
  return s;
}

/** Read exactly the fields Track.state saved: a circle and five points. */
function readSaved(raw: Json): State {
  if (!isPlain(raw)) throw new Error("saved position must be an object");
  return {
    circle: readCircle(raw.circle, "circle"),
    A: readPoint(raw.A, "A"), B: readPoint(raw.B, "B"),
    C: readPoint(raw.C, "C"), D: readPoint(raw.D, "D"),
    P: readPoint(raw.P, "P"),
  };
}

function readAngles(args: Json): number[] {
  const raw = args.angles;
  if (raw === undefined || raw === null) return [0, 45, 90, 135, 180, 225, 270, 315];
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 72) {
    throw new Error('argument "angles" must be an array of 1 to 72 angles in degrees');
  }
  return raw.map((v, i) => {
    const n = Number(v);
    if (!Number.isFinite(n)) throw new Error(`angles[${i}] is not a finite angle in degrees`);
    return n;
  });
}

/** The whole drawing: construction, feet, angles and the page's premise. */
function reading(C: Core, s: State) {
  const g = C.construct(s);
  const cl = C.claims(s);
  const sideTooSmall = g.valid === false &&
    (C.dist(s.A, s.B) < C.MIN_SIDE || C.dist(s.A, s.D) < C.MIN_SIDE);
  const pNearCorner = g.valid === false &&
    CORNERS.some((name) => C.dist(s.P, s[name]) < C.MIN_SIDE);
  return {
    circle: circleOf(s.circle),
    rectangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
    P: pt(s.P),
    valid: g.valid,
    feet: { X: pt(g.X), Y: pt(g.Y), Z: pt(g.Z), W: pt(g.W) },
    intersectionK: pt(g.K),
    perpendicular: {
      XZ_perp_YW: cl.XZperpYW, XY_perp_ZW: cl.XYperpZW, XW_perp_YZ: cl.XWperpYZ,
      orthocentric: cl.orthocentric,
      rightAtK: cl.rightAtK, rightAtProjections: cl.rightAtProjections,
    },
    anglesDegrees: {
      BPD: deg(cl.angleBPD),
      BPX_plus_DWZ: deg(cl.angleBPXplusDWZ),
      BPD_is_right: g.valid && Math.abs(cl.angleBPD - RIGHT) < ANGLE_TOL,
      BPX_plus_DWZ_is_right: g.valid && Math.abs(cl.angleBPXplusDWZ - RIGHT) < ANGLE_TOL,
      BPX_equals_BYX: cl.angleBPXequalsBYX,
      DWZ_equals_DPZ: cl.angleDWZequalsDPZ,
    },
    premise: {
      P_on_circle: cl.onCircle, rectangle: cl.rectangle, BD_is_diameter: cl.BDdiameter,
    },
    note: g.valid
      ? `${MATH_NOTE} Here angle BPD = ${deg(cl.angleBPD)}° and angle BPX + angle DWZ = ${deg(cl.angleBPXplusDWZ)}°.`
      : `${GUARD_NOTE}${sideTooSmall ? " A side is under 2 px." : ""}${pNearCorner ? " P is within 2 px of a corner." : ""}`,
  };
}

/** Every claim on the page, as booleans plus the two core guard demonstrations. */
function checkClaims(C: Core, s: State) {
  const g = C.construct(s);
  const cl = C.claims(s);
  const checks: Record<string, boolean> = {
    constructionValid: cl.valid === true,
    P_on_circumcircle: cl.onCircle === true,
    axis_aligned_rectangle: cl.rectangle === true,
    BD_is_diameter: cl.BDdiameter === true,
    right_angles_at_projections: cl.rightAtProjections === true,
    XZ_perp_YW: cl.XZperpYW === true,
    XY_perp_ZW: cl.XYperpZW === true,
    XW_perp_YZ: cl.XWperpYZ === true,
    orthocentric_system: cl.orthocentric === true,
    K_exists: g.concurrent === true,
    right_angle_at_K: cl.rightAtK === true,
    angle_BPD_is_90: cl.valid === true && Math.abs(cl.angleBPD - RIGHT) < ANGLE_TOL,
    angle_BPX_plus_DWZ_is_90: cl.valid === true && Math.abs(cl.angleBPXplusDWZ - RIGHT) < ANGLE_TOL,
    angle_BPX_equals_BYX: cl.angleBPXequalsBYX === true,
    angle_DWZ_equals_DPZ: cl.angleDWZequalsDPZ === true,
  };
  const failed = Object.keys(checks).filter((key) => checks[key] !== true);
  // P on a corner: the guard must refuse to draw.
  const atCorner = C.withPoint(s, "P", s.D);
  const cornerDrawing = C.construct(atCorner);
  // A rectangle with sides below 2 px: the guard must refuse to draw too.
  const tiny = C.start({ width: 4, height: 4 });
  const tinyDrawing = C.construct(tiny);
  return {
    checks,
    failed,
    allHold: failed.length === 0,
    guard: {
      minSidePixels: C.MIN_SIDE,
      P_on_corner: { P: pt(atCorner.P), valid: cornerDrawing.valid },
      tiny_rectangle: {
        A: pt(tiny.A), B: pt(tiny.B), D: pt(tiny.D),
        side_AB: r6(C.dist(tiny.A, tiny.B)), side_AD: r6(C.dist(tiny.A, tiny.D)),
        valid: tinyDrawing.valid,
      },
      bothRefused: cornerDrawing.valid === false && tinyDrawing.valid === false,
      note: GUARD_NOTE,
    },
  };
}

export function actions(): GameActions {
  return {
    orthocentric_system: {
      describe:
        "For a rectangle ABCD inscribed in its circumcircle and a point P on that circle (page board units, y down), run the real core and report the four feet X on AB, Y on BC, Z on CD and W on DA, the intersection K = XY ∩ ZW, the three perpendicular pairs XZ ⟂ YW, XY ⟂ ZW and XW ⟂ YZ, the right angles at K and at the feet, and the angle identities angle BPD = 90°, angle BPX + angle DWZ = 90°, angle BPX = angle BYX and angle DWZ = angle DPZ. Give width and height in pixels (default 450 by 400) with an optional angle in degrees for P, or a P point; alternatively give a whole saved diagram as circle plus A, B, C, D and P. If a side is under 2 px or P is within 2 px of a corner, the core's 2-pixel guard returns valid: false and the applet draws nothing.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        return reading(C, build(C, args));
      },
    },

    claims_and_guard: {
      describe:
        "Check every claim the page makes for the current diagram with the real core: P on the circle, an axis-aligned rectangle, BD a diameter, the four right angles at the projections, the three orthocentric perpendiculars, the right angle at K, and the angle identities. Returns a boolean per claim and the names that fail. Optional angles (an array of 1 to 72 degrees) sweeps P round the circle and reports each position. It also exercises the core's 2-pixel guard by placing P on a corner and by shrinking the rectangle to 4 by 4 px, showing that construct() returns valid: false in both cases. Arguments are as in orthocentric_system.",
      args: SWEEP_ARGS,
      run: (args) => {
        const C = core();
        const s = build(C, args);
        const result = checkClaims(C, s);
        const sweep = readAngles(args).map((angle) => {
          const moved = C.withPoint(s, "P", atAngle(s.circle, angle));
          const g = C.construct(moved);
          const cl = C.claims(moved);
          return {
            angleDegrees: angle,
            P: pt(moved.P),
            valid: g.valid,
            orthocentric: cl.orthocentric,
            angleBPD_degrees: deg(cl.angleBPD),
            angleBPXplusDWZ_degrees: deg(cl.angleBPXplusDWZ),
          };
        });
        return {
          ...result,
          P: pt(s.P),
          angleSweep: {
            samples: sweep,
            allValid: sweep.every((sample) => sample.valid),
            allOrthocentric: sweep.every((sample) => sample.orthocentric),
            guardHits: sweep.filter((sample) => sample.valid === false).length,
          },
          note: result.allHold
            ? "All the page's claims hold at this position. BD being a diameter makes angle BPD right; the projections onto the four sides then make X, Y, Z and W an orthocentric system with the two matching angle identities."
            : `These claims failed here: ${result.failed.join(", ")}. ${GUARD_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Ortho System In Rect state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error("saved Ortho System In Rect position must be an object");
  }
  const C = core();
  let savedReadable = true;
  let s: State;
  try {
    s = readSaved(state);
  } catch {
    savedReadable = false;
    s = readSaved(FIXTURE);
  }
  const readingOut = reading(C, s);
  const result = C.result(s);
  return {
    ...state,
    stateVersion,
    savedReadable,
    saved: {
      circle: circleOf(s.circle),
      A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D), P: pt(s.P),
    },
    result,
    done: false,
    drawing: readingOut,
    note:
      (!savedReadable
        ? "Some saved fields could not be read, so the reading below comes from the live page's saved diagram in the fixture. "
        : "Track.state saved the circumcircle and the five draggable points A, B, C, D and P; the core rebuilds the four perpendicular feet, K and every claim from them. ") +
      (readingOut.valid
        ? `X, Y, Z, W form an orthocentric system: ${readingOut.perpendicular.XZ_perp_YW && readingOut.perpendicular.XY_perp_ZW && readingOut.perpendicular.XW_perp_YZ ? "all three perpendicular pairs hold" : "not all three perpendicular pairs hold"}, angle BPD is ${readingOut.anglesDegrees.BPD}° and angle BPX + angle DWZ is ${readingOut.anglesDegrees.BPX_plus_DWZ}°. This is an illustration, so there is no result to win.`
        : GUARD_NOTE),
  };
}
