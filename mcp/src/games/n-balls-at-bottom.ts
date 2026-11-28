/*
 * Tutor actions and saved-position reader for N Balls at Bottom.
 *
 * Both use the same core as the browser page, copied into src/generated/cores/
 * at build time. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const NB = cores["n-balls-at-bottom"].NBallsAtBottomCore;

type CoreState = ReturnType<typeof NB.start>;
type Point = { x: number; y: number };

/** An integer argument, checked before it reaches the core. */
function whole(args: Json, key: string, fallback: number, lo: number, hi: number): number {
  const n = num(args, key, fallback);
  if (!Number.isInteger(n) || n < lo || n > hi) {
    throw new Error(`argument "${key}" must be an integer from ${lo} to ${hi}, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

/** Read a saved bottom row, if one was supplied. */
function points(value: unknown, key: string): Point[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new Error(`argument "${key}" must be an array of points with numeric x and y`);
  return value.map((p: unknown, i: number) => {
    if (typeof p !== "object" || p === null) throw new Error(`${key}[${i}] must be a point with numeric x and y`);
    const o = p as Json;
    return { x: num(o, "x"), y: num(o, "y") };
  });
}

/**
 * Rebuild a whole core state from the fields the page saves (Core.position)
 * or from an action's arguments. The rack defaults match the applet's 400x340
 * board; a saved bottom row and radius take precedence.
 */
function restore(saved: Json): CoreState {
  const n = whole(saved, "n", 4, NB.N_MIN, NB.N_MAX);
  const percent = whole(saved, "percent", 50, NB.PERCENT_MIN, NB.PERCENT_MAX);
  const state = NB.start({ n, percent });
  const balls = points(saved.balls, "balls");
  if (balls.length) {
    if (balls.length !== n) throw new Error(`argument "balls" must have ${n} centres, got ${balls.length}`);
    state.balls = balls;
  }
  if (saved.radius !== undefined && saved.radius !== null) {
    state.radius = num(saved, "radius");
    if (!(state.radius > 0)) throw new Error('argument "radius" must be positive');
  }
  return state;
}

export function actions(): GameActions {
  return {
    top_ball: {
      describe:
        "The circle-stacking theorem: rack n equal balls in a row and let every higher ball rest in a gap between two below it; the single top ball's centre lies above the midpoint of the two end balls, so it is the same distance from both. Returns the measured offset, both distances and the snug-rack case.",
      args: '{ "n": 4, "percent": 50 }',
      run: (args) => {
        const state = restore(args);
        const t = NB.theorem(state);
        const snug = NB.snug(state);
        const snugT = NB.theorem(snug);
        const distLeft = typeof t.distLeft === "number" ? t.distLeft : null;
        const distRight = typeof t.distRight === "number" ? t.distRight : null;
        return {
          n: state.n,
          percent: state.percent,
          radius: state.radius,
          bottomCentres: state.balls.map((p) => ({ x: p.x, y: p.y })),
          bottomGaps: state.balls.slice(1).map((p, i) => p.x - state.balls[i].x),
          layersDrawn: NB.stack(state).length,
          topRestingPossible: t.possible,
          topCentre: t.top ?? null,
          middleOfTheEndBalls: t.midX,
          offsetFromTheMiddle: t.offset,
          distanceToLeftEndBall: distLeft,
          distanceToRightEndBall: distRight,
          distanceDifference: distLeft !== null && distRight !== null ? Math.abs(distLeft - distRight) : null,
          equidistant: t.equal,
          snugRack: { radius: snug.radius, offset: snugT.offset, equidistant: snugT.equal },
          why:
            "Each upper centre is the apex of an equilateral triangle on the two centres beneath it, so the whole stack is symmetric about the perpendicular bisector of the end balls' centres: the top ball's x-coordinate is their average and its distances to them match.",
        };
      },
    },

    radius_and_tangent: {
      describe:
        "Two applet quirks at once. The radius slider is inverted: radius = small + (small - big) * percent / 100, and the row is spaced with the OLD radius before the new one is adopted. DownTangentToTwo puts a ball on the intersection of the two radius-2r circles above its supports, but sends almost-coincident supports back to the lower centre and returns null when a gap exceeds 4r.",
      args: '{ "n": 4, "fromPercent": 0, "toPercent": 105 }',
      run: (args) => {
        const n = whole(args, "n", 4, NB.N_MIN, NB.N_MAX);
        const from = whole(args, "fromPercent", 0, NB.PERCENT_MIN, NB.PERCENT_MAX);
        const to = whole(args, "toPercent", 105, NB.PERCENT_MIN, NB.PERCENT_MAX);
        const before = NB.start({ n, percent: from });
        const after = NB.setPercent(before, to);
        const r = before.radius;
        const a = { x: before.left + r, y: before.baseY - r };
        const b = { x: a.x + 2 * r, y: a.y };
        return {
          n,
          invertedSlider: {
            fromPercent: from,
            toPercent: to,
            radiusBefore: before.radius,
            radiusAfter: after.radius,
            radiusForBiggerPercentIsSmaller: before.radius > after.radius,
            bottomCentresAfter: NB.position(after).balls,
            formula: "radius = small + (small - big) * percent / 100; small = W / (2(n+1)), big = W / (2n)",
          },
          downTangentToTwo: {
            supports: [a, b],
            gap: b.x - a.x,
            radius: r,
            centreChosen: NB.downTangent(a, b, r),
            tooWideGap: {
              gap: 4 * r + 10,
              returnsNull: NB.downTangent({ x: 0, y: 0 }, { x: 4 * r + 10, y: 0 }, r) === null,
            },
            almostCoincidentSupports: {
              supports: [a, { x: a.x + 0.4, y: a.y + 0.4 }],
              fallsBackToTheLowerCentre: (() => {
                const c = NB.downTangent(a, { x: a.x + 0.4, y: a.y + 0.4 }, r);
                return c !== null && c.x === a.x && c.y === a.y;
              })(),
            },
          },
        };
      },
    },
  };
}

/**
 * What the core says about the row the page saved: the measured top ball,
 * the inverted slider's endpoints and whether the gap is small enough to
 * stack at all.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported n-balls-at-bottom state version ${stateVersion}`);
  const core = restore(state);
  const t = NB.theorem(core);
  const snugT = NB.theorem(NB.snug(core));
  const distLeft = typeof t.distLeft === "number" ? t.distLeft : null;
  const distRight = typeof t.distRight === "number" ? t.distRight : null;
  const radiusAt = (percent: number): number => NB.radiusFor(core.n, percent, core.left, core.right);
  const rMin = radiusAt(NB.PERCENT_MIN);
  const rMax = radiusAt(NB.PERCENT_MAX);
  return {
    // The fields the page saved with Track.state().
    n: core.n,
    percent: core.percent,
    radius: core.radius,
    balls: core.balls.map((p) => ({ x: p.x, y: p.y })),
    hint: state.hint === true,
    statement: state.statement === true,
    showNames: state.showNames === true,
    // What the core derives from them.
    bottomGaps: core.balls.slice(1).map((p, i) => p.x - core.balls[i].x),
    layersDrawn: NB.stack(core).length,
    topRestingPossible: t.possible,
    topCentre: t.top ?? null,
    middleOfTheEndBalls: t.midX,
    offsetFromTheMiddle: t.offset,
    distanceToLeftEndBall: distLeft,
    distanceToRightEndBall: distRight,
    distanceDifference: distLeft !== null && distRight !== null ? Math.abs(distLeft - distRight) : null,
    equidistant: t.equal,
    snugRackEquidistant: snugT.equal,
    radiusAtPercentZero: rMin,
    radiusAtPercentMax: rMax,
    sliderIsInverted: rMin > rMax,
    note: t.possible
      ? `The top centre is ${(t.offset ?? 0).toFixed(3)} from the middle of the end balls; its distances to them differ by ${distLeft !== null && distRight !== null ? Math.abs(distLeft - distRight).toFixed(3) : "an unknown amount"}.`
      : "A gap in the stack is wider than 4r, so no ball can rest there.",
  };
}
