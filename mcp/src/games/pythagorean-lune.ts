/*
 * run_game_logic actions and saved-position reader for Pythagorean Lune.
 *
 * The real core is pythagorean-lune/pythagorean-lune-core.js, copied verbatim
 * into src/generated/cores/ at build time; every number below is measured from
 * that core. A and B are the ends of a horizontal diameter of a circle and C
 * rides on that circle, so Thales' theorem makes angle ACB right. The core
 * erects three semicircles (AB, BC, CA) and subtracts the two circular
 * segments cut off by the AB half-disc from the leg half-discs to give the two
 * blue lunes; their total is the triangle's area. No value here is hard-coded:
 * areas, arcs, lengths and the isosceles move all come from the core.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Side = "AB" | "BC" | "CA";
type State = {
  width: number;
  height: number;
  center: Pt;
  radius: number;
  A: Pt;
  B: Pt;
  C: Pt;
  shade: boolean;
  explored: boolean;
  moves: number;
};
type Arc = {
  name: string;
  center: Pt;
  radius: number;
  start: number;
  value: number;
  end: number;
  screenStart: number;
  screenEnd: number;
  first: Pt;
  last: Pt;
};
type Areas = {
  legs: { BC: number; CA: number };
  hypotenuse: number;
  semicircles: { AB: number; BC: number; CA: number };
  segments: { BC: number; CA: number };
  lunes: { BC: number; CA: number };
  totalLunes: number;
  triangle: number;
  scale: number;
  gap: number;
};
type Compute = State & {
  arcs: Record<Side, Arc>;
  areas: Areas;
  lengths: { BC: number; CA: number };
  showRadius: boolean;
};
type Move = { type: string; point?: Pt; on?: boolean };

interface Core {
  WIDTH: number;
  HEIGHT: number;
  START_ANGLE: number;
  SWEEP: number;
  dist(p: Pt, q: Pt): number;
  start(options?: { width?: number; height?: number; C?: Pt; shade?: boolean }): State;
  arcs(s: State): Record<Side, Arc>;
  areas(s: State): Areas;
  compute(s: State): Compute;
  legalMoves(s: State): Move[];
  move(s: State, m: Move): State | null;
  result(s: State): "done" | null;
}

const core = (): Core => cores["pythagorean-lune"].PythagoreanLuneCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const close = (a: number, b: number, tol: number): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

const LUNE_TOL = 1e-9;
const PYTH_TOL = 1e-12;

const THEOREM_NOTE =
  "A half-disc on a side of length s has area pi*s^2/8, so a right triangle at C gives pi*BC^2/8 + pi*CA^2/8 = pi*AB^2/8 (Euclid VI.31 and the Pythagorean theorem). The AB half-disc cuts two segments from the leg half-discs; removing them leaves the two lunes on one side and the triangle on the other, so their areas add up exactly. scaledGap is the core's absolute lune-minus-triangle error divided by its scale, the number the page's logic test checked over thousands of positions.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`argument "${label}" must be [x, y] or { x, y }`);
    x = Number(raw[0]);
    y = Number(raw[1]);
  } else if (isPlain(raw)) {
    x = Number(raw.x);
    y = Number(raw.y);
  } else {
    throw new Error(`argument "${label}" must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${label}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function posArg(args: Json, key: string, fallback: number): number {
  const v = num(args, key, fallback);
  if (!(v > 0)) throw new Error(`argument "${key}" must be positive, got ${JSON.stringify(args[key])}`);
  return v;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

function countArg(args: Json, key: string, fallback: number): number {
  const v = num(args, key, fallback);
  if (!Number.isInteger(v) || v < 0) throw new Error(`argument "${key}" must be a non-negative integer`);
  return v;
}

/**
 * A real core state: a width and height, an optional C point or angleDegrees
 * around the circle (the applet's own opening position when neither is given),
 * a shading flag, and the page's move and explored counters.
 */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of positions and options");
  const width = Math.floor(posArg(args, "width", C.WIDTH));
  const height = Math.floor(posArg(args, "height", C.HEIGHT));
  const shade = boolArg(args, "shade", true);
  const opening = C.start({ width, height, shade });
  let wanted: Pt | undefined;
  if (args.C !== undefined && args.C !== null) {
    wanted = readPoint(args.C, "C");
  } else if (args.angleDegrees !== undefined && args.angleDegrees !== null) {
    const theta = (num(args, "angleDegrees") * Math.PI) / 180;
    wanted = {
      x: opening.center.x + opening.radius * Math.cos(theta),
      y: opening.center.y - opening.radius * Math.sin(theta),
    };
  }
  const s = wanted ? C.start({ width, height, C: wanted, shade }) : opening;
  s.moves = countArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** The core's isosceles move, used by two actions: C over the circle's centre. */
function isosceles(C: Core, args: Json): { opening: State; equal: State } {
  const opening = readState(C, args);
  const equal = C.move(opening, { type: "isosceles" });
  if (!equal) throw new Error("the core refused the isosceles move");
  return { opening, equal };
}

/** The three arcs the applet draws, including its signed start angles and pi sweep. */
function arcReading(g: Compute): Record<Side, unknown> {
  return Object.fromEntries((Object.keys(g.arcs) as Side[]).map((k) => {
    const a = g.arcs[k];
    return [k, {
      name: a.name,
      center: pt(a.center),
      radius: r6(a.radius),
      startAngle: r6(a.start),
      sweep: r6(a.value),
      endAngle: r6(a.end),
      screenStart: r6(a.screenStart),
      screenEnd: r6(a.screenEnd),
      from: pt(a.first),
      to: pt(a.last),
    }];
  })) as Record<Side, unknown>;
}

/** The areas common to the general actions, all read from the core. */
function areaReading(C: Core, s: State) {
  const g = C.compute(s);
  const a = g.areas;
  const rightAngleAtC = close(a.legs.BC ** 2 + a.legs.CA ** 2, a.hypotenuse ** 2, LUNE_TOL);
  return {
    g,
    a,
    rightAngleAtC,
    sides: { AB: r6(a.hypotenuse), BC: r6(a.legs.BC), CA: r6(a.legs.CA) },
    semicircles: { AB: r6(a.semicircles.AB), BC: r6(a.semicircles.BC), CA: r6(a.semicircles.CA) },
    segments: { BC: r6(a.segments.BC), CA: r6(a.segments.CA) },
    lunes: { BC: r6(a.lunes.BC), CA: r6(a.lunes.CA) },
    luneSum: r6(a.totalLunes),
    triangle: r6(a.triangle),
    scaledGap: a.gap / a.scale,
  };
}

const SAVED_ARGS = '{"angleDegrees":55}';

export function actions(): GameActions {
  return {
    lune_vs_triangle: {
      describe:
        "Put C on the circle through A and B (give C as [x, y] or { x, y }, or angleDegrees around the circle; omit both for the page's opening position, and width/height/shade may be set too), then let the real core draw the three semicircles and measure the two blue lunes and the triangle. It reports each lune, their sum, the triangle's area and the scaled gap between them, which is zero to floating-point precision: the lunes exactly fill the triangle. A non-finite point, a non-positive size or a bad flag is rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const { a, rightAngleAtC, sides, semicircles, segments, lunes, luneSum, triangle, scaledGap } =
          areaReading(C, s);
        return {
          C: pt(s.C),
          center: pt(s.center),
          radius: r6(s.radius),
          sides,
          semicircles,
          segments,
          lunes,
          luneSum,
          triangle,
          gap: sig(a.gap),
          scaledGap: sig(scaledGap),
          tolerance: LUNE_TOL,
          equalsTriangle: scaledGap < LUNE_TOL,
          rightAngleAtC,
          result: C.result(s),
          note: `${THEOREM_NOTE} C is constrained onto the core's circle, so angle ACB stays right and the claim holds at every position.`,
        };
      },
    },

    semicircle_pythagoras: {
      describe:
        "At the same C position, compare the areas of the three half-discs the applet draws on AB, BC and CA. Because the triangle is right at C, the two leg semicircles add to exactly the one on the hypotenuse; the action prints the side squares as well, so the Pythagorean identity and its circle-area consequence can both be checked. Arguments are as in lune_vs_triangle (C or angleDegrees, width, height, shade).",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const { a, sides, semicircles } = areaReading(C, s);
        const legSum = a.semicircles.BC + a.semicircles.CA;
        const diff = legSum - a.semicircles.AB;
        const rel = Math.abs(diff) / a.semicircles.AB;
        return {
          C: pt(s.C),
          sides,
          squaredSides: {
            BC: r6(a.legs.BC ** 2),
            CA: r6(a.legs.CA ** 2),
            legsSum: r6(a.legs.BC ** 2 + a.legs.CA ** 2),
            AB: r6(a.hypotenuse ** 2),
          },
          semicircles,
          legSemicircleSum: r6(legSum),
          hypotenuseSemicircle: r6(a.semicircles.AB),
          difference: sig(diff),
          relativeDifference: sig(rel),
          tolerance: PYTH_TOL,
          holds: rel < PYTH_TOL,
          note:
            `Since BC^2 + CA^2 = AB^2 here, multiplying by pi/8 gives semicircle(BC) + semicircle(CA) = semicircle(AB): ${r6(legSum)} against ${r6(a.semicircles.AB)} in square board units. ` +
            "This is Euclid VI.31, the step that makes the lune equality possible.",
        };
      },
    },

    isosceles_lunes: {
      describe:
        "Apply the core's Make lunes equal move, which puts C directly above the circle's centre, and measure the picture with arguments as in lune_vs_triangle (optional C, angleDegrees, width, height, shade). There BC = CA, so the two lunes are equal and each is exactly half the triangle; the action also reports the opening position, where the lunes are unequal, so the special case can be compared with a general one.",
      args: "{}",
      run: (args) => {
        const C = core();
        const { opening, equal } = isosceles(C, args);
        const ia = areaReading(C, equal);
        const oa = areaReading(C, opening);
        if (!(ia.a.triangle > 0)) throw new Error("the isosceles picture has zero area; move A and B apart");
        const tol = LUNE_TOL;
        return {
          C: pt(equal.C),
          center: pt(equal.center),
          radius: r6(equal.radius),
          legs: { BC: r6(ia.a.legs.BC), CA: r6(ia.a.legs.CA) },
          legsEqual: close(ia.a.legs.BC, ia.a.legs.CA, tol),
          lunes: ia.lunes,
          lunesEqual: close(ia.a.lunes.BC, ia.a.lunes.CA, tol),
          triangle: ia.triangle,
          eachLuneOverTriangle: r6(ia.a.lunes.BC / ia.a.triangle),
          stillFillsTriangle: ia.scaledGap < tol,
          opening: {
            C: pt(opening.C),
            sides: oa.sides,
            lunes: oa.lunes,
            lunesEqual: close(oa.a.lunes.BC, oa.a.lunes.CA, tol),
          },
          moves: equal.moves,
          result: C.result(equal),
          note:
            "With C over the centre the legs are equal, so the two half-discs on them are equal and the segments cut from the hypotenuse's half-disc are equal too; each lune is therefore half of the triangle. Away from that vertical line the lunes differ, though their sum is still the triangle. There is nothing to win or lose: the core reports this illustration as done once it has been changed.",
        };
      },
    },

    fauvel_construction: {
      describe:
        "Check the page's second construction at the core's isosceles position: write the equal leg as a, so the base is a*sqrt(2). The core's small segment should be pi*a^2/8 - a^2/4, the part of the base half-disc outside the triangle should be pi*a^2/4 - a^2/2 (twice that), the remaining lune a^2/4, and the triangle a^2/2. Arguments are as in lune_vs_triangle; every formula is compared with a value the core actually measured.",
      args: "{}",
      run: (args) => {
        const C = core();
        const { equal } = isosceles(C, args);
        const { a, sides, segments, lunes, triangle } = areaReading(C, equal);
        const leg = a.legs.BC;
        const a2 = leg * leg;
        const smallClosed = (Math.PI * a2) / 8 - a2 / 4;
        const thirdClosed = (Math.PI * a2) / 4 - a2 / 2;
        const luneClosed = a2 / 4;
        const triangleClosed = a2 / 2;
        const thirdFromCore = a.segments.BC + a.segments.CA;
        const tol = LUNE_TOL;
        return {
          C: pt(equal.C),
          leg: r6(leg),
          base: sides.AB,
          baseOverLeg: r6(a.hypotenuse / leg),
          baseIsLegTimesSqrt2: close(a.hypotenuse, leg * Math.SQRT2, tol),
          smallSegment: {
            fromCore: r6(a.segments.BC),
            closedForm: r6(smallClosed),
            matches: close(a.segments.BC, smallClosed, tol),
          },
          thirdSegment: {
            fromCore: r6(thirdFromCore),
            closedForm: r6(thirdClosed),
            twiceSmall: close(thirdFromCore, 2 * a.segments.BC, tol),
            matches: close(thirdFromCore, thirdClosed, tol),
          },
          lune: {
            fromCore: r6(a.lunes.BC),
            closedForm: r6(luneClosed),
            matches: close(a.lunes.BC, luneClosed, tol),
          },
          triangle: {
            fromCore: r6(a.triangle),
            closedForm: r6(triangleClosed),
            matches: close(a.triangle, triangleClosed, tol),
          },
          printedSegments: segments,
          printedLunes: lunes,
          printedTriangle: triangle,
          note:
            `With leg ${r6(leg)} the core's base is ${sides.AB}, a factor ${r6(a.hypotenuse / leg)} of the leg. ` +
            "The two small segments are equal and their sum is the part of the base half-disc outside the triangle, exactly twice one of them; subtracting one from the leg half-disc leaves a lune of a^2/4, half the a^2/2 triangle. " +
            "This is Hippocrates' quadrature of the lune in its isosceles case.",
        };
      },
    },
  };
}

/** A state built from the fields the page saved, with finite-value checks. */
function savedState(C: Core, state: Json): State {
  const A = readPoint(state.A, "saved A");
  const B = readPoint(state.B, "saved B");
  const Cp = readPoint(state.C, "saved C");
  const center = readPoint(state.center, "saved center");
  const radius = posArg(state, "radius", C.dist(center, A));
  return {
    width: Math.floor(posArg(state, "width", C.WIDTH)),
    height: Math.floor(posArg(state, "height", C.HEIGHT)),
    center,
    radius,
    A,
    B,
    C: Cp,
    shade: boolArg(state, "shade", true),
    explored: boolArg(state, "explored", false),
    moves: countArg(state, "moves", 0),
  };
}

/** Echo what Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pythagorean Lune state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Pythagorean Lune position must be an object");
  const C = core();
  try {
    const s = savedState(C, state);
    const { g, a, rightAngleAtC, sides, semicircles, segments, lunes, luneSum, triangle, scaledGap } =
      areaReading(C, s);
    const rebuilt = C.start({ width: s.width, height: s.height, C: s.C, shade: s.shade });
    const matchesCore =
      pt(rebuilt.center)!.x === pt(s.center)!.x && pt(rebuilt.center)!.y === pt(s.center)!.y &&
      r6(rebuilt.radius) === r6(s.radius) &&
      pt(rebuilt.A)!.x === pt(s.A)!.x && pt(rebuilt.A)!.y === pt(s.A)!.y &&
      pt(rebuilt.B)!.x === pt(s.B)!.x && pt(rebuilt.B)!.y === pt(s.B)!.y;
    return {
      stateVersion,
      width: s.width,
      height: s.height,
      center: pt(s.center),
      radius: r6(s.radius),
      A: pt(s.A),
      B: pt(s.B),
      C: pt(s.C),
      shade: s.shade,
      explored: s.explored,
      moves: s.moves,
      geometryMatchesCore: matchesCore,
      reading: {
        board: { width: rebuilt.width, height: rebuilt.height, center: pt(rebuilt.center), radius: r6(rebuilt.radius) },
        sides,
        rightAngleAtC,
        semicircles,
        segments,
        lunes,
        luneSum,
        triangle,
        gap: sig(a.gap),
        scaledGap: sig(scaledGap),
        tolerance: LUNE_TOL,
        equalsTriangle: scaledGap < LUNE_TOL,
        arcs: arcReading(g),
        showRadius: g.showRadius,
        result: C.result(s),
      },
      note:
        "Track.state saved the board size, the circle's centre and radius, the points A, B and C, the shading and explored flags and the move count. " +
        "The core rebuilds the three semicircles and their signed start angles from those values and re-measures the side squares, the two segments, the two lunes and the triangle; geometryMatchesCore says whether the saved A, B, centre and radius are the ones the core derives from the board size. " +
        `${THEOREM_NOTE}`,
    };
  } catch (err) {
    return {
      ...state,
      stateVersion,
      valid: false,
      error: err instanceof Error ? err.message : String(err),
      note:
        "A saved Pythagorean Lune position needs finite numeric x and y for A, B, C and the circle's centre, a positive radius, width and height, a boolean shade and explored flag, and a non-negative integer move count.",
    };
  }
}
