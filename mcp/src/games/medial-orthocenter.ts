/*
 * run_game_logic actions and saved-position reader for Equal Circles, Medial
 * Triangle and Orthocenter.
 *
 * Everything is computed with the game's real core
 * (medial-orthocenter/medial-orthocenter-core.js, copied into
 * src/generated/cores/ at build time as cores["medial-orthocenter"]).
 *
 * The problem: draw three circles of the same radius about the corners A, B,
 * C. Circle A cuts the line through the midpoints Mb, Mc in U and U'; circle
 * B cuts McMa in V, V'; circle C cuts MaMb in W, W'. All six points are the
 * same distance from the orthocenter H, because HU^2 = AU^2 - AH*HD (signed)
 * and AH*HD is the same for the three corners. The applet cuts the whole
 * line, not just the side of the medial triangle, and takes H as the average
 * of the three pairwise crossings of the altitudes. Board coordinates are the
 * page's: x to the right, y downwards, on a 500 by 340 board.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Circle { c: Pt; r: number; }
interface Geometry {
  A: Pt; B: Pt; C: Pt; Ma: Pt; Mb: Pt; Mc: Pt; Ha: Pt; Hb: Pt; Hc: Pt; H: Pt;
  radius: number;
  U: Pt[] | null; V: Pt[] | null; W: Pt[] | null;
  circle: Circle | null; hasCircle: boolean; cuts: number; hOk: boolean;
}
interface State {
  A: Pt; B: Pt; C: Pt; radius: number;
  showNames: boolean; showStatement: boolean; showHint: boolean;
  moves: number; explored: boolean;
}

interface MedialCoreType {
  VIEW: { width: number; height: number };
  RADIUS: { min: number; max: number; start: number };
  OPTION_KEYS: string[];
  start(options?: Json): State;
  compute(state: State): Geometry;
  points(g: Geometry): { name: string; p: Pt }[];
  describe(g: Geometry): string;
  dist(p: Pt, q: Pt): number;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): MedialCoreType => {
  const entry = (cores as unknown as Record<string, { MedialOrthocenterCore: MedialCoreType } | undefined>)["medial-orthocenter"];
  if (!entry?.MedialOrthocenterCore) {
    throw new Error(
      'the generated cores have no "medial-orthocenter" entry yet: add ' +
      '"medial-orthocenter/medial-orthocenter-core.js": ["MedialOrthocenterCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.MedialOrthocenterCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const pt = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const MAX = 1e6;

function pair(x: unknown, y: unknown, what: string): Pt {
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${what} must have finite numeric x and y, got ${JSON.stringify([x, y])}`);
  }
  return { x, y };
}

function pointOf(v: unknown, what: string): Pt {
  if (Array.isArray(v) && v.length === 2) return pair(v[0], v[1], what);
  if (isPlain(v)) return pair(v.x, v.y, what);
  throw new Error(`${what} must be a point [x, y], got ${JSON.stringify(v)}`);
}

function triangleArg(args: Json): Pt[] {
  const v = args.ABC;
  if (!Array.isArray(v) || v.length !== 3) {
    throw new Error(`argument "ABC" must be three points [x, y], got ${JSON.stringify(v)}`);
  }
  return v.map((p, i) => pointOf(p, `ABC[${i}]`));
}

function radiusOf(K: MedialCoreType, v: unknown, what: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || v < K.RADIUS.min || v > K.RADIUS.max) {
    throw new Error(`${what} must be a number from ${K.RADIUS.min} to ${K.RADIUS.max}, got ${JSON.stringify(v)}`);
  }
  return v;
}

/* Build the geometry with the core's own start and compute (the core clamps corners to the board). */
function build(K: MedialCoreType, abc: Pt[], radius: number): { s: State; g: Geometry } {
  const s = K.start({ A: abc[0], B: abc[1], C: abc[2], radius });
  return { s, g: K.compute(s) };
}

/* What the picture says: the six crossings, their distances from H, and the circle the applet draws. */
function report(K: MedialCoreType, s: State, g: Geometry) {
  const pts = K.points(g);
  const dists = g.hOk ? pts.map((q) => K.dist(g.H, q.p)) : [];
  const lo = dists.length ? Math.min(...dists) : null;
  const hi = dists.length ? Math.max(...dists) : null;
  const spread = lo === null || hi === null ? null : hi - lo;
  return {
    triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    radius: s.radius,
    midpoints: { Ma: pt(g.Ma), Mb: pt(g.Mb), Mc: pt(g.Mc) },
    orthocenter: g.hOk ? pt(g.H) : null,
    circlesReachingTheirLine: g.cuts,
    points: pts.map((q, i) => ({
      name: q.name,
      ...pt(q.p),
      distanceFromH: g.hOk ? r3(dists[i]) : null,
    })),
    sharedDistanceFromH: spread !== null && hi !== null && spread < 1e-6 * Math.max(1, hi) ? r3(hi) : null,
    spreadOfDistances: spread === null ? null : Number(spread.toExponential(3)),
    allEquidistantFromH: spread !== null && hi !== null && spread < 1e-6 * Math.max(1, hi),
    circle: g.circle ? { centre: pt(g.circle.c), radius: r3(g.circle.r) } : null,
    statement: K.describe(g),
  };
}

const NOTE =
  "The applet cuts each circle with the whole line through two midpoints, not just the side of the medial triangle. When at least four points exist they all lie at one distance from the orthocenter H; with fewer than two circles reaching their line there is nothing to compare, and a very flat triangle leaves H undefined. Board coordinates: x to the right, y downwards.";

export function actions(): GameActions {
  return {
    theorem: {
      describe:
        "Draw three equal circles of `radius` about the corners of triangle `ABC`, cut each with the line through the midpoints of the other two sides, and return the (up to) six crossings, their distances from the orthocenter H, whether they are all equal, and the circle the applet draws through them.",
      args: '{ "ABC": [[250, 60], [100, 250], [400, 250]], "radius": 120 }',
      run: (args) => {
        const K = core();
        const abc = triangleArg(args);
        const radius = radiusOf(K, num(args, "radius", K.RADIUS.start), 'argument "radius"');
        const { s, g } = build(K, abc, radius);
        return { ...report(K, s, g), note: NOTE };
      },
    },

    sweep: {
      describe:
        "Slide the radius from `from` to `to` in `step`s on triangle `ABC` and report, for each radius, how many circles reach their line, how many points exist and whether they all sit at one distance from H. Shows where the points first appear (the scrollbar runs 0 to 200).",
      args: '{ "ABC": [[250, 60], [100, 250], [400, 250]], "from": 0, "to": 200, "step": 20 }',
      run: (args) => {
        const K = core();
        const abc = triangleArg(args);
        const from = radiusOf(K, num(args, "from", K.RADIUS.min), 'argument "from"');
        const to = radiusOf(K, num(args, "to", K.RADIUS.max), 'argument "to"');
        const step = num(args, "step", 10);
        if (!(step > 0) || from > to) {
          throw new Error('"step" must be positive and "from" no more than "to"');
        }
        if ((to - from) / step > 400) throw new Error("that sweep has more than 400 radii: use a larger step");
        const rows: unknown[] = [];
        for (let r = from; r <= to + 1e-9; r += step) {
          const { s, g } = build(K, abc, r);
          const rep = report(K, s, g);
          rows.push({
            radius: s.radius,
            circlesReachingTheirLine: rep.circlesReachingTheirLine,
            points: rep.points.length,
            sharedDistanceFromH: rep.sharedDistanceFromH,
            allEquidistantFromH: rep.allEquidistantFromH,
          });
        }
        return {
          triangle: { A: pt(abc[0]), B: pt(abc[1]), C: pt(abc[2]) },
          rows,
          note: "The page rounds the radius to a whole number, so the rows do too. " + NOTE,
        };
      },
    },
  };
}

function savedPt(v: unknown, what: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
      !Number.isFinite(v.x) || !Number.isFinite(v.y) ||
      Math.abs(v.x) > MAX || Math.abs(v.y) > MAX) {
    throw new Error(`saved Medial Orthocenter position: ${what} must be a point with finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Medial Orthocenter state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Medial Orthocenter position must be an object with A, B, C, radius and options");
  }
  const bad = (why: string): never => {
    throw new Error(`saved Medial Orthocenter position: ${why}`);
  };
  const K = core();
  const abc = [savedPt(state.A, '"A"'), savedPt(state.B, '"B"'), savedPt(state.C, '"C"')];
  const radius = state.radius;
  if (typeof radius !== "number" || !Number.isInteger(radius) || radius < K.RADIUS.min || radius > K.RADIUS.max) {
    bad(`"radius" must be a whole number from ${K.RADIUS.min} to ${K.RADIUS.max}, got ${JSON.stringify(radius)}`);
  }
  const options = state.options;
  if (!isPlain(options)) bad(`"options" must be an object, got ${JSON.stringify(options)}`);
  for (const key of K.OPTION_KEYS) {
    if (typeof (options as Json)[key] !== "boolean") {
      bad(`"options.${key}" must be true or false, got ${JSON.stringify((options as Json)[key])}`);
    }
  }
  const { s, g } = build(K, abc, radius as number);
  const rep = report(K, s, g);
  const savedH = state.H === null || state.H === undefined ? null : savedPt(state.H, '"H"');
  const savedPoints = Array.isArray(state.points) ? state.points.length : null;
  return {
    valid: true,
    ...rep,
    options: {
      showNames: (options as Json).showNames,
      showStatement: (options as Json).showStatement,
      showHint: (options as Json).showHint,
    },
    savedOrthocenter: savedH ? pt(savedH) : null,
    savedPointCount: savedPoints,
    savedAgreesWithCore:
      (savedH === null ? !g.hOk : g.hOk && K.dist(savedH, g.H) < 1e-6) &&
      (savedPoints === null || savedPoints === rep.points.length),
    result: null,
    finished: null,
    note: NOTE + " This is a demo with nothing to win or lose.",
  };
}
