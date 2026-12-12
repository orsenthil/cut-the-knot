/*
 * run_game_logic actions and saved-position reader for Complete Quadrilateral.
 *
 * Everything is computed with the game's real core
 * (quadri-h/quadri-h-core.js, copied into src/generated/cores/ at build time as
 * cores["quadri-h"]). Four lines in general position cross in six points and
 * make four triangles, one for each line left out. The four orthocentres stay
 * on one line (the ortholine), which is perpendicular to the line through the
 * three diagonal midpoints (the Newton line) and is the common radical axis of
 * the circles on the diagonals as diameters; the four circumcircles meet in the
 * Miquel point. Board units are the page's: x to the right, y downwards, on a
 * 640 by 460 board, with line i drawn through points 2i and 2i+1 (AB, CD, EF, GH).
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Circle { center: Pt; radius: number; }
interface Centers {
  orthocenter: Pt | null;
  circumcenter: Pt | null;
  centroid: Pt;
  ninePointCenter: Pt | null;
  circumcircle: Circle | null;
}
interface Triangle {
  omitted: number;
  other: number[];
  vertices: (Pt | null)[];
  centers: Centers | null;
}
interface Diagonal {
  a: number; b: number; c: number; d: number;
  from: Pt | null; to: Pt | null; midpoint: Pt | null;
  circle: Circle | null;
}
interface Geometry {
  points: Pt[];
  lines: [Pt, Pt][];
  crossings: (Pt | null | undefined)[][];
  valid: boolean;
  triangles: Triangle[];
  orthocenters: (Pt | null)[];
  diagonals: Diagonal[];
  midpoints: (Pt | null)[];
  midline: [Pt, Pt] | null;
  ortholine: [Pt, Pt] | null;
  miquel: Pt | null;
  nineMeet: Pt | null;
  measures: Record<string, number>;
  claims: Record<string, boolean>;
  tol: number;
  scale: number;
}
interface QuadriState {
  points: Pt[];
  options: Record<string, boolean>;
  explored: boolean;
}

interface QuadriHCoreType {
  N: number;
  POINT_NAMES: string[];
  OPTION_KEYS: string[];
  point(x: number, y: number): Pt;
  start(options?: Record<string, boolean>): QuadriState;
  movePoint(state: QuadriState, index: number, p: Pt): QuadriState;
  setOption(state: QuadriState, key: string, on: boolean): QuadriState;
  compute(state: QuadriState): Geometry | null;
  describe(state: QuadriState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): QuadriHCoreType => {
  const entry = (cores as unknown as Record<string, { QuadriHCore: QuadriHCoreType } | undefined>)["quadri-h"];
  if (!entry?.QuadriHCore) {
    throw new Error(
      'the generated cores have no "quadri-h" entry yet: add ' +
      '"quadri-h/quadri-h-core.js": ["QuadriHCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.QuadriHCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const round = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const pt = (p: Pt | null | undefined): Pt | null => (p && finite(p.x) && finite(p.y) ? round(p) : null);
const seg = (l: [Pt, Pt] | null): Json | null => (l ? { from: round(l[0]), to: round(l[1]) } : null);
const MAX = 1e6;

const NOTE =
  "Board units: x to the right, y downwards, on a 640 by 460 board. Line i passes through points 2i and 2i+1 " +
  "(AB, CD, EF, GH) and triangle i is the one that omits line i. The claims are the page's own tests: the three " +
  "diagonal midpoints on the Newton line, the four orthocentres on the ortholine perpendicular to it, the ortholine " +
  "as the common radical axis of the three diagonal circles, the Miquel point on all four circumcircles, the four " +
  "nine-point perpendiculars meeting on the ortholine, the Euler-line parallelism agreeing across the four " +
  "triangles, and cross ratio -1 on each diagonal. Measures are rounded to three significant digits.";

const lineName = (C: QuadriHCoreType, i: number): string => C.POINT_NAMES[2 * i] + C.POINT_NAMES[2 * i + 1];

/** The picture the core computes from a position, rounded for reading. */
function reading(C: QuadriHCoreType, s: QuadriState): Json {
  const g = C.compute(s);
  if (!g) throw new Error("the core could not draw this position: give eight finite points");
  const crossings: Json[] = [];
  for (let i = 0; i < C.N; i++) {
    for (let j = i + 1; j < C.N; j++) {
      crossings.push({ lines: `${lineName(C, i)} x ${lineName(C, j)}`, at: pt(g.crossings[i][j]) });
    }
  }
  return {
    sixCrossings: g.valid,
    crossings,
    triangles: g.triangles.map((t) => ({
      omits: lineName(C, t.omitted),
      vertices: t.vertices.map(pt),
      orthocenter: pt(t.centers?.orthocenter),
      circumcenter: pt(t.centers?.circumcenter),
      centroid: pt(t.centers?.centroid),
      ninePointCenter: pt(t.centers?.ninePointCenter),
      circumcircle: t.centers?.circumcircle
        ? { centre: round(t.centers.circumcircle.center), radius: r3(t.centers.circumcircle.radius) }
        : null,
    })),
    diagonals: g.diagonals.map((d) => ({
      ends: `${lineName(C, d.a)}-${lineName(C, d.b)} and ${lineName(C, d.c)}-${lineName(C, d.d)}`,
      from: pt(d.from),
      to: pt(d.to),
      midpoint: pt(d.midpoint),
      circle: d.circle ? { centre: round(d.circle.center), radius: r3(d.circle.radius) } : null,
    })),
    orthocenters: g.orthocenters.map(pt),
    ortholine: seg(g.ortholine),
    midpoints: g.midpoints.map(pt),
    midline: seg(g.midline),
    miquelPoint: pt(g.miquel),
    ninePointMeet: pt(g.nineMeet),
    measures: Object.fromEntries(
      Object.entries(g.measures).map(([k, v]) => [k, Number.isFinite(v) ? Number(v.toExponential(3)) : null]),
    ),
    claims: g.claims,
    status: C.describe(s),
  };
}

/** Just the landmarks, for a before-and-after comparison. */
function landmarks(C: QuadriHCoreType, s: QuadriState): Json {
  const g = C.compute(s);
  if (!g) return {};
  return {
    sixCrossings: g.valid,
    orthocenters: g.orthocenters.map(pt),
    ortholine: seg(g.ortholine),
    midline: seg(g.midline),
    miquelPoint: pt(g.miquel),
    ninePointMeet: pt(g.nineMeet),
    allClaimsHold: g.claims.all,
  };
}

/** Eight [x, y] pairs as the page's handles, in the order A, B, C, D, E, F, G, H. */
function pointsFrom(C: QuadriHCoreType, base: QuadriState, raw: unknown): QuadriState {
  if (raw === undefined || raw === null) return base;
  if (!Array.isArray(raw) || raw.length !== 2 * C.N) {
    throw new Error(`argument "points" must be ${2 * C.N} [x, y] pairs, got ${JSON.stringify(raw)}`);
  }
  let s = base;
  raw.forEach((v, i) => {
    if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
      throw new Error(`points[${i}] must be a pair of finite numbers, got ${JSON.stringify(v)}`);
    }
    s = C.movePoint(s, i, { x: v[0] as number, y: v[1] as number });
  });
  return s;
}

/** Checkbox flags: any of the page's keys, each true or false, applied to the state. */
function optionsFrom(C: QuadriHCoreType, base: QuadriState, raw: unknown): QuadriState {
  if (raw === undefined || raw === null) return base;
  if (!isPlain(raw)) throw new Error(`argument "options" must be an object of true/false flags, got ${JSON.stringify(raw)}`);
  let s = base;
  for (const key of Object.keys(raw)) {
    if (!C.OPTION_KEYS.includes(key)) {
      throw new Error(`unknown option "${key}": the page's flags are ${C.OPTION_KEYS.join(", ")}`);
    }
    const v = raw[key];
    if (typeof v !== "boolean") throw new Error(`options.${key} must be true or false, got ${JSON.stringify(v)}`);
    s = C.setOption(s, key, v);
  }
  return s;
}

const nameOrIndex = (C: QuadriHCoreType, v: unknown): number => {
  if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 2 * C.N) return v;
  if (typeof v === "string") {
    const i = C.POINT_NAMES.indexOf(v.trim().toUpperCase());
    if (i >= 0) return i;
  }
  throw new Error(
    `argument "point" must be one of ${C.POINT_NAMES.join(", ")} or an index 0 to ${2 * C.N - 1}, got ${JSON.stringify(v)}`,
  );
};

export function actions(): GameActions {
  return {
    figure: {
      describe:
        "Draw a complete quadrilateral from four lines: eight [x, y] `points` (line i through points 2i and 2i+1) " +
        "and optional checkbox `options` (any of the page's 15 flags, e.g. orthocenters, ortholine, midline, " +
        "circumcircles, diagonalCircles). Returns the six crossings, the four triangles with their centres, the four " +
        "orthocentres and their ortholine, the three diagonal midpoints and the Newton line, the Miquel point, the " +
        "nine-point meeting point, and which of the page's claims hold. Omit `points` for the opening position.",
      args: '{ "options": { "orthocenters": true, "ortholine": true, "midline": true } }',
      run: (args) => {
        const C = core();
        const s = pointsFrom(C, optionsFrom(C, C.start(), args["options"]), args["points"]);
        return { points: s.points.map(round), options: s.options, ...reading(C, s), note: NOTE };
      },
    },

    move_point: {
      describe:
        "From the opening position (or the eight `points` given), drag one handle (`point`, A to H or an index 0 to 7) " +
        "to board x, y as the page does, clamped to the board. Returns the orthocentres, ortholine, Newton line and " +
        "Miquel point before and after, plus the full picture after the drag.",
      args: '{ "point": "E", "x": 380, "y": 60 }',
      run: (args) => {
        const C = core();
        const before = pointsFrom(C, optionsFrom(C, C.start(), args["options"]), args["points"]);
        const index = nameOrIndex(C, args["point"]);
        const x = num(args, "x");
        const y = num(args, "y");
        const after = C.movePoint(before, index, C.point(x, y));
        return {
          dragged: C.POINT_NAMES[index],
          to: round(after.points[index]),
          before: landmarks(C, before),
          after: landmarks(C, after),
          picture: reading(C, after),
          note: "The dragged point is clamped to the board as the page clamps it. " + NOTE,
        };
      },
    },
  };
}

function savedPt(v: unknown, what: string): Pt {
  if (!isPlain(v) || !finite(v.x) || !finite(v.y) || Math.abs(v.x) > MAX || Math.abs(v.y) > MAX) {
    throw new Error(`saved Complete Quadrilateral position: ${what} must be a point with finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Complete Quadrilateral state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Complete Quadrilateral position must be an object with points, options and explored");
  }
  const bad = (why: string): never => {
    throw new Error(`saved Complete Quadrilateral position: ${why}`);
  };
  const C = core();
  const rawPoints = state.points;
  if (!Array.isArray(rawPoints) || rawPoints.length !== 2 * C.N) {
    bad(`"points" must be ${2 * C.N} points, got ${JSON.stringify(rawPoints)}`);
  }
  const options = state.options;
  if (!isPlain(options)) bad(`"options" must be an object, got ${JSON.stringify(options)}`);
  for (const key of C.OPTION_KEYS) {
    if (typeof (options as Json)[key] !== "boolean") {
      bad(`"options.${key}" must be true or false, got ${JSON.stringify((options as Json)[key])}`);
    }
  }
  const explored = state.explored === undefined ? false : state.explored;
  if (typeof explored !== "boolean") bad(`"explored" must be true or false, got ${JSON.stringify(explored)}`);
  let s = C.start(options as Record<string, boolean>);
  (rawPoints as unknown[]).forEach((v, i) => {
    const p = savedPt(v, `points[${i}]`);
    s = C.movePoint(s, i, p);
  });
  s = { ...s, explored: explored as boolean };
  return {
    valid: true,
    points: s.points.map(round),
    options: s.options,
    explored: s.explored,
    ...reading(C, s),
    result: null,
    finished: null,
    note: NOTE + " This is a demonstration with nothing to win or lose.",
  };
}
