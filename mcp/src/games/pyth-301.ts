/*
 * run_game_logic actions and saved-position reader for Proof 30 Dissection.
 *
 * The real core is pyth-301/pyth-301-core.js, copied into src/generated/cores/
 * at build time; every number below is measured by it. Coordinates are board
 * units of the page's 500 x 380 SVG, y downward. ABC is right-angled at B:
 * A slides sideways, C slides up and down, and B is free. The core erects a
 * square on each side, cuts the square on BC through its centre M, and
 * translates eight triangles and a small square into the square on AC. This
 * is a demo with no win or loss — the still dissection variant of Pyth 30,
 * not its animated demo. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Polygon = Pt[];
type State = {
  A: Pt; B: Pt; C: Pt;
  names: boolean; arrows: boolean; moves: number; explored: boolean;
};
type Facts = {
  a: number; b: number; c: number;
  areaAB: number; areaBC: number; areaAC: number;
  rightAngle: boolean; orientation: number; finite: boolean; pythagoras: number;
};
type Translation = { from: Polygon; to: Polygon; delta: Pt; colour: string };
type Pieces = {
  sourceRed: Polygon[]; sourceYellow: Polygon[];
  movedRed: Polygon[]; movedYellow: Polygon[];
  cyanSquare: Polygon; movedCyanSquare: Polygon;
};
type Geometry = {
  orientation: number;
  points: Record<string, Pt>;
  squares: { AB: Polygon; BC: Polygon; AC: Polygon };
  pieces: Pieces;
  translations: Translation[];
  cuts: [Pt, Pt][];
  outlines: [Pt, Pt][];
  finite: boolean;
};
type Coverage = { sampled: number; bad: number } | null;
type Core = {
  WIDTH: number; HEIGHT: number; INITIAL_A: number; INITIAL_B: number;
  PARALLEL_EPS: number; OPTION_NAMES: string[];
  P(x: number, y: number): Pt;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  distance(p: Pt, q: Pt): number;
  distance2(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  area(points: Pt[]): number;
  finite(p: Pt | null | undefined): boolean;
  orientation(a: Pt, b: Pt, c: Pt): number;
  rotate(centre: Pt, point: Pt, angle: number, orient: number): Pt;
  nearestPoint(p: Pt, a: Pt, b: Pt): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  perp(a: Pt, b: Pt): Pt;
  translate(p: Pt, from: Pt, to: Pt): Pt;
  start(options?: Json): State;
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  geometry(state: State): Geometry;
  facts(state: State): Facts;
  coverage(state: State, side: string): Coverage;
  inside(p: Pt, poly: Pt[], tol?: number): boolean;
  clippedLine(p: Pt, a: Pt, b: Pt): [Pt, Pt];
};

const core = (): Core => cores["pyth-301"].Pyth301Core as unknown as Core;

/* The core keeps full precision; only what we print is rounded. NaN is null. */
const numberOut = (v: number): number | null =>
  Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : null;
const pointOut = (p: Pt | null | undefined): { x: number | null; y: number | null } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: numberOut(p.x), y: numberOut(p.y) }
    : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const covered = (c: Coverage): boolean => c !== null && c.sampled > 0 && c.bad === 0;

/** A corner argument as { x, y } or [x, y], with finite board coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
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

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

function countArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > 1e6) {
    throw new Error(`argument "${key}" must be an integer from 0 to 1000000, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A side length for the applet's own opening triangle, in board units. */
function sideArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0 || n > 1000) {
    throw new Error(`argument "${key}" must be a side length between 0 and 1000, got ${JSON.stringify(v)}`);
  }
  return n;
}

/**
 * A real core state. A, B and C and the page's switches may be supplied; the
 * opening triangle from start(options) is the fallback. Corners are taken as
 * given (a dragged corner can make a non-right triangle), so a thin picture
 * is measured rather than refused — that is one of the applet's quirks.
 */
function readState(C: Core, args: Json, where: string, base?: State): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const s = base ?? C.start();
  return {
    ...s,
    A: pointArg(args, "A", s.A),
    B: pointArg(args, "B", s.B),
    C: pointArg(args, "C", s.C),
    names: boolArg(args, "names", s.names),
    arrows: boolArg(args, "arrows", s.arrows),
    moves: countArg(args, "moves", s.moves),
    explored: boolArg(args, "explored", s.explored),
  };
}

/** What every action and position() says about one picture. */
function reading(C: Core, s: State, f: Facts, g: Geometry) {
  const a2 = f.a * f.a;
  const b2 = f.b * f.b;
  const c2 = f.c * f.c;
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: {
      A: pointOut(s.A), B: pointOut(s.B), C: pointOut(s.C),
      a: numberOut(f.a), b: numberOut(f.b), c: numberOut(f.c),
      rightAngle: f.rightAngle, orientation: f.orientation,
    },
    squares: {
      onAB: numberOut(f.areaAB), onBC: numberOut(f.areaBC), onAC: numberOut(f.areaAC),
      sumABBC: numberOut(f.areaAB + f.areaBC),
    },
    pythagoras: {
      residual: numberOut(f.pythagoras),
      a2PlusB2: numberOut(a2 + b2), c2: numberOut(c2),
      holds: Math.abs(f.pythagoras) < 1e-6 * Math.max(1, f.areaAC),
    },
    construction: {
      finite: g.finite, centreM: pointOut(g.points.M), foot: pointOut(g.points.foot),
      cutLines: g.cuts.length, outlineLines: g.outlines.length,
    },
    options: { moves: s.moves, explored: s.explored, names: s.names, arrows: s.arrows },
    result: C.result(s),
  };
}

/*
 * The page calls this the dynamic variant of proof 30; the applet's own
 * getAppletInfo() says "Proof #36", a leftover from Pyth36. Pyth30 animates
 * four congruent right isosceles triangles around a right triangle; this
 * port, like the applet, has no animation and no demo switch.
 */
const SQUARES_NOTE =
  "Pyth301 is the still dissection variant of proof 30: unlike the separate animated Pyth30 applet it has no demo button and no moving pieces, only three draggable corners and two cuts through M. Its getAppletInfo() string says 'Proof #36', a leftover the page overrides. The core erects the three squares itself, so a² + b² = c² is measured from their areas, not copied from the page; rightAngle says whether the corners still make a right triangle.";

const TILING_NOTE =
  "The core cuts the square on BC into four red and four yellow triangles and translates eight copies, together with the small square from the AB square, into the square on AC. A rigid translation preserves the sorted edge lengths, the area and the centroid shift; the core's own lattice sample checks that every sampled interior point of each square belongs to exactly one piece. The red triangles are congruent and their destination vertices are listed in a different order, so the recorded per-piece shifts form the same multiset as the measured centroid shifts but need not match index by index.";

const SPILL_NOTE =
  "The applet never swaps the legs. When the horizontal leg a grows past the upright leg b, the cuts through M leave the b-square and the core's lattice sample finds points of that square covered by zero or more than one source piece; the pieces spill outside it, just as the page warns. The c-square still tiles and a² + b² = c² still holds — only the dissection of the b-square fails.";

const NAN_NOTE =
  "GeoSDoub.Intersect in the original returns (NaN, NaN) when |determinant| < 1, and the core keeps that test with PARALLEL_EPS = 1. For a very thin triangle the four cut points become NaN, geometry().finite is false and coverage() is null, so the page hides the picture and asks for a wider triangle. The three square areas still satisfy a² + b² = c²; the identity is fine, it is the construction that disappears.";

/** Example: the saved position from porting/live-fixtures/pyth-301.json. */
const SAVED_ARGS =
  '{"A":{"x":219,"y":265},"B":{"x":285,"y":265},"C":{"x":285,"y":115},' +
  '"names":false,"arrows":false,"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    three_squares: {
      describe:
        "Rebuild the right triangle and its three squares with the real core and measure a, b, c and all three square areas. Optional A, B, C are { x, y } or [x, y] in the 500 x 380 board (y downward), and names, arrows, moves and explored are optional options; the saved page position is used as the example. The action reports whether the right angle survives, whether the square areas satisfy a² + b² = c², and whether the two cuts through M are defined. Pyth301 is the still dissection variant of Pyth 30, not its animated demo.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const f = C.facts(s);
        const g = C.geometry(s);
        return { ...reading(C, s, f, g), note: SQUARES_NOTE };
      },
    },

    eight_piece_dissection: {
      describe:
        "Check the static dissection with the real core's pieces, translation vectors and lattice coverage. A, B, C and the page's switches are optional and validated as in three_squares. The action reports the eight red and yellow source triangles, their eight moved copies and the small square, each piece's recorded shift, measured centroid shift, area and shape error, and how many sampled interior points of each square are covered zero or several times.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const g = C.geometry(s);
        const f = C.facts(s);
        const covAB = C.coverage(s, "AB");
        const covBC = C.coverage(s, "BC");
        const covAC = C.coverage(s, "AC");
        const tol = 1e-6 * Math.max(1, f.c);
        const centroid = (poly: Polygon): Pt => ({
          x: poly.reduce((sum, p) => sum + p.x, 0) / poly.length,
          y: poly.reduce((sum, p) => sum + p.y, 0) / poly.length,
        });
        const edges = (poly: Polygon): number[] => poly
          .map((p, k) => C.distance(p, poly[(k + 1) % poly.length]))
          .sort((u, v) => u - v);
        const translations = g.translations.map((t, i) => {
          const before = Math.abs(C.area(t.from));
          const after = Math.abs(C.area(t.to));
          const edgesBefore = edges(t.from);
          const edgesAfter = edges(t.to);
          const shapeError = Math.max(0, ...edgesBefore.map((v, k) => Math.abs(v - edgesAfter[k])));
          const shift = C.sub(centroid(t.to), centroid(t.from));
          return {
            index: i,
            colour: t.colour,
            vertices: t.from.length,
            recordedDelta: pointOut(t.delta),
            centroidShift: pointOut(shift),
            areaBefore: numberOut(before),
            areaAfter: numberOut(after),
            shapeError: numberOut(shapeError),
            rigid: Number.isFinite(shapeError) && shapeError < tol && Math.abs(before - after) < tol,
          };
        });
        const vectorKey = (p: { x: number | null; y: number | null } | null): string =>
          p ? `${p.x},${p.y}` : "null";
        return {
          ...reading(C, s, f, g),
          pieces: {
            sourceTriangles: g.pieces.sourceRed.length + g.pieces.sourceYellow.length,
            movedTriangles: g.pieces.movedRed.length + g.pieces.movedYellow.length,
            smallSquareIsFourSided: g.pieces.cyanSquare.length === 4 && g.pieces.movedCyanSquare.length === 4,
            translations,
            allRigid: translations.every((t) => t.rigid),
            shiftsMatchRecordedDeltas:
              translations.map((t) => vectorKey(t.centroidShift)).sort().join("|") ===
              translations.map((t) => vectorKey(t.recordedDelta)).sort().join("|"),
          },
          coverage: {
            aSquare: covAB, bSquare: covBC, cSquare: covAC,
            aSquareTiled: covered(covAB),
            bSquareTiled: covered(covBC),
            cSquareTiled: covered(covAC),
          },
          tolerance: 1e-6,
          note: TILING_NOTE,
        };
      },
    },

    spill_when_a_exceeds_b: {
      describe:
        "Reproduce the applet's wide opening triangle with the real core and measure the page's spill quirk. Optional a and b are positive side lengths in board units (at most 1000), defaulting to the wide case a = 150, b = 70; A, B, C and the switches may also be supplied and are validated as in three_squares. The action reports the core's sample of the b-square, how many sampled points are covered zero or several times by the source pieces, and whether the identity still holds.",
      args: '{"a":150,"b":70}',
      run: (args) => {
        const C = core();
        // Swap the applet's opening lengths so the horizontal leg is longer.
        const sideA = sideArg(args, "a", 150);
        const sideB = sideArg(args, "b", 70);
        const s = readState(C, args, "argument", C.start({ a: sideA, b: sideB }));
        const g = C.geometry(s);
        const f = C.facts(s);
        const covBC = C.coverage(s, "BC");
        const covAC = C.coverage(s, "AC");
        return {
          ...reading(C, s, f, g),
          spill: {
            horizontalLegLonger: f.a > f.b,
            sampled: covBC?.sampled ?? null,
            badSamples: covBC?.bad ?? null,
            sourcePiecesLeaveBSquare: covBC !== null && covBC.bad > 0,
          },
          coverage: {
            bSquare: covBC, cSquare: covAC,
            bSquareTiled: covered(covBC), cSquareTiled: covered(covAC),
          },
          note: SPILL_NOTE,
        };
      },
    },

    thin_triangle_nan: {
      describe:
        "Reproduce the applet's thin-triangle quirk with the real core: its fixed |determinant| < 1 test turns the four cut points into NaN and hides the picture. Optional a and b are positive side lengths in board units (at most 1000), defaulting to a = 66, b = 3; A, B, C and the switches may also be supplied and are validated as in three_squares. The action reports those cut points as null, whether coverage is null, and the three square areas that still satisfy a² + b² = c².",
      args: '{"a":66,"b":3}',
      run: (args) => {
        const C = core();
        const sideA = sideArg(args, "a", 66);
        const sideB = sideArg(args, "b", 3);
        const s = readState(C, args, "argument", C.start({ a: sideA, b: sideB }));
        const g = C.geometry(s);
        const f = C.facts(s);
        const cov = C.coverage(s, "BC");
        const cutPointNames = ["q11", "q12", "q14", "q15"];
        return {
          ...reading(C, s, f, g),
          quirk: {
            determinantThreshold: C.PARALLEL_EPS,
            cutPoints: Object.fromEntries(cutPointNames.map((name) => [name, pointOut(g.points[name])])),
            allCutPointsFinite: cutPointNames.every((name) => C.finite(g.points[name])),
            pictureHidden: !g.finite,
            coverageBC: cov,
          },
          note: NAN_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported pyth-301 state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state, "saved state");
  const f = C.facts(s);
  const g = C.geometry(s);
  const covBC = C.coverage(s, "BC");
  const covAC = C.coverage(s, "AC");
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pointOut(s.A), B: pointOut(s.B), C: pointOut(s.C),
    names: s.names, arrows: s.arrows, moves: s.moves, explored: s.explored,
    result: C.result(s),
    // What the core says about the same picture.
    reading: {
      ...reading(C, s, f, g),
      pieces: {
        sourceTriangles: g.pieces.sourceRed.length + g.pieces.sourceYellow.length,
        movedTriangles: g.pieces.movedRed.length + g.pieces.movedYellow.length,
        translations: g.translations.length,
      },
      coverage: {
        bSquare: covBC, cSquare: covAC,
        sourceTilesBC: covered(covBC), movedTilesAC: covered(covAC),
      },
      note:
        "Track.state saves the three draggable corners A, B and C, the names and arrows switches, the move count and the explored flag. The core rebuilds the three squares, the two cuts through M and the nine translated pieces from those corners; the coverage figures come from its own lattice sample. "
        + `${SQUARES_NOTE} ${TILING_NOTE}`,
    },
  };
}
