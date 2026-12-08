/*
 * run_game_logic actions and saved-position reader for Three Squares.
 *
 * The real core is three-squares/three-squares-core.js (global
 * ThreeSquaresCore), copied into src/generated/cores/ at build time. Every
 * number reported here comes from it. See _shared.ts for the module shape.
 *
 * The construction: three equal squares placed side by side form rectangle
 * ABCD with bottom dividers F and E, and diagonals BD, BF, BE from the
 * top-right corner B. The three angles along the bottom satisfy
 *   ∠BDC + ∠BFC = ∠BEC = 45°,  i.e.  arctan(1/3) + arctan(1/2) = arctan(1).
 *
 * Adding a second row of three squares below (the Hint) reveals point K
 * directly below E, forming right isosceles triangle BKD (BK = DK = √5,
 * ∠BKD = 90°, ∠BDK = 45°) with △DEK ≅ △FCB. Without adding squares,
 * △BDE ~ △FEB with scale factor √2 proves the same identity via the exterior
 * angle theorem. Hasan Unal generalized it to
 *   arctan((1 - x) / y) + arctan((1 - y) / x) = π/4  for x² + y² = 1, x, y > 0.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Layout = { x0: number; y0: number; s: number };
type Flags = {
  showNames: boolean;
  showAngles: boolean;
  hint: boolean;
};
type State = Flags;
type Points = {
  A: Pt;
  B: Pt;
  C: Pt;
  D: Pt;
  E: Pt;
  F: Pt;
  K: Pt;
  G: Pt;
  H: Pt;
};
type Angles = {
  alpha: number;
  beta: number;
  gamma: number;
  CDK: number;
  DBK: number;
  BDK: number;
  BKD: number;
  alphaPlusBeta: number;
  sumAllThree: number;
  rad: {
    alpha: number;
    beta: number;
    gamma: number;
    CDK: number;
    DBK: number;
    BDK: number;
    BKD: number;
  };
};
type Lengths = {
  BK: number;
  DK: number;
  BD: number;
  BF: number;
  BE: number;
  DE: number;
  EF: number;
  BC: number;
  FC: number;
  EK: number;
};
type Facts = {
  layout: Layout;
  points: Points;
  U: Pt[];
  L: Pt[];
  angles: Angles;
  lengths: Lengths;
  rightAngleSquare: Pt[];
  showNames: boolean;
  showAngles: boolean;
  hint: boolean;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  DEFAULT_SIDE: number;
  DEFAULT_X0: number;
  DEFAULT_Y0: number;
  layoutFromSize(w: number, h: number): Layout;
  start(options?: Partial<State>): State;
  withFlag(state: State, flag: keyof Flags, value: boolean): State;
  compute(state: State, layout?: Layout): Facts;
  tanSum(tanA: number, tanB: number): number;
  unalSum(x: number, y: number): number;
};

const FLAGS = ["showNames", "showAngles", "hint"] as const;
const RAD2DEG = 180 / Math.PI;
const TOLERANCE = 1e-6;
const SIDE_MIN = 1;
const SIDE_MAX = 10000;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeSquaresCore: Core }>)["three-squares"]
    .ThreeSquaresCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });

function angleDeg(v: Pt, p: Pt, q: Pt): number {
  const ax = p.x - v.x;
  const ay = p.y - v.y;
  const bx = q.x - v.x;
  const by = q.y - v.y;
  const na = Math.hypot(ax, ay);
  const nb = Math.hypot(bx, by);
  if (!na || !nb) return 0;
  const cos = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (na * nb)));
  return Math.acos(cos) * RAD2DEG;
}

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, FLAGS, label);
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
  }
  return C.start({
    showNames: source.showNames as boolean,
    showAngles: source.showAngles as boolean,
    hint: source.hint as boolean,
  });
}

function sideValue(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < SIDE_MIN || value > SIDE_MAX) {
    throw new Error(`${label} must be a finite number in ${SIDE_MIN}..${SIDE_MAX}`);
  }
  return value;
}

/** Tool arguments start from the opening configuration; flags and optional square side may be replaced. */
function stateAndLayoutFromArgs(C: Core, args: Json): { state: State; layout?: Layout } {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed: readonly string[] = [...FLAGS, "side"];
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  const opening = C.start();
  const flags: Flags = {
    showNames: opening.showNames,
    showAngles: opening.showAngles,
    hint: opening.hint,
  };
  for (const flag of FLAGS) {
    if (flag in args) {
      if (typeof args[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
      flags[flag] = args[flag] as boolean;
    }
  }
  const state = C.start(flags);
  if (!("side" in args)) return { state };
  const s = sideValue(args.side, 'argument "side"');
  return { state, layout: { x0: C.DEFAULT_X0, y0: C.DEFAULT_Y0, s } };
}

function shownFlags(s: State): Flags {
  return {
    showNames: s.showNames,
    showAngles: s.showAngles,
    hint: s.hint,
  };
}

function report(C: Core, s: State, layout?: Layout) {
  const g = C.compute(s, layout);
  const tanSumVal = C.tanSum(1 / 3, 1 / 2);
  const identityHolds =
    Math.abs(g.angles.alphaPlusBeta - g.angles.gamma) < TOLERANCE &&
    Math.abs(g.angles.gamma - 45) < TOLERANCE &&
    Math.abs(g.angles.sumAllThree - 90) < TOLERANCE &&
    Math.abs(tanSumVal - 1) < TOLERANCE;
  return {
    layout: { x0: r6(g.layout.x0), y0: r6(g.layout.y0), s: r6(g.layout.s) },
    points: {
      A: pt(g.points.A),
      B: pt(g.points.B),
      C: pt(g.points.C),
      D: pt(g.points.D),
      E: pt(g.points.E),
      F: pt(g.points.F),
      K: pt(g.points.K),
      G: pt(g.points.G),
      H: pt(g.points.H),
    },
    anglesDeg: {
      alpha: r6(g.angles.alpha),
      beta: r6(g.angles.beta),
      gamma: r6(g.angles.gamma),
      alphaPlusBeta: r6(g.angles.alphaPlusBeta),
      sumAllThree: r6(g.angles.sumAllThree),
      CDK: r6(g.angles.CDK),
      BDK: r6(g.angles.BDK),
      DBK: r6(g.angles.DBK),
      BKD: r6(g.angles.BKD),
    },
    anglesRad: {
      alpha: r6(g.angles.rad.alpha),
      beta: r6(g.angles.rad.beta),
      gamma: r6(g.angles.rad.gamma),
    },
    lengthsInSquareSides: {
      BK: r6(g.lengths.BK),
      DK: r6(g.lengths.DK),
      BD: r6(g.lengths.BD),
      BF: r6(g.lengths.BF),
      BE: r6(g.lengths.BE),
      DE: r6(g.lengths.DE),
      EF: r6(g.lengths.EF),
      BC: r6(g.lengths.BC),
      FC: r6(g.lengths.FC),
      EK: r6(g.lengths.EK),
    },
    tanSum: r6(tanSumVal),
    identityHolds,
    shown: shownFlags(s),
    note:
      "Three equal squares form rectangle ABCD with bottom dividers F and E. ∠BDC = arctan(1/3), ∠BFC = arctan(1/2) and ∠BEC = arctan(1) = 45°, satisfying ∠BDC + ∠BFC = ∠BEC = 45° and tan(α + β) = (1/3 + 1/2) / (1 - 1/6) = 1.",
  };
}

/** The second-row Hint proof: right isosceles △BKD and congruence △DEK ≅ △FCB. */
function hintProofCheck(C: Core, s: State, layout?: Layout) {
  const g = C.compute(s, layout);
  const { B, D, K } = g.points;
  const side = g.layout.s;
  const kbX = (B.x - K.x) / side;
  const kbY = (B.y - K.y) / side;
  const kdX = (D.x - K.x) / side;
  const kdY = (D.y - K.y) / side;
  const dotProduct = kbX * kdX + kbY * kdY;

  const isRightIsoscelesBKD =
    Math.abs(g.lengths.BK - g.lengths.DK) < TOLERANCE &&
    Math.abs(g.lengths.BK - Math.sqrt(5)) < TOLERANCE &&
    Math.abs(g.lengths.BD - Math.sqrt(10)) < TOLERANCE &&
    Math.abs(dotProduct) < TOLERANCE &&
    Math.abs(g.angles.BKD - 90) < TOLERANCE &&
    Math.abs(g.angles.BDK - 45) < TOLERANCE &&
    Math.abs(g.angles.DBK - 45) < TOLERANCE;

  const congruentDEKandFCB =
    Math.abs(g.lengths.DE - g.lengths.FC) < TOLERANCE &&
    Math.abs(g.lengths.EK - g.lengths.BC) < TOLERANCE &&
    Math.abs(g.lengths.DK - g.lengths.BF) < TOLERANCE &&
    Math.abs(g.angles.CDK - g.angles.beta) < TOLERANCE;

  const sumMatchesBDK = Math.abs(g.angles.alpha + g.angles.CDK - g.angles.BDK) < TOLERANCE;

  return {
    triangleBKD: {
      BK: r6(g.lengths.BK),
      DK: r6(g.lengths.DK),
      BD: r6(g.lengths.BD),
      dotProduct: r6(dotProduct),
      angleBKD: r6(g.angles.BKD),
      angleBDK: r6(g.angles.BDK),
      angleDBK: r6(g.angles.DBK),
      isRightIsosceles: isRightIsoscelesBKD,
    },
    congruenceDEKandFCB: {
      DE: r6(g.lengths.DE),
      FC: r6(g.lengths.FC),
      EK: r6(g.lengths.EK),
      BC: r6(g.lengths.BC),
      DK: r6(g.lengths.DK),
      BF: r6(g.lengths.BF),
      angleCDK: r6(g.angles.CDK),
      angleBFC: r6(g.angles.beta),
      congruent: congruentDEKandFCB,
    },
    alphaPlusCDK: r6(g.angles.alpha + g.angles.CDK),
    sumMatchesBDK,
    hintShown: s.hint,
    tolerance: TOLERANCE,
    note:
      "Attaching a second row of three squares places K directly below E. Vectors KB and KD have equal length √5 and dot product 0, so △BKD is right isosceles with ∠BDK = 45°. Since △DEK ≅ △FCB, ∠CDK = ∠BFC, giving ∠BDC + ∠BFC = ∠BDK = 45° = ∠BEC.",
  };
}

/** Purely geometric proof without a second row: △BDE ~ △FEB with scale factor √2. */
function similarTrianglesCheck(C: Core, s: State, layout?: Layout) {
  const g = C.compute(s, layout);
  const ratio1 = g.lengths.DE / g.lengths.BE;
  const ratio2 = g.lengths.BE / g.lengths.EF;
  const ratio3 = g.lengths.BD / g.lengths.BF;
  const scaleFactor = Math.SQRT2;
  const maxRatioError = Math.max(
    Math.abs(ratio1 - scaleFactor),
    Math.abs(ratio2 - scaleFactor),
    Math.abs(ratio3 - scaleFactor),
  );
  const similar = maxRatioError < TOLERANCE;

  const angleFBE = angleDeg(g.points.B, g.points.F, g.points.E);
  const fbeEqualsAlpha = Math.abs(angleFBE - g.angles.alpha) < TOLERANCE;
  const exteriorSum = angleFBE + g.angles.beta;
  const exteriorAngleHolds = fbeEqualsAlpha && Math.abs(exteriorSum - g.angles.gamma) < TOLERANCE;

  return {
    sidesBDE: {
      DE: r6(g.lengths.DE),
      BE: r6(g.lengths.BE),
      BD: r6(g.lengths.BD),
    },
    sidesFEB: {
      BE: r6(g.lengths.BE),
      EF: r6(g.lengths.EF),
      BF: r6(g.lengths.BF),
    },
    ratios: {
      DE_over_BE: r6(ratio1),
      BE_over_EF: r6(ratio2),
      BD_over_BF: r6(ratio3),
    },
    expectedScaleFactor: r6(scaleFactor),
    maxRatioError: r6(maxRatioError),
    similar,
    angleFBE: r6(angleFBE),
    angleBDC: r6(g.angles.alpha),
    angleBFE: r6(g.angles.beta),
    angleBEC: r6(g.angles.gamma),
    exteriorSum: r6(exteriorSum),
    exteriorAngleHolds,
    tolerance: TOLERANCE,
    note:
      "In △BDE and △FEB, DE/BE = BE/EF = BD/BF = √2, so △BDE ~ △FEB. Therefore ∠FBE = ∠BDC = α, and by the exterior angle theorem on △FEB, ∠BEC = ∠FBE + ∠BFE = α + β = 45°.",
  };
}

/** Hasan Unal's generalization: arctan((1 - x) / y) + arctan((1 - y) / x) = π/4 for x² + y² = 1, x, y > 0. */
function unalCheck(C: Core, args: Json) {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed = ["x", "y", "angleDeg"];
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  const hasAngle = "angleDeg" in args;
  const hasX = "x" in args;
  const hasY = "y" in args;
  if (hasAngle && (hasX || hasY)) {
    throw new Error('pass either "angleDeg" or both "x" and "y", not both');
  }
  if (hasX !== hasY) {
    throw new Error('arguments "x" and "y" must be provided together');
  }

  let x: number;
  let y: number;
  if (hasAngle) {
    const deg = args.angleDeg;
    if (typeof deg !== "number" || !Number.isFinite(deg) || deg <= 0 || deg >= 90) {
      throw new Error('argument "angleDeg" must be a finite number strictly between 0 and 90');
    }
    const rad = deg / RAD2DEG;
    x = Math.cos(rad);
    y = Math.sin(rad);
  } else if (hasX && hasY) {
    const rawX = args.x;
    const rawY = args.y;
    if (typeof rawX !== "number" || !Number.isFinite(rawX) || rawX <= 0 || rawX >= 1) {
      throw new Error('argument "x" must be a finite number strictly between 0 and 1');
    }
    if (typeof rawY !== "number" || !Number.isFinite(rawY) || rawY <= 0 || rawY >= 1) {
      throw new Error('argument "y" must be a finite number strictly between 0 and 1');
    }
    if (Math.abs(rawX * rawX + rawY * rawY - 1) > TOLERANCE) {
      throw new Error('arguments "x" and "y" must lie on the unit circle x² + y² = 1');
    }
    x = rawX;
    y = rawY;
  } else {
    // Default: 3-4-5 right triangle, recovering arctan(1/3) + arctan(1/2) = 45°.
    x = 3 / 5;
    y = 4 / 5;
  }

  const tanAlpha = (1 - y) / x;
  const tanBeta = (1 - x) / y;
  const sumRad = C.unalSum(x, y);
  const sumDeg = sumRad * RAD2DEG;
  const errorDeg = Math.abs(sumDeg - 45);
  const tanSumVal = C.tanSum(tanAlpha, tanBeta);
  const isThreeSquaresCase =
    (Math.abs(x - 0.6) < TOLERANCE && Math.abs(y - 0.8) < TOLERANCE) ||
    (Math.abs(x - 0.8) < TOLERANCE && Math.abs(y - 0.6) < TOLERANCE);

  return {
    x: r6(x),
    y: r6(y),
    unitCircleError: r6(Math.abs(x * x + y * y - 1)),
    tanAlpha: r6(tanAlpha),
    tanBeta: r6(tanBeta),
    alphaDeg: r6(Math.atan(tanAlpha) * RAD2DEG),
    betaDeg: r6(Math.atan(tanBeta) * RAD2DEG),
    sumRad: r6(sumRad),
    sumDeg: r6(sumDeg),
    tanSum: r6(tanSumVal),
    errorDeg: r6(errorDeg),
    toleranceDeg: TOLERANCE,
    equals45Deg: errorDeg < TOLERANCE,
    isThreeSquaresCase,
    note:
      "For any positive (x, y) on the unit circle x² + y² = 1, arctan((1 - x) / y) + arctan((1 - y) / x) = π/4 (45°). The 3-4-5 triangle (x = 3/5, y = 4/5) gives tangents 1/2 and 1/3, recovering the Three Squares identity.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Compute the Three Squares diagram with the real core: the 9 grid points A..H and K, all angles in degrees and radians, side lengths in square-side units, and tan(α + β) = 1. Optional booleans showNames, showAngles, hint default to false; optional side (1..10000) scales the square size to verify scale invariance.",
      args: '{ "showNames": true, "showAngles": true }',
      run: (args) => {
        const C = core();
        const { state, layout } = stateAndLayoutFromArgs(C, args);
        return report(C, state, layout);
      },
    },
    hint_proof: {
      describe:
        "Verify the second-row Hint proof with the real core: triangle BKD has legs BK = DK = √5 and dot product 0 (right isosceles with ∠BDK = 45°), and △DEK ≅ △FCB gives ∠CDK = ∠BFC, so ∠BDC + ∠BFC = ∠BDK = 45° = ∠BEC. Accepts optional showNames, showAngles, hint and side.",
      args: '{ "hint": true }',
      run: (args) => {
        const C = core();
        const { state, layout } = stateAndLayoutFromArgs(C, args);
        return hintProofCheck(C, state, layout);
      },
    },
    similar_triangles: {
      describe:
        "Verify the no-extra-squares proof via similar triangles △BDE ~ △FEB (side ratios DE/BE = BE/EF = BD/BF = √2) and the exterior angle theorem ∠BEC = ∠FBE + ∠BFE = α + β = 45°. Accepts optional showNames, showAngles, hint and side.",
      args: "{}",
      run: (args) => {
        const C = core();
        const { state, layout } = stateAndLayoutFromArgs(C, args);
        return similarTrianglesCheck(C, state, layout);
      },
    },
    unal_generalization: {
      describe:
        "Evaluate Hasan Unal's generalization arctan((1 - x) / y) + arctan((1 - y) / x) = 45° for positive (x, y) on the unit circle x² + y² = 1 using the real core's unalSum and tanSum. Pass either angleDeg strictly in (0, 90), or both x and y in (0, 1) with x² + y² = 1; omit all arguments for the 3-4-5 triangle (x = 0.6, y = 0.8).",
      args: "{}",
      run: (args) => {
        const C = core();
        return unalCheck(C, args);
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Squares state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Squares position");
  const opening = C.start();
  const openingPicture = FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    hintProof: hintProofCheck(C, s),
    similarTriangles: similarTrianglesCheck(C, s),
    note:
      "A geometric proof to explore, with no win or loss. The three checkbox flags (showNames, showAngles, hint) are rebuilt with the same core the page draws with; the angle identity ∠BDC + ∠BFC = ∠BEC = 45° holds regardless of which overlays are turned on.",
  };
}
