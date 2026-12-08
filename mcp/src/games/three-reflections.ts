/*
 * run_game_logic actions and saved-position reader for Three Reflections.
 *
 * The real core is three-reflections/three-reflections-core.js (global
 * ThreeReflectionsCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's
 * 400 x 300 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction (CMJ Problem #909): in triangle ABC with incenter I, let
 * the internal angle bisector AI meet BC at L, and let X be the incircle's
 * contact point with BC. Reflect L across X to get D on line BC, then reflect
 * D across the angle bisectors BI and CI to get B' (on line AB) and C' (on
 * line AC). Because I lies on all three reflection axes, IL = ID = IB' = IC',
 * quadrilateral AB'IC' is cyclic (eCircle), B'C' is antiparallel to BC with
 * respect to angle BAC, and quadrilateral BCC'B' is cyclic (circle).
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Flags = {
  showNames: boolean;
  showConstruction: boolean;
  showStatement: boolean;
  showHint: boolean;
};
type State = { V: [Pt, Pt, Pt] } & Flags;
type Angles = {
  alpha: number;
  beta: number;
  gamma: number;
  alb: number;
  idl: number;
  idb: number;
  idc: number;
  abpI: number;
  acpI: number;
  bpICp: number;
  abpCp: number;
  acpBp: number;
};
type Lengths = {
  il: number;
  id: number;
  ibp: number;
  icp: number;
};
type Facts = {
  A: Pt;
  B: Pt;
  C: Pt;
  valid: boolean;
  I: Pt | null;
  L: Pt | null;
  X: Pt | null;
  D: Pt | null;
  Bp: Pt | null;
  Cp: Pt | null;
  Bq: Pt | null;
  Cq: Pt | null;
  incircle: Circle | null;
  circle: Circle | null;
  eCircle: Circle | null;
  dParam: number;
  dOnSegment: boolean;
  angles: Angles | null;
  lengths: Lengths | null;
  cyclicError: number;
  eCyclicError: number;
};
type Core = {
  APPLET: { width: number; height: number; hitRadius: number; margin: number };
  start(): State;
  withPoint(state: State, name: "A" | "B" | "C", p: Pt): State;
  withFlag(state: State, flag: keyof Flags, on: boolean): State;
  compute(state: State): Facts;
  distance(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  angleDeg(v: Pt, p: Pt, q: Pt): number;
  signedArea2(a: Pt, b: Pt, c: Pt): number;
};

const NAMES = ["A", "B", "C"] as const;
const FLAGS = ["showNames", "showConstruction", "showStatement", "showHint"] as const;
const TOLERANCE = 1e-6;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeReflectionsCore: Core }>)["three-reflections"]
    .ThreeReflectionsCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const optNum = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle | null): { center: Pt | null; radius: number } | null =>
  (c === null ? null : { center: pt(c.center), radius: r6(c.radius) });

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function pointValue(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  const xMin = C.APPLET.margin;
  const xMax = C.APPLET.width - C.APPLET.margin;
  const yMin = C.APPLET.margin;
  const yMax = C.APPLET.height - C.APPLET.margin;
  if (typeof x !== "number" || !Number.isFinite(x) || x < xMin || x > xMax) {
    throw new Error(`${label}.x must be a finite number in ${xMin}..${xMax}`);
  }
  if (typeof y !== "number" || !Number.isFinite(y) || y < yMin || y > yMax) {
    throw new Error(`${label}.y must be a finite number in ${yMin}..${yMax}`);
  }
  return { x, y };
}

/** Rebuild the page's state through the core's own start(), withPoint() and withFlag(). */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["V", ...FLAGS], label);
  if (!Array.isArray(source.V) || source.V.length !== 3) {
    throw new Error(`${label} V must be an array of three corners [A, B, C]`);
  }
  let s = C.start();
  for (let i = 0; i < 3; i++) {
    const name = NAMES[i];
    const p = pointValue(C, source.V[i], `${label} V[${i}] (${name})`);
    s = C.withPoint(s, name, p);
  }
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening configuration; any of A, B, C and the show flags may be replaced. */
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
      s = C.withPoint(s, name, pointValue(C, args[name], `argument "${name}"`));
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
    showConstruction: s.showConstruction,
    showStatement: s.showStatement,
    showHint: s.showHint,
  };
}

function roundAngles(a: Angles | null) {
  if (!a) return null;
  return {
    alpha: optNum(a.alpha),
    beta: optNum(a.beta),
    gamma: optNum(a.gamma),
    alb: optNum(a.alb),
    idl: optNum(a.idl),
    idb: optNum(a.idb),
    idc: optNum(a.idc),
    abpI: optNum(a.abpI),
    acpI: optNum(a.acpI),
    bpICp: optNum(a.bpICp),
    abpCp: optNum(a.abpCp),
    acpBp: optNum(a.acpBp),
  };
}

function roundLengths(l: Lengths | null) {
  if (!l) return null;
  return {
    il: r6(l.il),
    id: r6(l.id),
    ibp: r6(l.ibp),
    icp: r6(l.icp),
  };
}

/** Signed distance of P from A along the unit ray from A toward Q. */
function signedAlongRay(C: Core, A: Pt, Q: Pt, P: Pt): number {
  const len = C.distance(A, Q);
  if (len < 1e-12) return NaN;
  return ((P.x - A.x) * (Q.x - A.x) + (P.y - A.y) * (Q.y - A.y)) / len;
}

/** Perpendicular distance from P to line AB. */
function distToLine(C: Core, P: Pt, A: Pt, B: Pt): number {
  const ab = C.distance(A, B);
  if (ab < 1e-12) return NaN;
  return Math.abs(C.signedArea2(A, B, P)) / ab;
}

/** The whole picture from one compute(); null fields appear when ABC collapses to a line. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    valid: g.valid,
    incenter: pt(g.I),
    incircle: circle(g.incircle),
    reflections: {
      L: pt(g.L),
      X: pt(g.X),
      D: pt(g.D),
      Bp: pt(g.Bp),
      Cp: pt(g.Cp),
      Bq: pt(g.Bq),
      Cq: pt(g.Cq),
    },
    dParam: optNum(g.dParam),
    dOnSegment: g.dOnSegment,
    isoscelesAtA: g.valid ? Math.abs(C.distance(g.A, g.B) - C.distance(g.A, g.C)) < TOLERANCE : false,
    circle: circle(g.circle),
    eCircle: circle(g.eCircle),
    cyclicError: optNum(g.cyclicError),
    eCyclicError: optNum(g.eCyclicError),
    angles: roundAngles(g.angles),
    lengths: roundLengths(g.lengths),
    shown: shownFlags(s),
    note:
      "L is where angle bisector AI meets BC, X is the incircle touchpoint on BC, D is L reflected across X, and B', C' are D reflected across BI and CI. Circle passes through B, C, C', B'; eCircle passes through A, B', I, C'.",
  };
}

/** Verify the three reflections and equidistance IL = ID = IB' = IC'. */
function equidistanceCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.I || !g.L || !g.X || !g.D || !g.Bp || !g.Cp || !g.Bq || !g.Cq || !g.lengths) {
    return {
      found: false,
      note: "Triangle ABC is collinear, so it has no incenter, incircle, or reflections.",
    };
  }
  const vals = [g.lengths.il, g.lengths.id, g.lengths.ibp, g.lengths.icp];
  const spread = Math.max(...vals) - Math.min(...vals);
  const midpointLDError = C.distance(g.X, C.midpoint(g.L, g.D));
  const midpointDBpError = C.distance(g.Bq, C.midpoint(g.D, g.Bp));
  const midpointDCpError = C.distance(g.Cq, C.midpoint(g.D, g.Cp));
  const bpOnLineABError = distToLine(C, g.Bp, g.A, g.B);
  const cpOnLineACError = distToLine(C, g.Cp, g.A, g.C);
  const equidistant = spread < TOLERANCE;
  const reflectionsExact =
    midpointLDError < TOLERANCE &&
    midpointDBpError < TOLERANCE &&
    midpointDCpError < TOLERANCE &&
    bpOnLineABError < TOLERANCE &&
    cpOnLineACError < TOLERANCE;
  return {
    found: true,
    incenter: pt(g.I),
    points: { L: pt(g.L), X: pt(g.X), D: pt(g.D), Bp: pt(g.Bp), Cp: pt(g.Cp) },
    distancesFromI: {
      IL: r6(g.lengths.il),
      ID: r6(g.lengths.id),
      IBp: r6(g.lengths.ibp),
      ICp: r6(g.lengths.icp),
    },
    spread: r6(spread),
    equidistant,
    reflectionErrors: {
      midpointLD: r6(midpointLDError),
      midpointDBp: r6(midpointDBpError),
      midpointDCp: r6(midpointDCpError),
      bpOnLineAB: r6(bpOnLineABError),
      cpOnLineAC: r6(cpOnLineACError),
    },
    reflectionsExact,
    tolerance: TOLERANCE,
    note:
      "Because incenter I lies on all three reflection axes (IX, BI, CI), reflecting L across X to D and D across BI and CI to B' and C' preserves distance from I (IL = ID = IB' = IC') and sends line BC onto lines AB and AC.",
  };
}

/** Verify both cyclic quadrilaterals: AB'IC' (eCircle) and BCC'B' (circle). */
function concyclicityCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.I || !g.Bp || !g.Cp || !g.angles) {
    return {
      found: false,
      note: "Triangle ABC is collinear, so neither circle is defined.",
    };
  }
  const abpICpConcyclic = Boolean(g.eCircle) && Number.isFinite(g.eCyclicError) && g.eCyclicError < TOLERANCE;
  const bccpBpConcyclic = Boolean(g.circle) && Number.isFinite(g.cyclicError) && g.cyclicError < TOLERANCE;
  return {
    found: true,
    dParam: optNum(g.dParam),
    dOnSegment: g.dOnSegment,
    abpICp: {
      found: Boolean(g.eCircle),
      circle: circle(g.eCircle),
      distancesFromCenter: g.eCircle
        ? {
            A: r6(C.distance(g.eCircle.center, g.A)),
            Bp: r6(C.distance(g.eCircle.center, g.Bp)),
            I: r6(C.distance(g.eCircle.center, g.I)),
            Cp: r6(C.distance(g.eCircle.center, g.Cp)),
          }
        : null,
      maxError: optNum(g.eCyclicError),
      anglesDeg: {
        ABpI: optNum(g.angles.abpI),
        ACpI: optNum(g.angles.acpI),
        sum: optNum(g.angles.abpI + g.angles.acpI),
      },
      concyclic: abpICpConcyclic,
    },
    bccpBp: {
      found: Boolean(g.circle),
      circle: circle(g.circle),
      distancesFromCenter: g.circle
        ? {
            B: r6(C.distance(g.circle.center, g.B)),
            C: r6(C.distance(g.circle.center, g.C)),
            Cp: r6(C.distance(g.circle.center, g.Cp)),
            Bp: r6(C.distance(g.circle.center, g.Bp)),
          }
        : null,
      maxError: optNum(g.cyclicError),
      concyclic: bccpBpConcyclic,
    },
    bothConcyclic: abpICpConcyclic && bccpBpConcyclic,
    tolerance: TOLERANCE,
    note:
      "AB'IC' lies on the dashed red hint circle (when D is inside BC, ∠AB'I + ∠AC'I = 180°), and BCC'B' lies on the green statement circle regardless of whether D falls inside or outside segment BC.",
  };
}

/** Verify that B'C' is antiparallel to BC in angle BAC and that AB · AB' = AC · AC'. */
function antiparallelCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.Bp || !g.Cp || !g.angles) {
    return {
      found: false,
      note: "Triangle ABC is collinear, so no antiparallel segment B'C' is formed.",
    };
  }
  const { alpha, beta, gamma, abpCp, acpBp } = g.angles;
  if (!Number.isFinite(abpCp) || !Number.isFinite(acpBp)) {
    return {
      found: false,
      note: "B' or C' coincided with A or with each other, so the angles of segment B'C' are undefined.",
    };
  }
  // When D leaves segment BC, B' or C' may cross A, turning an angle into its supplement.
  const angleErrAtBp = Math.min(Math.abs(abpCp - gamma), Math.abs(abpCp + gamma - 180));
  const angleErrAtCp = Math.min(Math.abs(acpBp - beta), Math.abs(acpBp + beta - 180));

  const ab = C.distance(g.A, g.B);
  const ac = C.distance(g.A, g.C);
  const signedABp = signedAlongRay(C, g.A, g.B, g.Bp);
  const signedACp = signedAlongRay(C, g.A, g.C, g.Cp);
  const powerAB = ab * signedABp;
  const powerAC = ac * signedACp;
  const powerDiff = Math.abs(powerAB - powerAC);
  const powerScale = Math.max(1, Math.abs(powerAB), Math.abs(powerAC));

  const antiparallel =
    angleErrAtBp < TOLERANCE &&
    angleErrAtCp < TOLERANCE &&
    powerDiff <= TOLERANCE * powerScale;
  const parallelCase = Math.abs(beta - gamma) < TOLERANCE;

  return {
    found: true,
    dOnSegment: g.dOnSegment,
    triangleAnglesDeg: {
      alpha: r6(alpha),
      beta: r6(beta),
      gamma: r6(gamma),
    },
    antiparallelAnglesDeg: {
      ABpCp: r6(abpCp),
      ACpBp: r6(acpBp),
    },
    angleErrorsDeg: {
      ABpCpVsGamma: r6(angleErrAtBp),
      ACpBpVsBeta: r6(angleErrAtCp),
    },
    powerOfA: {
      AB_times_ABp: r6(powerAB),
      AC_times_ACp: r6(powerAC),
      diff: r6(powerDiff),
    },
    antiparallel,
    parallelCase,
    tolerance: TOLERANCE,
    note:
      "Line B'C' is antiparallel to BC in angle BAC: ∠AB'C' matches γ = ∠ACB (or 180° − γ if B' crosses A), ∠AC'B' matches β = ∠ABC, and AB · AB' = AC · AC'. When AB = AC, L, X and D coincide at the midpoint of BC and B'C' is also parallel to BC.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place triangle ABC in the 400 by 300 viewBox (y down) and report the incenter I, incircle, reflected points L, X, D, B', C', the circumcircles of BCC'B' and AB'IC', angles and distances. A, B, C are { x, y } inside 4..396 by 4..296; showNames, showConstruction, showStatement, showHint are booleans. Anything omitted is as the page opens.",
      args: '{ "A": { "x": 200, "y": 60 }, "showHint": true }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    equidistance_check: {
      describe:
        "Verify the three reflections (L across X to D, then D across BI and CI to B' and C') and check that IL = ID = IB' = IC' with B' on line AB and C' on line AC. Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return equidistanceCheck(C, stateFromArgs(C, args));
      },
    },
    concyclicity_check: {
      describe:
        "Compute both circumcircles with the real core and verify that AB'IC' (dashed red hint circle) and BCC'B' (green statement circle) are both cyclic. Accepts the same A, B, C and show flags as picture.",
      args: '{ "showHint": true }',
      run: (args) => {
        const C = core();
        return concyclicityCheck(C, stateFromArgs(C, args));
      },
    },
    antiparallel_check: {
      describe:
        "Verify that segment B'C' is antiparallel to BC with respect to angle BAC (∠AB'C' = ∠ACB, ∠AC'B' = ∠ABC, and AB · AB' = AC · AC') and detect the isosceles case where B'C' is parallel to BC. Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return antiparallelCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Reflections state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Reflections position");
  const opening = C.start();
  const openingPicture =
    s.V.every((p, i) => p.x === opening.V[i].x && p.y === opening.V[i].y) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    equidistanceCheck: equidistanceCheck(C, s),
    concyclicityCheck: concyclicityCheck(C, s),
    antiparallelCheck: antiparallelCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved corners A, B, C are rebuilt with the same core the page draws with; if the three corners lie on one line, the construction collapses and the checks report that nothing was found.",
  };
}
