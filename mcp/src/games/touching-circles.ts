/*
 * run_game_logic actions and saved-position reader for Touching Circles.
 *
 * The real core is touching-circles/touching-circles-core.js (global
 * TouchingCirclesCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's
 * 400 x 300 viewBox, y down. See _shared.ts for the module shape.
 *
 * Given an n-gon with vertices V_0..V_{n-1} and side lengths a_i = |V_i V_{i+1}|,
 * circles centered at each vertex are mutually tangent iff r_i + r_{i+1} = a_i
 * (indices mod n). Eliminating r_1..r_{n-1} yields
 *   r_0 = a_{n-1} - a_{n-2} + ... + (-1)^{n-1} a_0 + (-1)^n r_0.
 * - For odd n, (-1)^n = -1 (determinant 2): there is a unique solution
 *   r_0 = (a_0 - a_1 + ... + a_{n-1}) / 2.
 * - For even n, (-1)^n = +1 (determinant 0): a solution exists iff the
 *   alternating sum a_0 - a_1 + ... - a_{n-1} = 0, in which case r_0 (slider X)
 *   is free and generates a one-parameter family (r_i + (-1)^i s).
 * Negative signed radii are drawn with |r_i| and touch their neighbors
 * internally. For n = 4, the closing condition a_1 + a_3 = a_2 + a_4 is
 * Pitot's theorem for a tangential quadrilateral, and all four tangency points
 * lie on a circle centered at the incenter for every choice of r_1.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { n: number; x: number; V: Pt[] };
type CircleInfo = {
  center: Pt;
  signedRadius: number;
  radius: number;
  internal: boolean;
};
type TouchPoint = {
  x: number;
  y: number;
  internal: boolean;
  closing: boolean;
};
type Computed = {
  n: number;
  x: number;
  isOdd: boolean;
  sides: number[];
  altSum: number;
  signedRadii: number[];
  circles: CircleInfo[];
  closingGap: number;
  isClosed: boolean;
  negativeCount: number;
  touchPoints: (TouchPoint | null)[];
};
type Core = {
  BOARD: { width: number; height: number; margin: number };
  MIN_N: number;
  MAX_N: number;
  DEFAULT_N: number;
  MIN_X: number;
  MAX_X: number;
  DEFAULT_X: number;
  CLOSED_EPS: number;
  makePolygon(n: number, rng?: () => number): Pt[];
  start(options?: { n?: number; x?: number; V?: Pt[]; rng?: () => number }): State;
  withVertex(state: State, index: number, pt: Pt): State;
  withN(state: State, n: number, rng?: () => number): State;
  withX(state: State, x: number): State;
  reset(state: State, rng?: () => number): State;
  compute(state: State): Computed;
};

const TOLERANCE = 1e-6;
const DEGENERATE_SIDE = 1e-9;

const core = (): Core =>
  (cores as unknown as Record<string, { TouchingCirclesCore: Core }>)["touching-circles"]
    .TouchingCirclesCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function nValue(C: Core, value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < C.MIN_N || value > C.MAX_N) {
    throw new Error(`${label} must be an integer in ${C.MIN_N}..${C.MAX_N}`);
  }
  return value;
}

function xValue(C: Core, value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < C.MIN_X || value > C.MAX_X) {
    throw new Error(`${label} must be a finite number in ${C.MIN_X}..${C.MAX_X}`);
  }
  return value;
}

function pointValue(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  const xMin = C.BOARD.margin;
  const xMax = C.BOARD.width - C.BOARD.margin;
  const yMin = C.BOARD.margin;
  const yMax = C.BOARD.height - C.BOARD.margin;
  if (typeof x !== "number" || !Number.isFinite(x) || x < xMin || x > xMax) {
    throw new Error(`${label}.x must be a finite number in ${xMin}..${xMax}`);
  }
  if (typeof y !== "number" || !Number.isFinite(y) || y < yMin || y > yMax) {
    throw new Error(`${label}.y must be a finite number in ${yMin}..${yMax}`);
  }
  return { x, y };
}

/** Rebuild the page's state through the core's own start(). */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["n", "x", "V"], label);
  const n = nValue(C, source.n, `${label} n`);
  const x = xValue(C, source.x, `${label} x`);
  if (!Array.isArray(source.V) || source.V.length !== n) {
    throw new Error(`${label} V must be an array of ${n} vertices`);
  }
  const V = source.V.map((v, i) => pointValue(C, v, `${label} V[${i}]`));
  return C.start({ n, x, V });
}

/** Tool arguments start from the opening configuration; n, x, and V may be replaced. */
function stateFromArgs(C: Core, args: Json, extraAllowed: readonly string[] = []): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed = ["n", "x", "V", ...extraAllowed];
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  const hasN = "n" in args;
  const hasX = "x" in args;
  const hasV = "V" in args;
  const x = hasX ? xValue(C, args.x, 'argument "x"') : C.DEFAULT_X;

  if (hasV) {
    if (!Array.isArray(args.V) || args.V.length < C.MIN_N || args.V.length > C.MAX_N) {
      throw new Error(`argument "V" must be an array of ${C.MIN_N}..${C.MAX_N} vertices`);
    }
    const n = hasN ? nValue(C, args.n, 'argument "n"') : args.V.length;
    if (args.V.length !== n) {
      throw new Error(`argument "V" has length ${args.V.length}, expected n = ${n}`);
    }
    const V = args.V.map((v, i) => pointValue(C, v, `argument "V"[${i}]`));
    return C.start({ n, x, V });
  }

  const n = hasN ? nValue(C, args.n, 'argument "n"') : C.DEFAULT_N;
  return C.start({ n, x });
}

function circumcircle3(a: Pt, b: Pt, c: Pt): { center: Pt; radius: number } | null {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < 1e-9) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const ux = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d;
  const uy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d;
  const center = { x: ux, y: uy };
  const radius = Math.hypot(a.x - ux, a.y - uy);
  return { center, radius };
}

function isConvexQuad(V: Pt[]): boolean {
  if (V.length !== 4) return false;
  let sign = 0;
  for (let i = 0; i < 4; i++) {
    const a = V[i];
    const b = V[(i + 1) % 4];
    const c = V[(i + 2) % 4];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) < 1e-6) return false;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

/** The whole picture from one compute(). */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const degenerateSides: number[] = [];
  for (let i = 0; i < g.n; i++) {
    if (g.sides[i] < DEGENERATE_SIDE) degenerateSides.push(i + 1);
  }
  const allPositive = g.negativeCount === 0 && g.signedRadii.every((r) => r > DEGENERATE_SIDE);

  let note: string;
  if (g.isOdd) {
    note =
      `N = ${g.n} (odd): the cyclic system has determinant 2 and a unique solution with r₁ = altSum / 2 = ${r6(g.signedRadii[0])}. ` +
      (g.negativeCount > 0
        ? `${g.negativeCount} circle(s) have a negative signed radius and touch their neighbors internally.`
        : "Every circle has a non-negative radius and touches its neighbors externally.");
  } else if (g.isClosed) {
    note =
      `N = ${g.n} (even): the alternating side sum is ${r6(g.altSum)} (within ${C.CLOSED_EPS} of 0), so the chain closes. ` +
      `Moving the r₁ slider (${r6(g.x)}) shifts radii by (+s, -s, +s, -s, ...) to trace infinitely many solutions.`;
  } else {
    note =
      `N = ${g.n} (even): the alternating side sum is ${r6(g.altSum)}, leaving a closing gap of ${r6(Math.abs(g.closingGap))} between the last and first circles regardless of r₁ = ${r6(g.x)}. ` +
      "Drag a vertex so the alternating side sum reaches 0 to close the chain.";
  }

  return {
    n: g.n,
    parity: g.isOdd ? "odd" : "even",
    sliderX: r6(g.x),
    sliderActive: !g.isOdd,
    vertices: s.V.map(pt),
    sides: g.sides.map(r6),
    altSum: r6(g.altSum),
    signedRadii: g.signedRadii.map(r6),
    circles: g.circles.map((c, i) => ({
      index: i + 1,
      center: pt(c.center),
      signedRadius: r6(c.signedRadius),
      radius: r6(c.radius),
      internal: c.internal,
    })),
    closingGap: r6(g.closingGap),
    isClosed: g.isClosed,
    exactClosure: Math.abs(g.closingGap) < TOLERANCE,
    closedTolerance: C.CLOSED_EPS,
    negativeCount: g.negativeCount,
    allPositive,
    degenerateSides,
    touchPoints: g.touchPoints.map((tp) =>
      tp === null ? null : { x: r6(tp.x), y: r6(tp.y), internal: tp.internal, closing: tp.closing },
    ),
    note,
  };
}

/** Verify r_i + r_{i+1} = a_i on every side and classify external vs internal tangency. */
function tangencyCheck(C: Core, s: State) {
  const g = C.compute(s);
  const edgeResiduals: number[] = [];
  const tangencyTypes: ("external" | "internal" | "degenerate" | "open")[] = [];
  const internalEdges: number[] = [];
  let maxNonClosingError = 0;

  for (let i = 0; i < g.n; i++) {
    const j = (i + 1) % g.n;
    const residual = g.signedRadii[i] + g.signedRadii[j] - g.sides[i];
    edgeResiduals.push(r6(residual));
    if (i < g.n - 1) {
      maxNonClosingError = Math.max(maxNonClosingError, Math.abs(residual));
    }

    if (g.sides[i] < DEGENERATE_SIDE) {
      tangencyTypes.push("degenerate");
    } else if (i === g.n - 1 && !g.isClosed) {
      tangencyTypes.push("open");
    } else if (g.signedRadii[i] < -DEGENERATE_SIDE || g.signedRadii[j] < -DEGENERATE_SIDE) {
      tangencyTypes.push("internal");
      internalEdges.push(i + 1);
    } else {
      tangencyTypes.push("external");
    }
  }

  const closingError = Math.abs(g.closingGap);
  const allEdgesExact = maxNonClosingError < TOLERANCE && closingError < TOLERANCE;
  const altSumIdentityHolds = g.isOdd
    ? Math.abs(g.signedRadii[0] - g.altSum / 2) < TOLERANCE && closingError < TOLERANCE
    : Math.abs(g.closingGap - g.altSum) < TOLERANCE;

  // Adjacent radii sum to a_i >= 0, so two neighbors can never both be strictly negative.
  let adjacentNegatives = false;
  for (let i = 0; i < g.n; i++) {
    const j = (i + 1) % g.n;
    if (i === g.n - 1 && !g.isClosed) continue;
    if (g.signedRadii[i] < -DEGENERATE_SIDE && g.signedRadii[j] < -DEGENERATE_SIDE) {
      adjacentNegatives = true;
    }
  }

  return {
    n: g.n,
    parity: g.isOdd ? "odd" : "even",
    edgeResiduals,
    maxNonClosingError: r6(maxNonClosingError),
    closingGap: r6(g.closingGap),
    closingError: r6(closingError),
    allEdgesExact,
    closedWithinTolerance: g.isClosed,
    altSumIdentityHolds,
    tangencyTypes,
    internalEdges,
    adjacentNegatives,
    tolerance: TOLERANCE,
    note:
      "Edges 1..N-1 satisfy r_i + r_{i+1} = a_i by construction. On the closing edge N, r_N + r_1 - a_N is identically 0 for odd N and identically equal to the alternating side sum for even N. Whenever one signed radius is negative, its neighbor must be positive and larger, so the smaller circle sits inside the larger and touches it internally.",
  };
}

/** Test the odd/even parity dichotomy and how sliding r_1 shifts the even-n family. */
function parityFamily(C: Core, s: State, x2?: number) {
  const g1 = C.compute(s);
  const targetX = x2 !== undefined ? x2 : (s.x <= 150 ? s.x + 25 : s.x - 25);
  const s2 = C.withX(s, targetX);
  const g2 = C.compute(s2);
  const deltaX = s2.x - s.x;

  const radiusDiffs = g1.signedRadii.map((r, i) => r6(g2.signedRadii[i] - r));
  const maxRadiiChange = Math.max(...g1.signedRadii.map((r, i) => Math.abs(g2.signedRadii[i] - r)));
  const alternatingShiftHolds = g1.isOdd
    ? maxRadiiChange < TOLERANCE
    : g1.signedRadii.every((r, i) => Math.abs((g2.signedRadii[i] - r) - (i % 2 === 0 ? deltaX : -deltaX)) < TOLERANCE);
  const gapInvariant = Math.abs(g2.closingGap - g1.closingGap) < TOLERANCE;

  // For even n, r_i(t) = c_i + (-1)^i * t; all r_i >= 0 iff max(-c_{2k}) <= t <= min(c_{2k+1}).
  let allPositiveInterval: { min: number; max: number; nonEmpty: boolean } | null = null;
  if (!g1.isOdd) {
    let lo = -Infinity;
    let hi = Infinity;
    for (let i = 0; i < g1.n; i++) {
      const ci = g1.signedRadii[i] - (i % 2 === 0 ? g1.x : -g1.x);
      if (i % 2 === 0) lo = Math.max(lo, -ci);
      else hi = Math.min(hi, ci);
    }
    allPositiveInterval = {
      min: r6(lo),
      max: r6(hi),
      nonEmpty: lo <= hi + TOLERANCE,
    };
  }

  return {
    n: g1.n,
    parity: g1.isOdd ? "odd" : "even",
    systemDeterminant: g1.isOdd ? 2 : 0,
    solutionCount: g1.isOdd ? "unique" : (g1.isClosed ? "infinitely many" : "none"),
    x1: r6(s.x),
    x2: r6(s2.x),
    deltaX: r6(deltaX),
    radiiAtX1: g1.signedRadii.map(r6),
    radiiAtX2: g2.signedRadii.map(r6),
    radiusDiffs,
    radiiUnchanged: maxRadiiChange < TOLERANCE,
    alternatingShiftHolds,
    closingGapAtX1: r6(g1.closingGap),
    closingGapAtX2: r6(g2.closingGap),
    gapInvariant,
    allPositiveInterval,
    tolerance: TOLERANCE,
    note: g1.isOdd
      ? "For odd N, the slider r₁ is ignored because the cyclic system has determinant 2 and one unique solution r₁ = (a₁ − a₂ + … + aₙ) / 2."
      : "For even N, the cyclic system has determinant 0: changing r₁ by s shifts every radius by (+s, −s, +s, −s, …) and leaves the closing gap (= alternating side sum) unchanged. All radii stay non-negative precisely when r₁ lies inside allPositiveInterval.",
  };
}

/** Check Pitot's theorem (a_1 + a_3 = a_2 + a_4) and the concyclicity of the 4 tangency points for N = 4. */
function pitotCheck(C: Core, s: State) {
  if (s.n !== 4) {
    return {
      applicable: false,
      n: s.n,
      note: "Pitot's theorem applies to quadrilaterals (N = 4). Set N = 4 or pass four vertices V to test whether opposite sides have equal sums and all four touchpoints lie on one circle.",
    };
  }

  const g = C.compute(s);
  const [a1, a2, a3, a4] = g.sides;
  const a1PlusA3 = a1 + a3;
  const a2PlusA4 = a2 + a4;
  const diff = a1PlusA3 - a2PlusA4;
  const convex = isConvexQuad(s.V);
  const exactPitot = Math.abs(diff) < TOLERANCE;
  const isPitot = g.isClosed;

  let touchpointsCircle: {
    center: Pt;
    radius: number;
    maxError: number;
    concyclic: boolean;
  } | null = null;

  const tps = g.touchPoints;
  if (tps[0] && tps[1] && tps[2] && tps[3]) {
    const cc = circumcircle3(tps[0], tps[1], tps[2]);
    if (cc) {
      const errors = tps.map((t) =>
        Math.abs(Math.hypot(t!.x - cc.center.x, t!.y - cc.center.y) - cc.radius),
      );
      const maxError = Math.max(...errors);
      touchpointsCircle = {
        center: pt(cc.center),
        radius: r6(cc.radius),
        maxError: r6(maxError),
        concyclic: maxError < 1e-3,
      };
    }
  }

  return {
    applicable: true,
    n: 4,
    sliderX: r6(g.x),
    convex,
    oppositeSideSums: {
      a1PlusA3: r6(a1PlusA3),
      a2PlusA4: r6(a2PlusA4),
      diff: r6(diff),
    },
    isPitot,
    exactPitot,
    negativeCount: g.negativeCount,
    touchpointsCircle,
    note:
      "For N = 4, the closing condition a₁ − a₂ + a₃ − a₄ = 0 is Pitot's theorem a₁ + a₃ = a₂ + a₄ for a tangential quadrilateral. When a convex 4-gon satisfies it, all four tangency points lie on one circle centered at the incenter for every value of r₁ (even when some radii are negative).",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Compute the polygon sides, alternating side sum, signed circle radii, closing gap, and tangency points in the 400 by 300 viewBox (y down). Accepts optional n (integer 3..40), x (slider r₁ in 0..200, used when n is even), and V (array of { x, y } vertices inside 14..386 by 14..286). Anything omitted uses the opening triangle.",
      args: '{ "n": 4, "x": 40 }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    tangency_check: {
      describe:
        "Verify r_i + r_{i+1} = a_i on every side of the polygon, check the alternating-sum identity for the closing gap, and classify each edge as external tangency, internal tangency (negative signed radius), degenerate, or open. Accepts n, x, and V.",
      args: "{}",
      run: (args) => {
        const C = core();
        return tangencyCheck(C, stateFromArgs(C, args));
      },
    },
    parity_family: {
      describe:
        "Compare two slider settings x and x2 on the same polygon to show why odd N has a unique chain (determinant 2, slider ignored) while even N shifts radii by (+s, -s, +s, -s, ...) with an invariant closing gap (determinant 0), and report the all-positive interval for r₁. Accepts n, x, V, and optional x2 (0..200).",
      args: '{ "n": 4, "x": 30, "x2": 80 }',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args, ["x2"]);
        const x2 = "x2" in args ? xValue(C, args.x2, 'argument "x2"') : undefined;
        return parityFamily(C, s, x2);
      },
    },
    pitot_check: {
      describe:
        "For a quadrilateral (N = 4), test Pitot's condition a₁ + a₃ = a₂ + a₄, convexity, and whether all four circle tangency points lie on a single circle centered at the quadrilateral's incenter. Accepts n, x, and V.",
      args: '{ "V": [{ "x": 140, "y": 90 }, { "x": 260, "y": 90 }, { "x": 260, "y": 210 }, { "x": 140, "y": 210 }], "x": 45 }',
      run: (args) => {
        const C = core();
        return pitotCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Touching Circles state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Touching Circles position");
  const opening = C.start();
  const openingPicture =
    s.n === opening.n &&
    s.x === opening.x &&
    s.V.every((p, i) => Math.abs(p.x - opening.V[i].x) < 1e-12 && Math.abs(p.y - opening.V[i].y) < 1e-12);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    tangencyCheck: tangencyCheck(C, s),
    parityFamily: parityFamily(C, s),
    pitotCheck: pitotCheck(C, s),
    note:
      "An interactive geometry demo with no win or loss. The saved polygon vertices V, count n, and slider x are rebuilt with the same core the page draws with; odd polygons always close uniquely, while even polygons close iff the alternating side sum is zero.",
  };
}
