/*
 * run_game_logic actions and saved-position reader for Three Polars.
 *
 * The real core is three-polars/three-polars-core.js (global ThreePolarsCore),
 * copied into src/generated/cores/ at build time. Every number reported here
 * comes from it, in board units of the page's 400 x 300 viewBox, y down.
 * See _shared.ts for the module shape.
 *
 * The construction: a circle centered at O with radius point R (radius
 * r = |OR| >= 12) and two points A and B. When a point lies outside the circle,
 * its two tangents touch the circle at C, D (for A) and E, F (for B), defining
 * chords of contact CD and EF — the polars of A and B. When a point lies on the
 * circle, its polar falls back to the tangent there. By La Hire's theorem, B
 * lies on the polar of A if and only if A lies on the polar of B, and for any
 * A, B != O the distances satisfy the reciprocity identity
 * dist(B, polar(A)) * |OA| = dist(A, polar(B)) * |OB| = |(A - O)·(B - O) - r²|.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { p1: Pt; p2: Pt };
type PolarLine = Line & { foot: Pt };
type State = {
  O: Pt;
  R: Pt;
  A: Pt;
  B: Pt;
  showNames: boolean;
};
type Facts = {
  r: number;
  distA: number;
  distB: number;
  aInside: boolean;
  bInside: boolean;
  C: Pt | null;
  D: Pt | null;
  E: Pt | null;
  F: Pt | null;
  lineCD: Line | null;
  lineEF: Line | null;
  distBToCD: number | null;
  distAToEF: number | null;
  touchA: boolean;
  touchB: boolean;
  aligned: boolean;
  polarA: PolarLine | null;
  polarB: PolarLine | null;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  MIN_RADIUS: number;
  TOUCH_TOL: number;
  dist(p: Pt, q: Pt): number;
  start(opts?: { showNames?: boolean }): State;
  withPoint(state: State, name: "O" | "R" | "A" | "B", pt: Pt): State;
  withFlag(state: State, flag: "showNames", value: boolean): State;
  circleIntersect(c1: Pt, r1: number, c2: Pt, r2: number): [Pt, Pt] | null;
  getTangents(O: Pt, r: number, P: Pt): [Pt, Pt] | null;
  tangentAt(O: Pt, P: Pt): Line;
  getLine(O: Pt, p1: Pt | null, p2: Pt | null): Line | null;
  pointLineDist(p: Pt, line: Line | null): number | null;
  polarLine(O: Pt, r: number, P: Pt): PolarLine | null;
  compute(state: State): Facts;
};

const POINTS = ["O", "R", "A", "B"] as const;
const MARGIN = 10;
const TANGENT_EPS = 0.1;
const TOLERANCE = 1e-6;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreePolarsCore: Core }>)["three-polars"].ThreePolarsCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const maybe = (v: number | null): number | null => (v === null ? null : r6(v));
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const line = (l: Line | null): Line | null => (l === null ? null : { p1: pt(l.p1)!, p2: pt(l.p2)! });
const polar = (l: PolarLine | null): PolarLine | null =>
  (l === null ? null : { p1: pt(l.p1)!, p2: pt(l.p2)!, foot: pt(l.foot)! });
const dot = (O: Pt, P: Pt, Q: Pt): number => (P.x - O.x) * (Q.x - O.x) + (P.y - O.y) * (Q.y - O.y);

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function readPoint(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  const maxX = C.WIDTH - MARGIN;
  const maxY = C.HEIGHT - MARGIN;
  if (typeof x !== "number" || !Number.isFinite(x) || x < MARGIN || x > maxX) {
    throw new Error(`${label}.x must be a finite number in ${MARGIN}..${maxX}`);
  }
  if (typeof y !== "number" || !Number.isFinite(y) || y < MARGIN || y > maxY) {
    throw new Error(`${label}.y must be a finite number in ${MARGIN}..${maxY}`);
  }
  return { x, y };
}

/** Validate the page's saved state strictly, matching board bounds and minimum circle radius. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, [...POINTS, "showNames"], label);
  const O = readPoint(C, source.O, `${label} O`);
  const R = readPoint(C, source.R, `${label} R`);
  const A = readPoint(C, source.A, `${label} A`);
  const B = readPoint(C, source.B, `${label} B`);
  if (C.dist(O, R) < C.MIN_RADIUS - 1e-9) {
    throw new Error(`${label} circle radius dist(O, R) must be at least ${C.MIN_RADIUS}`);
  }
  if (typeof source.showNames !== "boolean") {
    throw new Error(`${label} showNames must be a boolean`);
  }
  return { O, R, A, B, showNames: source.showNames };
}

/** Tool arguments start from the opening configuration; any of O, R, A, B and showNames may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(POINTS as readonly string[]).includes(k) && k !== "showNames") {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  const opening = C.start();
  const O = "O" in args ? readPoint(C, args.O, 'argument "O"') : { ...opening.O };
  const R = "R" in args ? readPoint(C, args.R, 'argument "R"') : { ...opening.R };
  const A = "A" in args ? readPoint(C, args.A, 'argument "A"') : { ...opening.A };
  const B = "B" in args ? readPoint(C, args.B, 'argument "B"') : { ...opening.B };
  if (C.dist(O, R) < C.MIN_RADIUS - 1e-9) {
    throw new Error(`circle radius dist(O, R) must be at least ${C.MIN_RADIUS}`);
  }
  let showNames = opening.showNames;
  if ("showNames" in args) {
    if (typeof args.showNames !== "boolean") {
      throw new Error('argument "showNames" must be true or false');
    }
    showNames = args.showNames;
  }
  return { O, R, A, B, showNames };
}

function pointLocation(d: number, r: number): "center" | "inside" | "on" | "outside" {
  if (d < 1e-6) return "center";
  if (d < r) return "inside";
  if (d <= r + TANGENT_EPS) return "on";
  return "outside";
}

/** The whole picture from one compute(). */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    points: {
      O: pt(s.O),
      R: pt(s.R),
      A: pt(s.A),
      B: pt(s.B),
    },
    circle: {
      center: pt(s.O),
      radius: r6(g.r),
    },
    distancesFromCenter: {
      A: r6(g.distA),
      B: r6(g.distB),
    },
    locations: {
      A: pointLocation(g.distA, g.r),
      B: pointLocation(g.distB, g.r),
    },
    aInside: g.aInside,
    bInside: g.bInside,
    tangencyPoints: {
      C: pt(g.C),
      D: pt(g.D),
      E: pt(g.E),
      F: pt(g.F),
    },
    chordsOfContact: {
      CD: line(g.lineCD),
      EF: line(g.lineEF),
    },
    analyticPolars: {
      A: polar(g.polarA),
      B: polar(g.polarB),
    },
    distancesToChords: {
      BToCD: maybe(g.distBToCD),
      AToEF: maybe(g.distAToEF),
    },
    touch: {
      AOnEF: g.touchA,
      BOnCD: g.touchB,
      aligned: g.aligned,
      tolerance: C.TOUCH_TOL,
    },
    shown: { showNames: s.showNames },
    note:
      "Circle centered at O through R with two points A and B. Exterior points have tangency chords CD (polar of A) and EF (polar of B); points on the circle fall back to the tangent line; interior points lose their tangents while keeping an analytic polar whenever they do not coincide with O.",
  };
}

/** Measure one pole/polar pair: inversion foot |OH|·|OP| = r² and chord-of-contact agreement. */
function measurePole(
  C: Core,
  O: Pt,
  r: number,
  P: Pt,
  d: number,
  t1: Pt | null,
  t2: Pt | null,
  chord: Line | null,
  pLine: PolarLine | null,
) {
  const loc = pointLocation(d, r);
  const r2 = r * r;
  if (!pLine) {
    return {
      pole: pt(P),
      distFromCenter: r6(d),
      location: loc,
      polar: null,
      footDistFromCenter: null,
      inversionProduct: null,
      inversionError: null,
      inversionHolds: false,
      tangencyPoints: null,
      chordOfContact: null,
      chordMaxDistToPolar: null,
      chordMatchesPolar: null,
    };
  }
  const footDist = C.dist(O, pLine.foot);
  const product = d * footDist;
  const inversionError = Math.abs(product - r2);
  const inversionHolds = inversionError < TOLERANCE * Math.max(1, r2);

  let chordMaxDistToPolar: number | null = null;
  let chordMatchesPolar: boolean | null = null;
  if (chord) {
    const d1 = C.pointLineDist(chord.p1, pLine);
    const d2 = C.pointLineDist(chord.p2, pLine);
    if (d1 !== null && d2 !== null) {
      chordMaxDistToPolar = Math.max(d1, d2);
      const chordTol = loc === "on" ? TANGENT_EPS + TOLERANCE : TOLERANCE * Math.max(1, r);
      chordMatchesPolar = chordMaxDistToPolar < chordTol;
    }
  }

  return {
    pole: pt(P),
    distFromCenter: r6(d),
    location: loc,
    polar: polar(pLine),
    footDistFromCenter: r6(footDist),
    inversionProduct: r6(product),
    inversionError: r6(inversionError),
    inversionHolds,
    tangencyPoints: t1 && t2 ? [pt(t1), pt(t2)] : null,
    chordOfContact: line(chord),
    chordMaxDistToPolar: maybe(chordMaxDistToPolar),
    chordMatchesPolar,
  };
}

/** Pole-polar properties for A and B: foot inversion |OH|·|OP| = r² and chord-of-contact match. */
function polesAndPolarsCheck(C: Core, s: State) {
  const g = C.compute(s);
  const poleA = measurePole(C, s.O, g.r, s.A, g.distA, g.C, g.D, g.lineCD, g.polarA);
  const poleB = measurePole(C, s.O, g.r, s.B, g.distB, g.E, g.F, g.lineEF, g.polarB);
  return {
    circle: { center: pt(s.O), radius: r6(g.r), radiusSquared: r6(g.r * g.r) },
    A: poleA,
    B: poleB,
    tolerance: TOLERANCE,
    note:
      "Every point P != O has an analytic polar (P - O)·(X - O) = r² perpendicular to OP at foot H with |OH|·|OP| = r². For exterior points, the chord of contact through the two tangency points coincides with this polar; for points on the circle within 0.1 px of the rim, the core falls back to the tangent at P.",
  };
}

/** La Hire's theorem: B lies on polar(A) iff A lies on polar(B) iff (A - O)·(B - O) = r². */
function laHireCheck(C: Core, s: State) {
  const g = C.compute(s);
  const r2 = g.r * g.r;
  const abDot = dot(s.O, s.A, s.B);
  const residual = abDot - r2;
  const distBToPolarA = C.pointLineDist(s.B, g.polarA);
  const distAToPolarB = C.pointLineDist(s.A, g.polarB);
  const polarsDefined = distBToPolarA !== null && distAToPolarB !== null;
  const tolDist = TOLERANCE * Math.max(1, g.r);
  const bOnPolarA = distBToPolarA !== null ? distBToPolarA < tolDist : null;
  const aOnPolarB = distAToPolarB !== null ? distAToPolarB < tolDist : null;
  const exactCoincidence = Math.abs(residual) < TOLERANCE * Math.max(1, r2);
  const theoremAgrees = polarsDefined ? bOnPolarA === aOnPolarB && bOnPolarA === exactCoincidence : null;

  return {
    dotProduct: r6(abDot),
    radiusSquared: r6(r2),
    polarResidual: r6(residual),
    polarsDefined,
    distancesToPolars: {
      BToPolarA: maybe(distBToPolarA),
      AToPolarB: maybe(distAToPolarB),
    },
    distancesToChords: {
      BToCD: maybe(g.distBToCD),
      AToEF: maybe(g.distAToEF),
    },
    bOnPolarA,
    aOnPolarB,
    exactCoincidence,
    theoremAgrees,
    appletTouch: {
      touchA: g.touchA,
      touchB: g.touchB,
      aligned: g.aligned,
      tolerance: C.TOUCH_TOL,
    },
    tolerance: TOLERANCE,
    note:
      "Because the dot product is symmetric, (A - O)·(B - O) = r² is the exact same condition for B to lie on polar(A) and for A to lie on polar(B). The interactive page highlights both lines when either chord distance drops below 1.0 board unit.",
  };
}

/** Distance reciprocity: dist(B, polar(A))·|OA| = dist(A, polar(B))·|OB| = |(A - O)·(B - O) - r²|. */
function distanceReciprocityCheck(C: Core, s: State) {
  const g = C.compute(s);
  const distBToPolarA = C.pointLineDist(s.B, g.polarA);
  const distAToPolarB = C.pointLineDist(s.A, g.polarB);
  if (distBToPolarA === null || distAToPolarB === null) {
    return {
      found: false,
      note: "A or B coincides with the circle center O, so its polar line is undefined and the distance-reciprocity identity does not apply.",
    };
  }
  const r2 = g.r * g.r;
  const lhs = distBToPolarA * g.distA;
  const rhs = distAToPolarB * g.distB;
  const dotResidual = Math.abs(dot(s.O, s.A, s.B) - r2);
  const maxError = Math.max(Math.abs(lhs - rhs), Math.abs(lhs - dotResidual), Math.abs(rhs - dotResidual));
  const tol = TOLERANCE * Math.max(1, r2);

  let chordReciprocity: {
    distBToCDTimesOA: number;
    distAToEFTimesOB: number;
    maxError: number;
    holds: boolean;
  } | null = null;
  if (g.distBToCD !== null && g.distAToEF !== null) {
    const cLhs = g.distBToCD * g.distA;
    const cRhs = g.distAToEF * g.distB;
    const cErr = Math.max(Math.abs(cLhs - cRhs), Math.abs(cLhs - dotResidual), Math.abs(cRhs - dotResidual));
    const onRim = pointLocation(g.distA, g.r) === "on" || pointLocation(g.distB, g.r) === "on";
    chordReciprocity = {
      distBToCDTimesOA: r6(cLhs),
      distAToEFTimesOB: r6(cRhs),
      maxError: r6(cErr),
      holds: cErr < (onRim ? TANGENT_EPS * Math.max(g.distA, g.distB) + tol : tol),
    };
  }

  return {
    found: true,
    distBToPolarA: r6(distBToPolarA),
    distAToPolarB: r6(distAToPolarB),
    distOA: r6(g.distA),
    distOB: r6(g.distB),
    distBToPolarATimesOA: r6(lhs),
    distAToPolarBTimesOB: r6(rhs),
    absDotMinusRSquared: r6(dotResidual),
    maxError: r6(maxError),
    tolerance: r6(tol),
    holds: maxError < tol,
    chordReciprocity,
    note:
      "For any two points A, B != O (inside or outside the circle), dist(B, polar(A))·|OA| and dist(A, polar(B))·|OB| both equal |(A - O)·(B - O) - r²|, so one distance vanishes if and only if the other does.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place the circle center O, radius point R, and points A and B in the 400 by 300 board (y down; each point is { x, y } within 10..390 by 10..290 with dist(O, R) >= 12) and report the tangency points C, D, E, F, chords of contact CD and EF, analytic polars, perpendicular distances and La Hire touch status. showNames is a boolean; anything omitted is as the page opens.",
      args: '{ "O": { "x": 84, "y": 200 }, "R": { "x": 46.5, "y": 200 } }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    poles_and_polars: {
      describe:
        "Inspect the pole-polar geometry of A and B with respect to circle(O, r): each analytic polar foot H, the inversion identity |OH|·|OP| = r², the tangency points when outside or on the circle, and whether the chord of contact matches the analytic polar. Accepts the same O, R, A, B and showNames arguments as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return polesAndPolarsCheck(C, stateFromArgs(C, args));
      },
    },
    la_hire: {
      describe:
        "Test La Hire's theorem for A and B with respect to circle(O, r): evaluate (A - O)·(B - O) - r², measure distances from B to polar(A) and from A to polar(B) (plus chords CD and EF when outside), and check that B lies on polar(A) if and only if A lies on polar(B). Accepts the same O, R, A, B and showNames arguments as picture.",
      args: '{ "O": { "x": 80, "y": 200 }, "R": { "x": 40, "y": 200 }, "A": { "x": 160, "y": 200 }, "B": { "x": 100, "y": 120 } }',
      run: (args) => {
        const C = core();
        return laHireCheck(C, stateFromArgs(C, args));
      },
    },
    distance_reciprocity: {
      describe:
        "Verify the distance-reciprocity identity dist(B, polar(A))·|OA| = dist(A, polar(B))·|OB| = |(A - O)·(B - O) - r²| for any A, B != O (inside or outside the circle), and also check the chords of contact CD and EF when both points lie outside or on the circle. Accepts the same O, R, A, B and showNames arguments as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return distanceReciprocityCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Polars state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Polars position");
  const opening = C.start();
  const samePt = (a: Pt, b: Pt): boolean => a.x === b.x && a.y === b.y;
  const openingPicture =
    POINTS.every((name) => samePt(s[name], opening[name])) &&
    s.showNames === opening.showNames;
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    polesAndPolarsCheck: polesAndPolarsCheck(C, s),
    laHireCheck: laHireCheck(C, s),
    distanceReciprocityCheck: distanceReciprocityCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved points O, R, A, B are rebuilt with the same core the page draws with; if A or B is dragged inside the circle, its tangents and chord disappear while its analytic polar and La Hire reciprocity remain defined whenever it does not coincide with O.",
  };
}
