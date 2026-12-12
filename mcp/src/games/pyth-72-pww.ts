/*
 * run_game_logic actions and saved-position reader for The Same Pieces
 * (cut-the-knot proof #72, Loomis' geometric proof #25 after Versluys 1914).
 *
 * Everything is computed with the game's real core
 * (pyth-72-pww/pyth-72-pww-core.js, copied into src/generated/cores/ at build
 * time as cores["pyth-72-pww"]). The right triangle ABC has its right angle
 * at C and a square on each side. The two leg squares are cut along the sides
 * of the square on AB and into parallel strips; every piece is drawn twice,
 * once where it was cut and once moved by a pure translation into the square
 * on AB, so the same pieces fill a² + b² and c². The line through C parallel
 * to AB closes the rectangle A-B-Ma-Mb of area c·h = ab, twice the triangle's
 * area. The applet's CollectEqual is empty, so when the legs differ by less
 * than half a board unit no pieces are drawn at all even though the theorem
 * still holds. Java's (int) cast of the strip count can explode when the
 * cutting lines are nearly parallel; the port caps it at MAX_STRIPS = 200.
 * Coordinates are board units of the page's 400 x 300 canvas: x to the right,
 * y downwards. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt; angle: number;
  showNames: boolean; moves: number; explored: boolean;
};
type Geometry = {
  noDraw: boolean;
  A: Pt; B: Pt; C: Pt;
  Ap: Pt; Aq: Pt; Bp: Pt; Bq: Pt; Cp: Pt; Cq: Pt;
  M: Pt; Mp: Pt; Mq: Pt; Ma: Pt; Mb: Pt;
  a: number; b: number; c: number;
  aIsGreater: boolean; legsAreEqual: boolean;
};
type Facts = {
  noDraw: boolean;
  a: number; b: number; c: number;
  aIsGreater: boolean; legsAreEqual: boolean;
  rightDot: number; legSquares: number; hypSquare: number;
  polySum: number; transSum: number; pieces: number;
};
type CoreType = {
  WIDTH: number; HEIGHT: number; ANGLE_A: number; HALF_PI: number;
  PARALLEL_EPS: number; EDGE: number; COLORS: number; HANDLES: string[]; MAX_STRIPS: number;
  copy(p: Pt): Pt; add(p: Pt, q: Pt): Pt; sub(p: Pt, q: Pt): Pt; mul(p: Pt, k: number): Pt;
  dot(p: Pt, q: Pt): number; cross(p: Pt, q: Pt): number;
  sqDist(p: Pt, q: Pt): number; dist(p: Pt, q: Pt): number;
  finite(p: Pt | null | undefined): boolean;
  midpoint(p: Pt, q: Pt): Pt; clamp(v: number, lo: number, hi: number): number;
  rotate(p: Pt, q: Pt, theta: number, dir: number): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  nearestPoint(p: Pt, a: Pt, b: Pt): Pt;
  parallel(anchor: Pt, p: Pt, q: Pt): Pt;
  computeAngle(p: Pt, q: Pt, r: Pt): number;
  orientation(a: Pt, b: Pt, c: Pt): number;
  circumcenter(a: Pt, b: Pt, c: Pt): Pt;
  circumcircle(a: Pt, b: Pt, c: Pt): { centre: Pt; radius: number } | null;
  onCircle(p: Pt, circle: { centre: Pt; radius: number }): Pt | null;
  computeC(a: Pt, b: Pt, angle: number): Pt;
  clampPoint(p: Pt): Pt | null;
  gather(...points: Pt[]): Pt[];
  translate(poly: Pt[], dx: number, dy: number): Pt[];
  stripCount(length: number, step: number): number;
  signedArea(points: Pt[]): number;
  geometry(state: State): Geometry;
  pieces(state: State): { poly: Pt[][]; transPoly: Pt[][]; colors: number[]; transColors: number[] };
  start(options?: Json): State;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
  facts(state: State): Facts;
};

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): CoreType => {
  const entry = (cores as unknown as Record<string, { Pyth72PwwCore: CoreType } | undefined>)["pyth-72-pww"];
  if (!entry?.Pyth72PwwCore) {
    throw new Error(
      'the generated cores have no "pyth-72-pww" entry yet: add ' +
      '"pyth-72-pww/pyth-72-pww-core.js": ["Pyth72PwwCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.Pyth72PwwCore;
};

/* The core keeps full precision; only what the tutor prints is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finiteNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const TOL = 1e-6;
const close = (x: number, y: number, scale = 1): boolean =>
  Number.isFinite(x) && Number.isFinite(y) && Math.abs(x - y) <= TOL * Math.max(1, Math.abs(scale));

/** A point argument as { x, y } or [x, y], with finite coordinates. */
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

function numArg(args: Json, key: string, fallback: number, min = -Infinity, max = Infinity): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) {
    throw new Error(`argument "${key}" must be a finite number in [${min}, ${max}], got ${JSON.stringify(v)}`);
  }
  return n;
}

function intArg(args: Json, key: string, fallback: number): number {
  const n = numArg(args, key, fallback, 0, 1e6);
  if (!Number.isInteger(n)) throw new Error(`argument "${key}" must be an integer, got ${JSON.stringify(args[key])}`);
  return n;
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  return v;
}

/** A real core state rebuilt from optional corners, the angle at A and saved options. */
function readState(C: CoreType, args: Json, where: string): { s: State; g: Geometry; f: Facts } {
  if (!isPlain(args)) throw new Error(`${where} must be an object of corners and options`);
  const fresh = C.start();
  const A = pointArg(args, "A", fresh.A);
  const B = pointArg(args, "B", fresh.B);
  const angle = numArg(args, "angle", fresh.angle, 1e-6, C.HALF_PI - 1e-6);
  const s = C.start({ A, B, angle });
  s.C = pointArg(args, "C", s.C);
  if ((args.angle === undefined || args.angle === null) && args.C !== undefined && args.C !== null) {
    s.angle = C.computeAngle(s.A, s.B, s.C);
  }
  s.showNames = boolArg(args, "showNames", false);
  s.moves = intArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  if (!C.finite(s.C)) throw new Error(`${where}: these corners and angle leave no finite C; move them apart`);
  if (!Number.isFinite(s.angle)) throw new Error(`${where}: the angle at A is not finite`);
  const g = C.geometry(s);
  const f = C.facts(s);
  return { s, g, f };
}

/** The fields Track.state saves, echoed back rounded. */
function echo(s: State) {
  return {
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    angle: r6(s.angle), angleDeg: r6((s.angle * 180) / Math.PI),
    showNames: s.showNames, moves: s.moves, explored: s.explored,
  };
}

/** The strip count the core's Collect loop uses: (int)(|L7| / |L4|), capped. */
function stripInfo(C: CoreType, g: Geometry): { strips: number; raw: number | null } {
  if (g.noDraw || g.legsAreEqual) return { strips: 0, raw: null };
  const S2 = g.aIsGreater ? C.intersect(g.C, g.Bq, g.A, g.Bp) : C.intersect(g.C, g.Aq, g.B, g.Ap);
  const step = C.dist(S2, g.C);
  const across = g.aIsGreater ? C.dist(g.Cp, g.A) : C.dist(g.Cq, g.B);
  const ratio = across / step;
  return {
    strips: C.stripCount(across, step),
    raw: Number.isFinite(ratio) ? Math.trunc(ratio) : null,
  };
}

/** Which Collect branch the core takes, and the pieces' areas against the squares. */
function pieceReport(C: CoreType, g: Geometry, f: Facts) {
  const scale = Math.max(1, f.c * f.c);
  const strip = stripInfo(C, g);
  return {
    branch: g.legsAreEqual ? "CollectEqual" : g.aIsGreater ? "CollectAIsGreater" : "CollectBIsGreater",
    longerLeg: g.legsAreEqual ? null : g.aIsGreater ? "BC (a)" : "CA (b)",
    aIsGreater: g.aIsGreater, legsAreEqual: g.legsAreEqual,
    legGap: r6(Math.abs(f.a - f.b)),
    strips: strip.strips, uncappedStrips: strip.raw,
    stripsCapped: strip.raw !== null && strip.raw > C.MAX_STRIPS, maxStrips: C.MAX_STRIPS,
    pieces: f.pieces, colours: C.COLORS,
    pieceSum: r6(f.polySum), copySum: r6(f.transSum),
    coversLegSquares: close(f.polySum, f.legSquares, scale),
    fillsHypSquare: close(f.transSum, f.hypSquare, scale),
    copiesMatchPieces: close(f.polySum, f.transSum, scale),
  };
}

/** The triangle, its right angle and the two-square identity. */
function triangle(C: CoreType, s: State, f: Facts) {
  const scale = Math.max(1, f.c * f.c);
  const angleAtC = C.computeAngle(s.C, s.A, s.B);
  return {
    A: pt(s.A), B: pt(s.B), C: pt(s.C),
    a: r6(f.a), b: r6(f.b), c: r6(f.c),
    angleAtA: r6(s.angle), angleAtADeg: r6((s.angle * 180) / Math.PI),
    angleAtC: r6(angleAtC), angleAtCDeg: r6((angleAtC * 180) / Math.PI),
    rightDot: r6(f.rightDot), rightAtC: close(f.rightDot, 0, scale),
    legSquares: r6(f.legSquares), hypSquare: r6(f.hypSquare),
    residual: r6(f.legSquares - f.hypSquare), pythagorasHolds: close(f.legSquares, f.hypSquare, scale),
  };
}

/** What every action and position() says about one legal picture. */
function picture(C: CoreType, s: State, g: Geometry, f: Facts) {
  const cuts = [g.M, g.Mp, g.Mq, g.Ma, g.Mb];
  return {
    ...echo(s),
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: triangle(C, s, f),
    cuts: {
      M: pt(g.M), Mp: pt(g.Mp), Mq: pt(g.Mq), Ma: pt(g.Ma), Mb: pt(g.Mb),
      allFinite: cuts.every((q) => C.finite(q)),
    },
    result: C.result(s),
  };
}

const DISSECTION_NOTE =
  "The two leg squares are cut along the sides of the square on AB and into parallel strips, and each piece is translated into the square on AB. A translation keeps area, so the pieces' total is both a² + b² and c². The line through C parallel to AB closes the rectangle A-B-Ma-Mb, whose area is c·h = ab, twice the triangle's area. " +
  "The strip count is Java's (int)(|L7|/|L4|), so the last two pieces close the end; it is capped at 200 here because the applet could hang. CollectEqual is empty in the applet: when |a − b| < 0.5 no pieces are drawn, though the squares still satisfy the theorem.";
const DRAG_NOTE =
  "Dragging C snaps it onto the circumcircle of ABC, so the angle at C stays right (Thales' theorem), and remembers the new angle at A. Dragging A or B rebuilds C from that remembered angle. After any point drag the applet swaps A and B when the triangle has turned over, and every accepted move sets explored and result 'done'. Dragging the whole triangle is a different core move and is not part of this action.";

/** The position saved by the page (porting/live-fixtures/pyth-72-pww.json). */
const SAVED_ARGS =
  '{"A":{"x":136.33333333333334,"y":168.75},"B":{"x":266.66666666666663,"y":168.75},' +
  '"C":{"x":234.0833333333333,"y":112.31401118671413},' +
  '"angle":0.5235987755982988,"showNames":false,"moves":1,"explored":true}';

const handlePoint = (s: State, name: string): Pt => (name === "A" ? s.A : name === "B" ? s.B : s.C);

export function actions(): GameActions {
  return {
    dissection: {
      describe:
        "Rebuild the strip dissection of the two leg squares with the real core. Optional A, B and C are { x, y } or [x, y] on the 400 x 300 board (y downward); angle is the angle at A in radians, strictly between 0 and PI/2 (when only C is given, the angle is measured from it), and showNames, moves and explored are optional saved options. The action reports a, b, c, the Collect branch, the strip count against the 200 cap, the piece count, the area of the pieces and of their translated copies, and whether each sum matches a² + b² = c².",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        return {
          ...picture(C, s, g, f),
          pieces: pieceReport(C, g, f),
          note: DISSECTION_NOTE,
        };
      },
    },

    drag_vertex: {
      describe:
        "Drag one handle of the picture to a board point and let the core repair it as the page does. Optional A, B, C, angle, showNames, moves and explored build the starting picture; vertex is A, B or C (default C) and point is { x, y } or [x, y] (default: below the midpoint of AB for C, a small nudge for A or B). The action reports the requested point and where the handle landed, the picture before and after, whether A and B swapped, the remembered angle at A, and the pieces after the drag.",
      args: '{"vertex":"C","point":{"x":250,"y":140}}',
      run: (args) => {
        const C = core();
        const { s, g, f } = readState(C, args, "argument");
        const vertex = String(args["vertex"] ?? "C").toUpperCase();
        if (!C.HANDLES.includes(vertex)) {
          throw new Error(`argument "vertex" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(args["vertex"])}`);
        }
        const fallback = vertex === "C"
          ? { x: (s.A.x + s.B.x) / 2, y: Math.max(s.A.y, s.B.y) + 40 }
          : { x: handlePoint(s, vertex).x + 15, y: handlePoint(s, vertex).y - 10 };
        const target = pointArg(args, "point", fallback);
        const moved = C.move(s, { type: "point", name: vertex, point: target });
        if (!moved) throw new Error("drag_vertex: the core refused that drag");
        const g2 = C.geometry(moved);
        const f2 = C.facts(moved);
        const swapped = moved.A.x === s.B.x && moved.A.y === s.B.y &&
          moved.B.x === s.A.x && moved.B.y === s.A.y;
        return {
          dragged: vertex, requested: pt(target), landed: pt(handlePoint(moved, vertex)),
          before: picture(C, s, g, f),
          after: picture(C, moved, g2, f2),
          afterPieces: pieceReport(C, g2, f2),
          swapped, angleRemembered: r6(moved.angle),
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported pyth-72-pww state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved pyth-72-pww position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved pyth-72-pww position: ${why}`);
  };
  const corner = (key: string): Pt => {
    const v = state[key];
    if (!isPlain(v)) return bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    const x = v["x"];
    const y = v["y"];
    if (!finiteNumber(x) || !finiteNumber(y)) {
      return bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    return { x, y };
  };
  const A = corner("A"), B = corner("B"), Cp = corner("C");
  const angle = state["angle"];
  if (!finiteNumber(angle) || angle <= 0 || angle >= C.HALF_PI) {
    return bad(`"angle" must be a finite angle at A between 0 and PI/2 radians, got ${JSON.stringify(angle)}`);
  }
  const showNames = state["showNames"];
  if (typeof showNames !== "boolean") return bad(`"showNames" must be true or false, got ${JSON.stringify(showNames)}`);
  const moves = state["moves"];
  if (!finiteNumber(moves) || !Number.isInteger(moves) || moves < 0) {
    return bad(`"moves" must be a non-negative integer, got ${JSON.stringify(moves)}`);
  }
  const explored = state["explored"];
  if (typeof explored !== "boolean") return bad(`"explored" must be true or false, got ${JSON.stringify(explored)}`);
  const s: State = { A, B, C: Cp, angle, showNames, moves, explored };
  const g = C.geometry(s);
  const f = C.facts(s);
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state.
    ...echo(s),
    result: C.result(s),
    // An illustration has no win or loss, so there is nothing to finish.
    finished: null,
    // What the core says about the same picture.
    reading: {
      ...picture(C, s, g, f),
      pieces: pieceReport(C, g, f),
      note:
        "Track.state saves the three corners, the remembered angle at A, the names switch, the move count and the explored flag. " +
        "The core rebuilds the squares, the cut points and the strip pieces, and measures both fillings. " +
        "A picture to explore, with no win or loss: result is 'done' once it has been explored, and finished is null. " +
        `${DISSECTION_NOTE}`,
    },
  };
}
