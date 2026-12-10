/*
 * run_game_logic actions and saved-position reader for Circum Reflection,
 * Bogomolny's "Circles and Reflections in a Triangle".
 *
 * The real core is circum-reflection/circum-reflection-core.js, copied into
 * src/generated/cores/ at build time; every number below is computed by it.
 * Coordinates are board units of the page's 480 x 360 board, with y down.
 *
 * Reflect P in the sidelines BC, CA and AB to K_a, K_b and K_c. The claim
 * on the page is that the circumcircles of ABC, A K_b K_c, B K_c K_a and
 * C K_a K_b all pass through one point Q (the second meeting of the first
 * two, besides A). A corner lies on both mirror lines through it, so it
 * stays as far from each of its two reflections as from P, and the angle
 * between those reflections is twice the corner angle (as a smaller angle,
 * capped at 180 degrees) — the angle-doubling that closes the directed-
 * angle chase. The claim needs its qualifications: a right angle at a
 * corner makes that corner's three points collinear, so its circle is
 * missing; P at the orthocenter puts all three reflections on the
 * circumcircle, so all four circles coincide and there is no single Q.
 *
 * This is an illustration (a demo), so there is no win or loss. The page
 * saves the core position (moves, explored, A, B, C, P and the four
 * toggles) plus, on the drawn branch, the derived K, feet, H, Q, qState
 * and a circles object — which overwrites the circles toggle from the
 * core position, so that toggle cannot be recovered from a saved state.
 * The position reader rebuilds everything derived from A, B, C and P
 * alone with the core. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type CircleKey = "circum" | "a" | "b" | "c";
type Circle = { center: Pt; radius: number; valid: boolean };
type ReflKey = "a" | "b" | "c";
type State = {
  A: Pt;
  B: Pt;
  C: Pt;
  P: Pt;
  moves: number;
  explored: boolean;
  perpendiculars: boolean;
  circles: boolean;
  crossPoints: boolean;
  names: boolean;
};
type StartOptions = {
  A?: Pt;
  B?: Pt;
  C?: Pt;
  P?: Pt;
  perpendiculars?: boolean;
  circles?: boolean;
  crossPoints?: boolean;
  names?: boolean;
};
type Geom = {
  degenerate: boolean;
  reason?: string;
  A?: Pt;
  B?: Pt;
  C?: Pt;
  P?: Pt;
  K?: Record<ReflKey, Pt>;
  feet?: Record<ReflKey, Pt>;
  cross?: Pt[];
  circles?: Record<CircleKey, Circle>;
  H?: Pt | null;
  Q?: Pt | null;
  qState?: string;
  invalidCircles?: string[];
  qGap?: Record<CircleKey, number>;
  maxQGap?: number;
  triangleDegenerate?: boolean;
};
type Residuals = {
  qOn: Record<CircleKey, number>;
  concur: number;
  vertexDistances: number;
  midpoints: number;
  atOrthocenter: number;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  PAD: number;
  MIN_GAP: number;
  NAMES: string[];
  OPTION_KEYS: string[];
  start(options?: StartOptions): State;
  compute(state: State): Geom;
  residuals(state: State, g: Geom): Residuals | null;
  describe(state: State): string;
  result(state: State): string | null;
  dist(p: Pt, q: Pt): number;
  angleAt(v: Pt, p: Pt, q: Pt): number;
};

/*
 * Cast through a record of the one entry this module needs: the generated
 * cores index is written by the build, and this keeps the module compiling
 * before and after that entry is added, while still reading the real core
 * verbatim through cores["circum-reflection"].
 */
const core = (): Core => {
  const entry = (cores as unknown as Record<string, { CircumReflectionCore?: Core }>)[
    "circum-reflection"
  ];
  if (!entry?.CircumReflectionCore) {
    throw new Error(
      'the circum-reflection core is not available in the generated cores; ' +
        'add "circum-reflection/circum-reflection-core.js": ["CircumReflectionCore"] to the build',
    );
  }
  return entry.CircumReflectionCore;
};

const NO_GAME =
  "This is an illustration (a demo), so there is no win or loss; once explored, the tracker records it as done.";

const THROUGH: Record<CircleKey, string> = {
  circum: "the circle through A, B and C",
  a: "the circle through A, K_b and K_c",
  b: "the circle through B, K_c and K_a",
  c: "the circle through C, K_a and K_b",
};
const OPTION_KEYS = ["perpendiculars", "circles", "crossPoints", "names"] as const;

const round = (v: number | null | undefined, digits = 6): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toFixed(digits));
/** Tiny residuals, kept in exponential form instead of rounding away to 0. */
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: Number(p.x.toFixed(6)), y: Number(p.y.toFixed(6)) }
    : null;
const degrees = (radians: number): number => (radians * 180) / Math.PI;

/** One coordinate: a finite number (or numeric string), never null/boolean. */
function coord(raw: unknown, label: string): number {
  if (
    raw === null ||
    raw === undefined ||
    typeof raw === "boolean" ||
    typeof raw === "object" ||
    (typeof raw === "string" && raw.trim() === "")
  ) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. Required. */
function readPoint(raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    return { x: coord(raw[0], label), y: coord(raw[1], label) };
  }
  if (raw && typeof raw === "object") {
    const o = raw as Json;
    return { x: coord(o.x, label), y: coord(o.y, label) };
  }
  throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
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

function readStateBool(state: Json, key: string, fallback: boolean): boolean {
  const v = state[key];
  if (v === undefined) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(
      `malformed saved position: "${key}" must be true or false, got ${JSON.stringify(v)}`,
    );
  }
  return v;
}

/**
 * Start from the page's opening picture and place the points that are
 * given, with the core's own start (which clamps A, B, C and P to the
 * 480 x 360 board, exactly as dragging does). Corners closer than the
 * core's MIN_GAP are refused, as the page refuses that drag.
 */
function buildState(K: Core, args: Json): State {
  checkArgs(args, ["A", "B", "C", "P", ...OPTION_KEYS]);
  const opts: StartOptions = {};
  for (const name of ["A", "B", "C", "P"] as const) {
    if (args[name] !== undefined) opts[name] = readPoint(args[name], `argument "${name}"`);
  }
  for (const key of OPTION_KEYS) {
    if (args[key] !== undefined) {
      if (typeof args[key] !== "boolean") {
        throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(args[key])}`);
      }
      opts[key] = args[key] as boolean;
    }
  }
  const s = K.start(opts);
  const corners: Array<[string, Pt, string, Pt]> = [
    ["A", s.A, "B", s.B],
    ["B", s.B, "C", s.C],
    ["C", s.C, "A", s.A],
  ];
  for (const [n1, p1, n2, p2] of corners) {
    const d = K.dist(p1, p2);
    if (d < K.MIN_GAP) {
      throw new Error(
        `corners ${n1} and ${n2} are ${round(d)} board units apart, closer than the page's ` +
          `minimum gap of ${K.MIN_GAP}; move them apart`,
      );
    }
  }
  return s;
}

function circleReading(c: Circle | undefined, key: CircleKey) {
  return {
    through: THROUGH[key],
    center: pt(c?.center),
    radius: round(c?.radius),
    valid: c?.valid === true,
  };
}

/** One compute() call, shaped for the model; nulls where the core draws nothing. */
function reading(K: Core, s: State) {
  const g = K.compute(s);
  const r = g.degenerate ? null : K.residuals(s, g);
  const invalid = g.invalidCircles ?? [];
  return {
    degenerate: g.degenerate,
    triangleDegenerate: g.triangleDegenerate ?? null,
    points: { A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P) },
    reflections: {
      inBC: pt(g.K?.a),
      inCA: pt(g.K?.b),
      inAB: pt(g.K?.c),
    },
    feet: {
      inBC: pt(g.feet?.a),
      inCA: pt(g.feet?.b),
      inAB: pt(g.feet?.c),
    },
    orthocenter: pt(g.H ?? null),
    Q: pt(g.Q ?? null),
    qState: g.qState ?? null,
    invalidCircles: invalid,
    circles: {
      circum: circleReading(g.circles?.circum, "circum"),
      a: circleReading(g.circles?.a, "a"),
      b: circleReading(g.circles?.b, "b"),
      c: circleReading(g.circles?.c, "c"),
    },
    maxQGap: sig(g.maxQGap),
    residuals: r
      ? {
          qOnCirclesRelative: {
            circum: sig(r.qOn.circum),
            a: sig(r.qOn.a),
            b: sig(r.qOn.b),
            c: sig(r.qOn.c),
          },
          concurRelative: sig(r.concur),
          vertexDistancesRelative: sig(r.vertexDistances),
          footMidpointsRelative: sig(r.midpoints),
          distanceToOrthocenterRelative: sig(r.atOrthocenter),
        }
      : null,
    options: {
      perpendiculars: s.perpendiculars,
      circles: s.circles,
      crossPoints: s.crossPoints,
      names: s.names,
    },
    status: K.describe(s),
    result: K.result(s),
  };
}

type Reading = ReturnType<typeof reading>;

function noteFor(r: Reading): string {
  if (r.degenerate) {
    return (
      "The core cannot form the construction here (a point is missing or not finite). " +
      `${r.status} ${NO_GAME}`
    );
  }
  if (r.triangleDegenerate || !r.circles.circum.valid) {
    return (
      "A, B and C lie on one line (or two coincide), so the circle through " +
      `A, B and C is not drawn and there is no Q. ${r.status} ${NO_GAME}`
    );
  }
  if (r.qState === "coincident") {
    return (
      `P is at the orthocenter (relative distance to it ${
        r.residuals?.distanceToOrthocenterRelative
      }, so 0 exactly at H): its three reflections lie on the circumcircle of ABC, ` +
      `all four circles are one circle and Q is not a single point (Q is null, qState is "coincident"). ` +
      "Drag P away to split them. " +
      NO_GAME
    );
  }
  if (r.invalidCircles.length) {
    const missing = r.invalidCircles
      .map((k) => THROUGH[k as CircleKey] ?? `circle "${k}"`)
      .join("; ");
    return (
      `Not every circle is drawn: missing ${missing} (its three points are collinear or ` +
      `coincide — for instance a right angle at a corner puts its two reflections on one ` +
      `line through that corner). So there is no single Q here (qState is "${r.qState}"). ` +
      `${r.status} ${NO_GAME}`
    );
  }
  if (r.Q) {
    return (
      `All four circles pass through Q = (${r.Q.x}, ${r.Q.y}): the largest gap between Q and ` +
      `a circle is ${r.maxQGap} board units, and relative to the longest side the worst ` +
      `residual is ${r.residuals?.concurRelative}. Each corner is as far from its two ` +
      `reflections as from P (relative vertex-distance residual ` +
      `${r.residuals?.vertexDistancesRelative}), and each foot is the midpoint of P and its ` +
      `reflection (relative midpoint residual ${r.residuals?.footMidpointsRelative}). ${NO_GAME}`
    );
  }
  return `There is no single Q here (qState is "${r.qState}"). ${r.status} ${NO_GAME}`;
}

export function actions(): GameActions {
  return {
    construction: {
      describe:
        "Place triangle ABC and point P (each as [x, y] or {x, y} on the page's 480 x 360 board, y down; omit any point for the opening picture; optional perpendiculars, circles, crossPoints and names booleans; points are clamped to the board and corners closer than the page's minimum gap are refused) and run the real core: it reflects P in BC, CA and AB to K_a, K_b and K_c, finds the feet and the orthocenter, and reports the four circles (through ABC, and through each corner with its two reflections) with centres, radii and validity, the common point Q, the largest gap from Q to a circle, and relative residuals for Q lying on all four circles.",
      args: '{"A":[90,240],"B":[390,240],"C":[240,60],"P":[260,180]}',
      run: (args) => {
        const K = core();
        const s = buildState(K, args);
        const r = reading(K, s);
        return { ...r, note: noteFor(r) };
      },
    },

    angle_doubling: {
      describe:
        "Place triangle ABC and point P as in construction and check what reflection preserves at each corner: the corner angle, the angle between the corner's two reflections (twice the corner angle, taken as the smaller angle capped at 180 degrees), and the corner's distances to P and to each reflection. It also reports the core's relative vertex-distance and foot-midpoint residuals, which is the angle-doubling step behind the four circles sharing Q.",
      args: '{"A":[90,240],"B":[390,240],"C":[240,60],"P":[260,180]}',
      run: (args) => {
        const K = core();
        const s = buildState(K, args);
        const g = K.compute(s);
        if (g.degenerate) {
          throw new Error(
            `the construction is degenerate for these points: ${K.describe(s)} Move A, B, C and P so all four are finite, distinct board points.`,
          );
        }
        const reflPts = g.K;
        if (!reflPts) {
          throw new Error(
            `the construction is degenerate for these points: ${K.describe(s)} Move A, B, C and P so all four are finite, distinct board points.`,
          );
        }
        const r = reading(K, s);
        const corners = [
          {
            vertex: "A",
            at: s.A,
            others: [s.B, s.C] as [Pt, Pt],
            reflections: [
              { name: "K_b", point: reflPts.b },
              { name: "K_c", point: reflPts.c },
            ],
          },
          {
            vertex: "B",
            at: s.B,
            others: [s.C, s.A] as [Pt, Pt],
            reflections: [
              { name: "K_c", point: reflPts.c },
              { name: "K_a", point: reflPts.a },
            ],
          },
          {
            vertex: "C",
            at: s.C,
            others: [s.A, s.B] as [Pt, Pt],
            reflections: [
              { name: "K_a", point: reflPts.a },
              { name: "K_b", point: reflPts.b },
            ],
          },
        ].map((c) => {
          const theta = K.angleAt(c.at, c.others[0], c.others[1]);
          const got = K.angleAt(c.at, c.reflections[0].point, c.reflections[1].point);
          const expected = Number.isFinite(theta)
            ? Math.min(Math.PI, Math.min(2 * theta, 2 * Math.PI - 2 * theta))
            : NaN;
          const toP = K.dist(c.at, s.P);
          const rawDists = c.reflections.map((refl) => K.dist(c.at, refl.point));
          const dists = c.reflections.map((refl, i) => ({
            name: refl.name,
            distance: round(rawDists[i]),
          }));
          const devs = rawDists.map((d) => Math.abs(d - toP));
          return {
            vertex: c.vertex,
            triangleAngleDegrees: round(degrees(theta)),
            reflectionAngleDegrees: round(degrees(got)),
            doubledCornerAngleAsSmallerAngleDegrees: round(degrees(expected)),
            angleErrorDegrees:
              Number.isFinite(got) && Number.isFinite(expected)
                ? sig(Math.abs(got - expected) * (180 / Math.PI))
                : null,
            distanceVertexToP: round(toP),
            reflectionDistances: dists,
            maxDistanceDeviation:
              devs.length && devs.every(Number.isFinite) ? sig(Math.max(...devs)) : null,
          };
        });

        const pOnCorner = ["A", "B", "C"].some((n) => {
          const v = s[n as "A" | "B" | "C"];
          return K.dist(v, s.P) < 1e-9;
        });
        const note = pOnCorner
          ? "P coincides with a corner, so the reflections at that corner are the corner " +
            "itself, its distances there are 0 and the reflection angle at that corner is " +
            "undefined (null); the other corners still show the doubling. " +
            `${NO_GAME}`
          : `Reflection in a sideline through a corner keeps that corner's distance to P, so ` +
            `each corner is equally far from P and from its two reflections (relative ` +
            `vertex-distance residual ${r.residuals?.vertexDistancesRelative}), and it sends ` +
            `the corner's two sidelines to the lines to the reflections, so the angle between ` +
            `the reflections is twice the corner angle as a smaller angle (angle errors are ` +
            `at floating-point level). Each foot is the midpoint of P and its reflection ` +
            `(relative midpoint residual ${r.residuals?.footMidpointsRelative}). That ` +
            `angle-doubling is what makes the directed-angle chase close up and put Q on ` +
            `all four circles; at a right-angle corner the doubled angle is 180 degrees, ` +
            `the two reflections and the corner are collinear, and that corner's circle is ` +
            `missing (see construction). ${NO_GAME}`;

        return {
          points: r.points,
          reflections: r.reflections,
          corners,
          invalidCircles: r.invalidCircles,
          residuals: r.residuals,
          status: r.status,
          note,
        };
      },
    },
  };
}

/** Echo the saved fields, then rebuild the derived reading with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(
      `unsupported Circum Reflection state version ${stateVersion}; this reader handles version 1`,
    );
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      `malformed saved position: state must be an object with A, B, C and P, got ${JSON.stringify(state)}`,
    );
  }
  const K = core();
  const A = readPoint(state.A, "saved point A");
  const B = readPoint(state.B, "saved point B");
  const C = readPoint(state.C, "saved point C");
  const P = readPoint(state.P, "saved point P");

  const perpendiculars = readStateBool(state, "perpendiculars", false);
  const crossPoints = readStateBool(state, "crossPoints", false);
  const names = readStateBool(state, "names", true);
  const explored = readStateBool(state, "explored", false);

  // The page's Track.state payload overwrites the circles toggle with a
  // derived circles object on the drawn branch (and keeps the boolean on
  // the core-position branch), so the toggle is only known in the latter.
  let circlesOption: boolean | null;
  let circlesWasObject = false;
  if (state.circles === undefined) {
    circlesOption = true;
  } else if (typeof state.circles === "boolean") {
    circlesOption = state.circles;
  } else if (state.circles && typeof state.circles === "object" && !Array.isArray(state.circles)) {
    circlesWasObject = true;
    circlesOption = null;
  } else {
    throw new Error(
      `malformed saved position: "circles" must be a boolean or the derived circles object the page saves, got ${JSON.stringify(state.circles)}`,
    );
  }

  let moves = 0;
  if (state.moves !== undefined) {
    if (typeof state.moves !== "number" || !Number.isFinite(state.moves) || state.moves < 0) {
      throw new Error(
        `malformed saved position: "moves" must be a non-negative number, got ${JSON.stringify(state.moves)}`,
      );
    }
    moves = Math.trunc(state.moves);
  }

  const rebuilt: State = {
    ...K.start({
      A,
      B,
      C,
      P,
      perpendiculars,
      circles: circlesOption ?? true,
      crossPoints,
      names,
    }),
    moves,
    explored,
  };
  const r = reading(K, rebuilt);
  const options = { ...r.options, circles: circlesOption };

  const note =
    "The saved A, B, C and P were rebuilt with the core (compute, residuals and describe); " +
    "any saved derived K, feet, H, Q, qState or circles were not trusted. " +
    (circlesWasObject
      ? 'The saved "circles" is the derived circles object, which overwrites the circles ' +
        "toggle in the page's Track.state payload, so that toggle is reported as null in " +
        "options.circles. "
      : "") +
    noteFor(r);

  return {
    ...state,
    stateVersion,
    savedReadable: true,
    valid: !r.degenerate,
    points: r.points,
    A: r.points.A,
    B: r.points.B,
    C: r.points.C,
    P: r.points.P,
    moves,
    explored,
    finished: r.result !== null,
    result: r.result,
    options,
    reflections: r.reflections,
    feet: r.feet,
    orthocenter: r.orthocenter,
    Q: r.Q,
    qState: r.qState,
    invalidCircles: r.invalidCircles,
    triangleDegenerate: r.triangleDegenerate,
    circles: r.circles,
    maxQGap: r.maxQGap,
    residuals: r.residuals,
    status: r.status,
    note,
  };
}
