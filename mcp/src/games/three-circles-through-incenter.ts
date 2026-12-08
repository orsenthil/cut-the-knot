/*
 * run_game_logic actions and saved-position reader for Three Circles Through the Incenter.
 *
 * The real core is three-circles-through-incenter/three-circles-through-incenter-core.js
 * (global ThreeCirclesThroughIncenterCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's 400 x 300 viewBox,
 * y down. See _shared.ts for the module shape.
 *
 * The construction: let I be the incenter of triangle ABC. The circle CircleC through A, B, I
 * meets the lines AC and BC again at X and Y, and the puzzle asks why AX = BY (when AC = BC,
 * CircleC is tangent to both lines so X = A, Y = B and AX = BY = 0). Because internal and
 * external bisectors are perpendicular, angles IAIc and IBIc are right angles, so IIc is a
 * diameter of CircleC. Its centre therefore lies on the internal bisector CI, making CircleC
 * and the pair of lines AC, BC symmetric across CI; reflection swaps A <-> Y and B <-> X.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Flags = {
  showStatement: boolean;
  showPremises: boolean;
  showHint: boolean;
  showNames: boolean;
};
type State = { V: Pt[] } & Flags;
type Circle = { center: Pt; radius: number };
type Line = { p: Pt; q: Pt };
type Facts = {
  degenerate: boolean;
  A: Pt;
  B: Pt;
  C: Pt;
  I: Pt | null;
  circles: (Circle | null)[];
  X: Pt | null;
  Y: Pt | null;
  excenters: (Pt | null)[];
  intLines: (Line | null)[];
  extLines: (Line | null)[];
  ax: number | null;
  by: number | null;
  ac: number;
  bc: number;
  equalAXBY: boolean | null;
  isosceles: boolean | null;
  scale: number;
};
type Core = {
  APPLET: { width: number; height: number; hitRadius: number; margin: number };
  start(): State;
  withPoint(state: State, name: string, p: Pt): State;
  withFlag(state: State, flag: string, on: boolean): State;
  compute(state: State): Facts;
  reflect(p: Pt, a: Pt, b: Pt): Pt | null;
  distance(a: Pt, b: Pt): number;
};

const CORNERS = ["A", "B", "C"] as const;
const FLAGS = [
  "showStatement", "showPremises", "showHint", "showNames",
] as const;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeCirclesThroughIncenterCore: Core }>)[
    "three-circles-through-incenter"
  ].ThreeCirclesThroughIncenterCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const r6OrNull = (v: number | null): number | null => (v === null ? null : r6(v));
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle | null): { center: Pt | null; radius: number } | null =>
  (c === null ? null : { center: pt(c.center), radius: r6(c.radius) });

/** The page only lets a corner land inside its canvas, with the core's 4-unit margin. */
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
  exactFields(source, ["V", ...FLAGS], label);
  if (!Array.isArray(source.V) || source.V.length !== 3) {
    throw new Error(`${label} V must be an array of three points`);
  }
  let s = C.start();
  for (let i = 0; i < 3; i++) s = C.withPoint(s, CORNERS[i], point(C, source.V[i], `${label} V[${i}]`));
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening triangle; any of A, B, C and the flags may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(CORNERS as readonly string[]).includes(k) && !(FLAGS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  let s = C.start();
  for (const name of CORNERS) {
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
    showStatement: s.showStatement,
    showPremises: s.showPremises,
    showHint: s.showHint,
    showNames: s.showNames,
  };
}

function absCosAngle(C: Core, v: Pt, p: Pt, q: Pt): number {
  const dp = C.distance(v, p);
  const dq = C.distance(v, q);
  if (!(dp > 0) || !(dq > 0)) return Infinity;
  const dot = (p.x - v.x) * (q.x - v.x) + (p.y - v.y) * (q.y - v.y);
  return Math.abs(dot) / (dp * dq);
}

/** The whole picture from one compute(); null means the triangle collapsed and the applet drew nothing there. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    degenerate: g.degenerate,
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    incenter: pt(g.I),
    circles: {
      circleA: circle(g.circles[0]),
      circleB: circle(g.circles[1]),
      circleC: circle(g.circles[2]),
    },
    intersections: { X: pt(g.X), Y: pt(g.Y) },
    excenters: {
      Ia: pt(g.excenters[0]),
      Ib: pt(g.excenters[1]),
      Ic: pt(g.excenters[2]),
    },
    segments: {
      AX: r6OrNull(g.ax),
      BY: r6OrNull(g.by),
      AC: r6(g.ac),
      BC: r6(g.bc),
    },
    equalAXBY: g.equalAXBY,
    isosceles: g.isosceles,
    shown: shownFlags(s),
    note:
      "CircleC passes through A, B and the incenter I, meeting lines AC and BC again at X and Y. When AC = BC the circle is tangent to both lines, so X = A, Y = B and AX = BY = 0.",
  };
}

/** Check AX = BY and verify that X and Y lie on CircleC. */
function segmentsCheck(C: Core, s: State) {
  const g = C.compute(s);
  const circleC = g.circles[2];
  if (g.degenerate || g.ax === null || g.by === null || !g.X || !g.Y || !circleC) {
    return {
      found: false,
      note: "The triangle is degenerate, so CircleC and the cut-off segments AX and BY are not defined.",
    };
  }
  const difference = Math.abs(g.ax - g.by);
  const tolerance = 1e-5 * Math.max(1, g.scale);
  const xOnCircleError = Math.abs(C.distance(circleC.center, g.X) - circleC.radius);
  const yOnCircleError = Math.abs(C.distance(circleC.center, g.Y) - circleC.radius);
  return {
    found: true,
    AX: r6(g.ax),
    BY: r6(g.by),
    AC: r6(g.ac),
    BC: r6(g.bc),
    difference: r6(difference),
    xOnCircleError: r6(xOnCircleError),
    yOnCircleError: r6(yOnCircleError),
    tolerance: r6(tolerance),
    equalAXBY: g.equalAXBY,
    isosceles: g.isosceles,
    holds:
      g.equalAXBY === true &&
      difference < tolerance &&
      xOnCircleError < tolerance &&
      yOnCircleError < tolerance,
    note:
      "The core finds X and Y as the second intersections of CircleC with lines AC and BC; AX and BY agree for every non-degenerate triangle, and both vanish when AC = BC.",
  };
}

/** Check that IIa, IIb, IIc are diameters of CircleA, CircleB, CircleC, with ∠IAIc = ∠IBIc = 90° and CircleC's centre on CI. */
function diameterCheck(C: Core, s: State) {
  const g = C.compute(s);
  const I = g.I;
  if (g.degenerate || !I || g.circles.some((c) => !c) || g.excenters.some((e) => !e)) {
    return {
      found: false,
      note: "The triangle is degenerate, so the circles through I and the excenters are not defined.",
    };
  }
  const circles = g.circles as Circle[];
  const excenters = g.excenters as Pt[];
  const checks = circles.map((circ, i) => {
    const ex = excenters[i];
    const mid: Pt = { x: (I.x + ex.x) / 2, y: (I.y + ex.y) / 2 };
    return {
      midpointGap: C.distance(mid, circ.center),
      diameterGap: Math.abs(C.distance(I, ex) - 2 * circ.radius),
    };
  });
  const circC = circles[2];
  const Ic = excenters[2];
  const reflectedCenter = C.reflect(circC.center, g.C, I);
  const centerOffsetFromCI = reflectedCenter ? C.distance(circC.center, reflectedCenter) / 2 : Infinity;
  const rightAngleErrorA = absCosAngle(C, g.A, I, Ic);
  const rightAngleErrorB = absCosAngle(C, g.B, I, Ic);
  const tolerance = 1e-5 * Math.max(1, g.scale);
  const angleTolerance = 1e-6;
  const allThreeDiametersHold = checks.every((c) => c.midpointGap < tolerance && c.diameterGap < tolerance);
  return {
    found: true,
    incenter: pt(I),
    excenterIc: pt(Ic),
    circleC: circle(circC),
    diameterLength: r6(C.distance(I, Ic)),
    twiceRadiusC: r6(2 * circC.radius),
    centerOffsetFromCI: r6(centerOffsetFromCI),
    rightAngleCosines: { atA: r6(rightAngleErrorA), atB: r6(rightAngleErrorB) },
    midpointGaps: {
      circleA: r6(checks[0].midpointGap),
      circleB: r6(checks[1].midpointGap),
      circleC: r6(checks[2].midpointGap),
    },
    diameterGaps: {
      circleA: r6(checks[0].diameterGap),
      circleB: r6(checks[1].diameterGap),
      circleC: r6(checks[2].diameterGap),
    },
    tolerance: r6(tolerance),
    allThreeDiametersHold,
    holds:
      allThreeDiametersHold &&
      centerOffsetFromCI < tolerance &&
      rightAngleErrorA < angleTolerance &&
      rightAngleErrorB < angleTolerance,
    note:
      "Because internal and external bisectors meet at right angles, ∠IAIc and ∠IBIc are 90°, making IIc a diameter of CircleC (and likewise IIa, IIb for CircleA, CircleB) with CircleC's centre on CI.",
  };
}

/** Check Douglas Rogers's reflection symmetry across the internal bisector CI. */
function symmetryCheck(C: Core, s: State) {
  const g = C.compute(s);
  const I = g.I;
  const circC = g.circles[2];
  if (g.degenerate || !I || !g.X || !g.Y || !circC) {
    return {
      found: false,
      note: "The triangle is degenerate, so there is no bisector CI to reflect across.",
    };
  }
  const refA = C.reflect(g.A, g.C, I);
  const refB = C.reflect(g.B, g.C, I);
  const refCenter = C.reflect(circC.center, g.C, I);
  if (!refA || !refB || !refCenter) {
    return {
      found: false,
      note: "The line CI collapsed, so reflection across CI is undefined.",
    };
  }
  const errorAtoY = C.distance(refA, g.Y);
  const errorBtoX = C.distance(refB, g.X);
  const errorCenter = C.distance(refCenter, circC.center);
  const tolerance = 1e-5 * Math.max(1, g.scale);
  return {
    found: true,
    axis: { C: pt(g.C), I: pt(I) },
    reflectedA: pt(refA),
    Y: pt(g.Y),
    reflectedB: pt(refB),
    X: pt(g.X),
    errors: {
      AtoY: r6(errorAtoY),
      BtoX: r6(errorBtoX),
      centerFixed: r6(errorCenter),
    },
    tolerance: r6(tolerance),
    holds: errorAtoY < tolerance && errorBtoX < tolerance && errorCenter < tolerance,
    note:
      "Reflecting in the internal angle bisector CI fixes CircleC (whose centre lies on CI) and swaps lines AC and BC, sending A to Y and B to X so AX = BY.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build the Three Circles Through the Incenter triangle on the page's 400 by 300 board (y down) and report the incenter I, the three circles CircleA, CircleB, CircleC, the intersections X and Y, the excenters Ia, Ib, Ic, and the lengths AX, BY, AC, BC. A, B, C are {x,y} points inside the board; the four show flags are booleans. Anything omitted is as the page opens.",
      args: '{ "A": { "x": 202.05336517991407, "y": 83.36175979723299 } }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    segment_equality: {
      describe:
        "Measure AX and BY on CircleC with the real core, verify X and Y lie on CircleC, and check AX = BY (including the isosceles AC = BC tangent case where AX = BY = 0). Accepts the same A, B, C and show flags as picture.",
      args: '{ "A": { "x": 120, "y": 220 }, "B": { "x": 280, "y": 220 }, "C": { "x": 200, "y": 80 } }',
      run: (args) => {
        const C = core();
        return segmentsCheck(C, stateFromArgs(C, args));
      },
    },
    diameter_check: {
      describe:
        "Check that IIa, IIb, IIc are diameters of CircleA, CircleB, CircleC, that ∠IAIc and ∠IBIc are right angles, and that CircleC's centre lies on the internal bisector CI. Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return diameterCheck(C, stateFromArgs(C, args));
      },
    },
    symmetry_check: {
      describe:
        "Reflect A, B and CircleC's centre across the internal angle bisector CI using the core's reflect() helper to verify that A maps to Y, B maps to X, and CircleC is fixed. Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return symmetryCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Circles Through the Incenter state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Circles Through the Incenter position");
  const opening = C.start();
  const openingPicture =
    CORNERS.every((_, i) => s.V[i].x === opening.V[i].x && s.V[i].y === opening.V[i].y) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    segmentsCheck: segmentsCheck(C, s),
    diameterCheck: diameterCheck(C, s),
    symmetryCheck: symmetryCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved triangle is rebuilt with the same core the page draws with; a collinear or collapsed triangle leaves the circles and intersections null and the checks report that they found nothing.",
  };
}
