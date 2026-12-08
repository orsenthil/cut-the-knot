/*
 * run_game_logic actions and saved-position reader for Through Orthocenter.
 *
 * The real core is through-orthocenter/through-orthocenter-core.js (global
 * ThroughOrthocenterCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's
 * 400 x 300 viewBox (circumcircle centered at (200, 150), radius 60, y down).
 * See _shared.ts for the module shape.
 *
 * The theorem (Reflections of a Point on the Circumcircle): for any triangle
 * ABC inscribed in a circle and any point P on the same circumcircle, the feet
 * Ta, Tb, Tc of the perpendiculars from P to BC, AC, AB lie on the
 * Wallace-Simson line; reflecting P across the three sides gives Pa, Pb, Pc
 * (the image of Ta, Tb, Tc under homothety centered at P with ratio 2), which
 * are always collinear with the orthocenter H on a line parallel to the Simson
 * line; and the Simson line always bisects segment PH at its midpoint T.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type AngleName = "A" | "B" | "C" | "P";
type AnglesMap = { A: number; B: number; C: number; P: number };
type Flags = {
  showNames: boolean;
  showAltitudes: boolean;
  showSimson: boolean;
  showHalvedSegment: boolean;
  showHint: boolean;
};
type State = { angles: AnglesMap } & Flags;
type InvalidFacts = {
  valid: false;
  circle: Circle;
  A: Pt;
  B: Pt;
  C: Pt;
  P: Pt;
};
type ValidFacts = {
  valid: true;
  circle: Circle;
  A: Pt;
  B: Pt;
  C: Pt;
  P: Pt;
  Ha: Pt;
  Hb: Pt;
  Hc: Pt;
  H: Pt;
  Ka: Pt;
  Kb: Pt;
  Kc: Pt;
  Ta: Pt;
  Tb: Pt;
  Tc: Pt;
  Pa: Pt;
  Pb: Pt;
  Pc: Pt;
  T: Pt;
  simsonSpan: [Pt, Pt];
  reflectionSpan: [Pt, Pt];
  reflectionSpanP: [Pt, Pt];
  simsonError: number;
  reflectionError: number;
  distances: { ph: number; pt: number; th: number };
  angles: { alpha: number; beta: number; gamma: number };
  proofAngles: {
    TaTbP: number;
    TaCP: number;
    BKbP: number;
    KbHPb: number;
  };
};
type Facts = InvalidFacts | ValidFacts;
type Core = {
  BOARD: { width: number; height: number };
  CENTER: Pt;
  RADIUS: number;
  DEFAULT_ANGLES: AnglesMap;
  FLAGS: readonly (keyof Flags)[];
  start(): State;
  pointAt(angle: number): Pt;
  angleOf(pt: Pt): number;
  projectToCircle(pt: Pt): Pt;
  withAngle(state: State, name: AngleName, angle: number): State;
  withPoint(state: State, name: AngleName, pt: Pt): State;
  withFlag(state: State, flag: keyof Flags, value: boolean): State;
  compute(state: State): Facts;
  dist(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  extend(p: Pt, m: Pt): Pt;
  foot(p: Pt, a: Pt, b: Pt): Pt;
  lineIntersection(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  directedLineAngleDeg(v: Pt, p: Pt, q: Pt): number;
};

const NAMES: readonly AngleName[] = ["A", "B", "C", "P"] as const;
const FLAGS: readonly (keyof Flags)[] = [
  "showNames",
  "showAltitudes",
  "showSimson",
  "showHalvedSegment",
  "showHint",
] as const;
const TOLERANCE = 1e-6;
const ANGLE_TOLERANCE_DEG = 1e-4;
const RAY_EPS = 1e-6;

const core = (): Core =>
  (cores as unknown as Record<string, { ThroughOrthocenterCore: Core }>)["through-orthocenter"]
    .ThroughOrthocenterCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const optNum = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle): { center: Pt; radius: number } => ({
  center: pt(c.center),
  radius: r6(c.radius),
});

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function angleValue(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number (angle in radians)`);
  }
  return value;
}

/** Rebuild the page's state through the core's own start(), withAngle() and withFlag(). */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["angles", ...FLAGS], label);
  if (!isPlain(source.angles)) {
    throw new Error(`${label} angles must be an object { A, B, C, P }`);
  }
  exactFields(source.angles, NAMES, `${label} angles`);
  let s = C.start();
  for (const name of NAMES) {
    s = C.withAngle(s, name, angleValue(source.angles[name], `${label} angles.${name}`));
  }
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening configuration; any of A, B, C, P (radians) and show flags may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(NAMES as readonly string[]).includes(k) && !(FLAGS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  let s = C.start();
  for (const name of NAMES) {
    if (name in args) {
      s = C.withAngle(s, name, angleValue(args[name], `argument "${name}"`));
    }
  }
  for (const flag of FLAGS) {
    if (flag in args) {
      if (typeof args[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
      s = C.withFlag(s, flag, args[flag] as boolean);
    }
  }
  return s;
}

function shownFlags(s: State): Flags {
  return {
    showNames: s.showNames,
    showAltitudes: s.showAltitudes,
    showSimson: s.showSimson,
    showHalvedSegment: s.showHalvedSegment,
    showHint: s.showHint,
  };
}

function classifyTriangle(angles: { alpha: number; beta: number; gamma: number }): "acute" | "right" | "obtuse" {
  const maxAngle = Math.max(angles.alpha, angles.beta, angles.gamma);
  if (Math.abs(maxAngle - 90) < ANGLE_TOLERANCE_DEG) return "right";
  return maxAngle > 90 ? "obtuse" : "acute";
}

/** Circular difference between two directed line angles modulo 180 degrees. */
function mod180Diff(a: number, b: number): number {
  const d = Math.abs((((a - b) % 180) + 180) % 180);
  return Math.min(d, 180 - d);
}

/** Sine of the angle between lines u1-u2 and v1-v2, or null if either segment is degenerate. */
function lineParallelSine(u1: Pt, u2: Pt, v1: Pt, v2: Pt): number | null {
  const ux = u2.x - u1.x;
  const uy = u2.y - u1.y;
  const vx = v2.x - v1.x;
  const vy = v2.y - v1.y;
  const lu = Math.hypot(ux, uy);
  const lv = Math.hypot(vx, vy);
  if (lu < 1e-9 || lv < 1e-9) return null;
  return Math.abs(ux * vy - uy * vx) / (lu * lv);
}

/** Perpendicular distance from point p to the line through u and v. */
function distToLine(p: Pt, u: Pt, v: Pt): number | null {
  const len = Math.hypot(v.x - u.x, v.y - u.y);
  if (len < 1e-9) return null;
  return Math.abs((v.x - u.x) * (p.y - u.y) - (v.y - u.y) * (p.x - u.x)) / len;
}

/** Full geometry report from one compute(); derived fields are null when two triangle corners coincide. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const anglesRad = {
    A: r6(s.angles.A),
    B: r6(s.angles.B),
    C: r6(s.angles.C),
    P: r6(s.angles.P),
  };
  if (!g.valid) {
    return {
      anglesRad,
      circle: circle(g.circle),
      points: { A: pt(g.A), B: pt(g.B), C: pt(g.C), P: pt(g.P) },
      valid: false,
      triangleType: null,
      triangleAnglesDeg: null,
      orthocenter: null,
      altitudeFeet: null,
      orthocenterReflections: null,
      simsonFeet: null,
      pointReflections: null,
      midpointT: null,
      distances: null,
      simsonError: null,
      reflectionError: null,
      shown: shownFlags(s),
      note: "Two corners of triangle ABC coincide (or the triangle has negligible area), so the altitudes, orthocenter, Simson line, and reflection line are undefined.",
    };
  }
  return {
    anglesRad,
    circle: circle(g.circle),
    points: { A: pt(g.A), B: pt(g.B), C: pt(g.C), P: pt(g.P) },
    valid: true,
    triangleType: classifyTriangle(g.angles),
    triangleAnglesDeg: {
      alpha: optNum(g.angles.alpha),
      beta: optNum(g.angles.beta),
      gamma: optNum(g.angles.gamma),
    },
    orthocenter: pt(g.H),
    altitudeFeet: { Ha: pt(g.Ha), Hb: pt(g.Hb), Hc: pt(g.Hc) },
    orthocenterReflections: { Ka: pt(g.Ka), Kb: pt(g.Kb), Kc: pt(g.Kc) },
    simsonFeet: { Ta: pt(g.Ta), Tb: pt(g.Tb), Tc: pt(g.Tc) },
    pointReflections: { Pa: pt(g.Pa), Pb: pt(g.Pb), Pc: pt(g.Pc) },
    midpointT: pt(g.T),
    distances: {
      ph: r6(g.distances.ph),
      pt: r6(g.distances.pt),
      th: r6(g.distances.th),
    },
    simsonError: optNum(g.simsonError),
    reflectionError: optNum(g.reflectionError),
    shown: shownFlags(s),
    note:
      "Ta, Tb, Tc are the feet of perpendiculars from P to BC, AC, AB (the Simson line); Pa, Pb, Pc are the reflections of P across those sides (homothety of ratio 2 from P). Pa, Pb, Pc, and orthocenter H always lie on one line parallel to TaTbTc, and T = (P + H)/2 lies on the Simson line.",
  };
}

/** Verify collinearity of Pa, Pb, Pc, H and Ta, Tb, Tc, T, ratio-2 homothety from P, parallelism, and Ka, Kb, Kc on the circumcircle. */
function collinearityCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      note: "Triangle ABC is degenerate (two vertices coincide), so the Simson and reflection lines are undefined.",
    };
  }
  const simsonCollinear = g.simsonError < TOLERANCE;
  const reflectionCollinear = g.reflectionError < TOLERANCE;
  const parallelSine = lineParallelSine(
    g.simsonSpan[0],
    g.simsonSpan[1],
    g.reflectionSpan[0],
    g.reflectionSpan[1],
  );
  const parallel = parallelSine !== null && parallelSine < TOLERANCE;

  const homothetyErrors = {
    Pa: C.dist(g.Pa, C.extend(g.P, g.Ta)),
    Pb: C.dist(g.Pb, C.extend(g.P, g.Tb)),
    Pc: C.dist(g.Pc, C.extend(g.P, g.Tc)),
    H: C.dist(g.H, C.extend(g.P, g.T)),
  };
  const maxHomothetyError = Math.max(
    homothetyErrors.Pa,
    homothetyErrors.Pb,
    homothetyErrors.Pc,
    homothetyErrors.H,
  );
  const homothetyExact = maxHomothetyError < TOLERANCE;

  const kCircleErrors = {
    Ka: Math.abs(C.dist(g.circle.center, g.Ka) - g.circle.radius),
    Kb: Math.abs(C.dist(g.circle.center, g.Kb) - g.circle.radius),
    Kc: Math.abs(C.dist(g.circle.center, g.Kc) - g.circle.radius),
  };
  const maxKCircleError = Math.max(kCircleErrors.Ka, kCircleErrors.Kb, kCircleErrors.Kc);
  const orthocenterReflectionsOnCircumcircle = maxKCircleError < TOLERANCE;

  return {
    found: true,
    simsonLine: {
      span: [pt(g.simsonSpan[0]), pt(g.simsonSpan[1])],
      maxDeviation: r6(g.simsonError),
      collinear: simsonCollinear,
    },
    reflectionLine: {
      span: [pt(g.reflectionSpan[0]), pt(g.reflectionSpan[1])],
      maxDeviation: r6(g.reflectionError),
      collinear: reflectionCollinear,
    },
    parallelSine: parallelSine === null ? null : r6(parallelSine),
    parallel,
    homothetyErrors: {
      Pa: r6(homothetyErrors.Pa),
      Pb: r6(homothetyErrors.Pb),
      Pc: r6(homothetyErrors.Pc),
      H: r6(homothetyErrors.H),
    },
    homothetyExact,
    orthocenterReflectionsOnCircumcircle,
    maxKCircleError: r6(maxKCircleError),
    allHold:
      simsonCollinear &&
      reflectionCollinear &&
      parallel &&
      homothetyExact &&
      orthocenterReflectionsOnCircumcircle,
    tolerance: TOLERANCE,
    note:
      "Homothety centered at P with ratio 2 maps Ta, Tb, Tc, T onto Pa, Pb, Pc, H, so the reflection line through Pa, Pb, Pc, and H is parallel to the Simson line. Reflecting H across each side lands Ka, Kb, Kc back on the circumcircle.",
  };
}

/** Verify the four equal directed angles (mod 180°) in the hint proof showing HPb || TaTb. */
function proofAnglesCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      note: "Triangle ABC is degenerate (two vertices coincide), so the proof angles are undefined.",
    };
  }
  const kbCircleError = Math.abs(C.dist(g.circle.center, g.Kb) - g.circle.radius);
  const kbOnCircumcircle = kbCircleError < TOLERANCE;

  const raysDefined =
    C.dist(g.Tb, g.Ta) > RAY_EPS &&
    C.dist(g.Tb, g.P) > RAY_EPS &&
    C.dist(g.C, g.Ta) > RAY_EPS &&
    C.dist(g.C, g.P) > RAY_EPS &&
    C.dist(g.Kb, g.B) > RAY_EPS &&
    C.dist(g.Kb, g.P) > RAY_EPS &&
    C.dist(g.H, g.Pb) > RAY_EPS &&
    C.dist(g.H, g.Kb) > RAY_EPS;

  if (!raysDefined) {
    return {
      found: true,
      raysDefined: false,
      kbOnCircumcircle,
      kbCircleError: r6(kbCircleError),
      directedAnglesDeg: null,
      angleDiffsDeg: null,
      maxDiffDeg: null,
      allFourEqual: null,
      toleranceDeg: ANGLE_TOLERANCE_DEG,
      note:
        "One of the rays defining the four proof angles has zero length (for example P coincides with a vertex or Kb, or H coincides with Kb or Pb). The theorem still holds by continuity; move P slightly along the circle to inspect the four non-degenerate angles.",
    };
  }

  const { TaTbP, TaCP, BKbP, KbHPb } = g.proofAngles;
  const diffTaTbP_TaCP = mod180Diff(TaTbP, TaCP);
  const diffBKbP_KbHPb = mod180Diff(BKbP, KbHPb);
  const diffBKbP_TaCP = mod180Diff(BKbP, TaCP);
  const maxDiffDeg = Math.max(diffTaTbP_TaCP, diffBKbP_KbHPb, diffBKbP_TaCP);
  const allFourEqual = maxDiffDeg < ANGLE_TOLERANCE_DEG;

  return {
    found: true,
    raysDefined: true,
    kbOnCircumcircle,
    kbCircleError: r6(kbCircleError),
    directedAnglesDeg: {
      TaTbP: r6(TaTbP),
      TaCP: r6(TaCP),
      BKbP: r6(BKbP),
      KbHPb: r6(KbHPb),
    },
    angleDiffsDeg: {
      TaTbP_vs_TaCP: r6(diffTaTbP_TaCP),
      BKbP_vs_KbHPb: r6(diffBKbP_KbHPb),
      BKbP_vs_TaCP: r6(diffBKbP_TaCP),
    },
    maxDiffDeg: r6(maxDiffDeg),
    allFourEqual,
    toleranceDeg: ANGLE_TOLERANCE_DEG,
    note:
      "In directed angles mod 180°, ∠TaTbP = ∠TaCP (cyclic quad PTaTbC on diameter PC), ∠BKbP = ∠TaCP (inscribed angles on arc BP), and ∠BKbP = ∠KbHPb (reflection of KbP across AC gives HPb). Since PTb ∥ HHb (both perpendicular to AC), it follows that HPb ∥ TaTb.",
  };
}

/** Verify the halved-segment corollary: the Simson line of P bisects segment PH at midpoint T. */
function halvedSegmentCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      note: "Triangle ABC is degenerate (two vertices coincide), so segment PH and the Simson line are undefined.",
    };
  }
  const { ph, pt: ptDist, th: thDist } = g.distances;
  const halfDiff = Math.abs(ptDist - thDist);
  const sumDiff = Math.abs(ptDist + thDist - ph);
  const midpointError = C.dist(g.T, C.midpoint(g.P, g.H));
  const tToSimson = distToLine(g.T, g.simsonSpan[0], g.simsonSpan[1]);
  const tOnSimsonError = tToSimson === null ? 0 : tToSimson;
  const coincidentPH = ph < TOLERANCE;
  const bisected =
    halfDiff < TOLERANCE &&
    sumDiff < TOLERANCE &&
    midpointError < TOLERANCE &&
    tOnSimsonError < TOLERANCE;

  return {
    found: true,
    P: pt(g.P),
    H: pt(g.H),
    T: pt(g.T),
    distances: {
      PH: r6(ph),
      PT: r6(ptDist),
      TH: r6(thDist),
    },
    halfDiff: r6(halfDiff),
    midpointError: r6(midpointError),
    tOnSimsonError: r6(tOnSimsonError),
    coincidentPH,
    bisected,
    tolerance: TOLERANCE,
    note:
      "Scaling by 1/2 from center P maps the reflection line PaPbPcH onto the Simson line TaTbTc, sending H to T = (P + H)/2. Thus the Simson line always bisects segment PH.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place triangle ABC and point P on the circumcircle centered at (200, 150) of radius 60 (400 x 300 viewBox, y down) and report the orthocenter H, altitude feet Ha, Hb, Hc, orthocenter reflections Ka, Kb, Kc, Simson feet Ta, Tb, Tc, point reflections Pa, Pb, Pc, midpoint T of PH, and triangle angles. A, B, C, P are angles in radians; showNames, showAltitudes, showSimson, showHalvedSegment, showHint are booleans. Anything omitted is as the page opens.",
      args: '{ "P": -0.8, "showAltitudes": true, "showSimson": true }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    collinearity_check: {
      describe:
        "Verify that Ta, Tb, Tc, T lie on the Simson line, Pa, Pb, Pc, H lie on the parallel reflection line (ratio-2 homothety from P), and Ka, Kb, Kc lie on the circumcircle. Accepts the same A, B, C, P angles (radians) and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return collinearityCheck(C, stateFromArgs(C, args));
      },
    },
    proof_angles_check: {
      describe:
        "Check the four equal directed angles (mod 180°) in the hint proof — ∠TaTbP, ∠TaCP, ∠BKbP, ∠KbHPb — and confirm Kb lies on the circumcircle, proving HPb ∥ TaTb. Accepts the same A, B, C, P angles (radians) and show flags as picture.",
      args: '{ "showHint": true }',
      run: (args) => {
        const C = core();
        return proofAnglesCheck(C, stateFromArgs(C, args));
      },
    },
    halved_segment_check: {
      describe:
        "Verify the halved-segment corollary: T = (P + H)/2 satisfies PT = TH = PH/2 and lies on the Simson line of P. Accepts the same A, B, C, P angles (radians) and show flags as picture.",
      args: '{ "showHalvedSegment": true, "showSimson": true }',
      run: (args) => {
        const C = core();
        return halvedSegmentCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Through Orthocenter state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Through Orthocenter position");
  const opening = C.start();
  const openingPicture =
    NAMES.every((name) => s.angles[name] === opening.angles[name]) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    collinearityCheck: collinearityCheck(C, s),
    proofAnglesCheck: proofAnglesCheck(C, s),
    halvedSegmentCheck: halvedSegmentCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved angles A, B, C, P on the circumcircle are rebuilt with the same core the page draws with; if two corners of ABC coincide, the construction collapses and the checks report that nothing was found.",
  };
}
