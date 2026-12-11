/*
 * run_game_logic actions and saved-position reader for From 500_2.
 *
 * Everything is computed with the game's real core
 * (from-500-2/from-500-2-core.js, copied into src/generated/cores/ at build
 * time as cores["from-500-2"]). Three points A, B and X lie on a circle with
 * centre O. The tangent at each point is drawn; the line XB meets the tangent
 * at A at Y, the line XA meets the tangent at B at Z, and the line YZ meets
 * the tangent at X at P. U, V and W are where pairs of tangents meet: at A
 * and X, at X and B, at A and B. The claim, true however A, B and X move, is
 * that the tangent at X, the line YZ and the line AB are concurrent at P or
 * all parallel: by pole-polar duality the pole of YZ is the symmedian point
 * of ABX, and X and W, the poles of the tangent at X and of AB, both lie on
 * that symmedian. The core repeats the applet's own arithmetic (circumcentre,
 * perpendiculars, and its pixel-scale parallel cut-off), so this module only
 * reads what it computes. Board coordinates are the page's: x to the right,
 * y downwards, on a 400 by 300 board with an 8 unit margin.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Line { p: Pt; q: Pt; }
interface Circle { center: Pt; radius: number; }

interface State {
  A: Pt; B: Pt; X: Pt;
  showNames: boolean;
  moves: number;
  explored: boolean;
}

interface Geometry {
  valid: boolean;
  reason: string | null;
  A: Pt; B: Pt; X: Pt;
  O?: Pt;
  r?: number;
  circle?: Circle;
  TA?: Line; TB?: Line; TX?: Line; XA?: Line; XB?: Line; AB?: Line; YZ?: Line;
  Y?: Pt; Z?: Pt; P?: Pt; U?: Pt; V?: Pt; W?: Pt;
  parallel: boolean;
}

type Residuals = Record<string, number>;

interface StartOptions {
  angle?: number;
  A?: Pt; B?: Pt; X?: Pt;
  showNames?: boolean;
}

interface Move {
  type: string;
  name?: string;
  point?: Pt;
  key?: string;
  value?: boolean;
}

interface From5002CoreType {
  WIDTH: number; HEIGHT: number; MARGIN: number;
  HANDLES: string[]; OPTION_KEYS: string[];
  ANGLE_MIN: number; ANGLE_MAX: number; ANGLE_START: number;
  A_DROP: number; B_DROP: number; RESET_RADIUS: number;
  point(x: number, y: number): Pt;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  cross(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  finite(p: Pt | undefined): boolean;
  clamp(v: number, lo: number, hi: number): number;
  clampToBoard(p: Pt): Pt;
  start(options?: StartOptions): State;
  legalMoves(state: State): Json[];
  move(state: State, m: Move): State | null;
  result(state: State): string | null;
  perpLine(p: Pt, q: Pt): Line;
  line(p: Pt, q: Pt): Line;
  intersect(l: Line, m: Line): Pt;
  circumcenter(a: Pt, b: Pt, c: Pt): Pt;
  circleThrough(a: Pt, b: Pt, c: Pt): Circle | null;
  compute(state: State): Geometry;
  geometry(state: State): Geometry;
  distanceToLine(p: Pt, l: Line): number;
  residuals(g: Geometry): Residuals | null;
  describe(state: State): string;
  position(state: State): Json;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): From5002CoreType => {
  const entry = (cores as unknown as Record<string, { From5002Core: From5002CoreType } | undefined>)["from-500-2"];
  if (!entry?.From5002Core) {
    throw new Error(
      'the generated cores have no "from-500-2" entry yet: add ' +
      '"from-500-2/from-500-2-core.js": ["From5002Core"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.From5002Core;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const sig6 = (v: number): number => (v === 0 ? 0 : Number(v.toPrecision(6)));
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const isFinitePt = (p: Pt | undefined): p is Pt => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const ptOrNull = (p: Pt | undefined): Pt | null => (isFinitePt(p) ? pt(p) : null);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A point the tutor gives: finite, and on the board where the handles live. */
function boardPoint(C: From5002CoreType, v: unknown, what: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
      !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
    throw new Error(`${what} must be a point like { "x": 200, "y": 150 }, got ${JSON.stringify(v)}`);
  }
  const p = { x: v.x, y: v.y };
  if (p.x < C.MARGIN || p.x > C.WIDTH - C.MARGIN || p.y < C.MARGIN || p.y > C.HEIGHT - C.MARGIN) {
    throw new Error(
      `${what} must be on the ${C.WIDTH} by ${C.HEIGHT} board ` +
      `(x ${C.MARGIN}..${C.WIDTH - C.MARGIN}, y ${C.MARGIN}..${C.HEIGHT - C.MARGIN}), got (${p.x}, ${p.y})`,
    );
  }
  return p;
}

/**
 * The construction and the residual of its claim, from a state.
 * P is null exactly in the parallel case (the applet's cut-off at work);
 * W is null exactly when A and B are antipodal, the From 500 semicircle case.
 */
function picture(C: From5002CoreType, state: State) {
  const g = C.compute(state);
  const res = C.residuals(g);
  const meeting = !g.valid ? "invalid" : g.parallel ? "parallel" : "point";
  /* In the concurrent case the claim is P on AB (and on the two lines that define P);
     in the parallel case it is that TX and YZ are parallel to AB. */
  const claimError = res === null ? null : sig6(Math.max(
    ...(g.parallel ? [res.parallelTX, res.parallelYZ] : [res.POnTX, res.POnYZ, res.POnAB]),
  ));
  return {
    valid: g.valid,
    reason: g.reason,
    A: g.A,
    B: g.B,
    X: g.X,
    circle: g.valid && g.O !== undefined && g.r !== undefined
      ? { centre: pt(g.O), radius: r6(g.r) }
      : null,
    Y: ptOrNull(g.Y),
    Z: ptOrNull(g.Z),
    P: ptOrNull(g.P),
    U: ptOrNull(g.U),
    V: ptOrNull(g.V),
    W: ptOrNull(g.W),
    meeting,
    claimError,
    claimsHold: claimError !== null && claimError < 1e-6,
  };
}

const NOTE =
  "A, B and X are on the board; the aux points are rounded to 6 decimals. " +
  "P is where the tangent at X, the line YZ and the line AB meet, and is absent when those three are parallel. " +
  "W is where the tangents at A and B meet, and is absent when A and B are antipodal (tangents parallel), the From 500 semicircle case. " +
  "claimError is the core's relative residual for the claim (P on its lines, or TX and YZ parallel to AB), so claimsHold means it is below 1e-6; near the applet's |det| < 1 cut-off a picture can be called parallel without being exactly so.";

export function actions(): GameActions {
  return {
    tangent_picture: {
      describe:
        "Place A, B and X on the 400 by 300 board (x 8..392, y 8..292) and draw the applet's construction with the core: the circle through them, the tangents at A, B and X, Y = tangent at A crossed with XB, Z = tangent at B crossed with XA, P = YZ crossed with the tangent at X, and U, V, W where pairs of tangents meet. Returns the points (null where undefined), the circle, and the residual of the claim that the tangent at X, YZ and AB are concurrent or parallel.",
      args: '{ "A": { "x": 77.33333333333334, "y": 210 }, "B": { "x": 193.33333333333334, "y": 213 }, "X": { "x": 163.33333333333334, "y": 173.03847577293368 } }',
      run: (args) => {
        const C = core();
        let s = C.start();
        for (const name of C.HANDLES) {
          if (args[name] === undefined) continue;
          const next = C.move(s, { type: "point", name, point: boardPoint(C, args[name], `"${name}"`) });
          if (!next) throw new Error(`the core refused to move ${name}`);
          s = next;
        }
        return { ...picture(C, s), describe: C.describe(s), note: NOTE };
      },
    },

    opening_picture: {
      describe:
        "The opening picture (the applet's Reset) at `angle` degrees, 45 to 75 (the applet's random range; default 60), and its construction. A sits 60 units left of x = W/3 and B 60 right, both above the centre height, and X is on the radius-60 circle around (W/3, 3H/4).",
      args: '{ "angle": 60 }',
      run: (args) => {
        const C = core();
        const degrees = num(args, "angle", 60);
        if (!(degrees >= 45 && degrees <= 75)) {
          throw new Error(`argument "angle" must be from 45 to 75 degrees, got ${JSON.stringify(args.angle)}`);
        }
        const s = C.start({ angle: (degrees * Math.PI) / 180 });
        return { angleDegrees: degrees, ...picture(C, s), describe: C.describe(s), note: NOTE };
      },
    },
  };
}

const BOARD = (C: From5002CoreType, p: Pt): boolean =>
  p.x >= C.MARGIN && p.x <= C.WIDTH - C.MARGIN && p.y >= C.MARGIN && p.y <= C.HEIGHT - C.MARGIN;

/** Relative closeness, so a huge near-parallel P compares fairly. */
function samePoint(a: Pt, b: Pt): boolean {
  const scale = Math.max(1, Math.abs(b.x), Math.abs(b.y));
  return Math.abs(a.x - b.x) <= 1e-9 * scale && Math.abs(a.y - b.y) <= 1e-9 * scale;
}

/** Rebuild the state the page saved with Track.state, refusing anything the core could not have made. */
function savedState(C: From5002CoreType, state: Json): State {
  const bad = (why: string): Error => new Error(`saved From 500_2 position: ${why}`);
  const point = (key: string): Pt => {
    const v = state[key];
    if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
        !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
      throw bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const p = { x: v.x, y: v.y };
    if (!BOARD(C, p)) throw bad(`"${key}" (${p.x}, ${p.y}) is off the ${C.WIDTH} by ${C.HEIGHT} board`);
    return p;
  };
  const A = point("A");
  const B = point("B");
  const X = point("X");
  const showNames = state.showNames;
  if (typeof showNames !== "boolean") {
    throw bad(`"showNames" must be true or false, got ${JSON.stringify(showNames)}`);
  }
  const meeting = state.meeting;
  if (meeting !== "invalid" && meeting !== "parallel" && meeting !== "point") {
    throw bad(`"meeting" must be "invalid", "parallel" or "point", got ${JSON.stringify(meeting)}`);
  }
  let savedP: Pt | null = null;
  if (state.P !== null) {
    const v = state.P;
    if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
        !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
      throw bad(`"P" must be null or a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    savedP = { x: v.x, y: v.y };
  }

  const s: State = { A, B, X, showNames, moves: 0, explored: false };
  const g = C.compute(s);
  const computed = !g.valid ? "invalid" : g.parallel ? "parallel" : "point";
  if (meeting !== computed) {
    throw bad(`"meeting" says ${JSON.stringify(meeting)} but for these A, B and X the three lines are ${computed}`);
  }
  if (computed === "point") {
    if (savedP === null) throw bad('"P" must be the point where the tangent at X, YZ and AB meet');
    if (!isFinitePt(g.P) || !samePoint(savedP, g.P)) {
      throw bad(`"P" (${savedP.x}, ${savedP.y}) is not where the lines meet (${g.P?.x}, ${g.P?.y})`);
    }
  } else if (savedP !== null) {
    throw bad(`"P" must be null when the lines are ${computed}`);
  }
  return s;
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported From 500_2 state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved From 500_2 position must be an object with A, B, X, showNames, meeting and P");
  }
  const C = core();
  const s = savedState(C, state);
  return {
    ...picture(C, s),
    showNames: s.showNames,
    describe: C.describe(s),
    finished: null,
    note:
      "This is an exploration with no win or loss, so finished is unknown here: the saved position does not record whether the page was explored, and the page counts it as done once it has been. " +
      NOTE,
  };
}
