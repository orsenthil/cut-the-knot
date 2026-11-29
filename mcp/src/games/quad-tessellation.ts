/*
 * run_game_logic actions and saved-position reader for Quad Tessellation.
 *
 * The real core is quad-tessellation/quad-tessellation-core.js, copied into
 * src/generated/cores/ at build time. It keeps one draggable quadrilateral
 * A,B,C,D (plus any copies made with Copy or Copy and rotate) as plain data and
 * measures it with shoelace areas, inside angles and half-turn point reflections.
 * Four facts are read here, all from that core: the four inside angles add to a
 * full turn; a half-turn about midpoint(A,B) gives a partner whose outside edge
 * is a centrally symmetric hexagon with opposite sides equal and parallel; the
 * three bimedians meet at the barycentre and the side midpoints form Varignon's
 * half-area parallelogram; and Rogers' four copies around A repeat with a cell
 * of four times the area. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Quad = { id: number; v: Pt[]; upright: number };
type Segment = { a: Pt; b: Pt };
type State = {
  width: number;
  height: number;
  quads: Quad[];
  nextId: number;
  selected: number;
  showAngles: boolean;
  showMedians: boolean;
  showFour: boolean;
  showDrags: boolean;
  moves: number;
  explored: boolean;
};
type Geometry = {
  quads: { id: number; v: Pt[]; upright: number; angles: number[]; area: number; medians: Segment[] }[];
  original: {
    v: Pt[];
    angles: number[];
    area: number;
    medians: Segment[];
    bimedians: Segment[];
    centre: Pt;
    varignon: Pt[];
    hexagon: Pt[];
    pairSteps: Pt[];
    fourCluster: Pt[][];
    fourSteps: Pt[];
  };
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  EDGE: number;
  OFFSET: number;
  HANDLES: string[];
  TOGGLES: string[];
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  midpoint(p: Pt, q: Pt): Pt;
  centroid3(a: Pt, b: Pt, c: Pt): Pt;
  reflect(p: Pt, q: Pt): Pt;
  cross(p: Pt, q: Pt): number;
  clamp(v: number, lo: number, hi: number): number;
  clampPoint(p: Pt, width?: number, height?: number): Pt | null;
  start(options?: Json): State;
  openingVertices(width?: number, height?: number): Pt[];
  copyVertices(v: Pt[]): Pt[];
  rotateVertices(v: Pt[]): Pt[];
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  signedArea(v: Pt[]): number;
  area(v: Pt[]): number;
  sideLengths(v: Pt[]): number[];
  angles(v: Pt[]): number[];
  angleSum(v: Pt[]): number;
  medians(v: Pt[]): Segment[];
  bimedians(v: Pt[]): Segment[];
  medianCentre(v: Pt[]): Pt;
  varignon(v: Pt[]): Pt[];
  pairHexagon(v: Pt[]): Pt[];
  pairLattice(v: Pt[]): Pt[];
  fourCluster(v: Pt[]): Pt[][];
  fourLattice(v: Pt[]): Pt[];
  pointInPolygon(p: Pt, poly: Pt[]): boolean;
  hitQuad(state: State, p: Pt): number | null;
  compute(state: State): Geometry;
};

const core = (): Core => cores["quad-tessellation"].QuadTessellationCore as unknown as Core;

/* The core keeps full precision; only what the tutor prints is rounded. */
const TOL = 1e-7;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null =>
  Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const seg = (s: Segment): { a: Pt | null; b: Pt | null } => ({ a: pt(s.a), b: pt(s.b) });
const deg = (v: number): number | null => (Number.isFinite(v) ? r6((v * 180) / Math.PI) : null);
const near = (a: number, b: number, scale = 1): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= TOL * Math.max(1, Math.abs(scale));
const same = (a: Pt, b: Pt): boolean =>
  near(a.x, b.x, Math.max(1, Math.abs(a.x), Math.abs(b.x))) &&
  near(a.y, b.y, Math.max(1, Math.abs(a.y), Math.abs(b.y)));
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/* The position saved by the page in porting/live-fixtures/quad-tessellation.json. */
const SAVED_ARGS =
  '{"width":600,"height":550,"quads":[{"id":0,"v":[{"x":228,"y":295},' +
  '{"x":375,"y":295},{"x":337.5,"y":200.0480947161671},' +
  '{"x":250,"y":231.698729810778}],"upright":0}],"nextId":1,"selected":0,' +
  '"showAngles":false,"showMedians":false,"showFour":false,"showDrags":true,' +
  '"moves":1,"explored":true}';

const ANGLE_NOTE =
  "The core's angles() takes the angle between the two neighbours of each corner and uses the sign of the shoelace area to turn a reflex corner into its large angle, so concave quadrilaterals are measured honestly; angleSum() adds the four. The degrees are just the radians converted for reading, and the core's opening quadrilateral is measured alongside the one supplied.";
const HEXAGON_NOTE =
  "The half-turn about midpoint(A,B) sends A to B, so the quadrilateral and its partner share that side. Their outside boundary is the hexagon A, A+B-C, A+B-D, B, C, D: the core checks that its three pairs of opposite sides are equal and parallel, that its shoelace area is twice the quadrilateral's, and that translating opposite endpoints by A-C or B-D lands them on each other, which is the strip lattice.";
const VARIGNON_NOTE =
  "The core's bimedians join opposite side midpoints and the midpoints of the diagonals; medianCentre() is (A+B+C+D)/4 and every bimedian is bisected there. The four side midpoints are Varignon's parallelogram: its sides are half the diagonals and its shoelace area is half the quadrilateral's, which is the grid the page's Show medians button hints at.";
const FOUR_NOTE =
  "Rogers' tile puts four copies at corner A. The core's fourCluster() builds them and fourLattice() gives u = C+D-A-B and v = A+D-B-C; the parallelogram |u x v| has four times the area of one quadrilateral, so the four copies cover its cell exactly once. A self-crossing quadrilateral can make the determinant agree in sign rather than magnitude; the action reports the measured ratio rather than assuming it.";

function readPoint(v: unknown, label: string): Pt {
  let x: number;
  let y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function pointArray(args: Json, key: string, length: number): Pt[] | undefined {
  const v = args[key];
  if (v === undefined || v === null) return undefined;
  if (!Array.isArray(v) || v.length !== length) {
    throw new Error(`argument "${key}" must be ${length} points`);
  }
  return v.map((p, i) => readPoint(p, `${key}[${i}]`));
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

function intArg(args: Json, key: string, fallback: number, min = 0, max = Infinity): number {
  const n = num(args, key, fallback);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be an integer in [${min}, ${max}], got ${JSON.stringify(args[key])}`);
  }
  return n;
}

function boardSize(args: Json, key: string, fallback: number): number {
  const n = num(args, key, fallback);
  if (!(n > 0)) throw new Error(`argument "${key}" must be a positive number, got ${n}`);
  return n;
}

function readQuad(raw: unknown, label: string): Quad {
  if (!isPlain(raw)) throw new Error(`${label} must be an object with id, v and upright`);
  const id = intArg(raw, "id", -1, 0);
  const v = pointArray(raw, "v", 4);
  if (id < 0) throw new Error(`${label}.id must be a non-negative integer`);
  if (!v) throw new Error(`${label}.v must be four points`);
  return { id, v, upright: intArg(raw, "upright", 0, 0, 1) };
}

/** A real core state; a bare v selects just the first quadrilateral. */
function readState(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object`);
  const s = C.start({
    width: boardSize(args, "width", C.WIDTH),
    height: boardSize(args, "height", C.HEIGHT),
  });
  const rawQuads = args.quads;
  if (rawQuads !== undefined && rawQuads !== null) {
    if (!Array.isArray(rawQuads) || rawQuads.length === 0) {
      throw new Error(`${where}: "quads" must be a non-empty array`);
    }
    s.quads = rawQuads.map((q, i) => readQuad(q, `${where}.quads[${i}]`));
  } else {
    const v = pointArray(args, "v", 4);
    if (v) s.quads = [{ id: 0, v, upright: intArg(args, "upright", 0, 0, 1) }];
  }
  s.nextId = intArg(args, "nextId", s.nextId, 0);
  s.selected = intArg(args, "selected", s.selected, 0);
  s.showAngles = boolArg(args, "showAngles", s.showAngles);
  s.showMedians = boolArg(args, "showMedians", s.showMedians);
  s.showFour = boolArg(args, "showFour", s.showFour);
  s.showDrags = boolArg(args, "showDrags", s.showDrags);
  s.moves = intArg(args, "moves", s.moves, 0);
  s.explored = boolArg(args, "explored", s.explored);
  return s;
}

function firstQuad(C: Core, s: State): Pt[] {
  if (!s.quads.length) throw new Error("the picture has no quadrilateral to measure");
  return s.quads[0].v;
}

function common(C: Core, s: State) {
  return {
    board: { width: r6(s.width), height: r6(s.height) },
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

function angleReading(C: Core, v: Pt[]) {
  const angles = C.angles(v);
  const total = C.angleSum(v);
  const corners = angles.map((a, i) => ({
    name: "ABCD"[i] ?? String(i),
    at: pt(v[i]),
    degrees: deg(a),
    reflex: a > Math.PI,
  }));
  const opening = C.openingVertices();
  const openingSum = C.angleSum(opening);
  return {
    corners,
    sides: C.sideLengths(v).map(r6),
    area: r6(C.area(v)),
    signedArea: r6(C.signedArea(v)),
    angleSumRadians: r6(total),
    angleSumDegrees: deg(total),
    isFullTurn: near(total, 2 * Math.PI, 2 * Math.PI),
    reflexCorners: corners.filter((c) => c.reflex).map((c) => c.name),
    opening: {
      v: opening.map(pt),
      angleSumDegrees: deg(openingSum),
      isFullTurn: near(openingSum, 2 * Math.PI, 2 * Math.PI),
    },
  };
}

function hexagonReading(C: Core, v: Pt[]) {
  const hex = C.pairHexagon(v);
  const steps = C.pairLattice(v);
  const pivot = C.midpoint(v[0], v[1]);
  const halfTurn = v.map((p) => C.reflect(p, pivot));
  const rotated = C.rotateVertices(v);
  const pairs = [[0, 3], [1, 4], [2, 5]].map(([i, j]) => {
    const forward = C.sub(hex[(i + 1) % hex.length], hex[i]);
    const opposite = C.sub(hex[(j + 1) % hex.length], hex[j]);
    return {
      sides: [i, j],
      forward: pt(forward),
      opposite: pt(opposite),
      parallelAndEqual:
        near(forward.x, -opposite.x, Math.max(1, Math.abs(forward.x), Math.abs(opposite.x))) &&
        near(forward.y, -opposite.y, Math.max(1, Math.abs(forward.y), Math.abs(opposite.y))),
    };
  });
  const hexArea = C.area(hex);
  const quadArea = C.area(v);
  const translationSteps = [
    { from: 4, to: 0, step: pt(steps[0]), landsOn: same(C.add(hex[4], steps[0]), hex[0]) },
    { from: 5, to: 3, step: pt(steps[1]), landsOn: same(C.add(hex[5], steps[1]), hex[3]) },
  ];
  const determinant = C.cross(steps[0], steps[1]);
  return {
    pivot: pt(pivot),
    hexagon: hex.map(pt),
    oppositeSides: pairs,
    allOppositeSidesParallelAndEqual: pairs.every((p) => p.parallelAndEqual),
    area: {
      hexagon: r6(hexArea),
      quadrilateral: r6(quadArea),
      twice: near(hexArea, 2 * quadArea, Math.max(1, 2 * quadArea)),
    },
    halfTurn: {
      vertexAgoesToB: same(halfTurn[0], v[1]),
      vertexBgoesToA: same(halfTurn[1], v[0]),
      rotateButtonMatches: halfTurn.every((p, i) =>
        same(C.add(p, { x: C.OFFSET, y: C.OFFSET }), rotated[i])),
      offset: C.OFFSET,
    },
    lattice: {
      steps: steps.map(pt),
      determinant: r6(determinant),
      independent: Math.abs(determinant) > TOL,
      translationSteps,
      stripsClose: translationSteps.every((t) => t.landsOn),
    },
  };
}

function varignonReading(C: Core, v: Pt[]) {
  const centre = C.medianCentre(v);
  const bimedians = C.bimedians(v);
  const varignon = C.varignon(v);
  const quadArea = C.area(v);
  const paraArea = C.area(varignon);
  const firstSide = C.sub(varignon[1], varignon[0]);
  const firstDiagonalHalf = C.mul(C.sub(v[2], v[0]), 0.5);
  const secondSide = C.sub(varignon[2], varignon[1]);
  const secondDiagonalHalf = C.mul(C.sub(v[3], v[1]), 0.5);
  const bisected = bimedians.map((m) => same(C.midpoint(m.a, m.b), centre));
  return {
    centre: pt(centre),
    bimedians: bimedians.map(seg),
    bisectedAtCentre: bisected,
    allBimediansBisected: bisected.every(Boolean),
    varignon: varignon.map(pt),
    area: {
      quadrilateral: r6(quadArea),
      parallelogram: r6(paraArea),
      half: near(paraArea, quadArea / 2, Math.max(1, quadArea / 2)),
    },
    sides: [
      { midpointSide: pt(firstSide), halfDiagonalAC: pt(firstDiagonalHalf),
        parallels: same(firstSide, firstDiagonalHalf) },
      { midpointSide: pt(secondSide), halfDiagonalBD: pt(secondDiagonalHalf),
        parallels: same(secondSide, secondDiagonalHalf) },
    ],
  };
}

function fourReading(C: Core, v: Pt[]) {
  const cluster = C.fourCluster(v);
  const steps = C.fourLattice(v);
  const quadArea = C.area(v);
  const copyAreas = cluster.map((q) => C.area(q));
  const determinant = C.cross(steps[0], steps[1]);
  const ratio = quadArea === 0 ? NaN : Math.abs(determinant) / quadArea;
  return {
    corner: pt(v[0]),
    copies: cluster.map((q) => q.map(pt)),
    copyCount: cluster.length,
    copyAreas: copyAreas.map(r6),
    steps: steps.map(pt),
    determinant: r6(determinant),
    cellArea: r6(Math.abs(determinant)),
    quadrilateralArea: r6(quadArea),
    areaRatio: Number.isFinite(ratio) ? r6(ratio) : null,
    cellIsFourCopies: Number.isFinite(ratio) && near(Math.abs(determinant), 4 * quadArea, Math.max(1, 4 * quadArea)),
    copiesSameArea: copyAreas.every((a) => near(a, quadArea, Math.max(1, quadArea))),
    allShareCornerA: cluster.every((q) => q.some((p) => same(p, v[0]))),
    independent: Math.abs(determinant) > TOL,
  };
}

export function actions(): GameActions {
  return {
    corner_angles: {
      describe:
        "Measure the four inside corners of the quadrilateral A,B,C,D and check their sum is one full turn, 2*pi radians or 360 degrees. Give the corners as v: [[x,y],[x,y],[x,y],[x,y]] (or omit v for the fixture's saved shape), optionally with width, height, quads, moves and explored as the page saves them. The core also turns reflex corners into their large angles and measures its own opening quadrilateral for comparison.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        return { ...common(C, s), ...angleReading(C, firstQuad(C, s)), note: ANGLE_NOTE };
      },
    },

    half_turn_hexagon: {
      describe:
        "Check why a half-turn copy fits beside the original: reflect A,B,C,D about the midpoint of AB, then measure the hexagon made by their shared side. The core verifies that A goes to B, that the Copy and rotate button gives the reflected points shifted by (10,10), that opposite hexagon sides are equal and parallel, that its area is twice the quadrilateral's, and that the steps A-C and B-D translate opposite endpoints onto each other. The same v or saved quads select the picture.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        return { ...common(C, s), ...hexagonReading(C, firstQuad(C, s)), note: HEXAGON_NOTE };
      },
    },

    varignon_grid: {
      describe:
        "Read the grid behind the page's Show medians button: the three bimedians joining side and diagonal midpoints, their common point (A+B+C+D)/4, and the Varignon parallelogram of the four side midpoints. The core checks that each bimedian is cut in half there, that the parallelogram's sides are half the diagonals and that its area is half the quadrilateral's. The same v or saved quads select the picture.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        return { ...common(C, s), ...varignonReading(C, firstQuad(C, s)), note: VARIGNON_NOTE };
      },
    },

    four_copy_tile: {
      describe:
        "Rebuild Douglas Rogers' tile of four copies meeting at corner A and measure its repeating cell. The core's four copies and lattice steps u = C+D-A-B, v = A+D-B-C give a parallelogram whose area should be four times one quadrilateral's, so the copies cover the cell exactly once. The same v or saved quads select the picture; the action reports each copy's area and the measured ratio.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        return { ...common(C, s), ...fourReading(C, firstQuad(C, s)), note: FOUR_NOTE };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Quad Tessellation state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved position");
  const v = firstQuad(C, s);
  const g = C.compute(s);
  return {
    stateVersion,
    // The fields the page passes to Track.state.
    width: r6(s.width),
    height: r6(s.height),
    quads: s.quads.map((q) => ({ id: q.id, v: q.v.map(pt), upright: q.upright })),
    nextId: s.nextId,
    selected: s.selected,
    showAngles: s.showAngles,
    showMedians: s.showMedians,
    showFour: s.showFour,
    showDrags: s.showDrags,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    reading: {
      cornerAngles: angleReading(C, v),
      halfTurnHexagon: hexagonReading(C, v),
      varignonGrid: varignonReading(C, v),
      fourCopies: fourReading(C, v),
      computeAgrees: {
        angleSum: near(C.angleSum(v), g.original.angles.reduce((a, b) => a + b, 0), 2 * Math.PI),
        area: near(C.area(v), g.original.area, Math.max(1, g.original.area)),
        quadCount: g.quads.length === s.quads.length,
      },
      note:
        "Track.state saves the board size, every quadrilateral's four corners and upright flag, the id counters and display flags, and the move and explored counters; the core rebuilds all four readings from those corners alone. " +
        `${ANGLE_NOTE} ${HEXAGON_NOTE} ${VARIGNON_NOTE} ${FOUR_NOTE}`,
    },
  };
}
