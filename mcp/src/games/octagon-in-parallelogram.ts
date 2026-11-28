/*
 * run_game_logic actions and saved-position reader for Octagon in Parallelogram.
 *
 * ABCD is a parallelogram and M,N,P,Q the midpoints of its sides. Joining each
 * midpoint to the two opposite vertices cuts an octagon X1..X8 (the applet's
 * zero-based X[0]..X[7]) out of the middle, and its area is always exactly 1/6
 * of the parallelogram. The odd X are centroids of triangles — X1 = (A+B+D)/3,
 * two thirds of the way from D to M — so the medians split 2:1; the even X are
 * midpoints of AN, BQ, BP, CM, CQ, DN, DM, AP, centres of four small
 * parallelograms. Those two facts give the two area proofs:
 *   Solution 1: four triangles of 1/8 and four of 1/12, so the octagon is
 *               1 - 4/8 - 4/12 = 1/6.
 *   Solution 2: the inner parallelogram X1X3X5X7 is 1/9 and four pale
 *               triangles add 1/18, again leaving 1/6.
 * The page's closing note (Bui) repeats the 1/6 result for ANY convex
 * quadrilateral using O = MP ∩ NQ and intersections; that is a different
 * construction from octagon-by-overlap, which proves its 1/6 by covering the
 * picture with overlapping copies rather than by these area sums.
 *
 * Every number below is measured by the real core
 * (octagon-in-parallelogram/octagon-in-parallelogram-core.js, copied into
 * src/generated/cores/ at build time). Coordinates are board units of the
 * page's 500 x 400 viewBox, y downward; the example corners are the ones the
 * live page saved in porting/live-fixtures/octagon-in-parallelogram.json.
 * This is a demo: there is no win, loss or finished move. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type CornerName = "A" | "B" | "C" | "D";
type Corners = Record<CornerName, Pt>;
type Claims = {
  octagonOneSixth: boolean;
  eighthTriangles: boolean;
  twelfthTriangles: boolean;
  innerNinth: boolean;
  mediansTwoToOne: boolean;
  evenXsAreMidpoints: boolean;
  centreOfDiagonals: boolean;
};
type Measures = { medianRatios: number[]; evenMidpointError: number; tol: number };
type Areas = {
  para: number; octagon: number; tri8: number[]; tri12: number[]; inner: number;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; D: Pt; M: Pt; N: Pt; P: Pt; Q: Pt; O: Pt;
  X: Pt[]; octagon: Pt[]; tri12: Pt[][]; tri8: Pt[][];
  inner: { quad: Pt[]; triangles: Pt[][]; diagonals: Pt[][] };
  lines: Pt[][];
  areas: Areas; ratio: number | null; measures: Measures; claims: Claims;
};
type BuiOctagon = {
  O: Pt | null; points: Pt[]; area: number; outer: number; ratio: number | null;
};
type State = Corners & {
  options: { mode: number; showNames: boolean }; explored: boolean;
};
type Core = {
  point(x: number, y: number): Pt;
  midpoint(p: Pt, q: Pt): Pt;
  centroid(p: Pt, q: Pt, r: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  area(pts: Pt[]): number;
  start(options?: { mode?: number; showNames?: boolean }): State;
  reset(s: State): State;
  compute(a: Pt, b: Pt, c: Pt, d: Pt): Geometry | null;
  geometry(s: State): Geometry | null;
  generalOctagon(a: Pt, b: Pt, c: Pt, d: Pt): BuiOctagon | null;
  result(): null;
  describe(s: State): string;
};

const core = (): Core =>
  cores["octagon-in-parallelogram"].OctagonInParallelogramCore as unknown as Core;

const CORNERS: CornerName[] = ["A", "B", "C", "D"];
const CLAIM_KEYS: (keyof Claims)[] = [
  "octagonOneSixth", "eighthTriangles", "twelfthTriangles", "innerNinth",
  "mediansTwoToOne", "evenXsAreMidpoints", "centreOfDiagonals",
];

/** The four corners saved by the live page (fixture), rounded display aside. */
const FIXTURE: Corners = {
  A: { x: 155, y: 300 },
  B: { x: 400, y: 300 },
  C: { x: 345, y: 100 },
  D: { x: 100, y: 100 },
};

/** A genuinely non-parallelogram convex quadrilateral for Bui's note. */
const BUI_QUAD: Pt[] = [
  { x: 100, y: 300 }, { x: 420, y: 290 },
  { x: 380, y: 90 }, { x: 90, y: 110 },
];

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const rp = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A point argument, as { x, y } or [x, y], with finite coordinates. */
function readPoint(raw: unknown, label: string, fallback?: Pt): Pt {
  if (raw === undefined || raw === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${label}"`);
  }
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(raw[0]); y = Number(raw[1]);
  } else if (isPlain(raw)) {
    x = Number(raw.x); y = Number(raw.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** The four corners; any omitted one falls back to the live page's saved one. */
function readCorners(raw: unknown): Corners {
  const o = raw === undefined || raw === null ? {} : raw;
  if (!isPlain(o)) throw new Error("arguments must be an object with corner points A, B, C, D");
  const out = {} as Corners;
  for (const key of CORNERS) out[key] = readPoint(o[key], key, FIXTURE[key]);
  return out;
}

/** The optional convex quadrilateral for Bui's generalization. */
function readQuad(raw: unknown): Pt[] {
  if (raw === undefined || raw === null) return BUI_QUAD.map((p) => ({ ...p }));
  if (!Array.isArray(raw) || raw.length !== 4) {
    throw new Error('"quad" must be an array of four [x, y] or { x, y } points');
  }
  return raw.map((p, i) => readPoint(p, `quad[${i}]`));
}

function readMode(raw: unknown): number {
  if (raw === undefined || raw === null) return 0;
  const n = Number(raw);
  return n === 1 || n === 2 ? n : 0;
}

/** A real core state: start(), then put the four saved corners in place. */
function buildState(
  C: Core, corners: Corners, mode: number, showNames: boolean, explored: boolean,
): State {
  const s = C.start({ mode, showNames });
  for (const key of CORNERS) s[key] = { ...corners[key] };
  s.explored = explored;
  return s;
}

/** Geometry of the four corners, or an error if they cannot form a figure. */
function measure(C: Core, corners: Corners, mode: number, showNames: boolean) {
  const s = buildState(C, corners, mode, showNames, true);
  const g = C.geometry(s);
  if (!g) throw new Error("A, B, C, D must be four distinct finite points before the core can cut the octagon");
  if (g.ratio === null) throw new Error("the parallelogram is flat, so it has no area ratio");
  return { s, g };
}

function areaReading(C: Core, g: Geometry) {
  const para = g.areas.para;
  return {
    para,
    octagon: g.areas.octagon,
    octagonFraction: g.ratio as number,
    tri8Fractions: g.areas.tri8.map((a) => a / para),
    tri12Fractions: g.areas.tri12.map((a) => a / para),
    innerFraction: g.areas.inner / para,
    innerTriangleFractions: g.inner.triangles.map((t) => C.area(t) / para),
  };
}

export function actions(): GameActions {
  return {
    area_from_eight_triangles: {
      describe:
        "Given the four corners A, B, C, D of a parallelogram ({ x, y } or [x, y]; omit any for the live page's saved corners), the eight midpoint-to-opposite-vertex lines cut out a central octagon. This is Solution 1: four of the surrounding triangles have area 1/8 and four have 1/12 of the parallelogram, so the octagon is 1 - 4/8 - 4/12 = 1/6; the core also checks that the odd vertices are centroids (medians 2:1) and the even vertices are midpoints. It is not the overlapping-copies coverage proof of octagon-by-overlap.",
      args: JSON.stringify(FIXTURE),
      run: (args) => {
        const C = core();
        const corners = readCorners(args);
        const mode = readMode(args.mode);
        const { s, g } = measure(C, corners, mode, args.showNames === true);
        const a = areaReading(C, g);
        const eighthTotal = a.tri8Fractions.reduce((sum, v) => sum + v, 0);
        const twelfthTotal = a.tri12Fractions.reduce((sum, v) => sum + v, 0);
        const outsideTotal = eighthTotal + twelfthTotal;
        return {
          corners: {
            A: rp(g.A), B: rp(g.B), C: rp(g.C), D: rp(g.D),
          },
          parallelogramArea: r6(a.para),
          octagonArea: r6(a.octagon),
          octagonFraction: r6(a.octagonFraction),
          triangles: {
            eighth: {
              fractions: a.tri8Fractions.map(r6), idealEach: 1 / 8, total: r6(eighthTotal),
            },
            twelfth: {
              fractions: a.tri12Fractions.map(r6), idealEach: 1 / 12, total: r6(twelfthTotal),
            },
            outsideTotal: r6(outsideTotal),
            complementIsOctagon: r6(1 - outsideTotal),
          },
          octagonVerticesX1toX8: g.X.map(rp),
          checks: {
            octagonOneSixth: g.claims.octagonOneSixth,
            eighthTriangles: g.claims.eighthTriangles,
            twelfthTriangles: g.claims.twelfthTriangles,
            mediansTwoToOne: g.claims.mediansTwoToOne,
            evenXsAreMidpoints: g.claims.evenXsAreMidpoints,
          },
          measures: {
            medianRatios: g.measures.medianRatios.map(r6),
            evenMidpointError: sig(g.measures.evenMidpointError),
            tol: sig(g.measures.tol),
          },
          mode: s.options.mode,
          describe: C.describe(s),
          note:
            `The eight lines leave an octagon of ${r6(a.octagonFraction)} of the parallelogram (1/6). `
            + `The four triangles at the even vertices are ${a.tri8Fractions.map((v) => r6(v)).join(", ")} of the whole (1/8 each, total ${r6(eighthTotal)} = 1/2), `
            + `and the four at the odd vertices are ${a.tri12Fractions.map((v) => r6(v)).join(", ")} (1/12 each, total ${r6(twelfthTotal)} = 1/3). `
            + `Together they cover ${r6(outsideTotal)} = 5/6, so the left-over octagon is 1 - 5/6 = 1/6. `
            + "The odd X are centroids (the medians are split 2:1) and the even X are midpoints of the little parallelograms, which is what fixes those triangle areas. "
            + "This is the area-sum proof, not octagon-by-overlap's coverage argument.",
        };
      },
    },

    inner_parallelogram_and_bui: {
      describe:
        "For the same parallelogram corners (omitted ones use the live page's), Solution 2 measures the inner quadrilateral X1X3X5X7 as 1/9 of the whole and the four pale triangles around it as 1/18 together, again leaving 1/6. The optional 'quad' (four points, defaulting to a non-parallelogram convex quadrilateral) then applies the page's Bui note via the core: with O = MP ∩ NQ and the even vertices at midpoints of OM, ON, OP, OQ the octagon is still 1/6 for ANY convex quadrilateral — unlike octagon-by-overlap's coverage proof.",
      args: JSON.stringify({ ...FIXTURE, quad: BUI_QUAD }),
      run: (args) => {
        const C = core();
        const corners = readCorners(args);
        const { s, g } = measure(C, corners, readMode(args.mode), args.showNames === true);
        const a = areaReading(C, g);
        const innerTotal = a.innerTriangleFractions.reduce((sum, v) => sum + v, 0);
        const quad = readQuad(args.quad);
        const bui = C.generalOctagon(quad[0], quad[1], quad[2], quad[3]);
        if (!bui) {
          throw new Error("Bui's construction needs a convex quadrilateral whose diagonals MP and NQ meet");
        }
        return {
          corners: {
            A: rp(g.A), B: rp(g.B), C: rp(g.C), D: rp(g.D),
          },
          innerParallelogram: {
            verticesX1X3X5X7: g.inner.quad.map(rp),
            fractionOfParallelogram: r6(a.innerFraction), ideal: 1 / 9,
            holds: g.claims.innerNinth,
          },
          paleTriangles: {
            fractions: a.innerTriangleFractions.map(r6),
            total: r6(innerTotal), idealTotal: 1 / 18,
          },
          octagonFraction: r6(a.octagonFraction),
          octagonEqualsInnerPlusTriangles: Math.abs(a.innerFraction + innerTotal - a.octagonFraction) < 1e-9,
          centreOfDiagonals: g.claims.centreOfDiagonals,
          buiQuadrilateral: {
            corners: quad.map(rp),
            O: rp(bui.O),
            octagonVertices: bui.points.map(rp),
            outerArea: r6(bui.outer),
            octagonArea: r6(bui.area),
            ratio: sig(bui.ratio),
            isOneSixth: bui.ratio !== null && Math.abs(bui.ratio - 1 / 6) < 1e-9,
          },
          mode: s.options.mode,
          describe: C.describe(s),
          note:
            `Solution 2: the inner quadrilateral is ${r6(a.innerFraction)} of the parallelogram (1/9) and the four pale triangles add ${r6(innerTotal)} (1/18), so together they are ${r6(a.innerFraction + innerTotal)} = 1/6, the same octagon. `
            + `For the quadrilateral (${quad.map((p) => `(${r6(p.x)}, ${r6(p.y)})`).join("; ")}), Bui's construction gives an octagon of ${sig(bui.ratio)} of the outer area even though it is not a parallelogram. `
            + "Bui uses O = MP ∩ NQ, the even vertices as midpoints of OM, ON, OP, OQ and the odd ones as line intersections; this is a separate generalization from octagon-by-overlap, which proves its one-sixth by covering the shape with overlapping copies.",
        };
      },
    },
  };
}

/** Echo the saved fields, then rebuild and re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Octagon in Parallelogram state version ${stateVersion}`);
  }
  const C = core();
  const src: Json = isPlain(state) ? state : {};
  let corners: Corners;
  let valid = true;
  try {
    corners = readCorners(src);
  } catch {
    corners = { ...FIXTURE };
    valid = false;
  }
  const mode = readMode(src.mode !== undefined ? src.mode : (isPlain(src.options) ? src.options.mode : 0));
  const showNames = src.showNames === true
    || (isPlain(src.options) && src.options.showNames === true);
  const s = buildState(C, corners, mode, showNames, src.explored === true);
  const g = C.geometry(s);
  const a = g ? areaReading(C, g) : null;
  const savedClaims = isPlain(src.claims) ? src.claims : null;
  const savedRatio = Number(src.ratio);
  const claimsMatch = g && savedClaims
    ? CLAIM_KEYS.every((key) => savedClaims[key] === g.claims[key])
    : null;
  const ratioMatch = g && Number.isFinite(savedRatio)
    && Math.abs(savedRatio - (g.ratio as number)) <= 1e-9;

  return {
    ...src,
    stateVersion,
    valid,
    mode: s.options.mode,
    showNames: s.options.showNames,
    coreReading: g && a ? {
      corners: { A: rp(g.A), B: rp(g.B), C: rp(g.C), D: rp(g.D) },
      midpoints: { M: rp(g.M), N: rp(g.N), P: rp(g.P), Q: rp(g.Q) },
      centreOfDiagonals: rp(g.O),
      octagonVerticesX1toX8: g.X.map(rp),
      areas: {
        parallelogram: r6(a.para),
        octagon: r6(a.octagon),
        octagonFraction: r6(a.octagonFraction),
        eighthTriangles: a.tri8Fractions.map(r6),
        twelfthTriangles: a.tri12Fractions.map(r6),
        innerParallelogramFraction: r6(a.innerFraction),
      },
      claims: g.claims,
      measures: {
        medianRatios: g.measures.medianRatios.map(r6),
        evenMidpointError: sig(g.measures.evenMidpointError),
        tol: sig(g.measures.tol),
      },
    } : null,
    savedRatioMatches: ratioMatch,
    savedClaimsMatch: claimsMatch,
    describe: C.describe(s),
    note: !valid
      ? "Some saved corners could not be read, so the core started from the live page's four corners; the reading below comes from those. "
        + (g && g.claims.octagonOneSixth
          ? "There the eight lines cut out an octagon of exactly 1/6 of the parallelogram."
          : "There the corners are too close together to cut an octagon.")
      : !g
        ? "The saved corners are too close together or degenerate, so the core cannot cut the octagon."
        : `Track.state saved the four corners together with the derived midpoints, X vertices, ratio and claims; the core rebuilds all of them from A, B, C, D alone. `
          + `Here the octagon is ${r6(a!.octagonFraction)} of the parallelogram (1/6), the eight triangles are 1/8 or 1/12 each and the inner parallelogram X1X3X5X7 is ${r6(a!.innerFraction)} (1/9). `
          + "This is a demo with no win or loss, and its area-sum proof is distinct from octagon-by-overlap's coverage argument.",
  };
}
