/*
 * run_game_logic actions and saved-position reader for Park's Proof Without
 * Words (the Java applet Pyth30).
 *
 * The real core is pyth-30/pyth-30-core.js, copied into src/generated/cores/
 * at build time; every number below comes from it. Coordinates are the page's
 * 480 x 400 SVG board, y downward. A, B and C keep a right angle at B: A stays
 * in B's row and C in B's column. The core erects four congruent right
 * isosceles triangles, whose apices form a square of side c = |AC| on the
 * original right triangle's hypotenuse. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Triangle = [Pt, Pt, Pt];
type Segment = [Pt, Pt];
type State = { A: Pt; B: Pt; C: Pt; moves: number; explored: boolean };
type Geometry = {
  A: Pt; B: Pt; C: Pt;
  orient: number; side: number; d: number; a: number; b: number; c: number;
  finiteGeometry: boolean;
  original: Triangle;
  square: Pt[];
  triangles: Triangle[];
  hypotenuses: Segment[];
  green: Triangle[];
  areas: { original: number; square: number; isosceles: number[]; green: number[] };
  [key: string]: unknown;
};
type Facts = {
  a: number; b: number; c: number;
  squareSides: number[];
  hypotenuseLengths: number[];
  triangleAreas: number[];
  greenAreas: number[];
  cuts: number[];
  cutFractions: number[];
  identity: number;
  perpendicular: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; EDGE: number; START: { A: Pt; B: Pt; C: Pt };
  copy(p: Pt): Pt;
  finite(p: Pt | null | undefined): boolean;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  signedArea(points: Pt[]): number;
  start(options?: Json): State;
  legalMoves(state: State): Json[];
  move(state: State, move: Json): State | null;
  result(state: State): string | null;
  compute(state: State): Geometry | null;
  crossing(segment: Segment, square: Pt[], index: number): number | null;
  facts(state: State): Facts | null;
};

const core = (): Core => cores["pyth-30"].Pyth30Core as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A corner as the page saves it ({ x, y }) or as a tutor argument ([x, y]). */
function asPoint(v: unknown, label: string): Pt {
  let x: number;
  let y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  return v === undefined || v === null ? { ...fallback } : asPoint(v, `argument "${key}"`);
}

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number`);
  return n;
}

function movesArg(args: Json, key: string, fallback: number): number {
  const n = numArg(args, key, fallback);
  if (!Number.isInteger(n) || n < 0 || n > 1e6) {
    throw new Error(`argument "${key}" must be an integer from 0 to 1000000, got ${n}`);
  }
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false`);
  return v;
}

/** A real core state; omitted corners use the applet's opening picture. */
function readState(C: Core, args: Json, where: string): { s: State; g: Geometry; f: Facts } {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const open = C.start();
  const s = C.start({
    A: pointArg(args, "A", open.A),
    B: pointArg(args, "B", open.B),
    C: pointArg(args, "C", open.C),
  });
  s.moves = movesArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  const g = C.compute(s);
  const f = C.facts(s);
  if (!g || !f || !g.finiteGeometry || !(f.a > 0) || !(f.b > 0) || !(f.c > 0)) {
    throw new Error(`${where}: the triangle is degenerate; move the corners apart`);
  }
  return { s, g, f };
}

/** Everything every action says about one legal picture. */
function reading(C: Core, s: State, f: Facts) {
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: {
      A: pt(s.A), B: pt(s.B), C: pt(s.C),
      a: r6(f.a), b: r6(f.b), c: r6(f.c),
      rightAngleAt: "B", bAtLeastA: f.b >= f.a,
    },
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

type CutReading = {
  segment: number;
  cutSide: number;
  cutPoint: Pt | null;
  segmentFraction: number;
  lineCrossings: { side: number; fraction: number }[];
  lineFractionOnCutSide: number | null;
  midpointCrossing: { side: number; fraction: number } | null;
  lineHitsMidpoint: boolean;
  segmentAtMidpoint: boolean;
  matchesClaim: boolean;
};

/**
 * The core's crossing() takes a segment and clips to it. Stretching the same
 * segment to a million board units turns it into the hypotenuse line without
 * changing any arithmetic, so both the segment cut and the line's midpoint
 * cut are measured by that one core function.
 */
function cutReadings(C: Core, g: Geometry, f: Facts): CutReading[] {
  const K = 1e6 / Math.max(1, f.b);
  const expected = f.b >= f.a ? 0.5 : f.b / (2 * f.a);
  const tol = 1e-6;
  return g.hypotenuses.map((seg, i) => {
    const r = C.sub(seg[1], seg[0]);
    const line: Segment = [
      { x: seg[0].x - r.x * K, y: seg[0].y - r.y * K },
      { x: seg[0].x + r.x * (K + 1), y: seg[0].y + r.y * (K + 1) },
    ];
    const crossings = [0, 1, 2, 3]
      .map((side) => ({ side, fraction: C.crossing(line, g.square, side) }))
      .filter((c): c is { side: number; fraction: number } => c.fraction !== null);
    const onCutSide = crossings.find((c) => c.side === f.cuts[i])?.fraction ?? null;
    const midpoint = crossings.reduce<{ side: number; fraction: number } | null>(
      (best, c) => (!best || Math.abs(c.fraction - 0.5) < Math.abs(best.fraction - 0.5) ? c : best),
      null,
    );
    const w = f.cutFractions[i];
    const u = f.cuts[i] >= 0 ? g.square[f.cuts[i]] : null;
    const v = f.cuts[i] >= 0 ? g.square[(f.cuts[i] + 1) % 4] : null;
    const cutPoint = u && v ? pt({ x: u.x + (v.x - u.x) * w, y: u.y + (v.y - u.y) * w }) : null;
    return {
      segment: i,
      cutSide: f.cuts[i],
      cutPoint,
      segmentFraction: r6(w),
      lineCrossings: crossings.map((c) => ({ side: c.side, fraction: r6(c.fraction) })),
      lineFractionOnCutSide: onCutSide === null ? null : r6(onCutSide),
      midpointCrossing: midpoint ? { side: midpoint.side, fraction: r6(midpoint.fraction) } : null,
      lineHitsMidpoint: midpoint !== null && Math.abs(midpoint.fraction - 0.5) < tol,
      segmentAtMidpoint: Number.isFinite(w) && Math.abs(w - 0.5) < tol,
      matchesClaim: Number.isFinite(w) && Math.abs(w - expected) < tol * Math.max(1, expected),
    };
  });
}

const CONGRUENCE_NOTE =
  "The applet erects four right isosceles triangles whose hypotenuses form a chain starting with BC; the core measures each with hypotenuse b, legs b/√2 and area b²/4. Each apex is a right angle, so the four are genuinely congruent, not merely similar. The core's start() keeps A in B's row and C in B's column, so the right angle at B survives every drag.";
const SQUARE_NOTE =
  "The four apices P10..P13 are the corners of a square of side c, with a right angle at each corner. Its area c² is the starting triangle's a² plus the four isosceles triangles' 4 × b²/4 = b², which is the Pythagorean theorem without similar-triangle ratios; the two green triangles in a pair always have equal area.";
const MIDPOINT_NOTE =
  "The page says each hypotenuse cuts a side of the apex square at its midpoint. The core confirms this for the infinite hypotenuse lines. The segments themselves reach the midpoint when b ≥ a; when a > b a segment stops at b/(2a) of the way along the nearer side, while its line still crosses another side at that side's midpoint.";
const DRAG_NOTE =
  "The applet has three constrained drags: moving A shifts A and B vertically, moving B translates all three corners, and moving C shifts B and C horizontally. The core's move() applies one of those, increments moves and marks the picture explored; reset() restores the opening triangle.";
const POSITION_NOTE =
  "Track.state saves the three right-angle-constrained corners A, B and C, the move count and the explored flag. The core rebuilds the isosceles triangles and the apex square, then measures the four hypotenuse cuts, the areas and the a² + b² = c² identity from that same picture. ";

/** Example: the saved position from porting/live-fixtures/pyth-30.json. */
const SAVED_ARGS =
  '{"A":{"x":219,"y":250},"B":{"x":265,"y":250},"C":{"x":265,"y":100},' +
  '"moves":1,"explored":true}';

/** Validate one applet move, keeping the core's own three drags and reset. */
function moveArg(args: Json): Json {
  const type = args.type;
  if (type === "reset") return { type: "reset" };
  if (type !== "point") {
    throw new Error(`argument "type" must be "point" or "reset", got ${JSON.stringify(type)}`);
  }
  const name = args.name;
  if (name !== "A" && name !== "B" && name !== "C") {
    throw new Error(`argument "name" must be "A", "B" or "C", got ${JSON.stringify(name)}`);
  }
  if (args.point === undefined || args.point === null) {
    throw new Error('argument "point" is required for a point move');
  }
  return { type: "point", name, point: asPoint(args.point, 'argument "point"') };
}

/** Reject a move that leaves no drawable picture. */
function measure(C: Core, s: State): { g: Geometry; f: Facts } {
  const g = C.compute(s);
  const f = C.facts(s);
  if (!g || !f || !g.finiteGeometry || !(f.a > 0) || !(f.b > 0) || !(f.c > 0)) {
    throw new Error("that move leaves a degenerate triangle; move the corners apart");
  }
  return { g, f };
}

export function actions(): GameActions {
  return {
    four_congruent_triangles: {
      describe:
        "Rebuild the four right isosceles triangles with the real core and measure them. Optional A, B and C are { x, y } or [x, y] on the 480 x 400 board (moves and explored are optional too); the core pins A to B's row and C to B's column. Each triangle is reported with its hypotenuse, two legs, apex right-angle residual and area against b, b/√2, zero and b²/4, plus one verdict per claim.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, f, g } = readState(C, args, "argument");
        const leg = f.b / Math.SQRT2;
        const area = f.b * f.b / 4;
        const tolLen = 1e-7 * Math.max(1, f.b);
        const tolArea = 1e-6 * Math.max(1, area);
        const tolDot = 1e-6 * Math.max(1, f.b * f.b);
        const triangles = g.triangles.map(([p, q, apex], i) => {
          const u = C.sub(p, apex);
          const v = C.sub(q, apex);
          return {
            index: i,
            hypotenuseFrom: pt(p),
            hypotenuseTo: pt(q),
            apex: pt(apex),
            hypotenuseLength: r6(f.hypotenuseLengths[i]),
            legs: [r6(C.dist(p, apex)), r6(C.dist(q, apex))],
            apexRightAngleResidual: sig(u.x * v.x + u.y * v.y),
            area: r6(f.triangleAreas[i]),
          };
        });
        return {
          ...reading(C, s, f),
          triangles,
          targets: { hypotenuseLength: r6(f.b), leg: r6(leg), apexDot: 0, area: r6(area) },
          checks: {
            fourHypotenusesAreB: f.hypotenuseLengths.every((v) => Math.abs(v - f.b) < tolLen),
            allLegsAreBOverRootTwo: triangles.every((t) => t.legs.every((v) => Math.abs(v - leg) < tolLen)),
            allApexAnglesRight: triangles.every((t) => Math.abs(t.apexRightAngleResidual ?? Infinity) < tolDot),
            allAreasAreQuarterB2: f.triangleAreas.every((v) => Math.abs(v - area) < tolArea),
          },
          tolerances: { length: tolLen, area: tolArea, apexDot: tolDot },
          note: CONGRUENCE_NOTE,
        };
      },
    },

    apex_square_and_area: {
      describe:
        "Measure the apex square and the area identity with the real core. A, B, C, moves and explored are optional and validated as in four_congruent_triangles. The action reports all four side lengths and right angles against c, the square's area against c², the four triangles' area against b², the two equal green areas, and the residual of a² + 4(b²/4) - c².",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, f, g } = readState(C, args, "argument");
        const a2 = f.a * f.a;
        const b2 = f.b * f.b;
        const c2 = f.c * f.c;
        const tol = 1e-6 * Math.max(1, c2);
        const squareArea = Math.abs(C.signedArea(g.square));
        const fourTriangles = f.triangleAreas.reduce((sum, v) => sum + v, 0);
        const [green1 = NaN, green2 = NaN] = f.greenAreas;
        return {
          ...reading(C, s, f),
          square: {
            corners: g.square.map(pt),
            sides: f.squareSides.map(r6),
            sideTarget: r6(f.c),
            rightAngles: f.perpendicular,
            area: r6(squareArea),
            areaTarget: r6(c2),
            sidesMatchC: f.squareSides.every((v) => Math.abs(v - f.c) < tol / Math.max(1, f.c)),
            areaMatchesC2: Math.abs(squareArea - c2) < tol,
          },
          areaBookkeeping: {
            fourTriangles: r6(fourTriangles),
            fourTimesQuarterB2: r6(4 * (b2 / 4)),
            b2: r6(b2),
            a2: r6(a2),
            c2: r6(c2),
            leftoverForA2: r6(squareArea - fourTriangles),
            greenPair: [r6(green1), r6(green2)],
            greensEqual: Math.abs(green1 - green2) < tol,
            identityResidual: sig(f.identity),
            pythagoras: Math.abs(f.identity) < tol,
          },
          tolerance: tol,
          note: SQUARE_NOTE,
        };
      },
    },

    midpoint_cut_check: {
      describe:
        "Check the page's midpoint claim against the real core. A, B, C, moves and explored are optional and validated as in four_congruent_triangles. For each hypotenuse segment the action reports the square side it meets, where it stops, and every crossing of the same hypotenuse line with the square; the lines hit a midpoint always, while the segments do so only when b ≥ a (otherwise they stop at b/(2a)).",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, f, g } = readState(C, args, "argument");
        const cuts = cutReadings(C, g, f);
        const expected = f.b >= f.a ? 0.5 : f.b / (2 * f.a);
        return {
          ...reading(C, s, f),
          claim: {
            bAtLeastA: f.b >= f.a,
            expectedSegmentFraction: r6(expected),
            segmentsAtExpected: cuts.every((c) => c.matchesClaim),
            segmentsAtMidpoint: cuts.every((c) => c.segmentAtMidpoint),
            linesHitMidpoint: cuts.every((c) => c.lineHitsMidpoint),
          },
          crossings: cuts,
          tolerance: 1e-6,
          note: MIDPOINT_NOTE,
        };
      },
    },

    drag_constrained_corner: {
      describe:
        "Apply one real applet move and re-measure the picture. Pass type 'point' with name A, B or C and point [x, y] or { x, y }, or type 'reset'; optional A, B, C set the starting picture. The action reports the core's before and after corners, a, b and c, the new move count and whether the right angle at B survived. A refused move throws instead of reporting invented coordinates.",
      args: '{"type":"point","name":"A","point":[219,250]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object with type, name and point");
        const C = core();
        const { s: before, f: beforeFacts } = readState(C, args, "argument");
        const m = moveArg(args);
        const next = C.move(before, m);
        if (!next) throw new Error("the core refused that move");
        const after = measure(C, next);
        return {
          move: m,
          before: reading(C, before, beforeFacts),
          after: reading(C, next, after.f),
          keptRightAngle: next.A.y === next.B.y && next.C.x === next.B.x,
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported pyth-30 state version ${stateVersion}`);
  }
  const C = core();
  const { s, f, g } = readState(C, state, "saved state");
  const cuts = cutReadings(C, g, f);
  const squareArea = Math.abs(C.signedArea(g.square));
  const fourTriangles = f.triangleAreas.reduce((sum, v) => sum + v, 0);
  const expected = f.b >= f.a ? 0.5 : f.b / (2 * f.a);
  const c2 = f.c * f.c;
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    A: pt(s.A),
    B: pt(s.B),
    C: pt(s.C),
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    // What the core says about the same picture.
    reading: {
      ...reading(C, s, f),
      isoscelesTriangles: {
        count: g.triangles.length,
        hypotenuseEach: r6(f.b),
        legEach: r6(f.b / Math.SQRT2),
        areaEach: r6(f.b * f.b / 4),
        allAreasEqual: f.triangleAreas.every(
          (v) => Math.abs(v - f.b * f.b / 4) < 1e-6 * Math.max(1, f.b * f.b),
        ),
        greenPair: f.greenAreas.map(r6),
        greensEqual: Math.abs((f.greenAreas[0] ?? NaN) - (f.greenAreas[1] ?? NaN)) < 1e-6 * Math.max(1, c2),
      },
      square: {
        corners: g.square.map(pt),
        sides: f.squareSides.map(r6),
        sideEqualToC: f.squareSides.every(
          (v) => Math.abs(v - f.c) < 1e-6 * Math.max(1, f.c),
        ),
        rightAngles: f.perpendicular,
        area: r6(squareArea),
        areaEqualToC2: Math.abs(squareArea - c2) < 1e-6 * Math.max(1, c2),
        fourTrianglesArea: r6(fourTriangles),
      },
      crossings: {
        bAtLeastA: f.b >= f.a,
        expectedSegmentFraction: r6(expected),
        segmentFractions: cuts.map((c) => c.segmentFraction),
        segmentsAtExpected: cuts.every((c) => c.matchesClaim),
        segmentsAtMidpoint: cuts.every((c) => c.segmentAtMidpoint),
        linesHitMidpoint: cuts.every((c) => c.lineHitsMidpoint),
        midpointSides: cuts.map((c) => c.midpointCrossing?.side ?? null),
      },
      identityResidual: sig(f.identity),
      pythagoras: Math.abs(f.identity) < 1e-6 * Math.max(1, c2),
      note:
        POSITION_NOTE + CONGRUENCE_NOTE + " " + SQUARE_NOTE + " " + MIDPOINT_NOTE,
    },
  };
}
