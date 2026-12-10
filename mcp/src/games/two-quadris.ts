/*
 * run_game_logic actions and saved-position reader for Two Quadris
 * (Bogomolny's TwoQuadris applet).
 *
 * Four points A, B, C, D on a circle: the tangents at neighbouring points
 * meet in the corners A', B', C', D' of a second quadrilateral wrapped
 * around the circle. However the four points move, M, where the sidelines
 * AB and CD meet, lies on the diagonal B'D', and K, where AD and BC meet,
 * lies on A'C'. The diagonals AC and BD and the outer diagonals A'C' and
 * B'D' also all cross at one point P, and the outer opposite-side meetings
 * U and V lie on the line MK. The engine of the proof on the page is that
 * the two tangent lengths from any outer corner are equal (A'A = A'B, and
 * so on), which makes the Menelaus ratios for M and its rival point agree.
 *
 * The real core is two-quadris/two-quadris-core.js, copied into
 * src/generated/cores/ at build time and read here as
 * cores["two-quadris"].TwoQuadrisCore; every number below is measured by
 * it (geometry(), describe(), dist() and move()). Coordinates are board
 * units of the page's 460 x 360 SVG, with y down. Parallel cases are the
 * core's own: neighbouring antipodal or coincident points have parallel
 * tangents, so that corner is null and valid is false; opposite sidelines
 * parallel (a square, say) puts M or K at infinity, again null. This is an
 * illustration (kind "demo"), so there is no win or loss. See _shared.ts
 * for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Angles = Record<"A" | "B" | "C" | "D", number>;
type Options = { names: boolean; extendLines: boolean; diagonals: boolean };
type State = {
  O: Pt; radius: number; radiusAngle: number;
  angles: Angles; options: Options; explored: boolean;
};
type Claims = {
  diagonalGap: number | null; mToBpDp: number | null; kToApCp: number | null;
  uToMK: number | null; vToMK: number | null;
};
type Geometry = {
  O: Pt; R: Pt; radius: number;
  A: Pt; B: Pt; C: Pt; D: Pt;
  Ap: Pt | null; Bp: Pt | null; Cp: Pt | null; Dp: Pt | null;
  M: Pt | null; K: Pt | null; P: Pt | null; outerP: Pt | null;
  U: Pt | null; V: Pt | null;
  valid: boolean; claims: Claims;
};
type Core = {
  VIEW: { x: number; y: number; width: number; height: number };
  KEYS: string[];
  START_ANGLES: Angles;
  start(options?: Partial<Options>): State;
  reset(state: State): State;
  move(state: State, name: string, p: Pt): State;
  setOption(state: State, name: string, on: boolean): State;
  geometry(state: State): Geometry;
  describe(state: State): string;
  result(state: State): string | null;
  dist(p: Pt, q: Pt): number;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
};

const core = (): Core => {
  const map = cores as unknown as Record<string, { TwoQuadrisCore?: Core } | undefined>;
  const entry = map["two-quadris"]?.TwoQuadrisCore;
  if (!entry) {
    throw new Error("TwoQuadrisCore is not in the generated cores yet (add it to CORE_GLOBALS and rebuild)");
  }
  return entry;
};

const KEYS = ["A", "B", "C", "D"] as const;
const HANDLES = ["A", "B", "C", "D", "O", "R"] as const;
const OPTION_KEYS = ["names", "extendLines", "diagonals"] as const;
const NO_GAME = "This is an illustration (a demo), so there is no win or loss; the tracker records it as done once it has been explored.";

const round = (v: number, digits = 6): number => (Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN);
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const nearNumber = (a: number, b: number): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
const degreesOf = (radians: number): number => radians * 180 / Math.PI;
/** Degrees normalised to [0, 360): presentation of a core angle, not geometry. */
const normDeg = (radians: number): number => ((degreesOf(radians) % 360) + 360) % 360;
/** Signed smallest difference between two core angles, in degrees. */
const angleDiffDeg = (a: number, b: number): number => {
  const d = normDeg(a - b);
  return d > 180 ? d - 360 : d;
};

/** One finite number (or numeric string), never null/boolean/object. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${label} needs a finite number, got ${JSON.stringify(raw)}`);
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function readPoint(raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
    return { x: coord(raw[0], label), y: coord(raw[1], label) };
  }
  if (raw && typeof raw === "object") {
    const o = raw as Json;
    return { x: coord(o.x, label), y: coord(o.y, label) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
}

function readOptions(raw: unknown, label: string): Options {
  const out: Options = { names: true, extendLines: true, diagonals: true };
  if (raw === undefined || raw === null) return out;
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`${label} "options" must be an object with names, extendLines and diagonals booleans, got ${JSON.stringify(raw)}`);
  }
  const o = raw as Json;
  for (const key of Object.keys(o)) {
    if (!(OPTION_KEYS as readonly string[]).includes(key)) {
      throw new Error(`${label} "options" has unknown option "${key}" (the page saves names, extendLines and diagonals)`);
    }
  }
  for (const key of OPTION_KEYS) {
    const v = o[key];
    if (v !== undefined) {
      if (typeof v !== "boolean") throw new Error(`${label} option "${key}" must be true or false, got ${JSON.stringify(v)}`);
      out[key] = v;
    }
  }
  return out;
}

/** The four angles for an action: a list or an {A,B,C,D} object, in degrees. */
function readActionAngles(C: Core, raw: unknown): { angles: Angles; degrees: Record<"A" | "B" | "C" | "D", number> } {
  const seed = C.start();
  if (raw === undefined || raw === null) {
    const degrees = {} as Record<"A" | "B" | "C" | "D", number>;
    for (const k of KEYS) degrees[k] = round(normDeg(seed.angles[k]));
    return { angles: { ...seed.angles }, degrees };
  }
  const list: number[] = [];
  if (Array.isArray(raw)) {
    if (raw.length !== 4) throw new Error('argument "angles" must list four angles in degrees, for A, B, C and D');
    for (let i = 0; i < 4; i++) list.push(coord(raw[i], `argument "angles"[${i}] (degrees, for ${KEYS[i]})`));
  } else if (raw && typeof raw === "object") {
    const o = raw as Json;
    for (const k of KEYS) {
      if (!(k in o)) throw new Error(`argument "angles" is missing "${k}" (give all four angles in degrees, or a list of four)`);
      list.push(coord(o[k], `argument "angles.${k}" (degrees)`));
    }
  } else {
    throw new Error('argument "angles" must be a list of four angles in degrees or an {A, B, C, D} object');
  }
  const angles = {} as Angles;
  const degrees = {} as Record<"A" | "B" | "C" | "D", number>;
  KEYS.forEach((k, i) => {
    const d = ((list[i] % 360) + 360) % 360;
    degrees[k] = round(d);
    angles[k] = d * Math.PI / 180;
  });
  return { angles, degrees };
}

/**
 * One action picture: the core's opening options and radius direction,
 * with the centre, radius and four angles (degrees) replaced as given.
 * Omitted values take the opening picture (centre (230, 180), radius 64,
 * angles 0, 99, 240 and 300 degrees).
 */
function buildActionState(C: Core, args: Json): { s: State; anglesDegrees: Record<"A" | "B" | "C" | "D", number> } {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error('arguments must be an object with optional "angles" (four angles in degrees), "center"/"O" and "radius"');
  }
  const seed = C.start(readOptions(args.options, "argument"));
  const centreRaw = args.center !== undefined && args.center !== null ? args.center : args.O;
  const O = centreRaw === undefined || centreRaw === null ? { ...seed.O } : readPoint(centreRaw, 'argument "center"');
  let radius = seed.radius;
  if (args.radius !== undefined && args.radius !== null) {
    radius = coord(args.radius, 'argument "radius"');
    if (radius <= 0) throw new Error(`argument "radius" must be a positive number of board units, got ${JSON.stringify(args.radius)}`);
  }
  const { angles, degrees } = readActionAngles(C, args.angles);
  const s: State = { O, radius, radiusAngle: seed.radiusAngle, angles, options: seed.options, explored: false };
  return { s, anglesDegrees: degrees };
}

type TangentPair = { toFirst: number | null; toSecond: number | null; difference: number | null; equal: boolean | null };

/** One geometry() call, measured and shaped for the model. The geometry is all the core's. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  let scale = 1;
  for (const p of [g.O, g.R, g.A, g.B, g.C, g.D, g.Ap, g.Bp, g.Cp, g.Dp, g.M, g.K, g.P, g.outerP, g.U, g.V]) {
    if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) scale = Math.max(scale, Math.abs(p.x), Math.abs(p.y));
  }
  const tolerance = 1e-7 * scale;
  const holds = (v: number | null): boolean | null =>
    v === null || !Number.isFinite(v) ? null : Math.abs(v) <= tolerance;
  const lengthPair = (corner: Pt | null, p: Pt, q: Pt): TangentPair => {
    if (!corner || !pt(corner) || !pt(p) || !pt(q)) return { toFirst: null, toSecond: null, difference: null, equal: null };
    const a = C.dist(corner, p);
    const b = C.dist(corner, q);
    return {
      toFirst: round(a), toSecond: round(b), difference: sig(a - b),
      equal: Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b)),
    };
  };
  const tangentLengths = {
    Ap: lengthPair(g.Ap, g.A, g.B),
    Bp: lengthPair(g.Bp, g.B, g.C),
    Cp: lengthPair(g.Cp, g.C, g.D),
    Dp: lengthPair(g.Dp, g.D, g.A),
  };
  const equalFlags = Object.values(tangentLengths).map((t) => t.equal);
  const tangentLengthsEqual = equalFlags.every((e) => e === true)
    ? true
    : equalFlags.some((e) => e === false)
      ? false
      : null;
  const mOnBpDp = holds(g.claims.mToBpDp);
  const kOnApCp = holds(g.claims.kToApCp);
  const diagonalsShareP = holds(g.claims.diagonalGap);
  const theoremHolds = mOnBpDp === true && kOnApCp === true && diagonalsShareP === true
    ? true
    : mOnBpDp === false || kOnApCp === false || diagonalsShareP === false
      ? false
      : null;
  const anglesDegrees: Record<"A" | "B" | "C" | "D", number> = {
    A: round(normDeg(s.angles.A)), B: round(normDeg(s.angles.B)),
    C: round(normDeg(s.angles.C)), D: round(normDeg(s.angles.D)),
  };
  const gapsDegrees = {
    AB: round(normDeg(s.angles.B - s.angles.A)),
    BC: round(normDeg(s.angles.C - s.angles.B)),
    CD: round(normDeg(s.angles.D - s.angles.C)),
    DA: round(normDeg(s.angles.A - s.angles.D)),
  };
  return {
    g,
    tolerance,
    anglesDegrees,
    gapsDegrees,
    tangentLengths,
    tangentLengthsEqual,
    checks: {
      mOnBpDp,
      kOnApCp,
      diagonalsCrossAtOnePoint: diagonalsShareP,
      uOnLineMK: holds(g.claims.uToMK),
      vOnLineMK: holds(g.claims.vToMK),
      tangentLengthsEqual,
      theoremHolds,
    },
    description: C.describe(s),
    result: C.result(s),
  };
}

type Reading = ReturnType<typeof reading>;

/** The reading without the core's raw geometry object. */
function view(r: Reading) {
  const g = r.g;
  return {
    O: pt(g.O),
    R: pt(g.R),
    radius: round(g.radius),
    anglesDegrees: r.anglesDegrees,
    gapsDegrees: r.gapsDegrees,
    points: {
      A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D),
      Ap: pt(g.Ap), Bp: pt(g.Bp), Cp: pt(g.Cp), Dp: pt(g.Dp),
    },
    meetings: {
      M: pt(g.M), K: pt(g.K), P: pt(g.P),
      outerP: pt(g.outerP), U: pt(g.U), V: pt(g.V),
    },
    valid: g.valid,
    claims: {
      diagonalGap: sig(g.claims.diagonalGap),
      mToBpDp: sig(g.claims.mToBpDp),
      kToApCp: sig(g.claims.kToApCp),
      uToMK: sig(g.claims.uToMK),
      vToMK: sig(g.claims.vToMK),
    },
    checks: r.checks,
    tangentLengths: r.tangentLengths,
    tolerance: sig(r.tolerance),
    description: r.description,
  };
}

function readingNote(r: Reading): string {
  const g = r.g;
  if (!g.valid) {
    const missing = (["Ap", "Bp", "Cp", "Dp"] as const).filter((k) => !g[k]).join(", ");
    return (
      `Two neighbouring tangents are parallel (antipodal or coincident points on the circle), or meet too far away, ` +
      `so the core cannot draw the outer quadrilateral: ${missing || "an outer corner"} is null and valid is false. ` +
      `Drag A, B, C or D away from its neighbour. ${NO_GAME}`
    );
  }
  if (!g.M || !g.K) {
    const which = !g.M && !g.K
      ? "both pairs of opposite sidelines are parallel (as in a square)"
      : !g.M
        ? "AB is parallel to CD"
        : "AD is parallel to BC";
    const atInfinity = !g.M && !g.K
      ? "M and K are at infinity (null) and their distance claims are null too"
      : !g.M
        ? "M is at infinity (null) and its distance claim is null too"
        : "K is at infinity (null) and its distance claim is null too";
    return (
      `The outer quadrilateral is drawn, but ${which}, so ${atInfinity}. ` +
      `The claims that are defined still read: M on B'D'=${r.checks.mOnBpDp}, K on A'C'=${r.checks.kOnApCp}, ` +
      `diagonals together at P=${r.checks.diagonalsCrossAtOnePoint} (gap ${sig(g.claims.diagonalGap)}). ` +
      `Tangent lengths from the corners are still equal=${r.tangentLengthsEqual}. ${NO_GAME}`
    );
  }
  const m = pt(g.M)!, k = pt(g.K)!;
  const tl = r.tangentLengths;
  return (
    `M = (${m.x}, ${m.y}), where AB meets CD, lies on B'D' (distance ${sig(g.claims.mToBpDp)}, holds=${r.checks.mOnBpDp}), ` +
    `and K = (${k.x}, ${k.y}), where AD meets BC, lies on A'C' (distance ${sig(g.claims.kToApCp)}, holds=${r.checks.kOnApCp}). ` +
    `The inner diagonals and the outer diagonals cross at the same P (gap ${sig(g.claims.diagonalGap)}), and the outer ` +
    `opposite-side meetings U and V also lie on line MK (distances ${sig(g.claims.uToMK)} and ${sig(g.claims.vToMK)}). ` +
    `The tangent lengths from each corner are equal (A'A=${tl.Ap.toFirst} vs A'B=${tl.Ap.toSecond}, B'B=${tl.Bp.toFirst} vs ` +
    `B'C=${tl.Bp.toSecond}, and likewise at C' and D'): equal=${r.tangentLengthsEqual}, the equalities the page's Menelaus proof uses. ${NO_GAME}`
  );
}

function handlePoint(g: Geometry, handle: string): Pt | null {
  switch (handle) {
    case "A": return g.A;
    case "B": return g.B;
    case "C": return g.C;
    case "D": return g.D;
    case "O": return g.O;
    case "R": return g.R;
    default: return null;
  }
}

export function actions(): GameActions {
  return {
    crossings: {
      describe:
        "For four points on a circle (angles in degrees for A, B, C and D as a list of four or an {A, B, C, D} object, with optional centre as \"center\"/\"O\", [x, y] or {x, y}, optional radius in board units and optional display options; omitted values take the opening picture, centre (230, 180), radius 64 and angles 0, 99, 240, 300 degrees), run the real core to report the inner points, the tangent corners A', B', C', D', the meetings M (AB x CD), K (AD x BC), P, the outer diagonal crossing and the outer opposite-side meetings U and V, the core's claim distances (M to B'D', K to A'C', diagonal gap, U and V to line MK) against its tolerance, and the equal tangent lengths from each corner. Antipodal or coincident neighbours give valid=false with that corner null, and parallel opposite sidelines give a null M or K; the claims are reported as null, not false, in those cases.",
      args: '{"angles":[0,99,240,300],"center":[230,180],"radius":64}',
      run: (args) => {
        const C = core();
        const { s } = buildActionState(C, args);
        const r = reading(C, s);
        return {
          ...view(r),
          result: r.result,
          note: readingNote(r),
        };
      },
    },

    drag_point: {
      describe:
        "Start from the same angles/center/radius picture as in crossings, then drag one handle (\"point\": A, B, C, D, O or R) to a board point \"to\" ([x, y] or {x, y}) through the core's own move (A-D are projected onto the circle, O is clamped to the 460 x 360 board and R's radius is clamped to 18..170), and report the full core reading before and after, how far the handle and the meetings M, K and P moved, and the core's result before (null) and after (\"done\"). The tangent corners and meetings move with the drag, but M stays on B'D' and K on A'C' at the new position unless a neighbouring pair becomes antipodal, when valid=false is reported.",
      args: '{"angles":[0,99,240,300],"point":"B","to":[180,230]}',
      run: (args) => {
        const C = core();
        const { s: before } = buildActionState(C, args);
        const handleRaw = args.point !== undefined && args.point !== null ? args.point : args.handle;
        if (typeof handleRaw !== "string" || !(HANDLES as readonly string[]).includes(handleRaw)) {
          throw new Error(`argument "point" must be one of A, B, C, D, O or R, got ${JSON.stringify(handleRaw)}`);
        }
        const toRaw = args.to !== undefined && args.to !== null ? args.to : args.moveTo;
        if (toRaw === undefined || toRaw === null) {
          throw new Error('argument "to" is required: the board point [x, y] or {x, y} to drag the handle to');
        }
        const to = readPoint(toRaw, 'argument "to"');
        const after = C.move(before, handleRaw, to);
        const rb = reading(C, before);
        const ra = reading(C, after);
        const from = pt(handlePoint(rb.g, handleRaw));
        const landed = pt(handlePoint(ra.g, handleRaw));
        const moved = (p: Pt | null, q: Pt | null): number | null =>
          p && q && pt(p) && pt(q) ? round(C.dist(p, q)) : null;
        const note = !ra.g.valid
          ? `Dragging ${handleRaw} to (${landed?.x}, ${landed?.y}) makes neighbouring tangents parallel or too far apart, so the core reports valid=false and the outer quadrilateral cannot be drawn. Before the drag it was valid=${rb.g.valid}, M on B'D'=${rb.checks.mOnBpDp}. ${NO_GAME}`
          : `Dragging ${handleRaw} from (${from?.x}, ${from?.y}) to (${landed?.x}, ${landed?.y}) moves the outer corners and the meetings, but the theorem survives: ` +
            `after the drag M lies on B'D' (distance ${sig(ra.g.claims.mToBpDp)}, holds=${ra.checks.mOnBpDp}) and K lies on A'C' ` +
            `(distance ${sig(ra.g.claims.kToApCp)}, holds=${ra.checks.kOnApCp}), the diagonals still cross at one point ` +
            `(gap ${sig(ra.g.claims.diagonalGap)}), and the tangent lengths are still equal=${ra.tangentLengthsEqual}. ${NO_GAME}`;
        return {
          before: view(rb),
          after: view(ra),
          drag: {
            point: handleRaw,
            to: pt(to),
            from,
            landedAt: landed,
            movedDistance: moved(handlePoint(rb.g, handleRaw), handlePoint(ra.g, handleRaw)),
          },
          meetingsMoved: {
            M: moved(rb.g.M, ra.g.M),
            K: moved(rb.g.K, ra.g.K),
            P: moved(rb.g.P, ra.g.P),
          },
          resultBefore: C.result(before),
          resultAfter: C.result(after),
          note,
        };
      },
    },
  };
}

/* ---------------------------------------------------------- saved positions */

function requiredSavedPoint(state: Json, key: string): Pt {
  if (!(key in state)) {
    throw new Error(
      `saved Two Quadris position is missing "${key}" (the page saves O, R, radius, angles, A, B, C, D, ` +
      `the derived corners Ap-Dp, M, K, P, valid, options and claims with Track.state)`,
    );
  }
  return readPoint(state[key], `saved "${key}"`);
}

/** A saved point checked against the core's: null when the page saved no such key. */
function pointCheck(state: Json, key: string, expected: Pt | null): boolean | null {
  if (!(key in state)) return null;
  const raw = state[key];
  if (raw === null || raw === undefined) return expected === null;
  if (expected === null) return false;
  let saved: Pt;
  try {
    saved = readPoint(raw, `saved "${key}"`);
  } catch {
    return false;
  }
  const scale = Math.max(1, Math.abs(saved.x), Math.abs(saved.y), Math.abs(expected.x), Math.abs(expected.y));
  return Math.hypot(saved.x - expected.x, saved.y - expected.y) <= 1e-6 * scale;
}

/** A saved number checked against the core's: null when the page saved no such key. */
function numberCheck(state: Json, key: string, expected: number | null): boolean | null {
  if (!(key in state)) return null;
  const raw = state[key];
  if (raw === null || raw === undefined) return expected === null;
  if (expected === null || typeof raw === "boolean" || typeof raw === "object") return false;
  const n = Number(raw);
  return Number.isFinite(n) && nearNumber(n, expected);
}

function claimsCheck(state: Json, expected: Claims): boolean | null {
  if (!("claims" in state)) return null;
  const raw = state.claims;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  const o = raw as Json;
  const keys = ["diagonalGap", "mToBpDp", "kToApCp", "uToMK", "vToMK"] as const;
  const present = keys.filter((k) => k in o);
  if (!present.length) return null;
  return present.every((k) => numberCheck(o, k, expected[k]) === true);
}

function savedClaimsView(state: Json): Claims | null {
  if (!("claims" in state)) return null;
  const raw = state.claims;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Json;
  const num = (k: string): number | null => {
    const v = o[k];
    if (v === null || v === undefined || typeof v === "boolean" || typeof v === "object") return null;
    const n = Number(v);
    return Number.isFinite(n) ? sig(n) : null;
  };
  return {
    diagonalGap: num("diagonalGap"), mToBpDp: num("mToBpDp"), kToApCp: num("kToApCp"),
    uToMK: num("uToMK"), vToMK: num("vToMK"),
  };
}

/**
 * Echo the saved fields, then rebuild the picture with the core: the page's
 * own drag rules through move() for O, R and A-D (projected and clamped as
 * on the page), with the saved radius, angles, derived corners, valid flag
 * and claims cross-checked against what the core recomputes. The page does
 * not save explored, so no result is claimed for the rebuilt picture.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Quadris state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Two Quadris position must be an object with O, R, radius, angles and A, B, C, D points (the fields the page saves with Track.state)");
  }
  const C = core();

  const O = requiredSavedPoint(state, "O");
  const R = requiredSavedPoint(state, "R");
  const inner = {} as Record<"A" | "B" | "C" | "D", Pt>;
  for (const k of KEYS) inner[k] = requiredSavedPoint(state, k);
  if (C.dist(R, O) <= 1e-9) {
    throw new Error('saved "R" coincides with centre O: the page keeps R at the radius from O, so its direction is undefined here');
  }
  for (const k of KEYS) {
    if (C.dist(inner[k], O) <= 1e-9) {
      throw new Error(`saved "${k}" coincides with centre O: a point on the circle has a direction from O, this one does not`);
    }
  }

  // Redundant saved fields: tolerated when absent, refused when malformed.
  let savedRadius: number | null = null;
  if ("radius" in state) {
    savedRadius = coord(state.radius, 'saved "radius"');
    if (savedRadius <= 0) throw new Error(`saved "radius" must be a positive number of board units, got ${JSON.stringify(state.radius)}`);
  }
  let savedAngles: Angles | null = null;
  if ("angles" in state) {
    const raw = state.angles;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error(`saved "angles" must be an object with A, B, C and D angles in radians, got ${JSON.stringify(raw)}`);
    }
    const o = raw as Json;
    savedAngles = {} as Angles;
    for (const k of KEYS) {
      if (!(k in o)) throw new Error(`saved "angles" is missing "${k}" (the page saves all four angles)`);
      savedAngles[k] = coord(o[k], `saved "angles.${k}"`);
    }
  }
  let options: Options;
  if ("options" in state && state.options !== undefined) {
    if (state.options === null) throw new Error('saved "options" must be an object with names, extendLines and diagonals booleans');
    options = readOptions(state.options, "saved position");
  } else {
    options = C.start().options;
  }

  let s = C.move(C.start(options), "O", O);
  s = C.move(s, "R", R);
  for (const k of KEYS) s = C.move(s, k, inner[k]);

  const r = reading(C, s);
  const g = r.g;
  if (!pt(g.O) || !pt(g.R) || !pt(g.A) || !pt(g.B) || !pt(g.C) || !pt(g.D)) {
    throw new Error("saved Two Quadris position has a point the core cannot rebuild (non-finite centre, radius point or circle point)");
  }

  const savedAngleMaxDiff = savedAngles
    ? round(Math.max(...KEYS.map((k) => Math.abs(angleDiffDeg(savedAngles![k], s.angles[k])))))
    : null;
  const savedChecks: Record<string, boolean | null> = {
    O: pointCheck(state, "O", g.O),
    R: pointCheck(state, "R", g.R),
    radius: savedRadius === null ? null : numberCheck(state, "radius", g.radius),
    angles: savedAngles === null ? null : savedAngleMaxDiff !== null && savedAngleMaxDiff <= 1e-4,
    A: pointCheck(state, "A", g.A),
    B: pointCheck(state, "B", g.B),
    C: pointCheck(state, "C", g.C),
    D: pointCheck(state, "D", g.D),
    Ap: pointCheck(state, "Ap", g.Ap),
    Bp: pointCheck(state, "Bp", g.Bp),
    Cp: pointCheck(state, "Cp", g.Cp),
    Dp: pointCheck(state, "Dp", g.Dp),
    M: pointCheck(state, "M", g.M),
    K: pointCheck(state, "K", g.K),
    P: pointCheck(state, "P", g.P),
    valid: "valid" in state ? state.valid === g.valid : null,
    claims: claimsCheck(state, g.claims),
  };
  const present = Object.values(savedChecks).filter((v) => v !== null);
  const savedAgreesWithCore = present.length > 0 ? present.every(Boolean) : null;

  const v = view(r);
  return {
    ...state,
    stateVersion,
    O: v.O,
    R: v.R,
    radius: v.radius,
    anglesDegrees: v.anglesDegrees,
    gapsDegrees: v.gapsDegrees,
    points: v.points,
    meetings: v.meetings,
    valid: v.valid,
    claims: v.claims,
    checks: v.checks,
    tangentLengths: v.tangentLengths,
    tolerance: v.tolerance,
    options: s.options,
    description: v.description,
    savedRadius,
    savedAnglesDegrees: savedAngles
      ? { A: round(normDeg(savedAngles.A)), B: round(normDeg(savedAngles.B)), C: round(normDeg(savedAngles.C)), D: round(normDeg(savedAngles.D)) }
      : null,
    savedAngleMaxDifferenceDegrees: savedAngleMaxDiff,
    savedClaims: savedClaimsView(state),
    savedChecks,
    savedAgreesWithCore,
    reading: v,
    note:
      "Track.state saved O, R, radius, angles, the inner points A-D, the derived corners A'-D', M, K, P, valid, display options and the claim distances; " +
      "the core rebuilds the same picture by dragging O, R and A-D to those saved points through its own move() (so A-D are projected onto the rebuilt circle and O/R are clamped as on the page), " +
      `and the saved radius, angles (largest difference ${savedAngleMaxDiff} degrees), derived points, valid flag and claims are cross-checked against it (savedAgreesWithCore=${savedAgreesWithCore}). ` +
      `Rebuilt: radius ${v.radius}, M on B'D'=${r.checks.mOnBpDp} (distance ${sig(g.claims.mToBpDp)}), K on A'C'=${r.checks.kOnApCp} ` +
      `(distance ${sig(g.claims.kToApCp)}), diagonals together at P=${r.checks.diagonalsCrossAtOnePoint} (gap ${sig(g.claims.diagonalGap)}), tangent lengths equal=${r.tangentLengthsEqual}. ` +
      "The page does not save explored, so this reading claims no result. " +
      readingNote(r),
  };
}
