/*
 * run_game_logic actions and saved-position reader for Morley Zsolt.
 *
 * The real core lives in morley-zsolt/ and is copied into src/generated/cores/
 * at build time. It is the MorleyZsolt applet: G. Zsolt Kiss's *backward*
 * proof of Morley's theorem, not the Morley, Morley Final, Morley Circles or
 * Morley Cardi applets. Cut each corner into thirds (3a, 3b, 3c with
 * a + b + c = 60 degrees), take the three intersections of neighbouring
 * trisectors (the Morley triangle), cut the circle through a corner and its two
 * Morley points with the two sides, and the far cut points make three chords
 * that equal the inner side. See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["morley-zsolt"].MorleyZsoltCore;
type C = ReturnType<typeof core>;

interface Point { x: number; y: number }
interface Geometry {
  vertices: Point[];
  angles: number[];
  thirds: number[];
  orientation: number;
  morleys: Point[];
  circles: { c: Point; r: number }[];
  crosses: Point[];
  crossPairs: [Point, Point][];
  chords: { from: Point; to: Point; length: number }[];
  morleySides: number[];
  drawable: boolean;
  step: number;
}

const round = (v: number): number => Math.round(v * 1e6) / 1e6;
const deg = (radians: number): number => round(radians * 180 / Math.PI);
/** Keep non-finite lengths and coordinates as null rather than JSON's NaN. */
const fin = (v: number): number | null => (Number.isFinite(v) ? round(v) : null);
const pt = (p: Point) => ({ x: fin(p.x), y: fin(p.y) });
const pts = (list: Point[]) => list.map(pt);
const spread = (xs: number[]): number | null =>
  xs.every(Number.isFinite) ? round(Math.max(...xs) - Math.min(...xs)) : null;

/** A corner arrives as the page saves it ({x, y}) or as a [x, y] pair. */
function readPoint(value: unknown, label: string): Point {
  if (Array.isArray(value)) {
    if (value.length !== 2) throw new Error(`argument "${label}" must be [x, y] or {x, y}`);
    const x = Number(value[0]), y = Number(value[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`${label} is not a finite point`);
    return { x, y };
  }
  if (!value || typeof value !== "object") {
    throw new Error(`argument "${label}" must be [x, y] or {x, y}`);
  }
  const o = value as Json;
  return { x: num(o, "x"), y: num(o, "y") };
}

function readVertices(args: Json, fallback: Point[]): Point[] {
  if (args.vertices === undefined || args.vertices === null) return fallback;
  if (!Array.isArray(args.vertices) || args.vertices.length !== 3) {
    throw new Error('argument "vertices" must be an array of three points');
  }
  return args.vertices.map((p, i) => readPoint(p, `vertices[${i}]`));
}

function readStep(args: Json, C: C): number {
  if (args.step === undefined || args.step === null) return 0;
  const step = num(args, "step");
  if (!Number.isInteger(step) || step < 0 || step >= C.STEPS) {
    throw new Error(`argument "step" must be a whole number from 0 to ${C.STEPS - 1}`);
  }
  return step;
}

function readSize(args: Json, C: C): { width: number; height: number } {
  const width = args.width === undefined ? C.WIDTH : num(args, "width");
  const height = args.height === undefined ? C.HEIGHT : num(args, "height");
  if (!(width > 0) || !(height > 0)) throw new Error('"width" and "height" must be positive numbers');
  return { width, height };
}

/** Corner angles in degrees, summing to 180; each strictly between 0 and 180. */
function readAngles(args: Json): [number, number, number] {
  const v = args.angles;
  if (!Array.isArray(v) || v.length !== 3) {
    throw new Error('argument "angles" must be three corner angles in degrees [A, B, C]');
  }
  const a = v.map((x, i) => {
    const d = Number(x);
    if (!Number.isFinite(d) || d <= 0 || d >= 180) {
      throw new Error(`angles[${i}] must be a number strictly between 0 and 180`);
    }
    return d;
  });
  if (Math.abs(a[0] + a[1] + a[2] - 180) > 1e-6) {
    throw new Error("the three corner angles must add to 180 degrees");
  }
  return [a[0], a[1], a[2]];
}

/**
 * A triangle with the requested corner angles, as porting/check-morley-zsolt.mjs
 * builds it: base (50,200) to (250,200), apex found by the law of sines.
 */
function fromAngles(C: C, A: number, B: number, Cc: number): Json {
  const a = A * Math.PI / 180, b = B * Math.PI / 180, c = Cc * Math.PI / 180;
  const len = Math.sin(b) / Math.sin(c) * 200;
  return C.start({ vertices: [
    { x: 50, y: 200 },
    { x: 250, y: 200 },
    { x: 50 + len * Math.cos(a), y: 200 - len * Math.sin(a) },
  ] });
}

/** The equal-chord/backward-proof reading, all measured with the real core. */
function reading(C: C, s: Json, g: Geometry) {
  const sides = g.morleySides;
  const chords = g.chords.map((ch) => ch.length);
  const gaps = g.crossPairs.map(([p, q]) => C.dist(p, q));
  const coincidentPairs = gaps
    .map((d, i) => (d < 1e-6 ? i : -1))
    .filter((i) => i >= 0);
  const sideSpread = spread(sides);
  const chordSpread = spread(chords);
  const equilateral = sideSpread !== null && sideSpread < 1e-6 * Math.max(1, ...sides.map(Math.abs));
  const equalChords = chords.every(Number.isFinite) && sides.every(Number.isFinite) &&
    chordSpread !== null && chordSpread < 1e-6 * Math.max(1, ...sides.map(Math.abs)) &&
    Math.abs(chords[0] - sides[0]) < 1e-6 * Math.max(1, Math.abs(sides[0]));

  return {
    status: C.describe(s),
    cornersDegrees: g.angles.map(deg),
    thirdsDegrees: g.thirds.map(deg),
    thirdsSumDegrees: deg(g.thirds[0] + g.thirds[1] + g.thirds[2]),
    morleyPoints: pts(g.morleys),
    morleySides: sides.map(fin),
    chordLengths: chords.map(fin),
    innerSideSpread: sideSpread,
    chordSpread,
    equilateral,
    equalChordsToInnerSide: equalChords,
    cutPointGaps: gaps.map(fin),
    coincidentPairIndices: coincidentPairs,
    drawable: g.drawable,
  };
}

const BACKWARD_NOTE =
  "This is the MorleyZsolt applet, Kiss's backward proof, not the Morley, Morley Final, Morley Circles or Morley Cardi applets: the three chords cut on the sides equal the Morley side, so equal chords in one circle recover the trisectors.";
const CORRECTION_NOTE =
  "The corrected special case is a right corner: one third is 30 degrees and exactly one pair of cut points coincides, so a line through those two points is undefined. The page's claim that two thirds summing to 40 degrees is special is false, and a = b = c = 20 degrees is not degenerate.";

export function actions(): GameActions {
  return {
    equal_chords: {
      describe:
        "For a triangle with corners A, B, C (each {x,y} or [x,y] on the applet's 400 x 250 board), run the real MorleyZsolt construction: the three corner angles 3a, 3b, 3c and their thirds a, b, c (check a+b+c=60 degrees), the three Morley points, the inner triangle's side lengths and the three marked chords. Reports whether the inner triangle is equilateral and all three chords equal its side, the heart of Kiss's backward equal-chord proof. Optional step 0..5 says which picture of the proof is on screen.",
      args: '{ "vertices": [{"x":56,"y":218.75},{"x":350,"y":218.75},{"x":160,"y":31.25}], "step": 1 }',
      run: (args) => {
        const C = core();
        const { width, height } = readSize(args, C);
        const vertices = readVertices(args, C.initialVertices(width, height));
        const step = readStep(args, C);
        const s = C.start({ width, height, vertices, step });
        const g = C.compute(s) as unknown as Geometry;
        return {
          triangle: pts(g.vertices),
          step,
          ...reading(C, s, g),
          note: BACKWARD_NOTE,
        };
      },
    },
    coincidence: {
      describe:
        "Given three corner angles in degrees [A, B, C] adding to 180, build that triangle and report the thirds a, b, c, the six cut-point gaps and which pairs coincide. A right corner makes one third exactly 30 degrees and one pair collapse (the line through it cannot be drawn); two thirds summing to 40 degrees are not degenerate. This is the corrected special case of the MorleyZsolt backward proof, not a claim about the other Morley applets.",
      args: '{ "angles": [90, 45, 45] }',
      run: (args) => {
        const C = core();
        const [A, B, Cc] = readAngles(args);
        const s = fromAngles(C, A, B, Cc);
        const g = C.compute(s) as unknown as Geometry;
        const r = reading(C, s, g);
        const third30 = r.thirdsDegrees
          .map((d, i) => ({ d, i }))
          .filter(({ d }) => d !== null && Math.abs(d - 30) < 1e-6)
          .map(({ i }) => i);
        return {
          requestedAnglesDegrees: [A, B, Cc],
          triangle: pts(g.vertices),
          ...r,
          thirtyDegreeThirdIndices: third30,
          note: CORRECTION_NOTE,
        };
      },
    },
  };
}

/** What the core says about the illustration the page saved with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Morley Zsolt state version ${stateVersion}`);
  }
  const C = core();
  const width = num(state, "width", C.WIDTH);
  const height = num(state, "height", C.HEIGHT);
  if (!(width > 0) || !(height > 0)) throw new Error("saved width and height must be positive");
  const vertices = readVertices(state, C.initialVertices(width, height));
  const step = readStep(state, C);
  const s = C.start({ width, height, vertices, step });
  const g = C.compute(s) as unknown as Geometry;

  return {
    stateVersion,
    saved: {
      width,
      height,
      vertices: pts(g.vertices),
      step,
      stepName: C.STEP_NAMES[step],
    },
    ...reading(C, s, g),
    result: C.result(),
    note: BACKWARD_NOTE + " " + CORRECTION_NOTE,
  };
}
