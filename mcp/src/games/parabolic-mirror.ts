/*
 * run_game_logic actions and saved-position reader for Parabolic Mirror.
 *
 * The real core is parabolic-mirror/parabolic-mirror-core.js, copied into
 * src/generated/cores/ at build time. It draws a fixed dish
 * y = H - A - x^2/(4A) with A = 50 on a 400 x 300 board, so the vertex is
 * (200, 250) and the geometric focus is (200, 200). The page starts the light
 * source at that true focus, where the law of reflection sends every ray
 * straight up, parallel to the axis; a ray arriving straight down instead
 * reflects through the focus (the telescope direction). The Java applet drew
 * its red dot at (200, 50), the rim height, from which rays fan out at an
 * angle; the page's "Original spot" button restores that misplaced dot.
 * Every number below is measured by the core itself, never hard-coded.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Vec = { x: number; y: number };
type Ray = { from: Pt; to: Pt };
type Rays = { incident: Ray[]; outgoing: Ray[]; central: Ray | null };
type State = {
  W: number;
  H: number;
  A: number;
  Dt: number;
  Dh: number;
  N: number;
  t: number;
  source: Pt;
  moves: number;
  explored: boolean;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  A: number;
  DT: number;
  DH: number;
  N_MIN: number;
  N_MAX: number;
  N_START: number;
  TT_START: number;
  DN_FLOOR: number;
  EDGE: number;
  start(options?: Json): State;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  atFocus(state: State): boolean;
  parabola(state: State, x: number): number;
  yAt(state: State, x: number): number;
  halfWidth(state: State): number;
  focus(state: State): Pt;
  originalSource(state: State): Pt;
  spacing(state: State): number;
  curve(state: State): Pt[];
  rays(state: State): Rays;
  reflection(state: State, t: number, sourcePoint?: Pt): Vec;
  offAxis(state: State, t: number, sourcePoint?: Pt): number;
  axisCrossing(state: State, t: number): number;
  focusMathY(state: State): number;
  clampSource(state: State, p: Pt): Pt;
  clampOffset(state: State, t: number): number;
  hitPoint(state: State): Pt;
};

const core = (): Core => cores["parabolic-mirror"].ParabolicMirrorCore as unknown as Core;

/* Keep full precision until printing: round only what the tutor is shown. */
const r6 = (v: number): number | null =>
  Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null;
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: r6(p.x) as number, y: r6(p.y) as number }
    : null;
const vec = (v: Vec): Vec => ({ x: r6(v.x) as number, y: r6(v.y) as number });
const deg = (radians: number): number | null => r6((radians * 180) / Math.PI);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const DEFAULT_OFFSETS = [-120, -60, -40, 0, 40, 60, 120];
const COMPARE_OFFSETS = [40, 120];
const DIRECTION_TOLERANCE = 1e-9;

const FOCUS_NOTE =
  "The dish is y = H - A - x^2/(4A), whose focus is one focal length A above the vertex. The core reflects the vector from the source to the dish point in the tangent of slope x/(2A). With the source at the focus the sideways component of the reflected vector cancels exactly at every offset; offAxisDegrees is the angle away from straight up, so all zeros confirm a parallel beam.";
const REVERSE_NOTE =
  "Run the same law of reflection backwards: a ray arriving straight down (parallel to the axis) is reflected towards the focus. The core follows each reflected ray to where it crosses the axis and reports its distance from the focus in mathematical coordinates (y upward); a residual below tolerance confirms the page's telescope claim.";
const ORIGINAL_NOTE =
  "The Java applet's red dot was at H/2 - 2A, the height of the dish's rim, not at the parabola's focus H - 2A. Those differ by H/2 - A, which is 150 board units by default. The core measures how far rays from that old spot tilt away from the axis at each offset, compared with rays from the true focus.";

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A point argument as { x, y } or [x, y]; board y grows downwards. */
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

/** Offsets from the axis at which to probe the dish, clamped to its drawn half-width. */
function offsetsArg(args: Json, fallback: number[]): number[] {
  const v = args.offsets;
  if (v === undefined || v === null) return fallback.slice();
  if (!Array.isArray(v) || v.length === 0) {
    throw new Error('argument "offsets" must be a non-empty array of sideways offsets');
  }
  return v.map((x, i) => {
    const n = Number(x);
    if (!Number.isFinite(n)) throw new Error(`offsets[${i}] is not a number`);
    return n;
  });
}

/** The real core state; omitted fields keep the page's opening settings. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be a plain object");
  const W = numArg(args, "W", numArg(args, "width", C.WIDTH));
  const H = numArg(args, "H", numArg(args, "height", C.HEIGHT));
  const A = numArg(args, "A", C.A);
  const Dt = numArg(args, "Dt", C.DT);
  const Dh = numArg(args, "Dh", C.DH);
  const N = numArg(args, "N", C.N_START);
  if (!(W > 0) || !(H > 0)) throw new Error("board width W and height H must be positive");
  if (!(A > 0) || !(Dt > 0)) throw new Error("focal length A and curve step Dt must be positive");
  if (!Number.isInteger(N) || N < C.N_MIN || N > C.N_MAX) {
    throw new Error(`argument "N" must be an integer from ${C.N_MIN} to ${C.N_MAX}, got ${JSON.stringify(args.N)}`);
  }
  const source = args.source !== undefined && args.source !== null
    ? pointArg(args, "source", { x: W / 2, y: H - 2 * A - Dh })
    : null;
  const s = C.start({
    width: W,
    height: H,
    A,
    Dt,
    Dh,
    N,
    t: numArg(args, "t", C.TT_START),
    ...(source ? { source } : {}),
    originalSpot: args.originalSpot === true,
  });
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = args.explored === true;
  return s;
}

function moved(C: Core, s: State, m: Json): State {
  const next = C.move(s, m);
  if (!next) throw new Error(`the core rejected the move ${JSON.stringify(m)}`);
  return next;
}

/** The sampling and beam shape shared by the two reflection actions. */
function beam(C: Core, s: State, offsets: number[]) {
  return offsets.map((raw) => {
    const t = C.clampOffset(s, raw);
    const r = C.reflection(s, t);
    return {
      t: r6(t),
      hit: pt(C.hitPoint({ ...s, t })),
      outgoing: vec(r),
      offAxisDegrees: deg(C.offAxis(s, t)),
      sidewaysResidual: sig(r.x),
    };
  });
}

/** What the slider draws, straight from the core's ray loops. */
function rayCount(C: Core, s: State) {
  const g = C.rays(s);
  return {
    sliderN: s.N,
    spacing: r6(C.spacing(s)),
    incidentSegments: g.incident.length,
    outgoingSegments: g.outgoing.length,
    centralRayDrawn: g.central !== null,
  };
}

const SAVED_ARGS =
  '{"W":400,"H":300,"A":50,"Dt":2,"Dh":0,"N":5,"t":120,"source":{"x":200,"y":200}}';

export function actions(): GameActions {
  return {
    rays_from_focus: {
      describe:
        "Build the dish from the page's board settings (W, H, A, Dt, Dh, N, t and an optional source; omit them for the opening picture) and put the light source at the true focus with the core's focus move. For each sideways offset in the optional offsets array, reflect the ray from that source in the dish and report the outgoing vector and its angle away from the axis; all sideways residuals below tolerance show the reflected rays are parallel to the axis. The ray slider's spacing and segment counts are read from the core too.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = moved(C, readState(C, args), { type: "focus" });
        const samples = beam(C, s, offsetsArg(args, DEFAULT_OFFSETS));
        const worst = Math.max(...samples.map((p) => Math.abs(p.sidewaysResidual ?? 0)));
        const g = C.rays(s);
        return {
          source: pt(s.source),
          focus: pt(C.focus(s)),
          focusAt: "one focal length above the vertex",
          focalLength: r6(s.A),
          vertex: pt({ x: s.W / 2, y: C.yAt(s, 0) }),
          dishHalfWidth: r6(C.halfWidth(s)),
          rays: {
            ...rayCount(C, s),
            centralFrom: pt(g.central?.from),
            centralTo: pt(g.central?.to),
          },
          samples,
          maxSidewaysResidual: sig(worst),
          tolerance: DIRECTION_TOLERANCE,
          raysLeaveParallel: worst < DIRECTION_TOLERANCE,
          sourceAtFocus: C.atFocus(s),
          note: `${FOCUS_NOTE} ${REVERSE_NOTE}`,
        };
      },
    },

    reverse_rays_through_focus: {
      describe:
        "For the same dish and offsets, send rays straight down onto the mirror, as light arrives from a distant star, and use the core to find where each reflected ray crosses the axis. The crossing is compared with the focus: a residual below tolerance is the reflector working in reverse, the idea behind a dish telescope. Offsets outside the drawn dish are clamped to its half-width; bad board numbers, slider values or offsets are rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const target = C.focusMathY(s);
        const samples = offsetsArg(args, DEFAULT_OFFSETS).map((raw) => {
          const t = C.clampOffset(s, raw);
          const crossing = C.axisCrossing(s, t);
          return {
            t: r6(t),
            hit: pt(C.hitPoint({ ...s, t })),
            axisCrossingMathY: r6(crossing),
            errorFromFocus: sig(crossing - target),
          };
        });
        const worst = Math.max(...samples.map((p) => Math.abs(p.errorFromFocus ?? 0)));
        return {
          focus: pt(C.focus(s)),
          focusMathY: r6(target),
          samples,
          maxErrorFromFocus: sig(worst),
          tolerance: 1e-8,
          allRaysCrossFocus: worst < 1e-8,
          note: REVERSE_NOTE,
        };
      },
    },

    original_spot: {
      describe:
        "Compare the true focus with the red dot the old Java applet actually drew, using the core's focus and original moves. The optional offsets (default [40, 120]) are measured twice: once with the source at the focus and once at the old spot, reporting each outgoing vector and the angle away from straight up. The gap between the two source heights and the tilt from the misplaced dot show why the page's parallel-beam sentence needs the focus.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const focusState = moved(C, s, { type: "focus" });
        const originalState = moved(C, s, { type: "original" });
        const sourceAtFocus = C.focus(s);
        const oldSource = C.originalSource(s);
        const samples = offsetsArg(args, COMPARE_OFFSETS).map((raw) => {
          const t = C.clampOffset(s, raw);
          return {
            t: r6(t),
            fromFocus: {
              outgoing: vec(C.reflection(focusState, t)),
              offAxisDegrees: deg(C.offAxis(focusState, t)),
            },
            fromOriginalSpot: {
              outgoing: vec(C.reflection(originalState, t)),
              offAxisDegrees: deg(C.offAxis(originalState, t)),
            },
          };
        });
        const tilted = samples.some((p) => (p.fromOriginalSpot.offAxisDegrees ?? 0) > 1);
        return {
          focusSource: pt(sourceAtFocus),
          originalSource: pt(oldSource),
          rimHeight: r6(C.yAt(s, C.halfWidth(s))),
          originalAboveFocusBy: r6(sourceAtFocus.y - oldSource.y),
          samples,
          originalSpotTiltsTheBeam: tilted,
          focusStillParallel: samples.every((p) => Math.abs(p.fromFocus.offAxisDegrees ?? 0) < 1e-6),
          note: ORIGINAL_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Parabolic Mirror state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state);
  const g = C.rays(s);
  const curve = C.curve(s);
  const crossing = C.axisCrossing(s, s.t);
  const target = C.focusMathY(s);
  return {
    stateVersion,
    // The fields the page saves with Track.state.
    W: s.W,
    H: s.H,
    A: s.A,
    Dt: s.Dt,
    Dh: s.Dh,
    N: s.N,
    t: r6(s.t),
    source: pt(s.source),
    moves: s.moves,
    explored: s.explored,
    // What the same core says about that picture.
    reading: {
      board: { width: r6(s.W), height: r6(s.H) },
      focus: pt(C.focus(s)),
      originalSource: pt(C.originalSource(s)),
      sourceAtFocus: C.atFocus(s),
      vertex: pt({ x: s.W / 2, y: C.yAt(s, 0) }),
      dishHalfWidth: r6(C.halfWidth(s)),
      curveEnds: [pt(curve[0]), pt(curve[curve.length - 1])],
      curvePointsDrawn: curve.length,
      raySpacing: r6(C.spacing(s)),
      rays: {
        incidentSegments: g.incident.length,
        outgoingSegments: g.outgoing.length,
        centralRayDrawn: g.central !== null,
      },
      hit: pt(C.hitPoint(s)),
      outgoingAtHit: vec(C.reflection(s, s.t)),
      offAxisDegreesAtHit: deg(C.offAxis(s, s.t)),
      parallelIncomingCrossingMathY: r6(crossing),
      focusMathY: r6(target),
      parallelIncomingThroughFocus: Math.abs(crossing - target) < 1e-8,
      result: C.result(s),
      note:
        "Track.state saves the board size and focal length, the curve step and offset, the ray-slider count, the marked point's sideways offset, the source, the move count and the explored flag. The core rebuilds the sampled dish, the drawn rays and the reflection at the marked point, then follows a parallel incoming ray to see whether it crosses the axis at the focus. "
        + `${FOCUS_NOTE} ${REVERSE_NOTE} ${ORIGINAL_NOTE}`,
    },
  };
}
