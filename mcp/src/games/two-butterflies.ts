/*
 * run_game_logic actions and saved-position reader for Two Butterflies,
 * Bogomolny's TwoButterflies applet (cut-the-knot.org/Curriculum/Geometry/
 * TwoButterflies.shtml).
 *
 * The real core is two-butterflies/two-butterflies-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Ten points sit on one circle: the black chord ends A and B, blue points
 * P0..P3 and red points Q0..Q3. Each butterfly is joined as a crossed
 * quadrilateral (sides P0-P1, P1-P3, P3-P2, P2-P0, and likewise for Q), and
 * each side extended meets the line AB in a dot — four blue dots (PP) and
 * four red dots (QQ) in the core's measurements.
 *
 * The applet's Finished() test is a greedy scan of only the first three
 * blue dots: each takes the first still-unused red dot within 1.3 units
 * (strictly), and the fourth blue dot is never inspected. The page's
 * theorem is about corresponding pairs: if the first three corresponding
 * dots coincide, the fourth pair must coincide too. The core's lineUp()
 * builds that situation in reverse — keeping Q0, it finds Q1 where the
 * line from Q0 through the first blue dot meets the circle again, then Q3
 * through the second blue dot and Q2 through the third — and never uses
 * the fourth side, so the fourth pair lining up is the theorem, not a
 * tautology. This is a demo: result() is "done" when Finished() passes,
 * never a loss. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; r: number };
type State = {
  width: number;
  height: number;
  seed: number;
  center: Pt;
  radius: number;
  circle: Circle;
  P: Pt[];
  Q: Pt[];
  A: Pt;
  B: Pt;
};
type Measurements = {
  PP: (Pt | null)[];
  QQ: (Pt | null)[];
  corresponding: number[];
  matchedFirstThree: number;
  finished: boolean;
  allFourCorresponding: boolean;
  firstThreeCorresponding: boolean;
  defined: boolean;
};
type Core = {
  MATCH_TOL: number;
  SIDES: [number, number][];
  CHAIN: number[];
  POINT_NAMES: string[];
  dist(p: Pt, q: Pt): number;
  measurements(s: State): Measurements;
  finished(s: State): boolean;
  result(s: State): string | null;
  greedyMatches(PP: (Pt | null)[], QQ: (Pt | null)[]): { matched: number; finished: boolean };
  start(options?: {
    width?: number;
    height?: number;
    seed?: number;
    P?: Pt[];
    Q?: Pt[];
    A?: Pt;
    B?: Pt;
  }): State;
  getPoint(s: State, name: string): Pt | null;
  withPoint(s: State, name: string, p: Pt): State;
  lineUp(s: State): State;
};

const core = (): Core =>
  cores["two-butterflies"].TwoButterfliesCore as unknown as Core;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const round = (v: number, digits = 6): number => (Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN);
/** JSON cannot carry NaN: an undefined dot or distance is reported as null. */
const safe = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : round(v);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const fmt = (v: number | null): string => (v === null ? "undefined" : String(v));

/** One coordinate: a finite number (or numeric string), never null/boolean. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as [x, y] or { x, y }. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label); y = coord(raw[1], label);
  } else if (isPlain(raw)) {
    x = coord(raw.x, label); y = coord(raw.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** Four vertex points (P or Q in an argument, or in a saved position). */
function readPointArray(raw: unknown, label: string): Pt[] {
  if (!Array.isArray(raw) || raw.length !== 4) {
    throw new Error(`${label} must be an array of four points, got ${JSON.stringify(raw)}`);
  }
  return raw.map((p, i) => readPoint(p, `${label}[${i}]`));
}

/** Four dots for the greedy test; a null entry is an undefined crossing. */
function readDotArray(raw: unknown, label: string): (Pt | null)[] {
  if (!Array.isArray(raw) || raw.length !== 4) {
    throw new Error(`${label} must be an array of four points or nulls, got ${JSON.stringify(raw)}`);
  }
  return raw.map((p, i) => (p === null || p === undefined ? null : readPoint(p, `${label}[${i}]`)));
}

function readPositive(raw: unknown, label: string, fallback: number): number {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw === "boolean") throw new Error(`${label} must be a positive number, got ${JSON.stringify(raw)}`);
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`${label} must be a positive number, got ${JSON.stringify(raw)}`);
  }
  return n;
}

function readSeed(raw: unknown, label: string, fallback: number): number {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw === "boolean") throw new Error(`${label} must be a non-negative integer, got ${JSON.stringify(raw)}`);
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0) {
    throw new Error(`${label} must be a non-negative integer, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/**
 * Start at the page's opening figure (seed 21 on a 400 x 300 board) and
 * move any supplied points with the core's withPoint, which projects each
 * one onto the circle exactly as a drag on the page does.
 */
function buildState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object with optional seed, width, height, A, B, P and Q");
  const width = readPositive(args.width, 'argument "width"', 400);
  const height = readPositive(args.height, 'argument "height"', 300);
  const seed = readSeed(args.seed, 'argument "seed"', 21);
  let s = C.start({ width, height, seed });
  if (args.P !== undefined && args.P !== null) {
    readPointArray(args.P, 'argument "P"').forEach((p, i) => { s = C.withPoint(s, `P${i}`, p); });
  }
  if (args.Q !== undefined && args.Q !== null) {
    readPointArray(args.Q, 'argument "Q"').forEach((p, i) => { s = C.withPoint(s, `Q${i}`, p); });
  }
  if (args.A !== undefined && args.A !== null) s = C.withPoint(s, "A", readPoint(args.A, 'argument "A"'));
  if (args.B !== undefined && args.B !== null) s = C.withPoint(s, "B", readPoint(args.B, 'argument "B"'));
  return s;
}

type Reading = ReturnType<typeof reading>;

/** One measurements() call, shaped for the model. */
function reading(C: Core, s: State) {
  const m = C.measurements(s);
  return {
    board: {
      width: s.width,
      height: s.height,
      seed: s.seed,
      center: pt(s.center),
      radius: round(s.radius),
      circle: { x: round(s.circle.x), y: round(s.circle.y), r: round(s.circle.r) },
    },
    points: {
      A: pt(s.A),
      B: pt(s.B),
      P: s.P.map((p) => pt(p)),
      Q: s.Q.map((p) => pt(p)),
    },
    sides: C.SIDES.map(([i, j], k) => ({
      index: k,
      blue: `P${i}-P${j}`,
      red: `Q${i}-Q${j}`,
      blueDot: pt(m.PP[k]),
      redDot: pt(m.QQ[k]),
      correspondingDistance: safe(m.corresponding[k]),
    })),
    blueDots: m.PP.map((p) => pt(p)),
    redDots: m.QQ.map((p) => pt(p)),
    correspondingDistances: m.corresponding.map((d) => safe(d)),
    matchedFirstThree: m.matchedFirstThree,
    finished: m.finished,
    result: C.result(s),
    firstThreeCorresponding: m.firstThreeCorresponding,
    allFourCorresponding: m.allFourCorresponding,
    defined: m.defined,
    matchTolerance: C.MATCH_TOL,
  };
}

function noteFor(r: Reading): string {
  const fourth = r.correspondingDistances[3];
  const greedy =
    "The applet's Finished() test looks only at the first three blue dots, matching each greedily to the first unused red dot closer than 1.3 units; the fourth blue dot is never inspected, so an orange flash alone does not prove the corresponding fourth pair coincides.";
  let lead: string;
  if (!r.defined) {
    lead =
      "Some side is parallel to the line AB under the applet's |det| <= 1 pixel test, so its dot is undefined (null) and cannot be covered. Move a vertex a little and that dot reappears.";
  } else if (r.finished && r.allFourCorresponding) {
    lead =
      `The first three blue dots are covered by red dots, and the fourth corresponding pair lines up too (${fmt(fourth)} units apart, within the 1.3 tolerance). ` +
      "That forced fourth pair is the Two Butterflies theorem: three corresponding coincidences are enough.";
  } else if (r.finished) {
    lead =
      `The applet's test passes (${r.matchedFirstThree} of the first three blue dots covered), but the fourth corresponding pair is ${fmt(fourth)} units apart. ` +
      greedy;
  } else {
    lead =
      `${r.matchedFirstThree} of the first three blue dots have a distinct covering red dot within 1.3 units; the corresponding distances are [${r.correspondingDistances.map(fmt).join(", ")}].`;
  }
  return `${lead} ${greedy} This is a demo, so a finished figure reports result "done", never a loss.`;
}

export function actions(): GameActions {
  return {
    measure_butterflies: {
      describe:
        "Build the figure from an optional seed (default 21, on the page's 400 x 300 board), width, height and points A, B, P, Q given as [x, y] or { x, y } (P and Q are arrays of four, and supplied points are projected onto the circle as a page drag would), then report all ten points, the eight dots where the sides P0-P1, P1-P3, P3-P2, P2-P0 (and the same for Q) meet the line AB, the four corresponding blue-red distances, and the applet's finished/matched verdicts. The verdict is the applet's greedy first-three-dots test within 1.3 units, while the theorem is about the corresponding pairs, reported separately.",
      args: '{"seed":21}',
      run: (args) => {
        const C = core();
        const r = reading(C, buildState(C, args));
        return { ...r, note: noteFor(r) };
      },
    },

    line_up_first_three: {
      describe:
        "From the same figure arguments as measure_butterflies, run the core's lineUp construction: keeping Q0 fixed, Q1 is the second meeting of the line from Q0 through the first blue dot with the circle, Q3 comes through the second blue dot and Q2 through the third, in chain order Q0-Q1-Q3-Q2. It reports the measurements before and after, how far each red point moved, and the fourth corresponding distance on both sides; the fourth side is never used in the build, so its lining up afterwards is the theorem in action. If one of the first three blue dots is undefined, lineUp returns the position unchanged and this action says so.",
      args: '{"seed":21}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const before = reading(C, s);
        const lined = C.lineUp(s);
        const after = reading(C, lined);
        const built = lined !== s;
        return {
          before,
          after,
          builtByLineUp: built,
          keptQ0: pt(lined.Q[0]),
          q0MovedBy: safe(C.dist(s.Q[0], lined.Q[0])),
          qMovedBy: s.Q.map((q, i) => safe(C.dist(q, lined.Q[i]))),
          fourthCorrespondingDistanceBefore: before.correspondingDistances[3],
          fourthCorrespondingDistanceAfter: after.correspondingDistances[3],
          note: built
            ? `lineUp kept Q0 at (${after.points.Q[0]!.x}, ${after.points.Q[0]!.y}) and rebuilt Q1, Q3, Q2 through the first three blue dots only. Afterwards the corresponding distances are [${after.correspondingDistances.map(fmt).join(", ")}], so the untouched fourth pair (side P2-P0 / Q2-Q0) is ${fmt(after.correspondingDistances[3])} units apart — forced by the theorem, not built. ${noteFor(after)}`
            : `lineUp returned the position unchanged: one of the first three blue dots is undefined (a side parallel to AB), so there is no chain to build (before: ${noteFor(before)})`,
        };
      },
    },

    drag_point: {
      describe:
        "From the same figure arguments as measure_butterflies, drag one of the ten points (handle: A, B, P0..P3 or Q0..Q3) to a target [x, y] or { x, y } using the core's withPoint, which projects the target onto the circle, and report where the point landed, how far it moved, and the full before/after dot measurements. Dragging the point back restores every coincidence at once, which is the page's suggested experiment.",
      args: '{"seed":21,"handle":"Q1","target":[120,180]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const handle = args.handle === undefined || args.handle === null ? "" : String(args.handle);
        if (!C.POINT_NAMES.includes(handle)) {
          throw new Error(`argument "handle" must be one of ${C.POINT_NAMES.join(", ")}, got ${JSON.stringify(args.handle)}`);
        }
        if (args.target === undefined || args.target === null) {
          throw new Error('argument "target" is required: a point [x, y] or { x, y } to drag the handle to');
        }
        const target = readPoint(args.target, 'argument "target"');
        const from = C.getPoint(s, handle);
        const afterState = C.withPoint(s, handle, target);
        const placed = C.getPoint(afterState, handle);
        if (!from || !placed) throw new Error(`handle "${handle}" could not be read from the figure`);
        const after = reading(C, afterState);
        return {
          handle,
          target: pt(target),
          placed: pt(placed),
          movedBy: safe(C.dist(from, placed)),
          before: reading(C, s),
          after,
          note: `The target was projected onto the circle, landing at (${round(placed.x)}, ${round(placed.y)}). ${noteFor(after)}`,
        };
      },
    },

    applet_finished_test: {
      describe:
        "Call the core's greedyMatches directly on four blueDots and four redDots (each [x, y], { x, y } or null for an undefined crossing), with no geometry, and report how many of the first three blue dots it matched, whether it finished, the tolerance, and the four corresponding distances. This isolates the applet's Finished() quirk: it scans greedily in order, each blue dot takes the first unused red dot strictly within 1.3 units, a red dot covers only one blue dot, and the fourth blue dot is never looked at — the example finishes although the fourth corresponding pair is hundreds of units apart.",
      args: '{"blueDots":[[0,0],[10,0],[20,0],[500,500]],"redDots":[[0.5,0],[10.5,0],[20.5,0],[900,900]]}',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error('arguments must be an object with "blueDots" and "redDots"');
        const blue = readDotArray(args.blueDots, 'argument "blueDots"');
        const red = readDotArray(args.redDots, 'argument "redDots"');
        const g = C.greedyMatches(blue, red);
        const corresponding = blue.map((p, i) => (p && red[i] ? safe(C.dist(p, red[i])) : null));
        return {
          blueDots: blue.map((p) => pt(p)),
          redDots: red.map((p) => pt(p)),
          correspondingDistances: corresponding,
          matchedFirstThree: g.matched,
          finished: g.finished,
          matchTolerance: C.MATCH_TOL,
          fourthCorrespondingDistance: corresponding[3],
          note:
            `greedyMatches matched ${g.matched} of the first three blue dots, so finished is ${g.finished}, even though the fourth corresponding pair is ${fmt(corresponding[3])} units apart: the scan never inspects the fourth blue dot. ` +
            "Matching is strictly closer than the tolerance (exactly 1.3 units does not count) and matched red dots are removed from the pool. " +
            "Contrast the corresponding-pair checks in measure_butterflies, which is what the theorem is about.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that figure with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Butterflies state version ${stateVersion}`);
  }
  if (!isPlain(state)) {
    throw new Error("Two Butterflies saved position must be an object with width, height, seed, center, radius, circle, P, Q, A and B (the page's Track.state figure)");
  }
  const C = core();
  const width = readPositive(state.width, 'saved "width"', 400);
  const height = readPositive(state.height, 'saved "height"', 300);
  const seed = readSeed(state.seed, 'saved "seed"', 21);
  const base = C.start({ width, height, seed });

  let circle: Circle;
  if (state.circle !== undefined && state.circle !== null) {
    if (!isPlain(state.circle)) throw new Error(`saved "circle" must be { x, y, r }, got ${JSON.stringify(state.circle)}`);
    circle = {
      x: coord(state.circle.x, 'saved "circle"'),
      y: coord(state.circle.y, 'saved "circle"'),
      r: readPositive(state.circle.r, 'saved "circle.r"', base.circle.r),
    };
  } else {
    circle = { ...base.circle };
  }
  const center: Pt =
    state.center !== undefined && state.center !== null
      ? readPoint(state.center, 'saved "center"')
      : { x: circle.x, y: circle.y };
  const radius =
    state.radius !== undefined && state.radius !== null
      ? readPositive(state.radius, 'saved "radius"', circle.r)
      : circle.r;

  const s: State = {
    width,
    height,
    seed,
    center,
    radius,
    circle,
    P: readPointArray(state.P, 'saved "P"'),
    Q: readPointArray(state.Q, 'saved "Q"'),
    A: readPoint(state.A, 'saved "A"'),
    B: readPoint(state.B, 'saved "B"'),
  };

  const deviations = C.POINT_NAMES.map((name) => {
    const p = C.getPoint(s, name);
    return p ? Math.abs(C.dist(p, { x: circle.x, y: circle.y }) - circle.r) : NaN;
  });
  const maxDeviation = deviations.reduce((m, d) => (Number.isFinite(d) ? Math.max(m, d) : m), 0);

  const r = reading(C, s);
  const lined = C.lineUp(s);
  const lr = reading(C, lined);

  return {
    stateVersion,
    // The fields the page saved with Track.state(state): the whole core figure.
    width: s.width,
    height: s.height,
    seed: s.seed,
    center: pt(s.center),
    radius: round(s.radius),
    circle: { x: round(s.circle.x), y: round(s.circle.y), r: round(s.circle.r) },
    P: s.P.map((p) => pt(p)),
    Q: s.Q.map((p) => pt(p)),
    A: pt(s.A),
    B: pt(s.B),
    // The core's reading of the same figure.
    board: r.board,
    points: r.points,
    sides: r.sides,
    blueDots: r.blueDots,
    redDots: r.redDots,
    correspondingDistances: r.correspondingDistances,
    matchedFirstThree: r.matchedFirstThree,
    finished: r.finished,
    result: r.result,
    firstThreeCorresponding: r.firstThreeCorresponding,
    allFourCorresponding: r.allFourCorresponding,
    defined: r.defined,
    matchTolerance: r.matchTolerance,
    pointsOnCircle: {
      center: { x: round(circle.x), y: round(circle.y) },
      radius: round(circle.r),
      maxDeviation: safe(maxDeviation),
      allOnCircle: maxDeviation <= 1e-6,
    },
    lineUpPreview: {
      builtByLineUp: lined !== s,
      Q: lined.Q.map((p) => pt(p)),
      finished: lr.finished,
      result: lr.result,
      matchedFirstThree: lr.matchedFirstThree,
      correspondingDistances: lr.correspondingDistances,
      allFourCorresponding: lr.allFourCorresponding,
      fourthCorrespondingDistance: lr.correspondingDistances[3],
    },
    note:
      "Track.state saved the whole plain-data figure from the page: board size, seed, centre, radius and circle, the ten points P, Q, A and B, from which the core rebuilds the eight dots on the line AB. " +
      noteFor(r) +
      (lined !== s
        ? ` Pressing "Line up the first three dots" on this figure (previewed here, without changing the saved position) keeps Q0 and rebuilds the red butterfly through the first three blue dots: finished would become ${lr.finished} and the untouched fourth corresponding pair would be ${fmt(lr.correspondingDistances[3])} units apart.`
        : " The lineUp preview cannot build a chain here because one of the first three blue dots is undefined.") +
      (maxDeviation <= 1e-6
        ? ""
        : ` Note: the saved points deviate from the saved circle by up to ${fmt(safe(maxDeviation))} units, so this figure was not left exactly as the page's drag projection leaves it.`),
  };
}
