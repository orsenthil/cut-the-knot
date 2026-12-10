/*
 * run_game_logic actions and saved-position reader for Ellipser.
 *
 * Each action calls the game's real core (ellipser/ellipser-core.js, copied
 * into src/generated/cores/ at build time as cores["ellipser"]). The core is
 * the sliding ladder (trammel): a rod of fixed length with end A on the
 * sideways track, end B on the up-and-down track through the centre, and a
 * drawing point P a fraction f of the way from A to B. Its measure() gives
 * the semi-axes (1-f)*len sideways and f*len up-and-down, because with
 * A = (a, 0), B = (0, b) and a^2 + b^2 = len^2 the point P satisfies
 * x^2/((1-f)*len)^2 + y^2/(f*len)^2 = 1 as the rod slides. f = 1/2 is a
 * circle of radius len/2; f = 0 or 1 puts P at an end, so it only walks a
 * track segment. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface EllipserState {
  width: number; height: number; cx: number; cy: number; len: number;
  x0: number; y0: number; x1: number; y1: number;
  distFrom0: number; f: number; its: number;
  drawX: number; drawY: number; bNewEllipse: boolean;
  trail: Pt[];
  movedEnd: boolean; movedMarker: boolean; explored: boolean;
}

interface EllipserMeasure {
  center: Pt; A: Pt; B: Pt; P: Pt;
  semiX: number; semiY: number; halfTrack: number;
  distFrom0: number; distTo1: number; rodLength: number;
}

interface EllipserCoreType {
  WIDTH: number; HEIGHT: number;
  start(options?: { width?: number; height?: number }): EllipserState;
  moveHandle(state: EllipserState, name: string, p: Pt): EllipserState;
  clearTrail(state: EllipserState): EllipserState;
  measure(state: EllipserState): EllipserMeasure;
  drawPoint(state: EllipserState): Pt;
  idealPoint(center: Pt, len: number, f: number, t: number): Pt;
  result(state: EllipserState): string | null;
}

/*
 * Cast through Record so this file typechecks before the parent adds
 * "ellipser/ellipser-core.js": ["EllipserCore"] to CORE_GLOBALS and rebuilds
 * the generated registry; afterwards cores["ellipser"] is that entry.
 */
const core = (): EllipserCoreType => {
  const entry = (cores as unknown as Record<string, { EllipserCore: EllipserCoreType } | undefined>)["ellipser"];
  if (!entry?.EllipserCore) {
    throw new Error(
      'the generated cores have no "ellipser" entry yet (cores["ellipser"] is missing): ' +
      'add "ellipser/ellipser-core.js": ["EllipserCore"] to CORE_GLOBALS in scripts/build-index.mjs and rebuild',
    );
  }
  return entry.EllipserCore;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** Optional board size for start(), checked as a whole number of board units. */
function boardDim(C: EllipserCoreType, args: Json, key: "width" | "height"): number {
  const fallback = key === "width" ? C.WIDTH : C.HEIGHT;
  const v = Math.trunc(num(args, key, fallback));
  if (!Number.isFinite(v) || v < 50 || v > 4000) {
    throw new Error(`argument "${key}" must be a whole number between 50 and 4000, got ${JSON.stringify(args[key])}`);
  }
  return v;
}

/** The curve for semi-axes semiX (sideways) and semiY (up-and-down), as on the page. */
function curveKind(semiX: number, semiY: number): "circle" | "ellipse" | "segment" {
  if (semiY < 1 || semiX < 1) return "segment";
  return Math.abs(semiX - semiY) < 1e-9 ? "circle" : "ellipse";
}

/** (x/semiX)^2 + (y/semiY)^2 for the drawing point, relative to the centre. */
function ellipseValue(m: EllipserMeasure): number | null {
  // Below one board unit a semi-axis is a segment, not a curve (as on the
  // page), and dividing by it would only amplify the whole-unit rounding.
  if (!(m.semiX >= 1 && m.semiY >= 1)) return null;
  const v = ((m.P.x - m.center.x) / m.semiX) ** 2 + ((m.P.y - m.center.y) / m.semiY) ** 2;
  return Number.isFinite(v) ? r6(v) : null;
}

function measureOut(m: EllipserMeasure) {
  return {
    center: pt(m.center),
    A: pt(m.A), B: pt(m.B), P: pt(m.P),
    semiAxes: { horizontal: r6(m.semiX), vertical: r6(m.semiY) },
    distances: { fromA: r6(m.distFrom0), toB: r6(m.distTo1) },
    rodLength: r6(m.rodLength),
  };
}

function curveNote(kind: string, f: number, len: number): string {
  if (kind === "circle") {
    return `f = 1/2 puts P at the midpoint of the rod, so both semi-axes are len/2 = ${r6(len / 2)}: the ellipse is a circle, because the midpoint of the hypotenuse of the right-angled triangle A-centre-B stays len/2 from the centre.`;
  }
  if (kind === "segment") {
    return "A semi-axis under one board unit means P has effectively reached an end of the rod, so instead of a curve it just walks back and forth along that end's track.";
  }
  return `With A = (a, 0), B = (0, b) and a^2 + b^2 = len^2, P = (1-f)*(a, b) componentwise satisfies x^2/((1-f)*len)^2 + y^2/(f*len)^2 = 1 for every slide of the rod. The distances swap sides: the sideways semi-axis is the distance from P to B, ${(1 - f).toFixed(3)}*len, and the up-and-down semi-axis is the distance from P to A, ${f.toFixed(3)}*len.`;
}

export function actions(): GameActions {
  return {
    trace_curve: {
      describe:
        "Set the drawing point at `fraction` (0 to 1) of the rod from A, clear the trail, then slide A across its track with the real core and sample P. It reports the semi-axes (1-f)*len sideways and f*len up-and-down, the foci distance |semiX-semiY|, and how closely (x/semiX)^2+(y/semiY)^2 stays at 1; f=1/2 gives a circle and an endpoint fraction collapses to a track segment.",
      args: '{ "fraction": 0.25 }',
      run: (args) => {
        const C = core();
        const fraction = num(args, "fraction");
        if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1) {
          throw new Error(`argument "fraction" must be a number between 0 and 1, got ${JSON.stringify(args.fraction)}`);
        }
        let s = C.start({ width: boardDim(C, args, "width"), height: boardDim(C, args, "height") });
        const m0 = C.measure(s);
        const target: Pt = {
          x: Math.trunc(m0.A.x + fraction * (m0.B.x - m0.A.x)),
          y: Math.trunc(m0.A.y + fraction * (m0.B.y - m0.A.y)),
        };
        // Dragging P to the point it already occupies (the midpoint target
        // at fraction 1/2) would rebuild f from that whole-unit point's
        // distance along the slightly short rod and lose the exact 1/2.
        if (target.x !== m0.P.x || target.y !== m0.P.y) {
          s = C.moveHandle(s, "P", target);
        }
        s = C.clearTrail(s);
        const startMeasure = C.measure(s);
        const len = s.len;

        const offsets = [1, 0.75, 0.5, 0.25, 0, -0.25, -0.5, -0.75, -1].map(
          (k) => Math.trunc(k * (len - 1)),
        );
        const samples: Array<Record<string, unknown>> = [];
        let maxDeviation: number | null = null;
        let maxRodError = 0;
        for (const off of offsets) {
          s = C.moveHandle(s, "A", { x: s.cx + off, y: s.cy });
          const m = C.measure(s);
          const value = ellipseValue(m);
          const deviation = value === null ? null : r6(Math.abs(value - 1));
          if (deviation !== null) maxDeviation = maxDeviation === null ? deviation : Math.max(maxDeviation, deviation);
          maxRodError = Math.max(maxRodError, Math.abs(m.rodLength - len));
          samples.push({
            A: pt(m.A), B: pt(m.B), P: pt(m.P),
            ellipseValue: value, ellipseDeviation: deviation,
            rodLength: r6(m.rodLength),
          });
        }

        const kind = curveKind(startMeasure.semiX, startMeasure.semiY);
        const idealSamples = [0, Math.PI / 4, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((t) => ({
          t: r6(t),
          point: pt(C.idealPoint(startMeasure.center, len, s.f, t)),
        }));

        return {
          requestedFraction: fraction,
          fraction: r6(s.f),
          board: { width: s.width, height: s.height, center: pt(startMeasure.center) },
          nominalRodLength: len,
          ...measureOut(startMeasure),
          curve: kind,
          isCircle: kind === "circle",
          fociDistanceFromCentre: r6(Math.abs(startMeasure.semiX - startMeasure.semiY)),
          equation: kind === "segment"
            ? "no curve: P runs along a track segment"
            : "(x/semiX)^2 + (y/semiY)^2 = 1, with x and y from the centre",
          samples,
          trail: s.trail.map(pt),
          trailLength: s.trail.length,
          maxEllipseDeviation: maxDeviation,
          maxRodLengthError: r6(maxRodError),
          idealSamples,
          result: C.result(s),
          note:
            `The core places P on whole board units, so the fraction it actually keeps is ${r6(s.f)} (the requested ${fraction} along the rod, truncated) and the rod can be about a unit short of ${len}; the sampled points still satisfy the ellipse equation to the reported deviation. ${curveNote(kind, s.f, len)}`,
        };
      },
    },

    move_handle: {
      describe:
        "Apply one drag of handle `handle` (\"A\", \"B\" or \"P\") to the fresh rod, to board point (x, y), through the core's moveHandle. It returns the rod ends, drawing point, semi-axes and trail before and after, showing the core's guards: an end only moves along its own track and is clamped to one rod length from the centre, and P is projected back onto the rod.",
      args: '{ "handle": "A", "x": 210, "y": 195 }',
      run: (args) => {
        const C = core();
        const rawHandle = args.handle === undefined || args.handle === null ? "A" : args.handle;
        if (typeof rawHandle !== "string") {
          throw new Error(`argument "handle" must be "A", "B" or "P", got ${JSON.stringify(rawHandle)}`);
        }
        const handle = rawHandle.toUpperCase();
        if (handle !== "A" && handle !== "B" && handle !== "P") {
          throw new Error(`argument "handle" must be "A", "B" or "P", got ${JSON.stringify(rawHandle)}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");

        const before = C.start({ width: boardDim(C, args, "width"), height: boardDim(C, args, "height") });
        const beforeMeasure = C.measure(before);
        const after = C.moveHandle(before, handle, { x, y });
        const afterMeasure = C.measure(after);
        const changed =
          after.x0 !== before.x0 || after.y0 !== before.y0 ||
          after.x1 !== before.x1 || after.y1 !== before.y1 || after.f !== before.f;

        const guardNote = changed
          ? handle === "P"
            ? "P moved to the point on the rod nearest the drag, and its fraction f (hence both semi-axes) changed with it."
            : `Handle ${handle} slid along its track and the core rebuilt the other end from the rod length, keeping the rod its full length to within a board unit.`
          : handle === "P"
            ? "Nothing moved: the core only accepts a P drag whose projected point lies within the rod's span, and it rebuilds f from that projected point."
            : `Nothing moved: the core only moves ${handle === "A" ? "A along the sideways track" : "B along the up-and-down track"} when the drag is mainly in that direction (and, for A, it is clamped to one rod length from the centre).`;

        return {
          handle,
          requested: { x, y },
          board: { width: before.width, height: before.height, center: pt(beforeMeasure.center) },
          rodLength: before.len,
          before: measureOut(beforeMeasure),
          after: measureOut(afterMeasure),
          changed,
          fractionAfter: r6(after.f),
          curveAfter: curveKind(afterMeasure.semiX, afterMeasure.semiY),
          trail: after.trail.map(pt),
          trailLength: after.trail.length,
          movedEnd: after.movedEnd,
          movedMarker: after.movedMarker,
          explored: after.explored,
          result: C.result(after),
          note: guardNote,
        };
      },
    },
  };
}

/** A finite number from a saved position, or a clear error naming the field. */
function savedNum(state: Json, key: string): number {
  const v = state[key];
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new Error(`saved Ellipser position needs a finite number "${key}", got ${JSON.stringify(v)}`);
  }
  return v;
}

function savedBool(state: Json, key: string): boolean {
  const v = state[key];
  if (v === undefined || v === null) return false;
  if (typeof v !== "boolean") {
    throw new Error(`saved Ellipser position "${key}" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

function savedTrail(state: Json): Pt[] {
  const v = state.trail;
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) {
    throw new Error(`saved Ellipser position "trail" must be an array of points {x, y}, got ${JSON.stringify(v)}`);
  }
  return v.map((raw, i) => {
    if (!isPlain(raw) || typeof raw.x !== "number" || !Number.isFinite(raw.x) ||
        typeof raw.y !== "number" || !Number.isFinite(raw.y)) {
      throw new Error(`saved Ellipser position "trail"[${i}] must be a point with finite x and y, got ${JSON.stringify(raw)}`);
    }
    return { x: raw.x, y: raw.y };
  });
}

/** Rebuild the core's plain-data state exactly as Track.state saved it. */
function savedState(state: Json): EllipserState {
  const s: EllipserState = {
    width: savedNum(state, "width"),
    height: savedNum(state, "height"),
    cx: savedNum(state, "cx"),
    cy: savedNum(state, "cy"),
    len: savedNum(state, "len"),
    x0: savedNum(state, "x0"),
    y0: savedNum(state, "y0"),
    x1: savedNum(state, "x1"),
    y1: savedNum(state, "y1"),
    distFrom0: savedNum(state, "distFrom0"),
    f: savedNum(state, "f"),
    its: savedNum(state, "its"),
    drawX: savedNum(state, "drawX"),
    drawY: savedNum(state, "drawY"),
    bNewEllipse: savedBool(state, "bNewEllipse"),
    trail: savedTrail(state),
    movedEnd: savedBool(state, "movedEnd"),
    movedMarker: savedBool(state, "movedMarker"),
    explored: savedBool(state, "explored"),
  };
  if (s.width <= 0 || s.height <= 0) {
    throw new Error(`saved Ellipser position needs positive "width" and "height", got ${s.width} by ${s.height}`);
  }
  if (!(s.len > 0)) {
    throw new Error(`saved Ellipser position needs a positive rod length "len", got ${s.len}`);
  }
  if (s.f < 0 || s.f > 1) {
    throw new Error(`saved Ellipser position "f" must be between 0 and 1 (P's fraction of the rod from A), got ${s.f}`);
  }
  if (s.distFrom0 < 0) {
    throw new Error(`saved Ellipser position "distFrom0" must not be negative, got ${s.distFrom0}`);
  }
  if (!Number.isInteger(s.its) || s.its < 0 || s.its > 3) {
    throw new Error(`saved Ellipser position "its" must be 0 (A), 1 (B), 2 (P) or 3 (nothing grabbed), got ${s.its}`);
  }
  return s;
}

/**
 * What the core says about a position saved by the page: the saved rod, both
 * ends, P's fraction and trail, plus the core's own measure() of that rod —
 * semi-axes, distances along the rod, rod length, and how closely P lies on
 * the ideal ellipse for the saved fraction.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Ellipser state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Ellipser position must be an object with the rod ends, centre, length, fraction and trail that Track.state saves");
  }
  const C = core();
  const s = savedState(state);
  const m = C.measure(s);
  const value = ellipseValue(m);
  const kind = curveKind(m.semiX, m.semiY);
  const grabbed = ["A", "B", "P", "none"][s.its];

  return {
    stateVersion,
    valid: true,
    saved: {
      width: s.width, height: s.height,
      center: { x: s.cx, y: s.cy },
      len: s.len,
      A: { x: s.x0, y: s.y0 },
      B: { x: s.x1, y: s.y1 },
      distFrom0: r6(s.distFrom0),
      fraction: r6(s.f),
      its: s.its,
      grabbed,
      drawPoint: { x: s.drawX, y: s.drawY },
      bNewEllipse: s.bNewEllipse,
      trail: s.trail.map(pt),
      movedEnd: s.movedEnd,
      movedMarker: s.movedMarker,
      explored: s.explored,
    },
    center: pt(m.center),
    A: pt(m.A),
    B: pt(m.B),
    P: pt(m.P),
    fraction: r6(s.f),
    semiAxes: { horizontal: r6(m.semiX), vertical: r6(m.semiY) },
    distances: { fromA: r6(m.distFrom0), toB: r6(m.distTo1) },
    rodLength: r6(m.rodLength),
    rodLengthError: r6(Math.abs(m.rodLength - s.len)),
    curve: kind,
    isCircle: kind === "circle",
    fociDistanceFromCentre: r6(Math.abs(m.semiX - m.semiY)),
    ellipseEquationValue: value,
    ellipseEquationDeviation: value === null ? null : r6(Math.abs(value - 1)),
    savedDrawPointMatchesCore: s.drawX === m.P.x && s.drawY === m.P.y,
    trailLength: s.trail.length,
    grabbed,
    explored: s.explored,
    result: C.result(s),
    note:
      `Track.state saved the whole-unit rod: A (${s.x0}, ${s.y0}), B (${s.x1}, ${s.y1}), length ${s.len}, with P at fraction ${r6(s.f)} from A. ` +
      `The core measures semi-axes ${r6(m.semiX)} sideways and ${r6(m.semiY)} up-and-down, so the curve is a ${kind}; the whole-unit rod measures ${r6(m.rodLength)}, within ${r6(Math.abs(m.rodLength - s.len))} of its nominal length. ${curveNote(kind, s.f, s.len)}`,
  };
}
