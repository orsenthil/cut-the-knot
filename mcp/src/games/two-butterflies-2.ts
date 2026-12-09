/*
 * run_game_logic actions and saved-position reader for Two Butterflies 2.
 *
 * The real core is two-butterflies-2/two-butterflies-2-core.js, copied into
 * src/generated/cores/ at build time. A blue butterfly (vertices P0..P3, in
 * the self-crossing side order 0-1, 1-3, 3-2, 2-0) is inscribed in a blue
 * circle and a red one (Q0..Q3) in a red circle, and both circles pass
 * through the same two points A and B. Every side meets the line AB in a
 * dot: four blue dots and four red dots. Nathan Bowler's observation behind
 * the page is that the butterflies need not share a circle: if the first
 * three corresponding dots coincide, the fourth does too, and either
 * butterfly can be rebuilt through any four points of the line AB (a
 * porism). The core's partnerPoints() walks from dot to dot to build that
 * partner, keeping Q0 and taking each next red vertex where the line
 * through the previous vertex and the next blue dot meets the red circle
 * again.
 *
 * One quirk is kept deliberately: the applet's Finished() signal (the
 * core's `finished`, and `result` saying "done") fires as soon as the first
 * three blue dots each sit within MATCH_TOL (1.3 board units) of a
 * *different* red dot, in any order, and never checks the fourth dot. The
 * theorem proper needs the three matches in the order of the sides, which
 * the core reports separately as `firstThreeMatch`. This is a demo with no
 * win or loss; "done" is the applet's full-eyes signal. Coordinates are
 * board units of the page's 400 x 300 SVG, with y down. See _shared.ts for
 * the module shape and docs/contracts.md section 4 for positions.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circ = { x: number; y: number; r: number };
type State = {
  width: number;
  height: number;
  seed: number;
  A: Pt;
  B: Pt;
  BP: Pt;
  BQ: Pt;
  P: Pt[];
  Q: Pt[];
  circleP: Circ;
  circleQ: Circ;
};
type Measurements = {
  dotsP: (Pt | null)[];
  dotsQ: (Pt | null)[];
  gaps: number[];
  defined: boolean;
  matched: number;
  finished: boolean;
};
type Claims = {
  defined: boolean;
  throughAB: boolean;
  inscribed: boolean;
  gaps: number[];
  matched: number;
  finished: boolean;
  firstThreeMatch: boolean;
  fourthGap: number;
};
type Core = {
  MATCH_TOL: number;
  SIDES: [number, number][];
  start(options?: { width?: number; height?: number; seed?: number }): State;
  withPoint(s: State, name: string, p: Pt): State;
  measurements(s: State): Measurements;
  claims(s: State): Claims;
  partnerPoints(s: State): Pt[] | null;
  withPartner(s: State): State;
  partnerGap(s: State): number;
  pointOnCircle(circle: Circ, angle: number): Pt;
  result(s: State): string | null;
};

const core = (): Core =>
  cores["two-butterflies-2"].TwoButterflies2Core as unknown as Core;

const round = (v: number): number => (Number.isFinite(v) ? Number(v.toFixed(6)) : NaN);
/** JSON cannot carry NaN/Infinity: an undefined dot or gap is reported as null. */
const safe = (v: number): number | null => (Number.isFinite(v) ? round(v) : null);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const circ = (c: Circ): Circ => ({ x: round(c.x), y: round(c.y), r: round(c.r) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const HANDLES = ["A", "B", "BP", "BQ", "P0", "P1", "P2", "P3", "Q0", "Q1", "Q2", "Q3"] as const;

const THEOREM_NOTE =
  "Bowler's observation: the two butterflies need not live on the same circle, as long as both circles pass through A and B. " +
  "If the blue and red dots agree on the first three sides, in the order of the sides, they agree on the fourth too, and a " +
  "butterfly can be rebuilt through any four points of the line AB — a porism, so one possible match means infinitely many.";
const QUIRK_NOTE =
  "The applet's own signal is looser: `finished` (and result \"done\", the full eyes and orange dots) fires when the first three " +
  "blue dots each lie within 1.3 units of a different red dot, in any order, without checking the fourth dot. The theorem proper " +
  "is the corresponding-order test, reported here as firstThreeMatch with the fourth gap measured separately. This is a demo, so " +
  "\"done\" is not a win or a loss.";

/** One finite number: a finite number (or numeric string), never null/boolean/object. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${label} needs a finite number, got ${JSON.stringify(raw)}`);
  return n;
}

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number;
  let y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label);
    y = coord(raw[1], label);
  } else if (isPlain(raw)) {
    x = coord(raw.x, label);
    y = coord(raw.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** A required point of a saved position, with a clear error when it is malformed. */
function savedPoint(raw: unknown, label: string): Pt {
  if (raw === undefined || raw === null) {
    throw new Error(`saved Two Butterflies 2 position is missing ${label}`);
  }
  try {
    return readPoint(raw, `saved ${label}`);
  } catch (err) {
    throw new Error(`saved Two Butterflies 2 position has a malformed ${label}: ${(err as Error).message}`);
  }
}

function readPositive(raw: unknown, label: string, fallback: number): number {
  if (raw === undefined || raw === null) return fallback;
  const n = coord(raw, label);
  if (n <= 0) throw new Error(`${label} must be positive, got ${JSON.stringify(raw)}`);
  return n;
}

function readSeed(raw: unknown): number {
  if (raw === undefined || raw === null) return 7653;
  const n = coord(raw, 'argument "seed"');
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`argument "seed" must be a non-negative integer, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/**
 * Start from the core's opening picture (seed 7653 on the 400 x 300 board,
 * as the page does) and apply any handles that are given, in the page's
 * drag order: A and B rebuild both circles, BP/BQ rebuild only their own
 * circle, and rim points P0..P3 / Q0..Q3 slide along their circle. All of
 * that is the core's own withPoint().
 */
function buildState(C: Core, args: Json): { s: State; width: number; height: number; seed: number } {
  if (!isPlain(args)) throw new Error("arguments must be an object with optional seed, width, height and handle points");
  const width = readPositive(args.width, 'argument "width"', 400);
  const height = readPositive(args.height, 'argument "height"', 300);
  if (Math.trunc(Math.min(width, height) / 3) < 1) {
    throw new Error(`width and height are too small for a circle on the board, got ${width} x ${height}`);
  }
  const seed = readSeed(args.seed);
  let s = C.start({ width, height, seed });
  for (const name of HANDLES) {
    const v = args[name];
    if (v !== undefined && v !== null) s = C.withPoint(s, name, readPoint(v, `argument "${name}"`));
  }
  return { s, width, height, seed };
}

/** The core's measurements and claim checks for one picture, as plain JSON. */
function reading(C: Core, s: State) {
  const m = C.measurements(s);
  const cl = C.claims(s);
  return {
    defined: cl.defined,
    throughAB: cl.throughAB,
    inscribed: cl.inscribed,
    circles: { blue: circ(s.circleP), red: circ(s.circleQ) },
    points: {
      A: pt(s.A),
      B: pt(s.B),
      BP: pt(s.BP),
      BQ: pt(s.BQ),
      P: s.P.map(pt),
      Q: s.Q.map(pt),
    },
    sideOrder: C.SIDES.map(([i, j]) => [i, j]),
    pairs: C.SIDES.map(([i, j], k) => ({
      side: k + 1,
      vertices: [i, j],
      blueDot: pt(m.dotsP[k]),
      redDot: pt(m.dotsQ[k]),
      gap: safe(m.gaps[k]),
      matchesInOrder: Number.isFinite(m.gaps[k]) && m.gaps[k] < C.MATCH_TOL,
    })),
    gaps: m.gaps.map(safe),
    matchedInOrder: cl.matched,
    matchThreshold: C.MATCH_TOL,
    finished: m.finished,
    firstThreeMatch: cl.firstThreeMatch,
    fourthGap: safe(cl.fourthGap),
    partnerFourthGap: safe(C.partnerGap(s)),
    result: C.result(s),
  };
}

type Reading = ReturnType<typeof reading>;

function measureNote(r: Reading): string {
  const gaps = r.gaps.map((g) => (g === null ? "undefined" : String(g))).join(", ");
  const head = r.defined
    ? `In the order of the sides the blue-to-red dot gaps are ${gaps} units on the 400 x 300 board, with ${r.matchedInOrder} of the 4 corresponding pairs within ${r.matchThreshold}. `
    : "Here a side is (nearly) parallel to the line AB, so the core leaves at least one dot undefined and no gap is claimed for it; move a blue or red point a little. ";
  return (
    head +
    `Both circles pass through A and B: ${r.throughAB}; all eight corners are inscribed: ${r.inscribed}. ` +
    THEOREM_NOTE +
    " " +
    QUIRK_NOTE
  );
}

/* The fixture's position: the opening picture with A dragged two units right. */
const OPENING_DRAG =
  '{"seed":7653,"A":[164.87707587941725,242.85412486657475]}';

export function actions(): GameActions {
  return {
    measure_dots: {
      describe:
        "From the opening picture (optional seed, default 7653, and width/height, default 400 x 300), optionally drag handles A, B, BP, BQ, P0-P3 or Q0-Q3 to [x, y] or { x, y} targets exactly as the page drags them, then use the real core to find where each butterfly's four sides (in the order 0-1, 1-3, 3-2, 2-0) meet the line AB. Reports the blue and red dot of every side, the gap between corresponding dots in side order, how many pairs match in order within 1.3 units, whether both circles pass through A and B and the corners are inscribed, the applet's looser finished signal, and the fourth dot's gap. A side treated as parallel to AB leaves its dots and gap null.",
      args: OPENING_DRAG,
      run: (args) => {
        const C = core();
        const { s, width, height, seed } = buildState(C, args);
        const r = reading(C, s);
        return {
          options: { width, height, seed },
          ...r,
          note: measureNote(r),
        };
      },
    },

    match_red_butterfly: {
      describe:
        "Build the red butterfly that runs through the blue dots, exactly as the page's 'Match the red butterfly' button does: keep the red corner Q0, then take each next red vertex where the line through the previous vertex and the next blue dot meets the red circle again. Reports the new red corners, the dot gaps before and after, and the fourth dot's gap after matching — the theorem says it closes, even though the butterflies live on different circles that only share A and B. Arguments are as in measure_dots; starting from a picture whose dots are undefined is refused.",
      args: OPENING_DRAG,
      run: (args) => {
        const C = core();
        const { s, width, height, seed } = buildState(C, args);
        const partner = C.partnerPoints(s);
        if (!partner) {
          throw new Error(
            "the red butterfly cannot be built through the blue dots from this picture: a side is parallel to the line AB " +
              "or a step of the chain is degenerate. Drag a blue or red point a little (see measure_dots) and try again.",
          );
        }
        const before = reading(C, s);
        const after = reading(C, C.withPartner(s));
        return {
          options: { width, height, seed },
          keptQ0: pt(s.Q[0]),
          partnerQ: partner.map(pt),
          before: {
            gaps: before.gaps,
            matchedInOrder: before.matchedInOrder,
            firstThreeMatch: before.firstThreeMatch,
            fourthGap: before.fourthGap,
            finished: before.finished,
            result: before.result,
          },
          after: {
            gaps: after.gaps,
            matchedInOrder: after.matchedInOrder,
            firstThreeMatch: after.firstThreeMatch,
            fourthGap: after.fourthGap,
            finished: after.finished,
            result: after.result,
            defined: after.defined,
            throughAB: after.throughAB,
            inscribed: after.inscribed,
          },
          partnerFourthGap: before.partnerFourthGap,
          note:
            `Matching the red butterfly through the first three blue dots from the kept Q0 closes the fourth gap to ` +
            `${after.fourthGap}: the gaps go from [${before.gaps.join(", ")}] to [${after.gaps.join(", ")}]. ` +
            THEOREM_NOTE +
            " " +
            QUIRK_NOTE,
        };
      },
    },

    porism_starts: {
      describe:
        "Test the porism behind the theorem: hold the blue dots and the red circle fixed and, from each of `starts` equally spaced starting corners Q0 on the red circle (1 to 72, default 24; `startAngle` in radians, default 0.31), build the red butterfly through the blue dots with the core and measure the fourth dot's gap. Reports every starting point, its fourth gap, and how many close to within 1e-6 — a whole circle of starting points closing is the infinitude the page calls a porism, not a one-off coincidence. Arguments for the picture are as in measure_dots.",
      args: '{"seed":7653,"A":[164.87707587941725,242.85412486657475],"starts":24}',
      run: (args) => {
        const C = core();
        const { s, width, height, seed } = buildState(C, args);
        const startsRaw = args.starts === undefined || args.starts === null ? 24 : coord(args.starts, 'argument "starts"');
        if (!Number.isInteger(startsRaw) || startsRaw < 1 || startsRaw > 72) {
          throw new Error(`argument "starts" must be an integer from 1 to 72, got ${JSON.stringify(args.starts)}`);
        }
        const startAngle =
          args.startAngle === undefined || args.startAngle === null
            ? 0.31
            : coord(args.startAngle, 'argument "startAngle"');
        const base = reading(C, s);
        if (!base.defined) {
          throw new Error(
            "the blue dots are not all defined here (a side is parallel to the line AB), so no butterfly can be built " +
              "through them; drag a blue or red point a little and try again.",
          );
        }
        const rows = Array.from({ length: startsRaw }, (_, k) => {
          const angle = startAngle + (k * 2 * Math.PI) / startsRaw;
          const startPt = C.pointOnCircle(s.circleQ, angle);
          const variant: State = { ...s, Q: [startPt, ...s.Q.slice(1)] };
          const gap = C.partnerGap(variant);
          return {
            startIndex: k,
            angleRadians: round(angle),
            startPoint: pt(startPt),
            fourthGap: safe(gap),
            closes: Number.isFinite(gap) && gap < 1e-6,
          };
        });
        const closedCount = rows.filter((row) => row.closes).length;
        return {
          options: { width, height, seed },
          starts: startsRaw,
          startAngle: round(startAngle),
          closeTolerance: 1e-6,
          closedCount,
          throughAB: base.throughAB,
          inscribed: base.inscribed,
          blueDotGapsHeldFixed: base.gaps,
          rows,
          note:
            `From ${closedCount} of the ${startsRaw} starting corners on the red circle, the chain through the same four blue dots ` +
            `closes the fourth gap to within 1e-6. ` +
            THEOREM_NOTE +
            " The one starting corner whose chain does not close, if any, is a degenerate or tangent step, not a failure of the theorem.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Butterflies 2 state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error(
      `saved Two Butterflies 2 position must be an object holding width, height, seed, A, B, BP, BQ, P, Q, circleP and circleQ, got ${JSON.stringify(state)}`,
    );
  }
  const C = core();
  const width = readPositive(state.width, "saved width", NaN);
  const height = readPositive(state.height, "saved height", NaN);
  if (!Number.isFinite(width) || !Number.isFinite(height)) {
    throw new Error("saved Two Butterflies 2 position is missing a usable width and height");
  }
  const seed = (() => {
    const raw = state.seed;
    if (raw === undefined || raw === null) {
      throw new Error("saved Two Butterflies 2 position is missing seed");
    }
    const n = coord(raw, "saved seed");
    if (!Number.isInteger(n) || n < 0) {
      throw new Error(`saved Two Butterflies 2 position has a malformed seed, got ${JSON.stringify(raw)}`);
    }
    return n;
  })();
  const readCircle = (raw: unknown, label: string): Circ => {
    if (!isPlain(raw)) throw new Error(`saved Two Butterflies 2 position is missing ${label}`);
    const x = coord(raw.x, `saved ${label}.x`);
    const y = coord(raw.y, `saved ${label}.y`);
    const r = coord(raw.r, `saved ${label}.r`);
    if (r <= 0) throw new Error(`saved Two Butterflies 2 position has a malformed ${label}: radius must be positive`);
    return { x, y, r };
  };
  const readPoints = (raw: unknown, label: string): Pt[] => {
    if (!Array.isArray(raw) || raw.length !== 4) {
      throw new Error(`saved Two Butterflies 2 position must hold ${label} as an array of 4 points`);
    }
    return raw.map((p, i) => savedPoint(p, `${label}[${i}]`));
  };
  const s: State = {
    width,
    height,
    seed,
    A: savedPoint(state.A, "A"),
    B: savedPoint(state.B, "B"),
    BP: savedPoint(state.BP, "BP"),
    BQ: savedPoint(state.BQ, "BQ"),
    P: readPoints(state.P, "P"),
    Q: readPoints(state.Q, "Q"),
    circleP: readCircle(state.circleP, "circleP"),
    circleQ: readCircle(state.circleQ, "circleQ"),
  };
  const r = reading(C, s);
  return {
    stateVersion,
    // The fields the page saved with Track.state(state): the whole core state.
    width: s.width,
    height: s.height,
    seed: s.seed,
    A: pt(s.A),
    B: pt(s.B),
    BP: pt(s.BP),
    BQ: pt(s.BQ),
    P: s.P.map(pt),
    Q: s.Q.map(pt),
    circleP: circ(s.circleP),
    circleQ: circ(s.circleQ),
    // The core's reading of the same picture.
    defined: r.defined,
    throughAB: r.throughAB,
    inscribed: r.inscribed,
    circles: r.circles,
    sideOrder: r.sideOrder,
    pairs: r.pairs,
    gaps: r.gaps,
    matchedInOrder: r.matchedInOrder,
    matchThreshold: r.matchThreshold,
    finished: r.finished,
    firstThreeMatch: r.firstThreeMatch,
    fourthGap: r.fourthGap,
    partnerFourthGap: r.partnerFourthGap,
    result: r.result,
    suggestedPartnerQ: C.partnerPoints(s)?.map(pt) ?? null,
    note:
      "Track.state saved the whole plain-data picture: board size and seed, the meeting points A and B, the circle-making " +
      "points BP and BQ, the eight butterfly corners P and Q, and both circles. The core re-measures where the sides meet " +
      `the line AB: the corresponding gaps are [${r.gaps.join(", ")}], ${r.matchedInOrder} of 4 match in order within ` +
      `${r.matchThreshold}, both circles pass through A and B (${r.throughAB}) and the corners are inscribed (${r.inscribed}). ` +
      `partnerFourthGap (${r.partnerFourthGap}) is the fourth gap after rebuilding the red butterfly through the blue dots ` +
      "from the current Q0 (suggestedPartnerQ); when both circles pass through A and B it closes. " +
      THEOREM_NOTE +
      " " +
      QUIRK_NOTE,
  };
}
