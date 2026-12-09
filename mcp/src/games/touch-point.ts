/*
 * run_game_logic actions and saved-position reader for Touch Point.
 *
 * The real core is touch-point/touch-point-core.js (global TouchPointCore),
 * copied into src/generated/cores/ at build time. Every number reported here
 * comes from it, in board units of the page's 400 x 300 area, y down. See
 * _shared.ts for the module shape.
 *
 * A point P slides along side BC of triangle ABC (P = B + t (C - B)). The
 * line AP cuts the triangle in two; in "in" mode each half gets its incircle,
 * in "ex" mode the circle outside it opposite P. Each circle touches AP at one
 * spot, and the gap between the two spots equals the distance from P to the
 * point where the circle of ABC itself (incircle, or the excircle opposite A)
 * touches BC. So the gap is zero at exactly one position of P: BT = s - b
 * (in) or s - c (ex) from B. All of it is measured by the core.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type State = { A: Pt; B: Pt; C: Pt; t: number; mode: string };
type Computed = {
  P: Pt;
  a: number;
  b: number;
  c: number;
  s: number;
  mode: string;
  finished: boolean;
  circleB: Circle | null;
  circleC: Circle | null;
  touchB: Pt | null;
  touchC: Pt | null;
  whole: Circle | null;
  touchBC: Pt | null;
  target: number;
  gapToT: number;
  touchGap?: number;
  incircleTouch: Pt | null;
  excircleTouch: Pt | null;
};
type Core = {
  W: number;
  H: number;
  SNAP: number;
  MODES: string[];
  start(): State;
  pOf(state: State): Pt;
  compute(state: State): Computed;
  dist(p: Pt, q: Pt): number;
};

// The page clamps dragged corners to this margin (core MARGIN, not exported).
const MARGIN = 10;
const TOLERANCE = 1e-6;
const MAX_SAMPLES = 200;

const core = (): Core =>
  (cores as unknown as Record<string, { TouchPointCore: Core }>)["touch-point"].TouchPointCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null): Pt | null => (p ? { x: r6(p.x), y: r6(p.y) } : null);
const circ = (c: Circle | null) => (c ? { center: pt(c.center), radius: r6(c.radius) } : null);

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function pointValue(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  const xMax = C.W - MARGIN;
  const yMax = C.H - MARGIN;
  if (typeof x !== "number" || !Number.isFinite(x) || x < MARGIN || x > xMax) {
    throw new Error(`${label}.x must be a finite number in ${MARGIN}..${xMax}`);
  }
  if (typeof y !== "number" || !Number.isFinite(y) || y < MARGIN || y > yMax) {
    throw new Error(`${label}.y must be a finite number in ${MARGIN}..${yMax}`);
  }
  return { x, y };
}

function tValue(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new Error(`${label} must be a finite number in 0..1`);
  }
  return value;
}

function modeValue(C: Core, value: unknown, label: string): string {
  if (typeof value !== "string" || !C.MODES.includes(value)) {
    throw new Error(`${label} must be one of ${C.MODES.map((m) => `"${m}"`).join(", ")}`);
  }
  return value;
}

function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["A", "B", "C", "t", "mode"], label);
  return {
    A: pointValue(C, source.A, `${label} A`),
    B: pointValue(C, source.B, `${label} B`),
    C: pointValue(C, source.C, `${label} C`),
    t: tValue(source.t, `${label} t`),
    mode: modeValue(C, source.mode, `${label} mode`),
  };
}

/** Tool arguments start from the opening picture; A, B, C, t and mode may be replaced. */
function stateFromArgs(C: Core, args: Json, extraAllowed: readonly string[] = []): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed = ["A", "B", "C", "t", "mode", ...extraAllowed];
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  const s = C.start();
  return {
    A: "A" in args ? pointValue(C, args.A, 'argument "A"') : s.A,
    B: "B" in args ? pointValue(C, args.B, 'argument "B"') : s.B,
    C: "C" in args ? pointValue(C, args.C, 'argument "C"') : s.C,
    t: "t" in args ? tValue(args.t, 'argument "t"') : s.t,
    mode: "mode" in args ? modeValue(C, args.mode, 'argument "mode"') : s.mode,
  };
}

/** Where, as a distance from B, the circle of ABC touches BC; the gap is zero when P is there. */
function expectedDistance(C: Core, g: Computed): number | null {
  const touch = g.mode === "in" ? g.incircleTouch : g.excircleTouch;
  return touch ? C.dist(g.P, touch) : null;
}

/** The whole picture from one compute(). */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const flat = g.touchGap === undefined;
  return {
    mode: g.mode,
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    t: r6(s.t),
    P: pt(g.P),
    sides: { a: r6(g.a), b: r6(g.b), c: r6(g.c) },
    semiperimeter: r6(g.s),
    circleOnABP: circ(g.circleB),
    circleOnACP: circ(g.circleC),
    touchOnAP_fromB: pt(g.touchB),
    touchOnAP_fromC: pt(g.touchC),
    touchGap: flat ? null : r6(g.touchGap as number),
    flatTriangle: flat,
    circleOfABCTouchesBCAt: pt(g.mode === "in" ? g.incircleTouch : g.excircleTouch),
    finished: g.finished,
    snapDistance: C.SNAP,
    circleOfABC: g.finished ? circ(g.whole) : null,
    note: flat
      ? "P is at a corner, or A, B and C are in a line: one of the two triangles is flat and has no circle."
      : g.finished
        ? "P is within the snap distance of the special spot on BC, so the page also draws the circle of ABC."
        : "P is not at the special spot on BC; the two circles touch AP at different places.",
  };
}

/** The gap between the two touch points on AP against the distance from P to the touch point on BC. */
function gapCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (g.touchGap === undefined) {
    return {
      mode: g.mode,
      t: r6(s.t),
      valid: false,
      reason: "one of the two triangles is flat, so there are not two circles",
    };
  }
  const expected = expectedDistance(C, g);
  const gap = g.touchGap;
  return {
    mode: g.mode,
    t: r6(s.t),
    valid: true,
    touchGapOnAP: r6(gap),
    distancePToTouchOnBC: expected === null ? null : r6(expected),
    difference: expected === null ? null : r6(gap - expected),
    gapEqualsDistance: expected !== null && Math.abs(gap - expected) < TOLERANCE,
    sidesBAndPToTouchOnBC: {
      BP: r6(C.dist(s.B, g.P)),
      BTouch: r6(g.target),
      note: "BTouch is s - b in incircle mode and s - c in excircle mode (s the semiperimeter of ABC).",
    },
    gapZeroOnlyAtTouchPoint: gap < TOLERANCE ? Math.abs(g.target - C.dist(s.B, g.P)) < TOLERANCE : null,
    pageSnapsHere: g.finished,
    tolerance: TOLERANCE,
  };
}

/** Slide P across BC and test the gap against the distance to the touch point at each stop. */
function sweep(C: Core, s: State, samples: number) {
  const rows: { t: number; touchGap: number; distanceToTouch: number; agree: boolean }[] = [];
  let maxError = 0;
  let minGap = Infinity;
  let minGapT: number | null = null;
  let tStar: number | null = null;
  let aSideLength = 0;
  for (let i = 1; i <= samples; i++) {
    const t = i / (samples + 1);
    const g = C.compute({ ...s, t });
    const expected = expectedDistance(C, g);
    aSideLength = g.a;
    if (g.touchGap === undefined || expected === null) continue;
    tStar = g.a > 0 ? g.target / g.a : null;
    const err = Math.abs(g.touchGap - expected);
    maxError = Math.max(maxError, err);
    if (g.touchGap < minGap) {
      minGap = g.touchGap;
      minGapT = t;
    }
    rows.push({ t: r6(t), touchGap: r6(g.touchGap), distanceToTouch: r6(expected), agree: err < TOLERANCE });
  }
  // The gap is a * |t - t*|: check that proportional form too, from the same measured gaps.
  let proportionalToT = rows.length > 0 && tStar !== null;
  if (tStar !== null) {
    for (const row of rows) {
      if (Math.abs(row.touchGap - aSideLength * Math.abs(row.t - tStar)) > 1e-4) proportionalToT = false;
    }
  }
  return {
    mode: s.mode,
    samples,
    usableSamples: rows.length,
    rows,
    everyGapMatchesDistance: rows.length > 0 && rows.every((r) => r.agree),
    maxError: r6(maxError),
    smallestGap: rows.length ? r6(minGap) : null,
    smallestGapAtT: minGapT === null ? null : r6(minGapT),
    touchPointFractionT: tStar === null ? null : r6(tStar),
    gapProportionalToDistanceInT: proportionalToT,
    tolerance: TOLERANCE,
  };
}

/** Where the zero-gap position is for both circle kinds, built by the core's own formulas. */
function touchPoints(C: Core, s: State) {
  const out: Record<string, unknown> = {};
  for (const mode of C.MODES) {
    const g0 = C.compute({ ...s, mode });
    const a = g0.a;
    const tStar = a > 0 ? g0.target / a : null;
    if (tStar === null || tStar <= 0 || tStar >= 1) {
      out[mode] = { valid: false, reason: "no non-flat triangle at that position" };
      continue;
    }
    const g = C.compute({ ...s, mode, t: tStar });
    const whole = g.mode === "in" ? g.incircleTouch : g.excircleTouch;
    out[mode] = {
      valid: g.touchGap !== undefined,
      fractionAlongBC: r6(tStar),
      distanceFromB: r6(g0.target),
      distanceFromC: r6(a - g0.target),
      touchPoint: pt(whole),
      gapThere: g.touchGap === undefined ? null : r6(g.touchGap),
      gapIsZero: g.touchGap !== undefined && g.touchGap < TOLERANCE,
      pageDrawsCircleOfABC: g.finished,
      circleOfABC: circ(g.whole),
      sameSpotOnAP:
        g.touchB && g.touchC ? C.dist(g.touchB, g.touchC) < TOLERANCE : null,
    };
  }
  const gi = C.compute({ ...s, mode: "in" });
  return {
    sides: { a: r6(gi.a), b: r6(gi.b), c: r6(gi.c) },
    semiperimeter: r6(gi.s),
    ...out,
    tangentLengthsFromB: {
      incircle: r6(gi.s - gi.b),
      excircleOppositeA: r6(gi.s - gi.c),
      note: "Distances from B along BC to the touch point of the incircle, and of the excircle opposite A.",
    },
    tolerance: TOLERANCE,
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Measure a Touch Point picture: where P sits on BC, the two circles, where each touches AP, the gap between those spots and whether the page would draw the circle of ABC. Accepts optional A, B, C ({ x, y } inside 10..390 by 10..290), t (0..1, P's fraction from B to C) and mode (\"in\" or \"ex\"). Anything omitted uses the opening picture.",
      args: '{ "t": 0.3, "mode": "in" }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    gap_check: {
      describe:
        "Compare the gap between the two touch points on AP with the distance from P to where the circle of ABC touches BC, for one position of P. Accepts A, B, C, t and mode.",
      args: '{ "A": { "x": 251.5, "y": 55 }, "B": { "x": 105, "y": 245 }, "C": { "x": 295, "y": 245 }, "t": 0.6, "mode": "in" }',
      run: (args) => {
        const C = core();
        return gapCheck(C, stateFromArgs(C, args));
      },
    },
    sweep: {
      describe:
        "Slide P along BC in evenly spaced steps and, at each, compare the touch-point gap with the distance to the touch point of ABC's circle; reports the largest disagreement and the one position where the gap vanishes. Accepts A, B, C, mode and samples (integer 1..200, default 19).",
      args: '{ "mode": "ex", "samples": 9 }',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args, ["samples"]);
        let samples = 19;
        if ("samples" in args) {
          const v = args.samples;
          if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > MAX_SAMPLES) {
            throw new Error(`argument "samples" must be an integer in 1..${MAX_SAMPLES}`);
          }
          samples = v;
        }
        return sweep(C, s, samples);
      },
    },
    touch_points: {
      describe:
        "Find where P must sit for the two circles to touch AP at the same spot, for both the incircle and the excircle version, and confirm the gap is zero there. Accepts A, B, C (t and mode are not needed).",
      args: "{}",
      run: (args) => {
        const C = core();
        return touchPoints(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Touch Point state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Touch Point position");
  const opening = C.start();
  const same = (p: Pt, q: Pt) => Math.abs(p.x - q.x) < 1e-12 && Math.abs(p.y - q.y) < 1e-12;
  const openingPicture =
    same(s.A, opening.A) && same(s.B, opening.B) && same(s.C, opening.C) &&
    s.t === opening.t && s.mode === opening.mode;
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    gapCheck: gapCheck(C, s),
    touchPoints: touchPoints(C, s),
    note:
      "An interactive geometry demo with no win or loss. The saved corners, fraction t and mode are rebuilt with the same core the page draws with. Let the learner slide P and guess where the two touch points meet before naming the touch point of ABC's circle.",
  };
}
