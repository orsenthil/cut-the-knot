/*
 * run_game_logic actions and saved-position reader for Mirror Sphere.
 *
 * An observer stands inside a spherical mirror: one dot is the eye on the
 * vertical diameter, the other is the spot on the sphere being stared at. The
 * real core (mirror-sphere/mirror-sphere-core.js, copied into
 * src/generated/cores/ at build time) replays the applet's DrawReflection:
 * rotate the current surface point about the centre through the signed angle
 * to the previous point, take the joining chord's second meeting with the
 * circle, and stop when a segment crosses the eye's body line. That is the
 * answer to the page's question "a reflection, but of what?": for some (not
 * all) choices the sight line comes back to the observer's own body.
 *
 * Every number below is measured by that core. Coordinates are board units of
 * the applet's 400 x 250 canvas, y downward, and `angle` is the polar angle of
 * the gaze spot in radians (0 = rightmost point of the circle, pi/2 = top).
 * The example arguments use the position the live page saved in
 * porting/live-fixtures/mirror-sphere.json. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { angle: number; t: number; up: Pt; head: Pt; maxIt: number; showRadii: boolean };
type Trace = {
  center: Pt; head: Pt; up: Pt;
  segments: { from: Pt; to: Pt }[];
  radii: { from: Pt; to: Pt }[];
  path: Pt[];
  hit: Pt | null; hitAt: number | null;
  bounces: number; stoppedByLimit: boolean; degenerate: boolean;
};
interface Core {
  geometry(): { radius: number; maxIt: number; maxItLimit: number };
  start(o?: Partial<Pick<State, "angle" | "t" | "maxIt" | "showRadii">>): State;
  setAngle(s: State, angle: number): State;
  trace(s: State): Trace;
  describe(f: Trace): string;
}

const core = (): Core => cores["mirror-sphere"].MirrorSphereCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const rp = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** The eye-height parameter the page's slider allows (setHeight's clamp). */
const T_LO = -0.25;
const T_HI = 1.25;

/** The position saved by the live page (porting/live-fixtures/mirror-sphere.json). */
const FIXTURE = { angle: 1.3727304536582725, t: 0.3, maxIt: 500 };

/** A few gaze spots that show all three outcomes: hit, NaN and MaxIt cutoff. */
const SCAN_DEFAULT = [
  0.19198621771937624, 0.3839724354387525, 0.6981317007977318,
  1.3962634015954636, 1.5707963267948966,
];

/** A strictly finite number, with a clear message for bad arguments. */
function finite(v: unknown, label: string): number {
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** An optional finite number inside [lo, hi], falling back when omitted. */
function readNum(raw: unknown, label: string, fallback: number, lo?: number, hi?: number): number {
  if (raw === undefined || raw === null) return fallback;
  const n = finite(raw, `argument "${label}"`);
  if (lo !== undefined && n < lo) throw new Error(`argument "${label}" must be at least ${lo}, got ${n}`);
  if (hi !== undefined && n > hi) throw new Error(`argument "${label}" must be at most ${hi}, got ${n}`);
  return n;
}

/** Start the real core from validated (angle, t, maxIt), as the page does. */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object with angle, t and maxIt");
  const limits = C.geometry();
  const maxIt = readNum(args.maxIt, "maxIt", FIXTURE.maxIt, 1, limits.maxItLimit);
  if (!Number.isInteger(maxIt)) {
    throw new Error(`argument "maxIt" must be an integer from 1 to ${limits.maxItLimit}`);
  }
  return C.start({
    angle: readNum(args.angle, "angle", FIXTURE.angle),
    t: readNum(args.t, "t", FIXTURE.t, T_LO, T_HI),
    maxIt,
  });
}

/** The core's whole reading of one picture, shared by the actions and position(). */
function reading(C: Core, s: State): Json {
  const f = C.trace(s);
  // The bytecode increments its counter before drawing, so MaxIt = 1 draws no
  // reflection: count the segments actually drawn for the player's message.
  const drawn = Math.max(0, f.segments.length - 1);
  return {
    gazeAngle: s.angle,
    eyeFractionT: s.t,
    maxIt: s.maxIt,
    gazeSpot: rp(s.up),
    eye: rp(s.head),
    reflectionsDrawn: drawn,
    appletBounceCount: f.bounces,
    reachesBody: !!f.hit,
    hitAtReflection: f.hitAt,
    hitPoint: rp(f.hit),
    stoppedByMaxIt: f.stoppedByLimit,
    degenerateNaN: f.degenerate,
    center: rp(f.center),
    describe: C.describe(f),
  };
}

export function actions(): GameActions {
  return {
    trace_reflection: {
      describe:
        "An eye sits at fraction `t` of the vertical diameter from its top (0) to its bottom (1) inside a spherical mirror, staring at the sphere at polar angle `angle` in radians (0 = rightmost, pi/2 = top), with the applet's `maxIt` cutoff. The core replays DrawReflection — rotate each surface point about the centre through the signed angle to the previous point, take the chord's second meeting with the circle, and stop when a segment crosses the body line — and reports the red path, whether it becomes a reflection of yourself, and the applet's quirks: a determinant below 1 gives NaN, and MaxIt can cut a path off before it arrives.",
      args: JSON.stringify(FIXTURE),
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        const f = C.trace(s);
        return {
          ...r,
          note: f.degenerate
            ? "Two points lined up exactly: the line-intersection determinant fell below 1 and returned NaN, so this chord has no next spot. Move the gaze point a little."
            : f.hit
              ? `The sight line reaches the observer's body after ${f.hitAt} reflections: this is a reflection of yourself.`
              : f.stoppedByLimit
                ? `The path is still bouncing when MaxIt cuts it off after ${r.reflectionsDrawn} drawn reflections, so the body is not reached within ${s.maxIt} steps.`
                : "The red path neither hits the body nor runs out MaxIt within this trace.",
        };
      },
    },

    spot_scan: {
      describe:
        "At a fixed eye height `t` and `maxIt`, trace several gaze spots (`angles`, an array of 1 to 24 polar angles in radians; the live page's saved height and MaxIt are used when omitted) and report for each whether the path returns to the body, degenerates with NaN, or is cut off by MaxIt. This shows that the page's answer 'a reflection of yourself' holds only for some spots: the same spherical mirror sends the sight line back to the eye at certain gaze angles and not at others.",
      args: JSON.stringify({ t: 0.5, maxIt: 500, angles: SCAN_DEFAULT }),
      run: (args) => {
        const C = core();
        const base = buildState(C, args);
        let angles: number[];
        if (!isPlain(args) || args.angles === undefined || args.angles === null) {
          angles = SCAN_DEFAULT.slice();
        } else {
          if (!Array.isArray(args.angles) || args.angles.length < 1 || args.angles.length > 24) {
            throw new Error('argument "angles" must be an array of 1 to 24 angles in radians');
          }
          angles = args.angles.map((v, i) => finite(v, `angles[${i}]`));
        }
        const scans = angles.map((angle) => {
          const s = C.setAngle(base, angle);
          const r = reading(C, s);
          return {
            angle: r6(angle),
            angleDegrees: r6((angle * 180) / Math.PI),
            reachesBody: r.reachesBody,
            hitAtReflection: r.hitAtReflection,
            hitPoint: r.hitPoint,
            reflectionsDrawn: r.reflectionsDrawn,
            stoppedByMaxIt: r.stoppedByMaxIt,
            degenerateNaN: r.degenerateNaN,
            describe: r.describe,
          };
        });
        const hits = scans.filter((x) => x.reachesBody);
        const degenerate = scans.filter((x) => x.degenerateNaN);
        const cutOff = scans.filter((x) => !x.reachesBody && !x.degenerateNaN && x.stoppedByMaxIt);
        return {
          t: base.t,
          eye: rp(base.head),
          maxIt: base.maxIt,
          scans,
          returnsToBodyCount: hits.length,
          degenerateCount: degenerate.length,
          cutOffByMaxItCount: cutOff.length,
          hitAnglesDegrees: hits.map((x) => x.angleDegrees),
          note: `Of ${scans.length} gaze spots, ${hits.length} ${hits.length === 1 ? "sends" : "send"} the red path back to the eye, `
            + `${degenerate.length} ${degenerate.length === 1 ? "degenerates" : "degenerate"} into NaN from the applet's determinant test, and `
            + `${cutOff.length} ${cutOff.length === 1 ? "is" : "are"} still bouncing when MaxIt stops them. `
            + "Only the first kind is a reflection of yourself, and raising MaxIt does not make the others arrive.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Mirror Sphere state version ${stateVersion}`);
  const C = core();
  const src: Json = isPlain(state) ? state : {};
  let s: State;
  let readable = true;
  try {
    s = buildState(C, src);
  } catch {
    s = C.start({});
    readable = false;
  }
  const f = C.trace(s);
  const savedUp = isPlain(src.up) ? { x: Number(src.up.x), y: Number(src.up.y) } : null;
  const savedHead = isPlain(src.head) ? { x: Number(src.head.x), y: Number(src.head.y) } : null;
  const matches = (p: { x: number; y: number } | null, q: Pt): boolean | null =>
    p && Number.isFinite(p.x) && Number.isFinite(p.y) ? Math.hypot(p.x - q.x, p.y - q.y) < 1e-6 : null;
  const savedUpMatches = matches(savedUp, s.up);
  const savedHeadMatches = matches(savedHead, s.head);

  const note = !readable
    ? "Some saved fields could not be read, so the core was started from its opening picture and the reading below comes from that."
    : f.degenerate
      ? "The saved gaze spot lines the chord construction up exactly: the line-intersection determinant falls below 1, the next point is NaN, and the red path has no next spot."
      : f.hit
        ? `Track.state saved the eye height and gaze angle; the core's red path reaches the body after ${f.hitAt} reflections, a reflection of yourself.`
        : f.stoppedByLimit
          ? `Track.state saved the eye height, gaze angle and MaxIt; the core's path is still bouncing when MaxIt cuts it off after ${Math.max(0, f.segments.length - 1)} drawn reflections, so no reflection of yourself is reached within the limit.`
          : "The core's red path neither reaches the body nor runs out MaxIt at this saved position.";

  return {
    ...src,
    stateVersion,
    savedReadable: readable,
    savedUpMatches,
    savedHeadMatches,
    radius: r6(C.geometry().radius),
    reading: reading(C, s),
    note: note + " This is an illustration with no win or loss, so the tracker only records that it was explored.",
  };
}
