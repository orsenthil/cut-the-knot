/*
 * run_game_logic actions and saved-position reader for Perp Bi In Quadri.
 *
 * The real core is perp-bi-in-quadri/perp-bi-in-quadri-core.js, copied into
 * src/generated/cores/ at build time. At each corner A, B, C, D of a
 * quadrilateral the applet draws the angle bisector or (in its default
 * External setting) the line at right angles to it. Neighbouring lines meet
 * at X, Y, Z, W; the red circle through them has centre M, and the pink
 * perpendiculars from X, Y, Z, W to the four sides bound a quadrilateral with
 * an incircle centred at that same M. Every number below is measured by that
 * core, with only the printed values rounded. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  width: number;
  height: number;
  A: Pt; B: Pt; C: Pt; D: Pt;
  internal: boolean;
  names: boolean;
  angles: boolean;
  incircle: boolean;
  moves: number;
  explored: boolean;
};
type Geometry = {
  vertices: Record<string, Pt>;
  internal: Record<string, Pt>;
  rays: Record<string, Pt>;
  crossings: Record<string, Pt>;
  M: Pt;
  radius: number;
  circle: { c: Pt; r: number };
  feet: Record<string, Pt>;
  perpLines: Record<string, { a: Pt; b: Pt }>;
  inFeet: Record<string, Pt>;
  inradius: number;
  nan: Record<string, boolean>;
};
type Measurements = {
  degenerate: boolean;
  bisectError: number | null;
  cyclicError: number | null;
  tangentError: number | null;
  sharedCentreError: number | null;
  feetError: number | null;
  scale: number;
};
type Move = { type: string; name?: string; value?: boolean; point?: Pt };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  HANDLES: string[];
  CROSSINGS: string[];
  SIDES: Record<string, string[]>;
  OPTIONS: string[];
  clampPoint(p: Pt, width?: number, height?: number): Pt | null;
  start(options?: Json): State;
  compute(state: State): Geometry;
  measurements(state: State): Measurements;
  legalMoves(state: State): Move[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
};

const core = (): Core => cores["perp-bi-in-quadri"].PerpBiInQuadriCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const distance = (p: Pt, q: Pt): number =>
  p && q && Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(q.x) && Number.isFinite(q.y)
    ? Math.hypot(p.x - q.x, p.y - q.y)
    : NaN;

const CYCLIC_NOTE =
  "The page's red circle passes through X, Y, Z and W. The core finds its centre M from X, Y and Z and draws its radius as the mean of MX, MY and MZ, an applet quirk that leaves W out of the radius. cyclicError is the largest gap between a crossing's distance from M and that radius, divided by the board scale; below tolerance it confirms the page's claim that XYZW is cyclic.";
const INCIRCLE_NOTE =
  "The feet X', Y', Z', W' of the perpendiculars from X, Y, Z, W onto AB, BC, CD, DA bound a quadrilateral, and X1..W1 are the feet from M onto those four lines. centreToInFeet are the four distances MX1..MW1 measured from the core's own points; the applet's orange radius is their mean. tangentError is the spread of the four distances from M to the pink lines and sharedCentreError the gap between the circumcentre of XYZW and the drawn M, both divided by the board scale: small values mean one incircle with the same centre as the red circle.";
const MODE_NOTE =
  "The applet's checkbox group starts on External: it draws the line at right angles to each internal angle bisector. Internal draws the bisectors themselves. The same two circle claims are measured in either setting, though the crossings and radii are different.";

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function dimArg(args: Json, key: string, fallback: number): number {
  const n = Math.floor(numArg(args, key, fallback));
  if (n < 3) throw new Error(`argument "${key}" must be a board size of at least 3, got ${JSON.stringify(args[key])}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function countArg(args: Json, key: string): number {
  const n = Math.trunc(numArg(args, key, 0));
  if (n < 0) throw new Error(`argument "${key}" must be a non-negative count, got ${JSON.stringify(args[key])}`);
  return n;
}

/** A corner as [x, y] or { x, y }, with finite coordinates. */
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

/** A real core state: omitted corners keep the applet's Reset() layout. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of corners and options");
  const width = dimArg(args, "width", C.WIDTH);
  const height = dimArg(args, "height", C.HEIGHT);
  const fresh = C.start({ width, height });
  const clamp = (p: Pt): Pt => {
    const q = C.clampPoint(p, width, height);
    if (!q) throw new Error("a corner is not a finite point on the board");
    return q;
  };
  return {
    width,
    height,
    A: clamp(pointArg(args, "A", fresh.A)),
    B: clamp(pointArg(args, "B", fresh.B)),
    C: clamp(pointArg(args, "C", fresh.C)),
    D: clamp(pointArg(args, "D", fresh.D)),
    internal: boolArg(args, "internal", fresh.internal),
    names: boolArg(args, "names", fresh.names),
    angles: boolArg(args, "angles", fresh.angles),
    incircle: boolArg(args, "incircle", fresh.incircle),
    moves: countArg(args, "moves"),
    explored: boolArg(args, "explored", false),
  };
}

/** Everything the actions and position() say about one drawing. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const m = C.measurements(s);
  const tolerance = 1e-7;
  const holds = (v: number | null): boolean => v !== null && v < tolerance;
  const claims = {
    bisectors: holds(m.bisectError),
    crossingsCyclic: holds(m.cyclicError),
    incircleTangent: holds(m.tangentError),
    sameCentre: holds(m.sharedCentreError),
    feetPerpendicular: holds(m.feetError),
    allHold: holds(m.bisectError) && holds(m.cyclicError) && holds(m.tangentError) &&
      holds(m.sharedCentreError) && holds(m.feetError),
  };
  const corners = Object.fromEntries(C.HANDLES.map((k) => [k, pt(s[k as keyof State] as Pt)]));
  const crossings = Object.fromEntries(C.CROSSINGS.map((k) => [k, pt(g.crossings[k])]));
  const rays = Object.fromEntries(C.HANDLES.map((k) => [k, pt(g.rays[k])]));
  const feet = Object.fromEntries(C.CROSSINGS.map((k) => [k, pt(g.feet[k])]));
  const inFeet = Object.fromEntries(["X1", "Y1", "Z1", "W1"].map((k) => [k, pt(g.inFeet[k])]));
  const centreToInFeet = Object.fromEntries(
    ["X1", "Y1", "Z1", "W1"].map((k) => [k, sig(distance(g.M, g.inFeet[k]))]),
  );
  return {
    mode: s.internal ? "internal" : "external",
    board: { width: s.width, height: s.height },
    corners,
    rays,
    crossings,
    sides: Object.fromEntries(C.CROSSINGS.map((k) => [k, C.SIDES[k].join("")])),
    circumcentre: pt(g.M),
    circumcircleRadius: r6(g.radius),
    feet,
    inFeet,
    centreToInFeet,
    inradius: r6(g.inradius),
    drawn: { ...g.nan },
    errors: {
      bisect: sig(m.bisectError),
      cyclic: sig(m.cyclicError),
      tangent: sig(m.tangentError),
      sharedCentre: sig(m.sharedCentreError),
      feet: sig(m.feetError),
      scale: r6(m.scale),
    },
    tolerance,
    degenerate: m.degenerate,
    claims,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const SAVED_ARGS =
  '{"A":[204,226],"B":[352,286],"C":[400,146],"D":[260,146],"internal":false}';

export function actions(): GameActions {
  return {
    cyclic_crossings: {
      describe:
        "For quadrilateral corners A, B, C, D as [x, y] points (or {x, y} objects) in the page's 560 x 500 board, with y increasing downwards, rebuild the four corner bisectors with the real core and meet neighbouring ones at X = AB, Y = BC, Z = CD and W = DA. Pass internal: true to use the bisectors themselves, or leave it false for the applet's default External setting, which uses their perpendiculars. It returns the crossings, their centre M, the drawn red radius (the mean of MX, MY and MZ, a faithful applet quirk) and the core's exact scaled cyclic and bisector errors: below tolerance they confirm the page's claim that XYZW is cyclic. Omitted corners keep the Reset layout; degenerate shapes are reported rather than measured.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: `${CYCLIC_NOTE} ${MODE_NOTE}` };
      },
    },

    incircle_shared_centre: {
      describe:
        "For the same corners A, B, C, D and bisector setting, drop perpendiculars from X, Y, Z, W to AB, BC, CD, DA, find their feet X', Y', Z', W' and then the feet X1..W1 from M onto those four pink lines. It returns those feet from the real core, the four distances MX1..MW1 measured from the core's points, the drawn orange radius (the mean of those four distances) and the scaled tangent and shared-centre errors. Equal distances and small errors confirm the page's claim that the feet quadrilateral has an incircle whose centre is the same M as the red circle through X, Y, Z, W.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: `${INCIRCLE_NOTE} ${MODE_NOTE}` };
      },
    },

    compare_bisectors: {
      describe:
        "Run the real core twice on the same corners A, B, C, D: once with internal angle bisectors and once with the perpendiculars the applet calls External. It reports each mode's crossings, centre M, circle and inradius, the scaled cyclic and tangent errors, and whether the page's claims hold in both modes, so a tutor can show that the two different quadrilaterals each have both circles with one shared centre. The crossings differ even when both sets of claims hold; a degenerate mode is reported instead of measured.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const internal = reading(C, { ...s, internal: true });
        const external = reading(C, { ...s, internal: false });
        return {
          corners: internal.corners,
          board: internal.board,
          internal,
          external,
          tolerance: internal.tolerance,
          bothHold: internal.claims.allHold && external.claims.allHold,
          note: `${MODE_NOTE} ${CYCLIC_NOTE} ${INCIRCLE_NOTE}`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Perp Bi In Quadri state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    // The fields the page saved: four draggable corners and the four
    // checkboxes, with the board size and the play counters.
    width: s.width,
    height: s.height,
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
    internal: s.internal,
    names: s.names,
    angles: s.angles,
    incircle: s.incircle,
    moves: s.moves,
    explored: s.explored,
    mode: s.internal ? "internal" : "external",
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the board size, the four dragged corners, the bisector and display checkboxes, the move count and the explored flag; the core rebuilds all four bisectors, their crossings, the circumcircle and the perpendicular feet from those fields. "
        + `${CYCLIC_NOTE} ${INCIRCLE_NOTE}`,
    },
  };
}
