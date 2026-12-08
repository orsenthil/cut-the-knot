/*
 * run_game_logic actions and saved-position reader for Toothpick Construction of a Square.
 *
 * The real core is toothpick-construction/toothpick-construction-core.js (global
 * ToothpickConstructionCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's
 * 400 x 300 viewBox, y down. See _shared.ts for the module shape.
 *
 * Starting from toothpick AB of length R = 120 with a marked point C on line AB
 * (C = coefC * A + (1 - coefC) * B), two pairs of toothpicks from A and C meet at
 * D (above AB) and E (below AB). Three equilateral triangles AEF, AFG, AGH place
 * E, A, H on a straight line (180°). A fourth equilateral triangle ADI makes D, H
 * and G, I mirror pairs across the perpendicular to AB at A, so the intersection J
 * of lines GH and DI always lies on that perpendicular (∠BAJ = 90°). Laying AK
 * through J and joining B, K with KL and LB completes the square BAKL.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Seg = [Pt, Pt];
type Pair = [string, string];
type Flags = {
  showNames: boolean;
  showHint: boolean;
};
type State = { coefC: number } & Flags;
type Angles = {
  CAD: number;
  CAE: number;
  BAD: number;
  BAH: number;
  EAH: number;
  DAJ: number;
  HAJ: number;
  BAJ: number;
  BAK: number;
  BAI: number;
};
type InvalidReason = "too-close-A" | "too-close-B" | "too-far-A" | "parallel";
type InvalidFacts = {
  valid: false;
  reason: InvalidReason;
  radius: number;
  coefC: number;
  A: Pt;
  B: Pt;
  C: Pt;
  D?: Pt;
  E?: Pt;
  F?: Pt;
  G?: Pt;
  H?: Pt;
  I?: Pt;
  distCA: number;
  distCB: number;
  extraC: Seg | null;
  extraJ: null;
};
type ValidFacts = {
  valid: true;
  reason: null;
  radius: number;
  coefC: number;
  A: Pt;
  B: Pt;
  C: Pt;
  D: Pt;
  E: Pt;
  F: Pt;
  G: Pt;
  H: Pt;
  I: Pt;
  J: Pt;
  K: Pt;
  L: Pt;
  points: Record<string, Pt>;
  distCA: number;
  distCB: number;
  extraC: Seg | null;
  extraJ: Seg | null;
  angles: Angles;
  toothpicks: Pair[];
  hintTicks: Pair[];
  onSegmentAB: boolean;
  jOnSegments: boolean;
};
type Facts = ValidFacts | InvalidFacts;
type Core = {
  APPLET: { width: number; height: number; hitRadius: number; margin: number };
  RADIUS: number;
  A: Pt;
  B: Pt;
  DEFAULT_COEF_C: number;
  MIN_DIST: number;
  pointFromCoef(coefC: number): Pt;
  coefFromPoint(p: Pt): number;
  clampPointOnLine(p: Pt): Pt;
  start(opts?: Partial<State>): State;
  withPoint(state: State, p: Pt): State;
  withCoef(state: State, coefC: number): State;
  withFlag(state: State, name: keyof Flags, value: boolean): State;
  compute(state: State): Facts;
};

const FLAGS = ["showNames", "showHint"] as const;
const TOLERANCE = 1e-6;
const ARG_COEF_MIN = -2;
const ARG_COEF_MAX = 4;

const core = (): Core =>
  (cores as unknown as Record<string, { ToothpickConstructionCore: Core }>)["toothpick-construction"]
    .ToothpickConstructionCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const optNum = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const pt = (p: Pt | null | undefined): Pt | null => (p ? { x: r6(p.x), y: r6(p.y) } : null);
const seg = (s: Seg | null): [Pt, Pt] | null => (s ? [{ x: r6(s[0].x), y: r6(s[0].y) }, { x: r6(s[1].x), y: r6(s[1].y) }] : null);
const dist = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);

function boardCoefBounds(C: Core): { min: number; max: number } {
  const min = (C.B.x - (C.APPLET.width - C.APPLET.margin)) / C.RADIUS;
  const max = (C.B.x - C.APPLET.margin) / C.RADIUS;
  return { min, max };
}

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

/** Rebuild the page's saved state through the core's own start(), withCoef(), and withFlag(). */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["coefC", ...FLAGS], label);
  const { min, max } = boardCoefBounds(C);
  if (
    typeof source.coefC !== "number" ||
    !Number.isFinite(source.coefC) ||
    source.coefC < min - 1e-9 ||
    source.coefC > max + 1e-9
  ) {
    throw new Error(`${label} coefC must be a finite number in ${r6(min)}..${r6(max)}`);
  }
  let s = C.withCoef(C.start(), source.coefC);
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening configuration; coefC or x, plus showNames/showHint, may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed = ["coefC", "x", ...FLAGS];
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  if ("coefC" in args && "x" in args) {
    throw new Error('pass either "coefC" or "x", not both');
  }
  let s = C.start();
  if ("coefC" in args) {
    const v = args.coefC;
    if (typeof v !== "number" || !Number.isFinite(v) || v < ARG_COEF_MIN || v > ARG_COEF_MAX) {
      throw new Error(`argument "coefC" must be a finite number in ${ARG_COEF_MIN}..${ARG_COEF_MAX}`);
    }
    s = C.withCoef(s, v);
  } else if ("x" in args) {
    const v = args.x;
    const xMin = C.APPLET.margin;
    const xMax = C.APPLET.width - C.APPLET.margin;
    if (typeof v !== "number" || !Number.isFinite(v) || v < xMin || v > xMax) {
      throw new Error(`argument "x" must be a finite number in ${xMin}..${xMax}`);
    }
    s = C.withPoint(s, { x: v, y: C.A.y });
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
    showHint: s.showHint,
  };
}

function reasonNote(reason: InvalidReason): string {
  switch (reason) {
    case "too-close-A":
      return "Point C coincides with A (distance < 2), so the circles of radius R around A and C overlap completely and do not determine D and E.";
    case "too-close-B":
      return "Point C coincides with B (distance < 2), where α = 60° merges G with D and I with H so lines GH and DI coincide instead of intersecting at a unique point J.";
    case "too-far-A":
      return "Point C is at least two toothpick lengths (2R = 240) from A, so toothpicks from A and C cannot meet at D and E.";
    case "parallel":
      return "Lines GH and DI are parallel (at ∠BAD = 150°, coefC = 1 + √3), so J lies at infinity along the perpendicular at A.";
  }
}

function roundAngles(a: Angles) {
  return {
    CAD: optNum(a.CAD),
    CAE: optNum(a.CAE),
    BAD: optNum(a.BAD),
    BAH: optNum(a.BAH),
    EAH: optNum(a.EAH),
    DAJ: optNum(a.DAJ),
    HAJ: optNum(a.HAJ),
    BAJ: optNum(a.BAJ),
    BAK: optNum(a.BAK),
    BAI: optNum(a.BAI),
  };
}

/** Full geometry report from one compute(). */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const percentOfAB = r6(((g.C.x - g.A.x) / g.radius) * 100);
  const board = {
    width: C.APPLET.width,
    height: C.APPLET.height,
    radius: g.radius,
    A: pt(g.A),
    B: pt(g.B),
  };
  if (!g.valid) {
    return {
      board,
      coefC: r6(g.coefC),
      percentOfAB,
      C: pt(g.C),
      distCA: r6(g.distCA),
      distCB: r6(g.distCB),
      onSegmentAB: g.C.x > g.A.x && g.C.x < g.B.x,
      valid: false,
      reason: g.reason,
      points: {
        A: pt(g.A),
        B: pt(g.B),
        C: pt(g.C),
        D: pt(g.D),
        E: pt(g.E),
        F: pt(g.F),
        G: pt(g.G),
        H: pt(g.H),
        I: pt(g.I),
        J: null,
        K: null,
        L: null,
      },
      anglesDeg: null,
      jOnSegments: false,
      extensions: {
        extraC: seg(g.extraC),
        extraJ: null,
      },
      toothpickCount: 1,
      shown: shownFlags(s),
      note: reasonNote(g.reason),
    };
  }
  return {
    board,
    coefC: r6(g.coefC),
    percentOfAB,
    C: pt(g.C),
    distCA: r6(g.distCA),
    distCB: r6(g.distCB),
    onSegmentAB: g.onSegmentAB,
    valid: true,
    reason: null,
    points: {
      A: pt(g.A),
      B: pt(g.B),
      C: pt(g.C),
      D: pt(g.D),
      E: pt(g.E),
      F: pt(g.F),
      G: pt(g.G),
      H: pt(g.H),
      I: pt(g.I),
      J: pt(g.J),
      K: pt(g.K),
      L: pt(g.L),
    },
    anglesDeg: roundAngles(g.angles),
    jOnSegments: g.jOnSegments,
    extensions: {
      extraC: seg(g.extraC),
      extraJ: seg(g.extraJ),
    },
    toothpickCount: g.toothpicks.length,
    shown: shownFlags(s),
    note: g.onSegmentAB
      ? "C lies strictly inside AB, so J falls strictly on toothpicks GH, DI, and AK directly above A (∠BAJ = ∠BAK = 90°), completing square BAKL without needing extensions."
      : "C lies outside segment AB, so dashed red extensions are needed, yet the mirror symmetry across the perpendicular at A still keeps J on line AK with ∠BAJ = ∠BAK = 90°.",
  };
}

/** Verify the mirror-symmetry proof across the perpendicular to AB at A. */
function symmetryCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      reason: g.reason,
      note: reasonNote(g.reason),
    };
  }
  const eahErrorDeg = Math.abs(g.angles.EAH - 180);
  const dhMirrorXError = Math.abs((g.D.x + g.H.x) / 2 - g.A.x);
  const dhMirrorYError = Math.abs(g.D.y - g.H.y);
  const giMirrorXError = Math.abs((g.G.x + g.I.x) / 2 - g.A.x);
  const giMirrorYError = Math.abs(g.G.y - g.I.y);
  const jPerpXError = Math.abs(g.J.x - g.A.x);
  const bajErrorDeg = Math.abs(g.angles.BAJ - 90);
  const dajVsHajErrorDeg = Math.abs(g.angles.DAJ - g.angles.HAJ);

  // Exact signed height of J above A: (R * sqrt(3) / 2) / cos(60° - ∠BAD).
  const signedHeightAboveA = g.A.y - g.J.y;
  const formulaHeightAboveA = (g.radius * Math.sqrt(3) / 2) / Math.cos(((60 - g.angles.BAD) * Math.PI) / 180);
  const heightFormulaError = Math.abs(signedHeightAboveA - formulaHeightAboveA);

  const symmetryHolds =
    eahErrorDeg < TOLERANCE &&
    dhMirrorXError < TOLERANCE &&
    dhMirrorYError < TOLERANCE &&
    giMirrorXError < TOLERANCE &&
    giMirrorYError < TOLERANCE &&
    jPerpXError < TOLERANCE &&
    bajErrorDeg < TOLERANCE &&
    dajVsHajErrorDeg < TOLERANCE &&
    heightFormulaError < TOLERANCE;

  return {
    found: true,
    onSegmentAB: g.onSegmentAB,
    jOnSegments: g.jOnSegments,
    anglesDeg: {
      CAD: r6(g.angles.CAD),
      CAE: r6(g.angles.CAE),
      BAD: r6(g.angles.BAD),
      BAH: r6(g.angles.BAH),
      EAH: r6(g.angles.EAH),
      DAJ: r6(g.angles.DAJ),
      HAJ: r6(g.angles.HAJ),
      BAJ: r6(g.angles.BAJ),
      BAK: r6(g.angles.BAK),
      BAI: r6(g.angles.BAI),
    },
    mirrorErrors: {
      EAHvs180Deg: r6(eahErrorDeg),
      DHMidpointX: r6(dhMirrorXError),
      DHEqualY: r6(dhMirrorYError),
      GIMidpointX: r6(giMirrorXError),
      GIEqualY: r6(giMirrorYError),
      JOnPerpX: r6(jPerpXError),
      BAJvs90Deg: r6(bajErrorDeg),
      DAJvsHAJDeg: r6(dajVsHajErrorDeg),
    },
    heightOfJAboveA: {
      measured: r6(signedHeightAboveA),
      formula: r6(formulaHeightAboveA),
      error: r6(heightFormulaError),
      ratioToR: r6(signedHeightAboveA / g.radius),
    },
    symmetryHolds,
    tolerance: TOLERANCE,
    note:
      "Three 60° equilateral triangles AEF, AFG, AGH make E–A–H a straight line (180°), so D and H — and likewise G and I — are mirror images across the perpendicular to AB at A. Thus GH and DI meet at J on that perpendicular with ∠BAJ = 90° (note that ∠BAI is not 90°; the original cut-the-knot text had a typo writing BAI for BAJ).",
  };
}

/** Verify all 16 toothpicks have length R, the four equilateral triangles are exact, and BAKL is a square. */
function toothpicksCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      reason: g.reason,
      note: reasonNote(g.reason),
    };
  }
  const R = g.radius;
  const lengths = g.toothpicks.map(([p, q]) => {
    const len = dist(g.points[p], g.points[q]);
    return {
      segment: `${p}${q}`,
      length: r6(len),
      error: r6(Math.abs(len - R)),
    };
  });
  const maxLengthError = Math.max(...lengths.map((l) => l.error));
  const allEqualLength = maxLengthError < TOLERANCE;

  const squareSides = [
    dist(g.B, g.A),
    dist(g.A, g.K),
    dist(g.K, g.L),
    dist(g.L, g.B),
  ];
  const squareSideError = Math.max(...squareSides.map((d) => Math.abs(d - R)));
  const diagAL = dist(g.A, g.L);
  const diagBK = dist(g.B, g.K);
  const diagExpected = R * Math.SQRT2;
  const squareDiagError = Math.max(Math.abs(diagAL - diagExpected), Math.abs(diagBK - diagExpected));
  const baklIsSquare =
    squareSideError < TOLERANCE &&
    squareDiagError < TOLERANCE &&
    Math.abs(g.angles.BAK - 90) < TOLERANCE;

  return {
    found: true,
    radius: R,
    toothpickCount: g.toothpicks.length,
    hintTickCount: g.hintTicks.length,
    hintShown: s.showHint,
    maxLengthError: r6(maxLengthError),
    allEqualLength,
    squareBAKL: {
      side: R,
      maxSideError: r6(squareSideError),
      diagonals: { AL: r6(diagAL), BK: r6(diagBK), expected: r6(diagExpected) },
      maxDiagError: r6(squareDiagError),
      angleBAKDeg: r6(g.angles.BAK),
      isSquare: baklIsSquare,
    },
    lengths,
    tolerance: TOLERANCE,
    note:
      "Every one of the 16 toothpicks has length R = 120: the starting toothpick AB, the 12 construction toothpicks forming isosceles triangles ACD, ACE and equilateral triangles AEF, AFG, AGH, ADI, and the three remaining sides AK, KL, LB of square BAKL.",
  };
}

/** Inspect key regimes and degenerate positions of C along line AB. */
function specialPositions(C: Core, args: Json) {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    throw new Error(`unknown argument "${k}"`);
  }
  const cases: { name: string; coefC: number; description: string }[] = [
    { name: "opening", coefC: C.DEFAULT_COEF_C, description: "Default opening position (30% along AB)." },
    { name: "midpoint", coefC: 0.5, description: "Midpoint of AB (50% along AB)." },
    { name: "atA", coefC: 1, description: "C coincides with A: circles around A and C overlap." },
    { name: "atB", coefC: 0, description: "C coincides with B: α = 60° merges G with D and I with H." },
    { name: "pastB", coefC: -0.5, description: "C past B (150% of AB): valid, needs extension on AB." },
    { name: "tooFarRight", coefC: -1, description: "C at distance 2R from A: circles cannot intersect in two points." },
    { name: "leftOfA", coefC: 1.5, description: "C left of A (-50% of AB): valid, J rises above K." },
    { name: "parallelOffBoard", coefC: 1 + Math.sqrt(3), description: "Off-board left at ∠BAD = 150°: lines GH and DI are parallel." },
  ];

  const base = C.start();
  const results = cases.map((c) => {
    const g = C.compute(C.withCoef(base, c.coefC));
    return {
      name: c.name,
      coefC: r6(c.coefC),
      x: r6(g.C.x),
      distCA: r6(g.distCA),
      valid: g.valid,
      reason: g.reason,
      onSegmentAB: g.valid ? g.onSegmentAB : g.C.x > g.A.x && g.C.x < g.B.x,
      jOnSegments: g.valid ? g.jOnSegments : false,
      angleBAJDeg: g.valid ? r6(g.angles.BAJ) : null,
      heightOfJAboveA: g.valid ? r6(g.A.y - g.J.y) : null,
      description: c.description,
    };
  });

  return {
    radius: C.RADIUS,
    boardXRange: [C.APPLET.margin, C.APPLET.width - C.APPLET.margin],
    cases: results,
    note:
      "C must stay distinct from A and B and strictly within 2R of A (and not at the off-board parallel angle ∠BAD = 150°). For every C strictly between A and B, J lands strictly on toothpicks GH, DI, and AK at height (R√3 / 2) / cos(60° − α) ∈ (0.866R, R) above A.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place marked point C on line AB and compute all points A..L, key angles, extensions, and validity. Pass coefC (in -2..4, where 1 is A, 0 is B, and 0.7 is the opening position) OR x (in 10..390 on the 400 x 300 board), plus optional showNames and showHint booleans. Anything omitted is as the page opens.",
      args: '{ "coefC": 0.5, "showHint": true }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    symmetry_check: {
      describe:
        "Verify the mirror-symmetry proof across the perpendicular to AB at A: E–A–H is straight (180°), (D, H) and (G, I) are mirror pairs across x = A.x, J lies on that perpendicular with ∠BAJ = 90°, and AJ matches (R√3 / 2) / cos(60° − ∠BAD). Accepts the same coefC/x and show flags as picture.",
      args: '{ "coefC": 0.7 }',
      run: (args) => {
        const C = core();
        return symmetryCheck(C, stateFromArgs(C, args));
      },
    },
    toothpicks_check: {
      describe:
        "Verify that all 16 toothpicks have equal length R = 120 and that BAKL is a true square with right angle ∠BAK = 90° and diagonals R√2. Accepts the same coefC/x and show flags as picture.",
      args: '{ "showHint": true }',
      run: (args) => {
        const C = core();
        return toothpicksCheck(C, stateFromArgs(C, args));
      },
    },
    special_positions: {
      describe:
        "Inspect the key regimes and degenerate positions of C along line AB: opening, midpoint, C = A, C = B, C past B, C at 2R from A, C left of A, and the off-board parallel case at ∠BAD = 150°.",
      args: "{}",
      run: (args) => specialPositions(core(), args),
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Toothpick Construction state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Toothpick Construction position");
  const opening = C.start();
  const openingPicture =
    Math.abs(s.coefC - opening.coefC) < 1e-12 &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    symmetryCheck: symmetryCheck(C, s),
    toothpicksCheck: toothpicksCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved position of C is rebuilt with the same core the page draws with; if C coincides with A or B or moves at least 2R from A, the construction is hidden and the checks report why.",
  };
}
