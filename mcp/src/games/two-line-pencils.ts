/*
 * run_game_logic actions and saved-position reader for Two Line Pencils, a
 * picture with no win and no loss.
 *
 * Two pencils of lines turn about two fixed vertices F1 and F2, and line i of
 * one pencil is matched with line i of the other. Each pencil holds N lines, a
 * full turn spread evenly. In circle mode the second pencil runs Shift steps
 * ahead, so a matched pair keeps one directed angle delta = Shift*360/N
 * between its lines, and every crossing lies on one circle through F1 and F2.
 * In hyperbola mode the second pencil turns the other way, and the crossings
 * lie on one conic through the two vertices whose quadratic part is
 * (A, B, C) = (sin C, -2 cos C, -sin C) with C = (N+Shift)*360/N, so
 * B^2 - 4AC = 4: a hyperbola. Both readings degenerate exactly when 2*Shift/N
 * is a whole number (then sin C = 0): the hyperbola flattens into the two lines
 * Y = 0 and 2X = F1F2, while circle mode is left with every matched pair
 * parallel. The fixed angle is a directed angle; the ordinary angle at a
 * crossing is delta or its supplement pi - delta.
 *
 * Everything is computed with the game's real core
 * (two-line-pencils/two-line-pencils-core.js, copied into src/generated/cores/
 * at build time as cores["two-line-pencils"]). The core intersects each
 * matched pair with the applet's own cut-off: when |det| < 1 the pair counts
 * as parallel and has no crossing. Coordinates are the page's board units, x
 * to the right and y downwards on a 600 x 550 board. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
type Mode = "circle" | "hyperbola";
interface TwoLineState {
  mode: Mode;
  n: number;
  shift: number;
  width: number;
  height: number;
  left: number;
  right: number;
}
interface Line { from: Pt; angle: number; to: Pt; }
interface Pair { index: number; theta: number; phi: number; left: Line; right: Line; point: Pt; }

/* The core's real exports, and nothing else. */
interface TwoLinePencilsCoreType {
  DEFAULTS: { mode: Mode; n: number; shift: number; dist: number; width: number; height: number };
  LIMITS: { n: [number, number]; shift: [number, number]; gap: number; margin: number };
  start(options?: Partial<TwoLineState> & { dist?: number }): TwoLineState;
  foci(position: TwoLineState): [Pt, Pt];
  step(position: TwoLineState): number;
  angles(position: TwoLineState): { theta: number; phi: number }[];
  pairs(position: TwoLineState): Pair[];
  crossings(position: TwoLineState): Pt[];
  isPoint(point: Pt): boolean;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): TwoLinePencilsCoreType => {
  const entry = (cores as unknown as Record<string, { TwoLinePencilsCore: TwoLinePencilsCoreType } | undefined>)["two-line-pencils"];
  if (!entry?.TwoLinePencilsCore) {
    throw new Error(
      'the generated cores have no "two-line-pencils" entry yet: add ' +
      '"two-line-pencils/two-line-pencils-core.js": ["TwoLinePencilsCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.TwoLinePencilsCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const realPoint = (p: Pt): boolean => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const pt = (p: Pt, f: (v: number) => number = r3): Pt => ({ x: f(p.x), y: f(p.y) });
const degrees = (radians: number): number => r3((radians * 180) / Math.PI);
/** Is 2*Shift/N a whole number? The one degenerate case, in either mode. */
const halfTurn = (n: number, shift: number): boolean => Math.abs((2 * shift) / n - Math.round((2 * shift) / n)) < 1e-9;

const modeOf = (v: unknown): Mode => {
  if (v === undefined || v === null) return "circle";
  const m = String(v).toLowerCase();
  if (m !== "circle" && m !== "hyperbola") {
    throw new Error(`argument "mode" must be circle or hyperbola, got ${JSON.stringify(v)}`);
  }
  return m;
};

/** N and Shift validated against the page's slider ranges, then the core's opening board. */
function stateFrom(C: TwoLinePencilsCoreType, args: Json): TwoLineState {
  const n = num(args, "n", C.DEFAULTS.n);
  const shift = num(args, "shift", C.DEFAULTS.shift);
  if (!Number.isInteger(n) || n < C.LIMITS.n[0] || n > C.LIMITS.n[1]) {
    throw new Error(`argument "n" must be a whole number from ${C.LIMITS.n[0]} to ${C.LIMITS.n[1]}, got ${n}`);
  }
  if (!Number.isInteger(shift) || shift < C.LIMITS.shift[0] || shift > C.LIMITS.shift[1]) {
    throw new Error(`argument "shift" must be a whole number from ${C.LIMITS.shift[0]} to ${C.LIMITS.shift[1]}, got ${shift}`);
  }
  return C.start({ mode: modeOf(args["mode"]), n, shift });
}

/** The circle through three points, or null when they are collinear. */
function circumcircle(a: Pt, b: Pt, c: Pt): { center: Pt; radius: number } | null {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-9) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const center = {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
  return { center, radius: Math.hypot(a.x - center.x, a.y - center.y) };
}

interface ConicReading {
  curve: "circle" | "hyperbola" | "two lines" | "line" | "none";
  quadratic: { A: number; B: number; C: number };
  discriminant: number;
  circle: { center: Pt; radius: number } | null;
  check: { kind: "cyclic" | "conic"; allCrossingsOnOneCurve: boolean | null; maxResidual: number | null };
  degenerate: boolean;
}

/**
 * The curve through the crossings, read from the core's own points. Circle
 * mode fits the circle through F1, F2 and the crossing farthest from the base
 * line, then measures every crossing's radial error. Hyperbola mode uses the
 * page's normalised equation sin C (X^2 - Y^2 - dX) - cos C (2XY - dY) = 0,
 * whose quadratic part has B^2 - 4AC = 4, and estimates each crossing's
 * distance from the conic as |value| / |gradient|.
 */
function conicReading(C: TwoLinePencilsCoreType, s: TwoLineState): ConicReading {
  const F = C.foci(s);
  const d = F[1].x - F[0].x;
  const points = C.crossings(s).filter(realPoint);
  const degenerate = halfTurn(s.n, s.shift);

  if (s.mode === "circle") {
    const quadratic = { A: 1, B: 0, C: 1 };
    if (!points.length) {
      return { curve: "none", quadratic, discriminant: -4, circle: null, check: { kind: "cyclic", allCrossingsOnOneCurve: null, maxResidual: null }, degenerate };
    }
    const far = points.reduce((a, b) => (Math.abs(b.y - F[0].y) > Math.abs(a.y - F[0].y) ? b : a));
    const fit = circumcircle(F[0], F[1], far);
    if (!fit) {
      return { curve: "line", quadratic, discriminant: -4, circle: null, check: { kind: "cyclic", allCrossingsOnOneCurve: null, maxResidual: null }, degenerate };
    }
    let maxRadial = 0;
    for (const p of points) {
      maxRadial = Math.max(maxRadial, Math.abs(Math.hypot(p.x - fit.center.x, p.y - fit.center.y) - fit.radius));
    }
    const relative = maxRadial / Math.max(1, fit.radius);
    return {
      curve: "circle",
      quadratic,
      discriminant: -4,
      circle: { center: pt(fit.center), radius: r3(fit.radius) },
      check: { kind: "cyclic", allCrossingsOnOneCurve: relative < 1e-6, maxResidual: r6(relative) },
      degenerate,
    };
  }

  const first = C.angles(s)[0];
  const sum = first.theta + first.phi;
  const sin = Math.sin(sum);
  const cos = Math.cos(sum);
  const A = sin;
  const B = -2 * cos;
  const Cc = -sin;
  const D = -d * sin;
  const E = d * cos;
  let maxRelative = 0;
  for (const p of points) {
    const X = p.x - F[0].x;
    const Y = p.y - F[0].y;
    const value = A * X * X + B * X * Y + Cc * Y * Y + D * X + E * Y;
    const scale = X * X + Y * Y + d * d;
    maxRelative = Math.max(maxRelative, Math.abs(value) / scale);
  }
  return {
    curve: degenerate ? "two lines" : "hyperbola",
    quadratic: { A: r6(A), B: r6(B), C: r6(Cc) },
    discriminant: r6(B * B - 4 * A * Cc),
    circle: null,
    check: { kind: "conic", allCrossingsOnOneCurve: points.length ? maxRelative < 1e-9 : null, maxResidual: points.length ? r6(maxRelative) : null },
    degenerate,
  };
}

interface Reading {
  mode: Mode;
  n: number;
  shift: number;
  left: number;
  right: number;
  board: { width: number; height: number };
  foci: { F1: Pt; F2: Pt };
  distance: number;
  stepDegrees: number;
  twoShiftOverN: number;
  crossings: {
    meet: number;
    parallel: number;
    first: { index: number; point: Pt; thetaDegrees: number; phiDegrees: number } | null;
    last: { index: number; point: Pt; thetaDegrees: number; phiDegrees: number } | null;
  };
  curve: ConicReading["curve"];
  quadratic: { A: number; B: number; C: number };
  discriminant: number;
  circle: { center: Pt; radius: number } | null;
  check: { kind: "cyclic" | "conic"; allCrossingsOnOneCurve: boolean | null; maxResidual: number | null };
  degenerate: boolean;
  flattensIntoTwoLines: boolean;
}

/** The core's picture of a position, plus the conic through its crossings. */
function reading(C: TwoLinePencilsCoreType, s: TwoLineState): Reading {
  const F = C.foci(s);
  const pairs = C.pairs(s);
  const real = pairs.filter((pair) => realPoint(pair.point));
  const first = real[0];
  const last = real[real.length - 1];
  const conic = conicReading(C, s);
  return {
    mode: s.mode,
    n: s.n,
    shift: s.shift,
    left: r3(s.left),
    right: r3(s.right),
    board: { width: s.width, height: s.height },
    foci: { F1: pt(F[0]), F2: pt(F[1]) },
    distance: r3(F[1].x - F[0].x),
    stepDegrees: degrees(C.step(s)),
    twoShiftOverN: r6((2 * s.shift) / s.n),
    crossings: {
      meet: real.length,
      parallel: pairs.length - real.length,
      first: first ? { index: first.index, point: pt(first.point), thetaDegrees: degrees(first.theta), phiDegrees: degrees(first.phi) } : null,
      last: last ? { index: last.index, point: pt(last.point), thetaDegrees: degrees(last.theta), phiDegrees: degrees(last.phi) } : null,
    },
    curve: conic.curve,
    quadratic: conic.quadratic,
    discriminant: conic.discriminant,
    circle: conic.circle,
    check: conic.check,
    degenerate: conic.degenerate,
    flattensIntoTwoLines: s.mode === "hyperbola" && conic.degenerate,
  };
}

const ANGLE_NOTE =
  "Line i of each pencil is matched by index. In circle mode the directed angle between a matched pair is Shift*360/N " +
  "(the ordinary angle at the crossing is that or its supplement); in hyperbola mode the second pencil turns the other way. " +
  "A pair whose lines are nearly parallel (the applet's |det| < 1) counts as parallel and has no crossing.";

export function actions(): GameActions {
  return {
    crossings: {
      describe:
        "Match line i of the first pencil with line i of the second for N lines and Shift, in circle or hyperbola mode, and report the crossings: how many matched pairs meet, how many are parallel, and the first and last crossing with the two line angles in degrees. N is 5 to 200 and Shift -40 to 60.",
      args: '{ "n": 42, "shift": 5, "mode": "circle" }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        const r = reading(C, s);
        return {
          mode: r.mode,
          n: r.n,
          shift: r.shift,
          stepDegrees: r.stepDegrees,
          crossings: r.crossings,
          curve: r.curve,
          degenerate: r.degenerate,
          note: ANGLE_NOTE,
        };
      },
    },

    conic: {
      describe:
        "Read the curve through the crossings for N lines and Shift in a mode: its quadratic part A, B, C and B^2 - 4AC. Circle mode fits the circle through the two vertices (A = C = 1, B = 0, discriminant -4); hyperbola mode uses the page's normalised equation, whose discriminant is 4. Also reports whether every crossing lies on the curve and whether 2*Shift/N being whole has degenerated it (two lines in hyperbola mode, no crossings in circle mode).",
      args: '{ "n": 42, "shift": 5, "mode": "hyperbola" }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        const r = reading(C, s);
        return {
          mode: r.mode,
          n: r.n,
          shift: r.shift,
          twoShiftOverN: r.twoShiftOverN,
          curve: r.curve,
          quadratic: r.quadratic,
          discriminant: r.discriminant,
          circle: r.circle,
          check: r.check,
          degenerate: r.degenerate,
          flattensIntoTwoLines: r.flattensIntoTwoLines,
          note:
            "In circle mode the crossings are concyclic (the fitted circle's quadratic part is 1, 0, 1). " +
            "In hyperbola mode sin C (X^2 - Y^2 - dX) - cos C (2XY - dY) = 0 with C = (N+Shift)*360/N, so B^2 - 4AC = 4: a hyperbola. " +
            "2*Shift/N whole makes sin C = 0: the hyperbola becomes the two lines Y = 0 and 2X = d, and in circle mode every matched pair is parallel.",
        };
      },
    },
  };
}

/** The fields the page saved with Track.state, plus the core's reading of them. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Line Pencils state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("saved Two Line Pencils position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Two Line Pencils position: ${why}`);
  };
  const mode = state.mode;
  if (mode !== "circle" && mode !== "hyperbola") {
    return bad(`"mode" must be circle or hyperbola, got ${JSON.stringify(mode)}`);
  }
  const n = state.n;
  if (!finite(n) || !Number.isInteger(n) || n < C.LIMITS.n[0] || n > C.LIMITS.n[1]) {
    return bad(`"n" must be a whole number from ${C.LIMITS.n[0]} to ${C.LIMITS.n[1]}, got ${JSON.stringify(n)}`);
  }
  const shift = state.shift;
  if (!finite(shift) || !Number.isInteger(shift) || shift < C.LIMITS.shift[0] || shift > C.LIMITS.shift[1]) {
    return bad(`"shift" must be a whole number from ${C.LIMITS.shift[0]} to ${C.LIMITS.shift[1]}, got ${JSON.stringify(shift)}`);
  }
  const options: Partial<TwoLineState> = { mode, n, shift };
  if (state.left !== undefined) {
    const left = state.left;
    if (!finite(left)) return bad(`"left" must be a number, got ${JSON.stringify(left)}`);
    options.left = left;
  }
  if (state.right !== undefined) {
    const right = state.right;
    if (!finite(right)) return bad(`"right" must be a number, got ${JSON.stringify(right)}`);
    options.right = right;
  }
  const s = C.start(options);
  const r = reading(C, s);
  return {
    valid: true,
    stateVersion,
    saved: {
      mode: state.mode,
      n: state.n,
      shift: state.shift,
      left: state.left ?? null,
      right: state.right ?? null,
    },
    ...r,
    result: null,
    finished: null,
    note:
      "An exploration with no win or loss, so result and finished are null. " +
      `${r.crossings.meet} of ${s.n} matched pairs meet and every crossing lies on one ${String(r.curve)}` +
      `${r.degenerate ? (s.mode === "hyperbola" ? " (flattened into two lines, since 2*Shift/N is whole)" : " (2*Shift/N whole leaves every pair parallel)") : ""}. ` +
      ANGLE_NOTE,
  };
}
