/*
 * run_game_logic actions and saved-position reader for Real Cross Tessellation.
 *
 * The real core is real-cross-tessellation/real-cross-tessellation-core.js,
 * copied into src/generated/cores/ at build time. The page keeps two draggable
 * hinges A and B; the core puts C = rotate(A about B by bar + 90 degrees) and
 * D = C + A - B, builds two twelve-edge Greek crosses on AB and BC, and grows
 * the tiling from the corner-to-corner steps d1 = X[9] - Y[3],
 * d2 = Y[9] - X[3] and d3 = X[0] - layer0[1][0] = -d1. Every number below is
 * measured by that core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  width: number;
  height: number;
  A: Pt;
  B: Pt;
  rotation: number;
  nLayers: number;
  colorMode: "one" | "layers";
  moves: number;
  explored: boolean;
};
type Cross = { pts: Pt[]; color: number };
type Geometry = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  X: Pt[]; Y: Pt[]; X1: Pt[]; Y1: Pt[];
  d1: Pt; d2: Pt; d3: Pt;
  layers: Pt[][][];
  visible: Cross[];
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  COS: number;
  HALF_PI: number;
  MAX_ROTATION: number;
  MAX_LAYERS: number;
  DEFAULT_LAYERS: number;
  COLORS: string[];
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  rotate(centre: Pt, point: Pt, angle: number, direction: number): Pt;
  start(options?: Json): State;
  compute(state: State): Geometry | null;
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
};

const core = (): Core =>
  cores["real-cross-tessellation"].RealCrossTessellationCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const TOL = 1e-7;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number | null => (Number.isFinite(v) ? Number(v.toExponential(3)) : null);
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const deg = (v: number): number => r6((v * 180) / Math.PI);
const neg = (p: Pt): Pt => ({ x: -p.x, y: -p.y });
const near = (a: number, b: number, eps = TOL): boolean =>
  Number.isFinite(a) && Number.isFinite(b) &&
  Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const CROSS_NOTE =
  "Cross.Form walks twelve steps of length |AB| * cos(atan(1/3)) / 3 from A: the core checks that every edge of the cross on AB has that length, that consecutive edges meet at right angles, and that the edges fall three apiece into the four directions. Because cos(atan(1/3)) = 3/sqrt(10), the step is |AB| / sqrt(10); the cross on BC is congruent because the hinge keeps |AB| = |BC|.";
const HINGE_NOTE =
  "The applet's Compute method puts C at the rotation of A about B through the bar's angle plus 90 degrees and D at C + A - B. The core checks that ABCD is a parallelogram with all four sides equal (a square at zero, a rhombus afterwards), that the directed angle at B is exactly bar + 90 degrees, and that the second cross stays congruent to the first; the sweep repeats that check at every thirty-degree bar setting.";
const LATTICE_NOTE =
  "The first two crosses give d1 = X[9] - Y[3] and d2 = Y[9] - X[3]; since layers[0][1] is X shifted by d1, d3 = X[0] - layers[0][1][0] = -d1. The core measures d1 and d2 as equal-length perpendicular vectors (d2 is a quarter turn of d1), then grows the rings 5, 7, 9, ... by two crosses until 23 rings of at most 49 crosses are built. The spinner still reaches 25, but only 23 rings exist, so settings 24 and 25 both draw the same last full ring.";
const COLOUR_NOTE =
  "The first four crosses take palette indices 0, 1, 2, 3 and each layer takes (i + 4) mod 10: the core reads those indices off the visible crosses and shows the wrap at ring 6. One-colour mode paints every cross index 0. The applet's colour move accepts only 'one' and 'layers' and increments the move counter; an unknown palette is refused.";
const POSITION_NOTE =
  "Track.state saves the two hinge points, the board size, the bar angle, the layer count, the colour mode and the move and explored counters; the core rebuilds C and D, both crosses, the translation steps, the built rings and the palette from those numbers. " +
  `${CROSS_NOTE} ${HINGE_NOTE} ${LATTICE_NOTE} ${COLOUR_NOTE}`;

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

function intIn(args: Json, key: string, lo: number, hi: number, fallback?: number): number {
  const v = num(args, key, fallback);
  if (!Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`argument "${key}" must be a whole number from ${lo} to ${hi}, got ${JSON.stringify(args[key])}`);
  }
  return v;
}

function colourMode(args: Json, fallback: "one" | "layers"): "one" | "layers" {
  const v = args.colorMode;
  if (v === undefined || v === null) return fallback;
  if (v !== "one" && v !== "layers") {
    throw new Error(`argument "colorMode" must be "one" or "layers", got ${JSON.stringify(v)}`);
  }
  return v;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** A real core state: omit the hinges to keep the page's seeded opening. */
function picture(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const width = num(args, "width", C.WIDTH);
  const height = num(args, "height", C.HEIGHT);
  if (!(width > 0) || !(height > 0)) {
    throw new Error('arguments "width" and "height" must be positive numbers');
  }
  const options: Json = { width, height };
  if (args.A !== undefined && args.A !== null) options.A = readPoint(args.A, "A");
  if (args.B !== undefined && args.B !== null) options.B = readPoint(args.B, "B");
  options.rotation = intIn(args, "rotation", 0, C.MAX_ROTATION, 0);
  options.nLayers = intIn(args, "nLayers", 0, C.MAX_LAYERS, C.DEFAULT_LAYERS);
  options.colorMode = colourMode(args, "one");
  return C.start(options);
}

function geometry(C: Core, s: State): Geometry {
  const g = C.compute(s);
  if (!g) throw new Error("the core cannot draw this hinge: the hinges or rotation are not finite");
  return g;
}

type CrossReport = {
  corners: number;
  start: Pt;
  cornersOfCross: Pt[];
  edgeLength: number;
  expectedEdgeLength: number;
  closes: boolean;
  allEdgesEqual: boolean;
  allTurnsAreQuarterTurns: boolean;
  directions: { first: number; quarter: number; opposite: number; oppositeQuarter: number; unmatched: number };
  threeInEachDirection: boolean;
};

/** Measure one twelve-edge cross, including its four repeated edge directions. */
function crossReport(C: Core, corners: Pt[], base: number): CrossReport {
  const edges = corners.map((p, i) => C.sub(corners[(i + 1) % corners.length], p));
  const lengths = edges.map((e) => C.dist({ x: 0, y: 0 }, e));
  const expected = (base * C.COS) / 3;
  const sum = edges.reduce((a, e) => C.add(a, e), { x: 0, y: 0 });
  const first = edges[0];
  const quarter = C.rotate({ x: 0, y: 0 }, first, C.HALF_PI, 1);
  const opposite = neg(first);
  const oppositeQuarter = neg(quarter);
  const directions = { first: 0, quarter: 0, opposite: 0, oppositeQuarter: 0, unmatched: 0 };
  for (const e of edges) {
    if (near(C.dist(e, first), 0)) directions.first++;
    else if (near(C.dist(e, quarter), 0)) directions.quarter++;
    else if (near(C.dist(e, opposite), 0)) directions.opposite++;
    else if (near(C.dist(e, oppositeQuarter), 0)) directions.oppositeQuarter++;
    else directions.unmatched++;
  }
  const allEdgesEqual = lengths.every((length) => near(length, expected, 1e-6));
  const allTurnsAreQuarterTurns = edges.every((e, i) => {
    const f = edges[(i + 1) % edges.length];
    return near(e.x * f.x + e.y * f.y, 0) &&
      near(Math.abs(e.x * f.y - e.y * f.x), expected * expected, 1e-6);
  });
  return {
    corners: corners.length,
    start: pt(corners[0]),
    cornersOfCross: corners.map(pt),
    edgeLength: r6(lengths[0]),
    expectedEdgeLength: r6(expected),
    closes: near(C.dist(sum, { x: 0, y: 0 }), 0),
    allEdgesEqual,
    allTurnsAreQuarterTurns,
    directions,
    threeInEachDirection: directions.first === 3 && directions.quarter === 3 &&
      directions.opposite === 3 && directions.oppositeQuarter === 3 && directions.unmatched === 0,
  };
}

function crossOutline(C: Core, _s: State, g: Geometry) {
  const X = crossReport(C, g.X, C.dist(g.A, g.B));
  const Y = crossReport(C, g.Y, C.dist(g.B, g.C));
  const congruent = g.X.every((p, i) =>
    near(C.dist(p, g.X[(i + 1) % g.X.length]), C.dist(g.Y[i], g.Y[(i + 1) % g.Y.length])));
  return {
    sideAB: r6(C.dist(g.A, g.B)),
    sideBC: r6(C.dist(g.B, g.C)),
    edgeFormula: "edge = |hinge side| * cos(atan(1/3)) / 3 = |hinge side| / sqrt(10)",
    X,
    Y,
    congruent,
  };
}

/** The directed angle at B from BA to BC, normalised to [0, 360). */
function angleAtB(C: Core, A: Pt, B: Pt, Cpt: Pt): number {
  const ba = C.sub(A, B);
  const bc = C.sub(Cpt, B);
  const a = (Math.atan2(ba.x * bc.y - ba.y * bc.x, ba.x * bc.x + ba.y * bc.y) * 180) / Math.PI;
  return ((a % 360) + 360) % 360;
}

function hingeReport(C: Core, s: State, g: Geometry, withSweep: boolean) {
  const sides = {
    AB: C.dist(g.A, g.B),
    BC: C.dist(g.B, g.C),
    CD: C.dist(g.C, g.D),
    DA: C.dist(g.D, g.A),
  };
  const angle = angleAtB(C, g.A, g.B, g.C);
  const expected = (s.rotation + 90) % 360;
  const sweep = withSweep ? [0, 30, 60, 90, 120, 150, 180].map((rotation) => {
    const gr = geometry(C, { ...s, rotation });
    const seen = angleAtB(C, gr.A, gr.B, gr.C);
    const want = (rotation + 90) % 360;
    const len = C.dist(gr.A, gr.B);
    const rowSides = [C.dist(gr.A, gr.B), C.dist(gr.B, gr.C), C.dist(gr.C, gr.D), C.dist(gr.D, gr.A)];
    return {
      rotation,
      angleDeg: r6(seen),
      expectedDeg: want,
      angleMatchesBar: near(seen, want),
      sideLength: r6(len),
      sidesEqual: rowSides.every((side) => near(side, len)),
      edgeLength: r6((len * C.COS) / 3),
    };
  }) : [];
  return {
    C: pt(g.C),
    D: pt(g.D),
    DIsCPlusAMinusB: near(C.dist(g.D, C.add(g.C, C.sub(g.A, g.B))), 0),
    sides: {
      AB: r6(sides.AB), BC: r6(sides.BC), CD: r6(sides.CD), DA: r6(sides.DA),
    },
    sideLengthsEqual: Object.values(sides).every((side) => near(side, sides.AB)),
    parallelogramResidual: sig(C.dist(C.add(g.A, g.C), C.add(g.B, g.D))),
    directedAngleAtBDeg: r6(angle),
    angleFromBarDeg: expected,
    angleMatchesBar: near(angle, expected),
    sweep,
  };
}

function latticeReport(C: Core, s: State, g: Geometry, withQuirk: boolean) {
  const d1 = g.d1;
  const d2 = g.d2;
  const d3 = g.d3;
  const quarter = C.rotate({ x: 0, y: 0 }, d1, C.HALF_PI, 1);
  const len1 = C.dist({ x: 0, y: 0 }, d1);
  const len2 = C.dist({ x: 0, y: 0 }, d2);
  const dot = d1.x * d2.x + d1.y * d2.y;
  const sizes = g.layers.map((ring) => ring.length);
  const ringsShown = Math.max(0, Math.min(s.nLayers - 1, g.layers.length));
  const quirk = withQuirk ? (() => {
    const visibleAt = (nLayers: number): number => geometry(C, { ...s, nLayers }).visible.length;
    const at23 = visibleAt(23);
    const at24 = visibleAt(24);
    const at25 = visibleAt(25);
    const whole = 4 + g.layers.reduce((total, ring) => total + ring.length, 0);
    return {
      maxSetting: C.MAX_LAYERS,
      ringsBuilt: g.layers.length,
      visibleAt23: at23,
      visibleAt24: at24,
      visibleAt25: at25,
      allDrawLastRing: at24 === at25 && at25 === whole && at25 > at23,
      note: "Only 23 rings are built but the spinner reaches 25: settings 24 and 25 both draw the same last full ring instead of throwing.",
    };
  })() : null;
  return {
    vectors: { d1: pt(d1), d2: pt(d2), d3: pt(d3) },
    lengths: { d1: r6(len1), d2: r6(len2) },
    dot: sig(dot),
    relations: {
      d2IsQuarterTurnOfD1: near(C.dist(d2, quarter), 0, 1e-6),
      d3IsMinusD1: near(C.dist(d3, neg(d1)), 0, 1e-6),
      perpendicular: near(dot, 0, 1e-6),
      equalLengths: near(len1, len2, 1e-6),
    },
    rings: {
      built: g.layers.length,
      sizes,
      growsByTwo: sizes.every((size, i) => i === 0 || size === sizes[i - 1] + 2),
      shown: ringsShown,
      visibleCrosses: g.visible.length,
      lastRingSize: sizes[sizes.length - 1],
    },
    quirk,
  };
}

function paletteReport(C: Core, s: State, g: Geometry, withMove: boolean) {
  const inLayers = geometry(C, { ...s, colorMode: "layers" });
  const inOne = geometry(C, { ...s, colorMode: "one" });
  const rings = Math.max(0, Math.min(s.nLayers - 1, g.layers.length));
  const lead = 1 + (s.nLayers > 0 ? 1 : 0) + (s.nLayers > 1 ? 2 : 0);
  const cycle: number[] = [];
  let index = lead;
  for (let i = 0; i < rings; i++) {
    cycle.push(inLayers.visible[index]?.color ?? -1);
    index += g.layers[i].length;
  }
  // At a small layer count only a few rings are drawn; ask the core for the
  // whole 23-ring palette so the ten-colour wrap is visible regardless of it.
  const whole = geometry(C, { ...s, colorMode: "layers", nLayers: C.MAX_LAYERS });
  const fullCycle: number[] = [];
  let wholeIndex = 4;
  for (let i = 0; i < whole.layers.length; i++) {
    fullCycle.push(whole.visible[wholeIndex]?.color ?? -1);
    wholeIndex += whole.layers[i].length;
  }
  const wrap = fullCycle.findIndex((colour) => colour === 0);
  const accepted = C.move(s, { type: "color", name: "layers" });
  const refused = C.move(s, { type: "color", name: "rainbow" });
  return {
    palette: C.COLORS,
    savedMode: s.colorMode,
    savedColours: [...new Set(g.visible.map((v) => v.color))].sort((a, b) => a - b),
    oneMode: {
      allSameColour: inOne.visible.length > 0 && inOne.visible.every((v) => v.color === 0),
      crosses: inOne.visible.length,
    },
    layerMode: {
      firstFour: inLayers.visible.slice(0, 4).map((v) => v.color),
      cycle,
      fullCycle,
      wrapsAtRing: wrap < 0 ? null : wrap,
      cycleMatchesModulo: cycle.every((colour, i) => colour === (i + 4) % C.COLORS.length),
      fullCycleMatchesModulo: fullCycle.every((colour, i) => colour === (i + 4) % C.COLORS.length),
    },
    move: withMove ? {
      accepted: accepted !== null && accepted.colorMode === "layers" &&
        accepted.moves === s.moves + 1 && accepted.explored === true,
      refused: refused === null,
    } : null,
  };
}

const SAVED_ARGS = JSON.stringify({
  A: { x: 298, y: 214.33333333333334 },
  B: { x: 345, y: 197.66666666666666 },
  rotation: 0,
  nLayers: 4,
  colorMode: "one",
});
const HINGE_ARGS = JSON.stringify({
  A: { x: 298, y: 214.33333333333334 },
  B: { x: 345, y: 197.66666666666666 },
  rotation: 30,
  nLayers: 4,
  colorMode: "one",
});

export function actions(): GameActions {
  return {
    cross_geometry: {
      describe:
        "Build the two twelve-edge Greek crosses on the hinges A->B and B->C from the page's saved A and B (or supply your own A, B, width and height; omit them for the opening picture). The core checks that all twelve edges are equal to |AB| * cos(atan(1/3)) / 3 = |AB| / sqrt(10), that consecutive edges turn a quarter turn, that each of the four directions occurs three times, and that the two crosses stay congruent.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = picture(C, args);
        const g = geometry(C, s);
        return {
          ...crossOutline(C, s, g),
          moves: s.moves,
          explored: s.explored,
          result: C.result(s),
          note: CROSS_NOTE,
        };
      },
    },

    hinge_square: {
      describe:
        "For a bar angle in degrees 0..180, put C = rotate(A about B through bar + 90 degrees) and D = C + A - B, so ABCD is a square at 0 and a hinged rhombus afterwards. The core checks that all four sides stay equal, that the diagonals meet at the same midpoint, that the angle at B is exactly the bar's angle plus 90 degrees, and repeats this at every thirty-degree bar setting; the same A and B arguments select the hinges.",
      args: HINGE_ARGS,
      run: (args) => {
        const C = core();
        const s = picture(C, args);
        const g = geometry(C, s);
        return {
          ...hingeReport(C, s, g, true),
          moves: s.moves,
          explored: s.explored,
          result: C.result(s),
          note: HINGE_NOTE,
        };
      },
    },

    translation_lattice: {
      describe:
        "Measure the tiling's three translation steps d1 = X[9] - Y[3], d2 = Y[9] - X[3] and d3 = X[0] - layer0[1][0] (which is -d1), and check that d1 and d2 are equal-length perpendicular vectors, one a quarter turn of the other. The core also reports the 23 built rings of 5, 7, 9, ... up to 49 crosses, the visible count, and the quirk that the spinner's settings 24 and 25 both draw the last full ring; the same A, B and layer arguments select the picture.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = picture(C, args);
        const g = geometry(C, s);
        return {
          ...latticeReport(C, s, g, true),
          moves: s.moves,
          explored: s.explored,
          result: C.result(s),
          note: LATTICE_NOTE,
        };
      },
    },

    colour_cycle: {
      describe:
        "Read the palette indices the core assigns to the first four crosses and to each ring: they are 0, 1, 2, 3 and then (ring + 4) mod 10, so the ten-colour cycle wraps at ring 6, while one-colour mode paints every cross index 0. It also applies the core's colour move, reporting that 'layers' is accepted and an unknown palette refused; the same hinge and layer arguments select the picture.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = picture(C, args);
        const g = geometry(C, s);
        return {
          ...paletteReport(C, s, g, true),
          moves: s.moves,
          explored: s.explored,
          result: C.result(s),
          note: COLOUR_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Real Cross Tessellation state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("a Real Cross Tessellation position must be an object");
  const C = core();
  const s = picture(C, state);
  const moves = Math.trunc(num(state, "moves", s.moves));
  if (!Number.isInteger(moves) || moves < 0) {
    throw new Error(`saved "moves" must be a non-negative integer, got ${JSON.stringify(state.moves)}`);
  }
  s.moves = moves;
  s.explored = boolArg(state, "explored", s.explored);
  const g = geometry(C, s);
  return {
    stateVersion,
    // The fields the page passes to Track.state.
    width: r6(s.width),
    height: r6(s.height),
    A: pt(s.A),
    B: pt(s.B),
    rotation: s.rotation,
    nLayers: s.nLayers,
    colorMode: s.colorMode,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    reading: {
      C: pt(g.C),
      D: pt(g.D),
      hinge: hingeReport(C, s, g, false),
      crosses: crossOutline(C, s, g),
      lattice: latticeReport(C, s, g, false),
      palette: paletteReport(C, s, g, false),
      note: POSITION_NOTE,
    },
  };
}
