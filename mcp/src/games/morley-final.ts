/*
 * run_game_logic actions and saved-position reader for Morley Final.
 *
 * This is the last column of Bogomolny's Morley series, not the first Morley
 * triangle (morley), the cardioid-by-trisectors page (morley-cardi) or the
 * Morley circles page (morley-circles). Reflect the origin in the three sides
 * of a triangle and take the three cube roots of each reflected "turn". The
 * applet's formula for the centre of a cardioid tangent to the three lines
 * then gives nine perpendicular bisectors: the axes of the 3-line. They come
 * in three families of three parallel lines, 60 degrees apart, and taking one
 * line from each family cuts out 3 x 3 x 3 = 27 equilateral triangles. The
 * article's earlier count of 18 was a mistake. In general an n-line has
 * n^(n-2) families of n axes, hence n^(n-1) lines.
 *
 * Everything below is measured by the real core
 * (morley-final/morley-final-core.js, copied into src/generated/cores/ at
 * build time): the intersections use its Intersect, the directions and angles
 * come from its computed axes, and the counts come from its axisCounts. Board
 * coordinates are the page's 400 x 250 SVG with y downward. See _shared.ts
 * for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = { p: Pt; q: Pt };
type Axis = Line & { family: number; i: number; j: number };
type CoreState = {
  width: number;
  height: number;
  vertices: Pt[];
  center: Pt;
  cusp: Pt;
  show: Record<string, boolean>;
};
type Figure = {
  vertices: Pt[];
  angles: number[];
  morleys: Pt[];
  internal: Line[];
  external: Line[];
  spurious: Line[];
  axes: Axis[];
  cardioid: Pt[];
  center: Pt;
  cusp: Pt;
};
type Counts = { families: number; lines: number };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  names: string[];
  start(options?: Json): CoreState;
  compute(state: CoreState): Figure;
  axesOf(state: CoreState): Axis[];
  axisCounts(n: number): Counts;
  cardioidPoints(center: Pt, cusp: Pt): Pt[];
  angle(a: Pt, b: Pt, c: Pt): number;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  movePoint(state: CoreState, name: string, p: Pt): CoreState;
};

const core = (): Core =>
  cores["morley-final"].MorleyFinalCore as unknown as Core;

const FLAGS = ["axes", "trisectors", "cardioid", "extended", "spurious"];
/** The core's residuals are ~1e-14; allow for pixel-rounded browser drags. */
const TOL = 1e-7;

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const pt = (p: Pt): Pt => ({ x: round(p.x), y: round(p.y) });
const deg = (r: number): number => r * 180 / Math.PI;
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
const mod180 = (t: number): number => ((t % 180) + 180) % 180;
/** The smaller angle between two unoriented lines (so parallel means 0). */
const gap = (a: number, b: number): number => {
  const d = mod180(a - b);
  return Math.min(d, 180 - d);
};
const axisDir = (a: Axis): number =>
  mod180(deg(Math.atan2(a.q.y - a.p.y, a.q.x - a.p.x)));
const axisId = (a: Axis): string => `S(${a.i},${a.j})`;

/** A point as the page saves it ({x, y}) or as a short [x, y]. */
function readPoint(v: unknown, where: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${where} must be [x, y]`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (v !== null && typeof v === "object") {
    const o = v as Json;
    x = num(o, "x"); y = num(o, "y");
  } else {
    throw new Error(`${where} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${where} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** Validate the exact object the page passes to Track.state. */
function readState(v: unknown, where: string): CoreState {
  if (!v || typeof v !== "object" || Array.isArray(v)) {
    throw new Error(`${where} must be the position object Track.state saves`);
  }
  const o = v as Json;
  const width = num(o, "width"), height = num(o, "height");
  if (!(width > 0) || !(height > 0)) throw new Error(`${where}.width and .height must be positive`);
  const raw = o.vertices;
  if (!Array.isArray(raw) || raw.length !== 3) {
    throw new Error(`${where}.vertices must be an array of three points A, B, C`);
  }
  const vertices = [0, 1, 2].map((i) => readPoint(raw[i], `${where}.vertices[${i}]`));
  const center = readPoint(o.center, `${where}.center`);
  const cusp = readPoint(o.cusp, `${where}.cusp`);
  const rawShow = o.show !== null && typeof o.show === "object" && !Array.isArray(o.show)
    ? o.show as Json : {};
  const show: Record<string, boolean> = {};
  for (const flag of FLAGS) {
    const value = rawShow[flag];
    if (value === undefined) show[flag] = false;
    else if (typeof value === "boolean") show[flag] = value;
    else throw new Error(`${where}.show.${flag} must be true or false`);
  }
  return { width, height, vertices, center, cusp, show };
}

/**
 * Either a saved `state` verbatim, or a figure built by the core from the
 * opening triangle with optional drags. Page drags are clamped to the board,
 * so supplied points go through the core's movePoint as well.
 */
function stateFromArgs(C: Core, args: Json): CoreState {
  if (args.state !== undefined && args.state !== null) {
    return readState(args.state, 'argument "state"');
  }
  const width = args.width === undefined ? C.WIDTH : num(args, "width");
  const height = args.height === undefined ? C.HEIGHT : num(args, "height");
  if (!(width > 0) || !(height > 0)) {
    throw new Error('arguments "width" and "height" must be positive');
  }
  let s = C.start({ width, height });
  const rawV = args.vertices;
  if (rawV !== undefined && rawV !== null) {
    if (!Array.isArray(rawV) || rawV.length !== 3) {
      throw new Error('argument "vertices" must be three points [A, B, C]');
    }
    ["A", "B", "C"].forEach((name, i) => {
      s = C.movePoint(s, name, readPoint(rawV[i], `argument "vertices[${i}]"`));
    });
  }
  if (args.center !== undefined && args.center !== null) {
    s = C.movePoint(s, "center", readPoint(args.center, 'argument "center"'));
  }
  if (args.cusp !== undefined && args.cusp !== null) {
    s = C.movePoint(s, "cusp", readPoint(args.cusp, 'argument "cusp"'));
  }
  return s;
}

/** The core's angle at B must be a genuine angle, not 0 or pi. */
function checkTriangle(C: Core, s: CoreState): void {
  const [A, B, Cc] = s.vertices;
  const angles = [C.angle(B, A, Cc), C.angle(Cc, B, A), C.angle(A, Cc, B)];
  if (!angles.every((a) => Number.isFinite(a) && a > 0 && a < Math.PI)) {
    throw new Error(
      "A, B and C must form a genuine triangle: two vertices coincide or the three are collinear",
    );
  }
}

/** Re-measure everything the applet draws, and count the 27 triangles. */
function measure(C: Core, s: CoreState) {
  checkTriangle(C, s);
  const f = C.compute(s);
  const families = [0, 1, 2].map((k) => f.axes.filter((a) => a.family === k));
  if (families.some((g) => g.length !== 3)) {
    throw new Error("the core did not produce three axes in each of the three families");
  }
  const dirs = families.map((g) => g.map(axisDir));
  // Measure all directions relative to the first line of the first family.
  const ref = dirs[0][0];
  const relative = dirs.map((ds) => ds.map((d) => {
    const t = mod180(d - ref);
    return t > 90 ? t - 180 : t;
  }));
  const means = relative.map((ds) => ds.reduce((a, b) => a + b, 0) / ds.length);
  const spread = Math.max(...relative.map((ds) => Math.max(...ds.map((d) =>
    Math.max(...ds.map((e) => Math.abs(d - e)))))));
  const gaps = [gap(means[0], means[1]), gap(means[0], means[2]), gap(means[1], means[2])];
  const sixtyApart = gaps.every((g) => Math.abs(g - 60) < 1e-6);
  const parallel = spread < 1e-6;

  const triangles: Array<{
    axes: string[];
    vertices: Pt[];
    sides: number[];
    relativeSideSpread: number | null;
    equilateral: boolean;
  }> = [];
  let equilateral = 0;
  let worst = 0;
  for (const a of families[0]) {
    for (const b of families[1]) {
      for (const c of families[2]) {
        const P = C.intersect(a.p, a.q, b.p, b.q);
        const Q = C.intersect(b.p, b.q, c.p, c.q);
        const R = C.intersect(c.p, c.q, a.p, a.q);
        const sides = [dist(P, Q), dist(Q, R), dist(R, P)];
        const mean = (sides[0] + sides[1] + sides[2]) / 3;
        const rel = sides.every(Number.isFinite) && mean > 0
          ? (Math.max(...sides) - Math.min(...sides)) / mean : NaN;
        const ok = Number.isFinite(rel) && rel <= TOL;
        if (ok) equilateral++;
        if (Number.isFinite(rel)) worst = Math.max(worst, rel);
        triangles.push({
          axes: [axisId(a), axisId(b), axisId(c)],
          vertices: [pt(P), pt(Q), pt(R)],
          sides: sides.map((d) => round(d)),
          relativeSideSpread: Number.isFinite(rel) ? Number(rel.toExponential(3)) : null,
          equilateral: ok,
        });
      }
    }
  }

  const counts = C.axisCounts(3);
  return {
    vertices: f.vertices.map(pt),
    anglesDegrees: f.angles.map((a) => round(deg(a), 9)),
    morleyPoints: f.morleys.map(pt),
    axes: {
      count: { families: counts.families, lines: counts.lines, perFamily: families.map((g) => g.length) },
      directionsByFamily: dirs.map((ds) => ds.map((d) => round(d, 6))),
      gapsDegrees: gaps.map((g) => round(g, 6)),
      withinFamilySpreadDegrees: round(spread, 9),
      threeParallelFamilies: parallel,
      sixtyDegreesApart: sixtyApart,
      lines: f.axes.map((a) => ({
        S: axisId(a), family: a.family,
        p: pt(a.p), q: pt(a.q), directionDegrees: round(axisDir(a), 6),
      })),
    },
    triangles: {
      total: families.reduce((n, g) => n * g.length, 1),
      equilateral,
      worstRelativeSideSpread: Number(worst.toExponential(3)),
      allEquilateral: equilateral === 27,
      examples: triangles.slice(0, 2),
    },
    cardioid: {
      center: pt(f.center), cusp: pt(f.cusp),
      outlinePoints: f.cardioid.length,
      radius: round(2 * dist(s.center, s.cusp)),
    },
    trisectors: {
      internal: f.internal.length, external: f.external.length, spurious: f.spurious.length,
    },
  };
}

const THREE_LINE_NOTE =
  "Morley Final builds the axes of the 3-line, not the single Morley triangle of the morley applet: reflect the origin in each side, take the three cube roots of the resulting turns, and the nine perpendicular bisectors the applet's cardioid-centre formula produces are the axes. They fall into three families of three parallel lines with 60-degree gaps; picking one from each family gives 3 x 3 x 3 = 27 equilateral triangles, correcting the article's older count of 18. Every intersection and side above is computed by the real core, so 'allEquilateral' means all 27 triples passed within 1e-7 of their side length.";
const AXIS_COUNTS_NOTE =
  "The page's general count, straight from the core's axisCounts: an n-line has n^(n-2) families of n axes, hence n^(n-1) axes in all. For n = 3 this is 3 families of 3 axes = 9 axes, and choosing one from each family makes 27 equilateral triangles (not the older miscount of 18). This is the 3-line/cardioid construction of Morley Final, not the first Morley triangle, the Morley cardioid page or the Morley circles page.";
const POSITION_NOTE =
  "Track.state saved the board size, the three vertices, the cardioid centre and cusp and the five display flags. The core rebuilds the Morley points, the nine axes, their three parallel 60-degree families, the cardioid outline and all 27 equilateral triangles from those saved points. This is a demonstration, so there is no win or loss.";

export function actions(): GameActions {
  return {
    nine_axes: {
      describe:
        "Draw the 3-line behind Morley's theorem from a triangle A, B, C given as `vertices` (three [x, y] points on the page's 400 x 250 board), or pass a saved `state`. Using the real MorleyFinalCore, reflect the origin in the sides and take cube roots of the turns to get nine axes; check that they form three parallel families 60 degrees apart and that all 3 x 3 x 3 = 27 choices of one line per family make equilateral triangles (the article's older count of 18 was wrong). Reports the angles, Morley points, axis directions, all 27 triangles' worst side error, the cardioid outline and the counts. Unlike the morley, morley-cardi and morley-circles applets this is the nine-axis 3-line picture. The three points must form a genuine triangle and are clamped to the board like the page's drags.",
      args: '{ "vertices": [[80, 210], [300, 60], [350, 220]] }',
      run: (args) => {
        const C = core();
        const reading = measure(C, stateFromArgs(C, args));
        return { ...reading, note: THREE_LINE_NOTE };
      },
    },
    axis_counts: {
      describe:
        "The page's n-line generalization from the real core's axisCounts: an n-line has n^(n-2) families of n axes, so n^(n-1) lines in total. Give an integer `n` from 2 to 12 (default 3); the result also lists the counts for n = 2..8 and the concrete n = 3 case of 3 families, 9 axes and 27 equilateral triangles rather than the older miscount of 18. This is the Morley Final 3-line/cardioid picture, not the first Morley triangle or the Morley circles applets.",
      args: '{ "n": 5 }',
      run: (args) => {
        const C = core();
        const n = num(args, "n", 3);
        if (!Number.isInteger(n) || n < 2 || n > 12) {
          throw new Error('argument "n" must be an integer from 2 to 12');
        }
        const chosen = C.axisCounts(n);
        const table = [];
        for (let k = 2; k <= 8; k++) {
          const c = C.axisCounts(k);
          table.push({ n: k, families: c.families, lines: c.lines });
        }
        return {
          n,
          families: chosen.families,
          lines: chosen.lines,
          forN3: { families: 3, lines: 9, equilateralTriangles: 27, olderMiscount: 18 },
          table,
          note: AXIS_COUNTS_NOTE,
        };
      },
    },
  };
}

/** Echo the saved Track.state fields and re-measure the picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Morley Final state version ${stateVersion}`);
  const C = core();
  const s = readState(state, "saved state");
  const saved = {
    width: s.width,
    height: s.height,
    vertices: s.vertices.map(pt),
    center: pt(s.center),
    cusp: pt(s.cusp),
    show: s.show,
  };
  try {
    const reading = measure(C, s);
    return {
      stateVersion,
      ...saved,
      reading,
      note: POSITION_NOTE +
        (reading.triangles.allEquilateral ? "" : " Some triples failed the equilateral check at this position."),
    };
  } catch (err) {
    return {
      stateVersion,
      ...saved,
      valid: false,
      note: err instanceof Error ? err.message : String(err),
    };
  }
}
