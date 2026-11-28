/*
 * run_game_logic actions and saved-position reader for Perp Bisect Quadri.
 *
 * The real core is perp-bisect-quadri/perp-bisect-quadri-core.js, copied into
 * src/generated/cores/ at build time. Drag the four corners A, B, C, D of a
 * quadrilateral; the perpendicular bisectors of its sides meet at the four
 * corners A1, B1, C1, D1 of a second quadrilateral, and repeating the
 * construction gives A2, B2, C2, D2. The core measures everything below:
 * the first iterate's corners are circumcentres of triples of original
 * corners, its diagonals are perpendicular bisectors of the original and
 * new diagonals, and the second iterate is homothetic to ABCD with a ratio
 * that depends on the shape (there is no universal constant). See _shared.ts
 * for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { a: Pt; b: Pt };
type Circle = { c: Pt; r: number };
type State = {
  width: number; height: number;
  A: Pt; B: Pt; C: Pt; D: Pt;
  names: boolean; bisectors: boolean; circles: boolean; diagonals: boolean;
  K: number; moves: number; explored: boolean;
};
type Compute = {
  poly: Pt[]; bis0: Line[]; bis1: Line[] | null;
  P1: Pt[] | null; P2: Pt[] | null;
  circles: Circle[];
  diagonals: { main: Pt[]; one: Pt[] | null; two: Pt[] | null };
  ratios: number[] | null; signedRatios: number[] | null; similar: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; HANDLES: string[]; OPTIONS: string[];
  point(p: Pt): Pt;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  mid(p: Pt, q: Pt): Pt;
  len(p: Pt): number;
  finite(p: unknown): boolean;
  bisector(p: Pt, q: Pt): Line;
  intersect(p: Pt, q: Pt, r: Pt, s: Pt): Pt;
  lineIntersection(l1: Line, l2: Line): Pt;
  circumcenter(p: Pt, q: Pt, r: Pt): Pt;
  circumcircle(p: Pt, q: Pt, r: Pt): Circle;
  formBisectors(poly: Pt[]): Line[] | null;
  iterate(poly: Pt[]): Pt[] | null;
  appletOrder(pts: Pt[] | null): Pt[] | null;
  cyclicMeasure(pts: Pt[] | null): number;
  clampPoint(p: Pt, w?: number, h?: number): Pt | null;
  start(options?: Json): State;
  compute(s: State): Compute;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
};

const core = (): Core => cores["perp-bisect-quadri"].PerpBisectQuadriCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const NAMES = ["A", "B", "C", "D"] as const;
const cornersOf = (s: State): Record<(typeof NAMES)[number], Pt> => ({
  A: s.A, B: s.B, C: s.C, D: s.D,
});

const TOL = 1e-6;

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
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

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** A real core state; omitted corners and options keep the page's opening ones. */
function readState(K: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of corners, options and moves");
  const width = numArg(args, "width", K.WIDTH);
  const height = numArg(args, "height", K.HEIGHT);
  if (width <= 0 || height <= 0) throw new Error('arguments "width" and "height" must be positive');
  const k = numArg(args, "K", 1);
  if (k !== 1 && k !== 2) throw new Error(`argument "K" must be 1 or 2, got ${JSON.stringify(args.K)}`);
  const moves = Math.trunc(numArg(args, "moves", 0));
  if (moves < 0) throw new Error('argument "moves" must not be negative');
  const s = K.start({
    width,
    height,
    names: boolArg(args, "names", false),
    bisectors: boolArg(args, "bisectors", true),
    circles: boolArg(args, "circles", false),
    diagonals: boolArg(args, "diagonals", false),
    K: k,
  });
  const corners = cornersOf(s);
  for (const name of NAMES) corners[name] = pointArg(args, name, corners[name]);
  return { ...s, ...corners, moves, explored: boolArg(args, "explored", false) };
}

/** Everything the actions and position() say about one picture. */
function reading(K: Core, s: State) {
  const g = K.compute(s);
  const corners = cornersOf(s);
  const first = g.P1 ? g.P1.map(pt) : null;
  const second = g.P2 ? g.P2.map(pt) : null;
  const series = (v: number[] | null): number[] | null => (v ? v.map(r6) : null);
  return {
    width: s.width,
    height: s.height,
    corners: {
      A: pt(corners.A), B: pt(corners.B), C: pt(corners.C), D: pt(corners.D),
    },
    options: {
      names: s.names, bisectors: s.bisectors, circles: s.circles,
      diagonals: s.diagonals, K: s.K,
    },
    firstIterate: { names: ["A1", "B1", "C1", "D1"], points: first },
    secondIterate: { names: ["A2", "B2", "C2", "D2"], points: second },
    sideRatios: series(g.ratios),
    signedRatios: series(g.signedRatios),
    similar: g.similar,
    circles: g.circles.map((c) => ({ centre: pt(c.c), radius: r6(c.r) })),
    diagonals: {
      main: g.diagonals.main.map(pt),
      one: g.diagonals.one ? g.diagonals.one.map(pt) : null,
      two: g.diagonals.two ? g.diagonals.two.map(pt) : null,
    },
    cyclicMeasure: {
      original: sig(K.cyclicMeasure(g.poly)),
      first: g.P1 ? sig(K.cyclicMeasure(g.P1)) : null,
    },
    moves: s.moves,
    explored: s.explored,
    result: K.result(s),
  };
}

/** The one homothety O, k with A2B2C2D2 = O + k(ABCD), if it exists. */
function homothety(K: Core, g: Compute) {
  const k = g.signedRatios?.[0];
  if (!g.P2 || k === undefined || !Number.isFinite(k) || Math.abs(1 - k) < TOL) {
    return { fitted: false, centre: null, factor: k === undefined ? null : r6(k), agreementErrors: null };
  }
  const centreOf = (i: number): Pt =>
    K.mul(K.sub(g.P2![i], K.mul(g.poly[i], k)), 1 / (1 - k));
  const centre = centreOf(0);
  const errors = [1, 2, 3].map((i) => K.dist(centre, centreOf(i)));
  return {
    fitted: errors.every((e) => e < TOL * Math.max(1, Math.abs(k))),
    centre: pt(centre),
    factor: r6(k),
    agreementErrors: errors.map(sig),
  };
}

const relativeCross = (K: Core, u: Pt, v: Pt): number =>
  Math.abs(K.cross(u, v)) / Math.max(1e-12, K.len(u) * K.len(v));
const relativeDot = (K: Core, u: Pt, v: Pt): number =>
  Math.abs(K.dot(u, v)) / Math.max(1e-12, K.len(u) * K.len(v));
const distanceToLine = (K: Core, a: Pt, b: Pt, p: Pt): number =>
  Math.abs(K.cross(K.sub(b, a), K.sub(p, a))) / Math.max(1e-12, K.dist(a, b));

/** One round makes A1C1 the perpendicular bisector of BD; two rounds repeat it. */
function diagonalReading(K: Core, g: Compute) {
  const [a, b, c, d] = g.poly;
  const A1 = g.P1?.[0] ?? null;
  const C1 = g.P1?.[2] ?? null;
  const B2 = g.P2?.[1] ?? null;
  const D2 = g.P2?.[3] ?? null;
  const bd = K.sub(d, b);
  const ac = A1 && C1 ? K.sub(C1, A1) : null;
  const b2d2 = B2 && D2 ? K.sub(D2, B2) : null;
  const midBD = K.mid(b, d);
  const midA1C1 = A1 && C1 ? K.mid(A1, C1) : null;
  const circumcentres = {
    A1: pt(A1), C1: pt(C1),
    circleThroughABD: pt(g.circles[0].c), circleThroughBCD: pt(g.circles[1].c),
    averagedRadii: g.circles.map((circle) => r6(circle.r)),
  };
  const perpendicular = {
    BD_vs_A1C1: ac ? sig(relativeDot(K, bd, ac)) : null,
    B2D2_vs_A1C1: ac && b2d2 ? sig(relativeDot(K, b2d2, ac)) : null,
    BD_vs_B2D2: b2d2 ? sig(relativeCross(K, bd, b2d2)) : null,
  };
  const midpointOn = {
    BD_on_A1C1: ac ? sig(distanceToLine(K, A1!, C1!, midBD)) : null,
    A1C1_on_B2D2: b2d2 && midA1C1 ? sig(distanceToLine(K, B2!, D2!, midA1C1)) : null,
  };
  const holds = !!ac && !!b2d2 && !!midA1C1 &&
    Object.values(perpendicular).every((v) => v !== null && v < TOL) &&
    Object.values(midpointOn).every((v) => v !== null && v < TOL) &&
    A1 !== null && C1 !== null &&
    Math.abs(K.dist(A1, b) - K.dist(A1, d)) < TOL &&
    Math.abs(K.dist(C1, b) - K.dist(C1, d)) < TOL &&
    K.dist(A1, g.circles[0].c) < TOL && K.dist(C1, g.circles[1].c) < TOL;
  return {
    circumcentres,
    equidistantFromBAndD: A1 && C1 ? {
      A1B: r6(K.dist(A1, b)), A1D: r6(K.dist(A1, d)),
      C1B: r6(K.dist(C1, b)), C1D: r6(K.dist(C1, d)),
    } : null,
    perpendicular,
    midpointOn,
    holds,
    diagonals: {
      BD: { from: pt(b), to: pt(d) },
      A1C1: { from: pt(A1), to: pt(C1) },
      B2D2: { from: pt(B2), to: pt(D2) },
    },
  };
}

/** King's non-degeneracy: a non-cyclic ABCD gives a legal, non-cyclic first iterate. */
function kingsNonDegeneracy(K: Core) {
  const g = K.compute(readState(K, {}));
  if (!g.P1 || !g.P2) return { nonDegenerate: false, reason: "the opening picture did not iterate twice" };
  let smallestSeparation = Infinity;
  let smallestAngle = Infinity;
  for (let i = 0; i < 4; i++) {
    for (let j = i + 1; j < 4; j++) smallestSeparation = Math.min(smallestSeparation, K.dist(g.P1[i], g.P1[j]));
    for (const [j, l] of [[(i + 1) % 4, (i + 2) % 4], [(i + 2) % 4, (i + 3) % 4]]) {
      smallestAngle = Math.min(smallestAngle, relativeCross(K, K.sub(g.P1[j], g.P1[i]), K.sub(g.P1[l], g.P1[i])));
    }
  }
  const original = K.cyclicMeasure(g.poly);
  const first = K.cyclicMeasure(g.P1);
  const nonDegenerate = original > TOL && first > TOL &&
    smallestSeparation > TOL && smallestAngle > TOL && g.P2 !== null;
  return {
    nonDegenerate,
    cyclicMeasureOriginal: sig(original),
    cyclicMeasureFirst: sig(first),
    smallestSeparation: r6(smallestSeparation),
    smallestSinOfAngle: sig(smallestAngle),
    secondIterateDrawn: g.P2 !== null,
  };
}

const CORNERS_ARGS =
  '{"A":[127,188],"B":[173,168],"C":[243,118],"D":[248,198]}';
const DRAG_ARGS =
  '{"A":[127,188],"B":[173,168],"C":[243,118],"D":[248,198],"handle":"D","target":[300,240]}';

const SIMILAR_NOTE =
  "Two perpendicular-bisector rounds always give a quadrilateral homothetic to ABCD: each side of A2B2C2D2 is parallel to the matching side of ABCD and all four side-length ratios share one value. A negative signed ratio means the copy is turned half way round. The page asks for the ratio but gives no number; this action measures it from the real core, and dragging a corner changes it. The applet numbers its new corners one step around the ring from the page, so its A1 is the page's D1.";
const DIAGONAL_NOTE =
  "A1 is the circumcentre of A, B, D and C1 of B, C, D, so both are equidistant from B and D; their join A1C1 is therefore the perpendicular bisector of the diagonal BD. Repeating the argument, B2D2 is the perpendicular bisector of A1C1, hence parallel to BD. The applet's ShowCircles uses the average of its three centre-to-corner distances as a radius; those are the radii printed here.";
const RATIO_NOTE =
  "The similarity ratio is a property of the shape, not a constant: move one corner with the core's own move() and the copy remains similar while its common ratio changes. The corner is clamped to the board by the core, so the placed corner may differ from the requested target.";
const CYCLIC_NOTE =
  "When ABCD is cyclic its four side bisectors all pass through one circumcentre, so the first iterate collapses to that point and a second round cannot be drawn. King's improvement covers the other case: a non-cyclic ABCD gives four distinct first corners, no three of them collinear, and that first quadrilateral is not cyclic either, so the second round is always legal.";

export function actions(): GameActions {
  return {
    second_iterate_similarity: {
      describe:
        "From four corners A, B, C, D (each {x, y} or [x, y], y downward, in the page's 400 x 300 board; omit any to use the page's opening quadrilateral), run two real perpendicular-bisector rounds. A2B2C2D2 is homothetic to ABCD: all four side ratios agree and every side is parallel to its match, with a negative signed ratio meaning a half-turn. Reports the side ratios, their spread, the fitted homothety centre and factor, the applet's shifted corner names, and whether the first round is non-degenerate.",
      args: CORNERS_ARGS,
      run: (args) => {
        const K = core();
        const s = readState(K, args);
        const g = K.compute(s);
        const ratios = g.ratios ?? [];
        const spread = ratios.length ? Math.max(...ratios) - Math.min(...ratios) : null;
        const parallel = g.P2 ? [0, 1, 2, 3].map((i) =>
          sig(relativeCross(K, K.sub(s[NAMES[(i + 1) % 4]], s[NAMES[i]]), K.sub(g.P2![(i + 1) % 4], g.P2![i])))) : null;
        return {
          ...reading(K, s),
          homothety: homothety(K, g),
          sideRatioSpread: sig(spread),
          parallelResiduals: parallel,
          appletRotation: {
            appletA1IsPageD1: g.P1 !== null && K.dist(K.appletOrder(g.P1)![0], g.P1[3]) < TOL,
            appletOrderFirst: g.P1 ? K.appletOrder(g.P1)!.map(pt) : null,
          },
          kingsNonDegeneracy: kingsNonDegeneracy(K),
          note: SIMILAR_NOTE,
        };
      },
    },

    perpendicular_bisector_diagonals: {
      describe:
        "For the same quadrilateral, check the one-round geometry the page asks you to see: A1 and C1 are the circumcentres of ABD and BCD, so A1C1 is the perpendicular bisector of the diagonal BD, and a second round makes B2D2 the perpendicular bisector of A1C1 (hence parallel to BD). Reports the two circles the applet draws, the distances of A1 and C1 from B and D, and the perpendicular and midpoint residuals; bad corners or options are rejected.",
      args: CORNERS_ARGS,
      run: (args) => {
        const K = core();
        const s = readState(K, args);
        const g = K.compute(s);
        return {
          ...reading(K, s),
          diagonals: diagonalReading(K, g),
          note: DIAGONAL_NOTE,
        };
      },
    },

    drag_changes_ratio: {
      describe:
        "Drag one named corner (handle: A, B, C or D) to target {x, y} or [x, y] with the core's own move(), and compare the second iterate's common similarity ratio before and after. The copy stays homothetic to the original while the ratio changes, which shows that the page's requested ratio is not a universal constant. Requires target; the handle defaults to D, and the core clamps the corner to the board.",
      args: DRAG_ARGS,
      run: (args) => {
        const K = core();
        const s = readState(K, args);
        const handle = args.handle === undefined || args.handle === null ? "D" : String(args.handle);
        if (!K.HANDLES.includes(handle)) {
          throw new Error(`argument "handle" must be one of ${K.HANDLES.join(", ")}, got ${JSON.stringify(args.handle)}`);
        }
        if (args.target === undefined || args.target === null) {
          throw new Error('missing required argument "target"');
        }
        const target = pointArg(args, "target");
        const next = K.move(s, { type: "point", name: handle, point: target });
        if (!next || !K.finite(next[handle as (typeof NAMES)[number]])) {
          throw new Error(`the core would not move ${handle} to ${JSON.stringify(target)}`);
        }
        const before = K.compute(s);
        const after = K.compute(next);
        const b = before.ratios?.[0];
        const a = after.ratios?.[0];
        const changed = b !== undefined && a !== undefined &&
          Math.abs(a - b) > TOL * Math.max(1, Math.abs(b));
        return {
          handle,
          requestedTarget: pt(target),
          placedCorner: pt(cornersOf(next)[handle as (typeof NAMES)[number]]),
          before: {
            corner: pt(cornersOf(s)[handle as (typeof NAMES)[number]]),
            ratio: b === undefined ? null : r6(b), similar: before.similar,
          },
          after: {
            ratio: a === undefined ? null : r6(a), similar: after.similar,
            sides: after.P2 ? after.P2.map(pt) : null,
          },
          ratioChanged: changed,
          bothSimilar: before.similar && after.similar,
          moves: next.moves,
          result: K.result(next),
          note: RATIO_NOTE,
        };
      },
    },

    cyclic_collapse: {
      describe:
        "With A, B, C, D on one circle (defaults: a radius-80 circle about (200, 150); or pass your own four corners), the side bisectors share one centre, the first iterate collapses to that point and the second cannot be drawn. The action also checks King's non-degeneracy result on the page's opening quadrilateral: a non-cyclic start gives four distinct first corners, no three in a line, and a first quadrilateral that is not cyclic, so two rounds are legal. A non-finite corner is rejected.",
      args: "{}",
      run: (args) => {
        const K = core();
        if (!isPlain(args)) throw new Error("arguments must be an object of optional corners");
        const defaults: Record<(typeof NAMES)[number], Pt> = {
          A: { x: 120, y: 150 }, B: { x: 200, y: 70 },
          C: { x: 280, y: 150 }, D: { x: 200, y: 230 },
        };
        const mixed: Json = { ...args };
        for (const name of NAMES) if (mixed[name] === undefined || mixed[name] === null) mixed[name] = defaults[name];
        const s = readState(K, mixed);
        const g = K.compute(s);
        const spread = g.P1 ? Math.max(...g.P1.map((p) => K.dist(p, g.P1![0]))) : null;
        const cyclic = {
          cyclicMeasure: sig(K.cyclicMeasure(g.poly)),
          collapsed: spread !== null && spread < TOL && g.P1 !== null,
          commonCentre: g.P1 ? pt(g.P1[0]) : null,
          cornerSpread: sig(spread),
          secondIterateDrawn: g.P2 !== null,
        };
        return {
          corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
          cyclic,
          king: kingsNonDegeneracy(K),
          note: CYCLIC_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Perp Bisect Quadri state version ${stateVersion}`);
  const K = core();
  const s = readState(K, state);
  return {
    stateVersion,
    // The fields the page saved with Track.state.
    width: s.width,
    height: s.height,
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
    names: s.names, bisectors: s.bisectors, circles: s.circles, diagonals: s.diagonals,
    K: s.K, moves: s.moves, explored: s.explored,
    // The core's reading of the same position.
    reading: {
      ...reading(K, s),
      note:
        "Track.state saves the four draggable corners, the four display switches, the chosen iterate count, the move count and the explored flag; the core rebuilds both iterates, their side ratios and diagonals, and the two circumcircles from those corners. "
        + `${SIMILAR_NOTE} ${DIAGONAL_NOTE} ${CYCLIC_NOTE}`,
    },
  };
}
