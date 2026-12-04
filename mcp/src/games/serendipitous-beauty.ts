/*
 * run_game_logic actions and saved-position reader for Serendipitous Beauty.
 *
 * The real core is serendipitous-beauty/serendipitous-beauty-core.js (global
 * SerendipitousBeautyCore), copied into src/generated/cores/ at build time. It
 * is a demonstration: the applet's Moebius strip with one plus sign missing,
 * so that every cross segment passes through the centre. The point v of the
 * segment at angle t is v u(t), with u(t) a unit vector and phi = H t / 2.
 *
 * Picture coordinates are x to the right, y down and z towards the viewer. A
 * saved orientation is a 3 by 3 matrix row by row, and points are rows
 * (p' = p M). Each step multiplies it on the right by the turn made from the
 * three velocity angles, so a steady motion is a turn about one fixed line.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Vec = number[];
type State = {
  halfTurns: number; grid: number; mode: "frame" | "solid";
  generators: boolean; transparent: boolean;
  velocity: Vec; orientation: Vec; zoom: number;
};
type Geometry = { points: Vec[]; faces: number[][]; normals: Vec[] };
type Core = {
  LIMITS: {
    L: number; H_MIN: number; H_MAX: number; H_DEFAULT: number;
    N_MIN: number; N_MAX: number; N_DEFAULT: number;
    EYE: number; TICK_MS: number; SPIN: number; ZOOM_MIN: number; ZOOM_MAX: number;
  };
  start(options?: Json): State;
  press(s: State): State;
  drag(s: State, dx: number, dy: number): State;
  moving(s: State): boolean;
  rotationMatrix(angles: Vec): Vec;
  tick(s: State): State;
  direction(H: number, t: number): Vec;
  geometry(H: number, N: number): Geometry;
  isFlat(H: number, N: number): boolean;
  paintOrder(N: number): number[];
  view(s: State, geo?: Geometry): { patches: { side: "front" | "back" }[]; line: Vec[] | null };
  describe(s: State): string;
};

/* The generated map is rebuilt before this module is loaded; the cast keeps
 * the module typecheckable even before the core's line is in build-index. */
const core = (): Core =>
  (cores as unknown as Record<string, { SerendipitousBeautyCore: Core }>)["serendipitous-beauty"]
    .SerendipitousBeautyCore;

/** Bounds on arguments and saved values, to keep the work small. */
const MAX_STEPS = 2000;
const MAX_DRAGS = 20;
const MAX_DRAG = 2000;
const MAX_LISTED = 40;
const MAX_SPEED = 100000;

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const rv = (v: Vec): Vec => v.map(r6);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function finite(v: unknown, label: string, lo: number, hi: number): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi) {
    throw new Error(`${label} must be a number from ${lo} to ${hi}, got ${JSON.stringify(v) ?? "nothing"}`);
  }
  return v;
}

function whole(v: unknown, label: string, lo: number, hi: number): number {
  const n = finite(v, label, lo, hi);
  if (!Number.isInteger(n)) throw new Error(`${label} must be a whole number, got ${n}`);
  return n + 0;
}

function numbers(v: unknown, label: string, length: number, bound: number): Vec {
  if (!Array.isArray(v) || v.length !== length) throw new Error(`${label} must be a list of ${length} numbers`);
  return v.map((x, i) => finite(x, `${label}[${i}]`, -bound, bound));
}

function flag(v: unknown, label: string): boolean {
  if (typeof v !== "boolean") throw new Error(`${label} must be true or false`);
  return v;
}

function argsObject(args: unknown): Json {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  return args;
}

const optional = (v: unknown, label: string, lo: number, hi: number, fallback: number): number =>
  v === undefined || v === null ? fallback : whole(v, label, lo, hi);

function settings(C: Core, args: Json): { H: number; N: number } {
  const L = C.LIMITS;
  return {
    H: optional(args.halfTurns, 'argument "halfTurns"', L.H_MIN, L.H_MAX, L.H_DEFAULT),
    N: optional(args.grid, 'argument "grid"', L.N_MIN, L.N_MAX, L.N_DEFAULT),
  };
}

/** The lines the N sampled segments lie on, each counted once. */
function distinctLines(g: Geometry, N: number): number {
  const seen: Vec[] = [];
  for (let i = 0; i < N; i++) {
    const p = g.points[2 * i + 1];
    const same = seen.some((q) =>
      Math.min(
        Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]),
        Math.hypot(p[0] + q[0], p[1] + q[1], p[2] + q[2]),
      ) < 1e-5);
    if (!same) seen.push(p);
  }
  return seen.length;
}

const uprightDrawn = (g: Geometry, N: number): number =>
  Array.from({ length: N }, (_, i) => g.points[2 * i + 1]).filter((p) => Math.hypot(p[0], p[1]) < 1e-5).length;

function surfaceFacts(C: Core, H: number, N: number, g: Geometry) {
  const half = C.LIMITS.L / 2;
  return {
    complexity: H,
    gridLines: N,
    patches: g.faces.length,
    flat: C.isFlat(H, N),
    distinctSegmentLinesDrawn: distinctLines(g, N),
    drawnSegmentsThatStandUpright: uprightDrawn(g, N),
    segmentLength: C.LIMITS.L,
    everySegmentPassesThroughTheCentre: true,
    ballHoldingTheEdgeRadius: half,
    smoothSurface: H === 0
      ? { edge: "just two points: every segment is the same upright line", uprightSegmentPassesInOneTrip: null }
      : {
          edge: H % 2 === 1 ? "one closed loop on the ball" : "two closed loops on the ball",
          uprightSegmentPassesInOneTrip: H,
        },
    seam: H % 2 === 1
      ? "the last segment joins the first with its ends swapped, as on a Moebius strip"
      : "the last segment joins the first without swapping ends",
    ...(H === 2 ? { equation: "x²(x² + y²) = y²z²; the segment ends follow Viviani's curve" } : {}),
  };
}

/** The angle of a turn matrix, in degrees, and the line it turns about. */
function turnOf(m: Vec): { degrees: number; axisLine: Vec | null } {
  const skew = [m[5] - m[7], m[6] - m[2], m[1] - m[3]];
  const sine = Math.hypot(skew[0], skew[1], skew[2]) / 2;
  const cosine = (m[0] + m[4] + m[8] - 1) / 2;
  const angle = Math.atan2(sine, cosine);
  if (angle < 1e-6) return { degrees: 0, axisLine: null };
  let axis: Vec;
  if (cosine > -0.9) {
    axis = skew;
  } else {
    // Near a half-turn the skew part vanishes; use the symmetric part.
    const sym = (i: number, j: number) => (m[i * 3 + j] + m[j * 3 + i]) / 2 - (i === j ? cosine : 0);
    const k = [0, 1, 2].reduce((best, i) => (sym(i, i) > sym(best, best) ? i : best), 0);
    axis = [sym(k, 0), sym(k, 1), sym(k, 2)];
  }
  const length = Math.hypot(axis[0], axis[1], axis[2]);
  let unit = axis.map((x) => x / length);
  const lead = unit.reduce((best, x) => (Math.abs(x) > Math.abs(best) ? x : best), 0);
  if (lead < 0) unit = unit.map((x) => -x);
  return { degrees: r6(angle * 180 / Math.PI), axisLine: unit.map((x) => Math.round(x * 1e4) / 1e4 + 0) };
}

function motion(C: Core, s: State) {
  if (!C.moving(s)) return { turning: false as const, velocity: s.velocity };
  const m = C.rotationMatrix(s.velocity);
  const t = turnOf(m);
  const across = Math.abs(m[6]) < 1e-6 ? null : m[6] > 0 ? "right" : "left";
  const down = Math.abs(m[7]) < 1e-6 ? null : m[7] > 0 ? "down" : "up";
  const steps = t.degrees > 0 ? 360 / t.degrees : null;
  const opening = s.velocity.every((v) => Math.abs(v - C.LIMITS.SPIN) < 1e-6);
  return {
    turning: true as const,
    velocity: rv(s.velocity),
    kind: opening
      ? "the opening motion, which the Spin button also gives"
      : s.velocity[2] === 0 ? "a push from a drag or an arrow key" : "another motion",
    degreesPerStep: t.degrees,
    axisLine: t.axisLine,
    stepsPerFullTurn: steps === null ? null : r6(steps),
    secondsPerFullTurnAt40msPerStep: steps === null ? null : r6(steps * C.LIMITS.TICK_MS / 1000),
    inOneStepThePointFacingYouMoves: [across, down].filter(Boolean).join(" and ") || "not sideways at all",
  };
}

function picture(C: Core, s: State, g: Geometry) {
  const v = C.view(s, g);
  if (v.line) {
    const [a, b] = v.line;
    return {
      shows: Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-4
        ? "a dot: the line is seen end on"
        : "a single line: there is no surface",
    };
  }
  const front = v.patches.filter((p) => p.side === "front").length;
  return {
    patchesDrawn: v.patches.length,
    seenFromTheFront: front,
    seenFromTheBack: v.patches.length - front,
    edgeOnAndNotDrawn: g.faces.length - v.patches.length,
  };
}

/** How little the flat picture changes if near and far are swapped. */
function depthSwap(C: Core, s: State, g: Geometry) {
  const m = s.orientation;
  const eye = C.LIMITS.EYE;
  const radius = C.LIMITS.L / 2;
  let worst = 0;
  for (const p of g.points) {
    const x = p[0] * m[0] + p[1] * m[3] + p[2] * m[6];
    const y = p[0] * m[1] + p[1] * m[4] + p[2] * m[7];
    const z = p[0] * m[2] + p[1] * m[5] + p[2] * m[8];
    worst = Math.max(worst, Math.hypot(x, y) * Math.abs(eye / (eye - z) - eye / (eye + z)));
  }
  return {
    perspectiveScaleRange: [r6(eye / (eye + radius)), r6(eye / (eye - radius))],
    mostACornerWouldShiftAsAFractionOfTheBallRadius: r6(worst / radius),
    swappedShape: "the surface is symmetric through its centre, so with near and far swapped it is this same surface given half a turn about the line of sight",
    caution: "What a viewer's eyes make of the turning cannot be computed.",
  };
}

const DEMO = "Serendipitous Beauty is a demonstration: there is nothing to win or lose.";

export function actions(): GameActions {
  return {
    surface: {
      describe:
        `Facts about the surface for a complexity (halfTurns 0 to 10) and number of grid lines (grid 5 to 200), measured on the real core: whether it collapses to a line, how many different segment lines are drawn, its edge and seam. Also lists up to ${MAX_LISTED} segments' end points from segment "first".`,
      args: '{"halfTurns":2,"grid":24,"first":0,"count":4}',
      run: (raw) => {
        const args = argsObject(raw);
        const C = core();
        const { H, N } = settings(C, args);
        const first = optional(args.first, 'argument "first"', 0, N - 1, 0);
        const count = optional(args.count, 'argument "count"', 0, MAX_LISTED, 4);
        const g = C.geometry(H, N);
        return {
          ...surfaceFacts(C, H, N, g),
          segments: Array.from({ length: Math.min(count, N - first) }, (_, k) => {
            const i = first + k;
            return { number: i, angleDegrees: r6(360 * i / N), ends: [rv(g.points[2 * i]), rv(g.points[2 * i + 1])] };
          }),
          note: DEMO,
        };
      },
    },

    missing_plus_sign: {
      describe:
        "Compare one point of the applet's surface with where the intended Moebius strip would put it. angle is t in degrees (0 to 360), v is the place across the segment (-0.25 to 0.25). The difference is always the point of the circle of radius 1 at angle t.",
      args: '{"halfTurns":1,"angle":90,"v":0.25}',
      run: (raw) => {
        const args = argsObject(raw);
        const C = core();
        const { H } = settings(C, args);
        const half = C.LIMITS.L / 2;
        const angle = args.angle === undefined ? 90 : finite(args.angle, 'argument "angle"', 0, 360);
        const v = args.v === undefined ? half : finite(args.v, 'argument "v"', -half, half);
        const t = angle * Math.PI / 180;
        const phi = H * t / 2;
        const u = C.direction(H, t);
        const drawn = u.map((x) => v * x);
        const intended = [(1 + v * Math.sin(phi)) * Math.cos(t), (1 + v * Math.sin(phi)) * Math.sin(t), v * Math.cos(phi)];
        return {
          complexity: H, angleDegrees: angle, v,
          tipDegrees: r6(H * angle / 2),
          unitDirection: rv(u),
          appletPoint: rv(drawn),
          moebiusStripPoint: rv(intended),
          difference: rv(intended.map((x, i) => x - drawn[i])),
          distanceOfAppletPointFromCentre: r6(Math.hypot(drawn[0], drawn[1], drawn[2])),
          formulas: {
            applet: "(v sin φ cos t, v sin φ sin t, v cos φ)",
            moebius: "((1 + v sin φ) cos t, (1 + v sin φ) sin t, v cos φ)",
            phi: "φ = Ht/2",
          },
        };
      },
    },

    turn: {
      describe:
        `Run the real motion: from the opening picture, either keep the opening spin or press and drag (a list of up to ${MAX_DRAGS} pointer moves [dx, dy] in pixels, y down; an arrow key is one move of 3), then take 0 to ${MAX_STEPS} steps of 40 ms. Reports the speed, the line turned about, which way the point facing you moves, what is painted, and how little the picture changes if near and far are swapped.`,
      args: '{"halfTurns":3,"grid":25,"drags":[[3,0]],"steps":100}',
      run: (raw) => {
        const args = argsObject(raw);
        const C = core();
        const { H, N } = settings(C, args);
        const steps = optional(args.steps, 'argument "steps"', 0, MAX_STEPS, 0);
        let s = C.start({ halfTurns: H, grid: N });
        if (args.drags !== undefined) {
          const drags = args.drags;
          if (!Array.isArray(drags) || drags.length > MAX_DRAGS) {
            throw new Error(`argument "drags" must be a list of at most ${MAX_DRAGS} moves [dx, dy]`);
          }
          s = C.press(s);
          drags.forEach((d, i) => {
            const [dx, dy] = numbers(d, `drags[${i}]`, 2, MAX_DRAG);
            if (dx || dy) s = C.drag(s, dx, dy);
          });
        }
        for (let k = 0; k < steps; k++) s = C.tick(s);
        const g = C.geometry(H, N);
        const turned = turnOf(s.orientation);
        return {
          complexity: H, gridLines: N, steps,
          motion: motion(C, s),
          turnedFromFirstOrientation: turned,
          orientation: rv(s.orientation),
          picture: picture(C, s, g),
          nearAndFar: C.isFlat(H, N) ? null : depthSwap(C, s, g),
          axes: "x right, y down, z towards you",
        };
      },
    },

    paint_order: {
      describe:
        `Show why the old program's painting is not a true view of what is in front: the four corners of every patch average to depth 0, so its sort only shuffles. Gives the first ${MAX_LISTED} patch numbers in the order the page keeps.`,
      args: '{"halfTurns":1,"grid":25}',
      run: (raw) => {
        const args = argsObject(raw);
        const C = core();
        const { H, N } = settings(C, args);
        const g = C.geometry(H, N);
        const largest = Math.max(...g.faces.map((face) =>
          Math.abs(face.reduce((sum, k) => sum + g.points[k][2], 0) / face.length)));
        const order = C.paintOrder(N);
        return {
          complexity: H, gridLines: N, patches: N,
          largestAverageCornerDepthInFirstOrientation: largest,
          why: "The corners of each patch come in two pairs opposite through the centre, and turning keeps them opposite.",
          sortingOrderKeptByThePage: order.slice(0, MAX_LISTED),
          listedPatches: Math.min(N, MAX_LISTED),
          drawing: "Patches seen from the back are painted first (running through this order backwards), then those seen from the front (running through it forwards).",
          ...(C.isFlat(H, N) ? { flat: "At these settings there is no surface, so the page draws one line and no patches." } : {}),
        };
      },
    },
  };
}

function savedState(C: Core, state: Json): State {
  const L = C.LIMITS;
  const halfTurns = whole(state.halfTurns, "saved halfTurns", L.H_MIN, L.H_MAX);
  const grid = whole(state.grid, "saved grid", L.N_MIN, L.N_MAX);
  const mode = state.mode;
  if (mode !== "frame" && mode !== "solid") throw new Error('saved mode must be "frame" or "solid"');
  const generators = flag(state.generators, "saved generators");
  const transparent = flag(state.transparent, "saved transparent");
  const velocity = numbers(state.velocity, "saved velocity", 3, MAX_SPEED);
  const orientation = numbers(state.orientation, "saved orientation", 9, 1.001);
  const rows = [0, 3, 6].map((i) => orientation.slice(i, i + 3));
  const [a, b, c] = rows;
  const crossed = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const square = rows.every((p, i) => rows.every((q, j) =>
    Math.abs(p[0] * q[0] + p[1] * q[1] + p[2] * q[2] - (i === j ? 1 : 0)) < 1e-3));
  if (!square || crossed.some((x, i) => Math.abs(x - c[i]) > 1e-3)) {
    throw new Error("saved orientation is not a turn: its rows must be a right-handed set of unit vectors at right angles");
  }
  const zoom = finite(state.zoom, "saved zoom", L.ZOOM_MIN, L.ZOOM_MAX);
  return { halfTurns, grid, mode, generators, transparent, velocity, orientation, zoom };
}

/** Rebuild the saved view and let the core say what is on screen. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Serendipitous Beauty state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("the saved Serendipitous Beauty position must be an object");
  const C = core();
  const s = savedState(C, state);
  const g = C.geometry(s.halfTurns, s.grid);
  const solid = s.mode === "solid";
  return {
    status: C.describe(s),
    drawing: {
      style: solid ? "solid" : "frame only",
      generatorsTicked: s.generators,
      transparentColourTicked: s.transparent,
      ticksInEffect: solid,
    },
    size: {
      zoom: s.zoom,
      atLargest: s.zoom >= C.LIMITS.ZOOM_MAX,
      atSmallest: s.zoom <= C.LIMITS.ZOOM_MIN,
    },
    surface: surfaceFacts(C, s.halfTurns, s.grid, g),
    motion: motion(C, s),
    turnedFromFirstOrientation: turnOf(s.orientation),
    picture: picture(C, s, g),
    nearAndFar: C.isFlat(s.halfTurns, s.grid) ? null : depthSwap(C, s, g),
    finished: false,
    note: `${DEMO} Axes are x right, y down, z towards the viewer. Saved numbers are rounded to five places, and a turning picture has moved on since it was saved.`,
  };
}
