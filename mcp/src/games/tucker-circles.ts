/*
 * run_game_logic actions and saved-position reader for Tucker Circles.
 *
 * Everything is computed with the game's real core
 * (tucker-circles/tucker-circles-core.js, copied into src/generated/cores/ at
 * build time as cores["tucker-circles"]). A triangle ABC is drawn and P slides
 * on AB. From P the core draws six lines the way the applet's DrawReflections
 * does, taking turns with a line parallel to a side of ABC and one
 * antiparallel to a side (parallel to a side of the orthic triangle, whose
 * corners are the altitude feet D, E and F), each meeting the next side; the
 * six points reached are Q1..Q6. The last point is P again, so the hexagon
 * closes, and its six corners lie on one circle, the Tucker circle. The three
 * antiparallel sides PQ1, Q2Q3 and Q4Q5 are equal: that is the page's proof,
 * two isosceles trapezoids sharing three corners. Two lines count as parallel
 * when the intersection's determinant is under 1e-9 (the applet's own test was
 * a blunter < 1), so a degenerate triangle can leave holes in the hexagon.
 * Coordinates are the page's board units: x to the right, y downwards, SVG
 * board 400 x 300. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, numArray, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface TuckerState { A: Pt; B: Pt; C: Pt; P: Pt; showPedal: boolean; showCircle: boolean; }
interface Circle { x: number; y: number; r: number; }
interface Solved {
  A: Pt; B: Pt; C: Pt; P: Pt;
  D: Pt | null; E: Pt | null; F: Pt | null;
  Q: Array<Pt | null>;
  circle: Circle | null;
  fallback: boolean;
}

interface TuckerCirclesCoreType {
  WIDTH: number;
  HEIGHT: number;
  MARGIN: number;
  START_T: number;
  dist(a: Pt, b: Pt): number;
  dot(a: Pt, b: Pt): number;
  cross(a: Pt, b: Pt): number;
  sub(a: Pt, b: Pt): Pt;
  foot(p: Pt, a: Pt, b: Pt): Pt | null;
  parallelPoint(p: Pt, a: Pt, b: Pt): Pt | null;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  circumcenter(a: Pt, b: Pt, c: Pt): Pt | null;
  pointOnSide(s: TuckerState, t: number): Pt;
  tOf(s: TuckerState): number;
  start(): TuckerState;
  solve(s: TuckerState): Solved;
  move(s: TuckerState, name: string, p: Pt): TuckerState;
  option(s: TuckerState, key: string, value: boolean): TuckerState;
  describe(solved: Solved): string;
  clampToBoard(p: Pt): Pt;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): TuckerCirclesCoreType => {
  const entry = (cores as unknown as Record<string, { TuckerCirclesCore: TuckerCirclesCoreType } | undefined>)["tucker-circles"];
  if (!entry?.TuckerCirclesCore) {
    throw new Error(
      'the generated cores have no "tucker-circles" entry yet: add ' +
      '"tucker-circles/tucker-circles-core.js": ["TuckerCirclesCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.TuckerCirclesCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt, f: (v: number) => number = r3): Pt | null =>
  finite(p.x) && finite(p.y) ? { x: f(p.x), y: f(p.y) } : null;

const POINT_KEYS = ["A", "B", "C", "P"];
const OPTION_KEYS = ["showPedal", "showCircle"] as const;
const ALIGNED = 1e-9;   // the core's parallel guard
const SAME = 1e-6;      // board units: closure, concyclicity and equal legs

const NOTE =
  "Board units: x to the right, y downwards, SVG board 400 x 300. A triangle ABC has P on AB (t = 0 at B, 1 at A); " +
  "D, E, F are the altitude feet, the orthic triangle. Six steps from P take turns drawing a line parallel to a side of " +
  "ABC and one antiparallel to a side (parallel to a side of the orthic triangle), each meeting the next side; Q1..Q6 " +
  "are the points reached, and Q6 is P again when the hexagon closes. The three antiparallel sides PQ1, Q2Q3 and Q4Q5 " +
  "are equal, and the six corners lie on the Tucker circle. Two lines count as parallel when the core's determinant is " +
  "under 1e-9 (the applet's test was a blunter < 1), so a degenerate triangle can leave gaps in the hexagon. " +
  "The checkboxes change only what is drawn, never the geometry.";

/* The six steps, in the core's order: the hexagon side, what it is parallel
   to (a triangle side or an orthic side), and the triangle side it meets. */
const STEPS: Array<{ name: string; direction: "parallel" | "antiparallel"; along: string; meets: string }> = [
  { name: "PQ1", direction: "antiparallel", along: "DF", meets: "BC" },
  { name: "Q1Q2", direction: "parallel", along: "AB", meets: "CA" },
  { name: "Q2Q3", direction: "antiparallel", along: "EF", meets: "AB" },
  { name: "Q3Q4", direction: "parallel", along: "AC", meets: "BC" },
  { name: "Q4Q5", direction: "antiparallel", along: "DE", meets: "CA" },
  { name: "Q5Q6", direction: "parallel", along: "BC", meets: "AB" },
];

const pointOf = (s: TuckerState, name: string): Pt =>
  name === "A" ? s.A : name === "B" ? s.B : name === "C" ? s.C : s.P;

/** The picture the core computes from a position, rounded for reading. */
function summary(C: TuckerCirclesCoreType, s: TuckerState): Json {
  const f = C.solve(s);
  const ring = f.circle;
  const Q = f.Q.map((q) => (q ? pt(q, r6) : null));

  // The six hexagon corners are P, Q1..Q5; Q6 closes the walk and should be P.
  const corners: Array<Pt | null> = [s.P, ...f.Q];
  const refs: Record<string, [Pt | null, Pt | null]> = {
    DF: [f.D, f.F],
    AB: [s.A, s.B],
    EF: [f.E, f.F],
    AC: [s.A, s.C],
    DE: [f.D, f.E],
    BC: [s.B, s.C],
  };
  const sides = STEPS.map((step, i) => {
    const p = corners[i];
    const q = corners[i + 1];
    const [u, v] = refs[step.along];
    let sine: number | null = null;
    if (p && q && u && v) {
      const den = C.dist(p, q) * C.dist(u, v);
      if (den > 0) sine = Math.abs(C.cross(C.sub(q, p), C.sub(v, u))) / den;
    }
    return {
      side: step.name,
      meets: step.meets,
      direction: step.direction,
      parallelTo: step.along,
      sine: sine === null ? null : r6(sine),
      aligned: sine === null ? null : sine < ALIGNED,
    };
  });

  const closingGap = f.Q[5] ? C.dist(f.Q[5], s.P) : null;
  const rawLegs: Array<number | null> = [
    f.Q[0] ? C.dist(s.P, f.Q[0]) : null,
    f.Q[1] && f.Q[2] ? C.dist(f.Q[1], f.Q[2]) : null,
    f.Q[3] && f.Q[4] ? C.dist(f.Q[3], f.Q[4]) : null,
  ];
  const knownLegs = rawLegs.filter((v): v is number => v !== null);

  let worstRadiusGap: number | null = null;
  let concyclic: boolean | null = null;
  if (ring) {
    let worst = 0;
    let all = true;
    for (const q of [s.P, ...f.Q.slice(0, 5)]) {
      if (!q) { all = false; continue; }
      worst = Math.max(worst, Math.abs(C.dist(q, ring) - ring.r));
    }
    worstRadiusGap = r6(worst);
    concyclic = all && worst <= SAME;
  }

  return {
    A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P),
    pAlongAB: r6(C.tOf(s)),
    showOrthicTriangle: s.showPedal,
    showTuckerCircle: s.showCircle,
    orthicTriangle: { D: f.D ? pt(f.D) : null, E: f.E ? pt(f.E) : null, F: f.F ? pt(f.F) : null },
    hexagon: Q,
    hexagonDefined: f.Q.every((q) => q !== null),
    hexagonCloses: closingGap !== null && closingGap <= SAME,
    closingGap: closingGap === null ? null : r6(closingGap),
    circleDefined: ring !== null,
    circleIsTriangleCircumcircle: f.fallback,
    circle: ring ? { centre: pt(ring), radius: r6(ring.r) } : null,
    concyclic,
    worstRadiusGap,
    antiparallelSides: {
      PQ1: rawLegs[0] === null ? null : r6(rawLegs[0]),
      Q2Q3: rawLegs[1] === null ? null : r6(rawLegs[1]),
      Q4Q5: rawLegs[2] === null ? null : r6(rawLegs[2]),
    },
    antiparallelSidesEqual: knownLegs.length === 3 && Math.max(...knownLegs) - Math.min(...knownLegs) <= SAME,
    sides,
    status: C.describe(f),
  };
}

/** An [x, y] argument, or null when it is absent. */
function pointArg(args: Json, key: string): Pt | null {
  if (args[key] === undefined || args[key] === null) return null;
  const pair = numArray(args, key);
  if (pair.length !== 2) {
    throw new Error(`argument "${key}" must be an [x, y] pair, got ${JSON.stringify(args[key])}`);
  }
  return { x: pair[0], y: pair[1] };
}

/** The opening position with the triangle, P and the checkboxes the arguments ask for. */
function positionFrom(C: TuckerCirclesCoreType, args: Json): TuckerState {
  let s = C.start();
  for (const key of ["A", "B", "C"]) {
    const p = pointArg(args, key);
    if (p) s = C.move(s, key, p);
  }
  const t = args["t"] === undefined || args["t"] === null ? C.START_T : num(args, "t");
  if (t < 0 || t > 1) throw new Error(`argument "t" must be between 0 and 1 (0 at B, 1 at A), got ${t}`);
  s = C.move(s, "P", C.pointOnSide(s, t));
  for (const key of OPTION_KEYS) {
    const v = args[key];
    if (v === undefined || v === null) continue;
    if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
    s = C.option(s, key, v);
  }
  return s;
}

export function actions(): GameActions {
  return {
    construction: {
      describe:
        "Draw the Tucker construction for a triangle and a point: set any of the corners A, B, C as [x, y] board coordinates (clamped inside the board as when dragged), P's share `t` of the way from B to A (0 at B, 1 at A, default 0.3), and the showPedal / showCircle checkboxes. Returns the orthic feet, the six hexagon points, whether the hexagon closes, the Tucker circle's centre and radius, whether the six corners are concyclic, the three equal antiparallel sides, and each side's parallel or antiparallel flag.",
      args: '{ "A": [190, 60], "B": [80, 230], "C": [320, 230], "t": 0.4, "showCircle": true }',
      run: (args) => {
        const C = core();
        const s = positionFrom(C, args);
        return { ...summary(C, s), note: NOTE };
      },
    },

    drag_point: {
      describe:
        "From the opening triangle, drag one of A, B, C or P to board x, y exactly as the page does: A, B and C are clamped inside the board, P glides along AB and is clamped to the segment. Returns where the point was and where it went, P's share along AB, and the hexagon and circle the core builds afterwards.",
      args: '{ "point": "P", "x": 180, "y": 240 }',
      run: (args) => {
        const C = core();
        const name = String(args["point"] ?? "").toUpperCase();
        if (!POINT_KEYS.includes(name)) {
          throw new Error(`argument "point" must be one of ${POINT_KEYS.join(", ")}, got ${JSON.stringify(args["point"])}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");
        const before = C.start();
        const after = C.move(before, name, { x, y });
        return {
          dragged: name,
          askedFor: { x, y },
          was: pt(pointOf(before, name)),
          now: pt(pointOf(after, name)),
          pAlongAB: r6(C.tOf(after)),
          picture: summary(C, after),
          note: "Only a drag moves a point. " + NOTE,
        };
      },
    },

    toggle_option: {
      describe:
        "Turn one of the page's two checkboxes on or off on the opening position: showPedal draws the orthic triangle, showCircle draws the Tucker circle. Returns both flags and the picture the core computes (the circle is computed whether or not it is shown).",
      args: '{ "option": "showCircle", "on": true }',
      run: (args) => {
        const C = core();
        const key = String(args["option"] ?? "");
        if (key !== "showPedal" && key !== "showCircle") {
          throw new Error(`argument "option" must be showPedal or showCircle, got ${JSON.stringify(args["option"])}`);
        }
        const on = args["on"];
        if (typeof on !== "boolean") throw new Error(`argument "on" must be true or false, got ${JSON.stringify(on)}`);
        const s = C.option(C.start(), key, on);
        return { ...summary(C, s), note: NOTE };
      },
    },
  };
}

/**
 * What the core says about the position the page saved with Track.state:
 * A, B, C, P and the two checkboxes, rebuilt into the page's state, plus the
 * orthic feet, the hexagon, the Tucker circle and the sides that the
 * construction makes parallel or antiparallel. An exploration has no result.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Tucker Circles state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Tucker Circles position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Tucker Circles position: ${why}`);
  };
  const points: Record<string, Pt> = {};
  for (const key of POINT_KEYS) {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    points[key] = { x: (v as Json).x as number, y: (v as Json).y as number };
  }
  for (const key of OPTION_KEYS) {
    if (typeof state[key] !== "boolean") bad(`"${key}" must be true or false, got ${JSON.stringify(state[key])}`);
  }
  const s: TuckerState = {
    A: points.A, B: points.B, C: points.C, P: points.P,
    showPedal: state.showPedal as boolean,
    showCircle: state.showCircle as boolean,
  };
  return {
    valid: true,
    stateVersion,
    savedCheckboxes: { showPedal: s.showPedal, showCircle: s.showCircle },
    ...summary(C, s),
    result: null,
    finished: null,
    note: "An exploration with no win or loss, so result and finished are null. " + NOTE,
  };
}
