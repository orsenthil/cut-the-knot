/*
 * run_game_logic actions and saved-position reader for Three Incircles in a
 * Right Triangle.
 *
 * The real core is
 * three-incircles-in-right-triangle/three-incircles-in-right-triangle-core.js
 * (global ThreeIncirclesInRightTriangleCore), copied into
 * src/generated/cores/ at build time. Every number reported here comes from it,
 * in board units of the page's 400 x 250 viewBox, y down.
 * See _shared.ts for the module shape.
 *
 * The construction: A and B are fixed ends of the diameter of the Thales
 * semicircle, and C moves along the upper arc so angle ACB = 90 degrees.
 * Dropping altitude CD to AB splits ABC into two smaller right triangles ADC
 * and BDC. The Sangaku theorem states that the sum of the three inradii
 * r1 (ABC) + r2 (ADC) + r3 (BDC) equals the altitude CD.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Bar = { x: number; y0: number; y1: number };
type Bars = {
  altitude: Bar;
  left: Bar;
  main: Bar;
  right: Bar;
};
type State = {
  angle: number;
  showNames: boolean;
};
type Facts = {
  valid: boolean;
  angle: number;
  A: Pt;
  B: Pt;
  C: Pt;
  D: Pt;
  a: number;
  b: number;
  c: number;
  h: number;
  r1: number;
  r2: number;
  r3: number;
  sum: number;
  circleI: Circle | null;
  circleL: Circle | null;
  circleR: Circle | null;
  I: Pt | null;
  L: Pt | null;
  R: Pt | null;
  bars: Bars | null;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  CX: number;
  CY: number;
  RADIUS: number;
  A: Pt;
  B: Pt;
  DEFAULT_ANGLE: number;
  MIN_ANGLE: number;
  MAX_ANGLE: number;
  dist(p: Pt, q: Pt): number;
  nearestPoint(p: Pt, a: Pt, b: Pt): Pt;
  findIncenter(p1: Pt, p2: Pt, p3: Pt): Pt | null;
  getIncircle(p1: Pt, p2: Pt, p3: Pt): Circle | null;
  pointForAngle(angle: number): Pt;
  angleFromPoint(p: Pt): number;
  start(): State;
  withAngle(state: State, angle: number): State;
  withPoint(state: State, p: Pt): State;
  withShowNames(state: State, on: boolean): State;
  compute(state: State): Facts;
};

const STATE_FIELDS = ["angle", "showNames"] as const;
const ARG_FIELDS = ["angle", "angleDegrees", "point", "showNames"] as const;
const DRAG_FIELDS = ["to", "angle", "angleDegrees", "showNames"] as const;

const core = (): Core =>
  (
    cores as unknown as Record<
      string,
      { ThreeIncirclesInRightTriangleCore: Core }
    >
  )["three-incircles-in-right-triangle"].ThreeIncirclesInRightTriangleCore;

const isPlain = (v: unknown): v is Json =>
  !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const fmt1 = (v: number): string => (Math.abs(v) < 0.05 ? "0.0" : v.toFixed(1));
const pt = (p: Pt | null): Pt | null =>
  p === null ? null : { x: r6(p.x), y: r6(p.y) };
const circle = (c: Circle | null): { center: Pt; radius: number } | null =>
  c === null ? null : { center: { x: r6(c.center.x), y: r6(c.center.y) }, radius: r6(c.radius) };
const bar = (b: Bar): Bar => ({ x: r6(b.x), y0: r6(b.y0), y1: r6(b.y1) });

/** Validate a board point {x, y} inside [0, WIDTH] x [0, HEIGHT]. */
function point(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object {x,y}`);
  const keys = Object.keys(value);
  if (keys.length !== 2 || !keys.includes("x") || !keys.includes("y")) {
    throw new Error(`${label} must have exactly the fields x and y`);
  }
  const { x, y } = value;
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < 0 ||
    x > C.WIDTH ||
    y < 0 ||
    y > C.HEIGHT
  ) {
    throw new Error(
      `${label} must be {x,y} with x in 0..${C.WIDTH} and y in 0..${C.HEIGHT}`
    );
  }
  return { x, y };
}

/** Validate an angle in radians inside [MIN_ANGLE, MAX_ANGLE]. */
function angleRadians(C: Core, value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number`);
  }
  if (value < C.MIN_ANGLE || value > C.MAX_ANGLE) {
    throw new Error(
      `${label} must be in [${C.MIN_ANGLE}, ${r6(C.MAX_ANGLE)}] radians`
    );
  }
  return value;
}

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) {
    if (!allowed.includes(k)) {
      throw new Error(`${label} has an unknown field "${k}"`);
    }
  }
  for (const k of allowed) {
    if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
  }
}

/** Rebuild the page's state with the core's own withAngle/withShowNames. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, STATE_FIELDS, label);
  const angle = angleRadians(C, source.angle, `${label} angle`);
  if (typeof source.showNames !== "boolean") {
    throw new Error(`${label} showNames must be a boolean`);
  }
  let s = C.start();
  s = C.withAngle(s, angle);
  s = C.withShowNames(s, source.showNames);
  return s;
}

/** Tool arguments start from the opening triangle; angle, angleDegrees, point, and showNames may be set. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(ARG_FIELDS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  const positionKeys = ["angle", "angleDegrees", "point"].filter(
    (k) => k in args
  );
  if (positionKeys.length > 1) {
    throw new Error(
      `specify at most one of angle, angleDegrees, or point (got ${positionKeys.join(", ")})`
    );
  }
  let s = C.start();
  if ("angle" in args) {
    s = C.withAngle(s, angleRadians(C, args.angle, 'argument "angle"'));
  } else if ("angleDegrees" in args) {
    const deg = args.angleDegrees;
    if (typeof deg !== "number" || !Number.isFinite(deg)) {
      throw new Error('argument "angleDegrees" must be a finite number');
    }
    const rad = (deg * Math.PI) / 180;
    s = C.withAngle(s, angleRadians(C, rad, 'argument "angleDegrees"'));
  } else if ("point" in args) {
    s = C.withPoint(s, point(C, args.point, 'argument "point"'));
  }
  if ("showNames" in args) {
    if (typeof args.showNames !== "boolean") {
      throw new Error('argument "showNames" must be true or false');
    }
    s = C.withShowNames(s, args.showNames);
  }
  return s;
}

function statusText(g: Facts): string {
  if (!g.valid) {
    return "Move corner C away from A or B to form a right triangle.";
  }
  return `r\u2081 = ${fmt1(g.r1)}, r\u2082 = ${fmt1(g.r2)}, r\u2083 = ${fmt1(g.r3)} \u2014 sum r\u2081 + r\u2082 + r\u2083 = ${fmt1(g.sum)}, altitude CD = ${fmt1(g.h)}.`;
}

/** The whole picture from one compute(). */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    valid: g.valid,
    angleRadians: r6(g.angle),
    angleDegrees: r6((g.angle * 180) / Math.PI),
    points: {
      A: pt(g.A),
      B: pt(g.B),
      C: pt(g.C),
      D: pt(g.D),
    },
    lengths: {
      a: r6(g.a),
      b: r6(g.b),
      c: r6(g.c),
      altitudeCD: r6(g.h),
      AD: r6(C.dist(g.A, g.D)),
      BD: r6(C.dist(g.B, g.D)),
    },
    inradii: {
      r1: r6(g.r1),
      r2: r6(g.r2),
      r3: r6(g.r3),
      sum: r6(g.sum),
    },
    incircles: {
      mainABC: circle(g.circleI),
      leftADC: circle(g.circleL),
      rightBDC: circle(g.circleR),
    },
    tangencyFeetOnAB: {
      I: pt(g.I),
      L: pt(g.L),
      R: pt(g.R),
    },
    bars: g.bars
      ? {
          altitude: bar(g.bars.altitude),
          left: bar(g.bars.left),
          main: bar(g.bars.main),
          right: bar(g.bars.right),
        }
      : null,
    shown: { showNames: s.showNames },
    says: statusText(g),
  };
}

/** Check the Sangaku identity r1 + r2 + r3 = CD and the right-triangle inradius formulas. */
function identityCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.bars) {
    return {
      found: false,
      note: "Triangle ABC is degenerate, so there are no incircles to compare.",
    };
  }
  const ad = C.dist(g.A, g.D);
  const bd = C.dist(g.B, g.D);
  const formulaR1 = (g.a + g.b - g.c) / 2;
  const formulaR2 = (ad + g.h - g.b) / 2;
  const formulaR3 = (bd + g.h - g.a) / 2;
  const maxFormulaError = Math.max(
    Math.abs(g.r1 - formulaR1),
    Math.abs(g.r2 - formulaR2),
    Math.abs(g.r3 - formulaR3)
  );
  const difference = Math.abs(g.sum - g.h);
  const barTopDifference = Math.abs(g.bars.right.y1 - g.bars.altitude.y1);
  const pythagorasError = Math.abs(g.a * g.a + g.b * g.b - g.c * g.c);
  const tolerance = 1e-6;
  return {
    found: true,
    r1: r6(g.r1),
    r2: r6(g.r2),
    r3: r6(g.r3),
    sum: r6(g.sum),
    altitudeCD: r6(g.h),
    difference: r6(difference),
    barTopDifference: r6(barTopDifference),
    rightTriangleFormulas: {
      formulaR1: r6(formulaR1),
      formulaR2: r6(formulaR2),
      formulaR3: r6(formulaR3),
      maxFormulaError: r6(maxFormulaError),
    },
    pythagorasError: r6(pythagorasError),
    tolerance,
    holds:
      difference < tolerance &&
      barTopDifference < tolerance &&
      maxFormulaError < tolerance &&
      pythagorasError < 1e-4,
    note:
      "For right triangles ABC, ADC and BDC, r1 = (a + b - c)/2, r2 = (AD + h - b)/2 and r3 = (BD + h - a)/2. Adding the three cancels a, b and c = AD + BD, leaving r1 + r2 + r3 = h = CD.",
  };
}

/** Check that each incircle touches all three sides of its triangle and its foot on AB. */
function tangenciesCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (
    !g.valid ||
    !g.circleI ||
    !g.circleL ||
    !g.circleR ||
    !g.I ||
    !g.L ||
    !g.R
  ) {
    return {
      found: false,
      note: "Triangle ABC is degenerate, so there are no incircles to check.",
    };
  }
  const sideErrors = (
    c: Circle,
    p1: Pt,
    p2: Pt,
    p3: Pt,
    footOnAB: Pt
  ) => {
    const d1 = C.dist(c.center, C.nearestPoint(c.center, p1, p2));
    const d2 = C.dist(c.center, C.nearestPoint(c.center, p2, p3));
    const d3 = C.dist(c.center, C.nearestPoint(c.center, p3, p1));
    const dFoot = C.dist(c.center, footOnAB);
    const maxError = Math.max(
      Math.abs(d1 - c.radius),
      Math.abs(d2 - c.radius),
      Math.abs(d3 - c.radius),
      Math.abs(dFoot - c.radius)
    );
    return {
      radius: r6(c.radius),
      sideDistances: [r6(d1), r6(d2), r6(d3)],
      footDistanceOnAB: r6(dFoot),
      maxError: r6(maxError),
    };
  };

  const mainABC = sideErrors(g.circleI, g.A, g.B, g.C, g.I);
  const leftADC = sideErrors(g.circleL, g.A, g.D, g.C, g.L);
  const rightBDC = sideErrors(g.circleR, g.B, g.D, g.C, g.R);
  const tolerance = 1e-6;
  return {
    found: true,
    mainABC,
    leftADC,
    rightBDC,
    tolerance,
    holds:
      mainABC.maxError < tolerance &&
      leftADC.maxError < tolerance &&
      rightBDC.maxError < tolerance,
    note:
      "Each incircle's centre is equidistant from all three sides of its right triangle, and its perpendicular foot on AB lies one inradius below the centre.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build the right triangle ABC on the page's 400 by 250 board (y down) with C on the Thales semicircle, and report A, B, C, altitude foot D, side lengths, altitude CD, the three incircles (ABC, ADC, BDC), their tangency feet on AB, and the comparison bars. Pass at most one of angle (radians), angleDegrees, or point ({x,y} on the board), plus optional showNames.",
      args: '{ "angleDegrees": 60 }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    sangaku_identity: {
      describe:
        "Check the Sangaku identity r1 + r2 + r3 = CD, compare the stacked bar top against the altitude bar, and verify the three right-triangle inradius formulas (a+b-c)/2, (AD+h-b)/2, and (BD+h-a)/2. Accepts the same arguments as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return identityCheck(C, stateFromArgs(C, args));
      },
    },
    incircle_tangencies: {
      describe:
        "Measure the perpendicular distances from each incenter (ABC, ADC, BDC) to all three sides of its triangle and to its tangency foot on AB. Accepts the same arguments as picture.",
      args: '{ "angleDegrees": 120 }',
      run: (args) => {
        const C = core();
        return tangenciesCheck(C, stateFromArgs(C, args));
      },
    },
    drag_c: {
      describe:
        "Project a target point {x,y} inside the 400 by 250 board onto the upper Thales semicircle (clamped to [MIN_ANGLE, MAX_ANGLE]) using the core's withPoint, returning the picture before and after the drag. Optional starting angle, angleDegrees, or showNames set the starting state.",
      args: '{ "to": { "x": 280, "y": 90 } }',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        for (const k of Object.keys(args)) {
          if (!(DRAG_FIELDS as readonly string[]).includes(k)) {
            throw new Error(`unknown argument "${k}"`);
          }
        }
        if (!("to" in args)) throw new Error('missing required argument "to"');
        const C = core();
        const target = point(C, args.to, 'argument "to"');
        const baseArgs: Json = {};
        if ("angle" in args) baseArgs.angle = args.angle;
        if ("angleDegrees" in args) baseArgs.angleDegrees = args.angleDegrees;
        if ("showNames" in args) baseArgs.showNames = args.showNames;
        const beforeState = stateFromArgs(C, baseArgs);
        const afterState = C.withPoint(beforeState, target);
        const afterFacts = C.compute(afterState);
        return {
          target: pt(target),
          placedAt: pt(afterFacts.C),
          angleRadians: r6(afterState.angle),
          angleDegrees: r6((afterState.angle * 180) / Math.PI),
          before: report(C, beforeState),
          after: report(C, afterState),
        };
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(
      `unsupported Three Incircles in a Right Triangle state version ${stateVersion}`
    );
  }
  const C = core();
  const s = readState(
    C,
    state,
    "saved Three Incircles in a Right Triangle position"
  );
  const opening = C.start();
  const openingPicture =
    Math.abs(s.angle - opening.angle) < 1e-12 &&
    s.showNames === opening.showNames;
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    identityCheck: identityCheck(C, s),
    tangenciesCheck: tangenciesCheck(C, s),
    note:
      "A Sangaku geometry demo with no win or loss. Vertex C slides along the Thales semicircle on diameter AB so angle ACB stays 90 degrees, and the three inradii r1 + r2 + r3 always equal the altitude CD.",
  };
}
