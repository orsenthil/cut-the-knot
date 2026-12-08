/*
 * run_game_logic actions and saved-position reader for Through Circumcenter.
 *
 * The real core is through-circumcenter/through-circumcenter-core.js (global
 * ThroughCircumcenterCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's
 * 400 x 300 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction: let O be the circumcenter of triangle ABC. A line through
 * O meets lines AB and AC at M and N, respectively. Let R = midpoint(B, N) and
 * S = midpoint(C, M). Draw diameters BB_t and CC_t of the circumcircle:
 *   - Homothety at B with factor 2 sends O -> B_t and R -> N, so
 *     R - O = (1/2)(N - B_t) and OR || NB_t. Similarly S - O = (1/2)(M - C_t)
 *     and OS || MC_t.
 *   - Let K = NB_t ∩ MC_t. Because M, O, N are collinear, the converse of
 *     Pascal's theorem on hexagon A - B - B_t - K - C_t - C places K on the
 *     circumcircle of ABC.
 *   - Since OR || KB_t and OS || KC_t, the angle between lines OR and OS
 *     equals the inscribed angle ∠B_t K C_t, which subtends chord B_t C_t
 *     (congruent to BC). Thus ∠ROS = ∠BAC when M and N lie on sides AB and AC
 *     (which requires ∠BAC < 90°), and otherwise ∠ROS = ∠BAC or 180° − ∠BAC.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Anchor = "M" | "N";
type Flags = {
  showPremise: boolean;
  showStatement: boolean;
  showHint: boolean;
  showNames: boolean;
};
type State = {
  V: [Pt, Pt, Pt];
  coefB: number;
  coefC: number;
  anchor: Anchor;
} & Flags;

type InvalidFacts = {
  valid: false;
  lineValid: false;
  A: Pt;
  B: Pt;
  C: Pt;
};
type LineInvalidFacts = {
  valid: true;
  lineValid: false;
  A: Pt;
  B: Pt;
  C: Pt;
  O: Pt;
  circle: Circle;
  Ap: Pt;
  Bp: Pt;
  Cp: Pt;
  Bt: Pt;
  Ct: Pt;
  M: Pt;
  N: Pt;
  angleBAC: number;
  angleBOC: number;
};
type ValidFacts = {
  valid: true;
  lineValid: true;
  A: Pt;
  B: Pt;
  C: Pt;
  O: Pt;
  circle: Circle;
  M: Pt;
  N: Pt;
  S: Pt;
  R: Pt;
  Ap: Pt;
  Bp: Pt;
  Cp: Pt;
  Bt: Pt;
  Ct: Pt;
  K: Pt | null;
  Mt: Pt | null;
  Nt: Pt | null;
  tM: number;
  tN: number;
  mOnSegment: boolean;
  nOnSegment: boolean;
  angleBAC: number;
  angleROS: number;
  angleBOC: number;
  angleBOR: number;
  angleCOS: number;
  equalAngles: boolean;
  supplementaryAngles: boolean;
  kOnCircleError: number | null;
  showMain: boolean;
  showLabelM: boolean;
  showLabelN: boolean;
};
type Facts = InvalidFacts | LineInvalidFacts | ValidFacts;

type Core = {
  APPLET: { width: number; height: number; hitRadius: number; margin: number };
  INITIAL_COEF_B: number;
  pt(x: number, y: number): Pt;
  midpoint(p: Pt, q: Pt): Pt;
  lerp(p: Pt, q: Pt, t: number): Pt;
  distance(p: Pt, q: Pt): number;
  signedArea2(a: Pt, b: Pt, c: Pt): number;
  angleDeg(v: Pt, p: Pt, q: Pt): number;
  lineParam(p: Pt, a: Pt, b: Pt): number;
  lineIntersection(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  getCircumcircle(a: Pt, b: Pt, c: Pt): Circle | null;
  extensionSegment(p: Pt, a: Pt, b: Pt): [Pt, Pt] | null;
  start(overrides?: Partial<State>): State;
  withPoint(state: State, name: "A" | "B" | "C" | "M" | "N", p: Pt): State;
  withFlag(state: State, flag: keyof Flags, on: boolean): State;
  compute(state: State): Facts;
};

const VERTICES = ["A", "B", "C"] as const;
const LINE_ARGS = ["M", "N", "coefB", "coefC"] as const;
const FLAGS = ["showPremise", "showStatement", "showHint", "showNames"] as const;
const PARAM_MIN = -3;
const PARAM_MAX = 4;
const TOLERANCE = 1e-5;

const core = (): Core =>
  (cores as unknown as Record<string, { ThroughCircumcenterCore: Core }>)["through-circumcenter"]
    .ThroughCircumcenterCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const optNum = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? r6(v) : null;
const pt = (p: Pt | null | undefined): Pt | null => (p ? { x: r6(p.x), y: r6(p.y) } : null);
const circle = (c: Circle | null | undefined): { center: Pt | null; radius: number } | null =>
  c ? { center: pt(c.center), radius: r6(c.radius) } : null;

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

/** Validate a corner point { x, y } inside the applet canvas bounds. */
function vertexPointValue(C: Core, value: unknown, label: string): Pt {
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

/** Validate a finite { x, y } point for M or N (which may lie on extended sides). */
function linePointValue(value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  if (typeof x !== "number" || !Number.isFinite(x)) throw new Error(`${label}.x must be a finite number`);
  if (typeof y !== "number" || !Number.isFinite(y)) throw new Error(`${label}.y must be a finite number`);
  return { x, y };
}

/** Validate a finite line parameter for coefB or coefC in tool arguments. */
function paramValue(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < PARAM_MIN || value > PARAM_MAX) {
    throw new Error(`${label} must be a finite number in ${PARAM_MIN}..${PARAM_MAX}`);
  }
  return value;
}

/** Strictly validate and rebuild the page's saved state through the core's start() and withFlag(). */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["V", "coefB", "coefC", "anchor", ...FLAGS], label);
  if (!Array.isArray(source.V) || source.V.length !== 3) {
    throw new Error(`${label} V must be an array of three corners [A, B, C]`);
  }
  const V: [Pt, Pt, Pt] = [
    vertexPointValue(C, source.V[0], `${label} V[0] (A)`),
    vertexPointValue(C, source.V[1], `${label} V[1] (B)`),
    vertexPointValue(C, source.V[2], `${label} V[2] (C)`),
  ];
  const { coefB, coefC, anchor } = source;
  if (typeof coefB !== "number" || !Number.isFinite(coefB)) {
    throw new Error(`${label} coefB must be a finite number`);
  }
  if (typeof coefC !== "number" || !Number.isFinite(coefC)) {
    throw new Error(`${label} coefC must be a finite number`);
  }
  if (anchor !== "M" && anchor !== "N") {
    throw new Error(`${label} anchor must be "M" or "N"`);
  }
  let s = C.start({ V, coefB, coefC, anchor });
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening configuration; corners, line control, and flags may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed: readonly string[] = [...VERTICES, ...LINE_ARGS, ...FLAGS];
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  const lineControls = LINE_ARGS.filter((k) => k in args);
  if (lineControls.length > 1) {
    throw new Error(`specify at most one of M, N, coefB, coefC (got ${lineControls.join(", ")})`);
  }

  let s = C.start();
  for (const name of VERTICES) {
    if (name in args) {
      s = C.withPoint(s, name, vertexPointValue(C, args[name], `argument "${name}"`));
    }
  }
  if ("M" in args) {
    s = C.withPoint(s, "M", linePointValue(args.M, 'argument "M"'));
  } else if ("N" in args) {
    s = C.withPoint(s, "N", linePointValue(args.N, 'argument "N"'));
  } else if ("coefB" in args) {
    const t = paramValue(args.coefB, 'argument "coefB"');
    s = C.withPoint(s, "M", C.lerp(s.V[0], s.V[1], t));
  } else if ("coefC" in args) {
    const t = paramValue(args.coefC, 'argument "coefC"');
    s = C.withPoint(s, "N", C.lerp(s.V[0], s.V[2], t));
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
    showPremise: s.showPremise,
    showStatement: s.showStatement,
    showHint: s.showHint,
    showNames: s.showNames,
  };
}

/** Perpendicular distance from P to line AB. */
function distToLine(C: Core, P: Pt, A: Pt, B: Pt): number {
  const ab = C.distance(A, B);
  if (ab < 1e-12) return NaN;
  return Math.abs(C.signedArea2(A, B, P)) / ab;
}

/** The whole picture from one compute(); null fields appear when ABC or line MN degenerates. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
      valid: false,
      lineValid: false,
      circumcenter: null,
      circumcircle: null,
      linePoints: { M: null, N: null },
      lineParams: { coefB: r6(s.coefB), coefC: r6(s.coefC), anchor: s.anchor, mOnSegment: false, nOnSegment: false },
      midpoints: { R: null, S: null },
      medialTriangle: { Ap: null, Bp: null, Cp: null },
      diameters: { Bt: null, Ct: null, Mt: null, Nt: null },
      pascalPoint: null,
      kOnCircleError: null,
      anglesDeg: null,
      equalAngles: false,
      supplementaryAngles: false,
      relationship: "undefined" as const,
      shown: shownFlags(s),
      note:
        "Triangle ABC is collinear (or its circumcircle is too large), so there is no circumcenter O or construction.",
    };
  }
  if (!g.lineValid) {
    return {
      corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
      valid: true,
      lineValid: false,
      circumcenter: pt(g.O),
      circumcircle: circle(g.circle),
      linePoints: { M: pt(g.M), N: pt(g.N) },
      lineParams: { coefB: r6(s.coefB), coefC: r6(s.coefC), anchor: s.anchor, mOnSegment: false, nOnSegment: false },
      midpoints: { R: null, S: null },
      medialTriangle: { Ap: pt(g.Ap), Bp: pt(g.Bp), Cp: pt(g.Cp) },
      diameters: { Bt: pt(g.Bt), Ct: pt(g.Ct), Mt: null, Nt: null },
      pascalPoint: null,
      kOnCircleError: null,
      anglesDeg: {
        BAC: optNum(g.angleBAC),
        ROS: null,
        BOC: optNum(g.angleBOC),
        BOR: null,
        COS: null,
      },
      equalAngles: false,
      supplementaryAngles: false,
      relationship: "undefined" as const,
      shown: shownFlags(s),
      note:
        "The line through O is parallel to AB or AC (or M coincides with N), so R, S, and angle ROS are undefined.",
    };
  }
  const relationship = g.equalAngles ? "equal" : g.supplementaryAngles ? "supplementary" : "undefined";
  return {
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    valid: true,
    lineValid: true,
    circumcenter: pt(g.O),
    circumcircle: circle(g.circle),
    linePoints: { M: pt(g.M), N: pt(g.N) },
    lineParams: {
      coefB: r6(g.tM),
      coefC: r6(g.tN),
      anchor: s.anchor,
      mOnSegment: g.mOnSegment,
      nOnSegment: g.nOnSegment,
    },
    midpoints: { R: pt(g.R), S: pt(g.S) },
    medialTriangle: { Ap: pt(g.Ap), Bp: pt(g.Bp), Cp: pt(g.Cp) },
    diameters: { Bt: pt(g.Bt), Ct: pt(g.Ct), Mt: pt(g.Mt), Nt: pt(g.Nt) },
    pascalPoint: pt(g.K),
    kOnCircleError: optNum(g.kOnCircleError),
    anglesDeg: {
      BAC: optNum(g.angleBAC),
      ROS: optNum(g.angleROS),
      BOC: optNum(g.angleBOC),
      BOR: optNum(g.angleBOR),
      COS: optNum(g.angleCOS),
    },
    equalAngles: g.equalAngles,
    supplementaryAngles: g.supplementaryAngles,
    relationship,
    shown: shownFlags(s),
    note:
      "O is the circumcenter of ABC, line MN passes through O with M on AB and N on AC, R = midpoint(B, N), S = midpoint(C, M), and K = NB_t ∩ MC_t lies on the circumcircle.",
  };
}

/** Check the main theorem: ∠ROS = ∠BAC (or 180° − ∠BAC when obtuse or M/N lies outside AB/AC). */
function angleCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      note: "Triangle ABC is collinear, so circumcenter O and angle ROS do not exist.",
    };
  }
  if (!g.lineValid || !Number.isFinite(g.angleROS)) {
    return {
      found: false,
      note: "Line MN is degenerate or parallel to a side (or R/S coincides with O), so angle ROS is undefined.",
    };
  }
  const angleDiffDeg = Math.abs(g.angleROS - g.angleBAC);
  const supplementDiffDeg = Math.abs(g.angleROS + g.angleBAC - 180);
  const relationship = g.equalAngles ? "equal" : g.supplementaryAngles ? "supplementary" : "other";
  const holds = g.equalAngles || g.supplementaryAngles;
  const angleBACIsAcute = g.angleBAC < 90 - TOLERANCE;
  const angleBACIsObtuse = g.angleBAC > 90 + TOLERANCE;
  const bothOnSides = g.mOnSegment && g.nOnSegment;
  const borPlusCos = g.angleBOR + g.angleCOS;

  return {
    found: true,
    angleBAC: r6(g.angleBAC),
    angleROS: r6(g.angleROS),
    angleBOC: r6(g.angleBOC),
    angleBOR: optNum(g.angleBOR),
    angleCOS: optNum(g.angleCOS),
    borPlusCos: optNum(borPlusCos),
    angleDiffDeg: r6(angleDiffDeg),
    supplementDiffDeg: r6(supplementDiffDeg),
    equalAngles: g.equalAngles,
    supplementaryAngles: g.supplementaryAngles,
    relationship,
    holds,
    angleBACIsAcute,
    angleBACIsObtuse,
    mOnSegment: g.mOnSegment,
    nOnSegment: g.nOnSegment,
    bothOnSides,
    tolerance: TOLERANCE,
    note: g.equalAngles
      ? "∠ROS equals ∠BAC. When M and N lie on sides AB and AC (which requires ∠BAC < 90°), ∠BOC = 2∠BAC and ∠BOR + ∠COS = ∠BAC, so ∠ROS = ∠BOC − (∠BOR + ∠COS) = ∠BAC."
      : "∠ROS is supplementary to ∠BAC (∠ROS + ∠BAC = 180°) because ∠BAC > 90° or M/N lies past A on an extended side; the lines OR and OS still meet at angle ∠BAC.",
  };
}

/** Verify the two homotheties of factor 2 from B and C: OR = (1/2)(N - B_t) and OS = (1/2)(M - C_t). */
function homothetyCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      note: "Triangle ABC is collinear, so the circumcircle and diameters BB_t, CC_t do not exist.",
    };
  }
  if (!g.lineValid) {
    return {
      found: false,
      note: "Line MN is parallel to AB or AC, so midpoints R and S are undefined.",
    };
  }
  const midBN = C.midpoint(g.B, g.N);
  const midCM = C.midpoint(g.C, g.M);
  const rMidpointError = C.distance(g.R, midBN);
  const sMidpointError = C.distance(g.S, midCM);

  const btMidpointError = C.distance(g.O, C.midpoint(g.B, g.Bt));
  const ctMidpointError = C.distance(g.O, C.midpoint(g.C, g.Ct));

  const orX = g.R.x - g.O.x, orY = g.R.y - g.O.y;
  const nbtX = g.N.x - g.Bt.x, nbtY = g.N.y - g.Bt.y;
  const homothetyBError = Math.hypot(orX - 0.5 * nbtX, orY - 0.5 * nbtY);

  const osX = g.S.x - g.O.x, osY = g.S.y - g.O.y;
  const mctX = g.M.x - g.Ct.x, mctY = g.M.y - g.Ct.y;
  const homothetyCError = Math.hypot(osX - 0.5 * mctX, osY - 0.5 * mctY);

  const lenOR = C.distance(g.O, g.R);
  const lenNBt = C.distance(g.N, g.Bt);
  const lenOS = C.distance(g.O, g.S);
  const lenMCt = C.distance(g.M, g.Ct);

  const holds =
    rMidpointError < TOLERANCE &&
    sMidpointError < TOLERANCE &&
    btMidpointError < TOLERANCE &&
    ctMidpointError < TOLERANCE &&
    homothetyBError < TOLERANCE &&
    homothetyCError < TOLERANCE;

  return {
    found: true,
    points: {
      O: pt(g.O),
      R: pt(g.R),
      S: pt(g.S),
      Bt: pt(g.Bt),
      Ct: pt(g.Ct),
    },
    lengths: {
      OR: r6(lenOR),
      NBt: r6(lenNBt),
      OS: r6(lenOS),
      MCt: r6(lenMCt),
    },
    errors: {
      rMidpoint: r6(rMidpointError),
      sMidpoint: r6(sMidpointError),
      btAntipode: r6(btMidpointError),
      ctAntipode: r6(ctMidpointError),
      homothetyB: r6(homothetyBError),
      homothetyC: r6(homothetyCError),
    },
    holds,
    tolerance: TOLERANCE,
    note:
      "Scaling by 2 from B sends O to antipode B_t and midpoint R of BN to N, so R − O = ½(N − B_t) and OR ∥ NB_t. Scaling by 2 from C sends O to C_t and midpoint S of CM to M, so S − O = ½(M − C_t) and OS ∥ MC_t.",
  };
}

/** Verify Pascal's theorem: K = NB_t ∩ MC_t lies on the circumcircle, and ∠B_t K C_t matches ∠BAC. */
function pascalCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      note: "Triangle ABC is collinear, so there is no circumcircle or Pascal hexagon.",
    };
  }
  if (!g.lineValid) {
    return {
      found: false,
      note: "Line MN is degenerate or parallel to a side, so lines NB_t and MC_t are undefined.",
    };
  }
  if (!g.K || g.kOnCircleError === null) {
    return {
      found: false,
      note: "Lines NB_t and MC_t are parallel, so their intersection K lies at infinity.",
    };
  }
  const r = g.circle.radius;
  const distKO = C.distance(g.K, g.O);
  const circleTol = TOLERANCE * Math.max(1, r / 100);
  const kOnCircumcircle = g.kOnCircleError < circleTol;
  const pascalLineError = distToLine(C, g.O, g.M, g.N);
  const lenBC = C.distance(g.B, g.C);
  const lenBtCt = C.distance(g.Bt, g.Ct);
  const chordDiff = Math.abs(lenBC - lenBtCt);

  const angleBtKCt = C.angleDeg(g.K, g.Bt, g.Ct);
  const inscribedMatchesBAC =
    Number.isFinite(angleBtKCt) &&
    (Math.abs(angleBtKCt - g.angleBAC) < TOLERANCE || Math.abs(angleBtKCt + g.angleBAC - 180) < TOLERANCE);

  const holds = kOnCircumcircle && pascalLineError < TOLERANCE && chordDiff < TOLERANCE && inscribedMatchesBAC;

  return {
    found: true,
    K: pt(g.K),
    circumradius: r6(r),
    distanceKO: r6(distKO),
    kOnCircleError: r6(g.kOnCircleError),
    kOnCircumcircle,
    pascalLineError: optNum(pascalLineError),
    chordLengths: {
      BC: r6(lenBC),
      BtCt: r6(lenBtCt),
      diff: r6(chordDiff),
    },
    inscribedAngleBtKCt: optNum(angleBtKCt),
    angleBAC: r6(g.angleBAC),
    angleROS: optNum(g.angleROS),
    inscribedMatchesBAC,
    holds,
    tolerance: TOLERANCE,
    note:
      "In hexagon A − B − B_t − K − C_t − C, opposite sides meet at M = AB ∩ KC_t, O = BB_t ∩ C_tC, and N = B_tK ∩ CA. Since M, O, N are collinear, the converse of Pascal's theorem forces K onto the circumcircle, where inscribed angle ∠B_t K C_t subtends chord B_t C_t ≅ BC and matches ∠BAC (or 180° − ∠BAC).",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place triangle ABC in the 400 by 300 viewBox (y down) and a line MN through its circumcenter O, then report O, the circumcircle, M, N, midpoints R of BN and S of CM, antipodes B_t and C_t, Pascal point K, and angles BAC and ROS. A, B, C are { x, y } inside 4..396 by 4..296; optionally pass at most one of M, N ({ x, y }) or coefB, coefC (in -3..4) to aim line MN, plus showPremise, showStatement, showHint, showNames booleans.",
      args: '{ "coefB": 0.4, "showHint": true }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    angle_check: {
      describe:
        "Verify the main theorem comparing ∠ROS with ∠BAC: equal when M and N lie on sides AB and AC (∠BAC < 90°), or supplementary (sum 180°) when ∠BAC > 90° or M/N lies past A on an extended side. Accepts the same arguments as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return angleCheck(C, stateFromArgs(C, args));
      },
    },
    homothety_check: {
      describe:
        "Verify the factor-2 homotheties from B and C: R − O = ½(N − B_t) (so OR ∥ NB_t) and S − O = ½(M − C_t) (so OS ∥ MC_t). Accepts the same arguments as picture.",
      args: '{ "showHint": true }',
      run: (args) => {
        const C = core();
        return homothetyCheck(C, stateFromArgs(C, args));
      },
    },
    pascal_check: {
      describe:
        "Verify that K = NB_t ∩ MC_t lies on the circumcircle of ABC by the converse of Pascal's theorem on A − B − B_t − K − C_t − C, and that inscribed angle ∠B_t K C_t matches ∠BAC (or 180° − ∠BAC). Accepts the same arguments as picture.",
      args: '{ "showHint": true }',
      run: (args) => {
        const C = core();
        return pascalCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Through Circumcenter state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Through Circumcenter position");
  const opening = C.start();
  const openingPicture =
    s.V.every((p, i) => p.x === opening.V[i].x && p.y === opening.V[i].y) &&
    Math.abs(s.coefB - opening.coefB) < TOLERANCE &&
    Math.abs(s.coefC - opening.coefC) < TOLERANCE &&
    s.anchor === opening.anchor &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    angleCheck: angleCheck(C, s),
    homothetyCheck: homothetyCheck(C, s),
    pascalCheck: pascalCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved triangle ABC and line through circumcenter O are rebuilt with the same core the page draws with; if ABC collapses to a line or MN becomes parallel to a side, the checks report that nothing was found.",
  };
}
