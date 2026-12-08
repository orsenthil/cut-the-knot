/*
 * run_game_logic actions and saved-position reader for Three Orthogonal Circles.
 *
 * The real core is three-orthogonal-circles/three-orthogonal-circles-core.js
 * (global ThreeOrthogonalCirclesCore), copied into src/generated/cores/ at
 * build time. Every number reported here comes from it, in board units of the
 * page's 400 x 300 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction: given triangle ABC, three concurrent lines L_A, L_B, L_C
 * (from one of five families) and a rotation angle phi in [5 deg, 180 deg],
 * start at A' on L_A, rotate B-A' by phi around B to meet L_C at C', rotate
 * A-C' by phi around A to meet L_B at B', and rotate C-B' by phi around C to
 * meet L_A at A''. A second pass yields C'', B'', A'''. When A' = A'' on
 * perpendicular bisectors at phi = 90 deg, A', B', C' are the centres of three
 * pairwise orthogonal circles through (B, C), (C, A), and (A, B).
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { p: Pt; q: Pt };
type Circle = { center: Pt; radius: number };
type Mode = "perp" | "angle" | "median" | "symmedian" | "altitude";
type Flags = {
  showNames: boolean;
  showExtra: boolean;
  showOutline: boolean;
};
type State = {
  V: Pt[];
  mode: Mode;
  angleDeg: number;
  coefA: number;
} & Flags;
type Computed = {
  valid: boolean;
  lines: Line[] | null;
  coefA?: number;
  snapped?: boolean;
  Ap?: Pt;
  Bp?: Pt | null;
  Cp?: Pt | null;
  Aq?: Pt | null;
  Bq?: Pt | null;
  Cq?: Pt | null;
  AA?: Pt | null;
  gap?: number | null;
  involutionErr?: number | null;
  finished: boolean;
  extraEnabled: boolean;
  perspector?: Pt | null;
  circles?: Circle[] | null;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  MARGIN: number;
  MIN_ANGLE: number;
  MAX_ANGLE: number;
  DEFAULT_ANGLE: number;
  DEFAULT_COEF_A: number;
  SNAP_DIST: number;
  FINISH_DIST: number;
  MODES: readonly Mode[];
  MODE_LABELS: Record<Mode, string>;
  distance(p: Pt, q: Pt): number;
  foot(p: Pt, a: Pt, b: Pt): Pt | null;
  angleDeg(v: Pt, p: Pt, q: Pt): number;
  solveFixedPoints(V: Pt[], mode: Mode, deg: number): number[];
  start(): State;
  withVertex(state: State, name: string, pt: Pt): State;
  withAp(state: State, pt: Pt): State;
  withMode(state: State, mode: Mode): State;
  withAngle(state: State, deg: number): State;
  withFlag(state: State, flag: keyof Flags, value: boolean): State;
  compute(state: State): Computed;
};

const CORNERS = ["A", "B", "C"] as const;
const FLAGS = ["showNames", "showExtra", "showOutline"] as const;
const ARG_KEYS = ["A", "B", "C", "mode", "angleDeg", "coefA", "Ap", ...FLAGS] as const;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeOrthogonalCirclesCore: Core }>)["three-orthogonal-circles"]
    .ThreeOrthogonalCirclesCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null | undefined): Pt | null => (p == null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle | null | undefined): { center: Pt | null; radius: number } | null =>
  (c == null ? null : { center: pt(c.center), radius: r6(c.radius) });

/** Points on the page's 400 x 300 board must stay inside the 12-unit margin. */
function readPoint(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object {x,y}`);
  const keys = Object.keys(value);
  if (keys.length !== 2 || !keys.includes("x") || !keys.includes("y")) {
    throw new Error(`${label} must have exactly the fields x and y`);
  }
  const { x, y } = value;
  const minX = C.MARGIN;
  const maxX = C.WIDTH - C.MARGIN;
  const minY = C.MARGIN;
  const maxY = C.HEIGHT - C.MARGIN;
  if (
    typeof x !== "number" || typeof y !== "number" ||
    !Number.isFinite(x) || !Number.isFinite(y) ||
    x < minX || x > maxX || y < minY || y > maxY
  ) {
    throw new Error(`${label} must be {x,y} with x in ${minX}..${maxX} and y in ${minY}..${maxY}`);
  }
  return { x, y };
}

function readMode(C: Core, value: unknown, label: string): Mode {
  if (typeof value !== "string" || !(C.MODES as readonly string[]).includes(value)) {
    throw new Error(`${label} must be one of ${C.MODES.join(", ")}`);
  }
  return value as Mode;
}

function readAngle(C: Core, value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < C.MIN_ANGLE || value > C.MAX_ANGLE) {
    throw new Error(`${label} must be an integer in ${C.MIN_ANGLE}..${C.MAX_ANGLE}`);
  }
  return value;
}

function readCoefA(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number`);
  }
  return value;
}

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

/** Rebuild the page's saved state through the core's own updaters, preserving coefA. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["V", "mode", "angleDeg", "coefA", ...FLAGS], label);
  if (!Array.isArray(source.V) || source.V.length !== 3) {
    throw new Error(`${label} V must be an array of three points`);
  }
  let s = C.start();
  for (let i = 0; i < 3; i++) {
    s = C.withVertex(s, CORNERS[i], readPoint(C, source.V[i], `${label} V[${i}]`));
  }
  s = C.withMode(s, readMode(C, source.mode, `${label} mode`));
  s = C.withAngle(s, readAngle(C, source.angleDeg, `${label} angleDeg`));
  const coefA = readCoefA(source.coefA, `${label} coefA`);
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return { ...s, coefA };
}

/** Tool arguments start from the opening triangle; any vertex, mode, angle, coefA/Ap or flag may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(ARG_KEYS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  if ("coefA" in args && "Ap" in args) {
    throw new Error('pass either "coefA" or "Ap", not both');
  }
  let s = C.start();
  for (const name of CORNERS) {
    if (name in args) s = C.withVertex(s, name, readPoint(C, args[name], `argument "${name}"`));
  }
  if ("mode" in args) s = C.withMode(s, readMode(C, args.mode, 'argument "mode"'));
  if ("angleDeg" in args) s = C.withAngle(s, readAngle(C, args.angleDeg, 'argument "angleDeg"'));
  if ("coefA" in args) s = { ...s, coefA: readCoefA(args.coefA, 'argument "coefA"') };
  if ("Ap" in args) s = C.withAp(s, readPoint(C, args.Ap, 'argument "Ap"'));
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
    showExtra: s.showExtra,
    showOutline: s.showOutline,
  };
}

/** The whole picture from one compute(); null fields mean a ray was parallel or the triangle collapsed. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const corners = { A: pt(s.V[0]), B: pt(s.V[1]), C: pt(s.V[2]) };
  if (!g.valid) {
    return {
      valid: false,
      corners,
      mode: s.mode,
      modeLabel: C.MODE_LABELS[s.mode],
      angleDeg: s.angleDeg,
      coefA: r6(s.coefA),
      snapped: false,
      pass1: null,
      pass2: null,
      gap: null,
      involutionErr: null,
      finished: false,
      extraEnabled: false,
      perspector: null,
      circles: null,
      shown: shownFlags(s),
      note: "The triangle ABC is degenerate (collinear vertices), so the three concurrent lines cannot be built.",
    };
  }
  return {
    valid: true,
    corners,
    mode: s.mode,
    modeLabel: C.MODE_LABELS[s.mode],
    angleDeg: s.angleDeg,
    coefA: r6(g.coefA ?? s.coefA),
    snapped: Boolean(g.snapped),
    pass1: {
      Ap: pt(g.Ap),
      Cp: pt(g.Cp),
      Bp: pt(g.Bp),
      Aq: pt(g.Aq),
    },
    pass2: {
      Aq: pt(g.Aq),
      Cq: pt(g.Cq),
      Bq: pt(g.Bq),
      AA: pt(g.AA),
    },
    gap: g.gap == null ? null : r6(g.gap),
    involutionErr: g.involutionErr == null ? null : r6(g.involutionErr),
    finished: g.finished,
    extraEnabled: g.extraEnabled,
    perspector: pt(g.perspector),
    circles: g.circles ? g.circles.map(circle) : null,
    shown: shownFlags(s),
    note:
      "Pass 1 traces A' -> C' -> B' -> A'' by rotating by angleDeg around B, A, C; pass 2 repeats from A'' to A'''. When gap < 1, A' meets A'' and the loop closes.",
  };
}

/** Exact fixed points of the Mobius map A' -> A'' on L_A from the core's solver. */
function fixedPointsReport(C: Core, s: State) {
  const g0 = C.compute(s);
  if (!g0.valid) {
    return {
      valid: false,
      mode: s.mode,
      modeLabel: C.MODE_LABELS[s.mode],
      angleDeg: s.angleDeg,
      count: 0,
      solutions: [],
      note: "The triangle ABC is degenerate, so there are no fixed points to solve.",
    };
  }
  const ts = C.solveFixedPoints(s.V, s.mode, s.angleDeg);
  const solutions = ts.map((t) => {
    const g = C.compute({ ...s, coefA: t });
    return {
      coefA: r6(t),
      Ap: pt(g.Ap),
      Bp: pt(g.Bp),
      Cp: pt(g.Cp),
      gap: g.gap == null ? null : r6(g.gap),
      finished: g.finished,
      perspector: pt(g.perspector),
      circles: g.circles ? g.circles.map(circle) : null,
    };
  });
  return {
    valid: true,
    mode: s.mode,
    modeLabel: C.MODE_LABELS[s.mode],
    angleDeg: s.angleDeg,
    count: solutions.length,
    solutions,
    note:
      "The map A' -> A'' along L_A is a Mobius transformation, so it has at most two real fixed points where A' = A''.",
  };
}

/** Check whether the six-step loop is an involution (A''' = A') and measure the three rotation angles. */
function involutionCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.Ap || !g.Cp || !g.Bp || !g.Aq) {
    return {
      found: false,
      note: "The triangle is degenerate or a rotated ray is parallel to its target line.",
    };
  }
  const [A, B, Cpt] = s.V;
  const invErr = g.involutionErr ?? null;
  const tolerance = 1e-6;
  return {
    found: true,
    mode: s.mode,
    angleDeg: s.angleDeg,
    coefA: r6(g.coefA ?? s.coefA),
    gap: g.gap == null ? null : r6(g.gap),
    involutionErr: invErr === null ? null : r6(invErr),
    isInvolution: invErr !== null && invErr < tolerance,
    pass1AnglesDeg: {
      atB: r6(C.angleDeg(B, g.Ap, g.Cp)),
      atA: r6(C.angleDeg(A, g.Cp, g.Bp)),
      atC: r6(C.angleDeg(Cpt, g.Bp, g.Aq)),
    },
    note:
      "For perpendicular bisectors at any angle (and for angle bisectors or altitudes at 90 degrees), the map A' -> A'' is an involution, so A''' lands right back on A'.",
  };
}

/** Check the three circles through (B,C), (C,A), (A,B), their meeting angles, and AA'/BB'/CC' concurrence. */
function circlesCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return { found: false, note: "The triangle ABC is degenerate." };
  }
  if (s.mode !== "perp") {
    return {
      found: false,
      note: `Circles through pairs of vertices are only defined for perpendicular bisectors (current mode: ${s.mode}).`,
    };
  }
  if (!g.finished || !g.circles || !g.Ap || !g.Bp || !g.Cp) {
    return {
      found: false,
      finished: false,
      gap: g.gap == null ? null : r6(g.gap),
      note: "A' has not yet met A'' (gap >= 1), so the three circles are not drawn.",
    };
  }
  const [A, B, Cpt] = s.V;
  const Ap = g.Ap;
  const Bp = g.Bp;
  const Cp = g.Cp;
  const radiusMismatch = {
    circleBC: r6(Math.abs(C.distance(Ap, B) - C.distance(Ap, Cpt))),
    circleCA: r6(Math.abs(C.distance(Bp, Cpt) - C.distance(Bp, A))),
    circleAB: r6(Math.abs(C.distance(Cp, A) - C.distance(Cp, B))),
  };
  const meetingAnglesDeg = {
    atC_between_BC_and_CA: r6(C.angleDeg(Cpt, Ap, Bp)),
    atA_between_CA_and_AB: r6(C.angleDeg(A, Bp, Cp)),
    atB_between_AB_and_BC: r6(C.angleDeg(B, Cp, Ap)),
  };
  const target = Math.min(s.angleDeg, 180 - s.angleDeg);
  const angleErr = Math.max(
    Math.abs(Math.min(meetingAnglesDeg.atC_between_BC_and_CA, 180 - meetingAnglesDeg.atC_between_BC_and_CA) - target),
    Math.abs(Math.min(meetingAnglesDeg.atA_between_CA_and_AB, 180 - meetingAnglesDeg.atA_between_CA_and_AB) - target),
    Math.abs(Math.min(meetingAnglesDeg.atB_between_AB_and_BC, 180 - meetingAnglesDeg.atB_between_AB_and_BC) - target),
  );
  const perspector = g.perspector ?? null;
  let ccOffset: number | null = null;
  if (perspector) {
    const f = C.foot(perspector, Cpt, Cp);
    ccOffset = f ? r6(C.distance(perspector, f)) : null;
  }
  return {
    found: true,
    finished: true,
    angleDeg: s.angleDeg,
    circles: g.circles.map(circle),
    radiusMismatch,
    meetingAnglesDeg,
    maxAngleErrDeg: r6(angleErr),
    orthogonal: s.angleDeg === 90 && angleErr < 1e-3,
    perspector: pt(perspector),
    perspectorOffsetFromCCp: ccOffset,
    linesConcurrent: ccOffset !== null && ccOffset < 1e-3,
    note:
      "At a fixed point on perpendicular bisectors, the circles centred at A', B', C' pass through (B,C), (C,A), (A,B), meet at angleDeg (90 degrees means pairwise orthogonal), and AA', BB', CC' concur at the perspector.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build Three Orthogonal Circles on the page's 400 by 300 board (y down) and report the pass-1 points (A', C', B', A''), pass-2 points (C'', B'', A'''), gap, involution error, perspector and circles. Accepts optional A, B, C ({x,y} inside 12..388 x 12..288), mode (perp|angle|median|symmedian|altitude), angleDeg (5..180), coefA or Ap ({x,y}), and showNames/showExtra/showOutline booleans.",
      args: '{ "mode": "perp", "angleDeg": 90 }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    fixed_points: {
      describe:
        "Solve the Mobius transformation A' -> A'' along L_A for its exact fixed points (where A' = A'') and report each solution's centres, perspector and circles. Accepts the same A, B, C, mode and angleDeg arguments as picture.",
      args: '{ "mode": "perp", "angleDeg": 90 }',
      run: (args) => {
        const C = core();
        return fixedPointsReport(C, stateFromArgs(C, args));
      },
    },
    involution_check: {
      describe:
        "Trace two passes A' -> A'' -> A''' with the real core, measure the involution error d(A', A'''), and check the three rotation angles around B, A, C. Accepts the same arguments as picture.",
      args: '{ "mode": "perp", "angleDeg": 60 }',
      run: (args) => {
        const C = core();
        return involutionCheck(C, stateFromArgs(C, args));
      },
    },
    circles_check: {
      describe:
        "For perpendicular bisectors at a fixed point (finished state), verify the three circles through (B,C), (C,A), (A,B), measure their pairwise meeting angles, and check that AA', BB', CC' concur at the perspector. Accepts the same arguments as picture.",
      args: '{ "mode": "perp", "angleDeg": 90, "coefA": 1.0147109268920176 }',
      run: (args) => {
        const C = core();
        return circlesCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Orthogonal Circles state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Orthogonal Circles position");
  const opening = C.start();
  const openingPicture =
    CORNERS.every((_, i) => s.V[i].x === opening.V[i].x && s.V[i].y === opening.V[i].y) &&
    s.mode === opening.mode &&
    s.angleDeg === opening.angleDeg &&
    s.coefA === opening.coefA &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    fixedPoints: fixedPointsReport(C, s),
    involutionCheck: involutionCheck(C, s),
    circlesCheck: circlesCheck(C, s),
    note:
      "A geometry exploration with no win or loss. Sliding A' along L_A until A' meets A'' closes the six-step rotation loop; on perpendicular bisectors at 90 degrees, A', B', C' are the centres of three pairwise orthogonal circles through pairs of A, B, C.",
  };
}
