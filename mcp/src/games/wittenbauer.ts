/*
 * run_game_logic actions and saved-position reader for Wittenbauer's
 * Parallelogram.
 *
 * The real core is wittenbauer/wittenbauer-core.js (global
 * WittenbauerCore), copied into src/generated/cores/ at build time. See
 * _shared.ts for the module shape.
 *
 * Two marked points sit on every side of quadrilateral ABCD, each a
 * fraction T of the way in from its corner, so all eight share one
 * setting. The line through the pair next to A runs parallel to the
 * diagonal BD, the line next to C does the same, and the lines next to
 * B and D run parallel to AC, so the four lines enclose a
 * parallelogram X-Y-Z-W whenever the diagonals are not parallel. Its
 * centre meets G, the crossing of the lines MN and PQ joining the
 * four triangle centroids (the quadrilateral's balance point, and for
 * a simple quadrilateral its lamina centroid), exactly at the
 * thirds, T = 1/3. In general centre(T) = G + (6T - 2)(K - G), where
 * K = (A + B + C + D)/4 is the corner mean reached at T = 1/2, so the
 * centre is the same at every setting precisely when G already
 * equals K, as it does for a parallelogram ABCD. For a crossed
 * quadrilateral G is only the signed-area balance point. Coordinates
 * are the page's 400 by 300 board units, with y down. This is a
 * demonstration picture: reaching the thirds is recorded as done,
 * with no win or loss.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type DivKey = "ABB" | "ABA" | "BCB" | "BCC" | "CDD" | "CDC" | "DAD" | "DAA";
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt; T: number;
  options: { showDiagonals: boolean };
  moved: boolean;
};
type Claims = {
  parallelogram: boolean;
  sidesParallelToDiagonals: boolean;
  centreEqualsBarycenter: boolean;
  barycenterEqualsLamina: boolean;
};
type Measures = {
  parallelogramError: number;
  centreSpread: number;
  parallelError: number;
  centreBaryError: number | null;
  laminaBaryError: number | null;
  tol: number;
  scale: number;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; D: Pt; T: number;
  M: Pt; N: Pt; P: Pt; Q: Pt;
  X: Pt | null; Y: Pt | null; Z: Pt | null; W: Pt | null;
  centre: Pt | null; centreAlt: Pt | null;
  bary: Pt | null; lamina: Pt | null; cornerMean: Pt;
  kind: string;
  diagonalsParallel: boolean;
  blocked: boolean;
  hasW: boolean;
  wSignedArea: number | null;
  quadSignedArea: number;
  finished: boolean;
  showMedians: boolean;
  showFullWLines: boolean;
  showExtendedSides: boolean;
  measures: Measures;
  claims: Claims;
  tol: number;
} & Record<DivKey, Pt>;

interface WittenbauerCore {
  VIEW: { x: number; y: number; width: number; height: number };
  START_T: number;
  THIRD: number;
  FINISH_TOL: number;
  start(options?: { showDiagonals?: boolean }): State;
  compute(a: Pt, b: Pt, c: Pt, d: Pt, t: number): Geometry | null;
  geometry(state: State): Geometry | null;
  finished(t: number): boolean;
  result(state: State): string | null;
  describe(state: State): string;
  dist(p: Pt, q: Pt): number;
}

const core = (): WittenbauerCore =>
  cores["wittenbauer"].WittenbauerCore as unknown as WittenbauerCore;
type Core = WittenbauerCore;

const DIVISION_KEYS: DivKey[] = ["ABB", "ABA", "BCB", "BCC", "CDD", "CDC", "DAD", "DAA"];
const CORNER_KEYS = ["A", "B", "C", "D"] as const;

/** Round for display only; the core's claims and measures stay unrounded. */
const round = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const finiteOrNull = (v: number | null): number | null =>
  v !== null && Number.isFinite(v) ? v : null;

/** A point may be [x, y] or {x, y}; missing or non-finite coordinates are rejected. */
function readPoint(value: unknown, label: string): Pt {
  if (value === undefined || value === null) {
    throw new Error(`missing argument "${label}": give [x, y] or { "x": ..., "y": ... }`);
  }
  let x: unknown, y: unknown;
  if (Array.isArray(value)) {
    if (value.length !== 2) throw new Error(`argument "${label}" must be [x, y]`);
    [x, y] = value;
  } else if (typeof value === "object") {
    const o = value as Json;
    x = o.x; y = o.y;
  } else {
    throw new Error(`argument "${label}" must be [x, y] or { x, y }, got ${JSON.stringify(value)}`);
  }
  if (x === undefined || x === null || y === undefined || y === null) {
    throw new Error(`argument "${label}" needs both x and y, got ${JSON.stringify(value)}`);
  }
  const xn = Number(x), yn = Number(y);
  if (!Number.isFinite(xn) || !Number.isFinite(yn)) {
    throw new Error(`argument "${label}" needs finite numeric x and y, got ${JSON.stringify(value)}`);
  }
  return { x: xn, y: yn };
}

/** Four corners from "points", or A/B/C/D, or (all absent) the page's start. */
function readCorners(C: Core, args: Json): Pt[] {
  if (args.points !== undefined && args.points !== null) {
    if (!Array.isArray(args.points)) {
      throw new Error('argument "points" must be an array of four [x, y] corners A, B, C, D');
    }
    if (args.points.length !== 4) {
      throw new Error(`argument "points" must have four corners A, B, C and D, got ${args.points.length}`);
    }
    return args.points.map((p, i) => readPoint(p, `points[${i}]`));
  }
  if (CORNER_KEYS.every((k) => args[k] === undefined || args[k] === null)) {
    const s = C.start();
    return CORNER_KEYS.map((k) => ({ ...s[k] }));
  }
  return CORNER_KEYS.map((k) => readPoint(args[k], k));
}

/** The shared setting t (or T), validated to the page's range [0, 1]. */
function readT(args: Json, fallback: number): number {
  const raw = args.t !== undefined && args.t !== null ? args.t : args.T;
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw === "boolean") {
    throw new Error(`argument "t" must be a number between 0 and 1, got ${JSON.stringify(raw)}`);
  }
  const t = Number(raw);
  if (!Number.isFinite(t)) {
    throw new Error(`argument "t" must be a number between 0 and 1, got ${JSON.stringify(raw)}`);
  }
  if (t < 0 || t > 1) {
    throw new Error(`argument "t" must be between 0 and 1 (it is the fraction along each side), got ${t}`);
  }
  return t;
}

function readShowDiagonals(args: Json): boolean {
  const v = args.showDiagonals;
  if (v === undefined || v === null) return false;
  if (typeof v !== "boolean") {
    throw new Error(`argument "showDiagonals" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** Build a core state from an action's arguments, without recomputing geometry here. */
function buildState(C: Core, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object with corners A, B, C, D (or points), and optionally t");
  }
  const [A, B, Cc, D] = readCorners(C, args);
  const showDiagonals = readShowDiagonals(args);
  return {
    ...C.start({ showDiagonals }),
    A, B, C: Cc, D,
    T: readT(args, C.START_T),
    moved: true,
  };
}

function geometryOf(C: Core, state: State): Geometry {
  const g = C.geometry(state);
  if (!g) {
    throw new Error("those four corners and t do not make a Wittenbauer figure the core can read: give four finite corners and a t between 0 and 1");
  }
  return g;
}

/** Everything the core can say about one quadrilateral at one setting. */
function reading(C: Core, state: State, g: Geometry) {
  const divisionPoints = Object.fromEntries(
    DIVISION_KEYS.map((k) => [k, pt(g[k])]),
  ) as Record<DivKey, Pt | null>;
  const predictedCentre = g.bary && g.centre
    ? {
        x: g.bary.x + (6 * g.T - 2) * (g.cornerMean.x - g.bary.x),
        y: g.bary.y + (6 * g.T - 2) * (g.cornerMean.y - g.bary.y),
      }
    : null;
  const atThirds = C.compute(g.A, g.B, g.C, g.D, C.THIRD);
  return {
    board: { width: C.VIEW.width, height: C.VIEW.height },
    kind: g.kind,
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
    T: round(g.T),
    targetT: round(C.THIRD),
    distanceToThirds: round(Math.abs(g.T - C.THIRD)),
    finished: g.finished,
    result: C.result(state),
    divisionPoints,
    innerParallelogram: {
      X: pt(g.X), Y: pt(g.Y), Z: pt(g.Z), W: pt(g.W),
      signedArea: finiteOrNull(g.wSignedArea),
      present: g.hasW,
    },
    hasW: g.hasW,
    blocked: g.blocked,
    diagonalsParallel: g.diagonalsParallel,
    centre: pt(g.centre),
    centreAlt: pt(g.centreAlt),
    barycenter: pt(g.bary),
    balancePoint: pt(g.bary),
    laminaCentroid: pt(g.lamina),
    cornerMean: pt(g.cornerMean),
    triangleCentroids: {
      // Named as on the page: M of ACD, N of ABC, P of BCD, Q of ABD.
      M: pt(g.M), N: pt(g.N), P: pt(g.P), Q: pt(g.Q),
    },
    centreBaryError: finiteOrNull(g.measures.centreBaryError),
    laminaBaryError: finiteOrNull(g.measures.laminaBaryError),
    centreFormula: {
      formula: "centre(T) = G + (6T - 2)(K - G), with G the balance point and K the corner mean",
      predictedCentre: pt(predictedCentre),
      error: predictedCentre && g.centre ? finiteOrNull(C.dist(predictedCentre, g.centre)) : null,
    },
    atThirds: atThirds
      ? {
          t: round(C.THIRD),
          centre: pt(atThirds.centre),
          centreBaryError: finiteOrNull(atThirds.measures.centreBaryError),
          centreEqualsBarycenter: atThirds.claims.centreEqualsBarycenter,
          finished: atThirds.finished,
        }
      : null,
    quadSignedArea: round(g.quadSignedArea),
    claims: { ...g.claims },
    measures: {
      parallelogramError: finiteOrNull(g.measures.parallelogramError),
      centreSpread: finiteOrNull(g.measures.centreSpread),
      parallelError: finiteOrNull(g.measures.parallelError),
      centreBaryError: finiteOrNull(g.measures.centreBaryError),
      laminaBaryError: finiteOrNull(g.measures.laminaBaryError),
      tol: g.measures.tol,
      scale: round(g.measures.scale),
    },
    tolerance: g.tol,
    showDiagonals: state.options.showDiagonals,
    showMedians: g.showMedians,
    description: C.describe(state),
  };
}

const CONSTRUCT_ARGS =
  '{ "points": [[40, 60], [300, 60], [340, 220], [70, 260]], "t": 0.3333333333333333 }';
const TRAVEL_ARGS =
  '{ "points": [[40, 60], [300, 60], [340, 220], [70, 260]], "t": 0.22 }';

export function actions(): GameActions {
  return {
    construct: {
      describe:
        "Build Wittenbauer's inner parallelogram for quadrilateral ABCD at the shared setting t between 0 and 1, given as points [[x,y],[x,y],[x,y],[x,y]] or as A, B, C, D (omit both for the page's starting quadrilateral and t = 0.22). It reports the eight side-division points, the inner corners X, Y, Z, W, the inner centre beside the balance point and corner mean, the four triangle centroids, and whether the centre meets the balance point at this setting.",
      args: CONSTRUCT_ARGS,
      run: (args) => {
        const C = core();
        const state = buildState(C, args);
        return reading(C, state, geometryOf(C, state));
      },
    },
    centre_travel: {
      describe:
        "Follow the inner parallelogram's centre as the shared setting t varies for one quadrilateral ABCD (arguments as in construct; t defaults to the page's starting 0.22). It compares the given t with the thirds t = 1/3 and the halves t = 1/2, reporting each centre and its distance to the balance point, so the centre meets the balance point at the thirds unless the balance point already equals the corner mean.",
      args: TRAVEL_ARGS,
      run: (args) => {
        const C = core();
        const base = buildState(C, args);
        const wanted = [base.T, C.THIRD, 0.5].filter(
          (t, i, all) => all.findIndex((u) => Math.abs(u - t) < 1e-12) === i,
        );
        const rawCentres: Pt[] = [];
        const rows = wanted.map((t) => {
          const state: State = { ...base, T: t };
          const g = geometryOf(C, state);
          if (g.centre) rawCentres.push(g.centre);
          const r = reading(C, state, g);
          return {
            t: round(t),
            label: Math.abs(t - C.THIRD) < 1e-12
              ? "thirds"
              : Math.abs(t - 0.5) < 1e-12
                ? "halves (corner mean)"
                : "given setting",
            centre: r.centre,
            centreBaryError: r.centreBaryError,
            centreEqualsBarycenter: g.claims.centreEqualsBarycenter,
            parallelogram: g.claims.parallelogram,
            hasW: g.hasW,
            finished: g.finished,
          };
        });
        const g0 = geometryOf(C, base);
        const centres = rawCentres;
        let spread: number | null = null;
        for (let i = 0; i < centres.length; i++) {
          for (let j = i + 1; j < centres.length; j++) {
            const d = C.dist(centres[i], centres[j]);
            spread = spread === null ? d : Math.max(spread, d);
          }
        }
        const stationary = spread === null ? null : spread <= g0.tol;
        return {
          corners: { A: pt(base.A), B: pt(base.B), C: pt(base.C), D: pt(base.D) },
          kind: g0.kind,
          barycenter: pt(g0.bary),
          laminaCentroid: pt(g0.lamina),
          cornerMean: pt(g0.cornerMean),
          balanceToCornerMeanDistance:
            g0.bary ? finiteOrNull(C.dist(g0.bary, g0.cornerMean)) : null,
          settings: rows,
          centreSpreadAcrossSettings: spread === null ? null : round(spread),
          centreStationaryAcrossSettings: stationary,
          formula: "centre(T) = G + (6T - 2)(K - G)",
          note: stationary
            ? "Here the balance point G already equals the corner mean K, so the inner centre stays on G at every setting. This is the parallelogram-ABCD exception built into centre(T) = G + (6T - 2)(K - G)."
            : "The centre travels along a straight line as T changes: it reaches the corner mean K at t = 1/2 and the balance point G only at the thirds t = 1/3, unless G and K already coincide.",
          description: C.describe(base),
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Wittenbauer state version ${stateVersion} (expected 1)`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Wittenbauer position must be an object with corners A, B, C, D and T");
  }
  const C = core();
  // The page saves corners A-D and the setting T, plus everything drawn
  // from them. In its degenerate branch it saves the core state itself,
  // whose diagonals flag lives under options instead of at the top level.
  const corners = CORNER_KEYS.map((k) => readPoint(state[k], k));
  if (state.T === undefined || state.T === null) {
    throw new Error('saved Wittenbauer position is missing "T", the shared setting');
  }
  const T = num(state, "T");
  let showDiagonals = false;
  const savedShow = state.showDiagonals !== undefined && state.showDiagonals !== null
    ? state.showDiagonals
    : (state.options as Json | undefined)?.showDiagonals;
  if (savedShow !== undefined && savedShow !== null) {
    if (typeof savedShow !== "boolean") {
      throw new Error(`saved "showDiagonals" must be true or false, got ${JSON.stringify(savedShow)}`);
    }
    showDiagonals = savedShow;
  }
  const coreState: State = {
    ...C.start({ showDiagonals }),
    A: corners[0], B: corners[1], C: corners[2], D: corners[3],
    T,
    moved: true,
  };
  const g = geometryOf(C, coreState);
  const r = reading(C, coreState, g);

  const savedPoint = (key: string): Pt | null => {
    if (state[key] === undefined || state[key] === null) return null;
    try {
      return readPoint(state[key], key);
    } catch {
      return null;
    }
  };
  const pointMatches = (key: string, actual: Pt | null): boolean | null => {
    const saved = savedPoint(key);
    if (saved === null) return null;
    if (actual === null) return false;
    return Math.abs(saved.x - actual.x) <= 1e-4 && Math.abs(saved.y - actual.y) <= 1e-4;
  };
  const groupMatches = (checks: Array<boolean | null>): boolean | null =>
    checks.some((c) => c === null) ? null : checks.every((c) => c === true);
  const savedClaims =
    state.claims !== null && typeof state.claims === "object" && !Array.isArray(state.claims)
      ? (state.claims as Json)
      : null;
  const claimsMatch = savedClaims === null
    ? null
    : (Object.keys(g.claims) as (keyof Claims)[]).every((k) => savedClaims[k] === g.claims[k]);

  return {
    ...state,
    stateVersion,
    T: r.T,
    kind: r.kind,
    finished: r.finished,
    hasW: r.hasW,
    blocked: r.blocked,
    diagonalsParallel: r.diagonalsParallel,
    claims: r.claims,
    centre: r.centre,
    barycenter: r.barycenter,
    laminaCentroid: r.laminaCentroid,
    cornerMean: r.cornerMean,
    centreBaryError: r.centreBaryError,
    laminaBaryError: r.laminaBaryError,
    distanceToThirds: r.distanceToThirds,
    showDiagonals,
    saved: {
      corners: { A: pt(corners[0]), B: pt(corners[1]), C: pt(corners[2]), D: pt(corners[3]) },
      T: state.T ?? null,
      divisionPoints: Object.fromEntries(DIVISION_KEYS.map((k) => [k, savedPoint(k)])),
      innerParallelogram: {
        X: savedPoint("X"), Y: savedPoint("Y"), Z: savedPoint("Z"), W: savedPoint("W"),
      },
      centre: savedPoint("centre"),
      bary: savedPoint("bary"),
      lamina: savedPoint("lamina"),
      triangleCentroids: {
        M: savedPoint("M"), N: savedPoint("N"), P: savedPoint("P"), Q: savedPoint("Q"),
      },
      kind: state.kind ?? null,
      finished: state.finished ?? null,
      showDiagonals: savedShow ?? null,
      claims: state.claims ?? null,
    },
    matchesSaved: {
      kind: typeof state.kind === "string" ? state.kind === g.kind : null,
      finished: typeof state.finished === "boolean" ? state.finished === g.finished : null,
      divisionPoints: groupMatches(DIVISION_KEYS.map((k) => pointMatches(k, g[k]))),
      innerParallelogram: groupMatches([
        pointMatches("X", g.X), pointMatches("Y", g.Y),
        pointMatches("Z", g.Z), pointMatches("W", g.W),
      ]),
      centre: pointMatches("centre", g.centre),
      barycenter: pointMatches("bary", g.bary),
      laminaCentroid: pointMatches("lamina", g.lamina),
      triangleCentroids: groupMatches([
        pointMatches("M", g.M), pointMatches("N", g.N),
        pointMatches("P", g.P), pointMatches("Q", g.Q),
      ]),
      claims: claimsMatch,
      showDiagonals: savedShow === undefined || savedShow === null
        ? null
        : savedShow === showDiagonals,
    },
    reading: r,
    note:
      "Track.state saved the corners A-D, the shared setting T, the eight division points, " +
      "the inner corners X-Y-Z-W, the centre, the balance point, the lamina centroid, the " +
      "triangle centroids M, N, P, Q, the kind, whether it was finished, the diagonals box " +
      "and the claims. The reading rebuilds all of them with the same core from A-D and T " +
      "alone: " + r.description,
  };
}
