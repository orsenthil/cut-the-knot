/*
 * run_game_logic actions and saved-position reader for More Pascal.
 *
 * Six letters a..f on a circle form a hexagon; for any order abcdef the three
 * intersections ab·de, bc·ef and cd·fa are collinear (Pascal's theorem). The
 * applet also counts 15 C-lines, 45 p-points, 60 Pascals, 20 Steiner g-points,
 * 60 Kirkman h-points, 20 Cayley lines, 15 Plücker lines and 15 Salmon points.
 * Its Pascal index pattern is [3,4,0,5,1,2] rather than [3,4,5,0,1,2]: that
 * swaps the ends of one opposite-side pair, and a line does not care which
 * end you start from, so the drawing is unchanged.
 *
 * Every number below is measured by the game's real core
 * (more-pascal/more-pascal-core.js), copied into src/generated/cores/ at build
 * time. Coordinates are the page's 480 x 320 board units, with y down. See
 * _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Hex = number[];
type SegLine = { p: Point; q: Point; degenerate: boolean };
/** Only `points` is needed for the geometry; the rest mirrors the page's state. */
type BoardState = {
  width?: number;
  height?: number;
  center?: Point;
  radius?: number;
  points: Point[];
  permutation: Hex;
  stack: Json[];
  options: Record<string, boolean>;
  selected?: unknown;
};
type Core = {
  N: number;
  NAMES: string[];
  PASCAL: number[];
  C_LINES: number[][];
  OPTION_KEYS: string[];
  start(options?: Json): BoardState;
  movePoint(s: BoardState, name: string, p: Point): BoardState;
  letters(perm: Hex): string;
  compose<T>(items: T[], table: number[]): T[];
  join(p: Point, q: Point): number[];
  meet(l: number[], m: number[]): Point;
  onLine(l: number[], p: Point): number;
  getPascal(...pts: Point[]): SegLine;
  pascalLine(perm: Hex, points: Point[]): SegLine;
  pascalPPoints(perm: Hex, points: Point[]): Point[];
  allPascalLines(points: Point[]): SegLine[];
  hexagons(): Hex[];
  gPoint(perm: Hex, points: Point[]): Point | null;
  hPoints(perm: Hex, points: Point[]): (Point | null)[];
  counts(points: Point[]): Record<string, number>;
};
const core = () => cores["more-pascal"].MorePascalCore as unknown as Core;

const TOLERANCE = 1e-6;
const CANONICAL_PASCAL = [3, 4, 5, 0, 1, 2];

/** The core is exact up to floating point; tidy only what we print. */
const round = (v: number, digits = 4): number | null =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : null;
const precise = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toPrecision(3)) : null;
const finite = (p: unknown): p is Point =>
  !!p && typeof p === "object" &&
  Number.isFinite((p as Point).x) && Number.isFinite((p as Point).y);
const pt = (p: unknown) => (finite(p) ? { x: round(p.x), y: round(p.y) } : null);
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function readPoint(v: unknown, label: string): Point {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${label}" must be [x, y] or {x, y}`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (v && typeof v === "object") {
    const o = v as Json;
    x = Number(o.x);
    y = Number(o.y);
  } else {
    throw new Error(`argument "${label}" must be [x, y] or {x, y}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${label}" needs finite numeric coordinates, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** The six vertices, in the order a, b, c, d, e, f. */
function readSixPoints(v: unknown, label: string): Point[] {
  if (!Array.isArray(v) || v.length !== 6) {
    throw new Error(`argument "${label}" must be an array of exactly six points`);
  }
  return v.map((p, i) => readPoint(p, `${label}[${i}]`));
}

/** A hexagon order as "abcdef" (or any six letters a-f) or indices 0..5. */
function readPermutation(v: unknown, label: string, fallback?: Hex): Hex {
  if (v === undefined || v === null) {
    if (fallback) return fallback.slice();
    throw new Error(`missing required argument "${label}"`);
  }
  const raw: unknown[] = typeof v === "string" ? [...v.trim().toLowerCase()] : v as unknown[];
  if (!Array.isArray(raw) || raw.length !== 6) {
    throw new Error(`argument "${label}" must be a permutation like "abcdef" or [0,1,2,3,4,5]`);
  }
  const names = core().NAMES;
  const perm = raw.map((item, i) => {
    if (typeof item === "string") {
      const k = names.indexOf(item.toLowerCase());
      if (k < 0) throw new Error(`argument "${label}[${i}]" is not one of a, b, c, d, e, f`);
      return k;
    }
    const n = Number(item);
    if (!Number.isInteger(n) || n < 0 || n >= names.length) {
      throw new Error(`argument "${label}[${i}]" must be an index from 0 to 5`);
    }
    return n;
  });
  if (new Set(perm).size !== 6) {
    throw new Error(`argument "${label}" repeats an index; it must use each of a-f once`);
  }
  return perm;
}

/**
 * Build a core state from tool arguments. Omitting points and angles uses the
 * live page's own board (480 x 320, radius 90), so the example arguments need
 * no coordinates. Explicit points are projected onto the circle as a drag does.
 */
function stateFromArgs(C: Core, args: Json): BoardState {
  let s = C.start({ width: 480, height: 320, radius: 90 });
  const rawPoints = args.points;
  const rawAngles = args.angles;
  if (rawPoints !== undefined && rawPoints !== null && rawAngles !== undefined && rawAngles !== null) {
    throw new Error('give either "points" or "angles", not both');
  }
  let points: Point[] | null = null;
  if (rawPoints !== undefined && rawPoints !== null) {
    points = readSixPoints(rawPoints, "points");
  } else if (rawAngles !== undefined && rawAngles !== null) {
    if (!Array.isArray(rawAngles) || rawAngles.length !== 6) {
      throw new Error('argument "angles" must be six angles in radians');
    }
    const angles = (rawAngles as unknown[]).map((a, i) => {
      const n = Number(a);
      if (!Number.isFinite(n)) throw new Error(`angles[${i}] is not a finite angle`);
      return n;
    });
    points = angles.map((a) => ({
      x: s.center!.x + s.radius! * Math.cos(a),
      y: s.center!.y + s.radius! * Math.sin(a),
    }));
  }
  if (points) {
    points.forEach((p, i) => {
      if (dist(p, s.center!) < 1e-9) {
        throw new Error(`points[${i}] is at the circle's centre and cannot be projected onto it`);
      }
      s = C.movePoint(s, C.NAMES[i], p);
    });
  }
  return s;
}

/** The same Pascal built with the textbook pairing [3,4,5,0,1,2]. */
function canonicalPascal(C: Core, perm: Hex, points: Point[]): SegLine {
  const q = C.compose(points, perm);
  const r = C.compose(points, C.compose(perm, CANONICAL_PASCAL));
  return C.getPascal(q[0], q[1], q[2], q[3], q[4], q[5], r[0], r[1], r[2], r[3], r[4], r[5]);
}

/** Two segments draw the same line when their endpoints agree in either order. */
function sameSegment(a: SegLine, b: SegLine): boolean {
  if (a.degenerate || b.degenerate) return false;
  return (dist(a.p, b.p) < TOLERANCE && dist(a.q, b.q) < TOLERANCE) ||
    (dist(a.p, b.q) < TOLERANCE && dist(a.q, b.p) < TOLERANCE);
}

/** Homogeneous line vectors, equal up to an overall sign. */
const sameLine = (a: number[], b: number[], tolerance = 1e-8): boolean =>
  Math.min(
    Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2])),
    Math.max(Math.abs(a[0] + b[0]), Math.abs(a[1] + b[1]), Math.abs(a[2] + b[2])),
  ) < tolerance;

function uniqPoints(arr: (Point | null)[]): Point[] {
  const out: Point[] = [];
  for (const p of arr) {
    if (!finite(p)) continue;
    if (!out.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1e-7)) out.push(p);
  }
  return out;
}

/** Fit the page's circumcircle to the saved points, for the note in position(). */
function circleFromPoints(C: Core, pts: Point[]): { center: Point; radius: number } {
  const [a, b, c] = pts;
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (!Number.isFinite(d) || Math.abs(d) < 1e-9) {
    const s = C.start({ width: 480, height: 320, radius: 90 });
    return { center: s.center!, radius: s.radius! };
  }
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  const center = {
    x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
    y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
  };
  const radius = pts.reduce((sum, p) => sum + dist(p, center), 0) / pts.length;
  return { center, radius };
}

/** The Pascal reading shared by the action and the saved-position reader. */
function reading(C: Core, perm: Hex, pts: Point[]) {
  const line = C.pascalLine(perm, pts);
  const intersections = C.pascalPPoints(perm, pts);
  const l = line.degenerate ? null : C.join(line.p, line.q);
  const errors: (number | null)[] = l
    ? intersections.map((p) => (finite(p) ? C.onLine(l, p) : null))
    : intersections.map(() => null);
  const collinear = !line.degenerate &&
    errors.length === 3 && errors.every((e) => e !== null && e < TOLERANCE);
  const g = C.gPoint(perm, pts);
  const hs = C.hPoints(perm, pts);
  const sideName = (i: number) => C.NAMES[perm[i]] + C.NAMES[perm[(i + 1) % 6]];
  return {
    order: C.letters(perm),
    permutation: perm,
    oppositeSides: [0, 1, 2].map((k) => ({
      sides: [sideName(2 * k), sideName((2 * k + 3) % 6)],
      intersection: pt(intersections[k]),
    })),
    pascal: { p: pt(line.p), q: pt(line.q), degenerate: line.degenerate },
    collinearity: {
      errors: errors.map((e) => (e === null ? null : precise(e))),
      tolerance: TOLERANCE,
      collinear,
    },
    specialPoints: {
      steiner: pt(g),
      kirkman: hs.map(pt),
      onPascal: l ? {
        steiner: finite(g) ? precise(C.onLine(l, g)) : null,
        kirkman: hs.map((h) => (finite(h) ? precise(C.onLine(l, h)) : null)),
      } : null,
    },
    indexQuirk: {
      corePattern: C.PASCAL.slice(),
      textbookPattern: CANONICAL_PASCAL.slice(),
      sameLine: sameSegment(line, canonicalPascal(C, perm, pts)),
    },
    degenerate: line.degenerate,
  };
}

export function actions(): GameActions {
  return {
    pascal_line: {
      describe:
        "For six points on a circle and a hexagon order, find the three crossings of opposite sides (ab with de, bc with ef, cd with fa) and check that they are collinear on the Pascal line; also give the Steiner g-point and the three Kirkman h-points the applet puts on that line. The order is six letters like 'bcaefd' or indices 0..5 (default 'abcdef'); give points as six {x,y} pairs or angles in radians, or omit both for the page's live board.",
      args: '{"order":"abcdef"}',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args);
        const perm = readPermutation(args.order, "order", [0, 1, 2, 3, 4, 5]);
        const r = reading(C, perm, s.points);
        return {
          ...r,
          points: s.points.map(pt),
          note: r.degenerate
            ? "Two opposite sides are parallel and the Pascal line runs off to infinity; the applet draws no line in this case."
            : `Pascal's theorem: the three opposite-side crossings lie on one line, with distances from the core's Pascal below ${TOLERANCE}. ` +
              `The core's index pattern ${JSON.stringify(C.PASCAL)} swaps the ends of one side pair compared with ${JSON.stringify(CANONICAL_PASCAL)}; ` +
              `for this order ${r.indexQuirk.sameLine ? "the two give the same line" : "the two differ"} — a line has no preferred direction.`,
        };
      },
    },
    counts: {
      describe:
        "Enumerate with the real core the page's counts for six points on a circle: 15 C-lines, 45 p-points, 60 Pascals (45*4/3), 20 Steiner g-points, 60 Kirkman h-points, 20 Cayley lines, 15 Plücker lines and 15 Salmon points, with the per-line tallies behind them. It also checks the applet's swapped Pascal index pattern against the textbook one on all 60 hexagons. Points or angles may be given as in pascal_line; omit them for the page's live board.",
      args: '{}',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args);
        const pts = s.points;
        const base = C.counts(pts);
        const hexes = C.hexagons();
        const gs = uniqPoints(hexes.map((v) => C.gPoint(v, pts)));
        const hs = uniqPoints(hexes.flatMap((v) => C.hPoints(v, pts)));
        const pascalLines = C.allPascalLines(pts).map((seg) => C.join(seg.p, seg.q));

        // Lines holding three Kirkman points and one Steiner point: the 60
        // Pascals plus the 20 Cayley lines.
        const threeAndOne: number[][] = [];
        for (let i = 0; i < hs.length; i++) for (let j = i + 1; j < hs.length; j++) {
          const l = C.join(hs[i], hs[j]);
          if (hs.filter((h) => finite(h) && C.onLine(l, h) < 1e-8).length !== 3 ||
            gs.filter((g) => finite(g) && C.onLine(l, g) < 1e-8).length !== 1) continue;
          if (!threeAndOne.some((k) => sameLine(k, l))) threeAndOne.push(l);
        }
        const cayley = threeAndOne.filter((l) => !pascalLines.some((p) => sameLine(p, l)));

        const plucker: number[][] = [];
        for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) {
          const l = C.join(gs[i], gs[j]);
          if (gs.filter((g) => C.onLine(l, g) < 1e-8).length === 4 &&
            !plucker.some((k) => sameLine(k, l))) plucker.push(l);
        }

        const salmon: Point[] = [];
        for (let i = 0; i < cayley.length; i++) for (let j = i + 1; j < cayley.length; j++) {
          const p = C.meet(cayley[i], cayley[j]);
          if (!finite(p) || cayley.filter((l) => C.onLine(l, p) < 1e-7).length !== 4) continue;
          if (!salmon.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 1e-6)) salmon.push(p);
        }

        const quirkAgrees = hexes.every((v) =>
          sameSegment(C.pascalLine(v, pts), canonicalPascal(C, v, pts)));
        const claim = { cLines: 15, pPoints: 45, pascals: 60, gPoints: 20, hPoints: 60,
          cayleyLines: 20, pluckerLines: 15, salmonPoints: 15 };
        const measured = {
          cLines: base.cLines,
          pPoints: base.pPoints,
          pascals: base.pascals,
          gPoints: base.gPoints,
          hPoints: base.hPoints,
          cayleyLines: cayley.length,
          pluckerLines: plucker.length,
          salmonPoints: salmon.length,
        };
        return {
          counted: base,
          measured,
          matchesPage: (Object.keys(claim) as (keyof typeof claim)[])
            .every((k) => claim[k] === measured[k]),
          crossChecks: {
            pPointsPerCLine: base.pPointsPerCLine,
            pPointsPerPascal: base.pPointsPerPascal,
            pascalsPerPPoint: base.pascalsPerPPoint,
            cLinesTimesSixOverTwo: base.cLines * base.pPointsPerCLine / 2,
            pPointsTimesFourOverThree: base.pPoints * base.pascalsPerPPoint / 3,
            linesWithThreeKirkmanAndOneSteiner: threeAndOne.length,
            equalsPascalsPlusCayley: threeAndOne.length === pascalLines.length + cayley.length,
          },
          indexQuirk: {
            corePattern: C.PASCAL.slice(),
            textbookPattern: CANONICAL_PASCAL.slice(),
            sameLineForAll60: quirkAgrees,
          },
          note:
            "The 15 C-lines each cross six others, giving 15*6/2 = 45 p-points; each lies on four Pascals and each Pascal carries three of them, so 45*4/3 = 60 Pascals. " +
            "Three Pascals meet at each of 20 Steiner points and at each of 60 Kirkman points; the Cayley lines are the other 20 lines holding three Kirkman and one Steiner point. " +
            "The applet's pattern " + JSON.stringify(C.PASCAL) + " swaps the ends of one opposite-side pair compared with " + JSON.stringify(CANONICAL_PASCAL) +
            (quirkAgrees ? "; all 60 lines agree, as expected for an unoriented line." : "; this arrangement does not give identical lines."),
        };
      },
    },
  };
}

/** The fields Track.state saved, plus the core's reading of that same picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported More Pascal state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("missing saved More Pascal state");
  }
  const C = core();
  const pts = readSixPoints(state.points, "points");
  const perm = readPermutation(state.permutation, "permutation");
  const circle = circleFromPoints(C, pts);
  const pushed = Array.isArray(state.pushed) ? state.pushed : [];
  const kinds = pushed.map((e) =>
    e && typeof e === "object" ? String((e as Json).kind ?? "unknown") : "unknown");
  const options: Record<string, boolean> = {};
  const savedOptions = state.options && typeof state.options === "object"
    ? state.options as Json : {};
  for (const key of C.OPTION_KEYS) options[key] = savedOptions[key] === true;

  const here = {
    points: pts,
    permutation: perm,
    stack: pushed,
    options,
    selected: state.selected ?? null,
  } as BoardState;
  const r = reading(C, perm, pts);
  const base = C.counts(pts);
  const offCircle = Math.max(...pts.map(
    (p) => Math.abs(dist(p, circle.center) - circle.radius)));

  return {
    // The page's saved fields, under the same names.
    ...state,
    stateVersion,
    // What the core adds about this saved picture.
    core: {
      order: r.order,
      circle: { center: pt(circle.center), radius: round(circle.radius) },
      pascal: r.pascal,
      oppositeSideIntersections: r.oppositeSides,
      collinearity: r.collinearity,
      specialPoints: r.specialPoints,
      counts: {
        cLines: base.cLines,
        pPoints: base.pPoints,
        pascals: base.pascals,
        gPoints: base.gPoints,
        hPoints: base.hPoints,
      },
      pushedBreakdown: {
        total: pushed.length,
        pascals: kinds.filter((k) => k === "pascal").length,
        cLines: kinds.filter((k) => k === "cline").length,
        pPoints: kinds.filter((k) => k === "ppoint").length,
      },
      optionsOn: C.OPTION_KEYS.filter((k) => options[k]),
    },
    offCircle: round(offCircle, 8),
    allPointsOnCircle: offCircle <= 1e-6 * Math.max(1, circle.radius),
    note:
      `Track.state saved the order ${r.order} with ${pushed.length} pushed object(s) and ` +
      `${C.OPTION_KEYS.filter((k) => options[k]).length} option(s) on. ` +
      (r.degenerate
        ? "Two opposite sides are parallel, so this order's Pascal runs off to infinity."
        : `The core's Pascal through the three opposite-side crossings has largest collinearity error ` +
          `${Math.max(...r.collinearity.errors.map((e) => e ?? Infinity))}. `) +
      `Across the six points it counts ${base.pPoints} p-points on ${base.cLines} C-lines and ` +
      `${base.pascals} Pascals.`,
  };
}
