/*
 * run_game_logic actions and saved-position reader for Circumcircle In
 * Equal Segments.
 *
 * Each action calls the game's real core (circumcircle-in-equal-segments/
 * in the site), copied into src/generated/cores/ at build time. See
 * _shared.ts for the shape.
 *
 * Quadrilateral ABCD has diagonals meeting at P. E lies on BC and F on
 * AD at the same signed fraction t of their sides (BE/BC = DF/DA = t;
 * fractions outside 0..1 put E and F on the extensions of the sides).
 * The line EF meets BD again at Q and AC again at R, and O is the second
 * meeting, besides P, of the circumcircles of PBC and PAD. The claim of
 * the picture is that O always lies on the circumcircle of PQR too, so
 * as t varies the drawn circles form a pencil through the two fixed
 * points P and O. In a parallelogram EF passes through P for every t,
 * so Q = R = P and there is no circle to draw. This is an illustration:
 * there is no win or loss.
 */

import { cores } from "../generated/cores.js";
import type { GameActions, Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { c: Pt; r: number };
type State = {
  vertices: Pt[];
  t: number;
  explored: boolean;
  maxCircles: number;
  showNames: boolean;
  showHint: boolean;
  trail: Circle[];
  trailCount: number;
};
type Geometry = {
  vertices: Pt[];
  E: Pt;
  F: Pt;
  P: Pt;
  Q: Pt;
  R: Pt;
  circle: Circle | null;
  hintPBC: Circle | null;
  hintPAD: Circle | null;
  O: Pt | null;
  gap: number | null;
};
type Core = {
  START_T: number;
  start(options?: {
    vertices?: Pt[];
    t?: number;
    maxCircles?: number;
    showNames?: boolean;
    showHint?: boolean;
  }): State;
  geometry(state: State): Geometry | null;
  sidePoints(state: State): [Pt, Pt];
  fractionOnLine(p: Pt, a: Pt, b: Pt): number | null;
  dist(p: Pt, q: Pt): number;
  clampCircles(value: unknown): number;
  describe(state: State): string;
  result(state: State): string | null;
};

/*
 * Cast through a record of the one entry this module needs: the generated
 * cores index is written by the build, and this keeps the module compiling
 * before and after that entry is added, while still reading the real core
 * verbatim through cores["circumcircle-in-equal-segments"].
 */
const core = (): Core => {
  const entry = (cores as unknown as Record<string, { CircumcircleInEqualSegmentsCore: Core } | undefined>)[
    "circumcircle-in-equal-segments"
  ];
  if (!entry?.CircumcircleInEqualSegmentsCore) {
    throw new Error(
      'the circumcircle-in-equal-segments core is not available in the generated cores; add "circumcircle-in-equal-segments/circumcircle-in-equal-segments-core.js": ["CircumcircleInEqualSegmentsCore"] to the build',
    );
  }
  return entry.CircumcircleInEqualSegmentsCore;
};

const CORNERS = ["A", "B", "C", "D"] as const;

const finiteOrNull = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? v : null;

const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: p.x, y: p.y } : null;

const circleOut = (c: Circle | null | undefined): Circle | null =>
  c && Number.isFinite(c.r) ? { c: { x: c.c.x, y: c.c.y }, r: c.r } : null;

function named(vertices: Pt[]): { A: Pt | null; B: Pt | null; C: Pt | null; D: Pt | null } {
  return { A: pt(vertices[0]), B: pt(vertices[1]), C: pt(vertices[2]), D: pt(vertices[3]) };
}

/** One finite number: a number (or a numeric string), never null/boolean/object. */
function finiteNumber(raw: unknown, label: string): number {
  if (
    raw === null ||
    raw === undefined ||
    typeof raw === "boolean" ||
    typeof raw === "object" ||
    (typeof raw === "string" && raw.trim() === "")
  ) {
    throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${label} must be a finite number, got ${JSON.stringify(raw)}`);
  return n;
}

/** A point as [x, y] or {x, y}; missing or non-finite coordinates are rejected. */
function readPoint(raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
    return { x: finiteNumber(raw[0], `${label} x`), y: finiteNumber(raw[1], `${label} y`) };
  }
  if (raw && typeof raw === "object") {
    const o = raw as Json;
    return { x: finiteNumber(o.x, `${label} x`), y: finiteNumber(o.y, `${label} y`) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
}

/** A saved point that may legitimately be null (the page's degenerate branch). */
function readOptionalPoint(raw: unknown, label: string): Pt | null {
  if (raw === undefined || raw === null) return null;
  return readPoint(raw, label);
}

function checkArgs(args: Json, allowed: string[]): Json {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error(`arguments must be an object; allowed arguments are ${allowed.join(", ")}`);
  }
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) {
      throw new Error(`unknown argument "${k}"; allowed: ${allowed.join(", ")}`);
    }
  }
  return args;
}

/**
 * The four corners from an action's arguments: "vertices" as four points,
 * or A, B, C, D individually (corners that are omitted keep the page's
 * opening picture), or nothing at all for the opening picture.
 */
function verticesFromArgs(C: Core, args: Json): Pt[] {
  const hasVertices = args.vertices !== undefined && args.vertices !== null;
  const given = CORNERS.filter((k) => args[k] !== undefined && args[k] !== null);
  if (hasVertices && given.length > 0) {
    throw new Error('give either "vertices" or A, B, C, D, not both');
  }
  if (hasVertices) {
    if (!Array.isArray(args.vertices)) {
      throw new Error('argument "vertices" must be an array of four points A, B, C, D');
    }
    if (args.vertices.length !== 4) {
      throw new Error(`argument "vertices" must have four corners A, B, C and D, got ${args.vertices.length}`);
    }
    return args.vertices.map((p, i) => readPoint(p, `argument "vertices"[${i}] (${CORNERS[i]})`));
  }
  const vertices = C.start({}).vertices.map((p) => ({ x: p.x, y: p.y }));
  for (const k of given) vertices[CORNERS.indexOf(k)] = readPoint(args[k], `argument "${k}"`);
  return vertices;
}

/** The corners saved by the page: "vertices" (four points), or complete A-D. */
function verticesFromSaved(state: Json): Pt[] {
  if (state.vertices !== undefined && state.vertices !== null) {
    if (!Array.isArray(state.vertices)) {
      throw new Error('saved circumcircle-in-equal-segments position must contain "vertices" as four points A, B, C, D');
    }
    if (state.vertices.length !== 4) {
      throw new Error(
        `saved circumcircle-in-equal-segments position must contain four vertices A, B, C, D, got ${state.vertices.length}`,
      );
    }
    return state.vertices.map((p, i) => readPoint(p, `saved vertices[${i}] (${CORNERS[i]})`));
  }
  if (CORNERS.every((k) => state[k] !== undefined && state[k] !== null)) {
    return CORNERS.map((k) => readPoint(state[k], `saved "${k}"`));
  }
  throw new Error(
    'saved circumcircle-in-equal-segments position must contain "vertices": four points A, B, C, D (the page saves nothing else the corners can be rebuilt from)',
  );
}

/** The shared fraction t: any finite number (0..1 is on the sides, outside is their extensions). */
function readT(raw: unknown, label: string): number {
  return finiteNumber(raw, label);
}

function readTs(raw: unknown): number[] {
  if (raw === undefined || raw === null) {
    throw new Error('missing required argument "ts": give an array of fractions, for example [0.2, 0.6, 0.9]');
  }
  if (!Array.isArray(raw)) {
    throw new Error(`argument "ts" must be an array of fractions, got ${JSON.stringify(raw)}`);
  }
  if (raw.length < 1 || raw.length > 25) {
    throw new Error(`argument "ts" must contain between 1 and 25 fractions, got ${raw.length} values`);
  }
  return raw.map((v, i) => readT(v, `argument "ts"[${i}]`));
}

/** One reading of the construction at a core state. */
function reading(C: Core, state: State) {
  const g = C.geometry(state);
  const ef = C.sidePoints(state);
  const drawn = !!(g && g.circle && g.O);
  const gap = g ? finiteOrNull(g.gap) : null;
  const radius = g?.circle ? finiteOrNull(g.circle.r) : null;
  const gapRelative = gap !== null && radius !== null ? gap / Math.max(1, radius) : null;
  const [A, B, Cc, D] = state.vertices;
  return {
    drawn,
    t: state.t,
    vertices: named(state.vertices),
    points: {
      E: pt(g ? g.E : ef[0]),
      F: pt(g ? g.F : ef[1]),
      P: pt(g?.P),
      Q: pt(g?.Q),
      R: pt(g?.R),
      O: pt(g?.O),
    },
    circles: {
      PQR: circleOut(g?.circle),
      PBC: circleOut(g?.hintPBC),
      PAD: circleOut(g?.hintPAD),
    },
    fractions: {
      E_along_BC: finiteOrNull(C.fractionOnLine(ef[0], B, Cc)),
      F_along_DA: finiteOrNull(C.fractionOnLine(ef[1], D, A)),
    },
    gap,
    gapRelative,
    passesThroughO: drawn && gapRelative !== null ? gapRelative < 1e-6 : null,
    status: C.describe(state),
  };
}

type Reading = ReturnType<typeof reading>;

const DEGENERATE =
  "the construction is degenerate here (parallel diagonals or EF, or a parallelogram, where Q and R collapse onto P), " +
  "so there is no circle through P, Q and R; move a corner so ABCD is not a parallelogram and the lines meet properly";

function diagramNote(r: Reading): string {
  return (
    `At t = ${r.t}, E and F sit at the same fraction of BC and DA, P is where the diagonals meet, ` +
    `Q and R are where EF meets the diagonals, and O is the second meeting of the hint circles ` +
    `(PBC) and (PAD). The circle through P, Q and R has centre (${r.circles.PQR!.c.x}, ${r.circles.PQR!.c.y}) ` +
    `and radius ${r.circles.PQR!.r}; O is ${r.gap} from it (gapRelative ${r.gapRelative}), so ` +
    `passesThroughO = ${r.passesThroughO}. Matching fractions are essential: equal lengths BE = DF do not work.`
  );
}

const CONSTRUCT_ARGS = '{ "vertices": [[85, 240], [133, 240], [320, 180], [133, 50]], "t": 0.6 }';
const VARY_ARGS = '{ "vertices": [[85, 240], [133, 240], [320, 180], [133, 50]], "ts": [0.2, 0.6, 0.9] }';

export function actions(): GameActions {
  return {
    construct_circle: {
      describe:
        "Build quadrilateral ABCD from vertices [[x, y], [x, y], [x, y], [x, y]] (or corners A, B, C, D as [x, y] or {x, y}; omit a corner for the opening picture) and the shared fraction t (default 0.6), with E on BC and F on AD at that same signed fraction of their sides. It computes P = AC x BD, Q = EF x BD and R = EF x AC, the circumcircle of PQR, the hint circles PBC and PAD, their second meeting O besides P, and the gap |dist(centre, O) - radius| that shows O lies on circle PQR.",
      args: CONSTRUCT_ARGS,
      run: (args) => {
        const C = core();
        checkArgs(args, ["vertices", "A", "B", "C", "D", "t"]);
        const vertices = verticesFromArgs(C, args);
        const t = args.t === undefined || args.t === null ? C.START_T : readT(args.t, 'argument "t"');
        const state = C.start({ vertices, t });
        const r = reading(C, state);
        if (!r.drawn) throw new Error(`those corners and t = ${t}: ${DEGENERATE}`);
        return { ...r, note: diagramNote(r) };
      },
    },
    vary_fraction: {
      describe:
        "For one quadrilateral ABCD (vertices or A, B, C, D as in construct_circle), evaluate the same construction at every fraction in ts, an array of 1 to 25 numbers (values outside 0 to 1 put E and F on the extensions of their sides). P and O are fixed by the quadrilateral while the centre and radius of circle PQR move with t, so the rows show a pencil of circles through P and O, with the gap |dist(centre, O) - radius| staying at zero.",
      args: VARY_ARGS,
      run: (args) => {
        const C = core();
        checkArgs(args, ["vertices", "A", "B", "C", "D", "ts"]);
        const vertices = verticesFromArgs(C, args);
        const ts = readTs(args.ts);
        const rows = ts.map((t) => {
          const r = reading(C, C.start({ vertices, t }));
          return {
            t: r.t,
            drawn: r.drawn,
            E: r.points.E,
            F: r.points.F,
            P: r.points.P,
            Q: r.points.Q,
            R: r.points.R,
            O: r.points.O,
            circle: r.circles.PQR,
            gap: r.gap,
            gapRelative: r.gapRelative,
            passesThroughO: r.passesThroughO,
          };
        });
        const drawnRows = rows.filter((r) => r.drawn && r.P && r.O);
        const first = drawnRows[0];
        const drift = (key: "P" | "O"): number | null =>
          first ? Math.max(...drawnRows.map((r) => C.dist(r[key]!, first[key]!))) : null;
        const maxDriftP = drift("P");
        const maxDriftO = drift("O");
        return {
          vertices: named(vertices),
          ts,
          rows,
          drawnCount: drawnRows.length,
          fixedPoints: {
            P: first?.P ?? null,
            O: first?.O ?? null,
            pSameForAllDrawn: maxDriftP === null ? null : maxDriftP <= 1e-6,
            oSameForAllDrawn: maxDriftO === null ? null : maxDriftO <= 1e-6,
            maxDriftP,
            maxDriftO,
          },
          passesThroughOForAllDrawn:
            drawnRows.length > 0 ? drawnRows.every((r) => r.passesThroughO === true) : null,
          note:
            drawnRows.length > 0
              ? `P and O are the same at every drawn fraction for this quadrilateral, while the centres and radii of circle PQR change, ` +
                `so all the drawn circles pass through both fixed points (passesThroughOForAllDrawn = ${drawnRows.every((r) => r.passesThroughO === true)}). ` +
                `The matching fraction is essential: E and F must keep the same fraction t of BC and DA, not merely equal lengths.`
              : `No sampled fraction draws a circle for this quadrilateral: ${DEGENERATE}.`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Circumcircle In Equal Segments state version ${stateVersion} (expected 1)`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Circumcircle In Equal Segments position must be an object with vertices and t");
  }
  const C = core();
  const vertices = verticesFromSaved(state);
  if (state.t === undefined || state.t === null) {
    throw new Error('saved Circumcircle In Equal Segments position must contain "t", the shared fraction of E and F');
  }
  const t = readT(state.t, 'saved "t"');
  const maxCircles =
    state.maxCircles === undefined || state.maxCircles === null ? 1 : C.clampCircles(state.maxCircles);
  if (state.explored !== undefined && state.explored !== null && typeof state.explored !== "boolean") {
    throw new Error(`saved "explored" must be true or false, got ${JSON.stringify(state.explored)}`);
  }
  const explored = state.explored === true;
  let trailCircles: number | null = null;
  if (state.trail !== undefined && state.trail !== null) {
    if (!Array.isArray(state.trail)) {
      throw new Error(`saved "trail" must be an array of retained circles, got ${JSON.stringify(state.trail)}`);
    }
    trailCircles = state.trail.length;
  }

  // The page saves vertices and t (plus the derived picture); rebuild the
  // derived picture from those alone with the real core.
  const rebuilt: State = { ...C.start({ vertices, t, maxCircles }), explored };
  const r = reading(C, rebuilt);

  const pointsMatch = (key: "E" | "F" | "P" | "Q" | "R" | "O"): boolean | null => {
    const saved = readOptionalPoint(state[key], `saved "${key}"`);
    if (saved === null) return null;
    const actual = r.points[key];
    return actual === null ? false : C.dist(saved, actual) <= 1e-6;
  };
  let circleMatches: boolean | null = null;
  if (state.circle !== undefined && state.circle !== null) {
    if (typeof state.circle !== "object" || Array.isArray(state.circle)) {
      throw new Error(`saved "circle" must be { c: { x, y }, r }, got ${JSON.stringify(state.circle)}`);
    }
    const savedCircle = state.circle as Json;
    const savedCentre = readPoint(savedCircle.c, 'saved "circle.c"');
    const savedRadius = finiteNumber(savedCircle.r, 'saved "circle.r"');
    const actual = r.circles.PQR;
    circleMatches =
      actual === null ? false : C.dist(savedCentre, actual.c) <= 1e-6 && Math.abs(savedRadius - actual.r) <= 1e-6;
  }
  let gapMatches: boolean | null = null;
  if (state.gap !== undefined && state.gap !== null) {
    const savedGap = finiteNumber(state.gap, 'saved "gap"');
    gapMatches = r.gap === null ? false : Math.abs(savedGap - r.gap) <= 1e-7;
  }

  return {
    ...state,
    stateVersion,
    saved: {
      vertices: vertices.map((p) => ({ x: p.x, y: p.y })),
      t,
      maxCircles: state.maxCircles ?? null,
      explored: state.explored ?? null,
      trailCircles,
    },
    matchesSaved: {
      E: pointsMatch("E"),
      F: pointsMatch("F"),
      P: pointsMatch("P"),
      Q: pointsMatch("Q"),
      R: pointsMatch("R"),
      O: pointsMatch("O"),
      circle: circleMatches,
      gap: gapMatches,
    },
    reading: r,
    drawn: r.drawn,
    t: r.t,
    points: r.points,
    circles: r.circles,
    fractions: r.fractions,
    gap: r.gap,
    gapRelative: r.gapRelative,
    passesThroughO: r.passesThroughO,
    maxCircles,
    trailCircles,
    explored,
    finished: C.result(rebuilt) !== null,
    result: C.result(rebuilt),
    note: r.drawn
      ? `Track.state saved the vertices, t = ${t}, the derived E, F, P, Q, R, O and circle, the gap, the retained trail and explored. ` +
        `Rebuilt from the vertices and t alone with the core, ${diagramNote(r)} ` +
        "This is an illustration with no win or loss; the page records it as done once explored."
      : `Track.state saved the vertices and t = ${t} (with null derived points while nothing is drawn). ` +
        `Rebuilt with the core, ${DEGENERATE}. This is an illustration with no win or loss.`,
  };
}
