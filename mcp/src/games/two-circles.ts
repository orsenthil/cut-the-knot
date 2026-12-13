/*
 * run_game_logic actions and saved-position reader for Two Circles.
 *
 * Two circles of radii r1 and r2 with r1 + r2 = R roll inside a big circle of
 * radius R, each touching it and touching each other, and each carries every
 * point the player clicks, leaving a trail. One step turns both centres 2
 * degrees about the big centre and each carried point by -(R/r - 1)*2 degrees
 * in all (the no-slip turn), so a point on a circle draws a hypocycloid - a
 * k-cusped one when R/r is the whole number k - and the point where the two
 * circles touch draws the same curve either way (double generation). At equal
 * radii a rim point runs along a diameter (Copernicus' theorem). The page's
 * handle marks 10 unit ticks either side of the centre, at R/10, so 20 marks.
 *
 * Everything is computed with the game's real core (two-circles/
 * two-circles-core.js, copied into src/generated/cores/ at build time as
 * cores["two-circles"]). Board units: x to the right, y downwards, on the
 * applet's 390 x 350 canvas, the big circle centred at (195, 175) with radius
 * 120. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface CarriedPoint extends Pt { hue: number; }
interface RollingCircle { r: number; cx: number; cy: number; points: CarriedPoint[]; }
interface TwoCirclesState {
  R: number;
  center: Pt;
  circles: RollingCircle[];
  time: number;
  running: boolean;
  fast: boolean;
  rods: boolean;
  circlesOn: boolean;
  nextHue: number;
  explored: boolean;
}

interface TwoCirclesCoreType {
  VIEW: { width: number; height: number };
  CENTER: Pt;
  R: number;
  MAX_POINTS: number;
  DELTA_DEG: number;
  MARGIN: number;
  START_R: number;
  START_RATIO: number;
  SLOW_MS: number;
  FAST_MS: number;
  HUES: number;
  OPTIONS: string[];
  DEG: number;
  bigRadius(height: number): number;
  start(options?: { ratio?: number }): TwoCirclesState;
  step(s: TwoCirclesState): TwoCirclesState;
  addPoint(s: TwoCirclesState, p: Pt): TwoCirclesState;
  dragCenter(s: TwoCirclesState, p: Pt): TwoCirclesState;
  reset(s: TwoCirclesState): TwoCirclesState;
  setRunning(s: TwoCirclesState, on: boolean): TwoCirclesState;
  setOption(s: TwoCirclesState, key: string, value: boolean): TwoCirclesState;
  delay(s: TwoCirclesState): number;
  touchPoint(s: TwoCirclesState): Pt;
  position(s: TwoCirclesState): Json;
  describe(s: TwoCirclesState): string;
  result(s: TwoCirclesState): unknown;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): TwoCirclesCoreType => {
  const entry = (cores as unknown as Record<string, { TwoCirclesCore: TwoCirclesCoreType } | undefined>)["two-circles"];
  if (!entry?.TwoCirclesCore) {
    throw new Error(
      'the generated cores have no "two-circles" entry yet: add ' +
      '"two-circles/two-circles-core.js": ["TwoCirclesCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.TwoCirclesCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const roundPt = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
const isWhole = (v: number): boolean => Math.abs(v - Math.round(v)) < 1e-9;

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));

/** Cusps of the hypocycloid a rim point draws: the numerator of R/r in lowest terms (k when R/r = k). */
const cuspsFor = (R: number, r: number): number | null => {
  if (!Number.isInteger(R) || !Number.isInteger(r) || r === 0) return null;
  return R / gcd(R, r);
};

/** Steps after which a rim point comes back: q turns of the centres, where R/r = p/q and one turn is 360/delta steps. */
const closesAfterSteps = (R: number, r: number, deltaDeg: number): number | null => {
  if (!Number.isInteger(R) || !Number.isInteger(r) || r === 0) return null;
  return (r / gcd(R, r)) * (360 / deltaDeg);
};

const stepsArg = (args: Json, fallback: number, most: number): number => {
  const n = Math.trunc(num(args, "steps", fallback));
  if (n < 0) throw new Error(`argument "steps" must not be negative, got ${n}`);
  return Math.min(n, most);
};

const ratioOf = (R: number, r: number): Json => ({
  value: r3(R / r),
  whole: isWhole(R / r) ? Math.round(R / r) : null,
});

/**
 * The opening picture with the two requested radii, put there by the core's
 * own drag (the page always gives whole radii, since it truncates the drag
 * distance). The two radii must add up to the big radius.
 */
function withRadii(C: TwoCirclesCoreType, raw: number[]): TwoCirclesState {
  if (raw.length !== 2) throw new Error(`argument "radii" must be exactly two numbers [r1, r2], got ${JSON.stringify(raw)}`);
  const [r1, r2] = raw;
  if (!Number.isInteger(r1) || !Number.isInteger(r2)) {
    throw new Error(`argument "radii" must be whole numbers (the page's drag always gives whole radii), got ${JSON.stringify(raw)}`);
  }
  if (r1 < 3 || r2 < 3 || r1 > C.R - 3 || r2 > C.R - 3) {
    throw new Error(`each radius must be between 3 and ${C.R - 3} (the page keeps the small circles from vanishing), got ${JSON.stringify(raw)}`);
  }
  if (r1 + r2 !== C.R) {
    throw new Error(`the two radii must add up to the big radius R = ${C.R}, got ${r1} + ${r2} = ${r1 + r2}`);
  }
  const dragged = C.dragCenter(C.start(), { x: C.CENTER.x, y: C.CENTER.y + (C.R - r1) });
  const got = dragged.circles.map((c) => c.r);
  if (got[0] !== r1 || got[1] !== r2) {
    throw new Error(`the core made radii ${got.join(" and ")} from ${JSON.stringify(raw)}; give whole radii that add up to ${C.R}`);
  }
  return dragged;
}

export function actions(): GameActions {
  return {
    roll: {
      describe:
        "Roll both circles `steps` steps (2 degrees a step, at most 360) from the opening picture with the two given `radii` (whole numbers adding up to the big radius R), carrying a point placed where the circles touch. Returns the centres, the touching point, the carried point on each circle, the ratio R/r and the status line.",
      args: '{ "radii": [40, 80], "steps": 12 }',
      run: (args) => {
        const C = core();
        const steps = stepsArg(args, 12, 360);
        let s = withRadii(C, numArray(args, "radii"));
        s = C.addPoint(s, C.touchPoint(s));
        for (let i = 0; i < steps; i++) s = C.step(s);
        const [c1, c2] = s.circles;
        return {
          radii: [c1.r, c2.r],
          steps,
          time: s.time,
          ratio: { first: ratioOf(s.R, c1.r), second: ratioOf(s.R, c2.r) },
          centres: s.circles.map((c) => roundPt({ x: c.cx, y: c.cy })),
          touchingPoint: roundPt(C.touchPoint(s)),
          carriedPointOnEachCircle: s.circles.map((c) =>
            c.points[0] ? { ...roundPt(c.points[0]), hue: c.points[0].hue } : null,
          ),
          describe: C.describe(s),
        };
      },
    },

    touch_locus: {
      describe:
        "The locus of the point where the two circles touch, sampled over `steps` steps (at least 1, at most 360) with the given `radii`: it stays at distance |R - 2 r1| from the big centre and turns 2 degrees a step (at equal radii it is the centre itself). Also gives the cusps and the closing step of the hypocycloid a rim point draws on each circle.",
      args: '{ "radii": [40, 80], "steps": 90 }',
      run: (args) => {
        const C = core();
        const steps = stepsArg(args, 90, 360);
        if (steps < 1) throw new Error('argument "steps" must be at least 1 for the locus');
        let s = withRadii(C, numArray(args, "radii"));
        const O = s.center;
        const sampled: Pt[] = [];
        const distances: number[] = [];
        const stride = Math.max(1, Math.floor(steps / 12));
        for (let i = 0; i < steps; i++) {
          const t = C.touchPoint(s);
          distances.push(dist(t, O));
          if (i % stride === 0) sampled.push(roundPt(t));
          s = C.step(s);
        }
        const lo = Math.min(...distances);
        const hi = Math.max(...distances);
        const expected = Math.abs(s.R - 2 * s.circles[0].r);
        return {
          radii: s.circles.map((c) => c.r),
          steps,
          turnsDegrees: steps * C.DELTA_DEG,
          sampledTouchingPoints: sampled,
          distanceFromTheBigCentre: {
            smallest: r3(lo),
            largest: r3(hi),
            expected: r3(expected),
            staysOnOneCircle: hi - lo < 1e-9,
          },
          equalRadii: s.circles[0].r === s.circles[1].r,
          cuspsOfARimPoint: s.circles.map((c) => cuspsFor(s.R, c.r)),
          closesAfterSteps: s.circles.map((c) => closesAfterSteps(s.R, c.r, C.DELTA_DEG)),
          describe: C.describe(s),
        };
      },
    },
  };
}

/**
 * What the core says about a position the page saved with Track.state:
 * the radii, whether the circles really touch (within a pixel, as the page
 * truncates to whole pixels), the ratios, the carried points and the cusp
 * count. A demo has no result.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Two Circles state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Two Circles position must be an object");
  const C = core();
  function bad(why: string): never {
    throw new Error(`saved Two Circles position: ${why}`);
  }

  const R = state.R;
  if (!finite(R) || R <= 0) bad(`"R" must be a positive number, got ${JSON.stringify(R)}`);

  const rawCenter = state.center;
  if (!isPlain(rawCenter) || !finite(rawCenter.x) || !finite(rawCenter.y)) {
    bad(`"center" must be a point with finite x and y, got ${JSON.stringify(rawCenter)}`);
  }
  const centerObj = rawCenter as Json;
  const O: Pt = { x: centerObj.x as number, y: centerObj.y as number };

  const rawRadii = state.radii;
  if (!Array.isArray(rawRadii) || rawRadii.length !== 2) {
    bad(`"radii" must be an array of two numbers, got ${JSON.stringify(rawRadii)}`);
  }
  const radii = rawRadii.map((v, i) => {
    if (!finite(v)) bad(`radii[${i}] must be a finite number, got ${JSON.stringify(v)}`);
    if (v <= 0 || v >= R) bad(`radii[${i}] must be between 0 and R = ${R} (exclusive), got ${v}`);
    return v;
  });

  const rawCenters = state.centers;
  if (!Array.isArray(rawCenters) || rawCenters.length !== 2) {
    bad(`"centers" must be an array of two points, got ${JSON.stringify(rawCenters)}`);
  }
  const centers = rawCenters.map((v, i) => {
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`centers[${i}] must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  });

  const time = state.time;
  if (!finite(time) || time < 0 || !Number.isInteger(time)) {
    bad(`"time" must be a whole number of steps >= 0, got ${JSON.stringify(time)}`);
  }
  const running = state.running;
  const fast = state.fast;
  if (typeof running !== "boolean") bad(`"running" must be true or false, got ${JSON.stringify(running)}`);
  if (typeof fast !== "boolean") bad(`"fast" must be true or false, got ${JSON.stringify(fast)}`);
  for (const key of ["rods", "circlesOn"]) {
    if (state[key] !== undefined && typeof state[key] !== "boolean") {
      bad(`"${key}" must be true or false when present, got ${JSON.stringify(state[key])}`);
    }
  }

  const rawPoints = state.points;
  if (!Array.isArray(rawPoints)) bad(`"points" must be an array, got ${JSON.stringify(rawPoints)}`);
  const points = rawPoints.map((v, i) => {
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`points[${i}] must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const p = v as Json;
    const hue = p.hue;
    if (hue !== undefined && !finite(hue)) bad(`points[${i}].hue must be a number when present, got ${JSON.stringify(hue)}`);
    return { x: p.x as number, y: p.y as number, hue: finite(hue) ? hue : 0 };
  });

  const s: TwoCirclesState = {
    R,
    center: O,
    circles: radii.map((r, i) => ({
      r,
      cx: centers[i].x,
      cy: centers[i].y,
      points: points.map((p) => ({ ...p })),
    })),
    time,
    running,
    fast,
    rods: state.rods !== false,
    circlesOn: state.circlesOn !== false,
    nextHue: 0,
    explored: false,
  };

  const [c1, c2] = s.circles;
  const toBigCentre = s.circles.map((c) => dist({ x: c.cx, y: c.cy }, O));
  const gapsToTheBigCircle = s.circles.map((c, i) => Math.abs(toBigCentre[i] - (s.R - c.r)));
  const centresApart = dist({ x: c1.cx, y: c1.cy }, { x: c2.cx, y: c2.cy });
  const gapBetweenCircles = Math.abs(centresApart - (c1.r + c2.r));
  const gapInTheSum = Math.abs(c1.r + c2.r - s.R);
  const touch = C.touchPoint(s);

  return {
    valid: true,
    bigRadius: s.R,
    boardRadius: C.R,
    centre: roundPt(O),
    radii: [c1.r, c2.r],
    equalRadii: c1.r === c2.r,
    ratio: { first: ratioOf(s.R, c1.r), second: ratioOf(s.R, c2.r) },
    tangency: {
      distanceFromTheCentre: toBigCentre.map(r3),
      expectedDistance: s.circles.map((c) => r3(s.R - c.r)),
      gapsToTheBigCircle: gapsToTheBigCircle.map(r3),
      centresApart: r3(centresApart),
      radiiSum: r3(c1.r + c2.r),
      gapBetweenCircles: r3(gapBetweenCircles),
      gapInTheSum: r3(gapInTheSum),
      withinAPixel: Math.max(...gapsToTheBigCircle, gapBetweenCircles, gapInTheSum) <= 1,
    },
    touchingPoint: {
      ...roundPt(touch),
      distanceFromTheCentre: r3(dist(touch, O)),
      expectedDistance: r3(Math.abs(s.R - 2 * c1.r)),
    },
    carriedPoints: points.map((p) => {
      const d1 = dist(p, { x: c1.cx, y: c1.cy });
      const d2 = dist(p, { x: c2.cx, y: c2.cy });
      return {
        ...roundPt(p),
        hue: p.hue,
        distanceToFirstCentre: r3(d1),
        distanceToSecondCentre: r3(d2),
        onFirstRim: Math.abs(d1 - c1.r) <= 0.5,
        onSecondRim: Math.abs(d2 - c2.r) <= 0.5,
        atTheTouchingPoint: Math.abs(d1 - c1.r) <= 0.5 && Math.abs(d2 - c2.r) <= 0.5,
      };
    }),
    cusps: {
      onFirstCircle: cuspsFor(s.R, c1.r),
      onSecondCircle: cuspsFor(s.R, c2.r),
    },
    unitMarks: 2 * 10,
    time: s.time,
    running: s.running,
    fast: s.fast,
    status: C.describe(s),
    result: C.result(s) ?? null,
    finished: null,
    note:
      "An exploration with no win or loss (a demo). The touching point is the only point on both circles: carried by either " +
      "circle it draws the same hypocycloid (double generation). A rim point has R/gcd(R, r) cusps; at equal radii that is 2 " +
      "and the curve is a diameter (Copernicus' theorem). The carried points are saved once per click and attached to both circles.",
  };
}
