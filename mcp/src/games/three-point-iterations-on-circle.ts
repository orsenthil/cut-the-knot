/*
 * run_game_logic actions and saved-position reader for Three Point Iterations
 * on a Circle.
 *
 * The real core is
 * three-point-iterations-on-circle/three-point-iterations-on-circle-core.js
 * (global ThreePointIterationsOnCircleCore), copied into src/generated/cores/
 * at build time. Every number reported here comes from it, in board units of
 * the page's 400 x 300 viewBox (circle centered at (200, 150) with radius 100,
 * y down). See _shared.ts for the module shape.
 *
 * The construction: starting from X on circle c, extend XP to meet c again at
 * X_P, X_P Q to meet c at X_Q, and X_Q R to meet c at X_R, defining f(X) = X_R.
 * Each chord step is a projective involution of c; their composition f is a
 * Mobius transformation with matrix M = M_r M_q M_p, trace
 * 4 * Area_signed(PQR) / R^2 and determinant
 * (1 - OP^2 / R^2)(1 - OQ^2 / R^2)(1 - OR^2 / R^2). The discriminant
 * tr(M)^2 - 4 det(M) classifies f as elliptic, parabolic, hyperbolic,
 * reversing-hyperbolic, involution or singular, and its fixed points solve
 * Castillon's problem (inscribed triangles whose sides pass through P, Q, R).
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type ShowMode = "last1" | "last3" | "last6";
type Regime =
  | "singular"
  | "elliptic"
  | "parabolic"
  | "involution"
  | "hyperbolic"
  | "reversing-hyperbolic";

type State = {
  P: Pt;
  Q: Pt;
  R: Pt;
  X: Pt;
  steps: number;
  showNames: boolean;
  showWhich: ShowMode;
};

type StartOpts = Partial<State> & { angleX?: number };

type Analysis = {
  regime: Regime;
  matrix: [[number, number], [number, number]];
  tr: number;
  det: number;
  disc: number;
  areaSigned: number;
  insideCount: number;
  outsideCount: number;
  onCircleCount: number;
  orientationPreserving: boolean;
  converges: boolean;
  fixedPoints: Pt[];
  attracting: Pt | null;
  repelling: Pt | null;
  rotationAngle: number | null;
};

type Facts = {
  circle: Circle;
  points: Pt[];
  segments: [Pt, Pt][];
  steps: number;
  last: Pt;
  shownPrimary: number[];
  shownSecondary: number[];
  analysis: Analysis;
  cycleStepDist: number | null;
  showYLabel: boolean;
};

type Core = {
  APPLET: {
    width: number;
    height: number;
    radius: number;
    center: Pt;
    margin: number;
    maxSteps: number;
  };
  CIRCLE: Circle;
  SHOW_MODES: readonly ShowMode[];
  start(opts?: StartOpts): State;
  clampToBoard(p: Pt): Pt;
  projectToCircle(p: Pt, circle?: Circle): Pt;
  withPoint(state: State, name: "P" | "Q" | "R" | "X", p: Pt): State;
  addSteps(state: State, delta: number): State;
  clearSteps(state: State): State;
  withOption(state: State, key: "showNames" | "showWhich", value: boolean | ShowMode): State;
  stepThroughPoint(circle: Circle, Y: Pt, S: Pt): Pt;
  applyF(circle: Circle, P: Pt, Q: Pt, R: Pt, X: Pt): { xp: Pt; xq: Pt; xr: Pt };
  classify(circle: Circle, P: Pt, Q: Pt, R: Pt): Analysis;
  compute(state: State): Facts;
  distance(a: Pt, b: Pt): number;
  pointOnCircle(cx: number, cy: number, r: number, angle: number): Pt;
};

const PIVOT_NAMES = ["P", "Q", "R"] as const;
const STATE_FIELDS = ["P", "Q", "R", "X", "steps", "showNames", "showWhich"] as const;
const ARG_FIELDS = ["P", "Q", "R", "X", "angleX", "steps", "showNames", "showWhich"] as const;
const TOLERANCE = 1e-5;
const CIRCLE_TOLERANCE = 1e-4;
const CONVERGED_GAP = 0.05;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreePointIterationsOnCircleCore: Core }>)["three-point-iterations-on-circle"]
    .ThreePointIterationsOnCircleCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const ptOpt = (p: Pt | null): Pt | null => (p === null ? null : pt(p));

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function readPoint(value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  if (typeof x !== "number" || !Number.isFinite(x)) throw new Error(`${label}.x must be a finite number`);
  if (typeof y !== "number" || !Number.isFinite(y)) throw new Error(`${label}.y must be a finite number`);
  return { x, y };
}

function readPivotPoint(C: Core, value: unknown, label: string): Pt {
  const p = readPoint(value, label);
  const minX = C.APPLET.margin;
  const maxX = C.APPLET.width - C.APPLET.margin;
  const minY = C.APPLET.margin;
  const maxY = C.APPLET.height - C.APPLET.margin;
  if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) {
    throw new Error(`${label} must lie inside the board (${minX}..${maxX} by ${minY}..${maxY})`);
  }
  return p;
}

function readCirclePoint(C: Core, value: unknown, label: string, requireOnCircle: boolean): Pt {
  const p = readPoint(value, label);
  const d = C.distance(p, C.CIRCLE.center);
  if (requireOnCircle) {
    if (Math.abs(d - C.CIRCLE.radius) > CIRCLE_TOLERANCE) {
      throw new Error(`${label} must lie on the circle of radius ${C.CIRCLE.radius} centered at (${C.CIRCLE.center.x}, ${C.CIRCLE.center.y})`);
    }
  } else if (d < 1e-6) {
    throw new Error(`${label} cannot coincide with the circle center (${C.CIRCLE.center.x}, ${C.CIRCLE.center.y})`);
  }
  return p;
}

function readSteps(C: Core, value: unknown, label: string): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < 0 ||
    value > C.APPLET.maxSteps
  ) {
    throw new Error(`${label} must be an integer in 0..${C.APPLET.maxSteps}`);
  }
  return value;
}

function readShowWhich(C: Core, value: unknown, label: string): ShowMode {
  if (typeof value !== "string" || !(C.SHOW_MODES as readonly string[]).includes(value)) {
    throw new Error(`${label} must be one of ${C.SHOW_MODES.join(", ")}`);
  }
  return value as ShowMode;
}

/** Rebuild the page's saved state with the core's own start(), enforcing exact bounds. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, STATE_FIELDS, label);
  const P = readPivotPoint(C, source.P, `${label} P`);
  const Q = readPivotPoint(C, source.Q, `${label} Q`);
  const R = readPivotPoint(C, source.R, `${label} R`);
  const X = readCirclePoint(C, source.X, `${label} X`, true);
  const steps = readSteps(C, source.steps, `${label} steps`);
  if (typeof source.showNames !== "boolean") throw new Error(`${label} showNames must be a boolean`);
  const showWhich = readShowWhich(C, source.showWhich, `${label} showWhich`);
  return C.start({ P, Q, R, X, steps, showNames: source.showNames, showWhich });
}

/** Tool arguments start from the opening configuration; any pivot, X/angleX, steps or option may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(ARG_FIELDS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  if ("X" in args && "angleX" in args) {
    throw new Error('pass either "X" or "angleX", not both');
  }
  const opts: StartOpts = {};
  for (const name of PIVOT_NAMES) {
    if (name in args) opts[name] = readPivotPoint(C, args[name], `argument "${name}"`);
  }
  if ("X" in args) {
    opts.X = readCirclePoint(C, args.X, 'argument "X"', false);
  } else if ("angleX" in args) {
    const a = args.angleX;
    if (typeof a !== "number" || !Number.isFinite(a)) {
      throw new Error('argument "angleX" must be a finite number (radians)');
    }
    opts.angleX = a;
  }
  if ("steps" in args) opts.steps = readSteps(C, args.steps, 'argument "steps"');
  if ("showNames" in args) {
    if (typeof args.showNames !== "boolean") throw new Error('argument "showNames" must be true or false');
    opts.showNames = args.showNames;
  }
  if ("showWhich" in args) opts.showWhich = readShowWhich(C, args.showWhich, 'argument "showWhich"');
  return C.start(opts);
}

function summarizeAnalysis(a: Analysis) {
  return {
    regime: a.regime,
    converges: a.converges,
    orientationPreserving: a.orientationPreserving,
    tr: r6(a.tr),
    det: r6(a.det),
    disc: r6(a.disc),
    areaSigned: r6(a.areaSigned),
    insideCount: a.insideCount,
    outsideCount: a.outsideCount,
    onCircleCount: a.onCircleCount,
    fixedPoints: a.fixedPoints.map(pt),
    attracting: ptOpt(a.attracting),
    repelling: ptOpt(a.repelling),
    rotationAngleDeg: a.rotationAngle === null ? null : r6((a.rotationAngle * 180) / Math.PI),
  };
}

/** The whole picture from one compute(). */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    circle: { center: pt(g.circle.center), radius: r6(g.circle.radius) },
    pivots: { P: pt(s.P), Q: pt(s.Q), R: pt(s.R) },
    startX: pt(s.X),
    steps: g.steps,
    fullCycles: Math.floor(g.steps / 3),
    last: pt(g.last),
    cycleStepDist: g.cycleStepDist === null ? null : r6(g.cycleStepDist),
    shownPrimary: g.shownPrimary.map((i) => ({ step: i, point: pt(g.points[i]) })),
    shownSecondary: g.shownSecondary.map((i) => ({ step: i, point: pt(g.points[i]) })),
    analysis: summarizeAnalysis(g.analysis),
    shown: { showNames: s.showNames, showWhich: s.showWhich },
    note:
      "Each step reflects the current point on c through P, Q, R in turn (f(X) = X_R is one 3-step cycle). The Mobius discriminant tr(M)^2 - 4 det(M) decides whether orbits converge to a fixed point on c or keep circling forever.",
  };
}

/** Exact Mobius classification and verification of the trace and determinant formulas. */
function classifyCheck(C: Core, s: State) {
  const a = C.classify(C.CIRCLE, s.P, s.Q, s.R);
  const rad = C.CIRCLE.radius;
  const r2 = rad * rad;
  const expectedTr = (4 * a.areaSigned) / r2;
  const expectedDet = [s.P, s.Q, s.R].reduce((prod, p) => {
    const d = C.distance(p, C.CIRCLE.center);
    return prod * (1 - (d * d) / r2);
  }, 1);
  const traceFormulaError = Math.abs(a.tr - expectedTr);
  const detFormulaError = Math.abs(a.det - expectedDet);
  return {
    pivots: { P: pt(s.P), Q: pt(s.Q), R: pt(s.R) },
    matrix: [
      [r6(a.matrix[0][0]), r6(a.matrix[0][1])],
      [r6(a.matrix[1][0]), r6(a.matrix[1][1])],
    ],
    ...summarizeAnalysis(a),
    rotationAngleRad: a.rotationAngle === null ? null : r6(a.rotationAngle),
    traceFormulaError: r6(traceFormulaError),
    detFormulaError: r6(detFormulaError),
    tolerance: TOLERANCE,
    formulasMatch: traceFormulaError < TOLERANCE && detFormulaError < TOLERANCE,
    note:
      "M = M_r M_q M_p has tr(M) = 4 Area_signed(PQR) / R^2 and det(M) = (1 - OP^2/R^2)(1 - OQ^2/R^2)(1 - OR^2/R^2). An odd number of exterior pivots forces det(M) < 0 and disc > 0, so every non-collinear layout converges.",
  };
}

/** Trace the iteration from X and check convergence toward any attracting fixed point. */
function iterateCheck(C: Core, s: State) {
  const g = C.compute(s);
  const first = C.applyF(C.CIRCLE, s.P, s.Q, s.R, s.X);
  const startIdx = Math.max(0, g.points.length - 6);
  const recentPoints: { step: number; point: Pt }[] = [];
  for (let i = startIdx; i < g.points.length; i++) {
    recentPoints.push({ step: i, point: pt(g.points[i]) });
  }
  const distanceToAttracting =
    g.analysis.attracting === null ? null : r6(C.distance(g.last, g.analysis.attracting));
  const converged = g.cycleStepDist !== null && g.cycleStepDist < CONVERGED_GAP;
  return {
    pivots: { P: pt(s.P), Q: pt(s.Q), R: pt(s.R) },
    startX: pt(s.X),
    steps: g.steps,
    fullCycles: Math.floor(g.steps / 3),
    firstCycle: { xp: pt(first.xp), xq: pt(first.xq), xr: pt(first.xr) },
    last: pt(g.last),
    recentPoints,
    cycleStepDist: g.cycleStepDist === null ? null : r6(g.cycleStepDist),
    distanceToAttracting,
    converged,
    regime: g.analysis.regime,
    convergesInLimit: g.analysis.converges,
    note:
      "Steps X through P, Q, R cyclically. One full cycle is 3 chord steps; cycleStepDist is |X_n - X_{n-3}|, and the page calls an orbit converged when it drops below 0.05 px.",
  };
}

/** Castillon's problem: fixed points of f give inscribed triangles whose sides pass through P, Q, R. */
function castillonCheck(C: Core, s: State) {
  const a = C.classify(C.CIRCLE, s.P, s.Q, s.R);
  if (a.fixedPoints.length === 0) {
    return {
      found: false,
      regime: a.regime,
      converges: a.converges,
      solutionCount: 0,
      solutions: [],
      tolerance: TOLERANCE,
      allClose: false,
      note:
        a.regime === "singular"
          ? "A pivot lies right on the circle, so the chord map is singular and has no non-degenerate Castillon triangle."
          : "The Mobius map is elliptic (discriminant < 0), so f has no real fixed points on c and Castillon's problem has no solution for this P, Q, R.",
    };
  }
  const solutions = a.fixedPoints.map((fp) => {
    const cycle = C.applyF(C.CIRCLE, s.P, s.Q, s.R, fp);
    const err = C.distance(fp, cycle.xr);
    const role: "attracting" | "repelling" | "fixed" =
      a.attracting !== null && C.distance(fp, a.attracting) < 1e-9
        ? "attracting"
        : a.repelling !== null && C.distance(fp, a.repelling) < 1e-9
          ? "repelling"
          : "fixed";
    return {
      role,
      vertices: { X: pt(fp), Xp: pt(cycle.xp), Xq: pt(cycle.xq) },
      fixedPointError: r6(err),
      closesTriangle: err < TOLERANCE,
    };
  });
  return {
    found: true,
    regime: a.regime,
    converges: a.converges,
    solutionCount: solutions.length,
    solutions,
    tolerance: TOLERANCE,
    allClose: solutions.every((sol) => sol.closesTriangle),
    note:
      "Each fixed point X' of f(X) = X_R gives an inscribed triangle X' X'_P X'_Q whose sides pass through P, Q and R, solving Castillon's problem.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place pivots P, Q, R in the 400 by 300 viewBox (margin 12, circle centered at (200, 150) with radius 100) and starting point X on the circle (or angleX in radians), run steps chord steps (0..2000), and report the displayed points and Mobius classification. Anything omitted is as the page opens.",
      args: '{ "steps": 6, "showWhich": "last3" }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    classify: {
      describe:
        "Compute the exact 2x2 Mobius matrix M = M_r M_q M_p, trace, determinant, discriminant, regime (elliptic, parabolic, hyperbolic, reversing-hyperbolic, involution or singular), fixed points and rotation angle, and verify the area/power-of-a-point formulas. Accepts the same P, Q, R arguments as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return classifyCheck(C, stateFromArgs(C, args));
      },
    },
    iterate: {
      describe:
        "Trace N single-chord steps (steps in 0..2000) from X through P, Q, R, returning the first full cycle (X_P, X_Q, X_R), the last up to 6 points, the last cycle gap |X_n - X_{n-3}|, and the distance to any attracting fixed point. Accepts the same arguments as picture.",
      args: '{ "P": { "x": 340, "y": 150 }, "steps": 30 }',
      run: (args) => {
        const C = core();
        return iterateCheck(C, stateFromArgs(C, args));
      },
    },
    castillon: {
      describe:
        "Find all fixed points of f(X) = X_R on the circle and verify that each closes an inscribed Castillon triangle X' X'_P X'_Q whose sides pass through P, Q and R. Accepts the same P, Q, R arguments as picture.",
      args: '{ "P": { "x": 340, "y": 150 } }',
      run: (args) => {
        const C = core();
        return castillonCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Three Point Iterations on a Circle state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state, "saved Three Point Iterations on a Circle position");
  const opening = C.start();
  const openingPicture =
    C.distance(s.P, opening.P) < 1e-9 &&
    C.distance(s.Q, opening.Q) < 1e-9 &&
    C.distance(s.R, opening.R) < 1e-9 &&
    C.distance(s.X, opening.X) < 1e-9 &&
    s.steps === opening.steps &&
    s.showNames === opening.showNames &&
    s.showWhich === opening.showWhich;
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    classification: classifyCheck(C, s),
    castillon: castillonCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved pivots P, Q, R, starting point X and step count are rebuilt with the same core the page draws with; the Mobius discriminant decides whether f^n(X) settles to an inscribed Castillon triangle or keeps circling forever.",
  };
}
