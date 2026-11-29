/*
 * run_game_logic actions and saved-position reader for Pythagoras by Similarity.
 *
 * The real core is pythagoras-by-similarity/pythagoras-by-similarity-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by it. Coordinates are the page's 560 x 500 SVG board, y downward.
 * The angle at C stays right: A rides C's row and B rides C's column. On the
 * three sides stand three similar houses, each a square living room plus a
 * right-triangle attic; the two small attics fill the big one, so the two
 * living rooms do too. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { A: Pt; B: Pt; C: Pt; hint: boolean; moves: number; explored: boolean };
type Suite = { key: string; color: string; side: number; living: number; attic: number; sideSquared: number };
type House = {
  index: number; side: number; angle: number; flag: number;
  square: Pt[]; attic: Pt[]; apex: Pt;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt;
  a: number; b: number; c: number; noDraw: boolean;
  D: Pt; Dp: Pt; houses: House[];
  orientation: number; signedAngle: number; gap: number;
  [key: string]: unknown;
};
type Measurements = {
  a: number; b: number; c: number;
  squares: number[]; attics: number[];
  squareSum: number; hypotenuseSquare: number;
  atticSum: number; hypotenuseAttic: number;
  triangleParts: number; triangleArea: number; roofParts: number;
  m: number[]; livingOverAttic: number[];
  rightAngleDot: number; noDraw: boolean;
};
type HintPieces = {
  ACD: Pt[]; BCD: Pt[]; altitude: Pt[]; bigSquare: Pt[];
  roofLeft: Pt[]; roofRight: Pt[]; roofSplit: Pt[];
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number; MIN_LEG: number; HALF_PI: number;
  HOUSE_BASE_Y: number; START: { A: Pt; B: Pt; C: Pt };
  start(options?: Json): State;
  legalMoves(state: State): Json[];
  move(state: State, move: Json): State | null;
  result(state: State): string | null;
  compute(state: State): Geometry;
  areas(state: State): Suite[];
  hintPieces(state: State): HintPieces | null;
  measurements(state: State): Measurements;
  samPerimeter(small?: number, big?: number): number;
  alternateRatio(a: number, b: number, c: number, d: number): { direct: number; alternate: number };
  finite(p: Pt | null | undefined): boolean;
  area(points: Pt[]): number;
};

const core = (): Core =>
  cores["pythagoras-by-similarity"].PythagorasBySimilarityCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;
const close = (x: number, y: number, scale = 1): boolean =>
  Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= TOL * Math.max(1, scale);

/** A corner as the page saves it ({ x, y }) or as a tutor argument ([x, y]). */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number;
  let y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function intArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 1e6) {
    throw new Error(`argument "${key}" must be an integer from 0 to 1000000, got ${JSON.stringify(v)}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false`);
  return v;
}

/**
 * A real core state; omitted corners use the applet's opening picture. The
 * core clamps corners to the board and forces A into C's row and B into C's
 * column, so the angle at C stays right whatever the caller supplies.
 */
function readState(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const s = C.start({
    A: pointArg(args, "A", C.START.A),
    B: pointArg(args, "B", C.START.B),
    C: pointArg(args, "C", C.START.C),
    hint: boolArg(args, "hint", false),
  });
  s.moves = intArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** Reject a picture the applet's two-pixel guard would not draw. */
function measurable(C: Core, s: State, where: string): { g: Geometry; M: Measurements } {
  const g = C.compute(s);
  const M = C.measurements(s);
  const numbers = [
    g.a, g.b, g.c, M.squareSum, M.hypotenuseSquare, M.atticSum,
    M.hypotenuseAttic, M.triangleParts, M.triangleArea, M.roofParts,
    ...M.squares, ...M.attics, ...M.m, ...M.livingOverAttic,
  ];
  if (g.noDraw || !numbers.every(Number.isFinite)) {
    throw new Error(`${where}: a short side or a degenerate house leaves nothing to measure`);
  }
  return { g, M };
}

/** What every action and position() says about one picture. */
function reading(C: Core, s: State, M: Measurements) {
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      a: r6(M.a), b: r6(M.b), c: r6(M.c),
      rightAngleAt: "C", rightAngleDot: r6(M.rightAngleDot),
    },
    options: { hint: s.hint, moves: s.moves, explored: s.explored },
    result: C.result(s),
    drawable: !M.noDraw,
  };
}

const FACTOR_NOTE =
  "Each attic is a right triangle with roof angles alpha and 90 - alpha (alpha at B), so its area on a side of length s is m s² with m = sin(2 alpha)/4. The core measures all three attics and their living rooms: living/attic = 1/m is the same for every house, which is Euclid VI.31's constant-ratio claim.";
const HOUSES_NOTE =
  "The altitude from C cuts the big right triangle into two smaller copies of itself, so their areas add. Multiplying by the common attic factor gives m a² + m b² = m c², and dividing by m gives a² + b² = c²; the core measures the living rooms and attics directly rather than assuming the identity.";
const FIT_NOTE =
  "Show hint only colours a cut the construction already contains: D is the foot of the altitude on AB and Dp its image on the big roof. The core's hint pieces have triangle areas that add to the whole right triangle, and roof pieces that add to the blue attic and match the red and yellow attics one by one.";
const GUARD_NOTE =
  "The applet's Compute stops drawing when either short side is under two board pixels. The core still returns a geometry with noDraw set, so this action sweeps a leg towards zero and reports the actual switch-over, including whether the three attic apexes are finite.";
const POSITION_NOTE =
  "Track.state saves the three right-angle-constrained corners, the hint flag, the move count and the explored flag. The core rebuilds the three houses from that picture and re-measures the common attic factor, the two area sums and the altitude split. ";

/** Example: the saved position from porting/live-fixtures/pythagoras-by-similarity.json. */
const SAVED_ARGS =
  '{"A":{"x":213,"y":166},"B":{"x":140,"y":83},"C":{"x":140,"y":166},' +
  '"hint":false,"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    common_area_factor: {
      describe:
        "Measure the one attic-to-living-room ratio with the real core. Optional A, B and C are { x, y } or [x, y] on the 560 x 500 board (y downward), with A in C's row and B in C's column; hint, moves and explored are optional saved fields. The action reports each house's m = attic/side² against sin(2α)/4 from the core's angle at B, and its living/attic ratio against 1/m.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const { g, M } = measurable(C, s, "argument");
        const suites = C.areas(s);
        const alpha = Math.abs(g.signedAngle);
        const formula = Math.sin(2 * alpha) / 4;
        const reciprocal = 1 / formula;
        const houses = suites.map((h, i) => ({
          key: h.key,
          color: h.color,
          side: r6(h.side),
          living: r6(h.living),
          attic: r6(h.attic),
          m: r6(M.m[i]),
          mExpected: r6(formula),
          mResidual: sig(M.m[i] - formula),
          livingOverAttic: r6(M.livingOverAttic[i]),
          ratioExpected: r6(reciprocal),
          livingIsSideSquared: close(h.living, h.sideSquared, h.sideSquared),
          atticIsMSideSquared: close(h.attic, formula * h.sideSquared, h.sideSquared),
          ratioIsReciprocal: close(M.livingOverAttic[i], reciprocal, reciprocal),
        }));
        return {
          ...reading(C, s, M),
          alphaAtB: r6(alpha),
          mFromFormula: r6(formula),
          mFromCore: M.m.map(r6),
          houses,
          checks: {
            livingRoomsAreSideSquared: suites.every((h) => close(h.living, h.sideSquared, h.sideSquared)),
            allMAreSin2AlphaOverFour: M.m.every((m) => close(m, formula, formula)),
            allRatiosAreReciprocal: M.livingOverAttic.every((v) => close(v, reciprocal, reciprocal)),
          },
          tolerance: TOL,
          note: FACTOR_NOTE,
        };
      },
    },

    three_house_identity: {
      describe:
        "Check the three-house area identity with the real core. A, B, C, hint, moves and explored are optional and validated as in common_area_factor. The action reports a² + b² against c², the two living rooms against the blue one, the two attics against the blue attic, and the triangle's altitude split; every sum comes from the core's measured areas.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const { M } = measurable(C, s, "argument");
        const a2 = M.a * M.a, b2 = M.b * M.b, c2 = M.c * M.c;
        const sidesSquared = [a2, b2, c2];
        return {
          ...reading(C, s, M),
          sidesSquared: sidesSquared.map(r6),
          livingRooms: {
            red: r6(M.squares[0]), yellow: r6(M.squares[1]), blue: r6(M.squares[2]),
            sum: r6(M.squareSum), blueTarget: r6(M.hypotenuseSquare),
            sumMatchesBlue: close(M.squareSum, M.hypotenuseSquare, c2),
            pythagorasResidual: sig(a2 + b2 - c2),
            pythagoras: close(a2 + b2, c2, c2),
          },
          attics: {
            red: r6(M.attics[0]), yellow: r6(M.attics[1]), blue: r6(M.attics[2]),
            sum: r6(M.atticSum), blueTarget: r6(M.hypotenuseAttic),
            sumMatchesBlue: close(M.atticSum, M.hypotenuseAttic, c2),
            eachIsMSideSquared: M.attics.every((attic, i) => close(attic, M.m[i] * sidesSquared[i], c2)),
          },
          altitudeSplit: {
            area: r6(M.triangleArea), parts: r6(M.triangleParts),
            partsMatchArea: close(M.triangleParts, M.triangleArea, c2),
          },
          tolerance: TOL,
          note: HOUSES_NOTE,
        };
      },
    },

    attic_fit: {
      describe:
        "Re-measure the hint's split with the real core. A, B, C, hint, moves and explored are optional and validated as in common_area_factor; the pieces exist in the core whether or not hint is on. The action reports the altitude foot D, its image Dp on the big roof, the two triangle halves against the whole triangle, and the two roof pieces against the blue attic and the red/yellow attics.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const { g, M } = measurable(C, s, "argument");
        const H = C.hintPieces(s);
        if (!H) throw new Error("argument: the core has no hint pieces for this picture");
        const suites = C.areas(s);
        const halves = [C.area(H.ACD), C.area(H.BCD)];
        const roof = [C.area(H.roofLeft), C.area(H.roofRight)];
        const scale = Math.max(1, M.triangleArea);
        return {
          ...reading(C, s, M),
          hintShown: s.hint,
          footOfAltitude: pt(g.D),
          splitPointOnRoof: pt(g.Dp),
          triangleSplit: {
            ACD: r6(halves[0]), BCD: r6(halves[1]),
            sum: r6(halves[0] + halves[1]), whole: r6(M.triangleArea),
            fillWhole: close(halves[0] + halves[1], M.triangleArea, scale),
            ACDMatchesYellow: close(halves[0], suites[1].attic, scale),
            BCDMatchesRed: close(halves[1], suites[0].attic, scale),
          },
          roofPieces: {
            left: r6(roof[0]), right: r6(roof[1]),
            sum: r6(roof[0] + roof[1]), blueAttic: r6(suites[2].attic),
            fillBlue: close(roof[0] + roof[1], suites[2].attic, scale),
            leftMatchesYellow: close(roof[0], suites[1].attic, scale),
            rightMatchesRed: close(roof[1], suites[0].attic, scale),
          },
          note: FIT_NOTE,
        };
      },
    },

    two_pixel_guard: {
      describe:
        "Probe the applet's two-pixel NoDraw guard with the real core. Optional A, B and C set the starting triangle; leg is 'a' (|BC|) or 'b' (|CA|), and sides is a list of up to 20 leg lengths to try (default 0.5, 1, 1.9, 2, 2.1, 3, 5). Each sample is rebuilt by the core's start() and reports the actual side after board clamping, whether the core refuses to draw, and whether all three attic apexes are finite.",
      args: '{"leg":"b","sides":[0.5,1,1.9,2,2.1,3,5]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object with leg and sides");
        const C = core();
        const s0 = readState(C, args, "argument");
        const leg = args.leg === undefined || args.leg === null ? "b" : args.leg;
        if (leg !== "a" && leg !== "b") {
          throw new Error(`argument "leg" must be "a" or "b", got ${JSON.stringify(leg)}`);
        }
        const raw = args.sides;
        let sides: number[];
        if (raw === undefined || raw === null) {
          sides = [0.5, 1, 1.9, 2, 2.1, 3, 5];
        } else {
          if (!Array.isArray(raw) || raw.length < 1 || raw.length > 20) {
            throw new Error('argument "sides" must be an array of 1 to 20 positive numbers');
          }
          sides = raw.map((v, i) => {
            const n = Number(v);
            if (!Number.isFinite(n) || n <= 0 || n > 1e6) {
              throw new Error(`argument "sides"[${i}] must be a positive finite number`);
            }
            return n;
          });
        }
        const base = { A: s0.A, B: s0.B, C: s0.C, hint: s0.hint };
        const samples = sides.map((d) => {
          const moved = leg === "b"
            ? C.start({ ...base, A: { x: s0.C.x + d, y: s0.C.y } })
            : C.start({ ...base, B: { x: s0.C.x, y: s0.C.y - d } });
          const g = C.compute(moved);
          const actual = leg === "b" ? g.b : g.a;
          return {
            requestedSide: r6(d),
            actualSide: r6(actual),
            noDraw: g.noDraw,
            apexesFinite: g.houses.length === 3 && g.houses.every((h) => C.finite(h.apex)),
            belowGuard: actual < C.MIN_LEG,
          };
        });
        const ordered = [...samples].sort((p, q) => p.actualSide - q.actualSide);
        return {
          ...reading(C, s0, C.measurements(s0)),
          minLeg: C.MIN_LEG,
          leg,
          samples,
          lastRefused: ordered.filter((x) => x.noDraw).at(-1)?.actualSide ?? null,
          drawnFrom: ordered.find((x) => !x.noDraw)?.actualSide ?? null,
          guardMatchesTwoPixels: samples.every((x) => x.noDraw === x.belowGuard),
          note: GUARD_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported pythagoras-by-similarity state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state, "saved state");
  const g = C.compute(s);
  const M = C.measurements(s);
  const saved = {
    stateVersion,
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    hint: s.hint, moves: s.moves, explored: s.explored,
    result: C.result(s),
  };
  if (g.noDraw) {
    return {
      ...saved,
      reading: {
        ...reading(C, s, M),
        note: POSITION_NOTE + GUARD_NOTE,
      },
    };
  }
  const alpha = Math.abs(g.signedAngle);
  const formula = Math.sin(2 * alpha) / 4;
  const a2 = M.a * M.a, b2 = M.b * M.b, c2 = M.c * M.c;
  const suites = C.areas(s);
  const H = C.hintPieces(s);
  return {
    ...saved,
    reading: {
      ...reading(C, s, M),
      houses: suites.map((h, i) => ({
        key: h.key,
        side: r6(h.side),
        living: r6(h.living),
        attic: r6(h.attic),
        m: r6(M.m[i]),
        livingOverAttic: r6(M.livingOverAttic[i]),
      })),
      commonFactor: {
        alphaAtB: r6(alpha),
        mFromFormula: r6(formula),
        allMAreFormula: M.m.every((m) => close(m, formula, formula)),
        allRatiosAreReciprocal: M.livingOverAttic.every((v) => close(v, 1 / formula, 1 / formula)),
      },
      areaIdentity: {
        a2: r6(a2), b2: r6(b2), c2: r6(c2),
        pythagorasResidual: sig(a2 + b2 - c2),
        pythagoras: close(a2 + b2, c2, c2),
        livingRoomsSumToBlue: close(M.squareSum, M.hypotenuseSquare, c2),
        atticsSumToBlue: close(M.atticSum, M.hypotenuseAttic, c2),
      },
      atticFit: H ? {
        footOfAltitude: pt(g.D),
        splitPointOnRoof: pt(g.Dp),
        triangleHalvesSumToWhole: close(
          C.area(H.ACD) + C.area(H.BCD), M.triangleArea, M.triangleArea,
        ),
        roofPiecesSumToBlue: close(
          C.area(H.roofLeft) + C.area(H.roofRight), suites[2].attic, M.triangleArea,
        ),
      } : null,
      note:
        POSITION_NOTE + FACTOR_NOTE + " " + HOUSES_NOTE + " " + FIT_NOTE,
    },
  };
}
