/*
 * run_game_logic actions and saved-position reader for Parahexagon.
 *
 * The real core is parahexagon/parahexagon-core.js, copied into
 * src/generated/cores/ at build time. Six corners P1..P6 make six centres
 * Q1..Q6: each Qi is the average (the applet's BaryCenter) of Pi and its two
 * neighbours. Sliding the three-corner window drops P(i-1) and picks up
 * P(i+2), so Q(i+1) - Qi = (P(i+2) - P(i-1))/3 and the side opposite it is
 * its negative. The same average lies two thirds along each median, which is
 * what the Cycle and Hint controls show. Every measurement below comes from
 * that core; only the numbers we print are rounded. See _shared.ts for shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  P: Pt[];
  jitters: number[];
  cycle: number;
  hint: boolean;
  moves: number;
  explored: boolean;
};
type Compute = {
  n: number;
  P: Pt[];
  Q: Pt[];
  diagonals: { a: Pt; b: Pt }[];
  medians: { a: Pt; b: Pt }[];
  triangle: { vertices: Pt[]; sides: { a: Pt; b: Pt }[] } | null;
  marker: { point: Pt; nan: boolean } | null;
};
type Residuals = { para: number; third: number; median: number; scale: number };
type Core = {
  N: number;
  WIDTH: number;
  HEIGHT: number;
  CYCLES: number;
  MIDDLE: number[];
  NAMES: string[];
  start(options?: Json): State;
  compute(s: State): Compute;
  residuals(s: State): Residuals;
  centroid(P: Pt[], i: number): Pt;
  windowCentroid(P: Pt[], i: number, size: number): Pt;
  fromJitters(jitters: number[]): Pt[];
  result(s: State): string | null;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  cross(p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  finite(p: Pt): boolean;
};

const core = (): Core => cores["parahexagon"].ParahexagonCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null => (Number.isFinite(v) ? Number(v.toExponential(3)) : null);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const vec = (p: Pt): Pt => pt(p) ?? { x: NaN, y: NaN };
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const tolerance = 1e-8;

const CENTROID_NOTE =
  "For each corner Pi, the applet's BaryCenter(i) averages Pi-1, Pi and Pi+1 (indices wrapping) to give the centroid Qi of that three-corner triangle; joining Q1..Q6 in order is the blue inner hexagon. The page's opening hexagon puts one corner in each 60-degree wedge of a circle, which the core rebuilds from six jitters in [0, 1]; an explicit P list replaces those corners exactly as a drag does. There is nothing to win: the picture counts as explored after one change.";
const SLIDE_NOTE =
  "Moving from Qi to Q(i+1) slides the averaging window one corner along, dropping Pi-1 and picking up Pi+2, so Q(i+1) - Qi = (Pi+2 - Pi-1)/3; three steps later the opposite side is the negative of that vector. The action prints both vectors and their distance for all six steps, plus the page's sharper claim that the side between the centres of triangles P4P5P6 and P5P6P1 is one third of P1P4.";
const OPPOSITE_NOTE =
  "A hexagon whose opposite sides are parallel and equal is the six-sided analogue of a parallelogram. The core measures each side Q(i)Q(i+1) against its opposite Q(i+3)Q(i+4): their vector sum should vanish and their cross product should be zero. The same window average with size 2 on any quadrilateral gives the midpoints of its sides, whose quadrilateral is the Varignon parallelogram — the four-corner special case of the same identity.";
const MEDIAN_NOTE =
  "A centroid lies two thirds of the way from a vertex along its median, which is why the applet finds it by intersecting two medians. Cycle n+1 shows the triangle Pi-1, Pi, Pi+1 and marks its centre; Hint adds the three opposite-corner lines and, at Cycle n+1, the two medians from Pi-1 and Pi+2 to the midpoint of PiPi+1. When three neighbours are collinear those two medians can be parallel, the core's old intersection routine returns NaN, and the page simply hides the dot — the centroids and the parahexagon are still drawn.";
const POSITION_NOTE =
  "Track.state saves the six corners P, the six jitters that set the opening circle positions, the Cycle setting, the Hint flag, the move count and the explored flag. The core rebuilds the same picture from those corners and re-measures its six centres, its six sides, the 1/3 and opposite-side residuals, and the Cycle triangle's median intersection.";
const SAMPLE_ARGS =
  '{"P":[[0,0],[30,0],[30,30],[0,30],[-15,15],[15,-15]],"cycle":2,"hint":true,"moves":3,"explored":true}';
const DEFAULT_QUAD: Pt[] = [{ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 30, y: 30 }, { x: 0, y: 20 }];

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string): Pt {
  const v = args[key];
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

/** A list of exactly `length` points; used for both the hexagon and a quad. */
function pointListArg(args: Json, key: string, length: number): Pt[] {
  const v = args[key];
  if (!Array.isArray(v) || v.length !== length) {
    throw new Error(`argument "${key}" must be an array of ${length} points`);
  }
  return v.map((_, i) => pointArg({ p: v[i] }, "p"));
}

/** Six finite jitters, as the page's random opening uses one per corner. */
function jittersArg(args: Json, key: string, fallback: number[]): number[] {
  const v = args[key];
  if (v === undefined || v === null) return fallback.slice();
  if (!Array.isArray(v) || v.length !== 6 || !v.every((u) => Number.isFinite(Number(u)))) {
    throw new Error(`argument "${key}" must be six finite numbers`);
  }
  return v.map(Number);
}

function intArg(args: Json, key: string, fallback: number, min: number, max: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be an integer between ${min} and ${max}, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

/** A real core state; absent corners come from jitters or the opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of corners, jitters and options");
  const jitters = jittersArg(args, "jitters", C.MIDDLE);
  const P = args.P === undefined || args.P === null ? C.fromJitters(jitters) : pointListArg(args, "P", C.N);
  const s = C.start({ jitters });
  s.P = P;
  s.cycle = intArg(args, "cycle", 0, 0, C.CYCLES - 1);
  s.hint = boolArg(args, "hint", false);
  s.moves = intArg(args, "moves", 0, 0, Number.MAX_SAFE_INTEGER);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** The saved position is stricter: a reader must not invent the corners. */
function readSavedState(C: Core, state: Json): State {
  if (!isPlain(state)) throw new Error("saved state must be an object");
  if (!Array.isArray(state.P)) throw new Error("saved state has no P corners");
  return readState(C, state);
}

/** Everything the actions and position() say about one rebuilt picture. */
function measure(C: Core, s: State) {
  const g = C.compute(s);
  const r = C.residuals(s);
  const centres = g.Q.map((q, i) => ({
    name: "Q" + (i + 1),
    triangle: [C.NAMES[(i - 1 + C.N) % C.N], C.NAMES[i], C.NAMES[(i + 1) % C.N]].join(", "),
    point: pt(q),
  }));
  const sides = Array.from({ length: C.N }, (_, i) => {
    const a = g.Q[i], b = g.Q[(i + 1) % C.N];
    const c = g.Q[(i + 3) % C.N], d = g.Q[(i + 4) % C.N];
    const v = C.sub(b, a), opp = C.sub(d, c);
    const mismatch = C.dist(C.add(v, opp), { x: 0, y: 0 });
    return {
      side: `Q${i + 1}->Q${(i + 1) % C.N + 1}`,
      opposite: `Q${(i + 3) % C.N + 1}->Q${(i + 4) % C.N + 1}`,
      vector: vec(v),
      length: r6(C.dist(a, b)),
      oppositeVector: vec(opp),
      oppositeLength: r6(C.dist(c, d)),
      summedVectors: vec(C.add(v, opp)),
      cross: sig(C.cross(v, opp)),
      match: mismatch < tolerance,
    };
  });
  const marker = g.marker
    ? { drawn: !g.marker.nan && C.finite(g.marker.point), nan: g.marker.nan === true, point: pt(g.marker.point) }
    : null;
  const cycle = g.n >= 0 ? {
    n: g.n + 1,
    triangle: g.triangle ? g.triangle.vertices.map(pt) : null,
    centre: pt(g.Q[g.n]),
    marker,
    distanceCentreToMarker: marker && marker.drawn && g.marker ? sig(C.dist(g.marker.point, g.Q[g.n])) : null,
  } : null;
  return {
    corners: s.P.map((p, i) => ({ name: C.NAMES[i], point: pt(p) })),
    centres,
    sides,
    residuals: {
      oppositeSides: sig(r.para),
      slidingThird: sig(r.third),
      medianTwoToOne: sig(r.median),
      scale: r6(r.scale),
      tolerance,
      allHold: r.para < tolerance && r.third < tolerance && r.median < tolerance,
    },
    cycle,
    guides: { oppositeCornerLines: g.diagonals.length, medians: g.medians.length },
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

export function actions(): GameActions {
  return {
    six_centroids: {
      describe:
        "Take any hexagon from six corners P1..P6 ({x,y} or [x,y] on the 400x300 board), or give six jitters instead to rebuild the page's circular opening. The core averages each corner with its two neighbours to give the six triangle centres Q1..Q6, and prints those centres and the six sides of the inner hexagon beside the opposite-side, sliding-window and median residuals.",
      args: SAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          board: { width: C.WIDTH, height: C.HEIGHT },
          ...measure(C, s),
          note: CENTROID_NOTE,
        };
      },
    },

    sliding_window_one_third: {
      describe:
        "From the same six corners, measure all six steps Q(i+1)-Qi against (Pi+2-Pi-1)/3: the window of three averaged corners loses one end and gains another. It prints both vectors, their difference for each step, the core's largest relative error, and the page's P4P5P6/P5P6P1 special case compared with one third of P1P4.",
      args: SAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const steps = Array.from({ length: C.N }, (_, i) => {
          const actual = C.sub(g.Q[(i + 1) % C.N], g.Q[i]);
          const expected = C.mul(C.sub(s.P[(i + 2) % C.N], s.P[(i - 1 + C.N) % C.N]), 1 / 3);
          return {
            step: i + 1,
            drops: C.NAMES[(i - 1 + C.N) % C.N],
            adds: C.NAMES[(i + 2) % C.N],
            actual: vec(actual),
            oneThird: vec(expected),
            difference: vec(C.sub(actual, expected)),
            distance: sig(C.dist(actual, expected)),
          };
        });
        const claimActual = C.sub(g.Q[5], g.Q[4]);
        const claimExpected = C.mul(C.sub(s.P[0], s.P[3]), 1 / 3);
        const claimDistance = C.dist(claimActual, claimExpected);
        const r = C.residuals(s);
        return {
          steps,
          pageClaim: {
            side: "centre of P4P5P6 -> centre of P5P6P1",
            actual: vec(claimActual),
            oneThirdOfP1P4: vec(claimExpected),
            distance: sig(claimDistance),
            holds: claimDistance < tolerance,
          },
          largestRelativeError: sig(r.third),
          note: SLIDE_NOTE,
        };
      },
    },

    opposite_sides_and_varignon: {
      describe:
        "Check that the three pairs of opposite sides of the centre hexagon are parallel and equal by adding and crossing each pair's vectors; optionally pass `quad` with four corners to check the four-corner Varignon case with the same core window average. It reports each pair, the core's largest opposite-side residual and the midpoint quadrilateral's two opposite pairs.",
      args: SAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const r = C.residuals(s);
        const pairs = [0, 1, 2].map((i) => {
          const a = g.Q[(i + 3) % C.N], b = g.Q[(i + 4) % C.N];
          const v = C.sub(g.Q[(i + 1) % C.N], g.Q[i]), opp = C.sub(b, a);
          return {
            side: `Q${i + 1}->Q${(i + 1) % C.N + 1}`,
            opposite: `Q${i + 4}->Q${(i + 5) % C.N + 1}`,
            vector: vec(v),
            oppositeVector: vec(opp),
            sum: vec(C.add(v, opp)),
            cross: sig(C.cross(v, opp)),
            lengths: [r6(C.dist(g.Q[i], g.Q[(i + 1) % C.N])), r6(C.dist(a, b))],
          };
        });
        const quad = args.quad === undefined || args.quad === null
          ? DEFAULT_QUAD
          : pointListArg(args, "quad", 4);
        const midpoints = quad.map((_, i) => pt(C.windowCentroid(quad, i, 2)));
        const varignon = [0, 1].map((i) => {
          const a = C.windowCentroid(quad, i, 2), b = C.windowCentroid(quad, (i + 1) % 4, 2);
          const c = C.windowCentroid(quad, (i + 2) % 4, 2), d = C.windowCentroid(quad, (i + 3) % 4, 2);
          const v = C.sub(b, a), opp = C.sub(d, c);
          return {
            side: i + 1,
            vector: vec(v),
            oppositeVector: vec(opp),
            sum: vec(C.add(v, opp)),
            holds: C.dist(C.add(v, opp), { x: 0, y: 0 }) < tolerance,
          };
        });
        return {
          pairs,
          largestRelativeError: sig(r.para),
          holds: r.para < tolerance,
          varignon: {
            midpoints,
            pairs: varignon,
            holds: varignon.every((p) => p.holds),
          },
          note: OPPOSITE_NOTE,
        };
      },
    },

    cycle_median: {
      describe:
        "Set cycle to 1..6 to draw triangle P(n-1), Pn, P(n+1) at Cycle n and add its centroid marker (0 draws no triangle); hint optionally adds the opposite-corner lines and the two medians. The core intersects those medians with the applet's own routine, and the action prints the triangle, the medians, the marker and its distance from the centroid, including the collinear case where the marker is hidden.",
      args: SAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.compute(s);
        const r = C.residuals(s);
        return {
          cycle: s.cycle,
          hint: s.hint,
          triangleNumber: g.n >= 0 ? g.n + 1 : null,
          vertices: g.triangle ? g.triangle.vertices.map(pt) : null,
          sides: g.triangle ? g.triangle.sides.map(({ a, b }) => ({ from: pt(a), to: pt(b) })) : null,
          medians: g.medians.map(({ a, b }) => ({ from: pt(a), to: pt(b) })),
          oppositeCornerLines: g.diagonals.map(({ a, b }) => ({ from: pt(a), to: pt(b) })),
          centre: g.n >= 0 ? pt(g.Q[g.n]) : null,
          marker: g.marker
            ? { drawn: !g.marker.nan && C.finite(g.marker.point), nan: g.marker.nan === true, point: pt(g.marker.point) }
            : null,
          centreToMarker: g.marker && !g.marker.nan && C.finite(g.marker.point) && g.n >= 0
            ? sig(C.dist(g.marker.point, g.Q[g.n]))
            : null,
          medianResidual: sig(r.median),
          moves: s.moves,
          explored: s.explored,
          result: C.result(s),
          note: MEDIAN_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Parahexagon state version ${stateVersion}`);
  const C = core();
  const s = readSavedState(C, state);
  return {
    stateVersion,
    P: s.P.map(pt),
    jitters: s.jitters.map(r6),
    cycle: s.cycle,
    hint: s.hint,
    moves: s.moves,
    explored: s.explored,
    reading: {
      ...measure(C, s),
      note: POSITION_NOTE,
    },
  };
}
