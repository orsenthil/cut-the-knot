/*
 * run_game_logic actions and saved-position reader for Pascal Lines.
 *
 * The real core is pascal-lines/pascal-lines-core.js, copied into
 * src/generated/cores/ at build time. Six lettered points sit on one circle;
 * reading them in any of the 6!/(6*2) = 60 essentially different hexagon orders
 * gives three crossings of opposite sides which Pascal's theorem puts on one
 * line. The page's Steiner and Kirkman views each pick three hexagons whose
 * Pascal lines pass through one point (20 Steiner points and 60 Kirkman
 * points). Every number below is measured by the core on the points and
 * permutations supplied, including the applet's own choice of which two
 * crossings to join. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { c: Pt; r: number };
type Colors = { red: boolean; green: boolean; blue: boolean };
type State = {
  points: Record<string, Pt>;
  circle: Circle;
  perm: number[];
  mode: string;
  colors: Colors;
  showNames: boolean;
  showHexagon: boolean;
  moves: number;
  explored: boolean;
};
type PascalLine = {
  a: Pt; b: Pt; crossings: Pt[]; chosen: Pt[]; degenerate: boolean;
};
type Compute = {
  hexes: Record<string, Pt[]>;
  lines: Record<string, PascalLine>;
  meeting: { point: Pt; count: number; intersections: Pt[] } | null;
  hexesShown: string[];
};
type CrossPoint = { point: Pt; count: number; intersections: Pt[] };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  LABELS: string[];
  COLORS: string[];
  MODES: string[];
  HEXAGONS: Record<string, Record<string, number[]>>;
  HEX_NAMES: Record<string, Record<string, string>>;
  start(options?: Json): State;
  fromPoints(points: Record<string, Pt>, options?: Json): State;
  compute(s: State): Compute;
  hexagon(s: State, color: string): Pt[];
  hexagonNames(s: State, color: string): string;
  pascalLine(hex: Pt[]): PascalLine;
  crossPoint(a: PascalLine, b: PascalLine, c: PascalLine): CrossPoint;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  intersectExact(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  lineCoefficients(a: Pt, b: Pt): number[] | null;
  dist(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  canonicalHexagon(order: number[]): number[];
  allPermutations(): number[][];
  allHexagons(): number[][];
  theoremTriples(kind: string): number[][];
  result(s: State): string | null;
  describe(s: State, g?: Compute): string;
};

const core = (): Core => cores["pascal-lines"].PascalLinesCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const IDENTITY: number[] = [0, 1, 2, 3, 4, 5];
const TOL = 1e-8;

const HEXAGON_NOTE =
  "Starting anywhere in a six-vertex cycle and going either way round describes the same hexagon, so the 720 written orders of A..F fall into 720/(6*2) = 60 classes. The core enumerates all 720 permutations and keeps one canonical representative of each under rotation and reversal; the printed ids are the indices of those representatives in the core's sorted list of 60.";
const LINE_NOTE =
  "Pascal's theorem says the three crossings of opposite sides of a hexagon inscribed in a conic are collinear. This action rebuilds the three crossings with the core's scale-free intersection, measures the third crossing's distance from the exact line through the other two in circle radii, and also reports which pair the applet actually joins: it uses the two crossings more than ten units apart, falling back to its third and second crossings otherwise. A determinant below one pixel is treated as parallel by the applet, so near-parallel sides can leave a crossing unmarked.";
const TRIPLE_NOTE =
  "In Steiner's view ABCDEF, ADEBCF and ADCFEB have concurrent Pascal lines; in Kirkman's view ABFDCE, AEFBDC and ABDFEC do. Cross averages the finite pairwise intersections of the three drawn lines, which is their common point when they concur; the determinant of the three normalised line equations is another check. Relabelling the six points gives exactly 20 Steiner triples (one through each of the 60 hexagons) and 60 Kirkman triples (three through each hexagon). The page counts only these two families, not every concurrent triple of Pascal lines.";

/** Accept { x, y } or [x, y] with finite coordinates. */
function pointValue(v: unknown, where: string): Pt {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${where} must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`${where} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${where} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  return v === undefined || v === null ? { ...fallback } : pointValue(v, `argument "${key}"`);
}

/** All six labelled points, or null to keep the opening circle positions. */
function pointsArg(C: Core, args: Json): Record<string, Pt> | null {
  const v = args.points;
  if (v === undefined || v === null) return null;
  if (!isPlain(v)) throw new Error('argument "points" must be an object with A, B, C, D, E and F');
  return Object.fromEntries(C.LABELS.map((name) => {
    if (v[name] === undefined || v[name] === null) {
      throw new Error(`argument "points" needs all six points; ${name} is missing`);
    }
    return [name, pointValue(v[name], `points.${name}`)];
  })) as Record<string, Pt>;
}

function permArg(args: Json, key: string): number[] {
  const v = args[key];
  if (v === undefined || v === null) return [...IDENTITY];
  if (!Array.isArray(v) || v.length !== 6) {
    throw new Error(`argument "${key}" must be an array of six slot indices 0..5`);
  }
  const perm = v.map((x) => Number(x));
  if (!perm.every((n) => Number.isInteger(n) && n >= 0 && n <= 5) || new Set(perm).size !== 6) {
    throw new Error(`argument "${key}" must be a permutation of 0..5, got ${JSON.stringify(v)}`);
  }
  return perm;
}

function modeArg(C: Core, args: Json): string {
  const v = args.mode;
  if (v === undefined || v === null) return C.MODES[0];
  const mode = String(v);
  if (!C.MODES.includes(mode)) {
    throw new Error(`argument "mode" must be one of ${C.MODES.join(", ")}, got ${JSON.stringify(v)}`);
  }
  return mode;
}

function colorArg(C: Core, args: Json): string {
  const v = args.color;
  if (v === undefined || v === null) return C.COLORS[0];
  const color = String(v);
  if (!C.COLORS.includes(color)) {
    throw new Error(`argument "color" must be one of ${C.COLORS.join(", ")}, got ${JSON.stringify(v)}`);
  }
  return color;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

function intArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`argument "${key}" must be a non-negative integer, got ${JSON.stringify(v)}`);
  }
  return n;
}

function colorsArg(C: Core, args: Json): Colors {
  const base = C.start().colors;
  const v = args.colors;
  if (v === undefined || v === null) return { ...base };
  if (!isPlain(v)) throw new Error('argument "colors" must be an object of red/green/blue booleans');
  return Object.fromEntries(C.COLORS.map((color) =>
    [color, boolArg(v, color, base[color as keyof Colors])])) as unknown as Colors;
}

/** A real core state; omitted options keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points and options");
  const home = C.start();
  const opts = {
    perm: permArg(args, "perm"),
    mode: modeArg(C, args),
    colors: colorsArg(C, args),
    showNames: boolArg(args, "showNames", home.showNames),
    showHexagon: boolArg(args, "showHexagon", home.showHexagon),
  };
  const points = pointsArg(C, args);
  const s = points ? C.fromPoints(points, opts) : C.start(opts);
  s.moves = intArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** The saved state is the core's own plain data; rebuild it, checking each field. */
function savedState(C: Core, state: Json): State {
  if (!isPlain(state)) throw new Error("the saved position must be an object");
  const home = C.start();
  const rawPoints = state.points;
  if (!isPlain(rawPoints)) throw new Error("the saved position needs six labelled points");
  const points = Object.fromEntries(C.LABELS.map((name) =>
    [name, pointValue(rawPoints[name], `points.${name}`)])) as Record<string, Pt>;
  const perm = permArg(state, "perm");
  const mode = modeArg(C, state);
  const colors = colorsArg(C, state);
  const s = C.fromPoints(points, {
    perm, mode, colors,
    showNames: boolArg(state, "showNames", home.showNames),
    showHexagon: boolArg(state, "showHexagon", home.showHexagon),
  });
  if (state.circle !== undefined && state.circle !== null) {
    if (!isPlain(state.circle)) throw new Error('the saved "circle" must be an object');
    const c = pointValue(state.circle.c, "circle.c");
    const r = Number(state.circle.r);
    if (!Number.isFinite(r) || r <= 0) throw new Error('the saved "circle.r" must be a positive number');
    s.circle = { c, r };
  }
  s.moves = intArg(state, "moves", 0);
  s.explored = boolArg(state, "explored", false);
  return s;
}

/** Determinant of three normalised line equations [a, b, c]. */
function determinant(rows: number[][]): number {
  return rows[0][0] * (rows[1][1] * rows[2][2] - rows[1][2] * rows[2][1])
    - rows[0][1] * (rows[1][0] * rows[2][2] - rows[1][2] * rows[2][0])
    + rows[0][2] * (rows[1][0] * rows[2][1] - rows[1][1] * rows[2][0]);
}

/** Which of the three opposite-side crossings the applet joined. */
const CROSSING_LABELS = ["side1∩side4", "side2∩side5", "side3∩side6"];
function chosenIndices(line: PascalLine): (number | null)[] {
  return line.chosen.map((p) => {
    const i = line.crossings.findIndex((q) => q.x === p.x && q.y === p.y);
    return i < 0 ? null : i;
  });
}

/** The theorem triples after every relabelling, and how often each hexagon occurs. */
function tripleCounts(C: Core, kind: string) {
  const triples = C.theoremTriples(kind);
  const ids = new Map(C.allHexagons().map((h, i) => [h.join(""), i]));
  const counts = Array.from({ length: ids.size }, () => 0);
  for (const t of triples) {
    for (const id of t) if (id >= 0 && id < counts.length) counts[id]++;
  }
  return {
    count: triples.length,
    perHexagon: {
      min: counts.length ? Math.min(...counts) : 0,
      max: counts.length ? Math.max(...counts) : 0,
      allSixtyCovered: counts.length > 0 && counts.every((n) => n > 0),
    },
    sample: triples.slice(0, 3).map((t) => t.join(",")),
  };
}

const SAVED_ARGS = '{"mode":"steiner","perm":[0,1,2,3,4,5],"color":"red"}';

export function actions(): GameActions {
  return {
    sixty_hexagons: {
      describe:
        "Enumerate the 6! written orders of six labelled points with the real core and reduce them by starting point and direction to the 60 different hexagons they describe. An optional perm (six slot indices 0..5) is canonicalised and named in the chosen mode (Steiner or Kirkman); bad permutations or modes are rejected. The first representatives and the distinctness check come straight from the core.",
      args: '{"perm":[0,3,4,1,2,5],"mode":"steiner"}',
      run: (args) => {
        const C = core();
        const written = C.allPermutations();
        const hexagons = C.allHexagons();
        const perm = permArg(args, "perm");
        const canon = C.canonicalHexagon(perm);
        const ids = new Map(hexagons.map((h, i) => [h.join(""), i]));
        const s = readState(C, args);
        return {
          writtenOrders: written.length,
          distinctHexagons: hexagons.length,
          quotient: "6!/(6*2) = 60",
          allDistinct: new Set(written.map((p) => C.canonicalHexagon(p).join(""))).size === hexagons.length,
          firstRepresentatives: hexagons.slice(0, 6).map((h) => h.join("")),
          yourOrder: perm.join(""),
          canonicalOfYourOrder: canon.join(""),
          hexagonId: ids.get(canon.join("")) ?? null,
          hexagonNames: Object.fromEntries(C.COLORS.map((color) => [color, C.hexagonNames(s, color)])),
          view: s.mode,
          note: HEXAGON_NOTE,
        };
      },
    },

    pascal_collinearity: {
      describe:
        "For six points on a circle (each A..F as {x,y} or [x,y]; omit them for the page's opening positions), a hexagon slot order perm and a colour whose hexagon to inspect, find the three crossings of opposite sides and measure how far the third sits from the line through the other two, in circle radii. The core also says which two crossings its Pascal line actually joins and reports its ten-unit fallback; a bad point, permutation, colour or mode is rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const color = colorArg(C, args);
        const hex = C.hexagon(s, color);
        const drawn = C.pascalLine(hex);
        const exact = [
          C.intersectExact(hex[0], hex[1], hex[3], hex[4]),
          C.intersectExact(hex[1], hex[2], hex[4], hex[5]),
          C.intersectExact(hex[2], hex[3], hex[5], hex[0]),
        ];
        const scale = s.circle.r;
        const residual = exact[0] && exact[1] && exact[2]
          ? C.distanceToLine(exact[2], exact[0], exact[1]) / scale : null;
        const indices = chosenIndices(drawn);
        return {
          view: s.mode,
          color,
          hexagonName: C.hexagonNames(s, color),
          vertices: hex.map(pt),
          exactCrossings: exact.map(pt),
          residualInRadii: sig(residual),
          scale: r6(scale),
          tolerance: TOL,
          collinear: residual !== null && Number.isFinite(residual) && Math.abs(residual) < TOL,
          crossingsOnBoard: drawn.crossings.filter((p) => C.finite(p)
            && p.x >= 0 && p.x <= C.WIDTH && p.y >= 0 && p.y <= C.HEIGHT).length,
          drawnThrough: indices.map((i) => (i === null ? null : CROSSING_LABELS[i])),
          drawnFrom: pt(drawn.a),
          drawnTo: pt(drawn.b),
          degenerate: drawn.degenerate,
          note: LINE_NOTE,
        };
      },
    },

    concurrent_triples: {
      describe:
        "Draw all three hexagons of the chosen Steiner or Kirkman view on the six points and check the core's marked meeting point of their Pascal lines, including the determinant of the three line equations and how far apart the three pairwise intersections are. It also enumerates the triples obtained by relabelling the six points, reporting the 20 Steiner and 60 Kirkman triples and their one and three incidences per hexagon. Points, a permutation and the mode may be supplied; a bad mode, point or permutation is rejected.",
      args: '{"mode":"steiner"}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        // The meeting point is computed only when all three colours are on.
        const shown = { ...s.colors, red: true, green: true, blue: true };
        const full: State = { ...s, colors: shown };
        const g = C.compute(full);
        const rows = C.COLORS.map((color) => {
          const line = g.lines[color];
          return C.lineCoefficients(line.a, line.b);
        });
        const det = rows.every((row) => row !== null) ? determinant(rows as number[][]) : null;
        const xs = g.meeting && g.meeting.intersections.filter(C.finite);
        let spread: number | null = null;
        if (xs && xs.length > 1) {
          spread = 0;
          for (let i = 0; i < xs.length; i++) {
            for (let j = i + 1; j < xs.length; j++) spread = Math.max(spread, C.dist(xs[i], xs[j]));
          }
        }
        const point = g.meeting && C.finite(g.meeting.point) ? g.meeting.point : null;
        return {
          view: s.mode,
          hexagonNames: Object.fromEntries(C.COLORS.map((color) => [color, C.hexagonNames(full, color)])),
          meeting: pt(point),
          finitePairwiseIntersections: g.meeting ? g.meeting.count : 0,
          pairSpread: r6(spread === null ? NaN : spread),
          lineDeterminant: sig(det),
          tolerance: TOL,
          concurrent: point !== null && g.meeting !== null && g.meeting.count === 3
            && det !== null && Math.abs(det) < TOL,
          status: C.describe(full, g),
          theoremTriples: {
            steiner: tripleCounts(C, "steiner"),
            kirkman: tripleCounts(C, "kirkman"),
          },
          note: TRIPLE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pascal Lines state version ${stateVersion}`);
  const C = core();
  const s = savedState(C, state);
  const g = C.compute(s);
  const shown = C.COLORS.filter((color) => s.colors[color as keyof Colors]);
  return {
    stateVersion,
    // The fields the page saved (a full core state, written by Track.state).
    points: Object.fromEntries(C.LABELS.map((name) => [name, pt(s.points[name])])),
    circle: { c: pt(s.circle.c), r: r6(s.circle.r) },
    perm: [...s.perm],
    mode: s.mode,
    colors: { ...s.colors },
    showNames: s.showNames,
    showHexagon: s.showHexagon,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    // What the core can say about the same picture.
    reading: {
      view: s.mode,
      hexagonNames: Object.fromEntries(C.COLORS.map((color) => [color, C.hexagonNames(s, color)])),
      colorsShown: shown,
      hexagonsDrawn: g.hexesShown,
      lines: Object.fromEntries(C.COLORS.map((color) => {
        const line = g.lines[color];
        return [color, {
          shown: shown.includes(color) && !line.degenerate,
          through: [pt(line.a), pt(line.b)],
          crossings: line.crossings.map(pt),
          drawnThrough: chosenIndices(line).map((i) => (i === null ? null : CROSSING_LABELS[i])),
          degenerate: line.degenerate,
        }];
      })),
      meeting: g.meeting && C.finite(g.meeting.point)
        ? { point: pt(g.meeting.point), finiteIntersections: g.meeting.count } : null,
      status: C.describe(s, g),
      note:
        "Track.state saves the core's whole picture: six points on the circle, the circle itself, the slot permutation, the Steiner/Kirkman view, the three colour switches, the two display switches and the move/explored flags. The core rebuilds all three hexagons, their Pascal lines and opposite-side crossings from those fields and reports the marked meeting point only when all three colours are on. "
        + `${LINE_NOTE} ${TRIPLE_NOTE}`,
    },
  };
}
