/*
 * run_game_logic actions and saved-position reader for Cos Lattice.
 * Answers come from the real core, copied at build time.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["cos-lattice"].CosLatticeCore;

type Point = { x: number; y: number };

type CoreState = {
  A: Point;
  B: Point;
  C: Point;
  width: number;
  height: number;
  mode: string;
};

function readPoint(value: unknown, label: string): Point {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object with numeric x and y`);
  }
  const p = value as Json;
  const toNum = (v: unknown) =>
    typeof v === "number" || (typeof v === "string" && v.trim() !== "")
      ? Number(v)
      : NaN;
  const x = toNum(p.x);
  const y = toNum(p.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} must have finite numeric x and y`);
  }
  return { x, y };
}

/**
 * Rebuilds a core state from plain saved/action data: the page defaults
 * (560x420, Triangle mode) with any given corners, board size and mode
 * applied through the core's own withPoint/withMode.
 */
function readState(source: Json, requirePoints: boolean) {
  const C = core();
  const width = num(source, "width", 560);
  const height = num(source, "height", 420);
  if (width <= 0 || height <= 0) {
    throw new Error(`width and height must be positive, got ${width} x ${height}`);
  }
  let state = C.start({ width, height });
  for (const name of ["A", "B", "C"] as const) {
    if (source[name] !== undefined && source[name] !== null) {
      state = C.withPoint(state, name, readPoint(source[name], name));
    } else if (requirePoints) {
      throw new Error(`saved cos-lattice position is missing point ${name}`);
    }
  }
  if (source.mode !== undefined && source.mode !== null) {
    if (source.mode !== "triangle" && source.mode !== "demo") {
      throw new Error(
        `mode must be "triangle" or "demo", got ${JSON.stringify(source.mode)}`,
      );
    }
    state = C.withMode(state, source.mode);
  }
  const corners: Array<[string, Point, string, Point]> = [
    ["A", state.A, "B", state.B],
    ["A", state.A, "C", state.C],
    ["B", state.B, "C", state.C],
  ];
  for (const [n1, p, n2, q] of corners) {
    if (C.distance(p, q) === 0) {
      throw new Error(`points ${n1} and ${n2} must be distinct`);
    }
  }
  return state;
}

/** Sides, angle at C, and the two sides of the law of cosines, via the core. */
function measureReading(state: CoreState) {
  const C = core();
  const m = C.measure(state);
  const scale = Math.max(1, Math.abs(m.left), Math.abs(m.right));
  return {
    sides: { a: m.a, b: m.b, c: m.c },
    angleCDegrees: (m.angleC * 180) / Math.PI,
    cosC: m.cosC,
    angleAtC:
      Math.abs(m.cosC) < 1e-12 ? "right" : m.cosC > 0 ? "acute" : "obtuse",
    lawOfCosines: {
      cSquared: m.left,
      aSquaredPlusBSquaredMinus2abCosC: m.right,
      holds: Math.abs(m.left - m.right) <= 1e-9 * scale,
      correctionTerm: -2 * m.a * m.b * m.cosC,
    },
    squareAreas: {
      onBC: m.squareBCArea,
      onCA: m.squareACArea,
      onAB: m.squareABArea,
    },
    signedParallelogramArea: m.signedParallelogram,
    parallelogramArea: m.parallelogramArea,
  };
}

/** Lattice step/range and the four outward-square centres, via the core. */
function latticeReading(state: CoreState) {
  const C = core();
  const lv = C.latticeVectors(state);
  const range = C.latticeRange(state);
  const { D, centres } = C.squareCentres(state);
  const edges = centres.map((p: Point, i: number) =>
    C.sub(centres[(i + 1) % centres.length], p));
  const sideLengths = edges.map((e: Point) => C.distance({ x: 0, y: 0 }, e));
  const tol = 1e-9 * Math.max(1, ...sideLengths);
  const centresFormSquare =
    sideLengths.every((l: number) => Math.abs(l - sideLengths[0]) <= tol) &&
    edges.every((e: Point, i: number) =>
      Math.abs(C.dot(e, edges[(i + 1) % edges.length])) <= tol * Math.max(1, sideLengths[i]));
  return {
    latticeStep: { a: lv.a, b: lv.b, u: lv.u, perp: lv.perp },
    latticeRange: { straight: range.straight, skewed: range.skewed },
    straightCellCount: C.straightPieces(state).length,
    skewedLineCount: C.skewedFigure(state).lines.length,
    latticeCellArea: C.measure(state).latticeCellArea,
    fourthPoint: D,
    squareCentres: centres,
    centreSideLengths: sideLengths,
    centresFormSquare,
  };
}

export function actions(): GameActions {
  return {
    measure_triangle: {
      describe:
        "For triangle ABC, give the side lengths a, b, c, the angle at C and cos C, and check the law of cosines c^2 = a^2 + b^2 - 2ab cos C, where the signed area of the middle parallelogram is ab cos C.",
      args: '{ "A": {"x": 340, "y": 168}, "B": {"x": 224, "y": 252}, "C": {"x": 336, "y": 252}, "width": 560, "height": 420 }',
      run: (args) => {
        const state = readState(args, false);
        return { A: state.A, B: state.B, C: state.C, ...measureReading(state) };
      },
    },
    lattice_and_centres: {
      describe:
        "For triangle ABC, report the rounded lattice step along AB and its perpendicular, how many straight-lattice cells and skewed grid lines the Demonstration draws, and the fourth point D with the centres of the outward squares on A-B-D-C, checking those centres form a square.",
      args: '{ "A": {"x": 340, "y": 168}, "B": {"x": 224, "y": 252}, "C": {"x": 336, "y": 252}, "width": 560, "height": 420, "mode": "demo" }',
      run: (args) => {
        const state = readState(args, false);
        return {
          A: state.A,
          B: state.B,
          C: state.C,
          mode: state.mode,
          ...latticeReading(state),
        };
      },
    },
  };
}

/** What the core says about the triangle currently on screen. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported cos-lattice state version ${stateVersion}`);
  }
  const here = readState(state, true);
  const m = measureReading(here);
  const l = latticeReading(here);
  return {
    stateVersion,
    A: here.A,
    B: here.B,
    C: here.C,
    width: here.width,
    height: here.height,
    mode: here.mode,
    sides: m.sides,
    angleCDegrees: m.angleCDegrees,
    cosC: m.cosC,
    angleAtC: m.angleAtC,
    lawOfCosinesHolds: m.lawOfCosines.holds,
    cSquared: m.lawOfCosines.cSquared,
    correctionTerm: m.lawOfCosines.correctionTerm,
    signedParallelogramArea: m.signedParallelogramArea,
    parallelogramArea: m.parallelogramArea,
    squareAreas: m.squareAreas,
    latticeStep: l.latticeStep,
    latticeRange: l.latticeRange,
    latticeCellArea: l.latticeCellArea,
    fourthPoint: l.fourthPoint,
    squareCentres: l.squareCentres,
    centresFormSquare: l.centresFormSquare,
    note: here.mode === "demo"
      ? "Both lattices step along AB and along its perpendicular, and the four centres form a square."
      : "Switch to Demonstration to see both lattices for this triangle.",
  };
}
