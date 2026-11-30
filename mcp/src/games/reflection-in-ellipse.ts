/*
 * run_game_logic actions and saved-position reader for Reflection In Ellipse.
 *
 * The real core is reflection-in-ellipse/reflection-in-ellipse-core.js, copied
 * into src/generated/cores/ at build time. It is a transcription of the
 * archived Java applet CTKEllipse: four rectangle corners give the semiaxes A
 * and B, a fifth handle T is kept on the ellipse, and the tangent at T is built
 * on a 1000-unit circle. For the foci F1, F2 on the long axis, every T on the
 * curve has |F1T| + |F2T| = 2a and the two focal radii meet the tangent in
 * equal acute angles. Reflecting F2 in the tangent gives R2, whose midpoint
 * and perpendicular foot is P2; |F1R2| = 2a and |OP2| = a. Every number below
 * is measured by the core, never taken from the article's prose.
 *
 * The live cut-the-knot page now embeds a GeoGebra picture; this port follows
 * the archived Java embed (the Show=1 copy, whose names, reflections and major
 * circle boxes start checked). The article's further remark that equal-angle
 * reflection is common to all conic sections was not tested here: only
 * ellipses were in scope. Theme-aware SVG, keyboard-draggable handles, five
 * Show buttons and a Reset that keeps the checkbox choices are presentation
 * additions; the original has no Reset. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Flags = Record<string, boolean>;
type State = { center: Pt; A: number; B: number; T: Pt; flags: Flags; moves: number; explored: boolean };
type Rect = { x: number; y: number; width: number; height: number };
type Tangent = { a: Pt; b: Pt; dir: Pt };
type Geometry = {
  center: Pt; A: number; B: number; major: number; minor: number; c: number; horizontal: boolean;
  ellipse: { center: Pt; A: number; B: number };
  F: Pt[];
  R: (Pt | null)[];
  P: (Pt | null)[];
  feet: (Pt | null)[];
  tangent: Tangent | null;
  circle: { center: Pt; radius: number };
  levels: Rect[];
  focalSum: number;
  focalConstant: number;
};
type Core = {
  WIDTH: number; HEIGHT: number; APPLET_HEIGHT: number; PANEL_HEIGHT: number; CENTER: Pt;
  INITIAL_A: number; INITIAL_B: number; T_ANGLE: number;
  HANDLES: string[]; FLAGS: string[]; SHOW_ONE: Flags; SHOW_NONE: Flags;
  LEVEL_KS: number[]; LEVEL_STEP: number; TANGENT_RADIUS: number; TANGENT_EPS: number;
  dist(a: Pt, b: Pt): number;
  finite(p: unknown): boolean;
  mid(a: Pt, b: Pt): Pt;
  roundInt(v: number): number;
  ellipseAt(theta: number, center: Pt, A: number, B: number): Pt;
  corners(s: State): Record<string, Pt>;
  projectOnEllipse(p: Pt, center: Pt, A: number, B: number): Pt | null;
  tangentAt(p: Pt, center: Pt, A: number, B: number): Tangent | null;
  reflectInLine(p: Pt, a: Pt, b: Pt): Pt | null;
  footOnLine(p: Pt, a: Pt, b: Pt): Pt | null;
  foci(s: State): Pt[] | null;
  levelCurves(s: State): Rect[];
  geometry(s: State): Geometry | null;
  start(options?: Json): State;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

const core = (): Core => {
  // The generated map gains this key when build-index runs with the core listed
  // in CORE_GLOBALS; the cast keeps the module type-checkable before that build.
  const all = cores as unknown as Record<string, { ReflectionInEllipseCore: unknown }>;
  return all["reflection-in-ellipse"].ReflectionInEllipseCore as Core;
};

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => {
  if (!Number.isFinite(v)) return NaN;
  const x = Math.round(v * 1e6) / 1e6;
  return x === 0 ? 0 : x;
};
const sig = (v: number): number | null => Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const close = (a: number, b: number, tol = 1e-9): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;

const SOURCE_NOTE =
  "The live cut-the-knot page embeds GeoGebra now; this port follows the archived Java embed (the Show=1 copy, with names, reflections and major circle checked). The article's equal-angle claim for all conic sections was not tested here: only ellipses were in scope. The SVG styling, keyboard handles, five Show buttons and Reset are presentation additions, not applet behaviour; the original has no Reset.";
const FOCAL_NOTE =
  "The foci lie c = sqrt(a^2 - b^2) from the centre along the long axis (on the y-axis when |B| > |A|), and the ellipse is the level curve f(M) = |F1M| + |F2M| = 2a. The core's major circle is centred at the ellipse centre with radius a: it encloses the ellipse and touches it at the ends of the long axis.";
const TANGENT_NOTE =
  "The applet builds its tangent by scaling T onto a circle of radius 1000 and using a second point there, with a one-unit tolerance, then scaling back. The two acute angles between the focal radii and this tangent agree, and a walk along the tangent gives a larger focal sum at every point except T: the tangent meets the ellipse only at T.";
const REFLECTION_NOTE =
  "P2 is both the midpoint of F2R2 and the foot of the perpendicular from F2 to the tangent. Because |F2T| = |R2T|, the broken path F1-T-R2 has length |F1T| + |F2T| = 2a, so R2 lies on the circle of radius 2a about F1; the pedal points P1, P2 lie on the major circle of radius a about the centre.";
const LEVEL_NOTE =
  "The level-curves box draws twelve rounded rectangles for ellipses with semimajor a + 6k, k = -2, -1, 1, ..., 10, sharing the foci. Java rounds their corners to whole pixels, and round(NaN) is zero, so a level with semimajor below c can appear flat; such rows are reported but not tested for the focal-sum identity. The conic-section remark in the article is beyond this test: only ellipses were checked.";
const DRAG_NOTE =
  "Dragging a rectangle corner runs the core's MaintainRect/EllipseUpdated logic: it changes A and B and re-projects T onto the new ellipse, so the focal sum is again 2a. The original picture has no Reset; this port's reset restores the opening rectangle and T while keeping the checkbox choices.";

function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  if (typeof v !== "number" && typeof v !== "string") {
    throw new Error(`argument "${key}" must be a number, got ${JSON.stringify(v)}`);
  }
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** A point as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function requirePoint(args: Json, key: string): Pt {
  if (args[key] === undefined || args[key] === null) throw new Error(`missing required argument "${key}"`);
  return pointArg(args, key, { x: NaN, y: NaN });
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** The five Show boxes the page saves, all strictly boolean. */
function flagsArg(args: Json, C: Core): Flags {
  const v = args.flags;
  if (v === undefined || v === null) return { ...C.SHOW_ONE };
  if (!isPlain(v)) throw new Error('argument "flags" must be an object of booleans');
  const out: Flags = { ...C.SHOW_ONE };
  const known: string[] = C.FLAGS;
  for (const [key, value] of Object.entries(v)) {
    if (!known.includes(key)) throw new Error(`unknown flag "${key}"`);
    if (typeof value !== "boolean") throw new Error(`argument "flags.${key}" must be a boolean`);
    out[key] = value;
  }
  return out;
}

/** A nonzero semiaxis, kept in a sane board range. */
function axisArg(args: Json, key: string, fallback: number): number {
  const n = numArg(args, key, fallback);
  if (n === 0 || Math.abs(n) > 1000) {
    throw new Error(`argument "${key}" must be a nonzero semiaxis with |${key}| <= 1000, got ${n}`);
  }
  return n;
}

/** A real core state; omitted fields keep the applet's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points, axes, flags and counters");
  const base = C.start();
  const s = C.start({
    center: pointArg(args, "center", base.center),
    A: axisArg(args, "A", base.A),
    B: axisArg(args, "B", base.B),
    T: pointArg(args, "T", base.T),
    ...flagsArg(args, C),
  });
  const moves = Math.trunc(numArg(args, "moves", 0));
  if (moves < 0) throw new Error('argument "moves" must be a nonnegative integer');
  s.moves = moves;
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** Place T on the ellipse at a parameter angle in degrees, as the applet does. */
function stateAtAngle(C: Core, args: Json): { s: State; angleDeg: number } {
  const s = readState(C, args);
  const angleDeg = numArg(args, "angleDeg", C.T_ANGLE * 180 / Math.PI);
  s.T = C.ellipseAt(angleDeg * Math.PI / 180, s.center, s.A, s.B);
  return { s, angleDeg };
}

function geometryOf(C: Core, s: State): Geometry {
  const g = C.geometry(s);
  if (!g) throw new Error("the ellipse is degenerate: check A, B and the centre");
  return g;
}

function tangentGeometry(C: Core, g: Geometry): Tangent {
  if (!g.tangent || !g.R[0] || !g.R[1] || !g.P[0] || !g.P[1] || !g.feet[0] || !g.feet[1]) {
    throw new Error("T is not on the ellipse within the applet's tangent tolerance: pass angleDeg or a point on the curve");
  }
  return g.tangent;
}

/** The acute angle a focal radius makes with the tangent, in degrees. */
function acuteDeg(v: Pt, p: Pt, q: Pt): number {
  const u = { x: p.x - v.x, y: p.y - v.y };
  const w = { x: q.x - v.x, y: q.y - v.y };
  const den = Math.hypot(u.x, u.y) * Math.hypot(w.x, w.y);
  if (!den) return NaN;
  const cos = Math.max(-1, Math.min(1, (u.x * w.x + u.y * w.y) / den));
  const t = Math.acos(cos);
  return Math.min(t, Math.PI - t) * 180 / Math.PI;
}

/** Walk along the tangent and measure how far its focal sums exceed 2a. */
function tangentExcess(C: Core, s: State, g: Geometry, tangent: Tangent, offsets: number[]) {
  const len = C.dist(s.T, tangent.b);
  const ux = (tangent.b.x - s.T.x) / len;
  const uy = (tangent.b.y - s.T.y) / len;
  const samples = offsets.map((offset) => {
    const m = { x: s.T.x + offset * ux, y: s.T.y + offset * uy };
    const sum = C.dist(g.F[0], m) + C.dist(g.F[1], m);
    return { offset: r6(offset), point: pt(m), focalSum: r6(sum), excess: sig(sum - g.focalConstant) };
  });
  const valid = samples.map((row) => row.excess).filter((e): e is number => e !== null);
  const minimumExcess = valid.length ? Math.min(...valid) : null;
  return { samples, minimumExcess, touchesOnlyAtT: minimumExcess !== null && minimumExcess > 0 };
}

function offsetsArg(args: Json): number[] {
  const v = args.offsets;
  if (v === undefined || v === null) return [-300, -100, -30, -5, 5, 30, 100, 300];
  if (!Array.isArray(v) || v.length === 0 || v.length > 20) {
    throw new Error('argument "offsets" must be an array of 1 to 20 nonzero numbers');
  }
  return v.map((x, i) => {
    if (typeof x !== "number" && typeof x !== "string") throw new Error(`offsets[${i}] is not a number`);
    const n = Number(x);
    if (!Number.isFinite(n) || n === 0) throw new Error(`offsets[${i}] must be a finite nonzero number`);
    return n;
  });
}

function samplesArg(args: Json, key: string, fallback: number, min: number, max: number): number {
  const n = Math.trunc(numArg(args, key, fallback));
  if (n < min || n > max) throw new Error(`argument "${key}" must be between ${min} and ${max}, got ${n}`);
  return n;
}

/** A concise core reading of one saved or constructed picture. */
function reading(C: Core, s: State) {
  const g = geometryOf(C, s);
  const f1t = C.dist(g.F[0], s.T);
  const f2t = C.dist(g.F[1], s.T);
  const tangent = g.tangent;
  const angles = tangent ? [acuteDeg(s.T, g.F[0], tangent.b), acuteDeg(s.T, g.F[1], tangent.b)] : null;
  const angleDifference = angles ? Math.abs(angles[0] - angles[1]) : null;
  const touch = tangent ? tangentExcess(C, s, g, tangent, [-100, -30, -5, 5, 30, 100]) : null;
  const midpointError = g.P.length === 2 && g.R[0] && g.R[1]
    ? Math.max(...g.P.map((p, i) => p ? C.dist(C.mid(g.F[i], g.R[i]!), p) : NaN)) : NaN;
  const footError = g.P.length === 2 && g.feet[0] && g.feet[1]
    ? Math.max(...g.P.map((p, i) => p && g.feet[i] ? C.dist(p, g.feet[i]!) : NaN)) : NaN;
  const f1r2 = g.R[1] ? C.dist(g.F[0], g.R[1]) : NaN;
  const f1tTr2 = g.R[1] ? f1t + C.dist(s.T, g.R[1]) : NaN;
  const rCircleError = Math.abs(f1r2 - g.focalConstant);
  const pedalError = g.P.length === 2
    ? Math.max(...g.P.map((p) => p ? Math.abs(C.dist(g.circle.center, p) - g.circle.radius) : NaN)) : NaN;
  const first = g.levels[0] ?? null;
  const last = g.levels[g.levels.length - 1] ?? null;
  return {
    ellipse: {
      center: pt(s.center), A: r6(s.A), B: r6(s.B), T: pt(s.T),
      major: r6(g.major), minor: r6(g.minor), c: r6(g.c), horizontal: g.horizontal,
      foci: g.F.map((f) => pt(f)),
    },
    focal: {
      F1T: r6(f1t), F2T: r6(f2t), sum: r6(g.focalSum), constant2a: r6(g.focalConstant),
      sumMinus2a: sig(g.focalSum - g.focalConstant),
      majorCircle: {
        center: pt(g.circle.center), radius: r6(g.circle.radius),
        radiusEqualsA: close(g.circle.radius, g.major),
        TMinusRadius: sig(C.dist(s.center, s.T) - g.circle.radius),
      },
    },
    tangent: tangent ? {
      throughT: close(tangent.a.x, s.T.x) && close(tangent.a.y, s.T.y),
      secondPoint: pt(tangent.b), direction: pt(tangent.dir),
      acuteAnglesDeg: [r6(angles![0]), r6(angles![1])],
      angleDifferenceDeg: sig(angleDifference!),
      anglesEqual: angleDifference !== null && angleDifference < 1e-8,
      touch: {
        offsets: touch!.samples.map((row) => row.offset),
        focalSumExcess: touch!.samples.map((row) => row.excess),
        minimumExcess: touch!.minimumExcess,
        touchesOnlyAtT: touch!.touchesOnlyAtT,
      },
    } : null,
    reflections: g.R[0] && g.R[1] && g.P[0] && g.P[1] && g.feet[0] && g.feet[1] ? {
      R: [pt(g.R[0]), pt(g.R[1])], P: [pt(g.P[0]), pt(g.P[1])], feet: [pt(g.feet[0]), pt(g.feet[1])],
      midpointError: sig(midpointError), footError: sig(footError),
      F1R2: r6(f1r2), F1TplusTR2: r6(f1tTr2), rCircleRadius: r6(g.focalConstant),
      rCircleError: sig(rCircleError), pedalCircleError: sig(pedalError),
    } : null,
    levelCurves: {
      count: g.levels.length, ks: [...C.LEVEL_KS], step: C.LEVEL_STEP,
      first: first, last: last,
    },
    moves: s.moves, explored: s.explored, result: C.result(s),
  };
}

/** The picture's shape after a corner drag, with its focal sum re-measured. */
function shape(C: Core, s: State) {
  const g = geometryOf(C, s);
  return {
    center: pt(s.center), A: r6(s.A), B: r6(s.B), T: pt(s.T),
    corners: Object.fromEntries(Object.entries(C.corners(s)).map(([name, p]) => [name, pt(p)])),
    focalSum: r6(g.focalSum), constant2a: r6(g.focalConstant),
    sumMinus2a: sig(g.focalSum - g.focalConstant),
    moves: s.moves, explored: s.explored, result: C.result(s),
  };
}

export function actions(): GameActions {
  return {
    focal_sum: {
      describe:
        "Put T on the ellipse at parameter 'angleDeg' (default -135°, the applet's opening angle) with semiaxes A and B, then measure the foci c = sqrt(a^2 - b^2), the focal sum |F1T| + |F2T|, and the major circle of radius a about the centre. With 'samples' (default 12) it walks equally spaced angles from angleDeg and reports every focal sum: each is 2a, and the circle radius equals a. The foci stand on the long axis; when |B| > |A| they stand on the y-axis.",
      args: '{"A":125,"B":53,"angleDeg":-135,"samples":12}',
      run: (args) => {
        const C = core();
        const { s, angleDeg } = stateAtAngle(C, args);
        const samples = samplesArg(args, "samples", 12, 1, 72);
        const rows = [];
        for (let i = 0; i < samples; i++) {
          const deg = angleDeg + i * 360 / samples;
          const t = C.ellipseAt(deg * Math.PI / 180, s.center, s.A, s.B);
          const q = { ...s, T: t };
          const g = geometryOf(C, q);
          rows.push({
            angleDeg: r6(deg), T: pt(t), F1T: r6(C.dist(g.F[0], t)), F2T: r6(C.dist(g.F[1], t)),
            focalSum: r6(g.focalSum), constant2a: r6(g.focalConstant),
            error: sig(g.focalSum - g.focalConstant),
          });
        }
        const g = geometryOf(C, s);
        return {
          ellipse: { center: pt(s.center), A: r6(s.A), B: r6(s.B), major: r6(g.major), minor: r6(g.minor), c: r6(g.c), horizontal: g.horizontal },
          foci: g.F.map((f) => pt(f)),
          majorCircle: { center: pt(g.circle.center), radius: r6(g.circle.radius), radiusEqualsA: close(g.circle.radius, g.major) },
          samples: rows,
          everySumEquals2a: rows.every((row) => row.error !== null && Math.abs(row.error) < 1e-8),
          note: `${FOCAL_NOTE} ${SOURCE_NOTE}`,
        };
      },
    },

    tangent_angles: {
      describe:
        "Build the tangent at T with the applet's 1000-unit circle construction and measure the acute angles the two focal radii make with it; they are equal. Then walk along the tangent at 'offsets' signed distances from T (default -300, -100, -30, -5, 5, 30, 100, 300) and measure f(M) = |F1M| + |F2M|: every sampled point has a larger focal sum than 2a, so the line touches the ellipse only at T. The default T is at -135° on a 125 by 53 ellipse.",
      args: '{"A":125,"B":53,"angleDeg":-135}',
      run: (args) => {
        const C = core();
        const { s } = stateAtAngle(C, args);
        const g = geometryOf(C, s);
        const tangent = tangentGeometry(C, g);
        const offsets = offsetsArg(args);
        const a0 = acuteDeg(s.T, g.F[0], tangent.b);
        const a1 = acuteDeg(s.T, g.F[1], tangent.b);
        const walk = tangentExcess(C, s, g, tangent, offsets);
        return {
          T: pt(s.T),
          tangent: { throughT: close(tangent.a.x, s.T.x) && close(tangent.a.y, s.T.y), secondPoint: pt(tangent.b), direction: pt(tangent.dir), circleRadius: C.TANGENT_RADIUS, tolerance: C.TANGENT_EPS },
          anglesDeg: { F1: r6(a0), F2: r6(a1), difference: sig(Math.abs(a0 - a1)), equal: Math.abs(a0 - a1) < 1e-8 },
          focalConstant2a: r6(g.focalConstant),
          walk: { samples: walk.samples, minimumExcess: walk.minimumExcess, touchesOnlyAtT: walk.touchesOnlyAtT },
          note: `${TANGENT_NOTE} ${SOURCE_NOTE}`,
        };
      },
    },

    reflection_circles: {
      describe:
        "Reflect both foci in the tangent at T using the core, then check that P2 is the midpoint of F2R2 and the foot of the perpendicular from F2 to the tangent. The broken path F1-T-R2 measures 2a, so R2 lies on a circle of radius 2a about F1, while P1 and P2 lie on the major circle of radius a about the centre; the reading reports both radii and their residuals. T defaults to -135° on a 125 by 53 ellipse.",
      args: '{"A":125,"B":53,"angleDeg":-135}',
      run: (args) => {
        const C = core();
        const { s } = stateAtAngle(C, args);
        const g = geometryOf(C, s);
        tangentGeometry(C, g);
        return {
          ...reading(C, s),
          note: `${REFLECTION_NOTE} ${SOURCE_NOTE}`,
        };
      },
    },

    confocal_levels: {
      describe:
        "Read the applet's twelve level ellipses from the core: their semimajor axes are a + 6k for k = -2, -1, 1, ..., 10, and each shares the current foci. For each rounded rectangle the action samples 'steps' points (default 12) on the ellipse it describes and checks the focal sum against twice its long semiaxis; rows whose rounded semiminor is zero or below c are reported as unchecked. This only tests ellipses: the article's remark about all conic sections was not tested.",
      args: '{"A":125,"B":53,"steps":12}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = geometryOf(C, s);
        const steps = samplesArg(args, "steps", 12, 3, 72);
        const rows = g.levels.map((rect, i) => {
          const k = C.LEVEL_KS[i];
          const targetMajor = g.major + C.LEVEL_STEP * k;
          const h = rect.width / 2;
          const v = rect.height / 2;
          let worst: number | null = null;
          if (h > 0 && v > 0 && Number.isFinite(h) && Number.isFinite(v) && h >= g.c) {
            const centre = { x: rect.x + h, y: rect.y + v };
            worst = 0;
            for (let j = 0; j < steps; j++) {
              const q = C.ellipseAt(j * 2 * Math.PI / steps, centre, h, v);
              worst = Math.max(worst, Math.abs(C.dist(g.F[0], q) + C.dist(g.F[1], q) - 2 * Math.max(h, v)));
            }
          }
          return {
            k, targetMajor: r6(targetMajor), rectangle: rect,
            measuredHalfWidth: r6(h), measuredHalfHeight: r6(v),
            checked: worst !== null, confocalError: worst === null ? null : sig(worst),
            confocal: worst === null ? null : worst < 4.5,
          };
        });
        const tested = rows.filter((row) => row.checked);
        return {
          count: g.levels.length, ks: [...C.LEVEL_KS], step: C.LEVEL_STEP,
          c: r6(g.c), samplesPerCurve: steps,
          rows, tested: tested.length,
          allTestedAreConfocal: tested.length > 0 && tested.every((row) => row.confocal === true),
          semiaxesIncrease: rows.every((row, i) => i === 0 || row.targetMajor > rows[i - 1].targetMajor),
          note: `${LEVEL_NOTE} ${SOURCE_NOTE}`,
        };
      },
    },

    drag_corner: {
      describe:
        "Start from the saved picture (or the opening one) and ask the core to drag one rectangle corner to 'point', with 'corner' one of V0, V1, V2, V3. The core changes A and B and re-projects T onto the new ellipse, so the focal sum is 2a again; an unknown handle or a degenerate zero-axis drag is rejected. A change marks this demonstration explored and finishes it with result 'done' — there is no winner.",
      args: '{"A":121,"B":53,"T":{"x":163.060354,"y":177.13759},"moves":1,"explored":true,"corner":"V0","point":{"x":140,"y":260}}',
      run: (args) => {
        const C = core();
        const before = readState(C, args);
        const known = C.HANDLES.slice(0, 4);
        const corner = args.corner;
        if (typeof corner !== "string" || !known.includes(corner)) {
          throw new Error(`argument "corner" must be one of ${known.join(", ")}`);
        }
        const point = requirePoint(args, "point");
        const after = C.move(before, { type: "handle", name: corner, point });
        if (!after) throw new Error(`the core refused to move ${corner} to that point (a zero semiaxis is not allowed)`);
        return {
          handle: corner, requestedPoint: pt(point),
          before: shape(C, before), after: shape(C, after),
          accepted: true,
          note: `${DRAG_NOTE} ${SOURCE_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Reflection In Ellipse state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saves: centre, two semiaxes, T, the five Show boxes,
    // the counter and the explored flag.
    center: pt(s.center), A: r6(s.A), B: r6(s.B), T: pt(s.T),
    flags: { ...s.flags },
    moves: s.moves, explored: s.explored,
    reading: {
      ...reading(C, s),
      note: `Track.state saves the centre, A, B, T, the five Show flags, the move count and the explored flag; the core rebuilds the foci, tangent, reflections, major circle and level curves from them. ${FOCAL_NOTE} ${TANGENT_NOTE} ${REFLECTION_NOTE} ${SOURCE_NOTE}`,
    },
  };
}
