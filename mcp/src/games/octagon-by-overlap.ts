/*
 * run_game_logic actions and saved-position reader for Octagon By Overlap.
 *
 * The page is a demonstration, not a win/lose game. Four draggable corners keep
 * ABCD a parallelogram with horizontal top and bottom sides; the eight lines
 * through its side midpoints cut a middle octagon out of it. The page's proof
 * (Stuart Anderson's) counts covering layers: eight quarter-box triangles plus
 * the overlap regions I and J (a quarter each) and K and L (a third each) cover
 * every point three times and every octagon point four, so
 * 8/4 + 1/4 + 1/4 + 1/3 + 1/3 = 3 + O and O = 1/6. This is deliberately a
 * different proof from the sibling Octagon in Parallelogram page, which gets
 * the same 1/6 by subtracting corner triangles of areas 1/8 and 1/12.
 *
 * Every number below comes from the game's real core, copied into
 * src/generated/cores/ at build time. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Shape = {
  A: Point; B: Point; C: Point; D: Point;
  names: boolean; explored: boolean;
  [key: string]: unknown;
};
type RegionKey = "I" | "J" | "K" | "L";
type Geometry = {
  A: Point; B: Point; C: Point; D: Point;
  M: Point; N: Point; P: Point; Q: Point;
  X: Point[]; octagon: Point[];
  regions: Record<RegionKey, Point[]>;
  triangles: Point[][];
  tri12: Point[][]; tri8: Point[][];
  area: number; octagonArea: number;
  triAreas: number[];
  regionAreas: Record<RegionKey, number>;
  sumAreas: number; ratio: number;
};
interface Core {
  WIDTH: number; HEIGHT: number; MARGIN: number; CENTER: Point; INIT_S: number;
  FILL_KEYS: string[]; GRID_KEYS: string[]; TRI_KEYS: string[];
  area(points: Point[]): number;
  start(options?: Json): Shape;
  fromHandles(a: Point, d: Point, options?: Json): Shape;
  withOptions(state: Shape, options?: Json): Shape;
  compute(state: Shape): Geometry;
  describe(state: Shape): string;
}

const core = (): Core =>
  cores["octagon-by-overlap"].OctagonByOverlapCore as unknown as Core;

/* The core does no rounding: tidy only the numbers we print, and compare
 * residuals with a tolerance scaled to the parallelogram's area. */
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Point): Point => ({ x: r6(p.x), y: r6(p.y) });
const close = (a: number, b: number, scale: number): boolean =>
  Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(scale));
const nearPoint = (p: Point, q: Point, eps = 1e-6): boolean =>
  Math.abs(p.x - q.x) <= eps && Math.abs(p.y - q.y) <= eps;

/* The eight triangles in the core's checkbox order, named as on the page. */
const TRI_NAMES = ["AMD", "ABQ", "BCM", "CDN", "DAP", "ABN", "BCP", "CDQ"];
const REGION_KEYS: RegionKey[] = ["I", "J", "K", "L"];

/** A board point as { x, y } or [x, y], with finite coordinates. */
function readPoint(raw: unknown, key: string): Point {
  if (raw === undefined || raw === null) {
    throw new Error(`missing argument "${key}": give { "x": ..., "y": ... } or [x, y]`);
  }
  let x = NaN, y = NaN;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${key}" must be [x, y]`);
    x = Number(raw[0]); y = Number(raw[1]);
  } else if (typeof raw === "object") {
    const o = raw as Json;
    x = Number(o.x); y = Number(o.y);
  } else {
    throw new Error(`"${key}" must be { x, y } or [x, y], got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${key}" needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function optionalPoint(raw: unknown, key: string): Point | null {
  return raw === undefined || raw === null ? null : readPoint(raw, key);
}

/**
 * The applet's two free handles are A and D: B and C are their reflections in
 * the fixed centre, with the top and bottom sides levelled. Give A and D (or
 * the fixture's four corners, which are checked against those drag rules).
 */
function readShape(args: Json): Shape {
  const C = core();
  const start = C.start();
  const A = args.A === undefined || args.A === null ? { ...start.A } : readPoint(args.A, "A");
  const D = args.D === undefined || args.D === null ? { ...start.D } : readPoint(args.D, "D");
  const eps = 1e-6;
  for (const [name, p] of [["A", A], ["D", D]] as const) {
    if (p.x < C.MARGIN - eps || p.x > C.WIDTH - C.MARGIN + eps ||
        p.y < C.MARGIN - eps || p.y > C.HEIGHT - C.MARGIN + eps) {
      throw new Error(`${name} is outside the ${C.WIDTH} by ${C.HEIGHT} board (margin ${C.MARGIN})`);
    }
  }
  const s = C.fromHandles(A, D);
  const givenB = optionalPoint(args.B, "B");
  const givenC = optionalPoint(args.C, "C");
  if ((givenB && !nearPoint(givenB, s.B, eps)) || (givenC && !nearPoint(givenC, s.C, eps))) {
    throw new Error(
      "B and C must be the reflections of D and A in the board's centre, with AD and BC level: " +
      "the applet only lets you drag A and D to set the shape",
    );
  }
  if (C.area([s.A, s.B, s.C, s.D]) <= 1e-6) {
    throw new Error("the four corners have collapsed into a line: A and D need different heights");
  }
  return s;
}

function regionReading(g: Geometry, key: RegionKey) {
  const expectedFraction = key === "I" || key === "J" ? 1 / 4 : 1 / 3;
  const expectedArea = g.area * expectedFraction;
  const value = g.regionAreas[key];
  return {
    area: r6(value),
    fraction: r6(value / g.area),
    expectedFraction,
    residual: r6(value - expectedArea),
    matches: close(value, expectedArea, g.area),
    vertices: g.regions[key].map(pt),
  };
}

const EXAMPLE_ARGS = '{ "A": { "x": 130, "y": 225 }, "D": { "x": 87, "y": 75 } }';

export function actions(): GameActions {
  return {
    octagon_and_overlap_areas: {
      describe:
        "For the slanted box ABCD, use the real core to measure the eight triangles (each a quarter of the box), the four overlap regions I and J (a quarter each) and K and L (a third each), and the middle octagon (a sixth). Give the two handles A and D in the page's 400 by 300 board, or all four corners (B and C must be the reflections of D and A in the centre with the sides level); points outside the board and a collapsed box are rejected. Unlike Octagon in Parallelogram's triangle-subtraction proof, nothing is subtracted here: every fraction comes from counting covering layers.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = readShape(args);
        const g = C.compute(s);
        const triangles = g.triAreas.map((a, i) => ({
          name: TRI_NAMES[i],
          area: r6(a),
          fraction: r6(a / g.area),
          expectedFraction: 1 / 4,
          residual: r6(a - g.area / 4),
          quarterOfBox: close(a, g.area / 4, g.area),
        }));
        const regions = {
          I: regionReading(g, "I"), J: regionReading(g, "J"),
          K: regionReading(g, "K"), L: regionReading(g, "L"),
        };
        const isOneSixth = close(g.ratio, 1 / 6, 1);
        return {
          board: { width: C.WIDTH, height: C.HEIGHT, margin: C.MARGIN, center: pt(C.CENTER) },
          corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
          midpoints: { M: pt(g.M), N: pt(g.N), P: pt(g.P), Q: pt(g.Q) },
          parallelogramArea: r6(g.area),
          triangles,
          overlapRegions: regions,
          octagon: {
            area: r6(g.octagonArea),
            fraction: r6(g.ratio),
            expectedFraction: 1 / 6,
            residual: r6(g.octagonArea - g.area / 6),
            isOneSixth,
            vertices: g.X.map(pt),
          },
          allFractionsHold:
            triangles.every((t) => t.quarterOfBox) &&
            REGION_KEYS.every((key) => regions[key].matches) && isOneSixth,
          note:
            "Paint all twelve pieces: every point of the box lies in exactly three of them, " +
            "except a point of the octagon, which lies in four. This page counts that overlap " +
            "instead of subtracting corner triangles as Octagon in Parallelogram does, and an " +
            "affine stretch leaves every ratio unchanged. This is a demonstration with no win or loss.",
          status: C.describe(s),
        };
      },
    },

    coverage_identity: {
      describe:
        "Check the page's layer-count identity for the same box: the twelve pieces sum to three times the box plus the octagon once more, because they cover every point three times and an octagon point four. Reports both sides and their residual, and reads O = 1/6 from the equation 8/4 + 1/4 + 1/4 + 1/3 + 1/3 = 3 + O; arguments and validation are as in octagon_and_overlap_areas.",
      args: EXAMPLE_ARGS,
      run: (args) => {
        const C = core();
        const s = readShape(args);
        const g = C.compute(s);
        const triangleTotal = g.triAreas.reduce((a, b) => a + b, 0);
        const threeBoxesPlusOctagon = 3 * g.area + g.octagonArea;
        return {
          corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
          parallelogramArea: r6(g.area),
          pieces: {
            triangles: {
              count: 8, eachFraction: 1 / 4,
              totalArea: r6(triangleTotal), totalFraction: r6(triangleTotal / g.area),
            },
            I: { fraction: 1 / 4, area: r6(g.regionAreas.I) },
            J: { fraction: 1 / 4, area: r6(g.regionAreas.J) },
            K: { fraction: 1 / 3, area: r6(g.regionAreas.K) },
            L: { fraction: 1 / 3, area: r6(g.regionAreas.L) },
          },
          equation: "8 × 1/4 + 1/4 + 1/4 + 1/3 + 1/3 = 3 + O",
          sumOfTwelvePieces: r6(g.sumAreas),
          threeBoxesPlusOctagon: r6(threeBoxesPlusOctagon),
          residual: r6(g.sumAreas - threeBoxesPlusOctagon),
          identityHolds: close(g.sumAreas, threeBoxesPlusOctagon, g.area),
          octagon: {
            fraction: r6(g.ratio),
            expectedFraction: 1 / 6,
            fromIdentity: r6(g.sumAreas / g.area - 3),
            isOneSixth: close(g.ratio, 1 / 6, 1),
          },
          note:
            "Three full coverings account for 3 times the box; the extra layer on the octagon " +
            "is the octagon's own area. So the pieces sum to 19/6 of the box and O = 1/6. " +
            "Octagon in Parallelogram reaches 1/6 by subtracting triangles of areas 1/8 and " +
            "1/12 instead; here nothing is subtracted. This is a demonstration with no win or loss.",
          status: C.describe(s),
        };
      },
    },
  };
}

/** The page's saved illustration, rebuilt and read through the real core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Octagon By Overlap state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Octagon By Overlap position must be an object");
  }
  const C = core();
  const start = C.start();
  const A = readPoint(state.A === undefined || state.A === null ? start.A : state.A, "A");
  const D = readPoint(state.D === undefined || state.D === null ? start.D : state.D, "D");

  /* The page saves all four corners. Read them as saved, but check that they
   * obey the drag rules the applet enforces before trusting the reading. */
  const fallback = C.fromHandles(A, D);
  let corners = { A: fallback.A, B: fallback.B, C: fallback.C, D: fallback.D };
  let consistentWithDrag = true;
  const savedB = optionalPoint(state.B, "B");
  const savedC = optionalPoint(state.C, "C");
  if (savedB && savedC) {
    const expectedB = { x: 2 * C.CENTER.x - D.x, y: A.y };
    const expectedC = { x: 2 * C.CENTER.x - A.x, y: 2 * C.CENTER.y - A.y };
    consistentWithDrag =
      nearPoint(savedB, expectedB, 1e-3) && nearPoint(savedC, expectedC, 1e-3) &&
      Math.abs(D.y - expectedC.y) <= 1e-3;
    corners = { A, B: savedB, C: savedC, D };
  }
  const s: Shape = {
    ...corners,
    names: state.names === true,
    explored: state.explored === true,
  };
  const g = C.compute(s);

  const savedPoints = (raw: unknown, key: string): Point[] | null => {
    if (!Array.isArray(raw)) return null;
    try {
      return raw.map((v, i) => readPoint(v, `${key}[${i}]`));
    } catch {
      return null;
    }
  };
  const savedX = savedPoints(state.X, "X");
  const samePoint = (saved: Point | null, computed: Point): boolean =>
    saved === null || nearPoint(saved, computed, 1e-3);
  const savedArea = num(state, "area", g.area);
  const savedOctagonArea = num(state, "octagonArea", g.octagonArea);
  const savedRatio = num(state, "ratio", g.ratio);
  const threeBoxesPlusOctagon = 3 * g.area + g.octagonArea;
  const regions = {
    I: regionReading(g, "I"), J: regionReading(g, "J"),
    K: regionReading(g, "K"), L: regionReading(g, "L"),
  };

  return {
    ...state,
    stateVersion,
    isIllustration: true,
    reading: {
      board: { width: C.WIDTH, height: C.HEIGHT, margin: C.MARGIN, center: pt(C.CENTER) },
      corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
      midpoints: { M: pt(g.M), N: pt(g.N), P: pt(g.P), Q: pt(g.Q) },
      octagonVertices: g.X.map(pt),
      parallelogramArea: r6(g.area),
      octagonArea: r6(g.octagonArea),
      ratio: r6(g.ratio),
      triangles: g.triAreas.map((a, i) => ({
        name: TRI_NAMES[i], area: r6(a), fraction: r6(a / g.area),
      })),
      overlapRegions: regions,
      coverage: {
        equation: "8 × 1/4 + 1/4 + 1/4 + 1/3 + 1/3 = 3 + O",
        sumOfTwelvePieces: r6(g.sumAreas),
        threeBoxesPlusOctagon: r6(threeBoxesPlusOctagon),
        residual: r6(g.sumAreas - threeBoxesPlusOctagon),
        holds: close(g.sumAreas, threeBoxesPlusOctagon, g.area),
        octagonFraction: r6(g.ratio),
        expectedFraction: 1 / 6,
        isOneSixth: close(g.ratio, 1 / 6, 1),
      },
      matchesSaved: {
        area: close(savedArea, g.area, g.area),
        octagonArea: close(savedOctagonArea, g.octagonArea, g.area),
        ratio: close(savedRatio, g.ratio, 1),
        cornersConsistentWithDrag: consistentWithDrag,
        M: samePoint(optionalPoint(state.M, "M"), g.M),
        N: samePoint(optionalPoint(state.N, "N"), g.N),
        P: samePoint(optionalPoint(state.P, "P"), g.P),
        Q: samePoint(optionalPoint(state.Q, "Q"), g.Q),
        X: savedX === null || (savedX.length === 8 && savedX.every((p, i) => samePoint(p, g.X[i]))),
      },
      status: C.describe(s),
    },
    note:
      "Track.state saved the four corners, the 17 checkbox switches, the midpoints M,N,P,Q, " +
      "the eight octagon vertices and the parallelogram/octagon areas and ratio. The core " +
      "rebuilds the picture and finds the same 1/6 by counting covering layers: three times " +
      "everywhere, four times inside the octagon. Unlike Octagon in Parallelogram's triangle-" +
      "subtraction proof, nothing is subtracted. This is a demonstration with no win or loss.",
  };
}
