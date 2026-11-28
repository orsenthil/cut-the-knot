/*
 * run_game_logic actions and saved-position reader for Mirabilis (Spira
 * Mirabilis). Both use the core the live page runs, copied into
 * src/generated/cores/ at build time. The spiral is r = C*a^phi with a = 1.1;
 * dragging a handle changes only C and phi0, so it slides the same curve along
 * itself. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type State = {
  width: number; height: number; center: Point;
  point: Point; second: Point; showSecond: boolean;
};
type K = {
  a: number; phi0: number; C: number; N: number;
  radius: number; maxR: number; stuck: boolean;
};
type Trace = {
  segments: number[][]; turns: number; counts: number[];
  endR: number; degenerate: boolean;
};
type SpiralPoint = { x: number; y: number; r: number };
type Mirabilis = {
  A: number; T: number; WIDTH: number; HEIGHT: number; POINT_PHI: number;
  start: (o?: Json) => State;
  constants: (s: State, which: string) => K | null;
  constantsFor: (center: Point, p: Point, width: number, height: number) => K | null;
  pointAt: (s: State, which: string, phi: number) => SpiralPoint | null;
  trace: (k: K | null, center: Point) => Trace;
  rotationGap: (s: State) => number | null;
};

const core = (): Mirabilis =>
  cores.mirabilis.MirabilisCore as unknown as Mirabilis;

const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;
const degrees = (radians: number): number => radians * 180 / Math.PI;

/** Accept {x, y} objects (the page's saved points) or [x, y] arrays. */
function readPoint(args: Json, key: string, fallback?: Point): Point {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return fallback;
    throw new Error(`missing required argument "${key}": give { "x": ..., "y": ... } or [x, y]`);
  }
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y]`);
    const x = Number(v[0]); const y = Number(v[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error(`argument "${key}" must contain two finite numbers`);
    }
    return { x, y };
  }
  if (typeof v === "object") {
    const o = v as Json;
    return { x: num(o, "x"), y: num(o, "y") };
  }
  throw new Error(`argument "${key}" must be { "x": ..., "y": ... } or [x, y]`);
}

/** Rotate p about centre by angle (the self-similarity of the log spiral). */
function rotate(p: Point, angle: number, centre: Point): Point {
  const c = Math.cos(angle); const s = Math.sin(angle);
  const dx = p.x - centre.x; const dy = p.y - centre.y;
  return { x: centre.x + dx * c - dy * s, y: centre.y + dx * s + dy * c };
}

function traceSummary(t: Trace) {
  return {
    segmentCount: t.segments.length,
    turns: t.turns,
    endR: r4(t.endR),
    degenerate: t.degenerate,
  };
}

/** Core-derived reading of one spiral handle, from the real constants/trace. */
function spiralReading(C: Mirabilis, s: State, which: "point" | "second") {
  const k = C.constants(s, which);
  if (!k) return null;
  // r = C*a^phi: a full turn multiplies the radius by a^(2*pi).
  const radii = [0, 1, 2].map((turn) => {
    const p = C.pointAt(s, which, k.phi0 + turn * 2 * Math.PI);
    return p ? p.r : NaN;
  });
  return {
    handle: which,
    radius: r4(k.radius),
    phi0Radians: r4(k.phi0),
    phi0Degrees: r4(degrees(k.phi0)),
    C: r4(k.C),
    N: r4(k.N),
    a: k.a,
    stuck: k.stuck,
    radiiFullTurnsApart: radii.map(r4),
    scalePerFullTurn: r4(Math.pow(k.a, 2 * Math.PI)),
    trace: traceSummary(C.trace(k, s.center)),
  };
}

/** The guard that stops the applet's infinite loop when a handle sits at r = 1. */
function r1Guard(C: Mirabilis, s: State) {
  const k = C.constantsFor(s.center, { x: s.center.x + 1, y: s.center.y }, s.width, s.height);
  return {
    stuck: k ? k.stuck : null,
    N: k ? r4(k.N) : null,
    trace: traceSummary(C.trace(k, s.center)),
    note: "At radius 1 the core sets N = |4*log(r)| = 0, marks the spiral stuck and draws no segments; this is the guard against the r = 1 applet hang.",
  };
}

export function actions(): GameActions {
  const C = core();
  return {
    self_similarity: {
      describe:
        "The spiral r = C*a^phi (a = 1.1) is self-similar: a full turn phi -> phi+2*pi scales the radius by a^(2*pi), about 1.82. Give centre O and control point P; with movedPoint it reports the phase shift delta = log(C_old/C_new)/log(a) that takes the old curve onto the new one, since moving P only slides the same spiral along itself.",
      args: '{ "center": [200, 200], "point": [220, 200], "movedPoint": [240, 200] }',
      run: (args) => {
        const center = readPoint(args, "center", { x: C.WIDTH / 2, y: C.HEIGHT / 2 });
        const point = readPoint(args, "point");
        const s = C.start({ center, point });
        const k = C.constants(s, "point");
        const reading = spiralReading(C, s, "point");
        const out: Record<string, unknown> = {
          center: s.center,
          point: s.point,
          a: C.A,
          ...reading,
          math: "r = C*a^phi; each full turn multiplies r by a^(2*pi), so the curve repeats at a larger scale.",
        };
        if (!k || k.stuck) {
          out.note = "P is at the centre or at radius 1, so the core marks the spiral stuck and draws nothing.";
          return out;
        }
        if (args.movedPoint !== undefined && args.movedPoint !== null) {
          const moved = readPoint(args, "movedPoint");
          const s2 = C.start({ center, point: moved });
          const k2 = C.constants(s2, "point");
          const delta = k2 && k2.C > 0 && k.C > 0 ? Math.log(k.C / k2.C) / Math.log(C.A) : null;
          let overlapCheck: unknown = null;
          if (delta !== null) {
            const before = C.pointAt(s, "point", k.phi0);
            const after = C.pointAt(s2, "point", k.phi0 + delta);
            if (before && after) {
              const rotated = rotate(before, delta, center);
              overlapCheck = {
                rotatedOldPoint: { x: r4(rotated.x), y: r4(rotated.y) },
                newPoint: { x: r4(after.x), y: r4(after.y) },
                distanceApart: r4(Math.hypot(rotated.x - after.x, rotated.y - after.y)),
              };
            }
          }
          out.movedPoint = moved;
          out.newSpiral = spiralReading(C, s2, "point");
          out.phaseShift = delta === null ? null : r4(delta);
          out.phaseShiftDegrees = delta === null ? null : r4(degrees(delta));
          out.overlapCheck = overlapCheck;
          out.note = "A radial move keeps phi0 and only scales C, so the new curve is the old one rotated by delta about O; for a radial move delta = log(r_old/r_new)/log(a).";
        }
        return out;
      },
    },
    spiral_pair: {
      describe:
        "Two spirals sharing centre O but different points are rotations of one another: r2(phi+gap) = r1(phi) with gap = log(C1/C2)/log(a), so they keep overlapping. Give O, point P and second point Q to see that gap and the overlap check; the reading also shows the r = 1 guard that stops the infinite loop.",
      args: '{ "center": [200, 200], "point": [220, 200], "second": [240, 200] }',
      run: (args) => {
        const center = readPoint(args, "center", { x: C.WIDTH / 2, y: C.HEIGHT / 2 });
        const point = readPoint(args, "point");
        const second = readPoint(args, "second");
        const s = C.start({ center, point, second });
        const k1 = C.constants(s, "point");
        const gap = C.rotationGap(s);
        let overlapCheck: unknown = null;
        if (gap !== null && k1 && !k1.stuck) {
          const before = C.pointAt(s, "point", k1.phi0);
          const after = C.pointAt(s, "second", k1.phi0 + gap);
          if (before && after) {
            const rotated = rotate(before, gap, center);
            overlapCheck = {
              rotatedFirstPoint: { x: r4(rotated.x), y: r4(rotated.y) },
              secondPoint: { x: r4(after.x), y: r4(after.y) },
              distanceApart: r4(Math.hypot(rotated.x - after.x, rotated.y - after.y)),
              note: "Rotating a point of spiral 1 by gap about O lands exactly on spiral 2, so the two curves overlap.",
            };
          }
        }
        return {
          center: s.center,
          point: s.point,
          second: s.second,
          showSecond: s.showSecond,
          rotationGap: gap === null ? null : r4(gap),
          rotationGapDegrees: gap === null ? null : r4(degrees(gap)),
          overlapCheck,
          first: spiralReading(C, s, "point"),
          secondSpiral: spiralReading(C, s, "second"),
          r1Guard: r1Guard(C, s),
        };
      },
    },
  };
}

/** The page's saved position, echoed and read through the real core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Mirabilis state version ${stateVersion}`);
  const C = core();
  const width = num(state, "width", C.WIDTH);
  const height = num(state, "height", C.HEIGHT);
  const center = readPoint(state, "center", { x: width / 2, y: height / 2 });
  const point = readPoint(state, "point");
  const second = readPoint(state, "second", point);
  const s = C.start({ width, height, center, point, second, showSecond: state.showSecond === true });
  const gap = C.rotationGap(s);
  return {
    stateVersion,
    width: s.width,
    height: s.height,
    center: s.center,
    point: s.point,
    second: s.second,
    showSecond: s.showSecond,
    reading: {
      a: C.A,
      point: spiralReading(C, s, "point"),
      second: spiralReading(C, s, "second"),
      rotationGap: gap === null ? null : r4(gap),
      r1Guard: r1Guard(C, s),
      note: "Both handles sit on log spirals r = C*a^phi about the same centre; same-shaped curves differ only by a phase (rotation) gap, and a full turn scales the radius by a^(2*pi).",
    },
  };
}
