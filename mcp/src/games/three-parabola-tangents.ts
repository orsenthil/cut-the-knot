/*
 * run_game_logic actions and saved-position reader for Three Parabola Tangents.
 *
 * The real core is three-parabola-tangents/three-parabola-tangents-core.js
 * (global ThreeParabolaTangentsCore), copied into src/generated/cores/ at
 * build time. Every number reported here comes from it, in board units of the
 * page's 520 x 440 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction: three points A, B, C on the parabola y = y_V - t^2 / (4a)
 * with horizontal offsets B <= C <= A in [-250, 250]. Their tangent lines meet
 * pairwise at S (A & B), V (B & C), U (C & A). By Lambert's theorem the
 * circumcircle of triangle SVU always passes through the focus F; the feet of
 * the perpendiculars from F to the three tangents lie on the vertex tangent
 * (Simson line), and the reflections of F across the tangents lie on the
 * directrix.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Flags = {
  showNames: boolean;
  showCircle: boolean;
  showAngles: boolean;
};
type State = { t: [number, number, number] } & Flags;
type Angles = {
  group2: { FAS: number | null; FSB: number | null; FUC: number | null };
  group3: { FBS: number | null; FVU: number | null; FSU: number | null };
};
type Facts = {
  F: Pt;
  directrixY: number;
  vertexY: number;
  points: Pt[];
  tangentPts: Pt[];
  vertices: (Pt | null)[];
  degenerate: boolean;
  circle: Circle | null;
  focusOnCircleError: number | null;
  feet: (Pt | null)[];
  reflections: (Pt | null)[];
  angles: Angles | null;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  A: number;
  DH: number;
  DT: number;
  T_MIN: number;
  T_MAX: number;
  AXIS_X: number;
  INITIAL_T: number[];
  parabolaY(t: number): number;
  pointOnParabola(t: number): Pt;
  tangentPoint(t: number): Pt;
  lineIntersection(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  circumcircle(p1: Pt, p2: Pt, p3: Pt): Circle | null;
  foot(p: Pt, a: Pt, b: Pt): Pt | null;
  reflect(p: Pt, a: Pt, b: Pt): Pt | null;
  angleDeg(vertex: Pt, p: Pt, q: Pt): number | null;
  start(options?: Partial<State>): State;
  withT(state: State, index: number, value: number): State;
  withFlag(state: State, flag: keyof Flags, value: boolean): State;
  compute(state: State): Facts;
};

const NAMES = ["A", "B", "C"] as const;
const FLAGS = ["showNames", "showCircle", "showAngles"] as const;
const TOLERANCE = 1e-6;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeParabolaTangentsCore: Core }>)["three-parabola-tangents"]
    .ThreeParabolaTangentsCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle | null): { center: Pt | null; radius: number } | null =>
  (c === null ? null : { center: pt(c.center), radius: r6(c.radius) });
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);

function tValue(C: Core, value: unknown, label: string): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < C.T_MIN ||
    value > C.T_MAX
  ) {
    throw new Error(`${label} must be an integer in ${C.T_MIN}..${C.T_MAX}`);
  }
  return value;
}

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

/** Rebuild the page's state with the core's own start(), enforcing exact saved bounds and B <= C <= A. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["t", ...FLAGS], label);
  if (!Array.isArray(source.t) || source.t.length !== 3) {
    throw new Error(`${label} t must be an array of three offsets [A, B, C]`);
  }
  const t: [number, number, number] = [
    tValue(C, source.t[0], `${label} t[0] (A)`),
    tValue(C, source.t[1], `${label} t[1] (B)`),
    tValue(C, source.t[2], `${label} t[2] (C)`),
  ];
  if (!(t[1] <= t[2] && t[2] <= t[0])) {
    throw new Error(`${label} t must satisfy B <= C <= A (t[1] <= t[2] <= t[0])`);
  }
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
  }
  return C.start({
    t,
    showNames: source.showNames as boolean,
    showCircle: source.showCircle as boolean,
    showAngles: source.showAngles as boolean,
  });
}

/** Tool arguments start from the opening configuration; any of A, B, C and the flags may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(NAMES as readonly string[]).includes(k) && !(FLAGS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  const opening = C.start();
  const nextT: [number, number, number] = [opening.t[0], opening.t[1], opening.t[2]];
  for (let i = 0; i < 3; i++) {
    const name = NAMES[i];
    if (name in args) nextT[i] = tValue(C, args[name], `argument "${name}"`);
  }
  if (!(nextT[1] <= nextT[2] && nextT[2] <= nextT[0])) {
    throw new Error("offsets must satisfy B <= C <= A");
  }
  const flags: Flags = {
    showNames: opening.showNames,
    showCircle: opening.showCircle,
    showAngles: opening.showAngles,
  };
  for (const flag of FLAGS) {
    if (flag in args) {
      if (typeof args[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
      flags[flag] = args[flag] as boolean;
    }
  }
  return C.start({ t: nextT, ...flags });
}

function shownFlags(s: State): Flags {
  return {
    showNames: s.showNames,
    showCircle: s.showCircle,
    showAngles: s.showAngles,
  };
}

function roundAngles(a: Angles | null) {
  if (!a) return null;
  const rOpt = (v: number | null): number | null => (v === null ? null : r6(v));
  return {
    group2: { FAS: rOpt(a.group2.FAS), FSB: rOpt(a.group2.FSB), FUC: rOpt(a.group2.FUC) },
    group3: { FBS: rOpt(a.group3.FBS), FVU: rOpt(a.group3.FVU), FSU: rOpt(a.group3.FSU) },
  };
}

/** The whole picture from one compute(); null means the figure collapsed there. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    offsets: { A: s.t[0], B: s.t[1], C: s.t[2] },
    focus: pt(g.F),
    vertexY: r6(g.vertexY),
    directrixY: r6(g.directrixY),
    points: { A: pt(g.points[0]), B: pt(g.points[1]), C: pt(g.points[2]) },
    tangentVertices: { S: pt(g.vertices[0]), V: pt(g.vertices[1]), U: pt(g.vertices[2]) },
    degenerate: g.degenerate,
    circumcircle: circle(g.circle),
    focusOnCircleError: g.focusOnCircleError === null ? null : r6(g.focusOnCircleError),
    pedalFeet: { A: pt(g.feet[0]), B: pt(g.feet[1]), C: pt(g.feet[2]) },
    focusReflections: { A: pt(g.reflections[0]), B: pt(g.reflections[1]), C: pt(g.reflections[2]) },
    equalAngles: roundAngles(g.angles),
    shown: shownFlags(s),
    note:
      "A, B, C sit on the parabola with B <= C <= A. Tangents at A and B meet at S, B and C at V, C and A at U. By Lambert's theorem, the circumcircle of triangle SVU passes through the focus F.",
  };
}

/** Lambert's theorem: the circumcircle of triangle SVU passes through F. */
function lambertCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (g.degenerate || !g.circle || g.focusOnCircleError === null || g.vertices.some((v) => v === null)) {
    return {
      found: false,
      note: "Two tangents coincide, so triangle SVU collapses and has no circumcircle.",
    };
  }
  const [S, V, U] = g.vertices as [Pt, Pt, Pt];
  const c = g.circle;
  const distances = {
    S: r6(dist(c.center, S)),
    V: r6(dist(c.center, V)),
    U: r6(dist(c.center, U)),
    F: r6(dist(c.center, g.F)),
  };
  return {
    found: true,
    circumcircle: circle(c),
    distancesFromCenter: distances,
    focusOnCircleError: r6(g.focusOnCircleError),
    tolerance: TOLERANCE,
    passesThroughFocus: g.focusOnCircleError < TOLERANCE,
    note:
      "The core builds the circumcircle from S, V, U and measures |dist(F, center) - radius|; Lambert's theorem guarantees it is zero.",
  };
}

/** The two triples of equal angles marked when showAngles is on. */
function anglesCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (g.degenerate || !g.angles) {
    return {
      found: false,
      note: "Two tangents coincide, so triangle SVU collapses and the angle triples are not formed.",
    };
  }
  const g2 = [g.angles.group2.FAS, g.angles.group2.FSB, g.angles.group2.FUC];
  const g3 = [g.angles.group3.FBS, g.angles.group3.FVU, g.angles.group3.FSU];
  if (g2.some((v) => v === null) || g3.some((v) => v === null)) {
    return {
      found: false,
      note: "One of the rays has zero length, so an angle is undefined.",
    };
  }
  const vals2 = g2 as [number, number, number];
  const vals3 = g3 as [number, number, number];
  const spread2 = Math.max(...vals2) - Math.min(...vals2);
  const spread3 = Math.max(...vals3) - Math.min(...vals3);
  return {
    found: true,
    group2: { FAS: r6(vals2[0]), FSB: r6(vals2[1]), FUC: r6(vals2[2]) },
    group3: { FBS: r6(vals3[0]), FVU: r6(vals3[1]), FSU: r6(vals3[2]) },
    group2SpreadDeg: r6(spread2),
    group3SpreadDeg: r6(spread3),
    toleranceDeg: TOLERANCE,
    triplesEqual: spread2 < TOLERANCE && spread3 < TOLERANCE,
    note:
      "Double-arc angles (∠FAS = ∠FSB = ∠FUC) and triple-arc angles (∠FBS = ∠FVU = ∠FSU) each match within floating-point precision, proving quadrilateral SUFV is cyclic.",
  };
}

/** Pedal feet lie on the vertex tangent (Simson line) and reflections of F lie on the directrix. */
function simsonDirectrixCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (g.feet.some((p) => p === null) || g.reflections.some((p) => p === null)) {
    return {
      found: false,
      note: "A tangent direction was undefined, so its pedal foot or reflection could not be computed.",
    };
  }
  const feet = g.feet as [Pt, Pt, Pt];
  const refl = g.reflections as [Pt, Pt, Pt];
  const maxFootError = Math.max(...feet.map((p) => Math.abs(p.y - g.vertexY)));
  const maxReflectionError = Math.max(...refl.map((p) => Math.abs(p.y - g.directrixY)));
  return {
    found: true,
    vertexY: r6(g.vertexY),
    directrixY: r6(g.directrixY),
    pedalFeet: { A: pt(feet[0]), B: pt(feet[1]), C: pt(feet[2]) },
    focusReflections: { A: pt(refl[0]), B: pt(refl[1]), C: pt(refl[2]) },
    maxFootError: r6(maxFootError),
    maxReflectionError: r6(maxReflectionError),
    tolerance: TOLERANCE,
    feetOnVertexTangent: maxFootError < TOLERANCE,
    reflectionsOnDirectrix: maxReflectionError < TOLERANCE,
    note:
      "Perpendicular feet from F to the three tangents all land on the vertex tangent y = vertexY (the Simson line of F), and reflecting F across each tangent lands on the directrix y = directrixY.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place three points A, B, C on the parabola in the 520 by 440 viewBox (y down) and report the tangent vertices S, V, U, the circumcircle of SVU, the pedal feet, the focus reflections and the equal-angle triples. A, B, C are integer horizontal offsets in -250..250 satisfying B <= C <= A; showNames, showCircle, showAngles are booleans. Anything omitted is as the page opens.",
      args: '{ "A": 185, "showCircle": true }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    lambert_circle: {
      describe:
        "Compute the circumcircle of the tangent triangle SVU with the real core and verify Lambert's theorem that it passes through the focus F. Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return lambertCheck(C, stateFromArgs(C, args));
      },
    },
    equal_angles: {
      describe:
        "Measure the two triples of equal angles (group2: ∠FAS, ∠FSB, ∠FUC; group3: ∠FBS, ∠FVU, ∠FSU) with the real core and verify that each triple agrees. Accepts the same A, B, C and show flags as picture.",
      args: '{ "showAngles": true }',
      run: (args) => {
        const C = core();
        return anglesCheck(C, stateFromArgs(C, args));
      },
    },
    simson_directrix: {
      describe:
        "Check that the perpendicular feet from the focus F to the three tangents lie on the vertex tangent (Simson line) and that the reflections of F across the tangents lie on the directrix. Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return simsonDirectrixCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Parabola Tangents state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Parabola Tangents position");
  const opening = C.start();
  const openingPicture =
    s.t.every((v, i) => v === opening.t[i]) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    lambertCheck: lambertCheck(C, s),
    anglesCheck: anglesCheck(C, s),
    simsonDirectrixCheck: simsonDirectrixCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved offsets A, B, C are rebuilt with the same core the page draws with; if two points coincide, triangle SVU collapses and the circle and angle checks report that nothing was found.",
  };
}
