/*
 * run_game_logic actions and saved-position reader for Morley Circles.
 *
 * The real core is morley-circles/morley-circles-core.js, copied verbatim into
 * src/generated/cores/ at build time; every number below comes from it. Two
 * rays leave each corner of a triangle, each turned a fraction f of that
 * corner's angle away from a side; neighbouring rays meet in the inner Morley
 * triangle. At f = 1/3 that triangle is equilateral. The page's subject is a
 * further theorem: the six triangles wrapped around it have six incentres (or
 * circumcentres), and the three lines QA-OA, QB-OB, QC-OC joining opposite
 * centres meet exactly at Morley's centre when the centres are circumcentres
 * and f = 1/3 (Dergiades, corrected by Mongodi). With incentres the same lines
 * are only near-concurrent, and at f = 1/4 the exact claim fails.
 *
 * This is not the Morley page (which draws only the equilateral inner
 * triangle) nor Morley Cardi (five tangent lines and five cardioid centres).
 * Coordinates are the applet's 400 x 250 board, y downward; this is a demo, so
 * there is no win or loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Circle = { c: Point; r: number; kind: string } | null;
type Line = [Point, Point];
type State = {
  vertices: Point[];
  numerator: number;
  denominator: number;
  which: number;
  extendLines: boolean;
  showTriangles: boolean;
  showNapoleon: boolean;
  showCircles: boolean;
  whichLines: number;
  explored: boolean;
};
type Geometry = {
  vertices: Point[];
  morleys: Point[];
  rays: Point[];
  angles: number[];
  orientation: number;
  fraction: number;
  whichLines: number;
  circles: Record<string, Circle>;
  lines: Line[];
  napoleons: Array<{ base: Point[]; apexBC: Point; apexCA: Point; apexAB: Point }>;
  area: number;
  drawable: boolean;
};
type Core = {
  VIEW: { x: number; y: number; width: number; height: number };
  LIMITS: { numerator: [number, number]; denominator: [number, number] };
  DEFAULTS: Record<string, unknown>;
  LINE_NAMES: string[];
  homeVertices(): Point[];
  start(o?: Record<string, unknown>): State;
  fraction(s: State): number;
  setFraction(s: State, denominator: number, numerator: number): State;
  moveVertex(s: State, i: number, p: Point): State;
  setOption(s: State, key: string, value: unknown): State;
  reset(s: State): State;
  dist(a: Point, b: Point): number;
  valid(p: Point | null | undefined): boolean;
  intersectLines(a: Point, b: Point, c: Point, d: Point): Point;
  geometry(s: State): Geometry;
  result(s: State): null;
  describe(s: State): string;
};

const core = (): Core => cores["morley-circles"].MorleyCirclesCore as unknown as Core;

/* The core is exact up to floating point; tidy only the numbers we print. */
const EQ_TOL = 1e-6; // the core's own describe() equilateral test
const CONCUR_TOL = 1e-7; // board units; the circumcentre claim is exact at 1/3
const CIRCLE_KEYS = ["QA", "OA", "QB", "OB", "QC", "OC"];
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null => (Number.isFinite(v) ? Number(v.toExponential(3)) : null);
const maybe = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const pt = (p: Point | null | undefined): Point | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const copy = (p: Point): Point => ({ x: p.x, y: p.y });
const isObj = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** Perpendicular distance from p to the infinite line ab (board units). */
function lineDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  return len > 0 ? Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) / len : NaN;
}

/** A board point as [x, y] or { x, y }, with finite coordinates. */
function readPoint(v: unknown, label: string): Point {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${label}" must be [x, y] or { x, y }`);
    [x, y] = [Number(v[0]), Number(v[1])];
  } else if (isObj(v)) {
    [x, y] = [Number(v.x), Number(v.y)];
  } else {
    throw new Error(`argument "${label}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${label}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function readVertices(v: unknown, fallback: Point[]): Point[] {
  if (v === undefined || v === null) return fallback.map(copy);
  if (!Array.isArray(v) || v.length !== 3) {
    throw new Error('argument "vertices" must be three [x, y] or { x, y } points');
  }
  return v.map((p, i) => readPoint(p, `vertices[${i}]`));
}

/** Integers inside one of the applet's two counter ranges. */
function readIntegerIn(args: Json, key: string, lo: number, hi: number, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < lo || n > hi) {
    throw new Error(`argument "${key}" must be an integer in ${lo}..${hi}, got ${JSON.stringify(v)}`);
  }
  return n;
}

function readChoice(args: Json, key: string, hi: number, fallback: number): number {
  return readIntegerIn(args, key, 0, hi, fallback);
}

function readFlag(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** A real core state from validated arguments; omitted fields keep the opening picture. */
function buildState(C: Core, args: Json): State {
  if (!isObj(args)) throw new Error("arguments must be an object");
  const seed = C.start({});
  const s = C.start({
    vertices: readVertices(args.vertices, C.homeVertices()),
    denominator: readIntegerIn(args, "denominator", C.LIMITS.denominator[0], C.LIMITS.denominator[1], seed.denominator),
    numerator: readIntegerIn(args, "numerator", C.LIMITS.numerator[0], C.LIMITS.numerator[1], seed.numerator),
    which: readChoice(args, "which", 1, seed.which),
    whichLines: readChoice(args, "whichLines", 4, seed.whichLines),
    extendLines: readFlag(args, "extendLines", seed.extendLines),
    showTriangles: readFlag(args, "showTriangles", seed.showTriangles),
    showNapoleon: readFlag(args, "showNapoleon", seed.showNapoleon),
    showCircles: readFlag(args, "showCircles", seed.showCircles),
  });
  // start() ignores an explored passed in its options, so set it here.
  s.explored = readFlag(args, "explored", seed.explored);
  return s;
}

/** The core's whole picture at one position, in tutor-friendly units. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const label = `${s.denominator}/${s.numerator}`;
  const base = {
    label,
    fraction: r6(C.fraction(s)),
    centreKind: s.which === 0 ? "incenter" : "circumcenter",
    lineMode: s.whichLines,
    linesChosen: C.LINE_NAMES[s.whichLines] ?? "",
    explored: s.explored,
    status: C.describe(s),
    result: C.result(s),
  };
  if (!g || !g.drawable || g.morleys.some((p) => !C.valid(p)) || g.lines.length !== 3) {
    const collapsed = Math.abs(C.fraction(s) - 0.5) < 1e-9;
    return {
      ...base,
      drawable: false,
      reason: collapsed
        ? "At f = 1/2 the three Morley points collapse together, so the six surrounding triangles and their circles cannot be drawn."
        : "The construction is degenerate here (collinear corners, or an intersection ran off the board), so the applet draws no centre lines or circles.",
    };
  }

  const M = g.morleys;
  const sides = [C.dist(M[0], M[1]), C.dist(M[1], M[2]), C.dist(M[2], M[0])];
  const spread = Math.max(...sides) - Math.min(...sides);
  const L = g.lines;
  const meet = C.intersectLines(L[0][0], L[0][1], L[1][0], L[1][1]);
  const centre = point((M[0].x + M[1].x + M[2].x) / 3, (M[0].y + M[1].y + M[2].y) / 3);
  const thirdLineGap = C.valid(meet) ? lineDistance(meet, L[2][0], L[2][1]) : NaN;
  const centreGaps = L.map(([a, b]) => lineDistance(centre, a, b));
  const centreMax = Math.max(...centreGaps);
  const meetVsCentre = C.valid(meet) ? C.dist(meet, centre) : NaN;
  const circles = Object.fromEntries(CIRCLE_KEYS.map((k) => {
    const cc = g.circles[k];
    return [k, cc ? { centre: pt(cc.c), radius: r6(cc.r), kind: cc.kind } : null];
  }));

  return {
    ...base,
    drawable: true,
    anglesDeg: g.angles.map((a) => r6(a * 180 / Math.PI)),
    morleyVertices: M.map(pt),
    morleySides: sides.map(r6),
    equilateralSpread: sig(spread),
    equilateral: spread < EQ_TOL,
    morleyCentre: pt(centre),
    centreLines: L.map(([a, b], i) => ({
      from: pt(a),
      to: pt(b),
      name: ["first", "second", "third"][i],
    })),
    meetingPoint: pt(meet),
    thirdLineGap: sig(thirdLineGap),
    linesConcurrent: Number.isFinite(thirdLineGap) && thirdLineGap < CONCUR_TOL,
    centreGapsFromLines: centreGaps.map(sig),
    largestCentreGap: sig(centreMax),
    centreOnAllThreeLines: Number.isFinite(centreMax) && centreMax < CONCUR_TOL,
    meetingVsCentre: sig(meetVsCentre),
    provesMorleyTheorem: Number.isFinite(thirdLineGap) && thirdLineGap < CONCUR_TOL
      && Number.isFinite(centreMax) && centreMax < CONCUR_TOL,
    circles,
    area: maybe(g.area),
    napoleonApexes: g.napoleons.map((n) => ({
      base: n.base.map(pt), apexBC: pt(n.apexBC), apexCA: pt(n.apexCA), apexAB: pt(n.apexAB),
    })),
  };
}

/* Keep `point` local so this file needs no core helper for the centroid. */
function point(x: number, y: number): Point {
  return { x, y };
}

const DISTINCTION_NOTE =
  "This is the Morley Circles page: the six triangles wrapped around Morley's inner triangle, their six incentres or circumcentres, and the lines joining those centres. It is not the Morley page (which only draws the equilateral inner triangle from corner trisectors) nor Morley Cardi (five tangent lines whose four-line subsets touch five cardioids).";

const THEOREM_NOTE =
  "At f = 1/3 Morley's triangle is equilateral and the three opposite-centre lines QA-OA, QB-OB, QC-OC meet exactly at its centre when the six centres are circumcentres (Dergiades' theorem as corrected by Mongodi); the incentre version is only near-concurrent, as the old page's cautious 'appears' says. At f = 1/4 the exact claim generally fails. The applet's counters run from 1/100 to 100/3, wider than the page's stated 0 < r < 1, and f = 1/2 collapses the inner triangle to a point.";

const EXAMPLE_VERTICES = "[[164.33,52.83],[283.33,125],[158.33,197.17]]";

/** Up to twelve [denominator, numerator] pairs, each inside the applet's counter limits. */
function readFractions(v: unknown, C: Core): Array<[number, number]> {
  if (v === undefined || v === null) return [[1, 3], [1, 4]];
  if (!Array.isArray(v) || v.length === 0 || v.length > 12) {
    throw new Error('argument "fractions" must be an array of 1 to 12 [denominator, numerator] pairs');
  }
  return v.map((pair, i) => {
    if (!Array.isArray(pair) || pair.length !== 2) {
      throw new Error(`fractions[${i}] must be [denominator, numerator]`);
    }
    const den = Number(pair[0]), num = Number(pair[1]);
    if (!Number.isInteger(den) || den < C.LIMITS.denominator[0] || den > C.LIMITS.denominator[1]
        || !Number.isInteger(num) || num < C.LIMITS.numerator[0] || num > C.LIMITS.numerator[1]) {
      throw new Error(`fractions[${i}] must have denominator in 1..100 and numerator in 3..100`);
    }
    return [den, num] as [number, number];
  });
}

export function actions(): GameActions {
  return {
    six_centres: {
      describe:
        "For a triangle (three corners as [x, y] or { x, y } on the page's 400 x 250 board, y downward; omit them for the opening triangle), a fraction written as denominator/numerator, a centre choice (which = 0 incentres, 1 circumcentres) and a line mode (whichLines = 0..4, 0 joining opposite centres), run the real core's trisector-ray construction. Reports the inner Morley triangle's sides and whether it is equilateral, the three chosen centre lines, where the first two meet, how far that point is from the third line and from Morley's centre, the six circle centres/radii, the printed area and the five Napoleon apex sets. At denominator=1, numerator=3 with circumcentres and mode 0 the three lines concur exactly at Morley's centre; this is the Morley Circles page, not the Morley or Morley Cardi page. Corners are clamped into the board; counters must be integers with denominator 1..100 and numerator 3..100.",
      args: `{"vertices":${EXAMPLE_VERTICES},"denominator":1,"numerator":3,"which":1,"whichLines":0}`,
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        return {
          board: { width: C.VIEW.width, height: C.VIEW.height },
          ...r,
          note: `${THEOREM_NOTE} ${DISTINCTION_NOTE}`,
        };
      },
    },

    fraction_comparison: {
      describe:
        "Runs the real core on the same triangle at several fractions (default [1,3] and [1,4]) and compares the two centre choices side by side: for each fraction it reports whether the inner Morley triangle is equilateral and the gap of the three opposite-centre lines from meeting at one point and at that triangle's centre, once with incentres and once with circumcentres. This shows the exact theorem at 1/3 with circumcentres, its failure at 1/4, the merely near-concurrent incentre lines, and what happens outside the page's stated 0 < r < 1 range (such as 100/3) or at the degenerate 1/2. Accepts vertices as in six_centres and an optional fractions array of [denominator, numerator] pairs (1..100 and 3..100, at most twelve). This is the Morley Circles page, not Morley's trisector theorem or Morley Cardi.",
      args: `{"vertices":${EXAMPLE_VERTICES},"fractions":[[1,3],[1,4],[100,3],[2,4]]}`,
      run: (args) => {
        const C = core();
        const vertices = readVertices(args.vertices, C.homeVertices());
        const fractions = readFractions(args.fractions, C);
        const rows = fractions.flatMap(([denominator, numerator]) => [0, 1].map((which) => {
          const s = C.start({ vertices, denominator, numerator, which, whichLines: 0 });
          const r = reading(C, s);
          return {
            label: r.label,
            fraction: r.fraction,
            centreKind: r.centreKind,
            drawable: r.drawable,
            reason: "reason" in r ? r.reason : undefined,
            equilateral: "equilateral" in r ? r.equilateral : null,
            equilateralSpread: "equilateralSpread" in r ? r.equilateralSpread : null,
            thirdLineGap: "thirdLineGap" in r ? r.thirdLineGap : null,
            largestCentreGap: "largestCentreGap" in r ? r.largestCentreGap : null,
            linesConcurrent: "linesConcurrent" in r ? r.linesConcurrent : false,
            centreOnAllThreeLines: "centreOnAllThreeLines" in r ? r.centreOnAllThreeLines : false,
            provesMorleyTheorem: "provesMorleyTheorem" in r ? r.provesMorleyTheorem : false,
          };
        }));
        return {
          board: { width: C.VIEW.width, height: C.VIEW.height },
          rows,
          note: `${THEOREM_NOTE} The gaps are in board units, printed to three significant figures; a null means no drawable picture. ${DISTINCTION_NOTE}`,
        };
      },
    },
  };
}

/** Echo the saved fields Track.state wrote, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Morley Circles state version ${stateVersion}`);
  const C = core();
  const raw: Json = isObj(state) ? state : {};
  let savedReadable = true;

  const savedVertices = (() => {
    const v = raw.vertices;
    if (!Array.isArray(v) || v.length !== 3) {
      savedReadable = false;
      return C.homeVertices();
    }
    try {
      return v.map((p, i) => readPoint(p, `vertices[${i}]`));
    } catch {
      savedReadable = false;
      return C.homeVertices();
    }
  })();

  const savedInteger = (key: string, lo: number, hi: number, fallback: number): number => {
    const n = Number(raw[key]);
    if (!Number.isInteger(n) || n < lo || n > hi) {
      savedReadable = false;
      return fallback;
    }
    return n;
  };
  const denominator = savedInteger("denominator", C.LIMITS.denominator[0], C.LIMITS.denominator[1], 1);
  const numerator = savedInteger("numerator", C.LIMITS.numerator[0], C.LIMITS.numerator[1], 3);
  const which = savedInteger("which", 0, 1, 0);
  const whichLines = savedInteger("whichLines", 0, 4, 0);
  const savedFlag = (key: string): boolean => {
    if (raw[key] === undefined || raw[key] === null) return false;
    if (typeof raw[key] !== "boolean") savedReadable = false;
    return raw[key] === true;
  };
  const extendLines = savedFlag("extendLines");
  const showTriangles = savedFlag("showTriangles");
  const showNapoleon = savedFlag("showNapoleon");
  const showCircles = savedFlag("showCircles");
  const explored = savedFlag("explored");

  const s = C.start({
    vertices: savedVertices, denominator, numerator, which, whichLines,
    extendLines, showTriangles, showNapoleon, showCircles,
  });
  s.explored = explored;
  const r = reading(C, s);
  const g = C.geometry(s);

  /* The page also saved the Morley points and six circle centres; verify them. */
  let morleysMatch = false;
  if (Array.isArray(raw.morleys) && raw.morleys.length === 3 && g && g.drawable) {
    try {
      const sm = raw.morleys.map((p, i) => readPoint(p, `morleys[${i}]`));
      morleysMatch = sm.every((p, i) => C.valid(g.morleys[i]) && C.dist(p, g.morleys[i]) < 1e-6);
    } catch {
      morleysMatch = false;
    }
  }
  let circlesMatch = false;
  const savedCircles = raw.circles;
  if (isObj(savedCircles) && g && g.drawable) {
    try {
      circlesMatch = CIRCLE_KEYS.every((k) => {
        const cc = savedCircles[k];
        const fresh = g.circles[k];
        if (!isObj(cc) || !fresh) return false;
        const centre = readPoint(cc.c, `circles.${k}.c`);
        const radius = Number(cc.r);
        return C.valid(fresh.c) && C.dist(centre, fresh.c) < 1e-6
          && Number.isFinite(radius) && Math.abs(radius - fresh.r) < 1e-6
          && cc.kind === fresh.kind;
      });
    } catch {
      circlesMatch = false;
    }
  }

  return {
    ...state,
    stateVersion,
    savedReadable,
    saved: {
      vertices: s.vertices.map(pt),
      denominator: s.denominator,
      numerator: s.numerator,
      which: s.which,
      whichLines: s.whichLines,
      extendLines: s.extendLines,
      showTriangles: s.showTriangles,
      showNapoleon: s.showNapoleon,
      showCircles: s.showCircles,
      explored: s.explored,
    },
    savedMorleysMatch: morleysMatch,
    savedCirclesMatch: circlesMatch,
    reading: {
      ...r,
      note:
        (savedReadable
          ? "Track.state saved the three draggable corners, the two counters (f = top/bottom), the incentre/circumcentre and line-mode radios, the display switches, whether the picture was explored, and the Morley points and six circle centres the page drew. "
          : "Some saved fields could not be read, so the core's opening triangle and default options were reconstructed; the reading below is of that picture. ") +
        "The core rebuilds those points and circles, measures the inner triangle's sides and checks how close the chosen centre lines come to meeting at Morley's centre. There is no win or loss, only a finished exploration. " +
        DISTINCTION_NOTE,
    },
  };
}
