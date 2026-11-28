/*
 * run_game_logic actions and saved-position reader for Polygons Formed by
 * Perpendicular Bisectors.
 *
 * The real core is perp-bisect-poly/perp-bisect-poly-core.js, copied into
 * src/generated/cores/ at build time. For a side P->Q it forms the bisector
 * through the midpoint in direction (P.y-Q.y, Q.x-P.x), intersects consecutive
 * bisectors to get the next polygon, and repeats. For a quadrilateral the
 * second new polygon Q2 is homothetic to Q0; for more sides the page leaves the
 * question open. Every number below is measured by that core, including its
 * |determinant| < 1 and intersection-at-(0,0) stop rules and the doubled
 * vertex lists from the applet's repeated FormBisectors call. See _shared.ts
 * for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Jitter = { angle: number; radius: number };
type State = {
  P: Pt[];
  jitters: Jitter[];
  N: number;
  K: number;
  L: number;
  showBisectors: boolean;
  moves: number;
  explored: boolean;
};
type Bisector = { a: Pt; b: Pt };
type Iterate = { index: number; points: Pt[]; bisectors: Bisector[]; multiplicity: number };
type Picture = {
  iterates: Iterate[];
  visible: number[];
  bisectorSteps: Bisector[][];
  stopped: boolean;
};
type Homothety = {
  k: number;
  ky: number;
  tx: number;
  ty: number;
  residual: number;
  scale: number;
};
type Claims = {
  q1: Pt[] | null;
  q2: Pt[] | null;
  homothety: Homothety | null;
  equilateralResidual: number;
  quadrilateral: boolean;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  EDGE: number;
  N_MIN: number;
  N_MAX: number;
  K_MAX: number;
  L_MAX: number;
  PARALLEL_EPS: number;
  MAX_STEPS: number;
  start(options?: Json): State;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
  compute(s: State): Picture;
  claims(s: State): Claims;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  formBisector(p: Pt, q: Pt): Bisector;
  bisectorsOf(points: Pt[], duplicate?: boolean): Bisector[];
  getIterate(bisectors: Bisector[]): Pt[] | null;
  iterateOnce(points: Pt[]): { points: Pt[]; multiplicity: number } | null;
  homothety(P: Pt[], Q: Pt[]): Homothety | null;
  finite(p: Pt | null | undefined): boolean;
  copy(p: Pt): Pt;
};

const core = (): Core => cores["perp-bisect-poly"].PerpBisectPolyCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. The residual
 * tolerance is the one the port's own logic test uses for a scaled copy. */
const TOLERANCE = 1e-6;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const ITERATE_NOTE =
  "For a side P->Q the applet's bisector goes through the midpoint in the direction (P.y-Q.y, Q.x-P.x), a quarter turn of the side, so consecutive bisectors meet at the circumcentre of three neighbouring corners. Q(i+1) joins those meetings; multiplicity is the applet's doubled FormBisectors call, which stores each tour 2^i times but draws one copy.";
const QUAD_NOTE =
  "For four corners the page reports that Q2 is homothetic to Q0: one scale and one shift, never a shear. The core fits Q2[j] = k*P[j-2] + t in the x and y directions separately and reports its worst error divided by the picture's scale; a square-shaped start collapses, so there is no fit at all.";
const OPEN_NOTE =
  "The page asks, but does not answer, whether any relation like this survives more than four sides. The core's x and y least-squares scales and their worst scaled error measure a particular start: a common scale needs k = ky and an error below tolerance. This is a measurement, not a theorem about all pentagons or hexagons.";
const STOP_NOTE =
  "GeoSDoub.Intersect declares no crossing when |determinant| < 1 pixel, and GetIterate throws away any iterate whose crossing lands exactly at (0,0); either one stops the whole sequence. The defaults are a near-parallel pair of lines and a square centred on the origin, so the core shows both cut-offs.";

function readPoint(v: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function readJitter(v: unknown, label: string): Jitter {
  if (!isPlain(v)) throw new Error(`${label} must be { angle, radius }`);
  const angle = Number(v.angle);
  const radius = Number(v.radius);
  if (!Number.isFinite(angle) || !Number.isFinite(radius) ||
      angle < 0 || angle > 1 || radius < 0 || radius > 1) {
    throw new Error(`${label} needs angle and radius between 0 and 1`);
  }
  return { angle, radius };
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

function intArg(args: Json, key: string, fallback: number, lo: number, hi: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "number" || !Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`argument "${key}" must be an integer from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** A real core state; omitted fields keep the applet's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const N = intArg(args, "N", C.N_MIN, C.N_MIN, C.N_MAX);
  const K = intArg(args, "K", 0, 0, C.K_MAX);
  const L = intArg(args, "L", 2, 0, C.L_MAX);
  let jitters: Jitter[] | undefined;
  if (args.jitters !== undefined && args.jitters !== null) {
    if (!Array.isArray(args.jitters) || args.jitters.length !== N) {
      throw new Error(`argument "jitters" must have ${N} { angle, radius } pairs`);
    }
    jitters = args.jitters.map((u, i) => readJitter(u, `jitters[${i}]`));
  }
  let P: Pt[] | undefined;
  if (args.P !== undefined && args.P !== null) {
    if (!Array.isArray(args.P) || args.P.length !== N) {
      throw new Error(`argument "P" must be an array of ${N} points`);
    }
    P = args.P.map((v, i) => readPoint(v, `P[${i}]`));
  }
  const moves = intArg(args, "moves", 0, 0, Number.MAX_SAFE_INTEGER);
  const s = C.start({
    N, K, L,
    showBisectors: boolArg(args, "showBisectors", true),
    jitters: jitters ?? undefined,
    P: P ?? undefined,
  });
  s.moves = moves;
  s.explored = boolArg(args, "explored", false);
  return s;
}

function homothetyView(h: Homothety | null) {
  if (!h) return null;
  return {
    xScale: r6(h.k),
    yScale: r6(h.ky),
    shift: { x: r6(h.tx), y: r6(h.ty) },
    scaledResidual: sig(h.residual),
    pictureScale: r6(h.scale),
    tolerance: TOLERANCE,
    scaledCopy: h.residual < TOLERANCE && Math.abs(h.k - h.ky) < TOLERANCE,
  };
}

function bisectorView(b: Bisector) {
  return { midpoint: pt(b.a), through: pt(b.b) };
}

/** Example arguments: the core's own opening quadrilateral with two iterates drawn. */
const OPENING_ARGS = '{"N":4,"K":2,"L":2}';
/** A fixed irregular quadrilateral whose fitted scale is clearly not one. */
const QUAD_ARGS =
  '{"P":[{"x":487,"y":154},{"x":358,"y":314},{"x":151,"y":250},{"x":423,"y":395}],"N":4}';

export function actions(): GameActions {
  return {
    iterated_bisectors: {
      describe:
        "Draw the perpendicular bisector of every side and intersect consecutive ones to build Q1, Q2, ... from a polygon. Pass corners as P ([x, y] or {x, y}) or use N and jitters to let the core's opening polygon; K sets how many iterates and L how many are shown. The core reports each iterate's corners, its doubled-vertex multiplicity and whether a missing crossing stopped the sequence.",
      args: OPENING_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const picture = C.compute(s);
        return {
          N: s.N,
          K: s.K,
          L: s.L,
          showBisectors: s.showBisectors,
          moves: s.moves,
          explored: s.explored,
          steps: picture.iterates.map((it) => ({
            index: it.index,
            corners: it.points.map((p) => pt(p)),
            multiplicity: it.multiplicity,
            shown: picture.visible.includes(it.index),
            bisectorsUsed: it.bisectors.length,
          })),
          firstBisectors: picture.iterates[0].bisectors.map(bisectorView),
          drawnBisectorSteps: picture.bisectorSteps.length,
          stopped: picture.stopped,
          result: C.result(s),
          note: ITERATE_NOTE,
        };
      },
    },

    quadrilateral_homothety: {
      describe:
        "Check the page's theorem for four corners: Q2 is a scaled and shifted copy of Q0, not a distorted one. Give the same P or jitters as iterated_bisectors; the core fits Q2[j] = k*P[j-2] + t in each coordinate and reports both scales, the shift and the worst scaled error, or no fit at all when a square collapses to a point.",
      args: QUAD_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        if (s.N !== 4) throw new Error(`quadrilateral_homothety needs N = 4, got ${s.N}`);
        const c = C.claims(s);
        return {
          N: s.N,
          corners: s.P.map((p) => pt(p)),
          firstNewPolygon: c.q1 ? c.q1.map((p) => pt(p)) : null,
          secondNewPolygon: c.q2 ? c.q2.map((p) => pt(p)) : null,
          homothety: homothetyView(c.homothety),
          circumcentreEquidistanceError: sig(c.equilateralResidual),
          result: C.result(s),
          note: QUAD_NOTE,
        };
      },
    },

    beyond_four_sides: {
      describe:
        "Explore the page's open question for a pentagon or more sides by measuring whether Q2 is a common scaled copy of Q0. Pass N from 5 to 16 with optional corners P or jitters; the core reports the two fitted scales, their scaled error and the unchanged circumcentre check, so you can see a measured non-relation without claiming a new theorem.",
      args: '{"N":5,"K":2}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        if (s.N <= 4) throw new Error(`beyond_four_sides needs N >= 5, got ${s.N}`);
        const c = C.claims(s);
        return {
          N: s.N,
          corners: s.P.map((p) => pt(p)),
          secondNewPolygon: c.q2 ? c.q2.map((p) => pt(p)) : null,
          homothety: homothetyView(c.homothety),
          circumcentreEquidistanceError: sig(c.equilateralResidual),
          result: C.result(s),
          note: OPEN_NOTE,
        };
      },
    },

    stop_conditions: {
      describe:
        "Reproduce the two ways the applet's iteration can stop: an intersection with |determinant| below one pixel, and an intersection exactly at (0, 0). Omit arguments for a near-parallel pair of lines and a square centred on the origin, or supply lines (two endpoints each) and P (at least three corners) to test your own; every reported number comes from the core's Intersect and GetIterate.",
      args: '{}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        let lines: Pt[][];
        if (args.lines === undefined || args.lines === null) {
          lines = [
            [{ x: 0, y: 0 }, { x: 100, y: 0.005 }],
            [{ x: 0, y: 10 }, { x: 100, y: 10.004 }],
          ];
        } else {
          if (!Array.isArray(args.lines) || args.lines.length !== 2) {
            throw new Error('argument "lines" must be two lines of two points each');
          }
          lines = args.lines.map((line, i) => {
            if (!Array.isArray(line) || line.length !== 2) {
              throw new Error(`argument "lines[${i}]" must be two points`);
            }
            return [readPoint(line[0], `lines[${i}][0]`), readPoint(line[1], `lines[${i}][1]`)];
          });
        }
        const [A, B] = lines[0];
        const [D, E] = lines[1];
        const a1 = A.y - B.y, b1 = B.x - A.x, c1 = A.x * B.y - A.y * B.x;
        const a2 = D.y - E.y, b2 = E.x - D.x, c2 = D.x * E.y - D.y * E.x;
        const determinant = a1 * b2 - a2 * b1;
        const crossing = C.intersect(A, B, D, E);
        let P: Pt[];
        if (args.P === undefined || args.P === null) {
          P = [
            { x: -200, y: -150 }, { x: 200, y: -150 },
            { x: 200, y: 150 }, { x: -200, y: 150 },
          ];
        } else {
          if (!Array.isArray(args.P) || args.P.length < 3 || args.P.length > C.N_MAX) {
            throw new Error(`argument "P" must have 3 to ${C.N_MAX} points`);
          }
          P = args.P.map((v, i) => readPoint(v, `P[${i}]`));
        }
        const bs = C.bisectorsOf(P, false);
        const firstCrossing = C.intersect(bs[0].a, bs[0].b, bs[1].a, bs[1].b);
        const picture = C.compute(C.start({ P, N: P.length, K: 2, L: 2 }));
        return {
          lines: { first: lines[0].map((p) => pt(p)), second: lines[1].map((p) => pt(p)) },
          determinant: r6(determinant),
          determinantCutoff: C.PARALLEL_EPS,
          drawnCrossing: { point: pt(crossing), drawn: C.finite(crossing) },
          origin: {
            corners: P.map((p) => pt(p)),
            firstBisector: bisectorView(bs[0]),
            secondBisector: bisectorView(bs[1]),
            firstCrossing: pt(firstCrossing),
            rejectedAtOrigin: firstCrossing.x === 0 && firstCrossing.y === 0,
            iterateExists: C.iterateOnce(P) !== null,
          },
          stopped: picture.stopped,
          drawnIterates: picture.iterates.length - 1,
          note: STOP_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported PerpBisectPoly state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const c = C.claims(s);
  const picture = C.compute(s);
  return {
    stateVersion,
    // The fields the page saved.
    P: s.P.map((p) => pt(p)),
    jitters: s.jitters.map((j) => ({ angle: r6(j.angle), radius: r6(j.radius) })),
    N: s.N,
    K: s.K,
    L: s.L,
    showBisectors: s.showBisectors,
    moves: s.moves,
    explored: s.explored,
    // The core's reading of the same position.
    reading: {
      firstNewPolygon: c.q1 ? c.q1.map((p) => pt(p)) : null,
      secondNewPolygon: c.q2 ? c.q2.map((p) => pt(p)) : null,
      quadrilateral: c.quadrilateral,
      homothety: homothetyView(c.homothety),
      circumcentreEquidistanceError: sig(c.equilateralResidual),
      iterates: picture.iterates.map((it) => ({ index: it.index, multiplicity: it.multiplicity })),
      shownIterates: picture.visible,
      drawnBisectorSteps: picture.bisectorSteps.length,
      stopped: picture.stopped,
      result: C.result(s),
      note:
        "Track.state saves the corners, the jitter pairs, the corner/iterate/show controls, the move count and the explored flag; the core rebuilds the bisectors and their intersections from those corners and re-measures Q1, Q2 and the homothety fit. "
        + `${ITERATE_NOTE} ${QUAD_NOTE}`,
    },
  };
}
