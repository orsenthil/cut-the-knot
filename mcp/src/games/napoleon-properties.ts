/*
 * run_game_logic actions and saved-position reader for Napoleon Properties.
 *
 * This is Bogomolny's "Some Properties of Napoleon's Configuration" applet,
 * not any of the other Napoleon puzzles: it draws one triangle ABC, the
 * equilateral tips on its sides, Napoleon's triangle, and (on request) the
 * Fermat point, the three circumcircles and the two sets of medians. The core
 * (napoleon-properties/ in the site, copied into src/generated/cores/ at build
 * time) supplies every number below. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["napoleon-properties"].NapoleonPropertiesCore;

type Point = { x: number; y: number };

/** Only accept a real point: NaN and missing coordinates must not reach the core. */
function readPoint(value: unknown, label: string): Point {
  if (!value || typeof value !== "object") {
    throw new Error(`${label} must be a point with numeric x and y`);
  }
  const p = value as Json;
  if (p.x === undefined || p.y === undefined) {
    throw new Error(`${label} must have numeric x and y`);
  }
  const x = Number(p.x), y = Number(p.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} must have finite numeric x and y`);
  }
  return { x, y };
}

/** The applet's initial triangle, with any supplied corners moved onto the board. */
function readBoard(args: Json) {
  const C = core();
  let s = C.start();
  for (const name of ["A", "B", "C"]) {
    if (args[name] !== undefined) s = C.move(s, name, readPoint(args[name], name));
  }
  return s;
}

/* JSON cannot carry NaN or Infinity; degenerate drawings become null. */
function safeNum(n: unknown): number | null {
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

function safePoint(p: unknown): Point | null {
  if (!p || typeof p !== "object") return null;
  const q = p as Json;
  const x = safeNum(q.x), y = safeNum(q.y);
  return x === null || y === null ? null : { x, y };
}

function safePoints(value: unknown): (Point | null)[] {
  return Array.isArray(value) ? value.map(safePoint) : [];
}

const MEASURES = [
  "centroidError", "equilateralError", "concurrencyError", "bisectorError",
  "circleError", "medianError", "hexagonError", "extraError",
] as const;

function safeMeasures(value: unknown): Json {
  const raw = value && typeof value === "object" ? value as Json : {};
  return Object.fromEntries(MEASURES.map((key) => [key, safeNum(raw[key])]));
}

type Geometry = NonNullable<ReturnType<ReturnType<typeof core>["geometry"]>>;

/** The third Napoleon median the applet draws is Cq-Nb, not the true Cq-Nc. */
function slip(C: ReturnType<typeof core>, g: Geometry) {
  return {
    drawnFrom: g.Cq,
    drawnTo: g.Nb,
    trueMidpointOfAqBq: g.Nc,
    gap: safeNum(C.dist(g.Nb, g.Nc)),
    why: "Nb is the midpoint of CqAq, so Cq-Nb is not a median of Napoleon's triangle; the median from Cq ends at Nc, the midpoint of AqBq.",
  };
}

/** The shared summary of an outward (-pi/3) or inward (+pi/3) drawing. */
function describeDrawing(C: ReturnType<typeof core>, g: Geometry) {
  return {
    outer: !!g.outer,
    valid: !!g.valid,
    centroid: g.G,
    napoleonCentre: C.barycenter(g.Aq, g.Bq, g.Cq),
    centroidGap: safeNum(g.measures.centroidError),
    sides: g.sides.map(safeNum),
    equilateralGap: safeNum(g.measures.equilateralError),
    fermatPoint: safePoint(g.F),
    concurrencyGap: safeNum(g.measures.concurrencyError),
    tolerance: safeNum(g.tol),
  };
}

export function actions(): GameActions {
  return {
    verify_configuration: {
      describe:
        "For a triangle ABC, check the properties this applet illustrates: the outward Napoleon triangle and ABC share a centroid, the Napoleon triangle is equilateral, its three cevians meet at the Fermat point, and the perpendicular bisectors and circumcircles pass through that point. Also reports the applet's third-median drawing slip, where Cq is joined to Nb instead of Nc.",
      args: '{ "A": {"x":275,"y":75}, "B": {"x":280,"y":165}, "C": {"x":175,"y":195} }',
      run: (args) => {
        const C = core();
        const board = readBoard(args);
        const g = C.geometry(board);
        if (!g) throw new Error("the corners do not make a drawable triangle");
        const m = g.measures;
        return {
          A: g.A, B: g.B, C: g.C,
          tips: [g.Ap, g.Bp, g.Cp],
          napoleonVertices: [g.Aq, g.Bq, g.Cq],
          ...describeDrawing(C, g),
          sameCentre: m.centroidError <= g.tol,
          equilateral: m.equilateralError <= g.tol,
          concurrent: m.concurrencyError <= g.tol,
          perpendicularBisectors: m.bisectorError <= g.tol,
          fermatPointOnCircles: m.circleError <= g.tol,
          circumcircles: g.circles.map((c) =>
            c ? { centre: c.centre, radius: safeNum(c.radius) } : null),
          medianSlip: slip(C, g),
          note: C.describe(board),
        };
      },
    },
    compare_turns: {
      describe:
        "Build both Napoleon triangles on the same ABC: the applet's fixed -pi/3 (outward) turn and the page's +pi/3 (inward) turn. Both are equilateral and share ABC's centroid, but they give different Fermat points; the live page only draws the outward one.",
      args: '{ "A": {"x":275,"y":75}, "B": {"x":280,"y":165}, "C": {"x":175,"y":195} }',
      run: (args) => {
        const C = core();
        const board = readBoard(args);
        const outer = C.geometry(board);
        if (!outer) throw new Error("the corners do not make a drawable triangle");
        const inner = C.compute(board.A, board.B, board.C, 1);
        if (!inner) throw new Error("the inner construction does not exist for these corners");
        const out = describeDrawing(C, outer);
        const inn = describeDrawing(C, inner);
        const fOuter = out.fermatPoint, fInner = inn.fermatPoint;
        return {
          A: board.A, B: board.B, C: board.C,
          outward: out,
          inward: inn,
          bothShareABCCentroid:
            out.centroidGap !== null && out.tolerance !== null && out.centroidGap <= out.tolerance &&
            inn.centroidGap !== null && inn.tolerance !== null && inn.centroidGap <= inn.tolerance,
          fermatPointsDiffer: !!(fOuter && fInner && C.dist(fOuter, fInner) > 1e-6),
          note: "Napoleon's theorem holds for either choice of equilateral triangle: the Napoleon triangle is equilateral and its centre is ABC's centroid. The applet always turns by -pi/3, so the page draws only the outward case; with +pi/3 the configuration gives the other, inner Fermat point.",
        };
      },
    },
  };
}

/** What the core says about the drawing the page saved with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  const C = core();
  const board = readBoard(state);
  const g = C.geometry(board);
  if (!g) throw new Error("the saved corners do not make a drawable triangle");
  const saved = state.position && typeof state.position === "object" ? state.position as Json : {};
  const m = g.measures;
  return {
    stateVersion,
    A: board.A, B: board.B, C: board.C,
    explored: state.explored === true,
    options: {
      names: board.options.names,
      construction: board.options.construction,
      medians: board.options.medians,
      fermat: board.options.fermat,
    },
    saved: {
      A: safePoint(saved.A), B: safePoint(saved.B), C: safePoint(saved.C),
      tips: safePoints(saved.tips),
      centres: safePoints(saved.centres),
      G: safePoint(saved.G),
      F: safePoint(saved.F),
      options: {
        names: (saved.options as Json | undefined)?.names === true,
        construction: (saved.options as Json | undefined)?.construction === true,
        medians: (saved.options as Json | undefined)?.medians === true,
        fermat: (saved.options as Json | undefined)?.fermat === true,
      },
      measures: safeMeasures(saved.measures),
    },
    outer: !!g.outer,
    valid: !!g.valid,
    centroid: g.G,
    napoleonCentre: C.barycenter(g.Aq, g.Bq, g.Cq),
    centroidGap: safeNum(m.centroidError),
    tolerance: safeNum(g.tol),
    sameCentre: m.centroidError <= g.tol,
    napoleonSides: g.sides.map(safeNum),
    equilateralGap: safeNum(m.equilateralError),
    fermatPoint: safePoint(g.F),
    concurrencyGap: safeNum(m.concurrencyError),
    bisectorGap: safeNum(m.bisectorError),
    circleGap: safeNum(m.circleError),
    medianSlip: slip(C, g),
    note: C.describe(board),
  };
}
