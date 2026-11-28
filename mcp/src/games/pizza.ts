/*
 * run_game_logic actions and saved-position reader for Pizza.
 *
 * The real core is pizza/pizza-core.js, copied into src/generated/cores/ at
 * build time. Three draggable corners make a triangle; each side is the
 * diameter of a semicircle pizza. CheckColors sorts the three squared sides
 * and, with its 3% band, says whether the large pizza, the two smaller ones,
 * or neither gives more area. Because a half-disc on diameter d has area
 * pi*d^2/8, that comparison is the law-of-cosines acute/right/obtuse test.
 * The core's pizzaDecision compares squared radii for the equal-area crust
 * question and for the pizzeria's $20 example. Every number printed below is
 * measured or recomputed with that core; see _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Corner = "A" | "B" | "C";
type Pts = { A: Pt; B: Pt; C: Pt };
type State = Pts & { preset: string | null; moves: number };
type Verdict = "large" | "pair" | "tie";
type Evaluate = {
  squares: number[];
  sorted: number[];
  smallSum: number;
  tolerance: number;
  kind: Verdict;
  kindIndex: number;
  ranks: number[];
  colors: string[];
};
type Semicircle = {
  side: string;
  center: Pt;
  radius: number;
  startDeg: number;
  sweepDeg: number;
  rank: number;
  squared: number;
  color: string;
};
type Move = { type: string; name?: string; point?: Pt };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  EDGE: number;
  TOLERANCE: number;
  HANDLES: string[];
  SIDES: { name: string; p: Corner; q: Corner; away: Corner }[];
  PRESETS: Record<string, { label: string; points: Pts }>;
  KINDS: string[];
  start(): State;
  move(state: State, m: Move): State | null;
  result(state: State): string | null;
  evaluate(a: Pt, b: Pt, c: Pt): Evaluate;
  semicircles(state: State): Semicircle[];
  dist(a: Pt, b: Pt): number;
  pizzaDecision(rSmall: number, rMedium: number, rLarge: number): Verdict;
};

const core = (): Core => cores["pizza"].PizzaCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null => (Number.isFinite(v) ? Number(v.toExponential(3)) : null);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const CORNERS: Corner[] = ["A", "B", "C"];

const AREA_NOTE =
  "A half-circle with diameter d has area pi*d^2/8, so the common factor pi/8 drops out of the comparison: squared sides stand for pizza areas. CheckColors compares the largest squared side with the sum of the other two, allowing a tolerance of TOLERANCE times that sum. Outside the band this is exactly the law-of-cosines test: a largest side squared below the sum of the other squares means an acute triangle and the two smaller pizzas win, above means obtuse and the large pizza wins, and equality is a right triangle with equal areas.";
const BAND_NOTE =
  "These isosceles triangles keep two sides equal and change the third, so the two smaller squares add to a fixed number. The core calls a tie for every largest square from that sum up to sum*(1 + TOLERANCE): the applet's 3% band paints slightly acute triangles green, where the exact pizza comparison says the two smaller pizzas give more. A largest square beyond the sum is called large by both rules. Each triangle is placed with ordinary coordinates and measured by the core's own CheckColors, not by a separate copy of the rule.";
const CRUST_NOTE =
  "For equal pizza areas, rLarge^2 = rSmall^2 + rMedium^2, so the core's pizzaDecision returns a tie and the triangle inequality gives rLarge <= rSmall + rMedium. Multiply by 2*pi: the circumference of the large pizza is never longer than the two smaller circumferences together, and the inequality is strict unless one smaller radius is zero. The grid scan checks that no positive-radius pair reverses it.";
const BUDGET_NOTE =
  "Area per dollar is a weighted average: mixing two sizes gives a ratio strictly between their ratios unless they are equal, so a mixed purchase never beats the better single size on ratio alone. A fixed budget still changes which purchases exist. The enumeration uses only whole pizzas that spend the budget exactly; each bundle's total area is compared with the best bundle through the core's equal-area comparison on equivalent radii sqrt(area/pi) (pi is the common factor), so coreAreaVsBest is tie for the best bundle and large for a smaller one.";
const POSITION_NOTE =
  "Track.state saved the three draggable corners, the preset name (or null) and the move count. The core rebuilds the same picture and re-measures its squared sides, CheckColors verdict and semicircle arcs from those numbers. ";

/** A corner argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    [x, y] = [Number(v[0]), Number(v[1])];
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  return n;
}

function countArg(args: Json, key: string, fallback: number, max: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < 0 || n > max) {
    throw new Error(`argument "${key}" must be a whole number from 0 to ${max}, got ${JSON.stringify(args[key])}`);
  }
  return n;
}

function positiveArg(args: Json, key: string, fallback: number): number {
  const n = numArg(args, key, fallback);
  if (n <= 0) throw new Error(`argument "${key}" must be positive, got ${JSON.stringify(args[key])}`);
  return n;
}

/** A real core state: optional preset supplies the opening corners. */
function makeState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of corners, numbers and options");
  let s = C.start();
  const preset = args.preset;
  if (preset !== undefined && preset !== null) {
    if (typeof preset !== "string" || !Object.prototype.hasOwnProperty.call(C.PRESETS, preset)) {
      throw new Error(`argument "preset" must be one of ${Object.keys(C.PRESETS).join(", ")}, got ${JSON.stringify(preset)}`);
    }
    const next = C.move(s, { type: "preset", name: preset });
    if (!next) throw new Error(`argument "preset" was refused by the core: ${preset}`);
    s = next;
  }
  for (const name of CORNERS) {
    if (args[name] === undefined || args[name] === null) continue;
    const next = C.move(s, { type: "point", name, point: pointArg(args, name, s[name]) });
    if (!next) throw new Error(`the core refused corner ${name}`);
    s = next;
  }
  return s;
}

/** The saved position is plain JSON; restore it into a real core state. */
function savedState(C: Core, state: Json): State {
  if (!isPlain(state)) throw new Error("saved state must be an object of corners, preset and moves");
  const s = C.start();
  for (const name of CORNERS) s[name] = pointArg(state, name, s[name]);
  const preset = state.preset;
  if (preset !== null && preset !== undefined) {
    if (typeof preset !== "string" || !Object.prototype.hasOwnProperty.call(C.PRESETS, preset)) {
      throw new Error(`saved field "preset" must be null or a named preset, got ${JSON.stringify(preset)}`);
    }
    s.preset = preset;
  } else {
    s.preset = null;
  }
  s.moves = countArg(state, "moves", 0, 1e6);
  return s;
}

/** Everything the core can say about one triangle of pizza diameters. */
function reading(C: Core, s: State) {
  const e = C.evaluate(s.A, s.B, s.C);
  const slices = C.semicircles(s);
  const exact = C.pizzaDecision(
    Math.sqrt(e.sorted[0]), Math.sqrt(e.sorted[1]), Math.sqrt(e.sorted[2]),
  );
  const bySide = <T>(value: (slice: Semicircle) => T): Record<string, T> =>
    Object.fromEntries(slices.map((slice) => [slice.side, value(slice)]));
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    corners: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    preset: s.preset,
    moves: s.moves,
    squaredSides: bySide((slice) => r6(slice.squared)),
    sortedSquares: e.sorted.map(r6),
    smallerSquaresSum: r6(e.smallSum),
    tieBand: {
      percent: C.TOLERANCE * 100,
      width: r6(e.tolerance),
      largestSquareUpTo: r6(e.smallSum * (1 + C.TOLERANCE)),
    },
    applet: { kind: e.kind, colors: bySide((slice) => slice.color) },
    exactLawOfCosines: exact,
    agreesWithExact: e.kind === exact,
    slices: slices.map((slice) => ({
      side: slice.side,
      center: pt(slice.center),
      radius: r6(slice.radius),
      startDeg: slice.startDeg,
      sweepDeg: slice.sweepDeg,
      rank: slice.rank,
      color: slice.color,
    })),
    result: C.result(s),
  };
}

/** A triangle with sides side, side and sqrt(largestSquared), measured by the core. */
function bandRow(C: Core, side: number, largestSquared: number) {
  const A = { x: 0, y: 0 };
  const B = { x: side, y: 0 };
  const x = (2 * side * side - largestSquared) / (2 * side);
  const y2 = side * side - x * x;
  if (!(y2 > 0)) {
    throw new Error(`argument "largestSquared" needs a value below ${r6(4 * side * side)}, got ${largestSquared}`);
  }
  const Cc = { x, y: Math.sqrt(y2) };
  const e = C.evaluate(A, B, Cc);
  const exact = C.pizzaDecision(
    Math.sqrt(e.sorted[0]), Math.sqrt(e.sorted[1]), Math.sqrt(e.sorted[2]),
  );
  return {
    largestSquared,
    largestSide: r6(Math.sqrt(largestSquared)),
    smallerSquaresSum: r6(e.smallSum),
    tieBandWidth: r6(e.tolerance),
    appletKind: e.kind,
    exactKind: exact,
    agrees: e.kind === exact,
    colors: e.colors,
  };
}

const COMPARE_ARGS = '{"preset":"right"}';
const BAND_ARGS = '{"side":10,"largestSquared":[193,194,199,200,201,208]}';
const CRUST_ARGS = '{"rSmall":3,"rMedium":4}';
const BUDGET_ARGS = '{"budget":20,"smallPrice":4,"smallArea":25,"largePrice":12,"largeArea":80,"limit":20}';

export function actions(): GameActions {
  return {
    compare_areas: {
      describe:
        "With an optional preset (acute, right or obtuse) or three corners A, B, C (each [x, y] or { x, y } on the 500 by 450 board), run the applet's real CheckColors on the triangle whose sides are the pizza diameters. It reports the three squared sides, their sorted order, the 3% tie band, the coloured slices the page draws and the exact law-of-cosines verdict from the core's equal-area comparison. The sample is the right-triangle preset, where the two rules agree on equal areas.",
      args: COMPARE_ARGS,
      run: (args) => {
        const C = core();
        const s = makeState(C, args);
        return { focus: "pizza areas and the law of cosines", ...reading(C, s), note: AREA_NOTE };
      },
    },

    tolerance_band: {
      describe:
        "Build isosceles triangles with two sides of a chosen length (default 10) and a variable third side given by its square in largestSquared (default [193, 194, 199, 200, 201, 208]), then measure each with the real core. It shows the applet's tie band from the sum of the two smaller squares up to 3% above it and flags where that painting disagrees with the exact pizza comparison: slightly acute triangles inside the band are painted as ties even though the two smaller pizzas give more. Every largest square must be positive and less than (2*side)^2 so the three sides form a triangle.",
      args: BAND_ARGS,
      run: (args) => {
        const C = core();
        const side = positiveArg(args, "side", 10);
        const raw = args.largestSquared;
        const values = raw === undefined || raw === null
          ? [193, 194, 199, 200, 201, 208]
          : Array.isArray(raw) ? raw.map((v) => Number(v)) : [];
        if (values.length === 0 || values.length > 12) {
          throw new Error('argument "largestSquared" must be an array of 1 to 12 numbers');
        }
        const rows = values.map((v) => {
          if (!Number.isFinite(v) || v <= 0) {
            throw new Error(`argument "largestSquared" needs positive finite numbers, got ${JSON.stringify(v)}`);
          }
          return bandRow(C, side, v);
        });
        const sum = 2 * side * side;
        return {
          focus: "the applet's three-per-cent tie band",
          side: r6(side),
          smallerSquaresSum: r6(sum),
          tieBand: {
            percent: C.TOLERANCE * 100,
            from: r6(sum),
            upTo: r6(sum * (1 + C.TOLERANCE)),
          },
          rows,
          ties: rows.filter((row) => row.appletKind === "tie").length,
          disagreements: rows.filter((row) => !row.agrees),
          note: BAND_NOTE,
        };
      },
    },

    crust_inequality: {
      describe:
        "For two equal-area pizzas of radii rSmall and rMedium (default 3 and 4), take rLarge = hypot(rSmall, rMedium) and use the real core's pizzaDecision to confirm the areas tie, then compare the circumferences 2*pi*rLarge with 2*pi*(rSmall + rMedium). It reports the crust saved by the large pizza, the zero-radius case where the two circumferences really are equal, and a grid scan showing the inequality never reverses for positive radii.",
      args: CRUST_ARGS,
      run: (args) => {
        const C = core();
        const small = numArg(args, "rSmall", 3);
        const medium = numArg(args, "rMedium", 4);
        if (small < 0 || medium < 0) {
          throw new Error('arguments "rSmall" and "rMedium" must be non-negative radii');
        }
        const large = C.dist({ x: 0, y: 0 }, { x: small, y: medium });
        const decision = C.pizzaDecision(small, medium, large);
        const largeCrust = 2 * Math.PI * large;
        const pairCrust = 2 * Math.PI * (small + medium);
        let nonTies = 0, worstExcess = -Infinity;
        for (let s = 0; s <= 12; s++) {
          for (let m = 0; m <= 12; m++) {
            const l = C.dist({ x: 0, y: 0 }, { x: s, y: m });
            if (C.pizzaDecision(s, m, l) !== "tie") nonTies++;
            worstExcess = Math.max(worstExcess, l - (s + m));
          }
        }
        const zeroLarge = C.dist({ x: 0, y: 0 }, { x: 0, y: medium });
        return {
          focus: "same area, different crust",
          radii: { small: r6(small), medium: r6(medium), large: r6(large) },
          areaEquality: {
            smallerSquaresSum: r6(small * small + medium * medium),
            largeSquare: r6(large * large),
            decision,
            areasTie: decision === "tie",
          },
          circumference: {
            large: r6(largeCrust),
            smallerPair: r6(pairCrust),
            savedByLarge: r6(pairCrust - largeCrust),
            largeIsShorter: largeCrust < pairCrust,
          },
          zeroRadiusCase: {
            radii: { small: 0, medium: r6(medium), large: r6(zeroLarge) },
            decision: C.pizzaDecision(0, medium, zeroLarge),
            circumferencesEqual: 2 * Math.PI * zeroLarge === 2 * Math.PI * medium,
          },
          gridScan: {
            pairs: 13 * 13,
            nonTies,
            worstLargeMinusSum: sig(worstExcess),
            inequalityNeverReverses: nonTies === 0 && worstExcess <= 1e-12,
          },
          note: CRUST_NOTE,
        };
      },
    },

    pizza_per_buck: {
      describe:
        "With a budget (default $20) and two pizza sizes (25 in^2 for $4 and 80 in^2 for $12), enumerate every purchase of whole pizzas that spends the budget exactly, report each bundle's area and area per dollar, and rank the bundles with the core's equal-area comparison. It also shows the weighted-average ratio of a mixed purchase and why the better-looking 80/12 ratio cannot be bought with the whole budget. Prices and areas must be positive and the counts are capped by limit (default 20).",
      args: BUDGET_ARGS,
      run: (args) => {
        const C = core();
        const budget = positiveArg(args, "budget", 20);
        const smallPrice = positiveArg(args, "smallPrice", 4);
        const smallArea = positiveArg(args, "smallArea", 25);
        const largePrice = positiveArg(args, "largePrice", 12);
        const largeArea = positiveArg(args, "largeArea", 80);
        const limit = countArg(args, "limit", 20, 100);
        const ways: { small: number; large: number; spend: number; area: number; perDollar: number }[] = [];
        for (let small = 0; small <= limit; small++) {
          for (let large = 0; large <= limit; large++) {
            const spend = small * smallPrice + large * largePrice;
            if (Math.abs(spend - budget) < 1e-9) {
              const area = small * smallArea + large * largeArea;
              ways.push({ small, large, spend: r6(spend), area: r6(area), perDollar: r6(area / budget) });
            }
          }
        }
        if (ways.length === 0) {
          throw new Error(`no whole-pizza purchase spends exactly ${budget} with these prices`);
        }
        const bestArea = Math.max(...ways.map((w) => w.area));
        const smallRatio = smallArea / smallPrice;
        const largeRatio = largeArea / largePrice;
        const mixedRatio = (smallArea + largeArea) / (smallPrice + largePrice);
        const best = ways.find((w) => w.area === bestArea)!;
        return {
          focus: "best pizza per buck on a fixed budget",
          budget: r6(budget),
          sizes: {
            small: { price: r6(smallPrice), area: r6(smallArea), perDollar: r6(smallRatio) },
            large: { price: r6(largePrice), area: r6(largeArea), perDollar: r6(largeRatio) },
          },
          affordableWholeLargePizzas: Number.isInteger(budget / largePrice),
          weightedAverageRatio: {
            oneOfEach: r6(mixedRatio),
            strictlyBetween: Math.min(smallRatio, largeRatio) < mixedRatio && mixedRatio < Math.max(smallRatio, largeRatio),
          },
          ways: ways.map((w) => ({
            ...w,
            coreAreaVsBest: C.pizzaDecision(
              0, Math.sqrt(w.area / Math.PI), Math.sqrt(bestArea / Math.PI),
            ),
          })),
          best: { small: best.small, large: best.large, area: best.area, perDollar: best.perDollar },
          note: BUDGET_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pizza state version ${stateVersion}`);
  const C = core();
  const s = savedState(C, state);
  return {
    stateVersion,
    // Exactly the fields the page passes to Track.state(state).
    A: pt(s.A),
    B: pt(s.B),
    C: pt(s.C),
    preset: s.preset,
    moves: s.moves,
    // The core's reading of the same picture.
    reading: {
      ...reading(C, s),
      note: POSITION_NOTE + AREA_NOTE,
    },
  };
}
