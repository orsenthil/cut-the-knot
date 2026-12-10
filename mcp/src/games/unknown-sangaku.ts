/*
 * run_game_logic actions and saved-position reader for Unknown Sangaku.
 *
 * A centred rectangle has half-width `a` and half-height `b`, so its sides
 * are 2a by 2b. Two big semicircles of radius a stand on its top and bottom
 * edges, and three small circles sit on the middle line: one touching each
 * side and one at the centre. The page saves only { a, b } (rounded to one
 * decimal) with Track.state; every radius follows from those two numbers.
 *
 * The side circles have radius r = b^2/(4a): a side circle of radius r
 * touches its side and both big arcs, so the triangle with legs b and a - r
 * and hypotenuse a + r gives b^2 + (a - r)^2 = (a + r)^2. The middle circle
 * is centred on the rectangle's centre, at distance b from each big arc's
 * centre, so its radius is |a - b|. The three are exactly equal for distinct
 * circles only when b/a = 2(sqrt(2) - 1), i.e. the sides are in ratio
 * a/b = (sqrt(2) + 1)/2; the other algebraic solution, b = 2a, is degenerate
 * (all three circles coincide). On the page "equal" is the core's looser
 * test |rMid - rLeft| < 1 board unit. This is a demo: there is no win or
 * loss, though the page marks a play done when that test passes.
 *
 * Every number below comes from the real core
 * (unknown-sangaku/unknown-sangaku-core.js), copied into
 * src/generated/cores/ at build time. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type CircleFig = { center: Pt; radius: number };
type Figure = {
  a: number;
  b: number;
  corners: { A: Pt; B: Pt; C: Pt; D: Pt };
  rLeft: number;
  rMid: number;
  rRight: number;
  congruent: boolean;
  ratio: number;
  big: CircleFig;
  semicircles: { top: CircleFig; bottom: CircleFig };
  circles: { left: CircleFig; middle: CircleFig; right: CircleFig };
  points: { M: Pt; N: Pt; X: Pt; Y: Pt; Z: Pt; W: Pt };
};
type Core = {
  MIN_HALF: number;
  CONGRUENT: number;
  equalRatio: number;
  start(options?: { width?: number; height?: number }): { a: number; b: number };
  fromCorner(point: Pt): { a: number; b: number };
  corners(pos: { a: number; b: number }): Figure["corners"];
  figure(pos: { a: number; b: number }): Figure | null;
  equalCircles(pos: { a: number; b: number }): { a: number; b: number };
  ratio(pos: { a: number; b: number }): number;
};

/* The generated map has one key per game core; the cast keeps this reader
 * typechecking while the shared CORE_GLOBALS line is being added. */
const core = (): Core => {
  const entry = (cores as unknown as Record<string, Record<string, unknown>>)["unknown-sangaku"];
  if (!entry?.UnknownSangakuCore) {
    throw new Error(
      'UnknownSangakuCore is not in the generated cores yet; add ' +
      '"unknown-sangaku/unknown-sangaku-core.js": ["UnknownSangakuCore"] to CORE_GLOBALS in scripts/build-index.mjs and rebuild',
    );
  }
  return entry.UnknownSangakuCore as unknown as Core;
};

const round = (v: number, digits = 6): number => Number(v.toFixed(digits));
/** Residuals can be tiny: keep their size and sign rather than zeroing. */
const sig = (v: number): number => Number(v.toExponential(2));
const pt = (p: Pt): { x: number; y: number } => ({ x: round(p.x), y: round(p.y) });
const circle = (c: CircleFig) => ({ center: pt(c.center), radius: round(c.radius) });
const close = (a: number, b: number): boolean =>
  Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

/** The half-sides, validated. `a` below the core's minimum draws nothing. */
function halfSides(C: Core, args: Json, defaults: { a: number; b: number }) {
  const a = num(args, "a", defaults.a);
  const b = num(args, "b", defaults.b);
  if (!(a >= C.MIN_HALF)) {
    throw new Error(
      `"a" (the half-width) must be at least ${C.MIN_HALF}, the core's smallest drawable half-width, got ${a}`,
    );
  }
  if (!(b > 0)) {
    throw new Error(`"b" (the half-height) must be positive, got ${b}`);
  }
  return { a, b };
}

function halfWidth(C: Core, args: Json): number {
  const a = num(args, "a", C.start({}).a);
  if (!(a >= C.MIN_HALF)) {
    throw new Error(
      `"a" (the half-width) must be at least ${C.MIN_HALF}, the core's smallest drawable half-width, got ${a}`,
    );
  }
  return a;
}

/** One core figure, summarised without any further core calls. */
function summary(fig: Figure) {
  const diff = Math.abs(fig.rMid - fig.rLeft);
  return {
    radii: {
      sideLeft: round(fig.rLeft),
      sideRight: round(fig.rRight),
      middle: round(fig.rMid),
    },
    circles: {
      left: circle(fig.circles.left),
      middle: circle(fig.circles.middle),
      right: circle(fig.circles.right),
    },
    ratio: round(fig.ratio),
    congruent: fig.congruent,
    radiusDifference: round(diff),
    exactlyEqual: diff <= 1e-9 * Math.max(1, fig.a, fig.b),
  };
}

const centreDistance = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);

/** Everything the core says about the rectangle with half-sides a and b. */
function reading(C: Core, a: number, b: number) {
  const fig = C.figure({ a, b });
  if (!fig) {
    throw new Error(
      `the core draws nothing for a=${a}, b=${b}: its half-width must be at least ${C.MIN_HALF}`,
    );
  }
  const s = summary(fig);
  const sideFormula = (b * b) / (4 * a);
  const middleFormula = Math.abs(a - b);

  const equalPos = C.equalCircles({ a, b });
  const equalFig = C.figure(equalPos);
  const degenerateB = 2 * a;
  const degenerateFig = C.figure({ a, b: degenerateB });

  return {
    a: round(a),
    b: round(b),
    width: round(2 * a),
    height: round(2 * b),
    bOverA: round(b / a),
    aOverB: round(a / b),
    ...s,
    corners: {
      A: pt(fig.corners.A),
      B: pt(fig.corners.B),
      C: pt(fig.corners.C),
      D: pt(fig.corners.D),
    },
    bigSemicircleRadius: round(fig.semicircles.top.radius),
    semicircles: {
      top: circle(fig.semicircles.top),
      bottom: circle(fig.semicircles.bottom),
    },
    congruentToleranceUnits: C.CONGRUENT,
    equalRatio: round(C.equalRatio),
    formulas: {
      sideRadius: {
        expression: "r = b^2/(4a), from b^2 + (a - r)^2 = (a + r)^2",
        value: round(sideFormula),
        residual: sig(fig.rLeft - sideFormula),
        holds: close(fig.rLeft, sideFormula),
      },
      middleRadius: {
        expression: "r = |a - b|",
        value: round(middleFormula),
        residual: sig(fig.rMid - middleFormula),
        holds: close(fig.rMid, middleFormula),
      },
    },
    equalCirclesForThisA: equalFig
      ? {
          a: round(equalPos.a),
          b: round(equalPos.b),
          width: round(2 * equalPos.a),
          height: round(2 * equalPos.b),
          bOverA: round(equalPos.b / equalPos.a),
          aOverB: round(equalPos.a / equalPos.b),
          distinctCentres:
            centreDistance(equalFig.circles.left.center, equalFig.circles.middle.center) >
              1e-9 * Math.max(1, equalPos.a) &&
            centreDistance(equalFig.circles.middle.center, equalFig.circles.right.center) >
              1e-9 * Math.max(1, equalPos.a),
          ...summary(equalFig),
        }
      : null,
    degenerateForThisA: degenerateFig
      ? {
          a: round(a),
          b: round(degenerateB),
          width: round(2 * a),
          height: round(4 * a),
          bOverA: 2,
          centresCoincide:
            centreDistance(degenerateFig.circles.left.center, degenerateFig.circles.middle.center) <=
              1e-9 * Math.max(1, a) &&
            centreDistance(degenerateFig.circles.middle.center, degenerateFig.circles.right.center) <=
              1e-9 * Math.max(1, a),
          ...summary(degenerateFig),
        }
      : null,
  };
}

export function actions(): GameActions {
  return {
    circle_radii: {
      describe:
        "For a centred rectangle with half-width a and half-height b (sides 2a by 2b), run the real core and report the three small circles on the middle line. The two side circles have radius b^2/(4a) — from b^2 + (a - r)^2 = (a + r)^2, because a side circle touches its side and both big semicircles — and the middle circle, centred on the rectangle's centre, has radius |a - b|. Reports their radii and centres, the corners, the side ratio, the difference between the radii, whether the page's congruent test (|difference| < 1 board unit) passes, and the rectangle with this same a where the circles are exactly equal. Both a and b must be positive, and a at least 0.1.",
      args: '{ "a": 139, "b": 106.7 }',
      run: (args) => {
        const C = core();
        const { a, b } = halfSides(C, args, C.start({}));
        const r = reading(C, a, b);
        const eq = r.equalCirclesForThisA;
        return {
          ...r,
          note: eq
            ? `The rectangle is ${r.width} by ${r.height}. Its side circles have radius ${r.radii.sideLeft} = b^2/(4a) and its middle circle has radius ${r.radii.middle} = |a - b|, a difference of ${r.radiusDifference}; the sides are in ratio ${r.ratio} : 1. ${r.congruent ? "That is within 1 board unit, so the page calls the circles congruent." : "So they do not match on the page's test."} Keeping a = ${r.a} and dragging b to ${eq.b} (b/a = ${eq.bOverA}) would make all three exactly ${eq.radii.middle}.`
            : `The rectangle is ${r.width} by ${r.height}, with side radius ${r.radii.sideLeft} and middle radius ${r.radii.middle}.`,
        };
      },
    },

    equal_circles: {
      describe:
        "For a given half-width a, find the rectangles whose three small circles are exactly equal, using the real core. Setting b^2/(4a) = |a - b| has two solutions: the non-degenerate b = 2(sqrt(2) - 1)a, where the sides are in ratio a/b = (sqrt(2) + 1)/2 and the three circles are distinct, and the degenerate b = 2a, where all three centres coincide and the circles are one and the same. Reports the measured radii, centres, ratio and residual for both.",
      args: '{ "a": 100 }',
      run: (args) => {
        const C = core();
        const a = halfWidth(C, args);
        const equalPos = C.equalCircles({ a, b: a });
        const equalFig = C.figure(equalPos);
        if (!equalFig) throw new Error(`the core draws nothing for the equal position at a=${a}`);
        const degenerateFig = C.figure({ a, b: 2 * a });
        if (!degenerateFig) throw new Error(`the core draws nothing for the degenerate position at a=${a}`);
        const eq = summary(equalFig);
        const deg = summary(degenerateFig);
        const tol = 1e-9 * Math.max(1, a);
        const distinct =
          centreDistance(equalFig.circles.left.center, equalFig.circles.middle.center) > tol &&
          centreDistance(equalFig.circles.middle.center, equalFig.circles.right.center) > tol;
        const coincide =
          centreDistance(degenerateFig.circles.left.center, degenerateFig.circles.middle.center) <= tol &&
          centreDistance(degenerateFig.circles.middle.center, degenerateFig.circles.right.center) <= tol;
        return {
          a: round(a),
          equalRatio: round(C.equalRatio),
          nonDegenerate: {
            b: round(equalPos.b),
            width: round(2 * equalPos.a),
            height: round(2 * equalPos.b),
            bOverA: round(equalPos.b / equalPos.a),
            aOverB: round(equalPos.a / equalPos.b),
            distinctCentres: distinct,
            ...eq,
          },
          degenerate: {
            b: round(2 * a),
            width: round(2 * a),
            height: round(4 * a),
            bOverA: 2,
            aOverB: round(a / (2 * a)),
            centresCoincide: coincide,
            ...deg,
          },
          note: `With a = ${round(a)}, the three circles are exactly equal (at radius ${round(equalFig.rMid)}) when b = ${round(equalPos.b)}, i.e. b/a = ${round(equalPos.b / a)} = 2(sqrt(2) - 1), so the sides 2a by 2b are in ratio ${round(C.equalRatio)} : 1 = (sqrt(2) + 1)/2 and the circles are still three distinct circles. The other solution, b = ${round(2 * a)}, also makes the radii equal (both ${round(degenerateFig.rMid)}), but there all three centres coincide: it is a single circle, not three.`,
        };
      },
    },
  };
}

/** The saved fields, plus what the core derives from the same { a, b }. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported unknown-sangaku state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      `malformed unknown-sangaku state: expected { a, b } saved by the page, got ${JSON.stringify(state)}`,
    );
  }
  const C = core();
  const a = num(state, "a");
  const b = num(state, "b");
  if (!(a >= C.MIN_HALF)) {
    throw new Error(
      `malformed unknown-sangaku state: "a" must be at least ${C.MIN_HALF}, the core's smallest drawable half-width, got ${a}`,
    );
  }
  if (!(b > 0)) {
    throw new Error(`malformed unknown-sangaku state: "b" must be positive, got ${b}`);
  }

  const r = reading(C, a, b);
  const eq = r.equalCirclesForThisA;
  return {
    stateVersion,
    // The fields the page saved with Track.state, with the same names.
    a,
    b,
    valid: true,
    // What the same core adds about this rectangle.
    width: r.width,
    height: r.height,
    bOverA: r.bOverA,
    aOverB: r.aOverB,
    ratio: r.ratio,
    radii: r.radii,
    circles: r.circles,
    corners: r.corners,
    bigSemicircleRadius: r.bigSemicircleRadius,
    congruent: r.congruent,
    congruentToleranceUnits: r.congruentToleranceUnits,
    radiusDifference: r.radiusDifference,
    exactlyEqual: r.exactlyEqual,
    equalRatio: r.equalRatio,
    formulas: r.formulas,
    equalCirclesForThisA: r.equalCirclesForThisA,
    degenerateForThisA: r.degenerateForThisA,
    note: eq
      ? `Track.state saved a = ${a} and b = ${b} (the rectangle is ${r.width} by ${r.height}, sides in ratio ${r.ratio} : 1). The core gives side circles of radius ${r.radii.sideLeft} = b^2/(4a) and a middle circle of radius ${r.radii.middle} = |a - b|, a difference of ${r.radiusDifference}. ${r.congruent ? "That is within the page's 1-unit test, so the page shows the circles as matching (and marks the play done)." : "So the three circles do not match."} Keeping a fixed, b = ${eq.b} (ratio ${r.equalRatio} : 1) would make them exactly equal; b = ${round(2 * a)} is the degenerate solution where all three coincide.`
      : `Track.state saved a = ${a} and b = ${b}; the side circles have radius ${r.radii.sideLeft} and the middle circle ${r.radii.middle}.`,
  };
}
