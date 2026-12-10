/*
 * run_game_logic actions and saved-position reader for Two Ellipses Three
 * Squares, Bogomolny's sangaku applet TwoEllipsesThreeSquares.
 *
 * The real core is two-ellipses-three-squares/two-ellipses-three-squares-core.js
 * (global TwoEllipsesThreeSquaresCore), copied into src/generated/cores/ at
 * build time; every number below is measured by it. Coordinates are board
 * units of the page's fixed 520 x 400 board, with y down. See _shared.ts for
 * the module shape.
 *
 * Two congruent ellipses sit side by side on a common bottom tangent line,
 * with two blocks of width t on that line and a third centred on top of them.
 * Point B, the top right corner of the ellipses' bounding box, slides on one
 * vertical line; its height sets m = (Oy - By) / A, which stretches the
 * ellipses (height m*A) and the blocks (height tm, where tm = m*t). The four
 * outer/top block corners lie on the ellipses at every m: in semi-axis units
 * their offsets are (3/5, 4/5) and (4/5, 3/5) -- a 3-4-5 triangle.
 *
 * Two positions are special. At m = 1 the blocks are squares and the ellipses
 * are twice as tall as wide, which in the problem's letters (vertical
 * semi-axis a, horizontal semi-axis b, block width t) is the claim a = 2b and
 * t = a/5. At m = 1/2 the ellipses have been squeezed into circles and the
 * five dashed proof segments appear. This is an illustration, so there is no
 * win or loss.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };
type State = { B: Pt; moves: number; explored: boolean };
type Layout = {
  width: number; height: number; a: number; b: number; t: number;
  ox: number; oy: number; bx: number; byStart: number;
};
type Geom = {
  layout: Layout;
  m: number; tm: number; halfT: number;
  B: Pt; O: Pt;
  leftEllipse: Rect; rightEllipse: Rect;
  leftCentre: Pt; rightCentre: Pt; contact: Pt;
  lower: Rect; lowerLeft: Rect; lowerRight: Rect; upper: Rect;
  corners: Pt[];
  cornerValues: number[];
  semiX: number; semiY: number;
  problemA: number; problemB: number; tWidth: number;
  axisRatio: number;
  squaresHighlight: boolean; circlesHighlight: boolean;
  proofSegments: Array<[Pt, Pt]>;
};
type Core = {
  WIDTH: number; HEIGHT: number;
  MIN_BY: number; MAX_BY: number;
  LAYOUT: Layout;
  OX: number; OY: number; BX: number; BY_START: number;
  start(options?: { B?: Pt; by?: number; m?: number }): State;
  clampHandle(q: Pt): Pt;
  setHandle(state: State, name: string, point: Pt): State;
  withM(state: State, m: number): State;
  build(layout: Layout, by: number): Geom;
  compute(state: State): Geom;
  status(state: State, g: Geom): string;
  result(state: State): string | null;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TwoEllipsesThreeSquaresCore: Core }>)[
    "two-ellipses-three-squares"
  ].TwoEllipsesThreeSquaresCore;

const NO_GAME = "This is a demo, so there is nothing to win or lose; the tracker records it once explored.";
const TOL = 1e-9;
const SAVED_FIELDS = [
  "B", "m", "tm", "leftEllipse", "rightEllipse", "lower", "upper", "squares", "circles",
] as const;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r = (v: number): number => Number(v.toFixed(9));
const pt = (p: Pt): Pt => ({ x: r(p.x), y: r(p.y) });
const rect = (x: Rect): Rect => ({ x: r(x.x), y: r(x.y), w: r(x.w), h: r(x.h) });

function finiteNumber(raw: unknown, label: string): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function readPoint(raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return { x: finiteNumber(raw[0], label), y: finiteNumber(raw[1], label) };
  }
  if (isPlain(raw)) {
    for (const k of Object.keys(raw)) {
      if (k !== "x" && k !== "y") throw new Error(`${label} has an unknown field "${k}"`);
    }
    return { x: finiteNumber(raw.x, label), y: finiteNumber(raw.y, label) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
}

function readRect(raw: unknown, label: string): Rect {
  if (!isPlain(raw)) throw new Error(`${label} must be an object { x, y, w, h }`);
  for (const k of Object.keys(raw)) {
    if (!["x", "y", "w", "h"].includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  }
  for (const k of ["x", "y", "w", "h"]) {
    if (!(k in raw)) throw new Error(`${label} is missing "${k}"`);
  }
  return {
    x: finiteNumber(raw.x, label),
    y: finiteNumber(raw.y, label),
    w: finiteNumber(raw.w, label),
    h: finiteNumber(raw.h, label),
  };
}

function noUnknownArgs(args: Json, allowed: readonly string[], what: string): void {
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`${what} has an unknown argument "${k}"`);
  }
}

type Reading = ReturnType<typeof reading>;

/** One compute() call, shaped for the model. */
function reading(C: Core, state: State) {
  const g = C.compute(state);
  const centres = [g.leftCentre, g.rightCentre, g.leftCentre, g.rightCentre];
  const cornersOnEllipses = g.cornerValues.every((v) => Math.abs(v - 1) <= 1e-9);
  return {
    board: { width: C.WIDTH, height: C.HEIGHT, ox: C.OX, oy: C.OY, bx: C.BX },
    B: pt(g.B),
    m: r(g.m),
    tm: r(g.tm),
    blockWidth: r(g.tWidth),
    blockHeight: r(g.tm),
    squares: g.squaresHighlight,
    circles: g.circlesHighlight,
    squaresHighlight: g.squaresHighlight,
    circlesHighlight: g.circlesHighlight,
    // Exact, unlike the page's highlights, which fill within 0.01 of m = 1 or 1/2.
    blocksAreSquares: Math.abs(g.tm - g.tWidth) <= TOL,
    ellipsesAreCircles: Math.abs(g.semiX - g.semiY) <= TOL,
    semiAxes: { horizontal: r(g.semiX), vertical: r(g.semiY) },
    problemLetters: { a: r(g.problemA), b: r(g.problemB), t: r(g.tWidth) },
    ratios: {
      aOverB: r(g.axisRatio),
      tOverA: r(g.tWidth / g.problemA),
      tOverB: r(g.tWidth / g.problemB),
    },
    ellipses: { left: rect(g.leftEllipse), right: rect(g.rightEllipse) },
    blocks: { lower: rect(g.lower), upper: rect(g.upper) },
    centres: { left: pt(g.leftCentre), right: pt(g.rightCentre), contact: pt(g.contact) },
    corners: g.corners.map(pt),
    cornerValues: g.cornerValues.map(r),
    cornersOnEllipses,
    normalizedCornerOffsets: g.corners.map((p, i) => ({
      dxOverSemiAxisHorizontal: r((p.x - centres[i].x) / g.semiX),
      dyOverSemiAxisVertical: r((p.y - centres[i].y) / g.semiY),
      ellipseValue: r(g.cornerValues[i]),
    })),
    proofSegments: g.proofSegments.map(([p, q]) => ({ from: pt(p), to: pt(q) })),
    proofSegmentCount: g.proofSegments.length,
    statusText: C.status(state, g),
  };
}

function claimFrom(a: number, b: number, t: number) {
  const aEquals2b = Math.abs(a - 2 * b) <= TOL;
  const tEqualsAOver5 = Math.abs(t - a / 5) <= TOL;
  return { a, b, t, aEquals2b, tEqualsAOver5, holds: aEquals2b && tEqualsAOver5 };
}

function claimOf(rd: Reading) {
  return claimFrom(rd.problemLetters.a, rd.problemLetters.b, rd.problemLetters.t);
}

function noteFor(rd: Reading): string {
  const where = rd.blocksAreSquares && rd.ellipsesAreCircles === false
    ? "At m = 1 the blocks really are squares, a = 2b and t = a/5 in the problem's letters. "
    : rd.ellipsesAreCircles
      ? "At m = 1/2 the ellipses really are circles (the squeezed proof picture, with its dashed segments); the problem's a and b are both the circle radius here, so a = 2b is a claim about the m = 1 picture, not this one. "
      : "";
  return (
    where +
    `The four block corners stay on the ellipses (cornersOnEllipses=${rd.cornersOnEllipses}): ` +
    "their offsets from the centres, in semi-axis units, are (3/5, 4/5) for the lower corners and " +
    `(4/5, 3/5) for the upper ones, and (3/5)^2 + (4/5)^2 = 1. The page fills the blocks near ` +
    "m = 1 and the ellipses near m = 1/2, but blocksAreSquares/ellipsesAreCircles here are exact. " +
    NO_GAME
  );
}

type PictureRequest = {
  state: State;
  requested: { kind: "m" | "by" | "B" | "opening"; value: number | Pt };
  requestedPoint: Pt;
};

/**
 * Start at the page's opening picture (m = 1) and place B by exactly one of
 * m, by (B's y in board units) or B itself, as the page's buttons and drags do.
 * The core clamps B to its vertical line and inside the board.
 */
function stateFromPictureArgs(C: Core, args: Json): PictureRequest {
  if (!isPlain(args)) throw new Error("arguments must be an object with one of m, by or B");
  noUnknownArgs(args, ["m", "by", "B"], "picture_at_m arguments");
  const present = (["m", "by", "B"] as const).filter((k) => k in args);
  if (present.length > 1) throw new Error('pass only one of "m", "by" or "B", not several');
  if (present[0] === "m") {
    const m = finiteNumber(args.m, 'argument "m"');
    return {
      state: C.withM(C.start(), m),
      requested: { kind: "m", value: m },
      requestedPoint: { x: C.BX, y: C.OY - m * C.LAYOUT.a },
    };
  }
  if (present[0] === "by") {
    const by = finiteNumber(args.by, 'argument "by"');
    return {
      state: C.setHandle(C.start(), "B", { x: C.BX, y: by }),
      requested: { kind: "by", value: by },
      requestedPoint: { x: C.BX, y: by },
    };
  }
  if (present[0] === "B") {
    const point = readPoint(args.B, 'argument "B"');
    return {
      state: C.setHandle(C.start(), "B", point),
      requested: { kind: "B", value: point },
      requestedPoint: point,
    };
  }
  return {
    state: C.start(),
    requested: { kind: "opening", value: 1 },
    requestedPoint: { x: C.BX, y: C.BY_START },
  };
}

function clampedTo(requested: Pt, rd: Reading): boolean {
  return Math.abs(requested.x - rd.B.x) > TOL || Math.abs(requested.y - rd.B.y) > TOL;
}

export function actions(): GameActions {
  return {
    picture_at_m: {
      describe:
        "Place point B on the page's 520 x 400 board (y down) by one number m (omit all arguments for the opening m = 1 picture; alternatively pass by, B's y, or B as [x, y] / { x, y } -- B is clamped to its vertical line x = 430 and inside the board, as a drag is), using the real core's withM/setHandle. It reports the effective m and tm, the ellipses, blocks, centres and four corners with their values on the ellipse equations, the problem letters a, b, t and ratios a/b, t/a, t/b, and whether the blocks are exactly squares or the ellipses exactly circles. The page's cyan highlights trigger within 0.01 of m = 1 (squares) or m = 1/2 (circles); the exact flags here do not.",
      args: '{"m": 1}',
      run: (args) => {
        const C = core();
        const { state, requested, requestedPoint } = stateFromPictureArgs(C, args);
        const rd = reading(C, state);
        return {
          ...rd,
          requested,
          clamped: clampedTo(requestedPoint, rd),
          note: noteFor(rd),
        };
      },
    },

    special_positions: {
      describe:
        "Compare the three positions the page is about, with the real core and no arguments: m = 1 (blocks are squares, ellipses twice as tall as wide), m = 3/4 (rectangles, neither), and m = 1/2 (ellipses are circles, with the five dashed squeeze-proof segments). It checks the sangaku claim a = 2b and t = a/5 in the problem's letters at m = 1, and that the block corners lie on the ellipses at all three positions.",
      args: "{}",
      run: (args) => {
        if (!isPlain(args ?? {})) throw new Error("arguments must be an object with no fields");
        noUnknownArgs(args ?? {}, [], "special_positions arguments");
        const C = core();
        const at = (m: number) => reading(C, C.withM(C.start(), m));
        const squaresPosition = at(1);
        const betweenPosition = at(0.75);
        const circlesPosition = at(0.5);
        const claim = claimOf(squaresPosition);
        return {
          squaresPosition,
          betweenPosition,
          circlesPosition,
          claim,
          cornersOnEllipsesAtAllThree:
            squaresPosition.cornersOnEllipses &&
            betweenPosition.cornersOnEllipses &&
            circlesPosition.cornersOnEllipses,
          note:
            `At m = 1 the core gives a = ${claim.a}, b = ${claim.b}, t = ${claim.t}, so a = 2b is ${claim.aEquals2b} ` +
            `and t = a/5 is ${claim.tEqualsAOver5}. Squeezing to m = 1/2 turns the ellipses into circles of radius ` +
            `${circlesPosition.problemLetters.b} and the blocks into rectangles, exposing the dashed proof segments; ` +
            "between the two, at m = 3/4, neither special feature holds, yet the corners never leave the ellipses. " +
            NO_GAME,
        };
      },
    },

    scan_m: {
      describe:
        "Scan several m values at once (\"ms\": a non-empty array of at most 20 finite numbers), placing B with the core's withM for each and reporting the effective m and tm after the core clamps B inside the board, the axis ratio a/b and t/a, the exact squares/circles flags and page highlights, and each corner's ellipse value and normalised offset from its centre. The offsets stay (3/5, 4/5) and (4/5, 3/5) at every m, which is why dragging B never takes a corner off its ellipse.",
      args: '{"ms": [1, 0.75, 0.5]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error('arguments must be an object with "ms"');
        noUnknownArgs(args, ["ms"], "scan_m arguments");
        if (!("ms" in args)) throw new Error('missing required argument "ms"');
        if (!Array.isArray(args.ms) || args.ms.length === 0 || args.ms.length > 20) {
          throw new Error('argument "ms" must be a non-empty array of at most 20 numbers');
        }
        const C = core();
        const rows = args.ms.map((raw, i) => {
          const requestedM = finiteNumber(raw, `argument "ms"[${i}]`);
          const rd = reading(C, C.withM(C.start(), requestedM));
          return {
            requestedM,
            m: rd.m,
            tm: rd.tm,
            clamped: clampedTo({ x: C.BX, y: C.OY - requestedM * C.LAYOUT.a }, rd),
            aOverB: rd.ratios.aOverB,
            tOverA: rd.ratios.tOverA,
            blocksAreSquares: rd.blocksAreSquares,
            ellipsesAreCircles: rd.ellipsesAreCircles,
            squaresHighlight: rd.squaresHighlight,
            circlesHighlight: rd.circlesHighlight,
            cornersOnEllipses: rd.cornersOnEllipses,
            cornerValues: rd.cornerValues,
            normalizedCornerOffsets: rd.normalizedCornerOffsets.map(
              (o) => [o.dxOverSemiAxisHorizontal, o.dyOverSemiAxisVertical] as [number, number],
            ),
            proofSegmentCount: rd.proofSegmentCount,
          };
        });
        return {
          rows,
          cornersOnEllipsesAtEveryM: rows.every((x) => x.cornersOnEllipses),
          note:
            "At every m the lower corners sit at (3/5, 4/5) of the semi-axes from their centres and the upper " +
            "corners at (4/5, 3/5) (signs aside), so each ellipse value is (3/5)^2 + (4/5)^2 = 1. Only m = 1 makes " +
            "the blocks squares (a = 2b, t = a/5) and only m = 1/2 makes the ellipses circles. " +
            NO_GAME,
        };
      },
    },
  };
}

function rectMatches(saved: Rect, got: Rect): boolean {
  return (
    Math.abs(saved.x - got.x) <= 1e-6 &&
    Math.abs(saved.y - got.y) <= 1e-6 &&
    Math.abs(saved.w - got.w) <= 1e-6 &&
    Math.abs(saved.h - got.h) <= 1e-6
  );
}

/**
 * Echo the saved fields, then rebuild B with the core and re-measure the
 * picture. The page saves B plus the derived m, tm, ellipse and block
 * rectangles and the two highlight flags; the core needs only B, and the
 * saved derived fields are checked against what it rebuilds.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Ellipses Three Squares state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error("saved Two Ellipses Three Squares position must be an object with B and the derived fields the page saves");
  }
  for (const k of Object.keys(state)) {
    if (!(SAVED_FIELDS as readonly string[]).includes(k)) {
      throw new Error(
        `saved Two Ellipses Three Squares position has an unknown field "${k}" ` +
        `(state version 1 saves ${SAVED_FIELDS.join(", ")})`,
      );
    }
  }
  if (!("B" in state)) {
    throw new Error('saved Two Ellipses Three Squares position is missing "B"');
  }

  const savedB = readPoint(state.B, "saved B");
  const savedM = "m" in state ? finiteNumber(state.m, "saved m") : null;
  const savedTm = "tm" in state ? finiteNumber(state.tm, "saved tm") : null;
  const savedSquares = "squares" in state ? state.squares : null;
  if (savedSquares !== null && typeof savedSquares !== "boolean") {
    throw new Error(`saved squares must be true or false, got ${JSON.stringify(state.squares)}`);
  }
  const savedCircles = "circles" in state ? state.circles : null;
  if (savedCircles !== null && typeof savedCircles !== "boolean") {
    throw new Error(`saved circles must be true or false, got ${JSON.stringify(state.circles)}`);
  }
  const savedRects = {
    leftEllipse: "leftEllipse" in state ? readRect(state.leftEllipse, "saved leftEllipse") : null,
    rightEllipse: "rightEllipse" in state ? readRect(state.rightEllipse, "saved rightEllipse") : null,
    lower: "lower" in state ? readRect(state.lower, "saved lower") : null,
    upper: "upper" in state ? readRect(state.upper, "saved upper") : null,
  };

  const C = core();
  const coreState = C.start({ B: savedB });
  const rd = reading(C, coreState);
  const claim = claimOf(rd);

  const checks: boolean[] = [
    Math.abs(savedB.x - rd.B.x) <= TOL && Math.abs(savedB.y - rd.B.y) <= TOL,
  ];
  if (savedM !== null) checks.push(Math.abs(savedM - rd.m) <= 1e-6);
  if (savedTm !== null) checks.push(Math.abs(savedTm - rd.tm) <= 1e-6);
  if (savedSquares !== null) checks.push(savedSquares === rd.squaresHighlight);
  if (savedCircles !== null) checks.push(savedCircles === rd.circlesHighlight);
  if (savedRects.leftEllipse) checks.push(rectMatches(savedRects.leftEllipse, rd.ellipses.left));
  if (savedRects.rightEllipse) checks.push(rectMatches(savedRects.rightEllipse, rd.ellipses.right));
  if (savedRects.lower) checks.push(rectMatches(savedRects.lower, rd.blocks.lower));
  if (savedRects.upper) checks.push(rectMatches(savedRects.upper, rd.blocks.upper));

  return {
    ...state,
    stateVersion,
    kind: "demo",
    saved: {
      B: pt(savedB),
      ...(savedM !== null ? { m: savedM } : {}),
      ...(savedTm !== null ? { tm: savedTm } : {}),
      ...(savedRects.leftEllipse ? { leftEllipse: savedRects.leftEllipse } : {}),
      ...(savedRects.rightEllipse ? { rightEllipse: savedRects.rightEllipse } : {}),
      ...(savedRects.lower ? { lower: savedRects.lower } : {}),
      ...(savedRects.upper ? { upper: savedRects.upper } : {}),
      ...(savedSquares !== null ? { squares: savedSquares } : {}),
      ...(savedCircles !== null ? { circles: savedCircles } : {}),
    },
    savedMatchesCore: checks.every(Boolean),
    clamped: Math.abs(savedB.x - rd.B.x) > TOL || Math.abs(savedB.y - rd.B.y) > TOL,
    ...rd,
    claim,
    note:
      "Track.state saved B and the page's derived m, tm, ellipse and block rectangles and highlight flags; " +
      "the core rebuilds the whole picture from B alone (x fixed at 430, y clamped inside the board). " +
      `Here m = ${rd.m} (tm = ${rd.tm}): the blocks are squares exactly=${rd.blocksAreSquares}, the ellipses are ` +
      `circles exactly=${rd.ellipsesAreCircles}, a/b = ${rd.ratios.aOverB} and t/a = ${rd.ratios.tOverA} in the ` +
      `problem's letters, and cornersOnEllipses=${rd.cornersOnEllipses}. ` +
      noteFor(rd),
  };
}
