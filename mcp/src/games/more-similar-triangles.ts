/*
 * run_game_logic actions and saved-position reader for More Similar Triangles.
 *
 * The core (more-similar-triangles/more-similar-triangles-core.js, copied into
 * src/generated/cores/ at build time) is a transcription of the applet's
 * GeoSDoub geometry. A, B, C lie on one straight line and X is off it. ABX and
 * BCY are directly similar triangles (both built with sign +1); X' slides on
 * line BX and Y' on line BY, and X'Y'Z' is completed with the opposite sign
 * from the same two signed angles at A and B of ABX. The old page claims Z'
 * is always on the line through A, B, C. Because X' and Y' move linearly with
 * their line parameters tBX, tBY, that completed apex does stay on the line,
 * and the core's fromLine() measures the miss directly. Two cases are worth
 * showing: X' = X and Y' = Y (tBX = tBY = 0) makes Z' = Z exactly, and putting
 * X' and Y' within 0.1 units fires the applet's short-cut guard. Every number
 * below is measured by the real core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };

interface CoreState {
  width: number;
  height: number;
  showNames: boolean;
  showHint: boolean;
  A: Pt; B: Pt; C: Pt; X: Pt; Y: Pt; XP: Pt; YP: Pt; ZP: Pt; Z: Pt | null;
  complete: boolean;
  hasY: boolean;
  hasZ: boolean;
  tBX: number;
  tBY: number;
}

/** derive() reads only the saved inputs; complete/hasY/hasZ are its outputs. */
type DeriveInput = Omit<CoreState, "complete" | "hasY" | "hasZ">;

interface Core {
  WIDTH: number;
  HEIGHT: number;
  HANDLES: string[];
  start(options?: { width?: number; height?: number; showNames?: boolean; showHint?: boolean }): CoreState;
  move(state: CoreState, name: string, p: Pt): CoreState;
  toggle(state: CoreState, key: string): CoreState;
  derive(state: DeriveInput): CoreState;
  describe(state: CoreState): string;
  result(): null;
  dist(a: Pt, b: Pt): number;
  orientation(a: Pt, b: Pt, c: Pt): number;
  signedAngle(a: Pt, b: Pt, c: Pt): number;
  rotate(origin: Pt, p: Pt, angle: number, sign: number): Pt;
  intersect(p: Pt, p1: Pt, q: Pt, q1: Pt): Pt;
  apex(A: Pt, B: Pt, X: Pt, p: Pt, q: Pt, sign: number): Pt | null;
  project(p: Pt, a: Pt, b: Pt, fallbackT: number): { point: Pt; t: number };
  fromLine(p: Pt, a: Pt, b: Pt): number;
}

const core = (): Core =>
  cores["more-similar-triangles"].MoreSimilarTrianglesCore as unknown as Core;

const EPS = 1e-6;         // exact agreement after derive / move
const LINE_EPS = 0.01;    // the core's own on-the-line tolerance in describe()

const round = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: round(p.x), y: round(p.y) });
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
const finite = (n: number): number | null => (Number.isFinite(n) ? round(n) : null);
/** The core can hand back NaN from intersect() when the completion rays are parallel. */
const safePoint = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? pt(p) : null;
const sides = (t: Pt[]): number[] =>
  t.map((p, i) => round(dist(p, t[(i + 1) % t.length])));

/** Accept both the page's { x, y } and the tutor's [x, y]. */
function readPoint(v: unknown, key: string): Pt {
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`"${key}" must be [x, y] or { x, y }`);
    const x = Number(v[0]), y = Number(v[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error(`"${key}" needs two finite numbers, got ${JSON.stringify(v)}`);
    }
    return { x, y };
  }
  if (v !== null && typeof v === "object") {
    const o = v as Json;
    return { x: num(o, "x"), y: num(o, "y") };
  }
  throw new Error(`"${key}" must be [x, y] or { x, y }`);
}

/**
 * A full saved `state` (what Track.state stores) or named point fields, with
 * optional width/height/tBX/tBY/checkbox flags; omitted fields use the core's
 * opening picture. All derived points are rebuilt with core.derive() so the
 * reading is core-derived even if a saved state carries stale derived values.
 */
function readState(args: Json): CoreState {
  const C = core();
  const seed = C.start({});
  const src: Json =
    args.state !== null && typeof args.state === "object" && !Array.isArray(args.state)
      ? (args.state as Json)
      : args;
  const A = src.A !== undefined ? readPoint(src.A, "A") : seed.A;
  const B = src.B !== undefined ? readPoint(src.B, "B") : seed.B;
  const Cc = src.C !== undefined ? readPoint(src.C, "C") : seed.C;
  const X = src.X !== undefined ? readPoint(src.X, "X") : seed.X;
  const Y = src.Y !== undefined ? readPoint(src.Y, "Y") : seed.Y;
  const XP = src.XP !== undefined ? readPoint(src.XP, "XP") : seed.XP;
  const YP = src.YP !== undefined ? readPoint(src.YP, "YP") : seed.YP;
  const ZP = src.ZP !== undefined ? readPoint(src.ZP, "ZP") : seed.ZP;
  const width = num(src, "width", seed.width);
  const height = num(src, "height", seed.height);
  if (!(width > 0) || !(height > 0)) {
    throw new Error('"width" and "height" must be positive numbers');
  }
  /* X' and Y' really live on lines BX and BY; their saved t values are the
   * parameters. If explicit XP/YP were given instead, project them to recover t. */
  const tBX = src.tBX !== undefined ? num(src, "tBX") : C.project(XP, B, X, seed.tBX).t;
  const tBY = src.tBY !== undefined ? num(src, "tBY") : C.project(YP, B, Y, seed.tBY).t;
  const showNames = src.showNames === undefined ? seed.showNames : Boolean(src.showNames);
  const showHint = src.showHint === undefined ? seed.showHint : Boolean(src.showHint);
  return C.derive({
    width, height, showNames, showHint,
    A, B, C: Cc, X, Y, XP, YP, ZP, Z: seed.Z,
    tBX, tBY,
  });
}

/** How the core completes the opposite-orientation apex Z' on base X'Y'. */
function completion(C: Core, s: CoreState) {
  const alpha = C.signedAngle(s.A, s.B, s.X);
  const beta = C.signedAngle(s.B, s.A, s.X);
  const rayFromXprime = C.rotate(s.XP, s.YP, alpha, -1);
  const rayFromYprime = C.rotate(s.YP, s.XP, beta, -1);
  const intersection = C.intersect(s.XP, rayFromXprime, s.YP, rayFromYprime);
  const apex = C.apex(s.A, s.B, s.X, s.XP, s.YP, -1);
  return {
    sign: -1,
    signedAngleAtA_rad: round(alpha),
    signedAngleAtB_rad: round(beta),
    signedAngleAtA_deg: round(alpha * 180 / Math.PI),
    signedAngleAtB_deg: round(beta * 180 / Math.PI),
    rayFromXprime: pt(rayFromXprime),
    rayFromYprime: pt(rayFromYprime),
    intersection: safePoint(intersection),
    apex: safePoint(apex),
    matchesSavedZP: apex !== null && dist(apex, s.ZP) <= EPS,
  };
}

/** The measured claim that Z' (and Z) lie on the line through A and B. */
function lineReading(C: Core, s: CoreState) {
  const errZP = C.fromLine(s.ZP, s.A, s.B);
  const errZ = s.Z ? C.fromLine(s.Z, s.A, s.B) : null;
  const orientABX = C.orientation(s.A, s.B, s.X);
  const orientXPYPZP = C.orientation(s.XP, s.YP, s.ZP);
  return {
    base: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    givenTriangles: {
      ABX: {
        corners: [pt(s.A), pt(s.B), pt(s.X)],
        sides: sides([s.A, s.B, s.X]),
        orientation: orientABX,
      },
      BCY: {
        corners: [pt(s.B), pt(s.C), pt(s.Y)],
        sides: sides([s.B, s.C, s.Y]),
        orientation: C.orientation(s.B, s.C, s.Y),
        built: s.hasY,
      },
    },
    oppositeTriangle: {
      corners: [pt(s.XP), pt(s.YP), pt(s.ZP)],
      orientation: orientXPYPZP,
      oppositeToABX: orientXPYPZP === -orientABX,
      Z_on_XY: safePoint(s.Z),
      zBuilt: s.hasZ,
    },
    completion: completion(C, s),
    lineCheck: {
      perpendicularMissZP: finite(errZP),
      perpendicularMissZ: errZ === null ? null : finite(errZ),
      ZP_on_line: Number.isFinite(errZP) && errZP < LINE_EPS,
      tolerance: LINE_EPS,
    },
    flags: { complete: s.complete, hasY: s.hasY, hasZ: s.hasZ },
    t: { tBX: round(s.tBX), tBY: round(s.tBY) },
    status: C.describe(s),
  };
}

const namedPoints = (s: CoreState) => ({
  A: pt(s.A), B: pt(s.B), C: pt(s.C), X: pt(s.X),
  Y: pt(s.Y), "X′": pt(s.XP), "Y′": pt(s.YP), Z: safePoint(s.Z), "Z′": pt(s.ZP),
});

export function actions(): GameActions {
  return {
    collinearity: {
      describe:
        "Measure, with the game's own core, how far the opposite-orientation apex Z′ of X′Y′Z′ sits from the straight line through A, B, C; also report Z on base XY, the two directly similar triangles ABX and BCY, and the rotate-and-intersect completion of Z′ from the signed angles at A and B. Supply a whole saved `state` or named points A, B, C, X (optionally Y, X′, Y′, tBX, tBY); omit them for the opening picture.",
      args: '{ "A": {"x":87,"y":428}, "B": {"x":208,"y":428}, "C": {"x":375,"y":428}, "X": {"x":158,"y":285.3333333333333}, "tBX": 0.6, "tBY": 0.4 }',
      run: (args) => {
        const C = core();
        const s = readState(args);
        return {
          board: { width: s.width, height: s.height },
          namedPoints: namedPoints(s),
          reading: lineReading(C, s),
          result: C.result(),
          note:
            "ABX and BCY are built with the same orientation; X′Y′Z′ is completed with the opposite sign from the same two signed angles at A and B of ABX. Since X′ and Y′ slide along BX and BY, the core's rotate-and-intersect apex Z′ lands on the line A, B, C: lineCheck is the measured perpendicular miss and status is the core's own words.",
        };
      },
    },

    xprime_yprime: {
      describe:
        "Drag X′ and Y′ with the core's own move rule and watch the opposite-orientation apex Z′ stay on the line A, B, C. With `case: \"coincide\"` (the default) X′ goes to X and Y′ to Y (tBX = tBY = 0), so Z′ lands exactly on Z; with `case: \"degenerate\"` both go to B, the 0.1-unit guard fires and the status line reports that a triangle cannot be made. Other saved dots come from `state` or named point fields, or use the opening picture.",
      args: '{ "case": "coincide" }',
      run: (args) => {
        const C = core();
        const kind = args.case === undefined ? "coincide" : String(args.case);
        if (kind !== "coincide" && kind !== "degenerate") {
          throw new Error('"case" must be "coincide" or "degenerate"');
        }
        const s0 = readState(args);
        let s: CoreState;
        if (kind === "coincide") {
          s = C.move(C.move(s0, "XP", s0.X), "YP", s0.Y);
        } else {
          s = C.move(C.move(s0, "XP", s0.B), "YP", s0.B);
        }
        const gap = C.dist(s.XP, s.YP);
        return {
          case: kind,
          board: { width: s.width, height: s.height },
          namedPoints: namedPoints(s),
          XprimeEqualsX: dist(s.XP, s.X) <= EPS,
          YprimeEqualsY: dist(s.YP, s.Y) <= EPS,
          separationXprimeYprime: round(gap),
          guardTriggered: gap < 0.1,
          apexShortcut: safePoint(C.apex(s.A, s.B, s.X, s.XP, s.YP, -1)),
          reading: lineReading(C, s),
          result: C.result(),
          note: kind === "coincide"
            ? "Putting X′ on X and Y′ on Y sets tBX = tBY = 0, so the base X′Y′ is the segment XY and the opposite-orientation completion returns exactly Z (apexShortcut equals Z′), still on line A, B, C."
            : "Putting X′ and Y′ both at B gives a base of length 0, below the applet's 0.1-unit guard: apex() short-circuits and returns X′ itself as Z′, so the green triangle is not really completed and the core's describe() reports the guard message.",
        };
      },
    },
  };
}

/** The saved drawing state, plus the core's reading of Z′ against line A B. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported More Similar Triangles state version ${stateVersion}`);
  }
  const C = core();
  try {
    const s = readState(state);
    return {
      ...state,
      stateVersion,
      valid: true,
      board: { width: s.width, height: s.height },
      namedPoints: namedPoints(s),
      reading: {
        ...lineReading(C, s),
        result: C.result(),
        note:
          "Track.state saved the whole drawing: the collinear dots A, B, C, the free point X, the slider points X′ and Y′ with their line parameters tBX, tBY, and the derived Z and Z′. The reader rebuilds every derived point with the core's derive() and measures with fromLine() how far Z′ sits from the line through A and B.",
      },
    };
  } catch (err) {
    return {
      ...state,
      stateVersion,
      valid: false,
      error: err instanceof Error ? err.message : String(err),
      note: "A saved More Similar Triangles position needs point fields A, B, C, X (each { x, y }), optionally width, height, tBX and tBY.",
    };
  }
}
