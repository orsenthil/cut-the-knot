/*
 * run_game_logic actions and saved-position reader for Perp Bisector.
 *
 * The real core is perp-bisector/perp-bisector-core.js, copied into
 * src/generated/cores/ at build time. A and B are the ends of a segment and
 * R fixes r = |AR|: two circles of that common radius meet at C and D, E is
 * the midpoint of AB, and CD is the perpendicular bisector of AB. Every
 * number below is measured by that core (including its two one-pixel quirks);
 * only what we print is rounded. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; R: Pt;
  showNames: boolean; showHint: boolean;
  explored: boolean; moves: number;
};
type Geometry = {
  A: Pt; B: Pt; R: Pt;
  radius: number; distance: number;
  E: Pt | null; C: Pt | null; D: Pt | null;
  perpLine: { a: Pt; b: Pt } | null;
  reason: "crossings" | "no-crossings" | "too-close" | null;
};
type Core = {
  WIDTH: number; HEIGHT: number; LIMIT: number;
  HANDLES: string[]; OPTIONS: string[];
  start(options?: Json): State;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  compute(state: State): Geometry;
  dist(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  perpPoint(a: Pt, e: Pt, b: Pt): Pt;
  intersectCircles(c0: Pt, r0: number, c1: Pt, r1: number): Pt[] | null;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  clampPoint(p: Pt): Pt | null;
  finite(p: unknown): boolean;
};

const core = (): Core => cores["perp-bisector"].PerpBisectorCore as unknown as Core;

const TOL = 1e-6;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const CONSTRUCTION_NOTE =
  "Apollonius' construction: with two circles of radius r = |AR| centred at A and B, their crossings C and D are each r from both ends. Triangles ACD and BCD are congruent by SSS, then ACE and BCE by SAS, so E is the midpoint of AB and CD meets AB at right angles. The core's midpoint, perpendicular and circle intersections supply every point here.";
const LOCUS_NOTE =
  "A point is equally far from A and B exactly when it lies on the line through E perpendicular to AB, so changing r slides C and D along that one line. At r = |AB|/2 the circles just touch at E; below it they do not meet.";
const QUIRK_NOTE =
  "Two applet quirks are kept: if |AB| < 1 the core returns before it builds E or the perpendicular line, and if A and B differ by at most one board unit in both coordinates its circle shortcut returns two copies of A. These are behaviours of the drawing, not failures of the theorem.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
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

/** A real core state; omitted handles keep the page's opening dots. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of handles and options");
  const opening = C.start();
  const s = C.start({
    A: pointArg(args, "A", opening.A),
    B: pointArg(args, "B", opening.B),
    R: pointArg(args, "R", opening.R),
    showNames: args.showNames === true,
    showHint: args.showHint === true,
  });
  if (args.moves !== undefined && args.moves !== null) {
    s.moves = Math.trunc(num(args, "moves"));
    if (s.moves < 0) throw new Error('argument "moves" must not be negative');
  }
  s.explored = args.explored === true;
  return s;
}

/** Positive radius factors for the sweep, bounded so a call stays small. */
function factorsArg(args: Json): number[] {
  const v = args.factors;
  if (v === undefined || v === null) return [0.4, 0.5, 0.7, 0.9, 1.2];
  if (!Array.isArray(v) || v.length < 1 || v.length > 16) {
    throw new Error('argument "factors" must be an array of 1 to 16 positive numbers');
  }
  return v.map((x, i) => {
    const f = Number(x);
    if (!Number.isFinite(f) || f <= 0) throw new Error(`factors[${i}] must be a positive number`);
    return f;
  });
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const crossed = g.reason === "crossings";
  const line = g.perpLine;
  const offLine = crossed && line && g.C && g.D
    ? [C.distanceToLine(g.C, line.a, line.b), C.distanceToLine(g.D, line.a, line.b)]
    : null;
  const radii = crossed && g.C && g.D
    ? [C.dist(g.A, g.C), C.dist(g.B, g.C), C.dist(g.A, g.D), C.dist(g.B, g.D)]
    : null;
  const rightAngle = g.E && line
    ? Math.abs(
      (g.A.x - g.E.x) * (line.b.x - g.E.x) + (g.A.y - g.E.y) * (line.b.y - g.E.y),
    )
    : null;
  const cd = crossed && g.C && g.D ? C.dist(g.C, g.D) : null;
  const predicted = g.distance <= 2 * g.radius
    ? 2 * Math.sqrt(Math.max(0, g.radius * g.radius - (g.distance / 2) ** 2))
    : null;
  return {
    handles: { A: pt(s.A), B: pt(s.B), R: pt(s.R) },
    radius: r6(g.radius),
    distanceAB: r6(g.distance),
    halfAB: r6(g.distance / 2),
    radiusExceedsHalfAB: g.radius > g.distance / 2,
    reason: g.reason,
    crossingsDrawn: crossed,
    E: pt(g.E),
    perpLine: line ? { through: pt(g.E), directionPoint: pt(line.b) } : null,
    C: pt(g.C),
    D: pt(g.D),
    CDLength: cd === null ? null : r6(cd),
    predictedCDLength: predicted === null ? null : r6(predicted),
    circlesTouchAtE: crossed && !!g.C && !!g.D && !!g.E
      && cd !== null && cd < TOL && C.dist(g.C, g.E) < TOL,
    EIsMidpoint: g.E ? C.dist(C.midpoint(g.A, g.B), g.E) < TOL : null,
    perpendicularToAB: rightAngle === null ? null : rightAngle < TOL,
    equalRadii: radii === null ? null : radii.every((v) => Math.abs(v - g.radius) < TOL),
    crossingsOnBisector: offLine === null ? null : offLine.every((v) => v < TOL),
    distancesToBisector: offLine === null ? null : offLine.map(sig),
    result: C.result(s),
  };
}

/** A line through a side's midpoint, in the direction the core's GetPerp uses. */
function bisectorOf(C: Core, a: Pt, b: Pt) {
  const mid = C.midpoint(a, b);
  return { through: mid, directionPoint: C.perpPoint(a, mid, b) };
}

function lineCrossing(l1: ReturnType<typeof bisectorOf>, l2: ReturnType<typeof bisectorOf>): Pt {
  const u = { x: l1.directionPoint.x - l1.through.x, y: l1.directionPoint.y - l1.through.y };
  const v = { x: l2.directionPoint.x - l2.through.x, y: l2.directionPoint.y - l2.through.y };
  const den = u.x * v.y - u.y * v.x;
  if (Math.abs(den) < 1e-12) throw new Error("two sides are parallel; choose three non-collinear points");
  const t = ((l2.through.x - l1.through.x) * v.y - (l2.through.y - l1.through.y) * v.x) / den;
  return { x: l1.through.x + t * u.x, y: l1.through.y + t * u.y };
}

const SAVED_ARGS = '{"A":[153,200],"B":[300,200],"R":[180,59]}';

export function actions(): GameActions {
  return {
    construct_bisector: {
      describe:
        "Take A and B as the segment ends and R as the radius handle (each {x, y} or [x, y], y downward, on the page's 450 x 400 board; omit any to use the page's opening dots). Draw the two equal circles of radius |AR|, find their crossings C and D, and measure the midpoint E, the perpendicular line through E, the four equal radii, the right angle at E and |CD| against 2*sqrt(r^2 - (|AB|/2)^2). Points are clamped to the board; the applet's too-close and no-crossings cases are reported instead of invented crossings.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return {
          ...reading(C, s),
          showNames: s.showNames,
          showHint: s.showHint,
          moves: s.moves,
          explored: s.explored,
          note: `${CONSTRUCTION_NOTE} ${LOCUS_NOTE}`,
        };
      },
    },

    radius_sweep: {
      describe:
        "Keep A and B fixed and put the radius handle R to the right of A, so |AR| is each factor times |AB|; factors default to [0.4, 0.5, 0.7, 0.9, 1.2] and each must be positive (at most sixteen). Rebuild every picture with the real core and report whether the circles meet, where C and D land, and how far each crossing is from the one line through the midpoint E perpendicular to AB. The circles of different sizes always share that line; at factor 0.5 they touch at E and below it they miss.",
      args: '{"A":[100,200],"B":[250,200],"factors":[0.4,0.5,0.7,0.9,1.2]}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const opening = C.start();
        const A = pointArg(args, "A", opening.A);
        const B = pointArg(args, "B", opening.B);
        if (C.dist(A, B) < 1) throw new Error("A and B must be at least one board unit apart");
        const factors = factorsArg(args);
        const samples = factors.map((factor) => {
          const R = { x: A.x + factor * C.dist(A, B), y: A.y };
          const g = C.compute(C.start({ A, B, R }));
          return {
            factor,
            radius: r6(g.radius),
            halfAB: r6(g.distance / 2),
            reason: g.reason,
            E: pt(g.E),
            C: pt(g.C),
            D: pt(g.D),
            distanceFromE: g.C && g.E ? r6(C.dist(g.C, g.E)) : null,
            distanceFromDToE: g.D && g.E ? r6(C.dist(g.D, g.E)) : null,
            offBisector: g.C && g.perpLine
              ? sig(C.distanceToLine(g.C, g.perpLine.a, g.perpLine.b))
              : null,
          };
        });
        const drawn = samples.filter((s) => s.reason === "crossings");
        const onOneLine = drawn.length > 0 && drawn.every(
          (s) => s.offBisector !== null && Math.abs(s.offBisector) < TOL && s.E !== null,
        ) && new Set(drawn.map((s) => JSON.stringify(s.E))).size === 1;
        const distances = drawn.map((s) => s.distanceFromE ?? 0);
        const moveAway = distances.every((d, i) => i === 0 || d >= distances[i - 1] - TOL);
        return {
          A: pt(A), B: pt(B), distanceAB: r6(C.dist(A, B)),
          samples,
          allCrossingsOnOneBisector: onOneLine,
          crossingsMoveAwayFromE: moveAway,
          note: `${LOCUS_NOTE} The core places R at A + factor*|AB|, so the radius it measures may differ from that product if the board edge clamps R.`,
        };
      },
    },

    circumcenter_from_bisectors: {
      describe:
        "For three points P, Q, T (each {x, y} or [x, y], defaulting to a triangle on the page's board), build the perpendicular bisector of each side with the core's midpoint and GetPerp, intersect two of them, and check with the core's distance functions that the crossing is equally far from all three vertices and lies on the third bisector too. It also draws each side's two equal-circle crossings and checks that they lie on that side's bisector. Three collinear or one-unit-apart points are rejected.",
      args: '{"P":[100,100],"Q":[300,140],"T":[180,330]}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object of vertices");
        const P = pointArg(args, "P", { x: 100, y: 100 });
        const Q = pointArg(args, "Q", { x: 300, y: 140 });
        const T = pointArg(args, "T", { x: 180, y: 330 });
        const sides = [
          { name: "PQ", a: P, b: Q },
          { name: "QT", a: Q, b: T },
          { name: "TP", a: T, b: P },
        ];
        for (const side of sides) {
          if (C.dist(side.a, side.b) < 1
            || (Math.abs(side.a.x - side.b.x) <= 1 && Math.abs(side.a.y - side.b.y) <= 1)) {
            throw new Error(`side ${side.name} is too close for the core's circle intersection`);
          }
        }
        const lines = sides.map((side) => bisectorOf(C, side.a, side.b));
        const O = lineCrossing(lines[0], lines[1]);
        const vertexDistances = [C.dist(O, P), C.dist(O, Q), C.dist(O, T)];
        const spread = Math.max(...vertexDistances) - Math.min(...vertexDistances);
        const offThird = C.distanceToLine(O, lines[2].through, lines[2].directionPoint);
        const radius = 1.2 * Math.max(...sides.map((side) => C.dist(side.a, side.b)));
        const drawnBisectors = sides.map((side, i) => {
          const pair = C.intersectCircles(side.a, radius, side.b, radius);
          const off = pair
            ? pair.map((p) => C.distanceToLine(p, lines[i].through, lines[i].directionPoint))
            : null;
          return {
            side: side.name,
            midpoint: pt(lines[i].through),
            directionPoint: pt(lines[i].directionPoint),
            crossings: pair ? pair.map(pt) : null,
            crossingsOnBisector: off ? off.every((d) => d < TOL) : false,
          };
        });
        const equalDistances = spread < TOL;
        return {
          P: pt(P), Q: pt(Q), T: pt(T),
          bisectors: drawnBisectors,
          O: pt(O),
          distancesToVertices: vertexDistances.map(r6),
          spread: sig(spread),
          distanceToThirdBisector: sig(offThird),
          equalDistances,
          onAllThreeBisectors: equalDistances && offThird < TOL,
          note:
            "The three side bisectors of a triangle meet at its circumcenter, the centre of the circle through all three vertices. The core draws each bisector by intersecting two equal circles and supplies the perpendicular and distance checks; this action intersects the two lines and tests the third.",
        };
      },
    },

    applet_edge_cases: {
      describe:
        "Show the four exceptional pictures the applet itself produces: the circles just touching when r = |AB|/2 (C = D = E), no crossings when r is smaller, no construction at all when |AB| < 1, and the one-pixel shortcut that returns two copies of A when A and B differ by at most one unit in both coordinates. Every case is computed by the real core, with its own reason string, so the drawing quirks are told apart from the theorem.",
      args: "{}",
      run: () => {
        const C = core();
        const cases = [
          { name: "tangent at r = |AB|/2", A: { x: 150, y: 200 }, B: { x: 300, y: 200 }, R: { x: 225, y: 200 } },
          { name: "circles miss", A: { x: 150, y: 200 }, B: { x: 300, y: 200 }, R: { x: 220, y: 200 } },
          { name: "AB shorter than one unit", A: { x: 200, y: 200 }, B: { x: 200.5, y: 200.1 }, R: { x: 230, y: 200 } },
          { name: "one-pixel circle shortcut", A: { x: 200, y: 200 }, B: { x: 201, y: 201 }, R: { x: 250, y: 200 } },
        ].map((example) => {
          const s = C.start(example);
          const g = C.compute(s);
          return {
            name: example.name,
            A: pt(s.A), B: pt(s.B), R: pt(s.R),
            radius: r6(g.radius),
            distanceAB: r6(g.distance),
            halfAB: r6(g.distance / 2),
            reason: g.reason,
            E: pt(g.E),
            C: pt(g.C),
            D: pt(g.D),
            crossingsCoincide: g.C && g.D ? C.dist(g.C, g.D) < TOL : null,
            crossingIsA: g.C ? C.dist(g.C, g.A) < TOL : null,
          };
        });
        return { cases, note: QUIRK_NOTE };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Perp Bisector state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  return {
    stateVersion,
    saved: {
      A: pt(s.A), B: pt(s.B), R: pt(s.R),
      showNames: s.showNames,
      showHint: s.showHint,
      moves: s.moves,
      explored: s.explored,
    },
    reading: {
      ...reading(C, s),
      note:
        "Track.state saves the three draggable dots, the two checkbox choices, the move count and the explored flag; the core rebuilds both circles from |AR| and reports the midpoint, perpendicular line, crossings and the checks that CD bisects AB at right angles. "
        + `${CONSTRUCTION_NOTE} ${LOCUS_NOTE} ${QUIRK_NOTE}`,
    },
  };
}
