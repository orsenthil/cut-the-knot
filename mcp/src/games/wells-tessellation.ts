/*
 * run_game_logic actions and saved-position reader for Wells Tessellation.
 *
 * The real core is wells-tessellation/wells-tessellation-core.js (global
 * WellsTessellationCore), copied into src/generated/cores/ at build time.
 * See _shared.ts for the module shape.
 *
 * Three draggable points A, B and C carry a rhombus A-B-C-D with
 * D = A + C - B. The page's hinges (A on the circle about B through C, C on
 * the circle about B through A, B on the perpendicular bisector of A-C) keep
 * all four sides equal to some length s. A regular hexagon stands on A-D and
 * equilateral triangles on B-A and D-C. Copies of that one group are
 * translated by V (triangle-on-B-A apex minus the hexagon's first turned
 * corner) and by Vr, V turned through 60 degrees. With N layers that is
 * (2N + 1)^2 copies (none at 0 layers). One repeating cell has area
 * s^2 (3 sin phi + 2 sqrt(3)), where phi is the angle at A; the rhombus,
 * hexagon and two triangles in a cell cover s^2 (sin phi + 2 sqrt(3)), so
 * the gap is exactly two rhombus areas. At phi = 90 degrees the rhombus and
 * both gap rhombi are squares and the faces at A are 60 + 90 + 120 + 90 =
 * 360 degrees: the 3.4.6.4 semiregular tiling. This is a demonstration, so
 * the square is the one "done" position, not a win.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type ColorMode = "one" | "two" | "bands";
type State = {
  A: Pt;
  B: Pt;
  C: Pt;
  layers: number;
  colorMode: ColorMode;
  width: number;
  height: number;
};
type Group = {
  A: Pt;
  B: Pt;
  C: Pt;
  D: Pt;
  rhombus: Pt[];
  hex: Pt[];
  hexFirst: Pt;
  tri1: Pt[];
  tri2: Pt[];
  tri1Apex: Pt;
  tri2Apex: Pt;
  V: Pt;
  layer: number;
};
type Tessellation = {
  D: Pt;
  sides: number[];
  side: number;
  angleAtA: number;
  isSquare: boolean;
  base: Group;
  V: Pt;
  Vr: Pt;
  cellArea: number;
  rhombusArea: number;
  hexArea: number;
  triArea: number;
  cells: Group[];
};
interface Core {
  LIMITS: { layers: { min: number; max: number; step: number } };
  DEFAULTS: { layers: number; colorMode: ColorMode; width: number; height: number };
  COLOR_MODES: ColorMode[];
  COLOR_NAMES: string[];
  add(a: Pt, b: Pt): Pt;
  sub(a: Pt, b: Pt): Pt;
  mul(a: Pt, k: number): Pt;
  dot(a: Pt, b: Pt): number;
  dist(a: Pt, b: Pt): number;
  clamp(v: number, lo: number, hi: number): number;
  start(options?: Partial<{ layers: number; colorMode: ColorMode; width: number; height: number }>): State;
  colorIndex(kind: string, layer: number, mode: ColorMode | number): number;
  makeSquare(state: State): State;
  result(state: State): "done" | null;
  tessellate(state: State): Tessellation;
}

const core = (): Core =>
  (cores as unknown as Record<string, { WellsTessellationCore: Core }>)["wells-tessellation"]
    .WellsTessellationCore;

const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const near = (a: number, b: number, eps = 1e-6): boolean =>
  Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

function finiteNumber(v: unknown, label: string): number {
  if ((typeof v !== "number" && typeof v !== "string") || (typeof v === "string" && v.trim() === "")) {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(v)}`);
  }
  const n = Number(v);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A point may be [x, y] or { x, y }; coordinates must be finite. */
function readPoint(value: unknown, label: string): Pt {
  if (Array.isArray(value)) {
    if (value.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return { x: finiteNumber(value[0], `${label}[0]`), y: finiteNumber(value[1], `${label}[1]`) };
  }
  if (isPlain(value)) {
    for (const k of Object.keys(value)) {
      if (k !== "x" && k !== "y") throw new Error(`${label} has an unknown field "${k}"`);
    }
    if (!("x" in value) || !("y" in value)) {
      throw new Error(`${label} needs both x and y, got ${JSON.stringify(value)}`);
    }
    return { x: finiteNumber(value.x, `${label} x`), y: finiteNumber(value.y, `${label} y`) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(value)}`);
}

function readLayers(C: Core, value: unknown): number {
  if (value === undefined || value === null) return C.DEFAULTS.layers;
  const layers = finiteNumber(value, 'argument "layers"');
  const lim = C.LIMITS.layers;
  if (!Number.isInteger(layers) || layers < lim.min || layers > lim.max) {
    throw new Error(`argument "layers" must be an integer from ${lim.min} to ${lim.max}, got ${layers}`);
  }
  return layers;
}

function readColorMode(C: Core, value: unknown, label: string): ColorMode {
  if (value === undefined || value === null) return C.DEFAULTS.colorMode;
  if (typeof value === "number") {
    const mode = C.COLOR_MODES[value];
    if (!Number.isInteger(value) || !mode) {
      throw new Error(`${label} must be 0, 1, 2 or one of ${C.COLOR_MODES.join(", ")}`);
    }
    return mode;
  }
  if (typeof value === "string" && (C.COLOR_MODES as string[]).includes(value)) {
    return value as ColorMode;
  }
  throw new Error(`${label} must be one of ${C.COLOR_MODES.join(", ")}, got ${JSON.stringify(value)}`);
}

function readPositive(value: unknown, label: string, fallback: number): number {
  if (value === undefined || value === null) return fallback;
  const n = finiteNumber(value, label);
  if (!(n > 0)) throw new Error(`${label} must be positive, got ${n}`);
  return n;
}

const STATE_ARG_KEYS = ["A", "B", "C", "layers", "colorMode", "width", "height"];

/**
 * Build a core state: A, B and C all together (each [x, y] or { x, y }), or
 * none of them for the page's opening rhombus. layers defaults to the page's
 * 4, colorMode to "one", and width/height to the 640 x 460 board.
 */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!STATE_ARG_KEYS.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  const layers = readLayers(C, args.layers);
  const colorMode = readColorMode(C, args.colorMode, 'argument "colorMode"');
  const width = readPositive(args.width, 'argument "width"', C.DEFAULTS.width);
  const height = readPositive(args.height, 'argument "height"', C.DEFAULTS.height);
  const given = (["A", "B", "C"] as const).filter((k) => args[k] !== undefined && args[k] !== null);
  if (given.length === 0) return C.start({ layers, colorMode, width, height });
  for (const k of ["A", "B", "C"] as const) {
    if (args[k] === undefined || args[k] === null) {
      throw new Error(`missing argument "${k}": give A, B and C together, or omit all three for the opening rhombus`);
    }
  }
  return {
    A: readPoint(args.A, 'argument "A"'),
    B: readPoint(args.B, 'argument "B"'),
    C: readPoint(args.C, 'argument "C"'),
    layers,
    colorMode,
    width,
    height,
  };
}

/** Angle at B of the parallelogram, measured with the core's own vectors. */
function angleAtB(C: Core, s: State): number {
  const u = C.sub(s.A, s.B);
  const w = C.sub(s.C, s.B);
  const nu = C.dist(s.B, s.A);
  const nw = C.dist(s.B, s.C);
  if (!nu || !nw) return 0;
  return (Math.acos(C.clamp(C.dot(u, w) / (nu * nw), -1, 1)) * 180) / Math.PI;
}

/** Everything the core computes for one rhombus and its repeating lattice. */
function reading(C: Core, s: State) {
  const t = C.tessellate(s);
  const centre = C.mul(C.add(s.A, s.C), 0.5);
  const sideSpread = t.sides.length ? Math.max(...t.sides) - Math.min(...t.sides) : 0;
  const isRhombus = t.side > 0 && sideSpread <= 1e-6 * Math.max(1, t.side);
  const phiRad = (t.angleAtA * Math.PI) / 180;
  const sinPhi = Math.sin(phiRad);
  const tilesInOneCell = t.rhombusArea + t.hexArea + 2 * t.triArea;
  const gapArea = t.cellArea - tilesInOneCell;
  const expectedCellArea = t.side * t.side * (3 * sinPhi + 2 * Math.sqrt(3));
  const expectedVSquared = t.side * t.side * (4 + 2 * Math.sqrt(3) * sinPhi);
  const vSquared = C.dot(t.V, t.V);
  const vrSquared = C.dot(t.Vr, t.Vr);
  const copiesExpected = s.layers === 0 ? 0 : (2 * s.layers + 1) * (2 * s.layers + 1);
  const hexColour = C.colorIndex("hex", 0, s.colorMode);
  const triColour = C.colorIndex("tri", 0, s.colorMode);
  const result = C.result(s);
  const atB = angleAtB(C, s);
  return {
    points: {
      A: pt(s.A),
      B: pt(s.B),
      C: pt(s.C),
      D: pt(t.D),
      centre: pt(centre),
    },
    rhombus: {
      sides: t.sides.map(r6),
      side: r6(t.side),
      sideSpread: r6(sideSpread),
      isRhombus,
      angleAtA: r6(t.angleAtA),
      angleAtB: r6(atB),
      isSquare: t.isSquare,
      result,
      finished: result === "done",
    },
    lattice: {
      V: pt(t.V),
      Vr: pt(t.Vr),
      vLength: r6(Math.sqrt(vSquared)),
      vrLength: r6(Math.sqrt(vrSquared)),
      layers: s.layers,
      copiesDrawn: t.cells.length,
      copiesExpected,
      copyCountMatches: t.cells.length === copiesExpected,
      cellArea: r6(t.cellArea),
    },
    areas: {
      rhombus: r6(t.rhombusArea),
      hexagon: r6(t.hexArea),
      triangle: r6(t.triArea),
      tilesInOneCell: r6(tilesInOneCell),
      gap: r6(gapArea),
      gapInRhombusAreas: t.rhombusArea > 0 ? r6(gapArea / t.rhombusArea) : null,
      gapIsTwoRhombusAreas: t.rhombusArea > 0 && near(gapArea, 2 * t.rhombusArea),
      cellAreaFromRhombusFormula: {
        formula: "s^2 (3 sin(phi) + 2 sqrt(3))",
        value: r6(expectedCellArea),
        matchesCellArea: isRhombus && near(t.cellArea, expectedCellArea),
      },
      vSquaredFromRhombusFormula: {
        formula: "|V|^2 = s^2 (4 + 2 sqrt(3) sin(phi))",
        value: r6(vSquared),
        expected: r6(expectedVSquared),
        matches: isRhombus && near(vSquared, expectedVSquared),
      },
    },
    baseGroup: {
      rhombus: t.base.rhombus.map(pt),
      hexagon: t.base.hex.map(pt),
      triangles: [t.base.tri1.map(pt), t.base.tri2.map(pt)],
      triangleApexes: [pt(t.base.tri1Apex), pt(t.base.tri2Apex)],
    },
    colours: {
      mode: s.colorMode,
      hexagonAtLayer0: C.COLOR_NAMES[hexColour] ?? null,
      triangleAtLayer0: C.COLOR_NAMES[triColour] ?? null,
    },
  };
}

const POINT_ARGS =
  '{ "A": [0, 0], "B": [2, 0], "C": [3, 1.7320508075688772], "layers": 2 }';

export function actions(): GameActions {
  return {
    tessellate: {
      describe:
        "Build one Wells group from points A, B and C (all optional, defaulting to the opening rhombus), with layers 0-15 and colorMode one, two or bands. It reports D = A + C - B, the four sides and the angle at A, the lattice vectors V and Vr (V turned 60 degrees) with (2*layers+1)^2 copies, and the cell area split into rhombus + hexagon + 2 triangles plus a gap of two rhombus areas.",
      args: POINT_ARGS,
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args);
        const r = reading(C, s);
        return {
          A: pt(s.A),
          B: pt(s.B),
          C: pt(s.C),
          D: r.points.D,
          layers: s.layers,
          colorMode: s.colorMode,
          width: s.width,
          height: s.height,
          kind: "demo",
          ...r,
          note:
            "The hexagon on A-D and the triangles on B-A and D-C keep side s and their own angles (120 and 60 degrees) however the rhombus flexes; " +
            "only phi, the angle at A, Vr and the gap rhombi change. Counting the two gap rhombi, each cell holds three rhombi, one hexagon and two triangles.",
        };
      },
    },
    make_square: {
      describe:
        "Turn the same rhombus (A, B, C, layers and colorMode as in tessellate) into a square with the core's makeSquare, which keeps its centre and side length. It reports the angles, areas and lattice before and after, and the square case's 60 + 90 + 120 + 90 = 360 degree vertex figure (the 3.4.6.4 tiling) that turns the two gap rhombi into squares too.",
      args: '{ "A": [0, 0], "B": [2, 0], "C": [3, 1.7320508075688772], "layers": 1 }',
      run: (args) => {
        const C = core();
        const beforeState = stateFromArgs(C, args);
        const afterState = C.makeSquare(beforeState);
        const before = reading(C, beforeState);
        const after = reading(C, afterState);
        const centreBefore = C.mul(C.add(beforeState.A, beforeState.C), 0.5);
        const centreAfter = C.mul(C.add(afterState.A, afterState.C), 0.5);
        const centreKept =
          near(centreBefore.x, centreAfter.x, 1e-9) && near(centreBefore.y, centreAfter.y, 1e-9);
        const sideKept = near(before.rhombus.side, after.rhombus.side, 1e-9);
        return {
          layers: afterState.layers,
          colorMode: afterState.colorMode,
          before,
          after,
          preserved: {
            centre: centreKept,
            centreBefore: pt(centreBefore),
            centreAfter: pt(centreAfter),
            side: sideKept,
            sideBefore: before.rhombus.side,
            sideAfter: after.rhombus.side,
          },
          squareVertexFigure: {
            symbols: [3, 4, 6, 4],
            facesAtA: ["triangle", "square", "hexagon", "square"],
            anglesDegrees: [60, 90, 120, 90],
            sumDegrees: 360,
            applies: after.rhombus.isSquare,
          },
          isSquareAfter: after.rhombus.isSquare,
          resultAfter: after.rhombus.result,
          note: after.rhombus.isSquare
            ? "At a square rhombus every rhombus angle is 90 degrees, the two gap rhombi are squares too, and triangle (60), square (90), hexagon (120) and square (90) fill the turn around every corner. Flexing either way reopens the squares into rhombi while hexagon and triangles stay rigid."
            : "This rhombus collapsed to side 0, so makeSquare cannot give it a square with that side; give A, B and C forming a rhombus of positive side.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that rhombus with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Wells Tessellation state version ${stateVersion} (expected 1)`);
  }
  if (!isPlain(state)) {
    throw new Error("saved Wells Tessellation position must be an object with A, B, C, layers, colorMode, width and height");
  }
  for (const k of Object.keys(state)) {
    if (!STATE_ARG_KEYS.includes(k)) throw new Error(`saved Wells Tessellation position has an unknown field "${k}"`);
  }
  for (const k of STATE_ARG_KEYS) {
    if (!(k in state)) throw new Error(`saved Wells Tessellation position is missing "${k}"`);
  }
  const C = core();
  const saved: State = {
    A: readPoint(state.A, 'saved Wells Tessellation position "A"'),
    B: readPoint(state.B, 'saved Wells Tessellation position "B"'),
    C: readPoint(state.C, 'saved Wells Tessellation position "C"'),
    layers: readLayers(C, state.layers),
    colorMode: readColorMode(C, state.colorMode, 'saved Wells Tessellation position "colorMode"'),
    width: readPositive(state.width, 'saved Wells Tessellation position "width"', C.DEFAULTS.width),
    height: readPositive(state.height, 'saved Wells Tessellation position "height"', C.DEFAULTS.height),
  };
  const r = reading(C, saved);
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state, plus the computed D.
    A: { x: saved.A.x, y: saved.A.y },
    B: { x: saved.B.x, y: saved.B.y },
    C: { x: saved.C.x, y: saved.C.y },
    D: r.points.D,
    layers: saved.layers,
    colorMode: saved.colorMode,
    width: saved.width,
    height: saved.height,
    kind: "demo",
    side: r.rhombus.side,
    sides: r.rhombus.sides,
    angleAtA: r.rhombus.angleAtA,
    angleAtB: r.rhombus.angleAtB,
    isRhombus: r.rhombus.isRhombus,
    isSquare: r.rhombus.isSquare,
    finished: r.rhombus.finished,
    result: r.rhombus.result,
    copiesDrawn: r.lattice.copiesDrawn,
    copiesExpected: r.lattice.copiesExpected,
    reading: r,
    note:
      "Track.state saved A, B and C, the layer count, the colour mode and the board size. " +
      "The core rebuilds D = A + C - B, the hexagon, the two triangles and the V/Vr lattice from those alone: " +
      `side ${r.rhombus.side}, angle at A ${r.rhombus.angleAtA} degrees, ${r.lattice.copiesDrawn} copies drawn, ` +
      `and a gap of ${r.areas.gapInRhombusAreas} rhombus areas per cell. ` +
      (r.rhombus.isSquare
        ? "The rhombus is a square, so this is the finished 3.4.6.4 position."
        : "Flexing the rhombus changes phi and the gap rhombi, while the hexagon and triangles stay rigid and regular."),
  };
}
