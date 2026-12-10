/*
 * run_game_logic actions and saved-position reader for Dynamic of an
 * Orthodiagonal Quadrilateral. The core (dynamic-of-orthodiagonal-quadrilateral/
 * in the site, copied into src/generated/cores/ at build time) does the whole
 * construction: hinged drags by circle intersections in Change-location mode
 * and slides along a diagonal in Change-lengths mode. Every number below is
 * derived from that core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["dynamic-of-orthodiagonal-quadrilateral"].DynamicOfOrthodiagonalQuadrilateralCore;

type Point = { x: number; y: number };

function readPoint(value: unknown, label: string, fallback?: Point): Point {
  if (value === undefined || value === null) {
    if (fallback) return { ...fallback };
    throw new Error(`${label} must be an object with numeric x and y`);
  }
  if (typeof value !== "object") {
    throw new Error(`${label} must be an object with numeric x and y, got ${JSON.stringify(value)}`);
  }
  const p = value as Json;
  const x = Number(p.x);
  const y = Number(p.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} must have finite numeric x and y, got ${JSON.stringify(value)}`);
  }
  return { x, y };
}

function readFlag(args: Json, key: string): boolean {
  const v = args[key];
  if (v === undefined) return false;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

function readName(value: unknown, label: string): string {
  const C = core();
  if (typeof value !== "string") {
    throw new Error(`argument "${label}" must be one of ${C.NAMES.join(", ")}, got ${JSON.stringify(value)}`);
  }
  if (!C.NAMES.includes(value)) {
    throw new Error(`argument "${label}" must be one of ${C.NAMES.join(", ")}, got ${JSON.stringify(value)}`);
  }
  return value;
}

/**
 * A complete saved state, as the page's Track.state writes it: the four
 * corners (each falling back to the start picture), the mode and Show flags,
 * and the hinge anchor with its order and frozen distances. A supplied order
 * and dist are kept as given, so a continued drag reuses the distances frozen
 * when its corner was grabbed.
 */
function readState(args: Json) {
  const C = core();
  const start = C.start();
  const pts = {
    A: readPoint(args.A, "A", start.A),
    B: readPoint(args.B, "B", start.B),
    C: readPoint(args.C, "C", start.C),
    D: readPoint(args.D, "D", start.D),
  };
  const anchor = args.anchor === undefined ? "A" : readName(args.anchor, "anchor");

  let order: string[];
  if (args.order === undefined) {
    order = (
      anchor === "B" ? C.ORDER.B :
      anchor === "C" ? C.ORDER.C :
      anchor === "D" ? C.ORDER.D : C.ORDER.A
    ).slice();
  } else {
    const raw = args.order;
    if (
      !Array.isArray(raw) || raw.length !== 4 ||
      raw.some((n: unknown) => typeof n !== "string" || !C.NAMES.includes(n)) ||
      new Set(raw).size !== 4
    ) {
      throw new Error(`argument "order" must be a permutation of ${C.NAMES.join(", ")}`);
    }
    order = raw.slice() as string[];
  }

  let dist: number[];
  if (args.dist === undefined) {
    dist = C.hingeDistances(order, pts);
  } else {
    const raw = args.dist;
    if (!Array.isArray(raw) || raw.length !== 4) {
      throw new Error(`argument "dist" must be an array of four non-negative numbers`);
    }
    dist = raw.map((v: unknown, i: number) => {
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0) {
        throw new Error(`argument "dist[${i}]" must be a non-negative number, got ${JSON.stringify(v)}`);
      }
      return n;
    });
  }

  return {
    ...pts,
    changeLengths: readFlag(args, "changeLengths"),
    showNames: readFlag(args, "showNames"),
    showStatement: readFlag(args, "showStatement"),
    showPremise: readFlag(args, "showPremise"),
    anchor,
    order,
    dist,
  };
}

/* The core uses NaN for a crossing that does not exist; JSON cannot carry it. */
function safePoint(p: unknown): Point | null {
  if (!p || typeof p !== "object") return null;
  const q = p as Json;
  const x = Number(q.x);
  const y = Number(q.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
}

/** What the core says about one state of the frame. */
function summarise(state: ReturnType<typeof readState>) {
  const C = core();
  const g = C.config(state);
  return {
    A: state.A, B: state.B, C: state.C, D: state.D,
    P: safePoint(g.P),
    sides: g.sides,
    oppositeSideSquares: [g.sides[0] ** 2 + g.sides[2] ** 2, g.sides[1] ** 2 + g.sides[3] ** 2],
    sideSquareDefect: g.sideSquareDefect,
    diagonalDot: g.diagonalDot,
    diagonalLengths: g.diagonalLengths,
    finiteP: g.finiteP,
    orthodiagonal: g.orthodiagonal,
    hingeReaches: g.hingeReaches,
    convex: g.convex,
  };
}

function noteFor(state: ReturnType<typeof readState>, view: ReturnType<typeof summarise>): string {
  if (!view.finiteP) {
    return "The diagonals are parallel here (or one has collapsed to a point), so they do not meet at P. Move a corner back.";
  }
  if (!state.changeLengths && !view.hingeReaches) {
    return "Too far for the hinge: the two free corners cannot follow without stretching a side, so a^2 + c^2 = b^2 + d^2 fails here. Drag the corner back within reach and the frozen sides, and the right angle, come back at once.";
  }
  if (!view.orthodiagonal) {
    return "The diagonals are not crossing at right angles here: the side-square defect is not 0, so a^2 + c^2 is not b^2 + d^2.";
  }
  if (state.changeLengths) {
    return "Change lengths: a corner slides along its diagonal, so the diagonals still cross at right angles at P, but the sides grow and shrink -- and the new sides still satisfy a^2 + c^2 = b^2 + d^2.";
  }
  return "Change location: the four side lengths stay the same, so a^2 + c^2 = b^2 + d^2 stays true and the diagonals still cross at right angles at P.";
}

export function actions(): GameActions {
  return {
    inspect: {
      describe:
        "Measure the quadrilateral ABCD from its four corners: the side lengths, a^2 + c^2 and b^2 + d^2, their difference (the defect), and whether the diagonals AC and BD cross at right angles. By Pythagoras in the four corner triangles that equality holds exactly when the diagonals are perpendicular, provided neither diagonal has collapsed to a point.",
      args: '{ "A": {"x": 120, "y": 225}, "B": {"x": 300, "y": 393}, "C": {"x": 400, "y": 225}, "D": {"x": 300, "y": 112} }',
      run: (args) => {
        const state = readState(args);
        const view = summarise(state);
        return {
          changeLengths: state.changeLengths,
          anchor: state.anchor,
          order: state.order,
          ...view,
          note: noteFor(state, view),
        };
      },
    },
    drag_corner: {
      describe:
        "Drag one corner of ABCD to (x, y), starting from the given corners (or the page's start picture), mode, and saved hinge. In Change-location mode the side lengths frozen from that starting quadrilateral are kept and the neighbouring corners hinge to where circles of those radii meet, so a reachable flex preserves a^2 + c^2 = b^2 + d^2 and the right angle at P; in Change-lengths mode the corner is projected onto its diagonal line instead, the diagonal lines and P stay put, and the sides change.",
      args: '{ "corner": "A", "x": 150, "y": 180, "changeLengths": false }',
      run: (args) => {
        const C = core();
        const state = readState(args);
        const corner = readName(args.corner, "corner");
        const to = { x: num(args, "x"), y: num(args, "y") };
        const before = summarise(state);
        const moved = C.withPoint(state, corner, to);
        const after = summarise(moved);
        const maxSideChange = Math.max(...before.sides.map((s: number, i: number) => Math.abs(after.sides[i] - s)));
        const corners = { A: after.A, B: after.B, C: after.C, D: after.D };
        return {
          corner,
          requestedTo: to,
          cornerNow: corners[corner as "A" | "B" | "C" | "D"],
          changeLengths: moved.changeLengths,
          before,
          after,
          sidesBefore: before.sides,
          sidesAfter: after.sides,
          maxSideChange,
          sidesPreserved: maxSideChange < 1e-6,
          note: noteFor(moved, after),
        };
      },
    },
  };
}

/** The page's saved fields, plus the core's reading of the picture on screen. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Dynamic of an Orthodiagonal Quadrilateral state version ${stateVersion}`);
  }
  const here = readState(state);
  const view = summarise(here);
  return {
    stateVersion,
    // The fields the page saved with Track.state, with the same names.
    ...here,
    // What the core adds.
    P: view.P,
    sides: view.sides,
    oppositeSideSquares: view.oppositeSideSquares,
    sideSquareDefect: view.sideSquareDefect,
    diagonalDot: view.diagonalDot,
    diagonalLengths: view.diagonalLengths,
    finiteP: view.finiteP,
    orthodiagonal: view.orthodiagonal,
    hingeReaches: view.hingeReaches,
    convex: view.convex,
    note: noteFor(here, view),
  };
}
