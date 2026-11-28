/*
 * run_game_logic actions and saved-position reader for Pascal's Mystic Hexagon.
 *
 * Six points on a circle are joined in a hexagon order P[0..5] (A B C D E F at
 * the start, a Fisher-Yates shuffle after Permute). The three crossings of
 * opposite sides are J = AB∩DE, K = EF∩BC and L = CD∩FA; Pascal's theorem puts
 * them on one line. The real core is pascal-hexagon/pascal-hexagon-core.js,
 * copied into src/generated/cores/ at build time. Its `intersect` transcribes
 * the applet's |det| < 1 pixel-scale parallel test, which hides a crossing when
 * two sides are parallel, while `intersectExact` and `residuals` measure the
 * same figure without that cut-off. Every number below is measured by that
 * core; coordinates are board units (500 x 450, y down). See _shared.ts for
 * the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type State = {
  points: Record<string, Pt>;
  circle: Circle;
  order: string[];
  addons: boolean;
  extend: boolean;
  moves: number;
  explored: boolean;
};
type Side = { name: string; a: Pt; b: Pt };
type Compute = {
  p: Pt[];
  sides: Side[];
  crossings: Record<string, Pt>;
  line: { a: Pt; b: Pt; nan: boolean };
  order: string[];
};
type Residuals = { crossings: Record<string, Pt | null>; collinearity: number; scale: number };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  RADIUS: number;
  CENTER: Pt;
  ANGLES: Record<string, number>;
  NAMES: string[];
  ORDER0: string[];
  SIDES: string[];
  PARALLEL_EPS: number;
  start(options?: Json): State;
  compute(s: State): Compute;
  residuals(s: State): Residuals;
  result(s: State): string | null;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  permuteOrder(random?: Json): string[];
  initialPoints(): Record<string, Pt>;
  circleFrom(a: Pt, c: Pt, e: Pt): Circle;
  projectToCircle(q: Pt, circle: Circle, defect?: Pt): Pt | null;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  intersectExact(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  cross(a: Pt, b: Pt): number;
  sub(a: Pt, b: Pt): Pt;
};

const core = (): Core => cores["pascal-hexagon"].PascalHexagonCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finitePt = (p: Pt | null | undefined): p is Pt => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);

const TOLERANCE = 1e-8;

const THEOREM_NOTE =
  "Pascal's theorem: take six points on a circle in any order; J = AB∩DE, K = EF∩BC and L = CD∩FA are collinear. collinearityError is the core's normalised area of triangle JKL from exact intersections (scale is the circle radius), so it stays meaningful when a crossing runs far off the board; below tolerance it confirms the line. The applet hides a crossing whose sides fall inside its |det| < 1 parallel test, so both the drawn and the exact crossings are reported.";
const COUNT_NOTE =
  "Six labelled points give 6! = 720 side orders, but cycling from a different start or going round the other way draws the same hexagon, leaving (6−1)!/2 = 60 distinct ones. Choosing four of the six points gives C(6,4) = 15 quadrilaterals: the page's '60 quadrilaterals' is a slip, 60 being the hexagon count. Each order here is measured with the real core's Pascal crossings.";
const PARALLEL_NOTE =
  "When two opposite sides are parallel their crossing is a point at infinity: the applet's GeoSDoub.Intersect returns NaN and the page hides that crossing, while the exact intersection is null at perfect parallelism and far off the board just short of it. The Euclidean collinearity residual cannot be formed then, but the line through the two finite crossings is still parallel to those sides, as its small sine of the angle with AB shows.";

/** A point as { x, y } or [x, y] with finite board coordinates. */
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

/** Omitted or partial `points` keep the applet's opening positions. */
function pointsArg(C: Core, args: Json): Record<string, Pt> {
  const v = args.points;
  const points = C.initialPoints();
  if (v === undefined || v === null) return points;
  if (!isPlain(v)) throw new Error('argument "points" must be an object of point names to { x, y }');
  for (const [name, value] of Object.entries(v)) {
    if (!C.NAMES.includes(name)) {
      throw new Error(`argument "points" has unknown point "${name}"; expected ${C.NAMES.join(", ")}`);
    }
    if (!isPlain(value) && !Array.isArray(value)) {
      throw new Error(`argument "points.${name}" must be [x, y] or { x, y }`);
    }
    points[name] = pointArg(v, name, points[name]);
  }
  return points;
}

function orderArg(C: Core, args: Json): string[] {
  const v = args.order;
  if (v === undefined || v === null) return [...C.ORDER0];
  if (!Array.isArray(v) || v.length !== C.NAMES.length || v.some((n) => typeof n !== "string")) {
    throw new Error(`argument "order" must be a list of ${C.NAMES.length} point names`);
  }
  const order = v as string[];
  if (new Set(order).size !== C.NAMES.length || !order.every((n) => C.NAMES.includes(n))) {
    throw new Error(`argument "order" must use each of ${C.NAMES.join(", ")} exactly once`);
  }
  return [...order];
}

/** A real core state; omitted fields keep the page's opening hexagon. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be a JSON object");
  const moves = numArg(args, "moves", 0);
  if (!Number.isInteger(moves) || moves < 0) {
    throw new Error(`argument "moves" must be a non-negative integer, got ${JSON.stringify(args.moves)}`);
  }
  const s = C.start({
    points: pointsArg(C, args),
    order: orderArg(C, args),
    addons: boolArg(args, "addons", false),
    extend: boolArg(args, "extend", false),
  });
  s.moves = moves;
  s.explored = boolArg(args, "explored", false);
  return s;
}

function circleArg(args: Json, fallback: Circle): Circle {
  const v = args.circle;
  if (v === undefined || v === null) return fallback;
  if (!isPlain(v)) throw new Error('argument "circle" must be { center: { x, y }, radius }');
  return { center: pointArg(v, "center", fallback.center), radius: numArg(v, "radius", fallback.radius) };
}

/** The sides, crossings and Pascal line the core draws, with exact crossings too. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const r = C.residuals(s);
  const pairs: Record<string, string[]> = {
    J: [C.SIDES[0], C.SIDES[3]],
    K: [C.SIDES[4], C.SIDES[1]],
    L: [C.SIDES[2], C.SIDES[5]],
  };
  const crossings = Object.fromEntries(["J", "K", "L"].map((name) => [name, {
    sides: pairs[name],
    drawn: finitePt(g.crossings[name]),
    point: pt(g.crossings[name]),
    exact: pt(r.crossings[name]),
  }]));
  const collinear = Number.isFinite(r.collinearity) && r.collinearity < TOLERANCE;
  const J = r.crossings.J, K = r.crossings.K, L = r.crossings.L;
  const distanceFromL = finitePt(J) && finitePt(K) && finitePt(L)
    ? sig(C.distanceToLine(L, J, K))
    : null;
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    order: [...s.order],
    hexagon: s.order.map((name, i) => name + s.order[(i + 1) % 6]),
    sides: g.sides.map((side) => ({ name: side.name, from: pt(side.a), to: pt(side.b) })),
    crossings,
    pascalLine: {
      through: ["J", "K"],
      drawn: g.line.nan !== true,
      from: pt(J),
      to: pt(K),
      distanceFromL,
    },
    circle: { center: pt(s.circle.center), radius: r6(s.circle.radius) },
    collinearityError: sig(r.collinearity),
    scale: r6(r.scale),
    tolerance: TOLERANCE,
    collinear,
    addons: s.addons,
    extend: s.extend,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

/** Every ordering of the six names, for the count of true hexagon cycles. */
function permutations(names: string[]): string[][] {
  const out: string[][] = [];
  const walk = (prefix: string[], rest: string[]): void => {
    if (!rest.length) {
      out.push(prefix);
      return;
    }
    rest.forEach((name, i) => walk([...prefix, name], [...rest.slice(0, i), ...rest.slice(i + 1)]));
  };
  walk([], names);
  return out;
}

/** One key for a cycle regardless of its starting point or direction. */
function cycleKey(order: string[], names: string[]): string {
  const variants: string[] = [];
  for (const seq of [order, [...order].reverse()]) {
    for (let k = 0; k < seq.length; k++) {
      variants.push([...seq.slice(k), ...seq.slice(0, k)].map((n) => names.indexOf(n)).join(","));
    }
  }
  return variants.sort()[0];
}

/** Points chosen so AB and DE are parallel chords when offset is zero. */
function parallelState(C: Core, offset: number): State {
  const fixed: Record<string, number> = {
    A: 0,
    B: Math.PI / 2,
    D: Math.PI,
    E: 3 * Math.PI / 2 + offset,
  };
  const points = C.initialPoints();
  for (const name of C.NAMES) {
    const angle = fixed[name] ?? C.ANGLES[name];
    points[name] = {
      x: C.CENTER.x + C.RADIUS * Math.cos(angle),
      y: C.CENTER.y + C.RADIUS * Math.sin(angle),
    };
  }
  return C.start({ points, order: [...C.ORDER0] });
}

function sineOfAngle(C: Core, u: Pt, v: Pt): number | null {
  const length = Math.hypot(u.x, u.y) * Math.hypot(v.x, v.y);
  return length > 0 ? sig(Math.abs(C.cross(u, v)) / length) : null;
}

function parallelReading(C: Core, offset: number) {
  const s = parallelState(C, offset);
  const g = C.compute(s);
  const r = C.residuals(s);
  const ab = g.sides[0], de = g.sides[3];
  const dirAB = C.sub(ab.b, ab.a);
  const dirDE = C.sub(de.b, de.a);
  const K = r.crossings.K, L = r.crossings.L;
  const crossOpposites = C.cross(dirAB, dirDE);
  return {
    offset: sig(offset),
    sides: { AB: [pt(ab.a), pt(ab.b)], DE: [pt(de.a), pt(de.b)] },
    oppositeSides: {
      cross: sig(crossOpposites),
      hiddenByPixelTest: Math.abs(crossOpposites) < C.PARALLEL_EPS,
      parallelThreshold: C.PARALLEL_EPS,
    },
    crossings: Object.fromEntries(["J", "K", "L"].map((name) => [name, {
      drawn: finitePt(g.crossings[name]),
      point: pt(g.crossings[name]),
      exact: pt(r.crossings[name]),
    }])),
    pascalLine: {
      drawn: g.line.nan !== true,
      from: pt(K),
      to: pt(L),
      sineWithAB: finitePt(K) && finitePt(L) ? sineOfAngle(C, dirAB, C.sub(L, K)) : null,
    },
    collinearityError: sig(r.collinearity),
    tolerance: TOLERANCE,
  };
}

/* The page's own saved state, in the shape Track.state writes. */
const SAVED_ARGS = JSON.stringify({
  points: {
    A: { x: 306.25, y: 225 },
    B: { x: 204.93567162548499, y: 258.6640581058476 },
    C: { x: 260.49132078001986, y: 169.7370405398813 },
    D: { x: 270.3826236893129, y: 277.42719858565647 },
    E: { x: 289.86267480388335, y: 185.31335668666546 },
    F: { x: 193.798647797128, y: 227.3389122618726 },
  },
  order: ["A", "B", "C", "D", "E", "F"],
  addons: false,
  extend: false,
  moves: 1,
  explored: true,
});

export function actions(): GameActions {
  return {
    crossings_collinear: {
      describe:
        "For six points on a circle (optional `points` as {x, y} or [x, y] on the page's 500 x 450 board; omit any to keep the opening positions) and an optional hexagon `order`, draw the six sides and the crossings J = AB∩DE, K = EF∩BC, L = CD∩FA, and measure how far L sits from the line through J and K using the real core's exact intersections. Hidden crossings from the applet's parallel test are reported alongside the exact ones; a bad point, order, mode flag or move count is rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: THEOREM_NOTE };
      },
    },

    hexagon_counts: {
      describe:
        "Enumerate all 6! orders of the six labelled points, measure the Pascal crossings of every one with the real core, and reduce orders that differ only by starting point or direction to count the distinct hexagons; also count the four-point subsets of the same names. This checks the page's '60 quadrilaterals' wording: 60 is the number of hexagons, while C(6,4) = 15 quadrilaterals.",
      args: "{}",
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be a JSON object (none needed)");
        const C = core();
        const orders = permutations(C.NAMES);
        const cycles = new Set<string>();
        let worst = 0;
        let allCollinear = true;
        for (const order of orders) {
          cycles.add(cycleKey(order, C.NAMES));
          const r = C.residuals(C.start({ order }));
          if (!Number.isFinite(r.collinearity) || r.collinearity >= TOLERANCE) allCollinear = false;
          if (Number.isFinite(r.collinearity)) worst = Math.max(worst, r.collinearity);
        }
        const quadrilaterals: string[] = [];
        for (let i = 0; i < C.NAMES.length; i++) {
          for (let j = i + 1; j < C.NAMES.length; j++) {
            for (let k = j + 1; k < C.NAMES.length; k++) {
              for (let l = k + 1; l < C.NAMES.length; l++) {
                quadrilaterals.push(C.NAMES[i] + C.NAMES[j] + C.NAMES[k] + C.NAMES[l]);
              }
            }
          }
        }
        const claimed = 60; // The number written on the cut-the-knot page.
        return {
          pointNames: [...C.NAMES],
          sideOrdersChecked: orders.length,
          distinctHexagons: cycles.size,
          quadrilaterals: quadrilaterals.length,
          firstQuadrilateral: quadrilaterals[0],
          allOrdersCollinear: allCollinear,
          largestCollinearityError: sig(worst),
          tolerance: TOLERANCE,
          pageClaim: {
            claimedQuadrilaterals: claimed,
            slip: claimed !== quadrilaterals.length,
            claimedNumberIsTheHexagonCount: claimed === cycles.size,
          },
          note: COUNT_NOTE,
        };
      },
    },

    parallel_side_caveat: {
      describe:
        "Build the hexagon with AB and DE parallel chords of the circle (E is moved by the optional `offset` radians from the exactly parallel angle, default 0.0003) and show both this near-parallel picture and the exactly parallel one. The core's pixel-scale intersection test hides J in both, while its exact intersections are far away or null and the line through K and L stays parallel to those sides.",
      args: '{"offset":0.0003}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be a JSON object");
        const offset = numArg(args, "offset", 0.0003);
        if (Math.abs(offset) > 0.1) {
          throw new Error(`argument "offset" must be a small angle in radians, got ${JSON.stringify(args.offset)}`);
        }
        return {
          nearParallel: parallelReading(core(), offset),
          exactlyParallel: parallelReading(core(), 0),
          note: PARALLEL_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pascal hexagon state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const savedCircle = circleArg(state, s.circle);
  return {
    stateVersion,
    // The fields the page saved. The core rebuilds the circle through A, C and E.
    points: Object.fromEntries(C.NAMES.map((name) => [name, pt(s.points[name])])),
    circle: { center: pt(savedCircle.center), radius: r6(savedCircle.radius) },
    order: [...s.order],
    addons: s.addons,
    extend: s.extend,
    moves: s.moves,
    explored: s.explored,
    reading: {
      ...reading(C, s),
      circleFromCore: { center: pt(s.circle.center), radius: r6(s.circle.radius) },
      note:
        "Track.state saves the six point positions, the hexagon order, the two display flags, the move count and the explored flag; the core rebuilds the circle through A, C and E and re-draws the six sides and three Pascal crossings from them. "
        + THEOREM_NOTE,
    },
  };
}
