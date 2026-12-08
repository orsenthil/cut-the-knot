/*
 * run_game_logic actions and saved-position reader for Three Concurrent
 * Perpendiculars ("Simson Line in Disguise").
 *
 * The real core is three-concurrent-perpendiculars/three-concurrent-perpendiculars-core.js
 * (global ThreeConcurrentPerpendicularsCore), copied into src/generated/cores/
 * at build time. Every number reported here comes from it, in board units of
 * the page's 600 x 550 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction: given triangle ABC and a point D, erect three
 * perpendiculars at D: DE perp DA meeting line BC at E, DF perp DB meeting
 * line CA at F, and DG perp DC meeting line AB at G. The three points E, F, G
 * are always collinear. The circumcircles C(DFG), C(DGE), C(DEF) have centers
 * A', B', C'; D lies on the circumcircle of A'B'C', making the midpoints
 * Em, Fm, Gm of DE, DF, DG the Simson line of D for triangle A'B'C'. By
 * Maxwell's theorem, the cevians of A'B'C' parallel to the sides of ABC meet
 * at a point D' that also lies on line EFG.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Flags = {
  showNames: boolean;
  showPremise: boolean;
  showStatement: boolean;
  showHint: boolean;
};
type State = { A: Pt; B: Pt; C: Pt; D: Pt } & Flags;
type Facts = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  E: Pt | null; F: Pt | null; G: Pt | null;
  Em: Pt | null; Fm: Pt | null; Gm: Pt | null;
  circleA: Circle | null; circleB: Circle | null; circleC: Circle | null;
  Ap: Pt | null; Bp: Pt | null; Cp: Pt | null;
  AA: Pt | null; BB: Pt | null; CC: Pt | null;
  outerCircle: Circle | null;
  Dp: Pt | null;
  efgSpan: [Pt, Pt] | null;
  midLine: [Pt, Pt] | null;
  degenerate: boolean;
};
type Core = {
  APPLET: { width: number; height: number; hitRadius: number; margin: number };
  start(): State;
  withPoint(state: State, name: string, p: Pt): State;
  withFlag(state: State, flag: string, on: boolean): State;
  compute(state: State): Facts;
  foot(p: Pt, q: Pt, r: Pt): Pt | null;
  pointLineDistance(p: Pt, a: Pt, b: Pt): number | null;
  distance(a: Pt, b: Pt): number;
};

const POINTS = ["A", "B", "C", "D"] as const;
const FLAGS = ["showNames", "showPremise", "showStatement", "showHint"] as const;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeConcurrentPerpendicularsCore: Core }>)[
    "three-concurrent-perpendiculars"
  ].ThreeConcurrentPerpendicularsCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle | null): { center: Pt | null; radius: number } | null =>
  (c === null ? null : { center: pt(c.center), radius: r6(c.radius) });
const span = (s: [Pt, Pt] | null): { from: Pt | null; to: Pt | null } | null =>
  (s === null ? null : { from: pt(s[0]), to: pt(s[1]) });

/** The page only lets a handle land inside its canvas, with the core's 6-unit margin. */
function point(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object {x,y}`);
  const keys = Object.keys(value);
  if (keys.length !== 2 || !keys.includes("x") || !keys.includes("y")) {
    throw new Error(`${label} must have exactly the fields x and y`);
  }
  const { x, y } = value;
  const { margin, width, height } = C.APPLET;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      x < margin || x > width - margin || y < margin || y > height - margin) {
    throw new Error(`${label} must be {x,y} with x in ${margin}..${width - margin} and y in ${margin}..${height - margin}`);
  }
  return { x, y };
}

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

/** Rebuild the page's state with the core's own withPoint/withFlag. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, [...POINTS, ...FLAGS], label);
  let s = C.start();
  for (const name of POINTS) {
    s = C.withPoint(s, name, point(C, source[name], `${label} ${name}`));
  }
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening picture; any of A, B, C, D and the flags may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(POINTS as readonly string[]).includes(k) && !(FLAGS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  let s = C.start();
  for (const name of POINTS) {
    if (name in args) s = C.withPoint(s, name, point(C, args[name], `argument "${name}"`));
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
    showPremise: s.showPremise,
    showStatement: s.showStatement,
    showHint: s.showHint,
  };
}

/** Normalized dot product |cos(angle(p-D, q-D))|; 0 when perpendicular or coincident. */
function perpCosineError(C: Core, d: Pt, p: Pt, q: Pt): number {
  const dp = C.distance(d, p);
  const dq = C.distance(d, q);
  if (dp === 0 || dq === 0) return 0;
  const dot = (p.x - d.x) * (q.x - d.x) + (p.y - d.y) * (q.y - d.y);
  return Math.abs(dot) / (dp * dq);
}

/** The whole picture from one compute(); null means the applet drew nothing there. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    points: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
    intersections: { E: pt(g.E), F: pt(g.F), G: pt(g.G) },
    midpoints: { Em: pt(g.Em), Fm: pt(g.Fm), Gm: pt(g.Gm) },
    circumcircles: {
      circleA: circle(g.circleA),
      circleB: circle(g.circleB),
      circleC: circle(g.circleC),
    },
    centers: { Aprime: pt(g.Ap), Bprime: pt(g.Bp), Cprime: pt(g.Cp) },
    outerCircle: circle(g.outerCircle),
    maxwellPoint: pt(g.Dp),
    efgSpan: span(g.efgSpan),
    simsonSpan: span(g.midLine),
    degenerate: g.degenerate,
    shown: shownFlags(s),
    note:
      "At D, DE is perpendicular to DA (meeting BC at E), DF to DB (meeting CA at F) and DG to DC (meeting AB at G). A', B', C' are the centers of circles DFG, DGE, DEF; Em, Fm, Gm are the midpoints of DE, DF, DG; D' is the Maxwell point.",
  };
}

/** Right angles at D, side incidence, and collinearity of E, F, G. */
function collinearityCheck(C: Core, s: State) {
  const g = C.compute(s);
  const { A, B, C: Cc, D, E, F, G, efgSpan } = g;
  if (g.degenerate || !E || !F || !G || !efgSpan) {
    return {
      found: false,
      degenerate: g.degenerate,
      note: g.degenerate
        ? "A, B and C are collinear, so there is no triangle to erect perpendiculars on."
        : "At least one perpendicular is parallel to its opposite side, sending that intersection off to infinity.",
    };
  }
  const cosA = perpCosineError(C, D, A, E);
  const cosB = perpCosineError(C, D, B, F);
  const cosC = perpCosineError(C, D, Cc, G);
  const onBC = C.pointLineDistance(E, B, Cc);
  const onCA = C.pointLineDistance(F, Cc, A);
  const onAB = C.pointLineDistance(G, A, B);
  const offE = C.pointLineDistance(E, efgSpan[0], efgSpan[1]);
  const offF = C.pointLineDistance(F, efgSpan[0], efgSpan[1]);
  const offG = C.pointLineDistance(G, efgSpan[0], efgSpan[1]);
  if (onBC === null || onCA === null || onAB === null || offE === null || offF === null || offG === null) {
    return { found: false, degenerate: g.degenerate, note: "A line collapsed, so distances could not be measured." };
  }
  const spanLen = C.distance(efgSpan[0], efgSpan[1]);
  const tolerance = 1e-6 * Math.max(1, spanLen);
  const maxOffset = Math.max(offE, offF, offG);
  const rightAnglesHold = Math.max(cosA, cosB, cosC) < 1e-9;
  const onSidesHold = Math.max(onBC, onCA, onAB) < tolerance;
  const collinear = maxOffset < tolerance;
  return {
    found: true,
    intersections: { E: pt(E), F: pt(F), G: pt(G) },
    efgSpan: span(efgSpan),
    rightAngleCosineErrors: { DAE: r6(cosA), DBF: r6(cosB), DCG: r6(cosC) },
    sideIncidenceErrors: { EonBC: r6(onBC), FonCA: r6(onCA), GonAB: r6(onAB) },
    offsetsFromEFGLine: { E: r6(offE), F: r6(offF), G: r6(offG) },
    maxOffsetFromEFG: r6(maxOffset),
    tolerance: r6(tolerance),
    rightAnglesHold,
    onSidesHold,
    collinear,
    holds: rightAnglesHold && onSidesHold && collinear,
    note:
      "The core intersects each perpendicular at D with the opposite side of ABC; this check verifies the three right angles, side incidence, and that E, F, G lie on one straight line.",
  };
}

/** D lies on circle A'B'C', and Em, Fm, Gm are its Simson line for triangle A'B'C'. */
function simsonCheck(C: Core, s: State) {
  const g = C.compute(s);
  const { D, Ap, Bp, Cp, Em, Fm, Gm, outerCircle, midLine } = g;
  if (g.degenerate || !Ap || !Bp || !Cp || !Em || !Fm || !Gm || !outerCircle || !midLine) {
    return {
      found: false,
      note: "The circumcircle triangle A'B'C' or its outer circle could not be constructed for this configuration.",
    };
  }
  const fEm = C.foot(D, Bp, Cp);
  const fFm = C.foot(D, Cp, Ap);
  const fGm = C.foot(D, Ap, Bp);
  if (!fEm || !fFm || !fGm) {
    return { found: false, note: "Two centers among A', B', C' coincided, so a side of A'B'C' collapsed." };
  }
  const dToOuterCenter = C.distance(outerCircle.center, D);
  const dCircleError = Math.abs(dToOuterCenter - outerCircle.radius);
  const errEm = C.distance(Em, fEm);
  const errFm = C.distance(Fm, fFm);
  const errGm = C.distance(Gm, fGm);
  const offEm = C.pointLineDistance(Em, midLine[0], midLine[1]);
  const offFm = C.pointLineDistance(Fm, midLine[0], midLine[1]);
  const offGm = C.pointLineDistance(Gm, midLine[0], midLine[1]);
  if (offEm === null || offFm === null || offGm === null) {
    return { found: false, note: "The midpoints Em, Fm, Gm collapsed to one point." };
  }
  const simsonLineError = Math.max(offEm, offFm, offGm);
  const scale = Math.max(1, outerCircle.radius, C.distance(midLine[0], midLine[1]));
  const tolerance = 1e-6 * scale;
  const dOnOuterCircle = dCircleError < tolerance;
  const midpointsAreFeet = Math.max(errEm, errFm, errGm) < tolerance;
  const simsonCollinear = simsonLineError < tolerance;
  return {
    found: true,
    outerCircle: circle(outerCircle),
    distanceFromOuterCenterToD: r6(dToOuterCenter),
    dCircleError: r6(dCircleError),
    footErrors: { Em: r6(errEm), Fm: r6(errFm), Gm: r6(errGm) },
    simsonLineError: r6(simsonLineError),
    tolerance: r6(tolerance),
    dOnOuterCircle,
    midpointsAreFeet,
    simsonCollinear,
    holds: dOnOuterCircle && midpointsAreFeet && simsonCollinear,
    note:
      "The radical axes B'C', C'A', A'B' are the perpendicular bisectors of DE, DF, DG, so Em, Fm, Gm are the feet of D on the sides of A'B'C'. Because D lies on the circumcircle of A'B'C', those feet form its Simson line, and E, F, G is its dilation by 2 from D.",
  };
}

/** Maxwell's theorem: cevians of A'B'C' parallel to BC, CA, AB meet at D' on line EFG. */
function maxwellCheck(C: Core, s: State) {
  const g = C.compute(s);
  const { A, B, C: Cc, Ap, Bp, Cp, Dp, efgSpan } = g;
  if (g.degenerate || !Ap || !Bp || !Cp || !Dp || !efgSpan) {
    return {
      found: false,
      note: "The Maxwell point D' or line EFG is undefined for this configuration.",
    };
  }
  const offA = C.pointLineDistance(Dp, Ap, { x: Ap.x + (Cc.x - B.x), y: Ap.y + (Cc.y - B.y) });
  const offB = C.pointLineDistance(Dp, Bp, { x: Bp.x + (A.x - Cc.x), y: Bp.y + (A.y - Cc.y) });
  const offC = C.pointLineDistance(Dp, Cp, { x: Cp.x + (B.x - A.x), y: Cp.y + (B.y - A.y) });
  const offEFG = C.pointLineDistance(Dp, efgSpan[0], efgSpan[1]);
  if (offA === null || offB === null || offC === null || offEFG === null) {
    return { found: false, note: "A cevian or line EFG collapsed." };
  }
  const scale = Math.max(
    1,
    C.distance(efgSpan[0], efgSpan[1]),
    C.distance(Ap, Dp),
    C.distance(Bp, Dp),
    C.distance(Cp, Dp),
  );
  const tolerance = 1e-6 * scale;
  const ceviansConcurrent = Math.max(offA, offB, offC) < tolerance;
  const onEFGLine = offEFG < tolerance;
  return {
    found: true,
    maxwellPoint: pt(Dp),
    cevianOffsets: {
      fromAprimeParallelBC: r6(offA),
      fromBprimeParallelCA: r6(offB),
      fromCprimeParallelAB: r6(offC),
    },
    offsetFromEFGLine: r6(offEFG),
    tolerance: r6(tolerance),
    ceviansConcurrent,
    onEFGLine,
    holds: ceviansConcurrent && onEFGLine,
    note:
      "The core intersects the lines through A' parallel to BC and C' parallel to AB at D'; this check verifies that the third line through B' parallel to CA also passes through D' and that D' lies on line EFG.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build Three Concurrent Perpendiculars on the page's 600 by 550 board (y down) and report E, F, G, their midpoints Em, Fm, Gm, the three circumcircles and their centers A', B', C', the outer circumcircle, and the Maxwell point D'. A, B, C, D are {x,y} points inside the board; the four show flags are booleans. Anything omitted is as the page opens.",
      args: '{ "A": { "x": 245, "y": 110 } }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    collinearity: {
      describe:
        "Check that DE, DF, DG are perpendicular to DA, DB, DC, meet the opposite sides BC, CA, AB at E, F, G, and that E, F, G lie on one straight line. Accepts the same A, B, C, D and show flags as picture.",
      args: '{ "D": { "x": 260, "y": 240 } }',
      run: (args) => {
        const C = core();
        return collinearityCheck(C, stateFromArgs(C, args));
      },
    },
    simson_line: {
      describe:
        "Check the Simson line proof: D lies on the circumcircle of A'B'C', and the midpoints Em, Fm, Gm are the perpendicular feet of D on the sides of A'B'C' and lie on one line. Accepts the same A, B, C, D and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return simsonCheck(C, stateFromArgs(C, args));
      },
    },
    maxwell_point: {
      describe:
        "Check Maxwell's theorem on the hint figure: the three lines through A', B', C' parallel to BC, CA, AB concur at D', and D' lies on line EFG. Accepts the same A, B, C, D and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return maxwellCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Three Concurrent Perpendiculars state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state, "saved Three Concurrent Perpendiculars position");
  const opening = C.start();
  const openingPicture =
    POINTS.every((name) => s[name].x === opening[name].x && s[name].y === opening[name].y) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    collinearityCheck: collinearityCheck(C, s),
    simsonCheck: simsonCheck(C, s),
    maxwellCheck: maxwellCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved configuration is rebuilt with the same core the page draws with; if A, B, C are collinear or a perpendicular is parallel to its opposite side, the missing elements are null and the checks report that they found nothing.",
  };
}
