/*
 * run_game_logic actions and saved-position reader for Problem With Reflections.
 *
 * The real core is problem-with-reflections/problem-with-reflections-core.js,
 * copied into src/generated/cores/ at build time. A sits inside an angle made
 * by two blue sides; B and C slide along those sides and the walk A-B-C-A is
 * measured. Reflecting A in the sides gives A0 and A1, so AB = A0B and
 * AC = A1C: the walk is a broken line A0-B-C-A1, never shorter than A0A1,
 * with equality exactly at the crossings of A0A1 with the two sides. Every
 * number below is measured by that core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Side = { a: Pt; b: Pt; rider: Pt; t: number };
type State = {
  P1a: Pt; P2a: Pt; P1b: Pt; P2b: Pt; A: Pt; B: Pt; C: Pt;
  tB: number; tC: number; showMirrors: boolean; explored: boolean; moves: number;
};
type Optimal = { B: Pt | null; C: Pt | null; tB: number | null; tC: number | null; inSegments: boolean };
type Compute = {
  sides: [Side, Side];
  A0: Pt; A1: Pt; vertex: Pt | null;
  target: number; perimeter: number; broken: number;
  optimal: Optimal; scale: number; gap: number; onShortestPath: boolean;
  angle: number; radius: number; formula: number;
  triangle: { A: Pt; B: Pt; C: Pt };
  mirrorLines: { a: Pt; b: Pt }[];
};
type Move = { type: string; name?: string; point?: Pt; index?: number; show?: boolean };
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number; TOL: number;
  END_NAMES: string[]; RIDER_NAMES: string[]; HANDLES: string[];
  start(options?: Json): State;
  compute(s: State): Compute;
  legalMoves(s: State): Move[];
  move(s: State, m: Move): State | null;
  result(s: State): string | null;
  side(s: State, i: number): Side;
  riders(s: State): State;
  reproject(s: State, i: number): State | null;
  reflect(p: Pt, a: Pt, b: Pt): Pt;
  clampPoint(p: Pt): Pt | null;
  dist(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  dot(p: Pt, q: Pt): number;
};

const core = (): Core => cores["problem-with-reflections"].ProblemWithReflectionsCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A number argument, with a finite check and a fixed default. */
function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

/** A point argument as [x, y] or { x, y }, with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

const END_KEYS = ["P1a", "P2a", "P1b", "P2b"] as const;

/**
 * A real core state. Omitted handles keep the core's opening picture, with
 * jitter/tB/tC fixed so an action is reproducible; an end or A may be given
 * as [x, y] or { x, y } in the page's 600 x 450 board (y downward).
 */
function readState(C: Core, args: Json, strict = false): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points and parameters");
  for (const key of [...END_KEYS, "A", "B", "C", "tB", "tC"]) {
    if (strict && args[key] === undefined) throw new Error(`saved position is missing "${key}"`);
  }
  const s = C.start({
    jitter: numArg(args, "jitter", 0.5),
    tB: numArg(args, "tB", 0.5),
    tC: numArg(args, "tC", 0.5),
    showMirrors: args.showMirrors === undefined || args.showMirrors === null ? true : Boolean(args.showMirrors),
  });
  for (const key of END_KEYS) s[key] = C.clampPoint(pointArg(args, key, s[key])) ?? s[key];
  s.A = C.clampPoint(pointArg(args, "A", s.A)) ?? s.A;
  const next = C.riders(s);
  next.moves = Math.trunc(numArg(args, "moves", 0));
  next.explored = args.explored === true;
  return next;
}

/** The unclamped project parameter of p on the line a-b (the core clamps its own). */
function rawParameter(C: Core, p: Pt | null, a: Pt, b: Pt): number | null {
  if (!p) return null;
  const d = C.sub(a, b);
  const len2 = C.dot(d, d);
  return len2 ? -C.dot(d, C.sub(b, p)) / len2 : null;
}

const TOL = 1e-6;

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const AB = C.dist(s.A, s.B);
  const A0B = C.dist(g.A0, s.B);
  const AC = C.dist(s.A, s.C);
  const A1C = C.dist(g.A1, s.C);
  const scale = Math.max(1, g.scale);
  const unfoldingHolds =
    Math.abs(AB - A0B) < TOL * scale && Math.abs(AC - A1C) < TOL * scale &&
    Math.abs(g.perimeter - g.broken) < TOL * scale;
  const lowerBoundHolds = g.perimeter >= g.target - TOL * scale;
  const imagesEqualRadius = g.vertex !== null &&
    Math.abs(C.dist(g.vertex, g.A0) - C.dist(g.vertex, g.A1)) < TOL * scale &&
    Math.abs(C.dist(g.vertex, g.A0) - g.radius) < TOL * scale;
  const formulaMatches = Math.abs(g.formula - g.target) < TOL * scale;
  const rb = rawParameter(C, g.optimal.B, g.sides[0].a, g.sides[0].b);
  const rc = rawParameter(C, g.optimal.C, g.sides[1].a, g.sides[1].b);
  const onSegments = rb !== null && rc !== null && rb >= 0 && rb <= 1 && rc >= 0 && rc <= 1;
  return {
    handles: {
      P1a: pt(s.P1a), P2a: pt(s.P2a), P1b: pt(s.P1b), P2b: pt(s.P2b),
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
    },
    images: { A0: pt(g.A0), A1: pt(g.A1) },
    vertex: pt(g.vertex),
    lengths: {
      AB: r6(AB), A0B: r6(A0B), BC: r6(C.dist(s.B, s.C)), A1C: r6(A1C),
      perimeter: r6(g.perimeter), broken: r6(g.broken), target: r6(g.target), gap: r6(g.gap),
    },
    unfoldingHolds,
    lowerBoundHolds,
    optimal: {
      B: pt(g.optimal.B), C: pt(g.optimal.C),
      rawParameterB: rb === null ? null : r6(rb),
      rawParameterC: rc === null ? null : r6(rc),
      clampedParameterB: g.optimal.tB === null ? null : r6(g.optimal.tB),
      clampedParameterC: g.optimal.tC === null ? null : r6(g.optimal.tC),
      crossingsExist: g.optimal.inSegments,
      onSegments,
    },
    angleDeg: r6(g.angle * 180 / Math.PI),
    radiusOA: r6(g.radius),
    formula2OAsinTheta: r6(g.formula),
    formulaMatches,
    imagesEqualRadius,
    onShortestPath: g.onShortestPath,
    scale: r6(g.scale),
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const UNFOLD_NOTE =
  "Reflection unfolding: because B and C lie on their mirror lines, AB = A0B and AC = A1C, so the walk AB+BC+CA equals the broken line A0B+BC+A1C. The triangle inequality then gives AB+BC+CA >= A0A1, with equality at the crossings of A0A1 with the two sides.";
const TYPO_NOTE =
  "The original applet's formula line prints != where the very next sentence, and this core, give >=; equality really happens (the page's own test found 720 such pictures). The >= bound and its equality case are what this action measures.";
const FORMULA_NOTE =
  "Both reflected images stay OA from the corner O, and the angle between them is twice the angle of the wedge holding A, so A0A1 = 2*OA*sin(theta). Only the distance OA matters, not where A sits inside the corner.";
const CROSSING_NOTE =
  "The page requires an acute angle: then the crossings of A0A1 with the two sides lie on the rays bounding the corner and give the shortest walk. At a right angle they fall on the corner O; for a wider angle they leave those rays, so the best walk goes through the corner. rawParameter is the crossing's position on the infinite line; the core clamps its own rider parameter to the drawn segment [0,1].";

const DEFAULT_ARGS = "{}";
const WITH_A_ARGS = '{"A":[150,141],"tB":0.5,"tC":0.5}';

export function actions(): GameActions {
  return {
    unfold_and_bound: {
      describe:
        "Build the picture (optional A, four side ends P1a/P2a/P1b/P2b as [x,y] or {x,y}, and tB/tC parameters; defaults are the core's opening positions) and measure the walk A-B-C-A against its unfolding A0-B-C-A1 and the straight segment A0A1. Reports the two reflection equalities, that the walk is at least A0A1, and whether the current B, C reach equality; the applet's printed != is a typo for this >= bound.",
      args: DEFAULT_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: `${UNFOLD_NOTE} ${TYPO_NOTE}` };
      },
    },

    shortest_walk: {
      describe:
        "Use the core's Shortest Path move to slide B and C onto the crossings of A0A1 with the two sides, then re-measure, so the walk's length drops to exactly A0A1 (gap zero). Compares the arbitrary starting B, C with the optimum; the move is rejected when the straight segment misses both drawn sides.",
      args: WITH_A_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const before = reading(C, s);
        const next = C.move(s, { type: "shortest" });
        if (!next) throw new Error("the straight mirror path misses the drawn sides; drag an end first");
        const after = reading(C, next);
        return {
          before: {
            B: before.handles.B, C: before.handles.C,
            perimeter: before.lengths.perimeter, target: before.lengths.target,
            gap: before.lengths.gap, onShortestPath: before.onShortestPath,
          },
          after: {
            B: after.handles.B, C: after.handles.C,
            perimeter: after.lengths.perimeter, target: after.lengths.target,
            gap: after.lengths.gap, onShortestPath: after.onShortestPath,
          },
          moveLegal: true,
          moves: after.moves,
          result: after.result,
          reachesTheBound: after.lowerBoundHolds && Math.abs(after.lengths.gap) < TOL * Math.max(1, after.scale),
          note: UNFOLD_NOTE,
        };
      },
    },

    angle_formula: {
      describe:
        "Measure the corner where the two sides meet, the distance OA, and the wedge angle theta containing A, then check the core's shortest length against 2*OA*sin(theta) and that both reflected images are OA from the corner. Optional A and side ends set the picture; the formula says A's position inside the corner does not matter, only its distance from O.",
      args: DEFAULT_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        return {
          angleDeg: r.angleDeg,
          radiusOA: r.radiusOA,
          formula2OAsinTheta: r.formula2OAsinTheta,
          shortestLength: r.lengths.target,
          formulaMatches: r.formulaMatches,
          imagesEqualRadius: r.imagesEqualRadius,
          images: r.images,
          vertex: r.vertex,
          note: FORMULA_NOTE,
        };
      },
    },

    crossing_condition: {
      describe:
        "Locate the two best points where A0A1 crosses the sides and report their unclamped positions along each infinite side beside the core's clamped rider parameters, with the wedge angle in degrees and whether those crossings lie on the drawn segments. Optional A and side ends set the picture; an acute corner puts the crossings on the rays and realises the minimum, a wider one pushes them off the rays.",
      args: DEFAULT_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const r = reading(C, s);
        return {
          angleDeg: r.angleDeg,
          isAcute: Number.isFinite(r.angleDeg) && r.angleDeg < 90,
          vertex: r.vertex,
          optimal: r.optimal,
          shortestLength: r.lengths.target,
          onShortestPath: r.onShortestPath,
          note: CROSSING_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Problem With Reflections state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, true);
  const r = reading(C, s);
  // The page saved B and C as well as tB/tC; a valid position has them agree.
  const savedB = pointArg(state, "B", s.B);
  const savedC = pointArg(state, "C", s.C);
  const ridersMatch = C.dist(savedB, s.B) < TOL * Math.max(1, r.scale)
    && C.dist(savedC, s.C) < TOL * Math.max(1, r.scale);
  return {
    stateVersion,
    P1a: r.handles.P1a, P2a: r.handles.P2a, P1b: r.handles.P1b, P2b: r.handles.P2b,
    A: r.handles.A, B: r.handles.B, C: r.handles.C,
    tB: r6(s.tB), tC: r6(s.tC),
    showMirrors: s.showMirrors,
    moves: r.moves,
    explored: r.explored,
    ridersMatch,
    reading: {
      ...r,
      note:
        "Track.state saves the four side ends, A, the two rider points and their segment parameters, plus the mirror toggle, move count and explored flag. "
        + `${UNFOLD_NOTE} ${TYPO_NOTE} ${FORMULA_NOTE} ${CROSSING_NOTE}`,
    },
  };
}
